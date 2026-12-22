const { chromium } = require('playwright');
const SHOT = (process.env.SHOT || require('os').tmpdir()) + '/';
const URL = 'http://localhost:8765/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, scheme] of [[360, 640, 'light'], [320, 568, 'dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'ar', colorScheme: scheme });
    const p = await ctx.newPage(); const tag = w + '/' + scheme;
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => {
      await NB.db.set('onboardingDone', true);
      await NB.db.set('profile', { perDay: 20, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$', triggers: ['stress', 'coffee'] });
      await NB.db.set('baseline', { perDay: 20 });
    });
    await p.reload(); await p.waitForSelector('a.hero-btn');
    await p.click('a.hero-btn'); await p.waitForSelector('#cvGo');
    ok(p.url().endsWith('#/craving'), tag + ' opens craving route');
    ok((await p.title()).includes('الرغبة'), tag + ' page title');
    await p.evaluate(() => { NB.craving.duration = 4; });
    await p.check('input[name="before"][value="4"]', { force: true });
    await p.click('#cvGo');
    ok(await p.isVisible('#cvRun') && !(await p.isVisible('#cvStart')), tag + ' run phase shown');
    ok(/\d:\d\d/.test(await p.textContent('#cvTime')), tag + ' timer shown');
    ok(['شهيق ببطء', 'زفير ببطء'].includes((await p.textContent('#cvPhase')).trim()), tag + ' breathing text');
    ok(!/حبس/.test((await p.textContent('#cvPhase'))) , tag + ' no hold phase');
    ok((await p.textContent('#cvIdea')).length > 5, tag + ' alternative shown');
    await p.click('#cvNextIdea');
    await p.click('#cvSkipBreath');
    ok(!(await p.isVisible('.breath')), tag + ' breathing can be skipped');
    await p.click('#cvSkipBreath');
    ok(await p.isVisible('.breath'), tag + ' breathing can be shown again');
    await p.screenshot({ path: SHOT + 'p4-run-' + w + '.png' });
    await p.waitForSelector('#cvDone:not([hidden])', { timeout: 8000 });
    ok(true, tag + ' timer ends in done phase');
    ok((await p.locator('#cvTriggers label').count()) === 3, tag + ' triggers from profile plus "unknown"');
    const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(o <= 0, tag + ' no overflow (' + o + ')');
    await p.screenshot({ path: SHOT + 'p4-done-' + w + '.png', fullPage: true });
    // extra 3 minutes, then stop early
    await p.click('#cvMore'); ok(await p.isVisible('#cvRun'), tag + ' extra time restarts');
    await p.click('#cvStop'); await p.waitForSelector('#cvDone:not([hidden])');
    await p.check('input[name="after"][value="2"]', { force: true });
    await p.check('input[name="trigger"][data-label="التوتر"]', { force: true });
    await p.click('#cvSave');
    await p.waitForSelector('#todayCard:not([hidden])');
    const list = await p.evaluate(() => NB.db.get('cravings', []));
    ok(list.length === 1 && list[0].before === 4 && list[0].after === 2 && list[0].trigger === 'التوتر', tag + ' saved with optional answers');
    ok((await p.textContent('#sCrav')).includes('1'), tag + ' count shown on home');
    // optional: save with nothing chosen
    await p.click('a.hero-btn'); await p.waitForSelector('#cvGo'); await p.evaluate(() => { NB.craving.duration = 1; });
    await p.click('#cvGo'); await p.waitForSelector('#cvDone:not([hidden])', { timeout: 6000 });
    await p.click('#cvSave'); await p.waitForSelector('#todayCard:not([hidden])');
    const l2 = await p.evaluate(() => NB.db.get('cravings', []));
    ok(l2.length === 2 && l2[1].before === null && l2[1].after === null && l2[1].trigger === null, tag + ' saves with nothing chosen');
    // leaving mid-run stops the timer and saves nothing
    await p.click('a.hero-btn'); await p.waitForSelector('#cvGo'); await p.evaluate(() => { NB.craving.duration = 60; });
    await p.click('#cvGo'); await p.evaluate(() => { location.hash = '#/settings'; }); await p.waitForTimeout(400);
    ok((await p.evaluate(() => NB.db.get('cravings', []))).length === 2, tag + ' leaving mid-run saves nothing');
    ok(errs.length === 0, tag + ' no console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
