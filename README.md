# ABC-oefenspeler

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
The page loads its samples with XHR, so it needs to be served over HTTP (opening `index.html` from disk won't play sound):

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

abcjs is loaded from cdnjs, so an internet connection is needed. To run fully offline, download
`https://cdnjs.cloudflare.com/ajax/libs/abcjs/6.7.3/abcjs-basic-min.js` into the repo and change the
`<script src>` in `index.html` to `abcjs-basic-min.js`.

Outside Claude, the "Download .abc" button is hidden and the library lives in the browser only.

## Layout
```
index.html                 the whole app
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

## Credits
- Score rendering and playback: abcjs (MIT)
- Samples rendered from TimGM6mb.sf2 by Tim Brechbill (GPL-2.0)
