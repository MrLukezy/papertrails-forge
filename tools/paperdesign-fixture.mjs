// 先运行 node tools/build-paperdesign.mjs。页面、配置和所有测试写入均限于本机临时站点。
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {copyFileSync,createReadStream,mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {createServer,request} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';

const dist=fileURLToPath(new URL('../dist/paperdesign/',import.meta.url));

export async function runPaperdesign(test,{bookOnly=false,query='?test=1'}={}){
  const tmp=resolve(tmpdir()),root=mkdtempSync(join(tmp,'paperdesign-web-'));
  const token=randomBytes(24).toString('hex');
  const levels=join(root,'levels');
  const config=n=>join(levels,n+'.json');
  const settings=n=>JSON.parse(readFileSync(config(n),'utf8'));
  const prefix='/paperdesign/',errors=[],requests=[];
  let child,browser,host;

  async function start(){
    mkdirSync(levels);
    for(let n=0;n<=10;n++)copyFileSync(join(dist,'levels',n+'.json'),config(n));
    child=spawn(process.execPath,[join(dist,'server','paperdesign.mjs')],{
      cwd:root,windowsHide:true,env:{...process.env,PORT:'0',BOOK_ONLY:bookOnly?'1':'0',PAPERDESIGN_TOKEN:token,
        CONFIG_DIR:levels,DATA_DIR:join(root,'data')}
    });
    child.stderr.on('data',s=>errors.push(String(s)));
    const [line]=await once(child.stdout,'data',{signal:AbortSignal.timeout(6000)});
    const api=String(line).trim();
    assert.match(api,/^http:\/\/127\.0\.0\.1:\d+$/);
    host=createServer((req,res)=>{
      const path=req.url.split('?')[0];
      if(path==='/favicon.ico'){res.writeHead(204).end();return;}
      if(!path.startsWith(prefix)){res.writeHead(404).end();return;}
      const file=path.slice(prefix.length)||'index.html';
      if(file.startsWith('api/')){
        const upstream=request(api+'/'+req.url.slice(prefix.length),{method:req.method,headers:req.headers},reply=>{
          if(req.method==='GET')requests.push([file,reply.statusCode,reply.headers['cache-control']]);
          res.writeHead(reply.statusCode,reply.headers);
          reply.pipe(res);
        });
        upstream.on('error',e=>{errors.push(e.message);res.writeHead(502).end();});
        req.pipe(upstream);
        return;
      }
      const type=file==='index.html'?'text/html; charset=utf-8':file==='game.js'?'text/javascript':
        /^assets\/lantern\/[a-z-]+\.webp$/.test(file)?'image/webp':null;
      if(!type){res.writeHead(404).end();return;}
      res.setHeader('Content-Type',type);
      res.setHeader('Cache-Control','no-store');
      createReadStream(join(dist,'public',file)).on('error',()=>res.writeHead(404).end()).pipe(res);
    });
    host.listen(0,'127.0.0.1');
    await once(host,'listening');
    return 'http://127.0.0.1:'+host.address().port+prefix;
  }

  try{
    const base=await start();
    browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args:['--enable-unsafe-swiftshader']});
    const page=await browser.newPage();
    page.on('pageerror',e=>errors.push(e.stack||e.message));
    page.on('response',r=>{
      if(!r.url().startsWith(base))return;
      if(r.fromCache()||r.fromServiceWorker())errors.push('使用缓存 '+r.url());
      if(r.status()>=400&&r.status()!==503)errors.push(r.status()+' '+r.url());
    });
    await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
    // 使用浏览器默认缓存策略。不要用 setCacheEnabled(false) 掩盖加载器回归。
    await page.goto(base+query,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>(window.__ready&&document.getElementById('paper-loading')?.hidden)||
      document.getElementById('paper-loading-retry')?.hidden===false,{timeout:30000});
    assert.deepEqual(await page.evaluate(()=>[window.__ready,window.__PAPERDESIGN_BASE__,window.__pt?.game()?.state]),[true,prefix,'title']);
    assert.ok(await page.evaluate(()=>{
      const images=[...document.querySelectorAll('img[data-file]')];
      return images.length>0&&images.every(img=>img.complete&&img.naturalWidth>0);
    }));
    await page.evaluate(()=>{
      const g=window.g=__pt.game();
      cancelAnimationFrame(g.raf);
      g.renderer.render=()=>{};
    });
    await test({base,errors,requests,token,page,settings,config});
    for(const [,,cache] of requests)assert.match(cache,/no-store/);
    assert.deepEqual(errors,[]);
  }finally{
    await browser?.close();
    host?.close();
    if(child&&child.exitCode===null&&child.signalCode===null){
      const exit=once(child,'exit');child.kill();await exit;
    }
    if(dirname(root)===tmp&&root.startsWith(join(tmp,'paperdesign-web-')))rmSync(root,{recursive:true,force:true});
  }
}
