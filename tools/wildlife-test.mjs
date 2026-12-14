// 在各折隔离观察小动物，不干预正式包的随机数与战斗逻辑。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('logs',{recursive:true});
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
  defaultViewport:{width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true}
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.evaluateOnNewDocument(()=>{let seed=756;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;});
  await page.goto(process.argv[2]||'http://127.0.0.1:8806/?test=1');
  await page.waitForFunction(()=>window.__ready);
  const step=async n=>page.evaluate(n=>window.draw(n),n);
  await page.evaluate(()=>{
    window.pt=window.__pt;
    window.g=pt.game();window.r=g.rogue;
    cancelAnimationFrame(g.raf);
    const render=g.renderer.render.bind(g.renderer);
    g.renderer.render=()=>{};g.ensureAudio=()=>{};
    window.draw=n=>{for(let j=0;j<n;j++)g.step(1/30);render(g.scene,g.camera);};
    pt.start();r.wildT=500;
    draw(84);
  });
  await page.screenshot({path:'logs/wildlife-meadow.png'});
  const result=await page.evaluate(()=>{
    const animals=new Set(),weather=new Set(),counts=[];
    let max=0;
    const w=g.wildlife;
    const rabbit=w.list.find(a=>a.name==='白兔');
    const d0=Math.hypot(rabbit.x-g.player.x,rabbit.z-g.player.z);
    pt.teleport(rabbit.x+.2,rabbit.z);draw(11);
    const reacts=Math.hypot(rabbit.x-g.player.x,rabbit.z-g.player.z)>1;
    const before=[r.level,r.xp,r.gold,g.kills,g.shots.fired,g.player.hp].join();
    for(let i=0;i<10;i++){
      r.zoneIndex=i;r.applyZone(false);
      const pond=r.stop.terrain;
      pt.teleport(pond.x,pond.z+2);
      draw(3);
      g.lightCd=0;g.releaseLight();draw(38);
      counts.push(w.list.length);
      max=Math.max(max,w.list.length);
      for(const a of w.list) {
        animals.add(a.name);
        if(i%5===2&&!/蝎|虫|金龟|蜥|耳廓狐/.test(a.name))throw Error('沙地物种不符');
        if(i%5===3&&!/雪|北极/.test(a.name))throw Error('雪地物种不符');
        if(i===6&&!/青蛙|蜻蜓|丹顶鹤|燕子|锦鲤|绿头鸭/.test(a.name))throw Error('湿地物种不符');
        if(!Number.isFinite(a.x+a.y+a.z)) throw Error('生灵坐标无效');
      }
      if(g.enemies.length || pt.attack())throw Error('生灵被列入攻击目标');
      weather.add(g.weather.name);
    }
    const after=[r.level,r.xp,r.gold,g.kills,g.shots.fired,g.player.hp].join();
    g.restart();pt.goStele();draw(1);
    const hides=!w.mesh.visible;
    let dodges=0;
    for(let i=0;i<30*50 && g.state!=='dead';i++){
      if(g.state==='pick')pt.pickUpgrade(0);
      g.step(1/30);
      if(g.pools.list.some(s=>s.kind==='seal'))dodges++;
    }
    return {counts,animals:[...animals],weather:[...weather],max,reacts,hides,before,after,standstill:g.state,source:g.lastDamageSource,warningFrames:dodges};
  });
  console.log(JSON.stringify(result));
  assert.equal(result.animals.length,24);
  assert.equal(result.weather.length,10);
  assert.deepEqual(result.counts,[9,7,7,7,7,9,9,7,7,7]);
  assert.ok(result.max===9 && result.reacts && result.hides);
  assert.equal(result.before,result.after);
  assert.equal(result.standstill,'dead');
  assert.ok(result.warningFrames>20);
  assert.deepEqual(errors,[]);
  console.log('WILDLIFE TEST: PASS');
}finally {await browser.close();}
