import './ui/style.css';
import { Stage } from './render/Stage.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { InputManager } from './input/InputManager.js';
import { SaveManager } from './data/Storage.js';
import { defaultSettings } from './data/settings.js';
import { migrate } from './data/Profile.js';
import { loadHero } from './render/HeroModel.js';
import { startI18n } from './ui/i18n.js';
import { App } from './ui/App.js';

async function start() {
  const saves = new SaveManager(), [profile, stored, match] = await Promise.all([saves.loadProfile(), saves.loadSettings(), saves.loadMatch()]);
  const base = defaultSettings(), settings = { ...base, ...(stored || {}), bindings: { ...base.bindings, ...(stored?.bindings || {}) } }; startI18n(settings.lang); await loadHero();
  const canvas = document.getElementById('gl'), stage = new Stage(canvas);
  stage.setQuality(settings.quality === 'auto' ? stage.recommended : settings.quality);
  if (!stored && matchMedia('(pointer: coarse)').matches) { settings.assist = 'standard'; settings.timing = 'relaxed'; settings.pace = 0.95; }
  const input = new InputManager(canvas, settings), app = new App({ stage, audio: new AudioEngine(settings), input, saves, settings, profile: migrate(profile) });
  if (match?.score && match.opponent) app.saved = match;
  if (import.meta.env.DEV) window.app = app;
  app.boot(); const s = document.getElementById('splash'); s.style.opacity = 0; setTimeout(() => s.remove(), 500);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Offline mode unavailable', e));
}
start().catch((e) => {
  console.error(e); const s = document.getElementById('splash');
  if (s) s.innerHTML = `<b>تعذّر تشغيل اللعبة · Could not start</b><span>${/webgl/i.test(e.message) ? 'هذا الجهاز أو المتصفح لا يدعم WebGL. This device or browser does not support WebGL.' : 'أعد تحميل الصفحة. Please reload the page.'}</span>`;
});
