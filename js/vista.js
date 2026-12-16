import {Shallows} from './shallows.js';
// 驿客、驿舍和地貌按地点合并，至多保留当前章节的一组几何。材质与主场景共用。
import * as THREE from 'three';
import { P, part, merge, paperMat } from './geo.js';
import { rng, TAU } from './util.js';
const ivory='#fff3ca',gold='#ffc34b',jade='#206064',dark='#393041',ruby='#cc4c30';
function kit(){
  const pieces=[];
  const put=(shape,color,x,y,z,sx,sy,sz,rz=0,ry=0,rx=0)=>
    pieces.push(part(shape,color,{x,y,z,sx,sy,sz,rz,ry,rx}));
  const box=(...args)=>put(P.box,...args);
  const lamp=(x,y,z,k)=>{
    put(P.cyl,ruby,x,y,z,k,.95*k,k);
    put(P.cyl,gold,x,y,z,k*1.04,.58*k,k*1.04);
    box(ruby,x,y-.84*k,z,.1*k,.81*k,.1*k);
  };
  return {put,box,lamp,finish:()=>merge(pieces)};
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
    if(this.zone!==i) {
      this.zone=i;
      for(const mesh of this.meshes){this.scene.remove(mesh);mesh.geometry.dispose();}
      this.meshes=[resident(i),restHouse(),land(i),secondLand(i)].map(geo=>{
        const m=new THREE.Mesh(geo,paperMat(true));
        m.receiveShadow=true;
        this.scene.add(m);
        return m;
      });
    }
    const a=[s.npc,s.shrine,s.terrain,s.ford];
    this.meshes.forEach((m,j)=>{ m.position.set(a[j].x,0,a[j].z);m.visible=!(s.bridge && j===1 || s.tasks && j>=2); });
  }
  update(g,dt) {
    this.water.update(g,this.stop,this.zone,dt);
    if(!this.stop)return;
    const [npc]=this.meshes;
    const p=g.player,t=g.time;
    npc.position.y=.04+.05*Math.sin(t*3);
    npc.rotation.y=Math.atan2(p.x-npc.position.x,p.z-npc.position.z);
  }
}
