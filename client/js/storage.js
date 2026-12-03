/* Where the library lives, best first:
   1. your Claude account (when Toots runs as a Claude artifact): private, on all your devices;
   2. the Toots server's SQLite database (when served by npm start), via /api/pieces;
   3. this browser (localStorage), which is also the cache for 1 and 2. */
import { state } from './state.js';
import { setStore, storeMsg } from './messages.js';

const LIB = 'abc-oefenspeler-lib';
let db = null, uid = null, server = false;

export function loadCache() { try { state.mine = JSON.parse(localStorage.getItem(LIB) || '[]'); } catch (e) { state.mine = []; } }
const cacheLocal = () => { try { localStorage.setItem(LIB, JSON.stringify(state.mine)); } catch (e) { /* full or private mode */ } };
const col = () => db.collection('data/users/' + uid);
const apiUrl = (id) => 'api/pieces' + (id ? '/' + encodeURIComponent(id) : '');

/** Save one piece (already in state.mine) wherever the library lives. */
export async function persist(p) {
  cacheLocal();
  if (db && uid) {
    try { await col().doc(p.id).set({ abc: p.abc, inst: p.inst, swing: !!p.swing, updated: p.updated }); }
    catch (e) { storeMsg('Opslaan in je account mislukte; het stuk staat wel in deze browser.'); }
  } else if (server) {
    try {
      const r = await fetch(apiUrl(p.id), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ abc: p.abc, inst: p.inst, swing: !!p.swing }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    } catch (e) { storeMsg('Opslaan op de server mislukte (' + (e.message || e) + '); het stuk staat wel in deze browser.'); }
  }
}

export async function removePiece(p) {
  state.mine = state.mine.filter((x) => x.id !== p.id);
  cacheLocal();
  if (db && uid) { try { await col().doc(p.id).delete(); } catch (e) { /* stays gone locally */ } }
  else if (server) { try { await fetch(apiUrl(p.id), { method: 'DELETE' }); } catch (e) { storeMsg('Verwijderen op de server mislukte.'); } }
}

/** Find the best place for the library and load it. onChange runs whenever the library changed from outside. */
export async function initStorage(onChange) {
  const t = setTimeout(() => setStore('Opgeslagen in deze browser.'), 10000);
  try {
    db = window.claude && await window.claude.use('db');
    const user = db && await window.claude.use('user');
    uid = user && await user.id();
    if (!db || !uid) { clearTimeout(t); if (!(await useServer(onChange))) setStore('Opgeslagen in deze browser.'); return; }
    col().onSnapshot((snap) => {
      clearTimeout(t);
      const docs = (snap && (snap.docs || snap)) || [];
      const list = Array.from(docs).map((d) => {
        const v = typeof d.data === 'function' ? d.data() : (d.data || d);
        return { id: d.id || v.id, abc: String(v.abc || ''), inst: +v.inst || 26, swing: !!v.swing, updated: +v.updated || 0 };
      }).filter((p) => p.id && p.abc);
      const ids = new Set(list.map((p) => p.id));
      const localOnly = state.mine.filter((p) => !ids.has(p.id));
      state.mine = [...list, ...localOnly];
      cacheLocal();
      localOnly.forEach(persist);
      setStore('Opgeslagen in je account, ook op je andere apparaten.');
      onChange();
    }, () => { clearTimeout(t); setStore('Opgeslagen in deze browser.'); });
  } catch (e) {
    clearTimeout(t);
    if (!(await useServer(onChange))) setStore('Opgeslagen in deze browser.');
  }
}

/* Served by npm start: the library lives in the server's SQLite database. The first time, pieces that
   were only in this browser are copied up; after that the server is the source of truth. */
async function useServer(onChange) {
  try {
    const r = await fetch(apiUrl() + '?include=abc', { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return false;
    const list = await r.json();
    if (!Array.isArray(list)) return false;
    server = true;
    const fromServer = list.map((v) => ({ id: v.id, abc: String(v.abc || ''), inst: Number.isInteger(v.inst) ? v.inst : 26, swing: !!v.swing, updated: +v.updated || 0 })).filter((p) => p.abc);
    let synced = false;
    try { synced = localStorage.getItem('toots-server-synced') === '1'; } catch (e) { /* treat as first time */ }
    const ids = new Set(fromServer.map((p) => p.id));
    const localOnly = synced ? [] : state.mine.filter((p) => !ids.has(p.id));
    state.mine = [...fromServer, ...localOnly];
    cacheLocal();
    for (const p of localOnly) await persist(p);
    try { localStorage.setItem('toots-server-synced', '1'); } catch (e) { /* try again next time */ }
    setStore('Opgeslagen op de Toots-server.');
    onChange();
    return true;
  } catch (e) { return false; }
}
