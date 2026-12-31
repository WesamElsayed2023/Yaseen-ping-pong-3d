/** Ball mesh, height-aware shadow, motion trail, spin visualisation and trajectory markers. */
import * as THREE from 'three';
import { ballTex, blob, glow, ring } from './textures.js';
import { BALL, TABLE } from '../core/constants.js';
import { classifySpin } from '../physics/flight.js';

export const SPIN_COLORS = { flat: '#e9f1ff', top: '#ff8a2b', back: '#35b6ff', left: '#b06bff', right: '#41e08a', topLeft: '#ff5fa8', topRight: '#ffd23f', backLeft: '#6f7bff', backRight: '#2fe0d0', heavyTop: '#ff4a1c', heavyBack: '#1f7bff' };
export const SPIN_NAMES = { flat: 'No spin', top: 'Topspin', back: 'Backspin', left: 'Left sidespin', right: 'Right sidespin', topLeft: 'Top + left', topRight: 'Top + right', backLeft: 'Back + left', backRight: 'Back + right', heavyTop: 'Heavy topspin', heavyBack: 'Heavy backspin' };
const N = 22, VIS = 1.45; // modest visual enlargement keeps the 40 mm ball readable on phones

export class BallView {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL.r * VIS, 24, 16), new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.25, emissive: '#ffffff', emissiveIntensity: 0.18 }));
    this.mesh.castShadow = true; this.group.add(this.mesh);
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3();
    const plane = new THREE.PlaneGeometry(1, 1);
    this.shadow = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 2; this.group.add(this.shadow);
    // Spin gauge: two arcs circling the real rotation axis; arc speed = angular velocity, opacity = intensity.
    const arc = new THREE.TorusGeometry(BALL.r * 2.05, 0.0032, 6, 26, Math.PI * 0.72);
    this.spinMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.spin = new THREE.Group(); for (const r of [0, Math.PI]) { const m = new THREE.Mesh(arc, this.spinMat); m.rotation.z = r; this.spin.add(m); } this.group.add(this.spin); this.spinA = 0;
    // Camera-facing ribbon trail.
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 6); this.col = new Float32Array(N * 8); const idx = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.trail.frustumCulled = false; this.group.add(this.trail);
    this.hist = Array.from({ length: N }, () => new THREE.Vector3()); this.head = 0; this.color = new THREE.Color(); this.trailSkin = null; this.fade = 0;
    // Landing marker, aim marker and timing ring.
    const flat = (color, op, map) => { const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; scene.add(m); return m; };
    this.land = flat('#ffb347', 0.9, ring()); this.aim = flat('#5cc3ff', 0.95, ring()); this.aimDot = flat('#5cc3ff', 0.8, glow());
    this.timing = new THREE.Sprite(new THREE.SpriteMaterial({ map: ring(), transparent: true, depthWrite: false, depthTest: false })); this.timing.visible = false; scene.add(this.timing);
    const dg = new THREE.BufferGeometry(); this.dots = new Float32Array(30 * 3); dg.setAttribute('position', new THREE.BufferAttribute(this.dots, 3));
    this.path = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.022, transparent: true, opacity: 0.6, color: '#9fd4ff', depthWrite: false })); this.path.frustumCulled = false; this.path.visible = false; scene.add(this.path);
    this.setSkin({ base: '#ffffff', mark: '#1c4fa8' });
  }
  setSkin(s) { this.mesh.material.map = ballTex(s); this.mesh.material.emissive.set(s.glow || s.base); this.mesh.material.emissiveIntensity = s.glow ? 0.7 : 0.16; this.mesh.material.needsUpdate = true; }
  reset(p) { for (const h of this.hist) h.copy(p); this.fade = 0; }

  update(dt, ball, camera, { showSpin = true, hideSpin = false, live = true } = {}) {
    const p = ball.p, w = ball.w, sp = Math.hypot(ball.v.x, ball.v.y, ball.v.z), wl = Math.hypot(w.x, w.y, w.z);
    this.mesh.position.set(p.x, p.y, p.z);
    if (wl > 1) { this.axis.set(w.x, w.y, w.z).divideScalar(wl); this.q.setFromAxisAngle(this.axis, Math.min(wl * 0.22, 60) * dt); this.mesh.quaternion.premultiply(this.q); }
    const kind = classifySpin(ball.v, w); this.kind = kind; this.color.set(this.trailSkin && this.trailSkin !== 'spin' ? this.trailSkin : hideSpin ? '#cfd8e6' : SPIN_COLORS[kind]);
    if (this.trailSkin === 'rainbow') this.color.setHSL((performance.now() / 900) % 1, 1, 0.6);
    // Shadow falls on the table or the floor: grows and fades with height.
    const on = Math.abs(p.x) < TABLE.halfW && Math.abs(p.z) < TABLE.halfL && p.y > TABLE.y - 0.01, base = on ? TABLE.y : 0, h = Math.max(0, p.y - base);
    this.shadow.position.set(p.x, base + 0.004, p.z); this.shadow.scale.setScalar(0.062 + h * 0.09); this.shadow.material.opacity = Math.max(0.1, 0.85 - h * (on ? 0.85 : 0.4));
    const amt = Math.min(1, Math.max(0, (wl - 40) / 330)); this.spin.visible = showSpin && !hideSpin && amt > 0.02 && live;
    if (this.spin.visible) { this.spin.position.copy(this.mesh.position); this.spinA += Math.min(wl * 0.09, 30) * dt; this.spin.quaternion.setFromUnitVectors(ZAX, this.axis).multiply(this.q.setFromAxisAngle(ZAX, this.spinA)); this.spinMat.color.set(SPIN_COLORS[kind]); this.spinMat.opacity = 0.25 + amt * 0.75; this.spin.scale.setScalar(0.85 + amt * 0.4); }
    this.updateTrail(dt, sp, camera, live);
  }
  updateTrail(dt, sp, camera, live) {
    this.fade += ((live ? Math.min(1, Math.max(0, (sp - 1.5) / 8)) : 0) - this.fade) * Math.min(1, dt * 14);
    this.head = (this.head + 1) % N; this.hist[this.head].copy(this.mesh.position);
    const c = camera.position, d = A, side = B, view = C;
    for (let i = 0; i < N; i++) {
      const a = this.hist[(this.head - i + N) % N], b = this.hist[(this.head - Math.min(i + 1, N - 1) + N) % N];
      d.copy(a).sub(b); if (d.lengthSq() < 1e-9) d.set(0, 0, 1); view.copy(c).sub(a); side.crossVectors(d, view).normalize().multiplyScalar(BALL.r * VIS * 0.85 * (1 - i / N));
      const k = i * 6; this.pos[k] = a.x + side.x; this.pos[k + 1] = a.y + side.y; this.pos[k + 2] = a.z + side.z; this.pos[k + 3] = a.x - side.x; this.pos[k + 4] = a.y - side.y; this.pos[k + 5] = a.z - side.z;
      const al = this.fade * 0.6 * (1 - i / (N - 1)) ** 1.6; for (const o of [i * 8, i * 8 + 4]) { this.col[o] = this.color.r; this.col[o + 1] = this.color.g; this.col[o + 2] = this.color.b; this.col[o + 3] = al; }
    }
    this.trail.geometry.attributes.position.needsUpdate = this.trail.geometry.attributes.color.needsUpdate = true;
  }
  showPath(samples) {
    this.path.visible = !!samples?.length; if (!this.path.visible) return;
    const n = this.dots.length / 3; for (let i = 0; i < n; i++) { const s = samples[Math.min(samples.length - 1, Math.floor((i * samples.length) / n))].p; this.dots.set([s.x, s.y, s.z], i * 3); } this.path.geometry.attributes.position.needsUpdate = true;
  }
  marker(m, x, z, size) { m.visible = true; m.position.set(x, TABLE.y + 0.006, z); m.scale.setScalar(size); }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), ZAX = new THREE.Vector3(0, 0, 1);
