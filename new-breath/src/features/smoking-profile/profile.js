/* Smoking profile: only what the app needs, each question with the reason it is asked. */
(function (NB) {
  "use strict";
  var U = NB.ui, V = NB.validate;

  var TRIGGERS = [
    ["afterMeal", "بعد الطعام"], ["coffee", "مع القهوة أو الشاي"], ["stress", "التوتر"],
    ["boredom", "الملل"], ["friends", "الجلسات مع الأصدقاء"], ["break", "وقت الاستراحة"],
    ["driving", "أثناء القيادة"], ["waking", "بعد الاستيقاظ"], ["evening", "السهر والمساء"]
  ];
  NB.triggerLabels = {};
  TRIGGERS.forEach(function (t) { NB.triggerLabels[t[0]] = t[1]; });
  var FIRST = [
    ["", "أفضّل ألا أجيب"], ["5", "خلال 5 دقائق"], ["30", "بعد 6 إلى 30 دقيقة"],
    ["60", "بعد 31 إلى 60 دقيقة"], ["120", "بعد أكثر من ساعة"]
  ];

  function radio(name, value, label) {
    return '<label class="opt-row"><input type="radio" name="' + name + '" value="' + value + '"><span>' + label + "</span></label>";
  }

  function formHtml() {
    return (
      '<form id="profileForm" class="stack" novalidate>' +

      '<fieldset class="card"><legend>عادتك الحالية</legend>' +
        U.field({ id: "perDay", label: "كم سيجارة تدخّن في اليوم عادةً؟", hint: "نبني عليها خط الأساس وحساب ما توفّره.", inputmode: "numeric", maxlength: 3, placeholder: "مثلاً: 15" }) +
        '<div class="field"><span class="label-like" id="modeLabel">كيف تعرف تكلفة التدخين؟</span>' +
          '<div class="opt-group" role="radiogroup" aria-labelledby="modeLabel">' +
            radio("priceMode", "pack", "أعرف سعر العلبة") + radio("priceMode", "single", "أعرف سعر السيجارة الواحدة") +
          "</div></div>" +
        '<div id="packFields" class="stack">' +
          U.field({ id: "packPrice", label: "سعر العلبة", hint: "لنحسب المال الذي لم تنفقه. تقدير تقريبي يكفي.", inputmode: "decimal", maxlength: 12 }) +
          U.field({ id: "packSize", label: "عدد السجائر في العلبة", inputmode: "numeric", maxlength: 3, placeholder: "مثلاً: 20" }) +
        "</div>" +
        '<div id="singleFields" class="stack" hidden>' +
          U.field({ id: "singlePrice", label: "سعر السيجارة الواحدة", inputmode: "decimal", maxlength: 12 }) +
        "</div>" +
        U.field({ id: "currency", label: "العملة", hint: "رمزها أو اسمها، لتظهر الأرقام بشكل مألوف.", maxlength: 8, placeholder: "مثلاً: $ أو ل.س" }) +
      "</fieldset>" +

      '<fieldset class="card"><legend>صباحك <span class="opt">(اختياري)</span></legend>' +
        '<div class="field"><label for="firstCig">متى تدخّن أول سيجارة بعد الاستيقاظ؟</label>' +
        '<p class="hint" id="firstCig-hint">نستخدم الجواب لاقتراحات أدق فقط. لا نشخّصك.</p>' +
        '<select id="firstCig" name="firstCig" aria-describedby="firstCig-hint">' +
          FIRST.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("") +
        "</select></div>" +
      "</fieldset>" +

      '<fieldset class="card"><legend>ما الذي يدفعك للتدخين؟ <span class="opt">(اختياري)</span></legend>' +
        '<p class="hint">اختر ما ينطبق عليك. عندما تعرف محفزاتك نجهّز لك بدائل لها.</p>' +
        '<div class="chips">' +
          TRIGGERS.map(function (t) {
            return '<label class="chip"><input type="checkbox" name="trigger" value="' + t[0] + '"><span>' + t[1] + "</span></label>";
          }).join("") +
        "</div>" +
        U.field({ id: "otherTrigger", label: "شيء آخر؟", maxlength: 60, placeholder: "اكتبه بكلماتك" }) +
      "</fieldset>" +

      '<fieldset class="card"><legend>محاولات سابقة <span class="opt">(اختياري)</span></legend>' +
        '<p class="hint">هل جرّبت الإقلاع من قبل؟ التجارب السابقة تعلّمنا ما يناسبك.</p>' +
        '<div class="opt-group" role="radiogroup" aria-label="محاولات سابقة">' +
          radio("tried", "yes", "نعم") + radio("tried", "no", "لا") + radio("tried", "", "أفضّل ألا أجيب") +
        "</div>" +
        '<div id="triedDetails" class="stack" hidden>' +
          U.field({ id: "helped", tag: "textarea", rows: 3, maxlength: 300, label: "ما الذي ساعدك؟" }) +
          U.field({ id: "harder", tag: "textarea", rows: 3, maxlength: 300, label: "ما الذي صعّب الأمر؟" }) +
        "</div>" +
      "</fieldset>" +

      '<fieldset class="card"><legend>اسم مستعار <span class="opt">(اختياري)</span></legend>' +
        U.field({ id: "nickname", label: "كيف تحب أن نناديك؟", hint: "لا تكتب اسمك الحقيقي ولا رقم هاتفك ولا عنوانك.", maxlength: 30 }) +
      "</fieldset>" +

      '<p class="note">' + NB.icon("shield-check", 16) + " كل ما تدخله يبقى على هذا الجهاز فقط.</p>" +
      '<p class="error-summary" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-primary" id="saveProfile"></button>' +
      '<a class="btn btn-text" id="cancelProfile" href="#/home" hidden>إلغاء</a>' +
      "</form>"
    );
  }

  function setMode(el, mode) {
    el.querySelector("#packFields").hidden = mode !== "pack";
    el.querySelector("#singleFields").hidden = mode !== "single";
  }

  function fill(el, p) {
    var q = function (s) { return el.querySelector(s); };
    var mode = p && p.priceMode ? p.priceMode : "pack";
    q('input[name="priceMode"][value="' + mode + '"]').checked = true;
    setMode(el, mode);
    var tried = p ? (p.tried || "") : "";
    q('input[name="tried"][value="' + tried + '"]').checked = true;
    q("#triedDetails").hidden = tried !== "yes";
    if (!p) return;
    q("#perDay").value = p.perDay || "";
    q("#packPrice").value = p.packPrice == null ? "" : p.packPrice;
    q("#packSize").value = p.packSize == null ? "" : p.packSize;
    q("#singlePrice").value = p.singlePrice == null ? "" : p.singlePrice;
    q("#currency").value = p.currency || "";
    q("#firstCig").value = p.firstCig || "";
    (p.triggers || []).forEach(function (t) {
      var box = q('input[name="trigger"][value="' + t + '"]');
      if (box) box.checked = true;
    });
    q("#otherTrigger").value = p.otherTrigger || "";
    q("#helped").value = p.helped || "";
    q("#harder").value = p.harder || "";
    q("#nickname").value = p.nickname || "";
  }

  function wire(el, existing, hasPlan) {
    var form = el.querySelector("#profileForm");
    var q = function (s) { return form.querySelector(s); };
    var checked = function (name) { var c = form.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ""; };

    U.liveClear(form);
    Array.prototype.forEach.call(form.querySelectorAll('input[name="priceMode"]'), function (r) {
      r.addEventListener("change", function () { setMode(el, checked("priceMode")); });
    });
    Array.prototype.forEach.call(form.querySelectorAll('input[name="tried"]'), function (r) {
      r.addEventListener("change", function () { q("#triedDetails").hidden = checked("tried") !== "yes"; });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      U.clearAll(form);
      var bad = [];
      function take(id, res) {
        if (res.error) { U.setError(q("#" + id), res.error); bad.push(id); return null; }
        return res.value;
      }
      var mode = checked("priceMode") || "pack";
      var perDay = take("perDay", V.perDay(q("#perDay").value));
      var packPrice = null, packSize = null, singlePrice = null;
      if (mode === "pack") {
        packPrice = take("packPrice", V.price(q("#packPrice").value));
        packSize = take("packSize", V.packSize(q("#packSize").value));
      } else {
        singlePrice = take("singlePrice", V.price(q("#singlePrice").value));
      }
      var currency = take("currency", V.currency(q("#currency").value));
      var otherTrigger = take("otherTrigger", V.note(q("#otherTrigger").value));
      var tried = checked("tried");
      var helped = tried === "yes" ? take("helped", V.note(q("#helped").value)) : "";
      var harder = tried === "yes" ? take("harder", V.note(q("#harder").value)) : "";
      var nickname = take("nickname", V.nickname(q("#nickname").value));

      if (bad.length) {
        U.showSummary(form, "راجع الحقول المعلّمة أعلاه ثم احفظ من جديد.");
        q("#" + bad[0]).focus();
        return;
      }

      var triggers = Array.prototype.map.call(form.querySelectorAll('input[name="trigger"]:checked'), function (c) { return c.value; });
      var profile = {
        perDay: perDay, priceMode: mode, packPrice: packPrice, packSize: packSize, singlePrice: singlePrice,
        currency: currency, firstCig: q("#firstCig").value, triggers: triggers, otherTrigger: otherTrigger,
        tried: tried, helped: helped, harder: harder, nickname: nickname
      };
      NB.store.saveProfile(profile).then(function () {
        U.toast("تم حفظ ملفك");
        NB.router.go(hasPlan ? "home" : "plan");
      });
    });

    var first = !existing;
    q("#saveProfile").textContent = first ? "حفظ والمتابعة" : "حفظ";
    q("#cancelProfile").hidden = first;
  }

  NB.pages.profile = function () {
    return {
      title: "ملف التدخين",
      html: '<p class="note" role="status">جارٍ التحميل…</p>',
      mount: function (el) {
        var alive = U.alive(el);
        Promise.all([NB.store.getProfile(), NB.store.getPlan()]).then(function (v) {
          if (!alive()) return;
          var existing = v[0], hasPlan = !!v[1];
          el.innerHTML =
            (existing ? "" : '<p class="eyebrow">الخطوة 1 من 2</p>') +
            '<h1 class="page-title">ملف التدخين</h1>' +
            '<p class="lead">نسألك عن الضروري فقط، ونشرح لماذا نسأل. ويمكنك تعديل أي جواب لاحقاً.</p>' +
            formHtml();
          fill(el, existing);
          wire(el, existing, hasPlan);
        });
      }
    };
  };
})((window.NB = window.NB || {}));
