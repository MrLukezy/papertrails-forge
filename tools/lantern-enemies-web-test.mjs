import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {species} from '../js/lantern-enemies.js';

const reference=process.argv.includes('--reference');
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  if(process.env.SHOTS)mkdirSync('logs',{recursive:true});
  if(reference)mkdirSync('docs/images/enemies',{recursive:true});
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-650));});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto((process.env.ENEMIES_URL||pathToFileURL('dist/papertrails.html'))+'?test=1&chapter=1');
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);
    g.start(0,true);
    const b=window.b=g.story,p=window.p=g.player;
    b.seed=14567;b.enter(1);
    while(b.talk)b.nextLine();
    const render=g.renderer.render.bind(g.renderer);
    window.draw=()=>render(g.scene,g.camera);
    g.renderer.render=()=>{};
    window.advance=n=>{for(let j=0;j<n;j++)g.step(1/60)};
    window.until=(condition,max=170)=>{
      for(let i=0;i<max&&!condition();i++)advance(1);
      if(!condition())throw Error([foe.skin,foe.motion.name,p.hp,g.state,b.t,condition].join(' '));
    };
    // 单怪招式演示与东林首场遭遇分开。
    b.leg=1;b.destination=b.sites[1];
    advance(72);
    const start={x:p.x,z:p.z};
    window.place=skin=>{
      b.clearAttacks();b.incoming.length=0;b.nextWind=0;b.hits=0;
      g.enemies.length=0;g.keys.clear();g.autofireT=99;b.pet.cd=99;
      Object.assign(p,start,{hp:6,inv:0});
      b.deploy({members:[skin],spots:[{x:p.x+2.45,z:p.z-1.55}],origin:{...start}});
      const e=window.foe=g.enemies[0];
      Object.assign(e,{age:.35,cool:0,arriving:false,inView:true});
      until(()=>e.motion.name==='wind');
      advance(Math.ceil(e.plan.wind*38));
      draw();
      return [b.stage.signals.count,b.stage.signals.mesh.visible,e.motion.name,p.hp];
    };
  });
  const shot=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:'logs/enemy-'+name+'.png'});
    if(reference)await page.screenshot({path:'docs/images/enemies/'+name+'.webp',type:'webp',quality:90,captureBeyondViewport:false,
      clip:{x:0,y:226,width:390,height:366}});
  };
  for(const skin of Object.keys(species)){
    const view=await page.evaluate(skin=>place(skin),skin);
    assert.deepEqual(view,[skin==='lotus'?2:1,true,'wind',6],skin+' warning');
    assert.deepEqual(await page.evaluate(()=>[foe.wildRank,b.stage.ink.ranks.count]),[1,1],skin+' level');
    const hint=await page.evaluate(()=>b.head.querySelector('p').textContent);
    assert.ok(hint.includes(species[skin].name)&&hint.includes(skin==='reed'?'侧闪':species[skin].answer),hint);
    await shot(skin);
    await page.evaluate(k=>{
      const e=foe,plan=e.plan;
      const check=(expr,reason)=>{if(!expr)throw Error(k+' '+reason+' '+[e.motion.name,p.hp,b.pools.map(h=>h.type)])};
      if(k==='cap'){
        g.keys.add('s');
        until(()=>e.motion.name==='recover');
        g.keys.clear();
        check(p.hp===6&&!b.pools.length&&Math.hypot(p.x-plan.tx,p.z-plan.tz)>plan.radius,'sidestep');
      }else if(k==='lotus'){
        g.keys.add('d');g.keys.add('w');
        until(()=>e.motion.name==='stun',18);
        g.keys.clear();advance(31);
        check(!g.bullets.inks.length&&!e.plan&&p.hp===6,'interrupt');
      }else if(k==='beetle'){
        check(Math.abs(b.strike(e,10)-2.2)<.001,'front plate');
        const {x,z}=p;
        p.x=2*e.x-x;p.z=2*e.z-z;
        check(b.strike(e,10)===10,'back');
        Object.assign(p,{x,z});
        until(()=>e.motion.name==='recover');
        check(b.strike(e,10)===15&&p.hp===5,'vulnerable');
      }else if(k==='crow'){
        until(()=>e.plan?.back);
        check(p.hp===5&&b.stage.signals.count===1&&e.motion.name==='wind','turn');
        until(()=>e.motion.name==='recover');
        check(Math.hypot(e.x-plan.x,e.z-plan.z)<.06,'return');
      }else if(k==='pot'||k==='wheat'){
        const type=k==='pot'?'lob':'burst';
        until(()=>b.pools.some(h=>h.type===type));
        check(p.hp===6,'delayed impact');
        until(()=>p.hp<6);
        check(b.pools.length===(k==='pot'?1:0),'impact');
      }else if(k==='silk'){
        until(()=>b.pools.some(h=>h.type==='moon'));
        check(p.hp===6,'empty center');
        until(()=>p.hp<6);
        until(()=>!b.pools.length);
        check(p.hp===5,'ring passes once');
      }else if(k==='snail'){
        until(()=>e.motion.name==='recover');
        check(b.pools.length===3&&b.pools.every(h=>h.type==='ink')&&p.hp===5,'trail');
      }else if(k==='reed'){
        until(()=>e.motion.name==='recover');
        check(p.hp===5,'unprotected dash');
      }else throw Error('Missing browser case for '+k);
      check(!b.stage.signals.count&&!e.plan,'stale warning');
    },skin);
  }
  const cleared=await page.evaluate(()=>{
    place('pot');until(()=>b.pools.length);
    b.deploy({members:['cap'],spots:[{x:p.x+1.5,z:p.z+2}],origin:{x:p.x,z:p.z}});
    const e=g.enemies.at(-1);
    Object.assign(e,{age:.35,cool:0,arriving:false,inView:true});
    until(()=>e.plan&&b.pools.length);
    p.x=b.land.cottage.x;p.z=b.land.cottage.z;
    advance(60);draw();
    return [b.sheltered,e.resting,!!e.plan,b.stage.signals.count,b.pools.length,p.hp];
  });
  assert.deepEqual(cleared,[true,true,false,0,0,6]);
  // 以固定空地复现一次赤伞王落印。先观察全部五处预警，再验证空隙和实际命中。
  for(const dodge of [false,true]){
    const info=await page.evaluate(()=>{
      b.enter(2);while(b.talk)b.nextLine();
      b.leg=2;b.active=true;b.destination=b.center;
      b.count=0;
      g.autofireT=99;b.pet.cd=99;
      Object.assign(p,{x:b.center.x,z:b.center.z+2.5,hp:6,inv:0});
      advance(15);
      b.clearAttacks();g.enemies.length=0;b.nextBloom=b.nextWind=0;
      b.deploy({members:['cap'],spots:[{x:p.x+2.2,z:p.z-2.8}],origin:b.center,chiefIndex:0});
      const e=window.foe=g.enemies[0];
      Object.assign(e,{age:.35,cool:0,arriving:false,inView:true});
      until(()=>e.plan);advance(44);draw();
      return [e.wildRank,e.plan.move,b.stage.signals.count,b.stage.ink.ranks?.count||0,e.hp];
    });
    assert.deepEqual(info,[6,'bloom',5,0,57]);
    if(!dodge)await shot('bloom');
    const dealt=await page.evaluate(dodge=>{
      if(dodge)p.x-=1.45;
      until(()=>foe.state==='spit');
      return [p.hp,b.stage.signals.count];
    },dodge);
    assert.deepEqual(dealt,[dodge?6:3,0]);
  }
  // 回到第 2 页第二盏灯，和无守护目标的红色扑人路线对照。
  for(const block of [true,false]){
    const cue=await page.evaluate(block=>{
      b.enter(2);
      while(b.talk)b.nextLine();
      g.autofireT=99;b.pet.cd=99;b.leg=1;b.trials.add(1);
      const target=b.guardTarget=b.land.field;
      Object.assign(p,{x:target.x+1.48,z:target.z+(block?-.74:1.6),hp:6,inv:0});
      advance(32);
      b.deploy({members:['reed'],spots:[{x:target.x+3.6,z:target.z-1.8}],origin:target});
      const e=window.foe=g.enemies[0];
      Object.assign(e,{age:.35,cool:0,arriving:false});
      until(()=>e.plan);
      advance(23);draw();
      return [e.plan.objective===target,b.stage.signals.count,b.head.querySelector('p').textContent];
    },block);
    assert.deepEqual(cue,[true,1,'扑灯蜓 · '+species.reed.answer]);
    if(block)await shot('intercept');
    const result=await page.evaluate(()=>{
      until(()=>['stun','recover'].includes(foe.motion.name));
      return [foe.motion.name,p.hp,b.durability,b.stage.signals.count];
    });
    assert.deepEqual(result,block?['stun',6,100,0]:['recover',6,100-species.reed.structure,0]);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Chrome: '+Object.keys(species).length+' attacks, level badges, elite crown, signals, dodges, counters, village retreat and lamp interception');
}finally{
  await browser.close();
}
