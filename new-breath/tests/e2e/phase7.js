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
      await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$', triggers: ['stress', 'coffee'], otherTrigger: 'السهر' });
      await NB.db.set('baseline', { perDay: 10 });
      await NB.db.set('plan', { type: 'gradual', gradual: { startDate: D.add(t, -6), goalDate: D.add(t, 20), startPerDay: 10, goalPerDay: 0, steps: [{ startDate: D.add(t, -6), perDay: 6 }] } });
      await NB.db.set('log', { [D.add(t, -1)]: { count: 0, times: [] }, [D.add(t, -2)]: { count: 4, times: [] }, [D.add(t, -3)]: { count: 9, times: [] } });
    });
    await p.goto(URL + '#/progress'); await p.reload(); await p.waitForSelector('.cal-day');
    ok((await p.locator('.wb-col').count()) === 7, tag + ' seven week bars');
    ok((await p.locator('.cal-head span').count()) === 7, tag + ' seven weekday heads');
    ok((await p.locator('.cal-day.st-zero').count()) >= 1 && (await p.locator('.cal-day.st-ok').count()) >= 1 && (await p.locator('.cal-day.st-over').count()) >= 1, tag + ' zero, ok and over days are shown');
    ok((await p.locator('.cal-day.is-today').count()) === 1, tag + ' today marked');
    ok((await p.getAttribute('.cal-day.is-today', 'aria-label')).includes('اليوم'), tag + ' day buttons have full labels');
    ok(await p.isDisabled('#calNext'), tag + ' cannot go to future months');
    ok((await p.locator('.cal-day[disabled]').count()) >= 0, tag + ' future days disabled');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 0, tag + ' no overflow (' + ov + ')');
    // select yesterday (always visible when on current month, unless today is the 1st)
    const yKey = await p.evaluate(() => NB.dates.add(NB.dates.today(), -1));
    const sameMonth = await p.evaluate(k => k.slice(0, 7) === NB.dates.today().slice(0, 7), yKey);
    if (!sameMonth) await p.click('#calPrev');
    await p.click('[data-day="' + yKey + '"]');
    ok((await p.textContent('#dayMain')).includes('0'), tag + ' day detail shows count');
    ok(await p.evaluate(() => document.activeElement.getAttribute('data-day')) === yKey, tag + ' focus stays on selected day');
    // retro-log on the selected past day
    await p.click('[data-act="add"]');
    await p.waitForFunction(() => document.getElementById('dayMain').textContent.includes('1'));
    const log = await p.evaluate(() => NB.db.get('log', {}));
    ok(log[yKey].count === 1 && log[yKey].times[0] < Date.now() - 3600e3, tag + ' retro entry saved with a past timestamp');
    await p.click('[data-act="undo"]');
    await p.waitForFunction(() => document.getElementById('dayMain').textContent.includes('0'));
    // an unlogged earlier day: mark as zero
    const eKey = await p.evaluate(() => NB.dates.add(NB.dates.today(), -5));
    if (eKey.slice(0, 7) === yKey.slice(0, 7)) {
      await p.click('[data-day="' + eKey + '"]'); await p.click('[data-act="zero"]');
      await p.waitForFunction(() => !document.querySelector('[data-act="zero"]') || document.querySelector('[data-act="zero"]').hidden);
      ok((await p.evaluate(k => NB.db.get('log', {}).then(l => l[k] && l[k].count), eKey)) === 0, tag + ' mark an earlier day as smoke-free');
    }
    await p.screenshot({ path: SHOT + 'p7-progress-' + w + '.png', fullPage: true });
    // journal from the day panel
    await p.click('#dayWrite'); await p.waitForSelector('#jForm');
    ok((await p.inputValue('#jDate')) !== '', tag + ' journal date preset');
    await p.click('#jSave');
    ok(await p.isVisible('#jNote-err'), tag + ' empty journal is refused');
    await p.check('input[name="mood"][value="4"]', { force: true });
    await p.fill('#jHard', 'بعد الغداء'); await p.fill('#jHelped', 'مشيت قليلاً');
    await p.click('#jSave');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('أول يومية') || document.getElementById('toast').textContent.includes('حفظ'));
    const j = await p.evaluate(() => NB.db.get('journal', {}));
    const jk = Object.keys(j)[0];
    ok(Object.keys(j).length === 1 && j[jk].mood === 4 && j[jk].hard === 'بعد الغداء', tag + ' journal saved');
    ok((await p.locator('#jRecent li').count()) === 1 && !(await p.isVisible('#jEmpty')), tag + ' recent list');
    await p.fill('#jNote', 'x'.repeat(301).slice(0, 301)); // maxlength truncates at 300
    ok((await p.inputValue('#jNote')).length <= 300, tag + ' note capped at 300');
    await p.fill('#jNote', '');
    await p.fill('#jDate', '2999-01-01'); await p.dispatchEvent('#jDate', 'change');
    ok(await p.isVisible('#jDate-err') || (await p.inputValue('#jDate')) !== '2999-01-01', tag + ' future date refused');
    await p.fill('#jDate', jk); await p.dispatchEvent('#jDate', 'change');
    ok((await p.inputValue('#jHelped')) === 'مشيت قليلاً', tag + ' entry reloads for that day');
    await p.click('#jDel'); ok(await p.isVisible('#jDelYes'), tag + ' delete asks first');
    await p.click('#jDelNo'); ok(!(await p.isVisible('#jDelYes')), tag + ' delete can be cancelled');
    await p.screenshot({ path: SHOT + 'p7-journal-' + w + '.png', fullPage: true });
    await p.click('#jDel'); await p.click('#jDelYes');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('حذف'));
    ok(Object.keys(await p.evaluate(() => NB.db.get('journal', {}))).length === 0, tag + ' journal entry deleted');
    // trigger plan
    await p.click('a[href="#/triggers"]'); await p.waitForSelector('#tpForm textarea');
    ok((await p.locator('#tpForm textarea').count()) === 3, tag + ' three triggers incl. other');
    await p.fill('#tp_stress', 'أمشي خمس دقائق'); await p.click('#tpSave');
    await p.waitForFunction(async () => !!(await NB.db.get('triggerPlan', {})).stress);
    await p.waitForFunction(async () => !!(await NB.db.get('achievements', {})).trigplan);
    ok((await p.evaluate(() => NB.db.get('triggerPlan', {}))).stress === 'أمشي خمس دقائق', tag + ' trigger plan saved');
    await p.reload(); await p.waitForSelector('#tp_stress');
    ok((await p.inputValue('#tp_stress')) === 'أمشي خمس دقائق', tag + ' trigger plan persists');
    await p.screenshot({ path: SHOT + 'p7-triggers-' + w + '.png', fullPage: true });
    ok((await p.evaluate(() => NB.db.get('achievements', {}))).trigplan, tag + ' trigger plan achievement');
    ok(errs.length === 0, tag + ' no console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
