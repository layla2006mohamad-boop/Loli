/* Progress: last 7 days, a month calendar, and a detail panel for any day.
   Every day can be corrected afterwards, because people forget to log. Colours are never the only signal:
   each logged day shows its number of cigarettes. */
(function (NB) {
  "use strict";
  var D = NB.dates, C = NB.calc, esc = NB.ui.esc;
  var MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
  var WD = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"]; // week starts on Saturday
  var MOODS = ["", "متعب جداً", "ثقيل", "عادي", "جيد", "ممتاز"];
  var STATUS_TEXT = {
    zero: "يوم بلا تدخين",
    ok: "ضمن الحد أو أقل من عادتك",
    over: "فوق الحد أو عادتك، وهذا لا يمحو تقدمك",
    none: "لم يُسجَّل"
  };

  function wdIndex(k) { return (new Date(D.parse(k)).getUTCDay() + 1) % 7; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(y, m, d) { return y + "-" + pad(m) + "-" + pad(d); }
  function noon(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12).getTime(); }
  function localKey(ms) { return D.key(new Date(ms)); }

  function progress() {
    return {
      title: "التقدم",
      html:
        '<h1 class="page-title">التقدم</h1>' +
        '<p id="prNone" class="card note" hidden>ابدأ بإنشاء ملف التدخين حتى تظهر هنا أيامك. <a href="#/profile">إعداد الملف</a></p>' +
        '<section class="card" id="wkCard" aria-labelledby="wkTitle" hidden>' +
          '<h2 class="card-title" id="wkTitle">آخر 7 أيام</h2>' +
          '<ol class="week-bars" id="wkBars"></ol><p class="note" id="wkNote"></p></section>' +
        '<section class="card" id="calCard" aria-labelledby="calTitle" hidden>' +
          '<div class="cal-nav">' +
            '<button type="button" class="btn-icon" id="calPrev" aria-label="الشهر السابق">' + NB.icon("chevron-right", 22) + "</button>" +
            '<h2 class="card-title" id="calTitle" aria-live="polite"></h2>' +
            '<button type="button" class="btn-icon" id="calNext" aria-label="الشهر التالي">' + NB.icon("chevron-left", 22) + "</button></div>" +
          '<div class="cal-head" aria-hidden="true">' + WD.map(function (w) { return "<span>" + w + "</span>"; }).join("") + "</div>" +
          '<div class="cal-grid" id="calGrid"></div>' +
          '<ul class="legend"><li><i class="sw st-zero"></i>بلا تدخين</li><li><i class="sw st-ok"></i>ضمن الحد</li><li><i class="sw st-over"></i>فوق الحد</li><li><i class="sw st-none"></i>غير مسجّل</li></ul>' +
        "</section>" +
        '<section class="card" id="dayCard" aria-labelledby="dayTitle" aria-live="polite" hidden>' +
          '<h2 class="card-title" id="dayTitle"></h2><p class="stat" id="dayMain"></p><p class="note" id="dayNote"></p>' +
          '<div class="row-actions" id="dayActs">' +
            '<button type="button" class="btn btn-secondary" data-act="add">أضف سيجارة لهذا اليوم</button>' +
            '<button type="button" class="btn btn-secondary" data-act="undo">أنقص سيجارة</button>' +
            '<button type="button" class="btn btn-secondary" data-act="zero">لم أدخّن في هذا اليوم</button></div>' +
          '<div id="dayJournal" class="day-journal" hidden><h3 class="sub-title">يوميتك</h3><p id="dayMood" class="sub-main"></p>' +
            '<p id="dayHard" class="note"></p><p id="dayHelped" class="note"></p><p id="dayText" class="note"></p></div>' +
          '<button type="button" class="btn btn-text" id="dayWrite">' + NB.icon("notebook", 20) + "<span id=\"dayWriteTxt\">اكتب يومية لهذا اليوم</span></button>" +
        "</section>" +
        '<section class="card" id="totCard" aria-labelledby="totTitle" hidden>' +
          '<h2 class="card-title" id="totTitle">مجموعك</h2><div class="stats" id="totals"></div></section>' +
        '<a class="btn btn-secondary" href="#/achievements">' + NB.icon("award", 20) + "<span>إنجازاتي</span></a>",

      mount: function (el) {
        var alive = NB.ui.alive(el);
        var $ = function (s) { return el.querySelector(s); };
        var st = { profile: null, plan: null, log: {}, cravings: [], journal: {}, today: D.today(), sel: null, y: 0, m: 0 };
        var t0 = st.today.split("-"); st.y = +t0[0]; st.m = +t0[1];

        function status(k) { return C.dayStatus(st.plan, st.profile, st.log[k], k); }
        function cravingsOn(k) { return st.cravings.filter(function (c) { return localKey(c.startedAt) === k; }).length; }
        function dayLabel(k) {
          var e = st.log[k], s = status(k);
          return D.format(k) + "، " + (e ? e.count + " سجائر. " : "") + STATUS_TEXT[s];
        }

        function renderWeek() {
          var base = st.profile.perDay, days = [], max = Math.max(base, 1), k;
          for (var i = 6; i >= 0; i--) { k = D.add(st.today, -i); days.push(k); if (st.log[k] && st.log[k].count > max) max = st.log[k].count; }
          $("#wkBars").innerHTML = days.map(function (k) {
            var e = st.log[k], s = status(k), h = e ? Math.max(4, Math.round((e.count / max) * 100)) : 0;
            return '<li class="wb-col st-' + s + '" aria-label="' + esc(dayLabel(k)) + '"><span class="wb-n">' + (e ? e.count : "–") + '</span>' +
              '<span class="wb-track"><span class="wb-bar" style="height:' + h + '%"></span></span><span class="wb-d">' + WD[wdIndex(k)] + "</span></li>";
          }).join("");
          $("#wkNote").textContent = "عادتك الأساسية: " + C.formatNumber(base) + " سيجارة يومياً. الأعمدة الفارغة أيام لم تسجّلها.";
        }

        function renderCal() {
          var g = C.monthGrid(st.y, st.m), h = "", i, k;
          $("#calTitle").textContent = MONTHS[st.m - 1] + " " + st.y;
          for (i = 0; i < g.offset; i++) h += '<span class="cal-blank"></span>';
          for (i = 1; i <= g.days; i++) {
            k = dayKey(st.y, st.m, i);
            var future = D.diff(k, st.today) > 0, e = st.log[k];
            h += '<button type="button" class="cal-day st-' + (future ? "none" : status(k)) + (k === st.today ? " is-today" : "") + (k === st.sel ? " is-sel" : "") +
              '" data-day="' + k + '"' + (future ? " disabled" : "") + ' aria-pressed="' + (k === st.sel) + '" aria-label="' + esc(dayLabel(k)) + (k === st.today ? "، اليوم" : "") + '">' +
              '<span class="cd-n">' + i + '</span><span class="cd-c">' + (e ? e.count : "") + "</span></button>";
          }
          $("#calGrid").innerHTML = h;
          var cur = st.today.split("-");
          $("#calNext").disabled = st.y > +cur[0] || (st.y === +cur[0] && st.m >= +cur[1]);
          $("#calPrev").disabled = st.y <= 2020 && st.m <= 1;
        }

        function renderDay() {
          var k = st.sel; $("#dayCard").hidden = !k; if (!k) return;
          var e = st.log[k], t = C.dayTarget(st.plan, k), isToday = k === st.today;
          $("#dayTitle").textContent = D.format(k) + (isToday ? " · اليوم" : "");
          $("#dayMain").textContent = e ? "سجّلت " + C.formatNumber(e.count) + (t !== null ? " من " + C.formatNumber(t) : "") : "لم يُسجَّل شيء";
          var n = cravingsOn(k), note = STATUS_TEXT[status(k)];
          if (n) note += ". رغبات انتظرتها: " + n;
          $("#dayNote").textContent = note;
          $('#dayActs [data-act="undo"]').disabled = !e || e.count < 1;
          $('#dayActs [data-act="zero"]').hidden = !!e;
          var j = st.journal[k];
          $("#dayJournal").hidden = !j;
          if (j) {
            $("#dayMood").textContent = j.mood ? "شعورك: " + MOODS[j.mood] : "";
            $("#dayHard").textContent = j.hard ? "أصعب موقف: " + j.hard : "";
            $("#dayHelped").textContent = j.helped ? "ما ساعدني: " + j.helped : "";
            $("#dayText").textContent = j.note || "";
          }
          $("#dayWriteTxt").textContent = j ? "عدّل يومية هذا اليوم" : "اكتب يومية لهذا اليوم";
        }

        function renderTotals() {
          var keys = Object.keys(st.log), zero = keys.filter(function (k) { return st.log[k].count === 0; }).length;
          var smoked = keys.reduce(function (a, k) { return a + st.log[k].count; }, 0);
          var items = [[keys.length, "يوم سجّلته"], [zero, "يوم بلا تدخين"], [st.cravings.length, "رغبة انتظرتها"], [Object.keys(st.journal).length, "يومية كتبتها"]];
          $("#totals").innerHTML = items.map(function (x) { return '<div class="stat-box"><span class="stat-num">' + C.formatNumber(x[0]) + '</span><span class="stat-label">' + x[1] + "</span></div>"; }).join("");
          void smoked;
        }

        function renderAll() { renderWeek(); renderCal(); renderDay(); renderTotals(); }

        function after(log) {
          if (!alive()) return;
          st.log = log; renderAll();
          var b = el.querySelector('[data-day="' + st.sel + '"]'); if (b && document.activeElement === document.body) b.focus();
          NB.store.syncAchievements().then(function (ids) { if (alive()) NB.achievementsUI.celebrate(ids); });
        }

        $("#calGrid").addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-day]"); if (!b) return;
          st.sel = b.getAttribute("data-day"); renderCal(); renderDay();
          var nb = el.querySelector('[data-day="' + st.sel + '"]'); if (nb) nb.focus();
        });
        $("#calPrev").addEventListener("click", function () { st.m -= 1; if (st.m < 1) { st.m = 12; st.y -= 1; } renderCal(); });
        $("#calNext").addEventListener("click", function () { st.m += 1; if (st.m > 12) { st.m = 1; st.y += 1; } renderCal(); });
        $("#dayActs").addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-act]"); if (!b || !st.sel) return;
          var a = b.getAttribute("data-act"), k = st.sel;
          if (a === "add") NB.store.logAdd(k, k === st.today ? Date.now() : noon(k)).then(after);
          else if (a === "undo") NB.store.logUndo(k).then(after);
          else NB.store.logZero(k).then(after);
        });
        $("#dayWrite").addEventListener("click", function () { NB.journalDay = st.sel; NB.router.go("journal"); });

        Promise.all([NB.store.getProfile(), NB.store.getPlan(), NB.store.getLog(), NB.store.getCravings(), NB.store.getJournal()]).then(function (v) {
          if (!alive()) return;
          st.profile = v[0]; st.plan = v[1]; st.log = v[2] || {}; st.cravings = v[3] || []; st.journal = v[4] || {};
          if (!st.profile) { $("#prNone").hidden = false; return; }
          ["#wkCard", "#calCard", "#totCard"].forEach(function (s) { $(s).hidden = false; });
          st.sel = st.today; renderAll();
        });
      }
    };
  }

  NB.moods = MOODS;
  NB.pages.progress = progress;
})((window.NB = window.NB || {}));
