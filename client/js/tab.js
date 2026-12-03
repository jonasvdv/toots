/* Guitar tablature on top of abcjs's.
   abcjs puts every note on the lowest fret it can, so a melody runs up and down one string. fingerTab() re-fingers
   the tab the way a guitarist would: stay in one hand position (four frets, a finger each) and only shift when the
   music asks for it. */

/** abcjs tab option. Guitar music sounds an octave below the page: abcjs's default tuning assumes that, but with
    clef=treble-8 abcjs already reads the notes at sounding pitch, so the tab then needs the guitar's real tuning. */
export function guitarTab(abc) {
  const t = { instrument: 'guitar' };
  if (/clef\s*=\s*(treble|G)-8\b/.test(abc)) t.tuning = ['E,,', 'A,,', 'D,', 'G,', 'B,', 'E'];
  return t;
}

const OPEN = [64, 59, 55, 50, 45, 40], MAXF = 20; // strings high e .. low E; only the distances between them matter

export function fingerTab(vo, svg) {
  if (!svg || !vo) return;
  const seqs = {};
  vo.lines.forEach((l, li) => {
    if (!l.staff) return;
    l.staff.forEach((st, si) => {
      if (!st.clef || st.clef.type !== 'TAB') return;
      (st.voices || []).forEach((v, vi) => {
        const q = seqs[si + '/' + vi] || (seqs[si + '/' + vi] = []);
        v.forEach((e) => { if (e.el_type !== 'note' || !e.notes || !e.notes.length) return; q.push(e.notes.length === 1 ? { e, li, n: e.notes[0] } : null); });
      });
    });
  });
  // chords stay as abcjs placed them and split the melody into runs
  Object.values(seqs).forEach((q) => {
    let run = [];
    for (const x of q.concat([null])) { if (x) run.push(x); else { if (run.length) fingerRun(run, svg); run = []; } }
  });
}

/* Cheapest path through (string, fret, hand position) states. Index finger reaching back a fret is normal;
   a pinky stretch less so; open strings high up the neck cost a little; shifting costs most. */
function fingerRun(run, svg) {
  const local = (c, pos) => {
    const k = .03 * pos;
    if (c.f === 0) return k + (pos >= 5 ? 1 : .2);
    const d = c.f - pos;
    if (d >= 0 && d <= 3) return k;
    if (d === -1) return k + .3;
    if (d === 4) return k + 1.2;
    return Infinity;
  };
  let prev = null; const steps = [];
  for (const x of run) {
    const pitch = OPEN[x.n.str] + x.n.num, cands = [];
    OPEN.forEach((o, s) => { const f = pitch - o; if (f >= 0 && f <= MAXF) cands.push({ s, f }); });
    const states = [];
    for (const c of cands) for (let pos = 1; pos <= MAXF - 3; pos++) {
      const lc = local(c, pos); if (lc === Infinity) continue;
      let best = prev ? Infinity : 0, from = null;
      if (prev) for (const p of prev) {
        const t = p.cost + (p.pos === pos ? 0 : 2 + .5 * Math.abs(p.pos - pos)) + .15 * Math.abs(p.c.s - c.s);
        if (t < best) { best = t; from = p; }
      }
      states.push({ c, pos, cost: best + lc, from });
    }
    if (!states.length) { prev = null; steps.push(null); continue; }
    steps.push(states); prev = states;
  }
  // walk back from the cheapest end state; a gap (unplayable note) restarts the chain
  let i = steps.length - 1, cur = null;
  while (i >= 0) {
    if (!steps[i]) { i--; cur = null; continue; }
    if (!cur) cur = steps[i].reduce((a, b) => (b.cost < a.cost ? b : a));
    setTabNote(run[i], cur.c, svg); cur = cur.from; i--;
  }
}

/** Move one tab number to another string: new text, and the y of that string's line. */
function setTabNote(x, c, svg) {
  const n = x.n; if (n.str === c.s && n.num === c.f) return;
  const g = x.e.abselem && x.e.abselem.elemset && x.e.abselem.elemset[0];
  const t = g && g.querySelector('text'); if (!t) return;
  const y = +t.getAttribute('y');
  for (const st of svg.querySelectorAll('.abcjs-staff.abcjs-l' + x.li)) {
    const ys = [...st.querySelectorAll('path')].map((p) => parseFloat((p.getAttribute('d') || '').split(' ')[2])).filter((v) => !isNaN(v)).sort((a, b) => a - b);
    if (ys.length !== 6 || y < ys[0] - 2 || y > ys[5] + 12) continue;
    t.setAttribute('y', (y + ys[c.s] - ys[n.str]).toFixed(2));
    (t.querySelector('tspan') || t).textContent = c.f;
    n.str = c.s; n.num = c.f;
    return;
  }
}
