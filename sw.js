/* LLANO Discovery — Service Worker
   2026-12-04
   · 네트워크 우선(network-first): 사이트를 고치면 다음 접속에 바로 반영됩니다.
   · 오프라인이거나 끊기면 마지막으로 받아 둔 화면을 보여 줍니다.
   · 안드로이드 크롬 '앱 설치' 조건(오프라인 응답)을 만족시키기 위한 최소 구성입니다.
*/
const VERSION = 'llano-sw-20261216-morning-auction3';
const CORE = [
  '/', '/index.html', '/analyzer.html', '/privacy.html', '/manifest.webmanifest',
  /* 2026-12-12 : 누끼 홀로그램 실장(부르기 버튼·투명 WebM·얼굴) — 첫 화면 인사가 바로 뜨도록 미리 받아 둡니다.
     (영상 .mp4 는 아래 fetch 규칙에서 캐시하지 않고 매번 네트워크에서 받습니다) */
  '/studio/studio.css?v=20261212quiet',
  '/studio/studio.js?v=20261212quiet',
  '/studio/img/cut_male.webm',
  '/studio/img/cut_female.webm',
  '/studio/img/cut_male.png',
  '/studio/img/cut_female.png',
  '/studio/img/face_male.jpg',
  '/studio/img/face_female.jpg',
  '/studio/assets/llano_leaf_lockup.png?v=20261215leaf2',
  '/studio/assets/llano_leaf_mark.png?v=20261215leaf2'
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
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// 같은 출처의 GET 요청만 다룹니다. (외부 CDN·공공 API 는 손대지 않음)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.mp4') || url.pathname.endsWith('.wav') || url.pathname.endsWith('.mp3')) return;

  e.respondWith(
    (async () => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      } catch (err) {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const shell = (await caches.match('/index.html')) || (await caches.match('/'));
          if (shell) return shell;
        }
        throw err;
      }
    })()
  );
});
