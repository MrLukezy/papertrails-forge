// 每过一个路标放出这一段的伏兵。击杀或折返都不归还名额。
export const ambushes=[[.12,8],[.25,13],[.38,19],[.51,26],[.64,35],[.76,46],[.87,62]];
// 先让镜头看全扇形的五个哨位，冲锋时给第一批怪留出跟随镜头拉远的距离。
const sentries=[[-4.72,-5.63],[2.38,-10.74],[.26,-7.24],[-2.16,-11.32],[4.79,-5.41]];
const limit=86;
export const kinds=['slime','moth','spitter','skitter','moth','slime','slime','moth','skitter'];

// 大量同类只负责逼近，轮流派一只带头出招。距离为地面单位，计时为战斗秒。
export const tideAttacks={
  slime:{name:'墨团',role:'正面压近',attack:'短跳扑身',answer:'侧移避开橙圈',
    first:.72,min:1.4,max:4.2,wind:.32,interval:1.24,travel:.37,speed:7},
  moth:{name:'纸蛾',role:'空中穿阵',attack:'折翼俯冲',answer:'横穿紫色细线',
    first:1.32,min:3.3,max:4.9,wind:.46,interval:1.53,travel:.43,speed:11},
  skitter:{name:'草螳',role:'侧翼拦路',attack:'预判横切',answer:'见橙色楔形急停或反向',
    first:2.15,min:2.1,max:3.9,wind:.38,interval:1.37,travel:.35,speed:10,lead:.36,leadCap:1.65},
  spitter:{name:'墨菇',role:'远程夹击',attack:'分叉吐墨',answer:'留在两弹中缝或燃灯清弹',
    first:2.82,min:3.6,max:6.1,wind:.48,interval:1.68,fork:.26,speed:5.6}
};
const FLASH=11,RING=13,TAIL=15,DROP=20;

function route(fx,e,a,length,t,tint,wedge=false){
  const x=Math.sin(a)*length,z=Math.cos(a)*length;
  fx.draw(wedge?TAIL:DROP,e.x+x*.5,.17,e.z+z*.5,length,wedge?2.18:length,tint,.86,
    wedge?a-Math.PI/2:a,true);
  fx.draw(FLASH,e.x+x*t,.21,e.z+z*t,.46,.69,0xfff5be,.95,a,true);
}

export class InkTide{
  constructor(book){
    this.sent=0;this.next=0;this.warned=false;
    this.section=0;this.unlocked=sentries.length;
    this.progress=0;this.guide={x:0,z:book.land.home.z-7};
    this.nextCue=0;this.cues=[];
    this.ready={};
    for(const kind in tideAttacks)this.ready[kind]=tideAttacks[kind].first;
    const depth=book.g.camera.aspect>1?.79:1;
    for(const [x,z] of sentries)this.send(book,x,z*depth);
  }
  send(book,dx,dz){
    const {g,land}=book,p=g.player;
    const i=this.sent++;
    if(dx===undefined){
      // 半数从前路涌入，其余从两侧林间和沿途暗处包抄。玩家贴边时从对侧出来。
      const a=i*2.399963+.15*Math.sin(i*8.7);
      dz=i%4===0?7.75+1.66*Math.sin(a):i%2===0?-3.86-1.42*Math.cos(a):-9.7-1.65*Math.cos(a);
      const z=p.z+dz,mid=land.pass.center(z),w=land.pass.width(z);
      const x=mid+(i%2===0?Math.sign(Math.sin(a))*(w+1.6):Math.sin(a)*w);
      dx=x-p.x;
      if(Math.hypot(dx,dz)<7.4){
        dx=mid+(p.x>mid?-1:1)*(w+2)-p.x;
        if(Math.hypot(dx,dz)<7.4)dz=-7.4;
      }
    }
    const e=book.spawn(kinds[i%kinds.length],p.x+dx,p.z+dz);
    e.hp=e.maxHp=80+Math.floor(18*this.progress);
    e.tideReady=0;
  }
  tick(book,alive){
    const {g,t}=book;
    book.forming=t<1.08;
    const {center,depth,gate}=book.land.pass,z=g.player.z;
    // 到达山门后允许松杆回弹或小范围走位，避免清完最后一只还要再顶一下空气墙。
    const u=this.progress===1&&z<=gate+2.5?1:depth(z);
    this.progress=u;
    this.guide.z=u===1?gate:z-7.4;this.guide.x=center(this.guide.z);
    for(let i=this.cues.length-1;i>=0;i--){
      const e=this.cues[i];
      if(e.dead||!e.rushT||e.resting)this.cues.splice(i,1);
    }
    // 路程只决定一次性的数量，时间只把同一路段的来敌错开，避免整队瞬间挤在一起。
    while(this.section<ambushes.length&&u>=ambushes[this.section][0]){
      if(this.sent===this.unlocked)this.next=t;
      this.unlocked+=ambushes[this.section++][1];
    }
    while(this.sent<this.unlocked&&this.next<=t&&alive<limit){
      this.send(book);
      this.next+=.96/ambushes[this.section-1][1];
      alive++;
    }
    if(alive>=limit)this.next=Math.max(this.next,t);
    if(u>.86){
      if(!this.warned){this.warned=true;g.sfx('warn');}
      book.stage.dim(g,.11*(u-.86)/.14);
    }else if(this.warned){book.stage.dim(g,0);this.warned=false;}
    if(!alive&&this.sent===this.unlocked){
      if(u<1)return '山路已清 · 循流萤继续上山';
      this.cues.length=0;
      g.bullets.clearInk();
      book.boss(book.land.end);
      return '山门背后……什么声音？';
    }
    if(u>.86)return u>=1?'守住山门 · 击退余下的墨怪':'山门在望 · 冲破最后的包围';
    return u<.2?'向上走 · 跟着流萤进山':u<.44?'沿灯径前行 · 纸钉自动出手':
      u<.66?'穿过松林 · 侧移躲开扑击':'山门在望 · 命中墨怪能回血';
  }
  // 直接复用 FX 图集，每帧最多两个预警，避免怪潮中的爆裂、飘字挤掉来路。
  draw(fx){
    for(const e of this.cues){
      if(!e.rushT||e.dead||e.resting)continue;
      const plan=tideAttacks[e.kind],a=e.rushAngle,t=1-e.rushT/plan.wind;
      if(e.kind==='slime'){
        const x=e.x+Math.sin(a)*e.leap,z=e.z+Math.cos(a)*e.leap;
        fx.draw(RING,x,.16,z,1.9,1.9,0xff7933,.96,0,true);
        const size=1.92-1.52*t;
        fx.draw(RING,x,.18,z,size,size,0xffef9c,.95,0,true);
      }else if(e.kind==='moth')route(fx,e,a,plan.travel*plan.speed,t,0xf5aaff);
      else if(e.kind==='skitter')route(fx,e,a,plan.travel*plan.speed,t,0xff7628,true);
      else{
        route(fx,e,a-plan.fork,4.7,t,0xe86ab6);
        route(fx,e,a+plan.fork,4.7,t,0xe86ab6);
      }
    }
  }
  attack(e,dt,book,dx,dz,d){
    const {t,g}=book,kind=e.kind,plan=tideAttacks[kind];
    if(!e.rushT){
      if(this.cues.length>=2||t<this.nextCue||t<this.ready[kind]||t<e.tideReady||e.age<.3||
        d<plan.min||d>plan.max||e.swoop||e.recover>0||e.stun||e.knock||!e.inView)return;
      if(kind==='slime')e.leap=d;
      if(kind==='skitter'&&g.player.moving){
        // 侧袭怪扑向前路，停步或反向就能骗开。
        const p=g.player,x=p.x-p.prevX,z=p.z-p.prevZ;
        const lead=Math.min(plan.lead/Math.max(dt,.001),plan.leadCap/(Math.hypot(x,z)||1));
        dx+=x*lead;dz+=z*lead;
      }
      e.rushAngle=Math.atan2(dx,dz);
      e.rushT=plan.wind;this.cues.push(e);
      e.tideReady=t+2.28;
      this.ready[kind]=t+plan.interval;
      this.nextCue=t+.31;
    }
    if(!e.inView){e.rushT=0;return;}
    // 近战的三种腾跃沿用 Enemy.update 的高度曲线、硬直、落地和后摇。
    if(kind!=='spitter'||e.stun>0)return;
    e.rushT=Math.max(0,e.rushT-dt*(e.slowT>0?.55:1));
    if(!e.rushT){
      for(const sign of [-1,1]){
        const a=e.rushAngle+sign*plan.fork;
        g.bullets.fireInk(e.x,.75,e.z,Math.sin(a),Math.cos(a),plan.speed);
      }
      g.sfx('spit');
    }
  }
  chase(e,dt,book){
    const g=book.g,p=g.player;
    const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);
    // 远处先冲进战场，交锋后交还各自的跃击、掠袭和吐墨状态机。
    const reach=e.kind==='spitter'?5.5:3.7;
    if(!book.launch&&d>reach&&!e.stun&&!e.knock&&!e.rushT&&!e.swoop&&!(e.recover>0)){
      const behind=p.moving&&dx*(p.x-p.prevX)+dz*(p.z-p.prevZ)>0;
      const catchUp=behind?(d-3.5)*1.5:Math.max(0,d-10);
      const speed=(e.kind==='moth'?1.8:3.1)+Math.min(5,catchUp);
      const k=Math.min(d-reach,speed*dt*(e.slowT>0?.55:1))/d;
      e.x+=dx*k;e.z+=dz*k;
    }
    // 序章使用共用的移动和攻击动作，起手时刻交给上面的群体调度。
    e.cool=e.shootT=Infinity;
    const x=p.x-e.x,z=p.z-e.z;
    this.attack(e,dt,book,x,z,Math.hypot(x,z));
    if(e.swoop>0&&!e.stun){
      // travel、speed 对应 Enemy.update 的动作时长与移速。墨团按锁点变速，末帧只补余程。
      const plan=tideAttacks[e.kind],step=dt*(e.slowT>0?.55:1);
      const speed=e.kind==='slime'?e.leap/plan.travel:plan.speed;
      const delta=speed*Math.min(step,e.swoop)-plan.speed*step;
      e.x+=Math.sin(e.rushAngle)*delta;e.z+=Math.cos(e.rushAngle)*delta;
    }
    e.update(dt,g);
  }
}
