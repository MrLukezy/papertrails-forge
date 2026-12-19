import {species,objective,wildRanks} from './lantern-enemies.js';

const {hypot,sin,cos,min,max,PI}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const flight=e=>species[e.skin].base==='moth';

// 以本次锁点为中心。直冲类把副印排在前后，远射类封两翼，近战类排成花冠。
// 每次只在同一拍落印一次，印间留出可穿过的缝隙。
function blossom(e,b){
  const p=b.g.player,elite=e.meadowElite;
  const points=[{x:p.x,z:p.z}];
  const crown=elite||e.wildRank>=7;
  const fan=['pot','lotus','crow'].includes(e.skin);
  const count=crown?4:['wheat','cap','silk'].includes(e.skin)?3:2;
  const start=Math.atan2(e.x-p.x,e.z-p.z)+(fan?PI/2:0);
  for(let i=0;i<count;i++){
    const angle=start+i*2*PI/count;
    const x=p.x+sin(angle)*2.64,z=p.z+cos(angle)*2.64;
    if(!b.land.safe(x,z)&&!b.land.water(x,z))points.push({x,z});
  }
  e.plan={move:'bloom',x:e.x,z:e.z,tx:p.x,tz:p.z,points,
    radius:crown?1.07:.96,wind:crown?1.12:.94,damage:wildRanks[e.wildRank-1].burst,
    answer:'离开花印，穿过空隙'};
  e.knock=0;e.motion.enter('wind');
  e.bloomAt=b.g.time+(elite?4.8:7.6);
  b.nextBloom=b.g.time+3.2;
}

// 特色招式收招后，趁冷却补一次普通攻击。敌人追不上时不等，照常施放下一招。
function basic(e,b){
  const p=b.g.player,ranged=['lotus','pot','silk'].includes(e.skin);
  if(dist(e,p)>(ranged?5.2:1.62))return false;
  const plan=e.plan={move:ranged?'pellet':'jab',x:e.x,z:e.z,tx:p.x,tz:p.z,
    radius:ranged?.64:.84,wind:ranged?.42:.36,answer:ranged?'横移躲开墨珠':'避开小红圈'};
  if(ranged){
    const d=dist(e,p)||1;
    const dx=(p.x-e.x)/d,dz=(p.z-e.z)/d;
    for(let i=1;i<=26;i++){
      const x=e.x+dx*i*.2,z=e.z+dz*i*.2;
      if(b.land.safe(x,z)||b.land.water(x,z))break;
      plan.tx=x;plan.tz=z;
    }
  }
  e.knock=0;e.motion.enter('wind');e.basicReady=false;
  return true;
}

// 把本次锁定的起点、方向、判定宽度和结束位置一起交给动作与地面预警。
function lock(e,b,target,dt,back=false){
  const k=e.skin,s=species[k],p=b.g.player;
  const a=e.plan={x:e.x,z:e.z,tx:target.x,tz:target.z,back,damage:wildRanks[e.wildRank-1]?.skill??1,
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
  if(a.move==='bloom'){
    let hit=false;
    for(const o of a.points){
      g.fx.wave(o.x,o.z,a.radius,e.meadowElite?0xffba31:0xf54265);
      b.stage.ink.hit(o.x,o.z);
      g.sparks?.burst(o.x,o.z,0xffcc52,e.meadowElite?6:3);
      if(dist(o,g.player)<=a.radius)hit=true;
    }
    if(hit)g.hurtPlayer(a.damage,'墨花落印');
    g.sfx('ring');recover(e,'spit');
  }else if(a.move==='jab'){
    g.fx.wave(a.tx,a.tz,a.radius,0xff7331);
    if(hypot(g.player.x-a.tx,g.player.z-a.tz)<=a.radius)g.hurtPlayer(1,s.name+'轻击');
    g.sfx('swing');recover(e,'spit');
  }else if(a.move==='pellet'||e.skin==='lotus'){
    const d=hypot(a.tx-a.x,a.tz-a.z);
    if(d>.1){
      const speed=a.move?4.8:s.bulletSpeed;
      const ink=g.bullets.fireInk(a.x,.74,a.z,(a.tx-a.x)/d,(a.tz-a.z)/d,speed,a.damage??1);
      if(ink)ink.life=d/speed;
    }
    g.sfx('spit');recover(e,'spit');
  }else if(e.skin==='pot'){
    b.pool(a.tx,a.tz,s.radius,s.travel,'lob',{fromX:a.x,fromZ:a.z,linger:s.linger,damage:a.damage});
    g.sfx('spit');recover(e,'spit');
  }else if(e.skin==='silk'){
    b.pool(a.x,a.z,s.radius,s.travel,'moon',{band:s.band,objective:a.objective,loss:s.structure,damage:a.damage});
    g.sfx('ring');recover(e,'spit');
  }else{
    e.motion.enter('dash');g.sfx('swing');
  }
  e.quickRecovery=!!a.move;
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
      b.pool(a.x+(a.tx-a.x)*v,a.z+(a.tz-a.z)*v,s.radius,s.linger,'ink',{damage:a.damage});
    }
  }
  if(k==='reed'||k==='beetle'||k==='crow'){
    if(!a.hit&&crosses(x,z,e,p,s.radius)){
      a.hit=true;
      if(k==='reed'&&a.objective){
        stagger(e,s.intercept);b.g.fx.wave(p.x,p.z,1.12,0x6bffec);b.g.sfx('ward');return;
      }
      b.g.hurtPlayer(a.damage,s.name);
    }
    if(a.objective&&crosses(x,z,e,a.objective,s.radius)){
      hitObjective(b,a.objective,s.structure);a.objective=null;
    }
  }
  if(t<1)return;
  if(k==='cap'){
    b.g.fx.wave(a.tx,a.tz,a.radius,0xff9241);
    if(hypot(p.x-a.tx,p.z-a.tz)<=a.radius)b.g.hurtPlayer(a.damage,s.name);
  }else if(k==='wheat'){
    b.pool(a.tx,a.tz,a.radius,s.fuse,'burst',{damage:a.damage});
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
  if(e.inView&&b.t>=(b.nextWind||0)){
    // 让月轮先越过最远判定半径，避免同时用墨珠封死同一只怪的反制窗口。
    const pause=k==='silk'?s.travel-s.recover+.15:.15;
    if(e.basicReady&&e.cool>0&&e.cool<=s.cooldown-pause&&basic(e,b)){
      b.nextWind=b.t+.19;return;
    }
    if(e.cool<=0&&e.wildRank>=5&&b.g.time>=(e.bloomAt||0)&&b.g.time>=(b.nextBloom||0)&&
      dist(e,p)<=5.35&&(target===p||e.meadowElite||e.hasCast)){
      blossom(e,b);b.nextWind=b.t+.33;return;
    }
    if(d<=s.reach&&e.cool<=0){
      // 敌方减速只影响自身动作，预测玩家速度用真实帧长。
      e.hasCast=true;e.basicReady=false;
      lock(e,b,target,frameDt);b.nextWind=b.t+.19;return;
    }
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
    if(k==='lotus'&&!e.plan.move&&dist(e,p)<s.interrupt){
      stagger(e,s.stagger);g.fx.wave(e.x,e.z,s.interrupt,0x83ffde);g.sfx('break');
    }else if(m.age>=e.plan.wind)release(e,b,s);
  }else if(m.name==='dash')travel(e,b,s);
  else if(m.name==='recover'||m.name==='spit'){
    e.y=max(0,e.y-step*3);
    if(m.age>=(e.quickRecovery?.26:s.recover)){
      m.enter('chase');
      e.basicReady=!!e.wildRank&&!e.quickRecovery;
      if(!e.quickRecovery)e.cool=s.cooldown;
      else e.cool=max(e.cool,.25);
      e.quickRecovery=false;
    }
  }else seek(e,b,s,step,dt);
  e.wind=+(m.name==='wind');e.swoop=m.name==='dash'?.2:0;e.state=m.name;
  b.clamp(e);
  e.group.position.set(e.x,e.y,e.z);
  e.group.scale.setScalar((e.meadowElite?1.68:e.elite?1.35:1)*min(1,e.age*4));
  if(e.hp<e.maxHp&&!e.hidden&&!e.meadowElite)g.bars.push(e.x,e.y+1.29,e.z,.81,e.hp/e.maxHp,g.camera.quaternion);
}
