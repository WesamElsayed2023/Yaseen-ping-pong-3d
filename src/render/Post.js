/** Film-style finishing on Medium and High: HDR render (multisampled on High, FXAA on Medium), soft bloom on lamps and screens, colour grade, vignette and grain. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 0.3 }, sat: { value: 0.96 }, warm: { value: new THREE.Vector3(1, 1, 1) }, cool: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vig, sat; uniform vec3 warm, cool; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, sat); c *= mix(cool, warm, smoothstep(.12, .75, l)); c = mix(c, c * c * (3. - 2. * c), .1);
      vec2 d = vUv - .5; c *= 1. - vig * smoothstep(.22, .85, dot(d, d) * 2.1); c += (h(vUv + fract(time)) - .5) * .014; gl_FragColor = vec4(c, 1.); }`,
};
export class Post {
  constructor(renderer, scene, cam, high) {
    this.div = high ? 2 : 4;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: high ? 4 : 0 }); this.c = new EffectComposer(renderer, rt); this.c.addPass(new RenderPass(scene, cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.55, 1.15); this.c.addPass(this.bloom); this.c.addPass(new OutputPass()); if (!high) this.c.addPass((this.fxaa = new FXAAPass())); this.grade = new ShaderPass(Grade); this.c.addPass(this.grade);
  }
  look({ warm = [1.02, 1, 0.97], cool = [0.96, 1, 1.05], vig = 0.3, bloom = 0.3, sat = 0.96 } = {}) { const u = this.grade.uniforms; u.warm.value.set(...warm); u.cool.value.set(...cool); u.vig.value = vig; u.sat.value = sat; this.bloom.strength = bloom; }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.bloom.setSize((w * pr) / this.div, (h * pr) / this.div); }
  render(t) { this.grade.uniforms.time.value = t % 10; this.c.render(); }
  dispose() { this.bloom.dispose(); this.fxaa?.dispose(); this.grade.dispose(); this.c.dispose(); }
}
