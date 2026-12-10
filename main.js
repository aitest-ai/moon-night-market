import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { STALLS, FOODS, FILL_NAMES, SHOP_NAMES, initUI, ui } from './ui.js';

const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const lerpAngle = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * Math.min(1, k); };
const isTouch = matchMedia('(pointer:coarse)').matches;

/* ---------------- 畫質 ---------------- */
let HIGH = !isTouch;
try { const q = localStorage.getItem('nm_quality'); if (q) HIGH = q === 'high'; } catch (e) { }

/* ---------------- 渲染器 ---------------- */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, HIGH ? 2 : 1.25));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#07060d');
scene.fog = new THREE.FogExp2('#120d1c', 0.028);
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 250);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight('#6b5a8f', '#2a1c12', 0.35));

const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: HIGH ? 4 : 0 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.45, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  ui.mgResize && ui.mgResize();
}
addEventListener('resize', resize);

/* ---------------- 載入 ---------------- */
const manager = new THREE.LoadingManager();
const bar = $('#loadBar'), loadTxt = $('#loadTxt');
const gltfLoader = new GLTFLoader(manager);
const CHAR_NAMES = ['uncle', 'auntie', 'youngm', 'youngf', 'midm', 'sportf', 'grandma', 'studentm', 'greenm', 'yellowf', 'kid'];
function b64ToBytes(b64) {
  const bin = atob(b64), n = bin.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function makeGLB(json, bin) {
  const enc = new TextEncoder();
  let js = enc.encode(JSON.stringify(json));
  const jpad = (4 - js.length % 4) % 4, bpad = (4 - bin.length % 4) % 4;
  const total = 12 + 8 + js.length + jpad + 8 + bin.length + bpad;
  const buf = new ArrayBuffer(total), dv = new DataView(buf), u8 = new Uint8Array(buf);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, js.length + jpad, true); dv.setUint32(16, 0x4E4F534A, true);
  u8.set(js, 20); for (let i = 0; i < jpad; i++) u8[20 + js.length + i] = 0x20;
  let o = 20 + js.length + jpad;
  dv.setUint32(o, bin.length + bpad, true); dv.setUint32(o + 4, 0x004E4942, true);
  u8.set(bin, o + 8);
  return buf;
}
// 下載進度（位元組）
const prog = { loaded: 0, total: 0 };
function showProgress(label) {
  const p = prog.total ? prog.loaded / prog.total : 0;
  bar.style.width = Math.min(100, p * 100).toFixed(1) + '%';
  loadTxt.textContent = `${label} ${Math.round(p * 100)}%`;
}
async function fetchText(url, label, estimate) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) throw new Error(`${url} 回應 ${res.status}`);
      const len = +res.headers.get('content-length') || estimate || 0;
      prog.total += len;
      if (!res.body || !res.body.getReader) { const t = await res.text(); prog.loaded += len; showProgress(label); return t; }
      const reader = res.body.getReader(); const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        chunks.push(value); got += value.length; prog.loaded += value.length; if (got > len) prog.total += value.length;
        showProgress(label);
      }
      const all = new Uint8Array(got); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      return new TextDecoder().decode(all);
    } catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 600 * (attempt + 1))); }
  }
  throw lastErr;
}
async function loadModel(url, label, estimate) {
  const text = await fetchText(url, label, estimate);
  const j = JSON.parse(text);
  let bin = new Uint8Array(0);
  if (j.buffers && j.buffers[0] && j.buffers[0].uri && j.buffers[0].uri.startsWith('data:')) {
    const uri = j.buffers[0].uri; bin = b64ToBytes(uri.slice(uri.indexOf(',') + 1));
    delete j.buffers[0].uri; j.buffers[0].byteLength = bin.length;
  }
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  return new Promise((res, rej) => gltfLoader.parse(makeGLB(j, bin), base, res, rej));
}

const P = {}; // 具名位置
const signMeshes = [];
const lanterns = [];
let water = null, poolCenter = null;

async function loadWorld() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const eq = await new THREE.TextureLoader(manager).loadAsync('a/night_env.png');
  eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.SRGBColorSpace;
  const env = pmrem.fromEquirectangular(eq).texture; eq.dispose();
  scene.environment = env;

  const parts = await Promise.all([loadModel('a/env.json', '載入街道', 6e6), loadModel('a/stalls.json', '載入街道', 12e6)]);
  const root = new THREE.Group(); root.add(parts[0].scene, parts[1].scene);
  root.updateMatrixWorld(true);
  // 收集具名空物件
  root.traverse(o => {
    const n = o.name;
    if (/^(Front|Boss|Light|Top|Pool)_/.test(n) || /^(LB|LanternLight|WinLight)/.test(n)) {
      const v = new THREE.Vector3(); o.getWorldPosition(v);
      const key = n.replace(/_\d+$/, '').replace(/\d+$/, '');
      (P[key] = P[key] || []).push({ name: n, pos: v, obj: o });
      if (/^(Front|Boss|Top|Light)_/.test(n)) P[n.replace(/(\D)\d+$/, '$1')] = { pos: v, obj: o };
    }
  });
  // 材質調整
  root.traverse(o => {
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      m.envMapIntensity = 0.55;
      if (/Asphalt/.test(m.name)) { m.envMapIntensity = 1.4; m.roughness = 0.75; }
      if (/Stainless|FrameSteel/.test(m.name)) m.envMapIntensity = 1.0;
      if (/BULB|TUBE/.test(m.name)) m.emissiveIntensity *= 0.3;
      if (/LANTERN/.test(m.name)) m.emissiveIntensity *= 0.35;
      if (/COALS|EMBER/.test(m.name)) m.emissiveIntensity *= 0.5;
      if (m.transparent) m.depthWrite = false;
      if (/WIN_LIT/.test(m.name)) m.emissiveIntensity *= 0.55;
      if (/WallTile/.test(m.name)) m.color.setScalar(0.72);
    }
  });
  // 特殊物件：招牌、水面、燈籠（不合併）
  const keep = new Set();
  root.traverse(o => {
    if (/^Lantern/.test(o.name) && !o.isMesh) { lanterns.push({ g: o, ph: Math.random() * 6 }); o.traverse(c => keep.add(c)); }
    if (o.isMesh && /^(Sign|Price|HSign|VSign)_/.test(o.name)) { signMeshes.push(o); keep.add(o); }
    if (o.isMesh && /^Water_goldfish/.test(o.name)) { water = o; keep.add(o); }
  });
  mergeStatic(root, keep);
  scene.add(root);
  makeSigns();
  makeWater();
  makeLights();
  makeSteam();
}

function mergeStatic(root, keep) {
  const groups = new Map();
  const remove = [];
  root.traverse(o => {
    if (!o.isMesh || keep.has(o) || o.isSkinnedMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let g = o.geometry;
    const sets = mats.length > 1 && g.groups.length ? g.groups.map(gr => ({ start: gr.start, count: gr.count, m: mats[gr.materialIndex] })) : [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, m: mats[0] }];
    for (const s of sets) {
      let sub = g;
      if (sets.length > 1) {
        sub = new THREE.BufferGeometry();
        for (const k in g.attributes) sub.setAttribute(k, g.attributes[k]);
        const idx = g.index.array.slice(s.start, s.start + s.count);
        sub.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      const c = sub.clone(); c.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k);
      if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
      if (!c.attributes.normal) c.computeVertexNormals();
      if (!c.index) { const a = new Uint32Array(c.attributes.position.count); for (let i = 0; i < a.length; i++) a[i] = i; c.setIndex(new THREE.BufferAttribute(a, 1)); }
      const key = s.m.uuid;
      if (!groups.has(key)) groups.set(key, { m: s.m, geos: [] });
      groups.get(key).geos.push(c);
    }
    remove.push(o);
  });
  for (const o of remove) o.parent && o.parent.remove(o);
  const merged = new THREE.Group(); merged.name = 'Merged';
  for (const { m, geos } of groups.values()) {
    const g = BGU.mergeGeometries(geos, false);
    if (!g) continue;
    const mesh = new THREE.Mesh(g, m);
    mesh.matrixAutoUpdate = false;
    merged.add(mesh);
  }
  root.add(merged);
  console.log('merged draw calls', merged.children.length);
}

/* ---------------- 招牌 ---------------- */
const SIGN_FONT = '"Noto Serif TC", serif';
function fitFont(g, text, max, size, family, weight) { let s = size; g.font = `${weight} ${s}px ${family}`; while (g.measureText(text).width > max && s > 12) { s -= 2; g.font = `${weight} ${s}px ${family}`; } return s; }
const redraws = [];
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  redraws.push(() => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; }); return t;
}
function neonSign(text, bg, fg, glow, w = 1024, h = 192) {
  return canvasTex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg); gr.addColorStop(1, shadeHex(bg, 0.6));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = glow; g.lineWidth = 6; g.globalAlpha = 0.9; g.strokeRect(12, 12, w - 24, h - 24); g.globalAlpha = 1;
    fitFont(g, text, w - 120, h * 0.62, SIGN_FONT, 900); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = glow; g.shadowBlur = 30; g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 6);
    g.shadowBlur = 10; g.fillText(text, w / 2, h / 2 + 6);
  });
}
function vertSign(text, bg, fg) {
  const n = [...text].length;
  return canvasTex(160, 160 * n + 60, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 118px ${SIGN_FONT}`;
    g.shadowColor = fg; g.shadowBlur = 24; g.fillStyle = '#fff';
    [...text].forEach((ch, i) => g.fillText(ch, w / 2, 90 + i * 160));
  });
}
function priceBoard(lines, sub) {
  return canvasTex(1024, 232, (g, w, h) => {
    g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3261e'; fitFont(g, lines, w - 80, 110, SIGN_FONT, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lines, w / 2, h / 2 - 22);
    g.fillStyle = '#2a1712'; g.font = '700 48px "LXGW WenKai TC", serif'; g.fillText(sub, w / 2, h / 2 + 66);
  });
}
function shadeHex(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`; }
const NEON = [['#14060a', '#ffe0d8', '#ff3a2a'], ['#06121e', '#d8f4ff', '#22c7ff'], ['#140a1e', '#efe0ff', '#a066ff'], ['#101a06', '#eaffd0', '#6bff4a'], ['#1e1206', '#fff0c8', '#ffb000'], ['#1e061a', '#ffd6f0', '#ff3fb4']];
function signMat(tex, k = 1.0) {
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  m.color.setScalar(k); return m;
}
function planarUV(g) {
  // Blender 平面（XY）匯出後在 glTF 的 XZ 平面：u 沿 x，v 沿 -z
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position;
  const rx = b.max.x - b.min.x || 1, rz = b.max.z - b.min.z || 1, ry = b.max.y - b.min.y || 1;
  const uv = new Float32Array(p.count * 2);
  const useY = rz < ry * 0.1; // 少數情況平面落在 XY
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - b.min.x) / rx;
    uv[i * 2 + 1] = useY ? (p.getY(i) - b.min.y) / ry : (b.max.z - p.getZ(i)) / rz;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function makeSigns() {
  let hi = 0;
  for (const m of signMeshes) {
    const n = m.name;
    let tex = null, k = 1.25;
    if (n.startsWith('Sign_arch')) tex = neonSign('月光夜市', '#2a0808', '#fff1ec', '#ff4a3a');
    else if (n.startsWith('Sign_fill')) { const kind = n.split('_')[2]; const nm = FILL_NAMES[kind] || '小攤'; tex = neonSign(nm, ...pick(NEON)); }
    else if (n.startsWith('Sign_')) { const id = n.slice(5); const s = STALLS.find(x => x.id === id); if (s) tex = neonSign(s.name, ...s.sign); }
    else if (n.startsWith('Price_')) {
      const id = n.slice(6); const s = STALLS.find(x => x.id === id);
      if (s) tex = priceBoard(s.type === 'food' ? `${s.item}  $${s.price}` : `一次 $${s.price}`, s.type === 'food' ? '現點現做' : '獎金現場發');
      else { const kind = (n.split('_')[2] || ''); tex = priceBoard(FILL_NAMES[kind] || '歡迎參觀', '慢慢看・不用客氣'); }
      k = 0.75;
    }
    else if (n.startsWith('HSign_')) { tex = neonSign(SHOP_NAMES[hi++ % SHOP_NAMES.length], '#f4efe4', '#9a1b1b', '#ffffff'); k = 0.6; }
    else if (n.startsWith('VSign_')) { const txt = n.split('_').slice(2).join('').replace(/\d+$/, '') || '旅社'; const c = pick(NEON); tex = vertSign(txt, '#120a18', c[2]); k = 1.2; }
    if (!tex) continue;
    planarUV(m.geometry);
    // Blender 平面轉過來後 UV 需水平翻轉的情形
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 1;
    m.material = signMat(tex, k);
  }
  const allText = STALLS.map(s => s.name + (s.item || '')).join('') + '月光夜市現點現做獎金現場發一次慢慢看不用客氣歡迎參觀$0123456789' + Object.values(FILL_NAMES).join('') + SHOP_NAMES.join('') + '冰果室鐘錶眼鏡中藥行當舖刻印旅社卡拉OK藥局電器行牙科補習班銀樓';
  Promise.all([document.fonts.load(`900 80px "Noto Serif TC"`, allText), document.fonts.load(`700 40px "LXGW WenKai TC"`, allText)]).then(() => redraws.forEach(f => f())).catch(() => { });
}

/* ---------------- 水面與金魚 ---------------- */
const tubFish = [];
function makeWater() {
  if (!water) return;
  const nc = document.createElement('canvas'); nc.width = nc.height = 256; const g = nc.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const a = Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * 0.5 + Math.sin(y * 0.13 + x * 0.05) * 0.5;
    const b = Math.cos(y * 0.1 + Math.sin(x * 0.09) * 2) * 0.5 + Math.cos(x * 0.12 - y * 0.04) * 0.5;
    const i = (y * 256 + x) * 4; img.data[i] = 128 + a * 50; img.data[i + 1] = 128 + b * 50; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(3, 1.5);
  water.material = new THREE.MeshPhysicalMaterial({ color: '#1d6fb5', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.62, normalMap: nt, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.6, depthWrite: false });
  water.userData.nt = nt;
  const wp = new THREE.Vector3(); water.getWorldPosition(wp);
  const q = new THREE.Quaternion(); water.getWorldQuaternion(q);
  const fishGeo = new THREE.SphereGeometry(0.05, 12, 8); fishGeo.scale(0.45, 0.35, 1);
  const tailGeo = new THREE.ConeGeometry(0.035, 0.06, 8); tailGeo.rotateX(-Math.PI / 2); tailGeo.translate(0, 0, -0.065); tailGeo.scale(1, 0.25, 1);
  const cols = ['#ff6a1f', '#ff3a2c', '#ff8a2a', '#1e1a1a', '#f4ede2', '#ffd23a'];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.35, emissive: cols[i % cols.length], emissiveIntensity: 0.12 });
    const f = new THREE.Group(); f.add(new THREE.Mesh(fishGeo, m)); const tail = new THREE.Mesh(tailGeo, m); f.add(tail);
    scene.add(f);
    tubFish.push({ f, tail, a: rand(0, TAU), r: rand(0.2, 0.65), cx: rand(-1.1, 1.1), sp: rand(0.4, 0.9) * (Math.random() < 0.5 ? -1 : 1), base: wp.clone(), q });
  }
}

/* ---------------- 燈光 ---------------- */
const stallLights = [];
function makeLights() {
  const add = (pos, col, I, d) => { const l = new THREE.PointLight(col, I, d, 2); l.position.copy(pos); scene.add(l); return l; };
  const keys = Object.keys(P).filter(k => /^Light_/.test(k) && !Array.isArray(P[k]));
  let n = 0;
  for (const k of keys) {
    const isFill = /fill/.test(k);
    if (!HIGH && (isFill || n % 2)) { n++; continue; }
    stallLights.push(add(P[k].pos, '#ffd2a0', isFill ? 1.2 : 1.9, 8));
    n++;
  }
  // 燈籠下方的紅光
  (P.LanternLight || []).forEach((p, i) => { if (HIGH && i % 2 === 0) add(p.pos, '#ff5a2a', 1.2, 6); });
  // 街口與街尾
  add(new THREE.Vector3(0, 5, 30), '#ffb070', 5, 16);
  add(new THREE.Vector3(0, 5, -34), '#ffb070', 5, 16);
}

/* ---------------- 濕地水窪 ---------------- */
function makePuddles() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const am = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshStandardMaterial({ color: '#15131c', roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.55, alphaMap: am, envMapIntensity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let i = 0; i < 16; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat);
    p.rotation.x = -Math.PI / 2; p.scale.set(rand(0.6, 1.6), rand(0.4, 1.0), 1); p.rotation.z = rand(0, 3);
    p.position.set(rand(-2.4, 2.4), 0.012, rand(-30, 28)); scene.add(p);
  }
}

/* ---------------- 蒸氣與煙 ---------------- */
const steams = [];
function makeSteam() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  for (const id of ['chicken', 'oyster', 'tofu', 'pepper', 'sausage', 'corn', 'sweet']) {
    const t = P['Top_' + id]; if (!t) continue;
    const smoky = id === 'sausage' || id === 'corn';
    for (let i = 0; i < 7; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: smoky ? '#bdb6ae' : '#ffffff', transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(m); scene.add(s);
      steams.push({ s, base: t.pos.clone(), ph: i / 7, sp: rand(0.25, 0.4), dx: rand(-0.4, 0.4), smoky });
    }
  }
}

/* ---------------- 人物 ---------------- */
const CHAR = {};
const npcs = [], bosses = [];
const FIRST_CHARS = ['uncle', 'auntie', 'youngm', 'youngf'];
function prepChar(g) {
  g.scene.traverse(o => {
    if (o.isMesh) {
      o.frustumCulled = false;
      const m = o.material; m.envMapIntensity = 0.35;
      if (/eyebrow|eyelash/.test(m.name)) { m.transparent = true; m.depthWrite = false; }
      if (/short|long|bob|ponytail/.test(m.name)) { m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide; }
    }
  });
}
async function loadChars(names, label) {
  await Promise.all(names.map(async n => {
    try { const g = await loadModel(`a/char_${n}.json`, label, 3e6); prepChar(g); CHAR[n] = g; }
    catch (e) { console.warn('人物載入失敗，略過', n, e); }
  }));
}
function spawn(name) {
  const g = CHAR[name]; const o = SkeletonUtils.clone(g.scene);
  const mixer = new THREE.AnimationMixer(o);
  const acts = {};
  for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
  scene.add(o);
  return { o, mixer, acts, cur: null };
}
function play(ch, name, fade = 0.3) {
  const a = ch.acts[name]; if (!a || ch.cur === a) return;
  a.reset().play(); if (ch.cur) ch.cur.crossFadeTo(a, fade, false); a.setEffectiveWeight(1);
  ch.cur = a;
}
const BOSS_FOR = { chicken: 'grandma', oyster: 'midm', goldfish: 'greenm', boba: 'youngf', tofu: 'uncle', rings: 'studentm', pepper: 'uncle', sausage: 'midm', balloon: 'sportf', corn: 'greenm', sweet: 'auntie', candy: 'yellowf' };
function placeCharacters() {
  // 老闆
  for (const k of Object.keys(P)) {
    if (!/^Boss_/.test(k) || Array.isArray(P[k])) continue;
    const id = k.slice(5);
    const isFill = /^fill/.test(id);
    if (isFill && !HIGH) continue;
    let who = BOSS_FOR[id] || pick(['auntie', 'uncle', 'grandma', 'midm', 'youngm', 'yellowf']);
    if (!CHAR[who]) who = pick(Object.keys(CHAR));
    const ch = spawn(who);
    const p = P[k].pos; ch.o.position.set(p.x, 0, p.z);
    const f = P['Front_' + id].pos;
    ch.o.rotation.y = Math.atan2(f.x - p.x, f.z - p.z);
    const s = STALLS.find(x => x.id === id);
    play(ch, s && s.type === 'food' ? 'Cook' : (s ? 'Idle' : (Math.random() < 0.5 ? 'Idle' : 'Cook')), 0);
    ch.mixer.update(Math.random() * 3);
    ch.id = id; ch.home = ch.o.rotation.y;
    bosses.push(ch);
  }
  addWalkers(HIGH ? 12 : 8);
}
const MAX_WALKERS = HIGH ? 26 : 12;
function addWalkers(count) {
  const avail = Object.keys(CHAR);
  for (let i = 0; i < count && npcs.length < MAX_WALKERS; i++) {
    const who = avail[(npcs.length + i) % avail.length];
    const ch = spawn(who);
    const n = { ch, x: rand(-2.2, 2.2), z: rand(-30, 27), tx: 0, tz: 0, sp: rand(0.95, 1.25) * (who === 'kid' ? 1.1 : who === 'grandma' ? 0.75 : 1), wait: 0, stall: null };
    pickTarget(n);
    ch.o.position.set(n.x, 0, n.z);
    play(ch, 'Walk', 0); ch.mixer.update(Math.random());
    ch.acts.Walk && (ch.acts.Walk.timeScale = n.sp * 1.05);
    npcs.push(n);
  }
}
const fronts = () => Object.keys(P).filter(k => /^Front_/.test(k) && !Array.isArray(P[k])).map(k => P[k].pos);
function pickTarget(n) {
  if (Math.random() < 0.4) { const f = pick(fronts()); n.stall = f; n.tx = f.x * 0.75; n.tz = f.z + rand(-0.8, 0.8); }
  else { n.stall = null; n.tx = rand(-2.3, 2.3); n.tz = rand(-31, 28); }
}

/* ---------------- 操作 ---------------- */
const player = { x: 0, z: 31.5, yaw: 0, pitch: 0.02, bob: 0 };
const keys = {};
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && ui.started && !ui.panel) e.preventDefault();
  keys[e.code] = true;
  if ((e.code === 'KeyE' || (e.key || '').toLowerCase() === 'e') && ui.started && !ui.panel && near) ui.interact(near.id);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let lookId = null, joyId = null, lastX = 0, lastY = 0, joyCx = 0, joyCy = 0; const joyV = { x: 0, y: 0 };
canvas.addEventListener('pointerdown', e => {
  if (!ui.started || ui.panel) return; canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && joyId === null) {
    joyId = e.pointerId; joyCx = e.clientX; joyCy = e.clientY; const j = $('#joy'); j.hidden = false; j.style.left = (joyCx - 60) + 'px'; j.style.top = (joyCy - 60) + 'px'; j.style.bottom = 'auto';
  } else if (lookId === null) { lookId = e.pointerId; lastX = e.clientX; lastY = e.clientY; }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === lookId) { const s = e.pointerType === 'touch' ? 0.006 : 0.0042; player.yaw -= (e.clientX - lastX) * s; player.pitch = clamp(player.pitch + (e.clientY - lastY) * s * 0.8, -0.9, 0.8); lastX = e.clientX; lastY = e.clientY; }
  else if (e.pointerId === joyId) { let dx = e.clientX - joyCx, dy = e.clientY - joyCy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } joyV.x = dx / m; joyV.y = dy / m; $('#joyKnob').style.transform = `translate(${dx}px,${dy}px)`; }
});
function endPtr(e) { if (e.pointerId === lookId) lookId = null; if (e.pointerId === joyId) { joyId = null; joyV.x = joyV.y = 0; $('#joyKnob').style.transform = ''; resetJoy(); } }
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
function resetJoy() { const j = $('#joy'); j.style.left = ''; j.style.top = ''; j.style.bottom = ''; j.hidden = !isTouch; }

/* ---------------- 主迴圈 ---------------- */
let near = null, talker = null, lastTalker = null, lineTimer = 0, lineIdx = 0;
const clock = new THREE.Clock(); let T = 0;
const tmp = new THREE.Vector3();
const STREET = { xHalf: 2.7, zMin: -33, zMax: 33 };
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05); T += dt;
  if (ui.panel === 'game') { ui.mgTick(dt); return; }
  if (ui.started && !ui.panel) {
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
    if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
    if (keys.ArrowLeft) player.yaw += dt * 1.8; if (keys.ArrowRight) player.yaw -= dt * 1.8;
    mx += joyV.x; mz -= joyV.y;
    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.8 : 2.6) * Math.min(1, len) / Math.max(1, len);
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      player.x += (-sy * mz + cy * mx) * sp * dt; player.z += (-cy * mz - sy * mx) * sp * dt; player.bob += dt * 8.5 * Math.min(1, len);
    }
    player.x = clamp(player.x, -STREET.xHalf, STREET.xHalf); player.z = clamp(player.z, STREET.zMin, STREET.zMax);
  }
  if (!ui.started) player.yaw = Math.sin(T * 0.1) * 0.22;
  camera.position.set(player.x, 1.62 + Math.sin(player.bob) * 0.03, player.z);
  camera.rotation.y = player.yaw; camera.rotation.x = -player.pitch;

  // 路人
  for (const n of npcs) {
    const ch = n.ch;
    if (n.wait > 0) {
      n.wait -= dt; play(ch, 'Idle', 0.4);
      if (n.stall) ch.o.rotation.y = lerpAngle(ch.o.rotation.y, Math.atan2((n.stall.x > 0 ? 6 : -6) - n.x, 0), dt * 3);
      if (n.wait <= 0) pickTarget(n);
    } else {
      const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
      if (d < 0.35) { if (n.stall) n.wait = rand(4, 9); else if (Math.random() < 0.25) n.wait = rand(2, 4); else pickTarget(n); }
      else {
        play(ch, 'Walk', 0.35);
        let vx = dx / d * n.sp, vz = dz / d * n.sp;
        const px = n.x - player.x, pz = n.z - player.z, pd = Math.hypot(px, pz); if (pd < 1.2) { vx += px / pd * 1.4; vz += pz / pd * 1.4; }
        for (const o of npcs) { if (o === n) continue; const ox = n.x - o.x, oz = n.z - o.z, od = ox * ox + oz * oz; if (od < 0.6 && od > 1e-4) { const k = 1 / Math.sqrt(od); vx += ox * k * 0.5; vz += oz * k * 0.5; } }
        n.x = clamp(n.x + vx * dt, -3.0, 3.0); n.z = clamp(n.z + vz * dt, -32, 30);
        ch.o.rotation.y = lerpAngle(ch.o.rotation.y, Math.atan2(vx, vz), dt * 5);
      }
    }
    ch.o.position.set(n.x, 0, n.z);
    const dist = Math.hypot(n.x - player.x, n.z - player.z);
    ch.o.visible = dist < 40;
    if (ch.o.visible) ch.mixer.update(dist < 18 ? dt : dt);
  }
  for (const b of bosses) {
    const dist = Math.hypot(b.o.position.x - player.x, b.o.position.z - player.z);
    b.o.visible = dist < 40;
    if (b.o.visible) b.mixer.update(dt);
  }
  for (const l of lanterns) l.g.rotation.x = Math.sin(T * 1.1 + l.ph) * 0.05;
  if (water && water.userData.nt) { water.userData.nt.offset.x = T * 0.02; water.userData.nt.offset.y = T * 0.013; }
  for (const f of tubFish) {
    f.a += f.sp * dt; const lx = f.cx + Math.cos(f.a) * f.r, ly = Math.sin(f.a) * f.r * 0.55;
    tmp.set(lx, ly, -0.09).applyQuaternion(f.q).add(f.base); f.f.position.copy(tmp);
    f.f.rotation.y = Math.atan2(-Math.sin(f.a) * f.sp, Math.cos(f.a) * f.sp) + (f.sp > 0 ? 0 : Math.PI);
    f.f.lookAt(tmp.clone().add(new THREE.Vector3(-Math.sin(f.a) * Math.sign(f.sp), 0, Math.cos(f.a) * Math.sign(f.sp) * 0.55).applyQuaternion(f.q)));
    f.tail.rotation.y = Math.sin(T * 12 + f.a * 3) * 0.5;
  }
  for (const st of steams) {
    const k = (T * st.sp + st.ph) % 1;
    st.s.position.set(st.base.x + st.dx * 0.3 + Math.sin(T + st.ph * 6) * 0.1, st.base.y + 0.1 + k * 1.3, st.base.z + st.dx * 0.2);
    st.s.material.opacity = Math.sin(k * Math.PI) * (st.smoky ? 0.22 : 0.16);
    st.s.scale.setScalar(0.25 + k * 0.9);
  }

  // 互動提示
  near = null; let best = 2.4;
  if (ui.started && !ui.panel) for (const s of STALLS) { const f = P['Front_' + s.id]; if (!f) continue; const d = Math.hypot(f.pos.x - player.x, f.pos.z - player.z); if (d < best) { best = d; near = s; } }
  ui.setPrompt(near);
  // 老闆說話
  talker = null; let td = 6;
  if (ui.started && !ui.panel) for (const b of bosses) { const s = STALLS.find(x => x.id === b.id); if (!s) continue; const d = Math.hypot(b.o.position.x - player.x, b.o.position.z - player.z); if (d < td) { td = d; talker = b; } }
  if (talker) {
    const s = STALLS.find(x => x.id === talker.id);
    if (talker !== lastTalker) { lastTalker = talker; lineTimer = 0; lineIdx = (Math.random() * s.lines.length) | 0; }
    lineTimer += dt; if (lineTimer > 5) { lineTimer = 0; lineIdx = (lineIdx + 1) % s.lines.length; }
    tmp.copy(talker.o.position); tmp.y += 2.0; tmp.project(camera);
    if (tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1) ui.bubble(s.lines[lineIdx], (tmp.x * 0.5 + 0.5) * innerWidth, (-tmp.y * 0.5 + 0.5) * innerHeight);
    else ui.bubble(null);
  } else { ui.bubble(null); lastTalker = null; }

  if (HIGH) composer.render(); else renderer.render(scene, camera);
}

/* ---------------- 開始 ---------------- */
async function boot() {
  initUI({ isTouch, onQuality: q => { try { localStorage.setItem('nm_quality', q); } catch (e) { } location.reload(); }, high: HIGH });
  resize();
  try {
    await loadWorld();
    await loadChars(FIRST_CHARS, '載入人物');
    if (!Object.keys(CHAR).length) throw new Error('人物模型都沒有載入成功');
    placeCharacters();
    loadTxt.textContent = '準備好了';
    bar.style.width = '100%';
    $('#startBtn').disabled = false; $('#startBtn').textContent = '進場逛逛';
    $('#loading').hidden = true;
    // 其餘人物在背景載入，載到就加入人群
    loadChars(CHAR_NAMES.filter(n => !FIRST_CHARS.includes(n)), '載入更多路人').then(() => addWalkers(MAX_WALKERS));
  } catch (e) {
    console.error(e);
    loadTxt.textContent = '載入失敗：' + (e.message || e);
    const old = $('#startBtn'), b = old.cloneNode(true); old.replaceWith(b); b.disabled = false; b.textContent = '重新載入'; b.onclick = () => location.reload();
  }
  tick();
}
window.__nm = { P, scene, camera, player, renderer, bosses, npcs };
boot();
