const { chromium } = require('playwright');
const URL = 'http://localhost:8765/';
const ROUTES = ['home', 'progress', 'learn', 'learn/cravings', 'learn/withdrawal', 'learn/triggers', 'learn/addiction', 'learn/timeline', 'learn/slips', 'learn/support',
  'journal', 'settings', 'profile', 'plan', 'plan/choose', 'plan/gradual', 'plan/direct', 'craving', 'achievements', 'triggers', 'privacy', 'chat'];
const issues = new Map(); let checks = 0;
const flag = (k, msg) => { if (!issues.has(k)) issues.set(k, new Set()); issues.get(k).add(msg); };

const seedFull = async p => p.evaluate(async () => {
  const D = NB.dates, t = D.today();
  await NB.db.set('onboardingDone', true);
  await NB.db.set('profile', { perDay: 15, priceMode: 'pack', packPrice: 30000, packSize: 20, currency: 'ل.س', firstCig: '30', triggers: ['stress', 'coffee', 'boredom'], otherTrigger: 'السهر', tried: 'yes', helped: 'المشي', harder: 'القهوة', nickname: 'عادل' });
  await NB.db.set('baseline', { perDay: 15 });
  await NB.db.set('plan', { type: 'gradual', gradual: { startDate: D.add(t, -10), goalDate: D.add(t, 30), startPerDay: 15, goalPerDay: 0, steps: [{ startDate: D.add(t, -10), perDay: 10 }, { startDate: D.add(t, -3), perDay: 7 }, { startDate: D.add(t, 4), perDay: 4 }] } });
  const log = {}; for (let i = 1; i <= 9; i++) log[D.add(t, -i)] = { count: [0, 3, 9, 12, 5, 0, 8, 2, 6][i - 1], times: [Date.now() - i * 86400000] };
  log[t] = { count: 4, times: [Date.now() - 3600e3] };
  await NB.db.set('log', log);
  await NB.db.set('cravings', [{ id: 1, startedAt: Date.now() - 5e6, seconds: 180, before: 4, after: 2, trigger: 'التوتر' }]);
  await NB.db.set('journal', { [D.add(t, -1)]: { mood: 4, hard: 'بعد الغداء', helped: 'مشي', note: 'يوم جيد' } });
  await NB.db.set('triggerPlan', { stress: 'أمشي' });
  await NB.db.set('readLessons', ['cravings']);
});

function lum(c) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[320, 568], [360, 640], [412, 915]]) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'ar', colorScheme: scheme });
      const p = await ctx.newPage(); const tag = `${w}/${scheme}`;
      const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
      await seedFull(p);
      for (const r of ROUTES) {
        const key = r; checks++;
        await p.goto(URL + '#/' + r); await p.reload(); await p.waitForSelector('main > *', { timeout: 8000 });
        await p.waitForTimeout(350);
        const res = await p.evaluate(() => {
          const out = { h1: Array.from(document.querySelectorAll('main h1')).filter(e => e.getBoundingClientRect().height > 0).length, over: document.documentElement.scrollWidth - window.innerWidth, noName: [], small: [], contrast: [], unlabeled: [] };
          const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
          const nameOf = e => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby').split(' ')[0])?.textContent || e.textContent || e.value || e.getAttribute('title') || '').trim();
          document.querySelectorAll('main a, main button, main summary, #tabs a, .topbar a').forEach(e => {
            if (!vis(e)) return;
            if (!nameOf(e)) out.noName.push(e.outerHTML.slice(0, 80));
            const r = e.getBoundingClientRect(), inline = e.tagName === 'A' && e.closest('p, li > span, .note') && !e.classList.contains('btn') && !e.classList.contains('article-link') && !e.closest('.shortcuts');
            if (!inline && !e.disabled && r.height < 43.5) out.small.push((e.id || e.className || e.tagName) + ' h=' + Math.round(r.height));
          });
          document.querySelectorAll('main input:not([type=radio]):not([type=checkbox]), main select, main textarea').forEach(e => {
            if (!vis(e)) return;
            if (!(e.labels && e.labels.length) && !e.getAttribute('aria-label')) out.unlabeled.push(e.id || e.tagName);
          });
          document.querySelectorAll('main input[type=radio], main input[type=checkbox]').forEach(e => {
            if (!(e.labels && e.labels.length) && !e.getAttribute('aria-label')) out.unlabeled.push('radio/check ' + (e.name || e.id));
          });
          const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
          const bgOf = e => {
            for (let n = e; n; n = n.parentElement) {
              const s = getComputedStyle(n);
              if (s.backgroundImage && s.backgroundImage !== 'none' && s.backgroundImage.includes('gradient')) {
                const cols = s.backgroundImage.match(/rgba?\([^)]+\)/g) || []; return { grad: cols.map(parse) };
              }
              const c = parse(s.backgroundColor); if (c && c[3] > 0.95) return { c };
            }
            return { c: [255, 255, 255, 1] };
          };
          const seen = new Set();
          const walker = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
          let n;
          while ((n = walker.nextNode())) {
            const t = n.textContent.trim(); const e = n.parentElement;
            if (!t || seen.has(e) || !vis(e)) continue; seen.add(e);
            if (e.closest('[disabled]') || e.closest('.sr-only') || e.closest('svg')) continue;
            const s = getComputedStyle(e); const fg = parse(s.color); if (!fg) continue;
            let op = 1; for (let x = e; x; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity);
            if (op < 0.99) continue;
            const bg = bgOf(e); const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700;
            const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
            const bgs = bg.grad ? bg.grad : [bg.c];
            bgs.forEach(bc => {
              const mix = fg[3] < 1 ? [0, 1, 2].map(i => Math.round(fg[i] * fg[3] + bc[i] * (1 - fg[3]))) : fg;
              const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
              const L = c => 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
              const r = (Math.max(L(mix), L(bc)) + 0.05) / (Math.min(L(mix), L(bc)) + 0.05);
              if (r < need) out.contrast.push(t.slice(0, 30) + ' ' + r.toFixed(2) + '<' + need);
            });
          }
          return out;
        });
        if (res.h1 !== 1) flag(key, `${tag} h1 count ${res.h1}`);
        if (res.over > 0) flag(key, `${tag} overflow ${res.over}`);
        res.noName.forEach(x => flag(key, `${tag} no accessible name: ${x}`));
        res.small.forEach(x => flag(key, `${tag} small target: ${x}`));
        res.unlabeled.forEach(x => flag(key, `${tag} unlabeled control: ${x}`));
        [...new Set(res.contrast)].forEach(x => flag(key, `${tag} low contrast: ${x}`));
      }
      if (errs.length) flag('errors', `${tag} ${errs.slice(0, 3).join(' | ')}`);
      await ctx.close();
    }
  }
  await b.close();
  console.log('routes x viewports checked:', checks);
  if (!issues.size) console.log('QA CLEAN');
  for (const [k, v] of issues) { console.log('## ' + k); [...v].slice(0, 12).forEach(x => console.log('  - ' + x)); }
  process.exit(issues.size ? 1 : 0);
})();
