/* Input checks. Each returns { value } when fine, or { error } with a message for the person.
   Numbers are typed as text so Arabic-Indic digits and thousands separators are understood. */
(function (NB) {
  "use strict";
  var D = NB.dates;

  /* ٠-٩ and ۰-۹ to 0-9, ٫ to ".", thousands separators and spaces removed. */
  function norm(s) {
    return String(s == null ? "" : s)
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x06f0); })
      .replace(/٫/g, ".")
      .replace(/[,،٬\s]/g, "")
      .trim();
  }
  function parseNum(s) {
    var t = norm(s);
    return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
  }
  function text(s) { return String(s == null ? "" : s).trim(); }

  function intIn(s, min, max, msg) {
    var n = parseNum(s);
    if (!Number.isInteger(n) || n < min || n > max) return { error: msg };
    return { value: n };
  }

  NB.validate = {
    norm: norm,
    parseNum: parseNum,

    perDay: function (s) { return intIn(s, 1, 200, "اكتب عدداً صحيحاً بين 1 و200."); },
    packSize: function (s) { return intIn(s, 1, 100, "اكتب عدداً صحيحاً بين 1 و100."); },
    step: function (s) { return intIn(s, 0, 200, "اكتب عدداً صحيحاً بين 0 و200."); },
    goalPerDay: function (s, startPerDay) {
      return intIn(s, 0, startPerDay - 1,
        "الهدف يجب أن يكون أقل من استهلاكك الحالي (" + startPerDay + ")، ويمكن أن يكون 0.");
    },

    price: function (s) {
      var n = parseNum(s);
      if (isNaN(n) || n <= 0) return { error: "اكتب سعراً أكبر من صفر." };
      if (n > 10000000) return { error: "السعر كبير جداً، راجعه من فضلك." };
      return { value: n };
    },

    currency: function (s) {
      var t = text(s);
      if (t.length < 1 || t.length > 8) return { error: "اكتب رمز العملة أو اسمها (حتى 8 أحرف)." };
      return { value: t };
    },

    /* Optional pseudonym. Refuses anything that looks like a phone number. */
    nickname: function (s) {
      var t = text(s);
      if (t.length > 30) return { error: "الاسم المستعار طويل، اجعله 30 حرفاً أو أقل." };
      if (/\d{6,}/.test(norm(t))) return { error: "لا تكتب رقم هاتف. اسم مستعار فقط." };
      return { value: t };
    },

    note: function (s) {
      var t = text(s);
      if (t.length > 300) return { error: "اختصر الكتابة إلى 300 حرف أو أقل." };
      return { value: t };
    },

    date: function (k, minKey, maxKey, msg) {
      if (D.parse(k) === null) return { error: "اختر تاريخاً صحيحاً." };
      if (D.diff(k, minKey) < 0 || D.diff(k, maxKey) > 0) return { error: msg };
      return { value: k };
    }
  };
})((window.NB = window.NB || {}));
