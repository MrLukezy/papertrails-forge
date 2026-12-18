// 自绘路线实战。先 node tools/build-web.mjs，或用 GM_SOURCE 指定当前网页地址。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  const source=process.env.GM_SOURCE||pathToFileURL('dist/gm.html').href;
  await page.goto(source+'?gm=1&test=1&seed=14567');
  await page.waitForFunction(()=>window.__ready,{timeout:9000});
  await page.evaluate(()=>{
    const g=window.g=__pt.game(),gm=g.gm,p=g.player;
    cancelAnimationFrame(g.raf);
    const render=g.renderer.render.bind(g.renderer);
    window.draw=()=>render(g.scene,g.camera);
    g.renderer.render=()=>{};
    window.point=(x,z,kind='path',mobs=[],radius=10)=>({x,z,kind,mobs:mobs.map(([type,count])=>({type,count})),radius,name:'自绘'+kind});
    window.start=(page,points)=>{
      for(const q of points)q.boss=['territory','boss'].includes(q.kind)?page?'beast':'shadow':'';
      gm.planned={page,points,version:1,seed:14567};
      gm.enter('route');g.god=true;
      window.b=g.story;window.run=gm.run;
    };
    window.hop=({x,z})=>{
      Object.assign(p,{x,z,prevX:x,prevZ:z});b.clamp(p);
      g.playerGroup.position.set(p.x,0,p.z);b.camera(0);
    };
    window.step=n=>{for(let i=0;i<n;i++)g.step(1/30);};
    window.until=(check,why,n=450)=>{
      for(let i=0;i<n;i++){if(check())return;step(1);}
      if(!check())throw Error(why+' '+[b.page,run.index,g.state,p.x,p.z,g.enemies.length,b.warning?.visible,b.leader?.hp]);
    };
    window.verify=(v,msg)=>{if(!v)throw Error(msg);};
    window.clearWave=()=>{for(const e of g.enemies)if(!e.dead&&!e.leader)e.kill(g);};
  });
  const shot=async name=>{
    if(!process.env.SHOTS)return;
    await page.evaluate(()=>draw());
    await page.screenshot({path:'logs/gm-run-'+name+'.png'});
  };
  await page.evaluate(()=>{
    start(1,[point(24,16),point(12,24,'ambush',[['cap',5],['lotus',2],['reed',2]]),point(4,48),point(-16,20,'territory',[['beetle',1]],8)]);
    step(15);
    verify(run.index===1&&!g.enemies.length,'起点抢跑');
    hop(run.point);step(4);
    verify(b.warning?.visible&&!g.enemies.length,'没有预警');
  });
  await shot('alarm');
  await page.evaluate(()=>{
    const types=[];
    for(let wave=0;wave<3;wave++){
      until(()=>g.enemies.some(e=>!e.dead),'未刷怪');
      verify(run.index===1,'上一波未结束就前进');
      types.push(...g.enemies.map(e=>e.skin));clearWave();step(2);
    }
    verify(types.sort().join(',')==='cap,cap,cap,cap,cap,lotus,lotus,reed,reed','混编数量错误 '+types);
    until(()=>run.index===2,'第一场未结束');
    step(75);verify(b.xp>0,'拾光未到账');
    hop(run.point);step(10);
    verify(b.inTown&&run.index===3&&!g.enemies.length,'村内出现战斗');
    document.getElementById('trail-map').click();
    verify(g.state==='route'&&document.getElementById('trail-map').textContent.includes('自绘路线'),'大图未打开');
  });
  await shot('map');
  await page.evaluate(()=>{
    document.getElementById('trail-map').click();
    hop({x:-16,z:29});step(15);
    verify(!b.warning&&!b.leader,'领地外触发了首领');
    hop({x:-16,z:27});until(()=>b.leader,'没有领地首领');
    until(()=>g.enemies.some(e=>e.skin==='beetle'),'首领随从未出场');
    verify(g.enemies.length===2,'有额外的敌人');
    clearWave();step(3);
  });
  await shot('territory');
  await page.evaluate(()=>{
    const boss=b.leader;
    hop({x:4,z:48});step(15);
    verify(b.sheltered&&!g.enemies.length&&b.outskirts.includes(boss),'回村未暂存领地首领');
    hop(run.point);step(4);
    verify(!b.sheltered&&!b.outskirts&&g.enemies.length===1&&g.enemies[0]===boss,'出村未复原领地首领');
    hop({x:-16,z:30});step(60);
    verify(boss.resting&&Math.hypot(boss.x+16,boss.z-20)<.65,'领地首领未返回');
    hop(run.point);step(4);
    verify(b.leader===boss&&!boss.resting,'领地首领重复生成或未重新追击');
    for(let i=0;i<2;i++){
      boss.damage(20000,0,0,g);verify(boss.diving,'没有破壳');
      until(()=>!boss.diving,'扑击无法结束');
      verify(!b.warning&&g.enemies.length===1,'破壳自行补怪');
    }
    boss.damage(20000,0,0,g);step(60);
    verify(run.done&&!b.ending&&!b.talk&&!b.leader,'首领死亡串入正篇');
    hop({x:12,z:24});step(150);verify(!g.enemies.length&&!b.warning,'折返重刷');
    start(0,[point(0,94,'ambush',[['slime',3],['moth',1],['skitter',1],['spitter',1]]),point(0,26,'boss')]);
    verify(b.warning?.visible&&!g.enemies.length,'序章残留原有五个哨怪');
    g.rollCd=g.craneCd=2;step(15);
    verify(Math.abs(g.rollCd-1.5)<.01&&Math.abs(g.craneCd-1.5)<.01,'重复扣减技能冷却');
    until(()=>g.enemies.length===6,'山道伏兵数量不符');
    verify(g.enemies.map(e=>e.kind).sort().join(',')==='moth,skitter,slime,slime,slime,spitter','序章怪物类型错误');
    clearWave();step(4);hop(run.point);
    until(()=>b.leader&&b.duel?.cast,'没有长影或技能');
    verify(Math.abs(g.player.z-26)<2,'长影瞬移到山门');
  });
  await shot('shadow');
  await page.evaluate(()=>{
    b.leader.damage(20000,0,0,g);step(45);
    verify(!b.cut&&run.done&&!b.leader,'长影被击杀后误入终章');
    start(0,[point(0,72,'territory',[],6),point(0,26,'boss')]);
    until(()=>b.leader,'首点首领未触发');
    hop({x:0,z:84});step(60);verify(b.leader.resting&&!b.duel,'长影未收招返回');
    hop(run.point);step(10);verify(!b.leader.resting&&b.duel,'长影未重新追击');
    g.god=false;g.player.inv=0;g.hurtPlayer(200,'debug');step(40);
    verify(g.state==='leaf'&&!b.cut,'失败未进入重试');
    document.querySelector('#lantern-leaf button').click();step(4);
    verify(g.gm.run!==run&&g.state==='play'&&g.story.warning,'重试未重新播放');
    start(1,[point(24,16,'ambush',[['cap',100]])]);
    for(let i=0;i<25;i++){
      until(()=>g.enemies.length===4,'100 只配置提前结束');
      clearWave();step(3);
    }
    step(60);verify(run.done&&g.kills===100,'100 只合计不符');
    g.gm.selectPage(1);g.gm.enter('story');
    verify(g.story.talk&&!g.gm.run&&!g.story.land.gmLegs,'正篇继承自绘路线');
  });
  assert.deepEqual(errors,[]);
  console.log('GM 试跑通过 · 混编与百怪分队、山路伏击、村界、双首领、领地归巢、失败重试、正篇隔离');
}finally{await browser.close();}
