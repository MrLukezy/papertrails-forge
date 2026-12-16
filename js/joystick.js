// 摇杆：触摸 / 鼠标都能用。手指按下的地方就是摇杆中心（左侧区域随处可按），
// 拖动产生位移向量；桌面端同时保留 WASD 作为备用。

export class Joystick {
  constructor(baseEl, knobEl, tapCorner) {
    this.tapCorner=tapCorner;
    this.base = baseEl;
    this.knob = knobEl;
    this.vec = { x: 0, z: 0 };
    this.active = false;
    this.id = null;
    this.ox = 0;
    this.oy = 0;
    this.max = 46;      // 摇杆最大半径（px）
    this.dead = 0.14;   // 死区比例
    this._bind();
  }

  _bind() {
    const base = this.base;
    const start = (e) => {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if(this.tapCorner?.(t.clientX,t.clientY)){e.preventDefault();return;}
      if (this.id !== null) return;
      this.id = t.pointerId ?? t.identifier ?? 'mouse';
      this.active = true;
      // 底座跟着按下的位置走：拇指自然落点更舒服
      this.cx = t.clientX;
      this.cy = t.clientY;
      base.classList.add('on');
      if (zone.classList) zone.classList.add('used');
      this._move(t.clientX, t.clientY);
      e.preventDefault();
    };
    const move = (e) => {
      if (!this.active) return;
      const t = e.changedTouches ? Array.from(e.changedTouches).find(t => (t.pointerId ?? t.identifier) === this.id) : e;
      if (!t || (t.pointerId ?? t.identifier ?? 'mouse') !== this.id) return;
      this._move(t.clientX, t.clientY);
      e.preventDefault();
    };
    const end = (e) => {
      if (!this.active) return;
      if (e.changedTouches) {
        if (!Array.from(e.changedTouches).some(t => (t.pointerId ?? t.identifier) === this.id)) return;
      } else if (e.pointerId !== this.id) return;
      this.release();
    };

    const zone = document.getElementById('stickZone') || document.body;
    zone.addEventListener('pointerdown', start, { passive: false });
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // 触屏兼容：部分浏览器只发 touch 事件
    if (window.PointerEvent) return;
    zone.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
  }

  release() {
    this.active = false;
    this.id = null;
    this.vec.x = this.vec.z = 0;
    this.knob.dx=this.knob.dy=0;
    this.knob.style.transform='translate(-50%, -50%)';
    this.base.classList.remove('on');
  }

  _move(cx, cy) {
    let dx = cx - this.cx;
    let dy = cy - this.cy;
    const len = Math.hypot(dx, dy);
    if (len > this.max) {
      dx = (dx / len) * this.max;
      dy = (dy / len) * this.max;
    }
    const nx = dx / this.max;
    const ny = dy / this.max;
    const mag = Math.hypot(nx, ny);
    if (mag < this.dead) {
      this.vec.x = 0;
      this.vec.z = 0;
    } else {
      // 去掉死区后重新归一化，轻推也能慢走
      const k = (mag - this.dead) / (1 - this.dead) / mag;
      this.vec.x = nx * k;
      this.vec.z = ny * k;
    }
    this.knob.dx=dx;this.knob.dy=dy;
    this.knob.style.transform = `translate(-50%,-50%) translate(${dx}px,${dy}px)`;
    this.base.style.left = `${this.cx}px`;
    this.base.style.top = `${this.cy}px`;
  }
}
