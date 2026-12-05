/* CODE 25 on GitHub Pages: online rooms over Firebase Realtime Database (same API shape as the Claude room,
   so the game's host-authoritative, end-to-end encrypted room code runs unchanged). Copied from online/fcnet.js fbCap. */
(function () {
  'use strict';
  if (window.claude && window.claude.use) return;          // inside Claude: use the real platform
  const FB = 'https://friday-challenge-af23c-default-rtdb.asia-southeast1.firebasedatabase.app';
  const S = { cid: 'c' + Math.random().toString(36).slice(2, 10) };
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

  window.C25_SITE = 1;
  window.claude = { use(name) { return name === 'room' && typeof EventSource === 'function' ? Promise.resolve(fbCap(FB)) : Promise.reject(new Error('not available')); } };
})();
