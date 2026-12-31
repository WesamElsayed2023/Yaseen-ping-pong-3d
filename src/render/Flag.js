/** Waving flag on a pole beside the court, readable from the player's side and from behind. */
import * as THREE from 'three';

export const FLAG_TEXT = 'ياسين وسام';
const W = 1.9, H = 1.12, NX = 26, NY = 10;
/** Behind the opponent, clear of the on-screen buttons and inside the frame on upright phones. */
const SPOT = [1.2, -4.3], SIZE = 0.82;
function texture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 604; const g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#0d2f73'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff8a2b'; g.fillRect(0, 0, w, 58); g.fillRect(0, h - 58, w, 58); g.fillStyle = '#fff'; g.fillRect(0, 58, w, 10); g.fillRect(0, h - 68, w, 10);
  // The browser shapes and joins the Arabic letters; direction keeps the word order right to left.
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 260; const font = () => { g.font = `800 ${size}px "Segoe UI","Noto Sans Arabic","Geeza Pro",Tahoma,Arial,sans-serif`; }; font(); while (g.measureText(FLAG_TEXT).width > w * 0.86 && size > 60) { size -= 6; font(); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(FLAG_TEXT, w / 2 + 5, h / 2 + 3); g.fillStyle = '#fff'; g.fillText(FLAG_TEXT, w / 2, h / 2 - 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function createFlag() {
  const root = new THREE.Group(), [x, z] = SPOT; root.position.set(x, 0, z); root.scale.setScalar(SIZE); root.name = 'flag'; const map = texture();
  const metal = new THREE.MeshStandardMaterial({ color: '#cfd6e0', roughness: 0.3, metalness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: '#ffc23d', roughness: 0.3, metalness: 0.6 });
  const add = (geo, mat, y, px = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, y, 0); m.castShadow = true; root.add(m); return m; };
  add(new THREE.CylinderGeometry(0.022, 0.026, 3, 12), metal, 1.5); add(new THREE.SphereGeometry(0.05, 14, 10), gold, 3.03); add(new THREE.CylinderGeometry(0.2, 0.25, 0.07, 24), metal, 0.035);
  const geo = new THREE.PlaneGeometry(W, H, NX, NY); geo.translate(W / 2 + 0.02, 0, 0); const back = geo.clone(), uv = back.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const cloth = (g, side) => { const m = add(g, new THREE.MeshStandardMaterial({ map, roughness: 0.85, side, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 }), 2.36); m.frustumCulled = false; return m; };
  cloth(geo, THREE.FrontSide); cloth(back, THREE.BackSide); const base = geo.attributes.position.array.slice();
  return { root, update(t) {
    const p = geo.attributes.position, b = back.attributes.position;
    for (let i = 0; i < p.count; i++) { const x0 = base[i * 3], y0 = base[i * 3 + 1], k = x0 / W, zz = (Math.sin(x0 * 4.2 - t * 4.4 + y0 * 0.9) * 0.085 + Math.sin(x0 * 7.5 - t * 6.3) * 0.022) * k; p.setXYZ(i, x0 - 0.03 * k * k, y0 - 0.05 * k * k + zz * 0.12, zz); b.setXYZ(i, x0 - 0.03 * k * k, y0 - 0.05 * k * k + zz * 0.12, zz); }
    p.needsUpdate = b.needsUpdate = true; geo.computeVertexNormals(); back.attributes.normal.array.set(geo.attributes.normal.array); back.attributes.normal.needsUpdate = true;
  }, dispose() { root.removeFromParent(); map.dispose(); root.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); } };
}
