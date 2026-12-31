/**
 * Procedurally built athlete with analytic two-bone IK. The racket arm always follows the simulated racket, so what
 * you see at contact is what the physics used. Local space: feet at y=0, facing -z, right hand on +x.
 */
import * as THREE from 'three';
import { shirtTex, strands } from './textures.js';
import { Face, FACE_GEO, hairGeo } from './Face.js';
import { createRacket } from './RacketModel.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), tmp = V(), tmp2 = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4();
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/** Unit-length limb (y 0..1) with a muscular radius profile. */
function limbGeo(profile, seg = 12) {
  const c = new THREE.CatmullRomCurve3(profile.map(([y, r]) => V(r, y, 0)));
  return new THREE.LatheGeometry(c.getPoints(10).map((p) => new THREE.Vector2(Math.max(0.002, p.x), p.y)), seg);
}
export const GEO = {
  upper: limbGeo([[-0.06, 0.03], [0.05, 0.052], [0.35, 0.052], [0.8, 0.041], [1.02, 0.038]]),
  fore: limbGeo([[-0.03, 0.03], [0.05, 0.039], [0.25, 0.044], [0.75, 0.031], [1.02, 0.026]]),
  thigh: limbGeo([[-0.05, 0.06], [0.1, 0.086], [0.4, 0.081], [0.85, 0.058], [1.02, 0.052]]),
  shin: limbGeo([[-0.03, 0.04], [0.05, 0.053], [0.3, 0.062], [0.75, 0.04], [1.0, 0.035]]),
  sleeve: limbGeo([[-0.2, 0.004], [-0.12, 0.052], [0.0, 0.075], [0.3, 0.073], [0.62, 0.069]]),
  shortLeg: limbGeo([[-0.08, 0.075], [0.1, 0.108], [0.45, 0.106], [0.72, 0.105]]),
  sock: limbGeo([[0.55, 0.052], [0.62, 0.05], [0.8, 0.043], [1.0, 0.04]]),
  band: limbGeo([[0.78, 0.034], [0.8, 0.04], [0.93, 0.037], [0.95, 0.03]]),
  joint: new THREE.SphereGeometry(1, 12, 10),
};
// Torso profile, radius before the z squash.
const TORSO = new THREE.LatheGeometry([[0.002, -0.1], [0.172, -0.1], [0.174, -0.03], [0.166, 0.05], [0.163, 0.14], [0.183, 0.28], [0.19, 0.36], [0.178, 0.43], [0.12, 0.485], [0.06, 0.505]].map((p) => new THREE.Vector2(...p)), 28);

TORSO.rotateY(-Math.PI / 2); // align u=0.25 with the back so names print there

function shoeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.075, 0); s.lineTo(0.17, 0); s.quadraticCurveTo(0.2, 0.012, 0.18, 0.04); s.quadraticCurveTo(0.12, 0.058, 0.06, 0.085); s.lineTo(-0.05, 0.1); s.quadraticCurveTo(-0.09, 0.06, -0.075, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.018, bevelSegments: 3 });
  g.translate(0, 0.012, -0.025); g.rotateY(Math.PI / 2); // toe towards -z
  return g;
}
const SHOE = shoeGeo();

function hairMesh(style, mat) {
  const g = new THREE.Group();
  const cap = (thick, back, front) => { const m = new THREE.Mesh(hairGeo(thick, back, front), mat); mat.side = THREE.DoubleSide; return m; };
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(GEO.joint, mat); m.scale.set(r * sx, r * sy, r * sz); m.position.set(x, y, z); return m; };
  if (style === 'bald') return g;
  if (style === 'short') g.add(cap(0.085));
  if (style === 'buzz') g.add(cap(0.022, 1.95));
  if (style === 'spiky') { g.add(cap(0.06)); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.075 * Math.sqrt(i / 16); const c = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.07, 6), mat); c.position.set(Math.cos(a) * r, 0.125 - r * 0.4, Math.sin(a) * r); c.rotation.set(Math.sin(a) * r * 7, 0, -Math.cos(a) * r * 7); g.add(c); } }
  if (style === 'curly') { g.add(cap(0.07)); for (let i = 0; i < 40; i++) { const a = i * 2.399, t = 0.2 + 1.25 * Math.sqrt(i / 40), z = Math.sin(t) * Math.sin(a) * 0.106; if (z < -0.06 && t > 0.95) continue; g.add(ball(0.029, Math.sin(t) * Math.cos(a) * 0.1, Math.cos(t) * 0.12 + 0.012, z + 0.008)); } }
  if (style === 'long') { g.add(cap(0.1, 2.3)); g.add(ball(0.1, 0, -0.055, 0.055, 1, 1.5, 0.55)); }
  if (style === 'ponytail') { g.add(cap(0.07), ball(0.026, 0, 0.05, 0.115), ball(0.033, 0, -0.035, 0.14, 1, 2.5, 0.9)); }
  if (style === 'mohawk') { g.add(cap(0.012, 1.95)); for (let i = 0; i < 8; i++) { const a = -0.9 + i * 0.32; g.add(ball(0.03, 0, Math.cos(a) * 0.128, Math.sin(a) * 0.108, 0.6, 1.3, 1)); } }
  return g;
}

export class PlayerModel {
  /** look: {skin, eyes, face, hair, hairColor, outfit:{shirt, shorts, shoes, socks, headband, wristband}, name}, racket: {wood, fh, bh} */
  constructor(look, racket, { hand = 1 } = {}) {
    this.root = new THREE.Group(); this.hand = hand;
    this.t = Math.random() * 10; this.gait = 0; this.mode = 'idle'; this.modeT = 0; this.crouch = 0; this.twist = 0; this.leanX = 0;
    this.rq = new THREE.Quaternion(); this.handR = V(0.3, 1, -0.35); this.handL = V(-0.25, 1, -0.3); this.pelvis = V(0, 0.9, 0);
    this.feet = [V(-0.2, 0, 0), V(0.2, 0, 0)]; this.headYaw = 0; this.headPitch = 0;
    this.racketHolder = new THREE.Group(); this.root.add(this.racketHolder);
    this.build(look); this.setRacket(racket);
  }
  setRacket(r) {
    if (this.racket) { this.racketHolder.remove(this.racket); disposeTree(this.racket); }
    this.racket = createRacket(r); this.racketHolder.add(this.racket);
  }
  setLook(look) { if (this.parts) { this.root.remove(this.parts); disposeTree(this.parts, GEO, FACE_GEO, TORSO, SHOE); } this.build(look); }

  build(look) {
    const o = look.outfit || {}, P = (this.parts = new THREE.Group()); this.root.add(P);
    const std = (c, r = 0.75, extra) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const skin = std(look.skin, 0.62), shirtDef = o.shirt || { color: '#1f6fe0' };
    const cloth = new THREE.MeshStandardMaterial({ map: shirtTex(shirtDef, look.name || ''), roughness: 0.82 });
    const sleeve = std(shirtDef.sleeve || shirtDef.color, 0.82);
    const shorts = std(o.shorts?.color || '#141a28', 0.85), sock = std(o.socks?.color || '#f2f5fa', 0.9);
    const shoe = std(o.shoes?.color || '#f5f7fb', 0.45), sole = std(o.shoes?.color2 || '#ff7a1a', 0.6);
    if (shirtDef.glow) { cloth.emissive = new THREE.Color(shirtDef.glow); cloth.emissiveIntensity = 0.22; }
    const add = (geo, mat, parent = P) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m; };

    this.torso = new THREE.Group(); P.add(this.torso);
    const t = add(TORSO, cloth, this.torso); t.scale.set(1, 1, 0.68);
    const collar = add(new THREE.TorusGeometry(0.06, 0.012, 8, 20), std(shirtDef.color2 || '#fff', 0.8), this.torso); collar.rotation.x = Math.PI / 2; collar.position.y = 0.492; collar.scale.y = 0.9;
    const neck = add(new THREE.CylinderGeometry(0.047, 0.056, 0.12, 14), skin, this.torso); neck.position.y = 0.535;

    this.head = new THREE.Group(); this.head.position.y = 0.685; this.torso.add(this.head);
    this.head.scale.setScalar(1.07); this.face = new Face(look, skin); this.head.add(this.face.group);
    const hair = hairMesh(look.hair || 'short', std(look.hairColor || '#2a1a10', 0.62, { bumpMap: strands(), bumpScale: 1.6 })); hair.traverse((m) => { m.castShadow = true; }); this.head.add(hair); this.hairObj = hair;
    if (o.headband?.color) { const b = add(new THREE.TorusGeometry(0.099, 0.0125, 8, 30), std(o.headband.color, 0.9), this.head); b.rotation.x = Math.PI / 2 + 0.12; b.position.y = 0.048; b.scale.set(0.95, 1.04, 1.9); }

    this.hips = add(GEO.joint, shorts); this.hips.scale.set(0.158, 0.115, 0.104);
    this.legs = [-1, 1].map((s) => ({ s, thigh: add(GEO.thigh, skin), shin: add(GEO.shin, skin), short: add(GEO.shortLeg, shorts), sock: add(GEO.sock, sock), knee: add(GEO.joint, skin), foot: this.makeShoe(shoe, sole, P) }));
    for (const l of this.legs) l.knee.scale.setScalar(0.053);
    this.arms = [-1, 1].map((s) => {
      const a = { s, upper: add(GEO.upper, skin), fore: add(GEO.fore, skin), sleeve: add(GEO.sleeve, sleeve), elbow: add(GEO.joint, skin), hand: this.makeHand(skin, P) };
      a.elbow.scale.setScalar(0.039);
      if (o.wristband?.color) a.band = add(GEO.band, std(o.wristband.color, 0.95));
      return a;
    });
  }
  makeShoe(m, sole, P) {
    const g = new THREE.Group(), a = new THREE.Mesh(SHOE, m), b = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.022, 0.262), sole);
    b.position.set(0, 0.008, -0.052); a.castShadow = true; g.add(a, b); P.add(g); return g;
  }
  makeHand(m, P) {
    const g = new THREE.Group(), palm = new THREE.Mesh(GEO.joint, m), th = new THREE.Mesh(GEO.joint, m);
    palm.scale.set(0.031, 0.045, 0.024); th.scale.set(0.012, 0.027, 0.012); th.position.set(0.025, 0.012, -0.012); palm.castShadow = true; g.add(palm, th); P.add(g); return g;
  }

  setMode(m) { if (this.mode !== m) { this.mode = m; this.modeT = 0; } }

  /** s: {vel, racketP, racketN, face, handP, lookAt, swinging, crouch} - all optional, in WORLD space relative to this.root's parent. */
  update(dt, s = {}) {
    this.t += dt; this.modeT += dt;
    const R = this.root, play = this.mode === 'play', t = this.t, mt = this.modeT, H = this.hand;
    R.updateMatrixWorld(); m4.copy(R.matrixWorld).invert();
    const lv = V(s.vel?.x || 0, 0, s.vel?.z || 0).applyQuaternion(q1.copy(R.quaternion).invert());
    const sp = Math.hypot(lv.x, lv.z);
    this.crouch += ((play ? 0.115 + Math.min(0.05, sp * 0.015) + (s.crouch || 0) : 0.012) - this.crouch) * damp(9, dt);
    this.gait += dt * (sp > 0.15 ? 5 + sp * 3.1 : 0);
    const move = Math.min(1, sp / 1.2);

    // Mode-specific root motion.
    let hop = 0, bendF = play ? 0.3 : 0.03, armR = null, armL = null, nod = 0;
    if (this.mode === 'celebrate') {
      const v = this.celebration || 'fist';
      hop = v === 'spin' ? Math.abs(Math.sin(mt * 5)) * 0.16 : Math.abs(Math.sin(mt * 6)) * 0.1;
      if (v === 'spin') R.rotation.y = (this.baseYaw ?? 0) + mt * 5;
      if (v === 'arms' || v === 'spin') { armR = V(0.42 * H, 1.95 + Math.sin(mt * 9) * 0.05, -0.05); armL = V(-0.42 * H, 1.95 + Math.cos(mt * 9) * 0.05, -0.05); }
      else if (v === 'bow') { bendF = 0.75 * Math.min(1, Math.sin(Math.min(mt * 1.6, Math.PI)) + 0.05); hop = 0; armR = V(0.22 * H, 0.85, 0.1); armL = V(-0.2 * H, 1.0, -0.25); }
      else if (v === 'airplane') { hop = 0.02; armR = V(0.72 * H, 1.35 + Math.sin(mt * 4) * 0.2, 0); armL = V(-0.72 * H, 1.35 - Math.sin(mt * 4) * 0.2, 0); this.leanX = Math.sin(mt * 4) * 0.18; }
      else { armR = V(0.32 * H, 1.72 + Math.sin(mt * 11) * 0.09, -0.24); armL = V(-0.27 * H, 1.15 + Math.sin(mt * 11) * 0.05, -0.3); }
    } else if (this.mode === 'lose') { bendF = 0.36; nod = 0.5; armR = V(0.24 * H, 0.68, -0.14); armL = V(-0.24 * H, 0.68, -0.14); }
    else if (!play) { const b = Math.sin(t * 1.7) * 0.008; armR = V(0.31 * H, 0.98 + b, -0.26); armL = V(-0.27 * H, 0.83 + b, -0.06); }

    // Racket pose.
    const holder = this.racketHolder, target = V();
    if (play && s.racketP) {
      target.set(s.racketP.x, s.racketP.y, s.racketP.z).applyMatrix4(m4);
      const n = V(s.racketN.x, s.racketN.y, s.racketN.z).applyQuaternion(q1);
      const z = n.multiplyScalar(s.face === 'bh' ? -1 : 1);
      // Handle points back towards the elbow, slightly down.
      const h = V(0.2 * H - target.x, 1.12 - target.y - 0.32, 0.12 - target.z).normalize();
      h.addScaledVector(z, -h.dot(z)).normalize();
      const y = h.negate(), x = tmp2.crossVectors(y, z);
      const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.clone(), y, z));
      this.rq.slerp(want, damp(s.swinging ? 38 : 14, dt));
      holder.position.copy(target); holder.quaternion.copy(this.rq);
      this.handR.copy(V(0, -0.125, 0).applyQuaternion(this.rq).add(target));
    } else {
      this.handR.lerp(armR, damp(9, dt));
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.mode === 'celebrate' ? 0.1 : -1.05, 0.5 * H, this.mode === 'lose' ? 2.6 : -0.2 * H));
      this.rq.slerp(want, damp(8, dt)); holder.quaternion.copy(this.rq);
      holder.position.copy(V(0, 0.125, 0).applyQuaternion(this.rq).add(this.handR));
    }
    if (s.handP) this.handL.lerp(V(s.handP.x, s.handP.y - 0.035, s.handP.z).applyMatrix4(m4), damp(20, dt));
    else this.handL.lerp(armL || V(-0.3 * H - this.twist * 0.1, 1.06 + Math.sin(this.gait) * 0.03 * move, -0.27 + this.twist * H * 0.12), damp(10, dt));

    // Torso follows the racket: twist and lean.
    const wantTwist = play ? THREE.MathUtils.clamp((this.handR.x * H - 0.3) * -0.8 + (this.handR.z + 0.35) * -0.6, -0.75, 0.75) * H : Math.sin(t * 0.8) * 0.03;
    this.twist += (wantTwist - this.twist) * damp(13, dt);
    if (this.mode !== 'celebrate') this.leanX += ((play ? THREE.MathUtils.clamp(-(this.handR.x - 0.25 * H) * 0.18 - lv.x * 0.035, -0.3, 0.3) : 0) - this.leanX) * damp(9, dt);
    const reach = play ? Math.max(0, -this.handR.z - 0.45) * 0.35 : 0;
    const bob = Math.sin(this.gait * 2) * 0.012 * move;
    this.pelvis.set(-this.leanX * 0.1, 0.915 - this.crouch + hop + bob - Math.max(0, bendF - 0.4) * 0.06, bendF * 0.12);
    this.hips.position.copy(this.pelvis); this.hips.rotation.y = this.twist * 0.35;
    const T = this.torso; T.position.copy(this.pelvis).add(V(0, 0.045, 0)); T.rotation.set(-(bendF + reach) , this.twist, this.leanX, 'YXZ');
    T.updateMatrix();

    // Head tracks the ball.
    let yaw = 0, pitch = nod;
    if (s.lookAt) {
      const l = V(s.lookAt.x, s.lookAt.y, s.lookAt.z).applyMatrix4(m4).sub(V(this.pelvis.x, 1.5, 0));
      yaw = THREE.MathUtils.clamp(Math.atan2(-l.x, -l.z), -1, 1); pitch = THREE.MathUtils.clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.5, 0.6);
    }
    this.headYaw += (yaw - this.headYaw) * damp(12, dt); this.headPitch += (pitch - this.headPitch) * damp(12, dt);
    this.head.rotation.set(-this.headPitch + (bendF + reach) * 0.85, this.headYaw - this.twist * 0.9, -this.leanX * 0.7, 'YXZ');

    // Whatever the neck cannot reach, the eyes do.
    this.face.update(dt, this.mode === 'celebrate' ? 'joy' : this.mode === 'lose' ? 'sad' : play && s.swinging ? 'effort' : 'neutral', THREE.MathUtils.clamp((this.headYaw - yaw) * 2, -1, 1), THREE.MathUtils.clamp((this.headPitch - pitch) * 2, -1, 1));

    // Legs: planted stance with a stepping cycle along the movement direction.
    const width = play ? 0.27 : 0.12;
    this.legs.forEach((leg, i) => {
      const ph = this.gait + i * Math.PI, st = Math.min(0.26, 0.05 + sp * 0.07) * move;
      const dx = sp > 0.05 ? lv.x / sp : 0, dz = sp > 0.05 ? lv.z / sp : 0;
      const f = this.feet[i];
      f.set(leg.s * width + dx * Math.cos(ph) * st, Math.max(0, -Math.sin(ph)) * 0.09 * move + hop * 0.92, (play ? leg.s * H * 0.07 : 0) + dz * Math.cos(ph) * st);
      const hip = V(leg.s * 0.088, -0.03, 0).applyAxisAngle(UP, this.twist * 0.35).add(this.pelvis);
      const ank = V(f.x, f.y + 0.085, f.z);
      const knee = ik(hip, ank, 0.43, 0.42, V(leg.s * 0.25, 0, -1));
      span(leg.thigh, hip, knee); span(leg.short, hip, knee); span(leg.shin, knee, ank); span(leg.sock, knee, ank);
      leg.knee.position.copy(knee); leg.foot.position.copy(f); leg.foot.rotation.set(-Math.max(0, -Math.sin(ph)) * 0.35 * move, -leg.s * (play ? 0.3 : 0.18), 0);
    });
    // Arms.
    for (const a of this.arms) {
      const dom = a.s === H, hand = dom ? this.handR : this.handL;
      const sh = V(a.s * 0.185, 0.425, 0).applyMatrix4(T.matrix);
      const elbow = ik(sh, hand, 0.29, 0.275, V(a.s * 0.75, -0.75, 0.45));
      span(a.upper, sh, elbow); span(a.sleeve, sh, elbow); span(a.fore, elbow, hand); if (a.band) span(a.band, elbow, hand);
      a.elbow.position.copy(elbow); a.hand.position.copy(hand);
      a.hand.quaternion.copy(dom ? this.rq : a.fore.quaternion);
    }
  }
  /** Ghost rendering keeps depth writes so only the front surface shows; drawn last so the ball stays visible through it. */
  setOpacity(o) {
    if (this.opacity === o) return; this.opacity = o;
    this.root.traverse((m) => { if (m.isMesh) { m.renderOrder = o < 1 ? 6 : 0; for (const k of [m.material].flat()) { k.transparent = o < 1; k.opacity = o; } } });
  }
  dispose() { disposeTree(this.parts, GEO, FACE_GEO, TORSO, SHOE); disposeTree(this.racket); this.root.removeFromParent(); }
}

/** Two-bone IK: returns the middle joint; clamps the end into reach (mutates b). */
function ik(a, b, l1, l2, pole) {
  const d = b.clone().sub(a); let L = d.length() || 1e-4; const max = (l1 + l2) * 0.999;
  d.divideScalar(L);
  if (L > max) { L = max; b.copy(a).addScaledVector(d, L); }
  L = Math.max(L, Math.abs(l1 - l2) + 0.01);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, x).addScaledVector(p, h);
}
/** Stretches a unit limb between two points. */
function span(m, a, b) {
  tmp.copy(b).sub(a); const L = tmp.length() || 1e-4;
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(L)); m.scale.y = L;
}
export function disposeTree(o, ...keep) {
  const shared = new Set(keep.flatMap((k) => (k?.isBufferGeometry ? [k] : k ? Object.values(k) : [])));
  o?.traverse((m) => { if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose(); for (const k of [m.material].flat()) k?.dispose?.(); });
}
