const { chromium } = require('playwright');
const fs = require('fs');
const SHOT = (process.env.SHOT || require('os').tmpdir()) + '/';
const URL = 'http://localhost:8765/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, scheme] of [[360, 640, 'light'], [320, 568, 'dark']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'ar', colorScheme: scheme, acceptDownloads: true });
    const p = await ctx.newPage(); const tag = w + '/' + scheme;
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const reqs = []; p.on('request', r => { if (!r.url().startsWith(URL) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) reqs.push(r.url()); });
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => {
      const t = NB.dates.today();
      await NB.db.set('onboardingDone', true);
      await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' });
      await NB.db.set('baseline', { perDay: 10 });
      await NB.db.set('plan', { type: 'direct', direct: { quitDate: NB.dates.add(t, 5), checklist: {} } });
      await NB.db.set('log', { [NB.dates.add(t, -1)]: { count: 2, times: [] }, [NB.dates.add(t, -2)]: { count: 0, times: [] } });
      await NB.db.set('journal', { [NB.dates.add(t, -1)]: { mood: 3, note: 'ملاحظة' } });
      await NB.db.set('cravings', [{ id: 1, startedAt: Date.now(), seconds: 60 }]);
    });
    await p.goto(URL + '#/settings'); await p.reload(); await p.waitForSelector('a[href="#/privacy"]');
    await p.click('a[href="#/privacy"]'); await p.waitForSelector('#pvCounts li:nth-child(3)');
    await p.waitForFunction(() => document.querySelectorAll('#pvCounts li').length >= 6);
    const counts = await p.textContent('#pvCounts');
    ok(counts.includes('أيام مسجّلة: 2') && counts.includes('رغبات انتظرتها: 1') && counts.includes('يوميات: 1'), tag + ' counts shown');
    ok(/لا يرسل التطبيق بياناتك/.test(await p.textContent('main')), tag + ' no-sharing statement');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 0, tag + ' no overflow (' + ov + ')');
    await p.screenshot({ path: SHOT + 'p8-privacy-' + w + '.png', fullPage: true });
    // export
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#pvDownload')]);
    ok(/^new-breath-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), tag + ' download file name');
    const path = await dl.path(); const text = fs.readFileSync(path, 'utf8');
    const obj = JSON.parse(text);
    ok(obj.app === 'new-breath' && obj.format === 1 && Object.keys(obj.data.log).length === 2 && obj.data.profile.perDay === 10, tag + ' export holds the data');
    ok(!/"name"|"email"|"phone"/.test(text), tag + ' no identity fields in export');
    ok((await p.inputValue('#pvOut')).includes('"new-breath"'), tag + ' text view available');
    // import errors
    await p.fill('#pvPaste', 'hello'); await p.click('#pvCheck');
    ok(await p.isVisible('#pvImpErr'), tag + ' bad text shows error');
    ok(!(await p.isVisible('#pvImpYes')), tag + ' no restore button for bad file');
    // delete everything
    await p.click('#pvDel'); ok(await p.isVisible('#pvDelYes'), tag + ' delete asks first');
    await p.click('#pvDelNo'); ok(!(await p.isVisible('#pvDelYes')) && await p.isVisible('#pvDel'), tag + ' delete can be cancelled');
    ok(Object.keys(await p.evaluate(() => NB.db.get('log', {}))).length === 2, tag + ' cancelling deletes nothing');
    await p.click('#pvDel'); await p.click('#pvDelYes');
    await p.waitForSelector('#onboarding:not([hidden])', { timeout: 8000 });
    ok(true, tag + ' after delete the app starts from the beginning');
    const left = await p.evaluate(async () => (await NB.db.keys()));
    ok(left.length === 0, tag + ' every key removed (' + JSON.stringify(left) + ')');
    // restore from a file
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(URL + '#/privacy'); await p.reload(); await p.waitForSelector('#pvFile');
    fs.writeFileSync(SHOT + 'backup-test.json', text);
    await p.setInputFiles('#pvFile', SHOT + 'backup-test.json');
    await p.waitForSelector('#pvImpYes:not([hidden])');
    ok((await p.textContent('#pvImpAsk')).includes('2 يوم'), tag + ' restore previews the file');
    await p.click('#pvImpYes');
    await p.waitForFunction(() => document.getElementById('toast').textContent.includes('استعادة'));
    const restored = await p.evaluate(async () => ({ log: await NB.db.get('log', {}), prof: await NB.db.get('profile', null) }));
    ok(Object.keys(restored.log).length === 2 && restored.prof.perDay === 10, tag + ' data restored');
    // tampered file refused, nothing changes
    const t2 = JSON.parse(text); t2.data.log = { 'bad': { count: 1 } };
    await p.fill('#pvPaste', JSON.stringify(t2)); await p.click('#pvCheck');
    ok(await p.isVisible('#pvImpErr') && !(await p.isVisible('#pvImpYes')), tag + ' tampered file refused');
    ok(Object.keys(await p.evaluate(() => NB.db.get('log', {}))).length === 2, tag + ' refused file changes nothing');
    ok(reqs.length === 0, tag + ' no external requests: ' + reqs.join(','));
    ok(errs.length === 0, tag + ' no console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
