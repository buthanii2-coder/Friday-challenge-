/* CODE 25 engine: vocabulary graph, clue AI, operative AI, puzzle generator + validator.
   Shared by the page and the offline puzzle builder (node). Pure functions, no DOM. */
(function (root) {
  'use strict';
  let V = null;               // {w:[[ar,en,cat,flags]], c:[[ar,en,cat,f,why,[ids]]]}
  let WC = [];                // word id -> cluster ids
  let CLUE_IX = new Map();    // normalized clue text -> cluster ids
  let WORD_IX = new Map();    // normalized word text -> word id

  // ---------- text ----------
  function norm(s) {
    s = String(s || '').trim().toLowerCase();
    s = s.replace(/[ً-ٰٟـ]/g, '')       // tashkeel, tatweel
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    s = s.split(' ').map(t => (t.length > 3 && t.startsWith('ال')) ? t.slice(2) : t).join(' ');
    if (/^[a-z ]+$/.test(s)) s = s.replace(/\b(the|a|an)\b/g, '').replace(/s\b/g, '').replace(/\s+/g, ' ').trim();
    return s;
  }
  // consonant skeleton: catches same-root words (بحر/بحار, sail/sailor)
  function skel(s) {
    const n = norm(s).replace(/\s/g, '');
    if (/[a-z]/.test(n)) return n.replace(/(ing|er|or|ed)$/,'');
    return n.replace(/[اوي]/g, '').replace(/ه$/, '');
  }
  function tooClose(clue, word) {
    const a = norm(clue), b = norm(word);
    if (!a || !b) return false;
    if (a === b) return true;
    const ka = skel(clue), kb = skel(word);
    if (ka === kb && ka.length >= 2) return true;
    if (a.length >= 3 && b.length >= 3 && (b.includes(a) || a.includes(b))) return true;
    if (ka.length >= 3 && kb.length >= 3 && (kb.includes(ka) || ka.includes(kb))) return true;
    return false;
  }

  function load(v) {
    V = v; WC = V.w.map(() => []);
    CLUE_IX = new Map(); WORD_IX = new Map();
    V.c.forEach((c, ci) => {
      c[5].forEach(w => WC[w].push(ci));
      for (const t of [c[0], c[1]]) { const k = norm(t); if (!CLUE_IX.has(k)) CLUE_IX.set(k, []); CLUE_IX.get(k).push(ci); }
    });
    V.w.forEach((w, i) => { WORD_IX.set(norm(w[0]), i); WORD_IX.set(norm(w[1]), i); });
  }
  const word = (i, lang) => typeof i === 'string' ? i : V.w[i][lang === 'en' ? 1 : 0];
  const clueText = (ci, lang) => V.c[ci][lang === 'en' ? 1 : 0];

  // ---------- rng ----------
  function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, r) => a[Math.floor(r() * a.length)];

  // ---------- pools ----------
  // edition: 'classic' | 'kids' | 'gulf'; lang 'ar'|'en'
  function clusterOk(ci, lang, edition) {
    const f = V.c[ci][3];
    if (lang === 'en' && f.includes('g')) return false;
    if (edition === 'kids' && !f.includes('k')) return false;
    return true;
  }
  function wordOk(i, lang, edition) {
    const fl = V.w[i][3];
    if (lang === 'en' && (fl & 4)) return false;
    if (edition === 'kids' && !(fl & 1)) return false;
    return true;
  }
  function pool(lang, edition) { const out = []; for (let i = 0; i < V.w.length; i++) if (wordOk(i, lang, edition)) out.push(i); return out; }

  // ---------- board helpers ----------
  // board: array of 25 word ids; key: string/array of 'M','B','N','A'; rev: array of bool
  function linked(ci, board, rev) {
    if (!(ci >= 0)) return [];
    const set = V.c[ci][5]; const out = [];
    board.forEach((w, p) => { if (!(rev && rev[p]) && set.includes(w)) out.push(p); });
    return out;
  }
  function clueAllowed(text, board, lang) {
    for (const w of board) if (tooClose(text, word(w, lang)) || tooClose(text, word(w, lang === 'en' ? 'ar' : 'en'))) return false;
    return true;
  }

  /* Spymaster AI. Returns ranked clue options for `team`.
     opts: {lang, edition, maxN, minN, risk (0 strict .. 1 loose), rand, avoid:Set of cluster ids already used} */
  function spymaster(board, key, rev, team, opts = {}) {
    const lang = opts.lang || 'ar', maxN = opts.maxN || 3, risk = opts.risk || 0;
    const opp = team === 'M' ? 'B' : 'M';
    const cands = [];
    V.c.forEach((c, ci) => {
      if (opts.edition !== 'any' && lang === 'en' && c[3].includes('g')) return;
      if (opts.avoid && opts.avoid.has(ci)) return;
      const L = linked(ci, board, rev); if (!L.length) return;
      const mine = L.filter(p => key[p] === team);
      if (!mine.length) return;
      const bad = L.filter(p => key[p] === opp).length, ass = L.some(p => key[p] === 'A'), neu = L.filter(p => key[p] === 'N').length;
      if (ass) return;
      if (bad && risk < .5) return;
      if (neu && risk < .2) return;
      if (!clueAllowed(clueText(ci, lang), board, lang)) return;
      const n = Math.min(mine.length, maxN);
      const score = n * 10 - bad * 14 - neu * 5 + (opts.rand ? opts.rand() * 3 : 0);
      cands.push({ ci, text: clueText(ci, lang), n, targets: mine.slice(0, n), all: mine, bad, neu, score, why: c[4] });
    });
    cands.sort((a, b) => b.score - a.score);
    if (!cands.length) {
      // last resort: single-target clue from any cluster of one remaining word, even if neutrals around
      const left = board.map((w, p) => p).filter(p => !rev[p] && key[p] === team);
      for (const p of left) for (const ci of WC[board[p]]) {
        if (!clueAllowed(clueText(ci, lang), board, lang)) continue;
        const L = linked(ci, board, rev); if (L.some(q => key[q] === 'A')) continue;
        return [{ ci, text: clueText(ci, lang), n: 1, targets: [p], all: [p], bad: 0, neu: 0, score: 1, why: V.c[ci][4] }];
      }
      if (left.length) { const p = left[0]; const t = V.w[board[p]][2]; return [{ ci: -1, text: lang === 'en' ? 'Category' : 'فئة', n: 1, targets: [p], all: [p], bad: 0, neu: 0, score: 0, why: t }]; }
    }
    return cands;
  }

  /* Operative AI: given a clue text, rank unrevealed board positions.
     Returns {order:[positions with score], known:boolean} */
  function interpret(text, board, rev) {
    const k = norm(text);
    const score = new Map();
    const add = (p, s) => score.set(p, (score.get(p) || 0) + s);
    let known = false;
    // direct cluster hit
    const cis = CLUE_IX.get(k) || [];
    for (const ci of cis) { known = true; linked(ci, board, rev).forEach(p => add(p, 10)); }
    // clue is itself a vocabulary word: words sharing clusters with it
    const wi = WORD_IX.has(k) ? WORD_IX.get(k) : null;
    if (wi != null) for (const ci of WC[wi]) { known = true; linked(ci, board, rev).forEach(p => add(p, 6)); }
    // fuzzy: clue text close to a cluster title or a word
    if (!known) {
      V.c.forEach((c, ci) => { if (tooClose(text, c[0]) || tooClose(text, c[1])) { known = true; linked(ci, board, rev).forEach(p => add(p, 5)); } });
      V.w.forEach((w, i) => { if (!(tooClose(text, w[0]) || tooClose(text, w[1]))) return; for (const ci of WC[i]) { known = true; linked(ci, board, rev).forEach(p => add(p, 3)); } });
    }
    const order = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([p, s]) => ({ p, s }));
    return { order, known };
  }

  // ---------- puzzle generator ----------
  const DIFF = {
    beginner:     { per: [2, 2], abstract: false, decoys: 0 },
    intermediate: { per: [2, 3], abstract: false, decoys: 1 },
    advanced:     { per: [3, 3], abstract: true,  decoys: 2 },
    expert:       { per: [3, 4], abstract: true,  decoys: 4, nastyAssassin: true }
  };
  function genPuzzle(seed, diff, lang, edition = 'classic', meta = {}) {
    const r = rng(seed), D = DIFF[diff];
    for (let attempt = 0; attempt < 60; attempt++) {
      const start = r() < .5 ? 'M' : 'B';
      const need = { M: start === 'M' ? 9 : 8, B: start === 'M' ? 8 : 9 };
      const used = new Set(); const plan = { M: [], B: [] }; const owner = new Map(); let ok = true;
      let clusterIds = shuffle(V.c.map((_, i) => i), r).filter(ci => clusterOk(ci, lang, edition) && (D.abstract || !V.c[ci][3].includes('a')) && (!meta.allow || meta.allow(ci)));
      if (edition === 'gulf') clusterIds = [...clusterIds.filter(ci => V.c[ci][3].includes('g')), ...clusterIds.filter(ci => !V.c[ci][3].includes('g'))];
      for (const team of ['M', 'B']) {
        let left = need[team];
        for (const ci of clusterIds) {
          if (left <= 0) break;
          if (plan.M.some(x => x.ci === ci) || plan.B.some(x => x.ci === ci)) continue;
          const free = shuffle(V.c[ci][5].filter(w => wordOk(w, lang, edition) && !used.has(w)), r);
          let take = D.per[0] + Math.floor(r() * (D.per[1] - D.per[0] + 1));
          take = Math.min(take, left);
          if (left - take === 1 && D.per[0] > 1 && free.length > take) take++;   // avoid orphan singles
          if (free.length < take || take < 1) continue;
          const ws = free.slice(0, take);
          ws.forEach(w => { used.add(w); owner.set(w, team); });
          plan[team].push({ ci, ws }); left -= take;
        }
        if (left > 0) ok = false;
      }
      if (!ok) continue;
      // all words of chosen clusters are forbidden for the other side / neutrals / assassin
      const forbid = new Set();
      [...plan.M, ...plan.B].forEach(x => V.c[x.ci][5].forEach(w => forbid.add(w)));
      const P = shuffle(pool(lang, edition), r).filter(w => !used.has(w) && !forbid.has(w));
      // decoys: neutrals / opponent-flavoured words that share some OTHER cluster with targets
      const teamWords = [...used];
      const shareOther = w => WC[w].some(ci => !plan.M.concat(plan.B).some(x => x.ci === ci) && V.c[ci][5].some(t => used.has(t)));
      let decoyPool = P.filter(shareOther), plainPool = P.filter(w => !shareOther(w));
      const extra = []; const take = (arr) => { while (arr.length) { const w = arr.shift(); if (!extra.includes(w)) return w; } return null; };
      let nd = D.decoys;
      let assassin = null;
      if (D.nastyAssassin) assassin = take(decoyPool);
      if (assassin == null) assassin = take(plainPool) ?? take(decoyPool);
      if (assassin == null) continue; extra.push(assassin);
      const neutrals = [];
      while (neutrals.length < 7) {
        const w = (nd-- > 0 ? take(decoyPool) : null) ?? take(plainPool) ?? take(decoyPool);
        if (w == null) break; neutrals.push(w); extra.push(w);
      }
      if (neutrals.length < 7) continue;
      const cells = [...teamWords.map(w => [w, owner.get(w)]), ...neutrals.map(w => [w, 'N']), [assassin, 'A']];
      const sh = shuffle(cells, r);
      const board = sh.map(x => x[0]), key = sh.map(x => x[1]).join('');
      const pos = w => board.indexOf(w);
      const clues = { M: plan.M.map(x => ({ c: x.ci, t: x.ws.map(pos) })), B: plan.B.map(x => ({ c: x.ci, t: x.ws.map(pos) })) };
      const pz = { id: meta.id || ('P' + (hash(seed) % 1e8)), lang, diff, edition, cat: V.c[plan[start][0].ci][2], board, key, start, clues, created: meta.created || '', status: 'pending' };
      const v = validate(pz);
      if (!v.ok) continue;
      pz.status = 'validated';
      return pz;
    }
    return null;
  }

  function validate(pz) {
    const errs = [];
    if (!pz || !Array.isArray(pz.board) || pz.board.length !== 25) return { ok: false, errs: ['board must have 25 words'] };
    if (new Set(pz.board).size !== 25) errs.push('duplicate words');
    if (pz.board.some(w => typeof w !== 'string' && !(w >= 0 && w < V.w.length))) errs.push('unknown word id');
    if (pz.board.some(w => typeof w === 'string' && !w.trim())) errs.push('empty word');
    const lang = pz.lang;
    const texts = pz.board.map(w => norm(word(w, lang)));
    if (new Set(texts).size !== 25) errs.push('duplicate word text');
    const k = String(pz.key || '');
    const cnt = { M: 0, B: 0, N: 0, A: 0 }; for (const ch of k) cnt[ch] = (cnt[ch] || 0) + 1;
    const s = pz.start, o = s === 'M' ? 'B' : 'M';
    if (k.length !== 25 || cnt[s] !== 9 || cnt[o] !== 8 || cnt.N !== 7 || cnt.A !== 1) errs.push('key distribution must be 9/8/7/1');
    for (const team of ['M', 'B']) {
      const cov = new Set();
      for (const cl of (pz.clues && pz.clues[team]) || []) {
        const custom = cl.c == null;
        if (!custom && !(cl.c >= 0 && cl.c < V.c.length)) { errs.push('bad clue id'); continue; }
        if (custom && !(cl.text && String(cl.text).trim())) { errs.push('empty clue'); continue; }
        if (!Array.isArray(cl.t)) { errs.push('clue without targets'); continue; }
        const ct = custom ? cl.text : clueText(cl.c, lang);
        const L = custom ? cl.t : linked(cl.c, pz.board, null);
        if (L.some(p => k[p] !== team)) errs.push(`clue "${ct}" touches a non-${team} card`);
        if (!cl.t.length || cl.t.some(p => k[p] !== team || !L.includes(p))) errs.push(`clue "${ct}" targets invalid`);
        if (!clueAllowed(ct, pz.board, lang)) errs.push(`clue "${ct}" is a board word`);
        cl.t.forEach(p => cov.add(p));
      }
      const need = [...k].map((ch, p) => ch === team ? p : -1).filter(p => p >= 0);
      if (need.some(p => !cov.has(p))) errs.push(`team ${team} not fully covered by clues`);
    }
    return { ok: !errs.length, errs };
  }
  function signature(pz) { return pz.board.map(w => norm(word(w, 'ar'))).sort().join('.'); }
  function wordSig(pz) { return pz.board.map(w => norm(word(w, 'ar'))).sort().join('،'); }

  function expand(pz) {   // full human-readable record for export
    const L = pz.lang;
    return {
      id: pz.id, language: L, difficulty: pz.diff, edition: pz.edition, category: pz.cat,
      words: pz.board.map(w => word(w, L)), assignment: [...pz.key].map(ch => ({ M: 'maroon', B: 'blue', N: 'neutral', A: 'assassin' }[ch])),
      startingTeam: pz.start === 'M' ? 'maroon' : 'blue',
      clues: ['M', 'B'].flatMap(t => pz.clues[t].map(cl => ({ team: t === 'M' ? 'maroon' : 'blue', clue: cl.c == null ? cl.text : clueText(cl.c, L), number: cl.t.length, targets: cl.t.map(p => word(pz.board[p], L)), explanation: cl.c == null ? (cl.why || '') : V.c[cl.c][4] }))),
      created: pz.created, validation: pz.status
    };
  }

  function fromExpanded(x) {
    const L = x.language === 'en' ? 'en' : 'ar';
    const mapC = { maroon: 'M', blue: 'B', neutral: 'N', assassin: 'A' };
    const board = (x.words || []).map(t => { const i = WORD_IX.get(norm(t)); return i != null && norm(word(i, L)) === norm(t) ? i : String(t); });
    const key = (x.assignment || []).map(a => mapC[a] || '?').join('');
    const clues = { M: [], B: [] };
    for (const cl of x.clues || []) {
      const team = mapC[cl.team]; if (team !== 'M' && team !== 'B') continue;
      const t = (cl.targets || []).map(w => x.words.findIndex(z => norm(z) === norm(w)));
      const hit = CLUE_IX.get(norm(cl.clue)) || [];
      const ci = hit.find(c => { const Lk = linked(c, board, null); return Lk.length && Lk.every(p => key[p] === team) && t.every(p => Lk.includes(p)); });
      clues[team].push(ci != null ? { c: ci, t } : { text: cl.clue, t, why: cl.explanation || '' });
    }
    return { id: x.id, lang: L, diff: x.difficulty, edition: x.edition || 'classic', cat: x.category || 'mixed', board, key, start: x.startingTeam === 'blue' ? 'B' : 'M', clues, created: x.created || '', status: x.validation || 'pending' };
  }

  // accepts: compact puzzle, expanded export format, or the card-list format (cards/clues/solutions, red = maroon)
  function fromAny(x) {
    if (!x || typeof x !== 'object') return null;
    if (x.board) return x;
    if (x.words) return fromExpanded(x);
    if (Array.isArray(x.cards)) {
      const col = r => ({ red: 'maroon', maroon: 'maroon', blue: 'blue', neutral: 'neutral', assassin: 'assassin', black: 'assassin' }[String(r || '').toLowerCase()] || r);
      const sol = new Map((x.solutions || []).map(s => [s.clueId, s]));
      return fromExpanded({
        id: x.id, language: x.language || 'ar', difficulty: x.difficulty, edition: x.edition, category: x.category, created: x.created || x.createdAt,
        words: x.cards.map(c => c.word), assignment: x.cards.map(c => col(c.role)), startingTeam: col(x.startingTeam),
        clues: (x.clues || []).map(c => { const s = sol.get(c.id) || {}; return { team: col(c.team), clue: c.clue, targets: s.targets || c.targets || [], explanation: s.explanation || c.explanation || '' }; })
      });
    }
    return null;
  }

  // DAILY: 15/20/10/5, Asia/Dubai date string 'YYYY-MM-DD'
  const DAILY_MIX = [['beginner', 15], ['intermediate', 20], ['advanced', 10], ['expert', 5]];
  function daily(date, existingSigs) {
    const out = []; const sigs = new Set(existingSigs || []); let n = 0;
    for (const [d, count] of DAILY_MIX) {
      let made = 0, tries = 0;
      while (made < count && tries < count * 6) {
        tries++;
        const lang = (n % 10 < 6) ? 'ar' : (n % 10 < 9 ? 'en' : 'ar');
        const ed = (n % 10 === 9) ? 'gulf' : 'classic';
        const pz = genPuzzle(`daily:${date}:${d}:${tries}`, d, lang, ed, { id: `D${date.replace(/-/g, '')}-${String(out.length + 1).padStart(2, '0')}`, created: date });
        if (!pz) continue;
        const sg = signature(pz); if (sigs.has(sg)) continue;
        sigs.add(sg); out.push(pz); made++; n++;
      }
    }
    return out;
  }

  const API = { load, norm, skel, tooClose, word, clueText, hash, rng, shuffle, pick, pool, linked, clueAllowed, spymaster, interpret, genPuzzle, validate, signature, wordSig, expand, fromExpanded, fromAny, daily, DIFF, get V() { return V; }, get WC() { return WC; } };
  if (typeof module !== 'undefined') module.exports = API; else root.ENG = API;
})(typeof window !== 'undefined' ? window : globalThis);
