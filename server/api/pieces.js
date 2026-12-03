'use strict';
/**
 * /api/pieces — the piece library.
 *
 *   GET    /                list (summaries; ?include=abc adds the ABC text)
 *   POST   /                create; body JSON {abc, inst?, swing?} or plain ABC text
 *   GET    /:id             one piece, with its ABC
 *   GET    /:id/abc         the ABC text itself (text/vnd.abc)
 *   PUT    /:id             create or replace under this id (same body as POST)
 *   DELETE /:id             delete
 */
const express = require('express');

function piecesRouter(store) {
  const r = express.Router();

  // A text body is the ABC itself; settings can then come from the query string.
  const isText = (req) => /^text\//.test(req.headers['content-type'] || '');
  const bodyOf = (req) => (isText(req) && typeof req.body === 'string'
    ? { abc: req.body, inst: req.query.inst, swing: req.query.swing === undefined ? undefined : req.query.swing === '1' || req.query.swing === 'true' }
    : req.body);
  const notFound = (res) => res.status(404).json({ error: 'Stuk niet gevonden.' });

  r.get('/', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(store.list({ withAbc: req.query.include === 'abc' }));
  });

  r.post('/', (req, res) => {
    const piece = store.create(bodyOf(req));
    res.status(201).location(req.baseUrl + '/' + piece.id).json(piece);
  });

  r.get('/:id', (req, res) => {
    const piece = store.get(req.params.id);
    if (!piece) return notFound(res);
    res.set('Cache-Control', 'no-store');
    res.json(piece);
  });

  r.get('/:id/abc', (req, res) => {
    const piece = store.get(req.params.id);
    if (!piece) return notFound(res);
    const file = piece.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'stuk';
    res.type('text/vnd.abc; charset=utf-8');
    res.set('Content-Disposition', `inline; filename="${file}.abc"`);
    res.send(piece.abc);
  });

  r.put('/:id', (req, res) => {
    const { piece, created } = store.put(req.params.id, bodyOf(req));
    res.status(created ? 201 : 200).json(piece);
  });

  r.delete('/:id', (req, res) => {
    if (!store.remove(req.params.id)) return notFound(res);
    res.status(204).end();
  });

  return r;
}

module.exports = { piecesRouter };
