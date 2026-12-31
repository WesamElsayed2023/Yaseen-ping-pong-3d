/** 3D racket assembled from the equipped wood and rubbers. Local axes: +z forehand side, +y blade tip. */
import * as THREE from 'three';
import { tex } from './textures.js';

const outline = (k = 1) => {
  const s = new THREE.Shape(), r = 0.0785 * k;
  s.moveTo(-0.03 * k, -r * 0.98); s.bezierCurveTo(-r * 1.12, -r * 0.72, -r * 1.12, r * 0.98, 0, r * 1.02);
  s.bezierCurveTo(r * 1.12, r * 0.98, r * 1.12, -r * 0.72, 0.03 * k, -r * 0.98); s.closePath();
  return s;
};
const slab = (k, d, z, m) => { const g = new THREE.ExtrudeGeometry(outline(k), { depth: d, bevelEnabled: false, curveSegments: 20 }); const o = new THREE.Mesh(g, m); o.position.z = z; o.castShadow = true; return o; };

const pips = () => tex('pips', 64, 64, (g) => { g.fillStyle = '#7f7f7f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.fill(); }, { repeat: [130, 130], srgb: false });

function rubberMat(rub) {
  const pip = rub.kind === 'long' || rub.kind === 'short';
  return new THREE.MeshPhysicalMaterial({
    color: rub.color || '#c3121f', roughness: rub.kind === 'anti' ? 0.85 : pip ? 0.7 : 0.3, clearcoat: rub.kind === 'inverted' ? 0.55 : 0,
    clearcoatRoughness: 0.28, bumpMap: pip ? pips() : null, bumpScale: pip ? 2 : 0,
  });
}
export function createRacket({ wood, fh, bh }) {
  const g = new THREE.Group(); g.name = 'racket';
  const wm = new THREE.MeshStandardMaterial({ color: wood.color || '#c99b62', roughness: 0.6 });
  g.add(slab(1, 0.006, -0.003, wm));
  if (wood.ply) g.add(slab(1.004, 0.0016, -0.0008, new THREE.MeshStandardMaterial({ color: wood.ply, metalness: 0.4, roughness: 0.4 })));
  const sponge = (c) => new THREE.MeshStandardMaterial({ color: c || '#f3c14b', roughness: 0.95 });
  g.add(slab(0.985, 0.002, 0.003, sponge(fh.sponge)), slab(0.985, 0.0018, 0.005, rubberMat(fh)));
  g.add(slab(0.985, 0.002, -0.005, sponge(bh.sponge)), slab(0.985, 0.0018, -0.0068, rubberMat({ ...bh, color: bh.backColor || '#15161a' })));
  // Flared handle.
  const pts = [[0.0125, -0.17], [0.0165, -0.168], [0.0155, -0.15], [0.0125, -0.11], [0.0125, -0.082], [0.0135, -0.068]].map((p) => new THREE.Vector2(...p));
  const h = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshStandardMaterial({ color: wood.handle || '#7a4a22', roughness: 0.55 }));
  h.scale.z = 0.78; h.castShadow = true; g.add(h);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.085, 0.0222), new THREE.MeshStandardMaterial({ color: wood.stripe || '#ffffff', roughness: 0.5 }));
  stripe.position.y = -0.12; g.add(stripe);
  g.userData.key = JSON.stringify([wood.id, fh.id, bh.id]);
  return g;
}
