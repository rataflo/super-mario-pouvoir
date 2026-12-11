import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Les 3 niveaux :
//   0 — Plaine des Tuyaux
//   1 — Roule Rourle Roulipou
//   2 — Château de Bowser
// ---------------------------------------------------------------------------

export const LEVEL_INFO = [
  { name: 'Plaine des Tuyaux', sub: 'Monde 1' },
  { name: 'Roule Rourle Roulipou', sub: 'Monde 2' },
  { name: 'Château de Bowser', sub: 'Monde 3' },
];

export function buildLevel(scene, idx) {
  const colliders = [];
  const blocks = [];
  const coins = [];
  const flowers = [];
  const enemies = [];
  const clouds = [];
  const animatables = [];
  const hazards = [];    // lave : Box3
  const vehicles = [];   // véhicules montables
  let boss = null;
  let princess = null;
  let goalActive = true;

  // ----- Ciel et lumières selon le niveau -----
  if (idx === 0) {
    scene.background = new THREE.Color(0x7ec8ff);
    scene.fog = new THREE.Fog(0x7ec8ff, 60, 170);
    scene.add(new THREE.HemisphereLight(0xbfe8ff, 0x3f9b3f, 0.9));
    addSun(scene, 0xfff2cc, 1.6);
  } else if (idx === 1) {
    scene.background = new THREE.Color(0xffc978);
    scene.fog = new THREE.Fog(0xffc978, 60, 170);
    scene.add(new THREE.HemisphereLight(0xffe0b2, 0x4c8b3f, 0.95));
    addSun(scene, 0xffe0a0, 1.5);
  } else {
    scene.background = new THREE.Color(0x160b2e);
    scene.fog = new THREE.Fog(0x160b2e, 40, 140);
    scene.add(new THREE.HemisphereLight(0x7a6aa0, 0x221133, 0.7));
    addSun(scene, 0xff8a50, 0.9);
  }

  function addSun(sc, color, intensity) {
    const sun = new THREE.DirectionalLight(color, intensity);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -90; sun.shadow.camera.right = 90;
    sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
    sun.shadow.camera.far = 160;
    sc.add(sun);
  }

  // ----- Matériaux -----
  const grassMat = new THREE.MeshStandardMaterial({ color: idx === 2 ? 0x5a5f6e : (idx === 1 ? 0x7cbf3f : 0x4cbb4c), roughness: 1 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: idx === 2 ? 0x3a3f4d : 0x8a5a2b, roughness: 1 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x1fae4b, roughness: .5, metalness: .1 });
  const pipeDark = new THREE.MeshStandardMaterial({ color: 0x14813a, roughness: .5 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xc96a2b, roughness: .8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4d, roughness: .4, metalness: .3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd93b, roughness: .25, metalness: .6, emissive: 0x553f00 });
  const cloudMat = new THREE.MeshStandardMaterial({ color: idx === 2 ? 0x4a3a6a : 0xffffff, roughness: 1 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff5722, emissive: 0xff3d00, emissiveIntensity: 1.2, roughness: .4 });

  // ----- Sol -----
  const GROUND_LEN = 200, GROUND_X = 70;
  const ground = new THREE.Mesh(new THREE.BoxGeometry(GROUND_LEN, 2, 34), grassMat);
  ground.position.set(GROUND_X, -1, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  const dirt = new THREE.Mesh(new THREE.BoxGeometry(GROUND_LEN, 2, 34), dirtMat);
  dirt.position.set(GROUND_X, -2.2, 0);
  scene.add(dirt);
  colliders.push(new THREE.Box3(new THREE.Vector3(GROUND_X - GROUND_LEN / 2, -2, -17), new THREE.Vector3(GROUND_X + GROUND_LEN / 2, 0, 17)));

  // ----- Décor générique -----
  function makeHills(colorBase) {
    for (let i = 0; i < 12; i++) {
      const r = 6 + Math.random() * 8;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(colorBase, 0.5, 0.32 + Math.random() * 0.15), roughness: 1 }));
      hill.position.set(-10 + i * 17 + Math.random() * 6, -0.5, (i % 2 === 0 ? -1 : 1) * (24 + Math.random() * 10));
      scene.add(hill);
    }
  }
  function makeClouds(n) {
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const k = 3 + Math.floor(Math.random() * 3);
      for (let j = 0; j < k; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.5 + Math.random() * 2, 12, 10), cloudMat);
        puff.position.set(j * 2.2 - k, Math.random(), Math.random() * 1.5);
        g.add(puff);
      }
      g.position.set(Math.random() * 200 - 20, 18 + Math.random() * 12, -30 + Math.random() * 60);
      scene.add(g);
      clouds.push({ g, speed: 0.2 + Math.random() * 0.4 });
    }
  }
  function makeTree(x, z, s = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.4 * s, 2 * s, 8),
      new THREE.MeshStandardMaterial({ color: idx === 2 ? 0x2a2a35 : 0x7a4a21, roughness: 1 }));
    trunk.position.y = s;
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.4 * s, 12, 10),
      new THREE.MeshStandardMaterial({ color: idx === 2 ? 0x3a2a55 : 0x2e8b2e, roughness: 1 }));
    top.position.y = 2.6 * s;
    trunk.castShadow = top.castShadow = true;
    g.add(trunk, top);
    g.position.set(x, 0, z);
    scene.add(g);
  }
  makeHills(idx === 2 ? 0.75 : 0.32);
  if (idx !== 2) makeClouds(12);

  // ----- Tuyaux -----
  function makePipe(x, z, h, r = 1.2, rainbow = false) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), rainbow ? new THREE.MeshStandardMaterial({ color: 0x9c27b0, roughness: .3, metalness: .3 }) : pipeMat);
    body.position.y = h / 2;
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.6, 20), rainbow ? new THREE.MeshStandardMaterial({ color: 0xe91e63, roughness: .3 }) : pipeDark);
    rim.position.y = h;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 20), new THREE.MeshBasicMaterial({ color: 0x06290f }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = h + 0.32;
    g.add(body, rim, hole);
    if (rainbow) {
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.12, 8, 24),
          new THREE.MeshStandardMaterial({ color: [0xff5252, 0xffd93b, 0x4caf50, 0x448aff][i], emissive: [0x551010, 0x554400, 0x105510, 0x102255][i] }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.8 + i * (h - 1) / 3;
        g.add(ring);
        animatables.push({ mesh: ring, kind: 'ring', speed: 1 + i * 0.3 });
      }
    }
    g.position.set(x, 0, z);
    scene.add(g);
    colliders.push(new THREE.Box3(new THREE.Vector3(x - r * 1.15, 0, z - r * 1.15), new THREE.Vector3(x + r * 1.15, h + 0.6, z + r * 1.15)));
    return g;
  }

  // ----- Plateformes -----
  function makePlatform(x, y, z, w, d, bounce = false) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), bounce
      ? new THREE.MeshStandardMaterial({ color: 0xff4081, roughness: .4, emissive: 0x88002a, emissiveIntensity: 0.4 })
      : grassMat);
    top.position.set(x, y - 0.25, z);
    top.castShadow = top.receiveShadow = true;
    scene.add(top);
    if (!bounce) {
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.6, d - 0.4), dirtMat);
      bottom.position.set(x, y - 0.8, z);
      scene.add(bottom);
    }
    const box = new THREE.Box3(new THREE.Vector3(x - w / 2, y - 1.1, z - d / 2), new THREE.Vector3(x + w / 2, y, z + d / 2));
    if (bounce) box.bounce = true;
    colliders.push(box);
    if (bounce) animatables.push({ mesh: top, kind: 'bounce', base: y - 0.25, speed: 3 });
  }

  // ----- Blocs cassables -----
  function makeBlock(x, y, z, type) {
    let mesh;
    if (type === 'question') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f5a623'; ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 58, 58);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 44px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 32, 36);
      const tex = new THREE.CanvasTexture(canvas);
      mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }));
    } else if (type === 'brick') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), brickMat);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), darkMat);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.2, 1.04), new THREE.MeshStandardMaterial({ color: 0xffc107, emissive: 0x553f00 }));
      band.position.y = 0.2;
      mesh.add(band);
    }
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    scene.add(mesh);
    const box = new THREE.Box3(new THREE.Vector3(x - 0.5, y - 0.5, z - 0.5), new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5));
    blocks.push({ mesh, box, type, broken: false });
    colliders.push(box);
  }

  // ----- Pièces -----
  function makeCoin(x, y, z) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16), goldMat);
    coin.rotation.z = Math.PI / 2;
    coin.position.set(x, y, z);
    scene.add(coin);
    coins.push({ mesh: coin, taken: false });
    animatables.push({ mesh: coin, kind: 'coin', speed: 3 });
  }
  function coinLine(x0, y, z, n, dx = 1.2) { for (let i = 0; i < n; i++) makeCoin(x0 + i * dx, y, z); }

  // ----- Fleurs MERVEILLE -----
  function makeFlower(x, z, form, color) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1, 8),
      new THREE.MeshStandardMaterial({ color: 0x2e8b2e }));
    stem.position.y = 0.5;
    const head = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: .4 }));
      const a = (i / 6) * Math.PI * 2;
      petal.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
      head.add(petal);
    }
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 })));
    head.position.y = 1.2;
    g.add(stem, head);
    g.position.set(x, 0, z);
    scene.add(g);
    flowers.push({ mesh: g, head, form, taken: false });
    animatables.push({ mesh: head, kind: 'flower', speed: 2 });
  }

  // ----- Ennemis -----
  function makeGoomba(x, z, x0, x1, gray = false) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12),
      new THREE.MeshStandardMaterial({ color: gray ? 0x9e9e9e : 0x8a5a2b, roughness: .9 }));
    body.scale.y = 0.85;
    body.position.y = 0.5;
    body.castShadow = true;
    const footL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshStandardMaterial({ color: gray ? 0x616161 : 0x4a2f14 }));
    footL.position.set(-0.25, 0.1, 0.1);
    const footR = footL.clone(); footR.position.x = 0.25;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    eyeL.position.set(-0.2, 0.65, 0.45);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.2;
    const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshBasicMaterial({ color: 0 }));
    pupilL.position.set(-0.2, 0.65, 0.54);
    const pupilR = pupilL.clone(); pupilR.position.x = 0.2;
    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: 0x222 }));
    browL.position.set(-0.2, 0.8, 0.5); browL.rotation.z = -0.4;
    const browR = browL.clone(); browR.position.x = 0.2; browR.rotation.z = 0.4;
    g.add(body, footL, footR, eyeL, eyeR, pupilL, pupilR, browL, browR);
    g.position.set(x, 0, z);
    scene.add(g);
    enemies.push({
      mesh: g, pos: new THREE.Vector3(x, 0.55, z), dir: 1, speed: 2 + Math.random(),
      x0, x1, alive: true, stun: 0, squash: 0, r: 0.55,
    });
  }

  // Roulipou : grosse boule qui roule vite
  function makeRoulipou(x, z, x0, x1) {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: .5 }));
    ball.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.01, 0.12, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff }));
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    eyeL.position.set(-0.3, 0.3, 0.9);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.3;
    g.add(ball, stripe, eyeL, eyeR);
    g.position.set(x, 1, z);
    scene.add(g);
    enemies.push({
      mesh: g, pos: new THREE.Vector3(x, 1, z), dir: 1, speed: 5.5,
      x0, x1, alive: true, stun: 0, squash: 0, r: 1, rolly: true,
    });
  }

  // Bulle de lave : flottante, brûle au contact,destructible par une attaque
  function makeLavaBubble(x, z, baseY) {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), lavaMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xff9800, emissiveIntensity: 1.5 }));
    g.add(ball, core);
    g.position.set(x, baseY, z);
    scene.add(g);
    enemies.push({
      mesh: g, pos: new THREE.Vector3(x, baseY, z), baseY, t: Math.random() * 6,
      dir: 1, speed: 0, x0: x, x1: x, alive: true, stun: 0, squash: 0, r: 0.55, fire: true,
    });
  }

  // ----- Lave (dégât au contact) -----
  function makeLava(x, z, w, d) {
    const lava = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), lavaMat);
    lava.position.set(x, 0.15, z);
    scene.add(lava);
    animatables.push({ mesh: lava, kind: 'lava', speed: 2, base: 0.15 });
    const light = new THREE.PointLight(0xff5722, 8, 12);
    light.position.set(x, 1.5, z);
    scene.add(light);
    hazards.push(new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, 0.7, z + d / 2)));
  }

  // ----- Véhicules montables -----
  function makeVehicle(x, z, type) {
    const g = new THREE.Group();
    if (type === 'kart') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: .4, metalness: .2 }));
      body.position.y = 0.55;
      body.castShadow = true;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x212121 }));
      seat.position.set(0, 0.95, -0.5);
      g.add(body, seat);
      const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 14);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: .9 });
      for (const [wx, wz] of [[-0.75, 0.7], [0.75, 0.7], [-0.75, -0.7], [0.75, -0.7]]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.3, wz);
        g.add(wheel);
      }
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8),
        new THREE.MeshStandardMaterial({ color: 0xffd93b, emissive: 0x554400 }));
      flag.position.set(0, 1.3, -0.9);
      g.add(flag);
    } else { // boule Roulipou montable
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14),
        new THREE.MeshStandardMaterial({ color: 0x42a5f5, roughness: .3, transparent: true, opacity: 0.75 }));
      ball.position.y = 0.9;
      ball.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.08, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
      stripe.position.y = 0.9;
      g.add(ball, stripe);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    vehicles.push({
      mesh: g, pos: new THREE.Vector3(x, 0, z), type,
      speed: type === 'ball' ? 17 : 13,
      half: type === 'ball' ? [0.9, 0.9, 0.9] : [0.85, 0.6, 1.15],
      canJump: type === 'ball',
    });
  }

  // ----- Bowser -----
  function makeBoss(x, z, x0, x1) {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: .7 });
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: .8 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 14), skin);
    body.scale.set(1, 1.1, 0.9);
    body.position.y = 1.4;
    body.castShadow = true;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), shellMat);
    shell.scale.set(1, 1.1, 0.6);
    shell.position.set(0, 1.5, -0.7);
    g.add(body, shell);
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8),
        new THREE.MeshStandardMaterial({ color: 0xffffff }));
      const a = (i / 6) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.8, 1.6 + Math.sin(a) * 0.9, -1.3);
      spike.rotation.x = -Math.PI / 2.5;
      g.add(spike);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.9), skin);
    head.position.set(0, 2.5, 0.6);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xffecb3 }));
    jaw.position.set(0, 2.1, 0.7);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff8e1 }));
    hornL.position.set(-0.4, 3.1, 0.5); hornL.rotation.z = 0.3;
    const hornR = hornL.clone(); hornR.position.x = 0.4; hornR.rotation.z = -0.3;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
    eyeL.position.set(-0.28, 2.6, 1.05);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.28;
    const armL = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), skin);
    armL.position.set(-1.2, 1.6, 0.4);
    const armR = armL.clone(); armR.position.x = 1.2;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.7, 10), skin);
    legL.position.set(-0.5, 0.35, 0);
    const legR = legL.clone(); legR.position.x = 0.5;
    g.add(head, jaw, hornL, hornR, eyeL, eyeR, armL, armR, legL, legR);
    g.position.set(x, 0, z);
    scene.add(g);
    boss = {
      mesh: g, pos: new THREE.Vector3(x, 0, z), x0, x1,
      hp: 3, alive: true, invuln: 0, fireTimer: 2, homeX: x,
    };
  }

  // ----- Princesse -----
  function makePrincess(x, z) {
    const g = new THREE.Group();
    const dress = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xff80ab, roughness: .5 }));
    dress.position.y = 0.6;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffcc99 }));
    head.position.y = 1.45;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffd54f }));
    hair.position.set(0, 1.55, -0.08);
    hair.scale.set(1, 1, 0.8);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.15, 8), goldMat);
    crown.position.y = 1.8;
    g.add(dress, head, hair, crown);
    g.position.set(x, 0, z);
    g.visible = false;
    scene.add(g);
    princess = { mesh: g, pos: new THREE.Vector3(x, 0, z) };
  }

  // =========================================================================
  // NIVEAU 0 — Plaine des Tuyaux
  // =========================================================================
  function buildPlaine() {
    makePipe(10, 3, 2.2);
    makePipe(18, -4, 3.2);
    makePipe(58, 4.5, 2.5);
    makePipe(88, -4, 3.4);
    makePipe(140, 3, 2.6);
    makePipe(150, -4, 3.4);

    makePlatform(26, 2.5, 0, 7, 5);
    makePlatform(40, 3, 2, 6, 4);
    makePlatform(64, 3, 0, 5, 4);
    makePlatform(72, 6, 0, 6, 5);
    makePlatform(82, 4.5, 2, 5, 4);
    makePlatform(98, 3, 0, 6, 5);
    makePlatform(120, 2.5, 0, 6, 5);
    makePlatform(132, 4.5, 2, 5, 4);

    for (let z = -2; z <= 2; z++) makeBlock(34, 2.5, z * 1.4, z === 0 ? 'question' : 'brick');
    for (let z = -1; z <= 1; z++) for (let y = 1; y <= 2; y++) makeBlock(54, y, z * 1.4, 'dark');
    makeBlock(46, 1.5, -3, 'brick');
    makeBlock(47, 1.5, -3, 'question');

    coinLine(6, 1, 3, 5);
    coinLine(24.5, 3.6, 0, 4);
    coinLine(70, 7.2, 0, 5);
    coinLine(80.5, 5.6, 2, 4);
    coinLine(96.5, 4.1, 0, 4);
    coinLine(118.5, 3.6, 0, 4);
    coinLine(148.5, 1, 0, 5);
    makeCoin(12, 4.5, 3);
    makeCoin(20, 5.5, -4);
    makeCoin(58, 4.8, 4.5);

    makeFlower(22, -2, 'elephant', 0x9e9e9e);
    makeFlower(48, 2, 'foreuse', 0xff9800);
    makeFlower(62, -2, 'prout', 0x8bc34a);

    makeGoomba(15, 0, 12, 20);
    makeGoomba(40, 0, 37, 44);
    makeGoomba(60, -1, 56, 63);
    makeGoomba(80, 0, 76, 85);
    makeGoomba(95, 1, 92, 100);
    makeGoomba(105, -2, 102, 109);
    makeGoomba(128, 0, 124, 133);

    makeVehicle(42, -1.5, 'kart');
    makeTree(2, -10); makeTree(14, 11); makeTree(30, -12); makeTree(70, -11);
    makeTree(96, 12); makeTree(115, -10); makeTree(145, 11);

    makePipe(160, 0, 5, 2, true); // tuyau arc-en-ciel : fin du niveau
  }

  // =========================================================================
  // NIVEAU 1 — Roule Rourle Roulipou
  // =========================================================================
  function makeRollingHill(x, z, steps, baseW) {
    for (let i = 0; i < steps; i++) {
      const w = baseW - i * 1.3;
      const y = i * 0.9 + 0.45;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, w), grassMat);
      box.position.set(x, y, z);
      box.castShadow = box.receiveShadow = true;
      scene.add(box);
      colliders.push(new THREE.Box3(
        new THREE.Vector3(x - w / 2, y - 0.45, z - w / 2),
        new THREE.Vector3(x + w / 2, y + 0.45, z + w / 2)));
    }
  }

  function buildRoulipou() {
    // collines à rouler par-dessus
    makeRollingHill(20, 0, 4, 7);
    makeRollingHill(45, -2, 5, 8);
    makeRollingHill(75, 1, 6, 9);
    makeRollingHill(105, -1, 4, 7);
    makeRollingHill(125, 2, 3, 6);

    // tremplins
    makePlatform(33, 0.6, 3, 3, 3, true);
    makePlatform(60, 0.6, -3, 3, 3, true);
    makePlatform(92, 0.6, 3, 3, 3, true);
    // plateformes hautes atteintes avec les tremplins
    makePlatform(33, 7, 3, 5, 4);
    makePlatform(60, 8, -3, 5, 4);
    makePlatform(92, 7, 3, 5, 4);

    coinLine(31, 8.2, 3, 4);
    coinLine(58, 9.2, -3, 4);
    coinLine(90, 8.2, 3, 4);
    coinLine(18, 5, 0, 3);
    coinLine(43, 6, -2, 3);
    coinLine(73, 7, 1, 4);
    coinLine(140, 1, 0, 6);

    makeFlower(12, -3, 'elephant', 0x9e9e9e);
    makeFlower(55, 3, 'foreuse', 0xff9800);
    makeFlower(100, -3, 'prout', 0x8bc34a);

    // Roulipous : grosses boules qui dévalent les collines (elles roulent entre les collines)
    makeRoulipou(32, 0, 25, 40);
    makeRoulipou(58, 1, 50, 69);
    makeRoulipou(90, 0, 81, 100);
    makeGoomba(40, 3, 36, 50);
    makeGoomba(85, -3, 80, 95);
    makeGoomba(115, 2, 110, 122);

    makeVehicle(8, 0, 'ball');   // boule Roulipou montable
    makeVehicle(135, -2, 'kart');

    makeTree(5, 10); makeTree(25, -11); makeTree(50, 11); makeTree(80, -11); makeTree(110, 10);

    // Porte dorée de fin
    const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 6, 12), goldMat);
    archL.position.set(155, 3, -2.5);
    const archR = archL.clone(); archR.position.z = 2.5;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 7), goldMat);
    archTop.position.set(155, 6.5, 0);
    scene.add(archL, archR, archTop);
    colliders.push(new THREE.Box3(new THREE.Vector3(154.4, 0, -3.1), new THREE.Vector3(155.6, 6, -1.9)));
    colliders.push(new THREE.Box3(new THREE.Vector3(154.4, 0, 1.9), new THREE.Vector3(155.6, 6, 3.1)));
  }

  // =========================================================================
  // NIVEAU 2 — Château de Bowser
  // =========================================================================
  function buildChateau() {
    // tours du château en décor
    for (const [tx, tz] of [[108, -12], [108, 12], [140, -12], [140, 12]]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: .9 }));
      tower.position.set(tx, 7, tz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4, 12),
        new THREE.MeshStandardMaterial({ color: 0x8e244d, roughness: .7 }));
      roof.position.set(tx, 16, tz);
      tower.castShadow = true;
      scene.add(tower, roof);
    }

    // plasmas de lave + passerelles
    makeLava(28, 0, 7, 6);
    makeLava(52, -2, 6, 7);
    makeLava(78, 1, 9, 5);
    makeLava(100, 0, 6, 6);
    makePlatform(28, 0.8, 0, 2.5, 5);   // passerelles par-dessus la lave
    makePlatform(52, 0.8, -2, 2.5, 5);
    makePlatform(78, 0.8, 1, 3, 4);
    makePlatform(100, 0.8, 0, 2.5, 5);
    makePlatform(40, 3, 3, 5, 4);
    makePlatform(66, 3.5, -3, 5, 4);
    makePlatform(90, 3, 3, 5, 4);

    // murs sombres (foreuse) + briques (éléphant)
    for (let z = -1; z <= 1; z++) for (let y = 1; y <= 2; y++) makeBlock(112, y, z * 1.4, 'dark');
    for (let z = -1; z <= 1; z++) makeBlock(70, 2, z * 1.4, 'brick');
    makeBlock(38, 1.5, -3, 'question');
    makeBlock(88, 1.5, -3, 'question');

    coinLine(20, 1, 0, 4);
    coinLine(38.5, 4.1, 3, 4);
    coinLine(64.5, 4.6, -3, 4);
    coinLine(88.5, 4.1, 3, 4);
    coinLine(118, 1, 0, 5);
    makeCoin(28, 2.5, 0);
    makeCoin(78, 2.5, 1);

    makeFlower(15, -2, 'prout', 0x8bc34a);
    makeFlower(45, 2, 'foreuse', 0xff9800);
    makeFlower(95, -2, 'elephant', 0x9e9e9e);

    makeGoomba(35, 2, 32, 42, true);
    makeGoomba(60, -1, 56, 68, true);
    makeGoomba(85, 2, 82, 92, true);
    makeLavaBubble(45, 0, 2);
    makeLavaBubble(72, 1, 2.5);
    makeLavaBubble(96, -1, 2);

    makeVehicle(18, 2, 'kart');

    // arène de Bowser
    makeBoss(126, 0, 118, 134);
    makePrincess(132, 0);
    goalActive = false; // la sortie s'ouvre une fois Bowser vaincu
  }

  if (idx === 0) buildPlaine();
  else if (idx === 1) buildRoulipou();
  else buildChateau();

  const goal = idx === 0 ? new THREE.Vector3(160, 0, 0)
    : idx === 1 ? new THREE.Vector3(155, 0, 0)
    : new THREE.Vector3(132, 0, 0);

  return {
    idx, colliders, blocks, coins, flowers, enemies, clouds, animatables,
    hazards, vehicles, boss, princess, goal, goalActive,
    spawn: new THREE.Vector3(0, 1, 0),
    onBounce: null,
  };
}