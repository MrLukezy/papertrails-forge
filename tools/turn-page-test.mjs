// 材料、深浅水、正向琴石、打断、胜利停留和实体地图翻转。用真实触控点按。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  const viewport=(width,height)=>page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await viewport(1100,760);
  await page.evaluateOnNewDocument(()=>{let seed=128;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const pt=window.pt=window.__pt,g=window.g=pt.game();
    cancelAnimationFrame(g.raf);pt.start();g.skipIntro();
    window.r=g.rogue;window.p=g.player;window.s=r.stop;window.b=s.bridge;
    const draw=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};
    window.run=(n=1)=>{for(let i=0;i<n;i++)g.step(1/60);};
    window.draw=()=>{
      const skip=g.renderer.render;g.renderer.render=draw;
      if(g.pageTurn)g.pageTurn.draw(g.renderer);else draw(g.scene,g.camera);
      g.renderer.render=skip;
    };
    window.near=(o,d=0,n=42)=>{pt.teleport(o.x,o.z+d);run(n);};
    r.wildT=1e4;near(r.guide);pt.pickUpgrade(0);run(20);
    window.events=[];
    const audio=g.audio.play.bind(g.audio);
    g.audio.play=(name,...etc)=>{events.push(name);audio(name,...etc);};
    near(s.npc,2.8);
    const e=g.spawnEnemy('slime',p.x,p.z,true);e.wild=true;
    run(32);
  });
  async function shot(name,n=0){
    await page.evaluate(n=>{run(n);draw();},n);
    await new Promise(f=>setTimeout(f,260));
    await page.screenshot({path:'logs/river-'+name+'.png'});
  }
  await shot('npc');
  assert.ok(await page.evaluate(()=>g.nearNpc===s.npc&&!g.enemies.length&&p.hp===r.stats.maxHp&&events.includes('voice')));
  assert.ok(await page.evaluate(()=>document.querySelector('#loot-btn').getBoundingClientRect().x>innerWidth/2));
  await page.tap('#talk-alt');await shot('reply',25);
  await page.tap('#loot-btn');await shot('extra',25);
  assert.equal(await page.evaluate(()=>g.conversation.page),2);
  await page.tap('#loot-btn');
  await page.evaluate(()=>{near(s.terrain,7);});
  await shot('lake');
  assert.ok(await page.evaluate(()=>g.vista.water.u.band.value===1 && r.terrainSpeed<1));
  await page.evaluate(()=>{near(b,10);pt.move(0,-1);run(92);pt.move(0,0);});
  assert.ok(await page.evaluate(()=>p.z>=b.z+b.half&&!g.folds.press()&&g.vista.water.u.band.value===2));
  await shot('river');
  await page.evaluate(()=>{pt.god();near(s.tasks[0],4,10);});
  await shot('enemy');
  await page.evaluate(()=>{g.enemies.find(e=>e.carry)?.kill(g);run(4);});
  assert.ok(await page.evaluate(()=>s.tasks[0].drop&&!s.tasks[0].done));
  await shot('drop');
  await page.evaluate(()=>{near(s.tasks[0].drop,0,45);near(b,8.8);});
  assert.equal(await page.evaluate(()=>g.folds.target()?.kind),'bridge');
  await page.tap('#fold-btn');await shot('bridge',80);
  assert.ok(await page.evaluate(()=>b.open&&g.meadow.crossings.span.visible));
  await viewport(390,844);
  await page.evaluate(()=>{
    s.tasks.forEach(a=>a.done=true);
    const a=s.ford;pt.teleport(a.x+5,a.z+a.half+1);pt.move(0,-1);run(50);
  });
  assert.ok(await page.evaluate(()=>p.z>=s.ford.z+s.ford.half));
  await page.evaluate(()=>{near(s.ford,31,135);});
  await shot('music');
  assert.ok(await page.evaluate(()=>{
    const arrow=document.querySelector('#pointer.on');
    return arrow && parseFloat(arrow.style.top)<innerHeight/2;
  }), '沿琴石向北时，远处钟楼的指针应朝前');
  const keys=await page.evaluate(()=>{
    run(1200);pt.move(0,0);
    return g.log.filter(e=>e.ev==='note').map(e=>e.key);
  });
  assert.deepEqual(keys,Array.from({length:32},(_,i)=>i));
  await page.evaluate(()=>near(s.stele,3.6));
  await shot('tower');
  await page.tap('#fold-btn');
  await page.evaluate(()=>{
    run(8);pt.bossNow();
    for(let i=0;i<600&&!g.folds.target();i++){if(g.state==='pick')pt.pickUpgrade(0);run();}
  });
  await shot('boss',10);
  assert.ok(await page.evaluate(()=>g.boss.crease && g.boss.stateT>3.5&&g.combatZoom>.15));
  await page.tap('#interrupt');
  await shot('tired',36);
  assert.ok(await page.evaluate(()=>g.boss.weak>2.7&&g.boss.state==='tired'&&!g.folds.press()));
  await page.evaluate(()=>{pt.hurtBoss(1e7);run(650);});
  assert.ok(await page.evaluate(()=>r.stage==='clear'&&r.zoneIndex===0 && r.portal && g.combatZoom<.001 &&!g.pageTurn));
  await page.evaluate(()=>near(r.portal,5.5));
  await shot('portal');
  await page.evaluate(()=>{pt.move(0,-1);for(let i=0;i<210&&!g.pageTurn;i++)run();pt.move(0,0);});
  await shot('out',29);
  await shot('edge',14);
  await shot('in',31);
  assert.ok(await page.evaluate(()=>g.pageTurn.front.children.length>8&&g.pageTurn.back.children.length>8&&g.pageTurn.group.rotation.z>2));
  await shot('forest',61);
  assert.ok(await page.evaluate(()=>!g.pageTurn&&r.zoneIndex===1&&r.unread.length===1&&g.world.local===r.stop));
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('papertrails.page.v2')));
  for(const [legacy,distance] of [[true,-38],[true,56],[false,-15]]){
    await page.reload();await page.waitForFunction('window.__ready');
    const restored=await page.evaluate(({save,legacy,distance})=>{
      const g=window.__pt.game(),path=save.trail,s=path.regions[1];
      cancelAnimationFrame(g.raf);
      Object.assign(path,{x:s.start.x,z:s.start.z-distance});
      if(legacy){s.bridge=s.gate=null;delete s.stele.kind;}
      g.resumeBook(save);g.step(1/60);
      return [Math.round(s.start.z-g.player.z),s.bridge.lamps.length,s.bridge.open,s.stele.kind];
    },{save,legacy,distance});
    assert.deepEqual(restored,[legacy&&distance<0?0:distance,2,false,'beacon']);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · safe dialogue / timber / depth / 32 notes / interrupt / portal / 3D turn / legacy');
}finally{await browser.close();}
