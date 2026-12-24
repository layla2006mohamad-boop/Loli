// One Worker for everything: /api/chat -> Sanad proxy, anything else -> the app's static files.
import sanad from "./worker.js";

export default {
  fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/chat") return sanad.fetch(req, env);
    return env.ASSETS.fetch(req);
  },
};
