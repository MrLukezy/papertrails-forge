// 微信公众平台自动化 v2：profile 持久化登录 + CDP 端口复用；展开 submenu 再点版本管理；
// 每步 dump 可点击文本落盘，便于核对。用法：node tools/wx-publish2.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const LOG = 'D:\\papertrails\\logs';
const PROFILE = `${LOG}\\mp-profile`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const status = (stage, info = {}) => {
  fs.writeFileSync(`${LOG}\\mp-publish-status.json`, JSON.stringify({ stage, at: Date.now(), ...info }, null, 2));
  console.log('[mp2]', stage, JSON.stringify(info).slice(0, 400));
};

let browser;
// 只启动自己的 Chrome（独立 profile + 独立端口）；绝不 attach 现有浏览器，
// 避免误连其它 Electron 应用（曾误连 UGit 的 9222）。
browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: false,
  userDataDir: PROFILE,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900', '--remote-debugging-port=9333'],
  defaultViewport: { width: 1440, height: 900 },
});
const pages = await browser.pages();
const page = pages[0] || await browser.newPage();
await page.goto('https://mp.weixin.qq.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(3000);

const isLoggedIn = () => page.evaluate(() => location.href.includes('/wxamp/') || !!document.querySelector('[class*=sidebar], .weui-desktop-sidebar'));
const isLogin = await isLoggedIn();
if (!isLogin) {
  await page.screenshot({ path: `${LOG}\\mp2-1-login.png` });
  status('await-login', { url: page.url() });
  let ok = false;
  for (let i = 0; i < 72; i++) {
    await sleep(5000);
    ok = await isLoggedIn().catch(() => false);
    if (ok) break;
  }
  if (!ok) { status('login-timeout'); process.exit(1); }
}
await sleep(2000);
status('logged-in', { url: page.url() });

const dumpTexts = () => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return [...document.querySelectorAll('a,button,span,div,li,p')]
    .filter((el) => vis(el) && el.children.length === 0 && el.textContent.trim())
    .map((el) => el.textContent.trim()).filter((t) => t.length < 26).slice(0, 250);
});
async function clickText(texts, partial = false) {
  return page.evaluate((texts, partial) => {
    const want = Array.isArray(texts) ? texts : [texts];
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const nodes = [...document.querySelectorAll('a,button,span,div,li,p')];
    for (const t of want) {
      const hits = nodes.filter((el) => vis(el) && el.textContent.trim() === t);
      if (hits.length) { hits[hits.length - 1].click(); return t; }
    }
    if (partial) for (const t of want) {
      const hits = nodes.filter((el) => vis(el) && el.textContent.trim().includes(t) && el.textContent.trim().length < t.length + 10);
      if (hits.length) { hits[hits.length - 1].click(); return t + '~'; }
    }
    return null;
  }, texts, partial);
}

// 版本管理（小游戏后台侧栏直接可见；若被折叠再展开 管理）
let nav = await clickText(['版本管理']);
if (!nav) { await clickText(['管理']); await sleep(1200); nav = await clickText(['版本管理']); }
await sleep(3000);
await page.screenshot({ path: `${LOG}\\mp2-2-versions.png` });
status('versions', { nav, url: page.url(), texts: await dumpTexts() });

// 选为体验版
let set = await clickText(['选为体验版', '设为体验版', '提交体验版']);
if (!set) { await clickText(['...'], true); await sleep(900); set = await clickText(['选为体验版', '设为体验版', '提交体验版']); }
await sleep(1500);
await page.screenshot({ path: `${LOG}\\mp2-3-set.png` });
status('set-click', { set, texts: await dumpTexts() });
const confirm = await clickText(['确定', '确认', '我知道了']);
await sleep(2500);
await page.screenshot({ path: `${LOG}\\mp2-4-confirmed.png` });
status('confirmed', { confirm, texts: await dumpTexts() });

// 体验二维码
const qr = await clickText(['体验版二维码', '体验二维码', '二维码']);
await sleep(2000);
await page.screenshot({ path: `${LOG}\\mp2-5-qr.png` });
status('qr', { qr, texts: await dumpTexts() });
status('done', { note: '浏览器保持打开（profile 持久化），可直接扫窗口内二维码' });
await sleep(3600000);