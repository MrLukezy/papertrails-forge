import {SLOTS,SLOT_NAME,itemStatLine} from './gear.js';
import {UPGRADES,PATHS,points} from './upgrades.js';
import {special} from './lantern-trail.js';
import {chapters,clues} from './lantern-story.js';
import {species} from './lantern-enemies.js';
import {drawProfile} from './lantern-profile-art.js';

const $=id=>document.getElementById(id);
const shortcuts=['c','b','i'];
const tabs=['人物属性','灯器祝福','旅途信息'];
const labels=[...tabs,'关闭手册','继续前行','上一页','下一页'];
const traits=[...special,...UPGRADES];
const perPage=4;
const tasks={
  lesson:'林间赤伞',first:'点亮第一盏灯',second:'拦住扑灯蜓',third:'守住林中第三盏灯',
  escort:'渡口解围',reeds:'清出芦湾灯路',levee:'守住堤外的街灯',windmill:'找回修灯的长钉'
};

function travel(g){
  const b=g.story,n=b.page,f=b.encounter;
  const touch=window.__PT_MOBILE__||navigator.maxTouchPoints>0;
  let goal=n?clues[n]?.[b.leg]||chapters[n][0]:b.leader?'迎战夜市长影':'循流萤上山，把灯送到山顶';
  let now=n?b.head.querySelector('p').textContent:'';
  if(f){
    const fallen=f.arrived-g.enemies.filter(e=>e.encounter===f&&!e.dead).length;
    goal=(tasks[f.id]||goal)+'   '+fallen+' / '+f.total;
  }else if(b.reunion)goal='和小狐一起回灯村';
  else if(b.leader&&n)goal='击败墨壳街灯兽';
  const threat=g.enemies.find(e=>e.plan&&e.skin&&!e.dead&&!e.resting);
  let hint;
  if(!n)hint=b.leader?'避开爪锋，迎环翻滚，蚀灯时进青圈。':(touch?'向上拖动':'按 W 或 ↑')+'沿路走位。命中墨怪能为阿绫回血。';
  else if(b.reunion)hint='小狐会跟着你。从东门回家，带它去见阿笺。';
  else if(b.sheltered)hint='灯下能恢复生命。准备好后，再出村探险。';
  else if(threat){
    const s=species[threat.skin];
    hint=s.name+' · '+(threat.plan.answer||(threat.skin==='reed'&&!threat.plan.objective?'横向离开红色冲刺路线':s.answer));
  }else if(b.leader)hint='连击击破墨壳，趁核心显露时集中攻击。';
  else if(n===1)hint=b.leg?'赤伞起跳就离开红圈，等它落地再靠近。':'跟着萤火虫走，拾光升级后点「选祝福」。';
  else if(n===2)hint='护住「守」字灯，站进青线拦住扑灯蜓。莲蛙鼓腮时贴近它。';
  else hint='红色预警要躲开，青色印记可进入反制。';
  if(now.startsWith(goal)||now===hint)now='';
  const story=!n?['灯市散了，阿绫提起最后一盏灯。','山道尽头，还有人在等她。']:
    b.reunion?['街灯又亮了。小狐衔来一截蓝灯线，','那上面有娘的灯油味。明早，一起去松林。']:
    n===1?['娘去世后，阿拾再没见过那盏引灯。','草甸灯灵教他拾光，接受这片土地的祝福。']:
    ['母亲的引灯至今未归。阿拾决定先替老灯匠','修好街灯，照亮孩子们回家的路。'];
  const controls=touch?[
    ['走位','拖动摇杆，走进射程后自动发射纸钉'],
    ['翻滚','朝想去的方向拖动，同时点翻滚避开攻击'],
    ['纸鹤','点纸鹤，追击远处的敌人'],
    ['燃灯','点燃灯护身清弹，灯落地后炸开'],
    n?['探索','点小地图查看路线，点左上书签领奖']:['灯药','点下方药瓶回血、加速或增伤']
  ]:[
    ['走位','拖动摇杆或 WASD，靠近敌人自动发射纸钉'],
    ['翻滚','J　穿过预警，短暂避开伤害'],
    ['纸鹤','K　放出纸鹤追击敌人'],
    ['燃灯','空格　护身清弹，落地后炸开'],
    n?['探索','M 地图　E 互动　R 领取书签奖励']:['灯药','Q 回血　E 加速　F 增伤']
  ];
  return {story,goal,hint,now,controls};
}

// 战斗时钟在翻阅期间冻结。每次打开都读当前结算值，不重新计算构筑或消耗奖励。
export function profileData(g){
  const b=g.story,r=g.rogue,s=r.stats,day=!!b.page;
  const atk=r.buffs.fury>0?Math.round(s.dmg*1.5):s.dmg;
  const rate=(g.time<r.surgeUntil?1+s.surge:1)/s.cd;
  const stats=[
    ['纸钉伤害',atk,'点'],['攻速',rate.toFixed(2),'轮/秒'],
    ['射程',+s.range.toFixed(2),'步'],['齐射',s.count,'枚'],
    ['暴击率',Math.round(s.crit*100),'%'],['暴击伤害',s.critMul,'倍'],
    ['燃灯半径',s.lightRadius.toFixed(1),'步'],['燃灯冷却',+s.sealCd.toFixed(1),'秒']
  ];
  const gear=SLOTS.map(k=>{
    const item=r.equipped[k];
    return [SLOT_NAME[k],item?.name||'未装备',item?itemStatLine(item):''];
  });
  const gifts=traits.filter(u=>r.taken[u.id]>0).map(u=>[u.name+(r.taken[u.id]>1?' ×'+r.taken[u.id]:''),u.desc]);
  const paths=PATHS.map(p=>[p.name,points(p,r.taken),p.color]);
  const pending=day?b.rewards.length:0;
  return {
    day,name:day?'阿拾':'阿绫',chapter:(day?'第 '+b.page+' 页':'序章')+' · '+chapters[b.page][0],
    level:r.level,hp:g.player.hp,max:s.maxHp,xp:r.xp,need:r.xpMax,gold:r.gold,stats,gear,gifts,paths,pending,
    art:day?'识灯 · '+(b.art?'一阶':'修习中'):'引灯人 · 六艺齐备',
    skill:day?'每 '+(b.build?.focus?3:4)+' 次命中触发核心暴击':'命中吸血，灯器仅本程生效',
    info:travel(g),pages:Math.max(1,Math.ceil(gifts.length/perPage)),tabs
  };
}

export function initProfile(g){
  const panel=$('profile'),mobile=!!window.__PT_MOBILE__;
  const buttons=labels.map((label,i)=>{
    const b=document.createElement('button');
    b.id='profile-'+['stats','gear','info','close','resume','prev','next'][i];
    b.type='button';b.setAttribute('aria-label',label);
    b.onclick=()=>choose(i);
    panel.appendChild(b);
    return b;
  });
  function close(){
    if(g.state!=='profile')return;
    g.state='play';g.stick.release();g.keys.clear();g.invalidated=true;
    panel.model=null;panel.classList.remove('on');document.body.classList.remove('picking');
    if(g.audio.actx?.state==='suspended')g.audio.actx.resume?.();
    g.sfx('paper');
    if(!mobile)$('atlas').focus({preventScroll:true});
  }
  function choose(i){
    const model=panel.model;
    if(!model){
      const b=g.story;
      if(i>2||!b||g.state!=='play'||b.talk||b.entrance||b.fallen||b.cut||b.ending||b.completing)return;
      panel.model={...profileData(g),buttons,tab:i,page:0};
      g.stick.release();g.keys.clear();g.state='profile';
      document.body.classList.add('picking');panel.classList.add('on');
    }else if(i<3){
      model.tab=i;model.page=0;
    }else if(i<5)return close();
    else if(model.tab===1)model.page=(model.page+(i===5?-1:1)+model.pages)%model.pages;
    g.sfx('paper');paint();
    if(!mobile&&i<=2)buttons[i].focus({preventScroll:true});
  }
  function paint(){
    const m=panel.model;
    if(!m)return;
    m.visibleGifts=m.gifts.slice(m.page*perPage,(m.page+1)*perPage);
    g.invalidated=true;
    if(mobile){window.__PT_LANTERN__?.dirty();return;}
    const canvas=$('profile-art'),dpr=Math.min(window.devicePixelRatio||1,2);
    const w=window.innerWidth,h=window.innerHeight;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const c=canvas.getContext('2d');
    c.setTransform(dpr,0,0,dpr,0,0);
    const content=m.tab===0?[...m.stats,m.art,m.skill,...m.paths.map(([n,k])=>[n,k])]:
      m.tab===1?[...m.gear,...m.visibleGifts]:Object.values(m.info);
    canvas.setAttribute('aria-label',[m.name,m.chapter,'生命 '+m.hp+'/'+m.max,m.day?'经验 '+m.xp+'/'+m.need:'命中吸血',...content].flat(2).join(' '));
    buttons.forEach((b,i)=>{
      b.hidden=true;
      if(i<3)b.setAttribute('aria-pressed',String(m.tab===i));
    });
    const style=getComputedStyle(panel);
    drawProfile(c,w,h,parseFloat(style.paddingTop)||0,parseFloat(style.paddingBottom)||0,m,(b,x,y,width,height)=>{
      b.hidden=false;
      Object.assign(b.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
    });
  }
  window.addEventListener('resize',paint);
  window.addEventListener('pageshow',paint);
  $('profile-btn').onclick=()=>choose(0);
  return (e,k)=>{
    const index=shortcuts.indexOf(k);
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&index>=0&&g.story&&(g.state==='profile'||g.state==='play')){
      e.preventDefault();
      if(panel.model?.tab===index)close();else choose(index);
      return true;
    }
    if(g.state!=='profile')return false;
    if(k==='escape'||k==='p'){e.preventDefault();close();}
    if(k==='arrowright'||k==='arrowleft'){
      e.preventDefault();choose((panel.model.tab+(k==='arrowright'?1:2))%3);
    }
    if(k==='tab'){
      e.preventDefault();
      const focusable=buttons.filter(b=>!b.hidden),n=focusable.length;
      const i=focusable.indexOf(document.activeElement);
      focusable[(i+(e.shiftKey?-1:1)+n)%n].focus();
    }
    return true;
  };
}
