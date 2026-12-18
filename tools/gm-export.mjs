// 导出同一个世界的整套设计图。沿用正式 GM 按钮，避免另写一套地图绘制流程。
import puppeteer from 'puppeteer-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';

const seed=Number(process.argv[2]??14567);
if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('地图种子须为 0 至 4294967295 的整数');
const output=resolve('dist','gm-routes',String(seed));
mkdirSync(output,{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.setViewport({width:1366,height:900});
  await page.goto(pathToFileURL('dist/gm.html')+'?seed='+seed);
  await page.waitForSelector('#gm-chart',{visible:true});
  const capture=async name=>{
    const url=await page.$eval('#gm-chart',canvas=>canvas.toDataURL());
    const bytes=Buffer.from(url.split(',')[1],'base64');
    if(bytes.readUInt32BE(16)!==1200||bytes.readUInt32BE(20)!==900)throw Error('地图尺寸不符');
    writeFileSync(join(output,name+'.png'),bytes);
    console.log(name,bytes.length);
  };
  const pages=await page.$$eval('#gm-pages [data-page]',els=>els.map(e=>e.dataset.page));
  for(const id of pages){
    await page.click('[data-page="'+id+'"]');
    const title=await page.$eval('#gm-title',e=>e.textContent);
    await capture(id.padStart(2,'0')+'-'+title);
  }
  await page.click('[data-page="1"]');
  await page.click('#gm-all');
  await capture('第一册全图');
  console.log(output);
}finally{await browser.close();}
