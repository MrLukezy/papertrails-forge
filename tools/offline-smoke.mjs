// 将单文件载入空白页，断开网络，确认无调试开关也能用触屏开始及释放燃灯。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync('dist/papertrails.html','utf8');
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true,
});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setOfflineMode(true);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.setContent(html);
  await page.waitForFunction(()=>window.__ready===true,{timeout:10000});
  assert.equal(await page.evaluate(()=>typeof window.__pt),'undefined');
  const art=await page.evaluate(()=>[...document.querySelectorAll('#illuminations img')]
    .filter(el=>!el.src.startsWith('data:image/webp;')||!el.naturalWidth).map(el=>el.id));
  assert.deepEqual(art,[],'离线包缺少剪纸素材');
  await page.touchscreen.tap(195,320);
  await page.waitForSelector('#start-btn',{visible:true,timeout:5000});
  await page.tap('#start-btn');
  await page.waitForSelector('#lantern-talk button',{visible:true,timeout:5000});
  for(let i=0;i<14&&await page.$eval('#lantern-talk',o=>!o.hidden);i++)await page.tap('#lantern-talk button');
  await page.waitForFunction(()=>document.querySelector('#light-btn').getBoundingClientRect().width>40,{timeout:5000});
  await page.tap('#light-btn');
  await page.waitForFunction(()=>document.querySelector('#light-btn').classList.contains('cool'),{timeout:3000});
  assert.deepEqual(errors,[]);
  console.log('OFFLINE: PASS');
} finally {await browser.close();}
