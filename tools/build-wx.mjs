// 打包微信小游戏：esbuild 把 platform/wx/entry.js + js/ + vendor/three 打成单文件 game.js，
// 输出到本项目 dist 目录（沿用已配置的 AppID），并写入 game.json / project.config.json。
// 用法：node tools/build-wx.mjs [--minify] [--selftest | --bundled-preview]
import esbuild from 'esbuild';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, process.argv.includes('--selftest') ? 'dist/wx-test' : process.argv.includes('--diag') ? 'dist/wx-diag' : 'dist/wechat');
const minify = process.argv.includes('--minify');
const selftest = process.argv.includes('--selftest');
const diag = process.argv.includes('--diag');
const bundledPreview = process.argv.includes('--bundled-preview');
if(bundledPreview&&(selftest||diag))throw Error('随包预览不能启用自检或诊断');
if(bundledPreview)console.log('[build-wx] 随包正篇 · 供微信扫码试玩，正式上传前请重新运行 npm run build:wx');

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
// 从网页入口提取实际引用的图集。微信单独压缩，不改动源图，也不打进内置自检。
const pictures = {};
if(!selftest && !diag){
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const dir=path.join(OUT,'lantern');
  fs.mkdirSync(dir,{recursive:true});
  for(const [,id,file] of html.matchAll(/<img id="([^"]+)" src="(assets\/lantern\/[^"]+\.webp)"/g)){
    // 开发者工具上传时会过滤 .webp。纸偶保留透明底，过场插图使用 JPEG。
    const page=/^(vigil|morning|farewell)$/.test(id);
    pictures[id]='lantern/'+id+(page?'.jpg':'.png');
    const width=id.endsWith('-reel')?672:id==='valley-art'?810:page?640:484;
    const scale='scale='+width+':-2:flags=lanczos';
    const format=page?['-vf',scale,'-q:v','5']:['-filter_complex',
      scale+',format=rgba,split[a][b];[a]palettegen=reserve_transparent=1:stats_mode=single[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:alpha_threshold=96',
      '-compression_level','9'];
    execFileSync('ffmpeg',['-v','error','-y','-i',path.join(root,file),...format,
      '-frames:v','1',path.join(OUT,pictures[id])],{windowsHide:true});
  }
  if(!pictures.vigil||!pictures['ashi-reel'])throw Error('缺少引灯画册');
  console.log('[build-wx] 引灯画册',Object.keys(pictures).length,'张',Object.values(pictures).reduce((n,k)=>n+fs.statSync(path.join(OUT,k)).size,0),'bytes');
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
    __PT_STORY_ASSETS__: JSON.stringify(pictures),
    __BUILD_ID__: JSON.stringify(buildId),
    __PT_AD_UNITS__: JSON.stringify(units),
    __PT_BUNDLED_PREVIEW__: JSON.stringify(bundledPreview),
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
  projectname: selftest ? '拾灯记自检' : bundledPreview ? '拾灯记随包预览' : '纸片人大冒险',
  compileType: 'game',
  appid,
  setting: { es6: false, minified: false, urlCheck: false },
  // src/ 仅供查看拆分结构：排除出代码包，避免上传校验把 ESM 源码当小游戏代码
  packOptions: {
    ignore: [{ type: 'folder', value: 'src' }, {type:'suffix',value:'.webp'}],
    include: Object.values(pictures).map(value=>({type:'file',value}))
  },
}, null, 2) + '\n');

const bytes = fs.statSync(path.join(OUT, 'game.js')).size;
console.log(`[build-wx] game.js ${(bytes / 1024 / 1024).toFixed(2)} MB → ${OUT}`);
