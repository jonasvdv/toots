// The ABC editor and the piece actions: open, save, new, import, copy, download.
import { $ } from './dom.js';
import { state } from './state.js';
import { titleOf, newId } from './abc.js';
import { NEW_ABC } from './examples.js';
import { persist } from './storage.js';
import { savePrefs } from './prefs.js';
import { showWarn, hideWarn, storeMsg } from './messages.js';
import { renderList, confirmLeave, drawer } from './library.js';
import { show } from './views.js';
import { renderTune } from './score.js';
import { setupAudio } from './player.js';

const ed = () => $('#abc');

export function openPiece(p) {
  state.cur = { ...p };
  ed().value = p.abc;
  $('#inst').value = String(p.inst ?? 26);
  $('#swing').checked = !!p.swing;
  setDirty(!!p.fresh);
  hideWarn();
  savePrefs();
  if (location.hash !== '#speel') location.hash = 'speel'; else show('speel');
  renderTune();
}

export function setDirty(v) { state.dirty = v; $('#dirty').hidden = !v; }

async function save() {
  const abc = ed().value.trim();
  if (!abc) { showWarn('Er staat nog geen ABC-notatie in de editor.'); return; }
  const fields = { abc, inst: +$('#inst').value, swing: $('#swing').checked, updated: Date.now() };
  let p;
  if (!state.cur || state.cur.example) { p = { id: newId(), ...fields }; state.mine.push(p); }
  else {
    p = state.mine.find((x) => x.id === state.cur.id);
    if (!p) { p = { id: state.cur.id }; state.mine.push(p); }
    Object.assign(p, fields);
  }
  state.cur = { ...p };
  setDirty(false); renderList(); savePrefs(); storeMsg('Opgeslagen.');
  await persist(p);
}

export function newPiece() {
  if (state.dirty && !confirmLeave()) return;
  drawer(false);
  openPiece({ id: newId(), abc: NEW_ABC, inst: 26, swing: false, fresh: true });
  ed().focus();
}

async function importFile(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  drawer(false);
  const text = await f.text();
  const tunes = text.split(/(?=^X:)/m).map((s) => s.trim()).filter((s) => /^X:/m.test(s) || /^T:/m.test(s));
  if (!tunes.length) { storeMsg('Geen ABC-stuk gevonden in ' + f.name + '.'); return; }
  const added = tunes.map((abc) => ({ id: newId(), abc, inst: /treble-8/.test(abc) ? 26 : 0, swing: /^R:\s*swing/im.test(abc), updated: Date.now() }));
  state.mine.push(...added);
  added.forEach(persist);
  openPiece(added[0]);
  if (added.length > 1) storeMsg(added.length + ' stukken geïmporteerd.');
}

async function copy(e) {
  try { await navigator.clipboard.writeText(ed().value); e.target.textContent = 'Gekopieerd'; }
  catch { e.target.textContent = 'Kopiëren mislukt'; }
  setTimeout(() => { e.target.textContent = 'Kopieer'; }, 2000);
}

export function initEditor() {
  let tmr = 0;
  ed().addEventListener('input', () => { setDirty(true); clearTimeout(tmr); tmr = setTimeout(renderTune, 450); });
  ['inst', 'swing'].forEach((id) => $('#' + id).addEventListener('change', () => {
    if (state.cur) { state.cur.inst = +$('#inst').value; state.cur.swing = $('#swing').checked; setDirty(true); }
    setupAudio(true);
  }));
  $('#save').onclick = save;
  $('#new').onclick = newPiece;
  $('#ctaNew').onclick = newPiece;
  $('#imp').addEventListener('change', importFile);
  $('#copy').onclick = copy;

  // "Download .abc" only exists inside Claude, through its downloads capability.
  let dl = null;
  $('#dl').hidden = true;
  $('#dl').onclick = async () => {
    if (!dl) return;
    const name = (titleOf(ed().value).replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'stuk') + '.abc';
    try { await dl.save({ filename: name, data: ed().value }); }
    catch (e) { showWarn('Downloaden is niet gelukt. Gebruik Kopieer en plak de tekst in een bestand.'); }
  };
  (async () => { try { dl = window.claude && await window.claude.use('downloads'); if (dl) $('#dl').hidden = false; } catch (e) { /* not in Claude */ } })();
}
