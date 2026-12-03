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
- Library storage: your Claude account when run as a Claude artifact, otherwise the browser (localStorage)

## Run locally
The page loads its samples over HTTP, so serve it instead of opening `index.html` from disk.

```sh
npm install        # express
npm start          # http://localhost:3000  (PORT / HOST env vars to change)
```

`npm run dev` restarts on file changes. Without Node, `python3 -m http.server 8000` also works.

abcjs is loaded from cdnjs; when that is unreachable the page falls back to the bundled copy in `vendor/`, so Toots also works offline.

### Mount in an existing Express app
```js
const express = require('express');
const { createRouter } = require('toots'); // or require('./toots')

const app = express();
app.use('/toots', createRouter());   // served at /toots/
app.listen(3000);
```
`createRouter({ maxAge: '7d' })` sets the cache lifetime for samples and vendor files. `createApp()` returns a standalone app.

Routes: `/` (app), `/favicon.svg`, `/soundfont/...` (samples, cached), `/examples/*.abc`, `/vendor/abcjs-basic-min.js`, `/healthz`.

Outside Claude, the "Download .abc" button is hidden and the library lives in the browser.

## Layout
```
index.html                 the whole app (HTML, CSS, JS)
index.js                   Express server / router
favicon.svg                app icon
soundfont/<instrument>-mp3/<Note>.mp3   samples in the layout abcjs expects (flats, C4 = MIDI 60)
vendor/abcjs-basic-min.js  abcjs 6.7.3, used when the CDN is unreachable
examples/*.abc             the built-in example pieces
```

In the browser console, `toots.controller` is the active abcjs `SynthController` and `toots.tune` the rendered tune, handy for debugging.

## Samples
The samples are the FluidR3_GM set from [paulrosen/midi-js-soundfonts](https://github.com/paulrosen/midi-js-soundfonts), the set abcjs uses by default. To add an instrument, copy its `FluidR3_GM/<name>-mp3` folder into `soundfont/` and add its General MIDI program number to the *Klank* menu in `index.html`:

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/paulrosen/midi-js-soundfonts
cd midi-js-soundfonts && git sparse-checkout set FluidR3_GM/violin-mp3
cp -r FluidR3_GM/violin-mp3 ../toots/soundfont/
```

## License
- Code: MIT.
- Samples in `soundfont/`: FluidR3_GM by Frank Wen, Creative Commons Attribution 3.0, pre-rendered by Benjamin Gleitzman and Paul Rosen (see `soundfont/LICENSE-soundfonts.txt`).
- abcjs: MIT, by Paul Rosen and contributors (see `vendor/LICENSE-abcjs.md`).
