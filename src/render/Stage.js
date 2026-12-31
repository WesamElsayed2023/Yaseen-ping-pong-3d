/** Owns the WebGL renderer, quality management, and the match and preview scenes. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createTable } from './TableView.js';
import { buildVenue } from './Environments.js';
import { setSurfaceSize } from './surfaces.js';
import { Post } from './Post.js';
import { BallView } from './BallView.js';
import { Effects } from './Effects.js';
import { CameraRig } from './CameraRig.js';
import { disposeTree } from './PlayerModel.js';
import { createPlayer } from './HeroModel.js';
import { createFlag } from './Flag.js';
import { createRacket } from './RacketModel.js';

export const QUALITY = {
  low: { name: 'Low', dpr: 1, shadow: 0, crowd: 140, particles: 70, target: 30, tex: 256, post: false },
  medium: { name: 'Medium', dpr: 1.15, shadow: 1024, crowd: 520, particles: 160, target: 60, tex: 512, post: true },
  high: { name: 'High', dpr: 1.75, shadow: 2048, crowd: 1500, particles: 300, target: 60, tex: 512, post: true },
};
/** Heuristic recommendation from GPU name, memory, cores and touch. */
export function recommendQuality(gl) {
  let gpu = '';
  try { const e = gl?.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { /* blocked by privacy settings */ }
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, touch = matchMedia('(pointer: coarse)').matches;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
  if (touch) return /apple/i.test(gpu) || (cores >= 8 && mem >= 6) ? 'medium' : 'low';
  if (/rtx|radeon rx|geforce gtx 1[06]|apple m\d|arc/i.test(gpu)) return 'high';
  return cores >= 4 && mem >= 4 ? 'medium' : 'low';
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.type = THREE.PCFShadowMap; r.toneMappingExposure = 0.8;
    this.recommended = recommendQuality(r.getContext());
    const pm = new THREE.PMREMGenerator(r); this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene = new THREE.Scene(); this.scene.environment = this.envMap;
    this.table = createTable(); this.scene.add(this.table);
    this.ball = new BallView(this.scene); this.rig = new CameraRig(); this.models = [null, null];
    this.scale = 1; this.ft = 16; this.adaptT = 0; this.adaptive = true; this.time = 0; this.view = 'menu'; this.fps = 60;
    this.buildPreview();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => location.reload() /* phones drop the GPU context in the background; generated maps are gone, and the match resumes from its save */);
  }
  setQuality(id) {
    if (this.qid === id) return; this.qid = id; this.q = QUALITY[id]; this.scale = 1; this.renderer.shadowMap.enabled = !!this.q.shadow; setSurfaceSize(this.q.tex); this.post?.dispose(); this.post = this.q.post && ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((e) => this.renderer.extensions.has(e)) ? new Post(this.renderer, this.scene, this.rig.cam, id === 'high') : null; this.post?.look(this.venue?.look);
    if (this.fx) { for (const o of [this.fx.points, this.fx.conf, ...this.fx.flashes.map((f) => f.s)]) { this.scene.remove(o); o.material.dispose(); } }
    this.fx = new Effects(this.scene, this.q.particles);
    if (this.venueId) { const v = this.venueId; this.venueId = null; this.setVenue(v); }
    this.scene.traverse((o) => { if (o.material) [o.material].flat().forEach((m) => { m.needsUpdate = true; }); }); this.resize();
  }
  setVenue(id) {
    if (this.venueId === id) return;
    if (this.venue) { this.scene.remove(this.venue.root); disposeTree(this.venue.root); }
    this.venueId = id; this.venue = buildVenue(id, this.q); this.flag?.dispose(); this.flag = createFlag(); this.scene.add(this.flag.root); this.scene.add(this.venue.root); this.scene.background = this.venue.background; this.scene.fog = this.venue.fog; this.placeFlag(); this.reflect(); this.post?.look(this.venue.look);
  }
  /** Closer to the middle on narrow screens so the whole name stays in view. */
  placeFlag() { if (this.flag) this.flag.root.position.x = 0.35 + 0.85 * Math.min(1, Math.max(0, (innerWidth / innerHeight - 0.45) / 0.6)); }
  /** Captures the finished venue so the floor, table and rackets reflect its real lamps and stands. */
  reflect() {
    const v = this.venue, tmp = new THREE.Scene(); tmp.background = v.background; tmp.environment = this.envMap; tmp.environmentIntensity = 0.5; tmp.add(v.root); const pm = new THREE.PMREMGenerator(this.renderer); this.venueEnv?.dispose(); this.venueEnv = pm.fromScene(tmp, 0.02, 0.1, 120, { position: new THREE.Vector3(0, 1.3, 0) }); pm.dispose(); this.scene.add(v.root);
    this.scene.environment = this.venueEnv.texture; this.scene.environmentIntensity = v.id === 'outdoor' ? 0.6 : 0.75;
  }
  setPlayers(a, b) {
    this.models.forEach((m) => m?.dispose());
    this.models = [a, b].map((c, i) => { const m = createPlayer(c.look, c.racket, { hand: c.leftHanded ? -1 : 1 }); m.root.rotation.y = m.baseYaw = i ? Math.PI : 0; m.celebration = c.celebration; m.setMode('play'); this.scene.add(m.root); return m; });
  }

  // ---- menu / shop previews ----
  buildPreview() {
    const s = (this.pscene = new THREE.Scene()); s.environment = this.envMap; s.environmentIntensity = 0.55;
    s.add(new THREE.HemisphereLight('#bcd6ff', '#1a2233', 0.9)); const k = new THREE.DirectionalLight('#fff2e0', 2.4); k.position.set(2, 4, -4); const rim = new THREE.DirectionalLight('#ff8a3a', 2); rim.position.set(-3, 3, 3); s.add(k, rim);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.09, 48), new THREE.MeshStandardMaterial({ color: '#121a2b', roughness: 0.35, metalness: 0.6 })); ped.position.y = -0.045;
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.01, 8, 64), new THREE.MeshBasicMaterial({ color: '#ff8a2b' })); rg.rotation.x = Math.PI / 2; this.ped = new THREE.Group(); this.ped.add(ped, rg); s.add(this.ped);
    this.pcam = new THREE.PerspectiveCamera(32, 1, 0.01, 60); this.prev = { yaw: 0.5, pitch: 0.1, zoom: 1, kind: null, obj: null, auto: true };
    // Floating balls behind the character give the menu depth.
    this.floaters = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(this.ball.mesh.geometry, new THREE.MeshStandardMaterial({ color: i % 3 ? '#ffffff' : '#ff8a2b', roughness: 0.4 })); m.scale.setScalar(1 + Math.random() * 1.6); m.userData = { a: Math.random() * 6, r: (Math.random() - 0.5) * 1.9, y: 0.35 + Math.random() * 1.8, s: 0.2 + Math.random() * 0.4 }; s.add(m); return m; });
  }
  previewPlayer(cfg, mode = 'idle') {
    const P = this.prev;
    if (P.kind === 'player' && P.model === cfg.look.model) { P.obj.setLook(cfg.look); P.obj.setRacket(cfg.racket); P.obj.hand = cfg.leftHanded ? -1 : 1; }
    else { this.clearPreview(); P.obj = createPlayer(cfg.look, cfg.racket, { hand: cfg.leftHanded ? -1 : 1 }); P.kind = 'player'; P.model = cfg.look.model; this.pscene.add(P.obj.root); P.yaw = 0.35; P.pitch = 0.05; P.zoom = 1; P.auto = true; }
    P.obj.celebration = cfg.celebration; P.obj.setMode(mode); P.obj.modeT = 0; P.obj.baseYaw = 0; P.obj.root.rotation.y = 0; this.ped.visible = true;
  }
  previewRacket(r) {
    const P = this.prev; const keep = P.kind === 'racket' && P; this.clearPreview();
    P.obj = createRacket(r); P.kind = 'racket'; P.obj.position.y = 0.045; this.pscene.add(P.obj); if (!keep) { P.yaw = Math.PI + 0.5; P.pitch = 0.12; P.zoom = 1; P.auto = true; } this.ped.visible = false;
  }
  clearPreview() { const P = this.prev; if (!P.obj) return; if (P.kind === 'player') P.obj.dispose(); else { this.pscene.remove(P.obj); disposeTree(P.obj); } P.obj = P.kind = null; }
  /** Rectangle (CSS px) of the page the preview should be centred in. */
  setPreviewRect(rect) { this.rect = rect; }

  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h || !this.q) return;
    this.w = w; this.h = h; this.placeFlag(); this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale); this.renderer.setSize(w, h, false); this.post?.size(w, h, this.renderer.getPixelRatio()); this.rig.resize(w, h); this.pcam.aspect = w / h;
  }
  /** Adaptive resolution: drop render scale when frames are late, recover slowly when there is headroom. */
  adapt(dt) {
    this.ft += (dt * 1000 - this.ft) * 0.05; this.fps = 1000 / this.ft; if (!this.adaptive || (this.adaptT += dt) < 1.5) return; this.adaptT = 0;
    const goal = 1000 / this.q.target; let s = this.scale;
    // If the last drop bought nothing (vsync cap, battery saver, CPU bound), undo it and stop trying for a while.
    if (this.trial && this.ft > this.trial.ft * 0.93) { s = this.trial.scale; this.trial = null; this.hold = this.time + 30; }
    else if (this.ft > goal * 1.25 && this.time > (this.hold || 0)) { this.trial = { ft: this.ft, scale: s }; s = Math.max(0.6, s - 0.12); }
    else { this.trial = null; if (this.ft < goal * 1.08 && s < 1) s = Math.min(1, s + 0.05); }
    if (s <= 0.64 && this.ft > 28 && this.qid === 'medium') return this.onSlow?.();
    if (s !== this.scale) { this.scale = s; this.resize(); }
  }
  render(dt) {
    if (this.lost) return; this.time += dt; if (innerWidth !== this.w || innerHeight !== this.h) this.resize();
    if (this.view === 'preview') return this.renderPreview(dt);
    this.renderer.toneMappingExposure = 0.8 * (this.venue?.exposure || 1); this.venue?.update(dt, this.time); this.flag?.update(this.time); this.table.userData.update(dt, this.time); this.fx.update(dt); if (this.post) this.post.render(this.time); else this.renderer.render(this.scene, this.rig.cam);
  }
  /** Slow orbit around the venue behind the main menu. */
  menuCamera(dt) { const t = (this.menuT = (this.menuT || 0) + dt) * 0.07, r = innerWidth < innerHeight ? 5.6 : 4.4, c = this.rig.cam; c.position.set(Math.sin(t) * r, 1.9 + Math.sin(t * 1.7) * 0.35, Math.cos(t) * r); c.lookAt(0, 0.85, 0); if (c.fov !== 44) { c.fov = 44; c.updateProjectionMatrix(); } }
  renderPreview(dt) {
    const P = this.prev, c = this.pcam, player = P.kind === 'player', R = this.rect || { x: 0, y: 0, width: this.w, height: this.h }; if (P.auto) P.yaw += dt * 0.3; if (player) P.obj.update(dt);
    const vh = player ? 2.15 : 0.36, vw = player ? 1.35 : 0.24, tan = Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
    // Distance so the subject fills the rect, given the camera covers the whole canvas.
    const d = Math.max((vh * this.h) / (2 * tan * R.height), (vw * this.h) / (2 * tan * R.width)) * P.zoom, y = player ? 0.92 : 0;
    c.position.set(Math.sin(P.yaw) * Math.cos(P.pitch) * d, y + Math.sin(P.pitch) * d, -Math.cos(P.yaw) * Math.cos(P.pitch) * d); c.lookAt(0, y, 0);
    c.setViewOffset(this.w, this.h, this.w / 2 - (R.x + R.width / 2), this.h / 2 - (R.y + R.height / 2), this.w, this.h);
    // Kept behind the player relative to the camera.
    this.floaters.forEach((m) => { const u = m.userData; u.a += dt * u.s; m.visible = player; m.position.set(Math.cos(P.yaw) * u.r - Math.sin(P.yaw) * 1.3, u.y + Math.sin(u.a) * 0.18, Math.sin(P.yaw) * u.r + Math.cos(P.yaw) * 1.3); });
    this.pscene.background = PBG; this.renderer.toneMappingExposure = 0.8; this.renderer.render(this.pscene, c);
  }
}
const PBG = new THREE.Color('#0a1120');
