// 全流程验收：真实键盘输入 + 自动瞄准清怪，验证 1→2→3→Boss→胜利→下一周目→失败→重试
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

const st = () => page.evaluate(() => window.__pt.state());
const shot = (n) => page.screenshot({ path: path.join(OUT, n) });
const result = { steps: [] };

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction('window.__ready || window.__bootError', { timeout: 45000 });
const bootError = await page.evaluate(() => window.__bootError || null);
result.bootError = bootError;
result.footer = await page.evaluate(() => document.getElementById('build')?.textContent || '');
result.footerRect = await page.evaluate(() => {
  const r = document.getElementById('build').getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: window.innerHeight };
});
result.titleCard = await page.evaluate(() => document.getElementById('title').classList.contains('on'));
await shot('v01-title.png');

// 开始
await page.keyboard.press('Enter');
await sleep(800);
let s = await st();
result.steps.push({ step: 'start', state: s.state, mode: s.mode });

// 无限地图：持续奔跑 30 秒（分 6 段，每段截图 + 统计）
const walk = [];
for (let i = 0; i < 6; i++) {
  const dir = ['d', 'w', 'd', 's', 'a', 'w'][i];
  await page.keyboard.down(dir);
  await page.keyboard.down('Shift');
  await sleep(5000);
  await page.keyboard.up(dir);
  await page.keyboard.up('Shift');
  s = await st();
  walk.push({ x: s.x, z: s.z, tiles: s.tiles, explored: s.explored, fps: s.fps });
  if (i === 2) await shot('v02-walk.png');
}
result.walk = walk;

// 无敌 + 自动清怪（真实按键攻击，清理到 Boss）
await page.evaluate(() => window.__pt.god(true));
const waveSeq = [];
let lastWave = -1;
const t0 = Date.now();
let bossShot = false;
const phaseShots = {};
while (Date.now() - t0 < 240000) {
  s = await st();
  if (s.state !== 'play') break;
  const key = s.mode === 'boss' ? 'boss' : s.mode === 'wave' ? s.wave : 0;
  if (key !== lastWave) {
    waveSeq.push(key);
    lastWave = key;
  }
  if (s.boss && !bossShot && s.boss.state !== 'chase') {
    bossShot = true;
    await shot('v03-boss.png');
  }
  if (s.boss && s.boss.phase && !phaseShots[s.boss.phase] && s.boss.state !== 'chase') {
    phaseShots[s.boss.phase] = true;
    await shot(`v04-boss-phase${s.boss.phase}.png`);
  }
  // 走位：朝最近的敌人走；攻击
  const target = s.enemies.filter((e) => e.kind !== 'boss').sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0] || s.enemies[0];
  if (target) {
    const dx = target.x - s.x;
    const dz = target.z - s.z;
    for (const k of ['w', 'a', 's', 'd']) await page.keyboard.up(k);
    if (Math.abs(dx) > 0.6) await page.keyboard.down(dx > 0 ? 'd' : 'a');
    if (Math.abs(dz) > 0.6) await page.keyboard.down(dz > 0 ? 's' : 'w');
    if (s.mode === 'wave' || (s.mode === 'boss' && Math.hypot(dx, dz) < 6)) await page.keyboard.press('Space');
  }
  if (s.mode === 'boss' && s.boss) {
    // Boss 血厚：用少量调试伤害推进，保证在限时内走完三阶段（真实按键仍在进行）
    await page.evaluate(() => window.__pt.hurtBoss(1));
  }
  await sleep(140);
}
for (const k of ['w', 'a', 's', 'd', 'Shift']) await page.keyboard.up(k);
result.waveSeq = waveSeq;
s = await st();
result.afterFight = { state: s.state, mode: s.mode, wave: s.wave, kills: s.kills, boss: s.boss, log: s.log };
await sleep(1800);
await shot('v05-win.png');
result.winCard = await page.evaluate(() => document.getElementById('win').classList.contains('on'));
result.winInfo = await page.evaluate(() => document.getElementById('win-info')?.textContent || '');

// 下一周目
await page.keyboard.press('Enter');
await sleep(600);
s = await st();
result.nextLoop = { state: s.state, loop: s.loop, wave: s.wave, hp: s.hp };

// 失败流程
await page.evaluate(() => {
  window.__pt.god(false);
  window.__pt.hurtPlayer(99);
});
await sleep(1200);
s = await st();
result.death = { state: s.state, hp: s.hp, card: await page.evaluate(() => document.getElementById('death').classList.contains('on')) };
await shot('v06-death.png');
await page.keyboard.press('Enter');
await sleep(600);
s = await st();
result.restart = { state: s.state, hp: s.hp, wave: s.wave, loop: s.loop };

// 竞态回归：Boss 死亡有 1.5s 的胜利延迟，在这期间死亡并重开，旧局的胜利不能盖到新局上
await page.evaluate(() => {
  const g = window.__pt.game;
  g.clearLater();
  g.wave = 3;
  g.mode = 'explore';
  g.waveGap = 0;
  window.__pt.god(true);
});
await page.waitForFunction('window.__pt.state().boss', { timeout: 30000 }).catch(() => {});
await page.evaluate(() => window.__pt.hurtBoss(999));
await sleep(200);
await page.evaluate(() => { window.__pt.god(false); window.__pt.hurtPlayer(99); });
await sleep(120);
const raceDied = await page.evaluate(() => window.__pt.state().state);
await page.evaluate(() => window.__pt.game.restart());
await sleep(2000);
result.race = await page.evaluate(() => ({
  diedAs: window.__pt.state().state,
  state: window.__pt.state().state,
  winCard: document.getElementById('win').classList.contains('on'),
  deathCard: document.getElementById('death').classList.contains('on'),
}));
result.race.diedAs = raceDied;

// 720p
await page.setViewport({ width: 1280, height: 720 });
await sleep(700);
await shot('v07-720p.png');
result.consoleErrors = errors;
result.failedRequests = failed;
fs.writeFileSync(path.resolve('logs/verify.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();

const wavePath = waveSeq.filter((x) => x !== 0).join('>');
const ok = !bootError && errors.length === 0 && failed.length === 0 && result.winCard &&
  wavePath === '1>2>3>boss' && result.nextLoop.loop === 2 && result.death.state === 'dead' &&
  result.restart.state === 'play' && result.footer.includes('模型用时') &&
  result.race.state === 'play' && !result.race.winCard && !result.race.deathCard;
console.log(ok ? '\nVERIFY: PASS' : '\nVERIFY: FAIL');
process.exit(ok ? 0 : 3);