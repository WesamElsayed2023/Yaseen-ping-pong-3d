/** Renders item and character thumbnails with a small dedicated renderer; results are cached as data URLs. */
import * as THREE from 'three';
import { disposeTree } from '../render/PlayerModel.js';
import { createPlayer } from '../render/HeroModel.js';
import { createRacket } from '../render/RacketModel.js';
import { ballTex } from '../render/textures.js';
import { ITEMS, STARTER, resolveOutfit } from '../data/items.js';

const BODY = { shirt: [1.22, 0.85], uniform: [0.95, 2.1], shorts: [0.82, 0.62], shoes: [0.1, 0.5], socks: [0.24, 0.55], headband: [1.62, 0.42], wristband: [1.12, 0.7], celebration: [1.05, 2.4] };
export class Thumbs {
  constructor() { this.cache = new Map(); this.queue = []; }
  init() {
    const r = (this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })); r.toneMapping = THREE.ACESFilmicToneMapping; r.setPixelRatio(1);
    this.s = new THREE.Scene(); this.s.add(new THREE.HemisphereLight('#dcebff', '#39445c', 2.1)); const k = new THREE.DirectionalLight('#fff3e2', 3); k.position.set(1.5, 3, -4); const b = new THREE.DirectionalLight('#6fb4ff', 1.6); b.position.set(-3, 2, 2); this.s.add(k, b); this.c = new THREE.PerspectiveCamera(24, 1, 0.01, 40);
  }
  shot(obj, w, h, y, height, yaw = 0.45, pitch = 0.05) {
    if (!this.r) this.init(); this.s.add(obj); this.r.setSize(w, h, false); this.c.aspect = w / h; this.c.updateProjectionMatrix(); const d = height / (2 * Math.tan(THREE.MathUtils.degToRad(12))); this.c.position.set(Math.sin(yaw) * d, y + Math.sin(pitch) * d, -Math.cos(yaw) * d); this.c.lookAt(0, y, 0); this.r.render(this.s, this.c); this.s.remove(obj); return this.r.domElement.toDataURL('image/png');
  }
  player(cfg, { w = 200, h = 200, y = 1.55, height = 0.75, yaw = 0.35, mode = 'idle', t = 0.6 } = {}) {
    const m = createPlayer(cfg.look, cfg.racket, { hand: cfg.leftHanded ? -1 : 1 }); m.celebration = cfg.celebration || 'fist'; m.setMode(mode); for (let i = 0; i < t * 30; i++) m.update(1 / 30); if (mode === 'celebrate') m.root.rotation.y = 0; const u = this.shot(m.root, w, h, y, height, yaw); m.dispose(); return u;
  }
  item(id) {
    const i = ITEMS[id], S = 168;
    if (i.cat === 'wood' || i.cat === 'rubber') { const blank = { color: '#c9a36a', kind: 'none', sponge: '#c9a36a' }; const r = createRacket(i.cat === 'wood' ? { wood: i, fh: { ...blank, color: i.color, sponge: i.color }, bh: { ...blank, color: i.color, backColor: i.color } } : { wood: ITEMS.w_control, fh: i, bh: i }); r.rotation.set(0.1, Math.PI + 0.35, 0.5); const u = this.shot(r, S, S, -0.035, 0.33, 0); disposeTree(r); return u; }
    if (i.cat === 'ball') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), new THREE.MeshStandardMaterial({ map: ballTex(i.skin), roughness: 0.4, emissive: i.skin.glow || '#000', emissiveIntensity: 0.4 })); m.rotation.set(0.2, -1.1, 0.15); const u = this.shot(m, S, S, 0, 0.3); disposeTree(m); return u; }
    const f = BODY[i.cat]; if (!f || (i.color === null)) return null;
    const equip = { ...STARTER, shirt: i.cat === 'shirt' ? id : 's_white', [i.cat]: id }; const wrist = i.cat === 'wristband';
    return this.player({ look: { skin: '#e0ac7a', face: 'happy', hair: 'short', hairColor: '#2a1a10', eyes: '#4b2e19', outfit: resolveOutfit(equip) }, racket: { wood: ITEMS.w_control, fh: ITEMS.r_allround, bh: ITEMS.r_allround }, celebration: i.anim }, { w: S, h: S, y: f[0], height: f[1], yaw: i.cat === 'shoes' ? 0.9 : wrist ? 0.5 : 0.4, mode: i.cat === 'celebration' ? 'celebrate' : 'idle', t: i.cat === 'celebration' ? 1 : 0.5 });
  }
  /** Fill <img data-thumb="id"> lazily, a couple per frame, so opening the shop never stalls. */
  fill(root) {
    this.queue = [...root.querySelectorAll('img[data-thumb]')]; if (this.busy) return; this.busy = true;
    const work = () => { const end = performance.now() + 14; while (this.queue.length && performance.now() < end) { const el = this.queue.shift(), id = el.dataset.thumb; if (!el.isConnected) continue; if (!this.cache.has(id)) { try { this.cache.set(id, this.item(id)); } catch (e) { console.warn('thumb', id, e); this.cache.set(id, null); } } const u = this.cache.get(id); if (u) { el.src = u; el.classList.add('on'); } else el.remove(); } if (this.queue.length) requestAnimationFrame(work); else this.busy = false; };
    requestAnimationFrame(work);
  }
}
