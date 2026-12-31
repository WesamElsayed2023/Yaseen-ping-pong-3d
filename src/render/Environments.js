/** Five venues built from primitives, instancing and procedural textures. */
import * as THREE from 'three';
import * as T from './textures.js';
import { tr } from '../ui/i18n.js';
import * as S from './surfaces.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createTable } from './TableView.js';

export const VENUES = {
  stadium: { name: 'Pro Stadium', desc: 'Packed indoor stadium', icon: '🏟️' },
  club: { name: 'Sports Club', desc: 'Modern city club', icon: '🏢' },
  hall: { name: 'Training Hall', desc: 'Wooden practice hall', icon: '🏓' },
  arena: { name: 'World Arena', desc: 'International finals', icon: '🏆' },
  outdoor: { name: 'Sunny Park', desc: 'Outdoor table', icon: '🌳' },
};
export const VENUE_ORDER = Object.keys(VENUES);

const M = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const glowM = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) });

export function buildVenue(id, q) {
  const root = new THREE.Group(), updates = [];
  const env = { id, root, cheer: 0, background: new THREE.Color('#070b14'), fog: null, exposure: 1, envIntensity: 0.5 };
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (x, y, z, w, h, d, m, sh) => { const b = add(new THREE.BoxGeometry(w, h, d), m, x, y, z); if (sh) b.castShadow = b.receiveShadow = true; return b; };
  // Large ground surfaces draw after whatever stands on them, so hidden pixels are never shaded.
  const floor = (m, size = 60) => { const f = add(new THREE.PlaneGeometry(size, size), m); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.renderOrder = 0.8; return f; };
  const lights = ({ sky = '#cfe0ff', ground = '#26303f', hemi = 0.9, key = 2.2, kc = '#fff6e8', pos = [2.2, 7, 2.5], fill = 0.5 }) => {
    root.add(new THREE.HemisphereLight(sky, ground, hemi));
    const d = new THREE.DirectionalLight(kc, key); d.position.set(...pos);
    if (q.shadow) {
      d.castShadow = true; d.shadow.mapSize.set(q.shadow, q.shadow); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.012; d.shadow.radius = 3;
      Object.assign(d.shadow.camera, { left: -3.6, right: 3.6, top: 4.4, bottom: -4.4, near: 1, far: 16 });
    }
    root.add(d, d.target);
    const f = new THREE.DirectionalLight('#9fc4ff', fill); f.position.set(-4, 4, -5); root.add(f);
  };
  /** Low advertising surrounds around the court. */
  const surrounds = (cols, rx = 4.2, rz = 6.6) => {
    const texts = ['ULTIMATE PING PONG', 'SPIN · SPEED · CONTROL', 'CHAMPIONS TOUR', 'PLAY BOLD'];
    const mats = texts.map((t, i) => new THREE.MeshStandardMaterial({ map: T.board(tr(t), cols[i % cols.length], '#ffffff'), roughness: 0.6 }));
    const g = new THREE.BoxGeometry(2, 0.7, 0.05); let k = 0;
    const put = (x, z, ry) => { const m = add(g, mats[k++ % 4], x, 0.35, z); m.rotation.y = ry; m.receiveShadow = true; };
    for (let x = -rx + 1.1; x < rx; x += 2.05) { put(x, -rz, 0); }
    for (let z = -rz + 1.1; z < rz; z += 2.05) { put(-rx, z, Math.PI / 2); put(rx, z, -Math.PI / 2); }
  };
  /** Instanced audience split in 3 groups that bob out of phase: only six draw calls. */
  const crowd = (seats, palette) => {
    const n = Math.min(seats.length, q.crowd), step = seats.length / n, groups = [[], [], []];
    for (let i = 0; i < n; i++) groups[i % 3].push(seats[Math.floor(i * step)]);
    const seg = q.crowd > 900 ? 8 : 5;
    const limb = (r, l, x, y, z, rx = 0, rz = 0) => { const g = new THREE.CapsuleGeometry(r, l, 2, seg); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; }, trunk = limb(0.15, 0.26, 0, 0.02, 0); trunk.scale(1.2, 1, 0.8);
    const bodyG = mergeGeometries([trunk, limb(0.05, 0.25, -0.21, 0, 0.05, -0.5, -0.12), limb(0.05, 0.25, 0.21, 0, 0.05, -0.5, 0.12)]), legG = mergeGeometries([limb(0.07, 0.3, -0.09, -0.2, 0.17, Math.PI / 2), limb(0.07, 0.3, 0.09, -0.2, 0.17, Math.PI / 2), limb(0.055, 0.28, -0.09, -0.4, 0.35), limb(0.055, 0.28, 0.09, -0.4, 0.35)]), headG = mergeGeometries([new THREE.SphereGeometry(0.105, seg + 2, seg + 1).scale(0.9, 1.15, 1), new THREE.CylinderGeometry(0.045, 0.05, 0.1, seg).translate(0, -0.13, 0)]), hairG = new THREE.SphereGeometry(0.112, seg + 2, seg, 0, Math.PI * 2, 0, 1.55).rotateX(-0.45).scale(0.94, 1.18, 1.04);
    const L = (map) => new THREE.MeshLambertMaterial({ map }), bm = L(S.cloth().map), hm = L(null), hr = L(null), hairs = ['#17110d', '#2b1c12', '#4a2f1a', '#0e0e10', '#7a5a34', '#8f8a86'], o = new THREE.Object3D(), c = new THREE.Color();
    const skins = ['#f0c8a0', '#d9a066', '#8d5a34', '#ffdbb4', '#5c3a21'];
    const meshes = groups.map((gr, gi) => {
      const b = new THREE.InstancedMesh(bodyG, bm, gr.length), h = new THREE.InstancedMesh(headG, hm, gr.length), a = new THREE.InstancedMesh(hairG, hr, gr.length), l = new THREE.InstancedMesh(legG, bm, gr.length);
      gr.forEach((s, i) => {
        o.position.set(s[0] + (Math.random() - 0.5) * 0.12, s[1] + 0.27, s[2]); o.scale.setScalar(0.9 + Math.random() * 0.2); o.rotation.y = Math.atan2(-s[0], -s[2]) + (Math.random() - 0.5) * 0.4; o.updateMatrix(); b.setMatrixAt(i, o.matrix); l.setMatrixAt(i, o.matrix); l.setColorAt(i, c.set(['#1b2233', '#26211d', '#2d3646', '#3a3a3c'][(i * 3 + gi) % 4]));
        o.position.y += 0.44 * o.scale.x; o.updateMatrix(); h.setMatrixAt(i, o.matrix); a.setMatrixAt(i, o.matrix); a.setColorAt(i, c.set(hairs[(i * 11 + gi) % 6]));
        b.setColorAt(i, c.set(palette[(i * 7 + gi) % palette.length]).multiplyScalar(0.3 + Math.random() * 0.35)); h.setColorAt(i, c.set(skins[(i * 5 + gi) % 5]));
      });
      const g = new THREE.Group(); g.add(b, h, a, l); root.add(g); return g;
    });
    updates.push((dt, t) => { const k = env.cheer; meshes.forEach((g, i) => { g.position.y = Math.abs(Math.sin(t * (2 + k * 6) + i * 2.1)) * (0.008 + k * (seats.length > 40 ? 0.15 : 0.05)); }); });
  };
  const stands = (rows, x0, z0, m, { sides = true, back = true, rise = 0.42 } = {}) => {
    const seats = [];
    for (let r = 0; r < rows; r++) {
      const y = 0.5 + r * rise, dx = x0 + r * 0.85, dz = z0 + r * 0.85;
      if (sides) for (const s of [-1, 1]) { box(s * dx, y - rise / 2, 0, 0.85, rise, dz * 2, m); for (let z = -dz + 0.4; z < dz - 0.3; z += 0.62) seats.push([s * dx, y, z]); }
      if (back) { box(0, y - rise / 2, -dz, dx * 2, rise, 0.85, m); for (let x = -dx + 0.4; x < dx; x += 0.62) seats.push([x, y, -dz]); }
    }
    return seats;
  };
  const rig = (y, color, zs = [-3, 0, 3], w = 5) => { for (const z of zs) { box(0, y, z, w, 0.09, 0.32, glowM(color, 5)); box(0, y + 0.1, z, w + 0.2, 0.12, 0.42, M('#10151f')); } };
  const halo = (x, y, z, s, c, op = 0.7) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); sp.position.set(x, y, z); sp.scale.setScalar(s); root.add(sp); return sp; };
  /** Big in-venue scoreboard fed by env.setScore(). */
  const jumbotron = (x, y, z, w) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    box(x, y, z - 0.08, w + 0.2, w * 0.375 + 0.2, 0.12, M('#0b0f18')); add(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshBasicMaterial({ map: tx }), x, y, z);
    env.setScore = ({ names = ['PLAYER', 'RIVAL'], points = [0, 0], games = [0, 0], server = 0 } = {}) => {
      g.fillStyle = '#081226'; g.fillRect(0, 0, 512, 192); g.font = '800 40px "Segoe UI",Arial'; g.textBaseline = 'middle';
      [0, 1].forEach((i) => { const yy = 52 + i * 88; g.fillStyle = i ? '#ff8a2b' : '#3aa0ff'; g.fillRect(0, yy - 38, 10, 76); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText((server === i ? '● ' : '') + tr(names[i]).slice(0, 12), 26, yy, 290); g.fillStyle = '#9db4d6'; g.textAlign = 'center'; g.fillText(games[i], 352, yy); g.fillStyle = '#fff'; g.font = '900 66px "Segoe UI",Arial'; g.fillText(points[i], 446, yy); g.font = '800 40px "Segoe UI",Arial'; });
      tx.needsUpdate = true;
    };
    env.setScore();
  };

  /** Soft contact shadow under the table, for the corner darkening a direct light cannot give. */
  const shade = (k = 0.3) => { const m = add(new THREE.PlaneGeometry(3.4, 4.4), new THREE.MeshBasicMaterial({ map: T.blob(), color: '#000', transparent: true, opacity: k * 1.6, depthWrite: false }), 0, 0.008); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; };
  /** Light shafts hanging in the arena haze. */
  const shafts = (at, color) => { if (q.shadow) for (const [x, z] of at) { const g = new THREE.CylinderGeometry(0.25, 1.5, 6.4, 24, 1, true), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 vUv; varying float f; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); f = pow(abs(dot(n, normalize(p.xyz))), 2.5); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; varying vec2 vUv; varying float f; void main(){ gl_FragColor = vec4(c * f * vUv.y * vUv.y * .085, 1.); }' }); const s = add(g, m, x * 1.35, 3.4, z); s.rotation.z = Math.sign(x) * -0.12; s.renderOrder = 3; } };
  const leafy = (c) => { const m = S.foliage(); m.color.set(c); return m; };
  /** Lumpy tree crown. */
  const crown = (d) => { const g = new THREE.IcosahedronGeometry(1.1, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1) + 0.07 * Math.sin(x * 11 + z * 13) * Math.sin(y * 12); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
  const skyDome = () => { const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: new THREE.Vector3(-0.35, 0.3, -1).normalize() } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 sun; varying vec3 d; void main(){ vec3 v = normalize(d); float h = max(v.y, 0.), s = max(dot(v, sun), 0.); vec3 c = mix(vec3(.6, .76, .92), vec3(.1, .32, .78), pow(h, .55)); c = mix(c, vec3(1., .74, .46), pow(s, 6.) * .45 * (1. - h)); c += vec3(1., .86, .62) * (pow(s, 90.) * .5 + pow(s, 1500.) * 6.); gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n }'.replace('; #include', ';\n#include') }); add(new THREE.SphereGeometry(90, 32, 20), m).renderOrder = 0.9; };
  if (id === 'club' || id === 'hall' || id === 'outdoor') shade(id === 'outdoor' ? 0.34 : 0.28);

  if (id === 'stadium') {
    env.background.set('#060a14'); env.fog = new THREE.Fog('#060a14', 14, 34);
    floor(S.concrete('stadium', '#1b2536', [16, 16], 0.35)); const court = add(new THREE.PlaneGeometry(8.6, 13.4), S.vinyl('red', '#93323a'), 0, 0.004); court.rotation.x = -Math.PI / 2; court.receiveShadow = true; court.renderOrder = 0.7;
    lights({ hemi: 0.5, key: 3, fill: 0.9 }); shade(0.22); shafts([[-3.4, -4], [3.4, -4], [-3.4, 3], [3.4, 3]], '#dbe8ff'); surrounds(['#123a86', '#8c1a24']); env.exposure = 1.25; env.look = { warm: [1.03, 1, 0.96], cool: [0.93, 0.99, 1.09], vig: 0.42, bloom: 0.36 };
    crowd(stands(8, 6, 8.4, S.concrete('stand', '#27324a', [6, 1], 0.6)), ['#2f6fe0', '#e33d3d', '#f2f2f2', '#ffb02e', '#26a269', '#8a4bd6']);
    rig(6.6, '#eaf3ff'); for (const x of [-7, 7]) for (const z of [-8, -2, 4]) halo(x, 7.6, z, 3.2, '#cfe2ff', 0.5); jumbotron(0, 5.6, -11, 4.6);
  } else if (id === 'arena') {
    env.background.set('#0a0618'); env.fog = new THREE.Fog('#0a0618', 16, 40);
    floor(S.concrete('arena', '#241a44', [14, 14], 0.16)); const court = add(new THREE.PlaneGeometry(9, 14), S.vinyl('arena', '#23447a'), 0, 0.004); court.rotation.x = -Math.PI / 2; court.receiveShadow = true; court.renderOrder = 0.7;
    lights({ sky: '#d9d2ff', ground: '#2a1c4a', hemi: 0.5, key: 3, fill: 1.2 }); shade(0.24); shafts([[-3.6, -4.4], [3.6, -4.4], [-3.6, 0], [3.6, 0], [-3.6, 4], [3.6, 4]], '#ffe7c4'); surrounds(['#5a1fb0', '#b0661f']); env.exposure = 1.2; env.look = { warm: [1.05, 1, 0.94], cool: [0.95, 0.96, 1.12], vig: 0.44, bloom: 0.42 };
    crowd(stands(11, 6.2, 8.8, S.concrete('arenastand', '#2b2050', [6, 1], 0.6), { rise: 0.48 }), ['#ffcf3f', '#8d5bff', '#ffffff', '#ff5b8a', '#3ec6ff']);
    rig(7.4, '#fff2d8', [-4, -1.3, 1.3, 4], 6.5); jumbotron(0, 7.2, -14, 6);
    const strips = [0, 1, 2].map((i) => { const m = glowM(['#ffb52e', '#8d5bff', '#2ec5ff'][i], 1.4); for (const s of [-1, 1]) box(s * (5.75 + i * 2.6), 0.62 + i * 1.45, 0, 0.05, 0.12, 18 + i * 4, m); return m; });
    const beams = []; for (let i = 0; i < 6; i++) { const b = add(new THREE.ConeGeometry(1.1, 9, 18, 1, true), new THREE.MeshBasicMaterial({ color: i % 2 ? '#8d5bff' : '#ffb52e', transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), (i % 2 ? 1 : -1) * (5 + (i >> 1)), 5.5, -7 + (i >> 1) * 3); beams.push(b); }
    updates.push((dt, t) => { beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.5 + i) * 0.35; }); strips.forEach((m, i) => m.color.setHSL((0.1 + i * 0.3 + t * 0.02) % 1, 0.9, 0.5 + env.cheer * 0.2)); });
  } else if (id === 'club') {
    env.background.set('#141a24');
    floor(S.vinyl('club', '#1f5a60', [9, 9]), 30); env.exposure = 1.15; env.look = { warm: [1.03, 1, 0.96], cool: [0.95, 1, 1.05], vig: 0.3, bloom: 0.22 }; lights({ hemi: 0.8, key: 2.4, sky: '#e6f1ff', ground: '#3b4a4d' });
    const wall = S.plaster('club', '#cfd3d6'), dark = S.concrete('clubdark', '#3a4552', [4, 1.4], 0.6); for (const z of [-8.5, 8.6]) box(0, 2.4, z, 18, 4.8, 0.2, wall); for (const s of [-1, 1]) box(s * 7.5, 2.4, 0, 0.2, 4.8, 18, s < 0 ? dark : wall);
    box(0, 4.85, 0, 18, 0.1, 18, M('#1b222c')); box(0, 0.5, -8.36, 18, 1, 0.06, S.boards('clubpanel', '#7a5636', '#5b3d25', [6, 0.5], 0.45));
    const sky = T.tex('city', 1024, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb3ee'); gr.addColorStop(1, '#e8d8c4'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 42; i++) { const bh = 40 + Math.random() * 130, x = i * 25; g.fillStyle = `hsl(215,25%,${30 + Math.random() * 25}%)`; g.fillRect(x, h - bh, 23, bh); g.fillStyle = 'rgba(255,225,150,.55)'; g.globalAlpha = 0.8; for (let y = h - bh + 6; y < h; y += 7) for (let k = 0; k < 5; k++) if (Math.random() < 0.42) g.fillRect(x + 2 + k * 4, y, 2, 3); g.globalAlpha = 1; const s = g.createLinearGradient(x, 0, x + 23, 0); s.addColorStop(0, 'rgba(255,220,180,.28)'); s.addColorStop(1, 'rgba(10,16,34,.4)'); g.fillStyle = s; g.fillRect(x, h - bh, 23, bh); } const fog = g.createLinearGradient(0, h * 0.45, 0, h); fog.addColorStop(0, 'rgba(240,214,190,0)'); fog.addColorStop(1, 'rgba(240,214,190,.6)'); g.fillStyle = fog; g.fillRect(0, 0, w, h); });
    add(new THREE.PlaneGeometry(12, 2.6), new THREE.MeshBasicMaterial({ map: sky }), 0, 2.7, -8.38); for (let i = 0; i < 7; i++) box(-6 + i * 2, 2.7, -8.34, 0.08, 2.7, 0.08, dark); for (const y of [1.4, 4]) box(0, y, -8.34, 12.1, 0.08, 0.08, dark);
    rig(4.7, '#ffffff', [-5, -2, 1, 4], 3.4); surrounds(['#0f6f78', '#2c3e50'], 3.9, 6.2);
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.position.set(i % 2 ? 6.6 : -6.6, 0, -7 + (i >> 1) * 2.4); add(new THREE.CylinderGeometry(0.22, 0.17, 0.45, 12), M('#eee'), 0, 0.22, 0, p); for (let k = 0; k < 9; k++) { const l = add(new THREE.SphereGeometry(0.3, 7, 6), M(k % 2 ? '#2f8f4a' : '#3da85c'), Math.cos(k) * 0.22, 0.85 + (k % 4) * 0.2, Math.sin(k) * 0.22, p); l.scale.set(0.5, 1, 0.5); l.material = leafy(k % 2 ? '#3f9a50' : '#5cb56a'); } root.add(p); }
    crowd(Array.from({ length: 14 }, (_, i) => [-5.6 + i * 0.86, 0.35, -7.5]), ['#3c6', '#39f', '#f93', '#eee']); box(0, 0.33, -7.5, 12, 0.08, 0.5, M('#a8763e')); jumbotron(-5, 3.5, -8.1, 1.9);
  } else if (id === 'hall') {
    env.background.set('#1b1510');
    floor(S.boards('hall', '#c08a4e', '#99642f', [17, 17], 0.24), 34); env.exposure = 1.1; env.look = { warm: [1.05, 1, 0.93], cool: [0.98, 0.99, 1.02], vig: 0.34, bloom: 0.24 }; lights({ hemi: 0.75, key: 2.4, sky: '#fff1dc', ground: '#5a4430', kc: '#fff0d8' });
    const brick = S.bricks('hall', '#9a4b34', '#a89c8c', [6, 2.2]);
    for (const z of [-9.5, 9.6]) box(0, 2.6, z, 20, 5.2, 0.2, brick); for (const s of [-1, 1]) box(s * 9, 2.6, 0, 0.2, 5.2, 20, S.plaster('hall', '#ddd0b8', [6, 2]));
    for (let i = 0; i < 6; i++) box(0, 5, -8 + i * 3, 18, 0.25, 0.2, S.boards('beam', '#7a5230', '#5d3b20', [1, 6], 0.55)); rig(4.75, '#fff3dc', [-6, -3, 0, 3], 2.6);
    const t = createTable(); for (const [x, z] of [[-5.6, -3.4], [5.6, -3.4], [-5.6, 1.6], [5.6, 1.6]]) { const c = t.clone(); c.position.set(x, 0, z); root.add(c); }
    const banner = (x, s, b) => add(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshStandardMaterial({ map: T.board(tr(s), b, '#ffffff'), roughness: 0.9 }), x, 3.7, -9.38); banner(-4.4, 'TRAIN HARD', '#a83232'); banner(0, 'CHAMPIONS START HERE', '#1f4e8c'); banner(4.4, 'NEVER GIVE UP', '#2c7a45');
    for (let i = 0; i < 9; i++) { box(-4 + i, 0.24, -8.9, 0.5, 0.48, 0.5, M(['#c33', '#36c', '#dc3'][i % 3]), true); }
    crowd([[-2, 0.4, -8.7], [-1, 0.4, -8.7], [1, 0.4, -8.7], [3, 0.4, -8.7]], ['#fff', '#36c']); jumbotron(7, 3.6, -9.3, 2.2);
  } else {
    env.background.set('#8ec9f5'); env.fog = new THREE.Fog('#bfe0f7', 26, 75); env.envIntensity = 0.4;
    floor(S.grass([110, 110]), 160); env.look = { warm: [1.05, 1.005, 0.93], cool: [0.95, 1, 1.05], vig: 0.26, bloom: 0.2, sat: 1 }; skyDome(); const pad = add(new THREE.PlaneGeometry(9, 13), S.acrylic('park', '#a8563a'), 0, 0.006); pad.rotation.x = -Math.PI / 2; pad.receiveShadow = true; pad.renderOrder = 0.7;
    lights({ sky: '#cfeaff', ground: '#6e9a57', hemi: 0.6, key: 3.4, kc: '#ffe2b0', pos: [4, 7.5, 3], fill: 0.35 });
    // Trees with real LOD levels.
    const trunk = new THREE.CylinderGeometry(0.13, 0.2, 1.7, 7), leaf = [crown(4), crown(3), crown(2)], tm = S.concrete('bark', '#6b4a2c', [1, 3], 0.8), lm = ['#5f9a3c', '#7bb04a', '#4a8538'].map(leafy);
    const n = q.crowd > 900 ? 46 : q.crowd > 300 ? 30 : 16;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 1.35 + Math.PI * 0.83, r = 11 + ((i * 37) % 17), lod = new THREE.LOD(); [0, 16, 26].forEach((d, k) => { const g = new THREE.Group(); add(trunk, tm, 0, 0.85, 0, g); [[0, 2.5, 0, 1], [0.6, 2.1, 0.2, 0.7], [-0.6, 2.2, -0.2, 0.75], [0.1, 3.2, 0, 0.75]].slice(0, 4 - k).forEach(([x, y, z, s], j) => add(leaf[k], lm[(i + j) % 3], x, y, z, g).scale.setScalar(s)); lod.addLevel(g, d); }); lod.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 1); lod.scale.setScalar(0.9 + ((i * 13) % 7) / 9); root.add(lod); }
    for (let i = 0; i < 8; i++) { const h = add(new THREE.SphereGeometry(14, 18, 10), M(i % 2 ? '#7fb573' : '#6aa565', 1), -52 + i * 15, -8.5, -46 - (i % 3) * 5); h.scale.y = 0.95; }
    const clouds = []; for (let i = 0; i < 7; i++) { const c = halo(-34 + i * 12, 15 + (i % 3) * 3, -48, 15, '#ffffff', 0.85); c.material.blending = THREE.NormalBlending; c.material.fog = false; c.scale.y = 5; clouds.push(c); }
    updates.push((dt) => clouds.forEach((c) => { c.position.x += dt * 0.25; if (c.position.x > 48) c.position.x = -48; }));
    for (const x of [-4, 0, 4]) { box(x, 0.42, -7.3, 2.6, 0.07, 0.45, S.boards('bench', '#a8743f', '#8a5a2e', [0.6, 2], 0.5), true); for (const s of [-1, 1]) box(x + s, 0.2, -7.3, 0.08, 0.4, 0.4, M('#444')); }
    crowd([-4.8, -4, -3.2, -0.7, 0.4, 3.4, 4.3].map((x) => [x, 0.45, -7.3]), ['#ff6b4a', '#fff', '#4a90ff', '#ffd24a']); jumbotron(-3.4, 2.3, -9, 2); for (const s of [-1, 1]) box(-3.4 + s * 0.8, 0.9, -9.1, 0.1, 1.9, 0.1, M('#444'));
  }
  env.update = (dt, t) => { env.cheer *= Math.exp(-dt * 0.9); for (const u of updates) u(dt, t); };
  return env;
}
