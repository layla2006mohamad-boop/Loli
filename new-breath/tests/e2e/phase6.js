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
      const D = NB.dates, t = D.today();
      await NB.db.set('onboardingDone', true);
      await NB.db.set('profile', { perDay: 20, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' });
      await NB.db.set('baseline', { perDay: 20 });
      await NB.db.set('plan', { type: 'gradual', gradual: { startDate: D.add(t, -5), goalDate: D.add(t, 20), startPerDay: 20, goalPerDay: 0, steps: [{ startDate: D.add(t, -5), perDay: 6 }] } });
    });
    await p.reload(); await p.waitForSelector('#todayCard:not([hidden])');
    await p.waitForFunction(() => document.getElementById('toast') && !document.getElementById('toast').hidden);
    ok((await p.textContent('#toast')).includes('إنجاز جديد: بدأت رحلتك'), tag + ' toast for first achievement');
    await p.click('#logAdd');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('أول تسجيل'));
    ok(true, tag + ' logging earns first log');
    const saved = await p.evaluate(() => NB.db.get('achievements', {}));
    ok(saved.plan && saved.firstlog, tag + ' stored with dates');
    // lessons
    await p.goto(URL + '#/learn/cravings'); await p.reload(); await p.waitForSelector('article.prose');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('أول درس'));
    ok(true, tag + ' reading a lesson earns first lesson');
    // craving
    await p.goto(URL + '#/craving'); await p.reload(); await p.waitForSelector('#cvGo');
    await p.evaluate(() => { NB.craving.duration = 1; });
    await p.click('#cvGo'); await p.waitForSelector('#cvDone:not([hidden])', { timeout: 6000 });
    await p.click('#cvSave'); await p.waitForSelector('#todayCard:not([hidden])');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('أول رغبة'));
    ok(true, tag + ' waiting out a craving earns it');
    // prior day zero, then page
    await p.evaluate(async () => { const t = NB.dates.today(); const log = await NB.db.get('log', {}); log[NB.dates.add(t, -1)] = { count: 0, times: [] }; await NB.db.set('log', log); });
    await p.goto(URL + '#/achievements'); await p.reload(); await p.waitForSelector('.ach');
    await p.waitForFunction(() => /حققت \d+ من 18/.test(document.getElementById('achSum').textContent));
    const sum = await p.textContent('#achSum');
    const n = Number(/حققت (\d+)/.exec(sum)[1]);
    ok(n >= 5, tag + ' summary shows earned count (' + sum + ')');
    ok((await p.locator('#achDone .ach').count()) === n, tag + ' earned list matches');
    ok((await p.locator('#achNext .ach.is-locked').count()) === 18 - n, tag + ' locked list matches');
    ok(/حتى لو تعثرت/.test(await p.textContent('main')), tag + ' says slips do not erase');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 0, tag + ' no overflow (' + ov + ')');
    await p.screenshot({ path: SHOT + 'p6-ach-' + w + '.png', fullPage: true });
    // permanence: wipe the log, achievements stay
    await p.evaluate(async () => { await NB.db.set('log', {}); });
    await p.reload(); await p.waitForSelector('.ach');
    await p.waitForFunction(() => /حققت \d+ من 18/.test(document.getElementById('achSum').textContent));
    ok(Number(/حققت (\d+)/.exec(await p.textContent('#achSum'))[1]) === n, tag + ' earned achievements are never removed');
    // links
    await p.goto(URL + '#/home'); await p.reload(); await p.waitForSelector('.shortcuts');
    await p.click('.shortcuts a[href="#/achievements"]'); await p.waitForSelector('.ach');
    ok(true, tag + ' home shortcut works');
    await p.goto(URL + '#/progress'); await p.reload(); await p.waitForSelector('a[href="#/achievements"]');
    ok(true, tag + ' progress links to achievements');
    ok(errs.length === 0, tag + ' no console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
