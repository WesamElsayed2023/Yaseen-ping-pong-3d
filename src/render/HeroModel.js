/**
 * The Yassin character (Character/Exports/character.glb) as a player. PlayerModel solves the motion - stance, steps,
 * racket arm, head tracking - and this class retargets that pose onto the skinned skeleton, so the visible racket is
 * still exactly the one the physics uses. The model's own Idle and Victory clips play when no racket pose is needed.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PlayerModel, disposeTree, GEO } from './PlayerModel.js';
import { FACE_GEO } from './Face.js';
import { ITEMS, STARTER } from '../data/items.js';

/** Model scale of the character being posed (rivals are taller); set at the start of each solve. */
let S = 1.12;
const HIDE = ['Backpack', 'Skateboard'], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
let asset = null;
/** Loads the model once. Resolves to false (and the built-in player is used) when it cannot be loaded. */
export async function loadHero(url = './models/yassin.glb') {
  try {
    const g = await new GLTFLoader().loadAsync(url), faces = []; for (let i = 0; i < 6; i++) faces.push(await g.parser.getDependency('material', i));
    g.scene.updateMatrixWorld(true); const bind = {}; g.scene.traverse((b) => { if (b.isBone) bind[b.name] = b.getWorldPosition(V()); });
    asset = { scene: g.scene, clips: g.animations, bind, faces }; return true;
  } catch (e) { console.warn('Character model unavailable, using the built-in player', e); return false; }
}
export const heroReady = () => !!asset;
export const HERO_SHIRT = '#d8171d';

// Player space (facing -z, right = +x) <-> model space (facing +z, left = +x, unscaled).
const P2M = (v, o = V()) => o.set(-v.x / S, v.y / S, -v.z / S), Q2M = (q, o = Q()) => o.set(-q.x, q.y, -q.z, q.w);
const M2P = (v) => V(-v.x * S, v.y * S, -v.z * S);
const basis = (y, z) => { const a = y.clone().normalize(), c = z.clone().addScaledVector(a, -z.dot(a)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(a, c), a, c)); };
/** Rotation that carries bind axes (y0, z0) to (y1, z1). */
const carry = (y0, z0, y1, z1) => basis(y1, z1).multiply(basis(y0, z0).invert());
const perp = (v, d) => v.clone().addScaledVector(d, -v.dot(d)).normalize();

export class HeroModel extends PlayerModel {
  build(look) {
    this.twins?.forEach((t) => t.material.dispose()); this.twins = null; super.build(look); this.parts.visible = false; this.hero?.removeFromParent(); this.heroMats?.forEach((m) => m.dispose());
    const h = (this.hero = clone(asset.scene)), o = look.outfit || {}, map = new Map(); h.rotation.y = Math.PI; h.scale.setScalar(this.size = S = look.model === 'rival' ? 1.15 + ((look.seed || 0) % 5) * 0.012 : 1.12); this.root.add(h); this.B = {}; this.opacity = undefined;
    const own = (m) => { if (!map.has(m)) map.set(m, m.clone()); return map.get(m); };
    h.traverse((m) => { if (m.isBone) this.B[m.name] = m; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; m.material = own(m.material); if (m.name === 'Face') this.faceMesh = m; if (HIDE.some((n) => m.name.startsWith(n) || m.parent.name === n)) m.visible = false; } });
    this.rival = look.model === 'rival'; this.faces = asset.faces.map(own); this.heroMats = [...map.values()];
    if (this.rival) return this.buildRival(look, o);
    // Clothes: the starter kit keeps Yassin's own colours; anything bought or tinted recolours him.
    const tint = (names, c) => { if (c) for (const m of this.heroMats) if (names.includes(m.name)) m.color.set(c); }, base = (k) => o[k] === ITEMS[STARTER[k]];
    if (o.shirt && !base('shirt')) { tint(['Hoodie'], o.shirt.color); tint(['Sleeve'], o.shirt.sleeve && o.shirt.sleeve !== o.shirt.color ? o.shirt.sleeve : o.shirt.color2); }
    if (o.shorts && !base('shorts')) tint(['Pants'], o.shorts.color); if (o.shoes && !base('shoes')) { tint(['ShoeMain'], o.shoes.color); tint(['Sole'], o.shoes.color2); }
    if (o.socks && !base('socks')) tint(['Sock'], o.socks.color); tint(['GloveAccent'], o.wristband?.color); tint(['PhonesAccent'], o.headband?.color);
    this.rigUp();
  }
  rigUp() {
    const h = this.hero; this.mixer = new THREE.AnimationMixer(h); this.acts = {}; for (const c of asset.clips) if (c.name === 'Idle' || c.name === 'Victory') this.acts[c.name] = this.mixer.clipAction(c);
    this.pose = new Map(); this.clip = null; this.hipPos = null;
  }
  /** Rivals share the body, clothes and skeleton, with their own modelled head: never a copy of Yassin's face. */
  buildRival(look, o) {
    const seed = look.seed || 0, part = (n, on) => { const m = this.hero.getObjectByName(n); if (m) m.visible = on; }, curly = look.hair === 'curly';
    part('Face', false); part('HeadSkin', false); part('Hair', curly); part('Vest', seed % 3 !== 1); part('Headphones', seed % 4 === 2); this.faceMesh = null;
    const shirt = o.shirt?.color || '#1f6fe0', accent = o.shirt?.color2 && o.shirt.color2 !== shirt ? o.shirt.color2 : o.shoes?.color2 || '#f2f2f2', set = (n, c) => { if (c) for (const m of this.heroMats) if (m.name === n) m.color.set(c); };
    set('Hoodie', shirt); set('Sleeve', o.shirt?.sleeve && o.shirt.sleeve !== shirt ? o.shirt.sleeve : seed % 2 ? shirt : accent); set('Pants', o.shorts?.color); set('PantsAccent', shirt); set('ShoeMain', o.shoes?.color === '#f5f7fb' ? shirt : o.shoes?.color); set('Sole', o.shoes?.color2); set('Sock', o.socks?.color);
    set('GloveAccent', o.wristband?.color || shirt); set('PhonesAccent', shirt); set('Vest', ['#1a1d26', '#262b38', '#30343c', '#182338'][seed % 4]); set('Skin', look.skin); if (curly) { set('Hair', look.hairColor === '#1a1210' ? '#ffffff' : look.hairColor); for (const m of this.heroMats) if (m.name === 'Hair' && look.hairColor !== '#1a1210') m.color.multiplyScalar(2.6); for (const m of this.heroMats) if (m.name === 'HairBase') m.color.set(look.hairColor).multiplyScalar(0.18); }
    const head = (this.headVis = new THREE.Group()); head.rotation.y = Math.PI; head.position.set(0, curly ? 0.122 : 0.128, 0.006); head.scale.set(1.17, 1.13, 1.17);
    for (const c of [...this.head.children]) if (!(curly && c === this.hairObj)) head.add(c); this.B.Head.add(head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.2, 18), new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.6 })); neck.position.set(0, 0.03, 0); neck.castShadow = true; this.B.Neck.add(neck); this.neck = neck;
    this.rigUp();
  }
  setLook(look) { const p = this.parts; super.setLook(look); if (p === this.parts) this.build(look); }

  update(dt, s = {}) {
    super.update(dt, s); if (!this.hero) return;
    const c = this.mode === 'idle' ? 'Idle' : this.mode === 'celebrate' && (this.celebration || 'fist') === 'fist' ? 'Victory' : null;
    if (c !== this.clip || this.shownMode !== this.mode) { this.clip = c; this.shownMode = this.mode; this.fade = this.pose.size ? 0.28 : 0; this.mixer.stopAllAction(); if (c) this.acts[c].reset().play(); }
    if (c) { this.restArms(); this.mixer.update(dt); } else this.retarget();
    // Short cross-fade whenever the source of the pose changes.
    const k = this.fade > 0 ? 1 - Math.exp(-13 * dt) : 1; this.fade -= dt; const H = this.B.Hips;
    for (const n in this.B) { const b = this.B[n], q = this.pose.get(n); if (!q) this.pose.set(n, b.quaternion.clone()); else { q.slerp(b.quaternion, k); b.quaternion.copy(q); } }
    if (!this.hipPos) this.hipPos = H.position.clone(); H.position.copy(this.hipPos.lerp(H.position, k));
    if (this.mode !== 'play' || this.fade > 0) this.gripFromHand(); this.expression();
  }

  restArms() { for (const s of ['Left', 'Right']) for (const [a, b] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand']]) this.B[s + b].position.copy(asset.bind[s + b]).sub(asset.bind[s + a]); }
  /** World (model-space) rotations for every driven bone, converted to local ones on the way down. */
  retarget() {
    S = this.size;
    const B = this.B, bind = asset.bind, W = {}, pos = {}, off = (a, b) => bind[b].clone().sub(bind[a]);
    const put = (n, parent, q) => { W[n] = q; B[n].quaternion.copy((parent ? W[parent].clone().invert() : Q()).multiply(q)); if (parent) pos[n] = off(parent, n).applyQuaternion(W[parent]).add(pos[parent]); };
    const torso = Q2M(this.torso.quaternion), hipsQ = Q2M(this.hips.quaternion).slerp(torso, 0.22), headQ = torso.clone().multiply(Q2M(this.head.quaternion));
    // The model's arms are a little shorter than the solver's: lean the hips towards a far racket to make up for it.
    pos.Hips = P2M(this.pelvis); pos.Hips.y = pos.Hips.y * 0.945; W.Root = Q();
    const dom = this.hand > 0 ? 'Right' : 'Left';
    const hipsAt = () => { B.Hips.position.copy(pos.Hips).sub(B.Root.position); put2(); };
    const put2 = () => { W.Hips = hipsQ; B.Hips.quaternion.copy(hipsQ); put('Spine', 'Hips', hipsQ.clone().slerp(torso, 0.55)); put('Chest', 'Spine', torso.clone()); };
    hipsAt();
    const grip = this.handPose(dom, Q2M(this.rq), P2M(this.handR)), reachMax = 0.392;
    const sh = off('Chest', dom + 'Shoulder').add(off(dom + 'Shoulder', dom + 'Arm')).applyQuaternion(W.Chest).add(pos.Chest), gap = grip.wrist.clone().sub(sh), over = gap.length() - reachMax;
    if (over > 0) { const m = gap.normalize().multiplyScalar(Math.min(over, 0.24)); m.y = Math.max(-0.16, m.y * 0.8); pos.Hips.add(m); hipsAt(); }
    put('Neck', 'Chest', torso.clone().slerp(headQ, 0.5)); put('Head', 'Neck', headQ);

    for (const side of ['Left', 'Right']) {
      const x = side === 'Left' ? 1 : -1, isDom = side === dom; put(side + 'Shoulder', 'Chest', W.Chest.clone());
      const a = side + 'Arm', f = side + 'ForeArm', h = side + 'Hand', A = off(side + 'Shoulder', a).applyQuaternion(W.Chest).add(pos[side + 'Shoulder']); pos[a] = A;
      const end = isDom ? grip.wrist : P2M(this.handL), d1 = off(a, f), d2 = off(f, h);
      // A last few centimetres of stretch keep the hand on the racket at full reach.
      const st = isDom ? Math.min(1.3, Math.max(1, end.distanceTo(A) / ((d1.length() + d2.length()) * 0.985))) : 1; d1.multiplyScalar(st); d2.multiplyScalar(st); B[f].position.copy(d1); B[h].position.copy(d2);
      const l1 = d1.length(), l2 = d2.length();
      const pole = V(x * 0.75, -0.75, -0.45), [q1, q2, tip, dir2] = limb(A, end, d1, d2, l1, l2, pole, V(0, 0, 1));
      put(a, side + 'Shoulder', q1); put(f, a, q2); pos[h] = tip;
      put(h, f, isDom ? grip.q : q2.clone()); const curl = isDom ? 1.25 : 0.45, F = V(x * 0.25, -1, 0.1).normalize(), P = V(-x, -0.2, 0).normalize(), ax = V().crossVectors(F, P).normalize();
      B[side + 'Fingers1'].quaternion.setFromAxisAngle(ax, curl); B[side + 'Fingers2'].quaternion.setFromAxisAngle(ax, curl); B[side + 'Thumb'].quaternion.setFromAxisAngle(V(0, 1, 0), isDom ? -x * 0.5 : 0);
    }
    this.legs.forEach((leg) => {
      const side = leg.s < 0 ? 'Left' : 'Right', u = side + 'UpLeg', k = side + 'Leg', ft = side + 'Foot', x = side === 'Left' ? 1 : -1;
      const A = off('Hips', u).applyQuaternion(W.Hips).add(pos.Hips), foot = P2M(leg.foot.position), fq = Q2M(leg.foot.quaternion); pos[u] = A;
      const end = foot.clone().add(V(0, bind[ft].y, 0)), d1 = off(u, k), d2 = off(k, ft), [q1, q2] = limb(A, end, d1, d2, d1.length(), d2.length(), V(x * 0.25, 0, 1), V(0, 0, -1));
      put(u, 'Hips', q1); put(k, u, q2); put(ft, k, fq); B[side + 'Toe'].quaternion.identity();
    });
  }
  /** Bind-pose frame of a closed hand: a = handle axis towards the blade, p = palm normal, c = where the handle sits. */
  gripFrame(side) { const x = side === 'Left' ? 1 : -1, F = V(x * 0.25, -1, 0.1).normalize(), a = F.multiplyScalar(0.82).add(V(0, 0, 0.6)).normalize(), p = perp(V(-x, -0.2, 0), a); return { a, p, c: V(x * 0.018, -0.07, 0.012).addScaledVector(p, 0.022) }; }
  handPose(side, rq, at) { const g = this.gripFrame(side), q = carry(g.a, g.p, V(0, 1, 0).applyQuaternion(rq), V(0, 0, 1).applyQuaternion(rq)); return { q, wrist: at.clone().sub(g.c.applyQuaternion(q)) }; }
  /** Outside rallies the racket simply stays in the hand. */
  gripFromHand() {
    S = this.size;
    const side = this.hand > 0 ? 'Right' : 'Left', b = this.B[side + 'Hand'], g = this.gripFrame(side), q = Q(), at = V(); this.hero.updateMatrixWorld(true);
    const inv = this.hero.matrixWorld.clone().invert(), m = new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld); m.decompose(at, q, V());
    const rq = carry(V(0, 1, 0), V(0, 0, 1), g.a.applyQuaternion(q), g.p.applyQuaternion(q)); at.add(g.c.applyQuaternion(q));
    this.rq.copy(Q2M(rq)); this.handR.copy(M2P(at)); this.racketHolder.quaternion.copy(this.rq); this.racketHolder.position.copy(V(0, 0.125, 0).applyQuaternion(this.rq).add(this.handR));
  }
  expression() {
    const f = this.faceMesh, D = f?.morphTargetDictionary, m = f?.morphTargetInfluences, k = this.face.k; if (!D) return;
    const want = { joy: [1, 0.25, 0.5, 0], sad: [0, 0.75, 0, 0], effort: [0, 0, 0.12, 0.8] }[k] || [0.12, 0, 0, 0], open = this.face.blink || 0; f.material = this.faces[k === 'joy' ? 1 : 0];
    ['smile', 'browsUp', 'jawOpen', 'browsDown'].forEach((n, i) => { m[D[n]] += (want[i] - m[D[n]]) * 0.2; }); m[D.blink] = k === 'joy' ? 0 : open;
  }
  /** Ghosting: a depth-only pass first, so only the outer surface shows and not the layers of clothing under it. */
  setOpacity(o) {
    if (this.opacity === o) return; this.twins?.forEach((t) => { t.removeFromParent(); t.material.dispose(); }); this.twins = null; super.setOpacity(o);
    if (o < 1) { const list = []; this.hero.traverse((m) => { if (m.isSkinnedMesh && m.visible && m.parent.visible) list.push(m); }); this.twins = list.map((m) => { const t = new THREE.SkinnedMesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); t.bind(m.skeleton, m.bindMatrix); t.morphTargetInfluences = m.morphTargetInfluences; t.frustumCulled = false; t.renderOrder = 5; m.parent.add(t); return t; }); }
    for (const m of this.faces) { m.transparent = o < 1; m.opacity = o; }
  }
  dispose() { if (this.headVis) { disposeTree(this.headVis, GEO, FACE_GEO); disposeTree(this.neck); } this.mixer?.stopAllAction(); this.hero?.removeFromParent(); this.heroMats?.forEach((m) => m.dispose()); super.dispose(); }
}

/** Two-bone IK in model space. bend0 is the bind-pose direction the far bone folds towards. */
function limb(A, end, d1, d2, l1, l2, pole, bend0) {
  const d = end.clone().sub(A); let L = d.length() || 1e-4; d.divideScalar(L); const stretch = Math.min(Math.max(L / (l1 + l2), 0), 0.998) * (l1 + l2); L = Math.max(stretch, Math.abs(l1 - l2) + 0.01);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = perp(pole, d), mid = A.clone().addScaledVector(d, x).addScaledVector(p, h), tip = A.clone().addScaledVector(d, L), back = p.clone().negate();
  const n1 = mid.clone().sub(A).normalize(), n2 = tip.clone().sub(mid).normalize(), u1 = d1.clone().normalize(), u2 = d2.clone().normalize();
  // At the near bone the fold direction is perpendicular to it, away from the pole.
  return [carry(u1, bend0, n1, back.clone()), carry(u2, bend0, n2, back), tip, n2];
}
/** The right player class for a look. */
export function createPlayer(look, racket, opts) { return (look.model === 'yassin' || look.model === 'rival') && asset ? new HeroModel(look, racket, opts) : new PlayerModel(look, racket, opts); }
