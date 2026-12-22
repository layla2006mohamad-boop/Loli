/* Private journal (one entry per day) and the trigger plan ("when X happens I will ..."). Everything stays on the device. */
(function (NB) {
  "use strict";
  var D = NB.dates, V = NB.validate, U = NB.ui, esc = U.esc;

  function journal() {
    return {
      title: "اليوميات",
      html:
        '<h1 class="page-title">اليوميات</h1>' +
        '<p class="lead">مساحة خاصة بك وحدك. ما تكتبه يبقى على هذا الجهاز.</p>' +
        '<form class="card" id="jForm" novalidate>' +
          '<div class="field"><label for="jDate">اليوم</label>' +
            '<input type="date" id="jDate" name="jDate" aria-describedby="jDate-err"><p class="field-err" id="jDate-err" hidden></p></div>' +
          '<fieldset class="scale"><legend>كيف كان شعورك؟ (اختياري)</legend><div class="chips">' +
            NB.moods.slice(1).map(function (l, i) { return '<label class="chip"><input type="radio" name="mood" value="' + (i + 1) + '"><span>' + l + "</span></label>"; }).join("") +
          "</div></fieldset>" +
          U.field({ id: "jHard", label: "ما أصعب موقف اليوم؟", tag: "textarea", rows: 3, maxlength: 300 }) +
          U.field({ id: "jHelped", label: "ما الذي ساعدني؟", tag: "textarea", rows: 3, maxlength: 300 }) +
          U.field({ id: "jNote", label: "ملاحظة حرة", tag: "textarea", rows: 3, maxlength: 300 }) +
          '<button type="submit" class="btn btn-primary" id="jSave">حفظ اليومية</button>' +
          '<button type="button" class="btn btn-text" id="jDel" hidden>حذف هذه اليومية</button>' +
          '<p class="note" id="jDelAsk" hidden>سيُحذف نص هذا اليوم نهائياً من جهازك. لن يتأثر تسجيل السجائر.</p>' +
          '<button type="button" class="btn btn-secondary" id="jDelYes" hidden>نعم، احذفها</button>' +
          '<button type="button" class="btn btn-text" id="jDelNo" hidden>إلغاء</button>' +
        "</form>" +
        '<section class="card" aria-labelledby="jRecentT"><h2 class="card-title" id="jRecentT">يومياتك الأخيرة</h2>' +
          '<ul class="recent" id="jRecent"></ul><p class="note" id="jEmpty">لم تكتب شيئاً بعد، وهذا لا بأس به.</p></section>' +
        '<a class="btn btn-secondary" href="#/triggers">' + NB.icon("sliders", 20) + "<span>خطة المحفزات</span></a>",

      mount: function (el) {
        var alive = U.alive(el), $ = function (s) { return el.querySelector(s); };
        var today = D.today(), min = D.add(today, -730), all = {};
        $("#jDate").max = today; $("#jDate").min = min;
        $("#jDate").value = NB.journalDay && D.parse(NB.journalDay) !== null && D.diff(NB.journalDay, today) <= 0 ? NB.journalDay : today;
        NB.journalDay = null;

        function showDel(step) { // 0 none, 1 button, 2 confirm
          $("#jDel").hidden = step !== 1;
          ["#jDelAsk", "#jDelYes", "#jDelNo"].forEach(function (s) { $(s).hidden = step !== 2; });
        }
        function load(day) {
          var e = all[day] || null;
          $("#jHard").value = e ? e.hard || "" : ""; $("#jHelped").value = e ? e.helped || "" : ""; $("#jNote").value = e ? e.note || "" : "";
          Array.prototype.forEach.call(el.querySelectorAll('input[name="mood"]'), function (r) { r.checked = !!e && Number(r.value) === e.mood; });
          showDel(e ? 1 : 0);
          $("#jSave").textContent = e ? "حفظ التعديل" : "حفظ اليومية";
        }
        function recent() {
          var keys = Object.keys(all).sort().reverse().slice(0, 10), ul = $("#jRecent");
          ul.innerHTML = ""; $("#jEmpty").hidden = keys.length > 0;
          keys.forEach(function (k) {
            var e = all[k], li = document.createElement("li"), b = document.createElement("button");
            b.type = "button"; b.className = "recent-btn"; b.setAttribute("data-day", k);
            var d = document.createElement("span"); d.className = "recent-d"; d.textContent = D.format(k) + (e.mood ? " · " + NB.moods[e.mood] : "");
            var t = document.createElement("span"); t.className = "note"; t.textContent = (e.note || e.hard || e.helped || "").slice(0, 60);
            b.appendChild(d); b.appendChild(t); li.appendChild(b); ul.appendChild(li);
          });
        }
        $("#jRecent").addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-day]"); if (!b) return;
          $("#jDate").value = b.getAttribute("data-day"); load($("#jDate").value); window.scrollTo(0, 0); $("#jHard").focus();
        });
        $("#jDate").addEventListener("change", function () {
          U.clearError($("#jDate"));
          var r = V.date($("#jDate").value, min, today, "اختر يوماً حتى اليوم، لا أيام قادمة.");
          if (r.error) { U.setError($("#jDate"), r.error); return; }
          load($("#jDate").value);
        });
        ["#jHard", "#jHelped", "#jNote"].forEach(function (s) { $(s).addEventListener("input", function () { U.clearError($(s)); }); });

        $("#jForm").addEventListener("submit", function (ev) {
          ev.preventDefault();
          U.clearAll($("#jForm"));
          var dr = V.date($("#jDate").value, min, today, "اختر يوماً حتى اليوم، لا أيام قادمة.");
          if (dr.error) { U.setError($("#jDate"), dr.error); $("#jDate").focus(); return; }
          var vals = {}, bad = null;
          [["hard", "#jHard"], ["helped", "#jHelped"], ["note", "#jNote"]].forEach(function (p) {
            var r = V.note($(p[1]).value);
            if (r.error) { U.setError($(p[1]), r.error); bad = bad || $(p[1]); } else vals[p[0]] = r.value;
          });
          if (bad) { bad.focus(); return; }
          var m = $('input[name="mood"]:checked'), mood = m ? Number(m.value) : null;
          if (!mood && !vals.hard && !vals.helped && !vals.note) { U.setError($("#jNote"), "اكتب شيئاً أو اختر شعورك قبل الحفظ."); $("#jNote").focus(); return; }
          var day = $("#jDate").value;
          NB.store.saveJournalDay(day, { mood: mood, hard: vals.hard, helped: vals.helped, note: vals.note, updatedAt: Date.now() }).then(function (j) {
            if (!alive()) return;
            all = j; recent(); load(day); U.toast("تم حفظ يوميتك.");
            NB.store.syncAchievements().then(function (ids) { if (alive()) NB.achievementsUI.celebrate(ids); });
          });
        });
        $("#jDel").addEventListener("click", function () { showDel(2); $("#jDelNo").focus(); });
        $("#jDelNo").addEventListener("click", function () { showDel(1); $("#jDel").focus(); });
        $("#jDelYes").addEventListener("click", function () {
          var day = $("#jDate").value;
          NB.store.deleteJournalDay(day).then(function (j) { if (!alive()) return; all = j; recent(); load(day); U.toast("تم حذف اليومية."); });
        });

        NB.store.getJournal().then(function (j) { if (!alive()) return; all = j || {}; load($("#jDate").value); recent(); });
      }
    };
  }

  function triggers() {
    return {
      title: "خطة المحفزات",
      html:
        '<a class="back" href="#/journal">' + NB.icon("chevron-right", 18) + "<span>اليوميات</span></a>" +
        '<h1 class="page-title">خطة المحفزات</h1>' +
        '<p class="lead">قرار صغير مكتوب مسبقاً يسهّل عليك اللحظة الصعبة: «إذا حدث كذا، سأفعل كذا».</p>' +
        '<form class="card" id="tpForm" novalidate><div id="tpFields"><p class="note">جارٍ التحميل…</p></div>' +
          '<button type="submit" class="btn btn-primary" id="tpSave" hidden>حفظ الخطة</button></form>',
      mount: function (el) {
        var alive = U.alive(el), $ = function (s) { return el.querySelector(s); };
        Promise.all([NB.store.getProfile(), NB.store.getTriggerPlan()]).then(function (v) {
          if (!alive()) return;
          var p = v[0], plan = v[1] || {}, keys = (p && p.triggers) ? p.triggers.slice() : [];
          if (p && p.otherTrigger) keys.push("other");
          if (!keys.length) {
            $("#tpFields").innerHTML = '<p>لم تحدد محفزات بعد. أضفها في ملفك ثم عد إلى هنا.</p><a class="btn btn-secondary" href="#/profile">فتح الملف</a>';
            return;
          }
          var alts = NB.alternatives;
          $("#tpFields").innerHTML = keys.map(function (k, i) {
            var label = k === "other" ? p.otherTrigger : (NB.triggerLabels[k] || k);
            return U.field({ id: "tp_" + k, label: "عندما يكون المحفز: " + esc(label), hint: "ماذا ستفعل بدل التدخين؟", tag: "textarea", rows: 2, maxlength: 300,
              placeholder: "مثلاً: " + alts[i % alts.length] });
          }).join("");
          keys.forEach(function (k) {
            var t = $("#tp_" + k); t.value = plan[k] || ""; t.addEventListener("input", function () { U.clearError(t); });
          });
          $("#tpSave").hidden = false;
          $("#tpForm").addEventListener("submit", function (ev) {
            ev.preventDefault(); U.clearAll($("#tpForm"));
            var out = {}, bad = null;
            keys.forEach(function (k) {
              var r = V.note($("#tp_" + k).value);
              if (r.error) { U.setError($("#tp_" + k), r.error); bad = bad || $("#tp_" + k); } else if (r.value) out[k] = r.value;
            });
            if (bad) { bad.focus(); return; }
            NB.store.saveTriggerPlan(out).then(function () {
              if (!alive()) return;
              U.toast("تم حفظ خطة المحفزات.");
              NB.store.syncAchievements().then(function (ids) { if (alive()) NB.achievementsUI.celebrate(ids); });
            });
          });
        });
      }
    };
  }

  NB.pages.journal = journal;
  NB.pages.triggers = triggers;
})((window.NB = window.NB || {}));
