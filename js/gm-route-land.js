import {clamp,lerp,rng} from './util.js';

// 编辑、路线图和现场使用同一组世界坐标。种子定底图，点的坐标定小径，不读队伍、数量或点名。
const point=({x,z})=>({x,z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function terrain(land,x,z,pad=0){
  if(!Number.isFinite(x)||!Number.isFinite(z))return '坐标无效';
  if(land.pass){
    const {center,width}=land.pass;
    return z< -7.6||z>land.home.z+2.6||Math.abs(x-center(z))>width(z)-pad+1e-6?'请把点放在山道内':'';
  }
  if(Math.abs(x)>land.halfX||Math.abs(z)>land.halfZ)return '请把点放在地图内';
  if(Math.abs(z)<4&&Math.abs(z-land.riverAt(x))<1.96+pad
    &&!land.crossings.some(v=>Math.abs(v-x)<2.02-pad))return '深水不可通行，请选择河岸或桥面';
  const t=land.town;
  if(land.inTown(x,z,.4+pad)&&!land.inTown(x,z,-.4-pad)
    &&!(Math.abs(z-t.north)<=.4+pad&&t.gates.some(g=>Math.abs(g.x-x)<t.gap-pad)))return '村墙不能通行，请从村门进出';
  if(land.blocked.some(o=>(o.x-x)**2+(o.z-z)**2<(1.48+pad)**2))return '请把点移到屋外';
  return '';
}

export function pointProblem(land,p){
  const msg=terrain(land,p.x,p.z);
  if(msg)return msg;
  if(['ambush','boss','territory'].includes(p.kind)&&land.safe(p.x,p.z))return '安全区不允许战斗，请移到野外或设为路点';
  if(!land.pass&&!join(land,p))return '此处离墙角或岸边太近，请移到开阔处';
  return '';
}

export function snapPoint(land,p){
  if(land.pass){
    const z=clamp(p.z,-7.6,land.home.z+2.6),x=land.pass.center(z),r=land.pass.width(z)-.25;
    return {x:clamp(p.x,x-r,x+r),z};
  }
  const x=clamp(p.x,-land.halfX,land.halfX),z=clamp(p.z,-land.halfZ,land.halfZ);
  const usable=(x,z)=>!terrain(land,x,z,.16)&&join(land,{x,z});
  if(usable(x,z))return {x,z};
  // 屋内或河面上的点击只吸附到附近的可走地面，不改变点的用途。
  for(let radius=.4;radius<=4;radius+=.4)for(let i=0;i<16;i++){
    const u=x+radius*Math.cos(i*Math.PI/8),v=z+radius*Math.sin(i*Math.PI/8);
    if(usable(u,v))return {x:u,z:v};
  }
  return {x,z};
}

function clear(land,a,b){
  // 保持沿河浅水可走。跨越河心时需从同一座桥的桥面通过。
  if(!land.pass&&a.z*b.z<0){
    const crossing=lerp(a.x,b.x,a.z/(a.z-b.z));
    if(!land.onBridge(crossing))return false;
  }
  // 半个采样间距的余量，防止斜线擦过墙角、桥头或屋檐。
  const steps=Math.ceil(dist(a,b)/.22);
  for(let i=1;i<steps;i++){
    const x=lerp(a.x,b.x,i/steps),z=lerp(a.z,b.z,i/steps);
    if(terrain(land,x,z,.13))return false;
  }
  return true;
}

// 任意点击的点可能不在四步一格的导航网上。在当前岸、当前墙侧找直线可达的接入点。
function join(land,p){
  let best,limit=Infinity;
  const around=[];
  if(land.near){
    for(let x=-8;x<=8;x+=4)for(let z=-8;z<=8;z+=4){
      const n=land.near(p.x+x,p.z+z);
      if(n)around.push(n);
    }
  }
  for(const n of land.near?around:land.nodes){
    if(n.house)continue;
    const d=(n.x-p.x)**2+(n.z-p.z)**2;
    if(d>=limit||d>64||!clear(land,p,n))continue;
    best=n;limit=d;
  }
  return best;
}

function bend(land,a,b){
  const {center,width}=land.pass;
  const side=p=>(p.x-center(p.z))/width(p.z);
  const steps=Math.ceil(Math.abs(a.z-b.z));
  return Array.from({length:steps-1},(_,i)=>{
    const t=(i+1)/steps,z=lerp(a.z,b.z,t);
    return {x:center(z)+(width(z)-.35)*lerp(side(a),side(b),t),z};
  });
}

export function routeLeg(land,a,b){
  if(clear(land,a,b))return [point(a),point(b)];
  let path;
  if(land.pass)path=bend(land,a,b);
  else{
    const from=join(land,a),to=join(land,b);
    if(!from||!to)return [];
    path=land.plan(from,to);
    if(!path.length)return [];
  }
  // 只在必须转弯的桥、门、山坳和屋角留拐点。拐点不产生额外的遭遇。
  const chain=[a,...path,b],route=[point(a)];
  for(let i=0;i<chain.length-1;){
    let j=chain.length-1;
    while(j>i+1&&!clear(land,chain[i],chain[j]))j--;
    route.push(point(chain[j]));i=j;
  }
  return route;
}

// 画布与环境布置共用这条小径。独立随机流避免改变底图和远处原有的林带。
function roadArt(land,points,paths=[land.gmLegs.flat()]){
  const night=!!land.pass,origin=points[0];
  const segments=[];
  for(const path of paths)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=dist(a,b);
    if(d)segments.push({x:a.x,z:a.z,u:(b.x-a.x)/d,v:(b.z-a.z)/d,d});
  }
  // 与道路中心线的精确距离。即使只画一个出生点也要给它留出落脚处。
  function near(x,z,r=1.9){
    if((x-origin.x)**2+(z-origin.z)**2<r*r)return true;
    for(const a of segments){
      const dx=x-a.x,dz=z-a.z,t=clamp(dx*a.u+dz*a.v,0,a.d);
      if((dx-t*a.u)**2+(dz-t*a.v)**2<r*r)return true;
    }
    return false;
  }
  // 固定地标和灯柱仍留在原来的街区，只有脚下压路时才往旁边让几步。
  function verge(x,z,size=0){
    const radius=Math.max(1.9,size*.79),top=size*.4;
    if(!near(x,z-top,radius)&&!near(x,z))return {x,z};
    for(const d of [1.5,2.6,3.4,4.2,5.4])for(let i=0;i<8;i++){
      const u=x+d*Math.cos(i*Math.PI/4),v=z+d*Math.sin(i*Math.PI/4);
      if(near(u,v,2.13)||near(u,v-top,radius)||terrain(land,u,v,.44)||land.inTown(u,v)!==land.inTown(x,z))continue;
      if(!land.trees.some(o=>(o.x-u)**2+(o.z-v)**2<1.9))return {x:u,z:v};
    }
    return {x,z};
  }
  function draw(c){
    const r=rng(land.id+2877);
    c.save();c.beginPath();
    for(const path of paths)if(path.length){
      c.moveTo(path[0].x,path[0].z);
      for(const p of path)c.lineTo(p.x,p.z);
    }
    c.lineCap=c.lineJoin='round';
    const colors=night?['#1b192a77','#c8987066','#48384588','#b4856570']:['#916a3f82','#996337c2','#ffe4a7','#efb572'];
    for(const [i,w] of [3.18,2.82,2.58,2.24].entries()){
      c.strokeStyle=colors[i];c.lineWidth=w;c.stroke();
    }
    // 路缘压印石屑与灯纸，避免同色岔路交错时看不清自绘路径。
    for(const a of segments)for(let j=0;j<a.d;j+=.18+r()*.31){
      const off=(r()<.5?-1:1)*(r()<.28?r():1.16+r()*.53);
      const x=a.x+a.u*j-a.v*off,z=a.z+a.v*j+a.u*off,w=.05+.11*r();
      c.fillStyle=night?r()<.4?'#ffd279ce':'#ffebb85a':r()<.43?'#af542da1':'#fff6c2c7';
      c.beginPath();c.ellipse(x,z,w*1.46,w*.59,r()*Math.PI,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  function plant(gardens,contact){
    const r=rng(land.id+8787),used=new Set();
    for(const a of segments)for(let j=1.4;j<a.d;j+=2.7+r()*2.3){
      const off=(r()<.5?-1:1)*(2.02+.66*r());
      const x=a.x+a.u*j-a.v*off,z=a.z+a.v*j+a.u*off,key=Math.round(x/2)+256*Math.round(z/2);
      if(used.has(key)||near(x,z,1.8)||terrain(land,x,z,.5))continue;
      if(!night&&(land.inTown(x,z,.9)||Math.abs(z)<4||land.trees.some(o=>dist(o,{x,z})<1.21)))continue;
      used.add(key);
      const size=.6+.48*r();
      const flower=night?'wild':r()<.42?'rose':r()<.5?'wild':'cap';
      gardens.stand(flower,x,z,size,size*.67,.34*r()-.17,night?'#ffb965':'#fff');
      contact(x,z,size*1.33,size*.58);
    }
  }
  return {near,verge,draw,plant};
}

// 整册只生成一次路面和沿途植被。支线之间不画穿过地形的隐形连接线。
export function applyWorld(land,world,revision){
  const {chapter,village,keepOutside}=land;
  const path=points=>points.slice(1).map((p,i)=>routeLeg(land,points[i],p));
  const tracks=world.pages.map(({page,points})=>world.custom.includes(page)?path(points):null);
  const extra=world.layers.map(o=>path(o.points).flat());
  const links=world.pages.map(({points,page},i)=>{
    if(!i||tracks[i]||!tracks[i-1])return null;
    return routeLeg(land,points[0],land.roads[i*3+1]);
  });
  const roads=[...tracks.filter(Boolean).map(t=>t.flat()),...links.filter(Boolean),...extra.filter(a=>a.length)];
  if(roads.length)land.gmRoad=roadArt(land,roads[0],roads);
  const zones=world.layers.filter(l=>l.kind==='safe').map(({name,points:[p],radius})=>
    ({name,x:p.x,z:p.z,rx:radius,rz:radius}));
  land.world=world;land.worldRevision=revision;land.layerPaths=extra;
  if(zones.length){
    land.village=(x,z,pad=0)=>village(x,z,pad)||zones.find(o=>Math.hypot(x-o.x,z-o.z)<o.rx+pad);
    land.safe=(x,z)=>!!land.village(x,z);
    land.keepOutside=o=>{
      keepOutside(o);
      for(const z of zones){
        const r=z.rx+(o.r||.48)+.52;
        if(dist(o,z)>=r)continue;
        const a=Math.atan2(o.z-z.z,o.x-z.x);
        o.x=z.x+Math.cos(a)*r;o.z=z.z+Math.sin(a)*r;
      }
    };
    land.camps=land.camps.filter(o=>!land.safe(o.x,o.z));
  }
  land.chapter=function(n){
    chapter.call(this,n);
    this.gmLegs=tracks[n-1];
    if(this.gmLegs)this.route=this.gmLegs;
    this.home=point(world.pages[n-1].points[0]);
    this.link=links[n-1];
    this.stops[0]=this.home;
    if(this.link)this.route[0]=this.link;
    return this;
  };
  return land.chapter(land.page);
}

export function applyRoute(land,plan){
  land.gmLegs=plan.points.slice(1).map((p,i)=>routeLeg(land,plan.points[i],p));
  if(land.gmLegs.some(path=>!path.length))throw Error('路线不通，请移动拐点');
  land.route=land.gmLegs;
  land.gmRoad=roadArt(land,plan.points);
  if(land.pass){
    // 原山门会按序章剧情封闭一侧，自绘路线允许双向行走，保留山体和自动随弯转向。
    const constrain=land.constrain;
    land.constrain=(o,player)=>constrain(o,player,o.z<land.pass.gate);
  }
  return land;
}
