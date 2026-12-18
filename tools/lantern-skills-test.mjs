import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-650));});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{
    window.vibes=[];
    Object.defineProperty(navigator,'vibrate',{value:n=>{window.vibes.push(n);return true}});
  });
  await page.goto(pathToFileURL('dist/papertrails.html')+'?test=1&chapter=1');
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
    window.advance=(n,dt=1/60)=>{for(let j=0;j<n;j++)g.step(dt)};
    advance(64);
    const e=window.foe=b.spawn('slime',p.x+3.3,p.z-1.8);
    e.skin='cap';e.hp=e.maxHp=35;e.cool=10;e.stun=5;
    g.rogue.stats.crit=0;
    g.autofireT=10;b.pet.cd=9;
    advance(24);
  });
  const shot=async(name,n)=>{
    await page.evaluate(n=>{advance(n);draw()},n);
    if(process.env.SHOTS)await page.screenshot({path:'logs/'+name+'.png'});
  };

  const check=async(pred,message)=>assert.ok(await page.evaluate(pred),message);
  // 触摸按下时即护身。灯从握灯的手离开，落地前不造成伤害。
  await page.evaluate(()=>g.bullets.fireInk(p.x+1,.4,p.z,0,1,2));
  await page.tap('#light-btn');
  await check(()=>p.inv>0&&!g.bullets.inks.length&&g.lightCd&&!g.releaseLight(),'parry immediately');
  await shot('cast-charge',4);
  await check(()=>b.stage.skills.lamp.visible&&b.stage.skills.lamp.position.distanceTo(b.stage.heroLight.position)<.01,'held in hand');
  await shot('cast-throw',10);
  await check(()=>{
    const s=b.stage.skills;
    return s.flare.start.x>p.x&&s.lamp.position.y>s.flare.start.y+.45&&s.flare.path.length>4&&foe.hp===35&&!vibes.length;
  },'flight before damage');
  await shot('cast-hit',11);
  await check(()=>!b.stage.skills.lamp.visible&&foe.hp===30&&g.shakeT>0&&Math.abs(g.camera.position.x-p.x)>.04&&b.stage.afterglow.mesh.visible,'single impact and camera kick');
  assert.deepEqual(await page.evaluate(()=>vibes),[38]);
  await shot('cast-glow',9);
  await page.evaluate(()=>advance(44));
  await check(()=>!g.shakeT&&!b.stage.afterglow.mesh.visible&&Math.abs(g.camera.position.x-p.x)<.001,'camera settled');
  await new Promise(r=>setTimeout(r,115)); // 振动节流按真实时间计算
  await page.tap('#crane-btn');
  await shot('crane-lift',6);
  await check(()=>b.stage.skills.birds.count===1&&g.flight[0].start.distanceTo(b.stage.heroLight.position)<.12,'first crane from palm');
  await shot('crane-soar',10);
  await check(()=>b.stage.skills.birds.count===3&&g.flight.every(f=>f.path.length>=2)&&foe.hp===30,'three separate flights');
  await shot('crane-hit',14);
  await page.evaluate(()=>advance(23));
  // 燃灯一次、纸鹤三次，角色识灯第四次命中翻倍。
  await check(()=>b.hits===4&&foe.hp===18&&!g.flight.length&&!b.stage.skills.birds.count,'crane damage and cleanup');
  assert.deepEqual(await page.evaluate(()=>vibes),[38,18]);
  await page.evaluate(()=>{g.autofireT=0;Object.assign(foe,{x:p.x-3.55,z:p.z-.54});});
  await page.evaluate(()=>advance(5));
  await check(()=>!g.shots.list.length&&!b.stage.skills.pending,'distant foe is outside beginner reach');
  await page.evaluate(()=>{foe.x=p.x-2.44;foe.z=p.z-.25;});
  await shot('dart-show',5);
  await check(()=>b.stage.motion.side===-1&&g.shots.list.some(s=>s.x<p.x&&s.startY>.7&&s.vx<0&&s.travel>0),'left facing throw');
  await page.evaluate(()=>{g.autofireT=9;advance(21);g.keys.add('d');advance(10);});
  await new Promise(r=>setTimeout(r,115));
  await page.tap('#roll-btn');
  await shot('feel-roll',9);
  await check(()=>!!g.roll&&b.stage.afterglow.copies.length>1,'dodge echoes');
  await page.evaluate(()=>{g.keys.clear();advance(45);});
  await check(()=>!g.roll&&!p.moving&&!b.stage.afterglow.mesh.visible,'dodge settles');
  assert.deepEqual(await page.evaluate(()=>vibes),[38,18,12]);
  await page.tap('#pause-btn');
  await page.waitForSelector('#haptics-btn',{visible:true,timeout:3000});
  await page.tap('#haptics-btn');
  await page.tap('#resume-btn');
  await page.evaluate(()=>{
    g.reducedMotion=true;p.inv=0;g.hurtPlayer(1);
    g.lightCd=0;g.releaseLight();advance(10);
    Object.assign(p,b.land.cottage);advance(2);
  });
  await check(()=>b.sheltered&&!g.shakeT&&!b.stage.skills.lamp.visible&&!b.stage.skills.flare&&!b.stage.afterglow.mesh.visible&&!b.stage.cast,'safe arrival');
  assert.deepEqual(await page.evaluate(()=>vibes),[38,18,12]);
  assert.deepEqual(errors,[]);
  console.log('SKILLS PASS · hand / throw / impact / cranes / dart / roll / vibration / shelter');
}finally{await browser.close()}
