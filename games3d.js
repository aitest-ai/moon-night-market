// 3D 夜市小遊戲：撈金魚、套圈圈、射氣球、推幣機
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerpAngle = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * Math.min(1, k); };
const SIGN_FONT = '"Noto Serif TC", serif';

export function makeGames(ctx) {
  return {
    goldfish: () => Goldfish3D(ctx),
    rings: () => Rings3D(ctx),
    darts: () => Darts3D(ctx),
    pusher: () => Pusher3D(ctx),
  };
}

/* ---------- 共用 ---------- */
function baseScene(ctx, bg, fog) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(bg);
  s.environment = ctx.env;
  if (fog) s.fog = new THREE.Fog(bg, fog[0], fog[1]);
  return s;
}
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
function pointerOnPlane(cam, x, y, plane, out) {
  _ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  _ray.setFromCamera(_ndc, cam);
  return _ray.ray.intersectPlane(plane, out);
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  t.userData.ctx = g; t.userData.canvas = c;
  return t;
}
function waterNormal() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const a = Math.sin(x * 0.098 + Math.sin(y * 0.061) * 2.2) * 0.5 + Math.sin((x + y) * 0.049) * 0.5;
    const b = Math.cos(y * 0.098 + Math.sin(x * 0.073) * 2.2) * 0.5 + Math.cos((x - y) * 0.049) * 0.5;
    const i = (y * 256 + x) * 4; img.data[i] = 128 + a * 55; img.data[i + 1] = 128 + b * 55; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function neonSignTex(text, glow) {
  return canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = '#0d0610'; g.fillRect(0, 0, w, h);
    g.strokeStyle = glow; g.lineWidth = 8; g.strokeRect(16, 16, w - 32, h - 32);
    g.font = `900 150px ${SIGN_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = glow; g.shadowBlur = 40; g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 8);
    g.shadowBlur = 12; g.fillText(text, w / 2, h / 2 + 8);
  });
}
function bulbRow(scene, y, z, x0, x1, n, colors) {
  const geo = new THREE.SphereGeometry(0.035, 10, 8);
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length];
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3 });
    const b = new THREE.Mesh(geo, m); b.position.set(x0 + (x1 - x0) * i / (n - 1), y - Math.sin(i / (n - 1) * Math.PI) * 0.12, z); scene.add(b);
  }
}
function floatText(scene, text, pos, color = '#ffe066') {
  const t = canvasTexture(256, 96, (g, w, h) => { g.font = `900 64px ${SIGN_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillStyle = color; g.fillText(text, w / 2, h / 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.scale.set(0.5, 0.19, 1); s.position.copy(pos); s.renderOrder = 10; scene.add(s);
  return { s, t: 0 };
}
function tickFloats(scene, list, dt, rise = 0.5) {
  for (const f of list) { f.t += dt; f.s.position.y += dt * rise; f.s.material.opacity = Math.max(0, 1 - f.t / 1.2); }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].t > 1.2) { scene.remove(list[i].s); list.splice(i, 1); }
}

/* =====================================================================
   撈金魚
   ===================================================================== */
function makeFish(col, fin, size, patch, gold) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 0.6, emissive: gold ? '#ffb300' : col, emissiveIntensity: gold ? 0.55 : 0.18 });
  const finMat = new THREE.MeshStandardMaterial({ color: fin, roughness: 0.4, transparent: true, opacity: 0.8, side: THREE.DoubleSide, emissive: fin, emissiveIntensity: gold ? 0.4 : 0.05 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat); body.scale.set(size * 0.42, size * 0.32, size); g.add(body);
  if (patch) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#ff4a32', roughness: 0.35 })); p.scale.set(size * 0.36, size * 0.2, size * 0.45); p.position.set(size * 0.05, size * 0.15, size * 0.15); g.add(p); }
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(size * 0.5, -size * 0.55, size * 0.8, -size * 1.0); sh.quadraticCurveTo(0, -size * 0.75, -size * 0.8, -size * 1.0); sh.quadraticCurveTo(-size * 0.5, -size * 0.55, 0, 0);
  const tg = new THREE.ShapeGeometry(sh, 8); tg.rotateX(-Math.PI / 2); // 尾鰭在 XZ 平面、往 -Z
  const tail = new THREE.Group(); tail.position.z = -size * 0.85; const tm = new THREE.Mesh(tg, finMat); tm.position.z = 0; tail.add(tm); g.add(tail);
  // 尾鰭在 -Z：ShapeGeometry 的 -y 轉成 +z，所以翻轉
  tm.scale.z = -1;
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(size * 0.3, 10), finMat); f.rotation.x = -Math.PI / 2; f.scale.set(0.6, 1, 1); f.position.set(s * size * 0.42, -size * 0.05, size * 0.25); f.rotation.z = s * 0.6; g.add(f);
    const e = new THREE.Mesh(new THREE.SphereGeometry(size * 0.07, 8, 6), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.1 })); e.position.set(s * size * 0.3, size * 0.12, size * 0.72); g.add(e);
  }
  const dorsal = new THREE.Mesh(new THREE.CircleGeometry(size * 0.35, 10, 0, Math.PI), finMat); dorsal.rotation.y = Math.PI / 2; dorsal.position.set(0, size * 0.28, -size * 0.1); g.add(dorsal);
  g.userData.tail = tail;
  return g;
}
function Goldfish3D(ctx) {
  const S = baseScene(ctx, '#140c0a');
  const cam = new THREE.PerspectiveCamera(48, 1, 0.05, 40);
  cam.position.set(0, 2.25, 1.75); cam.lookAt(0, -0.15, 0.1);
  S.add(new THREE.HemisphereLight('#c8d8ff', '#3a2412', 0.7));
  const key = new THREE.SpotLight('#ffe2b8', 25, 8, 0.8, 0.5, 2); key.position.set(0.4, 3.2, 0.8); key.target.position.set(0, -0.2, 0); S.add(key, key.target);
  const fill = new THREE.PointLight('#9fc8ff', 3, 6, 2); fill.position.set(-1.6, 1.2, 1.2); S.add(fill);
  const TW = 2.3, TD = 1.3, FLOOR = -0.32, WATER = -0.03;
  // 地面與攤位
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; S.add(ground);
  const plastic = new THREE.MeshStandardMaterial({ color: '#2a7ad8', roughness: 0.3, metalness: 0.0 });
  // 池子：四面牆（圓角）＋池底
  const walls = [[0, -TD / 2 - 0.06, TW + 0.24, 0.12], [0, TD / 2 + 0.06, TW + 0.24, 0.12], [-TW / 2 - 0.06, 0, 0.12, TD], [TW / 2 + 0.06, 0, 0.12, TD]];
  for (const [x, z, w, d] of walls) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.42, d, 3, 0.05), plastic); m.position.set(x, -0.19, z); S.add(m); }
  const caustic = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#4fb0ea'; g.fillRect(0, 0, w, h);
    g.filter = 'blur(5px)'; g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 7;
    for (let i = 0; i < 26; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { const nx = x + rand(-90, 90), ny = y + rand(-90, 90); g.quadraticCurveTo(x + rand(-40, 40), y + rand(-40, 40), nx, ny); x = nx; y = ny; } g.stroke(); }
    g.filter = 'none';
  });
  caustic.wrapS = caustic.wrapT = THREE.RepeatWrapping; caustic.repeat.set(2, 1.2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshStandardMaterial({ map: caustic, roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; S.add(floor);
  const nmap = waterNormal(); nmap.repeat.set(3, 1.7);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshPhysicalMaterial({ color: '#2f86d6', roughness: 0.03, transparent: true, opacity: 0.42, normalMap: nmap, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 1.6, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; water.renderOrder = 2; S.add(water);
  // 魚缸
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.14, 0.01), new THREE.Vector2(0.2, 0.12), new THREE.Vector2(0.17, 0.24), new THREE.Vector2(0.15, 0.26)], 32),
    new THREE.MeshPhysicalMaterial({ color: '#dff4ff', roughness: 0.02, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2 }));
  bowl.position.set(1.05, -0.4, 0.95); S.add(bowl);
  const bowlWater = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), new THREE.MeshStandardMaterial({ color: '#4aa8ee', transparent: true, opacity: 0.5 })); bowlWater.rotation.x = -Math.PI / 2; bowlWater.position.set(1.05, -0.2, 0.95); S.add(bowlWater);
  // 紙網
  const poiG = new THREE.Group(); S.add(poiG);
  const pink = new THREE.MeshStandardMaterial({ color: '#ff5aa0', roughness: 0.35 });
  const R = 0.12;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 40), pink); ring.rotation.x = Math.PI / 2; poiG.add(ring);
  const paperTex = canvasTexture(256, 256, () => { });
  const paper = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshStandardMaterial({ map: paperTex, transparent: true, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false }));
  paper.rotation.x = -Math.PI / 2; poiG.add(paper);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 10), pink); handle.position.set(0.17, 0.08, 0.17); handle.rotation.set(0.9, 0, -0.9); poiG.add(handle);
  let fish = [], caught = [], inBowl = [], ripples = [], drops = [], flying = [];
  let poi, over, playing, endT, t;
  const pt = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const KINDS = [['#ff5200', '#ff9a4a'], ['#e8200c', '#ff7a5a'], ['#1a1820', '#4a4652'], ['#fbf4ea', '#ffc0b0'], ['#ff7a00', '#ffc070']];
  function drawPaper() {
    const g = paperTex.userData.ctx, w = 256;
    g.clearRect(0, 0, w, w);
    const wet = poi.down ? 0.55 : 0.88;
    g.fillStyle = `rgba(255,255,255,${wet})`; g.beginPath(); g.arc(128, 128, 128, 0, TAU); g.fill();
    if (poi.dura < 70) { g.strokeStyle = 'rgba(120,120,120,0.7)'; g.lineWidth = 2; const k = Math.ceil((70 - poi.dura) / 10); for (let i = 0; i < k; i++) { const a = i * 2.4; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.stroke(); } }
    if (poi.torn) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(60, 110); g.lineTo(130, 50); g.lineTo(200, 120); g.lineTo(150, 200); g.lineTo(80, 180); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; }
    paperTex.needsUpdate = true;
  }
  function newFish(gold) {
    const c = gold ? ['#ffd23a', '#fff2a8'] : pick(KINDS);
    const size = gold ? 0.075 : rand(0.05, 0.095);
    const m = makeFish(c[0], c[1], size, c[0] === '#fbf4ea', gold); S.add(m);
    return { m, x: rand(-0.9, 0.9), z: rand(-0.45, 0.45), y: rand(-0.22, -0.08), a: rand(0, TAU), sp: rand(0.12, 0.22), v: 0, size, gold, ph: rand(0, 6), turn: 0 };
  }
  const api = {
    is3d: true, scene: S, camera: cam,
    init() {
      for (const f of fish) S.remove(f.m); for (const f of inBowl) S.remove(f.m); for (const f of flying) S.remove(f.f.m);
      fish = []; caught = []; inBowl = []; flying = [];
      for (let i = 0; i < 15; i++) fish.push(newFish(i === 0));
      poi = { x: 0, z: 0.3, tx: 0, tz: 0.3, y: 0.12, down: false, dura: 100, spd: 0, torn: false, lx: 0, lz: 0.3 };
      over = false; playing = false; endT = 0; t = 0; drawPaper();
    },
    start() { playing = true; },
    down(x, y) { if (!playing) return; api.move(x, y); poi.down = true; ctx.sfx.splash(); addRipple(poi.x, poi.z); drawPaper(); },
    move(x, y) { if (pointerOnPlane(cam, x, y, plane, pt)) { poi.tx = clamp(pt.x, -TW / 2 + 0.05, TW / 2 - 0.05); poi.tz = clamp(pt.z, -TD / 2 + 0.05, TD / 2 - 0.05); } },
    up() { if (poi.down) { poi.down = false; lift(); drawPaper(); } },
    cancel() { poi.down = false; },
    update(dt) {
      t += dt;
      nmap.offset.x = t * 0.03; nmap.offset.y = t * 0.02; caustic.offset.x = Math.sin(t * 0.3) * 0.05; caustic.offset.y = t * 0.01;
      // 紙網
      const px = poi.x, pz = poi.z;
      poi.x += (poi.tx - poi.x) * Math.min(1, dt * 14); poi.z += (poi.tz - poi.z) * Math.min(1, dt * 14);
      const spd = Math.hypot(poi.x - px, poi.z - pz) / Math.max(dt, 1e-3); poi.spd = poi.spd * 0.8 + spd * 0.2;
      poi.y += ((poi.down ? -0.07 : 0.12) - poi.y) * Math.min(1, dt * 12);
      poiG.position.set(poi.x, poi.y, poi.z);
      if (poi.down && playing) {
        poi.dura -= dt * (3.2 + Math.min(poi.spd, 3) * 14);
        if (Math.random() < dt * 4) addRipple(poi.x, poi.z);
        if (Math.floor(poi.dura / 10) !== Math.floor((poi.dura + dt * 10) / 10)) drawPaper();
        if (poi.dura <= 0) tear();
      }
      // 魚
      for (const f of fish) {
        f.ph += dt * (6 + f.v * 30);
        const dx = f.x - poi.x, dz = f.z - poi.z, d = Math.hypot(dx, dz);
        if (poi.down && d < 0.35 && playing) { f.a = lerpAngle(f.a, Math.atan2(dx, dz), dt * (f.gold ? 6 : 3.5)); f.v += (f.sp * (f.gold ? 2.8 : 2) - f.v) * dt * 4; }
        else { f.turn += (Math.random() - 0.5) * dt * 4; f.turn *= 0.97; f.a += f.turn * dt; f.v += (f.sp - f.v) * dt * 2; }
        if (Math.abs(f.x) > TW / 2 - 0.15 || Math.abs(f.z) > TD / 2 - 0.12) f.a = lerpAngle(f.a, Math.atan2(-f.x, -f.z), dt * 3);
        f.x = clamp(f.x + Math.sin(f.a) * f.v * dt, -TW / 2 + 0.06, TW / 2 - 0.06); f.z = clamp(f.z + Math.cos(f.a) * f.v * dt, -TD / 2 + 0.06, TD / 2 - 0.06);
        f.m.position.set(f.x, f.y + Math.sin(f.ph * 0.2) * 0.01, f.z); f.m.rotation.y = f.a;
        f.m.userData.tail.rotation.y = Math.sin(f.ph) * 0.45;
      }
      for (const f of inBowl) { f.a += dt * 1.2; f.m.position.set(1.05 + Math.sin(f.a) * 0.08, -0.29, 0.95 + Math.cos(f.a) * 0.08); f.m.rotation.y = f.a + Math.PI / 2; f.m.userData.tail.rotation.y = Math.sin(t * 10) * 0.4; }
      for (const fl of flying) {
        fl.t += dt; const k = Math.min(1, fl.t / 0.65);
        fl.f.m.position.set(fl.x0 + (1.05 - fl.x0) * k, fl.y0 + (-0.25 - fl.y0) * k + Math.sin(k * Math.PI) * 0.45, fl.z0 + (0.95 - fl.z0) * k);
        fl.f.m.rotation.x += dt * 8;
        if (k >= 1) { fl.f.m.rotation.x = 0; fl.f.m.scale.setScalar(0.7); inBowl.push(fl.f); fl.done = true; ctx.sfx.drip(); }
      }
      flying = flying.filter(f => !f.done);
      for (const r of ripples) { r.t += dt; const s = 0.05 + r.t * 0.5; r.m.scale.set(s, s, s); r.m.material.opacity = 0.5 * (1 - r.t / 1.0); }
      for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].t > 1) { S.remove(ripples[i].m); ripples.splice(i, 1); }
      for (const d of drops) { d.t += dt; d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt); }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].t > 0.7) { S.remove(drops[i].m); drops.splice(i, 1); }
      if (over) endT -= dt;
    },
    status() { return playing ? `紙網 ${Math.max(0, poi.dura | 0)}%　　撈到 ${caught.length} 條` : ''; },
    get done() { return over && endT <= 0; },
    result() {
      const g = caught.filter(f => f.gold).length, n = caught.length - g, prize = n * 15 + g * 120;
      return { title: caught.length ? `撈到 ${caught.length} 條！` : '紙網破了…', prize,
        msg: g ? '連金魚都撈到了，老闆臉都綠了。' : caught.length >= 5 ? '手很穩喔，老闆說你是高手。' : caught.length ? '不錯喔，慢慢移動紙網會撐更久。' : '紙網放進水裡別動太快，等魚游過來再撈。' };
    },
    dispose() { },
  };
  const ringGeo = new THREE.RingGeometry(0.9, 1.0, 40); ringGeo.rotateX(-Math.PI / 2);
  function addRipple(x, z) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(x, WATER + 0.004, z); m.renderOrder = 3; S.add(m); ripples.push({ m, t: 0 }); }
  const dropGeo = new THREE.SphereGeometry(0.008, 6, 4), dropMat = new THREE.MeshBasicMaterial({ color: '#dff4ff' });
  function splash(x, z, n = 14) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(dropGeo, dropMat); m.position.set(x, WATER, z); S.add(m); drops.push({ m, t: 0, v: new THREE.Vector3(rand(-0.6, 0.6), rand(0.8, 1.6), rand(-0.6, 0.6)) }); } }
  function lift() {
    let best = null, bd = 1e9;
    for (const f of fish) { const d = Math.hypot(f.x - poi.x, f.z - poi.z); if (d < R * 0.9 && d < bd) { bd = d; best = f; } }
    splash(poi.x, poi.z, 8);
    if (!best) { poi.dura -= 3; ctx.sfx.drip(); return; }
    const cost = best.size * 300 * (best.gold ? 1.3 : 1);
    if (poi.dura > cost * 0.9) {
      poi.dura -= cost * 0.55; fish.splice(fish.indexOf(best), 1); caught.push(best); ctx.sfx.splash(); setTimeout(ctx.sfx.coin, 150);
      flying.push({ f: best, t: 0, x0: best.x, y0: 0.1, z0: best.z });
      if (!fish.length) { playing = false; over = true; endT = 1.2; }
    } else { best.v = best.sp * 3; tear(); }
  }
  function tear() { poi.torn = true; poi.down = false; over = true; playing = false; endT = 1.4; ctx.sfx.tear(); drawPaper(); }
  return api;
}

/* =====================================================================
   套圈圈
   ===================================================================== */
function Rings3D(ctx) {
  const S = baseScene(ctx, '#140a0e');
  const cam = new THREE.PerspectiveCamera(55, 1, 0.05, 40);
  cam.position.set(0, 1.7, 0); cam.lookAt(0, 0.15, -4.6);
  S.add(new THREE.HemisphereLight('#ffd8e8', '#2a1410', 0.6));
  const sp = new THREE.SpotLight('#ffe0c0', 40, 14, 0.7, 0.5, 2); sp.position.set(0, 3.5, -1.5); sp.target.position.set(0, 0, -5); S.add(sp, sp.target);
  const pl1 = new THREE.PointLight('#ff6aa8', 4, 8, 2); pl1.position.set(-1.8, 2, -6); S.add(pl1);
  const pl2 = new THREE.PointLight('#6ac8ff', 4, 8, 2); pl2.position.set(1.8, 2, -6); S.add(pl2);
  const TOP = 0.32, START = { x: 0, y: 1.12, z: 1.4 };
  const VALS = [10, 20, 40, 80], ZS = [3.3, 4.3, 5.3, 6.3], COLS = { 10: '#2e8b57', 20: '#8b5a2b', 40: '#2e6db4', 80: '#d4a017' };
  const W = (x, y, z) => new THREE.Vector3(x, y, -z); // 遊戲座標（z 往前）→ 世界
  // 桌面
  const felt = canvasTexture(512, 1024, (g, w, h) => {
    g.fillStyle = '#245c33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 4;
    ZS.forEach((z, i) => { const yy = h - (z + 0.5 - 2.4) / 4.8 * h; g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke();
      g.fillStyle = '#ffe9a8'; g.font = `900 46px ${SIGN_FONT}`; g.textAlign = 'left'; g.fillText('$' + VALS[i], 14, h - (z - 2.4) / 4.8 * h + 16); });
  });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 4.8), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.95 }));
  table.rotation.x = -Math.PI / 2; table.position.copy(W(0, 0, 4.8)); S.add(table);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4024', roughness: 0.55 });
  for (const x of [-1.8, 1.8]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 4.9), wood); r.position.copy(W(x, 0.06, 4.8)); S.add(r); }
  const front = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, 0.1), wood); front.position.copy(W(0, -0.19, 2.38)); S.add(front);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#1c120e', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.45; S.add(floor);
  // 布幕背板與燈泡
  const curtain = canvasTexture(512, 256, (g, w, h) => { for (let x = 0; x < w; x++) { const k = 0.6 + 0.4 * Math.sin(x * 0.12); g.fillStyle = `rgb(${120 * k | 0},${16 * k | 0},${36 * k | 0})`; g.fillRect(x, 0, 1, h); } });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), new THREE.MeshStandardMaterial({ map: curtain, roughness: 0.9 })); back.position.copy(W(0, 1.4, 7.6)); S.add(back);
  bulbRow(S, 2.6, -7.5, -2.6, 2.6, 16, ['#ffd27a', '#ff6a5a', '#7ae0ff', '#b0ff8a']);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: neonSignTex('套圈圈', '#ff3fb4'), toneMapped: false })); sign.position.copy(W(0, 2.15, 7.55)); S.add(sign);
  // 瓶子
  const prof = [[0, 0], [0.045, 0], [0.047, 0.02], [0.047, 0.17], [0.04, 0.2], [0.02, 0.24], [0.016, 0.3], [0.019, 0.32], [0, 0.32]].map(p => new THREE.Vector2(p[0], p[1]));
  const bottleGeo = new THREE.LatheGeometry(prof, 28);
  const labelGeo = new THREE.CylinderGeometry(0.0478, 0.0478, 0.065, 28, 1, true);
  const labelTex = {}; for (const v of VALS) labelTex[v] = canvasTexture(256, 64, (g, w, h) => { g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3261e'; g.font = `900 44px ${SIGN_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$' + v, w / 4, h / 2); g.fillText('$' + v, w * 3 / 4, h / 2); });
  let bottles = [], rings = [], pops = [], left, score, over, playing, swipe, t, readyT, endT;
  const RC = ['#ff3b30', '#ffcc00', '#34c7ff', '#5cff6a'];
  const ringGeo = new THREE.TorusGeometry(0.17, 0.018, 12, 48); ringGeo.rotateX(Math.PI / 2);
  const hand = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: RC[0], roughness: 0.35 })); S.add(hand);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false });
  const shadowGeo = new THREE.CircleGeometry(0.15, 24); shadowGeo.rotateX(-Math.PI / 2);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 }));
  const api = {
    is3d: true, scene: S, camera: cam,
    init() {
      for (const b of bottles) S.remove(b.g); for (const r of rings) { S.remove(r.m); S.remove(r.sh); }
      bottles = []; rings = []; pops = [];
      ZS.forEach((z, r) => { for (let i = 0; i < 5; i++) {
        const v = VALS[r], g = new THREE.Group();
        g.add(new THREE.Mesh(bottleGeo, new THREE.MeshPhysicalMaterial({ color: COLS[v], roughness: 0.05, transparent: true, opacity: 0.82, clearcoat: 1, envMapIntensity: 1.5 })));
        const lb = new THREE.Mesh(labelGeo, new THREE.MeshStandardMaterial({ map: labelTex[v], roughness: 0.6 })); lb.position.y = 0.09; g.add(lb);
        const b = { x: -1.2 + i * 0.6 + rand(-0.06, 0.06), z: z + rand(-0.08, 0.08), val: v, ringed: false, g };
        g.position.copy(W(b.x, 0, b.z)); S.add(g); bottles.push(b);
      } });
      left = 8; score = 0; over = false; playing = false; swipe = null; t = 0; readyT = 0; endT = 0;
    },
    start() { playing = true; },
    down(x, y) { if (!playing || left <= 0 || readyT > 0) return; swipe = { x0: x, y0: y, x, y, t0: performance.now(), pts: [[x, y]] }; },
    move(x, y) { if (swipe) { swipe.x = x; swipe.y = y; swipe.pts.push([x, y]); if (swipe.pts.length > 14) swipe.pts.shift(); } },
    up(x, y) {
      if (!swipe) return; const s = swipe; swipe = null;
      const dtS = Math.max(0.05, Math.min(0.6, (performance.now() - s.t0) / 1000));
      const dy = s.y0 - y, dx = x - s.x0; if (dy < 25) return;
      const H = innerHeight, Wd = innerWidth;
      const vz = clamp(dy / dtS / H * 3.3, 2.4, 10), vx = clamp(dx / dtS / Wd * 1.5 * (vz / 5), -2.6, 2.6), vy = 1.55 + vz * 0.33;
      const m = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: RC[(8 - left) % 4], roughness: 0.35 }));
      const sh = new THREE.Mesh(shadowGeo, shadowMat); S.add(m, sh);
      rings.push({ x: START.x, y: START.y, z: START.z, vx, vy, vz, state: 'fly', m, sh, spin: rand(-3, 3) }); left--; readyT = 0.45; ctx.sfx.whoosh();
    },
    cancel() { swipe = null; },
    update(dt) {
      t += dt; if (readyT > 0) readyT -= dt;
      const N = 6, d = dt / N;
      for (const r of rings) {
        if (r.state === 'on') { r.y += (0.03 - r.y) * dt * 6; }
        else if (r.state === 'fly') for (let k = 0; k < N && r.state === 'fly'; k++) {
          const py = r.y; r.vy -= 9.8 * d; r.x += r.vx * d; r.y += r.vy * d; r.z += r.vz * d;
          for (const b of bottles) {
            const dd = Math.hypot(r.x - b.x, r.z - b.z);
            if (py >= TOP && r.y < TOP) {
              if (dd < 0.1 && !b.ringed) { b.ringed = true; r.state = 'on'; r.x = b.x; r.z = b.z; r.y = TOP; score += b.val; ctx.sfx.clink(); setTimeout(ctx.sfx.coin, 150); pops.push(floatText(S, '+$' + b.val, W(b.x, 0.55, b.z))); break; }
              else if (dd < 0.21) { const nx = (r.x - b.x) / (dd || 1), nz = (r.z - b.z) / (dd || 1); r.vx = nx * 1.8 + r.vx * 0.25; r.vz = nz * 1.8 + r.vz * 0.25; r.vy = 1.4; ctx.sfx.clink(); }
            }
          }
          if (r.state === 'fly' && r.y <= 0.02) { r.y = 0.02; if (Math.abs(r.vy) > 1.4) { r.vy = -r.vy * 0.25; r.vx *= 0.45; r.vz *= 0.45; ctx.sfx.thunk(); } else { r.state = 'rest'; r.vx = r.vz = 0; } }
          if ((r.z > 7.3 && r.y < 1.4) || (Math.abs(r.x) > 1.9 && r.y < 0.4) || r.y < -1) r.state = 'lost';
        }
        r.m.visible = r.state !== 'lost'; r.sh.visible = r.state === 'fly';
        r.m.position.copy(W(r.x, r.y, r.z));
        if (r.state === 'fly') { r.m.rotation.x = Math.sin(t * 9 + r.spin) * 0.25; r.m.rotation.z = Math.cos(t * 7) * 0.2; } else { r.m.rotation.x *= 0.8; r.m.rotation.z *= 0.8; }
        r.sh.position.copy(W(r.x, 0.005, r.z));
      }
      hand.visible = playing && left > 0 && readyT <= 0;
      hand.position.copy(W(START.x, START.y + Math.sin(t * 2) * 0.01, START.z)); hand.material.color.set(RC[(8 - left) % 4]);
      tickFloats(S, pops, dt);
      if (playing && left <= 0 && !rings.some(r => r.state === 'fly')) { playing = false; over = true; endT = 1.2; }
      if (over) endT -= dt;
    },
    status() { return playing || over ? `剩 ${left} 個圈　　獎金 $${score}　　↑ 往上滑丟出去` : ''; },
    get done() { return over && endT <= 0; },
    result() { const n = bottles.filter(b => b.ringed).length; return { title: n ? `套中 ${n} 瓶！` : '一瓶都沒套中', prize: score, msg: score >= 120 ? '後排都套得到，老闆開始緊張了。' : n ? '丟出去的時候手腕放輕一點，圈圈比較穩。' : '滑的速度決定距離，先試試前排的瓶子。' }; },
    dispose() { },
  };
  return api;
}

/* =====================================================================
   射氣球
   ===================================================================== */
function Darts3D(ctx) {
  const S = baseScene(ctx, '#120c0a');
  const cam = new THREE.PerspectiveCamera(50, 1, 0.05, 30);
  cam.position.set(0, 1.62, 3.7); cam.lookAt(0, 1.6, 0);
  S.add(new THREE.HemisphereLight('#fff0e0', '#2a1a10', 0.7));
  const key = new THREE.SpotLight('#fff0d8', 30, 10, 0.8, 0.5, 2); key.position.set(0.5, 3.4, 2.4); key.target.position.set(0, 1.5, 0); S.add(key, key.target);
  const wall = canvasTexture(512, 512, (g, w, h) => { for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#4a2c1c' : '#42271a'; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y, w, 2); } });
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping; wall.repeat.set(2, 2);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ map: wall, roughness: 0.8 })); wl.position.set(0, 1.6, -0.08); S.add(wl);
  const cork = canvasTexture(512, 256, (g, w, h) => { g.fillStyle = '#c08a52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '80,45,20' : '235,200,150'},${Math.random() * 0.35})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.9, 0.06), new THREE.MeshStandardMaterial({ map: cork, roughness: 0.9 })); board.position.set(0, 1.5, -0.03); S.add(board);
  const frameM = new THREE.MeshStandardMaterial({ color: '#5a3418', roughness: 0.5 });
  for (const [x, y, w, h] of [[0, 2.48, 3.9, 0.08], [0, 0.52, 3.9, 0.08], [-1.9, 1.5, 0.08, 2.0], [1.9, 1.5, 0.08, 2.0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameM); f.position.set(x, y, 0); S.add(f); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: neonSignTex('射氣球', '#a066ff'), toneMapped: false })); sign.position.set(0, 2.85, 0); S.add(sign);
  bulbRow(S, 3.2, 0.05, -2.2, 2.2, 14, ['#ffd27a', '#ff6a5a', '#a066ff']);
  const COLS = ['#ff2a2a', '#00c7be', '#28c76f', '#1f7aff', '#ff3fa4', '#9b51e0', '#ff9500'];
  const balGeo = new THREE.SphereGeometry(0.15, 24, 18);
  balGeo.scale(0.92, 1.08, 0.9);
  const pos = balGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0) { const k = 1 - 0.28 * (-y / 0.162); pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); } } balGeo.computeVertexNormals();
  const knotGeo = new THREE.ConeGeometry(0.018, 0.03, 8); knotGeo.rotateX(Math.PI);
  let balloons = [], stuck = [], shards = [], flying = null, left, score, over, playing, t, endT;
  const aim = new THREE.Vector3(0, 1.5, 0.15), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.15), pt = new THREE.Vector3();
  const cross = new THREE.Group(); S.add(cross);
  const cm = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.9 });
  cross.add(new THREE.Mesh(new THREE.RingGeometry(0.035, 0.043, 32), cm));
  for (const [x, y, w, h] of [[0.06, 0, 0.04, 0.006], [-0.06, 0, 0.04, 0.006], [0, 0.06, 0.006, 0.04], [0, -0.06, 0.006, 0.04]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cm); b.position.set(x, y, 0); cross.add(b); }
  cross.add(new THREE.Mesh(new THREE.CircleGeometry(0.006, 12), new THREE.MeshBasicMaterial({ color: '#ff3b30', depthTest: false })));
  cross.renderOrder = 20; cross.children.forEach(c => c.renderOrder = 20);
  function makeDart() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6, roughness: 0.3 })); body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.05, 8), new THREE.MeshStandardMaterial({ color: '#ccc', metalness: 1, roughness: 0.2 })); tip.rotation.x = -Math.PI / 2; tip.position.z = -0.085; g.add(tip);
    const fm = new THREE.MeshStandardMaterial({ color: '#ff3b30', side: THREE.DoubleSide });
    for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.05), fm); f.position.z = 0.07; f.rotation.set(Math.PI / 2, i * Math.PI / 2, 0); g.add(f); }
    return g;
  }
  const sway = () => new THREE.Vector2(Math.sin(t * 1.7) * 0.06 + Math.sin(t * 3.3) * 0.025, Math.cos(t * 1.3) * 0.05 + Math.sin(t * 2.9) * 0.02);
  const api = {
    is3d: true, scene: S, camera: cam,
    init() {
      for (const b of balloons) S.remove(b.g); for (const d of stuck) S.remove(d); for (const s of shards) S.remove(s.m); if (flying) S.remove(flying.d);
      balloons = []; stuck = []; shards = []; flying = null;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
        const col = COLS[(r * 3 + c) % COLS.length];
        const g = new THREE.Group();
        const m = new THREE.Mesh(balGeo, new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }));
        g.add(m); const k = new THREE.Mesh(knotGeo, m.material); k.position.y = -0.175; g.add(k);
        const b = { g, m, x: -1.45 + c * 0.415 + rand(-0.02, 0.02), y: 0.88 + r * 0.42 + rand(-0.02, 0.02), alive: true, gold: false, ph: rand(0, 6) };
        g.position.set(b.x, b.y, 0.17); S.add(g); balloons.push(b);
      }
      for (let k = 0; k < 3; k++) { const b = pick(balloons); b.gold = true; b.m.material = new THREE.MeshPhysicalMaterial({ color: '#ffcc33', metalness: 0.7, roughness: 0.2, clearcoat: 1, emissive: '#5a3a00', emissiveIntensity: 0.6 }); b.g.children[1].material = b.m.material; }
      left = 10; score = 0; over = false; playing = false; t = 0; endT = 0;
    },
    start() { playing = true; },
    down(x, y) { api.move(x, y); },
    move(x, y) { if (pointerOnPlane(cam, x, y, plane, pt)) aim.set(clamp(pt.x, -1.8, 1.8), clamp(pt.y, 0.55, 2.45), 0.15); },
    up(x, y) {
      if (!playing || flying || left <= 0) return; api.move(x, y);
      const s = sway(); const target = new THREE.Vector3(aim.x + s.x, aim.y + s.y - 0.02, 0.03);
      const d = makeDart(); S.add(d);
      flying = { d, from: new THREE.Vector3(0.25, 0.95, 2.6), to: target, t: 0, dur: 0.32 }; left--; ctx.sfx.whoosh();
    },
    update(dt) {
      t += dt;
      for (const b of balloons) if (b.alive) { b.g.position.y = b.y + Math.sin(t * 1.5 + b.ph) * 0.012; b.g.rotation.z = Math.sin(t * 1.1 + b.ph) * 0.06; }
      if (flying) {
        flying.t += dt; const k = Math.min(1, flying.t / flying.dur);
        const p = flying.from.clone().lerp(flying.to, k); p.y += Math.sin(k * Math.PI) * 0.18; flying.d.position.copy(p);
        const ahead = flying.from.clone().lerp(flying.to, Math.min(1, k + 0.05)); ahead.y += Math.sin(Math.min(1, k + 0.05) * Math.PI) * 0.18; flying.d.lookAt(ahead); flying.d.rotateY(Math.PI);
        if (k >= 1) { hit(flying.to); stuck.push(flying.d); flying.d.position.copy(flying.to); flying.d.lookAt(flying.to.clone().add(new THREE.Vector3(0, 0, -1))); flying.d.rotateY(Math.PI); flying = null; if (left <= 0) { playing = false; over = true; endT = 1.2; } }
      }
      for (const s of shards) { s.t += dt; s.v.y -= 6 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.va * dt; s.m.rotation.y += s.va * dt; s.m.material.opacity = Math.max(0, 1 - s.t); }
      for (let i = shards.length - 1; i >= 0; i--) if (shards[i].t > 1) { S.remove(shards[i].m); shards.splice(i, 1); }
      const s = sway(); cross.position.set(aim.x + s.x, aim.y + s.y, 0.3); cross.visible = playing && !flying;
      if (over) endT -= dt;
    },
    status() { return playing || over ? `剩 ${left} 支飛鏢　　獎金 $${score}　　${ctx.isTouch ? '拖曳瞄準，放開射出' : '移動瞄準，點一下射出'}` : ''; },
    get done() { return over && endT <= 0; },
    result() { const n = balloons.filter(b => !b.alive).length; return { title: n ? `射破 ${n} 顆！` : '一顆都沒破', prize: score, msg: n >= 8 ? '百發百中，老闆要去補氣球了。' : n ? '準心晃到中間時放開最準。' : '準心會晃，等它晃回中間再放手。' }; },
    dispose() { },
  };
  const shardGeo = new THREE.PlaneGeometry(0.04, 0.03);
  function hit(p) {
    let hb = null;
    for (const b of balloons) { if (!b.alive) continue; if (Math.hypot(b.g.position.x - p.x, b.g.position.y - p.y) < 0.155) { hb = b; break; } }
    if (hb) {
      hb.alive = false; hb.g.visible = false; const v = hb.gold ? 30 : 8; score += v; ctx.sfx.pop();
      for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(shardGeo, new THREE.MeshStandardMaterial({ color: hb.m.material.color, side: THREE.DoubleSide, transparent: true })); m.position.copy(hb.g.position); S.add(m); const a = rand(0, TAU); shards.push({ m, t: 0, v: new THREE.Vector3(Math.cos(a) * rand(0.5, 1.4), Math.sin(a) * rand(0.5, 1.4) + 0.6, rand(0.2, 0.8)), va: rand(-10, 10) }); }
    } else ctx.sfx.thunk();
  }
  return api;
}

/* =====================================================================
   推幣機（cannon-es 物理，單位：公寸）
   ===================================================================== */
function Pusher3D(ctx) {
  const S = baseScene(ctx, '#0c0812');
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  cam.position.set(0, 13.5, 14.5); cam.lookAt(0, 0, 0.8);
  S.add(new THREE.HemisphereLight('#d8d0ff', '#20140c', 0.5));
  const top = new THREE.PointLight('#fff2d6', 120, 30, 2); top.position.set(0, 9, 1); S.add(top);
  const rimL = new THREE.PointLight('#ff3fb4', 40, 20, 2); rimL.position.set(-7, 4, 3); S.add(rimL);
  const rimR = new THREE.PointLight('#3fd0ff', 40, 20, 2); rimR.position.set(7, 4, 3); S.add(rimR);
  const chrome = new THREE.MeshStandardMaterial({ color: '#e6e9ee', metalness: 1, roughness: 0.18 });
  const deckTex = canvasTexture(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a1a5a'); gr.addColorStop(1, '#7a2a6a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,220,120,0.35)'; g.lineWidth = 6;
    for (let i = 0; i < 4; i++) { const y = 160 + i * 90; g.beginPath(); g.moveTo(w / 2 - 80, y); g.lineTo(w / 2, y + 50); g.lineTo(w / 2 + 80, y); g.stroke(); }
    g.fillStyle = 'rgba(255,230,140,0.85)'; g.font = `900 64px ${SIGN_FONT}`; g.textAlign = 'center'; g.fillText('推推看', w / 2, 110);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 10), [chrome, chrome, new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.35, metalness: 0.2 }), chrome, chrome, chrome]); deck.position.set(0, -0.5, 0); S.add(deck);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(12.8, 9, 0.4), new THREE.MeshStandardMaterial({ color: '#1a0f26', roughness: 0.6 })); backW.position.set(0, 3.5, -5.7); S.add(backW);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: neonSignTex('推幣機', '#ff3a2a'), toneMapped: false })); sign.position.set(0, 6.4, -5.45); S.add(sign);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 7), chrome); side.position.set(sx * 6.2, 0.7, -1.5); S.add(side);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 8), new THREE.MeshPhysicalMaterial({ color: '#bfe4ff', roughness: 0.02, transparent: true, opacity: 0.12, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }));
    glass.rotation.y = Math.PI / 2; glass.position.set(sx * 6.45, 4, -0.5); S.add(glass);
    for (let k = 0; k < 12; k++) { const c = ['#ff3fb4', '#3fd0ff', '#ffd23a'][k % 3]; const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3 })); b.position.set(sx * 6.5, 0.4 + k * 0.65, 4.6); S.add(b); }
  }
  const tray = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 2.2), new THREE.MeshStandardMaterial({ color: '#2a1a08', roughness: 0.4, metalness: 0.5, emissive: '#ffb000', emissiveIntensity: 0.25 })); tray.position.set(0, -3.2, 6.2); S.add(tray);
  const trayGlow = new THREE.PointLight('#ffb000', 20, 8, 2); trayGlow.position.set(0, -1.5, 6.2); S.add(trayGlow);
  const pusherMesh = new THREE.Mesh(new THREE.BoxGeometry(12, 1.2, 4), [chrome, chrome, new THREE.MeshStandardMaterial({ color: '#c62a3a', roughness: 0.3, metalness: 0.4 }), chrome, chrome, chrome]); S.add(pusherMesh);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 0.6), chrome); bar.position.set(0, 2.0, -4.9); S.add(bar);
  // 投幣口指示
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 24), new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ff9a00', emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 })); chute.position.set(0, 7, -0.8); S.add(chute);
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 7, 6), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.35 })); S.add(guide);
  // 金幣
  const MAXC = 170;
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.09, 28);
  const coinMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.28, envMapIntensity: 1.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ff5a3a', metalness: 0.9, roughness: 0.25, emissive: '#5a0a00', emissiveIntensity: 0.6 });
  const coinsIM = new THREE.InstancedMesh(coinGeo, coinMat, MAXC); coinsIM.count = 0; coinsIM.frustumCulled = false; S.add(coinsIM);
  const redIM = new THREE.InstancedMesh(coinGeo, redMat, 20); redIM.count = 0; redIM.frustumCulled = false; S.add(redIM);
  let CANNON = null, world = null, pusherBody = null, coins = [], stock, won, drops, t, playing, over, endT, aimX = 0, lastDrop = 0, idleT = 0, floats = [], lastClink = 0, ready = false, pending = null;
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  async function ensurePhysics() {
    if (CANNON) return;
    CANNON = await import('cannon-es');
  }
  function buildWorld() {
    world = new CANNON.World({ gravity: new CANNON.Vec3(0, -40, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world); world.allowSleep = true;
    world.solver.iterations = 8;
    const mCoin = new CANNON.Material('coin'), mStatic = new CANNON.Material('static');
    world.addContactMaterial(new CANNON.ContactMaterial(mCoin, mStatic, { friction: 0.25, restitution: 0.05 }));
    world.addContactMaterial(new CANNON.ContactMaterial(mCoin, mCoin, { friction: 0.3, restitution: 0.05 }));
    const addStatic = (hx, hy, hz, x, y, z) => { const b = new CANNON.Body({ mass: 0, material: mStatic }); b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz))); b.position.set(x, y, z); world.addBody(b); return b; };
    addStatic(6, 0.5, 5, 0, -0.5, 0);            // 台面
    addStatic(6.4, 5, 0.2, 0, 4, -5.7);           // 後牆
    addStatic(0.2, 3, 3.5, -6.2, 2, -1.5);        // 左牆（前段開口）
    addStatic(0.2, 3, 3.5, 6.2, 2, -1.5);         // 右牆
    addStatic(6, 0.4, 0.3, 0, 2.0, -4.9);         // 上方擋桿
    addStatic(0.2, 6, 10, -6.6, 4, 0); addStatic(0.2, 6, 10, 6.6, 4, 0); // 玻璃（防止飛出）
    pusherBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: mStatic });
    pusherBody.addShape(new CANNON.Box(new CANNON.Vec3(6, 0.6, 2))); pusherBody.position.set(0, 0.6, -3.5); world.addBody(pusherBody);
    api._mCoin = mCoin;
  }
  function addCoin(x, y, z, red = false, vy = 0) {
    if (coins.length >= MAXC + 18) return null;
    const b = new CANNON.Body({ mass: 1, material: api._mCoin, linearDamping: 0.12, angularDamping: 0.35, sleepSpeedLimit: 0.2, sleepTimeLimit: 0.6 });
    b.addShape(new CANNON.Cylinder(0.42, 0.42, 0.09, 8));
    b.position.set(x, y, z); b.quaternion.setFromEuler(rand(-0.2, 0.2), rand(0, 6), rand(-0.2, 0.2)); b.velocity.set(0, vy, 0);
    b.addEventListener('collide', e => { const iv = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (iv > 3 && t - lastClink > 0.04) { lastClink = t; ctx.sfx.tink && ctx.sfx.tink(Math.min(1, iv / 12)); } });
    world.addBody(b); const c = { b, red }; coins.push(c); return c;
  }
  function stepPusher(time) {
    const w = 1.3, z0 = -2.5, amp = 1.0;
    const z = z0 + Math.sin(time * w) * amp; const vz = Math.cos(time * w) * amp * w;
    pusherBody.velocity.set(0, 0, vz); pusherBody.position.z = z;
    return z;
  }
  let preSteps = 0;
  function prefill() {
    const n = ctx.isTouch || ctx.lite ? 50 : 72;
    for (let i = 0; i < n; i++) addCoin(rand(-5.4, 5.4), rand(0.1, 1.4), rand(-0.6, 4.6));
    for (let i = 0; i < 12; i++) addCoin(rand(-5.4, 5.4), 1.4 + rand(0, 0.6), rand(-4.5, -1.8));
    preSteps = 0;
  }
  function prefillTick() { // 分散到多個畫格讓金幣沉降，不卡畫面
    for (let k = 0; k < 15 && preSteps < 150; k++, preSteps++) { stepPusher(preSteps / 60); world.step(1 / 60); cull(true); }
    if (preSteps >= 150) ready = true;
  }
  function cull(silent) {
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i], p = c.b.position;
      if (p.y < -1.5) {
        world.removeBody(c.b); coins.splice(i, 1);
        if (silent) continue;
        if (p.z > 4.8 && Math.abs(p.x) < 6.2) {
          const n = c.red ? 10 : 1; won += n; stock += n; idleT = 0;
          ctx.sfx.coin(); floats.push(floatText(S, '+' + n, new THREE.Vector3(p.x, 1.5, 5.2), c.red ? '#ff7a5a' : '#ffe066'));
          floats[floats.length - 1].s.scale.set(3, 1.1, 1);
        }
      }
    }
  }
  const api = {
    is3d: true, scene: S, camera: cam, cashout: null,
    init() {
      stock = 20; won = 0; drops = 0; t = 0; playing = false; over = false; endT = 0; idleT = 0; floats.forEach(f => S.remove(f.s)); floats = [];
      ready = false;
      pending = ensurePhysics().then(() => { coins = []; buildWorld(); prefill(); api._prefilling = true; });
    },
    start() { playing = true; api.cashout = () => { if (playing) { playing = false; over = true; endT = 0.2; } }; },
    down(x, y) { api.move(x, y); },
    move(x, y) { aimX = clamp((x / innerWidth - 0.5) * 13, -5.2, 5.2); },
    up(x, y) {
      api.move(x, y);
      if (!playing || !ready || stock <= 0 || t - lastDrop < 0.22) return;
      lastDrop = t; stock--; drops++; idleT = 0;
      const red = drops % 15 === 0;
      addCoin(aimX + rand(-0.15, 0.15), 6.6, -0.8 + rand(-0.2, 0.2), red, -4);
      ctx.sfx.drip();
    },
    update(dt) {
      t += dt;
      chute.position.x += (aimX - chute.position.x) * Math.min(1, dt * 12);
      guide.position.set(chute.position.x, 3.4, -0.8); guide.visible = playing;
      tickFloats(S, floats, dt, 1.5);
      if (!ready) { if (api._prefilling && world) { prefillTick(); render(); if (ready) api._prefilling = false; } return; }
      stepPusher(t);
      world.step(1 / 60, Math.min(dt, 1 / 30), 2);
      pusherMesh.position.set(pusherBody.position.x, pusherBody.position.y, pusherBody.position.z);
      cull(false);
      render();
      if (playing) { idleT += dt; if (stock <= 0 && idleT > 5) { playing = false; over = true; endT = 0.6; } }
      if (over) endT -= dt;
    },
    status() { return playing || over ? `代幣 ${stock} 枚　　推下來 ${won} 枚　　${ctx.isTouch ? '左右移動、放開投幣' : '左右移動、點一下投幣'}` : (ready ? '' : '機台準備中…'); },
    get done() { return over && endT <= 0; },
    result() {
      const prize = Math.round(stock * 2.5);
      return { title: won ? `推下來 ${won} 枚！` : '金幣都卡在邊邊…', prize, msg: won >= 20 ? '整排一起掉，旁邊的人都在看你！' : won ? `手上剩 ${stock} 枚代幣，每枚換 $2.5。` : '投在推板正前方，金幣比較容易被推下去。' };
    },
    dispose() { coins = []; world = null; api.cashout = null; },
  };
  function render() {
    let n = 0, r = 0;
    for (const c of coins) {
      const p = c.b.position, qq = c.b.quaternion;
      mtx.compose(v3.set(p.x, p.y, p.z), q.set(qq.x, qq.y, qq.z, qq.w), one);
      if (c.red) { if (r < 20) redIM.setMatrixAt(r++, mtx); }
      else if (n < MAXC) coinsIM.setMatrixAt(n++, mtx);
    }
    coinsIM.count = n; redIM.count = r; coinsIM.instanceMatrix.needsUpdate = true; redIM.instanceMatrix.needsUpdate = true;
  }
  return api;
}
