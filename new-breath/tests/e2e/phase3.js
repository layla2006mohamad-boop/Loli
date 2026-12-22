const { chromium } = require('playwright');
const SHOT = (process.env.SHOT || require('os').tmpdir()) + '/';
const URL = 'http://localhost:8765/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, scheme] of [[360, 640, 'light'], [320, 568, 'dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'ar', colorScheme: scheme });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    const tag = w + '/' + scheme;
    await p.goto(URL);
    await p.waitForSelector('#onboarding:not([hidden])', { timeout: 6000 });
    // seed
    await p.evaluate(async () => {
      const D = NB.dates, t = D.today(), d = n => D.add(t, n);
      await NB.db.set('onboardingDone', true);
      await NB.db.set('profile', { perDay: 20, priceMode: 'pack', packPrice: 30, packSize: 20, currency: 'ل.س', nickname: 'عادل' });
      await NB.db.set('baseline', { perDay: 20 });
      await NB.db.set('plan', { type: 'gradual', gradual: { startDate: d(-3), goalDate: d(25), startPerDay: 20, goalPerDay: 0, steps: [{ startDate: d(-3), perDay: 5 }, { startDate: d(4), perDay: 3 }] } });
      await NB.db.set('log', { [d(-2)]: { count: 4, times: [Date.now() - 3600e3 * 40] }, [d(-1)]: { count: 0, times: [] } });
    });
    await p.reload();
    await p.waitForSelector('#todayCard:not([hidden])', { timeout: 6000 });
    const txt = async s => ((await p.textContent(s)) || '').trim();
    ok((await txt('#todayMain')).includes('لم تسجّل'), tag + ' today not logged yet');
    ok(await p.isVisible('#logZero'), tag + ' zero button shown');
    ok(await p.isDisabled('#logUndo'), tag + ' undo disabled at 0');
    ok((await txt('#sAvoided')) === '36', tag + ' avoided = 40 - 4 = 36 (got ' + (await txt('#sAvoided')) + ')');
    ok((await txt('#sMoney')) === '54 ل.س', tag + ' money 36 x 1.5 (got ' + (await txt('#sMoney')) + ')');
    ok((await txt('#sSince')).includes('منذ آخر سيجارة'), tag + ' since last shown');
    // add x5 (target 5)
    for (let i = 0; i < 5; i++) await p.click('#logAdd');
    await p.waitForFunction(() => document.querySelector('#todayMain').textContent.includes('5 من 5'));
    ok(!(await p.getAttribute('#todayBar', 'class')).includes('is-over'), tag + ' at limit is not over');
    await p.click('#logAdd');
    await p.waitForFunction(() => document.querySelector('#todayMain').textContent.includes('6 من 5'));
    ok((await p.getAttribute('#todayBar', 'class')).includes('is-over'), tag + ' over limit styled');
    ok(!/فشل|خسرت|سيئ/.test(await txt('#todayNote')), tag + ' over message is non-judgmental');
    ok(await p.evaluate(() => document.activeElement.id) === 'logAdd', tag + ' focus stays on button');
    await p.click('#logUndo');
    await p.waitForFunction(() => document.querySelector('#todayMain').textContent.includes('5 من 5'));
    ok((await txt('#weekMain')).includes('من 35'), tag + ' week cap = 35 (got ' + (await txt('#weekMain')) + ')');
    // rapid taps are not lost
    await Promise.all([p.click('#logAdd'), p.click('#logAdd'), p.click('#logAdd')]);
    await p.waitForFunction(() => document.querySelector('#todayMain').textContent.includes('8 من 5'));
    ok(true, tag + ' rapid taps all counted');
    await p.reload();
    await p.waitForSelector('#todayCard:not([hidden])');
    ok((await txt('#todayMain')).includes('8 من 5'), tag + ' persists after reload');
    ok((await txt('#sAvoided')) === '36', tag + ' today not yet counted in avoided');
    ok(!(await p.isVisible('#logZero')), tag + ' zero hidden once logged');
    await p.click('#msgNext');
    ok((await txt('#msgText')).length > 5, tag + ' message shows');
    const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(o <= 0, tag + ' no horizontal scroll (' + o + ')');
    await p.screenshot({ path: SHOT + 'p3-home-' + w + '.png', fullPage: true });
    ok(errs.length === 0, tag + ' no console errors ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
