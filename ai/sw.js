/* ══════════════════════════════════════════════════════════════
   라노 AI (LLANO AI) 서비스워커 · 2026-12-13
   · 껍데기(HTML·CSS·JS·아이콘)는 캐시 우선 → 폰에서 즉시 열립니다.
   · 대화·사주·시세(다른 도메인 API)는 절대 캐시하지 않습니다.
   · 새 버전을 올리면 VERSION 을 올려 주세요.
   ══════════════════════════════════════════════════════════════ */
const VERSION = 'llano-ai-v123-morebtn';
const CORE = [
  '/ai/',
  '/ai/index.html',
  '/ai/app.css?v=20261216morebtn',
  '/ai/app.js?v=20261216hero',
  '/ai/i18n27.js?v=20261216tm',
  '/ai/i18n27_wallet.js?v=1',
  '/ai/i18n27_cam.js?v=1',
  '/ai/i18n27_geo.js?v=4',
  '/ai/geo-share.js?v=3',
  '/ai/vendor/leaflet.js?v=1',
  '/ai/vendor/leaflet.css?v=1',
  '/ai/music.css?v=1',
  '/ai/music.js?v=1',
  '/ai/i18n27_music.js?v=1',
  '/ai/build-sim.js?v=5',
  '/ai/manifest.webmanifest',
  '/ai/icon-mobius-white.png',
  '/ai/icon-mobius-white-192.png',
  '/ai/icon-mobius-white-maskable.png',
  '/ai/icon-mobius-dark.png',
  '/ai/logo-mark-white.png',
  '/ai/logo-mark-dark.png',
  '/ai/apple-touch-icon-mobius.png',
  '/ai/favicon-mobius.png',
  '/ai/og-llano-one.png?v=20261216gold',
  '/ai/banner-global-talk.png?v=20261216gold',
  '/ai/logo-global-open-talk.png?v=20261216cream',
  '/ai/logo-global-open-talk-dark.png?v=20261216cream',
  '/ai/logo-llano-one.png?v=20261216tm',
  '/ai/logo-leaf-l.png?v=20261216talk',
  '/ai/logo-word-llano-one.png?v=20261216talk',
  '/ai/bg-prairie.jpg?v=20261215mongolia',
  '/ai/bg-prairie-vivid.jpg?v=20261215vivid',
  '/ai/install-qr.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  /* 다른 도메인(llano-api 등)은 그대로 네트워크로 — 시세·대화는 캐시 금지 */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/ai/') !== 0) return;
  /* 🎵 음원(/ai/audio/*.m4a)은 Range 스트리밍 — 큰 파일이라 캐시에 넣지 않고 브라우저에 맡깁니다 */
  if (url.pathname.indexOf('/ai/audio/') === 0) return;

  /* 화면 이동은 네트워크 우선(새 배포가 바로 반영), 실패하면 캐시 */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(VERSION);
        c.put('/ai/index.html', fresh.clone()).catch(() => {});
        return fresh;
      } catch (err) {
        const c = await caches.open(VERSION);
        return (await c.match('/ai/index.html')) || (await c.match('/ai/')) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req);
    if (hit) {
      fetch(req).then((r) => { if (r && r.ok) c.put(req, r.clone()).catch(() => {}); }).catch(() => {});
      return hit;
    }
    try {
      const r = await fetch(req);
      if (r && r.ok) c.put(req, r.clone()).catch(() => {});
      return r;
    } catch (err) {
      return Response.error();
    }
  })());
});
