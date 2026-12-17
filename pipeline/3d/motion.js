// Moteur « motion » ZAHR (16:9) : plusieurs modèles de motion design 3D, jamais le même rendu deux fois.
// SPEC.format : 'typo' (typographie 3D géante, caméra qui traverse les mots), 'glass' (interfaces en verre dans l'espace
// autour d'un noyau lumineux), 'iso' (diorama isométrique d'un commerce, interfaces qui en sortent).
// SPEC.style : { palette, seed, variant, finish } — tiré au hasard par la production de nuit et journalisé (videos/formats-log.json).
// Contrat identique à scene.js : window.SPEC → renderAt(t), DURATION, cues(), META, ready.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080, SCALE = +Q.get('s') || 1;
const SPEC = window.SPEC || {};
const FORMAT = SPEC.format || 'typo', STY = SPEC.style || {};
const LOGO_P = ["M128 120L103.72 82.85A29 29 0 1 1 152.28 82.85Z", "M136 128L173.15 103.72A29 29 0 1 1 173.15 152.28Z",
  "M128 136L152.28 173.15A29 29 0 1 1 103.72 173.15Z", "M120 128L82.85 152.28A29 29 0 1 1 82.85 103.72Z"];
let seed = (STY.seed || 7) * 7919 % 2147483647 || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const ei = t => Math.pow(clamp(t), 3);
const back = t => { t = clamp(t); const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- palettes (sombres et claires)
const PALS = {
  nuit:     { dark: 1, bg: ['#03050b', '#0d1b2e'], acc: '#4fd8ff', acc2: '#8FB39D', txt: '#F3F4EF', mat: '#e8ecf0', ui: 'dark' },
  ambre:    { dark: 1, bg: ['#0b0603', '#2c1607'], acc: '#ffae42', acc2: '#ff5e3a', txt: '#fff3e3', mat: '#f3e3cf', ui: 'dark' },
  magenta:  { dark: 1, bg: ['#06030c', '#22092f'], acc: '#ff4fd8', acc2: '#7a5cff', txt: '#f8f0ff', mat: '#eee4ff', ui: 'dark' },
  citron:   { dark: 1, bg: ['#040704', '#10220f'], acc: '#c8ff3d', acc2: '#3dffb0', txt: '#f1ffe6', mat: '#e6f0dc', ui: 'dark' },
  emeraude: { dark: 1, bg: ['#020806', '#0a2a1f'], acc: '#3dffa8', acc2: '#ffd166', txt: '#eefff6', mat: '#d9efe4', ui: 'dark' },
  sauge:    { dark: 0, bg: ['#f2f3ee', '#c9d5c6'], acc: '#2f6b4f', acc2: '#e07a3f', txt: '#10201a', mat: '#4E6B5B', ui: 'light' },
  sable:    { dark: 0, bg: ['#f7efe5', '#e2c9ad'], acc: '#c8553d', acc2: '#2b4a6f', txt: '#2a1a12', mat: '#c8553d', ui: 'light' },
  ocean:    { dark: 0, bg: ['#eef5fb', '#b7cfe4'], acc: '#1b5cff', acc2: '#ff8a3d', txt: '#0b1633', mat: '#1b5cff', ui: 'light' },
  lilas:    { dark: 0, bg: ['#f5f1fb', '#d3c6ea'], acc: '#6a3df0', acc2: '#ff6b9a', txt: '#1b1033', mat: '#6a3df0', ui: 'light' },
};
const PAL = PALS[STY.palette] || PALS[pick(Object.keys(PALS))];
const C = k => new THREE.Color(PAL[k]);
{ const st = document.getElementById('stage').style; st.setProperty('--acc', PAL.acc); st.setProperty('--txt', PAL.txt);
  st.setProperty('--sh', PAL.dark ? 'rgba(0,0,0,.8)' : 'rgba(255,255,255,.55)'); st.setProperty('--ctat', PAL.dark ? '#0b0f0d' : '#ffffff');
  if (!PAL.dark) document.getElementById('vig').style.background = 'radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 60%,rgba(0,0,0,.18) 100%)'; }

// ---------- renderer / scène
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W * SCALE, H * SCALE, false);
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = PAL.dark ? 1.0 : 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = PAL.dark ? .55 : .9;
let camera = new THREE.PerspectiveCamera(35, W / H, .05, 400);

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawLogo(g, cx, cy, size, c0, c1) {
  g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 188, size / 188); g.translate(-34, -34);
  LOGO_P.forEach((d, i) => { g.fillStyle = i ? c1 : c0; g.fill(new Path2D(d)); }); g.restore();
}
const FONT = '"Inter Display", Inter, sans-serif';
function fit(g, txt, maxW) { let s = String(txt); while (g.measureText(s).width > maxW && s.length > 3) s = s.slice(0, -2) + '…'; return s; }

// fond : dégradé + halos flous (sphère)
function bgTex() {
  const [c, g] = mkCanvas(2048, 1024);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, PAL.bg[1]); gr.addColorStop(.55, PAL.bg[0]); gr.addColorStop(1, PAL.bg[0]);
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 7; i++) { const x = rnd() * 2048, y = 250 + rnd() * 400, r = 160 + rnd() * 320, col = new THREE.Color(rnd() < .5 ? PAL.acc : PAL.acc2);
    const rg = g.createRadialGradient(x, y, 0, x, y, r), s = `${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0}`;
    rg.addColorStop(0, `rgba(${s},${PAL.dark ? .22 : .16})`); rg.addColorStop(1, `rgba(${s},0)`); g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  return tex(c);
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), new THREE.MeshBasicMaterial({ map: bgTex(), side: THREE.BackSide, depthWrite: false, fog: false }));
scene.add(sky);
scene.fog = new THREE.Fog(PAL.bg[0], 30, 120);

// ---------- textures d'interface (panneaux et pastilles), sombres ou claires selon la palette
const UI = PAL.ui === 'dark'
  ? { bg: 'rgba(12,16,22,.86)', line: 'rgba(255,255,255,.12)', txt: '#F3F4EF', sub: '#9fb0b8', row: 'rgba(255,255,255,.05)' }
  : { bg: 'rgba(255,255,255,.93)', line: 'rgba(0,0,0,.08)', txt: '#121a16', sub: '#66736c', row: 'rgba(0,0,0,.035)' };
function drawPanel(g, w, h, p, tt, glass = false) {
  g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'left';
  g.save(); rr(g, 6, 6, w - 12, h - 12, 54); g.fillStyle = glass ? (PAL.dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.55)') : UI.bg; g.fill();
  g.lineWidth = glass || !PAL.dark ? 6 : 4; g.strokeStyle = glass || !PAL.dark ? PAL.acc : UI.line; g.stroke(); g.clip();
  const ink = glass && PAL.dark ? '#ffffff' : UI.txt, sub = glass && PAL.dark ? 'rgba(255,255,255,.7)' : UI.sub;
  drawLogo(g, 92, 92, 70, PAL.acc, ink); g.fillStyle = ink; g.font = `700 44px ${FONT}`; g.fillText(p.app || 'ZAHR', 146, 94);
  g.fillStyle = sub; g.font = `500 30px Inter`; g.textAlign = 'right'; g.fillText(p.time || '09:41', w - 60, 94); g.textAlign = 'left';
  let y = 200;
  if (p.title) { g.fillStyle = ink; g.font = `800 66px ${FONT}`; g.fillText(fit(g, p.title, w - 120), 60, y); y += 70; }
  if (p.sub) { g.fillStyle = sub; g.font = `500 34px Inter`; g.fillText(fit(g, p.sub, w - 120), 60, y); y += 50; }
  y += 20;
  if (p.kpis) { const n = p.kpis.length, kw = (w - 120 - (n - 1) * 24) / n;
    p.kpis.forEach((k, i) => { const x = 60 + i * (kw + 24), a = ss(.15 + i * .12, .6 + i * .12, tt); g.globalAlpha = a;
      g.fillStyle = UI.row; rr(g, x, y, kw, 170, 30); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 2; g.stroke();
      g.fillStyle = sub; g.font = `500 28px Inter`; g.fillText(fit(g, k[0], kw - 50), x + 28, y + 50);
      g.fillStyle = i === 0 ? PAL.acc : ink; g.font = `800 60px ${FONT}`; g.fillText(fit(g, k[1], kw - 50), x + 28, y + 115); });
    g.globalAlpha = 1; y += 200; }
  const rows = p.rows || [], rh = Math.min(120, (h - y - 70) / Math.max(1, rows.length)), hi = rows.length ? Math.min(rows.length - 1, Math.floor(ss(.3, .95, tt / 3) * rows.length)) : -1;
  rows.forEach((r, i) => { const a = ss(.3 + i * .2, .7 + i * .2, tt), yy = y + i * rh, on = i === hi && tt > .9;
    g.globalAlpha = a; g.fillStyle = on ? (PAL.dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.06)') : UI.row; rr(g, 60, yy, w - 120, rh - 18, 26); g.fill();
    if (on) { g.strokeStyle = PAL.acc; g.lineWidth = 4; g.stroke(); }
    g.fillStyle = on ? PAL.acc : PAL.acc2; g.beginPath(); g.arc(104, yy + (rh - 18) / 2, 11, 0, 7); g.fill();
    g.fillStyle = ink; g.font = `600 36px Inter`; g.fillText(fit(g, r[0], w * .45), 136, yy + (rh - 18) / 2 - (r[1] ? 16 : 0));
    if (r[1]) { g.fillStyle = sub; g.font = `500 26px Inter`; g.fillText(fit(g, r[1], w * .45), 136, yy + (rh - 18) / 2 + 22); }
    if (r[2]) { g.textAlign = 'right'; g.fillStyle = on ? PAL.acc : ink; g.font = `700 34px Inter`; g.fillText(r[2], w - 96, yy + (rh - 18) / 2); g.textAlign = 'left'; } });
  g.globalAlpha = 1;
  if (p.example) { g.fillStyle = sub; g.font = `500 22px Inter`; g.textAlign = 'center'; g.fillText('données d’exemple', w / 2, h - 34); g.textAlign = 'left'; }
  g.restore();
}
function chipTex(c) {
  const [cv, g] = mkCanvas(900, 230); g.textBaseline = 'middle';
  rr(g, 10, 10, 880, 210, 105); g.fillStyle = UI.bg.replace('.86', '.95').replace('.93', '.98'); g.fill(); g.lineWidth = 5; g.strokeStyle = PAL.acc; g.stroke();
  g.fillStyle = PAL.acc; g.beginPath(); g.arc(115, 115, 62, 0, 7); g.fill(); drawLogo(g, 115, 115, 70, PAL.dark ? '#0b0f0d' : '#ffffff', PAL.dark ? '#0b0f0d' : '#ffffff');
  g.fillStyle = UI.txt; g.font = `800 52px ${FONT}`; g.fillText(fit(g, c.title || c[0] || '', 660), 205, c.sub || c[1] ? 88 : 115);
  if (c.sub || c[1]) { g.fillStyle = UI.sub; g.font = `500 34px Inter`; g.fillText(fit(g, c.sub || c[1], 660), 205, 150); }
  return tex(cv);
}
function chipMesh(c, w = 1.6) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 230 / 900), new THREE.MeshBasicMaterial({ map: chipTex(c), transparent: true, toneMapped: false, depthWrite: false }));
  m.renderOrder = 5; return m; }
function panelMesh(w, glass) { const pw = 1280, ph = Math.round(pw * 0.66); const [c, g] = mkCanvas(pw, ph); const t = tex(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * ph / pw), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  m.renderOrder = 4; m.userData = { g, t, pw, ph, glass, last: -1 }; return m; }
function updPanel(m, p, tt) { const u = m.userData, q = Math.round(tt * 30); if (!p || q === u.last) return; u.last = q; drawPanel(u.g, u.pw, u.ph, p, tt, u.glass); u.t.needsUpdate = true; }

// ---------- texte 3D (lettre par lettre)
let FONT3D = null;
const LETTER_MAT = (() => {
  const fin = STY.finish || (['chrome', 'gloss', 'satin'].includes(STY.variant) ? STY.variant : pick(['chrome', 'gloss', 'satin']));
  if (fin === 'chrome') return new THREE.MeshPhysicalMaterial({ color: PAL.dark ? '#e9edf2' : '#2b2f36', metalness: 1, roughness: .22, clearcoat: .6, envMapIntensity: .6 });
  if (fin === 'gloss') return new THREE.MeshPhysicalMaterial({ color: PAL.dark ? C('mat').multiplyScalar(.75) : C('mat'), metalness: .0, roughness: .25, clearcoat: 1, clearcoatRoughness: .05 });
  return new THREE.MeshPhysicalMaterial({ color: C('mat'), metalness: .3, roughness: .5, sheen: .5 });
})();
const HL_MAT = new THREE.MeshPhysicalMaterial({ color: C('acc'), emissive: C('acc'), emissiveIntensity: PAL.dark ? .12 : .1, metalness: .2, roughness: .3, clearcoat: 1 });
const geoCache = {};
function letterGeo(ch, size) {
  const k = ch + size; if (geoCache[k]) return geoCache[k];
  const g = new TextGeometry(ch, { font: FONT3D, size, depth: size * .32, curveSegments: 5, bevelEnabled: true, bevelThickness: size * .03, bevelSize: size * .02, bevelSegments: 2 });
  g.computeBoundingBox(); return geoCache[k] = g;
}
// "Vos *clients|oublient" → lignes de lettres ; renvoie { group, letters:[{mesh,base}], width, height }
function text3D(str, size = 1, align = 'center') {
  const grp = new THREE.Group(), letters = [], lines = String(str).toUpperCase().split('|'), res = FONT3D.data.resolution, lh = size * 1.08;
  let wmax = 0;
  lines.forEach((line, li) => {
    const words = line.split(' '); let x = 0; const row = [];
    words.forEach((wd, wi) => { const hl = wd.startsWith('*'); const s = hl ? wd.slice(1) : wd;
      for (const ch of s) { const gl = FONT3D.data.glyphs[ch] || FONT3D.data.glyphs['?']; const adv = (gl ? gl.ha : 600) / res * size;
        if (ch !== ' ') { const m = new THREE.Mesh(letterGeo(ch, size), hl ? HL_MAT : LETTER_MAT); m.castShadow = true; m.receiveShadow = true;
          const piv = new THREE.Group(); piv.add(m); m.position.set(-adv / 2, 0, -size * .16); piv.userData.adv = adv; row.push({ piv, x: x + adv / 2 }); }
        x += adv * 1.0 - size * .02; }
      if (wi < words.length - 1) x += size * .28; });
    wmax = Math.max(wmax, x);
    row.forEach(r => { r.lineW = x; r.li = li; });
    row.forEach(r => { const ox = align === 'left' ? 0 : -x / 2; r.piv.position.set(ox + r.x, (lines.length - 1 - li) * lh - (lines.length - 1) * lh / 2, 0);
      grp.add(r.piv); letters.push({ mesh: r.piv, base: r.piv.position.clone(), li }); });
  });
  return { group: grp, letters, width: wmax, height: lines.length * lh };
}
// animations d'entrée des lettres
const INTROS = ['drop', 'flip', 'depth', 'scatter', 'rise'];
function animLetters(T, mode, k, salt = 0) {
  const n = T.letters.length;
  T.letters.forEach((L, i) => { const d = (i / Math.max(1, n - 1)) * .45, a = clamp((k - d) / .4), b = back(a), e = eo(a), m = L.mesh; m.visible = a > 0;
    m.position.copy(L.base); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
    const h = Math.sin(i * 12.9898 + salt) * 43758.5453, r = h - Math.floor(h);
    if (mode === 'drop') m.position.y += (1 - b) * 3.2;
    else if (mode === 'flip') { m.rotation.x = (1 - b) * -Math.PI / 2; m.position.y += (1 - e) * .4; }
    else if (mode === 'depth') { m.position.z += (1 - e) * 9; m.rotation.y = (1 - e) * .8; }
    else if (mode === 'scatter') { m.position.x += (1 - e) * (r - .5) * 10; m.position.y += (1 - e) * (r * 6 - 2); m.position.z += (1 - e) * (r * 6 - 3); m.rotation.set((1 - e) * r * 6, (1 - e) * (1 - r) * 6, 0); }
    else { m.scale.set(1, Math.max(.001, b), 1); m.position.y -= (1 - e) * .2; }
  });
}

// ---------- logo ZAHR en 3D (fin)
function logo3D(size = 2) {
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${LOGO_P.map(d => `<path d="${d}"/>`).join('')}</svg>`);
  const grp = new THREE.Group(), s = size / 188;
  data.paths.forEach((p, i) => { const shapes = SVGLoader.createShapes(p);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: 14, bevelEnabled: true, bevelThickness: 3, bevelSize: 2, bevelSegments: 3, curveSegments: 18 });
    geo.translate(-128, -128, -7); const m = new THREE.Mesh(geo, i ? LETTER_MAT : HL_MAT); m.scale.set(s, -s, s); m.castShadow = true;
    const piv = new THREE.Group(); piv.add(m); grp.add(piv); });
  return grp;
}

// ---------- particules (poussière lumineuse)
function dust(n, R, col, size) {
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x = (rnd() - .5) * R; if (Math.abs(x) < 8) x = Math.sign(x || 1) * (8 + rnd() * 6); pos[i * 3] = x; pos[i * 3 + 1] = (rnd() - .2) * R * .5; pos[i * 3 + 2] = (rnd() - .5) * R; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const [c, cx] = mkCanvas(64, 64); const rg = cx.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = rg; cx.fillRect(0, 0, 64, 64);
  return new THREE.Points(g, new THREE.PointsMaterial({ map: tex(c), color: col, size, transparent: true, opacity: PAL.dark ? .8 : .5, depthWrite: false, blending: PAL.dark ? THREE.AdditiveBlending : THREE.NormalBlending }));
}

// ---------- temps / plans
window.DURATION = clamp(SPEC.duration || 30, 8, 60);
const END_LEN = 3.4, T1 = SPEC.endAt || window.DURATION - END_LEN;
const BEATS = (SPEC.beats || [{ word: 'ZAHR' }]).map(b => ({ ...b }));
if (SPEC.timing && SPEC.timing.length === BEATS.length) BEATS.forEach((b, i) => { b.t0 = i ? SPEC.timing[i] : 0; b.t1 = i < BEATS.length - 1 ? SPEC.timing[i + 1] : T1; });
else { let t = 0; const tot = BEATS.reduce((a, b) => a + (b.dur || 3.5), 0); BEATS.forEach(b => { b.t0 = t; t += T1 * (b.dur || 3.5) / tot; b.t1 = t; }); }
BEATS.forEach((b, i) => { b.i = i; b.intro = b.anim || INTROS[(i + (STY.seed || 0)) % INTROS.length]; });
const CUTS = BEATS.slice(1).map(b => b.t0).concat([T1]);
const HOOK = SPEC.hook || '', HOOK_END = HOOK ? Math.min(2.3, BEATS[0].t1 - .05) : 0;

// ---------- lumières communes
const hemi = new THREE.HemisphereLight(PAL.dark ? '#c9d6ff' : '#ffffff', PAL.dark ? '#120a06' : '#b9a998', PAL.dark ? .35 : .9); scene.add(hemi);
const key = new THREE.DirectionalLight(PAL.dark ? '#ffe2c4' : '#fff4e6', PAL.dark ? 2.2 : 2.6); key.position.set(6, 12, 8); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -14; key.shadow.camera.right = 14; key.shadow.camera.top = 14; key.shadow.camera.bottom = -14; key.shadow.camera.far = 60; key.shadow.bias = -.0005; key.shadow.radius = 4;
scene.add(key, key.target);
const accLight = new THREE.PointLight(C('acc'), PAL.dark ? 7 : 3, 20, 2); scene.add(accLight);

// ---------- fin commune : logo 3D + ZAHR + adresse
const endGrp = new THREE.Group(); scene.add(endGrp); endGrp.visible = false;
let END = null;
function buildEnd() {
  const lg = logo3D(2.6); lg.position.y = 1.2; endGrp.add(lg);
  const word = text3D('ZAHR', .95); word.group.position.y = -1.0; endGrp.add(word.group);
  END = { lg, word };
}
const endEl = document.getElementById('end');
function animEnd(k, base) {
  endGrp.visible = true; endGrp.position.copy(base);
  END.lg.children.forEach((p, i) => { const a = back(clamp((k - i * .06) / .35)); p.rotation.set(0, (1 - a) * Math.PI * 1.5, 0); p.scale.setScalar(Math.max(.001, a)); });
  END.lg.rotation.y = Math.sin(k * 2) * .15; animLetters(END.word, 'flip', clamp((k - .25) / .7), 3);
  endEl.style.opacity = ss(.45, .65, k).toFixed(3); endEl.style.transform = `translate(-50%,${(-50 + (1 - eo((k - .45) / .3)) * 30).toFixed(1)}%)`;
  return { p: base.clone().add(V(Math.sin(k * .8) * 1.2, .8, lerp(11.5, 10.2, eio(k)))), a: base.clone().add(V(0, .05, 0)) };
}

// =====================================================================================
// FORMAT 1 : typographie 3D (chaque plan = un mot géant posé sur un sol miroir, la caméra file d'un mot à l'autre)
// =====================================================================================
const F = {};
F.typo = (() => {
  const SP = 26, groups = [];
  const MOVES = ['push', 'orbit', 'low', 'crane', 'dutch'];
  return {
    build() {
      const floor = new Reflector(new THREE.PlaneGeometry(400, 400), { textureWidth: W * SCALE * .5, textureHeight: H * SCALE * .5, color: PAL.dark ? 0x777777 : 0xbbbbbb });
      floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; scene.add(floor);
      const dim = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: PAL.bg[0], transparent: true, opacity: PAL.dark ? .72 : .6, roughness: 1 }));
      dim.rotation.x = -Math.PI / 2; dim.position.y = -1.595; dim.receiveShadow = true; scene.add(dim);
      const d = dust(500, 60, C('acc'), .09); d.position.z = -SP * BEATS.length / 2; scene.add(d);
      BEATS.forEach((b, i) => { const g = new THREE.Group(); g.position.set((i % 2 ? 1 : -1) * 2.5 * (i ? 1 : 0), 0, -i * SP); scene.add(g);
        const T = text3D(b.word || b.cap || 'ZAHR', b.panel || b.steps ? .95 : 1.25); g.add(T.group);
        T.group.position.y = b.panel || b.steps ? -.35 : 0;
        if (T.width > 9) T.group.scale.setScalar(9 / T.width);
        const G = { g, T, chips: [], move: b.move || MOVES[(i + (STY.seed || 0)) % MOVES.length] };
        if (b.panel) { const p = panelMesh(5.2, false); p.position.set(0, 2.55, -2.2); p.rotation.x = -.05; g.add(p); G.panel = p; }
        (b.cards || []).forEach((c, j) => { const m = chipMesh(c, 2.4); m.position.set((j % 2 ? 1 : -1) * Math.min(T.width * .32, 3), j % 2 ? -1.25 : 1.75, .9); g.add(m); G.chips.push(m); });
        if (b.steps) { const n = b.steps.length; b.steps.forEach((s, j) => { const m = chipMesh(s, 2.1); m.position.set((j - (n - 1) / 2) * 2.3, -1.25, 1.2); g.add(m); G.chips.push(m); }); }
        groups.push(G); });
      buildEnd();
    },
    show(b) { groups.forEach((G, i) => G.g.visible = Math.abs(i - b.i) <= 1); },
    anim(b, k, tt) { const G = groups[b.i]; animLetters(G.T, b.intro, (tt - (b.i ? 0 : HOOK_END - .2)) / 1.6, b.i);
      if (G.panel) { G.panel.material.opacity = ss(.25, .5, k); updPanel(G.panel, b.panel, tt - .3); G.panel.position.y = 2.55 + (1 - eo((k - .2) / .3)) * -.6; }
      G.chips.forEach((m, j) => { const a = back(clamp((k - .3 - j * .1) / .25)); m.scale.setScalar(Math.max(.001, a)); m.visible = a > .01; m.lookAt(camera.position); });
      // le mot précédent reste visible pendant la transition
      if (b.i > 0) animLetters(groups[b.i - 1].T, 'drop', 1);
      const N = groups[b.i + 1]; if (N) { N.T.letters.forEach(L => L.mesh.visible = false); N.chips.forEach(m => m.visible = false); if (N.panel) N.panel.material.opacity = 0; }
      accLight.position.copy(G.g.position).add(V(0, 2, 3)); },
    cam(b, u) { const G = groups[b.i], o = G.g.position, w = Math.min(9, G.T.width), D = 6 + w * .55;
      switch (G.move) {
        case 'push': return { p: o.clone().add(V(lerp(-.6, .4, u), lerp(.6, .2, u), lerp(D + 3, D, u))), a: o.clone().add(V(0, .3, 0)), f: 35 };
        case 'orbit': { const an = lerp(-.55, .35, u); return { p: o.clone().add(V(Math.sin(an) * D, lerp(1.4, .5, u), Math.cos(an) * D)), a: o.clone().add(V(0, .2, 0)), f: 35 }; }
        case 'low': return { p: o.clone().add(V(lerp(2, -1, u), -1.2, lerp(D + 1, D - .5, u))), a: o.clone().add(V(0, .6, 0)), f: 32 };
        case 'crane': return { p: o.clone().add(V(.3, lerp(5.5, 1.2, u), lerp(D - 1, D + .6, u))), a: o.clone().add(V(0, 0, 0)), f: 34 };
        default: return { p: o.clone().add(V(lerp(1.5, -.5, u), .7, lerp(D + 1.5, D, u))), a: o.clone(), f: 36, roll: lerp(.12, .05, u) };
      } },
    endBase() { return V(0, 0, -BEATS.length * SP); },
  };
})();

// =====================================================================================
// FORMAT 2 : interfaces en verre en orbite autour d'un noyau lumineux
// =====================================================================================
F.glass = (() => {
  const cards = [], core = new THREE.Group(); scene.add(core);
  const R = 6.5;
  return {
    build() {
      const lg = logo3D(3.0); core.add(lg); core.userData.lg = lg;
      scene.add(dust(900, 70, C('acc'), .12));
      const n = BEATS.length;
      BEATS.forEach((b, i) => { const an = i / n * Math.PI * 2 + .3, y = Math.sin(i * 1.7) * 1.3;
        const g = new THREE.Group(); g.position.set(Math.sin(an) * R, y, Math.cos(an) * R); g.lookAt(0, y, 0); g.rotateY(Math.PI); scene.add(g);
        const slab = new THREE.Mesh(new RoundedBoxGeometry(4.6, 3.04, .08, 4, .25), new THREE.MeshPhysicalMaterial({ color: PAL.dark ? '#cfe3ff' : '#ffffff', transparent: true, opacity: PAL.dark ? .07 : .3, roughness: .12, metalness: 0, clearcoat: 1, envMapIntensity: 1.5 }));
        slab.castShadow = false; g.add(slab);
        const edge = new THREE.Mesh(new RoundedBoxGeometry(4.68, 3.12, .02, 4, .27), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.acc).multiplyScalar(PAL.dark ? 1.6 : 1), transparent: true, opacity: .35, toneMapped: false }));
        edge.visible = false;
        const p = panelMesh(4.5, true); p.position.z = .06; g.add(p);
        const word = text3D(b.word || '', .42, 'center'); word.group.position.set(0, 2.05, .2); if (word.width > 4.4) word.group.scale.setScalar(4.4 / word.width); g.add(word.group);
        const chips = []; (b.cards || []).concat(b.steps || []).forEach((c, j, a) => { const m = chipMesh(c, 1.7); const n2 = a.length;
          m.position.set(b.steps ? (j - (n2 - 1) / 2) * 1.85 : (j % 2 ? 2.6 : -2.6), b.steps ? -2.05 : .6 - j * .8, .9); g.add(m); chips.push(m); });
        cards.push({ g, p, word, chips, edge });
      });
      buildEnd();
    },
    show(b) { core.visible = true; },
    anim(b, k, tt, t) { core.rotation.y = t * .35;
      core.userData.lg.children.forEach((p, j) => { p.position.z = Math.sin(t * 1.3 + j * 1.6) * .12; p.rotation.z = Math.sin(t * .7 + j) * .05; });
      cards.forEach((c, i) => { const on = i === b.i, fl = Math.sin(t * .9 + i) * .08; c.g.position.y += 0; c.g.children[0].position.y = fl; c.p.position.y = fl;
        c.edge.material.opacity = on ? .25 + .3 * ss(0, .3, k) : .12;
        if (on) { updPanel(c.p, b.panel || { title: b.word ? b.word.replace(/[*|]/g, ' ') : '', sub: b.cap ? b.cap.replace(/\|/g, ' ') : '' }, tt - .2); animLetters(c.word, b.intro === 'depth' ? 'flip' : b.intro, (tt - (b.i ? 0 : HOOK_END - .2)) / 1.4, i); }
        else c.word.letters.forEach(L => L.mesh.visible = false);
        c.chips.forEach((m, j) => { const a = on ? back(clamp((k - .3 - j * .1) / .25)) : (i < b.i ? 1 : 0); m.scale.setScalar(Math.max(.001, a)); m.visible = a > .01; m.position.z = .9 + (on ? (1 - eo(k * 2)) * .6 : 0); }); });
      accLight.position.set(0, 0, 0); },
    cam(b, u) { const c = cards[b.i].g; c.updateMatrixWorld(true);
      const P = v => v.applyMatrix4(c.matrixWorld);
      const side = b.i % 2 ? 1 : -1;
      return { p: P(V(lerp(side * 2.4, side * .6, u), lerp(1.3, .7, u), lerp(9.6, 7.8, u))), a: P(V(side * -.2, .55, 0)), f: 38 }; },
    endBase() { return V(0, 0, 0); },
    endHide() { cards.forEach(c => c.g.visible = false); core.visible = false; },
  };
})();

// =====================================================================================
// FORMAT 3 : diorama isométrique d'un commerce (caméra orthographique, matière « pâte à modeler »)
// =====================================================================================
F.iso = (() => {
  const isl = new THREE.Group(); scene.add(isl);
  const VARS = ['boutique', 'restaurant', 'garage', 'salon', 'cabinet', 'agence'];
  const VAR = STY.variant && VARS.includes(STY.variant) ? STY.variant : pick(VARS);
  const pastel = PAL.dark ? ['#3b4a5e', '#5b3d52', '#2f5a4c', '#6b5a3a'] : ['#f2c4a8', '#bcd8c8', '#c9c2ea', '#f3dc9b', '#a9cbe8'];
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .82, metalness: 0 });
  const box = (w, h, d, c, x, y, z, r = .06) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), M(c)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; isl.add(m); return m; };
  const billboards = []; let ortho, panel, word, chips = [], pops = [];
  function signTex(txt) { const [c, g] = mkCanvas(1024, 256); g.fillStyle = PAL.dark ? '#0d1117' : '#ffffff'; rr(g, 0, 0, 1024, 256, 40); g.fill();
    g.fillStyle = PAL.acc; g.font = `900 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 512, 134); return tex(c); }
  function awningTex() { const [c, g] = mkCanvas(512, 128); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : PAL.acc; g.fillRect(i * 64, 0, 64, 128); } return tex(c); }
  const tree = (x, z, s = 1) => { box(.18 * s, .7 * s, .18 * s, '#8a5a3c', x, .5, z, .05); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(.62 * s, 1), M(PAL.dark ? '#2f6b4f' : '#7fbf8f')); f.position.set(x, .5 + 1.15 * s, z); f.castShadow = true; isl.add(f); return f; };
  return {
    build() {
      ortho = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, .1, 600); camera = ortho;
      // île
      box(12, .5, 12, PAL.dark ? '#1f3a2c' : '#9fd3a5', 0, 0, 0, .25); box(11.6, .9, 11.6, PAL.dark ? '#3a2a20' : '#d9b48f', 0, -.85, 0, .2);
      box(12.02, .05, 3.2, PAL.dark ? '#2a2f36' : '#e9e2d6', 0, .5, 4.2, .02); // trottoir
      for (let i = -5; i < 6; i += 1.1) box(.5, .02, .12, PAL.dark ? '#d8d2b0' : '#ffffff', i, .55, 5.2, .01);
      const c0 = pick(pastel), c1 = pick(pastel);
      box(6.4, 3.4, 4.4, c0, 0, .5, -1.2, .12); box(6.8, .3, 4.8, c1, 0, 3.9, -1.2, .08);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .9), new THREE.MeshBasicMaterial({ map: signTex(VAR.toUpperCase()), toneMapped: false })); sign.position.set(0, 3.3, 1.03); isl.add(sign);
      const glassM = new THREE.MeshStandardMaterial({ color: PAL.dark ? '#ffd9a0' : '#cfe8ff', emissive: PAL.dark ? '#ffb45a' : '#000000', emissiveIntensity: PAL.dark ? 1.2 : 0, roughness: .1, metalness: .1 });
      [[-1.9, 1.5], [1.9, 1.5]].forEach(([x, y]) => { const w = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, .06), glassM); w.position.set(x, y, 1.02); isl.add(w); });
      box(1.1, 2.1, .1, PAL.dark ? '#111' : '#4a3a30', 0, .5, 1.0, .03);
      if (VAR === 'restaurant' || VAR === 'boutique' || VAR === 'salon') { const aw = new THREE.Mesh(new THREE.BoxGeometry(6.4, .08, 1.3), new THREE.MeshStandardMaterial({ map: awningTex(), roughness: .8 }));
        aw.position.set(0, 2.75, 1.6); aw.rotation.x = .35; aw.castShadow = true; isl.add(aw); }
      if (VAR === 'restaurant') for (const x of [-3.5, 3.5]) { box(.9, .06, .9, '#ffffff', x, .95, 3.1, .02); box(.08, .45, .08, '#555', x, .5, 3.1, .02);
        const um = new THREE.Mesh(new THREE.ConeGeometry(1.1, .5, 16), M(PAL.acc)); um.position.set(x, 2.3, 3.1); um.castShadow = true; isl.add(um); box(.05, 1.6, .05, '#777', x, .5, 3.1, .02); }
      if (VAR === 'garage') { const car = new THREE.Group(); isl.add(car); car.position.set(2.8, .55, 3.6);
        const b1 = new THREE.Mesh(new RoundedBoxGeometry(2.4, .5, 1.1, 3, .18), new THREE.MeshPhysicalMaterial({ color: C('acc'), metalness: .6, roughness: .3, clearcoat: 1 })); b1.position.y = .45; b1.castShadow = true; car.add(b1);
        const b2 = new THREE.Mesh(new RoundedBoxGeometry(1.3, .42, .95, 3, .16), new THREE.MeshPhysicalMaterial({ color: '#1a1d22', roughness: .1, metalness: .5 })); b2.position.set(-.1, .82, 0); car.add(b2);
        for (const [x, z] of [[-.8, .55], [.8, .55], [-.8, -.55], [.8, -.55]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .16, 20), M('#15171a')); w.rotation.x = Math.PI / 2; w.position.set(x, .24, z); car.add(w); } }
      if (VAR === 'cabinet' || VAR === 'agence') { box(6.4, 2.2, 4.4, c1, 0, 4.2, -1.2, .12); for (const x of [-2, 0, 2]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, .06), glassM); w.position.set(x, 5.3, 1.02); isl.add(w); } }
      tree(-4.8, -3.8, 1.1); tree(4.6, -4.2, .9); tree(-4.9, 2.4, .8); tree(4.9, 1.6, 1);
      box(1.4, .25, .45, '#8a6a50', -3.6, .5, 2.6, .05);
      const lamp = box(.08, 2.2, .08, '#333', 4.6, .5, 3.3, .02); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd08a').multiplyScalar(PAL.dark ? 3 : 1.2), toneMapped: false })); bulb.position.set(4.6, 2.8, 3.3); isl.add(bulb);
      // panneau d'interface au-dessus, mot, pastilles
      panel = panelMesh(9.2, false); scene.add(panel); billboards.push(panel);
      word = new THREE.Group(); scene.add(word);
      buildEnd();
      key.position.set(10, 18, 9); key.intensity = PAL.dark ? 1.2 : 1.9; hemi.intensity = PAL.dark ? .5 : .75;
      scene.fog = null; scene.environmentIntensity = PAL.dark ? .45 : .55; renderer.toneMappingExposure = PAL.dark ? 1 : .92;
    },
    show(b) {
      word.clear(); const T = text3D(b.word || '', 1.0); word.add(T.group); word.userData.T = T; if (T.width > 11) T.group.scale.setScalar(11 / T.width);
      chips.forEach(m => scene.remove(m)); chips = [];
      (b.cards || []).concat(b.steps || []).forEach((c, j, a) => { const m = chipMesh(c, 3.4); m.userData.j = j; m.userData.n = a.length; m.userData.step = !!b.steps && j >= (b.cards || []).length; scene.add(m); chips.push(m); });
      panel.userData.last = -1;
    },
    anim(b, k, tt, t) {
      const T = word.userData.T; if (T) animLetters(T, b.intro, (tt - (b.i ? 0 : HOOK_END - .2)) / 1.4, b.i);
      const cq = ortho.quaternion;
      const hasP = !!b.panel; panel.visible = hasP; if (hasP) { updPanel(panel, b.panel, tt - .35); const a = back(clamp((k - .12) / .3)); panel.scale.setScalar(Math.max(.001, a)); panel.position.set(0, 8.9 + (1 - a) * -2, -1.2); panel.quaternion.copy(cq); }
      word.position.set(0, hasP ? 13.8 : 8.2, -1.2); word.quaternion.copy(cq);
      chips.forEach(m => { const { j, n, step } = m.userData, a = back(clamp((k - .3 - j * .12) / .25)); m.visible = a > .01; m.scale.setScalar(Math.max(.001, a)); m.quaternion.copy(cq);
        if (step) m.position.set(0, 0, 0).add(V((j - (n - 1) / 2) * 3.6, 1.2, 6.4));
        else m.position.set((j % 2 ? 5.2 : -5.2), 4.8 + j * .6 + (1 - eo(a)) * -1.5, 1.4); });
      accLight.position.set(0, 4, 3);
    },
    cam(b, u, t) { const zs = [7.2, 6.4, 8, 6.8]; const z = b.zoom || (b.panel ? 9.4 : zs[b.i % zs.length]);
      const an = .78 + Math.sin(b.i * 2.1) * .5 + lerp(-.12, .12, u) + t * .02, r = 30, h = lerp(.62, .55, u);
      const a = V(0, b.panel ? 6.8 : 3.2, 0);
      ortho.left = -z * W / H; ortho.right = z * W / H; ortho.top = z; ortho.bottom = -z; ortho.updateProjectionMatrix();
      return { p: a.clone().add(V(Math.sin(an) * r * Math.cos(h), Math.sin(h) * r, Math.cos(an) * r * Math.cos(h))), a, f: null }; },
    endBase() { return V(0, 8.6, -1.2); },
    endHide() { panel.visible = false; word.visible = false; chips.forEach(m => m.visible = false); },
    endCam(k) { const z = lerp(6.5, 5.2, eio(k)); ortho.left = -z * W / H; ortho.right = z * W / H; ortho.top = z; ortho.bottom = -z; ortho.updateProjectionMatrix(); },
  };
})();

// =====================================================================================
// FORMAT 4 : « pétales » — le logo ZAHR géant est le seul objet ; la caméra visite chaque pétale, qui se détache
// et porte le message du plan (mot 3D, interface, pastilles)
// =====================================================================================
F.petal = (() => {
  let L, centers = [], items = [];
  return {
    build() {
      L = logo3D(9); scene.add(L); L.updateMatrixWorld(true);
      centers = L.children.map(p => { const bb = new THREE.Box3().setFromObject(p); return bb.getCenter(new THREE.Vector3()); });
      // pétales en retrait (teinte du fond) pour que les mots et interfaces restent lisibles par-dessus
      const bgc = new THREE.Color(PAL.bg[1]), PM = new THREE.MeshPhysicalMaterial({ color: bgc.clone().lerp(C('mat'), PAL.dark ? .22 : .28), roughness: .35, clearcoat: .8, metalness: .1 }),
        PH = new THREE.MeshPhysicalMaterial({ color: bgc.clone().lerp(C('acc'), .4), roughness: .3, clearcoat: .8 });
      L.children.forEach((p, j) => p.children[0].material = j === 0 ? PH : PM);
      scene.add(dust(700, 70, C('acc'), .12));
      BEATS.forEach((b, i) => { const j = (i + (STY.seed || 0)) % 4, c = centers[j], dir = c.clone().setZ(0).normalize();
        const g = new THREE.Group(); g.position.copy(c).add(V(3.3, 0, 3.2)); scene.add(g);
        const word = text3D(b.word || '', .62); word.group.position.set(0, b.panel || b.steps || b.cards ? 1.75 : .2, 0); if (word.width > 5.4) word.group.scale.setScalar(5.4 / word.width); g.add(word.group);
        let panel = null; if (b.panel) { panel = panelMesh(4.6, false); panel.position.set(0, -.75, 0); g.add(panel); }
        const chips = []; (b.cards || []).concat(b.steps || []).forEach((cc, n, a) => { const m = chipMesh(cc, 2.6); m.position.set(0, .85 - n * .85 - (a.length > 2 ? 0 : .3), 0); g.add(m); chips.push(m); });
        items.push({ g, word, panel, chips, j, dir }); });
      buildEnd();
    },
    show(b) { items.forEach((it, i) => it.g.visible = i === b.i); L.visible = true; },
    anim(b, k, tt, t) { const it = items[b.i];
      L.rotation.z = Math.sin(t * .2) * .05;
      L.children.forEach((p, j) => { const on = j === it.j, a = on ? back(clamp(tt / .9)) * (1 - ss(.85, 1, k) * .6) : 0;
        p.position.copy(items.find(x => x.j === j)?.dir || V(0, 0, 0)).multiplyScalar(a * 1.1); p.position.z = a * 1.2;
        p.rotation.set(0, 0, on ? Math.sin(t * 1.1) * .04 : 0); });
      animLetters(it.word, b.intro, (tt - (b.i ? .2 : HOOK_END - .1)) / 1.4, b.i);
      if (it.panel) { const a = back(clamp((k - .15) / .3)); it.panel.scale.setScalar(Math.max(.001, a)); updPanel(it.panel, b.panel, tt - .4); }
      it.chips.forEach((m, n) => { const a = back(clamp((k - .3 - n * .1) / .25)); m.scale.setScalar(Math.max(.001, a)); m.visible = a > .01; });
      accLight.position.copy(centers[it.j]).add(V(0, 0, 4)); },
    cam(b, u) { const it = items[b.i], c = centers[it.j], tgt = c.clone().add(V(2.1, .35, 1.8));
      return { p: tgt.clone().add(V(lerp(-1.4, .4, u), lerp(.9, .2, u), lerp(12.2, 10.6, u))), a: tgt, f: 36 }; },
    endBase() { return V(0, 0, 0); },
    endHide() { L.visible = false; items.forEach(it => it.g.visible = false); },
  };
})();

const FMT = F[FORMAT];

// ---------- post-traitement
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * SCALE, H * SCALE, { type: THREE.HalfFloatType, samples: 4 }));
const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (!(c.r >= 0.0) || !(c.g >= 0.0) || !(c.b >= 0.0)) c = vec3(0.); gl_FragColor = vec4(min(c, vec3(2.6)), 1.); }' }));
const bloom = new UnrealBloomPass(new THREE.Vector2(W * SCALE / 2, H * SCALE / 2), PAL.dark ? .45 : .1, .45, 1.15); composer.addPass(bloom);
const blurPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(0, 0) }, zoom: { value: 0 }, ca: { value: .0012 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 dir; uniform float zoom, ca; varying vec2 vUv;
    void main(){ vec3 acc = vec3(0.); vec2 c = vUv-.5;
      for(int i=0;i<12;i++){ float f = (float(i)/11.-.5); vec2 o = dir*f + c*zoom*f;
        acc.r += texture2D(tDiffuse, vUv+o + c*ca).r; acc.g += texture2D(tDiffuse, vUv+o).g; acc.b += texture2D(tDiffuse, vUv+o - c*ca).b; }
      gl_FragColor = vec4(acc/12., 1.); }` }); composer.addPass(blurPass);
composer.addPass(new OutputPass());

// ---------- textes HTML (accroche, sous-titres, fin)
const capEl = document.getElementById('cap'), flashEl = document.getElementById('flash'), hookEl = document.getElementById('hook');
if (HOOK) hookEl.innerHTML = HOOK.split('|').map(l => '<div>' + l.split(' ').map(w => w.startsWith('*') ? `<span class="w hl">${w.slice(1)}</span>` : `<span class="w">${w}</span>`).join(' ') + '</div>').join('') + '<i></i>';
const hookWords = [...hookEl.querySelectorAll('.w')];
endEl.innerHTML = `<div class="url">zahr.fr</div><div class="cta">${(SPEC.cta || 'Devis gratuit ↗').replace(/</g, '&lt;')}</div>`;
let capIdx = -1, cur = null;
function setCam(c) { camera.position.copy(c.p); camera.up.set(0, 1, 0); camera.lookAt(c.a);
  if (c.roll) camera.rotateZ(c.roll);
  if (camera.isPerspectiveCamera && c.f) { camera.fov = c.f; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true); renderPass.camera = camera; key.target.position.copy(c.a); }

function renderAt(t) {
  t = clamp(t, 0, window.DURATION);
  const isEnd = t >= T1, b = isEnd ? null : (BEATS.find(x => t >= x.t0 && t < x.t1) || BEATS[BEATS.length - 1]);
  let c;
  if (!isEnd) {
    if (b !== cur) { cur = b; FMT.show(b); }
    endGrp.visible = false; endEl.style.opacity = 0;
    const k = clamp((t - b.t0) / (b.t1 - b.t0)), tt = t - b.t0;
    c = FMT.cam(b, eio(.04 + .92 * k), t);
    // transition « traversée » vers le plan suivant : la caméra accélère vers le mot suivant
    const nb = BEATS[b.i + 1], TR = .42;
    if (FORMAT !== 'iso' && t > b.t1 - TR) { const s = ei((t - (b.t1 - TR)) / TR), c2 = nb ? FMT.cam(nb, eio(.04), t) : null;
      if (c2) { c.p.lerp(c2.p, s); c.a.lerp(c2.a, s); } }
    setCam(c); FMT.anim(b, k, tt, t);
  } else {
    const k = clamp((t - T1) / (window.DURATION - T1));
    if (cur !== 'end') { cur = 'end'; FMT.endHide && FMT.endHide(); }
    const base = FMT.endBase(); c = animEnd(k, base); if (FORMAT === 'iso') { FMT.endCam(k); const an = .78 + k * .3; c = { p: base.clone().add(V(Math.sin(an) * 30 * .83, 17, Math.cos(an) * 30 * .83)), a: base.clone() }; }
    accLight.position.copy(base).add(V(0, 1, 4));
  }
  if (isEnd) { setCam(c); if (FORMAT === 'iso') endGrp.quaternion.copy(camera.quaternion); }
  // coupes : flash + flou de zoom + aberration chromatique
  let cut = 9; for (const x of CUTS) cut = Math.min(cut, Math.abs(t - x));
  const tr = 1 - clamp(cut / .2);
  flashEl.style.opacity = (FORMAT === 'iso' ? Math.pow(1 - clamp(cut / .1), 1.6) * .5 : Math.pow(1 - clamp(cut / .07), 2) * .35).toFixed(3);
  blurPass.uniforms.zoom.value = tr * (FORMAT === 'iso' ? .12 : .28) + (t < .45 ? (1 - t / .45) * .15 : 0); blurPass.uniforms.dir.value.set(tr * .02, 0);
  bloom.strength = (PAL.dark ? .45 : .1) + tr * .3;
  if (isEnd) bloom.strength = PAL.dark ? .12 : .05; // carte de fin : pas de halo sur le logo
  // sous-titres
  const ci = b ? b.i : -1, cap = b && b.cap;
  if (ci !== capIdx) { capIdx = ci; capEl.innerHTML = cap ? cap.split('|').join('<br>') + '<i></i>' : ''; }
  if (cap) { const a = ss(b.t0 + .3, b.t0 + .6, t) * (1 - ss(b.t1 - .3, b.t1 - .05, t)); capEl.style.opacity = a.toFixed(3);
    capEl.style.transform = `translateY(${((1 - eo((t - b.t0 - .3) / .45)) * 40).toFixed(1)}px)`; capEl.querySelector('i').style.transform = `scaleX(${eo((t - b.t0 - .45) / .5).toFixed(3)})`; }
  else capEl.style.opacity = 0;
  // accroche dès la première image
  if (HOOK) { const out = ss(HOOK_END - .3, HOOK_END, t); hookEl.style.opacity = (1 - out).toFixed(3);
    hookEl.style.transform = `translate(-50%,-50%) scale(${(1 + out * .35 + t * .02).toFixed(4)})`; hookEl.style.filter = `blur(${(out * 14).toFixed(1)}px)`;
    hookWords.forEach((w, i) => { const a = i === 0 ? 1 : eo((t - i * .1) / .16); w.style.opacity = a.toFixed(3); w.style.transform = `scale(${(1.35 - .35 * back(a)).toFixed(3)})`; w.style.filter = `blur(${((1 - a) * 10).toFixed(1)}px)`; });
    hookEl.querySelector('i').style.transform = `scaleX(${eo((t - .3) / .6).toFixed(3)})`;
    if (t < HOOK_END) capEl.style.opacity = 0; }
  composer.render();
}
window.renderAt = renderAt; window.DBG = { accLight, bloom, key, hemi, scene };
window.META = { end: T1, format: FORMAT, palette: Object.keys(PALS).find(k => PALS[k] === PAL) };
window.cues = () => { const c = [{ t: 0, s: 'braam', g: .22 }, { t: T1 - 1.4, s: 'riser', g: .3 }, { t: T1 + .35, s: 'impact', g: .5 }, { t: T1 + 1.9, s: 'success', g: .28 }];
  BEATS.forEach((b, i) => { if (i > 0) c.push({ t: Math.max(0, b.t0 - .25), s: 'whoosh', g: .45 });
    const n = (b.cards || []).length + (b.steps || []).length; for (let j = 0; j < n; j++) c.push({ t: b.t0 + (.3 + j * .1) * (b.t1 - b.t0) + .08, s: b.steps ? 'click' : 'pop', g: .45 });
    if (b.panel) c.push({ t: b.t0 + .2 * (b.t1 - b.t0), s: 'pop', g: .3 }); });
  return c; };
(async () => {
  const tl = new TTFLoader(); tl.reversed = true; const json = await tl.loadAsync('/fonts/InterDisplay-Black.otf'); FONT3D = new Font(json);
  FMT.build(); await document.fonts.ready; renderAt(0); window.ready = true;
})();
