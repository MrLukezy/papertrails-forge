// 在线发行包只含静态入口、用到的纸偶图、独立服务及 11 份关卡配置。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import esbuild from 'esbuild';
import {pageSettings,installSettings} from '../js/lantern-config.js';

const root=fileURLToPath(new URL('../', import.meta.url));
const out=path.join(root,'dist','paperdesign'),web=path.join(out,'public');
const options={absWorkingDir:root,bundle:true,minify:true,format:'iife',platform:'browser',
  target:'es2020',alias:{three:path.join(root,'vendor/three.module.js')}};
for(const dir of ['public/assets/lantern','levels','server'])fs.mkdirSync(path.join(out,dir),{recursive:true});
for(let page=0;page<=10;page++){
  const json=JSON.stringify(pageSettings(page));
  installSettings(page,JSON.parse(json));
  fs.writeFileSync(path.join(out,'levels',page+'.json'),json+'\n');
}
await esbuild.build({absWorkingDir:root,entryPoints:['server/paperdesign.mjs'],bundle:true,
  platform:'node',target:'node22',format:'esm',outfile:path.join(out,'server/paperdesign.mjs')});
const game=path.join(web,'game.js');
await esbuild.build({...options,entryPoints:['js/web-entry.js'],outfile:game});
const {outputFiles}=await esbuild.build({...options,entryPoints:['js/paperdesign-boot.js'],write:false,
  define:{GAME_BYTES:String(fs.statSync(game).size)}});
const script=outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
let count=0;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'')
  .replace(/src="(assets\/lantern\/[a-z-]+\.webp)"/g,(_,file)=>{
    const src=path.join(root,file);
    fs.copyFileSync(src,path.join(web,file));count++;
    return 'data-file="'+file+'" data-bytes="'+fs.statSync(src).size+'"';
  })
  .replace('<script type="module" src="./js/web-entry.js"></script>',()=>'<script>'+script+'</script>');
if(!html.includes(script)||!count)throw Error('未找到在线入口或图集');
fs.writeFileSync(path.join(web,'index.html'),html);
console.log(out,' · 11 份关卡配置 · '+count+' 张图集 · 游戏与编辑器 · 配置服务');
