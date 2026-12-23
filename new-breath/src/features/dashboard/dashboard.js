/* Home dashboard: today's log, the week, and estimated savings.
   The static skeleton is built once and then updated in place, so buttons never lose focus. */
(function (NB) {
  "use strict";
  var C = NB.calc, D = NB.dates;

  function html() {
    return (
      '<section class="card" id="todayCard" aria-labelledby="todayTitle" hidden>' +
        '<h2 class="card-title" id="todayTitle">اليوم</h2>' +
        '<p class="stat" id="todayMain"></p>' +
        '<div class="bar" id="todayBar" role="progressbar" aria-labelledby="todayTitle" aria-valuemin="0" aria-valuenow="0" aria-valuemax="1"><span></span></div>' +
        '<p class="note" id="todayNote" role="status"></p>' +
        '<div class="row-actions">' +
          '<button type="button" class="btn btn-primary" id="logAdd">' + NB.icon("check", 20) + "<span>سجّلت سيجارة</span></button>" +
          '<button type="button" class="btn btn-secondary" id="logUndo">تراجع عن آخر تسجيل</button>' +
        "</div>" +
        '<button type="button" class="btn btn-secondary" id="logZero" hidden>لم أدخّن اليوم</button>' +
        '<div class="sub" id="weekCard" hidden>' +
          '<h3 class="sub-title" id="weekTitle">هذا الأسبوع</h3>' +
          '<p class="sub-main" id="weekMain"></p>' +
          '<div class="bar bar-sm" id="weekBar" role="progressbar" aria-labelledby="weekTitle" aria-valuemin="0" aria-valuenow="0" aria-valuemax="1"><span></span></div>' +
          '<p class="note" id="weekNote"></p>' +
        "</div>" +
      "</section>" +
      '<section class="card" id="statsCard" aria-labelledby="statsTitle" hidden>' +
        '<h2 class="card-title" id="statsTitle">أرقامك التقديرية</h2>' +
        '<div class="stats">' +
          '<div class="stat-box"><span class="stat-ico" aria-hidden="true">' + NB.icon("shield-check", 22) + '</span><span class="stat-num" id="sAvoided">0</span><span class="stat-label">سيجارة لم تدخنها</span></div>' +
          '<div class="stat-box"><span class="stat-ico" aria-hidden="true">' + NB.icon("trending-up", 22) + '</span><span class="stat-num" id="sMoney">0</span><span class="stat-label">لم تنفقه</span></div>' +
        "</div>" +
        '<p class="note since" id="sSince" hidden></p>' +
        '<p class="note since" id="sCrav" hidden></p>' +
        '<details class="card-details"><summary>كيف نحسب هذه الأرقام؟</summary>' +
          '<p class="note" id="how1"></p><p class="note" id="how2"></p>' +
          '<p class="note">هذه تقديرات مقارنة بعادتك قبل البدء، وليست دليلاً على الامتناع الكامل. الأيام التي لم تسجّلها لا تُحسب، واليوم الحالي يُضاف عند انتهائه.</p>' +
        "</details>" +
      "</section>" +
      '<section class="card card-msg" aria-labelledby="msgTitle">' +
        '<h2 class="card-title" id="msgTitle">' + NB.icon("heart", 20) + " كلمة لك</h2>" +
        '<p class="msg" id="msgText"></p>' +
        '<button type="button" class="btn btn-text" id="msgNext">رسالة أخرى</button>' +
      "</section>" +
      '<a class="card chat-card" href="#/chat"><span class="chat-ico" aria-hidden="true">' + NB.icon("heart", 24) + '</span><span class="chat-txt"><strong>تحكي مع سند؟</strong><span class="note">رفيق ذكاء اصطناعي بلهجة سورية يشجعك</span></span>' + NB.icon("chevron-left", 20) + "</a>" +
      '<nav aria-label="اختصارات"><ul class="shortcuts">' +
        '<li><a href="#/learn">' + NB.icon("book-open", 22) + "<span>تعلّم</span></a></li>" +
        '<li><a href="#/plan">' + NB.icon("target", 22) + "<span>خطتي</span></a></li>" +
        '<li><a href="#/achievements">' + NB.icon("award", 22) + "<span>إنجازاتي</span></a></li>" +
      "</ul></nav>"
    );
  }

  function setBar(bar, value, max, over) {
    var pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : (value > 0 ? 100 : 0);
    bar.setAttribute("aria-valuenow", String(value));
    bar.setAttribute("aria-valuemax", String(Math.max(1, max)));
    bar.classList.toggle("is-over", !!over);
    bar.firstChild.style.width = pct + "%";
  }

  function mount(el) {
    var alive = NB.ui.alive(el);
    var $ = function (s) { return el.querySelector(s); };
    var state = { profile: null, plan: null, baseline: null, log: {}, cravings: 0 };
    var msgIndex = Math.floor(Date.now() / 86400000) % NB.messages.length;

    function render() {
      var s = C.summarize({ profile: state.profile, plan: state.plan, baseline: state.baseline, log: state.log, today: D.today(), now: Date.now() });
      var has = !!s;
      ["#todayCard", "#weekCard", "#statsCard"].forEach(function (id) { $(id).hidden = !has; });
      if (!has) { $("#weekCard").hidden = true; return; }

      var t = s.today, cur = C.formatNumber(t.count);
      $("#todayMain").textContent = t.logged ? "سجّلت " + cur + (t.target !== null ? " من " + C.formatNumber(t.target) : "") : "لم تسجّل شيئاً بعد";
      var over = t.target !== null && t.count > t.target;
      setBar($("#todayBar"), t.count, t.target !== null ? t.target : s.baselinePerDay, over);
      var note;
      if (!t.logged) note = "سجّل كل سيجارة عندما تدخنها، أو اضغط «لم أدخّن اليوم» إن مرّ يومك بدونها.";
      else if (t.target === null) note = t.count === 0 ? "يوم بدون تدخين حتى الآن. أحسنت." : "سجلك لليوم محفوظ على جهازك.";
      else if (over) note = "تجاوزت حدّ اليوم قليلاً، وهذا لا يمحو ما حققته. ابدأ من الآن وخذ نفساً.";
      else if (t.count === t.target) note = "وصلت إلى حدّ اليوم. تأجيل السيجارة التالية ينفع.";
      else note = "المتبقي لليوم: " + C.formatNumber(t.target - t.count) + ".";
      $("#todayNote").textContent = note;
      $("#logUndo").disabled = t.count < 1;
      $("#logZero").hidden = t.logged;

      var w = s.week;
      $("#weekCard").hidden = !w;
      if (w) {
        if (w.kind === "cap") {
          $("#weekMain").textContent = C.formatNumber(w.used) + " من " + C.formatNumber(w.cap);
          setBar($("#weekBar"), w.used, w.cap, w.used > w.cap);
          $("#weekNote").textContent = "ما سجّلته منذ بداية هذه الخطوة مقارنة بحدّها الأسبوعي.";
        } else if (w.kind === "prep") {
          $("#weekMain").textContent = "التحضير: " + w.used + " من " + w.cap;
          setBar($("#weekBar"), w.used, w.cap, false);
          $("#weekNote").textContent = "كل خطوة تحضير تجعل يوم الإقلاع أسهل.";
        } else {
          $("#weekMain").textContent = "سجّلت " + w.used + " أيام من 7";
          setBar($("#weekBar"), w.used, w.cap, false);
          $("#weekNote").textContent = "التسجيل المنتظم يساعدك على رؤية نمطك.";
        }
      }

      $("#sAvoided").textContent = C.formatNumber(s.avoided);
      $("#sMoney").textContent = C.formatMoney(s.moneyNotSpent, state.profile.currency);
      var since = $("#sSince");
      since.hidden = s.sinceLastMinutes === null;
      if (s.sinceLastMinutes !== null) since.textContent = "منذ آخر سيجارة سجّلتها أنت: " + C.formatSince(s.sinceLastMinutes);
      var cr = $("#sCrav");
      cr.hidden = state.cravings < 1;
      if (state.cravings) cr.textContent = "رغبات انتظرتها حتى هدأت: " + C.formatNumber(state.cravings);
      $("#how1").textContent = "عدد الأيام المحسوبة: " + s.daysCounted + ". عادتك الأساسية " + C.formatNumber(s.baselinePerDay) +
        " سيجارة يومياً" + (s.originalPerDay !== s.baselinePerDay ? " (كانت " + C.formatNumber(s.originalPerDay) + " عند البداية)" : "") + ".";
      $("#how2").textContent = "المحسوب = (" + C.formatNumber(s.baselineTotal) + " متوقعة) − (" + C.formatNumber(s.smokedTotal) +
        " سجّلتها) والمال = العدد × " + C.formatMoney(s.perCig, state.profile.currency) + " للسيجارة.";
    }

    function apply(log) { if (alive()) { state.log = log; render(); sync(); } }
    function sync() { NB.store.syncAchievements().then(function (ids) { if (alive()) NB.achievementsUI.celebrate(ids); }); }
    function act(fn) { fn().then(apply); }

    $("#logAdd").addEventListener("click", function () { act(function () { return NB.store.logAdd(D.today(), Date.now()); }); });
    $("#logUndo").addEventListener("click", function () { act(function () { return NB.store.logUndo(D.today()); }); });
    $("#logZero").addEventListener("click", function () { act(function () { return NB.store.logZero(D.today()); }); });

    function showMsg() { $("#msgText").textContent = NB.messages[msgIndex % NB.messages.length]; }
    $("#msgNext").addEventListener("click", function () { msgIndex += 1; showMsg(); });
    showMsg();

    Promise.all([NB.store.getProfile(), NB.store.getPlan(), NB.store.getBaseline(), NB.store.getLog(), NB.store.getCravings()]).then(function (v) {
      if (!alive()) return;
      state.profile = v[0]; state.plan = v[1]; state.baseline = v[2]; state.log = v[3] || {}; state.cravings = (v[4] || []).length;
      render();
      sync();
      var timer = setInterval(function () { if (!alive()) clearInterval(timer); else render(); }, 60000);
    });
  }

  NB.dashboard = { html: html, mount: mount };
})((window.NB = window.NB || {}));
