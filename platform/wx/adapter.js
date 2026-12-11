// 微信小游戏适配层：把浏览器宿主 API 映射到 wx 能力。
// 在 game.js 之前加载；网页版代码零改动。
import * as THREE from 'three';
import * as hud from './hud.js';

const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
let winW = info.windowWidth;
let winH = info.windowHeight;
const IS_DEVTOOLS = info.platform === 'devtools';
const DPR = IS_DEVTOOLS ? 1 : Math.min(info.pixelRatio || 1, 2);

// 渲染降档旗标：软件渲染 / 低端机关 MSAA、限 DPR、起步降阴影（game.js 读取）
let lowEnd = IS_DEVTOOLS;
try {
  const di = wx.getDeviceInfo ? wx.getDeviceInfo() : null;
  if (di && typeof di.benchmarkLevel === 'number' && di.benchmarkLevel > 0 && di.benchmarkLevel < 20) lowEnd = true;
} catch (e) {}
const PT_FLAGS = {
  __PT_NO_MSAA__: lowEnd,
  __PT_DPR_CAP__: IS_DEVTOOLS ? 1 : 2,
  __PT_LOW_END__: lowEnd,
  __PT_SOFTWARE__: IS_DEVTOOLS,
};

// 启动阶段标记：落盘便于外部诊断（不依赖 evaluate）
const BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
function stage(s) { try { wx.setStorageSync('__ptStage', s + '|' + BUILD_ID); } catch (e) {} }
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

// WebGL2 预检：three r187 必需；缺失时给出可操作提示（iOS 需微信>=8.0.45 高性能+ / iOS15+ 高性能）
// 注意：必须在 mainCanvas 之后创建，否则预检 canvas 会抢走"首块上屏 canvas"
try {
  const pc = wx.createCanvas();
  const gl2 = pc.getContext('webgl2');
  if (!gl2) {
    showBootError('当前环境不支持 WebGL2。请升级微信到 8.0.45 以上；iOS 需系统 14+（高性能+模式）或 15+（高性能模式）。机型/微信版本请截图反馈。');
  }
} catch (e) {}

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
  getElementById(id) { return id === 'atlas' ? atlasEl : hud.el(id); },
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
  try {
    wx.setStorageSync('__ptDesc_' + name, JSON.stringify(d ? {
      get: !!d.get, set: !!d.set, configurable: !!d.configurable, writable: !!d.writable,
      type: typeof globalThis[name],
    } : null));
  } catch (_) {}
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
  const ts = list.map((t) => ({
    clientX: t.clientX, clientY: t.clientY,
    pageX: t.clientX, pageY: t.clientY,
    pointerId: t.identifier,
  }));
  return { touches: ts, changedTouches: ts, preventDefault() {}, stopPropagation() {} };
}
wx.onTouchStart((e) => {
  const t = e.changedTouches[0];
  const ev = mkEv(e.changedTouches);
  if (hud.hitTest(t.clientX, t.clientY, ev)) return; // 卡片 / 按钮消费
  const zone = hud.el('stickZone');
  zone.dispatch('pointerdown', ev);
  zone.dispatch('touchstart', ev);
});
wx.onTouchMove((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointermove', ev);
  dispatchWin('touchmove', ev);
});
wx.onTouchEnd((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointerup', ev);
  dispatchWin('touchend', ev);
});
wx.onTouchCancel((e) => {
  const ev = mkEv(e.changedTouches);
  dispatchWin('pointercancel', ev);
  dispatchWin('touchend', ev);
});
stage('touch');

// ---------------------------------------------------------------- 窗口变化
wx.onWindowResize((res) => {
  winW = res.windowWidth;
  winH = res.windowHeight;
  hud.resize(winW, winH, DPR);
  dispatchWin('resize', {});
});

// ---------------------------------------------------------------- HUD 合成
// 注意：three r187 的 WebGLRenderer.render / setSize 都是构造函数里赋的实例属性，
// 改 prototype 无效。改用 Object3D.prototype.onBeforeRender（真原型钩子，
// 渲染每个 mesh 时传入 renderer 实例）捕获 renderer，再在实例上包装 render。
let rendererRef = null, sceneRef = null;
const origOBR = THREE.Object3D.prototype.onBeforeRender;
THREE.Object3D.prototype.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
  if (!rendererRef && renderer && renderer.isWebGLRenderer) {
    rendererRef = renderer;
    sceneRef = scene;
    const orig = renderer.render;
    renderer.__ptOrigRender = orig;
    renderer.render = (s, c) => { orig.call(renderer, s, c); afterFrame(); };
  }
  return origOBR.call(this, renderer, scene, camera, geometry, material, group);
};
stage('patch');

let overlayScene = null, overlayCam = null, overlayMesh = null, hudTex = null;
let ovW = 0, ovH = 0, hooked = false, __frameN = 0;

function buildOverlay() {
  hud.init();
  hud.resize(winW, winH, DPR);
  hudTex = new THREE.CanvasTexture(hud.canvas());
  hudTex.colorSpace = THREE.SRGBColorSpace;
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

function afterFrame() {
  if (!rendererRef) return;
  __frameN++;
  if (__frameN % 30 === 0) { try { wx.setStorageSync('__ptFrames', __frameN); } catch (e) {} }
  if (!hooked) {
    hooked = true;
    stage('first-render');
    if (IS_DEVTOOLS) {
      rendererRef.setPixelRatio(1);
      rendererRef.shadowMap.type = THREE.PCFShadowMap;
      if (sceneRef) sceneRef.traverse((o) => {
        if (o.isDirectionalLight && o.castShadow) {
          o.shadow.mapSize.set(1024, 1024);
          if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
        }
      });
      rendererRef.setSize(winW, winH, false);
    }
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
  if (hud.isDirty()) {
    hud.draw();
    hudTex.needsUpdate = true;
    hud.clearDirty();
  }
  const ac = rendererRef.autoClear;
  rendererRef.autoClear = false;
  rendererRef.__ptOrigRender.call(rendererRef, overlayScene, overlayCam);
  rendererRef.autoClear = ac;
  if (wantSnap) { const n = wantSnap; wantSnap = 0; captureSnap(n); }
}

globalThis.__wxAdapter = { hud, window: windowObj, document: documentObj };
stage('adapter-done');

// 把 boot 结果镜像到 storage，外部可直接读盘诊断
let __ticks = 0;
setInterval(() => {
  __ticks++;
  stage('alive' + __ticks);
  if (installedWindow.__ready) {
    stage('ready');
    try { wx.hideLoading(); } catch (e) {}
  }
  if (installedWindow.__bootError) {
    try { wx.setStorageSync('__ptBootError', String(installedWindow.__bootError).slice(0, 2000)); } catch (e) {}
    showBootError(installedWindow.__bootError);
  }
  // 性能镜像：每 2 秒采样一次，落盘供外部分析卡顿
  if (__ticks % 2 === 0 && installedWindow.__pt) {
    try {
      const s = installedWindow.__pt.state();
      const log = JSON.parse(wx.getStorageSync('__ptPerfLog') || '[]');
      log.push({ t: __ticks, fps: s.fps, q: s.quality, tiles: s.tiles, en: s.enemies.length, darts: s.darts, state: s.state });
      if (log.length > 60) log.shift();
      wx.setStorageSync('__ptPerfLog', JSON.stringify(log));
    } catch (e) {}
  }
  if (SELFTEST) selftestTick(__ticks);
}, 1000);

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
    2: () => { pt.start(); pt.god(true); },
    5: () => pt.move(0.8, 0.3),
    8: () => { pt.move(0, 0); wantSnap = 1; },
    9: () => pt.shopNow(),
    11: () => { wantSnap = 4; },
    12: () => pt.closeShop(),
    13: () => pt.bossNow(),
    14: () => pt.mobs(14),
    16: () => { wantSnap = 2; },
    17: () => pt.xp(40),
    19: () => { wantSnap = 3; },
    20: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    21: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    22: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    23: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    24: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    25: () => { if (installedWindow.__pt.state().state === 'pick') pt.pickUpgrade(0); },
    26: () => { pt.giveGold(200); pt.givePotion('heal'); pt.giveItem(2); wantSnap = 5; },
    29: () => { stage('selftest-done'); try { wx.setStorageSync('__ptFinal', JSON.stringify(pt.state()).slice(0, 6000)); } catch (e) {} },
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
    if (hud.canvas()) c2.drawImage(hud.canvas(), 0, 0, winW, winH);
    const url = snapCanvas.toDataURL('image/png');
    const b64 = url.slice(url.indexOf(',') + 1);
    // USER_PATH 在部分运行时不可用：base64 直接落 storage，外部解码验收
    wx.setStorageSync('__ptSnapPng' + n, b64);
    wx.setStorageSync('__ptSnap' + n, JSON.stringify(installedWindow.__pt.state()).slice(0, 3000));
  } catch (e) {
    try { wx.setStorageSync('__ptSnapErr', String(e && e.stack || e).slice(0, 600)); } catch (_) {}
  }
}