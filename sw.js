/* LLANO Discovery — Service Worker
   2026-12-04
   · 네트워크 우선(network-first): 사이트를 고치면 다음 접속에 바로 반영됩니다.
   · 오프라인이거나 끊기면 마지막으로 받아 둔 화면을 보여 줍니다.
   · 안드로이드 크롬 '앱 설치' 조건(오프라인 응답)을 만족시키기 위한 최소 구성입니다.
*/
const VERSION = 'llano-sw-20261210-10';
const CORE = ['/', '/index.html', '/analyzer.html', '/privacy.html', '/manifest.webmanifest'];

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
