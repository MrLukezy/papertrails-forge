// 在游戏时钟下走到第一封信并挂机，再单独验证探索与波次调度。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const browser=await puppeteer.launch({
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true}
});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.evaluateOnNewDocument(()=>{
    let seed=231;
    Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
  });
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready===true);
  const data=await page.evaluate(()=>{
    const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
    cancelAnimationFrame(g.raf);
    g.renderer.render=()=>{};
    g.ensureAudio=()=>{};
    pt.start();
    const frame=()=>g.step(1/24);
    const stand=seconds=>{pt.move(0,0);for(let i=0;i<24*seconds;i++) frame();};
    const economy=()=>[g.kills,r.level,r.xp,r.gold,r.wildSites.length,r.wildT,g.state];
    stand(45);
    if(g.enemies.length || r.xp || g.kills)throw Error('出生点挂机触发野怪');
    const letter=r.guide;
    for(let i=0;i<24*12 && g.state==='play';i++){
      const a=Math.atan2(letter.x-p.x,letter.z-p.z);
      pt.move(Math.sin(a),Math.cos(a));
      frame();
    }
    if(g.state!=='pick' || r.guide) throw Error('未拾取首封信');
    pt.move(0,0);
    g.chooseUpgrade(0);
    stand(3);
    const before=economy();
    stand(180);
    const after=economy();
    if(g.folds.press())throw Error('村口不应有翻页阻挡');
    const heading=r.route;
    pt.move(Math.sin(heading),Math.cos(heading));
    for(let i=0;i<24*3;i++)frame();
    const afterThree=r.wildSites.length;
    for(let i=0;i<24*2;i++)frame();
    const afterFive=r.wildSites.length;
    const count=()=>g.enemies.filter(e=>e.wild&&!e.dead).length;
    const clear=()=>{
      for(const e of g.enemies)g.removeEnemy(e);
      g.enemies.length=0;
    };
    // 在刷新已就绪时，模拟在信件附近小范围来回移动。
    clear();
    p.moving=true;
    for(let i=0;i<180;i++){
      p.x=letter.x+8*Math.sin(i*.2);
      p.z=letter.z+8*Math.cos(i*.2);
      r.updateWild(.1);
    }
    const nearLetter=count();
    p.x=letter.x+49;p.z=letter.z;r.wildT=0;r.updateWild(.1);clear();
    const site=r.wildSites[1];
    if(!site) throw Error('正常前进没有遇到下一只野怪');
    p.x=site.x+2;p.z=site.z;
    r.updateWild(.1);
    const revisited=count();
    // 河岸遭遇由距离驱动。这里转到过桥后，单独验证常规遭遇调度。
    r.stop.bridge.open=true;r.wildT=0;
    p.x=letter.x+80;
    r.updateWild(.1);
    const newSpot=count();
    const packs=[newSpot];
    for(let j=0;j<8;j++){
      clear();p.x+=50;
      for(let i=0;i<200;i++)r.updateWild(.1);
      packs.push(count());
    }
    const capped=count();
    if(r.wildSites.length!==10||r.wildSites[0].spawns.length!==2||r.wildSites[1].spawns.length<2||
      r.wildSites.slice(2).some(site=>site.spawns.length<2))throw Error('小队上限或分布异常');
    r.zoneIndex=1;
    r.enterExplore(false);
    p.moving=false;
    for(let i=0;i<600;i++)r.updateWild(.1);
    const nextIdle=count();
    p.x+=24;p.moving=true;r.wildSteps=24;
    for(let i=0;i<36;i++)r.updateWild(.1);
    const nextMove=count();
    p.z+=18;
    for(let i=0;i<125;i++)r.updateWild(.1);
    const occupied=count();
    r.zoneIndex=0;
    pt.goStele();
    r.update(1/60);
    const leaked=count();
    clear();
    // 移除已出现的波次敌人来测量最短刷新间隔，不给经验，避免弹窗冻结时钟。
    const log=[];
    const realSpawn=g.spawnEnemy.bind(g);
    let clock=0;
    g.spawnEnemy=(...args)=>{
      log.push([r.stage,r.wave,+clock.toFixed(2)]);
      return realSpawn(...args);
    };
    for(let i=0;i<6000 && r.stage==='waves';i++){
      clock+=.02;
      r.update(.02);
      if(r.stage==='waves')clear();
    }
    const stage=r.stage,bossAt=clock;
    if(!g.boss || g.boss.dead)throw Error('首领未出场');
    for(let i=0;i<1800;i++) r.update(.1);
    return {before,after,afterThree,afterFive,nearLetter,revisited,newSpot,packs,capped,nextIdle,nextMove,occupied,leaked,stage,bossAt,log};
  });
  console.log(JSON.stringify(data));
  assert.deepEqual(errors,[]);
  assert.deepEqual(data.before,data.after);
  assert.equal(data.before[6],'play');
  assert.equal(data.before[4],1);
  assert.ok(data.before[5]>3);
  for(const k of ['nearLetter','revisited','capped','nextIdle','leaked'])assert.equal(data[k],0,k);
  assert.equal(data.afterThree,1);
  for(const n of data.packs.slice(0,-1))assert.ok(n>=2&&n<=4);
  assert.equal(data.nextMove,3);
  assert.equal(data.occupied,data.nextMove);
  assert.equal(data.afterFive,1);
  assert.equal(data.stage,'boss');
  assert.equal(data.log.length,44);
  assert.deepEqual([1,2,3].map(w=>data.log.filter(s=>s[1]===w).length),[11,15,18]);
  assert.ok(data.log.some((e,i)=>i>0&&data.log[i-1][2]===e[2]));
  for(let i=0;i<data.log.length;i++){
    const [stage,w,t]=data.log[i];
    assert.equal(stage,'waves');
    if(i>0) {
      const [,prevWave,prev]=data.log[i-1];
      if(t===prev){
        assert.equal(w,prevWave);
        assert.ok(i===1||data.log[i-2][2]!==t,'同一组不能超过两只');
      }else assert.ok(t-prev >= (w===prevWave ? 1.04 : 2.7));
    }
  }
  assert.ok(data.bossAt-data.log.at(-1)[2]>=2.59);
  console.log('ENCOUNTER TEST: PASS');
} finally {await browser.close();}
