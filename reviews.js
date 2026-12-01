(function () {
  "use strict";
  var API = "/api/reviews";
  var section, listEl, emptyEl, formEl, statusEl, countEl, btn, started = Date.now();
  var items = [];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function dateAr(ts) {
    try { return new Date(ts).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }); }
    catch (e) { return ""; }
  }
  function card(r) {
    var c = el("article", "rv-card");
    var top = el("header", "rv-top");
    var av = el("span", "rv-avatar", (r.n || "?").trim().charAt(0));
    av.setAttribute("aria-hidden", "true");
    var who = el("div", "rv-who");
    who.appendChild(el("strong", "rv-name", r.n));
    if (r.r) who.appendChild(el("span", "rv-role", r.r));
    top.appendChild(av);
    top.appendChild(who);
    top.appendChild(el("time", "rv-date", dateAr(r.ts)));
    c.appendChild(top);
    c.appendChild(el("p", "rv-text", r.t));
    return c;
  }
  function render() {
    listEl.textContent = "";
    items.forEach(function (r) { listEl.appendChild(card(r)); });
    emptyEl.hidden = items.length > 0;
    countEl.textContent = items.length ? items.length + " رأي" : "";
  }
  function load() {
    fetch(API, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (d) { items = (d && d.reviews) || []; render(); })
      .catch(function () { emptyEl.hidden = false; });
  }
  function say(msg, kind) {
    statusEl.textContent = msg || "";
    statusEl.className = "rv-status" + (kind ? " is-" + kind : "");
  }
  function onSubmit(e) {
    e.preventDefault();
    var f = formEl.elements;
    var name = f.name.value.trim(), role = f.role.value.trim(), text = f.text.value.trim();
    if (!name) { say("اكتب اسمك الأول.", "err"); f.name.focus(); return; }
    if (text.length < 4) { say("اكتب رأيك (كلمتين على الأقل).", "err"); f.text.focus(); return; }
    btn.disabled = true;
    say("بنبعت رأيك…");
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, role: role, text: text, website: f.website.value, t: Date.now() - started })
    })
      .then(function (r) { return r.json().then(function (d) { return { s: r.status, d: d }; }); })
      .then(function (x) {
        btn.disabled = false;
        if (x.s === 429) { say("استنى شوية وجرّب تاني.", "err"); return; }
        if (x.s === 400 && x.d && x.d.error === "links") { say("من فضلك من غير روابط في الرأي.", "err"); return; }
        if (x.s !== 200) { say("حصلت مشكلة، جرّب تاني بعد شوية.", "err"); return; }
        if (x.d && x.d.review) items.unshift(x.d.review);
        render();
        f.text.value = "";
        say("شكراً ليك! رأيك اتضاف.", "ok");
      })
      .catch(function () { btn.disabled = false; say("مفيش اتصال، جرّب تاني.", "err"); });
  }
  function field(label, node) {
    var w = el("label", "rv-field");
    w.appendChild(el("span", "rv-label", label));
    w.appendChild(node);
    return w;
  }
  function build() {
    section = el("section", "marco-section marco-section-alt rv");
    section.id = "reviews";
    section.setAttribute("dir", "rtl");
    section.appendChild(el("p", "marco-label", "آراء العملاء"));
    var h = el("h2", "marco-h2", "قالوا إيه عن شغلي");
    section.appendChild(h);
    section.appendChild(el("p", "marco-lede", "اتعاملت معايا؟ اكتب رأيك بالاسم اللي تحبه. من غير تسجيل ولا حساب."));

    formEl = el("form", "rv-form");
    formEl.setAttribute("novalidate", "");
    var name = el("input", "rv-input"); name.name = "name"; name.type = "text"; name.maxLength = 40; name.placeholder = "اسمك"; name.autocomplete = "name";
    var role = el("input", "rv-input"); role.name = "role"; role.type = "text"; role.maxLength = 40; role.placeholder = "مدرس، صاحب أكاديمية… (اختياري)";
    var text = el("textarea", "rv-input rv-textarea"); text.name = "text"; text.rows = 4; text.maxLength = 600; text.placeholder = "اكتب رأيك هنا";
    var trap = el("input", "rv-trap"); trap.name = "website"; trap.type = "text"; trap.tabIndex = -1; trap.autocomplete = "off"; trap.setAttribute("aria-hidden", "true");
    formEl.appendChild(field("الاسم", name));
    formEl.appendChild(field("أنت مين؟", role));
    formEl.appendChild(field("رأيك", text));
    formEl.appendChild(trap);
    btn = el("button", "marco-btn marco-btn-solid rv-submit", "ابعت رأيك");
    btn.type = "submit";
    formEl.appendChild(btn);
    statusEl = el("p", "rv-status");
    statusEl.setAttribute("role", "status");
    formEl.appendChild(statusEl);
    formEl.addEventListener("submit", onSubmit);
    section.appendChild(formEl);

    var head = el("div", "rv-head");
    head.appendChild(el("h3", "rv-subtitle", "آراء الناس"));
    countEl = el("span", "rv-count");
    head.appendChild(countEl);
    section.appendChild(head);
    emptyEl = el("p", "rv-empty", "لسه مفيش آراء. كن أول واحد يكتب رأيه.");
    emptyEl.hidden = true;
    section.appendChild(emptyEl);
    listEl = el("div", "rv-list");
    section.appendChild(listEl);
  }
  function mount() {
    if (section && section.isConnected) return true;
    var anchor = document.querySelector(".marco-contact") || document.querySelector(".marco-footer");
    if (!anchor || !anchor.parentNode) return false;
    var fresh = !section;
    if (fresh) build();
    anchor.parentNode.insertBefore(section, anchor);
    if (fresh) load(); else render();
    return true;
  }
  function init() {
    mount();
    new MutationObserver(function () { if (!section || !section.isConnected) mount(); })
      .observe(document.getElementById("root") || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
