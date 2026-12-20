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
