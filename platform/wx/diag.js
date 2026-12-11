// 真机诊断包：不加载 three.js / 游戏代码，只把设备信息与逐项能力探测结果画到屏幕上。
// 用于定位"进度满后卡死"：若本包也卡死 → 微信启动层问题；若显示 → 截图即可定位缺失能力。
const c = wx.createCanvas();
const ctx = c.getContext('2d');
const W = c.width, H = c.height;
const lines = [];
function draw() {
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#7fd48a';
  ctx.font = '14px monospace';
  const lh = 20;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(String(lines[i]).slice(0, 60), 12, 24 + i * lh);
  }
}
function log(s) { lines.push(s); draw(); }
function probe(name, fn) {
  try {
    const r = fn();
    log(name + ': ' + (r === undefined ? 'ok' : String(r).slice(0, 40)));
  } catch (e) {
    log(name + ': ERR ' + String(e && e.message || e).slice(0, 40));
  }
}

log('== 纸片人大冒险 真机诊断 v1.2.5 ==');
probe('sys', () => {
  const si = wx.getSystemInfoSync();
  return `${si.platform}/${si.model}/${si.system}/wx${si.version}/lib${si.SDKVersion}`;
});
probe('screen', () => {
  const si = wx.getSystemInfoSync();
  return `${si.windowWidth}x${si.windowHeight} dpr${si.pixelRatio}`;
});
probe('globalThis', () => typeof globalThis);
probe('Proxy', () => typeof Proxy);
probe('URLSearchParams', () => typeof URLSearchParams);
probe('location', () => typeof location);
probe('performance', () => typeof performance);
probe('rAF', () => typeof requestAnimationFrame);
probe('canvas2d', () => (ctx ? 'ok' : 'null'));
probe('webgl1', () => {
  const g = wx.createCanvas().getContext('webgl');
  if (!g) return 'NULL';
  const e = g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 36) : 'ok(no dbg)';
});
probe('webgl2', () => {
  const g = wx.createCanvas().getContext('webgl2');
  if (!g) return 'NULL';
  const e = g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 36) : 'ok(no dbg)';
});
probe('webaudio', () => typeof wx.createWebAudioContext);
probe('storage', () => { wx.setStorageSync('__diag', '1'); return wx.getStorageSync('__diag'); });
probe('fs', () => typeof wx.getFileSystemManager);
probe('modal', () => { wx.showLoading({ title: 'diag' }); wx.hideLoading(); return 'ok'; });
log('== 探测完成，请截图本屏 ==');
setTimeout(() => { log('timer fired +2s'); }, 2000);
requestAnimationFrame(() => { log('rAF fired'); });