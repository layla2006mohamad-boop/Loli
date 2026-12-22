/* Theme preference: "auto" follows the device, "light" and "dark" are explicit. */
(function (NB) {
  "use strict";
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="theme-color"]');
  var hostTheme = root.getAttribute("data-theme"); // set when embedded in a host that picks the theme
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function isDark(pref) {
    if (pref === "dark") return true;
    if (pref === "light") return false;
    if (hostTheme) return hostTheme === "dark";
    return media.matches;
  }

  NB.version = "0.8.0";
  NB.theme = {
    pref: "auto",
    apply: function (pref) {
      if (pref !== "light" && pref !== "dark") pref = "auto";
      NB.theme.pref = pref;
      if (pref === "auto") {
        if (hostTheme) root.setAttribute("data-theme", hostTheme);
        else root.removeAttribute("data-theme");
      } else {
        root.setAttribute("data-theme", pref);
      }
      if (meta) meta.setAttribute("content", isDark(pref) ? "#10251D" : "#F4F7F4");
    },
    set: function (pref) {
      NB.theme.apply(pref);
      return NB.db.set("theme", NB.theme.pref);
    }
  };

  var onChange = function () { if (NB.theme.pref === "auto") NB.theme.apply("auto"); };
  if (media.addEventListener) media.addEventListener("change", onChange);
})((window.NB = window.NB || {}));
