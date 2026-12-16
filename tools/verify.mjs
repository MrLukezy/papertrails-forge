// 一键验收：肉鸽流程 + 十折通关 + 手机竖屏 + 新系统（金币/装备/药水/商人/驿舍/昼夜）
import { spawnSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const suites = [
  ['初灯镜头、主动技能与修桥', 'tools/first-fold-test.mjs'],
  ['村庄对话、深浅水、琴石、打断与实体地图翻转', 'tools/turn-page-test.mjs'],
  ['松林岸灯、竹筏、引蛾灯、折翼与双向翻页', 'tools/forest-test.mjs'],
  ['场景物件近景半透与远景折叠', 'tools/trees-test.mjs'],
  ['怪群、纸兽网格与切区回收', 'tools/menagerie-test.mjs'],
  ['构筑成长与硬直抗性', 'tools/build-test.mjs'],
  ['建筑布局与间距', 'tools/layout-test.mjs'],
  ['肉鸽流程', 'tools/rogue-test.mjs'],
  ['十折通关', 'tools/zones-test.mjs'],
  ['手机竖屏', 'tools/mobile-test.mjs'],
  ['新系统', 'tools/systems-test.mjs'],
  ['视野与首领', 'tools/combat-test.mjs'],
  ['探索与围圈出怪', 'tools/encounter-test.mjs'],
  ['驿路与纸鹤', 'tools/expedition-test.mjs'],
  ['生态与站桩', 'tools/wildlife-test.mjs'],
  ['挂机临界经验与跨折投信', 'tools/road-test.mjs'],
  ['旧站与领地折返', 'tools/region-test.mjs'],
  ['激励视频模拟', 'tools/reward-test.mjs'],
];

let failed = 0;
for (const [name, file] of suites) {
  console.log(`\n=== ${name} · ${file} ===`);
  const r = spawnSync(process.execPath, [file, BASE], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}

console.log(`\n${failed ? `整体验收：FAIL（${failed}/${suites.length} 组未通过）` : `整体验收：PASS（${suites.length}/${suites.length} 组通过）`}`);
process.exit(failed ? 1 : 0);
