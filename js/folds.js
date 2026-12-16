// 与技能栏共用位置的场景动作。打断只绑定当前蓄力者，不依赖地面坐标。
import {Vector3} from 'three';
import {constrainRiver} from './river.js';

const buttons={bridge:'架桥',tower:'敲钟',beacon:'点灯',dash:'打断',wing:'折翼'};
const cues={bridge:'带上杉木梁，点「架桥」接通两岸',tower:'敲响钟楼 · 迎战守钟熊',beacon:'点亮引蛾灯 · 迎战纸蛾母'};
const point=new Vector3();
export class Folds{
  constructor(game){
    this.game=game;
    this.button=document.getElementById('fold-btn');
    this.warn=document.getElementById('interrupt');
  }
  reset(){
    this.current=null;
    this.button.classList.remove('on');
    this.button.textContent=this.button.dataset.ticks='';
    this.warn?.classList.remove('on');
    document.body.classList.remove('folding');
  }
  constrain(p){return constrainRiver(this.game,p);}
  target(){
    const g=this.game,r=g.rogue,p=g.player,s=r.stop;
    if(g.state!=='play')return null;
    if(r.stage==='boss'){
      const b=g.boss;
      return b?.state==='aim' && b.stateT>0 ? b.crease : null;
    }
    if(!s?.bridge||r.stage!=='explore'||r.guard)return null;
    const b=s.bridge;
    if(!b.open){
      return s.tasks?.[0].done && Math.abs(p.x-b.x)<3.9 && Math.abs(p.z-b.z-b.half)<4?b:null;
    }
    if(s.tasks?.some(a=>!a.done))return null;
    return Math.hypot(p.x-s.stele.x,p.z-s.stele.z)<4.5?s.stele:null;
  }
  present(){
    const o=this.target(),g=this.game;
    const fight=o?.kind==='dash'||o?.kind==='wing';
    if(o!==this.current){
      this.reset();
      if(!o)return;
      this.current=o;
      document.body.classList.add('folding');
      this.button.classList.add('on');
      this.button.textContent=buttons[o.kind];
      if(fight && this.warn){
        this.warn.textContent=(o.kind==='dash'?'守钟熊蓄力':'纸蛾母聚墨')+'  ·  点此'+buttons[o.kind]+'  [E]';
        this.warn.classList.add('on');
      }else if(!fight)g.setHint(cues[o.kind]);
    }
    if(fight){
      const b=g.boss,t=b.stateT/b.wind;
      this.button.dataset.ticks=String(Math.max(1,Math.ceil(16*t)));
      this.warn?.style.setProperty('--remaining',100*t+'%');
    }
  }
  project(){
    const b=this.game.boss;
    if(!this.target()||!b?.crease)return null;
    point.set(b.x,1,b.z).project(this.game.camera);
    return {x:(1+point.x)*innerWidth*.5,y:(1-point.y)*innerHeight*.5};
  }
  tap(x,y){
    const at=this.project();
    return !!at&&Math.hypot(at.x-x,at.y-y)<68&&this.press(true);
  }
  press(combatOnly=false){
    const o=this.target(),g=this.game;
    if(!o||combatOnly&&g.boss?.crease!==o)return false;
    if(o.kind==='bridge'){
      o.open=true;o.build=g.time;
      g.player.hp=Math.min(g.rogue.stats.maxHp,g.player.hp+1);
      g.sfx('pop');g.setHint('木桥修好了 · 去风铃坡找回铜铃');
      g.addCheckpoint(o.x,o.z+o.half+1);
    }else if(o.kind==='dash'||o.kind==='wing'){
      const b=g.boss;
      b.crease=null;b.state='tired';b.stateT=2.45;b.weak=3.6;
      b.posture=0;b.broken=false;g.hitStop=.06;
      g.telegraph.visible=false;
      g.bullets.clearInk();g.sfx('break');
      g.banner('打断成功','失衡 3.6 秒 · 靠近燃灯',1.35);
      if(!g.reducedMotion)g.shake(.16);
    }else{
      g.sfx('chime');
      if(!g.rogue.activateStele())return false;
    }
    g.fx.wave(o.x,o.z,3.3,0xffd652);
    g.confetti.burst(o.x,.8,o.z,16,['#fff9cd','#f7a721','#ffe59a'],3);
    g.log.push({t:g.time,ev:'action',kind:o.kind});
    this.reset();g.updateHud();
    return true;
  }
}
