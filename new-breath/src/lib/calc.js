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

  NB.calc = { costPerCig: costPerCig, generateSteps: generateSteps, planStatus: planStatus };
})((window.NB = window.NB || {}));
