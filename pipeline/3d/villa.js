// ZAHR · Villa contemporaine générée (maquette SketchUp → réel) — vidéos longues 30-45 s.
// Chaque « seed » donne un projet différent : longueur, porte-à-faux, matériaux, arbres, voitures, nom.
// Déroulé : plan masse vu d'en haut → les toits s'envolent (plan meublé) → orbite axonométrique (étude d'ombres)
// → détail maquette → la lumière rend le projet réel (heure bleue) → arrivée en voiture → garage → hall → séjour
// → suite → piscine → vue aérienne finale + carte ZAHR.
// Interface : window.SPEC = {seed, name, place, hook, hookKicker, beats:[{shot, dur, say, kicker, title, sub}], cta, cars:{...}}
await Promise.all(['700 92px "Inter Display"', '500 46px "Inter Display"', '600 64px "Inter Display"', '800 100px "Inter Display"'].map(f => document.fonts.load(f)));
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080, SCALE = +Q.get('s') || 1;
const SPEC = window.SPEC || {};
const FURN_YAW = { sectional: 0, lounger_arm: 0, island: 0, dining2: 0, officechair: 0, sofa: 0, bed: -Math.PI / 2, loungeset: Math.PI, lounger: 0, kitchen: 0, desk: 0, fireplace: 0, barstool: 0 };
const LOGO_P = ["M128 120L103.72 82.85A29 29 0 1 1 152.28 82.85Z", "M136 128L173.15 103.72A29 29 0 1 1 173.15 152.28Z",
  "M128 136L152.28 173.15A29 29 0 1 1 103.72 173.15Z", "M120 128L82.85 152.28A29 29 0 1 1 82.85 103.72Z"];
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eio2 = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const back = t => { t = clamp(t); const c = 1.3; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const FONT = '"Inter Display", Inter, sans-serif';

// ---------- programme du projet (déterminé par la seed)
const SEED = SPEC.seed ?? 3; seed = 1 + Math.abs(SEED) * 7919 % 2147483646; for (let i = 0; i < 5; i++) rnd();
const L = 2 * Math.round(13 + rnd() * 4);          // longueur du rez-de-chaussée (26-34 m)
const Z0 = -6, DZ = 11, H1 = 3.7, H2 = 3.4;         // rez : z ∈ [-6, 5]
const CANT = 3 + Math.round(rnd() * 2);              // porte-à-faux de l'étage (3-5 m)
const LU = Math.round(L * (.56 + rnd() * .1)), UX0 = -L / 2 - CANT, UX1 = UX0 + LU; // étage
const PAL = ['travertin', 'beton', 'basalte'][SPEC.palette ?? Math.floor(rnd() * 3)];
const POOL = { x0: -L / 2 + 1, x1: L / 2 - 2 - Math.round(rnd() * 3), z0: 11.6, z1: 15.6 };
const GX0 = L / 2 - 9, GX1 = L / 2, GZ0 = -16.2, GZ1 = Z0 - .3;     // garage (verrière côté cour)
const CX = GX0 - 7;                                                   // axe de la cour d'arrivée
const NAME = SPEC.name || ['Villa Horizon', 'Villa Azur', 'Villa Calanque', 'Villa Lumen', 'Villa Solstice'][Math.abs(SEED) % 5];
const PLACE = SPEC.place || 'Var · France';
const HALLX = -L / 2 + Math.round(L * .4) + 2.2;     // centre du hall double hauteur

// ---------- rendu
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * SCALE, H * SCALE, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, W / H, .05, 3000);

// frontière maquette / réel (réel côté z ≤ s)
const realClip = new THREE.Plane(V(0, 0, -1), -1e4), clayClip = new THREE.Plane(V(0, 0, 1), 1e4);
function setSweep(s) { realClip.constant = s; clayClip.constant = -s; }
const clip = (m, real) => { m.clippingPlanes = [real ? realClip : clayClip]; return m; };

// ---------- textures procédurales
function grainTex(base, lines, n, dir = 'v', rep = [1, 1], seedv = 11) {
  const [c, g] = mkCanvas(1024, 1024); g.fillStyle = base; g.fillRect(0, 0, 1024, 1024); seed = seedv;
  for (let i = 0; i < n; i++) { const p = rnd() * 1024, w = .6 + rnd() * 2.6; g.fillStyle = lines + (.04 + rnd() * .14) + ')'; dir === 'v' ? g.fillRect(p, 0, w, 1024) : g.fillRect(0, p, 1024, w); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t;
}
function stoneTex(base, vein, joints = 4, seedv = 5) {
  const [c, g] = mkCanvas(1024, 1024); g.fillStyle = base; g.fillRect(0, 0, 1024, 1024); seed = seedv;
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,250,240' : '60,40,20'},${rnd() * .05})`; const r = 2 + rnd() * 26; g.beginPath(); g.ellipse(rnd() * 1024, rnd() * 1024, r * 2.5, r * .5, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = vein + (.05 + rnd() * .1) + ')'; g.lineWidth = .5 + rnd() * 2; g.beginPath(); let y = rnd() * 1024; g.moveTo(0, y); for (let x = 0; x < 1024; x += 64) { y += (rnd() - .5) * 18; g.lineTo(x, y); } g.stroke(); }
  if (joints) { g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; for (let i = 0; i <= joints; i++) { const p = i * 1024 / joints; g.beginPath(); g.moveTo(0, p); g.lineTo(1024, p); g.stroke(); }
    for (let r = 0; r < joints; r++) for (let i = 0; i <= 2; i++) { const x = (i + (r % 2) * .5) * 512; g.beginPath(); g.moveTo(x, r * 1024 / joints); g.lineTo(x, (r + 1) * 1024 / joints); g.stroke(); } }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function noiseTex(base, a, b, n = 2500, seedv = 3) {
  const [c, g] = mkCanvas(512, 512); g.fillStyle = base; g.fillRect(0, 0, 512, 512); seed = seedv;
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? a : b},${rnd() * .07})`; const r = 2 + rnd() * 22; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, r, 0, 7); g.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const logoPaths = LOGO_P.map(d => new Path2D(d));

// ---------- matériaux
const CLAY = clip(new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: .95, envMapIntensity: .2 }), false);
const CLAYF = clip(new THREE.MeshStandardMaterial({ color: '#e6e5e0', roughness: .95, envMapIntensity: .2 }), false);
const CLAYG = clip(new THREE.MeshStandardMaterial({ color: '#d5dcdf', roughness: .5, envMapIntensity: .3 }), false);
const CLAYGLASS = clip(new THREE.MeshStandardMaterial({ color: '#c9d4d9', roughness: .2, transparent: true, opacity: .35, depthWrite: false, envMapIntensity: .3 }), false);
const CLAYTREE = clip(new THREE.MeshStandardMaterial({ color: '#eef0ea', roughness: 1, flatShading: true }), false);
const EDGE = clip(new THREE.LineBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: .5 }), false);
const tStone = PAL === 'basalte' ? stoneTex('#3b3a38', 'rgba(255,255,255,', 3, 8) : PAL === 'beton' ? noiseTex('#9c9a95', '255,255,255', '0,0,0', 3000, 9) : stoneTex('#d8c9b0', 'rgba(120,90,50,', 3, 5);
tStone.repeat.set(3, 1.2);
const tOak = grainTex('#a4754a', 'rgba(50,25,8,', 900, 'v', [2, 1], 17), tDeck = grainTex('#8a5f3c', 'rgba(40,20,6,', 700, 'h', [1, 6], 23);
const tFloor = grainTex('#c49a6e', 'rgba(70,40,15,', 600, 'h', [6, 6], 29), tRender = noiseTex('#e9e4da', '255,255,255', '90,70,50', 2600, 4);
// gravier : vrais galets dessinés un à un (couleur + relief)
function gravelTex() { const N = 1024, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = N;
  const x = c.getContext('2d'), y = b.getContext('2d'); x.fillStyle = '#8f8473'; x.fillRect(0, 0, N, N); y.fillStyle = '#202020'; y.fillRect(0, 0, N, N); let sd = 77; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const tones = ['#d8cfc0', '#c9bda9', '#b4a891', '#e6dfd2', '#9d927f', '#cfc6b8', '#bfb3a0', '#a89c87'];
  for (let i = 0; i < 16000; i++) { const px = r() * N, py = r() * N, rx = 3 + r() * 6, ry = rx * (.55 + r() * .4), a = r() * 3.14;
    for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) { const X = px + dx, Y = py + dy; if (X < -12 || X > N + 12 || Y < -12 || Y > N + 12) continue;
      x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = 'rgba(30,24,18,.45)'; x.beginPath(); x.ellipse(1.2, 1.6, rx, ry, 0, 0, 6.29); x.fill();
      x.fillStyle = tones[(r() * tones.length) | 0]; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 6.29); x.fill();
      x.fillStyle = 'rgba(255,252,245,.35)'; x.beginPath(); x.ellipse(-rx * .3, -ry * .35, rx * .4, ry * .3, 0, 0, 6.29); x.fill(); x.restore();
      const g = y.createRadialGradient(X, Y, 0, X, Y, rx); g.addColorStop(0, '#fff'); g.addColorStop(1, '#303030'); y.save(); y.translate(X, Y); y.rotate(a); y.scale(1, ry / rx); y.translate(-X, -Y); y.fillStyle = g; y.beginPath(); y.arc(X, Y, rx, 0, 6.29); y.fill(); y.restore(); } }
  const t = tex(c), tb = tex(b, false); for (const k of [t, tb]) { k.wrapS = k.wrapT = THREE.RepeatWrapping; k.repeat.set(9, 9); } return [t, tb]; }
const [tGravel, tGravelB] = gravelTex();
const tGrass = noiseTex('#33402a', '120,140,80', '10,20,5', 6000, 19); tGrass.repeat.set(30, 30);
const R = {
  stone: clip(new THREE.MeshStandardMaterial({ map: tStone, color: '#ffffff', roughness: .8, envMapIntensity: .5 }), true),
  render: clip(new THREE.MeshStandardMaterial({ map: tRender, color: '#f1ece3', roughness: .9, envMapIntensity: .4 }), true),
  oak: clip(new THREE.MeshStandardMaterial({ map: tOak, roughness: .6, envMapIntensity: .5 }), true),
  darkwood: clip(new THREE.MeshStandardMaterial({ map: tOak, color: '#3a2a20', roughness: .7, envMapIntensity: .4 }), true),
  deck: clip(new THREE.MeshStandardMaterial({ map: tDeck, roughness: .7, envMapIntensity: .4 }), true),
  floor: clip(new THREE.MeshStandardMaterial({ map: tFloor, roughness: .55, envMapIntensity: .5 }), true),
  marble: clip(new THREE.MeshPhysicalMaterial({ map: stoneTex('#ece7df', 'rgba(110,100,90,', 0, 31), roughness: .12, clearcoat: .8, envMapIntensity: 1 }), true),
  bronze: clip(new THREE.MeshStandardMaterial({ color: '#2a2420', metalness: .85, roughness: .35, envMapIntensity: 1 }), true),
  glass: clip(new THREE.MeshPhysicalMaterial({ color: '#203038', metalness: .1, roughness: .03, transparent: true, opacity: .3, depthWrite: false, envMapIntensity: 1.6, reflectivity: .9 }), true),
  fabric: clip(new THREE.MeshStandardMaterial({ color: '#cbbca5', roughness: 1, envMapIntensity: .3 }), true),
  linen: clip(new THREE.MeshStandardMaterial({ color: '#ece4d6', roughness: .95, envMapIntensity: .3 }), true),
  dark: clip(new THREE.MeshStandardMaterial({ color: '#16130f', roughness: .45, metalness: .4, envMapIntensity: .8 }), true),
  led: clip(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbf7a').multiplyScalar(3), toneMapped: false }), true),
  ledW: clip(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2bf').multiplyScalar(2.2), toneMapped: false }), true),
  leaf: clip(new THREE.MeshStandardMaterial({ color: '#717f58', roughness: .95, flatShading: true }), true),
  cypress: clip(new THREE.MeshStandardMaterial({ color: '#27351f', roughness: 1, flatShading: true }), true),
  trunk: clip(new THREE.MeshStandardMaterial({ color: '#4a3c30', roughness: 1 }), true),
  lav: clip(new THREE.MeshStandardMaterial({ color: '#7d6aa6', roughness: 1 }), true),
  hedge: clip(new THREE.MeshStandardMaterial({ color: '#2f4124', roughness: 1 }), true),
  gravel: clip(new THREE.MeshStandardMaterial({ map: tGravel, bumpMap: tGravelB, bumpScale: 2.5, roughness: .95, envMapIntensity: .2 }), true),
  grass: clip(new THREE.MeshStandardMaterial({ map: tGrass, roughness: 1, envMapIntensity: .1 }), true),
  rock: clip(new THREE.MeshStandardMaterial({ color: '#6d6152', roughness: 1, flatShading: true }), true),
  poolTile: clip(new THREE.MeshStandardMaterial({ color: '#2a7f88', emissive: '#0e5a66', emissiveIntensity: .8, roughness: .3 }), true),
};
const GF_MAT = R.stone, UF_MAT = PAL === 'basalte' ? R.stone : R.render, LOUVER = PAL === 'beton' ? R.darkwood : R.oak;

// ---------- registre des objets doubles (maquette / réel)
const TW = [];
function twin(geo, real, pos, opt = {}) {
  const parent = opt.parent || scene;
  const c = new THREE.Mesh(geo, opt.clay || CLAY), r = new THREE.Mesh(geo, real);
  for (const m of [c, r]) { m.position.copy(pos); if (opt.rot) m.rotation.copy(opt.rot); if (opt.scale) m.scale.copy(opt.scale); m.castShadow = opt.shadow !== false; m.receiveShadow = true; parent.add(m); }
  let e = null; if (opt.edges !== false) { e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), EDGE); e.position.copy(pos); if (opt.rot) e.rotation.copy(opt.rot); if (opt.scale) e.scale.copy(opt.scale); parent.add(e); }
  geo.computeBoundingBox(); const bb = geo.boundingBox; const ext = Math.max(Math.abs(bb.min.z), Math.abs(bb.max.z), Math.abs(bb.min.x), Math.abs(bb.max.x)) * (opt.scale ? Math.max(opt.scale.x, opt.scale.z) : 1);
  TW.push({ c, r, e, parent, z: pos.z, ext: ext + 1 }); return [c, r];
}
const box = (x0, y0, z0, x1, y1, z1, real, opt) => twin(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), real, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), opt);
const rbox = (w, h, d, r, real, pos, opt = {}) => twin(new RoundedBoxGeometry(w, h, d, 3, r), real, pos, { edges: false, ...opt });
const NE = { edges: false }, LIT = { edges: false, shadow: false };

// ---------- mobilier et végétation réels (modèles Sketchfab CC Attribution, crédits dans 3d/CREDITS.md)
// Chaque modèle absent est remplacé par sa version dessinée par code : la vidéo sort toujours.
const FURN_KEYS = ['sectional', 'sofa', 'lounger_arm', 'coffee', 'dining2', 'bed', 'officechair', 'olive', 'cypress', 'palmpot', 'monstera', 'gardenpot', 'pendant', 'bookcase', 'loungeset', 'lounger', 'parasol', 'barstool', 'lavender', 'desk', 'rug', 'bollard', 'vase', 'books', 'fireplace', 'pouf'];
const FM = {};
const TINT = { rug: '#cbbfae' };
{ const ld = new GLTFLoader(); await Promise.all(FURN_KEYS.map(async k => { try { const g = await ld.loadAsync('/work/furn/' + k + '.glb'); FM[k] = prepModel(g.scene, k); } catch (e) { } })); }
function prepModel(m, key) { m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m); const size = bb.getSize(V(0, 0, 0)), ctr = bb.getCenter(V(0, 0, 0));
  m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const nm = ms.map(mt => { const mm = (mt.transmission || 0) > 0 ? new THREE.MeshPhysicalMaterial({ color: '#cfd8dc', roughness: .05, transparent: true, opacity: .25, depthWrite: false }) : mt.clone();
      mm.envMapIntensity = .7; if (TINT[key] && mm.color) { mm.color.set(TINT[key]); if (mm.map) mm.map = null; } if (mm.alphaTest === 0 && mm.transparent && mm.map) mm.alphaTest = .4; return clip(mm, true); });
    o.material = Array.isArray(o.material) ? nm : nm[0]; });
  return { m, size, ctr, min: bb.min.clone() }; }
function place(key, x, y, z, yaw, fit, parent, clayMat = CLAY) {
  const M = FM[key]; if (!M) return false;
  const off = new THREE.Group(); off.add(M.m.clone(true)); off.position.set(-M.ctr.x, -M.min.y, -M.ctr.z);
  const k = fit.h ? fit.h / M.size.y : fit.w ? fit.w / M.size.x : fit.d / M.size.z;
  const inner = new THREE.Group(); inner.add(off);
  if (fit.free) inner.scale.set(fit.w / M.size.x, fit.h / M.size.y, fit.d / M.size.z); else inner.scale.setScalar(k);
  const clay = inner.clone(true); clay.traverse(o => { if (o.isMesh) o.material = clayMat; });
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; grp.add(inner, clay); (parent || scene).add(grp);
  TW.push({ c: clay, r: inner, parent: grp, z, ext: Math.max(M.size.x * inner.scale.x, M.size.z * inner.scale.z) + 1 }); return true;
}

// ---------- groupes : rez (monte dans l'accroche) / étage + toits (s'envolent) / site
const GF = new THREE.Group(), UP = new THREE.Group(), SITE = new THREE.Group(), LABELS = new THREE.Group();
scene.add(GF, UP, SITE); GF.add(LABELS);
const P = { parent: GF }, PU = { parent: UP }, PS = { parent: SITE };
const T = .35;
function wallX(z, x0, x1, y0, y1, mat, o, holes = []) { let x = x0; for (const [a, b, h0, h1] of holes) { if (a > x) box(x, y0, z - T / 2, a, y1, z + T / 2, mat, o); if (h0 > y0) box(a, y0, z - T / 2, b, h0, z + T / 2, mat, o); if (h1 < y1) box(a, h1, z - T / 2, b, y1, z + T / 2, mat, o); x = b; } if (x1 > x) box(x, y0, z - T / 2, x1, y1, z + T / 2, mat, o); }
function wallZ(x, z0, z1, y0, y1, mat, o, holes = []) { let z = z0; for (const [a, b, h0, h1] of holes) { if (a > z) box(x - T / 2, y0, z, x + T / 2, y1, a, mat, o); if (h0 > y0) box(x - T / 2, y0, a, x + T / 2, h0, b, mat, o); if (h1 < y1) box(x - T / 2, h1, a, x + T / 2, y1, b, mat, o); z = b; } if (z1 > z) box(x - T / 2, y0, z, x + T / 2, y1, z1, mat, o); }
function glazingX(z, x0, x1, y0, y1, o, step = 2.4) { box(x0, y0 + .02, z - .02, x1, y1 - .02, z + .02, R.glass, { ...o, clay: CLAYGLASS, shadow: false, edges: false });
  for (let x = x0; x <= x1 + .01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / step))) box(x - .035, y0, z - .06, x + .035, y1, z + .06, R.bronze, { ...o, edges: false }); box(x0, y1 - .08, z - .06, x1, y1, z + .06, R.bronze, { ...o, edges: false }); }
function glazingZ(x, z0, z1, y0, y1, o, step = 2.4) { box(x - .02, y0 + .02, z0, x + .02, y1 - .02, z1, R.glass, { ...o, clay: CLAYGLASS, shadow: false, edges: false });
  for (let z = z0; z <= z1 + .01; z += (z1 - z0) / Math.max(1, Math.round((z1 - z0) / step))) box(x - .06, y0, z - .035, x + .06, y1, z + .035, R.bronze, { ...o, edges: false }); }

// ===== REZ-DE-CHAUSSÉE
box(-L / 2, -.15, Z0, L / 2, 0, Z0 + DZ, R.floor, { ...P, clay: CLAYF, edges: false });
// façade nord pleine (pierre) avec porte d'entrée pivotante et fentes de lumière
wallX(Z0, -L / 2, L / 2, 0, H1, GF_MAT, P, [[HALLX - 1.2, HALLX + 1.2, 0, 3.2], [-L / 2 + 3, -L / 2 + 9, 2.6, 3.3], [HALLX + 5, HALLX + 11, 2.6, 3.3]]);
box(HALLX - 1.2, 0, Z0 - .05, HALLX + 1.2, 3.2, Z0 + .05, R.oak, { ...P, edges: true });
wallZ(-L / 2, Z0, Z0 + DZ, 0, H1, GF_MAT, P, [[Z0 + 4, Z0 + DZ, 0, H1 - .3]]); glazingZ(-L / 2, Z0 + 4, Z0 + DZ, 0, H1 - .3, P);
wallZ(L / 2, Z0, Z0 + DZ, 0, H1, GF_MAT, P);
glazingX(Z0 + DZ, -L / 2, L / 2, 0, H1 - .25, P, 2.6);
// cloisons intérieures
const XS = -L / 2 + Math.round(L * .4), XK = XS + 4.4, XB = L / 2 - 5;
const IW = .15;
for (const [x, door] of [[XS, Z0 + 2], [XK, Z0 + 2], [XB, Z0 + 1.5]]) { box(x - IW, 0, Z0, x + IW, H1, door, R.render, P); box(x - IW, 3, door, x + IW, H1, door + 1.4, R.render, P); box(x - IW, 0, door + 1.4, x + IW, H1, Z0 + DZ - 4.5, R.render, P); }
// SÉJOUR : canapé en L, table basse marbre, tapis, fauteuils, cheminée suspendue, lampadaire
{ const sx = (-L / 2 + XS) / 2;
  if (!place('rug', sx - .6, .005, Z0 + 6.6, 0, { free: 1, w: 5.2, d: 4.0, h: .02 }, GF)) box(sx - 4, 0, Z0 + 4.2, sx + 3, .012, Z0 + 8.6, R.linen, { ...P, clay: CLAYF, edges: false });
  if (!place('sectional', sx - 1.2, 0, Z0 + 6.4, FURN_YAW.sectional, { w: 4.4 }, GF)) {
    box(sx - 3.6, 0, Z0 + 4.6, sx + 1.8, .42, Z0 + 5.5, R.fabric, P); box(sx - 3.6, .42, Z0 + 4.6, sx + 1.8, .85, Z0 + 4.85, R.fabric, P);
    box(sx - 3.6, 0, Z0 + 5.5, sx - 2.7, .42, Z0 + 8.2, R.fabric, P);
    for (let i = 0; i < 5; i++) rbox(.95, .22, .8, .08, R.linen, V(sx - 3.1 + i * 1.05, .54, Z0 + 5.05), P); }
  if (!place('coffee', sx - .6, 0, Z0 + 6.8, 0, { free: 1, w: 1.2, d: 1.2, h: .38 }, GF)) box(sx - 1.6, 0, Z0 + 6.2, sx + .4, .36, Z0 + 7.4, R.marble, P);
  for (const [dx, dz, a] of [[2.0, 7.0, -2.2], [2.2, 5.4, -1.2]]) if (!place('lounger_arm', sx + dx, 0, Z0 + dz, a + FURN_YAW.lounger_arm, { h: 1.15 }, GF)) rbox(.85, .7, .85, .2, R.fabric, V(sx + dx, .35, Z0 + dz), P);
  place('floorlamp', sx + 3.1, 0, Z0 + 4.4, 0, { h: 1.8 }, GF); place('monstera', -L / 2 + 1.1, 0, Z0 + DZ - 1.2, 0, { h: 1.6 }, GF); place('palmpot', XS - .9, 0, Z0 + DZ - 1.0, 0, { h: 2.1 }, GF);
  if (!place('fireplace', -L / 2 + 2.2, 0, Z0 + 2.2, FURN_YAW.fireplace + Math.PI / 2, { h: H1 }, GF)) { box(-L / 2 + .2, .5, Z0 + 1.2, -L / 2 + .5, 2.6, Z0 + 3.2, R.dark, P); box(-L / 2 + .25, .7, Z0 + 1.5, -L / 2 + .55, 1.1, Z0 + 2.9, R.led, { ...P, ...LIT }); }
  place('pouf', sx + .9, 0, Z0 + 8.2, 0, { h: .42 }, GF); place('books', sx - .7, .38, Z0 + 6.7, .4, { w: .4 }, GF); place('vase', sx - .4, .38, Z0 + 6.5, 0, { h: .35 }, GF);
 }
// HALL double hauteur + escalier suspendu (marches en porte-à-faux depuis un voile)
box(XS + .5, 0, Z0 + .35, XS + .9, H1 + H2, Z0 + 4.4, GF_MAT, P);
for (let i = 0; i < 17; i++) box(XS + .9, .2 + i * .215, Z0 + .6 + i * .22, XS + 2.1, .26 + i * .215, Z0 + .9 + i * .22, R.oak, { ...P, edges: true });
box(XS + 2.1, .9, Z0 + .6, XS + 2.13, 4.5, Z0 + 4.3, R.glass, { ...P, clay: CLAYGLASS, shadow: false, edges: false });
// pendant monumental du hall
for (let i = 0; i < 9; i++) twin(new THREE.SphereGeometry(.09, 16, 12), R.ledW, V(HALLX + .6 + Math.cos(i) * .6, 3.4 + i * .28, Z0 + 2.4 + Math.sin(i * 1.7) * .6), { ...P, ...LIT });
// CUISINE + SALLE À MANGER : îlot marbre, tabourets, table, chaises, suspension linéaire
{ const kx = (XK + XB) / 2;
  if (!place('kitchen', (XK + XB) / 2, 0, Z0 + .65, FURN_YAW.kitchen, { w: XB - XK - .8 }, GF)) { box(XK + .4, 0, Z0 + .3, XB - .4, 2.4, Z0 + .95, R.oak, P); box(XK + .4, .9, Z0 + .3, XB - .4, .95, Z0 + 1.0, R.marble, P); }
  if (!place('island', kx, 0, Z0 + 2.9, FURN_YAW.island, { w: 4.2 }, GF)) { box(kx - 2.2, 0, Z0 + 2.4, kx + 2.2, .92, Z0 + 3.4, R.oak, P); box(kx - 2.3, .92, Z0 + 2.35, kx + 2.3, .98, Z0 + 3.45, R.marble, P); }
  for (let i = 0; i < 4; i++) if (!place('barstool', kx - 1.5 + i, 0, Z0 + 3.9, FURN_YAW.barstool, { h: .78 }, GF)) rbox(.42, .7, .42, .12, R.dark, V(kx - 1.5 + i, .35, Z0 + 3.85), P);
  place('vase', kx + .9, .98, Z0 + 2.9, 0, { h: .4 }, GF);
  if (!place('dining2', kx, 0, Z0 + 6.6, FURN_YAW.dining2, { h: .95 }, GF)) { box(kx - 1.8, .72, Z0 + 6, kx + 1.8, .78, Z0 + 7.2, R.darkwood, P); box(kx - .2, 0, Z0 + 6.4, kx + .2, .72, Z0 + 6.8, R.darkwood, P);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) rbox(.5, .85, .5, .12, R.fabric, V(kx - 1.2 + i * 1.2, .43, Z0 + 6.6 + s * 1.0), P); }
  place('pendant', kx, 1.85, Z0 + 6.6, 0, { w: 1.9 }, GF);
  box(kx - 1.6, 2.3, Z0 + 6.55, kx + 1.6, 2.34, Z0 + 6.65, R.ledW, { ...P, ...LIT }); }
// BUREAU
{ const bx = (XB + L / 2) / 2; if (!place('desk', bx, 0, Z0 + 5.85, FURN_YAW.desk + Math.PI, { w: 2.0 }, GF)) box(bx - 1.2, .72, Z0 + 5.4, bx + 1.2, .76, Z0 + 6.3, R.darkwood, P); box(L / 2 - .5, 0, Z0 + .5, L / 2 - .2, 2.6, Z0 + 5, R.oak, P); if (!place('officechair', bx, 0, Z0 + 4.9, FURN_YAW.officechair, { h: 1.2 }, GF)) rbox(.6, 1, .6, .15, R.dark, V(bx, .5, Z0 + 4.9), P);
  place('sofa', bx, 0, Z0 + 8.6, FURN_YAW.sofa + Math.PI, { w: 2.2 }, GF); place('bookcase', L / 2 - .7, 0, Z0 + 2.6, 0, { h: 2.6 }, GF); }
// étiquettes du plan (maquette)
function floorLabel(txt, sub, x, z, w = 5, parent = LABELS) {
  const [c, g] = mkCanvas(1024, 256); g.fillStyle = '#2a2a2a'; g.textAlign = 'center'; g.font = `700 92px ${FONT}`; g.fillText(txt, 512, 118);
  g.font = `500 50px ${FONT}`; g.fillStyle = '#6b6b6b'; g.fillText(sub, 512, 196);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), clip(new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }), false));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .05, z); parent.add(m); return m;
}
const area = (a, b, c, d) => Math.round(Math.abs(b - a) * Math.abs(d - c));
floorLabel('SÉJOUR', area(-L / 2, XS, 0, DZ) + ' m²', (-L / 2 + XS) / 2, Z0 + 2.5, 5);
floorLabel('HALL', 'double hauteur', XS + 3.1, Z0 + 6.6, 3.6);
floorLabel('CUISINE', 'îlot · salle à manger', (XK + XB) / 2, Z0 + 4.8, 5);
floorLabel('BUREAU', area(XB, L / 2, 0, DZ) + ' m²', (XB + L / 2) / 2, Z0 + 8.2, 3.6);
floorLabel('TERRASSE', 'chêne · ' + area(-L / 2 - CANT, L / 2, 0, 6) + ' m²', 0, Z0 + DZ + 3.6, 6);
floorLabel('PISCINE', 'débordement · ' + (POOL.x1 - POOL.x0) + ' m', (POOL.x0 + POOL.x1) / 2, (POOL.z0 + POOL.z1) / 2, 6);
floorLabel('GARAGE', '3 voitures', (GX0 + GX1) / 2, GZ0 + 1.6, 4.4);
floorLabel('COUR', 'gravier', CX, -12, 4);

// ===== ÉTAGE (volume en porte-à-faux) + toits
const UZ0 = Z0 - 1, UZ1 = Z0 + DZ + 1.5, YU = H1, YU1 = H1 + H2;
box(UX0, YU - .35, UZ0, UX1, YU, UZ1, UF_MAT, PU);                     // dalle
box(UX0, YU1, UZ0, UX1, YU1 + .35, UZ1, UF_MAT, PU);                   // toiture
wallX(UZ0, UX0, UX1, YU, YU1, UF_MAT, PU, [[UX0 + 6, UX0 + 14, YU + .9, YU + 2.4]]);
glazingZ(UX0, UZ0, UZ1, YU, YU1, PU, 2.2);                              // pignon ouest entièrement vitré (vue mer)
wallZ(UX1, UZ0, UZ1, YU, YU1, UF_MAT, PU);
glazingX(UZ1 - .6, UX0, UX1, YU, YU1, PU, 2.2);
// brise-soleil verticaux devant la façade sud
{ const n = Math.round(LU / .32), g = new THREE.BoxGeometry(.07, H2 - .1, .22);
  for (const [mat, clay] of [[LOUVER, false], [CLAY, true]]) { const im = new THREE.InstancedMesh(g, clip(mat.clone ? mat : mat, !clay), n); const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(UX0 + .2 + i * (LU - .4) / (n - 1), YU + (H2 - .1) / 2, UZ1 - .12); im.setMatrixAt(i, m4); }
    im.castShadow = true; im.receiveShadow = true; UP.add(im); TW.push({ c: clay ? im : null, r: clay ? null : im, parent: UP, z: UZ1, ext: LU }); } }
// sous-face LED de l'étage
box(UX0 + .1, YU - .37, UZ1 - .12, UX1 - .1, YU - .34, UZ1 - .06, R.led, { ...PU, ...LIT });
// toiture du rez non couverte par l'étage
box(UX1, H1 - .02, Z0 - .4, L / 2 + .4, H1 + .3, Z0 + DZ + .9, GF_MAT === R.stone && PAL === 'basalte' ? R.render : R.render, { ...PU });
box(UX1, H1 - .05, Z0 + DZ + .8, L / 2 + .4, H1 - .02, Z0 + DZ + .9, R.led, { ...PU, ...LIT });
// suite parentale (dans le porte-à-faux) : lit face au pignon vitré
{ const bx = UX0 + 3.2, bz = (UZ0 + UZ1) / 2;
  box(UX0 + .3, YU, UZ0 + .3, UX1 - .3, YU + .02, UZ1 - .8, R.floor, { ...PU, clay: CLAYF, edges: false });
  if (!place('bed', bx + 2, YU, bz, FURN_YAW.bed, { w: 2.1 }, UP)) { box(bx + .8, YU, bz - 1.4, bx + 3.2, YU + .32, bz + 1.4, R.darkwood, PU); rbox(2.3, .3, 2.6, .1, R.linen, V(bx + 2, YU + .47, bz), PU);
    for (const s of [-1, 1]) rbox(.7, .22, .4, .08, R.linen, V(bx + 2.8, YU + .7, bz + s * .55), PU); }
  box(bx + 3.2, YU, bz - 1.8, bx + 3.4, YU + 1.5, bz + 1.8, R.oak, PU); place('lounger_arm', bx - .6, YU, bz + 2.6, FURN_YAW.lounger_arm - 2.4, { h: 1.15 }, UP);
  box(bx + .82, YU + .01, bz - 1.38, bx + 3.18, YU + .04, bz + 1.38, R.led, { ...PU, ...LIT });
  wallZ(UX0 + 7.5, UZ0, UZ1 - .7, YU, YU1, R.render, PU, [[UZ0 + 2, UZ0 + 3.2, YU, YU + 2.4]]);
  box(UX0 + 7.6, YU + 2.6, UZ0 + 1, UX0 + 7.7, YU + 2.65, UZ1 - 1, R.ledW, { ...PU, ...LIT }); }

// ===== GARAGE (verrière sur la cour, galerie de voitures)
box(GX0, -.15, GZ0, GX1, 0, GZ1, R.dark, { ...P, clay: CLAYF, edges: false });
wallX(GZ0, GX0, GX1, 0, 3.4, GF_MAT, P); wallZ(GX1, GZ0, GZ1, 0, 3.4, GF_MAT, P);
glazingZ(GX0, GZ0, GZ1, 0, 3.1, P, 3.2);
box(GX0 - .5, 3.1, GZ0 - .3, GX1 + .3, 3.4, GZ1, R.render, PU);
for (let i = 0; i < 3; i++) box(GX0 + 1 + i * 2.6, 3.05, GZ0 + .6, GX0 + 1.1 + i * 2.6, 3.08, GZ1 - .6, R.ledW, { ...PU, ...LIT });
box(GX1 - .4, 0, GZ0 + .3, GX1 - .3, 3.0, GZ1 - .3, R.oak, P);

// ===== SITE : terrasse, piscine à débordement, jardins, cour, allée, mer, collines
box(-L / 2 - CANT - 1, -.15, Z0 + DZ, L / 2 + 1, 0, POOL.z0 - .4, R.deck, { ...PS, clay: CLAYF, edges: true });
box(-L / 2 - CANT - 1, -.15, POOL.z0 - .4, L / 2 + 1, 0, POOL.z0, R.stone, { ...PS, clay: CLAYF, edges: false });
box(-L / 2 - CANT - 1, -.15, POOL.z1, L / 2 + 1, 0, POOL.z1 + 1.2, R.stone, { ...PS, clay: CLAYF, edges: false });
box(-L / 2 - CANT - 1, -.15, POOL.z0, POOL.x0, 0, POOL.z1, R.stone, { ...PS, clay: CLAYF, edges: false });
box(POOL.x1, -.15, POOL.z0, L / 2 + 1, 0, POOL.z1, R.stone, { ...PS, clay: CLAYF, edges: false });
for (const [a, b, c, d] of [[POOL.x0, POOL.z0, POOL.x1, POOL.z0 + .1], [POOL.x0, POOL.z1 - .1, POOL.x1, POOL.z1], [POOL.x0, POOL.z0, POOL.x0 + .1, POOL.z1], [POOL.x1 - .1, POOL.z0, POOL.x1, POOL.z1]]) box(a, -1.4, b, c, -.02, d, R.poolTile, { ...PS, clay: CLAYG, edges: false });
// bassin : fond carrelé + miroir d'eau
box(POOL.x0, -1.4, POOL.z0, POOL.x1, -1.3, POOL.z1, R.poolTile, { ...PS, clay: CLAYG, edges: false });
const poolW = POOL.x1 - POOL.x0, poolD = POOL.z1 - POOL.z0;
const mirror = new Reflector(new THREE.PlaneGeometry(poolW, poolD), { textureWidth: 1024 * SCALE, textureHeight: 512 * SCALE, color: '#6aa5ad', clipBias: .003 });
mirror.rotation.x = -Math.PI / 2; mirror.position.set((POOL.x0 + POOL.x1) / 2, -.06, (POOL.z0 + POOL.z1) / 2); SITE.add(mirror);
const poolTint = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), clip(new THREE.MeshPhysicalMaterial({ color: '#0f6c78', emissive: '#0d5763', emissiveIntensity: .7, transparent: true, opacity: .55, roughness: .05, depthWrite: false }), true));
poolTint.rotation.x = -Math.PI / 2; poolTint.position.copy(mirror.position).add(V(0, .01, 0)); SITE.add(poolTint);
const poolClay = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), CLAYG); poolClay.rotation.x = -Math.PI / 2; poolClay.position.copy(mirror.position); SITE.add(poolClay);
box(POOL.x0 - .3, -.04, POOL.z1 - .04, POOL.x1 + .3, .0, POOL.z1 + .04, R.led, { ...PS, ...LIT });
// transats + salon extérieur + parasol
for (let i = 0; i < 4; i++) { const x = POOL.x0 + 1 + i * 2.1; if (!place('lounger', x + .4, 0, POOL.z0 - 2.2, FURN_YAW.lounger, { d: 2.0 }, SITE)) { box(x, 0, POOL.z0 - 3.2, x + .8, .3, POOL.z0 - 1.2, R.oak, PS); rbox(.75, .1, 1.6, .04, R.linen, V(x + .4, .35, POOL.z0 - 2.1), PS); } }
place('parasol', POOL.x0 + 4.6, 0, POOL.z0 - 2.6, .3, { h: 2.9 }, SITE);
for (const x of [POOL.x0 - .2, POOL.x1 + .6]) place('gardenpot', x, 0, POOL.z0 - 3.6, 0, { h: 1.0 }, SITE);
if (!place('loungeset', -L / 2 - CANT + 2.6, 0, Z0 + DZ + 2.9, FURN_YAW.loungeset, { w: 4.0 }, SITE)) { box(-L / 2 - CANT + .2, 0, Z0 + DZ + 1.2, -L / 2 - CANT + 3.4, .4, Z0 + DZ + 2.1, R.linen, PS); box(-L / 2 - CANT + .2, 0, Z0 + DZ + 2.1, -L / 2 - CANT + 1.1, .4, Z0 + DZ + 4.6, R.linen, PS);
  box(-L / 2 - CANT + 1.6, 0, Z0 + DZ + 2.8, -L / 2 - CANT + 2.8, .35, Z0 + DZ + 4, R.stone, PS); }
// plateau : herbe, cour en gravier, allée, murets en pierre
const SZ0 = -46, SZ1 = 26, SX = 46;
box(-SX, -.4, SZ0, SX, -.15, SZ1, R.grass, { ...PS, clay: clip(new THREE.MeshStandardMaterial({ color: '#e9e8e3', roughness: 1 }), false), edges: false, shadow: false });
box(CX - 7, -.15, -22, GX0, -.1, Z0 - .2, R.gravel, { ...PS, clay: CLAYF, edges: true, shadow: false });
box(CX - 2.6, -.15, SZ0, CX + 2.6, -.1, -22, R.gravel, { ...PS, clay: CLAYF, edges: true, shadow: false });
for (const s of [-1, 1]) box(CX + s * 2.9 - .3, -.15, SZ0, CX + s * 2.9 + .3, .7, -23, R.stone, PS);
wallX(-22, CX - 9, CX - 2.6, -.15, .9, R.stone, PS); wallX(-22, CX + 2.6, GX1, -.15, .9, R.stone, PS);
// bornes lumineuses le long de l'allée
for (let z = -44; z < -22; z += 4) for (const s of [-1, 1]) { if (!place('bollard', CX + s * 3.4, -.1, z, 0, { h: .75 }, SITE)) box(CX + s * 3.4 - .08, -.1, z - .08, CX + s * 3.4 + .08, .6, z + .08, R.dark, { ...PS, edges: false }); box(CX + s * 3.4 - .085, .42, z - .085, CX + s * 3.4 + .085, .52, z + .085, R.led, { ...PS, ...LIT }); }
// falaise + mer + collines (couleurs pilotées par la part de réel)
const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), new THREE.MeshStandardMaterial({ color: '#e7e6e1', roughness: .25, metalness: .2, envMapIntensity: 1.2 }));
sea.rotation.x = -Math.PI / 2; sea.position.set(0, -38, 1520); scene.add(sea);
const cliff = new THREE.Mesh(new THREE.BoxGeometry(SX * 2, 38, 10), new THREE.MeshStandardMaterial({ color: '#e9e8e3', roughness: 1 })); cliff.position.set(0, -19.4, SZ1 + 4.6); scene.add(cliff);
const hills = new THREE.Group(); scene.add(hills); const hillMat = new THREE.MeshStandardMaterial({ color: '#e3e2dd', roughness: 1, flatShading: true });
seed = 77 + SEED; for (let i = 0; i < 16; i++) { const a = -Math.PI * .95 + i / 15 * Math.PI * .9, r = 260 + rnd() * 160; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), hillMat);
  m.scale.set(90 + rnd() * 90, 30 + rnd() * 50, 60 + rnd() * 40); m.position.set(Math.cos(a) * r, -30, Math.sin(a) * r - 40); hills.add(m); }
// végétation : oliviers, cyprès, lavandes, haies
function olive(x, z, s = 1) { seed = Math.round(x * 13 + z * 7) + 99; if (place('olive', x, -.15, z, rnd() * 6.28, { h: 4.4 * s }, SITE, CLAYTREE)) return;
  twin(new THREE.CylinderGeometry(.12 * s, .22 * s, 2.0 * s, 7), R.trunk, V(x, s * 1.0 - .15, z), { ...PS, clay: CLAYTREE, edges: false, rot: new THREE.Euler(.1, 0, .12) });
  for (let i = 0; i < 6; i++) twin(new THREE.IcosahedronGeometry(1, 1), R.leaf, V(x + (rnd() - .5) * 2.2 * s, (2.1 + rnd() * .9) * s, z + (rnd() - .5) * 2.2 * s), { ...PS, clay: CLAYTREE, edges: false, scale: V(1.1 * s, .7 * s, 1.1 * s) }); }
function cypress(x, z, h = 7) { if (place('cypress', x, -.15, z, rnd() * 6.28, { h }, SITE, CLAYTREE)) return; twin(new THREE.SphereGeometry(1, 10, 12), R.cypress, V(x, h / 2 - .15, z), { ...PS, clay: CLAYTREE, edges: false, scale: V(.85, h / 2, .85) }); }
seed = 5 + SEED;
for (const [x, z, s] of [[-L / 2 - CANT - 5, Z0 + DZ + 3, 1.2], [L / 2 + 4, Z0 + 2, 1.1], [CX - 5, -15, 1.0], [CX + 3.8, -19, .9], [POOL.x1 + 3.5, POOL.z0 + 1, 1.15], [-L / 2 - 6, -12, 1.3], [L / 2 + 6, 13, 1.0]]) olive(x, z, s);
for (const [x, z, k] of [[CX - 7.8, -11.5, .95], [CX - 8.2, -18, 1.05]]) olive(x, z, k);
for (let i = 0; i < 7; i++) cypress(-L / 2 - 9 - (i % 2) * 2, -24 + i * 4.2, 6.5 + rnd() * 2.5);
for (let i = 0; i < 6; i++) cypress(GX1 + 3 + (i % 2) * 1.8, -26 + i * 3.6, 6 + rnd() * 2);
if (FM.lavender) { seed = 31; for (let i = 0; i < 14; i++) { place('lavender', CX - 5.6 + (i % 2) * 1.2, -.12, -20.5 + Math.floor(i / 2) * 1.9, rnd() * 6, { h: .7 }, SITE, CLAYTREE); place('lavender', GX0 - 1.4, -.12, -20.5 + i * .95, rnd() * 6, { h: .7 }, SITE, CLAYTREE); } }
else { const g = new THREE.SphereGeometry(.28, 8, 6); const pts = []; seed = 31;
  for (let i = 0; i < 90; i++) pts.push([CX - 6.4 + rnd() * 2.6, -21 + rnd() * 13]); for (let i = 0; i < 70; i++) pts.push([GX0 - 2.2 + rnd() * 1.6, -21 + rnd() * 13]);
  for (const [mat, real] of [[R.lav, true], [CLAYTREE, false]]) { const im = new THREE.InstancedMesh(g, mat, pts.length); const m4 = new THREE.Matrix4();
    pts.forEach(([x, z], i) => { m4.makeScale(1, .7, 1).setPosition(x, .05, z); im.setMatrixAt(i, m4); }); im.castShadow = true; SITE.add(im); TW.push({ c: real ? null : im, r: real ? im : null, parent: SITE, z: -14, ext: 9 }); } }
for (const [x, z] of [[L / 2 + 2.2, Z0 + 6], [-L / 2 - CANT - 2.5, Z0 - 1], [CX + 4.2, -23.2], [CX - 4.2, -23.2], [POOL.x1 + 2, POOL.z1 + .8]]) place('bush', x, -.12, z, x, { h: 1.3 }, SITE, CLAYTREE);
box(-SX + 1, -.15, SZ0 + 1, -SX + 2.2, 1.4, SZ1 - 2, R.hedge, { ...PS, edges: false }); box(SX - 2.2, -.15, SZ0 + 1, SX - 1, 1.4, SZ1 - 2, R.hedge, { ...PS, edges: false });

// plan masse : nom du projet, nord, échelle (maquette seulement)
{ const [c, g] = mkCanvas(2048, 512); g.fillStyle = '#2a2a2a'; g.textAlign = 'left'; g.font = `800 150px ${FONT}`; g.fillText(NAME.toUpperCase(), 40, 200);
  g.font = `600 64px ${FONT}`; g.fillStyle = '#6b6b6b'; g.fillText(PLACE.toUpperCase() + '  ·  PLAN MASSE  ·  ÉCH. 1:200', 44, 300);
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(44, 400); g.lineTo(844, 400); g.stroke(); for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(44 + i * 200, 380); g.lineTo(44 + i * 200, 420); g.stroke(); }
  g.font = `600 46px ${FONT}`; g.fillStyle = '#2a2a2a'; ['0', '5', '10', '15', '20 m'].forEach((s, i) => g.fillText(s, 32 + i * 200, 480));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), clip(new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }), false));
  m.rotation.x = -Math.PI / 2; m.position.set(-L / 2 - 2, .02, POOL.z1 + 5.2); SITE.add(m);
  const [c2, g2] = mkCanvas(256, 256); g2.fillStyle = '#2a2a2a'; g2.beginPath(); g2.moveTo(128, 20); g2.lineTo(180, 200); g2.lineTo(128, 160); g2.lineTo(76, 200); g2.closePath(); g2.fill(); g2.font = `800 60px ${FONT}`; g2.textAlign = 'center'; g2.fillText('N', 128, 250);
  const n = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), clip(new THREE.MeshBasicMaterial({ map: tex(c2), transparent: true, depthWrite: false }), false)); n.rotation.x = -Math.PI / 2; n.position.set(L / 2 + 4, .02, POOL.z1 + 5); SITE.add(n); }

// ---------- voitures (modèles Sketchfab CC-BY ; logos masqués)
const CARS = { revuelto: { len: 4.95, paint: /M_CarPaint|car_paint/i }, porsche911: { len: 4.57, paint: /EXT_Carpaint\.004/i }, m4: { len: 4.67, paint: /ARm4_main/i }, serie1: { len: 4.32, paint: /iBody1/i } };
const LOGO_RX = /logo|badge|label|emblem|mpower|v_logo|plate|stickers|decals_flat_alfa_logos/i, HEAD_RX = /headlight|front_light|lowbeam|white_glow|runninglight|hedlight|emitter/i;
const DARKGLASS = new THREE.MeshPhysicalMaterial({ color: '#0b0f12', metalness: .2, roughness: .03, transparent: true, opacity: .78, envMapIntensity: 1.6, depthWrite: false });
const CLAYCAR = clip(new THREE.MeshStandardMaterial({ color: '#f2f1ed', roughness: .55, envMapIntensity: .4 }), false);
const loader = new GLTFLoader(); const carObjs = {};
async function loadCar(name, color) {
  const def = CARS[name]; let g; try { g = await loader.loadAsync('/work/cars/' + name + '.glb'); } catch (e) { return null; }
  const s = g.scene; s.updateMatrixWorld(true); let bb = new THREE.Box3().setFromObject(s); const size = bb.getSize(V(0, 0, 0));
  const k = def.len / Math.max(size.z, size.x); s.scale.multiplyScalar(k); s.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(s); const ctr = bb.getCenter(V(0, 0, 0));
  s.position.sub(V(ctr.x, bb.min.y, ctr.z)); s.updateMatrixWorld(true);
  const along = size.x > size.z ? 'x' : 'z'; let hz = 0, hn = 0; const heads = [];
  s.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; o.castShadow = true; o.receiveShadow = true;
    if (ms.some(m => LOGO_RX.test(m.name || '') || LOGO_RX.test(o.name || ''))) { o.visible = false; return; }
    const nm = ms.map(m => { let mm = m;
      if ((m.transmission || 0) > 0 || /glass|window/i.test(m.name) && !/red|light|head|tail/i.test(m.name)) mm = DARKGLASS.clone();
      else mm = m.clone();
      if (def.paint.test(m.name) && color) { mm.color = new THREE.Color(color); mm.map = null; if (mm.isMeshPhysicalMaterial) { mm.clearcoat = 1; mm.clearcoatRoughness = .03; } mm.metalness = .75; mm.roughness = .3; }
      if (HEAD_RX.test(m.name)) { heads.push(mm); const p = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)); hz += along === 'z' ? p.z : p.x; hn++; }
      mm.envMapIntensity = (mm.envMapIntensity || 1) * 1.3; return clip(mm, true); });
    o.material = Array.isArray(o.material) ? nm : nm[0]; });
  const front = hn ? Math.sign(hz / hn) || 1 : 1;
  const inner = new THREE.Group(); inner.add(s); inner.rotation.y = along === 'z' ? (front > 0 ? 0 : Math.PI) : (front > 0 ? -Math.PI / 2 : Math.PI / 2);
  const real = new THREE.Group(); real.add(inner);
  const clay = real.clone(true); clay.traverse(o => { if (o.isMesh) o.material = CLAYCAR; });
  return { real, clay, heads };
}
function placeCar(c, x, z, yaw) { const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = yaw; grp.add(c.real, c.clay); scene.add(grp); TW.push({ c: c.clay, r: c.real, parent: grp, z, ext: 3 }); c.grp = grp; return c; }

// ---------- lumières
const hemi = new THREE.HemisphereLight('#ffffff', '#cfcac0', 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
const WARM = '#ffb873', LIGHTS = [];
const pl = (x, y, z, i, d = 10, col = WARM) => { const l = new THREE.PointLight(col, 0, d, 1.7); l.position.set(x, y, z); l.userData = { base: i, z }; scene.add(l); LIGHTS.push(l); return l; };
pl((-L / 2 + XS) / 2, 3.3, Z0 + 4, 14, 12); pl(-L / 2 + 1, 1.5, Z0 + 2.2, 4, 6); pl(HALLX, 5, Z0 + 2.4, 14, 10); pl((XK + XB) / 2, 2.2, Z0 + 6.6, 12, 9); pl((XK + XB) / 2, 2.6, Z0 + 2.8, 10, 8);
pl((XB + L / 2) / 2, 2.4, Z0 + 5, 6, 7); pl(UX0 + 5, YU + 3.1, (UZ0 + UZ1) / 2 - 2, 10, 10); pl(UX0 + 11, YU + 2.4, (UZ0 + UZ1) / 2, 8, 9);
pl((GX0 + GX1) / 2, 2.8, (GZ0 + GZ1) / 2, 11, 12, '#ffe6c8'); pl((GX0 + GX1) / 2, 2.8, GZ0 + 2, 6, 9, '#ffe6c8');
pl((POOL.x0 + POOL.x1) / 2 - 4, -.6, (POOL.z0 + POOL.z1) / 2, 8, 10, '#6fe2ef'); pl((POOL.x0 + POOL.x1) / 2 + 4, -.6, (POOL.z0 + POOL.z1) / 2, 8, 10, '#6fe2ef');
pl(0, .4, Z0 + DZ + 1.5, 6, 9); pl(-L / 2 + 2, .4, Z0 + DZ + 1.5, 5, 8); pl(CX, .6, -30, 5, 10); pl(CX, .6, -38, 4, 9); pl(CX - 3, 1.2, -12, 4, 9);
const headSpot = new THREE.SpotLight('#f4f7ff', 0, 40, .45, .6, 1.4); scene.add(headSpot, headSpot.target);
// environnement (reflets crépuscule sur verre, eau, carrosseries)
{ const env = new THREE.Scene(); const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec3 vP; void main(){ vec3 d=normalize(vP); float h=d.y; vec3 c=mix(vec3(1.4,.75,.45), vec3(.08,.14,.32), smoothstep(-.05,.45,h)); c=mix(c, vec3(.05,.04,.04), step(h,-.02)); c+=vec3(1.6,.8,.4)*pow(max(dot(d,normalize(vec3(-.8,.12,.6))),0.),16.); gl_FragColor=vec4(c,1.); }' }));
  env.add(sky); for (const [x, z] of [[0, -20], [20, 0], [-20, 0]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc890').multiplyScalar(3), side: THREE.DoubleSide })); b.position.set(x, 6, z); b.lookAt(0, 6, 0); env.add(b); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .03).texture; }
// ciel : maquette (gris clair) → crépuscule
const skyU = { g: { value: 0 }, sunDir: { value: V(-.75, .1, .65).normalize() } };
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float g; uniform vec3 sunDir; varying vec3 vP;
    void main(){ vec3 d=normalize(vP); float h=d.y;
      vec3 dusk=mix(vec3(1.0,.55,.3), vec3(.16,.22,.45), smoothstep(-.02,.22,h)); dusk=mix(dusk, vec3(.03,.06,.16), smoothstep(.2,.8,h));
      dusk+=vec3(1.2,.55,.25)*pow(max(dot(d,sunDir),0.),24.)*.8 + vec3(.5,.25,.12)*pow(max(dot(d,sunDir),0.),3.)*.35;
      vec3 clay=vec3(.925,.92,.905)-h*.04; gl_FragColor=vec4(mix(clay,dusk,g),1.); }` }));
skyDome.renderOrder = -1; scene.add(skyDome); scene.background = null;

// ---------- post-traitement
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * SCALE, H * SCALE, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); if(!(c.r==c.r)||!(c.g==c.g)||!(c.b==c.b)) c=vec4(0.,0.,0.,1.); gl_FragColor=vec4(min(c.rgb,vec3(40.)),1.); }' }));
const bokeh = new BokehPass(scene, camera, { focus: 20, aperture: .0, maxblur: .006 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W * SCALE / 2, H * SCALE / 2), .45, .6, 1.9); composer.addPass(bloom);
const post = new ShaderPass({ uniforms: { tDiffuse: { value: null }, zoom: { value: 0 }, ca: { value: .0009 }, grain: { value: 0 }, seedv: { value: 0 }, vig: { value: .25 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float zoom, ca, grain, seedv, vig; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+seedv)*43758.5453); }
    void main(){ vec3 acc=vec3(0.); vec2 c=vUv-.5;
      for(int i=0;i<8;i++){ float f=(float(i)/7.-.5); vec2 o=c*zoom*f; acc.r+=texture2D(tDiffuse,vUv+o+c*ca).r; acc.g+=texture2D(tDiffuse,vUv+o).g; acc.b+=texture2D(tDiffuse,vUv+o-c*ca).b; }
      acc/=8.; acc*=1.-vig*dot(c,c)*1.6; acc+=(h(vUv*1000.)-.5)*grain; gl_FragColor=vec4(acc,1.); }` }); composer.addPass(post);
composer.addPass(new OutputPass());

// ---------- plans
const DEF = [
  { shot: 'top', dur: 3.6 }, { shot: 'roofOff', dur: 4.2 }, { shot: 'axo', dur: 4.2 }, { shot: 'detail', dur: 3.2 },
  { shot: 'reveal', dur: 4.8 }, { shot: 'arrival', dur: 4.2 }, { shot: 'garage', dur: 3.6 }, { shot: 'hall', dur: 3.2 },
  { shot: 'living', dur: 3.8 }, { shot: 'suite', dur: 3.4 }, { shot: 'pool', dur: 4.0 }, { shot: 'end', dur: 5.0 }];
const TOK = s => typeof s === 'string' ? s.replace(/\{cant\}/g, CANT).replace(/\{L\}/g, L).replace(/\{pool\}/g, POOL.x1 - POOL.x0).replace(/\{name\}/g, NAME).replace(/\{place\}/g, PLACE) : s;
const BEATS = (SPEC.beats || DEF).map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, TOK(v)])));
if (SPEC.timing && SPEC.timing.length === BEATS.length) { BEATS.forEach((b, i) => { b.t0 = SPEC.timing[i]; }); }
else { let t = 0; BEATS.forEach(b => { b.t0 = t; t += b.dur || 3.6; }); }
window.DURATION = SPEC.duration || BEATS[BEATS.length - 1].t0 + (BEATS[BEATS.length - 1].dur || 5);
BEATS.forEach((b, i) => { b.t1 = i < BEATS.length - 1 ? BEATS[i + 1].t0 : window.DURATION + .01; });
const CUTS = BEATS.slice(1).map(b => b.t0);
const REVEAL = BEATS.find(b => b.shot === 'reveal'), endB = BEATS.find(b => b.shot === 'end'), ROOF = BEATS.find(b => b.shot === 'roofOff');
window.META = { reveal: REVEAL ? REVEAL.t0 + .25 * (REVEAL.t1 - REVEAL.t0) : -1, end: endB ? endB.t0 + .3 : -1 };
function sweepAt(t) { if (!REVEAL) return 1e4; if (t < REVEAL.t0) return -1e4; if (t >= REVEAL.t1) return 1e4;
  const k = (t - REVEAL.t0) / (REVEAL.t1 - REVEAL.t0); return k < .18 ? lerp(-260, -40, k / .18) : lerp(-40, 34, eio2((k - .18) / .82)); }

const dummy = new THREE.PerspectiveCamera();
const pose = (p, a, up = V(0, 1, 0)) => { dummy.position.copy(p); dummy.up.copy(up); dummy.lookAt(a); return { p: p.clone(), q: dummy.quaternion.clone() }; };
const VL = (a, b, u) => new THREE.Vector3().lerpVectors(a, b, u);
const TOPC = V(-2, 0, -4);
function topPose(h, rot) { const up = V(Math.sin(rot), 0, -Math.cos(rot)); return pose(V(TOPC.x + Math.sin(rot) * .01, h, TOPC.z + Math.cos(rot) * .01), TOPC, up); }
let revuelto = null;
function camFor(b, k, t) {
  const u = eio(.03 + .94 * k), l = .03 + .94 * k;
  switch (b.shot) {
    case 'top': return { ...topPose(lerp(78, 70, eo(k)), lerp(-.04, .03, l)), f: 36 };
    case 'roofOff': return { ...topPose(lerp(70, 50, eio2(l)), lerp(.03, .1, l)), f: 36 };
    case 'axo': { const a = lerp(-2.35, -1.9, l), r = 92; return { ...pose(V(Math.cos(a) * r, lerp(56, 50, l), Math.sin(a) * -r * .9 + 10), V(0, 2, -3)), f: 22 }; }
    case 'detail': return { ...pose(VL(V(UX0 - 6.5, 1.6, UZ1 + 7), V(UX0 - 4.2, 2.4, UZ1 + 5.2), u), V(UX0 + 2, H1 + .6, UZ1 - 2)), f: 34, focus: 9, ap: .00008 };
    case 'reveal': return { ...pose(VL(V(34, 24, 46), V(26, 15, 38), u), V(-2, 1, -6)), f: 30 };
    case 'arrival': { const cp = revuelto ? revuelto.grp.position : V(CX, 0, -20);
      return { ...pose(VL(V(CX + 6.2, .75, -8.2), V(CX + 5.2, .9, -9.2), u), V(cp.x + .6, .75, cp.z - .6)), f: 30, focus: Math.max(4, Math.abs(cp.z + 10) + 1), ap: .00012 }; }
    case 'garage': return { ...pose(VL(V(GX0 + 1.3, .75, GZ0 + .9), V(GX0 + 1.6, .95, GZ1 - 2.4), u), VL(V(GX1 - 3.4, .6, GZ0 + 3.2), V(GX1 - 3.4, .55, GZ1 - .8), u)), f: 34, focus: 3.2, ap: .00015 };
    case 'hall': return { ...pose(VL(V(XS + 5.2, 1.5, Z0 + 8.6), V(XS + 4.4, 1.7, Z0 + 7.4), u), VL(V(XS + 1.2, 2.6, Z0 + 1.6), V(XS + 1.3, 4.6, Z0 + 2.2), u)), f: 36 };
    case 'living': return { ...pose(VL(V(XS - .6, 1.45, Z0 + 1.0), V(XS - 1.6, 1.5, Z0 + 2.6), u), V(-L / 2 + 2, 1.0, Z0 + DZ + 6)), f: 38, focus: 6, ap: .00006 };
    case 'suite': return { ...pose(VL(V(UX0 + 7.0, YU + 1.6, UZ0 + 2.2), V(UX0 + 6.2, YU + 1.5, UZ0 + 3.4), u), V(UX0 - 6, YU + .6, (UZ0 + UZ1) / 2 + 4)), f: 38 };
    case 'pool': return { ...pose(VL(V(POOL.x1 - 1, .45, POOL.z1 + 1.6), V(POOL.x1 - 5, .55, POOL.z1 + 1.9), u), V(-4, 2.6, Z0 + 3)), f: 30 };
    case 'end': return { ...pose(VL(V(10, 9, 44), V(4, 34, 92), eio2(l)), V(-2, 2, -4)), f: 30 };
  }
  return { ...topPose(60, 0), f: 36 };
}

const capEl = document.getElementById('cap'), flashEl = document.getElementById('flash'), hookEl = document.getElementById('hook'), endEl = document.getElementById('end'), tagEl = document.getElementById('tag');
const HOOK = SPEC.hook || 'Ce projet|n\'existe *pas *encore.', HOOK_END = BEATS[0].t1 - .1;
hookEl.innerHTML = `<small>${SPEC.hookKicker || NAME + ' · ' + PLACE}</small>` + HOOK.split('|').map(l => '<div>' + l.split(' ').map(w => w.startsWith('*') ? `<span class="w hl">${w.slice(1)}</span>` : `<span class="w">${w}</span>`).join(' ') + '</div>').join('') + '<i></i>';
const hookWords = [...hookEl.querySelectorAll('.w')];
tagEl.innerHTML = `${NAME}<br>${PLACE}<br>Maquette · éch. 1:200`;
if (endB) endEl.innerHTML = `<svg viewBox="40 40 176 176">${LOGO_P.map((d, i) => `<path d="${d}" fill="${i % 2 ? '#f2b56b' : '#fff3e2'}"/>`).join('')}</svg>` +
  `<div class="t">${(endB.title || 'On donne vie|à vos *projets *immobiliers.').split('|').map(l => l.split(' ').map(w => w.startsWith('*') ? `<em>${w.slice(1)}</em>` : w).join(' ')).join('<br>')}</div>` +
  `<div class="u"><b>${SPEC.cta || 'zahr.fr'}</b>&nbsp;&nbsp; @zahr.digital</div>`;
let capIdx = -1;
const cBg = new THREE.Color(), cClay = new THREE.Color('#e7e6e1');
function renderAt(t) {
  t = clamp(t, 0, window.DURATION);
  const b = BEATS.find(x => t >= x.t0 && t < x.t1) || BEATS[BEATS.length - 1];
  const k = clamp((t - b.t0) / (b.t1 - b.t0));
  // balayage + visibilité des doubles
  const s = sweepAt(t); setSweep(s);
  const g = s > 9e3 ? 1 : s < -9e3 ? 0 : clamp((s + 40) / 74);
  for (const o of TW) { const cv = s < o.z + o.ext, rv = s > o.z - o.ext; if (o.c) o.c.visible = cv; if (o.e) o.e.visible = cv; if (o.r) o.r.visible = rv; }
  LABELS.visible = g < 1; mirror.visible = s > POOL.z1 + 1; poolClay.visible = s < POOL.z1 + 1;
  skyU.g.value = ss(0, .85, g);
  const dusk = ss(.05, .9, g);
  sea.material.color.copy(cClay).lerp(new THREE.Color('#12233a'), dusk); cliff.material.color.copy(cClay).lerp(new THREE.Color('#3f372e'), dusk); hillMat.color.copy(cClay).lerp(new THREE.Color('#2a2c38'), dusk);
  hemi.color.set('#ffffff').lerp(new THREE.Color('#7f8fbf'), dusk); hemi.groundColor.set('#cfcac0').lerp(new THREE.Color('#2a2018'), dusk); hemi.intensity = lerp(1.0, .55, dusk);
  // soleil : étude d'ombres pendant l'orbite, puis soleil couchant
  let az = -.9, el = .95; if (b.shot === 'axo') { az = lerp(-1.6, -.2, k); el = .75; }
  if (dusk > 0) { az = lerp(az, -2.3, dusk); el = lerp(el, .1, dusk); }
  sun.position.set(Math.cos(az) * Math.cos(el) * 120, Math.sin(el) * 120, -Math.sin(az) * Math.cos(el) * 120); sun.target.position.set(0, 0, 0);
  sun.color.set('#ffffff').lerp(new THREE.Color('#ff9a55'), dusk); sun.intensity = lerp(1.75, 1.2, dusk);
  renderer.toneMappingExposure = lerp(1.0, 1.15, dusk) * (b.shot === 'end' ? 1.25 : 1);
  for (const l of LIGHTS) l.intensity = .55 * l.userData.base * ss(l.userData.z - 1, l.userData.z + 4, s) * (1 + .02 * Math.sin(t * 7 + l.userData.z));
  // construction de la maquette pendant l'accroche, toits qui s'envolent ensuite
  const rise = BEATS[0].shot === 'top' ? back(clamp((t - .15) / 1.5)) : 1; GF.scale.y = Math.max(.03, rise); SITE.scale.y = Math.max(.03, back(clamp((t - .05) / 1.2)));
  LABELS.scale.y = 1 / GF.scale.y;
  let upY = (1 - back(clamp((t - 1.2) / 1.3))) * 14, upZ = 0;
  if (ROOF && b === ROOF) { upY = 12 * eio(ss(0, .45, k)); upZ = -90 * eio2(ss(.3, .95, k)); }
  UP.position.set(0, upY, upZ); UP.visible = !(ROOF && b === ROOF && k > .97);
  // voiture qui arrive
  if (revuelto) { const ab = BEATS.find(x => x.shot === 'arrival'); let z = -14.5;
    if (ab) { const ka = clamp((t - ab.t0) / (ab.t1 - ab.t0)); if (t < ab.t0) z = -60; else if (t < ab.t1) z = lerp(-48, -14.5, eo(ka * 1.05)); }
    revuelto.grp.position.z = z; revuelto.heads.forEach(m => { if (m.emissive) { m.emissive.set('#ffffff'); m.emissiveIntensity = 3 * dusk; } });
    headSpot.position.set(CX, 1.0, z + 2.3); headSpot.target.position.set(CX, 0, z + 14); headSpot.intensity = 60 * dusk * (z > -55 ? 1 : 0); }
  // caméra
  const c = camFor(b, k, t); camera.position.copy(c.p); camera.quaternion.copy(c.q); camera.fov = c.f; camera.updateProjectionMatrix();
  bokeh.uniforms.focus.value = c.focus || 30; bokeh.uniforms.aperture.value = c.ap || 0; bokeh.enabled = !!c.ap;
  // coupes
  let cut = 9; for (const x of CUTS) cut = Math.min(cut, Math.abs(t - x));
  const tr = 1 - clamp(cut / .22);
  flashEl.style.opacity = (Math.pow(1 - clamp(cut / .1), 1.8) * (g > .5 ? .35 : .5)).toFixed(3);
  post.uniforms.zoom.value = tr * .14; post.uniforms.grain.value = .012 * dusk; post.uniforms.seedv.value = t * 7.3; post.uniforms.vig.value = lerp(.12, .32, dusk);
  bloom.strength = .38 + tr * .3 + .12 * dusk;
  // textes
  const ci = BEATS.indexOf(b);
  if (ci !== capIdx) { capIdx = ci; capEl.innerHTML = b.title && b.shot !== 'end' && b.shot !== 'top' ? `<b>${b.kicker || ''}</b><span>${b.title.split('|').join('<br>')}</span>${b.sub ? `<i>${b.sub}</i>` : ''}` : ''; }
  if (capEl.innerHTML) { const st = b.shot === 'reveal' ? b.t0 + .45 * (b.t1 - b.t0) : b.t0 + .35, a = ss(st, st + .35, t) * (1 - ss(b.t1 - .3, b.t1 - .05, t));
    capEl.classList.toggle('dark', g < .5); capEl.style.opacity = a.toFixed(3); capEl.style.transform = `translateY(${((1 - eo((t - st) / .5)) * 34).toFixed(1)}px)`; }
  else capEl.style.opacity = 0;
  tagEl.style.opacity = (g < .5 && b.shot !== 'top' ? 1 - ss(.0, .3, g) : 0) * ss(BEATS[0].t1 - .2, BEATS[0].t1 + .3, t);
  { const out = ss(HOOK_END - .35, HOOK_END, t); hookEl.style.opacity = (1 - out).toFixed(3);
    hookEl.style.transform = `translate(-50%,-50%) scale(${(1 + out * .25 + t * .012).toFixed(4)})`; hookEl.style.filter = `blur(${(out * 12).toFixed(1)}px)`;
    hookWords.forEach((w, i) => { const a = i < 2 ? 1 : eo((t - .1 - (i - 2) * .1) / .16); w.style.opacity = a.toFixed(3); w.style.transform = `scale(${(1.3 - .3 * back(a)).toFixed(3)})`; });
    hookEl.querySelector('i').style.transform = `scaleX(${eo((t - .2) / .6).toFixed(3)})`; }
  if (endB) { const a = t >= endB.t0 ? ss(endB.t0 + .5, endB.t0 + 1.1, t) : 0; endEl.style.opacity = a.toFixed(3); endEl.style.transform = `translate(-50%,-50%) scale(${(1.05 - .05 * eo((t - endB.t0 - .5) / .9)).toFixed(4)})`;
    const u = endEl.querySelector('.u'); if (u) u.style.opacity = ss(endB.t0 + 1.3, endB.t0 + 1.8, t).toFixed(3);
    document.getElementById('vig').style.background = `radial-gradient(ellipse at 50% 50%,rgba(0,0,0,${(.3 * a).toFixed(3)}) 30%,rgba(0,0,0,${(.45 + .3 * a).toFixed(3)}) 100%)`; }
  composer.render();
}
window.renderAt = renderAt; window.DBG = { scene, TW, LIGHTS, sun, hemi, BEATS, carObjs };
window.cues = () => { const c = [{ t: 0, s: 'braam', g: .2 }, { t: .3, s: 'pop', g: .25 }];
  if (ROOF) c.push({ t: ROOF.t0 + .1, s: 'riser', g: .2 });
  BEATS.forEach((b, i) => { if (i > 0) c.push({ t: Math.max(0, b.t0 - .14), s: 'whoosh', g: .28 }); });
  const ab = BEATS.find(x => x.shot === 'arrival'); if (ab) c.push({ t: ab.t0 + .2, s: 'riser', g: .22 });
  if (endB) c.push({ t: endB.t0 + 1.4, s: 'success', g: .22 });
  return c; };
(async () => {
  const want = { revuelto: SPEC.cars?.revuelto ?? null, porsche911: SPEC.cars?.porsche911 ?? '#d9d3c5', m4: SPEC.cars?.m4 ?? '#1d2b45', serie1: SPEC.cars?.serie1 ?? '#e8e8e4' };
  for (const [n, col] of Object.entries(want)) carObjs[n] = await loadCar(n, col);
  if (carObjs.porsche911) placeCar(carObjs.porsche911, GX1 - 4.2, GZ0 + 2.7, -Math.PI / 2);
  if (carObjs.m4) placeCar(carObjs.m4, GX1 - 4.2, GZ1 - 2.6, -Math.PI / 2);
  if (carObjs.serie1) placeCar(carObjs.serie1, CX - 4.2, -17.5, Math.PI * .92);
  if (carObjs.revuelto) revuelto = placeCar(carObjs.revuelto, CX, -60, 0);
  renderAt(0); window.ready = true;
})();
