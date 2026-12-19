// 灯灵介绍祝福，一只赤伞起步。走访灯村休整后，独自穿过东林和西林，无需任务对白。
import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const reference=process.argv.includes('--reference');
if(reference)mkdirSync('docs/images/meadow',{recursive:true});
if(process.env.SHOTS)mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error'&&/WebGLProgram|GL_INVALID|SHADER_ERROR/i.test(m.text()))errors.push(m.text().slice(-900));
  });
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:process.env.SHOTS||reference?1.5:1});
  await page.goto(pathToFileURL('dist/papertrails.html')+'?test=1&chapter=1');
  await page.waitForFunction('window.__ready');
  const shot=async name=>{
    const sample=reference&&['town-spirit','town-start','town-first-blessing','town-choose-blessing'].includes(name);
    if(!process.env.SHOTS&&!sample)return;
    await page.evaluate(async()=>{
      if(g.state==='pick'){
        await new Promise(done=>requestAnimationFrame(done));
        await Promise.allSettled(document.getElementById('upgrade').getAnimations({subtree:true}).map(a=>a.finished));
      }
      redraw();
    });
    if(process.env.SHOTS)await page.screenshot({path:'logs/'+name+'.png'});
    if(sample)await page.screenshot({path:'docs/images/meadow/'+name+'.webp',type:'webp',quality:94});
  };
  const start=async fresh=>page.evaluate(fresh=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);
    g.start(0,true);
    const s=window.s=g.story,p=window.p=g.player;
    if(fresh){s.seed=14567;s.enter(1);}
    window.initialStage=s.stage;
    const render=g.renderer.render.bind(g.renderer);
    window.redraw=()=>render(g.scene,g.camera);
    g.renderer.render=()=>{};
    window.advance=(seconds,dx=0,dz=0)=>{
      g.stick.vec.x=dx;g.stick.vec.z=dz;
      for(let frame=0;frame<seconds*30;frame++){
        if(s.talk||g.state!=='play')throw Error('unexpected interruption '+[s.page,s.leg,g.state,p.x,p.z]);
        g.step(1/30);
        if(g.enemies.some(e=>!e.dead&&s.land.safe(e.x,e.z)))throw Error('enemy crossed the village boundary');
        if(s.sheltered&&g.enemies.some(e=>!e.dead&&!e.resting))throw Error('enemy still attacking in village');
      }
    };
    window.walk=(dest,until=()=>Math.hypot(p.x-dest.x,p.z-dest.z)<.2)=>{
      for(let j=0;j<2200&&!until();j++){
        if(p.hp<=2&&g.rogue.potions.heal)g.rogue.usePotion('heal');
        if(g.enemies.some(e=>!e.dead&&!e.resting&&!e.camp&&Math.hypot(e.x-p.x,e.z-p.z)<2.7)){
          g.releaseLight();g.sendCranes();
        }
        const v=s.land.towards(p,dest),dx=v.x-p.x,dz=v.z-p.z,d=Math.max(.5,Math.hypot(dx,dz));
        advance(1/30,dx/d,dz/d);
      }
      g.stick.release();
      if(!until())throw Error('unreachable destination '+[dest.x,dest.z,p.x,p.z,s.page,s.leg]);
    };
  },fresh);
  const dialogue=async (name,scene=true)=>{
    await page.evaluate(scene=>{
      const box=document.querySelector('#lantern-talk');
      if(!s.talk||s.talk.index!==0||!box.offsetHeight||box.classList.contains('scene')!==scene)
        throw Error('missing dialogue '+[s.page,s.leg,p.x,p.z]);
      const time=g.time,x=p.x,z=p.z;
      for(let i=0;i<20;i++)g.step(1/30);
      if(g.time!==time||p.x!==x||p.z!==z)throw Error('world kept moving during dialogue');
    },scene);
    if(name)await shot(name);
    const lines=[];
    while(await page.evaluate(()=>!!s.talk)){
      const [index,actor,text]=await page.evaluate(()=>[s.talk.index,
        document.querySelector('#lantern-talk h3').innerText,document.querySelector('#lantern-talk p').innerText]);
      assert.equal(index,lines.length,'one tap per line');
      assert.ok(actor&&text,'visible speaker and dialogue');
      lines.push([actor,text]);
      await page.tap('#lantern-talk button');
    }
    assert.equal(await page.evaluate(()=>g.state==='play'&&document.querySelector('#lantern-talk').hidden),true);
    return lines;
  };
  await start(true);
  assert.equal(await page.evaluate(()=>{
    const stage=s.stage;
    return stage.spirit.visible&&stage.spirit.material.map===stage.maps.get('guide')&&!stage.pointer.visible
      &&stage.nearHomes.some(o=>o.x===24&&o.z===8&&o.mesh.visible)
      &&stage.gardenCast.geometry===stage.garden;
  }),true,'剪纸灯灵、东林纸屋与树影');
  const intro=await dialogue('town-spirit',false);
  assert.ok(intro.length>=6);
  assert.match(intro[0][0],/灯灵/);
  assert.match(intro.map(line=>line[1]).join(''),/拾灯人.*初灯草甸.*引灯.*三盏.*萤火虫.*走位.*升级.*选祝福/s);
  assert.equal(await page.evaluate(()=>s.stage.spirit.visible),false);
  await page.evaluate(()=>advance(1));
  assert.deepEqual(await page.evaluate(()=>[p.x,p.z,s.land.gate.x,s.land.gate.z,s.sheltered,g.enemies.length]),
    [24,16,12,24,false,0],'quiet field start');
  await shot('town-start');
  await page.tap('#trail-map');await shot('town-map');await page.tap('#trail-map');
  await page.evaluate(()=>{
    if(s.warning?.members.length!==1||s.leg!==0)throw Error('missing first cap');
    walk(s.land.home,()=>g.rogue.level===2);
    if(s.rewards.length!==1||s.rewards[0]!==0||g.state!=='play'||g.kills!==1)throw Error('first kill should bank a blessing');
    if(!document.getElementById('trail-gift').textContent.includes('选祝福'))throw Error('missing blessing entry');
  });
  await shot('town-first-blessing');
  await page.tap('#trail-gift');
  assert.equal(await page.evaluate(()=>g.state==='pick'&&!s.prize&&g.offer.length===3&&g.offer.every(a=>!a.item)),true);
  await shot('town-choose-blessing');
  await page.tap('#upgrade-list .up-card');
  assert.equal(await page.evaluate(()=>g.state==='play'&&!s.rewards.length&&Object.keys(s.build).length===1),true);
  await page.evaluate(()=>{
    walk(s.land.home,()=>s.leg===1);
    if(s.inTown||g.kills!==3||s.ally||s.talk)throw Error('unexpected detour before second grove');
    advance(.24);
    const stage=s.stage,flies=stage.flies;
    if(!stage.pointer.visible||flies.length!==5||!flies.every(o=>o.isSprite&&o.userData.wings.length===2))
      throw Error('缺少振翅引路的流萤');
    if(flies.some(o=>o.position.x>p.x||o.position.distanceTo(stage.hero.position)>6.6))throw Error('流萤未指向西侧小径');
    const reduce=g.reducedMotion;
    g.reducedMotion=true;
    advance(.07);
    const fixed=flies.map(o=>o.position.clone());
    advance(.3);
    if(flies.some((o,i)=>!fixed[i].equals(o.position)))throw Error('减弱动态时流萤仍在飞动');
    g.reducedMotion=reduce;
    advance(.33);
    if(!reduce&&flies.every((o,i)=>fixed[i].equals(o.position)))throw Error('流萤没有恢复飞动');
  });
  await shot('meadow-guide');
  await page.evaluate(()=>{
    walk(s.land.gate,()=>s.leg===2);
    if(s.inTown||g.kills!==10||s.ally||s.talk)throw Error('unexpected detour before clearing');
  });
  await page.evaluate(()=>{
    walk(s.land.cottage);
    if(!s.sheltered||s.village?.name!=='灯村'||s.nearby!==s.visits[0]||g.enemies.length)throw Error('cottage visit missing');
  });
  const attacks=()=>page.evaluate(()=>['light-btn','crane-btn'].map(id=>!!document.getElementById(id).offsetWidth));
  assert.deepEqual(await attacks(),[false,false],'attack controls in town');
  await shot('town-cottage');
  const heal=await page.evaluate(()=>g.rogue.potions.heal);
  await page.tap('#visit');
  assert.equal((await dialogue('town-sister'))[0][0],'阿笺');
  assert.equal(await page.evaluate(()=>s.explored.includes(s.visits[0].id)&&g.rogue.potions.heal),heal+1);
  await page.evaluate(()=>{
    const camp=s.land.camps.find(o=>o.id===91);
    walk(camp,()=>s.warning?.visible);
    if(g.enemies.length||s.warning.spots.length!==2||s.warningLayer.hidden)throw Error('patrol not announced');
    walk(s.land.cottage);
    if(!s.sheltered||s.warning||g.enemies.length)throw Error('patrol cannot follow a retreat');
    walk(camp,()=>s.warning?.visible);
    advance(.6);
  });
  await shot('town-warning');
  await page.evaluate(()=>{
    walk(s.land.camps.find(o=>o.id===91),()=>g.enemies.some(e=>e.camp?.id===91&&!e.dead));
    const enemy=g.enemies[0];
    if(g.enemies.length!==2||Math.hypot(p.x-enemy.x,p.z-enemy.z)<8||enemy.hp<5||g.rogue.stats.dmg>1)throw Error('early patrol tuning');
    if(!enemy.inView&&(!s.incoming.includes(enemy)||s.warningLayer.hidden))throw Error('lost offscreen bearing');
    advance(.94,1);
  });
  assert.deepEqual(await attacks(),[true,true],'attack controls on east path');
  await shot('town-wild');
  assert.ok(await page.evaluate(()=>!s.sheltered&&g.enemies.some(e=>!e.dead&&!e.resting)),'east patrol');
  await page.evaluate(()=>{
    walk(s.land.cottage);
    if(!s.inTown||g.enemies.length||!s.sheltered||s.incoming.length||!s.warningLayer.hidden)throw Error('failed to reenter village at '+[p.x,p.z]);
    p.hp=2;p.inv=0;
    const r=g.rogue;
    const before=s.pet.hits;
    g.hurtPlayer(9);g.releaseLight();g.sendCranes();
    if(p.hp!==2||g.lightCd>0||g.craneCd>0||g.bullets.inks.length||s.pet.bolt||g.shots.list.length||s.pools.length)
      throw Error('combat continued in safe zone');
    advance(9);
    if(p.hp!==r.stats.maxHp||before!==s.pet.hits||g.enemies.length)throw Error('rest failed '+[p.hp,r.stats.maxHp,g.enemies.length]);
    if(s.leg!==2||s.page!==1)throw Error('detour moved the story along');
  });
  assert.deepEqual(await attacks(),[false,false],'attack controls after retreat');
  await shot('town-return');
  await page.evaluate(()=>walk(s.land.field));
  assert.ok(await page.evaluate(()=>s.inTown&&s.sheltered&&s.teacher.visible&&!s.stage.fox.visible&&!s.ally&&!s.talk));
  await shot('town-lantern');
  await page.evaluate(()=>walk(s.land.end,()=>s.page===2));
  assert.ok(await page.evaluate(()=>!s.inTown&&!s.teacher.visible&&!s.stage.fox.visible&&!s.ally));
  await page.evaluate(()=>{
    advance(1);
    if(s.page!==2||s.talk||s.stage!==initialStage||!s.rewards.includes(1)||s.sheltered||g.enemies.length)
      throw Error('handoff or pending reward missing');
  });
  await shot('town-reward');
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('papertrails.yindeng.1')));
  assert.ok(stored.rewards.includes(1));
  await page.reload();await page.waitForFunction('window.__ready');
  await start(false);
  assert.equal(await page.evaluate(()=>s.page===2&&s.rewards.includes(1)),true);
  assert.ok(await page.evaluate(()=>!s.talk&&s.lastWords.includes('三盏路灯')),'读档后野外见闻仅在暂停页展示');
  await page.evaluate(()=>advance(1));
  await page.tap('#trail-gift');
  while(await page.evaluate(()=>s.rewards.length)){
    assert.equal(await page.evaluate(()=>g.state),'pick');
    await page.tap('#upgrade-list .up-card');
  }
  assert.equal(await page.evaluate(()=>g.state==='play'&&g.story.page===2&&g.story.rewards.length===0&&!!g.rogue.equipped.charm),true);
  // 已激活的主线遭遇不能越界，也不能因为回村休整而跳过灯或重新播对白。
  await page.evaluate(()=>{
    const gate=s.land.gate;
    walk(gate,()=>s.warning?.visible);
    if(g.enemies.length||s.warning.spots.length!==2)throw Error('lamp warning missing');
  });
  await shot('forest-warning');
  await page.evaluate(()=>{
    const gate=s.land.gate;
    walk(gate,()=>g.enemies.some(e=>e.skin==='cap'&&!e.camp));
    if(s.sheltered||s.talk)throw Error('first lamp not in the forest');
    walk(s.land.cottage,()=>s.sheltered);
    const durability=s.durability;
    advance(2.5);
    if(s.page!==2||s.leg!==0||s.talk||s.durability!==durability||s.pet.bolt||g.bullets.inks.length)
      throw Error('unsafe story retreat');
    walk(gate,()=>s.leg===1);
    if(s.sheltered||s.talk||g.enemies.some(e=>!e.dead&&!e.resting)||!s.lastWords.includes('第一盏'))throw Error('first lamp handoff');
  });
  await shot('town-first-lamp');
  // 实际步行离开灯座，再走回来。原地等待不刷，重访只刷野怪，守灯与奖励不重置。
  await page.evaluate(()=>{
    const lamp=s.land.gate,away={x:lamp.x,z:lamp.z-12};
    const leg=s.leg,count=s.count,life=s.durability,gear=s.rewards.filter(Boolean).length;
    const sameStory=()=>s.page===2&&s.leg===leg&&s.count===count&&s.durability===life&&
      s.rewards.filter(Boolean).length===gear&&!s.encounter&&!s.items[0].visible;
    advance(5);
    if(!sameStory()||s.warning||g.enemies.length)throw Error('spawned on cleared site');
    for(let loop=0;loop<2;loop++){
      walk(away,()=>Math.hypot(p.x-lamp.x,p.z-lamp.z)>10.3);
      walk(lamp,()=>!!s.warning?.visible);
      if(!sameStory()||s.warning.label!=='旧路巡游'||s.warning.spots.length!==3)throw Error('missing return warning '+JSON.stringify([sameStory(),lamp,p.x,p.z,s.warning.label,s.warning.origin,s.warning.spots.length,s.returnSites]));
      walk(lamp);
      advance(2.3);
      if(!g.enemies.some(e=>e.camp&&e.wildRank&&e.skin==='cap'))throw Error('no repeat patrol');
      for(let f=0;f<720&&g.enemies.some(e=>!e.dead);f++){
        if(g.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<3)){g.releaseLight();g.sendCranes();}
        advance(1/30);
      }
      advance(3);
      if(!sameStory()||g.enemies.length||s.warning)throw Error('repeat patrol changed story');
    }
    // 东林也能从第二页折返。清掉上一页的野怪不会重发通关灯器。
    const home=s.land.roads[0];
    Object.assign(p,home);advance(.3);
    if(!sameStory()||s.warning?.camp?.page!==1||s.warning.members.length!==2)throw Error('missing cross-page patrol');
    Object.assign(p,s.land.cottage);advance(.2);
    if(s.warning||g.enemies.length||!s.sheltered)throw Error('patrol entered safe area');
  });
  // 同一条河在白天、雨中和夜里的材质都应可渲染。
  for(const [time,label] of [[7,'river-day'],[41,'river-rain'],[86,'river-night'],[88,'village-night']]){
    await page.evaluate(({time,label})=>{
      const l=s.land;
      const o=label==='village-night'?l.cottage:{x:l.crossings[2]+3.64,z:l.riverAt(l.crossings[2]+3.64)+2.46};
      Object.assign(p,o);
      s.stage.fox.position.set(o.x+1.8,.1,o.z+.32);
      s.stage.atmosphere.time=time;
      advance(1.12);
      if(label.startsWith('river')&&l.depth(p.x,p.z)<=0)throw Error('no shallows');
      if(time>80&&g.world.night<.8)throw Error('no night lighting');
      redraw();
      if(g.renderer.getContext().getError()!==0)throw Error('WebGL error '+label);
    },{time,label});
    await shot(label);
  }
  assert.deepEqual(errors,[]);
  console.log('VILLAGE PASS · dialogue, cottage, patrol, recovery, saved reward, repeated lamp visits and return to previous page');
}finally{await browser.close();}
