import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

/* ============================================================
   Mini habitación 3D (isométrica) — Three.js
   Cuarto gris, setup gamer, refri, cama, proyector, alfombra
   de bola 8 y una personita con vida propia.
   ============================================================ */

const Q = new URLSearchParams(location.search);
const SPEED = parseFloat(Q.get('speed')) || 1;
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const maxPR = Math.min(devicePixelRatio || 1, isMobile ? 2 : 2);
let pixelRatio = Math.min(maxPR, isMobile ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0e13);
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);

/* ---------- medidas (unidad ≈ metro de una persona de 1.2 m) ---------- */
const X0 = -1.6, X1 = 1.6, Z0 = -1.5, Z1 = 1.5, H = 1.75;
const DESK = 0.5, SEAT = 0.29, BEDH = 0.3, LEG = 0.55;
const CY = 0x35e0ff, VI = 0x8b5cf6, BL = 0x4f7cff;

/* ---------- utilidades ---------- */
const mc = new Map();
function M(color, rough = 0.7, metal = 0, extra = {}) {
  const key = [color, rough, metal, ...Object.entries(extra).map(([k, v]) => k + ':' + (v && v.uuid ? v.uuid : v))].join('|');
  let m = mc.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); mc.set(key, m); }
  return m;
}
const emi = (color, k = 1) => { const key = 'e' + color + k; let m = mc.get(key); if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false }); mc.set(key, m); } return m; };
const glowM = (color, op) => { const key = 'g' + color + op; let m = mc.get(key); if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); m.userData.mergeOK = true; mc.set(key, m); } return m; };
function ctex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const sh = (o, c = true, r = true) => { const basic = o.material && o.material.isMeshBasicMaterial; o.castShadow = c && !basic; o.receiveShadow = r && !basic; return o; };
function box(w, h, d, m, x = 0, y = 0, z = 0, p = scene, cast = true) { const o = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), cast); o.position.set(x, y, z); p.add(o); return o; }
function rbox(w, h, d, r, m, x = 0, y = 0, z = 0, p = scene) {
  const o = sh(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), m));
  o.position.set(x, y, z); p.add(o); return o;
}
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, seg = 20) { const o = sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m)); o.position.set(x, y, z); p.add(o); return o; }
function sph(r, m, x, y, z, p = scene, sx = 1, sy = 1, sz = 1, seg = 16) { const o = sh(new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * 0.75), m)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); p.add(o); return o; }
function caps(r, len, m, x, y, z, p) { const o = sh(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m)); o.position.set(x, y, z); p.add(o); return o; }
function rod(a, b, r, m, p = scene, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), m));
  o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(o); return o;
}
const grp = (x = 0, y = 0, z = 0, p = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

/* degradados reutilizables para brillos y sombras falsas */
function gradTex(radial) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = radial ? g.createRadialGradient(64, 64, 0, 64, 64, 64) : g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(radial ? 0.45 : 0.3, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TLIN = gradTex(false), TRAD = gradTex(true);
function wash(w, h, color, op, tex, add = true) {
  const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, toneMapped: false });
  m.userData.mergeOK = true; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
function floorGlow(w, d, x, z, color, op) { const o = wash(w, d, color, op, TRAD); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.004, z); scene.add(o); return o; }
function blob(w, d, x, z, op = 0.5) { const o = wash(w, d, 0x000000, op, TRAD, false); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.003, z); scene.add(o); return o; }
function ledBar(w, h, d, x, y, z, color, p = scene) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), emi(color, 1.6)); o.position.set(x, y, z); p.add(o); return o; }

/* ---------- texturas ---------- */
const floorTex = ctex(512, 512, (g, w, h) => {
  g.fillStyle = '#5a5d66'; g.fillRect(0, 0, w, h);
  const n = 6, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = 92 + ((i * 7 + j * 13) % 5) * 4; g.fillStyle = `rgb(${v},${v + 2},${v + 8})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
  }
  for (let i = 0; i < 2200; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
});
const wallTex = (base) => ctex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},.045)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}, [3, 2]);
const fabricBump = ctex(128, 128, (g, w, h) => { for (let i = 0; i < 3000; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [6, 6]);
fabricBump.colorSpace = THREE.NoColorSpace;

/* ============================================================
   HABITACIÓN
   ============================================================ */
const matFloor = M(0xffffff, 0.34, 0.1, { map: floorTex, envMapIntensity: 0.55 });
const matWallL = M(0xffffff, 0.9, 0, { map: wallTex('#8d919b') });
const matWallR = M(0xffffff, 0.9, 0, { map: wallTex('#757985') });
const matBase = M(0x3d4048, 0.45, 0.2);
const matSlab = M(0x7a7e88, 0.7);
const WT = 0.12;

// base tipo maqueta
rbox(X1 - X0 + 2 * WT + 0.12, 0.16, Z1 - Z0 + WT + 0.12, 0.04, matSlab, 0, -0.08, (Z0 - WT + Z1 + 0.06) / 2);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), matFloor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.001, 0); floor.receiveShadow = true; scene.add(floor);
// paredes
box(X1 - X0 + 2 * WT, H, WT, matWallR, 0, H / 2, Z0 - WT / 2);
box(WT, H, Z1 - Z0, matWallL, X0 - WT / 2, H / 2, (Z0 + Z1) / 2);
box(WT, H, Z1 - Z0, matWallL, X1 + WT / 2, H / 2, (Z0 + Z1) / 2);
// remates superiores más claros
box(X1 - X0 + 2 * WT, 0.03, WT + 0.02, M(0x8a8e98, 0.6), 0, H + 0.005, Z0 - WT / 2, scene, false);
box(WT + 0.02, 0.03, Z1 - Z0, M(0x8a8e98, 0.6), X1 + WT / 2, H + 0.005, (Z0 + Z1) / 2, scene, false);
box(WT + 0.02, 0.03, Z1 - Z0, M(0x8a8e98, 0.6), X0 - WT / 2, H + 0.005, (Z0 + Z1) / 2, scene, false);
// rodapiés
box(X1 - X0, 0.09, 0.02, matBase, 0, 0.045, Z0 + 0.01, scene, false);
box(0.02, 0.09, Z1 - Z0, matBase, X0 + 0.01, 0.045, 0, scene, false);
box(0.02, 0.09, Z1 - Z0, matBase, X1 - 0.01, 0.045, 0, scene, false);
{ const lip = M(0x5a5e68, 0.4, 0.2);
  box(X1 - X0, 0.008, 0.026, lip, 0, 0.094, Z0 + 0.013, scene, false);
  box(0.026, 0.008, Z1 - Z0, lip, X0 + 0.013, 0.094, 0, scene, false);
  box(0.026, 0.008, Z1 - Z0, lip, X1 - 0.013, 0.094, 0, scene, false);
  // remates redondeados en las esquinas interiores
  for (const x of [X0, X1]) cyl(0.022, 0.022, H, M(0x6f737d, 0.55), x + Math.sign(-x) * 0.004, H / 2, Z0 + 0.004, scene, 12).castShadow = false;
  // remate frontal de las paredes
  for (const x of [X0 - WT / 2, X1 + WT / 2]) box(WT + 0.02, H + 0.02, 0.02, M(0x9a9ea8, 0.55), x, H / 2, Z1 + 0.01, scene, false).receiveShadow = false;
}

// tiras LED (cerca del techo, esquina, detrás del escritorio, bajo cama)
ledBar(X1 - X0 - 0.02, 0.014, 0.014, 0, H - 0.07, Z0 + 0.012, VI);
ledBar(0.014, 0.014, Z1 - Z0 - 0.02, X0 + 0.012, H - 0.07, 0, CY);
ledBar(0.014, H - 0.2, 0.014, X0 + 0.012, H / 2 - 0.02, Z0 + 0.012, BL);
ledBar(0.014, 0.014, Z1 - Z0 - 0.02, X1 - 0.012, H - 0.07, 0, BL);
ledBar(0.014, H - 0.2, 0.014, X1 - 0.012, H / 2 - 0.02, Z0 + 0.012, VI);
let w1 = wash(X1 - X0, 0.7, VI, 0.38, TLIN); w1.position.set(0, H - 0.35, Z0 + 0.004); scene.add(w1);
let w2 = wash(Z1 - Z0, 0.7, CY, 0.3, TLIN); w2.rotation.y = Math.PI / 2; w2.position.set(X0 + 0.004, H - 0.35, 0); scene.add(w2);
{ const w4 = wash(Z1 - Z0, 0.7, BL, 0.3, TLIN); w4.rotation.y = -Math.PI / 2; w4.position.set(X1 - 0.004, H - 0.35, 0); scene.add(w4); }
// brillo en el techo-borde (halo fino)
let w3 = wash(X1 - X0, 0.18, VI, 0.4, TLIN); w3.position.set(0, H - 0.09, Z0 + 0.006); scene.add(w3);
// sombras de contacto en los rincones (oclusión ambiental falsa)
function wallAO(len, h, op, onL, onR) {
  const m = new THREE.MeshBasicMaterial({ map: TLIN, color: 0x000000, transparent: true, opacity: op, depthWrite: false, toneMapped: false }); m.userData.mergeOK = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(len, h), m); o.rotation.z = Math.PI;
  if (onR) { o.rotation.order = 'YXZ'; o.rotation.y = -Math.PI / 2; o.position.set(X1 - 0.005, h / 2, 0); } else if (onL) { o.rotation.order = 'YXZ'; o.rotation.y = Math.PI / 2; o.position.set(X0 + 0.005, h / 2, 0); } else o.position.set(0, h / 2, Z0 + 0.005);
  scene.add(o);
}
wallAO(Z1 - Z0, 0.5, 0.55, true); wallAO(Z1 - Z0, 0.5, 0.55, false, true); wallAO(X1 - X0, 0.5, 0.55, false);
{ // esquina vertical
  const m = new THREE.MeshBasicMaterial({ map: TLIN, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }); m.userData.mergeOK = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.5, H), m); o.rotation.z = Math.PI / 2; o.position.set(X0 + 0.25, H / 2, Z0 + 0.006); scene.add(o);
}

/* ---------- techo ---------- */
{
  const ceil = box(X1 - X0 + 2 * WT, 0.06, Z1 - Z0 + WT, M(0x2a2c33, 0.85, 0, { map: wallTex('#555863') }), 0, H + 0.03, (Z0 - WT + Z1) / 2, scene, false);
  ceil.receiveShadow = true;
  box(X1 - X0 + 2 * WT, 0.03, 0.03, M(0x8a8e98, 0.6), 0, H + 0.045, Z1 - 0.015, scene, false);           // canto frontal claro
  // luces empotradas
  for (const [x, z] of [[-0.95, -0.4], [0.0, 0.1], [0.95, -0.4]]) {
    cyl(0.07, 0.07, 0.012, M(0x15161a, 0.4, 0.6), x, H - 0.004, z, scene, 20).castShadow = false;
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), emi(0xe6ecff, 1.5)); d.rotation.x = Math.PI / 2; d.position.set(x, H - 0.011, z); scene.add(d);
    const h = wash(0.32, 0.32, 0xc9d4ff, 0.35, TRAD); h.rotation.x = Math.PI / 2; h.position.set(x, H - 0.012, z); scene.add(h);
    floorGlow(0.9, 0.9, x, z, 0x9fb0ff, 0.12);
  }
  // vigas / estructura del techo
  for (const x of [-0.5, 0.5]) { box(0.08, 0.05, Z1 - Z0, M(0x30323a, 0.7), x, H - 0.025, 0, scene, false); box(0.006, 0.006, Z1 - Z0 - 0.1, emi(x < 0 ? VI : CY, 1.3), x + (x < 0 ? 0.044 : -0.044), H - 0.04, 0); }
  box(X1 - X0, 0.04, 0.06, M(0x30323a, 0.7), 0, H - 0.02, Z1 - 0.03, scene, false);
  for (const [x, z] of [[-1.05, 0.9], [1.05, 0.9]]) {
    cyl(0.045, 0.045, 0.01, M(0x15161a, 0.4, 0.6), x, H - 0.004, z, scene, 16).castShadow = false;
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.032, 16), emi(0xffd9a8, 1.4)); d.rotation.x = Math.PI / 2; d.position.set(x, H - 0.01, z); scene.add(d);
    floorGlow(0.6, 0.6, x, z, 0xffb070, 0.1);
  }
  // LED violeta / cian en los bordes interiores del techo
  ledBar(X1 - X0 - 0.1, 0.012, 0.012, 0, H - 0.012, Z0 + 0.06, CY);
  ledBar(0.012, 0.012, Z1 - Z0 - 0.15, X0 + 0.06, H - 0.012, 0.05, VI);
  ledBar(0.012, 0.012, Z1 - Z0 - 0.15, X1 - 0.06, H - 0.012, 0.05, CY);
  for (const [w, d, x, z, c] of [[X1 - X0, 0.5, 0, Z0 + 0.25, CY], [0.5, Z1 - Z0, X0 + 0.25, 0, VI], [0.5, Z1 - Z0, X1 - 0.25, 0, CY]]) {
    const g = wash(w, d, c, 0.22, TRAD); g.rotation.x = Math.PI / 2; g.position.set(x, H - 0.013, z); scene.add(g);
  }
}

/* ---------- paneles acústicos hexagonales detrás del setup ---------- */
{
  const r = 0.075, dx = r * Math.sqrt(3), dy = r * 1.5;
  const mats = [M(0x17181d, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.4 }), M(0x34363e, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.4 }), M(0x24262d, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.4 })];
  const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [4, 1], [5, 1], [2, 3]];
  cells.forEach(([c, rw], i) => {
    const x = -1.45 + c * dx + (rw % 2) * dx / 2, y = 1.02 + rw * dy, d = 0.025 + (i % 3) * 0.008;
    const hx = cyl(r * 0.96, r * 0.96, 0.01, M(0x0d0e11, 0.9), x, y, Z0 + 0.005, scene, 6); hx.rotation.x = Math.PI / 2;
    const face = cyl(r * 0.88, r * 0.92, d, mats[(i * 7) % 3], x, y, Z0 + d / 2 + 0.006, scene, 6); face.rotation.x = Math.PI / 2;
    if (i === 4 || i === 11) { const e = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.004, 4, 6), emi(i === 4 ? VI : CY, 1.6)); e.position.set(x, y, Z0 + d + 0.008); e.rotation.z = Math.PI / 2; scene.add(e); }
  });
  const g = wash(1.2, 0.8, VI, 0.16, TRAD); g.position.set(-1.0, 1.2, Z0 + 0.003); scene.add(g);
}
/* ---------- líneas LED integradas y relieves en la pared del fondo ---------- */
{
  for (const [x, c] of [[0.36, CY], [0.42, VI]]) {
    box(0.02, H - 0.35, 0.008, M(0x1a1b20, 0.6), x, (H - 0.35) / 2 + 0.12, Z0 + 0.004, scene, false);
    box(0.006, H - 0.38, 0.006, emi(c, 1.7), x, (H - 0.35) / 2 + 0.12, Z0 + 0.01);
    const w = wash(0.22, H - 0.4, c, 0.18, TRAD); w.position.set(x, (H - 0.35) / 2 + 0.12, Z0 + 0.003); scene.add(w);
  }
  // relieves geométricos discretos (marco rehundido detrás de la proyección)
  const rm = M(0x7f838d, 0.75);
  const fx0 = 0.58, fx1 = 1.56, fy0 = 0.7, fy1 = 1.36;
  box(fx1 - fx0, 0.016, 0.014, rm, (fx0 + fx1) / 2, fy0, Z0 + 0.007, scene, false); box(fx1 - fx0, 0.016, 0.014, rm, (fx0 + fx1) / 2, fy1, Z0 + 0.007, scene, false);
  box(0.016, fy1 - fy0, 0.014, rm, fx0, (fy0 + fy1) / 2, Z0 + 0.007, scene, false); box(0.016, fy1 - fy0, 0.014, rm, fx1, (fy0 + fy1) / 2, Z0 + 0.007, scene, false);
  // franja horizontal en relieve a lo largo de la pared
  box(X1 - X0 - 0.04, 0.012, 0.012, rm, 0, 0.62, Z0 + 0.006, scene, false);
}
/* ---------- repisa flotante en la pared del fondo ---------- */
const SHY = 0.96;
{
  const cx = -0.13, w = 0.46;
  rbox(w, 0.025, 0.14, 0.006, M(0x1c1d22, 0.4, 0.3), cx, SHY, Z0 + 0.07);
  box(w - 0.04, 0.005, 0.005, emi(CY, 1.5), cx, SHY - 0.015, Z0 + 0.12, scene, false);
  const g = wash(0.6, 0.45, CY, 0.25, TLIN); g.position.set(cx, SHY - 0.23, Z0 + 0.004); scene.add(g);
  // consola retro mini
  rbox(0.12, 0.035, 0.09, 0.008, M(0xdfe1e7, 0.45), cx + 0.1, SHY + 0.03, Z0 + 0.07);
  box(0.06, 0.004, 0.004, emi(VI, 1.6), cx + 0.1, SHY + 0.03, Z0 + 0.116, scene, false);
  box(0.02, 0.008, 0.004, M(0x2a2c33, 0.5), cx + 0.07, SHY + 0.03, Z0 + 0.116, scene, false);
}
/* ---------- paneles de listones en la pared izquierda ---------- */
{
  const z0 = 0.05, z1 = 0.95, hh = 1.1;
  box(0.012, hh, z1 - z0, M(0x1c1d22, 0.8), X0 + 0.006, hh / 2 + 0.1, (z0 + z1) / 2, scene, false);
  for (let z = z0 + 0.03; z < z1 - 0.01; z += 0.065) box(0.022, hh - 0.04, 0.035, M(0x4a4d56, 0.55, 0.05), X0 + 0.02, hh / 2 + 0.1, z, scene, false);
  ledBar(0.01, 0.01, z1 - z0, X0 + 0.035, hh + 0.12, (z0 + z1) / 2, CY);
  const g = wash(z1 - z0, 0.5, CY, 0.3, TLIN); g.rotation.y = Math.PI / 2; g.position.set(X0 + 0.005, hh + 0.12 + 0.24, (z0 + z1) / 2); g.rotation.z = Math.PI; scene.add(g);
}

/* ============================================================
   ESCRITORIO (esquina)
   ============================================================ */
const deskG = grp(0, 0, 0);
const dX0 = -1.58, dX1 = -0.38, dZ0 = -1.48, dZ1 = -0.93;
const dcx = (dX0 + dX1) / 2, dcz = (dZ0 + dZ1) / 2, dw = dX1 - dX0, dd = dZ1 - dZ0;
rbox(dw, 0.03, dd, 0.012, M(0x2d2f37, 0.28, 0.15, { envMapIntensity: 0.8 }), dcx, DESK - 0.015, dcz, deskG);
rbox(dw - 0.02, 0.012, 0.02, 0.005, M(0x16171b, 0.6), dcx, DESK - 0.04, dZ1 - 0.06, deskG);
for (const [x, z] of [[dX1 - 0.03, dZ1 - 0.03], [dX1 - 0.03, dZ0 + 0.03], [dX0 + 0.03, dZ1 - 0.03]]) box(0.022, DESK - 0.03, 0.022, M(0x15161a, 0.5, 0.6), x, (DESK - 0.03) / 2, z, deskG);
box(0.02, 0.02, dd - 0.04, M(0x15161a, 0.5, 0.6), dX1 - 0.03, 0.1, dcz, deskG);
box(0.02, 0.02, dd - 0.04, M(0x15161a, 0.5, 0.6), dX0 + 0.03, 0.1, dcz, deskG);
// LEDs: bajo el escritorio y tira detrás del monitor
ledBar(dw - 0.1, 0.01, 0.01, dcx, DESK - 0.052, dZ1 - 0.02, VI, deskG);
ledBar(dw - 0.1, 0.012, 0.012, dcx, DESK + 0.1, Z0 + 0.016, CY, deskG);
{ const o = wash(dw, 0.5, CY, 0.32, TLIN); o.position.set(dcx, DESK + 0.26, Z0 + 0.008); o.rotation.z = Math.PI; scene.add(o); }
floorGlow(dw + 0.3, 0.8, dcx, dcz + 0.1, VI, 0.38);
blob(dw + 0.1, 0.7, dcx, dcz, 0.55);

// monitor ultrapanorámico curvo
const monG = grp(-1.06, DESK, -1.3, deskG);
box(0.1, 0.012, 0.09, M(0x111216, 0.4, 0.6), 0, 0.006, 0.0, monG);
box(0.018, 0.1, 0.018, M(0x111216, 0.4, 0.6), 0, 0.06, -0.01, monG);
const scrCv = document.createElement('canvas'); scrCv.width = 320; scrCv.height = 136; const sctx = scrCv.getContext('2d');
const scrTex = new THREE.CanvasTexture(scrCv); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = ANISO;
{
  const R = 0.9, arc = 0.64 / R, seg = 18;
  const g = new THREE.CylinderGeometry(R, R, 0.27, seg, 1, true, Math.PI - arc / 2, arc); // cara interior hacia el centro
  const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + R);
  const bezel = sh(new THREE.Mesh(g, M(0x0b0b0e, 0.35, 0.3, { side: THREE.DoubleSide })));
  // pantalla: mismo arco un poco más pequeño
  const g2 = new THREE.CylinderGeometry(R - 0.002, R - 0.002, 0.25, seg, 1, true, Math.PI - (0.61 / R) / 2, 0.61 / R);
  const p2 = g2.attributes.position; for (let i = 0; i < p2.count; i++) p2.setZ(i, p2.getZ(i) + R);
  const uv = g2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const screen = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: scrTex, side: THREE.DoubleSide, toneMapped: false })); screen.userData.dyn = true;
  bezel.position.set(0, 0.2, 0); screen.position.set(0, 0.2, 0.001);
  bezel.userData.dyn = true; monG.add(bezel, screen);
}
// teclado, mouse, tapete
rbox(0.62, 0.003, 0.26, 0.01, M(0x101116, 0.9), -0.98, DESK + 0.0015, -1.1, deskG);
rbox(0.3, 0.012, 0.1, 0.004, M(0x1a1b20, 0.5), -1.0, DESK + 0.008, -1.07, deskG);
{ const k = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.08), emi(VI, 0.7)); k.rotation.x = -Math.PI / 2; k.position.set(-1.0, DESK + 0.0145, -1.07); deskG.add(k);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) box(0.017, 0.005, 0.017, (r === 3 && (c < 2 || c > 11)) || (r === 0 && c === 0) ? M(0xd9dbe2, 0.4) : M(0x24262d, 0.5), -1.0 - 0.133 + c * 0.0205, DESK + 0.0165, -1.1 + r * 0.02, deskG, false);
  box(0.12, 0.005, 0.017, M(0x24262d, 0.5), -1.0, DESK + 0.0165, -1.02, deskG, false); }
rbox(0.036, 0.016, 0.06, 0.012, M(0x1a1b20, 0.4), -0.74, DESK + 0.011, -1.08, deskG);
cyl(0.004, 0.004, 0.008, M(0x5a5e68, 0.4, 0.5), -0.74, DESK + 0.02, -1.097, deskG, 8).rotation.z = Math.PI / 2;
box(0.032, 0.002, 0.03, emi(VI, 1.2), -0.74, DESK + 0.0035, -1.07, deskG, false);
rbox(0.29, 0.012, 0.045, 0.012, M(0x26272e, 0.9, 0, { bumpMap: fabricBump, bumpScale: 0.4 }), -1.0, DESK + 0.008, -1.0, deskG);
rod([-0.74, DESK + 0.006, -1.11], [-0.74, DESK + 0.006, -1.4], 0.002, M(0x0e0f12, 0.6), deskG, 6).castShadow = false;
{ const g = wash(0.4, 0.2, VI, 0.4, TRAD); g.rotation.x = -Math.PI / 2; g.position.set(-1.0, DESK + 0.004, -1.07); deskG.add(g); }
box(0.004, 0.004, 0.02, emi(CY), -0.74, DESK + 0.02, -1.1, deskG, false);
// auriculares en soporte
cyl(0.03, 0.035, 0.008, M(0x15161a, 0.4, 0.5), -1.5, DESK + 0.004, -1.06, deskG);
cyl(0.007, 0.007, 0.14, M(0x15161a, 0.4, 0.5), -1.5, DESK + 0.07, -1.06, deskG);
{ const h = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 20, Math.PI), M(0x1b1c22, 0.5)); h.position.set(-1.5, DESK + 0.15, -1.06); sh(h); deskG.add(h);
  cyl(0.026, 0.026, 0.02, M(0x1b1c22, 0.6), -1.545, DESK + 0.15, -1.06, deskG).rotation.z = Math.PI / 2;
  cyl(0.026, 0.026, 0.02, M(0x1b1c22, 0.6), -1.455, DESK + 0.15, -1.06, deskG).rotation.z = Math.PI / 2; }
// mini bocina inteligente con aro LED
cyl(0.03, 0.03, 0.07, M(0x1d1e24, 0.8), -0.25, SHY + 0.047, Z0 + 0.07, scene, 16);
{ const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 6, 20), emi(CY, 1.4)); r.rotation.x = Math.PI / 2; r.position.set(-0.25, SHY + 0.083, Z0 + 0.07); scene.add(r); }

// lámpara RGB moderna (aro de luz sobre base)
{
  const lx = -0.44, lz = -1.0;
  cyl(0.035, 0.04, 0.012, M(0x15161a, 0.35, 0.6), lx, DESK + 0.006, lz, deskG, 20);
  cyl(0.006, 0.006, 0.1, M(0x15161a, 0.35, 0.6), lx, DESK + 0.06, lz, deskG, 8);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 32), emi(VI, 1.8)); ring.position.set(lx, DESK + 0.16, lz); ring.rotation.y = 0.6; deskG.add(ring);
  const rg = wash(0.3, 0.3, VI, 0.35, TRAD); rg.position.set(lx, DESK + 0.16, lz + 0.01); rg.rotation.y = 0.6; deskG.add(rg);
}
// altavoz de escritorio
for (const [sx, sz, ry] of [[-1.5, -1.36, 0.3], [-0.43, -1.38, -0.3]]) {
  const sg = grp(sx, DESK, sz, deskG); sg.rotation.y = ry;
  rbox(0.075, 0.13, 0.075, 0.01, M(0x1b1c22, 0.6, 0.1), 0, 0.065, 0, sg);
  cyl(0.026, 0.026, 0.006, M(0x0b0b0e, 0.5), 0, 0.05, 0.038, sg, 16).rotation.x = Math.PI / 2;
  cyl(0.013, 0.013, 0.006, M(0x0b0b0e, 0.5), 0, 0.1, 0.038, sg, 12).rotation.x = Math.PI / 2;
  cyl(0.029, 0.029, 0.003, M(0x5a5e68, 0.3, 0.8), 0, 0.05, 0.036, sg, 16).rotation.x = Math.PI / 2;
  box(0.04, 0.003, 0.003, emi(CY, 1.6), 0, 0.01, 0.039, sg, false);
}
// segundo monitor
const scr2Cv = document.createElement('canvas'); scr2Cv.width = 192; scr2Cv.height = 112; const s2ctx = scr2Cv.getContext('2d');
const scr2Tex = new THREE.CanvasTexture(scr2Cv); scr2Tex.colorSpace = THREE.SRGBColorSpace;
{
  const m2 = grp(-0.62, DESK, -1.3, deskG); m2.rotation.y = -0.32;
  box(0.09, 0.01, 0.07, M(0x111216, 0.4, 0.6), 0, 0.005, 0, m2);
  box(0.016, 0.09, 0.016, M(0x111216, 0.4, 0.6), 0, 0.05, -0.01, m2);
  rbox(0.29, 0.18, 0.014, 0.006, M(0x0b0b0e, 0.35, 0.3), 0, 0.17, 0, m2);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.275, 0.163), new THREE.MeshBasicMaterial({ map: scr2Tex, toneMapped: false })); sc.position.set(0, 0.17, 0.0075); sc.userData.dyn = true; m2.add(sc);
}
// iluminación ambiental detrás de los monitores
{ const g = wash(1.1, 0.55, VI, 0.38, TRAD); g.position.set(-0.95, DESK + 0.24, Z0 + 0.012); scene.add(g);
  const g2 = wash(0.6, 0.4, CY, 0.25, TRAD); g2.position.set(-0.6, DESK + 0.22, Z0 + 0.013); scene.add(g2); }
// micrófono con brazo articulado
{
  const mm = M(0x16171c, 0.4, 0.6), x0 = -1.36, z0 = -1.45;
  box(0.04, 0.03, 0.05, mm, x0, DESK + 0.005, z0);
  const p1 = [x0, DESK + 0.02, z0], p2 = [x0, DESK + 0.16, z0], p3 = [x0 + 0.06, DESK + 0.42, z0 + 0.14], p4 = [x0 + 0.14, DESK + 0.3, z0 + 0.34];
  rod(p1, p2, 0.008, mm); rod(p2, p3, 0.007, mm); rod(p3, p4, 0.007, mm);
  rod([p2[0] + 0.012, p2[1], p2[2]], [p3[0] + 0.012, p3[1] - 0.02, p3[2]], 0.002, M(0x3a3d46, 0.4, 0.7));
  sph(0.012, mm, ...p2, scene, 1, 1, 1, 8); sph(0.012, mm, ...p3, scene, 1, 1, 1, 8);
  const mic = grp(p4[0], p4[1] - 0.045, p4[2]);
  rod([0, 0.04, 0], [0, 0.012, 0], 0.005, mm, mic);
  caps(0.022, 0.06, M(0x24262d, 0.6, 0.3), 0, -0.02, 0, mic);
  const grill = cyl(0.0235, 0.0235, 0.04, M(0x5a5e68, 0.35, 0.8, { bumpMap: fabricBump, bumpScale: 0.3 }), 0, -0.035, 0, mic, 14);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.002, 4, 18), emi(VI, 1.8)); ring.rotation.x = Math.PI / 2; ring.position.set(0, -0.003, 0); mic.add(ring);
  const pop = cyl(0.03, 0.03, 0.004, M(0x0b0b0e, 0.9, 0, { transparent: true, opacity: 0.55 }), 0, -0.035, 0.04, mic, 16); pop.rotation.x = Math.PI / 2;
}

// gabinete PC con RGB
const pcG = grp(-0.64, 0.025, -1.2, deskG); pcG.scale.setScalar(1.25);
rbox(0.3, 0.3, 0.15, 0.012, M(0x14151a, 0.35, 0.4), 0, 0.15, 0, pcG);
{
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshStandardMaterial({ color: 0x0a0c14, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.5 }));
  glass.position.set(0, 0.15, 0.0785); glass.userData.dyn = true; pcG.add(glass);
  box(0.26, 0.012, 0.1, M(0x20222b, 0.4, 0.5), 0, 0.045, -0.005, pcG, false);
  box(0.12, 0.07, 0.06, M(0x2a2c35, 0.5, 0.4), -0.05, 0.12, -0.02, pcG, false);
  box(0.02, 0.1, 0.07, M(0x2a2c35, 0.5, 0.4), 0.06, 0.16, -0.01, pcG, false);
}
const fans = [];
for (const [fx, fy] of [[-0.08, 0.1], [-0.08, 0.205], [0.075, 0.15]]) {
  const f = grp(fx, fy, 0.0765, pcG); f.userData.dyn = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0035, 6, 24), emi(fx > 0 ? VI : CY, 1.6)); f.add(ring);
  for (let i = 0; i < 7; i++) { const b = box(0.02, 0.05, 0.003, M(0x1b1d25, 0.5), 0, 0, 0, f, false); b.position.set(Math.sin(i / 7 * Math.PI * 2) * 0.016, Math.cos(i / 7 * Math.PI * 2) * 0.016, 0); b.rotation.z = -i / 7 * Math.PI * 2; b.scale.set(0.6, 0.55, 1); }
  fans.push(f);
}
{ const g = wash(0.34, 0.34, VI, 0.25, TRAD); g.position.set(0, 0.15, 0.1); g.userData.dyn = true; pcG.add(g); }
ledBar(0.3, 0.006, 0.006, 0, 0.3, 0.07, CY, pcG);
for (const x of [-0.147, 0.147]) ledBar(0.005, 0.27, 0.005, x, 0.15, 0.072, x < 0 ? CY : VI, pcG);
for (const [x, z] of [[-0.13, -0.06], [0.13, -0.06], [-0.13, 0.06], [0.13, 0.06]]) box(0.03, 0.02, 0.03, M(0x0b0b0e, 0.6), x, -0.01, z, pcG, false);
for (let i = 0; i < 6; i++) box(0.24, 0.003, 0.004, M(0x0b0b0e, 0.6), 0, 0.3015, -0.05 + i * 0.02, pcG, false);
box(0.11, 0.02, 0.004, emi(VI, 1.4), 0.04, 0.07, 0.072, pcG, false);
floorGlow(0.7, 0.6, -0.64, -1.05, VI, 0.4);

/* ---------- silla gamer ---------- */
const chair = new THREE.Group(); chair.userData.dyn = true; scene.add(chair);
{
  const cb = M(0x1a1b21, 0.7), ca = M(0x3b3e4a, 0.6), cv = M(0x6d4fe0, 0.6);
  rbox(0.3, 0.05, 0.3, 0.02, cb, 0, SEAT - 0.025 - 0.0, 0.0, chair);
  rbox(0.3, 0.36, 0.05, 0.02, cb, 0, SEAT + 0.2, -0.15, chair).rotation.x = -0.12;
  rbox(0.18, 0.1, 0.05, 0.02, cb, 0, SEAT + 0.43, -0.17, chair).rotation.x = -0.12;
  box(0.04, 0.3, 0.012, cv, 0.0, SEAT + 0.19, -0.122, chair, false).rotation.x = -0.12;
  for (const s of [-1, 1]) { box(0.02, 0.014, 0.18, ca, s * 0.17, SEAT + 0.1, -0.02, chair); box(0.014, 0.09, 0.014, ca, s * 0.17, SEAT + 0.05, -0.08, chair); }
  cyl(0.014, 0.014, 0.16, M(0x222328, 0.3, 0.8), 0, SEAT - 0.1, 0, chair, 10);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, arm = grp(0, 0.065, 0, chair); arm.rotation.y = a;
    box(0.015, 0.014, 0.15, ca, 0, 0, 0.075, arm); sph(0.017, M(0x0d0d10, 0.6), 0, -0.03, 0.15, arm, 1, 1, 1, 8); box(0.01, 0.03, 0.01, ca, 0, -0.015, 0.15, arm, false);
  }
}
const CHAIR_IDLE = { x: -0.98, z: -0.46, yaw: Math.PI + 0.6 };
chair.position.set(CHAIR_IDLE.x, 0, CHAIR_IDLE.z); chair.rotation.y = CHAIR_IDLE.yaw;
const chairShadow = blob(0.5, 0.5, 0, 0, 0.5);
blob(0.7, 0.4, -0.98, -0.8, 0.0);

/* ============================================================
   MINI REFRIGERADOR (junto al escritorio)
   ============================================================ */
const FX = -0.13, FZ = -1.28, FW = 0.42, FD = 0.4, FH = 0.62;
const fridge = grp(FX, 0, FZ); const matFr = M(0x2b2e36, 0.35, 0.45), matFd = M(0x3a3e49, 0.3, 0.55);
box(0.02, FH, FD, matFr, -FW / 2 + 0.01, FH / 2 + 0.02, 0, fridge); box(0.02, FH, FD, matFr, FW / 2 - 0.01, FH / 2 + 0.02, 0, fridge);
box(FW, 0.02, FD, matFr, 0, FH + 0.01, 0, fridge); box(FW, 0.02, FD, matFr, 0, 0.03, 0, fridge); box(FW, FH, 0.02, M(0x9fd8ff, 0.9), 0, FH / 2 + 0.02, -FD / 2 + 0.01, fridge, false);
box(FW - 0.04, 0.012, FD - 0.04, M(0xaed6ff, 0.2, 0, { transparent: true, opacity: 0.5 }), 0, 0.26, 0.0, fridge, false).userData.dyn = true;
box(FW - 0.04, 0.012, FD - 0.04, M(0xaed6ff, 0.2, 0, { transparent: true, opacity: 0.5 }), 0, 0.44, 0.0, fridge, false).userData.dyn = true;
for (const y of [0.05, 0.28, 0.46]) for (let i = 0; i < 4; i++) { const c = cyl(0.022, 0.022, 0.07, M([0x2f8cff, 0xc23a4a, 0xcfd3dc, 0x35e0ff][i], 0.35, 0.6), -0.12 + i * 0.075, y + 0.045 + 0.011, -0.05 + (i % 2) * 0.1, fridge, 14); c.castShadow = false; }
box(0.3, 0.008, 0.008, emi(0xdff4ff, 2), 0, FH - 0.01, FD / 2 - 0.03, fridge, false).userData.dyn = true;
for (const [x, z] of [[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.15], [0.17, 0.15]]) box(0.03, 0.025, 0.03, M(0x0b0b0d, 0.8), x, 0.0125, z, fridge, false);
// puerta con bisagra a la derecha
const door = grp(FW / 2, 0.02, FD / 2, fridge); door.userData.dyn = true;
{
  rbox(FW, FH, 0.025, 0.012, matFd, -FW / 2, FH / 2, 0.0125, door);
  box(FW - 0.03, 0.004, 0.003, M(0x0c0d10, 0.5), -FW / 2, FH * 0.76, 0.027, door, false);
  rbox(0.014, 0.28, 0.02, 0.006, M(0xc9ccd4, 0.25, 0.9), -FW + 0.045, FH * 0.5, 0.04, door);
  rbox(0.012, 0.1, 0.018, 0.005, M(0xc9ccd4, 0.25, 0.9), -FW + 0.045, FH * 0.88, 0.036, door);
  box(0.014, 0.006, 0.003, emi(CY, 1.8), -0.05, FH * 0.94, 0.028, door, false);
}
const fridgeLight = new THREE.PointLight(0xcfe9ff, 0, 1.6, 2); fridgeLight.position.set(FX, 0.45, FZ + 0.12); scene.add(fridgeLight);
blob(0.6, 0.55, FX, FZ + 0.05, 0.6);
ledBar(FW - 0.06, 0.006, 0.006, FX, 0.012, FZ + FD / 2 - 0.01, CY);
floorGlow(0.6, 0.45, FX, FZ + 0.3, CY, 0.4);

/* ============================================================
   CAMA individual (lado contrario) — mirando a la pared de proyección
   ============================================================ */
const BX0 = 0.88, BX1 = 1.58, BZ0 = -1.46, BZ1 = 0.06, bcx = (BX0 + BX1) / 2;
const bedG = grp(0, 0, 0);
rbox(BX1 - BX0, 0.14, BZ1 - BZ0, 0.02, M(0x1a1b21, 0.6, 0.2), bcx, 0.12, (BZ0 + BZ1) / 2, bedG);
rbox(BX1 - BX0 + 0.04, 0.03, BZ1 - BZ0 + 0.04, 0.012, M(0x14151a, 0.5, 0.4), bcx, 0.055, (BZ0 + BZ1) / 2, bedG);
rbox(BX1 - BX0 - 0.03, 0.09, BZ1 - BZ0 - 0.03, 0.04, M(0xb9bcc6, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.6 }), bcx, BEDH - 0.045, (BZ0 + BZ1) / 2, bedG);
const matSheet = M(0x7c808c, 0.97, 0, { bumpMap: fabricBump, bumpScale: 0.8 });
{
  const w = BX1 - BX0 + 0.04, L = 1.05, g = new THREE.BoxGeometry(w, 0.06, L, 30, 3, 40), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = x / (w / 2), side = Math.abs(nx) > 0.98;
    const fold = 0.011 * Math.sin(z * 15 + Math.sin(x * 7) * 1.6) * (0.35 + 0.65 * nx * nx) + 0.006 * Math.sin(x * 23 + z * 4) + 0.008 * Math.sin(z * 5.3 + 1);
    if (y > 0) y += fold - 0.018 * Math.pow(nx, 6);
    else if (side) { y -= 0.07 + 0.01 * Math.sin(z * 12); x *= 1.015; }
    if (side && y > -0.05) y += fold * 0.4;
    if (z < -L / 2 + 0.01 && y < 0) y -= 0.06;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const duvet = sh(new THREE.Mesh(g, M(0x3a3d47, 0.96, 0, { bumpMap: fabricBump, bumpScale: 0.9 })));
  duvet.position.set(bcx, BEDH + 0.005, BZ0 + L / 2 - 0.01); bedG.add(duvet);
}
rbox(BX1 - BX0 - 0.0, 0.03, 0.18, 0.015, M(0x8a8e9a, 0.97, 0, { bumpMap: fabricBump }), bcx, BEDH + 0.03, BZ0 + 1.0 + 0.1, bedG);
for (const s of [-1, 1]) { const p = rbox(0.26, 0.07, 0.17, 0.035, M(0xd3d5dc, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.5 }), bcx + s * 0.16, BEDH + 0.04, BZ1 - 0.13, bedG); p.rotation.x = -0.12; p.rotation.y = s * 0.08; }
rbox(BX1 - BX0 + 0.04, 0.3, 0.04, 0.015, M(0x23252c, 0.55, 0.2), bcx, 0.21, BZ1 + 0.03, bedG);
ledBar(BX1 - BX0 - 0.1, 0.01, 0.01, bcx, 0.045, BZ1 + 0.045, CY, bedG);
floorGlow(BX1 - BX0 + 0.5, BZ1 - BZ0 + 0.5, bcx - 0.1, (BZ0 + BZ1) / 2, CY, 0.4);
// LED detrás de la cabecera
ledBar(BX1 - BX0 - 0.06, 0.01, 0.01, bcx, 0.355, BZ1 + 0.055, VI, bedG);
floorGlow(BX1 - BX0 + 0.4, 0.5, bcx, BZ1 + 0.2, VI, 0.45);
// mesita de noche
{
  const nx = 0.69, nz = -0.06, nw = 0.26, nd = 0.26, nh = 0.3, f = nz + nd / 2;
  rbox(nw, 0.025, nd, 0.008, M(0x2d2f37, 0.3, 0.2, { envMapIntensity: 0.8 }), nx, nh - 0.0125, nz);
  rbox(nw - 0.02, 0.18, nd - 0.02, 0.008, M(0x1a1b21, 0.55, 0.2), nx, nh - 0.115, nz);
  rbox(nw - 0.05, 0.075, 0.012, 0.004, M(0x23252c, 0.5, 0.2), nx, nh - 0.07, f - 0.008);
  rbox(nw - 0.05, 0.075, 0.012, 0.004, M(0x23252c, 0.5, 0.2), nx, nh - 0.155, f - 0.008);
  for (const y of [nh - 0.07, nh - 0.155]) box(0.07, 0.006, 0.006, M(0xc9ccd4, 0.25, 0.9), nx, y + 0.02, f + 0.0, scene, false);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.016, nh - 0.205, 0.016, M(0x15161a, 0.5, 0.6), nx + x * (nw / 2 - 0.02), (nh - 0.205) / 2, nz + z * (nd / 2 - 0.02));
  box(0.2, 0.006, 0.006, emi(CY, 1.4), nx, 0.092, f - 0.012, scene, false);
  floorGlow(0.5, 0.45, nx, nz + 0.1, CY, 0.35);
  blob(0.4, 0.4, nx, nz, 0.5);
  // lámpara moderna cálida
  const lx = nx - 0.06, lz = nz - 0.05;
  cyl(0.035, 0.04, 0.012, M(0x15161a, 0.35, 0.6), lx, nh + 0.006, lz, scene, 20);
  cyl(0.005, 0.005, 0.11, M(0xc9ccd4, 0.25, 0.9), lx, nh + 0.065, lz, scene, 8);
  const shade = cyl(0.045, 0.06, 0.07, M(0xe9e4da, 0.85, 0, { side: THREE.DoubleSide, emissive: 0xffa95a, emissiveIntensity: 0.55 }), lx, nh + 0.15, lz, scene, 24);
  sph(0.022, emi(0xffc98a, 2), lx, nh + 0.14, lz, scene, 1, 1, 1, 10);
  const warmGlow = wash(0.6, 0.6, 0xffa95a, 0.35, TRAD); warmGlow.position.set(lx, nh + 0.15, Z0 + 0.004); scene.add(warmGlow);
  const warm = new THREE.PointLight(0xffaa66, 1.1, 1.4, 1.8); warm.position.set(lx, nh + 0.16, lz + 0.02); scene.add(warm);
  // control de videojuegos
  const cg = grp(nx + 0.06, nh + 0.012, nz + 0.05); cg.rotation.y = 0.5;
  const cm = M(0xe8e9ee, 0.45);
  rbox(0.09, 0.018, 0.045, 0.009, cm, 0, 0, 0, cg);
  for (const s_ of [-1, 1]) { const g_ = sph(0.02, cm, s_ * 0.038, -0.002, -0.018, cg, 1, 0.7, 1.4, 10); g_.rotation.y = s_ * 0.3; }
  for (const s_ of [-1, 1]) cyl(0.007, 0.007, 0.008, M(0x1b1c22, 0.5), s_ * 0.016, 0.012, -0.004, cg, 10);
  for (const [x, z, c] of [[0.03, 0.006, 0x35e0ff], [0.036, -0.002, 0x8b5cf6], [0.024, -0.002, 0x4f7cff]]) sph(0.004, emi(c, 1.2), x, 0.01, z, cg, 1, 1, 1, 6);
  box(0.012, 0.002, 0.006, emi(VI, 1.6), 0, 0.01, 0.012, cg, false);
}
blob(BX1 - BX0 + 0.2, BZ1 - BZ0 + 0.2, bcx, (BZ0 + BZ1) / 2, 0.55);

/* ---------- repisa flotante junto a la cama ---------- */
{
  const z = -0.62, y = 0.9;
  rbox(0.13, 0.022, 0.42, 0.006, M(0x1c1d22, 0.4, 0.3), X1 - 0.065, y, z);
  box(0.005, 0.005, 0.38, emi(VI, 1.5), X1 - 0.12, y - 0.013, z, scene, false);
  const g = wash(0.5, 0.4, VI, 0.25, TLIN); g.rotation.y = -Math.PI / 2; g.position.set(X1 - 0.004, y - 0.2, z); scene.add(g);
  // cubo de luz cálida
  rbox(0.06, 0.06, 0.06, 0.01, M(0xfff1dc, 0.6, 0, { emissive: 0xffb56b, emissiveIntensity: 0.9 }), X1 - 0.07, y + 0.041, z - 0.12);
  // consola portátil
  const pg = grp(X1 - 0.07, y + 0.016, z + 0.06); pg.rotation.y = -0.3;
  rbox(0.05, 0.012, 0.13, 0.006, M(0x1b1c22, 0.4, 0.2), 0, 0, 0, pg);
  box(0.004, 0.004, 0.08, M(0x0a0c14, 0.1, 0.4), 0, 0.006, 0, pg, false);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.036), emi(0x4f7cff, 0.8)); sc.rotation.x = -Math.PI / 2; sc.rotation.z = Math.PI / 2; sc.position.set(0, 0.0065, 0); pg.add(sc);
  // molduras en relieve sobre la cama
  const rm = M(0x6a6e78, 0.75);
  for (const [zz, yy, len, vert] of [[-1.35, 1.3, 0.0, 1]]) {}
  box(0.012, 0.012, 1.3, rm, X1 - 0.006, 1.42, -0.75, scene, false); box(0.012, 0.012, 1.3, rm, X1 - 0.006, 1.1, -0.75, scene, false);
  box(0.012, 0.32, 0.012, rm, X1 - 0.006, 1.26, -1.4, scene, false); box(0.012, 0.32, 0.012, rm, X1 - 0.006, 1.26, -0.1, scene, false);
}

/* ---------- suelo: papelera, mochila, puff ---------- */
{
  // papelera
  const bx = -1.44, bz = -0.8;
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 24, 1, true), M(0x16171b, 0.35, 0.6, { side: THREE.DoubleSide })); bin.position.set(bx, 0.1, bz); sh(bin); scene.add(bin);
  cyl(0.06, 0.06, 0.006, M(0x0b0b0e, 0.8), bx, 0.003, bz, scene, 20);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 6, 24), M(0x3a3d46, 0.3, 0.8)); rim.rotation.x = Math.PI / 2; rim.position.set(bx, 0.2, bz); scene.add(rim);
  const paper = sh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 1), M(0xe8e9ee, 0.95))); paper.position.set(bx + 0.01, 0.17, bz); scene.add(paper);
  blob(0.3, 0.3, bx, bz, 0.5);
  // mochila apoyada en la pared
  const bp = grp(-1.47, 0, -0.42); bp.rotation.set(0, Math.PI / 2, 0);
  const inner = grp(0, 0, 0, bp); inner.rotation.x = -0.22;
  const bm = M(0x15161a, 0.85, 0, { bumpMap: fabricBump, bumpScale: 0.5 });
  rbox(0.24, 0.32, 0.12, 0.05, bm, 0, 0.165, 0, inner);
  rbox(0.18, 0.14, 0.05, 0.025, bm, 0, 0.1, 0.07, inner);
  box(0.16, 0.004, 0.004, M(0x5a5e68, 0.3, 0.8), 0, 0.17, 0.096, inner, false);
  box(0.004, 0.004, 0.11, M(0x5a5e68, 0.3, 0.8), 0, 0.31, 0, inner, false);
  box(0.03, 0.006, 0.003, emi(CY, 1.5), 0, 0.22, 0.062, inner, false);
  const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI), bm); hnd.position.set(0, 0.325, -0.01); inner.add(hnd);
  for (const x of [-0.06, 0.06]) box(0.03, 0.26, 0.012, bm, x, 0.17, -0.066, inner);
  blob(0.36, 0.3, -1.45, -0.42, 0.5);
  // puff
  const pts = [[0, 0], [0.16, 0], [0.19, 0.02], [0.205, 0.07], [0.205, 0.13], [0.19, 0.18], [0.15, 0.205], [0.06, 0.212], [0, 0.205]].map(([a, b]) => new THREE.Vector2(a, b));
  const pf = sh(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), M(0x3a3c45, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.8 })));
  pf.position.set(-1.18, 0, 1.08); scene.add(pf);
  sph(0.012, M(0x26272e, 0.8), -1.18, 0.205, 1.08, scene, 1, 0.5, 1, 8);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.203, 0.004, 6, 40), M(0x26272e, 0.8)); seam.rotation.x = Math.PI / 2; seam.position.set(-1.18, 0.1, 1.08); scene.add(seam);
  floorGlow(0.75, 0.75, -1.18, 1.08, VI, 0.45);
  blob(0.5, 0.5, -1.18, 1.08, 0.6);
}

/* ============================================================
   PROYECTOR frente a la cama + pantalla proyectada en la pared
   ============================================================ */
const PRJ = new THREE.Vector3(0.6, 0.95, 0.62);
const prG = grp(PRJ.x, 0, PRJ.z); prG.rotation.y = -0.23;
cyl(0.1, 0.11, 0.015, M(0x15161a, 0.4, 0.6), 0, 0.0075, 0, prG, 20);
cyl(0.009, 0.009, PRJ.y - 0.07, M(0x15161a, 0.4, 0.6), 0, (PRJ.y - 0.07) / 2, 0, prG, 10);
rbox(0.15, 0.07, 0.11, 0.02, M(0xd7d9df, 0.4, 0.2), 0, PRJ.y - 0.01, 0, prG);
cyl(0.026, 0.026, 0.02, M(0x0b0b0e, 0.2, 0.6), 0, PRJ.y - 0.01, -0.06, prG, 16).rotation.x = Math.PI / 2;
cyl(0.018, 0.018, 0.004, emi(0xbfd0ff, 2), 0, PRJ.y - 0.01, -0.072, prG, 16).rotation.x = Math.PI / 2;
box(0.02, 0.004, 0.004, emi(CY, 2), 0.04, PRJ.y + 0.026, 0.0, prG, false);
blob(0.3, 0.3, PRJ.x, PRJ.z, 0.5);

const SCR = { cx: 1.1, cy: 1.02, w: 0.88, h: 0.495, z: Z0 + 0.006 };
const projCv = document.createElement('canvas'); projCv.width = 320; projCv.height = 180; const pctx = projCv.getContext('2d');
const projTex = new THREE.CanvasTexture(projCv); projTex.colorSpace = THREE.SRGBColorSpace;
const projMat = new THREE.MeshBasicMaterial({ map: projTex, transparent: true, opacity: 1, toneMapped: false });
const projScreen = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), projMat); projScreen.position.set(SCR.cx, SCR.cy, SCR.z); projScreen.userData.dyn = true; scene.add(projScreen);
// luz del proyector sobre la pared y la cama
const projLight = new THREE.SpotLight(0xa9bcff, 5, 4.5, 0.3, 0.7, 1.6);
projLight.position.copy(PRJ).add(new THREE.Vector3(0, -0.01, -0.07)); projLight.target.position.set(SCR.cx, SCR.cy - 0.05, SCR.z); scene.add(projLight, projLight.target);
// haz visible y sutil
const beamGeo = new THREE.BufferGeometry();
{
  const o = [PRJ.x, PRJ.y - 0.01, PRJ.z - 0.075], s = 0.02, w2_ = SCR.w / 2, h2_ = SCR.h / 2;
  const P = [[o[0] - s, o[1] - s * 0.6, o[2]], [o[0] + s, o[1] - s * 0.6, o[2]], [o[0] + s, o[1] + s * 0.6, o[2]], [o[0] - s, o[1] + s * 0.6, o[2]],
    [SCR.cx - w2_, SCR.cy - h2_, SCR.z + 0.01], [SCR.cx + w2_, SCR.cy - h2_, SCR.z + 0.01], [SCR.cx + w2_, SCR.cy + h2_, SCR.z + 0.01], [SCR.cx - w2_, SCR.cy + h2_, SCR.z + 0.01]];
  const idx = [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
  const pos = [], col = [];
  for (const i of idx) { pos.push(...P[i]); const far = i >= 4; col.push(0.55, 0.65, 1, far ? 0.035 : 0.12); }
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
}
const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const beam = new THREE.Mesh(beamGeo, beamMat); beam.userData.dyn = true; beam.renderOrder = 3; scene.add(beam);
// motas de polvo en el haz
const NDUST = 36, dustPos = new Float32Array(NDUST * 3), dustSeed = [];
for (let i = 0; i < NDUST; i++) dustSeed.push({ u: Math.random(), a: Math.random() * 6.28, r: Math.random(), s: 0.02 + Math.random() * 0.04 });
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.012, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
dust.frustumCulled = false; dust.userData.dyn = true; scene.add(dust);
function updateDust(t) {
  const o = [PRJ.x, PRJ.y - 0.01, PRJ.z - 0.075];
  dustSeed.forEach((d, i) => {
    const u = (d.u + t * d.s) % 1; const wx = SCR.cx - o[0], wy = SCR.cy - o[1], wz = SCR.z - o[2];
    const rx = (d.r * 2 - 1) * (SCR.w / 2) * u * 0.9 + Math.sin(t * 0.6 + d.a) * 0.01, ry = (Math.cos(d.a) * 0.5) * (SCR.h / 2) * u * 1.8;
    dustPos[i * 3] = o[0] + wx * u + rx * 0.9; dustPos[i * 3 + 1] = o[1] + wy * u + ry * 0.7 + Math.sin(t + d.a) * 0.01; dustPos[i * 3 + 2] = o[2] + wz * u;
  });
  dustGeo.attributes.position.needsUpdate = true;
}

/* ---------- reloj digital ---------- */
const clkCv = document.createElement('canvas'); clkCv.width = 256; clkCv.height = 96; const cctx = clkCv.getContext('2d');
const clkTex = new THREE.CanvasTexture(clkCv); clkTex.colorSpace = THREE.SRGBColorSpace; clkTex.anisotropy = ANISO;
let clkLast = '';
function drawClock() {
  const d = new Date(), txt = String(d.getHours()).padStart(2, '0') + (d.getSeconds() % 2 ? ' ' : ':') + String(d.getMinutes()).padStart(2, '0');
  if (txt === clkLast) return; clkLast = txt;
  const c = cctx; c.fillStyle = '#07080c'; c.fillRect(0, 0, 256, 96);
  c.font = '700 64px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(53,224,255,.12)'; c.fillText('88:88', 128, 50);
  c.shadowColor = '#35e0ff'; c.shadowBlur = 14; c.fillStyle = '#7ff0ff'; c.fillText(txt, 128, 50); c.shadowBlur = 0;
  clkTex.needsUpdate = true;
}
{
  const cx = -0.13, cy = 1.25, cz = Z0;
  rbox(0.3, 0.12, 0.035, 0.012, M(0x14151a, 0.35, 0.4), cx, cy, cz + 0.0175);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.1), new THREE.MeshBasicMaterial({ map: clkTex, toneMapped: false }));
  face.position.set(cx, cy, cz + 0.036); face.userData.dyn = true; scene.add(face);
  const g = wash(0.5, 0.26, CY, 0.18, TRAD); g.position.set(cx, cy, cz + 0.004); scene.add(g);
  drawClock();
}

/* ============================================================
   ALFOMBRA bola de billar número 8
   ============================================================ */
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) { const v = 18 + Math.random() * 34 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.5)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  g.fillStyle = '#f3f3f5'; g.beginPath(); g.arc(256, 256, 135, 0, 7); g.fill();
  g.fillStyle = '#0b0b0e'; g.font = '900 210px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('8', 256, 270);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 6; g.beginPath(); g.arc(256, 256, 238, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  const R = 0.62;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.022, 64), [M(0x0b0b0e, 1, 0, { bumpMap: fabricBump, bumpScale: 1 }), M(0xffffff, 0.98, 0, { map: t, bumpMap: fabricBump, bumpScale: 1.6 }), M(0x0b0b0e, 1)]);
  rug.position.set(-0.1, 0.014, 0.38); rug.scale.y = 1.25;
  { const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 8, 64), M(0x0d0d10, 1, 0, { bumpMap: fabricBump, bumpScale: 1 })); rim.rotation.x = Math.PI / 2; rim.position.set(-0.1, 0.014, 0.38); rim.receiveShadow = true; scene.add(rim); } rug.rotation.y = 0.5 + Math.PI / 2; rug.receiveShadow = true; rug.castShadow = false; scene.add(rug);
  blob(R * 2.25, R * 2.25, -0.1, 0.38, 0.35);
}

/* ============================================================
   LUCES
   ============================================================ */
{
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x0a0a10, side: THREE.BackSide })));
  for (const [c, x, y, z, w, h] of [[0x8b5cf6, 0, 2.8, -4.9, 8, 0.4], [0x35e0ff, -4.9, 2.8, 0, 0.4, 0.4], [0xffb070, 3, 1.5, 4.9, 1.2, 1.2], [0xc9d4ff, 0, 2.95, 0, 2, 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(x, y, z); if (x < -4) { m.rotation.y = Math.PI / 2; m.scale.set(25, 1, 1); } if (y > 2.9) m.rotation.x = Math.PI / 2; m.lookAt(0, 0, 0); es.add(m);
  }
  scene.environment = pm.fromScene(es, 0.05).texture; pm.dispose();
}
scene.add(new THREE.HemisphereLight(0xc4c8d8, 0x4a4c58, 1.35));
const key = new THREE.DirectionalLight(0xeef0ff, 1.7); key.position.set(1.4, 3.6, 3.4); key.target.position.set(0, 0.3, 0); scene.add(key, key.target);
key.castShadow = true; key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -2.8, right: 2.8, top: 2.4, bottom: -2.2, near: 0.5, far: 9 });
const topLight = new THREE.PointLight(0x8b6dff, 1.6, 5.5, 1.6); topLight.position.set(-0.6, H - 0.2, -0.6); scene.add(topLight);
const cyanLight = new THREE.PointLight(0x35c8ff, 1.0, 5, 1.6); cyanLight.position.set(-1.35, H - 0.25, 0.7); scene.add(cyanLight);
const monLight = new THREE.PointLight(0x7aa2ff, 1.4, 1.8, 2); monLight.position.set(-0.95, 0.78, -0.95); scene.add(monLight);

/* ---------- pantallas animadas ---------- */
function drawMonitor(t) {
  const w = 320, h = 136, c = sctx;
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#190a40'); g.addColorStop(0.55, '#5a1b8a'); g.addColorStop(1, '#ff4fa3');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(w / 2, h * 0.5, 30, Math.PI, 0); c.fill();
  c.fillStyle = '#10051f'; c.fillRect(0, h * 0.5, w, h);
  c.strokeStyle = '#ff6fe0'; c.lineWidth = 1.2;
  for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(w / 2 + i * 6, h * 0.5); c.lineTo(w / 2 + i * 46, h); c.stroke(); }
  for (let i = 0; i < 8; i++) { const y = h * 0.5 + Math.pow(((i + t * 0.9) % 8) / 8, 2) * h * 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(10, 10, 80, 7); c.fillStyle = '#35e0ff'; c.fillRect(10, 10, 40 + Math.sin(t) * 20, 7);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(w - 56, 10, 46, 14); c.fillStyle = '#fff'; c.fillRect(w - 52, 14, 10 + (t * 20 % 30), 6);
  const px = (t * 70) % (w + 30) - 15; c.fillStyle = '#fff'; c.fillRect(px, h * 0.72 + Math.sin(t * 5) * 3, 8, 8);
  scrTex.needsUpdate = true;
  const c2 = s2ctx; c2.fillStyle = '#0c0f1c'; c2.fillRect(0, 0, 192, 112);
  c2.fillStyle = '#1a2140'; c2.fillRect(0, 0, 192, 14); c2.fillStyle = '#35e0ff'; c2.fillRect(6, 5, 30, 4);
  for (let i = 0; i < 12; i++) { const v = 0.35 + 0.35 * Math.sin(t * 1.3 + i * 0.8) + 0.2 * Math.sin(t * 3.1 + i); c2.fillStyle = i % 2 ? '#8b5cf6' : '#4f7cff'; c2.fillRect(8 + i * 9, 70 - v * 46, 6, v * 46); }
  c2.strokeStyle = '#35e0ff'; c2.lineWidth = 1.5; c2.beginPath(); for (let x = 0; x <= 110; x += 5) { const y = 92 + Math.sin(x * 0.12 + t * 2.4) * 7; x ? c2.lineTo(8 + x, y) : c2.moveTo(8, y); } c2.stroke();
  for (let i = 0; i < 6; i++) { c2.fillStyle = 'rgba(255,255,255,' + (i === (Math.floor(t) % 6) ? 0.7 : 0.25) + ')'; c2.fillRect(128, 22 + i * 14, 40 + (i * 13 % 20), 5); }
  scr2Tex.needsUpdate = true;
}
const stars = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.4, v: Math.random() * 0.05 + 0.01 }));
function drawProj(t) {
  const w = 320, h = 180, c = pctx;
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b1230'); g.addColorStop(0.5, '#2a1a63'); g.addColorStop(1, '#0a3a5c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (const s of stars) { const x = ((s.x + t * s.v) % 1) * w; c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(t * 2 + s.x * 20)})`; c.fillRect(x, s.y * h, s.s, s.s); }
  for (let i = 0; i < 3; i++) { const x = (Math.sin(t * 0.3 + i * 2) * 0.5 + 0.5) * w, y = (Math.cos(t * 0.25 + i * 1.3) * 0.5 + 0.5) * h; const r = c.createRadialGradient(x, y, 4, x, y, 90); r.addColorStop(0, ['rgba(255,90,200,.45)', 'rgba(60,220,255,.4)', 'rgba(150,90,255,.45)'][i]); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }
  const px = w * 0.72, py = h * 0.45; const pg = c.createRadialGradient(px - 12, py - 12, 4, px, py, 44); pg.addColorStop(0, '#ffe9b0'); pg.addColorStop(1, '#c2569a'); c.fillStyle = pg; c.beginPath(); c.arc(px, py, 40, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.ellipse(px, py, 72, 14, -0.35, 0, Math.PI * 2); c.stroke();
  const sx = ((t * 0.12) % 1.4 - 0.2) * w; c.fillStyle = '#fff'; c.fillRect(sx, (sx / w) * h * 0.4 + 10, 2, 2); c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
  projTex.needsUpdate = true;
}
drawMonitor(0); drawProj(0);

/* ============================================================
   PERSONAJE low-poly caricaturesco
   ============================================================ */
const root = new THREE.Group(); root.userData.dyn = true; scene.add(root);
const skin = M(0xe0ac85, 0.65), hair = M(0x2a1d17, 0.7), shirt = M(0xb9b6ae, 0.85), pants = M(0x2d3340, 0.85), shoe = M(0xe8e8ec, 0.6), sole = M(0x555860, 0.8);
const hips = grp(0, LEG, 0, root);
rbox(0.2, 0.09, 0.13, 0.04, pants, 0, 0, 0, hips);
const torso = grp(0, 0.02, 0, hips);
rbox(0.215, 0.29, 0.135, 0.06, shirt, 0, 0.15, 0, torso);
rbox(0.1, 0.05, 0.02, 0.015, M(0xa09d96, 0.9), 0, 0.09, 0.07, torso);                 // bolsillo hoodie
cyl(0.05, 0.06, 0.04, shirt, 0, 0.3, -0.01, torso, 12);                                  // cuello
const neck = grp(0, 0.32, 0, torso);
const head = grp(0, 0.01, 0, neck);
sph(0.118, skin, 0, 0.12, 0, head, 1, 1.03, 0.97, 18);
sph(0.126, hair, 0, 0.145, -0.018, head, 1, 0.98, 1, 18);
box(0.19, 0.04, 0.03, hair, 0, 0.215, 0.075, head, false).rotation.x = 0.35;
sph(0.026, skin, -0.118, 0.115, 0, head, 0.5, 1, 1, 8); sph(0.026, skin, 0.118, 0.115, 0, head, 0.5, 1, 1, 8);
for (const s of [-1, 1]) { sph(0.014, M(0x15110f, 0.4), s * 0.044, 0.118, 0.108, head, 1, 1.25, 0.6, 8); box(0.04, 0.007, 0.006, hair, s * 0.045, 0.145, 0.11, head, false); }
box(0.03, 0.006, 0.004, M(0xa05a4a, 0.7), 0, 0.068, 0.112, head, false);
function makeArm(side) {
  const sh_ = grp(side * 0.135, 0.265, 0, torso);
  sph(0.045, shirt, 0, 0, 0, sh_, 1, 1, 1, 10);
  caps(0.037, 0.1, shirt, 0, -0.095, 0, sh_);
  const el = grp(0, -0.17, 0, sh_);
  sph(0.034, shirt, 0, 0, 0, el, 1, 1, 1, 8);
  caps(0.032, 0.09, shirt, 0, -0.085, 0, el);
  const hand = grp(0, -0.17, 0, el); sph(0.034, skin, 0, 0, 0, hand, 1, 1.1, 0.9, 10);
  return { sh: sh_, el, hand };
}
function makeLeg(side) {
  const hp = grp(side * 0.058, -0.02, 0, hips);
  caps(0.052, 0.15, pants, 0, -0.13, 0, hp);
  const kn = grp(0, -0.26, 0, hp);
  sph(0.045, pants, 0, 0, 0, kn, 1, 1, 1, 8);
  caps(0.043, 0.15, pants, 0, -0.13, 0, kn);
  const ft = grp(0, -0.26, 0, kn);
  rbox(0.085, 0.045, 0.14, 0.02, shoe, 0, -0.012, 0.03, ft);
  box(0.087, 0.012, 0.142, sole, 0, -0.034, 0.03, ft, false);
  return { hp, kn };
}
const AL = makeArm(1), AR = makeArm(-1), LL = makeLeg(1), LR = makeLeg(-1);
// lata (cyan) en mano derecha
const can = grp(0, -0.04, 0.02, AR.hand); can.visible = false;
cyl(0.022, 0.022, 0.07, M(0x2fc8ff, 0.3, 0.7), 0, 0.02, 0, can, 14); cyl(0.0225, 0.0225, 0.012, M(0xdfe3ea, 0.3, 0.9), 0, 0.06, 0, can, 14);
const charShadow = blob(0.34, 0.26, 0, 0, 0.5); charShadow.userData.dyn = true;

/* ---------- pose + animación ---------- */
const P0 = { hy: 0, tl: 0, tt: 0, hx: 0, hw: 0, ls: 0, le: -0.12, lz: 0.08, rs: 0, re: -0.12, rz: -0.08, lh: 0, lk: 0, rh: 0, rk: 0 };
let cur = { ...P0 }, tgt = { ...P0 }, smooth = 7, walking = false, walkAmp = 0, phase = 0, typing = false, tclock = 0;
const setPose = (o, k = 7) => { tgt = { ...P0, ...o }; smooth = k; };
function applyPose(dt, t) {
  const a = 1 - Math.exp(-dt * smooth);
  for (const k in cur) cur[k] += (tgt[k] - cur[k]) * a;
  const sw = Math.sin(phase), cs = Math.cos(phase), A = walkAmp;
  const br = Math.sin(t * 1.9) * 0.008;
  hips.position.y = LEG + cur.hy + Math.abs(sw) * 0.014 * A;
  torso.rotation.x = cur.tl + br; torso.rotation.y = cur.tt + sw * 0.08 * A; torso.scale.y = 1 + br * 0.8;
  head.rotation.x = cur.hx - br * 0.5; head.rotation.y = cur.hw; head.rotation.z = Math.sin(t * 0.5) * 0.015;
  head.rotation.y += Math.sin(t * 0.9) * 0.07 + Math.sin(t * 2.1 + 1) * 0.035; head.rotation.x += Math.sin(t * 1.3) * 0.03;
  torso.rotation.y += Math.sin(t * 0.7 + 2) * 0.04; torso.rotation.z = Math.sin(t * 0.8) * 0.02;
  const ty = typing ? 1 : 0;
  AL.sh.rotation.set(cur.ls + sw * 0.55 * A + Math.sin(t * 1.1) * 0.04, 0, cur.lz + br * 2); AR.sh.rotation.set(cur.rs - sw * 0.55 * A + Math.sin(t * 1.4 + 1) * 0.04, 0, cur.rz - br * 2);
  AL.el.rotation.x = cur.le - Math.max(0, -sw) * 0.35 * A + ty * Math.sin(tclock * 17) * 0.05; AR.el.rotation.x = cur.re - Math.max(0, sw) * 0.35 * A + ty * Math.sin(tclock * 21 + 1) * 0.05;
  LL.hp.rotation.x = cur.lh - sw * 0.6 * A; LR.hp.rotation.x = cur.rh + sw * 0.6 * A;
  LR.kn.rotation.x = cur.rk + (sw > 0 ? Math.max(0, cs) * 0.9 : 0) * A;
  LL.kn.rotation.x = cur.lk + (sw < 0 ? Math.max(0, cs) * 0.9 : 0) * A;
  charShadow.position.set(root.position.x, 0.003, root.position.z);
}

/* ---------- planificador asíncrono ---------- */
const timers = [], tweens = [];
const sleep = (s) => new Promise(r => timers.push({ t: s, r }));
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const tween = (dur, fn) => new Promise(r => tweens.push({ t: 0, dur, fn, r }));
let mover = null;
const walkTo = (x, z, spd = 1.4) => new Promise(r => { mover = { x, z, spd, r }; });
function moveRoot(o, dur) {
  const x0 = root.position.x, z0 = root.position.z, y0 = root.rotation.y, dy = o.yaw !== undefined ? wrap(o.yaw - y0) : 0;
  const c = o.chair ? { x: chair.position.x, z: chair.position.z, y: chair.rotation.y, dy: wrap(o.chair.yaw - chair.rotation.y) } : null;
  return tween(dur, (e) => {
    if (o.x !== undefined) root.position.x = x0 + (o.x - x0) * e; if (o.z !== undefined) root.position.z = z0 + (o.z - z0) * e;
    if (o.yaw !== undefined) root.rotation.y = y0 + dy * e;
    if (c) { chair.position.x = c.x + (o.chair.x - c.x) * e; chair.position.z = c.z + (o.chair.z - c.z) * e; chair.rotation.y = c.y + c.dy * e; }
  });
}
const turnTo = (yaw, dur = 0.7) => moveRoot({ yaw }, dur);
const faceYaw = (x, z) => Math.atan2(x - root.position.x, z - root.position.z);

function updateSim(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const r = timers[i].r; timers.splice(i, 1); r(); } }
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(ease(k)); if (k >= 1) { tweens.splice(i, 1); w.r(); } }
  tclock += dt;
  if (mover) {
    const dx = mover.x - root.position.x, dz = mover.z - root.position.z, d = Math.hypot(dx, dz);
    if (d < 0.015) { const r = mover.r; mover = null; walking = false; r(); }
    else {
      const want = Math.atan2(dx, dz), err = wrap(want - root.rotation.y);
      root.rotation.y += Math.sign(err) * Math.min(Math.abs(err), dt * 6);
      if (Math.abs(err) < 0.7) { const st = Math.min(d, mover.spd * dt); root.position.x += dx / d * st; root.position.z += dz / d * st; walking = true; phase += dt * mover.spd * 13; }
      else walking = false;
    }
  } else walking = false;
  walkAmp += ((walking ? 1 : 0) - walkAmp) * Math.min(1, dt * 9);
  if (!walking && walkAmp < 0.02) phase = 0;
}

/* ---------- poses ---------- */
const SIT_PC = { hy: -0.225, tl: 0.1, hx: -0.12, ls: -0.45, le: -1.3, lz: 0.1, rs: -0.45, re: -1.3, rz: -0.1, lh: -1.5, lk: 1.5, rh: -1.5, rk: 1.5 };
const where = { v: 'floor' };
const SPOTS = { deskSide: [-0.55, -0.5], fridge: [-0.2, -0.78], bedSide: [0.7, -0.42], rug: [-0.1, 0.4], watch: [-0.25, 0.5] };
const SEATPOS = { x: -0.98, z: -0.8 };
let holdingCan = false;

async function sitPC() {
  await walkTo(...SPOTS.deskSide);
  await turnTo(-Math.PI / 2, 0.4);
  setPose({ ...SIT_PC, tl: 0.02 }, 6);
  await moveRoot({ x: SEATPOS.x + 0.0, z: SEATPOS.z, yaw: Math.PI, chair: { x: SEATPOS.x, z: SEATPOS.z, yaw: Math.PI } }, 0.55);
  where.v = 'pc'; setPose(SIT_PC, 4);
}
async function leavePC() {
  setPose({ ...SIT_PC, tl: 0.15 }, 7); await sleep(0.15);
  const ya = wrap(-Math.PI / 2);
  await moveRoot({ x: SPOTS.deskSide[0], z: SPOTS.deskSide[1], yaw: ya, chair: { x: CHAIR_IDLE.x, z: CHAIR_IDLE.z, yaw: CHAIR_IDLE.yaw + rnd(-0.4, 0.4) } }, 0.55);
  setPose({}, 6); where.v = 'floor'; await sleep(0.05);
}
async function routinePC() {
  if (where.v !== 'pc') await sitPC();
  const total = rnd(1.5, 3); let el = 0;
  while (el < total) {
    const r = Math.random(), d = rnd(0.9, 1.5); el += d;
    if (r < 0.65) { typing = true; setPose({ ...SIT_PC, hx: -0.1 + rnd(-0.05, 0.05), tl: 0.08 + rnd(0, 0.06) }, 4); }
    else if (r < 0.8) { typing = false; setPose({ ...SIT_PC, tl: -0.18, hx: -0.05, ls: -0.15, le: -2.6, lz: 0.9, rs: -0.15, re: -2.6, rz: -0.9 }, 3); }   // estirarse hacia atrás con las manos en la nuca
    else if (r < 0.9) { typing = false; setPose({ ...SIT_PC, hw: rnd(-0.5, 0.5), tl: -0.05, hx: 0.05, ls: -0.2, le: -0.9, rs: -0.35 }, 3); }
    else { typing = false; setPose({ ...SIT_PC, tl: 0.2, hx: 0.1 }, 3); }
    await sleep(d);
  }
  typing = false;
  await leavePC();
}

async function routineFridge() {
  if (where.v === 'pc') await leavePC();
  await walkTo(...SPOTS.fridge);
  await turnTo(Math.PI, 0.4);
  setPose({ ls: -0.2, rs: -0.5, re: -0.9, hx: 0.1 }, 6); await sleep(0.05);
  fridgeLight.intensity = 0;
  await tween(0.45, (e) => { door.rotation.y = e * 1.9; fridgeLight.intensity = e * 1.6; });
  setPose({ tl: 0.12, hx: 0.25, rs: -1.15, re: -0.8, rz: -0.02, ls: -0.2 }, 6); await sleep(0.5);
  can.visible = true; holdingCan = true; for (const c of fridge.children) { /* lata tomada */ }
  await sleep(0.15);
  setPose({ tl: 0.02, hx: 0.05, rs: -0.6, re: -1.0, ls: -0.1 }, 6); await sleep(0.25);
  await tween(0.45, (e) => { door.rotation.y = 1.9 * (1 - e); fridgeLight.intensity = 1.6 * (1 - e); });
  await turnTo(Math.PI - 0.5, 0.5);
  const sips = 1;
  for (let i = 0; i < sips; i++) {
    setPose({ hx: -0.3, tl: -0.04, rs: -1.1, re: -2.4, rz: -0.12, ls: -0.05 }, 6); await sleep(0.7);
    setPose({ hx: 0.0, rs: -0.7, re: -1.2 }, 6); await sleep(0.15);
  }
  setPose({}, 4);
}

async function routineBed(mode) {
  if (where.v === 'pc') await leavePC();
  if (root.position.x < 0.4) await walkTo(0.36, -0.42);
  await walkTo(...SPOTS.bedSide);
  await turnTo(Math.PI / 2, 0.4);
  if (holdingCan) { holdingCan = false; can.visible = false; }
  setPose({ hy: -0.18, tl: 0.15, lh: -1.0, lk: 0.9, rh: -1.0, rk: 0.9 }, 5);
  const hipsZ = mode === 'lie' ? -0.3 : -0.13;
  await moveRoot({ x: bcx + 0.0, z: -0.3, yaw: Math.PI / 2 }, 0.5);
  const sitP = { hy: -0.19, tl: -0.1, hx: 0.0, ls: -0.25, le: -1.0, rs: -0.25, re: -1.0, lh: -1.48, lk: 0.1, rh: -1.45, rk: 0.1, lz: 0.12, rz: -0.12 };
  setPose(sitP, 4);
  await moveRoot({ x: bcx, z: hipsZ, yaw: Math.PI }, 0.6); where.v = 'bed';
  const total = rnd(1.6, 3.2); let el = 0;
  while (el < total) {
    const d = rnd(0.9, 1.4); el += d; const r = Math.random();
    if (mode === 'lie') setPose({ hy: -0.2, tl: -1.22, hx: 0.85 + rnd(-0.1, 0.1), ls: -0.5, le: -1.7, lz: 0.35, rs: -1.4, re: -2.5, rz: -0.6, lh: -1.5, lk: 0.12, rh: -1.5, rk: 0.12, tt: rnd(-0.06, 0.06) }, 2.5);
    else if (r < 0.7) setPose({ ...sitP, hx: 0.0 + rnd(-0.06, 0.06) }, 3);
    else if (r < 0.85) setPose({ ...sitP, hx: -0.1, hw: rnd(-0.3, 0.3), ls: -1.2, le: -2.4, rs: -1.2, re: -2.4, lz: 0.6, rz: -0.6 }, 3);
    else setPose({ ...sitP, tl: 0.05, hx: 0.25, ls: -0.55, le: -1.9, rs: -0.55, re: -1.9, lz: 0.02, rz: -0.02 }, 3);
    await sleep(d);
  }
  setPose({ ...sitP, tl: 0.3 }, 6); await sleep(0.2);
  await moveRoot({ x: bcx, z: -0.3, yaw: Math.PI / 2 }, 0.45);
  setPose({ hy: -0.1, tl: 0.15, lh: -0.5, lk: 0.5, rh: -0.5, rk: 0.5 }, 5);
  await moveRoot({ x: SPOTS.bedSide[0], z: SPOTS.bedSide[1], yaw: Math.PI / 2 }, 0.5);
  setPose({}, 6); where.v = 'floor'; await sleep(0.1);
}

async function routineWatch() {
  if (where.v === 'pc') await leavePC();
  await walkTo(...SPOTS.watch);
  await turnTo(faceYaw(SCR.cx, SCR.z), 0.5);
  const total = rnd(1.6, 2.8); let el = 0;
  while (el < total) {
    const d = rnd(1.0, 1.6); el += d; const r = Math.random();
    if (r < 0.5) setPose({ hx: -0.06, hw: rnd(-0.08, 0.08) }, 3);
    else if (r < 0.75) setPose({ hx: -0.05, ls: -0.5, le: -1.9, rs: -0.5, re: -1.9, lz: 0.0, rz: 0.0, tl: 0.02 }, 3);     // brazos cruzados
    else if (r < 0.9) setPose({ hx: 0.08, hw: rnd(-0.25, 0.25), lz: 0.15, rz: -0.15 }, 3);
    else setPose({ hx: -0.2, rs: -2.5, re: -2.0, rz: -0.2 }, 3);                                                         // rascarse la cabeza
    await sleep(d);
  }
  setPose({}, 4);
}

async function routineIdle() {
  if (where.v === 'pc') await leavePC();
  const n = 1;
  for (let i = 0; i < n; i++) {
    await walkTo(rnd(-0.7, 0.35), rnd(0.0, 1.1), 0.5);
    const r = Math.random();
    if (r < 0.4) { setPose({ ls: -3.0, rs: -3.0, lz: 0.25, rz: -0.25, tl: -0.12, hx: -0.3, le: -0.1, re: -0.1 }, 3); await sleep(rnd(1.0, 1.5)); setPose({}, 3); }
    else if (r < 0.7) { for (let k = 0; k < 3; k++) { setPose({ hw: rnd(-0.8, 0.8), hx: rnd(-0.1, 0.15) }, 3); await sleep(rnd(0.4, 0.8)); } setPose({}, 3); }
    else { setPose({ tt: 0.25, ls: -0.3, rs: 0.2, hw: -0.3 }, 3); await sleep(0.5); setPose({ tt: -0.25, ls: 0.2, rs: -0.3, hw: 0.3 }, 3); await sleep(0.5); setPose({}, 3); }
    await sleep(rnd(0.1, 0.4));
  }
}

async function routineFridgeRun() { await routineFridge(); await routinePC(); }
const ACTS = { fridgeRun: [routineFridgeRun, 2.2], pc: [routinePC, 2.6], bedSit: [() => routineBed('sit'), 1.5], bedLie: [() => routineBed('lie'), 1.0], fridge: [routineFridge, 1.4], watch: [routineWatch, 1.6], idle: [routineIdle, 2.2] };
let lastAct = '', last2 = '';
async function life() {
  root.position.set(-0.1, 0, 0.45); root.rotation.y = 2.4;
  await sleep(0.2);
  for (;;) {
    try {
      const names = Object.keys(ACTS).filter(k => k !== lastAct && k !== last2 || (k === 'pc' && lastAct !== 'pc' && last2 !== 'pc'));
      let tot = 0; for (const k of names) tot += ACTS[k][1]; let r = Math.random() * tot, pick = names[0];
      for (const k of names) { r -= ACTS[k][1]; if (r <= 0) { pick = k; break; } }
      if (Q.get('act') && !globalThis.__once) { pick = Q.get('act'); globalThis.__once = 1; }
      last2 = lastAct; lastAct = pick; if (Q.get('debug')) (globalThis.__log ||= []).push(tsec.toFixed(1) + ' ' + pick);
      await ACTS[pick][0]();
      setPose({}, 4);
      await sleep(rnd(0.1, 0.5));
    } catch (e) { console.error(e); await sleep(1); }
  }
}
globalThis.__room = { run: (n) => ACTS[n][0](), where };

/* ============================================================
   CÁMARA ISOMÉTRICA FIJA (con ligera perspectiva)
   ============================================================ */
const DIR = new THREE.Vector3(0, 0.1, 1).normalize();   // cámara de frente, a la altura de los ojos
const PIV = new THREE.Vector3(0, 0.78, -0.1);
const EYE = 1.52;                                          // altura de la cámara: bajo el techo para verlo por dentro
function fitCamera() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.clearViewOffset();
  camera.fov = camera.aspect < 0.85 ? 44 : 36; camera.updateProjectionMatrix();
  const v = new THREE.Vector3(); let R = 3, minx, maxx, miny, maxy;
  const pts = []; for (const x of [X0 - WT, X1 + WT + 0.06]) for (const y of [-0.16, H + 0.06]) for (const z of [Z0 - WT, Z1 + 0.06]) pts.push([x, y, z]);
  for (; R < 40; R += 0.05) {
    const pitch = Math.asin(Math.min(0.9, (EYE - PIV.y) / R)); DIR.set(0, Math.sin(pitch), Math.cos(pitch));
    camera.position.copy(PIV).addScaledVector(DIR, R); camera.lookAt(PIV); camera.updateMatrixWorld(true);
    minx = miny = 9; maxx = maxy = -9;
    for (const p of pts) { v.set(...p).project(camera); minx = Math.min(minx, v.x); maxx = Math.max(maxx, v.x); miny = Math.min(miny, v.y); maxy = Math.max(maxy, v.y); }
    if (maxx - minx <= 2 * 0.985 && maxy - miny <= 2 * 0.985) break;
  }
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
  camera.setViewOffset(w, h, cx * w / 2, -cy * h / 2, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', fitCamera);
document.addEventListener('contextmenu', e => e.preventDefault());

/* ============================================================
   Fusión de geometría estática (menos draw calls en el celular)
   ============================================================ */
function mergeStatic() {
  scene.updateMatrixWorld(true);
  const buckets = new Map(), remove = [];
  const walk = (o) => {
    if (o.userData.dyn || !o.visible) return;
    if (o.isMesh && o.geometry && !Array.isArray(o.material) && (!o.material.transparent || o.material.userData.mergeOK)) {
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + (o.renderOrder || 0);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
      if (!g.attributes.uv || !g.attributes.normal) { g.dispose(); return; }
      g.applyMatrix4(o.matrixWorld);
      let b = buckets.get(key); if (!b) { b = { mat: o.material, c: o.castShadow, r: o.receiveShadow, ro: o.renderOrder, geos: [] }; buckets.set(key, b); }
      b.geos.push(g); remove.push(o); return;
    }
    for (const c of o.children.slice()) walk(c);
  };
  for (const c of scene.children.slice()) walk(c);
  for (const o of remove) { o.parent && o.parent.remove(o); o.geometry.dispose(); }
  for (const b of buckets.values()) {
    const g = mergeGeometries(b.geos, false); b.geos.forEach(x => x.dispose()); if (!g) continue;
    const m = new THREE.Mesh(g, b.mat); m.castShadow = b.c; m.receiveShadow = b.r; m.renderOrder = b.ro || (b.mat.transparent ? 1 : 0); m.matrixAutoUpdate = false; scene.add(m);
  }
}
// las piezas animadas se marcan como dinámicas antes de fusionar
[chair, root, door, ...fans].forEach(o => o.userData.dyn = true);
mergeStatic();

/* ============================================================
   BUCLE
   ============================================================ */
let last = performance.now(), tsec = 0, accM = 0, accP = 0, frameAvg = 16, lowT = 0, running = true, shadowTick = 0;
fitCamera();
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000) * SPEED; last = now; tsec += dt;
  updateSim(dt); applyPose(dt, tsec);
  accM += dt; if (accM > 0.1) { accM = 0; drawMonitor(tsec); }
  accP += dt; if (accP > 0.12) { accP = 0; drawProj(tsec); }
  monLight.intensity = 1.3 + Math.sin(tsec * 3.1) * 0.2 + Math.sin(tsec * 7.3) * 0.1;
  projLight.intensity = 5 + Math.sin(tsec * 2.3) * 0.6 + Math.sin(tsec * 9) * 0.25;
  beamMat.opacity = 0.85 + Math.sin(tsec * 1.7) * 0.1;
  projMat.opacity = 0.95 + Math.sin(tsec * 6) * 0.04;
  fans.forEach((f, i) => { f.rotation.z += dt * (2.5 + i); });
  updateDust(tsec); if ((frame.c = (frame.c || 0) + 1) % 30 === 0) drawClock();
  chairShadow.position.set(chair.position.x, 0.003, chair.position.z);
  renderer.render(scene, camera);
  const real = (now - (frame.p || now)) / 1000; frame.p = now;
  frameAvg += (real * 1000 - frameAvg) * 0.05;
  if (frameAvg > 26) lowT += real; else lowT = 0;
  if (lowT > 2 && pixelRatio > 0.8) { pixelRatio = Math.max(0.8, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); fitCamera(); lowT = 0; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } });
requestAnimationFrame(frame);
life();
const ld = document.getElementById('loader'); setTimeout(() => ld && ld.classList.add('hide'), 300);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

if (Q.get('debug')) setInterval(() => { let p = document.getElementById('dbg'); if (!p) { p = document.createElement('pre'); p.id = 'dbg'; p.style.display = 'none'; document.body.appendChild(p); } p.textContent = (globalThis.__log || []).join('\n'); }, 300);
