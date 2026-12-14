import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {UPGRADES, PATHS,applyPaths,applyGrowth,baseStats,rollUpgrades} from '../js/upgrades.js';
assert.equal(UPGRADES.length,32);
assert.equal(new Set(UPGRADES.map(x=>x.id)).size,32);
const first=rollUpgrades(baseStats(),{});
const alt=rollUpgrades(baseStats(),{},3,first);
assert.deepEqual([...first,...alt].map(x=>x.id),PATHS.map(p=>p.ids[0]));
for(const path of PATHS){
  const taken={};
  for(let k=0;k<10;k++){
    const s=baseStats();applyPaths(s,taken);applyGrowth(s,taken,1);
    const choices=rollUpgrades(s,taken);
    assert.equal(new Set(choices).size,3);
    const chosen=choices.find(c=>path.ids.includes(c.id));
    if(k)assert.ok(chosen);
    const id=chosen?.id||path.ids[0];
    taken[id]=(taken[id]||0)+1;
    assert.ok(rollUpgrades(s,taken,3,choices).every(u=>!choices.includes(u)));
  }
}
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{let seed=3281;Math.random=()=> (seed=seed*16807%2147483647)/2147483647;});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const result=await page.evaluate(async()=>{
    const {impact,breakGuard,tickBuild}=await import('/js/impact.js');
    const {makeBoss}=await import('/js/bosses.js');
    const {UPGRADES}=await import('/js/upgrades.js');
    const {savePage,loadPage,restorePage}=await import('/js/bookmark.js');
    const check=(v,k)=>{if(!v)throw Error(k)};
    const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
    cancelAnimationFrame(g.raf);pt.start();pt.god();g.sfx=()=>{};
    const draw=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};
    function step(n){for(let i=0;i<n;i++)g.step(1/30);}
    function build(taken){r.taken=taken;r.recalc();return r.stats;}
    const start=build({}),mid=build({multi:2,haste:1}),full=build({impact:3,quake:3,bolt:3,rime:3});
    check(start.push<mid.push&&mid.push<full.push&&start.stagger<mid.stagger&&mid.stagger<full.stagger,'逐级成长');
    for(const u of UPGRADES){
      const st=build({[u.id]:u.max});
      for(const [k,v] of Object.entries(st))if(typeof v==='number')check(Number.isFinite(v),u.id+k);
    }
    const distances=[];
    for(const hz of [15,30,60,120]){
      const e=g.spawnEnemy('spitter',p.x,p.z-3,true);
      e.inView=true;e.shootT=.01;e.wind=1;e.slowT=2;
      const x=e.x;
      impact(g,e,1,0,full);
      check(e.wind===0&&e.stun>0,'打断蓄力');
      for(let j=0;j<Math.ceil(.18*hz);j++)e.update(1/hz,g);
      check(e.stun>0&&!g.bullets.inks.length,'硬直暂停出招');
      distances.push(+(e.x-x).toFixed(3));g.enemies.pop();
    }
    check(new Set(distances).size===1,'不同帧率击退距离不同');
    const mob=g.spawnEnemy('slime',p.x,p.z-1,true);
    let locked=0;
    for(let i=0;i<600;i++){
      g.time+=1/60;impact(g,mob,1,0,full,2);
      mob.update(1/60,g);if(mob.stun>0)locked++;
    }
    check(locked>150&&locked<350,'连击免控窗口');
    const den=g.spawnEnemy('courier',p.x,p.z-3,true);den.den={x:p.x,z:p.z-3};
    impact(g,den,1,0,full);check(den.stun<full.stagger&&den.kx<full.push,'领地抗性');
    const boss=makeBoss('slimeking',p.x,p.z-3);
    boss.state='aim';
    for(let i=0;i<15;i++){g.time+=.25;impact(g,boss,1,0,full);}
    check(boss.posture===100,'破势蓄积');breakGuard(g,boss);check(boss.state==='aim','不吞预警');
    boss.state='chase';boss.stateT=.4;breakGuard(g,boss);
    check(boss.broken&&boss.state==='tired'&&boss.posture===0&&boss.stateT>1,'破势窗口');
    impact(g,boss,1,0,full);check(!boss.posture,'首领免控窗口');
    g.restart();
    const star=build({moon:3,mark:3,bolt:3,jump:3,ember:1,impact:3});
    r.orbit=0;
    const a=g.spawnEnemy('slime',p.x+star.orbitRadius,p.z,true);
    a.hp=a.maxHp=100;a.targetable=false;
    tickBuild(g,0);check(a.hp===100,'屏外不触发飞星');
    a.targetable=true;tickBuild(g,0);const orbHp=a.hp;
    tickBuild(g,0);check(orbHp<100&&orbHp===a.hp&&a.markUntil>0,'飞星判定与冷却');
    g.releaseLight();check(r.eclipseUntil>g.time,'燃灯强化飞星');
    g.restart();r.zoneIndex=1;r.enterExplore(false);
    const curr=build({moon:3,spin:3,impact:2,bolt:3,surge:1,quake:2,pulse:1,ember:1});
    savePage(g);const data=loadPage();
    g.restart();restorePage(g,data);
    check(JSON.stringify(curr)===JSON.stringify(r.stats),'存档重算');
    g.restart();check(!r.stats.moons&&!r.stats.bolt&&!r.stats.glow&&r.stats.stagger===start.stagger,'重开清空');
    Object.assign(window,{g,r,p,pt,step,build,draw});
    return {distances,lockedFrames:locked,cards:UPGRADES.length};
  });
  console.log(result);
  for(let i=0;i<6;i++){
    const run=await page.evaluate(i=>{
      const kits=[{multi:3,homing:2,quill:1},{burst:2,crit:2,ember:2},{frost:2,rime:3,paper:1},{impact:3,quake:3},{bolt:3,jump:2,surge:1},{moon:3,mark:2,nova:1}];
      g.restart();pt.god();r.wildT=500;
      const s=build(kits[i]);step(99);
      for(const [j,[x,z]] of [[0,-2.75],[-2.32,-2.4],[2,-3],[2.48,-.15],[-2.52,.8],[1.68,1.81]].entries()){
        const e=g.spawnEnemy(['slime','moth','spitter'][j%3],p.x+x,p.z+z,true);
        e.hp=e.maxHp=10000;e.age=1;e.inView=e.targetable=true;e.cool=10;e.shootT=22;
      }
      g.shots.landed=[3,1,1,2,0,0][i];
      g.shots.round=i===0?3:0;
      if(i===2)for(const e of g.enemies)e.slowT=1;
      g.autofireT=0;step(i===5?10:5);
      draw(g.scene,g.camera);
      return {name:s.dominant.name,fx:g.fx.count,shards:g.sparks.mesh.count,landed:g.shots.landed,
        hits:g.enemies.filter(e=>e.hp<10000).length,bolts:g.sparks.bolts.filter(b=>b.life>0).length};
    },i);
    console.log(run);
    assert.ok(run.fx&&run.hits);
    if(i===4)assert.ok(run.bolts>=3&&run.hits>=2);
    await page.screenshot({path:'logs/path-style-'+i+'.png'});
  }
  assert.deepEqual(errors,[]);console.log('BUILD TEST: PASS');
}finally{await browser.close();}
