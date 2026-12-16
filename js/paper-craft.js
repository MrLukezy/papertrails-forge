// 目录与可探索场景共用纸片的版面、折面和图集坐标。
import * as THREE from 'three';
import { P,part,merge } from './geo.js';
const {cos,sin}=Math;
export class Cards {
  constructor(uv){this.uv=uv;this.v=[];this.t=[];this.colors=[];}
  quad(key,A,B,C,D,color='#ffffff'){
    // 纯色纸路只取色块中部，避免窄三角形的 mip 采到相邻格造成虚线。
    const [l,b,r,t]=this.uv[key],d=key==='white'?.08:.001;
    this.v.push(...A,...B,...C,...A,...C,...D);
    this.t.push(l+d,b+d,r-d,b+d,r-d,t-d,l+d,b+d,r-d,t-d,l+d,t-d);
    const rgb=new THREE.Color(color);
    for(let i=0;i<6;i++)this.colors.push(rgb.r,rgb.g,rgb.b);
  }
  stand(key,x,z,w,h,angle=0,light='#fff',base=0){
    const a=cos(angle)*w*.5,b=sin(angle)*w*.5;
    this.quad(key,[x-a,base,z-b],[x+a,base,z+b],[x+a,h+base,z+b],[x-a,h+base,z-b],light);
  }
  flat(key,x,y,z,w,h,color){
    this.quad(key,[x-w/2,y,z+h/2],[x+w/2,y,z+h/2],[x+w/2,y,z-h/2],[x-w/2,y,z-h/2],color);
  }
  mesh(mat){
    const geo=new THREE.BufferGeometry();
    for(const [name,src,len] of [['position',this.v,3],['uv',this.t,2],['color',this.colors,3]])
      geo.setAttribute(name,new THREE.Float32BufferAttribute(src,len));
    return new THREE.Mesh(geo,mat);
  }
}

export function paperHouse(cards,x,z,s,a,roof='roof'){
  function V(u,v,w){return [x+(u*cos(a)-w*sin(a))*s,v*s,z+(w*cos(a)+u*sin(a))*s];}
  for(const d of [-1,1]){
    cards.quad('front',V(-1,0,d*.95),V(1,0,d*.95),V(1,2.34,d*.95),V(-1,2.34,d*.95));
    cards.quad('wall',V(d,0,-.95),V(d,0,.95),V(d,1.36,.95),V(d,1.36,-.95),'#efd6ad');
    cards.quad(roof,V(d*1.16,1.24,-1.11),V(d*1.16,1.24,1.11),V(0,2.37,1.11),V(0,2.37,-1.11),d<0?'#fff':'#edc49e');
    cards.quad('white',V(d*1.18,1.21,1.12),V(d*1.11,1.18,1.12),V(0,2.29,1.12),V(0,2.38,1.12),'#ffda8c');
  }
  cards.stand('chimney',x+.33*s,z-.32*s,.68*s,1.11*s,a,'#fff',1.72*s);
}

// 目录把鞋单独做成活动关节。战斗时并入身体，保持一个绘制批次。
export function travellerBody(withShoes=false){
  const parts=[];
  const add=(geo,f,x,y,z,sx,sy,sz)=>parts.push(part(geo,f,{x,y,z,sx,sy,sz}));
  add(P.taper,'#d24921',0,.39,0,.67,.64,.56);
  add(P.cyl,'#9b2818',0,.16,0,.61,.12,.51);
  add(P.ico1,'#fff0cd',0,.86,0,.59,.56,.58);
  add(P.cyl,'#d5401d',0,.625,0,.55,.11,.49);
  add(P.box,'#843b24',0,.43,-.29,.48,.48,.24);
  add(P.box,'#d68a40',0,.51,-.36,.54,.16,.19);
  for(const d of [-1,1]){
    add(P.ico1,'#341e19',.122*d,.87,.26,.069,.088,.043);
    add(P.ico,'#f39458',.18*d,.786,.208,.075,.043,.056);
    add(P.cyl,'#e67033',d*.27,.4,0,.13,.36,.14);
    if(withShoes)add(P.box,'#4c241c',d*.132,.08,0,.16,.15,.26);
  }
  add(P.cyl,'#b96124',0,1.117,-.044,1.04,.055,1.04);
  add(P.taper,'#ffd468',0,1.21,-.044,1.06,.16,1.06);
  add(P.cyl,'#b4341b',0,1.255,-.044,.58,.088,.58);
  add(P.taper,'#fbbf4f',0,1.336,-.044,.57,.13,.57);
  add(P.box,'#723011',.4,.42,.081,.24,.04,.08);
  add(P.cyl,'#ffbf34',.51,.31,.09,.17,.24,.17);
  add(P.cone,'#75251a',.51,.47,.09,.27,.12,.27);
  return merge(parts);
}
