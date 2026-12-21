global.window = global;
const L = require('path').join(__dirname, '..', 'src', 'lib') + '/';
require(L + 'dates.js'); require(L + 'validate.js'); require(L + 'calc.js');
const { dates: D, validate: V, calc: C } = global.NB;
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log((ok ? 'PASS ' : 'FAIL ') + m + (ok ? '' : ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b))); if (!ok) fails++; };
// dates
eq(D.diff('2026-12-20', '2026-12-13'), 7, 'diff 7 days');
eq(D.diff('2027-03-29', '2027-03-26'), 3, 'diff across DST-ish boundary');
eq(D.add('2026-12-30', 3), '2027-01-02', 'add crosses year');
eq(D.add('2028-02-28', 1), '2028-02-29', 'leap day');
eq(D.parse('2026-02-30'), null, 'invalid date rejected');
eq(D.daysWord(1) + '|' + D.daysWord(2) + '|' + D.daysWord(5) + '|' + D.daysWord(14), 'يوم واحد|يومان|5 أيام|14 يوماً', 'days word');
// validate
eq(V.perDay('20').value, 20, 'perDay 20');
eq(V.perDay('٢٠').value, 20, 'perDay Arabic-Indic digits');
eq(!!V.perDay('0').error && !!V.perDay('-5').error && !!V.perDay('abc').error && !!V.perDay('201').error && !!V.perDay('2.5').error && !!V.perDay('').error, true, 'perDay rejects 0, negative, text, >200, decimal, empty');
eq(V.price('30,000').value, 30000, 'price with thousands comma');
eq(V.price('٣٫٥').value, 3.5, 'price Arabic decimal');
eq(!!V.price('0').error && !!V.price('-1').error && !!V.price('99999999').error, true, 'price rejects 0, negative, absurd');
eq(!!V.currency('').error && !!V.currency('abcdefghi').error && V.currency(' $ ').value === '$', true, 'currency');
eq(!!V.nickname('0933123456').error && V.nickname('أبو سالم').value === 'أبو سالم' && V.nickname('').value === '', true, 'nickname blocks phone-like, allows empty');
eq(!!V.goalPerDay('20', 20).error && V.goalPerDay('0', 20).value === 0 && V.goalPerDay('5', 20).value === 5, true, 'goal must be below current');
eq(!!V.date('2026-12-01', '2026-12-10', '2027-01-01', 'x').error, true, 'date before min rejected');
// calc
const steps = C.generateSteps({ startPerDay: 20, goalPerDay: 0, startDate: '2026-12-20', goalDate: '2027-01-17' });
eq(steps.map(s => s.perDay), [15, 10, 5, 0], '4 weeks 20 -> 0');
eq(steps.map(s => s.startDate), ['2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10'], 'weekly start dates');
const s2 = C.generateSteps({ startPerDay: 10, goalPerDay: 4, startDate: '2026-12-20', goalDate: '2027-01-01' });
eq(s2.length, 2, '12 days -> 2 weeks');
eq(s2[s2.length - 1].perDay, 4, 'last step equals goal');
let mono = true; const s3 = C.generateSteps({ startPerDay: 37, goalPerDay: 3, startDate: '2026-12-20', goalDate: '2027-12-19' });
for (let i = 1; i < s3.length; i++) if (s3[i].perDay > s3[i - 1].perDay) mono = false;
eq(mono && s3.length === 52 && s3[51].perDay === 3, true, 'non-increasing, 52 weeks, ends at goal');
const plan = { type: 'gradual', gradual: { goalPerDay: 0, steps } };
eq(C.planStatus(plan, '2026-12-19').state, 'upcoming', 'upcoming before start');
eq(C.planStatus(plan, '2026-12-19').daysTo, 1, 'one day to start');
const a = C.planStatus(plan, '2027-01-04'); eq([a.state, a.week, a.todayTarget, a.weekTotal], ['active', 3, 5, 35], 'week 3 target 5/day, 35/week');
eq(C.planStatus(plan, '2027-01-16').state, 'active', 'last day of plan (28 days) still active');
eq(C.planStatus(plan, '2027-01-17').state, 'finished', 'day after plan finished');
const d = { type: 'direct', direct: { quitDate: '2026-12-25' } };
eq([C.planStatus(d, '2026-12-20').state, C.planStatus(d, '2026-12-20').daysTo], ['prep', 5], 'direct prep 5 days');
eq([C.planStatus(d, '2026-12-25').state, C.planStatus(d, '2026-12-25').dayNumber], ['quitting', 1], 'quit day is day 1');
eq(C.planStatus(d, '2026-12-30').dayNumber, 6, 'day 6');
eq(C.costPerCig({ priceMode: 'pack', packPrice: 3, packSize: 20 }), 0.15, 'cost per cig from pack');
eq(C.costPerCig({ priceMode: 'single', singlePrice: 2 }), 2, 'cost per cig single');
console.log(fails ? 'FAILED ' + fails : 'ALL UNIT TESTS PASSED');

/* ---------- phase 3: dashboard maths ---------- */
{
  let f2 = 0;
  const eq2 = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log((ok ? 'PASS ' : 'FAIL ') + m + (ok ? '' : ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b))); if (!ok) f2++; };
  const profile = { perDay: 20, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' };
  const T = '2026-12-20';
  const plan = { type: 'gradual', gradual: { goalPerDay: 5, steps: [{ startDate: '2026-12-18', perDay: 15 }, { startDate: '2026-12-25', perDay: 10 }] } };
  const log = {
    '2026-12-17': { count: 5, times: [1000, 2000] },
    '2026-12-18': { count: 12, times: [] },
    '2026-12-19': { count: 0, times: [] },
    '2026-12-20': { count: 3, times: [5000] }
  };
  const s = C.summarize({ profile, plan, log, today: T, now: 5000 + 135 * 60000, baseline: { perDay: 25 } });
  eq2([s.daysCounted, s.baselineTotal, s.smokedTotal, s.avoided], [3, 60, 17, 43], 'avoided counts finished days only: 60 - 17 = 43');
  eq2(s.moneyNotSpent, 64.5, 'money = 43 x 1.5');
  eq2([s.today.logged, s.today.count, s.today.target], [true, 3, 15], 'today state and target');
  eq2(s.vsTarget, { days: 2, diff: 18 }, 'versus plan target on days the plan covers');
  eq2(s.week, { kind: 'cap', used: 15, cap: 105, daysLogged: 3 }, 'week cap sums logged days from step start');
  eq2(s.sinceLastMinutes, 135, 'minutes since last logged cigarette');
  eq2(s.originalPerDay, 25, 'original baseline reported');
  const none = C.summarize({ profile, plan: null, log: {}, today: T, now: 1 });
  eq2([none.daysCounted, none.avoided, none.moneyNotSpent, none.lastCigAt, none.today.logged, none.week], [0, 0, 0, null, false, null], 'nothing logged gives zeros and no last-cigarette time');
  const worse = C.summarize({ profile, plan: null, today: T, now: 1, log: { '2026-12-19': { count: 30, times: [] } } });
  eq2(worse.avoided, 0, 'smoking above baseline never gives negative avoided');
  const direct = { type: 'direct', direct: { quitDate: '2026-12-22', checklist: { removeItems: true, tellSupporter: true } } };
  eq2(C.summarize({ profile, plan: direct, log: {}, today: T, now: 1 }).week, { kind: 'prep', used: 2, cap: 4 }, 'prep checklist progress');
  const dq = C.summarize({ profile, plan: direct, today: '2026-12-24', now: 1, log: { '2026-12-23': { count: 0, times: [] }, '2026-12-24': { count: 0, times: [] } } });
  eq2([dq.week, dq.today.target], [{ kind: 'consistency', used: 2, cap: 7 }, 0], 'quit phase: consistency week and target 0');
  eq2([C.dayTarget(direct, '2026-12-21'), C.dayTarget(direct, '2026-12-22')], [null, 0], 'direct target starts on quit day');
  eq2([C.dayTarget(plan, '2026-12-17'), C.dayTarget(plan, '2026-12-26'), C.dayTarget(plan, '2027-01-01')], [null, 10, null], 'gradual target by day, null outside the plan');
  eq2([C.formatMoney(64.5, '$'), C.formatMoney(30000, 'ل.س'), C.formatMoney(0, '$')], ['64.5 $', '30,000 ل.س', '0 $'], 'money format');
  eq2([C.formatSince(0), C.formatSince(45), C.formatSince(135), C.formatSince(1500)], ['أقل من دقيقة', '45 دقيقة', '2 ساعة و15 دقيقة', '1 يوم و1 ساعة'], 'duration format');
  console.log(f2 ? 'PHASE 3 FAILED ' + f2 : 'PHASE 3 UNIT TESTS PASSED');
  if (f2) process.exitCode = 1;
}
