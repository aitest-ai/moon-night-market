// 2D 平面版：沒有 WebGL 時用卡片逛夜市。小吃、2D 小遊戲、遊樂設施、打賞、集章、任務與成就都和 3D 版共用同一份存檔
import { STALLS, initUI, ui } from './ui.js';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GAMES_2D = ['goldfish', 'rings', 'darts'];
const RIDES = [
  { id: 'ferris', name: '摩天輪', price: 40, icon: '🎡', says: '整條夜市的燈都在腳下。', secs: 7 },
  { id: 'cups', name: '旋轉咖啡杯', price: 30, icon: '☕', says: '轉啊轉，小心頭暈！', secs: 6 },
  { id: 'carousel', name: '旋轉木馬', price: 30, icon: '🎠', says: '音樂盒的旋律響起來了。', secs: 6 },
  { id: 'pirate', name: '海盜船', price: 40, icon: '🏴‍☠️', says: '越盪越高，抓緊扶手！', secs: 6 },
  { id: 'train', name: '高架小火車', price: 30, icon: '🚂', says: '從高架上看廣場繞一圈。', secs: 7 },
];
const TIPS = [
  { id: 'busker', name: '街頭歌手', icon: '🎸', says: '歌手笑著跟你揮手：「下一首送給你！」' },
  { id: 'juggler', name: '雜耍表演', icon: '🤹', says: '雜耍藝人把球拋得超高：「謝謝老闆！」' },
  { id: 'magician', name: '街頭魔術', icon: '🎩', says: '魔術師對你眨眨眼，帽子裡飛出一隻紙鴿。' },
];
const FOOD_ICON = { chicken: '🍗', oyster: '🍳', cake: '🧁', douhua: '🍮', luwei: '🍢', misua: '🍜', boba: '🧋', tofu: '🫕', pepper: '🥟', sausage: '🌭', corn: '🌽', sweet: '🍠', candy: '🍡' };
const GAME_ICON = { goldfish: '🐟', rings: '⭕', darts: '🎈', pusher: '🪙', ninegrid: '🧱', pachinko: '🎰', claw: '🧸' };

document.body.classList.add('flat-mode');
$('#scene').hidden = true;
const reason = window.__nmFlatReason;
const tag = document.querySelector('#start .tagline');
if (tag) tag.insertAdjacentHTML('beforeend', `<br><span class="flat-note">${reason === 'chosen' ? '目前是 2D 平面版。' : '這台裝置沒辦法顯示 3D，已改用 <b>2D 平面版</b>：小吃、三種小遊戲、遊樂設施和成就都能玩。'}</span>`);
$('#ctrlText').innerHTML = '點卡片就能跟攤位互動<br>小遊戲用滑鼠或手指操作';
$('#hint').textContent = '點卡片點餐、玩遊戲、搭遊樂設施';
$('#photoBtn').hidden = true;

const flat = document.createElement('main');
flat.id = 'flat'; flat.hidden = true;
document.body.appendChild(flat);

function card(o) {
  return `<button class="fcard${o.done ? ' done' : ''}${o.off ? ' off' : ''}" data-act="${o.act}" data-id="${esc(o.id)}" ${o.off ? 'aria-disabled="true"' : ''}>
    <span class="fi">${o.icon}</span><span class="fn">${esc(o.name)}</span><span class="fp">${o.sub}</span></button>`;
}
function render() {
  const foods = STALLS.filter(s => s.type === 'food'), games = STALLS.filter(s => s.type === 'game');
  flat.innerHTML = `
  <section><h2>小吃街 <small>吃過就蓋章</small></h2><div class="fgrid">${foods.map(f => card({ act: 'stall', id: f.id, icon: FOOD_ICON[f.id] || '🍽️', name: f.name, sub: (ui.hasStamp && ui.hasStamp(f.id) ? '✔ 吃過・' : '') + '$' + f.price, done: ui.hasStamp && ui.hasStamp(f.id) })).join('')}</div></section>
  <section><h2>夜市遊戲 <small>贏了可以換錢</small></h2><div class="fgrid">${games.map(g => { const ok = GAMES_2D.includes(g.game); return card({ act: ok ? 'stall' : 'locked', id: g.id, icon: GAME_ICON[g.game] || '🎯', name: g.name, sub: ok ? '$' + g.price : '3D 版限定', off: !ok }); }).join('')}</div></section>
  <section><h2>街尾廣場 <small>遊樂設施與街頭表演</small></h2><div class="fgrid">${RIDES.map(r => card({ act: 'ride', id: r.id, icon: r.icon, name: r.name, sub: '$' + r.price })).join('')}${TIPS.map(t => card({ act: 'tip', id: t.id, icon: t.icon, name: t.name, sub: '打賞 $10' })).join('')}</div></section>
  <p class="flat-foot">${window.__nmHasGL ? '<a href="./" id="go3d">切換到 3D 版</a>' : '這台裝置沒有 WebGL，所以只能用 2D 版。'}</p>`;
}
flat.addEventListener('click', e => {
  const b = e.target.closest('.fcard'); if (!b || ui.panel || riding) return;
  const id = b.dataset.id, act = b.dataset.act;
  if (act === 'stall') ui.interact(id);
  else if (act === 'locked') ui.toast('這個遊戲需要 3D 畫面，換到有顯示卡的電腦或手機就能玩。');
  else if (act === 'ride') startRide(RIDES.find(r => r.id === id));
  else if (act === 'tip') { const t = TIPS.find(x => x.id === id); if (ui.trySpend(10)) { ui.tipped(id); ui.toast(`你打賞了 <strong>$10</strong>，${t.says}`); } }
});

/* 遊樂設施：一段簡單的動畫卡 */
let riding = null;
const rideBox = document.createElement('div');
rideBox.id = 'flatRide'; rideBox.className = 'overlay'; rideBox.hidden = true;
rideBox.innerHTML = '<div class="board"><h2 id="frName"></h2><div class="fr-stage"><span id="frIcon"></span></div><p class="says" id="frSays"></p><div class="loadtrack"><div id="frBar"></div></div><div class="row-btns"><button class="btn-plain" id="frStop">提早下車</button></div></div>';
document.body.appendChild(rideBox);
function startRide(r) {
  if (!ui.trySpend(r.price)) return;
  riding = { r, t: 0 }; ui.rideDone(r.id);
  $('#frName').textContent = r.name; $('#frIcon').textContent = r.icon; $('#frIcon').dataset.kind = r.id; $('#frSays').textContent = r.says;
  rideBox.hidden = false; $('#frStop').focus();
}
function endRide(msg) { riding = null; rideBox.hidden = true; if (msg) ui.toast(msg); }
$('#frStop').addEventListener('click', () => endRide());
addEventListener('keydown', e => { if (e.code === 'Escape' && riding) endRide(); });

/* 迴圈：只負責 2D 小遊戲的更新與遊樂設施進度 */
let last = performance.now(), lastPanel = undefined;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (ui.panel === 'game') ui.mgTick(dt);
  if (riding) { riding.t += dt; $('#frBar').style.width = Math.min(100, riding.t / riding.r.secs * 100) + '%'; if (riding.t >= riding.r.secs) endRide('到站囉，歡迎再來！'); }
  if (ui.panel !== lastPanel) { lastPanel = ui.panel; if (!ui.panel && ui.started) render(); }
}

initUI({ isTouch: false, qLabel: '2D', onQuality: () => { if (window.__nmHasGL) location.href = './'; else ui.toast('這台裝置沒有 WebGL，只能用 2D 平面版。'); }, high: false });
$('#qualityBtn').textContent = window.__nmHasGL ? '切換 3D' : '畫面：2D';
render();
$('#loadTxt').textContent = '準備好了（2D 平面版）';
$('#loadBar').style.width = '100%';
const sb = $('#startBtn'); sb.disabled = false; sb.textContent = '進場逛逛';
sb.addEventListener('click', () => { flat.hidden = false; const j = $('#joy'); if (j) j.hidden = true; render(); });
requestAnimationFrame(tick);
window.__nm = { flat: true, ui };
