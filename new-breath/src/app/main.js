/* Boot: splash, then intro (first run only), then the app shell. */
(function (NB) {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function enterApp() {
    $("app").hidden = false;
    NB.router.init();
  }

  function syncOnline() { $("offline").hidden = navigator.onLine !== false; }

  function boot() {
    $("splashMark").innerHTML = NB.logo(88);
    $("brandMark").innerHTML = NB.logo(28);
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    syncOnline();

    return Promise.all([NB.db.get("theme", "auto"), NB.db.get("onboardingDone", false)])
      .then(function (v) {
        NB.theme.apply(v[0]);
        return wait(reduce ? 700 : 1600).then(function () { return v[1]; });
      })
      .then(function (done) {
        var splash = $("splash");
        splash.classList.add("is-leaving");
        return wait(reduce ? 0 : 350).then(function () {
          splash.hidden = true;
          if (done) {
            enterApp();
          } else {
            NB.onboarding.start({
              onDone: function () {
                NB.db.set("onboardingDone", true).then(enterApp).then(function () {
                  return NB.store.getProfile();
                }).then(function (p) { if (!p) NB.router.go("profile"); });
              }
            });
          }
        });
      });
  }

  boot();

  /* sw:start */
  if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline support is optional */ });
    });
  }
  /* sw:end */
})((window.NB = window.NB || {}));
