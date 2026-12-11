import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Le joueur et ses formes (transformations MERVEILLE)
//   normal    : Mario
//   elephant  : Éléphant — force brute, défonce les briques, attaque de trompe
//   foreuse   : Foreuse — dash de foreuse, traverse les blocs sombres
//   prout     : Prout — double saut + prout propulsé en l'air / nuage qui étourdit
// ---------------------------------------------------------------------------

export const FORMS = {
  normal:   { label: 'Mario',    speed: 8.5, jump: 13.5, half: [0.45, 0.9, 0.45] },
  elephant: { label: 'Éléphant', speed: 7,   jump: 12,   half: [0.8, 1.25, 0.8] },
  foreuse:  { label: 'Foreuse',  speed: 9.5, jump: 12,   half: [0.5, 0.9, 0.5] },
  prout:    { label: 'Prout',    speed: 8,   jump: 12.5, half: [0.4, 0.75, 0.4] },
};

export function createPlayer(scene, spawn) {
  const group = new THREE.Group();       // position = pieds + centre ? on garde le CENTRE
  scene.add(group);

  const models = {
    normal: buildMario(),
    elephant: buildElephant(),
    foreuse: buildForeuse(),
    prout: buildProut(),
  };
  for (const m of Object.values(models)) { m.visible = false; group.add(m); }

  const player = {
    group,
    form: 'normal',
    pos: spawn.clone().add(new THREE.Vector3(0, FORMS.normal.half[1], 0)),
    vel: new THREE.Vector3(),
    half: new THREE.Vector3(...FORMS.normal.half),
    onGround: false,
    jumpsLeft: 1,
    facing: 0,             // angle Y
    hearts: 3,
    invuln: 0,
    attackTimer: 0,
    attackCooldown: 0,
    drillSpin: 0,
    coins: 0,
    won: false,
    time: 0,
    vehicle: null,        // véhicule actuellement monté
    savedHalf: null,      // taille sauvée avant de monter
  };

  models.normal.visible = true;

  // ----- Changer de forme -----
  player.transform = function (form) {
    if (!FORMS[form] || form === this.form) return;
    const oldHy = this.half.y;
    this.form = form;
    this.half.set(...FORMS[form].half);
    this.pos.y += oldHy - this.half.y; // garde les pieds au même endroit
    for (const [k, m] of Object.entries(models)) m.visible = (k === form);
  };

  // ----- Recevoir un coup -----
  player.takeHit = function (fromPos) {
    if (this.invuln > 0 || this.won) return false;
    this.hearts--;
    this.invuln = 1.6;
    const knock = this.pos.clone().sub(fromPos).setY(0).normalize().multiplyScalar(8);
    this.vel.x = knock.x; this.vel.z = knock.z; this.vel.y = 7;
    return true;
  };

  player.respawn = function () {
    this.pos.copy(spawn).add(new THREE.Vector3(0, this.half.y + 0.5, 0));
    this.vel.set(0, 0, 0);
    this.invuln = 2;
  };

  // ----- Véhicules ----- (kart et boule Roulipou)
  player.board = function (v) {
    if (this.vehicle) return;
    this.savedHalf = this.half.clone();
    this.vehicle = v;
    this.half.set(...v.half);
    this.pos.set(v.pos.x, v.half[1] + 0.05, v.pos.z);
    this.vel.set(0, 0, 0);
  };

  player.unboard = function () {
    if (!this.vehicle) return;
    const v = this.vehicle;
    v.pos.set(this.pos.x, 0, this.pos.z);
    v.mesh.position.set(this.pos.x, 0, this.pos.z);
    this.half.copy(this.savedHalf);
    this.pos.y += this.savedHalf.y - this.half.y + 0.1;
    this.vehicle = null;
    this.savedHalf = null;
  };

  // ----- Hitbox d'attaque devant le joueur -----
  function attackBox(p) {
    const f = FORMS[p.form];
    const reach = p.form === 'elephant' ? 2.6 : p.form === 'foreuse' ? 1.6 : 1.2;
    const dir = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
    const center = p.pos.clone().add(dir.clone().multiplyScalar(reach * 0.6 + p.half.x));
    return new THREE.Box3(
      center.clone().sub(new THREE.Vector3(0.8, p.half.y * 0.8, 0.8)),
      center.clone().add(new THREE.Vector3(0.8, p.half.y * 0.8, 0.8)),
    );
  }

  // ----- Mise à jour -----
  player.update = function (dt, input, world, fx) {
    this.time += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.attackTimer > 0) this.attackTimer -= dt;

    const f = FORMS[this.form];
    const yaw = input.yaw;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    const wish = new THREE.Vector3();
    if (input.up) wish.add(forward);
    if (input.down) wish.sub(forward);
    if (input.left) wish.sub(right);
    if (input.right) wish.add(right);
    const speed = (this.vehicle ? this.vehicle.speed : f.speed) * (input.run ? (this.vehicle ? 1.12 : 1.35) : 1);
    if (wish.lengthSq() > 0) {
      wish.normalize();
      this.vel.x = wish.x * speed;
      this.vel.z = wish.z * speed;
      this.facing = Math.atan2(wish.x, wish.z);
    } else if (this.attackTimer <= 0 || this.form !== 'foreuse') {
      this.vel.x *= 0.8; this.vel.z *= 0.8;
    }

    // Saut (le prout a le double saut, la boule Roulipou peut sauter)
    const ballJump = !!(this.vehicle && this.vehicle.canJump);
    const maxJumps = this.form === 'prout' ? 2 : 1;
    if (input.jumpPressed) {
      if (this.onGround) {
        this.vel.y = f.jump * (ballJump ? 1.15 : 1);
        this.jumpsLeft = maxJumps - 1 + (ballJump ? 1 : 0);
        input.jumpPressed = false;
        fx.jump();
      } else if ((this.form === 'prout' || ballJump) && this.jumpsLeft > 0) {
        this.vel.y = f.jump * 0.95; this.jumpsLeft--; input.jumpPressed = false;
        if (!ballJump) fx.fartCloud(this.pos.clone().setY(this.pos.y - this.half.y), false);
        fx.jump();
      }
    }

    // Attaque
    if (input.attackPressed) {
      input.attackPressed = false;
      if (this.attackCooldown <= 0) {
        this.attackCooldown = 0.45;
        this.attackTimer = 0.3;
        if (this.form === 'foreuse') {
          // dash de foreuse
          const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
          this.vel.x += dir.x * 14; this.vel.z += dir.z * 14;
          this.drillSpin = 0.6;
          fx.drill();
        } else if (this.form === 'prout' && !this.onGround) {
          // prout propulsé !
          this.vel.y = 12;
          fx.fartCloud(this.pos.clone().setY(this.pos.y - this.half.y - 0.3), true);
          fx.fart();
        } else if (this.form === 'prout') {
          fx.fartCloud(this.pos.clone().setY(this.pos.y - this.half.y), true);
          fx.fart();
          // étourdit les ennemis proches
          for (const e of world.enemies) {
            if (!e.alive) continue;
            if (e.pos.distanceTo(this.pos) < 4) { e.stun = 2.5; fx.pop(e.mesh.position); }
          }
        } else {
          fx.punch();
        }
        // Hitbox : ennemis + blocs
        const box = attackBox(this);
        for (const e of world.enemies) {
          if (!e.alive) continue;
          const eb = new THREE.Box3(e.pos.clone().add(new THREE.Vector3(-0.5, -0.5, -0.5)), e.pos.clone().add(new THREE.Vector3(0.5, 0.6, 0.5)));
          if (box.intersectsBox(eb)) { e.alive = false; e.squash = 0.01; fx.pop(e.mesh.position); fx.hit(); }
        }
        for (const b of world.blocks) {
          if (b.broken || !box.intersectsBox(b.box)) continue;
          if (b.type === 'question') { b.broken = true; removeBlockMesh(world, b); this.coins += 3; fx.coinBurst(b.mesh.position); }
          else if (b.type === 'brick' && this.form === 'elephant') { removeBlockMesh(world, b); fx.brickBurst(b.mesh.position); }
          else if (b.type === 'dark' && this.form === 'foreuse') { removeBlockMesh(world, b); fx.brickBurst(b.mesh.position); }
        }
      }
    }

    // Foreuse : rotation du tronc
    if (this.drillSpin > 0) this.drillSpin -= dt;

    // Gravité
    this.vel.y -= 32 * dt;
    if (this.vel.y < -30) this.vel.y = -30;

    // Déplacement + collisions axe par axe
    this.onGround = false;
    moveAxis(this, world, 1, dt);
    moveAxis(this, world, 0, dt);
    moveAxis(this, world, 2, dt);

    // Tombé dans le vide
    if (this.pos.y < -15) { this.hearts--; this.invuln = 2; if (this.hearts <= 0) this.hearts = 3; this.respawn(); }

    // Fleurs merveille : toucher = transformation (impossible en véhicule)
    for (const fl of world.flowers) {
      if (this.vehicle) break;
      if (fl.taken) continue;
      const d = Math.hypot(fl.mesh.position.x - this.pos.x, fl.mesh.position.z - this.pos.z);
      if (d < 1.4 && Math.abs(fl.mesh.position.y - (this.pos.y - this.half.y)) < 3) {
        fl.taken = true;
        fl.mesh.visible = false;
        this.transform(fl.form);
        fx.transform(fl.form);
      }
    }

    // Pièces
    for (const c of world.coins) {
      if (c.taken) continue;
      if (c.mesh.position.distanceTo(this.pos) < (this.vehicle ? 2.2 : 1.2)) {
        c.taken = true;
        c.mesh.visible = false;
        this.coins++;
        fx.coin();
      }
    }

    // Lave et autres dangers
    for (const h of world.hazards) {
      if (overlaps(this.pos, this.half, h) && this.takeHit(this.pos.clone().add(new THREE.Vector3(0, -2, 0)))) {
        this.vel.y = 13;
        if (fx.hurt) fx.hurt();
        if (this.hearts <= 0) { this.hearts = 3; this.respawn(); if (world.onDeath) world.onDeath(); }
      }
    }

    // Sortie du niveau (tuyau arc-en-ciel, porte dorée, princesse...)
    if (!this.won && world.goalActive !== false && Math.hypot(world.goal.x - this.pos.x, world.goal.z - this.pos.z) < 3.6) {
      this.won = true;
      fx.win();
    }

    // ----- Visuel -----
    this.group.position.copy(this.pos);
    // rotation fluide vers la direction
    let da = this.facing - this.group.rotation.y;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    this.group.rotation.y += da * Math.min(1, dt * 14);

    // clignotement quand invulnérable
    this.group.visible = this.invuln <= 0 || Math.floor(this.time * 12) % 2 === 0;

    // véhicule : le mesh suit le joueur
    if (this.vehicle) {
      this.vehicle.mesh.position.set(this.pos.x, 0, this.pos.z);
      this.vehicle.mesh.rotation.y = this.group.rotation.y;
      if (this.vehicle.type === 'ball') {
        const roll = (Math.hypot(this.vel.x, this.vel.z) * dt) / 0.9;
        this.vehicle.mesh.children[0].rotation.x += roll * (this.vel.z >= 0 ? 1 : -1);
        this.vehicle.mesh.children[1].rotation.x = this.vehicle.mesh.children[0].rotation.x;
      }
      models[this.form].position.y = 0.8; // Mario est assis dans le kart
    } else {
      models[this.form].position.y = 0;
    }
    models[this.form].visible = !this.vehicle || this.vehicle.type === 'kart';

    animateModel(models[this.form], this, dt);
  };

  return player;
}

// ----- Déplacement sur un axe avec résolution AABB -----
function moveAxis(p, world, axis, dt) {
  const d = [p.vel.x, p.vel.y, p.vel.z][axis] * dt;
  if (d === 0) return;
  p.pos.setComponent(axis, p.pos.getComponent(axis) + d);
  for (const b of world.colliders) {
    if (!overlaps(p.pos, p.half, b)) continue;
    if (axis === 1) {
      if (p.vel.y <= 0) {
        p.pos.y = b.max.y + p.half.y;
        if (b.bounce) {
          // tremplin : on repart en l'air !
          p.vel.y = 26;
          if (world.onBounce) world.onBounce();
        } else {
          p.vel.y = 0;
          p.onGround = true;
        }
      } else {
        p.pos.y = b.min.y - p.half.y;
        p.vel.y = 0;
      }
    } else {
      const v = [p.vel.x, p.vel.z][axis === 0 ? 0 : 1];
      if (v > 0) p.pos.setComponent(axis, b.min.getComponent(axis) - p.half.getComponent(axis) - 0.001);
      else p.pos.setComponent(axis, b.max.getComponent(axis) + p.half.getComponent(axis) + 0.001);
      if (axis === 0) p.vel.x = 0; else p.vel.z = 0;
    }
  }
}

function overlaps(pos, half, b) {
  return (
    pos.x - half.x < b.max.x && pos.x + half.x > b.min.x &&
    pos.y - half.y < b.max.y && pos.y + half.y > b.min.y &&
    pos.z - half.z < b.max.z && pos.z + half.z > b.min.z
  );
}

function removeBlockMesh(world, block) {
  if (block.mesh.parent) block.mesh.parent.remove(block.mesh);
  const i = world.colliders.indexOf(block.box);
  if (i >= 0) world.colliders.splice(i, 1);
}

// ---------------------------------------------------------------------------
// Modèles 3D ( primitives )
// ---------------------------------------------------------------------------

function buildMario() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: .6 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: .6 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xffcc99, roughness: .8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.45), blue);
  body.position.y = 0.75;
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.3, 0.47), red);
  shirt.position.y = 1.1;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), skin);
  head.position.y = 1.62;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), red);
  cap.position.y = 1.7;
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.3), red);
  brim.position.set(0, 1.72, 0.35);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), skin);
  nose.position.set(0, 1.58, 0.33);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), red);
  armL.position.set(-0.47, 1.05, 0);
  const armR = armL.clone(); armR.position.x = 0.47;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.45, 0.22), blue);
  legL.position.set(-0.18, 0.25, 0);
  const legR = legL.clone(); legR.position.x = 0.18;
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.36), new THREE.MeshStandardMaterial({ color: 0x5d4037 }));
  shoeL.position.set(-0.18, 0.06, 0.05);
  const shoeR = shoeL.clone(); shoeR.position.x = 0.18;
  g.add(body, shirt, head, cap, brim, nose, armL, armR, legL, legR, shoeL, shoeR);
  g.userData.limbs = { armL, armR, legL, legR };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildElephant() {
  const g = new THREE.Group();
  const gray = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: .8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x757575, roughness: .8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.8), gray);
  body.position.y = 1.0;
  const headM = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), gray);
  headM.position.set(0, 1.5, 1.0);
  // trompe segmentée
  const trunk = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.18 - i * 0.02, 8, 8), gray);
    seg.position.set(0, -i * 0.28, 0.15 + i * 0.1);
    trunk.add(seg);
  }
  trunk.position.set(0, 1.35, 1.4);
  g.userData.trunk = trunk;
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.5), dark);
  earL.position.set(-0.55, 1.6, 0.9);
  const earR = earL.clone(); earR.position.x = 0.55;
  const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0xfff8e1 }));
  tuskL.position.set(-0.25, 1.15, 1.35); tuskL.rotation.x = -0.8;
  const tuskR = tuskL.clone(); tuskR.position.x = 0.25;
  const legPositions = [[-0.45, 0.3, 0.6], [0.45, 0.3, 0.6], [-0.45, 0.3, -0.6], [0.45, 0.3, -0.6]];
  const legs = [];
  for (const [x, y, z] of legPositions) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.6, 10), dark);
    leg.position.set(x, y, z);
    legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.5, 6), gray);
  tail.position.set(0, 1.2, -1.0); tail.rotation.x = 0.9;
  g.add(body, headM, trunk, earL, earR, tuskL, tuskR, ...legs, tail);
  g.userData.limbs = { legL: legs[0], legR: legs[1], armL: legs[2], armR: legs[3] };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildForeuse() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: .5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: .3, metalness: .7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 1.0), yellow);
  body.position.y = 0.85;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x42a5f5, roughness: .2, metalness: .3 }));
  cab.position.set(0, 1.45, -0.15);
  // tronc de foreuse en cône
  const drill = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 12), metal);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.6;
  const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12, Math.PI * 1.6), new THREE.MeshStandardMaterial({ color: 0x78909c, metalness: .8, roughness: .2 }));
  spiral.position.z = 0.45;
  drill.add(cone, spiral);
  drill.position.set(0, 0.8, 0.5);
  g.userData.drill = drill;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.4, 0.9), new THREE.MeshStandardMaterial({ color: 0x37474f }));
  legL.position.set(-0.45, 0.2, 0);
  const legR = legL.clone(); legR.position.x = 0.45;
  g.add(body, cab, drill, legL, legR);
  g.userData.limbs = { legL, legR };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function buildProut() {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: .6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), green);
  body.scale.set(1, 0.9, 0.9);
  body.position.y = 0.65;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffcc99 }));
  face.position.set(0, 1.05, 0.25);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0x33691e }));
  cap.position.y = 1.15;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  eyeL.position.set(-0.12, 1.1, 0.5);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.12;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.2), new THREE.MeshStandardMaterial({ color: 0x33691e }));
  legL.position.set(-0.2, 0.2, 0);
  const legR = legL.clone(); legR.position.x = 0.2;
  g.add(body, face, cap, eyeL, eyeR, legL, legR);
  g.userData.limbs = { legL, legR };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ----- Animation des modèles -----
function animateModel(model, p, dt) {
  const moving = Math.hypot(p.vel.x, p.vel.z) > 1;
  const t = p.time;
  const limbs = model.userData.limbs;
  if (limbs) {
    const swing = moving ? Math.sin(t * 12) * 0.6 : 0;
    if (limbs.legL) limbs.legL.rotation.x = swing;
    if (limbs.legR) limbs.legR.rotation.x = -swing;
    if (limbs.armL && p.form !== 'elephant') limbs.armL.rotation.x = -swing * 0.7;
    if (limbs.armR && p.form !== 'elephant') limbs.armR.rotation.x = swing * 0.7;
  }
  if (model.userData.trunk) {
    const trunk = model.userData.trunk;
    trunk.rotation.x = (p.attackTimer > 0 ? -1.2 + Math.sin(t * 30) * 0.4 : Math.sin(t * 3) * 0.2);
  }
  if (model.userData.drill) {
    const drill = model.userData.drill;
    if (p.drillSpin > 0 || (moving && p.form === 'foreuse')) {
      drill.rotation.z += dt * (p.drillSpin > 0 ? 40 : 15);
    }
  }
  // petit rebond en l'air
  if (!p.onGround) model.position.y = Math.min(0, 0);
}