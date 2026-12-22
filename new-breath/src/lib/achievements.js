/* Achievements. Rules:
   - They reward effort (logging, waiting out cravings, learning), not only streaks.
   - Days without smoking are counted in total, never as an unbroken chain, so a slip resets nothing.
   - Once earned, an achievement is stored and never taken away. */
(function (NB) {
  "use strict";
  var C = NB.calc, D = NB.dates;

  function entries(log) { return Object.keys(log || {}).filter(function (k) { return D.parse(k) !== null; }); }

  var DEFS = [
    { id: "plan", icon: "target", title: "بدأت رحلتك", desc: "أنشأت ملفك واخترت خطتك.",
      test: function (c) { return !!(c.profile && c.plan); } },
    { id: "firstlog", icon: "check", title: "أول تسجيل", desc: "سجّلت أول يوم لك في التطبيق.",
      test: function (c) { return entries(c.log).length >= 1; } },
    { id: "logdays7", icon: "check", title: "7 أيام تسجيل", desc: "سجّلت 7 أيام بصدق، ولو لم تكن كلها مثالية.",
      test: function (c) { return entries(c.log).length >= 7; } },
    { id: "firstzero", icon: "shield-check", title: "أول يوم بلا تدخين", desc: "سجّلت يوماً بلا أي سيجارة.",
      test: function (c) { return entries(c.log).some(function (k) { return c.log[k].count === 0; }); } },
    { id: "zero3", icon: "shield-check", title: "3 أيام بلا تدخين", desc: "مجموع الأيام التي سجّلتها بلا سجائر، وليس بالضرورة متتالية.",
      test: function (c) { return entries(c.log).filter(function (k) { return c.log[k].count === 0; }).length >= 3; } },
    { id: "zero7", icon: "shield-check", title: "7 أيام بلا تدخين", desc: "المجموع لا يُصفَّر عندما تتعثر.",
      test: function (c) { return entries(c.log).filter(function (k) { return c.log[k].count === 0; }).length >= 7; } },
    { id: "intarget", icon: "target", title: "يوم ضمن الحد", desc: "أنهيت يوماً دون تجاوز حدّ خطتك.",
      test: function (c) {
        return entries(c.log).some(function (k) {
          var t = C.dayTarget(c.plan, k);
          return D.diff(c.today, k) > 0 && t !== null && c.log[k].count <= t;
        });
      } },
    { id: "crave1", icon: "wind", title: "أول رغبة عبرتها", desc: "انتظرت رغبة حتى هدأت.",
      test: function (c) { return (c.cravings || []).length >= 1; } },
    { id: "crave5", icon: "wind", title: "5 رغبات عبرتها", desc: "خمس مرات أعطيت نفسك وقتاً حتى مرّت الموجة.",
      test: function (c) { return (c.cravings || []).length >= 5; } },
    { id: "crave15", icon: "wind", title: "15 رغبة عبرتها", desc: "صار الانتظار مهارة عندك.",
      test: function (c) { return (c.cravings || []).length >= 15; } },
    { id: "avoid10", icon: "heart", title: "10 سجائر لم تدخنها", desc: "مقارنة بعادتك قبل البدء (تقدير).",
      test: function (c, s) { return !!s && s.avoided >= 10; } },
    { id: "avoid50", icon: "heart", title: "50 سيجارة لم تدخنها", desc: "مقارنة بعادتك قبل البدء (تقدير).",
      test: function (c, s) { return !!s && s.avoided >= 50; } },
    { id: "avoid200", icon: "heart", title: "200 سيجارة لم تدخنها", desc: "مقارنة بعادتك قبل البدء (تقدير).",
      test: function (c, s) { return !!s && s.avoided >= 200; } },
    { id: "learn1", icon: "book-open", title: "أول درس", desc: "قرأت درساً من مركز المعرفة.",
      test: function (c) { return (c.read || []).length >= 1; } },
    { id: "learnall", icon: "book-open", title: "أنهيت كل الدروس", desc: "قرأت كل دروس مركز المعرفة.",
      test: function (c) { return c.lessonCount > 0 && (c.read || []).length >= c.lessonCount; } },
    { id: "journal1", icon: "notebook", title: "أول يومية", desc: "كتبت أول يومية لك، وهي تبقى على جهازك.",
      test: function (c) { return Object.keys(c.journal || {}).length >= 1; } },
    { id: "trigplan", icon: "sliders", title: "خطة لمحفزاتك", desc: "كتبت ما ستفعله عندما يأتيك محفز.",
      test: function (c) { return Object.keys(c.triggerPlan || {}).some(function (k) { return String(c.triggerPlan[k] || "").trim(); }); } },
    { id: "prep", icon: "clock", title: "جهّزت للإقلاع", desc: "أكملت قائمة التحضير ليوم الإقلاع.",
      test: function (c) {
        var l = c.plan && c.plan.type === "direct" && c.plan.direct.checklist;
        return !!l && ["removeItems", "tellSupporter", "knowTriggers", "prepAlternatives"].every(function (k) { return l[k]; });
      } }
  ];

  /* Returns { id: true } for every achievement whose condition holds now. */
  function evaluate(ctx) {
    var s = C.summarize({ profile: ctx.profile, plan: ctx.plan, baseline: ctx.baseline, log: ctx.log, today: ctx.today, now: ctx.now || 0 });
    var out = {};
    DEFS.forEach(function (d) { if (d.test(ctx, s)) out[d.id] = true; });
    return out;
  }

  NB.achievements = { defs: DEFS, evaluate: evaluate };
})((window.NB = window.NB || {}));
