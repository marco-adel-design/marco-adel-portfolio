(function () {
  "use strict";
  /* ===== إعدادات اللعبة: غيّر الأرقام هنا بس ===== */
  var MARCO_GAME = {
    // احتمال ظهور كل خصم (النسب دي مجموعها 100). مفتاح = قيمة الخصم على الكارت.
    weights: { 40: 0, 30: 0, 20: 20, 10: 40, 5: 40 },
    // أكواد الدخول: أي كود من القايمة دي بيفتح اللعبة. ضيف كود جديد بين علامتين تنصيص وبعده فاصلة.
    // مهم: الأكواد موجودة في كود الصفحة، فهي بوابة خفيفة للعملاء مش حماية قوية.
    accessCodes: ["MARQO2026"],
    // نصوص شاشة القفل
    lockLede: "اللعبة دي بالدعوة بس من مارقو. معاك كود؟ اكتبه وافتح اللعبة.",
    lockHint: "الكود بيدّيه مارقو لعملائه.",
    wrongCodeLine: "الكود ده مش مظبوط، راجعه كويس وجرب تاني.",
    // true = لعب مفتوح بدون حد (للتجربة). خليها false عشان ترجع قاعدة المحاولة الواحدة كل أسبوع
    unlimitedPlays: true,
    // عدد مرات اللعب المسموحة لكل جهاز في الفترة دي
    playsAllowed: 1,
    // الفترة بالأيام (7 = مرة كل أسبوع). 0 = مرة واحدة بس طول العمر
    windowDays: 7,
    // رابط Google Apps Script اللي بيسجل كل لعبة في الشيت (سيبه فاضي لو مش عايز تسجيل)
    logEndpoint: "",
    // سطر الاستلام اللي بيظهر مع الكود (عدّله براحتك، من غير أي رقم تليفون)
    claimLine: "ابعت الكود ده لمارقو في رسالة وقول إنك كسبت من اللعبة، وهيتطبق الخصم على طلبك.",
    // سطر لما اللاعب ميطلعلوش خصم
    noPrizeLine: "مفيش خصم المرة دي، بس ده ميمنعش إن شغلك يستاهل بوستر يشبهه. كلّم مارقو ونتفق على أحسن سعر.",
    // سطر لما يكون لعب قبل كده
    playedLine: "إنت لعبت قبل كده، وكل واحد له محاولة واحدة كل أسبوع.",
    // سطر الانتظار، {days} بتتبدل بعدد الأيام المتبقية
    waitLine: "تقدر تلعب تاني كمان {days}.",
    shuffleSteps: 12,       // عدد الجولات (كل جولة بتبدّل زوجين مع بعض)
    swapMs: 122,            // مدة كل جولة بالملي ثانية (الشفل كله حوالي 1.9 ثانية)
    showMs: 2600            // مدة عرض الخصومات قبل ما تتقلب
  };
  /* ================================================ */

  var KEY = "marcoGame.v1";
  var ACCESS_KEY = "marcoGame.access.v1";
  var accessCode = "";
  var LOGO = "./logo.png";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CFG = MARCO_GAME;
  var VALUES = Object.keys(CFG.weights).map(Number).sort(function (a, b) { return b - a; });

  function drawPrize() {
    var total = 0, i;
    for (i = 0; i < VALUES.length; i++) total += CFG.weights[VALUES[i]];
    if (total <= 0) return VALUES[VALUES.length - 1];
    var r = Math.random() * total, acc = 0;
    for (i = 0; i < VALUES.length; i++) {
      acc += CFG.weights[VALUES[i]];
      if (CFG.weights[VALUES[i]] > 0 && r < acc) return VALUES[i];
    }
    return VALUES[VALUES.length - 1];
  }
  function makeCode(p) {
    var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = "";
    for (var i = 0; i < 4; i++) s += a.charAt(Math.floor(Math.random() * a.length));
    return "M" + p + "-" + s;
  }
  function fp() {
    var s = [navigator.userAgent, navigator.language, screen.width + "x" + screen.height, screen.colorDepth,
      navigator.hardwareConcurrency || "", new Date().getTimezoneOffset()].join("|"), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  // التخزين في مكانين (localStorage وكوكي) عشان مسح واحد منهم ميفتحش اللعبة تاني
  function readStore() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!v) {
      var m = document.cookie.match(new RegExp("(?:^|; )" + KEY + "=([^;]*)"));
      if (m) { try { v = JSON.parse(decodeURIComponent(m[1])); } catch (e) {} }
    }
    return v && v.plays ? v : null;
  }
  function writeStore(v) {
    var j = JSON.stringify(v);
    try { localStorage.setItem(KEY, j); } catch (e) {}
    try { document.cookie = KEY + "=" + encodeURIComponent(j) + "; max-age=31536000; path=/; SameSite=Lax"; } catch (e) {}
  }
  function deviceId() {
    var v = readStore(), id = v && v.id;
    if (!id) id = fp() + "-" + Math.random().toString(36).slice(2, 8);
    return id;
  }
  function logPlay(play) {
    if (!CFG.logEndpoint) return;
    try {
      fetch(CFG.logEndpoint, {
        method: "POST", mode: "no-cors", keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ device: deviceId(), discount: play.prize, ua: navigator.userAgent, code: accessCode })
      }).catch(function () {});
    } catch (e) {}
  }
  function normCode(c) { return String(c || "").replace(/\s+/g, "").toUpperCase(); }
  function validCode(c) {
    c = normCode(c);
    if (!c) return "";
    for (var i = 0; i < CFG.accessCodes.length; i++) if (normCode(CFG.accessCodes[i]) === c) return c;
    return "";
  }
  function savedAccess() {
    // للتجربة: افتح الموقع بـ ?relock=1 في آخر الرابط عشان الكود المحفوظ يتمسح وخانة الكود تظهر تاني
    try { if (/[?&]relock=/.test(location.search)) localStorage.removeItem(ACCESS_KEY); } catch (e) {}
    var c = "";
    try { c = localStorage.getItem(ACCESS_KEY) || ""; } catch (e) {}
    return validCode(c); // بنراجعه على القايمة الحالية، فالكود اللي اتشال بيقفل تاني
  }
  function playsUsed() {
    var v = readStore();
    if (CFG.unlimitedPlays || !v) return { used: 0, last: null, until: 0 };
    var list = v.plays.filter(function (p) {
      return !CFG.windowDays || Date.now() - p.t < CFG.windowDays * 864e5;
    });
    return { used: list.length, last: list[list.length - 1] || null,
      until: list.length && CFG.windowDays ? list[0].t + CFG.windowDays * 864e5 : 0 };
  }
  function recordPlay(p) {
    var v = readStore() || { id: deviceId(), fp: fp(), plays: [] };
    if (!v.id) v.id = deviceId();
    if (CFG.unlimitedPlays) { writeStore(v); return; } // وضع التجربة: بنحفظ رقم الجهاز بس ومبنعدش المحاولات
    v.plays = v.plays.filter(function (x) { return !CFG.windowDays || Date.now() - x.t < CFG.windowDays * 864e5; });
    v.plays.push(p);
    writeStore(v);
  }

  var section, board, statusEl, actions, resultEl, startBtn;
  var cards = [], slotOf = [], busy = false, geo = {};

  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function build() {
    section = el("section", "marco-section marco-section-alt mg");
    section.id = "game";
    section.appendChild(el("p", "marco-label", "لعبة"));
    section.appendChild(el("h2", "marco-h2", "العب واكسب خصم"));
    section.appendChild(el("p", "marco-lede", "خمس كروت بخصومات مختلفة. بصّ عليهم كويس، هيتقلبوا ويتبدلوا بسرعة، واختار كارت. محاولة واحدة كل أسبوع."));
    board = el("div", "mg-board");
    board.setAttribute("dir", "ltr");
    section.appendChild(board);
    statusEl = el("p", "mg-status");
    statusEl.setAttribute("aria-live", "polite");
    section.appendChild(statusEl);
    actions = el("div", "mg-actions");
    startBtn = el("button", "marco-btn marco-btn-solid", "ابدأ اللعب");
    startBtn.type = "button";
    startBtn.addEventListener("click", start);
    // خانة الكود: بتظهر مكان زرار البدء لحد ما اللاعب يكتب كود صح
    var lock = el("form", "mg-lock");
    lock.setAttribute("novalidate", "");
    lock.appendChild(el("p", "mg-hint", CFG.lockLede));
    var inp = el("input", "mg-input");
    inp.type = "text"; inp.placeholder = "اكتب الكود"; inp.autocomplete = "off";
    inp.setAttribute("autocapitalize", "characters"); inp.setAttribute("spellcheck", "false");
    inp.setAttribute("aria-label", "كود الدخول");
    var go = el("button", "marco-btn marco-btn-solid", "افتح اللعبة");
    go.type = "submit";
    var msg = el("p", "mg-lockmsg", "");
    msg.setAttribute("aria-live", "polite");
    lock.appendChild(inp); lock.appendChild(go); lock.appendChild(msg);
    lock.appendChild(el("p", "mg-hint", CFG.lockHint));
    actions.appendChild(lock);
    actions.appendChild(startBtn);
    section.appendChild(actions);
    resultEl = el("div", "mg-result");
    resultEl.hidden = true;
    section.appendChild(resultEl);
    function setState(open) {
      lock.hidden = open;
      startBtn.hidden = !open;
      if (open) {
        var st = playsUsed();
        if (st.used >= CFG.playsAllowed) showPlayed(st);
      }
    }
    lock.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var c = validCode(inp.value);
      if (!c) { msg.textContent = CFG.wrongCodeLine; return; }
      accessCode = c;
      try { localStorage.setItem(ACCESS_KEY, c); } catch (e) {}
      msg.textContent = "";
      setState(true);
    });
    layoutCards(true);
    window.addEventListener("resize", onResize);
    accessCode = savedAccess();
    setState(!!accessCode);
  }

  function makeCards(values) {
    board.innerHTML = "";
    cards = values.map(function (v, i) {
      var b = el("button", "mg-card");
      b.type = "button";
      b.tabIndex = -1;
      var inner = el("span", "mg-inner");
      var f = el("span", "mg-face mg-front");
      f.appendChild(el("span", "mg-num", v + "%"));
      f.appendChild(el("span", "mg-sub", "خصم"));
      var k = el("span", "mg-face mg-back");
      var img = new Image(); img.src = LOGO; img.alt = "مارقو"; img.draggable = false;
      k.appendChild(img);
      inner.appendChild(f); inner.appendChild(k);
      b.appendChild(inner);
      b.dataset.i = i;
      b.addEventListener("click", function () { pick(i); });
      board.appendChild(b);
      return { el: b, value: v, num: f.firstChild, front: f };
    });
    slotOf = values.map(function (_, i) { return i; });
    layoutCards(true);
  }

  function computeGeo() {
    var w = board.clientWidth || 320, n = 5, cols, gap, cw, ch, pos = [], i;
    if (w < 480) {
      cols = 3; gap = 10;
      cw = Math.floor((w - gap * 2) / 3); ch = Math.round(cw * 1.38);
      var rows = [3, 2];
      for (i = 0; i < n; i++) {
        var r = i < 3 ? 0 : 1, c = i < 3 ? i : i - 3, cnt = rows[r];
        var rowW = cnt * cw + (cnt - 1) * gap;
        pos.push({ x: Math.round((w - rowW) / 2 + c * (cw + gap)), y: r * (ch + gap) });
      }
      geo = { w: w, cw: cw, ch: ch, pos: pos, h: ch * 2 + gap, num: Math.round(cw * 0.3), sub: 13 };
    } else {
      gap = 12; cw = Math.floor((w - gap * 4) / 5); ch = Math.round(cw * 1.4);
      for (i = 0; i < n; i++) pos.push({ x: i * (cw + gap), y: 0 });
      geo = { w: w, cw: cw, ch: ch, pos: pos, h: ch, num: Math.round(cw * 0.3), sub: 14 };
    }
  }
  function place(i) {
    var p = geo.pos[slotOf[i]], c = cards[i].el;
    c.style.transform = "translate3d(" + p.x + "px," + p.y + "px,0)";
  }
  function layoutCards(first) {
    if (!board) return;
    computeGeo();
    board.style.height = geo.h + "px";
    board.style.setProperty("--mg-num", geo.num + "px");
    board.style.setProperty("--mg-sub", geo.sub + "px");
    if (!cards.length) {
      var preview = VALUES.slice();
      // الشكل قبل البداية: الكروت بالترتيب ومكشوفة
      makeCards(preview);
      return;
    }
    cards.forEach(function (c, i) { c.el.style.width = geo.cw + "px"; c.el.style.height = geo.ch + "px"; place(i); });
  }
  function onResize() {
    if (!board) return;
    var w = board.clientWidth;
    if (!w || w === geo.w) return;
    layoutCards();
  }

  function setBack(on) { cards.forEach(function (c) { c.el.classList.toggle("is-back", on); }); }

  function swapAnim(a, b) {
    // a, b: أرقام الكروت. بنبدل مكانهم مع قوس بسيط عشان العين تتابع
    var ms = reduce ? 160 : CFG.swapMs;
    var pa = geo.pos[slotOf[a]], pb = geo.pos[slotOf[b]];
    var lift = reduce ? 0 : Math.round(geo.ch * 0.16);
    function mk(from, to, dir) {
      var mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2 + dir * lift;
      return [
        { transform: "translate3d(" + from.x + "px," + from.y + "px,0) scale(1)" },
        { transform: "translate3d(" + mx + "px," + my + "px,0) scale(1.06)", offset: 0.5 },
        { transform: "translate3d(" + to.x + "px," + to.y + "px,0) scale(1)" }
      ];
    }
    cards[a].el.style.zIndex = 2; cards[b].el.style.zIndex = 1;
    var opts = { duration: ms, easing: "cubic-bezier(.45,.05,.35,1)", fill: "forwards" };
    var an1 = cards[a].el.animate(mk(pa, pb, -1), opts);
    var an2 = cards[b].el.animate(mk(pb, pa, 1), opts);
    var t = slotOf[a]; slotOf[a] = slotOf[b]; slotOf[b] = t;
    return Promise.all([an1.finished, an2.finished]).then(function () {
      place(a); place(b);
      an1.cancel(); an2.cancel();
      cards[a].el.style.zIndex = ""; cards[b].el.style.zIndex = "";
    });
  }

  async function start() {
    if (busy || !accessCode) return;
    var st = playsUsed();
    if (st.used >= CFG.playsAllowed) { showPlayed(st); return; }
    busy = true;
    startBtn.disabled = true;
    resultEl.hidden = true;
    // النتيجة بتتحدد وتتسجل أول ما اللعبة تبدأ، فمفيش فايدة من الريفريش
    var prize = drawPrize();
    var play = { t: Date.now(), prize: prize, code: prize > 0 ? makeCode(prize) : "" };
    recordPlay(play);
    makeCards(VALUES.slice());
    statusEl.textContent = "ركّز في الخصومات كويس...";
    await sleep(reduce ? 1400 : CFG.showMs);
    statusEl.textContent = "";
    setBack(true);
    await sleep(reduce ? 200 : 700);
    statusEl.textContent = "الكروت بتتبدل... عينك عليها";
    var n = reduce ? 3 : CFG.shuffleSteps;
    for (var s = 0; s < n; s++) {
      // أربع كروت مختلفة، بنبدّل زوجين في نفس الوقت (أو زوج واحد في وضع تقليل الحركة)
      var ids = [0, 1, 2, 3, 4];
      for (var q = ids.length - 1; q > 0; q--) {
        var j = Math.floor(Math.random() * (q + 1)), t = ids[q]; ids[q] = ids[j]; ids[j] = t;
      }
      var jobs = [swapAnim(ids[0], ids[1])];
      if (!reduce) jobs.push(swapAnim(ids[2], ids[3]));
      await Promise.all(jobs);
    }
    statusEl.textContent = "اختار كارت";
    cards.forEach(function (c) { c.el.classList.add("is-pick"); c.el.tabIndex = 0; });
    board.dataset.play = JSON.stringify(play);
    busy = false;
    board._play = play;
    board._picking = true;
  }

  async function pick(i) {
    if (!board._picking || busy) return;
    board._picking = false; busy = true;
    var play = board._play, c = cards[i];
    cards.forEach(function (x) { x.el.classList.remove("is-pick"); x.el.tabIndex = -1; });
    // الكارت اللي اتضغط عليه هو اللي بيطلع فيه الخصم، والكارت اللي كان شايل الخصم ده ياخد قيمته
    var other = cards.filter(function (x) { return x.value === play.prize; })[0];
    if (other && other !== c) { other.value = c.value; other.num.textContent = c.value + "%"; }
    c.value = play.prize; c.num.textContent = play.prize + "%";
    if (play.prize === 0) { c.num.textContent = "—"; c.front.lastChild.textContent = "المرة الجاية"; }
    statusEl.textContent = "";
    c.el.classList.remove("is-back");
    c.el.classList.add("is-win");
    await sleep(reduce ? 250 : 700);
    cards.forEach(function (x) { if (x !== c) { x.el.classList.remove("is-back"); x.el.classList.add("is-dim"); } });
    await sleep(reduce ? 150 : 500);
    showResult(play);
    busy = false;
  }

  function showResult(play, again) {
    resultEl.innerHTML = "";
    if (play.prize > 0) {
      resultEl.appendChild(el("p", "mg-line", "مبروك! كسبت خصم"));
      resultEl.appendChild(el("p", "mg-big", play.prize + "%"));
      var box = el("div", "mg-code");
      box.appendChild(el("b", "", play.code));
      var cp = el("button", "mg-copy", "انسخ الكود");
      cp.type = "button";
      cp.addEventListener("click", function () {
        function done() { cp.textContent = "اتنسخ"; setTimeout(function () { cp.textContent = "انسخ الكود"; }, 1800); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(play.code).then(done, done);
        else done();
      });
      box.appendChild(cp);
      resultEl.appendChild(box);
      resultEl.appendChild(el("p", "mg-claim", CFG.claimLine));
    } else {
      resultEl.appendChild(el("p", "mg-big", "حلوة منك إنك جرّبت"));
      resultEl.appendChild(el("p", "mg-line", CFG.noPrizeLine));
    }
    resultEl.hidden = false;
    if (!again) logPlay(play);
    if (CFG.unlimitedPlays && !again) {
      startBtn.textContent = "العب تاني";
      startBtn.hidden = false;
      startBtn.disabled = false;
      return;
    }
    startBtn.hidden = true;
    startBtn.disabled = true;
  }

  function dayWord(d) { return d === 1 ? "يوم" : d === 2 ? "يومين" : d <= 10 ? d + " أيام" : d + " يوم"; }
  function showPlayed(st) {
    startBtn.hidden = true;
    var line = CFG.playedLine;
    if (st.until) {
      var d = Math.max(1, Math.ceil((st.until - Date.now()) / 864e5));
      line += " " + CFG.waitLine.replace("{days}", dayWord(d));
    }
    statusEl.textContent = line;
    if (st.last) showResult(st.last, true);
  }

  function mount() {
    if (section && section.isConnected) return true;
    var anchor = document.querySelector(".marco-contact") || document.querySelector(".marco-footer");
    if (!anchor || !anchor.parentNode) return false;
    if (!section) build();
    anchor.parentNode.insertBefore(section, anchor);
    layoutCards();
    return true;
  }
  function init() {
    mount();
    new MutationObserver(function () { if (!section || !section.isConnected) mount(); })
      .observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
