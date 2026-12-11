// 网页 DOM HUD：血点/波次/芯片/药水/Boss 条/小地图/边缘指示。
// 微信端由 platform/wx/hud.js 的 Canvas 兼容层接管同名元素，本模块只操作 document 抽象。
import * as THREE from 'three';
import { TILE, PLAYER } from './config.js';
import { clamp, TAU, fmtTime } from './util.js';
import { BIOMES } from './world.js';
import { UPGRADES } from './upgrades.js';
import { SLOTS, SLOT_NAME, RARITY, POTIONS, itemStatLine } from './gear.js';
import { BUILD } from './build.js';

const $ = (id) => document.getElementById(id);

export function buildHud(g) {
  const bar = $('hp');
  bar.innerHTML = '';
  const max = g.rogue ? g.rogue.stats.maxHp : PLAYER.maxHp;
  for (let i = 0; i < max; i++) bar.appendChild(document.createElement('i'));
  $('build').textContent = `模型：${BUILD.model} · 模型用时：${fmtTime(BUILD.usedMs / 1000)}`;
  if (BUILD.startedAt) {
    const d = new Date(BUILD.startedAt);
    $('build').title = `模型开始时间：${d.toLocaleString('zh-CN', { hour12: false })}`;
  }
  updateHud(g);
}

export function updateHud(g) {
  if (!g.rogue) return; // 构造函数里 Rogue 还没挂上
  const st = g.rogue.stats;
  const hearts = $('hp').children;
  for (let i = 0; i < hearts.length; i++) hearts[i].className = i < g.player.hp ? 'on' : '';
  $('hp').setAttribute('aria-label', `生命 ${g.player.hp}/${st.maxHp}`);

  const z = g.rogue.zone;
  const zi = $('zone');
  if (zi) {
    zi.textContent = `${g.rogue.zoneIndex + 1}/${5} · ${z.name}`;
    zi.style.setProperty('--zc', z.accent || '#d9a441');
  }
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
  if (co) co.textContent = `X ${Math.round(g.player.x / TILE)} · Z ${Math.round(g.player.z / TILE)}`;

  const ups = $('upgrade-chips');
  if (ups) {
    const entries = Object.entries(g.rogue.taken).filter(([, n]) => n > 0);
    ups.innerHTML = entries.map(([id, n]) => {
      const u = UPGRADES.find((x) => x.id === id);
      return u ? `<span class="chip" title="${u.name}：${u.desc}">${u.icon}${n > 1 ? `<b>${n}</b>` : ''}</span>` : '';
    }).join('');
  }

  $('bossbar').classList.toggle('on', !!g.boss && !g.boss.dead);
  if (g.boss) {
    $('bossfill').style.width = `${clamp(g.boss.hp / g.boss.maxHp, 0, 1) * 100}%`;
    $('bossname').textContent = `${z.bossName} · 阶段 ${g.boss.phase >= 2 ? 2 : 1}/2`;
  }

  // 金币 / 装备 / 药水 / 昼夜
  const gd = $('gold');
  if (gd) gd.textContent = `◉ ${g.rogue.gold}`;
  const gc = $('gear-chips');
  if (gc) {
    const icons = { weapon: '✎', armor: '▭', boots: '➤', charm: '❖' };
    gc.innerHTML = SLOTS.map((slot) => {
      const it = g.rogue.equipped[slot];
      if (!it) return `<span class="chip gear empty" title="${SLOT_NAME[slot]}：空">${icons[slot]}</span>`;
      return `<span class="chip gear" style="--rc:${RARITY[it.rarity].color}" title="${RARITY[it.rarity].name}·${it.name}：${itemStatLine(it)}">${icons[slot]}</span>`;
    }).join('');
  }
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

  // 竖屏：Boss 条跟着左侧 HUD 的高度走，避免升级/装备芯片变多后压到一起
  if (window.innerHeight > window.innerWidth) {
    const hl = $('hud-left');
    const bb = $('bossbar');
    if (hl && bb) bb.style.top = `${hl.offsetTop + hl.offsetHeight + 10}px`;
  }
}

export function setHint(g, text, sticky = false) {
  const h = $('hint');
  h.innerHTML = text;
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
  const r = g.rogue;
  let tx = 0;
  let tz = 0;
  let label = '';
  if (r && r.stage === 'explore' && r.stele) {
    tx = r.stele.x;
    tz = r.stele.z;
    label = '石碑';
  } else if (g.boss && !g.boss.dead) {
    tx = g.boss.x;
    tz = g.boss.z;
    label = 'Boss';
  } else {
    hide();
    return;
  }
  const v = (g._pv || (g._pv = new THREE.Vector3())).set(tx, 0.9, tz).project(g.camera);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const behind = v.z > 1;
  let dx = v.x;
  let dy = -v.y;
  if (behind) {
    dx = -dx;
    dy = -dy;
  }
  if (!behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.88) {
    hide();
    return;
  }
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) dy = 1;
  const ang = Math.atan2(dy, dx);
  const cs = Math.abs(Math.cos(ang));
  const sn = Math.abs(Math.sin(ang));
  const mx = W / 2 - 46;
  const my = H / 2 - 62;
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