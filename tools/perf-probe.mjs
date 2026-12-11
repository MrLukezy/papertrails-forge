// 网页版性能探针：分段计时 step(逻辑) / render(渲染)，采样 fps/画质/drawcall/三角形。
// 用法：node tools/perf-probe.mjs [gpu|swift] [url] [combat]
// combat = 20 小怪 + Boss 的高压战斗场景；默认 = Boss 单挑
// gpu = 硬件 ANGLE（代表用户真实浏览器）；swift = SwiftShader 软件 GL（代表低端/模拟器）
import puppeteer from 'puppeteer-core';

const MODE = process.argv[2] || 'gpu';
const URL = process.argv[3] || 'http://127.0.0.1:8806/?test=1';
const COMBAT = process.argv[4] === 'combat';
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
await page.evaluate((c) => { window.__COMBAT__ = c; }, COMBAT);

await page.evaluate(() => {
  const g = window.__pt.game();
  window.__perf = { step: [], render: [] };
  const os = g.step;
  g.step = function (dt) { const t0 = performance.now(); os.call(g, dt); window.__perf.step.push(performance.now() - t0); };
  const r = g.renderer;
  const or = r.render;
  r.render = function (s, c) { const t0 = performance.now(); or.call(r, s, c); window.__perf.render.push(performance.now() - t0); };
  window.__pt.start();
  window.__pt.god(true);
  window.__pt.bossNow();
  if (window.__COMBAT__) window.__pt.mobs(20);
  setInterval(() => {
    const g = window.__pt.game();
    const s = g.state;
    if (s === 'pick') window.__pt.pickUpgrade(0);
    else if (s === 'shop') window.__pt.closeShop();
    if (window.__COMBAT__ && s === 'play') {
      const alive = g.enemies.filter((e) => !e.dead && e.kind !== 'boss').length;
      if (alive < 12) window.__pt.mobs(8);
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
      fps: st.fps, q: st.quality, tiles: st.tiles, en: st.enemies.length, darts: st.darts,
      calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles,
      stepAvg: +avg(p.step).toFixed(2), stepMax: +max(p.step).toFixed(1),
      renderAvg: +avg(p.render).toFixed(2), renderMax: +max(p.render).toFixed(1),
      n: p.step.length,
    };
    p.step.length = 0; p.render.length = 0;
    return out;
  });
  rows.push(s);
  console.log(`[perf] t=${(i + 1) * 1.5}s fps=${s.fps} q=${s.q} tiles=${s.tiles} en=${s.en} calls=${s.calls} tris=${s.tris} step=${s.stepAvg}/${s.stepMax}ms render=${s.renderAvg}/${s.renderMax}ms n=${s.n}`);
}
const warm = rows.slice(3);
console.log('[perf] SUMMARY', JSON.stringify({
  mode: MODE,
  fpsAvg: +(avg(warm.map((r) => r.fps))).toFixed(1),
  fpsMin: Math.min(...warm.map((r) => r.fps)),
  stepAvg: +(avg(warm.map((r) => r.stepAvg))).toFixed(2),
  renderAvg: +(avg(warm.map((r) => r.renderAvg))).toFixed(2),
  renderMax: Math.max(...warm.map((r) => r.renderMax)),
  callsAvg: Math.round(avg(warm.map((r) => r.calls))),
  trisAvg: Math.round(avg(warm.map((r) => r.tris))),
  qualityEnd: warm[warm.length - 1].q,
}));
await browser.close();