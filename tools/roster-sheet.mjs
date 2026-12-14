// 用图鉴里的实际模型渲染小样，逐区比对剪影和俯视角下的脸部细节。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage();
  await page.setViewport({width:1256,height:1800,deviceScaleFactor:1});
  await page.goto(pathToFileURL('dist/atlas/papertrails.html').href);
  const total=await page.evaluate(async()=>{
    const root=document.createElement('main');
    document.body.replaceChildren(root);
    document.querySelectorAll('style').forEach(s=>s.remove());
    document.body.style.cssText='margin:0;background:#f7efd9;color:#273837;font-family:Microsoft YaHei,sans-serif';
    root.style.cssText='display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:20px';
    const title=document.createElement('div');
    title.style.cssText='grid-column:span 8;display:flex;justify-content:space-between;align-items:center;padding:6px 16px 14px';
    title.innerHTML='<b style="font-size:26px">拾灯记　·　十折纸兽谱</b><span>跃击　 /　 飞行　 /　 远射　 /　 侧袭　　　领地守卫 × 3　　　区域墨主</span>';
    root.append(title);
    const seen=new Set();
    async function tile(id){
      const data=items.find(r=>r.img===id);
      if(!data||!pics[id]||seen.has(pics[id]))throw Error('缺图或重复模型 '+id);
      seen.add(pics[id]);
      const box=document.createElement('div'),im=new Image();
      box.style.cssText='background:'+(id.startsWith('boss')?'#233f3f;color:#ffda8c':id.startsWith('guard')?'#ebdfc3':'#fffaf0')+';border-radius:7px;text-align:center;font-size:15px;padding:5px 0 9px';
      im.src=pics[id];await im.decode();
      im.style.cssText='width:143px;height:115px;display:block;margin:0 auto 2px;object-fit:contain';
      box.append(im,data.name);root.append(box);
    }
    for(let a=0;a<10;a++){
      for(let k=0;k<4;k++)await tile('mob'+a+'-'+k);
      for(let k=0;k<3;k++)await tile('guard'+a+'-'+k);
      await tile('boss'+a);
    }
    for(let k=0;k<3;k++)await tile('envoy'+k);
    const foot=document.createElement('div');foot.style.cssText='grid-column:span 5;align-self:center;text-align:center;color:#94663e;font-size:16px;line-height:2';
    foot.innerHTML='驿路信使　·　独立于领地守卫<br>草甸　松林　沙丘　雪原　花林　暮草坡　碧墨潭　长明渡　镜雪岭　墨源';
    root.append(foot);
    return seen.size;
  });
  assert.equal(total,83);
  await (await page.$('main')).screenshot({path:'dist/纸兽谱.png'});
  await page.setViewport({width:1256,height:1800,deviceScaleFactor:.72});
  await (await page.$('main')).screenshot({path:'logs/roster-thumb.png'});
  console.log('ROSTER PASS',total);
}finally{await browser.close()}
