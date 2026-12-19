// 用手机触控验收首页、收录、暂停返回和同一实例的多次重进。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
try{
  const p=await browser.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const wait=fn=>p.waitForFunction(fn,{timeout:12000});
  const tap=async id=>{await p.waitForSelector('#'+id,{visible:true,timeout:5000});await p.tap('#'+id);};
  const snap=async name=>{
    if(!process.env.SHOTS)return;
    mkdirSync('logs',{recursive:true});
    await p.screenshot({path:'logs/reader-'+name+'.png'});
  };
  const resize=(width,height)=>p.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await resize(390,844);
  await p.goto((process.env.LIBRARY_URL||pathToFileURL('dist/papertrails.html').href)+'?test=1');
  const ready=async()=>{
    await wait(()=>window.__ready);
    await p.evaluate(()=>{
      window.g=__pt.game();window.cover=document.getElementById('title').model;
      window.names=i=>g.records.pages(i).map(x=>x.name);
    });
  };
  await ready();
  for(let i=0;i<3;i++){
    await tap('volume-'+i);
    assert.deepEqual(await p.evaluate(()=>cover.library.pages),[]);
  }
  await snap('empty');await tap('reader-close');
  const open=async i=>{
    await tap('shelf');await tap('page-'+i);
    await wait(()=>g.book.near);
    assert.equal(await p.evaluate(()=>g.book.index),i);
    await tap(i<0?'prologue-btn':'start-btn');await wait(()=>g.story?.stage);
  };
  const back=async()=>{
    await p.tap(await p.evaluate(()=>g.story.page?'#pause-btn':'#lantern-head button'));
    await wait(()=>g.state==='pause');
    await snap('pause');
    await tap('return-book');await wait(()=>g.state==='title');
    assert.ok(await p.evaluate(()=>!g.story&&!g.enemies.length&&document.body.classList.contains('in-book')));
  };
  await open(-1);
  assert.deepEqual(await p.evaluate(()=>names(0)),['阿绫','阿笺']);
  await p.evaluate(()=>{
    // 演出跑完直接走正常的序章结尾，随后在草甸用正式战斗逻辑拿到第一次祝福。
    while(g.story.talk)g.story.nextLine();
    g.story.seed=14567;g.story.finishPrologue();
    while(g.story.talk)g.story.nextLine();
    const render=g.renderer.render;g.renderer.render=()=>{};
    try{
      for(let i=0;i<600&&!g.story.rewards.length;i++)g.step(1/30);
    }finally{g.renderer.render=render;}
    if(!g.story.rewards.length)throw Error('未收到首杀祝福');
    g.story.openReward();
  });
  const learned=await p.evaluate(()=>{
    const offered=g.offer.map(u=>u.name);
    if(offered.some(name=>names(2).includes(name)))throw Error('待选祝福被提前收录');
    g.chooseUpgrade(0);
    g.rollPaper();
    return {offered,skills:names(2),monsters:names(1),people:names(0)};
  });
  console.log(learned);
  assert.ok(learned.skills.includes(learned.offered[0])&&learned.skills.includes('纸钉')&&learned.skills.includes('翻滚'));
  assert.ok(learned.monsters.length>0&&!learned.monsters.includes('街灯兽'));
  assert.ok(learned.people.includes('阿拾')&&!learned.people.includes('小狐'));
  await back();await snap('home');
  await tap('volume-0');await snap('mother');
  await p.mouse.move(300,385);await p.mouse.down();await p.mouse.move(60,390,{steps:5});await p.mouse.up();
  await wait(()=>cover.library?.index===1&&!cover.library.turn);
  await snap('sister');
  await tap('reader-next');await wait(()=>!cover.library.turn);await snap('boy');
  await tap('reader-next');await wait(()=>!cover.library.turn);await snap('spirit');
  await tap('reader-list');await snap('catalog');await tap('entry-2');
  assert.equal(await p.evaluate(()=>cover.library.pages[cover.library.index].name),'阿拾');
  await tap('volume-1');await snap('wild');
  await tap('volume-2');await tap('reader-next');await wait(()=>!cover.library.turn);await snap('skill');
  await resize(740,360);await snap('wide');await resize(320,568);await snap('small');await resize(390,844);
  await tap('reader-close');
  await open(0);
  assert.ok(await p.evaluate(()=>g.story.page===1&&!g.story.talk&&Object.keys(g.story.build).length===1));
  assert.deepEqual(await p.evaluate(()=>['lantern-head','trail-map','lantern-talk'].map(id=>document.querySelectorAll('#'+id).length)),[1,1,1]);
  await back();
  await open(-1);assert.equal(await p.evaluate(()=>g.story.page),0);
  await p.evaluate(()=>{while(g.story.talk)g.story.nextLine();});
  await wait(()=>!g.story.launch);
  await back();
  await p.reload();await ready();
  assert.ok(await p.evaluate(name=>names(2).includes(name)&&names(0).includes('阿拾'),learned.offered[0]));
  await open(0);
  assert.equal(await p.evaluate(()=>g.story.page),1,'重温序章保留第一册书签');
  await p.evaluate(()=>{
    g.story.enter(10);
    while(g.story.talk)g.story.nextLine();
    g.story.finish();
  });
  await p.tap('#lantern-leaf button:last-child');
  await wait(()=>g.state==='title');
  assert.ok(await p.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('papertrails.yindeng.1'));
    return s.page===1&&s.art&&!s.build&&names(1).includes('赤伞');
  }),'通册返回保留识灯和图鉴，不能把第十页覆盖到新书签上');
  // 旧书签只应补记已有证据的技能。长目录跨页定位，关闭后回到同一个选关场景。
  await p.evaluate(()=>{
    const build={edge:1,haste:1,multi:1,pierce:1,homing:1,burst:1,crit:1,frost:1,swift:1};
    localStorage.removeItem('papertrails.yindeng.records.1');
    localStorage.setItem('papertrails.yindeng.hints.1',JSON.stringify(['light']));
    localStorage.setItem('papertrails.yindeng.1',JSON.stringify({page:3,build}));
  });
  await p.reload();await ready();await tap('volume-2');
  assert.deepEqual(await p.evaluate(()=>[names(0).length,names(1).length,names(2).length]),[0,0,10]);
  await tap('reader-list');await tap('reader-next');await wait(()=>!cover.library.turn);
  await tap('entry-1');assert.equal(await p.evaluate(()=>cover.library.pages[cover.library.index].name),'燃灯');
  await tap('reader-close');
  assert.deepEqual(errors,[]);
  console.log('PASS 空册、实遇收录、手势翻册、暂停返回、重温与重载续读');
}finally{await browser.close();}
