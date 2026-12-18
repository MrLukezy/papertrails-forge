import puppeteer from 'puppeteer-core';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const reference=process.argv.includes('--reference');
  if(reference)mkdirSync('docs/images/profile',{recursive:true});
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-600));});
  const shot=async name=>{
    const card=reference&&['boy','info','blessings'].includes(name);
    if(!process.env.SHOTS&&!card)return;
    await page.evaluate(()=>draw());
    if(process.env.SHOTS){
      mkdirSync('logs',{recursive:true});
      await page.screenshot({path:'logs/profile-'+name+'.png'});
    }
    if(card)await page.screenshot({path:'docs/images/profile/'+name+'.webp',type:'webp',
      quality:90,captureBeyondViewport:false,clip:{x:0,y:119,width:390,height:606}});
  };
  const viewport=(width,height)=>page.setViewport({width,height,isMobile:true,hasTouch:true});
  const check=async(fn,label)=>assert.ok(await page.evaluate(fn),label);
  await viewport(390,844);
  await page.goto(pathToFileURL(process.env.PROFILE_HTML||'dist/papertrails.html')+'?test=1');
  await page.waitForFunction('window.__ready');
  await page.evaluate(()=>{
    const g=window.g=__pt.game();
    cancelAnimationFrame(g.raf);
    g.start(0,true);
    window.b=g.story;
    b.enter(0);
    const render=g.renderer.render.bind(g.renderer);
    window.draw=()=>render(g.scene,g.camera);
    g.renderer.render=()=>{};
    window.getModel=()=>document.getElementById('profile').model;
    window.advance=()=>{for(let i=0;i<30;i++)g.step(1/30)};
    window.begin=()=>{
      while(b.talk)b.nextLine();
      advance();g.updateHud();draw();
    };
  });
  await page.keyboard.press('c');
  await check(()=>b.talk&&g.state==='play'&&!getModel(),'dialogue owns input');
  await page.evaluate(()=>begin());
  await shot('intro');
  await page.tap('#intro-profile-btn');
  await check(()=>g.state==='profile'&&getModel().name==='阿绫'&&getModel().gear.every(row=>row[2]),'prologue portrait');
  await shot('mother');
  await page.tap('#profile-gear');
  await check(()=>getModel().tab===1&&getModel().pages>1,'prologue gear');
  await shot('equipment');
  await page.tap('#profile-next');
  await check(()=>getModel().page===1,'next blessings');
  await page.tap('#profile-prev');
  await check(()=>getModel().page===0,'previous blessings');
  await page.tap('#profile-info');
  await shot('mountain');
  await check(()=>getModel().tab===2&&getModel().info.goal.includes('流萤'),'prologue route');
  await page.tap('#profile-close');
  await page.evaluate(()=>{b.seed=14567;b.enter(1);begin();});
  await shot('field');
  const fieldControls=()=>check(()=>{
    const map=document.getElementById('trail-map');
    const controls=['profile-btn','pause-btn','trail-map','light-btn','roll-btn','crane-btn','pot-heal','pot-swift','pot-fury'];
    return [map.querySelector('b'),map.querySelector('span')].every(t=>t.scrollWidth<=map.clientWidth)&&
      controls.every(id=>{
        const btn=document.getElementById(id),r=btn.getBoundingClientRect();
        return r.width>=44&&r.height>=44&&r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
          btn.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
  },'field controls stay visible and reachable');
  await fieldControls();
  await check(()=>{
    const map=document.querySelector('#trail-map canvas');
    return map.clientWidth>=64&&map.clientWidth<=80&&b.warning?.visible&&!b.warningLayer.hidden;
  },'compact chart with incoming warning');
  await page.tap('#profile-btn');
  await check(()=>{
    const m=getModel(),s=g.rogue.stats,t=b.t;
    const snapshot=[g.time,b.t,g.player.hp,g.lightCd,g.craneCd,g.rollCd];
    advance();
    return g.state==='profile'&&m.name==='阿拾'&&m.tab===0&&m.hp===g.player.hp&&m.xp===g.rogue.xp&&
      Number(m.stats[1][1])===Number((1/s.cd).toFixed(2))&&Number(m.stats[2][1])===Number(s.range.toFixed(2))&&
      [g.time,b.t,g.player.hp,g.lightCd,g.craneCd,g.rollCd].every((v,i)=>v===snapshot[i]);
  },'current values and suspended simulation');
  await shot('boy');
  await page.keyboard.press('i');
  await check(()=>!getModel().info.now.startsWith(getModel().info.goal),'do not repeat first objective');
  await shot('info');
  await page.keyboard.press('ArrowLeft');
  await check(()=>getModel().tab===1,'keyboard switch');
  await shot('unarmed');
  await viewport(320,568);
  await page.tap('#profile-info');
  await shot('small');
  await viewport(844,390);
  await page.tap('#profile-stats');
  await shot('wide');
  await page.keyboard.press('Escape');
  await check(()=>{
    const before=b.t;advance();
    return g.state==='play'&&b.t>before&&!getModel();
  },'continue after escape');
  await fieldControls();
  await page.evaluate(()=>{
    b.gear.armor=g.rogue.equipped.armor={name:'旧灯纸',slot:'armor',hp:1};
    g.rogue.taken={focus:1,multi:1,haste:1,crit:1,edge:1};
    b.build={...g.rogue.taken};b.stats();g.syncHearts();
    b.bankLevels(2);g.updateHud();draw();
  });
  await page.keyboard.press('b');
  await check(()=>{
    const m=getModel();
    return m.gear[1][1]==='旧灯纸'&&m.gifts.length===5&&m.skill.includes('3 次')&&m.pending===2;
  },'refresh stats and preserve pending rewards');
  await shot('wide-gear');
  await viewport(390,844);
  await shot('blessings');
  await page.tap('#profile-resume');
  await check(()=>g.state==='play'&&b.rewards.length===2,'close without claiming rewards');
  await page.tap('#trail-map');
  await page.keyboard.press('i');
  await check(()=>g.state==='route'&&!getModel(),'do not displace map');
  await check(()=>{
    const chart=document.getElementById('trail-map').getBoundingClientRect();
    return chart.width>innerWidth*.75&&chart.left>=0&&chart.top>=0&&chart.right<=innerWidth&&chart.bottom<=innerHeight;
  },'expanded chart fits the screen');
  await page.keyboard.press('Escape');
  await page.tap('#pause-btn');
  await page.keyboard.press('c');
  await check(()=>g.state==='pause'&&!getModel(),'preserve original pause');
  await check(()=>!document.getElementById('panel-bottom').offsetHeight,'pause hides the controls');
  await page.keyboard.press('Escape');
  await page.keyboard.press('i');
  await check(()=>g.state==='profile'&&getModel().tab===2,'open information directly');
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await check(()=>g.state==='profile'&&!g.stick.active,'focus loss keeps page open');
  await page.keyboard.press('i');
  await check(()=>g.state==='play'&&!getModel(),'shortcut resumes');
  await page.evaluate(()=>{
    b.encounter={id:'lesson',arrived:3,total:7};
    b.head.querySelector('p').textContent='赤伞 · 离开红圈';
    g.rogue.buffs.fury=3;
  });
  await page.keyboard.press('i');
  await check(()=>{
    const m=getModel();
    return m.info.goal.includes('林间赤伞')&&m.info.goal.includes('3 / 7')&&m.info.now==='赤伞 · 离开红圈'&&m.stats[0][1]===Math.round(1.5*g.rogue.stats.dmg);
  },'encounter progression and damage buff');
  assert.deepEqual(errors,[]);
  console.log('PROFILE PASS · 2 heroes, stats, gear and blessings, controls, focus, keyboard and touch');
}finally{await browser.close();}
