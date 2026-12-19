// 以真实浏览器的音频时钟渲染主线场景，独立于游戏存档和设备音量。
import puppeteer from 'puppeteer-core';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {cueFor} from '../js/lantern-music.js';

function cue(story,state='play',enemies=[]){
  return cueFor({musicOn:true,story,state,enemies});
}
assert.equal(cue({page:0,t:40,tide:{progress:0}}),'tension','停在山脚不提前升温');
assert.equal(cue({page:0,leader:{},cut:{cue:2}}),'memory');
assert.equal(cue({page:1,leg:0,talk:{}}),'joy');
assert.equal(cue({page:1,leg:1,talk:{scene:[]}}),'joy');
assert.equal(cue({page:1,leg:2,encounter:{}}),'battle');
assert.equal(cue({page:2},'play',[{}]),'battle');
assert.equal(cue({page:2},'play',[{resting:true},{dead:true}]),'woods');
assert.equal(cue({page:2,warning:{visible:true},sheltered:true},'play',[{}]),'joy');
assert.equal(cue({page:3,talk:{}}),'memory');
assert.equal(cue({page:7}),'joy');
assert.equal(cue({page:10,leader:{dead:true}},'leaf'),'dawn');
assert.equal(cue({page:10,reunion:true,talk:{scene:[]},sheltered:true}),'dawn');
assert.equal(cue({page:10,leader:{}},'leaf'),'memory');
assert.equal(cue({page:4},'pick'),'joy');
assert.equal(cue({page:4},'pause'),null);
const {outputFiles}=await build({stdin:{contents:"export {AudioSys} from './js/audio.js';export {RiverSound} from './js/lantern-river.js';",resolveDir:process.cwd()},bundle:true,write:false,
  platform:'browser',format:'iife',globalName:'musicTest',target:'es2018'});
const browser=await puppeteer.launch({headless:true,
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>{throw e});
  await page.addScriptTag({content:outputFiles[0].text});
  const demo=process.argv.includes('--demo'),combat=process.argv.includes('--mix');
  const rendered=await page.evaluate(async (demo,combat)=>{
    const {AudioSys}=musicTest,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const game={musicOn:true,state:'play',enemies:[],player:{x:0,z:1}};
    const audio=new AudioSys(game);
    audio.ensure();audio.startMusic();
    // 与 Game.start 相同，故事在音乐启动后、首个计时器回调前挂载。
    game.story={page:0,talk:{}};
    await wait(200);
    const start=audio.score.cue;
    game.hidden=true;
    await wait(140);
    const hidden=audio.score.cue;
    audio.stopMusic();await audio.actx.close();game.hidden=false;
    const land={river:0,riverAt:x=>x*.1},meadowElite={};
    const scenes=[
      [0,'home',{page:0,talk:{}}],[4,'tension',{page:0,tide:{progress:.2}}],
      [8,'battle',{page:0,tide:{progress:.76}}],[11,'battle',{page:0,tide:{progress:.9}}],
      [13,'shadow',{page:0,leader:{}}],[17,'eclipse',{page:0,cut:{cue:0}}],
      [19.57,'memory',{page:0,cut:{cue:2}}],[23,'memory',{page:0,cut:{cue:2}}],
      [26,'joy',{page:1,leg:0,talk:{}}],[31,'woods',{page:2,land}],[36,'tension',{page:2,land,warning:{visible:true}}],
      [38,'battle',{page:2,land,encounter:{},meadowElite}],[39,'battle',{page:2,land,encounter:{},meadowElite,warning:{visible:true}}],
      [42,'dawn',{page:10,ending:true}],[47,null,{page:10,ending:true}]
    ];
    const rate=24000,duration=48,ac=new OfflineAudioContext(1,rate*duration,rate);
    const mix=new AudioSys(game);
    mix.actx=ac;mix.master=ac.createGain();mix.master.gain.value=.48;mix.master.connect(ac.destination);
    game.story=scenes[0][2];
    mix.startMusic();
    await wait(60);
    // 离线渲染时由下面的 suspend 精确控制音频时钟。
    clearTimeout(mix.timer);
    const score=mix.score;
    const stops=Array.from({length:duration*10-1},(_,i)=>ac.suspend((i+1)*.1));
    const output=ac.startRendering();
    let index=0,voices=0,nearGate=false,stream=null;
    const heard=new Set();
    for(const stop of stops){
      await stop;
      const time=ac.currentTime;
      if(index+1<scenes.length&&time>=scenes[index+1][0]-.001){
        index++;game.story=scenes[index][2];
        if(!scenes[index][1])game.musicOn=false;
      }
      game.player.z=Math.max(1,12-(time-31)*4);
      score.update(game);
      if(score.river.node){
        stream??=score.river.node;
        if(stream!==score.river.node)throw Error('靠岸切曲时水流重启');
      }
      if(time>34&&time<41.9&&!score.river.node)throw Error('桥边水声缺失');
      if(index===12&&(!score.fierce||score.index<4))throw Error('精英鼓点未延续');
      if(combat&&((time>=4&&time<17)||(time>=38&&time<42))){
        // 压力段沿用真实音效并发上限。每秒十次击打，穿插重击、挥动、雷声和燃灯。
        const n=Math.round(time*10);
        mix.sfx(n%4?'hit':'crit');
        if(n%3===0)mix.sfx('swing');
        if(n%14===0)mix.sfx('thunder');
        if(n%37===0)mix.sfx('charge');
        if(n%37===5)mix.sfx('seal');
        if(n%22===0)mix.sfx('hurt');
      }
      if(score.cue!==scenes[index][1])throw Error('配乐切换错误 '+time+' '+score.cue);
      if(score.cue)heard.add(score.cue);
      if(index===3)nearGate=score.nearGate;
      voices=Math.max(voices,score.voices.length);
      await ac.resume();
    }
    const data=(await output).getChannelData(0);
    function rms(begin,end,src=data){
      let total=0;
      const samples=src.subarray(Math.floor(begin*rate),Math.floor(end*rate));
      for(const v of samples)total+=v*v;
      return Math.sqrt(total/samples.length);
    }
    let peak=0;
    for(const v of data)peak=Math.max(peak,Math.abs(v));
    const levels=scenes.slice(0,-1).map(([t,name],i)=>[name,rms(t+.13,scenes[i+1][0])]);
    // 水声单轨渲染。岸边、走上桥、战斗、远离河流以及暂停都经过实际音量包络。
    const riverAC=new OfflineAudioContext(1,rate*6,rate),master=riverAC.createGain();
    master.gain.value=.48;master.connect(riverAC.destination);
    const river=new musicTest.RiverSound(riverAC,master);
    const bank={story:{page:1,land},state:'play',player:{x:10,z:8}};
    const changes=[1,2,3,4,5].map(t=>riverAC.suspend(t));
    river.update(bank,'woods');
    const water=riverAC.startRendering();
    for(const [i,z] of [1,1,17,1,1].entries()){
      await changes[i];bank.player.z=z;
      if(i===4)bank.state='pause';
      river.update(bank,i===1?'battle':'woods');await riverAC.resume();
    }
    const samples=(await water).getChannelData(0);
    const streamLevels=Array.from({length:6},(_,i)=>rms(i+.5,i+.98,samples));
    let encoded='';
    if(demo){
      const bytes=new Uint8Array(Int16Array.from(data,v=>Math.round(v*32767)).buffer);
      for(let i=0;i<bytes.length;i+=8192)encoded+=String.fromCharCode(...bytes.subarray(i,i+8192));
      encoded=btoa(encoded);
    }
    return {start,hidden,heard:heard.size,nearGate,levels,peak,voices,off:rms(47.2,48),encoded,rate,streamLevels};
  },demo,combat);
  const {encoded,rate,levels,...metrics}=rendered;
  console.log(metrics,levels.map(([name,v])=>name+' '+v.toFixed(3)).join(', '));
  assert.equal(metrics.start,'home');
  assert.equal(metrics.hidden,null);
  assert.equal(metrics.heard,9);
  assert.ok(metrics.nearGate);
  assert.equal(metrics.off,0);
  const [bank,bridge,fighting,far,back,pause]=metrics.streamLevels;
  assert.ok(bridge>.015&&bridge<.04&&bank>0&&bank<bridge*.65&&fighting>0&&fighting<bridge*.6&&back>.015);
  assert.equal(far,0);assert.equal(pause,0);
  assert.ok(levels[12][1]>levels[9][1]*1.15,'接敌鼓点能量应高于河岸探索');
  // 单独配乐要留出战斗音效的余量，合并后检查完整输出是否削波。
  assert.ok(metrics.peak>.09&&metrics.peak<(combat?1:.7)&&metrics.voices<18);
  for(const [name,value] of levels)assert.ok(value>.004&&value<(combat?.2:.14),name+' '+value);
  if(demo){
    const pcm=Buffer.from(encoded,'base64'),header=Buffer.alloc(44);
    header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);
    header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);
    header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
    header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);
    header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
    header.write('data',36);header.writeUInt32LE(pcm.length,40);
    mkdirSync('logs',{recursive:true});
    writeFileSync(combat?'logs/lantern-combat-mix.wav':'logs/lantern-music.wav',Buffer.concat([header,pcm]));
  }
  console.log('PASS Chrome · 9 story cues, river proximity, combat continuity, mix levels, hide and mute');
  if(process.env.PT_URL){
    await page.goto(process.env.PT_URL+'?test=1&chapter=1');
    await page.waitForFunction('window.__ready');
    const states=await page.evaluate(async()=>{
      const g=__pt.game(),wait=()=>new Promise(resolve=>setTimeout(resolve,190));
      cancelAnimationFrame(g.raf);g.start(0,true);
      const b=g.story;
      b.seed=14567;b.enter(1);while(b.talk)b.nextLine();
      const x=b.land.crossings[2],z=b.land.riverAt(x);
      Object.assign(g.player,{x,z});
      await wait();
      const {score}=g.audio,river=score.river,buffer=river.buffer;
      const snapshot=()=>[!!score.cue,!!river.node];
      const result=[snapshot()];
      g.togglePause();await wait();result.push(snapshot());
      g.toggleMusic();g.togglePause();await wait();result.push(snapshot());
      g.toggleMusic();await wait();result.push(snapshot());
      g.player.z=z-18;await wait();result.push(snapshot());
      g.player.z=z;await wait();result.push(snapshot());
      if(buffer!==river.buffer)throw Error('重复生成水声');
      g.stopMusic();result.push(snapshot());
      return result;
    });
    const on=[true,true],off=[false,false];
    assert.deepEqual(states,[on,off,off,on,[true,false],on,off]);
    console.log('PASS Chrome · in-game bridge, pause, audio toggle, distance, stop');
  }
}finally{await browser.close()}
