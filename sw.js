/* MuscleMap — service worker
   Permet d'ouvrir l'app sans réseau (salle de sport en sous-sol…).
   Stratégie « réseau d'abord » : en ligne, on sert toujours la dernière version
   publiée (et on met le cache à jour) ; hors ligne, on sert la copie en cache.
   Les appels Microsoft, Google et Supabase (connexion, séances) et les statistiques (Umami) ne passent jamais par le cache. */
const CACHE = 'musclemap-v51';
const ASSETS = [
  './', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png',
  './css/app.css', './js/app.js', './js/data.js', './js/i18n.js', './js/store.js', './js/logic.js', './js/body.js', './js/sync.js', './js/install.js', './js/backup.js', './js/stats.js', './js/exercises.js', './js/moves.js', './js/moves-kit.js', './js/moves-data.js', './js/moves-data2.js', './js/moves-data3.js', './js/moves-data4.js', './js/player.js', './js/notify.js', './js/share.js', './js/vendor/supabase-auth.js',
  './fonts/barlow-latin-400-normal.woff2', './fonts/barlow-latin-400-italic.woff2', './fonts/barlow-latin-500-normal.woff2',
  './fonts/barlow-latin-600-normal.woff2', './fonts/barlow-latin-700-normal.woff2',
  './fonts/barlow-condensed-latin-600-normal.woff2', './fonts/barlow-condensed-latin-700-normal.woff2',
];
const NAV_TIMEOUT = 5000;   // au-delà, réseau jugé trop lent : on sert le cache

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('musclemap-admin-')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // L'interface d'administration (admin/) a son propre service worker : on n'y touche pas
  if (new URL(req.url).pathname.includes('/admin/')) return;

  const isNav = req.mode === 'navigate';
  // La page est rangée sous une clé unique, quels que soient ses paramètres (?code=… au retour de connexion)
  const key = isNav ? './' : req;

  const network = fetch(req).then(res => {
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
    }
    return res;
  });

  const fromCache = () => caches.match(key, { ignoreSearch: true });

  if (isNav) {
    const timeout = new Promise((resolve, reject) => setTimeout(() => reject(new Error('timeout')), NAV_TIMEOUT));
    e.respondWith(Promise.race([network, timeout]).catch(() => fromCache().then(r => r || network)));
  } else {
    e.respondWith(network.catch(() => fromCache().then(r => r || Promise.reject(new Error('offline')))));
  }
});

/* Rappels (v2.19) : le message chiffré arrive de la fonction Supabase « notify » { title, body, url, tag } ;
   toucher la notification ouvre (ou ramène) MuscleMap sur la carte. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'MuscleMap', {
    body: d.body || '',
    tag: d.tag || 'musclemap',
    icon: 'icon-192.png',
    data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('/admin/'));
    if (w) return w.focus().catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  })());
});
