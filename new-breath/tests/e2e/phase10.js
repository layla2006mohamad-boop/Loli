/* Launch checks: manifest, icons, head tags, install flow, and running from a sub-folder (like GitHub Pages). */
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = 'http://localhost:8765/';
const SUB = 'http://localhost:8766/new-breath/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const png = f => { const d = fs.readFileSync(f); return [d.readUInt32BE(16), d.readUInt32BE(20)]; };
(async () => {
  const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
  ok(m.name && m.short_name && m.start_url && m.display === 'standalone' && m.lang === 'ar' && m.dir === 'rtl', 'manifest basics (name, start_url, standalone, ar/rtl)');
  ok(/^#[0-9a-f]{6}$/i.test(m.theme_color) && /^#[0-9a-f]{6}$/i.test(m.background_color), 'manifest colours');
  ok(m.start_url.startsWith('./') && m.scope === './', 'start_url and scope are relative (works in a sub-folder)');
  for (const i of m.icons) {
    const [w, h] = png('./' + i.src); const [mw, mh] = i.sizes.split('x').map(Number);
    ok(w === mw && h === mh, 'icon ' + i.src + ' is really ' + i.sizes + ' (' + w + 'x' + h + ')');
  }
  ok(m.icons.some(i => i.sizes === '192x192') && m.icons.some(i => i.sizes === '512x512') && m.icons.some(i => i.purpose === 'maskable'), 'has 192, 512 and a maskable icon');
  ok(m.shortcuts.length >= 2 && m.shortcuts.every(s => s.url.startsWith('./#/')), 'shortcuts open app routes');
  ok(png('icons/apple-touch-icon-180.png').join() === '180,180', 'apple touch icon is 180x180');
  const html = fs.readFileSync('index.html', 'utf8');
  ok(/rel="apple-touch-icon"[^>]*apple-touch-icon-180/.test(html) && /apple-mobile-web-app-capable/.test(html) && /name="theme-color"/.test(html) && /lang="ar" dir="rtl"/.test(html), 'head tags for iPhone and Android');

  const b = await chromium.launch();
  for (const base of [ROOT, SUB]) {
    const tag = base === ROOT ? 'root' : 'sub-folder';
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    const p = await ctx.newPage(); const errs = []; const bad = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', x => { if (x.type() === 'error') errs.push(x.text()); });
    p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    await p.goto(base); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.reload(); await p.waitForSelector('#app:not([hidden])');
    ok(bad.length === 0, tag + ': every request succeeds ' + bad.join(','));
    const links = await p.evaluate(async () => {
      const mf = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
      const urls = [...mf.icons, ...mf.shortcuts.flatMap(s => s.icons || [])].map(i => new URL(i.src, document.querySelector('link[rel=manifest]').href).href);
      const res = await Promise.all(urls.map(u => fetch(u).then(r => r.ok)));
      const sc = new URL(mf.scope, document.querySelector('link[rel=manifest]').href).href;
      return { allIcons: res.every(Boolean), startIn: new URL(mf.start_url, document.querySelector('link[rel=manifest]').href).href.startsWith(sc) };
    });
    ok(links.allIcons && links.startIn, tag + ': manifest icons load and start_url is inside scope');
    await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 15000 });
    const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { scope: r.scope, url: r.active.scriptURL }; });
    ok(sw.scope === base && sw.url.endsWith('sw.js'), tag + ': service worker scope ' + sw.scope);
    await p.reload(); await p.waitForTimeout(800);
    await ctx.setOffline(true);
    await p.reload(); await p.waitForSelector('#app:not([hidden])', { timeout: 8000 });
    ok(await p.isVisible('#offline'), tag + ': opens offline');
    await p.goto(base + '#/craving'); await p.reload(); await p.waitForSelector('#cvGo', { timeout: 8000 });
    ok(true, tag + ': craving tool opens offline');
    await ctx.setOffline(false);
    ok(errs.length === 0, tag + ': no errors ' + errs.join('|'));
    await ctx.close();
  }
  // install flow with a simulated browser prompt
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    const p = await ctx.newPage();
    await p.goto(ROOT); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(ROOT + '#/settings'); await p.reload(); await p.waitForSelector('#installCard');
    ok(await p.isVisible('#installCard') && !(await p.isVisible('#installBtn')), 'install card shows manual steps, no button without a prompt');
    ok(/Safari/.test(await p.textContent('#installCard')) && /Chrome/.test(await p.textContent('#installCard')), 'steps for iPhone and Android');
    await p.evaluate(() => {
      window.__asked = 0;
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { window.__asked++; }; e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    await p.waitForSelector('#installBtn:not([hidden])');
    await p.click('#installBtn');
    await p.waitForFunction(() => window.__asked === 1);
    ok(true, 'install button triggers the browser prompt');
    ok(!(await p.isVisible('#installBtn')), 'button hides after use');
    ok(/الإصدار 1\.\d+\.\d+/.test(await p.textContent('main')), 'version shown');
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
