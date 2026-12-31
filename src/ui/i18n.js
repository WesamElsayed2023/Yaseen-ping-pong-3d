/**
 * Interface language. The code is written in English; when Arabic is chosen every text node and label is translated as
 * it enters the page (before it is painted), and the page switches to right-to-left.
 */
import { AR, RULES } from './ar.js';

let lang = 'ar'; export const missing = new Set();
const latin = /[A-Za-z]{2,}/, one = (s) => {
  if (AR.has(s)) return AR.get(s);
  for (const [re, f] of RULES) { const m = s.match(re); if (m) return f(part, ...m.slice(1)); }
  return null;
};
/** Translates a phrase, or each side of a " · " / " + " / ", " list. */
function part(s) {
  const r = one(s); if (r !== null) return r;
  for (const [sep, out] of [[' · ', ' · '], [' + ', ' + ']]) if (s.includes(sep)) return s.split(sep).map((x) => part(x.trim())).join(out);
  if (latin.test(s) && !/[\u0600-\u06ff]/.test(s)) missing.add(s); return s;
}
export const getLang = () => lang;
export function tr(text) {
  if (lang !== 'ar') return text; const s = String(text), core = s.trim(); if (!latin.test(core)) return s;
  // Leading or trailing dots separate pieces that come from neighbouring elements.
  const m = core.match(/^(· )?(.*?)( ·)?$/s); return s.slice(0, s.indexOf(core)) + (m[1] || '') + part(m[2].replace(/\s+/g, ' ')) + (m[3] || '') + s.slice(s.indexOf(core) + core.length);
}
const ATTR = ['aria-label', 'title', 'alt', 'placeholder'], SKIP = /^(SCRIPT|STYLE|NOSCRIPT)$/;
const text = (n) => { const p = n.parentElement; if (!p || SKIP.test(p.tagName) || p.closest('[data-raw]')) return; const v = tr(n.data); if (v !== n.data) n.data = v; };
const attrs = (e) => { for (const a of ATTR) { const v = e.getAttribute(a); if (v) { const t = tr(v); if (t !== v) e.setAttribute(a, t); } } };
function walk(n) { if (n.nodeType === 3) return text(n); if (n.nodeType !== 1) return; attrs(n); for (const e of n.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) attrs(e); const w = document.createTreeWalker(n, 4); while (w.nextNode()) text(w.currentNode); }
/** Starts watching the page. Changing the language later reloads it, so nothing is left half translated. */
export function startI18n(l) {
  lang = l === 'en' ? 'en' : 'ar'; const h = document.documentElement; h.lang = lang; h.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = lang === 'ar' ? 'بينج بونج 3D' : 'Ultimate Ping Pong 3D'; if (lang !== 'ar') return;
  walk(document.body); new MutationObserver((L) => { for (const m of L) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'attributes') attrs(m.target); else text(m.target); } }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
