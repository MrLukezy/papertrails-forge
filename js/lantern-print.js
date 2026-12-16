// 与书封同一套画笔。每张版只印一次，立牌在立体书中绕脚下的折痕活动。
import * as T from 'three';
import {brushes} from './book-art.js';
import {rng} from './util.js';

const wine='#933126',burnt='#592729',gold='#ffc464',ivory='#ffefd0';
export function print(draw,size=512){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  c.scale(size/256,size/256);c.lineCap=c.lineJoin='round';
  draw(brushes(c));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function illustration(role){
  return print(b=>{
    const {c,line,poly,star,oval,lamp,stroke,grad}=b;
    if(role==='spirit'||role==='flame'){
      const ice=role==='spirit';
      poly(ice?'#a9fbff':'#ffd764',128,18,204,66,192,170,128,213,64,170,52,66);
      stroke(ice?'#4695ac':'#aa441f',7);
      poly(ice?'#eafffa':ivory,128,22,165,71,154,167,128,205,102,167,91,71);
      star(128,118,45,ice?'#56bfd6':'#ff9d27');
      line(ice?'#6edfee':wine,7,65,67,191,67);
      for(const d of [-1,0,1])line(ice?'#6edfee':wine,5,128,207,128+12*d,244-Math.abs(d)*6);
    }else if(role==='crate'){
      poly('#8a4126',11,58,90,17,243,45,238,201,152,239,13,212);stroke(burnt,7);
      poly('#e7a551',13,64,151,87,150,231,13,209);poly('#af5b23',160,90,239,52,239,200,159,232);
      poly('#ffdc90',13,57,87,21,238,45,152,81);
      line(burnt,6,16,123,155,144,240,107);
      line('#fff0c5',14,86,216,87,78,164,36);
      poly(wine,89,97,132,142,89,188,46,142);star(89,142,28,ivory);
    }else if(role==='garland'){
      for(let j=-4;j<=4;j++){
        const x=128+j*30,y=91-j*j*2;
        line('#4e2530',1.8,x-15,y-23+j*2,x+15,y-23-j*2);
        line('#572530',1,x,y-23,x,y);
        lamp(x,y,j%2?.61:.95);
      }
    }else if(role==='moon'){
      oval(128,128,117,117,grad(0,0,0,245,'#fffad2','#ffbf65'));
      for(let i=0;i<9;i++)line('#ffedb6',1.2,39,99+i*12,198,99+i*12);
      c.globalAlpha=.54;
      for(let i=0;i<4;i++)oval(133+i*26,158-i*12,42,4,'#fff8de');
    }else if(role==='sky'){
      const r=rng(216);
      c.fillStyle=grad(0,0,0,256,'#101332','#10172b','#28223d','#754044');
      c.fillRect(0,0,256,256);
      for(let i=0;i<1220;i++){
        const x=r()*256,y=r()*256;
        if(i%13)oval(x,y,.11,.27,i%3?'#faf4d1a0':'#ffd38479');
        else star(x,y,.31+r()*.36,'#ffdfa1');
      }
      for(let i=0;i<36;i++){
        const x=r()*256,y=161+r()*90;
        oval(x,y,4+r()*6,.25+r()*.68,'#f6b57433');
        oval(x+3,y+1.78,5,.24,'#c9896e5e');
      }
      for(let j=0;j<2;j++)for(let i=0;i<32;i++){
        const x=i*8,y=172+r()*48+j*23;
        poly(j?'#172039':'#383452',x-25,256,x-9,y+22,x,y,x+6,y+17,x+18,256);
      }
    }
  });
}

// 把小径、印花边框、草地和纸张纤维印在同一张底纸上，不铺方格。
export function ground(page,night,alley){
  return print(({c,line,grad,oval,star,poly,dot})=>{
    const r=rng(713+page),market=!page;
    c.fillStyle=night?grad(0,0,260,256,'#23345b','#625477','#293359'):grad(0,0,256,256,'#96894c','#c3b36e','#8f984c');
    c.fillRect(0,0,256,256);
    c.save();c.translate(128,128);c.scale(9.85,11.64);c.lineCap='round';
    function lane(...p){
      line(night?'#343854':'#b7995e',alley?6.55:2.98,...p);
      line(night?'#625a76':'#ffe4ae',alley?6.35:2.82,...p);
    }
    if(alley)lane(-5,11,-5,-4,13,-4);
    else if(market){
      const pool=c.createRadialGradient(0,0,.3,0,0,10.1);
      pool.addColorStop(0,'#80605c');pool.addColorStop(.3,'#494058');
      pool.addColorStop(.63,'#303451');pool.addColorStop(1,'#21233f');
      c.fillStyle=pool;c.fillRect(-13,-11,26,22);
      // 对折后剪出的连瓣纹与铜边。压低反差，让墨怪剪影和范围提示读得清。
      c.save();
      for(let i=0;i<12;i++){
        c.rotate(Math.PI/6);
        c.beginPath();c.moveTo(0,1.29);
        c.bezierCurveTo(.42,1.96,1.83,2.9,0,5.88);
        c.bezierCurveTo(-1.83,2.9,-.42,1.96,0,1.29);
        c.fillStyle='#eeb3910b';c.fill();
        c.strokeStyle='#f5bd7b40';c.lineWidth=.032;c.stroke();
        poly('#eab5714a',0,1.38,-.23,1.19,0,.46,.23,1.19);
        star(0,1.84,.14,'#ffdc86a0');
        line('#c4815e76',.04,-.82,6.07,0,5.89,.82,6.07);
      }
      c.restore();
      for(const d of [-1,1])line('#b57355',.06,-9,d*7,9,d*7);
      for(const radius of [2.15,2.27,6.2,6.36]){
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.strokeStyle='#b68461';c.lineWidth=.035;c.stroke();
      }
      for(let i=0;i<32;i++)star(6.28*Math.cos(i*Math.PI/16),6.28*Math.sin(i*Math.PI/16),.13,'#e2ae74');
    }else{
      if(page===5||page===10){
        c.beginPath();c.arc(0,0,5.6,0,2*Math.PI);c.lineWidth=3;c.strokeStyle=night?'#685d80':'#edd19a';c.stroke();
      }else lane(-13,1,-6,2,-2,1,0,0,5,-5,13,-6);
      lane(0,11,.13,5,-.14,2,0,0,0,-3,-.4,-7,.1,-11);
    }
    c.restore();
    // 路沿的落叶、草簇和碎金。
    for(let i=0;i<540;i++){
      const x=r()*256,y=r()*256;
      const side=alley?x<46||x>111:Math.abs(x-128)>15;
      if(side&&i%3===0&&!night){
        const tint=i%2?'#6c773765':'#7e753c80';
        line(tint,.34,x-.9,y-1,x,y,x+.75,y-1.64);
        dot(x-1.3,y+.68,.37,'#fbe2a9ad');
        continue;
      }
      if(!side&&i%4)continue;
      c.save();c.translate(x,y);c.rotate(r()*Math.PI*2);
      c.scale(.36+r()*.64,.45+r()*.56);
      const fill=night?(i%2?'#e9a95976':'#d35c496b'):(i%2?'#f9ce64cc':'#c7633e89');
      poly(fill,-1.76,0,-.35,-.76,1.62,0,-.13,.38);
      line('#ffebaa82',.21,-1.43,0,.78,-.08);
      c.restore();
    }
    for(let i=0;i<440;i++){
      const x=r()*256,y=r()*256;
      const a=c.createRadialGradient(x,y,0,x,y,1+r()*19);
      a.addColorStop(0,i%3?'#62281110':'#ffe49317');a.addColorStop(1,'#3c271100');
      c.fillStyle=a;c.fillRect(x-20,y-20,40,40);
    }
    for(let j=0;j<7800;j++){
      const x=r()*256,y=r()*256;
      c.fillStyle=j%2?'#4318241e':'#ffedba2f';c.fillRect(x,y,r()*.67+.1,.16+r()*.18);
      if(j%16===0)line(j%3?'#ffedba33':'#542d2444',.3,x,y,x+.64,y-.3,x+1.05,y-.9);
    }
    c.strokeStyle='#f4ce8d';c.lineWidth=.37;c.strokeRect(3,3,250,250);
  },1024);
}
