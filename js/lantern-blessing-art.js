import {twinFeather} from './lantern-trail.js';

// 初灯草甸的书签。两端共用纸页和热区，横屏把题签折到左边。
const titleFont='"STKaiti","KaiTi","Songti SC","SimSun",serif';
const bodyFont='"PingFang SC","Microsoft YaHei",sans-serif';
const tea='#613621',jade='#204d44',red='#ae3721',gold='#ffcf6a',white='#fff7dc';
const seals=['#73674c','#266d91','#844588','#b54a19'];
const tau=Math.PI*2;
const $=id=>document.getElementById(id);
function print(c,s,x,y,size,color,limit,align='left',heading=false){
  const face=heading?'bold ':'500 ',font=heading?titleFont:bodyFont;
  c.font=face+size+'px '+font;
  const w=c.measureText(s).width;
  if(w>limit)c.font=face+(size*limit/w)+'px '+font;
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);
}
function paper(c,fill,...p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function twinkle(c,x,y,r,color){
  paper(c,color,x-r,y,x-r*.23,y-r*.25,x,y-r*1.28,x+r*.23,y-r*.25,x+r,y,x+r*.23,y+r*.25,x,y+r*1.28,x-r*.23,y+r*.25);
}
function strip(c,x,y,w,h,fill){
  c.fillStyle=fill;c.fillRect(x,y,w,h);
}
function shade(c,x,y,w,h,...colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
// 固定纸纤维的位置，亮牌扫光时不消耗战斗随机数。
function grain(c,w,h,n){
  for(let i=1;i<=n;i++){
    const x=i*.61803399%1*w,y=i*i*.41421356%1*h;
    strip(c,x,y,i%5*.7+.4,i%3*.29+.32,i%3?'#94461913':'#fffceb77');
  }
}
function tree(c,x,y,size,green){
  c.save();c.translate(x,y);c.scale(size,size);
  const rust=green?'#6d572d':'#9e3d20';
  const petals=[[-15,-32,14],[13,-30,15],[0,-46,16],[0,-28,14]];
  for(const [dx,dy,r] of petals)circle(c,dx+1,dy+2,r+2,rust);
  for(const [dx,dy,r] of petals)circle(c,dx,dy,r,green?'#c6b65c':'#f89646');
  for(const [dx,dy,r] of petals){
    circle(c,dx-4,dy-r*.5,3,green?'#e0cd72':'#ffc669');
    paper(c,rust,dx,dy,dx+1,dy+6,dx+7,dy+2);
  }
  paper(c,'#733520',-4,0,-2,-22,-17,-34,-2,-27,0,-48,2,-28,17,-39,2,-23,4,0);
  paper(c,'#ab5428',-3,-1,-1,-18,1,-1);
  c.restore();
}
function grove(c,w,h,wide){
  c.save();c.beginPath();c.rect(6,6,w-12,h-6);c.clip();
  const y=h-8;
  circle(c,w-48,y-47,23,'#f4b557');
  for(const [x,dy] of [[w-74,36],[67,50],[43,57]]){
    strip(c,x-16,y-dy,42,3,'#fff1bd');
    strip(c,x,y-dy-5,30,2,'#fff1bd');
  }
  paper(c,'#d5b565',0,y-24,w*.22,y-13,w*.4,y-18,w*.55,y-8,w*.8,y-20,w,y-28,w,y+9,0,y+9);
  paper(c,'#8d9958',0,y-23,w*.32,y-7,w*.6,y-12,w*.75,y-9,w,y-22,w,y+9,0,y+9);
  tree(c,52,y,.7,true);tree(c,20,y,1.13,false);tree(c,w-18,y,.94,true);
  // 灯村的小纸屋。
  const x=w-53;
  paper(c,tea,x-26,y-21,x+2,y-39,x+23,y-19,x+21,y+6,x-23,y+6);
  paper(c,'#ffedb6',x-19,y-19,x+2,y-35,x+18,y-18,x+18,y,x-19,y);
  strip(c,x-8,y-14,14,16,tea);strip(c,x-5,y-11,8,4,gold);
  paper(c,'#91361e',x-28,y-15,x-8,y-40,x+3,y-40,x+26,y-17,x+18,y-17,x+2,y-30,x-13,y-15);
  paper(c,'#e65a2a',x-28,y-18,x-8,y-40,x+2,y-40,x-15,y-18);
  for(let i=0;i<4;i++)strip(c,x-11-i*4.4,y-37+i*5,9,1.2,'#ffb35c');
  for(let i=0;i<24;i++){
    const dx=i<12?10+i*8:w-10-(i-12)*8;
    const dy=y+5-Math.sin(i*5)*3;
    circle(c,dx,dy,9,i%3?'#316353':'#204d44');
    circle(c,dx-2,dy-5,2,i%2?white:gold);
  }
  for(const [x,dy] of [[65,32],[88,17],[w-55,60],[w-82,27]])twinkle(c,x,y-dy,3,white);
  if(!wide){
    strip(c,48,6,2,21,tea);
    circle(c,49,33,10,red);circle(c,49,33,7,'#ffaf35');
    paper(c,white,49,25,52,33,49,40,46,33);
    strip(c,42,22,14,3,tea);strip(c,44,41,10,3,tea);strip(c,48,44,2,7,red);
  }
  c.restore();
}

export function blessingLayout(W,H,top,bottom,count,prize,bonusVisible=false){
  const room=H-top-bottom,wide=room<490&&W>room*1.1;
  const end=113+count*110;
  // 金签不占普通三选一。只有「看视频」按钮响应点按，查看金签文字不会唤起视频。
  const ribbon=bonusVisible&&!prize?(wide?[15,132,176,99]:[16,end,332,64]):null;
  const bonus=ribbon?(wide?[24,180,158,45]:[208,end+8,132,46]):null;
  const w=wide?556:364,h=wide?322:end+(prize?47:90)+(ribbon?72:0);
  const k=Math.min(1.32,(W-14)/w,(room-12)/h);
  const x=(W-w*k)/2,y=top+(room-h*k)/2;
  const list=Array.from({length:count},(_,i)=>wide?[209,13+i*98,331,93]:[16,113+i*110,332,102]);
  const swap=prize?null:wide?[17,bonus?239:212,174,45]:[92,h-88,180,46];
  return {w,h,k,x,y,wide,list,swap,ribbon,bonus};
}

function drawFeatherGift(c,ribbon,bonus,wide){
  const [x,y,w,h]=ribbon,[bx,by,bw,bh]=bonus;
  const btn=$('blessing-bonus');
  c.save();c.translate(x,y);
  strip(c,2,3,w-4,h-2,'#996126');
  paper(c,shade(c,0,0,w,h,'#ffcf67','#fff1bb','#f6bb4b'),0,4,5,0,w-6,0,w,5,w,h-6,w-5,h-2,6,h-2,0,h-6);
  grain(c,w,h,130);
  c.strokeStyle='#9b591f';c.lineWidth=1;c.strokeRect(3,3,w-6,h-8);
  const ty=wide?17:19;
  c.save();c.translate(25,ty+1);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    paper(c,'#a95319',0,9,1,-3,15,-11,12,-2,8,0,10,1,7,5);
    paper(c,white,0,9,1,-3,14,-10);
    c.restore();
  }
  twinkle(c,0,-6,3.6,red);c.restore();
  print(c,twinFeather.name,46,ty,18,tea,84,'left',true);
  strip(c,133,ty-9,34,17,red);
  print(c,'稀世',150,ty,12,white,31,'center',true);
  print(c,twinFeather.desc,wide?88:94,wide?38:44,13.5,tea,wide?158:168,'center');
  c.restore();
  strip(c,bx+1,by+3,bw-2,bh-3,'#644423');
  paper(c,btn.disabled?'#847351':jade,bx+3,by,bx+bw,by+1,bx+bw-2,by+bh-4,bx,by+bh-3);
  c.strokeStyle=gold;c.lineWidth=.8;c.strokeRect(bx+6,by+5,bw-12,bh-14);
  const cy=by+bh/2-1;
  paper(c,gold,bx+14,cy-6,bx+14,cy+6,bx+23,cy);
  print(c,btn.textContent,bx+bw/2+8,cy,14,white,bw-37,'center',true);
}

export function drawBlessingSheet(c,{w,h,wide,swap,ribbon,bonus}){
  const side=wide?208:w,mid=side/2;
  // 绿色封皮、叠纸断面和露在外面的红书签。
  strip(c,2,4,w-3,h-4,'#321e15');strip(c,0,1,w-2,h-4,jade);
  for(let i=3;i>0;i--)strip(c,4,3+i*2,w-10,h-15,i%2?'#bb8247':'#ffe2a4');
  strip(c,5,3,w-11,h-16,shade(c,0,0,15,h,'#ffedbf','#f1ce8a','#f9e0a7'));
  strip(c,6,5,w-13,h-19,shade(c,0,0,w,10,'#a86e2d25','#fffbdd6e','#a86e2d2e'));
  grain(c,w-8,h-14,870);
  paper(c,red,w-51,h-24,w-32,h-24,w-32,h,w-41,h-5,w-51,h);
  if(wide)strip(c,197,4,8,h-17,shade(c,197,0,8,0,'#a6632411','#91582660','#fff2c473'));
  const folded=wide&&!!bonus;
  if(folded){
    c.save();c.translate(2,44);c.scale(.65,.65);
    grove(c,(side-4)/.65,126,true);c.restore();
  }else grove(c,side,wide?190:105,wide);
  const ty=folded?34:wide?49:41,sy=folded?63:wide?81:72;
  print(c,$('upgrade-title').textContent,mid,ty,32,tea,150,'center',true);
  for(const sign of [-1,1])twinkle(c,mid+sign*78,ty,4,red);
  print(c,$('upgrade-level').textContent,mid,sy,13.5,'#7c4022',wide?182:196,'center');
  if(bonus)drawFeatherGift(c,ribbon,bonus,wide);
  if(swap){
    const [x,y,bw,bh]=swap,btn=$('reroll-ad');
    strip(c,x,y+4,bw,bh-4,'#79391d');
    paper(c,btn.disabled?'#8d7656':red,x+4,y,x+bw,y+1,x+bw-3,y+bh-4,x,y+bh-3);
    c.strokeStyle='#edb86b';c.lineWidth=.8;c.strokeRect(x+7,y+5,bw-14,bh-14);
    for(const sign of [-1,1])twinkle(c,mid+sign*72,y+20,3,gold);
    print(c,btn.textContent,mid,y+21,15,white,bw-43,'center',true);
  }
  const note=swap?'同系祝福达 3、6 层，解锁额外效果':'本册生效 · 灯器会替换同部位装备';
  if(folded)print(c,'同系达 3、6 层解锁额外效果',mid,296,12,tea,175,'center');
  else if(wide){
    const lines=note.split(swap?'，':' · ');
    lines.forEach((line,i)=>print(c,line,mid,swap?274+i*17:232+i*20,13,tea,175,'center'));
  }else print(c,note,mid,h-27,12.5,tea,w-116,'center');
}

// 折纸纹样从左侧色纸上铺开。保留流派颜色，品质另用小印和星数标明。
export function emblem(c,key){
  if(key==='飞羽'){
    paper(c,'#f8b44f',-25,-15,-6,-8,1,6,-8,10);
    paper(c,white,-25,-15,-5,-1,23,-17,8,6,-5,10,-17,18,-11,7);
    paper(c,'#e7a95d',-6,7,23,-17,6,3);
    paper(c,'#ffc552',-10,6,-3,-16,1,-18,6,-10,0,-12,-1,-3);
  }else if(key==='朱砂'){
    paper(c,gold,-17,4,-11,-11,-9,-5,-1,-24,8,-12,8,-3,15,-12,19,2,11,14,1,19,-12,15);
    paper(c,'#ef6f2e',-12,10,-10,1,-6,2,0,-14,5,-1,12,-3,13,8,5,16,-5,17);
    paper(c,white,-7,10,1,-5,7,8,4,15,0,18,-4,16);
  }else if(key==='霜灯'){
    for(let i=0;i<6;i++){
      c.rotate(tau/6);
      paper(c,white,-1.5,0,-1.5,-10,-7,-14,-7,-17,-1.5,-14,0,-23,1.5,-14,7,-17,7,-14,1.5,-10,1.5,0);
      paper(c,'#a6e4ef',0,-2,7,-10,7,-5);
    }
    circle(c,0,0,4,gold);
  }else if(key==='鸣雷'){
    paper(c,'#a59cd4',-22,0,-16,-12,-5,-14,13,-9,19,-12,22,-2);
    paper(c,gold,0,-20,14,-20,5,-4,17,-4,-10,22,-4,4,-17,4);
    paper(c,white,0,-20,9,-20,-5,0,-17,4);
  }else if(key==='震山'){
    paper(c,gold,-24,13,-15,-8,-10,-3,1,-20,11,-4,16,-11,24,13);
    paper(c,'#d57737',-2,13,1,-20,12,13);
    paper(c,white,-8,-5,1,-20,9,-7,2,-10,-2,-5,-3,-9);
    paper(c,tea,3,-2,-5,6,0,6,-3,17,9,3,3,4);
  }else if(key==='星环'){
    c.save();c.rotate(-.45);c.scale(1,.45);
    c.beginPath();c.arc(0,0,22,0,tau);c.strokeStyle='#ffd393';c.lineWidth=2;c.stroke();c.restore();
    twinkle(c,0,0,15,white);twinkle(c,13,-13,6,gold);twinkle(c,-15,11,4,gold);
  }else if(key==='armor'){
    paper(c,white,-8,-17,0,-9,8,-17,20,-8,14,0,11,-2,13,15,-13,15,-11,-2,-14,0,-20,-8);
    paper(c,'#efa240',-8,-17,0,-9,8,-17,11,-14,0,-3,-11,-14);
    paper(c,red,-12,5,12,5,12,10,-12,10);
  }else if(key==='boots'){
    paper(c,white,-12,-17,7,-17,4,2,18,7,19,13,-15,13);
    paper(c,gold,-15,-18,10,-18,9,-11,-15,-11);
    strip(c,-15,11,34,4,red);twinkle(c,-4,-2,5,'#ce7140');
  }else if(key==='weapon'){
    paper(c,white,-17,17,10,-19,19,-19,18,-9);
    paper(c,'#db9144',-17,17,19,-19,18,-9);
    paper(c,red,2,-14,14,-2,9,2,-2,-10);
  }else if(key==='行旅'){
    paper(c,'#f09a3c',-10,-12,10,-12,16,-6,13,9,7,13,-7,13,-13,9,-16,-6);
    paper(c,gold,-6,-12,6,-12,8,-4,6,12,-6,12,-8,-4);
    paper(c,tea,-14,-10,-6,-16,6,-16,14,-10);
    paper(c,white,-10,-12,0,-20,10,-12);
    strip(c,-9,11,18,3,tea);strip(c,-1,14,2,6,gold);
    twinkle(c,0,0,7,white);
  }else{
    c.rotate(.22);strip(c,-12,-18,24,34,white);strip(c,-9,-15,18,28,red);
    strip(c,-2,15,4,7,gold);twinkle(c,0,-1,8,gold);
  }
}

export function drawBlessingCard(c,x,y,width,height,card,progress){
  const {name,desc,label,hint,grade,quality,school,color,slot}=card;
  const w=332,h=height/width*w-5;
  c.save();c.translate(x,y);c.scale(width/w,width/w);
  paper(c,'#a26c39',0,5,w,3,w-1,h+4,2,h+5);
  paper(c,'#c38d4f',0,1,w,0,w-1,h+1,2,h+1);
  paper(c,shade(c,0,0,w,h,'#efd3a0','#fff9e3','#fff0ca'),1,2,w-1,1,w-2,h,3,h);
  c.save();c.clip();
  paper(c,color,0,0,80,0,74,13,77,34,68,51,74,h-18,65,h,0,h);
  paper(c,'#fff4bd2c',0,6,57,29,75,h-15,33,h-29,0,h-16);
  paper(c,'#38282038',0,h*.64,22,h*.49,41,h*.68,78,h*.58,69,h,0,h);
  grain(c,w,h,214);
  const cy=h*.425;
  c.save();c.translate(37,cy);
  circle(c,0,0,27,'#fff4c52b');
  emblem(c,slot||school);c.restore();
  for(let i=0;i<=grade;i++)twinkle(c,36+(i-grade*.5)*10,h-15,4.3,gold);
  twinkle(c,16,cy-16,3.7,white);
  twinkle(c,58,cy+14,3+Math.sin(progress*Math.PI)*3,gold);
  if(grade&&progress>0&&progress<1){
    const sx=progress*(w+140)-70;
    strip(c,0,0,w,h,shade(c,sx-53,0,82,36,'#fffbea00','#fffbe871','#ffeb9d00'));
  }
  c.restore();
  const left=88,ty=h*.255,bx=left+name.length*20+7;
  print(c,name,left,ty,20,tea,106,'left',true);
  c.save();c.translate(bx,ty);c.rotate(-.045);
  strip(c,0,-9,33,18,seals[grade]);print(c,quality,16.5,0,11.5,white,29,'center');
  c.restore();
  print(c,label,w-14,ty,12.5,color,w-bx-52,'right');
  print(c,desc,left,h*.53,14.5,'#38291d',w-left-12);
  strip(c,left,h*.667,w-left-15,.7,'#b77f425e');
  twinkle(c,left+4,h*.818,3.2,color);
  print(c,hint,left+14,h*.818,12.6,jade,w-left-24);
  c.restore();
}
