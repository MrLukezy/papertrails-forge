import puppeteer from 'puppeteer-core';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('response',e=>{if(!e.ok())console.error(e.url(),e.status());});
  page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|GL_INVALID|SHADER_ERROR/i.test(m.text()))errors.push(m.text().slice(-1400));});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1.5});
  await page.goto((process.env.PT_URL||pathToFileURL('dist/papertrails.html'))+'?test=1&chapter=0');
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);
    g.start(0,true);
    const s=window.s=g.story;
    if(s.page||s.stage.atmosphere)throw Error('山道不应启用草甸风物');
    s.seed=14567;s.enter(1);
    s.stage.pose(g,.44,0);
    if(!s.talk||s.stage.atmosphere.field.mesh.visible)throw Error('对白时活动纸片遮住人物');
    while(s.talk)s.nextLine();
    for(let i=0;i<32;i++)g.step(1/30);
  });
  if(process.env.SHOTS)mkdirSync('logs',{recursive:true});
  const states={};
  for(const [label,time] of [['day',2.7],['gust',1.5],['river',20],['rain',39],['night',84],['still',90]]){
    const state=await page.evaluate(({time,label})=>{
      const a=s.stage.atmosphere,l=s.land;
      if(label==='river'){
        const x=l.crossings[2]+3.64;
        Object.assign(g.player,{x,z:l.riverAt(x)+2.46});
        g.step(1/30);
      }
      g.reducedMotion=label==='still';
      a.time=time;a.update(g,0);g.renderer.render(g.scene,g.camera);
      const f=a.field,cast=s.stage.gardenCast.matrix,e=cast.elements;
      if(f.mesh.geometry.drawRange.count>=f.limit*6||!f.pos.array.every(Number.isFinite))throw Error('活动纸片越界');
      if(Math.abs(e[4]-(g.player.x-g.sun.position.x)/g.sun.position.y)>.00001
        ||Math.abs(e[6]-(g.player.z-g.sun.position.z)/g.sun.position.y)>.00001)throw Error('树影投射方向错误');
      return {birds:f.birds,wind:f.wind.value.y,grass:f.grass.length,trees:f.trees.length,
        shade:e[4],fx:f.n,stats:g.renderer.info.render.calls,
        gl:g.renderer.getContext().getError()};
    },{time,label});
    states[label]=state;console.log(label,state);
    assert.equal(state.gl,0);assert.deepEqual(errors,[]);
    if(process.env.SHOTS)await page.screenshot({path:'logs/breeze-'+label+'.png'});
  }
  assert.ok(states.day.birds&&states.day.grass>0&&states.day.trees>0);
  assert.ok(!states.night.birds&&!states.rain.birds&&!states.still.birds);
  assert.ok(states.rain.wind>states.day.wind&&states.still.wind===0);
  assert.ok(states.day.shade>0&&states.night.shade<0);
  await page.evaluate(()=>{
    const a=s.stage.atmosphere,f=a.field,p=g.player,start=s.land.trees.length;
    const before=f.grass.map(o=>o.x);
    f.neighborhood({x:p.x+48,z:p.z+32});f.neighborhood(p);
    if(JSON.stringify(before)!==JSON.stringify(f.grass.map(o=>o.x))||s.land.trees.length!==start)throw Error('草地或碰撞变化');
    g.reducedMotion=false;a.time=2.7;
    g.enemies.push({x:p.x+2,z:p.z,inView:true});a.update(g,0);
    if(f.birds)throw Error('近战仍有鸟群');
  });
}finally{await browser.close();}
