import { validScore,beats,formatScore } from './records.js';
import { crest } from './panel.js';

const key='pt.records.v1';
const $=id=>document.getElementById(id);
const ink='#164440',paper='#fff2ca',gold='#ffd078',red='#b74729';

export function initRanks(g){
  const panel=$('rank');
  const native=typeof wx!=='undefined' && window.__PT_MOBILE__;
  const available=native && typeof wx.getOpenDataContext==='function' && !window.__PT_SELFTEST__;
  const model={available,local:[0,0],remote:null,tab:0,notice:'',busy:false};
  let context=null,prior=null,auth=0,revision=0,refresh;
  try{
    const data=JSON.parse(native?wx.getStorageSync(key):localStorage.getItem(key));
    model.local=model.local.map((v,i)=>validScore(data?.[i])?data[i]:0);
  }catch{}
  g.clearedFolds=model.local[0];
  const buttons=Array.from({length:7},(_,i)=>{
    const b=document.createElement('button');
    b.id='record-'+i;b.type='button';b.addEventListener('click',()=>act(i));
    panel.appendChild(b);return b;
  });
  model.buttons=buttons;
  function paint(){
    if(g.state!=='rank')return;
    panel.model=model;
    panel.style.setProperty('--rank',String(++revision));
    if(native)return;
    const w=innerWidth,h=innerHeight,cv=$('rank-art'),d=Math.min(2,window.devicePixelRatio||1);
    cv.width=w*d;cv.height=h*d;
    const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);
    for(const b of buttons)b.style.display='none';
    drawRank(c,w,h,0,0,model,(b,x,y,w,h)=>{
      Object.assign(b.style,{display:'block',left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    });
  }
  function post(action,delta=0){
    if(!context)return;
    const [pages,seconds]=model.local;
    try{
      context.postMessage({channel:'papertrails.rank',action,pages,seconds,tab:model.tab,delta});
    }catch{
      context=null;model.remote=null;
      model.notice='微信服务暂不可用，可稍后重试';
    }
  }
  // 开放数据域单向通信。仅查看时限频重传小画布，关闭后停止，不轮询好友接口。
  function receive(action,delta=0){
    clearTimeout(refresh);
    post(action,delta);
    paint();
    let n=0;
    const tick=()=>{
      if(!model.remote || g.state!=='rank')return;
      g.invalidated=true;
      if(++n<30)refresh=setTimeout(tick,n<5?85:520);
    };
    tick();
  }
  function enable(){
    if(!available || model.busy)return;
    const request=++auth;
    model.busy=true;model.notice='正在请求微信授权…';paint();
    const accept=ok=>{
      if(request!==auth || g.state!=='rank')return;
      model.busy=false;
      if(!ok){model.notice='未授权，成绩仍保存在本机';paint();return;}
      try{
        context=wx.getOpenDataContext();
        const cv=context.canvas;
        if(!cv || !context.postMessage)throw Error('missing open data context');
        const ratio=window.__PT_LOW_END__?1:2;
        if(cv.width!==288*ratio)cv.width=288*ratio;
        if(cv.height!==218*ratio)cv.height=218*ratio;
        model.remote=cv;model.notice='';
        receive('show');
      }catch{
        context=null;model.remote=null;model.notice='好友榜暂不可用，请稍后重试';paint();
      }
    };
    try{
      if(wx.requirePrivacyAuthorize)wx.requirePrivacyAuthorize({success:()=>accept(true),fail:()=>accept(false)});
      else accept(true);
    }catch{accept(false);}
  }
  function open(){
    if(!['title','pause','win'].includes(g.state))return;
    prior=g.state;g.state='rank';
    model.tab=prior==='win'?1:0;model.notice='';model.busy=false;
    panel.classList.add('on');
    if(context){model.remote=context.canvas;receive('show');}
    else paint();
  }
  function close(){
    if(g.state!=='rank')return;
    ++auth;clearTimeout(refresh);
    if(model.remote)post('hide');
    model.remote=null;panel.model=null;
    panel.classList.remove('on');
    g.state=prior;prior=null;g.invalidated=true;
    if(g.state==='title')g.book.refresh();
  }
  function act(i){
    if(g.state!=='rank')return;
    if(i===0){close();return;}
    if(i===1){enable();return;}
    if(!model.remote)return;
    if(i===2||i===3){model.tab=i-2;receive('tab');}
    else if(i===4||i===5)receive('turn',i===4?-1:1);
    else if(i===6)receive('show');
  }
  for(const name of ['title','pause','win']){
    const b=$('rank-'+name);
    b.textContent=native?'好友榜':'战绩簿';
    b.addEventListener('click',open);
  }
  window.addEventListener('resize',paint);
  g.closeRank=close;
  g.recordPage=(pages,seconds=0)=>{
    if(window.__PT_SELFTEST__||g.previewForest)return;
    let changed=false;
    for(const [tab,value] of [[0,pages],[1,seconds]]){
      if(!beats(tab,value,model.local[tab]))continue;
      model.local[tab]=value;changed=true;
    }
    if(!changed)return;
    const value=JSON.stringify(model.local);
    try{
      if(native)wx.setStorageSync(key,value);
      else localStorage.setItem(key,value);
    }catch{g.toast('暂时无法保存本机战绩');}
    if(context)post('sync');
  };
}

// 坐标同时用于 Web 按钮、微信触摸区域和上屏 WebGL 的共享画布。
export function drawRank(c,W,H,top,bottom,m,bind){
  const scale=Math.min(1.22,(W-20)/320,(H-top-bottom-10)/486);
  const ox=(W-320*scale)/2,oy=top+(H-top-bottom-486*scale)/2;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const text=(s,x,y,n,col=ink)=>{
    c.fillStyle=col;c.font='bold '+n+'px Georgia,"Songti SC","SimSun",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);
  };
  const button=(i,s,x,y,w,h,bg=ink)=>{
    rect(x,y+3,w,h,'#91572d');rect(x,y,w,h,bg);
    c.strokeStyle='#e5b970';c.lineWidth=1;c.strokeRect(x+3,y+3,w-6,h-6);
    text(s,x+w/2,y+h/2,14,paper);
    const b=m.buttons[i];b.setAttribute('aria-label',s);
    bind(b,ox+x*scale,oy+(y-2)*scale,w*scale,(h+4)*scale);
  };
  c.save();rect(0,0,W,H,'#0d302ff5');
  c.translate(ox,oy);c.scale(scale,scale);
  rect(3,14,314,470,'#935c34');rect(2,10,316,468,paper);
  rect(9,18,302,453,'#f8e4b7');
  rect(0,7,320,56,ink);
  for(const x of [29,291]){
    rect(x-1,1,2,61,gold);crest(c,x,35,15,'lamp',red);
  }
  text(m.available?'拾灯记   ·   好友榜':'拾灯记   ·   战绩簿',160,35,21,paper);
  rect(16,72,288,62,'#fff7dd');rect(160,81,1,43,'#d7b980');
  for(let i=0;i<2;i++){
    const x=88+i*144;
    text(i?'本机最快通关':'本机最高进度',x,89,12,'#946034');
    text(formatScore(i,m.local[i]),x,113,17,i?red:ink);
  }
  let surface=null;
  if(m.remote){
    button(2,'闯关榜',16,143,140,34,m.tab?ink:red);
    button(3,'速通榜',164,143,140,34,m.tab?red:ink);
    rect(16,187,288,218,'#fff5d9');
    text('如未显示成绩，请点刷新',160,294,13);
    surface={canvas:m.remote,x:ox+16*scale,y:oy+187*scale,w:288*scale,h:218*scale};
    button(4,'上页',16,416,60,43);
    button(5,'下页',83,416,60,43);
    button(6,'刷新',150,416,64,43);
    button(0,'返回',221,416,83,43,red);
  }else{
    rect(16,147,288,166,'#fff7de');
    text('闯 关 榜',160,172,17,red);
    text('每击败一位墨主记一折，新周目接着算',160,199,13);
    rect(44,226,232,1,'#daba89');
    text('速 通 榜',160,250,17,red);
    text('一周目通完十折，按游玩用时从短到长排',160,280,12.5);
    if(m.available){
      text('开启后，本次游戏会同步你的最佳成绩',160,335,13);
      text(m.notice||'在微信同玩好友间展示昵称和排名',160,356,12,red);
      button(1,m.busy?'等待微信授权':'开启本次同步 · 查看好友榜',32,376,256,39,red);
    }else{
      text('本机成绩保存在当前设备',160,354,14);
      text('微信小游戏中可查看同玩好友排名',160,379,13,red);
    }
    button(0,'返  回',69,426,182,37);
  }
  c.restore();
  return surface;
}
