// 受击、附伤与专精共用一条结算路径。只有纸钉直击能触发下一次连锁。
const GOLD=0xffc548, ICE=0x7eeaff, VOLT=0xd9adff, STAR=0xff8acb, EMBER=0xff7031;
const TAU=Math.PI*2;


// 普通攻击按目标独立计抗性。同轮散射只推一次，减速不会延长控制时间。
export function impact(g,e,dx,dz,st,power=1,extra=0){
  if(e.dead)return;
  if(e.kind==='boss'){
    if(e.state==='entry'||e.state==='roar'||e.broken||g.time<(e.resistUntil||0))return;
    if(power<=1.45 && g.time<(e.forceUntil||0))return;
    e.forceUntil=g.time+.18;
    e.posture=Math.min(100,(e.posture||0)+st.force*(power+extra*4));
    return;
  }
  if(g.time<(e.resistUntil||0))return;
  const heavy=e.kind==='courier';
  const factor=e.den?.36:heavy?.55:1;
  const duration=Math.min(.42,st.stagger*power+extra)*factor;
  const push=Math.min(1.92,st.push*power)*factor*(e.kind==='spitter'?.72:1);
  // 轻击只闪光，不能改写已预告的轨迹，也不能让甲虫被第一击提前打出破绽期。
  if(e.skin&&duration<.14&&(e.plan||e.state==='recover'||e.state==='spit'))return;
  // 截停扑灯蜓、贴身打断莲蛙时，后续纸钉不能缩短反击窗口。
  e.stun=e.skin?Math.max(e.stun||0,duration):duration;
  e.resistUntil=g.time+duration+(heavy?.78:.39);
  e.knock=.16;e.kx=dx*push;e.kz=dz*push;
  if(duration>=.14 && !heavy){
    // 重击可打断正在蓄力的普通敌人，不取消异兽的招式。
    if(e.rushT>0||e.swoop>0){e.rushT=e.swoop=0;e.cool=.9;}
    if(e.wind){e.shootT=.94;e.wind=0;}
  }
  if(duration>=.14||push>.8)g.fx.crack(e.x,e.z,dx,dz,push);
}

// 满势后等到追击或收招再破势，不吞掉已有的攻击预警和转阶段演出。
export function breakGuard(g,e){
  if(!(e.posture>=100)||e.broken||(e.state!=='chase'&&e.state!=='tired'))return;
  e.broken=true;e.posture=0;e.resistUntil=g.time+6;
  e.state='tired';e.stateT=Math.max(e.stateT,0)+.68;
  g.fx.wave(e.x,e.z,2.3,GOLD);g.sparks.burst(e.x,e.z,GOLD,0,true);
  g.shake(.18);g.sfx('break');g.toast('破势 · 近身燃灯');
}

function extraHit(g,e,amount,tint,force=0,extra=0){
  if(e.dead||!e.targetable)return false;
  const dx=e.x-g.player.x,dz=e.z-g.player.z,d=Math.hypot(dx,dz)||1,hp=e.hp;
  e.damage(Math.max(1,Math.round(amount)),dx/d,dz/d,g);
  if(hp<=e.hp)return false;
  if(force)impact(g,e,dx/d,dz/d,g.rogue.stats,force,extra);
  g.fx.hit(e,hp-Math.max(0,e.hp),false,tint);
  return true;
}

function splash(g,from,radius,amount,tint,force){
  for(const o of g.enemies){
    if(o===from||o.dead||!o.targetable)continue;
    if((o.x-from.x)**2+(o.z-from.z)**2<=radius*radius)extraHit(g,o,amount,tint,force);
  }
}

function thunder(g,first,s){
  const st=s.stats,seq=++g.shots.arcId;
  const critical=Math.random()<Math.min(.85,st.crit+st.thunderCrit);
  const dmg=s.dmg*st.bolt*(critical?st.critMul:1);
  let e=first;
  g.sparks.bolt(e.x-.44,5.6,e.z,e.x,.56,e.z);
  if(st.doubleBolt)g.sparks.bolt(e.x+1.16,5,e.z+.35,e.x,.56,e.z);
  if(st.surge)g.rogue.surgeUntil=g.time+2;
  g.sfx('thunder');
  for(let jump=0;jump<=st.jumps;jump++){
    e.arcId=seq;
    const amp=jump?(st.doubleBolt?1.4:.7):(st.doubleBolt?1.35:1);
    extraHit(g,e,dmg*amp,VOLT,1.48,st.shock);
    if(jump===st.jumps)break;
    let next=null,best=3.9**2;
    for(const o of g.enemies){
      if(o.arcId===seq||o.dead||!o.targetable)continue;
      const d=(o.x-e.x)**2+(o.z-e.z)**2;
      if(d<best){best=d;next=o;}
    }
    if(!next)break;
    g.sparks.bolt(e.x,.72,e.z,next.x,.72,next.z);
    e=next;
  }
}

export function nailHit(g,s,e,ux,uz){
  const shots=g.shots,st=s.stats;
  const main=s.round>shots.lastSkill;
  if(main){shots.lastSkill=s.round;shots.landed++;}
  const lightning=main&&st.bolt&&(shots.landed-1)%st.boltEvery===0;
  const tremor=main&&st.quake&&shots.landed%st.quakeEvery===0;
  const quill=main&&st.quill&&shots.landed%3===0;
  const chilled=e.slowT>0;
  if(s.slow)e.slowT=Math.max(e.slowT,s.slow);
  if(!e.dead&&st.burn){
    if(!e.embers)e.nextBurn=g.time+.5;
    e.embers=3;e.burnDamage=st.burn*s.dmg;
  }
  if(s.round!==e.impactVolley){
    e.impactVolley=s.round;
    if(!lightning)impact(g,e,ux,uz,st,tremor?1.7:s.crit?1.35:1);
    if(st.rime&&chilled&&g.time>=(e.rimeUntil||0)){
      e.rimeUntil=g.time+1.1;
      g.sparks.burst(e.x,e.z,ICE,7);g.fx.pulse(e.x,e.z,1.92,ICE);
      extraHit(g,e,s.dmg*st.rime,ICE);
      splash(g,e,1.92,s.dmg*st.rime,ICE,0);
    }
  }
  if(!main)return;
  g.fx.styleHit(e,st,ux,uz);
  if(quill||s.feather||st.volley&&s.round%4===0)g.sparks.burst(e.x,e.z,0x63ffcc,5);
  if(quill){
    g.fx.feathers(e.x,e.z,ux,uz,3);
    extraHit(g,e,s.dmg*st.quill,0x7cffe2);
  }
  if(tremor){
    g.fx.pulse(e.x,e.z,2.65,GOLD);g.sparks.burst(e.x,e.z,GOLD,8);
    g.sfx('break');g.shake(.105);
    extraHit(g,e,s.dmg*st.quake,GOLD);
    splash(g,e,2.65,s.dmg*st.quake,GOLD,1.45);
  }
  if(lightning)thunder(g,e,s);
}

// 飞星和灼烧不创建投射物。一个敌人有独立的飞星命中间隔。
export function tickBuild(g,dt){
  const r=g.rogue,st=r.stats,p=g.player;
  if(!st.moons&&!st.burn)return;
  if(st.burn)for(const e of g.enemies){
    if(!e.embers||e.dead||g.time<e.nextBurn)continue;
    e.embers--;e.nextBurn=g.time+.5;
    if(e.targetable)extraHit(g,e,e.burnDamage,EMBER);
  }
  if(!st.moons||g.state!=='play')return;
  const full=g.time<r.eclipseUntil,starRadius=st.orbitRadius;
  r.orbit=(r.orbit+dt*st.spin*(full?1.65:1))%TAU;
  const dmg=st.dmg*st.orbitPower*(full?2:1)*(r.buffs.fury>0?1.5:1);
  for(let j=0;j<st.moons;j++){
    const a=r.orbit+j*TAU/st.moons;
    const x=p.x+starRadius*Math.cos(a),z=p.z+starRadius*Math.sin(a);
    for(const e of g.enemies){
      if(e.dead||!e.targetable||g.time<(e.starUntil||0))continue;
      if((x-e.x)**2+(z-e.z)**2>(e.r+.39)**2)continue;
      e.starUntil=g.time+.29;
      if(!extraHit(g,e,dmg,STAR,.7))continue;
      if(st.mark)e.markUntil=g.time+2;
      if(st.nova)splash(g,e,1.78,st.nova*dmg,STAR,0);
      g.fx.starHit(x,z,st.nova);g.sfx('star');
      if(g.state!=='play')return;
    }
  }
}
