import {species,objective} from './lantern-enemies.js';

const {hypot,sin,cos,min,max,PI}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const flight=e=>species[e.skin].base==='moth';

// 把本次锁定的起点、方向、判定宽度和结束位置一起交给动作与地面预警。
function lock(e,b,target,dt,back=false){
  const k=e.skin,s=species[k],p=b.g.player;
  const a=e.plan={x:e.x,z:e.z,tx:target.x,tz:target.z,back,
    radius:s.radius,wind:back?s.returnWind:s.wind,objective:!back&&target!==p?target:null};
  if(k==='pot'&&p.moving&&dt>0){
    const vx=p.x-p.prevX,vz=p.z-p.prevZ;
    const lead=s.lead*min(1/dt,5.4/(hypot(vx,vz)||1));
    a.tx+=vx*lead;a.tz+=vz*lead;
  }
  if(k==='silk'){a.tx=e.x;a.tz=e.z;}
  const angle=e.rushAngle=Math.atan2(a.tx-e.x,a.tz-e.z);
  const length=hypot(a.tx-e.x,a.tz-e.z);
  if(k==='beetle'||k==='snail'||k==='lotus'||k==='crow'&&!back){
    const r=k==='crow'?length+s.overrun:s.reach;
    a.tx=e.x+r*sin(angle);a.tz=e.z+r*cos(angle);
  }
  // 冲锋不越村界和深水。以最终可达的点为准，防止落圈与实际撞击脱节。
  if(k!=='silk'){
    const n=Math.ceil(hypot(a.tx-e.x,a.tz-e.z)/.24);
    for(let i=1;i<=n;i++){
      const x=e.x+(a.tx-e.x)*i/n,z=e.z+(a.tz-e.z)*i/n;
      if(b.land.safe(x,z)||b.land.water(x,z)){
        a.tx=e.x+(a.tx-e.x)*(i-1)/n;a.tz=e.z+(a.tz-e.z)*(i-1)/n;break;
      }
    }
  }
  e.knock=0;e.motion.enter('wind');
}

function recover(e,state='recover'){
  e.plan=null;e.motion.enter(state);
}
function stagger(e,duration){
  e.plan=null;e.stun=duration;e.motion.enter('stun');
}

export function reveal(e,g){
  e.hidden=e.disguise.visible=false;
  e.motion.enter('emerge');e.cool=.52;
  g.fx.wave(e.x,e.z,1,0xd59aff);
}

// 任务目标仅在技能真实命中时扣耐久。护送对象已经走开、回村或有人挡住都算落空。
export function hitObjective(b,target,loss){
  if(!target||b.sheltered||b.land.safe(target.x,target.z))return;
  b.durability=max(0,b.durability-loss);
  b.g.fx.wave(target.x,target.z,.92,0xff7038);
}

function release(e,b,s){
  const {g}=b,a=e.plan;
  b.stage.ink.hit(e.x,e.z);
  if(e.skin==='lotus'){
    const d=hypot(a.tx-a.x,a.tz-a.z);
    if(d>.1){
      const ink=g.bullets.fireInk(a.x,.74,a.z,(a.tx-a.x)/d,(a.tz-a.z)/d,s.bulletSpeed);
      if(ink)ink.life=d/s.bulletSpeed;
    }
    g.sfx('spit');recover(e,'spit');
  }else if(e.skin==='pot'){
    b.pool(a.tx,a.tz,s.radius,s.travel,'lob',{fromX:a.x,fromZ:a.z,linger:s.linger});
    g.sfx('spit');recover(e,'spit');
  }else if(e.skin==='silk'){
    b.pool(a.x,a.z,s.radius,s.travel,'moon',{band:s.band,objective:a.objective,loss:s.structure});
    g.sfx('ring');recover(e,'spit');
  }else{
    e.motion.enter('dash');g.sfx('swing');
  }
}

// 扫过本帧线段，低帧率时也能截住扑灯蜓。一次冲锋只结算一次。
function crosses(x,z,e,p,r){
  const dx=e.x-x,dz=e.z-z;
  const u=max(0,min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)));
  return hypot(p.x-x-u*dx,p.z-z-u*dz)<=r;
}
function travel(e,b,s){
  const a=e.plan,p=b.g.player,k=e.skin;
  const t=min(1,e.motion.age/s.travel),x=e.x,z=e.z;
  const u=k==='snail'?t*t:k==='beetle'?t*(.4+.6*t):k==='crow'?t:t*(2-t);
  e.x=a.x+u*(a.tx-a.x);e.z=a.z+u*(a.tz-a.z);
  e.y=flight(e)?.78-.68*sin(t*PI):k==='cap'?1.32*sin(t*PI):k==='wheat'?.54*sin(t*PI):0;
  b.clamp(e);
  if(k==='snail'){
    // 按路程而非帧数分布，三个墨点和预告位置重合。
    a.spots??=0;
    while(a.spots<Math.floor(u*s.stains)){
      const v=++a.spots/s.stains;
      b.pool(a.x+(a.tx-a.x)*v,a.z+(a.tz-a.z)*v,s.radius,s.linger,'ink');
    }
  }
  if(k==='reed'||k==='beetle'||k==='crow'){
    if(!a.hit&&crosses(x,z,e,p,s.radius)){
      a.hit=true;
      if(k==='reed'&&a.objective){
        stagger(e,s.intercept);b.g.fx.wave(p.x,p.z,1.12,0x6bffec);b.g.sfx('ward');return;
      }
      b.g.hurtPlayer(1,s.name);
    }
    if(a.objective&&crosses(x,z,e,a.objective,s.radius)){
      hitObjective(b,a.objective,s.structure);a.objective=null;
    }
  }
  if(t<1)return;
  if(k==='cap'){
    b.g.fx.wave(a.tx,a.tz,a.radius,0xff9241);
    if(hypot(p.x-a.tx,p.z-a.tz)<=a.radius)b.g.hurtPlayer(1,s.name);
  }else if(k==='wheat'){
    b.pool(a.tx,a.tz,a.radius,s.fuse,'burst');
  }else if(k==='crow'&&!a.back){
    lock(e,b,a,0,true);return;
  }
  recover(e);
}

function seek(e,b,s,dt,frameDt){
  const p=b.g.player,k=e.skin,target=objective(b,e)||p;
  const turn=b.land.aroundHut?.(e,target);
  if(turn){
    const step=min(1,s.speed*dt/(dist(e,turn)||1));
    e.x+=(turn.x-e.x)*step;e.z+=(turn.z-e.z)*step;
    e.motion.enter('chase');return;
  }
  const dx=target.x-e.x,dz=target.z-e.z,d=hypot(dx,dz)||.01;
  const ux=dx/d,uz=dz/d,sign=e.id%2?1:-1;
  // 一般蓄力错开起拍，折返另有独立的回扑预告。屏外小怪必须先飞入视野。
  if(e.inView&&d<=s.reach&&e.cool<=0&&b.t>=(b.nextWind||0)){
    // 敌方减速只影响自身动作，预测玩家速度用真实帧长。
    lock(e,b,target,frameDt);b.nextWind=b.t+.19;return;
  }
  let forward=s.speed,side=0;
  if(k==='lotus'||k==='pot'){
    const far=k==='pot'?4.95:4.05,near=k==='pot'?3.6:2.88;
    if(e.inView&&d<far)forward=d<near?-s.speed:0;
    if(k==='pot'&&!forward)side=sign*.97;
  }else if(k==='crow')side=sign*2.36;
  else if(k==='reed')side=.91*sin(e.t*4);
  else if(k==='silk'){
    side=sign*1.86;
    if(d<3.7&&e.inView)forward=d<2.45?-s.speed:0;
  }else if(k==='snail')side=sign*.54;
  e.x+=(ux*forward-uz*side)*dt;e.z+=(uz*forward+ux*side)*dt;
  e.y=flight(e)?.67+.18*sin(e.t*5):k==='cap'?.35*Math.abs(sin(e.t*6)):0;
  e.motion.enter(forward<0?'retreat':forward?'chase':side?'strafe':'aim');
}

export function wildStep(e,dt,b){
  const g=b.g,k=e.skin,s=species[k],m=e.motion,p=g.player;
  e.t+=dt;e.age+=dt;
  for(const key of ['hitT','flashCd','stun','slowT','cool'])e[key]=max(0,e[key]-dt);
  if(e.knock>0){
    const old=e.knock;e.knock=max(0,old-dt);
    const f=(old*old-e.knock*e.knock)/.0256;
    e.x+=e.kx*f;e.z+=e.kz*f;
  }
  const step=e.slowT>0?dt*.55:dt;
  m.tick(step);
  if(e.stun>0||m.name==='stun'){
    e.plan=null;e.y=max(0,e.y-step*3);
    if(e.stun>0)m.enter('stun');
    else{m.enter('chase');e.cool=max(e.cool,.46);}
  }else if(e.hidden){
    m.enter('lurk');
    if(dist(e,p)<s.reveal||e.seal>g.time||e.age>=s.hide)reveal(e,g);
  }else if(m.name==='emerge'&&m.age<.28){
    e.y=.31*sin(m.age*PI/.28);
  }else if(m.name==='wind'){
    if(k==='lotus'&&dist(e,p)<s.interrupt){
      stagger(e,s.stagger);g.fx.wave(e.x,e.z,s.interrupt,0x83ffde);g.sfx('break');
    }else if(m.age>=e.plan.wind)release(e,b,s);
  }else if(m.name==='dash')travel(e,b,s);
  else if(m.name==='recover'||m.name==='spit'){
    e.y=max(0,e.y-step*3);
    if(m.age>=s.recover){m.enter('chase');e.cool=s.cooldown;}
  }else seek(e,b,s,step,dt);
  e.wind=+(m.name==='wind');e.swoop=m.name==='dash'?.2:0;e.state=m.name;
  b.clamp(e);
  e.group.position.set(e.x,e.y,e.z);
  e.group.scale.setScalar((e.elite?1.35:1)*min(1,e.age*4));
  if(e.hp<e.maxHp&&!e.hidden)g.bars.push(e.x,e.y+1.29,e.z,.81,e.hp/e.maxHp,g.camera.quaternion);
}
