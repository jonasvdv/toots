// Draws the score (and the optional guitar tab) with abcjs.
import { $ } from './dom.js';
import { state } from './state.js';
import { titleOf } from './abc.js';
import { showWarn, hideWarn } from './messages.js';
import { guitarTab, fingerTab } from './tab.js';
import { metaChips } from './meta.js';
import { hasLib, setupAudio, onNoteClick, isPlaying } from './player.js';
import { savePrefs } from './prefs.js';

let lastW = 0;
/** The width the score was last laid out for. */
export const renderedWidth = () => lastW;

/** Where abcjs broke the lines: per section, the zero-based index of the last bar on every line but the last. */
function lineBreaksOf(vo) {
  const secs = []; let sec = null;
  for (const l of vo.lines) {
    if (!l.staff) { sec = null; continue; }
    if (!sec) { sec = []; secs.push(sec); }
    sec.push(((l.staff[0] && l.staff[0].voices[0]) || []).filter((e) => e.el_type === 'bar').length);
  }
  return secs.map((c) => { const out = []; let n = 0; c.forEach((b, i) => { n += b; if (b > 0 && i < c.length - 1) out.push(n - 1); }); return out; });
}

export function renderTune(keepPlaying) {
  if (!hasLib || !state.cur) return;
  const abc = $('#abc').value;
  const w = $('#paper').clientWidth || 700;
  const opts = {
    add_classes: true, foregroundColor: '#1d1b16', selectionColor: '#1d1b16', // a tapped note is not painted red: the playback highlight shows where you are
    staffwidth: Math.max(280, Math.min(w - 30, 960)),
    wrap: { minSpacing: 1.8, maxSpacing: 2.7, preferredMeasuresPerLine: w < 520 ? 2 : 4 }, scale: w < 520 ? 0.85 : 1,
    clickListener: onNoteClick,
  };
  let vo;
  try {
    vo = window.ABCJS.renderAbc('paper', abc, opts)[0];
    // abcjs drops the tablature when it wraps lines itself: wrap first, then draw again on the same lines with the tab.
    if ($('#tab').checked && vo) {
      const o2 = Object.assign({}, opts, { lineBreaks: lineBreaksOf(vo), tablature: [guitarTab(abc)] });
      delete o2.wrap;
      vo = window.ABCJS.renderAbc('paper', abc, o2)[0];
      fingerTab(vo, $('#paper svg'));
    }
  } catch (e) { showWarn('De ABC kon niet worden gelezen: ' + e.message); return; }
  state.tune = vo;
  const warns = (vo && vo.warnings) || [];
  if (warns.length) {
    const tmp = document.createElement('div');
    showWarn(warns.slice(0, 4).map((h) => { tmp.innerHTML = h; return tmp.textContent; }).join('\n'));
  } else hideWarn();
  const t = titleOf(abc);
  $('#title').textContent = t;
  document.title = t + ' · Toots';
  $('#meta').innerHTML = metaChips(abc, vo);
  lastW = w;
  setupAudio(!!keepPlaying);
}

export function initScore() {
  $('#tab').addEventListener('change', () => { renderTune(true); savePrefs(); });
  // phones turning, windows resizing: lay the score out again (not while playing, that would restart it)
  let tmr = 0;
  new ResizeObserver(() => {
    if ($('#player').hidden) return;
    const w = $('#paper').clientWidth;
    if (Math.abs(w - lastW) > 40 && !isPlaying()) { clearTimeout(tmr); tmr = setTimeout(renderTune, 250); }
  }).observe($('#paper'));
}
