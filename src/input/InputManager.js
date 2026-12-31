/**
 * Unifies keyboard + mouse, touch and gamepad into one intent stream. Emits:
 *  'hit' {shot, spin?, power, aimX?, wing?}, 'serve', 'cycleShot', 'cycleSpin', 'pickShot', 'dash', 'pause', 'mute', 'camera', 'charge', 'scheme', 'orbit', 'pinch'
 */
import { Emitter } from '../core/Emitter.js';
import { clamp } from '../core/math.js';

export class InputManager extends Emitter {
  constructor(canvas, settings) {
    super(); this.s = settings; this.canvas = canvas; this.keys = new Set(); this.move = { x: 0, z: 0 }; this.joy = { x: 0, z: 0 }; this.pointer = { x: 0, y: 0, t: -1e9 }; this.aimKeys = { x: 0, z: 0 }; this.pad = null; this.active = false; this.capture = null;
    this.hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window; this.detected = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard'; this.touches = new Map();
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.release());
    canvas.addEventListener('pointerdown', (e) => this.down(e)); canvas.addEventListener('pointermove', (e) => this.drag(e)); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => this.up(e, t === 'pointercancel'));
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, t: performance.now() }; } });
    addEventListener('pointerdown', (e) => this.detect(e.pointerType === 'mouse' ? 'keyboard' : 'touch'), true);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('wheel', (e) => { if (this.active) { e.preventDefault(); this.emit('pinch', 1 - Math.sign(e.deltaY) * 0.05); } }, { passive: false });
    // Stop Safari page zoom gestures and rubber-banding during play.
    for (const t of ['gesturestart', 'gesturechange']) addEventListener(t, (e) => e.preventDefault(), { passive: false });
    // Only the play area: sliders and lists need their own dragging.
    addEventListener('touchmove', (e) => { if (this.active && e.target.closest?.('#gl,.joy,.acts')) e.preventDefault(); }, { passive: false });
    addEventListener('gamepadconnected', () => this.detect('gamepad'));
  }
  get scheme() { return this.s.controls === 'auto' ? this.detected : this.s.controls; }
  detect(k) { if (this.detected !== k) { this.detected = k; this.emit('scheme', this.scheme); } }
  release() { this.keys.clear(); this.joy.x = this.joy.z = 0; for (const t of this.touches.values()) clearTimeout(t.timer); this.touches.clear(); this.emit('charge', false); }
  get power() { return this.keys.has(this.s.bindings.power) ? 0.95 : 0.45; }

  key(e, on) {
    if (this.capture && on) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
    if (!this.active || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName)) return;
    if (!on) { this.keys.delete(e.code); return; }
    const b = this.s.bindings, name = Object.keys(b).find((k) => b[k] === e.code);
    if (name || /^(Arrow|Digit|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
    this.keys.add(e.code); if (e.code !== 'Escape') this.detect('keyboard');
    const p = this.power;
    switch (name) {
      case 'hit': this.emit('hit', { power: p }); break; case 'defend': this.emit('hit', { shot: 'defensive', power: 0.35 }); break;
      case 'special': case 'smash': case 'lob': this.emit('hit', { shot: name, power: Math.max(0.6, p) }); break;
      case 'forehand': case 'backhand': this.emit('hit', { wing: name === 'forehand' ? 'fh' : 'bh', power: p }); break;
      case 'serve': this.emit('serve'); break; case 'shot': this.emit('cycleShot'); break; case 'spin': this.emit('cycleSpin'); break; case 'dash': case 'pause': case 'mute': case 'camera': this.emit(name); break;
      default: if (e.code === 'Escape') this.emit('pause'); else if (e.code.startsWith('Digit')) this.emit('pickShot', (Number(e.code[5]) + 9) % 10);
    }
  }
  // ---- pointer: mouse buttons hit, one finger = shot gestures, two fingers = camera ----
  down(e) {
    if (!this.active) return; e.preventDefault(); this.canvas.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'mouse') { if (e.button === 0) this.emit('hit', { power: this.power }); else if (e.button === 2) this.emit('hit', { shot: 'defensive', power: 0.35 }); return; }
    const t = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), used: false }; this.touches.set(e.pointerId, t);
    if (this.touches.size === 2) { for (const q of this.touches.values()) { q.used = true; clearTimeout(q.timer); } this.emit('charge', false); this.dist = this.spread(); }
    else if (this.touches.size === 1) t.timer = setTimeout(() => { if (!t.used) { t.long = true; this.emit('charge', true); } }, 330);
  }
  spread() { const [a, b] = [...this.touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
  drag(e) {
    const t = this.touches.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY;
    if (this.touches.size === 2) { const d = this.spread(); this.emit('pinch', d / this.dist); this.dist = d; this.emit('orbit', { dx: dx / 2, dy: dy / 2 }); return; }
    // Fire the swipe as soon as it is recognisable - waiting for touch-up would cost timing.
    if (!t.used && this.s.swipe) { const d = Math.hypot(t.x - t.x0, t.y - t.y0), ms = performance.now() - t.t0; if (d > 46 / this.s.swipeSens) { t.used = true; clearTimeout(t.timer); this.swipe(t.x - t.x0, t.y - t.y0, d / Math.max(ms, 12), t.long); } }
  }
  swipe(dx, dy, v, long) {
    this.emit('charge', false); const power = clamp(long ? 0.95 : 0.35 + v * 0.28, 0.3, 1), aimX = clamp(dx / (Math.hypot(dx, dy) || 1), -1, 1) * 0.85;
    if (Math.abs(dy) >= Math.abs(dx)) this.emit('hit', dy < 0 ? { shot: 'loop', spin: 'natural', power, aimX, gesture: 'Topspin' } : { shot: 'backspin', spin: 'natural', power, aimX, gesture: 'Backspin' });
    else this.emit('hit', { shot: 'drive', spin: dx < 0 ? 'left' : 'right', power, aimX, gesture: dx < 0 ? 'Left sidespin' : 'Right sidespin' });
  }
  up(e, cancelled) {
    const t = this.touches.get(e.pointerId); if (!t) return; this.touches.delete(e.pointerId); clearTimeout(t.timer); this.emit('charge', false); if (t.used || cancelled) return;
    this.emit('hit', { power: t.long ? 0.95 : 0.45, tap: true });
  }

  /** Called once per rendered frame. */
  poll(dt) {
    const b = this.s.bindings, k = (n) => (this.keys.has(b[n]) ? 1 : 0), ax = (a, c) => (this.keys.has(a) ? 1 : 0) - (this.keys.has(c) ? 1 : 0);
    let x = k('right') - k('left') + this.joy.x * this.s.joySens, z = k('down') - k('up') + this.joy.z * this.s.joySens;
    this.aimKeys.x = clamp(this.aimKeys.x + ax('ArrowRight', 'ArrowLeft') * dt * 2.6, -1, 1); this.aimKeys.z = clamp(this.aimKeys.z + ax('ArrowUp', 'ArrowDown') * dt * 2.6, 0, 1); this.arrow = ax('ArrowRight', 'ArrowLeft') || ax('ArrowUp', 'ArrowDown') ? performance.now() : this.arrow || -1e9;
    const pads = navigator.getGamepads?.() || [], g = [...pads].find((p) => p?.connected);
    if (g) {
      const dz = (v) => (Math.abs(v) > 0.16 ? v : 0); x += dz(g.axes[0] || 0); z += dz(g.axes[1] || 0); this.padAim = Math.abs(g.axes[2] || 0) + Math.abs(g.axes[3] || 0) > 0.2 ? { x: g.axes[2], z: 0.5 - g.axes[3] * 0.5 } : null;
      const now = g.buttons.map((q) => q.pressed), was = this.pad || [], hit = (i) => now[i] && !was[i], pw = now[7] ? 0.95 : 0.45;
      if (now.some(Boolean) || Math.abs(x) + Math.abs(z) > 0.3) this.detect('gamepad');
      if (this.active) { if (hit(0)) this.emit('hit', { power: pw }); if (hit(1)) this.emit('hit', { shot: 'defensive', power: 0.35 }); if (hit(2)) this.emit('hit', { shot: 'special', power: 0.8 }); if (hit(3)) this.emit('serve'); if (hit(4)) this.emit('cycleShot'); if (hit(5)) this.emit('cycleSpin'); if (hit(6)) this.emit('dash'); if (hit(8)) this.emit('camera'); }
      if (hit(9)) this.emit('pause'); this.pad = now;
    }
    const l = Math.hypot(x, z); this.move.x = l > 1 ? x / l : x; this.move.z = l > 1 ? z / l : z;
  }
}
