import * as T from 'three';
import {Cards} from './paper-craft.js';
import {rng} from './util.js';
import {print} from './lantern-print.js';

// 村子用独立的一张纸和一组建筑，门槛与郊外的路在同一位置相接。
function streets(land){
  const {left,north,right,south,gates}=land.town,r=rng(land.id+327);
  return print(({c,line,oval,poly,grad,stroke})=>{
    c.scale(256/(right-left),256/(south-north));c.translate(-left,-north);
    c.fillStyle=grad(left,north,right,south,'#b89357','#d5b573','#c59959','#a28843');
    c.fillRect(left,north,right-left,south-north);
    for(let i=0;i<340;i++)oval(left+r()*32,north+r()*24,.32+r()*2,.24+r()*1.35,i%2?'#7d91472c':'#ffe19925');
    // 一条街从灯铺穿过，南边的小巷通向家门。转角处接上导航所用的实际斜径。
    const lanes=[];
    for(const {x} of gates)lanes.push([x,north,x,52]);
    lanes.push([-4,39,-4,52],[-20,52,8,52],[-20,44,8,44]);
    for(const path of land.paths)for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(a.x!==b.x&&a.z!==b.z&&land.inTown(a.x,a.z)&&land.inTown(b.x,b.z))lanes.unshift([a.x,a.z,b.x,b.z]);
    }
    for(const [w,color] of [[3.49,'#916533'],[3.28,'#fbe3a1'],[3.03,'#c89a67']])
      for(const v of lanes)line(color,w,...v);
    for(const [x,z,u,v] of lanes){
      c.save();c.translate(x,z);c.rotate(Math.atan2(v-z,u-x));
      const d=Math.hypot(u-x,v-z);
      for(let i=0;i<3;i++)for(let x=0;x<d;){
        const y=i-1.47,span=Math.min(d-x,1.13+r()*.82);
        c.fillStyle=['#f0d099','#ffe1ac','#f6d497','#edc38b'][Math.floor(r()*4)];
        c.fillRect(x,y,span-.045,.934);
        line('#fff1c090',.062,x+.07,y+.08,x+span-.07,y+.08);
        x+=span;
      }
      c.restore();
    }
    land.gmRoad?.draw(c);
    const {x,z}=land.master;
    for(const [size,color] of [[3.7,'#ac693a'],[3.6,'#ffe59e'],[3.3,'#cf7849'],[3.1,'#efc08a'],[2.9,'#ffda9c']])oval(x,z,size,size,color);
    c.save();c.translate(x,z);
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6);
      poly('#e7a166',0,1.32,-.32,2.2,0,2.79,.32,2.2);stroke('#ffebb0',.065);
      oval(0,3.45,.068,.068,'#c06640');
    }
    c.restore();
    for(let j=0;j<8900;j++){
      c.fillStyle=j%2?'#74352218':'#fffcce38';
      c.fillRect(left+32*r(),north+24*r(),.06+r()*.1,.041);
    }
    for(const {x,z} of land.blocked)if(land.inTown(x,z)){
      const shade=c.createRadialGradient(x,z,.22,x,z,3.8);
      shade.addColorStop(0,'#54212ac0');shade.addColorStop(1,'#4f1c2100');
      oval(x,z,3.8,3.8,shade);
    }
  },768);
}

// 一版门楼印两次。柱脚与实际可通过的宽度对应，匾额在出村和回村时都可以读。
function gatePrint(){
  return print(({c,line,poly,star,lamp,grad,stroke})=>{
    c.scale(1,256/174);
    const ink='#512229',gold='#ffe099';
    for(const x of [48,208]){
      const bar=(y,w,h,t)=>{c.fillStyle=t;c.fillRect(x-w/2,y,w,h);};
      bar(50,16,124,ink);bar(61,12,101,'#ad3520');bar(64,4,97,'#e86523');
      for(const y of [72,79,146]){bar(y,17,4,ink);bar(y,17,2,gold);}
      bar(154,21,18,'#663b31');bar(154,21,6,'#be7540');bar(154,21,2,gold);
      bar(165,29,9,ink);bar(165,29,4,'#d49050');
      for(const s of [-1,1]){
        const k=x+29*s;
        line(ink,8,x,102,k,68);line('#e89c43',3,x,102,k,68);
      }
    }
    line(ink,22,24,61,232,61);line('#ad3823',17,24,61,232,61);
    line(gold,3,17,68,239,68);
    for(const x of [24,232]){line(ink,1.7,x,69,x,100);lamp(x,102,1.25);}
    for(const x of [48,208])star(x,61,7,gold);
    const roof=(height,dye)=>{
      c.beginPath();c.moveTo(5,20+height);c.quadraticCurveTo(35,44+height,60,12+height);
      c.lineTo(196,12+height);c.quadraticCurveTo(225,44+height,251,20+height);
      c.quadraticCurveTo(235,51+height,210,51+height);c.lineTo(46,51+height);
      c.quadraticCurveTo(21,51+height,5,20+height);c.fillStyle=dye;c.fill();stroke(ink,2.75);
    };
    roof(4,'#ab4f29');roof(0,grad(128,12,128,54,'#376556','#37706a','#224446','#153137'));
    for(let j=-10;j<=10;j++){
      const a=Math.abs(j),x=128+j*8.1;
      line('#71967e',2,x,19+Math.max(0,a-8)*5,128+j*9.3,46-Math.max(0,a-8)*2);
    }
    line('#ffc16b',3,8,24,18,38,37,48,55,50,201,50,219,48,238,38,248,24);
    line(ink,7,49,5,58,12,198,12,207,5);line('#f7ad44',3,49,5,58,12,198,12,207,5);
    poly('#213437',76,44,180,44,180,78,174,85,82,85,76,78);stroke(ink,4);stroke('#ebaa44',2);
    star(87,63,6,'#f19e3c');star(169,63,6,'#f19e3c');
    c.fillStyle=gold;c.font='bold 31px KaiTi, serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText('灯村',128,65);
  });
}

export function villageScene(stage,land,{add,place,flowers,contact}){
  const {town}=land,{left,right,north,south,gates}=town;
  const group=stage.townScene=add(new T.Group());
  group.name='灯村';
  const street=streets(land),gate=gatePrint();
  stage.maps.set('town-court',street);stage.maps.set('town-gate',gate);
  const ground=new T.Mesh(new T.PlaneGeometry(right-left,south-north),new T.MeshLambertMaterial({map:street}));
  // 灯晕的地面层在 .012，村内底纸铺在灯晕与郊外地面之间。
  ground.rotation.x=-Math.PI/2;ground.position.set(town.x,.006,town.z);
  ground.receiveShadow=true;group.add(ground);
  for(const {x,z,mesh} of stage.nearHomes)if(land.inTown(x,z))group.add(mesh);

  // 连墙瓦脊从西门延伸到东门。墙上的瓦、挑檐、灯柱合并为一次绘制。
  const wall=new Cards(stage.uv);
  function side(x,z,u,v){
    const d=Math.hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d;
    const pt=(along,y,off=0)=>[x+dx*along-dz*off,y,z+dz*along+dx*off];
    const edge=(a,b,t,h,m,n,color)=>wall.quad('white',pt(a,t,m),pt(b,t,m),pt(b,h,n),pt(a,h,n),color);
    edge(0,d,0,1.16,0,0,'#f0b777');
    edge(0,d,.02,.25,.02,.02,'#935337');
    edge(0,d,.99,1.17,.02,.02,'#ac4929');
    for(const sign of [-1,1]){
      const s=.34*sign;
      edge(0,d,1.15,1.38,s,0,sign>0?'#356668':'#173e44');
      edge(0,d,1.08,1.15,s,s,'#693625');
      for(let i=0;i<d-.2;i+=.47)edge(i,i+.062,1.17,1.4,s,0,'#91a68a');
    }
    const poles=Math.ceil(d/3.9);
    for(let j=0;j<=poles;j++){
      const i=d*j/poles;
      wall.stand('white',x+dx*i,z+dz*i+.05,.35,1.49,0,'#8f4425');
      wall.flat('white',x+dx*i,1.5,z+dz*i,.52,.61,'#583223');
      wall.flat('white',x+dx*i,1.52,z+dz*i,.38,.46,'#cf8452');
      if(j%2&&j<poles)flowers(x+dx*i-dz*.56,z+dz*i+dx*.56,3);
    }
  }
  const [east,west]=gates;
  side(left,north,west.x-2,north);side(west.x+2,north,east.x-2,north);side(east.x+2,north,right,north);
  side(left,south,right,south);side(left,north,left,south);side(right,north,right,south);
  for(const {x,z} of gates){
    const door=new T.Mesh(new T.PlaneGeometry(6.9,4.7).translate(0,2.35,0),
      new T.MeshBasicMaterial({map:gate,transparent:true,depthWrite:false}));
    door.position.set(x,.025,z);door.rotation.x=-.32;
    // 从林子回村会穿过整块匾额的投影，门楼整张淡出，保留纸偶的轮廓。
    door.onBeforeRender=()=>{
      const {focus}=stage.atmosphere,step=T.MathUtils.smoothstep;
      const cover=step(z-focus.z,.27,1.46)*(1-step(z-focus.z,4.94,6.72))*(1-step(Math.abs(x-focus.x),2.87,4.33));
      door.material.opacity=1-.78*cover;
      door.material.color.copy(stage.paper.color);
    };
    group.add(door);
    for(const d of [-1,1]){
      const u=x+2.8*d;
      stage.lampPools.push({x:u,z,r:3.7});
      stage.windowLights.push({x:u,y:1.9,z:z-.51,r:2.04});
      contact(x+2.13*d,z,2.1,1.36);
      flowers(x+3.7*d,z-.66,3);
    }
  }
  for(const x of [-18.2,-10,2,6.3]){
    if(land.gmRoad?.near(x,42,1.4))continue;
    wall.stand('lamp',x,42,1.76,2.34);
    stage.lampPools.push({x:x+.31,z:42,r:3.45});
    stage.windowLights.push({x:x+.31,y:1.14,z:42.06,r:1.51});
    flowers(x-.34,42.1,2);
  }
  for(const [x,z] of [[-19,47],[-10,53],[7.5,52],[-1,50]]){
    if(!land.gmRoad?.near(x,z,2.36)){
      wall.stand('maple',x,z,3.33,4.1);contact(x,z,4,2);
      land.trees.push({x,z});
    }
    flowers(x,z+.56,4);
  }
  const walls=wall.mesh(stage.paper);walls.castShadow=true;group.add(walls);
  place('shop',land.master.x,land.master.z-4.5,5.32);
  place('rack',-10,40,3.74);
  place('rack',-17.78,48.45,3.44);
}
