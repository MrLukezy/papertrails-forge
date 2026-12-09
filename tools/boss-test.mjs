// Boss 战时长与阶段验证：清完三波后，让 Boss 战自然进行（无敌，仅用真实按键攻击）
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8806/';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(path.resolve('logs'), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  defaultViewport: { width: 1280, height: 720 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction('window.__ready || window.__bootError', { timeout: 45000 });
await page.keyboard.press('Enter');
await page.evaluate(() => window.__pt.god(true));

const st = () => page.evaluate(() => window.__pt.state());
const phases = [];
const states = {};
let bossStart = null;
let bossEnd = null;
let maxInk = 0;
let attacks = 0;
const t0 = Date.now();
while (Date.now() - t0 < 400000) {
  const s = await st();
  if (s.state !== 'play') break;
  if (s.mode !== 'boss') {
    await page.evaluate(() => window.__pt.killAll());
    await sleep(120);
    continue;
  }
  if (bossStart === null) bossStart = s.time;
  if (s.boss) {
    if (!phases.includes(s.boss.phase)) phases.push(s.boss.phase);
    states[s.boss.state] = (states[s.boss.state] || 0) + 1;
  }
  maxInk = Math.max(maxInk, s.inks);
  const b = s.enemies.find((e) => e.kind === 'boss');
  if (b) {
    const dx = b.x - s.x;
    const dz = b.z - s.z;
    for (const k of ['w', 'a', 's', 'd']) await page.keyboard.up(k);
    if (Math.hypot(dx, dz) > 2.6) {
      if (Math.abs(dx) > 0.5) await page.keyboard.down(dx > 0 ? 'd' : 'a');
      if (Math.abs(dz) > 0.5) await page.keyboard.down(dz > 0 ? 's' : 'w');
    }
    if (Math.hypot(dx, dz) < 4.2) {
      await page.keyboard.press('Space');
      attacks++;
    }
  }
  if (s.boss && s.boss.hp <= 0) {
    bossEnd = s.time;
    break;
  }
  await sleep(100);
}
for (const k of ['w', 'a', 's', 'd']) await page.keyboard.up(k);
const s = await st();
const out = {
  bossFightSeconds: bossStart !== null && bossEnd !== null ? +(bossEnd - bossStart).toFixed(1) : null,
  phases,
  bossStatesSeen: states,
  maxInkBullets: maxInk,
  realAttacks: attacks,
  bossHp: s.boss,
  log: s.log.filter((l) => l.ev !== 'kill' || l.kind === 'boss'),
  errors,
};
fs.writeFileSync(path.resolve('logs/boss.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1));
await browser.close();
process.exit(errors.length || !phases.length ? 4 : 0);