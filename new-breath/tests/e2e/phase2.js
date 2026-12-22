const { chromium } = require('playwright');
const SHOT = (process.env.SHOT || require('os').tmpdir()) + '/';
const URL = 'http://localhost:8765/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar', colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const db = k => p.evaluate(k2 => NB.db.get(k2, null), k);
  const overflow = async l => { const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(o <= 0, 'no horizontal scroll: ' + l + ' (' + o + ')'); };
  const txt = async s => (await p.textContent(s)) || '';
  const settle = () => p.waitForTimeout(250);

  await p.goto(URL);
  await p.waitForSelector('#onboarding:not([hidden])', { timeout: 6000 });
  await p.click('#obSkip');
  await p.waitForSelector('#profileForm');
  ok(p.url().endsWith('#/profile'), 'lands on profile after intro');
  ok((await txt('main')).includes('الخطوة 1 من 2'), 'step 1 of 2 label');
  ok(!(await p.isVisible('#cancelProfile')), 'no cancel link on first run');
  await overflow('profile');
  await p.screenshot({ path: SHOT + 'p1-profile.png', fullPage: true });

  // empty submit
  await p.click('#saveProfile');
  ok(await p.isVisible('.error-summary'), 'error summary shown on empty submit');
  ok((await p.getAttribute('#perDay', 'aria-invalid')) === 'true', 'perDay marked invalid');
  ok(await p.evaluate(() => document.activeElement.id) === 'perDay', 'focus moves to first invalid field');
  ok((await db('profile')) === null, 'nothing saved when invalid');
  // bad values
  await p.fill('#perDay', '0'); await p.fill('#packPrice', '-3'); await p.fill('#packSize', '0'); await p.fill('#currency', '');
  await p.fill('#nickname', '0933123456');
  await p.click('#saveProfile');
  for (const id of ['perDay', 'packPrice', 'packSize', 'currency', 'nickname']) ok((await p.getAttribute('#' + id, 'aria-invalid')) === 'true', id + ' rejected');
  await p.screenshot({ path: SHOT + 'p2-profile-errors.png', fullPage: true });
  await p.fill('#perDay', '20'); // typing clears that error
  ok(!(await p.getAttribute('#perDay', 'aria-invalid')), 'error clears while typing');
  // price mode toggle
  await p.check('input[name="priceMode"][value="single"]', { force: true });
  ok(await p.isVisible('#singleFields') && !(await p.isVisible('#packFields')), 'single price mode shows single field');
  await p.check('input[name="priceMode"][value="pack"]', { force: true });
  // valid
  await p.fill('#perDay', '٢٠');
  await p.fill('#packPrice', '30,000'); await p.fill('#packSize', '20'); await p.fill('#currency', 'ل.س');
  await p.selectOption('#firstCig', '30');
  await p.check('input[value="stress"]', { force: true }); await p.check('input[value="coffee"]', { force: true });
  await p.fill('#otherTrigger', 'السهر');
  await p.check('input[name="tried"][value="yes"]', { force: true });
  ok(await p.isVisible('#triedDetails'), 'previous-attempt details appear on yes');
  await p.fill('#helped', 'المشي'); await p.fill('#harder', 'الأصدقاء');
  await p.fill('#nickname', 'سامر');
  await p.click('#saveProfile');
  await p.waitForSelector('text=اختر خطتك');
  ok(p.url().endsWith('#/plan'), 'after profile goes to plan choice');
  ok(await p.isVisible('#toast'), 'toast confirms save');
  const prof = await db('profile');
  ok(prof && prof.perDay === 20 && prof.packPrice === 30000 && prof.packSize === 20 && prof.currency === 'ل.س', 'profile saved with parsed numbers');
  ok(JSON.stringify(prof.triggers.sort()) === JSON.stringify(['coffee', 'stress']) && prof.nickname === 'سامر' && prof.firstCig === '30', 'triggers, nickname, first cigarette saved');
  const base = await db('baseline'); ok(base && base.perDay === 20, 'baseline captured once');

  // choose
  ok((await txt('main')).includes('الخطوة 2 من 2'), 'step 2 of 2 label');
  ok(await p.isVisible('a[href="#/plan/gradual"]') && await p.isVisible('a[href="#/plan/direct"]'), 'both paths offered');
  await overflow('choose');
  await p.screenshot({ path: SHOT + 'p3-choose.png', fullPage: true });

  // gradual
  await p.click('a[href="#/plan/gradual"]');
  await p.waitForSelector('#gradualForm');
  const today = await p.evaluate(() => NB.dates.today());
  ok((await p.inputValue('#startDate')) === today, 'start date defaults to today');
  await p.fill('#goalPerDay', '20'); await p.click('#makeSteps');
  ok((await p.getAttribute('#goalPerDay', 'aria-invalid')) === 'true', 'goal not below current is rejected');
  await p.fill('#goalPerDay', '0'); await p.click('#makeSteps');
  await p.waitForSelector('#step3');
  ok((await p.locator('[data-step]').count()) === 4, '4 weekly steps generated');
  const vals = await p.$$eval('[data-step]', els => els.map(e => e.value));
  ok(JSON.stringify(vals) === JSON.stringify(['15', '10', '5', '0']), 'steps are 15,10,5,0 (' + vals + ')');
  await overflow('gradual steps');
  await p.screenshot({ path: SHOT + 'p4-gradual.png', fullPage: true });
  await p.fill('#step1', 'x'); await p.click('#stepsBox button[type="submit"]');
  ok((await p.getAttribute('#step1', 'aria-invalid')) === 'true', 'bad step value rejected');
  await p.fill('#step1', '12');
  await p.click('#stepsBox button[type="submit"]');
  await p.waitForSelector('#planCard .stat');
  ok(p.url().endsWith('#/home'), 'saving plan returns home');
  ok((await txt('#planCard')).includes('الهدف اليوم: 15 سيجارة كحد أقصى'), 'home shows today target');
  ok((await txt('.eyebrow')).includes('سامر'), 'home greets pseudonym');
  await overflow('home with plan');
  await p.screenshot({ path: SHOT + 'p5-home.png' });
  await p.reload(); await p.waitForSelector('#planCard .stat', { timeout: 8000 });
  ok((await txt('#planCard')).includes('15 سيجارة'), 'plan persists after reload');
  let plan = await db('plan');
  ok(plan.type === 'gradual' && plan.gradual.steps[1].perDay === 12 && plan.gradual.startPerDay === 20, 'stored plan keeps edit and starting habit');

  // summary
  await p.click('#planCard a'); await p.waitForURL(/#\/plan/); await p.waitForSelector('main h1:has-text("خطتي")');
  ok((await txt('main')).includes('التقليل التدريجي') && (await txt('main')).includes('الأسبوع 1 من 4'), 'summary shows path and week');
  await p.click('summary'); ok(await p.isVisible('.steps'), 'weekly schedule opens');
  await overflow('summary gradual');
  await p.screenshot({ path: SHOT + 'p6-summary.png', fullPage: true });

  // switch path
  await p.click('a[href="#/plan/choose"]'); await p.waitForSelector('text=اختر خطتك');
  ok((await txt('main')).includes('يحفظ خطتك الحالية في السجل'), 'switch note: nothing lost');
  await p.click('a[href="#/plan/direct"]'); await p.waitForSelector('#directForm');
  await p.check('input[value="removeItems"]', { force: true }); await p.check('input[value="tellSupporter"]', { force: true });
  await overflow('direct form');
  await p.screenshot({ path: SHOT + 'p7-direct.png', fullPage: true });
  // invalid dates
  const yesterday = await p.evaluate(() => NB.dates.add(NB.dates.today(), -1));
  const far = await p.evaluate(() => NB.dates.add(NB.dates.today(), 91));
  await p.fill('#quitDate', yesterday); await p.click('#directForm button[type="submit"]');
  ok((await p.getAttribute('#quitDate', 'aria-invalid')) === 'true', 'past quit date rejected');
  await p.fill('#quitDate', far); await p.click('#directForm button[type="submit"]');
  ok((await p.getAttribute('#quitDate', 'aria-invalid')) === 'true', 'quit date beyond 90 days rejected');
  await p.fill('#quitDate', today); await p.click('#directForm button[type="submit"]');
  await p.waitForSelector('#planCard .stat');
  ok((await txt('#planCard')).includes('اليوم رقم 1'), 'home shows day 1 of quit plan');
  ok((await p.evaluate(() => NB.db.get('planHistory', []))).length === 1, 'previous plan archived in history');
  plan = await db('plan');
  ok(plan.type === 'direct' && plan.direct.checklist.removeItems && plan.direct.checklist.tellSupporter && !plan.direct.checklist.knowTriggers, 'checklist saved');

  // checklist live save
  await p.click('#planCard a'); await p.waitForSelector('[data-check]'); await p.waitForTimeout(500);
  await p.check('[data-check="knowTriggers"]', { force: true }); await settle();
  await p.reload(); await p.waitForSelector('[data-check]', { timeout: 8000 });
  ok(await p.isChecked('[data-check="knowTriggers"]') && await p.isChecked('[data-check="removeItems"]'), 'checklist persists after reload');
  await overflow('summary direct');
  await p.screenshot({ path: SHOT + 'p8-summary-direct.png', fullPage: true });

  // gradual validation while a direct plan exists: goal not below current
  await p.goto(URL + '#/plan/gradual'); await p.waitForSelector('#gradualForm', { timeout: 8000 });
  ok((await p.inputValue('#goalPerDay')) === '0', 'gradual form prefilled for new gradual plan');

  // edit profile keeps baseline and logs change
  await p.goto(URL + '#/profile'); await p.waitForSelector('#profileForm', { timeout: 8000 });
  ok((await p.inputValue('#perDay')) === '20' && (await p.inputValue('#nickname')) === 'سامر', 'profile form prefilled from storage');
  ok(await p.isVisible('#cancelProfile'), 'cancel link on edit');
  ok(await p.isChecked('input[value="stress"]') && await p.isChecked('input[name="tried"][value="yes"]'), 'triggers and attempt answer restored');
  await p.fill('#perDay', '15'); await p.click('#saveProfile');
  await p.waitForSelector('#planCard .stat');
  ok(p.url().endsWith('#/home'), 'edit with a plan returns home');
  const base2 = await db('baseline'), log = await p.evaluate(() => NB.db.get('baselineLog', []));
  ok(base2.perDay === 20, 'original baseline unchanged (20)');
  ok(log.some(l => l.field === 'perDay' && l.from === 20 && l.to === 15), 'baseline edit logged');
  plan = await db('plan'); ok(plan.type === 'direct', 'plan untouched by profile edit');

  // goal below new current habit
  await p.goto(URL + '#/plan/gradual'); await p.waitForSelector('#gradualForm', { timeout: 8000 });
  await p.fill('#goalPerDay', '15'); await p.click('#makeSteps');
  ok((await p.getAttribute('#goalPerDay', 'aria-invalid')) === 'true', 'goal 15 rejected when habit is 15');

  // settings links
  await p.goto(URL + '#/settings'); await p.waitForSelector('text=ملفي وخطتي', { timeout: 8000 });
  await p.click('a[href="#/profile"]'); await p.waitForSelector('#profileForm');
  ok(true, 'settings link opens profile');

  // labels
  for (const route of ['#/profile', '#/plan/direct', '#/plan/gradual']) {
    await p.goto(URL + route); await p.waitForSelector('form', { timeout: 8000 });
    const unl = await p.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e => !e.labels.length && !e.getAttribute('aria-label')).map(e => e.id || e.name));
    ok(unl.length === 0, 'every field has a label on ' + route + ' ' + unl.join(','));
  }

  // 320px dark
  const ctx2 = await b.newContext({ viewport: { width: 320, height: 568 }, locale: 'ar', colorScheme: 'dark' });
  const q = await ctx2.newPage();
  q.on('pageerror', e => errs.push('pageerror2: ' + e.message));
  await q.goto(URL); await q.waitForSelector('#onboarding:not([hidden])', { timeout: 6000 }); await q.click('#obSkip');
  await q.waitForSelector('#profileForm');
  const o1 = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(o1 <= 0, 'no horizontal scroll at 320px profile (' + o1 + ')');
  await q.fill('#perDay', '10'); await q.fill('#packPrice', '3'); await q.fill('#packSize', '20'); await q.fill('#currency', '$');
  await q.click('#saveProfile'); await q.waitForSelector('text=اختر خطتك');
  await q.click('a[href="#/plan/gradual"]'); await q.waitForSelector('#gradualForm');
  await q.fill('#goalPerDay', '2'); await q.click('#makeSteps'); await q.waitForSelector('#step0');
  const o2 = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(o2 <= 0, 'no horizontal scroll at 320px gradual steps (' + o2 + ')');
  await q.screenshot({ path: SHOT + 'p9-320-dark-gradual.png', fullPage: true });

  console.log(errs.length ? errs.join('\n') : 'no console errors');
  ok(errs.length === 0, 'no console/page errors');
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL PASSED');
})();
