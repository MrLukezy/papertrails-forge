import {chapters,clues} from './lantern-story.js';
import {ambushes} from './lantern-tide.js';
import {formations,woodlandGroups} from './lantern-battle.js';
import {paintMap} from './lantern-route.js';
import {gauge} from './lantern-ui.js';

// 只为路标补充显示名和玩法。坐标取自当前种子生成的整册灯路，不切换正在游玩的页。
const routes=[
  ['灯市散场，沿山道冲破伏兵，在山门迎战夜市长影。'],
  ['听灯灵介绍祝福，在东林、红灯穗旁和西林空地迎战赤伞。灯村可随时休整。'],
  ['从西林空地出发，依次点亮三盏路灯。','林间空地','第一盏灯','第二盏灯','第三盏灯'],
  ['在老灯匠的院中寻找阿远的回信。','西林灯下','旧院门前','工具箱','灯芯与信'],
  ['在渡口保护岸边的阿远，解围后独自前往滩地。','灯匠旧院','渡口南岸','接船处','滩地路灯'],
  ['循麦浪寻找藏墨，沿草甸清出一条灯路。','滩地路灯','麦田边','麦田伏影','草甸脚印'],
  ['沿芦苇湾搜寻断芯，取回灯匠的纸条。','草甸脚印','割苇刀','芦花断芯','芦湾纸条'],
  ['在学堂遇见小满，替她把兔子灯挂到巷口。','芦苇湾','学堂纸灯','接小满','小满家灯'],
  ['出学堂去堤岸，守住灯座，修好路灯。','学堂外','堤岸灯架','松动灯座','堤外守灯'],
  ['沿钉印找到风车，在墨怪中寻回长钉。','堤外路灯','风车旧印','蓝灯线','长钉匣'],
  ['守护最后的街灯，击破墨壳，带小狐回村。','风车下','北岸灯路','灯下黑影','街灯兽']
];
const battles={
  2:['first','second','third'],4:[null,'escort'],
  6:[null,'reeds'],8:[null,null,'levee'],9:[null,'windmill']
};
function point({x,z},name,kind,detail,leg=0,extra={}){
  return {x,z,name,kind,detail,leg,...extra};
}
function mission(o,page,leg,name){
  const formation=battles[page]?.[leg],detail=clues[page][leg];
  if(formation)return point(o,name,'battle',detail,leg,{count:formations[formation].flat().length,formation});
  if(page===5&&leg===1)return point(o,name,'battle',detail,leg,{count:3});
  if(page===5&&leg===2)return point(o,name,'battle',detail,leg,{count:4,meadow:2});
  if(page===10&&leg===2)return point(o,name,'boss','守住街灯，击破墨壳',leg,{count:1});
  return point(o,name,'story',detail,leg);
}
export function sceneFor(land,page){
  const [description,start,...names]=routes[page];
  const scene={id:String(page),page,name:chapters[page][0],description,points:[]};
  const list=scene.points;
  if(!page){
    const {home,pass}=land;
    list.push(point(home,'灯市外','start','阿绫送灯 · 五只哨怪',0,{count:5}));
    for(const [i,[depth,count]] of ambushes.entries()){
      const z=home.z-depth*(home.z-pass.gate);
      list.push(point({x:pass.center(z),z},'伏击 '+(i+1),'battle',`山路 ${Math.round(depth*100)}% · ${count} 只伏兵`,i,{count}));
    }
    list.push(point({x:pass.center(pass.gate),z:pass.gate},'山门长影','boss','山门出场与长影决战',ambushes.length,{count:1}));
  }else if(page===1){
    const [home,tassel,master,clearing]=land.roads,[east,west]=land.town.gates;
    const woods=(p,leg,name,detail=clues[1][leg])=>{
      const count=woodlandGroups(leg).flat().length;
      return point(p,name,leg?'battle':'start',detail,leg,{count,formation:'lesson'});
    };
    list.push(woods(home,0,'东林起点','听灯灵介绍草甸祝福'),
      woods(tassel,1,'红灯穗'),
      point(east,'东门','gate','从东林回到灯村',2,{branch:true}),
      point(land.cottage,'阿笺家灯','rest','探望阿笺，看看家灯',2,{branch:true}),
      point(master,'灯铺师父','gate','师父留守灯铺，可在此休整',2,{branch:true}),
      point(west,'西门','gate','独自去西林',2,{branch:true}),
      woods(clearing,2,'林间空地'));
  }else{
    const base=(page-1)*3;
    list.push(point(land.roads[base],start,'start','从本页开场开始'));
    for(const [leg,name] of names.entries()){
      if(page===5&&leg===2){
        const path=land.paths[base+2];
        list.push(point(path[Math.floor(path.length/2)],'伏倒麦穗','battle','草甸中段的藏墨',2,{count:4,meadow:1}));
      }
      list.push(mission(land.roads[base+leg+1],page,leg,name));
    }
    if(page===10)list.push(point(land.cottage,'小狐归家','fox','带小狐回家见阿笺',2));
  }
  return scene;
}

// 用正式对白的收尾逻辑恢复镜头、输入与人物。跳点时不保留从原出生地飞来的镜头。
export function skipOpening(book){
  const q=book.talk;
  if(q){
    if(q.scene)q.index=q.scene.length-1;
    q.last=true;
    book.nextLine();
  }
  book.launch=null;
}

function reach(book,{x,z}){
  const {g}=book,p=g.player;
  // 传送不触发从上一位置穿过村墙的碰撞判定。
  Object.assign(p,{x,z,prevX:x,prevZ:z,chill:0,moving:false,rot:Math.PI});
  book.clamp(p);
  g.playerGroup.position.set(p.x,0,p.z);
  g.playerGroup.rotation.set(0,p.rot,0);
  if(book.page){
    book.checkBoundary(0);
  }
  book.camera();
  gauge('hero-life',book.page?'阿拾':'阿绫',p.hp,g.rogue.stats.maxHp);
}

function mountain(book,point){
  const {tide}=book;
  // 清掉开场哨怪，把已经走过的路段记为清空。当前段仍由 InkTide 正常依次放怪。
  const prior=ambushes.slice(0,point.leg).reduce((total,[,count])=>total+count,tide.sent);
  tide.section=point.leg;
  tide.sent=tide.unlocked=prior;
  book.t=1.1;
  // 路程反算有浮点误差，向山顶多走一厘米，保证越过伏击线。
  reach(book,{x:point.x,z:point.z-.01});
  book.head.querySelector('p').textContent=tide.tick(book,0);
  if(!book.leader)book.guide(tide.guide);
}

// 在交付点前留几步路，避免选中终点后静止不动也会翻到下一页。
function approach(book,point){
  const {land}=book;
  const path=point.kind==='fox'?land.plan(land.end,point):land.route[2];
  const prev=path[path.length-2];
  if(!prev)return point;
  const dx=prev.x-point.x,dz=prev.z-point.z,k=3.25/Math.hypot(dx,dz);
  return {x:point.x+dx*k,z:point.z+dz*k};
}

function journey(book,point){
  const {g,stage,land,type}=book,p=g.player,fox=point.kind==='fox';
  book.leg=point.leg;
  for(let i=0;i<point.leg;i++)book.items[i].visible=false;
  book.destination=fox?land.cottage:book.sites[point.leg];
  const delivery=point.leg===2&&(type==='search'||type==='escort');
  reach(book,delivery||fox?approach(book,point):point);
  // 某些种子的北岸灯路落在村东巡游圈里。直达时先让出任务点，走远后照常刷新。
  for(const camp of land.camps)if(Math.hypot(camp.x-p.x,camp.z-p.z)<7.5)camp.readyAt=g.time+1;
  if(fox){
    book.reunion=true;
    stage.fox.visible=true;
    stage.fox.position.set(p.x+2.28,0,p.z+.62);
    book.head.querySelector('b').textContent='10 / 10　小狐同行';
  }else if(delivery){
    // 取物与渡口的遭遇在第二站启动，选择第三站即已通过该段战斗。
    book.active=true;book.combatTime=0;
  }else if(point.meadow){
    // 沿用本页创建的三个伏击位置，撤销首段预警，从选定的那段继续。
    book.activate();
    book.warning=null;book.count=point.meadow;
    book.destination=book.meadow[book.count];
  }else if(point.leg===2&&(type==='guard'||type==='boss')){
    book.activate();
  }
  book.guide(book.destination);
  paintMap(book);
}

function updateLocation(book){
  const {x,z}=book.g.player;
  const detail=book.page?book.stage.atmosphere.name||'初灯草甸':'山道　X '+Math.round(x)+'　Z '+Math.round(z);
  const label='自由探索 · '+detail;
  const hint=book.head.querySelector('p');
  if(hint.textContent!==label)hint.textContent=label;
  if(book.page)paintMap(book);
  book.mapT=.14;
}

function freeRoam(book,point){
  const {land,stage}=book;
  book.tide=book.destination=null;
  book.forming=false;
  book.guide(null);
  if(book.page){
    for(const item of book.items)item.visible=false;
    if(book.person)book.person.visible=false;
    stage.spirit.visible=false;
    for(const o of stage.bonus)o.visible=false;
    for(const v of book.visits)v.light.visible=false;
  }else{
    // 山门两侧各自有剧情封锁，游览时保留边界与弯道，允许双向通过山门。
    const constrain=land.constrain;
    land.constrain=(o,player)=>constrain(o,player,o.z<land.pass.gate);
  }
  reach(book,point);
  updateLocation(book);
}

// 调用者先用同一种子 enter(page)，确保关卡对象、镜头和角色都是新建的。
export function enterPoint(book,scene,index,mode){
  const point=scene.points[index];
  if(!point||book.page!==scene.page)throw Error('地图与选择的地点不符');
  if(mode==='story'&&index===0)return;
  skipOpening(book);
  if(!book.page){
    book.g.enemies.length=0;
    book.stage.ink.sync([],book.g.time);
  }
  if(mode==='roam')freeRoam(book,point);
  else if(!book.page)mountain(book,point);
  else journey(book,point);
}

export function roamTick(book,dt){
  const {g,land}=book,r=g.rogue,p=g.player;
  book.t+=dt;
  for(const key of ['swift','fury'])r.buffs[key]=Math.max(0,r.buffs[key]-dt);
  r.wardT=Math.max(0,r.wardT-dt);
  if(book.page)p.chill=land.depth(p.x,p.z)>.12?.09:0;
  if((book.mapT-=dt)<=0)updateLocation(book);
}
