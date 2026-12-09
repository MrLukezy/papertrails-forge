// 摇杆：触摸 / 鼠标都能用。手指按下的地方就是摇杆中心（左侧区域随处可按），
// 拖动产生位移向量；桌面端同时保留 WASD 作为备用。

export class Joystick {
  constructor(baseEl, knobEl) {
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
      if (this.id !== null) return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      this.id = t.pointerId !== undefined ? t.pointerId : 'mouse';
      this.active = true;
      // 底座跟着按下的位置走：拇指自然落点更舒服
      const r = base.getBoundingClientRect();
      this.cx = t.clientX;
      this.cy = t.clientY;
      this.ox = r.left + r.width / 2;
      this.oy = r.top + r.height / 2;
      base.classList.add('on');
      if (zone.classList) zone.classList.add('used');
      this._move(t.clientX, t.clientY);
      e.preventDefault();
    };
    const move = (e) => {
      if (!this.active) return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if (t.pointerId !== undefined && this.id !== 'mouse' && t.pointerId !== this.id) return;
      this._move(t.clientX, t.clientY);
      e.preventDefault();
    };
    const end = (e) => {
      if (!this.active) return;
      this.active = false;
      this.id = null;
      this.vec.x = 0;
      this.vec.z = 0;
      this.knob.style.transform = 'translate(-50%, -50%)';
      base.classList.remove('on');
    };

    const zone = document.getElementById('stickZone') || document.body;
    zone.addEventListener('pointerdown', start, { passive: false });
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // 触屏兼容：部分浏览器只发 touch 事件
    zone.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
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
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    this.base.style.left = `${cx}px`;
    this.base.style.top = `${cy}px`;
  }
}