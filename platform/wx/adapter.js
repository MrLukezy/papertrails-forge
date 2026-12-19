// 微信小游戏适配层：把浏览器宿主 API 映射到 wx 能力。
// 在 game.js 之前加载；网页版代码零改动。
import * as THREE from 'three';
import * as hud from './hud.js';

const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
let winW = info.windowWidth;
let winH = info.windowHeight;
const IS_DEVTOOLS = (wx.getDeviceInfo?.().platform || info.platform) === 'devtools';
const DPR = IS_DEVTOOLS ? 1 : Math.min(info.pixelRatio || 1, 2);

// 渲染降档旗标：软件渲染 / 低端机关 MSAA、限 DPR、起步降阴影（game.js 读取）
let lowEnd = IS_DEVTOOLS;
try {
  const di = wx.getDeviceInfo ? wx.getDeviceInfo() : info;
  if (di && typeof di.benchmarkLevel === 'number' && di.benchmarkLevel > 0 && di.benchmarkLevel < 20) lowEnd = true;
} catch (e) {}
const PT_FLAGS = {
  __PT_NO_MSAA__: true,
  __PT_MOBILE__: true,
  __PT_BOTTOM__: Math.max(0, winH - (info.safeArea?.bottom || winH)),
  __PT_TOP__: Math.max(info.safeArea?.top || 0, wx.getMenuButtonBoundingClientRect?.()?.bottom || 0),
  __PT_SELFTEST__: typeof __PT_SELFTEST__ !== 'undefined' && __PT_SELFTEST__,
  __PT_DIRTY__: hud.isDirty,
  __PT_DPR_CAP__: lowEnd ? 1 : 1.6,
  __PT_LOW_END__: lowEnd,
  __PT_SOFTWARE__: IS_DEVTOOLS,
};

// 启动阶段标记：落盘便于外部诊断（不依赖 evaluate）
const BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
function stage(s) { if (!PT_FLAGS.__PT_SELFTEST__) return; try { wx.setStorageSync('__ptStage', s + '|' + BUILD_ID); } catch (e) {} }
stage('adapter-start');
try { wx.showLoading({ title: '纸片人大冒险 加载中', mask: false }); } catch (e) {}
// 早期注册看门狗与镜像：即使后续适配代码卡死，也能弹窗报告卡住阶段 + 设备信息
let __lastStage = 'adapter-start';
const __origStage = stage;
stage = function (s) { __lastStage = s; __origStage(s); };
function deviceBrief() {
  try {
    const si = wx.getSystemInfoSync();
    return `${si.platform || '?'} ${si.model || '?'} | 系统${si.system || '?'} | 微信${si.version || '?'} | 基础库${si.SDKVersion || '?'}`;
  } catch (e) { return 'device-info-unavailable'; }
}
setTimeout(() => {
  try {
    if (globalThis.__wxWindowRef && globalThis.__wxWindowRef.__ready) return;
    wx.hideLoading();
    wx.showModal({
      title: '启动超时（请截图反馈）',
      content: `卡在阶段: ${__lastStage}\nbuild: ${BUILD_ID}\n${deviceBrief()}\nbootError: ${String((globalThis.__wxWindowRef || {}).__bootError || '无').slice(0, 200)}`,
      showCancel: false,
      confirmText: '知道了',
    });
  } catch (e) {}
}, 20000);
let __errShown = false;
function showBootError(msg) {
  if (__errShown) return;
  __errShown = true;
  try { wx.hideLoading(); } catch (e) {}
  try {
    wx.showModal({
      title: '启动失败（请截图反馈）',
      content: String(msg).slice(0, 300) + `\nbuild: ${BUILD_ID}`,
      showCancel: false,
      confirmText: '知道了',
    });
  } catch (e) {}
}
try {
  wx.onError((e) => {
    try {
      wx.setStorageSync('__ptError', (String(e && e.message || e) + '\n' + String(e && e.stack || '')).slice(0, 1500) + '|' + BUILD_ID);
    } catch (_) {}
    showBootError(e && e.message || e);
  });
} catch (_) {}
// 首块 canvas 上屏，交给 three.js 做 WebGL
const mainCanvas = wx.createCanvas();
mainCanvas.width = Math.round(winW * DPR);
mainCanvas.height = Math.round(winH * DPR);
const atlasEl = hud.wrapCanvas('atlas', mainCanvas);
stage('canvas');
if (IS_DEVTOOLS) {
  // 模拟器软件渲染：关 MSAA，避免首帧编译/渲染过慢
  atlasEl.getContext = (type, attrs) => mainCanvas.getContext(type, Object.assign({}, attrs, { antialias: false }));
}

// 真机贴图必须是 wx.Image。封面加载期间并行解码画册，点启程时若尚未就绪则等待。
const images=new Map();
const files=__PT_STORY_ASSETS__;
if(Object.keys(files).length){
  let onReady=null,pending=false;
  const book=PT_FLAGS.__PT_LANTERN__={ready:false,dirty:hud.dirty,image:id=>images.get(id),open(fn){
    onReady=fn;
    wx.showLoading({title:'展开引灯画册',mask:true});
    if(!pending)loadPictures();
  }};
  async function loadPictures(){
    pending=true;
    try{
      await Promise.all(Object.entries(files).map(([id,path])=>new Promise((resolve,reject)=>{
        if(images.has(id))return resolve();
        const image=wx.createImage();
        image.onload=()=>{images.set(id,image);resolve();};
        image.onerror=()=>reject(new Error('画册加载失败 '+id));
        image.src=path;
      })));
      book.ready=true;hud.dirty();
    }catch(err){
      console.warn(err);
    }finally{pending=false;}
    if(onReady){
      wx.hideLoading();
      const start=onReady;onReady=null;
      if(book.ready)start();
      else wx.showModal({title:'画册未能展开',content:'请点启程重新加载。',showCancel:false});
    }
  }
  loadPictures();
}

// ---------------------------------------------------------------- window / document
const winListeners = {};
function dispatchWin(t, e) {
  (winListeners[t] || []).slice().forEach((f) => f(e || { preventDefault() {} }));
}

const windowObj = {
  ...PT_FLAGS,
  get innerWidth() { return winW; },
  get innerHeight() { return winH; },
  get devicePixelRatio() { return DPR; },
  addEventListener(t, f) { (winListeners[t] || (winListeners[t] = [])).push(f); },
  removeEventListener() {},
  AudioContext: typeof wx.createWebAudioContext === 'function'
    ? function () { return wx.createWebAudioContext(); }
    : undefined,
};

const documentObj = {
  readyState: 'complete',
  body: hud.el('body'),
  getElementById(id) { return id === 'atlas' ? atlasEl : images.get(id) || hud.el(id); },
  createElement(tag) {
    // 纹理画布必须返回真 wx canvas：CanvasTexture 要把它交给 texImage2D，
    // 包一层 El 会导致上传失败、纸材质采样为黑。
    if (tag === 'canvas') return wx.createCanvas();
    return new hud.El(tag);
  },
  createElementNS(ns, tag) {
    if (tag === 'canvas') return wx.createCanvas();
    if (tag === 'img') return wx.createImage();
    return new hud.El(tag);
  },
  addEventListener() {},
};

// 宿主可能已注入 getter-only 的 window/document（模拟器/新基础库），自适应安装
function installGlobal(name, obj) {
  const d = Object.getOwnPropertyDescriptor(globalThis, name);
  if (!d) { globalThis[name] = obj; return obj; }
  if (d.configurable) {
    Object.defineProperty(globalThis, name, { value: obj, writable: true, configurable: true });
    return obj;
  }
  const host = globalThis[name];
  for (const k of Object.getOwnPropertyNames(obj)) {
    const od = Object.getOwnPropertyDescriptor(obj, k);
    try { Object.defineProperty(host, k, od); } catch (e) { try { host[k] = obj[k]; } catch (_) {} }
  }
  return host;
}
const installedWindow = installGlobal('window', windowObj);
const installedDocument = installGlobal('document', documentObj);
globalThis.__wxWindowRef = installedWindow;
stage('globals');

// ---------------------------------------------------------------- 触摸 → pointer/touch 事件
function mkEv(list) {
  const ts = (list || []).map((t) => ({
    clientX: t.clientX, clientY: t.clientY,
    pageX: t.clientX, pageY: t.clientY,
    pointerId: t.identifier,
  }));
  return { touches: ts, changedTouches: ts, preventDefault() {}, stopPropagation() {} };
}
wx.onTouchStart((e) => {
  // 同一帧的多指按下可能合为一条通知。摇杆和技能键各自认自己的触点。
  for (const t of e.changedTouches) {
    const ev = mkEv([t]);
    if (!hud.hitTest(t.clientX,t.clientY,ev)) hud.el('stickZone').dispatch('pointerdown',ev);
  }
});
wx.onTouchMove((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointermove', ev);

});
wx.onTouchEnd((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointerup', ev);

});
wx.onTouchCancel((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointercancel', ev);

});
wx.onHide(() => dispatchWin('pagehide'));
wx.onShow(() => dispatchWin('pageshow'));
stage('touch');

// ---------------------------------------------------------------- 窗口变化
wx.onWindowResize((res) => {
  winW = res.windowWidth;
  winH = res.windowHeight;
  hud.resize(winW, winH, Math.min(DPR, lowEnd ? 1.25 : 1.65));
  dispatchWin('resize', {});
});

// ---------------------------------------------------------------- HUD 合成
// 显式挂接首帧，避免依赖场景有可见网格或修改 Three 原型。
let rendererRef = null;
installedWindow.__PT_ATTACH__ = renderer => {
  rendererRef = renderer;
  const orig = renderer.render;
  renderer.__ptOrigRender = orig;
  renderer.render = (s,c) => {
    orig.call(renderer,s,c);
    // 纸景先渲到景深纹理，只在最终上屏时合成微信触控层。
    if(!renderer.getRenderTarget())afterFrame();
  };
};
stage('patch');

let overlayScene = null, overlayCam = null, overlayMesh = null, hudTex = null;
let ovW = 0, ovH = 0, hooked = false, __frameN = 0;

function buildOverlay() {
  hud.init();
  hud.resize(winW, winH, Math.min(DPR, lowEnd ? 1.25 : 1.65));
  hudTex = new THREE.CanvasTexture(hud.canvas());
  hudTex.colorSpace = THREE.SRGBColorSpace;
  hudTex.generateMipmaps = false;
  hudTex.minFilter = THREE.LinearFilter;
  overlayScene = new THREE.Scene();
  overlayCam = new THREE.OrthographicCamera(-winW / 2, winW / 2, winH / 2, -winH / 2, 0.1, 10);
  overlayCam.position.z = 5;
  const mat = new THREE.MeshBasicMaterial({
    map: hudTex, transparent: true, depthTest: false, depthWrite: false,
  });
  overlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mat);
  overlayMesh.renderOrder = 999;
  overlayMesh.frustumCulled = false;
  overlayScene.add(overlayMesh);
  ovW = winW; ovH = winH;
}

// 好友数据不回传主域。共享画布仅在看榜时作为独立纹理直接绘制到上屏画布。
let rankMesh=null;
function syncRank(surface) {
  if (rankMesh && rankMesh.material.map.image!==surface?.canvas) {
    overlayScene.remove(rankMesh);
    rankMesh.geometry.dispose();
    rankMesh.material.map.dispose();
    rankMesh.material.dispose();
    rankMesh=null;
  }
  if(!surface)return;
  if(!rankMesh){
    const map=new THREE.CanvasTexture(surface.canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.minFilter=THREE.LinearFilter;
    map.generateMipmaps=false;
    const material=new THREE.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false});
    rankMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
    rankMesh.renderOrder=1000;
    rankMesh.frustumCulled=false;
    overlayScene.add(rankMesh);
  }
  const {x,y,w,h}=surface;
  rankMesh.scale.set(w,h,1);
  rankMesh.position.set(x+w/2-winW/2,winH/2-y-h/2,0);
  rankMesh.material.map.needsUpdate=true;
}

let lastUpload = 0;
function afterFrame() {
  if (!rendererRef) return;
  __frameN++;
  if (SELFTEST && __frameN % 30 === 0) { try { wx.setStorageSync('__ptFrames', __frameN); } catch (e) {} }
  if (!hooked) {
    hooked = true;
    stage('first-render');
    try { wx.hideLoading(); } catch {}
  }
  if (!overlayScene) buildOverlay();
  if (ovW !== winW || ovH !== winH) {
    overlayMesh.geometry.dispose();
    overlayMesh.geometry = new THREE.PlaneGeometry(winW, winH);
    overlayCam.left = -winW / 2; overlayCam.right = winW / 2;
    overlayCam.top = winH / 2; overlayCam.bottom = -winH / 2;
    overlayCam.updateProjectionMatrix();
    ovW = winW; ovH = winH;
  }
  const now = Date.now();
  if (hud.isDirty() && (hud.urgent() || now - lastUpload >= (lowEnd ? 62 : 42))) {
    lastUpload = now;
    hud.draw();
    hudTex.needsUpdate = true;
    hud.clearDirty();
  }
  if(hud.rankSurface || rankMesh)syncRank(hud.rankSurface);
  const ac = rendererRef.autoClear;
  rendererRef.autoClear = false;
  rendererRef.__ptOrigRender.call(rendererRef, overlayScene, overlayCam);
  rendererRef.autoClear = ac;
  if (wantSnap) { const n = wantSnap; wantSnap = 0; captureSnap(n); }
}

globalThis.__wxAdapter = { hud, window: windowObj, document: documentObj };
stage('adapter-done');

// 正式包不做周期性同步存储。诊断包才写入帧快照。
let __ticks = 0;
if (typeof __PT_SELFTEST__ !== 'undefined' && __PT_SELFTEST__) {
  const timer = setInterval(() => {
    selftestTick(++__ticks);
    if (__ticks >= 32) clearInterval(timer);
  }, 1000);
}

// ---------------------------------------------------------------- 内置自检（--selftest 构建）
// 不依赖 automator（其连接会冻住小游戏线程）：脚本化走核心玩法，
// 状态写 storage、画面合成 PNG 写 usr 目录，外部读盘验收。
const SELFTEST = typeof __PT_SELFTEST__ !== 'undefined' && __PT_SELFTEST__;
let wantSnap = 0;
const snapCanvas = SELFTEST ? wx.createCanvas() : null;
function selftestTick(t) {
  const pt = installedWindow.__pt;
  if (!pt) return;
  const steps = {
    1: () => { wantSnap = 6; hud.dirty(); },
    2: () => { pt.start(); pt.god(true); },
    3: () => {
      const g=pt.game();
      if(g.intro?.t>0 && g.meadow?.active)wx.setStorageSync('__ptIntro',BUILD_ID);
      wantSnap=8;hud.dirty();
    },
    5: () => {
      const g=pt.game(),p=g.player;
      const e=g.spawnEnemy('slime',p.x,p.z-2.4,true);
      e.age=1;
      pt.move(0,-1);
      hud.el('crane-btn').dispatch('click');
      hud.el('roll-btn').dispatch('click');
      if(g.flight?.length===3 && g.rollCd>0 && !g.intro)wx.setStorageSync('__ptActions',BUILD_ID);
    },
    6: () => {
      pt.move(0,0);
      const b=pt.game().rogue.stop.bridge;
      pt.teleport(b.x,b.z+4);
    },
    7: () => { if(pt.game().atBridge)hud.el('loot-btn').dispatch('click'); },
    8: () => {
      const g=pt.game(),b=g.rogue.stop.bridge;
      if(b.open && !b.opening && g.meadow.folds.every(m=>!m.rotation.x))
        wx.setStorageSync('__ptBridge',BUILD_ID);
      wantSnap=1;hud.dirty();
    },
    9: () => pt.shopNow(),
    11: () => { wantSnap = 4; hud.dirty(); },
    12: () => pt.closeShop(),
    13: () => { pt.goStele(); pt.bossNow(); },
    14: () => pt.mobs(14),
    16: () => { wantSnap = 2; hud.dirty(); },
    17: () => pt.xp(40),
    19: () => { wantSnap = 3; hud.dirty(); },
    20: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    21: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    22: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    23: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    24: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    25: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    26: () => {
      pt.giveGold(200); pt.givePotion('heal'); pt.giveItem(2);
      pt.game().releaseLight();
      setTimeout(()=>{wantSnap=5;hud.dirty();},215);
    },
    // 仅自检包在开发者工具验证真实的开放数据域和共享画布。无需访问任何账户数据。
    28: () => {
      const g=pt.game();
      if(g.state==='pick')pt.pickUpgrade(0);
      if(g.state==='play')g.togglePause();
      hud.el('rank-pause').dispatch('click');
      hud.el('rank').model.available=true;
      wantSnap=7;hud.dirty();
    },
    29: () => {
      const m=hud.el('rank').model,ctx=wx.getOpenDataContext();
      m.remote=ctx.canvas;m.available=true;
      m.remote.width=576;m.remote.height=436;
      ctx.postMessage({channel:'papertrails.rank',action:'probe'});
      hud.dirty();
    },
    // 共享画布只上屏，不尝试回读。自检检查是否提交了榜单绘制且未发生 WebGL 错误。
    30: () => {
      if(rankMesh && rendererRef.getContext().getError()===0 && hud.rankSurface)
        wx.setStorageSync('__ptRankDraw',BUILD_ID);
      hud.dirty();
    },
    31: () => {pt.game().closeRank();if(pt.game().state==='pause')pt.game().togglePause();},
    32: () => {
      // 开发者工具有时延迟写入磁盘。优先在微信运行时核对同一次构建的标记。
      const missing=[];
      let snaps=0;
      try {
        wx.setStorageSync('__ptFinal', JSON.stringify({...pt.state(),log:[],build:BUILD_ID,
          audioBuffers:pt.game().audio.cache.size,fx:pt.game().fx.count}));
        stage('selftest-done');
        if(JSON.parse(wx.getStorageSync('__ptFinal')).build!==BUILD_ID)missing.push('版本');
        for(const [key,name] of [['Intro','运镜'],['Actions','技能'],['Bridge','折桥'],['RankDraw','榜单']]){
          if(wx.getStorageSync('__pt'+key)!==BUILD_ID)missing.push(name);
        }
        for(let i=1;i<=8;i++){
          if(wx.getStorageSync('__ptSnapBuild'+i)===BUILD_ID &&
             String(wx.getStorageSync('__ptSnapPng'+i)).startsWith('iVBOR'))snaps++;
          else missing.push('图'+i);
        }
      }catch(e){missing.push(String(e).slice(0,100));}
      wx.showModal({title:missing.length?'微信自检未通过':'微信自检通过',showCancel:false,
        content:BUILD_ID+' · 快照 '+snaps+'/8\n'+(missing.length?'未完成 '+missing.join('、'):'运镜、纸鹤与翻滚、折桥、好友榜均通过')});
    },
  };
  const fn = steps[t];
  if (fn) { try { fn(); } catch (e) { try { wx.setStorageSync('__ptSelfErr', String(e && e.stack || e).slice(0, 1200)); } catch (_) {} } }
}
function captureSnap(n) {
  try {
    wx.setStorageSync('__ptSnapTry', n);
    snapCanvas.width = winW; snapCanvas.height = winH;
    const c2 = snapCanvas.getContext('2d');
    c2.clearRect(0, 0, winW, winH);
    c2.drawImage(mainCanvas, 0, 0, winW, winH);

    const url = snapCanvas.toDataURL('image/png');
    const b64 = url.slice(url.indexOf(',') + 1);
    // USER_PATH 在部分运行时不可用：base64 直接落 storage，外部解码验收
    wx.setStorageSync('__ptSnapPng' + n, b64);
    wx.setStorageSync('__ptSnapBuild' + n, BUILD_ID);
  } catch (e) {
    try { wx.setStorageSync('__ptSnapErr', String(e && e.stack || e).slice(0, 600)); } catch (_) {}
  }
}
