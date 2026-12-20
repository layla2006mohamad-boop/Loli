/* Small helpers shared by the screens: form fields with accessible errors, toast, async guard. */
(function (NB) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* One labelled field: label, short "why we ask" hint, control, and an error line. */
  function field(o) {
    var tag = o.tag || "input";
    var describedby = (o.hint ? o.id + "-hint " : "") + o.id + "-err";
    var attrs = ' id="' + o.id + '" name="' + o.id + '" aria-describedby="' + describedby + '"';
    if (tag === "input") attrs += ' type="' + (o.type || "text") + '"';
    if (o.inputmode) attrs += ' inputmode="' + o.inputmode + '"';
    if (o.placeholder) attrs += ' placeholder="' + esc(o.placeholder) + '"';
    if (o.maxlength) attrs += ' maxlength="' + o.maxlength + '"';
    if (o.autocomplete) attrs += ' autocomplete="' + o.autocomplete + '"';
    if (o.rows) attrs += ' rows="' + o.rows + '"';
    var control = tag === "textarea" ? "<textarea" + attrs + "></textarea>" : "<input" + attrs + ">";
    return '<div class="field"><label for="' + o.id + '">' + o.label + "</label>" +
      (o.hint ? '<p class="hint" id="' + o.id + '-hint">' + o.hint + "</p>" : "") +
      control + '<p class="field-err" id="' + o.id + '-err" hidden></p></div>';
  }

  function setError(input, msg) {
    var err = document.getElementById(input.id + "-err");
    if (err) { err.textContent = msg; err.hidden = false; }
    input.setAttribute("aria-invalid", "true");
  }
  function clearError(input) {
    var err = document.getElementById(input.id + "-err");
    if (err) { err.textContent = ""; err.hidden = true; }
    input.removeAttribute("aria-invalid");
  }
  function clearAll(form) {
    Array.prototype.forEach.call(form.querySelectorAll("[aria-invalid]"), clearError);
    Array.prototype.forEach.call(form.querySelectorAll(".field-err"), function (e) { e.hidden = true; e.textContent = ""; });
    var sum = form.querySelector(".error-summary");
    if (sum) sum.hidden = true;
  }
  function showSummary(form, msg) {
    var sum = form.querySelector(".error-summary");
    if (sum) { sum.textContent = msg; sum.hidden = false; }
  }
  /* Typing in a field removes its error. */
  function liveClear(form) {
    form.addEventListener("input", function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid")) clearError(e.target);
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3500);
  }

  /* A screen renders asynchronously; this tells it whether it is still the screen on show. */
  function alive(el) {
    var token = el.dataset.token;
    return function () { return el.dataset.token === token; };
  }

  NB.ui = { esc: esc, field: field, setError: setError, clearError: clearError, clearAll: clearAll,
    showSummary: showSummary, liveClear: liveClear, toast: toast, alive: alive };
})((window.NB = window.NB || {}));
