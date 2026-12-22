/* Local-first storage. Everything lives in IndexedDB on this device.
   If IndexedDB is unavailable (private mode, blocked), values stay in memory
   for the session and the app keeps working. */
(function (NB) {
  "use strict";
  var mem = new Map();
  var dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open("newbreath", 1);
        req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }

  function run(mode, fn) {
    return open().then(function (db) {
      if (!db) return { fallback: true };
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction("kv", mode);
          var req = fn(tx.objectStore("kv"));
          tx.oncomplete = function () { resolve({ ok: true, value: req ? req.result : undefined }); };
          tx.onerror = tx.onabort = function () { resolve({ fallback: true }); };
        } catch (e) { resolve({ fallback: true }); }
      });
    });
  }

  NB.db = {
    get: function (key, fallback) {
      return run("readonly", function (s) { return s.get(key); }).then(function (r) {
        if (r.fallback) return mem.has(key) ? mem.get(key) : fallback;
        return r.value === undefined ? fallback : r.value;
      });
    },
    set: function (key, value) {
      mem.set(key, value);
      return run("readwrite", function (s) { return s.put(value, key); }).then(function () { return true; });
    },
    keys: function () {
      return run("readonly", function (s) { return s.getAllKeys(); }).then(function (r) {
        if (r.fallback) return Array.from(mem.keys());
        return r.value || [];
      });
    },
    /* Removes every saved value, including the in-memory copy. */
    clear: function () {
      mem.clear();
      return run("readwrite", function (s) { return s.clear(); }).then(function () { return true; });
    },
    remove: function (key) {
      mem.delete(key);
      return run("readwrite", function (s) { return s.delete(key); }).then(function () { return true; });
    }
  };
})((window.NB = window.NB || {}));
