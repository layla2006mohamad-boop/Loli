/* Pure plan logic. No DOM, no storage: easy to test and safe to reuse. */
(function (NB) {
  "use strict";
  var D = NB.dates;

  /* Money per cigarette from what the person entered. */
  function costPerCig(profile) {
    if (!profile) return 0;
    if (profile.priceMode === "single") return Number(profile.singlePrice) || 0;
    return (Number(profile.packPrice) || 0) / (Number(profile.packSize) || 1);
  }

  /* A weekly reduction schedule from the current habit to the person's own goal.
     This is a starting suggestion, not a medical schedule: every step can be edited. */
  function generateSteps(o) {
    var days = D.diff(o.goalDate, o.startDate);
    var weeks = Math.max(1, Math.ceil(days / 7));
    var steps = [];
    for (var k = 0; k < weeks; k++) {
      var v = o.startPerDay - (o.startPerDay - o.goalPerDay) * (k + 1) / weeks;
      steps.push({ startDate: D.add(o.startDate, 7 * k), perDay: Math.max(o.goalPerDay, Math.round(v)) });
    }
    return steps;
  }

  /* Where the plan stands on a given day. Never claims the person has not smoked. */
  function planStatus(plan, todayKey) {
    if (!plan) return null;

    if (plan.type === "direct") {
      var d = D.diff(todayKey, plan.direct.quitDate);
      if (d < 0) return { type: "direct", state: "prep", daysTo: -d, quitDate: plan.direct.quitDate };
      return { type: "direct", state: "quitting", dayNumber: d + 1, quitDate: plan.direct.quitDate };
    }

    var g = plan.gradual, steps = g.steps;
    var first = steps[0].startDate;
    if (D.diff(todayKey, first) < 0) {
      return { type: "gradual", state: "upcoming", daysTo: D.diff(first, todayKey), startDate: first };
    }
    var idx = 0;
    for (var i = 0; i < steps.length; i++) {
      if (D.diff(todayKey, steps[i].startDate) >= 0) idx = i;
    }
    var endKey = D.add(steps[steps.length - 1].startDate, 6);
    if (D.diff(todayKey, endKey) > 0) {
      return { type: "gradual", state: "finished", goalPerDay: g.goalPerDay, endDate: endKey };
    }
    return {
      type: "gradual", state: "active", week: idx + 1, weeks: steps.length, stepIndex: idx,
      todayTarget: steps[idx].perDay, weekTotal: steps[idx].perDay * 7
    };
  }

  /* The daily limit the plan sets for a given day, or null when the plan does not cover that day. */
  function dayTarget(plan, day) {
    if (!plan) return null;
    if (plan.type === "direct") return D.diff(day, plan.direct.quitDate) >= 0 ? 0 : null;
    var steps = plan.gradual.steps;
    if (D.diff(day, steps[0].startDate) < 0) return null;
    if (D.diff(day, D.add(steps[steps.length - 1].startDate, 6)) > 0) return null;
    var idx = 0;
    for (var i = 0; i < steps.length; i++) { if (D.diff(day, steps[i].startDate) >= 0) idx = i; }
    return steps[idx].perDay;
  }

  var PREP_KEYS = ["removeItems", "tellSupporter", "knowTriggers", "prepAlternatives"];

  /* Everything the home screen shows, from what the person logged.
     "Avoided" compares the logged days with the baseline. It is an estimate, never proof of full abstinence.
     Only finished days count (today is added once it is over) and days the person did not log are left out. */
  function summarize(o) {
    var profile = o.profile, log = o.log || {}, today = o.today;
    if (!profile) return null;
    var base = profile.perDay;

    var days = Object.keys(log).filter(function (k) { return D.parse(k) !== null && D.diff(today, k) > 0; });
    var smoked = 0, vsDays = 0, vsDiff = 0;
    days.forEach(function (k) {
      smoked += log[k].count;
      var t = dayTarget(o.plan, k);
      if (t !== null) { vsDays += 1; vsDiff += t - log[k].count; }
    });
    var baselineTotal = base * days.length;
    var avoided = Math.max(0, baselineTotal - smoked);
    var perCig = costPerCig(profile);

    var entry = log[today];
    var lastCigAt = 0;
    Object.keys(log).forEach(function (k) {
      (log[k].times || []).forEach(function (t) { if (t > lastCigAt) lastCigAt = t; });
    });

    var res = {
      baselinePerDay: base, originalPerDay: o.baseline ? o.baseline.perDay : base,
      daysCounted: days.length, baselineTotal: baselineTotal, smokedTotal: smoked, avoided: avoided,
      perCig: perCig, moneyNotSpent: avoided * perCig,
      vsTarget: vsDays ? { days: vsDays, diff: vsDiff } : null,
      today: { logged: !!entry, count: entry ? entry.count : 0, target: dayTarget(o.plan, today) },
      lastCigAt: lastCigAt || null,
      sinceLastMinutes: lastCigAt && o.now ? Math.max(0, Math.floor((o.now - lastCigAt) / 60000)) : null,
      week: null
    };

    var st = o.plan ? planStatus(o.plan, today) : null;
    if (st && st.type === "gradual" && st.state === "active") {
      var from = o.plan.gradual.steps[st.stepIndex].startDate, used = 0, logged = 0;
      for (var d = from; D.diff(today, d) >= 0; d = D.add(d, 1)) {
        if (log[d]) { used += log[d].count; logged += 1; }
      }
      res.week = { kind: "cap", used: used, cap: st.weekTotal, daysLogged: logged };
    } else if (st && st.type === "direct" && st.state === "prep") {
      var list = o.plan.direct.checklist || {};
      res.week = { kind: "prep", used: PREP_KEYS.filter(function (k) { return list[k]; }).length, cap: PREP_KEYS.length };
    } else if (o.plan) {
      var n = 0;
      for (var i = 0; i < 7; i++) { if (log[D.add(today, -i)]) n += 1; }
      res.week = { kind: "consistency", used: n, cap: 7 };
    }
    return res;
  }

  /* How a logged day looks on the calendar. "over" is a neutral amber, never an alarm colour. */
  function dayStatus(plan, profile, entry, day) {
    if (!entry) return "none";
    if (entry.count === 0) return "zero";
    var t = dayTarget(plan, day);
    var limit = t !== null ? t : (profile ? profile.perDay - 1 : Infinity);
    return entry.count <= limit ? "ok" : "over";
  }

  /* Month layout for a week that starts on Saturday: how many blank cells first, and how many days. */
  function monthGrid(year, month) {
    var first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    return { offset: (first + 1) % 7, days: new Date(Date.UTC(year, month, 0)).getUTCDate() };
  }

  function formatNumber(n) { return Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function formatMoney(n, currency) { return formatNumber(n >= 100 ? Math.round(n) : Math.round(n * 100) / 100) + " " + currency; }
  function formatSince(mins) {
    if (mins < 1) return "أقل من دقيقة";
    if (mins < 60) return mins + " دقيقة";
    if (mins < 1440) { var h = Math.floor(mins / 60), m = mins % 60; return h + " ساعة" + (m ? " و" + m + " دقيقة" : ""); }
    var d = Math.floor(mins / 1440), hh = Math.floor((mins % 1440) / 60);
    return d + " يوم" + (hh ? " و" + hh + " ساعة" : "");
  }

  NB.calc = {
    costPerCig: costPerCig, generateSteps: generateSteps, planStatus: planStatus,
    dayTarget: dayTarget, dayStatus: dayStatus, monthGrid: monthGrid, summarize: summarize, formatNumber: formatNumber, formatMoney: formatMoney, formatSince: formatSince
  };
})((window.NB = window.NB || {}));
