/* LAQTA Content Manager — إدارة المحتوى (no code edits needed) */
let C, LOCAL = [], OVR = {}, TAB = 'list', FILTER = { q: '', cat: '', d: '', src: '' }, SHOWN = 60, EDIT = null, DRAFTS = [];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const splitList = s => String(s || '').split(/[،,\n]/).map(x => x.trim()).filter(Boolean);

export async function renderAdmin(ctx) {
  C = ctx; LOCAL = await C.IDB.get('custom', []); OVR = await C.IDB.get('ovr', {});
  if (!C._bound) { C._bound = true; document.addEventListener('click', onClick); document.addEventListener('change', onChange); document.addEventListener('input', onInput); }
  draw();
}
function draw() {
  const { esc, AR } = C; const DB = C.DB();
  C.app().innerHTML = `<div class="wrap scr adm">
   <div class="bar"><a class="brand" href="#" data-x="back"><b style="font-family:var(--f-mono);letter-spacing:.16em">LAQTA</b><small style="display:block;font-weight:700;color:var(--dim)">CONTENT MANAGER</small></a>
   <div class="tools"><button class="mini" data-x="back">← رجوع للعبة</button></div></div>
   <h1>إدارة المحتوى</h1>
   <p class="note">كل اللقطات الحالية: <b>${AR(DB.shots.length)}</b> · المضافة على هالجهاز: <b>${AR(LOCAL.length)}</b> · المنشورة من اللوحة: <b>${AR((C.PUB().shots || []).length)}</b>. التعديلات تنحفظ على هالجهاز، وتقدر تنشرها للكل من تبويب «تصدير ونشر».</p>
   <div class="tabs">
     <button class="${TAB === 'list' ? 'on' : ''}" data-x="tab" data-v="list">🗂 اللقطات</button>
     <button class="${TAB === 'add' ? 'on' : ''}" data-x="tab" data-v="add">➕ رفع دفعة صور</button>
     <button class="${TAB === 'io' ? 'on' : ''}" data-x="tab" data-v="io">⇅ استيراد، تصدير ونشر</button>
   </div>
   <datalist id="serlist">${DB.series.map(s => `<option value="${esc(s.ar)}">`).join('')}</datalist>
   <div id="admbody">${TAB === 'list' ? listHTML() : TAB === 'add' ? addHTML() : ioHTML()}</div>
  </div>`;
}

/* ── list */
function rows() {
  const DB = C.DB(), SER = C.SER(), n = C.norm(FILTER.q);
  const all = DB.shots.map(sh => ({ sh, s: SER[sh.s] }));
  // include disabled base shots so they can be re-enabled
  C.BASE().shots.forEach(sh => { if ((OVR[sh.id] || {}).off) all.push({ sh: { ...sh, src: 'base', off: true }, s: SER[sh.s] || { ar: sh.s } }); });
  return all.filter(({ sh, s }) => (!n || C.norm(s.ar + ' ' + (s.en || '')).includes(n)) && (!FILTER.cat || s.cat === FILTER.cat || (s.tags || []).includes(FILTER.cat)) && (!FILTER.d || +sh.d === +FILTER.d) && (!FILTER.src || sh.src === FILTER.src || (FILTER.src === 'off' && sh.off)));
}
function listHTML() {
  const { esc, AR, CATS, DIFF } = C; const R = rows();
  return `${EDIT ? editorHTML(EDIT) : ''}
  <div class="filters">
    <input type="search" placeholder="دوّر باسم المسلسل…" value="${esc(FILTER.q)}" data-f="q">
    <select data-f="cat"><option value="">كل الأقسام</option>${CATS.map(c => `<option value="${c.k}" ${FILTER.cat === c.k ? 'selected' : ''}>${c.ic} ${c.n}</option>`).join('')}</select>
    <select data-f="d"><option value="">كل المستويات</option>${[1, 2, 3, 4].map(d => `<option value="${d}" ${+FILTER.d === d ? 'selected' : ''}>${DIFF[d].ic} ${DIFF[d].n}</option>`).join('')}</select>
    <select data-f="src"><option value="">كل المصادر</option><option value="base" ${FILTER.src === 'base' ? 'selected' : ''}>الأساسية</option><option value="local" ${FILTER.src === 'local' ? 'selected' : ''}>مضافة هني</option><option value="pub" ${FILTER.src === 'pub' ? 'selected' : ''}>منشورة</option><option value="off" ${FILTER.src === 'off' ? 'selected' : ''}>موقفة</option></select>
    <span class="note">${AR(R.length)} نتيجة</span>
  </div>
  <div class="glist">${R.slice(0, SHOWN).map(({ sh, s }) => `<button class="gi ${sh.off ? 'off' : ''}" data-x="edit" data-v="${esc(sh.id)}"><div class="im"><img src="${esc(sh.img)}" loading="lazy" alt=""><i>${DIFF[sh.d]?.ic || ''} ${DIFF[sh.d]?.n || ''}</i>${sh.src !== 'base' ? `<u>${sh.src === 'local' ? 'مضافة' : 'منشورة'}</u>` : ''}</div><div class="t">${esc(s.ar)}<small>${esc(C.COUNTRY[s.cc] || '')} ${s.year ? '· ' + s.year : ''}${sh.off ? ' · موقفة' : ''}</small></div></button>`).join('')}</div>
  ${R.length > SHOWN ? `<div class="cta" style="justify-content:center"><button class="btn ghost" data-x="more">عرض المزيد</button></div>` : ''}`;
}
function findShot(id) {
  const DB = C.DB(), SER = C.SER();
  let sh = DB.shots.find(x => x.id === id);
  if (!sh) { const b = C.BASE().shots.find(x => x.id === id); if (b) sh = { ...b, ...(OVR[b.id] || {}), src: 'base', off: true }; }
  if (!sh) return null;
  return { sh, s: SER[sh.s] || {} };
}

/* ── form */
function formHTML(key, d) {
  const { esc, CATS, COUNTRY, DIFF } = C; const s = d.s || {};
  const w = (d.w || []).map(x => C.SER()[x] ? C.SER()[x].ar : x);
  return `<div class="fgrid" data-form="${esc(key)}">
    <label class="fld"><span>اسم المسلسل (الإجابة الصحيحة)</span><input name="ar" list="serlist" value="${esc(s.ar || '')}" placeholder="مثلاً: درب الزلق" required></label>
    <label class="fld"><span>الاسم بالإنجليزي</span><input name="en" value="${esc(s.en || '')}" dir="auto"></label>
    <label class="fld"><span>التصنيف</span><select name="cat">${CATS.map(c => `<option value="${c.k}" ${s.cat === c.k ? 'selected' : ''}>${c.ic} ${c.n}</option>`).join('')}</select></label>
    <label class="fld"><span>الدولة</span><select name="cc"><option value="">—</option>${Object.entries(COUNTRY).map(([k, v]) => `<option value="${k}" ${s.cc === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>سنة الإنتاج</span><input name="year" type="number" min="1950" max="2030" value="${esc(s.year || '')}"></label>
    <label class="fld"><span>مستوى الصعوبة</span><select name="d">${[1, 2, 3, 4].map(x => `<option value="${x}" ${+d.d === x ? 'selected' : ''}>${DIFF[x].ic} ${DIFF[x].n} (${DIFF[x].p})</option>`).join('')}</select></label>
    <label class="fld full"><span>أسماء الممثلين (افصل بفاصلة)</span><input name="cast" value="${esc((s.cast || []).join('، '))}"></label>
    <label class="fld full"><span>أسماء ثانية مقبولة للإجابة المكتوبة (اختياري)</span><input name="alias" value="${esc((s.alias || []).join('، '))}"></label>
    <div class="fld full"><span>ثلاث إجابات خاطئة مقنعة</span><div class="rowin">${[0, 1, 2].map(i => `<input name="w${i}" list="serlist" value="${esc(w[i] || '')}">`).join('')}<button type="button" class="mini or" data-x="suggest" data-v="${esc(key)}">✨ اقترح</button></div></div>
    <label class="fld full"><span>تلميح (يظهر مع وسائل المساعدة)</span><input name="hint" value="${esc(d.hint || '')}"></label>
    <label class="fld full"><span>معلومة ممتعة (تظهر في شاشة الإجابة)</span><textarea name="fact" rows="2">${esc(s.fact || '')}</textarea></label>
    <label class="fld full" style="flex-direction:row;align-items:center;gap:14px"><span><input type="checkbox" name="tayeb" ${(s.tags || []).includes('tayeb') ? 'checked' : ''}> من مسلسلات الطيبين</span><span><input type="checkbox" name="cartoon" ${(s.tags || []).includes('cartoon') || s.cat === 'cartoon' ? 'checked' : ''}> كرتون</span></label>
  </div>`;
}
function readForm(key) {
  const f = $(`[data-form="${CSS.escape(key)}"]`); const g = n => f.querySelector(`[name="${n}"]`);
  const cat = g('cat').value; const tags = [];
  const ccCat = { AE: 'ae', KW: 'kw', SA: 'sa', SY: 'sy', LB: 'sy', EG: 'eg', TR: 'tr' }[g('cc').value];
  if (cat === 'cartoon' && ccCat) tags.push(ccCat);
  if (g('tayeb').checked) tags.push('tayeb'); if (g('cartoon').checked && cat !== 'cartoon') tags.push('cartoon');
  return {
    s: { ar: g('ar').value.trim(), en: g('en').value.trim(), cat, tags, cc: g('cc').value, year: +g('year').value || null, cast: splitList(g('cast').value), alias: splitList(g('alias').value), fact: g('fact').value.trim() },
    d: +g('d').value, w: [0, 1, 2].map(i => g('w' + i).value.trim()).filter(Boolean), hint: g('hint').value.trim()
  };
}
function fillFromSeries(key) {
  const f = $(`[data-form="${CSS.escape(key)}"]`); if (!f) return; const name = f.querySelector('[name="ar"]').value;
  const s = C.DB().series.find(x => C.norm(x.ar) === C.norm(name)); if (!s) return;
  const set = (n, v) => { const el = f.querySelector(`[name="${n}"]`); if (el && !el.value && v) el.value = v; };
  set('en', s.en); set('year', s.year); set('cast', (s.cast || []).join('، ')); set('fact', s.fact); set('alias', (s.alias || []).join('، '));
  f.querySelector('[name="cat"]').value = s.cat || 'mix'; if (s.cc) f.querySelector('[name="cc"]').value = s.cc;
  f.querySelector('[name="tayeb"]').checked = (s.tags || []).includes('tayeb');
}
function suggest(key) {
  const v = readForm(key); if (!v.s.ar) return C.toast('اكتب اسم المسلسل أول');
  const out = C.suggestWrong(v.s, 3, []);
  const f = $(`[data-form="${CSS.escape(key)}"]`); out.forEach((n, i) => f.querySelector(`[name="w${i}"]`).value = n);
}

/* ── editor */
function editorHTML(id) {
  const r = findShot(id); if (!r) return '';
  const { sh, s } = r; const { esc } = C;
  const src = sh.src === 'base' ? 'لقطة أساسية' : sh.src === 'local' ? 'مضافة على هالجهاز' : 'منشورة';
  return `<div class="editor" id="editor"><div><div class="im"><img src="${esc(sh.img)}" alt=""></div><p class="note">${src} · <span class="mono">${esc(sh.id)}</span></p></div>
   <div>${formHTML('e', { ...sh, s })}
   <div class="edact"><button class="btn or" data-x="save" data-v="${esc(sh.id)}">حفظ</button>
   ${sh.off ? `<button class="mini" data-x="enable" data-v="${esc(sh.id)}">رجّعها للعبة</button>` : `<button class="mini red" data-x="disable" data-v="${esc(sh.id)}">${sh.src === 'local' ? 'احذفها' : 'وقّفها'}</button>`}
   <button class="mini" data-x="close">إغلاق</button><span class="note">تعديل بيانات المسلسل ينطبق على كل لقطاته.</span></div></div></div>`;
}
async function saveEdit(id) {
  const r = findShot(id); if (!r) return; const v = readForm('e'); if (!v.s.ar) return C.toast('اسم المسلسل مطلوب');
  if (v.w.length < 3) return C.toast('حط ثلاث إجابات خاطئة أو اضغط «اقترح»');
  const { sh, s } = r;
  if (sh.src === 'local') { const i = LOCAL.findIndex(x => x.id === id); LOCAL[i] = { ...LOCAL[i], s: v.s, d: v.d, w: v.w, hint: v.hint }; await C.IDB.set('custom', LOCAL); }
  else {
    OVR[id] = { ...(OVR[id] || {}), d: v.d, w: v.w, hint: v.hint };
    const so = {}; for (const k of ['ar', 'en', 'cat', 'cc', 'year', 'cast', 'alias', 'fact', 'tags']) if (JSON.stringify(v.s[k] ?? '') !== JSON.stringify(s[k] ?? (k === 'tags' || k === 'cast' || k === 'alias' ? [] : ''))) so[k] = v.s[k];
    if (Object.keys(so).length) OVR['s:' + s.id] = { ...(OVR['s:' + s.id] || {}), ...so };
    await C.IDB.set('ovr', OVR);
  }
  await C.reload(); C.toast('انحفظ ✓'); EDIT = null; draw();
}
async function setOff(id, off) {
  const r = findShot(id); if (!r) return;
  if (r.sh.src === 'local' && off) { if (!confirmBox('تحذف هاللقطة نهائياً من هالجهاز؟')) return; LOCAL = LOCAL.filter(x => x.id !== id); await C.IDB.set('custom', LOCAL); }
  else { OVR[id] = { ...(OVR[id] || {}), off }; if (!off) delete OVR[id].off; await C.IDB.set('ovr', OVR); }
  await C.reload(); EDIT = null; draw(); C.toast(off ? 'توقفت' : 'رجعت للعبة');
}
function confirmBox(t) { return window.confirm(t); }

/* ── batch upload */
function addHTML() {
  return `<label class="drop" id="drop"><b>اسحب الصور هني أو اضغط للاختيار</b><span class="note">تقدر تختار مجموعة صور مرة وحدة (JPG، PNG، WEBP). نصغّرها تلقائياً لين ١٢٨٠ بكسل.</span><input type="file" id="files" accept="image/*" multiple hidden></label>
  <div id="drafts" style="margin-top:14px">${DRAFTS.map(draftHTML).join('')}</div>
  ${DRAFTS.length ? `<div class="cta"><button class="btn or" data-x="saveall">حفظ الكل (${C.AR(DRAFTS.length)})</button><button class="btn ghost" data-x="clrdrafts">إلغاء</button></div>` : ''}`;
}
function draftHTML(d) {
  return `<div class="editor" data-draft="${d.id}"><div><div class="im"><img src="${d.img}" alt=""></div><p class="note">${C.esc(d.name)}</p><button class="mini red" data-x="rmdraft" data-v="${d.id}">شيلها</button></div><div>${formHTML(d.id, { d: 2, s: {} })}</div></div>`;
}
async function toImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, 1280 / im.naturalWidth); const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    let d = c.toDataURL('image/webp', .8); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', .84);
    return d;
  } finally { URL.revokeObjectURL(url); }
}
async function addFiles(list) {
  const files = [...list].filter(f => f.type.startsWith('image/')); if (!files.length) return;
  C.toast(`نجهّز ${files.length} صورة…`);
  for (const f of files) { try { DRAFTS.push({ id: uid(), img: await toImage(f), name: f.name }); } catch { C.toast('ما قدرنا نقرا ' + f.name); } }
  draw();
}
async function saveAll() {
  const ok = [], bad = [];
  for (const d of DRAFTS) {
    const v = readForm(d.id);
    if (!v.s.ar || v.w.length < 3) { bad.push(d); continue; }
    ok.push({ id: d.id, img: d.img, s: v.s, d: v.d, w: v.w, hint: v.hint, added: Date.now() });
  }
  if (!ok.length) return C.toast('كمّل اسم المسلسل والإجابات الخاطئة لكل صورة');
  LOCAL = LOCAL.concat(ok); await C.IDB.set('custom', LOCAL);
  const keep = new Set(bad.map(b => b.id)); DRAFTS = DRAFTS.filter(d => keep.has(d.id));
  await C.reload(); draw(); C.toast(`انضافت ${ok.length} لقطة ✓${bad.length ? ` · ${bad.length} ناقصة بيانات` : ''}`);
}

/* ── import / export / publish */
function ioHTML() {
  const gh = JSON.parse(localStorage.getItem('laqta:gh') || '{}');
  return `<div class="card"><h3>تصدير JSON</h3><p class="note">ملف واحد فيه البيانات والصور المضافة. تقدر ترفعه على جهاز ثاني من «استيراد».</p>
    <div class="edact"><button class="btn" data-x="exp" data-v="custom">تصدير المضاف والتعديلات</button><button class="btn ghost" data-x="exp" data-v="all">تصدير قاعدة البيانات كاملة</button></div></div>
  <div class="card"><h3>استيراد JSON</h3><p class="note">يقبل ملف «المضاف» أو قاعدة بيانات كاملة بنفس الصيغة. اللقطات المكررة ما تنضاف مرتين.</p>
    <label class="btn ghost" style="cursor:pointer">اختار ملف JSON<input type="file" id="impf" accept="application/json,.json" hidden></label></div>
  <div class="card"><h3>نشر للكل على الموقع (GitHub)</h3>
    <p class="note">ينشر اللقطات المضافة والتعديلات في ملف <span class="mono">laqta/data/custom.json</span> بالمستودع، فتطلع لكل اللي يلعبون. يحتاج مفتاح GitHub (Fine-grained token) بصلاحية Contents: Read and write على المستودع. المفتاح ينحفظ على هالجهاز بس.</p>
    <div class="fgrid">
      <label class="fld"><span>المستودع</span><input id="ghrepo" value="${C.esc(gh.repo || 'buthanii2-coder/Friday-challenge-')}" dir="ltr"></label>
      <label class="fld"><span>المجلد داخل المستودع</span><input id="ghdir" value="${C.esc(gh.dir || 'laqta')}" dir="ltr"></label>
      <label class="fld full"><span>المفتاح (token)</span><input id="ghtok" type="password" value="${C.esc(gh.tok || '')}" dir="ltr" autocomplete="off"></label>
    </div>
    <div class="edact"><button class="btn or" data-x="publish">انشر الحين (${C.AR(LOCAL.length)} لقطة + التعديلات)</button><span class="note" id="pubst"></span></div></div>
  <div class="card"><h3>تنظيف</h3><div class="edact"><button class="mini red" data-x="wipe">امسح المضاف والتعديلات من هالجهاز</button></div></div>`;
}
function download(name, obj) {
  const b = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }); const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function exp(kind) {
  const day = new Date().toISOString().slice(0, 10);
  if (kind === 'custom') return download(`laqta-custom-${day}.json`, { v: 1, kind: 'laqta-custom', shots: [...(C.PUB().shots || []), ...LOCAL], ovr: { ...(C.PUB().ovr || {}), ...OVR } });
  const DB = C.DB(); download(`laqta-db-${day}.json`, { v: 1, kind: 'laqta-db', series: DB.series, shots: DB.shots.map(({ src, ...x }) => x) });
}
async function imp(file) {
  let j; try { j = JSON.parse(await file.text()); } catch { return C.toast('الملف مب JSON صحيح'); }
  const have = new Set([...C.DB().shots.map(s => s.id), ...LOCAL.map(s => s.id)]); const haveImg = new Set(C.DB().shots.map(s => s.img));
  let add = 0;
  const pushC = c => { if (!c || !c.img || !c.s || !c.s.ar || haveImg.has(c.img)) return; if (have.has(c.id)) c.id = uid(); LOCAL.push({ id: c.id || uid(), img: c.img, s: c.s, d: +c.d || 2, w: c.w || [], hint: c.hint || '', added: Date.now() }); have.add(c.id); haveImg.add(c.img); add++; };
  if (Array.isArray(j.shots) && j.shots.some(s => s.s && typeof s.s === 'object')) j.shots.forEach(pushC);
  else if (Array.isArray(j.series) && Array.isArray(j.shots)) {
    const S = Object.fromEntries(j.series.map(s => [s.id, s]));
    j.shots.forEach(sh => { const s = S[sh.s]; if (!s) return; pushC({ ...sh, s: { ar: s.ar, en: s.en, cat: s.cat, tags: s.tags, cc: s.cc, year: s.year, cast: s.cast, alias: s.alias, fact: s.fact }, w: (sh.w || []).map(w => S[w] ? S[w].ar : w) }); });
  } else return C.toast('ما عرفنا صيغة الملف');
  if (j.ovr && typeof j.ovr === 'object') { OVR = { ...j.ovr, ...OVR }; await C.IDB.set('ovr', OVR); }
  await C.IDB.set('custom', LOCAL); await C.reload(); draw(); C.toast(`انضافت ${add} لقطة جديدة`);
}
async function publish() {
  const repo = $('#ghrepo').value.trim(), dir = $('#ghdir').value.trim().replace(/^\/|\/$/g, ''), tok = $('#ghtok').value.trim();
  if (!tok) return C.toast('حط المفتاح أول');
  localStorage.setItem('laqta:gh', JSON.stringify({ repo, dir, tok }));
  const st = $('#pubst'); const say = t => st.textContent = t;
  const api = async (path, opt = {}) => { const r = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { ...opt, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', ...(opt.headers || {}) } }); if (!r.ok && !(opt.method !== 'PUT' && r.status === 404)) throw new Error(r.status + ' ' + (await r.text()).slice(0, 120)); return r.status === 404 ? null : r.json(); };
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  try {
    const cur = await api(`${dir}/data/custom.json`);
    let pub = { v: 1, shots: [], ovr: {} };
    if (cur && cur.content) pub = JSON.parse(decodeURIComponent(escape(atob(cur.content.replace(/\n/g, '')))));
    const shots = pub.shots || [];
    let n = 0;
    for (const c of LOCAL) {
      let img = c.img;
      if (img.startsWith('data:')) {
        const ext = img.startsWith('data:image/webp') ? 'webp' : 'jpg'; const path = `img/c/${c.id}.${ext}`;
        say(`نرفع الصور… ${++n}/${LOCAL.length}`);
        await api(`${dir}/${path}`, { method: 'PUT', body: JSON.stringify({ message: `LAQTA: add shot ${c.id}`, content: img.split(',')[1] }) }).catch(e => { if (!String(e).startsWith('422')) throw e; });
        img = path;
      }
      shots.push({ ...c, img });
    }
    const body = { v: 1, updated: new Date().toISOString(), shots, ovr: { ...(pub.ovr || {}), ...OVR } };
    say('نحدّث قاعدة البيانات…');
    await api(`${dir}/data/custom.json`, { method: 'PUT', body: JSON.stringify({ message: `LAQTA: content manager update (${shots.length} custom shots)`, content: b64(JSON.stringify(body)), ...(cur ? { sha: cur.sha } : {}) }) });
    LOCAL = []; OVR = {}; await C.IDB.set('custom', LOCAL); await C.IDB.set('ovr', OVR);
    say('تم النشر ✓ يطلع للكل خلال دقايق (GitHub Pages)'); await C.reload();
  } catch (e) { say('ما تم النشر: ' + e.message); }
}

/* ── events */
async function onClick(e) {
  const b = e.target.closest('[data-x]'); if (!b || !b.closest('.adm')) return;
  const x = b.dataset.x, v = b.dataset.v;
  if (b.tagName === 'A') e.preventDefault();
  switch (x) {
    case 'back': history.replaceState(null, '', location.pathname); location.reload(); break;
    case 'tab': TAB = v; EDIT = null; draw(); break;
    case 'more': SHOWN += 60; draw(); break;
    case 'edit': EDIT = v; draw(); scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'close': EDIT = null; draw(); break;
    case 'save': saveEdit(v); break;
    case 'disable': setOff(v, true); break;
    case 'enable': setOff(v, false); break;
    case 'suggest': suggest(v); break;
    case 'rmdraft': DRAFTS = DRAFTS.filter(d => d.id !== v); draw(); break;
    case 'clrdrafts': DRAFTS = []; draw(); break;
    case 'saveall': saveAll(); break;
    case 'exp': exp(v); break;
    case 'publish': publish(); break;
    case 'wipe': if (confirmBox('أكيد؟ بينمسح كل المضاف والتعديلات اللي ما انتشرت.')) { LOCAL = []; OVR = {}; await C.IDB.set('custom', []); await C.IDB.set('ovr', {}); await C.reload(); draw(); } break;
  }
}
function onChange(e) {
  const t = e.target; if (!t.closest || !t.closest('.adm')) return;
  if (t.id === 'files') addFiles(t.files);
  if (t.id === 'impf' && t.files[0]) imp(t.files[0]);
  if (t.dataset.f) { FILTER[t.dataset.f] = t.value; SHOWN = 60; const body = $('#admbody'); body.innerHTML = listHTML(); }
  if (t.name === 'ar') fillFromSeries(t.closest('[data-form]').dataset.form);
}
let qT; function onInput(e) {
  const t = e.target; if (!t.closest || !t.closest('.adm')) return;
  if (t.dataset.f === 'q') { clearTimeout(qT); qT = setTimeout(() => { FILTER.q = t.value; SHOWN = 60; const pos = t.selectionStart; $('#admbody').innerHTML = listHTML(); const n = $('[data-f="q"]'); n.focus(); n.setSelectionRange(pos, pos); }, 250); }
}
document.addEventListener('dragover', e => { const d = e.target.closest?.('#drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => e.target.closest?.('#drop')?.classList.remove('over'));
document.addEventListener('drop', e => { const d = e.target.closest?.('#drop'); if (d) { e.preventDefault(); d.classList.remove('over'); addFiles(e.dataTransfer.files); } });
