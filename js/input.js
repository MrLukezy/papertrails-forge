import { initRanks } from './rank.js';
// 输入绑定 + 视角/昼夜/音乐/灯笼开关 + 房子搜刮交互。
import { initJournal } from './journal.js';
import { chooseStop,FOLD_SECONDS } from './expedition.js';
import { drawBrief } from './panel.js';
import { clamp } from './util.js';
import { rollItem } from './gear.js';


const $ = (id) => document.getElementById(id);

export function bindInput(g) {
  initJournal(g);
  initRanks(g);
  const kd = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if(g.state==='rank'){if(k==='escape')g.closeRank();return;}
    if(g.state==='journal'){if(k==='escape')g.closeBook();return;}
    if (g.state === 'title') {
      g.book.key(e,k);
      return;
    }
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
    else if (k === 'e') g.rogue.usePotion('swift');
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
    if (g.state === 'play') g.togglePause();
  };
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', () => { g.hidden = true; hide(); });
  window.addEventListener('pageshow', () => { g.hidden = false; g.invalidated = true; });
  document.addEventListener('visibilitychange', () => {
    g.hidden = document.hidden;
    if (g.hidden) hide();
    else g.invalidated = true;
  });
  $('roll-btn').addEventListener('click',()=>g.rollPaper());
  $('crane-btn').addEventListener('click',()=>g.sendCranes());
  $('light-btn').addEventListener('click', () => g.releaseLight());
  $('pause-btn').addEventListener('click', () => g.togglePause());
  $('resume-btn').addEventListener('click', () => g.togglePause());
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
  if (g.state==='play' && r.stage==='explore' && s) {
    if(!s.npc.choice && Math.hypot(p.x-s.npc.x,p.z-s.npc.z)<3.7)npc=s.npc;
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
  const bridge=s?.bridge;
  g.atBridge=!!(g.state==='play' && r.stage==='explore' && bridge && !bridge.open &&
    Math.abs(p.x-bridge.x)<5 && Math.abs(p.z-bridge.z)<6);
  g.atStone=!!(g.state==='play' && r.stage==='explore' && r.stele && Math.hypot(p.x-r.stele.x,p.z-r.stele.z)<3.6);
  g.letterReward=!!(g.state==='play'&&r.stage==='explore'&&r.unread.length&&!r.guard&&!npc&&!best&&r.stop?.depart);
  const mode=g.atBridge?'sign':g.letterReward?'sign':g.atStone?'sign':npc?'talk':best?'house':(g.state==='play' && $('letter').classList.contains('on'))?'letter':'';
  const title=g.atBridge?'河岸 · 一座折起来的桥':g.letterReward?r.unread[0].chapter+' · 家书落在你手心':g.atStone?r.zone.chapter+' · '+r.zone.bossName:npc?npc.name+(npc.delivery?' · 异兽来信':' · 驿路奇遇'):best?(best.name||'驿舍')+' · 选一处搜寻':
    mode?$('letter-meta').textContent:'';
  const body=g.atBridge?'让灯光沿折痕铺向对岸。':g.letterReward?'可继续探索，稍后从行程拆信。':g.atStone?(r.firstTrail?'赶走墨怪，帮守钟熊拧紧发条。':'唤醒墨主将升起结界，可稍后回来。'):npc?npc.ask:best?'柜里有药香，桌上压着一封信。':mode?$('letter-body').textContent:'';
  const key=mode?mode+title+body+window.innerWidth+','+window.innerHeight:'';
  if(g.briefKey===key)return;
  g.briefKey=key;
  Object.assign(el.dataset,{mode,title,body});
  el.classList.toggle('on',!!mode);
  document.body.classList.toggle('reading',!!mode);
  btn.classList.toggle('on',!!npc||!!best||g.atBridge||g.atStone||g.letterReward);
  alt.classList.toggle('on',!!npc||!!best);
  if(!mode)return;
  btn.textContent=g.atBridge?'展开纸桥':g.letterReward?'拆信选牌':g.atStone?(r.firstTrail?'敲响钟楼':'唤醒墨主'):npc?npc.a:'开药柜';
  alt.textContent=npc?npc.b:best?'读旧信':'';
  if(window.__PT_MOBILE__)return;
  const w=window.innerWidth,dpr=Math.min(2,window.devicePixelRatio||1);
  el.width=w*dpr; el.height=222*dpr;
  const ctx=el.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const offset=window.innerHeight-222-(parseFloat(getComputedStyle(el).bottom)||0);
  drawBrief(ctx,w,222,0,$,(b,x,y,width,height)=>{
    Object.assign(b.style,{left:x+'px',top:(y+offset)+'px',width:width+'px',height:height+'px'});
  });
}

export function lootHouse(g,mail=false) {
  if(g.atBridge){
    const b=g.world.local?.bridge,p=g.player;
    if(!b||b.open||g.state!=='play'||g.rogue.stage!=='explore'||Math.abs(p.x-b.x)>=5||Math.abs(p.z-b.z)>=6)return false;
    b.open=true;b.opening=FOLD_SECONDS;
    p.hp=Math.min(g.rogue.stats.maxHp,p.hp+1);
    g.sfx('bell');
    g.fx.wave(b.x,b.z+2.5,2.4,0xffc451);
    g.confetti.burst(b.x,.7,b.z+2.5,18,['#ffecc9','#ff9933','#ffffcf'],4);
    g.showLetter('河那头，守钟熊还在等我。哥，听见钟声，大家就能回家了。','阿笺 · 留在桥上的字');
    g.scanHouse();g.updateHud();
    return true;
  }
  if(g.letterReward){g.rogue.readReward();return true;}
  if(g.atStone && g.rogue.stele && Math.hypot(g.player.x-g.rogue.stele.x,g.player.z-g.rogue.stele.z)<3.6)return g.rogue.activateStele();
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
