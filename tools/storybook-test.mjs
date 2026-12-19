// 覆盖书页手势、选关和分折快照。用实际结算路径取得存档，不预制角色数值。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
  args:['--enable-unsafe-swiftshader']
});
const url=new URL(process.argv[2]||'http://127.0.0.1:8806/?test=1');
url.searchParams.set('test','1');url.searchParams.delete('classic');url.searchParams.delete('chapter');
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const size=(width,height)=>page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const ready=()=>page.waitForFunction(()=>window.__ready===true,{timeout:15000});
  const waitPage=i=>page.waitForFunction(n=>{
    const m=document.getElementById('title').model;
    return !m.shelf&&m.index===n&&m.near&&m.destination===null;
  },{timeout:9500},i);
  const tap=id=>page.tap('#'+id);
  const start=()=>page.waitForFunction(()=>window.__pt.state().state==='play',{timeout:3000});
  const get=()=>page.evaluate(()=>localStorage.getItem('papertrails.page.v2'));
  await size(390,844);
  await page.goto(url.href);await ready();
  // 固定步长检查左右两面确实沿同一条书缝翻动，并在反向或松手后落回正确一侧。
  await page.evaluate(()=>{
    const g=window.__pt.game(),renderer=g.renderer,draw=renderer.render.bind(renderer);
    cancelAnimationFrame(g.raf);
    window.stepBook=(frames,first)=>{
      let scene;
      renderer.render=()=>{};
      for(let j=1;j<frames;j++)g.book.tick(1/60,true);
      renderer.render=(s,c)=>{if(c.isPerspectiveCamera)scene=s;draw(s,c);};
      g.book.tick(1/60,true);
      renderer.render=draw;
      const left=scene.getObjectByName('book-leaf-'+first),right=scene.getObjectByName('book-leaf-'+(first+1));
      const a=left.geometry.attributes.position,b=right.geometry.attributes.position;
      const {widthSegments:n,heightSegments:m,width}=right.geometry.parameters;
      let rise=0,gap=0,stretch=0;
      for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
        const u=j*(n+1)+k,v=j*(n+1)+n-k;
        rise=Math.max(rise,b.getY(u));
        gap=Math.max(gap,Math.abs(a.getX(v)-b.getX(u)-width),Math.abs(a.getY(v)-b.getY(u)));
        if(k)stretch=Math.max(stretch,Math.abs(Math.hypot(b.getX(u)-b.getX(u-1),b.getY(u)-b.getY(u-1))-width/n));
      }
      const cast=['boy','fox','arch'].map(key=>{
        const o=scene.getObjectByName('book-'+key);
        return o?.visible?o.material.map.image.id:null;
      });
      return {index:g.book.index,faces:[left.visible,right.visible],rise,gap,stretch,cast};
    };
  });
  const step=(n,first=0)=>page.evaluate((n,f)=>window.stepBook(n,f),n,first);
  const opened=await step(77);
  assert.equal(opened.index,0);
  assert.deepEqual(opened.cast,['home-cast','home-cast',null]);
  await page.keyboard.down('d');
  const lifted=await step(36);
  assert.equal(lifted.cast[0],'ashi-reel');
  assert.deepEqual(lifted.faces,[true,true]);
  assert.ok(lifted.rise>4&&lifted.stretch<1e-5&&lifted.gap<1e-5,JSON.stringify(lifted));
  await page.keyboard.up('d');await page.keyboard.down('a');
  assert.ok((await step(9)).rise<lifted.rise);
  await page.keyboard.up('a');
  const back=await step(22);
  assert.deepEqual(back.faces,[false,true]);assert.ok(back.rise<.001);
  await page.keyboard.down('d');await step(19);await page.keyboard.up('d');
  const settled=await step(24);
  assert.equal(settled.index,1);assert.deepEqual(settled.faces,[true,false]);
  // 从第二折实走回首折、向左掀起序章，沿同一道缝落回雪山。
  await page.keyboard.down('a');
  const snowTurn=await step(83,-1);
  assert.deepEqual(snowTurn.faces,[true,true]);
  assert.ok(snowTurn.rise>4&&snowTurn.stretch<1e-5&&snowTurn.gap<1e-5,JSON.stringify(snowTurn));
  await step(55,-1);await page.keyboard.up('a');
  const snow=await step(27,-1);
  assert.equal(snow.index,-1);
  assert.deepEqual(snow.cast,['home-cast','home-cast','valley-art']);
  await tap('shelf');await tap('page-0');await step(180,-1);await waitPage(0);
  await tap('shelf');await tap('page--1');await step(180,-1);await waitPage(-1);
  await tap('prologue-btn');
  await page.waitForFunction(()=>window.__pt.game().story?.page===0);
  // 原十折使用经典玩法的独立书签。
  url.searchParams.set('classic','1');
  await page.goto(url.href);await ready();
  const index=()=>page.evaluate(()=>window.__pt.game().book.index);
  const visible=id=>page.evaluate(id=>document.getElementById(id).offsetWidth>0,id);
  assert.equal(await visible('start-btn'),false);
  await page.touchscreen.touchStart(90,465);
  await page.touchscreen.touchMove(90,380);
  await waitPage(0);await page.touchscreen.touchEnd();
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(()=>window.__pt.game().book.index===1);
  await page.keyboard.up('ArrowRight');
  assert.equal(await visible('start-btn'),false);
  await tap('shelf');await tap('page-1');await waitPage(1);
  assert.equal(await visible('continue-btn'),false);
  assert.equal(await visible('to-bookmark'),true);
  await tap('to-bookmark');
  assert.equal(await index(),1,'需实际走回第一折');
  await waitPage(0);
  await page.keyboard.down('s');await page.waitForFunction(()=>!window.__pt.game().book.near);
  await page.keyboard.up('s');
  await page.touchscreen.tap(195,295);
  await waitPage(0);
  assert.equal(await get(),null);
  await tap('start-btn');await start();
  await page.evaluate(()=>{
    const r=window.__pt.game().rogue;r.finishPage();r.finishPage();
  });
  const saved=await get();
  assert.equal(JSON.parse(saved).zoneIndex,2);
  // 模拟更新前留下的最新书签。
  await page.evaluate(()=>localStorage.removeItem('papertrails.page.v2.fold.2'));
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await size(320,568);
  await page.reload();await ready();await waitPage(2);
  for(let i=0;i<10;i++){
    await tap('shelf');await tap('page-'+i);await waitPage(i);
    assert.equal(await index(),i);
  }
  await tap('shelf');await tap('page-1');await waitPage(1);await tap('continue-btn');await start();
  assert.equal(await page.evaluate(()=>window.__pt.state().zone.index),1);
  await page.evaluate(()=>window.__pt.game().rogue.finishPage());
  assert.equal(await get(),saved,'重游不能倒退或覆盖主书签');
  assert.equal(await page.evaluate(()=>localStorage.getItem('papertrails.page.v2.fold.2')),saved);
  await page.reload();await ready();await waitPage(2);
  await tap('continue-btn');await start();
  assert.equal(await page.evaluate(()=>window.__pt.state().zone.index),2);
  assert.deepEqual(errors,[]);
  console.log('STORYBOOK PASS · story cast / snow pass / prologue / curl / reverse / settle / walk / tap / keys / 10 folds / locked preview / reduced motion / replay / legacy bookmark');
}finally{await browser.close();}
