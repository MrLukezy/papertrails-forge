import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const remote=process.argv[2],browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
const page=await browser.newPage(),issues=[];
page.on('pageerror',e=>issues.push(e.message));
for(const width of [1200,320]){
  await page.setViewport({width,height:width<400?650:820,isMobile:width<400,hasTouch:true});
  const res=await page.goto(remote?remote+'papertrails.html':pathToFileURL('dist/atlas/papertrails.html').href);
  assert.ok(res.ok());
  await page.waitForSelector('.card',{timeout:3500});
  const inventory=await page.evaluate(async()=>{
    const images=Object.values(pics);
    await Promise.all(images.map(async url=>{const im=new Image();im.src=url;await im.decode();if(!im.naturalHeight)throw Error('空白图片')}));
    for(const r of items){show(r);document.querySelector('dialog').close()}
    const builds=items.filter(r=>r.cat==='构筑');
    if(builds.filter(r=>r.params.标识).length!==32 || builds.filter(r=>r.img?.startsWith('style')).length!==6)throw Error('构筑图鉴缺失');
    const roster=items.filter(r=>['墨怪与异兽','领地首领','区域首领'].includes(r.cat));
    if(roster.length!==83||new Set(roster.map(r=>pics[r.img])).size!==83)throw Error('纸兽谱缺图');
    return [items.length,images.length,document.documentElement.scrollWidth<=innerWidth];
  });
  console.log(width,inventory);
  // 下线解谜后共 251 条、190 幅图（去掉 12 条机关、10 条奇观、1 条回声廊和对应的 23 幅图）。
  assert.ok(inventory[0]>=250&&inventory[1]>=188&&inventory[2]);
  await page.screenshot({path:'logs/atlas-'+width+'.png'});
  await page.type('#q','叩山');
  await page.click('.shot img[alt="震山"]');
  assert.match(await page.$eval('dialog',d=>d.textContent),/震波每三轮/);
  await page.click('#close');
  await page.$eval('#q',el=>{el.value='';el.dispatchEvent(new Event('input'))});
  await page.select('#region','2');await page.click('nav button:nth-child(3)');
  const desert=await page.$$eval('.card b',cards=>cards.map(x=>x.textContent));
  assert.ok(desert.includes('琥珀钳蝎')&&!desert.includes('雪兔'));
  await page.screenshot({path:'logs/atlas-desert-'+width+'.png'});
  await page.select('#region','');await page.type('#q','镜雪冰锥');await page.click('.card');
  assert.match(await page.$eval('dialog',d=>d.textContent),/雪巫/);
  await page.click('#close');assert.equal(await page.$eval('dialog',d=>d.open),false);
}
if(remote){
  const res=await page.goto(remote+'papertrails-play.html');assert.ok(res.ok());
  await page.waitForFunction(()=>window.__ready,{timeout:10000});
  await page.tap('#shelf');await page.tap('#page-0');
  await page.waitForSelector('#start-btn',{visible:true,timeout:5000});
  await page.tap('#start-btn');await page.waitForSelector('#light-btn',{visible:true});
  await page.tap('#light-btn');await page.waitForFunction(()=>document.querySelector('#light-btn').classList.contains('cool'),{timeout:3500});
  await page.screenshot({path:'logs/atlas-play.png'});
}
assert.deepEqual(issues,[]);console.log('ATLAS PASS');
}finally{await browser.close()}
