import {clamp,lerp,rng} from './util.js';

// 山顶以 (0,0) 为演出的原点。长影守在灯阵深处，整条山路都从这里向南展开。
// 按阿绫的纸履、轻羽和常规摇杆速度，约十三秒抵达山门。
const start=94,gate=3.25;
const ease=t=>t*t*(3-2*t);

export function mountainPass(land){
  const r=rng(land.id+714);
  const knots=[[8,0],[23,3.9],[43,-4.2],[58,-2.2],[75,4.3],[start,0]];
  // 每个存档的弯道与林缘略有不同。灯阵前与开场构图保持固定。
  for(const knot of knots)if(knot[1])knot[1]+=1.86*(r()-.5);
  function center(z){
    if(z<=knots[0][0]||z>=start)return 0;
    let i=1;
    while(z>knots[i][0])i++;
    const [a,x]=knots[i-1],[b,y]=knots[i];
    return lerp(x,y,ease((z-a)/(b-a)));
  }
  const width=z=>lerp(7.8,4.65+.55*Math.sin(z*.146)+.31*Math.sin(z*.24),
    ease(clamp((z-4)/12,0,1)));
  const at=z=>({x:center(z),z});
  const roads=[at(start),at(71),at(43),at(-2.3)];
  const [home,first,field,end]=roads;
  let lastX=0,lastZ=start;
  function constrain(o,player,boss){
    o.z=clamp(o.z,player&&!boss?gate:-7.6,boss?9:player?start+2.6:start+11);
    const x=center(o.z),margin=width(o.z)+(player?0:2.24);
    if(player){
      // 直推摇杆时随弯道转向，主动横移或翻滚仍能闪避。同帧再次约束时不会叠加位移。
      const dz=o.z-lastZ;
      if(!boss&&Math.abs(dz)<1&&Math.abs(o.x-lastX)<.22*Math.abs(dz))o.x+=x-center(lastZ);
    }
    o.x=clamp(o.x,x-margin,x+margin);
    if(player){lastZ=o.z;lastX=o.x;}
  }
  const depth=z=>clamp((start-z)/(start-gate),0,1);
  Object.assign(land,{home,gate:first,field,end,roads,stops:roads,halfZ:start+11,
    constrain,pass:{center,width,depth,gate}});
  return land;
}
