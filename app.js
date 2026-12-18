// تطبيق نَفَس - مساعد الإقلاع عن التدخين
// كل البيانات بتنحفظ على جهازك بس (localStorage)

const KEY = "nafas_data_v1";
const MIN_PER_CIGARETTE = 11; // تقدير تقريبي للدقائق المكسوبة

const MILESTONES = [
  { mins: 20, text: "20 دقيقة: ضغط الدم ونبض القلب رجعوا طبيعيين" },
  { mins: 8 * 60, text: "8 ساعات: مستوى أول أكسيد الكربون بالدم نزل للنص" },
  { mins: 24 * 60, text: "يوم كامل: بدأ خطر النوبة القلبية يقل" },
  { mins: 2 * 24 * 60, text: "يومين: رجع الشم والتذوق أحسن" },
  { mins: 3 * 24 * 60, text: "3 أيام: التنفس صار أسهل والطاقة أكتر" },
  { mins: 14 * 24 * 60, text: "أسبوعين: الدورة الدموية تحسّنت" },
  { mins: 30 * 24 * 60, text: "شهر: السعال وضيق النفس قلّوا" },
  { mins: 90 * 24 * 60, text: "3 شهور: وظائف الرئة تحسّنت بشكل واضح" },
  { mins: 365 * 24 * 60, text: "سنة: خطر أمراض القلب نزل للنص تقريباً" },
];

const QUOTES = [
  "كل ساعة بدون تدخين هي انتصار 💪",
  "أنت أقوى من السيجارة.",
  "الرغبة بتمرّ، وإنت بتضل.",
  "كل يوم جديد هو فرصة جديدة.",
  "صحتك وعيلتك بيستاهلوا.",
  "ما تتخلى هلق، قطعت شوط كبير!",
];

const $ = (id) => document.getElementById(id);
let data = load();
let tick = null;
let craveInterval = null;
let breathInterval = null;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch (e) {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) { /* ما في مشكلة */ }
}

function show(id) {
  ["setup", "home", "craving", "settings"].forEach((s) =>
    $(s).classList.toggle("hidden", s !== id)
  );
}

function toLocalInput(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function minutesSince(ts) {
  return Math.max(0, Math.floor((Date.now() - ts) / 60000));
}

function render() {
  const mins = minutesSince(data.quitTs);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const m = mins % 60;

  $("timer").textContent = `${days} يوم`;
  $("timerSub").textContent = `${hours} ساعة · ${m} دقيقة`;

  const perMin = data.perDay / 1440;
  const avoided = Math.floor(mins * perMin);
  const pricePerCig = data.packPrice / data.packSize;
  const saved = avoided * pricePerCig;

  $("avoided").textContent = avoided;
  $("saved").textContent = `${saved.toFixed(2)} ${data.currency}`;
  $("lifeGained").textContent = avoided * MIN_PER_CIGARETTE;

  const bestDays = Math.max(data.bestMins || 0, mins);
  $("streakBest").textContent = Math.floor(bestDays / 1440);

  $("milestones").innerHTML = MILESTONES.map((ms) => {
    const done = mins >= ms.mins;
    return `<li class="${done ? "done" : "todo"}">${done ? "✅" : "⏳"} <span>${ms.text}</span></li>`;
  }).join("");
}

function startTick() {
  clearInterval(tick);
  render();
  tick = setInterval(render, 30000);
}

function randomQuote() {
  $("quote").textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
}

function goHome() {
  show("home");
  randomQuote();
  startTick();
}

/* ---------- الإعداد ---------- */
function initSetup() {
  $("quitDate").value = toLocalInput(new Date());
  $("startBtn").onclick = () => {
    const perDay = Number($("perDay").value);
    const packPrice = Number($("packPrice").value);
    const packSize = Number($("packSize").value);
    const quitTs = new Date($("quitDate").value).getTime();

    if (!(perDay > 0) || !(packSize > 0) || !(packPrice >= 0) || !quitTs) {
      alert("تأكد إنك عبّيت كل الخانات بشكل صحيح");
      return;
    }
    if (quitTs > Date.now()) {
      alert("الوقت لازم يكون هلق أو قبل");
      return;
    }

    data = {
      perDay,
      packPrice,
      packSize,
      currency: $("currency").value.trim() || "$",
      quitTs,
      bestMins: 0,
      why: "",
    };
    save();
    goHome();
  };
}

/* ---------- الرغبة ---------- */
function startCraving() {
  show("craving");
  $("whyText").textContent = data.why || "صحتك وحياتك";

  let left = 300;
  const paint = () => {
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    $("cravingTimer").textContent = `${mm}:${ss}`;
  };
  paint();
  clearInterval(craveInterval);
  craveInterval = setInterval(() => {
    left = Math.max(0, left - 1);
    paint();
    if (left === 0) clearInterval(craveInterval);
  }, 1000);

  // تمرين تنفس: 4 ثواني شهيق، 4 ثواني زفير
  let inhale = true;
  const breath = $("breath");
  const step = () => {
    breath.classList.toggle("in", inhale);
    $("breathText").textContent = inhale ? "شهيق..." : "زفير...";
    inhale = !inhale;
  };
  clearInterval(breathInterval);
  breath.classList.remove("in");
  setTimeout(step, 100);
  breathInterval = setInterval(step, 4000);
}

function stopCraving() {
  clearInterval(craveInterval);
  clearInterval(breathInterval);
  goHome();
}

/* ---------- أزرار ---------- */
$("cravingBtn").onclick = startCraving;
$("backBtn").onclick = stopCraving;

$("slipBtn").onclick = () => {
  if (!confirm("ولا يهمك، الكل بيتعثر. بدك تبدأ العدّاد من جديد؟")) return;
  data.bestMins = Math.max(data.bestMins || 0, minutesSince(data.quitTs));
  data.quitTs = Date.now();
  save();
  render();
};

$("settingsBtn").onclick = () => {
  $("whyInput").value = data.why || "";
  show("settings");
};
$("closeSettings").onclick = goHome;
$("saveSettings").onclick = () => {
  data.why = $("whyInput").value.trim();
  save();
  goHome();
};
$("resetAll").onclick = () => {
  if (!confirm("متأكد؟ رح يتمسح كل شي.")) return;
  try { localStorage.removeItem(KEY); } catch (e) { /* تجاهل */ }
  data = null;
  clearInterval(tick);
  initSetup();
  show("setup");
};

/* ---------- تشغيل ---------- */
initSetup();
if (data && data.quitTs) {
  goHome();
} else {
  show("setup");
}
