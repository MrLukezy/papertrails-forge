// 从和小游戏相同的入口逻辑打包，单个 HTML 无需网络或模块服务器。
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist', 'papertrails.html');
const {outputFiles} = await esbuild.build({
  entryPoints: [path.join(root, 'js/web-entry.js')],
  bundle: true,
  alias: {three: path.join(root, 'vendor/three.module.js')},
  target: 'es2018',
  format: 'iife',
  platform: 'browser',
  minify: true,
  write: false,
});
const code = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/assets\/lantern\/[a-z-]+\.webp/g, file =>
    'data:image/webp;base64,' + fs.readFileSync(path.join(root, file)).toString('base64'))
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace('<script type="module" src="./js/web-entry.js"></script>', () => '<script>' + code + '</script>');
if (!html.includes(code)) throw Error('index.html 缺少游戏入口');
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, html);
console.log(out, fs.statSync(out).size, 'bytes');
const gm = path.join(root,'dist','gm.html');
fs.writeFileSync(gm,html.replace('<html lang=', '<html data-gm lang=')
  .replace(/<title>[^<]*<\/title>/,'<title>拾灯记 · GM 工具</title>'));
console.log(gm,fs.statSync(gm).size,'bytes');
