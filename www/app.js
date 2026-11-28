import * as THREE from './vendor/three.module.min.js';

/* ============================================================
   Cuarto Gamer 3D — escena Three.js con personita autónoma
   ============================================================ */

const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, isMobile ? 1.75 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06040c);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

const W = 4, D = 3.6, H = 2.4;           // cuarto: x ±2, z ±1.8, alto 2.4
const SEAT = 0.36, DESK = 0.62, BED = 0.38;

/* ---------- utilidades de materiales / texturas ---------- */
const VIOLET = 0x8b5cf6, VIOLET2 = 0x6d3df0;
function mat(color, rough = 0.6, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.5, ...extra });
}
function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noise(ctx, w, h, n, a, light = true) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() * 255 | 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${a})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}
function box(w, h, d, m, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  if (shadow) { o.castShadow = true; o.receiveShadow = true; }
  parent.add(o); return o;
}
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, parent = scene, seg = 20) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  parent.add(o); return o;
}
function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
const ledMat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
/* tira LED con halo */
function led(w, h, d, x, y, z, color = VIOLET, parent = scene, halo = 3) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ledMat(color)));
  const hs = new THREE.Mesh(new THREE.BoxGeometry(w + (w > d ? 0 : halo * 0.02), h + (h > 0.03 ? 0 : halo * 0.02), d + (d > w ? 0 : halo * 0.02)), glowMat(color, 0.16));
  g.add(hs);
  parent.add(g); return g;
}

/* ---------- entorno para reflejos (barato, una sola vez) ---------- */
{
  const pm = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene();
  es.background = new THREE.Color(0x0a0714);
  const panel = (c, i, x, y, z, sx, sy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  panel(0x7c4dff, 6, -5, 3, 0, 8, 1.2); panel(0x7c4dff, 5, 5, 3, 0, 8, 1.2); panel(0xffffff, 3, 0, 5, 2, 4, 3); panel(0x5b3bd6, 3, 0, 1, -5, 8, 2);
  scene.environment = pm.fromScene(es, 0.04).texture;
  pm.dispose();
}

/* ---------- iluminación ---------- */
scene.add(new THREE.HemisphereLight(0x6a6a78, 0x0c0c12, 0.75));
const keyLight = new THREE.PointLight(0xf2f0ff, 8, 9, 2);
keyLight.position.set(0.2, 1.95, 0.7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
keyLight.shadow.bias = -0.0008; keyLight.shadow.normalBias = 0.02; keyLight.shadow.radius = 3;
keyLight.shadow.camera.near = 0.3; keyLight.shadow.camera.far = 7;
scene.add(keyLight);
const vL1 = new THREE.PointLight(0x7c4dff, 2.4, 4.5, 2); vL1.position.set(-1.7, 2.25, 0.2); scene.add(vL1);
const vL2 = new THREE.PointLight(0x7c4dff, 2.4, 4.5, 2); vL2.position.set(1.7, 2.25, -0.2); scene.add(vL2);
const vL3 = new THREE.PointLight(0x9b6bff, 1.6, 4.5, 2); vL3.position.set(0, 2.2, -1.6); scene.add(vL3);
const monLight = new THREE.PointLight(0x9d7bff, 1.6, 2.4, 2); monLight.position.set(0.8, 0.95, -1.35); scene.add(monLight);
const fridgeLight = new THREE.PointLight(0xa78bfa, 0.0, 1.6, 2); fridgeLight.position.set(1.72, 0.45, -1.45); scene.add(fridgeLight);
const charLight = new THREE.PointLight(0xdad4ff, 1.4, 1.8, 2); scene.add(charLight);
const projSpot = new THREE.SpotLight(0xb9adff, 7, 6, 0.55, 1, 2);
projSpot.position.set(0.0, 2.28, 0.35); projSpot.target.position.set(-2, 1.4, 0.35);
scene.add(projSpot, projSpot.target);

/* ---------- cascarón del cuarto ---------- */
const floorTex = canvasTex(1024, 1024, (c, w, h) => {
  c.fillStyle = '#2a2a30'; c.fillRect(0, 0, w, h);
  const n = 8, ph = h / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 2; j++) {
      const off = (i % 2) * w / 4, pw = w / 2;
      const v = 38 + Math.random() * 22 | 0;
      c.fillStyle = `rgb(${v},${v},${v + 6})`;
      c.fillRect(j * pw + off - (off ? pw : 0), i * ph + 1.5, pw - 2, ph - 3);
      if (off) c.fillRect(j * pw + off, i * ph + 1.5, pw - 2, ph - 3);
      for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; c.fillRect(j * pw + off + Math.random() * pw, i * ph + Math.random() * ph, 80 + Math.random() * 120, 1); }
    }
  }
  noise(c, w, h, 6000, 0.05);
}, [2, 2]);
const floorMat = mat(0xffffff, 0.42, 0.05, { map: floorTex, bumpMap: floorTex, bumpScale: 0.6, envMapIntensity: 0.3, color: 0xb8b8c0 });
const floor = box(W + 0.4, 0.2, D + 0.4, mat(0x222228, 0.5), 0, -0.1, 0.1);
floor.material = [floor.material, floor.material, floorMat, floor.material, floor.material, floor.material];
floor.material[2] = floorMat;

const wallMat = mat(0x80808a, 0.92, 0, { envMapIntensity: 0.2 });
box(W + 0.4, H + 0.2, 0.2, wallMat, 0, H / 2, -1.9);
box(0.2, H, D, wallMat, -2.1, H / 2, 0);
box(0.2, H, D, wallMat, 2.1, H / 2, 0);
box(W + 0.4, 0.2, D + 0.4, mat(0x1e1e24, 0.9), 0, H + 0.1, 0.1);
// zócalos negros
const skirt = mat(0x0c0c10, 0.5);
box(W, 0.09, 0.03, skirt, 0, 0.045, -1.785, scene, false);
box(0.03, 0.09, D, skirt, -1.985, 0.045, 0, scene, false);
box(0.03, 0.09, D, skirt, 1.985, 0.045, 0, scene, false);

/* LED perimetral del techo */
led(W, 0.02, 0.02, 0, H - 0.02, -1.78, VIOLET);
led(0.02, 0.02, D, -1.98, H - 0.02, 0, VIOLET);
led(0.02, 0.02, D, 1.98, H - 0.02, 0, VIOLET);
// LED blanco suave tras el escritorio / cabecera
led(1.5, 0.015, 0.015, 0.8, 0.0 + 0.04, -1.77, 0xe9e4ff);

/* ---------- alfombra circular con bola 8 ---------- */
{
  const tex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#101013'; c.beginPath(); c.arc(512, 512, 512, 0, 7); c.fill();
    c.fillStyle = '#d9d7dc'; c.beginPath(); c.arc(512, 512, 360, 0, 7); c.fill();
    c.fillStyle = '#101013'; c.font = 'bold 470px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('8', 512, 548);
    for (let i = 0; i < 30000; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 505;
      c.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)'; c.fillRect(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, 2, 2);
    }
  });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), mat(0xffffff, 1, 0, { map: tex, bumpMap: tex, bumpScale: 1.2, envMapIntensity: 0.1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0.0, 0.006, 0.55); rug.receiveShadow = true; scene.add(rug);
  // grosor de alfombra
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.012, 64, 1, true), mat(0x101013, 1));
  rim.position.set(0, 0.006, 0.55); scene.add(rim);
}

/* ---------- cama individual (lado izquierdo, opuesto al setup) ---------- */
const bedG = new THREE.Group(); scene.add(bedG);
{
  const frame = mat(0x0f0f13, 0.5, 0.2);
  box(0.94, 0.2, 2.0, frame, -1.5, 0.12, -0.8, bedG);
  box(0.92, 0.17, 1.98, mat(0x2a2832, 0.9), -1.5, 0.295, -0.8, bedG);                 // colchón
  box(0.96, 0.78, 0.07, mat(0x16151b, 0.7), -1.5, 0.5, -1.76, bedG);                    // cabecera
  const fabric = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#34313d'; c.fillRect(0, 0, w, h); noise(c, w, h, 9000, 0.12); }, [3, 3]);
  const duvet = mat(0xffffff, 1, 0, { map: fabric, bumpMap: fabric, bumpScale: 1.5, color: 0x2e2b39, envMapIntensity: 0.1 });
  const quilt = box(0.98, 0.07, 1.25, duvet, -1.5, 0.4, -0.3, bedG);
  quilt.geometry = new THREE.BoxGeometry(0.98, 0.07, 1.25, 8, 1, 8);
  const blanket = box(0.8, 0.03, 0.62, mat(0x4b4754, 1, 0, { map: fabric, color: 0x5b5766 }), -1.5, 0.45, -0.18, bedG);
  blanket.rotation.y = 0.04;
  const pillowM = mat(0x77747f, 0.95, 0, { map: fabric, color: 0x8a8794 });
  for (const [x, z, s] of [[-1.5, -1.55, 1], [-1.5, -1.24, 0.78]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.13, 0.36 * s, 6, 3, 6), pillowM);
    p.position.set(x, 0.455 + (s < 1 ? 0.08 : 0), z); p.castShadow = p.receiveShadow = true; bedG.add(p);
    // redondeo simple de la almohada
    const pos = p.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const x2 = pos.getX(i), z2 = pos.getZ(i); pos.setY(i, y * (1 - 0.5 * ((x2 / (0.31 * s)) ** 2 + (z2 / (0.18 * s)) ** 2) * 0.5)); }
    p.geometry.computeVertexNormals();
  }
  led(0.9, 0.012, 0.012, -1.5, 0.03, 0.2, VIOLET, bedG);
  led(0.012, 0.012, 1.95, -1.03, 0.03, -0.8, VIOLET, bedG);
}

/* ---------- paneles acústicos y repisas ---------- */
const feltTex = canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#26262b'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 16) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(i, 0, 3, h); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(i + 3, 0, 2, h); }
  noise(c, w, h, 12000, 0.12);
});
const feltMat = mat(0xffffff, 1, 0, { map: feltTex, bumpMap: feltTex, bumpScale: 1.2, envMapIntensity: 0.1 });
function panel(w, h, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  box(w, h, 0.05, feltMat, 0, 0, 0.025, g);
  led(w * 0.96, 0.012, 0.01, 0, -h / 2 - 0.012, 0.045, VIOLET2, g, 2);
  scene.add(g); return g;
}
for (const x of [-1.78, -1.5, -1.22]) panel(0.25, 0.8, x, 1.5, -1.78);          // sobre la cama
panel(0.5, 0.5, 1.975, 1.5, 0.15, -Math.PI / 2); panel(0.5, 0.5, 1.975, 1.5, 0.75, -Math.PI / 2);

const shelfM = mat(0x0b0b0e, 0.45, 0.1);
function shelf(w, x, y, z = -1.7, d = 0.2, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  box(w, 0.035, d, shelfM, 0, 0, 0, g);
  led(w * 0.96, 0.01, 0.012, 0, -0.024, d / 2 - 0.02, VIOLET, g, 2);
  scene.add(g); return g;
}

/* ---------- accesorios: control, bocina, audífonos ---------- */
function makeController(color = 0xe9e9ee) {
  const g = new THREE.Group();
  const m = mat(color, 0.4, 0, { envMapIntensity: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12), m); body.scale.set(1.5, 0.55, 0.9); g.add(body);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 6, 10), m);
    grip.position.set(s * 0.075, -0.012, 0.012); grip.rotation.z = s * 0.35; grip.rotation.x = 0.35; g.add(grip);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), mat(0x111114, 0.5));
    st.position.set(s * 0.035, 0.03, 0.025); g.add(st);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.004, 0.012), ledMat(VIOLET)); bar.position.set(0, 0.034, -0.018); g.add(bar);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function makeHeadphones(parent, scale = 1) {
  const m = mat(0x0c0c0f, 0.45, 0.2);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 8, 32, Math.PI), m);
  band.scale.setScalar(scale); parent.add(band);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 20), m);
    cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.17 * scale, 0, 0); parent.add(cup);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 20), ledMat(VIOLET));
    ring.rotation.y = Math.PI / 2; ring.position.set(s * 0.196 * scale, 0, 0); parent.add(ring);
  }
}
function makeSpeaker(h = 0.22, w = 0.12, d = 0.13) {
  const g = new THREE.Group(); const m = mat(0x0b0b0e, 0.5, 0.1);
  box(w, h, d, m, 0, h / 2, 0, g);
  const wf = new THREE.Mesh(new THREE.CircleGeometry(w * 0.34, 24), mat(0x16161b, 0.7)); wf.position.set(0, h * 0.34, d / 2 + 0.001); g.add(wf);
  const tw = new THREE.Mesh(new THREE.CircleGeometry(w * 0.15, 20), mat(0x1d1d24, 0.5)); tw.position.set(0, h * 0.8, d / 2 + 0.001); g.add(tw);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 8), ledMat(VIOLET)); dot.position.set(w * 0.35, h * 0.08, d / 2 + 0.002); g.add(dot);
  return g;
}

/* repisas */
{
  const s1 = shelf(1.2, -0.45, 1.4, -1.7);                       // repisa media
  const c = makeController(0xeeeeF2); c.position.set(-0.7, 0.04, 0.0); s1.add(c);
  const sp = makeSpeaker(0.24, 0.13, 0.13); sp.position.set(-0.15, 0.0175, 0); s1.add(sp);
  const s2 = shelf(1.15, 0.85, 1.25, -1.7);                      // sobre el escritorio
  const st = new THREE.Group(); st.position.set(0.2, 0.0175, 0); s2.add(st);
  cyl(0.06, 0.07, 0.012, mat(0x0c0c10, 0.4, 0.3), 0, 0.006, 0, st);
  cyl(0.012, 0.012, 0.2, mat(0x0c0c10, 0.4, 0.3), 0, 0.1, 0, st);
  const hp = new THREE.Group(); hp.position.set(0, 0.24, 0); hp.scale.setScalar(0.62); makeHeadphones(hp); st.add(hp);
  const sp2 = makeSpeaker(0.18, 0.11, 0.12); sp2.position.set(-0.35, 0.0175, 0); s2.add(sp2);
  const sp3 = makeSpeaker(0.18, 0.11, 0.12); sp3.position.set(0.45, 0.0175, 0); s2.add(sp3);
  // panel perforado (pegboard) en pared derecha con control colgado
  const peg = canvasTex(256, 256, (c2, w, h) => {
    c2.fillStyle = '#1a1a1f'; c2.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c2.fillStyle = '#050507'; c2.beginPath(); c2.arc(x, y, 3.2, 0, 7); c2.fill(); }
  }, [2, 2]);
  const pg = new THREE.Group(); pg.position.set(1.975, 1.25, -0.95); pg.rotation.y = -Math.PI / 2; scene.add(pg);
  box(0.8, 0.62, 0.025, mat(0xffffff, 0.8, 0, { map: peg, bumpMap: peg, bumpScale: 1 }), 0, 0, 0.0125, pg);
  led(0.8, 0.01, 0.01, 0, -0.32, 0.03, VIOLET, pg, 2);
  const pc = makeController(0xf1f1f4); pc.position.set(-0.16, 0.02, 0.06); pc.rotation.set(-Math.PI / 2 + 0.1, 0, 0); pg.add(pc);
  const hook = cyl(0.004, 0.004, 0.05, mat(0x888890, 0.4, 0.8), -0.16, 0.12, 0.04, pg); hook.rotation.x = Math.PI / 2;
  const pc2 = makeController(0x15151a); pc2.position.set(0.18, 0.0, 0.06); pc2.rotation.set(-Math.PI / 2 + 0.1, 0, 0.1); pg.add(pc2);
  const shl = shelf(0.7, 0, -0.42, 0.14, 0.2, 0); pg.add(shl); shl.position.set(0, -0.42, 0.1);
  const hp2 = new THREE.Group(); hp2.position.set(0.12, 0.03, 0); hp2.scale.setScalar(0.5); hp2.rotation.x = -Math.PI / 2 + 0.0; makeHeadphones(hp2); shl.add(hp2);
}

/* ---------- escritorio / setup gamer ---------- */
const deskG = new THREE.Group(); scene.add(deskG);
const screenCanvas = document.createElement('canvas'); screenCanvas.width = 320; screenCanvas.height = 192;
const sctx = screenCanvas.getContext('2d');
const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
{
  const top = mat(0x0d0d11, 0.35, 0.15, { envMapIntensity: 0.9 });
  box(1.3, 0.04, 0.7, top, 0.8, DESK - 0.02, -1.45, deskG);
  const leg = mat(0x070709, 0.4, 0.5);
  box(0.04, DESK - 0.04, 0.6, leg, 0.2, (DESK - 0.04) / 2, -1.45, deskG);
  box(0.04, DESK - 0.04, 0.6, leg, 1.4, (DESK - 0.04) / 2, -1.45, deskG);
  box(1.2, 0.2, 0.02, leg, 0.8, DESK - 0.14, -1.77, deskG);
  led(1.26, 0.012, 0.012, 0.8, DESK - 0.045, -1.12, VIOLET, deskG);
  led(0.012, 0.012, 0.66, 0.17, DESK - 0.045, -1.45, VIOLET, deskG, 2);
  led(0.012, 0.012, 0.66, 1.43, DESK - 0.045, -1.45, VIOLET, deskG, 2);
  // mousepad
  const mp = box(0.85, 0.006, 0.32, mat(0x0a0a0d, 0.9), 0.82, DESK + 0.003, -1.3, deskG, false);
  led(0.85, 0.004, 0.006, 0.82, DESK + 0.008, -1.14, VIOLET, deskG, 1);
  // monitor
  const mon = new THREE.Group(); mon.position.set(0.82, DESK, -1.62); deskG.add(mon);
  box(0.2, 0.012, 0.14, mat(0x0a0a0d, 0.4, 0.5), 0, 0.006, 0, mon);
  box(0.03, 0.18, 0.03, mat(0x0a0a0d, 0.4, 0.5), 0, 0.09, -0.02, mon);
  box(0.66, 0.38, 0.03, mat(0x050507, 0.4, 0.2), 0, 0.3, -0.01, mon);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  scr.position.set(0, 0.3, 0.0056); mon.add(scr);
  // teclado
  const kb = new THREE.Group(); kb.position.set(0.58, DESK + 0.006, -1.3); deskG.add(kb);
  box(0.36, 0.02, 0.12, mat(0x0b0b0e, 0.5, 0.2), 0, 0.01, 0, kb);
  const keys = canvasTex(256, 96, (c, w, h) => {
    c.fillStyle = '#0a0a0d'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) { c.fillStyle = `hsl(${262 + k * 2},85%,${50 + r * 2}%)`; c.fillRect(6 + k * 16.2, 6 + r * 17.5, 12, 13); }
  });
  const kt = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.11), new THREE.MeshBasicMaterial({ map: keys, toneMapped: false, opacity: 0.9, transparent: true }));
  kt.rotation.x = -Math.PI / 2; kt.position.y = 0.0205; kb.add(kt);
  // mouse
  const ms = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.04, 6, 10), mat(0x0b0b0e, 0.4, 0.2)); ms.rotation.x = Math.PI / 2; ms.scale.set(1, 1, 0.55); ms.position.set(1.05, DESK + 0.018, -1.28); ms.castShadow = true; deskG.add(ms);
  led(0.006, 0.004, 0.05, 1.05, DESK + 0.034, -1.28, VIOLET, deskG, 1);
  // bocinas
  const sL = makeSpeaker(0.24, 0.13, 0.14); sL.position.set(0.3, DESK, -1.65); deskG.add(sL);
  const sR = makeSpeaker(0.24, 0.13, 0.14); sR.position.set(1.34, DESK, -1.65); deskG.add(sR);
  // posavasos
  cyl(0.05, 0.05, 0.004, mat(0x0a0a0d, 0.7), 1.3, DESK + 0.002, -1.3, deskG);
  // torre PC bajo el escritorio
  const tw = new THREE.Group(); tw.position.set(1.25, 0, -1.55); deskG.add(tw);
  box(0.22, 0.42, 0.42, mat(0x0a0a0e, 0.4, 0.3), 0, 0.21, 0, tw);
  led(0.006, 0.34, 0.006, -0.112, 0.21, 0.2, VIOLET, tw, 2);
  led(0.14, 0.006, 0.006, -0.0, 0.08, 0.212, VIOLET, tw, 2);
  // control sobre el escritorio
  const dc = makeController(0xf0f0f4); dc.position.set(0.28, DESK + 0.018, -1.3); dc.rotation.y = 0.3; deskG.add(dc);
}

/* silla gamer (rueda, gira y se desplaza) */
const chair = new THREE.Group(); scene.add(chair);
{
  const blk = mat(0x111115, 0.6), acc = mat(0x2d2150, 0.7), met = mat(0x1a1a20, 0.35, 0.7);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const arm = box(0.3, 0.025, 0.04, met, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15, chair); arm.rotation.y = -a;
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), blk); w.position.set(Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29); w.castShadow = true; chair.add(w);
  }
  cyl(0.03, 0.03, 0.22, met, 0, 0.18, 0, chair);
  const seat = box(0.46, 0.07, 0.46, blk, 0, SEAT - 0.035, 0, chair);
  box(0.06, 0.05, 0.44, acc, -0.2, SEAT - 0.01, 0, chair); box(0.06, 0.05, 0.44, acc, 0.2, SEAT - 0.01, 0, chair);
  const back = new THREE.Group(); back.position.set(0, SEAT + 0.02, -0.22); back.rotation.x = -0.12; chair.add(back);
  box(0.4, 0.56, 0.08, blk, 0, 0.28, 0, back);
  box(0.07, 0.5, 0.1, acc, -0.2, 0.3, 0.01, back); box(0.07, 0.5, 0.1, acc, 0.2, 0.3, 0.01, back);
  box(0.3, 0.14, 0.09, blk, 0, 0.66, 0, back);
  box(0.16, 0.012, 0.01, ledMat(VIOLET), 0, 0.4, 0.045, back);
  for (const s of [-1, 1]) { box(0.04, 0.025, 0.26, blk, s * 0.27, SEAT + 0.17, -0.02, chair); box(0.03, 0.15, 0.04, met, s * 0.27, SEAT + 0.09, -0.1, chair); }
}
const CHAIR_Z = -0.85, CHAIR_X = 0.8;
chair.position.set(CHAIR_X, 0, CHAIR_Z); chair.rotation.y = Math.PI;

/* ---------- mini refrigerador negro ---------- */
const fridgeG = new THREE.Group(); fridgeG.position.set(1.72, 0, -1.55); scene.add(fridgeG);
const doorHinge = new THREE.Group();
const cans = [];
let heldCan;
function makeCan() {
  const g = new THREE.Group();
  const tex = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = '#2b1a6b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#8b5cf6'; c.fillRect(0, 22, w, 8); c.fillStyle = '#d8ccff'; c.fillRect(0, 34, w, 3);
    c.fillStyle = '#ffffff'; c.font = 'bold 22px Arial'; c.fillText('⚡', 20, 20);
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.115, 16), mat(0xffffff, 0.3, 0.6, { map: tex }));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.008, 16), mat(0xbbbbc4, 0.25, 0.9));
  top.position.y = 0.0615; g.add(body, top);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
{
  const body = mat(0x09090c, 0.35, 0.25, { envMapIntensity: 0.8 });
  const fw = 0.5, fh = 0.75, fd = 0.5;
  box(0.02, fh, fd, body, -fw / 2 + 0.01, fh / 2, 0, fridgeG); box(0.02, fh, fd, body, fw / 2 - 0.01, fh / 2, 0, fridgeG);
  box(fw, 0.02, fd, body, 0, fh - 0.01, 0, fridgeG); box(fw, 0.03, fd, body, 0, 0.015, 0, fridgeG);
  box(fw, fh, 0.02, mat(0x050507, 0.6), 0, fh / 2, -fd / 2 + 0.01, fridgeG);
  const inner = mat(0x2a2542, 0.5, 0, { emissive: 0x3a2d7a, emissiveIntensity: 0.5 });
  box(fw - 0.04, 0.012, fd - 0.04, inner, 0, 0.3, 0, fridgeG); box(fw - 0.04, 0.012, fd - 0.04, inner, 0, 0.52, 0, fridgeG);
  led(0.4, 0.008, 0.008, 0, fh - 0.04, fd / 2 - 0.05, VIOLET, fridgeG, 2);
  led(0.006, 0.7, 0.006, -0.22, fh / 2, fd / 2 - 0.04, VIOLET2, fridgeG, 2); led(0.006, 0.7, 0.006, 0.22, fh / 2, fd / 2 - 0.04, VIOLET2, fridgeG, 2);
  for (const [x, y] of [[-0.12, 0.3], [0.0, 0.3], [0.12, 0.3], [-0.06, 0.52], [0.06, 0.52]]) {
    const c = makeCan(); c.position.set(x, y + 0.0725, 0.0); fridgeG.add(c); cans.push(c);
  }
  for (const [x, y] of [[-0.12, 0.52], [0.12, 0.52]]) { const c = makeCan(); c.position.set(x, y + 0.0725, 0.02); fridgeG.add(c); cans.push(c); }
  // puerta de vidrio ahumado, bisagra al lado de la pared
  doorHinge.position.set(fw / 2, 0, fd / 2); fridgeG.add(doorHinge);
  const frame = mat(0x050507, 0.3, 0.4);
  const dg = new THREE.Group(); dg.position.x = -fw / 2; doorHinge.add(dg);
  box(fw, 0.05, 0.03, frame, 0, 0.025 + 0.0, 0.015, dg); box(fw, 0.05, 0.03, frame, 0, fh - 0.025, 0.015, dg);
  box(0.05, fh, 0.03, frame, -fw / 2 + 0.025, fh / 2, 0.015, dg); box(0.05, fh, 0.03, frame, fw / 2 - 0.025, fh / 2, 0.015, dg);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.08, fh - 0.08, 0.012), new THREE.MeshPhysicalMaterial({ color: 0x1a1426, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, envMapIntensity: 1.4 }));
  glass.position.set(0, fh / 2, 0.015); dg.add(glass);
  box(0.018, 0.22, 0.03, mat(0x777780, 0.3, 0.9), -fw / 2 + 0.05, fh / 2, 0.04, dg);   // manija
  doorHinge.userData.dg = dg;
  heldCan = makeCan(); heldCan.visible = false; scene.add(heldCan);
}
let deskCan = makeCan(); deskCan.position.set(1.3, DESK + 0.0625, -1.3); deskCan.visible = false; scene.add(deskCan);

/* ---------- proyector de techo + proyección de luna ---------- */
const projG = new THREE.Group(); projG.position.set(0.0, H, 0.35); scene.add(projG);
{
  const pm = mat(0x0b0b0f, 0.4, 0.3);
  cyl(0.02, 0.02, 0.18, pm, 0, -0.09, 0, projG);
  const body = box(0.36, 0.13, 0.3, pm, 0, -0.245, 0, projG);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 20), pm); lens.rotation.z = Math.PI / 2; lens.position.set(-0.2, -0.245, 0); lens.castShadow = true; projG.add(lens);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), ledMat(0xd9ceff)); glow.rotation.y = -Math.PI / 2; glow.position.set(-0.2355, -0.245, 0); projG.add(glow);
  box(0.14, 0.008, 0.18, mat(0x16161c, 0.6), 0.05, -0.18, 0, projG);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), ledMat(0x66ff99)); dot.position.set(0.12, -0.31, 0.1); projG.add(dot);
  // haz
  const L = 2.05, toWall = new THREE.Vector3(-1.98, 1.38, 0.25);
  const lensPos = new THREE.Vector3(-0.24, H - 0.245, 0.35);
  const geo = new THREE.ConeGeometry(1, 1, 4, 1, true); geo.rotateY(Math.PI / 4); geo.translate(0, -0.5, 0); geo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9a86ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.copy(lensPos); beam.lookAt(toWall);
  const len = lensPos.distanceTo(toWall);
  beam.scale.set(1.45, 0.88, len);       // base ≈ tamaño proyección (x: ancho, y: alto)
  beam.scale.set(len * 0.82, len * 0.5, len);
  scene.add(beam);
  projG.userData.beam = beam;
}
// imagen proyectada sobre la pared izquierda (la imagen de referencia)
const lunaTex = new THREE.TextureLoader().load('assets/luna.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; });
lunaTex.colorSpace = THREE.SRGBColorSpace; lunaTex.anisotropy = 4;
const moonMat = new THREE.MeshBasicMaterial({ map: lunaTex, toneMapped: false, transparent: true, opacity: 0.96 });
const moon = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.75), moonMat);
moon.rotation.y = Math.PI / 2; moon.position.set(-1.984, 1.4, 0.3); scene.add(moon);

/* ---------- sombras de contacto falsas (AO barato) ---------- */
{
  const t = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  for (const [x, z, sx, sz] of [[-1.5, -0.8, 1.3, 2.4], [0.8, -1.45, 1.7, 1.0], [1.72, -1.55, 0.8, 0.8]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), m); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.004, z); scene.add(p);
  }
}

/* ============================================================
   PERSONITA 3D (esqueleto jerárquico, animación procedural)
   ============================================================ */
const skin = mat(0xf0d2bf, 0.7), hoodie = mat(0x3a3846, 0.8), pants = mat(0x3b3b46, 0.85), hairM = mat(0x2b2738, 0.45), shoeM = mat(0x0a0a0c, 0.6), soleM = mat(0xe6e6ea, 0.7);
const root = new THREE.Group(); scene.add(root);
const body = new THREE.Group(); root.add(body);
const pelvis = new THREE.Group(); body.add(pelvis);
const torso = new THREE.Group(); pelvis.add(torso);
const headG = new THREE.Group(); headG.position.y = 0.37; torso.add(headG);
function mesh(geo, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
// pelvis y torso
mesh(new THREE.SphereGeometry(0.14, 16, 12), pants, pelvis).scale.set(1.15, 0.7, 0.95);
const tm = mesh(new THREE.CapsuleGeometry(0.15, 0.1, 6, 14), hoodie, torso, 0, 0.19, 0); tm.scale.set(1.12, 1, 0.86);
mesh(new THREE.TorusGeometry(0.12, 0.04, 8, 18), hoodie, torso, 0, 0.35, -0.05).rotation.x = Math.PI / 2.3;        // capucha
mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 10), skin, torso, 0, 0.37, 0.01);
// cabeza
const head = new THREE.Group(); head.position.y = 0.26; headG.add(head);
mesh(new THREE.SphereGeometry(0.25, 28, 20), skin, head).scale.set(1, 0.96, 0.96);
const hair = new THREE.Group(); head.add(hair);
mesh(new THREE.SphereGeometry(0.265, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM, hair, 0, 0.02, -0.03);
mesh(new THREE.SphereGeometry(0.25, 20, 14, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.3), hairM, hair, 0, 0.0, -0.06).scale.set(1.0, 1, 0.95);
for (const [x, y, z, r, rz, rx] of [[0, 0.255, 0.05, 0.075, 0, 0.3], [-0.09, 0.24, 0.1, 0.07, 0.5, 0.5], [0.09, 0.24, 0.1, 0.07, -0.5, 0.5], [-0.17, 0.17, 0.06, 0.07, 0.9, 0.3], [0.17, 0.17, 0.06, 0.07, -0.9, 0.3], [0, 0.23, -0.12, 0.08, 0, -0.5], [-0.12, 0.2, -0.1, 0.07, 0.6, -0.4], [0.12, 0.2, -0.1, 0.07, -0.6, -0.4]]) {
  const c = mesh(new THREE.ConeGeometry(r, 0.15, 7), hairM, hair, x, y, z); c.rotation.set(rx, 0, rz);
}
for (const [x, y, z, rz] of [[-0.1, 0.16, 0.215, 0.15], [0.02, 0.18, 0.225, -0.2], [0.12, 0.15, 0.21, -0.35]]) { const c = mesh(new THREE.ConeGeometry(0.05, 0.12, 6), hairM, hair, x, y, z); c.rotation.set(Math.PI * 0.62, 0, rz); } // flequillo
// cara
const eyeM = mat(0x08070b, 0.3);
const eyes = [];
for (const s of [-1, 1]) {
  const e = mesh(new THREE.SphereGeometry(0.028, 12, 10), eyeM, head, s * 0.085, -0.01, 0.228); e.scale.set(0.9, 1.35, 0.5); eyes.push(e);
  mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), head, s * 0.085 + 0.006, 0.01, 0.245);
  mesh(new THREE.SphereGeometry(0.03, 10, 8), mat(0xf0a59d, 0.9, 0, { transparent: true, opacity: 0.5 }), head, s * 0.15, -0.07, 0.19).scale.set(1, 0.6, 0.3);
}
const mouth = mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12, Math.PI), mat(0x6b3a3a, 0.8), head, 0, -0.085, 0.235); mouth.rotation.z = Math.PI;
// audífonos
const hpG = new THREE.Group(); hpG.position.y = 0.0; head.add(hpG);
{
  const hm = mat(0x0c0c10, 0.45, 0.2);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 8, 28, Math.PI), hm); band.rotation.y = 0; band.rotation.z = 0; band.castShadow = true; hpG.add(band);
  for (const s of [-1, 1]) {
    const cup = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 20), hm, hpG, s * 0.265, 0.0, 0); cup.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 22), ledMat(VIOLET)); ring.rotation.y = Math.PI / 2; ring.position.set(s * 0.296, 0, 0); hpG.add(ring);
  }
}
// brazos
function makeArm(side) {
  const sh = new THREE.Group(); sh.position.set(side * 0.2, 0.3, 0); torso.add(sh);
  mesh(new THREE.SphereGeometry(0.065, 12, 10), hoodie, sh);
  mesh(new THREE.CapsuleGeometry(0.052, 0.14, 6, 10), hoodie, sh, 0, -0.13, 0);
  const el = new THREE.Group(); el.position.y = -0.26; sh.add(el);
  mesh(new THREE.SphereGeometry(0.052, 10, 8), hoodie, el);
  mesh(new THREE.CapsuleGeometry(0.047, 0.12, 6, 10), hoodie, el, 0, -0.12, 0);
  const hand = new THREE.Group(); hand.position.y = -0.255; el.add(hand);
  mesh(new THREE.SphereGeometry(0.05, 12, 10), skin, hand);
  return { sh, el, hand };
}
const armL = makeArm(1), armR = makeArm(-1);   // L = lado +x local
// piernas
function makeLeg(side) {
  const hip = new THREE.Group(); hip.position.set(side * 0.085, -0.01, 0); pelvis.add(hip);
  mesh(new THREE.CapsuleGeometry(0.07, 0.14, 6, 10), pants, hip, 0, -0.13, 0);
  const kn = new THREE.Group(); kn.position.y = -0.26; hip.add(kn);
  mesh(new THREE.CapsuleGeometry(0.06, 0.14, 6, 10), pants, kn, 0, -0.13, 0);
  const ank = new THREE.Group(); ank.position.y = -0.26; kn.add(ank);
  const shoe = mesh(new THREE.BoxGeometry(0.115, 0.07, 0.23), shoeM, ank, 0, -0.03, 0.045);
  mesh(new THREE.BoxGeometry(0.118, 0.022, 0.235), soleM, ank, 0, -0.062, 0.045);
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
  if (blinkT >= 0) { blinkT += dt; const k = Math.abs(Math.sin(blinkT / 0.16 * Math.PI)); eyes.forEach(e => e.scale.y = 1.35 * (1 - 0.9 * k)); if (blinkT > 0.16) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; eyes.forEach(e => e.scale.y = 1.35); } }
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
    for (const key of Object.keys(STAND)) { if (key === 'x' || key === 'z' || key === 'yaw') continue; S[key] += (STAND[key] - S[key]) * r; }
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

function updateHeld() {
  if (!heldState.on) return;
  armR.hand.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(0, -0.03, 0.035); armR.hand.localToWorld(p);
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
  charLight.position.set(S.x + 0.25, 1.5, S.z + 0.7);
  updateHeld();
}

/* ---------- pantalla del monitor animada ---------- */
let screenAcc = 0;
function drawScreen(t) {
  const w = 320, h = 192, c = sctx;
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
  const px = (t * 90) % (w + 40) - 20; c.fillStyle = '#fff'; c.fillRect(px, h * 0.62 - 20 + Math.sin(t * 6) * 6, 8, 8);
  c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '10px monospace'; c.fillText('SCORE ' + String(Math.floor(t * 137) % 99999).padStart(5, '0'), 8, 14);
  c.fillStyle = 'rgba(180,255,200,.8)'; c.fillRect(8, h - 14, 60 + Math.sin(t) * 20, 5);
  screenTex.needsUpdate = true;
}

/* ---------- cámara frontal con paralaje ---------- */
const target = new THREE.Vector3(0, 1.0, -0.15);
const cam = { yaw: 0, pitch: 0.08, ty: 0, tp: 0.08, dist: 7 };
let dragging = false, lx = 0, ly = 0, lastInput = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); lastInput = performance.now(); });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  cam.ty = Math.max(-0.5, Math.min(0.5, cam.ty - (e.clientX - lx) * 0.004));
  cam.tp = Math.max(-0.02, Math.min(0.38, cam.tp + (e.clientY - ly) * 0.003));
  lx = e.clientX; ly = e.clientY; lastInput = performance.now();
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => { cam.ty = 0; cam.tp = 0.08; });
function fitCamera() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = 36;
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dv = (H / 2 + 0.25) / tv, dh = (W / 2 + 0.3) / (tv * camera.aspect);
  cam.dist = cam.fixed || Math.max(dv, dh) + D / 2 + 0.6;
  camera.updateProjectionMatrix();
}
addEventListener('resize', fitCamera); fitCamera();
function updateCamera(dt, t) {
  if (!dragging && performance.now() - lastInput > 4000) { cam.ty += (Math.sin(t * 0.25) * 0.09 - cam.ty) * Math.min(1, dt * 0.5); }
  cam.yaw += (cam.ty - cam.yaw) * Math.min(1, dt * 5); cam.pitch += (cam.tp - cam.pitch) * Math.min(1, dt * 5);
  camera.position.set(target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, target.y + Math.sin(cam.pitch) * cam.dist + 0.0, target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
  camera.lookAt(target);
}

/* ---------- optimización: objetos estáticos congelados ---------- */
scene.updateMatrixWorld(true);
for (const o of [bedG, deskG, floor]) o.traverse(c => { c.matrixAutoUpdate = false; c.updateMatrix(); });

/* ---------- bucle principal ---------- */
let last = performance.now(), tsec = 0, running = true, frameAvg = 16, lowT = 0, hiT = 0;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tsec += dt;
  simStep(dt);
  screenAcc += dt;
  if (screenAcc > (isMobile ? 0.12 : 0.066)) { screenAcc = 0; drawScreen(tsec); }
  // vida en las luces
  moonMat.opacity = 0.93 + Math.sin(tsec * 0.6) * 0.03;
  monLight.intensity = 1.5 + Math.sin(tsec * 3.1) * 0.25 + Math.sin(tsec * 7.3) * 0.12;
  updateCamera(dt, tsec);
  renderer.render(scene, camera);
  // calidad adaptable
  frameAvg += (dt * 1000 - frameAvg) * 0.05;
  if (frameAvg > 26) { lowT += dt; hiT = 0; } else if (frameAvg < 14) { hiT += dt; lowT = 0; } else { lowT = hiT = 0; }
  if (lowT > 2 && pixelRatio > 0.7) { pixelRatio = Math.max(0.7, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); fitCamera(); lowT = 0; }
  else if (hiT > 6 && pixelRatio < Math.min(devicePixelRatio || 1, isMobile ? 1.75 : 2)) { pixelRatio = Math.min(Math.min(devicePixelRatio || 1, isMobile ? 1.75 : 2), pixelRatio + 0.1); renderer.setPixelRatio(pixelRatio); fitCamera(); hiT = 0; }
  if (frameAvg > 40 && keyLight.shadow.mapSize.x > 512) { keyLight.shadow.mapSize.set(512, 512); keyLight.shadow.map?.dispose(); keyLight.shadow.map = null; }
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
  get activity() { return activity; }, S, queue,
  render() { updateCamera(0.5, tsec); drawScreen(tsec); renderer.render(scene, camera); },
  setTarget(x, y, z) { target.set(x, y, z); },
  setCam(y, p, d) { cam.ty = cam.yaw = y; cam.tp = cam.pitch = p; if (d) cam.dist = cam.fixed = d; },
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
