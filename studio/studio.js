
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

  var CSS_HREF = 'studio/studio.css?v=20261211vr2';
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
  wrapEl.innerHTML = "<!-- ══════════ 플로팅 3D 오브 ══════════ -->\n<button id=\"orb\" aria-label=\"AI 실장님 부르기\">\n  <span class=\"orb-rings\"></span>\n  <span class=\"orb-core\"><img src=\"studio/assets/llano_logo_v4_mark.svg\" alt=\"LLANO\"></span>\n  <span class=\"orb-label\">\n    <span class=\"l\"><i></i>LIVE · 3D STUDIO</span>\n    <b>🎙️ AI 실장님 부르기</b>\n    <small>김도현 · 서지윤 실장 대기</small>\n  </span>\n</button>\n\n<!-- ══════════ 3D 버추얼 스튜디오 팝업 ══════════ -->\n<div id=\"vr\" aria-hidden=\"true\">\n  <div class=\"veil\" id=\"veil\"></div>\n  <div class=\"ring r1\"></div><div class=\"ring r2\"></div><div class=\"ring r3\"></div>\n\n  <section class=\"studio\" id=\"studio\" role=\"dialog\" aria-modal=\"true\" aria-label=\"라노 3D 버추얼 스튜디오 AI 부동산 상담실\">\n    <div class=\"scan\"></div>\n    <i class=\"brk tl\"></i><i class=\"brk tr\"></i><i class=\"brk bl\"></i><i class=\"brk br\"></i>\n\n    <div class=\"st-top\">\n      <div class=\"st-brand\">\n        <img src=\"studio/assets/llano_logo_v4_h.svg\" alt=\"LLANO\">\n        <div class=\"tt\"><b>AI 부동산 상담실</b><small>3D VIRTUAL STUDIO · LIVE</small></div>\n      </div>\n      <div class=\"st-mid\">\n        <div class=\"switch\" id=\"whoSwitch\">\n          <button data-who=\"male\" class=\"on\"><img src=\"studio/img/face_male.jpg\" alt=\"\"><span>김도현 실장<small>남성 · 경매·NPL</small></span></button>\n          <button data-who=\"female\"><img src=\"studio/img/face_female.jpg\" alt=\"\"><span>서지윤 실장<small>여성 · 아파트·상가</small></span></button>\n        </div>\n      </div>\n      <div class=\"st-tools\">\n        <div class=\"autobox\" id=\"autoBox\" title=\"20초 동안 아무 입력이 없으면 자동으로 들어갑니다\">\n          <span class=\"cd\"><svg viewBox=\"0 0 24 24\"><circle class=\"bgc\" cx=\"12\" cy=\"12\" r=\"9\"/><circle class=\"fgc\" id=\"cdRing\" cx=\"12\" cy=\"12\" r=\"9\"/></svg></span>\n          <b id=\"cdNum\">20</b>\n          <span class=\"lbl\">자동 수납</span>\n          <button class=\"toggle on\" id=\"autoToggle\" aria-pressed=\"true\" aria-label=\"자동 수납 켜기/끄기\"><i></i></button>\n        </div>\n        <button class=\"minbtn\" id=\"minBtn\">축소 <b>⌄</b></button>\n      </div>\n    </div>\n\n    <div class=\"st-body\">\n      <!-- 무대 -->\n      <div class=\"stagecol\">\n        <div class=\"stage\" id=\"stage\" data-state=\"idle\">\n          <div class=\"vwrap\">\n            <video id=\"vm\" class=\"on\" src=\"studio/img/studio_male_560.mp4\" poster=\"studio/img/studio_male_poster.jpg\" autoplay muted loop playsinline preload=\"auto\"></video>\n            <video id=\"vf\" src=\"studio/img/studio_female_560.mp4\" poster=\"studio/img/studio_female_poster.jpg\" muted loop playsinline preload=\"auto\"></video>\n          </div>\n          <div class=\"stage-vig\"></div><div class=\"stage-scan\"></div>\n          <div class=\"stage-top\">\n            <span class=\"live\"><i></i>LIVE · 3D STUDIO</span>\n            <img class=\"wm\" src=\"studio/assets/llano_logo_v4_h.svg\" alt=\"LLANO\">\n          </div>\n          <div class=\"holo\" id=\"holo\">\n            <div class=\"holo-h\"><i></i>실시간 분석 <b id=\"holoAddr\">계양 서운동</b></div>\n            <div class=\"holo-r\"><span>실투자금</span><b id=\"hInv\">6,426만</b></div>\n            <div class=\"holo-r\"><span>예상 수익률</span><b class=\"up\" id=\"hRet\">+155.9%</b></div>\n            <div class=\"holo-r\"><span>마지노선</span><b id=\"hMax\">1억 9,350만</b></div>\n          </div>\n          <div class=\"stage-lt\">\n            <b id=\"stName\">김도현 실장</b>\n            <span id=\"stSub\">경매·NPL·토지 현장 22년</span>\n            <em id=\"stTag\">경매 · NPL · 토지</em>\n          </div>\n          <div class=\"thinkbar\" id=\"thinkbar\">\n            <b>🔎 조건에 맞는 물건을 찾고 있습니다…</b>\n            <div class=\"tsteps\"><i class=\"on\"></i><i></i><i></i><i></i></div>\n            <span id=\"thinkTxt\">주소·지적 확인</span>\n          </div>\n          <div class=\"stage-status\"><span class=\"sdot\"></span><span id=\"statusTxt\">말씀을 기다리고 있어요</span><div class=\"waves\" id=\"waves\"></div></div>\n        </div>\n\n        <div class=\"wall\">\n          <div class=\"wall-h\">🎧 실장님 음성 브리핑 · 실시간 자막 <span id=\"talkState\">대기</span></div>\n          <div class=\"wall-sub\" id=\"liveSub\"><div class=\"ph\">실장님이 말씀하시면 여기에 자막이 실시간으로 올라옵니다.</div></div>\n          <div class=\"wall-kpi\">\n            <div><span>분석 기준</span><b>2026.12.11</b></div>\n            <div><span>리포트</span><b>A4 2쪽</b></div>\n            <div><span>응답</span><b>평균 2분</b></div>\n          </div>\n          <div class=\"wall-trend\">\n            <div class=\"th\"><b>처인구 토지 중위 평당</b><i>만 원 · 24개월</i></div>\n            <div class=\"bars\" id=\"wallBars\"></div>\n          </div>\n          <div class=\"wall-quick\" id=\"quick\">\n            <button data-q=\"인천 1억대 경매 아파트 찾아줘\"><b>🎙️</b> 인천 1억대 경매 아파트</button>\n            <button data-q=\"경기도 용인시 처인구 이동읍 천리 975-1 분석해줘\"><b>📍</b> 천리 975-1 분석해줘</button>\n            <button data-q=\"용인 처인구 토지 시세 알려줘\"><b>📈</b> 처인구 토지 시세</button>\n          </div>\n        </div>\n      </div>\n\n      <!-- 대화 -->\n      <section class=\"chatp\">\n        <div class=\"chat-head\">\n          <b>상담 대화</b>\n          <span class=\"sub\">음성 + 실시간 자막</span>\n          <span class=\"trial\" id=\"trialChip\">1분 체험 <b id=\"trialNum\">1/2</b></span>\n        </div>\n        <div class=\"thread\" id=\"thread\"></div>\n        <div class=\"composer\">\n          <div class=\"inbar\">\n            <button class=\"mic\" id=\"mic\" aria-label=\"말로 묻기\">\n              <svg viewBox=\"0 0 24 24\"><path d=\"M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z\"/></svg>\n            </button>\n            <input id=\"askInput\" type=\"text\" placeholder=\"주소나 조건을 말하세요 — 예: 천리 975-1\" autocomplete=\"off\">\n            <button class=\"send\" id=\"send\" aria-label=\"보내기\">↑</button>\n          </div>\n          <div class=\"hint\"><span class=\"cmd\">들어가 있어</span> 라고 하면 접히고 · <span class=\"cmd\">나와</span> 라고 부르면 다시 나옵니다 · <span id=\"hintTrial\">체험 1회 남음</span></div>\n        </div>\n      </section>\n\n      <!-- 리포트 -->\n      <aside class=\"panelp\">\n        <div class=\"panel-head\"><b>📄 분석 리포트</b><span class=\"sub\">A4 · 2쪽</span></div>\n        <div class=\"prevwrap\"><div class=\"prev\" id=\"prev\"><div class=\"prev-inner\" id=\"prevInner\"></div><span class=\"pgchip\">1쪽 / 2쪽</span></div></div>\n        <div class=\"ptips\">\n          <span>✓ 물건마다 자동 생성 · 명함 로고</span>\n          <span>✓ 상담사 서명 · 출처 · 조회 시각</span>\n        </div>\n        <div class=\"psec\">\n          <b>리포트 2쪽 구성</b>\n          <span>1쪽 — 물건 개요 · 권리분석 요약 · 수익 계산</span>\n          <span>2쪽 — 시세 근거 · 입찰 체크리스트 · 출처</span>\n        </div>\n        <div class=\"pjoin\">\n          <div><b>💎 정회원 첫 달 19,000원</b><span>음성 상담 · 리포트 무제한</span></div>\n          <button id=\"pJoin\">전환</button>\n        </div>\n        <div class=\"panel-foot\">\n          <button class=\"btn btn-primary b\" id=\"dlPanel\">📄 리포트 파일 바로 받기 (PDF)</button>\n          <div class=\"two\">\n            <button class=\"btn btn-ghost b\" id=\"printPanel\">🖨️ 인쇄로 열기</button>\n            <button class=\"btn btn-ghost b\" id=\"openDetail2\">권리분석 상세</button>\n          </div>\n          <span class=\"pnote\"><img src=\"studio/assets/llano_logo_v4_h.svg\" alt=\"\">라노 명함 로고 · 상담사 서명 · 출처 표기</span>\n        </div>\n      </aside>\n    </div>\n\n    <div class=\"st-foot\">\n      <span class=\"auto-note\">⏱ <b id=\"autoNote\">자동 수납 20초</b> · 입력·스크롤·터치가 있으면 다시 20초부터</span>\n      <span class=\"auto-note\">· “들어가 있어” 즉시 수납 · “나와” 즉시 등장</span>\n      <span class=\"hf\">\n        <button id=\"hfToggle\">👂 계속 듣기</button>\n      </span>\n    </div>\n  </section>\n</div>\n\n<div class=\"toast\" id=\"toast\"></div>\n<div class=\"modal\" id=\"modal\"><div class=\"box\">\n  <div class=\"hd\"><b id=\"mTitle\">권리분석 상세</b><button class=\"x\" id=\"mClose\">✕</button></div>\n  <div class=\"bd\" id=\"mBody\"></div>\n</div></div>";
  shadow.appendChild(wrapEl);

  var ROOT = shadow;
  const $ = (s, r) => (r || ROOT).querySelector(s);
  const $$ = (s, r) => Array.from((r || ROOT).querySelectorAll(s));
  const wrap = wrapEl;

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
        face:'studio/img/face_male.jpg',b64:'face_male',video:'studio/img/studio_male_560.mp4',poster:'studio/img/studio_male_poster.jpg',
        greet:'김도현 실장이 응대합니다',voice:'male'},
  female:{key:'female',name:'서지윤 실장',full:'서지윤 실장 · 라노 부동산 상담실',sub:'아파트·상가 권리분석 17년',tag:'아파트 · 상가 · 권리분석',
        face:'studio/img/face_female.jpg',b64:'face_female',video:'studio/img/studio_female_560.mp4',poster:'studio/img/studio_female_poster.jpg',
        greet:'서지윤 실장이 응대합니다',voice:'female'}
};
let who='male';
function whoInfo(){ return WHO[who]||WHO.male; }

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
      <img src="studio/assets/logo_small.png" alt="LLANO">
      <div class="r"><b>권리분석 리포트</b><span>2026.12.11 조회 · ${item.id.toUpperCase()}-2026-1211</span></div>
    </div>
    <h1>${item.name}</h1>
    <div class="sub">${item.addr} · ${item.court} · ${item.bid}</div>
    <div class="tags">${(r.tags||[]).map(t=>`<span>${t}</span>`).join('')}</div>
    <div class="kpis">${r.kpis.map(k=>`<div class="kpi"><span>${k.l}</span><b>${k.v}</b></div>`).join('')}</div>
    ${body}
    <div class="sig"><img src="${whoInfo().face}" alt=""><div><b>${whoInfo().full}</b><span>${whoInfo().sub} · llano.co.kr</span></div></div>
    <div class="note">※ 본 리포트는 법원 매각공고·국토부 실거래·KB시세·온비드 공개자료를 바탕으로 한 추정 자료이며 감정평가가 아닙니다. 투자 판단과 책임은 이용자에게 있습니다.</div>
    <div class="dfoot"><img src="studio/assets/logo_small.png" alt=""><span>라노 LLANO Discovery · llano.co.kr</span><span class="r">1 / 2</span></div></div>`;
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
    doc.addImage(window.__LLANO_IMG.logo,'PNG',M,11,38,7.85);
    doc.setFontSize(8.6); doc.setTextColor(COL.muted[0],COL.muted[1],COL.muted[2]);
    const t1='권리분석 리포트'; doc.text(t1,PW-M-doc.getTextWidth(t1),13.6);
    const t2='2026.12.11 조회 · '+item.id.toUpperCase()+'-2026-1211';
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
      doc.addImage(window.__LLANO_IMG.logo,'PNG',M,PH-13.4,24,5);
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

const LOGO='studio/assets/llano_logo_h.png', FACE='studio/img/face_male.jpg';

async function downloadReport(item){
  const btn=$('#dlPanel');
  try{
    toast('리포트 파일을 만들고 있습니다…');
    await ensureLibs();
    const doc=makePdf(item);
    const safe=(item.id==='land'?'용인처인구_천리975-1':(item.id==='gyeyang'?'인천계양_효성해링턴405':'서울강서_동양하우징304'));
    doc.save(`라노_권리분석리포트_${safe}_20261211.pdf`);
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
  <div class="hd"><img src="${location.href.replace(/index\.html.*$/,'')}studio/assets/llano_logo_h.png"><div class="r">권리분석 리포트<br>2026.12.11 조회</div></div>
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
const stageEl=$('#stage'), statusTxt=$('#statusTxt');
let thinkTimer=null, speaking=false;
function setState(s,label){
  stageEl.dataset.state=s;
  if(label) statusTxt.textContent=label;
  const t=$('#talkState'); if(t) t.textContent = s==='speak'?'말하는 중':s==='think'?'분석 중':s==='listen'?'듣는 중':'대기';
}
function think(){
  setState('think','조건에 맞는 물건을 찾고 있습니다…');
  const bar=$('#thinkbar'), steps=$$('.tsteps i',bar), txt=$('#thinkTxt');
  const labels=['주소·지적 확인','실거래·공시지가 대조','경매·공매·NPL 검색','가치판단 작성'];
  let i=0; steps.forEach(s=>s.classList.remove('on')); steps[0].classList.add('on'); txt.textContent=labels[0];
  clearInterval(thinkTimer);
  thinkTimer=setInterval(()=>{ i++; if(i<labels.length){ steps[i].classList.add('on'); txt.textContent=labels[i]; } },420);
}
function thinkEnd(){ clearInterval(thinkTimer); $$('.tsteps i').forEach(s=>s.classList.add('on')); }

/* ---------- 음성 (TTS) ---------- */
const synth = window.speechSynthesis || null;
let voices=[];
function loadVoices(){ if(synth) voices=synth.getVoices()||[]; }
if(synth){ loadVoices(); synth.onvoiceschanged=loadVoices; }
function pickVoice(g){
  if(!voices.length) loadVoices();
  const ko=voices.filter(v=>/ko(-|_)KR|Korean/i.test(v.lang||'')||/한국/i.test(v.name||''));
  if(!ko.length) return null;
  const female=/female|여성|Yuna|Sora|Heami|Google 한국의|SunHi/i, male=/male|남성|InJoon|Gook|Minho/i;
  const hit=ko.find(v=> (g==='female'?female:male).test(v.name||''));
  return hit||ko[0];
}
function speak(text, opts){
  opts=opts||{};
  if(!synth || opts.mute) return Promise.resolve();
  try{
    synth.cancel();
    const u=new SpeechSynthesisUtterance(text);
    const g=whoInfo().voice;
    const v=pickVoice(g); if(v) u.voice=v;
    u.lang='ko-KR'; u.rate = g==='female'?1.02:0.97; u.pitch = g==='female'?1.08:0.94;
    speaking=true; touch();
    return new Promise(res=>{
      let done=false; const fin=()=>{ if(done) return; done=true; speaking=false; res(); };
      u.onend=fin; u.onerror=fin;
      setTimeout(fin, 1500+text.length*95);
      synth.speak(u);
    });
  }catch(e){ speaking=false; return Promise.resolve(); }
}

/* ---------- 말풍선 ---------- */
function scrollThread(){const t=$('#thread'); if(t) t.scrollTop=t.scrollHeight+40;}
function liveSub(text, me){
  const box=$('#liveSub'); if(!box) return;
  const ph=$('.ph',box); if(ph) ph.remove();
  const d=document.createElement('div'); d.className='sl'+(me?' me':'');
  const b=document.createElement('b'); b.textContent=me?'질문':whoInfo().name.replace(' 실장','');
  d.appendChild(b); d.appendChild(document.createTextNode(text));
  box.appendChild(d);
  while(box.children.length>5) box.removeChild(box.firstChild);
  box.scrollTop=box.scrollHeight;
}
async function say(text, opts){
  opts=opts||{};
  const thread=$('#thread');
  liveSub(text,false);
  const row=document.createElement('div'); row.className='row';
  row.innerHTML='<div class="av"><img src="'+whoInfo().face+'" alt=""></div><div class="bub"></div>';
  thread.appendChild(row); scrollThread(); touch();
  const bub=$('.bub',row); const span=document.createElement('span'); span.className='tw'; bub.appendChild(span);
  const speakP = opts.mute? Promise.resolve() : speak(text);
  const per = text.length>150? 15:19;
  await new Promise(res=>{
    let i=0; const t=setInterval(()=>{ i+=1; span.textContent=text.slice(0,i); if(i%12===0) scrollThread(); if(i>=text.length){ clearInterval(t); res(); } }, per);
  });
  await speakP;
  touch();
}
function addMe(text){
  const t=$('#thread'); const r=document.createElement('div'); r.className='row me';
  const d=document.createElement('div'); d.className='bub'; d.textContent=text;
  r.appendChild(d); t.appendChild(r); scrollThread(); touch(); liveSub(text,true);
}
function addSys(text){
  const t=$('#thread'); const r=document.createElement('div'); r.className='sysline';
  r.innerHTML='<span>'+text+'</span>'; t.appendChild(r); scrollThread();
}
function addListing(item, opts){
  opts=opts||{};
  const t=$('#thread'); const el=document.createElement('div'); el.className='lcard';
  const k=item.kpi;
  el.innerHTML=`
    <div class="lcard-top">
      <span class="chip">${item.kind}</span>
      <span class="chip amber">${item.dday}</span>
      <span class="nm">${item.court.split(' ')[0]}</span>
    </div>
    <h4>${item.name}</h4>
    <div class="ad">${item.addr}</div>
    <div class="metrics">
      ${k.map(x=>`<div><span>${x.l}</span><b class="${x.hi?'hi':(x.gold?'gold':'')}">${x.v}</b></div>`).join('')}
    </div>
    <div class="lrows">
      ${item.rows.slice(0,2).map(r=>`<div class="lrow"><i>${r[0]}</i><b>${r[1]}</b></div>`).join('')}
    </div>
    <div class="lacts">
      <button class="a pdf" data-dl="${item.id}">📄 분석 리포트 파일 바로 다운로드 (PDF) <small>A4 2쪽</small></button>
      <button class="a" data-detail="${item.id}">🔍 권리분석 상세</button>
      <button class="a" data-prev="${item.id}">📑 리포트 미리보기</button>
    </div>
    <div class="lfoot"><img src="studio/assets/llano_logo_v4_h.svg" alt="">라노 명함 로고 · 상담사 서명 · 출처 표기</div>`;
  t.appendChild(el); scrollThread(); touch();
  updateHolo(item);
}
function addMarket(){
  const t=$('#thread'); const el=document.createElement('div'); el.className='mcard';
  const max=Math.max(...MARKET.bars.map(b=>b[1]));
  el.innerHTML=`<h4>${MARKET.title}</h4>
    <div class="bars2">${MARKET.bars.map(([n,v])=>`<div class="bar"><span>${n}</span><u><i style="width:${Math.round(v/max*100)}%"></i></u><b>${v}만</b></div>`).join('')}</div>
    <div class="mnote">${MARKET.note}</div>`;
  t.appendChild(el); scrollThread(); touch();
}
let upsellShown=false;
function addUpsell(){
  if(upsellShown) return; upsellShown=true;
  const t=$('#thread'); const el=document.createElement('div'); el.className='upsell';
  el.innerHTML=`<b>💎 정회원이면 여기서 계속 이어집니다</b>
    <p>음성 물건 찾기 <b>무제한</b> · 권리분석 리포트 <b>무제한 다운로드</b> · 매일 추천물건. 1건만 필요하시면 5,900원 이용권도 있습니다.</p>
    <div class="rowb"><button class="btn btn-gold" data-vip="1">정회원 전환 (첫 달 19,000원)</button><button class="btn btn-ghost" data-one="1">1건 5,900원</button></div>`;
  t.appendChild(el); scrollThread(); touch();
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

let used=1; const LIMIT=2;
function updateTrial(){
  $('#trialNum').textContent = Math.min(used,LIMIT)+'/'+LIMIT;
  $('#hintTrial').textContent = used>=LIMIT? '체험 종료 · 정회원은 무제한' : ('체험 '+Math.max(0,LIMIT-used)+'회 남음');
}

/* ---------- 명령어 ---------- */
function commandOf(t){
  const s=String(t||'').replace(/\s+/g,'');
  if(/(들어가있어|들어가줘|들어가|접어|접어줘|수납|닫아|닫어|사라져|숨어)/.test(s)) return 'min';
  if(/(나와줘|나와|나와라|나오너라|나오|불러줘|불러|깨워|등장|열어줘)/.test(s)) return 'open';
  return null;
}

async function handleAsk(text){
  text=String(text||'').trim(); if(!text) return;
  const cmd=commandOf(text);
  if(cmd==='min'){
    addSys('🎙️ “'+text+'” — 스튜디오를 접습니다');
    setTimeout(()=>minimize('command'),420);
    return;
  }
  if(cmd==='open'){ openStudio(); return; }
  if(!isOpen()) openStudio();
  if(used>=LIMIT){
    addMe(text);
    await say('여기까지가 1분 체험입니다. 정회원이시면 이 질문부터 바로 이어서 찾아 드리고 리포트도 계속 받으실 수 있습니다.', {mute:false});
    addUpsell();
    return;
  }
  addMe(text);
  used++; updateTrial();
  const q=text.replace(/\s+/g,' ');
  let key=null;
  if(/(천리|용인.*처인|975)/.test(q) && !/시세|얼마/.test(q)) key='land';
  else if(/(토지|시세|평당|땅)/.test(q) && !/(천리|975)/.test(q)) key='market';
  else if(/(인천|경매|아파트|오피스텔|1억|2억)/.test(q)) key='gyeyang';
  else if(/(등촌|강서|서울)/.test(q)) key='deungchon';

  think();
  await new Promise(r=>setTimeout(r,1700));
  thinkEnd();

  if(key==='market'){
    for(const line of SCRIPTS.market){ await say(line); await new Promise(r=>setTimeout(r,120)); }
    addMarket();
    setState('listen','다음 질문을 기다리고 있어요');
    return;
  }
  if(!key){
    await say('말씀하신 주소는 지금 바로 조회하지 못했습니다. 아래 세 가지 예시로 먼저 보여드리고, 다음 단계에서 말씀하신 주소를 그대로 조회합니다.');
    await say('예를 들어 "인천 1억대 경매 아파트 찾아줘", "경기도 용인시 처인구 이동읍 천리 975-1 분석해줘" 이렇게 말씀하시면 됩니다.');
    setState('listen','다음 질문을 기다리고 있어요');
    return;
  }
  const item=ITEMS[key];
  const lines=SCRIPTS[key];
  for(let i=0;i<lines.length-1;i++){ await say(lines[i]); await new Promise(r=>setTimeout(r,120)); }
  selectItem(item);
  addListing(item);
  await say(lines[lines.length-1]);
  setState('listen','다음 질문을 기다리고 있어요');
  if(used>=LIMIT) addUpsell();
}

/* ---------- 3D 스튜디오 열기 / 접기 ---------- */
const vr=$('#vr'), orb=$('#orb');
let opened=false, openTimer=null;
function isOpen(){ return opened; }
function openStudio(opts){
  opts=opts||{};
  if(opts.who) setWho(opts.who,{silent:true});
  if(opened){ touch(); return; }
  opened=true;
  vr.classList.add('on'); vr.setAttribute('aria-hidden','false');
  try { wrap.classList.add('is-open'); } catch (e) {}
  document.body.style.overflow='hidden';
  if(openTimer) clearTimeout(openTimer);
  openTimer=setTimeout(()=>{ ensureVideoPlaying(); fitPrev(); }, 60);
  setState('listen','말씀을 기다리고 있어요');
  touch();
  if(opts.item){ selectItem(opts.item); updateHolo(opts.item); }
}
function minimize(reason){
  if(!opened) return;
  opened=false;
  vr.classList.remove('on'); vr.setAttribute('aria-hidden','true');
  try { wrap.classList.remove('is-open'); } catch (e) {}
  document.body.style.overflow='';
  try{ synth && synth.cancel(); }catch(e){}
  speaking=false;
  try{ stageEl.dataset.state='idle'; }catch(e){}
  if(reason==='auto') toast('20초 동안 입력이 없어 자동으로 들어갔습니다 · 부르시면 다시 나옵니다');
  if(reason==='command') toast('들어가 있습니다 · 플로팅 버튼을 누르거나 “나와”라고 말하세요');
}

/* ---------- 자동 수납 (20초) ---------- */
const IDLE_MS=20000;
let autoHide=true, lastAct=Date.now(), cdTimer=null;
const CD=2*Math.PI*9;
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
  const md=$('#modal');
  if(md && md.classList.contains('on')){ lastAct=Date.now(); return; }
  const left=Math.max(0, IDLE_MS-(Date.now()-lastAct));
  paintCd(left);
  if(autoHide && left<=0) minimize('auto');
}
function setAutoHide(on){
  autoHide=!!on;
  $('#autoToggle').classList.toggle('on',autoHide);
  $('#autoToggle').setAttribute('aria-pressed',String(autoHide));
  const note=$('#autoNote');
  if(note) note.textContent = autoHide? '자동 수납 20초' : '자동 수납 꺼짐';
  paintCd(IDLE_MS);
}

/* ---------- 실장 전환 ---------- */
function ensureVideoPlaying(){
  const vm=$('#vm'), vf=$('#vf');
  const cur=whoInfo();
  const on=cur.key==='male'?vm:vf, off=cur.key==='male'?vf:vm;
  if(off){ off.classList.remove('on'); try{ off.pause(); }catch(e){} }
  if(on){ on.classList.add('on'); try{ const p=on.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
}
function updateHolo(item){
  if(!item) return;
  const k=item.kpi||[];
  const h=(id,v)=>{ const el=$(id); if(el) el.textContent=v; };
  h('#holoAddr',(item.addr||'').split(' ').slice(0,2).join(' ').replace('경기도 ',''));
  if(k[0]) h('#hInv',k[0].v);
  if(k[1]) h('#hRet',k[1].v);
  if(k[2]) h('#hMax',k[2].v);
}
function setWho(k, opts){
  opts=opts||{};
  if(!WHO[k]) return;
  who=k;
  const W=whoInfo();
  $$('#whoSwitch button').forEach(b=>b.classList.toggle('on', b.dataset.who===k));
  $('#stName').textContent=W.name;
  $('#stSub').textContent=W.sub;
  $('#stTag').textContent=W.tag;
  $$('#thread .row:not(.me) .av img').forEach(im=>{ im.src=W.face; });
  const sys=$('#thread .sysline span');
  if(sys && /응대합니다|전환/.test(sys.textContent)) sys.textContent='라노 3D 버추얼 스튜디오 · '+W.greet;
  ensureVideoPlaying();
  selectItem(current);
  updateHolo(current);
  touch();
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
  const t=$('#thread'); t.innerHTML='';
  const sub=$('#liveSub'); if(sub) sub.innerHTML='<div class="ph">실장님이 말씀하시면 여기에 자막이 실시간으로 올라옵니다.</div>';
  addSys('라노 3D 버추얼 스튜디오 · '+whoInfo().greet);
  addMe('인천 1억대 경매 아파트 찾아줘');
  const b1=document.createElement('div'); b1.className='row';
  b1.innerHTML='<div class="av"><img src="'+whoInfo().face+'" alt=""></div><div class="bub">인천 계양구 서운동에 조건에 맞는 물건이 하나 있습니다. 감정가 <em>2억 5,300만 원</em>이 두 번 유찰돼 3차 최저가가 <em>1억 2,397만 원</em>이고, 실투자금 <em>6,426만 원</em>에 <em>수익률 155.9%</em>로 계산됩니다. 임차인 보증금 1억 8,000만 원에 HUG 말소 확약이 걸려 있어 확약서 원문 확인은 꼭 필요합니다. 정리한 내용은 아래 카드에서 <b>A4 리포트 파일</b>로 바로 받으실 수 있습니다.</div>';
  t.appendChild(b1);
  addListing(ITEMS.gyeyang);
  scrollThread();
  liveSub('인천 계양구 서운동에 감정가 49%까지 내려온 3차 물건이 있습니다. 실투자금 6,426만 원, 수익률 155.9%로 계산됩니다.',false);
  liveSub('다만 임차인 보증금 1억 8,000만 원에 HUG 말소 확약이 걸려 있어 확약서 원문 확인이 꼭 필요합니다.',false);
}

/* ---------- 이벤트 ---------- */
$('#orb').addEventListener('click',()=>openStudio());
$('#minBtn').onclick=()=>minimize('button');
$('#veil').onclick=()=>minimize('button');
$('#whoSwitch').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; setWho(b.dataset.who); });
$('#autoToggle').onclick=e=>{ e.stopPropagation(); setAutoHide(!autoHide); touch(); };
$('#autoBox').onclick=()=>{ if(autoHide){ setAutoHide(false); toast('자동 수납을 껐습니다'); } else { setAutoHide(true); toast('자동 수납 20초를 켰습니다'); } };
$('#cdRing') && ($('#cdRing').style.strokeDasharray=String(CD));

/* 대화 */
$('#quick').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; handleAsk(b.dataset.q); });
$('#send').onclick=()=>{ const v=$('#askInput').value; $('#askInput').value=''; handleAsk(v); };
$('#askInput').addEventListener('keydown',e=>{ if(e.key==='Enter'){ const v=e.target.value; e.target.value=''; handleAsk(v);} });

/* 마이크 */
let rec=null, demoIdx=0;
const DEMO_Q=['인천 1억대 경매 아파트 찾아줘','경기도 용인시 처인구 이동읍 천리 975-1 분석해줘','용인 처인구 토지 시세 알려줘','들어가 있어','나와'];
$('#mic').onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR || rec){ simulateMic(); return; }
  try{
    rec=new SR(); rec.lang='ko-KR'; rec.interimResults=false; rec.maxAlternatives=1;
    $('#mic').classList.add('rec'); setState('listen','듣고 있어요… 말씀하세요');
    rec.onresult=ev=>{
      const txt=ev.results[0][0].transcript;
      $('#askInput').value=txt;
      setTimeout(()=>{ $('#askInput').value=''; handleAsk(txt); },300);
    };
    rec.onerror=()=>{ simulateMic(); };
    rec.onend=()=>{ $('#mic').classList.remove('rec'); rec=null; };
    rec.start();
  }catch(e){ simulateMic(); }
};
function simulateMic(){
  const q=DEMO_Q[demoIdx++%DEMO_Q.length];
  $('#mic').classList.add('rec'); setState('listen','듣고 있어요… “'+q+'”');
  setTimeout(()=>{ $('#mic').classList.remove('rec'); handleAsk(q); },1200);
}

/* 계속 듣기 */
let hfOn=false, hfRec=null, hfRestart=false;
$('#hfToggle').onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!hfOn){
    if(!SR){ toast('이 브라우저에서는 계속 듣기를 지원하지 않습니다 · 마이크 버튼을 눌러 주세요'); return; }
    hfOn=true; hfRestart=true; $('#hfToggle').classList.add('on'); $('#hfToggle').textContent='👂 듣는 중';
    startHF(); toast('“나와”라고 부르면 스튜디오가 나옵니다');
  }else{
    hfOn=false; hfRestart=false; $('#hfToggle').classList.remove('on'); $('#hfToggle').textContent='👂 계속 듣기';
    try{ hfRec && hfRec.stop(); }catch(e){} hfRec=null;
  }
};
function startHF(){
  if(!hfOn) return;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  try{
    hfRec=new SR(); hfRec.lang='ko-KR'; hfRec.continuous=false; hfRec.interimResults=false;
    hfRec.onresult=ev=>{
      const txt=ev.results[0][0].transcript||'';
      if(!isOpen() && commandOf(txt)==='open'){ openStudio(); toast('“'+txt+'” — 실장님이 나왔습니다'); }
      else if(isOpen()){ handleAsk(txt); }
    };
    hfRec.onerror=()=>{ if(hfOn) setTimeout(startHF,1200); };
    hfRec.onend=()=>{ if(hfOn && hfRestart) setTimeout(startHF,500); };
    hfRec.start();
  }catch(e){}
}

/* 카드 버튼 위임 */
$('#thread').addEventListener('click',e=>{
  const d=e.target.closest('[data-detail]'), p=e.target.closest('[data-prev]'), dl=e.target.closest('[data-dl]');
  if(d) openDetail(ITEMS[d.dataset.detail]);
  if(p){ selectItem(ITEMS[p.dataset.prev]); toast('오른쪽 리포트 미리보기를 바꿨습니다'); }
  if(dl) downloadReport(ITEMS[dl.dataset.dl]);
  if(e.target.closest('[data-vip]')) toast('정회원 전환 — 첫 달 19,000원 ');
  if(e.target.closest('[data-one]')) toast('1건 이용권 5,900원');
  touch();
});
$('#mClose').onclick=()=>$('#modal').classList.remove('on');
$('#modal').addEventListener('click',e=>{ if(e.target.id==='modal')$('#modal').classList.remove('on'); if(e.target.closest('[data-dl]'))downloadReport(ITEMS[e.target.closest('[data-dl]').dataset.dl]); if(e.target.closest('[data-print]'))openPrint(ITEMS[e.target.closest('[data-print]').dataset.print]); });
$('#dlPanel').onclick=()=>downloadReport(current);
$('#printPanel').onclick=()=>openPrint(current);
$('#openDetail2').onclick=()=>openDetail(current);
$('#pJoin').onclick=()=>toast('정회원 전환 — 첫 달 19,000원 ');

/* 스크롤·터치·입력이 있으면 자동 수납 타이머 리셋 */
['pointerdown','wheel','touchstart','keydown','input'].forEach(ev=>{
  vr.addEventListener(ev,()=>touch(),{passive:true});
});
vr.addEventListener('scroll',()=>touch(),true);
vr.addEventListener('pointermove',()=>{ if(Date.now()-lastAct>900) touch(); },{passive:true});
$('#thread').addEventListener('scroll',()=>touch(),{passive:true});

/* 키보드 */
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && opened) minimize('esc');
});

/* ---------- 시작 ---------- */
(function start(){
  for(let i=0;i<24;i++){ $('#waves').appendChild(document.createElement('i')); }
  wallBars();
  initThread();
  updateTrial();
  selectItem(ITEMS.gyeyang);
  updateHolo(ITEMS.gyeyang);
  setState('listen','말씀을 기다리고 있어요');
  setAutoHide(true);
  ensureVideoPlaying();
  setTimeout(fitPrev,80);
  setInterval(tickIdle,200);
  // 접힌 상태에서 실장님이 살아 움직이도록 영상은 계속 재생 (소리 없음)
  setTimeout(()=>{ if(!opened) ensureVideoPlaying(); },600);
})();


  function startWhenReady() {
    if (link.sheet && wrap.offsetWidth) { boot(); return; }
    link.addEventListener('load', boot);
    setTimeout(boot, 1200);            /* 캐시·구형 브라우저 대비 */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWhenReady);
  else startWhenReady();

  window.__LLANO_VR_STUDIO__ = true;
  window.LLANO_STUDIO = {
    open: function (o) { try { openStudio(o || {}); } catch (e) {} },
    close: function () { try { minimize('api'); } catch (e) {} },
    who: function (k) { try { setWho(k); } catch (e) {} },
    ask: function (q) { try { handleAsk(q); } catch (e) {} },
    layout: layout,
    el: host
  };
})();
