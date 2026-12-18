import * as T from 'three';
const cache=new Map();
// 每行的透明边距略有差别，按实测裁切线对齐脚底，UV 直接换帧。
export function rect(key,n){
  const code=key+n;
  if(!cache.has(code)){
    const rows=cuts[key]||[0,.25,.5,.75,1],j=n>>2;
    const a=rows[j],b=rows[j+1];
    cache.set(code,new T.Vector4((n%4)*.25+.002,1-b+.002,.246,b-a-.004));
  }
  return cache.get(code);
}
const cuts={
  'ashi-reel':[0,.246,.496,.746,1],
  'fox-reel':[0,.245,.492,.738,1],
  'aling-reel':[0,.25,.495,.747,1],
  'ink-reel':[0,.255,.508,.753,1]
};
export function filmTexture(maps,key){
  if(!maps.has(key)){
    const image=document.getElementById(key),map=new T.Texture(image);
    map.colorSpace=T.SRGBColorSpace;
    if(window.__PT_MOBILE__||image.naturalWidth)map.needsUpdate=true;
    else image.addEventListener('load',()=>map.needsUpdate=true,{once:true});
    maps.set(key,map);
  }
  return maps.get(key);
}
export function frame(o,maps,key,n){
  const data=o.userData,uv=o.geometry.attributes.uv;
  if(data.frame===n&&data.sheet===key)return;
  data.original??={map:o.material.map,uv:uv.array.slice()};
  data.sheet=key;data.frame=n;
  if(!key){
    o.material.map=data.original.map;
    uv.array.set(data.original.uv);
  }else{
    o.material.map=filmTexture(maps,key);
    const box=rect(key,n);
    for(let i=0;i<4;i++)uv.setXY(i,box.x+box.z*(i%2),box.y+box.w*(i<2?1:0));
  }
  uv.needsUpdate=true;
}
export function reelFrame(s,o,n){
  frame(o,s.maps,s.back?'ashi-reel':'aling-reel',n);
}
export function partyFrame(s,o){
  const m=o.userData.motion;
  const row={son:0,child:4,elder:8}[m.role];
  if(row===undefined)return;
  const walk=m.name==='follow'||m.name==='cheer';
  const talking=m.name==='speak'||m.name==='mend';
  let n=0;
  if(walk)n=Math.floor(m.age*(m.role==='child'?11:8))%4;
  if(talking)n=[0,1,2,3,2,1][Math.floor(m.age*6)%6];
  frame(o,s.maps,'party-reel',row+n);
}
