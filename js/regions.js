import { point } from './expedition.js';
import { wildLv } from './balance.js';
export const dens=[
  ['赤尾巡林使','藏露蛾后','负碑老龟'],['松针狐王','雾翼领主','年轮守卫'],
  ['赤沙遁狐','鸣沙金蛾','流沙甲王'],['极光雪狐','霜鳞蛾','冰脊玄甲'],
  ['绯樱狐','花粉蝶母','落英灯龟'],['余晖猎手','暮光巡蛾','荒草驮灯者'],
  ['水镜狐','潮音飞蛾','潭底石君'],['引魂赤狐','星砂灯蛾','摆渡金甲'],
  ['双影银狐','雪幕冰蛾','镜湖寒甲'],['封蜡使','烬羽使','镇纸使']
];
export const tricks=['折返扑击','交错扇弹','落印连震'];
// 小首领隔一招追加一次本地地形技，使用蓄力开始时锁定的坐标，给玩家留出走位时间。
export const aspects=[
  ['麦芒夹击','seal',[[-2.4,0],[2.4,0]]],['松针封路','ink',[[0,-2],[0,0],[0,2]]],
  ['炽沙三角','ember',[[0,2],[-1.8,-1],[1.8,-1]]],['霜径','frost',[[-2,-2],[0,0],[2,2]]],
  ['落花四隅','ink',[[-2,2],[2,2],[-2,-2],[2,-2]]],['逐火','ember',[[0,0],[0,2.6]]],
  ['回潮','ink',[[-3,0],[-1,0],[1,0],[3,0]]],['灯火围点','ember',[[0,2.3],[0,-2.3],[2.3,0],[-2.3,0]]],
  ['雪镜十字','frost',[[0,0],[0,2],[0,-2],[2,0],[-2,0]]],['折叠墨印','seal',[[0,0],[-2,2],[2,-2]]]
];
export function registerRegion(r){
  const s=r.stop,i=r.zoneIndex,w=r.game.world;
  const sites=(i===0?[[45,17],[109,-23],[165,23]]:[[31,-23],[76,22],[108,-17]])
    .map(([d,off],k)=>({...point(r,d,off),name:dens[i][k],kind:k,area:i,down:false}));
  s.dens=sites;s.index=i;s.route=r.route;
  w.register(s,r.zone);
}
export function leaveDen(r){
  const g=r.game,e=r.guard;
  if(!e)return;
  e.dead=true;r.guard=null;
  // 小首领开战时独占野战区，撤离同时收回场上的残留攻击。
  g.bullets.clearInk();g.pools.clear();g.shots.clear();
  g.updateHud();
}
export function guardArea(r){
  const g=r.game,p=g.player,s=g.world.local||r.stop;
  if(r.guard){
    const e=r.guard,d=e.den;
    if(e.dead || !g.enemies.includes(e) || (d.x-p.x)**2+(d.z-p.z)**2>14**2){
      leaveDen(r);
      g.toast('离开领地 · 追击已停止');
    }
    return;
  }
  if(!s?.dens||r.returning||g.field?.active)return;
  for(const d of s.dens){
    if(d.down)continue;
    const dist=(d.x-p.x)**2+(d.z-p.z)**2;
    if(dist<16*16 && !d.seen){
      d.seen=true;
      g.toast('附近有'+d.name+' · 靠近应战');
    }
    if(dist>8*8)continue;
    for(const m of g.enemies)if(m.wild)m.dead=true;
    g.pools.clear();g.bullets.clearInk();
    const e=g.spawnEnemy('courier',d.x,d.z,true);
    e.wild=true;e.den=d;e.aspect=aspects[d.area];e.denCast=0;e.rare=d.kind;e.name=d.name;e.cool=.6;e.r=.82;
    e.setLevel(wildLv((d.area+1)*3,r.level,1));
    e.maxHp=e.hp=Math.round(e.maxHp*(5+d.area*.5));
    r.guard=e;g.sfx('warn');
    g.banner(d.name,tricks[d.kind]+' · 离开领地可脱战',2);
    g.updateHud();
    return;
  }
}
