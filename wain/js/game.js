/* «وين هالمكان؟» — منطق اللعبة */
{
  const QS = (window.QUESTIONS || []).filter((q) => !q.hidden); // hidden: صورة بعيدة تنتظر صورة أقرب
  const CFG = window.GAME_CONFIG;
  const BEST_KEY = "wain-halmakan-best";
  const REGION_KEY = "wain-halmakan-region";
  const REGIONS = { all: "حول العالم", europe: "أوروبا", asia: "آسيا", gulf: "الخليج" };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- مطابقة الإجابات ---------- */
  const FIXL = { "\u06CC": "ي", "\u06D0": "ي", "\u06C1": "ه", "\u06D5": "ه", "\u06BE": "ه", "\u06C0": "ه", "\u06A9": "ك" };
  const COUNTRY_EN = { "فرنسا": "France", "اليابان": "Japan", "الإمارات": "UAE", "قطر": "Qatar", "الكويت": "Kuwait", "البحرين": "Bahrain", "عُمان": "Oman", "السعودية": "Saudi Arabia", "الأردن": "Jordan", "مصر": "Egypt", "لبنان": "Lebanon", "سوريا": "Syria", "العراق": "Iraq", "المغرب": "Morocco", "تونس": "Tunisia", "الجزائر": "Algeria", "اليمن": "Yemen", "السودان": "Sudan", "تركيا": "Turkey", "أذربيجان": "Azerbaijan", "إيران": "Iran", "أوزبكستان": "Uzbekistan", "ماليزيا": "Malaysia", "بروناي": "Brunei", "الهند": "India", "باكستان": "Pakistan", "نيبال": "Nepal", "سريلانكا": "Sri Lanka", "الصين": "China", "تايوان": "Taiwan", "كوريا الجنوبية": "South Korea", "تايلاند": "Thailand", "كمبوديا": "Cambodia", "ميانمار": "Myanmar", "فيتنام": "Vietnam", "سنغافورة": "Singapore", "إندونيسيا": "Indonesia", "بريطانيا": "UK", "إيطاليا": "Italy", "إسبانيا": "Spain", "البرتغال": "Portugal", "ألمانيا": "Germany", "هولندا": "Netherlands", "بلجيكا": "Belgium", "التشيك": "Czech", "النمسا": "Austria", "المجر": "Hungary", "اليونان": "Greece", "روسيا": "Russia", "الولايات المتحدة": "USA", "كندا": "Canada", "المكسيك": "Mexico", "البرازيل": "Brazil", "بيرو": "Peru", "أستراليا": "Australia", "الدنمارك": "Denmark", "النرويج": "Norway", "سويسرا": "Switzerland", "كرواتيا": "Croatia" };
  const norm = (s) =>
    String(s).toLowerCase().replace(/[\u06CC\u06D0\u06C1\u06D5\u06BE\u06C0\u06A9]/g, (c) => FIXL[c]).normalize("NFD")
      .replace(/[̀-ًͯ-ٰٟـ]/g, "") // تشكيل، همزات مركّبة، تطويل، لكنات لاتينية
      .replace(/ٱ/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[^\p{L}\p{N}]+/gu, " ")                       // علامات الترقيم والرموز
      .trim()
      .replace(/^(مدينه|the|city of)\s+/, "");
  const tight = (s) => norm(s).replace(/\s+/g, "");
  /* تسامح مع الأخطاء البسيطة: «ال»/«في» في البداية وحرف أو حرفين غلط */
  const stripAl = (t) => t.replace(/^(في|بال|فال|ال)(?=...)/, "");
  const lev = (a, b) => {
    const m = a.length, n = b.length; let p = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[n];
  };
  const near = (t, a) => {
    if (!a) return false;
    if (t === a || stripAl(t) === stripAl(a)) return true;
    const x = stripAl(t), y = stripAl(a), n = Math.min(x.length, y.length), tol = n >= 10 ? 2 : n >= 6 ? 1 : 0;
    return tol > 0 && Math.abs(x.length - y.length) <= tol && lev(x, y) <= tol;
  };
  /* 2 = المعلم أو المدينة، 1 = الدولة بس، 0 = غلط */
  const matchLevel = (q, input) => {
    const t = tight(input);
    if (!t) return 0;
    if ([...(q.answers || []), ...(q.synonyms || [])].some((a) => near(t, tight(a)))) return 2;
    if ([q.country, COUNTRY_EN[q.country]].some((c) => c && near(t, tight(c)))) return 1;
    return 0;
  };

  /* ---------- الأقسام ---------- */
  let REGION = (() => { try { return localStorage.getItem(REGION_KEY) || "all"; } catch { return "all"; } })();
  if (!REGIONS[REGION]) REGION = "all";
  const inRegion = (q) => REGION === "all" || q.region === REGION;
  const available = () => QS.filter((q) => inRegion(q) && !missing.has(q.id));
  function renderRegions() {
    const row = $("regionRow"); if (!row) return;
    row.innerHTML = Object.entries(REGIONS).map(([k, v]) => {
      const n = QS.filter((q) => (k === "all" || q.region === k) && !missing.has(q.id)).length;
      return `<button type="button" class="chip${k === REGION ? " on" : ""}" data-r="${k}" aria-pressed="${k === REGION}">${esc(v)}<small>${n}</small></button>`;
    }).join("");
  }
  function setRegion(k) {
    if (!REGIONS[k]) return;
    REGION = k; pool = [];
    try { localStorage.setItem(REGION_KEY, k); } catch {}
    renderStart();
  }

  /* ---------- الصور الحقيقية فقط ----------
     سؤال صورته غير موجودة لا يُعرض، ويُذكر في ملاحظة المطوّر بشاشة البداية. */
  const missing = new Set();
  async function checkImages() {
    for (let i = 0; i < QS.length; i += 20) {
      await Promise.all(QS.slice(i, i + 20).map((q) =>
        fetch(q.image, { method: "HEAD", cache: "no-store" })
          .then((r) => { if (!r.ok) missing.add(q.id); })
          .catch(() => {})));
    }
    renderMissing();
    renderRegions();
  }
  function renderMissing() {
    const miss = QS.filter((q) => missing.has(q.id));
    $("devNote").classList.toggle("hidden", !miss.length);
    if ($("countBox")) $("countBox").textContent = available().length;
    $("missingList").innerHTML = miss.map((q) => `<li><code>${esc(q.image)}</code></li>`).join("");
  }

  /* ---------- أفضل نتيجة ---------- */
  const loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || null; } catch { return null; } };
  const saveBest = (b) => { try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch {} };

  function renderStart() {
    const b = loadBest();
    $("bestBox").textContent = b ? Number(b.score) || 0 : "—";
    renderRegions();
    renderMissing();
    $("startBtn").disabled = !available().length;
  }

  /* ---------- الجولة ---------- */
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let pool = []; // يمنع التكرار بين الجولات إلى أن تنفد الأسئلة
  const S = { round: [], idx: 0, score: 0, correct: 0, log: [], q: null, hl: [], hints: 0, t0: 0, timer: 0, done: true, elapsed: 0 };

  function draw(n) {
    const out = [];
    while (out.length < n) {
      if (!pool.length) pool = shuffle(available()).filter((q) => !out.includes(q));
      if (!pool.length) break;
      out.push(pool.shift());
    }
    return out;
  }

  function show(id) {
    for (const s of ["startScreen", "onlineScreen", "playScreen", "endScreen"]) $(s).classList.toggle("hidden", s !== id);
    window.scrollTo(0, 0);
  }

  async function startRound() {
    const avail = available().length;
    if (!avail) return;
    const n = Math.min(CFG.questionsPerRound || avail, avail);
    Object.assign(S, { round: draw(n), idx: 0, score: 0, correct: 0, log: [] });
    $("qTotal").textContent = S.round.length;
    show("playScreen");
    loadQuestion();
  }

  /* ---------- التلميحات: نوع المكان أولاً ثم تلميحات السؤال ---------- */
  const hintList = (q) => (q.type ? ["نوع المكان: " + q.type, ...q.hints] : q.hints.slice());

  /* ---------- الكشف التدريجي ---------- */
  const reveal = (q) => ({ ...CFG.defaultReveal, ...(q.reveal || {}) });
  function zoomsFor(q) {
    const z = reveal(q).zooms.slice();
    if (q.type && z.length > 1) z.splice(1, 0, +((z[0] + z[1]) / 2).toFixed(2)); // مرحلة إضافية لتلميح النوع
    return z;
  }
  function zoomFor(q, used) {
    const z = zoomsFor(q);
    if (used >= S.hl.length) return 1;           // بعد آخر تلميح: الصورة كاملة
    return Math.max(1, z[Math.min(used, z.length - 1)] || 1);
  }
  function setStage(full) {
    const q = S.q, img = $("photo");
    const z = full ? 1 : zoomFor(q, S.hints);
    img.style.setProperty("--z", z);
    const stages = S.hl.length + 1, cur = full ? stages : S.hints + 1;
    $("stageDots").innerHTML = Array.from({ length: stages }, (_, i) => `<span class="${i < cur ? "on" : ""}"></span>`).join("");
  }

  function loadQuestion() {
    const q = (S.q = S.round[S.idx]);
    S.hl = hintList(q);
    S.hints = 0; S.done = true; S.wrong = 0; S.tries = [];
    $("qNum").textContent = S.idx + 1;
    $("scoreNow").textContent = S.score;
    $("hints").innerHTML = ""; say("");
    $("result").classList.add("hidden");
    $("answerForm").classList.remove("hidden");
    $("answerInput").value = ""; $("answerInput").disabled = false; $("answerInput").classList.remove("shake");
    $("checkBtn").disabled = false;
    updateHintBtn();
    resetTimerUI();

    const img = $("photo"), r = reveal(q);
    img.classList.add("instant", "loading");
    img.style.setProperty("--fx", r.focus[0] + "%");
    img.style.setProperty("--fy", r.focus[1] + "%");
    setStage(false);
    let shown = false;
    img.onload = () => {
      if (shown) return; shown = true;
      if (img.naturalWidth && img.naturalHeight) $("frame").style.setProperty("--ratio", img.naturalWidth / img.naturalHeight);
      img.classList.remove("loading");
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove("instant")));
      startTimer();
    };
    img.onerror = () => { // الصورة غير موجودة: نتخطّى السؤال
      img.onerror = null; missing.add(q.id); renderMissing();
      S.round.splice(S.idx, 1);
      $("qTotal").textContent = S.round.length;
      if (S.idx < S.round.length) loadQuestion(); else endRound();
    };
    img.src = q.image;
    if (img.complete && img.naturalWidth) img.onload();
    if (matchMedia("(pointer:fine)").matches) $("answerInput").focus();
  }

  /* ---------- المؤقت ---------- */
  function resetTimerUI() {
    $("timeBar").style.transform = "scaleX(1)";
    $("timeLeft").textContent = CFG.secondsPerQuestion;
    $("timer").classList.remove("low", "mid");
  }
  function startTimer() {
    clearInterval(S.timer);
    S.t0 = performance.now(); S.done = false; S.elapsed = 0;
    if (OL.on) S.t0 -= Math.max(0, CFG.secondsPerQuestion * 1000 - (OL.deadline - Date.now()));
    S.timer = setInterval(tick, 100);
  }
  function tick() {
    S.elapsed = (performance.now() - S.t0) / 1000;
    const left = Math.max(0, CFG.secondsPerQuestion - S.elapsed);
    $("timeBar").style.transform = `scaleX(${left / CFG.secondsPerQuestion})`;
    $("timeLeft").textContent = Math.ceil(left);
    $("timer").classList.toggle("low", left <= 8);
    $("timer").classList.toggle("mid", left > 8 && left <= 15);
    if (left <= 0) timeUp();
  }
  const stopTimer = () => clearInterval(S.timer);

  /* ---------- التلميحات ---------- */
  function updateHintBtn() {
    const left = S.hl.length - S.hints;
    $("hintBtn").disabled = left <= 0;
    $("hintBtn").textContent = left > 0 ? `تلميح (${left})` : "لا تلميحات";
    $("hintCost").textContent = left > 0 ? `كل تلميح يكشف جزءاً أكبر من الصورة ويخصم ${CFG.hintCost} نقطة` : "الصورة مكشوفة بالكامل";
  }
  function useHint() {
    if (S.done || S.hints >= S.hl.length) return;
    const text = S.hl[S.hints++];
    $("hints").insertAdjacentHTML("beforeend", `<div class="hint">${esc(text)}<small>−${CFG.hintCost}</small></div>`);
    setStage(false);
    updateHintBtn();
  }

  /* ---------- النقاط ---------- */
  function points() {
    const hintCost = S.hints * CFG.hintCost;
    const slowSecs = Math.max(0, Math.floor(S.elapsed - CFG.graceSeconds));
    const timeCost = Math.min(CFG.maxTimeCost, slowSecs * CFG.costPerSecond);
    return { hintCost, slowSecs, timeCost, total: Math.max(0, CFG.basePoints - hintCost - timeCost) };
  }

  /* ---------- الإجابة ---------- */
  function submit(e) {
    e.preventDefault();
    if (S.done) return;
    const inp = $("answerInput"), val = inp.value;
    if (!val.trim()) { flash("اكتب إجابتك أولاً"); inp.focus(); return; }
    const lvl = matchLevel(S.q, val);
    if (lvl) return win(lvl === 2 ? 1 : 0.5);
    S.wrong++; S.tries.push(val.trim().slice(0, 30));
    flash("لا، مو هذا المكان. جرّب مرة ثانية!");
    inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake");
    inp.select();
  }
  function say(t, bad) { const m = $("msg"); m.textContent = t; m.className = "dialog box" + (bad ? " bad" : "") + (t ? "" : " hidden"); }
  const flash = (t) => say(t, true);

  function finishCommon() {
    S.done = true; stopTimer();
    $("answerInput").disabled = true; $("checkBtn").disabled = true; $("hintBtn").disabled = true;
    setStage(true);
  }

  function win(mult = 1) {
    tick(); finishCommon();
    const p = points();
    const full = p.total; p.total = Math.round(full * mult);
    S.score += p.total; S.correct++;
    S.log.push({ q: S.q, ok: true, pts: p.total });
    if (OL.on) onlineResult(true, p.total);
    $("scoreNow").textContent = S.score;
    say("");
    $("answerForm").classList.add("hidden"); $("hintCost").textContent = "";
    const rows = [
      ["نقاط البداية", CFG.basePoints],
      [`التلميحات (${S.hints} × ${CFG.hintCost})`, p.hintCost ? -p.hintCost : 0],
      [p.slowSecs ? `الوقت: ${Math.round(S.elapsed)} ث (${p.slowSecs} ث بعد أول ${CFG.graceSeconds} ث × ${CFG.costPerSecond})` : `الوقت: ${Math.round(S.elapsed)} ث (ضمن المهلة المجانية)`, p.timeCost ? -p.timeCost : 0]
    ];
    if (p.timeCost >= CFG.maxTimeCost) rows[2][0] += ` — الحد الأقصى ${CFG.maxTimeCost}`;
    if (mult < 1) rows.push(["جاوبت الدولة بس (نص النقاط)", -(full - p.total)]);
    showResult(true, `
      <h2>${mult < 1 ? "الدولة صح 👍" : "صح عليك!"}</h2>
      ${placeLine(S.q)}
      <p class="fact">${esc(S.q.fact)}</p>
      <div class="calc">${rows.map(([a, b]) => `<div><span>${esc(a)}</span><span>${b > 0 ? "" : b < 0 ? "−" : ""}${Math.abs(b)}</span></div>`).join("")}
        <div class="sum"><span>نقاطك في هذا السؤال</span><span>${p.total}</span></div></div>`);
  }

  function timeUp() {
    if (S.done) return;
    finishCommon();
    $("timeLeft").textContent = 0;
    $("timeBar").style.transform = "scaleX(0)";
    S.log.push({ q: S.q, ok: false, pts: 0 });
    if (OL.on) onlineResult(false, 0);
    flash("خلص الوقت!");
    $("hintCost").textContent = "";
    setTimeout(() => {
      $("answerForm").classList.add("hidden");
      say("");
      showResult(false, `
        <h2>خلص الوقت</h2>
        ${placeLine(S.q)}
        ${S.tries.length ? `<p class="tries">إجاباتك: ${S.tries.map(esc).join("، ")}</p>` : ""}
        <p class="fact">${esc(S.q.fact)}</p>
        <div class="calc"><div class="sum"><span>نقاطك في هذا السؤال</span><span>0</span></div></div>`);
    }, 1150); // ننتظر اكتمال كشف الصورة ثم نُظهر الإجابة
  }

  const placeLine = (q) => `<div class="place">${esc(q.landmark)} <span>— ${esc(q.city)}${q.country ? "، " + esc(q.country) : ""}</span></div>`;
  const creditLine = (q) => {
    const c = q.credit; if (!c) return "";
    const safeUrl = /^https:\/\//.test(c.url || "") ? c.url : "";
    const txt = `الصورة: ${esc(c.author || "غير معروف")}${c.license ? " · " + esc(c.license) : ""}`;
    return `<div class="credit">${safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener">${txt}</a>` : txt}</div>`;
  };

  function showResult(ok, html) {
    const last = S.idx >= S.round.length - 1;
    const r = $("result");
    r.className = "result box" + (ok ? "" : " fail");
    if (OL.on) {
      r.innerHTML = html + creditLine(S.q) + `<div class="board" id="liveBoard"></div>` +
        (OL.host ? `<button class="btn" id="nextBtn">${last ? "النتيجة النهائية للكل" : "السؤال التالي للكل"}</button>`
                 : `<button class="btn" id="nextBtn" disabled>انتظر المضيف…</button>`);
      if (OL.host) $("nextBtn").onclick = hostNext;
      renderBoard();
    } else {
      r.innerHTML = html + creditLine(S.q) + `<button class="btn" id="nextBtn">${last ? "شوف النتيجة" : "السؤال التالي"}</button>`;
      $("nextBtn").onclick = next;
    }
    $("nextBtn").focus({ preventScroll: true });
    r.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function next() {
    if (S.idx < S.round.length - 1) { S.idx++; loadQuestion(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else endRound();
  }

  /* ---------- النهاية ---------- */
  function endRound() {
    stopTimer();
    if (OL.on) {
      $("endCard").innerHTML = `
        <h2 class="title" style="font-size:44px">انتهت الرحلة</h2>
        <p>غرفة <bdi class="px">${esc(OL.code)}</bdi></p><p>إجاباتك الصحيحة: <b>${S.correct}</b> من <b>${S.round.length}</b></p>
        <ol class="list final" id="finalBoard"></ol>
        ${OL.host ? `<button class="btn" id="againBtn">جولة جديدة بنفس الغرفة</button>` : `<p>انتظر المضيف يبدأ جولة جديدة…</p>`}
        <button class="ghost" id="homeBtn" style="width:100%">اطلع من الغرفة</button>`;
      if (OL.host) $("againBtn").onclick = () => { hostSet({ phase: "lobby" }); OL.lastQn = -1; olShow("lobby"); renderOnline(); };
      $("homeBtn").onclick = () => olLeave();
      renderFinal(); show("endScreen");
      return;
    }
    const best = loadBest();
    const isRecord = !best || S.score > (Number(best.score) || 0);
    if (isRecord) saveBest({ score: S.score, correct: S.correct, total: S.round.length, date: new Date().toLocaleDateString("ar") });
    const bestScore = isRecord ? S.score : best.score;
    $("endCard").innerHTML = `
      <h2 class="title" style="font-size:44px">انتهت الرحلة</h2>
      <div class="score">${S.score}</div>
      <div>${S.round.length ? `نقطة من أصل ${S.round.length * CFG.basePoints}` : "ما في أسئلة بصور حالياً"}</div>
      ${isRecord && S.score > 0 ? `<span class="record">رقم قياسي جديد!</span>` : ""}
      <p><b>${S.correct}</b> إجابات صحيحة من <b>${S.round.length}</b> · القسم: <b>${esc(REGIONS[REGION])}</b> · أفضل نتيجة: <b>${bestScore}</b></p>
      <ul class="list">${S.log.map((l) => `<li><span>${esc(l.q.landmark)} — ${esc(l.q.city)}</span><b class="${l.ok ? "" : "x"}">${l.ok ? l.pts + " نقطة" : "فاتك"}</b></li>`).join("")}</ul>
      <button class="btn" id="againBtn">العب مرة أخرى</button>
      <button class="ghost" id="homeBtn" style="width:100%">الرئيسية</button>`;
    $("againBtn").onclick = startRound;
    $("homeBtn").onclick = () => { renderStart(); show("startScreen"); };
    show("endScreen");
    $("againBtn").focus({ preventScroll: true });
  }

  /* ---------- أونلاين (نفس نظام غرف تحدي الجمعة) ---------- */
  const me = (() => {
    let pid = "", name = "";
    try { pid = localStorage.getItem("wain.pid") || ""; name = localStorage.getItem("wain.name") || ""; } catch {}
    if (new URLSearchParams(location.search).get("net") === "local") pid = "";
    if (!pid) { pid = Math.random().toString(36).slice(2, 10); try { localStorage.setItem("wain.pid", pid); } catch {} }
    return { pid, name };
  })();
  /* Firebase Realtime Database rooms — same database and shape as the other تحدي الجمعة games (fcnet.js) */
const FB='https://friday-challenge-af23c-default-rtdb.asia-southeast1.firebasedatabase.app';
function fbCap(base){return{async join(name){
 const cid=me.pid,root=base+'/rooms/'+encodeURIComponent(name)+'/peers';const tree={};let fns=[],skew=null,es=null,hb=null,tk=null,dead=false;
 const req=(path,method,body,keep)=>fetch(root+path+'.json',{method,body:body===undefined?undefined:JSON.stringify(body),keepalive:!!keep,headers:{'Content-Type':'application/json'}}).then(r=>{if(!r.ok)throw{code:'http'+r.status};return r});
 const setAt=(path,data,merge)=>{const ks=path.split('/').filter(Boolean);let o=tree;
  if(!ks.length){if(!merge)for(const k in tree)delete tree[k];if(data&&typeof data==='object')for(const k in data){if(data[k]===null)delete tree[k];else if(merge&&typeof data[k]==='object'&&typeof tree[k]==='object')Object.assign(tree[k],data[k]);else tree[k]=data[k]}return}
  for(let i=0;i<ks.length-1;i++){if(typeof o[ks[i]]!=='object'||!o[ks[i]])o[ks[i]]={};o=o[ks[i]]}
  const l=ks[ks.length-1];if(merge){if(typeof o[l]!=='object'||!o[l])o[l]={};for(const k in data){if(data[k]===null)delete o[l][k];else o[l][k]=data[k]}}else if(data===null)delete o[l];else o[l]=data};
 const emit=()=>{if(dead)return;const mine=tree[cid];if(mine&&mine.ts&&skew===null)skew=mine.ts-Date.now();const now=Date.now()+(skew||0),peers=[];
  for(const k in tree){const v=tree[k];if(!v||typeof v!=='object')continue;if(k!==cid&&(!v.ts||v.ts<now-20000))continue;const pr={};const raw=v.p||{};for(const f in raw){try{pr[f]=JSON.parse(raw[f])}catch(e){}}peers.push({id:k,presence:pr,sameTab:k===cid})}
  fns.forEach(f=>{try{f({peers})}catch(e){}})};
 const beat=()=>req('/'+cid,'PATCH',{ts:{'.sv':'timestamp'}}).catch(()=>{});
 await req('/'+cid,'PATCH',{ts:{'.sv':'timestamp'}}).catch(e=>{throw(e&&e.code)?e:{code:'net'}});
 await new Promise((res,rej)=>{let ok=false;es=new EventSource(root+'.json');
  const on=merge=>e=>{try{const d=JSON.parse(e.data);setAt(d.path,d.data,merge)}catch(x){}if(!ok){ok=true;res()}emit()};
  es.addEventListener('put',on(false));es.addEventListener('patch',on(true));es.addEventListener('cancel',()=>{if(!ok)rej({code:'denied'})});
  es.onerror=()=>{if(!ok&&es.readyState===2)rej({code:'net'})};setTimeout(()=>{if(!ok)rej({code:'timeout'})},12000)}).catch(e=>{try{es.close()}catch(x){}throw e});
 hb=setInterval(beat,5000);tk=setInterval(emit,3000);
 setTimeout(()=>{const now=Date.now()+(skew||0);for(const k in tree){const v=tree[k];if(k!==cid&&(!v||!v.ts||v.ts<now-3600e3))req('/'+k,'DELETE').catch(()=>{})}},4000);
 const bye=()=>{try{fetch(root+'/'+cid+'.json',{method:'DELETE',keepalive:true})}catch(e){}};addEventListener('pagehide',bye);
 return{presence(patch){const b={};for(const k in patch)b[k]=patch[k]==null?null:JSON.stringify(patch[k]);return req('/'+cid+'/p','PATCH',b).then(()=>{})},
  onPeers(fn){fns.push(fn);setTimeout(emit,0);return()=>{fns=fns.filter(f=>f!==fn)}},
  leave(){dead=true;clearInterval(hb);clearInterval(tk);try{es.close()}catch(e){}removeEventListener('pagehide',bye);bye();return Promise.resolve()}}}}}
let claudeRoom=null;
/* Firebase first (no sign-in needed); Claude page rooms as the fallback */
const ROOMS={async join(name){
 if(FB&&typeof EventSource==='function'){try{return await fbCap(FB).join(name)}catch(e){if(!claudeRoom)throw e}}
 if(claudeRoom)return claudeRoom.join(name);throw{code:'noroom'}}};

  const OL = { on: false, host: false, code: "", net: null, st: null, roster: [], tot: {}, lastQn: -1, deadline: 0, lastHost: 0, autoAt: 0, seq: 0 };
  let ONLINE = !!FB && typeof EventSource === "function";
  const setOnline = (v) => { ONLINE = v; $("onlineBtn").hidden = !v; };

  function connectRoom(h) {
    let R = null, pend = {};
    const push = (patch) => { Object.assign(pend, patch); if (R) R.presence(patch).catch(() => {}); };
    ROOMS.join("wainhalmakan-" + OL.code.toLowerCase()).then((r) => {
      R = r; r.presence(pend).catch(() => {});
      r.onPeers((ch) => {
        const list = [];
        for (const p of ch.peers) {
          if (p.sameTab) continue;
          const s = p.presence || {};
          if (s.h && s.st) h.state(s.st);
          if (s.pid && s.name) list.push({ pid: String(s.pid).slice(0, 20), name: String(s.name).slice(0, 14), res: s.res || null });
        }
        h.roster(list);
      }, () => h.status(false));
      h.status(true);
    }).catch(() => h.status(false));
    return { push, leave: () => { R && R.leave().catch(() => {}); } };
  }
  /* same-browser test transport: add ?net=local to the URL and open two tabs */
  function connectLocal(h) {
    const bc = new BroadcastChannel("wainhalmakan-" + OL.code); let mine = {}; const peers = new Map();
    const emitRoster = () => {
      const list = [];
      for (const v of peers.values()) { if (Date.now() - v.at > 4000) continue; if (v.h && v.st) h.state(v.st); if (v.pid && v.name) list.push({ pid: v.pid, name: v.name, res: v.res || null }); }
      h.roster(list);
    };
    bc.onmessage = ({ data }) => { if (data.from === me.pid) return; peers.set(data.from, { ...data.p, at: Date.now() }); emitRoster(); };
    const hb = setInterval(() => { bc.postMessage({ from: me.pid, p: mine }); emitRoster(); }, 700);
    setTimeout(() => h.status(true), 50);
    return { push: (patch) => { Object.assign(mine, patch); bc.postMessage({ from: me.pid, p: mine }); }, leave: () => { clearInterval(hb); bc.close(); } };
  }

  const olMsg = (t) => { $("olErr").textContent = t || ""; };
  function olShow(view) {
    $("olChoose").hidden = view !== "choose"; $("olLobby").hidden = view !== "lobby";
    show("onlineScreen");
  }
  function olConnect() {
    const local = new URLSearchParams(location.search).get("net") === "local";
    if (local) ONLINE = true;
    OL.net = (local ? connectLocal : connectRoom)({
      state: onRemoteState,
      roster: (list) => { OL.roster = list; if (OL.host) hostCount(); renderOnline(); renderPill(); },
      status: (ok) => { OL.live = ok; renderPill(); $("olState").textContent = ok ? (OL.host ? "الغرفة جاهزة ✓ شارك الرمز" : "متصل ✓") : "انقطع الاتصال 😕"; }
    });
    OL.net.push({ pid: me.pid, name: me.name, res: null });
  }
  function olEnter(asHost, code) {
    const name = $("olName").value.trim();
    if (!name) { olMsg("اكتب اسمك أولاً"); $("olName").focus(); return; }
    me.name = name.slice(0, 14); try { localStorage.setItem("wain.name", me.name); } catch {}
    if (!asHost && !/^\d{4}$/.test(code)) { olMsg("رمز الغرفة ٤ أرقام"); return; }
    Object.assign(OL, { on: true, host: asHost, code: asHost ? newCode() : code, st: null, roster: [], tot: {}, lastQn: -1, autoAt: 0, lastHost: Date.now() });
    olMsg(""); olConnect();
    if (asHost) { OL.tot[me.pid] = { name: me.name, score: 0, done: {} }; hostSet({ phase: "lobby", region: REGION }); }
    $("olLobbyCode").textContent = OL.code;
    olShow("lobby"); renderOnline();
    if (!asHost) setTimeout(() => { if (OL.on && !OL.st) { olMsg("ما لقينا الغرفة، تأكد من الرمز"); olLeave(true); } }, 15000);
  }
  const newCode = () => String(1000 + Math.floor(Math.random() * 9000));
  const toDigits = (s) => String(s || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "").slice(0, 4);
  function renderPill() {
    const p = $("roomPill"); p.hidden = !OL.on; if (!OL.on) return;
    const others = OL.roster.filter((x) => x.pid !== me.pid).length;
    $("roomPillCode").textContent = OL.code; $("roomPillN").textContent = others;
    p.classList.toggle("off", OL.live === false);
  }
  function olLeave(stay) {
    OL.net && OL.net.leave();
    Object.assign(OL, { on: false, host: false, net: null, st: null, roster: [] });
    stopTimer(); OL.live = null; renderPill();
    if (stay) olShow("choose"); else { renderStart(); show("startScreen"); }
  }

  /* المضيف: الحالة كاملة في presence */
  function hostSet(patch) {
    OL.st = { ...(OL.st || {}), ...patch, seq: ++OL.seq };
    hostBroadcast(); onRemoteState(OL.st, true);
  }
  function hostBroadcast() {
    if (!OL.host || !OL.net || !OL.st) return;
    OL.st.now = Date.now(); OL.st.board = board();
    OL.net.push({ h: 1, st: OL.st });
  }
  function hostCount() {
    const st = OL.st; if (!st) return;
    let changed = false;
    for (const p of OL.roster) {
      const t = OL.tot[p.pid] || (OL.tot[p.pid] = { name: p.name, score: 0, done: {} });
      t.name = p.name;
      const r = p.res;
      if (r && st.phase === "q" && r.qn === st.qn && !t.done[r.qn]) { t.done[r.qn] = { ok: !!r.ok, pts: Math.max(0, Math.min(CFG.basePoints, +r.pts || 0)) }; t.score += t.done[r.qn].pts; changed = true; }
    }
    if (changed) hostBroadcast();
  }
  function board() {
    const live = new Set([me.pid, ...OL.roster.map((p) => p.pid)]);
    const qn = OL.st ? OL.st.qn : -1;
    return Object.entries(OL.tot).filter(([pid]) => live.has(pid))
      .map(([pid, t]) => ({ pid, name: t.name, score: t.score, a: t.done[qn] ? (t.done[qn].ok ? 1 : 2) : 0 }))
      .sort((a, b) => b.score - a.score);
  }
  function hostStartGame() {
    pool = [];
    const ids = draw(Math.min(CFG.questionsPerRound || 10, available().length)).map((q) => q.id);
    if (!ids.length) return;
    for (const t of Object.values(OL.tot)) { t.score = 0; t.done = {}; }
    hostSet({ phase: "q", region: REGION, ids, qn: 0, dl: Date.now() + (CFG.secondsPerQuestion + 2) * 1000 });
  }
  function hostNext() {
    const st = OL.st; if (!st || st.phase !== "q") return;
    OL.autoAt = 0;
    if (st.qn + 1 >= st.ids.length) hostSet({ phase: "final" });
    else hostSet({ qn: st.qn + 1, dl: Date.now() + (CFG.secondsPerQuestion + 2) * 1000 });
  }
  function hostMine(ok, pts) {
    const t = OL.tot[me.pid] || (OL.tot[me.pid] = { name: me.name, score: 0, done: {} });
    if (!t.done[OL.st.qn]) { t.done[OL.st.qn] = { ok, pts }; t.score += pts; }
    hostBroadcast();
  }
  setInterval(() => {
    if (!OL.on) return;
    if (OL.host) {
      const st = OL.st;
      if (st && st.phase === "q") {
        const b = board(), allDone = b.length && b.every((x) => x.a), late = Date.now() > st.dl + 1500;
        if ((allDone || late) && !OL.autoAt) OL.autoAt = Date.now() + 6000;
        if (OL.autoAt && Date.now() >= OL.autoAt) hostNext();
        const nb = $("nextBtn");
        if (nb && OL.autoAt && S.done) nb.textContent = `السؤال التالي للكل (${Math.max(0, Math.ceil((OL.autoAt - Date.now()) / 1000))})`;
      }
      if (Date.now() % 3000 < 500) hostBroadcast();
    } else if (OL.st && Date.now() - OL.lastHost > 20000) {
      olLeave(true); olMsg("المضيف طلع من الغرفة 😕");
    }
  }, 500);

  /* الجميع: تطبيق حالة المضيف */
  function onRemoteState(st, mine) {
    if (!st || typeof st !== "object") return;
    if (!mine) { if (OL.host) return; if (OL.st && st.seq < OL.st.seq && st.phase === OL.st.phase) return; OL.lastHost = Date.now(); }
    OL.st = st;
    if (st.phase === "lobby") {
      if (!$("onlineScreen").classList.contains("hidden")) renderOnline();
      else if (OL.lastQn !== -1) { OL.lastQn = -1; olShow("lobby"); renderOnline(); }
      return;
    }
    if (st.phase === "q") {
      if (st.qn !== OL.lastQn) {
        const round = (st.ids || []).map((id) => QS.find((q) => q.id === id)).filter(Boolean);
        if (round.length !== (st.ids || []).length) { renderBoard(); return; }
        OL.lastQn = st.qn;
        OL.deadline = Date.now() + (st.dl - (st.now || Date.now()));
        Object.assign(S, { round, idx: st.qn });
        if (st.qn === 0) Object.assign(S, { score: 0, correct: 0, log: [] });
        if (OL.net && !OL.host) OL.net.push({ res: null });
        $("qTotal").textContent = round.length;
        show("playScreen"); loadQuestion();
      }
      renderBoard();
      return;
    }
    if (st.phase === "final" && OL.lastQn !== -2) { OL.lastQn = -2; stopTimer(); endRound(); }
    else if (st.phase === "final") renderFinal();
  }
  function onlineResult(ok, pts) {
    if (OL.host) hostMine(ok, pts); else OL.net && OL.net.push({ res: { qn: OL.st.qn, ok, pts } });
  }

  /* الواجهة */
  function renderOnline() {
    if (!OL.on) return;
    const st = OL.st, players = [{ pid: me.pid, name: me.name }, ...OL.roster.filter((p) => p.pid !== me.pid)];
    $("olCount").textContent = players.length;
    $("olPlayers").innerHTML = players.map((p) => `<li>${esc(p.name)}${p.pid === me.pid ? " <small>(أنت)</small>" : ""}</li>`).join("");
    $("olStart").hidden = !OL.host; $("olWait").hidden = OL.host;
    $("olStart").disabled = !available().length;
    $("olRegion").textContent = "القسم: " + (REGIONS[(st && st.region) || REGION] || "حول العالم") + (OL.host ? " (تقدر تغيّره من الشاشة الرئيسية قبل ما تنشئ الغرفة)" : "");
    renderPill();
  }
  function renderBoard() {
    const el = $("liveBoard"); if (!el || !OL.st) return;
    const b = OL.st.board || [];
    el.innerHTML = `<div class="bhead">لوحة الغرفة</div>` + b.map((x, i) =>
      `<div class="brow${x.pid === me.pid ? " me" : ""}"><span>${i + 1}. ${esc(x.name)}</span><span>${x.a === 1 ? "✓" : x.a === 2 ? "✗" : "…"} <b>${Number(x.score) || 0}</b></span></div>`).join("");
  }
  function renderFinal() {
    const el = $("finalBoard"); if (!el || !OL.st) return;
    const b = OL.st.board || [];
    el.innerHTML = b.map((x, i) => `<li class="${x.pid === me.pid ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(x.name)}</span><b>${Number(x.score) || 0} نقطة</b></li>`).join("");
  }
  function shareRoom() {
    const text = `تعال العب «وين هالمكان؟» معي 🌍 رمز الغرفة: ${OL.code}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { $("olShare").textContent = "انتسخ ✓"; setTimeout(() => ($("olShare").textContent = "شارك الرمز"), 1500); }).catch(() => {});
  }

  /* ---------- الربط ---------- */
  $("startBtn").onclick = startRound;
  $("onlineBtn").onclick = () => { $("olName").value = me.name; olMsg(""); olShow("choose"); };
  $("olBack").onclick = () => { renderStart(); show("startScreen"); };
  $("olCreate").onclick = () => olEnter(true);
  $("olJoin").onclick = () => olEnter(false, toDigits($("olCode").value));
  $("olCode").addEventListener("input", (e) => { e.target.value = toDigits(e.target.value); });
  $("olShare").onclick = shareRoom;
  $("olStart").onclick = hostStartGame;
  $("olLeave").onclick = () => olLeave();
  setOnline(ONLINE || new URLSearchParams(location.search).get("net") === "local");
  if (window.claude && claude.use) claude.use("room").then((r) => { if (r) { claudeRoom = r; setOnline(true); } }).catch(() => {});
  $("regionRow").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) setRegion(b.dataset.r); });
  $("answerForm").addEventListener("submit", submit);
  $("hintBtn").onclick = useHint;
  $("answerInput").addEventListener("input", (e) => {
    if (S.done) return;
    say("");
    if (matchLevel(S.q, e.target.value) === 2) win(1); // الجواب الصح ينقبل على طول بدون ضغط «تحقق»
  });
  $("answerInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) submit(e); });
  renderStart();
  checkImages();
  { const q = new URLSearchParams(location.search).get("room") || (location.hash.length === 5 ? location.hash.slice(1) : "");
    if (q && /^\d{4}$/.test(toDigits(q)) && toDigits(q).length === q.length) { $("olName").value = me.name; $("olCode").value = q; olShow("choose"); } }
}
