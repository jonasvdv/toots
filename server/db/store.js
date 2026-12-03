'use strict';
/**
 * Toots — piece storage in SQLite, using Node's built-in node:sqlite (Node 22.13+).
 *
 *   const { openStore } = require('./db/store');
 *   const store = openStore('data/toots.db');   // or ':memory:'
 *   store.put('abc123', { abc: 'X:1\nT:…', inst: 26, swing: true });
 */
const fs = require('fs');
const path = require('path');

let DatabaseSync = null;
try {
  // node:sqlite prints an ExperimentalWarning on some Node versions; that is harmless.
  ({ DatabaseSync } = require('node:sqlite'));
} catch (e) { /* older Node: openStore() throws a clear error */ }

const MAX_ABC = 256 * 1024;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Value of an ABC header field such as T: or M: (first occurrence). */
function header(abc, key) {
  const m = abc.match(new RegExp('^' + key + ':\\s*(.*)$', 'm'));
  return m ? m[1].trim() : '';
}

/** Check and normalise a piece from a request body. Throws {status:400} on bad input. */
function validate(data, { partial = false } = {}) {
  const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
  if (!data || typeof data !== 'object') throw bad('Body must be a JSON object or ABC text.');
  const out = {};
  if (data.abc !== undefined || !partial) {
    if (typeof data.abc !== 'string' || !data.abc.trim()) throw bad('"abc" is required and must be non-empty text.');
    if (Buffer.byteLength(data.abc) > MAX_ABC) throw bad('"abc" is larger than 256 KB.');
    out.abc = data.abc.replace(/\r\n?/g, '\n');
  }
  if (data.inst !== undefined) {
    const n = Number(data.inst);
    if (!Number.isInteger(n) || n < 0 || n > 127) throw bad('"inst" must be a General MIDI program number, 0–127.');
    out.inst = n;
  }
  if (data.swing !== undefined) out.swing = !!data.swing;
  return out;
}

function openStore(file) {
  if (!DatabaseSync) throw new Error('node:sqlite is not available; Toots needs Node 22.13 or newer for its database.');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
  db.exec(`CREATE TABLE IF NOT EXISTS pieces (
    id      TEXT PRIMARY KEY,
    title   TEXT NOT NULL,
    abc     TEXT NOT NULL,
    inst    INTEGER NOT NULL DEFAULT 26,
    swing   INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL,
    updated INTEGER NOT NULL
  )`);

  const q = {
    list: db.prepare('SELECT * FROM pieces ORDER BY updated DESC'),
    get: db.prepare('SELECT * FROM pieces WHERE id = ?'),
    insert: db.prepare('INSERT INTO pieces (id, title, abc, inst, swing, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    update: db.prepare('UPDATE pieces SET title = ?, abc = ?, inst = ?, swing = ?, updated = ? WHERE id = ?'),
    remove: db.prepare('DELETE FROM pieces WHERE id = ?'),
  };

  const titleOf = (abc) => header(abc, 'T') || 'Zonder titel';

  /** Row → API object. The ABC text itself is left out unless asked for. */
  function shape(r, withAbc = true) {
    if (!r) return null;
    const p = {
      id: r.id,
      title: r.title,
      meter: header(r.abc, 'M') || null,
      tempo: header(r.abc, 'Q') || null,
      key: header(r.abc, 'K').replace(/\b(clef|octave|transpose|middle|stafflines)=\S+/g, '').trim() || null,
      inst: r.inst,
      swing: !!r.swing,
      created: r.created,
      updated: r.updated,
    };
    if (withAbc) p.abc = r.abc;
    return p;
  }

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  return {
    list({ withAbc = false } = {}) {
      return q.list.all().map((r) => shape(r, withAbc));
    },
    get(id) {
      return shape(q.get.get(id));
    },
    /** Create with a server-made id. */
    create(data) {
      const p = validate(data);
      const id = newId();
      const now = Date.now();
      q.insert.run(id, titleOf(p.abc), p.abc, p.inst ?? 26, p.swing ? 1 : 0, now, now);
      return this.get(id);
    },
    /** Create or replace under a client-chosen id. Returns { piece, created }. */
    put(id, data) {
      if (!ID_RE.test(id)) throw Object.assign(new Error('Invalid id: use 1–64 letters, digits, - or _.'), { status: 400 });
      const old = q.get.get(id);
      const p = validate(data, { partial: !!old });
      const now = Date.now();
      if (old) {
        const abc = p.abc ?? old.abc;
        q.update.run(titleOf(abc), abc, p.inst ?? old.inst, (p.swing ?? !!old.swing) ? 1 : 0, now, id);
        return { piece: this.get(id), created: false };
      }
      q.insert.run(id, titleOf(p.abc), p.abc, p.inst ?? 26, p.swing ? 1 : 0, now, now);
      return { piece: this.get(id), created: true };
    },
    remove(id) {
      return q.remove.run(id).changes > 0;
    },
    close() {
      db.close();
    },
  };
}

module.exports = { openStore, validate, header, available: !!DatabaseSync };
