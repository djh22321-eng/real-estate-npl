/* 라노 CEO 관제실 — 서비스 워커
   · 화면 껍데기(HTML·아이콘·매니페스트)만 캐시해 오프라인에서도 열립니다.
   · 세 사업의 실시간 데이터(llano-api)는 캐시하지 않고 항상 네트워크에서 새로 받습니다.
     잠금 전·후 개인정보가 캐시에 남지 않게 하기 위해서입니다. */
const CACHE = 'llano-ceo-v1';
const SHELL = [
  '/ceo/',
  '/ceo/index.html',
  '/ceo/manifest.webmanifest',
  '/ceo/icons/icon-192.png',
  '/ceo/icons/icon-512.png',
  '/ceo/icons/icon-192-maskable.png',
  '/ceo/icons/icon-512-maskable.png',
  '/ceo/icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* 다른 출처(llano-api 등)는 손대지 않습니다 — 항상 실시간 네트워크 */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/ceo/') !== 0) return;

  const isDoc = req.mode === 'navigate' || url.pathname === '/ceo/' || /\.html$/.test(url.pathname);

  if (isDoc) {
    /* 화면은 네트워크 우선, 끊기면 마지막 껍데기로 */
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const cp = res.clone();
            caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('/ceo/index.html')).then((m) => m || caches.match('/ceo/')))
    );
    return;
  }

  /* 정적 자산은 캐시 우선 */
  e.respondWith(
    caches.match(req).then((m) => m || fetch(req).then((res) => {
      if (res && res.ok) {
        const cp = res.clone();
        caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
      }
      return res;
    }).catch(() => m))
  );
});
