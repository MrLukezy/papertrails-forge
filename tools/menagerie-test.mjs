// 真 WebGL 绘制，检查换区释放几何、实例数量、外形差异、翼面材质、波次和重燃。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-600))});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{let n=43;Math.random=()=> (n=n*16807%2147483647)/2147483647;});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const data=await page.evaluate(async()=>{
    const {KINDS,FORMS}=await import('/js/menagerie.js');
    const {ZONES}=await import('/js/zones.js');
    const {makeBoss}=await import('/js/bosses.js');
    const pt=window.__pt,g=pt.game(),r=g.rogue,p=g.player;
    const check=(v,msg)=>{if(!v)throw Error(msg)};
    cancelAnimationFrame(g.raf);pt.start();pt.god();g.sfx=()=>{};
    const draw=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};r.wildT=500;
    for(let j=0;j<90;j++)g.step(1/30);
    const fingerprints=new Map(),duplicates=[],faces={mob:0,guard:0,boss:0},cache=[];
    function audit(geo,type){
      const a=geo.attributes.position.array;
      check(a.every(Number.isFinite)&&a.length%9===0,'顶点数据');
      faces[type]=Math.max(faces[type],a.length/9);
      let hash=0;
      for(const n of a)hash=Math.imul(hash^Math.round(n*10000),16777619);
      const id=r.zoneIndex+'-'+type+'-'+fingerprints.size;
      if(fingerprints.has(hash))duplicates.push([id,fingerprints.get(hash)]);
      fingerprints.set(hash,id);
    }
    for(let zone=0;zone<10;zone++){
      g.enemies.length=0;r.zoneIndex=zone;
      g.mobs.prepare(zone);
      for(let k=0;k<16;k++){
        const e=g.spawnEnemy(KINDS[k%4],p.x+(k%4-1.5)*1.63,p.z+Math.floor(k/4)*1.74-3.7,true);
        e.age=2;e.cool=20;e.update(.016,g);
      }
      g.mobs.sync(g.enemies,g.time);
      for(const k of KINDS){
        const im=g.mobs.meshes[k];check(im.count===4&&im.userData.area===zone,'小怪批次 '+zone);
        audit(im.geometry,'mob');
      }
      draw(g.scene,g.camera);
      cache.push(g.renderer.info.memory.geometries);
      g.enemies.length=0;
      for(let k=0;k<3;k++){
        const e=g.spawnEnemy('courier',p.x+3*k-3,p.z-2,true);
        e.rare=k;e.den={area:zone,x:e.x,z:e.z};e.age=2;e.update(.016,g);
      }
      g.mobs.sync(g.enemies,g.time);
      for(let k=0;k<3;k++){
        const im=g.mobs.meshes[k];check(im.count===1&&im.userData.area===zone,'领地 '+zone);
        audit(im.geometry,'guard');
      }
      const b=makeBoss(ZONES[zone].boss,p.x,p.z+2);
      g.scene.add(b.group);b.update(.016,g);
      audit(b.group.userData.body.geometry,'boss');
      draw(g.scene,g.camera);g.removeEnemy(b);
    }
    for(const e of g.enemies)e.den=null;
    g.mobs.sync(g.enemies,g.time);
    for(let k=0;k<3;k++)audit(g.mobs.meshes[k].geometry,'guard');
    draw(g.scene,g.camera);
    check(g.mobs.batches.length===7&&Math.max(...cache.slice(1))-Math.min(...cache.slice(1))<=1,'切区后模型占用增长');
    check(!duplicates.length,'模型网格重复 '+JSON.stringify(duplicates));
    check(fingerprints.size===83&&new Set(FORMS.flat()).size===40,'图鉴外形');
    check(faces.mob<600&&faces.guard<1100&&faces.boss<2000,'模型三角面预算');
    g.restart();pt.god();pt.goStele();r.update(.02);r.beginWave(3);
    const keep=r.pending.length;
    g.revive(true);pt.goStele();r.update(.02);
    check(r.stage==='waves'&&r.wave===3&&r.pending.length===keep,'重燃恢复当前波');
    const limits=[];
    for(const quality of [0,1]){
      g.quality=quality;g.enemies.length=0;r.zoneIndex=9;r.beginWave(3);
      for(let j=0;j<750;j++)r.update(.02);
      limits.push(g.enemies.length);
    }
    return {faces,cache,limits,models:fingerprints.size,waves:ZONES.map(z=>z.waves.map(w=>Object.values(w).reduce((a,b)=>a+b,0)))};
  });
  console.log(JSON.stringify(data));assert.deepEqual(errors,[]);assert.deepEqual(data.limits,[12,16]);
  console.log('MENAGERIE PASS');
}finally{await browser.close()}
