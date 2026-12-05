/* CODE 25 — batch generator + automatic quality control.
   Used by: the offline builder (expansion), the GitHub Actions daily job, and manual "generate now" runs.
   Pure node, no dependencies. Every puzzle is Arabic, built from the curated meaning graph in vocab.json
   (each clue = a real semantic link written by hand, never a random word). */
'use strict';
const E = require('./engine.js');

const MIX_DAILY = [['beginner', 15], ['intermediate', 20], ['advanced', 10], ['expert', 5]];
const LETTER = { beginner: 'B', intermediate: 'I', advanced: 'A', expert: 'X' };

// how many cards two boards may share before we call them near-duplicates
const NEAR_DUP = 17;

function wordsOf(pz) { return pz.board.map(w => E.norm(E.word(w, 'ar'))); }

class Index {          // whole-database duplicate detector
  constructor() { this.sigs = new Set(); this.byWord = new Map(); this.n = 0; }
  add(pz) {
    this.sigs.add(E.signature(pz));
    const id = this.n++;
    for (const w of new Set(wordsOf(pz))) { if (!this.byWord.has(w)) this.byWord.set(w, []); this.byWord.get(w).push(id); }
  }
  check(pz) {
    if (this.sigs.has(E.signature(pz))) return 'exact duplicate of an existing puzzle';
    const cnt = new Map();
    for (const w of new Set(wordsOf(pz))) for (const id of this.byWord.get(w) || []) { const c = (cnt.get(id) || 0) + 1; if (c >= NEAR_DUP) return `near duplicate (${c}/25 same words)`; cnt.set(id, c); }
    return null;
  }
}

/* Quality gate beyond the structural validator:
   - every clue links ≥2 cards (one-word, multi-card clues only)
   - clue words unique inside the puzzle
   - operative simulation: reading the clue, the intended cards must rank first and the
     assassin / rival cards must get no pull at all from that clue
   - explanation present for every clue */
function quality(pz) {
  const v = E.validate(pz); if (!v.ok) return 'structure: ' + v.errs[0];
  const k = pz.key; const seen = new Set();
  for (const team of ['M', 'B']) for (const cl of pz.clues[team]) {
    const text = cl.c == null ? cl.text : E.clueText(cl.c, 'ar');
    if (cl.t.length < 2) return `clue "${text}" covers a single card`;
    if (/\s/.test(text.trim())) return `clue "${text}" is not one word`;
    const nt = E.norm(text); if (seen.has(nt)) return `clue "${text}" repeated`; seen.add(nt);
    const why = cl.c == null ? cl.why : E.V.c[cl.c][4]; if (!why) return `clue "${text}" has no explanation`;
    const { order } = E.interpret(text, pz.board, null);
    const sc = new Map(order.map(o => [o.p, o.s]));
    const minT = Math.min(...cl.t.map(p => sc.get(p) || 0));
    if (!(minT > 0)) return `clue "${text}" does not reach its own cards`;
    for (const [p, s] of sc) {
      if (k[p] === 'A' && s > 0) return `clue "${text}" leads to the assassin`;
      if (k[p] !== team && s >= minT) return `clue "${text}" points at a ${k[p] === 'N' ? 'neutral' : 'rival'} card as strongly as its own`;
    }
  }
  return null;
}

/* generate `plan` ([[diff,count],...]) puzzles.
   opts: {date:'YYYY-MM-DD', idFor(diff, seq, n) -> id, index: Index, seed, maxClueUse} */
function batch(plan, opts) {
  const idx = opts.index, out = [], rejected = [], clueUse = new Map();
  let dupes = 0, n = 0;
  const maxClueUse = opts.maxClueUse || 4;
  for (const [diff, count] of plan) {
    let made = 0, tries = 0;
    while (made < count && tries < count * 60) {
      tries++;
      const edition = diff === 'beginner' && n % 5 === 2 ? 'kids' : (n % 4 === 3 ? 'gulf' : 'classic');
      const tmpId = opts.idFor(diff, made + 1, out.length + 1);
      const pz = E.genPuzzle(`${opts.seed}:${diff}:${tries}`, diff, 'ar', edition, { id: tmpId, created: opts.date, allow: ci => !/\s/.test(E.V.c[ci][0].trim()) && (clueUse.get(ci) || 0) < maxClueUse });
      if (!pz) continue;               // engine could not even build a structurally valid board: silent retry
      let why = quality(pz);
      if (!why) { const d = idx.check(pz); if (d) { why = d; dupes++; } }
      if (!why) {                      // avoid repetitive associations across the batch
        const over = ['M', 'B'].flatMap(t => pz.clues[t]).find(cl => (clueUse.get(cl.c) || 0) >= maxClueUse);
        if (over) why = `clue "${E.clueText(over.c, 'ar')}" already used ${maxClueUse}× in this batch`;
      }
      if (why) { rejected.push({ id: tmpId, diff, reason: why, date: opts.date }); continue; }   // replaced by the next try
      ['M', 'B'].flatMap(t => pz.clues[t]).forEach(cl => clueUse.set(cl.c, (clueUse.get(cl.c) || 0) + 1));
      pz.status = 'validated'; pz.qc = 'passed';
      idx.add(pz); out.push(pz); made++; n++;
    }
  }
  return { puzzles: out, rejected, dupes };
}

module.exports = { E, Index, quality, batch, MIX_DAILY, LETTER, NEAR_DUP };
