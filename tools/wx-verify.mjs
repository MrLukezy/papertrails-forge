// 微信小游戏运行时验收：从模拟器 storage 落盘文件解码自检快照 + 读取状态标记。
// 不连接 automator（其连接会冻住小游戏 JS 线程），纯读盘，安全。
// 用法：node tools/wx-verify.mjs
// 前置：先 node tools/build-wx.mjs --selftest 构建自检包，并在开发者工具中前台运行约 30 秒。
import fs from 'node:fs';
import path from 'node:path';

const build = fs.readFileSync('dist/wx-test.id','utf8').trim();
const UD = path.join(process.env.LOCALAPPDATA, '微信开发者工具', 'User Data');
const hashes = fs.readdirSync(UD).filter((d) => /^[a-f0-9]{32}$/.test(d));
let store = null;
for (const h of hashes) {
  const dir = path.join(UD, h, 'WeappSimulator', 'WeappStorage');
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).map((f) => path.join(dir, f))
    .filter((f) => fs.statSync(f).isFile())
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  store = files.find(f => fs.readFileSync(f,'utf8').includes('selftest-done|' + build));
  if (store) break;
}
if (!store) { console.log('[wx-verify] 未读到本次自检完成标记'); process.exit(1); }

const raw = fs.readFileSync(store, 'utf8');
const get = (key) => {
  const m = raw.match(new RegExp('"' + key + '":\\{"data":"((?:[^"\\\\]|\\\\.)*)"'));
  return m ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : null;
};

console.log('[wx-verify] storage:', store);
console.log('[wx-verify] stage:', get('__ptStage'));
console.log('[wx-verify] frames:', get('__ptFrames'));
const final = get('__ptFinal');
if (!final || JSON.parse(final).build !== build) throw Error("自检包版本不符");
if (final) {
  const s = JSON.parse(final);
  console.log('[wx-verify] final state:', JSON.stringify({
    state: s.state, mode: s.mode, wave: s.wave, level: s.level, kills: s.kills,
    hp: s.hp, gold: s.gold, fps: s.fps, tiles: s.tiles,
    boss: s.boss && { name: s.boss.name, hp: s.boss.hp, maxHp: s.boss.maxHp },
    upgrades: s.upgrades, potions: s.potions, audioBuffers:s.audioBuffers, fx:s.fx,
  }));
}
const outDir = path.resolve('logs');
fs.mkdirSync(outDir, { recursive: true });
let n = 0;
for (const m of raw.matchAll(/"__ptSnapPng(\d)":\{"data":"([A-Za-z0-9+/=]+)"/g)) {
  if (get('__ptSnapBuild'+m[1]) !== build) continue;
  const file = path.join(outDir, `wx-verify-${m[1]}.png`);
  fs.writeFileSync(file, Buffer.from(m[2], 'base64'));
  console.log('[wx-verify] snap', m[1], '->', file, fs.statSync(file).size, 'bytes');
  n++;
}
if (n !== 8) throw Error('本次自检未取得八张快照');
for (const [key,label] of [['__ptIntro','初灯运镜'],['__ptActions','纸鹤和翻滚'],['__ptBridge','纸桥展开']]){
  if(get(key)!==build)throw Error('本次自检未完成'+label);
  console.log('[wx-verify] PASS',label);
}
if(get('__ptRankDraw')!==build)throw Error('本次自检未完成好友榜共享画布绘制');
console.log('[wx-verify] PASS',build);
