/* Achievements screen, plus a helper that tells the person when a new one is earned. */
(function (NB) {
  "use strict";
  var esc = NB.ui.esc;

  function titleOf(id) {
    var d = NB.achievements.defs.filter(function (x) { return x.id === id; })[0];
    return d ? d.title : "";
  }

  /* Call after anything that could earn something. Shows one short, calm toast. */
  function celebrate(ids) {
    if (!ids || !ids.length) return;
    var names = ids.map(titleOf).filter(Boolean);
    NB.ui.toast((names.length > 1 ? "إنجازات جديدة: " : "إنجاز جديد: ") + names.join(" و"));
  }

  function badge(d, date) {
    return '<li class="ach ' + (date ? "is-done" : "is-locked") + '">' +
      '<span class="ach-ico" aria-hidden="true">' + NB.icon(date ? d.icon : "lock", 22) + "</span>" +
      '<span class="ach-text"><span class="ach-title">' + esc(d.title) + "</span>" +
      '<span class="note">' + esc(d.desc) + "</span>" +
      (date ? '<span class="ach-date">' + esc(NB.dates.format(date)) + "</span>" : '<span class="sr-only">لم تُنجز بعد</span>') +
      "</span></li>";
  }

  NB.pages.achievements = function () {
    return {
      title: "إنجازاتي",
      html:
        '<a class="back" href="#/home">' + NB.icon("chevron-right", 18) + "<span>الرئيسية</span></a>" +
        '<h1 class="page-title">إنجازاتي</h1>' +
        '<section class="card" aria-labelledby="achSum"><h2 class="card-title" id="achSum">جاري التحميل…</h2>' +
          '<div class="bar" id="achBar" role="progressbar" aria-labelledby="achSum" aria-valuemin="0" aria-valuenow="0" aria-valuemax="1"><span></span></div>' +
          '<p class="note">الإنجازات تكافئ الجهد وليس الكمال. الأيام تُجمع ولا تُصفَّر، وما حققته يبقى حتى لو تعثرت.</p></section>' +
        '<h2 class="section-title" id="achDoneTitle" hidden>حققتها</h2><ul class="ach-list" id="achDone" aria-labelledby="achDoneTitle"></ul>' +
        '<h2 class="section-title" id="achNextTitle" hidden>في الطريق</h2><ul class="ach-list" id="achNext" aria-labelledby="achNextTitle"></ul>',
      mount: function (el) {
        var alive = NB.ui.alive(el);
        NB.store.syncAchievements().then(function () { return NB.store.getAchievements(); }).then(function (saved) {
          if (!alive()) return;
          var defs = NB.achievements.defs, n = 0, done = "", next = "";
          defs.forEach(function (d) { if (saved[d.id]) { n += 1; done += badge(d, saved[d.id]); } else next += badge(d, null); });
          el.querySelector("#achSum").textContent = "حققت " + n + " من " + defs.length;
          var bar = el.querySelector("#achBar");
          bar.setAttribute("aria-valuenow", String(n)); bar.setAttribute("aria-valuemax", String(defs.length));
          bar.firstChild.style.width = Math.round((n / defs.length) * 100) + "%";
          el.querySelector("#achDone").innerHTML = done; el.querySelector("#achDoneTitle").hidden = !done;
          el.querySelector("#achNext").innerHTML = next; el.querySelector("#achNextTitle").hidden = !next;
        });
      }
    };
  };

  NB.achievementsUI = { celebrate: celebrate };
})((window.NB = window.NB || {}));
