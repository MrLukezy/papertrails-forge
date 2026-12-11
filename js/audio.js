// 音频系统：程序化音效 + 简易背景音乐。
// 注意：微信 WebAudio 的 connect() 不返回目标节点（非标准），禁止链式调用。
export class AudioSys {
  constructor(game) {
    this.g = game;
    this.actx = null;
    this.master = null;
    this.musicNodes = null;
    this.musicI = 0;
  }

  ensure() {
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
    o.connect(g);
    g.connect(this.master);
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
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  sfx(name) {
    if (!this.actx) return;
    switch (name) {
      case 'swing': this.noise(0.12, 0.16, 2400); break;
      case 'hit': this.tone(210, 0.09, 'square', 0.12, -90); this.noise(0.06, 0.12, 900); break;
      case 'kill': this.tone(420, 0.08, 'triangle', 0.16, 260); this.tone(640, 0.1, 'triangle', 0.12, 200, 0.05); break;
      case 'hurt': this.tone(150, 0.22, 'sawtooth', 0.16, -70); break;
      case 'pop': this.tone(520, 0.07, 'sine', 0.09, 240); break;
      case 'heal': this.tone(523, 0.1, 'sine', 0.14); this.tone(659, 0.1, 'sine', 0.14, 0, 0.09); this.tone(784, 0.16, 'sine', 0.14, 0, 0.18); break;
      case 'spit': this.tone(330, 0.1, 'sine', 0.07, -160); break;
      case 'wave': this.tone(392, 0.16, 'triangle', 0.14); this.tone(523, 0.16, 'triangle', 0.14, 0, 0.14); this.tone(659, 0.3, 'triangle', 0.14, 0, 0.28); break;
      case 'roar': this.tone(90, 0.6, 'sawtooth', 0.2, -30); this.noise(0.5, 0.14, 300); break;
      case 'charge': this.tone(140, 0.3, 'sawtooth', 0.14, 200); break;
      case 'ring': this.tone(260, 0.25, 'square', 0.1, -120); break;
      case 'bossdie': for (let i = 0; i < 6; i++) this.tone(180 - i * 18, 0.3, 'sawtooth', 0.14, -40, i * 0.16); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, 0, i * 0.15)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.15, 0, i * 0.18)); break;
    }
  }

  startMusic() {
    const g = this.g;
    if (!this.actx || this.musicNodes || !g.musicOn) return;
    const seq = [261.6, 329.6, 392, 523.3, 392, 329.6, 293.7, 392];
    const gain = this.actx.createGain();
    gain.gain.value = 0.05;
    gain.connect(this.master);
    const id = setInterval(() => {
      if (!this.actx || !g.musicOn || g.state !== 'play') return;
      this.musicI = (this.musicI + 1) % seq.length;
      this.tone(seq[this.musicI] * (g.mode === 'boss' ? 0.75 : 1), 0.5, 'sine', 0.07);
    }, 420);
    this.musicNodes = { g: gain, id };
  }

  stopMusic() {
    if (this.musicNodes) {
      clearInterval(this.musicNodes.id);
      this.musicNodes = null;
    }
  }
}