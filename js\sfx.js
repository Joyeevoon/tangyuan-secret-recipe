import { store } from './store.js';
// Synthesised kitchen sounds — no audio files.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = store.get('ty-muted') === '1';
    this.boilGain = null;
    this._lastBlip = 0;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);
    // noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // continuous simmer bed
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.boilGain = this.ctx.createGain(); this.boilGain.gain.value = 0;
    src.connect(lp); lp.connect(this.boilGain); this.boilGain.connect(this.master);
    src.start();
    // fire hiss
    const src2 = this.ctx.createBufferSource(); src2.buffer = this.noise; src2.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.fireGain = this.ctx.createGain(); this.fireGain.gain.value = 0;
    src2.connect(bp); bp.connect(this.fireGain); this.fireGain.connect(this.master);
    src2.start(0, 0.7);
  }
  setMuted(m) {
    this.muted = m; store.set('ty-muted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }
  get ok() { return this.ctx && !this.muted; }
  ambience(boil, fire) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.boilGain.gain.setTargetAtTime(boil * 0.09, t, 0.3);
    this.fireGain.gain.setTargetAtTime(fire * 0.025, t, 0.3);
    // random bubble blips while boiling
    if (boil > 0.15 && performance.now() - this._lastBlip > 60 + (1 - boil) * 380 && Math.random() < 0.5) {
      this._lastBlip = performance.now();
      this.blip(0.25 + Math.random() * 0.4 * boil);
    }
  }
  _env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  blip(v = 0.4) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    const f = 280 + Math.random() * 520;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.05);
    this._env(g, t, 0.004, 0.05 * v, 0.06);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.1);
  }
  plop() {
    if (!this.ok) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.18);
    this._env(g, t, 0.005, 0.35, 0.22);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
    this._noise(t, 0.25, 1800, 0.25, 'bandpass');
  }
  _noise(t, dur, freq, vol, type = 'lowpass', q = 0.8) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); this._env(g, t, 0.01, vol, dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return f;
  }
  squish() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const f = this._noise(t, 0.16, 700, 0.22, 'bandpass', 2.5);
    f.frequency.setValueAtTime(1300, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.16);
  }
  pop() {
    if (!this.ok) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(980, t + 0.08);
    this._env(g, t, 0.004, 0.18, 0.12);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
  }
  ding() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    [1318.5, 1975.5].forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      this._env(g, t + i * 0.09, 0.005, 0.12, 0.6);
      o.connect(g); g.connect(this.master); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.7);
    });
  }
  whoosh() { if (this.ok) this._noise(this.ctx.currentTime, 0.45, 600, 0.3, 'lowpass'); }
  hiss() { if (this.ok) this._noise(this.ctx.currentTime, 0.8, 3000, 0.25, 'highpass'); }
  warn() {
    if (!this.ok) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(520, t); o.frequency.setValueAtTime(390, t + 0.12);
    this._env(g, t, 0.005, 0.05, 0.24);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
  }
  fanfare() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      this._env(g, t + i * 0.11, 0.01, 0.14, 0.45);
      o.connect(g); g.connect(this.master); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.6);
    });
  }
}
