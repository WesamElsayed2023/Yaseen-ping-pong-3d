/**
 * Save-data abstraction. The game only talks to SaveManager; adapters implement {load(key), save(key, value), remove(key)}.
 * A cloud adapter (Supabase etc.) can be added next to these two - none exists yet, so saves stay on this device.
 */
const PREFIX = 'upp3d:';
export class LocalStorageAdapter {
  async load(k) { try { return JSON.parse(localStorage.getItem(PREFIX + k)); } catch { return null; } }
  async save(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch { return false; } }
  async remove(k) { try { localStorage.removeItem(PREFIX + k); } catch { /* storage unavailable */ } }
}
export class IndexedDBAdapter {
  open() {
    return (this.db ??= new Promise((res, rej) => {
      const r = indexedDB.open('upp3d', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    }));
  }
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); });
  }
  async load(k) { try { return (await this.tx('readonly', (s) => s.get(k))) ?? null; } catch { return null; } }
  async save(k, v) { try { await this.tx('readwrite', (s) => s.put(v, k)); return true; } catch { return false; } }
  async remove(k) { try { await this.tx('readwrite', (s) => s.delete(k)); } catch { /* storage unavailable */ } }
}
export class SaveManager {
  constructor(light = new LocalStorageAdapter(), heavy = new IndexedDBAdapter()) { this.light = light; this.heavy = heavy; this.queue = Promise.resolve(); }
  /** Profile is written to both stores; the newest valid copy wins, so losing one store never loses progress. */
  async loadProfile() { const [a, b] = await Promise.all([this.light.load('profile'), this.heavy.load('profile')]); return !a ? b : !b ? a : a.savedAt >= b.savedAt ? a : b; }
  saveProfile(p) { p.savedAt = Date.now(); const c = structuredClone(p); this.light.save('profile', c); return (this.queue = this.queue.then(() => this.heavy.save('profile', c))); }
  loadSettings() { return this.light.load('settings'); }
  saveSettings(s) { return this.light.save('settings', s); }
  saveMatch(m) { return m ? this.light.save('match', m) : this.light.remove('match'); }
  loadMatch() { return this.light.load('match'); }
  async addHistory(entry) { const h = (await this.heavy.load('history')) || []; h.unshift(entry); return this.heavy.save('history', h.slice(0, 50)); }
  async history() { return (await this.heavy.load('history')) || []; }
  async wipe() { for (const k of ['profile', 'match']) { await this.light.remove(k); await this.heavy.remove(k); } await this.heavy.remove('history'); }
}
