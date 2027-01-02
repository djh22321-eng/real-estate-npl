/* LLANO Discovery — Service Worker
   2026-12-04
   · 네트워크 우선(network-first): 사이트를 고치면 다음 접속에 바로 반영됩니다.
   · 오프라인이거나 끊기면 마지막으로 받아 둔 화면을 보여 줍니다.
   · 안드로이드 크롬 '앱 설치' 조건(오프라인 응답)을 만족시키기 위한 최소 구성입니다.
*/
/* 2026-12-17 — 화면을 덮던 누끼 아바타 '실장'(studio/) 을 내리면서, 미리 받아 두던
   아바타 영상·얼굴(약 1.1MB)도 캐시 목록에서 뺐습니다. 첫 설치·오프라인 준비가 그만큼 가볍습니다.
   (AI 안내는 글 Q&A 위젯 src/llano_voice_assistant.js — 필요할 때 네트워크에서 바로 받습니다) */
const VERSION = 'llano-sw-20270102-morning-auction60';
const CORE = [
  '/', '/index.html', '/analyzer.html', '/privacy.html', '/manifest.webmanifest',
  '/src/llano_voice_assistant.js?v=20261229voice',
  '/src/llano_voice_assistant.css?v=20261221mascot'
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
      await Promise.all(keys.filter((k) => k.startsWith('llano-sw-') && k !== VERSION).map((k) => caches.delete(k)));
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
  if (!CORE.some(path => path.split('?')[0] === url.pathname) && !/\.(css|js|woff2?|png|svg|webp|ico|jpe?g)$/i.test(url.pathname)) return;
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
        const hit = await (await caches.open(VERSION)).match(req, { ignoreSearch: req.mode === 'navigate' });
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
