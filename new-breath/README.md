# نفس جديد · NEW BREATH

تطبيق ويب تقدمي (PWA) عربي، يعمل من اليمين لليسار، يساعد على الإقلاع عن السجائر بهدوء ودون لوم.
**الإصدار 1.1.0**

## ما فيه

- **خطتك**: ملف التدخين (العدد، السعر، المحفزات) ثم مسار **تقليل تدريجي** (جدول أسابيع قابل للتعديل) أو **إقلاع مباشر** (قائمة تحضير).
- **الرئيسية**: تسجيل السجائر يومياً، حدّ اليوم من خطتك، تقدّم الأسبوع، وأرقام تقديرية (سجائر لم تدخنها، مال لم تنفقه) مع شرح طريقة الحساب.
- **أداة الرغبة** (تعمل دون إنترنت): مؤقت ٣ دقائق، تنفس هادئ (شهيق ٤ وزفير ٦، بلا حبس نفس، ويمكن تخطيه)، أفكار بديلة، وقوة الرغبة والمحفز اختياريان.
- **مركز المعرفة**: 7 دروس قصيرة بصياغتنا من WHO وCDC وNHS وSmokefree.gov، مع المصدر والرابط وتاريخ المراجعة.
- **الإنجازات**: 18 إنجازاً تكافئ الجهد لا التتابع فقط. الأيام تُجمع ولا تُصفَّر، وما يُكسب لا يُسحب.
- **التقدم واليوميات**: أعمدة آخر 7 أيام، تقويم شهري، تصحيح أي يوم، يومية خاصة، وخطة المحفزات.
- **الخصوصية**: نسخة احتياطية JSON، استعادة بفحص صارم، وحذف كل البيانات بخطوتين.
- **سند** (محادثة ذكاء اصطناعي بالعامية السورية): داخل Claude يستعمل قدرة Claude المجانية، وخارجه يتصل بوسيط صغير (`worker/worker.js` على Cloudflare Workers) يحمل مفتاح OpenRouter، فلا يحتاج المستخدم أي مفتاح. موافقة صريحة قبل أول رسالة. المحادثة لا تُحفظ في التطبيق، وملخص الخطة لا يُرسل إلا إذا فعّلته، ورسائل الخطر تُعالَج محلياً ولا تُرسل أبداً.
- وضع فاتح وداكن وتلقائي، وتثبيت على الهاتف.

## الخصوصية

لا حساب، لا إعلانات، لا أدوات تتبع، لا خطوط خارجية. كل البيانات في IndexedDB على الجهاز، ولا يرسل التطبيق شيئاً إلى أي جهة.
الروابط الخارجية الوحيدة هي مصادر الدروس، وتُفتح فقط عند الضغط عليها.

## حدود مقصودة

- لا تشخيص ولا جرعات ولا وعود بالنتائج. المحتوى تعليمي عام.
- الأرقام «التقديرية» مقارنة بعادتك قبل البدء، وليست دليلاً على الامتناع الكامل.
- سند خارج Claude يحتاج إنترنت، وله حدّ يومي مشترك بين كل المستخدمين لأنه يعتمد على موديلات OpenRouter المجانية (قد يحتفظ بها مزوّدها). نشر الوسيط: أنشئ Worker في Cloudflare والصق `worker/worker.js`، وأضف السر `OPENROUTER_KEY`، أو (الأسهل) يُنشر مع التطبيق نفسه عبر `wrangler.jsonc` فيتوفر المسار `/api/chat`؛ أضف السر `OPENROUTER_KEY` في إعدادات الـ Worker.

## التشغيل محلياً

لا يلزم بناء ولا تثبيت حزم:

```bash
cd new-breath
python3 -m http.server 8765
# افتح http://localhost:8765
```

## النشر على GitHub Pages

الملف `.github/workflows/pages.yml` ينشر الموقع عند كل دفع إلى `main`. مرة واحدة فقط:

1. افتح المستودع على GitHub ثم **Settings → Pages**.
2. في **Build and deployment → Source** اختر **GitHub Actions**.
3. ادفع أي تعديل (أو شغّل Workflow يدوياً من تبويب Actions).

الرابط يكون `https://<المستخدم>.github.io/<المستودع>/` وتطبيق «نَفَس» القديم على `/nafas/`.

## التثبيت على الهاتف

افتح الرابط المستضاف (https) ثم:
- **أندرويد (Chrome)**: القائمة ⋮ ثم «تثبيت التطبيق».
- **آيفون (Safari)**: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».

للحصول على ملف APK من الرابط المستضاف يمكن استخدام موقع PWABuilder.

## البنية

```
index.html, manifest.webmanifest, sw.js
styles/        tokens.css (ألوان وأحجام)، global.css
src/lib/       db, theme, install, icons, dates, validate, calc, achievements, backup, chatprompt, store, ui
src/data/      messages, alternatives, articles
src/features/  onboarding, smoking-profile, quit-plan, dashboard, craving, learn,
               achievements, progress, journal, privacy, chat, pages
src/app/       router, main
tests/         unit.js، و tests/e2e/ (Playwright)
tools/         bundle_preview.py
```

JavaScript عادي بلا وحدات ولا بناء، فيعمل حتى من `file://`. عند إضافة ملف: أضفه إلى `index.html` وإلى `ASSETS` في `sw.js`، ثم ارفع رقم `CACHE`.

## الاختبارات

```bash
bash tests/e2e/run-all.sh
```

تحتاج Node وPlaywright وChromium. تشمل اختبارات وحدات، واختبار كل مرحلة، وفحصاً شاملاً: لا تمرير أفقي، عنوان واحد لكل شاشة، أسماء وصول، أهداف لمس 44px، تباين 4.5:1، حلقة تركيز، لوحة المفاتيح، العمل دون إنترنت، بيانات ناقصة، مناطق زمنية بعيدة، وتقليل الحركة.

## المصادر الصحية

- [CDC: Benefits of quitting](https://www.cdc.gov/tobacco/about/benefits-of-quitting.html)
- [NHS: Managing nicotine withdrawal](https://www.nhs.uk/better-health/quit-smoking/staying-smoke-free/managing-nicotine-withdrawal-symptoms/)
- [Smokefree.gov](https://smokefree.gov)
- [WHO EMRO: Tobacco is addictive](https://www.emro.who.int/tfi/quit-now/tobacco-is-addictive.html)
- [WHO: Health benefits of smoking cessation](https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation)
