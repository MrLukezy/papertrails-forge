import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import puppeteer from 'puppeteer-core';
import {build} from 'esbuild';

// 使用与书封相同的样式表验证首屏，不挂载游戏图集，也不发网络请求。
const html=readFileSync('index.html','utf8').split(/<body\b/i)[0];
const script=(await build({entryPoints:['js/lantern-loading.js'],bundle:true,format:'iife',target:'es2018',minify:true,write:false})).outputFiles[0].text;
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await browser.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',q=>requests.push(q.url()));
  const sizes=[[390,844],[1366,820],[844,390],[320,568]];
  for(const [w,h] of sizes){
    await page.goto('about:blank');
    await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:w<h,hasTouch:w<h});
    const still=w===320;
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:still?'reduce':'no-preference'}]);
    await page.setContent(html+'<body class="in-book"><script>'+script+'</script><script>window.paperLoading.show(-1,"拾灯记");</script></body></html>');
    assert.equal(await page.$eval('#paper-loading',e=>getComputedStyle(e).visibility),'visible');
    const shot=async stage=>{
      if(process.env.SHOTS){
        mkdirSync('logs',{recursive:true});
        await page.screenshot({path:'logs/lantern-loading-'+w+'-'+stage+'.png'});
      }
    };
    const gauge=await page.evaluate(async()=>{
      const early=document.querySelector('#paper-loading canvas');
      const initial=early.toDataURL();
      paperLoading.progress(.41,'点亮沿途的灯火');
      await new Promise(r=>setTimeout(r,170));
      return [getComputedStyle(early).visibility,initial!==early.toDataURL(),document.querySelector('#paper-loading [role=progressbar]').getAttribute('aria-valuenow')];
    });
    assert.deepEqual(gauge,['visible',!still,'41']);
    await shot('intro');
    await page.evaluate(()=>{
      window.jobs=0;
      paperLoading.show(9,'风车下的钉匣');
      paperLoading.progress(.999,'读取灯路与来敌');
    });
    assert.equal(await page.$eval('#paper-loading .lp-percent',e=>e.textContent),'99%');
    await shot('page');
    await page.evaluate(()=>paperLoading.error('没有接到灯村的回信。请检查网络连接后再试。',()=>{window.jobs++;paperLoading.show(9,'风车下的钉匣');}));
    await shot('error');
    assert.ok(await page.$eval('#paper-loading-retry',e=>e.getBoundingClientRect().bottom<innerHeight&&getComputedStyle(e).visibility==='visible'));
    if(w<h)await page.tap('#paper-loading-retry');
    else await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>jobs),1);
    assert.equal(await page.evaluate(()=>{
      paperLoading.progress(1,'灯路已亮');
      const progress=document.querySelector('#paper-loading .lp-percent').textContent;
      paperLoading.hide();
      paperLoading.progress(.5,'已过期');
      return document.getElementById('paper-loading').hidden&&progress==='100%'&&document.querySelector('#paper-loading .lp-percent').textContent===progress;
    }),true);
  }
  assert.deepEqual(requests.filter(url=>/^https?:/.test(url)),[]);
  assert.deepEqual(errors,[]);
  console.log('Paper loading pass · no image requests, progress, motion preference, retry button, four viewports');
}finally{await browser.close();}
