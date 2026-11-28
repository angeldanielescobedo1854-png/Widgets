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
const DESK = 0.5, SEAT = 0.29, BEDH = 0.3, LEG = 0.445;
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
function caps(r, len, m, x, y, z, p) { const o = sh(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), m)); o.position.set(x, y, z); p.add(o); return o; }
function rod(a, b, r, m, p = scene, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), m));
  o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(o); return o;
}
function pillowGeo(w, h, d, wr = 0.006, seg = 12) {
  const g = new THREE.BoxGeometry(w, h, d, seg, 3, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = x / (w / 2), nz = z / (d / 2);
    const e = Math.min(1, Math.hypot(Math.pow(Math.abs(nx), 3), Math.pow(Math.abs(nz), 3)) ** (1 / 3)), k = Math.pow(Math.cos(e * Math.PI / 2), 0.55);
    y *= 0.2 + 0.8 * k; y += Math.sign(y) * wr * Math.sin(nx * 5 + nz * 3) * k;
    x *= 1 - 0.07 * nz * nz; z *= 1 - 0.07 * nx * nx; p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function bendGeo(g, R) {             // curva una geometría alrededor de un eje vertical situado en z = R
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), th = x / R, rho = R - z; p.setX(i, rho * Math.sin(th)); p.setZ(i, R - rho * Math.cos(th)); }
  g.computeVertexNormals(); return g;
}
function mergeGroup(g) {             // fusiona las mallas hijas por material, conservando las articulaciones
  for (const c of g.children.slice()) if (!c.isMesh && c.children.length) mergeGroup(c);
  const buckets = new Map(), rem = [];
  for (const c of g.children.slice()) {
    if (!c.isMesh || c.userData.dyn || Array.isArray(c.material) || c.material.transparent || c.children.length) continue;
    c.updateMatrix();
    const ge = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const n of Object.keys(ge.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') ge.deleteAttribute(n);
    if (!ge.attributes.uv || !ge.attributes.normal) { ge.dispose(); continue; }
    ge.applyMatrix4(c.matrix);
    const key = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '');
    let b = buckets.get(key); if (!b) { b = { m: c.material, c: c.castShadow, r: c.receiveShadow, geos: [] }; buckets.set(key, b); }
    b.geos.push(ge); rem.push(c);
  }
  for (const c of rem) g.remove(c);
  for (const b of buckets.values()) { const ge = mergeGeometries(b.geos, false); if (!ge) continue; const m = new THREE.Mesh(ge, b.m); m.castShadow = b.c; m.receiveShadow = b.r; g.add(m); }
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

const METAL = M(0x1a1b20, 0.32, 0.8, { envMapIntensity: 1 }), CHROME = M(0xc9ccd4, 0.18, 0.95, { envMapIntensity: 1.2 }), RUBBER = M(0x0d0d10, 0.9), MATTE = M(0x1d1e24, 0.55, 0.05);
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
rbox(dw, 0.036, dd, 0.014, M(0x2d2f37, 0.28, 0.15, { envMapIntensity: 0.8 }), dcx, DESK - 0.018, dcz, deskG);
box(dw - 0.03, 0.008, 0.004, M(0x5a5e68, 0.35, 0.7), dcx, DESK - 0.018, dZ1 + 0.001, deskG, false);          // canto metálico
rbox(dw - 0.14, 0.035, 0.016, 0.006, METAL, dcx, DESK - 0.055, dZ1 - 0.05, deskG);                           // faldón frontal
for (const x of [dX0 + 0.045, dX1 - 0.045]) {
  for (const z of [dZ1 - 0.06, dZ0 + 0.05]) { rbox(0.032, DESK - 0.06, 0.032, 0.007, METAL, x, (DESK - 0.06) / 2 + 0.024, z, deskG); }
  rbox(0.038, 0.024, dd - 0.01, 0.008, METAL, x, 0.018, dcz, deskG);                                          // pie
  for (const z of [dZ1 - 0.02, dZ0 + 0.02]) cyl(0.012, 0.014, 0.008, RUBBER, x, 0.004, z, deskG, 12);
  rbox(0.03, 0.026, dd - 0.06, 0.006, METAL, x, DESK - 0.05, dcz, deskG);                                     // travesaño superior
}
rbox(dw - 0.12, 0.032, 0.026, 0.006, METAL, dcx, DESK - 0.052, dZ0 + 0.05, deskG);
rbox(dw - 0.12, 0.02, 0.02, 0.006, METAL, dcx, 0.13, dZ0 + 0.05, deskG);
// bandeja de cables
box(0.5, 0.004, 0.08, METAL, -1.12, DESK - 0.13, dZ0 + 0.11, deskG); box(0.5, 0.05, 0.004, METAL, -1.12, DESK - 0.107, dZ0 + 0.15, deskG);
for (let i = 0; i < 4; i++) rod([-1.3 + i * 0.1, DESK - 0.125, dZ0 + 0.1], [-1.28 + i * 0.1, DESK - 0.125, dZ0 + 0.13], 0.005, MATTE, deskG, 6);
// LEDs: bajo el escritorio y tira detrás del monitor
ledBar(dw - 0.1, 0.01, 0.01, dcx, DESK - 0.052, dZ1 - 0.02, VI, deskG);
ledBar(dw - 0.1, 0.012, 0.012, dcx, DESK + 0.1, Z0 + 0.016, CY, deskG);
{ const o = wash(dw, 0.5, CY, 0.32, TLIN); o.position.set(dcx, DESK + 0.26, Z0 + 0.008); o.rotation.z = Math.PI; scene.add(o); }
floorGlow(dw + 0.3, 0.8, dcx, dcz + 0.1, VI, 0.38);
blob(dw + 0.1, 0.7, dcx, dcz, 0.55);

// monitor ultrapanorámico curvo
const monG = grp(-1.06, DESK, -1.3, deskG);
const scrCv = document.createElement('canvas'); scrCv.width = 320; scrCv.height = 136; const sctx = scrCv.getContext('2d');
const scrTex = new THREE.CanvasTexture(scrCv); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = ANISO;
{
  const R = 0.9;
  const bez = sh(new THREE.Mesh(bendGeo(new THREE.BoxGeometry(0.626, 0.26, 0.01, 24, 1, 1), R), M(0x0b0b0e, 0.35, 0.3))); bez.position.y = 0.2; monG.add(bez);
  const back = sh(new THREE.Mesh(bendGeo(new THREE.BoxGeometry(0.5, 0.2, 0.024, 20, 1, 1).translate(0, 0, -0.016), R), M(0x15161a, 0.5, 0.2))); back.position.y = 0.2; monG.add(back);
  const scr = new THREE.Mesh(bendGeo(new THREE.PlaneGeometry(0.614, 0.244, 24, 1).translate(0, 0, 0.0055), R), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }));
  scr.position.y = 0.203; scr.userData.dyn = true; monG.add(scr);
  box(0.03, 0.003, 0.002, emi(VI, 1.6), 0, 0.075, 0.006, monG, false);              // logo de la barbilla
  // brazo articulado con abrazadera
  rbox(0.05, 0.03, 0.06, 0.008, METAL, -1.06, DESK + 0.015, -1.45, deskG);
  rbox(0.05, 0.02, 0.06, 0.006, METAL, -1.06, DESK - 0.07, -1.45, deskG);
  box(0.012, 0.09, 0.012, METAL, -1.06, DESK - 0.025, -1.477, deskG);
  cyl(0.012, 0.012, 0.23, METAL, -1.06, DESK + 0.145, -1.455, deskG, 14);
  cyl(0.016, 0.016, 0.02, CHROME, -1.06, DESK + 0.25, -1.455, deskG, 14);
  rod([-1.06, DESK + 0.24, -1.455], [-1.06, DESK + 0.205, -1.345], 0.009, METAL, deskG);
  sph(0.014, METAL, -1.06, DESK + 0.205, -1.345, deskG, 1, 1, 1, 10);
  rbox(0.08, 0.08, 0.012, 0.006, METAL, -1.06, DESK + 0.2, -1.333, deskG);
}
// teclado, mouse, tapete
rbox(0.62, 0.003, 0.26, 0.01, M(0x101116, 0.9, 0, { bumpMap: fabricBump, bumpScale: 0.2 }), -0.98, DESK + 0.0015, -1.1, deskG);
{
  const kx = -1.0, kz = -1.07, ky = DESK + 0.003;
  rbox(0.305, 0.016, 0.11, 0.007, M(0x2a2c33, 0.3, 0.7, { envMapIntensity: 1 }), kx, ky + 0.008, kz, deskG);          // carcasa de aluminio
  const ug = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.095), emi(VI, 0.55)); ug.rotation.x = -Math.PI / 2; ug.position.set(kx, ky + 0.0165, kz); deskG.add(ug);
  const cap = M(0x24262d, 0.6), capW = M(0xdcdee4, 0.5), capA = M(0x6d4fe0, 0.55);
  const rows = [[14, 0.0185], [14, 0.0185], [13, 0.0185], [12, 0.0185]];
  rows.forEach(([n, u], r) => {
    const z = kz - 0.04 + r * 0.02, x0 = kx - 0.135 + r * 0.004;
    for (let c = 0; c < n; c++) {
      const wide = (c === n - 1 && r > 0) ? 0.028 : 0.017, x = x0 + c * 0.0205 + (wide > 0.02 ? 0.005 : 0);
      rbox(wide, 0.008, 0.017, 0.003, r === 0 && c === 0 ? capA : (c === n - 1 && r > 1) ? capW : cap, x, ky + 0.02 + r * 0.0006, z, deskG);
    }
  });
  rbox(0.11, 0.008, 0.017, 0.003, cap, kx, ky + 0.021, kz + 0.042, deskG);
  for (const dx of [-0.08, -0.06, 0.06, 0.08]) rbox(0.017, 0.008, 0.017, 0.003, cap, kx + dx, ky + 0.021, kz + 0.042, deskG);
  cyl(0.007, 0.007, 0.009, CHROME, kx + 0.14, ky + 0.022, kz - 0.044, deskG, 14);
  rod([kx - 0.1, ky + 0.008, kz - 0.056], [kx - 0.1, ky, -1.42], 0.0025, M(0x0e0f12, 0.6), deskG, 6).castShadow = false;
  rbox(0.29, 0.012, 0.045, 0.012, M(0x26272e, 0.9, 0, { bumpMap: fabricBump, bumpScale: 0.4 }), kx, DESK + 0.008, -1.0, deskG);
  const g = wash(0.4, 0.2, VI, 0.4, TRAD); g.rotation.x = -Math.PI / 2; g.position.set(kx, DESK + 0.004, kz); deskG.add(g);
}
{ // ratón ergonómico inalámbrico
  const mg = grp(-0.74, DESK + 0.003, -1.075, deskG);
  const shell = grp(0, 0, 0, mg); shell.scale.set(0.68, 0.55, 1.15);
    const dome = sh(new THREE.Mesh(new THREE.SphereGeometry(0.03, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x1d1e24, 0.5))); shell.add(dome);
  const rgb = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0022, 6, 28), emi(VI, 1.5)); rgb.rotation.x = Math.PI / 2; rgb.position.y = 0.001; shell.add(rgb);
  box(0.0014, 0.004, 0.03, M(0x0b0b0e, 0.5), 0, 0.0158, -0.019, mg, false);
  const wh = cyl(0.0045, 0.0045, 0.004, M(0x5a5e68, 0.4, 0.5), 0, 0.0165, -0.017, mg, 12); wh.rotation.z = Math.PI / 2;
  for (const z of [-0.004, 0.006]) box(0.003, 0.004, 0.008, M(0x3a3d46, 0.4), 0.0205, 0.009, z, mg, false);
  box(0.008, 0.001, 0.008, emi(CY, 1.2), 0, 0.0005, 0.024, mg, false);
}
// dongle inalámbrico en la PC; tapete con borde cosido
box(0.012, 0.006, 0.02, M(0x1d1e24, 0.5), -0.5, DESK + 0.006, -1.44, deskG, false);
// auriculares en soporte
{
  const hx = -1.5, hz = -1.06;
  cyl(0.04, 0.044, 0.012, METAL, hx, DESK + 0.006, hz, deskG, 24);
  cyl(0.034, 0.034, 0.002, RUBBER, hx, DESK + 0.0125, hz, deskG, 24);
  cyl(0.0065, 0.008, 0.165, METAL, hx, DESK + 0.095, hz, deskG, 12);
  rbox(0.07, 0.012, 0.022, 0.006, M(0x2a2c33, 0.7), hx, DESK + 0.182, hz, deskG);
  const hp = grp(hx, DESK + 0.19, hz, deskG);
  const band = sh(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 8, 28, Math.PI), M(0x1b1c22, 0.45, 0.3))); band.position.y = -0.058; hp.add(band);
  const pad = sh(new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.008, 8, 20, Math.PI * 0.62), M(0x3a3d45, 0.9, 0, { bumpMap: fabricBump, bumpScale: 0.5 }))); pad.position.y = -0.058; pad.rotation.z = Math.PI * 0.19; hp.add(pad);
  for (const s_ of [-1, 1]) {
    box(0.007, 0.03, 0.012, CHROME, s_ * 0.06, -0.072, 0, hp);
    const yoke = sh(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0045, 6, 14, Math.PI), METAL)); yoke.rotation.y = Math.PI / 2; yoke.position.set(s_ * 0.064, -0.112, 0); hp.add(yoke);
    const cup = grp(s_ * 0.068, -0.118, 0, hp);
    cyl(0.034, 0.037, 0.024, M(0x1b1c22, 0.4, 0.2), 0, 0, 0, cup, 24).rotation.z = Math.PI / 2;
    const cush = sh(new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.011, 8, 22), M(0x2a2c33, 0.65))); cush.rotation.y = Math.PI / 2; cush.position.x = -s_ * 0.014; cup.add(cush);
    cyl(0.025, 0.025, 0.004, M(0x2f3239, 0.3, 0.6), s_ * 0.013, 0, 0, cup, 20).rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.002, 4, 24), emi(VI, 1.6)); ring.rotation.y = Math.PI / 2; ring.position.x = s_ * 0.0145; cup.add(ring);
  }
}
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
  const base = cyl(0.05, 0.055, 0.008, METAL, 0, 0.004, 0, m2, 28); base.scale.z = 0.7;
  rbox(0.024, 0.11, 0.014, 0.006, METAL, 0, 0.06, -0.018, m2).rotation.x = 0.12;
  rbox(0.07, 0.07, 0.016, 0.006, M(0x15161a, 0.5, 0.2), 0, 0.17, -0.014, m2);
  rbox(0.283, 0.171, 0.01, 0.004, M(0x0b0b0e, 0.35, 0.3), 0, 0.17, 0, m2);
  box(0.02, 0.002, 0.002, emi(CY, 1.6), 0, 0.087, 0.006, m2, false);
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
  box(0.19, 0.05, 0.12, M(0x20222b, 0.4, 0.5), -0.04, 0.03, -0.005, pcG, false);                  // cubierta de la fuente
  box(0.04, 0.004, 0.003, emi(CY, 1.2), -0.04, 0.05, 0.056, pcG, false);
  box(0.18, 0.21, 0.004, M(0x14161c, 0.6, 0.2), -0.035, 0.17, -0.06, pcG, false);              // placa base
  for (let i = 0; i < 5; i++) box(0.14, 0.002, 0.002, M(0x2d3340, 0.5, 0.5), -0.035, 0.1 + i * 0.035, -0.057, pcG, false);
  const pump = cyl(0.024, 0.024, 0.022, M(0x1b1d25, 0.3, 0.6), -0.045, 0.2, -0.045, pcG, 20); pump.rotation.x = Math.PI / 2;
  const pr = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 6, 22), emi(CY, 1.8)); pr.position.set(-0.045, 0.2, -0.033); pcG.add(pr);
  for (let i = 0; i < 4; i++) { box(0.006, 0.055, 0.022, M(0x23252c, 0.4, 0.5), 0.0 + i * 0.009, 0.2, -0.048, pcG, false); box(0.006, 0.006, 0.022, emi(i % 2 ? VI : CY, 1.4), 0.0 + i * 0.009, 0.23, -0.048, pcG, false); }
  rbox(0.16, 0.035, 0.08, 0.005, M(0x23252c, 0.35, 0.6), -0.035, 0.11, -0.015, pcG);            // tarjeta gráfica
  box(0.12, 0.004, 0.003, emi(VI, 1.6), -0.035, 0.11, 0.026, pcG, false);
  box(0.2, 0.02, 0.1, M(0x1b1d25, 0.5, 0.4), -0.02, 0.282, -0.01, pcG, false);                  // radiador superior
  rod([-0.06, 0.21, -0.04], [-0.07, 0.272, -0.02], 0.004, M(0x111216, 0.6), pcG, 6); rod([-0.03, 0.21, -0.04], [-0.02, 0.272, -0.02], 0.004, M(0x111216, 0.6), pcG, 6);
}
const fans = [];
for (const [fx, fy] of [[0.1, 0.075], [0.1, 0.152], [0.1, 0.229]]) {
  const f = grp(fx, fy, 0.0765, pcG); f.userData.dyn = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 6, 24), emi(fy > 0.14 && fy < 0.16 ? CY : VI, 1.6)); f.add(ring);
  for (let i = 0; i < 7; i++) { const b = box(0.02, 0.05, 0.003, M(0x1b1d25, 0.5), 0, 0, 0, f, false); b.position.set(Math.sin(i / 7 * Math.PI * 2) * 0.016, Math.cos(i / 7 * Math.PI * 2) * 0.016, 0); b.rotation.z = -i / 7 * Math.PI * 2; b.scale.set(0.55, 0.5, 1); }
  cyl(0.007, 0.007, 0.006, M(0x2a2c33, 0.4, 0.5), 0, 0, 0, f, 10).rotation.x = Math.PI / 2;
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
  const fab = M(0x1c1d23, 0.85, 0, { bumpMap: fabricBump, bumpScale: 0.5 }), acc = M(0x6d4fe0, 0.8, 0, { bumpMap: fabricBump, bumpScale: 0.5 }), plast = M(0x24262d, 0.5, 0.05);
  // cojín del asiento
  const seat = sh(new THREE.Mesh(pillowGeo(0.32, 0.075, 0.31, 0.004), fab)); seat.position.set(0, SEAT - 0.032, 0.01); chair.add(seat);
  for (const s_ of [-1, 1]) caps(0.02, 0.24, acc, s_ * 0.15, SEAT - 0.025, 0.01, chair).rotation.x = Math.PI / 2;
  rbox(0.2, 0.026, 0.2, 0.006, plast, 0, SEAT - 0.08, 0, chair);
  rod([0.09, SEAT - 0.085, 0.05], [0.15, SEAT - 0.1, 0.12], 0.005, plast, chair); sph(0.01, plast, 0.15, SEAT - 0.1, 0.12, chair, 1, 1, 1, 8);
  // respaldo ergonómico curvado
  const bg = new THREE.BoxGeometry(0.3, 0.44, 0.05, 12, 14, 2), bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); const ny = (y + 0.22) / 0.44;
    x *= 1 - 0.3 * ny * ny + 0.08 * Math.max(0, 0.3 - ny);
    z += 0.055 * Math.pow(x / 0.15, 2) + 0.018 * Math.exp(-Math.pow((ny - 0.25) / 0.12, 2));
    bp.setXYZ(i, x, y, z);
  }
  bg.computeVertexNormals();
  const back = sh(new THREE.Mesh(bg, fab)); back.position.set(0, SEAT + 0.25, -0.16); back.rotation.x = -0.12; chair.add(back);
  const stripe = box(0.05, 0.34, 0.01, acc, 0, SEAT + 0.23, -0.13, chair, false); stripe.rotation.x = -0.12;
  const shell = sh(new THREE.Mesh(bg.clone(), plast)); shell.position.set(0, SEAT + 0.25, -0.172); shell.rotation.x = -0.12; shell.scale.set(0.96, 0.97, 0.5); chair.add(shell);
  const head = sh(new THREE.Mesh(pillowGeo(0.15, 0.045, 0.08, 0.004, 8), fab)); head.position.set(0, SEAT + 0.42, -0.135); head.rotation.x = Math.PI / 2 - 0.12; chair.add(head);
  const lumb = sh(new THREE.Mesh(pillowGeo(0.16, 0.04, 0.08, 0.004, 8), fab)); lumb.position.set(0, SEAT + 0.12, -0.125); lumb.rotation.x = Math.PI / 2 - 0.12; chair.add(lumb);
  // reposabrazos
  for (const s_ of [-1, 1]) {
    rbox(0.06, 0.014, 0.04, 0.005, plast, s_ * 0.15, SEAT - 0.075, -0.04, chair);
    rbox(0.024, 0.15, 0.036, 0.008, plast, s_ * 0.178, SEAT + 0.005, -0.04, chair);
    rbox(0.048, 0.022, 0.18, 0.01, M(0x2a2c33, 0.75), s_ * 0.178, SEAT + 0.09, -0.01, chair);
  }
  // pistón cromado
  cyl(0.027, 0.03, 0.07, plast, 0, 0.115, 0, chair, 16);
  cyl(0.014, 0.014, SEAT - 0.1 - 0.15, CHROME, 0, (SEAT - 0.1 + 0.15) / 2, 0, chair, 14);
  // base de estrella con rodajas
  cyl(0.035, 0.04, 0.03, plast, 0, 0.075, 0, chair, 16);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, arm = grp(0, 0, 0, chair); arm.rotation.y = a;
    const ab = rbox(0.03, 0.022, 0.16, 0.008, plast, 0, 0.068, 0.085, arm); ab.rotation.x = 0.1;
    rbox(0.018, 0.03, 0.022, 0.005, plast, 0, 0.047, 0.16, arm);
    for (const w of [-1, 1]) { cyl(0.019, 0.019, 0.009, RUBBER, w * 0.011, 0.019, 0.168, arm, 14).rotation.z = Math.PI / 2; cyl(0.007, 0.007, 0.01, CHROME, w * 0.011, 0.019, 0.168, arm, 8).rotation.z = Math.PI / 2; }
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
const fridge = grp(FX, 0, FZ); const matFr = M(0x2a2d34, 0.26, 0.78, { envMapIntensity: 1.1 }), matFd = M(0x343841, 0.22, 0.82, { envMapIntensity: 1.2 });
for (const s_ of [-1, 1]) rbox(0.026, FH + 0.02, FD, 0.009, matFr, s_ * (FW / 2 - 0.013), FH / 2 + 0.03, 0, fridge);
rbox(FW, 0.03, FD, 0.01, matFr, 0, FH + 0.03, 0, fridge);
box(FW - 0.02, 0.04, FD - 0.02, matFr, 0, 0.04, -0.01, fridge);
box(FW, FH, 0.02, M(0x9fd8ff, 0.9), 0, FH / 2 + 0.03, -FD / 2 + 0.01, fridge, false);
for (const s_ of [-1, 1]) box(0.004, FH - 0.05, FD - 0.05, M(0xdfe6ef, 0.6), s_ * (FW / 2 - 0.028), FH / 2 + 0.03, 0, fridge, false);
box(FW - 0.06, FH - 0.05, 0.004, M(0xdfe6ef, 0.6), 0, FH / 2 + 0.03, -FD / 2 + 0.022, fridge, false);
box(FW - 0.04, 0.012, FD - 0.04, M(0xaed6ff, 0.2, 0, { transparent: true, opacity: 0.5 }), 0, 0.27, 0.0, fridge, false).userData.dyn = true;
box(FW - 0.04, 0.012, FD - 0.04, M(0xaed6ff, 0.2, 0, { transparent: true, opacity: 0.5 }), 0, 0.45, 0.0, fridge, false).userData.dyn = true;
for (const y of [0.06, 0.29, 0.47]) for (let i = 0; i < 4; i++) { const c = cyl(0.022, 0.022, 0.07, M([0x2f8cff, 0xc23a4a, 0xcfd3dc, 0x35e0ff][i], 0.35, 0.6), -0.12 + i * 0.075, y + 0.045 + 0.011, -0.05 + (i % 2) * 0.1, fridge, 14); c.castShadow = false; }
box(0.3, 0.008, 0.008, emi(0xdff4ff, 2), 0, FH - 0.0, FD / 2 - 0.03, fridge, false).userData.dyn = true;
// rejilla superior, zócalo ventilado y patas niveladoras
for (let i = 0; i < 7; i++) box(0.26, 0.003, 0.006, M(0x111216, 0.6), 0, FH + 0.046, -0.15 + i * 0.022, fridge, false);
box(FW - 0.03, 0.03, 0.006, M(0x111215, 0.6, 0.3), 0, 0.035, FD / 2 + 0.003, fridge, false);
for (let i = 0; i < 8; i++) box(0.03, 0.004, 0.004, M(0x050506, 0.8), -0.15 + i * 0.043, 0.035, FD / 2 + 0.007, fridge, false);
for (const [x, z] of [[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.15], [0.17, 0.15]]) cyl(0.014, 0.016, 0.02, RUBBER, x, 0.01, z, fridge, 10);
// puerta (congelador + refrigerador) con bisagra a la derecha
const door = grp(FW / 2, 0.06, FD / 2, fridge); door.userData.dyn = true;
{
  const DH = FH - 0.03, top = 0.16;
  box(FW - 0.02, DH - 0.01, 0.012, M(0x0b0b0e, 0.9), -FW / 2, DH / 2, 0.006, door, false);                       // junta
  rbox(FW - 0.004, top, 0.026, 0.01, matFd, -FW / 2, DH - top / 2, 0.019, door);                                  // congelador
  rbox(FW - 0.004, DH - top - 0.008, 0.026, 0.01, matFd, -FW / 2, (DH - top - 0.008) / 2, 0.019, door);          // refrigerador
  rbox(0.014, 0.3, 0.022, 0.006, CHROME, -FW + 0.04, (DH - top) * 0.55, 0.045, door);
  for (const y of [0.02, 0.28]) box(0.01, 0.014, 0.02, CHROME, -FW + 0.04, (DH - top) * 0.55 - 0.15 + y + 0.0 + (y > 0.1 ? 0.0 : 0), 0.036, door, false);
  rbox(0.08, 0.012, 0.02, 0.005, CHROME, -FW + 0.09, DH - top - 0.0, 0.043, door);
  box(0.04, 0.012, 0.002, M(0x0b0b0e, 0.3), -0.07, DH - 0.035, 0.033, door, false);
  box(0.03, 0.006, 0.0015, emi(CY, 1.6), -0.07, DH - 0.035, 0.0342, door, false);
  box(0.045, 0.008, 0.002, M(0xc9ccd4, 0.3, 0.9), -FW / 2, 0.04, 0.033, door, false);                            // placa de marca
  for (const y of [0.01, DH - 0.01]) box(0.02, 0.012, 0.03, METAL, -0.006, y, 0.012, door, false);              // bisagras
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
rbox(BX1 - BX0, 0.14, BZ1 - BZ0, 0.022, M(0x24262d, 0.38, 0.15, { envMapIntensity: 0.8 }), bcx, 0.12, (BZ0 + BZ1) / 2, bedG);
box(0.004, 0.012, BZ1 - BZ0 - 0.06, M(0x5a5e68, 0.35, 0.7), BX0 - 0.001, 0.15, (BZ0 + BZ1) / 2, bedG, false);
for (const [x, z] of [[BX0 + 0.04, BZ0 + 0.04], [BX0 + 0.04, BZ1 - 0.04], [BX1 - 0.04, BZ0 + 0.04], [BX1 - 0.04, BZ1 - 0.04]]) cyl(0.016, 0.02, 0.05, METAL, x, 0.025, z, bedG, 12);
rbox(BX1 - BX0 + 0.04, 0.03, BZ1 - BZ0 + 0.04, 0.012, M(0x14151a, 0.5, 0.4), bcx, 0.055, (BZ0 + BZ1) / 2, bedG);
rbox(BX1 - BX0 - 0.03, 0.09, BZ1 - BZ0 - 0.03, 0.04, M(0xb9bcc6, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.6 }), bcx, BEDH - 0.045, (BZ0 + BZ1) / 2, bedG);
{ const pm = M(0x8e929e, 0.8), mw = BX1 - BX0 - 0.04, ml = BZ1 - BZ0 - 0.04;
  for (const y of [BEDH - 0.004, BEDH - 0.086]) { rod([BX0 + 0.02, y, BZ0 + 0.03], [BX0 + 0.02, y, BZ1 - 0.03], 0.004, pm, bedG, 6); rod([BX0 + 0.04, y, BZ1 - 0.016], [BX1 - 0.04, y, BZ1 - 0.016], 0.004, pm, bedG, 6); }
  rbox(mw + 0.01, 0.05, ml * 0.35, 0.025, M(0xcfd2da, 0.97, 0, { bumpMap: fabricBump, bumpScale: 0.5 }), bcx, BEDH - 0.02, BZ1 - ml * 0.175 - 0.02, bedG); }
const matSheet = M(0x7c808c, 0.97, 0, { bumpMap: fabricBump, bumpScale: 0.8 });
{
  const w = BX1 - BX0 + 0.04, L = 1.05, g = new THREE.BoxGeometry(w, 0.06, L, 30, 3, 40), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = x / (w / 2), side = Math.abs(nx) > 0.98;
    const fold = 0.011 * Math.sin(z * 15 + Math.sin(x * 7) * 1.6) * (0.35 + 0.65 * nx * nx) + 0.006 * Math.sin(x * 23 + z * 4) + 0.008 * Math.sin(z * 5.3 + 1);
    if (y > 0) y += fold - 0.018 * Math.pow(nx, 6);
    else if (side) { y -= 0.1 + 0.016 * Math.sin(z * 9 + 0.5) + 0.008 * Math.sin(z * 23); x *= 1.03 + 0.01 * Math.sin(z * 7); }
    if (side && y > -0.05) y += fold * 0.4;
    if (z < -L / 2 + 0.01 && y < 0) y -= 0.06;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const duvet = sh(new THREE.Mesh(g, M(0x3a3d47, 0.96, 0, { bumpMap: fabricBump, bumpScale: 0.9 })));
  duvet.position.set(bcx, BEDH + 0.005, BZ0 + L / 2 - 0.01); bedG.add(duvet);
}
rbox(BX1 - BX0 - 0.0, 0.03, 0.18, 0.015, M(0x8a8e9a, 0.97, 0, { bumpMap: fabricBump }), bcx, BEDH + 0.03, BZ0 + 1.0 + 0.1, bedG);
for (const s of [-1, 1]) { const p = sh(new THREE.Mesh(pillowGeo(0.28, 0.1, 0.19, 0.003, 18), M(0xd3d5dc, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.5 }))); p.position.set(bcx + s * 0.165, BEDH + 0.045, BZ1 - 0.13); p.rotation.set(-0.18, s * 0.08, s * 0.03); bedG.add(p); }
{ // cabecera tapizada con canales
  const hw = BX1 - BX0 + 0.04, hz = BZ1 + 0.03;
  rbox(hw, 0.3, 0.035, 0.015, M(0x23252c, 0.38, 0.2, { envMapIntensity: 0.8 }), bcx, 0.21, hz + 0.005, bedG);
  for (let i = 0; i < 6; i++) caps(0.031, 0.14, M(0x454852, 0.95, 0, { bumpMap: fabricBump, bumpScale: 0.7 }), bcx - hw / 2 + 0.07 + i * (hw - 0.14) / 5, 0.235, hz - 0.016, bedG);
  rbox(hw + 0.012, 0.02, 0.05, 0.008, METAL, bcx, 0.365, hz, bedG);
  for (const s_ of [-1, 1]) rbox(0.02, 0.3, 0.05, 0.008, METAL, bcx + s_ * (hw / 2 + 0.004), 0.21, hz, bedG);
}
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
  for (const y of [nh - 0.07, nh - 0.155]) { rbox(0.05, 0.008, 0.008, 0.003, CHROME, nx, y + 0.02, f + 0.003); box(nw - 0.05, 0.002, 0.002, M(0x0b0b0e, 0.8), nx, y - 0.039, f - 0.001, scene, false); }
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
const prG = grp(PRJ.x, 0, PRJ.z);
prG.rotation.y = Math.atan2(-(1.1 - PRJ.x), -(Z0 - PRJ.z));
let LENS;
{
  // trípode
  const top = PRJ.y - 0.07;
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, fx = Math.sin(a) * 0.16, fz = Math.cos(a) * 0.16; rod([0, top - 0.28, 0], [fx, 0.01, fz], 0.007, METAL, prG); sph(0.011, RUBBER, fx, 0.008, fz, prG, 1, 0.7, 1, 8); }
  cyl(0.013, 0.013, 0.06, METAL, 0, top - 0.29, 0, prG, 12);
  cyl(0.009, 0.009, 0.3, CHROME, 0, top - 0.14, 0, prG, 10);
  sph(0.018, METAL, 0, top + 0.01, 0, prG, 1, 1, 1, 12);
  // cabezal inclinado hacia la pantalla
  const ph = grp(0, PRJ.y - 0.01, 0, prG); ph.rotation.x = Math.atan2(1.02 - PRJ.y, Math.hypot(1.1 - PRJ.x, Z0 - PRJ.z));
  rbox(0.06, 0.012, 0.05, 0.004, METAL, 0, -0.04, 0, ph);
  rbox(0.165, 0.072, 0.125, 0.026, M(0xdcdee4, 0.38, 0.15), 0, 0, 0, ph);
  rbox(0.12, 0.008, 0.085, 0.004, M(0x3a3d46, 0.45, 0.3), 0, 0.034, 0.008, ph);
  for (const s_ of [-1, 1]) for (let i = 0; i < 5; i++) box(0.004, 0.005, 0.07, M(0x1b1c22, 0.6), s_ * 0.0825, -0.018 + i * 0.009, 0.01, ph, false);
  for (let i = 0; i < 4; i++) box(0.09, 0.005, 0.004, M(0x1b1c22, 0.6), 0, -0.015 + i * 0.01, 0.063, ph, false);
  rbox(0.13, 0.058, 0.006, 0.01, M(0x15161a, 0.4, 0.3), 0, 0, -0.061, ph);
  const barrel = cyl(0.03, 0.033, 0.03, M(0x15161a, 0.3, 0.6), 0.028, -0.002, -0.072, ph, 22); barrel.rotation.x = Math.PI / 2;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.003, 6, 24), CHROME); ring1.position.set(0.028, -0.002, -0.086); ph.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0025, 6, 24), M(0x2a2c33, 0.5)); ring2.position.set(0.028, -0.002, -0.074); ph.add(ring2);
  const glass = cyl(0.022, 0.022, 0.004, emi(0xbfd0ff, 2), 0.028, -0.002, -0.087, ph, 20); glass.rotation.x = Math.PI / 2;
  sph(0.005, M(0xffffff, 0.1), 0.02, 0.006, -0.089, ph, 1, 1, 0.3, 6);
  cyl(0.012, 0.012, 0.01, M(0x2a2c33, 0.5), -0.04, 0.04, -0.03, ph, 14);
  box(0.012, 0.004, 0.004, emi(CY, 2), -0.045, 0.012, -0.065, ph, false);
  const lensMark = new THREE.Object3D(); lensMark.position.set(0.028, -0.002, -0.09); ph.add(lensMark);
  prG.updateMatrixWorld(true); LENS = lensMark.getWorldPosition(new THREE.Vector3());
}
blob(0.4, 0.4, PRJ.x, PRJ.z, 0.45);

const SCR = { cx: 1.1, cy: 1.02, w: 0.88, h: 0.495, z: Z0 + 0.006 };
const projCv = document.createElement('canvas'); projCv.width = 320; projCv.height = 180; const pctx = projCv.getContext('2d');
const projTex = new THREE.CanvasTexture(projCv); projTex.colorSpace = THREE.SRGBColorSpace;
const projMat = new THREE.MeshBasicMaterial({ map: projTex, transparent: true, opacity: 1, toneMapped: false });
const projScreen = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), projMat); projScreen.position.set(SCR.cx, SCR.cy, SCR.z); projScreen.userData.dyn = true; scene.add(projScreen);
// luz del proyector sobre la pared y la cama
const projLight = new THREE.SpotLight(0xa9bcff, 5, 4.5, 0.3, 0.7, 1.6);
projLight.position.copy(LENS); projLight.target.position.set(SCR.cx, SCR.cy - 0.05, SCR.z); scene.add(projLight, projLight.target);
// haz visible y sutil
const beamGeo = new THREE.BufferGeometry();
{
  const o = [LENS.x, LENS.y, LENS.z], s = 0.016, w2_ = SCR.w / 2, h2_ = SCR.h / 2;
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
  const o = [LENS.x, LENS.y, LENS.z];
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
  const d = new Date(), txt = Q.get('cap') ? '' : String(d.getHours()).padStart(2, '0') + (d.getSeconds() % 2 ? ' ' : ':') + String(d.getMinutes()).padStart(2, '0');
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
/* Figura escultórica: cabeza esférica lisa sin rostro, cuerpo compacto y extremidades redondeadas */
function charMat(color, rough, metal, env, rimK) {        // material con luz de contorno violeta/cian muy sutil
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: env });
  m.onBeforeCompile = (sh_) => {
    sh_.fragmentShader = sh_.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 3.0);
        vec3 rim = mix(vec3(0.42, 0.28, 0.95), vec3(0.18, 0.75, 0.95), clamp(normal.x * 0.5 + 0.5, 0.0, 1.0));
        totalEmissiveRadiance += rim * fr * ${rimK.toFixed(3)}; }`);
  };
  return m;
}
const matHead = charMat(0x50535c, 0.3, 0.3, 1.2, 0.3);   // grafito satinado: refleja los LED
const matTorso = charMat(0x4a4d56, 0.7, 0.08, 0.6, 0.16);    // gris medio oscuro mate
const matArm = charMat(0x40434b, 0.62, 0.1, 0.65, 0.16);
const matLeg = charMat(0x34373e, 0.66, 0.1, 0.6, 0.14);
const matHand = charMat(0x2c2e34, 0.42, 0.25, 0.9, 0.18);    // manos y pies grafito
const matBlack = M(0x111216, 0.85, 0.05);
let body = matTorso;
function lathe(pts, m, p, seg = 44, smoothN = 48) {   // perfil interpolado con spline → silueta continua, normales suaves
  const curve = new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))); const prof = curve.getPoints(smoothN).map(v => new THREE.Vector2(Math.max(0, v.x), v.y));
  const o = sh(new THREE.Mesh(new THREE.LatheGeometry(prof, seg), m)); p.add(o); return o;
}
function limb(r1, r2, len, p, y0 = 0, m = body) {          // cápsula cónica de una sola pieza (sin costuras) que cuelga desde y0
  const pts = [], N = 12;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, r2 * Math.cos(a)), -len + r2 * Math.sin(a))); }
  for (let i = 1; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), r1 * Math.sin(a))); }
  const o = sh(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), m)); o.position.y = y0; p.add(o); return o;
}
// cadera
const hips = grp(0, LEG, 0, root);
// torso compacto, ligeramente ancho
const torso = grp(0, 0.015, 0, hips);
lathe([[0, -0.085], [0.045, -0.08], [0.075, -0.06], [0.09, -0.03], [0.096, 0.0], [0.1, 0.06], [0.11, 0.14], [0.116, 0.19], [0.108, 0.226], [0.08, 0.252], [0.045, 0.264], [0, 0.266]], matTorso, torso).scale.set(1.04, 0.88, 0.76);
// detalles discretos: cintura negra mate con línea cian y placa pectoral apenas marcada
function band(p, y, r, tube, m, sz = 1, sx = 1) { const g = grp(0, y, 0, p); g.scale.set(sx, 1, sz); const t = sh(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 48), m)); t.rotation.x = Math.PI / 2; g.add(t); return g; }
band(torso, -0.005, 0.095, 0.007, matBlack, 0.76, 1.04);
band(torso, -0.005, 0.1, 0.0016, emi(CY, 0.55), 0.76, 1.04);
{ const pl = sph(0.05, M(0x454850, 0.6, 0.12), 0, 0.12, 0.066, torso, 0.95, 0.72, 0.2, 32); pl.rotation.x = -0.12; box(0.03, 0.002, 0.002, emi(VI, 0.6), 0, 0.105, 0.085, torso, false).rotation.x = -0.12; }
// cuello + cabeza esférica
const neck = grp(0, 0.226, 0, torso);
lathe([[0.062, -0.035], [0.05, -0.012], [0.04, 0.008], [0.036, 0.025], [0.042, 0.045], [0.02, 0.055], [0.0, 0.056]], matLeg, neck, 36, 30);
band(neck, -0.004, 0.047, 0.005, matBlack);
band(neck, -0.004, 0.051, 0.0014, emi(CY, 0.6));
const head = grp(0, 0.03, 0, neck);
sph(0.166, matHead, 0, 0.155, 0, head, 1, 1, 1, 64);
function makeArm(side) {
  const sh_ = grp(side * 0.12, 0.188, 0, torso);
  sph(0.047, matArm, -side * 0.006, -0.004, 0, sh_, 1.06, 1, 0.96, 36);   // hombro redondeado que se funde con el torso
  limb(0.045, 0.036, 0.117, sh_, -0.005, matArm);
  band(sh_, -0.06, 0.044, 0.0012, emi(VI, 0.5));
  const el = grp(0, -0.122, 0, sh_);
  limb(0.036, 0.03, 0.1, el, 0, matArm);                                // el codo es la unión de dos semiesferas iguales
  band(el, -0.088, 0.0305, 0.0042, matBlack);                            // muñequera negra mate
  band(el, -0.088, 0.0332, 0.001, emi(CY, 0.55));
  const hand = grp(0, -0.11, 0, el);                                    // muñeca
  sph(0.032, matHand, 0, -0.008, 0, hand, 0.9, 0.9, 0.9, 28);            // unión de la muñeca
  sph(0.034, matHand, 0, -0.026, 0, hand, 0.62, 1.05, 1.0, 32);          // palma
  const fing = grp(0, -0.05, 0, hand);
  for (let i = 0; i < 4; i++) { const f = caps(0.0085, 0.024 - (i === 3 ? 0.006 : 0) + (i === 1 ? 0.004 : 0), matHand, 0, -0.016, -0.019 + i * 0.0128, fing); f.rotation.x = (i - 1.5) * 0.12; }
  const th = grp(-side * 0.006, -0.018, 0.024, hand); const t = caps(0.009, 0.02, matHand, 0, -0.012, 0, th); th.rotation.set(0.65, 0, side * 0.35);
  return { sh: sh_, el, hand, fing, th };
}
function footGeo() {
  const g = new THREE.SphereGeometry(0.06, 40, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) * 0.82, y = p.getY(i) * 0.55, z = p.getZ(i) * 1.35; if (y < -0.022) y = -0.022 - (y + 0.022) * 0.18; if (z > 0) { z *= 1.06; y *= 1 - 0.15 * z / 0.085; } p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); return g;
}
function makeLeg(side) {
  const hp = grp(side * 0.058, -0.02, 0, hips);
  sph(0.058, matLeg, 0, 0.0, 0, hp, 1, 1, 1, 36);                       // cadera suave
  limb(0.056, 0.048, 0.17, hp, 0, matLeg);
  const kn = grp(0, -0.17, 0, hp);
  limb(0.048, 0.041, 0.2, kn, 0, matLeg);
  band(kn, -0.185, 0.0405, 0.004, matBlack);                             // tobillera
  const ft = grp(0, -0.2, 0, kn);                                       // tobillo
  const f = sh(new THREE.Mesh(footGeo(), matHand)); f.scale.setScalar(1.15); f.position.set(0, -0.031 * 1.15 + 0.0, 0.035); ft.add(f);
  const sole = sh(new THREE.Mesh(footGeo(), matBlack)); sole.scale.set(1.17, 0.3, 1.17); sole.position.set(0, -0.058, 0.035); ft.add(sole);
  return { hp, kn, ft };
}
const AL = makeArm(1), AR = makeArm(-1), LL = makeLeg(1), LR = makeLeg(-1);
// lata (cyan) en mano derecha
const can = grp(0.03, -0.05, 0.0, AR.hand); can.visible = false;
cyl(0.022, 0.022, 0.07, M(0x2fc8ff, 0.3, 0.7), 0, 0.02, 0, can, 14); cyl(0.0225, 0.0225, 0.012, M(0xdfe3ea, 0.3, 0.9), 0, 0.06, 0, can, 14);
const charShadow = blob(0.38, 0.32, 0, 0, 0.55); charShadow.userData.dyn = true;

/* ---------- pose + animación ---------- */
const P0 = { hy: 0, tl: 0, tt: 0, hx: 0, hw: 0, hz: 0, ls: 0.05, le: -0.22, lz: 0.12, rs: 0.05, re: -0.22, rz: -0.12, lh: 0, lk: 0.05, rh: 0, rk: 0.05, wr: 0, fc: 1, gl: 0.25, gr: 0.25, lwx: 0, rwx: 0 };
let cur = { ...P0 }, vel = {}, tgt = { ...P0 }, smooth = 7, walking = false, walkAmp = 0, phase = 0, typing = false, typeMode = 'keys', tclock = 0, turnErr = 0, moveSpd = 0, yawVel = 0, lastYaw = 0, turnStep = 0;
for (const k in P0) vel[k] = 0;
const setPose = (o, k = 7) => { tgt = { ...P0, ...o }; smooth = k; };
const lookAt = { yaw: 0, pitch: 0, ty: 0, tp: 0, next: 1 };
function applyPose(dt, t) {
  // muelle críticamente amortiguado: arranca y frena con suavidad, sin saltos
  const w = smooth * 0.9, dtc = Math.min(dt, 0.04);
  for (const k in cur) { const acc = w * w * (tgt[k] - cur[k]) - 2 * w * vel[k]; vel[k] += acc * dtc; cur[k] += vel[k] * dtc; }
  const sw = Math.sin(phase), cs = Math.cos(phase), A = walkAmp, s2 = Math.sin(phase * 2);
  const br = Math.sin(t * 1.7) * 0.01;
  // mirada: la cabeza esférica explora la habitación de vez en cuando
  lookAt.next -= dt; if (lookAt.next < 0) { lookAt.next = 1.2 + Math.random() * 2.8; lookAt.ty = (Math.random() - 0.5) * 0.9; lookAt.tp = (Math.random() - 0.5) * 0.25; }
  lookAt.yaw += (lookAt.ty - lookAt.yaw) * Math.min(1, dt * 2.2); lookAt.pitch += (lookAt.tp - lookAt.pitch) * Math.min(1, dt * 2.2);
  const busy = typing ? 0.25 : 1;
  const stand = where.v === 'floor' ? Math.max(0, 1 - A) * Math.max(0, 1 + cur.hy * 12) : 0;   // de pie y quieto
  const shift = Math.sin(t * 0.33) * stand, breath = Math.sin(t * 1.7);
  // cadera: rebote vertical (2 por ciclo), balanceo lateral y giro
  hips.position.y = LEG + cur.hy - (1 - Math.abs(cs)) * 0.0 + (Math.abs(cs) - 0.64) * 0.022 * A;
  hips.position.x = sw * 0.012 * A + shift * 0.007;
  hips.rotation.z = -sw * 0.05 * A - shift * 0.025; hips.rotation.y = -sw * 0.12 * A + Math.max(-0.5, Math.min(0.5, turnErr)) * 0.12;
  torso.rotation.x = cur.tl + br + 0.06 * A; torso.rotation.y = cur.tt + sw * 0.2 * A + Math.sin(t * 0.6 + 2) * 0.03 + Math.max(-0.6, Math.min(0.6, turnErr)) * 0.28; torso.rotation.z = sw * 0.05 * A + Math.sin(t * 0.8) * 0.012 + shift * 0.03; torso.scale.set(1 + breath * 0.006, 1 + breath * 0.008, 1 + breath * 0.01);
  // cabeza: acompaña al cuerpo, anticipa los giros y mira alrededor
  const look = Math.max(-0.7, Math.min(0.7, turnErr)) * 0.6;
  neck.rotation.x = cur.hx * 0.4 - br * 0.6 + s2 * 0.02 * A;
  head.rotation.x = cur.hx * 0.6 + lookAt.pitch * busy * 0.5;
  head.rotation.y = cur.hw + look + lookAt.yaw * busy * (1 - A * 0.6) - sw * 0.1 * A;
  head.rotation.z = cur.hz + Math.sin(t * 0.5) * 0.02 - sw * 0.03 * A - shift * 0.03;
  // brazos con balanceo opuesto a las piernas
  const ty = typing ? 1 : 0, mz = typing && typeMode === 'mouse' ? 1 : 0, kz = ty - mz;
  AL.sh.rotation.set(cur.ls + sw * 0.55 * A + Math.sin(t * 1.1) * 0.025 * (1 + stand), 0, cur.lz + br * 1.5 + 0.06 * A + shift * 0.03);
  AR.sh.rotation.set(cur.rs - sw * 0.55 * A + Math.sin(t * 1.3 + 1) * 0.025 * (1 + stand) + mz * Math.sin(tclock * 1.1) * 0.05, mz * -(0.3 + Math.sin(tclock * 1.6) * 0.07) + kz * Math.sin(tclock * 1.6) * 0.03, cur.rz - br * 1.5 - 0.06 * A - mz * 0.18 + shift * 0.03);
  AL.el.rotation.x = cur.le - (0.1 + Math.max(0, -sw) * 0.5) * A + ty * (Math.sin(tclock * 15) * 0.03 + Math.sin(tclock * 9.3) * 0.02) * (mz ? 0.4 : 1);
  AR.el.rotation.x = cur.re - (0.1 + Math.max(0, sw) * 0.5) * A + kz * (Math.sin(tclock * 13 + 1) * 0.03 + Math.sin(tclock * 7.7) * 0.02) + mz * (0.15 + Math.sin(tclock * 2.3) * 0.04);
  AL.hand.rotation.set(cur.lwx + ty * Math.max(0, Math.sin(tclock * 17)) * 0.12 * (mz ? 0.5 : 1) + Math.sin(t * 0.9) * 0.05 * stand, cur.wr * Math.PI / 2, 0.15 * A);
  AR.hand.rotation.set(cur.rwx + kz * Math.max(0, Math.sin(tclock * 19 + 2)) * 0.12 + mz * Math.sin(tclock * 3.1) * 0.05 + Math.sin(t * 0.8 + 1) * 0.05 * stand, -cur.wr * Math.PI / 2 + mz * Math.sin(tclock * 1.7) * 0.15, -0.15 * A);
  AL.fing.rotation.z = -(cur.gl + ty * Math.max(0, Math.sin(tclock * 13)) * 0.3 + Math.sin(t * 0.7) * 0.06); AR.fing.rotation.z = cur.gr + kz * Math.max(0, Math.sin(tclock * 11)) * 0.3 + mz * 0.25 + Math.sin(t * 0.6 + 1) * 0.06;
  // piernas: la rodilla se flexiona en la fase de vuelo
  LL.hp.rotation.x = cur.lh - sw * 0.45 * A; LR.hp.rotation.x = cur.rh + sw * 0.45 * A;
  LL.kn.rotation.x = cur.lk + (0.95 * Math.max(0, cs) + 0.08) * A + Math.max(0, shift) * 0.08;
  LR.kn.rotation.x = cur.rk + (0.95 * Math.max(0, -cs) + 0.08) * A + Math.max(0, -shift) * 0.08;
  // tobillos: pie plano en el apoyo, talón al contacto y punta al despegar
  LL.ft.rotation.x = -(LL.hp.rotation.x + LL.kn.rotation.x) * cur.fc + (0.35 * Math.max(0, cs) - 0.22 * Math.max(0, sw)) * A;
  LR.ft.rotation.x = -(LR.hp.rotation.x + LR.kn.rotation.x) * cur.fc + (0.35 * Math.max(0, -cs) - 0.22 * Math.max(0, -sw)) * A;
  charShadow.position.set(root.position.x, 0.003, root.position.z);
  charShadow.scale.setScalar(1 - Math.max(0, -cur.hy) * 0.8);
}

/* ---------- planificador asíncrono ---------- */
const timers = [], tweens = [];
const sleep = (s) => new Promise(r => timers.push({ t: s, r }));
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);   // smootherstep: velocidad y aceleración nulas en los extremos
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const tween = (dur, fn) => new Promise(r => tweens.push({ t: 0, dur, fn, r }));
let mover = null;
const OB_R = [[-1.62, -0.36, -1.52, -0.9], [-0.36, 0.1, -1.52, -1.06], [0.86, 1.62, -1.52, 0.1], [0.55, 0.83, -0.2, 0.08]];
const OB_C = [[0.6, 0.62, 0.17], [-1.18, 1.08, 0.21], [-1.44, -0.8, 0.09], [-1.47, -0.42, 0.15]];
const BODY = 0.11, GS = 0.08, GNX = Math.round((X1 - X0) / GS), GNZ = Math.round((Z1 - Z0) / GS);
function blocked(x, z) {
  if (x < X0 + 0.14 || x > X1 - 0.14 || z < Z0 + 0.14 || z > Z1 - 0.12) return true;
  for (const r of OB_R) if (x > r[0] - BODY && x < r[1] + BODY && z > r[2] - BODY && z < r[3] + BODY) return true;
  for (const c of OB_C) if (Math.hypot(x - c[0], z - c[1]) < c[2] + BODY) return true;
  if (where.v !== 'pc' && Math.hypot(x - chair.position.x, z - chair.position.z) < 0.2 + BODY) return true;
  return false;
}
function clearLine(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.03), sb = blocked(ax, az);
  for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (sb && Math.hypot(x - ax, z - az) < 0.2) continue; if (blocked(x, z)) return false; }
  return true;
}
function planPath(sx, sz, tx, tz) {
  if (clearLine(sx, sz, tx, tz) || blocked(tx, tz)) return [[tx, tz]];
  const ci = (x) => Math.max(0, Math.min(GNX - 1, Math.floor((x - X0) / GS))), cj = (z) => Math.max(0, Math.min(GNZ - 1, Math.floor((z - Z0) / GS)));
  const cx = (i) => X0 + (i + 0.5) * GS, cz = (j) => Z0 + (j + 0.5) * GS;
  const S = ci(sx) + cj(sz) * GNX, T = ci(tx) + cj(tz) * GNX;
  const g = new Float32Array(GNX * GNZ).fill(1e9), from = new Int32Array(GNX * GNZ).fill(-1), done = new Uint8Array(GNX * GNZ), open = [S]; g[S] = 0;
  const h = (k) => Math.hypot(cx(k % GNX) - tx, cz((k / GNX) | 0) - tz);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (g[open[i]] + h(open[i]) < g[open[bi]] + h(open[bi])) bi = i;
    const k = open.splice(bi, 1)[0]; if (k === T) break; if (done[k]) continue; done[k] = 1;
    const i = k % GNX, j = (k / GNX) | 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= GNX || nj >= GNZ) continue;
      const n = ni + nj * GNX; if (done[n] || (n !== T && blocked(cx(ni), cz(nj)))) continue;
      const ng = g[k] + Math.hypot(di, dj) * GS; if (ng < g[n]) { g[n] = ng; from[n] = k; open.push(n); }
    }
  }
  if (from[T] < 0) return [[tx, tz]];
  const cells = []; for (let k = T; k !== S && k >= 0; k = from[k]) cells.unshift([cx(k % GNX), cz((k / GNX) | 0)]);
  cells[cells.length - 1] = [tx, tz];
  const out = []; let px = sx, pz = sz, i = 0;                 // suavizado por línea de visión
  while (i < cells.length) { let j = cells.length - 1; while (j > i && !clearLine(px, pz, cells[j][0], cells[j][1])) j--; out.push(cells[j]); [px, pz] = cells[j]; i = j + 1; }
  return out;
}
const stepTo = (x, z, spd, final) => new Promise(r => { mover = { x, z, spd, r, final }; });
async function walkTo(x, z, spd = 0.8) { const path = planPath(root.position.x, root.position.z, x, z); for (let i = 0; i < path.length; i++) await stepTo(path[i][0], path[i][1], spd, i === path.length - 1); }
function moveRoot(o, dur) {
  const x0 = root.position.x, z0 = root.position.z, y0 = root.rotation.y, dy = o.yaw !== undefined ? wrap(o.yaw - y0) : 0;
  const c = o.chair ? { x: chair.position.x, z: chair.position.z, y: chair.rotation.y, dy: wrap(o.chair.yaw - chair.rotation.y) } : null;
  return tween(dur, (e) => {
    if (o.x !== undefined) root.position.x = x0 + (o.x - x0) * e; if (o.z !== undefined) root.position.z = z0 + (o.z - z0) * e;
    if (o.yaw !== undefined) { root.rotation.y = y0 + dy * e; turnErr = dy * (1 - e) * 0.8; }
    if (c) { chair.position.x = c.x + (o.chair.x - c.x) * e; chair.position.z = c.z + (o.chair.z - c.z) * e; chair.rotation.y = c.y + c.dy * e; }
  });
}
const turnTo = (yaw, dur = 0.4) => moveRoot({ yaw }, Math.max(dur, 0.25 + Math.abs(wrap(yaw - root.rotation.y)) / 2.6));
const faceYaw = (x, z) => Math.atan2(x - root.position.x, z - root.position.z);

function updateSim(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const r = timers[i].r; timers.splice(i, 1); r(); } }
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(ease(k)); if (k >= 1) { tweens.splice(i, 1); w.r(); } }
  tclock += dt;
  if (mover) {
    const dx = mover.x - root.position.x, dz = mover.z - root.position.z, d = Math.hypot(dx, dz);
    if (d < (mover.final ? 0.015 : 0.06)) { const r = mover.r; const fin = mover.final; mover = null; if (fin) walking = false; r(); }
    else {
      const want = Math.atan2(dx, dz), err = wrap(want - root.rotation.y); turnErr = err;
      // giro con inercia: acelera y frena (sin giros instantáneos)
      yawVel += (err * 22 - yawVel * 9) * Math.min(dt, 0.04); yawVel = Math.max(-3.2, Math.min(3.2, yawVel));
      root.rotation.y += yawVel * dt;
      if (Math.abs(err) < 0.4 || (walking && Math.abs(err) < 1.0)) {        // el torso orienta primero, luego avanza
        const brake = mover.final ? Math.sqrt(2 * 1.4 * d) : 9;            // frena suavemente al llegar
        const want_v = Math.min(mover.spd * (1 - Math.min(0.6, Math.abs(err))), brake);
        moveSpd += Math.max(-2.2 * dt, Math.min(1.6 * dt, want_v - moveSpd));
        const st = Math.min(d, Math.max(0.02 * dt, moveSpd) * dt); root.position.x += dx / d * st; root.position.z += dz / d * st; walking = true; phase += st / 0.74 * Math.PI * 2;
      } else { walking = false; moveSpd = Math.max(0, moveSpd - 2.5 * dt); }
    }
  } else { walking = false; moveSpd = 0; yawVel *= Math.max(0, 1 - dt * 8); turnErr *= Math.max(0, 1 - dt * 4); }
  // giros en el sitio: pequeños pasos para que los pies no patinen
  const dYaw = Math.abs(wrap(root.rotation.y - lastYaw)); lastYaw = root.rotation.y;
  if (!walking && where.v === 'floor' && cur.hy > -0.03 && dYaw > dt * 0.4) { turnStep = Math.min(1, turnStep + dt * 5); phase += dYaw * 2.4; } else turnStep = Math.max(0, turnStep - dt * 3);
  const ampT = walking ? Math.min(1, 0.25 + moveSpd / 0.8) : turnStep * 0.32;
  walkAmp += (ampT - walkAmp) * Math.min(1, dt * 6);
  if (walkAmp < 0.01) phase = Math.round(phase / Math.PI) * Math.PI;
}

/* ---------- poses ---------- */
const SIT_PC = { wr: 1, hy: -0.11, tl: 0.22, hx: -0.12, ls: -0.95, le: -0.75, lz: 0.16, rs: -0.95, re: -0.75, rz: -0.16, lh: -1.5, lk: 1.42, rh: -1.5, rk: 1.42, lwx: 0.35, rwx: 0.35, gl: 0.35, gr: 0.4 };
const where = { v: 'floor' };
const SPOTS = { deskSide: [-0.55, -0.62], fridge: [-0.2, -0.78], bedSide: [0.7, -0.42], rug: [-0.1, 0.4], watch: [-0.25, 0.5] };
const SEATPOS = { x: -0.98, z: -0.8 };
const CHAIR_FRONT = -0.7;      // punto donde se coloca antes de sentarse
let holdingCan = false;

async function sitPC() {
  await walkTo(...SPOTS.deskSide);
  // gira la silla hacia el escritorio y se coloca delante de ella
  await tween(0.5, (() => { const x0 = chair.position.x, z0 = chair.position.z, y0 = chair.rotation.y, dy = wrap(Math.PI - y0); return (e) => { chair.position.x = x0 + (SEATPOS.x - x0) * e; chair.position.z = z0 + (-0.48 - z0) * e; chair.rotation.y = y0 + dy * e; }; })());
  await walkTo(SEATPOS.x, CHAIR_FRONT);
  await turnTo(Math.PI, 0.45);
  // se sienta: inclina el torso, dobla las rodillas y baja hasta el asiento
  setPose({ hy: -0.06, tl: 0.38, hx: 0.1, lh: -0.7, lk: 1.0, rh: -0.7, rk: 1.0, ls: -0.3, rs: -0.3, le: -0.5, re: -0.5 }, 6);
  await moveRoot({ z: -0.56 }, 0.45);
  setPose({ ...SIT_PC, tl: 0.05, ls: -0.2, rs: -0.2, le: -0.9, re: -0.9, lwx: 0, rwx: 0, wr: 0.4 }, 6);
  await moveRoot({ z: -0.48 }, 0.4);
  // se acerca al escritorio junto con la silla
  where.v = 'pc';
  setPose({ ...SIT_PC, tl: 0.12 }, 5);
  await moveRoot({ x: SEATPOS.x, z: SEATPOS.z, yaw: Math.PI, chair: { x: SEATPOS.x, z: SEATPOS.z, yaw: Math.PI } }, 0.7);
  setPose(SIT_PC, 4);
}
async function leavePC() {
  typing = false;
  // empuja la silla hacia atrás
  setPose({ ...SIT_PC, tl: 0.1, ls: -0.5, rs: -0.5, le: -0.6, re: -0.6, wr: 0.6 }, 6);
  await moveRoot({ z: -0.5, chair: { x: SEATPOS.x, z: -0.5, yaw: Math.PI + rnd(-0.15, 0.15) } }, 0.6);
  // se inclina hacia delante, apoya las manos en los muslos y extiende las piernas
  setPose({ hy: -0.085, tl: 0.5, hx: 0.15, lh: -1.2, lk: 1.3, rh: -1.2, rk: 1.3, ls: -0.55, rs: -0.55, le: -0.5, re: -0.5 }, 7); await sleep(0.3);
  setPose({ hy: -0.04, tl: 0.32, hx: 0.08, lh: -0.55, lk: 0.75, rh: -0.55, rk: 0.75, ls: -0.25, rs: -0.25 }, 6);
  await moveRoot({ z: CHAIR_FRONT - 0.02 }, 0.45);
  // recupera el equilibrio
  setPose({ tl: -0.04, hx: -0.04, ls: 0.1, rs: 0.1 }, 6); where.v = 'floor'; await sleep(0.3);
  setPose({}, 5);
  await walkTo(-0.62, -0.7);
}
async function routinePC() {
  if (where.v !== 'pc') await sitPC();
  const total = rnd(4, 7.5); let el = 0;
  while (el < total) {
    const r = Math.random(), d = rnd(1.1, 2.0); el += d;
    if (r < 0.4) { typing = true; typeMode = 'keys'; setPose({ ...SIT_PC, hx: -0.12 + rnd(-0.06, 0.06), hw: rnd(-0.15, 0.15), tl: SIT_PC.tl + rnd(-0.05, 0.05) }, 4); }
    else if (r < 0.62) { typing = true; typeMode = 'mouse'; setPose({ ...SIT_PC, hx: -0.1 + rnd(-0.05, 0.05), hw: rnd(-0.2, 0.1), tt: -0.08, rs: -0.9, re: -0.8, rz: -0.28, tl: SIT_PC.tl - 0.03 }, 4); }
    else if (r < 0.74) { typing = false; setPose({ ...SIT_PC, tl: -0.12, hx: -0.15, ls: -2.7, le: -0.25, lz: 0.35, rs: -2.7, re: -0.25, rz: -0.35, wr: 0, gl: 0.0, gr: 0.0, lwx: 0, rwx: 0 }, 3); }   // estirarse en la silla
    else if (r < 0.87) { typing = false; setPose({ ...SIT_PC, hw: rnd(-0.6, 0.6), hz: rnd(-0.15, 0.15), tl: 0.02, ls: -0.35, le: -0.6, rs: -0.9 }, 3); }                // mirar alrededor
    else { typing = true; setPose({ ...SIT_PC, tl: 0.3, hx: -0.05, hz: 0.12 }, 3); }                                                                         // se acerca a la pantalla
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
  await turnTo(-Math.PI / 2, 0.55);                      // de espaldas a la cama
  if (holdingCan) { holdingCan = false; can.visible = false; }
  // se sienta en el borde: torso hacia delante, rodillas flexionadas, retrocede hasta el colchón
  setPose({ hy: -0.07, tl: 0.38, hx: 0.12, lh: -0.75, lk: 1.05, rh: -0.75, rk: 1.05, ls: -0.25, rs: -0.25 }, 6);
  await moveRoot({ x: 0.84 }, 0.5);
  const EDGE = { hy: -0.095, tl: -0.04, hx: -0.02, ls: -0.35, le: -0.5, lz: 0.1, rs: -0.35, re: -0.5, rz: -0.1, lh: -1.45, lk: 1.25, rh: -1.45, rk: 1.25, wr: 0.5, lwx: 0.2, rwx: 0.2 };
  setPose(EDGE, 5);
  await moveRoot({ x: 0.97 }, 0.5); where.v = 'bed';
  if (mode === 'lie') {                                    // se recuesta a lo largo de la cama
    setPose({ ...EDGE, tl: -0.4 }, 4);
    await moveRoot({ x: bcx, z: -0.6, yaw: Math.PI }, 1.1);
  }
  const total = rnd(4, 7); let el = 0;
  while (el < total) {
    const d = rnd(1.1, 2); el += d; const r = Math.random();
    if (mode === 'lie') setPose({ fc: 0.1, hy: -0.09, tl: -1.45 + rnd(-0.05, 0.05), hx: 0.55 + rnd(-0.1, 0.15), hw: rnd(-0.4, 0.4), ls: -2.6, le: -1.2, lz: 0.5, rs: r < 0.5 ? -2.6 : -0.3, re: r < 0.5 ? -1.2 : -0.2, rz: -0.5, lh: -1.45, lk: 0.1 + rnd(0, 0.5), rh: -1.5, rk: 0.08, wr: 0 }, 2.5);
    else if (r < 0.45) setPose({ ...EDGE, hw: rnd(-0.5, 0.5), lk: 1.25 + rnd(-0.25, 0.15), rk: 1.25 + rnd(-0.15, 0.25) }, 3);                          // balancea las piernas
    else if (r < 0.7) setPose({ ...EDGE, tl: -0.25, hx: -0.2, ls: 0.5, le: -0.2, lz: 0.4, rs: 0.5, re: -0.2, rz: -0.4, wr: 0 }, 3);                     // se apoya hacia atrás
    else if (r < 0.85) setPose({ ...EDGE, hx: -0.18, ls: -2.8, le: -0.2, lz: 0.3, rs: -2.8, re: -0.2, rz: -0.3, gl: 0, gr: 0 }, 3);                       // se estira
    else setPose({ ...EDGE, tl: 0.25, hx: 0.25, ls: -0.6, le: -1.0, rs: -0.6, re: -1.0 }, 3);                                                                 // mira al suelo
    await sleep(d);
  }
  if (mode === 'lie') { setPose({ ...EDGE, tl: -0.3 }, 4); await moveRoot({ x: 0.97, z: -0.42, yaw: -Math.PI / 2 }, 1.0); }
  // se levanta: inclina el torso, empuja con las manos y extiende las piernas
  setPose({ ...EDGE, tl: 0.5, hx: 0.15, ls: -0.2, rs: -0.2, le: -0.3, re: -0.3 }, 7); await sleep(0.3);
  setPose({ hy: -0.04, tl: 0.3, lh: -0.5, lk: 0.7, rh: -0.5, rk: 0.7 }, 6);
  await moveRoot({ x: SPOTS.bedSide[0] }, 0.5);
  setPose({ tl: -0.04 }, 6); where.v = 'floor'; await sleep(0.25); setPose({}, 5);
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
    if (r < 0.4) { setPose({ ls: -2.9, rs: -2.9, lz: 0.3, rz: -0.3, tl: -0.15, hx: -0.3, le: -0.1, re: -0.1, gl: 0, gr: 0, hy: 0.01 }, 3); await sleep(rnd(1.1, 1.6)); setPose({ tt: 0.35, ls: -2.6, rs: -2.6, lz: 0.4, rz: -0.4 }, 3); await sleep(0.6); setPose({ tt: -0.35, ls: -2.6, rs: -2.6, lz: 0.4, rz: -0.4 }, 3); await sleep(0.6); setPose({}, 3); }
    else if (r < 0.7) { for (let k = 0; k < 3; k++) { setPose({ hw: rnd(-0.8, 0.8), hx: rnd(-0.1, 0.15) }, 3); await sleep(rnd(0.4, 0.8)); } setPose({}, 3); }
    else { setPose({ tt: 0.25, ls: -0.3, rs: 0.2, hw: -0.3 }, 3); await sleep(0.5); setPose({ tt: -0.25, ls: 0.2, rs: -0.3, hw: 0.3 }, 3); await sleep(0.5); setPose({}, 3); }
    await sleep(rnd(0.1, 0.4));
  }
}

async function routineFridgeRun() { await routineFridge(); await routinePC(); }
const ACTS = { fridgeRun: [routineFridgeRun, 2.2], pc: [routinePC, 2.6], bedSit: [() => routineBed('sit'), 1.5], bedLie: [() => routineBed('lie'), 1.0], fridge: [routineFridge, 1.4], watch: [routineWatch, 1.6], idle: [routineIdle, 2.2] };
let lastAct = '', last2 = '';
async function life() {
  if (Q.get('script')) {            // guion fijo para el video en bucle: empieza y termina escribiendo en la PC
    where.v = 'pc'; chair.position.set(SEATPOS.x, 0, SEATPOS.z); chair.rotation.y = Math.PI;
    root.position.set(SEATPOS.x, 0, SEATPOS.z); root.rotation.y = Math.PI; lastYaw = Math.PI;
    cur = { ...P0, ...SIT_PC }; tgt = { ...cur }; for (const k in vel) vel[k] = 0; typing = true; typeMode = 'keys';
    await sleep(3);
    await routineFridge(); await routineBed('sit'); await routineWatch(); await routineIdle();
    await sitPC(); typing = true; typeMode = 'keys'; setPose(SIT_PC, 4);
    globalThis.__done = true; return;
  }
  if (Q.get('still')) { root.position.set(0, 0, 0.6); root.rotation.y = 0; setPose({}, 8); return; }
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
  if (Q.get('cam')) { const c = Q.get('cam').split(',').map(Number); camera.clearViewOffset(); camera.fov = 30; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); camera.updateProjectionMatrix(); }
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
root.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
mergeGroup(root); mergeGroup(chair); mergeGroup(door); fans.forEach(mergeGroup);
mergeStatic();

/* ============================================================
   BUCLE
   ============================================================ */
let last = performance.now(), tsec = 0, accM = 0, accP = 0, frameAvg = 16, lowT = 0, running = true, shadowTick = 0;
fitCamera();
function step(dt) {
  tsec += dt;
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
}
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000) * SPEED; last = now;
  step(dt);
  renderer.render(scene, camera);
  const real = (now - (frame.p || now)) / 1000; frame.p = now;
  frameAvg += (real * 1000 - frameAvg) * 0.05;
  if (frameAvg > 26) lowT += real; else lowT = 0;
  if (lowT > 2 && pixelRatio > 0.8) { pixelRatio = Math.max(0.8, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); fitCamera(); lowT = 0; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } });
if (Q.get('cap')) globalThis.__advance = (sec) => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(sec / n); renderer.render(scene, camera); };   // captura de fotogramas exactos
else requestAnimationFrame(frame);
life();
const ld = document.getElementById('loader'); setTimeout(() => ld && ld.classList.add('hide'), 300);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

if (Q.get('debug')) setInterval(() => { let p = document.getElementById('dbg'); if (!p) { p = document.createElement('pre'); p.id = 'dbg'; p.style.display = 'none'; document.body.appendChild(p); } p.textContent = (globalThis.__log || []).join('\n'); }, 300);
