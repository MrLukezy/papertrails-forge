// 以鼠标和触屏验证从空白设计稿到真实刷怪的全过程。先运行 node tools/build-web.mjs。
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  await page.setViewport({width:1366,height:820});
  const url=pathToFileURL('dist/gm.html')+'?test=1&seed=14567';
  const click=sel=>page.click(sel),shot=async name=>{
    if(!process.env.SHOTS)return;
    mkdirSync('logs',{recursive:true});await page.screenshot({path:'logs/editor-'+name+'.png'});
  };
  async function open(u=url){
    await page.goto(u);
    await page.waitForFunction(()=>window.__ready,{timeout:10000});
    await page.evaluate(()=>{
      const g=window.g=window.__pt.game();window.ed=g.gm.editor;
      window.chartAt=(x,z)=>{
        const c=ed.canvas,r=c.getBoundingClientRect(),v=ed.view.xy({x,z});
        return [r.left+v.x*r.width/c.width,r.top+v.y*r.height/c.height];
      };
    });
  }
  const pos=(x,z)=>page.evaluate((x,z)=>window.chartAt(x,z),x,z);
  const point=async(x,z)=>page.mouse.click(...await pos(x,z));
  const write=async(sel,value)=>{
    await page.click(sel,{clickCount:3});await page.keyboard.sendCharacter(String(value));await page.keyboard.press('Enter');
  };
  const data=()=>page.evaluate(()=>ed.plan);
  const key='papertrails.yindeng.1',main='{"seed":708,"page":6,"gold":444}';
  await open();
  await page.evaluate((key,main)=>localStorage.setItem(key,main),key,main);
  await click('#gm-edit');
  const counts=await page.evaluate(()=>{
    const totals=[];
    for(let n=0;n<=10;n++){
      ed.load(14567,n);
      const p=ed.verified();if(!p)throw Error(document.getElementById('re-hint').textContent);
      totals.push(p.points.flatMap(o=>o.mobs).reduce((n,m)=>n+m.count,0));
    }
    ed.load(14567,1);return totals;
  });
  assert.deepEqual(counts,[214,21,30,0,10,11,10,0,14,10,10]);
  await click('#re-list button:nth-child(5)');await click('[data-kind=ambush]');
  assert.equal((await data()).points[4].kind,'path');
  assert.match(await page.$eval('#re-hint',e=>e.textContent),/安全/);
  await click('#re-clear');await point(24,16);await point(44,22);
  // 全图扩大后，(28,47) 可能落在第二个点的文字牌上。先核对文字牌仍能选点，
  // 再按编辑器的 Shift 绘制规则穿过标签放下第三个点，不改变世界坐标。
  await click('#re-list button:first-child');
  const label=await page.evaluate(()=>{
    const {box}=ed.view.pins.find(pin=>pin.index===1);
    const {x,z}=ed.view.world({x:box.x+box.w/2,y:box.y+box.h/2});
    return window.chartAt(x,z);
  });
  await page.mouse.click(...label);
  assert.equal(await page.evaluate(()=>ed.selected),1);
  await page.keyboard.down('Shift');
  try{await point(28,47);}finally{await page.keyboard.up('Shift');}
  assert.equal((await data()).points.length,3);
  assert.ok(await page.evaluate(()=>Math.hypot(ed.point.x-28,ed.point.z-47)<.6));
  await page.mouse.move(...await pos(44,22));await page.mouse.down();
  await page.mouse.move(...await pos(44,32),{steps:6});await page.mouse.up();
  assert.ok(Math.abs((await data()).points[1].z-32)<.6);
  await click('#re-insert');await point(56,49);
  assert.equal((await data()).points.length,4);
  await click('#re-up');await click('#re-down');await click('#re-remove');
  await page.keyboard.down('Control');await page.keyboard.press('z');await page.keyboard.up('Control');
  assert.equal((await data()).points.length,4);
  await click('#re-redo');await click('#re-undo');
  await click('#re-list button:nth-child(2)');await click('[data-kind=ambush]');
  await write('#re-name','麦田伏兵');await write('[data-type=cap] input',2);
  await click('[data-type=reed] button:last-child');
  await click('[data-type=lotus] button:last-child');
  await write('[data-type=lotus] input',100);
  assert.equal((await data()).points[1].mobs[2].count,1);
  await click('#re-list button:nth-child(3)');await write('#re-name','风车哨岗');await click('[data-kind=territory]');
  await page.focus('#re-radius');await page.keyboard.press('ArrowRight');
  await click('[data-type=crow] button:last-child');
  await click('#re-list button:last-child');await write('#re-name','林口决战');await click('[data-kind=boss]');
  await click('#re-list button:nth-child(3)');await click('#re-plus');
  await shot('zoom');await click('#re-fit');await click('#re-save');
  const saved=await data();
  assert.deepEqual(saved.points.map(o=>o.kind),['path','ambush','territory','boss']);
  assert.equal(saved.points[2].radius,11);
  assert.equal(saved.points[1].name,'麦田伏兵');
  assert.deepEqual(saved.points[1].mobs,[{type:'cap',count:2},{type:'reed',count:1},{type:'lotus',count:1}]);
  await shot('saved');
  await page.select('#re-page','0');await click('#re-clear');await point(0,94);await point(0,30);
  await click('[data-kind=boss]');await click('#re-save');
  assert.equal((await data()).points[1].boss,'shadow');
  await open(url+'&edit=1');
  assert.deepEqual(await data(),saved);
  await page.evaluate(async()=>{
    const invalid=JSON.parse(JSON.stringify(ed.plan));
    invalid.points[1].mobs[0].count=-1;
    await ed.import(new File([JSON.stringify(invalid)],'bad.json'));
  });
  assert.match(await page.$eval('#re-hint',e=>e.textContent),/导入失败/);
  assert.deepEqual(await data(),saved);
  await click('#re-clear');
  await page.evaluate(async v=>ed.import(new File([JSON.stringify(v)],'route.json')),saved);
  assert.deepEqual(await data(),saved);
  await open(url.replace('14567','230')+'&edit=1');
  assert.equal((await data()).seed,230);
  await page.select('#re-library','14567-1');
  assert.deepEqual(await data(),saved);
  await click('#re-run');
  await page.waitForFunction(()=>g.gm.run?.index===1,{timeout:5000});
  await shot('start');
  const result=await page.evaluate(()=>{
    const {gm,story:b,player:p}=g;
    cancelAnimationFrame(g.raf);g.god=true;
    const render=g.renderer.render.bind(g.renderer);g.renderer.render=()=>{};
    const o=gm.run.point;
    Object.assign(p,{x:o.x,z:o.z,prevX:o.x,prevZ:o.z});
    for(let i=0;i<155&&!g.enemies.length;i++)g.step(1/30);
    g.step(1/30);render(g.scene,g.camera);
    return [b.land.id,b.land.gmLegs.length,g.enemies.map(e=>e.skin).sort()];
  });
  assert.deepEqual(result,[14567,3,['cap','cap','lotus','reed']]);
  await shot('fight');
  await click('#gm-open');await click('#re-clear');
  assert.equal(await page.evaluate(()=>g.gm.run.plan.points.length),4);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),main);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await open(url+'&edit=1');
  await page.tap('#re-clear');
  for(const [x,z] of [[-45,-32],[-16,-18]])await page.touchscreen.tap(...await pos(x,z));
  await page.tap('[data-kind=territory]');await page.tap('[data-type=crow] button:last-child');
  await page.tap('#re-save');
  const touch=await data();
  assert.equal(touch.points.length,2);assert.equal(touch.points[1].mobs[0].type,'crow');
  await shot('mobile');await open(url+'&edit=1');
  assert.deepEqual(await data(),touch);
  assert.deepEqual(errors,[]);
  console.log('GM editor PASS · 11 templates, draw/drag/insert, mixed packs, saves, import, live spawn, touch');
}finally{await browser.close();}
