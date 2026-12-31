/**
 * Phone and tablet check with real touch events: drives an installed Edge or Chrome (its own temporary profile) through
 * the DevTools protocol. Needs `npm run dev` running. Usage: npm run test:mobile [-- folder-for-screenshots]
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_ = process.env.GAME_URL || 'http://localhost:5173/', out = process.argv[2], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const exe = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
if (!exe) throw new Error('No Chrome or Edge found; set BROWSER_PATH'); if (out) mkdirSync(out, { recursive: true });
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const DEVICES = [['small Android', 360, 640, 2, AND], ['iPhone SE', 375, 667, 2, IOS], ['iPhone', 390, 844, 3, IOS], ['Android', 412, 915, 2.6, AND], ['small phone, landscape', 667, 375, 2, IOS], ['iPhone, landscape', 844, 390, 3, IOS], ['Android, landscape', 915, 412, 2.6, AND], ['iPad mini', 744, 1133, 2, IOS], ['tablet', 820, 1180, 2, AND], ['tablet, landscape', 1180, 820, 2, AND], ['iPad, landscape', 1024, 768, 2, IOS]];

const port = 9333, br = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pp-'))}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let fails = 0;
try {
  let list; for (let i = 0; i < 40 && !list; i++) { await wait(250); list = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const wanted = new Map(), errors = []; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wanted.get(d.id)?.(d); wanted.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r) => { wanted.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || expression); return r.result?.result?.value; };
  const fingers = (type, ...p) => send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y, i = 0]) => ({ x, y, id: i })) });
  const tap = async (x, y) => { await fingers('touchStart', [x, y]); await fingers('touchEnd'); };
  const drag = async (x, y, X, Y, n = 8) => { await fingers('touchStart', [x, y]); for (let i = 1; i <= n; i++) { await fingers('touchMove', [x + ((X - x) * i) / n, y + ((Y - y) * i) / n]); await wait(16); } await fingers('touchEnd'); };
  const box = (s) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e||!e.offsetWidth)return null;const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2}})()`);
  const until = async (js, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) if (await ev(js)) return true; return false; };
  await send('Runtime.enable'); await send('Page.enable');
  for (const [name, w, h, dpr, ua] of DEVICES) {
    errors.length = 0; const bad = [], ok = (v, t) => { if (!v) bad.push(t); };
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await send('Emulation.setUserAgentOverride', { userAgent: ua });
    await send('Page.navigate', { url: URL_ }); ok(await until("!!window.app&&!document.querySelector('#splash')", 40000), 'did not start'); if (bad.length) { console.log('FAIL', name, errors, await ev('document.body.innerText.slice(0,300)')); fails++; continue; }
    const shot = async (k) => { if (out) writeFileSync(join(out, `${w}x${h}-${k}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
    await shot('menu');
    // Menus: finger scrolling and tapping through.
    await ev("app.show('settings')"); await wait(300); const m = await box('main.scroll'); await drag(m.cx + m.w * 0.3, m.y + m.h * 0.8, m.cx + m.w * 0.3, m.y + m.h * 0.2); await wait(300); ok(await ev("document.querySelector('main.scroll').scrollTop>40"), 'settings do not scroll');
    await ev("app.show('main')"); await wait(300); const play = await box('[data-act=play]'); await tap(play.cx, play.cy); await wait(500); if (await ev("!!document.querySelector('.veil')")) { await shot('help'); await ev("document.querySelector('.veil .btns .btn').scrollIntoView()"); const k = await box('.veil .btns .btn'); await tap(k.cx, k.cy); }
    ok(await until("app.game.running&&!app.game.demo&&app.input.active", 20000), 'Play tap did not start a match');
    ok(await ev("document.body.classList.contains('touch')"), 'touch controls not shown'); ok(await until("app.audio.ctx?.state==='running'", 4000), `sound not started (${await ev('app.audio.ctx?.state')})`);
    // Serve panel: sliders, strip and serve button. The server is forced to be the player.
    ok(await until("app.game.myServe&&app.game.sim.canServe(0)||(app.game.sim.phase==='rally'&&false)", 30000), 'no player serve'); await wait(200); await shot('serve');
    for (const k of ['power', 'aimX']) { const s = await box(`[data-s=${k}]`); if (!s) { ok(0, `${k} slider hidden`); continue; } const g = `app.game.serve.${k}`; const f = await ev(`(()=>{const e=document.querySelector('[data-s=${k}]');return (e.value-e.min)/(e.max-e.min)})()`), rtl = await ev(`getComputedStyle(document.querySelector('[data-s=${k}]')).direction==='rtl'`), at = (v) => s.x + 9 + (s.w - 18) * (rtl ? 1 - v : v), v0 = await ev(g); await drag(at(f), s.cy, at(0.92), s.cy); const v1 = await ev(g); ok(Math.abs(v1 - v0) > 0.1, `${k} slider does not follow the finger (${v0} > ${v1})`); }
    const c = await box('.chips.spins'); if (!c) { await shot('lost'); throw new Error(`serve panel vanished: ${bad} ${await ev('JSON.stringify([app.game.sim.phase,app.game.paused,app.game.running,app.game.myServe,app.input.scheme])')}`); } await ev("document.querySelector('.chips.spins').scrollLeft=0"); await drag(c.x + 40, c.cy, c.x + c.w - 20, c.cy); await wait(200); ok(await ev("(e=>e.scrollWidth<=e.clientWidth+2||Math.abs(e.scrollLeft)>20)(document.querySelector('.chips.spins'))"), 'spin strip does not scroll');
    await ev('app.game.setServe({aimX:0,power:.5})'); const go = await box('.go'); ok(go && go.y + go.h <= h, 'serve button off screen'); await tap(go.cx, go.cy); ok(await until("app.game.sim.phase==='toss'", 3000), 'serve button did not toss'); await wait(520); await tap(w / 2, h * 0.45); ok(await until("app.game.sim.phase==='rally'", 1500), 'tap did not strike the serve'); await wait(300); await shot('rally');
    // Joystick with one finger while another taps a shot button.
    const j = await box('#joy'), b = await box('.a-forehand'); ok(j && b, 'controls hidden');
    if (j && b) { await fingers('touchStart', [j.cx, j.cy, 1]); await fingers('touchMove', [j.cx + 45, j.cy, 1]); await ev("window.__h=0;app.input.on('hit',()=>window.__h++)"); await fingers('touchStart', [j.cx + 45, j.cy, 1], [b.cx, b.cy, 2]); await wait(40); ok(await ev('app.input.joy.x>.7'), 'joystick'); ok(await ev('window.__h===1'), 'button with the joystick held'); await fingers('touchEnd'); await wait(40); ok(await ev('app.input.joy.x===0'), 'joystick stuck'); }
    // Swipe up = topspin, then live play using taps timed from the game's own ball path.
    await ev("app.input.on('hit',e=>window.__g=e.gesture)"); await drag(w * 0.5, h * 0.5, w * 0.5, h * 0.5 - 90, 4); ok((await ev('window.__g')) === 'Topspin', 'swipe up'); await ev('app.input.joy.x=0');
    const s0 = await ev('app.game.sim.athletes[0].stats?.returns||0'); let best = 0;
    for (const t = Date.now(); Date.now() - t < 14000; await wait(15)) { const q = JSON.parse(await ev("(()=>{const g=app.game,s=g.sim;if(!s)return '{}';const i=s.phase==='rally'&&s.path?.side===1&&!s.athletes[0].swing?s.intercept(0):null;return JSON.stringify({hits:s.ref.hits,serve:g.myServe&&s.canServe(0),toss:s.phase==='toss'&&s.server!==1&&g.sim.serverIdx===0,due:i?i.t-s.world.time:9})})()")); best = Math.max(best, q.hits || 0); if (q.serve) { const e = await box('.go'); if (e) { await tap(e.cx, e.cy); await wait(500); await tap(w / 2, h * 0.45); } } else if (q.due < 0.13) { await tap(w / 2, h * 0.45); await wait(120); } }
    ok(best >= 3, `no rally by touch (longest ${best})`); void s0;
    const fps = await ev('Math.round(app.stage.fps)'), pause = await box('[data-a=pause]'); await tap(pause.cx, pause.cy); ok(await until("app.game.paused&&!!document.querySelector('.veil')", 1500), 'pause button'); await shot('pause');
    if (errors.length) bad.push(...errors); fails += bad.length; console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name} ${w}x${h}  rally ${best}, ${fps} fps, quality ${await ev('app.stage.qid')}${bad.map((x) => `\n       - ${x}`).join('')}`);
  }
  ws.close();
} finally { br.kill(); }
process.exitCode = fails ? 1 : 0;
