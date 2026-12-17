// ZAHR · « On donne vie à vos projets immobiliers »
// Plan vu d'en haut façon maquette blanche (SketchUp) → la caméra plonge dans la galerie → un balayage de lumière rend le projet réel
// (noyer, pierre, LED 2 700 K, ville de nuit) → lobby → suite → vue d'en haut éclairée + fin ZAHR.
// Même interface que scene.js : window.SPEC (duration, timing, hook, beats[{shot, say, kicker, title, sub}], cta), renderAt(t), cues().
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

await Promise.all(['700 92px "Inter Display"', '500 46px "Inter Display"', '600 64px "Inter Display"', '800 100px "Inter Display"'].map(f => document.fonts.load(f)));
const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080, SCALE = +Q.get('s') || 1;
const LOGO_P = ["M128 120L103.72 82.85A29 29 0 1 1 152.28 82.85Z", "M136 128L173.15 103.72A29 29 0 1 1 173.15 152.28Z",
  "M128 136L152.28 173.15A29 29 0 1 1 103.72 173.15Z", "M120 128L82.85 152.28A29 29 0 1 1 82.85 103.72Z"];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const back = t => { t = clamp(t); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const FONT = '"Inter Display", Inter, sans-serif';

// ---------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * SCALE, H * SCALE, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, W / H, .05, 400);

// ---------- la frontière maquette / réel : un plan qui avance vers le sud (z croissant)
const realClip = new THREE.Plane(V(0, 0, -1), -50), clayClip = new THREE.Plane(V(0, 0, 1), 50); // départ : tout en maquette
function setSweep(s) { realClip.constant = s; clayClip.constant = -s; }

// ---------- textures
function woodTex(base = '#6b3f22', lines = 'rgba(30,14,6,', rep = 1) {
  const [c, g] = mkCanvas(1024, 1024); g.fillStyle = base; g.fillRect(0, 0, 1024, 1024); seed = 11;
  for (let i = 0; i < 900; i++) { const x = rnd() * 1024, w = .6 + rnd() * 2.4; g.fillStyle = lines + (.05 + rnd() * .16) + ')'; g.fillRect(x, 0, w, 1024); }
  for (let i = 0; i < 260; i++) { const x = rnd() * 1024; g.fillStyle = `rgba(255,190,130,${.02 + rnd() * .05})`; g.fillRect(x, 0, 1 + rnd() * 3, 1024); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t;
}
function stoneTex() {
  const [c, g] = mkCanvas(1024, 1024); g.fillStyle = '#3a312b'; g.fillRect(0, 0, 1024, 1024); seed = 5;
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,235,215' : '0,0,0'},${rnd() * .05})`; const r = 2 + rnd() * 30; g.beginPath(); g.arc(rnd() * 1024, rnd() * 1024, r, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i * 256); g.lineTo(1024, i * 256); g.stroke(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function plasterTex() {
  const [c, g] = mkCanvas(512, 512); g.fillStyle = '#7a5338'; g.fillRect(0, 0, 512, 512); seed = 3;
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,210,170' : '20,8,0'},${rnd() * .06})`; const r = 4 + rnd() * 40; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, r, 0, 7); g.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function windowsTex() {
  const [c, g] = mkCanvas(256, 1024); g.fillStyle = '#05060a'; g.fillRect(0, 0, 256, 1024); seed = 21;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 8; x++) { if (rnd() < .45) continue; const warm = rnd() < .8;
    g.fillStyle = warm ? `rgba(255,${180 + rnd() * 50 | 0},${110 + rnd() * 50 | 0},${.5 + rnd() * .5})` : `rgba(170,210,255,${.4 + rnd() * .4})`; g.fillRect(6 + x * 31, 4 + y * 16, 20, 9); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const logoPaths = LOGO_P.map(d => new Path2D(d));
function archGlowTex() {
  const [c, g] = mkCanvas(512, 1024);
  const gr = g.createRadialGradient(256, 620, 20, 256, 620, 560); gr.addColorStop(0, '#fff1d6'); gr.addColorStop(.35, '#ffc27a'); gr.addColorStop(1, '#5a2a0a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.save(); g.translate(256 - 52, 470); g.scale(104 / 256, 104 / 256); g.fillStyle = 'rgba(120,60,15,.55)'; logoPaths.forEach(p => g.fill(p)); g.restore();
  g.fillStyle = 'rgba(120,60,15,.55)'; g.font = `600 44px ${FONT}`; g.textAlign = 'center'; g.letterSpacing = '18px'; g.fillText('ZAHR', 265, 640);
  return tex(c);
}

// ---------- matériaux : chaque objet existe deux fois (maquette blanche / réel), séparés par le plan de balayage
const clip = (m, real) => { m.clippingPlanes = [real ? realClip : clayClip]; return m; };
const CLAY = clip(new THREE.MeshStandardMaterial({ color: '#f3f2ee', roughness: .95, envMapIntensity: .15 }), false);
const CLAYF = clip(new THREE.MeshStandardMaterial({ color: '#e4e3de', roughness: .95, envMapIntensity: .15 }), false);
const CLAYG = clip(new THREE.MeshStandardMaterial({ color: '#dcdfe0', roughness: .6, envMapIntensity: .2 }), false);
const EDGE = clip(new THREE.LineBasicMaterial({ color: '#2b2b2b', transparent: true, opacity: .55 }), false);
const WOOD = woodTex(), WOODF = woodTex('#5a341c', 'rgba(25,10,4,', 4), STONE = stoneTex(), PLASTER = plasterTex();
STONE.repeat.set(3, 3); PLASTER.repeat.set(3, 2);
const R = {
  walnut: clip(new THREE.MeshStandardMaterial({ map: WOOD, color: '#c98d5e', roughness: .55, envMapIntensity: .6 }), true),
  floorW: clip(new THREE.MeshPhysicalMaterial({ map: WOODF, color: '#b07a52', roughness: .35, clearcoat: .5, clearcoatRoughness: .2, envMapIntensity: .8 }), true),
  stone: clip(new THREE.MeshPhysicalMaterial({ map: STONE, color: '#9a8a7c', roughness: .16, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: 1.1 }), true),
  plaster: clip(new THREE.MeshStandardMaterial({ map: PLASTER, color: '#c48b60', roughness: .85, envMapIntensity: .4 }), true),
  arch: clip(new THREE.MeshStandardMaterial({ map: PLASTER, color: '#d39563', roughness: .7, envMapIntensity: .5 }), true),
  fabric: clip(new THREE.MeshStandardMaterial({ color: '#b9a589', roughness: 1, envMapIntensity: .3 }), true),
  linen: clip(new THREE.MeshStandardMaterial({ color: '#e6dccb', roughness: .95, envMapIntensity: .3 }), true),
  dark: clip(new THREE.MeshStandardMaterial({ color: '#15110e', roughness: .4, metalness: .6, envMapIntensity: .8 }), true),
  led: clip(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb466').multiplyScalar(3.2), toneMapped: false }), true),
  globe: clip(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a8').multiplyScalar(2.4), toneMapped: false }), true),
  water: clip(new THREE.MeshPhysicalMaterial({ color: '#06262c', emissive: '#0d5d68', emissiveIntensity: .7, roughness: .04, clearcoat: 1, envMapIntensity: 1.6 }), true),
  leaf: clip(new THREE.MeshStandardMaterial({ color: '#3f5b2c', roughness: .9 }), true),
  ground: clip(new THREE.MeshStandardMaterial({ color: '#0b0907', roughness: .9 }), true),
  city: clip(new THREE.MeshStandardMaterial({ color: '#0a0b10', emissive: '#ffffff', emissiveMap: windowsTex(), emissiveIntensity: 1.25, roughness: .5, metalness: .4 }), true),
  archGlow: clip(new THREE.MeshBasicMaterial({ map: archGlowTex(), color: new THREE.Color(2.2, 2.2, 2.2), toneMapped: false }), true),
};

const bld = new THREE.Group(); scene.add(bld); // tout ce qui « monte » dans le plan d'ouverture
const ALL = [];
function twin(geo, real, pos, opt = {}) {
  const parent = opt.parent || bld;
  const c = new THREE.Mesh(geo, opt.clay || CLAY), r = new THREE.Mesh(geo, real);
  for (const m of [c, r]) { m.position.copy(pos); if (opt.rot) m.rotation.copy(opt.rot); m.castShadow = opt.shadow !== false; m.receiveShadow = true; parent.add(m); }
  if (opt.edges !== false) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), EDGE); e.position.copy(pos); if (opt.rot) e.rotation.copy(opt.rot); parent.add(e); }
  ALL.push(c, r); return [c, r];
}
const box = (x0, y0, z0, x1, y1, z1, real, opt) => twin(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), real, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), opt);
const T = .3; // épaisseur des murs
// mur le long de z (à x fixe) avec ouvertures [z0, z1, hauteur]
function wallZ(x, z0, z1, h, mat, holes = []) {
  let z = z0; for (const [a, b, oh] of holes) { if (a > z) box(x - T / 2, 0, z, x + T / 2, h, a, mat); box(x - T / 2, oh, a, x + T / 2, h, b, mat); z = b; }
  if (z1 > z) box(x - T / 2, 0, z, x + T / 2, h, z1, mat);
}
function wallX(z, x0, x1, h, mat, holes = []) {
  let x = x0; for (const [a, b, oh] of holes) { if (a > x) box(x, 0, z - T / 2, a, h, z + T / 2, mat); box(a, oh, z - T / 2, b, h, z + T / 2, mat); x = b; }
  if (x1 > x) box(x, 0, z - T / 2, x1, h, z + T / 2, mat);
}

// ---------- le projet : lobby (ouest), galerie d'arches (centre), suite (nord-est), spa (sud-est)
// sol extérieur
{ const g = new THREE.PlaneGeometry(400, 400); const c = new THREE.Mesh(g, clip(new THREE.MeshStandardMaterial({ color: '#d9d8d3', roughness: 1 }), false)), r = new THREE.Mesh(g, R.ground);
  for (const m of [c, r]) { m.rotation.x = -Math.PI / 2; m.position.y = -.12; m.receiveShadow = true; scene.add(m); } }
box(-14, -.1, -8, -2.5, 0, 8, R.stone, { clay: CLAYF, edges: false });
box(-2.5, -.1, -8, 2.5, 0, 11, R.stone, { clay: CLAYF, edges: false });
box(2.5, -.1, -8, 14, 0, 1, R.floorW, { clay: CLAYF, edges: false });
box(2.5, -.1, 1, 14, 0, 8, R.stone, { clay: CLAYF, edges: false });
// enveloppe
const HL = 4.6, HG = 6.6;
wallX(-8, -14.15, -2.5, HL, R.plaster); wallX(-8, -2.5, 2.5, HG, R.arch); wallX(-8, 2.5, 14.15, HL, R.plaster);
wallZ(-14, -8, 8, HL, R.plaster); wallX(8, -14.15, -2.5, HL, R.plaster); wallX(8, 2.5, 14.15, HL, R.plaster);
wallZ(-2.5, -8, 8.3, HG, R.arch, [[2, 4.4, 3.2]]); wallZ(2.5, -8, 8.3, HG, R.arch, [[-3.6, -1.6, 3.2], [3.6, 5.6, 3.2]]);
wallZ(14, 1, 8, HL, R.plaster);
wallX(1, 2.5, 14, HL, R.plaster, [[9.5, 11.5, 3]]);
// baie vitrée de la suite : meneaux fins
for (let z = -8; z <= 1.01; z += 1.8) box(13.9, 0, z - .05, 14.1, HL, z + .05, R.dark);
box(13.9, HL - .25, -8, 14.1, HL, 1, R.dark); box(13.9, 0, -8, 14.1, .12, 1, R.dark);
// galerie : arches brisées en enfilade + arche du fond qui s'illumine
function archHole(sh, hw = 1.6, spring = 3.4, r = 2.6) {
  const cx = hw - r, ang = Math.acos(-cx / r);
  sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(hw, spring); sh.absarc(cx, spring, r, 0, ang, false); sh.absarc(-cx, spring, r, Math.PI - ang, Math.PI, false); sh.lineTo(-hw, 0); return sh;
}
{ const outer = new THREE.Shape(); outer.moveTo(-2.35, 0); outer.lineTo(2.35, 0); outer.lineTo(2.35, HG); outer.lineTo(-2.35, HG); outer.lineTo(-2.35, 0);
  outer.holes.push(archHole(new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(outer, { depth: .45, bevelEnabled: false, curveSegments: 24 });
  for (let i = 0; i < 9; i++) twin(g, R.arch, V(0, 0, 6.8 - i * 1.55));
  const glow = new THREE.ShapeGeometry(archHole(new THREE.Shape(), 1.6, 3.4, 2.6), 24);
  const uv = glow.attributes.uv, pos = glow.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 1.6) / 3.2, pos.getY(i) / 5.8);
  twin(glow, R.archGlow, V(0, 0, -7.83), { clay: CLAYG, edges: true, shadow: false });
}
// marches et poufs de la galerie
box(-1.9, 0, 8.4, 1.9, .14, 10.2, R.stone, { clay: CLAYF }); box(-1.6, .14, 8.4, 1.6, .28, 9.3, R.stone, { clay: CLAYF });
box(-1.9, 0, 2.2, -1.2, .42, 2.9, R.fabric); box(1.2, 0, -1.2, 1.9, .42, -.5, R.fabric);
// LED au pied des arches (galerie)
box(-1.95, .02, -7.8, -1.9, .06, 8.3, R.led, { clay: CLAYF, edges: false, shadow: false }); box(1.9, .02, -7.8, 1.95, .06, 8.3, R.led, { clay: CLAYF, edges: false, shadow: false });
// lobby : mur de tasseaux en noyer, banquettes, table basse, suspensions
{ const sg = new THREE.BoxGeometry(.07, HL - .3, .14), N = 64, x0 = -13.6, dx = 10.6 / N;
  for (const [mat, clay] of [[R.walnut, false], [CLAY, true]]) { const im = new THREE.InstancedMesh(sg, mat, N); const m4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { m4.makeTranslation(x0 + i * dx, (HL - .3) / 2 + .12, -7.72); im.setMatrixAt(i, m4); } im.castShadow = true; im.receiveShadow = true; bld.add(im); ALL.push(im); }
  box(-13.7, .04, -7.66, -2.9, .08, -7.58, R.led, { clay: CLAYF, edges: false, shadow: false });
 }
const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
box(-12.5, 0, -7.3, -4.5, .42, -6.3, R.fabric); box(-12.5, .42, -7.3, -4.5, 1.0, -7.0, R.fabric);
for (let i = 0; i < 5; i++) twin(rb(1.45, .26, .85, .1), R.linen, V(-11.75 + i * 1.6, .55, -6.75), { edges: false });
box(-12.5, 0, -3.2, -9.7, .42, -2.2, R.fabric); twin(rb(2.6, .24, .9, .1), R.linen, V(-11.1, .53, -2.7), { edges: false });
box(-9.6, 0, -5.4, -7.2, .36, -4.0, R.stone, { clay: CLAYF });
const globes = [];
{ const gg = new THREE.SphereGeometry(.16, 24, 16), cg = new THREE.CylinderGeometry(.006, .006, 1, 6); seed = 9;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = -8.4 + Math.cos(a) * 1.1 * (.6 + rnd() * .5), z = -4.7 + Math.sin(a) * .8 * (.6 + rnd() * .5), y = 2.3 + rnd() * 1.1;
    globes.push(twin(gg, R.globe, V(x, y, z), { edges: false, shadow: false }));
    const cl = (HL - y); twin(new THREE.CylinderGeometry(.006, .006, cl, 6), R.dark, V(x, y + cl / 2, z), { edges: false, shadow: false }); } }
box(-4.2, 0, -7.2, -3.4, .7, -6.4, R.stone, { clay: CLAYF }); twin(new THREE.IcosahedronGeometry(.55, 1), R.leaf, V(-3.8, 1.25, -6.8), { edges: false });
// suite : lit plateforme face à la baie, LED dessous, rideau, colonne lumineuse
box(7, 0, -6.2, 10.6, .28, -2.2, R.walnut); box(7.05, .01, -6.15, 10.55, .04, -2.25, R.led, { clay: CLAYF, edges: false, shadow: false });
twin(rb(2.9, .36, 3.4, .12), R.linen, V(8.75, .46, -4.2), { edges: false }); box(6.7, 0, -6.4, 7.0, 1.4, -2, R.walnut);
twin(rb(.7, .2, 1.3, .08), R.fabric, V(7.4, .74, -5.3), { edges: false }); twin(rb(.7, .2, 1.3, .08), R.fabric, V(7.4, .74, -3.1), { edges: false });
box(13.2, 0, -7.85, 13.75, HL - .3, -6.3, R.linen); box(13.2, 0, -.2, 13.75, HL - .3, .85, R.linen);
box(12.6, 0, -1.25, 12.68, 2.6, -1.17, R.led, { clay: CLAY, edges: false, shadow: false });
// spa : bassin, margelle lumineuse, transats
box(4.2, 0, 2.6, 12.6, .04, 6.6, R.water, { clay: CLAYG, edges: true, shadow: false });
box(4.1, .04, 2.5, 12.7, .07, 2.56, R.led, { clay: CLAYF, edges: false, shadow: false }); box(4.1, .04, 6.64, 12.7, .07, 6.7, R.led, { clay: CLAYF, edges: false, shadow: false });
box(5, 0, 7.0, 6.9, .35, 7.7, R.walnut); box(8, 0, 7.0, 9.9, .35, 7.7, R.walnut);
// ville de nuit au pied de la tour (la suite est au 42e étage)
{ seed = 41; const city = new THREE.Group(); scene.add(city);
  for (let i = 0; i < 70; i++) { const x = 42 + rnd() * 120, z = -110 + rnd() * 160, w = 6 + rnd() * 10, h = 76 + rnd() * 38;
    const g = new THREE.BoxGeometry(w, h, w); const c = new THREE.Mesh(g, CLAY), r = new THREE.Mesh(g, R.city);
    r.material = R.city; for (const m of [c, r]) { m.position.set(x, -100 + h / 2, z); city.add(m); } ALL.push(c, r); }
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(.4, 60, .4), R.led); beacon.position.set(70, -70, -14); city.add(beacon); }
// étiquettes du plan (maquette seulement)
const labels = new THREE.Group(); bld.add(labels);
function floorLabel(txt, sub, x, z, w = 6) {
  const [c, g] = mkCanvas(1024, 256); g.fillStyle = '#2b2b2b'; g.textAlign = 'center'; g.font = `700 92px ${FONT}`; g.fillText(txt, 512, 120);
  g.font = `500 46px ${FONT}`; g.fillStyle = '#6b6b6b'; g.fillText(sub, 512, 200);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), clip(new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }), false));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .03, z); labels.add(m);
}
floorLabel('LOBBY', '184 m²', -8.3, 1.8); floorLabel('GALERIE', '9 arches', 0, 4.9, 4.4); floorLabel('SUITE', '42e étage', 10.2, -.6, 5); floorLabel('SPA', 'bassin 8 m', 8.4, 4.6, 5);
{ const [c, g] = mkCanvas(2048, 128); g.strokeStyle = '#2b2b2b'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 64); g.lineTo(2038, 64); g.moveTo(10, 30); g.lineTo(10, 98); g.moveTo(2038, 30); g.lineTo(2038, 98); g.stroke();
  g.fillStyle = '#d9d8d3'; g.fillRect(864, 20, 320, 88); g.fillStyle = '#2b2b2b'; g.font = `600 64px ${FONT}`; g.textAlign = 'center'; g.fillText('28,00 m', 1024, 86);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 1.75), clip(new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }), false));
  m.rotation.x = -Math.PI / 2; m.position.set(0, -.08, 9.6 + 1.6); scene.add(m); }

// ---------- lumières
const hemi = new THREE.HemisphereLight('#ffffff', '#c9c6bf', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(-14, 30, 16); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
const WARM = '#ffb36b', LIGHTS = [];
const pl = (x, y, z, i, d = 12, col = WARM) => { const l = new THREE.PointLight(col, 0, d, 1.6); l.position.set(x, y, z); l.userData = { base: i, z }; scene.add(l); LIGHTS.push(l); return l; };
pl(-8.4, 2.6, -4.7, 10, 11); pl(-8, 1.2, -7.0, 10, 8); pl(-4, 2.8, 1.5, 4, 10);
pl(0, 2.4, -6.8, 22, 12); pl(0, .4, 3, 6, 9); pl(0, .4, -3, 6, 9);
pl(8.8, .3, -4.2, 9, 6); pl(12.5, 1.6, -1.2, 7, 7); pl(9, 3.6, -5, 6, 9, '#ffd6a8');
pl(8.4, .6, 4.6, 7, 9, '#7fd8e6'); pl(8.4, 3.5, 6.5, 5, 9);
const moon = new THREE.DirectionalLight('#8fa6ff', 0); moon.position.set(30, 25, -10); scene.add(moon);
// environnement (reflets dorés sur la pierre et l'eau)
{ const env = new THREE.Scene(); env.background = new THREE.Color('#050403');
  const mk = (w, h, x, y, z, c, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; env.add(m); };
  mk(20, .4, 0, 3, -8, new THREE.Color('#ffb466').multiplyScalar(4)); mk(20, .4, 0, .2, -8, new THREE.Color('#ffb466').multiplyScalar(3)); mk(4, 6, 0, 3, 8, new THREE.Color('#ffd7a0').multiplyScalar(2), Math.PI);
  mk(20, 3, 9, 2, 0, new THREE.Color('#ffc890').multiplyScalar(.6), Math.PI / 2); mk(20, 3, -9, 2, 0, new THREE.Color('#2a1a10'), Math.PI / 2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .02).texture; }

// ---------- rideau de lumière qui traverse le projet
const sweepG = new THREE.Group(); scene.add(sweepG);
{ const [c, g] = mkCanvas(64, 512); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(255,190,110,0)'); gr.addColorStop(.85, 'rgba(255,200,130,.55)'); gr.addColorStop(1, 'rgba(255,230,190,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(30, 7.5), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(.55, .5, .45) }));
  sheet.position.y = 3.6; sweepG.add(sheet);
  const line = new THREE.Mesh(new THREE.BoxGeometry(30, .04, .06), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc078').multiplyScalar(4), toneMapped: false })); line.position.y = .03; sweepG.add(line);
  sweepG.userData = { sheet, line }; }

// ---------- post-traitement
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * SCALE, H * SCALE, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); if(!(c.r==c.r)||!(c.g==c.g)||!(c.b==c.b)) c=vec4(0.,0.,0.,1.); gl_FragColor=vec4(min(c.rgb,vec3(60.)),1.); }' }));
const bloom = new UnrealBloomPass(new THREE.Vector2(W * SCALE / 2, H * SCALE / 2), .7, .55, 1.5); composer.addPass(bloom);
const blurPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, zoom: { value: 0 }, ca: { value: .0012 }, grain: { value: 0 }, seedv: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float zoom, ca, grain, seedv; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+seedv)*43758.5453); }
    void main(){ vec3 acc = vec3(0.); vec2 c = vUv-.5;
      for(int i=0;i<10;i++){ float f = (float(i)/9.-.5); vec2 o = c*zoom*f;
        acc.r += texture2D(tDiffuse, vUv+o + c*ca).r; acc.g += texture2D(tDiffuse, vUv+o).g; acc.b += texture2D(tDiffuse, vUv+o - c*ca).b; }
      acc /= 10.; acc += (h(vUv*1000.)-.5)*grain; gl_FragColor = vec4(acc, 1.); }` }); composer.addPass(blurPass);
composer.addPass(new OutputPass());

// ---------- plans
const SPEC = window.SPEC || {};
const DEF = [{ shot: 'top' }, { shot: 'reveal' }, { shot: 'lobby' }, { shot: 'suite' }, { shot: 'end' }];
const BEATS = (SPEC.beats || DEF).map(b => ({ ...b }));
window.DURATION = clamp(SPEC.duration || 13, 10.4, 15);
const WEIGHT = { top: 2.2, reveal: 3.2, lobby: 2.2, suite: 2.2, pool: 2, end: 3 };
if (SPEC.timing && SPEC.timing.length === BEATS.length) BEATS.forEach((b, i) => { b.t0 = SPEC.timing[i]; b.t1 = i < BEATS.length - 1 ? SPEC.timing[i + 1] : window.DURATION + .01; });
else { const tot = BEATS.reduce((a, b) => a + (WEIGHT[b.shot] || 2), 0); let t = 0; BEATS.forEach(b => { const d = window.DURATION * (WEIGHT[b.shot] || 2) / tot; b.t0 = t; b.t1 = t + d; t += d; }); BEATS[BEATS.length - 1].t1 += .01; }
BEATS[0].t0 = 0;
const CUTS = BEATS.slice(1).filter(b => b.shot !== 'reveal').map(b => b.t0);
const iReveal = BEATS.findIndex(b => b.shot === 'reveal');
const REVEAL = iReveal >= 0 ? BEATS[iReveal] : null;
// avancée du balayage (z) dans le temps : maquette avant, réel après
function sweepAt(t) { if (!REVEAL) return 60; if (t < REVEAL.t0) return -60; const k = (t - REVEAL.t0) / (REVEAL.t1 - REVEAL.t0); return k < .36 ? -60 : lerp(-10, 13, eio(ss(.36, 1, k))); }

const obj = new THREE.PerspectiveCamera(); // une caméra regarde vers -z (un Object3D vers +z)
function pose(p, a, up = V(0, 1, 0)) { obj.position.copy(p); obj.up.copy(up); obj.lookAt(a); return { p: p.clone(), q: obj.quaternion.clone() }; }
const TOP = (u, h = 34, rot = 0) => { const r = .5 + u * .4; return pose(V(Math.sin(rot) * r, h, .6 + Math.cos(rot) * r), V(0, 0, .6), V(Math.sin(rot), 0, -Math.cos(rot))); };
function camFor(b, k) {
  const u = eio(.04 + .92 * k);
  switch (b.shot) {
    case 'top': return { ...TOP(k, lerp(47, 42, eo(k)), lerp(-.06, .05, k)), f: 36 };
    case 'reveal': { // plongée du plan vers la galerie, puis la lumière arrive
      const d = eio(clamp(k / .42)), A = TOP(1, 42, .05), B = pose(V(0, 1.55, lerp(10.6, 9.4, ss(.42, 1, k))), V(0, 2.1, -8));
      const mid = V(0, lerp(42, 1.55, d), lerp(.6, 10.6, Math.sin(d * Math.PI / 2))); mid.y += Math.sin(d * Math.PI) * 4;
      const q = A.q.clone().slerp(B.q, eio(clamp((k - .05) / .37)));
      return { p: k < .42 ? mid : B.p, q, f: lerp(36, 40, d) }; }
    case 'lobby': return { ...pose(V(lerp(-4.4, -5.6, u), lerp(1.45, 1.6, u), lerp(1.8, .8, u)), V(lerp(-8.6, -9.4, u), 1.75, -7.5)), f: 38 };
    case 'suite': return { ...pose(V(lerp(5.4, 6.4, u), lerp(1.75, 1.6, u), lerp(-.2, -.7, u)), V(lerp(13.5, 13.8, u), lerp(.7, .9, u), lerp(-6.2, -5.6, u))), f: 42 };
    case 'pool': return { ...pose(V(lerp(3.4, 4.4, u), 1.3, 7.3), V(12.6, .3, 3.6)), f: 38 };
    case 'end': return { ...pose(V(0, lerp(2.0, 3.0, u), lerp(1.5, 3.2, u)), V(0, lerp(2.4, 2.9, u), -8)), f: lerp(40, 34, u) };
  }
}

const capEl = document.getElementById('cap'), flashEl = document.getElementById('flash'), hookEl = document.getElementById('hook'), endEl = document.getElementById('end');
const HOOK = SPEC.hook || '', HOOK_END = HOOK ? BEATS[0].t1 - .08 : 0;
if (HOOK) hookEl.innerHTML = (SPEC.hookKicker ? `<small>${SPEC.hookKicker}</small>` : '') + HOOK.split('|').map(l => '<div>' + l.split(' ').map(w => w.startsWith('*') ? `<span class="w hl">${w.slice(1)}</span>` : `<span class="w">${w}</span>`).join(' ') + '</div>').join('') + '<i></i>';
const hookWords = [...hookEl.querySelectorAll('.w')];
const endB = BEATS.find(b => b.shot === 'end');
if (endB) endEl.innerHTML = `<svg viewBox="40 40 176 176">${LOGO_P.map((d, i) => `<path d="${d}" fill="${i % 2 ? '#f2b56b' : '#fff3e2'}"/>`).join('')}</svg>` +
  `<div class="t">${(endB.title || 'On donne vie|à vos *projets.').split('|').map(l => l.split(' ').map(w => w.startsWith('*') ? `<em>${w.slice(1)}</em>` : w).join(' ')).join('<br>')}</div>` +
  `<div class="u"><b>${SPEC.cta || 'zahr.fr'}</b>&nbsp;&nbsp; @zahr.digital</div>`;
let capIdx = -1, curBeat = null;
function renderAt(t) {
  t = clamp(t, 0, window.DURATION);
  const b = BEATS.find(x => t >= x.t0 && t < x.t1) || BEATS[BEATS.length - 1];
  const k = clamp((t - b.t0) / (b.t1 - b.t0));
  // balayage maquette → réel
  const s = sweepAt(t); setSweep(s);
  const g = clamp((Math.max(s, -10) + 10) / 23); // part de réel
  scene.background = new THREE.Color('#ecebe7').lerp(new THREE.Color('#060504'), ss(.05, .7, g));
  hemi.intensity = lerp(1.3, .05, ss(0, .8, g)); sun.intensity = lerp(1.7, 0, ss(0, .7, g)); sun.castShadow = g < .9; moon.intensity = .25 * g;
  renderer.toneMappingExposure = lerp(1.0, 1.15, g);
  for (const l of LIGHTS) l.intensity = l.userData.base * ss(l.userData.z - .5, l.userData.z + 2.5, s) * (1 + .03 * Math.sin(t * 9 + l.userData.z));
  const sw = REVEAL && t >= REVEAL.t0 && s > -10 && s < 12.8; sweepG.visible = sw; sweepG.position.z = s;
  sweepG.userData.sheet.material.opacity = ss(-10, -8, s) * (1 - ss(11, 12.8, s)) * .9;
  // le bâtiment sort du plan pendant l'accroche
  bld.scale.y = BEATS[0].shot === 'top' ? lerp(.04, 1, back(clamp((t - .25) / 1.3))) : 1; bld.scale.y = Math.max(.04, bld.scale.y);
  labels.scale.y = 1 / bld.scale.y;
  // caméra
  const c = camFor(b, k); camera.position.copy(c.p); camera.quaternion.copy(c.q); camera.fov = c.f; camera.updateProjectionMatrix();
  // coupes : flash + flou de zoom
  let cut = 9; for (const x of CUTS) cut = Math.min(cut, Math.abs(t - x));
  const tr = 1 - clamp(cut / .2);
  flashEl.style.opacity = (Math.pow(1 - clamp(cut / .1), 1.6) * .55).toFixed(3);
  blurPass.uniforms.zoom.value = tr * .18 + (b.shot === 'reveal' ? .015 * Math.sin(clamp(k / .42) * Math.PI) : 0);
  blurPass.uniforms.grain.value = .008 * g; blurPass.uniforms.seedv.value = t * 7.3;
  bloom.strength = .42 + tr * .4;
  // légende du plan
  const ci = BEATS.indexOf(b);
  if (ci !== capIdx) { capIdx = ci; capEl.innerHTML = b.title && b.shot !== 'end' && b.shot !== 'top' ? `<b>${b.kicker || ''}</b><span>${b.title.split('|').join('<br>')}</span>${b.sub ? `<i>${b.sub}</i>` : ''}` : ''; }
  if (capEl.innerHTML) { const st = b.shot === 'reveal' ? b.t0 + .5 * (b.t1 - b.t0) : b.t0 + .2, a = ss(st, st + .3, t) * (1 - ss(b.t1 - .25, b.t1 - .03, t));
    capEl.classList.toggle('dark', b.shot === 'reveal' && s < 9);
    capEl.style.opacity = a.toFixed(3); capEl.style.transform = `translateY(${((1 - eo((t - st) / .45)) * 36).toFixed(1)}px)`; }
  else capEl.style.opacity = 0;
  // accroche (lisible dès la première image)
  if (HOOK) { const out = ss(HOOK_END - .3, HOOK_END, t); hookEl.style.opacity = (1 - out).toFixed(3);
    hookEl.style.transform = `translate(-50%,-50%) scale(${(1 + out * .3 + t * .015).toFixed(4)})`; hookEl.style.filter = `blur(${(out * 12).toFixed(1)}px)`;
    hookWords.forEach((w, i) => { const a = i < 2 ? 1 : eo((t - .1 - (i - 2) * .1) / .16); w.style.opacity = a.toFixed(3); w.style.transform = `scale(${(1.3 - .3 * back(a)).toFixed(3)})`; });
    hookEl.querySelector('i').style.transform = `scaleX(${eo((t - .2) / .6).toFixed(3)})`; }
  // fin
  if (endB) { const a = t >= endB.t0 ? ss(endB.t0 + .2, endB.t0 + .7, t) : 0; endEl.style.opacity = a.toFixed(3); endEl.style.transform = `translate(-50%,-50%) scale(${(1.06 - .06 * eo((t - endB.t0 - .2) / .8)).toFixed(4)})`;
    const u = endEl.querySelector('.u'); if (u) u.style.opacity = ss(endB.t0 + .8, endB.t0 + 1.2, t).toFixed(3);
    document.getElementById('vig').style.background = `radial-gradient(ellipse at 50% 50%,rgba(0,0,0,${(.35 * a).toFixed(3)}) 35%,rgba(0,0,0,${(.55 + .3 * a).toFixed(3)}) 100%)`; }
  composer.render();
}
window.renderAt = renderAt; window.DBG = { bloom, hemi, sun, LIGHTS, scene, BEATS };
window.cues = () => { const c = [{ t: 0, s: 'braam', g: .25 }];
  if (REVEAL) { c.push({ t: REVEAL.t0, s: 'whoosh', g: .5 }); const ts = REVEAL.t0 + .36 * (REVEAL.t1 - REVEAL.t0); c.push({ t: ts - .9, s: 'riser', g: .32 }, { t: ts, s: 'impact', g: .45 }); }
  BEATS.forEach((b, i) => { if (i > 0 && b.shot !== 'reveal') c.push({ t: Math.max(0, b.t0 - .12), s: 'whoosh', g: .42 }); });
  if (endB) c.push({ t: endB.t0 + .25, s: 'impact', g: .4 }, { t: endB.t0 + .9, s: 'success', g: .28 });
  if (BEATS[0].shot === 'top') c.push({ t: .35, s: 'pop', g: .3 });
  return c; };
(async () => { await document.fonts.ready; renderAt(0); window.ready = true; })();
