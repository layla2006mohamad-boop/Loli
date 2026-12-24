/* Sanad chat. Claude's `sample` capability is simulated, so no network is used. */
const { chromium } = require('playwright');
const SHOT = (process.env.SHOT || require('os').tmpdir()) + '/';
const URL = 'http://localhost:8765/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const MOCK = `
  window.__calls = []; window.__mode = 'ok';
  window.claude = { use: async (name) => {
    if (name !== 'sample') return null;
    const s = async (input, opts) => {
      window.__calls.push({ input, opts: { cache: opts.cache, modelTier: opts.modelTier, hasSignal: !!opts.signal } });
      if (window.__mode === 'rate') throw { code: 'rate_limited', message: 'x' };
      if (window.__mode === 'denied') throw { code: 'not_granted', message: 'x' };
      if (window.__mode === 'hang') return new Promise((res, rej) => { opts.signal.addEventListener('abort', () => rej({ code: 'aborted' })); });
      const text = 'هلق منيح، خد نفس عميق وجرّب كاسة ماء.';
      opts.onText && opts.onText({ text: text.slice(0, 10), delta: text.slice(0, 10) });
      await new Promise(r => setTimeout(r, 60));
      opts.onText && opts.onText({ text, delta: text.slice(10) });
      return { text, truncated: false };
    };
    s.json = async () => ({}); s.limits = async () => ({});
    return s;
  } };
`;

(async () => {
  const b = await chromium.launch();
  // 1. outside Claude: unavailable, nothing to consent to
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    await ctx.addInitScript('window.__NB_NO_REMOTE = true;');
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(URL + '#/chat'); await p.reload(); await p.waitForSelector('#chUnavail:not([hidden])');
    ok(!(await p.isVisible('#chConsent')) && !(await p.isVisible('#chMain')), 'outside Claude: unavailable screen only');
    ok((await p.textContent('#chUnavail')).includes('غير متاحة'), 'outside Claude: clear message');
    ok(await p.isVisible('#chUnavail a[href="#/craving"]'), 'outside Claude: points to the craving tool');
    ok(errs.length === 0, 'outside Claude: no errors');
    await ctx.close();
  }
  // 1b. outside Claude with the proxy: consent first, then chat through the proxy (mocked, no real network)
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, locale: 'ar' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const posts = [];
    await p.route('https://nafas-jadid.layla2006mohamad.workers.dev/api/chat', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Content-Type' } });
      posts.push(JSON.parse(req.postData()));
      const n = posts.length;
      if (n === 2) return route.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*' }, body: '{"error":"rate_limited"}' });
      return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ text: 'أهلين، أنا معك. خد نفس عميق.' }) });
    });
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => { await NB.db.set('onboardingDone', true); });
    await p.goto(URL + '#/chat'); await p.reload(); await p.waitForSelector('#chConsent:not([hidden])');
    ok((await p.textContent('#chConsent')).includes('OpenRouter'), 'proxy: consent names the external service');
    ok(posts.length === 0, 'proxy: nothing sent before consent');
    await p.check('#chAgree'); await p.click('#chStart'); await p.waitForSelector('#chMain:not([hidden])');
    ok((await p.evaluate(() => NB.db.get('chatConsent', null))).b === 'remote', 'proxy: consent is saved for the proxy');
    await p.fill('#chInput', 'كيفك يا سند'); await p.click('#chSend');
    await p.waitForFunction(() => document.querySelectorAll('#chLog li').length === 3);
    ok(posts.length === 1 && posts[0].messages.slice(-1)[0].content === 'كيفك يا سند' && !('prompt' in posts[0]), 'proxy: sends only the messages');
    ok(!JSON.stringify(posts[0]).includes('"context":"') || posts[0].context === '', 'proxy: no plan summary unless opted in');
    await p.fill('#chInput', 'تاني'); await p.click('#chSend');
    await p.waitForSelector('#chErr:not([hidden])');
    ok((await p.textContent('#chErr')).includes('استنى'), 'proxy: rate limit message');
    ok((await p.inputValue('#chInput')) === 'تاني', 'proxy: text restored after an error');
    await p.fill('#chInput', 'بدي موت'); await p.click('#chSend');
    await p.waitForTimeout(300);
    ok(posts.length === 2, 'proxy: crisis message is NOT sent');
    ok(errs.length === 0, 'proxy: no errors ' + errs.join('|'));
    await ctx.close();
  }
  for (const [w, h, scheme] of [[360, 640, 'light'], [320, 568, 'dark']]) {
    const tag = w + '/' + scheme;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'ar', colorScheme: scheme });
    await ctx.addInitScript(MOCK);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const ext = []; p.on('request', r => { if (!r.url().startsWith(URL) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) ext.push(r.url()); });
    await p.goto(URL); await p.waitForSelector('#onboarding:not([hidden])');
    await p.evaluate(async () => {
      const t = NB.dates.today();
      await NB.db.set('onboardingDone', true);
      await NB.db.set('profile', { perDay: 15, priceMode: 'pack', packPrice: 30, packSize: 20, currency: '$', nickname: 'عادل', triggers: ['stress'] });
      await NB.db.set('baseline', { perDay: 15 });
      await NB.db.set('plan', { type: 'gradual', gradual: { startDate: NB.dates.add(t, -2), goalDate: NB.dates.add(t, 20), startPerDay: 15, goalPerDay: 0, steps: [{ startDate: NB.dates.add(t, -2), perDay: 8 }] } });
      await NB.db.set('journal', { [t]: { mood: 2, note: 'سر خاص جداً' } });
    });
    await p.goto(URL + '#/home'); await p.reload(); await p.waitForSelector('a.chat-card');
    ok((await p.textContent('a.chat-card')).includes('سند'), tag + ' home has a card for Sanad');
    await p.click('a.chat-card'); await p.waitForSelector('#chConsent:not([hidden])');
    ok((await p.textContent('#chConsent')).includes('ذكاء اصطناعي') && (await p.textContent('#chConsent')).includes('تُرسل إلى Claude'), tag + ' consent explains AI and where messages go');
    ok((await p.evaluate(() => window.__calls.length)) === 0, tag + ' nothing sent before consent');
    await p.click('#chStart');
    ok(await p.isVisible('#chAgreeErr') && !(await p.isVisible('#chMain')), tag + ' consent box is required');
    await p.screenshot({ path: SHOT + 'p11-consent-' + w + '.png', fullPage: true });
    await p.check('#chAgree'); await p.click('#chStart'); await p.waitForSelector('#chMain:not([hidden])');
    ok((await p.evaluate(() => NB.db.get('chatConsent', null))).v === 1, tag + ' consent stored on the device');
    ok((await p.locator('#chLog li').count()) === 1 && (await p.textContent('#chLog')).includes('ذكاء اصطناعي'), tag + ' welcome says it is an AI');
    // send, streaming, no context
    await p.fill('#chInput', 'عندي رغبة هلق'); await p.click('#chSend');
    await p.waitForFunction(() => document.querySelectorAll('#chLog li').length === 3 && document.querySelector('#chLog li:last-child .bubble-text').textContent.includes('كاسة ماء'));
    ok(true, tag + ' reply shown');
    let call = await p.evaluate(() => window.__calls[0]);
    ok(call.input.includes('<<<\nعندي رغبة هلق\n>>>') && call.opts.cache === false && call.opts.hasSignal && call.opts.modelTier === 'default', tag + ' prompt is delimited, uncached, abortable, default model');
    ok(!call.input.includes('عادل') && !call.input.includes('سر خاص') && !call.input.includes('سياق اختياري'), tag + ' no name, journal or plan sent by default');
    ok(!(await p.isDisabled('#chSend')) && !(await p.isVisible('#chSuggest')), tag + ' ready again, suggestions hidden after first message');
    // context opt-in
    await p.check('#chCtx'); await p.fill('#chInput', 'كيف وضعي؟'); await p.click('#chSend');
    await p.waitForFunction(() => window.__calls.length === 2 && document.querySelectorAll('#chLog li').length === 5);
    call = await p.evaluate(() => window.__calls[1]);
    ok(call.input.includes('سياق اختياري') && call.input.includes('تقليل تدريجي') && call.input.includes('المستخدم: عندي رغبة هلق'), tag + ' with opt-in: plan summary and history are sent');
    ok(!call.input.includes('عادل') && !call.input.includes('سر خاص') && !call.input.includes('$'), tag + ' even with opt-in: no name, journal or money');
    // errors keep the text and show friendly messages
    await p.evaluate(() => { window.__mode = 'rate'; });
    await p.fill('#chInput', 'مرحبا'); await p.click('#chSend');
    await p.waitForSelector('#chErr:not([hidden])');
    ok((await p.textContent('#chErr')).includes('استنى') && (await p.inputValue('#chInput')) === 'مرحبا' && (await p.locator('#chLog li').count()) === 5, tag + ' rate limit: friendly message, text kept, no half bubble');
    await p.evaluate(() => { window.__mode = 'denied'; }); await p.click('#chSend');
    await p.waitForFunction(() => document.getElementById('chErr').textContent.includes('ما انسمح'));
    ok(true, tag + ' not granted: explained');
    // crisis handled locally
    const before = await p.evaluate(() => window.__calls.length);
    await p.evaluate(() => { window.__mode = 'ok'; });
    await p.fill('#chInput', 'بدي انتحر'); await p.click('#chSend');
    await p.waitForFunction(() => document.getElementById('chLog').textContent.includes('رقم الطوارئ'));
    ok((await p.evaluate(() => window.__calls.length)) === before, tag + ' crisis message is answered locally and NOT sent');
    // abort when leaving
    await p.evaluate(() => { window.__mode = 'hang'; });
    await p.fill('#chInput', 'هل أنت هنا؟'); await p.click('#chSend');
    await p.waitForFunction(n => window.__calls.length === n, before + 1);
    await p.evaluate(() => { location.hash = '#/home'; }); await p.waitForSelector('#todayCard, a.chat-card'); await p.waitForTimeout(300);
    ok(errs.length === 0, tag + ' leaving mid-reply raises no errors ' + errs.join('|'));
    // history survives navigation; clear and revoke
    await p.evaluate(() => { window.__mode = 'ok'; });
    await p.goto(URL + '#/chat'); await p.waitForSelector('#chMain:not([hidden])');
    const n1 = await p.locator('#chLog li').count();
    ok(n1 >= 5, tag + ' conversation is still on screen after coming back');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(ov <= 0, tag + ' no overflow (' + ov + ')');
    await p.screenshot({ path: SHOT + 'p11-chat-' + w + '.png', fullPage: true });
    await p.click('#chClear'); await p.waitForFunction(() => document.querySelectorAll('#chLog li').length === 1);
    ok(true, tag + ' clear leaves only the welcome');
    await p.reload(); await p.waitForSelector('#chMain:not([hidden])');
    ok((await p.locator('#chLog li').count()) === 1, tag + ' nothing of the conversation is kept after reload');
    await p.click('#chRevoke'); await p.waitForSelector('#chConsent:not([hidden])');
    ok((await p.evaluate(() => NB.db.get('chatConsent', null))) === null, tag + ' revoking removes consent');
    await p.check('#chAgree'); await p.click('#chStart'); await p.waitForSelector('#chMain:not([hidden])');
    // suggestion chip sends
    await p.click('#chSuggest .chip-btn');
    await p.waitForFunction(() => document.querySelectorAll('#chLog li').length === 3);
    ok(true, tag + ' suggestion chip sends a message');
    // consent is not part of backups
    const exp = await p.evaluate(async () => JSON.stringify(await NB.store.exportAll()));
    ok(!exp.includes('chatConsent') && !exp.includes('كاسة ماء'), tag + ' backup holds neither consent nor chat');
    ok(ext.length === 0, tag + ' the app itself makes no external requests ' + ext.join(','));
    ok(errs.length === 0, tag + ' no errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
