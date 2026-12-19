import {rng} from './util.js';

const step=4,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const at=(x,z)=>({x,z}),clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const walks=[[1,0],[0,-1],[-1,0],[0,1],[1,1],[1,-1],[-1,1],[-1,-1]];

// 长距离导航用小顶堆。相同代价按发现顺序取出，留住对称地形的固定走向。
const before=(a,b)=>a.score<b.score||a.score===b.score&&a.order<b.order;
function push(queue,item){
  let i=queue.length;
  while(i){
    const parent=(i-1)>>1;
    if(!before(item,queue[parent]))break;
    queue[i]=queue[parent];i=parent;
  }
  queue[i]=item;
}
function pop(queue){
  const item=queue[0],end=queue.pop();
  if(queue.length){
    let i=0;
    while(i*2+1<queue.length){
      let k=i*2+1;
      if(k+1<queue.length&&before(queue[k+1],queue[k]))k++;
      if(!before(queue[k],end))break;
      queue[i]=queue[k];i=k;
    }
    queue[i]=end;
  }
  return item;
}

// 先安放叙事地点，再按地势和渡口做 A* 寻路。主路、支路、路标及小地图共享结果。
export function makeLand(seed,page){
  // 整册只有一个种子和一套坐标。相邻两段共用同一个交接地点。
  const id=seed>>>0,r=rng(id);
  const pick=n=>(Math.floor(r()*(2*n+1))-n)*4;
  const river=page?0:null,halfX=page?152:48,halfZ=page?136:52;
  // 外环的随机数独立。加桥、支路、营地都不会改变旧桥、河形或东林附近的地貌权重。
  const outer=rng(id^0x3eaf32c0);
  const shift=()=>4*(Math.floor(outer()*3)-1);
  const crossings=page?[-56+pick(1),-28+pick(1),4+pick(2),36+pick(1),60+pick(1)]:[];
  if(page)crossings.push(-136+shift(),-96+shift(),100+shift(),136+shift());
  // 保留村内灯铺、两道门和旧路点的编号。东林至西林另铺一条野外小路。
  const cottage=at(4,48);
  // 三灯沿西林向西排开，第三盏从旧院西侧进门。风车后从东堤直抵灯村外，
  // 避开东林开场的小径，正常推进不会再穿过已刷新的旧战场。
  const points=[[24,16],[12,24],[-4,44],[-16,20],
    [-36,40],[-52,44],[-72,28],[-60,20],[-52,16],[-44,12],
    [-28,12],[-32,-12],[-80,-32],[-108,-64],[-80,-96],[-40,-92],
    [8,-84],[32,-68],[36,-48],[44,-40],[52,-36],[60,-32],
    [84,-28],[100,-12],[100,16],[100,44],[88,64],[76,76],
    [56,76],[40,64],[28,44]].map(([x,z],i)=>{
      const random=[4,5,10,11,12,13,14,15,16,17,22,23,24,25,26,27,28,29].includes(i);
      return at(x+(random?pick(1):0),z+(random?pick(1):0));
    });
  const roads=page?points:[at(0,44),at(0,12),at(0,0),at(0,-36)];
  // 围墙在导航节点之间穿过。两道门及门宽共用于寻路、碰撞、地面和地图。
  const town={name:'灯村',x:-6,z:46,rx:16,rz:12,left:-22,right:10,north:34,south:58,
    gates:[at(4,34),at(-16,34)],gap:1.86};
  const inTown=(x,z,pad=0)=>!!page&&x>=town.left-pad&&x<town.right+pad&&z>=town.north-pad&&z<town.south+pad;
  const gateAt=x=>town.gates.find(o=>Math.abs(o.x-x)<town.gap);
  const hamlets=page?[town,
    {name:'旧院',x:-52,z:16,rx:10.5,rz:9},
    {name:'学堂',x:51,z:-37,rx:11.5,rz:13}
  ]:[];
  const village=(x,z,pad=0)=>hamlets.find(h=>h===town?inTown(x,z,pad):
    ((x-h.x)/(h.rx+pad))**2+((z-h.z)/(h.rz+pad))**2<=1);
  const safe=(x,z)=>!!village(x,z);
  function pushOut(o,pad){
    const edges=[o.z-town.north,town.south-o.z,o.x-town.left,town.right-o.x];
    const nearest=Math.min(...edges);
    if(nearest===edges[0])o.z=town.north-pad;
    else if(nearest===edges[1])o.z=town.south+pad;
    else if(nearest===edges[2])o.x=town.left-pad;
    else o.x=town.right+pad;
  }
  function wall(o){
    if(!inTown(o.x,o.z,.4)&&!inTown(o.prevX,o.prevZ))return;
    const inside=inTown(o.x,o.z),was=o.prevX===undefined?inside:inTown(o.prevX,o.prevZ);
    if(inside!==was){
      const t=(town.north-o.prevZ)/(o.z-o.prevZ);
      if(t>=0&&t<=1&&gateAt(o.prevX+(o.x-o.prevX)*t))return;
    }
    if(was){
      o.x=clamp(o.x,town.left+.4,town.right-.4);
      o.z=clamp(o.z,town.north+(gateAt(o.x)?0:.4),town.south-.4);
    }else if(inside||!gateAt(o.x)||o.z>town.north)pushOut(o,.4);
  }
  function keepOutside(o){
    const pad=(o.r||.48)+.46,h=village(o.x,o.z,pad);
    if(!h)return;
    if(h===town)return pushOut(o,pad+.05);
    const a=Math.atan2((o.z-h.z)/(h.rz+pad),(o.x-h.x)/(h.rx+pad));
    o.x=h.x+Math.cos(a)*(h.rx+pad+.05);
    o.z=h.z+Math.sin(a)*(h.rz+pad+.05);
  }
  const forks=page?[[-28,56],[-64,36],[-36,24],[-16,-12],[-64,-40],[-12,-28],[20,-28],[48,-12],[60,12],[56,52],[20,56],[0,12]].map(([x,z])=>at(x,z)):[];
  // 前十二处的顺序是书签中的拾取编号。外环分南北两岸，各有一条沿边小径及回到主路的横道。
  const edges=[];
  if(page)for(const side of [-1,1]){
    const fringe=[[-136,20],[-136,56],[-136,92],[-136,120],[-96,120],[-56,120],[-20,120],
      [20,120],[56,120],[96,120],[136,120],[136,92],[136,56],[136,20]]
      .map(([x,z])=>at(x+shift(),side*(z+shift())));
    edges.push(fringe);
    forks.push(...fringe);
    // 北岸灯放在芦湾支汊，避开割苇刀的调查点。两处各自最多浮动四步。
    const reedFork=side<0?[-16,68]:[0,88];
    for(const [x,z] of [[-96,16],[-104,96],[-64,68],reedFork,[64,52],[112,76]])
      forks.push(at(x+shift(),side*(z+shift())));
  }
  const nodes=new Map(),paths=[],blocked=[];
  const key=(x,z)=>x+512*z;
  // 桥台附近走直线，桥间河道随地势弯曲。绘制、导航和碰撞用同一条岸线。
  const riverAt=x=>{
    let edge=Infinity;
    for(const v of crossings)edge=Math.min(edge,Math.abs(x-v));
    const bend=clamp((edge-2.5)/6,0,1);
    return river+bend*(1.17*Math.sin(x*.19+phase)+.44*Math.cos(x*.31-phase));
  };
  const onBridge=x=>crossings.some(v=>Math.abs(v-x)<2.02);
  const water=(x,z)=>river!==null&&Math.abs(z-riverAt(x))<1.96&&!onBridge(x);
  const near=(x,z)=>nodes.get(key(Math.round(x/step)*step,Math.round(z/step)*step));
  const phase=r()*6;
  function addNode(x,z,random){
    if(water(x,z))return;
    const height=Math.sin(x*.13+phase)*Math.sin(z*.24-phase)+.5*Math.cos((z+x)*.32);
    nodes.set(key(x,z),{x,z,weight:1+random()*.96+Math.max(0,height)*1.6,height});
  }
  for(let x=-halfX;x<=halfX;x+=step)for(let z=-halfZ;z<=halfZ;z+=step)
    addNode(x,z,Math.abs(x)>76||Math.abs(z)>68?outer:r);
  for(const node of nodes.values()){
    const {x,z}=node;
    node.next=[];
    for(const [u,v] of walks){
      const a=near(x+u*step,z+v*step);
      if(!a||u&&v&&(!near(x,z+v*step)||!near(x+u*step,z)))continue;
      if(inTown(x,z)!==inTown(a.x,a.z)){
        if(u||Math.min(z,a.z)!==town.north-step/2||!gateAt(x))continue;
      }else if(u&&v&&(inTown(x,z)!==inTown(x,a.z)||inTown(x,z)!==inTown(a.x,z)))continue;
      node.next.push(a);
    }
  }
  function plan(start,finish){
    const first=near(start.x,start.z),last=near(finish.x,finish.z);
    if(!first||!last)return [];
    // 村内两点之间优先走村路，避免崎岖地形把放学路线绕到村外。
    const shelter=village(first.x,first.z);
    const local=shelter&&shelter===village(last.x,last.z);
    const outdoors=!inTown(first.x,first.z)&&!inTown(last.x,last.z);
    const forest=!shelter&&!safe(last.x,last.z)&&first.z>=16&&last.z>=16&&Math.max(first.z,last.z)<=40;
    let order=0;
    const queue=[{node:first,cost:0,score:0,order}],cost=new Map([[first,0]]),from=new Map();
    while(queue.length){
      const {node:a,cost:current}=pop(queue);
      if(current!==cost.get(a))continue;
      if(a===last){
        const route=[];
        for(let n=a;n;n=from.get(n))route.unshift(n);
        return route;
      }
      for(const n of a.next){
        if(n.house&&n!==last||outdoors&&inTown(n.x,n.z))continue;
        const detour=local&&village(n.x,n.z)!==shelter?50:forest&&safe(n.x,n.z)?30:0;
        const next=current+dist(a,n)*(n.road?1:n.weight)+detour;
        if(next>=(cost.get(n)??Infinity))continue;
        cost.set(n,next);from.set(n,a);
        push(queue,{node:n,cost:next,score:next+dist(n,last),order:++order});
      }
    }
    return [];
  }
  const connect=(a,b)=>{
    const path=plan(a,b);
    if(!path.length)throw Error('灯路中断 '+id);
    paths.push(path);
    for(const point of path)point.road=true;
  };
  // 村内固定街巷先铺出，门外的小径再按地貌接入。同一扇门进出都不读图。
  if(page)for(const n of nodes.values()){
    if(inTown(n.x,n.z)&&(n.z===44||n.z===52||gateAt(n.x)||n.x===-4))n.road=true;
    if(n.x===town.gates[1].x&&n.z>=roads[3].z&&n.z<town.north)n.road=true;
  }
  // 东林河岸的小纸屋只作布景。先占地，后铺路，保证寻路和实际碰撞一致。
  const hut=page&&near(24,8);
  if(hut&&!hut.road&&!hut.house){hut.house=true;blocked.push(hut);}
  for(let j=1;j<roads.length;j++)connect(roads[j-1],roads[j]);
  const closest=(o,n=1)=>roads.filter(a=>a.z*o.z>=0).sort((a,b)=>dist(o,a)-dist(o,b)).slice(0,n);
  if(page){
    connect(roads[roads.length-1],roads[2]);
    connect(roads[1],cottage);connect(roads[2],cottage);
    connect(cottage,at(16,36));
  }
  for(const site of forks.slice(0,12))for(const stop of closest(site,2))connect(stop,site);
  for(const path of edges){
    for(let i=1;i<path.length;i++)connect(path[i-1],path[i]);
    for(const site of path.filter((_,i)=>i%3===0)){
      const inner=forks.filter(o=>!path.includes(o)&&o.z*site.z>0);
      connect(site,inner.sort((a,b)=>dist(site,a)-dist(site,b))[0]);
    }
  }
  for(const site of forks.slice(12))if(!edges.some(path=>path.includes(site)))connect(site,closest(site)[0]);
  for(const x of crossings)for(const side of [1,-1]){
    const bank=at(x,side*4);
    const stops=Math.abs(x)>76?[...roads,...forks].filter(o=>o.z*side>0):roads;
    connect(at(x,0),bank);
    connect(bank,stops.filter(o=>o.z*side>0).sort((a,b)=>dist(bank,a)-dist(bank,b))[0]);
  }
  // 在既有路网末尾加路，不能挤占其他页的路径编号。
  const woodland=paths.length;
  if(page)connect(roads[1],roads[3]);
  const trees=[],groves=new Map();
  // 生成完景物后把树干按八步分格。边界上的树同时落在相邻格，每次碰撞只查脚下一格。
  const cell=v=>Math.floor(v/8);
  function indexTrees(){
    groves.clear();
    for(const tree of trees){
      for(let x=cell(tree.x-.7);x<=cell(tree.x+.7);x++)
        for(let z=cell(tree.z-.7);z<=cell(tree.z+.7);z++){
          const id=key(x,z);
          if(!groves.has(id))groves.set(id,[]);
          groves.get(id).push(tree);
        }
    }
  }
  const reserve=[...roads,...forks];
  if(page)reserve.push(cottage);
  // 街屋避开穿村的巷道和门楼。师父身后的灯铺单独布置。
  if(page)for(const [x,z] of [[-20,40],[-12,36],[-8,36],[0,36],[8,40],[8,48],[-12,48],[-8,56],[0,56],[8,56],[-20,56]]){
    const n=near(x,z);
    if(!n.road){n.house=true;blocked.push(n);}
  }
  for(const node of nodes.values()){
    if(node.house||node.road||inTown(node.x,node.z)||Math.abs(node.z-river)<5&&page)continue;
    const place=safe(node.x,node.z)&&r()<.66;
    if(place&&!blocked.some(b=>dist(b,node)<5)&&!reserve.some(n=>dist(n,node)<5.6)){
      node.house=true;blocked.push(node);
    }
  }
  // 房屋只落在非通行格，保留通往所有地标的路。渡河时沿岸滑行到桥面。
  function resolve(p){
    p.x=clamp(p.x,-halfX,halfX);p.z=clamp(p.z,-halfZ,halfZ);
    if(water(p.x,p.z)){
      if(onBridge(p.prevX)&&Math.abs(p.prevZ-river)<1.96)p.x=p.prevX;
      else{
        const bank=riverAt(p.x);
        p.z=bank+(p.z<bank?-1.97:1.97);
      }
    }
    for(const o of (groves.size?groves.get(key(cell(p.x),cell(p.z))):trees)||[]){
      if(Math.abs(o.x-p.x)>.69||Math.abs(o.z-p.z)>.69)continue;
      const d=dist(o,p);
      if(d<.69){
        p.x=o.x+(d?(p.x-o.x)*.69/d:.69);p.z=o.z+(d?(p.z-o.z)*.69/d:0);
      }
    }
    for(const o of blocked){
      const d=dist(o,p);
      if(d<1.48){
        p.x=o.x+(d?(p.x-o.x)*1.48/d:1.48);
        p.z=o.z+(d?(p.z-o.z)*1.48/d:0);
      }
    }
    if(page)wall(p);
  }
  // 接敌后不再走网格。直线会穿过小纸屋时，沿靠近目标的一侧绕开屋脚。
  function aroundHut(p,dest){
    if(!hut?.house||Math.abs(p.x-hut.x)>10||Math.abs(p.z-hut.z)>10)return;
    const x=hut.x-p.x,z=hut.z-p.z,dx=dest.x-p.x,dz=dest.z-p.z;
    const k=(x*dx+z*dz)/(dx*dx+dz*dz||1);
    if(k<=0||k>=1||Math.hypot(x-k*dx,z-k*dz)>=1.48)return;
    const side=(x*dz-z*dx<0?-2.3:2.3)/(Math.hypot(x,z)||1);
    return at(hut.x-z*side,hut.z+x*side);
  }
  function towards(p,dest){
    if(page&&dist(p,dest)<7){
      const turn=aroundHut(p,dest);
      if(turn)return turn;
    }
    if(!page||dist(p,dest)<3.7&&inTown(p.x,p.z)===inTown(dest.x,dest.z)&&!water((p.x+dest.x)/2,(p.z+dest.z)/2))return dest;
    const here=near(p.x,p.z);
    if(!here){
      const x=crossings.reduce((a,b)=>Math.abs(a-p.x)<Math.abs(b-p.x)?a:b);
      return at(x,river+Math.sign(p.z-river)*step);
    }
    if(here.aim!==dest||here.tx!==dest.x||here.tz!==dest.z){
      here.aim=dest;here.tx=dest.x;here.tz=dest.z;
      here.route=plan(p,dest);
    }
    const next=here.route[1];
    if(!next)return dest;
    if(inTown(here.x,here.z)!==inTown(next.x,next.z)&&Math.abs(p.x-next.x)>town.gap-.15)return here;
    if(here.z===river)return at(here.x,next.z);
    if(next.z===river&&Math.abs(p.x-next.x)>1.45)return here;
    return next;
  }
  // 两条出村支路不依赖主线进度，随时能去打怪，离开一段时间后再刷新。
  const camps=page?[
    {x:16,z:36,id:91,pool:['cap','cap','cap']},
    {x:-28,z:56,id:92,pool:['cap','reed','cap']}
  ]:[];
  // 标出主线缓冲带。外圈营地可沿支路探索，不会在护送途中额外唤醒。
  const quiet=new Set();
  if(page)for(const path of [...paths.slice(0,30),paths[woodland]])for(const p of path)
    for(let x=-8;x<=8;x+=step)for(let z=-8;z<=8;z+=step)
      if(x*x+z*z<100)quiet.add(key(p.x+x,p.z+z));
  // 定居点和教学区留白，支路间的林地按地貌放置巡游怪。
  if(page)for(const node of nodes.values()){
    const {x,z}=node;
    const fringe=Math.abs(x)>70||Math.abs(z)>60;
    if(node.house||village(x,z,5)||Math.abs(z)<9||Math.abs(x)>halfX-12||Math.abs(z)>halfZ-12)continue;
    if(quiet.has(key(x,z))||(fringe?outer():r())>.15)continue;
    if(roads.some(o=>dist(o,node)<14)||camps.some(o=>dist(o,node)<18)||forks.some(o=>dist(o,node)<11))continue;
    const pool=z< -24?(x<8?['wheat','crow']:['snail','lotus']):x<0?['cap','reed']:['beetle','pot','silk'];
    camps.push({x,z,id:100+camps.length,pool});
    // 从外圈最近的支路铺到营地。沿河只向本岸搜索，不会画出横穿深水的小路。
    if(fringe&&!node.road){
      let link;
      for(let d=step;!link&&d<72;d+=step)
        for(let a=-d;a<=d;a+=step)for(const side of [-d,d]){
          const i=near(x+a,z+side),j=near(x+side,z+a);
          for(const n of [i,j])if(n?.road&&n.z*z>0&&(!link||dist(n,node)<dist(link,node)))link=n;
        }
      if(link)connect(link,node);
    }
  }
  const land={id,cottage,master:roads[2],town,inTown,camps,roads,forks,paths,woodland:paths[woodland],nodes:[...nodes.values()],near,blocked,trees,indexTrees,hamlets,village,safe,keepOutside,river,riverAt,crossings,water,halfX,halfZ,
    onBridge,depth(x,z){
      if(!page||onBridge(x))return 0;
      return clamp((3.2-Math.abs(z-riverAt(x)))/1.24,0,1);
    },
    chapter(n){
      const start=(n-1)*3;
      this.stops=n?roads.slice(start,start+4):roads;
      [this.home,this.gate,this.field,this.end]=this.stops;
      if(!n)this.home=roads[2];
      this.route=n===1?[paths[0],this.woodland]:n?paths.slice(start,start+3):paths;
      this.peaceful=[3,7].includes(n);
      this.page=n;return this;
    },resolve,towards,aroundHut,plan};
  return land.chapter(page);
}
