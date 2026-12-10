// 一键验收：肉鸽流程 + 五折通关 + 手机竖屏 + 新系统（金币/装备/药水/商人/解谜/昼夜）
import { spawnSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://127.0.0.1:8806/?test=1';
const suites = [
  ['肉鸽流程', 'tools/rogue-test.mjs'],
  ['五折通关', 'tools/zones-test.mjs'],
  ['手机竖屏', 'tools/mobile-test.mjs'],
  ['新系统', 'tools/systems-test.mjs'],
];

let failed = 0;
for (const [name, file] of suites) {
  console.log(`\n=== ${name} · ${file} ===`);
  const r = spawnSync(process.execPath, [file, BASE], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}

console.log(`\n${failed ? `整体验收：FAIL（${failed}/${suites.length} 组未通过）` : `整体验收：PASS（${suites.length}/${suites.length} 组通过）`}`);
process.exit(failed ? 1 : 0);
