// 好友信息只在开放数据域处理。主域发进度和翻页指令，不接收名单。
import {rankKeys,readScores,scoresToWrite,sortedFriends,formatScore,beats} from '../../../js/records.js';

const canvas=wx.getSharedCanvas();
const paper='#fff5d9',ink='#163f39',red='#b74428',gold='#f8c16a';
const best=[0,0],size=5;
let screen=false,tab=0,page=0,serial=0,rows=null,warning='',syncing=false,queued=false;
function draw(message=''){
  if(!screen)return;
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/288,0,0,canvas.height/218,0,0);
  const text=(s,x,y,n,color=ink,align='center')=>{
    c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;
    c.font='bold '+n+'px Georgia,"Songti SC",serif';c.fillText(s,x,y);
  };
  c.fillStyle=paper;c.fillRect(0,0,288,218);
  if(message||!rows?.length){
    text(message||'还没有同玩好友上榜',144,88,15);
    text(message?'稍后可点刷新重试':tab?'读完十折，留下首个用时':'击败墨主，留下第一笔',144,121,12,'#946638');
    if(warning)text(warning,144,196,12,red);
    return;
  }
  const count=Math.ceil(rows.length/size);
  page=Math.max(0,Math.min(page,count-1));
  for(let i=0;i<size;i++){
    const row=rows[page*size+i];
    if(!row)break;
    const y=20+i*37;
    c.fillStyle=i%2?'#f5e6c4':'#fff9e6';c.fillRect(0,y-17,288,34);
    c.fillStyle=row.place<=3?[red,'#307469','#99612c'][row.place-1]:ink;
    c.beginPath();c.arc(21,y,13,0,Math.PI*2);c.fill();
    text(String(row.place),21,y,row.place>99?10:13,row.place===1?gold:paper);
    const letters=Array.from(row.name);
    text(letters.slice(0,8).join('')+(letters.length>8?'…':''),45,y,14,ink,'left');
    text(formatScore(tab,row.value),277,y,14,red,'right');
  }
  text(warning||('第 '+(page+1)+' / '+count+' 页     ·     '+rows.length+' 位旅人'),144,202,12,warning?red:'#8c633b');
}
// 开放数据接口使用回调，超时后丢弃旧请求结果。
function call(method,params,done){
  let ended=false;
  const finish=res=>{
    if(ended)return;
    ended=true;clearTimeout(timer);done(res);
  };
  const timer=setTimeout(()=>finish(null),4000);
  try{wx[method]({...params,success:finish,fail:()=>finish(null)});}
  catch{finish(null);}
}
function friends(){
  const version=++serial;
  call('getFriendCloudStorage',{keyList:rankKeys},res=>{
    if(version!==serial||!screen)return;
    if(!Array.isArray(res?.data)){rows=null;draw('好友榜暂不可用');return;}
    rows=sortedFriends(res.data,tab);
    draw();
  });
}
function sync(){
  // 先比较本人云端纪录，再串行写入，跨设备时保护已有更好成绩。
  if(syncing){queued=true;return;}
  syncing=true;
  function end(ok){
    syncing=false;
    if(queued){queued=false;sync();return;}
    warning=ok?'':'成绩暂未同步 · 刷新重试';
    if(screen)friends();
  }
  if(!best[0]&&!best[1]){end(true);return;}
  call('getUserCloudStorage',{keyList:rankKeys},res=>{
    if(!Array.isArray(res?.KVDataList)){end(false);return;}
    const list=scoresToWrite(best,readScores(res.KVDataList),Math.floor(Date.now()/1000));
    if(!list.length){end(true);return;}
    call('setUserCloudStorage',{KVDataList:list},result=>end(!!result));
  });
}
wx.onMessage(msg=>{
  if(msg?.channel!=='papertrails.rank')return;
  const action=msg.action;
  if(__PT_SELFTEST__ && action==='probe'){
    screen=true;
    draw('开放数据域绘制成功');
    return;
  }
  if(action==='hide'){screen=false;serial++;rows=null;return;}
  if(action==='turn'){
    if(screen && rows){page+=msg.delta>0?1:-1;draw();}
    return;
  }
  if(action==='tab'){
    if(!screen)return;
    tab=msg.tab===1?1:0;page=0;rows=null;
    draw('正在展开好友榜…');friends();return;
  }
  if(action!=='show'&&action!=='sync')return;
  if(beats(0,msg.pages,best[0]))best[0]=msg.pages;
  if(beats(1,msg.seconds,best[1]))best[1]=msg.seconds;
  if(action==='show'){
    screen=true;serial++;tab=msg.tab===1?1:0;
    page=0;rows=null;warning='';draw('正在展开好友榜…');
  }
  sync();
});
