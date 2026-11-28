import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

/* ============================================================
   Dormitorio Gamer 3D — escena Three.js con personita autónoma
   ============================================================ */

const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
const maxPR = Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
let pixelRatio = isMobile ? Math.min(maxPR, 1.0) : Math.min(maxPR, 1.25);   // arranca ligero y sube si hay margen
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;   // se actualiza manualmente (1 de cada 2 cuadros)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x24242b);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

const W = 4, D = 3.6, H = 2.45;           // cuarto: x ±2, z ±1.8, alto 2.45
const SEAT = 0.36, DESK = 0.62, BED = 0.39;

/* ---------- utilidades ---------- */
const VIOLET = 0x8b5cf6, VIOLET2 = 0x7c4dff;
const matCache = new Map();
function mat(color, rough = 0.6, metal = 0, extra = {}) {      // materiales reutilizados
  if (extra.bumpMap && !extra.keepBump) { extra = { ...extra }; delete extra.bumpMap; delete extra.bumpScale; }
  if (extra.keepBump) { extra = { ...extra }; delete extra.keepBump; extra.keepBump = undefined; delete extra.keepBump; }
  const key = [color, rough, metal, ...Object.entries(extra).map(([k, v]) => k + ':' + (v && v.uuid ? v.uuid : v))].join('|');
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.6, ...extra }); matCache.set(key, m); }
  return m;
}
function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noise(ctx, w, h, n, a, size = 2) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() * 255 | 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${a})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}
const sh = (o, c = true, r = true) => { o.castShadow = c; o.receiveShadow = r; return o; };
function box(w, h, d, m, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); if (shadow) sh(o); parent.add(o); return o;
}
function rbox(w, h, d, r, m, x = 0, y = 0, z = 0, parent = scene, seg = 3) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg >= 6 ? 3 : seg >= 4 ? 2 : 1, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), m);
  o.position.set(x, y, z); sh(o); parent.add(o); return o;
}
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, parent = scene, seg = 20) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z); sh(o); parent.add(o); return o;
}
function sphere(r, m, x, y, z, parent, sx = 1, sy = 1, sz = 1, seg = 16) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * 0.75), m);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); sh(o); parent.add(o); return o;
}
const glowCache = new Map(), ledCache = new Map();
const glowMat = (color, opacity) => { const k = color + '|' + opacity; let m = glowCache.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); m.userData.mergeOK = true; glowCache.set(k, m); } return m; };
const ledMat = (c) => { let m = ledCache.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); ledCache.set(c, m); } return m; };
function led(w, h, d, x, y, z, color = VIOLET, parent = scene, halo = 3) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ledMat(color)));
  const k = halo * 0.012;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w + (w > d * 2 ? 0 : k), h + (h > w * 2 ? 0 : k), d + (d > w * 2 ? 0 : k)), glowMat(color, 0.12)));
  parent.add(g); return g;
}

/* ---------- entorno para reflejos ---------- */
{
  const pm = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene(); es.background = new THREE.Color(0x1a1822);
  const panel = (c, i, x, y, z, sx, sy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(0x8b5cf6, 2, -5, 3, 0, 9, 1.2); panel(0x8b5cf6, 2, 5, 3, 0, 9, 1.2); panel(0xffffff, 5, 0, 5, 2, 6, 3); panel(0xffffff, 2.5, 0, 1.5, 5, 8, 3); panel(0x7c4dff, 3, 0, 1, -5, 8, 2);
  scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
}

/* ---------- iluminación ---------- */
// Luces dinámicas limitadas: hemisfera + foco principal (única sombra) + relleno + 2 violetas + pantalla
scene.add(new THREE.HemisphereLight(0xb4b4c4, 0x4a4a58, 1.35));
const keyLight = new THREE.SpotLight(0xfff6ee, 26, 16, 1.2, 0.9, 2);
keyLight.position.set(0.1, 2.3, 2.4); keyLight.target.position.set(0, 0.8, -0.6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(isMobile ? 768 : 1536, isMobile ? 768 : 1536);
keyLight.shadow.bias = -0.0005; keyLight.shadow.normalBias = 0.02; keyLight.shadow.radius = 3;
keyLight.shadow.camera.near = 0.8; keyLight.shadow.camera.far = 8;
scene.add(keyLight, keyLight.target);
const vL1 = new THREE.PointLight(0x7c4dff, 1.6, 4.5, 2); vL1.position.set(-1.75, 2.2, 0.1); scene.add(vL1);
const vL2 = new THREE.PointLight(0x7c4dff, 1.6, 4.5, 2); vL2.position.set(1.75, 2.2, -0.3); scene.add(vL2);
const monLight = new THREE.PointLight(0x9d7bff, 1.8, 2.4, 2); monLight.position.set(0.82, 0.95, -1.3); scene.add(monLight);
const fridgeLight = { intensity: 0 };                       // controla el brillo interior del refri (sin luz extra)

/* ---------- cascarón ---------- */
const plaster = canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#85858f'; c.fillRect(0, 0, w, h); noise(c, w, h, 20000, 0.025, 3); noise(c, w, h, 300, 0.03, 10);
}, [2.5, 1.5]);
const wallMat = mat(0xffffff, 0.95, 0, { emissive: 0x17171d, map: plaster, bumpMap: plaster, bumpScale: 0.8, envMapIntensity: 0.25 });
box(W + 0.16, H + 0.16, 0.08, wallMat, 0, H / 2, -1.84, scene, false).receiveShadow = true;
box(0.08, H + 0.16, D + 1.8, wallMat, -2.04, H / 2, 0.9, scene, false).receiveShadow = true;
box(0.08, H + 0.16, D + 1.8, wallMat, 2.04, H / 2, 0.9, scene, false).receiveShadow = true;
box(W + 0.16, 0.08, D + 1.8, mat(0x55555f, 0.9, 0, { emissive: 0x1c1c24 }), 0, H + 0.04, 0.9, scene, false).receiveShadow = true;

const floorTex = canvasTex(1024, 1024, (c, w, h) => {
  c.fillStyle = '#34343b'; c.fillRect(0, 0, w, h);
  const n = 10, ph = h / n;
  for (let i = 0; i < n; i++) {
    const cutA = Math.random() * w;
    for (const [x0, x1] of [[0, cutA], [cutA, w]]) {
      const v = 54 + Math.random() * 26 | 0;
      c.fillStyle = `rgb(${v},${v},${v + 8})`; c.fillRect(x0 + 1, i * ph + 1.5, x1 - x0 - 2, ph - 3);
      for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .07})`; c.fillRect(x0 + Math.random() * (x1 - x0), i * ph + 3 + Math.random() * (ph - 6), 40 + Math.random() * 220, 1 + Math.random()); }
    }
  }
}, [1.6, 1.6]);
const floorMat = mat(0xe0e0e4, 0.38, 0.05, { keepBump: 1, map: floorTex, bumpMap: floorTex, bumpScale: 0.5, envMapIntensity: 0.3 });
const floor = box(W, 0.08, D + 1.8, floorMat, 0, -0.04, 0.9, scene, false); floor.receiveShadow = true;
const skirt = mat(0x0e0e12, 0.45, 0.1);
rbox(W, 0.1, 0.035, 0.01, skirt, 0, 0.05, -1.78, scene, 2);
rbox(0.035, 0.1, D, 0.01, skirt, -1.98, 0.05, 0, scene, 2);
rbox(0.035, 0.1, D, 0.01, skirt, 1.98, 0.05, 0, scene, 2);
// moldura perimetral blanca arriba (cornisa)
const crown = mat(0xe8e8ee, 0.5);
box(W, 0.05, 0.05, crown, 0, H - 0.025, -1.775, scene, false); box(0.05, 0.05, D, crown, -1.975, H - 0.025, 0, scene, false); box(0.05, 0.05, D, crown, 1.975, H - 0.025, 0, scene, false);
// LED perimetral del techo
led(W - 0.1, 0.018, 0.018, 0, H - 0.06, -1.76, VIOLET); led(0.018, 0.018, D - 0.1, -1.96, H - 0.06, 0, VIOLET); led(0.018, 0.018, D - 0.1, 1.96, H - 0.06, 0, VIOLET);
// luces empotradas en el techo
for (const [x, z] of [[-1.1, -0.6], [1.1, -0.6], [-1.1, 1.0], [1.1, 1.0]]) { cyl(0.09, 0.09, 0.02, mat(0xdddde4, 0.4), x, H - 0.01, z, scene, 24); const l = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), ledMat(0xfff4e6)); l.rotation.x = Math.PI / 2; l.position.set(x, H - 0.022, z); scene.add(l); }
// oclusión ambiental falsa en esquinas
{
  const t = canvasTex(8, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 64); });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  const strip = (w, h, x, y, z, rx, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); scene.add(p); };
  strip(W, 0.35, 0, 0.175, -1.795, 0, 0); strip(D, 0.35, -1.995, 0.175, 0, 0, Math.PI / 2); strip(D, 0.35, 1.995, 0.175, 0, 0, -Math.PI / 2);
  strip(W, 0.3, 0, H - 0.15, -1.795, Math.PI, 0); strip(D, 0.3, -1.995, H - 0.15, 0, Math.PI, Math.PI / 2); strip(D, 0.3, 1.995, H - 0.15, 0, Math.PI, -Math.PI / 2);
  const m2 = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.4, H), m2); f.position.set(-1.8, H / 2, -1.795 + 0.001); f.rotation.z = Math.PI / 2; scene.add(f); f.visible = false;
}

/* ---------- alfombra circular bola 8 (pelo corto) ---------- */
{
  const tex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#121216'; c.beginPath(); c.arc(512, 512, 512, 0, 7); c.fill();
    c.fillStyle = '#dcdade'; c.beginPath(); c.arc(512, 512, 372, 0, 7); c.fill();
    c.fillStyle = '#121216'; c.font = 'bold 480px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('8', 512, 552);
    for (let i = 0; i < 60000; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 508, x = 512 + Math.cos(a) * r, y = 512 + Math.sin(a) * r, l = 3 + Math.random() * 5;
      c.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.22)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a + 1.6) * l, y + Math.sin(a + 1.6) * l); c.stroke();
    }
  });
  const rugM = mat(0xffffff, 1, 0, { keepBump: 1, map: tex, bumpMap: tex, bumpScale: 1.6, envMapIntensity: 0.08 });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.022, 96), [mat(0x121216, 1), rugM, mat(0x121216, 1)]);
  rug.position.set(0, 0.011, 0.3); tex.center.set(0.5, 0.5); tex.rotation = Math.PI / 2; sh(rug, false, true); scene.add(rug);
}

/* ---------- textiles ---------- */
const weave = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#8a8a94'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(i, 0, 2, h); c.fillRect(0, i, w, 2); }
  noise(c, w, h, 9000, 0.1);
}, [3, 3]);
const knit = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#d4d4da'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + 4, y); c.lineTo(x + 8, y + 8); c.lineTo(x + 4, y + 5); c.fill(); }
  noise(c, w, h, 5000, 0.06);
}, [2, 2]);
function foldGeo(g, droopX, droopZ, amp, seed) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ex = Math.max(0, Math.abs(x) - droopX), ez = Math.max(0, z - droopZ);
    if (y < 0 || true) y -= (ex * ex * 6 + ez * ez * 3) * (y < 0 ? 1 : 0.9);
    y += amp * (Math.sin(x * 9 + seed) * Math.cos(z * 6 + seed * 2) + 0.5 * Math.sin(z * 17 + x * 5 + seed));
    p.setY(i, y);
  }
  g.computeVertexNormals(); return g;
}

/* ---------- cama individual detallada ---------- */
const bedG = new THREE.Group(); scene.add(bedG);
{
  const bx = -1.5;
  const blk = mat(0x15151a, 0.45, 0.25), wood = mat(0x3b3a40, 0.6);
  rbox(0.96, 0.14, 2.04, 0.025, blk, bx, 0.12, -0.8, bedG);                              // plataforma
  for (const [dx, dz] of [[-0.42, -1.75], [0.42, -1.75], [-0.42, 0.12], [0.42, 0.12]]) cyl(0.03, 0.025, 0.06, mat(0x888892, 0.3, 0.9), bx + dx, 0.03, dz, bedG, 16);
  rbox(0.92, 0.2, 1.98, 0.07, mat(0xdcdce2, 0.95, 0, { map: weave, color: 0xe6e6ec }), bx, 0.29, -0.8, bedG, 6);   // colchón + sábana
  // cabecera tapizada con canales
  const upH = mat(0x2b2a32, 0.92, 0, { map: weave, color: 0x4a4953 });
  rbox(1.02, 0.95, 0.07, 0.03, blk, bx, 0.62, -1.775, bedG);
  for (let i = 0; i < 6; i++) rbox(0.14, 0.78, 0.07, 0.04, upH, bx - 0.4 + i * 0.16, 0.66, -1.72, bedG, 4);
  led(0.9, 0.014, 0.014, bx, 1.1, -1.7, VIOLET, bedG, 2);
  // edredón con caída y arrugas
  const duv = new THREE.Mesh(foldGeo(new THREE.BoxGeometry(1.02, 0.07, 1.5, 42, 3, 60), 0.42, 0.62, 0.004, 1.3), mat(0xffffff, 1, 0, { map: weave, color: 0x4b4a56, bumpMap: weave, bumpScale: 1.2, envMapIntensity: 0.1 }));
  duv.position.set(bx, 0.43, -0.45); sh(duv); bedG.add(duv);
  // manta tejida doblada al pie
  const thr = new THREE.Mesh(foldGeo(new THREE.BoxGeometry(0.96, 0.035, 0.42, 30, 2, 14), 0.43, 0.15, 0.005, 4.1), mat(0xffffff, 1, 0, { map: knit, color: 0xdadae0, bumpMap: knit, bumpScale: 1.5, envMapIntensity: 0.1 }));
  thr.position.set(bx, 0.495, -0.05); thr.rotation.y = 0.06; sh(thr); bedG.add(thr);
  // almohadas infladas
  const pilM = mat(0xffffff, 0.95, 0, { map: weave, color: 0xcfcfd8, envMapIntensity: 0.1 });
  for (const [dx, z, s, ry, y] of [[-0.1, -1.55, 1, 0.05, 0.5], [0.16, -1.56, 0.95, -0.08, 0.5], [0.02, -1.38, 0.72, 0.02, 0.58]]) {
    const g = new RoundedBoxGeometry(0.6 * s, 0.15 * s, 0.38 * s, 5, 0.06);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (0.3 * s), z2 = p.getZ(i) / (0.19 * s); p.setY(i, p.getY(i) * (1.2 - 0.4 * (x * x + z2 * z2) * 0.5)); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, pilM); m.position.set(bx + dx, y, z); m.rotation.y = ry; sh(m); bedG.add(m);
  }
  led(0.9, 0.012, 0.012, bx, 0.045, 0.2, VIOLET, bedG, 2); led(0.012, 0.012, 1.95, -1.025, 0.045, -0.8, VIOLET, bedG, 2);
  // mesa de noche con lámpara
  const ns = new THREE.Group(); ns.position.set(-0.78, 0, -1.55); bedG.add(ns);
  rbox(0.42, 0.04, 0.42, 0.012, mat(0x0d0d10, 0.35, 0.2), 0, 0.46, 0, ns); rbox(0.4, 0.34, 0.4, 0.012, mat(0x1b1b21, 0.55), 0, 0.27, 0, ns);
  rbox(0.34, 0.12, 0.012, 0.005, mat(0x0d0d10, 0.4), 0, 0.33, 0.205, ns); box(0.1, 0.012, 0.012, mat(0xaaaab2, 0.3, 0.9), 0, 0.33, 0.215, ns);
  for (const sx of [-1, 1]) cyl(0.015, 0.012, 0.1, mat(0x888892, 0.3, 0.9), sx * 0.17, 0.05, 0.17, ns, 12), cyl(0.015, 0.012, 0.1, mat(0x888892, 0.3, 0.9), sx * 0.17, 0.05, -0.17, ns, 12);
  cyl(0.07, 0.08, 0.012, mat(0x0d0d10, 0.4, 0.4), 0, 0.486, 0, ns); cyl(0.01, 0.01, 0.2, mat(0x0d0d10, 0.4, 0.5), 0, 0.59, 0, ns, 10);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.15, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf1ecff, emissive: 0xcdbfff, emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 })); shade.position.set(0, 0.7, 0); ns.add(shade);
}

/* ---------- paneles acústicos, repisas ---------- */
const feltTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#34343a'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 16) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(i, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(i + 3, 0, 2, h); }
  noise(c, w, h, 14000, 0.14);
});
const feltMat = mat(0xffffff, 1, 0, { map: feltTex, bumpMap: feltTex, bumpScale: 1.4, envMapIntensity: 0.12 });
function panel(w, h, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  rbox(w, h, 0.05, 0.012, feltMat, 0, 0, 0.025, g, 2);
  led(w * 0.9, 0.012, 0.01, 0, -h / 2 - 0.014, 0.045, VIOLET2, g, 2);
  scene.add(g); return g;
}
for (const x of [-1.78, -1.5, -1.22]) panel(0.25, 0.8, x, 1.55, -1.78);
panel(0.5, 0.5, 1.975, 1.55, 0.2, -Math.PI / 2); panel(0.5, 0.5, 1.975, 1.55, 0.78, -Math.PI / 2); panel(0.5, 0.5, 1.975, 0.97, 0.2, -Math.PI / 2); panel(0.5, 0.5, 1.975, 0.97, 0.78, -Math.PI / 2);
const shelfM = mat(0x0d0d10, 0.4, 0.15);
function shelf(w, x, y, z = -1.7, d = 0.2, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  rbox(w, 0.035, d, 0.01, shelfM, 0, 0, 0, g, 2);
  led(w * 0.94, 0.01, 0.012, 0, -0.024, d / 2 - 0.02, VIOLET, g, 2);
  scene.add(g); return g;
}

/* ---------- accesorios ---------- */
function makeController(color = 0xeeeef2) {
  const g = new THREE.Group();
  const m = mat(color, 0.35, 0, { envMapIntensity: 0.9 }), dk = mat(0x131318, 0.4);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.035, 0.09, 4, 0.016), m); g.add(body);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.065, 6, 14), m);
    grip.position.set(s * 0.068, -0.012, 0.045); grip.rotation.set(0.25, 0, s * 0.18); g.add(grip);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.014, 16), dk); st.position.set(s * 0.034, 0.02, 0.02); g.add(st);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), dk); cap.scale.y = 0.5; cap.position.set(s * 0.034, 0.028, 0.02); g.add(cap);
  }
  for (const [x, z] of [[0.045, -0.015], [0.06, 0.0], [0.045, 0.015], [0.03, 0.0]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), dk); b.position.set(x * 1.0 + 0.012, 0.019, z - 0.02); g.add(b); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.004, 0.01), ledMat(VIOLET)); bar.position.set(0, 0.019, -0.04); g.add(bar);
  const tp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.003, 0.03), dk); tp.position.set(0, 0.019, -0.005); g.add(tp);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function makeHeadphones(parent, scale = 1) {
  const m = mat(0x101014, 0.4, 0.25), pad = mat(0x2a2a31, 0.9);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 10, 40, Math.PI), m); band.scale.setScalar(scale); sh(band); parent.add(band);
  const cush = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 40, Math.PI * 0.7), pad); cush.scale.setScalar(scale); cush.rotation.z = Math.PI * 0.15; cush.position.z = 0; parent.add(cush);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 28), m); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.17 * scale, 0, 0); sh(cup); parent.add(cup);
    const cp = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 10, 28), pad); cp.rotation.y = Math.PI / 2; cp.position.set(s * 0.147 * scale, 0, 0); parent.add(cp);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 6, 24), ledMat(VIOLET)); ring.rotation.y = Math.PI / 2; ring.position.set(s * 0.192 * scale, 0, 0); parent.add(ring);
  }
}
function makeSpeaker(h = 0.22, w = 0.12, d = 0.13) {
  const g = new THREE.Group(); const m = mat(0x0f0f13, 0.45, 0.1);
  rbox(w, h, d, 0.012, m, 0, h / 2, 0, g);
  for (const [y, r] of [[h * 0.33, w * 0.34], [h * 0.8, w * 0.16]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 8, 28), mat(0x3a3a44, 0.3, 0.8)); ring.position.set(0, y, d / 2 + 0.001); g.add(ring);
    const cone = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), mat(0x1c1c22, 0.6)); cone.rotation.x = Math.PI / 2; cone.scale.z = 0.5; cone.position.set(0, y, d / 2 - 0.004); g.add(cone);
    const dust = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 12, 8), mat(0x0a0a0d, 0.5)); dust.scale.z = 0.6; dust.position.set(0, y, d / 2 + 0.004); g.add(dust);
  }
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 10), ledMat(VIOLET)); dot.position.set(w * 0.36, h * 0.07, d / 2 + 0.002); g.add(dot);
  return g;
}
function makeConsole() {
  const g = new THREE.Group();
  const w = mat(0xf2f2f6, 0.35), b = mat(0x0b0b0e, 0.3);
  rbox(0.1, 0.34, 0.24, 0.02, w, 0, 0.17, 0, g, 4);
  const side = rbox(0.108, 0.3, 0.2, 0.025, b, 0, 0.17, 0, g, 4); side.scale.x = 0.7;
  rbox(0.004, 0.28, 0.1, 0.002, ledMat(VIOLET), 0.054, 0.17, 0, g, 1);
  rbox(0.15, 0.02, 0.26, 0.008, b, 0, 0.01, 0, g, 2);
  return g;
}
{
  const s1 = shelf(1.2, -0.45, 1.4, -1.7);
  const c = makeController(0xeeeef2); c.position.set(-0.78, 0.04, 0.0); c.rotation.y = 0.2; s1.add(c);
  const cs = makeConsole(); cs.position.set(-0.25, 0.0175, 0); s1.add(cs);
  const sp = makeSpeaker(0.24, 0.13, 0.13); sp.position.set(0.08, 0.0175, 0); s1.add(sp);
  const s2 = shelf(1.15, 0.85, 1.25, -1.7);
  const st = new THREE.Group(); st.position.set(0.15, 0.0175, 0); s2.add(st);
  cyl(0.065, 0.075, 0.014, mat(0x0d0d10, 0.35, 0.4), 0, 0.007, 0, st);
  cyl(0.012, 0.012, 0.2, mat(0x0d0d10, 0.35, 0.4), 0, 0.1, 0, st);
  const hp = new THREE.Group(); hp.position.set(0, 0.25, 0); hp.scale.setScalar(0.66); makeHeadphones(hp); st.add(hp);
  const sp2 = makeSpeaker(0.18, 0.11, 0.12); sp2.position.set(-0.38, 0.0175, 0); s2.add(sp2);
  const sp3 = makeSpeaker(0.18, 0.11, 0.12); sp3.position.set(0.45, 0.0175, 0); s2.add(sp3);
  // tablero perforado + controles colgados
  const peg = canvasTex(256, 256, (c2, w, h) => {
    c2.fillStyle = '#26262c'; c2.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c2.fillStyle = '#08080a'; c2.beginPath(); c2.arc(x, y, 3.4, 0, 7); c2.fill(); c2.fillStyle = 'rgba(255,255,255,.08)'; c2.beginPath(); c2.arc(x - 1, y - 1, 3.4, 0, 7); c2.stroke(); }
  }, [2, 2]);
  const pg = new THREE.Group(); pg.position.set(1.975, 1.3, -0.9); pg.rotation.y = -Math.PI / 2; scene.add(pg);
  rbox(0.85, 0.65, 0.025, 0.01, mat(0xffffff, 0.7, 0.1, { map: peg, bumpMap: peg, bumpScale: 1 }), 0, 0, 0.0125, pg, 2);
  led(0.85, 0.01, 0.01, 0, -0.34, 0.03, VIOLET, pg, 2);
  const pc = makeController(0xf1f1f4); pc.position.set(-0.2, 0.05, 0.06); pc.rotation.set(-Math.PI / 2 + 0.1, 0, 0); pg.add(pc);
  const pc2 = makeController(0x1a1a20); pc2.position.set(0.2, 0.05, 0.06); pc2.rotation.set(-Math.PI / 2 + 0.1, 0, 0.1); pg.add(pc2);
  for (const x of [-0.2, 0.2]) { const hk = cyl(0.004, 0.004, 0.05, mat(0xaaaab2, 0.3, 0.9), x, 0.15, 0.04, pg, 8); hk.rotation.x = Math.PI / 2; }
  const shl = shelf(0.8, 0, -0.5, 0.2, 0.2, 0); pg.add(shl); shl.position.set(0, -0.48, 0.12);
  const hp2 = new THREE.Group(); hp2.position.set(0.0, 0.1, 0); hp2.scale.setScalar(0.55); makeHeadphones(hp2); shl.add(hp2);
  const gl = new THREE.Group(); gl.position.set(0.28, 0.0175, 0); shl.add(gl);
  rbox(0.14, 0.1, 0.1, 0.02, mat(0x131318, 0.4), 0, 0.05, 0, gl, 3);
}
// barra de luz vertical (torre LED) entre la cama y el escritorio
{
  const g = new THREE.Group(); g.position.set(-0.28, 0, -1.7); scene.add(g);
  rbox(0.2, 0.03, 0.16, 0.012, mat(0x0d0d10, 0.35, 0.3), 0, 0.015, 0, g, 2);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 20), new THREE.MeshBasicMaterial({ color: 0xe7e0ff, toneMapped: false })); tube.position.y = 0.83; g.add(tube);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 16), glowMat(0x8b5cf6, 0.16)); halo.position.y = 0.83; g.add(halo);
}
// puf negro a la derecha
{
  const g = new THREE.Group(); g.position.set(1.5, 0, 0.95); scene.add(g);
  const f = mat(0x1a1a20, 0.95, 0, { map: weave, color: 0x55555f });
  const body = cyl(0.23, 0.24, 0.3, f, 0, 0.17, 0, g, 40); body.geometry = new THREE.CylinderGeometry(0.23, 0.24, 0.3, 40);
  const top = sphere(0.23, f, 0, 0.3, 0, g, 1, 0.18, 1, 32);
  const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.006, 8, 48), ledMat(VIOLET)); pipe.rotation.x = Math.PI / 2; pipe.position.y = 0.03; g.add(pipe);
}

/* ---------- escritorio / setup completo ---------- */
const deskG = new THREE.Group(); scene.add(deskG);
const screenCanvas = document.createElement('canvas'); screenCanvas.width = 256; screenCanvas.height = 160;
const sctx = screenCanvas.getContext('2d');
const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.generateMipmaps = false; screenTex.minFilter = THREE.LinearFilter;
const fans = [];
{
  const topTex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#26262c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .08})`; c.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2); } });
  rbox(1.3, 0.04, 0.7, 0.015, mat(0xffffff, 0.35, 0.1, { map: topTex, envMapIntensity: 0.8 }), 0.8, DESK - 0.02, -1.45, deskG, 4);
  const steel = mat(0x0b0b0e, 0.35, 0.7);
  for (const x of [0.2, 1.4]) { rbox(0.035, DESK - 0.04, 0.035, 0.01, steel, x, (DESK - 0.04) / 2, -1.15, deskG, 2); rbox(0.035, DESK - 0.04, 0.035, 0.01, steel, x, (DESK - 0.04) / 2, -1.75, deskG, 2); box(0.03, 0.03, 0.6, steel, x, 0.06, -1.45, deskG); box(0.03, 0.03, 0.6, steel, x, DESK - 0.06, -1.45, deskG); }
  box(1.2, 0.2, 0.015, steel, 0.8, DESK - 0.16, -1.78, deskG);
  led(1.26, 0.012, 0.012, 0.8, DESK - 0.045, -1.11, VIOLET, deskG, 2); led(0.012, 0.012, 0.66, 0.17, DESK - 0.045, -1.45, VIOLET, deskG, 2); led(0.012, 0.012, 0.66, 1.43, DESK - 0.045, -1.45, VIOLET, deskG, 2);
  // mousepad XL
  const mpT = canvasTex(512, 192, (c, w, h) => { c.fillStyle = '#0b0b0e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7c4dff'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16); c.setLineDash([8, 6]); c.strokeStyle = '#555'; c.lineWidth = 1; c.strokeRect(14, 14, w - 28, h - 28); noise(c, w, h, 7000, 0.07); c.setLineDash([]); c.fillStyle = '#8b5cf6'; c.font = 'bold 26px Arial'; c.fillText('8', w - 44, h - 22); });
  const mp = rbox(0.86, 0.006, 0.32, 0.003, mat(0xffffff, 0.9, 0, { map: mpT }), 0.82, DESK + 0.003, -1.3, deskG, 1); mp.castShadow = false;
  // monitor
  const mon = new THREE.Group(); mon.position.set(0.82, DESK, -1.62); deskG.add(mon);
  cyl(0.07, 0.075, 0.012, mat(0x0a0a0d, 0.3, 0.7), 0, 0.006, 0.0, mon, 32).scale.set(1.5, 1, 1);
  rbox(0.035, 0.2, 0.03, 0.01, mat(0x0a0a0d, 0.3, 0.7), 0, 0.1, -0.025, mon, 2);
  rbox(0.68, 0.4, 0.028, 0.012, mat(0x050507, 0.35, 0.3), 0, 0.31, -0.01, mon, 3);
  rbox(0.3, 0.3, 0.03, 0.04, mat(0x0a0a0d, 0.4, 0.3), 0, 0.31, -0.035, mon, 3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.645, 0.37), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  scr.position.set(0, 0.31, 0.0045); mon.add(scr); scr.userData.dyn = true;
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(0.645, 0.37), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false })); glare.position.set(0, 0.31, 0.005); mon.add(glare);
  led(0.4, 0.008, 0.008, 0, 0.515, -0.03, 0xffffff, mon, 2);
  // teclado mecánico
  const kb = new THREE.Group(); kb.position.set(0.55, DESK + 0.006, -1.3); deskG.add(kb);
  rbox(0.38, 0.022, 0.13, 0.008, mat(0x101014, 0.35, 0.3), 0, 0.011, 0, kb, 3);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), glowMat(VIOLET, 0.35)); under.rotation.x = -Math.PI / 2; under.position.y = 0.002; kb.add(under);
  const kc = new THREE.InstancedMesh(new RoundedBoxGeometry(0.02, 0.012, 0.02, 2, 0.004), mat(0x15151a, 0.4, 0.1), 5 * 15);
  const tmp = new THREE.Object3D(); let n = 0;
  for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) { tmp.position.set(-0.17 + k * 0.0245, 0.026 + r * 0.0012, -0.05 + r * 0.0225); tmp.rotation.x = -0.12; tmp.updateMatrix(); kc.setMatrixAt(n++, tmp.matrix); const col = new THREE.Color().setHSL(0.72 + k * 0.004, 0.8, r === 2 ? 0.55 : 0.2); kc.setColorAt(n - 1, col); }
  kc.castShadow = true; kb.add(kc);
  // mouse ergonómico
  const ms = new THREE.Group(); ms.position.set(1.07, DESK + 0.006, -1.28); ms.rotation.y = -0.1; deskG.add(ms);
  const mm = mat(0x101014, 0.35, 0.3);
  sphere(0.036, mm, 0, 0.016, 0, ms, 0.9, 0.5, 1.5, 24); sphere(0.02, mm, 0, 0.02, 0.01, ms, 1, 0.7, 1, 16);
  const mw = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 10), ledMat(VIOLET)); mw.rotation.z = Math.PI / 2; mw.position.set(0, 0.03, -0.01); ms.add(mw);
  led(0.05, 0.003, 0.003, 0, 0.002, -0.06, VIOLET, ms, 1);
  // bocinas
  const sL = makeSpeaker(0.25, 0.13, 0.15); sL.position.set(0.28, DESK, -1.66); deskG.add(sL);
  const sR = makeSpeaker(0.25, 0.13, 0.15); sR.position.set(1.36, DESK, -1.66); deskG.add(sR);
  // micrófono con brazo
  const mic = new THREE.Group(); mic.position.set(1.22, DESK, -1.5); deskG.add(mic);
  cyl(0.03, 0.03, 0.012, mat(0x0a0a0d, 0.3, 0.8), 0, 0.006, 0, mic, 20);
  const arm1 = cyl(0.006, 0.006, 0.3, mat(0x0a0a0d, 0.3, 0.8), 0, 0.16, 0, mic, 10);
  const arm2 = cyl(0.006, 0.006, 0.26, mat(0x0a0a0d, 0.3, 0.8), 0, 0.31, 0.12, mic, 10); arm2.rotation.x = Math.PI / 2 - 0.15;
  const mh = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 14), mat(0x15151a, 0.4, 0.5)); mh.position.set(0, 0.32, 0.26); mh.rotation.x = 0.2; sh(mh); mic.add(mh);
  const grille = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 20), ledMat(VIOLET)); grille.rotation.x = Math.PI / 2 + 0.2; grille.position.set(0, 0.35, 0.26); mic.add(grille);
  // posavasos
  cyl(0.05, 0.05, 0.005, mat(0x0a0a0d, 0.7), 1.3, DESK + 0.003, -1.28, deskG, 28);
  // torre PC con vidrio y ventiladores RGB
  const tw = new THREE.Group(); tw.position.set(1.18, 0, -1.55); deskG.add(tw);
  rbox(0.22, 0.42, 0.42, 0.012, mat(0x0b0b0f, 0.35, 0.4), 0, 0.21, 0, tw, 2);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, envMapIntensity: 1.5 }));
  glass.rotation.y = Math.PI / 2; glass.position.set(0.112, 0.21, 0); tw.add(glass);
  for (const y of [0.1, 0.21, 0.32]) { const f = new THREE.Group(); f.userData.dyn = true; f.position.set(0.108, y, 0.0); tw.add(f); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 28), ledMat(VIOLET)); ring.rotation.y = Math.PI / 2; f.add(ring); for (let b = 0; b < 7; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.035, 0.012), mat(0x222229, 0.5)); bl.rotation.x = b / 7 * Math.PI * 2; bl.position.set(0, Math.cos(b / 7 * Math.PI * 2) * 0.0 , 0); const pivot = new THREE.Group(); pivot.rotation.x = b / 7 * Math.PI * 2; bl.position.set(0, 0.025, 0); pivot.add(bl); f.add(pivot); } fans.push(f); }
  const dc = makeController(0xf0f0f4); dc.position.set(0.25, DESK + 0.02, -1.3); dc.rotation.y = 0.35; deskG.add(dc);
}

/* ---------- silla ergonómica (se desplaza y gira) ---------- */
const chair = new THREE.Group(); scene.add(chair);
{
  const blk = mat(0x15151a, 0.7), gry = mat(0x4a4a54, 0.8, 0, { map: weave, color: 0x777782 }), met = mat(0x1a1a20, 0.3, 0.8), acc = mat(0x6d4fd6, 0.6);
  // base de 5 brazos con ruedas dobles
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3;
    const leg = rbox(0.3, 0.03, 0.045, 0.012, met, Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15, chair, 2); leg.rotation.y = -a; leg.scale.set(1, 1, 1);
    const wx = Math.cos(a) * 0.29, wz = Math.sin(a) * 0.29;
    const fork = box(0.02, 0.04, 0.02, met, wx, 0.065, wz, chair);
    for (const s of [-1, 1]) { const w = cyl(0.025, 0.025, 0.014, blk, wx + Math.cos(a + Math.PI / 2) * 0.01 * s, 0.027, wz + Math.sin(a + Math.PI / 2) * 0.01 * s, chair, 14); w.rotation.set(0, -a, Math.PI / 2); }
  }
  cyl(0.032, 0.036, 0.1, met, 0, 0.12, 0, chair, 20); cyl(0.022, 0.022, 0.16, mat(0x888892, 0.2, 0.95), 0, 0.23, 0, chair, 20);
  rbox(0.3, 0.035, 0.26, 0.012, met, 0, SEAT - 0.09, 0.0, chair, 2);
  // asiento con refuerzos laterales
  const seat = rbox(0.47, 0.085, 0.47, 0.035, blk, 0, SEAT - 0.04, 0, chair, 5);
  rbox(0.06, 0.07, 0.4, 0.025, gry, -0.2, SEAT - 0.005, 0.0, chair, 4); rbox(0.06, 0.07, 0.4, 0.025, gry, 0.2, SEAT - 0.005, 0.0, chair, 4);
  rbox(0.34, 0.012, 0.4, 0.005, gry, 0, SEAT + 0.0, 0.0, chair, 2).position.y = SEAT - 0.003;
  // respaldo curvo de malla
  const mesh = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#1b1b21'; c.fillRect(0, 0, w, h); c.fillStyle = '#34343c'; for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) { c.beginPath(); c.arc(x + (y % 12 ? 3 : 0), y, 1.6, 0, 7); c.fill(); } }, [3, 5]);
  const backG = new THREE.BoxGeometry(0.44, 0.6, 0.05, 14, 14, 2);
  { const p = backG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.05 * (x / 0.22) ** 2 - 0.015 * Math.max(0, y / 0.3) ** 2 - 0.02 * Math.exp(-(((y + 0.08) / 0.12) ** 2))); } backG.computeVertexNormals(); }
  const back = new THREE.Group(); back.position.set(0, SEAT + 0.04, -0.23); back.rotation.x = -0.14; chair.add(back);
  const bm = new THREE.Mesh(backG, mat(0xffffff, 0.8, 0, { map: mesh, bumpMap: mesh, bumpScale: 1 })); bm.position.y = 0.31; sh(bm); back.add(bm);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.0, 0.0), blk);
  for (const s of [-1, 1]) { const fr = rbox(0.035, 0.66, 0.07, 0.015, blk, s * 0.235, 0.32, 0.01, back, 3); }
  rbox(0.5, 0.035, 0.07, 0.015, blk, 0, 0.64, 0.01, back, 3); rbox(0.5, 0.04, 0.07, 0.015, blk, 0, -0.005, 0.01, back, 3);
  rbox(0.26, 0.14, 0.06, 0.04, blk, 0, 0.75, 0.0, back, 4);                                   // reposacabezas
  rbox(0.1, 0.06, 0.03, 0.01, acc, 0, 0.75, 0.04, back, 2);
  rbox(0.34, 0.09, 0.07, 0.035, gry, 0, 0.12, 0.05, back, 4);                                  // soporte lumbar
  rbox(0.035, 0.12, 0.04, 0.012, met, 0, -0.04, -0.02, back, 2);
  for (const s of [-1, 1]) {   // reposabrazos 4D
    rbox(0.03, 0.16, 0.04, 0.01, met, s * 0.255, SEAT + 0.1, -0.08, chair, 2);
    rbox(0.07, 0.03, 0.26, 0.014, blk, s * 0.255, SEAT + 0.2, 0.02, chair, 3);
  }
  rbox(0.14, 0.006, 0.008, 0.002, ledMat(VIOLET), 0, 0.42, 0.048, back, 1);
}
const CHAIR_Z = -0.85, CHAIR_X = 0.8;
chair.position.set(CHAIR_X, 0, CHAIR_Z); chair.rotation.y = Math.PI;

/* ---------- mini refrigerador negro ---------- */
const fridgeG = new THREE.Group(); fridgeG.position.set(1.72, 0, -1.55); scene.add(fridgeG);
const doorHinge = new THREE.Group();
let fridgeGlow = null;
function chairPart(o) { chair.add(o); }
const cans = [];
let heldCan;
const canTexts = ['#2b1a6b', '#e9e9ee', '#16161c'];
function makeCan(style = 0) {
  const g = new THREE.Group();
  const tex = canvasTex(256, 128, (c, w, h) => {
    const bg = ['#2b1a6b', '#1a1a20', '#d8d8e0'][style % 3], fg = ['#a78bfa', '#ffffff', '#6d3df0'][style % 3];
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = fg; c.fillRect(0, 34, w, 14); c.fillRect(0, 84, w, 6);
    c.fillStyle = style === 2 ? '#111' : '#fff'; c.font = 'bold 40px Arial'; c.fillText('⚡ 8', 70, 74);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(20, 0, 14, h);
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.115, 28), mat(0xffffff, 0.28, 0.5, { map: tex, envMapIntensity: 1.1 }));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.009, 28), mat(0xc4c4cc, 0.22, 0.95));
  top.position.y = 0.062; const bot = top.clone(); bot.position.y = -0.062; bot.scale.set(0.95, 1, 0.95);
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 12), mat(0xe0e0e8, 0.2, 1)); tab.rotation.x = Math.PI / 2; tab.position.set(0, 0.068, 0);
  g.add(body, top, bot, tab); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
{
  const body = mat(0x0b0b0e, 0.3, 0.3, { envMapIntensity: 0.9 });
  const fw = 0.5, fh = 0.75, fd = 0.5;
  rbox(0.025, fh, fd, 0.01, body, -fw / 2 + 0.0125, fh / 2, 0, fridgeG, 2); rbox(0.025, fh, fd, 0.01, body, fw / 2 - 0.0125, fh / 2, 0, fridgeG, 2);
  rbox(fw, 0.025, fd, 0.01, body, 0, fh - 0.0125, 0, fridgeG, 2); rbox(fw, 0.04, fd, 0.01, body, 0, 0.02, 0, fridgeG, 2);
  rbox(fw, fh, 0.02, 0.005, mat(0xc9c9d4, 0.5), 0, fh / 2, -fd / 2 + 0.01, fridgeG, 1);
  const inner = mat(0xe4e0f4, 0.5, 0, { emissive: 0x6d4fd6, emissiveIntensity: 0.45 });
  for (const y of [0.3, 0.52]) { box(fw - 0.05, 0.008, fd - 0.04, mat(0xd0ccdc, 0.3, 0.7, { emissive: 0x5b3bd6, emissiveIntensity: 0.25 }), 0, y, 0, fridgeG); for (let i = 0; i < 9; i++) box(0.004, 0.006, fd - 0.04, mat(0x888892, 0.3, 0.9), -0.2 + i * 0.05, y + 0.006, 0, fridgeG, false); }
  led(0.4, 0.008, 0.008, 0, fh - 0.04, fd / 2 - 0.06, 0xf0eaff, fridgeG, 2);
  led(0.006, 0.66, 0.006, -0.225, fh / 2, fd / 2 - 0.05, VIOLET, fridgeG, 2); led(0.006, 0.66, 0.006, 0.225, fh / 2, fd / 2 - 0.05, VIOLET, fridgeG, 2);
  let ci = 0;
  for (const [x, y] of [[-0.15, 0.3], [-0.05, 0.3], [0.05, 0.3], [0.15, 0.3], [-0.12, 0.52], [-0.02, 0.52], [0.08, 0.52], [0.18, 0.52]]) { const c = makeCan(ci++); c.position.set(x, y + 0.0645, ci % 2 ? 0.0 : 0.03); fridgeG.add(c); cans.push(c); }
  // puerta con marco metálico y vidrio ahumado, bisagra hacia la pared
  doorHinge.position.set(fw / 2, 0, fd / 2); fridgeG.add(doorHinge);
  const frame = mat(0x08080b, 0.3, 0.5);
  const dg = new THREE.Group(); dg.position.x = -fw / 2; doorHinge.add(dg);
  rbox(fw, 0.06, 0.035, 0.012, frame, 0, 0.03, 0.0175, dg, 2); rbox(fw, 0.06, 0.035, 0.012, frame, 0, fh - 0.03, 0.0175, dg, 2);
  rbox(0.06, fh, 0.035, 0.012, frame, -fw / 2 + 0.03, fh / 2, 0.0175, dg, 2); rbox(0.06, fh, 0.035, 0.012, frame, fw / 2 - 0.03, fh / 2, 0.0175, dg, 2);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.1, fh - 0.1, 0.012), new THREE.MeshStandardMaterial({ color: 0x20182e, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, envMapIntensity: 1.6 }));
  glass.position.set(0, fh / 2, 0.0175); dg.add(glass);
  rbox(0.02, 0.26, 0.025, 0.01, mat(0xa4a4b0, 0.2, 0.95), -fw / 2 + 0.065, fh / 2, 0.055, dg, 3);
  heldCan = makeCan(0); heldCan.visible = false; scene.add(heldCan);
}
chair.userData.dyn = true; doorHinge.userData.dyn = true; heldCan.userData.dyn = true; cans.forEach(c => c.userData.dyn = true);
let deskCan = makeCan(0); deskCan.userData.dyn = true; deskCan.position.set(1.3, DESK + 0.0675, -1.28); deskCan.visible = false; scene.add(deskCan);

/* ---------- proyector de techo + proyección de luna ---------- */
const projG = new THREE.Group(); projG.position.set(0.0, H, 0.35); scene.add(projG);
{
  const pm = mat(0xe8e8ee, 0.35, 0.1), dk = mat(0x0b0b0f, 0.35, 0.3);
  cyl(0.02, 0.02, 0.18, dk, 0, -0.09, 0, projG, 16); cyl(0.06, 0.06, 0.01, dk, 0, -0.005, 0, projG, 24);
  rbox(0.38, 0.13, 0.3, 0.04, pm, 0, -0.245, 0, projG, 5);
  rbox(0.2, 0.01, 0.2, 0.005, dk, 0.04, -0.18, 0, projG, 1);
  for (let i = 0; i < 6; i++) box(0.012, 0.004, 0.2, dk, 0.1 + i * 0.015 - 0.07, -0.31, 0, projG, false);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.08, 28), dk); lens.rotation.z = Math.PI / 2; lens.position.set(-0.21, -0.245, 0); sh(lens); projG.add(lens);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 8, 28), mat(0x888892, 0.2, 0.9)); ring.rotation.y = Math.PI / 2; ring.position.set(-0.252, -0.245, 0); projG.add(ring);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), ledMat(0xe6deff)); glow.rotation.y = -Math.PI / 2; glow.position.set(-0.2515, -0.245, 0); projG.add(glow);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), ledMat(0x66ff99)); dot.position.set(0.14, -0.31, 0.1); projG.add(dot);
  const toWall = new THREE.Vector3(-1.98, 1.38, 0.3), lensPos = new THREE.Vector3(-0.26, H - 0.245, 0.35);
  const geo = new THREE.ConeGeometry(1, 1, 4, 1, true); geo.rotateY(Math.PI / 4); geo.translate(0, -0.5, 0); geo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xa996ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.copy(lensPos); beam.lookAt(toWall); const len = lensPos.distanceTo(toWall); beam.scale.set(len * 0.82, len * 0.5, len); scene.add(beam);
}
const lunaTex = new THREE.TextureLoader().load('assets/luna.jpg'); lunaTex.colorSpace = THREE.SRGBColorSpace; lunaTex.anisotropy = ANISO;
const moonMat = new THREE.MeshBasicMaterial({ map: lunaTex, toneMapped: false, transparent: true, opacity: 0.96 });
const moon = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.75), moonMat);
moon.rotation.y = Math.PI / 2; moon.position.set(-1.984, 1.42, 0.3); scene.add(moon);

/* ---------- sombras de contacto ---------- */
{
  const t = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  for (const [x, z, sx, sz] of [[-1.5, -0.8, 1.35, 2.5], [0.8, -1.45, 1.7, 1.0], [1.72, -1.55, 0.8, 0.8], [1.5, 0.95, 0.8, 0.8]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), m); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.026, z); scene.add(p); }
}


/* ---------- detalles extra de mobiliario (geometrías compartidas, se fusionan al final) ---------- */
{
  const white = mat(0xeeeef2, 0.85, 0, { map: weave, color: 0xf2f2f6 }), silver = mat(0xb4b4be, 0.25, 0.95), leather = mat(0x17171c, 0.5, 0.1), blk = mat(0x101014, 0.4, 0.3);
  // cama: ribetes del colchón, botones de la cabecera y doblez de la sábana
  const bx = -1.5;
  for (const sx of [-1, 1]) cyl(0.009, 0.009, 1.98, white, bx + sx * 0.462, 0.388, -0.8, scene, 8).rotation.x = Math.PI / 2;
  cyl(0.009, 0.009, 0.92, white, bx, 0.388, 0.19, scene, 8).rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) for (const y of [0.86, 0.5]) sphere(0.011, silver, bx - 0.4 + i * 0.16, y, -1.678, scene, 1, 1, 0.6, 8);
  rbox(0.97, 0.022, 0.2, 0.01, white, bx, 0.482, -0.93, scene, 2);
  for (const dx of [-0.46, 0.46]) rbox(0.012, 0.16, 1.9, 0.005, blk, bx + dx * 1.07, 0.12, -0.8, scene, 1);
  // escritorio: gabetero de 2 cajones, cables, regleta, descansa-muñecas
  const ped = new THREE.Group(); ped.position.set(0.42, 0, -1.5); scene.add(ped);
  rbox(0.3, 0.5, 0.5, 0.012, mat(0x16161b, 0.45, 0.2), 0, 0.31, 0, ped, 2);
  for (const y of [0.17, 0.4]) { rbox(0.27, 0.2, 0.014, 0.008, mat(0x222229, 0.4, 0.2), 0, y + 0.04, 0.252, ped, 2); rbox(0.1, 0.014, 0.02, 0.006, silver, 0, y + 0.1, 0.268, ped, 2); }
  led(0.2, 0.006, 0.006, 0, 0.08, 0.258, VIOLET, ped, 1);
  rbox(0.3, 0.014, 0.07, 0.006, leather, 0.55, DESK + 0.007, -1.2, scene, 2);
  rbox(0.3, 0.03, 0.05, 0.01, white, 0.8, 0.09, -1.72, scene, 2); for (let i = 0; i < 4; i++) box(0.012, 0.004, 0.004, ledMat(0x66ff99), 0.7 + i * 0.05, 0.106, -1.693, scene, false);
  const cab = (pts, r = 0.006) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 6), blk); t.castShadow = false; scene.add(t); };
  cab([[0.82, 0.64, -1.64], [0.86, 0.5, -1.78], [0.95, 0.2, -1.78], [1.1, 0.04, -1.68]]);
  cab([[0.55, 0.63, -1.37], [0.6, 0.55, -1.5], [0.7, 0.3, -1.76], [0.8, 0.095, -1.72]], 0.005);
  cab([[1.18, 0.04, -1.7], [1.3, 0.03, -1.77], [1.6, 0.03, -1.77]], 0.007);
  // silla: aro del pistón, palanca, costuras de acento
  const th = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 8, 20), silver); th.rotation.x = Math.PI / 2; th.position.y = 0.2; chairPart(th);
  const lev = cyl(0.005, 0.005, 0.07, silver, 0.2, SEAT - 0.1, 0.05, chair, 8); lev.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) { const st = box(0.004, 0.003, 0.36, mat(0x6d4fd6, 0.6), sx * 0.12, SEAT + 0.001, 0.0, chair, false); }
  // refri: rejilla superior, pantalla digital y perilla
  for (let i = 0; i < 7; i++) box(0.3, 0.004, 0.008, mat(0x16161b, 0.5, 0.4), 1.72, 0.755, -1.65 + i * 0.026, scene, false);
  const dsp = canvasTex(128, 48, (c, w, h) => { c.fillStyle = '#05050a'; c.fillRect(0, 0, w, h); c.fillStyle = '#a78bfa'; c.font = 'bold 34px monospace'; c.fillText('4°C', 28, 36); });
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.026), new THREE.MeshBasicMaterial({ map: dsp, toneMapped: false })); dm.position.set(-0.17, 0.72, 0.0365); doorHinge.children[0].add(dm);
  const knob = cyl(0.014, 0.014, 0.012, silver, -0.07, 0.72, 0.04, doorHinge.children[0], 14); knob.rotation.x = Math.PI / 2;
  // resplandor interior (se enciende al abrir la puerta)
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.7), new THREE.MeshBasicMaterial({ color: 0xb9a6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  fg.position.set(0, 0.38, 0.12); fg.userData.dyn = true; fridgeG.add(fg); fridgeGlow = fg;
}

/* ============================================================
   PERSONITA 3D
   ============================================================ */
const skin = mat(0xf3d6c4, 0.55, 0, { envMapIntensity: 0.4 }), hoodie = mat(0x9c9ca8, 0.8, 0, { map: weave, color: 0xb4b4c0 }), hoodieD = mat(0x6e6e7a, 0.85), pants = mat(0x2d2d35, 0.85, 0, { map: weave, color: 0x55555f }), hairM = mat(0x3a3450, 0.72, 0, { envMapIntensity: 0.25 }), shoeM = mat(0xf2f2f6, 0.5), soleM = mat(0x16161b, 0.7), whiteM = mat(0xffffff, 0.6);
const root = new THREE.Group(); root.userData.dyn = true; scene.add(root);
const body = new THREE.Group(); root.add(body);
const pelvis = new THREE.Group(); body.add(pelvis);
const torso = new THREE.Group(); pelvis.add(torso);
const headG = new THREE.Group(); headG.position.y = 0.37; torso.add(headG);
function mesh(geo, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
// pelvis
mesh(new THREE.SphereGeometry(0.14, 24, 16), pants, pelvis).scale.set(1.2, 0.72, 1.0);
// torso con forma de sudadera (lathe)
{
  const pts = [[0.0, 0.0], [0.15, 0.0], [0.17, 0.06], [0.172, 0.14], [0.165, 0.24], [0.15, 0.31], [0.115, 0.355], [0.07, 0.375], [0.0, 0.38]].map(([r, y]) => new THREE.Vector2(r, y));
  const t = mesh(new THREE.LatheGeometry(pts, 32), hoodie, torso, 0, -0.01, 0); t.scale.set(1.12, 1, 0.86);
  const band = mesh(new THREE.TorusGeometry(0.155, 0.018, 10, 36), hoodieD, torso, 0, 0.005, 0); band.rotation.x = Math.PI / 2; band.scale.set(1.12, 0.86, 1);
  mesh(new RoundedBoxGeometry(0.2, 0.09, 0.03, 4, 0.02), hoodieD, torso, 0, 0.08, 0.135).rotation.x = -0.1;      // bolsillo
  // capucha
  const hood = mesh(new THREE.TorusGeometry(0.1, 0.045, 12, 28), hoodie, torso, 0, 0.375, -0.04); hood.rotation.x = Math.PI / 2.4; hood.scale.set(1.2, 1, 1);
  mesh(new THREE.SphereGeometry(0.1, 16, 12), hoodie, torso, 0, 0.33, -0.1).scale.set(1.3, 1, 0.55);
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8), whiteM, torso, s * 0.035, 0.28, 0.14); mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 8), whiteM, torso, s * 0.035, 0.21, 0.14); }
  mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.05, 16), skin, torso, 0, 0.385, 0.0);                                    // cuello
}
// cabeza
const head = new THREE.Group(); head.position.y = 0.27; headG.add(head);
mesh(new THREE.SphereGeometry(0.25, 32, 22), skin, head).scale.set(1, 0.97, 0.97);
const hair = new THREE.Group(); head.add(hair);
mesh(new THREE.SphereGeometry(0.262, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.6), hairM, hair, 0, 0.02, -0.025);
mesh(new THREE.SphereGeometry(0.255, 28, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.34), hairM, hair, 0, 0.0, -0.05).scale.set(1.0, 1, 0.97);
{
  const strands = [];
  for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + Math.random() * 0.1, el = 0.3 + Math.random() * 1.25; strands.push([a, el]); }
  for (const [a, el] of strands) {
    const r = 0.255, x = Math.sin(el) * Math.cos(a) * r, y = Math.cos(el) * r + 0.02, z = Math.sin(el) * Math.sin(a) * r - 0.03;
    if (z > 0.12 && y < 0.16) continue;
    const c = mesh(new THREE.ConeGeometry(0.06 + Math.random() * 0.035, 0.17 + Math.random() * 0.09, 8), hairM, hair, x, y, z);
    c.lookAt(x * 3, y * 3 + 0.2, z * 3 - 0.1); c.rotateX(Math.PI / 2);
  }
  // flequillo
  for (const [x, y, z, rz, l] of [[-0.12, 0.17, 0.215, 0.3, 0.14], [-0.05, 0.19, 0.235, 0.1, 0.15], [0.03, 0.2, 0.235, -0.1, 0.16], [0.1, 0.18, 0.22, -0.3, 0.15], [0.16, 0.14, 0.19, -0.5, 0.12], [-0.17, 0.13, 0.18, 0.5, 0.12]]) {
    const c = mesh(new THREE.ConeGeometry(0.05, l, 8), hairM, hair, x, y, z); c.rotation.set(Math.PI * 0.68, 0, rz);
  }
}
// cara
const eyeW = mat(0xffffff, 0.3), irisM = mat(0x3a2a7a, 0.2, 0, { emissive: 0x1b1050, emissiveIntensity: 0.6 }), pupilM = mat(0x050508, 0.2);
const eyes = [];
for (const s of [-1, 1]) {
  const eg = new THREE.Group(); eg.position.set(s * 0.088, -0.01, 0.222); head.add(eg);
  const w = mesh(new THREE.SphereGeometry(0.036, 20, 14), eyeW, eg); w.scale.set(0.95, 1.2, 0.5);
  mesh(new THREE.SphereGeometry(0.026, 16, 12), irisM, eg, 0, 0, 0.011).scale.set(1, 1.2, 0.5);
  mesh(new THREE.SphereGeometry(0.014, 12, 10), pupilM, eg, 0, 0, 0.018).scale.set(1, 1.2, 0.5);
  mesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), eg, 0.008, 0.012, 0.024);
  const brow = mesh(new THREE.CapsuleGeometry(0.006, 0.04, 4, 8), hairM, head, s * 0.09, 0.065, 0.225); brow.rotation.z = Math.PI / 2 + s * -0.12; brow.rotation.x = -0.2;
  mesh(new THREE.SphereGeometry(0.03, 12, 10), mat(0xf4a79f, 0.9, 0, { transparent: true, opacity: 0.45 }), head, s * 0.15, -0.07, 0.19).scale.set(1, 0.6, 0.3);
  mesh(new THREE.SphereGeometry(0.04, 12, 10), skin, head, s * 0.245, -0.01, 0.0).scale.set(0.35, 1, 0.8);                  // orejas
  eyes.push(eg);
}
mesh(new THREE.SphereGeometry(0.014, 12, 10), skin, head, 0, -0.045, 0.245).scale.set(1, 0.8, 0.9);                          // nariz
const mouth = mesh(new THREE.TorusGeometry(0.02, 0.004, 8, 16, Math.PI), mat(0x8a4a4a, 0.6), head, 0, -0.088, 0.236); mouth.rotation.z = Math.PI;
// audífonos
const hpG = new THREE.Group(); head.add(hpG);
{
  const hm = mat(0x111116, 0.4, 0.25), pad = mat(0x2d2d35, 0.9);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.018, 10, 36, Math.PI), hm); band.castShadow = true; hpG.add(band);
  for (const s of [-1, 1]) {
    const cup = mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.055, 28), hm, hpG, s * 0.268, 0.0, 0); cup.rotation.z = Math.PI / 2;
    const cp = mesh(new THREE.TorusGeometry(0.066, 0.016, 10, 28), pad, hpG, s * 0.242, 0, 0); cp.rotation.y = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 24), ledMat(VIOLET)); ring.rotation.y = Math.PI / 2; ring.position.set(s * 0.298, 0, 0); hpG.add(ring);
  }
  const mic = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 8), hm, hpG, -0.28, -0.07, 0.06); mic.rotation.set(0.9, 0, 0); mesh(new THREE.SphereGeometry(0.012, 10, 8), hm, hpG, -0.28, -0.115, 0.11);
}
// brazos con mangas, puños y manos con dedos
function makeHand(parent, side) {
  const h = new THREE.Group(); parent.add(h);
  mesh(new THREE.SphereGeometry(0.043, 16, 12), skin, h).scale.set(1, 1.1, 0.8);
  mesh(new THREE.CapsuleGeometry(0.014, 0.025, 4, 8), skin, h, side * 0.03, 0.0, 0.025).rotation.z = side * 0.6;
  for (let i = 0; i < 4; i++) mesh(new THREE.CapsuleGeometry(0.0095, 0.04, 4, 8), skin, h, (i - 1.5) * 0.017, -0.04, 0.0);
  return h;
}
function makeArm(side) {
  const shg = new THREE.Group(); shg.position.set(side * 0.2, 0.3, 0); torso.add(shg);
  mesh(new THREE.SphereGeometry(0.068, 20, 14), hoodie, shg);
  mesh(new THREE.CylinderGeometry(0.055, 0.047, 0.2, 20), hoodie, shg, 0, -0.13, 0);
  const el = new THREE.Group(); el.position.y = -0.26; shg.add(el);
  mesh(new THREE.SphereGeometry(0.05, 16, 12), hoodie, el);
  mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.17, 20), hoodie, el, 0, -0.11, 0);
  const cuff = mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 20), hoodieD, el, 0, -0.205, 0); cuff.rotation.x = Math.PI / 2;
  const hand = new THREE.Group(); hand.position.y = -0.255; el.add(hand);
  makeHand(hand, side);
  return { sh: shg, el, hand };
}
const armL = makeArm(1), armR = makeArm(-1);
// piernas con jogger y tenis
function makeLeg(side) {
  const hip = new THREE.Group(); hip.position.set(side * 0.085, -0.01, 0); pelvis.add(hip);
  mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 20), pants, hip, 0, -0.13, 0);
  mesh(new THREE.SphereGeometry(0.075, 16, 12), pants, hip);
  const kn = new THREE.Group(); kn.position.y = -0.26; hip.add(kn);
  mesh(new THREE.SphereGeometry(0.06, 14, 10), pants, kn);
  mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.2, 20), pants, kn, 0, -0.12, 0);
  const ank = new THREE.Group(); ank.position.y = -0.26; kn.add(ank);
  const cuff = mesh(new THREE.TorusGeometry(0.046, 0.012, 8, 20), mat(0x3d3d46, 0.9), ank, 0, 0.0, 0); cuff.rotation.x = Math.PI / 2;
  mesh(new RoundedBoxGeometry(0.115, 0.08, 0.24, 4, 0.035), shoeM, ank, 0, -0.035, 0.05);
  mesh(new THREE.SphereGeometry(0.052, 14, 10), shoeM, ank, 0, -0.04, 0.12).scale.set(1.05, 0.7, 1.0);
  mesh(new RoundedBoxGeometry(0.12, 0.026, 0.26, 3, 0.012), soleM, ank, 0, -0.077, 0.05);
  mesh(new THREE.BoxGeometry(0.06, 0.004, 0.08), mat(0x8b5cf6, 0.5), ank, 0, 0.007, 0.06);
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.07, 0.004, 0.008), mat(0x333340, 0.7), ank, 0, 0.0, 0.07 + i * 0.025);
  return { hip, kn, ank };
}
const legL = makeLeg(1), legR = makeLeg(-1);

/* ---------- estado/pose ---------- */
const STAND = { x: 0, z: 0, yaw: 0, py: 0.58, lie: 0, tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, aLx: 0.05, aLz: 0.12, aRx: 0.05, aRz: -0.12, eL: -0.15, eR: -0.15, hLx: 0, hLz: 0.03, hRx: 0, hRz: -0.03, kL: 0, kR: 0 };
const P = (o) => ({ ...o });
const S = { ...STAND, x: CHAIR_X, z: CHAIR_Z, yaw: Math.PI };
const SIT_DESK = { py: 0.42, tx: 0.1, ty: 0, hx: 0.1, aLx: -0.5, aLz: 0.1, eL: -1.9, aRx: -0.5, aRz: -0.1, eR: -1.9, hLx: -1.13, hRx: -1.13, hLz: 0.06, hRz: -0.06, kL: 1.41, kR: 1.41, lie: 0 };
Object.assign(S, SIT_DESK);
const BED_SIT = { py: 0.44, tx: 0.05, hx: 0.05, aLx: -0.2, aLz: 0.1, eL: -0.9, aRx: -0.2, aRz: -0.1, eR: -0.9, hLx: -1.13, hRx: -1.13, hLz: 0.06, hRz: -0.06, kL: 1.41, kR: 1.41 };
const LIE = { x: -1.5, z: -0.85, yaw: 0, py: 0.56, lie: 1, tx: 0, hx: -0.05, aLx: 0.0, aLz: 0.2, eL: -0.2, aRx: -0.9, aRz: -0.05, eR: -1.7, hLx: 0, hRx: 0, hLz: 0.05, hRz: -0.05, kL: 0, kR: 0 };

const ov = { phase: 0, amp: 0, typing: 0, breath: 1, look: 0.0, sip: 0, kick: 0, t: 0 };
const lookT = { hy: 0, hx: 0, nextAt: 0 };
const heldState = { on: false, tilt: 0, upright: true };
let blinkAt = 2, blinkT = -1;

function applyPose(dt) {
  ov.t += dt;
  const t = ov.t;
  root.position.set(S.x, 0, S.z); root.rotation.y = S.yaw;
  const breath = Math.sin(t * 1.8) * 0.012 * ov.breath;
  let bob = 0, ph = ov.phase, amp = ov.amp;
  let hL = S.hLx, hR = S.hRx, kL = S.kL, kR = S.kR, aL = S.aLx, aR = S.aRx, eL = S.eL, eR = S.eR, ty = S.ty, tz = S.tz;
  if (amp > 0.01) {
    const A = 0.55 * amp, kn = 0.75 * amp;
    const sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
    hL += -A * sL; hR += -A * sR;
    kL += kn * Math.max(0, Math.cos(ph)) + 0.08 * amp; kR += kn * Math.max(0, Math.cos(ph + Math.PI)) + 0.08 * amp;
    aL += 0.5 * amp * sL; aR += 0.5 * amp * sR;
    eL -= 0.2 * amp; eR -= 0.2 * amp;
    ty += 0.1 * amp * Math.sin(ph); tz = 0.02 * amp * Math.sin(ph);
    bob = -0.03 * amp * Math.abs(Math.sin(ph)) + 0.012 * amp;
  }
  // tipeo
  let aLz = S.aLz, aRz = S.aRz, hxx = 0, hyy = 0;
  if (ov.typing > 0) {
    const k = ov.typing;
    eL += Math.sin(t * 13) * 0.07 * k; eR += Math.sin(t * 11 + 1) * 0.07 * k;
    aL += Math.sin(t * 9) * 0.04 * k; aR += Math.sin(t * 7.3) * 0.04 * k;
    hxx = Math.sin(t * 2.1) * 0.02 * k;
  }
  if (ov.kick) { hL += Math.sin(t * 3) * 0.1 * ov.kick; kL += Math.sin(t * 3 + 1) * 0.18 * ov.kick; kR += Math.sin(t * 3.4) * 0.18 * ov.kick; }
  // mirada autónoma
  if (t > lookT.nextAt) {
    const A = ov.look;
    lookT.hy = (Math.random() * 2 - 1) * A; lookT.hx = (Math.random() * 2 - 1) * A * 0.45;
    lookT.nextAt = t + 1.2 + Math.random() * 3.5;
  }
  lookT.cy = (lookT.cy || 0) + (lookT.hy - (lookT.cy || 0)) * Math.min(1, dt * 3);
  lookT.cx = (lookT.cx || 0) + (lookT.hx - (lookT.cx || 0)) * Math.min(1, dt * 3);

  pelvis.position.y = S.py + bob;
  body.rotation.x = 0; pelvis.rotation.x = -S.lie * Math.PI / 2;
  torso.rotation.set(S.tx + breath, ty, S.tz + tz);
  headG.rotation.set(S.hx + lookT.cx + hxx - ty * 0.0, S.hy + lookT.cy, S.hz);
  head.rotation.x = ov.sip * -0.35;
  armL.sh.rotation.set(aL, 0, aLz); armR.sh.rotation.set(aR, 0, aRz);
  armL.el.rotation.x = eL; armR.el.rotation.x = eR;
  legL.hip.rotation.set(hL, 0, S.hLz); legR.hip.rotation.set(hR, 0, S.hRz);
  legL.kn.rotation.x = kL; legR.kn.rotation.x = kR;
  legL.ank.rotation.x = -(hL + kL); legR.ank.rotation.x = -(hR + kR);
  // parpadeo
  if (t > blinkAt && blinkT < 0) blinkT = 0;
  if (blinkT >= 0) { blinkT += dt; const k = Math.abs(Math.sin(blinkT / 0.16 * Math.PI)); eyes.forEach(e => e.scale.y = 1 - 0.9 * k); if (blinkT > 0.16) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; eyes.forEach(e => e.scale.y = 1); } }
}

/* ---------- motor de actividades ---------- */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const rnd = (a, b) => a + Math.random() * (b - a);
const queue = []; let cur = null; let activity = 'inicio'; let lastRoutine = '', prevRoutine = '';
const T = (to, dur, on, mode) => ({ k: 'tween', to, dur, on, mode });
const Wt = (dur, mode, on) => ({ k: 'wait', dur, mode, on });
const WK = (pts, yawEnd, mode) => ({ k: 'walk', pts, yawEnd, mode });
const Do = (fn) => ({ k: 'do', fn });
const Ch = (name) => ({ k: 'do', fn: () => { activity = name; } });

function initStep(s) {
  s.t = 0;
  if (s.k === 'tween') { s.from = { ...S }; }
  if (s.k === 'walk') { s.i = 0; s.v = 0; s.phase = 'go'; }
  if (s.k === 'do') { s.fn(); }
  const m = s.mode || {};
  ov.typing = m.typing || 0; ov.look = m.look ?? 0.25; ov.breath = m.breath ?? 1; ov.kick = m.kick || 0; ov.sip = m.sip || 0;
}
function stepRun(s, dt) {
  s.t += dt;
  if (s.k === 'do') return true;
  if (s.k === 'wait') { if (s.on) s.on(s.t / s.dur, dt); ov.amp *= 0.8; return s.t >= s.dur; }
  if (s.k === 'tween') {
    const u = clamp01(s.t / s.dur), e = ease(u);
    for (const key in s.to) {
      if (key === 'yaw') S.yaw = s.from.yaw + wrap(s.to.yaw - s.from.yaw) * e;
      else S[key] = s.from[key] + (s.to[key] - s.from[key]) * e;
    }
    ov.amp *= 0.8;
    if (s.on) s.on(e, dt);
    return u >= 1;
  }
  if (s.k === 'walk') {
    // relajar a pose de pie
    const r = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < STAND_KEYS.length; i++) { const key = STAND_KEYS[i]; S[key] += (STAND[key] - S[key]) * r; }
    const vmax = 0.95;
    if (s.phase === 'go') {
      const p = s.pts[s.i]; const dx = p[0] - S.x, dz = p[1] - S.z; const dist = Math.hypot(dx, dz);
      const heading = Math.atan2(dx, dz); const dh = wrap(heading - S.yaw);
      const last = s.i === s.pts.length - 1;
      let vt = Math.abs(dh) > 0.5 ? 0 : vmax * (1 - Math.min(0.35, Math.abs(dh)));
      if (last) vt = Math.min(vt, Math.sqrt(2 * 2.2 * Math.max(0, dist - 0.02)) + 0.06);
      s.v += Math.sign(vt - s.v) * Math.min(Math.abs(vt - s.v), 3.2 * dt);
      const turn = Math.sign(dh) * Math.min(Math.abs(dh), 5.2 * dt + Math.abs(dh) * 0.0); S.yaw += turn;
      const step = Math.min(s.v * dt, dist);
      S.x += Math.sin(S.yaw) * step; S.z += Math.cos(S.yaw) * step;
      ov.amp += ((Math.abs(dh) > 0.5 ? 0.35 : Math.min(1, s.v / 0.9)) - ov.amp) * Math.min(1, dt * 8);
      ov.phase += (s.v > 0.05 ? s.v / 0.9 : 1.8) * Math.PI * 2 * 0.55 * dt * (s.v > 0.05 ? 1.15 : 1);
      const reach = last ? 0.035 : 0.12;
      if (dist < reach) { if (last) { s.phase = 'turn'; } else s.i++; }
    } else if (s.phase === 'turn') {
      const dh = wrap(s.yawEnd - S.yaw);
      S.yaw += Math.sign(dh) * Math.min(Math.abs(dh), 4.5 * dt);
      s.v = 0; ov.amp += ((Math.abs(dh) > 0.12 ? 0.3 : 0) - ov.amp) * Math.min(1, dt * 8); ov.phase += dt * 6;
      if (Math.abs(dh) < 0.01) return true;
    }
    return false;
  }
  return true;
}

/* ----- bloques de movimiento reutilizables ----- */
const chairMove = (z, yaw) => { const z0 = chair.position.z, y0 = chair.rotation.y; return (e) => { chair.position.z = z0 + (z - z0) * e; chair.rotation.y = y0 + (yaw - y0) * e; }; };
function chairStep(z, yaw, dur) { let f; return { k: 'tween', to: {}, dur, on: (e) => { if (!f) f = chairMove(z, yaw); f(e); }, mode: { breath: 1 } }; }
function standFromDesk() {
  let f;
  return [
    T({ tx: 0.38, hx: 0.05, aLx: -0.3, eL: -1.0, aRx: -0.3, eR: -1.0, py: 0.46, hLx: -1.0, kL: 1.25, hRx: -1.0, kR: 1.25 }, 0.55, null, { look: 0.1 }),
    T({ ...STAND, x: CHAIR_X, z: CHAIR_Z, yaw: Math.PI, py: 0.58, tx: 0.1 }, 0.8, (e) => { if (!f) f = chairMove(CHAIR_Z + 0.42, Math.PI + 0.35); f(e); }, { look: 0.2 }),
    T({ tx: 0 }, 0.25, null, { look: 0.3 }),
  ];
}
function sitAtDesk() {
  let f;
  return [
    T({ x: CHAIR_X, z: CHAIR_Z - 0.04, yaw: Math.PI, tx: 0.12 }, 0.5, null, { look: 0.15 }),
    T({ ...SIT_DESK, x: CHAIR_X, z: CHAIR_Z, yaw: Math.PI }, 1.0, (e) => { if (!f) f = chairMove(CHAIR_Z, Math.PI); f(e); }, { look: 0.1 }),
    Do(() => { if (deskCan.visible === false && heldState.on === false) { } }),
  ];
}
const deskStandPt = [CHAIR_X, CHAIR_Z - 0.04];

/* --- coger bebida --- */
function takeCan() { const c = cans.filter(c => c.visible).pop(); return c; }
function routineFridge() {
  const door = (to, dur, extra = {}, mode) => { let a0; return T(extra.pose || {}, dur, (e) => { if (a0 === undefined) a0 = doorHinge.rotation.y; doorHinge.rotation.y = a0 + (to - a0) * e; fridgeLight.intensity = to > 0.1 ? 1.4 * e : 1.4 * (1 - e); }, mode); };
  const standX = 1.6, standZ = -1.02;
  let can;
  const steps = [
    Ch('va por una bebida'), ...standFromDesk(),
    WK([[1.15, -0.93], [standX, standZ]], Math.PI - 0.14),
    Wt(0.35, { look: 0.15 }),
    // abre la puerta con la mano izquierda (lado desk)
    T({ aLx: -0.95, aLz: 0.05, eL: -0.35, tx: 0.12, hx: 0.05 }, 0.5, null, { look: 0 }),
    door(1.75, 1.0, { pose: { aLx: -0.8, aLz: 0.5, eL: -0.25, tx: 0.12 } }, { look: 0 }),
    // alcanza la lata del estante superior
    T({ tx: 0.55, aRx: -1.05, aRz: -0.1, eR: -0.35, aLx: 0.1, aLz: 0.2, eL: -0.3, hx: -0.25, hLx: 0.15, hRx: -0.1, kL: 0.2, kR: 0.1 }, 0.8, null, { look: 0 }),
    Do(() => { can = takeCan(); if (can) { can.visible = false; } heldCan.visible = true; heldState.on = true; heldState.tilt = 0; }),
    T({ tx: 0.15, aRx: -0.9, eR: -1.45, hx: 0.0, aLx: 0.1, eL: -0.3, hLx: 0, hRx: 0, kL: 0, kR: 0 }, 0.7, null, { look: 0.1 }),
    // cierra la puerta
    door(0, 0.9, { pose: { aLx: -0.95, aLz: 0.35, eL: -0.45, tx: 0.1 } }, { look: 0 }),
    T({ aLx: 0.05, aLz: 0.12, eL: -0.15, tx: 0, hx: 0.0 }, 0.5, null, { look: 0.2 }),
    Do(() => { if (!cans.some(c => c.visible)) cans.forEach(c => c.visible = true); }),
    // brinda un trago
    Ch('toma su bebida'),
    T({ aRx: -1.0, aRz: -0.2, eR: -2.2, hx: -0.28, tx: -0.05 }, 0.8, null, { look: 0 }),
    Wt(1.9, { sip: 1, look: 0.05 }, (u) => { heldState.tilt = Math.sin(clamp01(u) * Math.PI) * 0.7; }),
    T({ aRx: -0.5, aRz: -0.12, eR: -1.4, hx: 0.0, tx: 0 }, 0.7, null, { look: 0.3 }),
    Ch('regresa al setup'),
    WK([[1.2, -0.93], [CHAIR_X, CHAIR_Z - 0.06]], Math.PI),
    ...sitAtDesk(),
    Do(() => { heldState.on = false; heldCan.visible = false; deskCan.visible = true; }),
  ];
  return steps;
}

/* --- cama: sentarse o acostarse --- */
function routineBed(lie) {
  const sitEdge = { x: -1.2, z: -0.5, yaw: Math.PI / 2 };
  const standBed = { x: -0.88, z: -0.5 };
  const steps = [
    Ch('va a la cama'), ...standFromDesk(),
    WK([[0.3, -0.9], [-0.2, -0.75], [standBed.x, standBed.z]], Math.PI / 2),
    Wt(0.3, { look: 0.2 }),
    Ch(lie ? 'se sienta en la cama' : 'se sienta en la cama'),
    T({ tx: 0.2, hx: 0.05 }, 0.35, null, { look: 0.1 }),
    T({ ...BED_SIT, ...sitEdge, x: -1.2 }, 1.05, null, { look: 0.1 }),
  ];
  if (!lie) {
    steps.push(Ch('descansa sentado'), Wt(rnd(6, 10), { kick: 1, look: 0.5 }));
  } else {
    steps.push(Wt(1.2, { look: 0.3 }),
      Ch('se acuesta'),
      T({ x: -1.4, z: -0.62, yaw: Math.PI / 4, tx: 0.0, py: 0.5, lie: 0.35, hLx: -0.9, kL: 0.9, hRx: -0.9, kR: 0.9, aLx: 0.0, aRx: 0.0, hx: 0.0 }, 1.1, null, { look: 0.1 }),
      T({ ...LIE }, 1.7, null, { look: 0.0 }),
      Ch('descansa acostado'),
      Wt(rnd(10, 17), { look: 0.12, breath: 2.2 }),
      Ch('se levanta de la cama'),
      T({ x: -1.4, z: -0.62, yaw: Math.PI / 4, py: 0.5, lie: 0.35, hLx: -0.9, kL: 0.9, hRx: -0.9, kR: 0.9, aLx: 0.0, aRx: 0.0 }, 1.4, null, { look: 0.1 }),
      T({ ...BED_SIT, ...sitEdge }, 1.2, null, { look: 0.2 }),
      Wt(1.2, { look: 0.4 }),
    );
  }
  steps.push(
    Ch('regresa al setup'),
    T({ tx: 0.35, py: 0.5, x: -1.0, hx: 0.05 }, 0.55, null, { look: 0.1 }),
    T({ ...STAND, x: standBed.x, z: standBed.z, yaw: Math.PI / 2, tx: 0.08 }, 0.8, null, { look: 0.3 }),
    WK([[-0.2, -0.75], [0.3, -0.92], [CHAIR_X, CHAIR_Z - 0.06]], Math.PI),
    ...sitAtDesk(),
  );
  return steps;
}

/* --- admirar la proyección de la luna / estirarse --- */
function routineLook() {
  return [
    Ch('mira la luna proyectada'), ...standFromDesk(),
    WK([[0.5, -0.9], [0.1, -0.3], [-0.35, 0.3]], -Math.PI / 2 + 0.25),
    T({ hx: -0.28, hy: 0.0, aLz: 0.55, aLx: -0.3, eL: -1.3, aRz: -0.55, aRx: -0.3, eR: -1.3 }, 0.9, null, { look: 0.1 }),
    Wt(rnd(5, 8), { look: 0.15 }),
    Ch('se estira'),
    T({ aLx: -2.9, aLz: 0.25, eL: -0.15, aRx: -2.9, aRz: -0.25, eR: -0.15, tx: -0.2, hx: -0.35 }, 1.1, null, { look: 0 }),
    Wt(1.2, { look: 0 }),
    T({ ...STAND, x: -0.35, z: 0.3, yaw: -Math.PI / 2 + 0.25 }, 1.0, null, { look: 0.3 }),
    Ch('regresa al setup'),
    WK([[0.1, -0.3], [0.5, -0.9], [CHAIR_X, CHAIR_Z - 0.06]], Math.PI),
    ...sitAtDesk(),
  ];
}
function routinePlay() {
  const dur = rnd(12, 22);
  const out = [Ch('juega en la computadora'), Wt(dur * 0.55, { typing: 1, look: 0.05 })];
  if (Math.random() < 0.5) {
    out.push(
      Ch('se estira en la silla'),
      T({ tx: -0.12, hx: -0.15, aLx: -2.7, aLz: 0.25, eL: -0.3, aRx: -2.7, aRz: -0.25, eR: -0.3 }, 1.0, null, { look: 0 }),
      Wt(1.0, { look: 0 }),
      T({ ...SIT_DESK }, 0.9, null, { look: 0.05 }),
    );
  }
  out.push(Wt(dur * 0.45, { typing: 1, look: 0.05 }));
  return out;
}
const routines = { juego: { w: 2, f: routinePlay }, nevera: { w: 3, f: routineFridge }, cama_sentado: { w: 1.6, f: () => routineBed(false) }, cama_acostado: { w: 2.2, f: () => routineBed(true) }, luna: { w: 1.6, f: routineLook } };
function plan() {
  let pick;
  if (!lastRoutine) pick = 'juego';
  else {
    const keys = Object.keys(routines).filter(k => k !== lastRoutine && k !== prevRoutine || (k === 'juego' && lastRoutine !== 'juego'));
    // tras una salida, a veces se queda jugando un rato
    let total = keys.reduce((a, k) => a + routines[k].w * (k === 'juego' && lastRoutine === 'juego' ? 0 : 1), 0), r = Math.random() * total;
    pick = keys[0];
    for (const k of keys) { r -= routines[k].w; if (r <= 0) { pick = k; break; } }
    if (lastRoutine !== 'juego' && Math.random() < 0.6) pick = 'juego';
  }
  prevRoutine = lastRoutine; lastRoutine = pick;
  queue.push(...routines[pick].f());
}

const _hv = new THREE.Vector3();
const STAND_KEYS = Object.keys(STAND).filter(k => k !== 'x' && k !== 'z' && k !== 'yaw');
function updateHeld() {
  if (!heldState.on) return;
  armR.hand.updateWorldMatrix(true, false);
  const p = _hv.set(0, -0.03, 0.035); armR.hand.localToWorld(p);
  heldCan.position.copy(p);
  heldCan.rotation.set(heldState.tilt, root.rotation.y, 0);
}

function simStep(dt) {
  if (!cur) { if (!queue.length) plan(); cur = queue.shift(); initStep(cur); }
  let guard = 0;
  while (cur && stepRun(cur, dt) && guard++ < 8) {
    cur = queue.shift();
    if (!cur) { plan(); cur = queue.shift(); }
    initStep(cur);
    dt = 0;
  }
  applyPose(dt || 0.0001);
  updateHeld();
}

/* ---------- pantalla del monitor animada ---------- */
let screenAcc = 0;
function drawScreen(t) {
  const w = 256, h = 160, c = sctx;
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1a0f3d'); g.addColorStop(1, '#07040f');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    const x = (Math.sin(t * 0.7 + i * 1.7) * 0.5 + 0.5) * w, y = (Math.cos(t * 0.5 + i * 2.3) * 0.5 + 0.5) * h;
    const r = c.createRadialGradient(x, y, 2, x, y, 70); r.addColorStop(0, `rgba(${150 + i * 14},90,255,.55)`); r.addColorStop(1, 'rgba(60,20,160,0)');
    c.fillStyle = r; c.fillRect(0, 0, w, h);
  }
  c.strokeStyle = 'rgba(210,190,255,.8)'; c.lineWidth = 2; c.beginPath();
  for (let x = 0; x <= w; x += 8) { const y = h * 0.62 + Math.sin(x * 0.05 + t * 3) * 14 + Math.sin(x * 0.13 - t * 2) * 6; x ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  const px = (t * 90) % (w + 40) - 20; c.fillStyle = '#fff'; c.fillRect(px, h * 0.62 - 20 + Math.sin(t * 6) * 6, 6, 6);
  c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '10px monospace'; c.fillText('SCORE ' + String(Math.floor(t * 137) % 99999).padStart(5, '0'), 8, 14);
  c.fillStyle = 'rgba(180,255,200,.8)'; c.fillRect(8, h - 14, 60 + Math.sin(t) * 20, 5);
  screenTex.needsUpdate = true;
}

/* ---------- cámara frontal que llena el widget ---------- */
const target = new THREE.Vector3(0, 1.0, -1.8);
const cam = { yaw: 0, pitch: 0.08, ty: 0, tp: 0.08, dist: 7.4, px: 0, follow: false };
let dragging = false, lx = 0, ly = 0, lastInput = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); lastInput = performance.now(); });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  cam.ty = Math.max(-0.2, Math.min(0.2, cam.ty - (e.clientX - lx) * 0.0035));
  cam.tp = Math.max(0.04, Math.min(0.18, cam.tp + (e.clientY - ly) * 0.002));
  lx = e.clientX; ly = e.clientY; lastInput = performance.now();
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => { cam.ty = 0; cam.tp = 0.08; });
const PIV = new THREE.Vector3(0, 1.15, 0);
function placeCam(R, yaw, pitch) {
  camera.position.set(PIV.x + Math.sin(yaw) * Math.cos(pitch) * R, PIV.y + Math.sin(pitch) * R, PIV.z + Math.cos(yaw) * Math.cos(pitch) * R);
  camera.lookAt(PIV); camera.updateMatrixWorld(true);
}
function fitCamera() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 1 ? 40 : 30; camera.updateProjectionMatrix();
  // distancia mínima para ver TODO el cuarto (8 esquinas) con un margen pequeño
  const v = new THREE.Vector3();
  let R = 4;
  for (; R < 40; R += 0.1) {
    placeCam(R, 0, 0.08); let ok = true;
    for (const x of [-2.08, 2.08]) for (const y of [-0.08, H + 0.08]) for (const z of [-1.85, 1.8]) { v.set(x, y, z).project(camera); if (Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.99) ok = false; }
    if (ok) break;
  }
  cam.dist = cam.fixed || R;
  camera.updateProjectionMatrix();
}
addEventListener('resize', fitCamera); fitCamera();
function updateCamera(dt, t) {
  if (!dragging && performance.now() - lastInput > 3000) cam.ty += (Math.sin(t * 0.22) * 0.06 - cam.ty) * Math.min(1, dt * 0.4);
  cam.yaw += (cam.ty - cam.yaw) * Math.min(1, dt * 5); cam.pitch += (cam.tp - cam.pitch) * Math.min(1, dt * 5);
  placeCam(cam.dist, cam.yaw, cam.pitch);
}


/* ---------- fusión de geometría estática: de cientos de draw calls a pocas decenas ---------- */
function mergeStatic() {
  scene.updateMatrixWorld(true);
  const buckets = new Map(), remove = [];
  const walk = (o) => {
    if (o.userData.dyn || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && o.geometry && !Array.isArray(o.material) && (!o.material.transparent || o.material.userData.mergeOK) && !(o.material.map && o.material.map.isCanvasTexture && o.material.map === screenTex)) {
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
      if (!g.attributes.uv || !g.attributes.normal) { g.dispose(); return; }
      g.applyMatrix4(o.matrixWorld);
      let b = buckets.get(key); if (!b) { b = { mat: o.material, c: o.castShadow, r: o.receiveShadow, geos: [] }; buckets.set(key, b); }
      b.geos.push(g); remove.push(o); return;
    }
    for (const c of o.children.slice()) walk(c);
  };
  for (const c of scene.children.slice()) walk(c);
  for (const o of remove) { o.parent && o.parent.remove(o); if (o.geometry) o.geometry.dispose(); }
  for (const b of buckets.values()) {
    const g = mergeGeometries(b.geos, false); b.geos.forEach(x => x.dispose());
    if (!g) continue;
    const m = new THREE.Mesh(g, b.mat); m.castShadow = b.c; m.receiveShadow = b.r; m.matrixAutoUpdate = false; m.renderOrder = b.mat.transparent ? 1 : 0; scene.add(m);
  }
}
mergeStatic();
/* fusión local de los grupos animados (personaje, silla, puerta): mismas poses, menos draw calls */
function mergeLocal(g) {
  const buckets = new Map(), rem = [];
  for (const c of g.children.slice()) {
    if (c.isMesh && !c.isInstancedMesh && !c.userData.dyn && !Array.isArray(c.material) && !c.material.transparent && c.geometry) {
      c.updateMatrix();
      const key = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '');
      let ge = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const n of Object.keys(ge.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') ge.deleteAttribute(n);
      if (!ge.attributes.uv || !ge.attributes.normal) { ge.dispose(); continue; }
      ge.applyMatrix4(c.matrix);
      let b = buckets.get(key); if (!b) { b = { mat: c.material, c: c.castShadow, r: c.receiveShadow, geos: [] }; buckets.set(key, b); }
      b.geos.push(ge); rem.push(c);
    } else if (c.children.length && !c.userData.dyn) mergeLocal(c);
  }
  for (const c of rem) { g.remove(c); c.geometry.dispose(); }
  for (const b of buckets.values()) { const ge = mergeGeometries(b.geos, false); b.geos.forEach(x => x.dispose()); if (!ge) continue; const m = new THREE.Mesh(ge, b.mat); m.castShadow = b.c; m.receiveShadow = b.r; g.add(m); }
}
mergeLocal(root); mergeLocal(chair); mergeLocal(doorHinge);

/* ---------- optimización: objetos estáticos congelados ---------- */
scene.updateMatrixWorld(true);
for (const o of [bedG, deskG]) o.traverse(c => { c.matrixAutoUpdate = false; c.updateMatrix(); });
fans.forEach(f => { f.matrixAutoUpdate = true; });

/* ---------- bucle principal ---------- */
let frameN = 0, last = performance.now(), tsec = 0, running = true, frameAvg = 16, lowT = 0, hiT = 0;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tsec += dt;
  simStep(dt);
  screenAcc += dt;
  if (screenAcc > (isMobile ? 0.14 : 0.09)) { screenAcc = 0; drawScreen(tsec); }
  // vida en las luces
  moonMat.opacity = 0.93 + Math.sin(tsec * 0.6) * 0.03;
  monLight.intensity = 1.5 + Math.sin(tsec * 3.1) * 0.25 + Math.sin(tsec * 7.3) * 0.12;
  fans.forEach((f, i) => { f.rotation.x += dt * (3 + i); });
  if (fridgeGlow) fridgeGlow.material.opacity = Math.min(0.3, fridgeLight.intensity * 0.22);
  if ((frameN++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
  updateCamera(dt, tsec);
  renderer.render(scene, camera);
  // calidad adaptable
  frameAvg += (dt * 1000 - frameAvg) * 0.05;
  if (frameAvg > 22) { lowT += dt; hiT = 0; } else if (frameAvg < 13) { hiT += dt; lowT = 0; } else { lowT = hiT = 0; }
  if (lowT > 1.5 && pixelRatio > 0.6) { pixelRatio = Math.max(0.6, pixelRatio - 0.2); renderer.setPixelRatio(pixelRatio); fitCamera(); lowT = 0; }
  else if (hiT > 3 && pixelRatio < maxPR) { pixelRatio = Math.min(maxPR, pixelRatio + 0.1); renderer.setPixelRatio(pixelRatio); fitCamera(); hiT = 0; }
  if (frameAvg > 34 && keyLight.shadow.mapSize.x > 512) { keyLight.shadow.mapSize.set(512, 512); keyLight.shadow.map?.dispose(); keyLight.shadow.map = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) running = false;
  else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
});

simStep(0.016); drawScreen(0);
requestAnimationFrame(frame);
requestAnimationFrame(() => document.getElementById('loader')?.classList.add('hide'));

/* utilidades de depuración / pruebas */
window.__room = {
  advance(sec) { const n = Math.ceil(sec / 0.033); for (let i = 0; i < n; i++) { tsec += 0.033; simStep(0.033); } return activity; },
  force(n) { queue.length = 0; cur = null; lastRoutine = n; prevRoutine = ''; queue.push(...routines[n].f()); },
  bench(n = 20) { const gl = renderer.getContext(), px = new Uint8Array(4); let calls = 0, tris = 0; const t0 = performance.now(); for (let i = 0; i < n; i++) { simStep(0.016); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); calls = renderer.info.render.calls; tris = renderer.info.render.triangles; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return { ms: Math.round((performance.now() - t0) / n), calls, tris, geos: renderer.info.memory.geometries, lights: scene.children.filter(c => c.isLight).length }; },
  get activity() { return activity; }, S, queue, scene, renderer, camera, keyLight,
  render() { updateCamera(0.5, tsec); drawScreen(tsec); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); },
  setTarget(x, y, z) { target.set(x, y, z); },
  setCam(y, p, d) { cam.ty = cam.yaw = y; cam.tp = cam.pitch = p; if (d) { cam.dist = cam.fixed = d; } },
  setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); },
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
