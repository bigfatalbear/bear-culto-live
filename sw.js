/* BEAR CULTO LIVE · service worker offline-first · id 2dfce9de-de4b-57ae-a291-a170c20195cd */
const CACHE_VERSION = 'bear-culto-live-v5';
const CORE_ASSETS = [
  './', './index.html', './pastor.html', './admin.html', './offline.html',
  './css/core.css', './css/design-system.css', './css/accessibility.css',
  './css/member.css', './css/pastor.css', './css/admin.css', './css/responsive.css', './css/command-center.css',
  './js/core/app.js', './js/core/router.js', './js/core/state.js', './js/core/config.js',
  './js/core/logger.js', './js/core/errors.js', './js/core/utils.js',
  './js/db/local.js', './js/db/bible.js',
  './js/audio/audio-engine.js', './js/audio/audio-meter.js', './js/audio/microphone.js',
  './js/audio/audio-diagnostics.js', './js/audio/audio-webrtc.js',
  './js/scenes/obs-engine.js', './js/scenes/scene-manager.js', './js/scenes/scene-renderer.js', './js/scenes/transitions.js',
  './js/supabase/client.js', './js/supabase/realtime.js', './js/supabase/database.js', './js/supabase/auth.js',
  './js/member/app-membro.js', './js/member/onboarding.js', './js/member/member-audio.js', './js/member/member-scenes.js',
  './js/pastor/app-pastor.js', './js/pastor/pastor-audio.js', './js/pastor/participant-control.js', './js/pastor/pastor-scenes.js', './js/pastor/command-center.js',
  './js/admin/app-admin.js', './js/admin/configuration.js', './js/admin/diagnostics.js',
  './js/pwa/install.js', './js/pwa/wake-lock.js', './js/pwa/offline.js',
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
