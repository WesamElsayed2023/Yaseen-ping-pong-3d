/**
 * Manual / scripted browser checks. In the dev server console: await import('/tests/browser-helpers.js')
 *  audit()          lists overlapping, off-screen or too-small controls on the current screen
 *  tick(cond, n)    fast-forwards the running match with a well-timed bot until cond(sim) is true, then freezes it
 */
window.errs = []; addEventListener('error', (e) => errs.push(e.message));
window.audit = () => {
  const vis = (e) => e.offsetParent !== null && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden';
  const root = document.querySelector('.veil') || document.querySelector('#hud:not([hidden])') || document.querySelector('#ui'), B = [...root.querySelectorAll('button,.joy,.sb,.info,.drill,.wallet,select')].filter(vis);
  const name = (b) => `${b.className || b.textContent.trim()}`.slice(0, 18), inScroll = (b) => b.closest('.scroll,.serve,.menu');
  const small = B.filter((b) => /BUTTON|SELECT/.test(b.tagName) && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => `${name(b)} ${b.offsetWidth}x${b.offsetHeight}`), overlap = [];
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (a.contains(b) || b.contains(a) || (inScroll(a) !== inScroll(b) && root.id !== 'hud')) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w <= 2 || h <= 2) continue;
    if ([a, b].every((e) => getComputedStyle(e).borderRadius === '50%') && Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) >= (p.width + q.width) / 2 - 1) continue;
    overlap.push(`${name(a)} & ${name(b)} ${Math.round(w)}x${Math.round(h)}`);
  }
  const off = B.filter((b) => !inScroll(b) && !b.closest('.chips')).filter((b) => { const r = b.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map(name);
  return JSON.stringify({ view: `${innerWidth}x${innerHeight}`, scheme: app.input.scheme, small, overlap, off, hscroll: document.documentElement.scrollWidth > innerWidth, errs });
};
window.tick = (cond, n = 4000, cmd = { tap: true, power: 0.45 }) => {
  const g = app.game; g.paused = false; app.closeModal(); app.input.active = true;
  while (n-- && g.running && !cond(g.sim)) { const s = g.sim; if (g.myServe && s.canServe(0)) g.serveAction(); if (s.phase === 'rally' && s.path?.side === 1 && !s.athletes[0].swing) { const i = s.intercept(0); if (i && i.t - s.world.time < 0.2) app.input.emit('hit', { ...cmd }); } g.update(1 / 60); g.stage.rig.update(1 / 60, s.athletes[0].pos.x); g.stage.fx.update(1 / 60); }
  g.paused = true; return `${g.sim?.phase} hits ${g.sim?.ref.hits} score ${g.sim?.score.points}`;
};
/** Synthetic touch: await touch(el, [[x,y],[x,y]...], {id, ms}). Checks handler logic; it is not a substitute for a real phone. */
Element.prototype.setPointerCapture = function () {};
window.wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.pt = (el, type, x, y, id = 11) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, isPrimary: id === 11 }));
window.touch = async (el, path, { id = 11, hold = 0 } = {}) => { pt(el, 'pointerdown', ...path[0], id); if (hold) await wait(hold); for (const p of path.slice(1)) { pt(el, 'pointermove', ...p, id); await wait(12); } pt(el, 'pointerup', ...path.at(-1), id); };
/** Freeze the match and look at the player from any side: view(dx, y, dz). */
window.view = (dx, y, dz, ty = 1.05) => { const st = app.stage, m = app.game.sim.athletes[0].pos; st.rig.update = () => {}; st.rig.cam.position.set(m.x + dx, y, m.z + dz); st.rig.cam.lookAt(m.x, ty, m.z); st.models[0].setOpacity(1); document.querySelector('#hud').style.visibility = 'hidden'; };
/** Audits every menu screen plus the serve panel and a rally at the current size; also lists text with no Arabic. */
window.auditAll = async () => {
  const { missing } = await import('/src/ui/i18n.js'), bad = [], chk = async (n) => { await wait(60); const a = JSON.parse(audit()); if (a.small.length || a.overlap.length || a.off.length || a.hscroll || a.errs.length) bad.push(n + JSON.stringify({ small: a.small, overlap: a.overlap, off: a.off, h: a.hscroll, errs: a.errs })); };
  if (!app.game.demo) app.toMenu(); for (const s of ['main', 'quick', 'career', 'tournament', 'practice', 'shop', 'lab', 'profile', 'customize', 'achievements', 'settings']) { app.show(s); await chk(s); }
  for (const t of ['Rubbers', 'Clothing', 'Accessories']) { app.shopTab = t; app.show('shop'); await chk(t); } app.shopTab = 'Woods';
  app.a_daily(); await chk('daily'); app.closeModal(); app.a_help(); await chk('help'); app.closeModal();
  app.launch({ mode: 'quick', opponent: { style: 'allround', difficulty: 'medium', seed: 9 }, bestOf: 3, venue: 'club' }); tick((s) => s.phase === 'preServe' && s.serverIdx === 0, 9000); tick(() => false, 2); await chk('serve'); tick((s) => s.phase === 'rally' && s.ref.hits > 2); await chk('rally');
  app.game.paused = false; app.pause(); await chk('pause'); app.closeModal(); return `${innerWidth}x${innerHeight} bad: ${bad.join('; ')} missing: ${[...missing].join(' | ')}`;
};
