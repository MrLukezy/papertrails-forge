// 正篇街灯兽。固定站位，实际跑血量结算、预警、扑灯、换相和最终复明。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/WebGLProgram|GL_INVALID|SHADER_ERROR/.test(m.text()))errors.push(m.text());});
  await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await page.goto((process.env.BEAST_URL||pathToFileURL('dist/papertrails.html').href)+'?test=1&chapter=1');
  await page.waitForFunction('window.__ready');
  const shot=async name=>{
    if(!process.env.SHOTS)return;
    mkdirSync('logs',{recursive:true});
    await page.evaluate(()=>render());
    await page.screenshot({path:'logs/street-'+name+'.png'});
  };
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);g.start(0,true);
    const b=window.b=g.story,p=window.p=g.player;
    while(b.talk)b.nextLine();
    const paint=g.renderer.render.bind(g.renderer);
    window.render=()=>paint(g.scene,g.camera);g.renderer.render=()=>{};
    g.autoAttack=()=>{};
    b.seed=14567;b.enter(10);b.leg=2;
    while(b.talk)b.nextLine();
    window.place=(x,z)=>{p.x=b.center.x+x;p.z=b.center.z+z;};
    window.step=n=>{for(let i=0;i<n;i++)g.step(1/30);};
    window.until=f=>{
      for(let i=0;i<300;i++){if(f())return;step(1);}
      throw Error(JSON.stringify([g.state,b.active,b.sheltered,b.fallen,p.hp,b.attack,b.leader?.beast?.cast]));
    };
    place(0,3);step(4);b.warning=null;
    g.rogue.level=10;b.boss({x:b.center.x-2,z:b.center.z-2});
    window.e=b.leader;window.beast=e.beast;step(4);
    window.prepare=(kind,x,z)=>{
      place(x,z);p.inv=0;p.hp=g.rogue.stats.maxHp;
      until(()=>beast.cast?.kind===kind);
      step(17);
      if(!beast.sign.visible||beast.cast?.kind!==kind)throw Error('预警提前消失');
    };
    prepare('slash',0,3);
  });
  assert.deepEqual(await page.evaluate(()=>[e.hp,e.maxHp,e.plates,beast.title]),[2730,2730,2,'街灯兽 · 墨甲']);
  await shot('slash');
  assert.ok(await page.evaluate(()=>{
    e.damage(99999,0,0,g);
    return e.hp===1821&&!e.diving&&beast.cast?.kind==='slash';
  }),'强力齐射保留首招的完整起手');
  assert.deepEqual(await page.evaluate(()=>{
    const hp=p.hp;until(()=>!beast.cast);
    return [hp-p.hp,g.lastDamageSource];
  }),[2,'裂灯斩']);
  assert.deepEqual(await page.evaluate(()=>{
    prepare('wave',0,2);
    const before=p.hp;until(()=>!beast.cast);until(()=>!b.ringT);
    return [before-p.hp,g.lastDamageSource];
  }),[2,'墨环']);
  assert.deepEqual(await page.evaluate(()=>{
    prepare('slash',0,2);
    const a=beast.cast,x=p.x,z=p.z,hp=p.hp;
    p.x-=a.v*1.24;p.z+=a.u*1.24;
    until(()=>!beast.cast);
    return [x===a.x,z===a.z,hp===p.hp];
  }),[true,true,true],'落点锁定后横移到红线间隙');
  const shed=async defend=>page.evaluate(defend=>{
    e.damage(99999,0,0,g);
    if(!e.diving||beast.sign.visible||b.warning?.members.length!==5)throw Error('脱壳、援军或残留攻击');
    const hp=e.hp;
    e.damage(99999,0,0,g);
    if(e.hp!==hp)throw Error('扑灯期不能越过下一层血线');
    b.warning=null; // 援军由整册流程检查。单独测脱壳时不让援军伤害干扰计量。
    p.hp=g.rogue.stats.maxHp-2;
    place(0,defend?1:3.6);
    until(()=>!e.diving);
    return [e.hp,e.plates,beast.title,b.durability,g.rogue.stats.maxHp-p.hp];
  },defend);
  assert.deepEqual(await shed(true),[1820,1,'街灯兽 · 噬灯',94,0]);
  await page.evaluate(()=>prepare('seal',0,3.5));
  await shot('seal');
  assert.deepEqual(await page.evaluate(()=>{
    const hp=p.hp;until(()=>!beast.cast);return [hp-p.hp,g.lastDamageSource];
  }),[2,'噬灯阵']);
  assert.deepEqual(await shed(false),[910,0,'街灯兽 · 烬心',42,2]);
  await page.evaluate(()=>prepare('slash',1,3));
  assert.equal(await page.evaluate(()=>beast.cast.extra),1);
  await shot('embers');
  assert.ok(await page.evaluate(()=>{
    prepare('seal',0,3.5);place(0,1);const hp=p.hp;
    until(()=>!beast.cast);return hp===p.hp;
  }),'回到青圈安全');
  assert.ok(await page.evaluate(()=>{
    prepare('wave',0,2);b.clearAttacks();
    if(beast.sign.visible||beast.cast||b.ringT)return false;
    e.damage(99999,0,0,g);step(1);
    return e.dead&&!!b.ending;
  }),'清除预警与死亡后进入街灯复明演出');
  assert.deepEqual(errors,[]);
  console.log('STREET BEAST PASS · 2730 HP / 3 phases / 3 attacks / 2 dives / 10 adds announced / finale');
}finally{await browser.close();}
