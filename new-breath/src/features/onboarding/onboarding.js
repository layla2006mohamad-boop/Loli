/* Three short intro slides. Works the same for first run and for "replay" from settings. */
(function (NB) {
  "use strict";

  var SLIDES = [
    { icon: "heart", title: "ابدأ من المكان الذي أنت فيه", text: "لا حكم ولا لوم هنا. نمشي معك خطوة بخطوة، من أي نقطة تبدأ منها." },
    { icon: "target", title: "اختر خطتك", text: "تقليل تدريجي بوتيرتك، أو يوم إقلاع مباشر. الطريقان محترمان، وتستطيع تغيير خطتك في أي وقت." },
    { icon: "trending-up", title: "تقدّمك يستحق أن تراه", text: "متابعة ومعرفة ومساندة يومية. وتعثّر يوم واحد لا يمحو ما أنجزته." }
  ];

  var root = null, appEl = null, opts = {}, index = 0, els = {};

  function update() {
    var s = SLIDES[index], last = index === SLIDES.length - 1;
    els.icon.innerHTML = NB.icon(s.icon, 52);
    els.title.textContent = s.title;
    els.text.textContent = s.text;
    els.nextLabel.textContent = last ? "لنبدأ" : "التالي";
    els.nextIcon.innerHTML = NB.icon(last ? "check" : "chevron-left", 22);
    els.prev.hidden = index === 0;
    els.count.textContent = "الشريحة " + (index + 1) + " من " + SLIDES.length;
    Array.prototype.forEach.call(els.dots.children, function (d, i) {
      d.classList.toggle("is-on", i === index);
    });
  }

  function next() {
    if (index < SLIDES.length - 1) { index += 1; update(); } else { finish(); }
  }
  function prev() { if (index > 0) { index -= 1; update(); } }

  function onKey(e) {
    // In a right-to-left layout "forward" is the left arrow.
    if (e.key === "ArrowLeft") { e.preventDefault(); next(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); prev(); }
  }

  function finish() {
    document.removeEventListener("keydown", onKey);
    root.hidden = true;
    root.innerHTML = "";
    appEl.hidden = false;
    if (opts.onDone) opts.onDone();
  }

  NB.onboarding = {
    start: function (options) {
      opts = options || {};
      index = 0;
      root = document.getElementById("onboarding");
      appEl = document.getElementById("app");

      var dots = SLIDES.map(function () { return '<span class="dot"></span>'; }).join("");
      root.innerHTML =
        '<div class="ob-top">' +
          '<span class="brand"><span class="brand-mark">' + NB.logo(28) + '</span><span class="brand-name">نفس جديد</span></span>' +
          '<button type="button" class="btn btn-text" id="obSkip">تخطي</button>' +
        "</div>" +
        '<section class="ob-slide" aria-live="polite">' +
          '<div class="ob-icon" id="obIcon"></div>' +
          '<h1 class="ob-title" id="obTitle"></h1>' +
          '<p class="ob-text" id="obText"></p>' +
        "</section>" +
        '<div class="ob-bottom">' +
          '<p class="sr-only" id="obCount"></p>' +
          '<div class="dots" id="obDots" aria-hidden="true">' + dots + "</div>" +
          '<button type="button" class="btn btn-primary" id="obNext"><span id="obNextLabel"></span><span id="obNextIcon"></span></button>' +
          '<button type="button" class="btn btn-text" id="obPrev"><span>' + NB.icon("chevron-right", 20) + "</span><span>السابق</span></button>" +
        "</div>";

      els = {
        icon: root.querySelector("#obIcon"), title: root.querySelector("#obTitle"), text: root.querySelector("#obText"),
        count: root.querySelector("#obCount"), dots: root.querySelector("#obDots"),
        next: root.querySelector("#obNext"), nextLabel: root.querySelector("#obNextLabel"),
        nextIcon: root.querySelector("#obNextIcon"), prev: root.querySelector("#obPrev")
      };
      root.querySelector("#obSkip").addEventListener("click", finish);
      els.next.addEventListener("click", next);
      els.prev.addEventListener("click", prev);
      document.addEventListener("keydown", onKey);

      appEl.hidden = true;
      root.hidden = false;
      update();
      els.next.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  };
})((window.NB = window.NB || {}));
