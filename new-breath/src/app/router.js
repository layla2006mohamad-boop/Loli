/* Tiny hash router.
   Tabs: #/home #/progress #/learn #/journal #/settings
   Other screens: #/learn/<lesson>, #/profile, #/craving, #/plan, #/plan/choose, #/plan/gradual, #/plan/direct
   Hash routing works on any static host, including GitHub Pages and file://. */
(function (NB) {
  "use strict";

  var TABS = [
    { id: "home", label: "الرئيسية", icon: "home" },
    { id: "progress", label: "التقدم", icon: "trending-up" },
    { id: "learn", label: "التعلم", icon: "book-open" },
    { id: "journal", label: "اليوميات", icon: "notebook" },
    { id: "settings", label: "الإعدادات", icon: "sliders" }
  ];
  var EXTRA = ["profile", "plan", "craving", "achievements", "triggers", "privacy", "chat"];
  var inited = false, renderCount = 0;

  function parse() {
    var m = /^#\/([a-z]+)(?:\/([a-z]+))?/.exec(window.location.hash);
    var id = m ? m[1] : "home";
    var known = EXTRA.indexOf(id) !== -1 || TABS.some(function (t) { return t.id === id; });
    return known ? { id: id, sub: m && m[2] ? m[2] : null } : { id: "home", sub: null };
  }

  function render(focus) {
    if (typeof NB._leave === "function") { try { NB._leave(); } catch (e) { /* ignore */ } NB._leave = null; }
    var r = parse();
    var page = NB.pages[r.id](r.sub);
    var main = document.getElementById("main");
    main.dataset.token = String(++renderCount); // lets async screens know if they are still on show
    main.innerHTML = page.html;
    if (page.mount) { var leave = page.mount(main); if (typeof leave === "function") NB._leave = leave; }
    Array.prototype.forEach.call(document.querySelectorAll("#tabs a"), function (a) {
      if (a.getAttribute("data-route") === r.id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = page.title + " — نفس جديد";
    if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  NB.router = {
    init: function () {
      if (inited) { render(false); return; }
      inited = true;
      document.getElementById("tabs").innerHTML = TABS.map(function (t) {
        return '<li><a class="tab" href="#/' + t.id + '" data-route="' + t.id + '">' + NB.icon(t.icon, 24) + "<span>" + t.label + "</span></a></li>";
      }).join("");
      window.addEventListener("hashchange", function () { render(true); });
      render(false);
    },
    go: function (path) {
      var target = "#/" + path;
      if (window.location.hash === target) render(true);
      else window.location.hash = target;
    }
  };
})((window.NB = window.NB || {}));
