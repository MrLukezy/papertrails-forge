// 网页版性能探针：分段计时 step(逻辑) / render(渲染)，采样 fps/画质/drawcall/三角形。
// 用法：node tools/perf-probe.mjs [gpu|swift] [url] [combat]
// combat = 20 小怪 + Boss 的高压战斗场景；默认 = Boss 单挑
// gpu = 硬件 ANGLE（代表用户真实浏览器）；swift = SwiftShader 软件 GL（代表低端/模拟器）
import puppeteer from 'puppeteer-core';

const MODE = process.argv[2] || 'gpu';
const URL = process.argv[3] || 'http://127.0.0.1:8806/?test=1';
const COMBAT = process.argv[4] === 'combat';
const TRAIL = process.argv[4] === 'explore';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = ['--no-sandbox', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'];
if (MODE === 'swift') args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
else args.push('--use-angle=default');

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args,
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: MODE === 'swift' ? 1 : 2 },
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
await page.waitForFunction('window.__ready === true', { timeout: 20000 });
await page.evaluate((c,f) => { window.__COMBAT__ = c;window.__TRAIL__=f; }, COMBAT,TRAIL);

await page.evaluate(() => {
  const g = window.__pt.game();
  window.__perf = { step: [], render: [] };
  const os = g.step;
  g.step = function (dt) {
    const t0 = performance.now(), p = window.__perf;
    // 选卡、商店等静态界面会停游戏时钟。单独报告等待，不与活动帧混合。
    if(p.interrupted)p.paused=(p.paused||0)+t0-p.last;
    else p.frames.push(t0 - p.last);
    p.last = t0;
    os.call(g, dt);
    p.interrupted=g.state!=='play';
    p.step.push(performance.now() - t0);
  };
  const r = g.renderer;
  const or = r.render;
  r.render = function (s, c) { const t0 = performance.now(); or.call(r, s, c); window.__perf.render.push(performance.now() - t0); };
  window.__pt.start();
  window.__pt.god(true);
  if(window.__TRAIL__){
    const s=g.rogue.stop.terrain;
    window.__pt.teleport(s.x,s.z+2);
    g.rogue.guide=null;
    g.rogue.wildT=100;
    window.__perf.last=performance.now();
    window.__perf.frames=[];
    setInterval(()=>{
      const a=performance.now()/1360;
      window.__pt.move((s.x+Math.sin(a)*3-g.player.x)*.45,(s.z+Math.cos(a)*3-g.player.z)*.45);
    },100);
    return;
  }
  window.__pt.goStele();
  window.__pt.bossNow();
  g.rogue.update(1 / 60);
  if (!g.boss) throw Error('首领尚未生成');
  g.boss.hp = g.boss.maxHp = 1000000; // 全程保留 Boss，避免切到结算界面
  window.__perf.last = performance.now();
  window.__perf.frames = [];
  if (window.__COMBAT__) window.__pt.mobs(20);
  setInterval(() => {
    const g = window.__pt.game();
    const s = g.state;
    if (s === 'pick') window.__pt.pickUpgrade(0);
    else if (s === 'shop') window.__pt.closeShop();
    if (window.__COMBAT__ && s === 'play') {
      const alive = g.enemies.filter((e) => !e.dead && e.kind !== 'boss').length;
      if (alive < 12) window.__pt.mobs(8);
      if (!g.lightCd && g.releaseLight()) window.__perf.seals = (window.__perf.seals || 0) + 1;
    }
  }, 200);
  setInterval(() => {
    const a = performance.now() / 700;
    window.__pt.move(Math.cos(a) * 0.9, Math.sin(a) * 0.9);
  }, 100);
});

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const max = (a) => (a.length ? Math.max(...a) : 0);
console.log(`[perf] mode=${MODE} viewport=390x844 dsf=${MODE === 'swift' ? 1 : 2}`);
const rows = [];
for (let i = 0; i < 10; i++) {
  await sleep(1500);
  const s = await page.evaluate(() => {
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const max = (a) => (a.length ? Math.max(...a) : 0);
    const g = window.__pt.game();
    const st = window.__pt.state();
    const p = window.__perf;
    const out = {
      pausedMs: Math.round(p.paused||0),frames: p.frames.splice(0), fauna:g.wildlife.mesh?.visible?g.wildlife.list.length:0,seals: p.seals || 0, fx: g.fx.count, boss: st.boss?.name, fps: st.fps, q: st.quality, tiles: st.tiles, en: st.enemies.length, darts: st.darts,
      calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles,
      stepAvg: +avg(p.step).toFixed(2), stepMax: +max(p.step).toFixed(1),
      renderAvg: +avg(p.render).toFixed(2), renderMax: +max(p.render).toFixed(1),
      n: p.step.length,
    };
    p.step.length = 0; p.render.length = 0;
    return out;
  });
  if (TRAIL ? !s.fauna : !s.boss) throw Error('测试场景未持续运行');
  rows.push(s);
  console.log(`[perf] t=${(i + 1) * 1.5}s boss=${s.boss} fps=${s.fps} q=${s.q} tiles=${s.tiles} en=${s.en} calls=${s.calls} tris=${s.tris} step=${s.stepAvg}/${s.stepMax}ms render=${s.renderAvg}/${s.renderMax}ms n=${s.n}`);
}
const warm = rows.slice(3);
const frames = warm.flatMap(r=>r.frames).sort((a,b)=>a-b);
console.log('[perf] SUMMARY', JSON.stringify({
  mode: MODE,
  scene:TRAIL?"explore":COMBAT?"combat":"boss",animals:rows[rows.length-1].fauna,
  seals: rows[rows.length-1].seals,
  pausedMs:rows.at(-1).pausedMs,
  sampledFxMax: Math.max(...rows.map(r=>r.fx)),
  fpsAvg: +(1000/avg(frames)).toFixed(1),
  p95FrameMs: +frames[Math.floor(frames.length * 0.95)].toFixed(1),
  framesOver50ms: frames.filter(x=>x>50).length,
  fpsMin: +Math.min(...warm.map(r=>1000/avg(r.frames))).toFixed(1),
  stepAvg: +(avg(warm.map((r) => r.stepAvg))).toFixed(2),
  renderAvg: +(avg(warm.map((r) => r.renderAvg))).toFixed(2),
  renderMax: Math.max(...warm.map((r) => r.renderMax)),
  callsAvg: Math.round(avg(warm.map((r) => r.calls))),
  trisAvg: Math.round(avg(warm.map((r) => r.tris))),
  qualityEnd: warm[warm.length - 1].q,
}));
await browser.close();