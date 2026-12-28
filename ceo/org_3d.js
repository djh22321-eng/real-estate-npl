/* ═══════════════════════════════════════════════════════════════════
   🏢 라노 그룹 — 3D 입체 명함 로고 · 24시간 AI 조직도 · 공익 기부 나눔 원장
   독립 모듈 (2026-12-13). ceo/index.html 은 이 파일을 불러오기만 합니다.

   · 3D 로고: 공식 트레이드 로고(assets/llano_trade_logo_alpha.png?v=20261218trade)를 마스크로 쓰고
     3D CSS 압출 레이어 + 금속 그라데이션 + 광택 스윕으로 입체 회전.
     (Canvas/WebGL 없이도 브라우저의 진짜 3D 변환으로 돌아갑니다)
   · 조직도: 임동호 대표님(CEO) → 자연(총괄 비서실장) → 7개 전담 사업부
   · 이름표: 2026-12-13 부서 팀장 7명 + 직원 14명 전면 교체
     (명운사주 AI 상담사 10인 · 비서 이름과 한 명도 겹치지 않는 새 이름)
   · 부서 카드를 누르면 ① 임무 규칙(실제 등록된 자동 실행 주기)
     ② 최근 실제 업무 기록 ③ 공익 기부 적립 내역이 열립니다.
   · 정직 원칙: 업무 기록은 실제로 끝난 일만, 기부 적립은 실제 승인 매출만
     기준으로 계산합니다. 매출이 0원이면 적립도 0원으로 그대로 보입니다.
     실제 기부 집행은 대표님 승인 전에는 절대 일어나지 않습니다.
   ═══════════════════════════════════════════════════════════════════ */
(function(){
  "use strict";

  if (window.ORG) return;

  var LOGO_SVG = "../assets/llano_trade_logo_alpha.png?v=20261218trade";
  var RATE = 0.01;                       /* 부서 수익의 1%를 나눔 적립 */
  var MONTH = (function(){
    try {
      var s = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Seoul', year:'numeric', month:'2-digit' })
        .format(new Date());            /* 예: 2026-12 */
      return s;
    } catch (e) { return ''; }
  })();

  /* ── 실제 매출 (index.html drawSites 가 넘겨줍니다) ── */
  var REV = { ok:false, at:null, llano:0, saju:0, shop:0, monthNet:0, today:0 };

  /* ── 부서 자료 ─────────────────────────────────────────────────────
     rules : 실제로 등록되어 도는 자동 실행 주기 (scheduled-actions 와 같은 값)
     logs  : 실제로 끝난 업무만. 지어낸 기록 금지.
     ──────────────────────────────────────────────────────────────── */
  var DEPTS = [
    {
      id:'re', em:'🏠', name:'부동산·NPL 사업부', en:'REAL ESTATE · NPL',
      lead:'서진', role:'사업부 팀장', tone:'#0E86C8', rev:'llano', state:'live',
      say:'부동산 엔피엘 사업부', voice:'m',
      mission:'서울·인천·경기 저평가·경매·NPL 탐색 · 권리분석 리포트 · 토지·세금 기장',
      scene:'./assets/dept/re.webp', vid:'./assets/dept/re.mp4',
      crew:[
        { n:'서진', r:'사업부 팀장', lead:1, x:60, y:40 },
        { n:'민우', r:'권리분석', x:79, y:30 },
        { n:'나경', r:'실거래·시세' }
      ],
      links:[
        { ic:'🎬', label:'부동산 시스템 가이드 영상 보기', short:'부동산 시스템 영상 보기',
          note:'구축 · 데이터 · 구동방식 · 향후 업그레이드 (2분 9초 · HD)',
          kind:'video', href:'./assets/video/llano_re_guide_20261214.mp4',
          poster:'./assets/video/llano_re_guide_20261214_poster.jpg' },
        { ic:'↗', label:'라노 부동산 바로 열기',
          note:'주소 한 줄 권리분석 · 5종 계산 · 세금 기장', href:'https://llano.co.kr' }
      ],
      rules:[
        { when:'매일 09:30 · 18:30', at:[[9,30],[18,30]], what:'수도권 저평가·경매·공매·NPL 매물 탐색 → 투자금·예상수익률·보수적 마지노선 입찰가 계산', note:'등록된 예약 실행 · 결과는 부서 노트에 기록' },
        { when:'주소 1건', at:null, what:'주소만 넣으면 권리분석·실거래·위성 줌인 A4 리포트', note:'llano.co.kr 원클릭 조회' }
      ],
      logs:[
        { d:'2026-12-13', t:'09:30 회차 자동 탐색 완료', n:'수도권 물건 조사 실행·기록 (다음 회차 18:30)' },
        { d:'2026-12-12', t:'오전 수도권 저평가·경매·NPL 물건 조사 → 프로그램 반영', n:'12-10·12-11 오전·저녁 회차도 같은 방식으로 3건씩 조사' },
        { d:'2026-12-11', t:'리포트 ⑤ 「낙찰 후 실질 추가 부담금」 라이브', n:'입찰가 시뮬레이터 · 말소기준권리 소멸/인수 분리 · 7개 항목 · 세율 1.1·4.6·8%' },
        { d:'2026-12-10', t:'세금 자동 기장(llano.co.kr/#taxbook) 공개', n:'간편장부 · 엑셀 붙여넣기 · 예상 세액 · PDF/CSV 출력' },
        { d:'2026-12-05', t:'나주 회진리56 권리분석 오매칭 오류 규명 · 긴급 가드 배포', n:'다른 필지가 섞여 나오던 오류 차단' }
      ]
    },
    {
      id:'sage', em:'🔮', name:'세이지(SAGE) 사주 사업부', en:'SAJU · SAGE',
      lead:'세영', role:'사업부 팀장', tone:'#B45309', rev:'saju', state:'live',
      say:'세이지 사주 사업부', voice:'f',
      mission:'명운사주 · 달결(한/일) 24시간 상담 · 5분 예약 알림 · 고전 명리 엔진 · 10인 AI 상담사',
      scene:'./assets/dept/sage.webp', vid:'./assets/dept/sage.mp4',
      crew:[
        { n:'세영', r:'사업부 팀장', lead:1, x:49, y:29 },
        { n:'다희', r:'명리 상담', x:24, y:56 },
        { n:'현우', r:'예약·CS', x:72, y:50 }
      ],
      rules:[
        { when:'5분마다', at:null, intv:5, what:'명운사주 1:1 상담 예약 접수 감지 → 즉시 보고', note:'새 예약이 없으면 조용히 지나갑니다' },
        { when:'24시간 상시', at:null, what:'AI 음성·문자 상담 (오행·8글자·12운성·대운/세운)', note:'명운사주 · 달결 한/일' },
        { when:'매일 10:00 · 16:00', at:[[10,0],[16,0]], what:'신규 문의·예약 대기 점검', note:'비서실장 승인 카드로 보고' }
      ],
      logs:[
        { d:'2026-12-13', t:'세이지(SAGE) 3D 두뇌 — 미니앱 등록 + sage-brain.pages.dev 라이브', n:'명운사주 「🧠 세이지」 · 달결 「세이지 / セージ」 연결' },
        { d:'2026-12-13', t:'상담실 두뇌 HUD 연결', n:'선생님이 말할 때 2~3배 속도로 회전' },
        { d:'2026-12-13', t:'12:25 예약 알림 5분 점검 회차 실행', n:'새 예약 없음' },
        { d:'2026-12-11', t:'명리 실전강의 216/216편(102.5시간) · 지식카드 198장 배포', n:'6대 고전 · 12감별 체계 · 진태양시 경도 보정' },
        { d:'2026-12-11', t:'10인 AI 상담사 + 전용 풀스크린 상담창', n:'시간권 쿠폰 5분 4,600원 · 3장 12,000원 · 5장 19,000원' }
      ]
    },
    {
      id:'market', em:'🛒', name:'라노마켓 커머스 사업부', en:'LLANO MARKET',
      lead:'수민', role:'사업부 팀장', tone:'#EA580C', rev:'shop', state:'live',
      say:'라노마켓 커머스 사업부', voice:'f',
      mission:'오너클랜 실상품 소싱 · 주문·송장 · 10·16시 AI CS · 상품 진열',
      scene:'./assets/dept/market.webp', vid:'./assets/dept/market.mp4',
      links:[
        { ic:'🎬', label:'라노마켓 운영방안 가이드 영상 보기',
          note:'구축 · 운영 · 향후방안 (1분 55초 · 풀HD)', kind:'video',
          href:'./assets/video/llanomarket_guide_20261214.mp4',
          poster:'./assets/video/llanomarket_guide_20261214_poster.jpg' },
        { ic:'↗', label:'라노마켓 바로 열기',
          note:'24시간 AI 쇼핑몰 · llanomarket.com', href:'https://llanomarket.com' }
      ],
      crew:[
        { n:'수민', r:'사업부 팀장', lead:1, x:41, y:33 },
        { n:'보라', r:'상품 소싱', x:17, y:60 },
        { n:'지훈', r:'주문·송장', x:62, y:35 }
      ],
      rules:[
        { when:'24시간 상시', at:null, what:'주문 접수 → 오너클랜 발주·송장 · 24시간 AI 쇼핑 비서 응대', note:'llanomarket.com' },
        { when:'매일 19:00', at:[[19,0]], what:'퇴근·저녁 쇼핑 타깃 크로스 마케팅 회차', note:'홍보부와 함께 발행' },
        { when:'매일 10:00 · 16:00', at:[[10,0],[16,0]], what:'신규 주문·문의 점검 (비서실장 보고)', note:'' }
      ],
      logs:[
        { d:'2026-12-11', t:'공개 상품 42종 진열', n:'겨울·연말 20~40대 여성 신상품 18종 추가 · 평균 예상 마진 41.8% · 「무료」 0건' },
        { d:'2026-12-10', t:'llanomarket.com HTTPS 정식 개통', n:'Cloudflare 존 + Pages + llano-api CORS · 만기 2027-12-10' },
        { d:'2026-12-10', t:'Google Search Console · 네이버 서치어드바이저 등록', n:'사이트맵 27개 URL 제출' },
        { d:'2026-12-10', t:'금장 QR 쿠폰 · 1회용 일련번호 추적', n:'주문 완료 시 자동 발급 · 사용 즉시 폐기 · 관제실에서 추적' },
        { d:'2026-12-10', t:'오너클랜 위탁배송 실상품 10종 첫 진열', n:'배송비 포함 순마진 3,050~7,900원' }
      ]
    },
    {
      id:'promo', em:'🎬', name:'홍보·유튜브 제작부', en:'MEDIA · PROMOTION',
      lead:'윤지', role:'제작부 팀장', tone:'#7C3AED', rev:null, state:'live',
      say:'홍보 유튜브 제작부', voice:'f',
      mission:'3사 크로스 마케팅 · 코믹 만화 쇼츠 · 유튜브·인스타·블로그 · 조회수 수익화',
      scene:'./assets/dept/promo.webp', vid:'./assets/dept/promo.mp4',
      crew:[
        { n:'윤지', r:'제작부 팀장', lead:1, x:51, y:22 },
        { n:'규민', r:'영상 편집', x:30, y:44 },
        { n:'소라', r:'카피·SNS', x:72, y:46 }
      ],
      rules:[
        { when:'매일 09:00', at:[[9,0]], what:'라노 회차 — 종사자(공인중개사·경매/NPL) + 성인 일반 대량 노출', note:'' },
        { when:'매일 13:00', at:[[13,0]], what:'명운사주 회차 — 20~40대 여성 집중 (인스타 릴스·쇼츠)', note:'' },
        { when:'매일 19:00', at:[[19,0]], what:'라노마켓 회차 — 퇴근·저녁 쇼핑 타깃 + 사주 크로스', note:'모든 문구에 「무료」 금지' },
        { when:'12-13 17:05 (1회)', at:null, what:'유튜브 남은 3편 교체 업로드', note:'예약된 1회 작업' }
      ],
      logs:[
        { d:'2026-12-13', t:'사주 상담 코믹 AI 만화 쇼츠 시범편(27.5초) 완성', n:'6장면 AI 만화 영상 · 성우 미리·올드트리 · 가야금풍 BGM' },
        { d:'2026-12-13', t:'09:00 라노 회차 자동 실행', n:'유튜브·쇼츠·인스타·블로그 크로스 (다음 13:00 회차)' },
        { d:'2026-12-11', t:'3사 통합 홍보 3회차 발행', n:'유튜브 쇼츠 2편 · 인스타 릴스 1편 · 복붙 원고 · 「무료」 0건' },
        { d:'2026-12-10', t:'3사 통합 홍보 첫 발행', n:'라노·명운사주·라노마켓 전 채널 동시' },
        { d:'2026-12-09', t:'명운사주 유튜브 65초 스토리 공개', n:'youtu.be/XxdGz9k_W3M · 인스타 @myeongunsaju.kr 첫 릴스' }
      ]
    },
    {
      id:'sec', em:'🛡️', name:'보안·B2B 기술부', en:'SECURITY · B2B',
      lead:'현석', role:'기술부 팀장', tone:'#0F766E', rev:null, state:'live',
      say:'보안 비투비 기술부', voice:'m',
      mission:'15분 24시 사이트 감시 · 1인 암호키·자폭 통제 · 비공개 GitHub 백업 · B2B 두뇌 분리',
      scene:'./assets/dept/sec.webp', vid:'./assets/dept/sec.mp4',
      crew:[
        { n:'현석', r:'기술부 팀장', lead:1, x:55, y:30 },
        { n:'재현', r:'인프라 감시', x:18, y:58 },
        { n:'수진', r:'암호키·보안', x:37, y:57 }
      ],
      rules:[
        { when:'15분마다', at:null, intv:15, what:'라노·명운사주·라노마켓·llano-api 응답 점검 → 장애면 보고 없이 즉시 복구', note:'24시 자동 감시' },
        { when:'30분마다', at:null, intv:30, what:'도메인(DNS·HTTPS·ICANN) 상태 확인', note:'' },
        { when:'상시', at:null, what:'관리자 PIN 오입력 차단 · 암호키 발급/폐기 · 비공개 저장소 백업', note:'' }
      ],
      logs:[
        { d:'2026-12-13', t:'🔐 B2B 1인 전용 암호키 사령실', n:'발급 순번 · 고유 일련번호(SN-YYYYMMDD-NNN) 부여 · 중복 방지' },
        { d:'2026-12-13', t:'B2B 두뇌 원천 분리 배포 (sw v54)', n:'설치 스니펫이 본사 /b2b/core/* 만 호출 · 고객사 페이지 계산 코드 0줄' },
        { d:'2026-12-13', t:'12:22 3사 24시 감시 회차', n:'llano · 명운사주 · 라노마켓 · API 점검' },
        { d:'2026-12-13', t:'비공개 GitHub 백업 완료', n:'306개 파일 · djh22321-eng/llano-group-private-backup (Private) · 비밀키·개인정보 제외' },
        { d:'2026-12-13', t:'관제실 AI 통제 두뇌 HUD 라이브 (v51)', n:'헤더 미니 두뇌 · 3사 상태 점 · 음성/텍스트 명령' }
      ]
    },
    {
      id:'fin', em:'🧾', name:'재무·행정 관리실', en:'FINANCE · ADMIN',
      lead:'은지', role:'관리실 팀장', tone:'#B45309', rev:null, state:'live',
      say:'재무 행정 관리실', voice:'f',
      mission:'지출·영수증 원장 · 상표·특허 · 도메인 감시 · 관제실 자료함',
      scene:'./assets/dept/fin.webp', vid:'./assets/dept/fin.mp4',
      crew:[
        { n:'은지', r:'관리실 팀장', lead:1, x:45, y:51 },
        { n:'다솜', r:'지출·영수증', x:34, y:36 },
        { n:'동혁', r:'세무·신고', x:69, y:27 }
      ],
      rules:[
        { when:'평일 10:15 · 15:00', at:[[10,15],[15,0]], what:'홈택스 업종 추가 · 통신판매업 신고 진행 확인', note:'평일만' },
        { when:'매일 10:30 · 16:30', at:[[10,30],[16,30]], what:'달결 도메인 ICANN 인증 메일 확인', note:'' },
        { when:'상시', at:null, what:'지출·영수증 원장 · 상표 출원 서류 · 자료함 관리', note:'' }
      ],
      logs:[
        { d:'2026-12-12', t:'상표 3건 출원 · 출원료 138,000원 납부', n:'접수증 → 지출 원장 · 영수증 보관함 반영' },
        { d:'2026-12-12', t:'🧾 영수증 보관함 개설', n:'사업 지출 영수증 원본 AES-256-GCM 암호화 저장' },
        { d:'2026-12-11', t:'💳 고정비·만기 표', n:'일레븐랩스 1,515원 → 월 9,091원 · 도메인 D-day · OpenAI 잔액' },
        { d:'2026-12-13', t:'12:28 도메인 감시 회차', n:'llanomarket.com ICANN 영문 인증 메일 확인 중' }
      ]
    },
    {
      id:'invest', em:'📈', name:'투자·자산운용부', en:'INVESTMENT · TREASURY',
      lead:'도훈', role:'수석 투자 애널리스트', tone:'#1D4ED8', rev:null, state:'new',
      say:'투자 자산운용부', voice:'m',
      mission:'여유 자금의 국내외 주식·ETF·배당·금/채권·부동산·NPL 분석 · 수익률/리스크 비교 · 포트폴리오 제안',
      scene:'./assets/dept/invest.webp', vid:'./assets/dept/invest.mp4',
      links:[
        { ic:'🎬', label:'애널리스트 금융 시스템 영상 보기', short:'애널리스트 금융 시스템 영상',
          note:'투자 전망실 · 4줄 진단 · 매매 타이밍 (1분 56초 · 풀HD)',
          kind:'video', href:'./assets/video/invest_analyst_guide_20261214.mp4',
          poster:'./assets/video/invest_analyst_guide_20261214_poster.jpg' },
        { ic:'↗', label:'투자 전망실 열기',
          note:'업비트·빗썸 755개 스캔 · 추천 1~5 → 4줄 진단 + 타이밍', href:'https://llano.co.kr/ceo/' }
      ],
      crew:[
        { n:'도훈', r:'수석 투자 애널리스트', lead:1, x:36, y:24 },
        { n:'채원', r:'주식·ETF', x:59, y:33 },
        { n:'아영', r:'금·채권·배당' }
      ],
      rules:[
        { when:'대표님 지시 시', at:null, what:'국내외 주식·ETF·배당·금/채권·부동산·NPL 시장 데이터 분석 → 예상 수익률·리스크 비교 리포트', note:'자동 실행 없음 · 지시받으면 즉시 착수' },
        { when:'상시', at:null, what:'그룹 여유 자금 규모·현금 흐름 점검', note:'' },
        { when:'원칙', at:null, what:'실제 매수·출금 집행은 반드시 대표님 최종 승인 후에만', note:'분석·리서치 전담' }
      ],
      logs:[]
    }
  ];

  var JAYEON = {
    rules:[
      { when:'매일 07:32', at:[[7,32]], what:'아침 브리핑 — 3사 현황·오늘 일정·할 일 정리', note:'' },
      { when:'매일 10:00 · 16:00', at:[[10,0],[16,0]], what:'신규 CS 접수 확인 → 답변 초안 · 홍보 초안 승인 카드', note:'' },
      { when:'상시', at:null, what:'대표님 말씀 → 부서별 배차 · 결과 취합 보고', note:'「자연아 부르기」로 호출' }
    ]
  };

  var openId = null;

  /* ── 작은 도우미 ─────────────────────────────────────────────── */
  function $(s, r){ return (r || document).querySelector(s); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]; }); }
  function n0(v){ var n = Number(v); return isFinite(n) ? n : 0; }
  function won(v){ return n0(v).toLocaleString('ko-KR') + '원'; }
  function kstNow(){
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Seoul', hour:'2-digit', minute:'2-digit', weekday:'short', hour12:false }).formatToParts(new Date());
      var o = {}; p.forEach(function(x){ o[x.type] = x.value; });
      return { hh:Number(o.hour) || 0, mm:Number(o.minute) || 0, wd:o.weekday || '' };
    } catch (e) { var d = new Date(); return { hh:d.getHours(), mm:d.getMinutes(), wd:'' }; }
  }
  function every15(now){                       /* 15분·30분 주기: 다음 정각 배수 */
    var step = arguments[1] || 15;
    var m = now.hh * 60 + now.mm;
    var nextM = Math.ceil((m + 1) / step) * step;
    return fmtMin(nextM);
  }
  function fmtMin(m){
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function nextAt(times, now){
    if (!times || !times.length) return null;
    var m = now.hh * 60 + now.mm, best = null;
    times.forEach(function(t){ var q = t[0] * 60 + t[1]; if (q >= m && (best === null || q < best)) best = q; });
    if (best === null) best = times[0][0] * 60 + times[0][1];   /* 내일 첫 회차 */
    return fmtMin(best);
  }

  /* ── 3D 입체 로고 ───────────────────────────────────────────────
     공식 트레이드 로고(assets/llano_trade_logo_alpha.png?v=20261218trade)를 글자 모양 그대로 3D 로
     밀어낸(압출) 금속 판으로 만듭니다. WebGL 이 없으면 CSS 레이어 방식으로
     대신 그립니다. 두 방식 모두 「앞면은 천천히, 뒷면은 빠르게」 돌아갑니다.
     ────────────────────────────────────────────────────────────── */
  var spins = [], loopOn = false;

  /* ① 로고 알파 → 거리장(SDF) : 한 번만 만듭니다 */
  var TX = 1024, TY = 462, MAXD = 46;
  var sdfP = null;
  function buildSdfData(img){
    var c = document.createElement('canvas'); c.width = TX; c.height = TY;
    var x = c.getContext('2d');
    x.clearRect(0, 0, TX, TY);
    x.drawImage(img, 0, 0, TX, TY);
    var d = x.getImageData(0, 0, TX, TY).data;
    var N = TX * TY, ins = new Uint8Array(N), i;
    for (i = 0; i < N; i++) ins[i] = d[i*4+3] > 110 ? 1 : 0;
    var dIn = chamfer(ins, 0), dOut = chamfer(ins, 1), px = new Uint8Array(N * 4);
    for (i = 0; i < N; i++){
      var sv = ins[i] ? Math.min(dIn[i], MAXD) : -Math.min(dOut[i], MAXD);
      var v = Math.round(255 * (0.5 + sv / (2 * MAXD)));
      px[i*4] = v; px[i*4+1] = v; px[i*4+2] = v; px[i*4+3] = 255;
    }
    return px;
  }
  function chamfer(ins, target){
    var N = TX * TY, INF = 1e6, g = new Float32Array(N), i, x, y, p;
    for (i = 0; i < N; i++) g[i] = (ins[i] === target) ? 0 : INF;
    for (y = 0; y < TY; y++) for (x = 0; x < TX; x++){
      p = y*TX + x; var v = g[p];
      if (x > 0) v = Math.min(v, g[p-1] + 1);
      if (y > 0) v = Math.min(v, g[p-TX] + 1);
      if (x > 0 && y > 0) v = Math.min(v, g[p-TX-1] + 1.4142);
      if (x < TX-1 && y > 0) v = Math.min(v, g[p-TX+1] + 1.4142);
      g[p] = v;
    }
    for (y = TY-1; y >= 0; y--) for (x = TX-1; x >= 0; x--){
      p = y*TX + x; var v2 = g[p];
      if (x < TX-1) v2 = Math.min(v2, g[p+1] + 1);
      if (y < TY-1) v2 = Math.min(v2, g[p+TX] + 1);
      if (x < TX-1 && y < TY-1) v2 = Math.min(v2, g[p+TX+1] + 1.4142);
      if (x > 0 && y < TY-1) v2 = Math.min(v2, g[p+TX-1] + 1.4142);
      g[p] = v2;
    }
    return g;
  }
  function getSdf(){
    if (sdfP) return sdfP;
    sdfP = new Promise(function(res, rej){
      var img = new Image();
      img.onload = function(){
        try { res(buildSdfData(img)); } catch (e) { rej(e); }
      };
      img.onerror = function(){ rej(new Error('logo')); };
      img.src = LOGO_SVG;
    });
    return sdfP;
  }

  /* ② WebGL — 로고를 3D 금속 판으로 */
  var VS = 'attribute vec2 aPos; varying vec2 vUv;' +
           'void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }';
  var FS = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uSdf;',
    'uniform mat3 uInv;',
    'uniform mat3 uRot;',
    'uniform float uH;',
    'uniform float uD;',
    'uniform float uDist;',
    'uniform float uFocal;',
    'uniform float uAspect;',
    'uniform float uPix;',
    'uniform float uTime;',
    'float sdf2(vec2 p){',
    '  vec2 uv = vec2(p.x + 0.5, p.y/uH + 0.5);',
    '  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -1.0;',
    '  float v = texture2D(uSdf, uv).r;',
    '  return (v*2.0 - 1.0) * ' + MAXD.toFixed(1) + ' * uPix;',
    '}',
    'float map(vec3 p){',
    '  float q = -sdf2(p.xy);',
    '  float w = abs(p.z) - uD*0.5;',
    '  return max(q, w);',
    '}',
    'void main(){',
    '  vec2 q = vUv*2.0 - 1.0;',
    '  vec3 ro = uInv * vec3(0.0, 0.0, uDist);',
    '  vec3 rd = uInv * normalize(vec3(q.x*uAspect/uFocal, q.y/uFocal, -1.0));',
    '  vec3 bmin = vec3(-0.5, -uH*0.5, -uD*0.5);',
    '  vec3 bmax = vec3( 0.5,  uH*0.5,  uD*0.5);',
    '  vec3 rdd = rd;',
    '  if (abs(rdd.x) < 1e-6) rdd.x = 1e-6;',
    '  if (abs(rdd.y) < 1e-6) rdd.y = 1e-6;',
    '  if (abs(rdd.z) < 1e-6) rdd.z = 1e-6;',
    '  vec3 it = (bmin - ro) / rdd;',
    '  vec3 ot = (bmax - ro) / rdd;',
    '  vec3 t0 = min(it, ot), t1 = max(it, ot);',
    '  float tn = max(max(t0.x, t0.y), t0.z);',
    '  float tf = min(min(t1.x, t1.y), t1.z);',
    '  if (!(tf > tn)) { gl_FragColor = vec4(0.0); return; }',
    '  float t = max(tn, 0.0) + uPix*0.5;',
    '  float hit = -1.0;',
    '  for (int i = 0; i < 128; i++){',
    '    vec3 p = ro + rd*t;',
    '    float d = map(p);',
    '    if (d < uPix*0.30) { hit = t; break; }',
    '    t += max(d*0.8, uPix*0.25);',
    '    if (t > tf) break;',
    '  }',
    '  if (hit < 0.0) { gl_FragColor = vec4(0.0); return; }',
    '  vec3 p = ro + rd*hit;',
    '  float yy = clamp(1.0 - (p.y/uH + 0.5), 0.0, 1.0);',
    '  float inset = uD*0.5 - abs(p.z);',
    '  float side = smoothstep(uPix*0.8, uPix*3.0, inset);',
    '  vec3 gTop = vec3(1.00,0.95,0.72), gMid = vec3(0.96,0.76,0.26), gLow = vec3(0.60,0.40,0.07);',
    '  vec3 faceCol = mix(gLow, gMid, smoothstep(0.0, 0.62, yy));',
    '  faceCol = mix(faceCol, gTop, smoothstep(0.64, 1.0, yy)*0.80);',
    '  float band = exp(-pow((vUv.x - fract(uTime*0.085))*8.0, 2.0))',
    '             + exp(-pow((vUv.x - fract(uTime*0.085 + 0.5))*8.0, 2.0))*0.55;',
    '  faceCol += vec3(1.0,0.98,0.88)*band*0.22;',
    '  vec3 sideCol = mix(vec3(0.42,0.30,0.06), vec3(0.78,0.62,0.26), yy*0.80);',
    '  float backFace = step(p.z, 0.0) * (1.0 - side);',
    '  vec3 col = mix(faceCol, sideCol, side) * (1.0 - 0.28*backFace);',
    '  float rim = 1.0 - smoothstep(0.0, uPix*3.5, abs(sdf2(p.xy)));',
    '  col += vec3(0.85,0.98,0.80)*rim*(1.0-side)*0.30;',
    '  col += vec3(0.10,0.55,0.42)*(1.0-side)*0.05;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.5), 1.0);',
    '}'
  ].join('\n');

  function LogoGL(canvas, opt){
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha:true, antialias:true, premultipliedAlpha:true, depth:false });
      if (!gl) gl = canvas.getContext('experimental-webgl', { alpha:true, antialias:true });
    } catch (e) { gl = null; }
    if (!gl) return null;

    function sh(t, src){
      var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { try { console.warn('org3d', gl.getShaderInfoLog(o)); } catch (e) {} return null; }
      return o;
    }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ['uSdf','uInv','uRot','uH','uD','uDist','uFocal','uAspect','uPix','uTime'].forEach(function(k){
      U[k] = gl.getUniformLocation(prog, k);
    });
    var H = 1 / 2.217, D = opt.depth || 0.042, FOCAL = 28.0;

    getSdf().then(function(px){
      var tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TX, TY, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.uSdf, 0);
      gl.uniform1f(U.uH, H);
      gl.uniform1f(U.uD, D);
      gl.uniform1f(U.uFocal, FOCAL);
      gl.uniform1f(U.uPix, 1 / TX);
      api.ready = true;
      canvas.classList.add('on');
      if (api.draw) api.draw();
    }).catch(function(){ /* 로고 파일을 못 읽으면 빈 무대 */ });

    var api = { ready:false, draw:null };
    api.draw = function(deg, tilt, time){
      if (!api.ready) return;
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.min(1000, Math.round(r.width * dpr)), h = Math.round(r.height * dpr);
      if (canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      var aspect = w / h;
      var needH = H * 0.62, needW = 0.5 / 0.90 / aspect;
      var dist = Math.max(needH, needW) * FOCAL * 1.08;
      var ty = (deg || 0) * Math.PI / 180, tx = (tilt == null ? -10 : tilt) * Math.PI / 180;
      var cy = Math.cos(ty), sy = Math.sin(ty), cx = Math.cos(tx), sx = Math.sin(tx);
      var m00 = cy,     m01 = 0,  m02 = sy;
      var m10 = sx*sy,  m11 = cx, m12 = -sx*cy;
      var m20 = -cx*sy, m21 = sx, m22 = cx*cy;
      gl.uniformMatrix3fv(U.uRot, false, new Float32Array([m00,m10,m20, m01,m11,m21, m02,m12,m22]));
      gl.uniformMatrix3fv(U.uInv, false, new Float32Array([m00,m01,m02, m10,m11,m12, m20,m21,m22]));
      gl.uniform1f(U.uDist, dist);
      gl.uniform1f(U.uAspect, aspect);
      gl.uniform1f(U.uTime, (time || 0) / 1000);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    return api;
  }

  /* ③ CSS 대체(WebGL 없을 때) — 같은 로고를 레이어로 쌓아 회전 */
  function buildLogoCSS(box, opt){
    var depth = opt.depth ? Math.round(opt.depth * 240) : 14;
    var layers = Math.max(8, Math.min(30, depth));
    var html = '<div class="ol3-object" role="img" aria-label="LLANO 명함 로고 3D 입체 회전">';
    for (var i = 0; i < layers; i++){
      var t = i / Math.max(1, layers - 1);
      var z = (-depth / 2 + depth * t).toFixed(2);
      var l = Math.round(8 + 16 * t);
      html += '<span class="ol3-lyr" style="transform:translateZ(' + z + 'px);background:hsl(157 50% ' + l + '%)"></span>';
    }
    html += '<span class="ol3-face" style="transform:translateZ(' + (depth / 2).toFixed(2) + 'px)"></span>' +
            '<span class="ol3-sheen" style="transform:translateZ(' + (depth / 2 + 0.6).toFixed(2) + 'px)"></span></div>';
    box.className = 'ol3-obj';
    box.style.setProperty('--w', opt.width || '74%');
    box.innerHTML = html;
    return box;
  }

  /* ④ 무대 구성 — 고리·빛·궤도 + (WebGL 또는 CSS) 로고 */
  function buildLogo(host, opt){
    opt = opt || {};
    host.className = 'ol3' + (opt.cls ? ' ' + opt.cls : '');
    host.innerHTML =
      '<div class="ol3-inner">' +
        '<div class="ol3-glow" aria-hidden="true"></div>' +
        '<div class="ol3-ring r1" aria-hidden="true"></div>' +
        '<div class="ol3-ring r2" aria-hidden="true"></div>' +
        '<div class="ol3-ring r3" aria-hidden="true"></div>' +
        '<canvas class="ol3-cv" aria-label="LLANO 명함 로고 3D 입체 회전"></canvas>' +
        '<div class="ol3-css" aria-hidden="true"></div>' +
        '<div class="ol3-orbit" aria-hidden="true"></div>' +
      '</div>';

    var orbit = host.querySelector('.ol3-orbit'), dots = '';
    for (var k = 0; k < 10; k++){
      var a = (Math.PI * 2 * k / 10);
      dots += '<i style="left:' + (50 + 48 * Math.cos(a)).toFixed(2) + '%;top:' + (50 + 48 * Math.sin(a)).toFixed(2) + '%;' +
              'opacity:' + (0.35 + 0.06 * k).toFixed(2) + '"></i>';
    }
    orbit.innerHTML = dots;

    var canvas = host.querySelector('.ol3-cv');
    var cssBox = host.querySelector('.ol3-css');
    var gl = LogoGL(canvas, opt);
    var s2 = {
      gl: gl, obj: null,
      deg: opt.start || 0, ph: 0, period: opt.period || 26000, base: opt.start || 0,
      tilt: opt.tilt == null ? -10 : opt.tilt, hold: 0, bob: opt.bob == null ? 3.2 : opt.bob,
      t0: performance.now(), drag: null
    };
    if (!gl){
      canvas.remove();
      s2.obj = buildLogoCSS(cssBox, opt);
    } else {
      cssBox.remove();
    }

    /* 드래그 — 손가락·마우스로 직접 돌려 볼 수 있게 */
    var stage = host.querySelector('.ol3-inner');
    if (stage && opt.drag !== false){
      stage.style.touchAction = 'pan-y';
      stage.style.cursor = 'grab';
      stage.addEventListener('pointerdown', function(ev){
        s2.drag = { x: ev.clientX, deg: s2.deg };
        s2.hold = 1;
        stage.style.cursor = 'grabbing';
        try { stage.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      stage.addEventListener('pointermove', function(ev){
        if (!s2.drag) return;
        s2.deg = s2.drag.deg + (ev.clientX - s2.drag.x) * 0.6;
        s2.hold = performance.now() + 3200;
        if (gl) gl.draw(s2.deg, s2.tilt, performance.now());
      });
      var up = function(){
        if (!s2.drag) return;
        s2.drag = null;
        stage.style.cursor = 'grab';
        s2.base = s2.deg; s2.t0 = performance.now(); s2.ph = 0;
        s2.hold = performance.now() + 3600;
      };
      stage.addEventListener('pointerup', up);
      stage.addEventListener('pointercancel', up);
      stage.addEventListener('pointerleave', up);
    }

    spins.push(s2);
    if (!loopOn){ loopOn = true; requestAnimationFrame(tick); }
    return s2;
  }

  function tick(now){
    requestAnimationFrame(tick);
    if (document.visibilityState !== 'visible') return;
    for (var i = 0; i < spins.length; i++){
      var s = spins[i];
      if (!s.drag && (!s.hold || now > s.hold)){
        /* 앞면에서는 천천히(로고가 또렷하게 보이도록), 뒷면은 빠르게 지나가는 회전 */
        s.ph = ((now - s.t0) / s.period) % 1;
        var k = 0.62, p = s.ph;
        s.deg = 360 * (p - k * Math.sin(2 * Math.PI * p) / (2 * Math.PI)) + s.base;
      }
      if (s.gl){
        if (s.gl.ready && now - (s.last || 0) > 33){      /* 초당 30장이면 충분히 부드럽습니다 */
          s.last = now;
          s.gl.draw(s.deg, s.tilt, now);
        }
      } else if (s.obj){
        if (!s.obj.getClientRects().length) continue;     /* 숨은 방은 건너뜀 */
        var bob = Math.sin((now - s.t0) / 2600) * s.bob;
        s.obj.style.transform = 'rotateX(' + s.tilt + 'deg) rotateY(' + s.deg.toFixed(2) + 'deg) translateY(' + bob.toFixed(2) + 'px)';
      }
    }
  }

  /* ── 호버 미리보기 (PC 전용) ────────────────────────────────────
     7개 부서 카드와 「자연 · 총괄 비서실장」 카드 위에 마우스 커서만
     올려도(클릭 없이) 그 부서의 가상 사무실 루프 영상과 팀장·직원
     이름표가 홀로그램 카드로 떠오릅니다. 터치 기기에서는 아무 것도
     만들지 않아 탭·스크롤을 방해하지 않습니다.
     ────────────────────────────────────────────────────────────── */
  var HV = { layer:null, cards:{}, cur:null, want:null, showT:0, hideT:0 };
  var N_CREW = 0, N_LIVE = 0;
  DEPTS.forEach(function(d){ N_CREW += d.crew.length; if (d.state !== 'new') N_LIVE++; });

  function hvCan(){
    try {
      if (!window.matchMedia) return true;
      if (window.matchMedia('(hover: none)').matches) return false;   /* 터치 기기 */
      return window.matchMedia('(pointer: fine)').matches || window.matchMedia('(hover: hover)').matches;
    } catch (e) { return true; }
  }

  function hvCorners(){
    return '<i class="hv-c tl"></i><i class="hv-c tr"></i><i class="hv-c bl"></i><i class="hv-c br"></i>';
  }

  function hvCrewHTML(d){
    return d.crew.map(function(c){
      return '<span class="hv-cb' + (c.lead ? ' lead' : '') + '">' +
        (c.lead ? '<i>★</i>' : '') + esc(c.n) +
        (c.r ? '<em>' + esc(c.r) + '</em>' : '') + '</span>';
    }).join('');
  }

  function hvDeptEl(d){
    var el = document.createElement('div');
    el.className = 'og-hv hv-dept';
    el.setAttribute('data-hv', d.id);
    el.style.setProperty('--tone', d.tone);
    el.innerHTML =
      '<div class="hv-shell">' + hvCorners() +
        '<div class="hv-screen">' +
          '<video class="hv-vid" muted loop playsinline preload="none" poster="' + esc(d.scene) + '"></video>' +
          '<span class="hv-scan" aria-hidden="true"></span>' +
          '<span class="hv-live"><i></i>가상 사무실 LIVE</span>' +
          '<span class="hv-badge">' + d.em + ' ' + (d.state === 'new' ? '신설 · 대기' : '가동 중') + '</span>' +
        '</div>' +
        '<div class="hv-info">' +
          '<div class="hv-hd"><span class="hv-em">' + d.em + '</span>' +
            '<span class="hv-nm"><b>' + esc(d.name) + '</b><small>' + esc(d.en) + '</small></span>' +
          '</div>' +
          '<div class="hv-crew">' + hvCrewHTML(d) + '</div>' +
          '<div class="hv-foot"><span>' + esc(d.role) + ' ' + esc(d.lead) + '</span>' +
            '<span class="hv-go">클릭 → 부서 상세 · 명령</span></div>' +
        '</div>' +
      '</div>';
    return el;
  }

  function hvJayeonEl(){
    var chips = DEPTS.map(function(d){
      return '<span class="hv-dc' + (d.state === 'new' ? ' wait' : '') + '">' + d.em + ' ' + esc(d.lead) + '</span>';
    }).join('');
    var el = document.createElement('div');
    el.className = 'og-hv hv-jy';
    el.setAttribute('data-hv', 'jayeon');
    el.innerHTML =
      '<div class="hv-shell">' + hvCorners() +
        '<div class="hv-screen hv-jys">' +
          '<img class="hv-face llm llm-breathe" alt="라노 공식 마스코트 — 자연 총괄 비서실장" src="./assets/mascot/llano_mascot.webp" draggable="false" decoding="async">' +
          '<span class="hv-faceglow" aria-hidden="true"></span>' +
          '<span class="hv-scan" aria-hidden="true"></span>' +
          '<span class="hv-live"><i></i>상시 대기 · 24H</span>' +
          '<span class="hv-badge">🧠 총괄 비서실장</span>' +
          '<div class="hv-say"><b>무엇을 도와드릴까요?</b>' +
            '<small>' + DEPTS.length + '개 부서 · ' + N_CREW + '명 총괄 대기 중</small></div>' +
        '</div>' +
        '<div class="hv-info">' +
          '<div class="hv-hd"><span class="hv-em hv-emface"><img class="llm llm-breathe" src="./assets/mascot/llano_mascot.webp" alt="라노 공식 마스코트" draggable="false" decoding="async"></span>' +
            '<span class="hv-nm"><b>자연 · 총괄 비서실장</b><small>JAYEON · CHIEF OF STAFF</small></span></div>' +
          '<div class="hv-jykpi">' +
            '<span><b>' + DEPTS.length + '</b>부서</span><span><b>' + N_CREW + '</b>명</span>' +
            '<span><b>' + N_LIVE + '</b>24시 가동</span>' +
          '</div>' +
          '<div class="hv-crew hv-jychips">' + chips + '</div>' +
          '<div class="hv-foot"><span>대표님 지시 → 부서 배차 → 결과 취합</span>' +
            '<span class="hv-go">클릭 → 총괄 브리핑</span></div>' +
        '</div>' +
      '</div>';
    return el;
  }

  function hvPlace(el, anchor){
    var pad = 10, gap = 12;
    var vw = window.innerWidth || 1024, vh = window.innerHeight || 768;
    var w = el.offsetWidth || 340, h = el.offsetHeight || 320;
    var r = anchor.getBoundingClientRect();
    var top;
    if (r.top - h - gap >= pad) top = r.top - h - gap;                          /* 위쪽 */
    else if (r.bottom + h + gap <= vh - pad) top = r.bottom + gap;              /* 아래쪽 */
    else top = Math.max(pad, Math.min(vh - h - pad, (vh - h) / 2));             /* 화면 안 가운데 */
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(pad, Math.min(vw - w - pad, left));                          /* 좌우 잘림 방지 */
    if (h > vh - pad * 2){ top = pad; }
    el.classList.toggle('above', top + h / 2 < r.top);
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
    el.style.setProperty('--ax', Math.round(Math.max(20, Math.min(w - 20, r.left + r.width / 2 - left))) + 'px');
  }

  function hvPlay(el){
    var v = el.querySelector('.hv-vid');
    if (!v) return;
    var id = el.getAttribute('data-hv');
    var d = DEPTS.filter(function(x){ return x.id === id; })[0];
    if (d && !v.getAttribute('src')) v.setAttribute('src', d.vid);
    try { var p = v.play(); if (p && p.catch) p.catch(function(){}); } catch (e) {}
  }
  function hvPause(el){
    var v = el && el.querySelector('.hv-vid');
    if (v){ try { v.pause(); } catch (e) {} }
  }
  function hvOff(){
    if (!HV.cur) return;
    HV.cur.classList.remove('on');
    hvPause(HV.cur);
    HV.cur = null;
  }
  function hvShow(id, anchor){
    if (!HV.layer) return;
    /* 이미 그 부서·총괄 브리핑 패널이 열려 있으면 미리보기를 덮지 않습니다 */
    if (openId && openId === id) return;
    var el = HV.cards[id];
    if (!el) return;
    HV.want = id;
    clearTimeout(HV.hideT);
    clearTimeout(HV.showT);
    if (HV.cur === el){ hvPlace(el, anchor); return; }
    HV.showT = setTimeout(function(){                 /* 약 100ms 디바운스 */
      if (HV.want !== id) return;
      if (HV.cur && HV.cur !== el){ HV.cur.classList.remove('on'); hvPause(HV.cur); }
      HV.cur = el;
      hvPlace(el, anchor);
      el.classList.add('on');
      hvPlay(el);
    }, 100);
  }
  function hvHide(id, now){
    if (id && HV.want !== id) return;
    HV.want = null;
    clearTimeout(HV.showT);
    clearTimeout(HV.hideT);
    if (now){ hvOff(); return; }
    HV.hideT = setTimeout(hvOff, 80);
  }

  function hvWire(){
    if (!HV.layer) return;
    var q = function(t){
      if (!t || !t.closest) return null;
      return t.closest('.og-dcard[data-og],.og-jayeon[data-hv-src]');
    };
    document.addEventListener('pointerover', function(ev){
      if (ev.pointerType && ev.pointerType !== 'mouse') return;   /* 터치·펜 제외 */
      var c = q(ev.target);
      if (!c) return;
      var id = c.getAttribute('data-og') || c.getAttribute('data-hv-src');
      if (id) hvShow(id, c);
    }, true);
    document.addEventListener('pointerout', function(ev){
      var c = q(ev.target);
      if (!c) return;
      if (ev.relatedTarget && c.contains(ev.relatedTarget)) return;
      var id = c.getAttribute('data-og') || c.getAttribute('data-hv-src');
      hvHide(id);
    }, true);
    /* 스크롤·화면 크기 변경·ESC·클릭이면 곧바로 접습니다 */
    window.addEventListener('scroll', function(){ hvHide(null, true); }, { passive:true });
    window.addEventListener('resize', function(){ hvHide(null, true); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') hvHide(null, true); }, true);
    document.addEventListener('click', function(){ hvHide(null, true); }, true);
    try {
      var mq = window.matchMedia('(hover: hover) and (pointer: fine)');
      if (mq.addEventListener) mq.addEventListener('change', function(){ if (!mq.matches) hvHide(null, true); });
    } catch (e) {}
  }

  function hvInit(){
    if (HV.layer) return;
    if (!hvCan()) return;                      /* 터치 기기: 미리보기 없음(기존 탭 동작 그대로) */
    var layer = document.createElement('div');
    layer.className = 'og-hv-layer';
    layer.setAttribute('aria-hidden', 'true');
    DEPTS.forEach(function(d){
      var el = hvDeptEl(d);
      HV.cards[d.id] = el;
      layer.appendChild(el);
    });
    var jy = hvJayeonEl();
    HV.cards.jayeon = jy;
    layer.appendChild(jy);
    document.body.appendChild(layer);
    HV.layer = layer;
    hvWire();
  }

  /* ── 작은 알림(토스트) ────────────────────────────────────────── */
  var toastT = 0;
  function toast(msg){
    var el = document.getElementById('ogToast');
    if (!el){
      el = document.createElement('div');
      el.id = 'ogToast';
      el.className = 'og-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ el.classList.remove('on'); }, 2600);
  }

  /* ── 부서 클릭 인사 — 「안녕하세요, 임 대표님! ○○ 사업부입니다.」 ──────
     부서별 MP3 7개는 미리 구워 둔 정적 파일이라 클릭 순간 바로 재생되고
     요금이 다시 나가지 않습니다. 재생이 막히면 브라우저 음성으로 대신합니다. */
  var GREET = {}, greetT = 0;
  function greetAudio(id){
    if (GREET[id]) return GREET[id];
    var a = new Audio('./assets/dept/greet_' + id + '.mp3');
    a.preload = 'auto';
    GREET[id] = a;
    return a;
  }
  function greetWarm(){
    setTimeout(function(){
      DEPTS.forEach(function(d){ try { greetAudio(d.id).load(); } catch (e) {} });
    }, 1200);
  }
  function greetText(d){ return '안녕하세요, 임 대표님! ' + (d.say || d.name) + '입니다.'; }
  function greetSpeak(d){
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(greetText(d));
      u.lang = 'ko-KR'; u.rate = 1.0; u.pitch = d.voice === 'm' ? 0.85 : 1.05;
      window.speechSynthesis.speak(u);
    } catch (e) { /* 소리가 안 나도 화면은 그대로 */ }
  }
  function greetSay(d){
    try {
      var a = greetAudio(d.id);
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function(){ greetSpeak(d); });
    } catch (e) { greetSpeak(d); }
  }
  function greetBubble(d){
    var el = document.getElementById('ogGreet');
    if (!el){
      el = document.createElement('div');
      el.id = 'ogGreet';
      el.className = 'og-greet';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.innerHTML = '<span class="gv">' + d.em + '</span>' +
      '<span class="gt"><b>안녕하세요, 임 대표님!</b><small>' + esc(d.say || d.name) + '입니다.</small></span>';
    el.classList.remove('on');
    void el.offsetWidth;                         /* 애니메이션 다시 시작 */
    el.classList.add('on');
    clearTimeout(greetT);
    greetT = setTimeout(function(){ el.classList.remove('on'); }, 3400);
  }
  function greetWire(){
    if (HV.greetWired) return;
    HV.greetWired = true;
    sageWire();
    document.addEventListener('click', function(ev){
      var c = ev.target && ev.target.closest ? ev.target.closest('.og-dcard[data-og]') : null;
      if (!c) return;
      var d = DEPTS.filter(function(x){ return x.id === c.getAttribute('data-og'); })[0];
      if (!d) return;
      greetSay(d);                               /* 클릭 제스처 안에서 바로 재생 */
      greetBubble(d);
    }, true);
  }

  /* ── 🧠 세이지 브레인 코어 열기 (2026-12-14) — 배너·부서 상세의 버튼 ── */
  function sageWire(){
    if (HV.sageWired) return;
    HV.sageWired = true;
    document.addEventListener('click', function(ev){
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-sagecore]') : null;
      if (!b) return;
      ev.preventDefault(); ev.stopPropagation();
      try {
        if (window.SAGE_CORE) window.SAGE_CORE.open();
        else location.href = './?brain=1';
      } catch (e){ try { location.href = './?brain=1'; } catch (e2){} }
    }, true);
  }

  /* ── 화면 그리기 ─────────────────────────────────────────────── */
  function tone(d){ return 'border-left-color:' + d.tone; }

  function stateTag(d){
    if (d.state === 'new') return '<span class="og-tag wait">신설 · 지시 대기</span>';
    return '<span class="og-tag live">가동 중</span>';
  }

  function heroHTML(){
    var liveCnt = DEPTS.filter(function(d){ return d.state !== 'new'; }).length;
    return '' +
    '<div class="og-hero">' +
      '<div class="og-hero-copy">' +
        '<span class="og-kicker"><i></i>LLANO GROUP · 24H AI ORGANIZATION</span>' +
        '<h2>라노 그룹 <em>24시간</em> AI 조직도</h2>' +
        '<p>대표님 한 분의 말씀을 <b>자연(총괄 비서실장)</b>이 받아 7개 전담 사업부에 나눠 내리고,<br>' +
        '각 부서가 실제로 돌아간 규칙·기록·나눔까지 이 한 화면에 남깁니다.</p>' +
        '<div class="og-hero-hud">' +
          '<span><b>1</b>대표님 (CEO)</span>' +
          '<span><b>7</b>전담 사업부</span>' +
          '<span class="mint"><b>' + liveCnt + '</b>부서 24시 가동</span>' +
          '<span class="gold"><b id="ogRevHero">–</b>이번 달 그룹 수익</span>' +
        '</div>' +
      '</div>' +
      '<div class="og-hero-stage"><div id="ogLogoBig"></div></div>' +
    '</div>';
  }

  function flowHTML(){
    return '' +
    '<div class="og-flow">' +
      '<div class="og-fnode src">' +
        '<h4><span class="ic">💰</span>① 사업 수익 창출</h4>' +
        '<p>부동산·NPL / 세이지 사주 / 라노마켓이 <b>실제 승인된 매출</b>을 만듭니다.<br>' +
        '<span style="color:#8A5A00">이번 달 <b id="ogFlowRev">–</b></span></p>' +
      '</div>' +
      '<div class="og-farrow" aria-hidden="true">→</div>' +
      '<div class="og-fsplit">' +
        '<div class="og-fnode give">' +
          '<h4><span class="ic">💛</span>② 공익 기부 · 나눔 원장</h4>' +
          '<p>매출을 낸 부서의 <b>담당자 이름으로 1%</b>를 적립합니다. 집행은 <b>대표님 승인</b> 후에만.</p>' +
        '</div>' +
        '<span class="og-plus" aria-hidden="true">+</span>' +
        '<div class="og-fnode invest">' +
          '<h4><span class="ic">📈</span>③ 투자·자산운용부 분석 · 제안</h4>' +
          '<p>여유 자금의 주식·ETF·배당·금/채권·부동산·NPL을 분석해 <b>수익률·리스크 비교 리포트</b>와 배분안을 올립니다. <b>매수·출금은 승인 후</b>.</p>' +
        '</div>' +
      '</div>' +
      '<div class="og-farrow back" aria-hidden="true">↺</div>' +
      '<div class="og-fnode">' +
        '<h4><span class="ic">🔁</span>④ 다시 사업으로</h4>' +
        '<p>나눔 뒤 남은 수익과 투자 회수 자금이 다시 사업 자금으로 들어와 <b>수익 → 나눔 → 분석 → 재투자</b> 순환이 이어집니다.</p>' +
      '</div>' +
    '</div>' +
    '<div class="og-flow-note">' +
      '<span class="og-back">수익 순환</span>' +
      '<span>사업 수익 창출 → <b>공익 기부(나눔 원장)</b> + <b>투자·자산운용부 분석·제안</b> → 다시 사업으로</span>' +
    '</div>';
  }

  /* 부서 카드에서 바로 재생 — links 에 kind:'video' 가 있으면 그 카드 위에 버튼을 답니다 */
  function cardVideoTag(d){
    var v = (d.links || []).filter(function(l){ return l.kind === 'video'; })[0];
    if (!v) return '';
    return '<span class="og-vlink" data-ogvideo="' + esc(v.href) + '"' +
      ' data-ogvtitle="' + esc(v.label) + '" data-ogposter="' + esc(v.poster || '') + '"' +
      ' role="button" tabindex="0">🎬 ' + esc(v.short || v.label) + '</span>';
  }

  /* ── 🧠 라노 AI 센터 (2026-12-14 회장님 지시) ────────────────────
     · 상단 행동강령 배너 + 부서 카드의 딥러닝 지표
     · 수치는 brain_knowledge_vault.js (SAGE_CORE) 가 실제 기록에서 계산한 값만 씁니다. */
  function scDept(d){
    try {
      if (!window.SAGE_CORE) return null;
      var st = window.SAGE_CORE.stats();
      var meta = (window.SAGE_CORE.depts || []).filter(function(x){ return x.id === d.id; })[0];
      var s = st.dept[d.id];
      if (!s) return null;
      return { n:s.n, kb:s.kb, syn:s.syn, state:s.state, learn:meta ? meta.learn : '', kpi:meta ? meta.kpi : '', asset:meta ? meta.asset : '' };
    } catch (e){ return null; }
  }
  function aiBannerHTML(){
    /* 2026-12-28 — 고정 v2.4 대신 실서버 실시간 값(sage-brain-stats.json)을 표시합니다 */
    var ver = '확인 중';
    try {
      var lv = (window.SAGE_CORE && window.SAGE_CORE.live) ? window.SAGE_CORE.live() : null;
      if (lv && (lv.engine || lv.workerVer || lv.version)) {
        ver = (lv.engine ? '엔진 ' + lv.engine + ' 반영' : (lv.version || '')) + (lv.workerVer ? ' · 라이브 워커 ' + lv.workerVer : '') + (lv.round != null ? ' · ' + lv.round + '회차' : '');
      }
    } catch (e){}
    return '<div class="og-ai-bn">' +
      '<span class="ab-ic">🧠</span>' +
      '<span class="ab-tx">' +
        '<b>라노 AI 센터 — 자율 딥러닝 &amp; 매출 극대화 행동강령</b>' +
        '<span class="ab-q">“누가 시켜서가 아니라 스스로 배우고, 익혀서, 만들고, 창조해서 실행시켜 돈을 버는 것 — 매출을 올리지 못하면 아무 의미가 없다.”</span>' +
        '<span class="ab-k">7개 부서 매일 자율 딥러닝 → 세이지 브레인 코어에 축적 → 버전 진화 · <b>SAGE <span class="og-ai-ver">' + esc(ver) + '</span></b></span>' +
      '</span>' +
      '<button class="ab-go" type="button" data-sagecore="1">🧠 세이지 코어 열기</button>' +
    '</div>';
  }

  function chartHTML(){
    var cards = DEPTS.map(function(d){
      return '<button type="button" class="og-dcard" data-og="' + d.id + '" style="' + tone(d) + '">' +
        '<span class="dh"><span class="de">' + d.em + '</span>' +
          '<span class="dn"><b>' + esc(d.name) + '</b><small>' + esc(d.en) + '</small></span>' +
        '</span>' +
        '<span class="dl"><span class="nm">' + esc(d.lead) + '</span><span class="rl">' + esc(d.role) + '</span></span>' +
        '<span class="dm">' + esc(d.mission) + '</span>' +
        (function(){
          var s = scDept(d);
          return s ? '<span class="og-aitag">🧠 딥러닝 ' + s.n + '건 · ' + esc(s.kb) + ' · 시냅스 ' + s.syn + '</span>' : '';
        })() +
        (d.id === 'market'
          ? '<span class="og-vlink" data-ogvideo="./assets/video/llanomarket_guide_20261214.mp4"' +
            ' data-ogvtitle="라노마켓 구축·운영·향후방안 가이드 (1분 55초)"' +
            ' data-ogposter="./assets/video/llanomarket_guide_20261214_poster.jpg"' +
            ' role="button" tabindex="0">🎬 라노마켓 운영방안 영상 보기</span>'
          : cardVideoTag(d)) +
        '<span class="df">' + stateTag(d) +
          '<span class="og-tag dim">규칙 ' + d.rules.length + '</span>' +
          '<span class="og-tag dim">기록 ' + d.logs.length + '</span>' +
          '<span class="go">열기 ›</span>' +
        '</span>' +
      '</button>';
    }).join('');

    return '' +
    '<div class="og-chart">' +
      '<div class="sechd"><h2>🏢 라노 그룹 조직도</h2><span class="sub">부서 카드에 마우스를 올리면 가상 사무실 미리보기 · 누르면 임무 규칙 · 실제 업무 기록 · 나눔 적립이 열립니다</span></div>' +
      aiBannerHTML() +
      '<div class="og-ceo">' +
        '<span class="av">👔</span>' +
        '<b>임동호 대표님</b>' +
        '<em>CEO · FOUNDER</em>' +
        '<p>말씀 한 번으로 7개 부서가 움직입니다 — 최종 결정·승인은 대표님</p>' +
      '</div>' +
      '<div class="og-stem dot"></div>' +
      '<button type="button" class="og-jayeon" data-jayeon="1" data-hv-src="jayeon" ' +
              'aria-label="자연 총괄 비서실장 — 전 부서 총괄 브리핑 열기"> ' +
        '<span class="jv"><img class="jv-img llm llm-breathe" src="./assets/mascot/llano_mascot.webp" alt="라노 공식 마스코트 — 자연 총괄 비서실장" draggable="false" decoding="async"></span>' +
        '<span class="jt"><b>자연 <small>총괄 비서실장</small></b>' +
          '<span class="jp">대표님 지시를 부서별로 나눠 내리고, 부서가 끝낸 일과 기록을 모아 보고합니다.</span>' +
          '<span class="jp" style="margin-top:4px;color:#8CF0C4">♾ 24시간 멈추지 않는 완전체 AI 지휘 체계 — 7개 부서 가동률 100% · 24시 자율 딥러닝 감시 · 자동 업그레이드 루틴</span>' +
          '<span class="jchips">' +
            '<span><b>' + DEPTS.length + '</b>부서</span>' +
            '<span><b>' + N_CREW + '</b>명</span>' +
            '<span class="jgo">클릭 → 총괄 브리핑 · 비서 호출 · 세이지 두뇌 ›</span>' +
          '</span></span>' +
        '<span class="jd"><i></i>상시 대기</span>' +
      '</button>' +
      '<div class="og-fan" aria-hidden="true"></div>' +
      '<div class="og-depts">' + cards + '</div>' +
    '</div>' +
    '<div class="og-det" id="ogDet"></div>';
  }

  function ledgerHTML(){
    return '' +
    '<div class="og-ledger">' +
      '<div class="og-ledger-card">' +
        '<div class="og-ledger-hd">' +
          '<span class="lh-ic">💛</span>' +
          '<span><b>라노 그룹 나눔 원장</b><small>AI 담당자 이름으로 쌓이는 공익 기부 적립판</small></span>' +
          '<span class="sum"><b id="ogSumAcc">–</b><small>이번 달 적립 · 집행 <span id="ogSumOut">0원</span></small></span>' +
        '</div>' +
        '<table class="og-ltable">' +
          '<thead><tr>' +
            '<th>부서 · 담당자</th><th>이번 달 실적</th><th>적립률</th><th>적립액</th><th class="hide-s">집행</th><th>상태</th>' +
          '</tr></thead>' +
          '<tbody id="ogLbody"><tr><td colspan="6" style="text-align:center;color:#8A9BAD">실적을 불러오는 중…</td></tr></tbody>' +
        '</table>' +
        '<p class="og-learn">' +
          '<b>정직 원칙</b> — 적립은 사이트에 실제로 <b>입금 승인된 매출</b>만 기준으로 계산합니다(마켓은 도매가를 뺀 순마진). ' +
          '매출이 0원이면 적립도 0원으로 그대로 보입니다. 실제 기부 집행은 <b>대표님 승인</b> 전에는 절대 일어나지 않으며, ' +
          '집행처(공익 사업)도 대표님이 정하시는 곳으로 합니다.' +
        '</p>' +
      '</div>' +
    '</div>';
  }

  function detailHTML(d){
    var now = kstNow();
    var rules = d.rules.map(function(r){
      var nx = '';
      if (r.at){
        var t = nextAt(r.at, now);
        if (t) nx = ' <span class="w next">다음 ' + t + '</span>';
      } else if (r.intv){
        nx = ' <span class="w next">다음 ' + every15(now, r.intv) + '</span>';
      }
      return '<div class="og-rule">' +
        '<span class="w">' + esc(r.when) + '</span>' +
        '<span class="t">' + esc(r.what) + (r.note ? '<small>' + esc(r.note) + '</small>' : '') + nx + '</span>' +
      '</div>';
    }).join('');

    var logs = d.logs.length ? '<ul class="og-log">' + d.logs.map(function(g){
      return '<li><b><span class="d">' + esc(g.d) + '</span>' + esc(g.t) + '</b>' +
        (g.n ? '<i>' + esc(g.n) + '</i>' : '') + '</li>';
    }).join('') + '</ul>'
      : '<div class="og-empty">2026-12-13 신설 부서입니다.<br>아직 수행 기록이 없습니다 — 첫 지시가 들어오면 이곳에 실제 기록이 쌓입니다.</div>';

    return '<div class="og-det-card">' +
      '<div class="og-det-hd">' +
        '<span class="de">' + d.em + '</span>' +
        '<span class="dt"><b>' + esc(d.name) + '</b><small>' + esc(d.en) + ' · ' + esc(d.role) + '</small></span>' +
        '<span class="dx"><span class="who">' + esc(d.lead) + '</span>' +
          '<button type="button" class="og-det-close" data-ogclose="1" aria-label="닫기">✕</button></span>' +
      '</div>' +
      '<div class="og-det-body">' +
        (function(){
          var s = scDept(d);
          if (!s) return '';
          return '<div class="og-col og-aicol" style="flex-basis:100%">' +
            '<h5><span class="n">🧠</span>오늘의 자율 딥러닝<small>SAGE 브레인 코어 축적</small></h5>' +
            '<div class="og-airow"><b>학습</b><span>' + esc(s.learn) + '</span></div>' +
            '<div class="og-airow"><b>매출 전환</b><span>' + esc(s.kpi) + '</span></div>' +
            '<div class="og-airow"><b>독점 자산</b><span>' + esc(s.asset) + '</span></div>' +
            '<div class="og-aistat"><span class="og-tag dim">누적 ' + s.n + '건</span>' +
              '<span class="og-tag dim">' + esc(s.kb) + '</span>' +
              '<span class="og-tag dim">시냅스 ' + s.syn + '</span>' +
              '<span class="og-tag">' + esc(s.state) + '</span>' +
              '<button class="ab-go" type="button" data-sagecore="1" style="margin-left:auto">🧠 코어 열기</button></div>' +
          '</div>';
        })() +
        '<div class="og-col">' + +
          '<h5><span class="n">1</span>임무 규칙<small>실제 가동 주기</small></h5>' + rules +
        '</div>' +
        '<div class="og-col">' +
          '<h5><span class="n">2</span>최근 실제 업무 기록<small>완료된 일만</small></h5>' + logs +
        '</div>' +
        '<div class="og-col" id="ogMoney">' +
          '<h5><span class="n">3</span>공익 기부 적립<small>나눔 원장</small></h5>' +
          moneyHTML(d) +
        '</div>' +
      '</div>' +
      linksHTML(d) +
    '</div>';
  }

  /* ── 🔗 부서 자료 · 바로가기 (2026-12-14 대표님 "조직도 부서별 링크란" 지시) ── */
  var LK_BOX = 'margin:14px 6px 4px;padding:14px 16px;border-radius:16px;' +
    'background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14)';
  var LK_HD = 'margin:0 0 10px;font-size:13px;letter-spacing:.02em;color:#CBD9E4;font-weight:600';
  var LK_ROW = 'display:flex;flex-wrap:wrap;gap:10px';
  var LK_BTN = 'display:flex;flex-direction:column;gap:4px;text-align:left;min-width:230px;' +
    'padding:12px 16px;border-radius:13px;cursor:pointer;text-decoration:none;color:#F2FAF6;' +
    'background:rgba(255,214,102,.10);border:1px solid rgba(255,214,102,.45);font:inherit';
  var LK_B = 'font-size:15px;font-weight:700;letter-spacing:-.01em';
  var LK_S = 'font-size:12px;color:#9FB6A6';

  function linksHTML(d){
    if (!d.links || !d.links.length) return '';
    var rows = d.links.map(function(l){
      var inner = '<b style="' + LK_B + '">' + (l.ic ? l.ic + ' ' : '') + esc(l.label) + '</b>' +
                  (l.note ? '<small style="' + LK_S + '">' + esc(l.note) + '</small>' : '');
      if (l.kind === 'video'){
        return '<button type="button" style="' + LK_BTN + '" data-ogvideo="' + esc(l.href) + '"' +
               ' data-ogposter="' + esc(l.poster || '') + '" data-ogvtitle="' + esc(l.label) + '">' +
               inner + '</button>';
      }
      return '<a style="' + LK_BTN + 'background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.20)"' +
             ' href="' + esc(l.href) + '" target="_blank" rel="noopener">' + inner + '</a>';
    }).join('');
    return '<div style="' + LK_BOX + '"><h5 style="' + LK_HD + '">🔗 부서 자료 · 바로가기</h5>' +
           '<div style="' + LK_ROW + '">' + rows + '</div></div>';
  }

  /* ── 🎬 부서 자료 영상 — 전체 화면 라이트박스에서 바로 재생 ── */
  function ogVideo(el){
    var url = el.getAttribute('data-ogvideo');
    var ttl = el.getAttribute('data-ogvtitle') || '가이드 영상';
    var pos = el.getAttribute('data-ogposter') || '';
    if (!url) return;
    var old = document.getElementById('ogVideoOv');
    if (old) old.parentNode.removeChild(old);
    var o = document.createElement('div');
    o.id = 'ogVideoOv';
    o.setAttribute('style', 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483000;' +
      'background:rgba(3,16,12,.93);display:flex;align-items:center;justify-content:center;padding:16px');
    o.innerHTML =
      '<div style="width:min(1180px,97vw);display:flex;flex-direction:column;gap:10px">' +
        '<div style="display:flex;align-items:center;gap:12px;color:#F7FDFA;font-size:15px;font-weight:600">' +
          '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
            '🎬 ' + esc(ttl) + '</span>' +
          '<button type="button" data-ogvclose="1" style="padding:8px 14px;border-radius:10px;cursor:pointer;' +
            'background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.28);color:#F7FDFA;font:inherit">✕ 닫기</button>' +
        '</div>' +
        '<video controls playsinline preload="auto" playsinline' +
          (pos ? ' poster="' + esc(pos) + '"' : '') +
          ' src="' + esc(url) + '" style="width:100%;max-height:calc(92vh - 56px);border-radius:14px;' +
          'background:#04180f;border:1px solid rgba(255,214,102,.35);display:block"></video>' +
      '</div>';
    document.body.appendChild(o);
    var v = o.querySelector('video');
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function(){}); } catch (e) {}
    function shut(){
      try { v.pause(); } catch (e) {}
      if (o.parentNode) o.parentNode.removeChild(o);
      document.removeEventListener('keydown', onKey);
    }
    function onKey(ev){ if (ev.key === 'Escape') shut(); }
    o.addEventListener('click', function(ev){
      if (ev.target === o || (ev.target.closest && ev.target.closest('[data-ogvclose]'))) shut();
    });
    document.addEventListener('keydown', onKey);
  }

  function deptRev(d){
    if (!REV.ok) return null;
    if (d.rev === 'llano') return n0(REV.llano);
    if (d.rev === 'saju') return n0(REV.saju);
    if (d.rev === 'shop') return n0(REV.shop);
    return null;
  }

  function moneyHTML(d){
    var rev = deptRev(d);
    if (!d.rev){
      return '<div class="og-empty">이 부서는 <b>직접 매출이 없는 지원 부서</b>입니다.<br>' +
        '수익을 내는 사업부의 적립에 이름이 함께 올라가는 방식이 아니라, ' +
        '자기 부서 매출이 생길 때 적립이 시작됩니다.</div>' +
        '<p class="og-mnote">담당자 <b>' + esc(d.lead) + '</b> 명의 적립 · 현재 0원</p>';
    }
    var acc = rev == null ? null : Math.floor(rev * RATE);
    return '<div class="og-money">' +
      '<div class="og-mrow"><span>이번 달 실적</span><b>' + (rev == null ? '확인 중' : won(rev)) + '</b></div>' +
      '<div class="og-mrow"><span>적립률</span><b>1%</b></div>' +
      '<div class="og-mrow acc"><span>이번 달 적립</span><b>' + (acc == null ? '–' : won(acc)) + '</b></div>' +
      '<div class="og-mrow"><span>실제 집행</span><b>0원</b></div>' +
    '</div>' +
    '<p class="og-mrow" style="border:0;padding-top:8px"><span>집행 상태</span>' +
      '<span class="og-pill">대표님 승인 대기</span></p>' +
    '<p class="og-mnote">' + (acc ? '적립 ' + won(acc) + '은(는) 대표님이 승인하시면 공익 사업으로 집행됩니다.'
      : '이번 달 승인 매출이 0원이라 적립도 0원입니다. 매출이 생기면 그때부터 쌓입니다.') + '</p>';
  }

  function paintMoney(){
    var tot = 0, known = REV.ok;
    DEPTS.forEach(function(d){ var r = deptRev(d); if (r != null) tot += r; });

    var hero = document.getElementById('ogRevHero');
    if (hero) hero.textContent = known ? won(REV.monthNet || tot) : '–';
    var flow = document.getElementById('ogFlowRev');
    if (flow) flow.textContent = known ? won(REV.monthNet || tot) : '확인 중';

    var acc = 0, anyKnown = false;
    DEPTS.forEach(function(d){ var r = deptRev(d); if (r != null){ acc += Math.floor(r * RATE); anyKnown = true; } });
    var sum = document.getElementById('ogSumAcc');
    if (sum) sum.textContent = anyKnown ? won(acc) : '–';
    var out = document.getElementById('ogSumOut');
    if (out) out.textContent = '0원';

    var body = document.getElementById('ogLbody');
    if (body){
      body.innerHTML = DEPTS.map(function(d){
        var r = deptRev(d);
        var a = r == null ? null : Math.floor(r * RATE);
        return '<tr>' +
          '<td><b>' + d.em + ' ' + esc(d.name) + '</b><span class="who">' + esc(d.lead) + ' · ' + esc(d.role) + '</span></td>' +
          '<td>' + (r == null ? '<span style="color:#8A9BAD">' + (d.rev ? '확인 중' : '지원 부서') + '</span>' : won(r)) + '</td>' +
          '<td>' + (d.rev ? '1%' : '–') + '</td>' +
          '<td class="' + (a ? 'acc' : 'zero') + '"><b>' + (a == null ? '–' : won(a)) + '</b></td>' +
          '<td class="hide-s zero">0원</td>' +
          '<td><span class="og-pill' + (a ? '' : ' dim') + '">' + (a ? '승인 대기' : (r == null ? '–' : '적립 없음')) + '</span></td>' +
        '</tr>';
      }).join('');
    }
    /* 열려 있는 상세의 3번 칸도 같이 갱신 */
    if (openId){
      var d2 = DEPTS.filter(function(x){ return x.id === openId; })[0];
      var box = document.getElementById('ogMoney');
      if (d2 && box) box.innerHTML = '<h5><span class="n">3</span>공익 기부 적립<small>나눔 원장</small></h5>' + moneyHTML(d2);
    }
  }

  /* ── 🧠 자연 · 총괄 비서실장 브리핑 ──────────────────────────
     카드를 누르면 ① 7개 부서·전원 총괄 현황 ② 바로가기 4버튼이 열립니다.
     ──────────────────────────────────────────────────────────── */
  function jyNextRule(d){
    var now = kstNow(), out = '';
    d.rules.forEach(function(r){
      if (out || !r.at) return;
      var t = nextAt(r.at, now);
      if (t) out = t;
    });
    return out;
  }

  function jayeonRowsHTML(){
    return DEPTS.map(function(d){
      var nx = jyNextRule(d);
      return '<li class="jy-row">' +
        '<span class="em">' + d.em + '</span>' +
        '<span class="nm"><b>' + esc(d.name) + '</b>' +
          '<small>' + esc(d.role) + ' ' + esc(d.lead) + ' · ' + d.crew.length + '명 · 규칙 ' + d.rules.length + '</small></span>' +
        '<span class="st ' + (d.state === 'new' ? 'wait' : 'live') + '">' +
          (d.state === 'new' ? '신설 · 대기' : '가동 중') + '</span>' +
        '<span class="nx">' + (nx ? '다음 ' + esc(nx) : '상시') + '</span>' +
      '</li>';
    }).join('');
  }

  function jayeonDetailHTML(){
    return '<div class="og-jydetail" id="ogJyDetail" hidden>' +
      DEPTS.map(function(d){
        var crew = d.crew.map(function(c){
          return '<span class="dcc' + (c.lead ? ' lead' : '') + '">' + esc(c.n) +
            (c.r ? ' · ' + esc(c.r) : '') + '</span>';
        }).join('');
        var rules = d.rules.map(function(r){
          return '<li><b>' + esc(r.when) + '</b> ' + esc(r.what) + '</li>';
        }).join('');
        return '<div class="jy-dbox">' +
          '<div class="jy-dhd">' + d.em + ' <b>' + esc(d.name) + '</b>' +
            '<span>' + d.crew.length + '명</span></div>' +
          '<div class="jy-dcc">' + crew + '</div>' +
          '<ul class="jy-drules">' + rules + '</ul>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function jayeonHTML(){
    var rules = 0;
    DEPTS.forEach(function(d){ rules += d.rules.length; });
    return '<div class="og-det-card og-jycard">' +
      '<div class="og-det-hd">' +
        '<span class="de">🧠</span>' +
        '<span class="dt"><b>자연 · 총괄 비서실장 브리핑</b>' +
          '<small>JAYEON · CHIEF OF STAFF · 대표님 지시 → 부서 배차 → 결과 취합</small></span>' +
        '<span class="dx"><span class="who">상시 대기</span>' +
          '<button type="button" class="og-det-close" data-ogclose="1" aria-label="닫기">✕</button></span>' +
      '</div>' +
      '<div class="og-jybody">' +
        '<div class="og-jyhero">' +
          '<span class="jy-face"><img class="llm llm-breathe" src="./assets/mascot/llano_mascot.webp" alt="라노 공식 마스코트 — 자연 총괄 비서실장" draggable="false" decoding="async"></span>' +
          '<span class="jy-hello"><b>무엇을 도와드릴까요?</b>' +
            '<small>' + DEPTS.length + '개 부서 · ' + N_CREW + '명 총괄 대기 중 · 상시 대기</small></span>' +
          '<span class="jy-herostats"><span><b>' + N_LIVE + '</b>24시 가동</span>' +
            '<span><b>' + N_CREW + '</b>AI 담당자</span></span>' +
        '</div>' +
        '<div class="og-jyacts">' +
          '<button type="button" class="og-act-btn" data-jyact="brief">' +
            '<b>📋 전 부서 총괄 브리핑</b><small>7개 부서 · ' + N_CREW + '명 현황 · 가동 규칙 펼치기</small></button>' +
          '<button type="button" class="og-act-btn" data-jyact="voice">' +
            '<b>🎙️ 비서 호출</b><small>화면 비서 ‘자연’ 등장</small></button>' +
          '<button type="button" class="og-act-btn" data-jyact="brain">' +
            '<b>🧠 세이지 두뇌 연결</b><small>AI 통제 두뇌 센터 즉시 열기</small></button>' +
          '<button type="button" class="og-act-btn act-pickle" data-jyact="pickle">' +
            '<b>💬 라노 자체 비서실 열기</b><small>피클형 대화 · 영구 교육 · 부서 지휘</small></button>' +
        '</div>' +
        '<div class="og-jycols">' +
          '<div class="og-jycol">' +
            '<h5><span class="n">1</span>' + DEPTS.length + '개 부서 · ' + N_CREW + '명 총괄 현황' +
              '<small>실시간 가동 규칙</small></h5>' +
            '<ul class="og-jylist">' + jayeonRowsHTML() + '</ul>' +
            jayeonDetailHTML() +
          '</div>' +
          '<div class="og-jycol">' +
            '<h5><span class="n">2</span>총괄 요약<small>등록된 실제 값</small></h5>' +
            '<div class="og-jykpis">' +
              '<div><b>' + DEPTS.length + '</b><span>전담 사업부</span></div>' +
              '<div><b>' + N_LIVE + '</b><span>24시 가동</span></div>' +
              '<div><b>' + N_CREW + '</b><span>AI 담당자</span></div>' +
              '<div><b>' + rules + '</b><span>등록 규칙</span></div>' +
            '</div>' +
            '<p class="og-jynote"><b>총괄 방식</b> — 대표님 말씀 한 번을 제가 받아 7개 부서에 나눠 내리고, ' +
              '끝난 일과 기록을 모아 이 화면에 남깁니다. 부서가 낸 실제 승인 매출의 1%는 ' +
              '담당자 이름으로 나눔 원장에 적립되고, 기부 집행은 대표님 승인 후에만 합니다.</p>' +
            '<div class="og-jykpiant">상시 대기 · 「자연아 부르기」나 🎙️ 비서 호출로 바로 깨울 수 있습니다</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function jyAct(a, ev){
    var k = a.getAttribute('data-jyact');
    if (k === 'brief'){
      var d = document.getElementById('ogJyDetail');
      if (!d) return;
      d.hidden = !d.hidden;
      a.classList.toggle('on', !d.hidden);
      if (!d.hidden){
        try { d.scrollIntoView({ behavior:'smooth', block:'nearest' }); } catch (e) {}
        toast('7개 부서 · ' + N_CREW + '명 총괄 브리핑을 폈습니다');
      } else {
        toast('총괄 브리핑을 접었습니다');
      }
      return;
    }
    if (k === 'voice'){
      try {
        if (window.__ceoOpenVoice) window.__ceoOpenVoice();
        else {
          var b = document.getElementById('btnVoiceTop') || document.querySelector('[data-act="voice"]');
          if (b) b.click();
        }
        toast('비서 ‘자연’을 부릅니다 — 말씀하세요');
      } catch (e) { toast('비서 호출을 열지 못했습니다'); }
      return;
    }
    if (k === 'brain'){
      try {
        var m = document.getElementById('brainMini') || document.querySelector('[data-act="brainhud"]');
        if (m) m.click();
        toast('세이지 AI 통제 두뇌 센터를 엽니다');
      } catch (e2) { toast('두뇌 센터를 열지 못했습니다'); }
      return;
    }
    if (k === 'pickle'){
      /* 2026-12-13 — 피클 앱 대신, 관제실 안의 「라노 자체 AI 비서실」을 엽니다.
         (피클형 대화 + 영구 교육 + 부서 지휘 · llano_pickle.js) */
      try {
        if (window.LLANO_PICKLE && window.LLANO_PICKLE.open) { window.LLANO_PICKLE.open(); toast('라노 자체 비서실을 엽니다 — 말로 시키거나 가르치세요'); }
        else { toast('비서실을 아직 불러오는 중입니다 — 잠시 뒤 다시 눌러 주세요'); }
      } catch (e3) { toast('비서실을 열지 못했습니다'); }
      return;
    }
  }

  function openJayeon(){
    var box = document.getElementById('ogDet');
    if (!box) return;
    hvHide(null, true);
    openId = 'jayeon';
    Array.prototype.forEach.call(document.querySelectorAll('.og-dcard'), function(b){ b.classList.remove('on'); });
    box.innerHTML = jayeonHTML();
    var jb = document.querySelector('.og-jayeon');
    if (jb) jb.classList.add('on');
    try { box.scrollIntoView({ behavior:'smooth', block:'start' }); } catch (e) {}
  }

  function open(id){
    var d = DEPTS.filter(function(x){ return x.id === id; })[0];
    var box = document.getElementById('ogDet');
    if (!d || !box) return;
    hvHide(null, true);
    openId = id;
    Array.prototype.forEach.call(document.querySelectorAll('.og-dcard'), function(b){
      b.classList.toggle('on', b.getAttribute('data-og') === id);
    });
    var jb = document.querySelector('.og-jayeon');
    if (jb) jb.classList.remove('on');
    box.innerHTML = detailHTML(d);
    try { box.scrollIntoView({ behavior:'smooth', block:'start' }); } catch (e) {}
  }

  function close(){
    openId = null;
    var box = document.getElementById('ogDet');
    if (box) box.innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('.og-dcard'), function(b){ b.classList.remove('on'); });
    var jb = document.querySelector('.og-jayeon');
    if (jb) jb.classList.remove('on');
  }

  /* ── 마운트 ─────────────────────────────────────────────────── */
  var mounted = false;
  function mount(){
    var root = document.getElementById('orgRoot');
    if (!root) return false;
    if (!mounted){
      root.innerHTML = heroHTML() + flowHTML() + chartHTML() + ledgerHTML();
      mounted = true;

      hvInit();                                   /* PC 호버 미리보기 */
      greetWire();                                /* 부서 클릭 인사 */
      greetWarm();                                /* 7개 인사 MP3 미리 받기 */

      buildLogo(document.getElementById('ogLogoBig'), { width:'70%', depth:0.042, period:26000, tilt:-10 });

      /* 홈 무대(위성 관제센터) 위 — 작은 3D 로고 */
      var hero = document.getElementById('d3hero');
      if (hero && !document.getElementById('ogHLogo')){
        var wrap = document.createElement('div');
        wrap.className = 'og-hlogo';
        wrap.id = 'ogHLogo';
        wrap.innerHTML = '<div id="ogLogoMini"></div>';
        hero.appendChild(wrap);
        buildLogo(document.getElementById('ogLogoMini'), { width:'88%', depth:0.045, period:15000, tilt:-9 });
      }

      root.addEventListener('click', function(ev){
        var c0 = ev.target.closest;
        var a = c0 ? ev.target.closest('[data-jyact]') : null;
        if (a){ jyAct(a, ev); return; }
        var j = c0 ? ev.target.closest('[data-jayeon]') : null;
        if (j){ openJayeon(); return; }
        var vd = c0 ? ev.target.closest('[data-ogvideo]') : null;
        if (vd){ ogVideo(vd); return; }
        var t = c0 ? ev.target.closest('[data-og]') : null;
        if (t){ open(t.getAttribute('data-og')); return; }
        var c = c0 ? ev.target.closest('[data-ogclose]') : null;
        if (c){ close(); }
      });
    }
    paintMoney();
    return true;
  }

  function onShow(){
    if (!mount()) return;
    if (!REV.ok) paintMoney();
  }

  function setRevenue(S){
    try {
      var t = (S && S.totals) || {};
      var mb = t.monthBy || {};
      REV.ok = true;
      REV.llano = n0(mb.llano);
      REV.saju = n0(mb.saju);
      REV.shop = n0(mb.shop);
      REV.monthNet = n0(t.monthNet) || (REV.llano + REV.saju + REV.shop);
      REV.today = n0(t.todayApproved);
      REV.at = new Date();
      if (mounted) paintMoney();
    } catch (e) { /* 매출을 못 받아도 화면은 그대로 */ }
  }

  window.ORG = { mount:mount, onShow:onShow, video:ogVideo, setRevenue:setRevenue, open:open, close:close,
                 openJayeon:openJayeon, data:DEPTS, jayeon:JAYEON, _spins:spins, _greet:GREET };

  /* 2026-12-28 — 세이지 실서버 통계가 새로 들어오면 조직도 배너 버전도 바로 갱신 */
  window.addEventListener('sage-live-updated', function(){
    try {
      var lv = (window.SAGE_CORE && window.SAGE_CORE.live) ? window.SAGE_CORE.live() : null;
      var txt = (lv && (lv.engine || lv.workerVer || lv.version))
        ? ((lv.engine ? '엔진 ' + lv.engine + ' 반영' : (lv.version || '')) + (lv.workerVer ? ' · 라이브 워커 ' + lv.workerVer : '') + (lv.round != null ? ' · ' + lv.round + '회차' : ''))
        : '확인 중';
      var els = document.querySelectorAll('.og-ai-ver');
      for (var i = 0; i < els.length; i++) els[i].textContent = txt;
    } catch (e) {}
  }, false);

  /* 잠금이 풀리기 전에 미리 만들지 않고, 방이 보일 때 index.html 이 onShow 를 부릅니다.
     혹시 부르지 않아도 스스로 한 번 시도합니다. */
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ mount(); });
  } else {
    mount();
  }
})();
