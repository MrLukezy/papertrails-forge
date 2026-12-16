import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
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
 for(let i=1;i<4;i++)await page.tap('#lantern-talk button');
 assert.match(await page.$eval('#lantern-talk p',o=>o.innerText),/走位/);
 await page.tap('#lantern-talk button');
 await page.waitForFunction('window.__pt.game().story?.t>.93',{timeout:5000});
 assert.ok(await page.evaluate(()=>__pt.game().enemies.filter(e=>e.inView).length>=50));
 assert.ok(await page.evaluate(()=>{
   const {stage}=__pt.game().story;
   return stage.hero.material.map.image.id==='aling'&&
     Object.values(stage.ink.batches).reduce((n,m)=>n+m.count,0)>=50;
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
   let hurt=false,drained=false,peak=0;
   for(let i=0;i<1050&&!s.cut;i++){
     const before=g.player.hp;
     step(1/30);
     if(s.count===2)peak=Math.max(peak,g.enemies.filter(e=>e.inView).length);
     if(g.player.hp<before)hurt=true;
     if(hurt&&g.player.hp>before)drained=true;
     check(g.player.hp>0,'prologue protected');
   }
   check(peak>=50&&s.count===2,'crowd');
   check(s.cut&&s.leader.undying&&s.leader.hp>0&&s.t<32&&s.t-s.bossTime<9,'short fight');
   check(hurt&&drained,'life steal');
   check(!document.getElementById('foe-life').hidden,'boss gauge');
   check(!g.fx.geo.drawRange.count&&!g.sparks.mesh.count&&!g.shots.list.length,'clear effects');
   console.log('Prologue',peak,'enemies,',s.t.toFixed(1),'s, boss',(s.t-s.bossTime).toFixed(1),'s');
   step(2.3);
   check(s.cut.shadows.some(o=>o.ribbon.mesh.visible),'shadow attack');
   render(g.scene,g.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-cast.png'});
 await page.evaluate(()=>{
   step(1.55);check(book.stage.spirit.visible,'spirit release');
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
   check(document.getElementById('farewell-page').hidden&&document.getElementById('morning').clientHeight,'home plate');
   check(book.page===1&&book.talk&&!game.enemies.length&&!Object.keys(game.rogue.taken).length&&game.rogue.level===1,'reset');
   render(game.scene,game.camera);
 });
 if(process.env.SHOTS)await page.screenshot({path:'logs/lantern-home.png'});
 await switchAway();
 await page.tap('#lantern-talk button');
 assert.equal(await page.evaluate(()=>book.talk.index),1,'切回第一册后触屏继续');
 for(let i=1;i<6;i++)await page.keyboard.press('Enter');
 await page.evaluate(()=>{
   step(3);check(!book.talk&&!game.enemies.length&&book.waitForWalk,'safe village');
 });
  let bookmark;
 for(let n=1;n<=10;n++){
   if(n===6)bookmark=await page.evaluate(()=>localStorage.getItem('papertrails.yindeng.1'));
   await page.evaluate(n=>{
     check(book.page===n&&game.state==='play','enter');
     step(.2);
     check(book.stage.hero.material.map.image.id==='home-cast','traveller sprite');
     if(n===10)check(book.body.material.map.image.id==='village-cast','street lamp beast');
     if(n===2){
       book.durability=0;step(.1);check(game.state==='leaf','guard retry');next();
     }
     if(n===3){
       book.t=62;step(.1);check(game.state==='leaf','timeout');next();
     }
     step(.1);render(game.scene,game.camera);
   },n);
   if(process.env.SHOTS)await page.screenshot({path:'logs/page'+n+'.png'});
   console.log(await page.evaluate(n=>{
     const g=game,s=book,p=g.player;
     for(let i=0;i<1400&&g.state==='play';i++){
       let dest=s.center;
       if(s.items&&s.type==='search'){
         dest=s.items[s.progress];
         if((p.z>-2&&dest.x>-2)||(p.x>-2&&dest.z>-2))dest=s.center;
       }
       if(s.friend&&(!s.progress||Math.hypot(s.friend.x-p.x,s.friend.z-p.z)>3))dest=s.friend;
       if(n===1)dest=s.trail[s.lanternsFound];
       if(n===5)dest=g.enemies.find(e=>!e.dead)||s.center;
       if(n===10)dest=s.leader;
       if(g.enemies.some(e=>e.targetable&&Math.hypot(e.x-p.x,e.z-p.z)<3)){
         g.releaseLight();g.sendCranes();
       }
       if(p.hp<4)g.rogue.usePotion('heal');
       const dx=dest.x-p.x,dz=dest.z-p.z,d=Math.max(.6,Math.hypot(dx,dz));
       step(.065,dx/d,dz/d);
     }
     const title=document.querySelector('#lantern-leaf h2').textContent;
     check(g.state==='leaf'&&title.includes(n===10?'刻入':'祝福'),'finish '+title+' '+JSON.stringify([p.x,p.z,s.progress,g.enemies.length,p.hp]));
     if(n===10)check(s.leader.plates===0&&s.t>7,'shell phases');
     const result=[n,title,Math.round(s.t),p.hp];
     if(n!==10){
       if(n===1)document.querySelectorAll('#lantern-leaf input')[1].click();
       next();
       if(n===1)check(g.rogue.equipped.armor?.hp===1,'equip');
     }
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
 await page.keyboard.down('w');
 await page.waitForFunction('__pt.game().player.z<6',{timeout:3000});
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
 assert.deepEqual(errors,[]);
 console.log('LANTERN PASS');
}finally{await browser.close();}
