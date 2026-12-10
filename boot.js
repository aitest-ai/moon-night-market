// 入口：有 WebGL 就載入 3D 版；沒有（或網址加 ?2d）就載入 2D 平面版，讓沒有顯示卡的裝置也能逛
function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
const want2d = /[?&]2d\b/.test(location.search);
window.__nmHasGL = hasGL();
if (!want2d && window.__nmHasGL) {
  import('./main.js').catch(e => { console.error('3D 版啟動失敗，改用 2D 平面版', e); window.__nmFlatReason = 'error'; import('./flat.js'); });
} else {
  window.__nmFlatReason = want2d ? 'chosen' : 'nogl';
  import('./flat.js');
}
