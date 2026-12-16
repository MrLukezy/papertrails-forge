import {breakGuard} from './impact.js';
// 战斗脚本共用一套预警、判定和恢复时钟。模型只在进场时生成。
import * as THREE from 'three';
import {paperMat} from './geo.js';
import {lordModel,wingPaper} from './menagerie.js';
import { TAU, clamp, angleDamp } from './util.js';
import { bossHp, bossDmg } from './balance.js';

const INK = '#2a2740';
const BONE='#f1e4c6', GOLD='#d9a441';

export const PATTERNS = {
  slimeking: [['dash','leap','fan'], ['dash','leap','ring','fan']],
  mothqueen: [['dash','spiral'], ['spiral','dash','dash']],
  sporeking: [['fan','spores'], ['spores','press','fan']],
  lanternwraith: [['blink','dash'], ['blink','ring','dash']],
  inkbeast: [['dash','ring','call'], ['dash','dash','spiral','call']],
  paperwolf: [['pack','dash','leap'], ['pack','leap','dash','dash']],
  inkserpent: [['surge','dash'], ['dash','surge','spiral']],
  lanternking: [['double','flames'], ['flames','double','blink']],
  snowwitch: [['ice','fan'], ['ice','fan','spiral']],
  originink: [['leap','dash','fan'], ['blink','spiral','surge'], ['flames','dash','double','press','leap','spiral']],
};
export const SKILLS = {
  press:'三重墨印 · 向侧面躲', leap:'震地 · 出圈', ring:'墨环 · 找空隙', dash:'冲撞 · 横移', spiral:'旋墨 · 顺势绕行',
  spores:'孢子 · 远离墨池', blink:'闪现 · 远离落点', fan:'齐射 · 移向两侧', call:'唤墨 · 清理援军',
  pack:'围猎 · 穿过缺口', surge:'墨浪 · 走缺口', double:'双环 · 一快一慢',
  flames:'落灯 · 离开火印', ice:'冰阵 · 持续移动',
};

let BOSS_ID = -1;
class BossBase {
  constructor(kind, x, z, spec) {
    this.id = BOSS_ID--;
    this.kind = 'boss';
    this.sub = kind;
    this.name = spec.name;
    this.x = x;
    this.z = z;
    this.y = this.rot = this.t = this.age = 0;
    this.hp = this.maxHp = spec.hp;
    this.dead = false;
    this.phase = 1;
    this.posture=0;this.broken=false;
    this.phases = PATTERNS[kind].length;
    this.state = 'entry';
    this.stateT = 1.15;
    this.index = this.hitT = this.flashCd = this.slowT = 0;
    this.def = { dmg: spec.dmg, score: 500, boss: true };
  }

  get ratio() { return this.hp / this.maxHp; }
  get atkDmg() {
    if (this.sub === 'slimeking') return this.phase === 1 ? 1 : 2;
    return this.phase === 1 ? Math.max(1,this.def.dmg-1) : this.def.dmg;
  }
  get cue() {
    if(this.crease && this.state==='aim')return '点'+(this.crease.kind==='wing'?'折翼':'打断')+' · '+this.stateT.toFixed(1)+' 秒';
    if(this.weak>0)return (this.sub==='mothqueen'?'折翼失衡':'发条外露')+' · '+this.weak.toFixed(1)+' 秒';

    if (this.state === 'aim' || this.state === 'spiral') return SKILLS[this.move];
    if(this.broken)return '破势 · 近身燃灯';
    if (this.state === 'tired') return '破绽 · 近身燃灯';
    if (this.state === 'roar') return '变招 · 留意印记';
    return '';
  }

  damage(n, dx, dz, game) {
    if (this.dead) return;
    this.hp -= Math.round(n * (this.crease && this.sub==='slimeking' ? .42 : this.weak>0 ? 1.6 : this.state === 'tired' ? 1.35 : 1));
    if (this.flashCd <= 0) {
      this.hitT = 0.1;
      this.flashCd = 0.28;
    }
    if (this.hp <= 0) this.kill(game);
  }

  kill(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    game.onEnemyKilled(this);
  }

  ring(g, count, speed, offset = this.rot, gap = 0) {
    for (let i = 0; i < count; i++) {
      if (Math.min(i, count-i) < gap) continue;
      const a = offset + i * TAU / count;
      g.bullets.fireInk(this.x, 0.72, this.z, Math.sin(a), Math.cos(a), speed);
    }
  }

  summon(g, kind, count, radius) {
    for (let i = 0; i < count && g.enemies.length < 6; i++) {
      const a = this.rot + Math.PI/2 + i * TAU / count;
      const wolf = this.sub === 'paperwolf';
      const x = (wolf ? g.player.x : this.x) + Math.sin(a) * radius;
      const z = (wolf ? g.player.z : this.z) + Math.cos(a) * radius;
      if (Math.hypot(x-g.player.x, z-g.player.z) < 2.8) continue;
      const e = g.spawnEnemy(kind, x, z, true);
      g.clampArena(e);
      e.hp = e.maxHp = Math.ceil(e.maxHp * 0.5);
      e.minion = true;
    }
  }

  aim(g, angle, distance) {
    this.crease=null;
    const pattern = PATTERNS[this.sub][this.phase - 1];
    const move = this.move = pattern[this.index++ % pattern.length];
    this.rot = angle;
    this.state = 'aim';
    this.stateT = this.wind = move === 'leap' ? 1.12 : move === 'dash' ? 0.82 : 0.75;
    if (this.sub === 'slimeking') {
      // 初灯只预告一次落点，翻滚或直接走开都来得及。
      this.stateT=this.wind=move==='leap'?1.48:move==='dash'?1.25:1.02;
    }
    this.x0 = this.x;
    this.z0 = this.z;
    this.tx = this.x;
    this.tz = this.z;
    this.radius = this.r + 0.6;
    if(this.sub==='mothqueen' && move==='spiral' && this.foldPhase!==this.phase){
      this.foldPhase=this.phase;
      this.crease={kind:'wing',x:this.x,z:this.z};
      this.stateT=this.wind=2.55;
      g.sfx('bird');
      g.log.push({ev:'fold-window',phase:this.phase,t:g.time,kind:'wing'});
    }
    if (this.sub==='slimeking' && move==='leap') this.radius=this.phase===1 ? 2.38 : 2.7;
    if (move === 'dash' || move === 'leap' || move === 'blink') {
      const len = move === 'dash' ? Math.min(13, distance + 3.2) : Math.min(10, distance);
      const side = move === 'blink' ? 3.7 * (this.index % 2 ? 1 : -1) : 0;
      this.tx += Math.sin(angle) * len + Math.cos(angle) * side;
      this.tz += Math.cos(angle) * len - Math.sin(angle) * side;
      const A = g.arena, max = A.r - this.r;
      const d = Math.hypot(this.tx-A.x, this.tz-A.z);
      if (d > max) {
        this.tx = A.x + (this.tx-A.x) * max / d;
        this.tz = A.z + (this.tz-A.z) * max / d;
      }
      if (move === 'dash') this.rot = Math.atan2(this.tx-this.x, this.tz-this.z);
      if(this.sub==='slimeking' && move==='dash'){
        const hard=this.phase===2;
        this.charges=(this.charges||0)+1;
        if(hard && this.charges%2===0)this.summon(g,'slime',2,3.25);
        this.crease={kind:'dash',x:this.x,z:this.z};
        this.stateT=this.wind=hard?3.15:4.25;
        g.sfx('bell');
        g.log.push({ev:'fold-window',phase:this.phase,t:g.time});
      }
    }
    if(move==='press'){
      // 封住当前行进方向，红圈落地前留给玩家横移时间。
      const p=g.player;
      const a=p.moving?Math.atan2(p.x-p.prevX,p.z-p.prevZ):angle;
      this.stateT=this.wind=1.05;
      for(let i=-1;i<=1;i++)g.pools.spawn(p.x+Math.sin(a)*4.15*i,p.z+Math.cos(a)*4.15*i,2.33,1.62,'seal');
    }
    if (move === 'spores' || move === 'flames' || move === 'ice') {
      const kind = move === 'ice' ? 'frost' : move === 'flames' ? 'ember' : 'ink';
      for (let i = -1; i <= 1; i++) {
        const a = angle + (move === 'flames' ? Math.PI / 2 : 0);
        g.pools.spawn(g.player.x + Math.cos(a)*i*3.7, g.player.z - Math.sin(a)*i*3.7,
          kind === 'frost' ? 2.1 : 1.65, kind === 'ember' ? 1.6 : 3.6, kind);
      }
    }
    g.setTelegraph(this, move);
    g.sfx('warn');
    g.updateHud();
  }

  strike(g) {
    this.crease=null;
    const hard = this.phase > 1;
    const n = hard ? 13 : 9;
    const move = this.move;
    if(this.sub==='mothqueen' && move==='spiral')this.ring(g,6,3.2,this.rot+.42,1);
    if(this.sub==='lanternwraith' && move==='blink')g.pools.spawn(this.x,this.z,1.7,2.4,'frost');
    if(this.sub==='inkbeast' && move==='dash')g.pools.spawn(this.x,this.z,1.83,2.7,'ink');
    if(this.sub==='originink' && move==='press')this.ring(g,12,4.5,this.rot,2);
    if(move==='leap'||move==='blink')g.sparks.burst(this.tx,this.tz,0xff9946,0,true);
    this.state = 'tired';
    this.stateT = this.sub==='slimeking' ? (hard?1.22:1.63) : (hard?.76:1.05);
    if (move === 'dash') {
      this.state = 'charge';
      this.stateT = this.duration = Math.max(0.28, Math.hypot(this.tx-this.x,this.tz-this.z) / 18);
      this.hitPlayer = false;
      this.closest=Infinity;
      g.fx.wave(this.x,this.z,1.9,0xd56dde);
      g.sfx('charge');
    } else if(move==='press'){
      g.sfx('slam');g.shake(.28);
    } else if (move === 'spiral') {
      this.state = 'spiral';
      this.stateT = 1.85;
      this.pulse = 0;
    } else if (move === 'leap' || move === 'blink') {
      this.x = this.tx; this.z = this.tz;
      if (Math.hypot(g.player.x-this.x, g.player.z-this.z) < this.radius) g.hurtPlayer(this.atkDmg, 'smash');
      if(this.sub!=='slimeking')this.ring(g, hard ? 10 : 7, 4.3, this.rot + 0.35);
      g.fx.wave(this.x,this.z,this.radius,0xff5843);
      g.sfx('slam');
      g.shake(0.34);
      g.confetti.burst(this.x, 0.4, this.z, 20, [INK, GOLD, BONE], 6);
      g.sfx('ring');
    } else if (move === 'fan') {
      const count = this.sub==='slimeking'?3:hard ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = this.rot + (i - (count-1)/2) * 0.205;
        g.bullets.fireInk(this.x, 0.7, this.z, Math.sin(a), Math.cos(a), this.sub==='slimeking'?4.5:hard ? 7.3 : 6);
      }
      g.sfx('spit');
    } else if (move === 'pack' || move === 'call') {
      this.summon(g, move === 'pack' ? 'skitter' : 'slime', hard ? 4 : 3, move === 'pack' ? 6 : 3.4);
      g.sfx('roar');
    } else if (move === 'surge') {
      this.ring(g, n + 5, 6, this.rot + 0.24, 2);
      this.ring(g, n + 3, 4, this.rot - 0.24, 2);
      g.sfx('ring');
    } else if (move === 'double' || move === 'ring') {
      if(this.sub==='slimeking')this.ring(g,6,3.7);
      else this.ring(g, n, 5.8);
      if (move === 'double') this.ring(g, n - 2, 3.45, this.rot + 0.37);
      g.sfx('ring');
    }
  }

  update(dt, g) {
    const p = g.player;
    const angle = Math.atan2(p.x-this.x, p.z-this.z);
    const d = Math.hypot(p.x-this.x,p.z-this.z);
    this.t += dt;
    this.age += dt;
    this.stateT -= dt;
    if(this.weak>0)this.weak=Math.max(0,this.weak-dt);
    this.flashCd -= dt;
    this.slowT -= dt;
    this.hitT = Math.max(0, this.hitT - dt);
    const threshold = this.sub==='slimeking' ? .55 : .43;
    const phase = this.phases===3 ? (this.ratio>.66?1:this.ratio>.3?2:3) : (this.ratio>threshold?1:2);
    // 折翼期间也能唤来小纸蛾，但换阶段不能提前结束失衡。
    const foldedWings=this.sub==='mothqueen' && this.weak>0;
    if (phase !== this.phase && (!(this.weak>0)||foldedWings) && !this.crease) {
      this.crease=null;
      this.phase = phase;
      this.broken=false;
      this.index = 0;
      if(!foldedWings){
        this.state = 'roar';
        this.stateT = 0.9;
      }
      g.onBossPhase(phase);
      if (this.sub === 'slimeking') this.summon(g, 'slime', 1, 3);
      if (this.sub === 'mothqueen') this.summon(g, 'moth', 2, 3);
    }
    breakGuard(g,this);
    const hover = this.sub === 'mothqueen' || this.sub === 'lanternwraith';
    this.y = hover ? 0.36 + Math.sin(this.t*4)*0.18 : 0;
    let scale = 1, squash = Math.sin(this.t*4) * 0.025;
    switch (this.state) {
      case 'entry':
      case 'roar':
        scale = this.state === 'entry' ? 1 - 0.9 * Math.max(0,(this.stateT-0.7)/0.45)**2 : 1;
        this.rot = angle;
        this.y += Math.sin(Math.max(0,this.stateT) * Math.PI / (this.state === 'entry' ? 1.15 : 0.9)) * 0.6;
        if (this.stateT <= 0) this.aim(g, angle, d);
        break;
      case 'chase': {
        const weave = this.sub === 'inkserpent' ? Math.sin(this.t * 4)*0.95 : 0;
        this.rot = angleDamp(this.rot, angle+weave, 7, dt);
        const step = dt * (this.slowT > 0 ? 1.6 : 2.9) * (d > 5.7 ? 1 : d < 3.6 ? -0.7 : 0);
        this.x += Math.sin(this.rot)*step;
        this.z += Math.cos(this.rot)*step;
        g.clampArena(this);
        if (this.stateT <= 0 || d > 12) this.aim(g, angle, d);
        break;
      }
      case 'aim': {
        const k = clamp(1 - this.stateT / this.wind, 0, 1);
        squash = -0.24*k;
        if (this.move === 'leap') {
          const f = clamp((k - 0.32) / 0.68, 0, 1);
          this.x = this.x0 + (this.tx-this.x0)*f;
          this.z = this.z0 + (this.tz-this.z0)*f;
          this.y = 2.55 * Math.sin(f*Math.PI);
        } else if (this.move === 'blink') scale = 1 - 0.85*k;
        if (this.stateT <= 0) this.strike(g);
        break;
      }
      case 'charge': {
        const k = clamp(1 - this.stateT / this.duration, 0, 1);
        this.x = this.x0 + (this.tx-this.x0)*k;
        this.z = this.z0 + (this.tz-this.z0)*k;
        const distance=Math.hypot(p.x-this.x,p.z-this.z);
        this.closest=Math.min(this.closest,distance);
        if (!this.hitPlayer && distance < this.radius) {
          this.hitPlayer = true;
          g.hurtPlayer(this.atkDmg,'boss-charge');
        }
        if (this.stateT <= 0) {
          this.state = 'tired'; this.stateT = .85;
          if(!this.hitPlayer && this.closest<this.radius+1.04 && p.moving) {
            g.fx.wave(p.x,p.z,1.4,0x5dffdd);
            g.sfx('ward');g.lightCd=Math.max(0,g.lightCd-3);
            g.toast('擦身而过 · 燃灯冷却减 3 秒');
          }
        }
        break;
      }
      case 'spiral':
        this.rot += dt * (this.phase === 1 ? 2.2 : 2.8);
        this.pulse -= dt;
        if (this.pulse <= 0) {
          this.pulse += 0.19;
          this.ring(g, this.phase + 1, 4.6);
        }
        if (this.stateT <= 0) { this.state = 'tired'; this.stateT = 1.05; }
        break;
      case 'tired':
        squash -= this.broken?.27:.13;
        if (this.stateT <= 0) {
          this.broken=false;
          this.state = 'chase';
          this.stateT = this.sub==='slimeking' ? (this.phase===1?1.22:.96) : (this.phase===1?1.15:.63);
        }
        break;
    }
    // 保留纸纹和五官，命中瞬间只提亮颜色，避免高攻速下整只首领闪白。
    if(this.inkMat.userData.pulse)this.inkMat.userData.pulse.value=this.t;
    this.inkMat.emissiveIntensity=(this.phase-1)*(.57+.25*Math.sin(this.t*6));
    const lean=this.state==='dash'?.22:this.broken?.3:this.state==='aim'?-.1:0;
    this.group.userData.body.rotation.x=lean;
    this.group.userData.body.rotation.z=this.weak>1.75 && !g.reducedMotion
      ? -.86*Math.min(1,(3.6-this.weak)*5,(this.weak-1.75)*3)
      :this.sub==='inkserpent'?Math.sin(this.t*4)*.16:hover?Math.sin(this.t*3)*.08:0;
    this.inkMat.color.setScalar(1 + this.hitT * 22);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.rot;
    if(this.sub==='slimeking' && this.state==='entry'){
      const open=clamp((this.t-.08)/.68,0,1);
      scale=Math.max(.01,open*open*(3-2*open));
    }
    this.group.scale.set(scale*(1-squash*0.5),scale*(1+squash),scale*(1-squash*0.5));
  }
}

// 模型编号、基础生命、伤害、碰撞半径。造型的翼尖、光轮等外延不造成碰撞。
const TYPES={
  slimeking:[0,465,2,1.7],mothqueen:[1,322,2,1.5],sporeking:[2,302,2,1.6],
  lanternwraith:[3,250,2,1.4],inkbeast:[4,350,2,1.85],paperwolf:[5,300,3,1.5],
  inkserpent:[6,340,3,1.6],lanternking:[7,380,4,1.7],snowwitch:[8,420,4,1.5],originink:[9,600,4,2],
};
export function makeBoss(kind,x,z,loop=1,lv=10){
  if(!TYPES[kind])kind='inkbeast';
  const [i,hp,dmg,r]=TYPES[kind];
  const b=new BossBase(kind,x,z,{name:BOSS_NAMES[kind],hp:hp*loop,dmg});
  b.r=r;
  b.group=new THREE.Group();
  b.group.position.set(x,0,z);
  b.inkMat=i===1?wingPaper(.5,1.45,5):paperMat().clone();
  b.inkMat.emissive.set(['#651f09','#155737','#732e0b','#124580','#791638','#792c08','#035465','#95200d','#263687','#7a071d'][i]);
  b.inkMat.emissiveIntensity=0;
  const body=new THREE.Mesh(lordModel(i),b.inkMat);
  body.castShadow=body.receiveShadow=true;
  b.group.add(body);b.group.userData.body=body;
  b.lv = lv;
  // 固定公式：血量/伤害随等级超线性（balance.js）
  b.maxHp = b.hp = bossHp(b.hp, lv);
  b.def.dmg = bossDmg(b.def.dmg, lv);
  return b;
}

export const BOSS_NAMES = {
  slimeking: '发条守钟熊', mothqueen: '纸蛾母', sporeking: '墨菇王', lanternwraith: '灯影', inkbeast: '墨染巨兽',
  paperwolf: '纸狼', inkserpent: '墨蛟', lanternking: '灯王', snowwitch: '雪巫', originink: '墨源',
};


