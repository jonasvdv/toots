# Toots

Named after Toots Thielemans, the Brussels jazz musician who started out on guitar.

Practice player for sheet music written in [ABC notation](https://abcnotation.com/). Paste or import ABC, see the score (rendered by [abcjs](https://www.abcjs.net/)), and play it back with recorded instrument samples.

## Features
- ABC editor with live score rendering and error messages
- Playback with highlighted notes; tap a note to jump there
- Metronome (with one-bar count-in), repeat, swing, tempo 50–125 %
- Sounds: jazz guitar, nylon guitar, piano (`%%MIDI program` in the ABC overrides)
- Optional guitar tablature
- Library of pieces: saved in your Claude account when run as a Claude artifact, otherwise in the browser (localStorage)
- Import `.abc` files (multiple tunes per file supported), copy, download

## Run locally
The page loads its samples over HTTP, so serve it instead of opening `index.html` from disk.

```sh
npm install        # express, plus abcjs for offline use
npm start          # http://localhost:3000  (PORT / HOST env vars to change)
```

`npm run dev` restarts on file changes. Without Node, `python3 -m http.server 8000` also works (then abcjs comes from the CDN only).

### Mount in an existing Express app
```js
const express = require('express');
const { createRouter } = require('toots'); // or require('./toots')

const app = express();
app.use('/toots', createRouter());   // served at /toots/
app.listen(3000);
```
`createRouter({ maxAge: '7d' })` sets the cache lifetime for samples. `createApp()` returns a standalone app.

Routes: `/` (app), `/soundfont/...` (samples, cached), `/examples/*.abc`, `/vendor/abcjs-basic-min.js` (from `node_modules/abcjs`, used when the CDN is unreachable), `/healthz`.

Outside Claude, the "Download .abc" button is hidden and the library lives in the browser (localStorage).

## Layout
```
index.html                 the whole app
index.js                   Express server / router
soundfont/<instrument>-mp3/<Note>.mp3   samples in the layout abcjs expects (flats, C4 = MIDI 60)
examples/*.abc             the built-in example pieces
tools/render_soundfont.py  regenerates the samples from a General MIDI .sf2 with libfluidsynth + ffmpeg
```

## Regenerating samples
Requires `libfluidsynth`, `ffmpeg`, Python 3 with NumPy and a General MIDI soundfont (default path:
`/usr/share/sounds/sf2/TimGM6mb.sf2`, edit `SF` in the script for a better one such as FluidR3_GM).

```sh
python3 tools/render_soundfont.py soundfont
```

## License
Code: MIT. The samples in `soundfont/` are rendered from TimGM6mb.sf2 and fall under its GPL-2.0 license.

## Credits
- Score rendering and playback: abcjs (MIT)
- Samples rendered from TimGM6mb.sf2 by Tim Brechbill (GPL-2.0)
