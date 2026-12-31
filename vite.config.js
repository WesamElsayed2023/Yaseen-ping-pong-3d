import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';

/** Emits sw.js with a precache list of every built file, versioned by content hash. */
const serviceWorker = () => ({
  name: 'upp-sw', apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', './manifest.webmanifest', './models/yassin.glb', ...['icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].map((f) => `./icons/${f}`), ...Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html').map((f) => `./${f}`)];
    const h = createHash('sha1'); for (const f of Object.keys(bundle).sort()) h.update(f).update(String(bundle[f].code ?? bundle[f].source ?? ''));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE='upp3d-${h.digest('hex').slice(0, 10)}',FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('upp3d-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
if(r.mode==='navigate'){e.respondWith(fetch(r).then(s=>{if(s.ok){const c=s.clone();e.waitUntil(caches.open(CACHE).then(k=>k.put('./',c)))}return s}).catch(()=>caches.match('./',{ignoreVary:true})));return}
e.respondWith(caches.match(r,{ignoreVary:true}).then(m=>m||fetch(r)))});
` });
  },
});
export default defineConfig({
  base: './', // relative paths: works from any folder, GitHub Pages or a native wrapper
  plugins: [serviceWorker()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } } },
});
