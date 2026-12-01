/* FCNET — online rooms for تحدي الجمعة games (shared module, v1).
   Host-authoritative screen mirror over room presence:
   - host plays the game normally; its screen (body DOM) is serialized, compressed,
     chunked into presence; players render it with the page's own CSS.
   - players tap/type on the mirror; actions travel in their presence; host replays
     them on the real DOM (if control mode allows).
   - buzzer + control modes (everyone / host only / first buzzer).
   Config (optional, before this script): window.FCNET_CFG = {game:'key', priv:['.sel'], css:'', pos:'bl'}
*/
(function () {
  'use strict';
  if (window.__FCNET) return; window.__FCNET = 1;
  const CFG = Object.assign({ game: 'game', priv: [], css: '', pos: 'bl', label: '', base: '../', home: false, score: null }, window.FCNET_CFG || {});
  const CHAL = window.__FCCH && window.__FCCH.g === CFG.game ? window.__FCCH : null;   // challenge: everyone plays the same questions alone
  const NOMIR = !!(CFG.home || CHAL);
  const G = n => { try { return (0, eval)(n); } catch (e) { return undefined; } };
  const SS = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
  const FB = (window.FCNET_FB || (window.FCNET_FB === '' ? '' : 'https://friday-challenge-af23c-default-rtdb.asia-southeast1.firebasedatabase.app')).replace(/\/+$/, '');   // Firebase RTDB URL → no Claude sign-in needed
  const CH = FB ? 4e6 : 2800;    // chars per presence chunk (Firebase: one piece)
  const RND = () => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return (window.__fcR || Math.random)(); } };
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem('fcnet:' + k); localStorage.setItem('fcnet:' + k, v); } catch (e) { return null; } };
  const S = { room: null, rcap: null, role: '', code: '', nm: LS('nm') || '', cid: RND().toString(36).slice(2, 10), t0: Date.now(),
    peers: [], ver: 0, last: '', chunks: [], ci: 0, ctl: 'all', bz: [], ep: 1, allow: {},
    acts: [], seq: 0, lastSeq: {}, hostSeen: 0, rx: { v: -1, n: 0, got: {} }, mirror: null, saved: null, err: '', open: false, unsub: null, timers: [], sentH: [], wantFull: false, needAsked: 0 };

  /* ---------- utils ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); };
  const hasCS = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  async function pack(str) {
    if (!hasCS) return 'r' + str;
    const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
    const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return 'z' + btoa(s);
  }
  async function unpack(s) {
    if (s[0] === 'r') return s.slice(1);
    const bin = atob(s.slice(1)); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }

  /* ---------- big data: URIs travel as hashes; players resolve them from the page source ---------- */
  let DATAMAP = null;
  function dataMap() {
    if (DATAMAP) return DATAMAP; DATAMAP = {};
    const src = [...document.scripts].map(s => s.textContent).join('\n') + document.documentElement.innerHTML.slice(0, 2e6);
    const re = /data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]{400,}/g; let m;
    while ((m = re.exec(src))) DATAMAP[fnv(m[0])] = m[0];
    return DATAMAP;
  }
  const BIG = /data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]{400,}/g;
  const shrinkData = s => s.replace(BIG, m => 'fcimg:' + fnv(m));
  const growData = s => s.replace(/fcimg:([a-z0-9]+)/g, (m, h) => dataMap()[h] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=');

  /* ---------- host: serialize ---------- */
  const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TITLE', 'TEMPLATE', 'NOSCRIPT', 'FC-NET', 'IFRAME', 'OBJECT', 'EMBED']);
  const kidsOf = root => [...root.children];
  const CACHE = new WeakMap(); const DIRTY = new Set();
  const topOf = n => { while (n && n.parentElement && n.parentElement !== document.body) n = n.parentElement; return n && n.parentElement === document.body ? n : null; };
  function render1(el) {
    const c = el.cloneNode(true);
    // carry live form values + canvas sizes
    const a = el.querySelectorAll('input,textarea,select,canvas'), b = c.querySelectorAll('input,textarea,select,canvas');
    for (let i = 0; i < a.length; i++) {
      const o = a[i], k = b[i];
      if (o.tagName === 'INPUT') { if (o.type === 'checkbox' || o.type === 'radio') { o.checked ? k.setAttribute('checked', '') : k.removeAttribute('checked'); } else k.setAttribute('value', o.value); }
      else if (o.tagName === 'TEXTAREA') k.textContent = o.value;
      else if (o.tagName === 'SELECT') { [...k.options].forEach(op => op.removeAttribute('selected')); k.options[o.selectedIndex] && k.options[o.selectedIndex].setAttribute('selected', ''); }
      else if (o.tagName === 'CANVAS') { const r = o.getBoundingClientRect(); k.setAttribute('data-fc-canvas', '1'); k.setAttribute('style', (k.getAttribute('style') || '') + `;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px`); }
    }
    c.querySelectorAll('script,iframe,object,embed').forEach(x => x.replaceWith(document.createElement('i')));
    c.querySelectorAll('[hidden]').forEach(x => { x.innerHTML = ''; });
    if (c.hasAttribute && c.hasAttribute('hidden')) c.innerHTML = '';
    for (const sel of CFG.priv) { try { c.querySelectorAll(sel).forEach(x => { x.textContent = '•••'; x.removeAttribute('src'); }); } catch (e) { } }
    try { CFG.scrub && CFG.scrub(c, el); } catch (e) { }
    const html = shrinkData(c.outerHTML).replace(/\s{2,}/g, ' ');
    return { html, h: fnv(html) };
  }
  function snapshot(full) {
    const body = document.body; const out = [], hs = [];
    kidsOf(body).forEach((el, i) => {
      if (SKIP.has(el.tagName) || el.id === 'fcnet-mirror') { out.push('<i hidden></i>'); hs.push(''); return; }
      let r = CACHE.get(el); if (!r || DIRTY.has(el)) { r = render1(el); CACHE.set(el, r); }
      hs.push(r.h);
      out.push(!full && S.sentH[i] === r.h ? '<fc-keep></fc-keep>' : r.html);
    });
    DIRTY.clear();
    const ha = {}; for (const at of document.documentElement.attributes) if (/^data-/.test(at.name)) ha[at.name] = at.value;
    return { h: out.join(''), hs, full: !!full, bc: body.className || '', hc: document.documentElement.className || '', ha };
  }

  let pubTimer = 0;
  let pubAt = 0;
  function schedulePublish() { if (S.role !== 'h' || pubTimer) return; const gap = Math.max(150, (S.chunks.length > 1 ? S.chunks.length * 200 + 300 : 150)) - (Date.now() - pubAt); pubTimer = setTimeout(() => { pubTimer = 0; pubAt = Date.now(); publish(); }, Math.max(40, gap)); }
  async function publish(forceFull) {
    if (S.role !== 'h' || !S.room) return;
    const full = !!(forceFull || S.wantFull || !S.sentH.length);
    const snap = snapshot(full);
    const key = snap.hs.join(',') + '|' + snap.bc + '|' + snap.hc + '|' + JSON.stringify(snap.ha);
    if (!full && key === S.last) return pushMeta();
    S.last = key; S.wantFull = false; S.sentH = snap.hs;
    let packed = await pack(JSON.stringify(snap));
    S.ver++;
    if (Math.ceil(packed.length / CH) > 40) packed = await pack(JSON.stringify({ h: '<div style="padding:40px;text-align:center;font-size:20px">الشاشة كبيرة على المزامنة — تابع على شاشة المضيف</div>', hs: [], full: true, bc: snap.bc, hc: snap.hc }));
    const m = Math.max(1, Math.ceil(packed.length / CH));
    S.chunks = []; for (let i = 0; i < m; i++) S.chunks.push(packed.slice(i * CH, (i + 1) * CH));
    S.ci = 0; sendChunk();
  }
  function hostMeta() { return { ctl: S.ctl, ep: S.ep, bz: S.bz.slice(0, 8), al: Object.keys(S.allow).filter(k => S.allow[k]) }; }
  function sendChunk() {
    if (!S.room || S.role !== 'h') return;
    const n = S.chunks.length; if (!n) return;
    const i = S.ci % n;
    S.room.presence({ fc: 1, r: 'h', nm: S.nm, cid: S.cid, t0: S.t0, v: S.ver, n, i, d: S.chunks[i], m: hostMeta() }).catch(() => { });
    S.ci++;
  }
  function pushMeta() { if (S.room && S.role === 'h') S.room.presence({ m: hostMeta() }).catch(() => { }); }

  /* ---------- host: apply player actions ---------- */
  function byPath(p) {
    let el = document.body; if (!Array.isArray(p) || !p.length) return null;
    const top = kidsOf(el)[p[0]]; if (!top) return null; el = top;
    for (let k = 1; k < p.length; k++) { el = el.children[p[k]]; if (!el) return null; }
    return el;
  }
  function mayControl(cid) {
    if (S.ctl === 'all') return true;
    if (S.ctl === 'host') return !!S.allow[cid];
    if (S.ctl === 'buzz') return S.bz.length && S.bz[0].c === cid || !!S.allow[cid];
    return false;
  }
  const setNative = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; const d = Object.getOwnPropertyDescriptor(proto, 'value'); d && d.set ? d.set.call(el, v) : (el.value = v); };
  function applyAct(cid, a) {
    if (!a || typeof a !== 'object') return;
    if (a.k === 'b') { if (a.e === S.ep && !S.bz.some(x => x.c === cid)) { S.bz.push({ c: cid, t: Date.now() }); hostUI(); pushMeta(); beep(); } return; }
    if (!mayControl(cid)) return;
    const el = byPath(a.p); if (!el) return;
    if (a.tg && el.tagName !== a.tg) return;
    if (a.tx != null && (el.textContent || '').trim().slice(0, 24) !== a.tx) return;
    if (a.k === 'c') {
      const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width * (typeof a.fx === 'number' ? a.fx : .5), clientY: r.top + r.height * (typeof a.fy === 'number' ? a.fy : .5), view: window, button: 0 };
      try { el.dispatchEvent(new PointerEvent('pointerdown', Object.assign({ pointerId: 9, isPrimary: true, pointerType: 'touch' }, o))); } catch (e) { }
      el.dispatchEvent(new MouseEvent('mousedown', o));
      try { el.dispatchEvent(new PointerEvent('pointerup', Object.assign({ pointerId: 9, isPrimary: true, pointerType: 'touch' }, o))); } catch (e) { }
      el.dispatchEvent(new MouseEvent('mouseup', o));
      el.dispatchEvent(new MouseEvent('click', o));
    } else if (a.k === 'v' && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
      setNative(el, String(a.v == null ? '' : a.v).slice(0, 300));
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (a.k === 'k' && /^(INPUT|TEXTAREA)$/.test(el.tagName)) {
      const o = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      el.dispatchEvent(new KeyboardEvent('keydown', o)); el.dispatchEvent(new KeyboardEvent('keyup', o));
      const f = el.form; if (f) { if (typeof f.requestSubmit === 'function') f.requestSubmit(); else f.submit(); }
    }
    schedulePublish();
  }

  /* ---------- player: render mirror ---------- */
  const OKTAG = /^(fc-keep|a|abbr|b|bdi|bdo|blockquote|br|button|caption|code|col|colgroup|dd|del|details|dfn|div|dl|dt|em|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|i|img|input|ins|kbd|label|legend|li|main|mark|meter|nav|ol|optgroup|option|output|p|picture|pre|progress|q|rp|rt|ruby|s|samp|section|select|small|source|span|strong|sub|summary|sup|table|tbody|td|textarea|tfoot|th|thead|time|tr|u|ul|var|video|wbr|article|aside|canvas|svg|g|path|circle|ellipse|line|polyline|polygon|rect|text|tspan|defs|lineargradient|radialgradient|stop|clippath|mask|pattern|use|symbol|title|desc|filter|fegaussianblur|feoffset|feblend|fecolormatrix|femerge|femergenode|foreignobject|image|marker)$/i;
  function sanitize(root) {
    const all = root.querySelectorAll('*');
    for (const el of all) {
      if (!OKTAG.test(el.tagName)) { const r = document.createElement('i'); r.hidden = true; el.replaceWith(r); continue; }
      for (const at of [...el.attributes]) {
        const n = at.name.toLowerCase(), v = at.value;
        if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction') el.removeAttribute(at.name);
        else if ((n === 'href' || n === 'src' || n === 'xlink:href' || n === 'action' || n === 'poster') && !/^(https:|data:image\/|#|blob:)/i.test(v.trim()) && v.trim() !== '') el.removeAttribute(at.name);
        else if (n === 'style' && /expression|javascript:|url\(\s*['"]?\s*(?!data:image|https:)/i.test(v)) el.removeAttribute(at.name);
      }
      if (el.tagName === 'A') el.removeAttribute('target');
      if (el.tagName === 'INPUT' && /file|image|submit/i.test(el.type)) el.type = 'button';
    }
  }
  function morph(a, b) { // patch a to look like b (same tag assumed)
    // attributes
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    if (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') { if (document.activeElement !== a) { const v = b.tagName === 'TEXTAREA' ? b.textContent : (b.getAttribute('value') || ''); if (a.value !== v) a.value = v; } if (a.tagName === 'INPUT') a.checked = b.hasAttribute('checked'); }
    if (a.tagName === 'TEXTAREA') return;
    const an = [...a.childNodes], bn = [...b.childNodes];
    for (let i = 0; i < bn.length; i++) {
      const x = an[i], y = bn[i];
      if (!x) { a.appendChild(y.cloneNode(true)); continue; }
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y.cloneNode(true), x); continue; }
      if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
      if (x.nodeType === 1) morph(x, y);
    }
    for (let i = an.length - 1; i >= bn.length; i--) an[i] && an[i].remove();
  }
  function ensureMirror() {
    if (S.mirror) return S.mirror;
    const ha = {}; for (const at of document.documentElement.attributes) if (/^data-/.test(at.name)) ha[at.name] = at.value;
    S.saved = { bc: document.body.className, hc: document.documentElement.className, ha, hidden: [] };
    for (const el of kidsOf(document.body)) { if (SKIP.has(el.tagName)) continue; if (!el.hidden) { el.hidden = true; S.saved.hidden.push(el); } }
    const m = document.createElement('div'); m.id = 'fcnet-mirror'; m.style.display = 'contents';
    document.body.appendChild(m); S.mirror = m;
    S.bodyMo = new MutationObserver(() => { if (!S.mirror) return; for (const el of kidsOf(document.body)) { if (el === S.mirror || SKIP.has(el.tagName) || el.hidden) continue; el.hidden = true; S.saved.hidden.push(el); } if (document.body.lastElementChild !== hostEl) document.body.appendChild(hostEl); });
    S.bodyMo.observe(document.body, { childList: true });
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'keyup', 'dblclick', 'contextmenu'].forEach(t => m.addEventListener(t, e => e.stopPropagation()));
    m.addEventListener('click', onMirrorClick, true); m.addEventListener('click', e => e.stopPropagation());
    m.addEventListener('input', e => e.stopPropagation()); m.addEventListener('change', e => e.stopPropagation()); m.addEventListener('keydown', e => e.stopPropagation());
    m.addEventListener('input', onMirrorInput, true);
    m.addEventListener('change', onMirrorInput, true);
    m.addEventListener('keydown', e => { if (e.key === 'Enter' && /INPUT|TEXTAREA/.test(e.target.tagName) && !e.shiftKey) { e.preventDefault(); sendAct({ k: 'v', p: pathOf(e.target), v: e.target.value }); sendAct(Object.assign({ k: 'k', p: pathOf(e.target) }, stamp(e.target))); } }, true);
    m.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); }, true);
    return m;
  }
  function dropMirror() {
    if (!S.mirror) return;
    S.bodyMo && S.bodyMo.disconnect(); S.mirror.remove(); S.mirror = null;
    if (S.saved) { S.saved.hidden.forEach(el => el.hidden = false); document.body.className = S.saved.bc; document.documentElement.className = S.saved.hc; setHtmlData(S.saved.ha); }
    S.saved = null;
  }
  function renderMirror(snap) {
    const m = ensureMirror();
    const t = document.createElement('template'); t.innerHTML = growData(String(snap.h || ''));
    sanitize(t.content);
    const fresh = [...t.content.children]; const hs = Array.isArray(snap.hs) ? snap.hs : [];
    let missing = false;
    fresh.forEach((y, i) => {
      const x = m.children[i];
      if (y.tagName === 'FC-KEEP') { if (!x || x.dataset.fch !== hs[i]) missing = true; return; }
      if (!x) m.appendChild(y);
      else if (x.tagName !== y.tagName) m.replaceChild(y, x);
      else morph(x, y);
      const z = m.children[i]; if (z) z.dataset.fch = hs[i] || '';
    });
    while (m.children.length > fresh.length) m.lastElementChild.remove();
    if (missing && S.room) { S.room.presence({ need: snap.v || Date.now() }).catch(() => { }); }
    if (typeof snap.bc === 'string') { let bc = snap.bc; try { if (CFG.playerBody) bc = CFG.playerBody(bc); } catch (e) { } document.body.className = bc; }
    if (snap.ha && typeof snap.ha === 'object') setHtmlData(snap.ha);
    if (typeof snap.hc === 'string') document.documentElement.className = snap.hc;
    m.querySelectorAll('[data-fc-canvas]').forEach(c => { if (!c.dataset.fcd) { c.dataset.fcd = 1; const x = c.getContext && c.getContext('2d'); if (x) { x.fillStyle = 'rgba(128,128,128,.15)'; x.fillRect(0, 0, c.width, c.height); } } });
  }
  function setHtmlData(ha) {
    const de = document.documentElement;
    for (const at of [...de.attributes]) if (/^data-/.test(at.name) && !(at.name in ha)) de.removeAttribute(at.name);
    for (const k in ha) if (/^data-[a-z0-9-]+$/.test(k) && de.getAttribute(k) !== String(ha[k])) de.setAttribute(k, String(ha[k]).slice(0, 200));
  }
  function pathOf(el) {
    const m = S.mirror; const p = [];
    while (el && el !== m) { const par = el.parentElement; if (!par) return null; p.unshift([...par.children].indexOf(el)); el = par; }
    return el === m ? p : null;
  }
  const stamp = el => ({ tg: el.tagName, tx: (el.textContent || '').trim().slice(0, 24) });
  function onMirrorClick(e) {
    const a = e.target.closest('a'); if (a) e.preventDefault();
    const t = e.target; if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'OPTION') return;
    if (t.closest('summary')) { /* let details toggle locally too */ } else e.preventDefault();
    const p = pathOf(t); if (!p) return;
    if (!canITap()) { toast(S.ctl === 'buzz' ? 'اضغط الجرس 🔔 أول عشان تجاوب' : 'المضيف هو اللي يتحكم الحين'); return; }
    const rr = t.getBoundingClientRect(); const fx = rr.width ? Math.min(1, Math.max(0, (e.clientX - rr.left) / rr.width)) : .5, fy = rr.height ? Math.min(1, Math.max(0, (e.clientY - rr.top) / rr.height)) : .5;
    sendAct(Object.assign({ k: 'c', p, fx: +fx.toFixed(4), fy: +fy.toFixed(4) }, stamp(t)));
    t.animate && t.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 250 });
  }
  let inTimer = 0;
  function onMirrorInput(e) {
    const t = e.target; const p = pathOf(t); if (!p) return;
    clearTimeout(inTimer); const v = t.type === 'checkbox' || t.type === 'radio' ? null : t.value;
    if (v === null) { sendAct(Object.assign({ k: 'c', p }, stamp(t))); return; }
    inTimer = setTimeout(() => sendAct({ k: 'v', p, v }), e.type === 'change' ? 0 : 250);
  }
  function hostMetaNow() { const h = hostPeer(); return h && h.presence && h.presence.m || {}; }
  function canITap() { const m = hostMetaNow(); if (m.ctl === 'all') return true; if ((m.al || []).includes(S.cid)) return true; if (m.ctl === 'buzz') return (m.bz || [])[0] && m.bz[0].c === S.cid; return false; }
  function sendAct(a) {
    if (!S.room) return;
    a.s = ++S.seq; S.acts.push(a); if (S.acts.length > 6) S.acts.shift();
    S.room.presence({ a: S.acts }).catch(() => { });
  }


  /* ---------- Firebase Realtime Database transport (REST + EventSource), same shape as claude room ---------- */
  function fbCap(base) {
    return { async join(name) {
      const cid = S.cid, root = base + '/rooms/' + encodeURIComponent(name) + '/peers';
      const tree = S.fbt = {}; let fns = [], prev = new Set(), skew = null, es = null, hb = null, tk = null, dead = false;
      const req = (path, method, body, keep) => fetch(root + path + '.json', { method, body: body === undefined ? undefined : JSON.stringify(body), keepalive: !!keep, headers: { 'Content-Type': 'application/json' } }).then(r => { if (!r.ok) throw { code: 'http' + r.status }; return r; });
      const setAt = (path, data, merge) => {
        const ks = path.split('/').filter(Boolean); let o = tree;
        if (!ks.length) { if (!merge) for (const k in tree) delete tree[k]; if (data && typeof data === 'object') for (const k in data) { if (data[k] === null) delete tree[k]; else if (merge && typeof data[k] === 'object' && typeof tree[k] === 'object') Object.assign(tree[k], data[k]); else tree[k] = data[k]; } return; }
        for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || !o[ks[i]]) o[ks[i]] = {}; o = o[ks[i]]; }
        const l = ks[ks.length - 1];
        if (merge) { if (typeof o[l] !== 'object' || !o[l]) o[l] = {}; for (const k in data) { if (data[k] === null) delete o[l][k]; else o[l][k] = data[k]; } }
        else if (data === null) delete o[l]; else o[l] = data;
      };
      const emit = () => {
        if (dead) return;
        const me = tree[cid]; if (me && me.ts && skew === null) skew = me.ts - Date.now();
        const now = Date.now() + (skew || 0), peers = [], cur = new Set();
        for (const k in tree) {
          const v = tree[k]; if (!v || typeof v !== 'object') continue;
          if (k !== cid && (!v.ts || v.ts < now - 20000)) continue;
          const pr = {}; const raw = v.p || {}; for (const f in raw) { try { pr[f] = JSON.parse(raw[f]); } catch (e) { } }
          peers.push({ id: k, presence: pr, ts: v.ts, sameTab: k === cid, you: k === cid }); cur.add(k);
        }
        const joined = [...cur].filter(k => !prev.has(k)), left = [...prev].filter(k => !cur.has(k)); prev = cur;
        fns.forEach(f => { try { f({ peers, joined, left }); } catch (e) { } });
      };
      const beat = () => req('/' + cid, 'PATCH', { ts: { '.sv': 'timestamp' } }).catch(() => { });
      await req('/' + cid, 'PATCH', { ts: { '.sv': 'timestamp' } }).catch(e => { throw (e && e.code) ? e : { code: 'net' }; });
      await new Promise((res, rej) => {
        let ok = false; es = new EventSource(root + '.json');
        const on = merge => e => { try { const d = JSON.parse(e.data); setAt(d.path, d.data, merge); } catch (x) { } if (!ok) { ok = true; res(); } emit(); };
        es.addEventListener('put', on(false)); es.addEventListener('patch', on(true));
        es.addEventListener('cancel', () => { if (!ok) rej({ code: 'denied' }); });
        es.onerror = () => { if (!ok && es.readyState === 2) rej({ code: 'net' }); };
        setTimeout(() => { if (!ok) rej({ code: 'timeout' }); }, 12000);
      }).catch(e => { try { es.close(); } catch (x) { } throw e; });
      hb = setInterval(beat, 5000); tk = setInterval(emit, 3000);
      setTimeout(() => { const now = Date.now() + (skew || 0); for (const k in tree) { const v = tree[k]; if (k !== cid && (!v || !v.ts || v.ts < now - 3600e3)) req('/' + k, 'DELETE').catch(() => { }); } }, 4000);
      const bye = () => { try { fetch(root + '/' + cid + '.json', { method: 'DELETE', keepalive: true }); } catch (e) { } };
      addEventListener('pagehide', bye);
      return {
        presence(patch) { const b = {}; for (const k in patch) b[k] = patch[k] == null ? null : JSON.stringify(patch[k]); return req('/' + cid + '/p', 'PATCH', b).then(() => { }); },
        onPeers(fn) { fns.push(fn); setTimeout(emit, 0); return () => { fns = fns.filter(f => f !== fn); }; },
        leave() { dead = true; clearInterval(hb); clearInterval(tk); try { es.close(); } catch (e) { } removeEventListener('pagehide', bye); bye(); }
      };
    } };
  }

  /* ---------- room ---------- */
  const hostPeer = () => { const hs = S.peers.filter(p => p.presence && p.presence.fc === 1 && p.presence.r === 'h' && p.presence.cid !== S.cid); hs.sort((a, b) => ((a.presence.t0 || 0) - (b.presence.t0 || 0)) || ((b.presence.pg || 0) - (a.presence.pg || 0))); return hs[0]; };
  async function cap() { if (S.rcap) return S.rcap; if (FB && typeof EventSource === 'function') return (S.rcap = Object.assign(fbCap(FB), { fb: 1 })); try { S.rcap = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { S.rcap = null; } return S.rcap; }
  async function joinAny(rc, name) {
    try { return await rc.join(name); }
    catch (e) { if (!FB || rc.fb !== 1) throw e; if (!(window.claude && window.claude.use)) throw { code: 'fb-' + (e && e.code || 'x') }; S.rcap = null; let r = null; try { r = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (x) { } if (!r) { S.err = 'noroom'; throw { code: 'noroom' }; } S.rcap = r; return await r.join(name); }
  }
  async function enter(code, asHost) {
    S.err = ''; ui(true);
    const rc = await cap();
    if (!rc) { S.err = 'noroom'; return ui(true); }
    try { S.room = await joinAny(rc, ('fc-room-' + code).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 48)); }
    catch (e) { S.err = e && e.code === 'noroom' ? 'noroom' : 'join:' + (e && e.code || ''); S.room = null; return ui(true); }
    const prevL = (() => { try { return JSON.parse(LS('last') || 'null'); } catch (e) { return null; } })();
    S.code = code; S.role = asHost ? 'h' : 'p'; S.ctl = LS('ctl') || CFG.ctl || 'all'; S.t0 = asHost ? (prevL && prevL.code === code && prevL.h && prevL.t0 && Date.now() - prevL.at < 6 * 3600e3 ? prevL.t0 : Date.now()) : S.t0; S.acts = []; S.seq = 0; S.lastSeq = {}; S.rx = { v: -1, n: 0, got: {} }; S.bz = []; S.ep = 1; S.allow = {}; S.sentH = []; S.needSeen = {};
    LS('last', JSON.stringify({ code, h: asHost ? 1 : 0, at: Date.now(), t0: S.t0 }));
    S.unsub = S.room.onPeers(ch => { S.peers = ch.peers; onPeers(ch); });
    S.room.presence({ fc: 1, r: S.role, nm: S.nm, cid: S.cid, t0: S.t0, a: [], g: CFG.game, pg: Date.now(), ch: asHost ? (CHAL || 0) : null }).catch(() => { });
    if (CHAL) { S.timers.push(setInterval(chTick, 2000)); chTick(); }
    if (asHost && NOMIR) { }
    else if (asHost) { try { CFG.onHost && CFG.onHost(); } catch (e) { } S.last = ''; observe(true); publish(); S.timers.push(setInterval(() => { if (S.chunks.length > 1) sendChunk(); }, 180)); S.timers.push(setInterval(() => { publish(true); }, 45000)); }
    else { S.hostSeen = Date.now(); S.timers.push(setInterval(checkHost, 2000)); }
    S.open = false; ui(true);
  }
  function leave() {
    try { S.unsub && S.unsub(); } catch (e) { } try { S.room && S.room.leave(); } catch (e) { }
    S.timers.forEach(clearInterval); S.timers = []; observe(false);
    S.room = null; S.role = ''; S.peers = []; S.chunks = []; dropMirror(); LS('last', ''); if (CHAL) { SS('fcch', null); location.reload(); } ui();
  }
  function onPeers(ch) {
    if (S.role === 'h') {
      // another, older host? then step down to player
      const other = hostPeer(); if (other && (other.presence.t0 || 0) < S.t0) { S.role = 'p'; observe(false); S.timers.forEach(clearInterval); S.timers = [setInterval(checkHost, 2000)]; S.room.presence({ r: 'p', d: null, v: null, n: null, i: null, m: null }).catch(() => { }); toast('فيه مضيف قبلك بالغرفة، صرت لاعب'); return ui(); }
      for (const p of S.peers) {
        const x = p.presence || {}; if (x.fc !== 1 || x.r !== 'p' || !Array.isArray(x.a) || p.sameTab) continue;
        for (const a of x.a) { if (!a || !(a.s > (S.lastSeq[x.cid] || 0))) continue; S.lastSeq[x.cid] = a.s; applyAct(x.cid, a); }
      }
      if (ch.joined && ch.joined.length) { S.wantFull = true; schedulePublish(); }
      if (S.peers.some(p => p.presence && p.presence.fc === 1 && p.presence.need && p.presence.need !== S.needSeen[p.presence.cid])) { for (const p of S.peers) if (p.presence && p.presence.need) S.needSeen[p.presence.cid] = p.presence.need; S.wantFull = true; schedulePublish(); }
      hostUI();
    } else if (S.role === 'p') {
      const h = hostPeer();
      if (h) {
        S.hostSeen = Date.now();
        const x = h.presence;
        if (follow(x)) return;
        if (!NOMIR && x.g === CFG.game && typeof x.d === 'string' && x.n > 0 && x.n <= 60) {
          if (x.v !== S.rx.v) S.rx = { v: x.v, n: x.n, got: {} };
          S.rx.got[x.i] = x.d;
          if (Object.keys(S.rx.got).length === S.rx.n && !S.rx.done) {
            S.rx.done = true; const all = []; for (let i = 0; i < S.rx.n; i++) all.push(S.rx.got[i]);
            const v = S.rx.v; unpack(all.join('')).then(t => { try { const o = JSON.parse(t); o.v = v; renderMirror(o); } catch (e) { } }).catch(() => { });
          }
        }
      }
      ui();
    }
  }
  let navving = false;
  const urlOf = g => g === 'home' ? CFG.base : CFG.base + g + '/';
  function go(g) { if (navving) return true; navving = true; ui(); setTimeout(() => { location.href = urlOf(g); }, 250); return true; }
  function follow(x) {
    if (navving) return true;
    const ch = x.ch;
    if (ch && typeof ch === 'object' && /^[a-z0-9]+$/.test(ch.g || '') && (!CHAL || CHAL.id !== ch.id)) {   // host started a challenge
      SS('fcch', JSON.stringify({ id: String(ch.id).slice(0, 20), seed: +ch.seed || 1, g: ch.g }));
      if (ch.g === CFG.game) { navving = true; ui(); setTimeout(() => location.reload(), 250); return true; }
      return go(ch.g);
    }
    if (ch === 0 && CHAL) { SS('fcch', null); navving = true; setTimeout(() => location.reload(), 250); return true; }   // host ended the challenge
    if (!CHAL && typeof x.g === 'string' && /^[a-z0-9]+$/.test(x.g) && x.g !== CFG.game && x.ch !== undefined) return go(x.g);
    return false;
  }

  /* ---------- challenge: same questions for all (seeded in <head>), each plays alone, live ranking ---------- */
  let myDoneAt = 0, lastCr = '';
  function myScore() { let r = null; try { r = CFG.score ? CFG.score(G, window.FCNET) : null; } catch (e) { } return r && typeof r.s === 'number' ? r : null; }
  function chTick() {
    if (!CHAL || !S.room) return;
    let r = myScore() || { s: 0, d: false };
    if (r.d && !myDoneAt) { myDoneAt = Date.now(); S.doneS = r.s; }
    if (myDoneAt) r = { s: S.doneS, d: true };
    const cr = { id: CHAL.id, s: Math.round(r.s), d: myDoneAt ? 1 : 0, t: myDoneAt || 0, t0: CHAL.t || 0 };
    const k = JSON.stringify(cr); if (k !== lastCr) { lastCr = k; S.room.presence({ cr }).catch(() => { }); }
    ui();
  }
  function ranking() {
    const rows = [], seen = new Set();
    for (const p of S.peers) { const x = p.presence || {}; if (x.fc !== 1 || !x.cr || !CHAL || x.cr.id !== CHAL.id) continue; const nm = String(x.nm || 'لاعب').slice(0, 20); if (seen.has(nm + x.cid)) continue; seen.add(nm + x.cid); rows.push({ nm, s: +x.cr.s || 0, d: !!x.cr.d, t: +x.cr.t || 0, me: x.cid === S.cid }); }
    rows.sort((a, b) => (b.s - a.s) || ((a.d ? a.t : 9e15) - (b.d ? b.t : 9e15)));
    return rows;
  }
  function checkHost() { if (S.role === 'p' && Date.now() - S.hostSeen > 9000) ui(); }

  let mo = null;
  function observe(on) {
    if (mo) { mo.disconnect(); mo = null; }
    document.removeEventListener('input', onHostInput, true);
    if (!on) return;
    mo = new MutationObserver(muts => { let any = false; for (const m of muts) { const t = topOf(m.target.nodeType === 1 ? m.target : m.target.parentElement); if (!t || t.tagName === 'FC-NET') continue; DIRTY.add(t); any = true; } if (any) schedulePublish(); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    document.addEventListener('input', onHostInput, true);
  }
  function onHostInput(e) { const t = topOf(e.target); if (t) DIRTY.add(t); schedulePublish(); }

  /* ---------- UI (shadow DOM) ---------- */
  const hostEl = document.createElement('fc-net');
  const sh = hostEl.attachShadow({ mode: 'open' });
  const POS = { bl: 'left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom))', br: 'right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom))', tl: 'left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top))', tr: 'right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top))' }[CFG.pos] || '';
  sh.innerHTML = `<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:'IBM Plex Sans Arabic',system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif}
  .fab{position:fixed;${POS};z-index:2147483000;display:flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(20,20,24,.82);color:#fff;font-size:14px;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 18px rgba(0,0,0,.3);direction:rtl}
  .fab .d{width:9px;height:9px;border-radius:50%;background:#888}.fab .d.on{background:#3ddc84;box-shadow:0 0 8px #3ddc84}.fab .d.warn{background:#f5a524}
  .buzz{position:fixed;${/r$/.test(CFG.pos) ? 'left:max(12px,env(safe-area-inset-left))' : 'right:max(12px,env(safe-area-inset-right))'};bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483000;width:62px;height:62px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:#e5484d;color:#fff;font-size:26px;box-shadow:0 6px 22px rgba(229,72,77,.5);cursor:pointer}
  .buzz.done{background:#555;box-shadow:none;font-size:15px;font-weight:700}
  .bk{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}
  @media(min-width:640px){.bk{align-items:center}}
  .pn{width:min(440px,100%);max-height:88vh;overflow:auto;background:#fff;color:#111;border-radius:20px 20px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));direction:rtl;text-align:right}
  @media(min-width:640px){.pn{border-radius:20px}}
  h2{margin:0 0 4px;font-size:20px}.sub{margin:0 0 14px;color:#666;font-size:13.5px;line-height:1.6}
  label{display:block;font-size:13px;color:#555;margin:10px 0 4px}
  input{width:100%;font:inherit;font-size:17px;padding:11px 12px;border:1.5px solid #ddd;border-radius:12px;background:#fafafa;color:#111}
  input.code{font-size:28px;letter-spacing:.35em;text-align:center;direction:ltr;font-variant-numeric:tabular-nums}
  button.b{width:100%;font:inherit;font-weight:700;font-size:16px;padding:13px;border-radius:12px;border:0;background:#111;color:#fff;cursor:pointer;margin-top:10px}
  button.b.alt{background:#eef;color:#223}button.b.ghost{background:none;color:#c33;border:1px solid #ecc}
  .or{text-align:center;color:#999;font-size:12px;margin:14px 0 2px}
  .big{font-size:44px;font-weight:800;letter-spacing:.25em;text-align:center;direction:ltr;margin:6px 0;font-variant-numeric:tabular-nums}
  .row{display:flex;gap:8px}.row>*{flex:1}
  .seg{display:flex;gap:6px;margin-top:6px}.seg button{flex:1;font:inherit;font-size:13px;padding:9px 4px;border-radius:10px;border:1.5px solid #ddd;background:#fff;color:#333;cursor:pointer}.seg button.on{background:#111;color:#fff;border-color:#111}
  ul{list-style:none;margin:8px 0 0;padding:0}li{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #eee;font-size:15px}
  li .n{flex:1}li small{color:#888}li button{font:inherit;font-size:12px;padding:5px 10px;border-radius:8px;border:1px solid #ccc;background:#fff;cursor:pointer}li button.on{background:#3ddc84;border-color:#3ddc84;color:#04210f}
  .err{background:#fff4e5;color:#7a4a00;border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:1.6;margin-top:10px}
  .bzl{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.bzl span{background:#ffe5e6;color:#a1161c;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700}
  .toast{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483002;background:rgba(20,20,24,.92);color:#fff;padding:10px 16px;border-radius:12px;font-size:14px;direction:rtl;max-width:90vw;text-align:center}
  .bzpop{position:fixed;left:50%;top:max(60px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;background:#e5484d;color:#fff;padding:10px 18px;border-radius:14px;font-size:17px;font-weight:800;direction:rtl;box-shadow:0 6px 22px rgba(0,0,0,.3)}
  .chb{position:fixed;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;width:min(360px,calc(100vw - 20px));background:rgba(20,20,24,.94);color:#fff;border-radius:16px;padding:10px 12px;direction:rtl;box-shadow:0 8px 28px rgba(0,0,0,.35);font-size:14px}
  .chb.min{width:auto;padding:8px 14px;border:0;font:inherit;font-weight:700;cursor:pointer}
  .cht{display:flex;align-items:center;gap:10px}.cht b{font-size:15px}.cht span{opacity:.85;font-size:13px}.cht button{margin-inline-start:auto;background:none;border:0;color:#fff;font-size:18px;cursor:pointer;padding:0 6px}
  .chb .hint{font-size:12.5px;opacity:.75;margin-top:6px;line-height:1.5}
  .rk{list-style:none;margin:8px 0 0;padding:0;max-height:46vh;overflow:auto}.rk li{display:flex;gap:8px;align-items:center;padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.1);font-size:15px}.rk li.me{background:rgba(61,220,132,.15);border-radius:8px}.rk .pl{width:28px;text-align:center}.rk .n{flex:1}.rk b{font-variant-numeric:tabular-nums}.rk small{opacity:.7;width:16px}
  .chb .fin{text-align:center;font-weight:700;margin-top:8px}
  ${CFG.uicss || ''}
  </style><div id="r"><div id="f"></div><div id="p"></div></div>`;
  const R = sh.getElementById('r'), F = sh.getElementById('f'), P = sh.getElementById('p');
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; sh.appendChild(d); setTimeout(() => d.remove(), 2600); }
  let ac = null; function beep() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .18); } catch (e) { } }
  const nameOf = cid => { const p = S.peers.find(p => p.presence && p.presence.cid === cid); return p ? (String(p.presence.nm || '').slice(0, 20) || 'لاعب') : 'لاعب'; };
  const players = () => S.peers.filter(p => p.presence && p.presence.fc === 1 && p.presence.cid && p.presence.cid !== S.cid);

  function hostUI() { if (S.role === 'h') ui(); }
  function ui(force) {
    let h = '';
    const inRoom = !!S.room;
    const n = players().length;
    if (!inRoom) h += `<button class="fab" data-a="open"><span class="d"></span>🌐 أونلاين</button>`;
    else if (S.role === 'h') h += `<button class="fab" data-a="open"><span class="d on"></span>غرفة ${esc(S.code)} · ${n} ${n === 1 ? 'لاعب' : 'لاعبين'}${S.bz.length ? ' · 🔔' + S.bz.length : ''}</button>`;
    else {
      const hp = hostPeer(); const lost = !hp || Date.now() - S.hostSeen > 9000; const m = hostMetaNow();
      h += `<button class="fab" data-a="open"><span class="d ${lost ? 'warn' : 'on'}"></span>${lost ? 'ننتظر المضيف…' : 'غرفة ' + esc(S.code)}</button>`;
      const pos = (m.bz || []).findIndex(x => x.c === S.cid); const iBuzzed = pos >= 0 && m.ep === S.bep;
      if (!CFG.nobuzz && !NOMIR) h += `<button class="buzz ${iBuzzed ? 'done' : ''}" data-a="buzz" aria-label="جرس">${iBuzzed ? '#' + (pos + 1) : '🔔'}</button>`;
      if (navving) h += `<div class="toast">ننتقل مع المضيف…</div>`;
      else if (CFG.home && !lost) h += `<div class="toast">متصل ✓ ننتظر المضيف يختار اللعبة</div>`;
      else if (!NOMIR && !S.mirror && !lost) h += `<div class="toast">متصل… ننتظر شاشة المضيف</div>`;
      if ((m.bz || []).length) h += `<div class="bzpop">🔔 ${esc(nameOf(m.bz[0].c))}</div>`;
    }
    if (S.role === 'h' && S.bz.length) h += `<div class="bzpop">🔔 ${esc(nameOf(S.bz[0].c))}${S.bz.length > 1 ? ` <small style="opacity:.8;font-weight:500">ثم ${S.bz.slice(1, 4).map(x => esc(nameOf(x.c))).join('، ')}</small>` : ''}</div>`;
    if (CHAL && inRoom) h += chBar();
    if (F.innerHTML !== h) F.innerHTML = h;
    // panel: re-render only when asked, or when nothing inside it is focused
    if (!S.open) { if (P.innerHTML) P.innerHTML = ''; return; }
    const foc = sh.activeElement && P.contains(sh.activeElement);
    if (force || !P.innerHTML || (!foc && S.role === 'h')) P.innerHTML = `<div class="bk" data-a="close"><div class="pn">${panel()}</div></div>`;
  }
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  function chBar() {
    const rows = ranking(), me = rows.find(r => r.me), done = rows.filter(r => r.d).length, all = rows.length;
    const fin = all > 0 && done === all, showRank = fin || (me && me.d);
    if (S.chMin) return `<button class="chb min" data-a="chmin">🏁 ${me ? AR(me.s) : '٠'} · ${AR(done)}/${AR(all)}</button>`;
    let h = `<div class="chb"><div class="cht"><b>🏁 تحدي</b><span>نقاطك ${AR(me ? me.s : 0)}</span><span>خلّصوا ${AR(done)}/${AR(all)}</span><button data-a="chmin" aria-label="صغّر">—</button></div>`;
    if (showRank) h += `<ol class="rk">${rows.map((r, i) => `<li class="${r.me ? 'me' : ''}"><span class="pl">${fin ? ['🥇', '🥈', '🥉'][i] || AR(i + 1) : AR(i + 1)}</span><span class="n">${esc(r.nm)}</span><b>${AR(r.s)}</b><small>${r.d ? '✓' : '⏳'}</small></li>`).join('')}</ol>${fin ? '<div class="fin">🏆 خلص التحدي!</div>' : '<div class="fin">ننتظر الباقين يخلصون…</div>'}`;
    else h += `<div class="hint">الكل عنده نفس الأسئلة. العب بروحك (الوضع الفردي، نفس الإعدادات)، والترتيب يطلع لما تخلصون.</div>`;
    return h + `</div>`;
  }
  function panel() {
    if (!S.room) {
      const last = (() => { try { const j = JSON.parse(LS('last') || 'null'); return j && Date.now() - j.at < 6 * 3600e3 ? j : null; } catch (e) { return null; } })();
      return `<h2>🌐 العب أونلاين</h2><p class="sub">كل واحد يفتح الموقع من تلفونه. واحد يسوي غرفة ويعطي الباقين الكود، وأي لعبة يفتحها المضيف تنفتح عند الكل.</p>
      <label>اسمك</label><input id="nm" maxlength="20" value="${esc(S.nm)}" placeholder="مثلاً: بوثاني">
      <button class="b" data-a="create">سوِّ غرفة (أنا المضيف)</button>
      <div class="or">أو ادخل غرفة موجودة</div>
      <input id="code" class="code" inputmode="numeric" maxlength="4" placeholder="0000">
      <button class="b alt" data-a="join">دخول</button>
      ${last ? `<button class="b alt" data-a="rejoin" data-c="${esc(last.code)}" data-h="${last.h}">ارجع لغرفة ${esc(last.code)}${last.h ? ' كمضيف' : ''}</button>` : ''}
      ${/^join:fb-(http40[13]|denied)/.test(S.err) ? `<div class="err">قاعدة البيانات رافضة الاتصال. في Firebase افتح Realtime Database ← Rules وحط: {"rules":{"rooms":{".read":true,".write":true}}} واضغط Publish. (${S.err.slice(8)})</div>` : ''}
      ${/^join:fb-/.test(S.err) && !/^join:fb-(http40[13]|denied)/.test(S.err) ? `<div class="err">ما قدرنا نوصل للسيرفر، تأكد من النت وجرب مرة ثانية. (${S.err.slice(8)})</div>` : ''}
      ${S.err === 'noroom' ? `<div class="err">الأونلاين يشتغل لما تفتح اللعبة من رابطها في Claude وأنت مسجّل دخول، وصاحب اللعبة لازم يكون ضافك (Share ← دعوة بالإيميل). من رابط عام أو بدون تسجيل ما يقدر يتصل.</div>` : ''}
      ${S.err.startsWith('join') && !S.err.startsWith('join:fb-') ? `<div class="err">ما قدرنا ندخل الغرفة (${esc(S.err.slice(5)) || 'خطأ'}). جرّب مرة ثانية.</div>` : ''}
      ${S.err === 'nocode' ? `<div class="err">اكتب كود من ٤ أرقام.</div>` : ''}`;
    }
    if (S.role === 'h') {
      const ps = players();
      return `<h2>غرفتك</h2><p class="sub">خل الباقين يفتحون موقع تحدي الجمعة ← 🌐 أونلاين ← يكتبون الكود. أي لعبة تفتحها، الكل ينتقل معك.</p>
      <div class="big">${esc(S.code)}</div>
      <button class="b alt" data-a="invite">شارك الكود</button>
      ${NOMIR ? '' : `<label>مين يقدر يضغط على الشاشة؟</label>
      <div class="seg"><button data-a="ctl" data-v="all" class="${S.ctl === 'all' ? 'on' : ''}">الكل</button><button data-a="ctl" data-v="buzz" class="${S.ctl === 'buzz' ? 'on' : ''}">أول من يضغط الجرس</button><button data-a="ctl" data-v="host" class="${S.ctl === 'host' ? 'on' : ''}">أنا بس</button></div>
      <label>الجرس 🔔</label>
      <div class="bzl">${S.bz.map((x, i) => `<span>${i + 1}. ${esc(nameOf(x.c))}</span>`).join('') || '<small style="color:#888">ما أحد ضغط</small>'}</div>
      <button class="b alt" data-a="bzreset">صفّر الجرس</button>`}
      <label>اللاعبين (${ps.length})</label>
      <ul>${ps.map(p => { const x = p.presence; return `<li><span class="n">${esc(String(x.nm || 'لاعب').slice(0, 20))}${p.guest ? ' <small>ضيف</small>' : ''}</span>${S.ctl !== 'all' ? `<button data-a="allow" data-c="${esc(x.cid)}" class="${S.allow[x.cid] ? 'on' : ''}">${S.allow[x.cid] ? 'يتحكم ✓' : 'خله يتحكم'}</button>` : ''}</li>`; }).join('') || '<li><small>ننتظر اللاعبين…</small></li>'}</ul>
      ${CHAL ? `<button class="b" data-a="chend">انهِ التحدي وارجعوا للعب العادي</button>` : CFG.score ? `<label>🏁 تحدي</label><p class="sub" style="margin:0">الكل يلعب نفس الأسئلة من جواله بروحه، وفي الأخير يطلع الترتيب.</p><button class="b" data-a="chstart">ابدأ تحدي في هاللعبة</button>` : ''}
      <button class="b ghost" data-a="leave">سكّر الغرفة</button>`;
    }
    const m = hostMetaNow(); const hp = hostPeer();
    return `<h2>غرفة ${esc(S.code)}</h2><p class="sub">${hp ? 'المضيف: ' + esc(String(hp.presence.nm || '').slice(0, 20) || 'المضيف') + '. ' : ''}${m.ctl === 'all' ? 'تقدر تضغط على الشاشة وتجاوب.' : m.ctl === 'buzz' ? 'اضغط الجرس 🔔 أول، واللي يسبق يجاوب.' : 'المضيف يتحكم، وانت تتابع وتضغط الجرس.'}</p>
      <label>اسمك</label><div class="row"><input id="nm" maxlength="20" value="${esc(S.nm)}"><button class="b alt" style="margin:0;flex:0 0 90px" data-a="rename">حفظ</button></div>
      <button class="b ghost" data-a="leave">اطلع من الغرفة</button>`;
  }
  R.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'close' && e.target !== b) return;
    const nmEl = R.querySelector('#nm'); if (nmEl) { S.nm = nmEl.value.trim().slice(0, 20); LS('nm', S.nm); }
    switch (a) {
      case 'open': S.open = true; S.err = S.err === 'noroom' ? 'noroom' : ''; return ui(true);
      case 'close': S.open = false; return ui(true);
      case 'create': { const code = String(1000 + Math.floor(RND() * 9000)); return enter(code, true); }
      case 'join': { const c = (R.querySelector('#code').value || '').replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); if (c.length !== 4) { S.err = 'nocode'; return ui(true); } return enter(c, false); }
      case 'rejoin': return enter(b.dataset.c, b.dataset.h === '1');
      case 'leave': S.open = false; return leave();
      case 'ctl': S.ctl = b.dataset.v; LS('ctl', S.ctl); pushMeta(); return ui(true);
      case 'allow': S.allow[b.dataset.c] = !S.allow[b.dataset.c]; pushMeta(); return ui(true);
      case 'bzreset': S.bz = []; S.ep++; pushMeta(); return ui(true);
      case 'invite': { const t = `تعال العب ${CFG.label || document.title} معي! افتح اللعبة ← 🌐 أونلاين ← الكود: ${S.code}`; try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (er) { } try { await navigator.clipboard.writeText(t); toast('انسخ الكود ✓'); } catch (er) { toast('الكود: ' + S.code); } return; }
      case 'rename': if (S.room) S.room.presence({ nm: S.nm }).catch(() => { }); toast('تم ✓'); return;
      case 'chstart': { const ch = { id: RND().toString(36).slice(2, 9), seed: 1 + Math.floor(RND() * 2e9), g: CFG.game }; SS('fcch', JSON.stringify(ch)); if (S.room) await S.room.presence({ ch }).catch(() => { }); setTimeout(() => location.reload(), 300); return; }
      case 'chend': { SS('fcch', null); if (S.room) await S.room.presence({ ch: 0 }).catch(() => { }); setTimeout(() => location.reload(), 300); return; }
      case 'chmin': S.chMin = !S.chMin; return ui(true);
      case 'buzz': { const m = hostMetaNow(); S.bep = m.ep; sendAct({ k: 'b', e: m.ep }); b.classList.add('done'); return; }
    }
  });
  R.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'code') { const j = R.querySelector('[data-a="join"]'); j && j.click(); } });

  const rprops = (el, key) => { if (!el) return undefined; const fk = Object.keys(el).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')); let f = fk && el[fk]; for (let i = 0; f && i < 25; i++, f = f.return) { const pr = f.memoizedProps; if (pr && typeof pr === 'object' && pr[key] !== undefined) return pr[key]; } return undefined; };
  window.FCNET = { state: S, publish, leave, G, rprops, chal: CHAL, open() { S.open = true; ui(true); } };
  const extra = document.createElement('style'); extra.textContent = CFG.css || '';
  function mount() { document.body.appendChild(hostEl); if (CFG.css) document.head.appendChild(extra); ui(); try { CFG.init && CFG.init(window.FCNET, G); } catch (e) { }
    try { const j = JSON.parse(LS('last') || 'null'); if (j && j.code && Date.now() - j.at < 6 * 3600e3) enter(String(j.code), !!j.h); else if (CHAL) SS('fcch', null); } catch (e) { } }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  setInterval(() => { if (S.role === 'p') ui(); }, 3000);
})();
