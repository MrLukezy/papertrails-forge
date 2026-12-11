// 单位铭牌：每个敌人/Boss/玩家头顶的 Lv/名称/血条 billboard。
// 用 canvas 纹理 Sprite，仅在 hp/lv/name 变化时重绘纹理，位置每帧更新，控制开销。
import * as THREE from 'three';

const W = 160, H = 44;

// 手绘圆角矩形：微信 roundRect 的半径参数要求数组（传数字会 TypeError），web/真机统一用 arcTo
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlate(ctx, e, isPlayer) {
  ctx.clearRect(0, 0, W, H);
  const name = isPlayer ? '纸灵' : (e.name || e.kind || '墨怪');
  const lv = e.lv || 1;
  // 背景纸片
  ctx.fillStyle = 'rgba(241,228,198,0.92)';
  rrect(ctx, 2, 2, W - 4, H - 4, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,40,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 名称 + Lv
  ctx.fillStyle = '#2a1a12';
  ctx.font = 'bold 15px Georgia, "Songti SC", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${name}`, 8, 6);
  ctx.fillStyle = '#c8552a';
  ctx.textAlign = 'right';
  ctx.fillText(`Lv.${lv}`, W - 8, 6);
  // 血条
  const ratio = e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1;
  ctx.fillStyle = '#d9c7a6';
  ctx.fillRect(8, 26, W - 16, 8);
  ctx.fillStyle = isPlayer ? '#7fae56' : '#c8552a';
  ctx.fillRect(8, 26, (W - 16) * ratio, 8);
}

export class Nameplates {
  constructor(scene) {
    this.scene = scene;
    this.map = new Map();
  }
  _make(e, isPlayer) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.6, 0.72, 1);
    sp.renderOrder = 50;
    this.scene.add(sp);
    const rec = { sp, cv, ctx, tex, key: '', isPlayer };
    this.map.set(e.id ?? 'player', rec);
    return rec;
  }
  sync(entities, player) {
    const seen = new Set();
    const put = (e, isPlayer, yOff) => {
      const id = e.id ?? 'player';
      seen.add(id);
      let rec = this.map.get(id);
      if (!rec) rec = this._make(e, isPlayer);
      const key = `${e.lv}|${Math.ceil(e.hp)}|${e.name || e.kind}`;
      if (rec.key !== key) {
        rec.key = key;
        drawPlate(rec.ctx, e, isPlayer);
        rec.tex.needsUpdate = true;
      }
      rec.sp.position.set(e.x, (e.y || 0) + yOff, e.z);
      rec.sp.visible = true;
    };
    for (const e of entities) if (!e.dead) put(e, false, (e.r || 1) + 1.2);
    if (player) put(player, true, 1.9);
    for (const [id, rec] of this.map) {
      if (!seen.has(id)) {
        this.scene.remove(rec.sp);
        rec.tex.dispose();
        rec.sp.material.dispose();
        this.map.delete(id);
      }
    }
  }
  clear() {
    for (const [, rec] of this.map) {
      this.scene.remove(rec.sp);
      rec.tex.dispose();
      rec.sp.material.dispose();
    }
    this.map.clear();
  }
}