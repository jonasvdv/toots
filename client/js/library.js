// The sidebar: piece list, delete, and the drawer it becomes on phones.
import { $, esc } from './dom.js';
import { state } from './state.js';
import { titleOf } from './abc.js';
import { EXAMPLES } from './examples.js';
import { removePiece } from './storage.js';
import { showWarn, storeMsg } from './messages.js';
import { openPiece } from './editor.js';
import { go } from './views.js';

export const allPieces = () => [...state.mine.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)), ...EXAMPLES];

export function renderList() {
  const ul = $('#list'); ul.innerHTML = '';
  const onPlayer = !$('#player').hidden, cur = state.cur;
  allPieces().forEach((p) => {
    const li = document.createElement('li');
    const here = onPlayer && cur && p.id === cur.id;
    if (here) li.className = 'on';
    const b = document.createElement('button');
    b.innerHTML = `<b>${esc(titleOf(p.abc))}</b>`;
    if (here) b.setAttribute('aria-current', 'true');
    b.onclick = () => { if (state.dirty && cur && cur.id !== p.id && !confirmLeave()) return; openPiece(p); drawer(false); };
    li.appendChild(b);
    if (!p.example) {
      const d = document.createElement('button');
      d.className = 'del'; d.textContent = 'Verwijder'; d.setAttribute('aria-label', 'Verwijder ' + titleOf(p.abc));
      d.onclick = () => askDelete(p, d);
      li.appendChild(d);
    }
    ul.appendChild(li);
  });
  $('#count').textContent = allPieces().length;
}

let leaveArmed = 0;
/** No confirm() inside the Claude frame: a second click within 4 s discards the changes. */
export function confirmLeave() {
  if (Date.now() - leaveArmed < 4000) return true;
  leaveArmed = Date.now();
  if (!$('#player').hidden) showWarn('Je hebt niet-opgeslagen wijzigingen. Klik nog eens om ze te negeren, of druk eerst op Opslaan.');
  storeMsg('Niet-opgeslagen wijzigingen: klik nog eens om ze te negeren.');
  return false;
}

function askDelete(p, btn) {
  if (btn.dataset.armed) {
    removePiece(p).then(() => { if (state.cur && state.cur.id === p.id) { state.cur = null; go('home'); } else renderList(); });
    return;
  }
  btn.dataset.armed = '1'; btn.textContent = 'Zeker?';
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Verwijder'; } }, 4000);
}

/* ---------- drawer (phones) ---------- */
export function drawer(open) {
  const side = $('#side');
  side.classList.toggle('open', open);
  $('#scrim').classList.toggle('open', open);
  $('#menu').setAttribute('aria-expanded', open);
  if (open) side.querySelector('a,button').focus();
}
export function initDrawer() {
  const side = $('#side');
  $('#menu').onclick = () => drawer(true);
  $('#close').onclick = () => drawer(false);
  $('#scrim').onclick = () => drawer(false);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && side.classList.contains('open')) drawer(false); });
  side.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) drawer(false); });
}
