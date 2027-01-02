/* ══════════════════════════════════════════════════════════════
   라노 AI (LLANO AI) 서비스워커 · 2026-12-26 (v191-1226fix)
   · 2027-01-02 (v196-profile-import) — 「내 정보」 한 화면(이름·전화번호·가입·📥 전화번호 가져오기·생년월일) · transfer.js 계정 없음 안내에 [내 번호·계정 등록하러 가기] 버튼 · app.js?v=196pi · transfer.js?v=196pi
   · 2026-12-26 (v191-1226fix) — QA 3건 수정: 숨은 시트 금지어 '무료' 전면 제거(지갑·패스·번호가입·보관함·B2B) · app.js?v=1226fix
   · 2026-12-24 (v190-wx) — 🌤️ 상단 현지 자동 날씨 배지(local-weather.js·local-weather.css · 독립 파일 · 권한 창 0개 · 위치 저장 0건) · 네트워크 우선 캐시에 추가
   · 2026-12-22 (v189-nokb) — ⌨️ 영상 제작·노래 제작 클릭 시 입력창 자동 포커스(폰 키보드 자동 팝업) 제거
   · 2026-12-22 (v188-6fix) — 🚀 6대 개편: AI 비서 늘 빈 창 시작(이전 대화는 저장된 대화에 보관) · 예시 칩 사업자번호 제거 · SNS 톡 상단 중복 줄 정리(8종 바로가기 한 줄) · 대화방에는 채팅만(부재중/통화는 통화기록에만·전화번호 마스킹) · 내 질문(노란 말풍선) vs AI 답변(민트) 구분 · 검색·입력창 늘 빈칸
   · 2026-12-22 (v186-modernglass) — ✨🎨 상단 바·소리 줄·모드 탭·아이콘 알약 버튼·말풍선 = 모던 화이트 유리 광택(linear-gradient(rgba(255,255,255,.96)→rgba(245,247,249,.94)) + blur(18px) + 안쪽 하이라이트 + 부드러운 그림자, border 0) · 선택 탭 딥 에메랄드 입체 그라데이션(#148A66→#0C5E44)·비선택 순백 · 로고 락업 brightness(.68) contrast(1.25) saturate(1.18) · AI 답변 민트 #E7F7EF·내 질문 #FEE500 유지 · 다크는 기존 다크 바 유지
   · 2026-12-22 (v185-yellowbar) — 💛🎨 상단 메뉴 위 바 = '+ 새 대화' 카톡 옐로우(#FEE500) · 탭은 클린 알약(선택 딥 에메랄드·비선택 순백) · 'AI 비서' 탭·테마 시트·지갑 아이콘 = 라노 공식 마스코트 · 모든 입력창·검색창 placeholder 0건(접힌 입력칸 twin 포함) · 민트 AI 답변·노란 내 질문 유지
   · 2026-12-21 (v184-skyglass) — 🩵🎨 상단 메뉴 위 바 = 에어리 스카이 글래스(상단바·소리줄·모드탭 한 덩어리, 탭은 클린 알약 — 선택 딥 에메랄드+순백, 비선택 순백·테두리 0) · AI 답변 말풍선 = 라노 민트 에메랄드(테두리 0, 카톡 말풍선 형태 유지) · 내 질문 노란색 유지 · 다크는 다크 상단바+형광 에메랄드 선택 탭 유지
   · 2026-12-21 (v182-mascot) — 🌿 라노 공식 마스코트 적용: 첫 화면 인사 옆 마스코트(눈 깜빡임 투명 WebP·숨쉬기·첫 등장/클릭 통통 바운스) + 말풍선 AI 비서 아바타 마스코트 교체
   · 2026-12-20 (v180-lock) — 🔒 유료 OpenAI 잠금 대응: 이미지·음성 요청에 uid, 음성 SDP 중계에 uid 를 함께 보냅니다
   · 2026-12-20 (v179-ref) — 🔗 지인 초대(?ref=LA-XXXXX) · 이용권 지갑 공유 바(링크 복사·카톡 공유) · 결제창 10% 할인 배지 · 첫 코드 등록 10% 추가 적립
   · 2026-12-19 (v178-appdownload) — 📲 홈페이지 「안드로이드 앱 다운로드」 버튼 · 공식 트레이드 로고 아이콘 통일(manifest·파비콘·설치 시트) · /ai/download/ APK 는 서비스워커 캐시를 거치지 않음
   · 2026-12-19 (v177-toponly) — 🎨 상단 헤더만 딥 그린 · 그 아래(소리 줄·모드 탭·대화 화면·입력바)는 밝은 무채색 유지 / ☰ 서랍 맨 위 「내 정보」 · SNS 친구 맨 위 「내 프로필」에 내 사진
   · 2026-12-19 (v176-tapinput) — 👆 입력창은 눌렀을 때만 열림: 메인 입력란·SNS 입력/검색·서랍 검색·모달 칸 전부 기본 접힘 + 자동 포커스 제거
   · 2026-12-18 (v175-paymsg) — 🎟️ 결제 수단 클릭 후 지갑 재조회가 결제 안내 문구(#crMsg)를 지우던 문제 수정
   · 2026-12-18 (v174-callchat) — 💬 화상·전화 입력창 접힘: 통화 중 채팅 입력칸은 [💬 채팅]을 눌렀을 때만 · 전화 걸기 창 검색칸은 🔍를 눌렀을 때만(자동 포커스·키보드 제거)
   · 2026-12-18 (v173-polish) — 메인 하단 안내문 박스 제거 · 통화기록 중복 검색창 정리(상단 통합 검색 하나) · 서랍 크레딧 카드 문구 축약
   · 2026-12-18 (v172-kakao) — 카톡 벤치마킹 시안 접목(상단 3아이콘·접이식 🎵·4×2 검색·서랍 5×2·통화기록 필터·자동팝업 끄기)
   · 2026-12-18 (v171-noinputph) — 🧹 메인 입력창 placeholder 완전 제거(27개국) · 입력창 아래 작은 안내·면책·표장 2줄 제거
   · 2026-12-18 (v170-headercolor) — 🎨 상단 로고 바·메뉴창 상단 헤더 = 딥 포레스트 그린 배색(로고 선명) · 골드 실선 · ☰·⋯·× 유리 버튼
   · 2026-12-18 (v169-pass9900) — 💳 결제창 기본 선택·첫 칸 = 👑 월 9,900원 무제한 토탈 패스(추천) · 3종 가격/상품 링크 그대로
   · 2026-12-18 (v164-logo2) — 🎨 상단 로고 = 설치 배너 원본(나뭇잎 원형 L + LLANO + Global Open Talk) · 왼쪽 메뉴 영문 LLANO · 코인 추천 칩 제거 · 패스 쿠폰
   · 2026-12-18 (v162-priceuid) — 🎟️ 이용권 가격 4,900원 · 100회권 12,900원 추가 · 스마트스토어 상품 페이지 직결 · 음성 생성에 계정 uid 전달
   · 화면(HTML)과 핵심 CSS·JS 는 **네트워크 우선** — 새 배포가 폰에서 바로 보입니다.
     (온라인일 때는 항상 서버의 최신 파일을 받아 캐시를 갱신하고,
      오프라인·통신 실패일 때만 캐시를 씁니다. 구버전이 화면에 남지 않습니다.)
   · 이미지·음악·아이콘 같은 정적 파일만 캐시 우선(빠른 열림).
   · 대화·사주·시세(다른 도메인 API)는 절대 캐시하지 않습니다.
   · 새 버전을 올리면 VERSION 을 올려 주세요.
   · 2026-12-16 (#76862) — 🔔 push: 라노가 닫혀 있어도 착신 알림(받기·거절)
   · 2026-12-17 (#77288·#77311·#77324) — 🖼️ 얼굴 사진 · ➕ 초대 · 아이콘 위주 상단
   · 2026-12-17 (#77401) — 🎵 음악 오탐 차단 수정 · 장르별 채널 40개
   · 2026-12-17 (#77520) — 📹 화상·전화 탭 = 대상자 선택 창 · 친구 0명 빈 목록에 [＋ 친구 추가]·[📱 연락처] 버튼
   · 2026-12-17 (#77402) — 📞 전화기 버튼 = 바로 일반전화 · ☎ 키패드 · 🎙 음성→검색란 자동 검색 · 🏷️ 라노 (LLANO)
   · 2026-12-17 (v161-useronly) — 🔒 관리자 모드 제거(사용자 모드만) · ☑️ 기록 선택 삭제 · 🪙 코인·주식 제거 · 👋 첫 방문 팝업 1회만
   ══════════════════════════════════════════════════════════════ */
const VERSION = 'llano-ai-v196-profile-import';
const API_BASE = 'https://llano-api.djh22321.workers.dev';
const CORE = [
  '/ai/',
  '/ai/index.html',
  '/ai/app.css?v=20261222sixfix',
  '/ai/network.js?v=192',
  '/ai/transfer.js?v=196pi',
  '/ai/app.js?v=196pi',
  '/ai/b2b-contract.html',
  '/llano-app-download.js',
  '/ai/mascot/llano_mascot.webp',
  '/ai/mascot/llano_mascot.png',
  '/ai/i18n27.js?v=20261218o',
  '/ai/i18n27_wallet.js?v=1',
  '/ai/i18n27_cam.js?v=1',
  '/ai/i18n27_geo.js?v=4',
  '/ai/geo-share.js?v=192',
  '/ai/vendor/leaflet.js?v=1',
  '/ai/vendor/leaflet.css?v=1',
  '/ai/music.css?v=4',
  '/ai/music.js?v=8',
  '/ai/i18n27_music.js?v=3',
  '/ai/build-sim.js?v=192',
  '/ai/local-weather.css?v=20261224',
  '/ai/local-weather.js?v=20261224',
  '/ai/manifest.webmanifest',
  '/ai/icon-mobius-white.png',
  '/ai/icon-mobius-white-192.png',
  '/ai/icon-mobius-white-maskable.png',
  '/ai/icon-mobius-dark.png',
  '/ai/logo-mark-white.png',
  '/ai/logo-mark-dark.png',
  '/ai/apple-touch-icon-mobius.png',
  '/ai/favicon-mobius.png',
  '/ai/og-llano-one.png?v=20261218trade',
  '/ai/llano_trade_logo.png?v=20261218trade',
  '/ai/llano_trade_logo_alpha.png?v=20261218trade',
  '/ai/llano_trade_logo_mark.png?v=20261218trade',
  '/ai/banner-global-talk.png?v=20261216gold',
  '/ai/logo-global-open-talk.png?v=20261216cream',
  '/ai/logo-global-open-talk-dark.png?v=20261216cream',
  '/ai/logo-llano-one.png?v=20261216tm',
  '/ai/logo-leaf-l.png?v=20261216talk',
  '/ai/logo-word-llano.png?v=20261218o',
  '/ai/logo-header-lockup.png?v=20261218o',
  '/ai/logo-header-lockup-dark.png?v=20261218o',
  '/ai/logo-word-llano-one.png?v=20261216talk',
  '/ai/bg-prairie.jpg?v=20261215mongolia',
  '/ai/bg-prairie-vivid.jpg?v=20261215vivid',
  '/ai/install-qr.png'
];

/* 네트워크 우선 대상 — 화면·핵심 스타일·핵심 스크립트
   (이 파일들이 캐시 우선이면 폰에서 어제 화면이 계속 떠서 배율·레이아웃 수정이 안 보입니다) */
const NET_FIRST_RE = /^\/ai\/(?:(?:index\.html)?|(?:network|app|music|i18n27|i18n27_wallet|i18n27_cam|i18n27_geo|i18n27_music|geo-share|build-sim|local-weather)\.(?:css|js))$/;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.all(CORE.map((u) => {
        const job = c.add(new Request(u, { cache: 'reload' }));
        return /^\/ai\/(index\.html|.*\.(js|css)(\?|$))/.test(u) ? job : job.catch(() => null);
      })).then(() => self.skipWaiting())
    )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('llano-ai-v') && k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* 네트워크 우선: 성공하면 캐시를 새 파일로 갱신, 실패할 때만 캐시 사용 */
async function networkFirst(req, cacheKey) {
  const c = await caches.open(VERSION).catch(() => null);
  if (!c) return fetch(req);
  const key = cacheKey || req;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const fresh = await fetch(req, {signal:controller.signal});
    if (fresh.status >= 500) return (await c.match(key)) || fresh;
    clearTimeout(timer);
    if (fresh.status === 200 && !/no-store/i.test(fresh.headers.get('Cache-Control') || ''))
      await c.put(key, fresh.clone()).catch(() => {});
    return fresh;
  } catch (err) {
    const hit = (await c.match(key)) || (await c.match(req, { ignoreSearch: true }));
    return hit || Response.error();
  } finally { clearTimeout(timer); }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  /* 다른 도메인(llano-api 등)은 그대로 네트워크로 — 시세·대화는 캐시 금지 */
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('Range')) return;
  if (url.pathname === '/llano-app-download.js') return e.respondWith(networkFirst(req));
  if (url.pathname.indexOf('/ai/') !== 0) return;
  /* 🎵 음원(/ai/audio/*.m4a)은 Range 스트리밍 — 큰 파일이라 캐시에 넣지 않고 브라우저에 맡깁니다 */
  if (url.pathname.indexOf('/ai/audio/') === 0) return;
  /* 📲 2026-12-19 (v178-appdownload) — 앱 설치 파일(/ai/download/*.apk)은 캐시를 거치지 않고 그대로 내려받습니다.
     (내려받기 요청이 navigate 로 들어와 networkFirst 가 '/ai/index.html' 캐시를 APK 로 덮어쓰는 것 방지) */
  if (url.pathname.indexOf('/ai/download/') === 0) return;

  /* 화면 이동은 네트워크 우선(새 배포가 바로 반영), 실패하면 캐시 */
  if (req.mode === 'navigate') {
    if (/^\/ai\/(index\.html)?$/.test(url.pathname)) e.respondWith(networkFirst(req, '/ai/index.html'));
    else if (/^\/ai\/b2b-contract(\.html)?$/.test(url.pathname)) e.respondWith(networkFirst(req, '/ai/b2b-contract.html'));
    return;
  }

  /* 화면·핵심 CSS/JS 도 네트워크 우선 */
  if (!/\.(?:css|js|webmanifest|png|jpe?g|webp|svg|ico|woff2?|gif)$/i.test(url.pathname)) return;
  if (NET_FIRST_RE.test(url.pathname)) {
    e.respondWith(networkFirst(req));
    return;
  }

  /* 그 밖의 정적 파일(이미지·폰트 등)은 캐시 우선 + 뒤에서 조용히 갱신 */
  e.respondWith((async () => {
    const c = await caches.open(VERSION).catch(() => null);
  if (!c) return fetch(req);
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

/* ══════════════════════════════════════════════════════════════
   🔔 2026-12-16 (#76862) — 라노가 닫혀 있어도 뜨는 착신 알림
   · 서버(/ai/call/signal kind='ring')가 Web Push 로 보낸 내용을 받아
     안드로이드 알림창에 [받기]/[거절] 버튼과 함께 띄웁니다.
   · 알림을 누르면 /ai/?callroom=<방>&callauto=1 로 라노를 엽니다.
   ══════════════════════════════════════════════════════════════ */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = (e.data && e.data.json) ? (e.data.json() || {}) : {}; } catch (err) { d = {}; }
  /* 2026-12-17 (#fixall) — 💬 새 메시지 알림(t='msg')은 전화 벨과 다르게 조용히 뜨고, 누르면 대화방으로 */
  if (d.t === 'msg') {
    const mroom = d.room || '';
    const murl = d.url || ('/ai/?room=' + encodeURIComponent(mroom) + '&snsshow=1');
    e.waitUntil(self.registration.showNotification(d.title || '💬 새 메시지', {
      body: d.body || '새 메시지가 왔습니다',
      tag: d.tag || ('llano-msg-' + mroom),
      renotify: true,
      requireInteraction: false,
      silent: false,
      vibrate: [80, 60, 80],
      icon: '/ai/icon-mobius-white-192.png',
      badge: '/ai/icon-mobius-white-192.png',
      timestamp: d.at || Date.now(),
      data: { url: murl, room: mroom, name: d.name || '', type: 'msg' }
    }).catch(() => {}));
    return;
  }
  const title = d.title || '📞 라노 전화';
  const body = d.body || '전화가 왔습니다 — 눌러서 받으세요';
  const room = d.room || '';
  const url = d.url || ('/ai/' + (room ? ('?callroom=' + encodeURIComponent(room) + '&callauto=1') : ''));
  e.waitUntil(self.registration.showNotification(title, {
    body: body,
    tag: d.tag || 'llano-call',
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [400, 200, 400, 1000],
    icon: '/ai/icon-mobius-white-192.png',
    badge: '/ai/icon-mobius-white-192.png',
    timestamp: d.at || Date.now(),
    data: { url: url, room: room, name: d.name || '', media: d.media || 'audio', action: 'open', me: d.me || '', from: d.from || '', pid: d.pid || '' },
    actions: [
      { action: 'accept', title: '📞 받기' },
      { action: 'decline', title: '🔇 거절' }
    ]
  }).catch(() => {}));
});

self.addEventListener('notificationclick', (e) => {
  const note = e.notification;
  const d = (note && note.data) || {};
  const act = e.action || 'open';
  try { note.close(); } catch (err) { }
  if (act === 'decline') {
    /* 2026-12-17 (#fixall) — 알림의 [🔇 거절]을 실제로 발신자에게 전달합니다.
       (예전에는 아무것도 하지 않아 발신자는 32초 내내 벨이 울렸습니다) */
    e.waitUntil((async () => {
      try {
        const to = d.pid || d.from || '';
        if (to && d.me) {
          await fetch(API_BASE + '/ai/call/signal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'send', room: d.room || ('dm-' + d.me), me: d.me, to: to, kind: 'rej', data: {} })
          });
        }
      } catch (err) { }
      try {
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (let i = 0; i < wins.length; i++) {
          try { wins[i].postMessage({ t: 'call-rej', room: d.room || '' }); } catch (err2) { }
        }
      } catch (err3) { }
    })());
    return;
  }
  const target = d.url || '/ai/';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (let i = 0; i < wins.length; i++) {
      const c = wins[i];
      if (c.url && c.url.indexOf('/ai/') >= 0) {
        /* 창에 먼저 알려 주고(포커스가 막히는 환경도 있음) 그다음 앞으로 가져옵니다 */
        try {
          if (d.type === 'msg') c.postMessage({ t: 'sns-open', room: d.room || '' });
          else c.postMessage({ t: 'call-notify', action: act, room: d.room || '', name: d.name || '', media: d.media || 'audio' });
        } catch (err0) { }
        try { await c.focus(); } catch (err1) { }
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
