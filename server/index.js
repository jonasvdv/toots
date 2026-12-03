'use strict';
/**
 * Toots — ABC practice player, static server.
 *
 * Run standalone:   npm start  (node server/index.js)            (PORT and HOST env vars, default 3000 / 0.0.0.0)
 * Mount elsewhere:  const { createRouter } = require('toots');
 *                   app.use('/toots', createRouter());
 *
 * Pieces are stored in SQLite (data/toots.db, or TOOTS_DB) and served under /api; see server/api/.
 * The browser side (page, samples, abcjs, examples) lives in client/.
 */
const path = require('path');
const express = require('express');
const { openStore } = require('./db/store');
const { createApiRouter, unavailableApi } = require('./api');

const PROJECT = path.join(__dirname, '..');
const CLIENT = path.join(PROJECT, 'client');
const DEFAULT_DB = process.env.TOOTS_DB || path.join(PROJECT, 'data', 'toots.db');

/**
 * Express router that serves the app, its samples and the example .abc files.
 * @param {object} [opts]
 * @param {string|number} [opts.maxAge='7d'] cache lifetime for samples and vendor files
 * @param {string|false} [opts.db] SQLite file for the library (default data/toots.db or TOOTS_DB);
 *   ':memory:' for a throwaway one, false for no API (the page then keeps pieces in the browser)
 */
function createRouter(opts = {}) {
  const maxAge = opts.maxAge ?? '7d';
  const router = express.Router();

  let store = null;
  if (opts.db !== false) {
    try {
      store = openStore(opts.db || DEFAULT_DB);
      router.use('/api', createApiRouter(store));
    } catch (e) {
      console.warn('Toots: geen database (' + e.message + '); stukken blijven in de browser.');
      router.use('/api', unavailableApi(e.message));
    }
  }
  router.store = store; // for closing on shutdown, and for tests

  // Relative URLs in the page (soundfont/…) need a trailing slash on the mount point.
  router.get('/', (req, res, next) => {
    const url = req.originalUrl.split('?')[0];
    if (!url.endsWith('/')) {
      const q = req.originalUrl.slice(url.length);
      return res.redirect(301, url + '/' + q);
    }
    next();
  });

  router.get(['/', '/index.html'], (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT, 'index.html'));
  });

  router.get('/favicon.svg', (req, res) => {
    res.set('Cache-Control', 'public, max-age=86400');
    res.sendFile(path.join(CLIENT, 'favicon.svg'));
  });

  // Samples are immutable; let browsers cache them.
  router.use('/soundfont', express.static(path.join(CLIENT, 'soundfont'), {
    maxAge, immutable: true, fallthrough: false, index: false,
  }));

  router.use('/examples', express.static(path.join(CLIENT, 'examples'), {
    index: false,
    setHeaders: (res, file) => {
      if (file.endsWith('.abc')) res.type('text/vnd.abc; charset=utf-8');
    },
  }));

  // The page's own code and styles: no caching, so an update shows up on the next reload.
  for (const dir of ['js', 'css']) {
    router.use('/' + dir, express.static(path.join(CLIENT, dir), {
      index: false, fallthrough: false,
      setHeaders: (res) => res.set('Cache-Control', 'no-cache'),
    }));
  }

  // Bundled abcjs build; the page falls back to it when the CDN is unreachable.
  router.use('/vendor', express.static(path.join(CLIENT, 'vendor'), { maxAge, index: false }));

  router.get('/healthz', (req, res) => res.json({ ok: true }));

  return router;
}

/** A ready-to-use express app with the router at the root. */
function createApp(opts) {
  const app = express();
  app.disable('x-powered-by');
  const router = createRouter(opts);
  app.use(router);
  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));
  app.store = router.store;
  return app;
}

module.exports = { createRouter, createApp };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const app = createApp();
  const server = app.listen(port, host, () => {
    const shown = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`Toots draait op http://${shown}:${port}/`);
    if (app.store) console.log(`Bibliotheek: ${DEFAULT_DB}`);
  });
  const stop = () => server.close(() => { if (app.store) app.store.close(); process.exit(0); });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
