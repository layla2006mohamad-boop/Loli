const { chromium } = require('playwright');
const fs = require('fs');
const URL = 'http://localhost:8765/';
const ROUTES = ['home', 'progress', 'learn', 'learn/cravings', 'journal', 'settings', 'profile', 'plan', 'plan/gradual', 'plan/direct', 'craving', 'achievements', 'triggers', 'privacy', 'chat'];
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const ONLY = process.env.ONLY || '';
  // A. static: service worker caches every file the page loads
  const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
  const srcs = [...html.matchAll(/(?:src|href)="((?:src|styles|icons)\/[^"]+|manifest\.webmanifest)"/g)].map(m => m[1]);
  const missing = srcs.filter(f => !sw.includes('"./' + f + '"'));
  ok(missing.length === 0, 'service worker lists every file index.html loads ' + missing.join(','));
  const onDisk = require('child_process').execSync("find src styles -type f -name '*.js' -o -type f -name '*.css'").toString().trim().split('\n');
  const unused = onDisk.filter(f => !html.includes(f) && !f.includes('tests'));
  ok(unused.length === 0, 'no source file is left out of index.html ' + unused.join(','));

  const b = await chromium.launch();
  // B. offline
  if (!ONLY) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.reload(); await p.waitForSelector('#app:not([hidden])');
    await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
    await p.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0])).keys()).length > 20, null, { timeout: 15000 });
    await p.reload(); await p.waitForTimeout(500);
    await ctx.setOffline(true);
    for (const r of ROUTES) {
      await p.goto(URL + '#/' + r).catch(() => {}); await p.reload(); await p.waitForSelector('main h1, main .page-title', { timeout: 8000 }).catch(() => {});
      const t = await p.evaluate(() => document.querySelector('main') ? document.querySelector('main').innerText.length : 0);
      ok(t > 30, 'offline route renders: ' + r);
    }
    ok(await p.isVisible('#offline'), 'offline banner shown');
    ok(errs.length === 0, 'offline: no page errors ' + errs.join('|'));
    await ctx.close();
  }
  // C. keyboard focus
  if (!ONLY) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    const p = await ctx.newPage();
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); });
    for (const r of ['home', 'settings', 'craving', 'progress']) {
      await p.goto(URL + '#/' + r); await p.reload(); await p.waitForSelector('main > *'); await p.waitForTimeout(300);
      await p.evaluate(() => { document.activeElement.blur(); });
      let bad = [], seen = new Set(), first = null;
      for (let i = 0; i < 45; i++) {
        await p.keyboard.press('Tab');
        const d = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); return { k: (e.id || e.className || e.tagName) + '|' + (e.getAttribute('href') || e.textContent.trim().slice(0, 12)), outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, shadow: s.boxShadow !== 'none', chip: !!(e.closest('.chip,.choice,.check-row,.opt-row')) }; });
        if (!d) continue; if (!first) first = d.k;
        if (seen.has(d.k)) break; seen.add(d.k);
        if (!d.outline && !d.shadow && !d.chip) bad.push(d.k);
      }
      ok(seen.size >= 6, 'keyboard reaches controls on ' + r + ' (' + seen.size + ')');
      ok(bad.length === 0, 'visible focus ring on ' + r + (bad.length ? ' missing: ' + bad.slice(0, 4).join(',') : ''));
    }
    await p.goto(URL + '#/home'); await p.reload(); await p.waitForSelector('main > *');
    await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Tab');
    ok(await p.evaluate(() => document.activeElement.className.includes('skip')), 'first Tab lands on the skip link');
    await ctx.close();
  }
  // D. partial / older data must never crash or print undefined/NaN
  {
    const cases = {
      'only onboarding done': async () => { await window.NB.db.set('onboardingDone', true); },
      'profile only': async () => { await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); },
      'single price mode': async () => { await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 5, priceMode: 'single', singlePrice: 2, currency: '€' }); await NB.db.set('baseline', { perDay: 5 }); },
      'finished gradual plan': async () => { const D = NB.dates, t = D.today(); await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); await NB.db.set('plan', { type: 'gradual', gradual: { startDate: D.add(t, -60), goalDate: D.add(t, -30), startPerDay: 10, goalPerDay: 0, steps: [{ startDate: D.add(t, -60), perDay: 5 }, { startDate: D.add(t, -53), perDay: 0 }] } }); },
      'upcoming plan': async () => { const D = NB.dates, t = D.today(); await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); await NB.db.set('plan', { type: 'gradual', gradual: { startDate: D.add(t, 3), goalDate: D.add(t, 30), startPerDay: 10, goalPerDay: 0, steps: [{ startDate: D.add(t, 3), perDay: 6 }] } }); },
      'direct plan, quit day reached': async () => { const D = NB.dates, t = D.today(); await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); await NB.db.set('plan', { type: 'direct', direct: { quitDate: D.add(t, -4), checklist: { removeItems: true } } }); await NB.db.set('log', { [D.add(t, -1)]: { count: 0, times: [] } }); },
      'sparse entries': async () => { const D = NB.dates, t = D.today(); await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 1, priceMode: 'pack', packPrice: 1, packSize: 1, currency: '$' }); await NB.db.set('log', { [t]: { count: 0, times: [] } }); await NB.db.set('cravings', [{ startedAt: Date.now() }]); await NB.db.set('journal', { [t]: { mood: 2 } }); }
    };
    for (const [name, fn] of Object.entries(cases)) {
      if (ONLY === 'rest' && !['upcoming plan','direct plan, quit day reached','sparse entries'].includes(name)) continue;
      const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
      await p.evaluate(fn);
      const bad = [];
      for (const r of ['home', 'progress', 'achievements', 'plan', 'journal', 'privacy', 'triggers']) {
        await p.goto(URL + '#/' + r); await p.reload(); await p.waitForSelector('main > *', { timeout: 8000 }); await p.waitForTimeout(200);
        const t = await p.evaluate(() => document.querySelector('main').innerText + ' ' + Array.from(document.querySelectorAll('main input, main textarea')).map(e => e.value).join(' '));
        if (/undefined|NaN|\[object|null|Infinity/.test(t)) bad.push(r + ': ' + (t.match(/.{0,25}(undefined|NaN|\[object|null|Infinity).{0,15}/) || [''])[0].replace(/\s+/g, ' '));
      }
      ok(errs.length === 0, 'data case "' + name + '": no errors ' + errs.slice(0, 2).join(' | '));
      ok(bad.length === 0, 'data case "' + name + '": no undefined/NaN text ' + bad.slice(0, 3).join(' ; '));
      await ctx.close();
    }
  }
  // E. time zones: today's date matches the device's local date
  for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Damascus']) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar', timezoneId: tz });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); await NB.db.set('profile', { perDay: 10, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$' }); });
    await p.goto(URL + '#/progress'); await p.reload(); await p.waitForSelector('.cal-day.is-today');
    const r = await p.evaluate(() => ({ key: NB.dates.today(), cell: document.querySelector('.cal-day.is-today').getAttribute('data-day'), local: new Date().toLocaleDateString('en-CA') }));
    ok(r.key === r.local && r.cell === r.key, 'time zone ' + tz + ': today=' + r.key);
    ok(errs.length === 0, 'time zone ' + tz + ': no errors');
    await ctx.close();
  }
  // F. reduced motion
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar', reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(URL + '#/craving'); await p.reload(); await p.waitForSelector('#cvGo'); await p.click('#cvGo');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.breath')).animationName === 'none'), 'reduced motion: breathing animation off');
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
