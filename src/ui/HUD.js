/** In-match interface: scoreboard, feedback, serve panel, touch controls, control guide. */
import { $, $$, esc, icon } from './dom.js';
import { SERVE_SPINS, SPINS, TECHNIQUES, TECHNIQUE_ORDER } from '../gameplay/shots.js';

const key = (c) => (c || '').replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'R-Shift').replace('ControlLeft', 'Ctrl').replace('Arrow', '');
export class HUD {
  constructor(root, app) {
    this.el = root; this.app = app;
    root.innerHTML = `
    <div class="sb" id="sb"><div class="row" data-p="0"><i></i><b class="nm"></b><span class="gm"></span><span class="pt">0</span></div><div class="row" data-p="1"><i></i><b class="nm"></b><span class="gm"></span><span class="pt">0</span></div><div class="meta"></div></div>
    <div class="drill" id="drill" hidden></div>
    <div class="topbtns"><button class="ib" data-a="cam" aria-label="Change camera">${icon('cam')}</button><button class="ib" data-a="mute" aria-label="Mute">${icon('sound')}</button><button class="ib" data-a="pause" aria-label="Pause">${icon('pause')}</button></div>
    <div class="info"><div class="spd"><b>0</b> km/h</div><div class="ral">Rally <b>0</b></div><div class="spn"><i></i><span>–</span><em><u></u></em></div></div>
    <div class="qual" id="qual"></div><div class="banner" id="banner"><b></b><span></span></div>
    <div class="sel kb"><button data-a="shot"><small>Shot <kbd data-k="shot"></kbd></small><b id="s-shot">Auto</b></button><button data-a="spin"><small>Spin <kbd data-k="spin"></kbd></small><b id="s-spin">Natural</b></button><div class="nrg"><small>Special <kbd data-k="special"></kbd></small><i><u></u></i></div></div>
    <div class="guide kb" id="guide"></div>
    <section class="serve" id="serve" hidden aria-label="Serve options"><h3>Your serve</h3>
      <div class="chips spins" aria-label="Spin">${SERVE_SPINS.map((s) => `<button data-spin="${s}" style="--c:${SPINS[s].color}"><i></i>${s === 'natural' ? 'Regular' : SPINS[s].name}</button>`).join('')}</div>
      <div class="chips tech" aria-label="Technique">${TECHNIQUE_ORDER.map((t) => `<button data-tech="${t}" title="${TECHNIQUES[t].desc}">${TECHNIQUES[t].name}</button>`).join('')}</div>
      <div class="sl">${[['intensity', 'Spin', 0, 1], ['power', 'Power', 0, 1], ['aimX', 'Direction', -1, 1], ['depth', 'Depth', -1, 1], ['angle', 'Racket angle', -45, 45], ['toss', 'Toss height', 0.17, 0.6]].map(([k, n, a, b]) => `<label data-l="${k}"><span>${n}</span><input type="range" data-s="${k}" min="${a}" max="${b}" step="${(b - a) / 50}"></label>`).join('')}</div>
      <button class="go" data-a="serve">SERVE <kbd class="kb" data-k="serve"></kbd></button></section>
    <div class="tossbar" id="tossbar" hidden><span>Strike!</span><i><u></u><em></em></i></div>
    <div class="joy tc" id="joy"><i></i></div>
    <div class="acts tc" id="acts">${[['forehand', 'Forehand', { wing: 'fh' }], ['backhand', 'Backhand', { wing: 'bh' }], ['smash', 'Smash', { shot: 'smash', power: 0.9 }], ['block', 'Block', { shot: 'defensive', power: 0.35 }], ['lob', 'Lob', { shot: 'lob' }], ['special', 'Special', { shot: 'special', power: 0.8 }]].map(([c, n, d]) => `<button class="a-${c}" data-hit='${JSON.stringify(d)}'>${n}</button>`).join('')}</div>
    <div class="spinbtn tc"><button data-a="spin"><small>Spin</small><b id="s-spin2">Natural</b></button></div>
    <div class="charge" id="charge">POWER</div><div class="fps" id="fps" hidden></div>`;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const g = app.game; ({ cam: () => g.cycleCamera(), mute: () => app.toggleMute(), pause: () => app.pause(), shot: () => app.input.emit('cycleShot'), spin: () => app.input.emit('cycleSpin'), serve: () => g.serveAction() })[b.dataset.a]?.(); b.blur(); });
    $('#serve').addEventListener('click', (e) => { const b = e.target.closest('[data-spin],[data-tech]'); if (!b) return; app.game.setServe(b.dataset.spin ? { spin: b.dataset.spin } : { technique: b.dataset.tech }); app.audio.click(); b.blur(); });
    $('#serve').addEventListener('input', (e) => { if (e.target.dataset.s) app.game.setServe({ [e.target.dataset.s]: Number(e.target.value) }); });
    $('#serve').addEventListener('change', (e) => e.target.blur());
    // Shot buttons act on touch-down, not click, so timing is immediate and multi-touch works.
    $('#acts').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-hit]'); if (!b) return; e.preventDefault(); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 130); app.input.emit('hit', { power: 0.55, ...JSON.parse(b.dataset.hit) }); });
    this.joystick($('#joy'));
  }
  joystick(el) {
    let id = null; const k = $('i', el), set = (x, y) => { const j = this.app.input.joy; j.x = x; j.z = y; k.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
    const mv = (e) => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < 0.12) x = y = 0; set(x, y); };
    el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); e.preventDefault(); mv(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (e.pointerId === id) { id = null; set(0, 0); } });
  }
  layout() {
    const s = this.app.settings, touch = this.app.input.scheme === 'touch'; document.body.classList.toggle('touch', touch); document.body.classList.toggle('swapped', s.controlsSwapped); this.el.style.setProperty('--jx', `${s.joyX}px`); this.el.style.setProperty('--jy', `${s.joyY}px`);
    $$('[data-k]', this.el).forEach((k) => { k.textContent = key(s.bindings[k.dataset.k]); }); const b = s.bindings, r = (a, t) => `<span><kbd>${a}</kbd>${t}</span>`;
    $('#guide').hidden = !s.guide || touch; $('#guide').innerHTML = this.app.input.scheme === 'gamepad' ? r('L-stick', 'Move') + r('R-stick', 'Aim') + r('A', 'Hit') + r('B', 'Defend') + r('X', 'Special') + r('Y', 'Serve') + r('RT', 'Power') + r('LB/RB', 'Shot/Spin')
      : r(['up', 'left', 'down', 'right'].map((k) => key(b[k])).join(''), 'Move') + r('Mouse', 'Aim') + r('L-click', 'Hit') + r('R-click', 'Defend') + r(key(b.power), 'Power') + r(key(b.shot), 'Shot') + r(key(b.spin), 'Spin') + r(key(b.serve), 'Serve') + r(key(b.dash), 'Dash') + r(key(b.camera), 'Camera');
    $('#fps').hidden = !s.showFps; this.mute(s.muted);
  }
  show({ names, bestOf, practice, difficulty }) {
    this.el.hidden = false; this.layout(); this.names = names; $$('#sb .nm').forEach((e, i) => { e.textContent = names[i]; }); this.meta = practice ? 'Practice' : `Best of ${bestOf} · ${difficulty}`; $('#sb').hidden = !!practice; $('#drill').hidden = !practice; this.drill = practice; this.spin(null); this.speed(0, 0); this.energy(0.5); this.serveUI(false); $('#banner').className = 'banner'; this.charge(false);
  }
  hide() { this.el.hidden = true; $('#banner').className = 'banner'; clearTimeout(this.bt); }
  score(sim, first, scorer) {
    const s = sim.score; $$('#sb .row').forEach((r, i) => { const p = $('.pt', r); if (p.textContent !== String(s.points[i])) { p.textContent = s.points[i]; if (!first) { p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); } } $('.gm', r).textContent = s.games[i]; r.classList.toggle('srv', s.server === i && s.winner === null); });
    const gp = s.gamePoint, tag = s.winner !== null ? 'Match over' : gp !== null ? `${s.games[gp] + 1 === s.need ? 'Match' : 'Game'} point` : s.deuce ? 'Deuce' : `Game ${s.gameNumber}`; $('#sb .meta').innerHTML = `<b class="${gp !== null || s.deuce ? 'hot' : ''}">${tag}</b> ${esc(this.meta)}`;
    if (scorer !== undefined) { const b = $('#sb'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  }
  practice(u) { $('#drill').innerHTML = `<b>${this.drill.icon} ${this.drill.name}</b><span>Ball ${u.n}/10</span><strong>${u.score}</strong><small>${this.drill.tip}</small>`; if (u.text) this.banner(u.gained ? `+${u.gained}` : 'Miss', u.text, u.gained > 60 ? '#ffcf3f' : u.gained ? '#3aa0ff' : '#ff6a6a', 900); }
  speed(v, r) { $('.spd b', this.el).textContent = Math.round(v * 3.6); $('.ral b', this.el).textContent = r; }
  spin(s) { const e = $('.spn', this.el); e.style.setProperty('--c', s?.color || '#8fa3bf'); $('span', e).textContent = s?.name || '–'; $('u', e).style.width = `${(s?.amount || 0) * 100}%`; }
  shot(n) { $('#s-shot').textContent = n; } spinSel(n, c) { for (const i of ['#s-spin', '#s-spin2']) { $(i).textContent = n; $(i).style.color = c; } }
  energy(v) { $('.nrg u', this.el).style.width = `${v * 100}%`; const r = v >= 1; $('.nrg', this.el).classList.toggle('full', r); const b = $('.a-special', this.el); b.style.setProperty('--e', `${v * 100}%`); b.classList.toggle('full', r); }
  quality(t, c) { const e = $('#qual'); e.textContent = t; e.style.color = c; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  banner(a, b, c, ms) { const e = $('#banner'); $('b', e).textContent = a; $('span', e).textContent = b; e.style.setProperty('--c', c); e.className = 'banner'; void e.offsetWidth; e.className = 'banner on'; clearTimeout(this.bt); this.bt = setTimeout(() => { e.className = 'banner'; }, ms); }
  toast(t) { this.app.toast(t); }
  serveUI(on, cfg) { $('#serve').hidden = !on; $('#tossbar').hidden = true; document.body.classList.toggle('serving', !!on); if (cfg) this.serve(cfg); }
  serve(c) { $$('[data-spin]', this.el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.spin === c.spin)); $$('[data-tech]', this.el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.tech === c.technique)); $$('[data-s]', this.el).forEach((i) => { if (document.activeElement !== i) i.value = c[i.dataset.s]; }); }
  tossing() { $('#serve').hidden = true; $('#tossbar').hidden = false; document.body.classList.remove('serving'); }
  toss(p) { $('#tossbar u').style.width = `${Math.min(100, p * 88)}%`; }
  tossDone() { $('#tossbar').hidden = true; }
  charge(v) { $('#charge').classList.toggle('on', v); } mute(m) { const b = $('[data-a=mute]', this.el); b.innerHTML = icon(m ? 'mute' : 'sound'); b.setAttribute('aria-label', m ? 'Unmute (audio is off)' : 'Mute (audio is on)'); b.classList.toggle('off', m); }
}
export { key };
