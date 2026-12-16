// 固定种子，正常走路、攻击、用药、升级。仅跳过渲染、音频和等待玩家读卡的时间。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser = await puppeteer.launch({
  executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true},
});
try {
  for (const route of (process.argv[2] || '012345')) {
    const page = await browser.newPage();
    page.on('pageerror', e=>console.error(e));
    await page.evaluateOnNewDocument((seed)=>{
      Math.random = () => (seed = seed*16807 % 2147483647) / 2147483647;
    }, 190 + Number(route));
    await page.goto('http://127.0.0.1:8806/?test=1');
    await page.waitForFunction('window.__ready');
    const summary = await page.evaluate((route)=>{
      const pt = window.__pt, g = pt.game(), r = g.rogue;
      cancelAnimationFrame(g.raf);
      g.renderer.render = () => {};
      g.ensureAudio = () => {};
      pt.start();
      const priorities = [
        ['multi','homing','pierce','fastshot','haste','edge','crit','burst'],
        ['burst','crit','edge','haste','multi','homing','paper'],
        ['frost','paper','blood','swift','edge','multi','haste','crit'],
        ['impact','quake','close','fault','pulse','edge','multi','haste','crit'],
        ['bolt','jump','surge','thunderCrit','shock','edge','multi','haste','crit'],
        ['moon','spin','orbitPower','mark','nova','edge','multi','haste','crit'],
      ][route];
      const pages = [];
      let choices=0, firstPick=0, begin=0, deaths=0, maxEnemies=0, maxInk=0;
      let seals=0, rare=0,folds=[];
      let lastRare=null;
      const defeats=[];
      let bossAt, phase=0, attacks=0, last='', lastMove='';
      for (let i=0; i<42500 && g.state!=='win'; i++) {
        if (g.state==='dead') {
          defeats.push([r.zone.name,g.lastDamageSource,g.boss?.hp,Math.round(g.time)]);
          if (++deaths > 3) break;
          g.revive(true);
        }
        if (g.state==='shop') { r.buy(3); g.closeShop(); }
        if (g.state==='pick') {
          if(!choices&&route>=3&&g.opening)g.rerollUpgradeAd();
          const index = priorities.map(k=>g.offer.findIndex(u=>u.id===k)).find(n=>n>=0);
          if (!choices++) firstPick=+g.time.toFixed(1);
          g.chooseUpgrade(index ?? 0);
          continue;
        }
        const p = g.player;
        const fold=g.folds.target();
        if(fold && (!['dash','wing'].includes(fold.kind)||route%2===0)){
          if(g.folds.press())folds.push([fold.kind,+g.time.toFixed(1)]);
        }
        if (p.hp <= r.stats.maxHp - 2 && r.potions.heal) r.usePotion('heal');
        if (r.stage==='explore') {
          if(r.unread.length){r.readReward();continue;}
          if(g.atStone){g.lootHouse();g.step(1/24);continue;}
          if(g.nearNpc || g.atBridge)g.lootHouse();
          if(g.nearHouse)g.lootHouse();
          if(r.stop?.hunted && lastRare!==r.stop){rare++;lastRare=r.stop;}
          // 灯路图把驿舍列为主线上的一站：主线指向石碑时顺路搜一次，再去唤醒墨主。
          const shrine=r.stop?.shrine;
          const goal=shrine && !shrine.looted && (r.stop?.bridge ? r.stop.npc.visited : r.goal===r.stele) ? shrine : r.goal;
          const a = Math.atan2(goal.x-p.x, goal.z-p.z) + 0.13*Math.sin(g.time*3);
          const patrol=g.enemies.find(e=>!e.dead && (e.carry||e.watch));
          if(patrol){
            if(!g.lightCd&&Math.hypot(p.x-patrol.x,p.z-patrol.z)<r.stats.lightRadius)g.releaseLight();
            const d=Math.hypot(p.x-patrol.x,p.z-patrol.z),v=Math.atan2(patrol.x-p.x,patrol.z-p.z);
            const turn=v+Math.max(0,Math.min(2.7,1.57+(2.35-d)*.97));
            pt.move(Math.sin(turn)*.74,Math.cos(turn)*.74);
          }else pt.move(Math.sin(a),Math.cos(a));
        } else if(r.portal){
          const a=Math.atan2(r.portal.x-p.x,r.portal.z-p.z);
          pt.move(Math.sin(a),Math.cos(a));
        } else if (r.arena) {
          const target = g.boss || r.arena;
          const a = Math.atan2(target.x-p.x,target.z-p.z);
          const d = Math.hypot(target.x-p.x,target.z-p.z);
          // 短射程起步时靠近敌群，避免始终绕着旧射程外的固定圆周空跑。
          const orbit=Math.min(g.boss?4.35:5.3,r.stats.range-.75);
          let heading = a + 1.57 - Math.min(1.25, Math.max(-1,(d-orbit)*.47));
          if (g.boss?.state==='aim' && g.boss.move==='leap') {
            heading=Math.atan2(p.x-g.boss.tx,p.z-g.boss.tz);
          }
          if (g.boss?.state==='aim' && g.boss.move==='dash') {
            const dir=g.boss.rot;
            const side=(p.x-target.x)*Math.cos(dir)-(p.z-target.z)*Math.sin(dir);
            heading=dir+(side>0?1:-1)*Math.PI/2;
          }
          const danger=g.bullets.inks.some(b=>(p.x-b.x)**2+(p.z-b.z)**2 < 1.7);
          if (!g.lightCd && (danger || (g.boss?.state==='tired' && d<r.stats.lightRadius) ||
              g.enemies.filter(e=>e.targetable && (e.x-p.x)**2+(e.z-p.z)**2<20).length>=3)) {
            if (g.releaseLight()) seals++;
          }
          pt.move(Math.sin(heading)*.95,Math.cos(heading)*.95);
        } else pt.move(0,0);
        if (g.boss) {
          if (last!=='boss') bossAt=g.time;
          phase=Math.max(phase,g.boss.phase);
          if (g.boss.state==='aim' && lastMove!=='aim') attacks++;
          lastMove=g.boss.state;
        }
        if (last==='boss' && r.stage==='clear') {
          pages.push({zone:r.zone.name, at:Math.round(g.time),total:Math.round(g.time-begin),boss:+(g.time-bossAt).toFixed(1),phase,attacks,lv:r.level,hp:p.hp,max:r.stats.maxHp,choices});
          begin=g.time; phase=attacks=0; lastMove='';
        }
        last=r.stage;
        if(r.stage==='waves'&&g.enemies.filter(e=>!e.dead).length>(g.quality===0?12:16))throw Error('超过敌阵同屏预算');
        maxEnemies=Math.max(maxEnemies,g.enemies.length);
        maxInk=Math.max(maxInk,g.bullets.inks.length);
        g.step(1/24);
      }
      const near=g.world.list.flatMap(t=>t.colliders).filter(c=>Math.hypot(c.x-g.player.x,c.z-g.player.z)<2.6);
      const stalled=g.state==='win'?null:{time:g.time,target:[r.goal?.x,r.goal?.z],near,range:r.stats.range,
        enemies:g.enemies.map(e=>[e.kind,e.hp,e.targetable,Math.hypot(e.x-g.player.x,e.z-g.player.z)])};
      return {route,folds,stalled,rare,location:r.progress,pos:[g.player.x,g.player.z],seals,defeats,state:g.state,zone:r.zone.name,firstPick,deaths,maxEnemies,maxInk,pages,build:r.taken};
    },Number(route));
    console.log(JSON.stringify(summary));
    await page.close();
    assert.equal(summary.state,'win');
    assert.ok(summary.build[['multi','burst','frost','impact','bolt','moon'][Number(route)]]>0);
    assert.equal(summary.pages.length,10);
    assert.deepEqual(summary.folds.map(([k])=>k).filter(k=>!['dash','wing'].includes(k)),['bridge','tower','beacon']);
    assert.equal(summary.folds.some(([k])=>k==='dash'),Number(route)%2===0);
    assert.ok(summary.rare>=5);
    assert.ok(summary.firstPick>0 && summary.firstPick < 25);
    assert.ok(summary.pages[0].at >= 160);
    assert.ok(summary.seals>0);
    assert.ok(summary.maxInk<=96 && summary.maxEnemies<=16);
    assert.ok(summary.pages.every(p=>p.attacks>0 && p.phase>=2));
    assert.equal(summary.pages[9].phase,3);
  }
} finally { await browser.close(); }
