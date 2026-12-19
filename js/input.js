import { initRanks } from './rank.js';
import { bindHaptics } from './haptics.js';
// 输入绑定 + 视角/昼夜/音乐/灯笼开关 + 房子搜刮交互。
import { initJournal } from './journal.js';
import { initProfile } from './lantern-profile.js';
import { chooseStop } from './expedition.js';
import { drawBrief } from './panel.js';
import { clamp } from './util.js';
import { rollItem } from './gear.js';


const $ = (id) => document.getElementById(id);

// 第二根手指按下时立即出招。微信适配层已在按下时派发 click；
// 浏览器保留鼠标、键盘和程序触发的 click，跳过触摸抬起时的合成点击。
function bindSkill(id,act){
  const button=$(id);
  let touch=false;
  if(!window.__PT_MOBILE__){
    button.addEventListener(window.PointerEvent?'pointerdown':'touchstart',e=>{
      touch=e.pointerType!=='mouse';
      if(!touch)return;
      e.preventDefault();
      act();
    },{passive:false});
    if(!window.PointerEvent)button.addEventListener('mousedown',()=>touch=false);
  }
  button.addEventListener('click',e=>{if(!touch||!e.detail)act();});
}

export function bindInput(g) {
  initJournal(g);
  const profileKey=initProfile(g);
  initRanks(g);
  bindHaptics($('haptics-btn'));
  const kd = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if(profileKey(e,k))return;
    if(g.state==='route'){e.preventDefault();if(['m','escape','enter'].includes(k))$('trail-map').click();return;}
    if(g.state==='rank'){if(k==='escape')g.closeRank();return;}
    if(g.state==='journal'){if(k==='escape')g.closeBook();return;}
    if (g.state === 'title') {
      g.book.key(e,k);
      return;
    }
    if(g.story?.talk&&g.state==='play'){
      if(['enter',' ','e'].includes(k)){e.preventDefault();g.story.nextLine();}
      return;
    }
    if(g.story&&(g.state==='leaf'||g.state==='play'&&(g.story.entrance||g.story.cut||g.story.ending||g.story.fallen)||['tab','v','l','n'].includes(k)))return;
    if(g.story?.page&&g.state==='play'&&k==='r'){g.story.openReward();return;}
    if(g.story?.page&&k==='e'&&g.story.interact()){e.preventDefault();return;}
    if(g.story?.page&&g.state==='play'&&k==='m'){$('trail-map').click();return;}
    g.keys.add(k);
    if (k === 'tab') e.preventDefault();
    if (g.state === 'dead') {
      if (k === 'enter') g.revive(true);
      else if (k === 'r') g.restart();
      return;
    }
    if (g.state === 'win') {
      if (k === 'enter') g.nextLoop();
      else if (k === 'r') g.restart();
      return;
    }
    if (g.state === 'pick') {
      const i = ['1', '2', '3'].indexOf(k);
      if (i >= 0) g.chooseUpgrade(i);
      return;
    }
    if (g.state === 'shop') {
      if (k === 'escape' || k === 'enter') g.closeShop();
      const i = ['1', '2', '3', '4', '5', '6'].indexOf(k);
      if (i >= 0 && g.rogue.buy(i)) g.refreshShop();
      return;
    }
    if (k === 'p' || (k === 'escape' && !g.mapOn)) { g.togglePause(); return; }
    if (g.state === 'pause') return;
    if (k==='j') { g.rollPaper();return; }
    if (k==='k') { g.sendCranes();return; }
    if (k === ' ') {
      e.preventDefault();
      if (!lootHouse(g)) g.releaseLight();
    } else if (k === 'q') g.rogue.usePotion('heal');
    else if (k === 'e' && !lootHouse(g)) g.rogue.usePotion('swift');
    else if (k === 'f') g.rogue.usePotion('fury');
    else if (k === 'l') toggleLantern(g);
    else if (k === 'n') toggleNight(g);
    else if (k === 'm') toggleMusic(g);
    else if (k === 'v') cycleView(g);
    else if (k === 'tab') toggleMap(g);
    else if (k === 'escape') toggleMap(g, false);
  };
  const ku = (e) => g.keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const hide = () => {
    g.keys.clear();
    g.stick.release();
    // 对白本身在等玩家，切回窗口后必须能直接点下一句。
    if (g.state === 'play' && !g.story?.talk) g.togglePause();
  };
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', () => { g.hidden = true; hide(); });
  window.addEventListener('pageshow', () => { g.hidden = false; g.invalidated = true; });
  document.addEventListener('visibilitychange', () => {
    g.hidden = document.hidden;
    if (g.hidden) hide();
    else g.invalidated = true;
  });
  for(const [id,method] of [['roll-btn','rollPaper'],['crane-btn','sendCranes'],['light-btn','releaseLight']]){
    bindSkill(id,()=>{
      if(g.state==='play'&&!g.story?.talk&&!g.story?.entrance&&!g.story?.cut&&!g.story?.ending&&!g.story?.fallen)g[method]();
    });
  }
  for(const id of ['fold-btn','interrupt'])if($(id))bindSkill(id,()=>g.folds.press(id==='interrupt'));
  $('pause-btn').addEventListener('click', () => g.togglePause());
  $('resume-btn').addEventListener('click', () => g.togglePause());
  $('return-book').addEventListener('click', () => {if(g.state==='pause')g.returnToBook();});
  $('music-btn').addEventListener('click', () => {
    g.toggleMusic();
    $('music-btn').textContent = g.musicOn ? '关闭音乐' : '开启音乐';
  });

  // 摇杆负责走位（Joystick 自己处理 pointer/touch），这里只保留鼠标光标与缩放
  window.addEventListener('pointermove', (e) => {
    const c = $('cursor');
    if (c) c.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  window.addEventListener('wheel', (e) => {
    if(g.state==='profile')return;
    g.zoomTarget = clamp(g.zoomTarget + Math.sign(e.deltaY) * 0.08, 0.7, 1.45);
  }, { passive: true });

  $('retry-btn').addEventListener('click', () => g.restart());
  $('again-btn').addEventListener('click', () => g.nextLoop());
  $('again2-btn').addEventListener('click', () => g.restart());
  $('shop-close').addEventListener('click', () => g.closeShop());
  $('pot-heal').addEventListener('click', () => g.rogue.usePotion('heal'));
  $('pot-swift').addEventListener('click', () => g.rogue.usePotion('swift'));
  $('pot-fury').addEventListener('click', () => g.rogue.usePotion('fury'));
  $('loot-btn').addEventListener('click', () => lootHouse(g));
  $('talk-alt').addEventListener('click', () => g.nearNpc ? chooseStop(g.rogue,true) : lootHouse(g,true));
  $('ad-revive').addEventListener('click', () => {
    g.revive(true);
  });
  $('chapter-ad').addEventListener('click',()=>g.chapterBonus());
  $('ad-supply').addEventListener('click',()=>g.rescuePack());
  $('halve-revive').addEventListener('click', () => g.revive(false));
  $('reroll-ad').addEventListener('click', () => g.rerollUpgradeAd());
  $('blessing-bonus').addEventListener('click',()=>g.story?.watchBlessing('blessing'));
}

export function toggleMap(g, on) {
  g.mapOn = on === undefined ? !g.mapOn : on;
  $('map').classList.toggle('on', g.mapOn);
  if (g.mapOn) g.drawMap();
}

export function toggleNight(g) {
  g.nightMode = !g.nightMode;
  g.world.nightTarget = g.nightMode ? 1 : 0;
  g.nightHold = 45; // 手动切换后 45 秒内不自动变
  g.toast(g.nightMode ? '夜幕降临' : '天亮了');
}

export function toggleMusic(g) {
  g.musicOn = !g.musicOn;
  g.toast(g.musicOn ? '音乐：开' : '音乐：关');
  if (!g.musicOn) g.stopMusic();
  else if (g.state === 'play') g.startMusic();
}

export function cycleView(g) {
  g.view = (g.view + 1) % 3;
  g.toast(['视角：远', '视角：中', '视角：近'][g.view]);
}

export function toggleLantern(g) {
  const p = g.player;
  if (g.lanterns.length >= 6) g.lanterns.shift();
  g.lanterns.push({ x: p.x + Math.sin(p.rot) * 0.9, z: p.z + Math.cos(p.rot) * 0.9 });
  g.sfx('pop');
  g.confetti.burst(p.x, 0.6, p.z, 6, ['#ffc45a', '#ffe6b8'], 2, 0.8);
  g.toast(`挂上灯笼（${g.lanterns.length}/6）`);
  g.updateHud();
}

// 实际渲染出来的屋子才可交互。回收地图块后仍按坐标记住已搜过的地点。
function houseKey(pr) { return pr.x.toFixed(2)+','+pr.z.toFixed(2); }

export function scanHouse(g) {
  const r=g.rogue,p=g.player,s=r.stop && (g.world.local||r.stop);
  let best=null,npc=null,bd=2.65;
  const fold=g.folds.target();
  if(g.conversation && (s?.npc!==g.conversation.npc || Math.hypot(p.x-s.npc.x,p.z-s.npc.z)>4.6))g.conversation=null;
  if (g.state==='play' && r.stage==='explore' && s && !fold) {
    if(g.conversation || !s.npc.choice && Math.hypot(p.x-s.npc.x,p.z-s.npc.z)<3.7)npc=s.npc;
    const fixed=s.shrine;
    if(!fixed.looted && Math.hypot(p.x-fixed.x,p.z-fixed.z)<3.5)best=fixed;
    if(!npc && !best)for (const t of g.world.list) {
      if(t.dist>5 || !t.props.length)continue;
      for(const pr of t.props){
        if(pr.kind!=='house' || !pr.visible || pr.looted)continue;
        const d=Math.hypot(pr.x-p.x,pr.z-p.z);
        if(d<bd && !r.lootedHouses.has(houseKey(pr))) {best=pr;bd=d;}
      }
    }
  }
  g.nearHouse=npc?null:best;
  g.nearNpc=npc;
  const el=$('brief'),btn=$('loot-btn'),alt=$('talk-alt');
  g.atBridge=fold?.kind==='bridge';
  g.atStone=!!(g.state==='play' && r.stage==='explore' && r.stele && !r.stele.kind && Math.hypot(p.x-r.stele.x,p.z-r.stele.z)<3.6);
  g.letterReward=!!(g.state==='play'&&r.stage==='explore'&&r.unread.length&&!r.guard&&!npc&&!best&&r.stop?.depart);
  const mode=fold?'':g.letterReward?'sign':g.atStone?'sign':npc?'talk':best?'house':(g.state==='play' && $('letter').classList.contains('on'))?'letter':'';
  const reply=npc&&g.conversation;
  const title=reply?npc.name+' · '+reply.reward:g.letterReward?r.unread[0].chapter+' · 家书落在你手心':g.atStone?r.zone.chapter+' · '+r.zone.bossName:npc?npc.name+(npc.delivery?' · 异兽来信':' · 驿路奇遇'):best?(best.name||'驿舍')+' · 选一处搜寻':
    mode?$('letter-meta').textContent:'';
  const extra=s?.index===0?'过了桥，循着风铃去找两枚铜铃。听泉河里只有白石能落脚，慢慢走，你会听见阿笺的曲子。':
    s?.index===1?'苔径尽头有只信鸟。跟着它，走到渡口两盏岸灯跟前。灯都亮了，去水边，竹筏就来接你。':
    '路上遇见青色纸鹤，记得跟紧些。它会停下三次，最后一站藏着一封信。';
  const body=reply?(reply.page===1?reply.reply:extra):g.letterReward?'可继续探索，稍后从行程拆信。':g.atStone?'唤醒墨主将升起结界，可稍后回来。':npc?npc.ask:best?'柜里有药香，桌上压着一封信。':mode?$('letter-body').textContent:'';
  if(npc&&g.speech?.body!==body)g.speech={body,next:g.time,n:0};
  if(!npc)g.speech=null;
  if(g.speech&&g.time>=g.speech.next){
    const v=g.speech,i=v.n++;
    if(i<Math.min(19,Math.ceil(body.length*.65))){
      g.audio.play(i%4===3?'reply':'voice',(s.index%2?1.18:.89)*[1,1.12,.94,1.07,1.16,.91][i%6]);
      v.next=g.time+([2,6].includes(i%7)?.25:.122);
    }else v.next=Infinity;
  }
  const key=mode?mode+title+body+window.innerWidth+','+window.innerHeight:'';
  if(g.briefKey===key)return;
  g.briefKey=key;
  Object.assign(el.dataset,{mode,title,body});
  document.body.classList.toggle('talking',!!npc);
  el.classList.toggle('on',!!mode);
  document.body.classList.toggle('reading',!!mode);
  btn.classList.toggle('on',!!npc||!!best||g.atStone||g.letterReward);
  alt.classList.toggle('on',!reply && (!!npc||!!best));
  if(!mode)return;
  btn.textContent=reply?(reply.page===1?'再听一句 ›':'谢谢，出发'):g.letterReward?'拆信选牌':g.atStone?'唤醒墨主':npc?npc.a:'开药柜';
  alt.textContent=reply?'':npc?npc.b:best?'读旧信':'';
  if(window.__PT_MOBILE__)return;
  const w=window.innerWidth,dpr=Math.min(2,window.devicePixelRatio||1);
  el.style.bottom=npc?(w>=800?Math.max(95,window.innerHeight*.53-222)+'px':'max(8px, var(--safe-b))'):'';
  el.width=w*dpr; el.height=222*dpr;
  const ctx=el.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const offset=window.innerHeight-222-(parseFloat(getComputedStyle(el).bottom)||0);
  drawBrief(ctx,w,222,0,$,(b,x,y,width,height)=>{
    Object.assign(b.style,{left:x+'px',top:(y+offset)+'px',width:width+'px',height:height+'px'});
  });
}

export function lootHouse(g,mail=false) {
  if(g.folds.press())return true;

  if(g.letterReward){g.rogue.readReward();return true;}
  if(g.atStone && g.rogue.stele && Math.hypot(g.player.x-g.rogue.stele.x,g.player.z-g.rogue.stele.z)<3.6)return g.rogue.activateStele();
  if(g.nearNpc && g.conversation){
    if(++g.conversation.page>2)g.conversation=null;
    g.scanHouse();return true;
  }
  if(g.nearNpc) { chooseStop(g.rogue,false); return true; }
  const pr = g.nearHouse, r=g.rogue;
  if(g.state!=='play'||r.stage!=='explore')return false;
  if(!pr || pr.looted || Math.hypot(pr.x-g.player.x,pr.z-g.player.z)>3.6)return false;
  g.rogue.lootedHouses.add(houseKey(pr));
  pr.looted = true;
  const gold = mail?30:12;
  g.rogue.addGold(gold);
  let extra = '';
  if (!mail) {
    g.rogue.addPotion('heal');
    extra += ' · 回血药';
  }
  if (Math.random() < 0.35) {
    g.rogue.equipItem(rollItem(g.world.local?.index??g.rogue.zoneIndex, 0.3));
    extra += ' +装备';
  }
  g.confetti.burst(pr.x, 0.8, pr.z, 14, ['#d9a441', '#fbf6ea', '#ffc45a'], 4, 1);
  g.sfx('pick');
  g.fx.wave(pr.x,pr.z,1.65);
  g.toast(`${pr.name||'驿舍'} · ${gold} 金${extra}`);
  const clue = g.world.local===r.stop?r.addClue():null;
  g.showLetter(mail?(clue||'信里是一张旧船票。背面有妹妹歪斜的签名。'):'桌上的药方写着，纸灯一盏，归人两个。',(pr.name||'驿舍')+' · '+gold+' 金'+extra);
  g.nearHouse = null;
  const btn = $('loot-btn');
  if (btn) btn.classList.remove('on');
  g.updateHud();
  return true;
}
