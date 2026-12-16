// 视野、伤害与重试回归。在真实投影下推进逻辑，保留 WebGL 首帧和技能截图。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';

fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try {
  for (const [width,height] of [[320,568],[390,844],[430,932]]) {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
    await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
    await page.waitForFunction(()=>window.__ready===true);
    await page.touchscreen.tap(width/2,Math.round(height*.36));
    await page.waitForSelector('#start-btn',{visible:true,timeout:5000});
    await page.tap('#start-btn');
    const result=await page.evaluate(()=>{
      const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
      cancelAnimationFrame(g.raf);
      const render=g.renderer.render.bind(g.renderer);
      g.renderer.render=()=>{};
      const frame=()=>g.step(1/60);
      const run=n=>{for(let i=0;i<n;i++)frame();};
      const sheet=g.world.page;
      const v=g.camera.position.clone();
      r.wildT=500;
      const distance=Math.hypot(p.x-r.stele.x,p.z-r.stele.z);
      let corners=0;
      for(const z of [.7,1,1.45]) {
        g.zoomTarget=z;
        run(40);
        for(const x of [-1,0,1])for(const y of [-1,0,1]){
          v.set(x,y,.5).unproject(g.camera).sub(g.camera.position);
          v.multiplyScalar(-g.camera.position.y/v.y).add(g.camera.position);
          if(Math.abs(v.x-sheet.position.x)<sheet.geometry.parameters.width*.5 &&
             Math.abs(v.z-sheet.position.z)<sheet.geometry.parameters.height*.5)corners++;
        }
      }
      g.zoomTarget=1;
      run(60);
      const add=(x,z)=>{
        const e=g.spawnEnemy('slime',p.x+x,p.z+z,true);
        e.age=1;e.update=()=>{};e.group.position.set(e.x,0,e.z);
        return e;
      };
      // 由燃灯按钮中心反投影到敌人身高，检验可视区内被 UI 挡住的目标。
      v.set(1-110/innerWidth,-1+246/innerHeight,.5).unproject(g.camera).sub(g.camera.position);
      v.multiplyScalar((.46-g.camera.position.y)/v.y).add(g.camera.position);
      const covered=add(v.x-p.x,v.z-p.z);
      g.markTargets();
      const buttonSafe=!covered.targetable;
      covered.dead=true;
      const far=add(0,-3.1),hidden=add(9,0);
      const init=r.stats.range;
      const clean=init===2.6 && r.stats.lightRadius===2.8 && !r.stats.glow && g.lamp.intensity===0 && !g.telegraph.foot;
      run(35);
      const noShot=g.shots.fired===0&&!pt.attack()&&far.hp===far.maxHp;
      far.dead=true;
      r.stats.range=19;
      r.stats.homing=6;
      r.stats.explode=8;
      run(24);
      const offscreen=!hidden.targetable&&!pt.attack()&&g.shots.fired===0;
      const near=add(2.2,0);
      g.shots.fire(p.x,p.z,1,0,{...r.stats,pierce:3},g);
      run(46);
      const impact=near.hp<near.maxHp && hidden.hp===hidden.maxHp;
      g.restart();r.wildT=500;
      run(60); // 重开有新出生点，等待投影回到角色上方。
      const justIn=add(0,-2.5),justOut=add(0,-2.7);
      g.markTargets();
      const canHit=pt.attack();
      g.shots.update(.35,g);
      const clipped=canHit && justIn.hp<justIn.maxHp && justOut.hp===justOut.maxHp;
      r.pick({id:'swift'});run(1);
      const first=r.stats.range===3.0 && r.stats.glow===1 && g.lamp.intensity>0;
      for(let i=1;i<6;i++)r.pick({id:'swift'});
      r.level=13;r.recalc();
      const grown=r.stats.range===6.6 && r.stats.lightRadius===5.2 && r.stats.glow===3;
      r.pick({id:'range'});r.recalc();
      const aimed=r.stats.range===7.5;
      g.look=1;g.restart();r.wildT=500;run(2);
      const reset=r.stats.range===2.6&&!r.stats.glow&&!g.lamp.intensity;
      pt.goStele();pt.bossNow();
      run(84);
      const boss=g.boss;
      const maxHp=boss.maxHp;
      const playerHp=p.hp;
      run(60*25);
      const standstill=g.state==='dead' && boss.hp>0;
      g.revive(true);
      pt.goStele();run(4);
      const retry=g.state==='play' && r.stage==='boss' && g.boss.hp===maxHp;
      const light=g.releaseLight()&&!g.releaseLight();
      run(14);
      render(g.scene,g.camera);
      return {corners,distance,init,clean,clipped,first,grown,aimed,reset,buttonSafe,noShot,offscreen,impact,maxHp,standstill,playerHp,retry,light,fx:g.fx.count,voiceLimit:g.audio.voices.length};
    });
    console.log(width+'x'+height,JSON.stringify(result));
    assert.equal(result.corners,27);
    assert.ok(result.init<7 && result.distance>=55);
    for(const k of ['clean','clipped','first','grown','aimed','reset','buttonSafe','noShot','offscreen','impact','standstill','retry','light'])assert.ok(result[k],k);
    assert.ok(result.fx>0 && result.voiceLimit<=13 && result.maxHp===250);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('COMBAT TEST: PASS');
} finally {await browser.close();}
