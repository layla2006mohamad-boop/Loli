/* Knowledge center: list of short articles, and one article per route (#/learn/<id>). */
(function (NB) {
  "use strict";
  var esc = NB.ui.esc;

  function fmtDate(key) {
    var d = NB.dates.parse(key);
    return d ? NB.dates.format(key) : key;
  }

  function list() {
    var cards = NB.articles.map(function (a) {
      return '<li><a class="article-link" href="#/learn/' + a.id + '">' +
        '<span class="article-title">' + esc(a.title) + "</span>" +
        '<span class="note">' + esc(a.summary) + "</span>" +
        '<span class="article-go" aria-hidden="true">' + NB.icon("chevron-left", 20) + "</span></a></li>";
    }).join("");
    return {
      title: "التعلم",
      html:
        '<h1 class="page-title">التعلم</h1>' +
        '<p class="lead">دروس قصيرة تساعدك على فهم عادتك. كلها بالعربية وتعمل دون إنترنت.</p>' +
        '<ul class="article-list">' + cards + "</ul>" +
        '<p class="note">محتوى تعليمي عام لخّصناه بصياغتنا من مصادر موثوقة مثل WHO وCDC وNHS وSmokefree.gov، وليس تشخيصاً ولا بديلاً عن الطبيب.</p>'
    };
  }

  function article(a) {
    var body = a.body.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
    var points = a.points && a.points.length
      ? '<ul class="points">' + a.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "";
    var note = a.note ? '<p class="note callout">' + esc(a.note) + "</p>" : "";
    var src = a.sources.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.name) + "</a>" +
        (s.date ? ' <span class="note">(' + esc(s.date) + ")</span>" : "") + "</li>";
    }).join("");
    return {
      title: a.title,
      html:
        '<a class="back" href="#/learn">' + NB.icon("chevron-right", 18) + "<span>كل الدروس</span></a>" +
        '<h1 class="page-title">' + esc(a.title) + "</h1>" +
        '<p class="lead">' + esc(a.summary) + "</p>" +
        '<article class="card prose">' + body + points + note + "</article>" +
        '<section class="card" aria-labelledby="srcTitle"><h2 class="card-title" id="srcTitle">المصادر</h2>' +
          '<ul class="sources">' + src + "</ul>" +
          '<p class="note">راجعنا النص مع هذه الصفحات بتاريخ ' + esc(fmtDate(a.checked)) + ". فتح الروابط يحتاج إنترنت.</p>" +
        "</section>" +
        '<p class="note">معلومات تعليمية عامة وليست تشخيصاً أو نصيحة طبية. لأي قلق صحي تحدث مع طبيبك.</p>',
      mount: function (el) {
        var alive = NB.ui.alive(el);
        NB.store.markLesson(a.id).then(function () { return NB.store.syncAchievements(); }).then(function (ids) {
          if (alive()) NB.achievementsUI.celebrate(ids);
        });
      }
    };
  }

  NB.pages.learn = function (sub) {
    var a = sub && NB.articles.filter(function (x) { return x.id === sub; })[0];
    return a ? article(a) : list();
  };
})((window.NB = window.NB || {}));
