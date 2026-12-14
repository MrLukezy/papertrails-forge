// 打包微信小游戏：esbuild 把 platform/wx/entry.js + js/ + vendor/three 打成单文件 game.js，
// 输出到本项目 dist 目录（沿用已配置的 AppID），并写入 game.json / project.config.json。
// 用法：node tools/build-wx.mjs [--minify] [--selftest]
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, process.argv.includes('--selftest') ? 'dist/wx-test' : process.argv.includes('--diag') ? 'dist/wx-diag' : 'dist/wechat');
const minify = process.argv.includes('--minify');
const selftest = process.argv.includes('--selftest');
const diag = process.argv.includes('--diag');

fs.mkdirSync(OUT, { recursive: true });

const appid='wx9f3116fc27c0d5fe';
const ads=JSON.parse(fs.readFileSync(path.join(root,'platform/wx/ads.json'),'utf8'));
if(ads.appid!==appid)throw Error('广告配置的 AppID 与当前工程不一致');
const units={};
if(!selftest && !diag){
  for(const [slot,id] of Object.entries(ads.slots)){
    const unit=(process.env['PT_AD_'+slot.toUpperCase()] || id || process.env.PT_REWARDED_AD_UNIT || ads.default || '').trim();
    if(!unit)continue;
    if(!/^adunit-[a-z0-9]{8,64}$/i.test(unit))throw Error('微信激励视频广告位格式错误 · '+slot);
    units[slot]=unit;
  }
  console.log('[build-wx] 激励视频入口',Object.keys(units).join(' / ') || '已隐藏，未提供广告位 ID');
}
const buildId = String(Date.now());
if (selftest) fs.writeFileSync(path.join(root,'dist','wx-test.id'), buildId);
await esbuild.build({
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
    __BUILD_ID__: JSON.stringify(buildId),
    __PT_AD_UNITS__: JSON.stringify(units),
    __PT_SELFTEST__: selftest ? 'true' : 'false',
  },
});

await esbuild.build({
  entryPoints:[path.join(root,'platform/wx/open-data/index.js')],
  bundle:true,format:'iife',target:'es2018',platform:'browser',minify,
  outfile:path.join(OUT,'open-data','index.js'),
  define:{__PT_SELFTEST__:selftest?'true':'false'},
});

fs.writeFileSync(path.join(OUT, 'game.json'), JSON.stringify({
  openDataContext: 'open-data',
  deviceOrientation: 'portrait',
  // 真机"进度满后卡死、代码不执行"嫌疑：iOS 高性能模式初始化对 three.js 未背书，先关闭对照
  iOSHighPerformance: false,
  'iOSHighPerformance+': false,
  showStatusBar: false,
}, null, 2) + '\n');

fs.writeFileSync(path.join(OUT, 'project.config.json'), JSON.stringify({
  projectname: selftest ? '拾灯记自检' : '纸片人大冒险',
  compileType: 'game',
  appid,
  setting: { es6: false, minified: false, urlCheck: false },
  // src/ 仅供查看拆分结构：排除出代码包，避免上传校验把 ESM 源码当小游戏代码
  packOptions: { ignore: [{ type: 'folder', value: 'src' }] },
}, null, 2) + '\n');

const bytes = fs.statSync(path.join(OUT, 'game.js')).size;
console.log(`[build-wx] game.js ${(bytes / 1024 / 1024).toFixed(2)} MB → ${OUT}`);
