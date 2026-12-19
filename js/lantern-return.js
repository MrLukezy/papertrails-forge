// 重访只生成野怪巡游，不重开任务、复制灯器奖励或重置路灯。上一页的战场
// 由种子地图和进度还原，读档后仍然能回去打。自绘点和区域各用自己的刷新规则。
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function prepareReturnSites(b){
  const l=b.land,roads=l.roads;
  b.returnSites=[];
  if(!b.page||b.g.gm||l.gmLegs||!roads)return;
  const site=(page,leg,o,pool)=>{
    if(page>b.page||l.world?.custom?.includes(page-1)||l.safe(o.x,o.z))return;
    b.returnSites.push({page,leg,x:o.x,z:o.z,pool,armed:false});
  };
  site(1,0,roads[0],['cap','cap']);
  site(1,1,roads[1],['cap','cap','cap']);
  site(1,2,roads[3],['cap','cap','cap','cap']);
  site(2,0,roads[4],['cap','cap','cap']);
  site(2,1,roads[5],['reed','reed','reed']);
  site(2,2,roads[6],['lotus','cap','reed']);
  site(4,2,roads[11],['crow','beetle','lotus']);
  const path=l.paths[14];
  site(5,0,roads[14],['wheat','cap','beetle']);
  site(5,1,path[Math.floor(path.length/2)],['beetle','wheat','crow']);
  site(5,2,roads[15],['crow','cap','wheat']);
  site(6,2,roads[17],['snail','lotus','reed']);
  site(8,2,roads[24],['silk','pot','crow']);
  site(9,2,roads[26],['pot','beetle','silk']);
}

export function rearmPatrols(b){
  const p=b.g.player;
  // 保留 GM 定时冷却以及自绘路线禁用营地的 Infinity 标记。
  for(const c of b.land.camps){
    if(c.readyAt&&b.g.time>=c.readyAt&&distance(p,c)>10)c.readyAt=0;
  }
  for(const v of b.returnSites){
    const cleared=v.page<b.page||(v.page===5?b.active&&b.count>v.leg:b.leg>v.leg);
    if(cleared&&!v.armed&&distance(p,v)>10)v.armed=true;
  }
}

export function revisit(b){
  const p=b.g.player;
  const site=b.returnSites?.find(s=>s.armed&&distance(p,s)<5.5&&
    !b.g.enemies.some(e=>!e.dead&&e.camp===s));
  if(!site)return false;
  b.pack(site,site.pool.length,site.pool,false,true);
  if(!b.warning)return false;
  site.armed=false;
  b.warning.label='旧路巡游';
  return true;
}
