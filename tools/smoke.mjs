// 冒烟自检：加载 → 标题截图 → 开始 → 跑图 → 夜晚/地图/第一波截图，收集 console 与请求错误
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8806/';
const OUT = path.resolve('logs/shots');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
const failed = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
page.on('requestfailed', (r) => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });

const t0 = Date.now();
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction('window.__ready || window.__bootError', { timeout: 45000 });
const bootError = await page.evaluate(() => window.__bootError || null);
console.log('boot ms', Date.now() - t0, 'bootError', bootError);
await sleep(1500);
await page.screenshot({ path: path.join(OUT, '01-title.png') });

const footer = await page.evaluate(() => document.getElementById('build')?.textContent || '');
console.log('footer:', footer);

await page.evaluate(() => window.__pt.start());
await sleep(1200);
await page.screenshot({ path: path.join(OUT, '02-start.png') });

// 自由跑图：按住 D
await page.keyboard.down('d');
await page.keyboard.down('Shift');
await sleep(4000);
await page.keyboard.up('d');
await page.keyboard.up('Shift');
await page.screenshot({ path: path.join(OUT, '03-walk.png') });
let s = await page.evaluate(() => window.__pt.state());
console.log('after walk', JSON.stringify({ x: s.x, z: s.z, tiles: s.tiles, explored: s.explored, fps: s.fps, mode: s.mode, wave: s.wave }));

// 夜晚
await page.keyboard.press('n');
await sleep(1800);
await page.screenshot({ path: path.join(OUT, '04-night.png') });
await page.keyboard.press('n');
await sleep(600);

// 地图
await page.keyboard.press('Tab');
await sleep(500);
await page.screenshot({ path: path.join(OUT, '05-map.png') });
await page.keyboard.press('Tab');

// 第一波：等敌人出现并截图
await page.waitForFunction('window.__pt.state().enemies.length > 0', { timeout: 25000 }).catch(() => {});
await sleep(1500);
await page.screenshot({ path: path.join(OUT, '06-wave1.png') });
s = await page.evaluate(() => window.__pt.state());
console.log('wave1', JSON.stringify({ mode: s.mode, wave: s.wave, enemies: s.enemies.length, pending: s.pending }));

console.log('console errors:', errors.length);
errors.slice(0, 12).forEach((e) => console.log('  ERR', e.slice(0, 300)));
console.log('failed requests:', failed.length);
failed.slice(0, 12).forEach((e) => console.log('  REQ', e));
await browser.close();
if (errors.length || failed.length || bootError) process.exit(2);