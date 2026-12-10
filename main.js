import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STALLS, FOODS, FILL_NAMES, SHOP_NAMES, initUI, ui } from './ui.js';
import { makeGames } from './games3d.js';

const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const lerpAngle = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * Math.min(1, k); };
const isTouch = matchMedia('(pointer:coarse)').matches;

/* ---------------- 畫質 ---------------- */
// 畫質：high / low / min（沒有顯示卡的軟體算圖自動用 min）
let QSAVED = null; try { QSAVED = localStorage.getItem('nm_quality'); } catch (e) { }
const lowMem = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
let Q = QSAVED || (isTouch || lowMem ? 'low' : 'high');
let autoMin = false;

/* ---------------- 渲染器 ---------------- */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
try {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|software|softpipe|basic render/i.test(gpu) && !QSAVED) { Q = 'min'; autoMin = true; }
} catch (e) { }
const HIGH = Q === 'high', LITE = Q !== 'high', MIN = Q === 'min';
const A = LITE ? 'm2/' : 'b2/'; // 資產包：輕量版貼圖減半、人物減面（貼圖依內容雜湊共用）
let FALLBACK = false; try { FALLBACK = sessionStorage.getItem('nm_fallback') === '1'; } catch (e) { }
renderer.setPixelRatio(HIGH ? Math.min(devicePixelRatio, 2) : MIN ? 0.6 : Math.min(devicePixelRatio, 1));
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
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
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
gltfLoader.register(parser => ({
  name: 'SAFE_TEXTURE',
  loadTexture(textureIndex) {
    const json = parser.json, def = json.textures[textureIndex];
    if (def.extensions && Object.keys(def.extensions).length) return null;
    const src = json.images[def.source];
    let loader = parser.textureLoader;
    if (src && src.uri) { const h = parser.options.manager.getHandler(src.uri); if (h) loader = h; }
    return parser.loadTextureImage(textureIndex, def.source, loader).catch(() => { console.warn('貼圖載入失敗，已略過', src && src.uri); return null; });
  },
}));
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
const AV = '?v=20261210p'; // 資產版本，更新模型時改這裡
function showProgress(label) {
  const p = prog.total ? prog.loaded / prog.total : 0;
  bar.style.width = Math.min(100, p * 100).toFixed(1) + '%';
  loadTxt.textContent = `${label} ${Math.round(p * 100)}%`;
}
async function fetchText(url, label, estimate) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let idle = ac ? setTimeout(() => ac.abort(), 60000) : 0;
      const res = await fetch(url, { cache: 'force-cache', signal: ac ? ac.signal : undefined });
      if (!res.ok) throw new Error(`${url} 回應 ${res.status}`);
      const len = +res.headers.get('content-length') || estimate || 0;
      prog.total += len;
      if (!res.body || !res.body.getReader) { const t = await res.text(); prog.loaded += len; showProgress(label); return t; }
      const reader = res.body.getReader(); const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        if (ac) { clearTimeout(idle); idle = setTimeout(() => ac.abort(), 60000); }
        chunks.push(value); got += value.length; prog.loaded += value.length; if (got > len) prog.total += value.length;
        showProgress(label);
      }
      const all = new Uint8Array(got); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      return new TextDecoder().decode(all);
    } catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 600 * (attempt + 1))); }
  }
  throw lastErr;
}
// 貼圖狀態紀錄：測試時可在主控台輸入 __nm.textures() 查看
const TEX = { ok: new Set(), retriedOk: new Map(), healed: new Set(), failed: new Map() };
const texInflight = new Map(); // 同一張貼圖只發一次請求，多個模型共用結果
function fetchOnce(url) { if (!texInflight.has(url)) texInflight.set(url, fetchRetry(url)); return texInflight.get(url); }
function texSummary() {
  const r = TEX.retriedOk.size, f = TEX.failed.size;
  console.info(`貼圖載入完成：${TEX.ok.size} 張成功` + (r ? `（其中 ${r} 張重試後成功）` : '') + (f ? `，${f} 張暫缺、背景重試中` : '，沒有缺漏'));
}
async function fetchRetry(url, tries = 3, timeout = 10000) {
  let err; const errs = [];
  for (let i = 0; i < tries; i++) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ac ? setTimeout(() => ac.abort(), timeout) : 0;
    try { const r = await fetch(url, { cache: 'force-cache', signal: ac ? ac.signal : undefined }); if (r.ok) { await r.arrayBuffer(); clearTimeout(timer); TEX.ok.add(url); if (i > 0) { TEX.retriedOk.set(url, errs.join(', ')); console.info(`貼圖重試成功（第 ${i + 1} 次）`, url, '先前：' + errs.join(', ')); } return true; } err = new Error(url + ' ' + r.status); errs.push(String(r.status)); }
    catch (e) { err = e; errs.push(e.name === 'AbortError' ? 'timeout' : 'network'); }
    clearTimeout(timer);
    if (i < tries - 1) await new Promise(r => setTimeout(r, 800 + i * 1700));
  }
  TEX.failed.set(url, errs.join(', ')); console.warn('貼圖抓不到，先略過、稍後在背景重試', url, errs.join(', ')); return false;
}
// 回傳失敗的網址；整批最多等 25 秒，超過就把還沒好的當作失敗（之後略過該貼圖）
async function prefetchImages(urls, conc = 6) {
  let i = 0; const ok = new Set();
  const work = Promise.all(Array.from({ length: conc }, async () => { while (i < urls.length) { const u = urls[i++]; if (await fetchOnce(u)) ok.add(u); } }));
  await Promise.race([work, new Promise(r => setTimeout(r, 25000))]);
  return new Set(urls.filter(u => !ok.has(u)));
}
// 把抓不到的貼圖從材質中拿掉，GLTFLoader 就不會再去要它
function stripImages(j, badIdx) {
  const removed = []; // { mat, slot, info, img }：之後背景補回用
  if (!badIdx.size || !j.textures) return removed;
  const badTex = new Set(j.textures.map((t, i) => (badIdx.has(t.source) ? i : -1)).filter(i => i >= 0));
  const slots = ['normalTexture', 'occlusionTexture', 'emissiveTexture'];
  for (const m of j.materials || []) {
    const pbr = m.pbrMetallicRoughness || {};
    const mi = j.materials.indexOf(m);
    for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) if (pbr[k] && badTex.has(pbr[k].index)) { removed.push({ mat: mi, name: m.name, slot: k, info: pbr[k], img: j.textures[pbr[k].index].source }); delete pbr[k]; }
    for (const k of slots) if (m[k] && badTex.has(m[k].index)) { removed.push({ mat: mi, name: m.name, slot: k, info: m[k], img: j.textures[m[k].index].source }); delete m[k]; }
  }
  return removed;
}
// 503 等暫時性錯誤：模型先用沒貼圖的材質顯示，背景每隔一段時間重試，抓到就補回材質
const SLOT_PROPS = { baseColorTexture: ['map'], metallicRoughnessTexture: ['metalnessMap', 'roughnessMap'], normalTexture: ['normalMap'], occlusionTexture: ['aoMap'], emissiveTexture: ['emissiveMap'] };
function healTextures(gltf, removed, imgUrls) {
  const byImg = new Map();
  for (const r of removed) { if (!byImg.has(r.img)) byImg.set(r.img, []); byImg.get(r.img).push(r); }
  byImg.forEach((list, img) => {
    const url = imgUrls[img]; if (!url) return;
    const delays = [5000, 15000, 40000, 90000];
    const attempt = k => setTimeout(async () => {
      let tex;
      try { tex = await new THREE.TextureLoader().loadAsync(url); } catch (e) { if (k + 1 < delays.length) attempt(k + 1); else console.warn('貼圖最後還是抓不到', url); return; }
      tex.flipY = false;
      // GLTFLoader 可能為個別網格複製材質（例如有頂點色），所以從場景裡找所有對應的材質
      const mats = new Map();
      gltf.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { const as = gltf.parser.associations.get(m); for (const r of list) if ((as && as.materials === r.mat) || (r.name && m.name === r.name)) { if (!mats.has(m)) mats.set(m, []); mats.get(m).push(r); } } });
      for (const [mat, rs] of mats) for (const r of rs) {
        const t = tex.clone(); t.colorSpace = (r.slot === 'baseColorTexture' || r.slot === 'emissiveTexture') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        const tt = r.info.extensions && r.info.extensions.KHR_texture_transform;
        if (tt) { if (tt.offset) t.offset.fromArray(tt.offset); if (tt.scale) t.repeat.fromArray(tt.scale); if (tt.rotation) t.rotation = tt.rotation; }
        if (r.slot === 'normalTexture' && r.info.scale != null && mat.normalScale) mat.normalScale.set(r.info.scale, -r.info.scale);
        if (r.slot === 'emissiveTexture' && mat.emissive && mat.emissive.getHex() === 0) mat.emissive.set(0xffffff);
        t.needsUpdate = true;
        for (const prop of SLOT_PROPS[r.slot]) mat[prop] = t;
        mat.needsUpdate = true;
      }
      TEX.failed.delete(url); TEX.healed.add(url); console.info('貼圖背景補回', url); dirty = true;
    }, delays[k]);
    attempt(0);
  });
}
async function loadModel(url, label, estimate) {
  const text = await fetchText(url, label, estimate);
  const j = JSON.parse(text);
  const base0 = url.split('?')[0].slice(0, url.split('?')[0].lastIndexOf('/') + 1);
  const imgUrls = (j.images || []).map(im => (im.uri && !im.uri.startsWith('data:') ? base0 + im.uri : null));
  const bad = await prefetchImages(imgUrls.filter(Boolean));
  let removed = [];
  if (bad.size) { removed = stripImages(j, new Set(imgUrls.map((u, i) => (u && bad.has(u) ? i : -1)).filter(i => i >= 0))); console.warn(`${url}：${bad.size} 張貼圖暫時略過，稍後重試`); }
  let bin = new Uint8Array(0);
  if (j.buffers && j.buffers[0] && j.buffers[0].uri && j.buffers[0].uri.startsWith('data:')) {
    const uri = j.buffers[0].uri; bin = b64ToBytes(uri.slice(uri.indexOf(',') + 1));
    delete j.buffers[0].uri; j.buffers[0].byteLength = bin.length;
  }
  const base = url.split('?')[0].slice(0, url.split('?')[0].lastIndexOf('/') + 1);
  return new Promise((res, rej) => gltfLoader.parse(makeGLB(j, bin), base, g => { if (removed.length) healTextures(g, removed, imgUrls); res(g); }, rej));
}

const P = {}; // 具名位置
const signMeshes = [];
const lanterns = [];
let water = null, poolCenter = null;

async function loadWorld() {
  let env = null;
  if (!FALLBACK) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const eq = await new THREE.TextureLoader(manager).loadAsync(A + 'night_env.png' + AV);
      eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.SRGBColorSpace;
      env = pmrem.fromEquirectangular(eq).texture; eq.dispose();
      scene.environment = env;
    } catch (e) { console.warn('環境貼圖載入失敗，改用預設光', e); }
  }
  ui.games3d = makeGames({ env, sfx: ui.sfx, isTouch, lite: LITE });

  // 街景與攤位各自載入：任何一個失敗都用程式產生的簡易版代替（廣場遊樂設施進場後才背景載入）
  const urls = [['env', A + 'env.json' + AV, 6e6], ['stalls', A + 'stalls_a.json' + AV, 6e6]];
  const res = FALLBACK ? urls.map(() => ({ status: 'rejected', reason: '簡易版' })) : await Promise.allSettled(urls.map(u => loadModel(u[1], '載入街道', u[2])));
  const root = new THREE.Group();
  const failed = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled') root.add(r.value.scene); else { failed.push(urls[i][0]); console.warn('模型載入失敗，使用備援', urls[i][0], r.reason); } });
  if (failed.includes('env')) buildFallbackEnv(root);
  if (failed.includes('stalls')) { buildFallbackStalls(root); stallsBReady = true; }
  if (failed.length && !FALLBACK) setTimeout(() => ui.toast('部分模型沒有載入成功，已改用簡易版顯示。'), 2500);
  processRoot(root);
  buildPusherMachine(); buildMachines();
  makeSigns();
  makeWater();
  makeLights();
  addStallLights();
  if (!MIN) makeSteam();
  if (MIN) { scene.fog.density = 0.045; camera.far = 55; camera.updateProjectionMatrix(); }
}

// 收集具名節點、調材質、保留招牌與動畫節點、合併靜態網格；回傳這批新招牌
function processRoot(root) {
  const newSigns = [];
  root.updateMatrixWorld(true);
  // 收集具名空物件
  root.traverse(o => {
    const n = o.name;
    if (/^(Front|Boss|Light|Top|Pool|RideLight|Busker|GondolaPivot)_/.test(n) || /^(LB|LanternLight|WinLight)/.test(n)) {
      const v = new THREE.Vector3(); o.getWorldPosition(v);
      const key = n.replace(/_\d+$/, '').replace(/\d+$/, '');
      (P[key] = P[key] || []).push({ name: n, pos: v, obj: o });
      if (/^(Front|Boss|Top|Light|RideLight|Busker)_/.test(n)) P[n.replace(/(\D)\d+$/, '$1')] = { pos: v, obj: o };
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
      if (/RBULB/.test(m.name)) m.emissiveIntensity *= 0.8;
      else if (/BULB|TUBE/.test(m.name)) m.emissiveIntensity *= 0.3;
      if (/SpotLamp/.test(m.name)) m.emissiveIntensity *= 0.6;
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
    if (/^(Sign|Price|HSign|VSign)_/.test(o.name)) {
      if (o.isMesh) { o.userData.signKey = o.name; signMeshes.push(o); newSigns.push(o); keep.add(o); }
      else if (o.userData && o.userData.sw) {
        // 壓縮後網格被合併，依節點與尺寸重建招牌平面
        const geo = new THREE.PlaneGeometry(o.userData.sw, o.userData.sh); geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#111' }));
        m.userData.signKey = o.name; m.userData.nativeUV = true; o.add(m); signMeshes.push(m); newSigns.push(m); keep.add(m);
      }
    }
    if (o.isMesh && /^Water_goldfish/.test(o.name)) { water = o; keep.add(o); }
  });
  // 動畫節點：各自在自己的座標系合併
  const anim = [];
  root.traverse(o => { if (/^(Cup_\d|CupsRotor|FerrisRotor|GondolaTpl|CarouselRotor|Horse_\d+$|PirateSwing)/.test(o.name) && !o.isMesh) anim.push(o); });
  const skip = new Set(anim);
  for (const a of anim) { mergeStatic(a, keep, new Set(anim.filter(x => x !== a))); }
  const calls = mergeStatic(root, keep, skip);
  console.log('merged draw calls', calls);
  root.traverse(o => {
    if (!o.isMesh || keep.has(o)) return;
    const m = o.material;
    if (m && (m.name === 'SIGN' || /^SIGN__/.test(m.name))) o.visible = false;
    if (m && m.transparent && Math.abs(m.opacity - 0.82) < 0.02 && m.color && m.color.b > m.color.r * 2) o.visible = false; // 舊水面
  });
  if (!water && P.Pool_goldfish) {
    const pp = (Array.isArray(P.Pool_goldfish) ? P.Pool_goldfish[0] : P.Pool_goldfish).pos;
    const fwd = P.Front_goldfish.pos.clone().sub(pp); fwd.y = 0; fwd.normalize();
    const geo = new THREE.PlaneGeometry(3.38, 1.58); geo.rotateX(-Math.PI / 2);
    water = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    water.position.copy(pp); water.position.y += 0.006;
    water.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fwd);
    scene.add(water);
  }
  scene.add(root);
  return newSigns;
}

// 後段攤位：背景載入，載完自動加入（招牌、燈、蒸氣、老闆、推幣機台）
let stallsBReady = false, stallsBLoading = false;
async function loadStallsB() {
  if (stallsBLoading || stallsBReady) return;
  if (FALLBACK) { stallsBReady = true; return; }
  stallsBLoading = true;
  for (let attempt = 0; attempt < 3 && !stallsBReady; attempt++) {
    try {
      const g = await loadModel(A + 'stalls_b.json' + AV, '載入後段攤位', 6e6);
      const signs = processRoot(g.scene);
      makeSigns(signs); addStallLights(); if (!MIN) makeSteam(); buildPusherMachine(); buildMachines(); placeBosses();
      stallsBReady = true; dirty = true;
    } catch (e) { console.warn('後段攤位載入失敗，稍後重試', e); await new Promise(r => setTimeout(r, 3000 * (attempt + 1))); }
  }
  if (!stallsBReady) { // 三次都失敗：後段用簡易攤位補上
    const root = new THREE.Group(); buildFallbackStalls(root, true); const signs = processRoot(root);
    makeSigns(signs); addStallLights(); buildPusherMachine(); buildMachines(); placeBosses(); stallsBReady = true;
  }
  stallsBLoading = false;
}
// 廣場：進場後背景載入，載完自動加入
let ridesReady = false, ridesLoading = false, gateToastAt = -99;
async function loadRides() {
  if (ridesLoading || ridesReady || FALLBACK) return;
  ridesLoading = true;
  for (let attempt = 0; attempt < 3 && !ridesReady; attempt++) {
    try {
      const g = await loadModel(A + 'rides.json' + AV, '載入廣場', 3e6);
      const root = g.scene;
      const signs = processRoot(root);
      makeSigns(signs);
      setupRides(root);
      if (Object.keys(CHAR).length) setupBusker();
      ridesReady = true; dirty = true;
      if (ui.started) ui.toast('街尾廣場的<strong>摩天輪、咖啡杯、旋轉木馬</strong>準備好了，往前走就到了！');
    } catch (e) { console.warn('廣場載入失敗，稍後重試', e); await new Promise(r => setTimeout(r, 3000 * (attempt + 1))); }
  }
  ridesLoading = false;
}


/* ---------------- 備援：程式產生的簡易街道與攤位 ---------------- */
const STALL_ORDER = ['chicken', 'oyster', 'goldfish', 'boba', 'tofu', 'rings', 'pepper', 'sausage', 'balloon', 'corn', 'sweet', 'candy'];
const NEW_FOOD_IDS = { 1: 'cake', 3: 'douhua', 6: 'luwei', 9: 'misua' };
const FILL_ORDER = ['fruit', 'toys', 'clothes', 'juice', 'acc', 'phone', 'fruit', 'toys', 'juice', 'clothes'];
function fbNode(root, name, x, y, z) { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); root.add(o); return o; }
function buildFallbackEnv(root) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(26, 130), new THREE.MeshLambertMaterial({ color: '#2b2733' })); g.rotation.x = -Math.PI / 2; g.position.z = -14; root.add(g);
  const wallM = [new THREE.MeshLambertMaterial({ color: '#3a3040' }), new THREE.MeshLambertMaterial({ color: '#43383a' })];
  for (const side of [-1, 1]) for (let z = -40; z < 40; z += 7) {
    const h = 8 + Math.random() * 6; const b = new THREE.Mesh(new THREE.BoxGeometry(6, h, 6.6), wallM[(z / 7 & 1)]); b.position.set(side * 9.6, h / 2, z); root.add(b);
    for (let f = 1; f < h / 3.2; f++) for (const dz of [-1.6, 1.6]) if (Math.random() < 0.55) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ color: pick(['#ffd59a', '#cfe6ff', '#ffb07a']) }));
      w.position.set(side * 6.58, f * 3.2 + 0.8, z + dz); w.rotation.y = -side * Math.PI / 2; root.add(w);
    }
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 0.5), new THREE.MeshLambertMaterial({ color: '#a3191b' })); arch.position.set(0, 5.3, 29.5); root.add(arch);
  for (const x of [-3.8, 3.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 5.8, 12), arch.material); p.position.set(x, 2.9, 29.5); root.add(p); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.05), new THREE.MeshBasicMaterial()); s.name = 'Sign_arch'; s.position.set(0, 4.55, 29.6); root.add(s);
  for (let z = -28; z < 30; z += 7.6) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: '#d8261c', emissive: '#ff3a1a', emissiveIntensity: 1 })); l.position.set(0, 3.5, z); root.add(l); fbNode(root, 'LanternLight' + z, 0, 3.3, z); }
}
function buildFallbackStalls(root, backOnly = false) {
  const mk = (id, side, z3, color, label) => {
    const g = new THREE.Group(); g.position.set(side * 4.6, 0, z3); g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(g);
    const m = new THREE.MeshLambertMaterial({ color }), white = new THREE.MeshLambertMaterial({ color: '#e8e2d8' }), steel = new THREE.MeshLambertMaterial({ color: '#b8bcc2' });
    const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
    add(new THREE.BoxGeometry(3.8, 0.95, 0.62), m, 0, 0.475, 0.88);
    add(new THREE.BoxGeometry(3.92, 0.04, 0.74), steel, 0, 0.97, 0.88);
    add(new THREE.BoxGeometry(3.9, 2.65, 0.05), white, 0, 1.33, -1.18);
    add(new THREE.BoxGeometry(4.4, 0.08, 2.9), m, 0, 2.86, 0);
    for (const x of [-1.95, 1.95]) for (const z of [-1.15, 1.15]) add(new THREE.BoxGeometry(0.06, 2.75, 0.06), steel, x, 1.375, z);
    add(new THREE.BoxGeometry(3.85, 0.82, 0.16), new THREE.MeshLambertMaterial({ color: '#1d1e21' }), 0, 3.28, 1.26);
    // 招牌與價目牌（之後由招牌系統貼字）
    const sign = add(new THREE.PlaneGeometry(3.72, 0.7), new THREE.MeshBasicMaterial(), 0, 3.28, 1.345); sign.name = 'Sign_' + id;
    const price = add(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial(), 0, 0.55, 1.196); price.name = 'Price_' + id;
    const wp = (lx, ly, lz) => { const v = new THREE.Vector3(lx, ly, lz); g.updateMatrixWorld(true); return g.localToWorld(v); };
    for (const [nm, lx, ly, lz] of [['Front_', 0, 0, 2.1], ['Boss_', 0, 0, -0.38], ['Top_', 0, 0.99, 0.88], ['Light_', 0, 2.3, 0.9]]) { const v = wp(lx, ly, lz); fbNode(root, nm + id, v.x, v.y, v.z); }
    if (id === 'goldfish') { const v = wp(0, 0.38, 0.75); fbNode(root, 'Pool_goldfish', v.x, v.y, v.z); }
  };
  const want = z3 => !backOnly || z3 <= 0;
  STALL_ORDER.forEach((id, i) => { const row = i >> 1, side = i % 2 ? 1 : -1; const s = STALLS.find(x => x.id === id); const z3 = 22 - row * 9.2 + (side > 0 ? 2.5 : 0); if (want(z3)) mk(id, side, z3, s ? s.sign[2] : '#b8321f'); });
  let k = 0;
  for (let row = 0; row < 5; row++) for (const side of [-1, 1]) { const kind = FILL_ORDER[k % FILL_ORDER.length]; const z3 = 22 - row * 9.2 + (side > 0 ? 2.5 : 0) - 4.6; const nf = NEW_FOOD_IDS[k]; if (want(z3)) mk(nf || `fill${k}_${kind}`, side, z3, nf ? '#a0522d' : pick(['#2e7d32', '#f9a825', '#455a64', '#ef6c00', '#ad1457', '#283593'])); k++; }
}

function insideSkip(o, root, skip) {
  for (let p = o.parent; p && p !== root; p = p.parent) if (skip.has(p)) return true;
  return false;
}
function mergeStatic(root, keep, skip = new Set()) {
  const groups = new Map();
  const remove = [];
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const rel = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || keep.has(o) || o.isSkinnedMesh || insideSkip(o, root, skip)) return;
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
      const c = sub.clone();
      for (const k of ['position', 'normal', 'uv']) {
        const a = c.attributes[k]; if (!a) continue;
        if (!(a.array instanceof Float32Array) || a.normalized || a.isInterleavedBufferAttribute) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let q = 0; q < a.count; q++) for (let d = 0; d < a.itemSize; d++) f[q * a.itemSize + d] = a.getComponent ? a.getComponent(q, d) : [a.getX(q), a.getY(q), a.getZ(q)][d];
          c.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
        }
      }
      c.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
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
  return merged.children.length;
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
function planarUV(mesh) {
  const g = mesh.geometry; mesh.updateMatrixWorld(true);
  const p = g.attributes.position, nAttr = g.attributes.normal, mw = mesh.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(mw);
  const n = new THREE.Vector3();
  if (nAttr) { for (let i = 0; i < nAttr.count; i++) n.add(new THREE.Vector3(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i))); n.applyMatrix3(nm); }
  if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
  n.normalize();
  const up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(n.dot(up)) > 0.9) up.set(0, 0, -1);
  const uAx = new THREE.Vector3().crossVectors(up, n).normalize();
  const vAx = new THREE.Vector3().crossVectors(n, uAx).normalize();
  const w = new THREE.Vector3(); const us = [], vs = [];
  for (let i = 0; i < p.count; i++) { w.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(mw); us.push(w.dot(uAx)); vs.push(w.dot(vAx)); }
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (us[i] - u0) / ((u1 - u0) || 1); uv[i * 2 + 1] = (vs[i] - v0) / ((v1 - v0) || 1); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
let signHi = 0;
function makeSigns(list = signMeshes) {
  for (const m of list) {
    const n = m.userData.signKey || m.name;
    let tex = null, k = 1.25;
    if (n.startsWith('Sign_arch')) tex = neonSign('月光夜市', '#2a0808', '#fff1ec', '#ff4a3a');
    else if (n.startsWith('Sign_ferris')) tex = neonSign('摩天輪', '#06121e', '#d8f4ff', '#22c7ff');
    else if (n.startsWith('Sign_cups')) tex = neonSign('旋轉咖啡杯', '#1e061a', '#ffd6f0', '#ff3fb4');
    else if (n.startsWith('Sign_carousel')) tex = neonSign('旋轉木馬', '#1a0a20', '#fff0d0', '#ffb000');
    else if (n.startsWith('Sign_pirate')) tex = neonSign('海盜船', '#1a0606', '#ffe0d0', '#ff3a2a');
    else if (n.startsWith('Sign_train')) tex = neonSign('高架小火車', '#06121e', '#d8f4ff', '#3fd0ff');
    else if (n.startsWith('Sign_busker')) tex = neonSign('街頭表演', '#1e1206', '#fff0c8', '#ffb000');
    else if (n.startsWith('Sign_') && STALLS.find(x => x.id === n.slice(5))) { const s = STALLS.find(x => x.id === n.slice(5)); tex = neonSign(s.name, ...s.sign); }
    else if (n.startsWith('Sign_fill')) { const kind = n.split('_')[2]; const nm = FILL_NAMES[kind] || '小攤'; tex = neonSign(nm, ...pick(NEON)); }
    else if (n.startsWith('Price_')) {
      const id = n.slice(6); const s = STALLS.find(x => x.id === id);
      if (s) tex = priceBoard(s.type === 'food' ? `${s.item}  $${s.price}` : `一次 $${s.price}`, s.type === 'food' ? '現點現做' : '獎金現場發');
      else { const kind = (n.split('_')[2] || ''); tex = priceBoard(FILL_NAMES[kind] || '歡迎參觀', '慢慢看・不用客氣'); }
      k = 0.75;
    }
    else if (n.startsWith('HSign_')) { tex = neonSign(SHOP_NAMES[signHi++ % SHOP_NAMES.length], '#f4efe4', '#9a1b1b', '#ffffff'); k = 0.6; }
    else if (n.startsWith('VSign_')) { const txt = (n.split('_')[2] || '').replace(/\d+$/, '') || '旅社'; const c = pick(NEON); tex = vertSign(txt, '#120a18', c[2]); k = 1.2; }
    if (!tex) continue;
    if (!m.userData.nativeUV) planarUV(m);
    // Blender 平面轉過來後 UV 需水平翻轉的情形
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 1;
    m.material = signMat(tex, k);
  }
  const allText = STALLS.map(s => s.name + (s.item || '')).join('') + '月光夜市摩天輪旋轉咖啡杯街頭表演推幣機旋轉木馬海盜船高架小火車雜耍魔術雞蛋糕阿嬤豆花老滷味蚵仔麵線九宮格彈珠台夾娃娃機現點現做獎金現場發一次慢慢看不用客氣歡迎參觀$0123456789' + Object.values(FILL_NAMES).join('') + SHOP_NAMES.join('') + '冰果室鐘錶眼鏡中藥行當舖刻印旅社卡拉OK藥局電器行牙科補習班銀樓';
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
  const wp = (P.Pool_goldfish && !Array.isArray(P.Pool_goldfish) ? P.Pool_goldfish.pos : (P.Pool_goldfish ? P.Pool_goldfish[0].pos : new THREE.Vector3())).clone();
  const fwd = P.Front_goldfish.pos.clone().sub(wp); fwd.y = 0; fwd.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), fwd);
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
const litStalls = new Set(); let lightN = 0;
function addStallLights() {
  for (const k of Object.keys(P).filter(k => /^Light_/.test(k) && !Array.isArray(P[k]))) {
    if (litStalls.has(k)) continue; litStalls.add(k);
    const isFill = /fill/.test(k), n = lightN++;
    if (!HIGH && (isFill || n % 2)) continue;
    if (MIN && n % 4) continue;
    const l = new THREE.PointLight('#ffd2a0', isFill ? 1.2 : 1.9, 8, 2); l.position.copy(P[k].pos); scene.add(l); stallLights.push(l);
  }
}
function makeLights() {
  const add = (pos, col, I, d) => { const l = new THREE.PointLight(col, I, d, 2); l.position.copy(pos); scene.add(l); return l; };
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
const steamed = new Set(); let steamTex = null;
function makeSteam() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  steamTex = tex;
  for (const id of ['chicken', 'oyster', 'tofu', 'pepper', 'sausage', 'corn', 'sweet', 'cake', 'luwei', 'misua']) {
    const t = P['Top_' + id]; if (!t || steamed.has(id)) continue; steamed.add(id);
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
const FIRST_CHARS = MIN ? ['uncle', 'youngf'] : ['uncle', 'auntie', 'youngm', 'youngf'];
const EXTRA_CHARS = MIN ? ['auntie', 'youngm'] : null;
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
    try { const g = await loadModel(`${A}char_${n}.json${AV}`, label, LITE ? 1.5e6 : 3e6); prepChar(g); CHAR[n] = g; }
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
const BOSS_FOR = { cake: 'yellowf', douhua: 'grandma', luwei: 'uncle', misua: 'auntie', chicken: 'grandma', oyster: 'midm', goldfish: 'greenm', boba: 'youngf', tofu: 'uncle', rings: 'studentm', pepper: 'uncle', sausage: 'midm', balloon: 'sportf', corn: 'greenm', sweet: 'auntie', candy: 'yellowf' };
const bossPlaced = new Set();
function placeBosses() {
  if (!Object.keys(CHAR).length) return;
  for (const k of Object.keys(P)) {
    if (!/^Boss_/.test(k) || Array.isArray(P[k]) || bossPlaced.has(k)) continue;
    bossPlaced.add(k);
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
}
function placeCharacters() {
  placeBosses();
  addWalkers(HIGH ? 12 : MIN ? 4 : 8);
}
const MAX_WALKERS = HIGH ? 26 : MIN ? 5 : 12;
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
  else if (ridesReady && Math.random() < 0.3) { n.stall = null; const p = pick([[0, -42.5], [2.5, -42.3], [-1, -52], [-1, -60.4], [-9, -45], [3, -40.8], [-2, -60.2], [-3, -67.5], [5, -70], [8, -76], [-9, -78]]); n.tx = p[0] + rand(-1, 1); n.tz = p[1] + rand(-1, 1); }
  else { n.stall = null; n.tx = rand(-2.3, 2.3); n.tz = rand(-31, 28); }
}




/* ---------------- 街上的遊戲機台：九宮格、彈珠台、夾娃娃機 ---------------- */
const machinesBuilt = new Set();
function buildMachines() {
  const defs = [['fill5_phone', 'ninegrid'], ['fill7_toys', 'pachinko'], ['fill8_juice', 'claw']];
  for (const [id, kind] of defs) {
    if (machinesBuilt.has(id)) continue;
    const f = P['Front_' + id], b = P['Boss_' + id]; if (!f || !b) continue;
    machinesBuilt.add(id);
    const dir = b.pos.clone().sub(f.pos); dir.y = 0; dir.normalize();
    const g = new THREE.Group(); g.position.copy(f.pos).addScaledVector(dir, 0.75); g.rotation.y = Math.atan2(-dir.x, -dir.z); scene.add(g);
    const neon = (txt, glow) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.26), signMat(neonSign(txt, '#14060a', '#fff', glow, 512, 160), 1.4)); return s; };
    if (kind === 'claw') {
      const pink = new THREE.MeshStandardMaterial({ color: '#ff3a8a', roughness: 0.3, metalness: 0.3 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.8, 0.75), pink); base.position.y = 0.4; g.add(base);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.7), new THREE.MeshPhysicalMaterial({ color: '#e0f4ff', roughness: 0.02, transparent: true, opacity: 0.15, depthWrite: false })); glass.position.y = 1.25; g.add(glass);
      const cols = ['#c88a52', '#ffffff', '#ffc0d8', '#9a9aa8', '#ffb060', '#aee0ff'];
      for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.95 })); m.position.set(-0.25 + (i % 3) * 0.25, 0.88 + (i > 5 ? 0.1 : 0), -0.2 + ((i / 3) | 0) * 0.2); g.add(m); }
      const topB = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.75), pink); topB.position.y = 1.8; g.add(topB);
      const s = neon('夾娃娃', '#ff3fb4'); s.position.set(0, 1.8, 0.38); g.add(s);
    } else if (kind === 'pachinko') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.55, 0.35), new THREE.MeshStandardMaterial({ color: '#2246a8', roughness: 0.35, metalness: 0.3 })); body.position.y = 0.78; g.add(body);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.85), new THREE.MeshStandardMaterial({ color: '#4a1a6a', emissive: '#2a0a4a', emissiveIntensity: 0.6, roughness: 0.4 })); face.position.set(0, 1.0, 0.176); g.add(face);
      for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: '#ddd', metalness: 1, roughness: 0.2 })); pin.position.set(-0.24 + c * 0.095 + (r % 2) * 0.045, 0.7 + r * 0.09, 0.18); g.add(pin); }
      const s = neon('彈珠台', '#22c7ff'); s.position.set(0, 1.62, 0.18); g.add(s);
    } else {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: '#8a1a1a', roughness: 0.4 })); frame.position.y = 1.3; g.add(frame);
      for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshStandardMaterial({ color: '#f6ead2', roughness: 0.5 })); p.position.set(-0.27 + (i % 3) * 0.27, 1.57 - ((i / 3) | 0) * 0.27, 0.045); g.add(p); }
      for (const x of [-0.4, 0.4]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), new THREE.MeshStandardMaterial({ color: '#5a3418' })); leg.position.set(x, 0.45, 0); g.add(leg); }
      const s = neon('九宮格', '#ffb000'); s.position.set(0, 1.9, 0.05); g.add(s);
    }
    const l = new THREE.PointLight('#ffcf8a', 1.0, 4, 2); l.position.set(0, 1.6, 0.6); g.add(l);
  }
}

/* ---------------- 街上的推幣機台 ---------------- */
let pusherBuilt = false;
function buildPusherMachine() {
  const f = P.Front_fill4_acc, b = P.Boss_fill4_acc; if (!f || !b || pusherBuilt) return; pusherBuilt = true;
  const dir = b.pos.clone().sub(f.pos); dir.y = 0; dir.normalize();
  const g = new THREE.Group(); g.position.copy(f.pos).addScaledVector(dir, 0.75); g.rotation.y = Math.atan2(-dir.x, -dir.z); scene.add(g);
  const red = new THREE.MeshStandardMaterial({ color: '#c3202e', roughness: 0.3, metalness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e6e9ee', metalness: 1, roughness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.75), red); body.position.y = 0.525; g.add(body);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.02, transparent: true, opacity: 0.18, depthWrite: false })); glass.position.y = 1.35; g.add(glass);
  for (const x of [-0.45, 0.45]) for (const z of [-0.35, 0.35]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), chrome); p.position.set(x, 1.35, z); g.add(p); }
  const coinM = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.3 });
  const cg = new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16);
  for (let i = 0; i < 70; i++) { const c = new THREE.Mesh(cg, coinM); c.position.set(rand(-0.4, 0.4), 1.06 + Math.random() * 0.04, rand(-0.3, 0.3)); c.rotation.set(rand(-0.2, 0.2), rand(0, 6), rand(-0.2, 0.2)); g.add(c); }
  const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.75), red); topBox.position.y = 1.79; g.add(topBox);
  const signT = neonSign('推幣機', '#14060a', '#ffe0d8', '#ff3a2a', 512, 160);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.26), signMat(signT, 1.4)); sign.position.set(0, 1.79, 0.38); g.add(sign);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.18), new THREE.MeshStandardMaterial({ color: '#2a1a08', emissive: '#ffb000', emissiveIntensity: 0.6 })); tray.position.set(0, 0.6, 0.42); g.add(tray);
  for (let k = 0; k < 8; k++) { const c = ['#ff3fb4', '#3fd0ff', '#ffd23a'][k % 3]; const bl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3 })); bl.position.set(-0.47, 1.1 + k * 0.1, 0.38); g.add(bl); const br = bl.clone(); br.position.x = 0.47; g.add(br); }
  const l = new THREE.PointLight('#ffcf8a', 1.2, 4, 2); l.position.set(0, 1.6, 0.6); g.add(l);
}

/* ---------------- 遊樂設施與街頭藝人 ---------------- */
export const RIDES = [
  { id: 'ferris', name: '摩天輪', type: 'ride', price: 40, says: '坐上去繞一圈，整條夜市都看得到喔！', item: '摩天輪一圈' },
  { id: 'cups', name: '旋轉咖啡杯', type: 'ride', price: 30, says: '轉盤中間可以自己轉，小心頭暈！', item: '咖啡杯一回' },
  { id: 'busker', name: '街頭表演', type: 'tip', price: 10, says: '謝謝大家來聽歌！', item: '打賞' },
  { id: 'carousel', name: '旋轉木馬', type: 'ride', price: 30, says: '挑一匹喜歡的馬，坐好囉！', item: '木馬一回' },
  { id: 'pirate', name: '海盜船', type: 'ride', price: 40, says: '抓緊扶手，越盪越高喔！', item: '海盜船一回' },
  { id: 'train', name: '高架小火車', type: 'ride', price: 30, says: '從樓梯上月台，繞廣場一圈！', item: '小火車一圈' },
  { id: 'juggler', name: '雜耍表演', type: 'tip', price: 10, says: '看我三顆球不落地！', item: '打賞' },
  { id: 'magician', name: '街頭魔術', type: 'tip', price: 10, says: '注意看，帽子裡有東西喔～', item: '打賞' },
];
const R = { rotor: null, gondolas: [], pivots: [], cupsRotor: null, cups: [], ferrisAng: 0, carRotor: null, horses: [], swing: null, swingAng: 0, swingT: 0, train: null };
let riding = null; // {kind, t, idx, total}
const colliders = []; // {x,z,r}
function setupRides(root) {
  root.traverse(o => {
    if (o.name === 'FerrisRotor') R.rotor = o;
    if (o.name === 'CupsRotor') R.cupsRotor = o;
    if (/^Cup_\d/.test(o.name) && !o.isMesh) R.cups.push(o);
    if (/^GondolaPivot_\d+/.test(o.name)) R.pivots.push(o);
    if (o.name === 'CarouselRotor') R.carRotor = o;
    if (o.name === 'PirateSwing') R.swing = o;
    if (/^Horse_\d+$/.test(o.name)) R.horses.push(o);
  });
  R.horses.forEach(h => { h.userData.baseY = h.position.y; });
  R.pivots.sort((a, b) => parseInt(a.name.split('_')[1]) - parseInt(b.name.split('_')[1]));
  let tpl = null; root.traverse(o => { if (o.name === 'GondolaTpl') tpl = o; });
  if (tpl) {
    const cols = ['#ff5a4a', '#ffb02e', '#3fc1ff', '#7bd65a', '#c77dff', '#ff6fb5', '#ffe14d', '#4de0c0'];
    R.pivots.forEach((pv, i) => {
      const g = tpl.clone(true);
      g.traverse(o => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; o.material = ms.map(m => { if (/GondolaBody/.test(m.name)) { const c = m.clone(); c.color.set(cols[i % cols.length]); return c; } return m; }); if (o.material.length === 1) o.material = o.material[0]; } });
      scene.add(g); R.gondolas.push(g);
    });
    tpl.visible = false;
  }
  const add = (pos, col, I, d) => { const l = new THREE.PointLight(col, I, d, 2); l.position.copy(pos); scene.add(l); };
  for (const k of ['RideLight_ferris', 'RideLight_cups', 'RideLight_busker']) if (P[k]) add(P[k].pos, k.includes('busker') ? '#ffe2b0' : '#ffd0e8', k.includes('busker') ? 9 : 10, 18);
  // 廣場路燈的暖光
  for (const [x, z] of [[-10.5, -44], [11, -47], [-11, -58], [0, -45], [1, -58]]) add(new THREE.Vector3(x, 5, z), '#ffc58a', 7, 16);
  // 碰撞：咖啡杯圍欄、摩天輪月台、舞台
  const c = P.Front_cups, f = P.Front_ferris, b = P.Busker_pos;
  if (R.cupsRotor) { const v = new THREE.Vector3(); R.cupsRotor.getWorldPosition(v); colliders.push({ x: v.x, z: v.z, r: 6.4 }); }
  if (R.rotor) { const v = new THREE.Vector3(); R.rotor.getWorldPosition(v); for (let k = -2; k <= 2; k++) colliders.push({ x: v.x + k * 1.8, z: v.z + 1.4, r: 1.6 }); }
  if (b) colliders.push({ x: b.pos.x, z: b.pos.z, r: 2.3 });
  if (R.carRotor) { const v = new THREE.Vector3(); R.carRotor.getWorldPosition(v); colliders.push({ x: v.x, z: v.z, r: 5.1 }); }
  if (R.swing) {
    const v = new THREE.Vector3(); R.swing.getWorldPosition(v); colliders.push({ x: v.x, z: v.z, r: 4.3 });
    R.seat = new THREE.Object3D(); R.seat.position.set(2.0, -4.95, 0); R.swing.add(R.seat);
  }
  if (P.RideLight_pirate) { add(P.RideLight_pirate.pos, '#ffcf9a', 14, 16); add(P.RideLight_pirate.pos.clone().add(new THREE.Vector3(0, 2, -5)), '#ff9a6a', 8, 14); }
  if (P.RideLight_train) add(P.RideLight_train.pos, '#cfe6ff', 5, 10);
  buildTrain();
  if (P.RideLight_carousel) add(P.RideLight_carousel.pos, '#ffd8a8', 10, 14);
}
function updateRides(dt) {
  if (R.rotor) {
    R.ferrisAng += dt * (TAU / 60);
    R.rotor.rotation.z = R.ferrisAng;
    R.rotor.updateMatrixWorld(true);
    R.pivots.forEach((pv, i) => { const g = R.gondolas[i]; if (!g) return; pv.getWorldPosition(g.position); g.rotation.z = Math.sin(T * 0.8 + i) * 0.03; });
  }
  if (R.swing) {
    let A;
    if (riding && riding.kind === 'pirate') { const k = riding.t; A = k < 12 ? 1.05 * k / 12 : k < 24 ? 1.05 : Math.max(0, 1.05 * (1 - (k - 24) / 10)); }
    else { R.swingT += dt; A = 0.9 * (0.5 - 0.5 * Math.cos(R.swingT * TAU / 30)); }
    R.swingAng += dt * 1.15; R.swing.rotation.z = Math.sin(R.swingAng) * A;
  }
  if (R.train) updateTrain(dt);
  if (R.carRotor) {
    R.carRotor.rotation.y += dt * 0.45;
    R.horses.forEach((h, i) => { h.position.y = h.userData.baseY + Math.sin(T * 1.8 + i * 1.3) * 0.16; });
  }
  if (R.cupsRotor) {
    R.cupsRotor.rotation.y += dt * 0.55;
    R.cups.forEach((c, i) => { c.rotation.y += dt * (1.2 + (i % 3) * 0.5) * (i % 2 ? 1 : -1); });
  }
}
// ---- 搭乘 ----
const rideBtn = document.createElement('button');
rideBtn.className = 'chip'; rideBtn.textContent = '下車'; rideBtn.hidden = true;
Object.assign(rideBtn.style, { position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(env(safe-area-inset-bottom,0px) + 28px)', fontSize: '18px', padding: '10px 24px' });
document.getElementById('app').appendChild(rideBtn);
rideBtn.addEventListener('click', () => endRide());
function startRide(kind) {
  if (kind === 'ferris' && R.pivots.length) {
    // 找現在最低的車廂
    let best = 0, by = 1e9; const v = new THREE.Vector3();
    R.pivots.forEach((pv, i) => { pv.getWorldPosition(v); if (v.y < by) { by = v.y; best = i; } });
    riding = { kind, idx: best, t: 0, total: 60, back: { x: player.x, z: player.z, yaw: player.yaw } };
    R.gondolas[best].visible = false; player.pitch = 0.12; player.yaw = Math.PI;
    ui.toast('車廂慢慢升起來了，拖曳畫面可以四處看。');
  } else if (kind === 'pirate' && R.swing) {
    riding = { kind, t: 0, total: 35, back: { x: player.x, z: player.z, yaw: player.yaw } };
    player.yaw = Math.PI / 2; player.pitch = 0.05; ui.toast('坐到船尾最高的位置了，抓緊囉！');
  } else if (kind === 'train' && R.train) {
    riding = { kind, t: 0, total: TRAIN_LOOP / TRAIN_SPEED + 2, back: { x: player.x, z: player.z, yaw: player.yaw }, lastYaw: R.train.cars[0].rotation.y };
    player.yaw = R.train.cars[0].rotation.y; player.pitch = 0.12; R.train.cars[0].visible = false; ui.toast('小火車出發囉，看看底下的夜市！');
  } else if (kind === 'carousel' && R.horses.length) {
    riding = { kind, idx: (Math.random() * R.horses.length) | 0, t: 0, total: 35, back: { x: player.x, z: player.z, yaw: player.yaw } };
    player.pitch = 0.05; ui.toast('木馬開始轉了，音樂響起來囉！');
  } else if (kind === 'cups' && R.cups.length) {
    riding = { kind, idx: (Math.random() * R.cups.length) | 0, t: 0, total: 32, back: { x: player.x, z: player.z, yaw: player.yaw } };
    player.pitch = 0.05; ui.toast('咖啡杯轉起來了！');
  } else return;
  rideBtn.hidden = false; ui.setRiding(true);
}
function endRide() {
  if (!riding) return;
  if (riding.kind === 'ferris' && R.gondolas[riding.idx]) R.gondolas[riding.idx].visible = true;
  if (riding.kind === 'train' && R.train) R.train.cars[0].visible = true;
  const b = riding.back; player.x = b.x; player.z = b.z; player.yaw = b.yaw; player.pitch = 0.02;
  riding = null; rideBtn.hidden = true; ui.setRiding(false);
}
const rideCam = new THREE.Vector3();
function rideCamera(dt) {
  riding.t += dt;
  if (riding.kind === 'ferris') {
    const g = R.gondolas[riding.idx]; rideCam.copy(g.position); rideCam.y -= 0.9; rideCam.z += 1.1;
    camera.position.copy(rideCam);
  } else if (riding.kind === 'pirate') {
    R.seat.getWorldPosition(rideCam); camera.position.copy(rideCam);
  } else if (riding.kind === 'train') {
    const c = R.train.cars[0]; rideCam.copy(c.position); rideCam.y += 1.0; camera.position.copy(rideCam);
    let dy = c.rotation.y - riding.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy; riding.lastYaw = c.rotation.y;
  } else if (riding.kind === 'carousel') {
    const h = R.horses[riding.idx]; h.getWorldPosition(rideCam); rideCam.y += 0.85;
    camera.position.copy(rideCam); player.yaw += dt * 0.45;
  } else {
    const c = R.cups[riding.idx]; c.getWorldPosition(rideCam); rideCam.y += 1.55;
    camera.position.copy(rideCam);
    player.yaw += dt * 1.1; // 跟著杯子轉
  }
  camera.rotation.y = player.yaw; camera.rotation.x = -player.pitch;
  if (riding.t > riding.total) { endRide(); ui.toast('到站囉，歡迎再來！'); }
}
// ---- 街頭藝人：撥弦合成（Karplus-Strong）----
let busker = null, buskerGain = null, buskerTimer = 0, songStep = 0, waveT = 0;
const CHORDS = [[48, 55, 64, 67], [45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 59, 62]]; // C Am F G
const MELODY = [64, 67, 69, 67, 64, 62, 60, 62, 64, 64, 62, 60, 57, 60, 62, 64];
function pluck(midi, t, vel, dur = 1.6) {
  const a = ui.audio(); if (!a.AC || !buskerGain) return;
  const AC = a.AC, f = 440 * Math.pow(2, (midi - 69) / 12);
  const N = Math.round(AC.sampleRate / f), len = Math.round(AC.sampleRate * dur);
  const buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  const ring = new Float32Array(N); for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < len; i++) { const nx = (idx + 1) % N; const v = ring[idx]; ring[idx] = (v + ring[nx]) * 0.498; d[i] = v; idx = nx; }
  const src = AC.createBufferSource(); src.buffer = buf;
  const g = AC.createGain(); g.gain.value = vel;
  src.connect(g); g.connect(buskerGain); src.start(t);
}
function buskerMusic(dt) {
  const a = ui.audio(); if (!a.AC || !busker) return;
  if (!buskerGain) { buskerGain = a.AC.createGain(); buskerGain.gain.value = 0; const lp = a.AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; buskerGain.connect(lp); lp.connect(a.master); }
  const d = Math.hypot(busker.o.position.x - camera.position.x, busker.o.position.z - camera.position.z);
  const target = clamp(1 - (d - 3) / 16, 0, 1) * 0.55;
  buskerGain.gain.setTargetAtTime(target, a.AC.currentTime, 0.3);
  if (target < 0.01) return;
  buskerTimer -= dt;
  if (buskerTimer <= 0) {
    buskerTimer = 0.32; // 八分音符
    const t = a.AC.currentTime + 0.05, bar = Math.floor(songStep / 8) % 4, ch = CHORDS[bar], beat = songStep % 8;
    pluck(ch[[0, 2, 1, 3, 2, 1, 3, 2][beat]] , t, beat === 0 ? 0.55 : 0.32);
    if (beat % 2 === 0) pluck(MELODY[(songStep / 2) % MELODY.length | 0] + 12, t + 0.01, 0.22, 1.0);
    songStep++;
  }
}
function setupBusker() {
  const b = P.Busker_pos; if (!b || !Object.keys(CHAR).length) return;
  const who = CHAR.studentm ? 'studentm' : Object.keys(CHAR)[0];
  busker = spawn(who); busker.o.position.copy(b.pos); busker.o.position.y = b.pos.y;
  const f = P.Front_busker.pos; busker.o.rotation.y = Math.atan2(f.x - b.pos.x, f.z - b.pos.z);
  play(busker, 'Idle', 0);
  // 圍觀的人
  const names = Object.keys(CHAR);
  for (let i = 0; i < 4; i++) {
    const ch = spawn(names[(i + 2) % names.length]);
    const a = -0.9 + i * 0.6, r = 3.2 + (i % 2) * 0.8;
    const dir = Math.atan2(f.x - b.pos.x, f.z - b.pos.z) + a;
    ch.o.position.set(b.pos.x + Math.sin(dir) * r, 0, b.pos.z + Math.cos(dir) * r);
    ch.o.rotation.y = Math.atan2(b.pos.x - ch.o.position.x, b.pos.z - ch.o.position.z);
    play(ch, 'Idle', 0); ch.mixer.update(Math.random() * 3);
    bosses.push(ch); // 只做動畫更新
  }
}
function tipBusker() {
  if (!ui.trySpend(10)) return; if (ui.tipped) ui.tipped('busker');
  if (busker) { play(busker, 'Wave', 0.25); waveT = 2.6; }
  ui.toast('你打賞了 <strong>$10</strong>，歌手笑著跟你揮手：「謝謝！下一首送給你！」');
  songStep = 0;
}
function onRideInteract(id) {
  const r = RIDES.find(x => x.id === id); if (!r) return false;
  if (r.type === 'tip') { if (id === 'juggler') tipJuggler(); else if (id === 'magician') tipMagician(); else tipBusker(); return true; }
  if (!ui.trySpend(r.price)) return true;
  startRide(id); if (riding && ui.rideDone) ui.rideDone(id); return true;
}
function pushOut(x, z) {
  for (const c of colliders) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < c.r && d > 1e-4) { x = c.x + dx / d * c.r; z = c.z + dz / d * c.r; } }
  return [x, z];
}
function clampWalk(x, z) {
  z = clamp(z, !stallsBReady ? 0.5 : ridesReady ? -81 : -38.6, 33);
  if (!stallsBReady && z <= 0.55 && T - gateToastAt > 6 && ui.started) { gateToastAt = T; ui.toast('後半段的攤位還在擺攤中（載入中），馬上就好！'); }
  if (!ridesReady && z <= -38.55 && T - gateToastAt > 6 && ui.started) {
    gateToastAt = T;
    ui.toast(FALLBACK ? '簡易版沒有廣場，先逛逛攤位吧。' : '街尾廣場還在準備中（遊樂設施載入中），先逛逛攤位，好了會通知你！');
  }
  const half = z < -40.5 ? 12 : (z < -38.5 ? 6 : STREET.xHalf);
  x = clamp(x, -half, half);
  return pushOut(x, z);
}


/* ---------------- 高架小火車 ---------------- */
const TR = { x0: -11.5, x1: 12.2, y0: 47.5, y1: 80.0, r: 3.0, h: 5.2 };
const TRAIN_SPEED = 3.2;
let TRAIN_PTS = [], TRAIN_CUM = [], TRAIN_LOOP = 0;
(function trainPath() {
  const { x0, x1, y0, y1, r } = TR, pts = [];
  const segs = [[[x0 + r, y0], [x1 - r, y0]], [[x1, y0 + r], [x1, y1 - r]], [[x1 - r, y1], [x0 + r, y1]], [[x0, y1 - r], [x0, y0 + r]]];
  const corners = [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]];
  for (let k = 0; k < 4; k++) {
    const [[ax, ay], [bx, by]] = segs[k];
    for (let i = 0; i < 20; i++) { const t = i / 20; pts.push([ax + (bx - ax) * t, ay + (by - ay) * t]); }
    const [cx, cy, a0] = corners[k];
    for (let i = 0; i < 10; i++) { const a = a0 + (i / 10) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  }
  TRAIN_PTS = pts.map(([x, y]) => new THREE.Vector3(x, TR.h + 0.15, -y)); // Blender y → three -z
  let L = 0; TRAIN_CUM = [0];
  for (let i = 0; i < TRAIN_PTS.length; i++) { L += TRAIN_PTS[i].distanceTo(TRAIN_PTS[(i + 1) % TRAIN_PTS.length]); TRAIN_CUM.push(L); }
  TRAIN_LOOP = L;
})();
function trainAt(s, out) {
  s = ((s % TRAIN_LOOP) + TRAIN_LOOP) % TRAIN_LOOP;
  let i = 0; while (TRAIN_CUM[i + 1] < s) i++;
  const a = TRAIN_PTS[i], b = TRAIN_PTS[(i + 1) % TRAIN_PTS.length], k = (s - TRAIN_CUM[i]) / (TRAIN_CUM[i + 1] - TRAIN_CUM[i]);
  out.lerpVectors(a, b, k);
  return Math.atan2(-(b.x - a.x), -(b.z - a.z));
}
function buildTrain() {
  if (R.train) return;
  const cols = ['#c62a3a', '#2a6ad8', '#e8a020', '#2a9a5a'];
  const cars = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.75, 1.9, 3, 0.12), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.35, metalness: 0.2 }));
    body.position.y = 0.45; g.add(body);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.28, 1.5), new THREE.MeshStandardMaterial({ color: '#1a2230', roughness: 0.1, metalness: 0.4, emissive: '#ffcf8a', emissiveIntensity: 0.25 }));
    win.position.y = 0.62; g.add(win);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.0), new THREE.MeshStandardMaterial({ color: '#f6ead2', roughness: 0.5 })); roof.position.y = 0.9; g.add(roof);
    if (i === 0) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffd27a', emissiveIntensity: 3 })); lamp.position.set(0, 0.5, -0.98); g.add(lamp); }
    for (const z of [-0.6, 0.6]) for (const x of [-0.42, 0.42]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6 })); w.rotation.z = Math.PI / 2; w.position.set(x, 0.05, z); g.add(w); }
    scene.add(g); cars.push(g);
  }
  R.train = { cars, s: 0 };
}
const _tp = new THREE.Vector3();
function updateTrain(dt) {
  const T_ = R.train; T_.s += dt * TRAIN_SPEED;
  T_.cars.forEach((c, i) => { const yaw = trainAt(T_.s - i * 2.15, _tp); c.position.copy(_tp); c.rotation.y = yaw; });
}

/* ---------------- 雜耍與魔術 ---------------- */
const PERF = { jug: null, mag: null, balls: [], high: 0, dove: null, sparks: [], cards: null, cardT: -1, trickT: 4, waveT: 0, beat: 0, step: 0 };
const JUG_POS = new THREE.Vector3(1.5, 0, -44.6), MAG_POS = new THREE.Vector3(-1.2, 0, -63.0);
function standSign(text, glow, pos, rotY) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = rotY; scene.add(g);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6, roughness: 0.4 })); leg.position.y = 0.7; g.add(leg);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.3), signMat(neonSign(text, '#120a18', '#fff', glow, 512, 140), 1.3)); sg.position.y = 1.5; g.add(sg);
  const back = sg.clone(); back.rotation.y = Math.PI; g.add(back);
  return g;
}
function crowdAround(center, facing, n, names) {
  for (let i = 0; i < n; i++) {
    const ch = spawn(names[(i + 3) % names.length]);
    const a = facing + (-0.8 + i * (1.6 / Math.max(1, n - 1))), r = 2.4 + (i % 2) * 0.6;
    ch.o.position.set(center.x + Math.sin(a) * r, 0, center.z + Math.cos(a) * r);
    ch.o.rotation.y = Math.atan2(center.x - ch.o.position.x, center.z - ch.o.position.z);
    play(ch, 'Idle', 0); ch.mixer.update(Math.random() * 3); bosses.push(ch);
  }
}
function setupPerformers() {
  const names = Object.keys(CHAR); if (!names.length) return;
  // 雜耍：手往前（Cook 姿勢），三顆球在雙手之間交叉拋接
  const jw = CHAR.sportf ? 'sportf' : names[0];
  PERF.jug = spawn(jw); PERF.jug.o.position.copy(JUG_POS); PERF.jug.o.rotation.y = 0; play(PERF.jug, 'Cook', 0);
  PERF.jug.handL = PERF.jug.o.getObjectByName('hand_l'); PERF.jug.handR = PERF.jug.o.getObjectByName('hand_r');
  const cols = ['#ff3b30', '#ffcc00', '#34c7ff'];
  for (const c of cols) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.3 })); scene.add(b); PERF.balls.push(b); }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshStandardMaterial({ color: '#7a1f2e', roughness: 0.9 })); rug.rotation.x = -Math.PI / 2; rug.position.set(JUG_POS.x, 0.012, JUG_POS.z); scene.add(rug);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.12, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#3a2a1a', side: THREE.DoubleSide })); hat.position.set(JUG_POS.x + 0.7, 0.06, JUG_POS.z + 0.8); scene.add(hat);
  standSign('雜耍表演', '#3fd0ff', new THREE.Vector3(JUG_POS.x - 1.4, 0, JUG_POS.z + 0.3), 0);
  crowdAround(JUG_POS, 0, 3, names);
  P.Front_juggler = { pos: new THREE.Vector3(JUG_POS.x, 0, JUG_POS.z + 2.1) };
  colliders.push({ x: JUG_POS.x, z: JUG_POS.z, r: 0.9 });
  // 魔術：桌子、高帽、魔杖
  const mw = CHAR.midm ? 'midm' : names[names.length - 1];
  PERF.mag = spawn(mw); PERF.mag.o.position.copy(MAG_POS); PERF.mag.o.rotation.y = 0; play(PERF.mag, 'Idle', 0);
  const t = new THREE.Group(); t.position.set(MAG_POS.x + 0.15, 0, MAG_POS.z + 0.7); scene.add(t);
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.8, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#4a148c', roughness: 0.8, side: THREE.DoubleSide })); cloth.position.y = 0.4; t.add(cloth);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 32), new THREE.MeshStandardMaterial({ color: '#2a0a4a', roughness: 0.6 })); top.position.y = 0.81; t.add(top);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.012, 6, 40), new THREE.MeshStandardMaterial({ color: '#d9a53a', metalness: 1, roughness: 0.3 })); trim.rotation.x = Math.PI / 2; trim.position.y = 0.82; t.add(trim);
  const black = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 });
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 24), black); hb.position.y = 0.94; t.add(hb);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.012, 24), black); brim.position.y = 0.83; t.add(brim);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.04, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#b3261e' })); band.position.y = 0.87; t.add(band);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), black); wand.rotation.z = Math.PI / 2; wand.position.set(0.25, 0.84, 0.1); t.add(wand);
  PERF.hatPos = new THREE.Vector3(t.position.x, 1.06, t.position.z);
  standSign('街頭魔術', '#ff3fb4', new THREE.Vector3(MAG_POS.x + 1.4, 0, MAG_POS.z + 0.2), 0);
  crowdAround(MAG_POS, 0, 3, names);
  P.Front_magician = { pos: new THREE.Vector3(MAG_POS.x, 0, MAG_POS.z + 2.3) };
  colliders.push({ x: MAG_POS.x + 0.15, z: MAG_POS.z + 0.5, r: 1.0 });
  // 白鴿與撲克牌
  const dove = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ color: '#f8f8f4', roughness: 0.6, side: THREE.DoubleSide });
  const db = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), wm); db.scale.set(0.8, 0.8, 1.4); dove.add(db);
  const dh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), wm); dh.position.set(0, 0.05, 0.09); dove.add(dh);
  const wg = new THREE.PlaneGeometry(0.22, 0.09); wg.translate(0.11, 0, 0); wg.rotateX(-Math.PI / 2);
  const wL = new THREE.Mesh(wg, wm), wR = new THREE.Mesh(wg, wm); wR.rotation.y = Math.PI; dove.add(wL, wR); dove.userData = { wL, wR, t: -1 }; dove.visible = false; scene.add(dove);
  PERF.dove = dove;
  const cards = new THREE.Group(); const cardTex = canvasTex(128, 180, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3261e'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#b3261e'; g.font = '900 70px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', w / 2, h / 2); });
  for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.13), new THREE.MeshStandardMaterial({ map: cardTex, side: THREE.DoubleSide })); c.userData.i = i; cards.add(c); }
  cards.visible = false; scene.add(cards); PERF.cards = cards;
}
const _hl = new THREE.Vector3(), _hr = new THREE.Vector3();
function updatePerformers(dt) {
  const j = PERF.jug;
  if (j) {
    const near = Math.hypot(j.o.position.x - camera.position.x, j.o.position.z - camera.position.z) < 30;
    if (near && j.handL && j.handR) {
      j.handL.getWorldPosition(_hl); j.handR.getWorldPosition(_hr); _hl.y += 0.05; _hr.y += 0.05;
      if (PERF.high > 0) PERF.high -= dt;
      const peak = PERF.high > 0 ? 1.7 : 0.75, speed = PERF.high > 0 ? 0.9 : 1.35;
      PERF.balls.forEach((b, i) => {
        const s = (T * speed + i * 2 / 3) % 2, u = s < 1 ? s : s - 1, a = s < 1 ? _hl : _hr, c = s < 1 ? _hr : _hl;
        b.position.lerpVectors(a, c, u); b.position.y += 4 * u * (1 - u) * peak; b.visible = true;
      });
    } else PERF.balls.forEach(b => b.visible = false);
  }
  if (PERF.mag) {
    PERF.trickT -= dt;
    if (PERF.trickT <= 0) magicTrick();
    if (PERF.waveT > 0) { PERF.waveT -= dt; if (PERF.waveT <= 0) play(PERF.mag, 'Idle', 0.4); }
    const d = PERF.dove;
    if (d.userData.t >= 0) {
      d.userData.t += dt; const k = d.userData.t;
      d.position.set(PERF.hatPos.x + Math.sin(k * 1.3) * k * 0.6, PERF.hatPos.y + k * 1.4 + Math.sin(k * 6) * 0.05, PERF.hatPos.z + k * 1.2);
      d.rotation.y = Math.atan2(Math.cos(k * 1.3) * 0.6, 1.2);
      const f = Math.sin(k * 22) * 0.9; d.userData.wL.rotation.z = f; d.userData.wR.rotation.z = -f;
      if (k > 4) { d.visible = false; d.userData.t = -1; }
    }
    for (const sp of PERF.sparks) { sp.t += dt; sp.m.position.addScaledVector(sp.v, dt); sp.v.y -= 1.5 * dt; sp.m.material.opacity = Math.max(0, 1 - sp.t / 1.2); }
    for (let i = PERF.sparks.length - 1; i >= 0; i--) if (PERF.sparks[i].t > 1.2) { scene.remove(PERF.sparks[i].m); PERF.sparks.splice(i, 1); }
    if (PERF.cardT >= 0) {
      PERF.cardT += dt; const k = PERF.cardT, c = PERF.cards; c.visible = true;
      c.position.set(PERF.hatPos.x, PERF.hatPos.y + 0.35 + Math.min(k, 1) * 0.3, PERF.hatPos.z);
      c.children.forEach(cd => { const a = (cd.userData.i - 3) * 0.28 * Math.min(1, k * 2); cd.position.set(Math.sin(a) * 0.16, Math.cos(a) * 0.16 - 0.16, cd.userData.i * 0.002); cd.rotation.z = -a; });
      c.rotation.y = k * 1.2; if (k > 3.2) { c.visible = false; PERF.cardT = -1; }
    }
  }
}
const sparkGeo = new THREE.SphereGeometry(0.018, 6, 4);
function magicTrick() {
  PERF.trickT = 7 + Math.random() * 3;
  if (!PERF.mag) return;
  play(PERF.mag, 'Wave', 0.25); PERF.waveT = 2.2;
  if (Math.random() < 0.6 && PERF.dove.userData.t < 0) { PERF.dove.visible = true; PERF.dove.userData.t = 0; }
  else PERF.cardT = 0;
  for (let i = 0; i < 26; i++) { const c = pick(['#fff4b0', '#ffd23a', '#ff8ad8', '#8ae0ff']); const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true })); m.position.copy(PERF.hatPos); scene.add(m); const a = Math.random() * TAU; PERF.sparks.push({ m, t: 0, v: new THREE.Vector3(Math.cos(a) * rand(0.3, 0.9), rand(0.8, 1.8), Math.sin(a) * rand(0.3, 0.9)) }); }
  const d = Math.hypot(PERF.mag.o.position.x - camera.position.x, PERF.mag.o.position.z - camera.position.z);
  if (d < 12 && ui.started) {
    const a = ui.audio();
    if (a.AC) [1568, 2093, 2637, 3136].forEach((f, i) => { const o = a.AC.createOscillator(), g = a.AC.createGain(); o.type = 'sine'; o.frequency.value = f; const t = a.AC.currentTime + i * 0.07; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 * (1 - d / 12) + 0.0002, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g); g.connect(a.master); o.start(t); o.stop(t + 0.7); });
  }
}
function tipJuggler() { if (!ui.trySpend(10)) return; if (ui.tipped) ui.tipped('juggler'); PERF.high = 3.5; ui.toast('你打賞了 <strong>$10</strong>，雜耍藝人把球拋得超高：「謝謝老闆！」'); }
function tipMagician() { if (!ui.trySpend(10)) return; if (ui.tipped) ui.tipped('magician'); PERF.trickT = 0; ui.toast('你打賞了 <strong>$10</strong>，魔術師對你眨眨眼，馬上再變一次！'); }
// 雜耍的鼓聲、魔術的神祕長音（依距離調整音量）
let perfGain = null, padNodes = null;
function performerAudio(dt) {
  const a = ui.audio(); if (!a.AC || !PERF.jug) return;
  const AC = a.AC;
  if (!perfGain) { perfGain = AC.createGain(); perfGain.gain.value = 0; perfGain.connect(a.master); }
  const dj = Math.hypot(JUG_POS.x - camera.position.x, JUG_POS.z - camera.position.z);
  const vj = clamp(1 - (dj - 3) / 14, 0, 1) * 0.5;
  perfGain.gain.setTargetAtTime(vj, AC.currentTime, 0.3);
  if (vj > 0.01) {
    PERF.beat -= dt;
    if (PERF.beat <= 0) {
      PERF.beat = 0.25; PERF.step = (PERF.step + 1) % 8; const step = PERF.step, t = AC.currentTime + 0.03;
      if (step % 4 === 0 || step === 6) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.18); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g); g.connect(perfGain); o.start(t); o.stop(t + 0.25); }
      const len = AC.sampleRate * 0.05 | 0, buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = AC.createBufferSource(); src.buffer = buf; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000; const g = AC.createGain(); g.gain.value = step % 2 ? 0.12 : 0.22; src.connect(hp); hp.connect(g); g.connect(perfGain); src.start(t);
    }
  }
  const dm = Math.hypot(MAG_POS.x - camera.position.x, MAG_POS.z - camera.position.z);
  const vm = clamp(1 - (dm - 3) / 12, 0, 1) * 0.08;
  if (!padNodes && vm > 0.005) {
    const g = AC.createGain(); g.gain.value = 0; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const os = [220, 261.6, 329.6, 220.8].map((f, i) => { const o = AC.createOscillator(); o.type = i === 3 ? 'triangle' : 'sawtooth'; o.frequency.value = f / 2; o.connect(lp); o.start(); return o; });
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 0.15; lg.gain.value = 400; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    lp.connect(g); g.connect(a.master); padNodes = { g, os };
  }
  if (padNodes) padNodes.g.gain.setTargetAtTime(vm, AC.currentTime, 0.4);
}

/* ---------------- 夜市氛圍音效（全部 WebAudio 即時合成＋瀏覽器內建語音） ---------------- */
const AMB = { ready: false, babble: [], sizzleGain: null, sizzleNext: 0, callNext: 6, hornNext: 25, music: null, musicStep: 0, musicT: 0, box: null };
function ambInit() {
  const a = ui.audio(); if (!a.AC || AMB.ready) return;
  const AC = a.AC; AMB.ready = true;
  const noiseBuf = (sec, brown) => { const len = AC.sampleRate * sec | 0, b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; };
  const white = noiseBuf(2, false), brown = noiseBuf(3, true);
  // 遠方交談：數層帶通雜訊，頻率與音量隨機起伏，模擬一群人說話的音節
  for (let i = 0; i < 4; i++) {
    const src = AC.createBufferSource(); src.buffer = white; src.loop = true; src.loopStart = Math.random();
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.value = 500 + i * 250;
    const g = AC.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(a.master); src.start();
    AMB.babble.push({ f, g, base: 450 + i * 260, next: 0 });
  }
  // 炸烤滋滋聲：高頻雜訊＋隨機爆點
  const s = AC.createBufferSource(); s.buffer = white; s.loop = true;
  const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
  AMB.sizzleGain = AC.createGain(); AMB.sizzleGain.gain.value = 0;
  s.connect(hp); hp.connect(AMB.sizzleGain); AMB.sizzleGain.connect(a.master); s.start();
  AMB.white = white;
}
const SIZZLE_IDS = ['chicken', 'tofu', 'sausage', 'corn', 'oyster', 'pepper', 'cake', 'sweet'];
function ambUpdate(dt) {
  const a = ui.audio(); if (!a.AC || !ui.started) return;
  if (!AMB.ready) ambInit();
  const AC = a.AC, now = AC.currentTime, cp = camera.position;
  // 人聲：街上最熱鬧，廣場稍微少一點
  const crowd = cp.z < -40 ? 0.7 : 1.0;
  for (const b of AMB.babble) {
    if (now > b.next) {
      b.next = now + rand(0.12, 0.35);
      b.f.frequency.setTargetAtTime(b.base * rand(0.7, 1.5), now, 0.05);
      b.g.gain.setTargetAtTime(Math.random() < 0.55 ? rand(0.02, 0.07) * crowd : 0.004, now, 0.06);
    }
  }
  // 炸烤聲：依最近的炸烤攤距離
  let dmin = 99;
  for (const id of SIZZLE_IDS) { const t = P['Top_' + id]; if (t) dmin = Math.min(dmin, Math.hypot(t.pos.x - cp.x, t.pos.z - cp.z)); }
  const sv = clamp(1 - (dmin - 1.5) / 7, 0, 1) * 0.06;
  AMB.sizzleGain.gain.setTargetAtTime(sv, now, 0.3);
  if (sv > 0.005 && now > AMB.sizzleNext) { // 油爆的劈啪聲
    AMB.sizzleNext = now + rand(0.05, 0.25);
    const src = AC.createBufferSource(); src.buffer = AMB.white; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(2000, 6000); f.Q.value = 3;
    const g = AC.createGain(); g.gain.setValueAtTime(sv * rand(2, 5), now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    src.connect(f); f.connect(g); g.connect(a.master); src.start(now, Math.random(), 0.05);
  }
  // 攤販叫賣：附近的老闆偶爾用中文語音喊一句
  AMB.callNext -= dt;
  if (AMB.callNext <= 0) {
    AMB.callNext = rand(7, 14);
    let best = null, bd = 9;
    for (const b of bosses) { const s = STALLS.find(x => x.id === b.id); if (!s) continue; const d = Math.hypot(b.o.position.x - cp.x, b.o.position.z - cp.z); if (d < bd) { bd = d; best = s; } }
    if (best && !ui.isMuted()) speakCall(pick(best.lines), clamp(1 - bd / 9, 0.15, 1));
  }
  // 遠方機車喇叭
  AMB.hornNext -= dt;
  if (AMB.hornNext <= 0) {
    AMB.hornNext = rand(30, 60);
    const t0 = now + 0.02, g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.025, t0 + 0.02); g.gain.setValueAtTime(0.025, t0 + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(g); g.connect(a.master);
    for (const f of [415, 523]) { const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(t0); o.stop(t0 + 0.32); }
  }
  // 遊樂設施音樂：旋轉木馬（手風琴風）、摩天輪（音樂盒）
  rideMusic(dt, AC, a.master, cp);
}
let zhVoice = undefined;
function speakCall(text, vol) {
  try {
    if (!('speechSynthesis' in window)) return;
    if (zhVoice === undefined) { const vs = speechSynthesis.getVoices(); zhVoice = vs.find(v => /zh[-_]TW/i.test(v.lang)) || vs.find(v => /zh/i.test(v.lang)) || null; if (!vs.length) zhVoice = undefined; }
    if (!zhVoice) return; // 沒有中文語音就略過
    if (speechSynthesis.speaking) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = zhVoice; u.lang = zhVoice.lang; u.volume = vol * 0.8; u.rate = rand(1.05, 1.25); u.pitch = rand(0.8, 1.3);
    speechSynthesis.speak(u);
  } catch (e) { }
}
const CAROUSEL_TUNE = [67, 72, 76, 79, 76, 72, 74, 77, 81, 77, 74, 71, 72, 76, 79, 84, 79, 76, 74, 71, 67, 71, 74, 72];
const BOX_TUNE = [84, 88, 91, 88, 86, 89, 93, 89, 84, 88, 91, 96, 93, 89, 86, 83];
function rideMusic(dt, AC, master, cp) {
  if (!AMB.music) { AMB.music = AC.createGain(); AMB.music.gain.value = 0; AMB.music.connect(master); }
  let vol = 0, tune = CAROUSEL_TUNE, kind = 'car', stepLen = 0.24;
  if (riding && riding.kind === 'ferris') { vol = 0.12; tune = BOX_TUNE; kind = 'box'; stepLen = 0.3; }
  else if (R.carRotor) { const v = new THREE.Vector3(); R.carRotor.getWorldPosition(v); vol = clamp(1 - (Math.hypot(v.x - cp.x, v.z - cp.z) - 4) / 16, 0, 1) * 0.14; if (riding && riding.kind === 'carousel') vol = 0.16; }
  AMB.music.gain.setTargetAtTime(vol, AC.currentTime, 0.4);
  if (vol < 0.005) return;
  AMB.musicT -= dt;
  if (AMB.musicT > 0) return;
  AMB.musicT = stepLen;
  const n = tune[AMB.musicStep++ % tune.length], f = 440 * Math.pow(2, (n - 69) / 12), t = AC.currentTime + 0.02;
  const g = AC.createGain(); g.connect(AMB.music);
  if (kind === 'box') { // 音樂盒：清脆的正弦泛音
    for (const [mul, amp] of [[1, 0.5], [2, 0.18], [3, 0.08]]) { const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul; const og = AC.createGain(); og.gain.setValueAtTime(amp, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.25); }
  } else { // 手風琴：兩個略微走音的方波＋顫音
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.03); g.gain.setValueAtTime(0.3, t + stepLen * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + stepLen * 1.1);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(g);
    for (const det of [-6, 6]) { const o = AC.createOscillator(); o.type = 'square'; o.frequency.value = f; o.detune.value = det; const vib = AC.createOscillator(), vg = AC.createGain(); vib.frequency.value = 5.5; vg.gain.value = 4; vib.connect(vg); vg.connect(o.detune); o.connect(lp); o.start(t); o.stop(t + stepLen * 1.15); vib.start(t); vib.stop(t + stepLen * 1.15); }
    if (AMB.musicStep % 2) { const b = AC.createOscillator(); b.type = 'triangle'; b.frequency.value = f / 4; const bg = AC.createGain(); bg.gain.setValueAtTime(0.25, t); bg.gain.exponentialRampToValueAtTime(0.0001, t + stepLen * 1.5); b.connect(bg); bg.connect(AMB.music); b.start(t); b.stop(t + stepLen * 1.6); }
  }
}

/* ---------------- 集章獎勵：煙火秀 ---------------- */
const FW = { active: false, t: 0, dur: 40, next: 0, rockets: [], bursts: [], tex: null };
function fwTexture() {
  if (FW.tex) return FW.tex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); FW.tex = new THREE.CanvasTexture(c); return FW.tex;
}
function startFireworks() {
  FW.active = true; FW.t = 0; FW.next = 0;
  ui.toast('恭喜集滿全部攤位！街尾廣場的天空開始放<strong>煙火</strong>了，抬頭看！');
}
const FW_COLORS = ['#ff4a4a', '#ffd23a', '#4ad8ff', '#7aff6a', '#ff6ad8', '#ffffff', '#ff9a3a', '#b07aff'];
function launchRocket() {
  const x = rand(-14, 14), z = rand(-104, -90), h = rand(26, 40);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: fwTexture(), color: '#ffe8b0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.scale.setScalar(0.8); m.position.set(x, 0, z); scene.add(m);
  FW.rockets.push({ m, h, v: rand(18, 24) });
  fwSound('whistle', m.position);
}
function burst(pos) {
  const n = MIN ? 60 : 140, col = new THREE.Color(pick(FW_COLORS)), col2 = new THREE.Color(pick(FW_COLORS));
  const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), vel = [];
  const ring = Math.random() < 0.3;
  for (let i = 0; i < n; i++) {
    p.set([pos.x, pos.y, pos.z], i * 3);
    const th = Math.random() * TAU, ph = ring ? Math.PI / 2 + rand(-0.08, 0.08) : Math.acos(rand(-1, 1)), sp = rand(9, 14);
    vel.push(new THREE.Vector3(Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp));
    const k = i % 3 ? col : col2; c.set([k.r, k.g, k.b], i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const mat = new THREE.PointsMaterial({ size: 1.4, map: fwTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const flash = new THREE.PointLight(col, 40, 80, 2); flash.position.copy(pos); scene.add(flash);
  FW.bursts.push({ pts, vel, t: 0, flash });
  fwSound('boom', pos);
}
function fwSound(kind, pos) {
  const a = ui.audio(); if (!a.AC) return; const AC = a.AC;
  const d = Math.hypot(pos.x - camera.position.x, pos.y - camera.position.y, pos.z - camera.position.z);
  const delay = kind === 'boom' ? d / 340 : 0, vol = clamp(1.4 - d / 80, 0.15, 1), t = AC.currentTime + delay + 0.02;
  if (kind === 'whistle') {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2400, t + 1.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02 * vol, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.connect(g); g.connect(a.master); o.start(t); o.stop(t + 1.35);
    return;
  }
  const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
  g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g); g.connect(a.master); o.start(t); o.stop(t + 1);
  const len = AC.sampleRate * 1.2 | 0, b = AC.createBuffer(1, len, AC.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() < 0.004 ? (Math.random() * 2 - 1) : 0) * (1 - i / len); // 劈哩啪啦
  const s = AC.createBufferSource(); s.buffer = b; const cg = AC.createGain(); cg.gain.value = 0.5 * vol; s.connect(cg); cg.connect(a.master); s.start(t + 0.15);
}
function updateFireworks(dt) {
  if (FW.active) {
    FW.t += dt; FW.next -= dt;
    if (FW.next <= 0 && FW.t < FW.dur) { launchRocket(); if (Math.random() < 0.35) launchRocket(); FW.next = rand(0.6, 1.6); }
    if (FW.t > FW.dur + 4 && !FW.rockets.length && !FW.bursts.length) FW.active = false;
    dirty = true;
  }
  for (const r of FW.rockets) { r.m.position.y += r.v * dt; r.m.position.x += Math.sin(r.m.position.y) * 0.02; if (r.m.position.y >= r.h) { r.done = true; scene.remove(r.m); burst(r.m.position.clone()); } }
  FW.rockets = FW.rockets.filter(r => !r.done);
  for (const b of FW.bursts) {
    b.t += dt; const pa = b.pts.geometry.attributes.position;
    for (let i = 0; i < b.vel.length; i++) { const v = b.vel[i]; v.multiplyScalar(Math.pow(0.35, dt)); v.y -= 4.5 * dt; pa.setXYZ(i, pa.getX(i) + v.x * dt, pa.getY(i) + v.y * dt, pa.getZ(i) + v.z * dt); }
    pa.needsUpdate = true; b.pts.material.opacity = Math.max(0, 1 - b.t / 2.4); b.pts.material.size = 1.4 * (1 - b.t / 4);
    b.flash.intensity = Math.max(0, 40 * (1 - b.t / 0.35));
    if (b.t > 2.4) { scene.remove(b.pts); scene.remove(b.flash); b.pts.geometry.dispose(); b.pts.material.dispose(); b.done = true; }
  }
  FW.bursts = FW.bursts.filter(b => !b.done);
}

/* ---------------- 操作 ---------------- */
const player = { x: 0, z: 31.5, yaw: 0, pitch: 0.02, bob: 0 };
const keys = {};
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && ui.started && !ui.panel) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyP' && ui.started && !ui.panel) { photoReq = true; dirty = true; }
  if ((e.code === 'KeyE' || (e.key || '').toLowerCase() === 'e') && ui.started && !ui.panel) { if (riding) endRide(); else if (near) ui.interact(near.id); }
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
// 自動降載：實際幀間隔持續太長（例如沒有顯示卡）就進入省電顯示：降解析度、只在有變化時重畫
const bootAt = performance.now();
let slowMode = false, slowStreak = 0, lastFrameAt = performance.now(), lastRender = -1, dirty = true, lastCam = '';
function enterSlow(quiet) {
  slowMode = true; renderer.setPixelRatio(0.35); resize(); dirty = true;
  scene.fog.density = Math.max(scene.fog.density, 0.05); camera.far = 40; camera.updateProjectionMatrix();
  if (!quiet) ui.toast('畫面算得很吃力，已切換成<strong>省電顯示</strong>：解析度降低，只在你移動或轉頭時更新畫面。');
}
addEventListener('pointermove', () => { dirty = true; }, { passive: true });
addEventListener('resize', () => { dirty = true; });
addEventListener('keydown', () => { dirty = true; });
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now(), real = now - lastFrameAt; lastFrameAt = now;
  if (!slowMode && now - bootAt > 4000 && !document.hidden) { if (real > 320) slowStreak++; else slowStreak = Math.max(0, slowStreak - 1); if (slowStreak >= 5) enterSlow(); }
  const dt = Math.min(clock.getDelta(), 0.05); T += dt;
  const mdt = Math.min(real / 1000, slowMode ? 0.6 : 0.25); // 玩家移動用實際時間：低幀率時也不會走得像卡住
  if (ui.panel === 'game') {
    ui.mgTick(dt);
    const g = ui.game3d();
    if (g) {
      if (g.camera.aspect !== camera.aspect) { g.camera.aspect = camera.aspect; g.camera.updateProjectionMatrix(); }
      if (HIGH) { renderPass.scene = g.scene; renderPass.camera = g.camera; composer.render(); renderPass.scene = scene; renderPass.camera = camera; }
      else renderer.render(g.scene, g.camera);
    }
    return;
  }
  updateRides(dt);
  if (ui.started) { buskerMusic(dt); performerAudio(dt); ambUpdate(dt); }
  updateFireworks(dt);
  updatePerformers(dt);
  if (waveT > 0) { waveT -= dt; if (waveT <= 0 && busker) play(busker, 'Idle', 0.4); }
  if (ui.started && !ui.panel && !riding) {
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
    if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
    if (keys.ArrowLeft) player.yaw += mdt * 1.8; if (keys.ArrowRight) player.yaw -= mdt * 1.8;
    mx += joyV.x; mz -= joyV.y;
    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.8 : 2.6) * Math.min(1, len) / Math.max(1, len);
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      player.x += (-sy * mz + cy * mx) * sp * mdt; player.z += (-cy * mz - sy * mx) * sp * mdt; player.bob += mdt * 8.5 * Math.min(1, len);
    }
    [player.x, player.z] = clampWalk(player.x, player.z);
  }
  if (!ui.started && !slowMode) player.yaw = Math.sin(T * 0.1) * 0.22;
  if (riding) rideCamera(dt);
  else {
    camera.position.set(player.x, 1.62 + Math.sin(player.bob) * 0.03, player.z);
    camera.rotation.y = player.yaw; camera.rotation.x = -player.pitch;
  }

  // 路人
  for (const n of npcs) {
    const ch = n.ch;
    if (n.wait > 0) {
      n.wait -= dt; play(ch, 'Idle', 0.4);
      if (n.stall) ch.o.rotation.y = lerpAngle(ch.o.rotation.y, Math.atan2((n.stall.x > 0 ? 6 : -6) - n.x, 0), dt * 3);
      else if (busker && Math.hypot(n.x - busker.o.position.x, n.z - busker.o.position.z) < 7) ch.o.rotation.y = lerpAngle(ch.o.rotation.y, Math.atan2(busker.o.position.x - n.x, busker.o.position.z - n.z), dt * 3);
      if (n.wait <= 0) pickTarget(n);
    } else {
      const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz);
      if (d < 0.35) { if (n.stall) n.wait = rand(4, 9); else if (Math.random() < 0.25) n.wait = rand(2, 4); else pickTarget(n); }
      else {
        play(ch, 'Walk', 0.35);
        let vx = dx / d * n.sp, vz = dz / d * n.sp;
        const px = n.x - player.x, pz = n.z - player.z, pd = Math.hypot(px, pz); if (pd < 1.2) { vx += px / pd * 1.4; vz += pz / pd * 1.4; }
        for (const o of npcs) { if (o === n) continue; const ox = n.x - o.x, oz = n.z - o.z, od = ox * ox + oz * oz; if (od < 0.6 && od > 1e-4) { const k = 1 / Math.sqrt(od); vx += ox * k * 0.5; vz += oz * k * 0.5; } }
        const nz = clamp(n.z + vz * dt, ridesReady ? -79 : -37, 30), half = nz < -40.5 ? 11 : 3.0;
        [n.x, n.z] = pushOut(clamp(n.x + vx * dt, -half, half), nz);
        ch.o.rotation.y = lerpAngle(ch.o.rotation.y, Math.atan2(vx, vz), dt * 5);
      }
    }
    ch.o.position.set(n.x, 0, n.z);
    const dist = Math.hypot(n.x - player.x, n.z - player.z);
    ch.o.visible = dist < (slowMode ? 10 : MIN ? 22 : 40);
    if (ch.o.visible) ch.mixer.update(dt);
  }
  for (const b of bosses) {
    const dist = Math.hypot(b.o.position.x - player.x, b.o.position.z - player.z);
    b.o.visible = dist < (slowMode ? 10 : MIN ? 22 : 40);
    if (b.o.visible) b.mixer.update(dt);
  }
  for (const l of lanterns) l.g.rotation.x = Math.sin(T * 1.1 + l.ph) * 0.05;
  if (water && water.userData.nt) { water.userData.nt.offset.x = T * 0.02; water.userData.nt.offset.y = T * 0.013; }
  for (const f of tubFish) {
    f.a += f.sp * dt; const lx = f.cx + Math.cos(f.a) * f.r, ly = Math.sin(f.a) * f.r * 0.55;
    tmp.set(lx, -0.09, ly).applyQuaternion(f.q).add(f.base); f.f.position.copy(tmp);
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
  if (ui.started && !ui.panel && !riding) for (const s of [...STALLS, ...RIDES]) { const f = P['Front_' + s.id]; if (!f) continue; const d = Math.hypot(f.pos.x - player.x, f.pos.z - player.z); if (d < (s.type === 'ride' || s.type === 'tip' ? 3.2 : best)) { best = d; near = s; } }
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

  // 省電顯示：鏡頭沒動、沒有新畫面需求時跳過重畫，讓輸入保持順暢
  const camKey = camera.position.x.toFixed(2) + camera.position.z.toFixed(2) + camera.rotation.y.toFixed(3) + camera.rotation.x.toFixed(3);
  if (slowMode && !dirty && camKey === lastCam && T - lastRender < 3.0 && !riding) return;
  lastCam = camKey; lastRender = T; dirty = false;
  if (photoReq) { photoReq = false; takePhoto(); return; }
  if (HIGH && !slowMode) composer.render(); else renderer.render(scene, camera);
}
/* ---------------- 拍照 ---------------- */
// 在同一個畫格內渲染後立刻擷取（不需要 preserveDrawingBuffer）；省電模式下暫時提高解析度拍一張
let photoReq = false;
function takePhoto() {
  const pr = renderer.getPixelRatio(), want = Math.max(pr, Math.min(devicePixelRatio || 1, MIN ? 1 : 1.5));
  if (want !== pr) { renderer.setPixelRatio(want); if (HIGH) composer.setPixelRatio(want); }
  if (HIGH && !slowMode) composer.render(); else renderer.render(scene, camera);
  try { ui.photo(canvas); } catch (e) { console.warn('拍照失敗', e); ui.toast('這次沒拍成功，再試一次看看。'); }
  if (want !== pr) { renderer.setPixelRatio(pr); if (HIGH) composer.setPixelRatio(pr); dirty = true; }
}

/* ---------------- 開始 ---------------- */
let loadWatch = 0;
async function boot() {
  initUI({ isTouch, qLabel: { high: '高', low: '低', min: '極簡' }[Q], onQuality: () => { const nx = FALLBACK ? Q : { high: 'low', low: 'min', min: 'high' }[Q]; try { localStorage.setItem('nm_quality', nx); sessionStorage.removeItem('nm_fallback'); } catch (e) { } location.reload(); }, high: HIGH });
  if (autoMin) { enterSlow(true); setTimeout(() => ui.toast('偵測到沒有顯示卡，已自動切換成<strong>極簡畫質＋省電顯示</strong>。右上角可以調整。'), 1500); }
  resize();
  loadWatch = setTimeout(() => {
    const box = $('#loading'); if (box.hidden) return;
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = '載入太久？改用簡易版進場';
    b.onclick = () => { try { sessionStorage.setItem('nm_fallback', '1'); } catch (e) { } location.reload(); };
    box.appendChild(b);
  }, 45000);
  if (FALLBACK) setTimeout(() => ui.toast('目前是<strong>簡易版</strong>（沒有載入 3D 模型）。按右上角「畫質」可回到完整版。'), 1500);
  try {
    await loadWorld();
    if (!FALLBACK) await loadChars(FIRST_CHARS, '載入人物');
    if (Object.keys(CHAR).length) { placeCharacters(); setupPerformers(); }
    else if (!FALLBACK) setTimeout(() => ui.toast('人物模型沒有載入成功，先讓你逛空蕩蕩的夜市。'), 3000);
    ui.onRide = onRideInteract;
    ui.onPhoto = () => { photoReq = true; dirty = true; };
    ui.onAllStamps = startFireworks;
    loadTxt.textContent = '準備好了';
    bar.style.width = '100%';
    $('#startBtn').disabled = false; $('#startBtn').textContent = '進場逛逛';
    $('#loading').hidden = true;
    // 其餘人物在背景載入，載到就加入人群
    // 背景依序：先廣場、再其餘人物（避免搶頻寬）
    if (!FALLBACK) loadStallsB().then(() => loadRides()).then(() => loadChars(EXTRA_CHARS || CHAR_NAMES.filter(n => !FIRST_CHARS.includes(n)), '載入更多路人')).then(() => { if (Object.keys(CHAR).length) addWalkers(MAX_WALKERS); texSummary(); });
    clearTimeout(loadWatch);
  } catch (e) {
    console.error(e);
    loadTxt.textContent = '載入失敗：' + (e.message || e);
    const old = $('#startBtn'), b = old.cloneNode(true); old.replaceWith(b); b.disabled = false; b.textContent = '重新載入'; b.onclick = () => location.reload();
  }
  tick();
}
window.__nm = { textures: () => ({ loaded: TEX.ok.size, retriedThenOk: Object.fromEntries(TEX.retriedOk), healedInBackground: [...TEX.healed], stillMissing: Object.fromEntries(TEX.failed) }), fireworks: () => startFireworks(), FW, burstAt: (x, y, z) => burst(new THREE.Vector3(x, y, z)), get stallsBReady() { return stallsBReady; }, get ridesReady() { return ridesReady; }, get slow() { return slowMode; }, enterSlow, Q, P, scene, camera, player, renderer, bosses, npcs, R, startRide, endRide, open: id => ui.interact(id), get riding() { return riding; } };
boot();
