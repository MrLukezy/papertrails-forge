// node tools/build-web.mjs && node tools/gm-chart-test.mjs
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.setViewport({width:1366,height:820});
  await page.goto(pathToFileURL('dist/gm.html')+'?test=1&seed=230');
  await page.waitForFunction(()=>window.__ready);
  const charts=await page.evaluate(()=>{
    const gm=window.__pt.game().gm,charts=[];
    for(const seed of [0,1,23,87,94,230,292,800,178452]){
      gm.setSeed(seed);
      for(let n=0;n<=10;n++)for(const all of n?[false,true]:[false]){
        gm.all=all;gm.selectPage(n);
        charts.push({seed,n,all,count:gm.scene.points.length,hits:gm.hits});
      }
    }
    return charts;
  });
  for(const {seed,n,all,count,hits} of charts){
    const key=[seed,n,all?'全册':'局部'].join(' / ');
    assert.equal(hits.length,count,key);
    for(const [i,p] of hits.entries()){
      const {x,y,w,h}=p.box;
      assert.equal(p.index,i,key);
      assert.ok(p.x>0&&p.x<1200&&p.y>0&&p.y<814&&x>=0&&x+w<=1200&&y>=0&&y+h<=814,key);
      for(const q of hits){
        assert.ok(q.x<x-14||q.x>x+w+14||q.y<y-14||q.y>y+h+14,key+' 文字遮挡编号');
        if(p===q)continue;
        assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>45,key+' 编号重叠');
        const a=q.box;
        assert.ok(a.x+a.w<=x||a.x>=x+w||a.y+a.h<=y||a.y>=y+h,key+' 文字重叠');
      }
    }
  }
  // 第八页的两个任务可落在同一地点，点击图面文字应分别选中。
  const positions=await page.evaluate(()=>{
    const gm=window.__pt.game().gm;
    gm.setSeed(230);gm.selectPage(8);
    const r=gm.canvas.getBoundingClientRect();
    return gm.hits.slice(1,3).map(({box:b})=>[r.left+(b.x+b.w/2)*r.width/1200,r.top+(b.y+b.h/2)*r.height/900]);
  });
  for(const [i,pos] of positions.entries()){
    await page.mouse.click(...pos);
    assert.equal(await page.evaluate(()=>window.__pt.game().gm.index),i+1);
  }
  console.log('GM 路线图通过，检查了 '+charts.length+' 张图的编号、标签和同地任务选择');
}finally{await browser.close();}
