/* Quit plan: two equally respected paths (gradual reduction, direct quit).
   Editing or switching never loses data: replaced plans are archived and the original baseline is kept. */
(function (NB) {
  "use strict";
  var D = NB.dates, C = NB.calc, V = NB.validate, U = NB.ui;

  var CHECK = [
    ["removeItems", "أزيل السجائر والولاعات وطفايات السجائر من البيت والسيارة"],
    ["tellSupporter", "أخبر شخصاً داعماً بقراري"],
    ["knowTriggers", "أحدّد المواقف التي تدفعني للتدخين"],
    ["prepAlternatives", "أجهّز بدائل صحية: ماء، علكة، مشي، إشغال اليدين"]
  ];
  var HELP = "الاستعانة بطبيب أو صيدلاني أو خدمة إقلاع قد تزيد فرص نجاحك. هذا اختياري، والقرار قرارك.";

  function load() {
    return Promise.all([NB.store.getProfile(), NB.store.getPlan(), NB.store.getHistory()]).then(function (v) {
      return { profile: v[0], plan: v[1], history: v[2] };
    });
  }

  /* ---------- Status text, shared with the home screen ---------- */
  function statusLines(plan) {
    var s = C.planStatus(plan, D.today());
    if (!s) return null;
    if (s.type === "gradual") {
      if (s.state === "upcoming") {
        return { label: "التقليل التدريجي", main: s.daysTo === 1 ? "تبدأ خطتك غداً" : "تبدأ خطتك بعد " + D.daysWord(s.daysTo), sub: "تاريخ البداية: " + D.format(s.startDate) };
      }
      if (s.state === "finished") {
        return { label: "التقليل التدريجي", main: "انتهت مدة جدول التقليل", sub: "الخطوة التالية هي الإقلاع الكامل. يمكنك تعديل الخطة أو اختيار الإقلاع المباشر." };
      }
      return { label: "التقليل التدريجي", main: "الهدف اليوم: " + s.todayTarget + " سيجارة كحد أقصى", sub: "الأسبوع " + s.week + " من " + s.weeks + " · الحد لهذا الأسبوع " + s.weekTotal + " سيجارة" };
    }
    if (s.state === "prep") {
      return { label: "التحضير للإقلاع", main: s.daysTo === 1 ? "يوم الإقلاع غداً" : "يوم الإقلاع بعد " + D.daysWord(s.daysTo), sub: "التاريخ: " + D.format(s.quitDate) };
    }
    return { label: "مرحلة الإقلاع", main: "اليوم رقم " + s.dayNumber + " من خطة الإقلاع", sub: "هذا ترتيب الأيام في خطتك، وليس إثباتاً للامتناع. وتعثّر يوم لا يمحو ما سبق." };
  }

  function homeCard(card, profile, plan) {
    var h;
    if (!profile) {
      h = '<h2 class="card-title">خطتك</h2>' +
        '<p class="note">ابدأ بملف التدخين: بضعة أسئلة قصيرة، وكلها تبقى على جهازك.</p>' +
        '<a class="btn btn-primary" href="#/profile">إعداد ملف التدخين</a>';
    } else if (!plan) {
      h = '<h2 class="card-title">خطتك</h2>' +
        '<p class="note">ملفك جاهز. اختر الآن التقليل التدريجي أو الإقلاع المباشر.</p>' +
        '<a class="btn btn-primary" href="#/plan">اختيار الخطة</a>';
    } else {
      var l = statusLines(plan);
      h = '<span class="badge">' + l.label + "</span>" +
        '<p class="stat">' + l.main + "</p>" +
        '<p class="note">' + l.sub + "</p>" +
        '<a class="btn btn-secondary" href="#/plan">عرض الخطة وتعديلها</a>';
    }
    card.innerHTML = h;
  }

  /* ---------- Screens ---------- */
  function needProfile(el) {
    el.innerHTML = '<h1 class="page-title">الخطة</h1>' +
      '<section class="card"><p>قبل اختيار الخطة نحتاج ملف التدخين، حتى نبني الخطة على عادتك الحالية.</p>' +
      '<a class="btn btn-primary" href="#/profile">إعداد ملف التدخين</a></section>';
  }

  function choose(el, st) {
    var has = !!st.plan;
    el.innerHTML =
      (has ? "" : '<p class="eyebrow">الخطوة 2 من 2</p>') +
      '<h1 class="page-title">اختر خطتك</h1>' +
      '<p class="lead">لا يوجد مسار أفضل للجميع. اختر ما يناسب طريقتك، وتستطيع تغييره لاحقاً.</p>' +
      (has ? '<p class="note">اختيار مسار جديد يحفظ خطتك الحالية في السجل، ولا يضيع أي شيء.</p>' : "") +
      '<section class="card"><h2 class="card-title">' + NB.icon("trending-up", 22) + " التقليل التدريجي</h2>" +
        "<p>تقلّل عدد السجائر خطوة بخطوة حتى هدفك. تحدد بنفسك تاريخ البداية والهدف، ونقترح لك جدولاً أسبوعياً تعدّله كما تشاء.</p>" +
        '<a class="btn btn-secondary" href="#/plan/gradual">اختيار التقليل التدريجي</a></section>' +
      '<section class="card"><h2 class="card-title">' + NB.icon("target", 22) + " الإقلاع المباشر</h2>" +
        "<p>تختار يوماً تتوقف فيه تماماً. قبله نعطيك قائمة تحضير بسيطة تساعدك على الاستعداد.</p>" +
        '<a class="btn btn-secondary" href="#/plan/direct">اختيار الإقلاع المباشر</a></section>' +
      '<p class="note">' + HELP + "</p>" +
      (has ? '<a class="btn btn-text" href="#/plan">رجوع إلى خطتي</a>' : "");
  }

  function stepsList(g, activeIdx) {
    return '<ol class="steps">' + g.steps.map(function (s, i) {
      return "<li" + (i === activeIdx ? ' class="is-now"' : "") + "><span>الأسبوع " + (i + 1) + " · من " + D.format(s.startDate) +
        (i === activeIdx ? " (الحالي)" : "") + "</span><b>" + s.perDay + " في اليوم</b></li>";
    }).join("") + "</ol>";
  }

  function summary(el, st) {
    var plan = st.plan, s = C.planStatus(plan, D.today()), l = statusLines(plan), body;
    if (plan.type === "gradual") {
      var g = plan.gradual;
      body =
        '<p class="stat">' + l.main + "</p><p class=\"note\">" + l.sub + "</p>" +
        '<p class="note">هدف خطتك: ' + (g.goalPerDay === 0 ? "الوصول إلى 0 سيجارة" : g.goalPerDay + " سيجارة في اليوم") + " بحلول " + D.format(g.goalDate) + ".</p>" +
        (g.goalPerDay > 0 ? '<p class="note">تذكير: هدفك النهائي هو الإقلاع الكامل، وهذه خطوة في الطريق إليه.</p>' : "") +
        '<details class="card-details"><summary>جدول الأسابيع</summary>' + stepsList(g, s.state === "active" ? s.stepIndex : -1) + "</details>";
    } else {
      var d = plan.direct, done = d.checklist || {};
      body =
        '<p class="stat">' + l.main + "</p><p class=\"note\">" + l.sub + "</p>" +
        '<fieldset class="check-box"><legend>قائمة التحضير</legend>' +
        CHECK.map(function (c) {
          return '<label class="check-row"><input type="checkbox" data-check="' + c[0] + '"' + (done[c[0]] ? " checked" : "") + "><span>" + c[1] + "</span></label>";
        }).join("") +
        '<p class="note">الحفظ يتم تلقائياً. <a href="#/profile">راجع محفزاتك في ملفك</a>.</p></fieldset>';
    }
    el.innerHTML =
      '<h1 class="page-title">خطتي</h1>' +
      '<section class="card"><span class="badge">' + l.label + "</span>" + body + "</section>" +
      '<p class="note">لم تلتزم بيوم ما؟ لا مشكلة. عدّل الخطة وكمّل، وسجلّك يبقى كما هو.</p>' +
      '<a class="btn btn-primary" href="#/plan/' + plan.type + '">تعديل الخطة</a>' +
      '<a class="btn btn-secondary" href="#/plan/choose">تغيير المسار</a>' +
      '<p class="note">' + HELP + "</p>" +
      (st.history.length ? '<p class="note">خططك السابقة المحفوظة في السجل: ' + st.history.length + "</p>" : "");

    Array.prototype.forEach.call(el.querySelectorAll("[data-check]"), function (box) {
      box.addEventListener("change", function () { NB.store.setChecklist(box.getAttribute("data-check"), box.checked); });
    });
  }

  function gradualForm(el, st) {
    var ex = st.plan && st.plan.type === "gradual" ? st.plan.gradual : null;
    var startPerDay = ex ? ex.startPerDay : st.profile.perDay;
    var today = D.today();
    var startDate = ex ? ex.startDate : today;
    var goalDate = ex ? ex.goalDate : D.add(startDate, 28);
    var steps = ex ? ex.steps.map(function (s) { return { startDate: s.startDate, perDay: s.perDay }; }) : null;

    el.innerHTML =
      '<h1 class="page-title">التقليل التدريجي</h1>' +
      '<p class="lead">استهلاكك الحالي ' + startPerDay + " سيجارة في اليوم. حدّد هدفك وتاريخ بدايتك، وهذا جدول مقترح تعدّله كما تشاء.</p>" +
      '<form id="gradualForm" class="stack" novalidate>' +
      '<fieldset class="card"><legend>أهدافك</legend>' +
        U.field({ id: "startDate", label: "تاريخ البداية", type: "date" }) +
        U.field({ id: "goalPerDay", label: "هدفك: كم سيجارة في اليوم؟", hint: "اكتب 0 إذا كان هدفك التوقف تماماً. هدفنا النهائي دائماً الإقلاع الكامل.", inputmode: "numeric", maxlength: 3 }) +
        U.field({ id: "goalDate", label: "متى تريد الوصول إلى هدفك؟", hint: "بعد أسبوع على الأقل وخلال سنة. اختر وتيرة تناسبك.", type: "date" }) +
        '<button type="button" class="btn btn-secondary" id="makeSteps">إنشاء جدول الأسابيع</button>' +
        '<p class="note">إعادة الإنشاء تستبدل تعديلاتك غير المحفوظة على الجدول.</p>' +
      "</fieldset>" +
      '<div id="stepsBox" class="stack" hidden></div>' +
      '<p class="error-summary" role="alert" hidden></p>' +
      '<a class="btn btn-text" href="' + (st.plan ? "#/plan" : "#/plan/choose") + '">رجوع</a>' +
      "</form>";

    var form = el.querySelector("#gradualForm");
    var q = function (s) { return form.querySelector(s); };
    q("#startDate").value = startDate;
    q("#goalPerDay").value = ex ? ex.goalPerDay : 0;
    q("#goalDate").value = goalDate;
    U.liveClear(form);

    function renderSteps() {
      var box = q("#stepsBox");
      box.hidden = false;
      box.innerHTML = '<fieldset class="card"><legend>جدولك الأسبوعي</legend>' +
        '<p class="note">الرقم هو أقصى عدد سجائر في اليوم لذلك الأسبوع. عدّله إذا احتجت.</p>' +
        steps.map(function (s, i) {
          return '<div class="step-row"><label for="step' + i + '">الأسبوع ' + (i + 1) + " · من " + D.format(s.startDate) + "</label>" +
            '<input id="step' + i + '" data-step="' + i + '" inputmode="numeric" maxlength="3" aria-describedby="step' + i + '-err"><p class="field-err" id="step' + i + '-err" hidden></p></div>';
        }).join("") + "</fieldset>" +
        '<button type="submit" class="btn btn-primary">' + (st.plan ? "حفظ التعديلات" : "حفظ الخطة") + "</button>";
      steps.forEach(function (s, i) { q("#step" + i).value = s.perDay; });
    }
    if (steps) renderSteps();

    q("#makeSteps").addEventListener("click", function () {
      U.clearAll(form);
      var bad = [];
      function take(id, res) { if (res.error) { U.setError(q("#" + id), res.error); bad.push(id); return null; } return res.value; }
      var sd = take("startDate", V.date(q("#startDate").value, D.add(today, -365), D.add(today, 90), "اختر تاريخاً خلال السنة الماضية أو الأشهر الثلاثة القادمة."));
      var gp = take("goalPerDay", V.goalPerDay(q("#goalPerDay").value, startPerDay));
      var gd = null;
      if (sd) {
        gd = take("goalDate", V.date(q("#goalDate").value, D.add(sd, 7), D.add(sd, 365), "اختر تاريخاً بعد البداية بأسبوع على الأقل وخلال سنة."));
      } else if (D.parse(q("#goalDate").value) === null) {
        take("goalDate", { error: "اختر تاريخاً صحيحاً." });
      }
      if (bad.length || sd === null || gp === null || gd === null) {
        U.showSummary(form, "راجع الحقول المعلّمة ثم أنشئ الجدول.");
        q("#" + bad[0]).focus();
        return;
      }
      steps = C.generateSteps({ startPerDay: startPerDay, goalPerDay: gp, startDate: sd, goalDate: gd });
      renderSteps();
      q("#stepsBox").scrollIntoView({ block: "start" });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!steps) return;
      U.clearAll(form);
      var bad = [], out = [];
      steps.forEach(function (s, i) {
        var input = q("#step" + i), res = V.step(input.value);
        if (res.error) { U.setError(input, res.error); bad.push(input); } else { out.push({ startDate: s.startDate, perDay: res.value }); }
      });
      if (bad.length) {
        U.showSummary(form, "راجع أرقام الجدول المعلّمة ثم احفظ.");
        bad[0].focus();
        return;
      }
      var gp = V.goalPerDay(q("#goalPerDay").value, startPerDay);
      var plan = {
        type: "gradual",
        gradual: {
          startDate: out[0].startDate, goalDate: q("#goalDate").value, startPerDay: startPerDay,
          goalPerDay: gp.error ? out[out.length - 1].perDay : gp.value, steps: out
        }
      };
      NB.store.savePlan(plan).then(function () { U.toast("تم حفظ خطتك"); NB.router.go("home"); });
    });
  }

  function directForm(el, st) {
    var ex = st.plan && st.plan.type === "direct" ? st.plan.direct : null;
    var today = D.today();
    var minDate = ex && D.diff(ex.quitDate, today) < 0 ? ex.quitDate : today;
    var done = ex ? ex.checklist || {} : {};

    el.innerHTML =
      '<h1 class="page-title">الإقلاع المباشر</h1>' +
      '<p class="lead">اختر يوماً تتوقف فيه تماماً، اليوم أو في موعد قريب. ولا حرج في أن تختار يوماً يناسب ظروفك.</p>' +
      '<form id="directForm" class="stack" novalidate>' +
      '<fieldset class="card"><legend>يوم الإقلاع</legend>' +
        U.field({ id: "quitDate", label: "تاريخ يوم الإقلاع", hint: "من اليوم وحتى ثلاثة أشهر.", type: "date" }) +
      "</fieldset>" +
      '<fieldset class="card"><legend>قائمة التحضير <span class="opt">(اختياري)</span></legend>' +
        '<p class="hint">خطوات بسيطة تجعل اليوم الأول أسهل. علّم ما أنجزته.</p>' +
        CHECK.map(function (c) {
          return '<label class="check-row"><input type="checkbox" name="check" value="' + c[0] + '"' + (done[c[0]] ? " checked" : "") + "><span>" + c[1] + "</span></label>";
        }).join("") +
      "</fieldset>" +
      '<p class="note">' + HELP + "</p>" +
      '<p class="error-summary" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-primary">' + (st.plan ? "حفظ التعديلات" : "حفظ الخطة") + "</button>" +
      '<a class="btn btn-text" href="' + (st.plan ? "#/plan" : "#/plan/choose") + '">رجوع</a>' +
      "</form>";

    var form = el.querySelector("#directForm");
    var input = form.querySelector("#quitDate");
    input.value = ex ? ex.quitDate : today;
    U.liveClear(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      U.clearAll(form);
      var res = V.date(input.value, minDate, D.add(today, 90), "اختر تاريخاً من اليوم وحتى ثلاثة أشهر.");
      if (res.error) {
        U.setError(input, res.error);
        U.showSummary(form, "راجع التاريخ ثم احفظ.");
        input.focus();
        return;
      }
      var checklist = {};
      Array.prototype.forEach.call(form.querySelectorAll('input[name="check"]'), function (c) { checklist[c.value] = c.checked; });
      NB.store.savePlan({ type: "direct", direct: { quitDate: res.value, checklist: checklist } })
        .then(function () { U.toast("تم حفظ خطتك"); NB.router.go("home"); });
    });
  }

  NB.pages.plan = function (sub) {
    return {
      title: "الخطة",
      html: '<p class="note" role="status">جارٍ التحميل…</p>',
      mount: function (el) {
        var alive = U.alive(el);
        load().then(function (st) {
          if (!alive()) return;
          if (!st.profile) { needProfile(el); return; }
          if (sub === "gradual") gradualForm(el, st);
          else if (sub === "direct") directForm(el, st);
          else if (sub === "choose" || !st.plan) choose(el, st);
          else summary(el, st);
        });
      }
    };
  };

  NB.planUI = { statusLines: statusLines, homeCard: homeCard };
})((window.NB = window.NB || {}));
