/* Privacy and data: what is stored, export a backup, restore from one, delete everything.
   Nothing here talks to a server. Destructive actions always take two steps. */
(function (NB) {
  "use strict";
  var U = NB.ui, D = NB.dates;

  function privacy() {
    return {
      title: "خصوصيتي وبياناتي",
      html:
        '<a class="back" href="#/settings">' + NB.icon("chevron-right", 18) + "<span>الإعدادات</span></a>" +
        '<h1 class="page-title">خصوصيتي وبياناتي</h1>' +
        '<section class="card" aria-labelledby="pvWhat"><h2 class="card-title" id="pvWhat">' + NB.icon("shield-check", 22) + " ما الذي يُحفظ؟</h2>" +
          '<p class="note">كل شيء يبقى في متصفح هذا الجهاز. لا حساب، ولا إعلانات، ولا أدوات تتبع، ولا يرسل التطبيق بياناتك إلى أي جهة. تفتح روابط المصادر في الدروس مواقع خارجية فقط عندما تضغط عليها.</p>' +
          '<ul class="points" id="pvCounts"><li>جارٍ التحميل…</li></ul>' +
          '<p class="note">ملاحظة: مسح بيانات المتصفح أو حذف التطبيق يحذف هذه البيانات. خذ نسخة احتياطية من وقت لآخر.</p></section>' +

        '<section class="card" aria-labelledby="pvExp"><h2 class="card-title" id="pvExp">نسخة احتياطية</h2>' +
          '<p class="note">ملف واحد فيه كل بياناتك، تحفظه أنت حيث تشاء. هو غير مشفّر، فاحرص على مكان حفظه.</p>' +
          '<button type="button" class="btn btn-primary" id="pvDownload">تنزيل النسخة</button>' +
          '<button type="button" class="btn btn-secondary" id="pvCopy">نسخ النص</button>' +
          '<details class="card-details" id="pvShow"><summary>عرض النص</summary>' +
            '<textarea id="pvOut" rows="6" readonly aria-label="نص النسخة الاحتياطية" dir="ltr"></textarea></details></section>' +

        '<section class="card" aria-labelledby="pvImp"><h2 class="card-title" id="pvImp">استعادة نسخة</h2>' +
          '<p class="note">الاستعادة تستبدل كل بيانات هذا الجهاز بما في الملف.</p>' +
          '<div class="field"><label for="pvFile">اختر ملف النسخة</label><input type="file" id="pvFile" accept=".json,application/json"></div>' +
          '<div class="field"><label for="pvPaste">أو الصق نص النسخة</label><textarea id="pvPaste" rows="3" dir="ltr" aria-describedby="pvImpErr"></textarea></div>' +
          '<p class="field-err" id="pvImpErr" role="alert" hidden></p>' +
          '<button type="button" class="btn btn-secondary" id="pvCheck">فحص الملف</button>' +
          '<p class="note" id="pvImpAsk" hidden></p>' +
          '<button type="button" class="btn btn-primary" id="pvImpYes" hidden>نعم، استبدل بياناتي</button>' +
          '<button type="button" class="btn btn-text" id="pvImpNo" hidden>إلغاء</button></section>' +

        '<section class="card" aria-labelledby="pvDelT"><h2 class="card-title" id="pvDelT">حذف كل بياناتي</h2>' +
          '<p class="note">يحذف الملف والخطة والسجل واليوميات والإنجازات وكل شيء من هذا الجهاز. لا يمكن التراجع، ولا نملك نسخة منها. يُنصح بتنزيل نسخة احتياطية أولاً.</p>' +
          '<button type="button" class="btn btn-secondary" id="pvDel">حذف كل بياناتي</button>' +
          '<p class="note" id="pvDelAsk" hidden>هل أنت متأكد؟ سيعود التطبيق كأنك فتحته أول مرة.</p>' +
          '<button type="button" class="btn btn-primary" id="pvDelYes" hidden>نعم، احذف كل شيء</button>' +
          '<button type="button" class="btn btn-text" id="pvDelNo" hidden>إلغاء</button></section>',

      mount: function (el) {
        var alive = U.alive(el), $ = function (s) { return el.querySelector(s); };
        var pending = null;

        function counts(all) {
          var d = all.data || {};
          var n = function (v) { return v ? Object.keys(v).length : 0; };
          var rows = [
            ["الملف والخطة", d.profile ? (d.plan ? "موجودان" : "الملف فقط") : "لا شيء بعد"],
            ["أيام مسجّلة", n(d.log)], ["رغبات انتظرتها", (d.cravings || []).length], ["يوميات", n(d.journal)],
            ["إنجازات", n(d.achievements)], ["دروس قرأتها", (d.readLessons || []).length]
          ];
          var ul = $("#pvCounts"); ul.innerHTML = "";
          rows.forEach(function (r) { var li = document.createElement("li"); li.textContent = r[0] + ": " + r[1]; ul.appendChild(li); });
        }

        var current = "";
        function refresh() {
          return NB.store.exportAll().then(function (all) {
            if (!alive()) return;
            current = JSON.stringify(all, null, 2); $("#pvOut").value = current; counts(all);
          });
        }
        refresh();

        $("#pvDownload").addEventListener("click", function () {
          refresh().then(function () {
            try {
              var blob = new Blob([current], { type: "application/json" });
              var a = document.createElement("a");
              a.href = URL.createObjectURL(blob); a.download = "new-breath-backup-" + D.today() + ".json";
              document.body.appendChild(a); a.click(); a.remove();
              setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
              U.toast("تم تجهيز النسخة. إن لم تُنزَّل، استخدم «نسخ النص».");
            } catch (e) { $("#pvShow").open = true; U.toast("تعذّر التنزيل هنا. انسخ النص واحفظه."); }
          });
        });
        $("#pvCopy").addEventListener("click", function () {
          refresh().then(function () {
            var done = function () { U.toast("تم نسخ النص."); };
            var fail = function () { $("#pvShow").open = true; $("#pvOut").focus(); $("#pvOut").select(); U.toast("حدّد النص وانسخه يدوياً."); };
            try { navigator.clipboard.writeText(current).then(done, fail); } catch (e) { fail(); }
          });
        });

        /* ---- restore ---- */
        function impStep(on) { ["#pvImpAsk", "#pvImpYes", "#pvImpNo"].forEach(function (s) { $(s).hidden = !on; }); }
        function impError(msg) { var e = $("#pvImpErr"); e.textContent = msg || ""; e.hidden = !msg; }
        function validate(text) {
          impError(""); impStep(false); pending = null;
          var r = NB.backup.parse(text);
          if (r.error) { impError(r.error); return; }
          pending = r.data;
          var d = r.data, n = function (v) { return v ? Object.keys(v).length : 0; };
          $("#pvImpAsk").textContent = "الملف سليم: " + n(d.log) + " يوم مسجّل، " + (d.cravings || []).length + " رغبة، " + n(d.journal) +
            " يومية. سيُستبدل كل ما على هذا الجهاز به.";
          impStep(true); $("#pvImpNo").focus();
        }
        $("#pvFile").addEventListener("change", function () {
          var f = $("#pvFile").files[0]; if (!f) return;
          if (f.size > 5 * 1024 * 1024) { impError("الملف كبير جداً ولا يبدو نسخة من التطبيق."); return; }
          var r = new FileReader();
          r.onload = function () { if (alive()) { $("#pvPaste").value = ""; validate(String(r.result)); } };
          r.onerror = function () { impError("تعذّرت قراءة الملف."); };
          r.readAsText(f);
        });
        $("#pvCheck").addEventListener("click", function () { validate($("#pvPaste").value); });
        $("#pvImpNo").addEventListener("click", function () { pending = null; impStep(false); $("#pvCheck").focus(); });
        $("#pvImpYes").addEventListener("click", function () {
          if (!pending) return;
          var data = pending; pending = null;
          NB.store.replaceAll(data).then(function () {
            NB.theme.apply(data.theme || "auto");
            U.toast("تمت استعادة بياناتك.");
            if (alive()) { impStep(false); $("#pvPaste").value = ""; refresh(); }
          });
        });

        /* ---- delete everything ---- */
        function delStep(on) { $("#pvDel").hidden = on; ["#pvDelAsk", "#pvDelYes", "#pvDelNo"].forEach(function (s) { $(s).hidden = !on; }); }
        $("#pvDel").addEventListener("click", function () { delStep(true); $("#pvDelNo").focus(); });
        $("#pvDelNo").addEventListener("click", function () { delStep(false); $("#pvDel").focus(); });
        $("#pvDelYes").addEventListener("click", function () {
          NB.store.deleteAll().then(function () {
            window.location.hash = "#/home";
            window.location.reload();
          });
        });
      }
    };
  }

  NB.pages.privacy = privacy;
})((window.NB = window.NB || {}));
