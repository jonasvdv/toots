'use strict';
/**
 * Toots — JSON API for the piece library.
 *
 *   GET    /api                     what this API offers
 *   GET    /api/pieces              list (summaries; ?include=abc adds the ABC text)
 *   POST   /api/pieces              create; body JSON {abc, inst?, swing?} or plain ABC text
 *   GET    /api/pieces/:id          one piece, with its ABC
 *   GET    /api/pieces/:id/abc      the ABC text itself (text/vnd.abc), handy for curl or a download
 *   PUT    /api/pieces/:id          create or replace under this id (same body as POST)
 *   DELETE /api/pieces/:id          delete
 */
const express = require('express');

function createApiRouter(store) {
  const api = express.Router();
  api.use(express.json({ limit: '512kb' }));
  api.use(express.text({ limit: '512kb', type: ['text/plain', 'text/vnd.abc'] }));

  // A text body is the ABC itself; settings can then come from the query string.
  const isText = (req) => /^text\//.test(req.headers['content-type'] || '');
  const bodyOf = (req) => (isText(req) && typeof req.body === 'string'
    ? { abc: req.body, inst: req.query.inst, swing: req.query.swing === undefined ? undefined : req.query.swing === '1' || req.query.swing === 'true' }
    : req.body);
  const notFound = (res) => res.status(404).json({ error: 'Stuk niet gevonden.' });

  api.get('/', (req, res) => {
    res.json({
      name: 'toots',
      endpoints: [
        'GET /api/pieces[?include=abc]',
        'POST /api/pieces',
        'GET /api/pieces/:id',
        'GET /api/pieces/:id/abc',
        'PUT /api/pieces/:id',
        'DELETE /api/pieces/:id',
      ],
    });
  });

  api.get('/pieces', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(store.list({ withAbc: req.query.include === 'abc' }));
  });

  api.post('/pieces', (req, res) => {
    const piece = store.create(bodyOf(req));
    res.status(201).location(req.baseUrl + '/pieces/' + piece.id).json(piece);
  });

  api.get('/pieces/:id', (req, res) => {
    const piece = store.get(req.params.id);
    if (!piece) return notFound(res);
    res.set('Cache-Control', 'no-store');
    res.json(piece);
  });

  api.get('/pieces/:id/abc', (req, res) => {
    const piece = store.get(req.params.id);
    if (!piece) return notFound(res);
    const file = piece.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'stuk';
    res.type('text/vnd.abc; charset=utf-8');
    res.set('Content-Disposition', `inline; filename="${file}.abc"`);
    res.send(piece.abc);
  });

  api.put('/pieces/:id', (req, res) => {
    const { piece, created } = store.put(req.params.id, bodyOf(req));
    res.status(created ? 201 : 200).json(piece);
  });

  api.delete('/pieces/:id', (req, res) => {
    if (!store.remove(req.params.id)) return notFound(res);
    res.status(204).end();
  });

  api.use((req, res) => res.status(404).json({ error: 'Onbekende API-route.' }));

  // Validation errors, bad JSON and oversized bodies come back as JSON, not an HTML page.
  // eslint-disable-next-line no-unused-vars
  api.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Er ging iets mis op de server.' : err.message });
  });

  return api;
}

/** Stand-in when there is no database: the page then keeps using browser storage. */
function unavailableApi(reason) {
  const api = express.Router();
  api.use((req, res) => res.status(503).json({ error: 'Geen database: ' + reason }));
  return api;
}

module.exports = { createApiRouter, unavailableApi };
