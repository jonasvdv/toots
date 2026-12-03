/* What abcjs plays: instrument, metronome, and our fixes to its note list before the audio is made.
   Times in abcjs's note list are in whole notes. */

export const SOUNDFONT = new URL('../soundfont/', import.meta.url).href;

function meterOf(tune) { try { const m = tune.getMeterFraction(); return { num: m.num, den: m.den }; } catch (e) { return { num: 4, den: 4 }; } }
/** Clicks per bar: the beats, or the dotted beats in 6/8, 9/8, 12/8. */
function beatsOf({ num, den }) { return den === 8 && num % 3 === 0 && num > 3 ? num / 3 : num; }

/** abcjs drum pattern: accent on the downbeat. */
function drumPattern(tune) {
  const beats = beatsOf(meterOf(tune));
  return 'd'.repeat(beats) + ' ' + [76, ...Array(beats - 1).fill(77)].join(' ') + ' ' + [110, ...Array(beats - 1).fill(80)].join(' ');
}

/** Swing for every meter (abcjs only swings x/4 and x/8): delay off-beat eighths. */
function swingNotes(tracks, tune, metro) {
  const { den } = meterOf(tune);
  const beat = den === 8 ? 0.125 : 0.25, half = beat / 2, shift = half * (66 / 50 - 1);
  let pickup = 0;
  try { pickup = metro ? 0 : (tune.getPickupLength() || 0); } catch (e) { /* no pickup */ }
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  tracks.forEach((tr) => {
    for (let i = 0; i < tr.length; i++) {
      const ev = tr[i], rel = ev.start - pickup, m = ((rel % beat) + beat) % beat;
      if (eq(m, half) && (i === 0 || tr[i - 1].start <= ev.start - half + 1e-6) && (i === tr.length - 1 || tr[i + 1].start >= ev.start + half - 1e-6)) {
        const old = ev.start; ev.start += shift;
        if (i > 0 && eq(tr[i - 1].end, old)) tr[i - 1].end = ev.start;
      }
    }
  });
}

/** abcjs's metronome treats a multi-bar rest (Z3) as one bar and skips the others. Put a click on every beat
    from the first downbeat to the end, accented on each downbeat, wherever abcjs left one out. */
function fillClicks(tracks, tune) {
  const drum = (n) => n.instrument === 'percussion' || n.instrument === 128; // abcjs's note list names the instrument
  const dt = tracks.find((t) => t.some(drum)); if (!dt) return;
  const drums = dt.filter(drum).sort((a, b) => a.start - b.start); if (!drums.length) return;
  const meter = meterOf(tune), measure = meter.num / meter.den, beat = measure / beatsOf(meter);
  const acc = drums[0], plain = drums.find((n) => n.pitch !== acc.pitch) || acc, len = Math.max(0.01, acc.end - acc.start);
  let end = 0;
  tracks.forEach((t) => t.forEach((n) => { if (!drum(n) && n.end > end) end = n.end; }));
  const have = new Set(drums.map((n) => Math.round(n.start / beat)));
  for (let k = Math.round(acc.start / beat); k * beat < end - 1e-6; k++) {
    if (have.has(k)) continue;
    const t = k * beat, bars = (t - acc.start) / measure, down = Math.abs(bars - Math.round(bars)) < 1e-6;
    dt.push({ ...(down ? acc : plain), start: t, end: t + len });
  }
  dt.sort((a, b) => a.start - b.start);
}

/** abcjs audio parameters. They must sit at the top level: abcjs ignores them nested under "options". */
export function audioParams(tune, { program, swing, metro, onSequence }) {
  const p = { soundFontUrl: SOUNDFONT, program, soundFontVolumeMultiplier: 2.5 };
  p.sequenceCallback = (tracks) => {
    if (swing) swingNotes(tracks, tune, metro);
    if (metro) fillClicks(tracks, tune);
    if (onSequence) onSequence(tracks);
  };
  if (metro) { p.drum = drumPattern(tune); p.drumBars = 1; p.drumIntro = 1; }
  return p;
}
