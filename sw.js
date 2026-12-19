/* Lucky Chips service worker: lets the game be installed and played offline.
   Network first: when online you always get the newest files (and they are saved for later).
   When offline, the saved copies are used. Change VERSION to make every phone download a fresh copy. */
const VERSION = 'v2-step0';
const CACHE = `lucky-chips-${VERSION}`;

// The files the game needs to start offline. (Paths are relative so it works in a GitHub Pages subfolder.)
const PRECACHE = [
  "./",
  "index.html",
  "style.css",
  "config.js",
  "firebase-config.js",
  "manifest.webmanifest",
  "js/account-ui.js",
  "js/audio.js",
  "js/betbar.js",
  "js/blackjack.js",
  "js/cloud.js",
  "js/core.js",
  "js/crash.js",
  "js/effects.js",
  "js/main.js",
  "js/mines.js",
  "js/pages.js",
  "js/plinko.js",
  "js/roulette.js",
  "js/settings.js",
  "js/slots.js",
  "js/logic/account.js",
  "js/logic/achievements.js",
  "js/logic/blackjack.js",
  "js/logic/chips.js",
  "js/logic/crash.js",
  "js/logic/mines.js",
  "js/logic/player.js",
  "js/logic/plinko.js",
  "js/logic/rng.js",
  "js/logic/roulette.js",
  "js/logic/slots.js",
  "lib/firebase/firebase-app.js",
  "lib/firebase/firebase-auth.js",
  "lib/firebase/firebase-firestore.js",
  "assets/icons/icon-180.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/fonts/lilita-one-latin-400-normal.woff2",
  "assets/fonts/nunito-latin-600-normal.woff2",
  "assets/fonts/nunito-latin-800-normal.woff2",
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)));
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
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // only this site's own files
  event.respondWith(
    fetch(req)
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
