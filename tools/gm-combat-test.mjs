// node tools/build-web.mjs && node tools/gm-combat-test.mjs
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';
import {species} from '../js/lantern-enemies.js';
import {tideAttacks} from '../js/lantern-tide.js';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-650));});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(pathToFileURL('dist/gm.html')+'?test=1&seed=14567');
  await page.waitForFunction('window.__ready');
  const kinds=Object.keys({...tideAttacks,...species});
  const objectives=Object.keys(species).filter(k=>species[k].structure);
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('[data-mob]')].map(o=>o.dataset.mob)),kinds);
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);
    // 保留真实 step、相机视域、预警和动效更新，只省略测试加速期间的屏幕绘制。
    g.renderer.render=()=>{};
    window.play=(kind,variant='player')=>{
      g.gm.choose(kind,variant);g.gm.enter('combat');
      return g.gm.combat;
    };
    window.advance=(n=1)=>{for(let i=0;i<n;i++)g.step(1/30);};
    window.clickGM=id=>document.getElementById('gm-'+id).click();
  });
  const cases=[...kinds.map(k=>[k,'player']),...objectives.map(k=>[k,'objective'])];
  for(const [width,height] of [[390,844],[1280,720],[844,390]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true});
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    for(const [kind,variant] of cases){
      const name=width+'×'+height+' '+kind+' '+variant;
      const result=await page.evaluate(({kind,variant})=>{
        const demo=play(kind,variant),b=g.story,p=g.player,e=demo.enemy,stage=b.stage;
        const phases=new Set(),hazards=new Set();
        let warned=false,back=false,ink=0,pools=0,loss=0,damage=0;
        let casts=0,casting=false;
        for(let i=0;i<420;i++){
          advance();
          if(g.enemies.length!==1||b.talk||b.stage!==stage)throw Error('预览被剧情或其他怪物打断');
          if(e!==demo.enemy||g.enemies[0]!==e)throw Error(kind+' 演武自动重置，帧 '+i);
          const wind=b.page?e.motion.name==='wind'&&!e.plan?.back:e.rushT>0;
          if(wind&&!casting)casts++;
          casting=wind;
          warned||=b.page?stage.signals.count>0:b.tide.cues.includes(e)&&e.rushT>0;
          back||=!!e.plan?.back;
          phases.add(e.motion.name);
          for(const h of b.pools)hazards.add(h.type);
          // 单招数量只看首次施放。连续出招时两轮墨弹、墨迹可以同时留在场上。
          if(casts<=1){
            pools=Math.max(pools,b.pools.length);ink=Math.max(ink,g.bullets.inks.length);
          }
          loss||=100-b.durability;damage=Math.max(damage,g.rogue.stats.maxHp-p.hp);
        }
        const continuous=demo.elapsed>13&&casts>=3&&p.hp>=1;
        clickGM('kill');advance(5);
        const fall=demo.enemy.dead&&stage.ink.remnants.length===1;
        advance(90);clickGM('kill');advance();
        const clean=demo.enemy===e&&e.dead&&!g.enemies.length&&!stage.ink.remnants.length&&!b.pickup.loot.length&&!g.rogue.gold&&!g.kills&&!b.xp;
        clickGM('reset');
        const reset=demo.enemy!==e&&!demo.enemy.dead&&g.enemies.length===1&&!b.pools.length&&!g.bullets.inks.length&&b.durability===100&&p.hp===g.rogue.stats.maxHp;
        return {phases:[...phases],hazards:[...hazards],warned,back,ink,pools,damage,loss,casts,continuous,fall,clean,reset};
      },{kind,variant});
      assert(result.warned&&result.continuous&&result.fall&&result.clean&&result.reset,name+' '+JSON.stringify(result));
      assert.equal(result.loss,variant==='objective'?species[kind].structure:0,name);
      if(variant==='player'&&kind!=='spitter')assert(result.damage>0,name);
      if(kind==='crow')assert(result.back,name);
      if(kind==='wheat')assert(result.phases.includes('lurk')&&result.phases.includes('emerge')&&result.hazards.includes('burst'),name);
      if(kind==='spitter'||kind==='lotus')assert.equal(result.ink,kind==='spitter'?2:1,name);
      if(kind==='pot')assert.deepEqual(result.hazards,['lob','ink'],name);
      if(kind==='silk')assert.deepEqual(result.hazards,['moon'],name);
      if(kind==='snail')assert.equal(result.pools,species.snail.stains,name);
    }
  }
  const controls=await page.evaluate(()=>{
    const demo=play('reed','objective'),b=g.story,p=g.player,e=demo.enemy;
    advance(16);clickGM('pause');
    const t=b.t;
    advance(5);
    const froze=b.t===t;
    clickGM('frame');
    const stepped=g.state==='gm-still'&&Math.abs(b.t-t-1/60)<.00001;
    clickGM('pause');
    // 锁线后移到灯与蜓的中点，检查真实拦截与硬直。
    p.x=(e.x+b.guardTarget.x)/2;p.z=(e.z+b.guardTarget.z)/2;
    advance(26);
    const blocked=e.motion.name==='stun'&&b.durability===100;
    clickGM('reset');
    const reset=demo.enemy!==e&&!b.pools.length&&!b.stage.signals.count&&g.state==='play';
    const x=p.x;
    g.keys.add('d');const rolled=g.rollPaper();advance(6);g.keys.clear();
    return {froze,stepped,blocked,reset,rolled:rolled&&p.x>x};
  });
  assert.deepEqual(controls,{froze:true,stepped:true,blocked:true,reset:true,rolled:true});
  const pursuit=await page.evaluate(()=>{
    const demo=play('cap'),b=g.story,p=g.player,e=demo.enemy;
    const distance=(a,c)=>Math.hypot(a.x-c.x,a.z-c.z);
    // 真实走位冷却后保持在当前位置，接着拉开到旧回巢边界以外的东林。
    g.keys.add('d');advance(26);g.keys.clear();advance(12);
    const moved=distance(p,demo.start)>2;
    Object.assign(p,b.land.roads[0]);p.prevX=p.x;p.prevZ=p.z;
    b.camera(0);
    const far=distance(p,e.home)>30;
    let warned=0,casting=false,worstOffset=0;
    for(let i=0;i<525;i++){
      advance();
      if(e.resting||e!==demo.enemy||distance(p,demo.start)<25)throw Error('走远后回巢或复位');
      const wind=e.motion.name==='wind';
      if(wind&&!casting)warned++;
      casting=wind;
      worstOffset=Math.max(worstOffset,distance(p,b.focus));
    }
    const followed=distance(p,e)<6&&warned>=2;
    clickGM('kill');advance(125);
    const hold=e===demo.enemy&&e.dead&&distance(p,demo.start)>25&&document.getElementById('gm-kill').disabled;
    clickGM('reset');
    const reset=demo.enemy!==e&&distance(p,demo.start)<.001&&distance(demo.enemy,demo.spawn)<.001
      &&!document.getElementById('gm-kill').disabled&&document.getElementById('gm-reset').textContent==='重置';
    return {moved,far,followed,framed:worstOffset<3,hold,reset};
  });
  assert.deepEqual(pursuit,{moved:true,far:true,followed:true,framed:true,hold:true,reset:true});
  const boundary=await page.evaluate(()=>{
    const demo=play('pot'),b=g.story;
    Object.assign(g.player,b.land.cottage);advance(2);
    const original=demo.enemy;
    advance(270);
    const sheltered=b.sheltered&&b.outskirts?.length===1&&!g.enemies.length&&original===demo.enemy;
    Object.assign(g.player,demo.start);advance(2);
    if(original!==g.enemies[0]||original.resting||g.enemies.length!==1)return false;
    Object.assign(g.player,b.land.cottage);advance(2);
    clickGM('reset');advance();
    return sheltered&&!b.sheltered&&!b.outskirts&&g.enemies.length===1&&g.enemies[0]===demo.enemy;
  });
  assert.equal(boundary,true,'进村停战，出村继续追击，村内重置不带回旧怪');
  assert.deepEqual(errors,[]);
  console.log('PASS Chrome GM: '+kinds.length+' attacks, '+objectives.length+' protected targets, 3 viewports, repeated attacks, long pursuit, safe village, death, manual reset, pause, frame step, interception and roll');
}finally{
  await browser.close();
}
