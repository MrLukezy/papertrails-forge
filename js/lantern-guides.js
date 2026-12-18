import * as T from 'three';
import {print} from './lantern-print.js';

// 灯灵的帽檐和胸口分别取自纸灯的灯盖与灯芯，背后两扇叶翅呼应野外的流萤。
export function lanternSprite(){
  return print(({c,line,poly,oval,dot,stroke,star,grad})=>{
    const ink='#663322',wood='#a6381b',ivory='#fff4c7',teal='#18625a';
    for(const side of [-1,1]){
      c.save();c.translate(128,145);c.scale(side,1);
      c.beginPath();c.moveTo(53,-10);c.bezierCurveTo(128,-88,154,-5,53,12);
      c.bezierCurveTo(124,10,106,79,38,30);c.closePath();
      c.fillStyle='#fff4b4';c.fill();stroke(ink,5);
      line('#ebac41',4,66,-3,100,-22);line('#ebac41',4,61,18,82,32);c.restore();
    }
    for(const d of [-1,0,1])line(wood,7,128,211,128+12*d,246-9*Math.abs(d));
    oval(128,177,50,42,teal);stroke(ink,6);
    oval(128,178,36,37,'#e6802c');stroke(ink,4);
    oval(128,180,27,30,'#ffcd41');star(128,187,24,ivory);
    line(ink,10,108,217,148,217);line(wood,6,109,216,147,216);
    for(const x of [79,177]){dot(x,172,13,ivory);stroke(ink,4);}
    oval(128,117,77,56,wood);stroke(ink,6);
    oval(130,117,70,50,grad(130,80,130,172,'#ffb053','#fff6c7','#ffde8a'));stroke('#ffd35c',4);
    for(const x of [111,157]){
      oval(x,118,7,11,'#47281d');dot(x-1,113,2.8,'#fff');
      oval(x<128?92:174,135,11,6,'#f29059');
    }
    c.beginPath();c.arc(134,127,8,.23,Math.PI-.23);stroke(ink,4);
    line(ink,7,128,48,126,20);
    for(const side of [-1,1]){
      c.save();c.translate(128,38);c.scale(side,1);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(8,-32,47,-28);c.quadraticCurveTo(31,3,0,0);
      c.fillStyle=side>0?'#9bb758':'#5aa07a';c.fill();stroke(ink,4);c.restore();
    }
    poly(teal,38,92,60,71,118,39,138,39,192,68,218,92,175,85,127,89,81,84);stroke(ink,6);
    poly('#49a285',60,76,113,47,92,74);poly('#317a64',97,75,129,41,156,76);
    line('#ffc658',5,41,91,85,81,127,86,179,81,215,91);
    dot(128,74,19,wood);stroke(ink,4);star(128,74,16,'#ffe995');
  },256);
}

function wingPrint(open){
  return print(({c,oval,dot,glow,stroke})=>{
    glow(128,146,109,'#ffc52bc9');
    glow(128,147,81,'#fff580aa');
    for(const side of [-1,1]){
      c.save();c.translate(128,126);c.rotate(side*(open?-.93:-.38));
      oval(0,-38,20,43,'#fffadb');stroke('#387568',9);c.restore();
    }
    dot(128,115,17,'#374c34');
    oval(128,146,26,31,'#fff762');stroke('#96501c',8);
    dot(123,141,15,'#ffffed');
  },96);
}

// 小虫与柔光共用一张透明纸片，普通混合保留浅色路面上的轮廓。
export function meadowFlies(stage){
  const wings=[wingPrint(false),wingPrint(true)];
  wings.forEach((map,i)=>stage.maps.set('firefly-'+i,map));
  return Array.from({length:5},()=>{
    const bug=new T.Sprite(new T.SpriteMaterial({map:wings[0],fog:false,depthWrite:false}));
    bug.userData.wings=wings;bug.renderOrder=1;
    stage.pointer.add(bug);
    return bug;
  });
}

export function flutter(o,i,t,cycle,reduced){
  const phase=3.76*i+3.1*t;
  const beat=Math.sin(phase),lift=.11*beat;
  o.position.x+=.24*Math.cos(phase*.62);
  o.position.y=.46+.19*cycle+lift;
  o.position.z+=.17*Math.sin(phase*.67);
  o.scale.setScalar(.59+.055*beat);
  o.material.rotation=.36*Math.sin(phase*.91);
  o.material.map=o.userData.wings[reduced||Math.sin(i+23*t)>0?1:0];
  o.material.opacity=reduced?1:Math.min(1,cycle*12,(1-cycle)*9)*(.93+.07*beat);
}
