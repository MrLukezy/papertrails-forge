// 微信小游戏 Canvas HUD 兼容层
// 实现 game.js 用到的 DOM API 子集（getElementById / innerHTML / classList / style /
// appendChild / querySelector / addEventListener ...），把全部 UI 画到一块离屏 2D canvas，
// 由 adapter.js 在每帧 3D 渲染后合成上屏。网页版代码零改动。

let _dirty = true;
export function dirty() { _dirty = true; }
export function isDirty() { return _dirty; }
export function clearDirty() { _dirty = false; }

// ---------------------------------------------------------------- 迷你 DOM
class ClassList {
  constructor() { this.set = new Set(); }
  add(...c) {
    let changed = false;
    c.forEach((x) => { if (x && !this.set.has(x)) { this.set.add(x); changed = true; } });
    if (changed) dirty();
  }
  remove(...c) {
    let changed = false;
    c.forEach((x) => { if (this.set.delete(x)) changed = true; });
    if (changed) dirty();
  }
  toggle(c, force) {
    const on = force === undefined ? !this.set.has(c) : !!force;
    if (on === this.set.has(c)) return on;
    if (on) this.set.add(c); else this.set.delete(c);
    dirty(); return on;
  }
  contains(c) { return this.set.has(c); }
}

function makeStyle(owner) {
  const store = { _props: {} };
  store.setProperty = (k, v) => { store._props[k] = v; dirty(); };
  store.getPropertyValue = (k) => store._props[k] || '';
  return new Proxy(store, {
    set(t, k, v) { t[k] = v; if (!owner || owner.id !== 'cursor') dirty(); return true; },
    get(t, k) { return t[k]; },
  });
}

const decode = (s) => String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export class El {
  constructor(tag, id, realCanvas) {
    this.tagName = (tag || 'div').toUpperCase();
    this.id = id || '';
    this.children = [];
    this.parent = null;
    this._text = '';
    this._html = '';
    this.classList = new ClassList();
    this.style = makeStyle(this);
    this.dataset = {};
    this.attrs = {};
    this.title = '';
    this._listeners = {};
    this._canvas = realCanvas || null;
    if (realCanvas) { this._width = realCanvas.width; this._height = realCanvas.height; }
  }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; dirty(); }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children = parseHTML(String(v), this); dirty(); }
  get className() { return [...this.classList.set].join(' '); }
  set className(v) { this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); dirty(); }
  setAttribute(k, v) { this.attrs[k] = v; }
  appendChild(c) { c.parent = this; this.children.push(c); dirty(); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); dirty(); return c; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children[this.children.length - 1] || null; }
  addEventListener(t, f) { (this._listeners[t] || (this._listeners[t] = [])).push(f); }
  removeEventListener() {}
  dispatch(t, e) {
    const ev = e || { preventDefault() {}, stopPropagation() {}, clientX: 0, clientY: 0 };
    (this._listeners[t] || []).slice().forEach((f) => f(ev));
  }
  _query(sel, out) {
    for (const c of this.children) {
      const hit = sel[0] === '.' ? c.classList.contains(sel.slice(1)) : c.tagName === sel.toUpperCase();
      if (hit) out.push(c);
      c._query(sel, out);
    }
    return out;
  }
  querySelector(sel) { return this._query(sel, [])[0] || null; }
  querySelectorAll(sel) { return this._query(sel, []); }
  getBoundingClientRect() {
    if (this.id === 'stick') {
      const L = parseFloat(this.style.left) || 0, T = parseFloat(this.style.top) || 0;
      return { left: L - 66, top: T - 66, width: 132, height: 132, right: L + 66, bottom: T + 66 };
    }
    const r = layoutRect(this);
    return { left: r.x, top: r.y, width: r.w, height: r.h, right: r.x + r.w, bottom: r.y + r.h };
  }
  get offsetTop() { return layoutRect(this).y; }
  get offsetHeight() { return layoutRect(this).h; }
  // canvas 能力（atlas / mapcv / 纹理画布）
  getContext(type) { return this._canvas ? this._canvas.getContext(type) : null; }
  get width() { return this._canvas ? this._canvas.width : this._width; }
  set width(v) { if (this._canvas) this._canvas.width = v; this._width = v; dirty(); }
  get height() { return this._canvas ? this._canvas.height : this._height; }
  set height(v) { if (this._canvas) this._canvas.height = v; this._height = v; dirty(); }
  toDataURL(...a) { return this._canvas ? this._canvas.toDataURL(...a) : ''; }
}

// 只解析本项目模板用到的 HTML 子集：span/button/b/i/em + class/data-i/style/title 属性
function parseHTML(html, parent) {
  const root = [];
  const stack = [{ children: root }];
  const re = /<([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|<\/([a-zA-Z][\w-]*)\s*>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[1]) {
      const el = new El(m[1]);
      el.parent = parent;
      const attrRe = /([\w:-]+)(?:\s*=\s*"([^"]*)")?/g;
      let a;
      while ((a = attrRe.exec(m[2] || ''))) {
        const k = a[1], v = a[2] === undefined ? '' : a[2];
        if (k === 'class') el.className = v;
        else if (k.indexOf('data-') === 0) el.dataset[k.slice(5)] = v;
        else if (k === 'style') {
          const sr = /--([\w-]+)\s*:\s*([^;]+)/g;
          let s;
          while ((s = sr.exec(v))) el.style.setProperty('--' + s[1], s[2].trim());
        } else el.attrs[k] = v;
      }
      top.children.push(el);
      if (!m[3]) stack.push(el);
    } else if (m[4]) {
      if (stack.length > 1) stack.pop();
    } else if (m[5]) {
      const t = decode(m[5]).trim();
      if (t && stack.length > 1) stack[stack.length - 1]._text += t;
    }
  }
  return root;
}

// ---------------------------------------------------------------- 注册表
const registry = new Map();
export function el(id) {
  if (!registry.has(id)) registry.set(id, new El('div', id));
  return registry.get(id);
}
export function wrapCanvas(id, realCanvas) {
  const e = new El('canvas', id, realCanvas);
  registry.set(id, e);
  return e;
}
// 预建带子结构的节点
(function preset() {
  const pointer = el('pointer');
  pointer.appendChild(new El('b'));
  pointer.appendChild(new El('i'));
  for (const kind of ['heal', 'swift', 'fury']) {
    const b = el('pot-' + kind);
    b.appendChild(new El('b'));
    b.appendChild(new El('em'));
    b.appendChild(new El('i'));
  }
})();

// ---------------------------------------------------------------- 画布与布局
let hudCanvas = null, ctx = null, mapCanvas = null;
let LW = 390, LH = 844, DPR = 2, safeTop = 0, safeBottom = 0;
let hudLeftRect = { x: 10, y: 10, w: 170, h: 120 };
let hits = [];

export function init() {
  if (hudCanvas) return;
  hudCanvas = wx.createCanvas(); // 非首块 → 离屏
  ctx = hudCanvas.getContext('2d');
  mapCanvas = wx.createCanvas();
  mapCanvas.width = 240; mapCanvas.height = 240;
  wrapCanvas('mapcv', mapCanvas);
}
export function canvas() { return hudCanvas; }
export function resize(w, h, dpr) {
  LW = w; LH = h; DPR = dpr;
  if (!hudCanvas) return;
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  safeTop = (info.safeArea && info.safeArea.top) || 0;
  safeBottom = info.safeArea ? Math.max(0, h - info.safeArea.bottom) : 0;
  dirty();
}
function layoutRect(e) {
  if (e.id === 'hud-left') return hudLeftRect;
  return { x: 0, y: 0, w: 0, h: 0 };
}

// ---------------------------------------------------------------- 绘制工具
const PAPER = '#f1e4c6', PAPER_HI = '#fbf6ea', INK = '#5a3a28', INK_DARK = '#2a1a12', RED = '#c8552a';
const SERIF = 'Georgia,"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function paper(x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(30,15,5,0.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = PAPER; rr(x, y, w, h, 3); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,58,40,0.25)'; ctx.lineWidth = 1;
  rr(x + 0.5, y + 0.5, w - 1, h - 1, 3); ctx.stroke();
}
function txt(s, x, y, size, color, align = 'left', weight = 400, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(s, x, y);
  ctx.restore();
}
function shadowTxt(s, x, y, size, color, align = 'center', weight = 400) {
  ctx.save();
  ctx.shadowColor = 'rgba(20,10,0,0.8)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
  txt(s, x, y, size, color, align, weight);
  ctx.restore();
}
function wrapText(s, maxW, size, weight = 400) {
  ctx.font = `${weight} ${size}px ${SERIF}`;
  const lines = [];
  let line = '';
  for (const ch of String(s)) {
    if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
    else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}
function bar(x, y, w, h, ratio, color) {
  ctx.fillStyle = '#d9c7a6'; rr(x, y, w, h, h / 2); ctx.fill();
  if (ratio > 0) {
    ctx.fillStyle = color; rr(x, y, Math.max(h, w * Math.min(1, ratio)), h, h / 2); ctx.fill();
  }
}
function pct(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n / 100; }
function px(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }
function hit(e, x, y, w, h, consume = false) { hits.push({ e, x, y, w, h, consume }); }
function button(e, label, x, y, w, h, ghost = false) {
  ctx.fillStyle = ghost ? PAPER_HI : RED;
  rr(x, y, w, h, 3); ctx.fill();
  ctx.strokeStyle = ghost ? 'rgba(90,58,40,0.33)' : 'rgba(124,47,23,0.6)';
  ctx.lineWidth = 1; rr(x + 0.5, y + 0.5, w - 1, h - 1, 3); ctx.stroke();
  txt(label, x + w / 2, y + h / 2 - 8, 15, ghost ? INK : '#fffaf2', 'center', 700);
  hit(e, x, y, w, h);
}

// ---------------------------------------------------------------- 主绘制
export function draw() {
  if (!ctx) return;
  hits = [];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, LW, LH);
  const W = LW, H = LH;
  const portrait = H > W;
  const picking = el('body').classList.contains('picking');

  // ---- 左上纸片 HUD ----
  {
    const x = 10, y = 10 + safeTop;
    const w = Math.min(178, W * 0.46);
    const pad = 10;
    let cy = y + pad;
    const hearts = el('hp').children;
    const hx0 = x + pad;
    let hx = hx0, hy = cy;
    for (const hEl of hearts) {
      if (hx + 12 > x + w - pad) { hx = hx0; hy += 17; }
      ctx.fillStyle = hEl.classList.contains('on') ? RED : '#d9c7a6';
      ctx.beginPath(); ctx.arc(hx + 6, hy + 6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,40,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      hx += 17;
    }
    cy = hy + 12 + 6;
    const rows = [];
    rows.push([el('zone').textContent, 11, '#8a6a4a', 400]);
    rows.push([el('wave').textContent, 14, INK, 600]);
    rows.push([el('kills').textContent, 11, INK, 400, 0.75]);
    rows.push([el('gold').textContent, 13, '#a8752a', 700]);
    // 预算高度：先画到离屏测量太贵，直接按行高累加
    let hEst = pad + (hearts.length ? Math.ceil(hearts.length / Math.floor((w - pad * 2) / 17)) * 17 : 0) + 6;
    for (const r of rows) hEst += r[1] + 5;
    hEst += 6 + 6 + 6; // xp 行
    const chips = el('upgrade-chips').children;
    const gears = el('gear-chips').children;
    if (chips.length) hEst += 20;
    if (gears.length) hEst += 20;
    hEst += pad;
    paper(x, y, w, hEst);
    hudLeftRect = { x, y, w, h: hEst };
    // 重画心（paper 背景之后）
    hx = hx0; hy = y + pad;
    for (const hEl of hearts) {
      if (hx + 12 > x + w - pad) { hx = hx0; hy += 17; }
      ctx.fillStyle = hEl.classList.contains('on') ? RED : '#d9c7a6';
      ctx.beginPath(); ctx.arc(hx + 6, hy + 6, 6, 0, Math.PI * 2); ctx.fill();
      hx += 17;
    }
    cy = y + pad + (hearts.length ? Math.ceil(hearts.length / Math.max(1, Math.floor((w - pad * 2) / 17))) * 17 : 0) + 6;
    for (const [s, size, color, weight, alpha] of rows) {
      txt(s, x + pad, cy, size, color, 'left', weight, alpha === undefined ? 1 : alpha);
      cy += size + 5;
    }
    // 经验条
    txt(el('level').textContent, x + pad, cy, 11, '#8a6a4a');
    bar(x + pad + 34, cy + 3, w - pad * 2 - 34, 6, pct(el('xpfill').style.width), '#7fae56');
    cy += 12 + 6;
    // 升级芯片
    let cx2 = x + pad;
    for (const c of chips) {
      const label = c.textContent + (c.children[0] ? c.children[0].textContent : '');
      ctx.font = `400 12px ${SERIF}`;
      const cw = ctx.measureText(label).width + 10;
      if (cx2 + cw > x + w - pad) { cx2 = x + pad; cy += 18; }
      ctx.fillStyle = PAPER_HI; rr(cx2, cy, cw, 16, 3); ctx.fill();
      txt(label, cx2 + 5, cy + 2, 12, '#7c5634');
      cx2 += cw + 4;
    }
    if (chips.length) cy += 20;
    // 装备芯片
    cx2 = x + pad;
    for (const c of gears) {
      const rc = c.style.getPropertyValue('--rc') || 'rgba(90,58,40,0.27)';
      const empty = c.classList.contains('empty');
      ctx.save();
      ctx.globalAlpha = empty ? 0.32 : 1;
      ctx.fillStyle = PAPER_HI; rr(cx2, cy, 20, 16, 3); ctx.fill();
      ctx.strokeStyle = rc; ctx.lineWidth = 1.5; rr(cx2 + 0.75, cy + 0.75, 18.5, 14.5, 3); ctx.stroke();
      txt(c.textContent, cx2 + 10, cy + 2, 12, empty ? '#8a6a4a' : rc, 'center');
      ctx.restore();
      cx2 += 24;
    }
  }

  // ---- 右上角实时帧率（常驻，打包保留） ----
  {
    const s = el('fps').textContent;
    if (s) {
      ctx.font = `600 11px ${SERIF}`;
      const tw = ctx.measureText(s).width + 16;
      const x = W - 10 - tw, y = 10 + safeTop;
      ctx.fillStyle = 'rgba(241,228,198,0.93)'; rr(x, y, tw, 20, 3); ctx.fill();
      txt(s, x + tw / 2, y + 5, 11, '#7c5634', 'center', 600);
    }
  }

  // ---- Boss 条 ----
  if (el('bossbar').classList.contains('on')) {
    const bw = W - 20;
    const by = px(el('bossbar').style.top) || (hudLeftRect.y + hudLeftRect.h + 10);
    txt(el('bossname').textContent, W / 2, by, 12, INK, 'center', 600);
    ctx.fillStyle = '#d9c7a6'; rr(10, by + 18, bw, 9, 2); ctx.fill();
    const r = pct(el('bossfill').style.width);
    if (r > 0) { ctx.fillStyle = RED; rr(10, by + 18, Math.max(9, bw * r), 9, 2); ctx.fill(); }
  }

  // ---- 药水快捷栏 ----
  if (!picking) {
    const size = 42, gap = 6;
    let x = W - 10 - (size * 3 + gap * 2);
    const y = H - 40 - safeBottom - size;
    for (const kind of ['heal', 'swift', 'fury']) {
      const b = el('pot-' + kind);
      ctx.save();
      if (b.classList.contains('empty')) ctx.globalAlpha = 0.4;
      ctx.fillStyle = 'rgba(251,246,234,0.87)'; rr(x, y, size, size, 6); ctx.fill();
      ctx.strokeStyle = b.classList.contains('active') ? RED : 'rgba(90,58,40,0.27)';
      ctx.lineWidth = b.classList.contains('active') ? 2 : 1;
      rr(x + 0.5, y + 0.5, size - 1, size - 1, 6); ctx.stroke();
      // 手绘图标：部分运行时无 ⚗/➤/✦ 字形，避免豆腐块
      ctx.fillStyle = INK; ctx.strokeStyle = INK;
      const cx = x + size / 2, cy = y + size / 2 - 2;
      if (kind === 'heal') {
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx - 3, cy - 8); ctx.lineTo(cx + 3, cy - 8);
        ctx.moveTo(cx - 1.5, cy - 8); ctx.lineTo(cx - 1.5, cy - 3);
        ctx.lineTo(cx - 6, cy + 5); ctx.lineTo(cx + 6, cy + 5);
        ctx.lineTo(cx + 1.5, cy - 3); ctx.lineTo(cx + 1.5, cy - 8);
        ctx.stroke();
        ctx.fillStyle = RED; ctx.fillRect(cx - 4, cy + 1, 8, 3);
      } else if (kind === 'swift') {
        ctx.beginPath(); ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 6, cy + 6); ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 2.5, cy - 2.5); ctx.lineTo(cx + 8, cy);
        ctx.lineTo(cx + 2.5, cy + 2.5); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx - 2.5, cy + 2.5);
        ctx.lineTo(cx - 8, cy); ctx.lineTo(cx - 2.5, cy - 2.5); ctx.closePath(); ctx.fill();
      }
      txt(b.querySelector('em').textContent, x + size - 5, y + size - 15, 11, '#a8452a', 'right', 700);
      txt(b.querySelector('i').textContent, x + 4, y + 3, 9, INK, 'left', 400, 0.55);
      ctx.restore();
      hit(b, x, y, size, size);
      x += size + gap;
    }
  }

  // ---- 地图 ----
  if (el('map').classList.contains('on') && mapCanvas) {
    const ms = portrait ? 168 : 210;
    const x = W - 16 - ms - 16, y = H / 2 - ms / 2 - 14;
    paper(x, y, ms + 16, ms + 34);
    ctx.drawImage(mapCanvas, x + 8, y + 8, ms, ms);
    txt('已展开的纸页', x + (ms + 16) / 2, y + ms + 14, 11, INK, 'center', 400, 0.8);
  }

  // ---- 横幅 / 提示 ----
  if (el('banner').classList.contains('on')) {
    const ts = Math.max(24, Math.min(40, W * 0.09));
    shadowTxt(el('banner-title').textContent, W / 2, H * 0.20, ts, '#fff0d6', 'center', 700);
    shadowTxt(el('banner-sub').textContent, W / 2, H * 0.20 + ts + 8, 11.5, '#ffe6b8', 'center');
  }
  if (!picking && el('prompt').classList.contains('on')) {
    shadowTxt(el('prompt').textContent, W / 2, H - H * 0.20 - safeBottom - 16, 13, 'rgba(255,240,214,0.92)');
  }
  if (!picking && el('hint').classList.contains('on')) {
    const lines = wrapText(el('hint').textContent, W - 32, 12.5);
    lines.forEach((ln, i) => shadowTxt(ln, W / 2, H - H * 0.13 - safeBottom - 16 + i * 20, 12.5, 'rgba(255,240,214,0.78)'));
  }

  // ---- 场外目标指示 ----
  if (el('pointer').classList.contains('on')) {
    const p = el('pointer');
    const x = px(p.style.left) || W / 2, y = px(p.style.top) || H / 2;
    const arrow = p.firstElementChild, cap = p.lastElementChild;
    const m = /rotate\(([-\d.]+)rad\)/.exec(arrow.style.transform || '');
    const ang = m ? parseFloat(m[1]) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe9b8';
    ctx.shadowColor = 'rgba(255,182,72,0.7)'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    shadowTxt(cap.textContent, x, y + 12, 10.5, '#ffe9b8');
  }

  // ---- 摇杆 ----
  {
    const zone = el('stickZone'), base = el('stick'), knob = el('knob');
    if (!zone.classList.contains('used')) {
      shadowTxt('按住拖动走位', W * 0.30, H * 0.68 + 26, 10.5, 'rgba(255,240,214,0.87)');
    }
    if (base.classList.contains('on')) {
      const x = px(base.style.left), y = px(base.style.top);
      ctx.fillStyle = 'rgba(241,228,198,0.22)';
      ctx.beginPath(); ctx.arc(x, y, 66, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,40,0.33)'; ctx.lineWidth = 2; ctx.stroke();
      const tm = /([-\d.]+)px[^)]*?,\s*calc\(-50%\s*\+\s*([-\d.]+)px/.exec(knob.style.transform || '');
      const dx = tm ? parseFloat(tm[1]) : 0, dy = tm ? parseFloat(tm[2]) : 0;
      ctx.fillStyle = PAPER;
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,40,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // ---- 房子搜刮按钮 ----
  if (el('loot-btn').classList.contains('on')) {
    const bw = 120, bh = 40;
    const x = W / 2 - bw / 2, y = H - 150 - safeBottom;
    ctx.fillStyle = RED; rr(x, y, bw, bh, 3); ctx.fill();
    txt('搜刮房子', W / 2, y + 12, 15, '#fffaf2', 'center', 700);
    hit(el('loot-btn'), x, y, bw, bh);
  }

  // ---- 模拟广告遮罩 ----
  if (el('ad-mask').classList.contains('on')) {
    ctx.fillStyle = 'rgba(10,6,2,0.85)';
    ctx.fillRect(0, 0, W, H);
    txt('模拟广告', W / 2, H / 2 - 40, 20, '#fff0d6', 'center', 700);
    txt(el('ad-count').textContent, W / 2, H / 2, 34, '#ffc45a', 'center', 700);
    txt('上线后为微信激励视频', W / 2, H / 2 + 44, 12, 'rgba(255,240,214,0.7)', 'center');
  }

  // ---- 信笺（线索） ----
  if (el('letter').classList.contains('on')) {
    const bw = Math.min(340, W * 0.86), bh = 150;
    const x = W / 2 - bw / 2, y = H / 2 - bh / 2;
    ctx.fillStyle = PAPER_HI; rr(x, y, bw, bh, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,40,0.4)'; ctx.lineWidth = 1.5; rr(x + 0.75, y + 0.75, bw - 1.5, bh - 1.5, 4); ctx.stroke();
    txt('信 笺', x + 18, y + 14, 15, '#b9603f', 'left', 700);
    txt(el('letter-meta').textContent, x + 18, y + 40, 12, '#8a6a4a');
    const body = el('letter-body').textContent;
    // 简单换行
    ctx.font = `400 14px ${SERIF}`;
    let line = '', ly = y + 66;
    for (const ch of body) {
      if (ctx.measureText(line + ch).width > bw - 36) { txt(line, x + 18, ly, 14, INK); ly += 22; line = ch; }
      else line += ch;
    }
    if (line) txt(line, x + 18, ly, 14, INK);
  }

  // ---- 卡片 ----
  if (el('title').classList.contains('on')) drawTitle(W, H);
  if (el('death').classList.contains('on')) drawEnd(W, H, 'death');
  if (el('win').classList.contains('on')) drawEnd(W, H, 'win');
  if (el('upgrade').classList.contains('on')) drawUpgrade(W, H);
  if (el('shop').classList.contains('on')) drawShop(W, H);

  // ---- 底部构建标识 ----
  {
    const s = el('build').textContent;
    if (s) {
      ctx.font = `400 10.5px ${SERIF}`;
      const tw = Math.min(W - 16, ctx.measureText(s).width + 20);
      const x = W / 2 - tw / 2, y = H - 6 - safeBottom - 20;
      ctx.fillStyle = 'rgba(241,228,198,0.93)'; rr(x, y, tw, 20, 3); ctx.fill();
      txt(s, W / 2, y + 5, 10.5, INK, 'center');
    }
  }

  // ---- 启动失败 ----
  if (el('fatal').classList.contains('on')) {
    const lines = wrapText(el('fatal').textContent, W * 0.8, 14);
    const h = lines.length * 22 + 24;
    paper(W * 0.1, H / 2 - h / 2, W * 0.8, h);
    lines.forEach((ln, i) => txt(ln, W / 2, H / 2 - h / 2 + 12 + i * 22, 14, RED, 'center'));
  }
}

function cardFrame(W, H, w, hEst) {
  const x = W / 2 - w / 2, y = H / 2 - hEst / 2;
  paper(x, y, w, hEst);
  return { x, y, w, h: hEst };
}

function drawTitle(W, H) {
  const w = Math.min(560, W * 0.9);
  const c = cardFrame(W, H, w, 330);
  hit(el('title'), c.x, c.y, c.w, c.h, true);
  let y = c.y + 22;
  txt('纸片人 · 立体书纸世界', W / 2, y, 12, '#b9603f', 'center', 600); y += 22;
  txt('纸片人大冒险', W / 2, y, 30, INK_DARK, 'center', 700); y += 44;
  const p1 = '拖动摇杆走位，纸钉自动出手。';
  const p2 = '在无限纸页世界里找石碑圈地，打三波小怪和区域 Boss；';
  const p3 = '路上有野怪、商人和纸符宝箱。';
  for (const ln of [p1, p2, p3]) { txt(ln, W / 2, y, 13, INK, 'center'); y += 22; }
  y += 6;
  ctx.fillStyle = '#e8d9b8'; rr(c.x + 18, y, w - 36, 52, 2); ctx.fill();
  txt('五折纸页 · 五种地形 · 五只 Boss', W / 2, y + 8, 12.5, INK, 'center');
  txt('击败墨怪升级，从三张卡里挑一张：攻速 / 弹数 / 穿透 / 追踪 / 爆裂 …', W / 2, y + 28, 11.5, INK, 'center');
  y += 64;
  button(el('start-btn'), '开始旅程', W / 2 - 75, y, 150, 40);
  y += 50;
  txt('手机竖屏可直接玩 · 桌面用鼠标拖动 / WASD 兜底', W / 2, y, 11.5, INK, 'center', 400, 0.7);
}

function drawEnd(W, H, kind) {
  const card = el(kind);
  const w = Math.min(560, W * 0.9);
  const info = el(kind + '-info').textContent;
  const lines = wrapText(info, w - 48, 13);
  const hEst = 150 + lines.length * 22 + (kind === 'win' ? 56 : 150);
  const c = cardFrame(W, H, w, hEst);
  hit(card, c.x, c.y, c.w, c.h, true);
  let y = c.y + 22;
  txt(kind === 'death' ? '纸页被墨浸透了' : '五折走完 · 纸页重见天光', W / 2, y, 12, '#b9603f', 'center', 600); y += 22;
  txt(kind === 'death' ? '旅人倒下了' : '旅途胜利', W / 2, y, 30, INK_DARK, 'center', 700); y += 44;
  for (const ln of lines) { txt(ln, W / 2, y, 13, INK, 'center'); y += 22; }
  y += 10;
  if (kind === 'death') {
    button(el('ad-revive'), '看广告 · 保留装备复活', c.x + 20, y, w - 40, 40); y += 48;
    button(el('halve-revive'), '减半复活', c.x + 20, y, w - 40, 36, true); y += 44;
    button(el('retry-btn'), '从头再来', c.x + 20, y, w - 40, 36, true);
  } else {
    button(el('again-btn'), '下一周目', W / 2 - 130, y, 124, 40);
    button(el('again2-btn'), '从头再来', W / 2 + 6, y, 124, 40, true);
  }
}

function drawUpgrade(W, H) {
  const w = Math.min(720, W * 0.94);
  const cards = el('upgrade-list').children;
  const rowH = 54, gap = 8;
  const hEst = 110 + cards.length * (rowH + gap) + 76;
  const c = cardFrame(W, H, w, hEst);
  hit(el('upgrade'), c.x, c.y, c.w, c.h, true);
  let y = c.y + 20;
  txt('墨色化作纸页', W / 2, y, 12, '#b9603f', 'center', 600); y += 20;
  txt('选一张带走', W / 2, y, 24, INK_DARK, 'center', 700); y += 34;
  txt(el('upgrade-level').textContent, W / 2, y, 12, '#8a6a4a', 'center'); y += 24;
  for (const b of cards) {
    const x = c.x + 14, bw = w - 28;
    ctx.fillStyle = PAPER_HI; rr(x, y, bw, rowH, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,40,0.2)'; ctx.lineWidth = 1; rr(x + 0.5, y + 0.5, bw - 1, rowH - 1, 3); ctx.stroke();
    const ico = b.querySelector('.up-ico'), name = b.querySelector('b'), desc = b.querySelector('i'), em = b.querySelector('em');
    txt(ico ? ico.textContent : '', x + 12, y + 15, 22, RED);
    txt(name ? name.textContent : '', x + 46, y + 8, 15, INK, 'left', 700);
    txt(desc ? desc.textContent : '', x + 46, y + 30, 11.5, INK, 'left', 400, 0.8);
    txt(em ? em.textContent : '', x + bw - 10, y + 8, 10, '#a8452a', 'right', 400, 0.75);
    hit(b, x, y, bw, rowH);
    y += rowH + gap;
  }
  txt('点卡片选择', W / 2, y + 2, 11.5, INK, 'center', 400, 0.7);
  y += 20;
  button(el('reroll-ad'), '看广告 · 刷新三选一', c.x + 20, y, w - 40, 36, true);
}

function drawShop(W, H) {
  const w = Math.min(760, W * 0.94);
  const cards = el('shop-list').children;
  const rowH = 50, gap = 7;
  const hEst = 110 + cards.length * (rowH + gap) + 70;
  const c = cardFrame(W, H, w, Math.min(hEst, H * 0.92));
  hit(el('shop'), c.x, c.y, c.w, c.h, true);
  let y = c.y + 20;
  txt('纸摊商人 · 路过做买卖', W / 2, y, 12, '#b9603f', 'center', 600); y += 20;
  txt('挑一件带走', W / 2, y, 24, INK_DARK, 'center', 700); y += 34;
  txt(el('shop-gold').textContent, W / 2, y, 14, '#a8752a', 'center', 700); y += 26;
  for (const b of cards) {
    const x = c.x + 14, bw = w - 28;
    const sold = b.classList.contains('sold');
    const rc = b.style.getPropertyValue('--rc') || 'rgba(90,58,40,0.2)';
    ctx.save();
    if (sold) ctx.globalAlpha = 0.38;
    ctx.fillStyle = PAPER_HI; rr(x, y, bw, rowH, 3); ctx.fill();
    ctx.strokeStyle = rc; ctx.lineWidth = 1.5; rr(x + 0.75, y + 0.75, bw - 1.5, rowH - 1.5, 3); ctx.stroke();
    const slot = b.querySelector('.shop-slot'), name = b.querySelector('b'), desc = b.querySelector('i'), em = b.querySelector('em');
    txt(slot ? slot.textContent : '', x + 10, y + 8, 9.5, rc);
    txt(name ? name.textContent : '', x + 10, y + 24, 14, INK, 'left', 700);
    txt(desc ? desc.textContent : '', x + 110, y + 8, 10.5, INK, 'left', 400, 0.8);
    txt(em ? em.textContent : '', x + bw - 10, y + 26, 12, '#a8752a', 'right', 700);
    const hint = b.querySelector('.ad-hint');
    if (hint && !sold) txt(hint.textContent, x + 10, y + 38, 10, '#b9603f');
    ctx.restore();
    if (!sold) hit(b, x, y, bw, rowH);
    y += rowH + gap;
  }
  button(el('shop-close'), '离开摊子', W / 2 - 70, y + 4, 140, 36, true);
}

// ---------------------------------------------------------------- 命中
export function hitTest(x, y, ev) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
      if (!h.consume) h.e.dispatch('click', ev);
      return true;
    }
  }
  return false;
}