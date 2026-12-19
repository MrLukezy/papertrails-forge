// 用触屏从灯灵出发，验证引路、书签和守灯。按需指定 GUIDE_URL 测本机源码。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const resize=(width,height)=>page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await resize(390,844);
  const url=process.env.GUIDE_URL||pathToFileURL('dist/papertrails.html').href;
  await page.goto(url+'?test=1&chapter=1');
  const start=async()=>{
    await page.waitForFunction('window.__ready');
    await page.evaluate(()=>{
      const g=window.g=__pt.game();
      cancelAnimationFrame(g.raf);g.start(0,true);
      window.s=g.story;window.p=g.player;
      const paint=g.renderer.render.bind(g.renderer);
      window.render=()=>paint(g.scene,g.camera);
      g.renderer.render=()=>{};
      window.step=frames=>{
        for(let i=0;i<frames;i++){
          if(s.talk||g.state!=='play')throw Error('提示不应暂停游戏');
          g.step(1/30);
        }
        g.updateHud();
      };
      window.place=(o,x=0,z=0)=>{
        Object.assign(p,{x:o.x+x,z:o.z+z,prevX:o.x+x,prevZ:o.z+z});
        step(3);
      };
    });
  };
  const shot=async name=>{
    if(!process.env.SHOTS)return;
    mkdirSync('logs',{recursive:true});
    await page.evaluate(()=>render());
    await page.screenshot({path:'logs/guide-'+name+'.png'});
  };
  const verify=async(id,phrase)=>{
    const result=await page.evaluate(()=>{
      const tip=document.getElementById('trail-hint'),gift=document.getElementById('trail-gift');
      const box=tip.getBoundingClientRect(),map=document.getElementById('trail-map').getBoundingClientRect();
      return [s.tip,tip.getAttribute('aria-label'),box.width>0&&box.height>0&&box.left>=0&&
        (box.right<=map.left||box.top>=map.bottom)&&box.bottom<innerHeight*.5&&
        (gift.hidden||gift.getBoundingClientRect().right<=box.left)];
    });
    assert.equal(result[0],id);assert.match(result[1],phrase);assert.ok(result[2],'提示与书签、地图或主角重叠 '+id);
  };
  const smallScreens=async(name,label,phrase)=>{
    for(const [w,h] of [[320,568],[568,320],[844,390],[390,844]]){
      await resize(w,h);await page.evaluate(()=>{g.resize();step(2);});
      await verify(name,phrase);await shot(name+'-'+w);
      assert.equal(await page.evaluate(()=>s.lampMark?.label),label,'横竖屏保留灯标记 '+name+' '+w);
    }
  };
  await start();
  await page.evaluate(()=>{s.seed=14567;s.enter(1);});
  while(await page.evaluate(()=>!!s.talk))await page.tap('#lantern-talk button');
  await page.evaluate(()=>step(30));
  await verify('flies',/跟着萤火虫走/);await shot('flies');
  await verify('flies',/左侧拖动.*自动/);
  assert.ok(await page.evaluate(()=>s.stage.pointer.visible&&s.warning?.visible));
  await page.evaluate(()=>{
    for(let i=0;i<500&&!s.rewards.length;i++)step(1);
    if(g.rogue.level!==2||s.rewards[0]!==0)throw Error('首杀祝福缺失');
  });
  await verify('blessing',/选祝福/);await shot('blessing');
  await page.tap('#trail-map');
  assert.equal(await page.$eval('#trail-hint',el=>el.offsetWidth),0);
  await page.tap('#trail-map');
  await page.tap('#trail-gift');
  assert.equal(await page.evaluate(()=>g.state),'pick');
  await page.tap('#upgrade-list .up-card');
  assert.ok(await page.evaluate(()=>s.learned.has('blessing')&&document.getElementById('trail-hint').hidden));
  await page.reload();await start();
  assert.ok(await page.evaluate(()=>{
    s.bankLevels(1);step(14);
    return !s.tip&&s.learned.has('flies')&&s.learned.has('blessing');
  }),'重进后重复提示');
  assert.ok(await page.evaluate(()=>s.glint>0&&document.getElementById('trail-gift').style.getPropertyValue('--glint')));
  await shot('remind');
  await page.evaluate(()=>step(24));
  assert.equal(await page.evaluate(()=>s.glint),0);
  await page.evaluate(()=>{s.rewards.push(1);s.enter(2);step(20);});
  await verify('lamps',/走近.*守.*灯/);await shot('lamps');
  await page.evaluate(()=>place(s.land.gate,0,3));
  await verify('life',/耐久/);await shot('first');
  assert.ok(await page.evaluate(()=>s.encounter?.id==='first'&&s.guardTarget===s.sites[0]&&s.lampMark?.label==='100%'));
  await page.evaluate(()=>{
    s.warning=s.encounter=null;
    step(3);
    if(s.lampMark?.label!=='靠近点亮')throw Error('清场后提示不匹配');
    place(s.land.gate);step(15);
    place(s.land.field,2,2);
  });
  await verify('block',/青线.*扑灯蜓/);await shot('second');
  assert.ok(await page.evaluate(()=>s.guardTarget===s.sites[1]&&s.encounter?.id==='second'));
  await smallScreens('block','100%',/青线/);
  await page.evaluate(()=>{
    s.warning=s.encounter=null;
    place(s.land.field);step(15);
    place(s.land.end,0,3);
    s.durability=76;step(4);
  });
  await shot('third');
  assert.ok(await page.evaluate(()=>s.guardTarget===s.sites[2]&&s.lampMark?.label==='76%'&&!s.tip));
  await page.evaluate(()=>{s.enter(2);step(10);place(s.land.gate,0,3);});
  assert.ok(await page.evaluate(()=>!s.tip&&s.lampMark?.label==='100%'),'重进保留灯标记，收起一次性引导');
  await page.evaluate(()=>{s.enter(1);g.reducedMotion=true;s.learned.clear();step(5);});
  await verify('blessing',/选祝福/);
  assert.ok(await page.evaluate(()=>!document.querySelector('#trail-hint').getAnimations().length));
  await page.tap('#trail-hint');
  assert.equal(await page.evaluate(()=>g.state),'pick','提示纸签应能点击');
  await page.tap('#upgrade-list .up-card');
  await page.tap('#upgrade-list .up-card');
  assert.equal(await page.evaluate(()=>g.state),'play');
  await page.evaluate(()=>{s.enter(8);s.leg=2;place(s.land.end,0,3);});
  await verify('repair',/修灯.*3秒/);await shot('repair');
  assert.ok(await page.evaluate(()=>s.items[2].visible));
  await smallScreens('repair','100%',/修灯/);
  await page.evaluate(()=>{s.warning=s.encounter=null;s.count=1;s.repair=3;step(2);});
  assert.ok(await page.evaluate(()=>s.lampMark?.label==='靠近点亮'));
  await page.evaluate(()=>{s.enter(10);s.leg=2;place(s.land.end,0,3);});
  await verify('beast',/街灯兽.*回灯圈/);
  await page.evaluate(()=>{
    s.warning=null;s.boss({x:s.center.x+3,z:s.center.z-3});s.leader.diving=true;
    s.flank={x:s.center.x+3,z:s.center.z-3};s.attack=3.6;step(3);
  });
  await shot('beast');
  await smallScreens('beast','回灯圈',/街灯兽/);
  await page.evaluate(()=>{s.leader.dead=true;step(1);});
  assert.ok(await page.evaluate(()=>!s.tip&&!s.lampMark&&!s.items[2].visible));
  // 走新存档入口，避免在团聚过场中强行换页。
  await page.evaluate(()=>{
    localStorage.removeItem('papertrails.yindeng.1');
    localStorage.removeItem('papertrails.yindeng.hints.1');
  });
  await page.goto(url+'?test=1');await start();
  assert.ok(await page.evaluate(()=>!s.page&&!s.tip&&document.getElementById('trail-lamp').hidden));
  await page.evaluate(()=>{while(s.talk)s.nextLine();g.reducedMotion=false;step(38);});
  await verify('mountain',/左侧向上拖动.*自动攻击/);await shot('mountain');
  await page.tap('#roll-btn');await page.evaluate(()=>step(2));
  assert.ok(await page.evaluate(()=>g.rollCd>0&&!s.skillGuide&&!s.learned.has('roll')),'序章技能不计入第一册教学');
  await page.evaluate(()=>{
    s.seed=14567;s.enter(1);while(s.talk)s.nextLine();
    s.leg=1;s.destination=s.sites[1];
    step(35);
  });
  await page.tap('#crane-btn');await page.evaluate(()=>step(2));
  assert.ok(await page.evaluate(()=>!s.learned.has('crane')&&!g.craneCd),'没有目标时保留教学');
  if(process.env.SHOTS)await page.waitForFunction(()=>!document.querySelector('#prompt.on'));
  await page.evaluate(()=>{
    window.foe=s.spawn('slime',p.x+2.4,p.z-1.8);
    Object.assign(foe,{skin:'cap',hp:1000,maxHp:1000,cool:99,stun:15});
    g.autofireT=99;step(9);
  });
  const focus=async id=>{
    assert.deepEqual(await page.evaluate(()=>[s.skillGuide,...Array.from(document.querySelectorAll('.learn'),b=>b.id)]),[id,id+'-btn']);
    await shot('skill-'+id);
  };
  await focus('roll');
  await page.tap('#roll-btn');await page.evaluate(()=>{step(54);place(foe,-2.4,1.8);});
  await focus('crane');
  await page.keyboard.press('k');await page.evaluate(()=>{step(54);place(foe,-2.4,1.8);});
  await focus('light');
  await page.tap('#light-btn');await page.evaluate(()=>step(6));
  assert.ok(await page.evaluate(()=>!s.skillGuide&&['light','crane','roll'].every(id=>s.learned.has(id))));
  await page.reload();await start();
  assert.ok(await page.evaluate(()=>['light','crane','roll'].every(id=>s.learned.has(id))),'技能教学应记入本机');
  await page.evaluate(()=>{
    localStorage.removeItem('papertrails.yindeng.1');
    localStorage.removeItem('papertrails.yindeng.hints.1');
  });
  await page.setViewport({width:1024,height:650,isMobile:false,hasTouch:false});
  await page.goto(url+'?test=1');await start();
  await page.evaluate(()=>{while(s.talk)s.nextLine();step(36);});
  await verify('mountain',/按 W/);
  await page.keyboard.down('w');
  assert.ok(await page.evaluate(()=>{const before=p.z;step(30);return p.z<before&&!s.skillGuide;}));
  await page.keyboard.up('w');
  await page.evaluate(()=>{
    s.seed=14567;s.enter(1);while(s.talk)s.nextLine();step(28);
  });
  await verify('flies',/WASD/);
  await page.evaluate(()=>{
    for(let i=0;i<300&&!s.skillGuide;i++)step(1);
  });
  assert.equal(await page.evaluate(()=>s.skillGuide),'roll');
  await shot('keyboard');
  await page.keyboard.press('j');
  assert.ok(await page.evaluate(()=>{step(4);return !!g.rollCd&&s.learned.has('roll')&&!s.skillGuide;}));
  assert.deepEqual(errors,[]);
  console.log('引导通过 · 序章走位、萤火虫、首次祝福与微光、三种技能、三盏守灯、修灯与街灯兽、书签续读、横竖屏与减弱动态');
}finally{await browser.close();}
