// The cards under the title: meter, tempo, key and style.
import { esc } from './dom.js';
import { head } from './abc.js';

const NL_NOTE = (l, a) => (a === '#' ? l + 'is' : a === 'b' ? ({ E: 'Es', A: 'As' }[l] || l + 'es') : l);
const MODES = { '': 'groot', maj: 'groot', ion: 'groot', m: 'klein', min: 'klein', aeo: 'klein', dor: 'dorisch', phr: 'frygisch', lyd: 'lydisch', mix: 'mixolydisch', loc: 'locrisch' };
const MAATNAAM = { '2/2': 'Alla breve', '4/4': 'Vierkwartsmaat', '3/4': 'Driekwartsmaat', '2/4': 'Tweekwartsmaat', '6/8': 'Zesachtstemaat', '3/8': 'Drieachtstemaat', '9/8': 'Negenachtstemaat', '12/8': 'Twaalfachtstemaat', '5/4': 'Vijfkwartsmaat' };

const ICON_METRONOME = '<svg viewBox="0 0 24 24"><path d="M9 3h6l4 18H5z" fill="none" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 15 16.5 6" fill="none" stroke-width="1.8" stroke-linecap="round"/><path d="M7 16h10" stroke-width="1.6"/></svg>';
const ICON_EIGHTHS = '<svg viewBox="0 0 24 24"><ellipse cx="6.5" cy="18" rx="3.3" ry="2.4" transform="rotate(-20 6.5 18)" stroke="none"/><ellipse cx="17" cy="16" rx="3.3" ry="2.4" transform="rotate(-20 17 16)" stroke="none"/><path d="M9.4 17.3V5.5L20 3.5v11.8" fill="none" stroke-width="1.6"/><path d="M9.4 5.5 20 3.5v2.6L9.4 8.1z" stroke="none"/></svg>';

const chip = (ic, k, v) => `<div class="chip"><span class="ic" aria-hidden="true">${ic}</span><span><span class="k">${k}</span><span class="v">${v}</span></span></div>`;

/** A small note for a beat unit such as 1/4 or 3/8 (dotted). */
export function noteSvg(num, den) {
  const dotted = num === 3, base = dotted ? den / 2 : den, filled = base >= 4, flags = base >= 16 ? 2 : base === 8 ? 1 : 0;
  let s = `<svg class="nt" viewBox="0 0 12 22" aria-hidden="true"><ellipse cx="4.6" cy="18" rx="3.9" ry="2.8" transform="rotate(-22 4.6 18)" ${filled ? 'stroke="none"' : 'fill="none" stroke-width="1.5"'}/>`;
  if (base >= 2) s += '<path d="M8.1 17.2V2" stroke-width="1.3" fill="none"/>';
  for (let i = 0; i < flags; i++) s += `<path d="M8.1 ${2 + i * 4}c.4 3 3.6 4 3.2 8.5" stroke-width="1.3" fill="none"/>`;
  if (dotted) s += '<circle cx="11" cy="17" r="1.2" stroke="none"/>';
  return s + '</svg>';
}

/** [time signature as markup, fraction] for an M: value. */
function meterGlyph(M) {
  if (M === 'C') return ['<span class="ts c">C</span>', '4/4'];
  if (M === 'C|') return ['<span class="ts c cut">C</span>', '2/2'];
  const f = M.match(/^(\d+)\s*\/\s*(\d+)$/);
  return [f ? `<span class="ts"><span>${f[1]}</span><span>${f[2]}</span></span>` : esc(M), M];
}

/** K: value in Dutch, e.g. "Bes groot", "A klein". */
function keyLabel(K) {
  const k = K.replace(/(clef|octave|transpose|middle|stafflines)=\S+/g, '').trim();
  const m = k.match(/^([A-G])([#b]?)\s*([A-Za-z]*)/);
  if (!m) return esc(k || 'C');
  const md = m[3].toLowerCase();
  return NL_NOTE(m[1], m[2]) + ' ' + (MODES[md.slice(0, md === 'm' ? 1 : 3)] || esc(m[3]));
}

export function metaChips(abc, vo) {
  const out = [];
  const M = head(abc, 'M');
  if (M) {
    const [ic, frac] = meterGlyph(M);
    out.push(chip(ic, 'Maat', esc(MAATNAAM[frac] || frac + '-maat')));
  }
  const Q = head(abc, 'Q');
  if (Q) {
    const q = Q.match(/(\d+)\s*\/\s*(\d+)\s*=\s*(\d+)/), bare = Q.match(/^\s*(\d+)\s*$/);
    const word = (Q.match(/"([^"]+)"/) || [])[1];
    const val = q ? `${noteSvg(+q[1], +q[2])}= ${q[3]}` : bare ? `♩ = ${bare[1]}` : esc(Q);
    out.push(chip(ICON_METRONOME, 'Tempo', val + (word ? `<small>${esc(word)}</small>` : '')));
  }
  const K = head(abc, 'K');
  if (K) {
    let ic = '<span class="acc">♮</span>', sub = 'geen voortekens';
    try {
      const ks = vo && vo.getKeySignature && vo.getKeySignature();
      const a = (ks && ks.accidentals) || [];
      if (a.length) {
        const sharp = a[0].acc === 'sharp';
        ic = `<span class="acc">${a.length > 1 ? a.length : ''}${sharp ? '♯' : '♭'}</span>`;
        sub = a.length + ' ' + (sharp ? (a.length > 1 ? 'kruisen' : 'kruis') : (a.length > 1 ? 'mollen' : 'mol'));
      }
    } catch (e) { /* no key info: show the plain name */ }
    out.push(chip(ic, 'Toonsoort', keyLabel(K) + `<small>${sub}</small>`));
  }
  const R = head(abc, 'R');
  if (R) out.push(chip(ICON_EIGHTHS, 'Stijl', esc(R)));
  return out.join('');
}
