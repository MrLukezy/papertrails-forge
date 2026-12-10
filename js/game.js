// 主循环：摇杆走位、自动攻击、区域推进、肉鸽升级、HUD、音效
import * as THREE from 'three';
import { TILE, PLAYER, C, R_REVEAL } from './config.js';
import { clamp, lerp, damp, angleDamp, TAU, rng, fmtTime } from './util.js';
import { World, BIOMES } from './world.js';
import { makePlayer, Enemy, Confetti, Bullets, Slashes, Pickups, ENEMY } from './actors.js';
import { paperMat, makeGlowTexture, P, part, merge, paint } from './geo.js';
import { Shots } from './shots.js';
import { Joystick } from './joystick.js';
import { Rogue } from './rogue.js';
import { UPGRADES } from './upgrades.js';
import { RARITY, SLOT_NAME, SLOTS, POTIONS, itemStatLine, rollItem } from './gear.js';
import { BUILD } from './build.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const NUM = (k, d) => (params.has(k) ? Number(params.get(k)) : d);

export { BUILD };

/** 地上的墨迹毒圈：踩上去持续掉血 */
class Pools {
  constructor(scene) {
    this.scene = scene;
    this.geo = new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2);
    this.list = [];
  }

  spawn(x, z, r, life = 3.2) {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: '#3a3152', transparent: true, opacity: 0.42, depthWrite: false }));
    m.position.set(x, 0.06, z);
    m.scale.setScalar(r);
    m.renderOrder = 3;
    this.scene.add(m);
    this.list.push({ mesh: m, x, z, r, life, max: life, tick: 0 });
  }

  update(dt, game) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.mesh.material.opacity = 0.18 + 0.26 * Math.max(0, p.life / p.max);
      p.mesh.scale.setScalar(p.r * (0.6 + 0.4 * Math.min(1, (p.max - p.life) * 3)));
      const pl = game.player;
      if (Math.hypot(pl.x - p.x, pl.z - p.z) < p.r) {
        p.tick -= dt;
        if (p.tick <= 0) { p.tick = 0.6; game.hurtPlayer(1, 'pool'); }
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.list.splice(i, 1);
      }
    }
  }

  clear() {
    for (const p of this.list) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.list.length = 0;
  }
}

class Game {
  constructor() {
    this.canvas = $('atlas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.bgDay = new THREE.Color('#1c130d');
    this.bgNight = new THREE.Color('#0b0a1c');
    this.sunDay = new THREE.Color('#ffe9cc');
    this.sunNight = new THREE.Color('#93a7e6');
    this.hemiDay = new THREE.Color('#fff3dc');
    this.hemiNight = new THREE.Color('#46557f');
    this.groundDay = new THREE.Color('#5a3a28');
    this.groundNight = new THREE.Color('#1c2030');
    this.scene.background = this.bgDay.clone();
    this.scene.fog = new THREE.Fog('#1c130d', 22, 54);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 90);
    this.camPos = new THREE.Vector3(0, 11, 11);
    this.camLook = new THREE.Vector3();
    this.zoom = 1;
    this.zoomTarget = 1;
    this.view = 0;

    // 灯光
    this.hemi = new THREE.HemisphereLight('#fff3dc', '#5a3a28', 1.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe9cc', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -17;
    sc.right = 17;
    sc.top = 17;
    sc.bottom = -17;
    sc.near = 1;
    sc.far = 60;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.lamp = new THREE.PointLight('#ffc45a', 0, 9, 1.6);
    this.scene.add(this.lamp);

    // 世界与实体
    this.world = new World(this.scene);
    this.world.onPop = (t) => this.onTilePop(t);
    this.playerGroup = makePlayer();
    this.scene.add(this.playerGroup);
    this.confetti = new Confetti(this.scene);
    this.bullets = new Bullets(this.scene);
    this.slashes = new Slashes(this.scene);
    this.pickups = new Pickups(this.scene);
    this.enemies = [];
    this.lanterns = [];
    this.glowTex = makeGlowTexture();

    // Boss 预警贴花
    this.telegraph = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: '#c8552a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    this.telegraph.rotation.x = -Math.PI / 2;
    this.telegraph.visible = false;
    this.telegraph.renderOrder = 5;
    this.scene.add(this.telegraph);
    this.teleT = 0;
    this.teleDur = 0;
    this.teleMode = '';

    // 玩家状态
    this.player = { x: 0, z: 0, rot: 0, hp: PLAYER.maxHp, inv: 0, attackT: 0, swing: 0, moving: false, run: false, bob: 0, dead: false };
    this._n = { nx: 0, nz: 0 };
    this.input = { up: 0, right: 0, run: false, slow: false, ax: 0, az: 0, target: null };
    this.keys = new Set();

    // 流程状态
    this.state = 'title'; // title | play | dead | win
    this.mode = 'explore'; // explore | wave | boss
    this.wave = 0; // 0..3
    this.loop = 1;
    this.kills = 0;
    this.score = 0;
    this.time = 0;
    this.stateT = 0;
    this.waveGap = 0;
    this.runId = 0; // 每一局一个编号：旧局的延时结算不能落到新局头上
    this.timers = new Set(); // 本局挂起的延时回调，重开/下一局时统一清掉
    this.pendingSpawns = [];
    this.spawnT = 0;
    this.bannerT = 0;
    this.shakeT = 0;
    this.shakeAmp = 0;
    this.hitStop = 0;
    this.boss = null;
    this.god = false;
    this.nightMode = false;
    this.musicOn = true;
    this.fps = 60;
    this.frames = 0;
    this.fpsT = 0;
    this.quality = 2;
    this.slow = 0;
    this.log = [];
    this.lastDamageSource = '';

    this.initAudio();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // 预热：先在原点生成一圈纸片
    this.world.update(0.016, 0, 0);
    for (let i = 0; i < 40; i++) this.world.update(0.03, 0, 0);

    // 肉鸽层：纸钉、毒圈、摇杆、区域推进（要先于 HUD 建立，HUD 会读等级和血量上限）
    this.shots = new Shots(this.scene);
    this.pools = new Pools(this.scene);
    this.stick = new Joystick($('stick'), $('knob'));
    this.autofireT = 0;
    this.offer = [];
    this.pendingUp = 0;
    this.rogue = new Rogue(this);
    this.buildHud();
    this.setHint('拖动摇杆走位 · 自动攻击 · 打完区域 Boss 走进纸门进入下一折');
    this.showTitle();

    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // ------------------------------------------------------------------ HUD
  buildHud() {
    const bar = $('hp');
    bar.innerHTML = '';
    const max = this.rogue ? this.rogue.stats.maxHp : PLAYER.maxHp;
    for (let i = 0; i < max; i++) bar.appendChild(document.createElement('i'));
    $('build').textContent = `模型：${BUILD.model} · 模型用时：${fmtTime(BUILD.usedMs / 1000)}`;
    if (BUILD.startedAt) {
      const d = new Date(BUILD.startedAt);
      $('build').title = `模型开始时间：${d.toLocaleString('zh-CN', { hour12: false })}`;
    }
    this.updateHud();
  }

  updateHud() {
    if (!this.rogue) return; // 构造函数里 Rogue 还没挂上
    const st = this.rogue.stats;
    const hearts = $('hp').children;
    for (let i = 0; i < hearts.length; i++) hearts[i].className = i < this.player.hp ? 'on' : '';
    $('hp').setAttribute('aria-label', `生命 ${this.player.hp}/${st.maxHp}`);

    const z = this.rogue.zone;
    const zi = $('zone');
    if (zi) {
      zi.textContent = `${this.rogue.zoneIndex + 1}/${5} · ${z.name}`;
      zi.style.setProperty('--zc', z.accent || '#d9a441');
    }
    const prog = $('wave');
    if (prog) prog.textContent = this.rogue.stage === 'gate' ? '纸门已开 · 走进去' : this.rogue.progress;
    const lv = $('level');
    if (lv) lv.textContent = `Lv.${this.rogue.level}`;
    const xp = $('xpfill');
    if (xp) xp.style.width = `${clamp(this.rogue.xp / this.rogue.xpMax, 0, 1) * 100}%`;
    const info = $('kills');
    if (info) info.textContent = `击败 ${this.kills} · 第 ${this.loop} 周目`;
    const bi = $('biome');
    if (bi) bi.textContent = z.name;
    const co = $('coords');
    if (co) co.textContent = `X ${Math.round(this.player.x / TILE)} · Z ${Math.round(this.player.z / TILE)}`;

    const ups = $('upgrade-chips');
    if (ups) {
      const entries = Object.entries(this.rogue.taken).filter(([, n]) => n > 0);
      ups.innerHTML = entries.map(([id, n]) => {
        const u = UPGRADES.find((x) => x.id === id);
        return u ? `<span class="chip" title="${u.name}：${u.desc}">${u.icon}${n > 1 ? `<b>${n}</b>` : ''}</span>` : '';
      }).join('');
    }

    $('bossbar').classList.toggle('on', !!this.boss && !this.boss.dead);
    if (this.boss) {
      $('bossfill').style.width = `${clamp(this.boss.hp / this.boss.maxHp, 0, 1) * 100}%`;
      $('bossname').textContent = `${z.bossName} · 阶段 ${this.boss.phase >= 2 ? 2 : 1}/2`;
    }

    // 金币 / 装备 / 药水 / 昼夜
    const gd = $('gold');
    if (gd) gd.textContent = `◉ ${this.rogue.gold}`;
    const gc = $('gear-chips');
    if (gc) {
      const icons = { weapon: '✎', armor: '▭', boots: '➤', charm: '❖' };
      gc.innerHTML = SLOTS.map((slot) => {
        const it = this.rogue.equipped[slot];
        if (!it) return `<span class="chip gear empty" title="${SLOT_NAME[slot]}：空">${icons[slot]}</span>`;
        return `<span class="chip gear" style="--rc:${RARITY[it.rarity].color}" title="${RARITY[it.rarity].name}·${it.name}：${itemStatLine(it)}">${icons[slot]}</span>`;
      }).join('');
    }
    for (const kind of ['heal', 'swift', 'fury']) {
      const b = $('pot-' + kind);
      if (!b) continue;
      const n = this.rogue.potions[kind] || 0;
      b.querySelector('em').textContent = n;
      b.classList.toggle('empty', n <= 0);
      const buff = this.rogue.buffs[kind] || 0;
      b.classList.toggle('active', buff > 0);
      b.querySelector('i').textContent = buff > 0 ? `${Math.ceil(buff)}s` : POTIONS[kind].key;
    }
    const dn = $('daynight');
    if (dn) dn.textContent = this.world.night > 0.5 ? '☾' : '☀';

    // 竖屏：Boss 条跟着左侧 HUD 的高度走，避免升级/装备芯片变多后压到一起
    if (window.innerHeight > window.innerWidth) {
      const hl = $('hud-left');
      const bb = $('bossbar');
      if (hl && bb) bb.style.top = `${hl.offsetTop + hl.offsetHeight + 10}px`;
    }
  }

  setHint(text, sticky = false) {
    const h = $('hint');
    h.innerHTML = text;
    h.classList.add('on');
    clearTimeout(this.hintTimer);
    if (!sticky) this.hintTimer = setTimeout(() => h.classList.remove('on'), 9000);
  }

  banner(title, sub = '', dur = 2.4) {
    $('banner-title').textContent = title;
    $('banner-sub').textContent = sub;
    $('banner').classList.add('on');
    this.bannerT = dur;
  }

  toast(text) {
    const p = $('prompt');
    p.textContent = text;
    p.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => p.classList.remove('on'), 1800);
  }

  showTitle() {
    $('title').classList.add('on');
    $('death').classList.remove('on');
    $('win').classList.remove('on');
  }

  // ------------------------------------------------------------------ 输入
  bindInput() {
    const cv = this.canvas;
    const kd = (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'tab') e.preventDefault();
      if (this.state === 'title') {
        if (k === 'enter' || k === ' ') {
          e.preventDefault();
          this.start();
        }
        return;
      }
      if (this.state === 'dead') {
        if (k === 'enter' || k === 'r') this.restart();
        return;
      }
      if (this.state === 'win') {
        if (k === 'enter') this.nextLoop();
        else if (k === 'r') this.restart();
        return;
      }
      if (this.state === 'pick') {
        const i = ['1', '2', '3'].indexOf(k);
        if (i >= 0) this.chooseUpgrade(i);
        return;
      }
      if (this.state === 'shop') {
        if (k === 'escape' || k === 'enter') this.closeShop();
        const i = ['1', '2', '3', '4', '5', '6'].indexOf(k);
        if (i >= 0 && this.rogue.buy(i)) this.refreshShop();
        return;
      }
      if (k === ' ') {
        e.preventDefault();
        this.tryAttack();
      } else if (k === 'q') this.rogue.usePotion('heal');
      else if (k === 'e') this.rogue.usePotion('swift');
      else if (k === 'f') this.rogue.usePotion('fury');
      else if (k === 'l') this.toggleLantern();
      else if (k === 'n') this.toggleNight();
      else if (k === 'm') this.toggleMusic();
      else if (k === 'v') this.cycleView();
      else if (k === 'tab') this.toggleMap();
      else if (k === 'escape') this.toggleMap(false);
    };
    const ku = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', () => this.keys.clear());

    // 摇杆负责走位（Joystick 自己处理 pointer/touch），这里只保留鼠标光标与缩放
    window.addEventListener('pointermove', (e) => {
      const c = $('cursor');
      if (c) c.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    });
    window.addEventListener('wheel', (e) => {
      this.zoomTarget = clamp(this.zoomTarget + Math.sign(e.deltaY) * 0.08, 0.7, 1.45);
    }, { passive: true });

    $('start-btn').addEventListener('click', () => this.start());
    $('retry-btn').addEventListener('click', () => this.restart());
    $('again-btn').addEventListener('click', () => this.nextLoop());
    $('again2-btn').addEventListener('click', () => this.restart());
    $('shop-close').addEventListener('click', () => this.closeShop());
    $('pot-heal').addEventListener('click', () => this.rogue.usePotion('heal'));
    $('pot-swift').addEventListener('click', () => this.rogue.usePotion('swift'));
    $('pot-fury').addEventListener('click', () => this.rogue.usePotion('fury'));
  }

  toggleMap(on) {
    this.mapOn = on === undefined ? !this.mapOn : on;
    $('map').classList.toggle('on', this.mapOn);
    if (this.mapOn) this.drawMap();
  }

  toggleNight() {
    this.nightMode = !this.nightMode;
    this.world.nightTarget = this.nightMode ? 1 : 0;
    this.nightHold = 45; // 手动切换后 45 秒内不自动变
    this.toast(this.nightMode ? '夜幕降临' : '天亮了');
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    this.toast(this.musicOn ? '音乐：开' : '音乐：关');
    if (!this.musicOn) this.stopMusic();
    else if (this.state === 'play') this.startMusic();
  }

  cycleView() {
    this.view = (this.view + 1) % 3;
    this.toast(['视角：远', '视角：中', '视角：近'][this.view]);
  }

  toggleLantern() {
    const p = this.player;
    if (this.lanterns.length >= 6) {
      this.lanterns.shift();
    }
    this.lanterns.push({ x: p.x + Math.sin(p.rot) * 0.9, z: p.z + Math.cos(p.rot) * 0.9 });
    this.sfx('pop');
    this.confetti.burst(p.x, 0.6, p.z, 6, ['#ffc45a', '#ffe6b8'], 2, 0.8);
    this.toast(`挂上灯笼（${this.lanterns.length}/6）`);
    this.updateHud();
  }

  faceTo(x, z) {
    this.player.rot = Math.atan2(x - this.player.x, z - this.player.z);
  }

  // ------------------------------------------------------------------ 音频
  initAudio() {
    this.actx = null;
    this.musicNodes = null;
  }

  ensureAudio() {
    if (this.actx) return this.actx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.actx = new AC();
      this.master = this.actx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.actx.destination);
    } catch (e) {
      this.actx = null;
    }
    return this.actx;
  }

  tone(freq, dur, type = 'triangle', vol = 0.2, slide = 0, delay = 0) {
    if (!this.actx) return;
    const t = this.actx.currentTime + delay;
    const o = this.actx.createOscillator();
    const g = this.actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 1200, delay = 0) {
    if (!this.actx) return;
    const t = this.actx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.actx.sampleRate * dur));
    const buf = this.actx.createBuffer(1, len, this.actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.actx.createBufferSource();
    src.buffer = buf;
    const f = this.actx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = this.actx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  sfx(name) {
    if (!this.actx) return;
    switch (name) {
      case 'swing':
        this.noise(0.12, 0.16, 2400);
        break;
      case 'hit':
        this.tone(210, 0.09, 'square', 0.12, -90);
        this.noise(0.06, 0.12, 900);
        break;
      case 'kill':
        this.tone(420, 0.08, 'triangle', 0.16, 260);
        this.tone(640, 0.1, 'triangle', 0.12, 200, 0.05);
        break;
      case 'hurt':
        this.tone(150, 0.22, 'sawtooth', 0.16, -70);
        break;
      case 'pop':
        this.tone(520, 0.07, 'sine', 0.09, 240);
        break;
      case 'heal':
        this.tone(523, 0.1, 'sine', 0.14);
        this.tone(659, 0.1, 'sine', 0.14, 0, 0.09);
        this.tone(784, 0.16, 'sine', 0.14, 0, 0.18);
        break;
      case 'spit':
        this.tone(330, 0.1, 'sine', 0.07, -160);
        break;
      case 'wave':
        this.tone(392, 0.16, 'triangle', 0.14);
        this.tone(523, 0.16, 'triangle', 0.14, 0, 0.14);
        this.tone(659, 0.3, 'triangle', 0.14, 0, 0.28);
        break;
      case 'roar':
        this.tone(90, 0.6, 'sawtooth', 0.2, -30);
        this.noise(0.5, 0.14, 300);
        break;
      case 'charge':
        this.tone(140, 0.3, 'sawtooth', 0.14, 200);
        break;
      case 'ring':
        this.tone(260, 0.25, 'square', 0.1, -120);
        break;
      case 'bossdie':
        for (let i = 0; i < 6; i++) this.tone(180 - i * 18, 0.3, 'sawtooth', 0.14, -40, i * 0.16);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, 0, i * 0.15));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.15, 0, i * 0.18));
        break;
    }
  }

  startMusic() {
    if (!this.actx || this.musicNodes || !this.musicOn) return;
    const seq = [261.6, 329.6, 392, 523.3, 392, 329.6, 293.7, 392];
    const g = this.actx.createGain();
    g.gain.value = 0.05;
    g.connect(this.master);
    const id = setInterval(() => {
      if (!this.actx || !this.musicOn || this.state !== 'play') return;
      this.musicI = ((this.musicI || 0) + 1) % seq.length;
      this.tone(seq[this.musicI] * (this.mode === 'boss' ? 0.75 : 1), 0.5, 'sine', 0.07);
    }, 420);
    this.musicNodes = { g, id };
  }

  stopMusic() {
    if (this.musicNodes) {
      clearInterval(this.musicNodes.id);
      this.musicNodes = null;
    }
  }

  // ------------------------------------------------------------------ 流程
  start() {
    if (this.state !== 'title') return;
    this.state = 'play';
    this.stateT = 0;
    $('title').classList.remove('on');
    this.ensureAudio();
    if (this.actx?.state === 'suspended') this.actx.resume();
    this.startMusic();
    this.rogue.reset();
    this.syncHearts();
    this.setHint('拖动摇杆走位 · 攻击自动 · 找石碑圈地 · 路上有野怪 / 商人 / 纸符宝箱 · Q/E/F 嗑药', false);
    this.banner('纸径 · 墨潮', '走进纸页世界 · 找到石碑才会圈出领地', 3.0);
    this.sfx('wave');
    this.updateHud();
  }

  /** 本局的延时回调；换局后不会再触发，避免「上一局赢了」盖到新一局上 */
  later(ms, fn) {
    const run = this.runId;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (run === this.runId) fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  clearLater() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.runId++;
  }

  restart() {
    this.clearLater();
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies.length = 0;
    this.bullets.clearInk();
    this.bullets.planes.length = 0;
    this.pickups.clear();
    this.shots.clear();
    this.pools.clear();
    this.boss = null;
    this.mode = 'explore';
    this.wave = 0;
    this.loop = 1;
    this.kills = 0;
    this.score = 0;
    this.player.dead = false;
    this.player.inv = 0;
    this.telegraph.visible = false;
    this.pendingUp = 0;
    $('upgrade').classList.remove('on');
    $('shop').classList.remove('on');
    document.body.classList.remove('picking');
    this.rogue.reset(); // 内含随机出生点
    this.player.hp = this.rogue.stats.maxHp;
    this.syncHearts();
    this.state = 'play';
    this.stateT = 0;
    $('death').classList.remove('on');
    $('win').classList.remove('on');
    $('title').classList.remove('on');
    this.banner('重新启程', '回到第一折 · 草甸', 2.6);
    this.ensureAudio();
    this.startMusic();
    this.updateHud();
  }

  spawnEnemy(kind, x, z, exact = false) {
    let ex = x;
    let ez = z;
    if (!exact) {
      for (let tries = 0; tries < 12; tries++) {
        const a = Math.random() * TAU;
        const r = 12 + Math.random() * 4;
        const cx = this.player.x + Math.sin(a) * r;
        const cz = this.player.z + Math.cos(a) * r;
        if (this.world.isRevealed(cx, cz)) {
          ex = cx;
          ez = cz;
          break;
        }
        ex = cx;
        ez = cz;
      }
    }
    const e = new Enemy(kind, ex, ez, this.loop);
    this.scene.add(e.group);
    this.enemies.push(e);
    this.confetti.burst(ex, 0.3, ez, kind === 'boss' ? 40 : 8, ['#2a2740', '#4a4470', '#efe0c2'], kind === 'boss' ? 7 : 3.5);
    this.updateHud();
    return e;
  }

  // ------------------------------------------------------------------ 肉鸽
  /** 当前场地（给 Boss / 怪用的只读引用） */
  get arena() {
    return this.rogue ? this.rogue.arena : null;
  }

  /** 把玩家/敌人限制在当前区域内 */
  clampArena(pos) {
    const A = this.rogue && this.rogue.arena;
    if (!A) return;
    const dx = pos.x - A.x;
    const dz = pos.z - A.z;
    const d = Math.hypot(dx, dz);
    const max = A.r - 0.45;
    if (d > max && d > 1e-4) {
      pos.x = A.x + (dx / d) * max;
      pos.z = A.z + (dz / d) * max;
    }
  }

  spawnPool(x, z, r, life) {
    this.pools.spawn(x, z, r, life);
  }

  /** 当前区域的纸边围墙：一圈立起来的折页，玩家被限制在里面 */
  /** 拆掉当前领地的围墙（立即） */
  removeArena() {
    this.wallAnim = null;
    if (!this.wall) return;
    this.scene.remove(this.wall);
    this.wall.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    this.wall = null;
    this.world.keepClear = null;
  }

  /** Boss 倒下：围墙缓缓撤下（动画结束后真正移除）+ 镜头拉远看墙落下 */
  retractArena(cx, cz) {
    if (!this.wall) return;
    this.wallAnim = { t: 0, dir: -1 };
    this.startCamCine(cx, cz, 'fall');
  }

  /** 围墙拔地而起 / 撤下的动画（缓缓） */
  updateWall(dt) {
    if (!this.wallAnim || !this.wall) return;
    const a = this.wallAnim;
    a.t += dt * (a.dir > 0 ? 1.1 : 1.3);
    const k = Math.min(1, a.t);
    if (a.dir > 0) {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const e = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); // easeOutBack
      this.wall.scale.y = Math.max(0.01, e);
      if (k >= 1) {
        this.wall.scale.y = 1;
        this.wallAnim = null;
      }
    } else {
      this.wall.scale.y = Math.max(0.01, 1 - k * k);
      if (k >= 1) {
        this.removeArena();
        this.wallAnim = null;
      }
    }
  }

  /** 圈地 / 撤墙镜头：平滑拉远抬高框住围墙，再回到玩家（不做整体翻板） */
  startCamCine(cx, cz, kind) {
    this.camCine = { t: 0, dur: kind === 'rise' ? 2.2 : 1.8, cx, cz, kind };
  }

  /** 触碑：镜头移向围墙 + 围墙缓缓升起 */
  arenaCine(A) {
    this.startCamCine(A.x, A.z, 'rise');
    this.shake(0.4);
  }

  buildArena() {
    this.removeArena();
    const A = this.rogue && this.rogue.arena;
    if (!A) return;
    const grp = new THREE.Group();
    grp.name = 'arenaWall';

    // 一圈连续的纸边矮墙（开口圆柱 + 顶部压条），比一块块立牌更像"场地边界"
    const H = 1.2;
    const body = new THREE.Mesh(
      paint(new THREE.CylinderGeometry(A.r, A.r, H, 72, 1, true), '#e8d3ac'),
      paperMat(true)
    );
    body.position.set(A.x, H / 2, A.z);
    body.receiveShadow = true;
    body.castShadow = true;
    grp.add(body);

    const rim = new THREE.Mesh(
      paint(new THREE.TorusGeometry(A.r, 0.055, 6, 72).rotateX(Math.PI / 2), '#b98a5e'),
      paperMat(true)
    );
    rim.position.set(A.x, H, A.z);
    grp.add(rim);

    // 地面上的暗环，压住纸页接缝
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(A.r - 0.75, A.r + 0.02, 72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#2a1a12', transparent: true, opacity: 0.14, depthWrite: false })
    );
    ring.position.set(A.x, 0.045, A.z);
    grp.add(ring);
    grp.scale.y = 0.01; // 从地面拔起
    this.scene.add(grp);
    this.wall = grp;
    this.wallAnim = { t: 0, dir: 1 };
  }

  /** 自动攻击：朝范围内最近的墨怪发纸钉，玩家只管走位 */
  autoAttack(dt) {
    const p = this.player;
    const st = this.rogue.stats;
    this.autofireT -= dt;
    let best = null;
    let bd = 1e9;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bd && d <= st.range) { bd = d; best = e; }
    }
    if (!best) return;
    p.rot = angleDamp(p.rot, Math.atan2(best.x - p.x, best.z - p.z), 11, dt);
    if (this.autofireT > 0) return;
    this.autofireT = st.cd;
    const inv = 1 / (bd || 1);
    const fs = this.rogue.buffs.fury > 0 ? { ...st, dmg: Math.max(1, Math.round(st.dmg * 1.5)) } : st;
    this.shots.fire(p.x + (best.x - p.x) * inv * 0.5, p.z + (best.z - p.z) * inv * 0.5, (best.x - p.x) * inv, (best.z - p.z) * inv, fs, this);
    p.attackT = 0.3;
    this.sfx('swing');
  }

  /** Boss 倒下后出现的纸门：走进去进入下一折 */
  /** 探索时立在世界里的石碑：走近它才会把这一片圈成领地 */
  buildStele(s) {
    if (!this.steleMesh) {
      const grp = new THREE.Group();
      const slab = new THREE.Mesh(
        merge([
          part(P.box, '#e8d3ac', { y: 1.18, sx: 1.35, sy: 2.3, sz: 0.5, rz: 0.03 }),
          part(P.box, '#c9a97e', { y: 2.36, sx: 1.48, sy: 0.22, sz: 0.62 }),
          part(P.box, '#b98a5e', { y: 0.09, sx: 1.95, sy: 0.18, sz: 1.1 }),
          // 纸面上的墨痕
          part(P.box, '#3a3152', { y: 1.62, z: 0.27, sx: 0.72, sy: 0.1, sz: 0.04 }),
          part(P.box, '#3a3152', { y: 1.26, z: 0.27, sx: 0.5, sy: 0.08, sz: 0.04 }),
          part(P.box, '#3a3152', { y: 0.88, z: 0.27, sx: 0.92, sy: 0.1, sz: 0.04 }),
          part(P.box, '#c8552a', { y: 2.0, z: 0.28, sx: 0.3, sy: 0.3, sz: 0.05, rz: Math.PI / 4 }),
        ]),
        paperMat(true)
      );
      slab.castShadow = true;
      slab.receiveShadow = true;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.0, 2.42, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#ffc45a', transparent: true, opacity: 0.4, depthWrite: false })
      );
      ring.position.y = 0.05;
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(), color: '#ffc45a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      glow.scale.set(6, 6, 1);
      glow.position.set(0, 1.7, 0);
      // 光柱：隔着没翻开的纸页也能看见石碑在哪
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.62, 16, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ffd79a', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false })
      );
      beam.position.y = 8;
      grp.add(slab, ring, glow, beam);
      grp.userData.ring = ring;
      grp.userData.glow = glow;
      grp.userData.beam = beam;
      this.scene.add(grp);
      this.steleMesh = grp;
    }
    this.steleMesh.visible = true;
    this.steleMesh.position.set(s.x, 0, s.z);
  }

  hideStele() {
    if (this.steleMesh) this.steleMesh.visible = false;
    this.nearStele = false;
    const p = $('prompt');
    if (p && p.dataset.stele === '1') {
      p.dataset.stele = '';
      p.classList.remove('on');
    }
  }

  /** 石碑呼吸 + 靠近提示 */
  /** 萤火虫：断断续续从玩家身边飘向石碑，用来指路 */
  buildFlies() {
    if (this.flies) return;
    const tex = makeGlowTexture();
    this.flies = [];
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color: '#ffe6a3', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      sp.scale.setScalar(0.6);
      sp.visible = false;
      this.scene.add(sp);
      this.flies.push({ m: sp, on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, life: 0, max: 1, seed: Math.random() * 10 });
    }
    this.flyT = 0.4;
  }

  spawnFly(px, pz, ux, uz, near = 0) {
    const f = this.flies.find((q) => !q.on);
    if (!f) return;
    // 离石碑越近：光点越密、越靠拢、越亮；越远越稀疏分散
    const side = (Math.random() - 0.5) * lerp(4.2, 1.3, near);
    const ahead = 1.4 + Math.random() * lerp(7, 3.5, near);
    f.x = px + ux * ahead - uz * side;
    f.z = pz + uz * ahead + ux * side;
    f.y = 0.45 + Math.random() * 0.8;
    const sp = 1.9 + Math.random() * 1.5;
    f.vx = ux * sp;
    f.vz = uz * sp;
    f.vy = (Math.random() - 0.35) * 0.3;
    f.max = f.life = 1.9 + Math.random() * 1.8;
    f.seed = Math.random() * 10;
    f.near = near;
    f.on = true;
    f.m.visible = true;
    f.m.scale.setScalar(lerp(0.4, 0.72, near) + Math.random() * 0.2);
    f.m.material.opacity = 0;
  }

  updateFlies(dt) {
    const s = this.rogue && this.rogue.stele;
    if (!this.flies) this.buildFlies();
    const list = this.flies;
    if (!s || this.state !== 'play') {
      for (const f of list) {
        if (f.on) {
          f.on = false;
          f.m.visible = false;
        }
      }
      return;
    }
    const px = this.player.x;
    const pz = this.player.z;
    const dx = s.x - px;
    const dz = s.z - pz;
    const dist = Math.hypot(dx, dz) || 1;
    const ux = dx / dist;
    const uz = dz / dist;

    // 断断续续：离石碑越近放得越密、越亮，越远越稀疏
    const near = clamp(1 - dist / 38, 0, 1);
    this.flyT -= dt;
    if (this.flyT <= 0 && dist > 3.5) {
      this.flyT = lerp(1.7, 0.45, near) + Math.random() * 0.4;
      const n = Math.round(lerp(2, 6, near));
      for (let i = 0; i < n; i++) this.spawnFly(px, pz, ux, uz, near);
    }

    for (const f of list) {
      if (!f.on) continue;
      f.life -= dt;
      const sway = Math.sin(f.seed + f.life * 3.4) * lerp(1.6, 0.6, f.near || 0);
      f.x += (f.vx - uz * sway) * dt;
      f.z += (f.vz + ux * sway) * dt;
      f.y += (f.vy + Math.sin(f.seed + f.life * 5.2) * 0.4) * dt;
      f.m.position.set(f.x, f.y, f.z);
      const t = 1 - f.life / f.max;
      const fade = Math.min(1, t * 5) * Math.min(1, (1 - t) * 3.4);
      // 一闪一闪，才像萤火虫；越近越亮
      const flick = 0.62 + 0.38 * Math.sin(this.time * 9 + f.seed * 3.1);
      f.m.material.opacity = Math.min(1, fade * (0.55 + 0.45 * flick) * (1 + this.world.night * 0.35) * (1 + (f.near || 0) * 0.5));
      if (f.life <= 0 || Math.hypot(f.x - s.x, f.z - s.z) < 2.2) {
        f.on = false;
        f.m.visible = false;
      }
    }
  }

  updateStele(dt) {
    const s = this.rogue && this.rogue.stele;
    const m = this.steleMesh;
    if (!m) return;
    if (!s) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const d = Math.hypot(this.player.x - s.x, this.player.z - s.z);
    const near = clamp(1 - d / 30, 0, 1); // 越近提示越强
    m.position.y = Math.sin(s.t * 1.6) * 0.06;
    m.userData.ring.rotation.z += dt * 0.8;
    m.userData.ring.material.opacity = (0.24 + 0.18 * Math.sin(s.t * 2.4)) * (1 + near * 0.6);
    m.userData.glow.material.opacity = (0.36 + 0.2 * Math.sin(s.t * 2.8)) * (1 + near * 0.7);
    m.userData.glow.scale.setScalar(6 + near * 3);
    if (m.userData.beam) {
      m.userData.beam.material.opacity = (0.24 + 0.1 * Math.sin(s.t * 1.7)) * (1 + this.world.night * 0.5) * (1 + near * 0.6);
      m.userData.beam.rotation.y += dt * 0.35;
    }
    const p = $('prompt');
    if (!p) return;
    if (d < 7.5) {
      this.nearStele = true;
      p.textContent = d < 3.2 ? '石碑亮了 · 正在圈地…' : '走近石碑 · 圈定领地';
      p.dataset.stele = '1';
      p.classList.add('on');
    } else if (this.nearStele) {
      this.nearStele = false;
      if (p.dataset.stele === '1') {
        p.dataset.stele = '';
        p.classList.remove('on');
      }
    }
  }

  // ------------------------------------------------------------------ 商人 / 解谜 / 商店

  /** 纸摊商人：棚子 + 柜台 + 灯笼，走近自动开摊 */
  buildMerchant(m) {
    if (!this.merchantMesh) {
      const grp = new THREE.Group();
      const stall = new THREE.Mesh(
        merge([
          part(P.box, '#c9a97e', { y: 0.5, sx: 2.1, sy: 1.0, sz: 1.1 }),
          part(P.box, '#efe0c2', { y: 1.04, sx: 2.3, sy: 0.1, sz: 1.3 }),
          part(P.box, '#b98a5e', { x: -1.0, y: 1.7, sx: 0.12, sy: 1.5, sz: 0.12 }),
          part(P.box, '#b98a5e', { x: 1.0, y: 1.7, sx: 0.12, sy: 1.5, sz: 0.12 }),
          part(P.box, '#c8552a', { y: 2.42, sx: 2.5, sy: 0.12, sz: 1.6, rx: 0.12 }),
          part(P.box, '#efe0c2', { y: 2.3, z: 0.72, sx: 2.5, sy: 0.16, sz: 0.1 }),
          // 摊上的纸货
          part(P.box, '#fbf6ea', { x: -0.6, y: 1.18, sx: 0.4, sy: 0.16, sz: 0.5 }),
          part(P.box, '#6fa3d8', { x: 0.1, y: 1.18, sx: 0.34, sy: 0.16, sz: 0.44 }),
          part(P.box, '#d9a441', { x: 0.7, y: 1.18, sx: 0.36, sy: 0.16, sz: 0.4 }),
        ]),
        paperMat(true)
      );
      stall.castShadow = true;
      stall.receiveShadow = true;
      const lantern = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(), color: '#ffc45a', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      lantern.scale.set(3.2, 3.2, 1);
      lantern.position.set(0, 2.1, 0.6);
      grp.add(stall, lantern);
      grp.userData.lantern = lantern;
      this.scene.add(grp);
      this.merchantMesh = grp;
    }
    this.merchantMesh.visible = true;
    this.merchantMesh.position.set(m.x, 0, m.z);
    this.merchantMesh.rotation.y = Math.atan2(this.player.x - m.x, this.player.z - m.z);
  }

  hideMerchant() {
    if (this.merchantMesh) this.merchantMesh.visible = false;
    if (this.state === 'shop') this.closeShop();
  }

  /** 宝箱 + 三张纸符：踩亮全部纸符才开箱 */
  buildPuzzle(pz) {
    this.hidePuzzle();
    const grp = new THREE.Group();
    const chest = new THREE.Group();
    const body = new THREE.Mesh(
      merge([
        part(P.box, '#b98a5e', { y: 0.32, sx: 1.0, sy: 0.62, sz: 0.7 }),
        part(P.box, '#8a6238', { y: 0.32, sx: 1.04, sy: 0.1, sz: 0.74 }),
        part(P.box, '#d9a441', { y: 0.34, z: 0.36, sx: 0.16, sy: 0.2, sz: 0.05 }),
      ]),
      paperMat(true)
    );
    body.castShadow = true;
    const lid = new THREE.Mesh(
      merge([part(P.box, '#c9a97e', { y: 0.09, sx: 1.06, sy: 0.18, sz: 0.76 })]),
      paperMat(true)
    );
    lid.position.set(0, 0.63, -0.36);
    lid.castShadow = true;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeGlowTexture(), color: '#ffc45a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    glow.scale.set(3.4, 3.4, 1);
    glow.position.set(0, 0.9, 0);
    chest.add(body, lid, glow);
    chest.position.set(pz.x, 0, pz.z);
    grp.add(chest);
    const runes = [];
    for (const r of pz.runes) {
      const rm = new THREE.Mesh(
        merge([
          part(P.box, '#e8d3ac', { y: 0.05, sx: 0.9, sy: 0.1, sz: 0.9, ry: Math.PI / 4 }),
          part(P.box, '#3a3152', { y: 0.11, sx: 0.4, sy: 0.03, sz: 0.4, ry: Math.PI / 4 }),
        ]),
        paperMat(true)
      );
      rm.position.set(r.x, 0, r.z);
      const rg = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(), color: '#ffc45a', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      rg.scale.set(1.8, 1.8, 1);
      rg.position.set(r.x, 0.5, r.z);
      grp.add(rm, rg);
      runes.push({ mesh: rm, glow: rg });
    }
    this.scene.add(grp);
    this.puzzleMesh = grp;
    this.puzzleMesh.userData = { chest, lid, glow, runes };
  }

  hidePuzzle() {
    if (!this.puzzleMesh) return;
    this.scene.remove(this.puzzleMesh);
    this.puzzleMesh.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
      if (o.isSprite && o.material) o.material.dispose();
    });
    this.puzzleMesh = null;
  }

  /** 商人灯笼 / 纸符呼吸 / 开箱动画 */
  updateWorldProps(dt) {
    const night = this.world.night;
    const m = this.merchantMesh;
    const mm = this.rogue && this.rogue.merchant;
    if (m && mm) {
      m.userData.lantern.material.opacity = (0.4 + 0.35 * night) + 0.12 * Math.sin(mm.t * 3);
    }
    const pz = this.rogue && this.rogue.puzzle;
    const pm = this.puzzleMesh;
    if (pm && pz) {
      const u = pm.userData;
      for (let i = 0; i < pz.runes.length; i++) {
        const r = pz.runes[i];
        const v = u.runes[i];
        if (r.on) {
          v.glow.material.opacity = 0.5 + 0.2 * Math.sin(r.t * 4);
          v.mesh.position.y = 0.06 + Math.sin(r.t * 2.4) * 0.04;
        } else {
          v.glow.material.opacity = 0.1 + 0.08 * Math.sin(r.t * 2 + i);
        }
      }
      if (pz.open) {
        u.lid.rotation.x = Math.min(1.9, u.lid.rotation.x + dt * 3);
        u.glow.material.opacity = 0.5 + 0.2 * Math.sin(pz.t * 3);
      }
    }
  }

  /** 打开商人货架（整场暂停，和选卡一样） */
  openShop() {
    if (this.state !== 'play') return;
    this.state = 'shop';
    this.stateT = 0;
    this.refreshShop();
    $('shop').classList.add('on');
    document.body.classList.add('picking');
    this.sfx('pop');
  }

  refreshShop() {
    const m = this.rogue.merchant;
    if (!m) return;
    $('shop-gold').textContent = `◉ ${this.rogue.gold}`;
    const box = $('shop-list');
    box.innerHTML = m.stock.map((s, i) => {
      if (s.type === 'gear') {
        const it = s.item;
        const rc = RARITY[it.rarity].color;
        return `<button class="shop-card${s.sold ? ' sold' : ''}" data-i="${i}" type="button" style="--rc:${rc}">
          <span class="shop-slot">${SLOT_NAME[it.slot]} · ${RARITY[it.rarity].name}</span>
          <b>${it.name}</b>
          <i>${itemStatLine(it)}</i>
          <em>${s.sold ? '已售' : `◉ ${it.price}`}</em>
        </button>`;
      }
      const p = POTIONS[s.kind];
      return `<button class="shop-card potion${s.sold ? ' sold' : ''}" data-i="${i}" type="button">
        <span class="shop-slot">药水 · ${p.key}</span>
        <b>${p.icon} ${p.name}</b>
        <i>${p.desc}</i>
        <em>${s.sold ? '已售' : `◉ ${p.price}`}</em>
      </button>`;
    }).join('');
    box.querySelectorAll('.shop-card').forEach((b) => {
      b.addEventListener('click', () => {
        if (this.rogue.buy(Number(b.dataset.i))) this.refreshShop();
      });
    });
  }

  closeShop() {
    if (this.state !== 'shop') return;
    this.state = 'play';
    this.stateT = 0;
    $('shop').classList.remove('on');
    document.body.classList.remove('picking');
    // 一次交易机会：离开摊子后商人就收摊走人
    const m = this.rogue && this.rogue.merchant;
    if (m) m.leaving = true;
  }

  /** 升级三选一 */
  offerUpgrade() {
    if (this.state !== 'play') {
      // 连着升两级时先记下来，选完这一张再补
      this.pendingUp = (this.pendingUp || 0) + 1;
      return;
    }
    this.offer = this.rogue.rollOffer(3);
    this.state = 'pick';
    this.stateT = 0;
    const box = $('upgrade-list');
    box.innerHTML = this.offer.map((u, i) => `
      <button class="up-card" data-i="${i}" type="button">
        <span class="up-ico">${u.icon}</span>
        <b>${u.name}</b>
        <i>${u.desc}</i>
        <em>按 ${i + 1}</em>
      </button>`).join('');
    box.querySelectorAll('.up-card').forEach((b) => {
      b.addEventListener('click', () => this.chooseUpgrade(Number(b.dataset.i)));
    });
    const info = $('upgrade-level');
    if (info) info.textContent = `第 ${this.rogue.level} 级 · 已拿 ${Object.keys(this.rogue.taken).length} 项`;
    $('upgrade').classList.add('on');
    document.body.classList.add('picking');
    this.sfx('pickup');
  }

  chooseUpgrade(i) {
    if (this.state !== 'pick') return;
    const u = this.offer[i];
    if (!u) return;
    this.rogue.pick(u);
    $('upgrade').classList.remove('on');
    document.body.classList.remove('picking');
    this.state = 'play';
    this.stateT = 0;
    this.syncHearts();
    this.sfx('win');
    this.updateHud();
    if (this.pendingUp > 0) {
      this.pendingUp--;
      this.later(80, () => this.offerUpgrade());
    }
  }

  /** 心数随生命上限变化 */
  syncHearts() {
    const hp = $('hp');
    const max = this.rogue ? this.rogue.stats.maxHp : PLAYER.maxHp;
    while (hp.children.length > max) hp.removeChild(hp.lastChild);
    while (hp.children.length < max) {
      const i = document.createElement('i');
      hp.appendChild(i);
    }
  }

  // ------------------------------------------------------------------ 战斗
  /** 手动补一发（桌面空格 / 右下按钮）：自动攻击之外的小加成，不改变主节奏 */
  tryAttack() {
    const p = this.player;
    if (this.state !== 'play') return false;
    const st = this.rogue.stats;
    let best = null;
    let bd = 1e9;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return false;
    const dx = (best.x - p.x) / (bd || 1);
    const dz = (best.z - p.z) / (bd || 1);
    p.rot = Math.atan2(dx, dz);
    this.shots.fire(p.x + dx * 0.5, p.z + dz * 0.5, dx, dz, st, this);
    p.attackT = 0.3;
    this.sfx('swing');
    return true;
  }

  hurtPlayer(n, src = '') {
    const p = this.player;
    if (p.inv > 0 || this.state !== 'play' || this.god) return;
    p.hp = Math.max(0, p.hp - n);
    p.inv = 1.0;
    this.lastDamageSource = src;
    this.sfx('hurt');
    this.shake(0.35);
    this.confetti.burst(p.x, 0.6, p.z, 10, ['#c8552a', '#fbf6ea'], 4.5);
    this.updateHud();
    if (p.hp <= 0) {
      p.dead = true;
      this.state = 'dead';
      this.stateT = 0;
      this.stopMusic();
      this.sfx('lose');
      $('death-info').textContent = `倒在「${this.rogue.zone.name}」${this.rogue.stage === 'boss' ? ' · 区域 Boss 战中' : ''} · 击败 ${this.kills} · 等级 ${this.rogue.level} · 用时 ${fmtTime(this.time)}`;
      this.later(650, () => $('death').classList.add('on'));
    }
  }

  onEnemyKilled(e) {
    this.kills++;
    this.score += e.def.score;
    this.sfx('kill');
    const big = e.kind === 'boss';
    this.confetti.burst(e.x, 0.6 + e.y, e.z, big ? 160 : 22, big ? ['#2a2740', '#4a4470', '#c8552a', '#d9a441', '#fbf6ea'] : ['#2a2740', '#4a4470', '#fbf6ea'], big ? 10 : 5.5, big ? 1.4 : 1);
    this.shake(big ? 0.9 : 0.16);
    // 金币 + 随机掉落（野怪掉率更高；Boss 只给金币）
    for (const ev of this.rogue.onKill(e)) {
      if (ev.type === 'gold') this.confetti.burst(e.x, 0.7, e.z, big ? 26 : 6, ['#d9a441', '#ffc45a'], big ? 7 : 3.5, 0.9);
      else if (ev.type === 'gear') this.rogue.equipItem(ev.item);
      else if (ev.type === 'potion') this.rogue.addPotion(ev.kind);
    }
    if (big) {
      this.hitStop = 0.12;
      this.sfx('bossdie');
      for (const m of this.enemies) if (m !== e && !m.dead) m.kill(this);
      this.bullets.clearInk();
      this.pools.clear();
      this.telegraph.visible = false;
      this.boss = null;
      this.rogue.bossDefeated();
      this.later(1200, () => this.rogue && this.rogue.offerBossReward && this.rogue.offerBossReward());
      this.updateHud();
      return;
    }
    this.rogue.addXp(1);
    if (this.rogue.stats.lifesteal && this.kills % 5 === 0 && this.player.hp < this.rogue.stats.maxHp) {
      this.player.hp = Math.min(this.rogue.stats.maxHp, this.player.hp + 1);
      this.updateHud();
    }
    if (Math.random() < 0.14 + (this.rogue.stats.luck || 0) && this.player.hp < this.rogue.stats.maxHp) {
      this.pickups.spawn(e.x, e.z);
    }
    this.log.push({ t: this.time, ev: 'kill', kind: e.kind });
    this.updateHud();
  }

  onBossPhase(phase) {
    this.banner(phase === 2 ? '它认真了' : '它还留着余力', phase === 2 ? '弹幕加密 · 冲撞连发 · 召唤增援' : '试探性出手', 2.2);
    this.sfx('roar');
    this.shake(0.45);
    this.confetti.burst(this.boss.x, 1.4, this.boss.z, 40, ['#2a2740', '#4a4470', '#c8552a'], 8, 1.2);
    this.bullets.clearInk();
    this.log.push({ t: this.time, ev: 'phase', phase });
  }

  setTelegraph(boss, mode) {
    this.teleMode = mode;
    this.teleT = 0;
    this.teleDur = mode === 'charge' ? (boss.state === 'aim' ? 0.8 : 0.45) : 0.55;
    this.telegraph.visible = mode === 'charge';
  }

  victory() {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.stateT = 0;
    this.stopMusic();
    this.sfx('win');
    $('death').classList.remove('on');
    $('win-info').textContent = `五折通关 · 击败 ${this.kills} · 等级 ${this.rogue.level} · 用时 ${fmtTime(this.time)}`;
    $('win').classList.add('on');
    this.log.push({ t: this.time, ev: 'win' });
  }

  nextLoop() {
    if (this.state !== 'win') return;
    this.clearLater();
    this.loop++;
    this.wave = 0;
    this.state = 'play';
    this.stateT = 0;
    this.rogue.zoneIndex = 0;
    this.rogue.applyZone(true); // 新周目也随机出生点
    this.player.hp = this.rogue.stats.maxHp;
    this.syncHearts();
    $('win').classList.remove('on');
    $('death').classList.remove('on');
    this.banner(`第 ${this.loop} 周目`, '区域更强，再来一次', 2.6);
    this.startMusic();
    this.updateHud();
  }

  shake(amp) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = 0.28;
  }

  onTilePop(t) {
    if (!this.input.slow) this.sfx('pop');
  }

  // ------------------------------------------------------------------ 小地图
  drawMap() {
    const cv = $('mapcv');
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);
    const scale = 5;
    const cx = Math.round(this.player.x / TILE);
    const cz = Math.round(this.player.z / TILE);
    for (const [k, biome] of this.world.explored) {
      const tx = Math.floor(k / 65536) - 32768;
      const tz = (k % 65536) - 32768;
      const sx = W / 2 + (tx - cx) * scale;
      const sz = H / 2 + (tz - cz) * scale;
      if (sx < -6 || sz < -6 || sx > W + 6 || sz > H + 6) continue;
      ctx.fillStyle = BIOMES[biome].map;
      ctx.fillRect(sx - scale / 2, sz - scale / 2, scale - 0.5, scale - 0.5);
    }
    for (const e of this.enemies) {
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

  // ------------------------------------------------------------------ 帧
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // 竖屏横向视野更窄，稍微开一点 fov，别把左右两侧的怪裁掉
    const portrait = w / h < 0.8;
    this.camera.fov = portrait ? 52 : 40;
    this.camera.updateProjectionMatrix();
    // 竖屏镜头拉得远，翻牌半径也要跟着大一点，不然画面边缘全是没翻开的纸
    if (this.world) {
      this.world.revealR = portrait ? 8.0 : 6.5;
      this.world.presentR = portrait ? 11.5 : 10.0;
    }
  }

  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT >= 0.5) {
      this.fps = this.frames / this.fpsT;
      this.frames = 0;
      this.fpsT = 0;
      this.adaptQuality();
    }
    this.step(dt);
  }

  /** 自适应画质：帧率持续偏低时逐级降低阴影与像素比 */
  adaptQuality() {
    if (this.state !== 'play' || this.fps > 34 || this.time < 2) return;
    this.slow = (this.slow || 0) + 1;
    if (this.slow < 3) return;
    this.slow = 0;
    if (this.quality === 2) {
      this.quality = 1;
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sun.shadow.mapSize.set(1024, 1024);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
      this.resize();
    } else if (this.quality === 1) {
      this.quality = 0;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
      this.resize();
    }
  }

  step(dt) {
    // ---- 选构筑 / 逛商店时暂停玩法：时间、怪、子弹、毒圈、道具全部冻住 ----
    // 但让纸片继续翻面并重绘，避免暂停背景是半成品
    if (this.state === 'pick' || this.state === 'shop') {
      this.world.update(dt, this.player.x, this.player.z, this.camera, this.boss);
      this.updateWall(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      dt *= 0.15;
    }
    this.time += dt;
    this.stateT += dt;
    // ---- 昼夜循环：170 秒一圈（白昼 95s / 黄昏 20s / 夜 35s / 黎明 20s）----
    this.dayT = (this.dayT || 0) + dt;
    if (this.nightHold > 0) this.nightHold -= dt;
    else {
      const ph = this.dayT % 170;
      let t;
      if (ph < 95) t = 0;
      else if (ph < 115) t = (ph - 95) / 20;
      else if (ph < 150) t = 1;
      else t = 1 - (ph - 150) / 20;
      this.world.nightTarget = t * t * (3 - 2 * t);
    }
    const p = this.player;

    // ---- 玩家移动：摇杆为主，WASD 仅作桌面兜底 ----
    const K = this.keys;
    let mx = this.stick.vec.x;
    let mz = this.stick.vec.z;
    if (!mx && !mz) {
      const kx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
      const kz = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
      if (kx || kz) { mx = kx; mz = kz; }
    }
    let len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; len = 1; }
    let speed = 0;
    if (this.state === 'play') {
      this.input.run = K.has('shift') || len > 0.86;
      if (len > 0.06) {
        const mods = this.rogue.stats;
        const swift = this.rogue.buffs.swift > 0 ? 1.35 : 1;
        speed = PLAYER.walk * mods.move * swift * Math.min(1, len) * (K.has('shift') ? 1.5 : 1);
        const camYaw = this.viewYaw || 0;
        const c = Math.cos(camYaw);
        const s = Math.sin(camYaw);
        const wx = mx * c + mz * s;
        const wz = -mx * s + mz * c;
        const bx = p.x;
        const bz = p.z;
        p.x += wx * speed * dt;
        p.z += wz * speed * dt;
        // 正面顶住立牌时沿切线滑行，避免卡死
        if (this.world.resolve(p, PLAYER.radius, this._n) && wx * this._n.nx + wz * this._n.nz < -0.7) {
          const side = wx * -this._n.nz + wz * this._n.nx >= 0 ? 1 : -1;
          p.x += -this._n.nz * side * speed * dt * 0.75;
          p.z += this._n.nx * side * speed * dt * 0.75;
          this.world.resolve(p, PLAYER.radius, this._n);
        }
        this.clampArena(p);
        const moved = Math.hypot(p.x - bx, p.z - bz);
        speed = moved / Math.max(dt, 1e-4);
        p.rot = angleDamp(p.rot, Math.atan2(wx, wz), 14, dt);
      }
    }
    p.moving = speed > 0.2;
    if (this.state === 'play') this.clampArena(p);
    p.bob += dt * (p.moving ? (this.input.run ? 15 : 11) : 0);
    if (p.inv > 0) p.inv -= dt;
    if (p.attackT > 0) p.attackT -= dt;

    // ---- 玩家外观 ----
    const g = this.playerGroup;
    const hop = p.moving ? Math.abs(Math.sin(p.bob)) * 0.14 : 0;
    g.position.set(p.x, hop, p.z);
    g.rotation.y = p.rot;
    g.rotation.z = p.moving ? Math.sin(p.bob) * 0.06 : 0;
    g.visible = !(p.inv > 0 && Math.floor(this.time * 20) % 2 === 0 && this.state === 'play');
    const u = g.userData;
    const sw = p.attackT > 0 ? 1 - p.attackT / 0.34 : 1;
    const swingA = p.attackT > 0 ? Math.sin(sw * Math.PI) * 1.9 : 0;
    u.blade.rotation.y = swingA - 0.5;
    u.blade.position.set(-0.3 + Math.sin(swingA) * 0.2, 0.46, 0.1 + Math.cos(swingA) * 0.1);
    u.body.scale.set(1, p.moving ? 1 + Math.sin(p.bob * 2) * 0.03 : 1, 1);

    // ---- 世界 ----
    this.world.update(dt, p.x, p.z, this.camera, this.boss);
    this.world.setGlows(this.lanterns, this.time);

    // ---- 导演 / 敌人 ----
    // ---- 纸钉 / 毒圈 / 区域推进 ----
    this.shots.update(dt, this);
    this.pools.update(dt, this);
    if (this.state === 'play') this.mode = this.rogue.stage === 'boss' ? 'boss' : this.rogue.stage === 'gate' ? 'gate' : this.rogue.stage === 'waves' ? 'wave' : 'explore';
    if (this.state === 'play') {
      this.autoAttack(dt);
      this.rogue.update(dt);
      this.updateStele(dt);
      this.updateFlies(dt);
      this.updateWorldProps(dt);
      this.updateWall(dt);
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.scene.remove(e.group);
        this.enemies.splice(i, 1);
        continue;
      }
      e.update(dt, this);
      // 碰撞：敌人之间
      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        if (o.dead) continue;
        const dx = o.x - e.x;
        const dz = o.z - e.z;
        const rr = (o.r + e.r) * 0.9;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (rr - d) * 0.5;
          const wa = o.kind === 'boss' ? 0 : e.kind === 'boss' ? 1 : 0.5;
          o.x += (dx / d) * push * wa * 2;
          o.z += (dz / d) * push * wa * 2;
          e.x -= (dx / d) * push * (1 - wa) * 2;
          e.z -= (dz / d) * push * (1 - wa) * 2;
        }
      }
      if (this.state === 'play') {
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        const d = Math.hypot(dx, dz);
        if (e.kind === 'boss') {
          if (e.state === 'charge' && d < e.r + PLAYER.radius + 0.15 && !e.hitPlayer) {
            e.hitPlayer = true;
            this.hurtPlayer(e.hitDmg ?? e.def.dmg, 'boss-charge');
          } else if (e.state !== 'charge' && d < e.r + PLAYER.radius - 0.25) {
            this.hurtPlayer(1, 'boss-touch');
          }
        } else if (d < e.r + PLAYER.radius - 0.05) {
          this.hurtPlayer(e.def.dmg, e.kind);
        }
      }
    }

    // ---- 子弹 ----
    this.bullets.update(dt);
    for (let i = this.bullets.planes.length - 1; i >= 0; i--) {
      const b = this.bullets.planes[i];
      let gone = false;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = e.x - b.x;
        const dz = e.z - b.z;
        if (dx * dx + dz * dz < (e.r + 0.35) ** 2) {
          const l = Math.hypot(b.vx, b.vz) || 1;
          e.damage(1, b.vx / l, b.vz / l, this);
          this.confetti.burst(b.x, 0.6, b.z, 4, ['#fbf6ea', '#e8d3ac'], 3);
          this.sfx('hit');
          gone = true;
          break;
        }
      }
      if (gone) {
        this.bullets.planes.splice(i, 1);
      }
    }
    for (let i = this.bullets.inks.length - 1; i >= 0; i--) {
      const b = this.bullets.inks[i];
      const dx = p.x - b.x;
      const dz = p.z - b.z;
      if (this.state === 'play' && dx * dx + dz * dz < (PLAYER.radius + 0.22) ** 2) {
        this.hurtPlayer(b.dmg, 'ink');
        this.bullets.inks.splice(i, 1);
      }
    }

    // ---- 玩家不被墨怪压在身下：沿半径顶出去 ----
    if (this.state === 'play') {
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        const rr = e.r + 0.42;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.001;
          p.x = e.x + (dx / d) * rr;
          p.z = e.z + (dz / d) * rr;
        }
      }
      this.clampArena(p);
    }

    // ---- 补给 / 特效 ----
    this.pickups.update(dt, p.x, p.z, (x, z) => {
      const maxHp = this.rogue ? this.rogue.stats.maxHp : PLAYER.maxHp;
      if (p.hp < maxHp) {
        p.hp++;
        this.sfx('heal');
        this.toast('生命 +1');
        this.confetti.burst(x, 0.6, z, 12, ['#c8552a', '#fffaf2'], 4);
      } else {
        this.score += 25;
        this.toast('得分 +25');
      }
      this.updateHud();
    });
    this.confetti.update(dt);
    this.slashes.update(dt);

    // ---- Boss 预警（冲撞路径红条） ----
    if (this.telegraph.visible) {
      this.teleT += dt;
      const b = this.boss;
      if (!b || b.dead) {
        this.telegraph.visible = false;
      } else {
        const w = 3.9;
        const len = 14;
        const fx = Math.sin(b.rot);
        const fz = Math.cos(b.rot);
        this.telegraph.scale.set(w, len, 1);
        this.telegraph.position.set(b.x + fx * len * 0.5, 0.1, b.z + fz * len * 0.5);
        // 平面绕 X 轴放平后，本地 +Y 指向世界 -Z；再绕本地 Z 转 rot+π 才能对齐 Boss 朝向
        this.telegraph.rotation.z = b.rot + Math.PI;
        this.telegraph.material.opacity = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(this.teleT * 26));
        if (this.teleT > this.teleDur + 0.25) this.telegraph.visible = false;
      }
    }

    // ---- 相机 ----
    const night = this.world.night;
    // 竖屏时横向视野会变窄，按比例拉远，保证左右两侧的怪都在画面里
    const asp = this.camera.aspect || 1;
    const aspectFix = asp >= 1 ? 1 : clamp(0.92 / asp, 1, 1.35);
    const viewH = [15, 12.5, 9.5][this.view] * aspectFix;
    this.zoom = damp(this.zoom, this.zoomTarget, 8, dt);
    let dist = viewH * this.zoom;
    let pitch = [0.86, 0.72, 0.5][this.view];
    const yaw = Math.sin(this.time * 0.05) * 0.04;
    this.viewYaw = 0;
    const fwdZ = this.view === 0 ? 1.2 : this.view === 1 ? 1.6 : 2.2;
    let tx = p.x;
    let tz = p.z + fwdZ;

    // 圈地 / 撤墙镜头：平滑拉远抬高，框住围墙看它升起 / 落下，再回到玩家
    if (this.camCine) {
      this.camCine.t += dt;
      const k = Math.min(1, this.camCine.t / this.camCine.dur);
      const w = Math.sin(Math.PI * k); // 0→1→0 的平滑凸起
      const C = this.camCine;
      tx = lerp(tx, C.cx, w);
      tz = lerp(tz, C.cz - 13, w); // 镜头移向围墙那一侧
      dist = lerp(dist, 28 * aspectFix, w);
      pitch = lerp(pitch, 0.98, w);
      if (k >= 1) this.camCine = null;
    }

    this.camLook.x = damp(this.camLook.x, tx, 7, dt);
    this.camLook.z = damp(this.camLook.z, tz, 7, dt);
    this.camLook.y = 0.6;
    const cy = Math.sin(pitch) * dist;
    const ch = Math.cos(pitch) * dist;
    let cxp = this.camLook.x + Math.sin(yaw) * ch;
    let czp = this.camLook.z + Math.cos(yaw) * ch;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * (this.shakeT / 0.28);
      cxp += (Math.random() - 0.5) * a;
      czp += (Math.random() - 0.5) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    this.camera.position.set(cxp, cy, czp);
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();

    // ---- 灯光 / 昼夜 ----
    const sunDir = new THREE.Vector3(-0.55, 1, 0.35).normalize();
    this.sun.position.set(p.x + sunDir.x * 26, sunDir.y * 26, p.z + sunDir.z * 26);
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.intensity = lerp(2.6, 0.55, night);
    this.sun.color.copy(this.sunDay).lerp(this.sunNight, night);
    this.hemi.intensity = lerp(1.9, 0.72, night);
    this.hemi.color.copy(this.hemiDay).lerp(this.hemiNight, night);
    this.hemi.groundColor.copy(this.groundDay).lerp(this.groundNight, night);
    this.lamp.position.set(p.x, 1.5, p.z);
    this.lamp.intensity = lerp(2.5, 11, night);
    this.scene.background.copy(this.bgDay).lerp(this.bgNight, night);
    this.scene.fog.color.copy(this.scene.background);
    this.world.page.material.color.set(night > 0.5 ? '#141a2c' : '#2b1c12');

    // ---- 提示条 / 横幅 ----
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) $('banner').classList.remove('on');
    }
    if (this.state === 'win' && this.stateT > 0.4 && this.keys.has('enter')) this.nextLoop();

    if (this.mapOn || this.input.slow) {
      this.mapT = (this.mapT || 0) - dt;
      if (this.mapT <= 0) {
        this.mapT = 0.2;
        this.drawMap();
      }
    }
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) {
      this.hudT = 0.12;
      this.updateHud();
    }
    this.updatePointer();

    this.renderer.render(this.scene, this.camera);
  }

  /** 屏幕边缘的目标指示：纸门或 Boss 跑出画面时指个方向 */
  updatePointer() {
    const el = $('pointer');
    if (!el) return;
    const r = this.rogue;
    let tx = 0;
    let tz = 0;
    let label = '';
    if (r && r.stage === 'explore' && r.stele) {
      tx = r.stele.x;
      tz = r.stele.z;
      label = '石碑';
    } else if (this.boss && !this.boss.dead) {
      tx = this.boss.x;
      tz = this.boss.z;
      label = 'Boss';
    } else {
      el.classList.remove('on');
      return;
    }
    const v = (this._pv || (this._pv = new THREE.Vector3())).set(tx, 0.9, tz).project(this.camera);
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
      el.classList.remove('on');
      return;
    }
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) dy = 1;
    const ang = Math.atan2(dy, dx);
    const cs = Math.abs(Math.cos(ang));
    const sn = Math.abs(Math.sin(ang));
    const mx = W / 2 - 46;
    const my = H / 2 - 62;
    const rad = Math.min(cs > 1e-4 ? mx / cs : 1e9, sn > 1e-4 ? my / sn : 1e9);
    el.classList.add('on');
    el.style.left = `${(W / 2 + Math.cos(ang) * rad).toFixed(1)}px`;
    el.style.top = `${(H / 2 + Math.sin(ang) * rad).toFixed(1)}px`;
    const arrow = el.firstElementChild;
    if (arrow) arrow.style.transform = `rotate(${(ang + Math.PI / 2).toFixed(3)}rad)`;
    const cap = el.lastElementChild;
    if (cap && cap.textContent !== label) cap.textContent = label;
  }
}

// ---------------------------------------------------------------------- 调试钩子（供自检脚本使用）
function installDebug(game) {
  const api = {
    game,
    state: () => ({
      state: game.state,
      mode: game.mode,
      wave: game.rogue.wave,
      loop: game.loop,
      kills: game.kills,
      score: game.score,
      hp: game.player.hp,
      maxHp: game.rogue.stats.maxHp,
      x: +game.player.x.toFixed(2),
      z: +game.player.z.toFixed(2),
      time: +game.time.toFixed(2),
      fps: +game.fps.toFixed(1),
      tiles: game.world.list.length,
      arena: game.rogue.arena ? { x: game.rogue.arena.x, z: game.rogue.arena.z, r: game.rogue.arena.r } : null,
      stele: game.rogue.stele ? { x: +game.rogue.stele.x.toFixed(2), z: +game.rogue.stele.z.toFixed(2) } : null,
      arenaWall: !!game.wall,
      zone: { index: game.rogue.zoneIndex, key: game.rogue.zone.key, name: game.rogue.zone.name, boss: game.rogue.zone.boss },
      stage: game.rogue.stage,
      waves: game.rogue.zone.waves.length,
      level: game.rogue.level,
      xp: game.rogue.xp,
      xpMax: game.rogue.xpMax,
      upgrades: { ...game.rogue.taken },
      stats: { ...game.rogue.stats },
      gate: null,
      gold: game.rogue.gold,
      coinMul: +game.rogue.coinMul.toFixed(2),
      potions: { ...game.rogue.potions },
      buffs: { swift: +game.rogue.buffs.swift.toFixed(1), fury: +game.rogue.buffs.fury.toFixed(1) },
      equipped: Object.fromEntries(Object.entries(game.rogue.equipped).map(([k, it]) => [k, it ? { name: it.name, rarity: it.rarity, slot: it.slot } : null])),
      merchant: game.rogue.merchant ? { x: +game.rogue.merchant.x.toFixed(2), z: +game.rogue.merchant.z.toFixed(2), stock: game.rogue.merchant.stock.length } : null,
      puzzle: game.rogue.puzzle ? { open: game.rogue.puzzle.open, lit: game.rogue.puzzle.runes.filter((r) => r.on).length } : null,
      wild: game.enemies.filter((e) => e.wild && !e.dead).length,
      revealR: game.world.revealR,
      biome: game.world.forceBiome,
      wallAnim: game.wallAnim ? game.wallAnim.dir : 0,
      darts: game.shots.list.length,
      pools: game.pools.list.length,
      enemies: game.enemies.map((e) => ({ id: e.id, kind: e.kind, sub: e.sub || null, hp: e.hp, maxHp: e.maxHp, state: e.state, phase: e.phase, x: +e.x.toFixed(2), z: +e.z.toFixed(2) })),
      boss: game.boss ? { name: game.boss.name, sub: game.boss.sub, hp: game.boss.hp, maxHp: game.boss.maxHp, phase: game.boss.phase, ratio: +(game.boss.ratio || 0).toFixed(3), dmg: game.boss.atkDmg, state: game.boss.state } : null,
      night: +game.world.night.toFixed(2),
      quality: game.quality,
      log: game.log,
    }),
    start: () => game.start(),
    god: (on = true) => (game.god = on),
    teleport: (x, z) => {
      game.player.x = x;
      game.player.z = z;
    },
    attack: () => game.tryAttack(),
    killAll: () => {
      for (const e of [...game.enemies]) if (!e.dead) e.kill(game);
      if (game.rogue) game.rogue.pending.length = 0;
    },
    hurtBoss: (n) => game.boss && game.boss.damage(n, 0, 1, game),
    xp: (n = 20) => game.rogue.addXp(n),
    hurtPlayer: (n) => game.hurtPlayer(n, 'debug'),
    setNight: (on) => { game.nightMode = !!on; game.world.nightTarget = on ? 1 : 0; game.nightHold = 45; },
    move: (x, z) => { game.stick.vec.x = x; game.stick.vec.z = z; },
    pickUpgrade: (i = 0) => game.chooseUpgrade(i),
    giveGold: (n = 100) => game.rogue.addGold(n),
    potion: (kind = 'heal') => game.rogue.usePotion(kind),
    givePotion: (kind = 'heal') => game.rogue.addPotion(kind),
    giveItem: (zone = 0) => game.rogue.equipItem(rollItem(zone, 0.3)),
    buy: (i = 0) => game.rogue.buy(i),
    shopNow: () => {
      const m = game.rogue.merchant;
      if (!m) return false;
      game.player.x = m.x;
      game.player.z = m.z + 1.5;
      return true;
    },
    closeShop: () => game.closeShop(),
    wildNow: () => {
      game.rogue.wildT = 0;
      return true;
    },
    puzzleNow: () => {
      const pz = game.rogue.puzzle;
      if (!pz) return false;
      const r = pz.runes.find((q) => !q.on) || pz.runes[0];
      game.player.x = r.x;
      game.player.z = r.z;
      return true;
    },
    stele: () => (game.rogue.stele ? { x: +game.rogue.stele.x.toFixed(2), z: +game.rogue.stele.z.toFixed(2) } : null),
    goStele: () => {
      const s = game.rogue.stele;
      if (!s) return false;
      const a = Math.random() * Math.PI * 2;
      game.player.x = s.x + Math.sin(a) * 1.6;
      game.player.z = s.z + Math.cos(a) * 1.6;
      return true;
    },
    activate: () => game.rogue.activateStele(),
    bossNow: () => { if (game.rogue.stage === 'explore') game.rogue.activateStele(); game.rogue.pending.length = 0; for (const e of [...game.enemies]) if (!e.dead) e.kill(game); game.rogue.wave = game.rogue.zone.waves.length; game.rogue.spawnT = -9; return true; },
    build: BUILD,
    game: () => game,
  };
  window.__pt = api;
  return api;
}

function boot() {
  try {
    const game = new Game();
    installDebug(game);
    window.__ready = true;
  } catch (err) {
    console.error(err);
    const el = document.getElementById('fatal');
    if (el) {
      el.textContent = `启动失败：${err && err.message ? err.message : err}`;
      el.classList.add('on');
    }
    window.__bootError = String(err && err.stack ? err.stack : err);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();


















