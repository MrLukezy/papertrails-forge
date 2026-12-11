// 主循环：摇杆走位、自动攻击、区域推进、肉鸽升级、HUD、音效
import * as THREE from 'three';
import { TILE, PLAYER, C, R_REVEAL } from './config.js';
import { clamp, lerp, damp, angleDamp, TAU, rng, fmtTime } from './util.js';
import { World, BIOMES } from './world.js';
import { makePlayer, Enemy, Confetti, Bullets, Slashes, Pickups, ENEMY, BarBatch, BlobBatch } from './actors.js';
import { paperMat, makeGlowTexture, P, part, merge, paint } from './geo.js';
import { Shots } from './shots.js';
import { Joystick } from './joystick.js';
import { Rogue } from './rogue.js';
import { UPGRADES } from './upgrades.js';
import { RARITY, SLOT_NAME, SLOTS, POTIONS, itemStatLine, rollItem } from './gear.js';
import { BUILD } from './build.js';
import { AudioSys } from './audio.js';
import { updateCameraAndLights } from './camera.js';
import { buildHud, updateHud, setHint, banner, toast, showTitle, drawMap, updatePointer } from './hud.js';
import { bindInput, toggleMap, toggleNight, toggleMusic, cycleView, toggleLantern, scanHouse, lootHouse } from './input.js';
import { installDebug } from './debug.js';
import { Nameplates } from './nameplate.js';
import { showRewardedAd } from './ad.js';
import { killXp, bossXp, applyDefense } from './balance.js';
import { enemyGeo } from './actors.js';
import { flashMat } from './geo.js';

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
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !window.__PT_NO_MSAA__, powerPreference: 'high-performance' });
    this.baseRatio = Math.min(window.devicePixelRatio || 1, window.__PT_DPR_CAP__ || 2);
    this.resScale = 1;
    this.renderer.setPixelRatio(this.baseRatio);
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
    // r187 的 PCF 已用 Vogel disk 软采样：512 + 大半径 = 柔和纸艺阴影，
    // 阴影 pass 成本降为 2048 的 1/16，战斗保 60fps 的关键
    this.sun.shadow.mapSize.set(512, 512);
    this.sun.shadow.radius = 2.5;
    const sc = this.sun.shadow.camera;
    sc.left = -17;
    sc.right = 17;
    sc.top = 17;
    sc.bottom = -17;
    sc.near = 1;
    sc.far = 60;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    // 低端 / 软件渲染环境：起步即降阴影分辨率，避免先卡再降档
    if (window.__PT_LOW_END__) {
      this.quality = 1;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sun.shadow.mapSize.set(512, 512);
    }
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
    this.bars = new BarBatch(this.scene);
    this.blobs = new BlobBatch(this.scene, this.glowTex);
    this.plates = new Nameplates(this.scene);
    this.checkpoints = [];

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
  buildHud() { return buildHud(this); }
  updateHud() { return updateHud(this); }
  setHint(text, sticky = false) { return setHint(this, text, sticky); }
  banner(title, sub = '', dur = 2.4) { return banner(this, title, sub, dur); }
  toast(text) { return toast(this, text); }
  showTitle() { return showTitle(this); }

  // ------------------------------------------------------------------ 输入
  bindInput() { return bindInput(this); }
  toggleMap(on) { return toggleMap(this, on); }
  toggleNight() { return toggleNight(this); }
  toggleMusic() { return toggleMusic(this); }
  cycleView() { return cycleView(this); }
  toggleLantern() { return toggleLantern(this); }

  faceTo(x, z) {
    this.player.rot = Math.atan2(x - this.player.x, z - this.player.z);
  }

  // ------------------------------------------------------------------ 音频（实现见 audio.js）
  initAudio() { this.audio = new AudioSys(this); }
  ensureAudio() { return this.audio.ensure(); }
  tone(...a) { return this.audio.tone(...a); }
  noise(...a) { return this.audio.noise(...a); }
  sfx(name) { return this.audio.sfx(name); }
  startMusic() { return this.audio.startMusic(); }
  stopMusic() { return this.audio.stopMusic(); }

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
    this.banner('纸片人大冒险', '走进纸页世界 · 找到石碑才会圈出领地', 3.0);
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

  /** 复活点：出生点 + 每次圈地石碑 */
  addCheckpoint(x, z) {
    this.checkpoints.push({ x, z });
    if (this.checkpoints.length > 8) this.checkpoints.shift();
  }

  /** 死亡后复活：keep=看广告保留装备/构筑；否则等级/装备/构筑随机减半 */
  revive(keep) {
    this.clearLater();
    for (const e of this.enemies) if (e.group) this.scene.remove(e.group);
    this.enemies.length = 0;
    this.boss = null;
    this.bullets.clearInk();
    this.pickups.clear();
    this.shots.clear();
    this.pools.clear();
    if (!keep) this.rogue.halve();
    const cp = this.checkpoints[this.checkpoints.length - 1] || { x: this.player.x, z: this.player.z };
    this.player.x = cp.x;
    this.player.z = cp.z;
    this.player.dead = false;
    this.player.inv = 2;
    this.player.hp = this.rogue.stats.maxHp;
    this.rogue.enterExplore(false);
    this.syncHearts();
    this.state = 'play';
    this.stateT = 0;
    $('death').classList.remove('on');
    document.body.classList.remove('picking');
    this.banner(keep ? '广告复活 · 装备保留' : '减半复活', keep ? '装备与构筑完整保留' : '等级/装备/构筑随机减半', 2.6);
    this.ensureAudio();
    this.startMusic();
    this.updateHud();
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
    this.checkpoints = [{ x: this.player.x, z: this.player.z }];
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
    // 默认按玩家等级出怪（波次/野怪另有显式 setLevel 覆盖），避免低等级撞高等级怪
    e.setLevel(Math.max(1, Math.min(this.rogue ? this.rogue.zone.lv : 1, this.rogue ? this.rogue.level : 1)));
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
    // 信件线索集齐后才启用萤火虫指引（仅探索阶段）
    if (!s || this.state !== 'play' || !this.rogue.revealed || this.rogue.stage !== 'explore') {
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
        const ad = !s.sold && this.rogue.gold < it.price;
        return `<button class="shop-card${s.sold ? ' sold' : ''}" data-i="${i}" type="button" style="--rc:${rc}">
          <span class="shop-slot">${SLOT_NAME[it.slot]} · ${RARITY[it.rarity].name}</span>
          <b>${it.name}</b>
          <i>${itemStatLine(it)}</i>
          <em>${s.sold ? '已售' : `◉ ${it.price}`}</em>
          ${ad ? '<small class="ad-hint">金币不足 · 看广告免费拿</small>' : ''}
        </button>`;
      }
      const p = POTIONS[s.kind];
      const ad = !s.sold && this.rogue.gold < p.price;
      return `<button class="shop-card potion${s.sold ? ' sold' : ''}" data-i="${i}" type="button">
        <span class="shop-slot">药水 · ${p.key}</span>
        <b>${p.icon} ${p.name}</b>
        <i>${p.desc}</i>
        <em>${s.sold ? '已售' : `◉ ${p.price}`}</em>
        ${ad ? '<small class="ad-hint">金币不足 · 看广告免费拿</small>' : ''}
      </button>`;
    }).join('');
    box.querySelectorAll('.shop-card').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        if (this.rogue.buy(i)) { this.refreshShop(); return; }
        const s = this.rogue.merchant && this.rogue.merchant.stock[i];
        if (!s || s.sold) return;
        const price = s.type === 'gear' ? s.item.price : POTIONS[s.kind].price;
        if (this.rogue.gold < price) {
          showRewardedAd(() => { if (this.rogue.grantFree(i)) this.refreshShop(); }, () => this.toast('广告未看完'));
        }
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
    this.renderUpgrade();
    this.sfx('pickup');
  }

  /** 渲染当前三选一（供首次与看广告刷新共用） */
  renderUpgrade() {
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
  }

  /** 看广告刷新肉鸽三选一 */
  rerollUpgradeAd() {
    if (this.state !== 'pick') return;
    showRewardedAd(() => {
      this.offer = this.rogue.rollOffer(3);
      this.renderUpgrade();
      this.toast('已刷新三选一');
      this.sfx('pickup');
    }, () => this.toast('广告未看完 · 未刷新'));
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

  /** 等级差过大时打不动：给明确反馈 */
  onImmune(e) {
    if (!this._immuneTip || this.time - this._immuneTip > 2.5) {
      this._immuneTip = this.time;
      this.toast(`等级差距过大 · ${e.lv} 级目标免疫伤害`);
    }
  }

  hurtPlayer(n, src = '', srcLv = 0) {
    const p = this.player;
    if (p.inv > 0 || this.state !== 'play' || this.god) return;
    // 玩家防御：按自身等级减伤；来敌等级高于自身过多则被碾压
    const lv = this.rogue ? this.rogue.level : 1;
    const real = srcLv ? applyDefense(n, srcLv, lv) : n;
    if (real <= 0) return;
    p.hp = Math.max(0, p.hp - real);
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
      this.rogue.addXp(bossXp(this.rogue.level));
      this.later(1200, () => this.rogue && this.rogue.offerBossReward && this.rogue.offerBossReward());
      this.updateHud();
      return;
    }
    this.rogue.addXp(killXp(e.lv || 1, this.rogue.level));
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
    $('win-info').textContent = `十折通关 · 击败 ${this.kills} · 等级 ${this.rogue.level} · 用时 ${fmtTime(this.time)}`;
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
  drawMap() { return drawMap(this); }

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
    // 瞬时帧率 + 卡顿跳变计数（dt>25ms 记一次 jump），4Hz 刷新展示
    const rawMs = dt * 1000;
    this._instMs = (this._instMs || 16) * 0.7 + rawMs * 0.3;
    if (rawMs > 25) this._jumpCnt = (this._jumpCnt || 0) + 1;
    this._jumpT = (this._jumpT || 0) + dt;
    if (this._jumpT >= 1) { this._jumpLast = this._jumpCnt || 0; this._jumpCnt = 0; this._jumpT = 0; }
    this._fpsUiT = (this._fpsUiT || 0) + dt;
    if (this._fpsUiT >= 0.25) {
      this._fpsUiT = 0;
      const fe = $('fps');
      if (fe) {
        const label = `FPS ${Math.round(1000 / this._instMs)} · ${Math.round(this._instMs)}ms · jump ${this._jumpLast || 0}`;
        if (fe.textContent !== label) fe.textContent = label;
      }
    }
    // 动态分辨率控制（0.8s 一拍，滞回防抖）
    this._ema = (this._ema || 16) * 0.9 + dt * 1000 * 0.1;
    this._rsT = (this._rsT || 0) + dt;
    if (this._rsT > 0.8) {
      this._rsT = 0;
      // 分辨率兜底地板：真机保高清 0.85；软件渲染（模拟器/SwiftShader，仅开发环境）允许 0.6 保帧率
      const floor = window.__PT_SOFTWARE__ ? 0.6 : 0.85;
      if (this._ema > 18.5 && this.resScale > floor) {
        this.resScale = Math.max(floor, this.resScale - 0.07);
        this.applyRes();
      } else if (this._ema < 16.0 && this.resScale < 1) {
        this.resScale = Math.min(1, this.resScale + 0.05);
        this.applyRes();
      }
    }
    // 中档阴影 30Hz 更新：阴影 pass 成本减半，软阴影下观感差异极小
    this._shFrame = (this._shFrame || 0) + 1;
    if (this.quality === 1 && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.autoUpdate = false;
      if (this._shFrame % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    } else {
      this.renderer.shadowMap.autoUpdate = true;
    }
    if (this.fpsT >= 0.5) {
      this.fps = this.frames / this.fpsT;
      this.frames = 0;
      this.fpsT = 0;
      this.adaptQuality();
      // 右上角实时帧率（网页 DOM / 小游戏 Canvas HUD 共用同一数据源）
      const fe = $('fps');
      if (fe) {
        const label = `FPS ${Math.round(this.fps)} · ${Math.round(1000 / this.fps)}ms`;
        if (fe.textContent !== label) fe.textContent = label;
      }
    }
    this.step(dt);
  }

  /** 自适应画质：帧率持续低于目标时逐级降低阴影与像素比（目标 60fps） */
  adaptQuality() {
    if (this.state !== 'play' || this.fps > 52 || this.time < 2) return;
    this.slow = (this.slow || 0) + 1;
    if (this.slow < 2) return;
    this.slow = 0;
    if (this.quality === 2) {
      this.quality = 1;
      this.applyRes();
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sun.shadow.mapSize.set(512, 512);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
      this.resize();
    } else if (this.quality === 1) {
      this.quality = 0;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
      // 高清优先：不降 DPR，只关阴影；分辨率兜底见动态分辨率（地板 0.85）
      this.applyRes();
      this.resize();
    }
  }

  /** 动态分辨率：帧时间 EMA 超预算降内部分辨率，富余时回升，保战斗 60fps */
  applyRes() {
    this.renderer.setPixelRatio(this.baseRatio * this.resScale);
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
    this.bars.begin();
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
            this.hurtPlayer(e.hitDmg ?? e.def.dmg, 'boss-charge', e.lv);
          } else if (e.state !== 'charge' && d < e.r + PLAYER.radius - 0.25) {
            this.hurtPlayer(1, 'boss-touch', e.lv);
          }
        } else if (d < e.r + PLAYER.radius - 0.05) {
          this.hurtPlayer(e.def.dmg, e.kind, e.lv);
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
    this.bars.end();
    // 单位铭牌（Lv/名称/血条）
    this.plates.sync(this.enemies, { id: 'player', x: p.x, z: p.z, y: 0, hp: p.hp, maxHp: this.rogue.stats.maxHp, lv: this.rogue.level, name: '纸灵' });
    // 接触阴影贴片：玩家 + 存活怪，1 个 drawcall
    this.blobs.begin();
    this.blobs.push(this.player.x, this.player.z, 0.55);
    for (const e of this.enemies) if (!e.dead) this.blobs.push(e.x, e.z, e.r * (e.kind === 'boss' ? 1.15 : 1));
    this.blobs.end();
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

    // ---- 相机 + 灯光 / 昼夜（实现见 camera.js） ----
    updateCameraAndLights(this, dt);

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
    this.scanHouse();
    this.updatePointer();

    this.renderer.render(this.scene, this.camera);
  }

  /** 房子可搜刮（实现见 input.js） */
  scanHouse() { return scanHouse(this); }
  lootHouse() { return lootHouse(this); }

  /** 线索集齐：萤火虫引路 */
  onClueComplete() {
    this.toast('信件集齐 · 萤火虫为你引路');
    this.sfx('win');
    this.banner('墨迹指向已明', '跟着萤火虫去找它', 2.4);
  }

  /** 打开信笺 UI（纸信表现） */
  showLetter(text) {
    const el = $('letter');
    if (!el) return;
    const body = $('letter-body');
    if (body) body.textContent = text;
    const meta = $('letter-meta');
    if (meta) meta.textContent = `线索 ${this.rogue.clues}/3 · ${this.rogue.zone.bossName} Lv.${this.rogue.zone.lv}`;
    el.classList.add('on');
    this.sfx('pop');
    clearTimeout(this._letterT);
    this._letterT = setTimeout(() => el.classList.remove('on'), 4200);
  }

  /** 屏幕边缘的目标指示（实现见 hud.js） */
  updatePointer() { return updatePointer(this); }
}

// 调试钩子已拆至 debug.js（installDebug）

// 软件渲染（SwiftShader/llvmpipe 等）识别：关 MSAA、限 DPR、起步降阴影。
// 硬件 GPU 不受影响；wx端适配层也会按设备档位预置同名旗标。
function detectLowEnd() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const nomsaa = /[?&]nomsaa=1/.test(location.search);
    if (nomsaa || /swiftshader|llvmpipe|software|basic render/i.test(rn)) {
      window.__PT_NO_MSAA__ = true;
      window.__PT_DPR_CAP__ = 1;
      window.__PT_LOW_END__ = true;
      window.__PT_SOFTWARE__ = true;
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  } catch (e) {}
}

function boot() {
  try {
    detectLowEnd();
    const game = new Game();
    installDebug(game);
    // shader 预热：标题页预编译战斗材质（敌人几何+闪白），消除首战编译尖峰（three r152+ compileAsync）
    try {
      const warm = new THREE.Group();
      for (const k of ['slime', 'moth', 'spitter']) warm.add(new THREE.Mesh(enemyGeo(k), paperMat()));
      warm.add(new THREE.Mesh(enemyGeo('slime'), flashMat));
      game.scene.add(warm);
      const drop = () => game.scene.remove(warm);
      game.renderer.compileAsync(game.scene, game.camera).then(drop, drop);
    } catch (e) {}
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


















