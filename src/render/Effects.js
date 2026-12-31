/** Object-pooled particles, flashes and confetti. One draw call per pool, no per-frame allocation. */
import * as THREE from 'three';
import { glow } from './textures.js';

export class Effects {
  constructor(scene, max = 220) {
    this.max = max; this.n = 0; this.scene = scene;
    this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.ttl = new Float32Array(max).fill(1); this.grav = new Float32Array(max); this.base = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.p.fill(-50);
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.035, map: glow(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.points.frustumCulled = false; scene.add(this.points);
    this.flashes = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return { s, t: 1, d: 0.15, size: 1 }; }); this.fi = 0;
    // Confetti pool.
    const cn = Math.min(160, max); this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), cn); this.conf.visible = false; this.conf.frustumCulled = false; scene.add(this.conf);
    this.cs = Array.from({ length: cn }, (_, i) => { this.conf.setColorAt(i, new THREE.Color().setHSL(Math.random(), 0.9, 0.6)); return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6 }; }); this.confT = 9; this.o = new THREE.Object3D(); this.col = new THREE.Color();
  }
  burst(p, color, n = 10, speed = 1, { up = 0.6, g = 4, ttl = 0.4 } = {}) {
    this.col.set(color);
    for (let k = 0; k < n; k++) {
      const i = (this.n = (this.n + 1) % this.max), j = i * 3, a = Math.random() * 6.283, s = speed * (0.35 + Math.random() * 0.8);
      this.p[j] = p.x; this.p[j + 1] = p.y; this.p[j + 2] = p.z; this.v[j] = Math.cos(a) * s; this.v[j + 1] = Math.random() * s * up * 1.6; this.v[j + 2] = Math.sin(a) * s;
      this.base[j] = this.col.r; this.base[j + 1] = this.col.g; this.base[j + 2] = this.col.b; this.life[i] = this.ttl[i] = ttl * (0.6 + Math.random() * 0.7); this.grav[i] = g;
    }
  }
  flash(p, color, size = 0.3, d = 0.13) { const f = this.flashes[(this.fi = (this.fi + 1) % this.flashes.length)]; f.s.position.set(p.x, p.y, p.z); f.s.material.color.set(color); f.t = 0; f.d = d; f.size = size; f.s.visible = true; }
  confetti(z = 0) { this.confT = 0; this.conf.visible = true; for (const c of this.cs) { c.p.set((Math.random() - 0.5) * 5, 2.8 + Math.random() * 1.8, z + (Math.random() - 0.5) * 4); c.v.set((Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2); } }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.p[j + 1] = -50; continue; }
      this.v[j + 1] -= this.grav[i] * dt; for (let k = 0; k < 3; k++) { this.p[j + k] += this.v[j + k] * dt; this.c[j + k] = this.base[j + k] * (this.life[i] / this.ttl[i]); }
    }
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.color.needsUpdate = true;
    for (const f of this.flashes) if (f.s.visible) { f.t += dt / f.d; f.s.scale.setScalar(f.size * (0.5 + f.t)); f.s.material.opacity = Math.max(0, 1 - f.t); if (f.t >= 1) f.s.visible = false; }
    if (this.conf.visible) {
      this.confT += dt; this.cs.forEach((c, i) => { c.v.y = Math.max(-0.9, c.v.y - dt * 1.6); c.p.addScaledVector(c.v, dt); c.r += dt * 5; this.o.position.copy(c.p); this.o.rotation.set(c.r, c.r * 0.7, i); this.o.updateMatrix(); this.conf.setMatrixAt(i, this.o.matrix); });
      this.conf.instanceMatrix.needsUpdate = true; if (this.confT > 6) this.conf.visible = false;
    }
  }
}
