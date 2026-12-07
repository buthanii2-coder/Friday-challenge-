#!/usr/bin/env node
/* CODE 25 server job (GitHub Actions). Usage:
     node code25/tools/run.js --mode daily    --trigger schedule   # 50 puzzles 15/20/10/5, once per UAE day, respects auto ON/OFF
     node code25/tools/run.js --mode generate --count 200          # manual "generate now"
     node code25/tools/run.js --mode import                        # validate + add files waiting in data/inbox/
   Storage (all JSON in the repo, served by GitHub Pages):
     code25/data/core.json         embedded core puzzles (never modified here)
     code25/data/daily/DATE.json   puzzles added on that UAE date
     code25/data/config.json       {auto:true|false}
     code25/data/meta.json         totals, history, rejected, duplicates, last success */
'use strict';
const fs = require('fs'), path = require('path');
const G = require('./gen.js'), E = G.E;
const TOOLS = __dirname, DATA = path.join(TOOLS, '..', 'data'), DAILY = path.join(DATA, 'daily'), INBOX = path.join(DATA, 'inbox');
E.load(JSON.parse(fs.readFileSync(path.join(TOOLS, 'vocab.json'), 'utf8')));

const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : undefined; };
const mode = arg('mode') || 'daily', trigger = arg('trigger') || 'manual';
const count = Math.max(0, Math.min(500, parseInt(arg('count') || '50', 10) || 0));
const now = new Date(), date = new Date(now.getTime() + 4 * 3600e3).toISOString().slice(0, 10);   // UAE date (UTC+4, no DST)
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const wr = (f, v, pretty) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, pretty ? 1 : 0) + '\n'); };

const cfg = rd(path.join(DATA, 'config.json'), { auto: true });
const meta = rd(path.join(DATA, 'meta.json'), {});
meta.history = meta.history || []; meta.rejected = meta.rejected || [];
const core = rd(path.join(DATA, 'core.json'), []);
fs.mkdirSync(DAILY, { recursive: true });
const dayFiles = fs.readdirSync(DAILY).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const days = {}; for (const f of dayFiles) days[f.slice(0, 10)] = rd(path.join(DAILY, f), []);
const idx = new G.Index(); core.forEach(p => idx.add(p)); Object.values(days).forEach(a => a.forEach(p => idx.add(p)));
const todays = days[date] || (days[date] = []);
const rec = { at: now.toISOString(), date, trigger, mode, requested: 0, made: 0, rejected: 0, dupes: 0 };

function seqId() { const n = todays.length + 1; return `C25-${date.replace(/-/g, '')}-${String(n).padStart(3, '0')}`; }
function scaled(n) {      // keep the 15/20/10/5 ratio for any count
  const tot = 50, out = G.MIX_DAILY.map(([d, c]) => [d, Math.floor(c * n / tot)]);
  let left = n - out.reduce((a, x) => a + x[1], 0); for (let i = 0; left > 0; i = (i + 1) % out.length, left--) out[i][1]++;
  return out;
}
function generate(plan, src) {
  rec.requested += plan.reduce((a, x) => a + x[1], 0);
  let k = 0;
  const res = G.batch(plan, { date, seed: `${src}:${date}:${now.getTime()}`, index: idx, maxClueUse: Math.max(5, Math.ceil(rec.requested / 9)), idFor: () => `C25-${date.replace(/-/g, '')}-${String(todays.length + (++k)).padStart(3, '0')}` });
  res.puzzles.forEach(p => { p.id = seqId(); p.src = src; p.created = date; todays.push(p); });
  rec.made += res.puzzles.length; rec.rejected += res.rejected.length; rec.dupes += res.dupes;
  meta.rejected.push(...res.rejected);
}

if (mode === 'daily') {
  if (trigger === 'schedule' && cfg.auto === false) rec.skipped = 'auto off';
  else if (todays.filter(p => p.src === 'auto').length >= 50) rec.skipped = 'already done today';
  else generate(G.MIX_DAILY, 'auto');
} else if (mode === 'generate') {
  generate(scaled(count || 50), 'manual');
} else if (mode === 'import') {
  fs.mkdirSync(INBOX, { recursive: true });
  for (const f of fs.readdirSync(INBOX).filter(f => f.endsWith('.json')).sort()) {
    let arr = rd(path.join(INBOX, f), null); if (!Array.isArray(arr)) arr = arr ? [arr] : [];
    for (const x of arr) {
      rec.requested++;
      const p = E.fromAny(x); const id = (x && x.id) || '?';
      const v = p && p.board ? E.validate(p) : { ok: false, errs: ['unknown format'] };
      let why = v.ok ? null : 'structure: ' + v.errs[0];
      if (!why) { const d = idx.check(p); if (d) { why = d; rec.dupes++; } }
      if (why) { rec.rejected++; meta.rejected.push({ id, diff: p && p.diff, reason: why, date }); continue; }
      p.origId = id; p.id = seqId(); p.src = 'import'; p.created = p.created || date; p.status = 'validated';
      idx.add(p); todays.push(p); rec.made++;
    }
    fs.mkdirSync(path.join(INBOX, 'done'), { recursive: true });
    fs.renameSync(path.join(INBOX, f), path.join(INBOX, 'done', f));
  }
} else if (mode === 'stats') { rec.skipped = 'stats'; } else { console.error('unknown mode', mode); process.exit(2); }

// final gate: everything published must pass the structural validator
for (const [d, arr] of Object.entries(days)) {
  const bad = arr.filter(p => !E.validate(p).ok);
  if (bad.length) { console.error('INVALID puzzles in', d, bad.map(p => p.id)); process.exit(1); }
  if (arr.length) wr(path.join(DAILY, d + '.json'), arr);
}

if (rec.skipped && rec.skipped !== 'stats') { console.log(JSON.stringify(rec)); process.exit(0); }   // nothing to do: leave the DB untouched (no commit)
const all = core.concat(...Object.values(days));
const byDiff = {}; all.forEach(p => { byDiff[p.diff] = (byDiff[p.diff] || 0) + 1; });
meta.total = all.length; meta.core = core.length; meta.byDiff = byDiff;
meta.arabic = all.filter(p => p.lang === 'ar').length;
meta.days = Object.keys(days).sort().filter(d => days[d].length).map(d => ({ date: d, count: days[d].length, auto: days[d].filter(p => p.src === 'auto').length }));
meta.rejectedTotal = (meta.rejectedTotal || 0) + rec.rejected;
meta.dupesBlocked = (meta.dupesBlocked || 0) + rec.dupes;
meta.auto = cfg.auto !== false;
meta.schedule = '04:00 UTC = 08:00 Asia/Dubai';
if (mode !== 'stats') meta.history.push(rec); meta.history = meta.history.slice(-120);
meta.rejected = meta.rejected.slice(-300);
const okRun = !rec.skipped && rec.made >= Math.min(rec.requested, mode === 'import' ? 0 : rec.requested);
if (okRun && rec.made) meta.lastSuccess = rec.at;
if (mode !== 'stats') meta.lastRun = rec.at;
wr(path.join(DATA, 'meta.json'), meta, true);
console.log(JSON.stringify(rec));
if (!rec.skipped && mode !== 'import' && rec.made < rec.requested) { console.error('could not reach the requested count'); process.exit(1); }
