import {crest} from './panel.js';
import {cardLabel,pathOf} from './upgrades.js';
import {SLOT_NAME} from './gear.js';
import {special,twinFeather} from './lantern-trail.js';
import {blessingLayout,drawBlessingSheet,drawBlessingCard} from './lantern-blessing-art.js';

// 样式只挂在界面按钮上。抽取、技能对象、存档和构筑均不使用卡框等级。
const frames={gear0:1,gear1:2,link:3,light:3,fire:3,focus:3,
  multi:1,pierce:1,crit:1,range:1,impact:1,close:1,pulse:1,jump:1,spin:1,shock:1,
  homing:2,burst:2,blood:2,ember:2,rime:2,fault:2,bolt:2,surge:2,orbitPower:2,
  quill:3,quake:3,thunderCrit:3,moon:3,mark:3,nova:3
};

// 同一套纸卡同时绘到网页按钮和微信 HUD。深浅、印签文字和星数均表达品质。
const papers=[
  {name:'普通',edge:'#9f966f',foil:'#d2c9a9',light:'#fffdf1',base:'#f2efdf',end:'#e8e5cf',ink:'#243b36',hint:'#456058',seal:'#526956',print:'#fffde2'},
  {name:'稀有',edge:'#246893',foil:'#53c1eb',light:'#f1ffff',base:'#d9f4ff',end:'#8bd5ff',ink:'#103455',hint:'#13587a',seal:'#116699',print:'#e9ffff'},
  {name:'史诗',edge:'#552977',foil:'#da9cff',light:'#7843aa',base:'#482365',end:'#9452b7',ink:'#fffaf8',hint:'#f4ceff',seal:'#f4c7ff',print:'#552375'},
  {name:'传说',edge:'#944308',foil:'#ffce48',light:'#c4591d',base:'#6b260f',end:'#ce6723',ink:'#fffbee',hint:'#ffdf85',seal:'#ffde68',print:'#732800'}
];
const font='px "PingFang SC","Microsoft YaHei",sans-serif';
function polygon(c,col,...p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=col;c.fill();
}
function glint(c,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r,r);
  polygon(c,color,0,-1,.24,-.24,.92,0,.24,.24,0,1,-.24,.24,-.92,0,-.24,-.24);
  c.restore();
}
function cut(c,w,h,m){
  const e=m+7;
  c.beginPath();c.moveTo(e,m);c.lineTo(w-e,m);c.lineTo(w-m,e);c.lineTo(w-m,h-e);
  c.lineTo(w-e,h-m);c.lineTo(e,h-m);c.lineTo(m,h-e);c.lineTo(m,e);c.closePath();
}
function text(c,str,x,y,size,col,max,align='left',weight=600){
  c.font=weight+' '+size+font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
  c.fillText(str,x,y,max);
}
export function drawSkillCard(c,x,y,w,height,card,progress=1){
  if(card.quality)return drawBlessingCard(c,x,y,w,height,card,progress);
  const {grade,name,desc,school,color,label,hint}=card;
  const q=papers[grade],h=height-3,compact=w<300||height<78;
  const mid=compact?30:34,left=compact?59:68,row=compact?18:20;
  c.save();c.translate(x,y);
  c.save();c.translate(0,2.6);cut(c,w,h,.6);c.fillStyle=q.edge;c.fill();c.restore();
  const bg=c.createLinearGradient(0,0,w,h*.55);
  bg.addColorStop(0,q.light);bg.addColorStop(.27,q.base);bg.addColorStop(.7,q.base);bg.addColorStop(1,q.end);
  cut(c,w,h,1);c.fillStyle=bg;c.fill();
  const foil=c.createLinearGradient(0,h,w,0);
  [q.edge,q.foil,'#fffadb',q.foil,q.edge,q.foil,'#fffbe5'].forEach((col,i)=>foil.addColorStop(i/6,col));
  c.lineWidth=grade>=2?2.8:1.7;c.strokeStyle=grade?foil:q.edge;c.stroke();
  c.save();c.clip();
  // 折扇压纹与四角金箔
  c.save();c.translate(w+5,h+13);c.globalAlpha=grade>=2?.19:.1;
  for(let i=0;i<14;i++){
    polygon(c,q.foil,0,0,-115,-3,-100,-8);
    c.rotate(.113);
  }
  c.restore();
  c.fillStyle=grade>=2?'#28062236':'#ffffff70';
  polygon(c,c.fillStyle,0,0,left-3,0,left-9,h*.5,left-3,h,0,h);
  if(grade){
    cut(c,w,h,4);c.strokeStyle=q.foil;c.lineWidth=.7;c.stroke();
    for(const flip of [0,1]){
      c.save();if(flip){c.translate(w,h);c.rotate(Math.PI);}
      polygon(c,q.foil,0,0,28,0,14,5,5,14,0,28);
      if(grade>=2)glint(c,10,10,4,'#fff7c5');
      c.restore();
    }
  }
  // 只在首次亮牌时扫一次。静止状态没有计时器或循环闪烁。
  if(grade&&progress>0&&progress<1){
    const sx=progress*(w+104)-47,shine=c.createLinearGradient(sx-50,0,sx+42,h*.5);
    shine.addColorStop(0,'#fff7b000');shine.addColorStop(.5,grade===3?'#fff1a277':'#ffffff4d');shine.addColorStop(1,'#fffffa00');
    c.fillStyle=shine;c.fillRect(0,0,w,h);
  }
  c.restore();

  const iconY=h*.44,r=compact?18.5:21;
  if(grade>=2){
    c.save();c.translate(mid,iconY);c.rotate(progress*.6);
    for(let j=0;j<12;j++){c.rotate(Math.PI/6);polygon(c,q.foil,-4,-r+1,0,-r-5,4,-r+1);}
    c.restore();
  }
  crest(c,mid,iconY,r,school,color);
  const n=grade+1,sy=h-11;
  for(let i=0;i<n;i++){
    const u=mid+(i-(n-1)*.5)*10;
    glint(c,u,sy,5.9,q.edge);
    glint(c,u,sy,4.5,grade>=2?q.seal:grade?q.seal:'#637766');
  }
  if(grade>=2){
    const flash=Math.sin(progress*Math.PI);
    glint(c,mid+r*.76,iconY-r*.8,4.6+flash*4,'#ffffe3');
    glint(c,w-14,h-15,grade===3?6:4,q.foil);
    glint(c,w-23,h-9,2.7+flash*2,'#fff4cc');
  }
  // 第一行依次为技能、品质、流派进度。长文案在窄屏上限宽。
  const bw=compact?40:46,bx=left+(compact?40:47);
  text(c,name,left,row,compact?16:18,q.ink,bx-left-2,'left',800);
  polygon(c,q.seal,bx,row-9,bx+bw-4,row-9,bx+bw,row-5,bx+bw,row+9,bx+4,row+9,bx,row+5);
  text(c,q.name,bx+bw/2,row+.4,compact?11:12,q.print,bw-6,'center',700);
  text(c,label,w-13,row,compact?11:12.5,q.hint,w-bx-bw-17,'right',700);
  text(c,desc,left,h*.536,compact?11.6:13,q.ink,w-left-12,'left',500);
  text(c,hint,left,h*.797,compact?10.8:12,q.hint,w-left-23);
  c.restore();
}

export function mountCards(box,offer,taken,hint,choose,blessings=false){
  box.blessings=blessings;
  box.innerHTML=offer.map((u,i)=>'<button class="up-card" data-i="'+i+'" style="--i:'+i+'" type="button"></button>').join('');
  box.querySelectorAll('.up-card').forEach((b,i)=>{
    const u=offer[i],path=pathOf(u.id),grade=frames[u.id]??0;
    b.card={name:u.name,desc:u.desc,grade,school:path?.name||'行旅',color:path?.color||'#796545',
      label:cardLabel(u,taken),hint:hint(u)};
    if(blessings){
      b.card.quality=papers[grade].name;
      if(u.item){
        b.card.slot=u.item.slot;b.card.label='灯器 · '+SLOT_NAME[u.item.slot];
        b.card.color=grade===1?'#28695f':'#4c5580';
      }else if(special.some(gift=>gift.id===u.id)){
        b.card.label='区域祝福';b.card.color='#a13721';
      }
    }
    if(!window.__PT_MOBILE__){
      b.setAttribute('aria-label',[u.name,papers[grade].name,u.desc,b.card.label,b.card.hint].join('，'));
      b.appendChild(document.createElement('canvas'));
    }
    b.addEventListener('click',()=>choose(i));
  });
  box.reveal=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?1:0;
  paintHand(box);
}

// 低端机最多补绘七帧。扫光后保持静态，沿用游戏现有帧循环。
export function tickCards(box,dt){
  if(box.reveal>=1)return;
  const steps=window.__PT_LOW_END__?7:13,prev=box.reveal;
  box.reveal=Math.min(1,prev+dt/.84);
  if(Math.floor(prev*steps)!==Math.floor(box.reveal*steps))paintHand(box,false);
}

// 网页保留真正的选项按钮。静态纸景只在初始、换签和调整窗口时重绘。
function paintSheet(box,dpr){
  const cv=document.getElementById('blessing-page'),swap=document.getElementById('reroll-ad');
  const bonus=document.getElementById('blessing-bonus');
  const frame=cv.parentElement,style=getComputedStyle(frame);
  const layout=blessingLayout(frame.clientWidth,frame.clientHeight,parseFloat(style.paddingTop)||0,
    parseFloat(style.paddingBottom)||0,box.children.length,swap.hidden,!bonus.hidden);
  const {x,y,w,h,k}=layout;
  frame.style.setProperty('--blessing-end',Math.round(y+h*k)+'px');
  function place(el,[a,b,width,height]){
    Object.assign(el.style,{left:Math.round(x+a*k)+'px',top:Math.round(y+b*k)+'px',
      width:Math.round(width*k)+'px',height:Math.round(height*k)+'px'});
  }
  place(cv,[0,0,w,h]);cv.width=Math.round(cv.clientWidth*dpr);cv.height=Math.round(cv.clientHeight*dpr);
  const c=cv.getContext('2d');c.setTransform(cv.width/w,0,0,cv.height/h,0,0);
  drawBlessingSheet(c,layout);
  layout.list.forEach((rect,i)=>place(box.children[i],rect));
  if(layout.swap)place(swap,layout.swap);
  if(layout.bonus){
    place(bonus,layout.bonus);
    bonus.setAttribute('aria-label',[bonus.textContent,twinFeather.name,twinFeather.desc].join('，'));
  }
}

export function paintHand(box,layout=true){
  const progress=box.reveal??1;
  if(window.__PT_MOBILE__){
    box.style.setProperty('--reveal',String(progress));
    return;
  }
  const scale=Math.min(2,window.devicePixelRatio||1);
  if(layout&&box.blessings)paintSheet(box,scale);
  for(const b of box.children){
    const cv=b.firstElementChild,w=b.clientWidth,h=b.clientHeight;
    if(!w||!h)continue;
    if(cv.width!==Math.round(w*scale)||cv.height!==Math.round(h*scale)){
      cv.width=Math.round(w*scale);cv.height=Math.round(h*scale);
    }
    const c=cv.getContext('2d');
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
    drawSkillCard(c,0,0,w,h,b.card,progress);
  }
}
