// 写入 js/build.js：模型名 + 开始时间 + 模型用时
// 用法: node tools/stamp.mjs [开始时间ISO] [模型名] [结束时间ISO]
// 不给结束时间就按「现在」算；补戳历史构建时把结束时间一起传进来。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const startIso = process.argv[2] || '2026-12-09T15:49:26+08:00';
const model = process.argv[3] || 'zwcm-deepseek-v4.1-flash-1017';
const endIso = process.argv[4];
const startedAt = new Date(startIso).getTime();
const endedAt = endIso ? new Date(endIso).getTime() : Date.now();
if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt) || endedAt <= startedAt) {
  console.error('stamp: 时间参数不对，需要 开始 < 结束');
  process.exit(1);
}
const usedMs = endedAt - startedAt;
const body = `// 构建信息（由 tools/stamp.mjs 写入，勿手改）
export const BUILD = {
  model: ${JSON.stringify(model)},
  startedAt: ${startedAt}, // 模型开始时间（Unix 毫秒）
  usedMs: ${usedMs}, // 模型用时（毫秒）
};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'build.js'), body, 'utf8');
const m = Math.floor(usedMs / 60000);
const s = Math.round((usedMs % 60000) / 1000);
console.log(`stamped model=${model} startedAt=${new Date(startedAt).toISOString()} usedMs=${usedMs} (${m} 分 ${s} 秒)`);