/* 라노 그룹 본사 포털 — 서비스 워커 (2026-12-21 · v9 · 🌿 공식 브랜드 & 상표 아카이브 — 라노 공식 마스코트 10종째 카드 추가 · 보호 미리보기 10종 캐시 · 도용 방지 가드) */
/* 이전: (2026-12-18 · v6 · 푸터 사업장 주소 '5층' 통일)
   · 화면 껍데기(HTML·앱 아이콘·매니페스트·대표 이미지)만 캐시해, 오프라인에서도 본사 포털이 열립니다.
   · 3D 투어 영상(.mp4)·공식 대표 명함 파일(/group/assets/card/)·외부 CDN(폰트·유튜브 썸네일)은
     가로막지 않고 브라우저가 직접 받습니다.
   · 지사·파트너 신청(llano-api /lead)은 캐시하지 않고 항상 네트워크로 보냅니다. */
const CACHE = 'llano-group-v9';
const SHELL = [
  '/group/',
  '/group/index.html',
  '/group/manifest.webmanifest',
  '/group/icons/icon-192.png',
  '/group/icons/icon-512.png',
  '/group/icons/icon-192-maskable.png',
  '/group/icons/icon-512-maskable.png',
  '/group/icons/apple-touch-icon.png',
  '/group/assets/hq-golden-720.webp',
  '/group/assets/hq-tour-poster.jpg',
  '/group/assets/card/llano-card-front-1200.webp',
  '/group/assets/card/llano-card-back-1200.webp',
  /* 2026-12-21 📜 공식 브랜드 & 상표 아카이브 — 보호 미리보기 9종(360px · LLANO © 2026 워터마크) */
  '/group/assets/brand/llano-trade-logo.png?v=20261221brand',
  '/group/assets/brand/mys-official-logo.png?v=20261221brand',
  '/group/assets/brand/mys-gold-seal.png?v=20261221brand',
  '/group/assets/brand/mys-seal-hanja.png?v=20261221brand',
  '/group/assets/brand/sage-logo-blue.png?v=20261221brand',
  '/group/assets/brand/sage-logo-gold.png?v=20261221brand',
  '/group/assets/brand/dalkyeol-logo.png?v=20261221brand',
  '/group/assets/brand/mys-sage-seal.png?v=20261221brand',
  '/group/assets/brand/sage-ai-seal.png?v=20261221brand',
  '/group/assets/brand/llano-mascot.png?v=20261221mascot',
  '/assets/llano_trade_logo_alpha.png?v=20261218trade'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      /* 한 장이 없어도 설치가 실패하지 않도록 하나씩 담습니다 */
      return Promise.all(SHELL.map(function(u){
        return c.add(new Request(u, {cache:'reload'})).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  /* 다른 도메인(폰트 CDN·유튜브·llano-api)은 그대로 통과 */
  if (url.origin !== location.origin) return;
  /* 범위 밖(다른 사이트 영역)은 건드리지 않습니다 */
  if (url.pathname.indexOf('/group/') !== 0 && url.pathname !== '/assets/llano_trade_logo_alpha.png?v=20261218trade') return;
  /* 영상·Range 요청은 브라우저가 직접 (끊김 없는 재생) */
  if (/\.(mp4|webm|m4a|mp3)$/i.test(url.pathname) || req.headers.get('range')) return;
  /* 공식 대표 명함 원본(PNG·인쇄용 PDF)·미리보기 파일은 다운로드가 확실히 저장되도록 그대로 통과 */
  if (url.pathname.indexOf('/group/assets/card/') === 0) return;

  var isDoc = (url.pathname === '/group/' || url.pathname === '/group/index.html' || url.pathname === '/group');
  if (req.mode === 'navigate' && isDoc) {
    e.respondWith(
      fetch(req).then(function(r){
        if (r && r.ok && (r.headers.get('content-type') || '').indexOf('text/html') >= 0) {
          var cp = r.clone();
          caches.open(CACHE).then(function(c){ c.put('/group/index.html', cp); });
        }
        return r;
      }).catch(function(){
        return caches.match('/group/index.html').then(function(m){ return m || caches.match('/group/'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(r){
        if (r && r.status === 200 && r.type === 'basic') {
          var cp = r.clone();
          caches.open(CACHE).then(function(c){ c.put(req, cp); });
        }
        return r;
      }).catch(function(){ return hit; });
    })
  );
});
