/* Offline support: cache the app shell, answer from cache first, refresh in the background.
   Bump CACHE when files change so old copies are dropped. */
const CACHE = "nb-v10";
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./styles/tokens.css", "./styles/global.css",
  "./src/lib/db.js", "./src/lib/theme.js", "./src/lib/install.js", "./src/lib/icons.js",
  "./src/lib/dates.js", "./src/lib/validate.js", "./src/lib/calc.js", "./src/lib/achievements.js", "./src/lib/backup.js", "./src/lib/chatprompt.js", "./src/lib/store.js", "./src/lib/ui.js",
  "./src/data/messages.js", "./src/data/alternatives.js", "./src/data/articles.js", "./src/features/learn/learn.js", "./src/features/achievements/achievements.js", "./src/features/progress/progress.js", "./src/features/privacy/privacy.js", "./src/features/chat/chat.js", "./src/features/journal/journal.js", "./src/features/craving/craving.js", "./src/features/dashboard/dashboard.js",
  "./src/features/onboarding/onboarding.js", "./src/features/pages.js",
  "./src/features/smoking-profile/profile.js", "./src/features/quit-plan/plan.js",
  "./src/app/router.js", "./src/app/main.js",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon-180.png", "./icons/favicon-32.png", "./icons/favicon-48.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined));
      return hit || network;
    })
  );
});
