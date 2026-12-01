/* Real-time 3D cake studio (Three.js).
   Builds the cake from the same design object the builder uses, with realistic textures
   (sponge crumb, fillings, buttercream), 3D fruit & sweets, and a "cut a slice" view that
   slides a piece out so the customer can see the layers inside.
   Usage: const view = create(el, { intro:true }); view.update(design); view.setCut(true); view.focus('cut'); */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FONT_URL = '/vendor/three/examples/fonts/helvetiker_bold.typeface.json';
const HEX = /^#[0-9a-f]{6}$/i;
const col = (v, fallback) => (HEX.test(v || '') ? v : fallback);
const CSS_FONTS = { // same lettering fonts as the rest of the site
  fraunces: "italic 600 {s}px Fraunces, Georgia, serif", greatvibes: "400 {s}px 'Great Vibes', cursive",
  pacifico: "400 {s}px Pacifico, cursive", bangers: "400 {s}px Bangers, Impact, sans-serif",
  baloo: "800 {s}px 'Baloo 2', sans-serif", cinzel: "700 {s}px Cinzel, Georgia, serif",
};
const THEME_EMOJI = { hero: '🦸', princess: '👑', unicorn: '🦄', dino: '🦖', football: '⚽', space: '🚀' };
const CUT_HALF = 0.42; // half-angle of the slice (≈48° piece)

let fontPromise = null;
const loadFont = () => (fontPromise ||= new Promise((res, rej) => new FontLoader().load(FONT_URL, res, undefined, rej)));

function rng(seed) {
  let s = seed >>> 0;
  return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function mix(hex, other, k) { const a = new THREE.Color(hex), b = new THREE.Color(other); return '#' + a.lerp(b, k).getHexString(); }

// ======================================================================
// Procedural textures (drawn on canvases, no image files needed)
// ======================================================================
const texCache = new Map();
function keepTex(key, make) {
  if (!texCache.has(key)) { const t = make(); t.userData.keep = true; texCache.set(key, t); }
  return texCache.get(key);
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(cv, srgb = true) { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// What a filling looks like, guessed from its name
export function fillingKind(name = '') {
  const n = name.toLowerCase();
  if (/luleshtrydh|strawberr/.test(n)) return 'strawberry';
  if (/fruta|berr|mjedr|boronic|pylli/.test(n)) return 'berries';
  if (/pistak|pistach/.test(n)) return 'pistachio';
  if (/nutella|çokollat|cokollat|chocolate|kakao/.test(n)) return 'choco';
  if (/karamel|caramel/.test(n)) return 'caramel';
  return 'cream';
}

// Sponge: base colour with crumb holes and light specks
function paintSponge(ctx, x, y, w, h, color, R) {
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  const dark = mix(color, '#2a1408', 0.35), light = mix(color, '#ffffff', 0.35);
  const n = Math.round((w * h) / 28);
  for (let k = 0; k < n; k++) {
    const px = x + R() * w, py = y + R() * h, r = 0.6 + R() * 2.2;
    ctx.globalAlpha = 0.35 + R() * 0.4;
    ctx.fillStyle = R() < 0.65 ? dark : light;
    ctx.beginPath(); ctx.ellipse(px, py, r, r * (0.6 + R() * 0.5), R() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Filling: base colour + what's in it (fruit bits, nut pieces, chocolate swirls…)
function paintFilling(ctx, x, y, w, h, color, kind, R) {
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  const blob = (c, n, rMin, rMax, a = 0.9) => {
    ctx.fillStyle = c;
    for (let k = 0; k < n; k++) { ctx.globalAlpha = a * (0.6 + R() * 0.4); const r = rMin + R() * (rMax - rMin); ctx.beginPath(); ctx.ellipse(x + R() * w, y + R() * h, r * 1.4, r, R() * 3, 0, Math.PI * 2); ctx.fill(); }
  };
  const area = (w * h) / 1000;
  if (kind === 'strawberry') { blob('#d81b3c', area * 9, 2, 6); blob('#ff8fa3', area * 5, 1, 3); blob('#f6d77a', area * 10, 0.6, 1, 1); }
  if (kind === 'berries') { blob('#4a0f3a', area * 9, 2, 5); blob('#9c1d5a', area * 6, 1.5, 4); blob('#2c2f6b', area * 5, 1.5, 3.5); }
  if (kind === 'pistachio') { blob('#6f8f3a', area * 12, 1, 3.2); blob('#c9d98f', area * 8, 1, 2.5); blob('#8a5a3c', area * 3, 0.8, 1.6); }
  if (kind === 'choco') { blob(mix(color, '#000', 0.35), area * 6, 3, 8, 0.5); blob(mix(color, '#fff', 0.25), area * 4, 2, 6, 0.35); }
  if (kind === 'caramel') { blob(mix(color, '#7a3d0a', 0.45), area * 7, 3, 8, 0.45); blob('#fff1c9', area * 3, 1.5, 4, 0.5); }
  if (kind === 'cream') { blob('#3b2412', area * 6, 0.4, 0.9, 0.8); }
  // glossy streaks
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
  for (let k = 0; k < area * 2; k++) { ctx.globalAlpha = 0.15 + R() * 0.2; const sx = x + R() * w, sy = y + R() * h; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 8 + R() * 18, sy + (R() - 0.5) * 2); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

// Small round swatch for the option buttons (so "Nutella" looks like Nutella, etc.)
export function swatchURL(type, color, name) {
  const cv = makeCanvas(96, 96), ctx = cv.getContext('2d'), R = rng(7);
  ctx.save(); ctx.beginPath(); ctx.arc(48, 48, 46, 0, Math.PI * 2); ctx.clip();
  if (type === 'sponge') paintSponge(ctx, 0, 0, 96, 96, color, R);
  else paintFilling(ctx, 0, 0, 96, 96, color, fillingKind(name), R);
  const g = ctx.createRadialGradient(34, 30, 4, 48, 48, 52); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,.15)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96); ctx.restore();
  return cv.toDataURL('image/png');
}

// Inside of the cake (what you see when a slice is cut): sponge / filling layers, frosting on top and outside
function layerTexture(d, rimFrac) {
  const key = ['layers', d.spongeColor, d.fillingColor, d.fillingName, d.frostingColor, d.frostingType, rimFrac.toFixed(3)].join('|');
  return keepTex(key, () => {
    const W = 512, H = 320, cv = makeCanvas(W, H), ctx = cv.getContext('2d'), R = rng(11);
    const sp = col(d.spongeColor, '#e9c48f'), fi = col(d.fillingColor, '#fff3d6'), kind = fillingKind(d.fillingName);
    const naked = d.frostingType === 'naked' || d.frostingType === 'seminaked';
    const frost = naked ? '#f8eedd' : col(d.frostingColor, '#ffffff');
    const topH = naked ? H * 0.025 : H * 0.07, rimW = naked ? 0 : Math.max(6, W * rimFrac);
    const inner = H - topH;
    const parts = [['s', 0.27], ['f', 0.1], ['s', 0.26], ['f', 0.1], ['s', 0.27]]; // bottom → top
    let yb = H;
    parts.forEach(([t, p]) => {
      const lh = inner * p; yb -= lh;
      if (t === 's') paintSponge(ctx, 0, yb, W, lh, sp, R); else paintFilling(ctx, 0, yb, W, lh, fi, kind, R);
    });
    ctx.fillStyle = frost; ctx.fillRect(0, 0, W, topH + 1);
    if (rimW) { ctx.fillStyle = frost; ctx.fillRect(W - rimW, 0, rimW, H); }
    if (d.frostingType === 'seminaked') { ctx.globalAlpha = 0.5; ctx.fillStyle = frost; ctx.fillRect(W - W * 0.025, 0, W * 0.025, H); ctx.globalAlpha = 1; }
    return canvasTex(cv);
  });
}

// Soft lumpy noise used as a bump map so buttercream/whipped cream doesn't look like plastic
function creamBump() {
  return keepTex('bump', () => {
    const S = 256, cv = makeCanvas(S, S), ctx = cv.getContext('2d'), R = rng(3);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 2600; k++) {
      const x = R() * S, y = R() * S, r = 2 + R() * 9, v = Math.round(100 + R() * 110);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${v},${v},${v},.55)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = canvasTex(cv, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1.5);
    return t;
  });
}

function cocoaBump() {
  return keepTex('cocoa', () => {
    const S = 128, cv = makeCanvas(S, S), ctx = cv.getContext('2d'), R = rng(5);
    const img = ctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) { const v = 90 + R() * 120; img.data.set([v, v, v, 255], i * 4); }
    ctx.putImageData(img, 0, 0);
    const t = canvasTex(cv, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    return t;
  });
}

function kiwiTexture() {
  return keepTex('kiwi', () => {
    const S = 256, cv = makeCanvas(S, S), ctx = cv.getContext('2d'), R = rng(9), c = S / 2;
    const g = ctx.createRadialGradient(c, c, 10, c, c, c); g.addColorStop(0, '#f4f7d8'); g.addColorStop(0.28, '#cfe08a'); g.addColorStop(0.75, '#7cb32e'); g.addColorStop(0.93, '#5e9a1f'); g.addColorStop(1, '#6b4f2a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(255,255,230,.35)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * 34, c + Math.sin(a) * 34); ctx.lineTo(c + Math.cos(a) * 110, c + Math.sin(a) * 110); ctx.stroke(); }
    ctx.fillStyle = '#1b1209';
    for (let k = 0; k < 70; k++) { const a = R() * Math.PI * 2, r = 40 + R() * 16; ctx.beginPath(); ctx.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 2.8, 1.5, a, 0, Math.PI * 2); ctx.fill(); }
    return canvasTex(cv);
  });
}

function stripeTexture(color) {
  return keepTex('stripe' + color, () => {
    const cv = makeCanvas(64, 256), ctx = cv.getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, 64, 256);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12;
    for (let y = -64; y < 320; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(64, y + 40); ctx.stroke(); }
    return canvasTex(cv);
  });
}

// ======================================================================
// Character photo printed on the cake (edible print)
// ======================================================================
// AI figures built with Blender (.glb), cached per URL
const FIGURE_URL = /^\/uploads\/figures\/[a-f0-9]{16}\.glb$/;
const glbCache = new Map();
function loadFigure(url) {
  if (!glbCache.has(url)) glbCache.set(url, new GLTFLoader().loadAsync(url).then((g) => g.scene));
  return glbCache.get(url);
}

const photoCache = new Map();
function loadPhoto(url) {
  if (!photoCache.has(url)) {
    photoCache.set(url, new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = url; }));
  }
  return photoCache.get(url);
}
// average colour of the photo's border, used to fill around it so the print looks continuous
function edgeColor(img) {
  const cv = makeCanvas(16, 16), ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, 16, 16);
  const d = ctx.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x > 0 && x < 15 && y > 0 && y < 15) continue;
    const i = (y * 16 + x) * 4; if (d[i + 3] < 30) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  return n ? `rgb(${r / n | 0},${g / n | 0},${b / n | 0})` : '#ffffff';
}
// photo cropped to fill a surface of the given aspect (width / height)
function photoCover(img, aspect, key) {
  return keepTex(`cover|${img.src.slice(-40)}|${aspect.toFixed(2)}|${key}`, () => {
    const H = 512, W = Math.round(Math.min(2048, H * aspect)), cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.fillStyle = edgeColor(img); ctx.fillRect(0, 0, W, H);
    const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    return canvasTex(cv);
  });
}
// photo repeated across a side, drawn big (a little cropped top & bottom) so the character reads well.
// centred = one copy centred on u = 0 (the front of a round tier, where the texture wraps around)
function photoTile(img, aspect, centred) {
  return keepTex(`tile|${img.src.slice(-40)}|${aspect.toFixed(2)}|${centred}`, () => {
    const H = 512, W = Math.round(Math.min(4096, H * aspect)), cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.fillStyle = edgeColor(img); ctx.fillRect(0, 0, W, H);
    const zoom = 1.3, h = H * zoom, w = (img.width / img.height) * h;
    const copies = Math.max(1, Math.round(W / w)), step = W / copies, y = (H - h) / 2;
    if (centred) for (let k = -1; k <= copies; k++) ctx.drawImage(img, k * step - w / 2, y, w, h);
    else for (let k = 0; k < copies; k++) ctx.drawImage(img, k * step + (step - w) / 2, y, w, h);
    const t = canvasTex(cv); t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

// ======================================================================
// Materials
// ======================================================================
function frostingMaterial(d) {
  const c = new THREE.Color(col(d.frostingColor, '#ffffff'));
  if (d.frostingType === 'mirror') return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 });
  if (d.frostingType === 'ganache') return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const name = (d.frostingName || '').toLowerCase();
  const fondant = /fondant/.test(name), whipped = /shantil|whip|krem i rrahur/.test(name);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: fondant ? 0.4 : whipped ? 0.78 : 0.62 });
  if (!fondant) { m.bumpMap = creamBump(); m.bumpScale = whipped ? 4 : 1.6; }
  return m;
}

// Naked / semi-naked outside: stripes of sponge and filling by height, cream on top (small shader tweak)
function nakedMaterial(d, h, semi) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSp = { value: new THREE.Color(col(d.spongeColor, '#e9c48f')) };
    sh.uniforms.uFi = { value: new THREE.Color(col(d.fillingColor, '#fff3d6')) };
    sh.uniforms.uCr = { value: new THREE.Color('#f8eedd') };
    sh.uniforms.uH = { value: h };
    sh.uniforms.uSemi = { value: semi ? 0.55 : 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vLY; varying float vNY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y; vNY = normal.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLY; varying float vNY; uniform vec3 uSp; uniform vec3 uFi; uniform vec3 uCr; uniform float uH; uniform float uSemi;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float f = vLY / uH + 0.5;
        float band = step(0.34, f) * step(f, 0.42) + step(0.64, f) * step(f, 0.72);
        vec3 c = mix(uSp, uFi, band);
        c = mix(c, uCr, uSemi);
        if (vNY > 0.8) c = uCr;
        diffuseColor.rgb = c;`);
  };
  m.customProgramCacheKey = () => 'naked';
  return m;
}

// ======================================================================
// Text & topper sprites
// ======================================================================
function textCanvas(text, fontKey, color, opts = {}) {
  const w = opts.w || 1024, h = opts.h || 256;
  const cv = makeCanvas(w, h), ctx = cv.getContext('2d');
  let size = h * 0.62;
  const fmt = CSS_FONTS[fontKey] || CSS_FONTS.fraunces;
  ctx.font = fmt.replace('{s}', size);
  while (ctx.measureText(text).width > w * 0.9 && size > 20) { size -= 4; ctx.font = fmt.replace('{s}', size); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opts.stroke) { ctx.lineWidth = size * 0.08; ctx.strokeStyle = opts.stroke; ctx.strokeText(text, w / 2, h / 2); }
  ctx.fillStyle = color; ctx.fillText(text, w / 2, h / 2);
  return canvasTex(cv);
}

function emojiSprite(emoji, bg, age) {
  const cv = makeCanvas(256, 256), ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '120px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  ctx.fillText(emoji, 128, age ? 110 : 132);
  if (age) { ctx.font = "800 64px 'Baloo 2', sans-serif"; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 8; ctx.strokeText(age, 128, 200); ctx.fillText(age, 128, 200); }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(cv) }));
}

// ======================================================================
// 3D fruit & sweets (each model sits on y = 0, ready to place on a cake)
// ======================================================================
function makeModels(std, R, flames) {
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

  function strawberry() {
    const o = new THREE.Group();
    const prof = [[0, 0], [0.06, 0.004], [0.088, 0.03], [0.092, 0.07], [0.08, 0.11], [0.055, 0.15], [0.025, 0.178], [0, 0.188]];
    const berry = new THREE.Mesh(lathe(prof), new THREE.MeshPhysicalMaterial({ color: '#d3122d', roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 }));
    berry.castShadow = true; o.add(berry);
    // seeds on the surface
    const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 6, 4), std('#f3d36b', 0.5), 46);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 46; k++) {
      const y = 0.025 + R() * 0.145, a = R() * Math.PI * 2;
      let r = 0; for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [x0, y0] = prof[i - 1], [x1, y1] = prof[i]; r = x0 + ((y - y0) / (y1 - y0)) * (x1 - x0); break; }
      const n = new THREE.Vector3(Math.cos(a), 0.25, Math.sin(a)).normalize();
      Q.setFromUnitVectors(up, n);
      M.compose(new THREE.Vector3(Math.cos(a) * r * 0.99, y, Math.sin(a) * r * 0.99), Q, new THREE.Vector3(1, 1.7, 1));
      seeds.setMatrixAt(k, M);
    }
    o.add(seeds);
    // green calyx (sepals) at the base, plus a little stem
    const leafMat = std('#3f9a3a', 0.6, { side: THREE.DoubleSide });
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 6), leafMat);
      leaf.scale.set(1, 0.12, 0.38); leaf.position.set(Math.cos(k) * 0.045, 0.006, Math.sin(k) * 0.045); leaf.rotation.y = -k;
      o.add(leaf);
    }
    return o;
  }

  function blueberry() {
    const o = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 18, 14), std('#3b4a8c', 0.55)); b.position.y = 0.04; b.castShadow = true;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 10), std('#1f2650', 0.7)); crown.rotation.x = Math.PI / 2; crown.position.y = 0.081;
    o.add(b, crown); return o;
  }

  function raspberry() {
    const o = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({ color: '#c2185b', roughness: 0.38, clearcoat: 0.4 });
    const pts = [];
    for (let ring = 0; ring < 6; ring++) {
      const y = 0.012 + ring * 0.016, r = 0.04 * Math.sin(((ring + 1) / 7) * Math.PI * 0.9) + 0.012, n = Math.max(4, Math.round(r * 230));
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + ring * 0.4; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    }
    pts.push([0, 0.105, 0]);
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0145, 10, 8), mat, pts.length);
    const M = new THREE.Matrix4();
    pts.forEach(([x, y, z], k) => { M.makeTranslation(x, y, z); inst.setMatrixAt(k, M); });
    inst.castShadow = true; o.add(inst); return o;
  }

  function berries() { // little cluster: one raspberry + two blueberries
    const o = new THREE.Group();
    const r = raspberry(); o.add(r);
    const b1 = blueberry(); b1.position.set(0.07, 0, 0.03); o.add(b1);
    const b2 = blueberry(); b2.position.set(-0.05, 0, 0.06); o.add(b2);
    return o;
  }

  function cherry() {
    const o = new THREE.Group();
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.058, 22, 16), new THREE.MeshPhysicalMaterial({ color: '#9e0b1f', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
    c.scale.set(1, 0.92, 1); c.position.y = 0.055; c.castShadow = true;
    const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.015, 0.16, 0), new THREE.Vector3(0.05, 0.21, 0.01)]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 12, 0.0045, 6), std('#5d7d2c', 0.6));
    o.add(c, stem); return o;
  }

  function kiwi() {
    const o = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.1, 0.1, 0.022, 36);
    const skin = std('#7a5a2e', 0.9), face = new THREE.MeshStandardMaterial({ map: kiwiTexture(), roughness: 0.45 });
    const slice = new THREE.Mesh(geo, [skin, face, face]); slice.castShadow = true;
    slice.rotation.x = -1.15; slice.position.y = 0.085; // standing, leaning back
    o.add(slice); return o;
  }

  function truffle() {
    const o = new THREE.Group(), kind = R();
    let m;
    if (kind < 0.5) m = std('#4a2a1a', 0.95, { bumpMap: cocoaBump(), bumpScale: 3 }); // cocoa-dusted
    else m = new THREE.MeshPhysicalMaterial({ color: kind < 0.75 ? '#3a1f12' : '#f3e6d0', roughness: 0.22, clearcoat: 0.8 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 22, 16), m); b.position.y = 0.05; b.castShadow = true; o.add(b);
    if (kind >= 0.5) { // drizzle + gold flake on glossy bonbons
      const dr = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 24), std(kind < 0.75 ? '#f3e6d0' : '#5a3320', 0.4));
      dr.rotation.x = Math.PI / 2.2; dr.position.y = 0.085; o.add(dr);
      const gold = new THREE.Mesh(new THREE.CircleGeometry(0.012, 5), new THREE.MeshStandardMaterial({ color: '#d9b44a', metalness: 1, roughness: 0.25 }));
      gold.rotation.x = -Math.PI / 2; gold.position.y = 0.106; o.add(gold);
    }
    return o;
  }

  function meringue() {
    const c = ['#fffaf3', '#fbd3df', '#d8ecf9', '#fff0b8'][Math.floor(R() * 4)];
    const geo = lathe([[0, 0], [0.065, 0.004], [0.07, 0.025], [0.052, 0.06], [0.03, 0.095], [0.012, 0.125], [0, 0.14]], 48);
    const pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { // twisted piping ridges
      v.fromBufferAttribute(pos, i);
      const a = Math.atan2(v.z, v.x), k = 1 + 0.12 * Math.sin(a * 8 + v.y * 40);
      pos.setXYZ(i, v.x * k, v.y, v.z * k);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, std(c, 0.75)); m.castShadow = true;
    const o = new THREE.Group(); o.add(m); return o;
  }

  function cookie() { // chocolate sandwich cookie standing on its edge
    const o = new THREE.Group(), dark = std('#2a1810', 0.85, { bumpMap: cocoaBump(), bumpScale: 1.5 });
    const disc = () => new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 32), dark);
    const a = disc(), b = disc(), cream = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 32), std('#fbf6ee', 0.6));
    a.position.y = -0.017; b.position.y = 0.017;
    const s = new THREE.Group(); s.add(a, cream, b); s.rotation.x = -1.2; s.position.y = 0.08;
    s.traverse((m) => { m.castShadow = true; });
    o.add(s); return o;
  }

  function macaron() {
    const c = ['#f8bbd0', '#c5e1a5', '#b3e5fc', '#e1bee7', '#ffe082'][Math.floor(R() * 5)];
    const shellMat = std(c, 0.55), footMat = std(mix(c, '#ffffff', 0.25), 0.8);
    const shellGeo = lathe([[0, 0], [0.12, 0], [0.13, 0.012], [0.12, 0.03], [0.08, 0.045], [0, 0.05]], 32);
    const o = new THREE.Group(), s = new THREE.Group();
    const bottom = new THREE.Mesh(shellGeo, shellMat); bottom.rotation.x = Math.PI; bottom.position.y = 0.05;
    const top = new THREE.Mesh(shellGeo, shellMat); top.position.y = 0.09;
    const foot1 = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.009, 6, 32), footMat); foot1.rotation.x = Math.PI / 2; foot1.position.y = 0.05;
    const foot2 = foot1.clone(); foot2.position.y = 0.09;
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.04, 32), std('#fff6e5', 0.7)); fill.position.y = 0.07;
    s.add(bottom, top, foot1, foot2, fill); s.traverse((m) => { m.castShadow = true; });
    s.scale.setScalar(0.9); s.rotation.z = 0.35; s.position.y = 0.03;
    o.add(s); return o;
  }

  function candle() {
    const o = new THREE.Group(), c = ['#ff7aa2', '#7ec8e3', '#ffd166'][Math.floor(R() * 3)];
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 16), new THREE.MeshStandardMaterial({ map: stripeTexture(c), roughness: 0.5 }));
    stick.position.y = 0.25; stick.castShadow = true;
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6), std('#222', 0.8)); wick.position.y = 0.52;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffc23d }));
    flame.scale.set(1, 1.9, 1); flame.position.y = 0.58; flames.push(flame);
    const glow = new THREE.PointLight(0xffb347, 0.25, 1.2); glow.position.y = 0.6;
    o.add(stick, wick, flame, glow); return o;
  }

  return { strawberry, blueberry, raspberry, berries, cherry, kiwi, truffle, meringue, cookie, macaron, candle };
}

// ======================================================================
// Tier geometry (all centred, y from -h/2 to h/2)
// ======================================================================
function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(5, 5); s.bezierCurveTo(5, 5, 4, 0, 0, 0); s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19); s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0); s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  return s;
}
const HEART = heartShape();
const heartToWorld = (p, sc) => [-(p.x - 5) * sc, (p.y - 9.5) * sc];

function tierGeometry(t) {
  if (t.shape === 'round') return new THREE.CylinderGeometry(t.r, t.r, t.h, 96, 1);
  if (t.shape === 'heart') {
    const sc = (2 * t.r) / 22;
    const bt = Math.min(0.025, t.h / 4); // bevel: keep the total height exactly t.h
    const g = new THREE.ExtrudeGeometry(HEART, { depth: t.h - 2 * bt, curveSegments: 40, bevelEnabled: true, bevelThickness: bt, bevelSize: 0.03 / sc, bevelSegments: 3 });
    g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); g.translate(5, -(t.h - 2 * bt) / 2, -9.5); g.scale(sc, 1, sc);
    return g;
  }
  return new RoundedBoxGeometry(t.wx, t.h, t.wz, 4, 0.035);
}

// Geometry + materials for a tier covered by the character print.
// style 'wrap' = printed all round the sides and on top; 'edible' = only on top.
function photoTier(t, img, style, base, geo) {
  const print = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48 });
  const own = (tex) => { const c = tex.clone(); c.userData = {}; c.needsUpdate = true; return c; }; // copy we can scale
  const wrap = style !== 'edible';
  const imgAspect = img.width / img.height;
  if (t.shape === 'round') {
    const top = own(photoCover(img, 1, 'round')); top.center.set(0.5, 0.5); top.rotation = Math.PI / 2; // face the viewer
    return { geo, material: [wrap ? print(photoTile(img, (2 * Math.PI * t.r) / t.h, true)) : base, print(top), base] };
  }
  if (t.shape === 'heart') {
    const sc = (2 * t.r) / 22, depth = t.h - 2 * Math.min(0.025, t.h / 4);
    const top = own(photoCover(img, 22 / 19, 'heart'));
    top.repeat.set(1 / 22, 1 / 19); top.offset.set(6 / 22, 0); // heart outline coordinates → 0..1
    let side = base;
    if (wrap) {
      const s = own(photoCover(img, imgAspect, 'tile'));
      s.wrapS = s.wrapT = THREE.RepeatWrapping;
      // negative x repeat: the heart is turned round when it's built, so un-mirror the print
      s.repeat.set(-sc / (depth * imgAspect * 1.3), -1 / (depth * 1.3)); s.offset.set(0, 0.5 + 0.5 / 1.3);
      side = print(s);
    }
    return { geo, material: [print(top), side] };
  }
  // square / rectangle: a plain box so every face gets its own correctly-shaped print
  const box = new THREE.BoxGeometry(t.wx, t.h, t.wz);
  const sideX = wrap ? print(photoTile(img, t.wz / t.h, false)) : base;
  const sideZ = wrap ? print(photoTile(img, t.wx / t.h, false)) : base;
  return { geo: box, material: [sideX, sideX, print(photoCover(img, t.wx / t.wz, 'top')), base, sideZ, sideZ] };
}

// Points around the outline of a tier (x,z) with outward normals
function perimeter(t, n) {
  const pts = [];
  if (t.shape === 'round') {
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push({ x: Math.sin(a) * t.r, z: Math.cos(a) * t.r, nx: Math.sin(a), nz: Math.cos(a) }); }
  } else if (t.shape === 'heart') {
    const sc = (2 * t.r) / 22, sp = HEART.getSpacedPoints(n);
    for (let k = 0; k < n; k++) {
      const [x, z] = heartToWorld(sp[k], sc), [x2, z2] = heartToWorld(sp[(k + 1) % n], sc);
      const tx = x2 - x, tz = z2 - z, len = Math.hypot(tx, tz) || 1;
      pts.push({ x, z, nx: -tz / len, nz: tx / len });
    }
    const avg = pts.reduce((s, p) => s + p.x * p.nx + p.z * p.nz, 0);
    if (avg < 0) pts.forEach((p) => { p.nx *= -1; p.nz *= -1; });
  } else {
    const hx = t.wx / 2, hz = t.wz / 2, per = 2 * (t.wx + t.wz);
    for (let k = 0; k < n; k++) {
      let d = (k / n) * per, p;
      if (d < t.wx) p = { x: -hx + d, z: hz, nx: 0, nz: 1 };
      else if ((d -= t.wx) < t.wz) p = { x: hx, z: hz - d, nx: 1, nz: 0 };
      else if ((d -= t.wz) < t.wx) p = { x: hx - d, z: -hz, nx: 0, nz: -1 };
      else { d -= t.wx; p = { x: -hx, z: -hz + d, nx: -1, nz: 0 }; }
      pts.push(p);
    }
  }
  return pts;
}

// Distance from the centre to the edge of a tier in direction `a` (angle from +z)
function edgeDist(t, a) {
  if (t.shape === 'round') return t.r;
  if (t.shape === 'heart') {
    let best = null, bestD = 9;
    perimeter(t, 240).forEach((p) => { let d = Math.abs(Math.atan2(p.x, p.z) - a); if (d > Math.PI) d = 2 * Math.PI - d; if (d < bestD) { bestD = d; best = p; } });
    return Math.hypot(best.x, best.z);
  }
  const hx = t.wx / 2, hz = t.wz / 2;
  return Math.min(Math.abs(Math.sin(a)) > 1e-4 ? hx / Math.abs(Math.sin(a)) : 99, hz / Math.abs(Math.cos(a)));
}

// ======================================================================
// The viewer
// ======================================================================
export function create(container, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true; // used to cut the slice out of the cake
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  camera.position.set(0, 2.4, 6.2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 1.2; controls.maxDistance = 25;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.autoRotate = true; controls.autoRotateSpeed = 1.6;
  controls.addEventListener('start', () => { controls.autoRotate = false; anim = null; });

  // ---- smooth camera flights (intro zoom + moving to each design step) ----
  let anim = null, poses = null, zoomed = !opts.intro;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function flyTo(pose, ms = 1100) {
    if (!pose) return;
    anim = { fp: camera.position.clone(), tp: pose.pos.clone(), ft: controls.target.clone(), tt: pose.target.clone(), t0: performance.now(), ms };
  }

  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a6a55, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -4; sun.shadow.camera.right = 4; sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -4;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff0e0, 0.45); fill.position.set(-4, 3, 5); scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  let cake = null, flames = [], disposed = false, firstFit = true, buildId = 0, lastDesign = null;
  let cutWanted = false, cutAmt = 0, photoImg = null, figureScene = null;

  function resize() {
    const w = container.clientWidth || 300, h = container.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    flames.forEach((f, i) => { const s = 1 + Math.sin(t * 12 + i * 2) * 0.12; f.scale.set(s, 1.9 + Math.sin(t * 9 + i) * 0.3, s); });
    // slide the slice in / out
    const slice = cake?.userData.slice;
    if (slice) {
      cutAmt += ((cutWanted ? 1 : 0) - cutAmt) * 0.07;
      const reach = cake.userData.reach || 1;
      slice.position.set(1.15 * reach * cutAmt, 0.03 * cutAmt, 0.75 * reach * cutAmt); // out to the front-right
      if (slice.userData.plate) slice.userData.plate.visible = cutAmt > 0.35;
      moveSlicePlanes(slice);
    }
    if (anim) {
      const k = Math.min(1, (performance.now() - anim.t0) / anim.ms), e = ease(k);
      camera.position.lerpVectors(anim.fp, anim.tp, e);
      controls.target.lerpVectors(anim.ft, anim.tt, e);
      if (k >= 1) anim = null;
    }
    controls.update(); renderer.render(scene, camera);
  });

  function disposeTree(obj) {
    const seen = new Set();
    obj.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => { if (seen.has(m)) return; seen.add(m); if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); });
    });
  }

  async function update(d) {
    lastDesign = d;
    const myId = ++buildId;
    const font = d.shape === 'number' ? await loadFont().catch(() => null) : null;
    photoImg = d.photoUrl && d.shape !== 'number' ? await loadPhoto(d.photoUrl).catch(() => null) : null;
    figureScene = FIGURE_URL.test(d.figureGlb || '') ? await loadFigure(d.figureGlb).catch(() => null) : null;
    if (document.fonts?.ready) await document.fonts.ready;
    if (disposed || myId !== buildId) return; // a newer update arrived while waiting
    const group = build(d, font);
    if (cutWanted && d.shape !== 'number') makeCut(group, d);
    if (cake) { scene.remove(cake); disposeTree(cake); }
    cake = group; scene.add(cake);
    if (cake.userData.slice) {
      cake.userData.slice.position.set(1.15 * cake.userData.reach * cutAmt, 0, 0.75 * cake.userData.reach * cutAmt);
      moveSlicePlanes(cake.userData.slice);
    }
    const kind = (d.shape === 'number' ? 'number' : 'tiered') + (d.bento ? '-bento' : '');
    const changedKind = kind !== lastKind;
    poses = computePoses();
    if (firstFit) {
      const p = zoomed ? poses.overview : poses.intro;
      camera.position.copy(p.pos); controls.target.copy(p.target); controls.update();
      firstFit = false;
    } else if (changedKind) flyTo(cutWanted ? poses.cut : poses.overview, 900);
    lastKind = kind;
  }
  let lastKind = '';

  // Camera positions for each view, worked out from the size of the current cake
  function computePoses() {
    const box = new THREE.Box3();
    cake.children.forEach((c) => { if (c !== cake.userData.slice) box.expandByObject(c); });
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.y, size.z), top = box.max.y;
    const P = (pos, target) => ({ pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) });
    if (cake.userData.topDown) { // number cakes read best from above
      const o = P([0, r * 1.25, r * 1.05], [0, 0.3, 0.1]);
      return { overview: o, top: P([0, r * 1.1, r * 0.75], [0, 0.3, 0.05]), front: P([0, r * 0.75, r * 1.1], [0, 0.2, 0.3]), side: P([r * 0.8, r * 0.9, r * 0.9], [0, 0.3, 0]), cut: P([r * 0.7, r * 0.6, r * 0.85], [0, 0.25, 0.1]), intro: P([0, r * 3.2, r * 3.4], [0, 0.3, 0]) };
    }
    const reach = cake.userData.reach || r / 2, midY = c.y;
    return {
      overview: P([0, c.y + r * 0.55, r * 2.1 + 1], [0, c.y * 0.85, 0]),
      top: P([0, top + r * 1.05, r * 1.05], [0, top * 0.85, 0]),
      front: P([0, c.y * 0.9, r * 1.45 + 0.5], [0, c.y * 0.7, 0]),
      side: P([r * 1.25, c.y + r * 0.3, r * 1.2], [0, c.y * 0.7, 0]),
      // from the front-left, looking into the opening; the slice sits to the right showing its layers
      cut: P([-reach * 1.2, midY + reach * 1.55, reach * 4.4 + 1], [reach * 0.75, midY * 0.6, reach * 0.45]),
      intro: P([0, c.y + r * 1.8, r * 4.2 + 2], [0, c.y * 0.85, 0]),
    };
  }

  // Clipping planes live in world space, so the slice's planes must follow the slice as it slides out
  function moveSlicePlanes(slice) {
    const { planes, base } = slice.userData;
    if (planes) planes.forEach((p, i) => p.copy(base[i]).translate(slice.position));
  }

  // ---------- cut a slice: clip a wedge out of the cake and make it a separate piece ----------
  function makeCut(g, d) {
    const s = Math.sin(CUT_HALF), c = Math.cos(CUT_HALF);
    const keepCake = [new THREE.Plane(new THREE.Vector3(c, 0, -s), 0), new THREE.Plane(new THREE.Vector3(-c, 0, -s), 0)];
    const keepSlice = keepCake.map((p) => p.clone().negate());
    const slice = new THREE.Group();
    slice.userData.planes = keepSlice; slice.userData.base = keepSlice.map((p) => p.clone());
    const reach = g.userData.reach || 1;
    const clip = (obj, planes, intersection) => obj.traverse((o) => {
      if (!o.material) return;
      const conv = (m) => {
        const n = m.clone();
        if (m.onBeforeCompile) { n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; }
        n.clippingPlanes = planes; n.clipIntersection = intersection; n.clipShadows = true;
        return n;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    const v = new THREE.Vector3(), sz = new THREE.Vector3();
    [...g.children].forEach((ch) => {
      if (ch.userData.noCut || ch.isLight || ch.isSprite) return;
      const box = new THREE.Box3().setFromObject(ch); if (box.isEmpty()) return;
      box.getCenter(v); box.getSize(sz);
      const big = ch.userData.big || Math.max(sz.x, sz.z) > reach * 0.45;
      if (big) { // tiers, rings of beads, drips… → split along the cut
        const copy = ch.clone(true);
        clip(ch, keepCake, true); clip(copy, keepSlice, false);
        slice.add(copy);
      } else { // a single strawberry, candle… goes with whichever piece it sits on
        const ang = Math.atan2(v.x, v.z), rad = Math.hypot(v.x, v.z);
        if (rad > 0.05 && Math.abs(ang) < CUT_HALF) slice.attach(ch);
      }
    });
    // the two cut faces of every tier, showing sponge & filling layers
    (g.userData.tiers || []).forEach((t) => {
      [CUT_HALF, -CUT_HALF].forEach((a) => {
        const L = edgeDist(t, a) - 0.004;
        const mat = new THREE.MeshStandardMaterial({ map: layerTexture(d, 0.05 / L), roughness: 0.85, side: THREE.DoubleSide });
        const geo = new THREE.PlaneGeometry(L, t.h);
        const face = new THREE.Mesh(geo, mat);
        face.rotation.y = a - Math.PI / 2;
        face.position.set(Math.sin(a) * L / 2, t.y0 + t.h / 2, Math.cos(a) * L / 2);
        face.receiveShadow = true;
        g.add(face);
        slice.add(face.clone());
      });
    });
    // a small dessert plate for the slice (shown once it has slid out)
    if (!d.bento) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(reach * 0.62, reach * 0.56, 0.03, 48), new THREE.MeshStandardMaterial({ color: '#fbf8f3', roughness: 0.3 }));
      plate.position.set(0, 0.055, reach * 0.55); plate.castShadow = plate.receiveShadow = true; plate.visible = false;
      slice.add(plate); slice.userData.plate = plate;
    }
    g.add(slice);
    g.userData.slice = slice;
  }

  // ---------- build the whole cake ----------
  function build(d, font) {
    const g = new THREE.Group();
    flames = [];
    const R = rng(42 + (d.tiers || 1) * 7);
    const decos = d.decorations || [];
    const frostCol = col(d.frostingColor, '#ffffff');
    const add = (mesh, shadow = true) => { mesh.castShadow = shadow; mesh.receiveShadow = true; g.add(mesh); return mesh; };
    const std = (c, rough = 0.5, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: rough, ...extra });
    const M = makeModels(std, R, flames);

    if (d.shape === 'number') return buildNumber(d, font, g, R, decos, add, std, M);

    // ---- tiers ----
    const nT = d.bento ? 1 : Math.min(3, Math.max(1, d.tiers || 1));
    const scale = Math.min(1.35, Math.max(0.5, d.scale || 1));
    const shape = d.shape || 'round';
    const base = 1.25 * scale;
    const tiers = [];
    let y = 0.07;
    for (let i = 0; i < nT; i++) {
      const k = Math.pow(0.72, i);
      const h = (nT === 1 ? 0.95 : nT === 2 ? 0.78 : 0.66) * Math.pow(0.9, i) * (d.bento ? 0.75 : 1) * Math.max(0.85, scale);
      const t = { i, shape: i > 0 && shape === 'rect' ? 'square' : shape, h, y0: y, r: base * k };
      t.wx = t.shape === 'rect' ? base * 2.7 * k : base * 1.85 * k;
      t.wz = t.shape === 'rect' ? base * 1.7 * k : base * 1.85 * k;
      if (i > 0 && shape === 'rect') { t.wx = tiers[0].wz * 0.72 * Math.pow(0.85, i - 1); t.wz = t.wx; t.r = t.wx / 2; }
      tiers.push(t); y += h;
    }
    const top = tiers[tiers.length - 1];
    const topY = top.y0 + top.h;
    const reach = Math.max(tiers[0].r, tiers[0].wx / 2, tiers[0].wz / 2);
    g.userData.tiers = tiers; g.userData.reach = reach;

    // ---- plate or bento box ----
    if (d.bento) {
      const kraft = std('#c99a5e', 0.9), kraftD = std('#a67a43', 0.9);
      const bw = reach * 2 + 0.5, bh = 0.32, th = 0.04;
      const box = new THREE.Group(); box.userData.noCut = true;
      const base0 = new THREE.Mesh(new THREE.BoxGeometry(bw, th, bw), kraft); base0.position.y = th / 2; box.add(base0);
      [[0, bw / 2], [0, -bw / 2], [bw / 2, 0], [-bw / 2, 0]].forEach(([x, z]) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(x ? th : bw, bh, x ? bw : th), kraftD); wall.position.set(x, bh / 2, z); box.add(wall);
      });
      const lid = new THREE.Mesh(new THREE.BoxGeometry(bw, th, bw), kraft);
      lid.geometry.translate(0, 0, -bw / 2); lid.position.set(0, bh, -bw / 2); lid.rotation.x = Math.PI * 0.42; box.add(lid);
      box.traverse((m) => { m.castShadow = m.receiveShadow = true; });
      g.add(box);
    } else {
      const plate = add(new THREE.Mesh(new THREE.CylinderGeometry(reach * 1.28, reach * 1.22, 0.07, 80), std('#fbf8f3', 0.3)));
      plate.position.y = 0.035; plate.userData.noCut = true;
    }

    // ---- each tier ----
    const naked = d.frostingType === 'naked' || d.frostingType === 'seminaked';
    tiers.forEach((t) => {
      const mat = naked ? nakedMaterial(d, t.h, d.frostingType === 'seminaked') : frostingMaterial(d);
      let geo = tierGeometry(t), material = mat;
      if (photoImg) ({ geo, material } = photoTier(t, photoImg, d.photoStyle, mat, geo)); // character print
      const mesh = add(new THREE.Mesh(geo, material));
      mesh.position.y = t.y0 + t.h / 2; mesh.userData.big = true;
      if (decos.includes('drip')) drip(t);
      if (decos.includes('sprinkles') && !naked) sprinkles(t);
      if (decos.includes('gold')) goldLeaf(t);
      if (decos.includes('lambeth')) lambeth(t);
      else if (!naked && d.frostingType !== 'mirror') beads(t);
      if (decos.includes('flowers')) flowers(t);
    });

    // ---- fruit & sweets on top: outer ring, middle ring, candles in the centre ----
    const outerTypes = ['strawberry', 'berries', 'cherries', 'truffles', 'meringue'].filter((k) => decos.includes(k));
    const middleTypes = ['macaron', 'kiwi', 'cookies'].filter((k) => decos.includes(k));
    const make = { strawberry: M.strawberry, berries: M.berries, cherries: M.cherry, truffles: M.truffle, meringue: M.meringue, macaron: M.macaron, kiwi: M.kiwi, cookies: M.cookie };
    if (outerTypes.length) ring(top, outerTypes.length > 1 ? 14 : 11, 0.78, (k) => make[outerTypes[k % outerTypes.length]](), false);
    if (middleTypes.length) ring(top, middleTypes.length > 1 ? 8 : 6, outerTypes.length ? 0.47 : 0.62, (k) => make[middleTypes[k % middleTypes.length]](), true);
    if (decos.includes('candles')) ring(top, 3, middleTypes.length ? 0.2 : 0.32, () => M.candle(), false, Math.PI);
    if (decos.includes('topper')) stickSign('Gëzuar!', 'fraunces', '#d4a62a', top, 0.95, 1.6, '#8a6a12');
    if (d.theme && d.theme !== 'none' && THEME_EMOJI[d.theme]) {
      const sp = emojiSprite(THEME_EMOJI[d.theme], col(d.themeColor, '#d62839'), d.age);
      sp.scale.set(0.75, 0.75, 0.75);
      const offX = decos.includes('topper') || d.writing === 'engraved' || figureScene ? -top.r * 0.55 : 0;
      sp.position.set(offX, topY + 0.75, -top.r * 0.15); g.add(sp);
      const stick = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45), std('#d9d2c8', 0.4)));
      stick.position.set(offX, topY + 0.22, -top.r * 0.15);
    }

    // ---- AI figure (Blender model) standing on top ----
    if (figureScene) {
      const fig = placeFigure(Math.min(1.35, Math.max(0.8, top.r * 1.05)));
      const themed = d.theme && d.theme !== 'none' && THEME_EMOJI[d.theme];
      fig.position.set(themed ? top.r * 0.18 : 0, topY, -top.r * 0.05);
      g.add(fig);
    }

    // ---- message ----
    const msg = d.message || '';
    if (msg) {
      const tc = col(d.textColor, null);
      if (d.writing === 'engraved') {
        const gold = d.material === 'gold';
        stickSign(msg, d.font, gold ? '#d4a62a' : '#a0672e', top, decos.includes('topper') ? 1.5 : 1.05, 1.9, gold ? '#8a6a12' : '#5c3a17');
      } else if (d.writing === 'plaque') {
        const pw = Math.min(top.r * 1.3, 1.3), ph = pw * 0.36;
        const plaque = add(new THREE.Mesh(new RoundedBoxGeometry(pw, 0.04, ph, 3, 0.02), std('#4a2c1d', 0.35)));
        plaque.position.set(0, topY + 0.03, -top.r * 0.05);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.94, ph * 0.86), new THREE.MeshBasicMaterial({ map: textCanvas(msg, d.font, tc || '#fff3e0', { w: 1024, h: 360 }), transparent: true }));
        label.rotation.x = -Math.PI / 2; label.position.set(0, topY + 0.052, -top.r * 0.05); g.add(label);
      } else {
        const bottom = tiers[0];
        const lum = new THREE.Color(frostCol), dark = lum.r * 0.3 + lum.g * 0.59 + lum.b * 0.11 > 0.55;
        const tex = textCanvas(msg, d.font, tc || (dark ? '#7b2d43' : '#fff7ef'));
        const tmat = () => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false });
        if (nT > 1 && bottom.shape === 'round') { // around the front of the bottom tier
          const band = new THREE.Mesh(new THREE.CylinderGeometry(bottom.r + 0.012, bottom.r + 0.012, bottom.h * 0.5, 64, 1, true, -0.85, 1.7), tmat());
          band.position.y = bottom.y0 + bottom.h * 0.5; band.userData.big = true; g.add(band);
        } else if (nT > 1 && bottom.shape !== 'heart') {
          const pl = new THREE.Mesh(new THREE.PlaneGeometry(bottom.wx * 0.9, bottom.h * 0.5), tmat());
          pl.position.set(0, bottom.y0 + bottom.h * 0.5, bottom.wz / 2 + 0.01); pl.userData.big = true; g.add(pl);
        } else { // written on top of the cake
          const w = Math.min(top.r * 1.7, (top.shape === 'rect' ? top.wx : top.r * 2) * 0.85);
          const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.25), tmat());
          pl.rotation.x = -Math.PI / 2; pl.position.set(0, topY + 0.006, top.r * (outerTypes.length ? 0.12 : 0.3)); pl.userData.big = true; g.add(pl);
        }
      }
    }
    return g;

    // ---------- decoration helpers (share the closure) ----------
    function ring(t, n, f, makeOne, faceOut, start = 0) {
      const per = perimeter(t, 96);
      const front = per.reduce((best, p, i) => (p.z > per[best].z ? i : best), 0);
      const sizeK = Math.min(1.9, Math.max(1.05, t.r * 1.35)); // toppings grow with the cake
      for (let k = 0; k < n; k++) {
        const idx = (front + Math.round((k / n) * 96 + (start / (Math.PI * 2)) * 96)) % 96;
        const p = per[idx], o = makeOne(k);
        o.scale.setScalar(sizeK);
        o.position.set(p.x * f, t.y0 + t.h, p.z * f);
        o.rotation.y = faceOut ? Math.atan2(p.x, p.z) : R() * Math.PI * 2;
        g.add(o);
      }
    }
    function stickSign(text, fontKey, color, t, height, width, stroke) {
      const topY2 = t.y0 + t.h;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textCanvas(text, fontKey, color, { stroke, w: 1024, h: 280 }) }));
      sp.scale.set(width, width * 0.27, 1); sp.position.set(0, topY2 + height, -t.r * 0.1); g.add(sp);
      [-1, 1].forEach((s) => {
        const st = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, height - 0.1), std(stroke, 0.4)));
        st.position.set(s * width * 0.28, topY2 + (height - 0.1) / 2, -t.r * 0.1);
      });
    }
    function drip(t) {
      const choc = new THREE.MeshPhysicalMaterial({ color: '#4a2c1d', roughness: 0.22, clearcoat: 0.8 });
      const capT = { ...t, h: 0.05, r: t.r * 1.012, wx: t.wx * 1.012, wz: t.wz * 1.012 };
      const cap = add(new THREE.Mesh(tierGeometry(capT), choc)); cap.position.y = t.y0 + t.h + 0.012; cap.userData.big = true;
      const drips = new THREE.Group(); drips.userData.big = true;
      perimeter(t, t.shape === 'heart' ? 46 : 40).forEach((p) => {
        const len = 0.08 + R() * t.h * 0.45;
        const d1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, len, 4, 8), choc);
        d1.position.set(p.x + p.nx * 0.012, t.y0 + t.h - len / 2, p.z + p.nz * 0.012); drips.add(d1);
      });
      g.add(drips);
    }
    function beads(t) {
      const per = perimeter(t, Math.round(t.r * 38));
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 12, 8), frostingMaterial(d), per.length);
      const m4 = new THREE.Matrix4();
      per.forEach((p, k) => { m4.makeTranslation(p.x + p.nx * 0.02, t.y0 + 0.04, p.z + p.nz * 0.02); inst.setMatrixAt(k, m4); });
      inst.castShadow = true; inst.userData.big = true; g.add(inst);
    }
    function sprinkles(t) {
      const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#5e60ce', '#ff8c42', '#ffffff'];
      const geo = new THREE.CapsuleGeometry(0.008, 0.04, 2, 4);
      const per = perimeter(t, 200);
      cols.forEach((c) => {
        const inst = new THREE.InstancedMesh(geo, std(c, 0.5), 60);
        const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
        for (let k = 0; k < 60; k++) {
          let pos;
          const p = per[Math.floor(R() * per.length)];
          if (k % 2) pos = new THREE.Vector3(p.x + p.nx * 0.01, t.y0 + 0.08 + R() * (t.h - 0.12), p.z + p.nz * 0.01);
          else { const f = R() * 0.85; pos = new THREE.Vector3(p.x * f, t.y0 + t.h + 0.008, p.z * f); }
          E.set(R() * 3, R() * 3, R() * 3); Q.setFromEuler(E); m4.compose(pos, Q, new THREE.Vector3(1, 1, 1)); inst.setMatrixAt(k, m4);
        }
        inst.userData.big = true; g.add(inst);
      });
    }
    function goldLeaf(t) {
      const m = new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 1, roughness: 0.25, side: THREE.DoubleSide });
      perimeter(t, 12).forEach((p, k) => {
        if (k % 2) return;
        const leaf = add(new THREE.Mesh(new THREE.CircleGeometry(0.06 + R() * 0.05, 5), m), false);
        leaf.position.set(p.x + p.nx * 0.012, t.y0 + t.h * (0.3 + R() * 0.5), p.z + p.nz * 0.012);
        leaf.lookAt(leaf.position.x + p.nx, leaf.position.y, leaf.position.z + p.nz);
      });
    }
    function lambeth(t) {
      const c = new THREE.Color(frostCol), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
      const pipeCol = '#' + (l > 0.82 ? c.clone().multiplyScalar(0.94) : c.clone().lerp(new THREE.Color('#ffffff'), 0.55)).getHexString();
      const pipe = std(pipeCol, 0.6, { bumpMap: creamBump(), bumpScale: 1.5 });
      const shellGeo = new THREE.SphereGeometry(0.05, 12, 8);
      const per0 = perimeter(t, Math.round(t.r * 34));
      const inst = new THREE.InstancedMesh(shellGeo, pipe, per0.length * 2);
      const m4 = new THREE.Matrix4();
      per0.forEach((p, k) => {
        m4.makeTranslation(p.x + p.nx * 0.01, t.y0 + t.h + 0.01, p.z + p.nz * 0.01); inst.setMatrixAt(k * 2, m4);
        m4.makeTranslation(p.x + p.nx * 0.02, t.y0 + 0.04, p.z + p.nz * 0.02); inst.setMatrixAt(k * 2 + 1, m4);
      });
      inst.castShadow = true; inst.userData.big = true; g.add(inst);
      const segs = Math.max(6, Math.round(t.r * 9)), per = perimeter(t, segs * 8);
      for (let s = 0; s < segs; s++) {
        const a = per[s * 8], b = per[((s + 1) * 8) % per.length], m = per[s * 8 + 4];
        const yTop = t.y0 + t.h * 0.78, sag = t.h * 0.28, off = 0.03;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(a.x + a.nx * off, yTop, a.z + a.nz * off),
          new THREE.Vector3(m.x + m.nx * (off + 0.02), yTop - sag, m.z + m.nz * (off + 0.02)),
          new THREE.Vector3(b.x + b.nx * off, yTop, b.z + b.nz * off),
        ]);
        add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.022, 8), pipe));
        const ros = add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), pipe)); ros.position.set(a.x + a.nx * 0.04, yTop, a.z + a.nz * 0.04);
        const ch = M.cherry(); ch.scale.setScalar(0.6); ch.position.set(a.x + a.nx * 0.07, yTop - 0.1, a.z + a.nz * 0.07); g.add(ch);
      }
    }
    function flowers(t) {
      const cols = ['#f48fb1', '#f06292', '#ffffff'];
      const per = perimeter(t, 24);
      [0, 2, 22].forEach((idx, k) => {
        const p = per[idx], c = cols[k % 3];
        const o = new THREE.Group();
        for (let q = 0; q < 6; q++) {
          const pet = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), std(c, 0.5));
          pet.scale.set(1, 1, 0.45); pet.position.set(Math.cos(q) * 0.055, Math.sin(q) * 0.055, 0); o.add(pet);
        }
        const mid = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), std('#fff59d', 0.5)); mid.position.z = 0.02; o.add(mid);
        o.position.set(p.x + p.nx * 0.05, t.y0 + 0.16, p.z + p.nz * 0.05);
        o.lookAt(o.position.x + p.nx, o.position.y, o.position.z + p.nz);
        g.add(o);
      });
    }
  }

  // ---------- number / letter cake ----------
  function buildNumber(d, font, g, R, decos, add, std, M) {
    g.userData.topDown = true;
    const text = String(d.shapeText || '1').toUpperCase().replace('Ë', 'E').replace('Ç', 'C').replace(/[^0-9A-Z]/g, '').slice(0, 2) || '1';
    const board = add(new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.06, 2.6, 3, 0.02), std('#e6e1da', 0.3, { metalness: 0.4 })));
    board.position.y = 0.03;
    if (!font) return g;
    const size = text.length === 1 ? 2.3 : 1.85, layer = 0.3;
    // sponge sides with a real crumb texture
    const spongeTex = keepTex('sp' + d.spongeColor, () => { const cv = makeCanvas(256, 256); paintSponge(cv.getContext('2d'), 0, 0, 256, 256, col(d.spongeColor, '#e3b57a'), rng(4)); const t = canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
    const sponge = new THREE.MeshStandardMaterial({ map: spongeTex, roughness: 0.9 });
    const kissMat = frostingMaterial(d);
    const makeLayer = (y) => {
      const geo = new TextGeometry(text, { font, size, height: layer, depth: layer, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
      geo.rotateX(-Math.PI / 2); geo.computeBoundingBox();
      const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      const m = add(new THREE.Mesh(geo, sponge)); m.position.y = y; m.updateMatrixWorld(true); return m;
    };
    const lower = makeLayer(0.06);
    const upper = makeLayer(0.06 + layer + 0.13);
    // pipe cream "kisses" onto each layer by casting rays down onto the letters
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const kissGeo = new THREE.ConeGeometry(0.075, 0.13, 14); kissGeo.translate(0, 0.065, 0);
    const kissBall = new THREE.SphereGeometry(0.075, 14, 10);
    const box = new THREE.Box3().setFromObject(upper);
    const hits = [];
    [lower, upper].forEach((mesh, li) => {
      const pts = [];
      for (let x = box.min.x + 0.07; x < box.max.x; x += 0.15) for (let z = box.min.z + 0.07; z < box.max.z; z += 0.15) {
        ray.set(new THREE.Vector3(x + (li ? 0.07 : 0), 5, z), down);
        const hit = ray.intersectObject(mesh)[0];
        if (hit && hit.face && hit.face.normal.y > 0.5) pts.push(hit.point);
      }
      const inst = new THREE.InstancedMesh(kissBall, kissMat, Math.max(1, pts.length)), inst2 = new THREE.InstancedMesh(kissGeo, kissMat, Math.max(1, pts.length));
      const m4 = new THREE.Matrix4();
      pts.forEach((p, k) => { m4.makeTranslation(p.x, p.y + 0.05, p.z); inst.setMatrixAt(k, m4); m4.makeTranslation(p.x, p.y + 0.07, p.z); inst2.setMatrixAt(k, m4); });
      inst.count = inst2.count = pts.length; inst.castShadow = inst2.castShadow = true;
      g.add(inst, inst2);
      if (li === 1) hits.push(...pts);
    });
    // fruit & sweets on random cream spots
    const pick = () => hits[Math.floor(R() * hits.length)];
    const place = (o) => { const p = pick(); if (!p) return; o.position.set(p.x, p.y + 0.13, p.z); o.rotation.y = R() * 6; g.add(o); };
    const many = (fn, n) => { for (let k = 0; k < n; k++) place(fn()); };
    if (decos.includes('strawberry')) many(M.strawberry, 5);
    if (decos.includes('berries')) many(M.berries, 4);
    if (decos.includes('cherries')) many(M.cherry, 4);
    if (decos.includes('kiwi')) many(M.kiwi, 3);
    if (decos.includes('truffles')) many(M.truffle, 4);
    if (decos.includes('meringue')) many(M.meringue, 5);
    if (decos.includes('cookies')) many(M.cookie, 2);
    if (decos.includes('macaron')) many(M.macaron, 3);
    if (decos.includes('candles')) many(M.candle, 2);
    if (decos.includes('flowers')) many(() => { const o = new THREE.Group(); for (let q = 0; q < 6; q++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std('#f48fb1', 0.5)); p.scale.set(1, 0.45, 1); p.position.set(Math.cos(q) * 0.055, 0, Math.sin(q) * 0.055); o.add(p); } return o; }, 4);
    if (decos.includes('sprinkles')) {
      const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#5e60ce', '#ff8c42'];
      const geo = new THREE.CapsuleGeometry(0.008, 0.04, 2, 4), m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      cols.forEach((c) => {
        const inst = new THREE.InstancedMesh(geo, std(c, 0.5), 40);
        for (let k = 0; k < 40; k++) {
          const p = pick(); if (!p) break;
          E.set(R() * 3, R() * 3, R() * 3); Q.setFromEuler(E);
          m4.compose(new THREE.Vector3(p.x + (R() - 0.5) * 0.12, p.y + 0.13 + R() * 0.03, p.z + (R() - 0.5) * 0.12), Q, new THREE.Vector3(1, 1, 1));
          inst.setMatrixAt(k, m4);
        }
        g.add(inst);
      });
    }
    if (decos.includes('gold')) many(() => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.07, 5), new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 1, roughness: 0.25, side: THREE.DoubleSide })); l.rotation.x = -Math.PI / 2.4; return l; }, 8);
    if (figureScene && hits.length) { // AI figure standing in the middle of the number
      const c = hits.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / hits.length);
      const near = hits.reduce((b, p) => (p.distanceTo(c) < b.distanceTo(c) ? p : b), hits[0]);
      const fig = placeFigure(0.95); fig.position.set(near.x, near.y + 0.12, near.z); g.add(fig);
    }
    if (d.message) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.5), new THREE.MeshBasicMaterial({ map: textCanvas(d.message, d.font, col(d.textColor, '#7b2d43')), transparent: true }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.065, 1.05); g.add(pl);
    }
    return g;
  }

  // A copy of the Blender figure, `height` units tall, standing at y = 0 (stays whole when the cake is cut)
  function placeFigure(height) {
    const fig = figureScene.clone(true);
    const box = new THREE.Box3().setFromObject(fig), size = box.getSize(new THREE.Vector3());
    const k = height / Math.max(size.y, 1e-3);
    fig.scale.multiplyScalar(k);
    const wrap = new THREE.Group();
    fig.position.y -= box.min.y * k;
    wrap.add(fig);
    wrap.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    wrap.userData.noCut = true;
    return wrap;
  }

  return {
    update,
    // the intro zoom: fly from far away into the cake
    zoomIn() { zoomed = true; if (poses) flyTo(cutWanted ? poses.cut : poses.overview, 1900); },
    // move the camera to the view that suits the current design step
    focus(view) {
      if (!poses || !zoomed) return;
      controls.autoRotate = view === 'overview';
      flyTo(poses[view] || poses.overview);
    },
    // cut a slice out (or put it back) to show the layers inside
    async setCut(on, { instant = false } = {}) {
      if (instant) cutAmt = on ? 1 : 0;
      if (on === cutWanted) return;
      cutWanted = on;
      if (on && lastDesign && lastDesign.shape !== 'number' && !cake?.userData.slice) await update(lastDesign);
    },
    isCut: () => cutWanted,
    resetView() { controls.autoRotate = true; if (poses) flyTo(cutWanted ? poses.cut : poses.overview, 900); },
    snapshot() { return renderer.domElement.toDataURL('image/png'); },
    dispose() {
      disposed = true; renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose();
      if (cake) disposeTree(cake); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
