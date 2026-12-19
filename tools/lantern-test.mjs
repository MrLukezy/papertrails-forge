import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 if(process.env.SHOTS)await page.exposeFunction('captureEnding',name=>page.screenshot({path:'logs/'+name+'.png'}).then(()=>true));
 const switchAway=async()=>{
   const other=await browser.newPage();
   await other.bringToFront();
   await page.bringToFront();
   await other.close();
 };
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack);});
 page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Prologue'))console.log(m.text());});
 await page.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await page.evaluateOnNewDocument(()=>{let seed=624;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;});
 await page.goto(pathToFileURL('dist/papertrails.html')+'?test=1');
 await page.waitForFunction('window.__ready');
 await page.touchscreen.tap(195,320);
 await page.waitForSelector('#start-btn',{visible:true,timeout:5000});
 await page.tap('#start-btn');
 await page.waitForSelector('#lantern-talk button',{visible:true,timeout:5000});
 assert.equal(await page.evaluate(()=>__pt.game().enemies.length),0);
 assert.equal(await page.$eval('#vigil',el=>el.clientHeight>0&&el.naturalWidth>0),true);
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-opening.png'});
 await switchAway();
 await page.click('#lantern-talk button');
 assert.equal(await page.evaluate(()=>__pt.game().story.talk.index),1,'切回序章后单击继续');
 const opening=[];
 while(!await page.evaluate(()=>__pt.game().story.talk.last)){
   opening.push(await page.$eval('#lantern-talk p',o=>o.innerText));
   await page.tap('#lantern-talk button');
 }
 assert.match(opening.join(''),/落灯.*蓝线.*门环/s);
 assert.doesNotMatch(opening.join(''),/燃灯|纸鹤|翻滚/);
 assert.match(await page.$eval('#lantern-talk p',o=>o.innerText),/走位/);
 await page.tap('#lantern-talk button');
 await page.waitForFunction('window.__pt.game().story?.t>.93',{timeout:5000});
 assert.equal(await page.evaluate(()=>__pt.game().enemies.filter(e=>e.inView&&!e.dead).length),5);
 assert.ok(await page.evaluate(()=>{
   const {stage}=__pt.game().story;
   return stage.hero.material.map.image.id==='aling'&&
     Object.values(stage.ink.batches).reduce((n,m)=>n+m.count,0)===5;
 }));
 if(process.env.SHOTS)await page.screenshot({path:'logs/intro.png'});
 await page.tap('#lantern-head button');
 assert.equal(await page.evaluate(()=>__pt.game().state),'pause');
 await page.tap('#resume-btn');

 await page.evaluate(()=>{
   const g=window.game=__pt.game(),s=window.book=g.story;
   cancelAnimationFrame(g.raf);
   window.render=g.renderer.render.bind(g.renderer);g.renderer.render=()=>{};
   window.step=(seconds,x=0,z=0)=>{
     g.stick.vec.x=x;g.stick.vec.z=z;
     for(let i=0;i<seconds*30&&g.state==='play';i++)g.step(1/30);
   };
   window.next=()=>document.querySelector('#lantern-leaf button').click();
   window.check=(v,msg)=>{if(!v)throw Error(msg+' '+s.page+' '+s.t+' '+g.state+' '+s.head.innerText);};
   check(!s.page&&g.rogue.stats.pathPoints.every(n=>n>=6),'preset');
   const tide=window.tideStats={peak:0,hurt:false,drained:false,sent:s.tide.sent,last:s.t,overlap:0,depth:0};
   window.runTide=end=>{
     for(let i=0;i<2100&&!s.cut&&!s.entrance&&s.t<end;i++){
       const before=g.player.hp;
       // 每段有限，满配阿绫可能一路无伤。主动承受一次命中，单独检查吸血回满。
       if(!tide.hurt&&s.t>1.6)g.hurtPlayer(1,'debug');
       step(1/30,0,s.leader?0:-1);
       if(!s.leader){
         tide.peak=Math.max(tide.peak,g.enemies.filter(e=>e.inView&&!e.dead).length);
         const added=s.tide.sent-tide.sent;
         if(added){
           for(const e of g.enemies.slice(-added)){
             check(Math.hypot(e.x-g.player.x,e.z-g.player.z)>6,'spawned on player');
           }
           if(g.enemies.length>added)tide.overlap++;
           tide.last=s.t;tide.sent=s.tide.sent;
         }
         check(!/秒|倒计时/.test(s.head.querySelector('p').textContent),'visible internal timer');
         check(s.tide.progress>=tide.depth-.01,'path reversal');
         tide.depth=s.tide.progress;
       }else check(g.enemies.every(e=>e.dead||e.leader),'living enemy in entrance');
       if(g.player.hp<before)tide.hurt=true;
       if(tide.hurt&&g.player.hp>before)tide.drained=true;
       check(g.player.hp>0,'prologue protected');
     }
   };
   runTide(6);check(tide.peak<35&&!s.leader,'sparse start');runTide(13.6);
   render(g.scene,g.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-tide.png'});
 await page.evaluate(()=>{
   const g=game,s=book;
   runTide(30);
   const {peak,sent,last,overlap,hurt,drained}=tideStats;
   check(peak>=50&&overlap>50&&last>11,'crowd '+[peak,overlap,last]);
   check(s.entrance&&s.tide.progress===1&&s.t>12&&s.t<24,'summit after last kill');
   check(!g.enemies.some(e=>!e.dead&&!e.leader)&&!g.bullets.inks.length,'uncleared mountain pass');
   check(hurt&&drained,'life steal');
   check(!s.duel&&s.bossTime===null&&!g.releaseLight(),'combat during reveal');
   const hp=s.leader.hp;
   s.leader.damage(10,0,0,g);step(1.42);
   check(s.leader.hp===hp&&!s.duel&&s.body.visible,'boss takes damage in closeup');
   render(g.scene,g.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-reveal.png'});
 await page.evaluate(()=>{
   const g=game,s=book;
   step(1);
   check(s.duel&&!s.entrance,'missing return to combat');
   step(3.22);render(g.scene,g.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-duel.png'});
 await page.evaluate(()=>{
   const g=game,s=book;
   const {peak,sent}=tideStats;
   const casts=new Set();
   for(let i=0;i<800&&!s.cut;i++){
     if(g.player.hp<=7)g.rogue.usePotion('heal');
     if(s.duel.cast)casts.add(s.duel.cast.name);
     step(1/30);
   }
   const duration=s.t-s.bossTime;
   check(s.cut&&s.leader.undying&&s.leader.hp>0&&s.leader.hp*3<=s.leader.maxHp*2&&g.player.hp>0,'HP transition '+[s.leader.hp,duration,g.player.hp]);
   check(duration>=11&&duration<21&&casts.size===5,'duel duration and moves '+[duration,...casts]);
   check(!document.getElementById('foe-life').hidden,'boss gauge');
   check(!g.fx.geo.drawRange.count&&!g.sparks.mesh.count&&!g.shots.list.length,'clear effects');
   console.log('Prologue',peak,'visible,',sent,'total,',s.bossTime.toFixed(1),'s, boss',(s.t-s.bossTime).toFixed(1),'s');
   step(2.3);
   check(s.cut.shadows.some(o=>o.ribbon.mesh.visible),'shadow attack');
   render(g.scene,g.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-cast.png'});
 await page.evaluate(()=>{
   step(1.55);check(book.stage.spirit.visible&&game.player.hp===0,'fatal blow and spirit release');
   step(.65);
   const farewell=document.getElementById('farewell-page');
   check(!farewell.hidden&&+farewell.style.opacity===1,'farewell');
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-farewell.png'});
 await switchAway();
 assert.equal(await page.evaluate(()=>game.state),'pause');
 await page.waitForSelector('#pause.on #resume-btn',{visible:true});
 await page.click('#resume-btn');
 assert.equal(await page.evaluate(()=>game.state),'play','过场插画不能挡住继续旅程');
 await page.evaluate(()=>{
   step(4.35);
   check(document.getElementById('farewell-page').hidden&&document.getElementById('lantern-talk').classList.contains('playable'),'open on location');
   check(book.page===1&&book.talk&&!game.enemies.length&&!Object.keys(game.rogue.taken).length&&game.rogue.level===1,'reset');
   render(game.scene,game.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-home.png'});
 await switchAway();
 const greeting=[];
 while(await page.evaluate(()=>!!book.talk)){
   assert.ok(await page.evaluate(()=>book.stage.spirit.visible));
   greeting.push(await page.$eval('#lantern-talk p',o=>o.innerText));
   await page.tap('#lantern-talk button');
 }
 assert.match(greeting.join(''),/拾灯人.*初灯草甸.*引灯.*萤火虫.*走位.*选祝福/s);
 assert.ok(await page.evaluate(()=>!book.talk&&!book.stage.spirit.visible),'灯灵对话后离开');
 await page.evaluate(()=>{
   check(game.rogue.stats.cd>.55&&game.rogue.stats.range===2.6,'novice shot profile');
   step(.9);check(book.warning?.members.length===1&&!game.enemies.length&&!book.sheltered,'single foe approaching');
   check(!book.stage.fox.visible&&!book.ally&&!book.teacher.visible,'alone in the woods');
   const frames=new Set();
   for(let j=0;j<42;j++){
     step(1/30,.72,-.69);
     frames.add(book.stage.frames.stride.userData.frame);
   }
   check(frames.size>=6,'running sequence');
   const a=book.stage.atmosphere;
   const before=a.time;a.time=42;step(.1);
   check(a.name.includes('雨'),'rain');
   a.time=82;step(.1);check(game.world.night>.8,'night');
   a.time=before;step(.1);
 });
 await page.tap('#trail-map');
 assert.equal(await page.evaluate(()=>game.state),'route');
 await page.tap('#trail-map');
 let bookmark;
 for(let n=1;n<=10;n++){
   if(n===6)bookmark=await page.evaluate(()=>localStorage.getItem('papertrails.yindeng.1'));
   await page.evaluate(n=>{
     check(book.page===n&&game.state==='play'&&!game.enemies.length,'safe entry');
     check([3,7].includes(n)?!!book.talk?.scene:!book.talk,'dialogue handoff');
     check(book.stage.hero.material.map.image.id==='home-cast','traveller sprite');
     while(book.talk)book.nextLine();
     step(n===1?.1:1.3);
     check(!game.enemies.length&&!book.active,'safe preparation window');
     render(game.scene,game.camera);
   },n);
   if(process.env.SHOTS)await page.screenshot({path:'logs/page'+n+'.png'});
   console.log(await page.evaluate(async n=>{
     const g=game,s=book,p=g.player,skins=new Set(),phases=new Set(),legs=[new Set(),new Set(),new Set()];
     let foxStart=null,foxMoved=false,chief=false;
     let retried=false,dialogues=new Set(),stage=s.stage,land=s.land,gotLight=false;
     const end=s.center,party=s.pet;
     let choiceCount=0,warnings=0,approaches=0;
     const seen=new Set();
     let lastTalk=0;
     for(let i=0;i<4500&&s.page===n;i++){
       if(!s.reunion)check(!s.stage.fox.visible&&!s.pet.bolt&&s.pet.hits===0,'early fox');
       else{
         check(n===10&&s.leader.dead&&s.stage.fox.visible,'missing fox at finale');
         const f=s.stage.fox.position;
         if(!s.talk){
           if(!foxStart)foxStart=f.clone();
           if(!foxMoved&&f.distanceTo(foxStart)>3&&s.pet.action==='follow'){
             foxMoved=true;
             if(window.captureEnding){render(g.scene,g.camera);await captureEnding('lantern-follow');}
           }
         }
       }
       check(!s.ally&&!s.following,'NPC joined combat');
       if(s.friend&&!s.talk){
         check(s.friend.x===land.field.x+1&&s.friend.z===land.field.z,'objective left the dock or school');
         check(Math.hypot(s.person.position.x-s.friend.x,s.person.position.z-s.friend.z)<.01,'NPC followed the player');
       }
       if(s.rewards.length&&g.state==='play'&&!s.talk&&!s.ending&&!s.completing){
         check(!s.talk,'upgrade should wait for input');
         document.getElementById('trail-gift').click();
         check(g.state==='pick','open saved choice');
       }
       if(g.state==='pick'){
         check(document.querySelectorAll('#upgrade-list .up-card canvas').length===3,'classic cards');
         if(!s.prize)choiceCount++;
         const x=p.x,z=p.z;
         g.chooseUpgrade(s.prize&&n===2?1:0);
         check(x===p.x&&z===p.z,'no teleport after picking');
         continue;
       }
       if(g.state!=='play')break;
       if(s.talk){
         const time=s.t;
         check(land.peaceful||s.reunion,'unexpected automatic outdoor dialogue');
         check(!g.enemies.some(e=>!e.dead&&!e.resting),'fight interrupted by dialogue');
         check(!s.pickup.loot.length&&!s.stage.ink.remnants.length&&!g.roll,'frozen action during dialogue');
         step(.55);
         if(s.reunion&&window.captureEnding){
           render(g.scene,g.camera);
           await captureEnding(s.inTown?'lantern-fox-home':'lantern-fox');
         }
         check(s.t===time&&!s.stage.pointer.visible,'dialogue camera');
         dialogues.add(s.leg);
         while(s.talk&&s.page===n&&g.state==='play')s.nextLine();
         lastTalk=s.t;
         continue;
       }
       check(!g.enemies.some(e=>!e.dead&&land.safe(e.x,e.z)),'enemy within village');
       phases.add(s.stage.motion.name);
       if(s.pickup.loot.length)gotLight=true;
       if(s.warning?.visible){
         check(!s.sheltered&&s.warning.spots.length>0&&!s.warningLayer.hidden,'directional warning missing');
         if(!seen.has(s.warning)){
           seen.add(s.warning);warnings++;
           if(n===1)check(s.warning.members.length===warnings,'increasing encounter sizes');
         }
       }
       for(const e of g.enemies)if(!seen.has(e)){
         if(e.meadowElite){
           check(n===2&&s.leg===2&&e.skin==='cap'&&e.wildRank===6&&e.maxHp===57,'sixth encounter elite');
           chief=true;
         }
         seen.add(e);
         check(s.t-lastTalk>=3.14,'insufficient time to react');
         check(Math.hypot(e.home.x-p.x,e.home.z-p.z)>=7.6,'spawned too close');
         check(warnings>0,'unannounced attack');
         approaches++;
       }
       if(s.sheltered)check(g.enemies.every(e=>e.resting||e.dead),'safe zone');
       if(s.active)check(s.leg===2,'field reached');
       for(const e of g.enemies)if(e.skin){
         skins.add(e.skin);legs[s.leg].add(e.skin);
       }
       if(s.active&&!retried&&n===6){s.combatTime=90;retried=true;}
       if(s.active&&!retried&&n===8){
         const seed=s.land.id;
         s.durability=0;
         step(.1);check(g.state==='leaf','retry');next();
         check(s.land.id===seed,'stable seed');retried=true;lastTalk=0;stage=s.stage;land=s.land;continue;
       }
       let dest=s.destination||s.center;
       if(s.active&&n===10&&s.leader){
         check(['village-cast','party-reel'].includes(s.body.material.map.image.id),'street lamp beast');
         dest=s.leader.diving?s.center:s.leader;
       }
       if(!s.active)dest=s.land.towards(p,dest);
       if(g.enemies.some(e=>e.targetable&&Math.hypot(e.x-p.x,e.z-p.z)<3)){
         g.releaseLight();g.sendCranes();
       }
       if(p.hp<4)g.rogue.usePotion('heal');
       const dx=dest.x-p.x,dz=dest.z-p.z,d=Math.max(.6,Math.hypot(dx,dz));
       step(.065,dx/d,dz/d);
     }
     const title=document.querySelector('#lantern-leaf h2').textContent;
     check(n===10?g.state==='leaf'&&title.includes('刻入'):s.page===n+1,'finish '+title+' '+JSON.stringify([p.x,p.z,s.leg,g.enemies.length,p.hp,s.friend?.x,s.friend?.z,s.durability,s.encounter?.id,s.encounter?.arrived,g.enemies.map(e=>[e.skin,e.state,e.resting,e.x,e.z,e.hp])]));
     check(stage===s.stage&&land===s.land,'continuous scene');
     if(!retried&&n!==10)check(end===s.land.home,'connected landmarks');
     if(n===10)check(s.leader.plates===0&&s.t>7&&foxMoved&&s.inTown,'shells, meeting fox and return');
     check(dialogues.size===([3,7].includes(n)?2:n===10?1:0),'unexpected stop dialogue');
     if([3,7].includes(n))check(!approaches,'peaceful quest contains combat');
     else check(approaches>=10&&warnings>=3,'encounters missing '+[approaches,warnings]);
     if(n===1)check(approaches===21&&warnings===6&&legs.every(group=>group.size===1&&group.has('cap'))&&choiceCount>=1,'woodland progression and blessing');
     if(n===2){
       check(chief,'missing red umbrella king');
       check(approaches===30&&warnings===12,'three distinct lamp approaches '+[approaches,warnings]);
       check(legs[0].size===1&&legs[0].has('cap')&&legs[1].size===1&&legs[1].has('reed')&&legs[2].size===3,'three lamp lessons');
       check(gotLight&&party.hits===0,'solo light pickup '+JSON.stringify([gotLight,party.hits]));
       check(choiceCount+s.rewards.filter(id=>!id).length>0,'level choice credited');
     }
     if(n===2)check(g.rogue.equipped.armor?.hp===1,'equip');
     const result=[n,dialogues.size,p.hp,g.rogue.level,[...skins].join(','),choiceCount,warnings,approaches];
     return result;
   },n));
 }
 await page.reload();
 await page.waitForFunction('window.__ready');
 await page.touchscreen.tap(195,320);
 await page.waitForSelector('#start-btn',{visible:true,timeout:5000});
 await page.tap('#start-btn');
 assert.equal(await page.evaluate(()=>__pt.game().story.page===1&&__pt.game().story.art),true);
 // 恢复本局实际产生的中途书签，在桌面尺寸通过键盘重新入场。
 await page.evaluate(s=>localStorage.setItem('papertrails.yindeng.1',s),bookmark);
 await page.setViewport({width:1280,height:720,isMobile:false,hasTouch:false});
 await page.reload();
 await page.waitForFunction('window.__ready');
 await page.keyboard.press('e');
 await page.waitForSelector('#start-btn',{visible:true,timeout:8000});
 await page.keyboard.press('e');
 await page.waitForFunction('__pt.game().story?.page===6',{timeout:5000});
 const saved=JSON.parse(bookmark);
 assert.deepEqual(await page.evaluate(()=>__pt.game().story.gear),saved.gear);
 assert.deepEqual(await page.evaluate(()=>__pt.game().rogue.taken),saved.build);
 assert.equal(await page.evaluate(()=>__pt.game().story.seed),saved.seed);
 while(await page.evaluate(()=>!!__pt.game().story.talk))await page.keyboard.press('Enter');
 const startZ=await page.evaluate(()=>__pt.game().player.z);
 await page.keyboard.down('w');
 await page.waitForFunction(z=>__pt.game().player.z<z-.65,{timeout:4800},startZ);
 await page.keyboard.up('w');
 await page.keyboard.press('Space');
 await page.waitForFunction('__pt.game().lightCd>0',{timeout:3000});
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-desktop.png'});
 await page.reload();await page.waitForFunction('window.__ready');
 await page.keyboard.press('e');
 await page.waitForSelector('#prologue-btn',{visible:true,timeout:8000});
 await page.click('#prologue-btn');
 assert.equal(await page.evaluate(()=>__pt.game().story.page),0);
 assert.equal(await page.evaluate(()=>localStorage.getItem('papertrails.yindeng.1')),bookmark);
 // 重温时在山脚、半山停留，折返一次，确认没有重复刷怪。测试首领胜出分支。
 await page.evaluate(()=>{
   const g=__pt.game(),s=g.story,p=g.player;
   cancelAnimationFrame(g.raf);
   while(s.talk)s.nextLine();
   const wait=(n,z=0)=>{g.stick.vec.z=z;for(let i=0;i<30*n;i++)g.step(1/30);};
   wait(25);
   if(s.leader||s.tide.sent!==5||g.enemies.length)throw Error('not a finite first group');
   wait(6.9,-1);wait(18);
   const count=s.tide.sent;
   if(count<=5||g.enemies.length)throw Error('stationary camp reinforcements');
   wait(1,1);wait(.72,-1);wait(1);
   if(count!==s.tide.sent)throw Error('ambush reset');
   g.stick.vec.z=-1;
   for(let i=0;i<900&&!s.duel;i++)g.step(1/30);
   const e=s.leader;
   if(!s.duel||!e)throw Error('missing summit boss');
   e.hp=e.maxHp*2/3+1;
   s.t=s.bossTime+35;s.intro(.02,1);
   if(s.cut||e.hp!==e.maxHp*2/3+1)throw Error('timer or early threshold');
   const pose=s.stage.motion.card,foot=pose.position.clone(),cam=g.camera.position.clone();
   p.hp=1;p.inv=0;g.rogue.wardT=6;g.hurtPlayer(4,'裂灯爪');s.cinematic(0);
   if(!s.cut||p.hp!==0||s.fallen||!pose.visible||pose.position.distanceTo(foot)>.001||g.camera.position.distanceTo(cam)>.001)
     throw Error('fatal blow missed NightFlight');
   wait(7.2);
   if(s.page!==1||!s.talk||g.state!=='play'||s.stage.fox.visible)throw Error('failed hero did not reach outskirts');
   // 持续向西跑过红灯穗，首只赤伞仍按时出场。清完后下一拨在身旁接战，不能要求折返。
   s.seed=14567;s.enter(1);while(s.talk)s.nextLine();
   g.stick.vec.x=-1;wait(3.54);g.stick.release();
   if(p.x>=s.land.gate.x||g.enemies.length!==1||!g.enemies[0].arriving)throw Error('outran the opening telegraph');
   for(let i=0;i<540&&s.leg===0;i++){
     if(g.enemies.some(e=>e.inView&&!e.dead&&Math.hypot(e.x-p.x,e.z-p.z)<3)){
       g.releaseLight();g.sendCranes();
     }
     g.step(1/30);
   }
   wait(.12);
   if(s.leg!==1||s.warning?.members.length!==3||Math.hypot(p.x-s.warning.origin.x,p.z-s.warning.origin.z)>1)
     throw Error('second grove demanded backtracking');
   s.enter(0);while(s.talk)s.nextLine();
   g.enemies.length=0;Object.assign(p,{x:0,z:s.land.pass.gate});
   s.boss(s.land.end);wait(2.44);
   s.leader.hp=s.leader.maxHp*2/3;
   s.intro(.02,1);
   if(!s.cut||p.hp<=0)throw Error('exactly one third must trigger the final move');
 });
 assert.deepEqual(errors,[]);
 console.log('LANTERN PASS');
}finally{await browser.close();}
