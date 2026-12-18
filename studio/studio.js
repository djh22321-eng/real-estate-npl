
/* ══════════════════════════════════════════════════════════════════════════
   라노 3D 버추얼 스튜디오 · AI 부동산 상담실  (2026-12-11)
   · llano.co.kr 본 화면에 <script> 한 줄로 붙는 위젯입니다.
   · shadow DOM 안에서만 동작하므로 라노의 기존 화면·기능·CSS 를 건드리지 않습니다.
   · 라노 본 화면은 viewport width=1200 이라 휴대폰에서는 화면이 축소되어 보입니다.
     스튜디오는 .vs-scale 한 겹에서 배율을 되돌려 실제 화면 크기로 띄웁니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__LLANO_VR_STUDIO__) return;

  var CSS_HREF = 'studio/studio.css?v=20261212quiet';
  var host = document.createElement('div');
  host.id = 'llanoStudioHost';
  host.setAttribute('aria-label', '라노 3D 버추얼 스튜디오');
  host.style.cssText = 'position:relative;display:block;z-index:12150;';
  document.body.appendChild(host);
  var shadow = host.attachShadow({ mode: 'open' });

  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_HREF;
  shadow.appendChild(link);

  var wrapEl = document.createElement('div');
  wrapEl.className = 'vs-scale';
  wrapEl.innerHTML = "<!-- ══════════ 부르기 버튼 (요술 램프) ══════════ -->\n<button id=\"orb\" aria-label=\"AI 실장님 부르기\">\n  <span class=\"ico\">🎙️</span>\n  <span class=\"tt\"><b>AI 실장님 부르기</b><small><i></i>서지윤 · 김도현 실장 대기</small></span>\n</button>\n\n<!-- ══════════ 누끼 홀로그램 실장 레이어 ══════════ -->\n<div id=\"vr\" aria-hidden=\"true\" data-state=\"idle\">\n  <div class=\"veil\" id=\"veil\"></div>\n  <div class=\"warp\">\n    <div class=\"puffs\"><i></i><i></i><i></i><i></i></div>\n\n    <!-- 위성 위치 컷 (브리핑할 때만) -->\n    <div class=\"mapcut\" id=\"mapcut\">\n      <canvas id=\"satCv\"></canvas>\n      <div class=\"tint\"></div>\n      <div class=\"scrim\"></div>\n      <div class=\"gridlines\"></div>\n      <div class=\"scanline\"></div>\n      <i class=\"brk tl\"></i><i class=\"brk tr\"></i><i class=\"brk bl\"></i><i class=\"brk br\"></i>\n      <div class=\"map-hud\">\n        <span class=\"chip\"><span class=\"dot\"></span><span id=\"mapTitle\">위성 위치 확인</span></span>\n        <div class=\"meta\"><span id=\"mapMeta1\">확대 —</span><span id=\"mapMeta2\">화면 폭 —</span><span>좌표는 주소 기반 추정</span></div>\n      </div>\n      <button class=\"mapclear\" id=\"mapClear\" type=\"button\" aria-label=\"배경 지우기\" title=\"배경 지우기 — 위성 지도와 브리핑 카드를 요술 램프처럼 접고 라노 화면을 시원하게 봅니다\">🧹<span class=\"lbl\">배경 지우기</span><span class=\"xb\">✕</span></button>\n      <div class=\"map-attr\">Imagery © Esri, Maxar, Earthstar Geographics</div>\n    </div>\n\n    <!-- 실장님 (누끼 · 배경 없음) -->\n    <div class=\"figure\" id=\"figure\">\n      <span class=\"rim\"></span>\n      <span class=\"beam\"></span>\n      <div class=\"base\"><i class=\"b1\"></i><i class=\"b2\"></i><i class=\"b3\"></i></div>\n      <div class=\"person\">\n        <video id=\"vm\" src=\"studio/img/cut_male.webm\" poster=\"studio/img/cut_male.png\" muted loop playsinline preload=\"auto\"></video>\n        <video id=\"vf\" class=\"a on\" src=\"studio/img/cut_female.webm\" poster=\"studio/img/cut_female.png\" muted loop playsinline preload=\"auto\"></video>\n      </div>\n    </div>\n\n    <!-- 홀로그램 말풍선 컷 -->\n    <div class=\"bubble\" id=\"bubble\">\n      <div class=\"bb-head\">\n        <img id=\"bbFace\" src=\"studio/img/face_female.jpg\" alt=\"\">\n        <div class=\"nm\"><b id=\"bbName\">서지윤 실장</b><small id=\"bbRole\">아파트·상가 권리분석 17년</small></div>\n        <span class=\"live\"><i></i>LIVE</span>\n        <button class=\"bb-more\" id=\"bbMore\">더 보기 ▾</button>\n      </div>\n      <p class=\"bb-txt\" id=\"bbTxt\"></p>\n      <div class=\"bb-chart\" id=\"bbChart\" hidden></div>\n      <div class=\"bb-foot\"><div class=\"bb-chips\" id=\"bbChips\" hidden></div>\n      <div class=\"bb-acts\" id=\"bbActs\" hidden>\n        <button class=\"pdf\" id=\"pdfBtn\">📄 PDF 바로 다운로드</button>\n        <button class=\"ghost\" id=\"detailBtn\">🔍 권리분석 상세</button>\n        <button class=\"ghost\" id=\"printBtn\">🖨️ 인쇄</button>\n      </div>\n      </div><div class=\"bb-status\"><i></i><span id=\"statusTxt\">말씀을 기다리고 있어요</span></div>\n    </div>\n\n    <!-- 상단 컨트롤 -->\n    <div class=\"topbar\" id=\"topbar\">\n      <span class=\"admin-badge\" id=\"adminBadge\" hidden title=\"관리자 모드 · 자동 수납·횟수 제한 없이 무제한 시연\">👑 관리자 무제한</span>\n      <div class=\"who2\" id=\"whoSwitch\">\n        <button data-who=\"female\" class=\"on\"><img src=\"studio/img/face_female.jpg\" alt=\"\"><span>서지윤<small>여성 · 상가</small></span></button>\n        <button data-who=\"male\"><img src=\"studio/img/face_male.jpg\" alt=\"\"><span>김도현<small>남성 · 경매</small></span></button>\n      </div>\n      <span class=\"trial\" id=\"trialChip\">1분 체험 <b id=\"trialNum\">0/2</b></span>\n      <button class=\"pillbtn\" id=\"autoBox\" title=\"20초 동안 입력이 없으면 자동으로 들어갑니다\">\n        <span class=\"cd\"><svg viewBox=\"0 0 22 22\"><circle class=\"bgc\" cx=\"11\" cy=\"11\" r=\"9\"/><circle class=\"fgc\" id=\"cdRing\" cx=\"11\" cy=\"11\" r=\"9\"/></svg><b id=\"cdNum\">20</b></span>\n        <span class=\"lbl\">자동 수납</span>\n      </button>\n      <button class=\"pillbtn icon\" id=\"hfToggle\" title=\"실시간 음성 연결\">🎧</button>\n      <button class=\"pillbtn gold\" id=\"pdfTop\" title=\"A4 2쪽 리포트 PDF 저장\">📄<span class=\"lbl\">PDF 저장</span></button>\n      <button class=\"pillbtn clearbtn\" id=\"clearBtn\" type=\"button\" aria-label=\"자료 지우기\" title=\"자료 지우기 — 뒤에 떠 있는 위성 지도·브리핑 자료만 접습니다. 비서는 그대로 남습니다\"><span class=\"ic\">🧹</span><span class=\"lbl\">자료 지우기</span><span class=\"hbx\">✕</span></button>\n      <button class=\"pillbtn hidebtn\" id=\"hideBtn\" aria-label=\"비서 숨기기\" title=\"비서 숨기기 — 바로 사라지고 오른쪽 아래 버튼으로 다시 부를 수 있습니다\"><span class=\"lbl\">비서 숨기기</span><span class=\"hbx\">✕</span></button>\n      <button class=\"pillbtn icon\" id=\"closeBtn\" aria-label=\"들어가기\">✕</button>\n    </div>\n\n    <!-- 방금 하신 말 -->\n    <div class=\"askecho\" id=\"askEcho\"><b>🎙️</b><span id=\"askEchoTxt\"></span></div>\n\n    <!-- 조회 중 표시 -->\n    <div class=\"thinkbar\" id=\"thinkbar\">\n      <b>🔎 조건에 맞는 물건을 찾고 있습니다…</b>\n      <div class=\"tsteps\"><i class=\"on\"></i><i></i><i></i><i></i></div>\n      <span id=\"thinkTxt\">주소·지적 확인</span>\n    </div>\n\n    <!-- 하단 입력 도크 -->\n    <div class=\"dock\" id=\"dock\">\n      <span class=\"hint\" id=\"dockHint\">“인천 1억대 경매” · “천리 975-1” · “프린트해 줘” · “저장해 줘”</span>\n      <input id=\"askInput\" type=\"text\" placeholder=\"주소나 질문을 말하거나 입력하세요\" autocomplete=\"off\">\n      <button class=\"mic\" id=\"mic\" aria-label=\"말로 묻기\"><svg viewBox=\"0 0 24 24\"><path d=\"M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z\"/></svg></button>\n      <button class=\"go\" id=\"send\" aria-label=\"보내기\">↑</button>\n    </div>\n  </div>\n</div>\n\n<div class=\"liveSub sr\" id=\"liveSub\"></div>\n<div class=\"toast\" id=\"toast\"></div>\n<div class=\"modal\" id=\"modal\"><div class=\"box\">\n  <div class=\"hd\"><b id=\"mTitle\">권리분석 상세</b><button class=\"x\" id=\"mClose\">✕</button></div>\n  <div class=\"bd\" id=\"mBody\"></div>\n</div></div>";
  shadow.appendChild(wrapEl);

  var ROOT = shadow;
  const $ = (s, r) => (r || ROOT).querySelector(s);
  const $$ = (s, r) => Array.from((r || ROOT).querySelectorAll(s));
  const wrap = wrapEl;
  /* 첫 페인트부터 '닫힌 점' 상태로 고정 — CSS 가 늦게 도착해도 배율이 1에서 시작하는 일이 없습니다.
     (이라는 이유로 첫 방문에 줌인이 생략되는 문제 방지) */
  try{
    const w0 = wrapEl.querySelector('.warp');
    if(w0){ w0.style.transition='none'; w0.style.transform='scale(.06)'; w0.style.opacity='0'; w0.style.filter='blur(3px)'; }
  }catch(e){}

  /* ── 배율 보정 (휴대폰: 1200px 레이아웃 → 실제 화면 크기) ────────── */
  function viewScale() {
    try {
      const iw = window.innerWidth || 1200;
      const sw = (window.screen && (window.screen.width || window.screen.availWidth)) || iw;
      /* 휴대폰: 본 화면이 width=1200 으로 고정되어 있어 innerWidth 가 화면 폭보다 훨씬 큽니다.
         그 배율만큼 스튜디오를 키워 실제 화면 크기(읽을 수 있는 크기)로 띄웁니다. */
      if (sw > 0 && iw > sw * 1.25) return Math.min(3.4, iw / sw);
    } catch (e) {}
    return 1;
  }
  function layout() {
    const z = viewScale();
    const vw = Math.max(280, Math.round((window.innerWidth || 1200) / z));
    const vh = Math.max(360, Math.round((window.innerHeight || 800) / z));
    wrap.style.width = vw + 'px';
    wrap.style.height = vh + 'px';
    wrap.style.transform = 'scale(' + z + ')';
    wrap.style.transformOrigin = '0 0';
    wrap.style.setProperty('--vs-vh', vh + 'px');
    wrap.style.setProperty('--vs-vw', vw + 'px');
    const c = wrap.classList;
    c.toggle('vs-short', vh <= 560);
    c.toggle('vs-w1200', vw <= 1200);
    c.toggle('vs-w1024', vw <= 1024);
    c.toggle('vs-mob', vw <= 940);
    c.toggle('vs-w390', vw <= 390);
  }
  layout();
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 220); });

  function boot() {
    try { layout(); } catch (e) {}
    try { fitPrev(); } catch (e) {}
  }

/* ── 실장 2인 · 물건 데이터 ─────────────────────────────────────────── */
/* ── 라노 부동산 상담실 실장 2인 (남성·여성 선택) ───────────────── */
const WHO={
  male:{key:'male',name:'김도현 실장',full:'김도현 실장 · 라노 부동산 상담실',sub:'경매·NPL·토지 현장 22년',tag:'경매 · NPL · 토지',
        face:'studio/img/face_male.jpg',b64:'face_male',video:'studio/img/cut_male.webm',poster:'studio/img/cut_male.png',
        greet:'김도현 실장이 응대합니다',voice:'male',
        greetVoice:'안녕하세요, 라노 상담실 김도현입니다. 주소나 물건을 말씀해 주세요.'},
  female:{key:'female',name:'서지윤 실장',full:'서지윤 실장 · 라노 부동산 상담실',sub:'아파트·상가 권리분석 17년',tag:'아파트 · 상가 · 권리분석',
        face:'studio/img/face_female.jpg',b64:'face_female',video:'studio/img/cut_female.webm',poster:'studio/img/cut_female.png',
        greet:'서지윤 실장이 응대합니다',voice:'female',
        greetVoice:'안녕하세요, 라노 상담실 서지윤입니다. 주소나 물건을 말씀해 주세요.'}
};
let who='female';

  /* ── 관제실(컨트롤 박스) 비서 설정 — 얼굴·누끼 영상·성우 자동 반영 (2026-12-11) ── */
  var PCFG_PERSONA = { voiceId: '' };
  function applyPersona(p) {
    if (!p || !p.id) return;
    var slot = (String(p.gender) === 'male') ? 'male' : 'female';
    if (!WHO[slot]) return;
    var W = WHO[slot];
    if (p.faceUrl) W.face = p.faceUrl;
    if (p.videoUrl) W.video = p.videoUrl;
    if (p.posterUrl) W.poster = p.posterUrl;
    if (p.name) { W.name = p.name; if ('full' in W) W.full = p.name; if ('cname' in W) W.cname = p.name; }
    PCFG_PERSONA.voiceId = String(p.voice || '');

    var vm = $('#vm'), vf = $('#vf');
    if (vm) { vm.src = WHO.male.video; vm.poster = WHO.male.poster; try { vm.load(); } catch (e0) {} }
    if (vf) { vf.src = WHO.female.video; vf.poster = WHO.female.poster; try { vf.load(); } catch (e0) {} }
    var face = $('#bbFace'); if (face) face.src = WHO[slot].face;
    var nm = $('#bbName'); if (nm) nm.textContent = WHO[slot].name + ' 실장';
    var role = $('#bbRole'); if (role) role.textContent = WHO[slot].sub;
    $$('#whoSwitch button').forEach(function (b) {
      var k = b.getAttribute('data-who'); var W2 = WHO[k]; if (!W2) return;
      var im = b.querySelector('img'); if (im) im.src = W2.face;
      var sp = b.querySelector('span'); if (sp) sp.innerHTML = W2.name.replace(' 실장','') + '<small>' + (k === 'male' ? '남성 · 경매' : '여성 · 상가') + '</small>';
    });
    who = slot;
    try { setWho(slot, { silent: true }); } catch (e1) {}
    try { ensureVideoPlaying(); } catch (e2) {}

  }
  function loadPersonaCfg() {
    try {
      fetch(apiBase() + '/ai/assistant-config', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          /* 🧪 무료 테스트 모드 스위치(서버) — 관리자로 들어온 경우에만 아래에서 실제 적용됩니다 */
          try { FT.setFlag(!!(d && d.freeTest)); } catch (e) {}
          if (!d || !d.ok || !d.updatedAt) return;      /* 관제실에서 저장한 적이 없으면 사이트 기본 그대로 */
          var want = String((d.sites || {}).llano || '');
          var list = d.personas || [], p = null;
          for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === want) p = list[i];
          if (p) applyPersona(p);
        }).catch(function () { /* 설정을 못 받아도 화면은 그대로 */ });
    } catch (e) { /* 무시 */ }
  }
function whoInfo(){ return WHO[who]||WHO.female; }

const ITEMS = {
  gyeyang: {
    id:'gyeyang', kind:'경매 · 아파트', tone:'',
    name:'계양효성해링턴플레이스 116동 405호',
    addr:'인천 계양구 서운동 230 · 서운로 34',
    court:'인천지방법원 2026타경505438',
    bid:'2026.12.15(화) 10:00 · 3차',
    dday:'D-4',
    chips:['3차 입찰','감정가 49%','HUG 확약 조건'],
    kpi:[
      {l:'실투자금', v:'6,426만'},
      {l:'예상 수익률', v:'+155.9%', hi:1},
      {l:'마지노선', v:'1억 9,350만', gold:1}
    ],
    rows:[
      ['감정가','2억 5,300만 원'],
      ['최저가','1억 2,397만 원 (감정가 49.0% · 2회 유찰)'],
      ['최근 시세','2억 5,000만 원 (2026.11.6 6층 39.88㎡)'],
      ['순이익','1억 16만 원 (매도 2억 4,000만 기준)']
    ],
    memo:'전용 39.88㎡(12.1평) · 2021.1 준공 · 1,669세대 · 대지권 21.36㎡',
    sources:[
      '법원 매각공고·매각물건명세서 인천지방법원 2026타경505438 (2026-12-11 조회)',
      '국토부 아파트·전월세 실거래가 (2026-12-11 조회)',
      'KB시세 일반가 2억 5,650만 원 · 전세 2억 5,400만~2억 6,570만 원 (2026-12-11)',
      '건축물대장·등기사항전부증명서 요약',
      '온비드 공매 물건 대조'
    ],
    next:[
      'HUG 확약서 원문과 배당내역은 법원 기록 열림(전자소송)으로 확인',
      '입찰보증금 1,239만 7,000원 준비 — 법원 지정 은행 또는 인터넷 납부',
      '4층 일조·소음·체납관리비 현장 임장 후 응찰 상한 확정',
      '라노 상담실에 확약서를 보내시면 인수 위험을 다시 계산해 드립니다'
    ],
    report:{
      tags:['경매','아파트','3차 입찰','D-4'],
      kpis:[{l:'실투자금',v:'6,426만 원'},{l:'예상 수익률',v:'+155.9%'},{l:'마지노선',v:'1억 9,350만'},{l:'입찰',v:'12.15 10:00'}],
      sections:[
        {h:'1. 물건 개요', rows:[
          ['소재지','인천광역시 계양구 서운동 230 (서운로 34)'],
          ['물건','계양효성해링턴플레이스 116동 4층 405호'],
          ['면적','전용 39.88㎡ (12.1평) · 대지권 21.36㎡ (6.5평)'],
          ['규모·준공','지상 31층·지하 2층 17개동 1,669세대 · 2021.1.27 사용승인'],
          ['사건·법원','인천지방법원 2026타경505438 (강제경매, 2026.7.8 개시)'],
          ['청구금액','1억 4,850만 원 · 배당요구종기 2026.9.8'],
          ['입찰','2026.12.15(화) 10:00 · 3차 · 입찰보증금 1,239만 7,000원']
        ]},
        {h:'2. 권리분석 요약', bullets:[
          '<b>말소기준권리</b> 2024.9.30 가압류 — 이후 등기 권리는 매각으로 전부 소멸합니다.',
          '매각으로 소멸되지 않는 권리: <b>을구 1번 주택임차권등기</b>(임차인 주진숙, 전입 2021.5.31, 보증금 1억 8,000만 원, 2024.8.12 등기).',
          '주택도시보증공사(HUG)가 보증금반환채권을 승계해 <b>배당요구(2026.9.2)</b>와 함께 잔존 보증금 포기·임차권등기 말소 <b>확약서</b>를 제출했습니다.',
          '<b>확약서 원문과 배당 결과를 확인하기 전에는 인수 0원으로 단정할 수 없습니다.</b> 조건이 어긋나면 1억 8,000만 원 인수 위험이 생깁니다.',
          '인천 계양구는 비규제지역·토지거래허가구역이 아니어서 무주택 LTV 70%, 보금자리론·디딤돌 등 정책대출을 검토할 수 있습니다(한도·잔금 기한은 은행 확인).'
        ]},
        {h:'3. 수익 계산 (표준 가정)', rows:[
          ['감정가','2억 5,300만 원'],
          ['최저가','1억 2,397만 원 (감정가의 49.0%, 2회 유찰)'],
          ['최근 시세','2억 5,000만 원 (2026.11.6 6층 39.88㎡ 실거래)'],
          ['보수적 매도가','2억 4,000만 원 (시세의 96.0%, 4층 저층 반영)'],
          ['실투자금','6,426만 원 (취득세·등기·명도·이자 포함)'],
          ['순이익','1억 16만 원 · 예상 수익률 <b>+155.9%</b>'],
          ['마지노선','목표 20% 계산 1억 9,836만 원 → 위험 반영 상한 <b>1억 9,350만 원</b>']
        ]},
        {h:'4. 시세 근거', bullets:[
          '같은 단지 전용 39.88㎡ 최근 1년 9건 평균 2억 4,700만 원.',
          '2026.11.6 6층 2억 5,000만 · 2026.10.21 8층 2억 5,300만 · 2026.4.1 1층 2억 4,000만 원.',
          '전세 2억 원(2026.11.30)·2억 1,000만 원(2026.8.10) — 전세가율 80%.',
          '월세 2026.2.20 보증금 2,000만 원 / 월 80만 원.',
          '같은 단지 116동 2103호(2026타경505103·감정 2억 6,600만)도 12/15 2차 1억 8,620만 원으로 진행 중 — 두 물건을 같은 기준으로 비교하세요.'
        ]},
        {h:'5. 입찰 전 체크리스트', checks:[
          'HUG 확약서 원문·배당 결과 확인 (잔존 보증금 0원 여부)',
          '임차권등기 말소 접수 여부 확인',
          '관리사무소 체납 관리비 승계 여부 확인',
          '4층 저층 일조·소음 현장 임장',
          '대출 한도·잔금 기한 은행 확인 (LTV 70% 가능성)',
          '입찰보증금 1,239만 7,000원 준비'
        ]},
        {h:'6. 유의사항', bullets:[
          '본 자료는 법원 매각공고·국토부 실거래·KB시세·온비드 공개자료를 바탕으로 한 추정이며 감정평가가 아닙니다.',
          '2026-12-11 조회 기준입니다. 이후 기일변경·취하·배당 변경으로 조건이 달라질 수 있습니다.',
          '투자 판단과 그 결과에 대한 책임은 이용자에게 있습니다.'
        ]}
      ]
    }
  },

  deungchon: {
    id:'deungchon', kind:'경매 · 오피스텔', tone:'',
    name:'동양하우징 제102동 304호',
    addr:'서울 강서구 등촌동 721 · 등촌로 65',
    court:'서울남부지방법원 2026타경3256',
    bid:'2026.12.15(화) 10:00 · 3차',
    dday:'D-4',
    chips:['3차 입찰','HUG 특별매각조건','전세가율 91~94%'],
    kpi:[
      {l:'실투자금', v:'9,035만'},
      {l:'예상 수익률', v:'+62.2%', hi:1},
      {l:'마지노선', v:'2억 950만', gold:1}
    ],
    rows:[
      ['감정가','2억 7,900만 원'],
      ['최저가','1억 7,856만 원 (감정가 64.0% · 2회 유찰)'],
      ['최근 시세','2억 7,800만 원 (2024.9.13 4층 37.82㎡)'],
      ['순이익','5,624만 원 (매도 2억 5,500만 기준)']
    ],
    memo:'전용 37.82㎡(11.4평) · 2019.4 준공 · 78세대 · 대지권 9.92㎡',
    sources:[
      '법원 매각공고·매각물건명세서 서울남부지방법원 2026타경3256 (2026-12-11 조회)',
      '국토부 오피스텔·전월세 실거래가 (2026-12-11 조회)',
      'KB시세 일반가 2억 5,650만 원 (2026-12-11)',
      '건축물대장(용도 표기 상이) · 등기사항전부증명서 요약',
      '온비드 공매 물건 대조'
    ],
    next:[
      'HUG 특별매각조건 확약서 원문·배당 결과 확인',
      '건축물대장 용도 확인 후 취득세(4.6%)·주택 수 산입 여부 확정',
      '폐문부재 점유자와 공용부분 체납 관리비 확인',
      '라노 상담실에 확약서를 보내시면 인수 위험을 다시 계산해 드립니다'
    ],
    report:{
      tags:['경매','오피스텔','3차 입찰','HUG 조건'],
      kpis:[{l:'실투자금',v:'9,035만 원'},{l:'예상 수익률',v:'+62.2%'},{l:'마지노선',v:'2억 950만'},{l:'입찰',v:'12.15 10:00'}],
      sections:[
        {h:'1. 물건 개요', rows:[
          ['소재지','서울특별시 강서구 등촌동 721 (등촌로 65)'],
          ['물건','동양하우징 제102동 3층 304호 (지상 11층)'],
          ['면적','전용 37.82㎡ (11.4평) · 대지권 9.92㎡ (3.0평)'],
          ['규모·준공','지상 11층·지하 3층 4개동 78세대 · 2019.4.25 사용승인'],
          ['사건·법원','서울남부지방법원 2026타경3256 (임의경매, 2026.1.19 개시)'],
          ['청구금액','3억 1,500만 원 · 배당요구종기 2026.4.21'],
          ['입찰','2026.12.15(화) 10:00 · 3차 · 입찰보증금 1,785만 6,000원']
        ]},
        {h:'2. 권리분석 요약', bullets:[
          '<b>말소기준권리</b> 2023.8.30 압류 — 이후 등기 권리는 매각으로 전부 소멸합니다. 명세서 인수 권리란 기재 없음.',
          '명세서 비고에 <b>특별매각조건</b>: HUG가 배당받지 못한 잔액의 임대차보증금 반환청구권을 포기하고 임차권등기를 말소하는 조건으로 매각.',
          '임차인 이명희 전입 2021.10.27·보증금 3억 1,500만 원 → HUG 승계·배당요구 2026.4.21. <b>보증금이 시세(2억 7,800만)보다 큽니다.</b>',
          '현황조사는 폐문부재(안내문 부착)로 실제 점유자를 만나지 못했습니다.',
          '건축물대장 용도 표기가 자료마다 달라(오피스텔/도시형생활주택·업무시설) 취득세 4.6%·주택 수 산입 여부를 계약 전 확인해야 합니다.'
        ]},
        {h:'3. 수익 계산 (표준 가정)', rows:[
          ['감정가','2억 7,900만 원'],
          ['최저가','1억 7,856만 원 (감정가의 64.0%, 2회 유찰)'],
          ['최근 시세','2억 7,800만 원 (2024.9.13 4층 37.82㎡) · KB 2억 5,650만'],
          ['보수적 매도가','2억 5,500만 원 (시세의 91.7%)'],
          ['실투자금','9,035만 원 (취득세·등기·명도·이자 포함)'],
          ['순이익','5,624만 원 · 예상 수익률 <b>+62.2%</b>'],
          ['마지노선','목표 20% 계산 2억 1,108만 원 → 위험 반영 상한 <b>2억 950만 원</b>']
        ]},
        {h:'4. 시세 근거', bullets:[
          '같은 건물 37.82㎡ 매매 2024.9.13 4층 2억 7,800만 · 2023.9.18 5층 2억 8,600만 원(최근 24개월 신규 매매 없음).',
          'KB시세 일반가 2억 5,650만 원(2026.12.11) · 전세 2억 5,400만~2억 6,570만 원 — 전세가율 91~94%.',
          '월세 2026.11.4 3층 보증금 1억/월 65만 · 2026.10.1 보증금 5,000만/월 100만 원.',
          '유찰 시 4차는 2027.2.17 1억 4,285만 원(감정가 51%)으로 내려갑니다.'
        ]},
        {h:'5. 입찰 전 체크리스트', checks:[
          'HUG 확약서 원문·배당 결과 확인 (잔존 보증금 0원)',
          '임차권등기 말소 접수 확인',
          '건축물대장 용도(오피스텔/업무시설) 확인 → 취득세·주택 수 산입',
          '폐문부재 점유자·공용부분 체납 관리비 확인',
          '오피스텔 주거용 이용 가능 여부·전입 제한 확인',
          '입찰보증금 1,785만 6,000원 준비'
        ]},
        {h:'6. 유의사항', bullets:[
          '본 자료는 법원 매각공고·국토부 실거래·KB시세 공개자료를 바탕으로 한 추정이며 감정평가가 아닙니다.',
          '2026-12-11 조회 기준이며, 이후 조건·기일이 달라질 수 있습니다.',
          '투자 판단과 그 결과에 대한 책임은 이용자에게 있습니다.'
        ]}
      ]
    }
  },

  land: {
    id:'land', kind:'토지 · 경매', tone:'',
    name:'용인시 처인구 이동읍 천리 975-1 (답)',
    addr:'경기도 용인시 처인구 이동읍 천리 975-1 외 1필지',
    court:'수원지방법원 2026타경768',
    bid:'2027.1.13(수) 10:30 · 1회차',
    dday:'D-33',
    chips:['순수 토지','감정가 100%','처인구 답 중위 37%'],
    kpi:[
      {l:'감정가', v:'1억 1,418만'},
      {l:'면적', v:'280.8평'},
      {l:'평당 감정가', v:'40.7만', gold:1}
    ],
    rows:[
      ['지목','답(농지) 917㎡ + 975-3 답 32㎡'],
      ['경매','감정 1억 1,418만 · 최저 100% (1회차)'],
      ['시세 비교','처인구 답 중위 평당 110만 (968건)'],
      ['인근 공매','송전리 574-9 대지 평당 146만 (온비드)']
    ],
    memo:'건축물 없는 순수 토지 · PNU 4146125628109750001 · 농지취득자격 확인 필요',
    sources:[
      '법원 매각공고 수원지방법원 2026타경768 필지·감정 정보 (2026-12-11 조회)',
      '국토부 토지 매매 실거래(처인구 24개월 3,106건) (2026-12-11 조회)',
      '온비드 공매 물건(이동읍 송전리 574-9 등 10건)',
      '건축물대장 조회 — 이 지번 건축물 없음(순수 토지)',
      '브이월드 토지특성·공시지가 — 응답 지연(520)으로 미확인, 재조회 필요'
    ],
    next:[
      '토지이음(eum.go.kr)에서 지목·면적·공시지가·용도지역 재확인',
      '현장에서 도로 접면(맹지 여부)·진입로 폭·형상·경사를 확인',
      '답 917㎡ — 농지취득자격증명 필요 여부를 농지은행 상담으로 확인',
      '인근 필지 실거래로 평당 가격을 다시 산정한 뒤 응찰 상한 확정'
    ],
    report:{
      tags:['토지','답(농지)','경매 1회차','면적 928.29㎡'],
      kpis:[{l:'감정가',v:'1억 1,418만'},{l:'면적',v:'928.29㎡'},{l:'평당 감정',v:'40.7만'},{l:'입찰',v:'2027.1.13'}],
      sections:[
        {h:'1. 필지 개요', rows:[
          ['소재지','경기도 용인시 처인구 이동읍 천리 975-1 외 1필지(975-3)'],
          ['지목·면적','답 917㎡ + 답 32㎡ = <b>928.29㎡ (280.8평)</b>'],
          ['건축물','없음 — 건축물대장 미등록(순수 토지)'],
          ['PNU','4146125628109750001'],
          ['공시지가','브이월드 토지특성 응답 지연(520)으로 미확인 — 토지이음에서 재조회 필요'],
          ['출처','법원 매각공고 2026타경768 필지 정보']
        ]},
        {h:'2. 경매 정보', rows:[
          ['법원·계','수원지방법원 본원 경매12계 (임의경매, 2026.8.31 개시)'],
          ['감정가','1억 1,418만 900원 · <b>최저가 100%(1회차)</b>'],
          ['입찰보증금','1,141만 8,100원 (10%)'],
          ['입찰','2027.1.13(수) 10:30~11:40'],
          ['청구금액','1억 2,000만 원 · 배당요구종기 2026.11.11'],
          ['매각 대상','천리 975-1(답 917㎡) + 975-3(답 32㎡) 일괄']
        ]},
        {h:'3. 시세 비교 (2026-12-11 조회)', rows:[
          ['처인구 토지 전체','최근 24개월 3,106건 중위 평당 <b>143만 원</b>'],
          ['지목별 중위','답 110만(968건) · 전 155만(887) · 임야 100만(765) · 대 292만(445)'],
          ['이동읍','최근 24개월 토지 매매 신고 <b>0건</b> — 동 단위 시세 없음'],
          ['인근 공매','온비드 송전리 574-9 대지 9㎡ 감정 399만(평당 146만)'],
          ['감정가 수준','평당 40.7만 원 = 처인구 답 중위(110만)의 <b>37%</b>']
        ]},
        {h:'4. 추정가와 판단', bullets:[
          '처인구 답 중위 110만 원 × 280.8평 = <b>약 3억 900만 원</b>(참고 이론값, 도로·형상·경사 미반영).',
          '감정가 1억 1,418만 원은 중위 대비 37% 수준으로 <b>저평가 후보</b>이나, 표본이 시·군·구 전체라 정밀도가 낮습니다(신뢰도 하).',
          '이동읍 자체 거래가 0건이라 실제 매도 가격은 인근 필지 실거래로 다시 확인해야 합니다.',
          '<b>맹지·도로 접면·형상·농지취득자격 확인 전에는 응찰 상한을 확정하지 마세요.</b>'
        ]},
        {h:'5. 확인 체크리스트', checks:[
          '토지이음에서 지목·면적·공시지가·용도지역 확인',
          '도로 접면(맹지 여부)과 진입로 폭 현장 확인',
          '농지취득자격증명 필요 여부 (답 917㎡)',
          '형상·경사·배수, 인접 필지와의 관계',
          '975-3 동시 매각 — 필지별 가치 배분',
          '등기부·임차인·유치권 신고 여부 확인'
        ]},
        {h:'6. 유의사항', bullets:[
          '지적(지목·면적)은 법원 매각공고 기준입니다. 브이월드 응답 지연 시 공시지가는 자동 재조회가 필요합니다.',
          '본 자료는 공개자료 기반 추정이며 감정평가가 아닙니다. 투자 판단과 책임은 이용자에게 있습니다.'
        ]}
      ]
    }
  }
};

const MARKET = {
  title:'용인시 처인구 토지 시세',
  bars:[['답',110,968],['전',155,887],['임야',100,765],['대',292,445]],
  note:'최근 24개월 처인구 토지 매매 3,106건 중위 평당 143만 원. 이동읍은 같은 기간 신고 0건이라 시·군·구 통계로 비교했습니다. 필지 단위 값은 주소를 말씀하시면 지적·공시지가까지 확인해 드립니다.'
};


/* ── 리포트 (A4 미리보기 · PDF · 인쇄 · 상세 모달) ──────────────────── */
function selectItem(item){
  current=item;
  const inner=$('#prevInner');
  if(inner){ inner.innerHTML=renderA4(item); fitPrev(); }
}

function allSections(item){
  const base=item.report.sections.slice();
  if(item.sources && item.sources.length) base.push({h:(base.length+1)+'. 근거 자료·출처', bullets:item.sources});
  if(item.next && item.next.length) base.push({h:(base.length+1)+'. 다음 단계', bullets:item.next});
  return base;
}

function renderA4(item){
  const r=item.report;
  const body = allSections(item).map(sec=>{
    let inner='';
    if(sec.rows) inner = `<table>${sec.rows.map(([k,v])=>`<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`;
    if(sec.bullets) inner = `<ul>${sec.bullets.map(b=>`<li>${b}</li>`).join('')}</ul>`;
    if(sec.checks) inner = `<ul style="list-style:none;padding-left:0">${sec.checks.map(c=>`<li>☐ ${c}</li>`).join('')}</ul>`;
    return `<h2>${sec.h}<small>LLANO</small></h2>${inner}`;
  }).join('');
  return `<div class="a4"><div class="dh">
      <img src="studio/assets/logo_small.png" alt="LLANO" style="height:28px;width:auto">
      <div class="r"><b>권리분석 리포트</b><span>${stamp()} 조회 · ${item.id.toUpperCase()}-${stampNo()}</span></div>
    </div>
    <h1>${item.name}</h1>
    <div class="sub">${item.addr} · ${item.court} · ${item.bid}</div>
    <div class="tags">${(r.tags||[]).map(t=>`<span>${t}</span>`).join('')}</div>
    <div class="kpis">${r.kpis.map(k=>`<div class="kpi"><span>${k.l}</span><b>${k.v}</b></div>`).join('')}</div>
    ${body}
    <div class="sig"><img src="${whoInfo().face}" alt=""><div><b>${whoInfo().full}</b><span>${whoInfo().sub} · llano.co.kr</span></div></div>
    <div class="note">※ 본 리포트는 법원 매각공고·국토부 실거래·KB시세·온비드 공개자료를 바탕으로 한 추정 자료이며 감정평가가 아닙니다. 투자 판단과 책임은 이용자에게 있습니다.</div>
    <div class="dfoot"><img src="studio/assets/logo_small.png" alt="" style="height:20px;width:auto"><span>라노 LLANO Discovery · llano.co.kr</span><span class="r">1 / 2</span></div></div>`;
}

function fitPrev(){
  const box=$('#prev'), inner=$('#prevInner');
  if(!box||!inner) return;
  const w=box.clientWidth;
  const k=w/794;
  inner.style.transform=`scale(${k})`;
  const pageH=Math.min(inner.offsetHeight,1123);
  box.style.height = Math.round(pageH*k)+'px';
}
window.addEventListener('resize',fitPrev);

/* PDF */
let libsReady=null;
function loadScript(src){
  return new Promise((res,rej)=>{
    const s=document.createElement('script'); s.src=src; s.onload=res; s.onerror=rej;
    document.head.appendChild(s);
  });
}
function ensureLibs(){
  if(libsReady) return libsReady;
  libsReady = (async()=>{
    if(!window.jspdf) await loadScript('studio/vendor/jspdf.umd.min.js');
    if(!window.__LLANO_FONT_G) await loadScript('studio/vendor/font-glyf.js');
    if(!window.__LLANO_IMG) await loadScript('studio/vendor/img-b64.js');
  })();
  return libsReady;
}

const PW=210, PH=297, M=14, CW=PW-M*2;
const COL={ink:[11,27,43], body:[51,65,85], muted:[122,139,133], green:[4,120,87], greenD:[6,95,70], line:[216,229,223], soft:[247,250,249], gold:[193,148,35]};

function pdfText(doc, s, x, y, o){
  o=o||{};
  doc.setFontSize(o.size||10);
  const c=o.color||COL.body;
  doc.setTextColor(c[0],c[1],c[2]);
  if(o.bold){ doc.text(String(s),x+0.13,y+0.08); }
  doc.text(String(s),x,y);
}
function pdfWrap(doc, text, maxW, size){
  doc.setFontSize(size);
  const words=String(text).split(' ');
  const lines=[]; let cur='';
  for(const w of words){
    const t=cur? cur+' '+w : w;
    if(doc.getTextWidth(t)<=maxW){ cur=t; continue; }
    if(cur) lines.push(cur);
    if(doc.getTextWidth(w)>maxW){
      let buf='';
      for(const ch of w){
        if(doc.getTextWidth(buf+ch)>maxW){ lines.push(buf); buf=ch; }
        else buf+=ch;
      }
      cur=buf;
    } else cur=w;
  }
  if(cur) lines.push(cur);
  return lines;
}
function pdfPara(doc, text, x, y, maxW, o){
  o=o||{};
  const size=o.size||9.6, lh=o.lh||(size*0.52);
  const clean=String(text).replace(/<\/?b>/g,'').replace(/&nbsp;/g,' ');
  const lines=pdfWrap(doc,clean,maxW,size);
  let yy=y;
  for(const ln of lines){ pdfText(doc,ln,x,yy,{size,color:o.color||COL.body}); yy+=lh; }
  return yy;
}

function makePdf(item){
  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({unit:'mm',format:'a4'});
  doc.addFileToVFS('NotoSansKR.ttf', window.__LLANO_FONT_G);
  doc.addFont('NotoSansKR.ttf','NotoKR','normal');
  doc.setFont('NotoKR','normal');
  const r=item.report;
  let y=0, page=1;
  const SECTIONS=allSections(item);

  function header(){
    doc.addImage(window.__LLANO_IMG.logo,'PNG',M,11,20.4,9.2);
    doc.setFontSize(8.6); doc.setTextColor(COL.muted[0],COL.muted[1],COL.muted[2]);
    const t1='권리분석 리포트'; doc.text(t1,PW-M-doc.getTextWidth(t1),13.6);
    const t2=stamp()+' 조회 · '+item.id.toUpperCase()+'-'+stampNo();
    doc.setFontSize(7.6); doc.setTextColor(150,163,156);
    doc.text(t2,PW-M-doc.getTextWidth(t2),18.4);
    doc.setDrawColor(COL.ink[0],COL.ink[1],COL.ink[2]); doc.setLineWidth(.7); doc.line(M,24,PW-M,24);
    y=34;
    if(page>1){
      pdfText(doc,item.name+' — 권리분석 리포트',M,29.4,{size:8,color:COL.muted});
      y=38;
    }
  }
  function footerAll(){
    const total=doc.getNumberOfPages();
    for(let i=1;i<=total;i++){
      doc.setPage(i);
      doc.setDrawColor(COL.line[0],COL.line[1],COL.line[2]); doc.setLineWidth(.3); doc.line(M,PH-16,PW-M,PH-16);
      doc.addImage(window.__LLANO_IMG.logo,'PNG',M,PH-13.4,13.3,6);
      doc.setFontSize(7); doc.setTextColor(150,163,156);
      doc.text('라노 LLANO Discovery · llano.co.kr · 공개자료 기반 추정',M+27,PH-10.6);
      const pt=i+' / '+total;
      doc.text(pt,PW-M-doc.getTextWidth(pt),PH-10.6);
    }
  }
  function newPage(){ doc.addPage(); page++; header(); }

  header();
  // title
  doc.setFontSize(16.5); doc.setTextColor(COL.ink[0],COL.ink[1],COL.ink[2]);
  let lines=pdfWrap(doc,item.name,CW,16.5);
  for(const ln of lines){ doc.text(ln,M+0.15,y+0.09); doc.text(ln,M,y); y+=7.2; }
  y-=1.6;
  y=pdfPara(doc,item.addr+' · '+item.court+' · '+item.bid,M,y,CW,{size:9,color:COL.muted})+2.4;
  // tags
  let tx=M;
  doc.setFontSize(8);
  (r.tags||[]).forEach(t=>{
    const w=doc.getTextWidth(t)+6;
    if(tx+w>PW-M){ tx=M; y+=6.4; }
    doc.setFillColor(236,253,245); doc.setDrawColor(167,243,208); doc.setLineWidth(.25);
    doc.roundedRect(tx,y-3.6,w,5.4,1.4,1.4,'FD');
    doc.setTextColor(COL.greenD[0],COL.greenD[1],COL.greenD[2]);
    doc.text(t,tx+3,y);
    tx+=w+2.4;
  });
  y+=6.4;
  // KPI
  const kw=(CW-3*3)/4, kh=15;
  r.kpis.forEach((k,i)=>{
    const x=M+i*(kw+3);
    doc.setFillColor(COL.soft[0],COL.soft[1],COL.soft[2]); doc.setDrawColor(COL.line[0],COL.line[1],COL.line[2]);
    doc.roundedRect(x,y,kw,kh,1.8,1.8,'FD');
    pdfText(doc,k.l,x+3,y+4.6,{size:7.4,color:COL.muted});
    pdfText(doc,k.v,x+3,y+11.4,{size:11.4,color:COL.ink,bold:1});
  });
  y+=kh+6;

  // sections
  const sections=SECTIONS;
  sections.forEach((sec,si)=>{
    if(y>PH-42){ newPage(); }
    doc.setDrawColor(COL.ink[0],COL.ink[1],COL.ink[2]); doc.setLineWidth(.3);
    pdfText(doc,sec.h,M,y,{size:10.6,color:COL.ink,bold:1});
    doc.line(M,y+1.6,PW-M,y+1.6);
    y+=6;
    if(sec.rows){
      const lw=34;
      sec.rows.forEach(([k,v])=>{
        const vl=pdfWrap(doc,String(v).replace(/<\/?b>/g,''),CW-lw-6,9);
        const h=Math.max(6.4, vl.length*4.6+2.4);
        if(y+h>PH-24){ newPage(); }
        doc.setDrawColor(COL.line[0],COL.line[1],COL.line[2]); doc.setLineWidth(.2);
        doc.rect(M,y-3.8,CW,h);
        doc.setFillColor(COL.soft[0],COL.soft[1],COL.soft[2]);
        doc.rect(M,y-3.8,lw,h,'F');
        pdfText(doc,k,M+2.4,y,{size:8.6,color:COL.muted,bold:1});
        let vy=y;
        vl.forEach(ln=>{ pdfText(doc,ln,M+lw+3,vy,{size:9,color:COL.body}); vy+=4.6; });
        y+=h;
      });
      y+=4;
    } else if(sec.bullets){
      sec.bullets.forEach(b=>{
        const bold=/<b>/.test(b);
        const clean=b.replace(/<\/?b>/g,'');
        const vl=pdfWrap(doc,clean,CW-6,9);
        if(y+vl.length*4.5>PH-24){ newPage(); }
        doc.setFillColor(COL.green[0],COL.green[1],COL.green[2]);
        doc.circle(M+1.2,y-1,0.75,'F');
        let vy=y;
        vl.forEach((ln,i2)=>{ pdfText(doc,ln,M+4.8,vy,{size:9,color:bold?COL.ink:COL.body,bold:bold&&i2===0}); vy+=4.5; });
        y=vy+1.2;
      });
      y+=3;
    } else if(sec.checks){
      sec.checks.forEach(c=>{
        const vl=pdfWrap(doc,c,CW-8,9);
        if(y+vl.length*4.5>PH-24){ newPage(); }
        doc.setDrawColor(150,163,156); doc.setLineWidth(.3);
        doc.rect(M,y-2.8,3.2,3.2);
        let vy=y;
        vl.forEach(ln=>{ pdfText(doc,ln,M+5.4,vy,{size:9,color:COL.body}); vy+=4.5; });
        y=vy+1.2;
      });
      y+=3;
    }
  });

  // signature + note
  if(y>PH-40) newPage();
  doc.setFillColor(COL.soft[0],COL.soft[1],COL.soft[2]); doc.setDrawColor(COL.line[0],COL.line[1],COL.line[2]);
  doc.roundedRect(M,y,CW,14,2,2,'FD');
  const W=whoInfo();
  doc.addImage(window.__LLANO_IMG[W.b64],'JPEG',M+2,y+2,10,10);
  pdfText(doc,W.full,M+14,y+5.6,{size:9,color:COL.ink,bold:1});
  pdfText(doc,W.sub+' · llano.co.kr',M+14,y+10,{size:7.8,color:COL.muted});
  y+=18;
  doc.setFillColor(255,253,246); doc.setDrawColor(230,210,162);
  doc.roundedRect(M,y,CW,11,2,2,'FD');
  pdfText(doc,'※ 법원 매각공고·국토부 실거래·KB시세·온비드 공개자료 기반 추정이며 감정평가가 아닙니다.',M+3,y+4.4,{size:7.4,color:[107,78,14]});
  pdfText(doc,'투자 판단과 책임은 이용자에게 있습니다.',M+3,y+8.2,{size:7.4,color:[107,78,14]});

  // 검증 가이드 — 마지막 페이지 아래 빈 공간을 상담 안내로 채웁니다.
  if(y+19+42 < PH-18){
    const gy=y+19;
    doc.setFillColor(247,250,249); doc.setDrawColor(COL.line[0],COL.line[1],COL.line[2]);
    doc.roundedRect(M,gy,CW,38,2,2,'FD');
    pdfText(doc,'이 리포트를 직접 검증하는 방법',M+4,gy+6,{size:9.6,color:COL.ink,bold:1});
    const steps=[
      ['1','법원 기록 열람','전자소송(courtauction.go.kr)에서 사건번호로 매각물건명세서·현황조사서 원문 확인'],
      ['2','지적·공시지가','토지이음(eum.go.kr)에서 지번으로 지목·면적·용도지역·공시지가 확인'],
      ['3','시세·실거래','국토부 실거래가·KB시세로 최근 거래와 전세가율 다시 확인']
    ];
    steps.forEach((s,i)=>{
      const ly=gy+12+i*8;
      doc.setFillColor(4,120,87); doc.circle(M+6.2,ly-1.1,1.7,'F');
      pdfText(doc,s[0],M+5.55,ly,{size:7.2,color:[255,255,255]});
      pdfText(doc,s[1],M+10,ly,{size:8.4,color:COL.ink,bold:1});
      pdfText(doc,s[2],M+36,ly,{size:7.8,color:COL.body});
    });
    pdfText(doc,'더 깊은 검토가 필요하시면 라노 상담실로 연락 주세요 — llano.co.kr',M+4,gy+35,{size:7.6,color:COL.muted});
  }
  footerAll();

  return doc;
}

const LOGO='studio/assets/llano_logo_h.png' /* 2026-12-18 공식 트레이드 로고 */, FACE='studio/img/face_female.jpg';

async function downloadReport(item){
  if(!item){ toast('먼저 주소를 말씀해 주세요'); return; }
  try{
    toast('리포트 파일을 만들고 있습니다…');
    await ensureLibs();
    const doc=makePdf(item);
    const safe=(item.fileBase || (item.id==='land'?'용인처인구_천리975-1':(item.id==='gyeyang'?'인천계양_효성해링턴405':'서울강서_동양하우징304'))).replace(/[\\/:*?"<>|]/g,'_');
    doc.save(`라노_권리분석리포트_${safe}_${stampNo()}.pdf`);
    toast('✅ A4 리포트(PDF)를 내려받았습니다');
  }catch(e){
    console.error(e);
    toast('PDF 생성에 실패해 인쇄 창으로 대신 열어 드립니다');
    openPrint(item);
  }
}

function openPrint(item){
  const r=item.report;
  const w=window.open('','_blank');
  if(!w){ toast('팝업이 막혀 인쇄 창을 열지 못했습니다'); return; }
  const body=allSections(item).map(sec=>{
    let inner='';
    if(sec.rows) inner=`<table>${sec.rows.map(([k,v])=>`<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`;
    if(sec.bullets) inner=`<ul>${sec.bullets.map(b=>`<li>${b}</li>`).join('')}</ul>`;
    if(sec.checks) inner=`<ul class="ck">${sec.checks.map(c=>`<li>☐ ${c}</li>`).join('')}</ul>`;
    return `<h2>${sec.h}</h2>${inner}`;
  }).join('');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${item.name} — 라노 권리분석 리포트</title>
  <style>
  @page{size:A4;margin:14mm}
  body{font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif;color:#1E293B;margin:0}
  .hd{display:flex;align-items:flex-start;border-bottom:2.5px solid #0F172A;padding-bottom:8px}
  .hd img{height:26px}.hd .r{margin-left:auto;text-align:right;font-size:9px;color:#7A8B85}
  h1{font-size:20px;margin:14px 0 4px;color:#0B1B2B}
  .sub{font-size:10.5px;color:#64748B}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:12px 0}
  .kpi{border:1px solid #DBE8E2;border-radius:6px;padding:7px 8px;background:#FBFDFC}
  .kpi span{display:block;font-size:8.5px;color:#7A8B85}.kpi b{font-size:12px;color:#0B1B2B}
  h2{font-size:11px;margin:14px 0 5px;border-bottom:1px solid #0F172A;padding-bottom:3px}
  table{width:100%;border-collapse:collapse;font-size:9.5px}
  th,td{border:1px solid #E2E8F0;padding:4px 6px;text-align:left;vertical-align:top;line-height:1.5}
  th{background:#F7FAF9;width:34mm;color:#475569;font-size:9px}
  ul{margin:0;padding-left:14px}li{font-size:9.5px;line-height:1.6;margin:2px 0}
  ul.ck{list-style:none;padding-left:0}
  .note{margin-top:10px;border:1px solid #E6D2A2;background:#FFFDF6;border-radius:6px;padding:7px 9px;font-size:8.5px;color:#6B4E0E}
  .sig{display:flex;gap:8px;align-items:center;margin-top:10px;border:1px solid #DBE8E2;border-radius:6px;padding:8px}
  .sig img{width:30px;height:30px;border-radius:50%;object-fit:cover}
  .sig b{display:block;font-size:9.5px}.sig span{font-size:8px;color:#64748B}
  .ft{margin-top:12px;border-top:1px solid #E2E8F0;padding-top:5px;font-size:7.5px;color:#8A9A94}
  </style>
  <div class="hd"><img src="${location.href.replace(/index\.html.*$/,'')}studio/assets/llano_logo_h.png"><div class="r">권리분석 리포트<br>${stamp()} 조회</div></div>
  <h1>${item.name}</h1><div class="sub">${item.addr} · ${item.court} · ${item.bid}</div>
  <div class="kpis">${r.kpis.map(k=>`<div class="kpi"><span>${k.l}</span><b>${k.v}</b></div>`).join('')}</div>
  ${body}
  <div class="sig"><img src="${location.href.replace(/index\.html.*$/,'')}${whoInfo().face}"><div><b>${whoInfo().full}</b><span>${whoInfo().sub} · llano.co.kr</span></div></div>
  <div class="note">※ 본 리포트는 공개자료 기반 추정이며 감정평가가 아닙니다. 투자 판단과 책임은 이용자에게 있습니다.</div>
  <div class="ft">라노 LLANO Discovery · llano.co.kr</div>
  <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>`);
  w.document.close();
}

/* ---------- 8. 권리분석 상세 모달 ---------- */
function openDetail(item){
  const r=item.report;
  $('#mTitle').textContent=item.name+' — 권리분석 상세';
  const sec2=r.sections.find(s=>s.h.indexOf('권리')>=0);
  const secCheck=r.sections.find(s=>s.checks);
  const secRows=r.sections[0];
  const kv=(secRows&&secRows.rows||[]).map(([k,v])=>`<i>${k}</i><b>${v}</b>`).join('');
  $('#mBody').innerHTML=`
    <div class="sub" style="font-size:12px;color:#64748B;font-weight:700">${item.addr} · ${item.court}</div>
    <div class="metrics" style="margin-top:12px;border:1px solid #E7EFEC;border-radius:10px;overflow:hidden">
      ${item.kpi.map(k=>`<div><span>${k.l}</span><b class="${k.hi?'hi':(k.gold?'gold':'')}">${k.v}</b></div>`).join('')}
    </div>
    <h5>물건 개요</h5><div class="kv">${kv}</div>
    ${sec2?`<h5>${sec2.h}</h5><ul>${sec2.bullets.map(b=>`<li>${b}</li>`).join('')}</ul>`:''}
    ${secCheck?`<h5>${secCheck.h}</h5><ul style="list-style:none;padding-left:0">${secCheck.checks.map(c=>`<li>☐ ${c}</li>`).join('')}</ul>`:''}
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
      <button class="btn btn-primary" data-dl="${item.id}">📄 리포트 파일 다운로드 (PDF)</button>
      <button class="btn btn-ghost" data-print="${item.id}">🖨️ 인쇄로 열기</button>
    </div>
    <div class="note" style="margin-top:12px;border:1px solid #E6D2A2;background:#FFFDF6;border-radius:8px;padding:9px 11px;font-size:11px;color:#6B4E0E;line-height:1.6">※ 공개자료 기반 추정이며 감정평가가 아닙니다. 투자 판단과 책임은 이용자에게 있습니다.</div>`;
  $('#modal').classList.add('on');
}

/* ── 스튜디오 앱 로직 ──────────────────────────────────────────────── */

/* ══════════════════════════════════════════════════════════════
   라노 3D 버추얼 스튜디오 · AI 부동산 상담실 (2026-12-11)
   · 외부 API 없이 미리 조회한 실제 자료로 동작합니다.
   · 실장 2인: 김도현(남성) / 서지윤(여성) — 4초 무음 영상 루프
   · PDF: jsPDF + 경량 한글 폰트(2.1MB) 를 다운로드 시점에만 불러옵니다.
   ══════════════════════════════════════════════════════════════ */
let current = ITEMS.gyeyang;

function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2600);}

/* ---------- 무대 상태 ---------- */
const statusEl=$('#statusTxt');
let thinkTimer=null, speaking=false;
function showStatus(text){ if(statusEl) statusEl.textContent=text; }
function setState(s,label){
  const el=$('#vr'); if(el) el.dataset.state=s;
  if(label) showStatus(label);
  const t=$('#talkState'); if(t) t.textContent = s==='speak'?'말하는 중':s==='think'?'분석 중':s==='listen'?'듣는 중':'대기';
}
function think(){
  setState('think','조건에 맞는 물건을 찾고 있습니다…');
  const bar=$('#thinkbar'), steps=$$('.tsteps i',bar), txt=$('#thinkTxt');
  const labels=['주소·지적 확인','실거래·공시지가 대조','경매·공매·NPL 검색','가치판단 작성'];
  let i=0;
  if(steps.length){ steps.forEach(s=>s.classList.remove('on')); steps[0].classList.add('on'); }
  if(txt) txt.textContent=labels[0];
  clearInterval(thinkTimer);
  thinkTimer=setInterval(()=>{ i++; if(i<labels.length){ if(steps[i]) steps[i].classList.add('on'); if(txt) txt.textContent=labels[i]; } },420);
}
function thinkEnd(){ clearInterval(thinkTimer); $$('.tsteps i').forEach(s=>s.classList.add('on')); }

/* ---------- 음성 ----------
   2026-12-11: 브라우저 기본 TTS(speechSynthesis)를 쓰지 않습니다. 목소리는 아래
   실시간 음성 엔진(OpenAI Realtime WebRTC)이 맡고, 이 함수는 글자만 흘려보내는 자리입니다.
   (실시간 연결이 끝내 안 되는 브라우저에서도 상담은 글자로 그대로 이어집니다.) */
function speak(text, opts){
  opts = opts || {};
  if(opts.mute) return Promise.resolve();
  return Promise.resolve();
}

/* ---------- 말풍선 (홀로그램 컷) ---------- */
const GREET_TEXT='안녕하세요, 방문해 주셔서 감사합니다. 뭘 도와드릴까요?';
let mode='greet', typeTimer=null, askEchoTimer=null;
/* 백데이터(위성·브리핑 카드)를 손님이 직접 접었는지 — 접힌 동안에는 글자가 와도 카드를 다시 펼치지 않습니다.
   새 브리핑(setMode('brief'))·인사·다시 열기에서 풀립니다. */
let backdataOff=false, backdataTimer=null;

function setMode(m){
  mode=m;
  if(m==='brief') backdataOn();          /* 새 브리핑 = 접어 둔 자료를 다시 펼칩니다 */
  const el=$('#vr'); if(!el) return;
  el.classList.toggle('greet', m==='greet');
  el.classList.toggle('brief', m==='brief');
  const h=$('#dockHint');
  if(h) h.textContent = m==='greet'
    ? '주소만 말씀하시면 위성에 띄워 브리핑해 드립니다'
    : '“인천 1억대 경매” · “천리 975-1” · “프린트해 줘” · “저장해 줘”';
}
function cutOn(){ const el=$('#vr'); if(el && !backdataOff) el.classList.add('cut-on'); }
function clearBubble(){ const b=$('#bbTxt'); if(b) b.innerHTML=''; }
function expandBubble(){ touch(); }

/* 글자를 한 자씩 — 실시간 음성은 엔진이 말하고, 화면은 여기서 같이 흐릅니다. */
async function typeLine(text, opts){
  opts=opts||{};
  const box=$('#bbTxt'); if(!box) return;
  clearInterval(typeTimer);
  box.innerHTML='';
  const span=document.createElement('span');
  const cur=document.createElement('i'); cur.className='cur';
  box.appendChild(span); box.appendChild(cur);
  cutOn(); touch();
  const full=String(text==null?'':text);
  let i=0;
  await new Promise(res=>{
    const step = full.length>240 ? 8 : 14;
    typeTimer=setInterval(()=>{
      i+=1; span.textContent=full.slice(0,i);
      if(i%14===0) box.scrollTop=box.scrollHeight;
      if(i>=full.length){ clearInterval(typeTimer); cur.remove(); res(); }
    }, step);
  });
  if(opts.hold) await new Promise(r=>setTimeout(r,opts.hold));
  touch();
}
function say(text, opts){ return typeLine(text, opts); }
function scrollThread(){ const b=$('#bbTxt'); if(b) b.scrollTop=b.scrollHeight; }
/* 실시간 자막은 말풍선(#bbTxt)이 그대로 맡으므로 따로 쌓지 않습니다. */
function liveSub(text, me){ /* no-op */ }
function addMe(text){
  const t=String(text||'').trim(); if(!t) return;
  const box=$('#askEcho'), tx=$('#askEchoTxt');
  if(box && tx){
    tx.textContent=t; box.classList.add('on');
    clearTimeout(askEchoTimer);
    askEchoTimer=setTimeout(()=>box.classList.remove('on'), 9000);
  }
  touch();
}
function addSys(text){
  const t=String(text||'').trim(); if(!t) return;
  toast(t.replace(/^[^0-9A-Za-z가-힣]+/,'').slice(0,90));
}

/* ---------- 컷 상황판: 지표 칩 · 버튼 · 시세 컷 ---------- */
function chips(item){
  const box=$('#bbChips'); if(!box) return;
  const k=(item&&(item.briefKpi||item.kpi))||[];
  if(!k.length){ box.hidden=true; box.innerHTML=''; return; }
  box.innerHTML=k.map(x=>'<span class="'+(x.hi?'hi':(x.gold?'gold':''))+'"'+(x.note?(' title="'+x.note+'"'):'')+'>'+x.l+'<b>'+x.v+'</b></span>').join('');
  box.hidden=false;
}
function acts(on){
  const el=$('#bbActs'); if(el) el.hidden=!on;
  /* 브리핑 카드의 '더 보기' — 요약이 두 줄을 넘으면 펼쳐서 전부 볼 수 있게 */
  const m=$('#bbMore'), b=$('#bubble');
  if(m){ m.style.display = on? 'inline-flex' : 'none'; }
  if(!on && b){ b.classList.remove('exp'); if(m) m.textContent='더 보기 ▾'; }
}
function chart(on){
  const el=$('#bbChart'); if(!el) return;
  if(!on){ el.hidden=true; return; }
  const bars=(MARKET&&MARKET.bars)||[];
  const max=Math.max.apply(null, bars.map(b=>b[1]).concat([1]));
  el.innerHTML=bars.map(b=>'<div><u style="height:'+Math.round(b[1]/max*74)+'px"></u><b>'+b[1]+'</b><span>'+b[0]+'</span></div>').join('');
  el.hidden=false;
}
let lastLookup=null;      /* 실제로 조회해 화면에 올린 물건 — 프린트·저장 대상 */

function addListing(item, opts){
  if(!item) return;
  current=item; lastLookup=item;
  chips(item); acts(true); chart(false);
  cutOn(); setMode('brief');
  thinkEnd(); setState('brief','브리핑을 준비했습니다');
  selectItem(item);
  touch();
}
function addMarket(){
  setMode('brief'); cutOn(); chips(null); acts(false); chart(true);
}
let upsellShown=false;
function addUpsell(){
  if(upsellShown) return; upsellShown=true;
  typeLine('더 이어서 보시려면 정회원이면 음성 물건찾기·권리분석 리포트가 무제한입니다. 첫 달 19,000원, 1건만 필요하시면 5,900원 이용권도 있습니다.', {mute:true});
}

/* ---------- 상담 시나리오 ---------- */
const SCRIPTS = {
  gyeyang:[
    '인천에서 1억대 경매 아파트 찾으시는군요. 마침 계양구 서운동에 조건에 맞는 물건이 하나 있습니다.',
    '계양효성해링턴플레이스 116동 405호입니다. 감정가 2억 5,300만 원이 두 번 유찰돼서 이번 3차 최저가가 1억 2,397만 원, 감정가의 49%까지 내려왔습니다.',
    '취득세·명도비·이자까지 넣은 실투자금이 6,426만 원이고, 2억 4,000만 원에 처분하면 순이익 1억 16만 원, 예상 수익률 155.9%로 계산됩니다.',
    '다만 임차인 보증금 1억 8,000만 원에 HUG 말소 확약이 걸려 있어서, 확약서 원문과 배당 결과를 꼭 확인하셔야 합니다. 입찰 마지노선은 1억 9,350만 원으로 잡았습니다.',
    '정리한 내용은 라노 명함 로고가 들어간 A4 권리분석 리포트로 바로 받으실 수 있습니다. 아래 카드에서 파일로 내려받으세요.'
  ],
  land:[
    '천리 975-1이군요. 건축물이 없는 순수 토지이고, 지목은 답, 합계 928.29제곱미터, 280.8평입니다.',
    '마침 같은 지번에 수원지방법원 2026타경768 임의경매가 걸려 있습니다. 감정가 1억 1,418만 원, 1회차라 최저가가 감정가의 100%, 입찰은 2027년 1월 13일입니다.',
    '평당으로 보면 감정가가 40.7만 원입니다. 처인구 답 중위가 평당 110만 원이니까 중위의 37% 수준으로, 저평가 후보로 볼 수 있습니다.',
    '다만 이동읍은 최근 24개월 토지 매매 신고가 한 건도 없고, 표본이 처인구 전체라 정밀도는 낮습니다. 맹지 여부와 도로 접면, 그리고 답은 농지취득자격증명이 필요하니 그 세 가지를 먼저 확인하셔야 합니다.',
    '필지 지적과 시세 비교까지 담은 리포트를 바로 받아보실 수 있게 준비했습니다. 아래에서 내려받으세요.'
  ],
  market:[
    '용인시 처인구 토지 시세를 정리해 드리겠습니다.',
    '최근 24개월 처인구 토지 매매 3,106건의 중위가 평당 143만 원입니다. 지목별로는 답 110만, 전 155만, 임야 100만, 대지 292만 원입니다.',
    '다만 이동읍은 같은 기간 신고된 토지 매매가 없어서 동 단위 시세는 말씀드릴 수 없습니다. 특정 필지를 말씀해 주시면 지적과 공시지가까지 확인해서 평당 기준으로 계산해 드리겠습니다.'
  ]
};

/* 하루 체험 횟수·관리자 표시는 실시간 음성 엔진(trialLeft / updateAdminUI)이 관리합니다. */

/* ---------- 명령어 ---------- */
function commandOf(t){
  const s=String(t||'').replace(/\s+/g,'');
  if(/(들어가있어|들어가줘|들어가|접어|접어줘|수납|닫아|닫어|사라져|숨어)/.test(s)) return 'min';
  if(/(프린트|인쇄)/.test(s)) return 'print';
  if(/(저장|다운로드|다운받아|pdf|피디에프)/i.test(s)) return 'save';
  if(/(나와줘|나와|나와라|나오너라|나오|불러줘|불러|깨워|등장|열어줘)/.test(s)) return 'open';
  return null;
}

/* 실제 조회 — 음성 엔진과 글자 상담이 같은 함수를 씁니다. */
async function lookupRaw(addr){
  const a=String(addr||'').trim(); if(!a) return null;
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const timer=setTimeout(()=>{ try{ ctl && ctl.abort(); }catch(e){} }, 16000);
  try{
    const res=await fetch(apiBase()+'/lookup?addr='+encodeURIComponent(a)+'&months=6',{
      headers:{Accept:'application/json'}, cache:'no-store', signal: ctl?ctl.signal:undefined
    });
    clearTimeout(timer);
    return await res.json().catch(()=>null);
  }catch(e){
    clearTimeout(timer);
    console.warn('[studio] lookup 실패', e);
    return null;
  }
}

/* 실투자금·예상 수익률·마지노선 — 리포트 4번 '수익 계산(표준 가정)'과 같은 식 */
function briefKpis(j, item){
  const au=(j && j.auction && j.auction.detail)||null, tr=tradeBest(j);
  if(au && tr && Number(au.low)){
    const use=String(au.use||'');
    const residential=!/토지|임야|답|전$|대지|공장|창고|상가|근린/.test(use);
    const rate=residential?0.011:0.046;
    const tax=Math.round(au.low*rate);
    const etc=Math.round(au.low*0.004)+(residential?5000000:10000000);
    const total=au.low+tax+etc;
    const sell=Math.round(tr.v*0.95);
    const profit=sell-total;
    const roi=total? Math.round((profit/total)*1000)/10 : 0;
    const k=total/au.low;
    const ceiling=Math.round((sell/1.3)/k);
    return [
      {l:'실투자금', v:wonK(total), note:'취득세·등기·명도비를 표준 가정으로 넣은 총투입금'},
      {l:'예상 수익률', v:(profit>=0?'+':'')+roi+'%', hi:1, note:'중위 시세의 95%로 처분했을 때'},
      {l:'마지노선', v:wonK(ceiling), gold:1, note:'수익률 30%를 남기는 입찰 상한 (감정평가가 아닙니다)'}
    ];
  }
  return (item&&item.kpi)||[];
}

/* /lookup 결과 → 화면 브리핑 문장 (숫자는 조회 결과에서만) */
function lookupSentences(j, item, asked){
  const au=(j.auction&&j.auction.detail)||null, tr=tradeBest(j), ap=j.aiAppraisal||{}, b=j.bldg||{};
  const out=[];
  out.push('말씀하신 '+(item.addr||asked)+' — '+item.name+'입니다. 위성에 띄워 놓았습니다.');
  const bk=briefKpis(j,item);
  if(au && tr){
    out.push('최저가 '+wonK(au.low)+', '+(au.fails? au.fails+'회 유찰':'신건')+', '+(tr.label||'실거래')+' 중위 '+wonK(tr.v)+'입니다. 취득세·등기·명도비를 표준 가정으로 넣으면 '+bk.map(x=>x.l+' '+x.v).join(', ')+'이고, 마지노선은 수익 30%를 남기는 입찰 상한입니다.');
  }else if(au){
    out.push('감정가 '+wonK(au.appraisal)+', 최저가 '+wonK(au.low)+', '+(au.fails||0)+'회 유찰입니다. 이 지번에 잡히는 실거래가 없어 수익률은 단정하지 않았습니다.');
  }else if(tr){
    out.push((tr.label||'실거래')+' 중위 '+wonK(tr.v)+' · '+comma(tr.count||0)+'건'+(tr.perPyeong?(' · 평당 '+wonK(tr.perPyeong)+'원'):'')+'입니다. 조회 시점에 이 지번의 법원 경매·온비드 공매는 잡히지 않았습니다.');
  }else{
    out.push('이 주소에서 잡히는 실거래·경매 자료가 없습니다. 지번을 한 번 더 확인해 주십시오.');
  }
  const sum=((j.summary&&j.summary.lines)||[]).slice(0,2).map(s=>String(s).replace(/^[^0-9A-Za-z가-힣]+/,'').trim()).filter(Boolean).join(' ');
  if(sum) out.push(sum.slice(0,300));
  out.push('아래 PDF 버튼으로 A4 두 쪽 리포트를 바로 받으실 수 있습니다. “인쇄해 줘” 하시면 인쇄 창도 열어 드립니다.');
  return out.slice(0,4);
}

async function handleAsk(text){
  text=String(text||'').trim(); if(!text) return;
  const cmd=commandOf(text);
  if(cmd==='min'){
    addSys('🎙️ “'+text+'” — 들어갑니다');
    setTimeout(()=>minimize('command'),380);
    return;
  }
  if(cmd==='open'){ if(!isOpen()) openStudio(); else greet(); return; }
  if(!isOpen()) openStudio({noVoice:true});
  expandBubble();

  if(cmd==='print' || cmd==='save'){
    if(!lastLookup){
      setMode('greet'); cutOn();
      await typeLine('네. 먼저 궁금한 주소를 말씀해 주시면 그 물건으로 리포트를 만들어 바로 '+(cmd==='print'?'인쇄':'PDF 저장')+'해 드리겠습니다.', {mute:true});
      return;
    }
    setMode('brief'); cutOn(); chips(lastLookup); acts(true);
    if(cmd==='print'){
      await typeLine('네, 지금 화면의 권리분석 리포트를 인쇄 창으로 띄워 드렸습니다. A4 두 쪽 그대로 출력하시면 됩니다.', {mute:true});
      try{ openPrint(lastLookup); }catch(e){ toast('인쇄 창을 열지 못했습니다'); }
    }else{
      await typeLine('네, 분석 리포트를 A4 두 쪽 PDF 파일로 저장해 드렸습니다. 다운로드 폴더를 확인해 주십시오.', {mute:true});
      try{ await downloadReport(lastLookup); }catch(e){ toast('PDF 저장에 실패했습니다'); }
    }
    return;
  }

  addMe(text);
  if(RT.on){
    if(!rtAskText(text)) toast('음성 연결이 잠시 끊겼습니다 · 마이크 버튼으로 다시 연결해 주세요');
    return;
  }
  if(!ADMIN.on && trialLeft()<=0){
    await say('체험이 끝났습니다. 관리자 PIN을 넣으면 제한 없이 이어집니다.', {mute:true});
    addUpsell();
    return;
  }
  trialUse(); updateTrial();

  think();
  setState('think','“'+text+'” 실제 자료를 조회하고 있습니다…');
  const j=await lookupRaw(text);
  thinkEnd();
  if(j && j.ok===true){
    const item=itemFromLookup(j, text);
    item.briefKpi=briefKpis(j,item);
    ITEMS[item.id]=item;
    selectItem(item);
    addListing(item);
    flyToAddress(item.addr||text, j.geo);
    const lines=lookupSentences(j,item,text);
    for(const line of lines){ if(!isOpen()) return; await typeLine(line); }
    addSys('🔎 실제 조회 완료 · '+(item.addr||text));
    setState('listen','다음 질문을 기다리고 있어요');
    return;
  }

  /* 조회가 안 되면 미리 분석해 둔 예시로 안내합니다. */
  const q=text.replace(/\s+/g,' ');
  let key=null;
  if(/(천리|용인.*처인|975)/.test(q) && !/시세|얼마/.test(q)) key='land';
  else if(/(토지|시세|평당|땅)/.test(q) && !/(천리|975)/.test(q)) key='market';
  else if(/(인천|경매|아파트|오피스텔|1억|2억)/.test(q)) key='gyeyang';
  else if(/(등촌|강서|서울)/.test(q)) key='deungchon';

  if(key==='market'){
    setMode('brief'); cutOn();
    for(const line of SCRIPTS.market){ if(!isOpen()) return; await typeLine(line); }
    addMarket();
    return;
  }
  if(!key){
    setMode('greet'); cutOn();
    await typeLine('말씀하신 주소는 지금 바로 조회하지 못했습니다. “인천 계양구 서운동 230”처럼 시·군·구와 지번을 함께 말씀해 주시면 위성과 실투자금까지 바로 브리핑해 드립니다.', {mute:true});
    setState('listen','다음 질문을 기다리고 있어요');
    return;
  }
  const item=ITEMS[key], lines=SCRIPTS[key];
  setMode('brief'); cutOn();
  for(let i=0;i<lines.length-1;i++){ if(!isOpen()) return; await typeLine(lines[i]); }
  selectItem(item); addListing(item);
  flyToAddress(item.addr, null);
  await typeLine(lines[lines.length-1]);
  setState('listen','다음 질문을 기다리고 있어요');
}

/* ---------- 홀로그램 열기 / 접기 (요술 램프 줌) ---------- */
let opened=false, openTimer=null;
function isOpen(){ return opened; }
function playVideos(){
  ['#vm','#vf'].forEach(sel=>{
    const v=$(sel); if(!v) return;
    try{ const p=v.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){}
  });
}
function greet(){
  if(!opened) return;
  backdataOn();
  setMode('greet');
  const el=$('#vr'); if(el) el.classList.remove('map-on');
  try{ SAT.hide(); }catch(e){}
  cutOn(); chips(null); acts(false); chart(false);
  showStatus('말씀을 기다리고 있어요');
  typeLine(GREET_TEXT, {});
}

function openStudio(opts){
  opts=opts||{};
  if(opts.who) setWho(opts.who,{silent:true});
  if(opened){
    touch();
    if(opts.item){ selectItem(opts.item); }
    if(opts.ask) setTimeout(()=>handleAsk(opts.ask), opts.askDelay||200);
    return;
  }
  opened=true;
  tmark('open');
  /* 2026-12-11 동호님 — 접속만으로 화면이 열릴 때는 세션·마이크도 미리 열지 않습니다.
     손님이 부르기 버튼·마이크를 눌렀을 때만 준비합니다. */
  if(!opts.noVoice){ try{ rtPrewarm(); }catch(e){} }
  const el=$('#vr'), orb=$('#orb');
  const warp=(function(){ try{ return el.querySelector('.warp'); }catch(e){ return null; } })();
  try{
    const r=orb?orb.getBoundingClientRect():{left:innerWidth-80,top:innerHeight-60,width:60,height:60};
    el.style.setProperty('--ox', ((r.left+r.width/2)/window.innerWidth*100)+'%');
    el.style.setProperty('--oy', ((r.top+r.height/2)/window.innerHeight*100)+'%');
  }catch(e){}
  el.classList.remove('map-on','cut-on','greet','brief','backdata-off');
  backdataOn();
  setMode(opts.brief?'brief':'greet');
  /* 요술 램프 줌인 — 첫 방문에도 눈에 보이게
     ① 닫힌 상태(작은 점·투명)를 인라인으로 확정해 한 프레임 그리고
     ② 두 번째 프레임에 is-open/on 을 붙여 0.55초 줌인으로 화면 앞까지 펼칩니다. */
  if(warp){
    try{
      warp.style.transition='none';
      warp.style.transform='scale(.06)';
      warp.style.opacity='0';
      warp.style.filter='blur(3px)';
    }catch(e){}
  }
  void el.offsetWidth;                     /* 닫힌 상태로 레이아웃 확정 */
  const unfold=()=>{
    try{
      if(warp){
        warp.style.transition='';
        warp.style.transform='';
        warp.style.opacity='';
        warp.style.filter='';
      }
      wrap.classList.add('is-open');
      el.classList.add('on'); el.setAttribute('aria-hidden','false');
    }catch(e){}
  };
  try{
    if(window.requestAnimationFrame) requestAnimationFrame(()=>requestAnimationFrame(unfold));
    else setTimeout(unfold, 32);
  }catch(e){ unfold(); }
  playVideos();
  touch(); startIdle();
  if(openTimer) clearTimeout(openTimer);
  openTimer=setTimeout(()=>{ try{ SAT.resize(); }catch(e){} }, 150);
  if(opts.item){ selectItem(opts.item); updateHolo(opts.item); }
  if(!opts.noVoice) setTimeout(()=>{ rtStart(); }, 60);
  if(!opts.silentGreet) setTimeout(()=>greet(), 520);
  if(URL_HAS_ADMIN && !ADMIN.on) setTimeout(()=>openAdminPanel(true), 900);
  if(opts.ask) setTimeout(()=>handleAsk(opts.ask), opts.askDelay||1300);
}

function minimize(reason){
  if(!opened) return;
  opened=false;
    /* 2026-12-11 — 인물·말풍선·입력바가 한 몸으로 줌아웃한 뒤에 숨깁니다(뚝 끊기지 않게) */
    try {
      var _vr0 = $('#vr'), _orb0 = $('#orb');
      if (_vr0) {
        _vr0.classList.add('closing');
        if (_orb0 && _orb0.getBoundingClientRect) {
          var _r0 = _orb0.getBoundingClientRect();
          _vr0.style.setProperty('--ox', ((_r0.left + _r0.width / 2) / Math.max(1, window.innerWidth) * 100).toFixed(2) + '%');
          _vr0.style.setProperty('--oy', ((_r0.top + _r0.height / 2) / Math.max(1, window.innerHeight) * 100).toFixed(2) + '%');
        }
        clearTimeout(_vr0.__closeT);
        _vr0.__closeT = setTimeout(function () { try { _vr0.classList.remove('closing'); } catch (e0) {} }, 520);
      }
    } catch (e) {}
  rtStop();
  const el=$('#vr');
  el.classList.remove('on','cut-on','map-on','greet','brief','backdata-off');
  backdataOff=false;
  if(backdataTimer) clearTimeout(backdataTimer);
  el.setAttribute('aria-hidden','true');
  el.dataset.state='idle';
  try{ wrap.classList.remove('is-open'); }catch(e){}
  speaking=false;
  setTimeout(()=>{
    if(opened) return;
    clearBubble(); chips(null); acts(false); chart(false);
    try{ SAT.hide(); }catch(e){}
  }, 520);
  paintCd(IDLE_MS);
  if(reason==='auto') toast('20초 동안 입력이 없어 들어갔습니다 · 부르시면 다시 나옵니다');
  if(reason==='command') toast('들어가 있습니다 · 부르시면 다시 나옵니다');
  if(reason==='button') toast('비서를 숨겼습니다 · 오른쪽 아래 AI 실장님 부르기 버튼으로 다시 부를 수 있습니다');
}

/* ---------- 자동 수납 (20초) — 2026-12-12 동호님 지시로 기본 OFF ----------
   · “들어가”라고 하기 전에는 실장님이 저절로 들어가지 않습니다.
   · 상단 [자동 수납] 버튼으로 손님이 직접 켤 수만 있게 남깁니다. */
const IDLE_MS=20000;
let autoHide=false, lastAct=Date.now(), cdTimer=null, idleTimer=null;
const CD=2*Math.PI*9;
function startIdle(){ if(!idleTimer) idleTimer=setInterval(tickIdle,200); }
function touch(){ lastAct=Date.now(); if(cdTimer) paintCd(IDLE_MS); }
function paintCd(left){
  const n=$('#cdNum'), ring=$('#cdRing');
  if(!n||!ring) return;
  if(!autoHide){ n.textContent='OFF'; ring.style.strokeDashoffset=0; return; }
  const sec=Math.ceil(left/1000);
  n.textContent=String(Math.max(0,sec));
  ring.style.strokeDashoffset=String(CD*(1-Math.max(0,left)/IDLE_MS));
}
function tickIdle(){
  if(!opened) return;
  if(speaking) lastAct=Date.now();
  /* 실시간 통화 중에는 자동으로 접지 않습니다(듣고 있는데 사라지면 안 되니까요). */
  if(RT.on) lastAct=Date.now();
  const md=$('#modal');
  if(md && md.classList.contains('on')){ lastAct=Date.now(); return; }
  const left=Math.max(0, IDLE_MS-(Date.now()-lastAct));
  paintCd(left);
  if(autoHide && left<=0) minimize('auto');
}
function setAutoHide(on){
  autoHide=!!on;
  const tg=$('#autoToggle');
  if(tg){ tg.classList.toggle('on',autoHide); tg.setAttribute('aria-pressed',String(autoHide)); }
  const box=$('#autoBox'); if(box) box.classList.toggle('on',autoHide);
  const note=$('#autoNote');
  if(note) note.textContent = autoHide? '자동 수납 20초' : '자동 수납 꺼짐';
  paintCd(IDLE_MS);
}

/* ---------- 실장 전환 ---------- */
let pauseTimer=null;
function ensureVideoPlaying(){
  const vm=$('#vm'), vf=$('#vf');
  const cur=whoInfo();
  const on=cur.key==='male'?vm:vf, off=cur.key==='male'?vf:vm;
  /* 새 실장 영상을 먼저 재생하며 겹쳐 띄우고, 이전 영상은 페이드가 끝난 뒤에 멈춥니다. */
  if(on){
    try{ const p=on.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){}
    on.classList.add('on','a');
  }
  if(off){
    off.classList.remove('on','a');
    clearTimeout(pauseTimer);
    pauseTimer=setTimeout(()=>{ try{ if(!off.classList.contains('on')) off.pause(); }catch(e){} }, 620);
  }
}
/* 브리핑 상황판(칩·버튼·위성 제목)을 이 물건으로 갱신 */
function updateHolo(item){
  if(!item) return;
  chips(item); acts(!!item);
  const t=$('#mapTitle');
  if(t){
    const where=String(item.addr||'').split('·')[0].trim();
    if(where && !/위성 위치 확인 중/.test(t.textContent)) t.textContent='위성 위치 · '+where.slice(0,26);
  }
}
function setWho(k, opts){
  opts=opts||{};
  if(!WHO[k]) return;
  const changed=(who!==k);
  who=k;
  const W=whoInfo();
  $$('#whoSwitch button').forEach(b=>b.classList.toggle('on', b.dataset.who===k));
  const nm=$('#bbName'), role=$('#bbRole'), face=$('#bbFace');
  if(nm) nm.textContent=W.name;
  if(role) role.textContent=W.sub;
  if(face) face.src=W.face;
  ensureVideoPlaying();
  selectItem(current);
  if(current){ chips(current); }
  touch();
  if(changed && RT.on) rtRestart();   /* 목소리는 세션 중에 바꿀 수 없어 새 실장으로 다시 연결합니다 */
  if(!opts.silent) toast(W.name+'으로 바뀌었습니다 · '+(k==='female'?'아파트·상가 권리분석':'경매·NPL·토지'));
}

/* ---------- 리포트 미리보기 ---------- */
function wallBars(){
  const box=$('#wallBars'); if(!box) return;
  const max=Math.max(...MARKET.bars.map(b=>b[1]));
  box.innerHTML=MARKET.bars.map(([n,v])=>`<div><u style="height:${Math.max(8,Math.round(v/max*40))}px"></u><em>${n} ${v}</em></div>`).join('');
}

/* ---------- 초기 화면 ---------- */
function initThread(){
  clearBubble(); chips(null); acts(false); chart(false);
  showStatus('말씀을 기다리고 있어요');
}

/* ---------- 접속하면 실장님이 먼저 인사 (요술 램프 줌인) ---------- */
const QS=(function(){ try{ return new URLSearchParams(location.search); }catch(e){ return {get:function(){return null;}}; } })();
let autoGreeted=false;
function autoGreet(){
  if(autoGreeted) return;
  autoGreeted=true;
  try{ if(QS.get('nogreet')==='1') return; }catch(e){}
  if(opened) return;
  openStudio({noVoice:true});     /* 마이크 권한은 사용자가 말을 걸 때 묻습니다 */
}

/* ══════════════════════════════════════════════════════════════════════
   실시간 음성 엔진 — OpenAI Realtime (WebRTC) · 2026-12-11
   · 말하는 즉시 알아듣고 바로 답합니다(브라우저 음성인식의 '인터발' 없음).
     llano-api /ai/realtime-session 이 짧은 토큰(ek_…)만 발급하고, 음성은
     브라우저 ↔ OpenAI WebRTC 로 직접 오갑니다. 키는 브라우저로 나가지 않습니다.
   · 목소리는 서버가 정합니다 — 김도현 cedar(중저음) / 서지윤 coral(나긋함), 속도 1.08.
   · 주소를 말하면 lookup_address 도구 → 라노 /lookup 실제 조회 → 카드·A4 리포트.
   · 관리자(?admin=1 + PIN)는 체험 제한·정회원 잠금 없이 무제한.
   ══════════════════════════════════════════════════════════════════════ */
function apiBase(){
  try{
    const v=(window.LLANO_API_BASE || (window.localStorage && localStorage.getItem('llanoApiBase')) || '').toString().trim();
    return (v || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/,'');
  }catch(e){ return 'https://llano-api.djh22321.workers.dev'; }
}
/* ── 첫 목소리 반응 속도 실측용 타임라인(ms) — 배포 후 라이브에서 그대로 읽습니다 ── */
const T0=performance.now();
const TIMING={};
function tmark(k){ try{ TIMING[k]=Math.round(performance.now()-T0); }catch(e){} }
function markVoice(){
  try{
    const now=performance.now();
    if(RT && RT.awaitVoiceAt){ TIMING.voiceAfterAsk=Math.round(now-RT.awaitVoiceAt); RT.awaitVoiceAt=0; }
    if(TIMING.firstPlay==null) TIMING.firstPlay=Math.round(now-T0);
  }catch(e){}
}
try{ window.__llanoTiming=TIMING; }catch(e){}
/* ══════════════════════════════════════════════════════════════════════
   일레븐랩스 성우 목소리 — 서지윤(여성 Miri) · 김도현(남성 OldTree)   2026-12-11
   · 실시간 음성(OpenAI gpt-realtime)은 듣기·대화 문맥·도구(lookup_address·
     PDF·인쇄)를 그대로 맡고, **말하는 소리**만 llano-api `/ai/tts-el` 성우
     목소리로 재생합니다.
   · 첫 문장을 빨리 떼려고 문장 끝(. ! ? …)뿐 아니라 쉼표·자연스러운 구절
     (12~26자)에서도 끊어 바로 보내고, 다음 문장들은 재생과 **동시에 미리
     받아 둡니다(prefetch 2문장)** — 문장 사이 공백을 없앱니다.
   · 월 글자 예산(Starter 4만자) 보호: 같은 문장은 서버가 30분 캐시,
     실패 2번이면 이 세션은 기존 OpenAI 음성으로 안전하게 폴백합니다.
   · 말을 끊거나 실장을 바꾸면 재생 중이던 문장을 즉시 멈추고(토큰 정리),
     다음 응답의 첫 문장부터 다시 재생합니다.
   ══════════════════════════════════════════════════════════════════════ */
const EL=(function(){
  const s={ on:true, gen:false, fails:0, until:0, buf:'', queue:[], pumping:false, tok:0,
            actx:null, an:null, cur:null, playRes:null, buf8:null, onFail:null, gender:'female',
            says:0, plays:0, lastErr:'', ahead:2, first:false, primed:new Map(), lastPlay:0 };
  function usable(){ return !!s.on && Date.now()>=s.until && !(window.__studioFT && window.__studioFT.on()); }
  function gender(){ try{ return whoInfo().voice==='male'?'male':'female'; }catch(e){ return 'female'; } }
  function ctx(){
    if(s.actx) return s.actx;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return null;
    try{ s.actx=new AC(); }catch(e){ s.actx=null; }
    return s.actx;
  }
  /* 사용자가 누른 그 순간에 소리 문을 열어 둡니다 — iOS·안드로이드의 자동재생 차단 회피.
     (포인터 이벤트 안에서 만들고 resume 해야 '재생 중' 상태가 됩니다) */
  function unlock(){
    const c=ctx(); if(!c) return false;
    try{ if(c.state==='suspended') c.resume(); }catch(e){}
    return c.state==='running';
  }
  try{
    ['pointerdown','touchstart','click'].forEach(function(ev){
      document.addEventListener(ev,function(){ try{ unlock(); }catch(e){} },{passive:true,capture:true});
    });
  }catch(e){}
  function clean(t){
    return String(t==null?'':t).replace(/<[^>]*>/g,' ').replace(/[*#_`>|~^]/g,'')
      .replace(/\[[^\]]*\]/g,' ').replace(/\(([^)]*)\)/g,' ').replace(/[·•∙]/g,', ')
      .replace(/[“”"]/g,'').replace(/\s+/g,' ').trim();
  }
  /* 쉼표·가운뎃점·공백에서 자연스럽게 끊을 자리 (12~30자)
     단 '1,234' 처럼 숫자 안의 쉼표는 건너뜁니다. */
  function softCut(str){
    for(let i=12;i<str.length && i<=30;i++){
      const c=str.charAt(i);
      if(c===','||c==='，'||c==='、'||c==='·'){
        const a=str.charAt(i-1), b=str.charAt(i+1);
        if(/[0-9]/.test(a) && /[0-9]/.test(b)) continue;
        return i+1;
      }
      if(c===' ' && i>=15) return i+1;
    }
    return -1;
  }
  /* 첫 청크 전용 — 더 짧게(6~14자) 끊어 첫 목소리가 바로 나오게 합니다.
     숫자 안의 쉼표(1,234)는 건너뜁니다. */
  function firstCut(str){
    for(let i=5;i<str.length && i<=14;i++){
      const c=str.charAt(i);
      if('。！？!?…\n'.indexOf(c)>=0) return i+1;
      if(c==='.' && !/\d/.test(str.charAt(i+1)||'')) return i+1;
      if(c===','||c==='，'||c==='、'||c==='·'){
        const a=str.charAt(i-1), b=str.charAt(i+1);
        if(/[0-9]/.test(a) && /[0-9]/.test(b)) continue;
        return i+1;
      }
      if(c===' ' && i>=6) return i+1;
    }
    return -1;
  }
  function split(text, final){
    const out=[]; let rest=String(text||'');
    while(rest.length){
      let cut=-1;
      for(let i=0;i<rest.length;i++){
        const c=rest.charAt(i);
        if('。！？!?…\n'.indexOf(c)>=0){ cut=i+1; break; }
        if(c==='.' && !/\d/.test(rest.charAt(i+1)||'')){ cut=i+1; break; }
      }
      /* 첫 발화를 빨리: 문장이 길어지면(28자↑) 쉼표·구절에서 먼저 끊습니다 */
      if(cut<0 || cut>28){
        const sc=softCut(rest);
        if(sc>0 && (cut<0 || sc<cut)) cut=sc;
      }
      /* 첫 소리 0.3초 — 응답의 첫 청크는 6~14자에서 숨 쉴 자리를 찾아 곧바로 보냅니다 */
      if(s.first && !out.length && (cut<0 || cut>14)){
        const fc=firstCut(rest);
        if(fc>0 && (cut<0 || fc<cut)) cut=fc;
      }
      if(cut<0){
        if(final){ if(rest.trim()) out.push(rest); rest=''; break; }
        if(rest.length>=42){
          const sp=rest.lastIndexOf(' ',42);
          cut=(sp>16? sp+1 : 42);
        }else break;
      }
      const piece=rest.slice(0,cut);
      rest=rest.slice(cut);
      if(piece.trim()) out.push(piece);
    }
    s.buf=rest;
    return out;
  }
  /* 재생 중이던 문장·대기열을 즉시 정리 */
  function halt(){
    s.tok++;
    s.buf=''; s.queue.length=0; s.pumping=false; s.gen=false;
    try{ if(s.playRes){ const r=s.playRes; s.playRes=null; r('abort'); } }catch(e){}
    try{ if(s.cur){ const c=s.cur; s.cur=null; c.onended=null; c.stop(); } }catch(e){}
  }
  function fetchSay(text, g){
    s.says++;
    return fetch(apiBase()+'/ai/tts-el',{
      method:'POST', cache:'no-store', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ text:text.slice(0,600), gender:g, voiceId: PCFG_PERSONA.voiceId || '', speed:1.06 })
    }).then(res=>{
      if(!res.ok){
        return res.json().catch(()=>({})).then(j=>{
          s.lastErr=String((j&&(j.error||j.message))||('HTTP '+res.status));
          if(j && j.error==='BUDGET_EXCEEDED') s.until=Date.now()+30*60*1000;
          if(j && j.error==='TTS_KEY_MISSING') s.on=false;
          return null;
        });
      }
      return res.arrayBuffer().then(ab=>{
        const c=ctx();
        if(!c||!c.decodeAudioData) return null;
        return c.decodeAudioData(ab).catch(()=>null);
      });
    }).catch(e=>{ s.lastErr=String((e&&e.message)||e); return null; });
  }
  /* 문장 하나 = {t, g, p(미리 받는 중인 약속)} — 재생과 동시에 다음 문장을 받아 둡니다 */
  function ensure(item){
    if(!item.p){
      item.p=fetchSay(item.t, item.g).then(b=> b || fetchSay(item.t, item.g));
    }
    return item.p;
  }
  function prefetch(){
    for(let i=0;i<s.ahead;i++){
      const it=s.queue[i];
      if(it && !it.p) ensure(it);
    }
  }
  function play(buf){
    return new Promise(resolve=>{
      const c=ctx();
      if(!c){ resolve('fail'); return; }
      try{ if(c.state==='suspended'){ const p=c.resume(); if(p&&p.catch) p.catch(()=>{}); } }catch(e){}
      try{
        if(!s.an){
          s.an=c.createAnalyser(); s.an.fftSize=512; s.an.smoothingTimeConstant=0.6;
          s.an.connect(c.destination);
        }
        const src=c.createBufferSource();
        src.buffer=buf; src.connect(s.an);
        s.cur=src;
        s.playRes=resolve;
        src.onended=()=>{ if(s.cur===src) s.cur=null; s.playRes=null; resolve('ok'); };
        src.start(0); s.plays++; s.lastPlay=performance.now();
        try{ markVoice(); }catch(e){}
      }catch(e){ s.playRes=null; resolve('fail'); }
    });
  }
  function pump(){
    if(s.pumping || !s.queue.length) return;
    s.pumping=true;
    const tok=s.tok;
    (function loop(){
      if(tok!==s.tok){ s.pumping=false; return; }
      const item=s.queue[0];
      if(!item){ s.pumping=false; return; }
      ensure(item).then(buf=>{
        if(tok!==s.tok){ s.pumping=false; return; }
        if(!buf){
          /* 한 문장 실패 — 그 문장만 건너뛰고 계속. 두 번 실패하면 기존 음성으로 폴백 */
          s.queue.shift();
          s.fails+=1;
          if(s.fails>=2){
            s.until=Date.now()+10*60*1000; s.queue.length=0; s.pumping=false;
            try{ if(s.onFail) s.onFail(); }catch(e){}
            return;
          }
          loop(); return;
        }
        s.queue.shift();
        prefetch();                    /* 다음 문장은 말하는 동안 미리 받아 둡니다 */
        play(buf).then(st=>{
          if(tok!==s.tok){ s.pumping=false; return; }
          if(st==='ok'){ s.fails=0; loop(); return; }
          if(st==='abort'){ s.pumping=false; return; }
          s.fails+=1;
          if(s.fails>=2){
            s.until=Date.now()+10*60*1000; s.queue.length=0; s.pumping=false;
            try{ if(s.onFail) s.onFail(); }catch(e){}
            return;
          }
          loop();
        });
      });
    })();
  }
  function enqueue(list, g){
    let n=0;
    list.map(clean).filter(Boolean).forEach(t=>{ s.queue.push({t:t, g:g, p:null}); n++; });
    if(n){ s.first=false; prefetch(); pump(); }
  }
  return {
    usable: usable,
    unlock: unlock,
    gender: gender,
    begin(g){
      halt();
      s.gen=usable();
      s.first=true;
      s.gender=(g==='male'||g==='female')?g:gender();
    },
    push(delta){ if(!s.gen) return; const d=String(delta||''); if(!d) return; s.buf+=d; const cut=split(s.buf,false); if(cut.length) enqueue(cut, s.gender); },
    end(){ if(!s.gen) return; const rest=split(s.buf,true); s.gen=false; if(rest.length) enqueue(rest, s.gender); },
    finish(){ s.buf=''; },
    stop(){ halt(); },
    speaking(){ return !!s.cur; },
    playing(){ return !!s.cur || s.queue.length>0 || s.pumping; },
    owns(){ return usable() && (!!s.gen || !!s.cur || s.queue.length>0); },
    sayOnce: function(text, g){
      if(!usable()) return Promise.resolve(false);
      const t=clean(text); if(!t) return Promise.resolve(false);
      return fetchSay(t, g||s.gender).then(b=> b? play(b): 'fail').then(st=>st==='ok');
    },
    /* 미리 받아 두기 — 인사·도구 안내처럼 문장이 정해진 소리는 기다림 없이 0초에 냅니다 */
    prime: function(text, g){
      const t=clean(text); if(!t || !usable()) return Promise.resolve(null);
      const key=(g||s.gender)+':'+t;
      if(s.primed.has(key)) return s.primed.get(key);
      const p=fetchSay(t, g||s.gender).then(b=>b||null);
      s.primed.set(key, p);
      if(s.primed.size>16){ const it=s.primed.keys(); const k0=it.next().value; if(k0!==key) s.primed.delete(k0); }
      return p;
    },
    playPrimed: function(text, g){
      const t=clean(text); if(!t) return Promise.resolve(false);
      const v=s.primed.get((g||s.gender)+':'+t) || s.primed.get(s.gender+':'+t);
      if(!v) return Promise.resolve(false);
      return Promise.resolve(v).then(b=>{
        if(!b) return false;
        if(s.cur || s.pumping || s.queue.length) return false;   /* 이미 말하는 중이면 겹치지 않게 양보 */
        return play(b).then(st=>st==='ok');
      });
    },
    level(){
      if(!s.cur || !s.an) return 0;
      if(!s.buf8 || s.buf8.length!==s.an.fftSize) s.buf8=new Uint8Array(s.an.fftSize);
      try{ s.an.getByteTimeDomainData(s.buf8); }catch(e){ return 0; }
      let sum=0; const n=s.buf8.length;
      for(let i=0;i<n;i+=2){ const v=(s.buf8[i]-128)/128; sum+=v*v; }
      const rms=Math.sqrt(sum/Math.max(1,n>>1));
      return Math.pow(Math.max(0,Math.min(1,(rms-0.006)/0.075)),0.85);
    },
    onFail(fn){ s.onFail=fn; },
    debug(){
      return { on:s.on, usable:usable(), gender:s.gender, voice:gender(), says:s.says, plays:s.plays,
        fails:s.fails, queue:s.queue.length, gen:s.gen, cur:!!s.cur, pumping:s.pumping, lastErr:s.lastErr,
        ctx:(s.actx? s.actx.state : 'none'), until:s.until, primed:s.primed.size, first:s.first };
    }
  };
})();
window.LLANO_TTS = { usable: EL.usable, say: EL.sayOnce, stop: EL.stop, level: EL.level, gender: EL.gender, debug: EL.debug };

const ADM_KEY='llano_studio_admin';
const URL_HAS_ADMIN=(function(){
  try{ return /[?&]admin=1(&|$)/.test(location.search) || /[?&]admin=1$/.test(location.hash); }catch(e){ return false; }
})();
const ADMIN={ on:false, pin:'' };

  /* ══════════════════════════════════════════════════════════════════
     🔊 브라우저 음성(speechSynthesis) 안전 재생 — 2026-12-12
     휴대폰(안드로이드 크롬)에서 소리가 조용히 사라지던 세 가지 원인을 막습니다.
       ① 사용자 제스처 없이(응답을 받은 뒤) 늦게 speak 하면 무음
          → 제스처(버튼·전송·엔터·마이크) 안에서 unlock() 으로 미리 잠금을 풉니다.
       ② cancel() 직후 같은 틱에 speak 하면 새 발화까지 취소
          → cancel 뒤 55ms 기다렸다 speak 합니다.
       ③ 발화 객체가 GC 되면 중간에 끊김
          → st.utter 로 붙잡아 두고, 한 번에 190자까지만 나눠 읽습니다.
     · voiceschanged 로 ko-KR 음성이 늦게 로드되어도 되고, 못 찾아도 lang='ko-KR' 만으로 읽습니다.
     · 한 조각이 멈춰도 watchdog 이 다음 조각으로 넘겨 busy 가 영원히 걸리지 않습니다.
     · speechSynthesis 자체가 없으면 자막은 그대로 두고 안내 문구를 띄웁니다(조용히 멈추지 않음).
     ══════════════════════════════════════════════════════════════════ */
  function makeTTS(pickVoice, onNotice, cleanFn) {
    var st = { voices: null, unlocked: false, utter: null, unlockU: null, seq: 0, wd: null,
               list: [], busy: false, done: null, g: 'female', speaks: 0, errors: 0, lastErr: '', notice: '' };
    function ss() { try { return window.speechSynthesis || null; } catch (e) { return null; } }
    function supported() { return !!(ss() && typeof window.SpeechSynthesisUtterance === 'function'); }
    function loadVoices() { try { var v = ss() ? ss().getVoices() : []; if (v && v.length) st.voices = v; } catch (e) {} }
    try { var s0 = ss(); if (s0 && s0.addEventListener) s0.addEventListener('voiceschanged', loadVoices); } catch (e) {}
    function tidy(t) { return (typeof cleanFn === 'function') ? cleanFn(t) : String(t == null ? '' : t); }
    function notice(msg) {
      st.notice = String(msg || '');
      if (typeof onNotice === 'function') { try { onNotice(st.notice); } catch (e) {} }
    }

    /* 버튼·전송·엔터·마이크 같은 '사용자 제스처' 안에서 부르세요 — 그 뒤의 비동기 발화가 허용됩니다. */
    function unlock() {
      var s = ss(); if (!s) return false;
      loadVoices();
      try { if (s.paused && s.resume) s.resume(); } catch (e) {}
      if (st.unlocked) return true;
      try {
        var u = new SpeechSynthesisUtterance(' ');
        u.lang = 'ko-KR'; u.volume = 0; u.rate = 10; u.pitch = 1;
        st.unlockU = u;                                  /* GC 로 사라지지 않게 붙잡습니다 */
        u.onend = function () { st.unlockU = null; };
        u.onerror = function () { st.unlockU = null; };
        s.speak(u);
        st.unlocked = true;
      } catch (e) { st.unlocked = false; }
      return st.unlocked;
    }
    /* 안드로이드 크롬은 긴 문장에서 소리가 끊기거나 onend 를 안 줍니다 — 190자 단위로 나눕니다. */
    function chunk(t) {
      var N = 190, out = [], s = String(t || '').trim();
      while (s.length > N) {
        var cut = 0, m = s.slice(0, N + 20).match(/[\s\S]*[.?!。？！]\s/);
        if (m && m[0].length >= N * 0.5) cut = m[0].length - 1;
        if (!cut) { var sp = s.lastIndexOf(' ', N); cut = (sp >= N * 0.4) ? sp : N; }
        var piece = s.slice(0, cut).trim();
        if (piece) out.push(piece);
        s = s.slice(cut).trim();
      }
      if (s) out.push(s);
      return out;
    }
    function one(piece, g, cb) {
      var s = ss(); if (!s) { cb(false); return; }
      var u;
      try { u = new SpeechSynthesisUtterance(piece); } catch (e) { st.errors++; st.lastErr = 'ctor:' + e; cb(false); return; }
      u.lang = 'ko-KR'; u.rate = 1.04; u.pitch = (g === 'male') ? 0.86 : 1.08;
      var v = null; try { v = pickVoice(g); } catch (e) {}
      if (v) { try { u.voice = v; } catch (e) {} }
      var my = st.seq, passed = false;
      st.utter = u; st.speaks++;
      function pass(ok) {
        if (passed) return; passed = true;
        if (st.wd) { clearTimeout(st.wd); st.wd = null; }
        if (my === st.seq) st.utter = null;
        cb(ok);
      }
      u.onend = function () { pass(true); };
      u.onerror = function (ev) {
        var er = String((ev && (ev.error || ev.type)) || 'error');
        st.errors++; st.lastErr = er;
        if (/not[-_ ]?allowed/i.test(er)) {              /* 제스처 만료 — 다음 탭에서 다시 풀립니다 */
          st.unlocked = false;
          notice('휴대폰에서 소리를 내려면 화면을 한 번 눌러 주세요');
          pass(false); return;
        }
        pass(true);                                      /* 한 조각이 실패해도 다음 조각은 계속 읽습니다 */
      };
      st.wd = setTimeout(function () { pass(true); }, Math.max(6000, piece.length * 320));
      try { if (s.paused && s.resume) s.resume(); } catch (e) {}
      try { s.speak(u); } catch (e) { st.errors++; st.lastErr = 'speak:' + e; pass(false); }
    }
    function pump() {
      if (st.busy) return;
      if (!st.list.length) { var d = st.done; st.done = null; if (d) { try { d(true); } catch (e) {} } return; }
      var item = st.list.shift(), my = st.seq;
      st.busy = true;
      one(item.t, item.g || st.g, function (ok) {
        st.busy = false;
        if (my !== st.seq) return;                       /* 취소·새 발화로 교체됨 */
        if (!ok) { st.list.length = 0; var d2 = st.done; st.done = null; if (d2) { try { d2(false); } catch (e) {} } return; }
        pump();
      });
    }
    function halt() {
      st.seq++;
      st.list.length = 0; st.busy = false;
      if (st.wd) { clearTimeout(st.wd); st.wd = null; }
      st.utter = null; st.unlockU = null;
      var d = st.done; st.done = null;
      try { var s = ss(); if (s) s.cancel(); } catch (e) {}
      return d;
    }
    function say(text, gender, done) {
      var t = tidy(text);
      if (!t) { if (done) { try { done(false); } catch (e) {} } return false; }
      if (!supported()) {
        notice('이 브라우저에서는 소리가 나오지 않아 자막으로 안내합니다');
        if (done) { try { done(false); } catch (e) {} }
        return false;
      }
      var s = ss();
      halt();
      st.g = (gender === 'male') ? 'male' : 'female';
      var list = chunk(t), i;
      for (i = 0; i < list.length; i++) st.list.push({ t: list[i], g: st.g });
      st.done = done || null;
      var my = st.seq;
      /* cancel 직후 같은 틱에 speak 하면 크롬·안드로이드에서 새 발화까지 취소됩니다 — 55ms 뒤에 */
      setTimeout(function () {
        if (my !== st.seq) return;
        try { if (s && s.paused && s.resume) s.resume(); } catch (e) {}
        pump();
      }, 55);
      return true;
    }
    function push(delta) {
      var d = String(delta || ''); if (!d) return;
      st.buf = (st.buf || '') + d;
      var last = 0, str = st.buf, piece;
      for (var i = 0; i < str.length; i++) {
        var c = str.charAt(i);
        if ('.!?。！？\n…'.indexOf(c) < 0) continue;
        if (c === '.' && /\d/.test(str.charAt(i + 1) || '')) continue;
        piece = tidy(str.slice(last, i + 1)); last = i + 1;
        if (piece) st.list.push({ t: piece, g: st.g });
      }
      st.buf = str.slice(last);
      pump();
    }
    function end() {
      var rest = tidy(st.buf || ''); st.buf = '';
      if (rest) st.list.push({ t: rest, g: st.g });
      pump();
    }
    function stop() { var d = halt(); st.buf = ''; if (d) { try { d(false); } catch (e) {} } }
    return {
      unlock: unlock, supported: supported, say: say, push: push, end: end, stop: stop,
      begin: function (g) { halt(); st.buf = ''; if (g === 'male' || g === 'female') st.g = g; },
      speaking: function () { return !!(st.busy || st.list.length); },
      stats: function () { return { speaks: st.speaks, errors: st.errors, lastErr: st.lastErr,
        unlocked: st.unlocked, voices: (st.voices || []).length, notice: st.notice }; }
    };
  }


/* ════════════════════════════════════════════════════════════════════
   🧪 4사 무료 테스트 모드 — 0원 음성 (2026-12-11)
   · 관제실 🧪 스위치(freeTest)가 ON이고, **이 화면에 관리자(대표님)로 들어와 있을 때만**
     일레븐랩스(/ai/tts-el)와 OpenAI 실시간음성(/ai/realtime-session·/ai/realtime-sdp)을
     한 번도 부르지 않고 브라우저 음성인식 + 브라우저 음성 + /ai/test-chat 으로 대화합니다.
   · 일반·유료 손님은 스위치가 켜져 있어도 그대로 실제 성우 목소리·실시간음성이 나갑니다.
   ════════════════════════════════════════════════════════════════════ */
const FT=(function(){
  const f={ flag:false, rec:null, want:false, busy:false, hist:[],
            SR: window.SpeechRecognition || window.webkitSpeechRecognition };
  function isAdmin(){ try{ return !!ADMIN.on; }catch(e){ return false; } }
  function on(){ return !!f.flag && isAdmin(); }
  function pickVoice(gender){
    try{
      const vs=window.speechSynthesis? window.speechSynthesis.getVoices():[];
      const ko=vs.filter(v=>/^ko/i.test(v.lang||''));
      if(!ko.length) return null;
      const male=gender==='male';
      const hint=male? /(male|남|Minsu|Gook|InJoon|BongJin)/i : /(female|여|Yuna|Sora|Jini|SunHi|Heami)/i;
      for(let i=0;i<ko.length;i++) if(hint.test(ko[i].name||'')) return ko[i];
      return ko[male&&ko.length>1? ko.length-1:0];
    }catch(e){ return null; }
  }
  function clean(t){
    return String(t==null?'':t).replace(/<[^>]*>/g,' ').replace(/[*#_`>|~^]/g,'')
      .replace(/\[[^\]]*\]/g,' ').replace(/\s+/g,' ').trim();
  }
  /* 브라우저 음성은 위 makeTTS 가 맡습니다(제스처 unlock · cancel 뒤 55ms · 190자 분할 · watchdog) */
  const TTS=makeTTS(pickVoice, function(msg){
    try{ addSys(msg); }catch(e){}
    try{ setState('listen', msg); }catch(e){}
  }, clean);
  try{
    ['pointerdown','touchstart','click','keydown'].forEach(function(ev){
      document.addEventListener(ev, function(){ try{ if(on()) TTS.unlock(); }catch(e){} }, { passive:true, capture:true });
    });
  }catch(e){}
  function speak(text, gender, done){ return TTS.say(text, (gender==='male')?'male':'female', done); }
  function unlock(){ try{ return TTS.unlock(); }catch(e){ return false; } }
  function stopSay(){ try{ TTS.stop(); }catch(e){} }
  function ask(q, extra){
    q=String(q||'').trim(); if(!q) return Promise.resolve('');
    f.hist.push({role:'user', text:q});
    return fetch(apiBase()+'/ai/test-chat',{
      method:'POST', cache:'no-store', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify(Object.assign({ site:'llano', plan: isAdmin()?'admin':'guest',
        message:q, history:f.hist.slice(-8), contextText: rtContextText() }, extra||{}))
    }).then(r=>r.json().catch(()=>({}))).then(d=>{
      const rep=(d&&d.ok&&d.reply)? String(d.reply):'';
      if(!rep) throw new Error((d&&(d.message||d.error))||'무료 대화에 연결하지 못했습니다');
      f.hist.push({role:'assistant', text:rep});
      return rep;
    });
  }
  function looksLikeWork(t){
    if(commandOf(t)) return true;
    return /(경매|공매|시세|실거래|권리분석|감정가|최저가|입찰|리포트|PDF|프린트|저장|내비|전화|노래|음악|들어가)/.test(t) ||
           (/(시|도)\s*\S*(구|군)|(동|읍|면|리)\s*\d|\d+-\d+/.test(t));
  }
  function heard(txt){
    const t=String(txt||'').trim(); if(!t) return;
    addMe(t);
    if(looksLikeWork(t)){
      /* 주소·경매·프린트 같은 실제 조회는 기존 무료 조회 흐름을 그대로 씁니다(비용 0) */
      f.busy=true;
      Promise.resolve(handleAsk(t)).then(()=>{
        const b=document.getElementById('bbTxt');
        const s=b? String(b.textContent||'').trim():'';
        if(s) speak(s, whoInfo().voice, ()=>{ f.busy=false; listen(); });
        else { f.busy=false; listen(); }
      }).catch(()=>{ f.busy=false; listen(); });
      return;
    }
    f.busy=true;
    setState('think','답하고 있습니다…');
    ask(t).then(rep=>{
      setMode('greet'); cutOn();
      typeLine(rep).then(()=>{ speak(rep, whoInfo().voice, ()=>{ f.busy=false; listen(); }); });
    }).catch(e=>{
      setState('listen','무료 테스트 모드 오류 · 다시 말씀해 주시거나 글로 물어보세요');
      addSys('무료 대화 오류: '+((e&&e.message)||''));
      f.busy=false;
    });
  }
  function listen(){
    if(!on() || f.busy || !isOpen()) return;
    if(!f.SR){ setState('listen','글로 물어보세요 (이 브라우저는 말로 듣기가 안 됩니다)'); return; }
    try{ if(f.rec){ f.want=false; f.rec.stop(); f.rec=null; } }catch(e){}
    let rec;
    try{ rec=new f.SR(); }catch(e){ return; }
    f.rec=rec; f.want=true;
    rec.lang='ko-KR'; rec.continuous=true; rec.interimResults=false; rec.maxAlternatives=1;
    rec.onresult=(ev)=>{
      let txt='';
      try{ txt=String(ev.results[ev.resultIndex][0].transcript||'').trim(); }catch(e){}
      if(!txt) return;
      try{ rec.stop(); }catch(e){}
      f.want=false;
      heard(txt);
    };
    rec.onerror=(ev)=>{
      const er=ev&&ev.error;
      if(er==='not-allowed' || er==='service-not-allowed'){
        f.want=false;
        addSys('마이크 권한이 막혀 있어요 · 주소창 옆 자물쇠에서 허용하거나 아래 입력칸에 글로 물어보세요');
      }
    };
    rec.onend=()=>{
      if(f.rec===rec) f.rec=null;
      if(f.want && on() && !f.busy && isOpen()) setTimeout(()=>{ if(f.want && !f.busy && on()) listen(); }, 300);
    };
    try{ rec.start(); setState('listen','무료 테스트 모드 · 듣는 중… 말씀하세요'); }
    catch(e){ f.want=false; }
  }
  function start(){
    if(!isOpen()) openStudio({noVoice:true});
    f.want=true; f.busy=false;
    try{ unlock(); }catch(e){}                    /* 🔊 이 클릭(제스처) 안에서 음성 잠금을 먼저 풉니다 */
    try{ if(RT.on) rtStop(); }catch(e){}
    addSys('🧪 무료 테스트 모드 — 일레븐랩스·실시간음성 0원');
    setState('listen','무료 테스트 모드 · 듣는 중…');
    listen();
  }
  function stop(){
    f.want=false; f.busy=false;
    try{ if(f.rec){ const r=f.rec; f.rec=null; r.stop(); } }catch(e){}
    stopSay();
    setState('listen','무료 테스트 모드');
  }
  function setFlag(v){
    f.flag=!!v;
    if(!on()){ try{ stop(); }catch(e){} }
  }
  return { on:on, flagOn:()=>!!f.flag, setFlag:setFlag, start:start, stop:stop, listen:listen,
           ask:ask, speak:speak, stopSay:stopSay, heard:heard, unlock:unlock,
           ttsStats:()=>TTS.stats(), supported:()=>!!f.SR };
})();
try{ window.__studioFT=FT; }catch(e){}
const RT={
  on:false, connecting:false, mode:'', pc:null, dc:null, mic:null, audio:null,
  ws:null, wsCtx:null, wsProc:null, outCtx:null, playAt:0, playing:[],
  token:'', model:'', voice:'', host:'', limits:{maxSeconds:180,maxTurns:4,trial:true},
  turns:0, timer:null, asstEl:null, asstText:'', speaking:false, micMuted:false,
  lastErr:'', userSpoke:false, greeted:false, pending:0, active:false, trialCharged:false,
  awaitVoiceAt:0, ackSaid:false, startedAt:0
};

/* ---------- 하루 체험 (새로고침해도 2회) ---------- */
function trialDay(){ try{ return new Date().toISOString().slice(0,10); }catch(e){ return 'x'; } }
function trialUsed(){
  try{ const o=JSON.parse(localStorage.getItem('llano_studio_trial')||'{}'); return o.day===trialDay()?(Number(o.used)||0):0; }catch(e){ return 0; }
}
function trialUse(){
  try{ localStorage.setItem('llano_studio_trial', JSON.stringify({day:trialDay(), used:trialUsed()+1})); }catch(e){}
}
function trialLeft(){ return Math.max(0, 2-trialUsed()); }
/* 체험 횟수는 '실제로 물어봤을 때' 차감 — 열어 보기만 하고 닫으면 쓰지 않습니다. */
function rtChargeTrial(){
  if(ADMIN.on || RT.trialCharged) return;
  RT.trialCharged=true; trialUse(); updateTrial();
}

/* ---------- 관리자 (PIN 인증) ---------- */
function adminLoad(){
  try{
    const raw=sessionStorage.getItem(ADM_KEY);
    if(raw){ const o=JSON.parse(raw); if(o && o.pin){ ADMIN.on=true; ADMIN.pin=String(o.pin); } }
  }catch(e){}
}
function adminSave(pin){ try{ sessionStorage.setItem(ADM_KEY, JSON.stringify({pin:String(pin||'')})); }catch(e){} }
function adminClear(){ try{ sessionStorage.removeItem(ADM_KEY); }catch(e){} }
/* 관제실(ceo)을 이 탭에서 이미 열어 둔 경우, 그 세션의 PIN으로 바로 인증할 수 있습니다.
   같은 llano.co.kr 출처의 sessionStorage 키 `ceo.pin.v1` — 값을 화면에 보여 주지 않고 확인에만 씁니다. */
function consolePin(){ try{ return String(sessionStorage.getItem('ceo.pin.v1')||'').trim(); }catch(e){ return ''; } }
async function adminVerify(pin){
  const p=String(pin||'').trim();
  if(!p) return { ok:false, message:'PIN을 넣어 주세요.' };
  try{
    const res=await fetch(apiBase()+'/ai/realtime-session',{
      method:'POST', cache:'no-store',
      headers:{ 'Content-Type':'application/json', 'X-Admin-Pin':p },
      body:JSON.stringify({ site:'llano', plan:'admin', studio:true, host:whoInfo().name.replace(' 실장',''), contextText:'관리자 PIN 확인' })
    });
    const j=await res.json().catch(()=>({}));
    if(j && j.ok) return { ok:true };
    return { ok:false, message:(j && (j.message || j.error))==='ADMIN_PIN' ? 'PIN이 맞지 않습니다.' : ((j && j.message) || 'PIN을 확인하지 못했습니다.') };
  }catch(e){ return { ok:false, message:'서버에 연결하지 못했습니다. 잠시 뒤 다시 해 주세요.' }; }
}
function setAdmin(on, pin){
  ADMIN.on=!!on; ADMIN.pin=on?String(pin||''):'';
  if(on) adminSave(ADMIN.pin); else adminClear();
  updateAdminUI();
}
function updateAdminUI(){
  const btn=$('#adminBtn'), chip=$('#trialChip'), badge=$('#adminBadge');
  if(btn){ btn.classList.toggle('on', ADMIN.on); btn.setAttribute('aria-pressed',String(ADMIN.on)); }
  if(chip) chip.style.display = ADMIN.on ? 'none' : '';
  if(badge) badge.style.display = ADMIN.on ? '' : 'none';
  const hint=$('#hintTrial');
  if(hint && ADMIN.on) hint.textContent='👑 관리자 무제한 · 제한 없이 조회·음성·PDF';
  else if(hint) hint.textContent = trialLeft()>0 ? ('오늘 체험 '+trialLeft()+'회 남음') : '오늘 체험 종료 · 관리자 PIN으로 무제한';
}
function updateTrial(){
  const n=$('#trialNum'); if(n) n.textContent=Math.min(trialUsed(),2)+'/2';
  updateAdminUI();
}
function openAdminPanel(open){
  const p=$('#adminPanel'); if(!p) return;
  p.hidden = open===false;
  if(open!==false){ const i=$('#adminPin'); if(i){ i.value=''; setTimeout(()=>{ try{ i.focus(); }catch(e){} },60); } }
  const m=$('#adminMsg'); if(m && open!==false) m.textContent='';
}
function injectAdminUI(){
  const tools=$('#topbar'), root=$('#vr');
  if(!tools || !root) return;
  const box=document.createElement('div');
  box.className='admbox';
  box.innerHTML='<button class="admtog" id="adminBtn" aria-pressed="false" title="관리자 무제한 (동호님 전용)"><span>👑</span> 관리자</button>';
  tools.insertBefore(box, tools.firstChild);
  const panel=document.createElement('div');
  panel.className='admpanel'; panel.id='adminPanel'; panel.hidden=true;
  panel.innerHTML='<b>👑 관리자 무제한</b>'
    +'<span>관제실과 같은 관리자 PIN을 넣으면 1분 체험 제한·정회원 잠금 없이 음성·조회·PDF를 모두 쓰십니다.</span>'
    +'<div class="row"><input id="adminPin" type="password" inputmode="numeric" autocomplete="off" maxlength="32" placeholder="관리자 PIN"><button id="adminOk">확인</button><button id="adminCancel">취소</button></div>'
    +'<em id="adminMsg"></em>';
  root.appendChild(panel);
  const btn=$('#adminBtn');
  if(btn) btn.onclick=async()=>{
    if(ADMIN.on){ setAdmin(false); toast('관리자 모드를 껐습니다 · 1분 체험으로 돌아갑니다'); if(RT.on) rtRestart(); return; }
    /* 관제실을 이 탭에서 열어 둔 상태라면 그 PIN으로 바로 인증합니다 — 눌러서 바로 무제한. */
    const cp=consolePin();
    if(cp){
      toast('관제실 PIN으로 확인하고 있습니다…');
      const r=await adminVerify(cp);
      if(r.ok){ setAdmin(true, cp); toast('👑 관리자 무제한 — 제한 없이 사용합니다'); if(RT.on) rtRestart(); return; }
    }
    openAdminPanel(true);
  };
  const ok=$('#adminOk'), cancel=$('#adminCancel'), input=$('#adminPin');
  if(cancel) cancel.onclick=()=>openAdminPanel(false);
  if(ok) ok.onclick=async()=>{
    const m=$('#adminMsg'); if(m) m.textContent='확인 중…';
    const r=await adminVerify(input?input.value:'');
    if(r.ok){
      setAdmin(true, input?input.value:'');
      openAdminPanel(false);
      toast('👑 관리자 무제한 — 제한 없이 사용합니다');
      if(RT.on) rtRestart();
    } else if(m) m.textContent='❌ '+r.message;
  };
  if(input) input.addEventListener('keydown',e=>{ if(e.key==='Enter' && ok) ok.click(); });
}

/* ---------- OpenAI 음성 음소거 · 말하는 동안 마이크 잠금 ----------
   소리는 오직 성우(/ai/tts-el) 한 곳에서만 나게 합니다.
   · WebRTC 로 오는 OpenAI 음성은 muted + volume 0 + 수신 트랙 끔 — 두 목소리가 겹치지(울림) 않습니다.
   · 성우가 말하는 동안에는 마이크 트랙을 잠깐 끔 — 폰 스피커 소리가 다시 들어와 자기 말을 끊지 않습니다.
     문장 사이 틈(무음)에서는 곷바로 다시 열어 사용자가 언제든 끼어들 수 있습니다. */
function rtAudioGate(silent){
  try{
    if(RT.audio){
      try{ RT.audio.muted=!!silent; }catch(e){}
      try{ RT.audio.volume = silent? 0 : 1; }catch(e){}
      const p=RT.audio.play(); if(p&&p.catch) p.catch(()=>{});
    }
  }catch(e){}
  try{
    if(RT.pc) RT.pc.getReceivers().forEach(r=>{ try{ if(r.track) r.track.enabled=!silent; }catch(e){} });
  }catch(e){}
}
let micGateT=null, micGateOn=false;
function micGate(on){
  on=!!on;
  if(on===micGateOn) return;
  micGateOn=on;
  try{ if(RT.mic) RT.mic.getAudioTracks().forEach(t=>{ try{ t.enabled=!(on||RT.micMuted); }catch(e){} }); }catch(e){}
  const mic=$('#mic'); if(mic) mic.classList.toggle('muted', on || RT.micMuted);
}
function micGateStart(){
  micGateStop();
  micGateT=setInterval(()=>{
    try{
      const loud = (EL.speaking && EL.speaking()) || (EL.level && EL.level()>0.02);
      micGate(loud);
    }catch(e){}
  }, 120);
}
function micGateStop(){ clearInterval(micGateT); micGateT=null; micGate(false); }

/* ---------- 세션 만들기 ---------- */
function rtContextText(){
  const it=current||{};
  const out=[];
  out.push('페이지: 라노 부동산 3D 버추얼 스튜디오 (llano.co.kr)');
  out.push('지금 응대하는 실장: '+whoInfo().name+' ('+whoInfo().sub+')');
  out.push('화면에 떠 있는 브리핑: '+(it.name||'없음')+' / '+(it.addr||''));
  if(it.kpi && it.kpi.length) out.push('화면 핵심 숫자: '+it.kpi.map(k=>k.l+' '+k.v).join(' · '));
  out.push('이용자: '+(ADMIN.on?'관리자(무제한)':'무료 방문자(1분 체험)'));
  out.push('주소를 말하면 lookup_address 도구로 실제 조회한 뒤 그 값만 말한다.');
  return out.join('\n');
}
async function rtSession(){
  const plan=ADMIN.on?'admin':'guest';
  const headers={'Content-Type':'application/json'};
  if(ADMIN.on) headers['X-Admin-Pin']=ADMIN.pin;
  const res=await fetch(apiBase()+'/ai/realtime-session',{
    method:'POST', cache:'no-store', headers:headers,
    body:JSON.stringify({
      site:'llano', plan:plan, studio:true, host:whoInfo().name.replace(' 실장',''),
      /* 2026-12-11 동호님 — 손님이 먼저 말하기 전에는 인사를 먼저 하지 않습니다.
         세션 지침에서도 첫 인사 문장을 빼고, 말을 걸어 오면 그때 답합니다. */
      noGreet: true,
      contextText: rtContextText()
    })
  });
  const j=await res.json().catch(()=>({}));
  if(!j || !j.ok || !j.clientSecret || !j.clientSecret.value){
    const err=new Error((j && (j.error||j.message)) || ('HTTP '+res.status));
    err.status=res.status; err.payload=j;
    if(res.status===401) ADMIN.on=false, adminClear(), updateAdminUI();
    throw err;
  }
  RT.token=j.clientSecret.value;
  RT.model=j.model || 'gpt-realtime';
  RT.voice=j.voice || '';
  RT.host=j.host || '';
  RT.limits=j.limits || {maxSeconds:180,maxTurns:4,trial:true};
  return j;
}

/* ---------- WebRTC 연결 ---------- */
function rtSupported(){ return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function rtWaitIce(pc, ms){
  return new Promise(res=>{
    let done=false;
    const fin=()=>{ if(done) return; done=true; try{ pc.removeEventListener('icegatheringstatechange',chk); }catch(e){} res(); };
    const chk=()=>{ if(pc.iceGatheringState==='complete') fin(); };
    try{ pc.addEventListener('icegatheringstatechange',chk); }catch(e){}
    setTimeout(fin, ms||2200);
  });
}
function rtSend(obj){
  try{
    if(RT.mode==='ws' && RT.ws && RT.ws.readyState===1){ RT.ws.send(JSON.stringify(obj)); return true; }
    if(RT.dc && RT.dc.readyState==='open'){ RT.dc.send(JSON.stringify(obj)); return true; }
  }catch(e){}
  return false;
}
/* 답변 요청 — 앞 답변이 아직 말하는 중이면 취소하고 새로 시작합니다(서버가 '이미 응답 중'으로 거절하는 것을 막습니다). */
function rtRespond(instructions){
  const body={ output_modalities:['audio'] };
  if(instructions) body.instructions=instructions;
  const send=()=>rtSend({ type:'response.create', response:body });
  if(RT.active){ try{ rtSend({type:'response.cancel'}); }catch(e){} RT.active=false; setTimeout(send, 280); }
  else send();
}
async function rtWebrtc(){
  RT.pc=new window.RTCPeerConnection({
    iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]
  });
  RT.audio=document.createElement('audio');
  RT.audio.autoplay=true; RT.audio.setAttribute('playsinline',''); RT.audio.style.display='none';
  wrap.appendChild(RT.audio);
  RT.pc.ontrack=(ev)=>{
    try{
      RT.audio.srcObject=ev.streams[0];
      rtAudioGate(true);                    /* 성우 목소리와 겹치지 않게 OpenAI 음성은 처음부터 음소거 */
      const p=RT.audio.play(); if(p&&p.catch) p.catch(()=>{});
    }catch(e){}
  };
  RT.pc.onconnectionstatechange=()=>{
    const st=RT.pc && RT.pc.connectionState;
    if(st==='failed' && RT.on) rtFail('음성 연결이 끊어졌습니다. 마이크를 한 번 더 눌러 주세요.');
  };
  try{
    const mic=await rtMic();
    if(mic) mic.getAudioTracks().forEach(t=>{ try{ t.contentHint='speech'; }catch(e){} RT.pc.addTrack(t, RT.mic); });
  }catch(e){
    RT.micOk=false;
  }
  try{ if(!RT.pc.getTransceivers().length) RT.pc.addTransceiver('audio',{direction:'sendrecv'}); }catch(e){}
  RT.dc=RT.pc.createDataChannel('oai-events');
  RT.dc.addEventListener('message',e=>{ let ev=null; try{ ev=JSON.parse(e.data); }catch(err){ return; } rtEvent(ev); });
  RT.dc.addEventListener('open',()=>{ RT.mode='webrtc'; rtOpened(); });
  RT.dc.addEventListener('close',()=>{ if(RT.on && RT.mode==='webrtc') rtFail('음성 세션이 닫혔습니다. 마이크를 다시 눌러 주세요.'); });
  const offer=await RT.pc.createOffer();
  await RT.pc.setLocalDescription(offer);
  await rtWaitIce(RT.pc,2200);
  const sdp=(RT.pc.localDescription && RT.pc.localDescription.sdp) || offer.sdp;
  if(!/a=candidate:/.test(sdp)) throw new Error('no-ice');
  let res=null;
  try{
    res=await fetch('https://api.openai.com/v1/realtime/calls',{
      method:'POST', body:sdp,
      headers:{ Authorization:'Bearer '+RT.token, 'Content-Type':'application/sdp' }
    });
  }catch(e){ res=null; }
  if(!res || !res.ok){
    res=await fetch(apiBase()+'/ai/realtime-sdp',{
      method:'POST', body:sdp,
      headers:{ 'Content-Type':'application/sdp', 'X-RT-Token':RT.token }
    });
  }
  if(!res || !res.ok) throw new Error('sdp-'+(res?res.status:'net'));
  await RT.pc.setRemoteDescription({type:'answer', sdp:await res.text()});
  await new Promise((resolve,reject)=>{
    const t0=Date.now();
    const tick=()=>{
      if(RT.dc && RT.dc.readyState==='open') return resolve();
      if(Date.now()-t0>4000) return reject(new Error('dc-timeout'));
      setTimeout(tick,120);
    };
    tick();
  });
}

/* ── 2순위 연결: WebSocket(PCM) — UDP·ICE 가 막힌 망에서도 대화 ── */
function rtB64(bytes){
  let s='';
  const CH=0x8000;
  for(let i=0;i<bytes.length;i+=CH) s+=String.fromCharCode.apply(null, bytes.subarray(i,i+CH));
  return btoa(s);
}
function rtBytes(b64){
  const bin=atob(b64); const out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i);
  return out;
}
function rtDown(f32,inRate,outRate){
  if(!inRate || inRate===outRate) return f32;
  const ratio=inRate/outRate, len=Math.floor(f32.length/ratio), out=new Float32Array(len);
  for(let i=0;i<len;i++){
    const a=Math.floor(i*ratio), b=Math.min(f32.length, Math.floor((i+1)*ratio));
    let sum=0; for(let j=a;j<b;j++) sum+=f32[j];
    out[i]=sum/Math.max(1,b-a);
  }
  return out;
}
function rtPcm(f32){
  const out=new Int16Array(f32.length);
  for(let i=0;i<f32.length;i++){ const s=Math.max(-1,Math.min(1,f32[i])); out[i]= s<0? s*0x8000 : s*0x7fff; }
  return new Uint8Array(out.buffer);
}
function rtPlayPcm(b64){
  try{ if(EL.owns()) return; }catch(e){}   /* 성우가 말하는 중에는 OpenAI PCM 을 겹쳐 재생하지 않음 */
  if(!RT.outCtx || !b64) return;
  try{
    const bytes=rtBytes(b64);
    const i16=new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength/2));
    const f=new Float32Array(i16.length);
    for(let i=0;i<i16.length;i++) f[i]=i16[i]/32768;
    const buf=RT.outCtx.createBuffer(1, f.length, 24000);
    buf.copyToChannel(f,0);
    const node=RT.outCtx.createBufferSource();
    node.buffer=buf; node.connect(RT.outCtx.destination);
    const at=Math.max(RT.outCtx.currentTime+0.02, RT.playAt||0);
    node.start(at); RT.playAt=at+buf.duration;
    RT.playing.push(node);
    node.onended=()=>{ const i=RT.playing.indexOf(node); if(i>=0) RT.playing.splice(i,1); };
  }catch(e){}
}
function rtStopPlay(){
  RT.playing.forEach(n=>{ try{ n.stop(); }catch(e){} });
  RT.playing=[]; RT.playAt=0;
}
async function rtWs(){
  if(!window.WebSocket) throw new Error('no-ws');
  const url='wss://api.openai.com/v1/realtime?model='+encodeURIComponent(RT.model);
  const ws=new window.WebSocket(url, ['realtime', 'openai-insecure-api-key.'+RT.token]);
  RT.ws=ws;
  await new Promise((res,rej)=>{
    const timer=setTimeout(()=>rej(new Error('ws-timeout')), 8000);
    ws.addEventListener('open',()=>{ clearTimeout(timer); res(); }, {once:true});
    ws.addEventListener('error',()=>{ clearTimeout(timer); rej(new Error('ws-error')); }, {once:true});
    ws.addEventListener('close',()=>{ clearTimeout(timer); rej(new Error('ws-close')); }, {once:true});
  });
  ws.addEventListener('message',e=>{
    let ev=null; try{ ev=JSON.parse(e.data); }catch(err){ return; }
    rtEvent(ev);
  });
  ws.addEventListener('close',()=>{ if(RT.on && RT.mode==='ws') rtFail('음성 세션이 닫혔습니다. 마이크를 다시 눌러 주세요.'); });
  RT.mode='ws';
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    RT.outCtx=new AC();
  }catch(e){ RT.outCtx=null; }
  try{
    const mic=await rtMic();
    if(!mic) throw new Error('mic');
    const AC=window.AudioContext||window.webkitAudioContext;
    RT.wsCtx=new AC();
    const src=RT.wsCtx.createMediaStreamSource(RT.mic);
    const proc=RT.wsCtx.createScriptProcessor(2048,1,1);
    const mute=RT.wsCtx.createGain(); mute.gain.value=0;
    src.connect(proc); proc.connect(mute); mute.connect(RT.wsCtx.destination);
    proc.onaudioprocess=ev=>{
      if(!RT.on || RT.mode!=='ws' || RT.micMuted) return;
      try{
        const f=ev.inputBuffer.getChannelData(0);
        ws.send(JSON.stringify({ type:'input_audio_buffer.append', audio: rtB64(rtPcm(rtDown(f, RT.wsCtx.sampleRate, 24000))) }));
      }catch(e){}
    };
    RT.wsProc=proc;
  }catch(e){ RT.micOk=false; RT.lastErr='mic:'+String((e&&e.name)||e); }
  rtOpened();
}

/* ---------- 연결 준비(프리웜) — 말하자마자 바로 이어지게 ---------- */
let micP=null;
function rtMic(){
  try{ if(RT.mic && RT.mic.getAudioTracks().some(t=>t.readyState==='live')) return Promise.resolve(RT.mic); }catch(e){}
  if(micP) return micP;
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(null);
  micP=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
    .then(m=>{ if(!opened){ try{ m.getTracks().forEach(t=>t.stop()); }catch(e){} micP=null; return null; } RT.mic=m; return m; })
    .catch(e=>{ micP=null; RT.micOk=false; RT.lastErr='mic:'+String((e&&e.name)||e); return null; });
  return micP;
}
/* 부르기 버튼을 누른 순간부터 세션 토큰·마이크·인사 음성을 미리 준비합니다. */
function rtPrewarm(){
  /* 🧪 무료 테스트 모드에서는 세션 토큰 자체를 미리 받지 않습니다 (실시간음성 0회) */
  if(FT.on()) return;
  if(RT.on || RT.connecting) return;
  if(RT.prewarmP && Date.now()-RT.prewarmT<40000) return;
  RT.prewarmT=Date.now();
  try{ rtMic(); }catch(e){}
  /* 인사말은 미리 받지 않습니다 — 손님이 묻기 전에는 일레븐랩스 글자를 한 자도 쓰지 않습니다. */
  RT.prewarmP=(async function(){ try{ return await rtSession(); }catch(e){ return null; } })();
}
RT.prewarm=rtPrewarm;

async function rtStart(opts){
  opts=opts||{};
  /* 🧪 무료 테스트 모드(관리자 화면) — 실시간음성 세션을 열지 않고 브라우저 음성으로 */
  if(FT.on()){ try{ FT.start(); return true; }catch(e){ return false; } }
  if(RT.on || RT.connecting) return RT.on;
  if(!rtSupported()){ rtNoVoiceNote(); return false; }
  if(!ADMIN.on && trialLeft()<=0){
    addSys('🎙️ 오늘 음성 체험을 모두 쓰셨습니다');
    await say('오늘 체험이 끝났습니다. 관리자 PIN을 넣으면 이어집니다.');
    setState('listen','체험 종료 · 관리자 PIN으로 무제한');
    return false;
  }
  RT.connecting=true; RT.lastErr=''; RT.turns=0; RT.greeted=false; RT.userSpoke=false; RT.trialCharged=false;
  RT.token='';                 /* 새 세션 = 새 토큰 (미리 받아 둔 토큰은 바로 아래에서 사용) */
  setState('listen','실시간 음성에 연결하고 있습니다…');
  tmark('connectStart');
  /* 마이크는 세션 토큰을 받는 동안 같이 열어 둡니다(연결 대기 단축).
     인사말은 미리 받지 않습니다 — 손님이 묻기 전에는 소리를 내지 않습니다. */
  try{ rtMic(); }catch(e){}
  const forceWs=((function(){ try{ return /[?&]rtws=1/.test(location.search); }catch(e){ return false; } })());
  try{
    /* 부르기 버튼을 누를 때 미리 받아 둔 세션 토큰이 있으면 그대로 사용합니다 */
    if(RT.prewarmP && Date.now()-RT.prewarmT<45000 && !RT.token){
      try{ await RT.prewarmP; }catch(e){}
    }
    if(!RT.token) await rtSession();
    tmark('session');
    /* 1순위 WebRTC(가장 자연스럽고 지연이 짧음) → UDP 가 막힌 망은 WebSocket(PCM) 으로 */
    if(!forceWs){
      try{ await rtWebrtc(); }catch(e){ RT.lastErr=String((e&&e.message)||e); rtTeardown(); }
    }
    if(!RT.dc || RT.dc.readyState!=='open'){
      try{ await rtWs(); }
      catch(e){
        RT.lastErr=String((e&&e.message)||e); rtTeardown();
        await new Promise(r=>setTimeout(r,500));
        try{ await rtSession(); await rtWs(); }
        catch(e2){ RT.lastErr=String((e2&&e2.message)||e2); rtTeardown(); throw e2; }
      }
    }
    RT.on=true;
    updateTrial();
    return true;
  }catch(e){
    RT.on=false;
    const why=String((e&&e.message)||e);
    console.warn('[studio] 실시간 음성 연결 실패:', why, RT.lastErr);
    rtNoVoiceNote(why);
    return false;
  }finally{
    RT.connecting=false;
  }
}
function rtNoVoiceNote(why){
  const msg = /mic:/.test(RT.lastErr||'') || /NotAllowed/i.test(why||'') || /Permission/i.test(why||'')
    ? '마이크 권한이 막혀 있어요. 주소창 옆 자물쇠에서 마이크를 허용하시면 전화처럼 대화할 수 있습니다. 지금은 아래 입력창에 글로 물어보셔도 똑같이 답해 드립니다.'
    : '실시간 음성을 열지 못했습니다. 아래 입력창에 글로 물어보시면 그대로 상담해 드립니다.';
  addSys('🎙️ '+msg);
  setState('listen','글자로 상담할 수 있습니다');
  const hf=$('#hfToggle'); if(hf){ hf.classList.remove('on'); hf.textContent='🎧 실시간 음성 켜기'; }
}
function rtOpened(){
  RT.on=true;
  tmark('connected');
  micGateStart();
  const hf=$('#hfToggle'); if(hf){ hf.classList.add('on'); hf.textContent='🎧 실시간 음성 켜짐'; }
  const mic=$('#mic'); if(mic) mic.classList.remove('rec');
  setState('listen','듣는 중… 말씀하세요');
  RT.startedAt=Date.now();
  clearTimeout(RT.timer);
  if(RT.limits && RT.limits.maxSeconds>0){
    RT.timer=setTimeout(()=>rtEndTrial('time'), RT.limits.maxSeconds*1000);
  }
  addSys('🎙️ 실시간 음성 연결 · '+whoInfo().name+(RT.voice?' · 음성 '+RT.voice:'')+(RT.limits&&RT.limits.trial?'':' · 무제한'));
  rtGreet();
}
/* 인사말 — 2026-12-11 동호님 지시: 손님이 먼저 묻기 전에는 말하지 않습니다.
   연결만 조용히 맺어 두고, 손님이 말을 걸면(서버 VAD 가 응답을 만듭니다) 그때 성우 목소리로 답합니다. */
function greetLine(){ return '안녕하세요, 방문해 주셔서 감사합니다. '+whoInfo().name+'입니다. 뭘 도와드릴까요?'; }
const ACK_ADDR='네, 주소 바로 확인해 드릴게요.';
function greetInstr(g){ return '통화가 연결되었습니다. 다음 문장을 그대로, 다정하고 또렷하게 말하세요: "'+g+'" 그 뒤 아무 말도 덧붙이지 말고 기다리세요.'; }
function rtGreet(){
  /* 2026-12-11 동호님 — “제가 질문하기 전에 답변 안 하면 되잖아.”
     연결되면 인사도, 어떤 발화도 먼저 하지 않고 조용히 듣기만 합니다.
     (손님이 말하면 서버 VAD(create_response)가 그때 답을 만듭니다.) */
  RT.greeted=true;
  try{ setState('listen','듣는 중… 말씀하세요'); }catch(e){}
}
function rtAskText(text){
  const t=String(text||'').trim(); if(!t) return false;
  const a=rtSend({ type:'conversation.item.create', item:{ type:'message', role:'user', content:[{ type:'input_text', text:t }] } });
  RT.userSpoke=true;
  if(!a) return false;
  rtChargeTrial();
  RT.awaitVoiceAt=performance.now();
  rtRespond('');
  return true;
}
function rtMuteMic(mute){
  RT.micMuted=!!mute;
  try{ if(RT.mic) RT.mic.getAudioTracks().forEach(t=>{ t.enabled=!(RT.micMuted||micGateOn); }); }catch(e){}
  const mic=$('#mic'); if(mic) mic.classList.toggle('muted',RT.micMuted);
  setState(RT.micMuted?'listen':'listen', RT.micMuted?'마이크를 잠깐 껐습니다':'듣는 중… 말씀하세요');
}
function rtStop(){
  clearTimeout(RT.timer); RT.timer=null;
  micGateStop();
  try{ EL.stop(); }catch(e){}
  try{ if(RT.on) rtSend({type:'response.cancel'}); }catch(e){}
  rtTeardown();
  RT.on=false; RT.speaking=false; speaking=false;
  const hf=$('#hfToggle'); if(hf){ hf.classList.remove('on'); hf.textContent='🎧 실시간 음성 켜기'; }
  const mic=$('#mic'); if(mic) mic.classList.remove('rec','muted');
}
function rtRestart(){
  rtStop();
  setTimeout(()=>{ if(opened) rtStart(); }, 300);
}
function rtTeardown(){
  micGateStop();
  try{ EL.stop(); }catch(e){}
  try{ if(RT.dc) RT.dc.close(); }catch(e){}
  try{ if(RT.pc) RT.pc.close(); }catch(e){}
  try{ if(RT.mic) RT.mic.getTracks().forEach(t=>t.stop()); }catch(e){}
  try{ if(RT.audio){ RT.audio.pause(); RT.audio.srcObject=null; if(RT.audio.parentNode) RT.audio.parentNode.removeChild(RT.audio); } }catch(e){}
  try{ if(RT.ws) RT.ws.close(); }catch(e){}
  try{ if(RT.wsProc){ RT.wsProc.onaudioprocess=null; RT.wsProc.disconnect(); } }catch(e){}
  try{ if(RT.wsCtx) RT.wsCtx.close(); }catch(e){}
  try{ if(RT.outCtx) RT.outCtx.close(); }catch(e){}
  rtStopPlay();
  RT.dc=null; RT.pc=null; RT.mic=null; RT.audio=null;
  RT.ws=null; RT.wsCtx=null; RT.wsProc=null; RT.outCtx=null;
  RT.mode=''; micP=null;
}
function rtFail(msg){
  const why=RT.lastErr||'';
  rtStop();
  setState('listen', msg||'음성 연결이 끊어졌습니니다');
  if(why) addSys('음성 연결 오류: '+why);
}
function rtEndTrial(reason){
  rtStop();
  addSys('🎙️ 1분 체험 종료');
  say('1분 체험 끝입니다. 관리자 PIN을 넣으면 이어집니다.',{mute:true}).then(()=>{ addUpsell(); });
  setState('listen','체험 종료 · 관리자 PIN으로 무제한');
}

/* ---------- 이벤트 (OpenAI Realtime) ---------- */
function rtBubble(){
  const box=$('#bbTxt'); if(!box) return null;
  cutOn(); box.innerHTML='';
  const span=document.createElement('span');
  box.appendChild(span); scrollThread(); touch();
  return span;
}
function rtPaintSub(el, text){
  const box=$('#liveSub'); if(!box) return;
  const ph=$('.ph',box); if(ph) ph.remove();
  let line=box.querySelector('.sl.rt-live');
  if(!line){
    if(el===null) return;
    line=document.createElement('div'); line.className='sl rt-live';
    const b=document.createElement('b'); b.textContent=whoInfo().name.replace(' 실장','');
    line.appendChild(b); line.appendChild(document.createTextNode(''));
    box.appendChild(line);
    while(box.children.length>5) box.removeChild(box.firstChild);
  }
  if(typeof text==='string') line.lastChild.nodeValue=text;
  box.scrollTop=box.scrollHeight;
}
function rtEvent(ev){
  const t=ev && ev.type; if(!t) return;
  if(t==='error'){
    const er=(ev.error||{}); RT.lastErr=String(er.message||er.code||'');
    console.warn('[studio rt] error:', RT.lastErr);
    if(er.code==='invalid_api_key' || er.code==='unauthorized') rtFail('음성 세션이 만료됐습니다. 다시 연결해 드릴게요.');
    return;
  }
  if(t==='input_audio_buffer.speech_started'){
    try{ EL.stop(); }catch(e){}          /* 끼어들면 성우 목소리도 바로 멈춤 */
    try{ if(RT.active) rtSend({type:'response.cancel'}); }catch(e){}   /* 서버 응답도 즉시 취소 — 자유로운 끼어들기 */
    /* 손님이 실제로 말을 걸었으니, 조회 중 무음 방지용 짧은 안내말을 이때 미리 받아 둡니다 */
    try{ EL.prime(ACK_ADDR, whoInfo().voice); }catch(e){}
    if(RT.speaking){
      if(RT.mode==='ws') rtStopPlay();
      else { try{ if(RT.audio) RT.audio.muted=true; }catch(e){} }
      RT.speaking=false; speaking=false;
    }
    setState('listen','듣고 있어요…');
    return;
  }
  if(t==='input_audio_buffer.speech_stopped'){ setState('think','생각하고 있습니다…'); RT.awaitVoiceAt=performance.now(); return; }
  if(t==='response.output_item.added'){
    const it=(ev && ev.item) || {};
    /* 주소 조회 도구가 불리는 순간 — 조회(2~4초) 동안 무음이 아니었게 짧은 안내를 바로 냅니다 */
    if(it.type==='function_call' && it.name==='lookup_address' && !RT.ackSaid){
      RT.ackSaid=true;
      if(!RT.awaitVoiceAt) RT.awaitVoiceAt=performance.now();
      EL.playPrimed(ACK_ADDR, whoInfo().voice).then(ok=>{ if(!ok) return EL.sayOnce(ACK_ADDR, whoInfo().voice); }).catch(()=>{});
    }
    return;
  }
  if(t==='conversation.item.input_audio_transcription.completed'){
    const txt=String(ev.transcript||'').trim();
    if(txt){
      addMe(txt); RT.userSpoke=true; rtChargeTrial();
      /* 음성 명령 — “프린트해 줘” / “저장해 줘” 를 그 자리에서 실행합니다. */
      const c=commandOf(txt);
      if(c==='print' && lastLookup){ setMode('brief'); try{ openPrint(lastLookup); }catch(e){} }
      else if(c==='save' && lastLookup){ setMode('brief'); try{ downloadReport(lastLookup); }catch(e){} }
      else if(c==='min'){ setTimeout(()=>minimize('command'), 900); }
    }
    return;
  }
  if(t==='response.created'){
    /* 성우 목소리(/ai/tts-el)가 준비된 상태면 OpenAI 음성은 철저히 음소거 — 소리는 성우만 */
    let elOn=false;
    try{ elOn=EL.usable() && EL.unlock(); }catch(e){ elOn=false; }
    rtAudioGate(elOn);
    if(elOn){
      if(!rtEvent._elHooked){ rtEvent._elHooked=true; EL.onFail(()=>{ try{ rtAudioGate(false); }catch(e){} }); }
      try{ EL.begin(whoInfo().voice); }catch(e){}
    }
    if(RT.userSpoke) setMode('brief');     /* 손님이 물으면 브리핑 컷으로 */
    RT.active=true;
    RT.ackSaid=false;
    RT.asstText='';
    RT.asstEl=rtBubble();
    RT.speaking=true; speaking=true; touch();
    setState('speak','말하고 있습니다');
    rtPaintSub(document.createElement('div'), '');
    return;
  }
  if(t==='response.output_audio_transcript.delta' || t==='response.audio_transcript.delta'){
    RT.asstText+=String(ev.delta||'');
    try{ EL.push(String(ev.delta||'')); }catch(e){}   /* 자막과 같은 문장을 성우 목소리로 */
    if(RT.asstEl) RT.asstEl.textContent=RT.asstText;
    rtPaintSub(document.createElement('div'), RT.asstText.slice(-220));
    return;
  }
  if(t==='response.output_audio_transcript.done' || t==='response.audio_transcript.done'){
    try{ EL.end(); }catch(e){}
    if(ev.transcript) RT.asstText=String(ev.transcript);
    if(RT.asstEl) RT.asstEl.textContent=RT.asstText;
    return;
  }
  if(t==='response.output_audio.delta' || t==='response.audio.delta'){
    if(RT.mode==='ws') rtPlayPcm(ev.delta);
    return;
  }
  if(t==='response.done'){ rtDone(ev); return; }
}
function rtDone(ev){
  const r=(ev&&ev.response)||{};
  try{ EL.end(); EL.finish(); }catch(e){}
  /* 응답이 끝나도 성우가 아직 말하는 중이면 OpenAI 음성은 계속 잠금(겹침·울림 방지) */
  try{ rtAudioGate(true); }catch(e){}
  RT.active=false;
  RT.speaking=false; speaking=false;
  /* 성우를 쓸 수 없을 때만 OpenAI 음성을 되살립니다(쓸 수 있으면 계속 잠금) */
  try{ if(!EL.usable()) rtAudioGate(false); }catch(e){}
  const outputs=Array.isArray(r.output)?r.output:[];
  const calls=outputs.filter(o=>o && o.type==='function_call');
  if(calls.length){
    /* 도구를 부를 때 만든 빈 말풍선은 지우고, 조회 카드만 남깁니다. */
    if(RT.asstEl && !RT.asstText){ clearBubble(); }
    RT.asstEl=null;
    rtRunCalls(calls); return;
  }
  if(RT.asstEl && !RT.asstText){ clearBubble(); }
  RT.asstEl=null;
  if(RT.userSpoke && (r.status||'')==='completed'){
    RT.turns++;
    RT.userSpoke=false;
    if(RT.limits && RT.limits.trial && RT.limits.maxTurns && RT.turns>=RT.limits.maxTurns){ rtEndTrial('turns'); return; }
  }
  if(RT.on) setState('listen','듣는 중… 말씀하세요');
}
async function rtRunCalls(calls){
  RT.pending=calls.length;
  think();
  setState('think','실제 자료를 조회하고 있습니다…');
  const outs=[];
  for(const c of calls){
    let args={};
    try{ args=JSON.parse(c.arguments||'{}'); }catch(e){ args={}; }
    let out;
    if(c.name==='lookup_address') out=await rtLookup(String(args.address||''));
    else out={ ok:false, error:'unknown_tool' };
    outs.push({ call_id:c.call_id, output:JSON.stringify(out) });
  }
  thinkEnd();
  RT.pending=0;
  outs.forEach(o=>rtSend({ type:'conversation.item.create', item:{ type:'function_call_output', call_id:o.call_id, output:o.output } }));
  rtRespond('방금 도구가 돌려준 실제 조회 결과만 근거로 두세 문장으로 말하세요. 화면에 위성 위치와 실투자금·수익률·마지노선 컷이 함께 떴다는 것을 한 번만 알려 주고, 없는 숫자는 지어내지 마세요.');
}

/* ---------- 실제 조회 (/lookup) ---------- */
async function rtLookup(addrIn){
  const addr=String(addrIn||'').trim();
  if(!addr) return { ok:false, message:'주소를 듣지 못했습니다. 다시 한 번 말씀해 달라고 하세요.' };
  setMode('brief'); cutOn();
  setState('think','“'+addr+'” 실제 자료를 조회하고 있습니다…');
  const j=await lookupRaw(addr);
  if(!j){
    addSys('🔎 조회 지연 — “'+addr+'” 자료를 받지 못했습니다');
    return { ok:false, 주소:addr, 이유:'조회가 지연되었습니다', 안내:'주소를 다시 한 번, 시·군·구까지 함께 말해 달라고 하세요.' };
  }
  if(j.ok!==true){
    addSys('🔎 “'+addr+'” 조회 결과 없음 — '+(j.reason||'주소 확인 실패'));
    return { ok:false, 주소:addr, 이유:j.reason||'주소를 확인하지 못했습니다', 안내:'시·군·구까지 함께 말해 달라고 정중히 부탁하세요.' };
  }
  const item=itemFromLookup(j, addr);
  item.briefKpi=briefKpis(j,item);
  ITEMS[item.id]=item;
  selectItem(item);
  addListing(item);
  flyToAddress(item.addr||addr, j.geo);
  addSys('🔎 실제 조회 완료 · '+item.addr+' · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}));
  const out=lookupBrief(j, item, addr);
  (item.briefKpi||[]).forEach(x=>{ out['화면_'+x.l]=x.v; });
  out.안내='화면 말풍선의 실투자금·수익률·마지노선 숫자를 그대로 말하고, 취득세·부대비용·매도가 가정을 한 번만 짚으세요. 없는 숫자는 지어내지 마세요.';
  return out;
}

/* ---------- 숫자·자료 → 카드·리포트 ---------- */
let liveSeq=0;
function comma(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,','); }
/* 조회일 표기 — 리포트의 머리글·파일에 실제 오늘 날짜가 찍히도록 */
function stamp(){ const d=new Date(); return d.getFullYear()+'.'+(d.getMonth()+1)+'.'+d.getDate(); }
function stampNo(){ const d=new Date(); return String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'); }
/* 서버가 준 UTC 시각을 한국 시간(Asia/Seoul)으로 바꿔 표기 — 9시간 느린 시각이 리포트에 찍히지 않도록 */
function kstStamp(iso){
  try{
    const d=iso? new Date(iso) : new Date();
    const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
    const p=f.formatToParts(d).reduce((o,x)=>{ o[x.type]=x.value; return o; },{});
    return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute;
  }catch(e){
    const k=new Date((iso? new Date(iso).getTime() : Date.now())+9*3600*1000);
    const q=n=>String(n).padStart(2,'0');
    return k.getUTCFullYear()+'-'+q(k.getUTCMonth()+1)+'-'+q(k.getUTCDate())+' '+q(k.getUTCHours())+':'+q(k.getUTCMinutes());
  }
}
function wonK(v){
  const n=Math.round(Number(v)||0); if(!n) return '—';
  const eok=Math.floor(n/1e8), man=Math.round((n%1e8)/1e4);
  if(eok && man) return comma(eok)+'억 '+comma(man)+'만';
  if(eok) return comma(eok)+'억';
  if(man) return comma(man)+'만';
  return comma(Math.round(n/1e3))+'천';
}
function wonFull(v){ const n=Math.round(Number(v)||0); return n?comma(n)+'원':'—'; }
function fmtDate(s){
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));
  return m? (Number(m[1])+'.'+Number(m[2])+'.'+Number(m[3])) : String(s||'');
}
function ddayOf(s){
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));
  if(!m) return '';
  const d=new Date(Number(m[1]), Number(m[2])-1, Number(m[3]));
  const t=new Date(); t.setHours(0,0,0,0);
  const diff=Math.round((d-t)/86400000);
  return diff>=0? 'D-'+diff : 'D+'+Math.abs(diff);
}
function tradeBest(j){
  const t=(j&&j.trades)||{};
  const order=['apt','rh','offi','land','nrg'];
  for(const k of order){
    const g=t[k];
    if(g && g.ok && Number(g.median)) return { key:k, label:g.label||k, v:Number(g.median), count:g.count||0, perPyeong:Number(g.perPyeong)||0, avg:Number(g.avg)||0 };
  }
  return null;
}
function itemFromLookup(j, asked){
  const geo=j.geo||{}, b=j.bldg||{};
  const au=(j.auction && j.auction.detail)||null;
  const on=(j.onbid && j.onbid.ok && j.onbid.items && j.onbid.items[0])||null;
  const ap=j.aiAppraisal||{}, tr=tradeBest(j);
  const addr=(j.resolved && j.resolved.jibunAddr) || b.platPlc
    || [geo.sido&&geo.sido.name, geo.sigungu&&geo.sigungu.name, geo.dong, geo.jibun].filter(Boolean).join(' ')
    || asked;
  const bname=b.ok && b.name ? (b.ambiguous ? String(b.name).split(' · ')[0]+' 외 '+(b.buildingCount||1)+'동' : String(b.name)) : '';
  const useLabel=(au&&au.use) || b.mainPurps || (tr&&tr.key==='land'?'토지':'') || b.purpsKind || '';
  const name=bname || ((au&&au.addr) ? String(au.addr).replace(/,.*$/,'') : (addr+' '+(useLabel||'부동산')));
  const area=Number((au&&(au.landArea||au.bldArea))||b.totArea||0);
  const areaTxt=area? (comma(Math.round(area))+'㎡'+(au&&au.use==='토지'||/토지|임야|답|전|대지/.test(useLabel)? ' ('+comma(Math.round(area/3.3058))+'평)':'')) : '';
  const id='LV'+(++liveSeq);
  const kind=(au? '경매 · '+(au.use||'부동산') : (b.ok? '건축물 · '+(b.mainPurps||b.purpsKind||'건물') : '토지 · '+(useLabel||'필지')));
  const court=au? ((au.court||'')+' '+(au.caseNo||'')).trim() : (on? ('온비드 공매 '+(on.manageNo||on.noticeNo||'')).trim() : '진행 중인 경매·공매 없음');
  const bid=au? (fmtDate(au.bidDate)+' '+(au.bidTime||'')+(au.fails?(' · '+au.fails+'회 유찰'):'')) : (on? ('입찰마감 '+fmtDate(on.closeDate||on.bidEnd||'')) : '경매·공매 일정 없음');
  const dd=au? ddayOf(au.bidDate) : '';

  /* 핵심 숫자 — 있는 것만, 라벨도 그대로 */
  const kpi=[];
  if(au){
    kpi.push({l:'최저가', v:wonK(au.low)});
    kpi.push({l: tr?'시세 대비':'감정가', v:(tr? comma(Math.round((1-au.low/tr.v)*100))+'% 낮음':wonK(au.appraisal)), hi:1});
    kpi.push({l:'AI 추정가', v:wonK(ap.total), gold:1});
  }else{
    kpi.push({l:'AI 추정가', v:wonK(ap.total), gold:1});
    kpi.push({l:'중위 실거래', v:(tr? wonK(tr.v):'—'), hi:1});
    kpi.push({l:'평당', v:(ap.perPyeong? wonK(ap.perPyeong)+'원':(tr&&tr.perPyeong? wonK(tr.perPyeong)+'원':'—'))});
  }
  const rows=[];
  if(b.ok) rows.push(['건축물', (bname||'—')+(b.useAprDay?(' · 사용승인 '+fmtDate(String(b.useAprDay).replace(/(\d{4})(\d{2})(\d{2})/,'$1-$2-$3'))):'')]);
  else rows.push(['건축물', '건축물대장에 등록된 건물 없음(토지)'+(useLabel?(' · '+useLabel):'')]);
  if(areaTxt) rows.push(['면적·용도', areaTxt+(useLabel?(' · '+useLabel):'')]);
  if(au) rows.push(['경매', (au.court||'')+' '+(au.caseNo||'')+' · 감정 '+wonK(au.appraisal)+' · 최저 '+wonK(au.low)+' ('+(au.fails||0)+'회 유찰)']);
  else if(on) rows.push(['공매', (on.name||on.title||'공매 물건')+' · '+(on.appraisal?('감정 '+wonK(on.appraisal)):'')]);
  else rows.push(['경매·공매', '조회 시점에 이 지번의 법원 경매·온비드 공매가 잡히지 않았습니다']);
  rows.push(['실거래', tr? (tr.label+' · 중위 '+wonK(tr.v)+' · '+comma(tr.count)+'건'+(tr.perPyeong?(' · 평당 '+wonK(tr.perPyeong)+'원'):'')) : '최근 구간에 잡힌 실거래가 없습니다']);
  const fetched=kstStamp(j.fetchedAt);
  const memo=[(bname||''), (useLabel||''), areaTxt, (au?('사건 '+(au.caseNo||'')):'')].filter(Boolean).join(' · ');
  const sources=(((j.summary&&j.summary.sources)||[]).slice(0,6));
  sources.push('라노 LLANO /lookup 실제 조회 · '+fetched+' (KST)');

  /* 수익 계산 — 경매 최저가와 실거래 중위가 둘 다 있을 때만, 가정을 그대로 적습니다 */
  const secs=[];
  const sec1Rows=[['소재지', addr]];
  if(b.ok){ sec1Rows.push(['물건', (bname||'—')]); sec1Rows.push(['용도·규모', (b.mainPurps||b.purpsKind||'—')+(b.hhldCnt?(' · '+comma(b.hhldCnt)+'세대'):'')+(b.dongCount?(' · '+b.dongCount+'개동'):'')]); if(b.useAprDay) sec1Rows.push(['사용승인', fmtDate(String(b.useAprDay).replace(/(\d{4})(\d{2})(\d{2})/,'$1-$2-$3'))]); }
  if(areaTxt) sec1Rows.push(['면적', areaTxt]);
  if(b.roadAddr) sec1Rows.push(['도로명', b.roadAddr]);
  else if(useLabel && !b.ok) sec1Rows.push(['용도(지목)', useLabel+(tr?(' · '+tr.label+' 실거래 기준'):'')]);
  sec1Rows.push(['조회 시각', fetched+' (KST)']);
  secs.push({h:'1. 물건 개요', rows:sec1Rows});

  const sec2Rows=[];
  if(tr) sec2Rows.push([tr.label+' 중위(6개월)', wonK(tr.v)+' · '+comma(tr.count)+'건'+(tr.perPyeong?(' · 평당 '+wonK(tr.perPyeong)+'원'):'')]);
  Object.keys(j.trades||{}).forEach(k=>{
    const g=j.trades[k];
    if(!g || g===null) return;
    if(tr && g.label===tr.label) return;
    if(g && g.ok && Number(g.median)) sec2Rows.push([g.label+' 중위', wonK(g.median)+' · '+comma(g.count||0)+'건']);
  });
  if(ap.total) sec2Rows.push(['AI 추정 감정가(참고)', wonK(ap.total)+(ap.perPyeong?(' · 평당 '+wonK(ap.perPyeong)+'원'):'')+' · 신뢰도 '+(ap.confidence||'—')]);
  if(ap.basis) sec2Rows.push(['추정 근거', String(ap.basis)]);
  if(!sec2Rows.length) sec2Rows.push(['시세 자료', '이 주소에서 잡힌 실거래·추정가가 없습니다']);
  secs.push({h:'2. 시세·가치', rows:sec2Rows});

  const sec3=[];
  if(au){
    sec3.push({h:'3. 경매 진행 상황', rows:[
      ['사건·법원', (au.court||'')+' '+(au.caseNo||'')+' ('+(au.kind||au.title||'경매')+')'],
      ['기일·시간', fmtDate(au.bidDate)+' '+(au.bidTime||'')+(au.dept?(' · '+au.dept):'')],
      ['감정가', wonFull(au.appraisal)],
      ['최저가', wonFull(au.low)+' (감정가 대비 '+comma(Math.round((au.low/au.appraisal)*100))+'%)'],
      ['유찰', (au.fails||0)+'회'],
      ['입찰보증금', wonFull(au.deposit)+(au.depositRate?(' ('+au.depositRate+'%)'):'')],
      ['청구금액', au.claim?wonFull(au.claim):'—']
    ]});
  }else if(on){
    sec3.push({h:'3. 공매(온비드) 진행 상황', rows:[
      ['물건', on.name||on.title||'—'],
      ['감정가', on.appraisal?wonFull(on.appraisal):'—'],
      ['최저입찰가', on.low?wonFull(on.low):'—'],
      ['입찰마감', on.closeDate?fmtDate(on.closeDate):'—']
    ]});
  }else{
    sec3.push({h:'3. 경매·공매', bullets:[
      '조회 시점에 이 지번으로 잡히는 법원 경매·온비드 공매가 없습니다. 법원 경매는 사건번호로, 공매는 온비드에서 다시 확인하세요.',
      '같은 동·지번의 다른 물건이 경매로 나올 수 있으니 사건번호를 받아 다시 조회하는 것이 정확합니다.'
    ]});
  }
  secs.push(sec3[0]);

  if(au && tr){
    const residential=!/토지|임야|답|전$|대지|공장|창고|상가|근린/.test((au.use||'')+'');
    const taxRate=residential?0.011:0.046;
    const tax=Math.round(au.low*taxRate);
    const etc=Math.round(au.low*0.004)+(residential?5000000:10000000);
    const total=au.low+tax+etc;
    const sell=Math.round(tr.v*0.95);
    const profit=sell-total;
    const roi=total?Math.round((profit/total)*1000)/10:0;
    secs.push({h:'4. 수익 계산 (표준 가정)', rows:[
      ['최저가(매입가)', wonFull(au.low)],
      ['취득세·등록(가정)', wonFull(tax)+' ('+comma(taxRate*100)+'%)'],
      ['부대비용(가정)', wonFull(etc)+' (등기·법무 + 명도)'],
      ['총투입금(가정)', wonFull(total)],
      ['보수적 매도가', wonFull(sell)+' (중위의 95%)'],
      ['예상 차익', wonFull(profit)+' · 수익률 '+roi+'%']
    ]});
  }
  secs.push({h:(secs.length+1)+'. 권리·서류 확인 체크리스트', checks:[
    '등기사항전부증명서(말소기준권리·인수 권리) 확인 — 법원 기록 열람 또는 인터넷등기소',
    '매각물건명세서·현황조사서로 점유자·임차인 보증금·배당요구 확인',
    '관리사무소에서 체납 관리비·장기수선충당금 승계 여부 확인',
    '현장 임장으로 점유 상태·수리 필요 부분 확인',
    '토지·건축물 용도지역·규제(토지이음·국토이용정보) 확인',
    (au?('입찰보증금 '+wonFull(au.deposit)+' 준비') : '입찰·계약 전 자금 계획(대출 한도·잔금 기한) 확인')
  ]});
  secs.push({h:(secs.length+1)+'. 유의사항', bullets:[
    '본 리포트는 라노가 실제 조회한 공개자료(국토부 실거래·건축물대장·법원경매·온비드·브이월드)를 정리한 추정 자료이며 감정평가가 아닙니다.',
    fetched+' 조회 기준입니다. 기일변경·취하·배당 변경으로 조건이 달라질 수 있습니다.',
    '수익 계산은 적힌 가정(취득세율·부대비용·매도가)에 따른 단순 계산이고, 대출이자·명도 협의·수리비는 반영되지 않았습니다.',
    '투자 판단과 그 결과에 대한 책임은 이용자에게 있습니다.'
  ]});

  const tags=[au? (au.fails? '경매 '+au.fails+'회 유찰' : '경매 신건') : '실거래 조회'];
  if(tr) tags.push(tr.label+' 중위 '+wonK(tr.v));
  if(ap.total) tags.push('AI 추정 '+wonK(ap.total));
  if(dd) tags.push(dd);
  return {
    id:id, fileBase:'라노_실제조회_'+String(addr).replace(/[^0-9A-Za-z가-힣]/g,'_').slice(0,24),
    kind:kind, name:name, addr:addr, court:court, bid:bid, dday:dd||'조회',
    chips:tags.slice(0,3), kpi:kpi, rows:rows, memo:memo, sources:sources,
    next:[
      '등기부·매각물건명세서 원문 확인 (말소기준권리·인수 권리)',
      '현장 임장으로 점유자·체납관리비 확인',
      '리포트를 라노 상담실에 보내면 인수 위험·수익을 다시 계산해 드립니다'
    ],
    report:{ tags:tags, kpis:[{l:kpi[0].l,v:kpi[0].v},{l:kpi[1].l,v:kpi[1].v},{l:kpi[2].l,v:kpi[2].v},{l:'조회',v:fetched.slice(5)}], sections:secs }
  };
}
function lookupBrief(j, item, asked){
  const au=(j.auction && j.auction.detail)||null, ap=j.aiAppraisal||{}, tr=tradeBest(j), b=j.bldg||{};
  const out={ ok:true, 주소:item.addr, 물건:item.name };
  if(b.ok) out.건축물={ 이름:b.name||'', 용도:b.mainPurps||b.purpsKind||'', 사용승인:b.useAprDay||'', 연면적:b.totArea||0, 세대수:b.hhldCnt||0, 대지면적:b.platArea||0 };
  if(tr) out.실거래={ 구분:tr.label, 중위:tr.v, 건수:tr.count, 평당:tr.perPyeong||0 };
  if(ap.total||ap.perPyeong) out.AI추정감정가={ 총액:ap.total||0, 평당:ap.perPyeong||0, 신뢰도:ap.confidence||'', 근거:ap.basis||'' };
  if(au) out.경매={ 법원:au.court||'', 사건번호:au.caseNo||'', 기일:(au.bidDate||'')+' '+(au.bidTime||''), 감정가:au.appraisal||0, 최저가:au.low||0, 유찰:au.fails||0, 입찰보증금:au.deposit||0, 청구금액:au.claim||0 };
  else out.경매='조회 시점에 이 지번의 법원 경매가 잡히지 않았습니다';
  const on=(j.onbid && j.onbid.ok && j.onbid.items && j.onbid.items[0])||null;
  if(on) out.공매={ 물건:on.name||on.title||'', 감정가:on.appraisal||0, 입찰마감:on.closeDate||'' };
  out.요약=(j.summary && j.summary.lines ? j.summary.lines : []).map(x=>String(x).replace(/^[^0-9A-Za-z가-힣]+/,'').slice(0,220));
  out.리포트='화면 오른쪽에 A4 권리분석 리포트 카드가 생성되었습니다 — 같은 숫자로 말하세요.';
  return out;
}

/* ---------- 위성 (Esri World Imagery · Leaflet 없이 직접) ---------- */
const SAT=(function(){
  const cv=$('#satCv');
  if(!cv || !cv.getContext) return {show:function(){},hide:function(){},go:function(){},resize:function(){}};
  const ctx=cv.getContext('2d');
  const cache=new Map(), pending=new Set();
  const dpr=Math.min(window.devicePixelRatio||1,2);
  /* 더블 버퍼링 — 직전에 그린 화면을 바탕에 깔고 새 타일을 위에 덧그립니다.
     타일이 아직 없거나 확대·이동 중에도 검게 비지 않습니다. */
  const snap=document.createElement('canvas'), sctx=snap.getContext('2d');
  let snapOK=false, draws=0;
  /* 비행 중에는 새 타일을 요청하지 않고(캐시·상위 타일만으로 그림) 도착 뒤 목표 줌만 한 번에 받습니다.
     → 줌인 내내 수백 장을 요청해 타일 서버에 막히는 일이 없고, 도착 화면이 선명하게 뜹니다. */
  let noFetch=false;
  let W=1,H=1, lat=36.4, lng=127.8, zoom=5.6, anim=null, markerOn=false, live=0, last2=0, raf2=0;
  const TILE=(x,y,z)=>'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+x;

  function project(la,ln,z){
    const s=256*Math.pow(2,z);
    const x=(ln+180)/360*s;
    const sy=Math.sin(la*Math.PI/180);
    const y=(0.5-Math.log((1+sy)/(1-sy))/(4*Math.PI))*s;
    return {x:x,y:y};
  }
  function unproject(x,y,z){
    const s=256*Math.pow(2,z);
    const ln=x/s*360-180;
    const n=Math.PI-2*Math.PI*y/s;
    return {lat:180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n))), lng:ln};
  }
  function get(z,x,y){
    const k=z+'/'+x+'/'+y;
    let img=cache.get(k);
    if(img) return (img.complete && img.naturalWidth)?img:null;
    if(noFetch || pending.has(k)) return null;
    const max=Math.pow(2,z);
    if(y<0 || y>=max) return null;
    x=((x%max)+max)%max;
    img=new Image();
    img.onload=()=>{ img.ok=true; pending.delete(k); if(!anim) draw(); };
    img.onerror=()=>{ img.bad=true; cache.delete(k); pending.delete(k); setTimeout(()=>{ if(!anim) draw(); },1400); };
    img.src=TILE(x,y,z);
    cache.set(k,img); pending.add(k);
    return null;
  }
  function drawTile(z,x,y,dx,dy,size,depth){
    const img=get(z,x,y);
    if(img){ ctx.drawImage(img,dx,dy,size+0.8,size+0.8); return; }
    if(depth>0 && z>2){
      const half=size/2;
      drawTile(z-1,x>>1,y>>1,dx-(x&1)*half,dy-(y&1)*half,size*2,depth-1);
    }
  }
  /* 위치 표시 — 움직이지 않는 고정 조준점 (깜빡이던 물결 링 제거) */
  function marker(){
    const f=focus();
    ctx.save();
    ctx.translate(W*f.x,H*f.y);
    ctx.beginPath(); ctx.arc(0,0,34,0,Math.PI*2);
    ctx.strokeStyle='rgba(120,240,255,.35)'; ctx.lineWidth=1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(0,0,20,0,Math.PI*2);
    ctx.strokeStyle='rgba(120,240,255,.55)'; ctx.lineWidth=1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2);
    ctx.fillStyle='rgba(170,250,255,.95)'; ctx.fill();
    ctx.strokeStyle='rgba(150,245,255,.7)'; ctx.lineWidth=1.4;
    [[-46,0,-30,0],[30,0,46,0],[0,-46,0,-30],[0,30,0,46]].forEach(function(a){
      ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(a[2],a[3]); ctx.stroke();
    });
    ctx.restore();
  }
  /* 목표 지점을 패널의 어디에 둘지 — 이제 카드가 아래로 내려가 중앙을 가리지 않으므로
     조준점은 위성 패널 한가운데에 둡니다(줌인 비행이 시야 중앙에서 탁 트임). */
  function focus(){
    return {x:0.5, y:0.5};
  }
  function draw(){
    if(!W || !H) return;
    draws++;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(snapOK){ try{ ctx.drawImage(snap,0,0,W,H); }catch(e){ snapOK=false; } }
    else { ctx.fillStyle='#0b2230'; ctx.fillRect(0,0,W,H); }
    const f=focus();
    const z0=Math.max(2, Math.min(18, Math.floor(zoom)));
    const tsize=256*Math.pow(2, zoom-z0);
    const c=project(lat,lng,z0);
    const ox=W*f.x-c.x, oy=H*f.y-c.y;
    const x0=Math.floor((c.x-W*f.x)/256), x1=Math.floor((c.x+W*(1-f.x))/256);
    const y0=Math.floor((c.y-H*f.y)/256), y1=Math.floor((c.y+H*(1-f.y))/256);
    const missing=[];
    for(let x=x0;x<=x1;x++){
      for(let y=y0;y<=y1;y++){
        const dx=ox+x*256, dy=oy+y*256;
        const img=get(z0,x,y);
        if(img) ctx.drawImage(img,dx,dy,tsize+0.6,tsize+0.6);
        else missing.push([x,y,dx,dy]);
      }
    }
    for(let i=0;i<missing.length;i++){
      const m=missing[i];
      ctx.save();
      ctx.beginPath(); ctx.rect(m[2],m[3],tsize,tsize); ctx.clip();
      drawTile(z0-1, m[0]>>1, m[1]>>1, m[2]-(m[0]&1)*tsize/2, m[3]-(m[1]&1)*tsize/2, tsize*2, 3);
      ctx.restore();
    }
    if(markerOn) marker();
    try{
      if(snap.width!==cv.width || snap.height!==cv.height){ snap.width=cv.width; snap.height=cv.height; }
      sctx.setTransform(1,0,0,1,0,0);
      sctx.clearRect(0,0,snap.width,snap.height);
      sctx.drawImage(cv,0,0);
      snapOK=true;
    }catch(e){ snapOK=false; }
  }
  /* 현재 화면에 필요한 타일을 미리 받아 두고, 준비되면 날아갑니다(첫 장면이 검게 뜨지 않도록). */
  function prime(z){
    noFetch=false;
    const f=focus();
    const z0=Math.max(2,Math.min(18,Math.floor(z)));
    const c=project(lat,lng,z0);
    const x0=Math.floor((c.x-W*f.x)/256), x1=Math.floor((c.x+W*(1-f.x))/256);
    const y0=Math.floor((c.y-H*f.y)/256), y1=Math.floor((c.y+H*(1-f.y))/256);
    for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++) get(z0,x,y);
  }
  function waitTiles(ms){
    prime(zoom);
    return new Promise(res=>{
      const t0=Date.now();
      (function chk(){
        if(!pending.size || Date.now()-t0>ms){ draw(); res(); }
        else setTimeout(chk,70);
      })();
    });
  }
  function meta(){
    const mpp=156543.03392*Math.cos(lat*Math.PI/180)/Math.pow(2,zoom);
    const widthKm=(W*mpp)/1000;
    const a=$('#mapMeta1'), b=$('#mapMeta2');
    if(a) a.textContent='확대 '+zoom.toFixed(1);
    if(b) b.textContent='화면 폭 약 '+(widthKm>=1? widthKm.toFixed(1)+'km' : Math.round(widthKm*1000)+'m');
  }
  function resize(){
    const box=cv.parentElement;
    if(!box) return;
    const r=box.getBoundingClientRect();
    const w=Math.max(1,Math.round(r.width)), h=Math.max(1,Math.round(r.height));
    if(w===W && h===H && snapOK) return;
    W=w; H=h;
    cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
    snapOK=false;
    draw();
  }
  function tick(ts){
    const a=anim;
    if(!a) return;
    const t=Math.min(1,(ts-a.t0)/a.dur);
    const e=t<0.5? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
    const zOver=Math.sin(Math.PI*t)*a.boost;
    const px=a.p0.x+(a.p1.x-a.p0.x)*e;
    const py=a.p0.y+(a.p1.y-a.p0.y)*e;
    const ll=unproject(px,py,5);
    lat=ll.lat; lng=ll.lng;
    zoom=a.z0+(a.z1-a.z0)*e+zOver;
    noFetch=true;                     /* 비행 중 타일 요청은 삶추 — 도착하면 한 번에 */
    meta(); draw();
    if(t<1) requestAnimationFrame(tick);
    else { anim=null; noFetch=false; zoom=a.z1; lat=a.lat; lng=a.lng; markerOn=true; meta(); draw(); }
  }
  function flyTo(g,dur){
    const p0=project(lat,lng,5), p1=project(g.lat,g.lng,5);
    const dist=Math.hypot(p1.x-p0.x,p1.y-p0.y);
    markerOn=false;
    anim={ t0:performance.now(), dur:dur||Math.min(3200,1600+dist*4),
      p0:p0,p1:p1,z0:zoom,z1:g.z, boost:Math.min(.9,Math.max(.3,dist/220)),
      lat:g.lat,lng:g.lng };
    requestAnimationFrame(tick);
  }
  /* 지도는 움직일 때만 다시 그립니다(쉬는 동안 화면 고정 → 깜빡임 없음). */
  try{ if(window.ResizeObserver) new ResizeObserver(resize).observe(cv.parentElement); }catch(e){}
  window.addEventListener('resize', resize);
  setTimeout(resize, 80);
  return {
    show:function(g){
      const vr=$('#vr'); if(vr) vr.classList.add('map-on');
      resize();
      if(g) this.go(g);
    },
    hide:function(){ const vr=$('#vr'); if(vr) vr.classList.remove('map-on'); },
    go:function(g){
      const t=$('#mapTitle'); if(t) t.textContent='위성 위치 · '+(g.label||'');
      /* 전국에서부터 쫙 내려오는 줌인 — 시작 화면 타일이 준비된 뒤에 출발합니다. */
      lat=36.4; lng=127.7; zoom=5.4; markerOn=false;
      waitTiles(650).then(function(){
        flyTo({lat:g.lat,lng:g.lng,z:g.z||15.2}, 2600);
      });
    },
    resize:resize,
    stat:function(){
      let ok=0,bad=0,pend=0;
      cache.forEach(function(im){ if(im.naturalWidth) ok++; else if(im.bad) bad++; else pend++; });
      return {ok:ok,bad:bad,pend:pend,zoom:zoom,lat:lat,lng:lng,marker:markerOn,anim:!!anim,draws:draws};
    }
  };
})();

/* 주소 → 좌표 — Esri 지오코더(지번 정확도) → 라노 /point → 동 단위 순서.
   실제 주소의 좌표로만 위성을 띄우고, 확신이 낮으면 넓게(동 단위) 보여 줍니다. */
function jibunClean(a){
  return String(a||'').replace(/\s*(번지|번길)\s*$/,'').replace(/\s+/g,' ').trim();
}
async function esriPt(q){
  try{
    const u='https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates'
      +'?f=json&maxLocations=3&countryCode=KOR&SingleLine='+encodeURIComponent(q);
    const r=await fetch(u,{cache:'no-store'});
    const d=await r.json().catch(()=>null);
    const c=d && d.candidates && d.candidates[0];
    if(!c || !c.location) return null;
    return {lat:+c.location.y, lng:+c.location.x, score:+c.score||0, label:c.address||q};
  }catch(e){ return null; }
}
async function pointOf(addr, geo){
  const seen={}, cands=[];
  const push=function(q){
    q=jibunClean(q);
    if(q && q.length>2 && !seen[q]){ seen[q]=1; cands.push(q); }
  };
  push(addr);
  let base='';
  if(geo){
    const sido=geo.sido&&geo.sido.name, sig=geo.sigungu&&geo.sigungu.name, dong=geo.emd||geo.dong;
    const bun=geo.bun && String(Number(geo.bun)) ? String(Number(geo.bun)) + (geo.ji && Number(geo.ji)? '-'+Number(geo.ji):'') : '';
    base=[sig,dong].filter(Boolean).join(' ')+(bun?(' '+bun):'');
    push([sido,sig,dong].filter(Boolean).join(' ')+(bun?(' '+bun):''));
    push([sig,dong].filter(Boolean).join(' '));
    push([sido,sig].filter(Boolean).join(' '));
  }
  /* 1) Esri — 지번까지 정확히 짚어 주면 건물 단위로 */
  for(let i=0;i<Math.min(2,cands.length);i++){
    const p=await esriPt(cands[i]);
    if(p && p.score>=80){
      return { lat:p.lat, lng:p.lng, z:(p.score>=95?16.4:15.4), label:(base||p.label) };
    }
  }
  /* 2) 라노 /point (서버 지오코딩) — 동 단위 */
  for(let i=0;i<cands.length;i++){
    const q=cands[i];
    try{
      const r=await fetch(apiBase()+'/point?addr='+encodeURIComponent(q),{headers:{Accept:'application/json'},cache:'no-store'});
      const j=await r.json().catch(()=>null);
      if(j && j.ok && j.lat && j.lng){
        const leaf=String(j.label||'').split(',')[0].trim();
        return { lat:+j.lat, lng:+j.lng, z:14.4, label:(base||leaf||q) };
      }
    }catch(e){}
  }
  return null;
}
let flyTok=0;
async function flyToAddress(addr, geo){
  const el=$('#vr'); if(!el) return;
  const tok=++flyTok;
  setMode('brief');
  el.classList.add('map-on');
  try{ SAT.resize(); }catch(e){}
  let base=String(addr||'').trim();
  if(geo && geo.dong){
    const bun=geo.bun && String(Number(geo.bun)) ? String(Number(geo.bun))+(geo.ji&&Number(geo.ji)?'-'+Number(geo.ji):'') : '';
    base=[geo.sigungu&&geo.sigungu.name, geo.dong].filter(Boolean).join(' ')+(bun?(' '+bun):'');
  }
  const t=$('#mapTitle');
  if(t) t.textContent='위성 위치 확인 중 · '+(base||addr||'');
  const pt=await pointOf(addr, geo);
  if(tok!==flyTok) return;
  if(!pt){ el.classList.remove('map-on'); return; }   /* 좌표를 못 찾으면 엉뚱한 곳을 띄우지 않습니다 */
  SAT.show({lat:pt.lat, lng:pt.lng, z:pt.z, label:(base||pt.label)});
}

/* ---------- 백데이터(위성 지도·브리핑 카드) 원클릭 지우기 ----------
   손님이 지금 보고 싶지 않은 것만 접습니다: 지도와 카드는 요술 램프처럼 0.45초 동안
   쭉 작아져 사라지고, 실장님(누끼)은 그대로 남아 기다립니다. 다시 물으시면 바로 펼쳐집니다.
   비서까지 함께 닫으려면 옆의 [비서 숨기기 ✕]를 누르면 됩니다. */
function backdataOn(){
  backdataOff=false;
  const el=$('#vr'); if(el) el.classList.remove('backdata-off');
}
function clearBackdata(){
  const el=$('#vr'); if(!el || !opened) return;
  if(backdataOff){ toast('배경 자료는 이미 접혀 있습니다'); return; }
  backdataOff=true;
  flyTok++;                                   /* 진행 중인 위성 비행·좌표 조회를 그자리에서 취소 */
  try{ SAT.hide(); }catch(e){}
  el.classList.add('backdata-off');
  el.classList.remove('map-on','cut-on');
  setMode('open');                            /* 지도·카드가 빠진 만큼 인물·도크를 원래 배치로 */
  touch();                                    /* 자동 수납 타이머는 지우기 누른 시점부터 */
  setState('listen','배경 자료를 접었습니다 · 다시 물으시면 새로 띄워 드립니다');
  toast('배경 자료를 지웠습니다 · 실장님은 그대로 있습니다');
  if(backdataTimer) clearTimeout(backdataTimer);
  backdataTimer=setTimeout(function(){        /* 사라지는 동작이 끝난 뒤에 내용 비우기 */
    if(!opened || !backdataOff) return;
    clearBubble(); chips(null); acts(false); chart(false);
  }, 520);
}

/* ---------- 이벤트 ---------- */
$('#orb').addEventListener('click',()=>{ try{ EL.unlock(); }catch(e){} try{ RT.prewarm(); }catch(e){} openStudio(); });
$('#closeBtn').onclick=()=>minimize('button');
/* 비서 숨기기 — 라벨이 붙은 원클릭. 누르면 요술 램프 줌아웃으로 사라지고 부르기 버튼으로 접힙니다. */
/* 2026-12-11 — [비서 숨기기 ✕] 를 상단 바에서 말풍선 머리(비서 옆)로 옮깁니다 — 한 손으로 바로 누르게 */
try {
  var _hb0 = $('#hideBtn'), _bh0 = $('#bubble .bb-head');
  if (_hb0 && _bh0) { _bh0.appendChild(_hb0); _hb0.classList.add('inhead'); }
} catch (e) {}
$('#hideBtn').onclick=(e)=>{ if(e) e.stopPropagation(); touch(); minimize('button'); };
/* 자료 지우기 — 위성 지도·브리핑 카드만 접습니다(실장님은 그대로). 상단 바와 위성 패널 두 곳에서 부를 수 있습니다. */
if($('#clearBtn')) $('#clearBtn').onclick=(e)=>{ if(e) e.stopPropagation(); touch(); clearBackdata(); };
if($('#mapClear')) $('#mapClear').onclick=(e)=>{ if(e) e.stopPropagation(); touch(); clearBackdata(); };
$('#whoSwitch').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; setWho(b.dataset.who); touch(); });
$('#autoBox').onclick=e=>{ e.stopPropagation(); setAutoHide(!autoHide); touch(); };
if($('#cdRing')) $('#cdRing').style.strokeDasharray=String(CD);

/* 입력 도크 */
function submitDock(){
  const v=$('#askInput').value; $('#askInput').value='';
  if(v && v.trim()){
    /* 🧪 무료 테스트 모드에서는 글로 물어도 말로 한 것과 같이 처리합니다 */
    if(FT.on()){ try{ FT.heard(v); return; }catch(e){} }
    handleAsk(v);
  } else if(!opened) openStudio(); else greet();
}
$('#send').onclick=submitDock;
$('#askInput').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); submitDock(); } });

/* 마이크 — 브라우저 음성인식 대신 실시간 음성(WebRTC) 연결/음소거 */
$('#mic').onclick=async()=>{
  touch();
  try{ EL.unlock(); }catch(e){}
  /* 말하는 중에 마이크를 누르면 바로 끊고 듣습니다 — 자유로운 끼어들기 */
  try{ if(EL.playing && EL.playing()){ EL.stop(); micGate(false); showStatus('끊었습니다 · 말씀하세요'); toast('말을 끊고 듣고 있습니다 · 말씀하세요'); } }catch(e){}
  if(!isOpen()){ openStudio({noVoice:true}); await new Promise(r=>setTimeout(r,260)); }
  if(!RT.on){
    $('#mic').classList.add('rec');
    const ok=await rtStart();
    if(!ok) $('#mic').classList.remove('rec');
    return;
  }
  rtMuteMic(!RT.micMuted);
};
$('#hfToggle').onclick=async()=>{
  touch();
  try{ EL.unlock(); }catch(e){}
  if(!isOpen()) openStudio({noVoice:true});
  if(RT.on){ rtStop(); addSys('🎙️ 실시간 음성 연결을 끄었습니다 · 글자로 계속 상담할 수 있습니다'); setState('listen','글자로 상담할 수 있습니다'); return; }
  $('#hfToggle').classList.add('on');
  const ok=await rtStart();
  if(!ok){ $('#hfToggle').classList.remove('on'); setState('listen','글자로 상담할 수 있습니다'); }
};

/* 리포트 버튼 */
$('#pdfTop').onclick=()=>{ touch(); if(!lastLookup){ toast('먼저 주소를 말씀해 주세요'); return; } downloadReport(lastLookup); };
$('#pdfBtn').onclick=()=>{ touch(); downloadReport(lastLookup||current); };
$('#printBtn').onclick=()=>{ touch(); if(!lastLookup){ toast('먼저 주소를 말씀해 주세요'); return; } openPrint(lastLookup); };
$('#detailBtn').onclick=()=>{ touch(); openDetail(lastLookup||current); };
$('#bbMore').onclick=(e)=>{
  if(e) e.stopPropagation();
  touch();
  const b=$('#bubble'), m=$('#bbMore'); if(!b) return;
  b.classList.toggle('exp');
  if(m) m.textContent = b.classList.contains('exp')? '접기 ▴' : '더 보기 ▾';
};
$('#bubble').addEventListener('pointerdown',expandBubble);

$('#mClose').onclick=()=>$('#modal').classList.remove('on');
$('#modal').addEventListener('click',e=>{
  if(e.target.id==='modal') $('#modal').classList.remove('on');
  const dl=e.target.closest('[data-dl]'); if(dl) downloadReport(ITEMS[dl.dataset.dl]||current);
  const pr=e.target.closest('[data-print]'); if(pr) openPrint(ITEMS[pr.dataset.print]||current);
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape' && opened) minimize('esc'); });

/* 스크롤·터치·입력이 있으면 자동 수납 타이머 리셋 */
['pointerdown','wheel','touchstart','keydown','input'].forEach(ev=>{
  $('#vr').addEventListener(ev,()=>touch(),{passive:true});
});

/* ---------- 시작 ---------- */
(function start(){
  try{ injectAdminUI(); }catch(e){}
  try{ adminLoad(); }catch(e){}
  initThread();
  updateTrial();
  selectItem(ITEMS.gyeyang);
  setState('listen','말씀을 기다리고 있어요');
  setAutoHide(true);
  try{ setWho(who,{silent:true}); }catch(e){}
  setTimeout(function(){ try{ loadPersonaCfg(); }catch(e2){} }, 400);   /* 기본 실장(서지윤)로 화면·버튼·목소리를 맞춰 둡니다 */
  ensureVideoPlaying();
  const hf=$('#hfToggle'); if(hf){ hf.textContent='🎧'; hf.classList.toggle('on', RT.on); }
  setTimeout(fitPrev,80);
  startIdle();
  /* 접힌 상태에서도 실장님이 살아 움직이도록 영상은 계속 재생 (소리 없음) */
  setTimeout(()=>{ if(!opened) ensureVideoPlaying(); },600);
  /* 접속하면 먼저 인사합니다 (요술 램프 줌인 → 사람만 짠 → 인사 한 줄)
     2026-12-12 동호님 지시 — 처음 온 손님의 화면을 가리지 않게, 기본은 구석 [AI 실장님 부르기]
     버튼 하나로 조용히 대기합니다. 인사는 손님이 그 버튼을 눌렀을 때 나갑니다.
     (미리보기·검수는 ?greet=1 로 접속하면 예전처럼 먼저 인사합니다) */
  setTimeout(function(){ try{ if(QS.get('greet')==='1') autoGreet(); }catch(e){} }, 900);
})();

  function startWhenReady() {
    if (link.sheet && wrap.offsetWidth) { boot(); return; }
    link.addEventListener('load', boot);
    setTimeout(boot, 1200);            /* 캐시·구형 브라우저 대비 */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWhenReady);
  else startWhenReady();

  window.__LLANO_VR_STUDIO__ = true;
  /* 검수용 — 실제 데이터채널 이벤트를 그대로 흔들어 볼 수 있는 훅(화면에는 나오지 않음) */
  try{ window.__LLANO_STUDIO_EVENT = function(ev){ try{ rtEvent(ev); }catch(e){} }; }catch(e){}
  /* 검수용 상태 노출 — 화면에는 나오지 않고, 실시간 음성의 연결 상태·목소리·마지막 오류만 담습니다. */
  try{
    window.__LLANO_STUDIO_RT = function(){
      return { on: RT.on, mode: RT.mode, voice: RT.voice, host: RT.host, model: RT.model,
        limits: RT.limits, admin: ADMIN.on, turns: RT.turns, lastErr: RT.lastErr, micOk: RT.micOk,
        who: who, tts: (function(){ try{ return EL.debug(); }catch(e){ return null; } })(),
        audioMuted: (function(){ try{ return RT.audio? !!RT.audio.muted : null; }catch(e){ return null; } })(),
        audioVol: (function(){ try{ return RT.audio? Number(RT.audio.volume) : null; }catch(e){ return null; } })(),
        rxEnabled: (function(){ try{ if(!RT.pc) return null; const r=RT.pc.getReceivers(); return r.length? !!r[0].track.enabled : null; }catch(e){ return null; } })(),
        micEnabled: (function(){ try{ if(!RT.mic) return null; const t=RT.mic.getAudioTracks(); return t.length? !!t[0].enabled : null; }catch(e){ return null; } })(),
        view: ($('#vr')||{}).className || '', ui: mode, opened: opened,
        item: (lastLookup&&lastLookup.name)||'', addr: (lastLookup&&lastLookup.addr)||'',
        kpi: (lastLookup&&(lastLookup.briefKpi||lastLookup.kpi)||[]).map(function(x){return x.l+'='+x.v;}) };
    };
  }catch(e){}
  window.LLANO_STUDIO = {
    open: function (o) { try { openStudio(o || {}); } catch (e) {} },
    close: function () { try { minimize('api'); } catch (e) {} },
    who: function (k) { try { setWho(k); } catch (e) {} },
    sat: function () { try { return SAT.stat ? SAT.stat() : null; } catch (e) { return null; } },
    state: function () { return { opened: opened, ui: mode, who: who, map: ($('#vr')||{}).className||'', chips: ($('#bbChips')||{}).innerText||'', txt: ($('#bbTxt')||{}).innerText||'' }; },
    tts: function () { try { return EL.debug(); } catch (e) { return null; } },
    ask: function (q) { try { handleAsk(q); } catch (e) {} },
    /* 검수용 — 실시간 음성에 글자로 물어 왕복 지연을 잽니다 */
    rtAsk: function (q) { try { return rtAskText(String(q || '')); } catch (e) { return false; } },
    timing: function () { try { return JSON.parse(JSON.stringify(TIMING)); } catch (e) { return {}; } },
    hideBtn: function () { try { return !!$('#hideBtn'); } catch (e) { return false; } },
    /* 검수용 — 자료 지우기 버튼·상태 */
    clearBack: function () { try { clearBackdata(); return true; } catch (e) { return false; } },
    backdata: function () {
      const el=$('#vr');
      return { off:!!backdataOff, cls:el?el.className:'',
        mapClear:!!$('#mapClear'), clearBtn:!!$('#clearBtn'),
        mapShown:!!(el && el.classList.contains('map-on')), cardShown:!!(el && el.classList.contains('cut-on')) };
    },
    layout: layout,
    el: host
  };
})();
