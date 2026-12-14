// LinguaQuiz iPadOS PWA Service Worker (100% Offline Cache-First + Safari MP3 Range Support)

const CACHE_NAME = 'linguaquiz-ipad-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './data/seed_bundle.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './audio/listening/en_b2_1.mp3',
  './audio/listening/en_b2_2.mp3',
  './audio/listening/fr_b1_1.mp3',
  './audio/listening/fr_b1_2.mp3',
  './audio/listening/es_c1_1.mp3',
  './audio/listening/nl_c1_1.mp3',
  './js/local_db.js',
  './js/local_engine.js',
  './js/api.js',
  './js/app.js',
  './js/audio.js',
  './js/accent_bar.js',
  './js/command_palette.js',
  './js/grading.js',
  './js/i18n.js',
  './js/icons.js',
  './js/richtext.js',
  './js/views/dashboard.js',
  './js/views/library.js',
  './js/views/set_detail.js',
  './js/views/editor.js',
  './js/views/importer.js',
  './js/views/settings.js',
  './js/views/diagnostic.js',
  './js/views/listening.js',
  './js/views/b2_hub.js',
  './js/views/delf_hub.js',
  './js/views/dele_hub.js',
  './js/views/cnavt_hub.js',
  './js/modes/flashcards.js',
  './js/modes/learn.js',
  './js/modes/write_spell.js',
  './js/modes/test.js',
  './js/modes/games.js',
  './js/modes/diagram_study.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Safari/iPadOS requires HTTP 206 Partial Content for <audio> scrubbing from CacheStorage
async function serveWithRangeSupport(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return cachedResponse;

  const buf = await cachedResponse.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) return cachedResponse;

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (start >= total || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  }

  const slice = buf.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(slice.byteLength),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) {
        if (url.pathname.endsWith('.mp3') && req.headers.has('range')) {
          return serveWithRangeSupport(req, cached);
        }
        return cached;
      }

      try {
        const net = await fetch(req);
        if (net && net.ok && net.status === 200) {
          cache.put(req, net.clone());
        }
        return net;
      } catch (_) {
        if (req.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503 });
      }
    })()
  );
});
