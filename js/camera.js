// 相机运镜 + 昼夜灯光：每帧更新，从 game.js 拆出。
import * as THREE from 'three';
import { clamp, lerp, damp } from './util.js';

const SUN_DIR = new THREE.Vector3(-0.55, 1, 0.35).normalize();

export function updateCameraAndLights(g, dt) {
  const p = g.player;
  // ---- 相机 ----
  const night = g.world.night;
  // 竖屏时横向视野会变窄，按比例拉远，保证左右两侧的怪都在画面里
  const asp = g.camera.aspect || 1;
  const aspectFix = asp >= 1 ? 1 : clamp(0.92 / asp, 1, 1.35);
  const viewH = [15, 12.5, 9.5][g.view] * aspectFix;
  g.zoom = damp(g.zoom, g.zoomTarget, 8, dt);
  let dist = viewH * g.zoom;
  let pitch = [0.86, 0.72, 0.5][g.view];
  const yaw = Math.sin(g.time * 0.05) * 0.04;
  g.viewYaw = 0;
  const fwdZ = g.view === 0 ? 1.2 : g.view === 1 ? 1.6 : 2.2;
  let tx = p.x;
  let tz = p.z + fwdZ;

  const q=g.rogue?.puzzle;
  const f=g.field;
  if(f?.active){
    const w=clamp((8-Math.hypot(f.x-p.x,f.z-p.z))/3,0,1);
    tx=lerp(tx,f.x,w);tz=lerp(tz,f.z+.62,w);
    pitch=lerp(pitch,1.02,w);dist=lerp(dist,Math.min(34,Math.max(16,(f.cols*1.34+1.65)/(.69*asp))),w);
  }else if(q && !q.open) {
    const near=clamp((15-Math.hypot(q.x-p.x,q.z-p.z))/8,0,1);
    dist*=1+.22*near;
    tz-=1.7*near;
    tx+=clamp(q.x-p.x,-2,2)*near*.35;
  }
  // 竖屏优先把玩家和墨主一起留在可读区域，横移时限制跟随幅度。
  if (g.boss && !g.boss.dead) {
    const dx = g.boss.x - p.x, dz = g.boss.z - p.z;
    tx += clamp(dx * 0.39, -3.2, 3.2);
    tz += clamp(dz * 0.32, -2.5, 2.5);
    dist *= 1 + clamp(Math.abs(dx) - 3, 0, 6) * 0.032;
  }
  // 圈地 / 撤墙镜头：平滑拉远抬高，框住围墙看它升起 / 落下，再回到玩家
  if (g.camCine) {
    g.camCine.t += dt;
    const k = Math.min(1, g.camCine.t / g.camCine.dur);
    const w = Math.sin(Math.PI * k); // 0→1→0 的平滑凸起
    const C = g.camCine;
    tx += clamp(C.cx - tx, -2, 2) * w;
    tz += clamp(C.cz - tz - 2, -2.4, 2.4) * w; // 镜头移向围墙那一侧
    dist = lerp(dist, 17 * aspectFix, w);
    pitch = lerp(pitch, 0.8, w);
    if (k >= 1) g.camCine = null;
  }

  g.camLook.x = damp(g.camLook.x, tx, 7, dt);
  g.camLook.z = damp(g.camLook.z, tz, 7, dt);
  g.camLook.y = 0.6;
  const cy = Math.sin(pitch) * dist;
  const ch = Math.cos(pitch) * dist;
  let cxp = g.camLook.x + Math.sin(yaw) * ch;
  let czp = g.camLook.z + Math.cos(yaw) * ch;
  if (g.shakeT > 0) {
    g.shakeT -= dt;
    const a = g.shakeAmp * (g.shakeT / 0.28);
    cxp += (Math.random() - 0.5) * a;
    czp += (Math.random() - 0.5) * a;
    if (g.shakeT <= 0) g.shakeAmp = 0;
  }
  g.camera.position.set(cxp, cy, czp);
  g.camera.lookAt(g.camLook);
  g.camera.updateMatrixWorld();

  // ---- 灯光 / 昼夜 ----
  g.sun.position.set(p.x + SUN_DIR.x * 26, SUN_DIR.y * 26, p.z + SUN_DIR.z * 26);
  g.sun.target.position.set(p.x, 0, p.z);
  g.sun.intensity = lerp(2.32, 0.96, night);
  g.sun.color.copy(g.sunDay).lerp(g.sunNight, night);
  g.hemi.intensity = lerp(1.72, 1.12, night);
  g.hemi.color.copy(g.hemiDay).lerp(g.hemiNight, night);
  g.hemi.groundColor.copy(g.groundDay).lerp(g.groundNight, night);
  g.lamp.position.set(p.x, 1.5, p.z);
  if(g.lampLook!==g.look){
    g.lampLook=g.look;
    g.lamp.color.set(g.look===1?'#83ffec':g.look===2?'#ff98c5':'#ffbf64');
  }
  const glow=g.rogue?.stats.glow || 0;
  g.lamp.intensity=glow ? lerp(.6,3.2,night)*glow : 0;
  g.scene.background.set('#ffebbc').lerp(g.bgNight, night);
  g.scene.fog.color.copy(g.scene.background);
  g.scene.fog.near = dist + 3.6;
  g.scene.fog.far = dist + 17;
}