// 仅模拟 wx.request，不访问网络或改动关卡配置。
import assert from 'node:assert/strict';
import {requestPage} from '../platform/wx/paperdesign-request.js';

const path='api/levels/0?_=123-1';
const primary='https://design.lukezystudio.cn/paperdesign/'+path;
const backup='https://paperdesign.lukezystudio.cn/'+path;
const data={page:0,revision:7};
const ok=({success})=>success({statusCode:200,data});
const fail=msg=>({fail})=>queueMicrotask(()=>fail({errMsg:msg}));
let urls,headers;
function start(...responses){
  urls=[];headers=0;
  globalThis.wx={request(options){
    urls.push(options.url);
    return responses.shift()(options);
  }};
  return requestPage(path,()=>headers++);
}
assert.deepEqual(await start(ok).promise,data);
assert.deepEqual(urls,[primary]);
assert.equal(headers,1);
for(const first of [()=>{throw Error('ENOTFOUND');},fail('request:fail timeout')]){
  const req=start(first,({success})=>success({statusCode:200,data:JSON.stringify(data)}));
  assert.deepEqual(await req.promise,data);
  assert.deepEqual(urls,[primary,backup]);
  assert.equal(headers,1);
}
for(const [msg,reason] of [['url not in domain list',/微信.*域名/],['timeout',/超时/],['ENOTFOUND',/解析/],['offline',/网络/]]){
  const req=start(fail('request:fail '+msg+' (private detail)'),fail('ENOTFOUND'));
  await assert.rejects(req.promise,e=>reason.test(e.playerMessage)&&!e.playerMessage.includes('private'));
  assert.deepEqual(urls,[primary,backup]);
  assert.equal(headers,0);
}
for(const [statusCode,body,reason] of [[503,{},/HTTP 503/],[200,'<html>',/格式/],[200,null,/格式/],[200,'[]',/格式/]]){
  const req=start(({success})=>success({statusCode,data:body}),ok);
  await assert.rejects(req.promise,{playerMessage:reason});
  assert.deepEqual(urls,[primary]);
}
for(const onBackup of [false,true]){
  let aborted=0,late;
  const pending=opts=>{late=opts;return {abort(){aborted++;}};};
  const req=onBackup?start(fail('disconnected'),pending):start(pending,ok);
  await new Promise(resolve=>setImmediate(resolve));
  req.abort();req.abort();
  await assert.rejects(req.promise,{playerMessage:/取消/});
  late.fail({errMsg:'abort'});ok(late);
  await Promise.resolve();
  assert.equal(aborted,1);
  assert.equal(headers,0);
  assert.deepEqual(urls,onBackup?[primary,backup]:[primary]);
}
console.log('WX REQUEST PASS · 首选与备用域、失败原因、响应解析、取消和迟到回调');
