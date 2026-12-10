/* ВЫШЕ — service worker. Кэширует оболочку приложения; запросы к API Supabase не кэшируются. */
const VERSION = 'vyshe-v3.0.2';
const SHELL = [
  './', 'index.html', 'offline.html', 'manifest.json', 'config.js', 'css/app.css',
  'js/main.js', 'js/ui.js', 'js/icons.js', 'js/api.js', 'js/sync.js', 'js/store.js', 'js/content.js', 'js/widgets.js', 'js/achievements.js',
  'js/screens/home.js', 'js/screens/program.js', 'js/screens/day.js', 'js/screens/diary.js', 'js/screens/stats.js', 'js/screens/report.js', 'js/screens/profile.js', 'js/screens/activate.js',
  'data/program.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('vyshe-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;              // Supabase и всё внешнее — напрямую
  if (url.pathname.includes('/admin/')) return;             // админка всегда свежая
  // навигация: сеть → кэш → офлайн-страница
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(VERSION).then((x) => x.put('index.html', c)); return r; })
      .catch(() => caches.match('index.html').then((r) => r || caches.match('./')).then((r) => r || caches.match('offline.html'))));
    return;
  }
  // статика: stale-while-revalidate
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((x) => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
