// 一次正式战斗由几个有独立来路的分队组成。空档由战斗管理，不能触发下一段对白。
// 数组内的顺序与预警点、实际入场顺序相同。林间自由巡游不经过此处。
const caps=n=>Array(n).fill('cap'),wings=n=>Array(n).fill('reed');
export const formations={
  lesson:[1,2,3,4,5,6].map(caps),
  first:[caps(2),caps(3),caps(2),caps(3)],
  second:[wings(2),wings(3),wings(2),wings(3)],
  third:[['lotus','reed','cap'],['cap','reed'],['lotus','cap'],['reed','cap','lotus']],
  escort:[['crow','beetle','lotus'],['crow','cap','beetle'],['beetle','crow','lotus','crow']],
  reeds:[['snail','lotus','reed'],['reed','snail','lotus'],['snail','lotus','lotus','reed']],
  levee:[['silk','pot','crow','silk'],['crow','silk','pot','beetle','crow'],['beetle','crow','silk','pot','silk']],
  windmill:[['beetle','pot','crow'],['silk','beetle','pot'],['pot','beetle','silk','crow']]
};
// 东林、红灯穗旁、西林各有一拨。即使在线编排改变了队数，也按路程均分，不漏掉尾队。
export function woodlandGroups(leg){
  const groups=formations.lesson;
  return groups.slice(Math.ceil(leg*groups.length/3),Math.ceil((leg+1)*groups.length/3));
}
export function beginBattle(b,origin,id){
  const groups=id==='lesson'?woodlandGroups(b.leg):formations[id];
  b.encounter={id,origin,groups,next:0,arrived:0,total:groups.flat().length,wait:0};
  advanceBattle(b,0);
}
export function advanceBattle(b,dt){
  const fight=b.encounter;
  if(!fight||b.warning||b.sheltered)return;
  const {origin,groups,next,id}=fight,p=b.g.player;
  const alive=b.g.enemies.filter(e=>!e.dead&&e.encounter===fight).length;
  if(next===groups.length){
    if(!alive)b.encounter=null;
    return;
  }
  // 离开战场时保留当前批次。清得快就提前看到下一队，慢时控制同时在场的数量。
  if(Math.hypot(p.x-origin.x,p.z-origin.z)>15||b.land.safe(origin.x,origin.z))return;
  fight.wait=Math.max(0,fight.wait-dt);
  const forest=id==='lesson';
  if(alive>(forest?Math.floor(groups[next].length/2):1)||alive&&fight.wait>0)return;
  const group=groups[next];
  b.pack(origin,group.length,group,id==='levee');
  if(!b.warning)return;
  if(forest)b.warning.duration=1.15;
  Object.assign(b.warning,{members:group,encounter:fight,label:forest?'林间赤伞':id==='second'?'扑灯蜓':'墨怪'});
  // 第六处遭遇的最后一队，预告与实际入场共用同一只赤伞。
  if(id==='third'&&next===groups.length-1&&!b.g.gm&&!b.land.gmLegs&&!b.routed&&group.includes('cap')){
    b.warning.chiefIndex=group.indexOf('cap');
    b.warning.label='精英 · 赤伞王来袭';
  }
  fight.next++;
}
