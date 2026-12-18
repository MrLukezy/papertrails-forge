// GM 方案只存设计师改动的点列。路网、地形、怪物战斗数据在加载时从当前版本重新读取。
import {formations,woodlandGroups} from './lantern-battle.js';
import {species} from './lantern-enemies.js';
import {kinds,tideAttacks} from './lantern-tide.js';
import {pointProblem,routeLeg} from './gm-route-land.js';

const prefix='papertrails.gm.route.v1.';
export const maxPoints=64,maxMobs=100;
export const roleNames={path:'路点',ambush:'伏击',boss:'首领',territory:'领地首领'};
export const roster=page=>page?species:tideAttacks;
export const total=p=>p.mobs.reduce((sum,m)=>sum+m.count,0);
export const bossFor=page=>page?'beast':'shadow';
export const slot=(seed,page)=>prefix+seed+'.'+page;
export const clone=value=>JSON.parse(JSON.stringify(value));
export const freshPoint=(p,name)=>({x:p.x,z:p.z,name,kind:'path',mobs:[],radius:10,boss:''});

export function fromScene(seed,scene){
  const {page}=scene;
  let sent=0;
  const points=scene.points.map(o=>{
    const p=freshPoint(o,o.name);
    let types=[];
    if(o.kind==='boss'){
      p.kind='boss';p.boss=bossFor(page);
      if(page)types=Array.from({length:10},(_,i)=>i%2?'crow':'silk');
    }else if(o.count){
      p.kind='ambush';
      if(!page)types=Array.from({length:o.count},()=>kinds[sent++%kinds.length]);
      else if(o.formation)types=(o.formation==='lesson'?woodlandGroups(o.leg):formations[o.formation]).flat();
      else if(page===5)types=o.meadow?['beetle','wheat','crow','cap']:['wheat','cap','beetle'];
    }
    for(const type of new Set(types))p.mobs.push({type,count:types.filter(t=>t===type).length});
    return p;
  });
  return {version:1,seed,page,points};
}

export function validKey(value){
  return value?.version===1&&Number.isInteger(value.seed)&&value.seed>=0&&value.seed<=0xffffffff&&
    Number.isInteger(value.page)&&value.page>=0&&value.page<=10;
}

// 输入也可能来自外部 JSON。逐字段重建，避免把未经检查的内容交给游戏对象和 DOM。
export function readPlan(value,land){
  if(!validKey(value)||value.seed!==land.id||value.page!==land.page)throw Error('方案版本、种子或场景不匹配');
  const {seed,page}=value,defs=roster(page);
  if(!Array.isArray(value.points)||!value.points.length||value.points.length>maxPoints)
    throw Error('请设置 1 至 '+maxPoints+' 个点');
  const points=value.points.map((p,i)=>{
    const check=(ok,msg)=>{if(!ok)throw Error('第 '+(i+1)+' 点 · '+msg);};
    check(p&&typeof p.kind==='string'&&Object.prototype.hasOwnProperty.call(roleNames,p.kind),'点位类型无效');
    check(typeof p.name==='string'&&p.name.trim()&&p.name.length<=18,'名称请输入 1 至 18 个字');
    const problem=pointProblem(land,p);
    check(!problem,problem);
    const boss=p.kind==='territory'||p.kind==='boss';
    check(p.boss===(boss?bossFor(page):''),'当前地图不支持这个首领');
    check(Number.isInteger(p.radius)&&p.radius>=5&&p.radius<=20,'领地半径应在 5 至 20 步之间');
    check(Array.isArray(p.mobs)&&p.mobs.length<=Object.keys(defs).length,'怪群格式有误');
    const used=new Set(),mobs=p.mobs.map(m=>{
      check(m&&typeof m.type==='string'&&Object.prototype.hasOwnProperty.call(defs,m.type)&&!used.has(m.type),'怪物类型不匹配或重复');
      check(Number.isInteger(m.count)&&m.count>0&&m.count<=maxMobs,'怪物数量无效');
      used.add(m.type);return {type:m.type,count:m.count};
    });
    check(total(p)<=maxMobs,'小怪上限为 '+maxMobs+' 只');
    check(p.kind!=='path'||!mobs.length,'路点不能带怪物');
    check(p.kind!=='ambush'||mobs.length,'伏击点至少需要一只小怪');
    return {x:p.x,z:p.z,name:p.name.trim(),kind:p.kind,mobs,radius:p.radius,boss:p.boss};
  });
  for(let i=1;i<points.length;i++){
    if(!routeLeg(land,points[i-1],points[i]).length)throw Error('第 '+i+' 到第 '+(i+1)+' 点之间没有可走路线');
  }
  return {version:1,seed,page,points};
}

export function savedSlots(){
  const items=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const [seed,page]=key.slice(prefix.length).split('.').map(Number);
      if(validKey({version:1,seed,page})&&key===slot(seed,page))items.push({seed,page});
    }
  }catch{} // 禁止本地存储的浏览器依然能导入导出文件。
  return items;
}
