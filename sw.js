'use strict';

const PREFIX = 'ertegy-soul-';
const CACHE = PREFIX + 'v9';
const CORE = [
  '/', '/privacy', '/manifest.webmanifest', '/assets/style.css',
  '/assets/js/common.js', '/assets/js/wizard.js', '/assets/js/api.js', '/assets/js/scenes.js', '/assets/js/book.js', '/assets/js/narration.js', '/assets/js/media.js', '/assets/js/epub.js', '/assets/js/install.js', '/assets/js/parent.js', '/assets/js/profiles.js', '/assets/js/library.js', '/assets/js/main.js', '/assets/js/samples.js', '/assets/images/favicon.svg',
  '/assets/js/i18n.js', '/assets/js/analytics.js', '/assets/i18n/kk.json', '/assets/i18n/ru.json',
  '/assets/images/moonlit-hills.svg', '/assets/images/icon-192.png',
  '/assets/images/icon-512.png', '/assets/sounds/page-turn.wav'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      (!CORE.includes(url.pathname) && request.mode !== 'navigate')) return;
  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch {
      const cache = await caches.open(CACHE);
      return await cache.match(request.mode === 'navigate' && url.pathname !== '/privacy' ? '/' : url.pathname) || Response.error();
    }
  })());
});
