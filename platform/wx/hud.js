import {drawBookPage,drawTrail} from './lantern-hud.js';
import {lanternArt} from '../../js/lantern-loading-art.js';
import {drawSkillCard} from '../../js/card-art.js';
import {blessingLayout,drawBlessingSheet} from '../../js/lantern-blessing-art.js';
import { drawRank } from '../../js/rank.js';
import { drawJournal } from '../../js/journal.js';
import { crest, drawHeader, drawControls, drawBrief } from '../../js/panel.js';
import { drawCover } from '../../js/cover.js';
// 微信小游戏 Canvas HUD 兼容层
// 实现 game.js 用到的 DOM API 子集（getElementById / innerHTML / classList / style /
// appendChild / querySelector / addEventListener ...），把全部 UI 画到一块离屏 2D canvas，
// 由 adapter.js 在每帧 3D 渲染后合成上屏。网页版代码零改动。

let _dirty = true;
let immediate = true;
export function urgent() { return immediate; }
export function dirty() { _dirty = true; }
export function isDirty() { return _dirty || (paperLoading.visible && Date.now()>=nextLanternFrame); }
export function clearDirty() { _dirty = immediate = false; }

// ---------------------------------------------------------------- 迷你 DOM
class ClassList {
  constructor() { this.set = new Set(); }
  add(...c) {
    let changed = false;
    c.forEach((x) => { if (x && !this.set.has(x)) { this.set.add(x); changed = true; } });
    if (changed) { immediate = true; dirty(); }
  }
  remove(...c) {
    let changed = false;
    c.forEach((x) => { if (this.set.delete(x)) changed = true; });
    if (changed) { immediate = true; dirty(); }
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
  store.setProperty = (k, v) => { if (store._props[k] !== v) { store._props[k] = v; dirty(); } };
  store.getPropertyValue = (k) => store._props[k] || '';
  return new Proxy(store, {
    set(t, k, v) { if (t[k] === v) return true; t[k] = v; if (!owner || owner.id !== 'cursor') dirty(); return true; },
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
  get hidden(){return !!this._hidden;}
  set hidden(v){if(this.hidden!==!!v){this._hidden=!!v;immediate=true;dirty();}}
  get textContent() { return this._text; }
  set textContent(v) { if (this._text === String(v) && !this.children.length) return; this._text = String(v); this.children = []; dirty(); }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children = parseHTML(String(v), this); dirty(); }
  get className() { return [...this.classList.set].join(' '); }
  set className(v) { if (this.className === v) return; this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); dirty(); }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k){delete this.attrs[k];}
  append(...nodes){
    for(const n of nodes){
      if(typeof n==='string')this._text+=n;
      else this.appendChild(n);
    }
    dirty();
  }
  replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
  insertAdjacentHTML(where,html){
    if(where==='beforeend')this.append(...parseHTML(html,this));
  }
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
    this['on'+t]?.(ev);
  }
  _query(sel, out) {
    for (const c of this.children) {
      const hit = sel[0] === '.' ? c.classList.contains(sel.slice(1)) : c.tagName === sel.toUpperCase();
      if (hit) out.push(c);
      c._query(sel, out);
    }
    return out;
  }
  querySelector(sel) {
    if(sel==='input:checked')return this._query('input',[]).find(n=>n.checked);
    return sel.split(' ').reduce((e,part)=>e?._query(part,[])[0]||null,this);
  }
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
        if(k==='id'){el.id=v;registry.set(v,el);}
        else if(k==='hidden')el.hidden=true;
        else if (k === 'class') el.className = v;
        else if (k.indexOf('data-') === 0) el.dataset[k.slice(5)] = v;
        else if (k === 'style') {
          const sr = /--([\w-]+)\s*:\s*([^;]+)/g;
          let s;
          while ((s = sr.exec(v))) el.style.setProperty('--' + s[1], s[2].trim());
        } else el.attrs[k] = v;
      }
      if(el.tagName==='CANVAS'){
        el._canvas=wx.createCanvas();
        el.width=Number(el.attrs.width)||300;
        el.height=Number(el.attrs.height)||150;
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
  el('blessing-bonus').hidden=true;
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
  const menu = wx.getMenuButtonBoundingClientRect?.();
  if (menu && menu.bottom < h/4) safeTop = Math.max(safeTop, menu.bottom);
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
function paper(x,y,w,h) {
  ctx.save();
  ctx.fillStyle='#b58352';rr(x,y+4,w,h,13);ctx.fill();
  const shade=ctx.createLinearGradient(0,y,0,y+h);
  shade.addColorStop(0,'#fff4d6');shade.addColorStop(1,'#f5e4c0');
  ctx.fillStyle=shade;rr(x,y,w,h,13);ctx.fill();
  ctx.strokeStyle='#c5a16c';ctx.lineWidth=1;
  rr(x+5,y+5,w-10,h-10,9);ctx.stroke();
  for(const d of [-1,1]) {
    ctx.save();ctx.translate(x+w/2+d*(w/2-16),y+15);ctx.rotate(Math.PI/4);
    ctx.fillStyle='#d9974c';ctx.fillRect(-3,-3,6,6);ctx.restore();
  }
  ctx.restore();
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
  const r=Math.min(16,h*.43);
  ctx.fillStyle=ghost?'#b3956b':'#702c1b';rr(x,y+3,w,h,r);ctx.fill();
  ctx.fillStyle=ghost?'#fff6df':'#bd4828';rr(x,y,w,h,r);ctx.fill();
  ctx.strokeStyle=ghost?'#c99b62':'#f9b669';ctx.lineWidth=1.2;
  rr(x+3,y+3,w-6,h-6,r-3);ctx.stroke();
  txt(label,x+w*.5,y+h*.5-8,15,ghost?'#34574c':'#fff1c8','center',700);
  if(e)hit(e, x, y, w, h); // 加载页只借用样式，重试由独占触摸层处理。
}

// 微信沿用适配层的合成和帧循环。首张画布留给 WebGL，进入关卡才分配纸景底图。
let loadingArt,nextLanternFrame=0,litAt=0,onRetry=null;
export const paperLoading={
  visible:false,ratio:0,text:'',retryBox:null,
  show(page=-1,title){
    this.visible=true;
    this.label=page<0?'初灯入梦':page===0?'序章':'第一册 · 第'+page+'页';
    this.title=title||'拾灯记';
    this.retryBox=onRetry=null;
    hits=[];litAt=Date.now();immediate=true;
    this.progress(0,'点亮引灯');
  },
  progress(ratio,text){
    if(!this.visible||onRetry)return;
    this.ratio=Math.max(0,Math.min(1,Number(ratio)||0));
    if(text)this.text=text;
    if(this.ratio===1)immediate=true;
    dirty();
  },
  error(message,retry){
    if(!this.visible)this.show();
    this.text=message||'灯路暂时断开，请稍后重试。';
    onRetry=retry;immediate=true;dirty();
  },
  hide(){
    this.visible=false;this.retryBox=onRetry=null;
    loadingArt?.release();
    hits=[];immediate=true;dirty();
  }
};

function drawLoading(W,H){
  const now=Date.now(),ui=paperLoading;
  nextLanternFrame=now+48;
  loadingArt??=lanternArt(()=>wx.createCanvas());
  ctx.save();
  loadingArt.paint(ctx,W,H,DPR,(now-litAt)*.001,!!onRetry);
  const mid=W/2,w=Math.min(W*.76,428),x=mid-w/2;
  const short=H<480,top=H*.55,size=Math.min(W*.1,Math.max(24,Math.min(52,H*.055)));
  const titleY=top+(short?14:Math.min(34,H*.04)),barY=titleY+size+(short?7:20);
  if(!short||!onRetry)shadowTxt(ui.label,mid,top,short?11:15,'#ffd692','center',600);
  shadowTxt(ui.title,mid,titleY,size,'#ffecc7','center',700);
  if(onRetry){
    const lines=wrapText(ui.text,w,14).slice(0,2);
    const y=Math.min(barY+5,H-safeBottom-lines.length*19-61);
    lines.forEach((line,i)=>shadowTxt(line,mid,y+i*19,14,'#ffecc7'));
    const box=ui.retryBox={x:mid-72,y:y+lines.length*19+8,w:144,h:42};
    button(null,'重新加载',box.x,box.y,box.w,box.h);
  }else{
    const h=short?9:14;
    ctx.fillStyle='#0b242f';ctx.strokeStyle='#e3bc77';ctx.lineWidth=1.3;
    rr(x,barY,w,h,h/2);ctx.fill();ctx.stroke();
    const n=ui.ratio*(w-6);
    if(n>0){
      const light=ctx.createLinearGradient(x,0,x+n,0);
      light.addColorStop(0,'#e85b37');light.addColorStop(.5,'#ffb544');light.addColorStop(1,'#ffef96');
      ctx.fillStyle=light;rr(x+3,barY+3,n,h-6,Math.min(n,h-6)/2);ctx.fill();
    }
    ctx.save();ctx.translate(x+3+n,barY+h/2);ctx.rotate(Math.PI/4);
    ctx.shadowColor='#ffb12b';ctx.shadowBlur=13;ctx.fillStyle='#fffaca';ctx.fillRect(-5,-5,10,10);ctx.restore();
    wrapText(ui.text,w-54,14).slice(0,2).forEach((line,i)=>shadowTxt(line,x,barY+h+12+i*18,14,'#ffedc4','left'));
    shadowTxt(Math.floor(ui.ratio*100)+'%',x+w,barY+h+11,17,'#ffda8b','right',600);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 主绘制
const storyUI={el,hit,txt,shadowTxt,paper,button,wrapText,rr,bar};
export let rankSurface=null;
export function draw() {
  if (!ctx) return;
  hits = [];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, LW, LH);
  const W = LW, H = LH;
  const portrait = H > W;
  const picking = el('body').classList.contains('picking');

  rankSurface=null;
  if(paperLoading.visible){drawLoading(W,H);return;}
  if(el('rank').classList.contains('on')){
    hit(el('rank'),0,0,W,H,true);
    rankSurface=drawRank(ctx,W,H,safeTop,safeBottom,el('rank').model,hit);
    return;
  }
  if (el('title').classList.contains('on')) { drawTitle(W,H); return; }
  if(el('journal').classList.contains('on')){
    hit(el('journal'),0,0,W,H,true);
    drawJournal(ctx,W,H,safeTop,safeBottom,el('journal'),hit);
    return;
  }
  for (const id of ['death','win','pause','upgrade','shop']) {
    if (!el(id).classList.contains('on')) continue;
    ctx.fillStyle = 'rgba(31,20,18,.49)';
    ctx.fillRect(0,0,W,H);
    hit(el(id),0,0,W,H,true);
    if (id === 'upgrade') drawUpgrade(W,H);
    else if (id === 'shop') drawShop(W,H);
    else if (id === 'pause') drawPause(W,H);
    else drawEnd(W,H,id);
    return;
  }

  if(drawBookPage(ctx,W,H,safeTop,safeBottom,storyUI))return;
  const y=safeTop+9;
  const bossActive=el('bossbar').classList.contains('on');
  const intro=el('banner').classList.contains('intro');
  if(intro)ctx.globalAlpha=0;
  drawHeader(ctx,W,safeTop,el,hit);
  if(!picking)drawControls(ctx,W,H,safeBottom,el,hit);
  if(intro)ctx.globalAlpha=1;
  drawTrail(ctx,W,H,safeTop,safeBottom,storyUI);

  // ---- 地图 ----
  if (el('map').classList.contains('on') && mapCanvas) {
    const ms = portrait ? 168 : 210;
    const x = W - 16 - ms - 16, y = H / 2 - ms / 2 - 14;
    paper(x, y, ms + 16, ms + 34);
    ctx.drawImage(mapCanvas, x + 8, y + 8, ms, ms);
    txt('已展开的纸页', x + (ms + 16) / 2, y + ms + 14, 11, INK, 'center', 400, 0.8);
  }

  // ---- 横幅 / 提示 ----
  const reading=el('brief').classList.contains('on');
  if (!reading && el('banner').classList.contains('on')) {
    const top = intro?Math.max(H*.12,safeTop+10):Math.min(H*.64,H-safeBottom-244);
    const grad=ctx.createLinearGradient(W*.1,0,W*.9,0);
    grad.addColorStop(0,'rgba(25,56,46,0)');
    grad.addColorStop(.17,'rgba(25,56,46,.88)');
    grad.addColorStop(.83,'rgba(25,56,46,.88)');
    grad.addColorStop(1,'rgba(25,56,46,0)');
    ctx.fillStyle=grad;
    ctx.beginPath();ctx.moveTo(W*.08,top-8);ctx.lineTo(W*.8,top-10);
    ctx.lineTo(W*.94,top-6);ctx.lineTo(W*.87,top+21);
    ctx.lineTo(W*.93,top+46);ctx.lineTo(W*.3,top+51);
    ctx.lineTo(W*.06,top+44);ctx.lineTo(W*.13,top+18);ctx.fill();
    txt(el('banner-title').textContent,W/2,top,21,'#fff1c9','center',700);
    txt(el('banner-sub').textContent,W/2,top+28,12,'#ffdfa0','center',600);
  }
  const prompt = el('prompt'), hint=el('hint');
  const msg = prompt.classList.contains('on') && !el('fold-btn').classList.contains('on') ? prompt : hint.classList.contains('on') ? hint : null;
  if (msg && !reading) {
    const hintWidth=intro?W-24:W-183;
    const lines = wrapText(msg.textContent,hintWidth-16,12).slice(0,2);
    const sy = H-safeBottom-115-(lines.length-1)*17;
    const meadow=el('hp').boy;
    ctx.fillStyle=meadow?'#20564ce6':'rgba(23,53,44,.86)';
    rr(12,sy,hintWidth,14+17*lines.length,meadow?2:12);ctx.fill();
    lines.forEach((l,i)=>txt(l,12+hintWidth/2,sy+8+i*17,12,'#fff1c9','center'));
  }

  // ---- 场外目标指示 ----
  if (!intro && el('pointer').classList.contains('on')) {
    const p = el('pointer');
    const x=px(p.style.left)||W/2,y=Math.min(H-safeBottom-167,Math.max(safeTop+(bossActive?138:118),px(p.style.top)||H/2));
    const arrow = p.firstElementChild, cap = p.lastElementChild;
    const m = /rotate\(([-\d.]+)rad\)/.exec(arrow.style.transform || '');
    const ang = m ? parseFloat(m[1]) : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle='#9e3822';ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.shadowColor = 'rgba(255,182,72,0.7)'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (!el('banner').classList.contains('on')) shadowTxt(cap.textContent, x, y + 16, 11.5, '#fff0b6');
  }

  // ---- 摇杆 ----
  {
    const zone = el('stickZone'), base = el('stick'), knob = el('knob');

    if (base.classList.contains('on')) {
      const x = px(base.style.left), y = px(base.style.top);
      ctx.fillStyle = 'rgba(241,228,198,0.22)';
      ctx.beginPath(); ctx.arc(x, y, 66, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,40,0.33)'; ctx.lineWidth = 2; ctx.stroke();
      const dx=knob.dx||0,dy=knob.dy||0;
      ctx.fillStyle = PAPER;
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,40,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  drawBrief(ctx,W,H,safeBottom,el,hit);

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
  hit(el('title'),0,0,W,H,true);
  drawCover(ctx,W,H,safeTop,safeBottom,el('title').model,(id,x,y,w,h)=>hit(el(id),x,y,w,h));
}

function drawPause(W,H) {
  const w = Math.min(W-30,440), c=cardFrame(W,H,w,376);
  const x=c.x+18;
  let y=c.y+22;
  txt(el('pause-info').textContent,W/2,y,13,RED,'center',600); y+=26;
  txt('旅人手记',W/2,y,24,INK_DARK,'center',700); y+=42;
  for (const line of wrapText(el('memo').textContent,w-36,13)) { txt(line,x,y,13,INK); y+=20; }
  txt(el('reach-info').textContent,W/2,c.y+133,13,RED,'center',600);
  y=c.y+159;
  for (const line of el('build-info').textContent.split('\n')) { txt(line,x,y,12,'#3e6557','left',600); y+=20; }
  for (const line of wrapText(el('loadout').textContent,w-36,12)) { txt(line,x,y,12,INK); y+=17; }
  const back=el('return-book'),bw=back.hidden?w-36:(w-44)/2;
  button(el('resume-btn'),'继续旅程',x,c.y+280,bw,44);
  if(!back.hidden)button(back,'回到选关',x+bw+8,c.y+280,bw,44,true);
  const options=[el('music-btn'),el('haptics-btn'),el('rank-pause')].filter(b=>!b.hidden);
  const width=(w-36-6*(options.length-1))/options.length;
  options.forEach((b,i)=>button(b,b.id==='rank-pause'?'好友榜':b.textContent,x+i*(width+6),c.y+328,width,36,true));
}

function drawEnd(W, H, kind) {
  const card = el(kind);
  const w = Math.min(560, W * 0.9);
  const info = (kind === 'win' ? el('ending').textContent + '　' : '') + el(kind + '-info').textContent;
  const lines = wrapText(info, w - 48, 13);
  const supply=kind==='death' && el('ad-supply').classList.contains('on');
  const hEst = 150 + lines.length * 22 + (kind === 'win' ? 56 : supply?194:150);
  const c = cardFrame(W, H, w, hEst);
  hit(card, c.x, c.y, c.w, c.h, true);
  let y = c.y + 22;
  txt(kind === 'death' ? '纸页被墨浸透了' : '十折家书 · 尾声', W / 2, y, 12, '#b9603f', 'center', 600); y += 22;
  txt(kind === 'death' ? '旅人倒下了' : '灯火到家', W / 2, y, 30, INK_DARK, 'center', 700); y += 44;
  for (const ln of lines) { txt(ln, W / 2, y, 13, INK, 'center'); y += 22; }
  y += 10;
  if (kind === 'death') {
    button(el('ad-revive'), '重燃纸灯 · 保留构筑', c.x + 20, y, w - 40, 40); y += 48;
    if(supply){button(el('ad-supply'),el('ad-supply').textContent,c.x+20,y,w-40,36,true); y+=44;}
    button(el('halve-revive'), '轻装重试 · 成长减半', c.x + 20, y, w - 40, 36, true); y += 44;
    button(el('retry-btn'), '从头再来', c.x + 20, y, w - 40, 36, true);
  } else {
    button(el('again-btn'), '下一周目', W / 2 - 130, y, 124, 40);
    button(el('again2-btn'), '从头再来', W / 2 + 6, y, 124, 40, true);
    button(el('rank-win'),'查看好友榜',W/2-130,y+48,260,36,true);
  }
}

function drawUpgrade(W, H) {
  const box=el('upgrade-list');
  if(box.blessings){
    const btn=el('reroll-ad'),bonus=el('blessing-bonus');
    const sheet=blessingLayout(W,H,safeTop,safeBottom,box.children.length,btn.hidden,!bonus.hidden);
    const {x,y,k}=sheet;
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);drawBlessingSheet(ctx,sheet);
    const bind=(b,[u,v,w,h])=>{
      if(!b.disabled)hit(b,x+k*u,y+k*v,w*k,h*k);
    };
    sheet.list.forEach((rect,i)=>{
      const b=box.children[i];
      drawSkillCard(ctx,...rect,b.card,box.reveal??1);bind(b,rect);
    });
    if(sheet.swap)bind(btn,sheet.swap);
    if(sheet.bonus)bind(bonus,sheet.bonus);
    ctx.restore();
    return;
  }
  const w = Math.min(450, W * 0.94);
  const cards = el('upgrade-list').children;
  const storySize=w<330?12:13;
  const story=wrapText(el('story').textContent,w-32,storySize);
  const rowH = H<600 ? 73 : 84, gap = 10;
  const hEst = 146 + cards.length*(rowH+gap) + story.length*20;
  const c = cardFrame(W,H,w,hEst);
  if (c.y>safeTop+28) crest(ctx,W/2,c.y-10,23,'lamp','#bd4928');
  let y = c.y+20;
  txt(el('upgrade-title').textContent,W/2,y,22,INK_DARK,'center',700); y+=33;
  for (const line of story) { txt(line,c.x+16,y,storySize,INK); y+=20; }
  txt(el('upgrade-level').textContent,W/2,y+4,12,'#8a6040','center'); y+=29;
  for (const b of cards) {
    const x=c.x+14, bw=w-28;
    drawSkillCard(ctx,x,y,bw,rowH,b.card,el('upgrade-list').reveal??1);
    hit(b,x,y,bw,rowH);
    y+=rowH+gap;
  }
  const extra=el('chapter-ad'),reroll=el('reroll-ad');
  if(extra.classList.contains('on')){
    const width=(w-38)/2;
    const label=reroll.textContent;
    button(reroll,label.includes('免费')?'免费换牌':label.includes('视频')?'看视频换牌':label,c.x+15,y+3,width,42,true);
    button(extra,extra.textContent,c.x+23+width,y+3,width,42);
  }else if(!reroll.hidden)button(reroll,reroll.textContent,c.x+16,y+3,w-32,42,true);
}

function drawShop(W, H) {
  const w = Math.min(760, W * 0.94);
  const cards = el('shop-list').children;
  const rowH = Math.max(47,Math.min(60, (H-safeTop-safeBottom-165)/6)), gap = 4;
  const hEst = 146 + cards.length * (rowH + gap);
  const c = cardFrame(W, H, w, hEst);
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
    ctx.fillStyle = PAPER_HI; rr(x, y, bw, rowH, 9); ctx.fill();
    ctx.strokeStyle = rc; ctx.lineWidth = 1.5; rr(x + 0.75, y + 0.75, bw - 1.5, rowH - 1.5, 9); ctx.stroke();
    const slot = b.querySelector('.shop-slot'), name = b.querySelector('b'), desc = b.querySelector('i'), em = b.querySelector('em');
    txt(slot ? slot.textContent : '', x + 10, y + 5, 10, '#875737');
    txt(name ? name.textContent : '', x + 10, y + 20, 13, INK, 'left', 700);
    const details = wrapText(desc?.textContent || '',bw - 156,10.5);
    details.slice(0,2).forEach((line,i)=>txt(line,x+103,y+6+i*13,10.5,INK));
    txt(em ? em.textContent : '', x + bw - 10, y + 14, 12, '#a8752a', 'right', 700);
    const hint = b.querySelector('.ad-hint');
    if (hint && !sold) txt(hint.textContent, x + 10, y + rowH-13, 10, '#b9603f');
    ctx.restore();
    if (!sold) hit(b, x, y, bw, rowH);
    y += rowH + gap;
  }
  button(el('shop-close'), '离开摊子', W / 2 - 70, y + 4, 140, 36, true);
}

// ---------------------------------------------------------------- 命中
export function hitTest(x, y, ev) {
  if(paperLoading.visible){
    const b=paperLoading.retryBox;
    if(b&&onRetry&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h){
      const retry=onRetry;
      paperLoading.retryBox=onRetry=null;
      retry();
    }
    return true;
  }
  if(!hits.length)return true; // 对话或弹层刚消失，重绘前不能把下一指送给摇杆。
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
      if (!h.consume) {
        // 弹窗点击立即清空旧热区。战斗键各自有冷却，同帧可以连按纸鹤和翻滚。
        if(h.e.id!=='roll-btn'&&h.e.id!=='crane-btn'&&h.e.id!=='light-btn')hits=[];
        immediate=true;dirty();h.e.dispatch('click',ev);
      }
      else if(h.e.id==='title')h.e.dispatch('pointerdown',ev);
      return true;
    }
  }
  return false;
}
