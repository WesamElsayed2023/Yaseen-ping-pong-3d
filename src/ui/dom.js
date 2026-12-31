export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const bar = (label, v, cmp) => `<div class="stat"><span>${label}</span><i><b style="width:${v}%"></b>${cmp !== undefined && cmp !== v ? `<em style="inset-inline-start:${Math.min(cmp, v)}%;width:${Math.abs(v - cmp)}%" class="${v > cmp ? 'up' : 'dn'}"></em>` : ''}</i><u>${v}${cmp !== undefined && cmp !== v ? `<small class="${v > cmp ? 'up' : 'dn'}">${v > cmp ? '+' : ''}${v - cmp}</small>` : ''}</u></div>`;
export const opts = (list, val) => list.map(([v, n]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const P = {
  play: 'M7 4l13 8-13 8z', bolt: 'M13 2L4 14h6l-1 8 9-12h-6z', path: 'M4 20l5-7 4 4 7-12M15 5h5v5', cup: 'M7 3h10v5a5 5 0 01-10 0zM7 5H3v1a4 4 0 004 4M17 5h4v1a4 4 0 01-4 4M12 13v5M8 21h8M9 18h6', target: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', shop: 'M4 8h16l-1 12H5zM8 8a4 4 0 018 0', lab: 'M14 3a7 7 0 015 11l-4 3-8-8 3-4a7 7 0 014-2zM9 15l-6 6', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-5 4-7 8-7s8 2 8 7', medal: 'M12 9a6 6 0 100 12 6 6 0 000-12zM8 10L5 3h5l2 5 2-5h5l-3 7', gear: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  back: 'M15 5l-7 7 7 7', pause: 'M8 5v14M16 5v14', sound: 'M4 9v6h4l5 5V4L8 9zM17 8a6 6 0 010 8', mute: 'M4 9v6h4l5 5V4L8 9zM17 9l5 6M22 9l-5 6', cam: 'M4 7h11v10H4zM15 11l6-4v10l-6-4', gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-6-1-5-5-2-4 1 0 2 2 2 4zM12 7c6-1 5-5 2-4-1 0-2 2-2 4z', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', help: 'M9 9a3 3 0 115 2c-1 1-2 1.500-2 3M12 18v.1',
};
export const icon = (n) => `<svg viewBox="0 0 24 24" fill="${n === 'play' || n === 'bolt' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const coin = '<span class="coin" aria-label="coins"></span>';
