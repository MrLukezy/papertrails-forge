// 弹幕密度验证：玩家站在远处不动（无敌），统计 Boss 环形 / 旋转弹幕同屏数量
import { chromium } from 'playwright-core';
import path from 'node:path';

const BASE = process.argv[2] || 'http://127.0.0.1:8806/';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready || window.__bootError, null, { timeout: 30000 });
await page.keyboard.press('Enter');
await page.evaluate(() => window.__pt.god(true));

const st = () => page.evaluate(() => window.__pt.state());
const seen = [];
const maxInk = {};
let lastState = '';
const t0 = Date.now();
while (Date.now() - t0 < 120000) {
  const s = await st();
  if (s.state !== 'play') break;
  if (s.mode !== 'boss') {
    await page.evaluate(() => window.__pt.killAll());
    await page.waitForTimeout(120);
    continue;
  }
  const b = s.enemies.find((e) => e.kind === 'boss');
  if (b) {
    // 把 Boss 压到指定阶段（不击杀），以便观察二 / 三阶段才有的旋转弹幕
    const wantPhase = Number(process.argv[3] || 2);
    const ratio = b.hp / b.maxHp;
    if (wantPhase === 2 && ratio > 0.6) await page.evaluate(() => window.__pt.hurtBoss(1));
    if (wantPhase === 3 && ratio > 0.3) await page.evaluate(() => window.__pt.hurtBoss(1));
    // 每 0.5 秒把玩家挪到 Boss 8 格外，避免贴身吃掉子弹
    if (Math.hypot(b.x - s.x, b.z - s.z) < 7) {
      await page.evaluate(([x, z]) => window.__pt.teleport(x + 8, z), [b.x, b.z]);
    }
    if (b.state !== lastState) {
      lastState = b.state;
      if (['swell', 'spiral'].includes(b.state)) seen.push({ t: +s.time.toFixed(1), state: b.state, phase: b.phase });
    }
    if (['swell', 'spiral', 'tired'].includes(b.state)) {
      maxInk[b.state] = Math.max(maxInk[b.state] || 0, s.inks);
    }
  }
  await page.waitForTimeout(60);
}
console.log(JSON.stringify({ maxInkByState: maxInk, patternEvents: seen.slice(0, 14), errors }, null, 1));
await browser.close();
