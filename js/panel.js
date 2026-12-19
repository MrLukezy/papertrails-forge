// 微信 Canvas 与浏览器共用绘制和按钮坐标。战斗界面只在数据变化时刷新。
const gold='#f3cc83', cream='#fff3ce', ink='#193f3c', shadow='#132d2a', red='#bd4427';
const tau=Math.PI*2;
const font='Georgia,"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
function text(c,s,x,y,n,color,align='left',weight=700) {
  c.font=weight+' '+n+'px '+font;
  c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=color;c.fillText(s,x,y);
}
function poly(c,color,...pts) {
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<pts.length;i+=2) i?c.lineTo(pts[i],pts[i+1]):c.moveTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
function disc(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function arc(c,x,y,r,color,size=1,end=1) {
  c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.arc(x,y,r,-Math.PI/2,tau*(end-.25));c.stroke();
}
function pill(c,x,y,w,h,bg) {
  const r=Math.min(w,h)/2;
  c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fillStyle=bg;c.fill();
}
function star(c,x,y,r,color) {
  poly(c,color,x,y-r,x+r*.26,y-r*.22,x+r,y,x+r*.24,y+r*.22,x,y+r,x-r*.24,y+r*.22,x-r,y,x-r*.26,y-r*.22);
}

export function crest(c,x,y,r,kind,color) {
  c.save(); c.translate(x,y);c.scale(r/24,r/24);
  disc(c,0,2,24,'#513626');disc(c,0,0,24,'#fbe2a4');disc(c,0,0,22,color);
  arc(c,0,0,19.4,'rgba(255,241,193,.48)',.85);
  for(let i=0;i<4;i++){star(c,20,0,3.6,cream);c.rotate(Math.PI*.5);}
  if(kind==='lamp') {
    poly(c,'#ffb647',-8,-9,8,-9,12,-4,10,6,5,10,-5,10,-11,6,-12,-4);
    poly(c,'#ffde75',-5,-9,5,-9,7,-3,6,7,3,10,-3,10,-6,7,-7,-3);
    poly(c,'#fffacb',-2,-9,2,-9,3,5,0,10,-3,4);
    poly(c,'#522717',-11,-8,-6,-12,6,-12,11,-8);
    poly(c,'#f8e1a6',-8,-10,0,-15,8,-10);
    poly(c,'#612c1f',-8,8,8,8,5,11,-5,11);
    poly(c,gold,0,10,2.5,16,-2.5,16);
    star(c,5,0,5,'white');
  } else if(kind==='hero'){
    poly(c,red,-14,15,-8,5,6,4,14,15,0,21);
    poly(c,cream,-12,-4,12,-4,8,6,0,10,-8,6);
    disc(c,-4,1,1.6,shadow);disc(c,4,1,1.6,shadow);
    poly(c,'#ec8a29',-19,-3,0,-16,19,-3,0,0);
    poly(c,'#ffd063',-19,-3,0,-16,2,-1);
    disc(c,0,-16,2.7,red);
    poly(c,'#ff7442',-10,6,3,10,11,6,2,14);
  } else if(kind==='飞羽') {
    poly(c,'#ffe2a1',-17,-8,-2,-4,0,-11,3,-4,17,-9,8,4,1,8,-7,4);
    poly(c,'#fff9e4',-17,-8,0,2,17,-9,2,7,-4,14,-3,5);
    poly(c,'#c8954c',0,2,17,-9,4,3,1,8);
  } else if(kind==='朱砂') {
    poly(c,'#ffbd42',-12,5,-9,-7,-6,-3,1,-16,6,-4,10,-9,12,4,7,12,-3,14);
    poly(c,'#fffae1',-6,6,0,-7,4,2,6,9,0,14);
  } else if(kind==='霜灯') {
    c.strokeStyle='#ddfcff';c.lineWidth=2.1;
    for(let i=0;i<6;i++) {
      c.rotate(tau/6);c.beginPath();c.moveTo(0,0);c.lineTo(0,15);
      c.moveTo(-4,11);c.lineTo(0,7);c.lineTo(4,11);c.stroke();
    }
    disc(c,0,0,3.6,gold);
  } else if(kind==='震山'){
    poly(c,'#deb267',-16,10,-9,-6,-5,-2,1,-14,8,-1,12,-6,17,10);
    poly(c,cream,-5,0,1,-14,6,-4,1,-7);
    poly(c,'#743a1b',0,-4,-4,5,0,5,-2,13,6,1,1,1);
  } else if(kind==='鸣雷'){
    poly(c,'#b3a3ff',-16,5,-10,-5,14,-6,17,2);
    poly(c,'#fff2b0',2,-16,-11,3,-3,3,-7,16,12,-4,4,-4,10,-16);
    poly(c,cream,-11,3,3,-14,-3,3);
  } else if(kind==='星环'){
    c.save();c.rotate(-.46);c.scale(1,.48);arc(c,0,0,16,'#ffbed9',2);c.restore();
    star(c,0,0,13,cream);star(c,12,-8,5,gold);star(c,-11,8,4,gold);
  } else if(kind==='boss'){
    for(const k of [-1,1]){
      poly(c,'#fff0c0',0,-7,8*k,-5,14*k,-15,13*k,5,0,14);
      poly(c,'#8c342f',2*k,4,10*k,-1,8*k,5,3*k,6);
      poly(c,gold,0,9,11*k,7,0,15);
    }
    star(c,0,-5,5,red);
  } else star(c,0,0,14,cream);
  c.restore();
}

function meter(c,x,y,w,h,f,main,hi) {
  pill(c,x-1,y-1,w+2,h+2,'#102626');
  pill(c,x,y,w,h,'#355755');
  if (f<=0) return;
  const len=Math.max(3,w*Math.min(1,f));
  pill(c,x,y,len,h,main);
  pill(c,x+1,y,Math.max(1,len-2),h*.36,hi);
}

function enamel(c,x,y,r,center,edge){
  const fill=c.createRadialGradient(x-r*.25,y-r*.38,0,x,y,r);
  fill.addColorStop(0,center);fill.addColorStop(1,edge);
  return fill;
}
function ribbon(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));
  return g;
}
// 草甸的页签与操作盘都用暖色叠纸。切口、压线和下沿露出的衬纸按逻辑像素绘制。
const umber='#5d351e',sealRed='#ab3821',pine='#20564c';
export function paperSlip(c,x,y,w,h,color=null){
  const cut=(v,fill)=>poly(c,fill,x,v+2,x+w-5,v,x+w,v+4,x+w-.8,v+h-1,x+4,v+h,x+.5,v+h-3);
  cut(y+3,'#52290e47');cut(y+1.5,'#9a582f');cut(y,'#ffebbb');
  cut(y-.8,color||ribbon(c,y,h,'#fff8e0','#ffefcd','#f8ddb2'));
  poly(c,color?'#ffde833f':'#b8783540',x+w-8,y,x+w-.2,y+8,x+w-8,y+7);
}
function portraitSeal(c,x,y,hearts){
  const img=hearts.face;
  const width=img?.naturalWidth||img?.width,height=img?.naturalHeight||img?.height;
  if(!width||!height)return crest(c,x,y,27,'hero','#488477');
  c.save();c.translate(x,y);
  disc(c,0,1,27.8,hearts.boy?'#693b23':'#592327');disc(c,0,0,27,hearts.boy?'#fff0ca':ribbon(c,-25,50,'#fff9c9','#ffa432','#ffe6ae'));
  disc(c,0,0,25.2,hearts.boy?'#b97139':'#752b27');
  disc(c,0,0,23.8,hearts.boy?'#ffd988':enamel(c,0,0,24,'#fff6be','#ec8b42'));
  c.save();c.clip();
  const [u,v,k]=hearts.boy?[.104,.013,.31]:[.15,0,.64];
  c.drawImage(img,u*width,v*height,width*k,height*k,-24,-24,48,48);
  c.restore();
  if(!hearts.boy){
    for(const d of [-1,1]){
      const s=d*25;
      poly(c,'#ffbb53',s-5,0,s,-6,s+5,0,s,6);star(c,s,0,4,cream);
    }
    star(c,-14,-21,4.8,'#fffedd');star(c,16,-18,3,'#ffecb4');
  }
  c.restore();
}

function meadowHeader(c,w,y,el,bind){
  const hearts=el('hp'),max=hearts.children.length;
  let hp=0;
  for(const h of hearts.children)if(h.classList.contains('on'))hp++;
  const [tail,hit,broken,shield]=hearts.style.getPropertyValue('--bar-state').split(',').map(Number);
  const left=71,right=Math.min(w-63,346),length=right-left-49;
  paperSlip(c,27,y,right-27,47);
  const coins=el('gold').textContent.slice(2);
  text(c,coins,right-10,y+12,12,umber,'right');
  const coin=right-20-c.measureText(coins).width;
  disc(c,coin,y+12,6.5,'#a45818');disc(c,coin,y+11,5.5,'#ffbe38');
  arc(c,coin,y+11,4.4,'#ffef90',1);
  c.fillStyle='#9b4b1f';c.fillRect(coin-1.8,y+9.3,3.6,3.6);
  c.fillStyle=umber;c.font='700 13px '+font;c.textAlign='left';c.textBaseline='middle';
  c.fillText(el('zone').textContent,left,y+12,coin-left-11);
  c.save();if(broken)c.translate(-2,0);
  const unit=length/Math.max(1,max);
  pill(c,left-1,y+21,length+2,11,'#8b4b2b');
  pill(c,left,y+22,length,9,'#bd926e');
  if(tail>hp*10)pill(c,left,y+22,unit*Math.min(max,tail/10),9,'#ffcd63');
  if(hp)pill(c,left,y+22,hp*unit,9,hit?'#fff9e6':ribbon(c,y+22,9,'#ff9561','#ef5830','#be3924'));
  for(let i=1;i<max;i++){
    c.fillStyle='#74341c';c.fillRect(left+unit*i,y+22,.9,9);
    c.fillStyle='#ffe5ac';c.fillRect(left+unit*i+1,y+22,.9,9);
  }
  if(shield)poly(c,shield===2?'#41d6cd':'#748576',left-5,y+23,left,y+20,left+5,y+23,left+4,y+30,left,y+34,left-4,y+30);
  c.restore();
  const xp=parseFloat(el('xpfill').style.width)/100;
  pill(c,left,y+36,length,5,'#dbc299');
  if(xp>0)pill(c,left,y+36,length*xp,5,'#29876c');
  text(c,hp+'/'+max,right-10,y+29,12,sealRed,'right');
  portraitSeal(c,38,y+23,hearts);
  poly(c,sealRed,7,y+38,69,y+38,66,y+46,69,y+54,7,y+54,10,y+46);
  text(c,el('level').textContent+'  属性',38,y+46,10,cream,'center');
  bind(el('profile-btn'),7,y-3,62,59);
  const pause=w-33;
  paperSlip(c,pause-20,y+2,40,40);
  for(const d of [-1,1])pill(c,pause+4.7*d-2.4,y+14,4.8,17,umber);
  bind(el('pause-btn'),pause-23,y,46,46);

  // 提示签留出一行，分支流派排在同一行，避开右侧地图和下方领取入口。
  const label=el('wave').textContent,alert=label.includes('留意来路');
  c.font='700 12px '+font;
  const room=w>=520&&w<800&&!el('foe-life').hidden?w-310:w;
  const n=Math.min(c.measureText(label).width,room-53);
  paperSlip(c,13,y+60,n+29,23,alert?sealRed:null);
  const tone=alert?cream:umber;
  star(c,24,y+72,5.6,alert?'#ffde84':sealRed);
  c.fillStyle=tone;c.textAlign='left';
  c.fillText(label,34,y+72,n);
  const paths=el('upgrade-chips').textContent;
  if(paths){
    const len=c.measureText(paths).width+17;
    if(n+len+62<room){
      paperSlip(c,n+49,y+60,len,23,pine);
      text(c,paths,n+57,y+72,12,cream);
    }
  }
}

export function drawHeader(c,w,top,el,bind) {
  const y=top+9;
  const right=Math.min(w-61,344);
  c.save();
  if(el('hp').boy){
    meadowHeader(c,w,y,el,bind);
    c.restore();return;
  }
  // 旅人头像压在翠绿卷首，血量、经验各有固定刻度。
  pill(c,14,y+3,right-14,49,'rgba(42,32,20,.38)');
  const story=!!el('hp').face;
  pill(c,14,y,right-14,49,story?ribbon(c,y,49,'#fff8cc','#d08833','#ffd596'):gold);
  pill(c,15,y+1,right-16,47,story?ribbon(c,y,49,'#277674','#143e47','#162638'):ink);
  if(story){
    c.save();c.clip();c.globalAlpha=.17;
    for(let i=0;i<12;i++)arc(c,right-i*24,y+49,13,gold,1);
    c.restore();
    star(c,right-44,y+1,3,cream);star(c,81,y+48,3,cream);
  }
  const left=71;
  const width=right-left-14;
  text(c,el('zone').textContent,left,y+13,12.5,cream);
  const goldText=el('gold').textContent.slice(2);
  text(c,goldText,right-15,y+13,12,gold,'right');
  const coin=right-26-c.measureText(goldText).width;
  disc(c,coin,y+12,6.2,'#e49635');disc(c,coin,y+11,5.2,'#ffdc78');
  c.fillStyle='#bd701f';c.fillRect(coin-1.6,y+9.5,3.2,3.2);
  const hearts=el('hp').children;
  let hp=0;
  for(const h of hearts) if(h.classList.contains('on'))hp++;
  const [tail,hit,broken,shield]=el('hp').style.getPropertyValue('--bar-state').split(',').map(Number);
  c.save();if(broken)c.translate(-2,0);
  meter(c,left,y+23,width-42,9,hp/hearts.length,hit?'#fff5d2':story?ribbon(c,y+23,9,'#ffb74f','#ff6641','#c3264a'):'#ec654c','#ffae77');
  if(story&&hearts.length){
    for(let i=1;i<hearts.length;i++){
      const x=left+i*(width-42)/hearts.length;
      c.fillStyle='#53132f88';c.fillRect(x,y+23,1,9);
      c.fillStyle='#ffefbe80';c.fillRect(x+1,y+23,.75,9);
    }
    if(hp>0)star(c,left+hp*(width-42)/hearts.length-4,y+25,3.65,'#fffacb');
  }
  if(tail>hp*10){
    const unit=(width-42)/hearts.length;
    c.fillStyle='#ffe6ac';c.fillRect(left+hp*unit,y+23,unit*(Math.min(hearts.length,tail/10)-hp),9);
  }
  if(shield)poly(c,shield===2?'#89fafa':'#748576',left-5,y+23,left,y+20,left+5,y+23,left+4,y+30,left,y+34,left-4,y+30);
  c.restore();
  meter(c,left,y+37,width-42,story?5:3.5,parseFloat(el('xpfill').style.width)/100,'#66d2bb','#dcffde');
  text(c,hp+'/'+hearts.length,right-14,y+29,12,cream,'right');
  if(story){
    portraitSeal(c,38,y+23,el('hp'));
    poly(c,gold,5,y+38,71,y+38,68,y+46,71,y+55,5,y+55,8,y+46);
    poly(c,'#8f2927',7,y+39,69,y+39,66,y+46,69,y+54,7,y+54,10,y+46);
    bind(el('profile-btn'),7,y-3,62,59);
  }else{
    crest(c,38,y+23,27,'hero','#488477');
    pill(c,18,y+38,40,15,'#713923');
  }
  text(c,el('level').textContent+(story?'  属性':''),38,y+46,10,cream,'center');
  const pauseX=w-33;
  disc(c,pauseX,y+25,21,'#513626');disc(c,pauseX,y+23,21,gold);disc(c,pauseX,y+23,19,ink);
  for(const i of [-1,1])pill(c,pauseX+4*i-2,y+16,4,14,cream);
  bind(el('pause-btn'),pauseX-23,y,46,46);
  const boss=el('bossbar').classList.contains('on');
  if (boss) {
    const len=Math.min(392,w-28),x=(w-len)/2,by=y+58;
    pill(c,x,by,len,41,'#382837');pill(c,x+2,by+2,len-4,37,'#473043');
    crest(c,x+20,by+20,21,'boss','#813032');
    const name=el('bossname').textContent.split('   ');
    text(c,name[0],x+47,by+14,12.5,cream);
    text(c,name[1]||'',x+len-15,by+14,12,'#ffd38c','right');
    const ratio=parseFloat(el('bossfill').style.width)/100;
    meter(c,x+47,by+25,len-65,7,ratio,'#df5351','#ff9883');
    const pressure=parseFloat(el('bossfill').style.getPropertyValue('--pressure'));
    if(pressure>0){
      pill(c,x+47,by+34,len-65,3,'#2c1822');
      pill(c,x+47,by+34,Math.max(3,(len-65)*pressure/100),3,pressure>=100?cream:'#ffbc44');
    }
    const cuts=name[0].includes('/3')?[.3,.66]:[name[0].startsWith('墨团')?.55:.43];
    for(const cut of cuts) {
      const u=x+47+(len-65)*cut;
      poly(c,gold,u-2,by+23,u+2,by+23,u,by+33);
    }
  } else {
    const label=el('wave').textContent;
    c.font='600 12px '+font;
    const n=c.measureText(label).width;
    const route=el('route-btn'),track=route.classList.contains('on');
    if(track){
      const side=route.textContent==='支线';
      pill(c,12,y+60,n+91,29,'#89633b');pill(c,12,y+58,n+91,29,side?'#8aefda':gold);
      pill(c,13,y+59,n+89,27,ink);pill(c,14,y+60,53,25,side?'#8aefda':gold);
      text(c,'行程 ›',41,y+73,13,ink,'center');
      text(c,label,76,y+73,12.5,cream);
      bind(route,10,y+53,n+95,42);
    }else{
      if(story){
        const alert=label.includes('留意来路');
        const end=n+55;
        poly(c,'#ffcd78',9,y+72,19,y+60,end-10,y+60,end,y+72,end-10,y+85,19,y+85);
        poly(c,alert?'#8e2533eb':'#152f3be8',11,y+72,20,y+61,end-11,y+61,end-2,y+72,end-11,y+84,20,y+84);
        star(c,end-9,y+72,3,cream);
      }else pill(c,14,y+61,n+35,23,'rgba(21,53,46,.87)');
      star(c,26,y+72,5,'#ffce6f');
      text(c,label,36,y+73,12,cream,'left',600);
    }
    const paths=el('upgrade-chips').textContent;
    if(paths) {
      const sz=c.measureText(paths).width+20;
      if(sz+n+(track?125:65)<w){
        pill(c,w-sz-12,y+61,sz,23,'rgba(21,53,46,.87)');
        text(c,paths,w-22,y+73,11.5,'#ffe0a2','right',600);
      }
    }
  }
  const chain=el('chain').textContent;
  if(chain) {
    const cy=y+(boss?124:106);
    c.save();c.translate(46,cy);c.rotate(-.085);
    poly(c,'#a83220',-28,-13,36,-12,29,-1,34,11,-28,13,-32,-4);
    text(c,chain,0,0,15,'#fff1ad','center');c.restore();
  }
  c.restore();
}

function bottle(c,kind,x,y,empty) {
  const color=empty?'#7e9388':kind==='heal'?'#e15038':kind==='swift'?'#278a85':'#9761ba';
  c.save();c.translate(x,y);
  poly(c,'#693a20',-5,-12,5,-12,4,-6,-4,-6);
  poly(c,'#e4ad5a',-5,-13,5,-13,5,-10,-5,-10);
  disc(c,0,3,10,'#5e5141');disc(c,0,2,9.3,'#fffad6');
  c.fillStyle='#fffad6';c.fillRect(-4.6,-9,9.2,8);
  pill(c,-6,-10,12,3,'#997640');
  disc(c,0,3,7.8,color);
  if(kind==='heal'){
    c.fillStyle=cream;c.fillRect(-4,2,8,2);c.fillRect(-1,-1,2,8);
  }else if(kind==='swift')poly(c,cream,-1,-2,-4,4,-1,4,-2,8,4,1,1,1,3,-2);
  else star(c,0,3,6,cream);
  disc(c,-4,-2,1.35,'white');c.restore();
}

// 只在对应按键上描一圈亮边。纸签和箭头不另占触摸热区。
function lessonSeal(c,x,y,r,button){
  const glow=(1-Math.cos((button.guidePhase||0)*tau/14))*.5;
  const d=r+1+glow*2;
  const touch=window.__PT_MOBILE__||navigator.maxTouchPoints>0;
  const label=button.id==='light-btn'?(touch?'燃灯清弹':'空格 燃灯'):
    button.id==='crane-btn'?(touch?'纸鹤追敌':'K 纸鹤'):(touch?'翻滚避险':'J 翻滚');
  c.save();
  arc(c,x,y,d,'#174b41',5);
  arc(c,x,y,d,'#ffe178',2.8);
  c.save();c.translate(x,y);if(r===38)c.rotate(Math.PI/4);
  const u=-d-6;
  poly(c,pine,u-13,-10,u+2,0,u-13,10);
  poly(c,'#ffdf75',u-11,-6,u-2,0,u-11,6);
  c.restore();
  for(const side of [-1,1])star(c,x+side*d*.82,y-d*.57,4+glow*3,'#fffbc9');
  paperSlip(c,x-30,y+r-19,60,19,pine);
  text(c,label,x,y+r-9,12.5,cream,'center');c.restore();
}
function paperMedal(c,x,y,r,ready,button,fill){
  // 压在奶白纸边上的朱印，冷却时用外圈显示读秒进度。
  disc(c,x,y+3,r,'#48221466');
  disc(c,x,y+1.4,r,'#804128');
  disc(c,x,y,r,cream);
  disc(c,x,y,r-3,ready?fill:'#725c47');
  arc(c,x,y,r-5,'#ffefc778',.9);
  if(!ready){
    arc(c,x,y,r-1.8,'#ad8155',3.6);
    arc(c,x,y,r-1.8,'#ffda69',3.6,Number(button.style.getPropertyValue('--ready')));
  }
  if(ready)for(const side of [-1,1])star(c,x+side*(r-4),y-3,3.8,cream);
}
function paperName(c,x,y,w,label,size){
  paperSlip(c,x-w/2,y,w,16);
  text(c,label,x,y+8.5,size,umber,'center');
}
function action(c,button,x,y,name,bird,bind,story,meadow){
  const ready=!button.classList.contains('cool');
  if(meadow)paperMedal(c,x,y,28,ready,button,bird?'#207874':'#ad5827');
  else{
    disc(c,x,y+3,29,'#633522');
    disc(c,x,y,29,ink);
    arc(c,x,y,27,'#866949',2.6);
    arc(c,x,y,27,ready?gold:'#fff0b9',2.6,Number(button.style.getPropertyValue('--ready')));
    const base=bird?'#247c80':'#965129';
    disc(c,x,y,23,story?enamel(c,x,y,23,bird?'#4ee4e2':'#ffae57',bird?'#0e4b73':'#8a3328'):base);
    if(story&&ready)for(const d of [-1,1]){
      star(c,x+d*26,y,4.6,'#fff2a8');star(c,x+d*14,y-12,2.4,cream);
    }
  }
  if(!ready){
    if(!meadow)disc(c,x,y,23,'#112e32bd');
    text(c,button.textContent,x,y-4,17,cream,'center');
  }else if(bird){
    poly(c,cream,x-18,y-14,x-5,y-8,x+13,y-17,x+8,y-2,x-1,y+5);
    poly(c,gold,x-9,y+2,x+14,y-11,x+8,y,x+1,y+6);
    poly(c,'#fffcde',x+1,y+6,x+12,y-7,x+19,y-4,x+12,y-3);
  }else{
    c.beginPath();c.arc(x,y-4,11,.7,5.7);c.strokeStyle=cream;c.lineWidth=3;c.stroke();
    poly(c,gold,x+2,y-11,x+14,y-4,x+12,y-17);
    poly(c,cream,x-6,y-2,x+4,y-9,x,y-3,x+7,y-5,x-3,y+2,x,y-3);
  }
  if(meadow)paperName(c,x,y+10,38,name,11.5);
  else{
    pill(c,x-20,y+9,40,17,ink);
    text(c,name,x,y+18,11.5,cream,'center');
  }
  if(ready&&button.classList.contains('learn'))lessonSeal(c,x,y,30,button);
  bind(button,x-30,y-30,60,60);
}

function drawAttacks(c,x,y,el,bind) {
  const light=el('light-btn'),ready=!light.classList.contains('cool');
  const story=!!el('hp').face,meadow=el('hp').boy;
  if(ready) {
    const g=c.createRadialGradient(x,y,32,x,y,51);
    g.addColorStop(0,'rgba(255,207,85,.65)');g.addColorStop(1,'rgba(255,226,135,0)');
    disc(c,x,y,51,g);
  }
  if(meadow){
    paperMedal(c,x,y,36,ready,light,'#bd3821');
    if(ready)crest(c,x,y-5,25,'lamp','#cd4222');
  }else{
    disc(c,x,y+3,37,'#6a3628');
    disc(c,x,y,37,ink);
    arc(c,x,y,35,'#91734e',3);
    arc(c,x,y,35,'#ffda74',3,Number(light.style.getPropertyValue('--ready')));
    if(story&&ready){
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        star(c,x+35*Math.cos(a),y+35*Math.sin(a),i%3?2.5:5,'#fff5bb');
      }
    }
    crest(c,x,y-4,29,'lamp',ready?(story?enamel(c,x,y-5,28,'#ffad42','#b41e32'):'#c54a26'):'#535c59');
  }
  if(!ready) {
    if(!meadow)disc(c,x,y-4,27,'rgba(16,42,39,.7)');
    text(c,light.textContent,x,y-4,23,cream,'center');
  }
  if(meadow)paperName(c,x,y+16,45,'燃 灯',12);
  else{
    pill(c,x-24,y+15,48,19,ready?'#8a321c':shadow);
    text(c,'燃 灯',x,y+25,12,cream,'center');
  }
  if(ready&&light.classList.contains('learn'))lessonSeal(c,x,y,38,light);
  bind(light,x-38,y-38,76,76);
  action(c,el('crane-btn'),x,y-74,'纸鹤',true,bind,story,meadow);
}

export function drawControls(c,w,h,bottom,el,bind) {
  c.save();
  const base=h-bottom-43;
  const x=w-55,y=base-80;
  if(!el('light-btn').hidden)drawAttacks(c,x,y,el,bind);
  const fold=el('fold-btn');
  if(fold.classList.contains('on')){
    const cx=x-75,cy=y-72;
    c.save();c.translate(cx,cy);
    disc(c,0,2,33,'#65391e');disc(c,0,0,33,ink);
    arc(c,0,0,31,'#ffd56a',3,Number(fold.dataset.ticks||16)/16);
    const interrupt=fold.dataset.ticks;
    disc(c,0,0,27,interrupt?'#b13220':'#ffdc82');
    star(c,0,-14,6,interrupt?'#ffdd7f':red);
    text(c,fold.textContent,0,5,17,interrupt?cream:'#633316','center');
    c.restore();
    bind(fold,cx-34,cy-34,68,68);
  }
  const meadow=el('hp').boy;
  if(!el('brief').classList.contains('on'))action(c,el('roll-btn'),x-75,y+6,'翻滚',false,bind,!!el('hp').face,meadow);
  if(meadow){
    const chain=el('chain').textContent;
    if(chain){
      c.save();c.translate(x-76,y-52);c.rotate(-.08);
      paperSlip(c,-34,-12,68,24,sealRed);
      text(c,chain,0,0,14,cream,'center');
      c.restore();
    }
    paperSlip(c,w-173,base-22,161,43);
  }
  let i=0;
  for(const kind of ['heal','swift','fury']) {
    const b=el('pot-'+kind),cx=w-146+56*i++,active=b.classList.contains('active');
    const empty=b.classList.contains('empty') && !active;
    if(meadow){
      if(i>1){
        c.fillStyle='#be8a54a3';c.fillRect(cx-28,base-16,1,32);
      }
    }else{
      disc(c,cx,base+2,23,'rgba(33,32,24,.55)');
      disc(c,cx,base,23,active?'#8fffe6':gold);
      disc(c,cx,base,21.5,empty?'#ddd6b6':'#fff0c6');
    }
    bottle(c,kind,cx,base-5,empty);
    disc(c,cx+16,base-16,8.8,empty?'#475e59':'#a6361b');
    text(c,b.querySelector('em').textContent,cx+16,base-15,10.5,cream,'center');
    const label=active?b.querySelector('i').textContent:({heal:'回血',swift:'加速',fury:'增伤'})[kind];
    if(meadow)text(c,label,cx,base+13,11,active?pine:empty?'#7f6b4f':umber,'center');
    else{
      pill(c,cx-20,base+8,40,16,active?'#276457':ink);
      text(c,label,cx,base+16,10.5,cream,'center',600);
    }
    bind(b,cx-24,base-24,48,48);
  }
  c.restore();
}

// 两端共用同一张驿签，按钮的绘制区域和触摸区域一起计算。
export function drawBrief(c,W,H,bottom,el,bind) {
  const b=el('brief');
  if(!b.classList.contains('on'))return;
  const {title,body,mode}=b.dataset;
  const talk=mode==='talk';
  const w=talk?Math.min(340,W>=800?W*.5-80:W-22):Math.min(mode==='letter'?340:305,W-110);
  const x=talk?(W>=800?W*.5+62:W-w-11):10;
  const y=talk?H-bottom-204:H-bottom-90-(mode==='letter'?94:118)+(mode==='house'||mode==='sign'?24:0);
  const h=talk?178:94;
  if(mode==='house'||mode==='sign'){
    c.save();c.translate(x,y);
    const ivory='#fff2ce';
    poly(c,'#714125',2,3,w-3,1,w-4,93,6,98);
    poly(c,ivory,3,2,w-3,1,w-4,89,6,94);
    poly(c,'#184942',-4,1,11,-13,w*.39,-13,w*.5,-24,w*.61,-13,w-10,-13,w+5,1,w-3,24,5,24);
    poly(c,'#e8ac4e',-4,1,11,-14,w*.4,-14,w*.5,-25,w*.6,-14,w-11,-14,w+5,1,w-11,-10,w*.6,-10,w*.5,-20,w*.4,-10,11,-10);
    for(const u of [17,w-17]){
      c.fillStyle='#dba853';c.fillRect(u-1,1,2,31);
      poly(c,red,u-7,8,u,3,u+7,8,u+7,18,u,23,u-7,18);disc(c,u,13,4,gold);
    }
    text(c,title,w/2,8,13,cream,'center');
    text(c,body,w/2,39,w<245?11:12,'#66402c','center');
    const count=el('talk-alt').textContent?2:1, bw=(w-16)/count;
    for(let i=0;i<count;i++){
      const bx=9+bw*i,button=el(i?'talk-alt':'loot-btn');
      pill(c,bx,54,bw-3,31,'#ad7844');pill(c,bx,51,bw-3,31,i?ink:red);
      text(c,button.textContent,bx+(bw-3)/2,67,13,cream,'center');
      bind(button,x+bx,y+47,bw-2,42);
    }
    c.restore();return;
  }
  c.save();
  const cut=(dx,dy,color)=>poly(c,color,x+dx,y+dy+11,x+dx+13,y+dy+2,x+w+dx-14,y+dy,
    x+w+dx,y+dy+13,x+w+dx-2,y+h+dy-6,x+w+dx-12,y+h+dy,x+dx+3,y+h+dy-3);
  cut(0,4,'#674126');cut(0,1,gold);cut(1,-1,'#fff1cb');
  poly(c,'#d9ad6d',x+w-15,y,x+w,y+13,x+w-15,y+13);
  pill(c,x+8,y+5,w-30,22,ink);
  // 标题过长时逐级缩小，最小 10.5 像素，不再一刀切成 10 像素。
  let size=12;
  for(;size>10.5 && c.measureText(title).width>w-48;size-=.5)c.font='700 '+size+'px '+font;
  text(c,title,x+34,y+16,size,cream);
  star(c,x+21,y+16,8,gold);
  let line='',row=0;
  const n=talk?(w<285?13:14):mode==='letter'&&w<245?11.3:12;
  c.font='600 '+n+'px '+font;
  for(const ch of body){
    if(c.measureText(line+ch).width>w-22 && !'，。？！、：'.includes(ch)) {
      text(c,line,x+12,y+(talk?48+row*20:40+row*16),n,'#452f26','left',600);
      line='';row++;
    }
    line+=ch;
  }
  if(line)text(c,line,x+12,y+(talk?48+row*20:40+row*16),n,'#452f26','left',600);
  if(mode!=='letter'){
    const count=el('talk-alt').textContent?2:1, bw=(w-18)/count,by=y+h-46;
    for(let i=0;i<count;i++){
      const bx=x+9+bw*i,button=el(i?'talk-alt':'loot-btn');
      pill(c,bx,by+4,bw-4,33,'#9b693d');
      pill(c,bx,by+2,bw-4,33,i?ink:red);
      text(c,button.textContent,bx+(bw-4)/2,by+19,13,cream,'center');
      bind(button,bx,by-3,bw-3,43);
    }
  }else{
    star(c,x+w-17,y+h-15,6,red);
    c.fillStyle='#d7b379';c.fillRect(x+11,y+h-15,w-45,1);
  }
  c.restore();
}
