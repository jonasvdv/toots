'use strict';
// Run with: npm test   (uses an in-memory database)
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');

const ABC = 'X:1\nT:Toonladder\nM:4/4\nL:1/8\nQ:1/4=90\nK:G clef=treble-8\nG2 A2 B2 c2 |]';

test('pieces API', async (t) => {
  const app = createApp({ db: ':memory:' });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  t.after(() => { server.close(); app.store.close(); });
  const call = async (method, p, body, type = 'application/json') => {
    const r = await fetch(base + p, { method, headers: body === undefined ? {} : { 'Content-Type': type }, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
    return { status: r.status, json, text, headers: r.headers };
  };

  await t.test('starts empty', async () => {
    const r = await call('GET', '/pieces');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, []);
  });

  let id;
  await t.test('POST creates a piece and fills in title, meter, tempo, key', async () => {
    const r = await call('POST', '/pieces', { abc: ABC, inst: 24, swing: true });
    assert.equal(r.status, 201);
    id = r.json.id;
    assert.match(r.headers.get('location'), new RegExp('/api/pieces/' + id + '$'));
    assert.equal(r.json.title, 'Toonladder');
    assert.equal(r.json.meter, '4/4');
    assert.equal(r.json.tempo, '1/4=90');
    assert.equal(r.json.key, 'G');
    assert.equal(r.json.inst, 24);
    assert.equal(r.json.swing, true);
  });

  await t.test('POST also takes plain ABC text', async () => {
    const r = await call('POST', '/pieces?inst=0', ABC.replace('Toonladder', 'Tekst'), 'text/vnd.abc');
    assert.equal(r.status, 201);
    assert.equal(r.json.title, 'Tekst');
    assert.equal(r.json.inst, 0);
  });

  await t.test('list leaves the ABC out unless asked', async () => {
    const r = await call('GET', '/pieces');
    assert.equal(r.json.length, 2);
    assert.equal(r.json[0].abc, undefined);
    const full = await call('GET', '/pieces?include=abc');
    assert.ok(full.json.every((p) => typeof p.abc === 'string'));
  });

  await t.test('GET one, and its raw ABC', async () => {
    const r = await call('GET', '/pieces/' + id);
    assert.equal(r.json.abc, ABC);
    const raw = await call('GET', '/pieces/' + id + '/abc');
    assert.equal(raw.status, 200);
    assert.match(raw.headers.get('content-type'), /text\/vnd\.abc/);
    assert.equal(raw.text, ABC);
  });

  await t.test('PUT replaces, and creates under a new id', async () => {
    const r = await call('PUT', '/pieces/' + id, { abc: ABC.replace('Toonladder', 'Nieuw') });
    assert.equal(r.status, 200);
    assert.equal(r.json.title, 'Nieuw');
    assert.equal(r.json.inst, 24, 'settings not sent are kept');
    const c = await call('PUT', '/pieces/mijn-stuk_1', { abc: ABC });
    assert.equal(c.status, 201);
    assert.equal(c.json.id, 'mijn-stuk_1');
  });

  await t.test('rejects bad input with a JSON error', async () => {
    assert.equal((await call('POST', '/pieces', { abc: '' })).status, 400);
    assert.equal((await call('POST', '/pieces', { abc: ABC, inst: 300 })).status, 400);
    assert.equal((await call('PUT', '/pieces/bad%20id', { abc: ABC })).status, 400);
    assert.equal((await call('POST', '/pieces', JSON.stringify('X:1'), 'application/json')).status, 400, 'a bare JSON string is not a piece');
    const broken = await call('POST', '/pieces', '{not json', 'application/json');
    assert.equal(broken.status, 400);
    assert.ok(broken.json.error);
  });

  await t.test('DELETE removes, then 404', async () => {
    assert.equal((await call('DELETE', '/pieces/' + id)).status, 204);
    assert.equal((await call('GET', '/pieces/' + id)).status, 404);
    assert.equal((await call('DELETE', '/pieces/' + id)).status, 404);
  });

  await t.test('unknown API routes answer in JSON', async () => {
    const r = await call('GET', '/nope');
    assert.equal(r.status, 404);
    assert.ok(r.json.error);
  });
});
