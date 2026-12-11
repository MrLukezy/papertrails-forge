// 小游戏运行时缺失的 Web API polyfill。必须在 three / game.js 之前加载。
// 只补模块顶层就会用到的最小面，不做完整规范实现。
// 安全安装：宿主可能把全局定义成 getter-only（真机曾因此整包崩溃），赋值失败时改 defineProperty/合并。
function safeInstall(name, value) {
  try {
    globalThis[name] = value;
    if (globalThis[name] === value) return;
  } catch (e) {}
  try {
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
    if (globalThis[name] === value) return;
  } catch (e) {}
  try {
    const host = globalThis[name];
    if (host && typeof host === 'object') {
      for (const k of Object.keys(value)) {
        try { host[k] = value[k]; } catch (e) {}
      }
    }
  } catch (e) {}
}

if (typeof globalThis.URLSearchParams === 'undefined') {
  safeInstall('URLSearchParams', class URLSearchParams {
    constructor(init) {
      this._m = new Map();
      let s = '';
      if (typeof init === 'string') s = init;
      else if (init && typeof init === 'object') {
        for (const k of Object.keys(init)) this._m.set(k, String(init[k]));
        return;
      }
      s = s.replace(/^[?#]/, '');
      if (!s) return;
      for (const pair of s.split('&')) {
        if (!pair) continue;
        const i = pair.indexOf('=');
        const k = decodeURIComponent(i < 0 ? pair : pair.slice(0, i));
        const v = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1));
        this._m.set(k, v);
      }
    }
    has(k) { return this._m.has(k); }
    get(k) { return this._m.has(k) ? this._m.get(k) : null; }
    set(k, v) { this._m.set(k, String(v)); }
    forEach(f) { this._m.forEach((v, k) => f(v, k, this)); }
    toString() { return [...this._m].map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&'); }
  });
}

if (typeof globalThis.location === 'undefined') {
  safeInstall('location', { search: '', href: '', hash: '', pathname: '/', protocol: 'file:', host: '', hostname: '' });
}

// 真机实测（Android 17 / wx 8.0.80）：performance 缺失 → game.js 构造期 performance.now() 抛错启动即死
if (typeof globalThis.performance === 'undefined') {
  const __t0 = Date.now();
  safeInstall('performance', { now: () => Date.now() - __t0, timeOrigin: __t0 });
}
if (typeof globalThis.cancelAnimationFrame === 'undefined') {
  safeInstall('cancelAnimationFrame', (id) => { try { clearTimeout(id); } catch (e) {} });
}