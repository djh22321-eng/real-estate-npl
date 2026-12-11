/* 라노 CEO 관제실 — 서비스 워커 (v14 · 2026-12-11 🔍 화면 확대 + 두 손가락 핀치 줌 직접 구현(55~220%) + v12 메뉴판·글씨·그래프 크게·진하게 + 그래프 모션 그래픽)
   · 화면 껍데기(HTML·아이콘·명함 로고·매니페스트)만 캐시해 오프라인에서도 열립니다.
   · 세 사업의 실시간 데이터(llano-api)는 캐시하지 않고 항상 네트워크에서 새로 받습니다.
     잠금 전·후 개인정보가 캐시에 남지 않게 하기 위해서입니다.
   · 드라이브 뮤직(/ceo/audio/*.mp3)은 서비스 워커가 가로막지 않고 브라우저가 직접 받습니다.
     (음원은 Range 요청으로 조금씩 받아야 차량 블루투스에서도 끊김 없이 재생됩니다) */
const CACHE = 'llano-ceo-v14';
const SHELL = [
  '/ceo/',
  '/ceo/index.html',
  '/ceo/manifest.webmanifest',
  '/ceo/icons/icon-192.png',
  '/ceo/icons/icon-512.png',
  '/ceo/icons/icon-192-maskable.png',
  '/ceo/icons/icon-512-maskable.png',
  '/ceo/icons/apple-touch-icon.png',
  '/ceo/icons/card-logo.png',
  /* 2026-12-10 관제실 전용 아이콘 — 매니페스트가 ?v=6 으로 받아갑니다 */
  '/ceo/icons/icon-192.png?v=6',
  '/ceo/icons/icon-512.png?v=6',
  '/ceo/icons/icon-192-maskable.png?v=6',
  '/ceo/icons/icon-512-maskable.png?v=6',
  '/ceo/icons/apple-touch-icon.png?v=6',
  /* 2026-12-10 3안 — 위성 관제센터 무대 이미지 (첫 화면 배경·무대·잠금화면) */
  '/ceo/d3assets/controlroom_hero.jpg?v=10',
  '/ceo/d3assets/controlroom_bg.jpg?v=10',
  '/ceo/d3assets/controlroom_stage.jpg?v=10'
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

  /* 음원은 캐시하지 않고 브라우저 기본 스트리밍(Range)에 맡깁니다 */
  if (url.pathname.indexOf('/ceo/audio/') === 0) return;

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
