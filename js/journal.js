// 行程和灯彩共用一张折页。只在打开和选择时绘制，不占战斗帧。
import { canWatch,watch } from './ad.js';
import { crest } from './panel.js';
import { RARE } from './expedition.js';
const $=id=>document.getElementById(id);
const KEY='pt.lamps.1', cream='#fff1c8', ink='#133f3b', gold='#ffcd72', red='#b74527';
const colors=['#ffc74d','#ff89bd'];
const lamps=['初照','绯樱'];
const crestColors=['#aa4325','#bc4a74'];
const font='px Georgia,"Songti SC","STSong","SimSun",serif';
const labels=['家书','木匠婆婆','杉木桥','铜铃','钟楼'];
function remember(g){
  if(g.previewForest)return;
  try{
    const value=JSON.stringify(g.collection);
    if(typeof wx!=='undefined')wx.setStorageSync(KEY,value);
    else localStorage.setItem(KEY,value);
  }catch{g.toast('灯彩已更换 · 本机无法保存');}
}
function badges(g){
  return [true,g.collection.pages.length>=3];
}
// 旧存档的灯彩序号：1 是已下线的青萤，2 是绯樱（现为 1）。
function loadCollection(){
  let c;
  try{c=JSON.parse(typeof wx!=='undefined'?wx.getStorageSync(KEY):localStorage.getItem(KEY));}catch{}
  if(!c || !Array.isArray(c.pages))return {active:0,pages:[]};
  return {active:c.active===2?1:0,pages:c.pages.filter(Number.isInteger)};
}
export function collect(g){
  const c=g.collection;
  const i=g.world.local?.index??g.rogue.zoneIndex;
  if(c.pages.includes(i))return;
  c.pages.push(i);
  if(c.pages.length===3)g.look=c.active=1;
  remember(g);
}

function road(g){
  const r=g.rogue,s=r.stop;
  const goal=r.goal;
  const met=s.npc.choice||s.npc.met;
  const forest=s.index===1;
  const list=r.firstTrail?labels:forest?['阿翎','点亮双灯','搭竹筏','引蛾灯']:[s.npc.name,r.zone.name+'碑'];
  const steps=r.firstTrail?[!r.guide,met||s.npc.visited,s.bridge?.open,s.tasks?.every(a=>a.done),false]:
    forest?[met||s.npc.visited,s.bridge.lamps.every(l=>l.lit),s.bridge.open,false]:[met,false];
  const rows=[];
  const side=(name,place,finished,info)=>{
    const d=Math.round(Math.hypot(place.x-g.player.x,place.z-g.player.z));
    rows.push({name,info,place,tail:finished?'已完成':d+' 步  ›',done:!!finished});
  };
  if(!s.npc.choice)side(s.npc.name,s.npc,false,s.npc.delivery?'归还异兽的信':'听一则驿路异闻');
  side(s.shrine.name,s.shrine,s.shrine.looted,'搜寻药草或残信');
  if(r.merchant)side('纸摊商人',r.merchant,false,'补给与纸具');
  side('青羽纸鹤',s.crane,s.crane.step>=3,'追踪三站 · 收集灯彩');
  return {list,steps,rows,goal,unread:r.unread.length,track:s.detour,zone:r.zone.name,weather:s.weather,
    progress:r.progress,rare:RARE[s.rarity]+' · '+(s.caught?'已击败':s.hunted?'曾现身':'沿途出没')};
}

export function initJournal(g){
  g.collection=loadCollection();
  g.look=badges(g)[g.collection.active]?g.collection.active:0;
  const panel=$('journal');

  const actions=Array.from({length:10},(_,i)=>{
    const button=document.createElement('button');
    button.id='fold-'+i;button.type='button';
    panel.appendChild(button);
    button.addEventListener('click',()=>act(i));
    return button;
  });
  function open(mode){
    if(g.state!=='play'||!g.rogue.stop)return;
    g.stick.release();g.keys.clear();
    g.state='journal';g.bookMode=mode;
    document.body.classList.add('picking');panel.classList.add('on');
    g.sfx('pop');
    paint();
  }
  function close(){
    if(g.state!=='journal')return;
    g.state='play';g.bookMode=null;
    panel.classList.remove('on');document.body.classList.remove('picking');
    g.stick.release();g.keys.clear();g.updateHud();g.updatePointer();
    panel.model=null;
  }
  function act(i){
    if(g.state!=='journal')return;
    const r=g.rogue,s=r.stop;
    if(i===9){
      if(g.bookMode==='dyes'){g.bookMode='route';paint();}
      else close();
      return;
    }
    if(g.bookMode==='dyes'){
      if(i>1)return;
      if(badges(g)[i]){
        g.collection.active=g.look=i;r.trial=0;remember(g);g.sfx('chain');paint();
      }else if(canWatch(g,'dye')){
        watch(g,'dye',()=>g.state==='journal'&&g.bookMode==='dyes'&&r.stop===s,
          ()=>{r.trial=g.look=i;g.sfx('chain');paint();},msg=>paint(msg));
      }
      return;
    }
    if(i===5){close();r.readReward();return;}
    if(i===8){g.bookMode='dyes';paint();return;}
    const row=panel.model.road.rows[i];
    if(i!==7 && (!row||row.done))return;
    s.detour=i===7?null:row.place;
    close();
    g.banner(s.detour?'支线 · '+row.name:'主线 · '+r.goal.name,
      s.detour?'点行程可随时切回主线':'查看左上目标和屏幕方向标',2);
  }
  function paint(notice=''){
    if(g.state!=='journal')return;
    panel.model={mode:g.bookMode,road:road(g),
      unlocked:badges(g),active:g.look,pages:g.collection.pages.length,ad:canWatch(g,'dye'),notice,actions};
    panel.style.setProperty('--revision',String(++rev));
    if(window.__PT_MOBILE__)return;
    const W=innerWidth,H=innerHeight,cv=$('journal-art'),dpr=Math.min(2,window.devicePixelRatio||1);
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){
      cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
    }
    const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    actions.forEach(b=>b.style.display='none');
    drawJournal(ctx,W,H,0,0,panel,(b,x,y,w,h)=>{
      Object.assign(b.style,{display:'block',left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    });
  }
  let rev=0;
  window.addEventListener('resize',()=>paint());
  $('route-btn').addEventListener('click',()=>open('route'));
  g.collect=()=>collect(g);
  g.closeBook=()=>act(9);

}

// 双端按钮始终复用同一套局部坐标。小屏整体等比缩放，保留微信胶囊避让区。
export function drawJournal(c,W,H,top,bottom,panel,bind){
  const m=panel.model;
  if(!m)return;
  const scale=Math.min(1.24,(W-18)/330,(H-top-bottom-12)/486);
  const ox=(W-330*scale)/2,oy=top+(H-top-bottom-486*scale)/2;
  c.save();
  c.fillStyle='rgba(11,30,30,.64)';c.fillRect(0,0,W,H);
  c.translate(ox,oy);c.scale(scale,scale);
  const label=(s,x,y,n,col=ink,a='center')=>{
    c.font='bold '+n+font;c.textBaseline='middle';c.textAlign=a;c.fillStyle=col;c.fillText(s,x,y);
  };
  const poly=(color,...v)=>{
    c.beginPath();c.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  };
  const hit=(i,s,x,y,w,h)=>{
    const a=m.actions[i];a.setAttribute('aria-label',s);
    bind(a,ox+x*scale,oy+y*scale,w*scale,h*scale);
  };
  const btn=(i,s,x,y,w,h,bg=ink)=>{
    poly('#986334',x,y+10,x+w-7,y+4,x+w,y+10,x+w-2,y+h,x+6,y+h+3);
    poly(bg,x,y+4,x+w-7,y,x+w,y+7,x+w-2,y+h-2,x+6,y+h);
    label(s,x+w/2,y+h/2,14,cream);hit(i,s,x,y,w,h);
  };
  const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
  const route=m.mode==='route';
  poly('#8b542e',5,25,302,22,327,36,326,472,12,483);
  poly('#ffefc8',4,22,306,17,325,39,323,467,8,478);
  const wash=c.createLinearGradient(5,0,324,0);
  wash.addColorStop(0,'#f6dda7');wash.addColorStop(.49,'#fff5d5');wash.addColorStop(.5,'#ecd19b');wash.addColorStop(.54,'#ffefc2');wash.addColorStop(1,'#fae0b1');
  c.fillStyle=wash;c.fillRect(12,35,307,427);
  for(let j=0;j<12;j++)poly('#f4deac',13,81+j*32,319,82+j*32,13,82+j*32);
  poly(ink,2,24,71,14,132,13,164,1,201,14,267,13,328,24,320,75,9,78);
  for(const k of [-1,1]){
    const x=165+k*135;
    poly(gold,x-1,19,x+1,19,x+1,96,x-1,96);
    poly(red,x-10,42,x,34,x+10,42,x+10,55,x,62,x-10,55);
    dot(x,48,5,gold);dot(x,48,2,cream);
  }
  label(route?m.road.zone+'   ·   灯 路 图':'纸 灯 彩 铺',165,38,21,cream);
  label(route?m.road.weather+'   /   '+m.road.rare:'灯彩随身收藏   ·   仅改变光效',165,63,12,gold);
  if(route){
    const d=m.road;
    label('当前目标   '+d.progress,165,104,16,red);
    const dx=247/(d.list.length-1);
    c.fillStyle='#b99156';c.fillRect(41,135,248,2);
    const hot=d.steps.findIndex(b=>!b);
    d.list.forEach((s,i)=>{
      const x=41+i*dx;
      if(i===hot){c.strokeStyle=red;c.lineWidth=1.5;c.beginPath();c.arc(x,136,13.5,0,2*Math.PI);c.stroke();}
      dot(x,136,i===hot?9:7,i===hot?red:d.steps[i]?ink:'#c29b63');
      dot(x,136,3,cream);
      label(s,x,159,d.list.length>3?10.7:13,i===hot?red:ink);
    });
    label('沿 途 可 访',28,189,13,ink,'left');
    if(d.unread)btn(5,'拆信选牌 ×'+d.unread,175,171,132,29,red);
    else label('轻点追踪',301,189,12,'#8f612f','right');
    d.rows.forEach((v,i)=>{
      const y=202+i*43,tracked=!!d.track && v.place===d.track;
      c.fillStyle=v.done?'#ead7ad':tracked?'#fff1c9':'#fffae5';c.fillRect(23,y,284,39);
      if(tracked){c.fillStyle=red;c.fillRect(23,y,4,39);}
      label(v.name,33,y+20,14,v.done?'#876f55':ink,'left');
      label(v.info,106,y+20,11.4,'#785132','left');
      label(v.tail,297,y+20,12,v.done?'#886644':red,'right');
      if(!v.done)hit(i,v.name,23,y,284,42);
    });
    // 行数少时用一行说明填掉空档，并交代红条和支线的含义。
    if(d.rows.length<4)label(d.track?'红条一行正在追踪 · 点「跟随主线」切回':'点一行可追踪支线 · 随时可切回主线',165,(198+d.rows.length*43+380)/2,11.5,'#936841');
    btn(7,'跟随主线',22,380,139,44,red);btn(8,'纸灯彩铺',168,380,138,44);
    label('收起行程',165,448,14);hit(9,'收起行程',45,428,240,43);
  }else{
    for(let i=0;i<2;i++){
      const y=110+112*i,own=m.unlocked[i],active=m.active===i;
      c.fillStyle=active?ink:'#fff9e3';c.fillRect(23,y,284,98);
      for(let j=0;j<5;j++)dot(35+11*j,y+72-36*Math.sin(j*.57),3+j*.68,colors[i]);
      crest(c,62,y+54,24,'lamp',crestColors[i]);
      label(lamps[i],103,y+28,19,active?cream:ink,'left');
      label(['旅人初始灯火','三折追鹤  '+Math.min(m.pages,3)+'/3'][i],102,y+67,12,active?gold:'#785132','left');
      if(active)label(own?'已点亮':'本折试用',251,y+50,14,cream);
      else if(own||m.ad)btn(i,own?'点亮':'看视频试用',205,y+26,95,46,red);
      else label('尚未解锁',250,y+50,13,'#936841');
    }
    label(m.notice||(m.ad?'看完可试用至本折结束 · 完成探索永久解锁':'完成对应探索，即可在本机永久点亮'),165,364,12);
    btn(9,'回到灯路图',81,394,168,42,red);
  }
  c.restore();
}
