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

  // 圈地 / 撤墙镜头：平滑拉远抬高，框住围墙看它升起 / 落下，再回到玩家
  if (g.camCine) {
    g.camCine.t += dt;
    const k = Math.min(1, g.camCine.t / g.camCine.dur);
    const w = Math.sin(Math.PI * k); // 0→1→0 的平滑凸起
    const C = g.camCine;
    tx = lerp(tx, C.cx, w);
    tz = lerp(tz, C.cz - 9, w); // 镜头移向围墙那一侧
    dist = lerp(dist, 20 * aspectFix, w);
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
  g.sun.intensity = lerp(2.6, 0.55, night);
  g.sun.color.copy(g.sunDay).lerp(g.sunNight, night);
  g.hemi.intensity = lerp(1.9, 0.72, night);
  g.hemi.color.copy(g.hemiDay).lerp(g.hemiNight, night);
  g.hemi.groundColor.copy(g.groundDay).lerp(g.groundNight, night);
  g.lamp.position.set(p.x, 1.5, p.z);
  g.lamp.intensity = lerp(2.5, 11, night);
  g.scene.background.copy(g.bgDay).lerp(g.bgNight, night);
  g.scene.fog.color.copy(g.scene.background);
  g.world.page.material.color.set(night > 0.5 ? '#141a2c' : '#2b1c12');
}