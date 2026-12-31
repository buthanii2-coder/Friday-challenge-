/* تحدي الجمعة · app layer (by Abdelaziz Alkindi)
   Loaded on the home page and every game page of the GitHub Pages site.
   - registers the service worker (installable app, works offline for pages already opened)
   - home page: launch splash with the credit, and an "install the app" button
   - game pages opened inside the installed app: a small home button (the app has no browser back bar) */
(function () {
  if (window.__fcApp) return; window.__fcApp = 1;
  var me = document.currentScript, BASE = me ? me.src.replace(/app\.js(\?.*)?$/, '') : './';
  var HOME = !!(me && me.hasAttribute('data-home'));
  var CREDIT = 'by Abdelaziz Alkindi';
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || /FridayChallengeApp/.test(navigator.userAgent);
  var ua = navigator.userAgent, iOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE }).catch(function () {});
  }

  function css(t) { var s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); }
  function ready(f) { document.body ? f() : document.addEventListener('DOMContentLoaded', f); }

  css(
    '.fcapp-splash{position:fixed;inset:0;z-index:2147483600;background:#111;color:#f7f6f2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;' +
    'font-family:Alexandria,"IBM Plex Sans Arabic",Tahoma,sans-serif;transition:opacity .45s ease,visibility .45s;padding:env(safe-area-inset-top,0) 20px env(safe-area-inset-bottom,0)}' +
    '.fcapp-splash.out{opacity:0;visibility:hidden}' +
    '.fcapp-dots{display:flex;gap:10px;direction:ltr}.fcapp-dots i{width:12px;height:12px;border-radius:50%;background:#5a5a56;animation:fcdot 1.2s ease-in-out infinite}' +
    '.fcapp-dots i:nth-child(n+4):nth-child(-n+6){background:#ea5530}' +
    '.fcapp-dots i:nth-child(2){animation-delay:.08s}.fcapp-dots i:nth-child(3){animation-delay:.16s}.fcapp-dots i:nth-child(4){animation-delay:.24s}.fcapp-dots i:nth-child(5){animation-delay:.32s}' +
    '.fcapp-dots i:nth-child(6){animation-delay:.4s}.fcapp-dots i:nth-child(7){animation-delay:.48s}.fcapp-dots i:nth-child(8){animation-delay:.56s}.fcapp-dots i:nth-child(9){animation-delay:.64s}' +
    '@keyframes fcdot{0%,100%{transform:translateY(0)}40%{transform:translateY(-8px)}}' +
    '.fcapp-t1{direction:rtl;white-space:nowrap;text-align:center;font-weight:900;font-size:clamp(44px,13vw,92px);line-height:1.3;margin-bottom:6px}.fcapp-t1 em{font-style:normal;color:#ea5530}' +
    '.fcapp-mono{font-family:"IBM Plex Mono",ui-monospace,Menlo,monospace;font-weight:700;letter-spacing:.16em;direction:ltr;font-size:12px;color:#9a9a95}' +
    '.fcapp-by{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 34px);left:0;right:0;text-align:center;font-family:"IBM Plex Mono",ui-monospace,Menlo,monospace;direction:ltr;font-size:15px;letter-spacing:.08em;color:#f7f6f2}' +
    '.fcapp-by b{color:#ea5530;font-weight:700}' +
    '.fcapp-slogan{direction:rtl;text-align:center;margin-top:4px;font-weight:500;font-size:clamp(14px,3.8vw,19px);color:#9a9a95;line-height:1.6}' +
    '@media (prefers-reduced-motion:reduce){.fcapp-dots i{animation:none}}' +
    '.fcapp-install{position:fixed;z-index:2147483000;left:max(12px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 12px);display:flex;align-items:center;gap:8px;' +
    'background:#111;color:#f7f6f2;border:0;border-radius:999px;padding:9px 16px;font:700 14px "IBM Plex Sans Arabic",Tahoma,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer}' +
    '.fcapp-install b{color:#ea5530}.fcapp-install.inline{position:static;box-shadow:none;margin-top:4px}' +
    '.fcapp-sheet{position:fixed;inset:0;z-index:2147483500;background:rgba(17,17,17,.55);display:flex;align-items:flex-end;justify-content:center}' +
    '.fcapp-sheet>div{background:#f7f6f2;color:#111;width:min(460px,100%);border-radius:22px 22px 0 0;padding:22px 22px calc(env(safe-area-inset-bottom,0px) + 22px);font:16px/1.7 "IBM Plex Sans Arabic",Tahoma,sans-serif;direction:rtl}' +
    '.fcapp-sheet h3{margin:0 0 8px;font:900 22px Alexandria,"IBM Plex Sans Arabic",sans-serif}.fcapp-sheet ol{margin:0 0 14px;padding-inline-start:22px}' +
    '.fcapp-sheet button{width:100%;background:#111;color:#f7f6f2;border:0;border-radius:12px;padding:12px;font:700 16px "IBM Plex Sans Arabic",Tahoma,sans-serif}' +
    '.fcapp-sheet small{display:block;text-align:center;margin-top:10px;font-family:"IBM Plex Mono",monospace;direction:ltr;color:#7d7d78;letter-spacing:.06em}' +
    '.fcapp-ios>div{max-height:92dvh;overflow-y:auto;padding-top:18px}.fcapp-ios h3{font-size:21px}.fcapp-ios .sub{margin:0 0 10px;color:#55554f;font-size:14px}' +
    '.fcapp-ios ol{list-style:none;padding:0;margin:0 0 12px;display:flex;flex-direction:column;gap:10px;counter-reset:st}' +
    '.fcapp-ios li{display:flex;align-items:center;gap:12px;counter-increment:st;position:relative;padding-inline-start:26px}' +
    '.fcapp-ios li:before{content:counter(st);position:absolute;right:0;top:50%;transform:translateY(-50%);width:20px;height:20px;border-radius:50%;background:#ea5530;color:#fff;font:700 12px/20px "IBM Plex Mono",monospace;text-align:center}' +
    '.fcapp-ios li p{margin:0;font-size:14.5px;line-height:1.6;flex:1}.fcapp-ios li p small{display:block;color:#7d7d78;font-size:12.5px;margin:0;text-align:right;font-family:inherit;direction:rtl;letter-spacing:0}' +
    '.fcapp-ios li p svg{width:16px;height:16px;vertical-align:-2px}' +
    '.fcapp-ios .ill{flex:0 0 118px;height:62px;border-radius:12px;background:#111;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;color:#f7f6f2}' +
    '.fcapp-ios .hl{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#ea5530;color:#fff;box-shadow:0 0 0 4px rgba(234,85,48,.35);animation:fcpulse 1.4s ease-in-out infinite}.fcapp-ios .hl svg{width:18px;height:18px}' +
    '@keyframes fcpulse{50%{box-shadow:0 0 0 8px rgba(234,85,48,.12)}}' +
    '.fcapp-ios .bar{display:flex;align-items:center;justify-content:space-around;width:100%;padding:0 10px}.fcapp-ios .bar i{width:16px;height:4px;border-radius:2px;background:#5a5a56}' +
    '.fcapp-ios .row{display:flex;align-items:center;gap:6px;background:#2a2a28;border-radius:8px;padding:6px 8px;font:700 9.5px "IBM Plex Sans Arabic",sans-serif;direction:rtl}.fcapp-ios .row .hl{width:24px;height:24px;border-radius:7px}.fcapp-ios .row .hl svg{width:15px;height:15px}' +
    '.fcapp-ios .ill3{flex-direction:column;gap:2px}.fcapp-ios .ill3 img{width:30px;height:30px;border-radius:8px}.fcapp-ios .ill3 em{font:700 9px "IBM Plex Sans Arabic",sans-serif;font-style:normal}' +
    '.fcapp-ios .ill3 .add{position:absolute;top:4px;right:8px;color:#ea5530;font:700 10px "IBM Plex Sans Arabic",sans-serif}' +
    '.fcapp-ios .ill0{flex-direction:column;gap:4px}.fcapp-ios .ill0 .pill{background:#2a2a28;border-radius:6px;padding:3px 6px;font:500 8.5px "IBM Plex Mono",monospace;direction:ltr;max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fcapp-ios .ill0 .sf{color:#ea5530;font:700 12px sans-serif}' +
    '.fcapp-ios .acts{display:flex;gap:8px}.fcapp-ios .acts button{flex:1}.fcapp-sheet button.ghost{background:transparent;color:#111;border:1.5px solid #111}' +
    '.fcapp-ios li .ghost{display:block;width:auto;margin-top:6px;padding:5px 12px;font-size:13px}' +
    '.fcapp-home{position:fixed;z-index:2147483000;left:0;top:50%;transform:translateY(-50%);width:30px;height:48px;border-radius:0 14px 14px 0;' +
    'background:rgba(17,17,17,.62);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.2);-webkit-tap-highlight-color:transparent}' +
    '.fcapp-home svg{width:18px;height:18px}'
  );

  function splash() {
    var d = document.createElement('div'); d.className = 'fcapp-splash'; d.setAttribute('role', 'presentation');
    d.innerHTML = '<div class="fcapp-dots">' + '<i></i>'.repeat(9) + '</div>' +
      '<div class="fcapp-t1">تحدي <em>الجمعة</em></div><div class="fcapp-mono">FRIDAY CHALLENGE</div>' +
      '<div class="fcapp-slogan">كل جمعة لها لمّة، وكل لمّة لها تحدّي</div>' +
      '<div class="fcapp-by">by <b>Abdelaziz Alkindi</b></div>';
    document.body.appendChild(d);
    var gone = false, hide = function () { if (gone) return; gone = true; d.classList.add('out'); setTimeout(function () { d.remove(); }, 600); };
    d.addEventListener('click', hide); setTimeout(hide, 2600);
  }

  /* iPhone app only: weekly Friday reminder (local notification, no server). */
  function fridayReminder() {
    var C = window.Capacitor, LN = C && C.Plugins && C.Plugins.LocalNotifications;
    if (!LN || !(C.isNativePlatform && C.isNativePlatform())) return;
    LN.requestPermissions().then(function (r) {
      if (!r || r.display !== 'granted') return;
      return LN.schedule({ notifications: [{
        id: 6001,
        title: 'جمعة مباركة 🌙',
        body: 'قريت سورة الكهف اليوم؟ ولا تنسى تلعب تحدي الجمعة مع الأهل 🎲',
        schedule: { on: { weekday: 6, hour: 10, minute: 0 }, repeats: true, allowWhileIdle: true }
      }] });
    }).catch(function () {});
  }

  function installUI() {
    if (standalone) return;
    var deferred = null, btn = null;
    function show(onclick) {
      if (btn) return;
      btn = document.createElement('button'); btn.className = 'fcapp-install';
      btn.innerHTML = '<b>⬇</b> نزّل التطبيق'; btn.onclick = onclick;
      var meta = document.querySelector('header .meta');
      if (meta) { btn.classList.add('inline'); meta.appendChild(btn); } else document.body.appendChild(btn);
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferred = e;
      show(function () { deferred.prompt(); deferred.userChoice.then(function (c) { if (c.outcome === 'accepted' && btn) { btn.remove(); btn = null; } }); });
    });
    window.addEventListener('appinstalled', function () { if (btn) { btn.remove(); btn = null; } });
    if (iOS) {
      show(function () { iosGuide(true); });
      // show the guide by itself once the splash is gone, until they say they did it (or tap "later" for this visit)
      var done = false; try { done = localStorage.getItem('fcapp-ios-done') === '1' || sessionStorage.getItem('fcapp-ios-later') === '1'; } catch (e) {}
      if (!done) setTimeout(function () { if (!document.querySelector('.fcapp-sheet')) iosGuide(false); }, 2300);
    }
  }

  /* iPhone guide: pictures of the three Safari steps. Never shown inside the installed app. */
  var SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  function iosGuide(manual) {
    if (standalone) return;
    var inSafari = /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|Line\//.test(ua);
    var s = document.createElement('div'); s.className = 'fcapp-sheet fcapp-ios';
    var steps = inSafari ? '' : '<li><div class="ill ill0"><span class="pill">' + location.host + '</span><span class="sf">Safari</span></div>' +
      '<p>افتح الرابط في <b>Safari</b>.<small>من هالمتصفح ما يمديك تنزّله.</small><button type="button" class="ghost" data-a="copy">انسخ الرابط</button></p></li>';
    steps += '<li><div class="ill ill1"><span class="bar"><i></i><b class="hl">' + SHARE + '</b><i></i></span></div>' +
      '<p>اضغط زر <b>المشاركة</b> ' + SHARE + ' تحت في Safari.<small>إذا ما شفته، اضغط <b>⋯</b> أول.</small></p></li>' +
      '<li><div class="ill ill2"><span class="row"><span>إضافة إلى الشاشة الرئيسية</span><b class="hl">' + PLUS + '</b></span></div>' +
      '<p>انزل شوي واختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</p></li>' +
      '<li><div class="ill ill3"><span class="add">إضافة</span><img src="' + BASE + 'icons/apple-touch-icon.png" alt=""><em>تحدي الجمعة</em></div>' +
      '<p>اضغط <b>«إضافة»</b> فوق. بيطلع التطبيق على شاشتك.</p></li>';
    s.innerHTML = '<div role="dialog" aria-label="نزّل التطبيق على الآيفون"><h3>حط تحدي الجمعة على شاشتك</h3>' +
      '<p class="sub">' + (inSafari ? 'ثلاث' : 'أربع') + ' خطوات وبيصير عندك تطبيق بأيقونته، يفتح بشاشة كاملة.</p><ol>' + steps + '</ol>' +
      '<div class="acts"><button type="button" data-a="done">سويتها ✓</button><button type="button" class="ghost" data-a="later">بعدين</button></div>' +
      '<small>' + CREDIT + '</small></div>';
    function close(perm) {
      try { if (perm) localStorage.setItem('fcapp-ios-done', '1'); else sessionStorage.setItem('fcapp-ios-later', '1'); } catch (e) {}
      s.remove();
    }
    s.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]');
      if (e.target === s) return close(false);
      if (!a) return;
      if (a.dataset.a === 'done') close(true);
      else if (a.dataset.a === 'later') close(false);
      else if (a.dataset.a === 'copy') { try { navigator.clipboard.writeText(location.href); a.textContent = 'انتسخ ✓'; } catch (err) {} }
    });
    document.body.appendChild(s);
  }

  function homeButton() {
    var a = document.createElement('a'); a.className = 'fcapp-home'; a.href = BASE; a.setAttribute('aria-label', 'الرئيسية');
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>';
    document.body.appendChild(a);
  }

  ready(function () {
    if (HOME) {
      // app layout: put the arrows on the sides of the cards, so the bottom bar only holds the lucky button
      var st = document.getElementById('stage');
      ['prev', 'next'].forEach(function (id) {
        var b = document.getElementById(id); if (!st || !b) return;
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        st.appendChild(b);
      });
      var first = true; try { first = !sessionStorage.getItem('fcapp-splash'); sessionStorage.setItem('fcapp-splash', '1'); } catch (e) {}
      if (first) splash();
      installUI();
      setTimeout(fridayReminder, 3200);
    } else if (standalone) homeButton();
  });
  // ---- anonymous visit counter (added 2026-12-31) ----
  // Sends only totals (no device id, no name): +1 to counters in Firebase RTDB at rooms/_stats/d/<Dubai date>/...
  // A little localStorage flag stops the same device counting twice a day. The owner's numbers page is /arqam/
  // (opening it marks that device as "don't count"). The App Store app is not counted.
  (function () {
    try {
      if (/FridayChallengeApp/.test(ua) || location.protocol !== 'https:') return;
      var ls = localStorage; if (ls.getItem('fcst-me')) return;
      if (sessionStorage.getItem('fcch')) return;          // challenge-mode reloads
      var rel = location.href.split(/[?#]/)[0], page = rel.indexOf(BASE) === 0 ? rel.slice(BASE.length).split('/')[0] : '';
      page = page.replace(/\.html?$/, '').replace(/[.#$\[\]\/]/g, ''); if (!page || page === 'index') page = 'home';
      if (/^(arqam|privacy|test)$/.test(page)) return;
      var FB = 'https://friday-challenge-af23c-default-rtdb.asia-southeast1.firebasedatabase.app/rooms/_stats';
      var d = new Date(Date.now() + 144e5).toISOString().slice(0, 10), P = 'd/' + d + '/', inc = { '.sv': { increment: 1 } }, u = {};
      var send = function (o) { try { fetch(FB + '.json', { method: 'PATCH', body: JSON.stringify(o), keepalive: true }).catch(function () {}); } catch (e) {} };
      u[P + 'open/' + page] = inc;                                         // every page open
      if (ls.getItem('fcst-d') !== d) {                                    // first visit today from this device
        u[P + 'u'] = inc; ls.setItem('fcst-d', d);
        if (standalone) u[P + 'ua'] = inc;
        var r = '', ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
        if (/Instagram/i.test(ua) || /instagram/.test(ref)) r = 'instagram';
        else if (/BytedanceWebview|musical_ly|TikTok/i.test(ua) || /tiktok/.test(ref)) r = 'tiktok';
        else if (/Snapchat/i.test(ua) || /snapchat/.test(ref)) r = 'snapchat';
        else if (/FBAN|FBAV/.test(ua) || /facebook/.test(ref)) r = 'facebook';
        else if (/(^|\.)(t\.co|x\.com|twitter\.com)$/.test(ref)) r = 'x';
        else if (/whatsapp/i.test(ref)) r = 'whatsapp';
        else if (/google\./.test(ref)) r = 'google';
        else if (standalone) r = 'app';
        else if (ref && ref !== location.hostname) r = 'other';
        else r = 'direct';
        u[P + 'src/' + r] = inc;
      }
      if (!ls.getItem('fcst-n')) { u[P + 'new'] = inc; ls.setItem('fcst-n', '1'); }        // device never seen before
      if (standalone && !ls.getItem('fcst-a')) { u[P + 'ainst'] = inc; ls.setItem('fcst-a', '1'); }  // first open as an installed app
      if (standalone) u[P + 'aopen'] = inc;
      var gk = 'fcst-g-' + page; if (ls.getItem(gk) !== d) { u[P + 'gu/' + page] = inc; ls.setItem(gk, d); }  // players per game per day
      send(u);
      window.addEventListener('appinstalled', function () { var o = {}; o[P + 'inst'] = inc; send(o); });
    } catch (e) {}
  })();
})();
