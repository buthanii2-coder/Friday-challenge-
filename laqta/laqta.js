/* LAQTA — خمّن المسلسل من لقطة · تحدي الجمعة · by Abdelaziz Alkindi */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('laqta:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('laqta:' + k, JSON.stringify(v)); } catch {} }
};

/* ───────── constants */
const CATS = [
  {k:'ae', ic:'🇦🇪', n:'إماراتية'}, {k:'kw', ic:'🇰🇼', n:'كويتية'}, {k:'sa', ic:'🇸🇦', n:'سعودية'},
  {k:'sy', ic:'🇸🇾', n:'سورية'}, {k:'eg', ic:'🇪🇬', n:'مصرية'}, {k:'tr', ic:'🇹🇷', n:'تركية'},
  {k:'intl', ic:'🌍', n:'أجنبية'}, {k:'tayeb', ic:'📺', n:'الطيبين'}, {k:'cartoon', ic:'🎨', n:'كرتون'}
];
const CATN = Object.fromEntries(CATS.map(c => [c.k, c.n]));
const COUNTRY = {AE:'الإمارات',KW:'الكويت',SA:'السعودية',SY:'سوريا',LB:'لبنان',EG:'مصر',TR:'تركيا',US:'أمريكا',GB:'بريطانيا',ES:'إسبانيا',KR:'كوريا الجنوبية',DE:'ألمانيا',FR:'فرنسا',JP:'اليابان',CA:'كندا',JO:'الأردن',BH:'البحرين',QA:'قطر',OM:'عُمان',IT:'إيطاليا',IN:'الهند',MX:'المكسيك',CO:'كولومبيا',BE:'بلجيكا',AU:'أستراليا'};
const DIFF = {1:{n:'سهل', ic:'🟢', p:100}, 2:{n:'متوسط', ic:'🟠', p:200}, 3:{n:'صعب', ic:'🔴', p:300}, 4:{n:'مستحيل', ic:'⚫', p:500}};
const MODES = [
  {k:'solo',  ic:'🙋', n:'بروحي', d:'اختار القسم والصعوبة، وسجّل أعلى نتيجة لك', tag:'SOLO'},
  {k:'teams', ic:'👥', n:'فريق ضد فريق', d:'٢ إلى ٤ فرق بالدور، والغلط يفتح فرصة السرقة', tag:'TEAMS'},
  {k:'buzz',  ic:'🔔', n:'أسرع واحد', d:'اللقطة للكل، وأول فريق يضغط الجرس يجاوب', tag:'BUZZ'},
  {k:'gen',   ic:'📼', n:'تحدي جيلين', d:'الطيبين ضد Gen Z، كل جيل يخمّن مسلسلات الثاني', tag:'GEN'}
];
const VIEWS = [
  {k:'classic', no:'01', n:'كلاسيك', d:'صورة كاملة وأربع إجابات'},
  {k:'zoom',    no:'02', n:'زووم أوت', d:'تبدأ مكبّرة وتبتعد كل ٥ ثواني'},
  {k:'pixel',   no:'03', n:'بكسلات', d:'مشوّشة وتوضح شوي شوي'},
  {k:'tiles',   no:'04', n:'١٦ مربع', d:'افتح المربعات، كل مربع ينقّص النقاط'},
  {k:'typed',   no:'05', n:'بدون خيارات', d:'اكتب الاسم أو جاوب شفهي'},
  {k:'three',   no:'06', n:'ثلاث لقطات', d:'كل لقطة زيادة تنقّص النقاط'},
  {k:'mix',     no:'∞',  n:'منوّع', d:'كل سؤال بطريقة'}
];
const VIEWN = Object.fromEntries(VIEWS.map(v => [v.k, v]));
const COLORS = ['#ea5530','#111111','#2d5bd7','#1f9d55','#7a4fd8','#e3a21a','#d94f8a','#0e9aa7'];
const HELPS = [
  {k:'fifty', ic:'✂️', n:'حذف إجابتين'}, {k:'year', ic:'📅', n:'سنة العرض'}, {k:'country', ic:'🌍', n:'الدولة'},
  {k:'actor', ic:'🎭', n:'ممثل'}, {k:'double', ic:'✖️٢', n:'دبل النقاط'}, {k:'swap', ic:'🔄', n:'غيّر السؤال'}
];
const SAY = {
  ask: ['شو اسم المسلسل؟', 'منو يتذكر هالمسلسل؟', 'عرفتها ولا نسهّلها عليك؟', 'ركّز زين… شو هالمسلسل؟', 'هاي سهلة… ولا؟'],
  ok: ['صح عليك!', 'كفو!', 'عليك نور!', 'ما شاء الله عليك!'],
  no: ['راحت عليك!', 'أفا… مب هي!', 'قريبة بس لا!'],
  steal: 'فرصة السرقة', timeup: 'خلص الوقت!'
};
const pick = a => a[rnd(a.length)];
const TV_SVG = (s = 9) => {
  const rows = ['200000002','020000020','001111100','111111111','110000211','110222011','110000011','111111111','010000010'];
  const n = rows.length, st = 100 / n; let c = '';
  rows.forEach((r, y) => [...r].forEach((v, x) => {
    const cx = (x + .5) * st, cy = (y + .5) * st;
    c += v === '0' ? `<circle cx="${cx}" cy="${cy}" r="${st * .12}" fill="currentColor" opacity=".2"/>` : `<circle cx="${cx}" cy="${cy}" r="${st * .38}" fill="${v === '2' ? '#ea5530' : 'currentColor'}"/>`;
  }));
  return `<svg class="tvico" viewBox="0 0 100 100" aria-hidden="true">${c}</svg>`;
};

/* ───────── text normalising for typed answers */
const norm = s => String(s || '').toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(^|\s)ال/g, '$1').replace(/\s+/g, '').trim();
function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let p = Array.from({length: n + 1}, (_, i) => i);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
function typedMatch(input, ser) {
  const t = norm(input); if (t.length < 2) return false;
  const names = [ser.ar, ser.en, ...(ser.alias || [])].filter(Boolean).map(norm);
  return names.some(n => n === t || (n.length >= 5 && lev(n, t) <= (n.length >= 9 ? 2 : 1)) || (t.length >= 4 && n.includes(t) && t.length >= n.length * .6));
}

/* ───────── sound (synth, non-musical) */
const SND = {
  ctx: null, on: LS.get('sound', true),
  ac() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
  tone(f, d, type = 'sine', g = .15, slide = 0, t0 = 0) {
    if (!this.on) return; const c = this.ac(); if (!c) return; const t = c.currentTime + t0;
    const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(c.destination); o.start(t); o.stop(t + d + .02);
  },
  noise(d = .25, g = .12, hp = 800) {
    if (!this.on) return; const c = this.ac(); if (!c) return; const len = c.sampleRate * d, b = c.createBuffer(1, len, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); f.type = 'highpass'; f.frequency.value = hp; v.gain.value = g; s.buffer = b; s.connect(f).connect(v).connect(c.destination); s.start();
  },
  ok() { this.tone(660, .09, 'triangle', .2); this.tone(990, .16, 'triangle', .2, 0, .08); this.noise(.18, .05, 3000); },
  bad() { this.tone(180, .35, 'square', .09, -80); this.tone(140, .35, 'sawtooth', .05, -60); },
  tick() { this.tone(1400, .03, 'square', .05); },
  buzz() { this.tone(300, .28, 'sawtooth', .14, 120); },
  click() { this.tone(500, .04, 'triangle', .08); },
  whoosh() { this.noise(.35, .09, 400); },
  open() { this.tone(880, .05, 'sine', .08, 300); },
  steal() { this.tone(420, .12, 'square', .08, 200); this.tone(620, .14, 'square', .08, 200, .12); },
  end() { [0, .1, .2].forEach((t, i) => this.tone(520 + i * 160, .14, 'triangle', .14, 0, t)); this.noise(.4, .05, 2500); }
};

/* ───────── data */
let DB = { series: [], shots: [] }, SER = {}, CUSTOM_COUNT = 0;
const IDB = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { const r = indexedDB.open('laqta', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async get(k, d) { try { const db = await this.open(); return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result ?? d); q.onerror = () => res(d); }); } catch { return d; } },
  async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
};
let BASE = null, PUB = { series: [], shots: [] }, LOCAL = [], OVR = {};
async function loadData() {
  const j = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? r.json() : null; } catch { return null; } };
  BASE = BASE || await j('data/db.json') || { series: [], shots: [] };
  PUB = await j('data/custom.json') || { shots: [] };
  LOCAL = await IDB.get('custom', []);
  OVR = await IDB.get('ovr', {});
  buildDB();
}
function buildDB() {
  const PO = PUB.ovr || {}; const ov = k => ({ ...(PO[k] || {}), ...(OVR[k] || {}) });
  const series = BASE.series.map(s => ({ ...s }));
  const byNorm = {}; series.forEach(s => byNorm[norm(s.ar)] = s);
  const shots = [];
  BASE.shots.forEach(sh => { const o = ov(sh.id); if (o.off) return; shots.push({ ...sh, ...o, src: 'base' }); });
  const addCustom = (c, src) => {
    if (!c || !c.img || !c.s || !c.s.ar) return;
    let s = byNorm[norm(c.s.ar)];
    if (!s) { s = { id: 'c-' + norm(c.s.ar), ...c.s, tags: c.s.tags || [], cast: c.s.cast || [] }; series.push(s); byNorm[norm(s.ar)] = s; }
    else for (const k of ['en', 'cat', 'cc', 'year', 'fact']) if (!s[k] && c.s[k]) s[k] = c.s[k];
    const o = ov(c.id); if (o.off || c.off) return;
    shots.push({ id: c.id, s: s.id, img: c.img, d: +c.d || 2, w: c.w || [], hint: c.hint || '', src, ...o });
  };
  (PUB.shots || []).forEach(c => addCustom(c, 'pub'));
  LOCAL.forEach(c => addCustom(c, 'local'));
  series.forEach(s => { const o = ov('s:' + s.id); if (Object.keys(o).length) Object.assign(s, o); });
  CUSTOM_COUNT = (PUB.shots || []).length + LOCAL.length;
  SER = Object.fromEntries(series.map(s => [s.id, s]));
  DB = { series, shots: shots.filter(sh => SER[sh.s]) };
}
const inCat = (s, k) => k === 'mix' || s.cat === k || (s.tags || []).includes(k);
const genOf = s => (s.year && s.year <= 2003) || (s.tags || []).includes('tayeb') ? 'old' : (s.year >= 2010 ? 'new' : 'mid');
const nameOf = w => SER[w] ? SER[w].ar : String(w);

function suggestWrong(ser, n = 3, exclude = []) {
  const ex = new Set([norm(ser.ar), ...exclude.map(norm)]);
  const pool = DB.series.filter(s => !ex.has(norm(s.ar)));
  const score = s => {
    let v = 0;
    if (s.cc === ser.cc) v += 40; if (s.cat === ser.cat) v += 25;
    if ((s.tags || []).some(t => (ser.tags || []).includes(t))) v += 10;
    if (s.year && ser.year) v += Math.max(0, 25 - Math.abs(s.year - ser.year) * 1.5);
    return v + Math.random() * 12;
  };
  return pool.map(s => [score(s), s]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1].ar);
}
function optionsFor(sh) {
  const ser = SER[sh.s]; const seen = new Set([norm(ser.ar)]); const out = [];
  for (const w of shuffle(sh.w || [])) { const nm = nameOf(w); if (nm && !seen.has(norm(nm))) { seen.add(norm(nm)); out.push(nm); } if (out.length === 3) break; }
  if (out.length < 3) for (const nm of suggestWrong(ser, 6, [...seen])) { if (!seen.has(norm(nm))) { seen.add(norm(nm)); out.push(nm); } if (out.length === 3) break; }
  return shuffle([ser.ar, ...out]);
}

/* ───────── settings */
const DEF = { mode: 'solo', cats: ['mix'], diff: 'mix', view: 'classic', count: 10, time: 30, helps: true, steal: true,
  teams: [{ name: 'الفريق البرتقالي', color: '#ea5530' }, { name: 'الفريق الأسود', color: '#111111' }] };
let SET = Object.assign({}, DEF, LS.get('set', {}));
const saveSet = () => LS.set('set', SET);
(() => { const h = location.hash.replace('#', ''); if (MODES.some(m => m.k === h)) SET.mode = h; })();

/* ───────── shell */
const app = () => $('#app');
let M = null, Q = null, TMR = null, STEPT = null;
function toast(t, ms = 2200) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }
function confetti(col) {
  const cs = [col || '#ea5530', '#111', '#f7f6f2', '#ea5530', '#1f9d55'];
  for (let i = 0; i < 46; i++) {
    const d = document.createElement('i'); d.className = 'cf'; d.style.background = cs[i % cs.length];
    const x = innerWidth / 2 + (Math.random() - .5) * 120, y = innerHeight * .45; d.style.left = x + 'px'; d.style.top = y + 'px';
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, v = 180 + Math.random() * 320;
    d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v + 260}px) scale(.4)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}
function bigWord(t, cls) { const d = document.createElement('div'); d.className = 'bigword ' + cls; d.innerHTML = `<b>${esc(t)}</b>`; document.body.appendChild(d); setTimeout(() => d.remove(), 1000); }
function fs() { const d = document; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const e = d.documentElement; (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e)?.catch?.(() => {}); try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {} } }
const canFS = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
const ICON = {
  snd: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q3.4 4 0 8m3-11q6 7 0 14"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6"/></svg>',
  fs: '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.4 2.65c-1 .65-1.4 1-1.4 2.35m0 3h.02"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5"/></svg>',
  zoom: '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M2 12h3m14 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>'
};
function sndBtn() { return `<button class="ib" data-a="snd" aria-label="الصوت" title="الصوت (M)">${SND.on ? ICON.snd : ICON.mute}</button>`; }

function stopTimers() { clearInterval(TMR); clearInterval(STEPT); TMR = STEPT = null; }

/* ───────── HOME / SETUP */
function poolFor(cats, diff) {
  const c = cats.includes('mix') ? ['mix'] : cats;
  return DB.shots.filter(sh => { const s = SER[sh.s]; return c.some(k => inCat(s, k)) && (diff === 'mix' || +sh.d === +diff); });
}
function catCount(k) { const ids = new Set(DB.series.filter(s => inCat(s, k)).map(s => s.id)); return DB.shots.filter(sh => ids.has(sh.s)).length; }
function bestKey() { return [SET.cats.slice().sort().join('+'), SET.diff].join('|'); }

function renderHome() {
  stopTimers(); M = null; Q = null; document.body.classList.remove('playing');
  const best = LS.get('best', {}); const bk = best[bestKey()];
  const pool = poolFor(SET.cats, SET.diff).length;
  const nSeries = DB.series.filter(s => DB.shots.some(sh => sh.s === s.id)).length;
  const isTeams = SET.mode !== 'solo';
  app().innerHTML = `<div class="wrap scr" id="home">
  <div class="bar">
    <a class="brand" href="../" title="تحدي الجمعة">${TV_SVG()}<div><b>LAQTA</b><small>تحدي الجمعة</small></div></a>
    <div class="tools">${sndBtn()}<button class="ib" data-a="rules" aria-label="كيف نلعب" title="كيف نلعب">${ICON.help}</button><button class="ib" data-a="admin" aria-label="إدارة المحتوى" title="إدارة المحتوى">${ICON.gear}</button>${canFS() ? `<button class="ib" data-a="fs" aria-label="ملء الشاشة" title="ملء الشاشة (F)">${ICON.fs}</button>` : ''}</div>
  </div>
  <div class="hero">
    <div>
      <div class="mono" style="color:var(--or);font-weight:700;font-size:12px">GUESS THE SERIES · LAQTA</div>
      <h1>خمّن المسلسل <em>من لقطة</em></h1>
      <p>لقطة من مسلسل، والوقت يركض. منو يتذكر؟ من فريج ودرب الزلق لين Friends و Squid Game.</p>
      <div class="kpis"><div class="kpi"><b>${DB.shots.length}</b><span>SHOTS</span></div><div class="kpi"><b>${nSeries}</b><span>SERIES</span></div><div class="kpi"><b>6</b><span>VIEWS</span></div><div class="kpi"><b>4</b><span>MODES</span></div></div>
    </div>
    <div class="tvcard">${TV_SVG().replace('class="tvico"', 'class="tvbig" style="color:#f3f2ee"')}<span class="lbl mono">GUESS THE SERIES</span><span class="lbl2 mono">LAQTA</span></div>
  </div>

  <div class="sec"><h2><span class="n">01</span>طريقة اللعب</h2>
    <div class="modes">${MODES.map(m => `<button class="mode ${SET.mode === m.k ? 'on' : ''}" data-a="mode" data-v="${m.k}"><span class="tag mono">${m.tag}</span><span class="ic">${m.ic}</span><b>${m.n}</b><small>${m.d}</small></button>`).join('')}</div>
  </div>

  ${isTeams ? `<div class="sec"><h2><span class="n">02</span>${SET.mode === 'gen' ? 'الجيلين' : 'الفرق'}</h2>${teamsEditor()}</div>` : ''}

  <div class="sec"><h2><span class="n">${isTeams ? '03' : '02'}</span>الأقسام</h2>
    <div class="chips">
      <button class="chip or ${SET.cats.includes('mix') ? 'on' : ''}" data-a="cat" data-v="mix">🎲 منوّع <i>${DB.shots.length}</i></button>
      ${CATS.map(c => { const n = catCount(c.k); return `<button class="chip ${SET.cats.includes(c.k) ? 'on' : ''}" data-a="cat" data-v="${c.k}" ${n ? '' : 'disabled'}>${c.ic} ${c.n} <i>${n}</i></button>`; }).join('')}
    </div>
  </div>

  <div class="row2">
    <div class="sec"><h2><span class="n">${isTeams ? '04' : '03'}</span>الصعوبة</h2>
      <div class="chips">
        <button class="chip or ${SET.diff === 'mix' ? 'on' : ''}" data-a="diff" data-v="mix">📈 متدرّجة</button>
        ${[1, 2, 3, 4].map(d => `<button class="chip ${+SET.diff === d ? 'on' : ''}" data-a="diff" data-v="${d}">${DIFF[d].ic} ${DIFF[d].n} <i>${DIFF[d].p}</i></button>`).join('')}
      </div>
    </div>
    <div class="sec"><h2><span class="n">${isTeams ? '05' : '04'}</span>عدد الأسئلة والوقت</h2>
      <div class="chips">${[5, 10, 15, 20, 30].map(n => `<button class="chip ${SET.count === n ? 'on' : ''}" data-a="count" data-v="${n}">${AR(n)} سؤال</button>`).join('')}</div>
      <div class="chips" style="margin-top:8px">${[15, 20, 30, 45, 60, 0].map(n => `<button class="chip ${SET.time === n ? 'on' : ''}" data-a="time" data-v="${n}">⏱ ${n ? AR(n) + ' ث' : 'بدون'}</button>`).join('')}</div>
    </div>
  </div>

  <div class="sec"><h2><span class="n">${isTeams ? '06' : '05'}</span>طريقة عرض اللقطة</h2>
    <div class="views">${VIEWS.map(v => `<button class="view ${SET.view === v.k ? 'on' : ''}" data-a="view" data-v="${v.k}"><span class="mono">MODE ${v.no}</span><b>${v.n}</b><small>${v.d}</small></button>`).join('')}</div>
  </div>

  <div class="sec"><h2><span class="n">${isTeams ? '07' : '06'}</span>خيارات</h2>
    <div class="chips">
      <button class="chip ${SET.helps ? 'on' : ''}" data-a="tog" data-v="helps">🧰 وسائل المساعدة</button>
      ${SET.mode === 'teams' || SET.mode === 'gen' ? `<button class="chip ${SET.steal ? 'on' : ''}" data-a="tog" data-v="steal">🕵️ فرصة السرقة بنص النقاط</button>` : ''}
    </div>
  </div>

  <div class="cta">
    <button class="btn or big" data-a="start" ${pool ? '' : 'disabled'}>يلا نبدأ ←</button>
    <span class="note">${pool ? `${AR(pool)} لقطة متاحة بهالاختيار` : 'ما في لقطات بهالاختيار، غيّر القسم أو الصعوبة'}</span>
    ${SET.mode === 'solo' ? `<span class="best">🏆 أعلى نتيجة لك هنا: <b>${bk ? bk : '—'}</b></span>` : ''}
  </div>
  <div class="foot"><span>LAQTA · خمّن المسلسل من لقطة · BY ABDELAZIZ ALKINDI</span><span>اللقطات من <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a> ومصادرها، لأغراض المسابقة العائلية${CUSTOM_COUNT ? ` · ${AR(CUSTOM_COUNT)} لقطة مضافة` : ''}</span></div>
  </div>`;
}
function teamsEditor() {
  if (SET.mode === 'gen') {
    const g = genTeams();
    return `<div class="teams">${g.map((t, i) => `<div class="team-ed"><input value="${esc(t.name)}" data-a="gname" data-i="${i}" maxlength="22"><div class="note">${i === 0 ? 'يُسألون عن مسلسلات جديدة (٢٠١٠ وطالع)' : 'يُسألون عن مسلسلات الطيبين (قبل ٢٠٠٤)'}</div><div class="swatches">${COLORS.map(c => `<button class="sw ${t.color === c ? 'on' : ''}" style="background:${c}" data-a="gcol" data-i="${i}" data-v="${c}" aria-label="لون"></button>`).join('')}</div></div>`).join('')}</div>`;
  }
  const T = SET.teams;
  return `<div class="teams">${T.map((t, i) => `<div class="team-ed"><div style="display:flex;gap:6px"><input value="${esc(t.name)}" data-a="tname" data-i="${i}" maxlength="22" aria-label="اسم الفريق">${T.length > 2 ? `<button class="mini red" data-a="tdel" data-i="${i}" aria-label="حذف">✕</button>` : ''}</div><div class="swatches">${COLORS.map(c => `<button class="sw ${t.color === c ? 'on' : ''}" style="background:${c}" data-a="tcol" data-i="${i}" data-v="${c}" aria-label="لون"></button>`).join('')}</div></div>`).join('')}
  ${T.length < 4 ? `<button class="team-ed" data-a="tadd" style="align-items:center;justify-content:center;font-weight:700;border-style:dashed;cursor:pointer">＋ زيد فريق</button>` : ''}</div>`;
}
function genTeams() { const g = LS.get('gen', null); return g || [{ name: 'جيل الطيبين', color: '#ea5530' }, { name: 'جيل Z', color: '#111111' }]; }

function rules() {
  modal(`<h3>كيف نلعب؟</h3>
  <p>تطلع لك لقطة من مسلسل، وعليك تعرف اسمه قبل لا يخلص الوقت.</p>
  <ul>
   <li><b>بروحي:</b> اختار القسم والصعوبة وعدد الأسئلة، ونحفظ أعلى نتيجة لك.</li>
   <li><b>فريق ضد فريق:</b> كل فريق بدوره. إذا غلط، الفرق الثانية تقدر تسرق السؤال بنص النقاط.</li>
   <li><b>أسرع واحد:</b> اللقطة للكل، وأول فريق يضغط جرسه يجاوب (أو أرقام ١ لين ٤ في الكيبورد). إذا غلط تروح الفرصة للباقين. تقدرون تلعبون من جوالاتكم عن طريق زر «أونلاين».</li>
   <li><b>تحدي جيلين:</b> الطيبين ينسألون عن مسلسلات اليوم، و Gen Z عن مسلسلات زمان.</li>
  </ul>
  <p><b>النقاط:</b> 🟢 سهل ١٠٠ · 🟠 متوسط ٢٠٠ · 🔴 صعب ٣٠٠ · ⚫ مستحيل ٥٠٠. في الزووم والبكسلات والمربعات والثلاث لقطات، كل ما كشفت أكثر نقصت النقاط.</p>
  <p><b>المساعدات (مرة وحدة لكل فريق):</b> حذف إجابتين، سنة العرض، الدولة، اسم ممثل، دبل النقاط، تغيير السؤال.</p>
  <p class="note">الكيبورد: ١–٤ للإجابة · Enter التالي · F ملء الشاشة · Z تكبير اللقطة · M الصوت</p>
  <div class="cta"><button class="btn" data-a="close">تمام</button></div>`);
}
function modal(html) { closeModal(); const d = document.createElement('div'); d.className = 'modal'; d.id = 'modal'; d.innerHTML = `<div class="box">${html}</div>`; d.addEventListener('click', e => { if (e.target === d) closeModal(); }); document.body.appendChild(d); }
function closeModal() { $('#modal')?.remove(); }

/* ───────── MATCH */
function startMatch() {
  SND.ac(); SND.whoosh();
  const mode = SET.mode;
  let teams;
  if (mode === 'solo') teams = [{ name: 'أنت', color: '#ea5530' }];
  else if (mode === 'gen') teams = genTeams().map((t, i) => ({ ...t, gen: i === 0 ? 'new' : 'old' }));
  else teams = SET.teams.map(t => ({ ...t }));
  teams = teams.map(t => ({ ...t, score: 0, ok: 0, bad: 0, streak: 0, bestStreak: 0, used: {} }));
  M = { mode, view: SET.view, teams, turn: 0, qi: 0, total: SET.count, used: new Set(), usedSeries: new Set(), log: [], cats: SET.cats.slice(), diff: SET.diff };
  nextQ();
}
function wantDiff(i) {
  if (M.diff !== 'mix') return +M.diff;
  const f = i / Math.max(1, M.total - 1);
  return f < .3 ? 1 : f < .6 ? 2 : f < .88 ? 3 : 4;
}
function pickShot(opts = {}) {
  const seen = new Set(LS.get('seen', []));
  const d = wantDiff(M.qi);
  const gen = M.mode === 'gen' ? M.teams[M.turn].gen : null;
  const view = opts.view;
  let cats = M.cats.includes('mix') ? ['mix'] : M.cats;
  const base = DB.shots.filter(sh => !M.used.has(sh.id) && !(opts.not || []).includes(sh.id));
  const filters = [
    sh => cats.some(k => inCat(SER[sh.s], k)),
    sh => !gen || genOf(SER[sh.s]) === gen,
    sh => view !== 'three' || DB.shots.filter(x => x.s === sh.s).length >= 3,
  ];
  const ok = sh => filters.every(f => f(sh));
  const tiers = [
    sh => ok(sh) && +sh.d === d && !M.usedSeries.has(sh.s) && !seen.has(sh.id),
    sh => ok(sh) && +sh.d === d && !M.usedSeries.has(sh.s),
    sh => ok(sh) && Math.abs(+sh.d - d) <= 1 && !M.usedSeries.has(sh.s),
    sh => ok(sh) && !M.usedSeries.has(sh.s),
    sh => ok(sh),
    sh => filters[0](sh) && filters[2](sh),
    sh => filters[2](sh)
  ];
  for (const t of tiers) { const c = base.filter(t); if (c.length) return c[rnd(c.length)]; }
  return null;
}
function viewFor(i) {
  if (M.view !== 'mix') return M.view;
  const order = ['classic', 'zoom', 'pixel', 'tiles', 'three', 'classic', 'zoom', 'pixel', 'typed', 'tiles'];
  return order[i % order.length];
}
function preload(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

async function nextQ(swapOf) {
  stopTimers(); closeOverlay();
  if (!swapOf && M.qi >= M.total) return final();
  let view = swapOf ? Q.view : viewFor(M.qi);
  let sh = null, img = null, tries = 0, not = swapOf ? [swapOf] : [];
  while (tries++ < 12) {
    sh = pickShot({ view, not });
    if (!sh) { if (view === 'three') { view = 'classic'; continue; } break; }
    img = await preload(sh.img);
    if (img) break;
    M.used.add(sh.id); not.push(sh.id); sh = null; // missing image → never show
  }
  if (!sh) { toast('خلصت اللقطات المتاحة بهالاختيار'); return final(); }
  const ser = SER[sh.s];
  let shots = [sh];
  if (view === 'three') {
    const others = shuffle(DB.shots.filter(x => x.s === sh.s && x.id !== sh.id && !M.used.has(x.id)));
    for (const o of others) { if (shots.length >= 3) break; if (await preload(o.img)) shots.push(o); }
    if (shots.length < 2) view = 'classic';
    shots.forEach(x => M.used.add(x.id));
  }
  M.used.add(sh.id); M.usedSeries.add(sh.s);
  const seen = LS.get('seen', []); seen.push(sh.id); LS.set('seen', seen.slice(-400));
  let d = +sh.d || 2;
  if (swapOf) { /* keep same question number */ } else M.qi++;
  Q = {
    sh, ser, shots, view, d, base: DIFF[d].p, opts: optionsFor(sh), step: 0, shown: 1, opened: new Set(),
    removed: new Set(), double: false, phase: M.mode === 'buzz' ? 'buzz' : 'answer', answering: M.mode === 'buzz' ? -1 : M.turn,
    locked: new Set(), stealFrom: -1, hint: [], left: SET.time, img, fx: sh.fx ?? (.3 + Math.random() * .4), fy: sh.fy ?? (.3 + Math.random() * .4),
    zoomScales: d === 4 ? [9, 6, 4, 2.6, 1.6, 1] : [4.2, 3, 2.1, 1.5, 1], pxSteps: d === 4 ? [5, 8, 12, 18, 28, 46, 0] : [8, 14, 22, 36, 60, 0]
  };
  Q.forceZoom = d === 4 && ['classic', 'typed', 'three'].includes(view);
  renderPlay();
  startQTimers();
}

/* points multiplier */
function mult() {
  const v = Q.view;
  if (v === 'zoom' || Q.forceZoom) return [1, .8, .62, .48, .38, .3][Math.min(Q.step, 5)];
  if (v === 'pixel') return [1, .85, .7, .56, .45, .36, .3][Math.min(Q.step, 6)];
  if (v === 'tiles') return Math.max(.3, 1 - (Q.opened.size - 1) * .06);
  if (v === 'three') return [1, .6, .35][Q.shown - 1];
  return 1;
}
const round10 = n => Math.max(10, Math.round(n / 10) * 10);
function qPoints() { return round10(Q.base * mult() * (Q.double ? 2 : 1)); }

/* ───────── PLAY render */
function renderPlay() {
  document.body.classList.add('playing');
  const vw = VIEWN[Q.view];
  app().innerHTML = `<div id="play">
   <div class="hud">
     <div class="logo">${TV_SVG()}<span>LAQTA</span></div>
     <span class="qn">Q ${String(M.qi).padStart(2, '0')}/${String(M.total).padStart(2, '0')}</span>
     <span class="vm mono">MODE ${vw.no} · ${Q.forceZoom ? 'ZOOM' : Q.view.toUpperCase()}</span>
     <div class="sp"></div>
     <div class="scores" id="scores">${scoresHTML()}</div>
     ${SET.time ? `<div class="timer" id="timer"><svg viewBox="0 0 52 52"><circle class="tr" cx="26" cy="26" r="22"/><circle class="tp" cx="26" cy="26" r="22" stroke-dasharray="138.2" stroke-dashoffset="0"/></svg><b>${Q.left}</b></div>` : ''}
     ${sndBtn()}${canFS() ? `<button class="ib" data-a="fs" aria-label="ملء الشاشة">${ICON.fs}</button>` : ''}
     <button class="ib" data-a="quit" aria-label="خروج" title="إنهاء المباراة">${ICON.x}</button>
   </div>
   <div class="prompt"><h2 id="say">${promptText()}</h2><div style="display:flex;gap:8px;align-items:center"><span class="difpill">${DIFF[Q.d].ic} ${DIFF[Q.d].n}</span><span class="pts" id="pts">${qPoints()}<small>PTS</small></span></div></div>
   <div class="stagewrap"><div class="film" id="film"><div class="shot" id="shot">${shotHTML()}</div></div></div>
   <div class="lower" id="lower">${lowerHTML()}</div>
  </div>`;
  applyView();
}
function promptText() {
  const T = M.teams;
  if (M.mode === 'buzz') return Q.phase === 'buzz' ? `🔔 ${Q.locked.size ? 'الفرصة لباقي الفرق!' : 'منو يعرفها؟ اضغط الجرس!'}` : `<em>${esc(T[Q.answering].name)}</em>، ${pick(SAY.ask)}`;
  if (Q.phase === 'steal') return `🕵️ <em>${SAY.steal}</em>! منو يبي يسرق؟`;
  if (M.mode === 'solo') return Q.ask || (Q.ask = pick(SAY.ask));
  return `الدور على <em>${esc(T[Q.answering].name)}</em>: ${Q.ask || (Q.ask = pick(SAY.ask))}`;
}
function scoresHTML() {
  return M.teams.map((t, i) => `<div class="sc ${M.mode !== 'solo' && i === (Q && Q.answering >= 0 ? Q.answering : -9) ? 'turn' : ''} ${Q && Q.locked.has(i) ? 'out' : ''}" data-i="${i}"><span class="dot" style="background:${t.color}"></span>${M.mode === 'solo' ? '' : `<span>${esc(t.name)}</span>`}<b>${t.score}</b></div>`).join('');
}
function shotHTML() {
  const src = Q.shots[Q.shown - 1].img;
  let h = `<img id="qimg" src="${esc(src)}" alt="" draggable="false">`;
  if (Q.view === 'tiles') h += `<div class="tiles" id="tiles">${Array.from({ length: 16 }, (_, i) => `<button class="tile ${Q.opened.has(i) ? 'open' : ''}" data-a="tile" data-i="${i}" aria-label="افتح مربع ${i + 1}">${String(i + 1).padStart(2, '0')}</button>`).join('')}</div>`;
  if (Q.view === 'three') h += `<div class="thumbs">${Q.shots.slice(0, Q.shown).map((s, i) => `<button class="${i === Q.shown - 1 ? 'on' : ''}" data-a="thumb" data-i="${i}" aria-label="لقطة ${i + 1}"><img src="${esc(s.img)}" alt=""></button>`).join('')}</div>`;
  if (Q.view === 'three') h += `<span class="tag">لقطة ${AR(Q.shown)} من ${AR(Q.shots.length)}</span>`;
  h += `<div class="fx"></div><button class="zoombtn" data-a="lb" aria-label="كبّر اللقطة" title="كبّر (Z)">${ICON.zoom}</button>`;
  return h;
}
function lowerHTML() {
  const T = M.teams; let h = '';
  if (Q.hint.length) h += `<div class="hint">${Q.hint.map(x => `<span>${x}</span>`).join('')}</div>`;
  if (M.mode === 'buzz' && Q.phase === 'buzz') {
    h += `<div class="buzzers">${T.map((t, i) => `<button class="bz ${Q.locked.has(i) ? 'out' : ''}" style="background:${t.color}" data-a="buzz" data-i="${i}">🔔 ${esc(t.name)}<small>KEY ${i + 1}</small></button>`).join('')}</div>`;
    h += `<div class="helps"><div class="sp"></div>${hostBtn()}<button class="hostbtn" data-a="skip">تخطّي ←</button></div>`;
    return h;
  }
  if (Q.phase === 'steal') {
    const cand = T.map((t, i) => i).filter(i => !Q.locked.has(i));
    h += `<div class="banner"><b>🕵️ ${SAY.steal}</b><span>بنص النقاط (${round10(qPoints() / 2)})</span><div style="flex:1"></div>${cand.map(i => `<button class="btn" style="background:${T[i].color}" data-a="steal" data-i="${i}">${esc(T[i].name)} يسرق</button>`).join('')}<button class="btn ghost" data-a="nosteal">محد يبي</button></div>`;
  }
  if (Q.view === 'typed') {
    h += `<div class="typed"><input id="typed" placeholder="اكتب اسم المسلسل…" autocomplete="off" enterkeyhint="send" ${Q.phase === 'steal' ? 'disabled' : ''}><button class="btn or" data-a="typed">جاوب</button></div>
    <div class="oral"><span class="note">أو جاوب شفهي والمقدّم يحكم:</span><button class="mini" style="border-color:var(--ok);color:var(--ok)" data-a="judge" data-v="1">✅ صح</button><button class="mini red" data-a="judge" data-v="0">❌ غلط</button></div>`;
  } else {
    h += `<div class="answers" id="answers">${Q.opts.map((o, i) => `<button class="ans ${Q.removed.has(i) ? 'gone' : ''}" data-a="ans" data-i="${i}" ${Q.phase === 'steal' || Q.removed.has(i) ? 'disabled' : ''}><span class="k mono">${'أبجد'[i]}</span>${esc(o)}</button>`).join('')}</div>`;
  }
  const team = Q.answering >= 0 ? T[Q.answering] : null;
  h += `<div class="helps">`;
  if (SET.helps && team && Q.phase !== 'steal') h += HELPS.map(x => `<button class="help ${x.k === 'double' && Q.double ? 'act' : ''}" data-a="help" data-v="${x.k}" ${team.used[x.k] || (x.k === 'fifty' && Q.view === 'typed') ? 'disabled' : ''} title="${x.n}">${x.ic} ${x.n}</button>`).join('');
  h += `<div class="sp"></div>`;
  if (Q.view === 'three' && Q.shown < Q.shots.length) h += `<button class="help" data-a="more">🎞 لقطة ثانية (−${Q.shown === 1 ? '٤٠' : '٦٥'}٪)</button>`;
  h += hostBtn() + `</div>`;
  return h;
}
function hostBtn() { return `<button class="hostbtn" id="hostBtn" data-a="host" title="يظهر الجواب للمقدّم ٣ ثواني">👁 الجواب للمقدّم</button>`; }
function refreshLower() { const l = $('#lower'); if (l) l.innerHTML = lowerHTML(); const s = $('#scores'); if (s) s.innerHTML = scoresHTML(); const p = $('#say'); if (p) p.innerHTML = promptText(); updPts(); }
function updPts() { const p = $('#pts'); if (p) p.innerHTML = `${qPoints()}<small>PTS</small>`; }

/* view mechanics */
function applyView() {
  const img = $('#qimg'); if (!img) return;
  img.style.transformOrigin = `${Q.fx * 100}% ${Q.fy * 100}%`;
  if (Q.view === 'zoom' || Q.forceZoom) img.style.transform = `scale(${Q.zoomScales[Math.min(Q.step, Q.zoomScales.length - 1)]})`;
  else img.style.transform = '';
  if (Q.view === 'pixel') pixelate();
}
function pixelate() {
  const img = $('#qimg'); const w = Q.pxSteps[Math.min(Q.step, Q.pxSteps.length - 1)];
  if (!w) { img.classList.remove('px'); img.src = Q.sh.img; return; }
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(w * 9 / 16));
    const x = c.getContext('2d'); const I = Q.img; const r = I.naturalWidth / I.naturalHeight, tr = 16 / 9;
    let sw = I.naturalWidth, sh = I.naturalHeight, sx = 0, sy = 0;
    if (r > tr) { sw = sh * tr; sx = (I.naturalWidth - sw) / 2; } else { sh = sw / tr; sy = (I.naturalHeight - sh) / 2; }
    x.drawImage(I, sx, sy, sw, sh, 0, 0, c.width, c.height);
    img.classList.add('px'); img.src = c.toDataURL('image/png');
  } catch { img.classList.remove('px'); img.style.filter = `blur(${(6 - Q.step) * 4}px)`; }
}
function startQTimers() {
  if (SET.time) {
    Q.left = SET.time; drawTimer();
    TMR = setInterval(() => {
      if (!Q || Q.phase === 'done' || $('#modal')) return;
      Q.left--; drawTimer();
      if (Q.left <= 5 && Q.left > 0) SND.tick();
      if (Q.left <= 0) timeUp();
    }, 1000);
  }
  const progressive = Q.view === 'zoom' || Q.view === 'pixel' || Q.forceZoom;
  if (progressive) {
    const every = Q.view === 'pixel' ? 4000 : 5000;
    const max = Q.view === 'pixel' ? Q.pxSteps.length - 1 : Q.zoomScales.length - 1;
    STEPT = setInterval(() => {
      if (!Q || Q.phase === 'done' || $('#modal')) return;
      if (Q.step >= max) { clearInterval(STEPT); return; }
      Q.step++; applyView(); updPts(); SND.whoosh();
    }, every);
  }
  if (Q.view === 'tiles' && !Q.opened.size) { Q.opened.add(rnd(16)); const t = $('#tiles'); if (t) t.innerHTML = $$('.tile', t).map((b, i) => b.outerHTML).join(''); $$('.tile').forEach((b, i) => b.classList.toggle('open', Q.opened.has(i))); }
}
function drawTimer() {
  const t = $('#timer'); if (!t) return; const f = clamp(Q.left / SET.time, 0, 1);
  t.querySelector('.tp').setAttribute('stroke-dashoffset', String(138.2 * (1 - f))); t.querySelector('b').textContent = Math.max(0, Q.left);
  t.classList.toggle('low', Q.left <= 5);
}
function resetTimer(sec) { if (!SET.time) return; Q.left = Math.min(SET.time, sec); drawTimer(); }

/* ───────── answering */
function lockedOut(i) { return Q.locked.has(i); }
function answer(i) {
  if (!Q || Q.phase !== 'answer' || Q.removed.has(i)) return;
  const ok = Q.opts[i] === Q.ser.ar;
  const btn = $$('.ans')[i];
  if (ok) { btn?.classList.add('right'); return resolve(true); }
  btn?.classList.add('wrong'); Q.removed.add(i);
  wrongFx();
  return onWrong();
}
function typedAnswer() {
  if (!Q || Q.phase !== 'answer') return; const v = $('#typed')?.value || '';
  if (!v.trim()) return toast('اكتب اسم المسلسل أول');
  if (typedMatch(v, Q.ser)) return resolve(true);
  Q.lastTyped = v; wrongFx(); toast(`«${v}» مب هي`); onWrong();
}
function judge(ok) { if (!Q || Q.phase !== 'answer') return; if (ok) resolve(true); else { wrongFx(); onWrong(); } }
function wrongFx() { SND.bad(); const f = $('#film'); if (f) { f.classList.remove('shake', 'badf'); void f.offsetWidth; f.classList.add('shake', 'badf'); setTimeout(() => f.classList.remove('badf'), 700); } }
function onWrong() {
  const T = M.teams; const who = Q.answering;
  if (who >= 0) { T[who].bad++; T[who].streak = 0; Q.locked.add(who); }
  if (M.mode === 'buzz') {
    if (Q.locked.size >= T.length) return resolve(false);
    Q.phase = 'buzz'; Q.answering = -1; resetTimer(Math.max(Q.left, 10)); refreshLower(); return;
  }
  if ((M.mode === 'teams' || M.mode === 'gen') && SET.steal && Q.stealFrom < 0 && T.length > 1) {
    Q.stealFrom = who; Q.phase = 'steal'; SND.steal(); refreshLower(); return;
  }
  resolve(false);
}
function steal(i) { if (Q.phase !== 'steal') return; Q.phase = 'answer'; Q.answering = i; Q.isSteal = true; resetTimer(15); refreshLower(); }
function buzz(i) {
  if (!Q || Q.phase !== 'buzz' || Q.locked.has(i)) return;
  SND.buzz(); Q.phase = 'answer'; Q.answering = i; resetTimer(Math.max(10, Math.min(15, SET.time || 15)));
  const b = $$('.bz')[i]; b?.classList.add('win');
  setTimeout(refreshLower, 220);
}
function timeUp() {
  if (!Q || Q.phase === 'done') return;
  SND.bad(); bigWord(SAY.timeup, 'no');
  if (M.mode === 'buzz') { if (Q.phase === 'answer') { Q.locked.add(Q.answering); M.teams[Q.answering].streak = 0; } return resolve(false); }
  if (Q.phase === 'steal') return resolve(false);
  wrongFx(); onWrong();
}
function resolve(ok) {
  if (Q.phase === 'done') return; Q.phase = 'done'; stopTimers();
  const T = M.teams; const who = Q.answering;
  let gain = 0;
  if (ok && who >= 0) {
    gain = qPoints(); if (Q.isSteal) gain = round10(gain / 2);
    T[who].score += gain; T[who].ok++; T[who].streak++; T[who].bestStreak = Math.max(T[who].bestStreak, T[who].streak);
    SND.ok(); confetti(T[who].color); bigWord(Q.isSteal ? 'سرقتوها!' : pick(SAY.ok), 'ok');
    const f = $('#film'); f?.classList.add('good');
    $$('.ans').forEach((b, i) => { if (Q.opts[i] === Q.ser.ar) b.classList.add('right'); });
  } else { bigWord(pick(SAY.no), 'no'); $$('.ans').forEach((b, i) => { if (Q.opts[i] === Q.ser.ar) b.classList.add('right'); }); }
  $('#answers')?.classList.add('locked');
  M.log.push({ id: Q.sh.id, img: Q.sh.img, name: Q.ser.ar, ok, who, gain, steal: !!Q.isSteal });
  if (M.mode !== 'buzz') M.turn = (M.turn + 1) % T.length;
  $('#scores') && ($('#scores').innerHTML = scoresHTML());
  if (gain && who >= 0) { const sc = $$('.sc')[who]; sc?.classList.add('pop'); }
  setTimeout(() => showReveal(ok, who, gain), ok ? 900 : 1000);
}

/* ───────── reveal */
function showReveal(ok, who, gain) {
  if (!M) return;
  const s = Q.ser, T = M.teams;
  const res = ok ? (Q.isSteal ? ['st', 'سرقة ناجحة!'] : ['ok', pick(SAY.ok)]) : ['no', pick(SAY.no)];
  const cast = (s.cast || []).slice(0, 4).join('، ');
  const d = document.createElement('div'); d.className = 'overlay'; d.id = 'reveal';
  d.innerHTML = `<div class="rv">
    <div class="ph"><img src="${esc(Q.shots[0].img)}" alt="${esc(s.ar)}"><span class="res ${res[0]}">${res[1]}</span></div>
    <div class="info">
      <span class="mono">THE ANSWER · ${DIFF[Q.d].n.toUpperCase ? '' : ''}${CATN[s.cat] ? 'مسلسلات ' + CATN[s.cat] : ''}</span>
      <h3>${esc(s.ar)}</h3>${s.en && s.en !== s.ar ? `<div class="en">${esc(s.en)}</div>` : ''}
      <dl class="facts">
        ${s.year ? `<dt>سنة العرض</dt><dd>${AR(s.year)}</dd>` : ''}
        ${s.cc ? `<dt>الدولة</dt><dd>${esc(COUNTRY[s.cc] || s.cc)}</dd>` : ''}
        ${cast ? `<dt>أبرز الممثلين</dt><dd>${esc(cast)}</dd>` : ''}
      </dl>
      ${s.fact ? `<div class="fun">💡 ${esc(s.fact)}</div>` : ''}
      <div class="gain"><div>${who >= 0 && M.mode !== 'solo' ? `<span class="dot" style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${T[who].color}"></span> ${esc(T[who].name)}` : ok ? 'النقاط اللي كسبتها' : 'ما في نقاط هالمرة'}</div><b class="${gain ? '' : 'neg'}">+${gain}</b></div>
      ${!ok && Q.view === 'typed' && Q.lastTyped && Q.answering >= 0 ? `<button class="mini" data-a="override">جوابي «${esc(Q.lastTyped)}» صح، احسبها</button>` : ''}
      <div class="edact"><button class="btn or" data-a="next">${M.qi >= M.total ? 'النتيجة النهائية 🏁' : 'السؤال الجاي ←'}</button><span class="note mono">ENTER</span></div>
      <div class="cr">${Q.sh.src !== 'base' ? 'لقطة مضافة من لوحة المحتوى' : Q.sh.v ? `اللقطة من حلقة على YouTube · <a href="https://www.youtube.com/watch?v=${esc(Q.sh.v)}" target="_blank" rel="noopener">شوف الحلقة ↗</a>` : 'اللقطة: TMDB'}</div>
    </div></div>`;
  document.body.appendChild(d);
  setTimeout(() => d.querySelector('[data-a="next"]')?.focus(), 60);
}
function closeOverlay() { $('#reveal')?.remove(); $('.lb')?.remove(); }
function override() {
  const L = M.log[M.log.length - 1]; const who = Q.answering; if (L.ok || who < 0) return;
  const gain = round10(Q.base * mult() * (Q.double ? 2 : 1) / (Q.isSteal ? 2 : 1));
  M.teams[who].score += gain; M.teams[who].ok++; M.teams[who].bad = Math.max(0, M.teams[who].bad - 1); L.ok = true; L.gain = gain;
  closeOverlay(); SND.ok(); confetti(); showReveal(true, who, gain);
}

/* ───────── helps */
function useHelp(k) {
  const team = M.teams[Q.answering]; if (!team || team.used[k] || Q.phase !== 'answer') return;
  team.used[k] = true; SND.click(); const s = Q.ser;
  if (k === 'fifty') { const wrong = Q.opts.map((o, i) => i).filter(i => Q.opts[i] !== s.ar && !Q.removed.has(i)); shuffle(wrong).slice(0, 2).forEach(i => Q.removed.add(i)); }
  if (k === 'year') Q.hint.push(`📅 سنة العرض: <b>${s.year ? AR(s.year) : 'غير معروفة'}</b>`);
  if (k === 'country') Q.hint.push(`🌍 الدولة: <b>${esc(COUNTRY[s.cc] || s.cc || 'غير معروفة')}</b>`);
  if (k === 'actor') { const c = (s.cast || []); Q.hint.push(`🎭 من الممثلين: <b>${esc(c.length ? c[rnd(Math.min(3, c.length))] : 'غير متوفر')}</b>`); }
  if (k === 'double') { Q.double = true; toast('النقاط دبل على هالسؤال ✖️٢'); }
  if (k === 'swap') { toast('🔄 غيّرنا السؤال'); M.usedSeries.delete(Q.sh.s); return nextQ(Q.sh.id); }
  if (Q.sh.hint && (k === 'year' || k === 'country' || k === 'actor') && !Q.hint.some(h => h.includes('💬'))) Q.hint.push(`💬 ${esc(Q.sh.hint)}`);
  refreshLower();
}
function openTile(i) { if (!Q || Q.phase === 'done' || Q.opened.has(i)) return; Q.opened.add(i); SND.open(); $$('.tile')[i]?.classList.add('open'); updPts(); }
function moreShot() { if (Q.shown >= Q.shots.length || Q.phase === 'done') return; Q.shown++; SND.whoosh(); $('#shot').innerHTML = shotHTML(); applyView(); refreshLower(); }
function hostPeek() {
  $('.hostans')?.remove(); const d = document.createElement('div'); d.className = 'hostans';
  d.innerHTML = `<small>FOR THE HOST ONLY</small>${esc(Q.ser.ar)}`; document.body.appendChild(d); setTimeout(() => d.remove(), 3000);
}
function lightbox() {
  const im = $('#qimg'); if (!im) return; const d = document.createElement('div'); d.className = 'lb';
  const tf = im.style.transform, to = im.style.transformOrigin;
  d.innerHTML = `<div class="in"><img src="${esc(im.src)}" class="${im.className}" style="transform:${tf};transform-origin:${to};object-fit:${tf ? 'cover' : 'contain'}" alt=""></div><button class="ib x" data-a="lbx" aria-label="إغلاق">${ICON.x}</button>`;
  if (Q.view === 'tiles') { const t = $('#tiles').cloneNode(true); t.style.cssText = 'position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:2px'; d.querySelector('.in').appendChild(t); d.querySelector('img').style.objectFit = 'cover'; }
  d.addEventListener('click', e => { if (e.target.closest('[data-a="tile"]')) return; if (!e.target.closest('[data-a="lbx"]') && e.target.tagName !== 'IMG' && e.target !== d.querySelector('.in')) return; if (e.target.closest('[data-a="lbx"]') || e.target === d.querySelector('.in') || e.target.tagName === 'IMG') d.remove(); });
  document.body.appendChild(d);
}

/* ───────── final */
function final() {
  stopTimers(); closeOverlay(); SND.end();
  const T = M.teams; const rank = T.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score);
  let bestMsg = '';
  if (M.mode === 'solo') {
    const best = LS.get('best', {}); const k = [M.cats.slice().sort().join('+'), M.diff].join('|'); const prev = best[k] || 0;
    if (T[0].score > prev) { best[k] = T[0].score; LS.set('best', best); bestMsg = prev ? `🏆 رقم قياسي جديد! (السابق ${prev})` : '🏆 أول نتيجة مسجّلة لك هنا'; }
    else bestMsg = `أعلى نتيجة لك هنا: ${prev}`;
    const hist = LS.get('hist', []); hist.push({ t: Date.now(), s: T[0].score, n: M.total, ok: T[0].ok }); LS.set('hist', hist.slice(-50));
  }
  const tie = rank.length > 1 && rank[0].score === rank[1].score;
  const title = M.mode === 'solo' ? (T[0].ok >= M.total * .7 ? 'ذاكرة تلفزيون!' : T[0].ok >= M.total * .4 ? 'مب شين أبداً' : 'لازم تتابع أكثر 😄') : tie ? 'تعادل!' : `مبروك ${rank[0].name}!`;
  document.body.classList.remove('playing');
  app().innerHTML = `<div class="wrap scr"><div class="bar"><a class="brand" href="../">${TV_SVG()}<div><b>LAQTA</b><small>تحدي الجمعة</small></div></a><div class="tools">${sndBtn()}</div></div>
  <div class="final">
    <div class="mono" style="color:var(--or);font-weight:700">FINAL · ${M.total} SHOTS</div>
    <h1>${esc(title)}</h1>
    ${M.mode === 'solo' ? `<div class="stats"><div class="kpi"><b>${T[0].score}</b><span>POINTS</span></div><div class="kpi"><b>${T[0].ok}/${M.log.length}</b><span>CORRECT</span></div><div class="kpi"><b>${T[0].bestStreak}</b><span>BEST STREAK</span></div></div><p class="best">${esc(bestMsg)}</p>`
    : `<div class="podium">${rank.map((t, r) => `<div class="prow ${r === 0 && !tie ? 'first' : ''}"><span class="rk">${r + 1}</span><span class="dot" style="background:${t.color}"></span><b>${esc(t.name)}</b><span class="note">✓ ${t.ok}</span><span class="s">${t.score}</span></div>`).join('')}</div>`}
    <div class="recap">${M.log.map(l => `<div><img src="${esc(l.img)}" alt="" loading="lazy"><span>${esc(l.name)}</span><i>${l.ok ? (l.steal ? '🕵️' : '✅') : '❌'}</i></div>`).join('')}</div>
    <div class="cta" style="justify-content:center"><button class="btn or big" data-a="again">العب مرة ثانية</button><button class="btn ghost" data-a="homeq">غيّر الإعدادات</button><a class="btn ghost" href="../" style="text-decoration:none">تحدي الجمعة</a></div>
  </div></div>`;
  confetti();
}

/* ───────── events */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, v = b.dataset.v, i = +b.dataset.i;
  if (b.closest('.adm') && !['snd'].includes(a)) return; // admin has its own handler
  switch (a) {
    case 'snd': SND.on = !SND.on; LS.set('sound', SND.on); $$('[data-a="snd"]').forEach(x => x.innerHTML = SND.on ? ICON.snd : ICON.mute); if (SND.on) SND.click(); break;
    case 'fs': fs(); break;
    case 'rules': rules(); break;
    case 'close': closeModal(); break;
    case 'admin': location.hash = 'admin'; break;
    case 'mode': SET.mode = v; saveSet(); SND.click(); renderHome(); break;
    case 'cat': {
      if (v === 'mix') SET.cats = ['mix'];
      else { let c = SET.cats.filter(x => x !== 'mix'); c = c.includes(v) ? c.filter(x => x !== v) : [...c, v]; SET.cats = c.length ? c : ['mix']; }
      saveSet(); SND.click(); renderHome(); break;
    }
    case 'diff': SET.diff = v === 'mix' ? 'mix' : +v; saveSet(); SND.click(); renderHome(); break;
    case 'count': SET.count = +v; saveSet(); SND.click(); renderHome(); break;
    case 'time': SET.time = +v; saveSet(); SND.click(); renderHome(); break;
    case 'view': SET.view = v; saveSet(); SND.click(); renderHome(); break;
    case 'tog': SET[v] = !SET[v]; saveSet(); SND.click(); renderHome(); break;
    case 'tcol': SET.teams[i].color = v; saveSet(); renderHome(); break;
    case 'tdel': SET.teams.splice(i, 1); saveSet(); renderHome(); break;
    case 'tadd': { const used = SET.teams.map(t => t.color); const names = ['الفريق الأزرق', 'الفريق الأخضر', 'الفريق البنفسجي', 'الفريق الذهبي']; SET.teams.push({ name: names[SET.teams.length - 2] || 'فريق ' + (SET.teams.length + 1), color: COLORS.find(c => !used.includes(c)) }); saveSet(); renderHome(); break; }
    case 'gcol': { const g = genTeams(); g[i].color = v; LS.set('gen', g); renderHome(); break; }
    case 'start': startMatch(); break;
    case 'ans': answer(i); break;
    case 'typed': typedAnswer(); break;
    case 'judge': judge(v === '1'); break;
    case 'buzz': buzz(i); break;
    case 'steal': steal(i); break;
    case 'nosteal': resolve(false); break;
    case 'help': useHelp(v); break;
    case 'tile': openTile(i); break;
    case 'more': moreShot(); break;
    case 'thumb': { const im = $('#qimg'); if (im && Q) { im.src = Q.shots[i].img; $$('.thumbs button').forEach((x, j) => x.classList.toggle('on', j === i)); } break; }
    case 'host': hostPeek(); break;
    case 'lb': lightbox(); break;
    case 'lbx': b.closest('.lb')?.remove(); break;
    case 'skip': if (Q && Q.phase !== 'done') resolve(false); break;
    case 'next': nextQ(); break;
    case 'override': override(); break;
    case 'quit': modal(`<h3>تبي تنهي المباراة؟</h3><p>بنعرض النتيجة لين هني.</p><div class="cta"><button class="btn or" data-a="quitok">إي، خلّصها</button><button class="btn ghost" data-a="close">لا، كمّل</button></div>`); break;
    case 'quitok': closeModal(); M.total = M.log.length || 1; final(); break;
    case 'again': startMatch(); break;
    case 'homeq': renderHome(); break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.a === 'tname') { SET.teams[+t.dataset.i].name = t.value.slice(0, 22) || 'فريق'; saveSet(); }
  if (t.dataset.a === 'gname') { const g = genTeams(); g[+t.dataset.i].name = t.value.slice(0, 22) || 'جيل'; LS.set('gen', g); }
});
document.addEventListener('keydown', e => {
  if (location.hash === '#admin') return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') { if (e.key === 'Enter' && e.target.id === 'typed') typedAnswer(); return; }
  const k = e.key.toLowerCase();
  if (k === 'f') fs();
  if (k === 'm') $('[data-a="snd"]')?.click();
  if ($('.lb') && (k === 'escape' || k === 'z')) { $('.lb').remove(); return; }
  if ($('#modal') && k === 'escape') return closeModal();
  if ($('#reveal')) { if (k === 'enter' || k === ' ') { e.preventDefault(); nextQ(); } return; }
  if (!Q || !M) return;
  if (k === 'z') lightbox();
  const n = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : '١٢٣٤'.indexOf(e.key);
  if (n >= 0) { if (Q.phase === 'buzz') buzz(n); else if (Q.phase === 'answer' && Q.view !== 'typed') answer(n); }
});

/* ───────── router */
async function route() {
  if (location.hash === '#admin') { stopTimers(); const m = await import('./admin.js?v=' + (window.LAQTA_V || '1')); m.renderAdmin({ app, DB: () => DB, SER: () => SER, BASE: () => BASE, PUB: () => PUB, IDB, CATS, COUNTRY, DIFF, norm, suggestWrong, reload: async () => { await loadData(); }, esc, AR, toast }); return; }
  if (!M) renderHome();
}
window.addEventListener('hashchange', () => { const h = location.hash.replace('#', ''); if (MODES.some(m => m.k === h)) { SET.mode = h; saveSet(); renderHome(); } else route(); });
loadData().then(route);
window.LAQTA = { get M() { return M; }, get Q() { return Q; }, get DB() { return DB; } };
})();
