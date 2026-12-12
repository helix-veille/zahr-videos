// Moteur 3D ZAHR (16:9) — dérivé du projet modèle « ZAHR Revuelto » (skill motion-3d-zahr).
// Téléphone sur table en bois, faible profondeur de champ, caméra rasante, traînée néon, cartes qui sortent de l'écran,
// plan d'architecte qui monte en 3D, automatisation en tuiles, logo ZAHR dessiné au néon.
// La page lit /work/<spec>.json (?spec=) et expose renderAt(t), DURATION, cues().
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080, SCALE = +Q.get('s') || 1;
const SAGE = '#8FB39D', CREAM = '#F3F4EF', DARK = '#0E1813', NEON = '#4fd8ff';
const LOGO_P = ["M128 120L103.72 82.85A29 29 0 1 1 152.28 82.85Z", "M136 128L173.15 103.72A29 29 0 1 1 173.15 152.28Z",
  "M128 136L152.28 173.15A29 29 0 1 1 103.72 173.15Z", "M120 128L82.85 152.28A29 29 0 1 1 82.85 103.72Z"];
let seed = 1337; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const back = t => { t = clamp(t); const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * SCALE, H * SCALE, false);
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.004, 40);

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawLogo(g, cx, cy, size, c0 = SAGE, c1 = CREAM) {
  g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 188, size / 188); g.translate(-34, -34);
  LOGO_P.forEach((d, i) => { g.fillStyle = i ? c1 : c0; g.fill(new Path2D(d)); }); g.restore();
}
const FONT = '"Inter Display", Inter, sans-serif';
function fit(g, txt, maxW) { let s = txt; while (g.measureText(s).width > maxW && s.length > 3) s = s.slice(0, -2) + '…'; return s; }

// ---------- room: dark, warm lamps far away (blurred by the depth of field)
function roomTex() {
  const [c, g] = mkCanvas(2048, 1024);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#07060a'); gr.addColorStop(.5, '#120d0a'); gr.addColorStop(1, '#050404');
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  // curtains / window glow
  for (let x = 0; x < 2048; x += 22) { g.fillStyle = `rgba(255,214,170,${.02 + .03 * Math.abs(Math.sin(x * .05))})`; g.fillRect(x, 120, 10, 520); }
  seed = 77;
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 2048, y = 260 + rnd() * 420, r = 18 + rnd() * 60, col = rnd() < .75 ? '255,190,120' : '140,200,255';
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${col},.9)`); rg.addColorStop(.4, `rgba(${col},.35)`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return tex(c);
}
const room = new THREE.Mesh(new THREE.SphereGeometry(12, 48, 24), new THREE.MeshBasicMaterial({ map: roomTex(), side: THREE.BackSide }));
room.material.color.setScalar(1.4); scene.add(room);

// environment for reflections (warm softboxes + a cool strip)
const envScene = new THREE.Scene();
{
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color: '#0b0806', side: THREE.BackSide })));
  const box = (x, y, z, w, h, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m); };
  box(-3, 4, 2, 3, 2, '#ffd2a0', 6); box(4, 3, -3, 1, 4, '#ffffff', 5); box(0, 5, -4, 6, .4, '#ffe9d0', 7); box(-4, 1.5, -2, .4, 3, NEON, 6); box(3, 1, 4, 2, .3, '#ffc890', 5);
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(envScene, 0.02).texture; scene.environmentIntensity = .8;

// ---------- wooden table
function woodTex() {
  const S = 2048, [c, g] = mkCanvas(S, S), [rc, rg] = mkCanvas(S, S);
  const img = g.createImageData(S, S), d = img.data, rimg = rg.createImageData(S, S), rd = rimg.data;
  seed = 5; const N = 256, tab = Float32Array.from({ length: N * N }, () => rnd());
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const h = (i, j) => tab[((j & 255) * N + (i & 255))]; return lerp(lerp(h(xi, yi), h(xi + 1, yi), sx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), sx), sy); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, plank = Math.floor(u * 4), pu = u * 4 - plank;
    const n1 = vn(u * 6 + plank * 17, v * 1.5) , n2 = vn(u * 40 + plank * 31, v * 3), n3 = vn(u * 260, v * 12 + plank * 5);
    const ring = Math.sin((pu * 9 + n1 * 3.2 + n2 * .6) * Math.PI * 2) * .5 + .5;
    let k = .52 + .13 * ring + .16 * n3 + .1 * (vn(plank * 3.1, v * .7) - .5);
    if (pu < .003 || pu > .997) k *= .35;
    const i = (y * S + x) * 4;
    d[i] = 96 * k + 26; d[i + 1] = 54 * k + 15; d[i + 2] = 28 * k + 9; d[i + 3] = 255;
    const r = 110 + 70 * n3 + 30 * ring; rd[i] = rd[i + 1] = rd[i + 2] = r; rd[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); rg.putImageData(rimg, 0, 0);
  const t = tex(c), r = tex(rc, false); for (const x of [t, r]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(2, 2); }
  return [t, r];
}
const [WOOD, WOODR] = woodTex();
const table = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshPhysicalMaterial({ map: WOOD, roughnessMap: WOODR, roughness: .6, clearcoat: .12, clearcoatRoughness: .4, envMapIntensity: .45 }));
table.rotation.x = -Math.PI / 2; table.rotation.z = .5; table.receiveShadow = true; scene.add(table);

// ---------- lights
const key = new THREE.SpotLight('#ffd8b0', 16, 6, .55, .8, 2); key.position.set(-.9, 1.5, .7); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.radius = 6; key.shadow.camera.near = .2; key.shadow.camera.far = 4; scene.add(key, key.target);
const rim = new THREE.PointLight(NEON, 0.0, 2, 2); scene.add(rim);
const fill = new THREE.HemisphereLight('#ffe8d2', '#1a0f08', .25); scene.add(fill);
const warmBack = new THREE.PointLight('#ff9a50', 3, 3, 2); warmBack.position.set(.8, .5, -1.2); scene.add(warmBack);

// ---------- phone (lying on the table)
const PH = { w: .0716, h: .1475, d: .0078 }, SW = .0676, SH = .1438, SY = PH.d / 2 + .0002;
const phone = new THREE.Group(); phone.rotation.y = -.42; phone.position.set(0, PH.d / 2, 0); scene.add(phone);
{
  const body = new THREE.Mesh(new RoundedBoxGeometry(PH.w, PH.d, PH.h, 6, .0095), new THREE.MeshPhysicalMaterial({ color: '#25272b', metalness: 1, roughness: .3, envMapIntensity: 1.3, clearcoat: .5 }));
  body.castShadow = true; body.receiveShadow = true; phone.add(body);
  const btn = (x, z, l) => { const b = new THREE.Mesh(new RoundedBoxGeometry(.0016, .0028, l, 2, .0007), body.material); b.position.set(x, 0, z); phone.add(b); };
  btn(PH.w / 2 + .0003, -.03, .018); btn(-PH.w / 2 - .0003, -.038, .009); btn(-PH.w / 2 - .0003, -.022, .016);
}
const [scrC, scrG] = mkCanvas(860, 1830); const scrT = tex(scrC);
const screenMat = new THREE.MeshPhysicalMaterial({ color: '#000', emissive: '#fff', emissiveMap: scrT, emissiveIntensity: 1.05, roughness: .32, metalness: 0, clearcoat: .15, clearcoatRoughness: .2, envMapIntensity: .3 });
{ const s = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat); s.rotation.x = -Math.PI / 2; s.position.y = SY; phone.add(s); }
// canvas px -> phone-local point on the screen
const scrPt = (cx, cy, up = .0004) => V((cx / 860 - .5) * SW, SY + up, (cy / 1830 - .5) * SH);

const IMG = {};
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }

// ---------- screen UI (drawn each frame)
function drawScreen(sc, tt, hi) {
  const g = scrG, w = 860, h = 1830; g.save(); g.clearRect(0, 0, w, h);
  rr(g, 0, 0, w, h, 96); g.clip();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#050b08'); gr.addColorStop(1, '#0f2219'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.textBaseline = 'middle';
  if (sc && sc.img && IMG[sc.img]) {
    const im = IMG[sc.img], s = w / im.width, ih = im.height * s, off = Math.max(0, ih - h) * ss(.3, 3, tt) * (sc.scroll ?? .35);
    g.drawImage(im, 0, -off, w, ih);
  } else if (sc && (sc.title || sc.rows || sc.kpis)) {
    drawLogo(g, 92, 150, 76); g.fillStyle = CREAM; g.textAlign = 'left'; g.font = `700 50px ${FONT}`; g.fillText(sc.app || 'ZAHR', 150, 152);
    g.fillStyle = '#9fb5a8'; g.font = `500 30px Inter`; g.textAlign = 'right'; g.fillText(sc.time || '09:41', w - 60, 152); g.textAlign = 'left';
    g.fillStyle = CREAM; g.font = `700 70px ${FONT}`; g.fillText(fit(g, sc.title || '', w - 120), 60, 290);
    if (sc.sub) { g.fillStyle = '#9fb5a8'; g.font = `500 34px Inter`; g.fillText(fit(g, sc.sub, w - 120), 60, 360); }
    let y = 430;
    if (sc.kpis) {
      const n = sc.kpis.length, kw = (w - 120 - (n - 1) * 24) / n;
      sc.kpis.forEach((k, i) => { const x = 60 + i * (kw + 24), a = ss(.2 + i * .15, .7 + i * .15, tt);
        g.globalAlpha = a; g.fillStyle = 'rgba(255,255,255,.06)'; rr(g, x, y, kw, 200, 34); g.fill(); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#9fb5a8'; g.font = `500 28px Inter`; g.fillText(fit(g, k[0], kw - 50), x + 28, y + 56); g.fillStyle = CREAM; g.font = `700 60px ${FONT}`; g.fillText(fit(g, k[1], kw - 50), x + 28, y + 135); });
      g.globalAlpha = 1; y += 250;
    }
    (sc.rows || []).forEach((r, i) => {
      const a = ss(.35 + i * .18, .8 + i * .18, tt), yy = y + i * 168, on = i === hi;
      g.globalAlpha = a; g.save(); if (on) { g.shadowColor = NEON; g.shadowBlur = 40; }
      g.fillStyle = on ? 'rgba(79,216,255,.12)' : 'rgba(255,255,255,.05)'; rr(g, 60, yy, w - 120, 140, 34); g.fill();
      g.strokeStyle = on ? NEON : 'rgba(255,255,255,.08)'; g.lineWidth = on ? 4 : 2; g.stroke(); g.restore();
      g.fillStyle = on ? NEON : SAGE; g.beginPath(); g.arc(118, yy + 70, 14, 0, 7); g.fill();
      g.fillStyle = CREAM; g.font = `600 38px Inter`; g.fillText(fit(g, r[0], 420), 158, yy + 52);
      g.fillStyle = '#9fb5a8'; g.font = `500 28px Inter`; g.fillText(fit(g, r[1] || '', 420), 158, yy + 98);
      if (r[2]) { g.textAlign = 'right'; g.fillStyle = on ? NEON : CREAM; g.font = `700 34px Inter`; g.fillText(r[2], w - 96, yy + 72); g.textAlign = 'left'; }
    }); g.globalAlpha = 1;
    if (sc.example) { g.fillStyle = '#6f8277'; g.font = `500 24px Inter`; g.textAlign = 'center'; g.fillText('données d’exemple', w / 2, h - 70); }
  } else {
    drawLogo(g, w / 2, h * .42, w * .42); g.fillStyle = CREAM; g.textAlign = 'center'; g.font = `700 120px ${FONT}`;
    try { g.letterSpacing = '26px'; } catch (e) { } g.fillText('ZAHR', w / 2 + 13, h * .6); try { g.letterSpacing = '0px'; } catch (e) { }
  }
  // glass sheen + notch
  const sh = g.createLinearGradient(0, 0, w, h * .6); sh.addColorStop(0, 'rgba(255,255,255,.05)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.fillStyle = '#000'; rr(g, w / 2 - 120, 30, 240, 70, 35); g.fill();
  g.restore(); scrT.needsUpdate = true;
}

// ---------- neon trails (tube drawn progressively, glowing head)
function glowTex() {
  const [c, g] = mkCanvas(256, 256); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.15, 'rgba(180,240,255,.8)'); gr.addColorStop(.5, 'rgba(79,216,255,.15)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return tex(c);
}
const GLOW = glowTex();
function makeTrail(parent, pts, radius = .00055, col = NEON, closed = false, poly = false) {
  let curve; if (poly) { curve = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i - 1], pts[i])); } else curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); const seg = Math.max(64, pts.length * 24);
  const geo = new THREE.TubeGeometry(curve, seg, radius, 8, closed);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(5), toneMapped: false }));
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(col).multiplyScalar(1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  head.scale.setScalar(radius * 6); parent.add(m, head);
  const tr = { m, head, curve, seg, set(k0, k1) { const a = Math.floor(clamp(k0) * seg), b = Math.floor(clamp(k1) * seg);
      geo.setDrawRange(a * 48, Math.max(0, b - a) * 48); m.visible = b > a; head.visible = b > a && k1 < .995;
      if (head.visible) head.position.copy(curve.getPointAt(clamp(k1))); } };
  tr.set(0, 0); return tr;
}
function rrPath(cx, cy, w, h, r, n = 12) { // rounded-rect perimeter in canvas px, starting bottom-left going up
  const p = [], q = (x, y) => p.push([x, y]);
  const arc = (ox, oy, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; q(ox + Math.cos(a) * r, oy + Math.sin(a) * r); } };
  const L = cx - w / 2, R = cx + w / 2, T = cy - h / 2, B = cy + h / 2;
  arc(L + r, B - r, Math.PI / 2); arc(L + r, T + r, Math.PI); arc(R - r, T + r, -Math.PI / 2); arc(R - r, B - r, 0); q(L + r, B); return p;
}

// ---------- cards lifting out of the screen
const cardsGroup = new THREE.Group(); phone.add(cardsGroup);
function cardTex(c) {
  const [cv, g] = mkCanvas(1000, 340); g.textBaseline = 'middle';
  g.save(); g.shadowColor = NEON; g.shadowBlur = 30; g.fillStyle = 'rgba(8,18,14,.96)'; rr(g, 20, 20, 960, 300, 60); g.fill(); g.strokeStyle = 'rgba(79,216,255,.9)'; g.lineWidth = 5; g.stroke(); g.restore();
  g.fillStyle = '#F3F4EF'; rr(g, 60, 80, 180, 180, 46); g.fill(); drawLogo(g, 150, 170, 120, '#4E6B5B', '#0E1813');
  g.fillStyle = CREAM; g.font = `700 58px ${FONT}`; g.fillText(fit(g, c.title || '', 680), 280, 135);
  g.fillStyle = '#a9bdb1'; g.font = `500 38px Inter`; g.fillText(fit(g, c.sub || '', 560), 280, 215);
  if (c.value) { g.textAlign = 'right'; g.fillStyle = NEON; g.font = `700 52px ${FONT}`; g.fillText(c.value, 930, 215); }
  return tex(cv);
}
let CARDS = [];
function buildCards(list) {
  cardsGroup.clear(); CARDS = (list || []).map((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.064, .0218), new THREE.MeshBasicMaterial({ map: cardTex(c), transparent: true, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) }));
    m.castShadow = true; cardsGroup.add(m); return m; });
}

// ---------- architect plan -> 3D villa
const plan = new THREE.Group(); plan.position.set(.36, 0, .1); plan.rotation.y = .35; scene.add(plan);
const ROOMS_DEF = [[-.18, -.12, .12, .1, 'La galerie', 'Sites internet'], [-.06, -.12, .12, .1, 'Le hall', 'Accueil'], [.06, -.12, .12, .1, 'Le bureau', 'Outil de gestion'],
  [-.18, -.02, .12, .12, 'L’atelier', 'Identité de marque'], [-.06, -.02, .12, .12, 'L’observatoire', 'Automatisations'], [.06, -.02, .12, .12, 'Le garage', 'Tarifs']];
let PLAN = null;
function labelTex(a, b) {
  const [c, g] = mkCanvas(640, 220); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(6,14,11,.88)'; rr(g, 10, 10, 620, 200, 40); g.fill(); g.strokeStyle = SAGE; g.lineWidth = 4; g.stroke();
  g.fillStyle = CREAM; g.font = `700 64px ${FONT}`; g.fillText(fit(g, a, 580), 320, 80); g.fillStyle = '#a9bdb1'; g.font = `500 40px Inter`; g.fillText(fit(g, b, 580), 320, 150);
  return tex(c);
}
function buildPlan(rooms) {
  plan.clear();
  const R = ROOMS_DEF.map((d, i) => rooms && rooms[i] ? [...d.slice(0, 4), ...rooms[i]] : d);
  // blueprint sheet
  const [c, g] = mkCanvas(2048, 1536); g.fillStyle = '#0b2a44'; g.fillRect(0, 0, 2048, 1536);
  g.strokeStyle = 'rgba(160,210,255,.12)'; g.lineWidth = 2; for (let x = 0; x < 2048; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1536); g.stroke(); } for (let y = 0; y < 1536; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
  const PX = x => (x + .22) / .44 * 2048, PZ = z => (z + .165) / .33 * 1536;
  g.strokeStyle = 'rgba(200,230,255,.55)'; g.lineWidth = 5; R.forEach(r => g.strokeRect(PX(r[0]), PZ(r[1]), r[2] / .44 * 2048, r[3] / .33 * 1536));
  g.fillStyle = 'rgba(80,140,90,.45)'; g.fillRect(PX(-.18), PZ(.11), .36 / .44 * 2048, .045 / .33 * 1536);
  g.fillStyle = 'rgba(200,230,255,.7)'; g.font = `600 40px Inter`; g.fillText('MAISON ZAHR — PLAN RDC', 70, 80); g.fillText('Le jardin', PX(-.17), PZ(.14));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(.44, .33), new THREE.MeshStandardMaterial({ map: tex(c), roughness: .85, emissive: '#ffffff', emissiveMap: tex(c), emissiveIntensity: .25 }));
  sheet.rotation.x = -Math.PI / 2; sheet.position.y = .0006; sheet.receiveShadow = true; plan.add(sheet);
  // walls
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: .75 }), T = .0035, WH = .042;
  const walls = [];
  const wall = (x0, z0, x1, z1, i) => { const len = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(new THREE.BoxGeometry(len + T, WH, T), wallMat);
    m.geometry.translate(0, WH / 2, 0); m.position.set((x0 + x1) / 2, .0008, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.castShadow = m.receiveShadow = true; plan.add(m); walls.push({ m, i }); };
  R.forEach((r, i) => { const [x, z, w, d] = r; wall(x, z, x + w, z, i); wall(x, z + d, x + w, z + d, i); wall(x, z, x, z + d, i); wall(x + w, z, x + w, z + d, i); });
  // windows (glass, sage glow) on the front
  const glass = new THREE.MeshPhysicalMaterial({ color: '#9fe7c6', emissive: '#8FB39D', emissiveIntensity: .0, transparent: true, opacity: .55, roughness: .05 });
  // labels
  const labels = R.map((r, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(r[4], r[5]), transparent: true, depthWrite: false })); s.scale.set(.075, .026, 1);
    s.position.set(r[0] + r[2] / 2, .075, r[1] + r[3] / 2); plan.add(s); return s; });
  // neon tracing of the walls
  const pts = []; R.forEach(r => { const [x, z, w, d] = r; pts.push(V(x, .002, z), V(x + w, .002, z), V(x + w, .002, z + d), V(x, .002, z + d), V(x, .002, z)); });
  const tr = makeTrail(plan, pts, .0009, NEON, false, true);
  // interior lights (warm) per room
  const lamps = R.map(r => { const l = new THREE.PointLight('#ffcf9a', 0, .2, 2); l.position.set(r[0] + r[2] / 2, .03, r[1] + r[3] / 2); plan.add(l); return l; });
  PLAN = { walls, labels, tr, lamps, n: R.length };
}
function animPlan(k, t) {
  if (!PLAN) return;
  PLAN.tr.set(0, ss(0, .32, k)); PLAN.tr.m.material.color.set(NEON).multiplyScalar(5 * (1 - ss(.55, .8, k)) + .5);
  PLAN.walls.forEach(w => { const a = back((k - .28 - w.i * .045) / .22); w.m.scale.y = Math.max(.0001, a); w.m.visible = a > .001; });
  PLAN.labels.forEach((s, i) => { const a = eo((k - .55 - i * .05) / .15); s.material.opacity = a; s.position.y = .06 + .015 * a; });
  PLAN.lamps.forEach((l, i) => l.intensity = .012 * ss(.5 + i * .04, .7 + i * .04, k));
}

// ---------- automation flow (tiles + neon)
const flow = new THREE.Group(); flow.position.set(-.38, 0, .06); flow.rotation.y = .3; scene.add(flow);
let FLOW = null;
function tileTex(n, txt, sub) {
  const [c, g] = mkCanvas(640, 460); g.textAlign = 'center'; g.textBaseline = 'middle';
  const gr = g.createLinearGradient(0, 0, 0, 460); gr.addColorStop(0, '#13261d'); gr.addColorStop(1, '#08120d'); g.fillStyle = gr; g.fillRect(0, 0, 640, 460);
  g.strokeStyle = 'rgba(143,179,157,.6)'; g.lineWidth = 6; g.strokeRect(3, 3, 634, 454);
  g.fillStyle = SAGE; g.font = `700 64px ${FONT}`; g.fillText(String(n).padStart(2, '0'), 320, 100);
  g.fillStyle = CREAM; g.font = `700 64px ${FONT}`; g.fillText(fit(g, txt, 580), 320, 240);
  g.fillStyle = '#a9bdb1'; g.font = `500 38px Inter`; g.fillText(fit(g, sub || '', 580), 320, 330);
  return tex(c);
}
function buildFlow(steps) {
  flow.clear(); const n = steps.length, gap = .095, x0 = -(n - 1) * gap / 2;
  const tiles = steps.map((s, i) => {
    const [a, b] = Array.isArray(s) ? s : [s, ''];
    const front = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: tileTex(i + 1, a, b), emissiveIntensity: .9, roughness: .2 });
    const side = new THREE.MeshPhysicalMaterial({ color: '#1b2a23', metalness: .6, roughness: .3, clearcoat: 1 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(.08, .0575, .005), [side, side, side, side, front, side]);
    m.position.set(x0 + i * gap, .045, 0); m.castShadow = true; flow.add(m); return m; });
  const pts = []; tiles.forEach((m, i) => { pts.push(V(m.position.x - .042, .045, .006), V(m.position.x + .042, .045, .006)); if (i < n - 1) pts.push(V(m.position.x + gap / 2, .06 + (i % 2 ? -.025 : .025), .02)); });
  const tr = makeTrail(flow, pts, .0008);
  FLOW = { tiles, tr, n };
}
function animFlow(k) {
  if (!FLOW) return; const n = FLOW.n;
  FLOW.tiles.forEach((m, i) => { const a = back((k - i * .08) / .25); m.position.y = .045 * a - .02 * (1 - a); m.rotation.x = (1 - clamp(a)) * -1.2; m.visible = a > .01;
    const on = ss(.3 + i * .6 / n, .36 + i * .6 / n, k); m.material[4].emissiveIntensity = .55 + on * .9; });
  FLOW.tr.set(Math.max(0, ss(.3, .95, k) - .35), ss(.3, .95, k));
}

// ---------- hotel tower: white architect model -> real building (neon scan)
renderer.localClippingEnabled = true;
const tower = new THREE.Group(); tower.position.set(.62, 0, -.3); scene.add(tower);
const HTX = {}; const texLoader = new THREE.TextureLoader();
let TOWER = null;
function windowsTex() {
  const [c, g] = mkCanvas(512, 1536); g.fillStyle = '#05070d'; g.fillRect(0, 0, 512, 1536); seed = 31;
  for (let y = 0; y < 20; y++) for (let x = 0; x < 8; x++) { const on = rnd() < .62, warm = rnd() < .7;
    g.fillStyle = on ? (warm ? `rgba(255,${190 + rnd() * 40 | 0},${120 + rnd() * 50 | 0},${.55 + rnd() * .45})` : `rgba(${120 + rnd() * 60 | 0},200,255,${.5 + rnd() * .4})`) : 'rgba(30,40,60,.6)';
    g.fillRect(14 + x * 62, 20 + y * 75, 48, 52); }
  for (let y = 0; y < 20; y++) { g.fillStyle = '#0d1018'; g.fillRect(0, y * 75 + 4, 512, 10); }
  return tex(c);
}
function buildTower() {
  tower.clear(); const W0 = .085, H0 = .25, NF = 18, white = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: .75 });
  const scanW = new THREE.Plane(V(0, 1, 0), 0), scanR = new THREE.Plane(V(0, -1, 0), 0);
  const wmat = white.clone(); wmat.clippingPlanes = [scanW];
  const win = windowsTex(); win.wrapS = THREE.RepeatWrapping;
  const rmat = new THREE.MeshPhysicalMaterial({ color: '#0a0e18', metalness: .3, roughness: .12, clearcoat: 1, emissive: '#ffffff', emissiveMap: win, emissiveIntensity: .9, envMapIntensity: 1.4, clippingPlanes: [scanR] });
  const slabW = wmat, slabR = new THREE.MeshStandardMaterial({ color: '#1a1c22', metalness: .8, roughness: .35, clippingPlanes: [scanR] });
  const base = new THREE.Mesh(new THREE.BoxGeometry(.2, .006, .2), white); base.position.y = .003; base.receiveShadow = true; tower.add(base);
  const coreW = new THREE.Mesh(new THREE.BoxGeometry(W0, H0, W0), wmat), coreR = new THREE.Mesh(new THREE.BoxGeometry(W0, H0, W0), rmat);
  for (const m of [coreW, coreR]) { m.geometry.translate(0, H0 / 2, 0); m.position.y = .006; m.castShadow = true; tower.add(m); }
  const slabs = [];
  for (let i = 1; i <= NF; i++) { const y = .006 + i * H0 / NF; for (const mt of [slabW, slabR]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(W0 + .008, .0022, W0 + .008), mt); sl.position.y = y; sl.castShadow = true; tower.add(sl); slabs.push({ m: sl, i }); } }
  // roof: the real rooftop pool (top view from the hotel site)
  const roofR = new THREE.Mesh(new THREE.PlaneGeometry(W0 + .008, W0 + .008), new THREE.MeshStandardMaterial({ map: HTX.hotel_4 || null, emissive: '#fff', emissiveMap: HTX.hotel_4 || null, emissiveIntensity: .6, roughness: .3, clippingPlanes: [scanR] }));
  roofR.rotation.x = -Math.PI / 2; roofR.position.y = .006 + H0 + .0013; tower.add(roofR);
  if (HTX.hotel_4) { for (const t of [roofR.material.map]) { t.repeat.set(.42, .74); t.offset.set(.29, .13); } }
  const ring = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W0 + .02, .0001, W0 + .02)), new THREE.LineBasicMaterial({ color: new THREE.Color(NEON).multiplyScalar(6), toneMapped: false }));
  tower.add(ring);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W0 + .03, W0 + .03), new THREE.MeshBasicMaterial({ map: GLOW, color: new THREE.Color(NEON).multiplyScalar(1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; tower.add(glow);
  const trace = makeTrail(tower, [V(-.1, .007, -.1), V(.1, .007, -.1), V(.1, .007, .1), V(-.1, .007, .1), V(-.1, .007, -.1)], .0009, NEON, false, true);
  const lamp = new THREE.PointLight('#9fd8ff', 0, .6, 2); tower.add(lamp);
  TOWER = { coreW, coreR, slabs, roofR, ring, glow, scanW, scanR, H0, trace, lamp, NF };
}
function animTower(k) {
  if (!TOWER) return; const T = TOWER;
  T.trace.set(0, ss(0, .12, k));
  const grow = ss(.06, .42, k); T.coreW.scale.y = T.coreR.scale.y = Math.max(.001, grow);
  T.slabs.forEach(s => s.m.visible = s.i / T.NF <= grow + .001);
  T.roofR.visible = grow > .99;
  const scan = lerp(-.01, T.H0 + .02, ss(.5, .86, k)), wy = tower.position.y + scan;
  T.scanW.constant = -wy; T.scanR.constant = wy;
  T.ring.position.y = T.glow.position.y = scan; const on = ss(.48, .52, k) * (1 - ss(.86, .9, k)); T.ring.visible = T.glow.visible = on > .01;
  T.ring.material.color.set(NEON).multiplyScalar(6 * on); T.glow.material.opacity = on;
  T.lamp.position.set(0, scan, 0); T.lamp.intensity = .15 * on;
  key.intensity = 16 * (1 - .55 * ss(.55, .9, k));
}
// ---------- hotel hero in depth (sky / city / balcony layers from the site)
const layers = new THREE.Group(); layers.position.set(6, .4, 0); scene.add(layers);
let LAYERS = null;
function buildLayers() {
  layers.clear(); const mk = (t, w, z, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1520 / 2688), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: z > -1 ? true : false })); m.position.set(0, y, z); layers.add(m); return m; };
  LAYERS = { sky: mk(HTX.hotel_1, 9, -3.2, .3), city: mk(HTX.hotel_2, 4.6, -1.7, .05), man: mk(HTX.hotel_3, 2.2, -.55, -.05) };
}

// ---------- neon ZAHR sign (logo drawn by light)
const [sgC, sgG] = mkCanvas(1600, 720); const sgT = tex(sgC);
const signMat = new THREE.MeshBasicMaterial({ map: sgT, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.08, 1.08, 1.08) });
const sign = new THREE.Mesh(new THREE.PlaneGeometry(.36, .162), signMat); scene.add(sign);
const btnMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false });
const logoPaths = LOGO_P.map(d => new Path2D(d));
function drawSign(k, cta) {
  const g = sgG; g.clearRect(0, 0, 1600, 720); g.lineCap = 'round'; g.lineJoin = 'round';
  const L = 470; // approx. petal outline length in logo units
  g.save(); g.translate(90, 90); g.scale(380 / 188, 380 / 188); g.translate(-34, -34);
  logoPaths.forEach((p, i) => { const a = clamp(k * 1.6 - i * .15);
    g.setLineDash([L * a, L]); g.strokeStyle = '#bff3ff'; g.shadowColor = NEON; g.shadowBlur = 18; g.lineWidth = 4.2; g.stroke(p);
    g.shadowBlur = 0; g.lineWidth = 1.6; g.strokeStyle = '#ffffff'; g.stroke(p);
    if (k > .75) { g.globalAlpha = ss(.75, 1, k) * .35; g.fillStyle = i ? '#d8fbff' : '#a9ffd0'; g.fill(p); g.globalAlpha = 1; } });
  g.restore(); g.setLineDash([]);
  const w = ss(.45, .85, k); g.globalAlpha = w; g.font = `700 220px ${FONT}`; g.textBaseline = 'middle'; try { g.letterSpacing = '40px'; } catch (e) { }
  g.shadowColor = NEON; g.shadowBlur = 30; g.strokeStyle = '#bff3ff'; g.lineWidth = 8; g.strokeText('ZAHR', 560, 290); g.fillStyle = 'rgba(230,252,255,.9)'; g.fillText('ZAHR', 560, 290);
  try { g.letterSpacing = '0px'; } catch (e) { } g.shadowBlur = 0;
  const b = ss(.8, 1, k); g.globalAlpha = b; g.fillStyle = 'rgba(200,204,198,.85)'; rr(g, 560, 470, 620, 130, 65); g.fill();
  g.fillStyle = '#0E1813'; g.font = `700 64px ${FONT}`; g.textAlign = 'center'; g.fillText(cta || 'zahr.fr ↗', 870, 537); g.textAlign = 'left'; g.globalAlpha = 1;
  sgT.needsUpdate = true;
}

// ---------- post-processing
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * SCALE, H * SCALE, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (!(c.r >= 0.0) || !(c.g >= 0.0) || !(c.b >= 0.0)) c = vec3(0.); gl_FragColor = vec4(min(c, vec3(40.)), 1.); }' }));
const bokeh = new BokehPass(scene, camera, { focus: .25, aperture: .05, maxblur: .012 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W * SCALE / 2, H * SCALE / 2), .55, .5, 1.12); composer.addPass(bloom);
const blurPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(0, 0) }, zoom: { value: 0 }, ca: { value: .0012 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 dir; uniform float zoom, ca; varying vec2 vUv;
    void main(){ vec3 acc = vec3(0.); vec2 c = vUv-.5;
      for(int i=0;i<12;i++){ float f = (float(i)/11.-.5); vec2 o = dir*f + c*zoom*f;
        acc.r += texture2D(tDiffuse, vUv+o + c*ca).r; acc.g += texture2D(tDiffuse, vUv+o).g; acc.b += texture2D(tDiffuse, vUv+o - c*ca).b; }
      gl_FragColor = vec4(acc/12., 1.); }` }); composer.addPass(blurPass);
composer.addPass(new OutputPass());

// ---------- shots
const SPEC = window.SPEC || {};
const END_LEN = 3.0, WEIGHT = { intro: 1, skim: 1.15, cards: 1.25, plan: 1.7, flow: 1.5, screen: 1, maquette: 2, layers: 1.5 };
window.DURATION = clamp(SPEC.duration || 12.5, 10.4, 50);
const T1 = SPEC.endAt || window.DURATION - END_LEN;
const BEATS = (SPEC.beats || [{ shot: 'intro' }]).map(b => ({ ...b }));
if (SPEC.timing && SPEC.timing.length === BEATS.length) { BEATS.forEach((b, i) => { b.t0 = i ? SPEC.timing[i] : 0; b.t1 = i < BEATS.length - 1 ? SPEC.timing[i + 1] : T1; }); }
else { const tot = BEATS.reduce((a, b) => a + (b.weight || WEIGHT[b.shot] || 1), 0); let t = 0; BEATS.forEach(b => { const d = T1 * (b.weight || WEIGHT[b.shot] || 1) / tot; b.t0 = t; b.t1 = t + d; t += d; }); }
BEATS.push({ shot: 'end', t0: T1, t1: window.DURATION + .01, cta: SPEC.cta });
const CUTS = BEATS.slice(1).map(b => b.t0);
const P = (o, v) => v.clone().applyMatrix4(o.matrixWorld);
function camFor(b, u) {
  phone.updateMatrixWorld(true); plan.updateMatrixWorld(true); flow.updateMatrixWorld(true);
  const L = (a, c) => new THREE.Vector3().lerpVectors(a, c, u);
  switch (b.shot) {
    case 'intro': return { p: P(phone, L(V(.19, .27, .25), V(.085, .16, .15))), a: P(phone, L(V(0, 0, .01), V(0, 0, -.01))), f: lerp(31, 27, u), ap: .05 };
    case 'skim': return { p: P(phone, L(V(.07, .05, .12), V(.03, .036, .02))), a: P(phone, L(V(-.005, .004, .0), V(-.01, .004, -.06))), f: 36, ap: .09 };
    case 'cards': return { p: P(phone, L(V(.125, .15, .15), V(.085, .112, .1))), a: P(phone, V(0, .022, -.004)), f: 30, ap: .06 };
    case 'screen': return { p: P(phone, L(V(.0, .2, .02), V(.0, .165, .0))), a: P(phone, V(0, 0, 0)), f: 34, ap: .04, up: true };
    case 'plan': { const ang = lerp(.55, 1.25, u), r = lerp(.5, .38, u); return { p: P(plan, V(Math.sin(ang) * r, lerp(.33, .2, u), Math.cos(ang) * r)), a: P(plan, V(0, .02, 0)), f: 32, ap: .035 }; }
    case 'flow': return { p: P(flow, L(V(-.2, .11, .32), V(.09, .085, .25))), a: P(flow, L(V(-.06, .045, 0), V(.06, .045, 0))), f: 30, ap: .05 };
    case 'maquette': { tower.updateMatrixWorld(true); const ang = lerp(-.5, .35, u), r = lerp(.5, .42, u); return { p: P(tower, V(Math.sin(ang) * r, lerp(.1, .2, u), Math.cos(ang) * r)), a: P(tower, V(0, lerp(.1, .14, u), 0)), f: 32, ap: .035 }; }
    case 'layers': { layers.updateMatrixWorld(true); return { p: P(layers, L(V(-.12, .02, 1.1), V(.06, .1, .25))), a: P(layers, L(V(0, 0, -1), V(0, .05, -1.2))), f: 34, ap: .012, focusObj: LAYERS ? LAYERS.man : null }; }
    case 'end': return { p: P(phone, L(V(.0, .12, .36), V(.0, .095, .3))), a: P(phone, V(0, .055, -.09)), f: 30, ap: .04, focusObj: sign };
  }
}
// sign stands behind the phone for the end shot
phone.updateMatrixWorld(true); sign.position.copy(P(phone, V(0, .085, -.2))); sign.rotation.y = phone.rotation.y;

let curBeat = null, hi = -1;
function setupBeat(b) {
  curBeat = b; buildCards(b.cards); if (b.shot === 'plan' && !PLAN) buildPlan(b.rooms); if (b.shot === 'maquette' && !TOWER) buildTower(); if (b.shot === 'layers' && !LAYERS) buildLayers(); if (b.shot === 'flow') buildFlow(b.steps || ['Rendez-vous pris', 'Rappel la veille', 'Client présent', 'Avis demandé']);
  if (TRAILS.edge) TRAILS.edge.set(0, 0); if (TRAILS.up) TRAILS.up.set(0, 0);
}
const TRAILS = {};
TRAILS.edge = makeTrail(phone, rrPath(430, 915, 820, 1790, 92).map(([x, y]) => scrPt(x, y, .0012)), .00045);
TRAILS.up = makeTrail(scene, [P(phone, V(0, .009, .02)), P(phone, V(.02, .05, -.03)), P(phone, V(-.03, .09, -.12)), sign.position.clone().add(V(-.11, .0, 0))], .0007);

const capEl = document.getElementById('cap'), flashEl = document.getElementById('flash'), hookEl = document.getElementById('hook');
const HOOK = SPEC.hook || '', HOOK_END = HOOK ? Math.min(2.2, BEATS[0].t1 - .05) : 0;
if (HOOK) hookEl.innerHTML = HOOK.split('|').map(l => '<div>' + l.split(' ').map(w => w.startsWith('*') ? `<span class="w hl">${w.slice(1)}</span>` : `<span class="w">${w}</span>`).join(' ') + '</div>').join('') + '<i></i>';
const hookWords = [...hookEl.querySelectorAll('.w')];
let capIdx = -1;
function renderAt(t) {
  t = clamp(t, 0, window.DURATION);
  const b = BEATS.find(x => t >= x.t0 && t < x.t1) || BEATS[BEATS.length - 1];
  if (b !== curBeat) setupBeat(b);
  const k = clamp((t - b.t0) / (b.t1 - b.t0)), u = eio(.05 + .9 * k), tt = t - b.t0;
  // visibility
  plan.visible = b.shot === 'plan';
  flow.visible = b.shot === 'flow'; sign.visible = b.shot === 'end'; tower.visible = b.shot === 'maquette'; layers.visible = b.shot === 'layers';
  if (b.shot !== 'maquette') key.intensity = 16;
  // screen
  const scSpec = b.screen || (b.shot === 'end' ? null : BEATS.find(x => x.screen)?.screen);
  const rows = scSpec?.rows?.length || 0; hi = rows ? Math.min(rows - 1, Math.floor(ss(.25, .95, k) * rows)) : -1;
  drawScreen(scSpec, tt, b.shot === 'skim' || b.shot === 'cards' ? hi : -1);
  screenMat.emissiveIntensity = b.shot === 'end' ? .45 : .98;
  // trails
  TRAILS.edge.set(0, 0); TRAILS.up.set(0, 0);
  if (b.shot === 'skim' || b.shot === 'intro' || b.shot === 'screen') { const e = ss(.1, .95, k); TRAILS.edge.set(Math.max(0, e - .45), e); }
  if (b.shot === 'end') TRAILS.up.set(Math.max(0, ss(0, .3, k) - .5), ss(0, .3, k));
  // cards
  CARDS.forEach((m, i) => { const a = back((k - .15 - i * .14) / .35); const base = scrPt(430, 700 + i * 260, .001);
    m.position.set(base.x + .004 * i * a, base.y + (.016 + .011 * i) * a, base.z - .01 * a); m.rotation.set(-Math.PI / 2 + .95 * clamp(a), 0, -.05 * a);
    m.visible = a > .02; m.material.opacity = clamp(a * 1.4); });
  if (b.shot === 'plan') animPlan(k, t);
  if (b.shot === 'flow') animFlow(k);
  if (b.shot === 'maquette') animTower(k);
  if (b.shot === 'end') drawSign(ss(.12, .82, k), b.cta);
  rim.intensity = b.shot === 'end' ? .06 * ss(.2, .8, k) : 0; rim.position.copy(b.shot === 'end' ? sign.position : P(phone, V(0, .03, -.08)));
  // camera
  const c = camFor(b, u); camera.position.copy(c.p); camera.fov = c.f; camera.up.set(0, 1, 0); camera.lookAt(c.a); camera.updateProjectionMatrix();
  const fd = c.focusD || camera.position.distanceTo(c.focusObj ? c.focusObj.getWorldPosition(new THREE.Vector3()) : c.a);
  bokeh.uniforms.focus.value = fd; bokeh.uniforms.aperture.value = c.ap; bokeh.uniforms.maxblur.value = .011;
  key.target.position.copy(b.shot === 'plan' ? plan.position : b.shot === 'flow' ? flow.position : phone.position);
  scene.environmentRotation.y = t * .08;
  // cuts: white flash + zoom blur + chromatic aberration
  let cut = 9; for (const x of CUTS) cut = Math.min(cut, Math.abs(t - x));
  const tr = 1 - clamp(cut / .18);
  flashEl.style.opacity = (Math.pow(1 - clamp(cut / .09), 1.6) * .6).toFixed(3);
  blurPass.uniforms.zoom.value = tr * .2 + (t < .45 ? (1 - t / .45) * .15 : 0); blurPass.uniforms.dir.value.set(tr * .04, 0);
  bloom.strength = .55 + tr * .6;
  // caption
  const ci = BEATS.indexOf(b), cap = b.cap;
  if (ci !== capIdx) { capIdx = ci; capEl.innerHTML = cap ? cap.split('|').join('<br>') + '<i></i>' : ''; }
  if (cap) { const a = ss(b.t0 + .25, b.t0 + .55, t) * (1 - ss(b.t1 - .3, b.t1 - .05, t)); capEl.style.opacity = a.toFixed(3);
    capEl.style.transform = `translateY(${((1 - eo((t - b.t0 - .25) / .45)) * 40).toFixed(1)}px)`; capEl.querySelector('i').style.transform = `scaleX(${eo((t - b.t0 - .4) / .5).toFixed(3)})`; }
  else capEl.style.opacity = 0;
  // hook (visible dès la première image)
  if (HOOK) { const out = ss(HOOK_END - .3, HOOK_END, t); hookEl.style.opacity = (1 - out).toFixed(3);
    hookEl.style.transform = `translate(-50%,-50%) scale(${(1 + out * .35 + t * .02).toFixed(4)})`; hookEl.style.filter = `blur(${(out * 14).toFixed(1)}px)`;
    hookWords.forEach((w, i) => { const a = i === 0 ? 1 : eo((t - i * .11) / .16); w.style.opacity = a.toFixed(3); w.style.transform = `scale(${(1.35 - .35 * back(a)).toFixed(3)})`; w.style.filter = `blur(${((1 - a) * 10).toFixed(1)}px)`; });
    hookEl.querySelector('i').style.transform = `scaleX(${eo((t - .3) / .6).toFixed(3)})`;
    if (t < HOOK_END) capEl.style.opacity = 0; }
  composer.render();
}
window.renderAt = renderAt; window.DBG = { bloom, bokeh, blurPass, key, rim, warmBack, fill, TRAILS, screenMat, scene };
// bruitages calés sur les coupes et les animations (même format que le moteur « morph »)
window.cues = () => { const c = [{ t: 0, s: 'braam', g: .22 }, { t: T1 - 1.4, s: 'riser', g: .3 }, { t: T1 + .9, s: 'impact', g: .5 }, { t: T1 + 2.2, s: 'success', g: .28 }];
  BEATS.forEach((b, i) => { if (i > 0) c.push({ t: Math.max(0, b.t0 - .1), s: 'whoosh', g: .45 });
    if (b.cards) b.cards.forEach((_, j) => c.push({ t: b.t0 + (.15 + j * .14) * (b.t1 - b.t0) + .1, s: 'pop', g: .45 }));
    if (b.shot === 'flow') (b.steps || [1, 2, 3, 4]).forEach((_, j, a) => c.push({ t: b.t0 + (.33 + j * .6 / a.length) * (b.t1 - b.t0), s: 'click', g: .5 }));
    if (b.shot === 'plan') c.push({ t: b.t0 + .3 * (b.t1 - b.t0), s: 'riser', g: .18 }); });
  return c; };
(async () => {
  const imgs = new Set(BEATS.map(b => b.screen?.img).filter(Boolean)); for (const s of imgs) IMG[s] = await loadImg('/work/' + s);
  if (BEATS.some(b => b.shot === 'maquette' || b.shot === 'layers')) for (const n of ['hotel_1', 'hotel_2', 'hotel_3', 'hotel_4']) {
    try { const t = await texLoader.loadAsync('/work/hotel/' + n + '.png'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; HTX[n] = t; } catch (e) { } }
  await document.fonts.ready; renderAt(0); window.ready = true;
})();
