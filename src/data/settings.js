export const DEFAULT_BINDINGS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dash: 'Space', shot: 'KeyQ', spin: 'KeyE', power: 'ShiftLeft', serve: 'KeyR', hit: 'KeyJ', defend: 'KeyK', special: 'KeyF', smash: 'KeyG', lob: 'KeyL', forehand: 'KeyZ', backhand: 'KeyX', camera: 'KeyC', pause: 'KeyP', mute: 'KeyM' };
export const BIND_NAMES = { up: 'Move forward', down: 'Move back', left: 'Move left', right: 'Move right', dash: 'Dash', shot: 'Change shot type', spin: 'Change spin', power: 'Power shot (hold)', serve: 'Serve', hit: 'Hit (alternative)', defend: 'Defend (alternative)', special: 'Special shot', smash: 'Smash', lob: 'Lob', forehand: 'Forehand hit', backhand: 'Backhand hit', camera: 'Change camera', pause: 'Pause', mute: 'Mute' };
export const defaultSettings = () => ({
  lang: 'ar', quality: 'auto', adaptive: true, sfx: 0.8, music: 0.45, muted: false, assist: 'standard', timing: 'normal', pace: 1, spinAssist: 0.45, mouseSens: 1, bindings: { ...DEFAULT_BINDINGS }, controls: 'auto', camera: 'competitive',
  shake: true, spinFx: true, trajectory: true, guide: true, ghost: false, joySens: 1, joyX: 0, joyY: 0, swipe: true, swipeSens: 1, vibrate: true, showFps: false, controlsSwapped: false,
});
export const ASSIST = { full: { name: 'Full (auto-move + auto-hit)', move: 1, auto: true }, standard: { name: 'Standard (auto-move)', move: 0.85 }, light: { name: 'Light', move: 0.4 }, off: { name: 'Off (manual)', move: 0 } };
export const TIMING = { relaxed: 1.35, normal: 1, strict: 0.75 };
