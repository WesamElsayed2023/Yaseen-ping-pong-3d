/** Everything is synthesised with the Web Audio API: no audio files, instant offline support. */
export class AudioEngine {
  constructor(settings) { this.s = settings; this.ctx = null; this.track = null; }
  /** Must be called from a user gesture because browsers block autoplay. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && /* iOS also reports 'interrupted' after a call */ !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(comp); this.sfx = c.createGain(); this.sfx.connect(this.master); this.music = c.createGain(); this.music.connect(this.master);
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply(); if (this.track) this.playMusic(this.track);
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.s.muted ? 0 : 1, t, 0.02); this.sfx.gain.setTargetAtTime(this.s.sfx, t, 0.02); this.music.gain.setTargetAtTime(this.s.music * 0.45, t, 0.05); }
  suspend(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  out(pan = 0, bus = this.sfx) { if (!this.ctx.createStereoPanner) return bus; const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(bus); return p; }
  tone(f0, f1, dur, vol, { type = 'sine', pan = 0, at = 0, bus, attack = 0.002 } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.out(pan, bus)); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(freq, q, dur, vol, { type = 'bandpass', pan = 0, at = 0, attack = 0.001, bus } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(this.out(pan, bus)); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  /** Pitch and weight follow ball speed; small random detune avoids repetition. */
  racket(speed, x) { if (!this.ctx) return; const k = Math.min(1, speed / 16), r = 0.94 + Math.random() * 0.12, f = (620 + k * 720) * r, p = x * 0.6; this.tone(f, f * 0.55, 0.06 + k * 0.03, 0.28 + k * 0.4, { type: 'triangle', pan: p }); this.hiss(1500 + k * 2600, 1.2, 0.035 + k * 0.03, 0.18 + k * 0.4, { pan: p }); if (k > 0.65) this.tone(170, 60, 0.13, 0.5 * k, { pan: p }); }
  bounce(imp, x) { if (!this.ctx) return; const k = Math.min(1, imp / 6), f = (980 + k * 420) * (0.95 + Math.random() * 0.1); this.tone(f, f * 0.7, 0.045, 0.14 + k * 0.3, { pan: x * 0.7 }); this.hiss(2600, 2, 0.02, 0.1 + k * 0.12, { pan: x * 0.7 }); }
  floor(imp, x) { if (this.ctx && imp > 0.4) this.tone(520 * (0.9 + Math.random() * 0.2), 300, 0.05, Math.min(0.2, imp * 0.05), { pan: x * 0.4 }); }
  net(imp, x) { if (!this.ctx) return; this.hiss(700, 0.8, 0.12, Math.min(0.4, 0.12 + imp * 0.04), { pan: x }); this.tone(190, 120, 0.09, 0.15, { pan: x }); }
  step(x) { if (this.ctx) this.hiss(320 + Math.random() * 260, 1, 0.055, 0.07, { pan: x * 0.4 }); }
  squeak(x) { if (this.ctx) this.tone(1500 + Math.random() * 500, 2100, 0.07, 0.025, { pan: x * 0.4 }); }
  crowd(k = 0.5) { if (!this.ctx) return; const d = 0.9 + k * 1.6; this.hiss(900, 0.5, d, 0.1 + k * 0.22, { attack: 0.18 }); this.hiss(1900, 0.7, d * 0.8, 0.05 + k * 0.1, { attack: 0.25 }); for (let i = 0; i < 10 + k * 26; i++) this.hiss(1300 + Math.random() * 1500, 1.5, 0.03, 0.05 + k * 0.05, { at: 0.1 + Math.random() * d, pan: Math.random() * 2 - 1 }); }
  gasp() { if (this.ctx) this.hiss(650, 0.8, 0.55, 0.1, { attack: 0.15 }); }
  point(won) { if (!this.ctx) return; (won ? [660, 880] : [440, 350]).forEach((f, i) => this.tone(f, f, 0.16, 0.14, { type: 'triangle', at: i * 0.09 })); }
  game() { if (this.ctx) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.24, 0.16, { type: 'triangle', at: i * 0.11 })); }
  match(won) { if (!this.ctx) return; (won ? [523, 659, 784, 1047, 784, 1047, 1319] : [494, 440, 392, 330]).forEach((f, i) => { this.tone(f, f, 0.34, 0.2, { type: 'triangle', at: i * 0.15 }); this.tone(f / 2, f / 2, 0.34, 0.12, { type: 'sawtooth', at: i * 0.15 }); }); if (won) this.crowd(1); }
  click() { if (this.ctx) this.tone(900, 600, 0.05, 0.1, { type: 'triangle' }); }
  hover() { if (this.ctx) this.tone(1300, 1200, 0.025, 0.025); }
  buy() { if (this.ctx) [988, 1319, 1976].forEach((f, i) => this.tone(f, f, 0.2, 0.14, { type: 'square', at: i * 0.07 })); }
  equip() { if (this.ctx) { this.hiss(2500, 2, 0.07, 0.2); this.tone(500, 900, 0.1, 0.12, { type: 'triangle', at: 0.04 }); } }
  error() { if (this.ctx) [220, 180].forEach((f, i) => this.tone(f, f, 0.12, 0.14, { type: 'square', at: i * 0.12 })); }

  /** Lookahead step sequencer: 'menu' loop, or null for silence. */
  playMusic(name) {
    this.track = name; clearInterval(this.seq); if (!this.ctx || !name) return;
    let step = 0, next = this.ctx.currentTime + 0.1; const bpm = 112, len = 60 / bpm / 4, chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], hz = (m) => 440 * 2 ** ((m - 69) / 12);
    this.seq = setInterval(() => {
      if (this.ctx.state !== 'running') { next = this.ctx.currentTime + 0.1; return; }
      while (next < this.ctx.currentTime + 0.25) {
        const at = next - this.ctx.currentTime, s = step % 16, ch = chords[(step >> 4) % 4], bus = this.music;
        if (s % 4 === 0) this.tone(125, 42, 0.17, 0.75, { at, bus }); if (s === 4 || s === 12) this.hiss(1900, 0.8, 0.12, 0.28, { at, bus }); if (s % 2 === 0) this.hiss(8000, 1, 0.03, s % 4 === 2 ? 0.14 : 0.06, { type: 'highpass', at, bus });
        if ([0, 3, 6, 10, 12].includes(s)) this.tone(hz(ch[0] - 24), hz(ch[0] - 24), 0.2, 0.42, { type: 'sawtooth', at, bus }); if (s === 0) ch.forEach((n) => this.tone(hz(n), hz(n), len * 15, 0.055, { type: 'sawtooth', at, bus, attack: 0.25 }));
        if ((step >> 6) % 2 || s % 4 === 2) this.tone(hz(ch[(step * 3) % 4] + 12), hz(ch[(step * 3) % 4] + 12), 0.16, 0.09, { type: 'triangle', at, bus });
        step++; next += len;
      }
    }, 60);
  }
}
