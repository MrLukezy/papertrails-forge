// Run the editor against a disposable local API instance, never a live game.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';
import {pageSettings} from '../js/lantern-config.js';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
export async function testEditor(exercise){
  const dir=mkdtempSync(join(tmpdir(),'gm-editor-'));
  const token=randomBytes(32).toString('hex');
  for(let i=0;i<=10;i++)writeFileSync(join(dir,i+'.json'),JSON.stringify(pageSettings(i)));
  const api=spawn(process.execPath,[join(root,'server/paperdesign.mjs')],{windowsHide:true,env:{
    ...process.env,PORT:'0',DATA_DIR:join(dir,'data'),CONFIG_DIR:dir,PAPERDESIGN_TOKEN:token
  }});
  let browser;
  try{
    const [line]=await once(api.stdout,'data',{signal:AbortSignal.timeout(5000)});
    const host=String(line).trim();
    assert.match(host,/^http:\/\/127\.0\.0\.1:\d+$/);
    const base='/paperdesign/',prefix=host+base;
    const put=(path,data)=>fetch(host+'/api/'+path,{method:'PUT',headers:{
      'Content-Type':'application/json',Authorization:'Bearer '+token
    },body:JSON.stringify(data)}).then(r=>{assert.ok(r.ok);return r.json();});
    browser=await puppeteer.launch({
      executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless:true,args:['--enable-unsafe-swiftshader']
    });
    const page=await browser.newPage(),errors=[],requests=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    const flags={broken:false,slow:false,accept:true};
    page.on('dialog',dialog=>flags.accept?dialog.accept():dialog.dismiss());
    await page.setRequestInterception(true);
    page.on('request',async req=>{
      const url=new URL(req.url());
      if(url.protocol==='data:'||url.protocol==='blob:')return req.continue();
      if(!req.url().startsWith(prefix))return req.abort();
      const path=url.pathname.slice(base.length)||'index.html';
      if(path.startsWith('api/')){
        requests.push({path,url:req.url(),auth:!!req.headers().authorization,method:req.method()});
        if(flags.broken)return req.abort();
        if(flags.slow&&path==='api/levels/2')await new Promise(r=>setTimeout(r,450));
        await req.continue({url:host+'/'+path+url.search}).catch(()=>{});
        return;
      }
      if(!/^(index\.html|(?:js|vendor)\/[\w.-]+\.js|assets\/lantern\/[\w.-]+\.webp)$/.test(path))return req.abort();
      const mime=path.endsWith('.js')?'text/javascript':path.endsWith('.webp')?'image/webp':'text/html; charset=utf-8';
      return req.respond({contentType:mime,body:readFileSync(join(root,path))});
    });
    await page.evaluateOnNewDocument(base=>{
      window.__PAPERDESIGN__=!new URLSearchParams(location.search).has('offline');window.__PAPERDESIGN_BASE__=base;
      window.storageCalls=[];window.cacheModes=[];
      const fetch=window.fetch.bind(window);
      window.fetch=(url,options)=>{
        if(String(url).includes('/api/'))window.cacheModes.push(options?.cache);
        return fetch(url,options);
      };
      for(const key of ['getItem','setItem','removeItem','key']){
        const original=Storage.prototype[key];
        Storage.prototype[key]=function(name,...rest){
          if(key==='key'||String(name).startsWith('papertrails.gm.'))window.storageCalls.push(key);
          return original.call(this,name,...rest);
        };
      }
    },base);
    await exercise({page,token,host,prefix,root,put,requests,flags,errors});
  }finally{
    await browser?.close();
    if(api.exitCode===null&&api.signalCode===null){
      const closed=once(api,'exit');api.kill();await closed;
    }
    rmSync(dir,{recursive:true,force:true});
  }
}
