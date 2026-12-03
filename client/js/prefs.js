// Player settings remembered in this browser.
import { $ } from './dom.js';
import { state } from './state.js';

const KEY = 'abc-oefenspeler-prefs';
export const prefs = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })();

export function applyPrefs() {
  $('#metro').checked = !!prefs.metro;
  $('#loop').checked = !!prefs.loop;
  $('#tab').checked = !!prefs.tab;
  if (prefs.rate) $('#rate').value = prefs.rate;
}
export function savePrefs() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      metro: $('#metro').checked, loop: $('#loop').checked, rate: $('#rate').value, tab: $('#tab').checked,
      last: state.cur && state.cur.id,
    }));
  } catch (e) { /* private mode: nothing to remember */ }
}
