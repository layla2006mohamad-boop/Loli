/* Install helper. Chrome and Edge on Android fire "beforeinstallprompt"; iPhone has no such event,
   so the Settings screen shows the manual steps instead. */
(function (NB) {
  "use strict";
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e;
    window.dispatchEvent(new CustomEvent("nb-install-ready"));
  });
  window.addEventListener("appinstalled", function () { deferred = null; window.dispatchEvent(new CustomEvent("nb-install-ready")); });

  NB.install = {
    standalone: function () {
      return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
    },
    isIOS: function () {
      var ua = window.navigator.userAgent || "";
      return /iphone|ipad|ipod/i.test(ua) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
    },
    canPrompt: function () { return !!deferred; },
    prompt: function () {
      if (!deferred) return Promise.resolve(false);
      var d = deferred; deferred = null;
      d.prompt();
      return d.userChoice.then(function (r) { return r && r.outcome === "accepted"; }, function () { return false; });
    }
  };
})((window.NB = window.NB || {}));
