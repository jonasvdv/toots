'use strict';
/**
 * Toots JSON API, mounted at /api. Body parsing, the resource routers and JSON errors live here;
 * each resource has its own file next to this one.
 */
const express = require('express');
const { piecesRouter } = require('./pieces');

function createApiRouter(store) {
  const api = express.Router();
  api.use(express.json({ limit: '512kb' }));
  api.use(express.text({ limit: '512kb', type: ['text/plain', 'text/vnd.abc'] }));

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

  api.use('/pieces', piecesRouter(store));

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
