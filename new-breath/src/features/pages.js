/* Page content for the five main tabs. Phase 1 only builds the shell:
   features that are not built yet are shown as clearly marked "coming" cards, never as dead buttons. */
(function (NB) {
  "use strict";

  function soon(phase) {
    return '<span class="badge">' + NB.icon("clock", 16) + "<span>قريباً · المرحلة " + phase + "</span></span>";
  }

  function greeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 12) return "صباح الخير";
    if (h >= 12 && h < 18) return "نهارك سعيد";
    if (h >= 18) return "مساء الخير";
    return "طاب مساؤك";
  }

  function comingPage(opts) {
    return {
      title: opts.title,
      html:
        '<h1 class="page-title">' + opts.title + "</h1>" +
        '<p class="lead">' + opts.lead + "</p>" +
        '<section class="card coming">' + soon(opts.phase) +
          '<h2 class="card-title">' + opts.cardTitle + "</h2>" +
          '<p class="note">' + opts.note + "</p>" +
        "</section>"
    };
  }

  var pages = {
    home: function () {
      return {
        title: "الرئيسية",
        html:
          '<header class="home-head"><p class="eyebrow">' + greeting() + "</p>" +
          '<h1 class="page-title">أهلاً بك في نفس جديد</h1></header>' +
          '<section class="hero" aria-labelledby="cravingTitle">' +
            '<span class="hero-icon" aria-hidden="true">' + NB.icon("wind", 28) + "</span>" +
            '<h2 class="hero-title" id="cravingTitle">جاءتك رغبة بالتدخين؟</h2>' +
            '<p class="hero-note" id="cravingNote">٣ دقائق من التنفس الهادئ وأفكار بديلة، حتى تمرّ الموجة. تعمل دون إنترنت.</p>' +
            '<a class="btn hero-btn" href="#/craving" aria-describedby="cravingNote">' + NB.icon("wind", 22) + "<span>ابدأ الآن</span></a>" +
          "</section>" +
          NB.dashboard.html() +
          '<section class="card card-plan" id="planCard" aria-live="polite"><p class="note">جارٍ التحميل…</p></section>',
        mount: function (el) {
          NB.dashboard.mount(el);
          var alive = NB.ui.alive(el);
          Promise.all([NB.store.getProfile(), NB.store.getPlan()]).then(function (v) {
            if (!alive()) return;
            NB.planUI.homeCard(el.querySelector("#planCard"), v[0], v[1]);
            if (v[0] && v[0].nickname) el.querySelector(".eyebrow").textContent = greeting() + "، " + v[0].nickname;
          });
        }
      };
    },

    progress: function () {
      var page = comingPage({
        title: "التقدم", phase: 7,
        lead: "تقدّمك يستحق أن تراه.",
        cardTitle: "التقويم وسجل التقدم",
        note: "ستجد هنا عرضاً يومياً وأسبوعياً وشهرياً، وملاحظات عن المزاج والمحفزات. ولن تُمسح الأيام السابقة إذا تعثرت."
      });
      page.html += '<a class="btn btn-secondary" href="#/achievements">' + NB.icon("award", 20) + "<span>إنجازاتي</span></a>";
      return page;
    },

    learn: function () {
      return comingPage({
        title: "التعلم", phase: 5,
        lead: "دروس قصيرة تساعدك على فهم عادتك.",
        cardTitle: "مركز المعرفة",
        note: "مقالات مبسطة عن النيكوتين والرغبة والمحفزات، ملخّصة من مصادر موثوقة مثل منظمة الصحة العالمية وCDC وNHS، مع اسم المصدر وتاريخ المراجعة."
      });
    },

    journal: function () {
      return comingPage({
        title: "اليوميات", phase: 7,
        lead: "مساحة خاصة بك وحدك.",
        cardTitle: "دفتر اليوميات",
        note: "أسئلة قصيرة مثل «ما أصعب موقف اليوم؟» و«ما الذي ساعدني؟». ما تكتبه يبقى على جهازك."
      });
    },

    settings: function () {
      var pref = NB.theme.pref;
      function choice(value, icon, label) {
        return '<label class="choice"><input type="radio" name="theme" value="' + value + '"' + (pref === value ? " checked" : "") + ">" +
          '<span class="choice-box">' + NB.icon(icon, 24) + "<span>" + label + "</span></span></label>";
      }
      return {
        title: "الإعدادات",
        html:
          '<h1 class="page-title">الإعدادات</h1>' +
          '<fieldset class="card"><legend>المظهر</legend><div class="choices">' +
            choice("auto", "monitor", "تلقائي") + choice("light", "sun", "فاتح") + choice("dark", "moon", "داكن") +
          "</div></fieldset>" +
          '<section class="card" aria-labelledby="mineTitle">' +
            '<h2 class="card-title" id="mineTitle">ملفي وخطتي</h2>' +
            '<a class="btn btn-secondary" href="#/profile">ملف التدخين</a>' +
            '<a class="btn btn-secondary" href="#/plan">خطة الإقلاع</a>' +
            '<a class="btn btn-secondary" href="#/triggers">خطة المحفزات</a>' +
          "</section>" +
          '<section class="card" id="installCard" aria-labelledby="instTitle" hidden>' +
            '<h2 class="card-title" id="instTitle">' + NB.icon("home", 22) + " ثبّت التطبيق على هاتفك</h2>" +
            '<p class="note">يفتح مثل أي تطبيق، ويعمل دون إنترنت.</p>' +
            '<button type="button" class="btn btn-primary" id="installBtn" hidden>تثبيت الآن</button>' +
            '<details class="card-details"><summary>كيف أثبّته يدوياً؟</summary>' +
              '<p class="note"><strong>أندرويد (Chrome):</strong> افتح قائمة المتصفح (⋮) ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>' +
              '<p class="note"><strong>آيفون (Safari):</strong> اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</p>' +
              '<p class="note">يلزم فتح رابط التطبيق المستضاف (https) وليس ملفاً محفوظاً على الجهاز.</p></details>' +
          "</section>" +
          '<section class="card" aria-labelledby="introTitle">' +
            '<h2 class="card-title" id="introTitle">التعريف بالتطبيق</h2>' +
            '<button type="button" class="btn btn-secondary" id="replayIntro">' + NB.icon("rotate-ccw", 20) + "<span>إعادة عرض التعريف</span></button>" +
          "</section>" +
          '<section class="card" aria-labelledby="privacyTitle">' +
            '<h2 class="card-title" id="privacyTitle">' + NB.icon("shield-check", 22) + " الخصوصية</h2>" +
            '<p class="note">لا حساب ولا إعلانات ولا أدوات تتبع. ما تدخله يُحفظ على هذا الجهاز فقط، داخل متصفحك.</p>' +
            '<a class="btn btn-secondary" href="#/privacy">خصوصيتي وبياناتي</a>' +
          "</section>" +
          '<p class="note">نفس جديد · الإصدار 1.0.0</p>',
        mount: function (el) {
          Array.prototype.forEach.call(el.querySelectorAll('input[name="theme"]'), function (input) {
            input.addEventListener("change", function () { NB.theme.set(input.value); });
          });
          var card = el.querySelector("#installCard"), btn = el.querySelector("#installBtn");
          function showInstall() {
            card.hidden = NB.install.standalone() || !/^https?:$/.test(window.location.protocol);
            btn.hidden = !NB.install.canPrompt();
          }
          showInstall();
          var onReady = function () { if (document.body.contains(card)) showInstall(); else window.removeEventListener("nb-install-ready", onReady); };
          window.addEventListener("nb-install-ready", onReady);
          btn.addEventListener("click", function () { NB.install.prompt().then(function (done) { if (done) NB.ui.toast("تم التثبيت."); showInstall(); }); });
          el.querySelector("#replayIntro").addEventListener("click", function () {
            NB.onboarding.start({ onDone: function () { NB.router.go("settings"); } });
          });
        }
      };
    }
  };

  NB.pages = pages;
})((window.NB = window.NB || {}));
