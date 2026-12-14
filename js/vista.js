import {Shallows} from './shallows.js';
// 地标和地貌按地点合并，至多保留当前章节的一组几何。材质与主场景共用。
import * as THREE from 'three';
import { P, part, merge, paperMat } from './geo.js';
import { rng, TAU } from './util.js';
const ivory='#fff3ca',gold='#ffc34b',jade='#206064',dark='#393041',ruby='#cc4c30';
function kit(){
  const pieces=[];
  const put=(shape,color,x,y,z,sx,sy,sz,rz=0,ry=0,rx=0)=>
    pieces.push(part(shape,color,{x,y,z,sx,sy,sz,rz,ry,rx}));
  const box=(...args)=>put(P.box,...args);
  const ring=(x,y,z,r,color,n=16,width=.16)=>{
    for(let i=0;i<n;i++) {
      const a=i*TAU/n;
      box(color,x+Math.sin(a)*r,y+Math.cos(a)*r,z,2.04*r*Math.tan(Math.PI/n),width,.18,-a);
    }
  };
  const lamp=(x,y,z,k)=>{
    put(P.cyl,ruby,x,y,z,k,.95*k,k);
    put(P.cyl,gold,x,y,z,k*1.04,.58*k,k*1.04);
    box(ruby,x,y-.84*k,z,.1*k,.81*k,.1*k);
  };
  return {put,box,ring,lamp,finish:()=>merge(pieces)};
}
export function monument(i) {
  const {put,box,ring,lamp,finish}=kit(),type=i%5;
  const roof=i<5?jade:'#3d3a69';
  put(P.cyl,ivory,0,.13,0,5.7,.26,4);
  put(P.cyl,gold,0,.34,0,4.7,.16,3.3);
  if(i===5){
    // 长明塔由三只悬空灯笼相接，铜环从塔心穿过。
    for(let j=0;j<3;j++){
      const y=1.55+j*2.15,k=2.1-j*.36;
      lamp(0,y,0,k);
      put(P.cone4,roof,0,y+k*.64,0,2.24*k,.75,k*1.8,0,.785);
      ring(0,y,0,k*1.15,ivory,16,.11);
      for(const d of [-1,1])lamp(d*(k*1.24),y-.45,0,.57);
    }
  }else if(i===6){
    for(const d of [-1,1]){
      ring(d*1.99,3.07,0,2.54,roof,20,.49);
      ring(d*1.99,3.07,.22,2.41,gold,20,.15);
      const scales=d===1?ruby:'#349399';
      for(let j=0;j<6;j++){
        const a=j*.46;
        put(P.ico,scales,d*(2.12+1.45*Math.cos(a)),3+1.56*d*Math.sin(a),.56,.92-j*.07,1.16,.88,-a);
      }
      put(P.ico,ivory,d*3.74,2.96,1,.28,.29,.19);
      for(const k of [-1,1])put(P.ico,scales,d*(.87+k*.35),3-d*.12,.52,.52,1.14,.41,k*.65);
    }
    lamp(0,6.16,0,1.12);
  }else if(i===7){
    ring(0,4.25,0,3.55,roof,24,.42);
    ring(0,4.25,.21,3.45,gold,24,.1);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      box(gold,Math.sin(a)*1.7,4.25+Math.cos(a)*1.7,0,.12,3.4,.14,-a);
      lamp(Math.sin(a)*3.43,4.25+Math.cos(a)*3.43,.54,.98);
    }
    for(const d of [-1,1])box(ruby,1.43*d,2.12,.89,.43,5.39,.45,.61*d);
    put(P.dodeca,ivory,0,4.25,.93,1.36,1.36,1.36);
  }else if(i===8){
    ring(0,4.09,-.24,3.79,'#91f0ec',16,.37);
    for(const d of [-1,1]){
      for(let j=-2;j<=2;j++)put(P.ico,d===1?ivory:'#7bc1de',1.45*j,4.14+d*(.52+.21*j*j),0,2.17,1.2,.92,-.24*j*d);
      put(P.cone4,gold,-1.85*d,4.1+d*2.09,0,2.99,2.6,.51,-.64*d);
      box(roof,0,4.1+d*1.57,0,.16,3.9,.18);
      lamp(0,4.1+d*3.44,0,.59);
    }
  }else if(i===9){
    for(const d of [-1,1]){
      box(ruby,d*2.03,1.36,0,4.51,.42,4.54,.41*d);
      for(let j=0;j<3;j++)box(ivory,d*2.03,1.67+j*.17,0,4.32,.18,4.17,(.39+j*.05)*d);
      for(let j=0;j<5;j++){
        const x=d*(1.01+j*.68),y=4.45+1.21*Math.sin(j*.94);
        put(P.ico,j%2?gold:'#df6857',x,y,0,2.15,1.74,2.05);
        box(ivory,x,y-1,.84,.69,.96,.09,.25*j*d);
        box(ruby,x,y-1.18,.93,.22,.2,.08);
      }
    }
    put(P.taper,roof,0,3.4,-.1,1.55,4.23,1.52);
    lamp(0,6.64,0,1.85);
  }else if(type===0) {
    for(let j=0;j<3;j++){
      const y=j*1.8+.45,w=4.1-j*.75;
      put(P.cyl,ruby,0,y+.64,0,w*.65,1.28,w*.61);
      put(P.cyl,ivory,0,y+.72,0,w*.67,.72,w*.63);
      for(let k=-1;k<2;k++)box(roof,w*k*.19,y+.71,w*.31,.22,.72,.14);
      put(P.cone4,gold,0,y+1.58,0,w*1.44,.98,w*1.38,0,.785);
      put(P.cone4,roof,0,y+1.72,0,w*1.4,1.08,w*1.35,0,.785);
      for(const x of [-1,1]){
        box(roof,x*w*.5,y+1.38,0,.79,.21,.65,x*.45);
        lamp(x*w*.49,y+.84,.54,.46);
      }
    }
    put(P.taper,gold,0,6.9,0,.41,1.7,.41);
    ring(0,4.15,-1.05,3.73,gold,24,.14);
  } else if(type===1) {
    ring(0,3.4,0,3,roof,16,.7);
    ring(0,3.4,.34,2.71,gold,16,.14);
    for(const d of [-1,1]){
      box(ruby,2.9*d,2.23,0,.5,4.5,.8);
      for(let j=0;j<5;j++)put(P.ico,j%2?gold:ivory,d*(3+j*.5),4.5+j*.46,0,.58,2.1-j*.12,.4,-d*(.94-j*.12));
      lamp(2.9*d,4.23,.62,.88);
    }
    put(P.ico,gold,0,3.5,0,1.25,1.65,1.26);
  } else if(type===2) {
    for(const d of [-1,1]){
      put(P.taper,'#b65531',d*2,1.8,0,1.55,3.2,1.55);
      box(ivory,d*2,2.6,0,1.18,.24,1.18);
    }
    ring(0,4.6,0,2.85,gold,16,.36);
    ring(0,4.6,-.29,2.25,ruby,16,.17);
    for(let j=0;j<12;j++){
      const a=j*TAU/12;
      put(P.ico,j%2?ivory:gold,Math.sin(a)*3.3,4.6+Math.cos(a)*3.3,0,.52,1.6,.58,-a);
    }
    put(P.dodeca,ruby,0,4.6,0,2.5,2.5,2.5);
  } else if(type===3){
    for(let j=-3;j<=3;j++) {
      put(P.ico,'#86ccd9',j,.8,0,1.6,1.2+Math.abs(j),1.85,-j*.17);
      box(roof,j,2.52+j*j*.075,0,1.2,1,2.2,j*.17);
      box(gold,j,3+j*j*.075,0,1.2,.1,2.24,j*.17);
    }
    box(ruby,0,5,0,.15,5.8,.15);
    put(P.cone4,ivory,-1.25,5.15,0,3.1,3.95,.38,-.49);
    put(P.cone4,ruby,1,4.75,0,2.4,3.2,.44,.49);
    lamp(0,6.8,0,.83);
  } else {
    put(P.taper,dark,0,2.25,0,1.25,4.5,1.25);
    for(let j=-3;j<=3;j++){
      const y=5.6-.24*j*j;
      box(dark,j*.7,3.1,0,.29,3.4,.34,-.38*j);
      put(P.ico,j%2?'#ec747e':'#ffafbf',j*1.25,y,0,3.2,2.33,3.2);
      put(P.ico,ivory,j*1.25,y+.92,.24,2.8,.75,2);
      lamp(j*1.2,y-1.6,1,.5);
    }
  }
  return finish();
}
export function resident(i) {
  const {put,box,lamp,finish}=kit();
  const robe=[ruby,jade,'#996034','#497aa4','#c36083','#87436a','#31548b','#3d7071','#80569a',ruby][i];
  put(P.taper,robe,0,.56,0,1.26,1.14,1);
  put(P.dodeca,ivory,0,1.26,0,1,.89,.92);
  box(gold,0,.87,.01,.87,.12,.86);
  for(const d of [-1,1]){
    box(dark,d*.15,1.3,.421,.073,.105,.09);
    box(robe,d*.45,.7,.01,.28,.66,.39,d*.43);
    put(P.ico,ivory,d*.55,.46,.14,.19,.19,.19);
    if(i%3===1)put(P.ico,ivory,d*.54,1.57,0,.22,.87,.3,-.87*d);
  }
  if(i%3===0){
    put(P.cone,robe,0,1.75,0,1.58,.51,1.58);
    put(P.cyl,gold,0,1.52,0,1.54,.06,1.54);
  } else put(P.dome,robe,0,1.49,0,1.08,.45,1.09);
  box(dark,.65,1,0,.08,2.1,.08);
  lamp(.7,1.74,0,.32);
  return finish();
}
export function restHouse(){
  const {put,box,lamp,finish}=kit();
  box(ivory,0,.79,0,2.35,1.55,1.87);
  box(dark,0,.66,.95,.73,1.32,.09);
  for(const d of [-1,1]) {
    box(jade,d*.78,.88,.96,.45,.54,.09);
    box(gold,d*.78,.88,1,.33,.41,.08);
    lamp(d*1.19,1.38,1,.31);
  }
  put(P.cone4,ruby,0,1.96,0,4.4,1.1,3.75,0,.785);
  box(gold,0,1.44,1.29,3.19,.11,.15);
  return finish();
}
export function land(i) {
  const {put,box,finish}=kit(),type=i===6?0:i%5,random=rng(i+322);
  const base=['#55b8ba','#598b52','#da994e','#87cceb','#ed8b9b'][type];
  const edge=['#c5e4c1','#8db55f','#fbe6a8','#e7f9ff','#ffe0d2'][type];
  put(P.cyl,edge,0,.015,0,11.9,.05,7.86);
  put(P.cyl,base,0,.04,0,11.5,.044,7.4);
  for(let j=0;j<39;j++){
    const a=random()*TAU, r=.22+.72*random();
    const x=Math.sin(a)*5.3*r,z=Math.cos(a)*3.44*r;
    if(type===3 || type===0){if(r<.77)continue;}
    box(j%3?edge:ivory,x,.07,z,.21+random()*.6,.012,.07,0,type===3?j*.63:.12);
    if(j%3 || Math.abs(x)<1.2)continue;
    if(type===2)put(P.dome,edge,x,.064,z,1.24,.22,.51);
    else if(type===3)put(P.ico,ivory,x,.09,z,.62,.16,.72);
    else{
      box('#527a57',x,.31,z,.07,.53,.075,.24);
      put(P.ico,type===4?ivory:gold,x-.06,.58,z,.24,.31,.19);
    }
  }
  if(!type)for(let j=-5;j<=5;j++)box(j%2?'#dfa667':'#f1c581',0,.135,j*.71,1.95,.16,.64);
  return finish();
}
export function belfry(){
  const {put,box,lamp,finish}=kit();
  // 一座回廊共用四支编铃。台阶朝向来路，前方留出交互位置。
  for(let i=0;i<3;i++)box(i===2?ruby:ivory,0,.09+i*.17,-2.7,7.4-i*.48,.18,3.1-i*.51);
  for(const d of [-1,1]){
    box(ruby,d*2.96,2.17,-3,.34,3.78,.34);
    for(const y of [.62,3.4,3.8])box(gold,d*2.96,y,-3,.48,.25,.49);
    lamp(d*3.61,3.17,-3,.68);
    for(let k=0;k<3;k++)box(jade,d*(3.38+k*.37),4.01+k*.16,-3,.74,.27,1.66);
  }
  box(gold,0,3.84,-3,8.25,.28,1.98);
  box(jade,0,4.06,-3,8.23,.31,2.02);
  for(const d of [-1,1]){
    box(jade,0,4.52,-3+d*.61,7.36,.19,1.57,0,0,d*.58);
    for(let i=-4;i<=4;i++)box('#27727b',i*.85,4.62,-3+d*.61,.07,.08,1.54,0,0,d*.58);
  }
  box(gold,0,5.01,-3,7.72,.14,.23);
  put(P.ico,gold,0,5.17,-3,.48,.61,.48);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.44,y=2+i*.16;
    const col=['#d15649','#7887cc','#3d947b','#df932a'][i];
    box(dark,x,3.19,-3,.06,1.32,.09);
    put(P.taper,gold,x,y+.16,-3,1.12,1.11,1.12);
    put(P.cyl,col,x,y-.26,-3,1.2,.24,1.2);
    put(P.ico,ivory,x,y-.5,-3,.27,.37,.27);
    box(col,x,y-.87,-3,.13,.61,.09);
  }
  return finish();
}
export function secondLand(i){
  const {put,box,lamp,finish}=kit();
  const random=rng(375+i),type=i===6?0:i%5;
  const tints=['#328583','#304a44','#ca7747','#62a8c8','#d88795'];
  const accents=['#c5f2e0','#b2df8a','#ffe5a0','#d5fbff','#fff3d5'];
  const tint=tints[type],accent=accents[type];
  for(let k=0;k<3;k++){
    put(P.cyl,accent,0,.012+k*.012,k*3-3,10-k*.58,.04,7.2);
    put(P.cyl,tint,0,.025+k*.012,k*3-3,9.6-k*.58,.04,6.7);
  }
  for(let i=0;i<32;i++){
    const x=(random()-.5)*7.7,z=(random()-.5)*10;
    if(Math.abs(x)<1.2)continue;
    if(type===3||type===0)continue;
    if(type===2)box(accent,x,.094,z,.41+random(),.018,.06,0,.2);
    else put(P.ico,accent,x,.1,z,.55,.14+random()*.35,.55);
  }
  for(let j=-3;j<=3;j++){
    const x=Math.sin(j*1.07)*1.28;
    put(P.cyl,ivory,x,.117,j*1.75,2.15,.17,1.68);
    if(j%2===0)for(const d of [-1,1]){
      const dx=x+d*1.38;
      box(dark,dx,.54,j*1.75,.108,1.09,.108);
      lamp(dx,1.21,j*1.75,.45);
    }
  }
  return finish();
}
export class Vista {
  constructor(scene){this.scene=scene;this.meshes=[];this.water=new Shallows(scene);}
  show(s,i) {
    for(const mesh of this.meshes)mesh.visible=false;
    this.stop=s;
    if(!s)return;
    if(this.zone!==i || !!this.hasBells!==!!s.chimes) {
      this.hasBells=!!s.chimes;
      this.zone=i;
      for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();}
      const parts=[monument(i),resident(i),restHouse(),land(i),secondLand(i)];
      if(s.chimes)parts.push(belfry());
      this.meshes=parts.map(geo=>{
        const m=new THREE.Mesh(geo,paperMat(true));
        m.receiveShadow=true;
        this.scene.add(m);
        return m;
      });
    }
    const a=[s.monument,s.npc,s.shrine,s.terrain,s.ford,s.chimes];
    this.meshes.forEach((m,j)=>{ m.position.set(a[j].x,0,a[j].z-(j===2&&s.shrine.turns?3.1:0));m.visible=true; });
  }
  update(g,dt) {
    this.water.update(g,this.stop,this.zone,dt);
    if(!this.stop)return;
    const [tower,npc]=this.meshes;
    const p=g.player,t=g.time;
    npc.position.y=.04+.05*Math.sin(t*3);
    npc.rotation.y=Math.atan2(p.x-npc.position.x,p.z-npc.position.z);
    tower.position.y=.07+.08*Math.sin(t*1.8);
    tower.visible=p.z>tower.position.z-1.3 || Math.abs(p.x-tower.position.x)>6;
  }
}
