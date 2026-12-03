'use strict';
/**
 * Toots — ABC practice player, static server.
 *
 * Run standalone:   node index.js            (PORT and HOST env vars, default 3000 / 0.0.0.0)
 * Mount elsewhere:  const { createRouter } = require('toots');
 *                   app.use('/toots', createRouter());
 */
const path = require('path');
const express = require('express');

const ROOT = __dirname;

/**
 * Express router that serves the app, its samples and the example .abc files.
 * @param {object} [opts]
 * @param {string|number} [opts.maxAge='7d'] cache lifetime for samples and vendor files
 */
function createRouter(opts = {}) {
  const maxAge = opts.maxAge ?? '7d';
  const router = express.Router();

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
    res.sendFile(path.join(ROOT, 'index.html'));
  });

  router.get('/favicon.svg', (req, res) => {
    res.set('Cache-Control', 'public, max-age=86400');
    res.sendFile(path.join(ROOT, 'favicon.svg'));
  });

  // Samples are immutable; let browsers cache them.
  router.use('/soundfont', express.static(path.join(ROOT, 'soundfont'), {
    maxAge, immutable: true, fallthrough: false, index: false,
  }));

  router.use('/examples', express.static(path.join(ROOT, 'examples'), {
    index: false,
    setHeaders: (res, file) => {
      if (file.endsWith('.abc')) res.type('text/vnd.abc; charset=utf-8');
    },
  }));

  // Bundled abcjs build; the page falls back to it when the CDN is unreachable.
  router.use('/vendor', express.static(path.join(ROOT, 'vendor'), { maxAge, index: false }));

  router.get('/healthz', (req, res) => res.json({ ok: true }));

  return router;
}

/** A ready-to-use express app with the router at the root. */
function createApp(opts) {
  const app = express();
  app.disable('x-powered-by');
  app.use(createRouter(opts));
  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));
  return app;
}

module.exports = { createRouter, createApp };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const server = createApp().listen(port, host, () => {
    const shown = host === '0.0.0.0' ? 'localhost' : host;
    console.log(`Toots draait op http://${shown}:${port}/`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
