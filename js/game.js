import {beat,steer,kick} from './lantern-feel.js';
import { LanternBook } from './lantern-book.js';
import { blessingControls } from './lantern-blessings.js';
import {impact,tickBuild} from './impact.js';
import {Effects3D,signatures} from './spectacle.js';
import {buildBoundary} from './boundary.js';
// 主循环：摇杆走位、自动攻击、区域推进、肉鸽升级、HUD、音效
import * as THREE from 'three';
import { TILE, PLAYER, C, R_REVEAL } from './config.js';
import { clamp, damp, angleDamp, TAU, rng, fmtTime } from './util.js';
import { Wildlife } from './wildlife.js';
import { Weather } from './weather.js';
import { Meadow } from './meadow.js';
import { Folds } from './folds.js';
import {safeZone,materialDrop} from './river.js';
import {Portal,locationLabel} from './portal.js';
import { ChapterTurn } from './chapter-turn.js';
import { resetActions, roll, launchCranes, tickActions, ROLL_TIME } from './actions.js';
import { Vista } from './vista.js';
import { World, BIOMES } from './world.js';
import { makePlayer, Enemy, Confetti, Bullets, Slashes, Pickups, ENEMY, BarBatch, BlobBatch, MobBatch } from './actors.js';
import { paperMat, makeGlowTexture, P, part, merge, paint, flashMat } from './geo.js';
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
import { mountCards, paintHand, tickCards } from './card-art.js';
import { InkFX } from './fx.js';
import { Marks, Pools } from './marks.js';
import { loadPage, savePage, restorePage, clearPage, keepPage } from './bookmark.js';
import { openBook } from './bookshelf.js';
import { PATHS, pathOf, points, nextPerk } from './upgrades.js';
import { canWatch, watch } from './ad.js';
import { killXp, bossXp, applyDefense } from './balance.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const NUM = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
// 结算信息里的分隔点两侧不换行，避免窄屏折行后以「·」开头；数值和它的标签也不拆开。
const DOT = '\u00A0·\u00A0', NB = '\u00A0';

export { BUILD };

class Game {
  constructor() {
    this.canvas = $('atlas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !window.__PT_NO_MSAA__, powerPreference: 'high-performance' });
    window.__PT_ATTACH__?.(this.renderer);
    this.baseRatio = Math.min(window.devicePixelRatio || 1, window.__PT_DPR_CAP__ || 2);
    this.resScale = 1;
    this.renderer.setPixelRatio(this.baseRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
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
    this.scene.add(this.sun, this.sun.target);
    this.lamp = new THREE.PointLight('#ffc45a', 0, 9, 1.6);
    this.scene.add(this.lamp);

    // 世界与实体
    this.world = new World(this.scene);
    this.vista = new Vista(this.scene);
    this.portal=new Portal(this.scene);
    this.wildlife = new Wildlife(this.scene,window.__PT_LOW_END__);
    this.weather = new Weather(this.scene);
    this.landscape=this.scene.children.filter(o=>!o.isLight&&o!==this.sun.target);
    this.playerGroup = makePlayer();
    this.scene.add(this.playerGroup);
    this.confetti = new Confetti(this.scene, window.__PT_LOW_END__ ? 90 : 175);
    this.bullets = new Bullets(this.scene);
    this.slashes = new Slashes(this.scene);
    this.pickups = new Pickups(this.scene);
    this.enemies = [];
    this.lanterns = [];
    this.glowTex = makeGlowTexture();
    this.bars = new BarBatch(this.scene);
    this.blobs = new BlobBatch(this.scene, this.glowTex);

    this.checkpoints = [];

    this.telegraph = new Marks(this.scene);
    this.sparks=new Effects3D(this.scene,window.__PT_LOW_END__);
    this.fx = new InkFX(this.scene,window.__PT_LOW_END__);
    this.mobs = new MobBatch(this.scene);
    this.playerGroup.scale.setScalar(1.22);
    const hero = this.playerGroup.userData.body;
    hero.material = hero.material.clone();
    hero.material.emissive.set('#ffc070');
    hero.material.emissiveIntensity = 0;
    // 起伏的折纸屋檐和墨主都可能挡住脚下的玩家。
    this.heroDepthBias = { value: 0 };
    hero.material.onBeforeCompile = shader => {
      shader.uniforms.heroDepthBias = this.heroDepthBias;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        `float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=vec3(.55,.26,.073)*edge*edge*(.68+.32*normal.y);
        #include <opaque_fragment>`);
      shader.vertexShader = 'uniform float heroDepthBias;\n' + shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n gl_Position.z -= heroDepthBias / max(1.0, gl_Position.w - heroDepthBias);');
    };
    this.playerGroup.userData.blade.material = hero.material;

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
    this.quality = window.__PT_LOW_END__ ? 0 : (window.__PT_MOBILE__ || window.__PT_TOUCH_WEB__) ? 1 : 2;
    this.renderer.shadowMap.enabled = this.sun.castShadow = this.quality > 0;
    this.slow = 0;
    this.log = [];
    this.lastDamageSource = '';

    this.initAudio();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // 肉鸽层：纸钉、毒圈、摇杆、区域推进（要先于 HUD 建立，HUD 会读等级和血量上限）
    this.shots = new Shots(this.scene);
    this.pools = new Pools(this.scene);
    this.folds=new Folds(this);
    this.stick = new Joystick($('stick'), $('knob'),(x,y)=>this.folds.tap(x,y));
    this.autofireT = 0;
    this.offer = [];
    this.pendingUp = 0;
    this.rogue = new Rogue(this);
    this.buildHud();
    this.bookmark = loadPage();
    this.replayThrough = 0;
    this.book = openBook(this);
    this.showTitle();
    $('ad-revive').textContent = '重燃纸灯 · 保留构筑';
    $('halve-revive').textContent = '轻装重试 · 成长减半';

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
  sfx(name) { return this.audio.sfx(name); }
  startMusic() { return this.audio.startMusic(); }
  stopMusic() { return this.audio.stopMusic(); }

  // ------------------------------------------------------------------ 流程
  start(index = 0, story = false) {
    if (this.state !== 'title') return;
    if(story && window.__PT_LANTERN__ && !window.__PT_LANTERN__.ready){
      window.__PT_LANTERN__.open(()=>this.start(index,true));
      return;
    }
    const atlas=this.book.close();
    if(story){
      this.landscape.forEach(o=>o.visible=false);
    }else{
      this.meadow=new Meadow(atlas,this.world,this.scene,this.playerGroup.userData.body);
      this.meadow.sync(this.world);
    }
    resetActions(this);
    if(!story&&!this.previewForest)keepPage(this.bookmark);
    if (index < this.bookmark?.zoneIndex) this.replayThrough = this.bookmark.zoneIndex;
    this.state = 'play';
    this.time = this.dayT = this.stateT = 0;
    $('title').classList.remove('on');
    this.ensureAudio();
    if (this.audio.actx?.state === 'suspended') this.audio.actx.resume();
    this.startMusic();
    this.checkpoints = [{ x: this.player.x, z: this.player.z }];
    this.syncHearts();
    this.reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(story){this.story=new LanternBook(this,atlas);this.story.start();if(this.state==='loading')return;}
    else if(!index){
      this.player.rot=Math.PI;
      if(!this.reducedMotion){
        this.intro={t:0,dur:1.2,x:this.player.x,z:this.player.z};
        $('banner').classList.add('intro');
        document.body.classList.add('intro');
      }
      this.setHint('拖动走位 · 纸钉会自己飞向墨怪');
      this.banner('初灯 · 消失的村庄','钟声停了，小狐叼来了阿笺的信',1.2);
      this.log.push({t:0,ev:'start'});
    }
    this.sfx('wave');
    this.updateHud();
  }

  turnChapter(index){
    if(this.reducedMotion||this.pageTurn)return;
    this.pageTurn=new ChapterTurn(this,index);
    this.log.push({t:this.time,ev:'page-turn',index});
  }

  skipIntro(){
    if(!this.intro)return;
    this.intro=null;
    this.bannerT=0;
    $('banner').classList.remove('intro');
    $('banner').classList.remove('on');
    document.body.classList.remove('intro');
  }

  rollPaper(){return roll(this);}
  sendCranes(){return launchCranes(this);}

  resumeBook(data = this.bookmark) {
    if (this.state !== 'title' || !data) return;
    this.start(data.zoneIndex);
    restorePage(this, data);
    this.recordPage((this.loop-1)*10+this.rogue.zoneIndex);
    this.nextHeading();
  }

  togglePause() {
    if (this.state !== 'play' && this.state !== 'pause') return;
    const pause = this.state === 'play';
    if(this.gm?.combat)return this.gm.pause(pause);
    this.state = pause ? 'pause' : 'play';
    this.keys.clear();
    this.stick.release();
    $('pause').classList.toggle('on', pause);
    document.body.classList.toggle('picking', pause);
    if (pause) {
      $('return-book').hidden=!this.story||!!this.gm;
      const r = this.rogue;
      $('pause-info').textContent = r.zone.sub + ' · ' + (r.stage === 'boss' ? '墨主' : r.progress);
      $('reach-info').textContent='纸钉 '+r.stats.range.toFixed(1)+' 步  ·  燃灯 '+r.stats.lightRadius.toFixed(1)+' 步';
      const lineup=PATHS.map(path=>({path,n:points(path,r.taken)})).sort((a,b)=>b.n-a.n);
      const main=lineup[0];
      $('build-info').textContent=[
        '硬直 '+Math.round(r.stats.stagger*1000)+' 毫秒　击退 '+r.stats.push.toFixed(2)+' 步',
        ...[0,3].map(start=>lineup.slice(start,start+3).map(({path,n})=>path.name+' '+n+(n>=6?'★':n>=3?'✧':'')).join('　')),
        main.n?main.path.name+' · '+(main.n>=6?'已成型':(main.n<3?3:6)+' 层')+' '+nextPerk(main.path,main.n):'首次拆信时可以自由挑选六种流派'
      ].join('\n');
      $('loadout').textContent = Object.values(r.equipped).filter(Boolean).map(it=>it.name).join(' · ') || '未装备纸具';
      $('memo').textContent = r.zoneIndex ? this.lastPage || '' : '妹妹阿笺消失在墨潮里。循着她的纸灯，收回散落的十页家书。';
      this.story?.pause();
      $('music-btn').textContent = this.musicOn ? '关闭音乐' : '开启音乐';
    } else {
      this.player.inv = Math.max(this.player.inv, 0.45);
      if(this.audio.actx?.state==='suspended') this.audio.actx.resume?.();
      this.startMusic();
    }
  }

  returnToBook(keep=true) {
    const b=this.story;
    if(!b||this.gm)return;
    if(keep)b.bookmark();
    this.stopMusic();this.clearLater();this.keys.clear();this.stick.release();
    resetActions(this);
    b.clearAttacks();
    b.stage.dispose();b.atlas.tex.dispose();
    b.warningLayer?.remove();
    this.enemies.length=0;this.story=null;this.revisit=false;
    this.kills=this.time=this.hitStop=this.healthFlash=this.wardFlash=this.delayedHp=0;
    this.rogue.reset();
    document.body.classList.remove('lantern','journey','cutting','picking');
    for(const id of ['pause','prompt','banner','hint','chain'])$(id).classList.remove('on');
    for(const id of ['lantern-head','lantern-talk','lantern-leaf','trail-map','trail-gift','trail-hint',
      'trail-lamp','visit','last-night','night-caption','farewell-page','foe-life'])$(id).hidden=true;
    $('lantern-head').model=null;
    $('lantern-talk').classList.remove('scene');
    $('trail-map').classList.remove('big');
    this.state='title';this.showTitle();this.book.reopen();this.invalidated=true;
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

  /** 死亡后复活：keep=重燃纸灯保留装备/构筑；否则等级/装备/构筑随机减半 */
  revive(keep) {
    if (this.state !== 'dead') return;
    // 在开战前倒下时仍回探索检查点，不能从村口远程开启钟楼战场。
    this.ferry=null;
    this.folds.reset();
    this.clearLater();
    this.removeArena();
    this.camCine = null;
    this.rogue.arena = null;
    this.rogue.guard=null;
    this.telegraph.visible = false;
    this.pendingUp = 0;
    this.player.chill = 0;
    this.stick.release();
    for (const e of this.enemies) this.removeEnemy(e);
    this.enemies.length = 0;
    this.boss = null;
    this.bullets.clearInk();
    this.pickups.clear();
    this.shots.clear();
    this.pools.clear();
    if (!keep) {
      const r=this.rogue,first=Object.keys(r.taken)[0];
      r.halve();
      if(r.firstTrail && first && !r.stats.glow){r.taken[first]=1;r.recalc();}
    }
    const cp = this.checkpoints[this.checkpoints.length - 1] || { x: this.player.x, z: this.player.z };
    this.player.x = cp.x;
    this.player.z = cp.z;
    this.player.dead = false;
    resetActions(this);
    this.player.inv = 2;
    this.player.hp = this.rogue.stats.maxHp;
    this.rogue.retryWave=keep&&this.rogue.stage==='waves'?this.rogue.wave:0;
    this.rogue.retryBoss = keep && this.rogue.stage === 'boss';
    if (this.rogue.retryBoss) this.rogue.potions.heal=Math.max(1,this.rogue.potions.heal);
    if(this.rogue.stage!=='explore') {
      this.rogue.enterExplore(false,true);
      this.rogue.stele.x = cp.x;
      this.rogue.stele.z = cp.z - 6;
      this.buildStele(this.rogue.stele);
    } else {
      // 探索意外倒下时保留谜题、掉落和每个已触发的遭遇。
      this.rogue.wildT=Math.max(5,this.rogue.wildT);
    }
    this.syncHearts();
    this.state = 'play';
    this.stateT = 0;
    $('death').classList.remove('on');
    document.body.classList.remove('picking');
    this.banner(keep ? '纸灯重燃' : '减半复活', this.rogue.retryBoss ? '触碑再战墨主 · 已跳过小怪' : this.rogue.retryWave ? '回到界碑 · 从第 '+this.rogue.retryWave+' 波继续' : keep ? '装备与构筑完整保留' : '等级/装备/构筑随机减半', 2.6);
    this.ensureAudio();
    this.startMusic();
    this.updateHud();
  }

  restart() {
    this.pageTurn?.dispose();this.pageTurn=null;
    this.conversation=this.speech=null;
    this.combatZoom=0;
    this.previewForest=false;
    this.skipIntro();
    resetActions(this);
    this.clearLater();
    clearTimeout(this.toastTimer);
    $('prompt').classList.remove('on');
    for (const e of this.enemies) this.removeEnemy(e);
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
    this.time = this.dayT = this.autofireT = this.player.chill = 0;
    this.log.length = 0;
    this.stick.release();
    this.camCine = null;
    this.score = 0;
    this.player.dead = false;
    this.player.attackT = this.player.chill = 0;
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

  removeEnemy(e) {
    if (e.kind !== 'boss') return;
    this.scene.remove(e.group);
    e.group.userData.body.geometry.dispose();
    e.inkMat?.dispose();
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
    e.area=this.rogue?.zoneIndex??0;
    if(kind==='skitter')e.cool=.32;
    // 默认按玩家等级出怪（波次/野怪另有显式 setLevel 覆盖），避免低等级撞高等级怪
    e.setLevel(Math.max(1, Math.min(this.rogue ? this.rogue.zone.lv : 1, this.rogue ? this.rogue.level : 1)));
    this.enemies.push(e);
    this.confetti.burst(ex, 0.3, ez, kind === 'boss' ? 40 : 8, ['#2a2740', '#4a4470', '#efe0c2'], kind === 'boss' ? 7 : 3.5);
    if(!this.story)this.updateHud();
    return e;
  }

  // ------------------------------------------------------------------ 肉鸽
  /** 当前场地（给 Boss / 怪用的只读引用） */
  get arena() {
    return this.rogue ? this.rogue.arena : null;
  }

  /** 把玩家/敌人限制在当前区域内 */
  clampArena(pos) {
    if(this.story)return this.story.clamp(pos);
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
    this.wall.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.material.isMeshBasicMaterial) o.material.dispose();
    });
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
    const grp=buildBoundary(A,this.rogue.zoneIndex);
    grp.scale.y = 0.01; // 从地面拔起
    this.scene.add(grp);
    this.wall = grp;
    this.wallAnim = { t: 0, dir: 1 };
  }

  // 用实际镜头投影筛选。首领与小怪只在头顶状态栏和底栏之间参与索敌与命中。
  markTargets() {
    const v = this.targetPoint ||= new THREE.Vector3();
    const height = window.innerHeight;
    const top = window.__PT_MOBILE__ ? (window.__PT_TOP__ || 70) : 0;
    const ymax = 1 - 2 * (top + (this.boss ? 124 : 84)) / height;
    const bottom = window.__PT_BOTTOM__ || 0;
    const ymin = Math.max(-.75, -1 + 2 * (bottom + 70) / height);
    const skillLeft = 1 - 2 * 160 / window.innerWidth;
    const skillTop = -1 + 2 * (bottom + (this.folds.current?229:160)) / height;
    for (const e of this.enemies) {
      v.set(e.x, (e.y || 0) + (e.kind === 'boss' ? 1 : .46), e.z).project(this.camera);
      e.inView = !e.dead && v.z > -1 && v.z < 1 && Math.abs(v.x) < .91 && v.y < ymax && v.y > ymin
        && !(v.x > skillLeft && v.y < skillTop)
        && !(v.x>1-174/window.innerWidth && v.y<-1+2*(bottom+229)/height);
      e.targetable = !this.story?.sheltered && !e.resting && !e.diving && e.inView && e.age >= .14 && !e.pressed && !e.inGate;
      if(e.targetable&&this.story?.records)this.story.records.creature(e,this.story.page);
    }
  }

  autoAttack(dt, manual=false) {
    if(this.story?.sheltered)return false;
    const p = this.player, st = this.rogue.stats;
    this.autofireT -= dt;
    let best = null, bd = Infinity;
    for (const e of this.enemies) {
      if (e.dead || !e.targetable) continue;
      const d = Math.hypot(e.x-p.x,e.z-p.z);
      const priority=d-(this.story&&e.seal>this.time?1.8:0);
      if (priority < bd && d <= st.range + (e.kind==='boss' ? .8 : 0)) { bd=priority; best=e; }
    }
    if (!best) return false;
    const angle = Math.atan2(best.x-p.x,best.z-p.z);
    p.rot = manual ? angle : angleDamp(p.rot, angle, 11, dt);
    if (!manual && this.autofireT > 0) return false;
    this.autofireT = st.cd/(this.time<this.rogue.surgeUntil?1+st.surge:1);
    this.story?.records?.move('dart');
    const dx=Math.sin(angle), dz=Math.cos(angle);
    if(this.story)this.story.stage.skills.dart(dx,dz,best);
    else this.shots.fire(p.x+dx*.48,p.z+dz*.48,dx,dz,st,this);
    p.attackT=.32;p.aim=angle;p.rot=angle;
    if(!this.story)this.sfx('swing');
    return true;
  }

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
        new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffc45a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      glow.scale.set(6, 6, 1);
      glow.position.set(0, 1.7, 0);
      // 光柱：从远处也能看见石碑在哪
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
    $('hint').classList.remove('on');
    const p = $('prompt');
    if (p && p.dataset.stele === '1') {
      p.dataset.stele = '';
      p.classList.remove('on');
    }
  }

  /** 石碑呼吸 + 靠近提示 */
  updateStele(dt) {
    const s = this.rogue && this.rogue.stele;
    const m = this.steleMesh;
    if (!m) return;
    if (!s) {
      m.visible = false;
      return;
    }
    m.visible = !s.kind;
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
    if (d < 7.5 && !s.kind) {
      this.nearStele = true;
      p.textContent = d < 3.6 ? '触碰印记，唤醒墨主' : '碑旁传来脚步声';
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

  // ------------------------------------------------------------------ 商人 / 商店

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
        new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffc45a', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })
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

  /** 商人灯笼 */
  updateWorldProps(dt) {
    const night = this.world.night;
    const m = this.merchantMesh;
    const mm = this.rogue && this.rogue.merchant;
    if (m && mm) {
      m.userData.lantern.material.opacity = (0.4 + 0.35 * night) + 0.12 * Math.sin(mm.t * 3);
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
    const assistance = !this.rogue.giftUsed ? '旅人赠礼 · 本局限一件' : canWatch(this,'shop') ? '看视频领此物 · 本折限一次' : '金币不足';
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
          ${ad ? `<small class="ad-hint">${assistance}</small>` : ''}
        </button>`;
      }
      const p = POTIONS[s.kind];
      const ad = !s.sold && this.rogue.gold < p.price;
      return `<button class="shop-card potion${s.sold ? ' sold' : ''}" data-i="${i}" type="button">
        <span class="shop-slot">药水 · ${p.key}</span>
        <b>${p.icon} ${p.name}</b>
        <i>${p.desc}</i>
        <em>${s.sold ? '已售' : `◉ ${p.price}`}</em>
        ${ad ? `<small class="ad-hint">${assistance}</small>` : ''}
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
          if (!this.rogue.giftUsed) {
            if (this.rogue.grantFree(i)) {
              this.rogue.giftUsed = true;
              this.refreshShop();
            }
            return;
          }
          const merchant=this.rogue.merchant;
          if(!canWatch(this,'shop'))return;
          // 缺金商品要二次确认，避免浏览货架时误播。
          if(merchant.confirm!==i) {
            merchant.confirm=i;
            this.refreshShop();
            $('shop-list').children[i].querySelector('.ad-hint').textContent='再点一次 · 看完视频领取';
            return;
          }
          merchant.confirm=null;
          watch(this,'shop',()=>this.state==='shop' && merchant===this.rogue.merchant && !s.sold,
            ()=>{this.rogue.grantFree(i);this.refreshShop();},
            msg=>{this.refreshShop();$('shop-list').children[i].querySelector('.ad-hint').textContent=msg;});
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
  addTrailReward() {
    this.rogue.addGold(18);
    this.setHint('点一张牌 · 点亮纸灯');
    this.confetti.burst(this.player.x,.7,this.player.z,18,['#ffd860','#fff3b0'],4);
    this.offerUpgrade(null,true);
  }

  offerUpgrade(page = null,opening=false) {
    if (this.state !== 'play') {
      // 连着升两级时先记下来，选完这一张再补
      this.pendingUp = (this.pendingUp || 0) + 1;
      return;
    }
    this.opening=opening;
    this.pageReward = page;
    this.rerolled = false;
    this.offer = this.rogue.rollOffer(3);
    if (!this.offer.length) {
      this.rogue.addGold(25);
      if (page) { if(this.rogue.unread[0]===page)this.rogue.unread.shift();this.lastPage=page.story;this.nextHeading();savePage(this); }
      return;
    }
    this.state = 'pick';
    this.stateT = 0;
    this.renderUpgrade();
    this.sfx('pick');
  }

  /** 渲染当前三选一（供首次与免费换牌共用） */
  renderUpgrade(message='') {
    const r = this.rogue, reward = this.pageReward;
    $('upgrade-title').textContent = reward ? reward.chapter + ' · 第 ' + r.zoneIndex + ' 页' : Object.keys(r.taken).length ? '添一笔' : '选一张牌 · 点亮纸灯';
    $('story').textContent = reward ? reward.story : !Object.keys(r.taken).length ? '「哥，如果我没回家，去问村里的木匠婆婆。」' : '';
    $('reroll-ad').textContent = this.opening ? (this.rerolled?'切换 · 飞羽 / 朱砂 / 霜灯':'切换 · 震山 / 鸣雷 / 星环') : !this.rerolled ? '换一组 · 本次免费' : canWatch(this,'reroll') ? '看视频 · 额外换一组' : '本次已换过';
    const chapter=$('chapter-ad');
    chapter.classList.toggle('on',!!reward && canWatch(this,'chapter'));
    chapter.textContent='看视频领 30 金';
    const info = $('upgrade-level');
    if (info) info.textContent = this.opening?'六种流派任选 · 可来回切换':reward ? '选好折法 · 去'+r.zone.name+'找'+r.goal.name : `等级 ${r.level} · 纸钉 ${r.stats.range.toFixed(1)} 步`+(r.stats.picks<4?' · 选牌后 +0.4':' · 同系 3 / 6 层成型');
    $('upgrade').classList.toggle('blessings',!!this.story);
    $('upgrade').classList.add('on');
    document.body.classList.add('picking');
    if(this.story)blessingControls(this.story,message);
    const hand=this.offer;
    mountCards($('upgrade-list'),hand,r.taken,u=>{
      if(!this.story?.prize)return this.perkHint(u);
      if(!u.item)return '初灯草甸的专属祝福';
      const old=r.equipped[u.item.slot];
      return old?'替换'+old.name+'（'+itemStatLine(old)+'）':'选取后立即装备';
    },i=>{if(this.offer===hand)this.chooseUpgrade(i);},!!this.story);
    if(this.story?.videoHand===hand){
      for(const b of $('upgrade-list').children)b.disabled=true;
    }
  }

  perkHint(u) {
    const path = pathOf(u.id);
    if (!path) return '通用 · 不计入流派层数';
    const n = points(path, this.rogue.taken) + 1;
    if(n===1 && u.id==='multi')return '纸鹤从三只增加到五只';
    if(n===1 && u.id==='burst')return '纸鹤命中也会引爆周围墨怪';
    if(n===1 && u.id==='frost')return '纸鹤命中也能减速';
    if (n > 6) return '已成型 · '+path.perks[1];
    if(n===1 && path.name==='鸣雷')return '每三轮命中落雷，跳向邻敌';
    if(n===1 && path.name==='震山')return '前三层对首领每层增伤 13%';
    if(n===1 && path.name==='星环')return '飞星绕身，撞击敌人造成伤害';
    // 预览的是选取后达到的门槛，刚好第 3 层时展示本次激活的专精。
    return (n === 3 || n === 6 ? '激活 · ' : (n < 3 ? 3 : 6) + ' 层 · ') + nextPerk(path,n-1);
  }

  rerollUpgradeAd() {
    if(this.state!=='pick')return;
    if(this.story)return this.story.watchBlessing('reroll');
    const hand=this.offer;
    const swap=()=>{
      this.rerolled=this.opening?!this.rerolled:true;
      this.offer=this.rogue.rollOffer(3,hand);
      this.renderUpgrade();
      this.sfx('pick');
    };
    if(this.opening||!this.rerolled)swap();
    else watch(this,'reroll',()=>this.state==='pick' && this.offer===hand,swap,
      ()=>{
        $('reroll-ad').textContent='重试看视频换牌';
      });
  }

  chapterBonus(){
    const page=this.pageReward;
    if(this.state!=='pick'||!page)return;
    watch(this,'chapter',()=>this.state==='pick' && this.pageReward===page,()=>{
      this.rogue.gold+=30;
      this.renderUpgrade();
      $('upgrade-level').textContent='已收下 30 金 · 去'+this.rogue.zone.name+'找'+this.rogue.goal.name;
      this.sfx('chain');
    },msg=>{$('upgrade-level').textContent=msg;});
  }

  rescuePack(){
    const death=this.deathId;
    watch(this,'supply',()=>this.state==='dead' && this.deathId===death,()=>{
      if(!this.rogue.zoneIndex){
        // 可选的首折原地重燃保留场上敌人与折页进度，免费重燃仍走原检查点。
        this.clearLater();
        this.player.hp=this.rogue.stats.maxHp;
        this.player.inv=2;
        this.player.dead=false;
        this.stick.release();
        this.keys.clear();
        this.state='play';
        this.stateT=0;
        $('death').classList.remove('on');
        document.body.classList.remove('picking');
        this.startMusic();
        this.updateHud();
        this.fx.wave(this.player.x,this.player.z,2.7,0xffcb66);
        return;
      }
      this.rogue.potions.heal+=2;
      this.rogue.potions.fury++;
      this.revive(true);
      this.toast('驿站补给 · 回血药 ×2 · 增伤药 ×1');
    },msg=>{ $('death-info').textContent=msg; });
  }

  chooseUpgrade(i) {
    if (this.state !== 'pick'||this.story?.videoHand===this.offer) return;
    const u = this.offer[i];
    if (!u) return;
    if(this.story)this.story.claimReward(u);
    else this.rogue.pick(u);
    if(this.opening){
      this.log.push({t:this.time,ev:'first-pick',card:u.id});
      this.rogue.updateFoldPack();
    }
    if (this.pageReward) {
      if(this.rogue.unread[0]===this.pageReward)this.rogue.unread.shift();
      this.lastPage = this.pageReward.story;
      this.nextHeading();
      this.pageReward = null;
      savePage(this);
    }
    this.player.inv = Math.max(this.player.inv, 0.45);
    if(this.story&&this.story.nextReward()){
      this.syncHearts();
      return;
    }
    $('upgrade').classList.remove('on');
    document.body.classList.remove('picking');
    this.state = 'play';
    this.stateT = 0;
    this.syncHearts();
    this.sfx('chain');
    this.updateHud();
    if (this.pendingUp > 0) {
      this.pendingUp--;
      this.offerUpgrade();
    }
  }

  nextHeading() {
    const r=this.rogue;
    this.checkpoints=[{x:this.player.x,z:this.player.z}];
    r.stop.depart=true;
    if(r.zoneIndex===1)this.banner('第二折 · 松林扑火','雨打松针 · 去找'+r.goal.name,3.6);
    else this.banner('下一站 · '+r.zone.name,r.unread.length?'可自由探索 · 点行程领取家书':'循着来信去找'+r.goal.name,3.5);
    this.setHint('点左上「行程」可追踪驿客、房屋和奇遇');
    this.updatePointer();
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
  tryAttack() {
    if (this.state !== 'play') return false;
    this.markTargets();
    return this.autoAttack(0,true);
  }

  // 燃灯按下即护身、清弹。拾灯记的灯芯落地时再结算伤害。
  releaseLight() {
    if (this.story?.sheltered || this.state!=='play' || this.lightCd>0 || this.rogue.stage==='clear') return false;
    this.skipIntro();
    const p=this.player, stats=this.rogue.stats;
    this.markTargets();
    const type=stats.ward?'ice':stats.flare?'fire':stats.volley?'feather':'base';
    this.lightCd=stats.sealCd;
    this.story?.records?.move('ignite');
    if(stats.eclipse)this.rogue.eclipseUntil=this.time+4;
    $('hint').classList.remove('on');
    p.inv=Math.max(p.inv,stats.ward?1.12:.55);
    const radius=stats.lightRadius, r2=radius*radius;
    const ink=this.bullets.inks;
    for(let i=ink.length-1; i>=0; i--) {
      const b=ink[i];
      if ((b.x-p.x)**2+(b.z-p.z)**2 > r2) continue;
      this.bullets.freeInk.push(b);
      ink[i]=ink[ink.length-1];ink.pop();
    }
    if(this.story)this.story.stage.skills.light(this,type,stats);
    else this.burstLight(p,type,stats);
    this.updateHud();
    return true;
  }

  burstLight(p,type,stats) {
    const radius=stats.lightRadius;
    if(this.story)this.markTargets();
    this.fx.seal(p.x,p.z,type,radius,stats.dominant?.tint);
    if(this.story)beat(this,'light',p,p.dx,p.dz);
    else this.shake(.35);
    this.sfx('seal');
    if(!this.story)this.hitStop=.057;
    this.sealFlash=.39;
    for(const e of this.enemies) {
      if(e.dead || !e.targetable) continue;
      const x=e.x-p.x,z=e.z-p.z,d=Math.hypot(x,z);
      if (d>radius) continue;
      const hp=e.hp;
      const bonus=(stats.flare?2:0)+(stats.volley?1:0);
      const counter = e.kind==='boss' && e.state==='tired' ? Math.round(e.maxHp*.08) : 0;
      e.damage(stats.dmg*(5+bonus)+counter,x/(d||1),z/(d||1),this);
      if(e.hp>=hp)continue;
      impact(this,e,x/(d||1),z/(d||1),stats,1.6+.35*(10-stats.sealCd));
      if (counter) {
        this.sfx('crit');
        this.toast('破绽反击 · 燃灯重创墨主');
      }
      this.fx.hit(e,hp-e.hp,false);
      if (stats.ward) e.slowT=Math.max(e.slowT||0,1.65);
    }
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
    if(this.story?.talk||this.story?.cut||this.story?.entrance||this.story?.completing||this.story?.land.safe(p.x,p.z))return;
    if(src!=='debug' && this.rogue.stage==='explore' && safeZone(this.world.local,p))return;
    if (p.inv > 0 || this.state !== 'play' || this.god) return;
    // 玩家防御：按自身等级减伤；来敌等级高于自身过多则被碾压
    const lv = this.rogue ? this.rogue.level : 1;
    const real = srcLv ? applyDefense(n, srcLv, lv) : n;
    if (real <= 0) return;
    if (this.rogue.stats.ward && this.rogue.wardT <= 0 && src !== 'debug') {
      this.rogue.wardT = 10;
      this.wardFlash=.08;this.sparks.burst(p.x,p.z,0x61eaff,4);
      p.inv = 0.9;
      this.confetti.burst(p.x,0.6,p.z,14,['#8de9f5','#ffffff'],4);
      this.toast('霜灯护身');
      this.sfx('ward');
      this.fx.wave(p.x,p.z,1.8,0x85f2ff);
      return;
    }
    this.delayedHp=Math.max(p.hp,this.delayedHp||0);
    this.hpHold=.24;this.healthFlash=.14;
    // 山路保留命中续航保护。长影的重击能打灭阿绫的灯，也会暂时截断吸血。
    if(this.story?.duel){this.story.drainAt=this.story.t+1.6;this.story.blood=0;}
    p.hp = Math.max(this.gm?.combat||this.story?.page===0&&!this.story.leader?1:0, p.hp - real);
    p.inv = 1.0;
    this.story?.stage.motion.enter(p.hp?'hurt':'fall',p.hp?.28:1);
    this.lastDamageSource = src;
    this.fx.wave(p.x,p.z,1.15,0xff4935);
    this.sfx('hurt');
    this.hurtFlash=.38;
    if(this.story)beat(this,'hurt',p);
    else this.shake(0.35);
    this.confetti.burst(p.x, 0.6, p.z, 10, ['#c8552a', '#fbf6ea'], 4.5);
    this.updateHud();
    if (p.hp <= 0) {
      if(this.story)return this.story.fall();
      p.dead = true;
      this.combatZoom=0;this.camCine=null;
      this.folds.reset();updateCameraAndLights(this,0);
      this.state = 'dead';
      this.deathId=(this.deathId||0)+1;
      $('ad-supply').classList.toggle('on',canWatch(this,'supply'));
      $('ad-supply').textContent=this.rogue.zoneIndex?'看视频重燃 · 回血药×2 增伤药×1':'看视频原地重燃 · 保留当前战况';
      this.stateT = 0;
      this.stopMusic();
      this.sfx('lose');
      $('death-info').textContent = `倒在「${this.rogue.zone.name}」${this.rogue.stage === 'boss' ? DOT + '区域 Boss 战中' : ''}${DOT}击败${NB}${this.kills}${DOT}等级${NB}${this.rogue.level}${DOT}用时${NB}${fmtTime(this.time)}`;
      this.later(650, () => $('death').classList.add('on'));
    }
  }

  onEnemyKilled(e) {
    if(this.story)return this.story.kill(e);
    this.kills++;
    materialDrop(this,e);
    const exitKind=e.kind==='boss'||e.den?3:e.kind==='moth'?1:e.kind==='spitter'?2:e.rare??0;
    this.sparks.burst(e.x,e.z,e.kind==='boss'?signatures[this.rogue.zoneIndex][1]:[0xd7794c,0xf1caff,0x9980d2,0xffb629][exitKind],exitKind,e.kind==='boss'||!!e.den);
    this.score += e.def.score;
    const big = e.kind === 'boss';
    if (!big) {
      this.chain = this.chainT > 0 ? this.chain+1 : 1;
      this.chainT = 2.8;
      this.sfx('kill');
      if (this.chain % 5 === 0) {
        this.sfx('chain');
        this.fx.wave(e.x,e.z,1.85);
        this.lightCd = Math.max(0,this.lightCd-1.5);
      }
    }
    this.confetti.burst(e.x, 0.6 + e.y, e.z, big ? 160 : 22, big ? ['#2a2740', '#4a4470', '#c8552a', '#d9a441', '#fbf6ea'] : ['#2a2740', '#4a4470', '#fbf6ea'], big ? 10 : 5.5, big ? 1.4 : 1);
    this.shake(big ? 0.9 : 0.16);
    if (e.minion) return;
    // 召唤物不重复结算经验与物品。
    for (const ev of this.rogue.onKill(e)) {
      if (ev.type === 'gold') this.confetti.burst(e.x, 0.7, e.z, big ? 26 : 6, ['#d9a441', '#ffc45a'], big ? 7 : 3.5, 0.9);
      else if (ev.type === 'gear') this.rogue.equipItem(ev.item);
      else if (ev.type === 'potion') this.rogue.addPotion(ev.kind);
    }
    if (big) {
      this.fx.wave(e.x,e.z,5.6);
      this.hitStop = 0.12;
      this.sfx('bossdie');
      for (const m of this.enemies) if (m !== e) m.dead = true;
      this.bullets.clearInk();
      this.pools.clear();
      this.telegraph.visible = false;
      this.boss = null;
      this.rogue.bossDefeated();
      this.rogue.addXp(bossXp(this.rogue.level), false);
      this.updateHud();
      return;
    }
    if (!this.rogue.firstChoice && this.rogue.zoneIndex === 0 && !e.wild && ++this.rogue.killsHere === 3) {
      this.rogue.firstChoice = true;
      if (!Object.keys(this.rogue.taken).length) this.offerUpgrade();
    }
    const xp=Math.max(1,Math.round(killXp(e.lv || 1,this.rogue.level)*(e.rewardScale??1)));
    if(e.site)(e.site.kills??=[]).push({x:e.x,z:e.z});
    if(e.wild && !this.player.moving) {
      // 站着击败最后一个追来的敌人，也要离开原地后才结算经验。
      this.rogue.wildXP+=xp;
      this.rogue.wildX=this.player.x;this.rogue.wildZ=this.player.z;
      this.toast('墨迹已散 · 走出几步收取经验');
    }else this.rogue.addXp(xp);
    if (this.rogue.stats.lifesteal && this.kills % (10 - 2 * this.rogue.stats.lifesteal) === 0 && this.player.hp < this.rogue.stats.maxHp) {
      this.player.hp = Math.min(this.rogue.stats.maxHp, this.player.hp + 1);
      this.fx.wave(this.player.x,this.player.z,1.22,0x7bffd2);
      this.updateHud();
    }
    if (Math.random() < 0.065 + (this.rogue.stats.luck || 0) * 0.08 && this.player.hp < this.rogue.stats.maxHp) {
      this.pickups.spawn(e.x, e.z);
    }
    this.log.push({ t: this.time, ev: 'kill', kind: e.kind });
    this.updateHud();
  }

  onBossPhase(phase) {
    this.banner(phase === 3 ? '最后一笔' : this.boss.name + ' · 变招', this.boss.sub==='slimeking'?'躲开红圈 · 它停下时靠近燃灯':this.rogue.zone.bossSub, 1.55);
    this.pools.clear();
    this.sfx('roar');
    this.shake(0.45);
    this.confetti.burst(this.boss.x, 1.4, this.boss.z, 40, ['#2a2740', '#4a4470', '#c8552a'], 8, 1.2);
    this.bullets.clearInk();
    this.log.push({ t: this.time, ev: 'phase', phase });
  }

  setTelegraph(boss, mode) {
    this.teleMode = mode;
    this.telegraph.update(boss, this.player, this.rogue);
  }

  victory(seconds=this.time) {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.replayThrough = 0;
    if(!this.previewForest)clearPage();
    const answers=this.rogue.tales.filter(Boolean);
    const ties=answers.filter(a=>a==='a').length;
    const epilogue=!answers.length?'':ties*2>=answers.length?' 窗外挂满了驿客寄来的红线，一直牵到门前。':' 门前停着一群纸鸟，每一只都带回一位驿客的梦。';
    $('ending').textContent = this.rogue.zone.story + epilogue;
    this.stateT = 0;
    this.stopMusic();
    this.sfx('win');
    $('death').classList.remove('on');
    $('win-info').textContent = `十折通关${DOT}击败${NB}${this.kills}${DOT}等级${NB}${this.rogue.level}${DOT}用时${NB}${fmtTime(seconds)}`;
    $('win').classList.add('on');
    this.log.push({ t: this.time, ev: 'win' });
  }

  nextLoop() {
    if (this.state !== 'win') return;
    this.previewForest=false;
    this.clearLater();
    this.loop++;
    resetActions(this);
    this.player.inv=this.player.attackT=this.autofireT=this.player.chill=0;
    this.shots.clear();
    this.pendingUp = 0;
    this.wave = 0;
    this.state = 'play';
    this.stateT = 0;
    this.rogue.reset();
    this.checkpoints = [{ x: this.player.x, z: this.player.z }];
    this.kills = this.score = this.time = 0; // 新周目也随机出生点
    this.player.hp = this.rogue.stats.maxHp;
    this.syncHearts();
    $('win').classList.remove('on');
    $('death').classList.remove('on');
    this.banner(`第 ${this.loop} 周目`, '区域更强，再来一次', 2.6);
    this.startMusic();
    this.updateHud();
  }

  shake(amp) {
    if(this.story)return kick(this,amp);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeT = 0.28;
  }

  // ------------------------------------------------------------------ 小地图
  drawMap() { return drawMap(this); }

  // ------------------------------------------------------------------ 帧
  resize() {
    if(this.state==='pick')paintHand($('upgrade-list'));
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.invalidated = true;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // 竖屏横向视野更窄，稍微开一点 fov，别把左右两侧的怪裁掉
    const portrait = w / h < 0.8;
    this.camera.fov = portrait ? 52 : 40;
    this.camera.updateProjectionMatrix();
    // 竖屏镜头更远，提前准备远景植被。
    if (this.world) {
      this.world.revealR = portrait ? 8.0 : 6.5;
      this.world.presentR = portrait ? 11.5 : 10.0;
    }
  }

  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    if (this.hidden) { this.last = now; return; }
    let dt = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (this.state !== 'play') {

      if(this.state==='title'){
        this.book.tick(dt,this.stillState!=='title'||this.invalidated||window.__PT_DIRTY__?.());
        this.stillState='title';this.invalidated=false;
        return;
      }
      if(this.state==='pick')tickCards($('upgrade-list'),dt);
      // 静态弹层仅重画变化的 HUD，网页端只补齐首帧。
      if (this.stillState !== this.state || this.invalidated || window.__PT_DIRTY__?.()) {
        this.stillState = this.state;
        this.invalidated = false;
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }
    this.stillState = '';
    this.frames++;
    this.fpsT += dt;
    // 动态分辨率控制（0.8s 一拍，滞回防抖）
    this._ema = (this._ema || 16) * 0.9 + dt * 1000 * 0.1;
    this._rsT = (this._rsT || 0) + dt;
    if (this._rsT > 0.8) {
      this._rsT = 0;
      // 手机、桌面和软件渲染分别设分辨率下限，HUD 保持独立清晰度。
      const floor = window.__PT_SOFTWARE__ ? 0.65 : (window.__PT_MOBILE__ || window.__PT_TOUCH_WEB__) ? 0.74 : 0.85;
      if (this._ema > 18.5 && this.resScale > floor) {
        this.resScale = Math.max(floor, this.resScale - 0.07);
        this.applyRes();
      } else if (this._ema < 17.1 && this.resScale < 1) {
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
      if (fe && params.has('test') && !window.__PT_MOBILE__) {
        const label = `FPS ${Math.round(this.fps)} · ${Math.round(1000 / this.fps)}ms`;
        if (fe.textContent !== label) fe.textContent = label;
      }
    }
    this.step(dt*(this.gm?.speed??1));
  }

  /** 自适应画质：帧率持续低于目标时逐级降低阴影与像素比（目标 60fps） */
  adaptQuality() {
    if (this.state !== 'play' || this.fps > 52 || this.time < 2) { this.slow = 0; return; }
    this.slow = (this.slow || 0) + 1;
    if (this.slow < 2) return;
    this.slow = 0;
    if (this.quality === 2) {
      this.quality = 1;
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
    if (this.state !== 'play') return;
    if(this.pageTurn?.update(dt)){
      this.pageTurn.dispose();this.pageTurn=null;
    }
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      dt *= 0.15;
    }
    if(this.story?.cinematic(dt))return;
    this.time += dt;
    this.lightCd = Math.max(0,this.lightCd-dt);
    this.chainT = Math.max(0,this.chainT-dt);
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

    p.prevX = p.x;
    p.prevZ = p.z;
    this.leadScale = .41 / Math.max(dt,.005);
    // ---- 玩家移动：摇杆为主，WASD 仅作桌面兜底 ----
    p.chill = Math.max(0, (p.chill || 0) - dt);
    const K = this.keys;
    let mx = this.stick.vec.x;
    let mz = this.stick.vec.z;
    if (!mx && !mz) {
      const kx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
      const kz = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
      if (kx || kz) { mx = kx; mz = kz; }
    }
    if(this.pageTurn||this.ferry)mx=mz=0;
    let len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; len = 1; }
    if(this.intro && (this.stick.active || len>.06 || Math.hypot(p.x-this.intro.x,p.z-this.intro.z)>1 || this.rogue.stage!=='explore'))this.skipIntro();
    const roll = this.roll;
    if(this.story&&!roll){
      const v=steer(this.story,mx,mz,len,dt);
      mx=v.x;mz=v.z;len=Math.hypot(mx,mz);
    }
    let speed = 0;
    if (roll){
      const from=roll.t/ROLL_TIME;
      roll.t=Math.min(ROLL_TIME,roll.t+dt);
      const to=roll.t/ROLL_TIME;
      const dist=3.15*((1-from)**1.6-(1-to)**1.6);
      const steps=Math.ceil(dist/.32)||1;
      p.rot=Math.atan2(roll.x,roll.z);
      for(let i=0;i<steps;i++){
        p.x+=roll.x*dist/steps;p.z+=roll.z*dist/steps;
        if(!this.story)this.world.resolve(p,PLAYER.radius,this._n);
        this.clampArena(p);
      }
      if(to===1)this.roll=null;
      speed=dist/Math.max(dt,.0001);
    } else if (this.state === 'play') {
      this.input.run = K.has('shift') || len > 0.86;
      if (len > 0.06) {
        const mods = this.rogue.stats;
        const swift = this.rogue.buffs.swift > 0 ? 1.35 : 1;
        speed = PLAYER.walk * this.rogue.terrainSpeed * (p.chill > 0 ? 0.58 : 1) * mods.move * swift * (this.story?1:Math.min(1, len)) * (K.has('shift') ? 1.5 : 1);
        if(this.rogue.firstTrail && this.rogue.stage==='explore'){
          speed*=this.rogue.guide?.5:.76;
        }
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
        if (!this.story && this.world.resolve(p, PLAYER.radius, this._n) && wx * this._n.nx + wz * this._n.nz < -0.7) {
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
    if(this.folds.constrain(p))speed=Math.abs(p.x-p.prevX)/Math.max(dt,.0001);
    p.moving = speed > 0.2;
    if (this.state === 'play') this.clampArena(p);
    const step=Math.floor(p.bob/Math.PI);
    p.bob+=speed*dt*3.7;
    if(step!==Math.floor(p.bob/Math.PI) && p.moving && !this.rogue.stop?.inside && this.quality)
      this.fx.add(14,p.x+Math.cos(p.rot)*(step%2?.18:-.18),.12,p.z,.29,.04,0xffebbc,.23,p.rot,true,.64);
    if (p.inv > 0) p.inv -= dt;
    if (p.attackT > 0) p.attackT -= dt;

    // ---- 玩家外观 ----
    const g = this.playerGroup;
    const hop = p.moving ? Math.abs(Math.sin(p.bob)) * 0.14 : 0;
    g.position.set(p.x, hop, p.z);
    g.rotation.x=0;
    g.rotation.y = p.rot;
    g.rotation.z = p.moving ? Math.sin(p.bob) * 0.06 : 0;
    if(roll){
      // 绕纸人腰部翻转，脚底与头顶均不穿过地面。
      const t=roll.t/ROLL_TIME,ang=t*TAU;
      g.rotation.set(ang,p.rot,0,'YXZ');
      g.position.y=.63*(1-Math.cos(ang))+.29*Math.sin(Math.PI*t);
      g.position.x-=roll.x*.63*Math.sin(ang);
      g.position.z-=roll.z*.63*Math.sin(ang);
    }
    const u = g.userData;
    this.heroDepthBias.value = this.story?.page || (this.boss && !this.boss.dead) ? 4.5 : 0;
    // 护身期间保留红披风和脚下定位点，受击用暖色脉冲表示。
    u.body.material.emissiveIntensity = p.inv > 0 ? 0.26 + 0.21 * Math.sin(p.inv * 22) : 0;
    const sw = 1-p.attackT/.32;
    const cut = Math.sin(Math.min(1,sw*1.45)*Math.PI),back=Math.max(0,(sw-.69)/.31);
    if(p.attackT>0)g.rotation.y=p.aim;
    u.blade.rotation.set(-.08+cut*.18,-1.14+2.08*(1-back)*Math.min(1,sw*1.48),.44-.77*cut,'YXZ');
    u.blade.position.set(-.37+cut*.28,.48+.23*cut,.12+cut*.34);
    u.blade.scale.setScalar(this.meadow?.active||this.story ? .42+.69*cut : 1);
    u.body.scale.set(1, p.moving ? 1 + Math.sin(p.bob * 2) * 0.03 : 1, 1);

    // ---- 世界 ----

    if(this.story){
      if(this.story.page)this.story.checkBoundary(dt);
      const stage=this.story.stage;
      if(stage.cast&&(stage.cast.age+=dt)>=stage.cast.duration)stage.cast=null;
      this.story.camera(dt);
    }
    else updateCameraAndLights(this,dt);
    this.markTargets();
    if(!this.story){
      if(this.world.page.userData.lightTime)this.world.page.userData.lightTime.value=this.time;
      const before=this.world.local;
      this.world.locate(p.z);
      const after=this.world.local;
      if(before!==after && before?.bridge && after?.bridge && p.moving)
        this.turnChapter(after.index);
      this.meadow?.sync(this.world);
      this.world.update(dt, p.x, p.z, this.camera, this.boss);
      this.meadow?.update(this,dt);
      this.vista.update(this,dt);
      this.world.setGlows(this.lanterns, this.time);
    }
    // ---- 导演 / 敌人 ----
    // ---- 纸钉 / 毒圈 / 区域推进 ----
    this.bars.begin();
    tickActions(this,dt);
    this.shots.update(dt, this);
    if(this.state==='play'&&!this.story?.forming&&!this.story?.sheltered&&!this.gm?.peaceful)tickBuild(this,dt);
    if (this.state === 'play') this.pools.update(dt, this);
    if (this.state === 'play') this.mode = this.rogue.stage === 'boss' ? 'boss' : this.rogue.stage === 'gate' ? 'gate' : this.rogue.stage === 'waves' ? 'wave' : 'explore';
    if (this.state === 'play') {
      if(!roll&&!this.story?.forming&&!this.gm?.peaceful)this.autoAttack(dt);
      if(this.story){
        this.story.tick(dt);
        if(this.state!=='play')return;
        if(this.story.talk||this.story.entrance||this.story.cut||this.story.ending){this.story.cinematic(0);return;}
      }
      else {
        this.rogue.update(dt);
        this.updateStele(dt);
        this.updateWorldProps(dt);
        this.updateWall(dt);
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        this.removeEnemy(e);
        this.enemies.splice(i, 1);
        continue;
      }
      if (this.state !== 'play') break;
      if(e.pressed && (e.pressed-=dt)<=0){
        this.fx.stain(e.x,e.z);
        e.kill(this);
        continue;
      }
      if(e.wild&&this.rogue.stage==='explore' && safeZone(this.world.local,e)){e.dead=true;continue;}
      if(this.story)this.story.move(e,dt);
      else e.update(dt, this);
      if(e.pressed){
        const k=Math.min(1,e.pressed/.24);
        e.group.scale.set(1.5-.5*k,Math.max(.035,k*k),1.3-.3*k);
        e.group.position.y=.06;
      }
      // 碰撞：敌人之间
      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        if (o.dead||e.plan||o.plan) continue;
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
          if(this.story?.page)this.story.land.keepOutside(o);
          e.x -= (dx / d) * push * (1 - wa) * 2;
          e.z -= (dz / d) * push * (1 - wa) * 2;
        }
      }
      if(this.story?.page)this.story.land.keepOutside(e);
      if (this.state === 'play'&&!e.resting) {
        const dx = p.x - e.x;
        const dz = p.z - e.z;
        const d = Math.hypot(dx, dz);
        if (e.kind === 'boss') {
          if (e.state === 'chase' && d < e.r + PLAYER.radius) this.hurtPlayer(1, 'boss-touch');
        } else if (!e.undying && !e.stun && !e.beast && (!this.story||!e.skin) && d < e.r + PLAYER.radius - 0.05) {
          // 第一册小怪在自己的攻击状态中结算，贴身、跳过头顶或收招都不追加碰撞伤害。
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
        if (e.dead || !e.targetable) continue;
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
      const blocked=this.story?.blocksInk(b);
      if (blocked || (this.state === 'play' && dx * dx + dz * dz < (PLAYER.radius + 0.22) ** 2)) {
        if(!blocked)this.hurtPlayer(b.dmg, 'ink');
        this.bullets.freeInk.push(b);
        this.bullets.inks[i] = this.bullets.inks[this.bullets.inks.length-1];
        this.bullets.inks.pop();
      }
    }

    // ---- 玩家不被墨怪压在身下：沿半径顶出去 ----
    if (this.state === 'play') {
      for (const e of this.enemies) {
        if (this.story?.sheltered || e.resting || e.dead || e.pressed || e.plan&&e.state==='dash' || (e.kind === 'boss' && e.state === 'aim' && e.move === 'leap')) continue;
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
      this.folds.constrain(p);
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
    }, this.rogue.stats.pickup);
    this.confetti.update(dt);
    this.bars.end();
    if(this.story)this.story.stage.ink.sync(this.enemies,this.time,dt);
    else this.mobs.sync(this.enemies,this.time);
    // 接触阴影贴片：玩家 + 存活怪，1 个 drawcall
    this.blobs.begin();
    if(!this.story)this.wildlife.update(dt,this);
    if(!this.story)this.blobs.push(this.player.x, this.player.z, 0.55);
    if(!this.story)for (const e of this.enemies) if (!e.dead) this.blobs.push(e.x, e.z, e.r * (e.kind === 'boss' ? 1.15 : 1));
    if(!this.story)for (const pr of this.world.shade) this.blobs.push(pr.x+.13,pr.z-.07,(pr.kind==='bush'||pr.kind==='rock'?.53:1.02)*pr.s);
    this.blobs.end();
    this.slashes.update(dt);

    this.telegraph.update(this.boss,p,this.rogue);
    if(!this.story)this.weather.update(this,dt);
    this.sparks.update(this,dt);
    this.story?.stage.signals?.update(this);
    this.story?.stage.afterglow.update(this,dt);
    this.fx.update(dt,this);



    // ---- 提示条 / 横幅 ----
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) {
        $('banner').classList.remove('on');
      }
    }
    if (this.state === 'win' && this.stateT > 0.4 && this.keys.has('enter')) this.nextLoop();

    if (this.mapOn || this.input.slow) {
      this.mapT = (this.mapT || 0) - dt;
      if (this.mapT <= 0) {
        this.mapT = 0.2;
        this.drawMap();
      }
    }
    if(this.delayedHp>p.hp||this.wardFlash>0||this.healthFlash>0){
      this.hpHold=(this.hpHold||0)-dt;
      if(this.hpHold<=0)this.delayedHp=Math.max(p.hp,(this.delayedHp||0)-dt*5);
      this.wardFlash=Math.max(0,(this.wardFlash||0)-dt);
      this.healthFlash=Math.max(0,(this.healthFlash||0)-dt);
      this.hudT=Math.min(this.hudT||0,.05);
    }
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) {
      this.hudT = 0.12;
      this.updateHud();
    }
    if (this.log.length > 360) this.log.splice(0,120);
    if(!this.story){
      this.folds.present();
      this.scanHouse();
      this.updatePointer();
      locationLabel(this);
      this.portal.update(this);
    }

    if(this.pageTurn)this.pageTurn.draw(this.renderer);
    else this.renderer.render(this.scene, this.camera);
  }

  /** 房子可搜刮（实现见 input.js） */
  scanHouse() { return scanHouse(this); }
  lootHouse() { return lootHouse(this); }

  /** 集齐残页的奖励 */
  onClueComplete() {
    this.toast('三条线索已集齐 · 八金');
    this.sfx('win');
    this.rogue.addGold(8);
    this.banner('信件集齐', '捎信奖励 · 八金', 2.4);
  }

  /** 打开信笺 UI（纸信表现） */
  showLetter(text,caption) {
    const el = $('letter');
    if (!el) return;
    const body = $('letter-body');
    if (body) body.textContent = text;
    const meta = $('letter-meta');
    if (meta) meta.textContent = caption || `线索 ${this.rogue.clues}/3 · ${this.rogue.zone.bossName} Lv.${this.rogue.zone.lv}`;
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

function boot(setup) {
  try {
    if (!window.__PT_MOBILE__) {
      detectLowEnd();
      if (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) {
        window.__PT_TOUCH_WEB__ = true;
        window.__PT_NO_MSAA__ = true;
        window.__PT_DPR_CAP__ = Math.min(window.__PT_DPR_CAP__ || 2, 1.6);
      }
    }
    const game = new Game();
    setup?.(game);
    if ((!window.__PAPERDESIGN__||location.hostname==='127.0.0.1')&&(params.has('test') || window.__PT_SELFTEST__)) installDebug(game);
    // shader 预热：标题页预编译战斗材质（敌人几何+闪白），消除首战编译尖峰（three r152+ compileAsync）
    try {
      const warm = new THREE.Group();
      for(const im of game.mobs.batches){
        const copy=new THREE.InstancedMesh(im.geometry,im.material,1);
        copy.setColorAt(0,new THREE.Color());copy.count=0;
        warm.add(copy);
      }
      warm.add(new THREE.Mesh(game.mobs.meshes.slime.geometry,flashMat));
      game.scene.add(warm);
      const drop=()=>{game.scene.remove(warm);for(const m of warm.children)if(m.isInstancedMesh)m.dispose();};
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

export function startGame(setup) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(setup));
  else boot(setup);
}
