import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';

const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const vec = (x, y, z) => new CANNON.Vec3(x, y, z);
const tv = (p, dy = 0) => new THREE.Vector3(p.x, p.y + dy, p.z);

/* ---------------- Speicherstand ---------------- */
const SAVE_KEY = 'hohohole-v1';
const save = { unlocked: 1, best: {}, stars: {}, seenIntro: false, muted: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

/* ---------------- Sound (alles synthetisch) ---------------- */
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
function voice(f, dur, when, formant = 600) {
  if (!ac || save.muted) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.1, t); o.frequency.linearRampToValueAtTime(f * 0.85, t + dur);
  fl.type = 'bandpass'; fl.frequency.value = formant; fl.Q.value = 3;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  bell() { [1, 2.76, 5.4].forEach((m, i) => tone(988 * m, 1.3 - i * 0.35, 'sine', 0.14 / (i + 1))); },
  shoot(p) { noise(0.22, 0.08 + 0.25 * p, 500 + 1200 * p, 0.8); tone(160 + 220 * p, 0.16, 'triangle', 0.12, 0, 0.5); },
  hit(v) { const k = Math.min(1, v / 8); noise(0.07, 0.06 + 0.25 * k, 250 + 600 * k, 1.2, 'lowpass'); tone(80 + 70 * k, 0.12, 'sine', 0.22 * k, 0, 0.6); },
  glass() { for (let i = 0; i < 7; i++) tone(2200 + Math.random() * 3200, 0.2 + Math.random() * 0.35, 'triangle', 0.05, i * 0.025); noise(0.45, 0.22, 5000, 0.7, 'highpass'); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.5, 'triangle', 0.14, i * 0.09); tone(f * 2, 0.4, 'sine', 0.04, i * 0.09); }); setTimeout(sfx.bell, 480); },
  burp() {
    if (!ac || save.muted) return;
    const t = ac.currentTime, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(92, t); o.frequency.linearRampToValueAtTime(64, t + 0.6);
    lfo.frequency.value = 26; lg.gain.value = 22; lfo.connect(lg).connect(o.frequency);
    fl.type = 'bandpass'; fl.frequency.value = 480; fl.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    o.connect(fl).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
  },
  hoho() { [0, 0.3, 0.6].forEach(w => voice(105, 0.24, w, 560)); },
  pop() { tone(520, 0.12, 'sine', 0.2, 0, 2.4); },
  star() { [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.35, 'sine', 0.1, i * 0.06)); },
  fail() { tone(320, 0.55, 'sawtooth', 0.06, 0, 0.45); },
  splash() { noise(0.35, 0.3, 900, 0.6); tone(300, 0.2, 'sine', 0.15, 0.02, 0.4); },
  kiss() { tone(900, 0.08, 'sine', 0.2, 0, 1.8); noise(0.06, 0.1, 3000, 2, 'bandpass', 0.02); },
};

/* ---------------- Renderer, Szene, Licht ---------------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1b2d);
scene.fog = new THREE.Fog(0x0f1b2d, 22, 48);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
scene.add(new THREE.HemisphereLight(0xffe2b8, 0x24304f, 1.0));
const sun = new THREE.DirectionalLight(0xffd9a8, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const warm = new THREE.PointLight(0xff8a3c, 18, 14, 1.5); scene.add(warm);

let root = new THREE.Group(); scene.add(root);

/* ---------------- Physik ---------------- */
const world = new CANNON.World({ gravity: vec(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 14;
world.defaultContactMaterial.friction = 0.35;
world.defaultContactMaterial.restitution = 0.25;
const G_DEF = 1, G_PUCK = 2, G_BAUBLE = 4, G_RAG = 8;

/* ---------------- Texturen ---------------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const TEX = {
  carpet: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#86283a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,190,150' : '40,0,12'},${Math.random() * .14})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(246,197,96,.35)'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = 'rgba(246,197,96,.35)'; g.beginPath(); g.arc(w / 2, h / 2, 8, 0, 7); g.fill();
  }),
  wood: canvasTex(256, 256, (g, w, h) => {
    const cols = ['#9a6a3e', '#a7744a', '#8f6038', '#b07c50'];
    for (let r = 0; r < 8; r++) { g.fillStyle = cols[r % 4]; g.fillRect(0, r * 32, w, 32); g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(0, r * 32, w, 2); g.fillRect(((r * 97) % w), r * 32, 2, 32);
      for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(60,30,10,.12)'; g.beginPath(); g.moveTo(0, r * 32 + 5 + i * 4); g.bezierCurveTo(80, r * 32 + 2 + i * 5, 170, r * 32 + 8 + i * 4, 256, r * 32 + 4 + i * 4); g.stroke(); } }
  }),
  wall: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2f5a48'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(255,240,200,.07)'; g.fillRect(x, 0, 14, h); }
    g.fillStyle = 'rgba(246,197,96,.5)';
    for (let y = 16; y < h; y += 32) for (let x = 23; x < w; x += 32) { g.beginPath(); g.arc(x + ((y / 32) % 2) * 0, y, 2.4, 0, 7); g.fill(); }
  }),
  snow: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#e9f1fb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '150,175,210'},${Math.random() * .35})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  }),
  night: canvasTex(256, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1635'); gr.addColorStop(1, '#3a4f88'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(196, 40, 18, 0, 7); g.fill();
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 1.8 + .4, 0, 7); g.fill(); }
    g.fillStyle = '#eef4ff'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(70, h - 40, 140, h - 18); g.quadraticCurveTo(200, h - 2, w, h - 30); g.lineTo(w, h); g.fill();
  }),
};
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, envMapIntensity: 0.55, ...o });
function texMat(tex, rx, ry, o = {}) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return M(0xffffff, { map: t, ...o }); }
function textTex(text, bg = '#c8243a', fg = '#f6c560', w = 1024, h = 160) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.font = `${Math.floor(h * 0.48)}px "Lilita One", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4, w - 60);
  });
}

/* ---------------- Entitäten ---------------- */
const ents = [];
function shadow(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
function addEnt(mesh, body) {
  if (mesh) { shadow(mesh); root.add(mesh); }
  if (body) { world.addBody(body); if (mesh) { mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); } }
  const e = { mesh, body }; ents.push(e); return e;
}
const asMat = m => (typeof m === 'number' ? M(m) : m);
function box(w, h, d, x, y, z, mat, mass = 0, o = {}) {
  const mesh = mat ? new THREE.Mesh(new THREE.BoxGeometry(w, h, d), asMat(mat)) : null;
  const body = new CANNON.Body({ mass, shape: new CANNON.Box(vec(w / 2, h / 2, d / 2)), position: vec(x, y, z), ...o });
  if (!mesh) addEnt(null, body); else addEnt(mesh, body);
  if (mesh) mesh.position.set(x, y, z);
  return { mesh, body };
}
function deco(mesh, x = 0, y = 0, z = 0) { mesh.position.set(x, y, z); shadow(mesh); root.add(mesh); return mesh; }

/* ---------------- Modelle ---------------- */
const GOLD = () => M(0xe0b048, { metalness: 0.85, roughness: 0.28, envMapIntensity: 1.1 });
function mkBauble(r, color) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), M(color, { metalness: 0.55, roughness: 0.16, envMapIntensity: 1.3 })));
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, r * 0.07, 10, 48), GOLD()); band.rotation.x = Math.PI / 2; g.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.3, r * 0.26, 16), GOLD()); cap.position.y = r * 0.98; g.add(cap);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(r * 0.13, r * 0.035, 8, 18), GOLD()); loop.position.y = r * 1.2; g.add(loop);
  return g;
}
function mkGift(s, color, ribbon = 0xf6c560) {
  const g = new THREE.Group(), rm = M(ribbon, { metalness: 0.3, roughness: 0.4 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M(color, { roughness: 0.5 })));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.16), rm));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 0.16, s * 1.02, s * 1.02), rm));
  for (const a of [-0.6, 0.6]) { const b = new THREE.Mesh(new THREE.TorusGeometry(s * 0.17, s * 0.05, 8, 16), rm); b.position.set(a * s * 0.18, s * 0.58, 0); b.rotation.y = a > 0 ? 0.6 : -0.6; g.add(b); }
  return g;
}
function mkTree(h = 2.6) {
  const g = new THREE.Group(), gm = M(0x1f6b45, { roughness: 0.8 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.4, 10), M(0x6b4022)); trunk.position.y = 0.2; g.add(trunk);
  const cols = [0xc8243a, 0xf6c560, 0x3d7bd9, 0xe85fa8, 0xffffff];
  for (let i = 0; i < 4; i++) {
    const r = 0.95 - i * 0.2, ch = h * 0.34, y = 0.4 + i * h * 0.19 + ch / 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 14), gm); c.position.y = y; g.add(c);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + i; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), M(cols[(k + i) % 5], { metalness: .5, roughness: .2, emissive: cols[(k + i) % 5], emissiveIntensity: .15 })); b.position.set(Math.cos(a) * r * 0.78, y - ch * 0.32, Math.sin(a) * r * 0.78); g.add(b); }
  }
  const st = new THREE.Mesh(starGeo(0.2, 0.09, 0.06), M(0xffd76a, { emissive: 0xffb830, emissiveIntensity: 1.2 })); st.position.y = 0.45 + h * 0.95; g.add(st);
  return g;
}
function starGeo(R = 0.3, r = 0.13, depth = 0.1) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.center(); return g;
}
function mkDesk(w, d) {
  const g = new THREE.Group(), top = texMat(TEX.wood, w / 2, d / 2);
  const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), top); t.position.y = 0.41; g.add(t);
  const lm = M(0x3a2a24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), lm); l.position.set(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)); g.add(l); }
  const front = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.5, 0.04), M(0x6a4a35)); front.position.set(0, 0.1, d / 2 - 0.1); g.add(front);
  return g;
}
function desk(x, z, w = 2, d = 0.9, rotY = 0) {
  const mesh = mkDesk(w, d);
  const body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(w / 2, 0.45, d / 2)), position: vec(x, 0.45, z) });
  body.quaternion.setFromEuler(0, rotY, 0);
  addEnt(mesh, body); return body;
}
function mkPerson(shirt, hair, opts = {}) {
  const g = new THREE.Group(), skin = M(0xf2c3a0, { roughness: .7 });
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.55, 14), M(0x2a3046)); legs.position.y = -0.47; g.add(legs);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.62, 16), M(shirt, { roughness: .9 })); body.position.y = 0.1; g.add(body);
  // Weihnachtspulli-Streifen
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.1, 16), M(0xffffff, { roughness: .9 })); st.position.y = 0.12; g.add(st);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), skin); head.position.y = 0.62; g.add(head);
  const hm = M(hair, { roughness: .8 });
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hm); h.position.y = 0.65; h.rotation.x = -0.25; g.add(h);
  if (opts.bun) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hm); b.position.set(0, 0.86, -0.1); g.add(b); }
  const em = M(0x1a1010);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), em); e.position.set(s * 0.08, 0.66, 0.21); g.add(e); }
  const cheek = M(0xff7b8a, { roughness: .8 });
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), cheek); c.position.set(s * 0.14, 0.58, 0.18); c.scale.z = .4; g.add(c); }
  if (opts.tie) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.03), M(0xc8243a)); t.position.set(0, 0.2, 0.29); g.add(t); }
  if (opts.glasses) { for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 14), em); r.position.set(s * 0.08, 0.66, 0.225); g.add(r); } }
  return g;
}
function mkChair() {
  const g = new THREE.Group(), cm = M(0x2b2f3a, { roughness: .7 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), cm); seat.position.y = 0.0; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.08), cm); back.position.set(0, 0.32, -0.24); g.add(back);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), M(0x999999, { metalness: .8, roughness: .3 })); pole.position.y = -0.22; g.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 5), cm); base.position.y = -0.38; g.add(base);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 12), M(0xc8243a)); hat.position.set(0.15, 0.72, -0.24); hat.rotation.z = -0.5; g.add(hat);
  return g;
}
function chair(x, z, ry = 0) {
  const mesh = mkChair();
  const body = new CANNON.Body({ mass: 1.2, position: vec(x, 0.42, z), linearDamping: 0.3, angularDamping: 0.3 });
  body.addShape(new CANNON.Box(vec(0.28, 0.06, 0.28)));
  body.addShape(new CANNON.Box(vec(0.28, 0.3, 0.04)), vec(0, 0.32, -0.24));
  body.addShape(new CANNON.Cylinder(0.28, 0.28, 0.05, 8), vec(0, -0.38, 0));
  body.addShape(new CANNON.Box(vec(0.05, 0.18, 0.05)), vec(0, -0.2, 0));
  body.quaternion.setFromEuler(0, ry, 0);
  return addEnt(mesh, body);
}
function ordnerStack(x, z, n, ry = 0) {
  const cols = [0xc8243a, 0x2c6fbb, 0xf6c560, 0x1d8a5a, 0xe85fa8];
  const out = [];
  for (let i = 0; i < n; i++) {
    const e = box(0.32, 0.42, 0.5, x + (i % 2) * 0.03, 0.21 + i * 0.43, z, M(cols[i % 5], { roughness: .6 }), 0.35);
    e.body.quaternion.setFromEuler(0, ry + rnd(-.1, .1), 0); out.push(e);
  }
  return out;
}
function bottle(x, z) {
  const g = new THREE.Group(), gm = M(0x2f6b3a, { roughness: .08, metalness: .1, envMapIntensity: 1.5 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 14), gm); g.add(b);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 0.2, 12), gm); n.position.y = 0.3; g.add(n);
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.123, 0.123, 0.16, 14), M(0xf6e7c4)); g.add(l);
  const body = new CANNON.Body({ mass: 0.4, position: vec(x, 0.26, z) });
  body.addShape(new CANNON.Cylinder(0.12, 0.12, 0.42, 10));
  body.addShape(new CANNON.Cylinder(0.05, 0.1, 0.2, 8), vec(0, 0.3, 0));
  return addEnt(g, body);
}
function mug(x, y, z, mass = 0.2) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.2, 14), M(0xc8243a, { roughness: .4 })));
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), M(0xc8243a)); h.position.x = 0.11; g.add(h);
  const wine = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), M(0x5a0a14, { roughness: .1 })); wine.rotation.x = -Math.PI / 2; wine.position.y = 0.085; g.add(wine);
  return addEnt(g, new CANNON.Body({ mass, shape: new CANNON.Cylinder(0.1, 0.09, 0.2, 10), position: vec(x, y, z) }));
}

/* ---------------- Raum ---------------- */
function room(L, o = {}) {
  const { W, D } = L;
  const ftex = o.floor === 'wood' ? TEX.wood : o.floor === 'snow' ? TEX.snow : TEX.carpet;
  const fmat = (w, d) => texMat(ftex, w / 2, d / 2, { roughness: o.floor === 'wood' ? .45 : .9 });
  if (o.hole) holeFloor(L, o.hole, fmat);
  else box(W, 0.4, D, 0, -0.2, 0, fmat(W, D));
  const wm = texMat(TEX.wood, 1, 0.3, { color: 0xd8b48a });
  const T = 0.25, low = 0.45;
  // Seiten und vorne: niedrig sichtbar, hoch unsichtbar
  for (const s of [-1, 1]) {
    box(T, low, D + T * 2, s * (W / 2 + T / 2), low / 2, 0, wm);
    box(T, 8, D + T * 2, s * (W / 2 + T / 2), 4, 0, null);
  }
  box(W, low, T, 0, low / 2, D / 2 + T / 2, wm);
  box(W, 8, T, 0, 4, D / 2 + T / 2, null);
  if (!o.windowWall) backWall(L, o);
  if (o.banner) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(W - 0.6, 4.6), 0.72), new THREE.MeshStandardMaterial({ map: textTex(o.banner), roughness: .7, side: THREE.DoubleSide }));
    b.position.set(0, 2.45, (o.wallZ ?? -D / 2) + 0.02); root.add(b);
  }
  fairyLights(L, -W / 2, W / 2, (o.wallZ ?? -D / 2) + 0.06, 2.95);
}
function backWall(L, o) {
  const { W, D } = L, z = -D / 2 - 0.125;
  box(W + 0.5, 3.2, 0.25, 0, 1.6, z, texMat(TEX.wall, (W + .5) / 1.6, 2));
  box(W + 0.5, 0.18, 0.3, 0, 0.09, z + 0.05, M(0xf3e3c3));
  // Fenster mit Schneenacht
  if (!o.noWindow) {
    const wx = W / 2 - 1.1;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map: TEX.night })); deco(pane, wx, 1.45, z + 0.13); pane.castShadow = false;
    const fm = M(0xf3e3c3);
    for (const [w, h, x, y] of [[1.36, .1, 0, .5], [1.36, .1, 0, -.5], [.1, 1.1, -.63, 0], [.1, 1.1, .63, 0], [.05, .9, 0, 0], [1.2, .05, 0, 0]]) deco(new THREE.Mesh(new THREE.BoxGeometry(w, h, .06), fm), wx + x, 1.45 + y, z + 0.15);
    // Bild: der Chef
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.85), new THREE.MeshStandardMaterial({ map: textTex('CHEF DES JAHRES', '#2a1830', '#f6c560', 512, 600) })); deco(pic, -W / 2 + 0.9, 1.5, z + 0.14);
  }
}
const lightsArr = [];
function fairyLights(L, x0, x1, z, y0) {
  const n = Math.floor((x1 - x0) * 4), cols = [0xff4040, 0xffd040, 0x40a0ff, 0x60ff80, 0xff60c0];
  const pts = [];
  for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f; const y = y0 - 0.35 * Math.abs(Math.sin(f * Math.PI * 3)); pts.push(new THREE.Vector3(x, y, z)); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.012, 4), M(0x1a2a1a)); root.add(wire);
  pts.forEach((p, i) => {
    if (i % 1) return;
    const c = cols[i % cols.length];
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 }));
    m.position.copy(p).add(new THREE.Vector3(0, -0.06, 0)); root.add(m); lightsArr.push(m);
  });
}
function holeFloor(L, h, fmat) {
  const { W, D } = L, { x: hx, z: hz, s } = h;
  const pieces = [[-W / 2, hx - s / 2, -D / 2, D / 2], [hx + s / 2, W / 2, -D / 2, D / 2], [hx - s / 2, hx + s / 2, hz + s / 2, D / 2], [hx - s / 2, hx + s / 2, -D / 2, hz - s / 2]];
  for (const [x0, x1, z0, z1] of pieces) { const w = x1 - x0, d = z1 - z0; if (w > .01 && d > .01) box(w, 0.4, d, (x0 + x1) / 2, -0.2, (z0 + z1) / 2, fmat(w, d)); }
  // runde Abdeckung über die Ecken
  const sh = new THREE.Shape(); sh.moveTo(-s / 2, -s / 2); sh.lineTo(s / 2, -s / 2); sh.lineTo(s / 2, s / 2); sh.lineTo(-s / 2, s / 2); sh.lineTo(-s / 2, -s / 2);
  const hp = new THREE.Path(); hp.absarc(0, 0, s / 2 - 0.01, 0, Math.PI * 2, true); sh.holes.push(hp);
  const cg = new THREE.ShapeGeometry(sh, 40); cg.rotateX(-Math.PI / 2);
  const cov = new THREE.Mesh(cg, fmat(s, s)); cov.position.set(hx, 0.004, hz); cov.receiveShadow = true; root.add(cov);
  const rimCol = h.kind === 'sack' ? 0x8a5a2e : 0xe0b048;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(s / 2, 0.05, 10, 40), h.kind === 'sack' ? M(rimCol, { roughness: .9 }) : GOLD()); rim.rotation.x = Math.PI / 2; deco(rim, hx, 0.02, hz);
  // Topf / Sack darunter
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(s / 2, s / 2 * 0.9, 1, 28, 1, true), M(h.kind === 'sack' ? 0x6b4022 : 0x2a1a1a, { side: THREE.DoubleSide, roughness: .9 }));
  deco(inner, hx, -0.5, hz);
  const liquid = new THREE.Mesh(new THREE.CircleGeometry(s / 2, 28), h.kind === 'sack' ? M(0x3a2414) : M(0x7a0c1e, { roughness: .1, emissive: 0x400008, emissiveIntensity: .6 }));
  liquid.rotation.x = -Math.PI / 2; deco(liquid, hx, -0.6, hz);
  box(s + 0.6, 0.3, s + 0.6, hx, -1.15, hz, null);
  // Fahne
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), M(0xf3e3c3)); deco(pole, hx, 0.75, hz);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshStandardMaterial({ map: textTex(h.flag || 'HO HO', '#c8243a', '#fff4e0', 256, 160), side: THREE.DoubleSide }));
  fl.position.set(hx + 0.26, 1.34, hz); fl.castShadow = true; root.add(fl); L.flag = fl;
  L.hole = h;
}

/* ---------------- Partikel, Labels, Schnee ---------------- */
const parts = [];
function burst(p, n = 60, colors = [0xc8243a, 0xf6c560, 0xffffff, 0x1d8a5a, 0xe85fa8], speed = 5, size = 0.08, up = 5) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.6), new THREE.MeshBasicMaterial({ color: pick(colors), side: THREE.DoubleSide }));
    m.position.copy(p); scene.add(m);
    parts.push({ m, v: new THREE.Vector3(rnd(-1, 1) * speed, rnd(0.4, 1) * up, rnd(-1, 1) * speed), r: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), 0), life: rnd(1.6, 2.6) });
  }
}
function hearts(p) { burst(p, 26, [0xff5a8a, 0xff8fb0, 0xe0204a], 1.2, 0.14, 3); }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt; q.v.y -= 6 * dt; q.v.multiplyScalar(0.985);
    q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += q.r.x * dt; q.m.rotation.y += q.r.y * dt;
    if (q.life <= 0) { scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); parts.splice(i, 1); }
  }
}
const labels = [];
function label(text, pos, ms = 2200) {
  const el = document.createElement('div'); el.className = 'lbl'; el.textContent = text; document.body.appendChild(el);
  labels.push({ el, pos: pos.clone(), t: 0, ms: ms / 1000 });
}
const tmpV = new THREE.Vector3();
function updateLabels(dt) {
  for (let i = labels.length - 1; i >= 0; i--) {
    const l = labels[i]; l.t += dt; l.pos.y += dt * 0.5;
    tmpV.copy(l.pos).project(camera);
    l.el.style.left = ((tmpV.x * .5 + .5) * innerWidth) + 'px'; l.el.style.top = ((-tmpV.y * .5 + .5) * innerHeight) + 'px';
    l.el.style.opacity = l.t > l.ms - 0.4 ? Math.max(0, (l.ms - l.t) / 0.4) : 1;
    if (l.t > l.ms) { l.el.remove(); labels.splice(i, 1); }
  }
}
const SNOW_N = 500;
const snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(SNOW_N * 3);
for (let i = 0; i < SNOW_N; i++) { snowPos[i * 3] = rnd(-8, 8); snowPos[i * 3 + 1] = rnd(0, 9); snowPos[i * 3 + 2] = rnd(-12, 8); }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowTex = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.09, map: snowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
scene.add(snow);
function updateSnow(dt, t) {
  for (let i = 0; i < SNOW_N; i++) {
    snowPos[i * 3 + 1] -= dt * (0.5 + (i % 7) * 0.08); snowPos[i * 3] += Math.sin(t + i) * dt * 0.15;
    if (snowPos[i * 3 + 1] < 0) snowPos[i * 3 + 1] = 9;
  }
  snowGeo.attributes.position.needsUpdate = true;
}

/* ---------------- Sammelstern ---------------- */
function placeStar(L, x, y, z) {
  const m = new THREE.Mesh(starGeo(0.26, 0.11, 0.08), M(0xffd76a, { emissive: 0xffb830, emissiveIntensity: 0.9, metalness: .5, roughness: .3 }));
  deco(m, x, y, z); L.star = m; L.starPos = new THREE.Vector3(x, y, z);
  const glow = new THREE.PointLight(0xffc040, 3, 2.5, 2); glow.position.set(0, 0, 0.2); m.add(glow);
}

/* ---------------- Erzähler ---------------- */
let narrT = null;
function say(text, ms = 5200) {
  const b = $('#narr'); b.querySelector('p').textContent = text; b.classList.add('on');
  clearTimeout(narrT); narrT = setTimeout(() => b.classList.remove('on'), ms);
}
const TAUNT = {
  3: 'Drei Schläge. Fängt ja gut an.',
  5: 'Fünf. Länger, als der Chef gestern durchgehalten hat. Und der hat sich auch nicht mit Ruhm bekleckert.',
  8: 'Acht Versuche. Deine Ex hatte recht.',
  11: 'Elf. Ich hol mir einen Glühwein. Ruf mich, wenn was reingeht.',
  15: 'Fünfzehn. Weißt du was? Es ist nicht die Größe, es ist die Technik. Und du hast beides nicht.',
  20: 'Zwanzig. Ich habe aufgehört, dich zu bewerten. Das ist schlimmer, glaub mir.',
};
const OOB = ['Daneben. Wie dein Weihnachtspullover.', 'Raus da. So weit muss man erst mal danebenschießen.', 'Selbst Rudolph trifft besser, und der hat drei Promille.', 'Strafschlag. Für Hochmut.', 'Ein bisschen weniger Kraft. Das sagt man dir sicher öfter.'];
const NAG = ['Hallo? Die Kugeln schaukeln sich nicht von allein.', 'Du darfst ruhig ziehen. Nur Mut. Es guckt keiner. Außer mir.', 'Ich werde hier nicht jünger. Der Glühwein übrigens auch nicht wärmer.'];

/* ---------------- Level ---------------- */
const LEVELS = [
  {
    name: 'Erst mal warm werden', role: 'Du bist: eine Christbaumkugel.', goal: 'Ab ins Loch, direkt in den Glühweintopf.',
    par: 3, W: 5, D: 9, lift: 0.04, speed: 11, banner: 'BETRIEBSFEIER 2026',
    intro: 'Eine Kugel, ein Loch. Das kriegst sogar du hin. Zieh nach hinten und lass los. Wie im echten Leben.',
    win: ['Drin. Siehst du, so schwer ist das mit dem Einlochen gar nicht.', 'Plopp. Die Kugel badet jetzt in Glühwein. Sie hat es sich verdient. Du nicht.'],
    build(L) {
      room(L, { hole: { x: 0.9, z: -3, s: 0.95, flag: 'LOCH 1' }, banner: this.banner });
      desk(-0.75, 0.2, 2.9, 0.95);
      mug(-1.5, 0.95, 0.15); mug(-0.4, 0.95, 0.3); mug(0.2, 0.95, 0.05);
      ordnerStack(1.75, -0.8, 3, 0.3);
      ordnerStack(-0.3, -2.2, 2, -0.2);
      const t = mkTree(2.2); addEnt(t, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.55, 0.55, 2.4, 10), position: vec(-1.7, 1.2, -3.4) })); t.position.y = 0; t.children.forEach(c => c.position.y -= 1.2);
      L.player = this.mkPlayer(0, 0.3, 3.2);
      placeStar(L, 2.1, 0.45, 3.7);
    },
    mkPlayer(x, y, z) {
      const body = new CANNON.Body({ mass: 1, shape: new CANNON.Sphere(0.3), position: vec(x, y, z), linearDamping: 0.28, angularDamping: 0.35 });
      addEnt(mkBauble(0.3, 0xc8243a), body); return body;
    },
    check(L) { return L.player.position.y < -0.35; },
    onWin(L) { sfx.splash(); burst(new THREE.Vector3(L.hole.x, 0.1, L.hole.z), 30, [0x7a0c1e, 0xa01828], 2, 0.07, 4); },
  },
  {
    name: 'Wichteln', role: 'Du bist: das Wichtelgeschenk von Gerda aus der Personalabteilung.', goal: 'Rein in den Wichtelsack. Je härter du aufprallst, desto mehr fällt raus.',
    par: 3, W: 5.5, D: 9.5, lift: 0.32, speed: 10, spin: 7, banner: 'WICHTELN AB 18',
    intro: 'Vorsicht beim Aufprall. Gerda hat sehr persönliche Geschenke eingepackt. Gerda ist 58 und hat nichts mehr zu verlieren.',
    win: ['Im Sack. Wer das Geschenk zieht, braucht jetzt einen Moment für sich.', 'Eingetütet. Gerda zwinkert dir quer durch den Raum zu. Lauf.'],
    contents: ['Plüsch-Handschellen, rosa', 'Massagegutschein „mit Happy End“', 'Eine Kerze in fragwürdiger Form', 'Kalender „Heiße Feuerwehrmänner 2027“', 'Gleitgel, Zimt-Edition', 'Polaroid vom Chef. Nackt. Mit Lametta.', 'Tanga mit Rentiermuster', 'Essbare Unterwäsche, Lebkuchen', 'Eine Peitsche. „Für die Rentiere.“', 'Liebesbrief an den Hausmeister', 'Handbuch: „Tantra für Fortgeschrittene“', 'Nippelquasten mit Glöckchen'],
    build(L) {
      room(L, { hole: { x: -1.5, z: -3.4, s: 1.15, kind: 'sack', flag: 'SACK' }, banner: this.banner });
      const t = mkTree(2.6); addEnt(t, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.6, 0.6, 2.8, 10), position: vec(1.4, 1.4, -2.4) })); t.children.forEach(c => c.position.y -= 1.4);
      const gc = [0x2c6fbb, 0x1d8a5a, 0xe85fa8, 0xf6c560, 0x8e3ac8];
      for (let i = 0; i < 7; i++) { const s = rnd(0.3, 0.5); const g = mkGift(s, gc[i % 5], i % 2 ? 0xffffff : 0xc8243a); addEnt(g, new CANNON.Body({ mass: 0.3, shape: new CANNON.Box(vec(s / 2, s / 2, s / 2)), position: vec(rnd(-1.4, 0.2), s / 2 + (i > 4 ? 0.5 : 0), rnd(-1.4, -0.4)) })); }
      desk(1.3, 0.9, 2.2, 0.9);
      chair(1.2, 1.7, Math.PI); chair(-1.7, 0.6, 0.6);
      L.player = this.mkPlayer(0, 0.4, 3.4);
      L.lastPop = 0; L.popped = 0;
      L.player.addEventListener('collide', e => {
        const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (v > 3.2 && L.t - L.lastPop > 0.8 && L.popped < this.contents.length && L.active) {
          L.lastPop = L.t; L.popped++;
          const p = L.player.position; L.left = L.left || [...this.contents].sort(() => Math.random() - .5); label(L.left.pop() || pick(this.contents), new THREE.Vector3(p.x, p.y + 0.6, p.z));
          sfx.pop();
          const it = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(pick([0xff5a8a, 0xff2a2a, 0x9a3ad8, 0xf6c560]), { roughness: .3 }));
          addEnt(it, new CANNON.Body({ mass: 0.05, shape: new CANNON.Sphere(0.08), position: vec(p.x, p.y + 0.4, p.z), velocity: vec(rnd(-2, 2), 3, rnd(-2, 2)) }));
          if (L.popped === 3) say('Okay, Gerda. Wir müssen reden.');
          if (L.popped === 6) say('Die halbe Belegschaft hat jetzt Bilder im Kopf, die nie wieder rausgehen. Danke dafür.');
        }
      });
      placeStar(L, -2.2, 0.45, 0.2);
    },
    mkPlayer(x, y, z) {
      const s = 0.56;
      const body = new CANNON.Body({ mass: 1, shape: new CANNON.Box(vec(s / 2, s / 2, s / 2)), position: vec(x, y, z), linearDamping: 0.15, angularDamping: 0.2 });
      addEnt(mkGift(s, 0xc8243a), body); return body;
    },
    check(L) { return L.player.position.y < -0.4; },
    onWin(L) { sfx.pop(); },
  },
  {
    name: 'Das Loch', role: 'Du bist: das Loch. Ja, wirklich.', goal: 'Rutsch unter die Kugel. Sie bewegt sich nicht, sie wartet auf dich.',
    par: 4, W: 5.5, D: 9.5, lift: 0, speed: 8, banner: 'KOPIERRAUM',
    intro: 'Diesmal bist du das Loch. Lebe deinen Traum. Die Kugel wartet. Und der Kopierer kopiert seit Stunden nur noch Hintern.',
    win: ['Und plopp. Manchmal muss das Loch eben zur Kugel kommen.', 'Eingelocht, umgekehrt. Das ist Emanzipation, Baby.'],
    build(L) {
      room(L, { banner: this.banner });
      const bpos = [1.3, -3.3];
      const b = mkBauble(0.3, 0x2c6fbb);
      const bb = new CANNON.Body({ mass: 0, shape: new CANNON.Sphere(0.3), position: vec(bpos[0], 0.3, bpos[1]), collisionFilterGroup: G_BAUBLE, collisionFilterMask: G_DEF });
      L.bauble = addEnt(b, bb); L.bpos = bpos;
      chair(-0.9, 0.6, 0.5); chair(1.0, -0.6, -0.8); chair(-0.1, -1.9, 2.2); chair(1.8, 1.8, 1);
      // Kopierer
      const cp = new THREE.Group();
      const cb = new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, 0.9), M(0xd9dce3, { roughness: .5 })); cp.add(cb);
      const ct = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.8), M(0x22252c)); ct.position.y = 0.57; cp.add(ct);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: 0x40ff60, emissive: 0x40ff60, emissiveIntensity: 2 })); led.position.set(0.3, 0.45, 0.46); cp.add(led);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.7), M(0x111111)); slot.position.set(0.51, 0.1, 0); cp.add(slot);
      addEnt(cp, new CANNON.Body({ mass: 0, shape: new CANNON.Box(vec(0.5, 0.55, 0.45)), position: vec(-2.15, 0.55, -2.6) }));
      L.papers = []; L.nextPaper = 1.5;
      L.player = this.mkPlayer(0, 0.06, 3.4);
      placeStar(L, -2.2, 0.3, 3.6);
    },
    mkPlayer(x, y, z) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 40), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.75, '#08060c'); gr.addColorStop(1, '#2a2235'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }) }));
      g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 40), M(0x3a2a45, { roughness: .6 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.03; g.add(rim);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), M(0xffffff, { roughness: .3 })); e.position.set(s * 0.12, 0.08, -0.3); g.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M(0x111111)); p.position.set(s * 0.12, 0.12, -0.36); g.add(p); }
      // Kugel als Kollisionsform: ein flacher Zylinder hat zu viele Kontaktpunkte und klebt am Boden
      g.children.forEach(c => c.position.y -= 0.42);
      const body = new CANNON.Body({ mass: 1, shape: new CANNON.Sphere(0.45), position: vec(x, 0.45, z), linearDamping: 0.5, angularDamping: 0.6, collisionFilterGroup: G_PUCK, collisionFilterMask: G_DEF | G_PUCK });
      addEnt(g, body).flat = true; return body;
    },
    update(L, dt) {
      L.nextPaper -= dt;
      if (L.nextPaper <= 0) {
        L.nextPaper = rnd(1.6, 2.6);
        const p = box(0.42, 0.02, 0.6, -1.55, 0.25, -2.6 + rnd(-.2, .2), M(0xfdfcf7, { roughness: .9 }), 0.08, { velocity: vec(rnd(3, 5.5), 1, rnd(-1.5, 2.5)), angularVelocity: vec(0, rnd(-4, 4), 0) });
        L.papers.push(p);
        if (L.papers.length > 14) { const o = L.papers.shift(); world.removeBody(o.body); root.remove(o.mesh); const i = ents.indexOf(o); if (i >= 0) ents.splice(i, 1); }
        if (L.papers.length === 3) say('Das auf dem Papier ist übrigens der Hintern von Jürgen aus der IT. Er weiß es noch nicht.');
      }
      if (L.sinkT != null) { L.sinkT += dt; L.bauble.mesh.position.y = 0.3 - L.sinkT * L.sinkT * 6; }
    },
    check(L) { const p = L.player.position; return Math.hypot(p.x - L.bpos[0], p.z - L.bpos[1]) < 0.3 && p.y < 0.5; },
    onWin(L) { world.removeBody(L.bauble.body); L.bauble.body = null; L.sinkT = 0; L.player.velocity.set(0, 0, 0); sfx.pop(); },
  },
  {
    name: 'Mistelzweig', role: 'Du bist: der Mistelzweig.', goal: 'Schubs Karl aus der Buchhaltung und Sabine aus dem Vertrieb zusammen.',
    par: 4, W: 6, D: 9, lift: 0.12, speed: 11, banner: 'KÜSSEN ERLAUBT',
    intro: 'Karl und Sabine. Seit fünf Jahren Blickkontakt am Drucker, sonst nichts. Hilf der Natur ein bisschen nach. Mit Gewalt.',
    win: ['Na endlich. Die zwei verschwinden jetzt im Kopierraum. Wir gucken diskret weg. Du nicht, oder?', 'Treffer. Karl hat seit 2019 auf diesen Moment gewartet. Sabine seit 2018, sie sagt es nur nicht.'],
    build(L) {
      room(L, { floor: 'wood', banner: this.banner });
      const mk = (x, z, shirt, hair, o, ry) => {
        const g = mkPerson(shirt, hair, o);
        const b = new CANNON.Body({ mass: 1.4, position: vec(x, 0.75, z), linearDamping: 0.35, angularDamping: 0.5 });
        b.addShape(new CANNON.Cylinder(0.28, 0.24, 1.5, 12));
        b.quaternion.setFromEuler(0, ry, 0);
        addEnt(g, b); g.children.forEach(c => c.position.y -= 0.0); return b;
      };
      L.karl = mk(-1.9, -2.6, 0x1d8a5a, 0x5a3a20, { tie: true, glasses: true }, 0.5);
      L.sabine = mk(1.9, -3.1, 0xc8243a, 0xd9a040, { bun: true }, -0.5);
      desk(0, 0.4, 2.4, 0.9);
      mug(-0.6, 0.95, 0.4); mug(0.5, 0.95, 0.3);
      // Wasserspender
      const wc = new THREE.Group(); const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), M(0xe8eef2)); wc.add(base);
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 16), M(0x7fc4ff, { roughness: .05, transparent: true, opacity: .7 })); bot.position.y = 0.7; wc.add(bot);
      addEnt(wc, new CANNON.Body({ mass: 3, shape: new CANNON.Box(vec(0.225, 0.45, 0.225)), position: vec(-2.3, 0.45, 1.4) }));
      // Mistelzweig an der Decke als Ziel-Hinweis
      const mist = this.mkMist(0.22); deco(mist, 0, 2.2, -2.9);
      const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), M(0xc8243a)); deco(thread, 0, 2.8, -2.9);
      L.player = this.mkPlayer(0, 0.33, 3.3);
      placeStar(L, 2.5, 0.45, 0.4);
    },
    mkMist(r) {
      const g = new THREE.Group(), lm = M(0x3f8a3a, { roughness: .6 });
      for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 10, 8), lm); const a = i / 9 * Math.PI * 2; l.position.set(Math.cos(a) * r * .55, Math.sin(i * 1.7) * r * .4, Math.sin(a) * r * .55); l.scale.set(1, 0.55, 1.6); l.rotation.y = a; g.add(l); }
      const bm = M(0xffffff, { roughness: .2, emissive: 0xffffff, emissiveIntensity: .15 });
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 8, 6), bm); b.position.set(rnd(-.4, .4) * r, r * 0.5, rnd(-.4, .4) * r); g.add(b); }
      const bow = new THREE.Mesh(new THREE.TorusGeometry(r * 0.3, r * 0.1, 6, 12), M(0xc8243a)); bow.position.y = r * 0.8; g.add(bow);
      return g;
    },
    mkPlayer(x, y, z) {
      const body = new CANNON.Body({ mass: 1.6, shape: new CANNON.Sphere(0.33), position: vec(x, y, z), linearDamping: 0.25, angularDamping: 0.35 });
      addEnt(this.mkMist(0.33), body); return body;
    },
    update(L) {
      const d = Math.hypot(L.karl.position.x - L.sabine.position.x, L.karl.position.z - L.sabine.position.z);
      if (d < 1.8 && !L.close && L.active) { L.close = true; say('Uh, es knistert. Oder das ist Karls Hörgerät.'); }
    },
    check(L) { return Math.hypot(L.karl.position.x - L.sabine.position.x, L.karl.position.z - L.sabine.position.z) < 0.95; },
    onWin(L) {
      sfx.kiss(); setTimeout(sfx.kiss, 220);
      const m = new THREE.Vector3((L.karl.position.x + L.sabine.position.x) / 2, 1.8, (L.karl.position.z + L.sabine.position.z) / 2);
      hearts(m); label('Knutsch!', m);
    },
  },
  {
    name: 'Glühwein Nr. 7', role: 'Du bist: ein Spekulatius. Ein betrunkener.', goal: 'Rutsch in die Glühweinlache. Sie wandert. Der Raum schwankt. Du auch.',
    par: 4, W: 6, D: 9, lift: 0, speed: 7.5, cooldown: 0.4, banner: 'GLÜHWEIN-BAR',
    intro: 'Der Raum dreht sich nicht. Das bist du. Und die Lache läuft dir weg, wie deine letzte Beziehung.',
    win: ['Platsch. Der Spekulatius ist jetzt ein Glühwein-Spekulatius. Ekelhaft. Ich nehm zwei.', 'Drin. Und keiner hat gesehen, wie du zur Bar gekrochen bist. Doch. Alle.'],
    build(L) {
      room(L, { floor: 'wood', banner: this.banner });
      for (const [x, z] of [[-1.6, -0.6], [1.5, 0.9]]) {
        const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24), texMat(TEX.wood, 1, 1)); top.position.y = 0.52; g.add(top);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 10), M(0x2a2a2a, { metalness: .6, roughness: .3 })); g.add(leg);
        addEnt(g, new CANNON.Body({ mass: 0, shape: new CANNON.Cylinder(0.32, 0.32, 1.1, 12), position: vec(x, 0.55, z) }));
        mug(x - 0.15, 1.2, z + 0.1, 0.15); mug(x + 0.2, 1.2, z - 0.1, 0.15);
      }
      for (let i = 0; i < 7; i++) bottle(rnd(-2.4, 2.4), rnd(-3.8, 1.8));
      L.puddle = new THREE.Mesh(new THREE.CircleGeometry(0.85, 36), M(0x7a0c1e, { roughness: .05, metalness: .2, emissive: 0x3a0008, emissiveIntensity: .8 }));
      L.puddle.rotation.x = -Math.PI / 2; L.puddle.receiveShadow = true; root.add(L.puddle);
      L.puddleRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.03, 6, 40), GOLD()); L.puddleRing.rotation.x = Math.PI / 2; root.add(L.puddleRing);
      L.inPud = 0; L.nextBurp = 5;
      L.player = this.mkPlayer(0, 0.08, 3.3);
      placeStar(L, -2.45, 0.35, -3.9);
      L.sway = true;
    },
    mkPlayer(x, y, z) {
      const tex = canvasTex(128, 128, (g) => {
        g.fillStyle = '#c88a45'; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = '#8a5520'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(64, 20); g.lineTo(64, 110); g.moveTo(30, 50); g.lineTo(98, 90); g.moveTo(98, 50); g.lineTo(30, 90); g.stroke();
        g.strokeRect(40, 96, 48, 18);
      });
      const cm = M(0xc88a45, { roughness: .8 });
      const m = new THREE.Group(), ck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 32), [cm, new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), cm]);
      ck.position.y = -0.33; m.add(ck);
      const body = new CANNON.Body({ mass: 0.6, shape: new CANNON.Sphere(0.38), position: vec(x, 0.38, z), linearDamping: 0.4, angularDamping: 0.5 });
      addEnt(m, body).flat = true; return body;
    },
    update(L, dt, t) {
      const k = L.active ? 1 : 0.3;
      world.gravity.set(Math.sin(t * 0.8) * 3.2 * k, -9.82, Math.sin(t * 0.53 + 1) * 2.4 * k);
      const px = Math.sin(t * 0.5) * 1.7, pz = -2.1 + Math.sin(t * 0.37 + 0.6) * 1.6;
      L.puddle.position.set(px, 0.012, pz); L.puddleRing.position.set(px, 0.02, pz);
      L.puddle.scale.setScalar(1 + Math.sin(t * 2) * 0.04);
      L.nextBurp -= dt;
      if (L.nextBurp < 0 && L.active) { L.nextBurp = rnd(7, 12); sfx.burp(); if (Math.random() < .5) say(pick(['Pardon.', 'Das war nicht ich. Das war der Spekulatius.', 'Hicks. Wo war ich? Ach ja: Du bist schlecht.'])); }
    },
    check(L, dt) {
      const p = L.player.position, d = Math.hypot(p.x - L.puddle.position.x, p.z - L.puddle.position.z);
      L.inPud = d < 0.75 && p.y < 0.6 ? L.inPud + dt : 0;
      return L.inPud > 0.45;
    },
    onWin(L) { sfx.splash(); burst(tv(L.player.position), 30, [0x7a0c1e, 0xa01828], 2, 0.07, 4); },
  },
  {
    name: 'Der Chef', role: 'Du bist: der Weihnachtsmann. Sternhagelvoll.', goal: 'Ab durchs Fenster in den Schlitten. Kaputtmachen ausdrücklich erwünscht.',
    par: 3, W: 6, D: 8, lift: 0.62, speed: 12.5, banner: 'FROHES FEST, CHEF',
    intro: 'Mrs. Claus will ihn draußen haben. Durchs Fenster. Je mehr dabei kaputtgeht, desto besser fühlt sie sich.',
    build(L) {
      L.cz = -2.6; L.viewD = 13.6;
      room(L, { windowWall: true, banner: this.banner, wallZ: -4 });
      windowWall(L);
      L.props = [];
      const prop = (e, price) => { L.props.push({ b: e.body, p0: e.body.position.clone(), price }); return e; };
      const t = mkTree(2.4); t.children.forEach(c => c.position.y -= 1.25);
      prop(addEnt(t, new CANNON.Body({ mass: 4, shape: new CANNON.Cylinder(0.5, 0.7, 2.5, 10), position: vec(2.1, 1.25, -2.8), angularDamping: .2 })), 249);
      ordnerStack(-1.9, -2.2, 5, 0.2).forEach(e => prop(e, 12));
      ordnerStack(1.0, -0.2, 4, -0.4).forEach(e => prop(e, 12));
      desk(-1.6, 0.9, 2.2, 0.9);
      for (const x of [-2.2, -1.2]) {
        const mon = new THREE.Group(); const sc = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.05), M(0x1a1a22)); sc.position.y = 0.15; mon.add(sc);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), new THREE.MeshStandardMaterial({ map: textTex('EXCEL', '#1d6b3a', '#ffffff', 256, 160), emissive: 0xffffff, emissiveIntensity: .3, emissiveMap: null })); scr.position.set(0, 0.15, 0.03); mon.add(scr);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), M(0x333333)); st.position.y = -0.1; mon.add(st);
        prop(addEnt(mon, new CANNON.Body({ mass: 0.8, shape: new CANNON.Box(vec(0.31, 0.25, 0.08)), position: vec(x, 1.15, 0.8) })), 389);
      }
      for (let i = 0; i < 4; i++) prop(mug(-0.9 + i * 0.2 - 1, 0.98, 1.15), 4);
      chair(0.9, 1.9, 2.6); chair(-0.4, -1.2, 0.4);
      for (let i = 0; i < 4; i++) { const g = mkGift(0.4, [0x2c6fbb, 0x1d8a5a, 0xe85fa8, 0xf6c560][i]); prop(addEnt(g, new CANNON.Body({ mass: 0.3, shape: new CANNON.Box(vec(0.2, 0.2, 0.2)), position: vec(1.4 + (i % 2) * 0.45, 0.2 + Math.floor(i / 2) * 0.42, -2.0) })), 25); }
      // draußen: Schlitten
      sleigh(L, 0, -7.3);
      const sant = santa(0, 1.0, 2.7);
      L.player = sant.torso; L.ragParts = sant.parts;
      L.glassBroken = 0;
      placeStar(L, -2.3, 2.3, -3.4);
      setTimeout(() => sfx.hoho(), 600);
    },
    check(L) { const p = L.player.position; return p.x > -1.05 && p.x < 1.05 && p.z < -6.55 && p.z > -8.05 && p.y < 1.6; },
    damage(L) {
      let eur = 0, n = 0;
      for (const pr of L.props) { if (pr.b.position.distanceTo(pr.p0) > 0.35) { eur += pr.price; n++; } }
      eur += L.glassBroken * 480;
      return { eur, n: n + L.glassBroken };
    },
    winText(L) {
      const { eur } = this.damage(L), f = eur.toLocaleString('de-DE') + ' €';
      if (eur < 600) return `Nur ${f} Sachschaden? Da war mehr drin. Wie bei deiner Gehaltsverhandlung.`;
      if (eur < 2000) return `Sachschaden: ${f}. Mrs. Claus hat zum ersten Mal seit Jahren gelächelt.`;
      return `Sachschaden: ${f}. Mrs. Claus musste sich kurz hinsetzen. Vor Glück. Die Versicherung auch, aber anders.`;
    },
    onWin(L) { sfx.hoho(); burst(tv(L.player.position, 0.6), 70); },
  },
];

function windowWall(L) {
  const W = L.W, z = -4.125, wm = texMat(TEX.wall, 1.5, 2), fm = M(0xf3e3c3);
  const ox = 1.3, y0 = 0.55, y1 = 2.15;
  box(W / 2 - ox + 0.25, 3.2, 0.25, -(ox + (W / 2 - ox + 0.25) / 2), 1.6, z, wm);
  box(W / 2 - ox + 0.25, 3.2, 0.25, (ox + (W / 2 - ox + 0.25) / 2), 1.6, z, wm);
  box(ox * 2, y0, 0.25, 0, y0 / 2, z, wm);
  box(ox * 2, 3.2 - y1, 0.25, 0, y1 + (3.2 - y1) / 2, z, wm);
  for (const [w, h, x, y] of [[ox * 2 + .2, .1, 0, y0], [ox * 2 + .2, .1, 0, y1], [.1, y1 - y0, -ox, (y0 + y1) / 2], [.1, y1 - y0, ox, (y0 + y1) / 2]]) deco(new THREE.Mesh(new THREE.BoxGeometry(w, h, .34), fm), x, y, z);
  // Glasscheiben
  const gm = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: .05, metalness: .1, transparent: true, opacity: .32, envMapIntensity: 1.5 });
  const cols = 3, rows = 2, pw = ox * 2 / cols, ph = (y1 - y0) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const e = box(pw - 0.02, ph - 0.02, 0.04, -ox + pw * (i + .5), y0 + ph * (j + .5), z, gm, 0.25);
    e.mesh.castShadow = false;
    e.body.allowSleep = true; e.body.sleepSpeedLimit = 0.2; e.body.sleep();
    e.body.addEventListener('collide', ev => {
      if (e.broken) return;
      if (Math.abs(ev.contact.getImpactVelocityAlongNormal()) > 1.2) { e.broken = true; L.glassBroken++; sfx.glass(); burst(e.mesh.position.clone(), 18, [0xdff2ff, 0xffffff], 2.5, 0.06, 2); }
    });
  }
  // Außenbereich
  box(W + 3, 0.4, 5.6, 0, -0.2, -7.05, texMat(TEX.snow, 3, 2.8, { roughness: .95 }));
  for (const s of [-1, 1]) box(0.3, 8, 6, s * (W / 2 + 1.65), 4, -7.05, null);
  box(W + 3, 8, 0.3, 0, 4, -10, null);
  for (let i = 0; i < 6; i++) { const t = mkTree(rnd(1.6, 2.4)); t.scale.setScalar(rnd(.7, 1)); deco(t, (i % 2 ? 1 : -1) * rnd(2.4, 3.8), 0, -5 - i * 0.8); }
}
function sleigh(L, x, z) {
  const red = M(0xc8243a, { roughness: .35, metalness: .2 }), gold = GOLD();
  box(2.2, 0.3, 1.5, x, 0.35, z, red);
  box(2.2, 0.6, 0.12, x, 0.7, z + 0.75, red);
  box(2.2, 0.9, 0.12, x, 0.85, z - 0.75, red);
  for (const s of [-1, 1]) box(0.12, 0.6, 1.5, x + s * 1.1, 0.7, z, red);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 30, Math.PI), gold); r.rotation.y = Math.PI / 2; r.scale.y = 0.25; deco(r, x + s * 0.9, 0.18, z); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), new THREE.MeshStandardMaterial({ map: textTex('TAXI NACH HAUSE', '#c8243a', '#f6c560', 512, 110) })); deco(sign, x, 1.15, z - 0.82);
  // Rentiere
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), bm = M(0x7a4a28, { roughness: .8 });
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 6, 12), bm); b.rotation.x = Math.PI / 2; b.position.y = 0.75; g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bm); h.position.set(0, 1.1, -0.5); g.add(h);
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: s > 0 ? 2 : 0.1 })); n.position.set(0, 1.08, -0.67); g.add(n);
    for (const a of [-1, 1]) { const an = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.4, 6), M(0xe8d2a8)); an.position.set(a * 0.1, 1.35, -0.45); an.rotation.z = a * 0.5; g.add(an); }
    for (const [lx, lz] of [[-.12, -.3], [.12, -.3], [-.12, .3], [.12, .3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), bm); l.position.set(lx, 0.3, lz); g.add(l); }
    g.rotation.y = Math.PI + s * 0.15; deco(g, x + s * 0.7, 0, z - 1.9);
  }
}
function santa(x, y, z) {
  const parts = [], red = M(0xc8243a, { roughness: .7 }), white = M(0xfaf6ee, { roughness: .9 }), skin = M(0xf2c3a0, { roughness: .7 }), black = M(0x1a1414, { roughness: .5 });
  const mk = (shape, mass, px, py, pz, mesh) => {
    const b = new CANNON.Body({ mass, shape, position: vec(px, py, pz), linearDamping: 0.08, angularDamping: 0.25, collisionFilterGroup: G_RAG, collisionFilterMask: G_DEF });
    b.allowSleep = false; addEnt(mesh, b); parts.push(b); return b;
  };
  const tg = new THREE.Group();
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), red); belly.scale.set(0.85, 1.0, 0.72); tg.add(belly);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.1, 24), black); belt.scale.z = 0.86; belt.position.y = -0.08; tg.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.04), GOLD()); buckle.position.set(0, -0.08, 0.31); tg.add(buckle);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.05), white); trim.position.set(0, 0.02, 0.29); tg.add(trim);
  const torso = mk(new CANNON.Box(vec(0.32, 0.4, 0.25)), 4, x, y, z, tg);
  const hg = new THREE.Group();
  hg.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), skin));
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), white); beard.scale.set(1, 1.1, 0.8); beard.position.set(0, -0.12, 0.08); hg.add(beard);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M(0xff6a6a)); nose.position.set(0, 0.01, 0.2); hg.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), black); e.position.set(s * 0.07, 0.07, 0.17); e.scale.y = 0.4; hg.add(e); }
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 16), red); hat.position.set(0, 0.28, -0.04); hat.rotation.x = -0.4; hg.add(hat);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 8, 20), white); brim.rotation.x = Math.PI / 2; brim.position.y = 0.12; hg.add(brim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), white); pom.position.set(0, 0.45, -0.2); hg.add(pom);
  const head = mk(new CANNON.Sphere(0.22), 1, x, y + 0.64, z, hg);
  const limb = (w, h, col, end) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, w), col)); const c = new THREE.Mesh(new THREE.SphereGeometry(w * 0.7, 10, 8), end); c.position.y = -h / 2; g.add(c); return g; };
  const armL = mk(new CANNON.Box(vec(0.09, 0.27, 0.09)), 0.5, x - 0.45, y + 0.05, z, limb(0.18, 0.54, red, black));
  const armR = mk(new CANNON.Box(vec(0.09, 0.27, 0.09)), 0.5, x + 0.45, y + 0.05, z, limb(0.18, 0.54, red, black));
  const legL = mk(new CANNON.Box(vec(0.11, 0.3, 0.11)), 0.7, x - 0.16, y - 0.72, z, limb(0.22, 0.6, red, black));
  const legR = mk(new CANNON.Box(vec(0.11, 0.3, 0.11)), 0.7, x + 0.16, y - 0.72, z, limb(0.22, 0.6, red, black));
  const P = (a, pa, b, pb) => world.addConstraint(new CANNON.PointToPointConstraint(a, vec(...pa), b, vec(...pb)));
  P(torso, [0, 0.4, 0], head, [0, -0.24, 0]);
  P(torso, [-0.36, 0.32, 0], armL, [0, 0.27, 0]); P(torso, [0.36, 0.32, 0], armR, [0, 0.27, 0]);
  P(torso, [-0.16, -0.42, 0], legL, [0, 0.3, 0]); P(torso, [0.16, -0.42, 0], legR, [0, 0.3, 0]);
  return { torso, parts };
}

/* ---------------- Level-Steuerung ---------------- */
let L = null, mode = 'menu';
function clearLevel() {
  [...world.constraints].forEach(c => world.removeConstraint(c));
  [...world.bodies].forEach(b => world.removeBody(b));
  root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } });
  scene.remove(root); root = new THREE.Group(); scene.add(root);
  ents.length = 0; lightsArr.length = 0;
  labels.forEach(l => l.el.remove()); labels.length = 0;
  world.gravity.set(0, -9.82, 0); world.allowSleep = false;
}
function buildLevel(i) {
  clearLevel();
  const def = LEVELS[i];
  L = { def, idx: i, W: def.W, D: def.D, lift: def.lift, speed: def.speed, t: 0, shots: 0, active: false, starGot: false, cool: 0, idle: 0, cx: 0, cz: 0 };
  world.allowSleep = i === 5;
  def.build.call(def, L);
  const pb = L.ragParts || [L.player];
  L.spawn = pb.map(b => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
  // Licht an Levelgröße anpassen
  const cz = L.cz, span = Math.max(L.W, L.viewD || L.D);
  sun.position.set(4, 12, cz + 6); sun.target.position.set(0, 0, cz);
  const sc = sun.shadow.camera; sc.left = -span * 0.75; sc.right = span * 0.75; sc.top = span * 0.75; sc.bottom = -span * 0.75; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
  warm.position.set(-L.W / 2 + 0.6, 2.6, cz - 1);
  fitCamera();
}
function respawn() {
  for (const s of L.spawn) { s.b.position.copy(s.p); s.b.quaternion.copy(s.q); s.b.velocity.setZero(); s.b.angularVelocity.setZero(); s.b.wakeUp?.(); }
}
let camBase = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
function fitCamera() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 50 : 42; camera.updateProjectionMatrix();
  if (!L) return;
  // freier Bereich zwischen HUD oben und Knöpfen unten
  const top = mode === 'play' ? 64 : 0, bot = mode === 'play' ? 78 : 0, he = h - top - bot;
  camera.setViewOffset(w, h, 0, (bot - top) / 2, w, h);
  const v0 = THREE.MathUtils.degToRad(camera.fov), v = 2 * Math.atan(Math.tan(v0 / 2) * he / h), hf = 2 * Math.atan(Math.tan(v0 / 2) * camera.aspect), el = 0.92;
  const W = L.W, D = L.viewD || L.D;
  const dw = (W / 2 + 0.55) / Math.tan(hf / 2);
  const dd = ((D / 2 + 0.4) * Math.sin(el) + 1.6) / Math.tan(v / 2);
  const dist = Math.max(dw, dd) * 1.08;
  camBase.tgt.set(0, 0, L.cz + 0.35);
  camBase.pos.set(0, Math.sin(el) * dist, L.cz + 0.35 + Math.cos(el) * dist);
}
addEventListener('resize', fitCamera);

/* ---------------- Eingabe ---------------- */
let drag = null;
const aim = new THREE.Group(); scene.add(aim); aim.visible = false;
const aimDots = [];
for (let i = 0; i < 16; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.055 - i * 0.002, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4e0, transparent: true, opacity: 1 - i / 18 })); aim.add(d); aimDots.push(d); }
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.66, 40), new THREE.MeshBasicMaterial({ color: 0xf6c560, transparent: true, opacity: .8, side: THREE.DoubleSide })); aimRing.rotation.x = -Math.PI / 2; aim.add(aimRing);
function dragShot() {
  if (!drag) return null;
  const dx = drag.x - drag.x0, dy = drag.y - drag.y0, len = Math.hypot(dx, dy);
  if (len < 14) return null;
  const p = Math.min(1, len / (Math.min(innerWidth, innerHeight) * 0.38));
  return { x: -dx / len, z: -dy / len, p };
}
canvas.addEventListener('pointerdown', e => {
  audioInit();
  if (mode !== 'play' || !L || !L.active) return;
  drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  $('#narr').classList.remove('on');
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  $('#help').classList.remove('on');
});
canvas.addEventListener('pointermove', e => { if (drag) { drag.x = e.clientX; drag.y = e.clientY; } });
const endDrag = (e, cancel) => {
  if (!drag) return;
  const s = dragShot(); drag = null; aim.visible = false;
  if (cancel || !s || !L.active) return;
  if (L.cool > 0) return;
  shoot(s);
};
canvas.addEventListener('pointerup', e => endDrag(e, false));
canvas.addEventListener('pointercancel', e => endDrag(e, true));

function shoot(s) {
  const sp = s.p * L.speed, v = vec(s.x * sp, sp * L.lift, s.z * sp);
  for (const b of (L.ragParts || [L.player])) { b.wakeUp(); b.velocity.copy(v); }
  if (L.def.spin) L.player.angularVelocity.set(rnd(-1, 1) * L.def.spin, rnd(-1, 1) * L.def.spin, rnd(-1, 1) * L.def.spin);
  if (L.ragParts) L.player.angularVelocity.set(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3));
  L.shots++; L.cool = L.def.cooldown ?? 0.6; L.idle = 0;
  $('#shotN').textContent = L.shots;
  sfx.shoot(s.p);
  if (L.idx === 5 && L.shots === 1) setTimeout(() => L && L.active && say('Hui! Für den Weihnachtsmann ist das übrigens nicht der erste Abgang durchs Fenster.'), 1400);
  if (TAUNT[L.shots]) setTimeout(() => L && L.active && say(TAUNT[L.shots]), 900);
}
function updateAim() {
  const s = dragShot();
  if (!s || !L || !L.active) { aim.visible = false; return; }
  aim.visible = true;
  const p = L.player.position, sp = s.p * L.speed, v = new THREE.Vector3(s.x * sp, sp * L.lift, s.z * sp), g = world.gravity;
  aimRing.position.set(p.x, Math.max(0.03, p.y - (L.ragParts ? 0.9 : 0.25)), p.z);
  aimRing.material.color.setHSL(0.13 - s.p * 0.13, 0.9, 0.6);
  const flat = L.lift === 0;
  aimDots.forEach((d, i) => {
    const t = (i + 1) * (flat ? 0.04 : 0.055) * (0.6 + s.p * 0.6);
    d.position.set(p.x + v.x * t, Math.max(0.06, p.y + v.y * t + (flat ? 0 : 0.5 * g.y * t * t)), p.z + v.z * t);
  });
}

/* ---------------- Spielfluss ---------------- */
function winLevel() {
  L.active = false;
  sfx.win();
  L.def.onWin?.call(L.def, L);
  burst(tv(L.player.position, 0.5), 50);
  const idx = L.idx, shots = L.shots, def = L.def;
  const best = save.best[idx]; if (!best || shots < best) save.best[idx] = shots;
  if (L.starGot) save.stars[idx] = true;
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, idx + 2));
  persist();
  const quote = def.winText ? def.winText(L) : (shots === 1 && Math.random() < 0.4 ? 'Beim ersten Mal rein. Das sagt man dir sicher nicht oft.' : pick(def.win));
  say(quote, 2600);
  setTimeout(() => {
    if (!L || L.idx !== idx) return;
    const diff = shots - def.par;
    $('#wTitle').textContent = shots === 1 ? 'Ho-Ho-Hole-in-One!' : diff < 0 ? 'Bescherung! Unter Par.' : diff === 0 ? 'Solide wie Omas Stollen.' : diff <= 2 ? 'Na ja. Ist ja Weihnachten.' : 'Peinlich. Aber drin.';
    $('#wK').textContent = `Loch ${idx + 1} geschafft`;
    const st = [`<div><b>${shots}</b><small>Schläge</small></div>`, `<div><b>${def.par}</b><small>Par</small></div>`, `<div><b>${L.starGot ? '★' : '–'}</b><small>Stern</small></div>`];
    if (def.damage) st.push(`<div><b>${def.damage(L).eur.toLocaleString('de-DE')} €</b><small>Sachschaden</small></div>`);
    $('#wStats').innerHTML = st.join('');
    $('#wQuote').textContent = quote;
    $('#wNext').textContent = idx === LEVELS.length - 1 ? 'Zum Finale' : 'Nächstes Loch';
    show('win');
  }, 2200);
}
function show(id) {
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  const playing = id === null;
  $('#hud').classList.toggle('on', playing); $('#ctrl').classList.toggle('on', playing);
  if (!playing) { $('#narr').classList.remove('on'); $('#help').classList.remove('on'); }
}
function openLevel(i) {
  mode = 'card'; buildLevel(i);
  const d = LEVELS[i];
  $('#lcNum').textContent = `Loch ${i + 1} von ${LEVELS.length}`; $('#lcName').textContent = d.name; $('#lcRole').textContent = d.role; $('#lcGoal').textContent = d.goal; $('#lcPar').textContent = d.par;
  show('lcard');
}
function beginPlay() {
  mode = 'play'; show(null); fitCamera();
  L.active = true; L.t = 0;
  $('#lvname').innerHTML = ''; const n = document.createElement('span'); n.textContent = L.def.name; const sm = document.createElement('small'); sm.textContent = `Loch ${L.idx + 1} · Par ${L.def.par}`; $('#lvname').append(n, sm);
  $('#shotN').textContent = 0; $('#hudStar').classList.remove('got');
  say(L.def.intro, 7000);
  if (L.idx === 0) $('#help').classList.add('on');
}
function menuScene() { mode = 'menu'; buildLevel(5); fitCamera(); }

/* ---------------- Story ---------------- */
const STORY = [
  'Nordpol, 23. Dezember, 23:47 Uhr. Die Betriebsweihnachtsfeier der Weihnachtsmann GmbH ist seit drei Stunden außer Kontrolle.',
  'Der Chef hat elf Glühwein intus. Rudolph knutscht mit dem Kopierer. Irgendwer hat „Last Christmas“ auf Dauerschleife gestellt, und keiner findet die Anlage.',
  'Dann will der Weihnachtsmann Mrs. Claus auf dem Schreibtisch zeigen, „wo der Hammer hängt“. Sie zeigt ihm dafür das Fenster. Mit Anlauf.',
  'Beim Abflug platzt sein Sack. Ja, DER Sack. Alles liegt im Büro verstreut. Und du räumst das jetzt auf, ein Loch nach dem anderen. Ich bin übrigens dein Erzähler, und ich werde dich die ganze Zeit bewerten.',
];
let storyI = 0, storyNext = null;
function story(after) { storyI = 0; storyNext = after; renderStory(); show('story'); mode = 'menu'; }
function renderStory() { $('#sNum').textContent = `${storyI + 1}/${STORY.length}`; $('#sText').textContent = STORY[storyI]; $('#sNext').textContent = storyI === STORY.length - 1 ? 'Na dann los' : 'Weiter'; if (storyI === 2) sfx.hoho(); }
function storyDone() { save.seenIntro = true; persist(); (storyNext || (() => openLevel(0)))(); }
$('#sNext').onclick = () => { audioInit(); if (++storyI >= STORY.length) storyDone(); else renderStory(); };
$('#sSkip').onclick = () => storyDone();

/* ---------------- Menüs ---------------- */
const STAR_SVG = '<svg class="star st" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z"/></svg>';
function renderSelect() {
  $('#grid').innerHTML = LEVELS.map((d, i) => {
    const lock = i + 1 > save.unlocked, best = save.best[i];
    return `<button class="lv${lock ? ' lock' : ''}" data-i="${i}" ${lock ? 'aria-disabled="true"' : ''}>${STAR_SVG.replace('star st', 'star st' + (save.stars[i] ? ' got' : ''))}<b>${i + 1}</b><span>${d.name}</span><small>${lock ? 'Noch gesperrt' : best ? `Bestwert ${best} · Par ${d.par}` : `Par ${d.par}`}</small></button>`;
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
    const total = Object.values(save.best).reduce((a, b) => a + b, 0), stars = Object.keys(save.stars).length;
    $('#fStats').innerHTML = `<div><b>${total}</b><small>Schläge gesamt</small></div><div><b>${stars}/6</b><small>Sterne</small></div>`;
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
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000); last = now; T += dt;
  if (L) {
    L.t += dt; L.cool -= dt;
    L.def.update?.call(L.def, L, dt, L.t);
    world.step(1 / 60, dt, 4);
    for (const e of ents) if (e.body && e.mesh && e.body.mass > 0) { e.mesh.position.copy(e.body.position); if (!e.flat) e.mesh.quaternion.copy(e.body.quaternion); }
    if (L.flag) L.flag.rotation.y = Math.sin(T * 3) * 0.25;
    if (L.star && !L.starGot) {
      L.star.rotation.y += dt * 2; L.star.position.y = L.starPos.y + Math.sin(T * 2.5) * 0.08;
      const near = (L.ragParts || [L.player]).some(b => tmpV.set(b.position.x, b.position.y, b.position.z).distanceTo(L.starPos) < 0.7);
      if (near && L.active) { L.starGot = true; root.remove(L.star); sfx.star(); burst(L.starPos.clone(), 30, [0xffd76a, 0xffffff], 2, 0.07, 3); say('Ein Stern! Bild dir nichts drauf ein.', 3000); $('#hudStar').classList.add('got'); }
    }
    if (L.active && mode === 'play') {
      if (L.def.check.call(L.def, L, dt)) winLevel();
      else {
        const p = L.player.position;
        if (p.y < -3 || Math.abs(p.x) > L.W / 2 + 3 || p.z > L.D / 2 + 3 || p.z < -(L.viewD || L.D) - 2) {
          respawn(); L.shots++; $('#shotN').textContent = L.shots; sfx.fail(); say(pick(OOB), 3500);
        }
        if (!drag) { L.idle += dt; if (L.idle > 16) { L.idle = -10; say(pick(NAG), 4000); } }
      }
    }
  }
  lightsArr.forEach((m, i) => { m.material.emissiveIntensity = 1.2 + Math.sin(T * 3 + i * 1.3) * 1.0; });
  updateSnow(dt, T); updateParts(dt); updateLabels(dt); updateAim();
  // Kamera
  if (mode === 'menu' || mode === 'card') {
    orbit += dt * 0.12;
    const r = camBase.pos.distanceTo(camBase.tgt) * 0.8;
    camPos.set(Math.sin(orbit) * r * 0.45, camBase.pos.y * 0.75, camBase.tgt.z + Math.cos(orbit) * r * 0.7);
    camTgt.copy(camBase.tgt);
  } else { camPos.copy(camBase.pos); camTgt.copy(camBase.tgt); }
  camera.position.lerp(camPos, mode === 'play' ? Math.min(1, dt * 4) : 1);
  camera.lookAt(camTgt);
  if (L && L.sway) camera.rotateZ(Math.sin(T * 0.7) * 0.05);
  renderer.render(scene, camera);
}

/* ---------------- Start ---------------- */
fitCamera();
menuScene();
requestAnimationFrame(frame);
const bp = $('#bPlay'); bp.disabled = false; bp.textContent = save.seenIntro ? 'Weiterspielen' : 'Spielen';
$('#loading').remove();
window.__game = { get L() { return L; }, world, openLevel, beginPlay, shoot, save };
