// 用游戏的音源、混音和并发限制离线渲染一段试听，检查音频输出与峰值。
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const browser=await puppeteer.launch({
  executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true
});
try {
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:8806/health');
  const result=await page.evaluate(async()=>{
    const {AudioSys}=await import('/js/audio.js');
    const sampleRate=48000;
    const ac=new OfflineAudioContext(1,sampleRate*9,sampleRate);
    const game={hidden:false,chain:0};
    const audio=new AudioSys(game);
    audio.actx=ac;
    audio.master=ac.createGain();
    audio.master.gain.value=.48;
    audio.master.connect(ac.destination);
    const events=[
      [.08,'swing'],[.21,'hit'],[.52,'swing'],[.65,'hit'],[1,'swing'],[1.13,'crit','kill'],
      [1.52,'swing'],[1.66,'burst','kill'],[2.01,'kill'],[2.33,'kill'],[2.61,'chain','kill'],
      [3.42,'roar'],[4.22,'warn'],[4.78,'charge'],[5.14,'slam'],
      [5.81,'seal','crit'],[6.46,'ward'],[7.10,'swing'],[7.21,'crit','bossdie']
    ];
    let maxVoices=0;
    const stops=events.map(([t])=>ac.suspend(t));
    const output=ac.startRendering();
    for(let i=0;i<stops.length;i++){
      await stops[i];
      for(const name of events[i].slice(1)){
        if(name==='kill')game.chain++;
        audio.sfx(name);
      }
      maxVoices=Math.max(maxVoices,audio.voices.length);
      await ac.resume();
    }
    const pcm=(await output).getChannelData(0);
    const samples=new Int16Array(pcm.length);
    let peak=0,power=0;
    for(let i=0;i<pcm.length;i++){
      const v=pcm[i];
      peak=Math.max(peak,Math.abs(v));power+=v*v;
      samples[i]=Math.round(Math.min(1,Math.max(-1,v))*32767);
    }
    const bytes=new Uint8Array(samples.buffer);
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {encoded:btoa(raw),sampleRate,peak,rms:Math.sqrt(power/pcm.length),maxVoices,buffers:audio.cache.size,expected:new Set(events.flatMap(event=>event.slice(1))).size};
  });
  const {encoded,sampleRate,...metrics}=result;
  console.log(metrics);
  assert.ok(metrics.peak>.1 && metrics.peak<1 && metrics.rms>.01);
  assert.ok(metrics.maxVoices<=13 && metrics.buffers===metrics.expected);
  const pcm=Buffer.from(encoded,'base64');
  const wav=Buffer.alloc(44);
  wav.write('RIFF');wav.writeUInt32LE(36+pcm.length,4);
  wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(pcm.length,40);
  fs.mkdirSync('logs',{recursive:true});
  fs.writeFileSync('logs/battle-sfx.wav',Buffer.concat([wav,pcm]));
  console.log('AUDIO TEST: PASS');
} finally {await browser.close();}
