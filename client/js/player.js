// Playback: the abcjs synth controller, the transport bar, highlighting, and tapping a note to play from there.
import { $, reduceMotion } from './dom.js';
import { state } from './state.js';
import { errBox } from './messages.js';
import { savePrefs } from './prefs.js';
import { audioParams } from './sequence.js';

export const hasLib = typeof window.ABCJS !== 'undefined';
const audioOK = hasLib && window.ABCJS.synth.supportsAudio();

let sc = null, lastSeq = null, lastEls = [], pending = 0, raf = 0;
const playBtn = () => $('#play');

export const controller = () => sc;
export const lastSequence = () => lastSeq;
export const isPlaying = () => !!(sc && sc.isStarted);

const cursorControl = {
  beatSubdivisions: 4,
  extraMeasuresAtBeginning: 0,
  onStart() { clearHi(); },
  onFinished() { clearHi(); setPos(0); syncButton(); },
  onBeat() {},
  onEvent(ev) {
    if (ev.measureStart && ev.left === null) return;
    clearHi();
    (ev.elements || []).forEach((set) => set.forEach((el) => { el.classList.add('abcjs-highlight'); lastEls.push(el); }));
    const el = lastEls[0];
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 40) el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  },
};
function clearHi() { lastEls.forEach((el) => el.classList.remove('abcjs-highlight')); lastEls = []; }

/** A fresh controller per tune or setting: abcjs keeps its loaded buffers otherwise and would replay the old tune.
    With resume, playback carries on from the same spot. */
export function setupAudio(resume) {
  if (!audioOK || !state.tune) return;
  const was = resume && isPlaying() ? curPct() : null;
  if (sc) { try { sc.destroy(); } catch (e) { /* already gone */ } }
  clearHi();
  sc = new window.ABCJS.synth.SynthController();
  sc.cursorControl = cursorControl;
  const metro = $('#metro').checked;
  cursorControl.extraMeasuresAtBeginning = metro ? 1 : 0;
  sc.warp = +$('#rate').value;
  const params = audioParams(state.tune, { program: +$('#inst').value, swing: $('#swing').checked, metro, onSequence: (t) => { lastSeq = t; } });
  const mine = sc;
  sc.setTune(state.tune, false, params).then(() => { mine.isLooping = $('#loop').checked; });
  pending = 0; setPos(0); $('#ttot').textContent = '–:––'; syncButton();
  if (was !== null) playFrom(was);
}

const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
function curPct() { const t = sc && sc.timer; return t && t.lastMoment ? Math.min(1, Math.max(0, t.currentTime / t.lastMoment)) : pending; }
function setPos(p) {
  p = Math.min(1, Math.max(0, p || 0));
  $('#fill').style.width = p * 100 + '%';
  $('#knob').style.left = p * 100 + '%';
  $('#track').setAttribute('aria-valuenow', Math.round(p * 100));
  const t = sc && sc.timer;
  if (t && t.lastMoment) { $('#tcur').textContent = fmt(p * t.lastMoment / 1000); $('#ttot').textContent = fmt(t.lastMoment / 1000); }
  else $('#tcur').textContent = '0:00';
}
function syncButton() {
  const on = isPlaying();
  playBtn().classList.toggle('playing', on);
  playBtn().setAttribute('aria-label', on ? 'Pauzeren' : 'Afspelen');
  cancelAnimationFrame(raf);
  if (on) { const step = () => { if (!isPlaying()) return; setPos(curPct()); raf = requestAnimationFrame(step); }; step(); }
}
async function ensureLoaded() {
  // iPhone: keep playing when the ring switch is on silent (Safari 16.4+). Runs inside the tap, before any await.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
  if (sc.isLoaded) return;
  playBtn().classList.add('loading');
  try { await sc.go(); } finally { playBtn().classList.remove('loading'); }
}
/* Seek in seconds, not percent: abcjs measures percent of the audio length (which runs past the last note) for the
   sound but of the note timeline for the highlighting, so a percent seek lands the sound a few notes late. */
function seekTo(p) {
  p = Math.min(1, Math.max(0, p));
  const t = sc && sc.timer;
  if (sc && sc.isLoaded && t && t.lastMoment) {
    const sec = p * t.lastMoment / 1000;
    sc.seek(sec, 'seconds'); sc.percent = p;
    // a seek while playing moves the sound but not abcjs's audio clock, so a later pause would resume elsewhere
    const mb = sc.midiBuffer;
    if (mb && mb.isRunning) mb.startTimeSec = window.ABCJS.synth.activeAudioContext().currentTime - sec;
  } else pending = p;
  setPos(p);
}
const failed = (e) => errBox('Afspelen lukte niet: ' + (e && (e.message || e.status) || e));

async function togglePlay() {
  if (!sc || sc.isLoading || playBtn().classList.contains('loading')) return;
  try {
    await ensureLoaded();
    if (!sc.isStarted && pending) { const p = pending; pending = 0; seekTo(p); }
    await sc.play();
    errBox('');
  } catch (e) { failed(e); }
  syncButton();
}
async function playFrom(p) {
  if (!sc) return;
  try { await ensureLoaded(); seekTo(p); if (!sc.isStarted) await sc.play(); errBox(''); } catch (e) { failed(e); }
  syncButton();
}
/** abcjs's pause() leaves isStarted set; clear it so the next press plays. */
export function stopAudio() { if (isPlaying()) { sc.pause(); sc.isStarted = false; syncButton(); } }

/** When the highlighting's own timeline (count-in and tempo included) reaches the note or rest that starts at this
    character of the ABC. Tab numbers share their note's character. A tied-over note has no event of its own: use the
    one it continues. With repeats, the first time through. */
function msAtChar(ch) {
  let best = null;
  for (const ev of (sc.timer && sc.timer.noteTimings) || []) {
    if (ev.type !== 'event') continue;
    const chars = ev.startCharArray || [ev.startChar];
    if (chars.includes(ch)) return ev.milliseconds;
    const before = Math.max(...chars.filter((c) => c <= ch));
    if (before > -Infinity && (!best || before > best.ch)) best = { ch: before, ms: ev.milliseconds };
  }
  return best && best.ms;
}

/** abcjs click listener: play from the tapped note (or tab number). The note's time comes from the same timeline
    that drives the highlighting; abcjs only builds it once the sound is loaded, so load first (still inside the tap). */
export function onNoteClick(abcElem) {
  if (!sc || !abcElem || typeof abcElem.startChar !== 'number') return;
  ensureLoaded().then(() => {
    const ms = msAtChar(abcElem.startChar), total = sc.timer && sc.timer.lastMoment;
    if (ms === null || !total) return;
    playFrom(ms / total);
  }).catch(failed);
}

export function initPlayer() {
  if (!hasLib) errBox('De muziekbibliotheek (abcjs) kon niet laden. Controleer je verbinding en herlaad de pagina.');
  else if (!audioOK) errBox('Deze browser kan geen geluid afspelen.');

  playBtn().onclick = togglePlay;
  $('#restart').onclick = () => { seekTo(0); clearHi(); };

  // progress bar: click, drag and arrow keys
  const track = $('#track');
  let dragging = false;
  const pctAt = (e) => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  track.addEventListener('pointerdown', (e) => { dragging = true; track.classList.add('drag'); track.setPointerCapture(e.pointerId); setPos(pctAt(e)); });
  track.addEventListener('pointermove', (e) => { if (dragging) setPos(pctAt(e)); });
  track.addEventListener('pointerup', (e) => { if (!dragging) return; dragging = false; track.classList.remove('drag'); seekTo(pctAt(e)); });
  track.addEventListener('pointercancel', () => { dragging = false; track.classList.remove('drag'); });
  track.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key];
    if (d === undefined) return;
    e.preventDefault(); seekTo(curPct() + d);
  });
  // space bar plays and pauses, unless you are typing
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || $('#player').hidden || e.target.closest('textarea,input,select,button,[role=slider]')) return;
    e.preventDefault(); togglePlay();
  });

  $('#rate').addEventListener('change', async () => {
    savePrefs(); if (!sc) return;
    if (sc.isLoaded) {
      playBtn().classList.add('loading');
      const at = curPct();
      try { await sc.setWarp(+$('#rate').value); } catch (e) { /* keeps the old tempo */ }
      playBtn().classList.remove('loading');
      seekTo(at); // abcjs re-seeks by percent after a tempo change; put the sound back on the right note
      setPos(curPct()); syncButton();
    } else sc.warp = +$('#rate').value;
  });
  $('#loop').addEventListener('change', () => { if (sc) sc.isLooping = $('#loop').checked; savePrefs(); });
  $('#metro').addEventListener('change', () => { setupAudio(true); savePrefs(); });
}
