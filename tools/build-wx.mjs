// 打包微信小游戏：esbuild 把 platform/wx/entry.js + js/ + vendor/three 打成单文件 game.js，
// 输出到 jihai-dazuozhan 项目目录（复用其 AppID），并写入 game.json / project.config.json。
// 用法：node tools/build-wx.mjs [--minify] [--selftest]
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = 'D:\\lukezy\\deepseek_harness\\chat\\recon\\deploy\\jihai-dazuozhan';
const minify = process.argv.includes('--minify');
const selftest = process.argv.includes('--selftest');
const diag = process.argv.includes('--diag');

fs.mkdirSync(OUT, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(root, diag ? 'platform/wx/diag.js' : 'platform/wx/entry.js')],
  bundle: true,
  format: 'iife',
  target: 'es2018',
  platform: 'browser',
  outfile: path.join(OUT, 'game.js'),
  alias: { three: path.join(root, 'vendor/three.module.js') },
  minify,
  sourcemap: false,
  logLevel: 'info',
  metafile: true,
  define: {
    __BUILD_ID__: JSON.stringify(String(Date.now())),
    __PT_SELFTEST__: selftest ? 'true' : 'false',
  },
});

fs.writeFileSync(path.join(OUT, 'game.json'), JSON.stringify({
  deviceOrientation: 'portrait',
  // 真机"进度满后卡死、代码不执行"嫌疑：iOS 高性能模式初始化对 three.js 未背书，先关闭对照
  iOSHighPerformance: false,
  'iOSHighPerformance+': false,
  showStatusBar: false,
}, null, 2) + '\n');

fs.writeFileSync(path.join(OUT, 'project.config.json'), JSON.stringify({
  projectname: '纸片人大冒险',
  compileType: 'game',
  appid: 'wx9f3116fc27c0d5fe',
  setting: { es6: false, minified: false, urlCheck: false },
  // src/ 仅供查看拆分结构：排除出代码包，避免上传校验把 ESM 源码当小游戏代码
  packOptions: { ignore: [{ type: 'folder', value: 'src' }] },
}, null, 2) + '\n');

const bytes = fs.statSync(path.join(OUT, 'game.js')).size;
console.log(`[build-wx] game.js ${(bytes / 1024 / 1024).toFixed(2)} MB → ${OUT}`);

// 源码树随包附带（src/ 仅供在开发者工具资源管理器中查看拆分结构，不参与运行）
for (const [srcDir, dstDir] of [['js', 'src/js'], ['platform/wx', 'src/wx']]) {
  const dst = path.join(OUT, dstDir);
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(path.join(root, srcDir))) {
    if (f.endsWith('.js')) fs.copyFileSync(path.join(root, srcDir, f), path.join(dst, f));
  }
}
console.log('[build-wx] src/ 源码树已附带（查看用，不参与运行）');