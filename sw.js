'use strict';

const PREFIX = 'ertegy-soul-';
const CACHE = PREFIX + 'v5';
const CORE = [
  '/', '/index.html', '/manifest.webmanifest', '/assets/style.css',
  '/assets/js/common.js', '/assets/js/wizard.js', '/assets/js/api.js', '/assets/js/scenes.js', '/assets/js/book.js', '/assets/js/narration.js', '/assets/js/media.js', '/assets/js/library.js', '/assets/js/main.js', '/assets/js/samples.js', '/assets/images/favicon.svg',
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
      return await cache.match(request.mode === 'navigate' ? '/' : url.pathname) || Response.error();
    }
  })());
});
