// The two screens, #home and #speel (the player), switched by the URL hash.
import { $ } from './dom.js';
import { state } from './state.js';
import { renderList } from './library.js';
import { stopAudio } from './player.js';
import { renderTune, renderedWidth } from './score.js';
import { startHero, stopHero } from './hero.js';

export function show(view) {
  const home = view !== 'speel' || !state.cur;
  $('#home').hidden = !home;
  $('#player').hidden = home;
  $('#navhome').toggleAttribute('aria-current', home);
  if (home) $('#navhome').setAttribute('aria-current', 'page');
  if (home) { stopAudio(); startHero(); }
  else {
    stopHero();
    // the score was laid out while hidden or at another width: draw it again for the real width
    requestAnimationFrame(() => { if (Math.abs($('#paper').clientWidth - renderedWidth()) > 40) renderTune(); });
  }
  renderList();
  scrollTo(0, 0);
}
export function go(view) { if (location.hash !== '#' + view) location.hash = view; else show(view); }
export function initViews() { addEventListener('hashchange', () => show(location.hash.slice(1))); }
