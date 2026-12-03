/* BEAR CULTO LIVE · service worker offline-first · id 2dfce9de-de4b-57ae-a291-a170c20195cd */
const CACHE_VERSION = 'bear-culto-live-v7';
const CORE_ASSETS = [
  './', './index.html', './pastor.html', './admin.html', './offline.html',
  './css/core.css?v=7', './css/design-system.css?v=7', './css/accessibility.css?v=7',
  './css/member.css?v=7', './css/pastor.css?v=7', './css/admin.css?v=7', './css/responsive.css?v=7', './css/command-center.css?v=7',
  './js/core/app.js?v=7', './js/core/router.js?v=7', './js/core/state.js?v=7', './js/core/config.js?v=7',
  './js/core/logger.js?v=7', './js/core/errors.js?v=7', './js/core/utils.js?v=7',
  './js/db/local.js?v=7', './js/db/bible.js?v=7',
  './js/audio/audio-engine.js?v=7', './js/audio/audio-meter.js?v=7', './js/audio/microphone.js?v=7',
  './js/audio/audio-diagnostics.js?v=7', './js/audio/audio-webrtc.js?v=7',
  './js/scenes/obs-engine.js?v=7', './js/scenes/scene-manager.js?v=7', './js/scenes/scene-renderer.js?v=7', './js/scenes/transitions.js?v=7',
  './js/supabase/client.js?v=7', './js/supabase/realtime.js?v=7', './js/supabase/database.js?v=7', './js/supabase/auth.js?v=7',
  './js/member/app-membro.js?v=7', './js/member/onboarding.js?v=7', './js/member/member-audio.js?v=7', './js/member/member-scenes.js?v=7',
  './js/pastor/app-pastor.js?v=7', './js/pastor/pastor-audio.js?v=7', './js/pastor/participant-control.js?v=7', './js/pastor/pastor-scenes.js?v=7', './js/pastor/command-center.js?v=7',
  './js/admin/app-admin.js?v=7', './js/admin/configuration.js?v=7', './js/admin/diagnostics.js?v=7',
  './js/pwa/install.js?v=7', './js/pwa/wake-lock.js?v=7', './js/pwa/offline.js?v=7',
  './assets/bible/biblia.json', './manifest-membro.json', './manifest-pastor.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION)
    .then((cache) => Promise.allSettled(CORE_ASSETS.map((asset) => cache.add(asset))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response?.ok) {
    const cache = await caches.open(CACHE_VERSION);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response?.ok) {
      const cache = await caches.open(CACHE_VERSION);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match('./offline.html');
    return new Response(JSON.stringify({ offline: true }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.has('authorization') || request.headers.has('apikey')) return; // nunca cachear credenciais
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    if (/esm\.sh|livekit/.test(url.hostname)) event.respondWith(cacheFirst(request));
    return;
  }
  const isRemoteState = /\/rest\/v1\/|\/realtime\/v1\//.test(url.pathname);
  event.respondWith(isRemoteState ? networkFirst(request) : cacheFirst(request));
});
