/* Lucky Chips service worker: lets the game be installed and played offline.
   Network first: when online you always get the newest files (and they are saved for later).
   When offline, the saved copies are used. Change VERSION to make every phone download a fresh copy. */
const VERSION = 'v4.2-space-station';
const CACHE = `lucky-chips-${VERSION}`;

// The files the game needs to start offline. (Paths are relative so it works in a GitHub Pages subfolder.)
const PRECACHE = [
  "./",
  "index.html",
  "theme.css",
  "style.css",
  "polish.css",
  "world2.css",
  "js/feel.js",
  "js/dial.js",
  "js/leaderboard.js",
  "js/themes.js",
  "js/three3d/engine.js",
  "js/three3d/cine.js",
  "js/three3d/slots3d.js",
  "js/three3d/roulette3d.js",
  "js/three3d/plinko3d.js",
  "js/three3d/mines3d.js",
  "js/three3d/crash3d.js",
  "js/three3d/blackjack3d.js",
  "lib/three/three.module.js",
  "lib/three/three.core.js",
  "config.js",
  "firebase-config.js",
  "manifest.webmanifest",
  "js/account-ui.js",
  "js/art.js",
  "js/bank.js",
  "js/betpanel.js",
  "js/blackjack.js",
  "js/cloud.js",
  "js/core.js",
  "js/crash.js",
  "js/effects.js",
  "js/icons.js",
  "js/lobby.js",
  "js/main.js",
  "js/mines.js",
  "js/pages.js",
  "js/rankart.js",
  "js/ranksui.js",
  "js/plinko.js",
  "js/roulette.js",
  "js/settings.js",
  "js/shop.js",
  "js/slots.js",
  "js/sound.js",
  "js/sounds.js",
  "js/logic/account.js",
  "js/logic/allin.js",
  "js/logic/dice.js",
  "js/logic/wheel.js",
  "js/logic/tower.js",
  "js/logic/hilo.js",
  "js/logic/gems.js",
  "js/w2/lobby.js",
  "js/w2/dice.js",
  "js/w2/wheel.js",
  "js/w2/tower.js",
  "js/w2/hilo.js",
  "js/logic/achievements.js",
  "js/logic/blackjack.js",
  "js/logic/chips.js",
  "js/logic/crash.js",
  "js/logic/mines.js",
  "js/logic/missions.js",
  "js/logic/player.js",
  "js/logic/plinko.js",
  "js/logic/ranks.js",
  "js/logic/rng.js",
  "js/logic/roulette.js",
  "js/logic/shop.js",
  "js/logic/slots.js",
  "lib/firebase/firebase-app.js",
  "lib/firebase/firebase-auth.js",
  "lib/firebase/firebase-firestore.js",
  "lib/zzfx/ZzFX.js",
  "assets/tiles/slots.jpg",
  "assets/tiles/blackjack.jpg",
  "assets/tiles/roulette.jpg",
  "assets/tiles/plinko.jpg",
  "assets/tiles/mines.jpg",
  "assets/tiles/crash.jpg",
  "assets/icons/icon-180.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/fonts/lilita-one-latin-400-normal.woff2",
  "assets/fonts/nunito-latin-600-normal.woff2",
  "assets/fonts/nunito-latin-800-normal.woff2",
];

self.addEventListener('install', event => {
  // cache: 'reload' = always get the newest files from the server (never an older copy the browser kept).
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('lucky-chips-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page can ask a waiting new version to take over right away.
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // only this site's own files
  // Optional sound and music files: answer "204 No Content" instead of a 404 error when they don't exist,
  // so the game can check for them quietly (see js/sound.js).
  if (/\/assets\/(sounds|music)\//.test(url.pathname)) {
    event.respondWith(
      fetch(req).then(res => (res.status === 404 ? new Response(null, { status: 204 }) : res)).catch(() => new Response(null, { status: 204 })),
    );
    return;
  }
  if (req.method !== 'GET') return;
  // 'no-cache' asks the server whether each file changed, so after an update old and new files never mix.
  event.respondWith(
    fetch(req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' }))
      .then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())),
      ),
  );
});
