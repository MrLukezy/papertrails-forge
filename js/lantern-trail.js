// 奖励选择、暂停摘要和人物手册共用同一套区域祝福。
export const twinFeather={id:'twinFeather',name:'天赐·双羽',desc:'齐射 +2 枚纸钉，穿透 +1'};
export const special=[
  {id:'link',name:'照见·连印',desc:'灯印跳向附近两只墨怪'},
  {id:'light',name:'灯下拾光',desc:'灯旁击杀双倍拾光，更快升级'},
  {id:'fire',name:'纸钉·回火',desc:'命中溅射余烬，灼伤近敌'},
  {id:'focus',name:'识灯·明芯',desc:'核心暴击从四击缩至三击'},
  twinFeather
];

// 升级和灯器由玩家主动领取，途中不抢走操作。
export function updateReward(b){
  const gift=document.getElementById('trail-gift'),count=b.rewards.length;
  gift.hidden=!count;
  if(!count)return;
  const mixed=b.rewards.some(n=>!!n!==!!b.rewards[0]);
  const noun=mixed?'待领取':b.rewards[0]?'选灯器':'选祝福';
  gift.textContent=noun+(count>1?' ×'+count:'')+(window.__PT_MOBILE__||navigator.maxTouchPoints?'':'　R');
}
