import {UPGRADES} from './upgrades.js';
import {canWatch,watch} from './ad.js';
import {twinFeather} from './lantern-trail.js';

const $=id=>document.getElementById(id);
const byId=id=>UPGRADES.find(u=>u.id===id);
const available=(r,u)=>u&&(r.taken[u.id]||0)<u.max;

// 只保存队首已翻开的纸签。换签、读档、视频取消都不重抽天赐。
export function drawBlessing(b){
  const r=b.g.rogue,s=b.blessing;
  if(s&&Array.isArray(s.ids)&&s.ids.length>0&&s.ids.length<=3&&new Set(s.ids).size===s.ids.length&&
      [0,1,2].includes(s.swaps)&&Number.isFinite(s.roll)&&s.roll>=0&&s.roll<1){
    const cards=s.ids.map(byId);
    if(cards.every(u=>available(r,u)))return cards;
  }
  const cards=r.rollOffer(3);
  b.blessing=cards.length?{ids:cards.map(u=>u.id),swaps:0,roll:Math.random()}:null;
  b.bookmark();
  return cards;
}

function canSwap(b){
  return UPGRADES.some(u=>available(b.g.rogue,u)&&!b.g.offer.includes(u));
}

export function blessingControls(b,message){
  const g=b.g,prize=!!b.prize,swap=$('reroll-ad'),extra=$('blessing-bonus');
  const count=b.rewards.length,busy=b.videoHand===g.offer;
  const choice=prize?'灯器与祝福任选一份':g.rogue.level+' 级 · 选一份祝福';
  $('upgrade-title').textContent=prize?'灯下相赠':'草甸祝福';
  $('upgrade-level').textContent=message||(count>1?choice+' · 待领 '+count+' 份':prize?choice:choice+'，本册生效');
  $('story').textContent='';
  swap.hidden=prize;
  extra.hidden=!canWatch(g,'blessing');
  extra.textContent='看视频额外领取';
  extra.disabled=busy;
  if(prize)return;
  const fresh=canSwap(b),video=canWatch(g,'reroll');
  swap.disabled=busy||!fresh||(g.rerolled&&!video);
  swap.textContent=!fresh?'没有其他祝福':!g.rerolled?'换一组 · 本次免费':video?'看视频 · 再换一组':'本次已换过';
}

function swapHand(b){
  const g=b.g,s=b.blessing;
  const previous=g.offer;
  // 起手的免费换签展示另外三个流派。视频换签优先给两组之外的新选择。
  const seen=s.swaps===1&&Array.isArray(s.first)?previous.concat(s.first.map(byId)):previous;
  const fresh=UPGRADES.filter(u=>available(g.rogue,u)&&!previous.includes(u));
  if(!s.swaps)s.first=s.ids;
  const cards=g.rogue.rollOffer(3,fresh.filter(u=>!seen.includes(u)).length>=3?seen:previous);
  // 当池里只剩一两张新牌时，至少替换一张。
  if(fresh.length&&!cards.some(u=>fresh.includes(u)))cards[cards.length-1]=fresh[0];
  g.offer=cards;g.rerolled=true;
  s.ids=cards.map(u=>u.id);s.swaps++;
  b.bookmark();g.renderUpgrade();g.sfx('pick');
}

export function selectBlessingAction(b,slot){
  const g=b.g,s=b.blessing,hand=g.offer;
  if(g.state!=='pick'||b.prize||!s||b.rewards[0]!==0||b.videoHand===hand)return;
  if(slot==='reroll'){
    if(!canSwap(b))return;
    if(!s.swaps)return swapHand(b);
  }
  if(!canWatch(g,slot))return;
  const valid=()=>g.state==='pick'&&g.offer===hand&&b.blessing===s&&b.rewards[0]===0;
  b.videoHand=hand;
  g.renderUpgrade('正在加载视频…');
  const finish=message=>{b.videoHand=null;g.renderUpgrade(message);};
  const started=watch(g,slot,valid,()=>{
    b.videoHand=null;
    if(slot==='reroll')return swapHand(b);
    // 额外赠礼不移除队首，不替换原三选一。
    b.build[twinFeather.id]=g.rogue.taken[twinFeather.id]=1;
    b.stats();b.bookmark();g.sfx('chain');
    g.renderUpgrade('已得天赐·双羽 · 还可选一份');
  },finish);
  if(!started)finish('视频暂不可用 · 可直接选祝福');
}
