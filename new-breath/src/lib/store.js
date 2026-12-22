/* What the app remembers, on this device only.
   Nothing is ever overwritten silently: the first smoking baseline is kept, every later change to it
   is logged, and every replaced plan is archived. */
(function (NB) {
  "use strict";
  var db = NB.db;
  var BASELINE_FIELDS = ["perDay", "priceMode", "packPrice", "packSize", "singlePrice", "currency"];

  function pick(obj, fields) {
    var out = {};
    fields.forEach(function (f) { out[f] = obj[f] == null ? null : obj[f]; });
    return out;
  }

  /* Log changes run one at a time, so quick taps never overwrite each other. */
  var queue = Promise.resolve(), cq = Promise.resolve();
  function serial(mutate) {
    var run = queue.then(function () {
      return db.get("log", {}).then(function (log) {
        mutate(log);
        return db.set("log", log).then(function () { return log; });
      });
    });
    queue = run.catch(function () { /* keep the queue alive */ });
    return run;
  }

  /* Generic one-at-a-time read-modify-write for small saved maps. */
  var mq = Promise.resolve();
  function mutate(key, fallback, fn) {
    var run = mq.then(function () {
      return db.get(key, fallback).then(function (v) { fn(v); return db.set(key, v).then(function () { return v; }); });
    });
    mq = run.catch(function () {});
    return run;
  }

  NB.store = {
    getProfile: function () { return db.get("profile", null); },
    getPlan: function () { return db.get("plan", null); },
    getHistory: function () { return db.get("planHistory", []); },
    getBaseline: function () { return db.get("baseline", null); },
    getBaselineLog: function () { return db.get("baselineLog", []); },

    saveProfile: function (p) {
      return Promise.all([db.get("profile", null), db.get("baseline", null), db.get("baselineLog", [])]).then(function (v) {
        var old = v[0], base = v[1], log = v[2], now = Date.now(), tasks = [];
        if (!base) {
          tasks.push(db.set("baseline", Object.assign(pick(p, BASELINE_FIELDS), { setAt: now })));
        } else if (old) {
          var changes = [];
          BASELINE_FIELDS.forEach(function (f) {
            if (String(old[f]) !== String(p[f] == null ? null : p[f])) changes.push({ at: now, field: f, from: old[f], to: p[f] == null ? null : p[f] });
          });
          if (changes.length) tasks.push(db.set("baselineLog", log.concat(changes).slice(-200)));
        }
        p.createdAt = old ? old.createdAt : now;
        p.updatedAt = now;
        tasks.push(db.set("profile", p));
        return Promise.all(tasks).then(function () { return p; });
      });
    },

    /* Saves a plan. The plan it replaces is archived, never deleted. */
    savePlan: function (plan) {
      return Promise.all([db.get("plan", null), db.get("planHistory", [])]).then(function (v) {
        var old = v[0], history = v[1], now = Date.now(), tasks = [];
        if (old) {
          tasks.push(db.set("planHistory", history.concat([Object.assign({}, old, { archivedAt: now })]).slice(-30)));
        }
        plan.createdAt = old && old.type === plan.type && old.createdAt ? old.createdAt : now;
        plan.updatedAt = now;
        tasks.push(db.set("plan", plan));
        return Promise.all(tasks).then(function () { return plan; });
      });
    },

    /* Daily log: { "YYYY-MM-DD": { count, times: [ms...], updatedAt } }.
       A day that has an entry was logged on purpose, even when its count is 0. */
    getLog: function () { return db.get("log", {}); },
    logAdd: function (day, ts) {
      return serial(function (log) {
        var e = log[day] || { count: 0, times: [] };
        log[day] = { count: e.count + 1, times: e.times.concat([ts]), updatedAt: ts };
      });
    },
    logUndo: function (day) {
      return serial(function (log) {
        var e = log[day];
        if (!e || e.count < 1) return;
        log[day] = { count: e.count - 1, times: e.times.slice(0, Math.max(0, e.count - 1)), updatedAt: Date.now() };
      });
    },
    logZero: function (day) {
      return serial(function (log) {
        if (!log[day]) log[day] = { count: 0, times: [], updatedAt: Date.now() };
      });
    },

    /* Craving sessions: [{ id, startedAt, seconds, before, after, trigger }]. Intensities and trigger are optional. */
    getCravings: function () { return db.get("cravings", []); },
    addCraving: function (entry) {
      var run = cq.then(function () {
        return db.get("cravings", []).then(function (list) {
          list.push(entry);
          return db.set("cravings", list.slice(-500)).then(function () { return list; });
        });
      });
      cq = run.catch(function () {});
      return run;
    },

    /* Lessons read, and achievements earned: { id: "YYYY-MM-DD" }. An earned achievement is never removed. */
    getRead: function () { return db.get("readLessons", []); },
    markLesson: function (id) {
      return db.get("readLessons", []).then(function (list) {
        if (list.indexOf(id) !== -1) return list;
        list.push(id);
        return db.set("readLessons", list).then(function () { return list; });
      });
    },
    getAchievements: function () { return db.get("achievements", {}); },
    /* Checks every rule against the saved data, stores newly earned ones, and returns their ids. */
    syncAchievements: function () {
      var self = this;
      return Promise.all([self.getProfile(), self.getPlan(), self.getBaseline(), self.getLog(), self.getCravings(), self.getRead(), db.get("achievements", {}), self.getJournal(), self.getTriggerPlan()])
        .then(function (v) {
          var ctx = { profile: v[0], plan: v[1], baseline: v[2], log: v[3] || {}, cravings: v[4] || [], read: v[5] || [], journal: v[7] || {}, triggerPlan: v[8] || {},
            lessonCount: (NB.articles || []).length, today: NB.dates.today(), now: Date.now() };
          var now = NB.achievements.evaluate(ctx), saved = v[6] || {}, fresh = [];
          Object.keys(now).forEach(function (id) { if (!saved[id]) { saved[id] = ctx.today; fresh.push(id); } });
          if (!fresh.length) return [];
          return db.set("achievements", saved).then(function () { return fresh; });
        });
    },

    /* Journal: { "YYYY-MM-DD": { mood, hard, helped, note, updatedAt } } and the trigger plan: { triggerKey: text } */
    getJournal: function () { return db.get("journal", {}); },
    saveJournalDay: function (day, entry) { return mutate("journal", {}, function (j) { j[day] = entry; }); },
    deleteJournalDay: function (day) { return mutate("journal", {}, function (j) { delete j[day]; }); },
    getTriggerPlan: function () { return db.get("triggerPlan", {}); },
    saveTriggerPlan: function (map) { return mutate("triggerPlan", {}, function (m) { Object.keys(m).forEach(function (k) { delete m[k]; }); Object.keys(map).forEach(function (k) { m[k] = map[k]; }); }); },

    /* Whole-device data: export, replace (import) and delete. */
    exportAll: function () {
      return Promise.all(NB.backup.KEYS.map(function (k) { return db.get(k, undefined); })).then(function (vals) {
        var data = {};
        NB.backup.KEYS.forEach(function (k, i) { if (vals[i] !== undefined) data[k] = vals[i]; });
        return NB.backup.build(data, NB.version);
      });
    },
    replaceAll: function (data) {
      return db.clear().then(function () {
        return Promise.all(Object.keys(data).map(function (k) { return db.set(k, data[k]); }));
      });
    },
    deleteAll: function () { return db.clear(); },

    setChecklist: function (itemKey, value) {
      return db.get("plan", null).then(function (plan) {
        if (!plan || plan.type !== "direct") return null;
        plan.direct.checklist = plan.direct.checklist || {};
        plan.direct.checklist[itemKey] = !!value;
        plan.updatedAt = Date.now();
        return db.set("plan", plan);
      });
    }
  };
})((window.NB = window.NB || {}));
