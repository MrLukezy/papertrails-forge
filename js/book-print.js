// 原创印花纸片图集。所有立片共用一张透明纹理，坐标以 200×200 为一格。
import * as THREE from 'three';
import { rng, TAU } from './util.js';
import { ZONES } from './zones.js';

export function paperAtlas(low){
  const side=low?960:1440,cv=document.createElement('canvas');
  cv.width=cv.height=side;
  const c=cv.getContext('2d'),r=rng(62311),uv={};
  const ink='#663420',edge='#fff0bc',wood='#974722';
  let n=0;
  c.lineJoin='round';c.lineCap='round';
  function tile(key,draw){
    const x=n%6,y=Math.floor(n/6);n++;
    uv[key]=[x/6,1-(y+1)/6,(x+1)/6,1-y/6];
    c.setTransform(side/1200,0,0,side/1200,x*side/6,y*side/6);
    c.save();c.beginPath();c.rect(1,1,198,198);c.clip();
    draw();c.restore();
  }
  function paint(f,s=ink,w=2){
    if(f){c.fillStyle=f;c.fill();}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke();}
  }
  function dot(x,y,rx,ry,f,s=null,w=1){
    c.save();c.translate(x,y);c.scale(rx,ry);
    c.beginPath();c.arc(0,0,1,0,TAU);c.restore();paint(f,s,w);
  }
  function poly(f,s,...a){
    c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
    if(f)c.closePath();paint(f,s);
  }
  function rect(x,y,w,h,f,s){
    c.beginPath();c.rect(x,y,w,h);paint(f,s);
  }
  function leaf(x,y,angle,size,color){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(1,-12,18,-6);c.quadraticCurveTo(14,5,0,0);
    paint(color,null);c.restore();
  }
  function bloom(x,y,k,f){
    for(let j=0;j<6;j++)dot(x+Math.cos(j*TAU/6)*6*k,y+Math.sin(j*TAU/6)*6*k,4.8*k,4.8*k,f);
    dot(x,y,3.4*k,3.4*k,'#c55421');
  }
  function tree(key,crown,shadow,light,petal){
    tile(key,()=>{
      const p=[[52,108,39],[36,75,30],[66,48,32],[103,40,35],[139,55,33],[162,84,31],[144,117,34],[100,126,35]];
      for(const [x,y,s] of p)dot(x,y,s,s,shadow,ink,3);
      for(const [x,y,s] of p)dot(x,y,s-1,s-1,shadow);
      for(const [x,y,s] of p)dot(x,y-3,s-5,s-6,crown);
      dot(100,80,57,57,crown);
      for(const [x,y,s] of p.slice(0,6)){
        c.beginPath();c.arc(x,y,s-4,3.55,4.94);paint(null,light,2.6);
      }
      poly('#79331d',ink,86,197,92,138,74,114,45,105,73,107,92,122,92,100,62,76,89,90,98,41,104,101,120,86,128,53,128,83,166,72,125,94,106,118,110,197);
      poly(wood,null,91,194,99,132,102,194);
      for(const [x,y] of [[46,103],[66,79],[93,58],[122,89],[150,104],[108,124],[63,124],[101,38],[136,55]]){
        for(let j=0;j<4;j++){
          const a=-2.72+j*.86+r()*.35;
          leaf(x+Math.cos(a)*6,y+Math.sin(a)*6,a,.72+r()*.65,j%3?petal:shadow);
        }
      }
      for(let j=0;j<25;j++){
        const x=38+r()*122,y=48+r()*62;
        if(key==='peach')bloom(x,y,.54,light);else dot(x,y,1.8,1.8,light);
      }
    });
  }
  tree('maple','#ef9642','#ba5226','#ffe482','#c3351f');
  tree('ochre','#c9b553','#9d792e','#feec9b','#ae3c21');
  tree('peach','#ec927b','#b35048','#ffedc8','#c9473b');
  tree('jade','#81a369','#356350','#ffe9a7','#255348');
  for(const [key,snow] of [['pine',false],['snow',true]])tile(key,()=>{
    rect(87,115,24,83,wood,ink);
    for(let j=0;j<3;j++){
      const w=89-18*j,y=168-40*j;
      c.beginPath();c.moveTo(100,y-83);
      for(const d of [1,-1]){
        if(d<0)c.lineTo(100-w,y-11);
        if(d>0){
          c.quadraticCurveTo(100+w*.65,y-19,100+w,y-11);
          for(let k=0;k<6;k++)c.quadraticCurveTo(100+w*(1-(k+.5)/3),y+16,100+w*(1-(k+1)/3),y-11);
        }else c.quadraticCurveTo(100-w*.38,y-32,100,y-83);
      }
      c.closePath();paint(snow?'#487475':'#20564b',ink,3);
      for(let k=-2;k<3;k++){
        const x=100+w*k/3;
        poly(snow?'#aac6ce':'#809149',null,x-w*.16,y-14,100,y-66,x+w*.11,y-17,x,y-8);
      }
      poly(snow?'#fff5d7':'#e1b655',null,100,y-81,100+w*.75,y-22,100+w*.44,y-28,100+w*.27,y-21,100,y-39,100-w*.36,y-21,100-w*.3,y-33,100-w*.76,y-17);
    }
  });
  for(const [key,a,d,f] of [['hedge','#21594e','#54805c','#f7c952'],['rose','#913922','#da602d','#f8bc5b'],['wild','#47604a','#b2a342','#fff5bb']]){
    tile(key,()=>{
      for(const [x,y,s] of [[39,143,35],[83,105,49],[138,118,45],[162,155,33],[90,148,50]])dot(x,y,s,s,a,ink,4);
      rect(17,134,166,61,a);
      for(let j=0;j<28;j++){
        const x=16+r()*147,y=156-54*Math.sin(x/61)+r()*41;
        leaf(x,y,r()*2.6-2.6,.8+r()*1.3,d);
      }
      for(const [x,y] of [[39,142],[89,106],[131,129],[169,157],[73,163]]){
        poly(null,edge,x+7,190,x,y);
        leaf(x,y+30,-.6,1.6,d);leaf(x,y+41,-2,1.6,d);
        bloom(x,y,1.3,f);
      }
    });
  }
  tile('cap',()=>{
    for(const [x,y,k] of [[145,190,.65],[79,194,1]]){
      c.save();c.translate(x,y);c.scale(k,k);
      poly('#ffdc92',ink,-16,0,-7,-102,14,-102,26,0);
      dot(0,-102,68,22,'#974825',ink,3);
      c.beginPath();c.moveTo(-72,-108);c.quadraticCurveTo(-10,-238,68,-110);c.quadraticCurveTo(0,-86,-72,-108);paint('#d3411d',ink,3);
      for(const [u,v] of [[-37,-128],[27,-140],[-8,-156],[2,-111]])dot(u,v,8,7,edge);
      c.restore();
    }
  });
  tile('cactus',()=>{
    for(const [f,w] of [[ink,34],['#50805d',29],['#95b765',5]]){
      c.beginPath();c.moveTo(100,196);c.lineTo(100,36);c.moveTo(100,132);
      c.quadraticCurveTo(38,138,40,79);c.moveTo(100,92);c.quadraticCurveTo(159,98,158,54);
      paint(null,f,w);
    }
    bloom(99,18,1.5,'#df5023');bloom(156,36,1.2,'#ffb640');
  });
  tile('rock',()=>{
    poly('#bf9060',ink,6,185,31,92,78,36,123,27,188,112,195,190);
    poly('#95704f',null,34,92,86,120,122,31,142,100,190,180,125,147,14,179);
    poly('#e0bc80',null,37,88,78,39,121,31,84,102);
  });
  tile('fox',()=>{
    c.beginPath();c.moveTo(106,182);c.bezierCurveTo(198,188,137,96,190,83);c.quadraticCurveTo(215,189,106,191);paint('#e3792f');
    poly(edge,null,159,126,174,99,191,84,191,132,176,121,174,144);
    dot(101,143,45,49,'#e77d38',ink,3);
    poly('#e87327',ink,20,80,27,12,66,48,104,43,140,6,131,92,153,103,79,136,8,102);
    poly(edge,null,10,101,54,92,78,110,108,91,149,102,105,126,80,177,53,122);
    dot(78,110,8,5,'#43241c');dot(46,81,4,6,ink);dot(109,81,4,6,ink);
    rect(50,130,64,12,'#ba351e');
  });
  tile('rail',()=>{
    for(let j=0;j<2;j++)rect(2,72+j*66,196,27,'#b97138',ink);
    for(let j=0;j<3;j++){
      const x=24+j*75;
      poly('#d9914d',ink,x-14,197,x-14,44,x,22,x+14,44,x+14,197);
      dot(x,83,4,5,ink);dot(x,155,4,5,ink);
    }
  });
  for(const [i,{chapter:z}] of ZONES.entries()){
    tile('sign'+i,()=>{
      rect(84,38,32,159,wood,ink);
      poly('#a3552c',ink,5,48,187,42,195,52,192,127,10,132,5,116);
      poly('#ffda89',ink,5,41,187,37,195,47,192,119,10,124,5,108);
      rect(12,46,37,70,'#ae371b');
      c.font='bold 28px Georgia,serif';c.textAlign='center';c.fillStyle=edge;c.fillText(String(i+1).padStart(2,'0'),30,92);
      c.font='bold 55px STSong,SimSun,serif';c.fillStyle='#5c2c14';c.fillText(z,120,101);
      for(const x of [57,184])dot(x,77,3,3,ink);
    });
  }
  for(const [key,col,dark] of [['roof','#d84b22','#943620'],['slate','#3e7163','#184840'],['frozen','#c3dce0','#588097']]){
    tile(key,()=>{
      rect(0,0,200,200,dark);
      for(let j=0;j<6;j++)for(let i=-1;i<6;i++){
        const x=i*44+j%2*21,y=166-j*36;
        c.beginPath();c.moveTo(x,y-16);c.lineTo(x+44,y-16);c.lineTo(x+44,y+11);
        c.quadraticCurveTo(x+25,y+49,x,y+12);c.closePath();paint(col,'#ffc375',2.6);
      }
    });
  }
  tile('wall',()=>{
    rect(0,0,200,200,'#eebb78');
    for(let i=0;i<8;i++)rect(0,i*26,200,2,'#c1895288');
    rect(3,6,194,188,'#ffffff00',wood);
    for(const x of [18,126]){
      rect(x,50,57,76,wood,ink);
      for(let j=0;j<4;j++)rect(x+6+j%2*24,56+Math.floor(j/2)*34,20,28,'#fff9a6');
      rect(x-4,124,66,9,'#984e21',ink);
    }
    rect(9,178,183,23,'#a85226');
  });
  tile('front',()=>{
    poly('#ffce87',ink,3,198,3,86,100,5,197,86,197,198);
    for(let i=0;i<4;i++)rect(7,101+i*24,186,2,'#b87249');
    rect(7,83,186,9,wood);rect(63,97,74,105,ink);
    rect(74,112,51,83,wood);rect(80,119,39,21,'#fff6a3');
    dot(112,163,5,4,'#ffc047');dot(100,56,20,20,wood);dot(100,56,14,14,'#fff2ac');
    for(const x of [7,181])rect(x,91,12,105,wood);
    rect(95,40,9,32,wood);
  });
  tile('chimney',()=>{
    rect(48,10,104,188,wood,ink);
    for(let j=0;j<6;j++)rect(50,12+j*33,102,26,'#d68247',ink);
    rect(30,5,140,33,'#9c4721',ink);
  });
  tile('lamp',()=>{
    poly('#8a3819',ink,18,196,18,21,176,21,176,33,36,33,36,196);
    poly('#aa3614',ink,29,101,106,20,115,25,35,111);
    rect(137,26,5,36,ink);
    dot(139,107,37,42,'#ff7b1b',ink,3);dot(139,107,26,39,'#fff491');
    rect(117,144,43,10,wood,ink);
    poly('#175442',ink,93,76,138,49,183,76);
    rect(135,151,7,22,'#b02b15');
  });
  tile('shade',()=>{
    const g=c.createRadialGradient(100,100,0,100,100,97);
    g.addColorStop(0,'#ffffffc7');g.addColorStop(.45,'#ffffff85');g.addColorStop(1,'#ffffff00');rect(0,0,200,200,g);
  });
  tile('white',()=>rect(0,0,200,200,'#fff'));
  tile('clock',()=>{
    dot(100,100,92,92,ink);dot(100,100,87,87,'#ffba47');
    dot(100,100,76,76,'#fff2bc',ink,3);
    for(let i=0;i<12;i++){
      c.save();c.translate(100,100);c.rotate(i*TAU/12);
      rect(-3,-69,6,i%3?9:16,ink);c.restore();
    }
    poly(ink,null,94,103,100,43,106,103);
    poly('#b4361a',ink,96,99,139,115,104,109);
    dot(100,100,9,9,wood);
  });
  // 最后两个图格供草甸使用，和花篱、树冠一起绘制。
  tile('daisies',()=>{
    for(const [x,y,k] of [[48,103,2.1],[102,42,2.95],[159,114,2.03]]){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+(104-x)*.41,185);paint(null,'#4b6932',7);
      leaf(x,181,-1.82,3.4,'#548043');
      leaf(x+10,185,-.42,3.08,'#829334');
      bloom(x,y,k,x===48?'#f6a81a':edge);
    }
  });
  tile('fallen',()=>{
    for(const [x,y,a,k,f] of [[31,42,.65,4.7,'#bc461c'],[64,158,-.22,3.47,'#e88b23'],[165,59,2.55,2.62,'#ffd56a']]){
      c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
      poly(f,null,0,0,7,-5,19,0,10,5);
      poly('#ffc95e',null,0,0,11,-1,19,0,7,1);
      c.restore();
    }
  });
  c.setTransform(1,0,0,1,0,0);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  return {tex,uv};
}
