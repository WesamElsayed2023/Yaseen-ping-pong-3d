import * as THREE from 'three';
import { TABLE } from '../core/constants.js';
import { tableTop, netTex } from './textures.js';
import { tableGrain } from './surfaces.js';

/** Regulation table: 2.74 x 1.525 x 0.76 m with a 15.25 cm net. */
export function createTable() {
  const g = new THREE.Group(); g.name = 'table';
  const W = TABLE.halfW * 2, L = TABLE.halfL * 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(W, TABLE.thick, L), [
    ...Array(2).fill(new THREE.MeshStandardMaterial({ color: '#e9eef5', roughness: 0.6 })),
    new THREE.MeshPhysicalMaterial({ map: tableTop(), ...tableGrain(), roughness: tableGrain().roughnessMap ? 1 : 0.42, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.6 }),
    new THREE.MeshStandardMaterial({ color: '#0b2c55' }),
    ...Array(2).fill(new THREE.MeshStandardMaterial({ color: '#e9eef5', roughness: 0.6 })),
  ]);
  top.position.y = TABLE.y - TABLE.thick / 2; top.castShadow = top.receiveShadow = true; g.add(top);

  const steel = new THREE.MeshStandardMaterial({ color: '#1b2430', metalness: 0.75, roughness: 0.38 });
  const accent = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.5, metalness: 0.2 });
  const box = (x, y, z, w, h, d, m = steel) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  for (const s of [-1, 1]) {
    box(s * 0.7, 0.695, 0, 0.03, 0.07, 2.5); box(0, 0.695, s * 1.24, 1.42, 0.07, 0.03);
    for (const x of [-0.6, 0.6]) {
      const leg = box(x, 0.36, s * 0.72, 0.055, 0.7, 0.055); leg.rotation.x = s * 0.16;
      box(x, 0.03, s * 0.78, 0.07, 0.05, 0.14, accent);
    }
    box(0, 0.24, s * 0.74, 1.2, 0.04, 0.04);
  }
  box(0, 0.5, 0, 1.1, 0.05, 0.3); box(0, 0.36, 0, 0.9, 0.04, 1.4);

  const nw = TABLE.netHalfW * 2;
  const net = new THREE.Mesh(new THREE.PlaneGeometry(nw, TABLE.netH - 0.012), new THREE.MeshStandardMaterial({ map: netTex(), transparent: true, side: THREE.DoubleSide, alphaTest: 0.08, color: '#c9d6e6', roughness: 0.9 }));
  net.position.y = TABLE.y + (TABLE.netH - 0.012) / 2; g.add(net);
  const tape = box(0, TABLE.y + TABLE.netH - 0.006, 0, nw, 0.013, 0.005, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }));
  for (const s of [-1, 1]) { box(s * TABLE.netHalfW, TABLE.y + 0.065, 0, 0.014, 0.185, 0.02); box(s * (TABLE.halfW + 0.07), TABLE.y - 0.03, 0, 0.16, 0.03, 0.05); }

  let shake = 0;
  g.userData.hitNet = (k) => { shake = Math.min(1, k * 0.25); };
  g.userData.update = (dt, t) => {
    if (shake < 0.002) return;
    shake *= Math.exp(-dt * 7); net.rotation.x = Math.sin(t * 42) * shake * 0.35; net.position.z = tape.position.z = Math.sin(t * 42) * shake * 0.015;
  };
  return g;
}
