/* Calendar dates as plain "YYYY-MM-DD" keys in the device's local time.
   Day arithmetic goes through UTC so daylight-saving changes and time-zone moves never shift a date. */
(function (NB) {
  "use strict";
  var pad = function (n) { return String(n).padStart(2, "0"); };

  function key(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return key(new Date()); }

  /* Milliseconds at UTC midnight for a valid key, otherwise null. */
  function parse(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || "");
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var t = Date.UTC(y, mo - 1, d), dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }

  /* Whole days from b to a (a minus b). */
  function diff(a, b) {
    var ta = parse(a), tb = parse(b);
    if (ta === null || tb === null) return NaN;
    return Math.round((ta - tb) / 86400000);
  }

  function add(k, n) {
    var t = parse(k);
    if (t === null) return null;
    var d = new Date(t + n * 86400000);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function format(k) {
    var t = parse(k);
    if (t === null) return "";
    try {
      return new Date(t).toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    } catch (e) { return k; }
  }

  /* "غداً", "يومين", "5 أيام", "12 يوماً" */
  function daysWord(n) {
    if (n === 0) return "اليوم";
    if (n === 1) return "يوم واحد";
    if (n === 2) return "يومان";
    if (n <= 10) return n + " أيام";
    return n + " يوماً";
  }

  NB.dates = { key: key, today: today, parse: parse, diff: diff, add: add, format: format, daysWord: daysWord };
})((window.NB = window.NB || {}));
