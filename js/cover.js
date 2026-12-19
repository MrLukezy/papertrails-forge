import { brushes } from './book-art.js';
import { ZONES } from './zones.js';
import { drawVolumes, drawReader } from './lantern-reader.js';

const ink='#174341', paper='#fff1c8', gold='#efc078', red='#b23820';
const serif='"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
const numerals='一二三四五六七八九十';
function label(c,str,x,y,size,color,weight=600,font=serif){
  c.font=weight+' '+size+'px '+font;
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(str,x,y);
}

function icon(b,x,y,s,id,f){
  const {at,line,poly,star,c,stroke}=b;
  at(x,y,s,()=>{
    if(id==='shelf'){
      for(const d of [-1,1])line(f,1.6,0,8,d*5,6,d*11,6,d*11,-8,d*5,-8,0,-6,0,8);
    }else if(id==='rank'){
      line(f,1.8,-6,9,6,9,0,9,0,3);
      for(const d of [-1,1])line(f,1.65,d*6,-6,d*10,-6,d*9,-1,d*4,2);
      c.beginPath();c.moveTo(-6,-9);c.quadraticCurveTo(-6,16,6,-9);c.closePath();stroke(f,1.8);
      star(0,-4,2.7,f);
    }else if(id==='lock'){
      c.beginPath();c.arc(0,-2,5,Math.PI,2*Math.PI);stroke(f,2);
      poly(f,-8,-2,8,-2,8,9,-8,9);line(ink,2,0,1,0,5);
    }else if(id==='close'){
      line(f,2,-6,-6,6,6);line(f,2,-6,6,6,-6);
    }
  });
}

function vignette(b,i,x,y,size){
  const {at,poly,star,line,dot,crane,lamp}=b;
  at(x,y,size/32,()=>{
    const a=ZONES[i]?.accent||'#407184';
    dot(0,0,14,'#f9e8b8');dot(0,0,13,a);
    dot(-4,-5,5,'#fff0bd');
    if(i===7){lamp(0,-2,.46);return;}
    if(i===9){crane(2,1,.54);return;}
    if(i===4){
      for(let j=0;j<5;j++)star(Math.sin(j*1.257)*7,Math.cos(j*1.257)*7,5,'#fcf3d6');
      dot(0,0,3,'#c53422');return;
    }
    if(i===2){
      line(ink,3,1,9,1,-9);line(ink,3,-6,-4,-6,1,6,1,6,-5);
      star(1,-9,3,'#cf4427');return;
    }
    if(i===1||i===6){
      for(const [X,Y] of [[-5,7],[4,4],[4,8]])poly(ink,X-6,Y,X,Y-14,X+6,Y);
      return;
    }
    poly(ink,-12,6,-5,-5,0,1,5,-9,13,6);
    poly('#fff6d2',0,1,5,-9,9,-1,4,-3);
  });
}

function directory(b,m,W,H,top,bind){
  const {c,poly,grad,line,star,crane}=b;
  const x=W/2,y=top+H/2;
  const entries=m.story?[{name:'雪山',chapter:'灯道'},...ZONES]:ZONES;
  const cols=H<505 && W>478?2:1, rows=Math.ceil(entries.length/cols);
  const w=Math.min(W-26,cols===1?410:680),rh=Math.min(55,(H-84)/rows),h=rh*rows+72;
  const left=x-w/2,t=y-h/2;
  c.fillStyle='rgba(3,25,30,.79)';c.fillRect(0,0,W,window.innerHeight);
  c.save();c.translate(x,y);
  const a=w/2,k=h/2;
  for(let j=2;j>=0;j--){
    const d=4*j;
    poly(j===2?'#782e1b':'#c59152',-a-d/2,-k+d/2,a+d/2,-k+d/2,a+d/2,k+d,-a-d/2,k+d);
    line('#ffda91',1,-a,k+d,a,k+d);
  }
  poly(grad(-a,0,a,0,'#efcc8b','#fff5d8','#f9e2af'),-a,-k,a,-k,a,k,-a,k);
  c.strokeStyle='#c89553';c.lineWidth=1;c.strokeRect(-a+5,-k+5,w-10,h-10);
  label(c,m.story?'拾 灯 · 目 录':'十 折 家 书',0,-k+30,19,ink);
  for(const d of [-1,1]){
    star(d*76,-k+30,5,'#c27c33');
    line('#c27c33',.8,d*66,-k+30,d*90,-k+30);
  }
  poly('#ac3623',-a+19,-k-3,-a+45,-k-3,-a+45,-k+43,-a+32,-k+35,-a+19,-k+43);
  crane(-a+33,-k+21,.43);
  icon(b,a-27,-k+28,1,'close',ink);
  bind('shelf-close',left+w-49,t+6,44,44,'关闭目录');
  c.restore();
  const cw=(w-28)/cols;
  entries.forEach((z,j)=>{
    const i=m.story?j-1:j;
    const px=left+14+Math.floor(j/rows)*cw,py=t+54+(j%rows)*rh;
    const active=m.index===i,cy=py+rh/2;
    const ready=m.available[i],f=active?paper:ink;
    if(active){
      poly(ink,px,py+1,px+cw,py+1,px+cw,py+rh-1,px,py+rh-1);
      star(px+8,cy,4,gold);
    }
    const size=Math.min(16,cw/18,rh*.41);
    const state=i<0?(m.saved?'重温':'启程'):i===1&&m.previewForest?'试读':i===m.current?(i||m.saved?'续读':'启程'):ready?'重游':'预览';
    line('#ba8a504f',1,px,py,px+cw,py);
    vignette(b,i,px+cw*.085,cy,size*2);
    label(c,i<0?'序章':'第'+numerals[i]+'折',px+cw*.225,cy,size*.85,active?gold:'#8c562b');
    label(c,z.name+' · '+z.chapter,px+cw*.54,cy,size,f);
    if(!ready)icon(b,px+cw*.78,cy,.63,'lock',active?gold:'#957344');
    label(c,state,px+cw*.89,cy,size*.85,active?paper:ready?red:'#785d3c');
    bind('page-'+i,px,py,cw,rh,z.name+' · '+z.chapter+'，'+state);
  });
}

// 书上的交互只显示在纸条上；书本身由 BookScene 渲染。
export function drawCover(c,W,h,top,bottom,m,bind){
  const b=brushes(c),{poly,at,line,dot}=b,H=h-top-bottom;
  c.clearRect(0,0,W,h);
  if(m.library){drawReader(b,W,h,top,bottom,m.library,bind);return;}
  if(m.shelf){directory(b,m,W,H,top,bind);return;}
  const s=Math.min(1.16,W/360,H/578),y=top+24*s;
  function tag(X,Y,width,height,angle,draw){
    at(X,Y,s,()=>{
      c.rotate(angle);
      const w=width/2,k=height/2;
      c.shadowColor='#35160461';c.shadowBlur=7;c.shadowOffsetY=3;
      poly('#fff0cf',-w,-k,w-1,-k,w,k-1,-w,k);
      c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
      draw();
    });
  }
  tag(73*s,y,122,29,-.025,()=>{
    label(c,'拾灯记',-26,0,15,'#633d25',700);
    line('#af845a',1,4,-8,4,8);
    label(c,m.index<0?'序章':(m.index+1)+' / '+ZONES.length,32,0,13,'#804526',700);
  });
  for(const [id,X,name,ic] of [['shelf',W-138*s,'目录','shelf'],['rank-title',W-54*s,m.rank,'rank']]){
    tag(X,y,ic==='rank'?84:68,30,ic==='rank'?.022:-.012,()=>{
      icon(b,ic==='rank'?-24:-17,0,.73,ic,'#893c1d');
      label(c,name,11,0,13,'#5b361e');
    });
    bind(id,X-38*s,y-22,76*s,44,name);
  }
  const i=m.index,z=ZONES[i],current=m.current===i;
  const x=W/2,Y=top+(m.story?Math.min(H*.813,H-117*s):H*.844);
  if(m.story)drawVolumes(b,x,top+H-65*s,s,bind);
  if(m.near){
    if(!i&&m.saved){
      tag(x,Y-49*s,120,32,.012,()=>label(c,'重温序章',0,0,15,ink));
      bind('prologue-btn',x-63*s,Y-69*s,126*s,39*s,'重温序章');
    }
    const action=i<0?(m.saved?'重温':'启程'):!i&&m.saved?'续读':i===1&&m.previewForest?'试读':!m.available[i]?(m.current?'回书签':'回首折'):current?(i?'续读':'启程'):'重游';
    const heading=i<0?'序章 · 雪山灯道':!i&&m.story?'引灯 · 初灯草甸':'第'+numerals[i]+'折 · '+z.chapter;
    tag(x,Y,222,43,-.017,()=>{
      label(c,heading,-37,0,16,'#61311d',700);
      poly('#b04524',36,-17,106,-17,106,17,36,17);
      label(c,action+' ›',71,0,15,'#ffefc2',700);
    });
    bind(i<0?'prologue-btn':!m.available[i]?'to-bookmark':i?'continue-btn':'start-btn',x-112*s,Y-23*s,224*s,46*s,heading+' · '+action);
  }
  const target=m.destination;
  const hint=target!=null?'前往「'+(target<0?'雪山灯道':ZONES[target].name)+'」…':m.near&&m.previewForest&&i===1?'松林试读 · 不改写书签和战绩':m.near&&!m.available[i]?
    (i<m.current?'这一折还没有留下书签':'读完「'+ZONES[i-1].chapter+'」后解锁'):
    m.near?'沿路左右走 · 翻页选关':'拖动走位 · 轻点纸屋或相邻书页';
  const foot=top+H-22*s;
  if(m.story){
    const half=Math.min(164,36+hint.length*7)*s;
    c.fillStyle=b.grad(x-half,foot,x+half,foot,'#48210f00','#48210fca','#432113dc','#48210fca','#48210f00');
    c.fillRect(x-half,foot-12*s,2*half,24*s);
  }
  c.save();c.shadowColor='#1e0c04';c.shadowBlur=4;c.shadowOffsetY=1;
  label(c,hint,x,foot,13.5*s,'#ffefce');c.restore();
  if(m.pad){
    const p=m.pad;
    dot(p.x,p.y,43,'#55281455');c.beginPath();c.arc(p.x,p.y,43,0,Math.PI*2);b.stroke('#ffedc0cc',1.5);
    dot(p.x+p.dx,p.y+p.dy,17,'#ffecbcdf');
  }
}
