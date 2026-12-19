import {Vector3} from 'three';
import {paperSlip} from './panel.js';
import {UPGRADES} from './upgrades.js';

// 提示记录跟随本机玩家，不写入某一页的书签。重试与重读都保留已经学过的内容。
const key='papertrails.yindeng.hints.1';
const touch=()=>window.__PT_MOBILE__||navigator.maxTouchPoints>0;
const tips={
  get mountain(){return [touch()?'左侧向上拖动':'按 W 或 ↑ 上山','纸钉自动攻击'];},
  dodge:['横向移开','避开扑击落点'],
  get flies(){return ['跟着萤火虫走',touch()?'左侧拖动，靠近自动出手':'WASD 移动，靠近自动出手'];},
  blessing:['点这里选祝福'],
  lamps:['走近「守」字灯','击退墨怪护灯'],
  life:['三灯共用耐久','耗尽就会熄灭'],
  block:['站进青线','拦住扑灯蜓'],
  repair:['靠近修灯','累计站满3秒'],
  beast:['街灯兽扑灯时','回灯圈护灯']
};
const $=id=>document.getElementById(id);
export function learnedHints(){
  try{
    const raw=typeof wx!=='undefined'?wx.getStorageSync(key):localStorage.getItem(key);
    const value=JSON.parse(raw||'[]');
    return new Set(Array.isArray(value)?value:[]);
  }catch{return new Set();}
}
function remember(b,id){
  if(!b.learned||b.learned.has(id)||b.g.gm||b.land.gmLegs)return;
  b.learned.add(id);
  try{
    const raw=JSON.stringify([...b.learned]);
    if(typeof wx!=='undefined')wx.setStorageSync(key,raw);
    else localStorage.setItem(key,raw);
  }catch{} // 本机存储不可用时，仍在本次旅程内去重。
}
export function learnBlessing(b){
  remember(b,'blessing');
  if(b.tip==='blessing')setTip(b,'');
}
export function resetGuidance(b){
  setTip(b,'');
  b.skillGuide='';b.skillPhase=0;b.guideAfter=0;b.lastShown={};
  b.glintStart=null;
  setGlint(b,0);
  b.lampMark=null;
  if(!window.__PT_MOBILE__)$('trail-lamp').hidden=true;
  if(b.g.gm||b.land.gmLegs)return;
  b.learned??=learnedHints();
  // 旧书签已实际选过普通祝福。灯器与区域赠礼不算选过升级祝福。
  if(!b.learned.has('blessing')&&UPGRADES.some(u=>b.build?.[u.id]))learnBlessing(b);
}

function nextTip(b){
  const available=id=>!b.learned.has(id)||b.tip===id&&b.t<b.tipEnd;
  if(!b.page){
    if(b.leader)return '';
    if(available('mountain'))return 'mountain';
    if((b.tide?.cues.length||b.tip==='dodge')&&available('dodge'))return 'dodge';
    return '';
  }
  if(!b.sheltered){
    if(b.page===2){
      if(!b.guardTarget&&available('lamps'))return 'lamps';
      if(b.encounter?.id==='first'&&available('life'))return 'life';
      if(b.encounter?.id==='second'&&available('block'))return 'block';
    }
    if(b.page===8&&b.leg===2&&b.repair<3&&available('repair'))return 'repair';
    if(b.page===10&&b.leg===2&&b.active&&available('beast'))return 'beast';
  }
  if(b.rewards.includes(0)&&!b.learned.has('blessing'))return 'blessing';
  if(!b.sheltered&&b.stage.pointer.visible&&available('flies'))return 'flies';
  return '';
}

const actions=['roll','crane','light'];
// 三个技能只有成功释放才会进入冷却。序章用过、纸鹤没找到目标都不算阿拾学会。
function skillCue(b,visible){
  if(!b.page)return '';
  const {g,t,learned}=b;
  let complete=true;
  for(const id of actions){
    if(learned.has(id))continue;
    if(g[id+'Cd']>0){
      remember(b,id);
      b.guideAfter=t+1.6;
    }else complete=false;
  }
  if(complete||!visible||t<b.guideAfter||b.sheltered||g.rogue.stage==='clear')return '';
  if(b.tip&&b.tip!=='flies')return '';
  let range=Infinity;
  for(const e of g.enemies){
    if(!e.dead&&!e.resting&&e.targetable)
      range=Math.min(range,Math.hypot(e.x-g.player.x,e.z-g.player.z));
  }
  if(range>6)return '';
  // 同时只教一招。未操作时让提示短暂歇一歇，下一次接敌还能再看。
  const current=b.skillGuide;
  if(current){
    if(t<b.lastShown[current]+4.2)return current;
    b.guideAfter=t+1.6;
    return '';
  }
  const next=actions.find(id=>!learned.has(id)&&(b.lastShown[id]??-30)+18<t&&(id!=='light'||range<4));
  if(next)b.lastShown[next]=t;
  return next||'';
}

// 已学会领取后，仅在书签上偶尔掠过一道金光。按游戏时间走，暂停或打开选择页时冻结。
function setGlint(b,frame){
  if(frame===b.glint)return;
  b.glint=frame;
  if(window.__PT_MOBILE__){window.__PT_LANTERN__?.dirty();return;}
  const gift=$('trail-gift');
  if(!frame)gift.style.removeProperty('--glint');
  else gift.style.setProperty('--glint',Math.round(frame/16*140-20)+'%');
}
function setTip(b,id){
  if(b.tip===id)return;
  b.tip=id;b.tipEnd=b.t+5;
  if(id&&id!=='blessing')remember(b,id);
  if(window.__PT_MOBILE__){window.__PT_LANTERN__?.dirty();return;}
  const canvas=$('trail-hint'),bar=$('trail-tools');
  bar.classList.toggle('teach',id==='blessing');
  bar.classList.toggle('point',id==='blessing'&&!b.g.reducedMotion);
  canvas.hidden=!id;
  if(!id)return;
  canvas.setAttribute('aria-label',tips[id].join('，'));
  const w=tipWidth(id);
  canvas.width=w*2;canvas.height=88;canvas.style.width=w+'px';
  const c=canvas.getContext('2d');c.scale(2,2);
  drawTip(c,b,w);
}

const screen=new Vector3();
// 取护灯判定点，不取路旁装饰灯杆。清场后，签上的动作从防守换成走近点亮。
function lampMark(b,w,h,top,bottom){
  const site=b.sites[b.leg];
  screen.set(site.x,.8,site.z).project(b.g.camera);
  if(screen.z>1||screen.z< -1)return null;
  const x=Math.round((1+screen.x)*w/2),y=Math.round((1-screen.y)*h/2);
  if(x<0||x>w||y<0||y>h)return null;
  const wide=h<=540&&w>=520&&w>h;
  const rightHint=wide&&b.tip&&b.tip!=='blessing';
  const foeBar=!$('foe-life').hidden;
  const tools=(b.rewards.length?122:0)+(b.tip&&!rightHint?tipWidth(b.tip)+5:0);
  const cleared=b.guardTarget===site&&!b.encounter&&!b.warning&&(b.page!==8||b.repair>=3)&&
    !b.g.enemies.some(e=>!e.resting&&!e.dead);
  const text=cleared?'靠近点亮':b.leader?.diving?'回灯圈':Math.ceil(b.durability)+'%';
  // 短屏正上方常是书签或生命条，从灯的两侧寻找空位。小三角始终指回判定点。
  screen.set(b.g.player.x,.8,b.g.player.z).project(b.g.camera);
  const px=(1+screen.x)*w/2,py=(1-screen.y)*h/2;
  for(const [left,y0,side] of [[x-38,y-51,'down'],[x-90,y-18,'right'],[x+14,y-18,'left'],[x-38,y+14,'up'],[x-38,y-66,'down']]){
    // 横屏的短战报只占左边。两枚预警夹住灯圈时，借右侧空白把守签略向上提。
    const head=wide&&!foeBar&&left>230?60:foeBar&&(!wide||window.__PT_MOBILE__)?149:99;
    if(left<2||left>w-78||y0<top+head||y0>h-bottom-50)continue;
    if(left<tools+14&&y0<top+(foeBar?204:151))continue;
    if(rightHint&&left>w-320&&y0<top+(foeBar?151:110))continue;
    if(left>w-172&&y0<top+(h-top-bottom<565?155:242)+(foeBar?49:0))continue;
    if(left>w-268&&y0>h-bottom-213||left>w-178&&y0>h-bottom-265)continue;
    if(Math.abs(px-left-38)<63&&Math.abs(py-y0-18)<(wide?40:58))continue;
    if(b.warningAnchors?.some(a=>Math.abs(a.x-left-38)<63&&Math.abs(a.y-y0-18)<39))continue;
    return {x:left,y:y0,side,label:text};
  }
  return null;
}
export function updateGuidance(b){
  if(!b.learned||b.g.gm||b.land.gmLegs)return;
  const show=!b.routed&&!b.talk&&!b.reunion&&!b.completing&&!b.cut&&!b.ending&&!b.entrance&&!b.fallen&&b.g.state==='play';
  setTip(b,show?nextTip(b):'');
  b.skillGuide=skillCue(b,show);
  b.skillPhase=b.skillGuide&&!b.g.reducedMotion?Math.floor(b.t*10)%14:0;
  if(show&&b.page&&b.rewards.length&&b.tip!=='blessing'&&!b.g.reducedMotion){
    b.glintStart??=b.t;
    const phase=(b.t-b.glintStart)%5.5;
    setGlint(b,phase<1?1+Math.floor(phase*16):0);
  }else{
    b.glintStart=null;
    setGlint(b,0);
  }
  const guard=show&&!b.sheltered&&(b.page===2||b.leg===2&&(b.page===8||b.page===10));
  if(window.__PT_MOBILE__){
    if(guard||b.lampMark)window.__PT_LANTERN__?.dirty();
    b.lampMark=guard;
    return;
  }
  if(!guard&&!b.lampMark)return;
  const old=b.lampMark,mark=b.lampMark=guard&&lampMark(b,innerWidth,innerHeight,0,0);
  const cv=$('trail-lamp');cv.hidden=!mark;
  if(!mark)return;
  cv.style.transform='translate('+mark.x+'px,'+mark.y+'px)';
  if(mark.label===old?.label&&mark.side===old?.side)return;
  cv.width=152;cv.height=72;
  const c=cv.getContext('2d');c.scale(2,2);
  drawLamp(c,mark);
}

const pine='#19584d',cream='#fff4d4',red='#ab381f';
function label(c,text,x,y,w,size,color){
  c.font='bold '+size+'px Georgia,"Songti SC","SimSun",serif';
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.fillText(text,x,y,w);
}
function shield(c,x,y){
  c.beginPath();c.moveTo(x,y-12);c.lineTo(x+10,y-8);c.lineTo(x+9,y+5);
  c.lineTo(x,y+12);c.lineTo(x-9,y+5);c.lineTo(x-10,y-8);c.closePath();
  c.fillStyle=red;c.fill();c.lineWidth=1;c.strokeStyle='#ffc95f';c.stroke();
  label(c,'守',x,y,16,13,cream);
}
function drawLamp(c,{side,label:text}){
  const clear=text==='靠近点亮',color=clear?pine:red;
  const x=side==='left'?10:1,y=side==='down'?2:side==='up'?10:6;
  const w=side==='left'||side==='right'?65:74;
  paperSlip(c,x,y,w,23,clear?pine:null);
  if(!clear)shield(c,x+13,y+12);
  label(c,text,x+w/2+(clear?0:11),y+12,clear?w-7:w-27,13,clear?cream:pine);
  c.beginPath();
  if(side==='down'){c.moveTo(31,25);c.lineTo(45,25);c.lineTo(38,35);}
  if(side==='up'){c.moveTo(31,10);c.lineTo(45,10);c.lineTo(38,1);}
  if(side==='left'){c.moveTo(10,11);c.lineTo(10,25);c.lineTo(1,18);}
  if(side==='right'){c.moveTo(66,11);c.lineTo(66,25);c.lineTo(75,18);}
  c.closePath();c.fillStyle=color;c.fill();c.lineWidth=1;c.strokeStyle='#ffdc89';c.stroke();
}
const tipWidth=id=>id==='flies'?181:id==='blessing'?104:id==='mountain'?148:121;
function drawTip(c,b,w){
  const id=b.tip,[title,body]=tips[id];
  if(id==='blessing'){
    paperSlip(c,11,6,w-13,32);
    c.beginPath();c.moveTo(2,22);c.lineTo(14,13);c.lineTo(14,31);c.closePath();
    c.fillStyle='#ffefcd';c.fill();
    label(c,title,w*.5+5,22,w-20,13,red);return;
  }
  if(id==='flies'||id==='mountain'||id==='dodge'){
    paperSlip(c,1,2,w-2,39,pine);
    if(id==='flies')c.drawImage(b.stage.maps.get('firefly-1').image,-2,1,44,44);
    else{
      c.save();c.translate(21,22);
      if(id==='dodge')c.rotate(Math.PI/2);
      c.beginPath();c.arc(0,4,10,0,Math.PI*2);c.strokeStyle='#e8bc62';c.lineWidth=1.2;c.stroke();
      c.beginPath();c.arc(0,1,5,0,Math.PI*2);c.fillStyle=cream;c.fill();
      c.beginPath();c.moveTo(-6,-7);c.lineTo(0,-13);c.lineTo(6,-7);c.strokeStyle=cream;c.lineWidth=2;c.stroke();c.restore();
    }
    label(c,title,w*.5+16,14,w-41,14,cream);
    label(c,body,w*.5+16,30,w-41,12,'#ffdc89');return;
  }
  paperSlip(c,1,2,w-2,39);
  shield(c,16,21);
  label(c,title,w*.5+12,14,w-33,13,pine);
  label(c,body,w*.5+12,30,w-33,12,'#6a371e');
}
// 微信画布使用实际书签热区的右端，对齐网页的同一张纸签。
export function drawGuidance(c,b,W,H,top,bottom,x,y){
  if(b.glint&&x>13){
    const w=x-19;
    c.save();c.beginPath();c.rect(14,y+6,w-2,31);c.clip();
    const u=13+w*(b.glint/16*1.4-.2);
    const shine=c.createLinearGradient(u-17,y+15,u+17,y+29);
    shine.addColorStop(0,'#ffefb700');shine.addColorStop(.5,'#ffefb76b');shine.addColorStop(1,'#ffefb700');
    c.fillStyle=shine;c.fillRect(13,y+4,w,36);c.restore();
  }
  if(b.lampMark){
    const mark=lampMark(b,W,H,top,bottom);
    if(mark){c.save();c.translate(mark.x,mark.y);drawLamp(c,mark);c.restore();}
  }
  if(!b.tip)return;
  c.save();
  if(b.tip==='blessing'){
    c.lineWidth=2;c.strokeStyle='#ffcf55';c.strokeRect(10,y+1,x-13,42);
    if(!b.g.reducedMotion)x+=2+2*Math.sin(b.t*5);
  }else if(H<=540&&W>=520&&W>H){
    x=W-242;y=top+60;
  }
  c.translate(x,y);drawTip(c,b,Math.min(tipWidth(b.tip),W-x-99));c.restore();
}
