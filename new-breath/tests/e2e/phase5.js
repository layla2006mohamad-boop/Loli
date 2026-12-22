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
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(URL + '#/learn'); await p.reload();
    await p.waitForSelector('.article-list');
    ok((await p.locator('.article-link').count()) === 7, tag + ' seven lessons listed');
    ok(await p.getAttribute('#tabs a[data-route="learn"]', 'aria-current') === 'page', tag + ' learn tab current');
    ok((await p.title()).startsWith('التعلم'), tag + ' list title');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 0, tag + ' list no overflow');
    await p.screenshot({ path: SHOT + 'p5-list-' + w + '.png', fullPage: true });
    await p.click('.article-link[href="#/learn/timeline"]');
    await p.waitForSelector('article.prose');
    ok((await p.textContent('h1')).includes('جسمك'), tag + ' article opens');
    ok(await p.getAttribute('#tabs a[data-route="learn"]', 'aria-current') === 'page', tag + ' tab stays current on article');
    const links = await p.$$eval('.sources a', as => as.map(a => [a.href, a.target, a.rel]));
    ok(links.length >= 2 && links.every(l => l[0].startsWith('https://') && l[1] === '_blank' && /noopener/.test(l[2])), tag + ' sources are safe https links');
    ok((await p.textContent('main')).includes('راجعنا النص'), tag + ' review date shown');
    ok((await p.textContent('main')).includes('ليست تشخيصاً'), tag + ' disclaimer shown');
    const ov2 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov2 <= 0, tag + ' article no overflow (' + ov2 + ')');
    await p.screenshot({ path: SHOT + 'p5-article-' + w + '.png', fullPage: true });
    await p.click('a.back'); await p.waitForSelector('.article-list');
    ok(p.url().endsWith('#/learn'), tag + ' back returns to list');
    for (const a of await p.$$eval('.article-link', as => as.map(a => a.getAttribute('href')))) {
      await p.goto(URL + a); await p.reload(); await p.waitForSelector('article.prose');
      ok((await p.locator('.sources li').count()) >= 1, tag + ' ' + a + ' has sources');
    }
    await p.goto(URL + '#/learn/nope'); await p.reload(); await p.waitForSelector('.article-list');
    ok(true, tag + ' unknown lesson falls back to list');
    ok(errs.length === 0, tag + ' no console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
