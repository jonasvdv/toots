# Toots

Named after Toots Thielemans, the Brussels jazz musician who started out on guitar.

Practice player for sheet music written in [ABC notation](https://abcnotation.com/). Paste or import ABC, see the score (rendered by [abcjs](https://www.abcjs.net/)), and play it back with sampled instruments.

## Features
- Library sidebar with your pieces (a drawer on phones)
- Home page with a short guide and an ABC cheat sheet
- ABC editor with live score rendering and error messages
- Player with play/pause, back-to-start and a draggable progress bar; the sounding note lights up, and tapping a note plays from there
- Metronome (with one-bar count-in), repeat, swing (in any meter, including cut time), tempo 50–125 %
- Sounds: jazz guitar, clean electric guitar, nylon guitar, steel-string guitar, piano (`%%MIDI program` in the ABC overrides)
- Optional guitar tablature
- Import `.abc` files (several tunes per file supported), copy, download
- Library storage: a SQLite database when served by `npm start` (see [API](#api)), your Claude account when run as a Claude artifact, otherwise the browser (localStorage)

## Run locally
The page loads its modules and samples over HTTP, so serve it instead of opening `client/index.html` from disk.

```sh
npm install        # express
npm start          # http://localhost:3000  (PORT / HOST env vars to change)
```

`npm run dev` restarts on file changes, `npm test` runs the API tests. Needs Node 22.13 or newer (for the built-in `node:sqlite`). Without Node, `python3 -m http.server 8000 -d client` also works (pieces then stay in the browser).

abcjs is loaded from cdnjs; when that is unreachable the page falls back to the bundled copy in `client/vendor/`, so Toots also works offline.

### Mount in an existing Express app
```js
const express = require('express');
const { createRouter } = require('toots'); // or require('./toots/server')

const app = express();
app.use('/toots', createRouter());   // served at /toots/
app.listen(3000);
```
`createRouter({ maxAge: '7d' })` sets the cache lifetime for samples and vendor files. `createApp()` returns a standalone app.

Routes: `/` (app), `/api/...` (library, below), `/favicon.svg`, `/soundfont/...` (samples, cached), `/examples/*.abc`, `/vendor/abcjs-basic-min.js`, `/healthz`.

`createRouter({ db: 'path/to/file.db' })` picks the database file (default `data/toots.db`, or the `TOOTS_DB` env var); `db: ':memory:'` gives a throwaway one and `db: false` turns the API off.

Outside Claude, the "Download .abc" button is hidden and the library lives in the browser.

## API
Pieces live in SQLite (`data/toots.db`, git-ignored). The page uses the API automatically when it is there; the first time, pieces that were only in that browser are copied up.

| Method | Route | |
|---|---|---|
| GET | `/api/pieces` | list: id, title, meter, tempo, key, inst, swing, created, updated (`?include=abc` adds the ABC) |
| POST | `/api/pieces` | create; JSON `{ "abc": "...", "inst": 26, "swing": true }` or plain ABC text (`Content-Type: text/vnd.abc`, settings as `?inst=26&swing=1`) |
| GET | `/api/pieces/:id` | one piece with its ABC |
| GET | `/api/pieces/:id/abc` | the ABC text itself |
| PUT | `/api/pieces/:id` | create or replace under that id (fields you leave out are kept) |
| DELETE | `/api/pieces/:id` | delete |

Errors come back as JSON, `{ "error": "..." }`, with status 400 (bad input), 404 or 503 (no database).

```sh
curl -X POST localhost:3000/api/pieces -H 'Content-Type: text/vnd.abc' --data-binary @client/examples/jazz.abc
curl localhost:3000/api/pieces
```

There is no login: anyone who can reach the server can read and change the library, so keep it on your own machine or network.

## Layout
```
client/                        everything the browser loads (native ES modules, no build step)
  index.html                   markup; loads abcjs, css/app.css and js/main.js
  css/app.css                  all styles
  js/main.js                   start-up: wires the modules together
  js/state.js                  shared state (library, open piece, rendered tune)
  js/storage.js                where the library lives: Claude account, the server's API, or the browser
  js/library.js                sidebar list, delete, phone drawer
  js/views.js                  #home and #speel screens
  js/editor.js                 ABC editor; open, save, new, import, copy, download
  js/score.js                  draws the score with abcjs (line breaks kept when the tab is on)
  js/tab.js                    guitar tab tuning and position-based fingering
  js/meta.js                   the cards under the title
  js/player.js                 synth controller, transport bar, highlighting, tap-to-play
  js/sequence.js               audio settings; swing and metronome fixes on abcjs's note list
  js/hero.js                   home page illustration
  js/examples.js, prefs.js, messages.js, abc.js, dom.js   built-in pieces and small helpers
  favicon.svg                  app icon
  soundfont/<instrument>-mp3/  samples in the layout abcjs expects (<Note>.mp3, flats, C4 = MIDI 60)
  vendor/abcjs-basic-min.js    abcjs 6.7.3, used when the CDN is unreachable
  examples/*.abc               the built-in example pieces
server/
  index.js                     Express app and router: serves client/, mounts /api (npm start)
  api/index.js                 /api: body parsing, JSON errors, mounts the resource routers
  api/pieces.js                /api/pieces routes
  db/store.js                  SQLite storage (node:sqlite)
test/api.test.js               API tests (npm test)
data/toots.db                  the library (created on first start, git-ignored)
```

In the browser console, `toots.controller` is the active abcjs `SynthController` and `toots.tune` the rendered tune, handy for debugging.

## Samples
The samples are the FluidR3_GM set from [paulrosen/midi-js-soundfonts](https://github.com/paulrosen/midi-js-soundfonts), the set abcjs uses by default. To add an instrument, copy its `FluidR3_GM/<name>-mp3` folder into `client/soundfont/` and add its General MIDI program number to the *Klank* menu in `client/index.html`:

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/paulrosen/midi-js-soundfonts
cd midi-js-soundfonts && git sparse-checkout set FluidR3_GM/violin-mp3
cp -r FluidR3_GM/violin-mp3 ../toots/client/soundfont/
```

## License
- Code: MIT.
- Samples in `client/soundfont/`: FluidR3_GM by Frank Wen, Creative Commons Attribution 3.0, pre-rendered by Benjamin Gleitzman and Paul Rosen (see `client/soundfont/LICENSE-soundfonts.txt`).
- abcjs: MIT, by Paul Rosen and contributors (see `client/vendor/LICENSE-abcjs.md`).
