import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';

const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const vec = (x, y, z) => new CANNON.Vec3(x, y, z);
const tv = (p, dy = 0) => new THREE.Vector3(p.x, p.y + dy, p.z);
const fmt1 = n => n.toFixed(1).replace('.', ',');

/* ---------------- Speicherstand ---------------- */
const SAVE_KEY = 'blauwiesanta-v1';
const save = { unlocked: 1, stars: {}, best: {}, seenIntro: false, muted: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

/* ---------------- Sound (synthetisch) ---------------- */
let ac = null, master = null;
function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); } catch (e) { ac = null; }
}
function tone(f, dur, type = 'sine', vol = 0.2, when = 0, slide = 0) {
  if (!ac || save.muted) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 2000, q = 1, type = 'bandpass', when = 0) {
  if (!ac || save.muted) return;
  const t = ac.currentTime + when, len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource(); s.buffer = buf;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
  const g = ac.createGain(); g.gain.value = vol;
  s.connect(fl).connect(g).connect(master); s.start(t);
}
function voice(f, dur, when, formant = 600, vol = 0.5) {
  if (!ac || save.muted) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.1, t); o.frequency.linearRampToValueAtTime(f * 0.85, t + dur);
  fl.type = 'bandpass'; fl.frequency.value = formant; fl.Q.value = 3;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  bell() { [1, 2.76, 5.4].forEach((m, i) => tone(988 * m, 1.3 - i * 0.35, 'sine', 0.14 / (i + 1))); },
  thud(v = 6) { const k = Math.min(1, v / 10); noise(0.12, 0.15 + 0.3 * k, 200 + 300 * k, 1, 'lowpass'); tone(70 + 40 * k, 0.2, 'sine', 0.35 * k, 0, 0.5); },
  hit(v) { const k = Math.min(1, v / 8); noise(0.06, 0.05 + 0.2 * k, 300 + 600 * k, 1.2, 'lowpass'); },
  glass() { for (let i = 0; i < 7; i++) tone(2200 + Math.random() * 3200, 0.2 + Math.random() * 0.35, 'triangle', 0.05, i * 0.025); noise(0.45, 0.22, 5000, 0.7, 'highpass'); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.5, 'triangle', 0.14, i * 0.09); tone(f * 2, 0.4, 'sine', 0.04, i * 0.09); }); setTimeout(sfx.bell, 480); },
  burp(len = 0.7) {
    if (!ac || save.muted) return;
    const t = ac.currentTime, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(80, 100), t); o.frequency.linearRampToValueAtTime(58, t + len);
    lfo.frequency.value = rnd(22, 30); lg.gain.value = 24; lfo.connect(lg).connect(o.frequency);
    fl.type = 'bandpass'; fl.frequency.value = 460; fl.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(fl).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  },
  hoho() { [0, 0.3, 0.6].forEach(w => voice(105, 0.24, w, 560)); },
  hicks() { voice(220, 0.09, 0, 900, 0.4); },
  rip() { noise(0.28, 0.35, 2500, 0.6, 'bandpass'); noise(0.15, 0.2, 5000, 1, 'highpass', 0.08); },
  jump() { tone(220, 0.2, 'triangle', 0.15, 0, 2); },
  slurp() { for (let i = 0; i < 4; i++) noise(0.07, 0.18, 700 + i * 150, 4, 'bandpass', i * 0.08); tone(300, 0.15, 'sine', 0.1, 0.35, 1.6); },
  click() { noise(0.03, 0.35, 4000, 1, 'highpass'); noise(0.05, 0.2, 1500, 1, 'bandpass', 0.06); },
  woo() { voice(330, 0.5, 0, 1200, 0.25); },
  kiss() { tone(900, 0.08, 'sine', 0.2, 0, 1.8); },
  splash() { noise(0.5, 0.35, 900, 0.6); tone(300, 0.25, 'sine', 0.15, 0.02, 0.4); },
  fail() { tone(300, 0.6, 'sawtooth', 0.07, 0, 0.45); },
};

/* ---------------- Renderer, Szene, Licht ---------------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1b2d);
scene.fog = new THREE.Fog(0x0f1b2d, 16, 38);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
const hemi = new THREE.HemisphereLight(0xffe2b8, 0x24304f, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a8, 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
{ const sc = sun.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40; }
scene.add(sun, sun.target);
let root = new THREE.Group(); scene.add(root);

/* ---------------- Physik ---------------- */
const world = new CANNON.World({ gravity: vec(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 14;
world.defaultContactMaterial.friction = 0.4;
world.defaultContactMaterial.restitution = 0.15;
const G_DEF = 1, G_RAG = 8, G_PROJ = 16;

/* ---------------- Texturen ---------------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const speckle = (g, w, h, n, a, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${pick(cols)},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
const TEX = {
  carpet: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#86283a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, .14, ['255,190,150', '40,0,12']); g.strokeStyle = 'rgba(246,197,96,.35)'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20); }),
  wood: canvasTex(256, 256, (g, w) => { const cols = ['#9a6a3e', '#a7744a', '#8f6038', '#b07c50']; for (let r = 0; r < 8; r++) { g.fillStyle = cols[r % 4]; g.fillRect(0, r * 32, w, 32); g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(0, r * 32, w, 2); g.fillRect((r * 97) % w, r * 32, 2, 32); } }),
  pinkwall: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8a2a4a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,200,220,.12)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); g.fillStyle = 'rgba(255,215,120,.45)'; for (let y = 16; y < h; y += 32) for (let x = 22; x < w; x += 32) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }),
  clubwall: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#26123a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,79,160,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 8); g.stroke(); } }),
  clubfloor: canvasTex(128, 128, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#1a1024' : '#3a1846'; g.fillRect(x * 32, y * 32, 32, 32); } }),
  snow: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e9f1fb'; g.fillRect(0, 0, w, h); speckle(g, w, h, 600, .35, ['255,255,255', '150,175,210']); }),
  roof: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6b2a22'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 3 ? '#7a3328' : '#5e241d'; g.fillRect(x * 32 + (y % 2) * 16, y * 16, 30, 14); } g.fillStyle = 'rgba(255,255,255,.55)'; speckle(g, w, h, 500, .6, ['255,255,255']); }),
  cobble: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4a4a55'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(230,6%,${30 + Math.random() * 14}%)`; g.beginPath(); g.ellipse(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 7, 6, 0, 0, 7); g.fill(); } speckle(g, w, h, 300, .5, ['255,255,255']); }),
  night: canvasTex(256, 160, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1635'); gr.addColorStop(1, '#3a4f88'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(196, 40, 18, 0, 7); g.fill(); for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 1.8 + .4, 0, 7); g.fill(); } }),
  hearts: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ff7fb6'; g.fillRect(0, 0, w, h); g.fillStyle = '#d4145a'; for (const [x, y] of [[16, 16], [48, 40], [20, 50], [50, 12]]) { g.beginPath(); g.arc(x - 3, y, 4, 0, 7); g.arc(x + 3, y, 4, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 7, y + 1); g.lineTo(x, y + 9); g.lineTo(x + 7, y + 1); g.fill(); } }),
  mosaic: canvasTex(64, 32, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(${20 + Math.random() * 20},${40 + Math.random() * 30}%,${45 + Math.random() * 35}%)`; g.fillRect(x * 8, y * 8, 8, 8); } }),
  lace: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#b0123a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a0008'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6, 0, 7); g.stroke(); } }),
};
TEX.mosaic.magFilter = THREE.NearestFilter;
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, envMapIntensity: 0.55, ...o });
const GOLD = () => M(0xe0b048, { metalness: 0.85, roughness: 0.28, envMapIntensity: 1.1 });
function texMat(tex, rx, ry, o = {}) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return M(0xffffff, { map: t, ...o }); }
function textTex(text, bg = '#c8243a', fg = '#f6c560', w = 1024, h = 160) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.font = `${Math.floor(h * 0.5)}px "Lilita One", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4, w - 60);
  });
}
function sign(text, w, h, x, y, z, ry = 0, bg, fg, glow) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textTex(text, bg, fg, 1024, Math.round(1024 * h / w)), roughness: .7, side: THREE.DoubleSide, emissive: glow ? 0xffffff : 0, emissiveIntensity: glow ? .35 : 0 }));
  m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
}

/* ---------------- Entitäten ---------------- */
const ents = [];
function shadow(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function addEnt(mesh, body) {
  if (mesh) { shadow(mesh); root.add(mesh); }
  if (body) { world.addBody(body); if (mesh) { mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); } }
  const e = { mesh, body }; ents.push(e); return e;
}
function removeEnt(e) { if (e.body) world.removeBody(e.body); if (e.mesh) root.remove(e.mesh); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); }
const asMat = m => (typeof m === 'number' ? M(m) : m);
function box(w, h, d, x, y, z, mat, mass = 0, o = {}) {
  const mesh = mat ? new THREE.Mesh(new THREE.BoxGeometry(w, h, d), asMat(mat)) : null;
  const body = new CANNON.Body({ mass, shape: new CANNON.Box(vec(w / 2, h / 2, d / 2)), position: vec(x, y, z), ...o });
  return addEnt(mesh, body);
}
function deco(mesh, x = 0, y = 0, z = 0) { mesh.position.set(x, y, z); shadow(mesh); root.add(mesh); return mesh; }

/* ---------------- Modelle ---------------- */
function mkGift(s, color, ribbon = 0xf6c560) {
  const g = new THREE.Group(), rm = M(ribbon, { metalness: 0.3, roughness: 0.4 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M(color, { roughness: 0.5 })));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.16), rm));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 0.16, s * 1.02, s * 1.02), rm));
  return g;
}
function gift(x, y, z, s, color, mass = 0.4) { return addEnt(mkGift(s, color, pick([0xf6c560, 0xffffff, 0xc8243a])), new CANNON.Body({ mass, shape: new CANNON.Box(vec(s / 2, s / 2, s / 2)), position: vec(x, y, z) })); }
function starGeo(R = 0.3, r = 0.13, depth = 0.1) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.center(); return g;
}
function mkTree(h = 2.6) {
  const g = new THREE.Group(), gm = M(0x1f6b45, { roughness: 0.8 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.4, 10), M(0x6b4022)); trunk.position.y = 0.2; g.add(trunk);
  const cols = [0xc8243a, 0xf6c560, 0x3d7bd9, 0xe85fa8, 0xffffff];
  for (let i = 0; i < 4; i++) {
    const r = 0.95 - i * 0.2, ch = h * 0.34, y = 0.4 + i * h * 0.19 + ch / 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 14), gm); c.position.y = y; g.add(c);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + i, col = cols[(k + i) % 5]; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), M(col, { metalness: .5, roughness: .2, emissive: col, emissiveIntensity: .2 })); b.position.set(Math.cos(a) * r * 0.78, y - ch * 0.32, Math.sin(a) * r * 0.78); g.add(b); }
  }
  const st = new THREE.Mesh(starGeo(0.2, 0.09, 0.06), M(0xffd76a, { emissive: 0xffb830, emissiveIntensity: 1.2 })); st.position.y = 0.45 + h * 0.95; g.add(st);
  return g;
}
function tree(x, z, h = 2.4, mass = 0) {
  const t = mkTree(h); t.children.forEach(c => c.position.y -= h / 2);
  return addEnt(t, new CANNON.Body({ mass, shape: new CANNON.Cylinder(0.45, 0.7, h, 10), position: vec(x, h / 2, z), angularDamping: .3 }));
}
function bottle(x, y, z, col = 0x2f6b3a, label = 0xf6e7c4) {
  const g = new THREE.Group(), gm = M(col, { roughness: .08, metalness: .1, envMapIntensity: 1.5 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 14), gm));
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 0.2, 12), gm); n.position.y = 0.3; g.add(n);
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10), GOLD()); foil.position.y = 0.42; g.add(foil);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.113, 0.16, 14), M(label)));
  const body = new CANNON.Body({ mass: 0.4, position: vec(x, y, z) });
  body.addShape(new CANNON.Cylinder(0.11, 0.11, 0.42, 10)); body.addShape(new CANNON.Cylinder(0.05, 0.1, 0.2, 8), vec(0, 0.3, 0));
  return addEnt(g, body);
}
function mkMug(col = 0xc8243a) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.32, 16), M(col, { roughness: .35 })));
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), M(col)); h.position.x = 0.17; g.add(h);
  const wine = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), M(0x5a0a14, { roughness: .1, emissive: 0x3a0008, emissiveIntensity: .5 })); wine.rotation.x = -Math.PI / 2; wine.position.y = 0.14; g.add(wine);
  return g;
}
function mkChair() {
  const g = new THREE.Group(), cm = M(0x2b2f3a, { roughness: .7 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), cm); g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.08), cm); back.position.set(0, 0.32, -0.24); g.add(back);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), M(0x999999, { metalness: .8, roughness: .3 })); pole.position.y = -0.22; g.add(pole);
  return g;
}
function chair(x, z, ry = 0, col) {
  const mesh = mkChair(); if (col) mesh.children[0].material = mesh.children[1].material = M(col);
  const body = new CANNON.Body({ mass: 1.2, position: vec(x, 0.42, z), linearDamping: 0.2 });
  body.addShape(new CANNON.Box(vec(0.28, 0.06, 0.28))); body.addShape(new CANNON.Box(vec(0.28, 0.3, 0.04)), vec(0, 0.32, -0.24)); body.addShape(new CANNON.Box(vec(0.05, 0.2, 0.05)), vec(0, -0.22, 0));
  body.quaternion.setFromEuler(0, ry, 0);
  return addEnt(mesh, body);
}
function snowman(x, z) {
  const g = new THREE.Group(), w = M(0xffffff, { roughness: .9 });
  for (const [r, y] of [[0.42, 0.42], [0.3, 1.05], [0.21, 1.5]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), w); s.position.y = y - 0.8; g.add(s); }
  const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 8), M(0xff7a1a)); n.rotation.x = Math.PI / 2; n.position.set(0, 0.7, 0.28); g.add(n);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.25, 12), M(0x111111)); hat.position.y = 0.95; g.add(hat);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), M(0x111111)); e.position.set(s * 0.07, 0.76, 0.19); g.add(e); }
  const body = new CANNON.Body({ mass: 2, position: vec(x, 0.8, z) });
  body.addShape(new CANNON.Sphere(0.42), vec(0, -0.38, 0)); body.addShape(new CANNON.Sphere(0.3), vec(0, 0.25, 0)); body.addShape(new CANNON.Sphere(0.21), vec(0, 0.7, 0));
  return addEnt(g, body);
}
// Figuren: Füße bei y=0. o: {top, bottom, legs, hair, bun, ears, skinTop, lace, hat, glasses, curlers}
function mkFigure(o = {}) {
  const g = new THREE.Group(), skin = M(o.skin || 0xf2c3a0, { roughness: .65 });
  const legM = o.legs ? M(o.legs, { roughness: .5 }) : skin;
  const parts = {};
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.6, 4, 10), legM); l.position.set(s * 0.11, 0.4, 0); g.add(l); }
  const hipM = o.bottom ? (o.lace ? M(0xffffff, { map: TEX.lace }) : M(o.bottom)) : skin;
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.26, 16), hipM); hips.position.y = 0.84; g.add(hips);
  const torsoM = o.skinTop ? skin : M(o.top || 0x1d8a5a, { roughness: .85 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.52, 16), torsoM); torso.position.y = 1.2; g.add(torso);
  if (o.skinTop && o.top) {
    const bra = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.255, 0.14, 16), o.lace ? M(0xffffff, { map: TEX.lace }) : M(o.top, { roughness: .4 })); bra.position.y = 1.32; g.add(bra);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), o.lace ? M(0xffffff, { map: TEX.lace }) : M(o.top, { roughness: .4 })); c.position.set(s * 0.1, 1.33, 0.19); c.scale.z = 0.7; g.add(c); }
  }
  if (o.belt) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 16), M(o.belt)); b.position.y = 0.97; g.add(b); }
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.3, 1.42, 0);
    const am = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.45, 4, 8), o.sleeves ? M(o.top) : skin); am.position.y = -0.27; a.add(am);
    a.rotation.z = s * 0.25; g.add(a); parts[s < 0 ? 'armL' : 'armR'] = a;
  }
  const head = new THREE.Group(); head.position.y = 1.66; g.add(head); parts.head = head;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), skin));
  const hm = M(o.hair || 0x5a3a20, { roughness: .8 });
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); h.position.y = 0.02; h.rotation.x = -0.25; head.add(h);
  if (o.bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), hm); b.position.set(0, 0.2, -0.08); head.add(b); }
  if (o.long) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.45, 14, 1, true), M(o.hair, { side: THREE.DoubleSide })); b.position.set(0, -0.12, -0.05); head.add(b); }
  if (o.curlers) for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), M(pick([0xff7fb6, 0x7fc8ff, 0xf6c560]))); c.rotation.z = Math.PI / 2; c.position.set(0, 0.16 - i * 0.02, 0.12 - i * 0.06); head.add(c); }
  if (o.ears) for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), skin); e.position.set(s * 0.2, 0.04, 0); e.rotation.z = -s * 1.1; head.add(e); }
  const em = M(0x1a1010);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), em); e.position.set(s * 0.07, 0.03, 0.17); head.add(e); }
  const lip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M(o.lips || 0xd02050)); lip.scale.set(1.2, 0.5, 0.5); lip.position.set(0, -0.07, 0.175); head.add(lip);
  if (o.glasses) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), em); r.position.set(s * 0.07, 0.03, 0.19); head.add(r); }
  if (o.hat) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 12), M(o.hat)); c.position.set(0, 0.27, -0.03); c.rotation.x = -0.3; head.add(c); const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xffffff)); p.position.set(0, 0.4, -0.1); head.add(p); }
  g.userData.parts = parts; g.userData.seed = Math.random() * 10;
  return g;
}
function npc(o, x, z, ry = 0, y = 0, collide = true) {
  const f = mkFigure(o); f.rotation.y = ry; deco(f, x, y, z);
  if (collide) addEnt(null, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.3, 0.3, 1.8, 10), position: vec(x, y + 0.9, z) }));
  return f;
}
function animFigure(f, t, mode) {
  const p = f.userData.parts, s = f.userData.seed;
  if (mode === 'dance') { f.rotation.z = Math.sin(t * 4 + s) * 0.12; p.armL.rotation.z = -1.8 + Math.sin(t * 4 + s) * 0.6; p.armR.rotation.z = 1.8 + Math.sin(t * 4 + s + 1) * 0.6; p.head.rotation.z = Math.sin(t * 4 + s) * 0.2; f.position.y = (f.userData.baseY ?? 0) + Math.abs(Math.sin(t * 4 + s)) * 0.06; }
  else if (mode === 'throw') { p.armR.rotation.x = Math.sin(t * 8) > 0.7 ? -2.5 : -0.3; p.armL.rotation.z = -0.5 + Math.sin(t * 3) * 0.2; }
  else if (mode === 'photo') { p.armL.rotation.x = -1.4; p.armR.rotation.x = -1.4; }
  else { p.head.rotation.y = Math.sin(t * 0.8 + s) * 0.4; }
}

/* ---------------- Partikel, Labels, Schnee ---------------- */
const parts = [];
function burst(p, n = 60, colors = [0xc8243a, 0xf6c560, 0xffffff, 0x1d8a5a, 0xe85fa8], speed = 5, size = 0.08, up = 5, life = 2.2) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.6), new THREE.MeshBasicMaterial({ color: pick(colors), side: THREE.DoubleSide, transparent: true }));
    m.position.copy(p); scene.add(m);
    parts.push({ m, v: new THREE.Vector3(rnd(-1, 1) * speed, rnd(0.4, 1) * up, rnd(-1, 1) * speed), r: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), 0), life: rnd(life * .7, life), g: 6 });
  }
}
function cloud(p, n = 16, col = 0x9bd67a) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.12, 0.25), 8, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55 }));
    m.position.copy(p); scene.add(m);
    parts.push({ m, v: new THREE.Vector3(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)).multiplyScalar(1.2), r: new THREE.Vector3(), life: rnd(0.8, 1.4), g: -0.5, fade: true });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt; q.v.y -= q.g * dt; q.v.multiplyScalar(0.985);
    q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += q.r.x * dt; q.m.rotation.y += q.r.y * dt;
    if (q.fade) { q.m.material.opacity = Math.max(0, q.life) * 0.5; q.m.scale.multiplyScalar(1 + dt); }
    if (q.life <= 0) { scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); parts.splice(i, 1); }
  }
}
const labels = [];
function label(text, pos, ms = 2000, cls = '') {
  const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text; document.body.appendChild(el);
  labels.push({ el, pos: pos.clone(), t: 0, ms: ms / 1000 });
}
const tmpV = new THREE.Vector3();
function updateLabels(dt) {
  for (let i = labels.length - 1; i >= 0; i--) {
    const l = labels[i]; l.t += dt; l.pos.y += dt * 0.6;
    tmpV.copy(l.pos).project(camera);
    l.el.style.left = ((tmpV.x * .5 + .5) * innerWidth) + 'px'; l.el.style.top = ((-tmpV.y * .5 + .5) * innerHeight) + 'px';
    l.el.style.opacity = l.t > l.ms - 0.4 ? Math.max(0, (l.ms - l.t) / 0.4) : 1;
    if (l.t > l.ms) { l.el.remove(); labels.splice(i, 1); }
  }
}
const SNOW_N = 600, SX = 9, SY = 9, SZ = 12;
const snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(SNOW_N * 3);
for (let i = 0; i < SNOW_N; i++) { snowPos[i * 3] = rnd(-SX, SX); snowPos[i * 3 + 1] = rnd(0, SY); snowPos[i * 3 + 2] = rnd(-SZ, SZ); }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowTex = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.1, map: snowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
snow.frustumCulled = false; scene.add(snow);
function updateSnow(dt, t, c) {
  for (let i = 0; i < SNOW_N; i++) {
    const k = i * 3; snowPos[k + 1] -= dt * (0.5 + (i % 7) * 0.08); snowPos[k] += Math.sin(t + i) * dt * 0.15;
    if (snowPos[k + 1] < 0) snowPos[k + 1] = SY;
    if (snowPos[k] < c.x - SX) snowPos[k] += 2 * SX; else if (snowPos[k] > c.x + SX) snowPos[k] -= 2 * SX;
    if (snowPos[k + 2] < c.z - SZ) snowPos[k + 2] += 2 * SZ; else if (snowPos[k + 2] > c.z + SZ) snowPos[k + 2] -= 2 * SZ;
  }
  snowGeo.attributes.position.needsUpdate = true;
}
const lightsArr = [];
function fairyLights(x0, x1, z, y0, ry = 0, cx = 0) {
  const n = Math.max(4, Math.floor(Math.abs(x1 - x0) * 3.5)), cols = [0xff4040, 0xffd040, 0x40a0ff, 0x60ff80, 0xff60c0];
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= n; i++) { const f = i / n; pts.push(new THREE.Vector3(x0 + (x1 - x0) * f, y0 - 0.3 * Math.abs(Math.sin(f * Math.PI * 3)), 0)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 4), M(0x1a2a1a)));
  pts.forEach((p, i) => { const c = cols[i % 5]; const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 })); m.position.copy(p).add(new THREE.Vector3(0, -0.06, 0)); g.add(m); lightsArr.push(m); });
  g.position.set(cx, 0, z); g.rotation.y = ry; root.add(g);
}

/* ---------------- Raum ---------------- */
function room(L, o) {
  const { W, D } = o, z0 = o.z0 ?? 0, T = 0.25, H = o.h ?? 3;
  box(W, 0.4, D, 0, -0.2, z0, texMat(o.floor, W / 2, D / 2, { roughness: o.rough ?? .8 }));
  const wm = o.wall ? texMat(o.wall, D / 1.6, H / 1.6) : null;
  for (const s of [-1, 1]) box(T, H, D + 2 * T, s * (W / 2 + T / 2), H / 2, z0, wm);
  box(W, 0.5, T, 0, 0.25, z0 + D / 2 + T / 2, wm || 0x6a4a35);
  box(W, 8, T, 0, 4, z0 + D / 2 + T / 2, null);
  if (!o.noBack) box(W + 0.5, H, T, 0, H / 2, z0 - D / 2 - T / 2, o.wall ? texMat(o.wall, W / 1.6, H / 1.6) : null);
  if (o.lights !== false) { fairyLights(-W / 2, W / 2, z0 - D / 2 + 0.06, H - 0.1); fairyLights(-D / 2, D / 2, 0, H - 0.1, Math.PI / 2, -W / 2 + 0.06); }
}
function glassPanes(L, x0, x1, y0, y1, z, cols = 3, rows = 2) {
  const gm = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: .05, metalness: .1, transparent: true, opacity: .3, envMapIntensity: 1.5 });
  const pw = (x1 - x0) / cols, ph = (y1 - y0) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const e = box(pw - 0.02, ph - 0.02, 0.04, x0 + pw * (i + .5), y0 + ph * (j + .5), z, gm, 0.25);
    e.mesh.castShadow = false; e.body.allowSleep = true; e.body.sleepSpeedLimit = 0.2; e.body.sleep();
    e.body.addEventListener('collide', ev => {
      if (e.broken) return;
      if (Math.abs(ev.contact.getImpactVelocityAlongNormal()) > 1.2) { e.broken = true; L.broken = (L.broken || 0) + 1; sfx.glass(); burst(e.mesh.position.clone(), 16, [0xdff2ff, 0xffffff], 2.5, 0.06, 2); }
    });
  }
}

/* ---------------- Santa (Gliederpuppe) ---------------- */
const CLOTHES = [
  { k: 'hat', n: 'Mütze', line: 'Die Mütze ist weg. Der Anfang vom Ende.' },
  { k: 'coat', n: 'Mantel', line: 'Mantel weg. Darunter: 300 Jahre Plätzchen und ein Tattoo, auf dem „Rudolph forever“ steht.' },
  { k: 'belt', n: 'Gürtel', line: 'Der Gürtel fliegt. Mrs. Claus hat ihn seit 1987 nicht mehr aufgekriegt. Jetzt geht es plötzlich.' },
  { k: 'boots', n: 'Stiefel', line: 'Stiefel weg. Der Geruch erreicht gerade Grönland.' },
  { k: 'pants', n: 'Hose', line: 'Die Hose ist weg. Herzchen-Boxershorts. Natürlich. Die Rentiere wenden sich ab.' },
  { k: 'shirt', n: 'Unterhemd', line: 'Das Unterhemd auch. Brusthaar wie ein Lametta-Teppich. Sexy ist anders. Oder genau so, je nach Promille.' },
  { k: 'boxers', n: 'Boxershorts', line: 'Und da fliegen die Boxershorts. Zensurbalken aktiviert. Es ist KALT, okay?!' },
];
const STAND = 1.05, UPV = vec(0, 1, 0), FWD = vec(0, 0, 1);
let santa = null;
function makeSanta(x, y, z) {
  const S = { parts: [], wear: {}, ci: 0, down: 0, tilt: 0, phase: 0, face: Math.PI, wob: new THREE.Vector3(), jumpCd: 0, burpCd: 0, lastLoss: -9, falls: 0, lastHit: 0, airT: 0 };
  const skin = M(0xf5c4a4, { roughness: .6 }), red = M(0xc8243a, { roughness: .75 }), white = M(0xfaf6ee, { roughness: .9 }), black = M(0x1a1414, { roughness: .5 });
  const hearts = M(0xffffff, { map: TEX.hearts, roughness: .7 });
  const W = (k, m) => { (S.wear[k] = S.wear[k] || []).push(m); return m; };
  const mk = (shape, mass, px, py, pz, mesh) => {
    const b = new CANNON.Body({ mass, shape, position: vec(px, py, pz), linearDamping: 0.05, angularDamping: 0.2, collisionFilterGroup: G_RAG, collisionFilterMask: G_DEF | G_PROJ });
    b.allowSleep = false; addEnt(mesh, b); S.parts.push(b); return b;
  };
  // Rumpf
  const tg = new THREE.Group();
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), skin); belly.scale.set(0.9, 1.0, 0.78); tg.add(belly);
  const navel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xc08870)); navel.position.set(0, -0.08, 0.33); tg.add(navel);
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(0xd88a80)); n.position.set(s * 0.15, 0.17, 0.315); tg.add(n); }
  const fur = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M(0xdedede, { roughness: 1 })); fur.scale.set(2.2, 1.4, 0.4); fur.position.set(0, 0.2, 0.32); tg.add(fur);
  const cheeks = []; for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skin); c.position.set(s * 0.15, -0.3, -0.16); c.visible = false; tg.add(c); cheeks.push(c); }
  W('shirt', tg.add(new THREE.Mesh(new THREE.SphereGeometry(0.43, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), white)) && tg.children[tg.children.length - 1]);
  tg.children[tg.children.length - 1].scale.set(0.91, 1.0, 0.79);
  const box1 = new THREE.Mesh(new THREE.SphereGeometry(0.435, 28, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42), hearts); box1.scale.set(0.92, 1.0, 0.8); tg.add(box1); W('boxers', box1);
  const pant = new THREE.Mesh(new THREE.SphereGeometry(0.445, 28, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), red); pant.scale.set(0.93, 1.0, 0.81); tg.add(pant); W('pants', pant);
  const coat = new THREE.Mesh(new THREE.SphereGeometry(0.455, 28, 20), red); coat.scale.set(0.94, 1.02, 0.83); tg.add(coat); W('coat', coat);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.05), white); trim.position.set(0, 0, 0.37); tg.add(trim); W('coat', trim);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 28), white); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.85; hem.position.y = -0.3; tg.add(hem); W('coat', hem);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 28), black); belt.scale.z = 0.86; belt.position.y = -0.1; tg.add(belt); W('belt', belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.04), GOLD()); buckle.position.set(0, -0.1, 0.37); tg.add(buckle); W('belt', buckle);
  const cm = new THREE.MeshBasicMaterial({ map: TEX.mosaic });
  const censor = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), cm); censor.position.set(0, -0.36, 0.33); censor.rotation.x = 0.35; censor.visible = false; tg.add(censor);
  const censorB = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), cm); censorB.position.set(0, -0.32, -0.36); censorB.rotation.y = Math.PI; censorB.visible = false; tg.add(censorB);
  S.naked = [censor, censorB, ...cheeks];
  S.torso = mk(new CANNON.Box(vec(0.34, 0.42, 0.28)), 6, x, y, z, tg);
  // Kopf
  const hg = new THREE.Group();
  hg.add(new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 16), skin));
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), white); beard.scale.set(1, 1.15, 0.8); beard.position.set(0, -0.13, 0.08); hg.add(beard);
  const must = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 12, Math.PI), white); must.position.set(0, -0.02, 0.2); must.rotation.z = Math.PI; hg.add(must);
  S.nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), M(0xff8a8a, { emissive: 0xff2020, emissiveIntensity: 0 })); S.nose.position.set(0, 0.02, 0.21); hg.add(S.nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), black); e.position.set(s * 0.075, 0.08, 0.18); e.scale.y = 0.35; hg.add(e); const lid = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin); lid.position.set(s * 0.075, 0.08, 0.18); hg.add(lid); }
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.44, 16), red); hat.position.set(0, 0.29, -0.05); hat.rotation.x = -0.45; hg.add(hat); W('hat', hat);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 20), white); brim.rotation.x = Math.PI / 2; brim.position.y = 0.12; hg.add(brim); W('hat', brim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), white); pom.position.set(0, 0.47, -0.22); hg.add(pom); W('hat', pom);
  S.head = mk(new CANNON.Sphere(0.22), 1, x, y + 0.66, z, hg);
  // Gliedmaßen
  const arm = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.4, 4, 10), skin)); const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.34, 4, 10), red); sl.position.y = 0.05; g.add(sl); W('coat', sl); const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 6, 12), white); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.17; g.add(cuff); W('coat', cuff); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), black); gl.position.y = -0.27; g.add(gl); W('coat', gl); const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skin); hand.position.y = -0.27; g.add(hand); return g; };
  const leg = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 4, 10), skin)); const pl = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 4, 10), red); pl.position.y = 0.06; g.add(pl); W('pants', pl); const bt = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.28), black); bt.position.set(0, -0.26, 0.04); g.add(bt); W('boots', bt); const ft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin); ft.scale.set(1, 0.6, 1.4); ft.position.set(0, -0.3, 0.05); g.add(ft); return g; };
  const armL = mk(new CANNON.Box(vec(0.09, 0.27, 0.09)), 0.6, x - 0.47, y + 0.05, z, arm());
  const armR = mk(new CANNON.Box(vec(0.09, 0.27, 0.09)), 0.6, x + 0.47, y + 0.05, z, arm());
  const legL = mk(new CANNON.Box(vec(0.11, 0.3, 0.11)), 0.9, x - 0.17, y - 0.74, z, leg());
  const legR = mk(new CANNON.Box(vec(0.11, 0.3, 0.11)), 0.9, x + 0.17, y - 0.74, z, leg());
  S.legs = [legL, legR]; S.arms = [armL, armR];
  const P = (a, pa, b, pb) => world.addConstraint(new CANNON.PointToPointConstraint(a, vec(...pa), b, vec(...pb)));
  P(S.torso, [0, 0.42, 0], S.head, [0, -0.24, 0]);
  P(S.torso, [-0.38, 0.3, 0], armL, [0, 0.27, 0]); P(S.torso, [0.38, 0.3, 0], armR, [0, 0.27, 0]);
  P(S.torso, [-0.17, -0.42, 0], legL, [0, 0.3, 0]); P(S.torso, [0.17, -0.42, 0], legR, [0, 0.3, 0]);
  S.mass = S.parts.reduce((a, b) => a + b.mass, 0);
  S.torso.quaternion.setFromEuler(0, Math.PI, 0);
  for (const b of S.parts) {
    b.addEventListener('collide', e => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const other = e.body;
      if (v > 2.5 && L.t - S.lastHit > 0.12) { S.lastHit = L.t; sfx.hit(v); }
      const lim = L.def.knockAt ?? 7.5;
      if ((b === S.torso || b === S.head) && v > lim && S.down <= 0) knock(v);
      else if (other && other.userData?.proj && v > 3 && S.down <= 0) knock(v);
    });
  }
  S.spawn = S.parts.map(b => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
  return S;
}
function knock(v = 8) {
  const S = santa; if (!S || !L.active) return;
  S.down = 1.5; S.falls++; sfx.thud(v);
  if (Math.random() < .5) setTimeout(() => sfx.hicks(), 400);
  loseCloth();
}
function loseCloth(force) {
  const S = santa; if (!S || S.ci >= CLOTHES.length) return;
  if (!force && L.t - S.lastLoss < 0.9) return;
  S.lastLoss = L.t;
  const c = CLOTHES[S.ci++];
  S.wear[c.k].forEach(m => m.visible = false);
  if (c.k === 'boxers') S.naked.forEach(m => m.visible = true);
  sfx.rip();
  // fliegendes Kleidungsstück
  const p = S.torso.position, col = { hat: 0xc8243a, coat: 0xc8243a, belt: 0x1a1414, boots: 0x1a1414, pants: 0xc8243a, shirt: 0xfaf6ee, boxers: 0xffffff }[c.k];
  const g = c.k === 'hat' ? new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 12), M(col)) : c.k === 'belt' ? new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 18), M(col)) : new THREE.Mesh(new THREE.BoxGeometry(c.k === 'boots' ? 0.25 : 0.6, c.k === 'boots' ? 0.25 : 0.08, c.k === 'boots' ? 0.32 : 0.5), c.k === 'boxers' ? M(0xffffff, { map: TEX.hearts }) : M(col, { roughness: .8 }));
  const e = addEnt(g, new CANNON.Body({ mass: 0.2, shape: new CANNON.Box(vec(0.2, 0.06, 0.2)), position: vec(p.x, p.y + 0.9, p.z), velocity: vec(rnd(-3, 3), 6, rnd(-3, 3)), angularVelocity: vec(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), collisionFilterGroup: G_DEF, collisionFilterMask: G_DEF }));
  L.loose.push(e);
  label(c.n + ' weg!', tv(p, 1.1), 1800, 'pink');
  $('#mCloth').textContent = CLOTHES.length - S.ci;
  say(c.line, 4800);
  L.def.onStrip?.call(L.def, L, S.ci);
}
function santaRespawn() {
  const S = santa;
  for (const s of S.spawn) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); s.b.velocity.setZero(); s.b.angularVelocity.setZero(); }
  S.down = 0.6; S.falls++;
}
// Steuerung: läuft bei jedem Physik-Teilschritt
const ray = new CANNON.RaycastResult();
const input = { x: 0, z: 0 };
world.addEventListener('preStep', () => {
  const S = santa; if (!S || !L) return;
  const h = world.dt || 1 / 60, t = S.torso, q = t.quaternion;
  const from = t.position, to = vec(from.x, from.y - 2.4, from.z);
  ray.reset(); world.raycastClosest(from, to, { collisionFilterMask: G_DEF, skipBackfaces: true }, ray);
  S.groundY = ray.hasHit ? ray.hitPointWorld.y : -99;
  const gd = from.y - S.groundY;
  S.grounded = ray.hasHit && gd < STAND + 0.35;
  if (!S.grounded) S.airT += h; else S.airT = 0;
  const up = q.vmult(UPV);
  S.tilt = up.y;
  if (S.down > 0 || !L.active && mode === 'play') return;
  const P = Math.max(1, S.prom || 1.2);
  // aufrecht halten
  const ax = up.cross(UPV), k = 70 - P * 4, d = 9;
  t.torque.x += ax.x * k - t.angularVelocity.x * d + S.wob.x * P * 6;
  t.torque.z += ax.z * k - t.angularVelocity.z * d + S.wob.z * P * 6;
  // Beine "tragen" den Körper
  if (S.grounded) {
    const err = S.groundY + STAND - from.y;
    const f = S.mass * (9.82 * 0.9 + 70 * err - 9 * t.velocity.y);
    t.force.y += Math.max(0, Math.min(f, S.mass * 30));
  }
  // laufen
  let ix = input.x, iz = input.z; const mag = Math.hypot(ix, iz);
  const drift = Math.sin(L.t * 1.3) * 0.18 * P;
  if (mag > 0.05) { const c = Math.cos(drift), s = Math.sin(drift); [ix, iz] = [ix * c - iz * s, ix * s + iz * c]; }
  const maxSp = 3.0 + P * 0.35;
  const acc = S.grounded ? 7 : 1.2;
  const dvx = ix * maxSp - t.velocity.x, dvz = iz * maxSp - t.velocity.z;
  if (mag > 0.05 || S.grounded) { t.force.x += dvx * S.mass * acc * (mag > 0.05 ? 1 : 0.35); t.force.z += dvz * S.mass * acc * (mag > 0.05 ? 1 : 0.35); }
  // drehen in Laufrichtung
  if (mag > 0.2) S.face = Math.atan2(ix, iz);
  const fw = q.vmult(FWD), cur = Math.atan2(fw.x, fw.z);
  let err = S.face - cur; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
  t.torque.y += err * 30 - t.angularVelocity.y * 6;
  // Beine schwingen
  const sp = Math.hypot(t.velocity.x, t.velocity.z);
  S.phase += sp * h * 4.5;
  if (S.grounded && sp > 0.4) {
    const sw = Math.sin(S.phase) * 32;
    S.legs[0].force.x += fw.x * sw; S.legs[0].force.z += fw.z * sw;
    S.legs[1].force.x -= fw.x * sw; S.legs[1].force.z -= fw.z * sw;
    S.arms[0].force.x -= fw.x * sw * 0.3; S.arms[0].force.z -= fw.z * sw * 0.3;
    S.arms[1].force.x += fw.x * sw * 0.3; S.arms[1].force.z += fw.z * sw * 0.3;
  }
});
function santaUpdate(dt) {
  const S = santa; if (!S) return;
  S.wob.x += (rnd(-1, 1) * 3 - S.wob.x) * dt * 1.5; S.wob.z += (rnd(-1, 1) * 3 - S.wob.z) * dt * 1.5;
  S.jumpCd -= dt; S.burpCd -= dt;
  if (S.down > 0) { S.down -= dt; if (S.down <= 0) { for (const b of S.parts) b.velocity.y += 3.5; } }
  else if (S.tilt < 0.3 && L.active) { S.fallT = (S.fallT || 0) + dt; if (S.fallT > 0.35) { S.fallT = 0; knock(6); } }
  else S.fallT = 0;
  if (S.airT > 0.9 && S.torso.velocity.y < -7) S.bigFall = true;
  S.nose.material.emissiveIntensity = Math.min(2, (S.prom - 1) * 0.8);
  const cd = $('#burpCd'); cd.style.height = Math.max(0, S.burpCd / 3) * 100 + '%';
}
function santaJump() {
  const S = santa; if (!S || !L.active || S.down > 0 || S.jumpCd > 0 || !S.grounded) return;
  S.jumpCd = 0.45;
  for (const b of S.parts) { b.velocity.y = 6.4; b.velocity.x += input.x * 1.5; b.velocity.z += input.z * 1.5; }
  sfx.jump();
}
function santaBurp() {
  const S = santa; if (!S || !L.active || S.burpCd > 0) return;
  S.burpCd = 3;
  const fw = S.torso.quaternion.vmult(FWD);
  let dx = input.x, dz = input.z; if (Math.hypot(dx, dz) < 0.2) { dx = fw.x; dz = fw.z; }
  const n = Math.hypot(dx, dz) || 1;
  for (const b of S.parts) { b.velocity.x += dx / n * 7.5; b.velocity.z += dz / n * 7.5; b.velocity.y += 2.2; }
  sfx.burp(0.9);
  cloud(tv(S.head.position), 18);
  label(pick(['BUUUUURP', 'RÜLPS!', 'BÖÖÖRP']), tv(S.head.position, 0.5), 1200);
  if (Math.random() < 0.25) say(pick(['Ein Rülpser mit Abgang. Fruchtig, mit Noten von Eierlikör und Reue.', 'Das war nicht nur ein Rülpser, oder? Riecht nach mehr.', 'Raketenantrieb Marke Nordpol.']), 3500);
}

/* ---------------- Glühwein & Wurfgeschosse ---------------- */
function mugPickup(L, x, y, z) {
  const m = mkMug(); m.scale.setScalar(1.3); deco(m, x, y, z);
  const glow = new THREE.PointLight(0xff8040, 2.5, 3, 2); glow.position.y = 0.3; m.add(glow);
  L.mugs.push({ m, p: new THREE.Vector3(x, y, z), got: false });
}
const PROM_LINES = ['Prost! Jetzt ist er richtig locker.', 'Noch einer. Die Leber hat gerade gekündigt.', 'Glühwein Nummer… egal. Er sieht jetzt doppelt. Doppelt so sexy, sagt er.', 'Schluck. Jetzt traut er sich auch zu tanzen. Gott steh uns bei.'];
function throwAt(L, from, kind) {
  const S = santa, tgt = S.torso.position;
  const T = Math.max(0.5, Math.min(1.1, from.distanceTo(tv(tgt)) / 9));
  const vx = (tgt.x + S.torso.velocity.x * T * 0.6 - from.x) / T, vz = (tgt.z + S.torso.velocity.z * T * 0.6 - from.z) / T, vy = (tgt.y - from.y) / T + 0.5 * 9.82 * T;
  let mesh, shape;
  if (kind === 'pillow') { mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.35), M(0xfff0f5, { roughness: .95 })); shape = new CANNON.Box(vec(0.25, 0.075, 0.175)); }
  else if (kind === 'heel') { mesh = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.26), M(0xc8243a, { roughness: .2 })); mesh.add(a); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.16, 6), M(0xc8243a)); b.position.set(0, -0.08, -0.11); mesh.add(b); shape = new CANNON.Box(vec(0.05, 0.08, 0.13)); }
  else if (kind === 'snow') { mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), M(0xffffff, { roughness: .9 })); shape = new CANNON.Sphere(0.13); }
  else { mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), M(0xf6e7a0, { roughness: .1 })); shape = new CANNON.Cylinder(0.07, 0.07, 0.3, 8); }
  const b = new CANNON.Body({ mass: 0.5, shape, position: vec(from.x, from.y, from.z), velocity: vec(vx, vy, vz), angularVelocity: vec(rnd(-10, 10), rnd(-10, 10), rnd(-10, 10)), collisionFilterGroup: G_PROJ, collisionFilterMask: G_DEF | G_RAG });
  b.userData = { proj: true };
  const e = addEnt(mesh, b); e.life = 5; L.proj.push(e);
  if (kind === 'snow') b.addEventListener('collide', () => { if (!e.dead) { e.dead = true; e.life = 0.05; burst(tv(b.position), 8, [0xffffff], 1.5, 0.06, 2, 0.8); } });
}

/* ---------------- Level ---------------- */
const MRS = ['Raus! Und nimm deinen Eierlikör mit!', 'Einmal im Jahr kommst du, und dann auch noch zu früh!', '300 Jahre Ehe, und du findest immer noch nicht die richtige Stelle!', 'Die Elfen haben mir alles erzählt, du alter Sack!', 'Rudolph ist besser im Bett als du! Und der hat Hufe!', 'Dein Schlitten ist das Einzige an dir, das noch hochkommt!'];
const ELF = ['Ui, der Mantel kann weg, Opa.', 'Für 1700 Jahre gar nicht schlecht. Na ja. Für 1700 Jahre.', 'Trinkgeld bitte in den Strumpf. Nicht in die Hose. Ach, du hast ja keine mehr.', 'Ich hab schon Rentiere mit mehr Rhythmus gesehen.', 'Ausziehen, Santa! Ausziehen!', 'Oh, da ist ja doch was. Ganz klein, aber da.'];
const LEVELS = [
  {
    name: 'Der Rauswurf', goal: 'Mrs. Claus hat dich erwischt, mit einer Flasche Eierlikör im Bett. Raus durchs Fenster und ab in den Schneehaufen!',
    par: 40, star3: { text: 'Mindestens 2 Klamotten verlieren', ok: L => santa.ci >= 2 },
    intro: 'Mrs. Claus hat ihn im Bett erwischt. Mit wem? Mit einer Flasche Eierlikör. Jetzt fliegt er raus. Durchs Fenster, Liebling.',
    win: ['Im Schnee gelandet. Weich, kalt und nass. Wie seine Ehe.', 'Draußen. Mrs. Claus macht das Fenster zu, und zwar mit Nachdruck.'],
    build(L) {
      L.start = [-1.5, 1.1, 3.2];
      room(L, { W: 7, D: 9, floor: TEX.carpet, wall: TEX.pinkwall, noBack: true });
      const z = -4.5 - 0.125, wm = texMat(TEX.pinkwall, 2, 2), ox0 = 0.4, ox1 = 2.6, y0 = 0.3, y1 = 2.0;
      box(ox0 + 3.75, 3, 0.25, (-3.75 + ox0) / 2, 1.5, z, wm);
      box(3.75 - ox1, 3, 0.25, (ox1 + 3.75) / 2, 1.5, z, wm);
      box(ox1 - ox0, y0, 0.25, (ox0 + ox1) / 2, y0 / 2, z, wm);
      box(ox1 - ox0, 3 - y1, 0.25, (ox0 + ox1) / 2, (y1 + 3) / 2, z, wm);
      glassPanes(L, ox0, ox1, y0, y1, z, 3, 2);
      sign('NOTAUSGANG FÜR EHEMÄNNER', 2.2, 0.32, (ox0 + ox1) / 2, 2.35, z + 0.14, 0, '#1d8a5a', '#ffffff', true);
      fairyLights(-3.5, 3.5, z + 0.15, 2.9);
      // Bett
      const bed = new THREE.Group();
      const fr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 2.6), M(0x6b3a22)); bed.add(fr);
      const mat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 2.5), M(0xffe9f0)); mat.position.y = 0.32; bed.add(mat);
      const blan = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 1.6), M(0xc8243a, { roughness: .9 })); blan.position.set(0, 0.47, 0.45); bed.add(blan);
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 0.15), M(0x6b3a22)); head.position.set(0, 0.45, -1.3); bed.add(head);
      addEnt(bed, new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(1.1, 0.42, 1.3)), position: vec(-2.1, 0.42, -2.9) }));
      for (const x of [-2.6, -1.6]) addEnt(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.4), M(0xfff0f5)), new CANNON.Body({ mass: 0.3, shape: new CANNON.Box(vec(0.3, 0.09, 0.2)), position: vec(x, 1.0, -3.8) }));
      sign('LIEBESNEST', 2.0, 0.42, -2.1, 2.3, -4.3, 0, '#c8243a', '#f6c560');
      for (let i = 0; i < 3; i++) bottle(-0.6 + i * 0.25, 0.26, -3.6, 0xf6e7a0, 0xf6c560);
      // Kleiderschrank, Nachttisch
      box(1.4, 2.2, 0.7, 2.9, 1.1, 0.3, texMat(TEX.wood, 1, 1.5));
      box(0.5, 0.5, 0.5, -0.6, 0.25, -3.9, M(0x6b3a22));
      const lamp = new THREE.Group(); lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.35, 10), GOLD())); const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 14, 1, true), M(0xff7fb6, { emissive: 0xff5090, emissiveIntensity: .7, side: THREE.DoubleSide })); shade.position.y = 0.25; lamp.add(shade);
      addEnt(lamp, new CANNON.Body({ mass: 0.5, shape: new CANNON.Cylinder(0.12, 0.12, 0.5, 8), position: vec(-0.6, 0.75, -3.9) }));
      const pl = new THREE.PointLight(0xff60a0, 8, 7, 1.6); pl.position.set(-1.5, 2.2, -2.5); root.add(pl);
      // Mrs. Claus auf dem Bett
      L.mrs = npc({ skinTop: true, top: 0xb0123a, bottom: 0xb0123a, lace: true, legs: 0x1a1014, hair: 0xf2f2f2, bun: true, curlers: true, glasses: true, lips: 0xff1040 }, -2.1, -2.6, 0.5, 0.52, false);
      L.mrs.userData.baseY = 0.52; L.nextThrow = 2.5;
      for (let i = 0; i < 4; i++) gift(1.2 + (i % 2) * 0.5, 0.2 + Math.floor(i / 2) * 0.42, -1.2, 0.4, pick([0x2c6fbb, 0x1d8a5a, 0xe85fa8, 0xf6c560]));
      chair(1.6, 2.4, 2.4, 0xff7fb6);
      // draußen
      box(7.5, 0.4, 5, 0, -0.2, -7.2, texMat(TEX.snow, 3, 2.5, { roughness: .95 }));
      for (const s of [-1, 1]) box(0.3, 8, 5.2, s * 3.9, 4, -7.2, null);
      box(8, 8, 0.3, 0, 4, -9.8, null);
      const pile = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(0xffffff, { roughness: .9 })); pile.scale.y = 0.45; deco(pile, 1.5, 0, -7.4);
      sign('WEICHE LANDUNG', 1.4, 0.3, 1.5, 0.9, -8.9, 0, '#2c6fbb', '#ffffff');
      for (let i = 0; i < 5; i++) { const t = mkTree(rnd(1.8, 2.6)); deco(t, (i % 2 ? 1 : -1) * rnd(2.5, 3.6), 0, -5.5 - i * 0.8); }
      L.goal = { x: 1.5, z: -7.4, r: 1.5 };
      mugPickup(L, 0.5, 0.5, 1.5); mugPickup(L, 2.6, 0.5, -2.6); mugPickup(L, -2.8, 0.5, 1.2);
    },
    update(L, dt, t) {
      animFigure(L.mrs, t, 'throw');
      const p = santa.torso.position; L.mrs.rotation.y = Math.atan2(p.x - L.mrs.position.x, p.z - L.mrs.position.z);
      if (!L.active) return;
      L.nextThrow -= dt;
      if (L.nextThrow < 0) { L.nextThrow = rnd(1.6, 2.6); throwAt(L, new THREE.Vector3(L.mrs.position.x, 2.2, L.mrs.position.z + 0.3), pick(['pillow', 'heel', 'heel', 'bottle'])); if (Math.random() < .45) say(pick(MRS), 3600, 'Mrs. Claus'); }
    },
    check(L) { const p = santa.torso.position; return Math.hypot(p.x - L.goal.x, p.z - L.goal.z) < L.goal.r && p.y < 2.2; },
  },
  {
    name: 'Der Kamin', goal: 'Rauf aufs Dach und rein in den Schornstein. Spring über die Geschenke nach oben. Nicht runterfallen.',
    par: 45, star3: { text: 'Ohne einmal vom Dach zu fallen', ok: L => !L.fellOff },
    intro: '300 Jahre Übung, und er passt immer noch nicht rein. Das hat sie auch gesagt.',
    win: ['Drin! Stecken geblieben, aber drin. Das hat sie auch gesagt. Schon wieder.', 'Er rutscht durch. Unten wartet eine Familie, die das nie wieder vergessen wird.'],
    build(L) {
      L.start = [0, 1.15, 4.2]; L.outdoor = true;
      box(7, 0.4, 12, 0, -0.2, 0, texMat(TEX.roof, 3.5, 6, { roughness: .9 }));
      // Dachrand
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 12), M(0xfafafa, { roughness: .9 })); deco(r, s * 3.45, 0.05, 0); }
      // Stufen aus Geschenken
      const steps = [[-1.6, 1.2, 0.75, 1.3], [-0.2, -1.4, 1.45, 1.2], [1.6, -1.2, 0.75, 1.1]];
      for (const [x, z, h, s] of steps) { const g = mkGift(1, pick([0x2c6fbb, 0x1d8a5a, 0xe85fa8]), 0xf6c560); g.scale.set(s, h, s); g.children.forEach(c => c.position.y = 0); addEnt(g, new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(s / 2, h / 2, s / 2)), position: vec(x, h / 2, z) })); }
      // Schornstein
      const ch = new THREE.Group(), bm = M(0x8a3a28, { roughness: .9 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 1.3), bm); ch.add(c1);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 1.5), M(0xdedede)); cap.position.y = 1.1; ch.add(cap);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.9), new THREE.MeshBasicMaterial({ color: 0x050505 })); hole.position.y = 1.19; ch.add(hole);
      const smoke = new THREE.PointLight(0xff8040, 4, 3); smoke.position.y = 1.6; ch.add(smoke);
      addEnt(ch, new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(0.65, 1.1, 0.65)), position: vec(0.6, 1.1, -4.0) }));
      sign('HIER REIN, DICKER', 1.3, 0.28, 0.6, 1.4, -3.34, 0, '#c8243a', '#ffffff');
      // Hindernisse
      snowman(-2.2, -2.8); snowman(2.6, 2.0);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), M(0xdddddd, { side: THREE.DoubleSide, metalness: .4 })); dish.rotation.x = -0.9; deco(dish, -2.6, 1.1, 0.4);
      box(0.1, 1, 0.1, -2.6, 0.5, 0.4, M(0x999999));
      for (let i = 0; i < 4; i++) gift(rnd(-2, 2), 0.3, rnd(0, 3), 0.5, pick([0xc8243a, 0xf6c560, 0x8e3ac8]));
      // Stadt unten
      for (let i = 0; i < 26; i++) {
        const hx = (i % 2 ? 1 : -1) * rnd(5, 14), hz = rnd(-14, 10), hh = rnd(2, 6);
        const hm = new THREE.Mesh(new THREE.BoxGeometry(rnd(2, 4), hh, rnd(2, 4)), M(pick([0x3a3048, 0x4a3a3a, 0x2f3b50]))); hm.position.set(hx, -8 + hh / 2, hz); root.add(hm);
        for (let w = 0; w < 3; w++) { const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshBasicMaterial({ color: pick([0xffd27a, 0xffb050, 0x7fc8ff]) })); wl.position.set(hx + rnd(-0.6, 0.6), -8 + hh * rnd(0.4, 0.85), hz + 1.6); root.add(wl); }
      }
      L.goal = { x: 0.6, z: -4.0 };
      mugPickup(L, -1.6, 1.25, 1.2); mugPickup(L, -0.2, 1.95, -1.4); mugPickup(L, 2.6, 0.5, -1.0);
    },
    onFall(L) { L.fellOff = true; say(pick(['Und tschüss. Zum Glück fängt ihn der Glühweinstand unten auf.', 'Vom Dach gefallen. Der Schnee hat jetzt einen Santa-förmigen Abdruck. Mit allem Drum und Dran.']), 4000); },
    check(L) { const p = santa.torso.position; return Math.abs(p.x - L.goal.x) < 0.7 && Math.abs(p.z - L.goal.z) < 0.7 && p.y > 2.1; },
  },
  {
    name: 'Zum Goldenen Glöckchen', goal: 'Der Stripclub der Elfinnen. Lauf zu den Tänzerinnen, die helfen beim Ausziehen. Erst splitternackt darfst du an die Stange auf der Bühne.',
    par: 60, knockAt: 6, star3: { text: 'Alle 4 Glühwein austrinken', ok: L => L.mugs.every(m => m.got) },
    intro: 'Das Goldene Glöckchen. Regel Nummer eins: Hier zieht sich jeder aus. Auch du. Vor allem du.',
    win: ['Pole-Dance, Nordpol-Edition. Die Elfinnen werfen mit Geldscheinen. Er hat noch nie so viel verdient. Er hat auch noch nie so wenig angehabt.', 'Er hängt an der Stange wie ein nasser Sack. Das Publikum tobt trotzdem. Weihnachtswunder.'],
    build(L) {
      L.start = [0, 1.1, 3.6];
      room(L, { W: 8, D: 10, floor: TEX.clubfloor, wall: TEX.clubwall, rough: .25 });
      hemi.intensity = 0.45;
      // Bühne und Stange
      box(4.4, 0.35, 2.6, 0, 0.175, -3.6, M(0x1a0a22, { roughness: .2, metalness: .3 }));
      const edge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xff4fa0, emissive: 0xff4fa0, emissiveIntensity: 2 })); deco(edge, 0, 0.36, -2.3);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 12), M(0xeeeeee, { metalness: 1, roughness: .1, envMapIntensity: 1.5 }));
      addEnt(pole, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.06, 0.06, 2.7, 10), position: vec(0, 1.7, -3.6) }));
      L.pole = { x: 0, z: -3.6 };
      sign('ZUM GOLDENEN GLÖCKCHEN', 3.6, 0.55, 0, 2.6, -4.93, 0, '#26123a', '#ff4fa0', true);
      // Spotlights
      L.spots = [0xff4fa0, 0x7fc8ff, 0xf6c560].map((c, i) => { const s = new THREE.SpotLight(c, 40, 12, 0.45, 0.6, 1.4); s.position.set(-2 + i * 2, 3, -1); s.target.position.set(0, 0, -3.6); root.add(s, s.target); return s; });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), M(0xffffff, { metalness: 1, roughness: .05, flatShading: true, envMapIntensity: 2 })); deco(ball, 0, 2.6, -1); L.ball = ball;
      // Tänzerinnen auf Podesten
      L.dancers = [];
      const spots = [[-2.8, -1.4, 0x1d8a5a], [2.8, -1.4, 0xc8243a], [-2.8, 1.6, 0xf6c560], [2.8, 1.6, 0x8e3ac8]];
      for (const [x, z, c] of spots) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.5, 20), M(0x2a1236, { metalness: .4, roughness: .3 }));
        addEnt(pod, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.6, 0.65, 0.5, 14), position: vec(x, 0.25, z) }));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 30), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 })); ring.rotation.x = Math.PI / 2; deco(ring, x, 0.5, z);
        const f = mkFigure({ skinTop: true, top: c, bottom: c, hair: pick([0xd9a040, 0x2a1810, 0xb02a2a, 0xf2e2b0]), long: true, ears: true, hat: 0xc8243a, skin: pick([0xf2c3a0, 0xd99a70, 0x8a5a3a]) });
        f.userData.baseY = 0.5; f.rotation.y = Math.atan2(-x, 2 - z); deco(f, x, 0.5, z); L.dancers.push({ f, x, z, cd: 0 });
      }
      // Bar
      box(0.7, 1.05, 4, 3.55, 0.525, 1.2, M(0x3a1846, { roughness: .3 }));
      for (let i = 0; i < 6; i++) bottle(3.5, 1.3, -0.4 + i * 0.6, pick([0x2f6b3a, 0x6b2f3a, 0xf6e7a0]));
      for (const [x, z] of [[-1.3, 0.8], [1.2, 0.4], [-0.2, 2.2]]) { chair(x, z, rnd(0, 6), 0x8e3ac8); }
      L.money = 0;
      mugPickup(L, -1.4, 0.5, -0.3); mugPickup(L, 1.8, 0.5, 2.6); mugPickup(L, 2.4, 0.5, -2.2); mugPickup(L, -3.2, 0.5, 3.6);
    },
    update(L, dt, t) {
      L.ball.rotation.y += dt;
      L.spots.forEach((s, i) => { s.target.position.set(Math.sin(t * 0.8 + i * 2) * 2.5, 0, -2 + Math.cos(t * 0.6 + i) * 2.5); });
      const p = santa.torso.position;
      for (const d of L.dancers) {
        animFigure(d.f, t, 'dance'); d.cd -= dt;
        if (L.active && d.cd < 0 && Math.hypot(p.x - d.x, p.z - d.z) < 1.15) {
          d.cd = 1.6;
          if (santa.ci < CLOTHES.length) { loseCloth(true); sfx.woo(); burst(new THREE.Vector3(d.x, 2, d.z), 14, [0x4caf50, 0x81c784], 1.5, 0.16, 2, 2.5); say(pick(ELF), 3600, 'Elfin'); }
          else say('Du hast nichts mehr an, Schätzchen. Ab an die Stange!', 3000, 'Elfin');
        }
      }
      if (santa.ci >= CLOTHES.length && Math.hypot(p.x - L.pole.x, p.z - L.pole.z) < 1.1 && p.y > 1.1) {
        // Physik-Pole-Dance: um die Stange schleudern
        const dx = p.x - L.pole.x, dz = p.z - L.pole.z;
        santa.torso.velocity.x += -dz * 18 * dt; santa.torso.velocity.z += dx * 18 * dt;
        L.poleT = (L.poleT || 0) + dt;
        if (!L.poleSaid) { L.poleSaid = true; say('Und jetzt: Stangentanz. Mit Gefühl. Mit Rhythmus. Ach, vergiss es, einfach drehen.', 3000); }
      } else if (santa.ci < CLOTHES.length && Math.hypot(p.x - L.pole.x, p.z - L.pole.z) < 1.1 && L.active && !L.poleNag) { L.poleNag = true; say('Nicht so schnell, Opa. Erst alles runter, dann an die Stange.', 3500, 'Elfin'); }
    },
    check(L) { return (L.poleT || 0) > 1.6; },
  },
  {
    name: 'Whirlpool der Elfinnen', goal: 'Ab in den Hot Tub zu den Elfinnen. Die Türsteherin ist streng: Mit Hose kommst du da nicht rein.',
    par: 50, star3: { text: 'Mindestens 4 Sektflaschen umwerfen', ok: L => L.sekt.filter(b => b.body.position.distanceTo(b.p0) > 0.4).length >= 4 },
    intro: 'Der Whirlpool der Elfinnen. Die Damen sind über 400 Jahre alt und sehen keinen Tag älter aus als 30. Rein da, aber mit Anlauf.',
    win: ['Platsch! Das Wasser hat jetzt 2 Promille. Die Elfinnen kreischen. Vor Freude, sagt er.', 'Er sitzt drin. Vier Elfinnen, ein Santa, kein Stoff. Wir blenden hier diskret ab.'],
    build(L) {
      L.start = [0, 1.1, 4]; L.outdoor = true;
      room(L, { W: 8, D: 10, floor: TEX.snow, wall: null, lights: false, noBack: false });
      box(5, 0.06, 4, 0, 0.03, -2.8, texMat(TEX.wood, 2.5, 2));
      const R = 1.55, Hh = 0.95, tub = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.2, Hh, 32, 1, true), texMat(TEX.wood, 4, 1, { side: THREE.DoubleSide })); shell.position.y = Hh / 2; tub.add(shell);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.12, 0.09, 8, 36), texMat(TEX.wood, 4, 1)); rim.rotation.x = Math.PI / 2; rim.position.y = Hh; tub.add(rim);
      L.water = new THREE.Mesh(new THREE.CircleGeometry(R, 32), M(0x37c4d8, { roughness: .05, metalness: .1, emissive: 0x1a6a8a, emissiveIntensity: .7, transparent: true, opacity: .85 })); L.water.rotation.x = -Math.PI / 2; L.water.position.y = Hh - 0.15; tub.add(L.water);
      tub.position.set(0, 0, -3); root.add(tub); shadow(tub);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(0.12, Hh / 2, 0.38)), position: vec(Math.cos(a) * (R + 0.12), Hh / 2, -3 + Math.sin(a) * (R + 0.12)) }); b.quaternion.setFromEuler(0, -a, 0); addEnt(null, b); }
      box(R * 1.6, 0.3, R * 1.6, 0, 0.15, -3, null);
      const tl = new THREE.PointLight(0x40d0ff, 10, 6, 1.5); tl.position.set(0, 1.4, -3); root.add(tl);
      L.tub = { x: 0, z: -3, r: R - 0.2 };
      // Elfinnen im Wasser
      L.bathers = [];
      for (let i = 0; i < 4; i++) {
        const a = -0.4 - i * 0.8, f = mkFigure({ skinTop: true, top: pick([0xff4fa0, 0xc8243a, 0x1d8a5a]), hair: pick([0xd9a040, 0x2a1810, 0xb02a2a]), long: true, ears: true, skin: pick([0xf2c3a0, 0xd99a70, 0x8a5a3a]), hat: i % 2 ? 0xc8243a : null });
        f.scale.setScalar(0.95); f.rotation.y = -a + Math.PI / 2 + Math.PI; deco(f, Math.cos(a) * 1.0, -0.6, -3 + Math.sin(a) * 1.0); f.userData.baseY = -0.6; L.bathers.push(f);
      }
      const glasses = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), GOLD()); deco(glasses, 1.6, 1.05, -3);
      // Türsteherin
      L.bouncer = npc({ top: 0x111111, sleeves: true, bottom: 0x111111, legs: 0x111111, hair: 0xb02a2a, bun: true, ears: true, glasses: true }, -1.9, -1.2, 0.6);
      sign('NUR OHNE HOSE', 1.6, 0.35, -2.6, 1.3, -1.6, 0.5, '#111111', '#ff4fa0', true);
      // Sekt in Kühlern
      L.sekt = [];
      for (let i = 0; i < 6; i++) { const x = -3.2 + (i % 3) * 0.35 + (i > 2 ? 5.6 : 0), z = -0.6 + Math.floor(i / 3) * 0 + (i % 2) * 0.4; const b = bottle(x, 0.26, z, 0x1a3a2a, 0xf6c560); b.p0 = b.body.position.clone(); L.sekt.push(b); }
      for (const [x, z] of [[2.6, 1.6], [-2.8, 2.2]]) snowman(x, z);
      for (let i = 0; i < 4; i++) { const t = mkTree(rnd(1.8, 2.6)); deco(t, (i % 2 ? 1 : -1) * 3.4, 0, -4.4 + i * 1.6); }
      const fire = new THREE.PointLight(0xff7020, 8, 6, 1.5); fire.position.set(2.6, 1, -0.4); root.add(fire);
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.3, 16), M(0x444444)); deco(pit, 2.6, 0.15, -0.4);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 10), new THREE.MeshBasicMaterial({ color: 0xff9a30 })); deco(flame, 2.6, 0.55, -0.4); L.flame = flame;
      addEnt(null, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.45, 0.45, 0.3, 10), position: vec(2.6, 0.15, -0.4) }));
      L.nextBubble = 0;
      mugPickup(L, -2.4, 0.5, 0.8); mugPickup(L, 2.2, 0.5, 3); mugPickup(L, 3.2, 0.5, -2.8);
    },
    update(L, dt, t) {
      L.bathers.forEach(f => animFigure(f, t, 'dance'));
      animFigure(L.bouncer, t, 'idle');
      L.flame.scale.y = 1 + Math.sin(t * 13) * 0.15;
      L.nextBubble -= dt;
      if (L.nextBubble < 0) { L.nextBubble = 0.12; const a = Math.random() * 6.28, r = Math.random() * 1.3; cloud(new THREE.Vector3(Math.cos(a) * r, 0.85, -3 + Math.sin(a) * r), 1, 0xffffff); }
      const p = santa.torso.position;
      const inTub = Math.hypot(p.x - L.tub.x, p.z - L.tub.z) < L.tub.r + 0.3 && p.y < 2.2;
      if (inTub && santa.ci < 5 && L.active) {
        // rausgeworfen
        for (const b of santa.parts) { b.velocity.set(0, 7, 6); }
        if (!L.kickT || L.t - L.kickT > 2) { L.kickT = L.t; sfx.splash(); say(pick(['Mit Hose? Im Whirlpool? Raus, du Barbar!', 'Hose aus oder Abflug, Santa. So läuft das hier.']), 3500, 'Türsteherin'); }
      }
    },
    check(L) { const p = santa.torso.position; return santa.ci >= 5 && Math.hypot(p.x - L.tub.x, p.z - L.tub.z) < L.tub.r && p.y < 1.9; },
    onWin() { sfx.splash(); sfx.woo(); },
  },
  {
    name: 'Walk of Shame', goal: 'Splitternackt über den Weihnachtsmarkt bis zum Schlitten. Alle gucken, alle filmen, und manche werfen Schneebälle.',
    par: 70, star3: { text: 'Komplett nackt am Schlitten ankommen', ok: L => santa.ci >= CLOTHES.length },
    intro: 'Der Walk of Shame. Voll, fast nackt, und der ganze Weihnachtsmarkt guckt zu. Bis zum Schlitten sind es 40 Meter. Lauf, Dicker!',
    win: ['Im Schlitten! Die Rentiere tragen Sonnenbrillen. Das Video hat schon 3 Millionen Aufrufe.', 'Geschafft. Morgen steht er auf der Titelseite: „Santa zeigt alles. Also nicht viel.“'],
    build(L) {
      L.start = [0, 1.1, 18]; L.outdoor = true;
      const W = 8, D = 44;
      box(W, 0.4, D, 0, -0.2, 0, texMat(TEX.cobble, W / 1.5, D / 1.5, { roughness: .7 }));
      for (const s of [-1, 1]) box(0.3, 8, D, s * (W / 2 + 0.15), 4, 0, null);
      box(W, 8, 0.3, 0, 4, D / 2 + 0.15, null); box(W, 8, 0.3, 0, 4, -D / 2 - 0.15, null);
      const names = ['GLÜHWEIN', 'BRATWURST', 'HEISSE MARONI', 'LEBKUCHENHERZEN', 'EIERLIKÖR', 'MANDELN', 'GLÜHWEIN', 'SEXY SOCKEN', 'KÄSESPÄTZLE', 'GLÜHWEIN'];
      for (let i = 0; i < 10; i++) {
        const s = i % 2 ? 1 : -1, z = 16 - i * 3.6;
        const st = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 2.6), texMat(TEX.wood, 1, 1)); base.position.y = 0.5; st.add(base);
        const roofM = M(pick([0xc8243a, 0x1d6b45, 0x2c6fbb]), { roughness: .8 });
        const rf = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 3.0), roofM); rf.position.y = 2.4; rf.rotation.z = -s * 0.3; st.add(rf);
        for (const zz of [-1.2, 1.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), M(0x6b4022)); p.position.set(s * 0.6, 1.7, zz); st.add(p); }
        const sn = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 3.0), M(0xffffff)); sn.position.y = 2.48; sn.rotation.z = -s * 0.3; st.add(sn);
        st.position.set(s * 3.2, 0, z); root.add(st); shadow(st);
        addEnt(null, new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(0.8, 0.5, 1.3)), position: vec(s * 3.2, 0.5, z) }));
        sign(names[i], 2.2, 0.36, s * 2.37, 1.6, z, s * Math.PI / 2, '#3a1d06', '#f6c560', true);
        fairyLights(-1.4, 1.4, 0, 2.2, Math.PI / 2, s * 2.3); lightsArr.slice(-1);
        const pl = new THREE.PointLight(0xffa040, 5, 5, 1.6); pl.position.set(s * 2.2, 1.8, z); root.add(pl);
        if (i % 3 === 0) mugPickup(L, s * 1.4, 0.5, z - 1);
      }
      // Besucher
      L.crowd = [];
      const kinds = ['photo', 'snow', 'idle', 'photo', 'snow', 'idle', 'photo', 'snow', 'idle', 'photo', 'snow', 'photo'];
      for (let i = 0; i < 12; i++) {
        const z = 12 - i * 2.6 + rnd(-0.6, 0.6), x = rnd(-1.8, 1.8) * (i % 3 === 2 ? 0.3 : 1);
        const f = npc({ top: pick([0x2c6fbb, 0x1d8a5a, 0x8e3ac8, 0xc8243a, 0x555555]), sleeves: true, bottom: 0x2a3046, legs: 0x2a3046, hair: pick([0x5a3a20, 0x111111, 0xd9a040, 0x999999]), hat: Math.random() < .5 ? pick([0xc8243a, 0x2c6fbb, 0xffffff]) : null, lips: 0xa05050, bun: Math.random() < .4 }, x, z, 0);
        L.crowd.push({ f, kind: kinds[i], cd: rnd(1, 3), x, z });
      }
      for (let i = 0; i < 8; i++) gift(rnd(-1.8, 1.8), 0.3, 14 - i * 4.5, rnd(0.4, 0.6), pick([0xc8243a, 0xf6c560, 0x2c6fbb, 0xe85fa8]));
      for (let i = 0; i < 4; i++) tree(rnd(-1.5, 1.5), 8 - i * 7, 2.2, 3);
      // Schlitten
      const zS = -20, red = M(0xc8243a, { roughness: .35, metalness: .2 });
      box(2.2, 0.3, 1.5, 0, 0.35, zS, red);
      box(2.2, 0.6, 0.12, 0, 0.7, zS + 0.75, red); box(2.2, 1.0, 0.12, 0, 0.9, zS - 0.75, red);
      for (const s of [-1, 1]) box(0.12, 0.6, 1.5, s * 1.1, 0.7, zS, red);
      sign('TAXI NACH HAUSE', 1.4, 0.3, 0, 1.25, zS - 0.82, 0, '#c8243a', '#f6c560');
      for (const s of [-1, 1]) {
        const g = new THREE.Group(), bm = M(0x7a4a28, { roughness: .8 });
        const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 6, 12), bm); b.rotation.x = Math.PI / 2; b.position.y = 0.75; g.add(b);
        const hd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bm); hd.position.set(0, 1.1, -0.5); g.add(hd);
        const sg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.04), M(0x111111, { metalness: .8, roughness: .1 })); sg.position.set(0, 1.15, -0.66); g.add(sg);
        for (const [lx, lz] of [[-.12, -.3], [.12, -.3], [-.12, .3], [.12, .3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), bm); l.position.set(lx, 0.3, lz); g.add(l); }
        g.rotation.y = Math.PI; deco(g, s * 0.7, 0, zS - 2);
      }
      L.goal = { x: 0, z: zS };
      L.photos = 0;
    },
    update(L, dt, t) {
      const p = santa.torso.position;
      for (const c of L.crowd) {
        animFigure(c.f, t, c.kind === 'snow' ? 'throw' : c.kind);
        c.f.rotation.y = Math.atan2(p.x - c.x, p.z - c.z);
        if (!L.active) continue;
        const d = Math.hypot(p.x - c.x, p.z - c.z); c.cd -= dt;
        if (c.cd < 0 && d < 7) {
          if (c.kind === 'snow') { c.cd = rnd(1.4, 2.4); throwAt(L, new THREE.Vector3(c.x, 1.7, c.z), 'snow'); }
          else if (c.kind === 'photo') { c.cd = rnd(2.5, 4); L.photos++; sfx.click(); const fl = $('#flash'); fl.style.transition = 'none'; fl.style.opacity = .55; requestAnimationFrame(() => { fl.style.transition = ''; fl.style.opacity = 0; }); label(pick(['Klick! Geht viral.', 'Story gepostet', 'Für die Enkel', 'Zoom auf 10x']), new THREE.Vector3(c.x, 2.1, c.z), 1500); if (L.photos % 4 === 1) say(pick(['Ein Foto für die Familienchronik.', 'Das kommt auf die Weihnachtskarte. Nächstes Jahr. Bei allen.', 'Gerda aus der Personalabteilung hat gerade auf Aufnahme gedrückt.']), 3500); }
          else { c.cd = rnd(4, 7); if (d < 3) say(pick(['„Mama, warum hat der Weihnachtsmann keine Hose an?“ – „Weil er ein Schwein ist, Schatz.“', '„Ist der echt?“ – „Echt groß ist er jedenfalls nicht.“', '„Ich kenn den! Der war letztes Jahr schon hier. Auch nackt.“']), 4000, 'Passant'); }
        }
      }
    },
    check(L) { const p = santa.torso.position; return Math.abs(p.x - L.goal.x) < 1.15 && Math.abs(p.z - L.goal.z) < 0.85 && p.y < 2.2; },
    onWin() { sfx.hoho(); },
  },
];

/* ---------------- Level-Steuerung ---------------- */
let L = null, mode = 'menu';
function clearLevel() {
  [...world.constraints].forEach(c => world.removeConstraint(c));
  [...world.bodies].forEach(b => world.removeBody(b));
  root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  scene.remove(root); root = new THREE.Group(); scene.add(root);
  ents.length = 0; lightsArr.length = 0;
  labels.forEach(l => l.el.remove()); labels.length = 0;
  world.gravity.set(0, -9.82, 0); world.allowSleep = true;
  hemi.intensity = 1.0; santa = null;
}
function buildLevel(i) {
  clearLevel();
  const def = LEVELS[i];
  L = { def, idx: i, t: 0, active: false, mugs: [], proj: [], loose: [], camT: new THREE.Vector3() };
  def.build.call(def, L);
  santa = makeSanta(...L.start);
  santa.prom = 1.2;
  L.camT.set(L.start[0], L.start[1], L.start[2]);
  scene.fog.near = L.outdoor ? 18 : 16; scene.fog.far = L.outdoor ? 42 : 38;
  fitCamera(true);
}
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function fitCamera(snap) {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 58 : 48; camera.updateProjectionMatrix();
  if (snap && L) { camPos.copy(L.camT).add(camOffset()); camera.position.copy(camPos); camLook.copy(L.camT); }
}
const camOffset = () => new THREE.Vector3(0, camera.aspect < 0.8 ? 6.2 : 5.2, camera.aspect < 0.8 ? 6.4 : 6.2);
addEventListener('resize', () => fitCamera(false));

/* ---------------- Eingabe ---------------- */
const zone = $('#stickZone'), stickEl = $('#stick'), knob = $('#knob');
let stickId = null, sx0 = 0, sy0 = 0;
const R_STICK = 56;
function stickHome() { const r = zone.getBoundingClientRect(); stickEl.style.left = (r.width * 0.32) + 'px'; stickEl.style.top = (r.height - 120) + 'px'; knob.style.transform = ''; stickEl.classList.remove('on'); }
zone.addEventListener('pointerdown', e => {
  audioInit(); if (stickId !== null) return;
  stickId = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (_) {}
  const r = zone.getBoundingClientRect(); sx0 = e.clientX; sy0 = e.clientY;
  stickEl.style.left = (e.clientX - r.left) + 'px'; stickEl.style.top = (e.clientY - r.top) + 'px'; stickEl.classList.add('on');
  $('#help').classList.remove('on');
});
zone.addEventListener('pointermove', e => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - sx0, dy = e.clientY - sy0; const l = Math.hypot(dx, dy);
  if (l > R_STICK) { dx *= R_STICK / l; dy *= R_STICK / l; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  input.x = dx / R_STICK; input.z = dy / R_STICK;
});
const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; input.x = input.z = 0; stickHome(); };
zone.addEventListener('pointerup', stickEnd); zone.addEventListener('pointercancel', stickEnd);
const press = (el, fn) => { el.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); el.classList.add('press'); fn(); }); const up = () => el.classList.remove('press'); el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up); };
press($('#bJump'), santaJump); press($('#bBurp'), santaBurp);
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true; audioInit();
  if (mode === 'play') { if (e.code === 'Space') { santaJump(); e.preventDefault(); } if (e.code === 'KeyB' || e.code === 'ShiftLeft') santaBurp(); }
  keyInput();
});
addEventListener('keyup', e => { keys[e.code] = false; keyInput(); });
function keyInput() {
  if (stickId !== null) return;
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const l = Math.hypot(x, z) || 1; input.x = x / l; input.z = z / l;
}

/* ---------------- Erzähler ---------------- */
let narrT = null;
function say(text, ms = 5000, who = 'Der Erzähler') {
  const b = $('#narr'); b.querySelector('p').textContent = text; $('#narrWho').textContent = who; b.classList.toggle('who', who !== 'Der Erzähler'); b.classList.add('on');
  clearTimeout(narrT); narrT = setTimeout(() => b.classList.remove('on'), ms);
}

/* ---------------- Spielfluss ---------------- */
function winLevel() {
  L.active = false; input.x = input.z = 0;
  sfx.win(); L.def.onWin?.call(L.def, L);
  burst(tv(santa.torso.position, 0.8), 70);
  const idx = L.idx, def = L.def, time = L.t;
  const stars = [true, time <= def.par, !!def.star3.ok(L)];
  const n = stars.filter(Boolean).length;
  save.stars[idx] = Math.max(save.stars[idx] || 0, n);
  if (!save.best[idx] || time < save.best[idx]) save.best[idx] = Math.round(time * 10) / 10;
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, idx + 2));
  persist();
  const quote = pick(def.win);
  say(quote, 2600);
  setTimeout(() => {
    if (!L || L.idx !== idx) return;
    $('#wK').textContent = `Level ${idx + 1} geschafft`;
    $('#wTitle').textContent = n === 3 ? 'Frohe Bescherung!' : n === 2 ? 'Schön blau. Und fast gut.' : 'Irgendwie angekommen.';
    $('#wStars').innerHTML = [0, 1, 2].map(i => stars[i] ? '<i>★</i>' : '★').join('');
    $('#wStats').innerHTML = [[fmtTime(time), `Zeit (Ziel ${def.par} s)`], [`${santa.ci}/7`, 'Klamotten weg'], [fmt1(santa.prom), 'Promille'], [santa.falls, 'Stürze']].map(([b, s]) => `<div><b>${b}</b><small>${s}</small></div>`).join('');
    $('#wQuote').textContent = quote;
    $('#wNext').textContent = idx === LEVELS.length - 1 ? 'Zum Finale' : 'Nächstes Level';
    show('win');
  }, 2300);
}
const fmtTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function show(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  const playing = id === null;
  $('#hud').classList.toggle('on', playing); $('#ctrl').classList.toggle('on', playing);
  if (!playing) { $('#narr').classList.remove('on'); $('#help').classList.remove('on'); }
  else stickHome();
}
function openLevel(i) {
  mode = 'card'; buildLevel(i);
  const d = LEVELS[i];
  $('#lcNum').textContent = `Level ${i + 1} von ${LEVELS.length}`; $('#lcName').textContent = d.name; $('#lcGoal').textContent = d.goal;
  $('#lcStars').innerHTML = ['Ankommen', `In unter ${d.par} Sekunden`, d.star3.text].map(t => `<li>${t}</li>`).join('');
  show('lcard');
}
function beginPlay() {
  mode = 'play'; show(null);
  L.active = true; L.t = 0; input.x = input.z = 0;
  const n = document.createElement('span'); n.textContent = L.def.name; const sm = document.createElement('small'); sm.id = 'timer'; sm.textContent = '0:00';
  $('#lvname').replaceChildren(n, sm);
  $('#mCloth').textContent = 7; $('#mProm').textContent = fmt1(santa.prom);
  say(L.def.intro, 6500);
  if (L.idx === 0) $('#help').classList.add('on');
  setTimeout(() => sfx.hoho(), 300);
}
function menuScene() { mode = 'menu'; buildLevel(2); }

/* ---------------- Story ---------------- */
const STORY = [
  'Nordpol, 24. Dezember, 02:13 Uhr. Der Weihnachtsmann hat die Geschenke ausgeliefert. Alle. In Rekordzeit. Und dann hat er gefeiert.',
  'Elf Glühwein. Drei Eierlikör. Ein Schnaps, den Rudolph „Rentierpisse“ nennt, aus gutem Grund. Er ist so blau wie seine Nase rot.',
  'Mrs. Claus kommt nach Hause und findet ihn im Ehebett. Mit einer Flasche Eierlikör, im Löffelchen. Sie nimmt es persönlich.',
  'Was folgt, ist die längste Nacht seines Lebens. Fünf Stationen, viel zu wenig Stoff am Körper und ein Erzähler, der alles kommentiert. Das bin ich. Hallo.',
];
let storyI = 0, storyNext = null;
function story(after) { storyI = 0; storyNext = after; renderStory(); show('story'); }
function renderStory() { $('#sNum').textContent = `${storyI + 1}/${STORY.length}`; $('#sText').textContent = STORY[storyI]; $('#sNext').textContent = storyI === STORY.length - 1 ? 'Na dann, Prost' : 'Weiter'; if (storyI === 1) sfx.burp(); if (storyI === 3) sfx.hoho(); }
function storyDone() { save.seenIntro = true; persist(); (storyNext || (() => openLevel(0)))(); }
$('#sNext').onclick = () => { audioInit(); if (++storyI >= STORY.length) storyDone(); else renderStory(); };
$('#sSkip').onclick = () => storyDone();

/* ---------------- Menüs ---------------- */
function renderSelect() {
  $('#grid').innerHTML = LEVELS.map((d, i) => {
    const lock = i + 1 > save.unlocked, st = save.stars[i] || 0, best = save.best[i];
    return `<button class="lv${lock ? ' lock' : ''}" data-i="${i}"${lock ? ' aria-disabled="true"' : ''}><span class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><b>${i + 1}</b><span>${d.name}</span><small>${lock ? 'Noch gesperrt' : best ? `Bestzeit ${fmtTime(best)}` : 'Noch nicht geschafft'}</small></button>`;
  }).join('');
  $('#grid').querySelectorAll('.lv').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (i + 1 <= save.unlocked) openLevel(i); });
}
$('#bPlay').onclick = () => { audioInit(); if (!save.seenIntro) story(() => openLevel(0)); else openLevel(Math.min(save.unlocked, LEVELS.length) - 1); };
$('#bSelect').onclick = () => { audioInit(); renderSelect(); show('select'); };
$('#bStory').onclick = () => { audioInit(); story(() => { renderSelect(); show('select'); }); };
$('#selBack').onclick = () => { menuScene(); show('title'); };
$('#lcGo').onclick = () => { audioInit(); beginPlay(); };
$('#wNext').onclick = () => {
  if (L.idx === LEVELS.length - 1) {
    const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
    $('#fStats').innerHTML = `<div><b>${stars}/15</b><small>Sterne</small></div><div><b>${fmt1(santa.prom)}</b><small>Promille am Ende</small></div>`;
    menuScene(); show('final'); sfx.hoho();
  } else openLevel(L.idx + 1);
};
$('#wAgain').onclick = () => openLevel(L.idx);
$('#fMenu').onclick = () => { menuScene(); show('title'); };
$('#bMenu').onclick = () => { renderSelect(); menuScene(); show('select'); };
$('#bReset').onclick = () => { if (L) { openLevel(L.idx); beginPlay(); } };
const syncSound = () => $('#bSound').classList.toggle('off', !!save.muted);
$('#bSound').onclick = () => { save.muted = !save.muted; persist(); syncSound(); audioInit(); };
syncSound();

/* ---------------- Loop ---------------- */
let last = performance.now(), T = 0, orbit = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000); last = now; T += dt;
  if (L && santa) {
    if (L.active) L.t += dt;
    santaUpdate(dt);
    L.def.update?.call(L.def, L, dt, T);
    world.step(1 / 60, dt, 4);
    for (const e of ents) if (e.body && e.mesh && e.body.mass > 0) { e.mesh.position.copy(e.body.position); e.mesh.quaternion.copy(e.body.quaternion); }
    // Projektile aufräumen
    for (let i = L.proj.length - 1; i >= 0; i--) { const e = L.proj[i]; e.life -= dt; if (e.life <= 0) { removeEnt(e); L.proj.splice(i, 1); } }
    while (L.loose.length > 10) removeEnt(L.loose.shift());
    const p = santa.torso.position;
    // Glühwein
    for (const m of L.mugs) {
      if (m.got) continue;
      m.m.rotation.y += dt * 2; m.m.position.y = m.p.y + Math.sin(T * 3 + m.p.x) * 0.1;
      if (L.active && Math.hypot(p.x - m.p.x, p.z - m.p.z) < 0.9 && Math.abs(p.y - m.p.y) < 1.4) {
        m.got = true; root.remove(m.m); santa.prom += 0.4; sfx.slurp(); setTimeout(() => sfx.hicks(), 500);
        $('#mProm').textContent = fmt1(santa.prom); label('+0,4 Promille', tv(p, 1), 1400);
        if (Math.random() < 0.6) say(pick(PROM_LINES), 3500);
      }
    }
    if (L.active && mode === 'play') {
      const tm = $('#timer'); if (tm) tm.textContent = fmtTime(L.t);
      if (L.def.check.call(L.def, L)) winLevel();
      else if (p.y < -3 || santa.head.position.y < -3) { L.def.onFall?.call(L.def, L); if (!L.def.onFall) say(pick(['Ups. Einmal neu, bitte.', 'Weg war er. Zurück auf Anfang.']), 3000); sfx.fail(); santaRespawn(); }
    }
    // Kamera
    L.camT.lerp(tv(p), Math.min(1, dt * 5));
    camPos.copy(L.camT).add(camOffset());
    if (mode !== 'play') { orbit += dt * 0.25; camPos.set(L.camT.x + Math.sin(orbit) * 5, L.camT.y + 4, L.camT.z + Math.cos(orbit) * 6); }
    camera.position.lerp(camPos, Math.min(1, dt * 4));
    camLook.lerp(tv(L.camT, 0.3).add(new THREE.Vector3(0, 0, -1.2)), Math.min(1, dt * 6));
    camera.lookAt(camLook);
    const P = santa.prom; camera.rotateZ(Math.sin(T * 0.9) * 0.012 * P);
    sun.position.set(L.camT.x + 4, 12, L.camT.z + 5); sun.target.position.copy(L.camT);
    updateSnow(dt, T, L.camT);
  }
  lightsArr.forEach((m, i) => { m.material.emissiveIntensity = 1.2 + Math.sin(T * 3 + i * 1.3) * 1.0; });
  updateParts(dt); updateLabels(dt);
  renderer.render(scene, camera);
}

/* ---------------- Start ---------------- */
fitCamera(false);
menuScene();
requestAnimationFrame(frame);
const bp = $('#bPlay'); bp.disabled = false; bp.textContent = save.seenIntro ? 'Weiterspielen' : 'Spielen';
$('#loading').remove();
window.__game = { get L() { return L; }, get santa() { return santa; }, world, openLevel, beginPlay, input, santaJump, santaBurp, save, loseCloth, LEVELS };
