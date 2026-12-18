// 一册共享地形与九处交接点。网页、微信与服务端使用相同的路线和图层规则。
import {makeLand} from './lantern-land.js';
import {sceneFor} from './gm-scenes.js';
import {fromScene,readPlan,maxPoints} from './gm-route-data.js';

export const maxLayers=40,maxLayerPoints=256;
const layerKinds=['side','patrol','npc','safe','camp','elite','territory'];
const combat=['camp','elite','territory','patrol'];
const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const same=(a,b)=>a.x===b.x&&a.z===b.z;

function terrain(seed,land){
  if(!between(seed,0,0xffffffff))throw Error('整册种子应为 0 至 4294967295 的整数');
  if(!land)return makeLand(seed,1);
  if(land.id!==seed||!land.page||land.pass)throw Error('地图和第一册种子不匹配');
  return land;
}

export function newWorld(seed,land){
  land=terrain(seed,land);
  const pages=Array.from({length:10},(_,i)=>fromScene(seed,sceneFor(land,i+1)));
  return {version:1,book:1,seed,pages,custom:[],time:'auto',weather:'auto',layers:[]};
}

export function readLayer(value,land){
  if(!land?.page||!layerKinds.includes(value?.kind))throw Error('图层类型或地图无效');
  const {kind,name,text,radius,respawn}=value;
  if(typeof name!=='string'||!name.trim()||name.length>18)throw Error('图层名称请输入 1 至 18 个字');
  if(typeof text!=='string'||text.length>100)throw Error('图层说明最多 100 个字');
  if(!between(radius,5,20))throw Error('图层半径应为 5 至 20 步');
  if(!between(respawn,0,300))throw Error('刷新间隔应为 0 至 300 秒');
  const line=kind==='side'||kind==='patrol';
  if(!Array.isArray(value.points)||(line?!between(value.points.length,2,maxPoints):value.points.length!==1))
    throw Error(line?'路线图层需要 2 至 '+maxPoints+' 个点':'该图层只能设置一个点');
  const {points}=readPlan({version:1,seed:land.id,page:land.page,points:value.points},land);
  for(const [i,p] of points.entries()){
    const role=kind==='territory'?'territory':i===0&&combat.includes(kind)?'ambush':'path';
    if(p.kind!==role)throw Error('第 '+(i+1)+' 点的用途与图层不匹配');
    if(kind==='patrol'&&land.safe(p.x,p.z))throw Error('巡逻点不能放在安全区');
  }
  return {kind,name:name.trim(),text,radius,respawn,points};
}

function protectRoutes(layers,defaults,pages){
  const protectedPoints=defaults.flatMap(p=>p.points);
  for(const p of pages)for(const point of p.points)if(point.kind!=='path')protectedPoints.push(point);
  for(const l of layers)if(combat.includes(l.kind))protectedPoints.push(...l.points);
  for(const [i,l] of layers.entries()){
    if(l.kind!=='safe')continue;
    const {x,z}=l.points[0];
    const hit=protectedPoints.find(p=>(p.x-x)**2+(p.z-z)**2<=l.radius**2);
    if(hit)throw Error('第 '+(i+1)+' 层 · 安全区不能覆盖原剧情、战斗或巡逻点「'+hit.name+'」');
  }
}

export function readWorld(value,land){
  if(value?.version!==1||value.book!==1)throw Error('整册方案版本或册号不匹配');
  const {seed,custom,time,weather}=value;
  if(!Array.isArray(value.pages)||value.pages.length!==10)throw Error('第一册需要按顺序设置完整的十页');
  if(!Array.isArray(custom)||custom.length>10||custom.some(p=>!between(p,1,10))||new Set(custom).size!==custom.length)
    throw Error('定制页须为 1 至 10 的页码，不能重复');
  if(!['auto','day','dusk','night'].includes(time)||!['auto','clear','rain','storm'].includes(weather))
    throw Error('时段或天气无效');
  if(!Array.isArray(value.layers)||value.layers.length>maxLayers)throw Error('最多设置 '+maxLayers+' 个图层');
  if(value.layers.reduce((sum,l)=>sum+(Array.isArray(l?.points)?l.points.length:0),0)>maxLayerPoints)
    throw Error('图层合计最多 '+maxLayerPoints+' 个点');
  land=terrain(seed,land);
  const defaults=newWorld(seed,land).pages,pages=[];
  for(let i=0;i<10;i++){
    const page=i+1;
    try{
      // 仅切换页号供 readPlan 核对，不调用 chapter 改写编辑器正在使用的地图。
      const plan=readPlan(value.pages[i],{...land,page});
      if(plan.points.length<2)throw Error('至少需要起点和终点');
      const start=plan.points[0];
      if(i){
        if(start.kind!=='path')throw Error('交接起点必须是路点');
        const prior=pages[i-1].points;
        if(!same(prior[prior.length-1],start))throw Error('起点须与上一页的终点重合');
      }
      if(!custom.includes(page)){
        const original=defaults[i].points;
        // 正篇页仅允许起点坐标跟随前页，不能夹带会被正篇任务忽略的编辑。
        const expected=i?[{...original[0],x:start.x,z:start.z},...original.slice(1)]:original;
        if(JSON.stringify(plan.points)!==JSON.stringify(expected)){
          // 旧整册的未定制第一页只有西林十只赤伞。仅迁移完整匹配的旧正篇，定制页保持原样。
          const legacy=!i&&original.map((p,j)=>j===0||j===1?{...p,kind:'path',mobs:[]}:
            j===6?{...p,kind:'ambush',mobs:[{type:'cap',count:10}]}:p);
          if(!legacy||JSON.stringify(plan.points)!==JSON.stringify(legacy))throw Error('修改正篇路线前请先启用本页定制');
          plan.points=original;
        }
      }
      pages.push(plan);
    }catch(e){throw Error('第 '+page+' 页 · '+e.message);}
  }
  const layers=value.layers.map((layer,i)=>{
    try{return readLayer(layer,land);}
    catch(e){throw Error('第 '+(i+1)+' 层 · '+e.message);}
  });
  protectRoutes(layers,defaults,pages);
  return {version:1,book:1,seed,pages,custom:[...custom],time,weather,layers};
}
