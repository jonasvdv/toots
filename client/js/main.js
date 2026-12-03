// Toots: start-up. Each module wires its own part of the page; this file puts them together.
import { state } from './state.js';
import { prefs, applyPrefs } from './prefs.js';
import { loadCache, initStorage } from './storage.js';
import { EXAMPLES } from './examples.js';
import { $ } from './dom.js';
import { initViews, show } from './views.js';
import { initDrawer, renderList, allPieces } from './library.js';
import { initEditor, openPiece } from './editor.js';
import { initPlayer, controller, lastSequence } from './player.js';
import { initScore } from './score.js';
import { drawHero } from './hero.js';

loadCache();
applyPrefs();
initViews();
initDrawer();
initEditor();
initPlayer();
initScore();
drawHero();
$('#ctaFirst').onclick = () => openPiece(EXAMPLES[0]);

// When the library changes from elsewhere (another device, the server), refresh what is shown.
initStorage(() => {
  const { cur, dirty } = state;
  if (cur && !dirty) { const f = state.mine.find((p) => p.id === cur.id); if (f && f.abc !== cur.abc) openPiece(f); }
  renderList();
});

// Diagnostics for the browser console: toots.controller, toots.tune, toots.sequence.
window.toots = { get controller() { return controller(); }, get tune() { return state.tune; }, get sequence() { return lastSequence(); } };

const last = allPieces().find((p) => p.id === prefs.last);
if (location.hash === '#speel' && last) openPiece(last);
else show('home');
renderList();
