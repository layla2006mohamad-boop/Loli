/* Backup file: build and strictly validate. A file is accepted only if it was made by this app and
   every known value has the expected shape. Unknown keys are ignored, never stored. */
(function (NB) {
  "use strict";
  var MAX_CHARS = 5 * 1024 * 1024;
  var DAY = /^\d{4}-\d{2}-\d{2}$/, NAME = /^[A-Za-z0-9_]{1,40}$/;
  var isObj = function (v) { return v !== null && typeof v === "object" && !Array.isArray(v); };

  function mapOf(keyRe, valueOk) {
    return function (v) {
      return isObj(v) && Object.keys(v).every(function (k) { return keyRe.test(k) && k !== "__proto__" && valueOk(v[k]); });
    };
  }

  var CHECKS = {
    onboardingDone: function (v) { return typeof v === "boolean"; },
    theme: function (v) { return v === "auto" || v === "light" || v === "dark"; },
    profile: isObj,
    baseline: isObj,
    baselineLog: Array.isArray,
    plan: isObj,
    planHistory: Array.isArray,
    log: mapOf(DAY, function (e) { return isObj(e) && Number.isInteger(e.count) && e.count >= 0 && e.count <= 1000 && Array.isArray(e.times || []); }),
    cravings: function (v) { return Array.isArray(v) && v.every(function (c) { return isObj(c) && typeof c.startedAt === "number"; }); },
    readLessons: function (v) { return Array.isArray(v) && v.every(function (x) { return typeof x === "string" && x.length < 40; }); },
    achievements: mapOf(NAME, function (d) { return typeof d === "string" && DAY.test(d); }),
    journal: mapOf(DAY, isObj),
    triggerPlan: mapOf(NAME, function (t) { return typeof t === "string" && t.length <= 300; })
  };
  var KEYS = Object.keys(CHECKS);

  function build(data, version) {
    var out = {};
    KEYS.forEach(function (k) { if (data[k] !== undefined && data[k] !== null) out[k] = data[k]; });
    return { app: "new-breath", format: 1, version: version || "", exportedAt: new Date().toISOString(), data: out };
  }

  /* Returns { data } with only known, valid keys, or { error } in plain Arabic. */
  function parse(text) {
    if (typeof text !== "string" || !text.trim()) return { error: "الملف فارغ." };
    if (text.length > MAX_CHARS) return { error: "الملف كبير جداً ولا يبدو نسخة من التطبيق." };
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { error: "تعذّرت قراءة الملف. تأكد أنه نسخة احتياطية كاملة من «نفس جديد»." }; }
    if (!isObj(obj) || obj.app !== "new-breath" || obj.format !== 1 || !isObj(obj.data)) {
      return { error: "هذا الملف ليس نسخة احتياطية من «نفس جديد»." };
    }
    var data = {}, n = 0;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      if (!Object.prototype.hasOwnProperty.call(obj.data, k)) continue;
      if (!CHECKS[k](obj.data[k])) return { error: "بيانات الملف غير سليمة (" + k + "). لم يتغير شيء على جهازك." };
      data[k] = obj.data[k]; n += 1;
    }
    if (!n) return { error: "الملف لا يحتوي على بيانات للاستيراد." };
    return { data: data };
  }

  NB.backup = { KEYS: KEYS, build: build, parse: parse };
})((window.NB = window.NB || {}));
