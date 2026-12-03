// Feedback to the user: the warning under the editor, the error above the score, the line at the bottom of the sidebar.
import { $ } from './dom.js';

export function showWarn(t) { const w = $('#warn'); w.textContent = t; w.hidden = false; }
export function hideWarn() { $('#warn').hidden = true; }
export function errBox(t) { const e = $('#err'); if (t) { e.textContent = t; e.hidden = false; } else e.hidden = true; }

let storeText = 'Bibliotheek laden…', storeTimer = 0;
/** The sidebar's standing line: where the library is kept. */
export function setStore(t) { storeText = t; $('#store').textContent = t; }
/** A passing message in that line; the standing text comes back after 5 s. */
export function storeMsg(t) {
  $('#store').textContent = t;
  clearTimeout(storeTimer);
  storeTimer = setTimeout(() => { $('#store').textContent = storeText; }, 5000);
}
