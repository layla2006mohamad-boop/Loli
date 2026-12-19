/* Tiny hash router: #/home, #/progress, #/learn, #/journal, #/settings.
   Hash routing works on any static host, including GitHub Pages and file://. */
(function (NB) {
  "use strict";

  var ROUTES = [
    { id: "home", label: "الرئيسية", icon: "home" },
    { id: "progress", label: "التقدم", icon: "trending-up" },
    { id: "learn", label: "التعلم", icon: "book-open" },
    { id: "journal", label: "اليوميات", icon: "notebook" },
    { id: "settings", label: "الإعدادات", icon: "sliders" }
  ];
  var inited = false, current = null;

  function idFromHash() {
    var m = /^#\/([a-z]+)/.exec(window.location.hash);
    var id = m ? m[1] : "home";
    return ROUTES.some(function (r) { return r.id === id; }) ? id : "home";
  }

  function render(focus) {
    var id = idFromHash();
    var page = NB.pages[id]();
    var main = document.getElementById("main");
    main.innerHTML = page.html;
    if (page.mount) page.mount(main);
    Array.prototype.forEach.call(document.querySelectorAll("#tabs a"), function (a) {
      if (a.getAttribute("data-route") === id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = page.title + " — نفس جديد";
    current = id;
    if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  NB.router = {
    init: function () {
      if (inited) { render(false); return; }
      inited = true;
      var tabs = document.getElementById("tabs");
      tabs.innerHTML = ROUTES.map(function (r) {
        return '<li><a class="tab" href="#/' + r.id + '" data-route="' + r.id + '">' + NB.icon(r.icon, 24) + "<span>" + r.label + "</span></a></li>";
      }).join("");
      window.addEventListener("hashchange", function () { render(true); });
      render(false);
    },
    go: function (id) {
      var target = "#/" + id;
      if (window.location.hash === target) render(true);
      else window.location.hash = target;
    }
  };
})((window.NB = window.NB || {}));
