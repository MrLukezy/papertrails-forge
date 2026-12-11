// 微信公众平台自动化：登录(用户扫码) → 版本管理 → 选为体验版 → 截取体验二维码。
// 有头浏览器：登录二维码直接显示在屏幕上的 Chrome 窗口里，用户扫码即可。
// 状态落盘 logs/mp-publish-status.json，截图 logs/mp-*.png。
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const LOG = 'D:\\papertrails\\logs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const status = (stage, info = {}) => {
  fs.writeFileSync(`${LOG}\\mp-publish-status.json`, JSON.stringify({ stage, at: Date.now(), ...info }, null, 2));
  console.log('[mp]', stage, JSON.stringify(info).slice(0, 300));
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: false,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
await page.goto('https://mp.weixin.qq.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(3000);
await page.screenshot({ path: `${LOG}\\mp-1-login.png` });
status('await-login', { url: page.url() });

// 等用户扫码登录（最多 6 分钟）
let loggedIn = false;
for (let i = 0; i < 72; i++) {
  await sleep(5000);
  const url = page.url();
  if (!/mp\.weixin\.qq\.com\/?$|cgi-bin\/loginpage|login/.test(url) && url.includes('mp.weixin.qq.com')) { loggedIn = true; break; }
  const hasHome = await page.evaluate(() => !!document.querySelector('.weui-desktop-sidebar, .menu_item, [class*=sidebar]')).catch(() => false);
  if (hasHome) { loggedIn = true; break; }
}
if (!loggedIn) { status('login-timeout'); await browser.close(); process.exit(1); }
await sleep(3000);
await page.screenshot({ path: `${LOG}\\mp-2-home.png` });
status('logged-in', { url: page.url() });

// 文本点击助手：找可见的 a/button/span/div 叶子节点
async function clickText(texts, opts = {}) {
  return page.evaluate((texts, opts) => {
    const want = Array.isArray(texts) ? texts : [texts];
    const nodes = [...document.querySelectorAll('a,button,span,div,li,p')];
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    for (const t of want) {
      const hits = nodes.filter((el) => vis(el) && el.textContent.trim() === t && el.children.length <= 2);
      if (hits.length) { hits[hits.length - 1].click(); return t; }
    }
    if (opts.partial) {
      for (const t of want) {
        const hits = nodes.filter((el) => vis(el) && el.textContent.trim().includes(t) && el.textContent.trim().length < t.length + 12);
        if (hits.length) { hits[hits.length - 1].click(); return t + '(partial)'; }
      }
    }
    return null;
  }, texts, opts);
}
const dumpTexts = () => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return [...document.querySelectorAll('a,button,span,div,li')]
    .filter((el) => vis(el) && el.children.length === 0 && el.textContent.trim())
    .map((el) => el.textContent.trim()).filter((t) => t.length < 24).slice(0, 200);
});

// 进版本管理
let clicked = await clickText(['版本管理']);
if (!clicked) clicked = await clickText(['管理'], {});
await sleep(2500);
if (!clicked || !(await clickText(['版本管理']))) {
  // 直接试 URL
  await page.goto('https://mp.weixin.qq.com/wxamp/devprofile?token=' + (page.url().match(/token=(\d+)/) || [])[1], { waitUntil: 'domcontentloaded' }).catch(() => {});
  await sleep(2500);
}
await page.screenshot({ path: `${LOG}\\mp-3-versions.png` });
status('versions-page', { url: page.url(), texts: await dumpTexts() });

// 选为体验版（可能在行内或“...”下拉里）
let set = await clickText(['选为体验版', '设为体验版', '提交体验版']);
if (!set) {
  await clickText(['...'], { partial: true });
  await sleep(800);
  set = await clickText(['选为体验版', '设为体验版', '提交体验版']);
}
await sleep(1500);
await page.screenshot({ path: `${LOG}\\mp-4-settrial.png` });
status('set-trial-clicked', { set, texts: await dumpTexts() });
// 确认弹窗
await clickText(['确定', '确认', '知道了']);
await sleep(2500);
await page.screenshot({ path: `${LOG}\\mp-5-after-confirm.png` });

// 体验二维码
let qr = await clickText(['体验版二维码', '体验二维码', '二维码']);
await sleep(2000);
await page.screenshot({ path: `${LOG}\\mp-6-trial-qr.png` });
status('trial-qr', { qr, texts: await dumpTexts() });
status('done', { note: '浏览器保持打开，可直接扫屏幕上的体验二维码' });
// 不关浏览器：用户可直接扫窗口里的二维码
await sleep(600000);
await browser.close();