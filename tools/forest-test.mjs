// 试读只借用开局构筑。验证翻页、信鸟、灯桥、引蛾灯、折翼和书签隔离。
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.evaluateOnNewDocument(()=>{let s=819;Math.random=()=>(s=s*16807%2147483647)/2147483647;});
  const url=new URL(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  url.searchParams.set('chapter','2');
  await page.goto(url.href);
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const g=window.g=window.__pt.game();
    cancelAnimationFrame(g.raf);
    window.r=g.rogue;window.pt=window.__pt;
    window.run=n=>{for(let i=0;i<n;i++)g.step(1/60);};
    window.near=(o,d=0,n=36)=>{pt.teleport(o.x,o.z+d);run(n);};
    g.book.tick(.08,true);
    localStorage.setItem('papertrails.page.v2','existing');
  });
  await page.tap('#continue-btn');
  await page.evaluate(()=>{
    window.s=r.stop;
    window.draw=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};
  });
  const shot=async(name,n=0)=>{
    await page.evaluate(n=>{
      run(n);const skip=g.renderer.render;
      g.renderer.render=draw;
      draw(g.scene,g.camera);g.pageTurn?.draw(g.renderer);
      g.renderer.render=skip;
    },n);
    await page.screenshot({path:'logs/forest-'+name+'.png'});
  };
  const kind=()=>page.evaluate(()=>g.folds.target()?.kind);
  await shot('turn',35);
  await shot('arrival',58);
  assert.ok(await page.evaluate(()=>g.previewForest&&g.meadow.forest&&r.goal===s.npc&&g.weather.rain&&!g.pageTurn));
  await page.tap('#loot-btn');
  await page.tap('#upgrade .up-card');
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('upgrade')).opacity==='0');
  // 实际走回村庄再向北进林，两次翻动的方向相反，不重复结算。
  assert.deepEqual(await page.evaluate(()=>{
    r.wildT=1e4;pt.god();
    const cross=dir=>{
      const from=g.world.local;
      pt.move(0,dir);
      for(let i=0;i<240&&g.world.local===from;i++)run(1);
      pt.move(0,0);
      const result=[g.world.local.index,g.pageTurn?.reverse,r.unread.length];
      run(119);
      return result;
    };
    return [cross(1),cross(-1)];
  }),[[0,true,0],[1,false,0]]);
  await page.evaluate(()=>near(s.npc,2));
  await shot('npc');
  await page.tap('#talk-alt');
  await page.evaluate(()=>near(s.terrain));
  assert.ok(await page.evaluate(()=>s.npc.choice==='b'&&r.terrainSpeed>1&&document.querySelector('#locality').textContent.includes('苔径')));
  await shot('moss');
  await page.evaluate(()=>near(s.gate));await shot('bird');
  await page.evaluate(()=>{near(s.bridge,10);pt.move(0,-1);run(70);pt.move(0,0);});
  assert.ok(await page.evaluate(()=>!g.folds.target() && !s.bridge.open && g.player.z>=s.bridge.z+7 && !r.activateStele()));
  await shot('river');
  await page.evaluate(()=>near(s.bridge.lamps[1]));
  assert.ok(await page.evaluate(()=>!g.meadow.crossings.boat.visible&&!s.bridge.open));
  await page.evaluate(()=>near(s.bridge.lamps[0]));
  await shot('lamps',18);
  assert.ok(await page.evaluate(()=>g.meadow.crossings.boat.visible));
  await page.evaluate(()=>{near(s.bridge,9);pt.move(0,-1);run(85);pt.move(0,0);});
  await shot('boat');
  assert.ok(await page.evaluate(()=>!!g.ferry));
  await page.evaluate(()=>run(176));
  assert.ok(await page.evaluate(()=>!g.ferry && s.bridge.open && g.player.z<s.bridge.z-7));
  // 模拟旧书签中尚未记录竹筏位置的情形，往返两次。
  await page.evaluate(()=>{delete s.bridge.far;pt.move(0,1);run(35);pt.move(0,0);run(225);});
  assert.ok(await page.evaluate(()=>!g.ferry && !s.bridge.far && g.player.z>s.bridge.z+7));
  await page.evaluate(()=>{pt.move(0,-1);run(35);pt.move(0,0);run(225);});
  assert.ok(await page.evaluate(()=>!g.ferry && s.bridge.far && g.player.z<s.bridge.z-7));
  await page.evaluate(()=>near(s.ford));
  assert.ok(await page.evaluate(()=>r.terrainSpeed>1 && document.querySelector('#locality').textContent.includes('苔石径')));
  await page.evaluate(()=>near(s.stele,3.6));
  assert.equal(await kind(),'beacon');
  await shot('tower');
  await page.tap('#fold-btn');
  await shot('beacon',64);
  await page.evaluate(()=>run(15));
  assert.equal(await page.evaluate(()=>r.stage),'waves');
  await page.evaluate(()=>{
    pt.bossNow();run(9);
    while(g.state==='pick')pt.pickUpgrade(0);
    for(let i=0;i<590 && !g.folds.target();i++)run(1);
  });
  assert.equal(await kind(),'wing');
  await shot('moth');
  await page.tap('#fold-btn');
  await shot('weak',34);
  assert.ok(await page.evaluate(()=>g.boss.weak>2.8 && !g.boss.crease && g.boss.state==='tired'));
  assert.ok(await page.evaluate(()=>{
    g.boss.hp=Math.ceil(g.boss.maxHp*.4);
    run(2);
    return g.boss.phase===2 && g.boss.weak>2.7 && g.boss.state==='tired';
  }));
  await page.evaluate(()=>{pt.hurtBoss(1e7);run(134);pt.approachPortal();run(120);});
  assert.equal(await page.evaluate(()=>r.zoneIndex),2);
  assert.deepEqual(await page.evaluate(()=>['papertrails.page.v2','papertrails.page.v2.fold.1','papertrails.page.v2.fold.2','pt.records.v1'].map(k=>localStorage.getItem(k))),['existing',null,null,null]);
  assert.deepEqual(errors,[]);
  console.log('FOREST PASS · trial / moss / bird / ferry / beacon / moth / saves');
}finally{await browser.close();}
