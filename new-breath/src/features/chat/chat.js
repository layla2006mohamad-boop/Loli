/* "Sanad" chat. Two backends: inside Claude it uses the free `sample` capability; everywhere else it talks to the app's
   own small proxy (Cloudflare Worker) that holds the AI key, so users need no key. If neither exists it shows a calm
   "not available" screen. Nothing is sent before explicit consent, the plan summary is
   a separate opt-in, and the conversation lives in memory only. */
(function (NB) {
  "use strict";
  var U = NB.ui, P = NB.chatPrompt, esc = U.esc;
  var REMOTE_URL = window.__NB_NO_REMOTE ? "" : "https://nafas-jadid.layla2006mohamad.workers.dev/api/chat";
  var state = NB.chat = { history: [], ctx: false, epoch: 0 };
  var SUGGEST = ["عندي رغبة هلق", "تعثرت وبدي أبدأ من جديد", "شو أعمل بدل التدخين؟", "شجعني شوي"];

  function chat() {
    return {
      title: "سند",
      html:
        '<a class="back" href="#/home">' + NB.icon("chevron-right", 18) + "<span>الرئيسية</span></a>" +
        '<h1 class="page-title">سند</h1>' +
        '<p class="note" id="chWait">جارٍ التحقق…</p>' +

        '<section class="card" id="chUnavail" hidden><h2 class="card-title">المحادثة غير متاحة هلق</h2>' +
          '<p>سند يشتغل فقط عندما تفتح التطبيق من داخل Claude. هون ما في اتصال بالذكاء الاصطناعي.</p>' +
          '<p class="note">بقية التطبيق تعمل كاملة: أداة الرغبة، الدروس، والخطة.</p>' +
          '<a class="btn btn-primary" href="#/craving">' + NB.icon("wind", 20) + "<span>أداة الرغبة</span></a></section>" +

        '<section class="card" id="chConsent" hidden aria-labelledby="chConT"><h2 class="card-title" id="chConT">قبل ما تحكي مع سند</h2>' +
          '<ul class="points">' +
            "<li id=\"chLi1\">سند <strong>ذكاء اصطناعي</strong> يعمل عبر Claude، وقد يخطئ. ليس طبيباً ولا يعطي تشخيصاً أو جرعات.</li>" +
            "<li id=\"chLi2\">رسائلك التي تكتبها هنا <strong>تُرسل إلى Claude (Anthropic)</strong> ليكتب الرد. لا تكتب اسمك الكامل ولا رقمك ولا عنوانك.</li>" +
            "<li>لا نحفظ المحادثة. تبقى على الشاشة فقط وتُمسح عند إغلاق التطبيق أو بزر «مسح المحادثة».</li>" +
            "<li>ملخص خطتك لا يُرسل إلا إذا فعّلته أنت.</li>" +
            "<li>في الخطر أو الطوارئ اتصل برقم الطوارئ في بلدك أو بشخص قريب، لا بسند.</li></ul>" +
          '<label class="check-row"><input type="checkbox" id="chAgree"><span id="chAgreeTxt">قرأت ما سبق وأوافق على إرسال رسائلي إلى Claude</span></label>' +
          '<p class="field-err" id="chAgreeErr" role="alert" hidden>فعّل الموافقة حتى نبدأ.</p>' +
          '<button type="button" class="btn btn-primary" id="chStart">أوافق وأبدأ</button></section>' +

        '<section id="chMain" hidden>' +
          '<ul class="chat-log" id="chLog" role="log" aria-live="polite" aria-label="المحادثة مع سند"></ul>' +
          '<div class="chips" id="chSuggest"></div>' +
          '<form id="chForm" class="chat-form" novalidate>' +
            '<label class="sr-only" for="chInput">رسالتك لسند</label>' +
            '<textarea id="chInput" rows="2" maxlength="500" placeholder="اكتب لسند…"></textarea>' +
            '<button type="submit" class="btn btn-primary" id="chSend">إرسال</button></form>' +
          '<p class="field-err" id="chErr" role="alert" hidden></p>' +
          '<div class="card">' +
            '<label class="check-row"><input type="checkbox" id="chCtx"><span>شارك ملخص خطتي مع سند (بدون اسمي ولا يومياتي)</span></label>' +
            '<button type="button" class="btn btn-secondary" id="chClear">مسح المحادثة</button>' +
            '<button type="button" class="btn btn-text" id="chRevoke">سحب الموافقة</button>' +
            '<p class="note">سند ذكاء اصطناعي وقد يخطئ. لا تعتمد عليه في قرار طبي.</p></div>' +
        "</section>",

      mount: function (el) {
        var alive = U.alive(el), $ = function (s) { return el.querySelector(s); };
        var sample = null, ctrl = null, pending = false, backend = "claude";
        function show(id) { ["#chWait", "#chUnavail", "#chConsent", "#chMain"].forEach(function (s) { $(s).hidden = s !== id; }); }

        function add(role, text) {
          var li = document.createElement("li"); li.className = "bubble bubble-" + role;
          var who = document.createElement("span"); who.className = "bubble-who"; who.textContent = role === "user" ? "أنت" : "سند";
          var t = document.createElement("span"); t.className = "bubble-text"; t.textContent = text;
          li.appendChild(who); li.appendChild(t); $("#chLog").appendChild(li);
          li.scrollIntoView({ block: "nearest" });
          return t;
        }
        function renderHistory() { $("#chLog").innerHTML = ""; state.history.forEach(function (m) { add(m.role, m.text); }); $("#chSuggest").hidden = state.history.length > 0; }
        function err(msg) { var e = $("#chErr"); e.textContent = msg || ""; e.hidden = !msg; }
        function busy(on) { pending = on; $("#chSend").disabled = on; $("#chInput").readOnly = on; }

        function ensureWelcome() {
          if (state.history.length === 0 && !$("#chLog").children.length) add("assistant", "أهلين فيك! أنا سند، ذكاء اصطناعي هون لأسمعك وأشجعك. شو في؟");
        }

        function contextText() {
          if (!state.ctx) return Promise.resolve("");
          return Promise.all([NB.store.getProfile(), NB.store.getPlan(), NB.store.getBaseline(), NB.store.getLog(), NB.store.getCravings()]).then(function (v) {
            return P.context({ profile: v[0], plan: v[1], baseline: v[2], log: v[3], cravings: v[4], today: NB.dates.today(), now: Date.now() });
          });
        }

        function remoteAsk(text, ctx, signal) {
          var msgs = state.history.slice(-10).map(function (m) { return { role: m.role, content: m.text }; });
          msgs.push({ role: "user", content: String(text).slice(0, 500) });
          return fetch(REMOTE_URL, { method: "POST", headers: { "Content-Type": "application/json" }, signal: signal,
            body: JSON.stringify({ messages: msgs, context: ctx || "" }) })
            .then(function (r) { if (r.status === 429) throw { code: "rate_limited" }; if (!r.ok) throw { code: "upstream" }; return r.json(); })
            .then(function (d) { return { text: d && d.text }; });
        }

        function useRemote() {
          if (!REMOTE_URL) { show("#chUnavail"); return; }
          backend = "remote";
          $("#chLi1").innerHTML = "سند <strong>ذكاء اصطناعي</strong> وقد يخطئ. ليس طبيباً ولا يعطي تشخيصاً أو جرعات.";
          $("#chLi2").innerHTML = "رسائلك <strong>تُرسل عبر خادم وسيط خاص بالتطبيق إلى خدمة ذكاء اصطناعي خارجية (OpenRouter)</strong> ليكتب الرد. الموديلات المجانية قد يحتفظ بها مزوّدها. لا تكتب اسمك الكامل ولا رقمك ولا عنوانك. التطبيق نفسه لا يحفظ المحادثة.";
          $("#chAgreeTxt").textContent = "قرأت ما سبق وأوافق على إرسال رسائلي إلى خدمة الذكاء الاصطناعي";
          NB.db.get("chatConsent", null).then(function (c) { if (!alive()) return; if (c && c.v === 1 && c.b === "remote") enter(); else show("#chConsent"); });
        }

        function send(text) {
          text = String(text || "").trim();
          if (!text || pending) return;
          err("");
          $("#chSuggest").hidden = true;
          if (P.isCrisis(text)) {            // handled locally: nothing is sent
            add("user", text); add("assistant", P.crisisReply);
            state.history.push({ role: "user", text: text }, { role: "assistant", text: P.crisisReply });
            $("#chInput").value = ""; return;
          }
          busy(true);
          var epoch = state.epoch;
          var userEl = add("user", text), bubble = add("assistant", "سند يكتب…");
          $("#chInput").value = "";
          contextText().then(function (ctx) {
            ctrl = new AbortController();
            if (backend === "remote") return remoteAsk(text, ctx, ctrl.signal);
            var prompt = P.build(state.history, text, ctx);
            return sample(prompt, {
              signal: ctrl.signal, cache: false, modelTier: "default",
              onText: function (o) { if (alive() && o && o.text) bubble.textContent = o.text; }
            });
          }).then(function (r) {
            if (!alive() || epoch !== state.epoch) return;
            var reply = String((r && r.text) || "").trim();
            if (!reply) throw { code: "empty" };
            bubble.textContent = reply;
            state.history.push({ role: "user", text: text }, { role: "assistant", text: reply });
            busy(false);
          }).catch(function (e) {
            if (!alive() || epoch !== state.epoch) return;
            var li = bubble.parentNode, ul = li.parentNode;
            ul.removeChild(li); ul.removeChild(userEl.parentNode);
            $("#chInput").value = text; busy(false);
            var code = e && e.code;
            if (code === "aborted" || (e && e.name === "AbortError")) return;
            if (code === "rate_limited") err("رسائل كتيرة بوقت قصير. استنى شوي وجرّب مرة ثانية.");
            else if (code === "not_granted") err("ما انسمح لسند يشتغل. أعد المحاولة ووافق من نافذة Claude.");
            else err("صار خطأ وما وصلني الرد. رسالتك لسا مكتوبة، جرّب مرة ثانية بعد شوي.");
            $("#chInput").focus();
          });
        }

        function bindMain() {
          $("#chSuggest").innerHTML = SUGGEST.map(function (s) { return '<button type="button" class="chip-btn">' + esc(s) + "</button>"; }).join("");
          $("#chSuggest").addEventListener("click", function (ev) { var b = ev.target.closest(".chip-btn"); if (b) send(b.textContent); });
          $("#chForm").addEventListener("submit", function (ev) { ev.preventDefault(); send($("#chInput").value); });
          $("#chInput").addEventListener("keydown", function (ev) { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); send($("#chInput").value); } });
          $("#chCtx").checked = state.ctx;
          $("#chCtx").addEventListener("change", function () { state.ctx = $("#chCtx").checked; });
          $("#chClear").addEventListener("click", function () { if (ctrl) ctrl.abort(); state.epoch += 1; state.history = []; busy(false); err(""); renderHistory(); ensureWelcome(); U.toast("تم مسح المحادثة."); });
          $("#chRevoke").addEventListener("click", function () {
            if (ctrl) ctrl.abort(); state.epoch += 1; state.history = []; state.ctx = false;
            NB.db.remove("chatConsent").then(function () { if (alive()) { show("#chConsent"); $("#chAgree").checked = false; U.toast("تم سحب الموافقة ومسح المحادثة."); } });
          });
          renderHistory(); ensureWelcome();
        }

        function enter() { show("#chMain"); bindMain(); $("#chInput").focus(); }

        $("#chStart").addEventListener("click", function () {
          if (!$("#chAgree").checked) { $("#chAgreeErr").hidden = false; $("#chAgree").focus(); return; }
          $("#chAgreeErr").hidden = true;
          NB.db.set("chatConsent", { at: Date.now(), v: 1, b: backend }).then(function () { if (alive()) enter(); });
        });
        $("#chAgree").addEventListener("change", function () { $("#chAgreeErr").hidden = true; });

        /* Availability: only inside Claude. Without window.claude we know at once. */
        if (!(window.claude && typeof window.claude.use === "function")) { useRemote(); return; }
        var timeout = new Promise(function (res) { setTimeout(function () { res(null); }, 8000); });
        Promise.race([window.claude.use("sample"), timeout]).then(function (s) {
          if (!alive()) return;
          if (typeof s !== "function") { useRemote(); return; }
          sample = s;
          return NB.db.get("chatConsent", null).then(function (c) { if (!alive()) return; if (c && c.v === 1 && (c.b || "claude") === "claude") enter(); else show("#chConsent"); });
        }, function () { if (alive()) useRemote(); });

        return function () { if (ctrl) ctrl.abort(); };
      }
    };
  }

  NB.pages.chat = chat;
})((window.NB = window.NB || {}));
