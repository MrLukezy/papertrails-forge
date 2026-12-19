// 网页 DOM HUD：血点/波次/芯片/药水/Boss 条/小地图/边缘指示。
// 微信端由 platform/wx/hud.js 的 Canvas 兼容层接管同名元素，本模块只操作 document 抽象。
import * as THREE from 'three';
import { TILE, PLAYER } from './config.js';
import { clamp, TAU } from './util.js';
import { BIOMES } from './world.js';
import { PATHS, points } from './upgrades.js';
import { ZONES } from './zones.js';
import { ROLL_CD,CRANE_CD } from './actions.js';
import { drawHeader, drawControls } from './panel.js';
import { POTIONS } from './gear.js';

const $ = (id) => document.getElementById(id);

export function buildHud(g) {
  const bar = $('hp');
  bar.innerHTML = '';
  const max = g.rogue ? g.rogue.stats.maxHp : PLAYER.maxHp;
  for (let i = 0; i < max; i++) bar.appendChild(document.createElement('i'));
  $('build').textContent = '拾灯记  ·  十折家书';
  if (!window.__PT_MOBILE__) makeWebPanels(g);
  updateHud(g);
}

// 两块小画布分别缓存状态栏和操作区。保留原生按钮的触摸、键盘和可访问名称。
function makeWebPanels(g){
  const head=$('panel-top'),foot=$('panel-bottom');
  const bind=(b,x,y,w,h)=>{
    b.style.left=x+'px';
    b.style.top=y+'px';
    b.style.width=w+'px';
    b.style.height=h+'px';
  };
  let top,bottom,w,h,headerKey,controlsKey;
  const fit=()=>{
    w=window.innerWidth;h=window.innerHeight;
    const style=getComputedStyle(head);
    top=parseFloat(style.paddingTop)||0;
    bottom=parseFloat(getComputedStyle(foot).paddingBottom)||0;
    const scale=Math.min(2,window.devicePixelRatio||1);
    for(const cv of [head,foot]) {
      cv.width=Math.round(w*scale);cv.height=Math.round((cv===foot?232:160)*scale);
      cv.getContext('2d').setTransform(scale,0,0,scale,0,0);
    }
    headerKey=controlsKey='';
    if(g.paintPanels)g.paintPanels();
  };
  g.paintPanels=()=>{
    const r=g.rogue;
    const k=[g.story?.page,g.story?.warning?.visible,g.story?.page&&$('foe-life').hidden,$('route-btn').className,$('route-btn').textContent,g.player.hp,r.stats.maxHp,r.gold,r.xp,r.level,$('zone').textContent,$('wave').textContent,$('bossname').textContent,
      g.boss?.hp,g.boss?.posture,g.rogue.guard?.hp,$('hp').style.getPropertyValue('--bar-state'),$('chain').textContent,$('upgrade-chips').textContent].join('|');
    if (headerKey!==k){
      const c=head.getContext('2d');
      c.clearRect(0,0,w,160);
      drawHeader(c,w,0,$,(b,x,y,bw,bh)=>bind(b,x,y+top,bw,bh));
      headerKey=k;
    }
    const fold=$('fold-btn');
    const ck=[g.story?.page,g.story?.page&&$('chain').textContent,g.story?.sheltered,g.story?.skillGuide,g.story?.skillPhase,fold.textContent,fold.dataset.ticks,$('brief').className,Math.ceil(g.rollCd*4),Math.ceil(g.craneCd*4),Math.ceil(g.lightCd*4),r.potions.heal,r.potions.swift,r.potions.fury,Math.ceil(r.buffs.fury),Math.ceil(r.buffs.swift)].join('|');
    if (controlsKey!==ck){
      const c=foot.getContext('2d');
      c.clearRect(0,0,w,232);
      drawControls(c,w,232,0,$,(b,x,y,bw,bh)=>bind(b,x,y+h-232-bottom,bw,bh));
      controlsKey=ck;
    }
  };
  fit();
  window.addEventListener('resize',fit);
}

export function updateHud(g) {
  if (!g.rogue) return; // 构造函数里 Rogue 还没挂上
  const st = g.rogue.stats;
  const sheltered=!!g.story?.sheltered;
  const prompt=sheltered?null:g.story?.skillGuide;
  for(const action of ['roll','light','crane']){
    const btn=$(action+'-btn');
    if(btn.classList.contains('learn')!==(prompt===action))btn.classList.toggle('learn',prompt===action);
    if(prompt===action&&btn.guidePhase!==g.story.skillPhase){
      btn.guidePhase=g.story.skillPhase;
      if(window.__PT_MOBILE__)window.__PT_LANTERN__?.dirty();
    }
  }
  if($('light-btn').hidden!==sheltered)$('light-btn').hidden=$('crane-btn').hidden=sheltered;
  for(const [id,seconds,total] of [['roll-btn',g.rollCd||0,ROLL_CD],['crane-btn',g.craneCd||0,CRANE_CD]]){
    const button=$(id), ticks=Math.ceil(seconds*4);
    button.textContent=ticks?String(Math.ceil(seconds)):'';
    button.classList.toggle('cool',ticks>0);
    button.style.setProperty('--ready',String(1-ticks/(4*total)));
  }
  const cd=Math.ceil(g.lightCd);
  const skill=$('light-btn');
  const label = cd ? String(cd) : '燃灯';
  if (skill.textContent!==label) skill.textContent=label;
  skill.classList.toggle('cool',cd>0);
  skill.style.setProperty('--ready',String(Math.max(0,1-Math.ceil(g.lightCd*4)/(4*st.sealCd))));
  const chain=$('chain');
  const combo = g.chainT>0 && g.chain>=3 ? g.chain+' 连破' : '';
  if (chain.textContent!==combo) chain.textContent=combo;
  const hearts = $('hp').children;
  for (let i = 0; i < hearts.length; i++) hearts[i].className = i < g.player.hp ? 'on' : '';
  $('hp').setAttribute('aria-label', `生命 ${g.player.hp}/${st.maxHp}`);

  const local=g.world.local;
  $('hp').style.setProperty('--bar-state',[Math.round(Math.max(g.player.hp,g.delayedHp||0)*10),+(g.healthFlash>0),+(g.wardFlash>0),g.rogue.stats.ward?g.rogue.wardT>0?1:2:0].join(','));
  const z = local?ZONES[local.index]:g.rogue.zone;
  const zi = $('zone');
  if (zi) {
    zi.textContent = `${(local?.index??g.rogue.zoneIndex) + 1}/${ZONES.length} · ${z.name}${local ? " · "+local.weather : ""}`;

  }
  const route=$('route-btn');
  route.classList.toggle('on',!!g.rogue.stop);
  if(g.rogue.stop)route.textContent=g.rogue.unread.length?'新信':g.rogue.stop.detour?'支线':g.rogue.stop.depart?'出发':'行程';
  const prog = $('wave');
  if (prog) prog.textContent = g.rogue.stage === 'gate' ? '纸门已开 · 走进去' : g.rogue.progress;
  const lv = $('level');
  if (lv) lv.textContent = `Lv.${g.rogue.level}`;
  const xp = $('xpfill');
  if (xp) xp.style.width = `${clamp(g.rogue.xp / g.rogue.xpMax, 0, 1) * 100}%`;
  const info = $('kills');
  if (info) info.textContent = `击败 ${g.kills} · 第 ${g.loop} 周目`;
  const bi = $('biome');
  if (bi) bi.textContent = z.name;
  const co = $('coords');
  if (co && !window.__PT_MOBILE__) co.textContent = `X ${Math.round(g.player.x / TILE)} · Z ${Math.round(g.player.z / TILE)}`;

  if (g.hudTaken !== g.rogue.stats) {
    g.hudTaken = g.rogue.stats;
    $('upgrade-chips').textContent = PATHS.map(p => {
      const n = points(p,g.rogue.taken);
      return n ? p.name + n : '';
    }).filter(Boolean).sort((a,b)=>Number(b.slice(2))-Number(a.slice(2))).slice(0,2).join(' · ');
  }

  const guard=g.rogue.guard;
  $('bossbar').classList.toggle('on', !!guard || !!g.boss && !g.boss.dead);
  if(guard){
    $('bossfill').style.setProperty('--pressure','0%');
    $('bossfill').style.width=100*guard.hp/guard.maxHp+'%';
    $('bossname').textContent=guard.name+' · 距脱战 '+Math.max(0,Math.ceil(14-Math.hypot(g.player.x-guard.den.x,g.player.z-guard.den.z)))+' 步';
  }
  if (g.boss) {
    $('bossfill').style.setProperty('--pressure',(g.boss.posture||0)+'%');
    $('bossfill').style.width = `${clamp(g.boss.hp / g.boss.maxHp, 0, 1) * 100}%`;
    $('bossname').textContent = `${z.bossName}  ${g.boss.phase}/${g.boss.phases}   ${g.boss.cue}`;
  }

  // 金币 / 装备 / 药水 / 昼夜
  const gd = $('gold');
  if (gd) gd.textContent = `◉ ${g.rogue.gold}`;
  for (const kind of ['heal', 'swift', 'fury']) {
    const b = $('pot-' + kind);
    if (!b) continue;
    const n = g.rogue.potions[kind] || 0;
    b.querySelector('em').textContent = n;
    b.classList.toggle('empty', n <= 0);
    const buff = g.rogue.buffs[kind] || 0;
    b.classList.toggle('active', buff > 0);
    b.querySelector('i').textContent = buff > 0 ? `${Math.ceil(buff)}s` : POTIONS[kind].key;
  }
  const dn = $('daynight');
  if (dn) dn.textContent = g.world.night > 0.5 ? '☾' : '☀';

  if(g.story?.page||window.__PT_MOBILE__&&g.story){
    zi.textContent=g.story.head.querySelector('b').textContent;
    prog.textContent=g.story.head.querySelector('p').textContent||'跟随流萤';
    if(!g.story.page)zi.textContent=g.story.t<g.story.healT?'阿绫 · 吸血 +1':'序章 · 阿绫 · 吸血';
  }
  g.paintPanels?.();
}

export function setHint(g, text, sticky = false) {
  const h = $('hint');
  h.textContent = text;
  h.classList.add('on');
  clearTimeout(g.hintTimer);
  if (!sticky) g.hintTimer = setTimeout(() => h.classList.remove('on'), 9000);
}

export function banner(g, title, sub = '', dur = 2.4) {
  $('banner-title').textContent = title;
  $('banner-sub').textContent = sub;
  $('banner').classList.add('on');
  g.bannerT = dur;
}

export function toast(g, text) {
  const p = $('prompt');
  p.textContent = text;
  // 重新触发入场动效：同一条提示连续更新时也能看见变化。
  p.classList.remove('on');
  void p.offsetWidth;
  p.classList.add('on');
  clearTimeout(g.toastTimer);
  g.toastTimer = setTimeout(() => p.classList.remove('on'), 1800);
}

export function showTitle(g) {
  $('title').classList.add('on');
  $('death').classList.remove('on');
  $('win').classList.remove('on');
}

export function drawMap(g) {
  const cv = $('mapcv');
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const scale = 5;
  const cx = Math.round(g.player.x / TILE);
  const cz = Math.round(g.player.z / TILE);
  for (const [k, biome] of g.world.explored) {
    const tx = Math.floor(k / 65536) - 32768;
    const tz = (k % 65536) - 32768;
    const sx = W / 2 + (tx - cx) * scale;
    const sz = H / 2 + (tz - cz) * scale;
    if (sx < -6 || sz < -6 || sx > W + 6 || sz > H + 6) continue;
    ctx.fillStyle = BIOMES[biome].map;
    ctx.fillRect(sx - scale / 2, sz - scale / 2, scale - 0.5, scale - 0.5);
  }
  for (const e of g.enemies) {
    if (e.dead) continue;
    const sx = W / 2 + (e.x / TILE - cx) * scale;
    const sz = H / 2 + (e.z / TILE - cz) * scale;
    ctx.fillStyle = e.kind === 'boss' ? '#c8552a' : '#2a2740';
    const r = e.kind === 'boss' ? 5 : 2.5;
    ctx.beginPath();
    ctx.arc(sx, sz, r, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffc45a';
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5a3a28';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** 屏幕边缘的目标指示：纸门或 Boss 跑出画面时指个方向 */
export function updatePointer(g) {
  const el = $('pointer');
  if (!el) return;
  // 节流：位置/角度/标签没变就不写 style/class，避免 HUD 每帧重绘上传
  const hide = () => {
    if (g._ptrKey !== 'off') { el.classList.remove('on'); g._ptrKey = 'off'; }
  };
  if(g.nearNpc || g.ferry){hide();return;}
  const r = g.rogue;
  let tx = 0;
  let tz = 0;
  let label = '';
  if (r && (r.stage==='clear' && r.portal || r.stage === 'explore' && r.stele)) {
    const goal=r.guard||r.goal;
    if(!goal || goal===g.folds.current){hide();return;}
    tx = goal.x;
    tz = goal.z;
    label = goal.name;
  } else if (g.boss && !g.boss.dead) {
    tx = g.boss.x;
    tz = g.boss.z;
    label = g.boss.name;
  } else {
    hide();
    return;
  }
  const v = (g._pv || (g._pv = new THREE.Vector3())).set(tx, 0.9, tz).applyMatrix4(g.camera.matrixWorldInverse);
  // 远处的目标也可能投影到远裁剪面之外，只有相机背后的目标才需要反向。
  const behind = v.z >= 0;
  v.applyMatrix4(g.camera.projectionMatrix);
  const W = window.innerWidth;
  const H = window.innerHeight;
  let dx = v.x;
  let dy = -v.y;
  if (behind) {
    dx = -dx;
    dy = -dy;
  }
  if (!behind && Math.abs(v.x) < .79 && v.y < 1-2*((window.__PT_TOP__||12)+133)/H && v.y > -1+2*190/H) {
    hide();
    return;
  }
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) dy = 1;
  const ang = Math.atan2(dy, dx);
  const cs = Math.abs(Math.cos(ang));
  const sn = Math.abs(Math.sin(ang));
  const mx = W / 2 - 46;
  const my = H / 2 - Math.min(154, H * 0.24);
  const rad = Math.min(cs > 1e-4 ? mx / cs : 1e9, sn > 1e-4 ? my / sn : 1e9);
  const nx = Math.round(W / 2 + Math.cos(ang) * rad);
  const ny = Math.round(H / 2 + Math.sin(ang) * rad);
  const na = Math.round((ang + Math.PI / 2) * 20) / 20;
  const key = `${label}|${nx}|${ny}|${na}`;
  if (g._ptrKey === key) return;
  g._ptrKey = key;
  el.classList.add('on');
  el.style.left = `${nx}px`;
  el.style.top = `${ny}px`;
  const arrow = el.firstElementChild;
  if (arrow) arrow.style.transform = `rotate(${na}rad)`;
  const cap = el.lastElementChild;
  if (cap && cap.textContent !== label) cap.textContent = label;
}
