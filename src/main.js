import * as THREE from 'three';
import { buildLevel, LEVEL_INFO } from './world.js';
import { createPlayer, FORMS } from './player.js';

// ---------------------------------------------------------------------------
// SUPER MARIO POUVOIR — 3 niveaux : Plaine des Tuyaux, Roule Rourle Roulipou,
// Château de Bowser. Boucle principale, caméra, entrées (clavier + manette),
// ennemis, boss, véhicules, effets et sons.
// ---------------------------------------------------------------------------

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

let levelIndex = 0;
let world = null;
let player = null;
let camDist = 8;
const particles = [];
const cloudsFx = [];
const fireballs = [];

// ----- HUD -----
const heartsEl = document.getElementById('hearts');
const coinsEl = document.getElementById('coins');
const formEl = document.getElementById('form');
const msgEl = document.getElementById('msg');
const winEl = document.getElementById('win');
const titleEl = document.getElementById('title');
let msgTimer = 0;

function showMsg(text, color = '#fff', dur = 2) {
  msgEl.textContent = text;
  msgEl.style.color = color;
  msgEl.style.opacity = 1;
  msgTimer = dur;
}

function updateHUD() {
  heartsEl.textContent = '♥'.repeat(Math.max(0, player.hearts)) + '♡'.repeat(Math.max(0, 3 - player.hearts));
  coinsEl.textContent = `🪙 × ${player.coins}`;
  formEl.innerHTML = `Forme : <b>${FORMS[player.form].label}</b>`;
}

// ----- Sons (WebAudio, bips rétro) -----
let audioCtx = null;
function beep(freq, dur = 0.1, type = 'square', vol = 0.08, slide = 0) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audioCtx.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* pas de son */ }
}
const sfx = {
  jump: () => beep(300, 0.15, 'square', 0.06, 250),
  coin: () => { beep(988, 0.07, 'square', 0.05); setTimeout(() => beep(1319, 0.15, 'square', 0.05), 70); },
  hit: () => beep(200, 0.12, 'sawtooth', 0.07, -120),
  punch: () => beep(150, 0.08, 'square', 0.05, -60),
  drill: () => beep(90, 0.3, 'sawtooth', 0.05, 60),
  fart: () => beep(70, 0.25, 'sawtooth', 0.12, -30),
  hurt: () => beep(160, 0.3, 'sawtooth', 0.09, -110),
  boing: () => beep(220, 0.2, 'sine', 0.1, 300),
  horn: () => { beep(440, 0.12, 'square', 0.06); setTimeout(() => beep(554, 0.15, 'square', 0.06), 100); },
  stomp: () => beep(120, 0.12, 'square', 0.09, -60),
  transform: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.15, 'triangle', 0.08), i * 90)),
  win: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'triangle', 0.09), i * 120)),
};

// ----- Particules et effets -----
function spawnParticles(pos, color, count = 12, spread = 5) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.15, 0.15),
      new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? color[i % color.length] : color })
    );
    m.position.copy(pos);
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.8, (Math.random() - 0.5) * spread),
      life: 0.8 + Math.random() * 0.4,
    });
  }
}

const fx = {
  jump: () => sfx.jump(),
  coin: () => sfx.coin(),
  hit: () => sfx.hit(),
  hurt: () => sfx.hurt(),
  punch: () => sfx.punch(),
  drill: () => sfx.drill(),
  fart: () => sfx.fart(),
  pop: (pos) => { spawnParticles(pos, 0x8a5a2b, 10, 4); sfx.hit(); },
  coinBurst: (pos) => { spawnParticles(pos, [0xffd93b, 0xfff59d], 14, 5); sfx.coin(); },
  brickBurst: (pos) => { spawnParticles(pos, [0xc96a2b, 0x8a4a1b], 14, 6); sfx.hit(); },
  fartCloud: (pos, stun) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x9ccc65, transparent: true, opacity: 0.75 })
    );
    m.position.copy(pos);
    scene.add(m);
    cloudsFx.push({ mesh: m, life: 0.8 });
    if (stun) {
      for (const e of world.enemies) {
        if (e.alive && !e.fire && e.pos.distanceTo(pos) < 4.5) e.stun = 2.5;
      }
    }
  },
  transform: (form) => {
    const colors = { elephant: [0x9e9e9e, 0xe0e0e0], foreuse: [0xffc107, 0xff9800], prout: [0x8bc34a, 0xc5e1a5] }[form];
    spawnParticles(player.pos.clone(), colors, 30, 8);
    showMsg(`MERVEILLE ! ${FORMS[form].label.toUpperCase()} !`, '#ffd93b', 2.2);
    sfx.transform();
  },
  win: () => {
    sfx.win();
    spawnParticles(player.pos.clone(), [0xff5252, 0xffd93b, 0x4caf50, 0x448aff, 0xe040fb], 60, 10);
    if (levelIndex < LEVEL_INFO.length - 1) {
      showMsg('Niveau terminé !', '#ffd93b', 2.5);
      setTimeout(() => loadLevel(levelIndex + 1), 2500);
    } else {
      finalWin();
    }
  },
};

function finalWin() {
  winEl.style.display = 'flex';
  winEl.querySelector('h1').textContent = '👑 Princesse sauvée !';
  winEl.querySelector('p').innerHTML =
    'Bowser est vaincu et la Plaine des Tuyaux est sauvée !<br>Bravo, super Mario Pouvoir !';
}

// ----- Entrées : clavier -----
const input = {
  up: false, down: false, left: false, right: false,
  run: false, jumpPressed: false, attackPressed: false, usePressed: false,
  yaw: 0,
};
const keys = { up: false, down: false, left: false, right: false, run: false };

const KEYMAP = {
  KeyW: 'up', KeyZ: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', KeyQ: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run',
};

function backToMario() {
  if (player.vehicle) { player.unboard(); return; }
  if (player && player.form !== 'normal') {
    player.transform('normal');
    spawnParticles(player.pos.clone(), [0xe53935, 0x1e88e5], 20, 6);
    showMsg('Retour à Mario !', '#fff', 1.5);
  }
}

addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = true;
  if (e.code === 'Space') { input.jumpPressed = true; e.preventDefault(); }
  if (e.code === 'KeyJ' || e.code === 'KeyK') input.attackPressed = true;
  if (e.code === 'KeyE') input.usePressed = true;
  if (e.code === 'KeyX') backToMario();
});
addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false;
  if (e.code === 'Space') input.jumpPressed = false;
});
renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 0) input.attackPressed = true; dragging = true; });
addEventListener('mouseup', () => { dragging = false; });
let dragging = false, lastX = 0;
addEventListener('mousedown', (e) => { lastX = e.clientX; });
addEventListener('mousemove', (e) => {
  if (dragging) { input.yaw -= (e.clientX - lastX) * 0.006; lastX = e.clientX; }
});
addEventListener('wheel', (e) => { camDist = Math.min(16, Math.max(4, camDist + e.deltaY * 0.01)); });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ----- Manette Xbox 360 (API Gamepad) -----
// A = sauter | X/B/RB = attaquer | Y/START = retour Mario | RT/LB = courir
// E quivalent : SELECT (bouton 8) = monter/descendre du véhicule
let padPrev = [];
addEventListener('gamepadconnected', () => showMsg('🎮 Manette branchée !', '#8bc34a', 2));
addEventListener('gamepaddisconnected', () => showMsg('Manette débranchée', '#ff4d6d', 2));

function pollGamepad(dt) {
  let pad = null;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of pads) { if (g && g.connected) { pad = g; break; } }
  if (!pad) return;

  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
  const ax = (i) => dz(pad.axes[i] || 0);
  const btn = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
  const val = (i) => (pad.buttons[i] ? pad.buttons[i].value : 0);
  const justPressed = (i) => btn(i) && !padPrev[i];

  const lx = ax(0), ly = ax(1);
  input.left = keys.left || lx < -0.2 || btn(14);
  input.right = keys.right || lx > 0.2 || btn(15);
  input.up = keys.up || ly < -0.2 || btn(12);
  input.down = keys.down || ly > 0.2 || btn(13);
  input.run = keys.run || val(7) > 0.3 || btn(4);
  if (justPressed(0)) input.jumpPressed = true;
  if (justPressed(2) || justPressed(1) || justPressed(5)) input.attackPressed = true;
  if (justPressed(8)) input.usePressed = true;
  if (justPressed(3) || justPressed(9)) backToMario();

  const rx = ax(2);
  if (rx !== 0) input.yaw -= rx * dt * 2.8;

  padPrev = pad.buttons.map(b => b.pressed);
}

// ----- Chargement d'un niveau -----
function loadLevel(idx) {
  levelIndex = idx;
  while (scene.children.length) scene.remove(scene.children[0]);
  particles.length = 0;
  cloudsFx.length = 0;
  fireballs.length = 0;
  msgEl.style.opacity = 0;

  world = buildLevel(scene, idx);

  const keep = player ? { coins: player.coins, hearts: player.hearts, form: player.form } : null;
  player = createPlayer(scene, world.spawn);
  if (keep) {
    player.coins = keep.coins;
    player.hearts = keep.hearts;
    if (keep.form !== 'normal') player.transform(keep.form);
  }

  world.onBounce = () => sfx.boing();
  world.onDeath = () => showMsg('Réessaie !', '#fff', 2);

  camDist = 8;
  input.yaw = 0;
  const info = LEVEL_INFO[idx];
  titleEl.innerHTML = `SUPER MARIO POUVOIR<small>${info.sub} — ${info.name}</small>`;
  showMsg(info.name.toUpperCase(), '#ffd93b', 3);
  updateHUD();
}

// ----- Véhicules : monter / descendre -----
function updateVehicle() {
  if (!input.usePressed) return;
  input.usePressed = false;
  if (player.vehicle) {
    player.unboard();
    showMsg('À pied !', '#fff', 1);
    return;
  }
  let best = null, bd = 2.6;
  for (const v of world.vehicles) {
    const d = Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = v; }
  }
  if (best) {
    player.board(best);
    sfx.horn();
    showMsg(best.type === 'ball' ? 'Roulipou ! Roule rourle !' : 'Kart ! Vroum vroum !', '#ffd93b', 1.6);
  }
}

// ----- Ennemis -----
function updateEnemies(dt) {
  for (const e of world.enemies) {
    if (!e.alive) {
      if (e.squash > 0 && e.squash < 1) {
        e.squash += dt * 3;
        e.mesh.scale.y = Math.max(0.08, 1 - e.squash);
        if (e.squash >= 1) { e.squash = 0; e.mesh.visible = false; }
      }
      continue;
    }

    // Bulle de lave : flotte, brûle, mais une attaque la creve
    if (e.fire) {
      e.t += dt;
      e.pos.y = e.baseY + Math.sin(e.t * 2) * 0.8;
      e.mesh.position.copy(e.pos);
      e.mesh.rotation.y += dt * 2;
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, dy = e.pos.y - player.pos.y;
      if (Math.abs(dx) < 1.1 && Math.abs(dz) < 1.1 && Math.abs(dy) < 1.3) {
        if (player.takeHit(e.pos)) { sfx.hurt(); showMsg('La lave brûle !', '#ff4d6d', 1); }
      }
      continue;
    }

    if (e.stun > 0) {
      e.stun -= dt;
      e.mesh.rotation.z = Math.sin(e.stun * 20) * 0.15;
      continue;
    }
    e.mesh.rotation.z = 0;

    // patrouille
    e.pos.x += e.dir * e.speed * dt;
    if (e.pos.x < e.x0) { e.pos.x = e.x0; e.dir = 1; }
    if (e.pos.x > e.x1) { e.pos.x = e.x1; e.dir = -1; }
    e.mesh.position.copy(e.pos);
    if (e.rolly) {
      // la boule roule
      e.mesh.rotation.z -= (e.dir * e.speed * dt) / e.r;
      e.mesh.position.y = e.pos.y;
    } else {
      e.mesh.position.y = e.pos.y - 0.55 + Math.abs(Math.sin(e.pos.x * 3)) * 0.08;
      e.mesh.rotation.y = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // collision avec le joueur : SAUTER DESSUS pour l'éliminer !
    const r = e.r || 0.55;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, dy = e.pos.y - player.pos.y;
    if (Math.abs(dx) < r + 0.4 && Math.abs(dz) < r + 0.4 && Math.abs(dy) < r + 0.75) {
      const stomping = player.vel.y < 0 && player.pos.y > e.pos.y + 0.2;
      if (stomping) {
        e.alive = false;
        e.squash = 0.01;
        player.vel.y = e.rolly ? 12 : 9;   // rebond sur la boule !
        fx.pop(e.mesh.position);
        sfx.stomp();
        player.coins += 1;
        showMsg('Sautille ! +1 pièce', '#ffd93b', 1);
      } else {
        if (player.takeHit(e.pos)) {
          sfx.hurt();
          showMsg('Aïe !', '#ff4d6d', 1);
          if (player.hearts <= 0) { player.hearts = 3; player.respawn(); showMsg('Réessaie !', '#fff', 2); }
        }
      }
    }
  }
}

// ----- Bowser -----
function updateBoss(dt) {
  const b = world.boss;
  if (!b) return;

  if (!b.alive) {
    // tombé à la renverse
    if (b.mesh.rotation.x > -1.5) b.mesh.rotation.x -= dt * 2;
    return;
  }

  b.invuln = Math.max(0, b.invuln - dt);
  const dx = player.pos.x - b.pos.x;
  const dz = player.pos.z - b.pos.z;
  const chasing = Math.abs(dx) < 15 && Math.abs(dz) < 9;
  const speed = 2.5 + (3 - b.hp) * 1.3; // de plus en plus rapide

  if (chasing) {
    b.pos.x += Math.sign(dx) * speed * dt;
    b.pos.z += Math.sign(dz) * Math.min(speed, Math.abs(dz)) * dt;
    b.mesh.rotation.y = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
  } else {
    if (b.pos.x < b.x0) b.dir = 1;
    if (b.pos.x > b.x1) b.dir = -1;
    b.pos.x += (b.dir || 1) * 2 * dt;
    b.mesh.rotation.y = (b.dir || 1) > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  b.mesh.position.set(b.pos.x, Math.abs(Math.sin(performance.now() / 300)) * 0.15, b.pos.z);
  b.mesh.visible = b.invuln <= 0 || Math.floor(performance.now() / 80) % 2 === 0;

  // crache des boules de feu
  b.fireTimer -= dt;
  if (b.fireTimer <= 0 && chasing) {
    b.fireTimer = 3 - (3 - b.hp) * 0.6;
    const from = b.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
    const dir = player.pos.clone().add(new THREE.Vector3(0, 1, 0)).sub(from).normalize().multiplyScalar(9);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff5722, emissive: 0xff3d00, emissiveIntensity: 1.5 }));
    m.position.copy(from);
    scene.add(m);
    fireballs.push({ mesh: m, vel: dir, life: 4 });
    sfx.drill();
  }

  // le joueur saute sur Bowser (3 fois) ou prend un coup
  if (Math.abs(dx) < 1.9 && Math.abs(dz) < 1.6 && Math.abs(player.pos.y - b.pos.y) < 2.6) {
    const stomping = player.vel.y < 0 && player.pos.y > b.pos.y + 1.8;
    if (stomping && b.invuln <= 0) {
      b.hp--;
      b.invuln = 1.2;
      player.vel.y = 13;
      spawnParticles(b.pos.clone().add(new THREE.Vector3(0, 2, 0)), [0x7cb342, 0xff5722], 20, 6);
      sfx.stomp();
      if (b.hp > 0) showMsg(`Bowser vacille ! Encore ${b.hp} ${b.hp > 1 ? 'coups' : 'coup'} !`, '#ff8a65', 2);
      else bossDefeated();
    } else if (b.invuln <= 0) {
      if (player.takeHit(b.pos)) {
        sfx.hurt();
        showMsg('Bowser est féroce !', '#ff4d6d', 1.2);
        if (player.hearts <= 0) { player.hearts = 3; player.respawn(); showMsg('Réessaie !', '#fff', 2); }
      }
    }
  }
}

function bossDefeated() {
  const b = world.boss;
  b.alive = false;
  b.mesh.visible = true;
  world.goalActive = true;
  if (world.princess) world.princess.mesh.visible = true;
  spawnParticles(b.pos.clone().add(new THREE.Vector3(0, 2, 0)), [0xffd93b, 0xff5722, 0x7cb342], 40, 8);
  showMsg('BOWSER EST VAINCU ! Va chercher la princesse !', '#ffd93b', 3.5);
  sfx.win();
}

function updateFireballs(dt) {
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const f = fireballs[i];
    f.life -= dt;
    f.mesh.position.addScaledVector(f.vel, dt);
    f.mesh.rotation.x += dt * 10;
    let dead = f.life <= 0 || f.mesh.position.y < 0.2;
    if (!dead && f.mesh.position.distanceTo(player.pos) < 1.2) {
      if (player.takeHit(f.mesh.position)) sfx.hurt();
      dead = true;
    }
    if (dead) { scene.remove(f.mesh); fireballs.splice(i, 1); }
  }
}

// ----- Boucle -----
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  pollGamepad(dt);
  if (!player.won) {
    player.update(dt, input, world, fx);
    updateVehicle();
  }
  updateEnemies(dt);
  updateBoss(dt);
  updateFireballs(dt);

  // caméra : suit le joueur derrière, selon l'angle yaw
  const target = player.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
  const camPos = new THREE.Vector3(
    target.x + Math.sin(input.yaw) * camDist,
    target.y + camDist * 0.55 + 1,
    target.z + Math.cos(input.yaw) * camDist,
  );
  camera.position.lerp(camPos, Math.min(1, dt * 6));
  camera.lookAt(target);

  // animations du décor
  for (const a of world.animatables) {
    if (a.kind === 'coin') a.mesh.rotation.y += dt * a.speed;
    else if (a.kind === 'flower') a.mesh.rotation.y += dt * a.speed;
    else if (a.kind === 'ring') a.mesh.rotation.z += dt * a.speed;
    else if (a.kind === 'lava') { a.mesh.position.y = a.base + Math.sin(performance.now() / 400 * a.speed) * 0.05; }
    else if (a.kind === 'bounce') { a.mesh.position.y = a.base + Math.sin(performance.now() / 300 * a.speed) * 0.08; }
  }
  for (const c of world.clouds) {
    c.g.position.x += c.speed * dt;
    if (c.g.position.x > 180) c.g.position.x = -30;
  }

  // particules
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y -= 12 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 5;
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }
  // nuages de prout
  for (let i = cloudsFx.length - 1; i >= 0; i--) {
    const c = cloudsFx[i];
    c.life -= dt;
    c.mesh.scale.multiplyScalar(1 + dt * 3);
    c.mesh.material.opacity = Math.max(0, c.life);
    if (c.life <= 0) { scene.remove(c.mesh); cloudsFx.splice(i, 1); }
  }

  if (msgTimer > 0) {
    msgTimer -= dt;
    if (msgTimer <= 0) msgEl.style.opacity = 0;
  }

  updateHUD();
  renderer.render(scene, camera);
}

loadLevel(0);
animate();