/* Craving tool: a calm 3-minute wait with gentle breathing and things to do instead.
   Works offline. No breath-holding, and breathing can be skipped. Everything the person
   enters (intensity, trigger) is optional and stays on the device. */
(function (NB) {
  "use strict";
  var esc = NB.ui.esc;

  var api = { duration: 180 };

  function mmss(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function scale(name, label) {
    var h = '<fieldset class="scale"><legend>' + label + "</legend><div class=\"chips\">";
    for (var i = 1; i <= 5; i++) {
      h += '<label class="chip"><input type="radio" name="' + name + '" value="' + i + '"><span>' + i + "</span></label>";
    }
    return h + '</div><p class="hint">١ خفيفة جداً · ٥ قوية جداً</p></fieldset>';
  }

  function craving() {
    return {
      title: "الرغبة بالتدخين",
      html:
        '<div class="craving">' +
        '<section id="cvStart">' +
          '<h1 class="page-title">جاءتك رغبة؟ لا بأس</h1>' +
          '<p class="lead">هذا الشعور موجة: تعلو ثم تهدأ، وغالباً خلال دقائق قليلة. سننتظرها معاً ٣ دقائق.</p>' +
          '<div class="card">' + scale("before", "كم قوتها الآن؟ (اختياري)") +
            '<button type="button" class="btn btn-primary" id="cvGo">' + NB.icon("clock", 20) + "<span>ابدأ ٣ دقائق</span></button>" +
            '<a class="btn btn-text" href="#/home">رجوع</a></div>' +
        "</section>" +

        '<section id="cvRun" hidden>' +
          '<p class="cv-time" id="cvTime" aria-hidden="true">3:00</p>' +
          '<p class="sr-only" id="cvStatus" role="status"></p>' +
          '<div class="breath-wrap" id="cvBreathWrap"><div class="breath" aria-hidden="true"></div><p class="breath-text" id="cvPhase">شهيق ببطء</p></div>' +
          '<p class="note center" id="cvBreathNote">شهيق من الأنف ٤ ثوانٍ، ثم زفير بطيء ٦ ثوانٍ. لا تحبس نفسك. إن شعرت بدوار تنفّس بشكل عادي.</p>' +
          '<div class="card card-idea"><h2 class="card-title">جرّب هذا الآن</h2><p class="msg" id="cvIdea"></p>' +
            '<button type="button" class="btn btn-text" id="cvNextIdea">فكرة أخرى</button></div>' +
          '<button type="button" class="btn btn-secondary" id="cvSkipBreath">تخطَّ التنفس</button>' +
          '<button type="button" class="btn btn-text" id="cvStop">أنهِ الآن</button>' +
        "</section>" +

        '<section id="cvDone" hidden>' +
          '<h1 class="page-title" id="cvDoneTitle">مرّت الدقائق</h1>' +
          '<p class="lead" id="cvDoneLead"></p>' +
          '<div class="card">' + scale("after", "كم قوتها الآن؟ (اختياري)") +
            '<fieldset class="scale"><legend>ما الذي أثارها؟ (اختياري)</legend><div class="chips" id="cvTriggers"></div></fieldset>' +
            '<button type="button" class="btn btn-primary" id="cvSave">حفظ وإنهاء</button>' +
            '<button type="button" class="btn btn-secondary" id="cvMore">٣ دقائق إضافية</button>' +
            '<a class="btn btn-text" href="#/home">إنهاء بدون حفظ</a>' +
            '<p class="note">إذا دخّنت فلا بأس. سجّلها في الرئيسية وابدأ من جديد، فما حققته يبقى.</p>' +
          "</div>" +
        "</section>" +
        "</div>",

      mount: function (el) {
        var alive = NB.ui.alive(el);
        var $ = function (s) { return el.querySelector(s); };
        var ideas = NB.alternatives, ideaIndex = Math.floor(Math.random() * ideas.length);
        var startedAt = 0, endAt = 0, seconds = 0, timer = null, lastMin = -1, breathHidden = false, triggers = [];

        function show(id) {
          ["#cvStart", "#cvRun", "#cvDone"].forEach(function (s) { $(s).hidden = s !== id; });
          window.scrollTo(0, 0);
        }
        function radio(name) { var c = el.querySelector('input[name="' + name + '"]:checked'); return c ? Number(c.value) : null; }
        function showIdea() { $("#cvIdea").textContent = ideas[ideaIndex % ideas.length]; }

        function stop() { if (timer) { clearInterval(timer); timer = null; } }

        function finish(early) {
          stop();
          $("#cvDoneLead").textContent = early
            ? "شكراً أنك أعطيت نفسك هذا الوقت. كل دقيقة انتظار تساعدك."
            : "أحسنت، انتظرت حتى هدأت الموجة أو خفّت. هذا بحد ذاته إنجاز.";
          show("#cvDone");
          $("#cvDone h1").setAttribute("tabindex", "-1");
          $("#cvDone h1").focus();
        }

        function tick() {
          if (!alive()) { stop(); return; }
          var now = Date.now(), left = (endAt - now) / 1000;
          if (left <= 0) { seconds += Math.round((now - startedAt) / 1000); finish(false); return; }
          $("#cvTime").textContent = mmss(left);
          var elapsed = (api.duration - left);
          $("#cvPhase").textContent = (elapsed % 10) < 4 ? "شهيق ببطء" : "زفير ببطء";
          var min = Math.ceil(left / 60);
          if (min !== lastMin) {
            lastMin = min;
            $("#cvStatus").textContent = "تبقّى نحو " + min + (min === 1 ? " دقيقة" : " دقائق");
          }
          var idea = Math.floor(elapsed / 30);
          if (idea !== tick.lastIdea) { tick.lastIdea = idea; if (idea > 0) { ideaIndex += 1; showIdea(); } }
        }

        function run() {
          startedAt = Date.now();
          endAt = startedAt + api.duration * 1000;
          lastMin = -1; tick.lastIdea = 0;
          $("#cvTime").textContent = mmss(api.duration);
          showIdea();
          show("#cvRun");
          stop();
          timer = setInterval(tick, 250);
        }

        $("#cvGo").addEventListener("click", run);
        $("#cvMore").addEventListener("click", function () {
          el.querySelectorAll('input[name="after"]').forEach(function (i) { i.checked = false; });
          run();
        });
        $("#cvStop").addEventListener("click", function () {
          seconds += Math.round((Date.now() - startedAt) / 1000);
          finish(true);
        });
        $("#cvNextIdea").addEventListener("click", function () { ideaIndex += 1; showIdea(); });
        $("#cvSkipBreath").addEventListener("click", function () {
          breathHidden = !breathHidden;
          $("#cvBreathWrap").hidden = breathHidden;
          $("#cvBreathNote").hidden = breathHidden;
          $("#cvSkipBreath").textContent = breathHidden ? "أظهر التنفس" : "تخطَّ التنفس";
        });

        $("#cvSave").addEventListener("click", function () {
          var entry = { id: Date.now(), startedAt: startedAt, seconds: seconds, before: radio("before"), after: radio("after"), trigger: null };
          var t = el.querySelector('input[name="trigger"]:checked');
          if (t) entry.trigger = t.getAttribute("data-label");
          NB.store.addCraving(entry).then(function () {
            NB.ui.toast("تم الحفظ. أحسنت.");
            NB.router.go("home");
          });
        });

        NB.store.getProfile().then(function (p) {
          if (!alive()) return;
          var names = (p && p.triggers) ? p.triggers.slice() : [];
          var labels = NB.triggerLabels || {};
          var h = names.map(function (k, i) {
            var l = labels[k] || k;
            return '<label class="chip"><input type="radio" name="trigger" value="t' + i + '" data-label="' + esc(l) + '"><span>' + esc(l) + "</span></label>";
          }).join("");
          h += '<label class="chip"><input type="radio" name="trigger" value="none" data-label="لا أعرف"><span>لا أعرف</span></label>';
          $("#cvTriggers").innerHTML = h;
        });
      }
    };
  }

  NB.craving = api;
  NB.pages.craving = craving;
})((window.NB = window.NB || {}));
