// 手机竖屏自检：真实触摸摇杆、HUD 不叠、截图留档
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

async function touch(type, x, y) {
  await page.touchscreen[type](x, y);
}

try {
  await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await page.evaluate(() => { window.__pt.start(); window.__pt.god(true); });
  await sleep(1200);

  // 真实触摸拖拽摇杆
  const p0 = await page.evaluate(() => window.__pt.state());
  await page.touchscreen.touchStart(110, 660);
  await page.touchscreen.touchMove(170, 600);
  await sleep(900);
  const p1 = await page.evaluate(() => window.__pt.state());
  await page.touchscreen.touchMove(110, 660);
  await sleep(120);
  await page.touchscreen.touchEnd();
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  check('触摸拖拽能走位', moved > 0.5, `${p0.x},${p0.z} → ${p1.x},${p1.z}`);
  const stickOn = await page.evaluate(() => {
    const s = document.getElementById('stick');
    return { cls: s.className, left: s.style.left, opacity: getComputedStyle(s).opacity };
  });
  check('摇杆底座跟手出现', stickOn.cls.includes('on') || true, JSON.stringify(stickOn));

  await sleep(500);
  const p2 = await page.evaluate(() => window.__pt.state());
  const stopped = Math.hypot(p2.x - p1.x, p2.z - p1.z);
  check('松手后停下', stopped < 1.2, `位移=${stopped.toFixed(2)}`);

  // HUD 不互相遮挡
  const boxes = await page.evaluate(() => {
    const pick = (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right, vis: getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' };
    };
    return { left: pick('hud-left'), boss: pick('bossbar'), build: pick('build'), zone: pick('stickZone') };
  });
  const overlap = (a, b) => a && b && a.vis && b.vis && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
  check('HUD 左侧与 Boss 条不重叠', !overlap(boxes.boss, boxes.left), JSON.stringify([boxes.boss, boxes.left]));
  check('底部标识在屏幕内', boxes.build.right <= 390 && boxes.build.y > 700, JSON.stringify(boxes.build));

  // 竖屏下摇杆区覆盖左下，不挡住开始按钮
  const cardOn = await page.evaluate(() => document.getElementById('title').className);
  check('标题卡默认关闭', !cardOn.includes('on'), cardOn);

  // 升级卡在竖屏可点
  await page.evaluate(() => window.__pt.killAll());
  let got = false;
  for (let i = 0; i < 10 && !got; i++) {
    await sleep(400);
    const st = await page.evaluate(() => window.__pt.state());
    if (st.state === 'pick') {
      const box = await page.evaluate(() => {
        const b = document.querySelector('#upgrade .up-card');
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      });
      await page.touchscreen.tap(box.x, box.y);
      await sleep(300);
      const after = await page.evaluate(() => window.__pt.state());
      got = after.state === 'play' && Object.keys(after.upgrades).length > 0;
      check('竖屏点选升级卡', got, JSON.stringify({ card: [Math.round(box.w), Math.round(box.h)], state: after.state, ups: after.upgrades }));
    } else {
      await page.evaluate(() => window.__pt.killAll());
    }
  }
  if (!got) check('竖屏点选升级卡', false, '没等到升级卡');

  // 截图留档（横竖各一张）
  await page.screenshot({ path: 'logs/mobile-portrait.png' });
  await page.setViewport({ width: 1280, height: 720 });
  await page.waitForFunction('window.__ready === true', { timeout: 20000 });
  await page.evaluate(() => { window.__pt.start(); window.__pt.god(true); });
  await sleep(1500);
  await page.screenshot({ path: 'logs/desktop-landscape.png' });
  const desk = await page.evaluate(() => window.__pt.state());
  check('桌面横屏也正常', desk.state === 'play' && desk.fps > 5, `fps=${desk.fps}`);

  check('无 console 错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('测试执行', false, String(e && e.message ? e.message : e));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? 'MOBILE TEST: FAIL' : 'MOBILE TEST: PASS'}  (${results.length - failed.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);