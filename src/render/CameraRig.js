/** Match camera: predefined angles, automatic framing for any aspect ratio, touch orbit / pinch, shake. */
import * as THREE from 'three';

export const CAMERAS = {
  competitive: { name: 'Competitive', pos: [0, 3.05, 4.7], at: [0, 0.68, -0.25], follow: 0.22 },
  close: { name: 'Close', pos: [0, 2.05, 3.75], at: [0, 0.85, -0.6], follow: 0.6 },
  high: { name: 'High', pos: [0, 4.2, 4.1], at: [0, 0.6, -0.1], follow: 0.12 },
  broadcast: { name: 'Broadcast', pos: [2.6, 2.7, 5], at: [0, 0.75, -0.1], follow: 0.15 },
  free: { name: 'Free', pos: [0, 2.8, 4.8], at: [0, 0.72, -0.2], follow: 0 },
};
export const CAMERA_ORDER = Object.keys(CAMERAS);

export class CameraRig {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(46, 1, 0.05, 160); this.mode = 'competitive'; this.x = 0; this.shake = 0; this.yaw = 0; this.pitch = 0; this.zoom = 1;
    this.pos = new THREE.Vector3(0, 2.6, 5); this.at = new THREE.Vector3(0, 0.7, 0); this.t = 0; this.shakeOn = true;
  }
  resize(w, h) { this.aspect = w / h; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); }
  set(mode) { this.mode = CAMERAS[mode] ? mode : 'competitive'; this.yaw = this.pitch = 0; this.zoom = 1; }
  orbit(dx, dy) { this.yaw = THREE.MathUtils.clamp(this.yaw - dx * 0.005, -1.2, 1.2); this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, -0.25, 0.7); }
  pinch(k) { this.zoom = THREE.MathUtils.clamp(this.zoom / k, 0.7, 1.7); }
  kick(k) { if (this.shakeOn) this.shake = Math.min(1, this.shake + k); }

  update(dt, playerX = 0) {
    this.t += dt; const c = CAMERAS[this.mode], a = this.aspect || 1.7, cam = this.cam;
    const fov = a < 0.8 ? 58 : a < 1.35 ? 52 : 44; if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.x += (playerX * c.follow - this.x) * (1 - Math.exp(-dt * 4));
    const at = V1.set(c.at[0] + this.x * 0.5, c.at[1], c.at[2]), off = V2.set(...c.pos).sub(V3.set(...c.at));
    // Back off until the near end of the table (plus reach) fits horizontally.
    const need = (a < 1 ? 1.02 : 1.3) / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * a), have = c.pos[2] - 1.37;
    if (need > have) { off.multiplyScalar(1 + (need - have) / off.length()); if (a < 1) off.y += 0.5; }
    off.multiplyScalar(this.zoom); S.setFromVector3(off); S.theta += this.yaw; S.phi = THREE.MathUtils.clamp(S.phi - this.pitch, 0.15, 1.5); off.setFromSpherical(S);
    this.pos.lerp(off.add(at).add(V3.set(this.x * 0.5, 0, 0)), 1 - Math.exp(-dt * 7)); this.at.lerp(at, 1 - Math.exp(-dt * 7));
    this.shake *= Math.exp(-dt * 9); const s = this.shake * 0.035;
    cam.position.set(this.pos.x + Math.sin(this.t * 71) * s, this.pos.y + Math.cos(this.t * 83) * s, this.pos.z); cam.lookAt(this.at);
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), S = new THREE.Spherical();
