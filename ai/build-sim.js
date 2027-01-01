/* ══════════════════════════════════════════════════════════════════════
   🏗️ AI 건축·인테리어 시뮬레이션  ·  2026-12-15
   · 주소 + 희망 용도  →  사전 기획안 · 예상 공사비 범위 · 수익성 시뮬레이션
   · 방/현장 사진 + 스타일  →  비포·애프터 방향 · 셀프 자재/시공 가이드 · 라노마켓 자재
   · 정직한 범위: 정밀 CAD 도면·mm 실측이 아닌 '사전 기획 참고용'임을 화면에 항상 표시
   · SNS 공유 · 초저가 월정액(9,900원) / 1인 사업자 분양 CTA
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = 'https://llano-api.djh22321.workers.dev';
  var MARKET = 'https://llanomarket.com/';

  /* 원/㎡ 단가 — 2025~2026년 업계 공개 견적·공사비 지수를 참고한 '범위'입니다.
     실제 금액은 현장 조건(층수·엘리베이터·철거량·자재등급·지역 인건비)에 따라 달라집니다. */
  var COST = {
    resi_part:  { lo: 800000,  hi: 1300000, label: '주거 부분 리모델링(주방·욕실·도배·바닥)' },
    resi_full:  { lo: 1100000, hi: 1800000, label: '주거 전체 리모델링(철거 후 올수리)' },
    retail:     { lo: 650000,  hi: 1450000, label: '상가·카페 인테리어' },
    office:     { lo: 400000,  hi: 800000,  label: '사무실 인테리어' },
    newbuild:   { lo: 5500000, hi: 8500000, label: '근린생활시설 신축(철거·구조체 포함)' }
  };
  var SPLIT = [
    ['철거·폐기물·가설', 7],
    ['설비(급배수·냉난방·환기)', 17],
    ['전기·조명·소방', 11],
    ['마감(벽·바닥·천장)', 33],
    ['집기·가구·주방·욕실', 22],
    ['예비비(변경·돌발)', 10]
  ];
  var USES = [
    { id: 'cafe',      name: '카페·베이커리',        cost: 'retail',  icon: '☕' },
    { id: 'studio',    name: '원룸·다가구 임대',     cost: 'resi_full', icon: '🏘️' },
    { id: 'office',    name: '사무실·오피스',        cost: 'office',  icon: '🏢' },
    { id: 'shop',      name: '상가(일반 판매·서비스)', cost: 'retail', icon: '🏪' },
    { id: 'mix',       name: '상가주택(1층 상가+2층 주거)', cost: 'resi_full', icon: '🏬' },
    { id: 'house',     name: '주거 리모델링(내 집)',  cost: 'resi_full', icon: '🏠' }
  ];
  var SCOPES = [
    { id: 'part',  name: '부분 시공',   mul: 0.55 },
    { id: 'full',  name: '전체 리모델링', mul: 1 },
    { id: 'new',   name: '신축(철거 후)', mul: 0 }
  ];
  var STYLES = {
    modern:   { name: '모던',        wall: '#F5F6F7', floor: '#C9BFAE', light: '#FFF6E5', point: '#2F3A45', swatch: ['#F5F6F7', '#C9BFAE', '#2F3A45', '#8C949B'], desc: '무채색 벽 + 직선 가구 + 은은한 간접조명. 수납은 벽면에 붙여 바닥을 비웁니다.' },
    wood:     { name: '우드·내추럴',  wall: '#FAF6EF', floor: '#B98A5E', light: '#FFEFD6', point: '#5B7B54', swatch: ['#FAF6EF', '#B98A5E', '#5B7B54', '#D9C7A7'], desc: '오크 원목 톤 + 린넨 패브릭 + 식물. 조명은 2700K 따뜻한 빛으로.' },
    minimal:  { name: '미니멀·화이트', wall: '#FFFFFF', floor: '#E7E4DE', light: '#FFFFFF', point: '#B9B2A6', swatch: ['#FFFFFF', '#E7E4DE', '#B9B2A6', '#8A8F94'], desc: '흰 벽과 밝은 바닥, 가구 수를 줄이고 그림자만 남기는 구성.' },
    luxury:   { name: '럭셔리·호텔식', wall: '#1E1F22', floor: '#3A3330', light: '#FFD9A0', point: '#C9A24B', swatch: ['#1E1F22', '#3A3330', '#C9A24B', '#7A5C3E'], desc: '짙은 벽 + 대리석·황동 포인트 + 낮은 조도. 간접조명과 거울로 깊이를 줍니다.' },
    cafe:     { name: '카페·상업',     wall: '#F3EEE4', floor: '#8C6A4A', light: '#FFE2B0', point: '#0F6B4F', swatch: ['#F3EEE4', '#8C6A4A', '#0F6B4F', '#D8C3A5'], desc: '손님 동선을 짧게, 좌석은 창가 우선. 간판·메뉴판 조명을 따로 잡습니다.' }
  };
  var ROOMS = [
    { id: 'room',   name: '방·침실' },
    { id: 'living', name: '거실' },
    { id: 'kitchen', name: '주방' },
    { id: 'bath',   name: '욕실' },
    { id: 'store',  name: '상가·매장' },
    { id: 'office', name: '사무실' }
  ];
  var MATERIALS = {
    modern: [
      ['조명', 'LED 레일등 1m · 3색', '2.5만~6만원/개', '조명'],
      ['벽', '실크벽지(무광 화이트)', '1.5만~2.5만원/평', '벽지'],
      ['바닥', '강마루(오크그레이)', '4만~7만원/평', '장판'],
      ['포인트', '블랙 알루미늄 몰딩', '1만~2만원/자', '몰딩']
    ],
    wood: [
      ['조명', '우드 펜던트 · 2700K', '3만~9만원/개', '조명'],
      ['벽', '친환경 수성페인트(베이지)', '1.2만~2만원/평', '페인트'],
      ['바닥', '원목 강마루(오크)', '6만~11만원/평', '마루'],
      ['포인트', '린넨 커튼 · 원목 선반', '3만~12만원', '커튼']
    ],
    minimal: [
      ['조명', '매립 다운라이트 6인치', '1.5만~3만원/개', '조명'],
      ['벽', '무광 화이트 페인트', '1만~1.8만원/평', '페인트'],
      ['바닥', '이탈리안 포세린 타일 600각', '5만~9만원/평', '타일'],
      ['포인트', '숨김 수납 · 무몰딩', '10만~30만원', '수납']
    ],
    luxury: [
      ['조명', '간접조명 + 황동 펜던트', '6만~20만원/개', '조명'],
      ['벽', '대리석 패턴 마감재', '3만~8만원/평', '벽패널'],
      ['바닥', '대리석 타일 600각', '7만~15만원/평', '타일'],
      ['포인트', '황동 수전·손잡이', '5만~25만원', '수전']
    ],
    cafe: [
      ['조명', '트랙조명 + 간판조명', '3만~10만원/개', '조명'],
      ['벽', '수성페인트 + 원목 아트월', '1.5만~4만원/평', '페인트'],
      ['바닥', '상업용 강화마루/LVT', '4만~8만원/평', '장판'],
      ['포인트', '메뉴보드 · 테이블 4인', '8만~25만원', '가구']
    ]
  };
  var GUIDE = [
    ['1. 철거·정리', '바닥·벽지·몰딩을 뜯고 폐기물을 반출합니다. 공용부 보양은 필수.'],
    ['2. 설비·전기', '콘센트 위치를 먼저 정합니다(가구 배치 확정 후). 에어컨 배관·환기구는 이 단계에서.'],
    ['3. 벽·천장', '퍼티→샌딩→도장 또는 도배. 습기 많은 곳은 방수·환기 먼저.'],
    ['4. 바닥', '수평 확인 후 시공. 문턱 높이를 미리 재 두면 문이 걸리지 않습니다.'],
    ['5. 조명·스위치', '조명은 마지막이 아니라 3단계 전에 배선을 잡아 둡니다.'],
    ['6. 가구·소품', '큰 가구부터. 남는 벽에는 조명과 액자로 시선을 분산합니다.']
  ];

  var S = {
    tab: 'plan', busy: false,
    addr: '', bldg: null, bldgNote: '',
    photo: '', photoName: '', after: '',
    plan: null, style: 'modern', room: 'living', budget: 'mid'
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); }
  function eok(n) {
    n = Number(n) || 0;
    if (n >= 10000) n = Math.round(n / 10000) * 10000;
    if (n >= 100000000) {
      var a = Math.floor(n / 100000000), b = Math.round((n % 100000000) / 10000);
      return a + '억' + (b ? ' ' + won(b) + '만' : '');
    }
    if (n >= 10000) return won(Math.round(n / 10000)) + '만';
    return won(n);
  }
  function pyeong(m2) { return (Number(m2) || 0) / 3.3058; }
  function num(v, d) { var raw = String(v == null ? '' : v).trim(); var n = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw) ? Number(raw.replace(/,/g, '')) : NaN; return isFinite(n) && n > 0 ? n : (d || 0); }
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function jget(path) {
    return llJson(API + path, { method: 'GET' });
  }
  function jpost(path, body) {
    return llJson(API + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
    }, path === '/ai/gen-image' ? 120000 : 30000);
  }

  /* ── 화면 만들기 ─────────────────────────────────────────── */
  function build() {
    if ($('#sheetBuild')) return;
    var wrap = document.createElement('div');
    wrap.className = 'sheet wide';
    wrap.id = 'sheetBuild';
    wrap.hidden = true;
    wrap.innerHTML = ''
      + '<div class="sheet-card bs-card">'
      + '  <div class="bs-head">'
      + '    <div><h2>🏗️ AI 건축·인테리어 시뮬레이션</h2>'
      + '      <p class="bs-headsub">주소·사진만 넣으면 <b>사전 기획안·공사비 범위·수익성</b>까지 한 번에</p></div>'
      + '    <button type="button" class="bs-x" id="bsClose" aria-label="닫기">✕</button>'
      + '  </div>'
      + '  <div class="bs-notice">⚠️ <b>정직한 범위 안내</b> — 이 화면은 <b>정밀 시공 CAD 도면이나 mm 단위 실측이 아닙니다.</b> '
      + '     건축물대장·실거래 공개데이터와 업계 평균 단가로 만든 <b>사전 기획·AI 시뮬레이션 참고용</b>이며, '
      + '     실제 공사비·수익은 현장 실측과 업체 견적으로 확정됩니다.</div>'
      + '  <div class="bs-tabs" id="bsTabs">'
      + '    <button type="button" data-bs-tab="plan" class="on">📍 주소로 기획안</button>'
      + '    <button type="button" data-bs-tab="photo">🖼️ 사진으로 인테리어</button>'
      + '  </div>'
      + '  <div class="bs-body" id="bsBody">'
      + '    <section id="bsPlan">'
      + '      <div class="bs-grid2">'
      + '        <label class="fld"><span>주소 (지번 또는 도로명)</span>'
      + '          <input id="bsAddr" placeholder="" autocomplete="off"></label>'
      + '        <label class="fld"><span>희망 용도</span><select id="bsUse"></select></label>'
      + '      </div>'
      + '      <div class="bs-grid3">'
      + '        <label class="fld"><span>공사 범위</span><select id="bsScope"></select></label>'
      + '        <label class="fld"><span>연면적 ㎡ (비우면 대장 자동)</span><input id="bsArea" inputmode="decimal" placeholder=""></label>'
      + '        <label class="fld"><span>예산 상한 (만원, 선택)</span><input id="bsBudget" inputmode="numeric" placeholder=""></label>'
      + '      </div>'
      + '      <details class="bs-more"><summary>수익 계산 조건 (필요할 때만 바꾸세요)</summary>'
      + '        <div class="bs-grid3">'
      + '          <label class="fld"><span>월 임차료(만원)</span><input id="bsRent" inputmode="numeric" placeholder=""></label>'
      + '          <label class="fld"><span>객단가(원) · 카페</span><input id="bsTicket" inputmode="numeric" placeholder=""></label>'
      + '          <label class="fld"><span>매입가(만원, 선택)</span><input id="bsPrice" inputmode="numeric" placeholder=""></label>'
      + '        </div>'
      + '      </details>'
      + '      <div class="bs-acts">'
      + '        <button type="button" class="primary" id="bsGo">📐 기획안 · 공사비 · 수익 계산</button>'
      + '        <span class="bs-state" id="bsPlanState"></span>'
      + '      </div>'
      + '      <div id="bsRes" class="bs-res"></div>'
      + '    </section>'
      + '    <section id="bsPhoto" hidden>'
      + '      <div class="bs-upload" id="bsDrop">'
      + '        <input type="file" id="bsFile" accept="image/*" hidden>'
      + '        <button type="button" class="bs-upload-btn" id="bsPick">📷 방·현장 사진 올리기</button>'
      + '        <p>사진은 <b>이 브라우저 안에서만</b> 미리보기에 쓰이고, 서버에 저장하지 않습니다.</p>'
      + '      </div>'
      + '      <div class="bs-grid3">'
      + '        <label class="fld"><span>스타일</span><select id="bsStyle"></select></label>'
      + '        <label class="fld"><span>공간</span><select id="bsRoom"></select></label>'
      + '        <label class="fld"><span>예산</span><select id="bsMoney">'
      + '          <option value="low">100만원 이하 (부분·셀프)</option>'
      + '          <option value="mid" selected>300만원 안팎</option>'
      + '          <option value="high">500만원 이상 (전체)</option>'
      + '        </select></label>'
      + '      </div>'
      + '      <div class="bs-acts">'
      + '        <button type="button" class="primary" id="bsMake">✨ 비포·애프터 방향 만들기</button>'
      + '        <span class="bs-state" id="bsPhotoState"></span>'
      + '      </div>'
      + '      <div id="bsPres" class="bs-res"></div>'
      + '    </section>'
      + '  </div>'
      + '  <div class="bs-foot">'
      + '    <button type="button" class="ghost" id="bsShare">📤 SNS·카톡 공유</button>'
      + '    <button type="button" class="ghost" id="bsDoc">📄 기획서 저장</button>'
      + '    <button type="button" class="bs-cta" id="bsCta">👑 월 9,900원 토탈 패스 · 1인 사업자 분양</button>'
      + '  </div>'
      + '</div>';
    document.body.appendChild(wrap);

    /* 선택상자 채우기 */
    $('#bsUse', wrap).innerHTML = USES.map(function (u) { return '<option value="' + u.id + '">' + u.icon + ' ' + u.name + '</option>'; }).join('');
    $('#bsScope', wrap).innerHTML = SCOPES.map(function (s) { return '<option value="' + s.id + '">' + s.name + '</option>'; }).join('');
    $('#bsScope', wrap).value = 'full';
    $('#bsStyle', wrap).innerHTML = Object.keys(STYLES).map(function (k) { return '<option value="' + k + '">' + STYLES[k].name + '</option>'; }).join('');
    $('#bsRoom', wrap).innerHTML = ROOMS.map(function (r) { return '<option value="' + r.id + '">' + r.name + '</option>'; }).join('');
    $('#bsRoom', wrap).value = 'living';

    /* 이벤트 */
    $('#bsClose', wrap).addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    $$('#bsTabs button', wrap).forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-bs-tab')); });
    });
    $('#bsGo', wrap).addEventListener('click', runPlan);
    $('#bsAddr', wrap).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runPlan(); } });
    $('#bsPick', wrap).addEventListener('click', function () { $('#bsFile', wrap).click(); });
    $('#bsFile', wrap).addEventListener('change', onFile);
    $('#bsMake', wrap).addEventListener('click', runPhoto);
    $('#bsShare', wrap).addEventListener('click', share);
    $('#bsDoc', wrap).addEventListener('click', saveDoc);
    $('#bsCta', wrap).addEventListener('click', openCta);

    /* 주소가 주소창에 있으면 자동으로 채워 바로 계산합니다. */
    try {
      var sp = new URLSearchParams(location.search);
      var a = sp.get('addr') || '';
      if (a) {
        $('#bsAddr', wrap).value = a;
        var u = sp.get('use');
        if (u) $('#bsUse', wrap).value = u;
        var ar = sp.get('area');
        if (ar) $('#bsArea', wrap).value = ar;
        setTimeout(function () { runPlan(); }, 120);
      }
    } catch (e) { }
  }

  function setTab(t) {
    S.tab = t;
    $$('#bsTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-bs-tab') === t); });
    if ($('#bsPlan')) $('#bsPlan').hidden = t !== 'plan';
    if ($('#bsPhoto')) $('#bsPhoto').hidden = t !== 'photo';
  }
  function open(opts) {
    build();
    var w = $('#sheetBuild');
    w.hidden = false;
    if (opts && opts.tab) setTab(opts.tab);
    if (opts && opts.addr) { $('#bsAddr').value = opts.addr; runPlan(); }
    else if (!S.plan && !S.tab) setTab('plan');
  }
  function close() { if ($('#sheetBuild')) $('#sheetBuild').hidden = true; }

  /* ── ① 주소 기반 기획 ─────────────────────────────────────── */
  function runPlan() {
    if (S.busy) return;
    var addr = ($('#bsAddr').value || '').trim();
    if (addr.length < 4) { toast('주소를 넣어 주세요. (예: 인천 연수구 선학동 340)'); return; }
    for (var id of ['#bsArea','#bsRent','#bsPrice','#bsTicket']) {
      var field = $(id);
      if (field && field.value.trim() && !num(field.value, 0)) {
        $('#bsPlanState').textContent = '면적과 금액은 양수로 입력하거나 비워 주세요.';
        field.focus(); return;
      }
    }
    S.busy = true;
    $('#bsPlanState').textContent = '건축물대장·실거래를 조회하는 중…';
    $('#bsGo').disabled = true;
    var use = $('#bsUse').value;
    var scope = $('#bsScope').value;
    var areaIn = num($('#bsArea').value, 0);

    Promise.all([
      jget('/bldg?addr=' + encodeURIComponent(addr)).catch(function () { return { ok: false, reason: '대장 서버 응답 없음' }; }),
      jget('/rents?addr=' + encodeURIComponent(addr) + '&type=' + (use === 'studio' ? 'rh' : 'offi') + '&months=8').catch(function () { return { ok: false }; })
    ]).then(function (rs) {
      var b = rs[0] || {};
      var rents = rs[1] || {};
      S.addr = addr; S.bldg = b.ok ? b : null; S.bldgNote = b.ok ? '' : (b.reason || '건축물대장을 읽지 못했습니다.');
      var area = areaIn;
      /* 한 지번에 건물이 여러 동이면 대장의 면적은 '동 하나'의 값이라 전체로 쓰면 크게 틀립니다.
         이때는 자동으로 채우지 않고 직접 입력을 받습니다. */
      if (!area && b.ok && !b.ambiguous) area = num(b.totArea, 0);
      if (!area) area = 0;
      var plan = makePlan({ addr: addr, use: use, scope: scope, area: area, bldg: b, rents: rents });
      S.plan = plan;
      renderPlan(plan);
      $('#bsPlanState').textContent = plan.area ? '' : '연면적을 직접 넣어 주세요.';
    }).catch(function () {
      $('#bsPlanState').textContent = '조회 실패 — 잠시 뒤 다시 눌러 주세요.';
    }).then(function () {
      S.busy = false;
      $('#bsGo').disabled = false;
    });
  }

  function makePlan(o) {
    var useDef = USES.filter(function (u) { return u.id === o.use; })[0] || USES[0];
    var scopeDef = SCOPES.filter(function (s) { return s.id === o.scope; })[0] || SCOPES[1];
    var b = o.bldg || {};
    var area = Number(o.area) || 0;
    var p = pyeong(area);
    var costKey = o.scope === 'new' ? 'newbuild' : useDef.cost;
    var unit = COST[costKey];
    var mul = 1;
    if (o.scope === 'part') mul = 0.55;
    if (o.scope === 'new') mul = 1;
    var lo = Math.round(area * unit.lo * mul);
    var hi = Math.round(area * unit.hi * mul);
    /* 층수·지하 보정 — 엘리베이터 없는 고층·지하 작업은 인건비가 더 듭니다. */
    var floors = Number(b.grndFlrCnt) || 0;
    if (floors >= 4) { lo = Math.round(lo * 1.05); hi = Math.round(hi * 1.08); }
    if ((Number(b.ugrndFlrCnt) || 0) > 0) { lo = Math.round(lo * 1.03); hi = Math.round(hi * 1.06); }
    if (useDef.id === 'cafe' || useDef.id === 'shop') hi = Math.round(hi * 1.1); /* 상업 간판·집기 */

    var rows = SPLIT.map(function (s) {
      return { name: s[0], pct: s[1], lo: Math.round(lo * s[1] / 100), hi: Math.round(hi * s[1] / 100) };
    });

    var rev = makeRevenue(o, useDef, area, lo, hi);
    return {
      addr: o.addr, use: useDef, scope: scopeDef, unit: unit, costKey: costKey,
      area: area, py: p, lo: lo, hi: hi, rows: rows, rev: rev,
      budget: num($('#bsBudget') ? $('#bsBudget').value : '', 0) * 10000,
      bldg: b, rents: o.rents || {}
    };
  }

  function makeRevenue(o, useDef, area, lo, hi) {
    var mid = Math.round((lo + hi) / 2);
    var out = { items: [], note: '', invest: mid, monthly: 0, mcost: 0, profit: 0, roi: 0, payback: 0, label: '' };
    var rentIn = num($('#bsRent') ? $('#bsRent').value : '', 0) * 10000;
    var priceIn = num($('#bsPrice') ? $('#bsPrice').value : '', 0) * 10000;
    var deposit = 0;

    if (useDef.id === 'cafe') {
      var seats = Math.max(4, Math.min(60, Math.floor(area * 0.85 / 3.0)));
      var ticket = num($('#bsTicket') ? $('#bsTicket').value : '', 0) || 7000;
      var turn = 2.5, days = 26;
      var sales = Math.round(seats * turn * ticket * days);
      var rent = rentIn || Math.round(area * 28000);
      var staff = Math.max(1, Math.ceil(seats / 25)) * 2300000;
      var food = Math.round(sales * 0.32);
      var etc = Math.round(sales * 0.08);
      out.monthly = sales; out.mcost = food + staff + rent + etc; out.profit = sales - out.mcost;
      out.items = [
        ['월 매출(추정) ', '좌석 ' + seats + '석 × 회전 ' + turn + '회 × ' + won(ticket) + '원 × ' + days + '일', sales],
        ['재료비(32%)', '원두·식자재·포장', -food],
        ['인건비', '직원 ' + Math.round(staff / 2300000) + '명 기준', -staff],
        ['임차료', rentIn ? '직접 입력값' : '면적 × 2.8만원/㎡ 추정', -rent],
        ['관리·공과·마케팅(8%)', '전기·수도·카드수수료·홍보', -etc]
      ];
      out.note = '좌석·회전(1일 2.5회)·객단가(7,000원)·재료비(32%)는 카페 업계 평균을 쓴 가정값입니다. 상권과 요일에 따라 크게 달라지니 실제 조건으로 바꿔 보세요.'
        + (area > 200 ? ' ※ 200㎡가 넘으면 좌석을 60석까지만 잡았습니다 — 층·구역을 나눠 따로 계산하는 편이 정확합니다.' : '');
      out.label = '월 순익(추정)';
      deposit = (rentIn || Math.round(area * 28000)) * 6; /* 상가 보증금 대략 6개월치 */
    } else if (useDef.id === 'studio') {
      var units = Math.max(1, Math.round(area / 30));
      var mr = Number((o.rents || {}).monthly && o.rents.monthly.medianRent) || 0;
      var md = Number((o.rents || {}).monthly && o.rents.monthly.medianDeposit) || 0;
      var avgA = Number((o.rents || {}).avgArea) || 0;
      if (!mr) { mr = Math.round(area * 12000); }
      else if (avgA) { mr = Math.round(mr / Math.max(8, avgA) * Math.max(10, area / units)); }
      var totalRent = mr * units;
      var mcost = Math.round(totalRent * 0.12);
      out.monthly = totalRent; out.mcost = mcost; out.profit = totalRent - mcost;
      out.items = [
        ['월 임대수익', '세대 ' + units + '개 × ' + won(mr) + '원' + (avgA ? ' (동네 전월세 실거래 중위값 기준)' : ' (면적 기준 추정)'), totalRent],
        ['보증금 회수(참고)', '세대당 ' + eok(md || 5000000) + '원', 0],
        ['유지·관리비(12%)', '수선·공실·세금', -mcost]
      ];
      out.note = (o.rents && o.rents.monthly && o.rents.monthly.count)
        ? '국토부 전월세 실거래(최근 8개월, ' + o.rents.monthly.count + '건) 중위값을 이 건물 면적에 맞춰 환산했습니다. 실제 임대료는 층·채광·주차에 따라 다릅니다.'
        : '이 동네 전월세 실거래가 없어 면적 기준으로 추정했습니다. 실제 임대료는 확인이 필요합니다.';
      out.label = '월 임대 순수익(추정)';
    } else if (useDef.id === 'office') {
      var rent2 = rentIn || Math.round(area * 25000);
      out.monthly = rent2; out.mcost = Math.round(rent2 * 0.1); out.profit = rent2 - out.mcost;
      out.items = [
        ['월 임대료', rentIn ? '직접 입력값' : '면적 × 2.5만원/㎡ 추정', rent2],
        ['관리·공실(10%)', '관리비·공실 리스크', -out.mcost]
      ];
      out.note = '사무실 임대료는 공개 실거래 데이터가 없어 면적 기준 추정입니다. 실제 계약을 확인해 직접 입력해 주세요.';
      out.label = '월 순수익(추정)';
    } else if (useDef.id === 'shop') {
      var rent3 = rentIn || Math.round(area * 40000);
      out.monthly = rent3; out.mcost = Math.round(rent3 * 0.1); out.profit = rent3 - out.mcost;
      out.items = [
        ['월 임대료', rentIn ? '직접 입력값' : '면적 × 4만원/㎡ 추정', rent3],
        ['관리·공실(10%)', '관리비·공실 리스크', -out.mcost]
      ];
      out.note = '상가 임대료는 층·전면·유동인구에 따라 같은 면적도 몇 배 차이가 납니다. 계약서 기준으로 직접 입력하는 것이 정확합니다.';
      out.label = '월 순수익(추정)';
    } else if (useDef.id === 'mix') {
      var a1 = area * 0.5, a2 = area * 0.5;
      var r1 = Math.round(a1 * 40000);
      var mr2 = Number((o.rents || {}).monthly && o.rents.monthly.medianRent) || Math.round(a2 * 12000);
      var total = r1 + mr2;
      out.monthly = total; out.mcost = Math.round(total * 0.1); out.profit = total - out.mcost;
      out.items = [
        ['1층 상가 임대(50%)', '면적 ' + a1.toFixed(1) + '㎡ × 4만원/㎡ 추정', r1],
        ['2층 주거 임대(50%)', (Number((o.rents || {}).monthly && o.rents.monthly.medianRent) ? '동네 전월세 실거래 중위값 기준' : '면적 기준 추정'), mr2],
        ['관리·공실(10%)', '관리비·공실 리스크', -out.mcost]
      ];
      out.note = '상가주택은 1층 상가 임대료가 수익의 대부분을 좌우합니다. 상가 임대료는 직접 확인해 입력하세요.';
      out.label = '월 합산 순수익(추정)';
    } else {
      var mr3 = Number((o.rents || {}).monthly && o.rents.monthly.medianRent) || 0;
      var after = mr3 ? Math.round(mr3 * 1.12) : 0;
      out.monthly = after; out.mcost = 0; out.profit = after - mr3;
      out.items = [
        ['리모델링 후 전월세(추정)', mr3 ? '이 동네 중위 월세 ' + won(mr3) + '원 × 1.12' : '전월세 실거래가 없어 계산하지 않았습니다', after],
        ['현재 전월세', '동네 중위값', mr3],
        ['월 상승분', '리모델링 프리미엄 가정(12%)', after - mr3]
      ];
      out.note = '거주용 리모델링은 월세를 받지 않는 경우가 많습니다. 여기서는 "같은 조건으로 세놓았을 때의 차이"만 참고로 계산했습니다.';
      out.label = '월 임대가치 상승(추정)';
      return out;
    }

    out.invest = mid + (priceIn || 0) + (deposit || 0);
    out.roi = out.invest > 0 ? (out.profit * 12 / out.invest) * 100 : 0;
    out.payback = out.profit > 0 ? Math.ceil((mid + (deposit || 0)) / out.profit) : 0;
    out.deposit = deposit;
    out.price = priceIn;
    return out;
  }

  function renderPlan(p) {
    var b = p.bldg || {};
    var facts = [];
    if (b.ok) {
      if (b.name) facts.push(['건물', b.name]);
      if (b.mainPurps) facts.push(['주용도', b.mainPurps + (b.etcPurps ? ' · ' + b.etcPurps : '')]);
      if (b.totArea) facts.push(['연면적', won(b.totArea) + '㎡ (' + pyeong(b.totArea).toFixed(1) + '평)']);
      if (b.platArea) facts.push(['대지면적', won(b.platArea) + '㎡']);
      if (b.grndFlrCnt) facts.push(['층수', '지상 ' + b.grndFlrCnt + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : '')]);
      if (b.useAprDay) facts.push(['사용승인', String(b.useAprDay).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')]);
      if (b.strct) facts.push(['구조', b.strct]);
      if (b.hhldCnt) facts.push(['세대수', won(b.hhldCnt) + '세대']);
      if (b.hoCnt) facts.push(['호수', won(b.hoCnt) + '호']);
      if (b.platPlc) facts.push(['지번', b.platPlc]);
      if (b.zones && b.zones.length) facts.push(['용도지역', b.zones.join(', ')]);
      if (b.ambiguous) facts.push(['주의', '한 지번에 건물이 ' + (b.buildingCount || '여러') + '동 — 면적을 직접 넣으면 더 정확합니다']);
    } else {
      facts.push(['건축물대장', S.bldgNote || '읽지 못했습니다 (면적을 직접 넣어 주세요)']);
    }

    var h = '';
    h += '<div class="bs-card2">'
      + '<div class="bs-card-h"><b>📍 ' + esc(p.addr) + '</b><span>' + p.use.icon + ' ' + esc(p.use.name) + ' · ' + esc(p.scope.name) + '</span></div>'
      + '<div class="bs-facts">' + facts.map(function (f) {
        return '<div><i>' + esc(f[0]) + '</i><b>' + esc(f[1]) + '</b></div>';
      }).join('') + '</div></div>';

    if (!p.area) {
      h += '<div class="bs-warn">연면적을 알 수 없습니다. 위 <b>연면적 ㎡</b> 칸에 <b>실제로 공사할 층·호수의 면적</b>을 넣고 다시 계산해 주세요. '
        + '(건축물대장이 없는 지번이거나, 한 지번에 건물이 여러 동이라 자동으로 넣지 않았습니다 — 동 하나의 면적을 전체로 쓰면 금액이 크게 틀립니다)</div>';
      $('#bsRes').innerHTML = h;
      return;
    }

    h += '<div class="bs-cost">'
      + '<div class="bs-cost-main">'
      + '  <i>예상 공사비 범위</i>'
      + '  <b>' + eok(p.lo) + ' ~ ' + eok(p.hi) + '원</b>'
      + '  <span>' + esc(p.unit.label) + ' · ㎡당 ' + won(p.unit.lo * (p.scope.id === 'part' ? 0.55 : 1)) + '~' + won(p.unit.hi * (p.scope.id === 'part' ? 0.55 : 1)) + '원'
      + '   (평당 ' + won(p.unit.lo * 3.3058 * (p.scope.id === 'part' ? 0.55 : 1) / 10000) + '만~' + won(p.unit.hi * 3.3058 * (p.scope.id === 'part' ? 0.55 : 1) / 10000) + '만원)</span>'
      + '  <em>' + p.area.toFixed(1) + '㎡ · ' + p.py.toFixed(1) + '평 기준</em>'
      + '</div>'
      + '<div class="bs-bars">' + p.rows.map(function (r) {
        return '<div class="bs-bar"><span>' + esc(r.name) + '</span><div><i style="width:' + Math.round(r.pct * 2.1) + '%"></i></div><b>' + eok(r.lo) + '~' + eok(r.hi) + '</b></div>';
      }).join('') + '</div>'
      + (p.budget && p.hi > p.budget ? '<div class="bs-warn">예산 상한(' + eok(p.budget) + '원)보다 최대 ' + eok(p.hi - p.budget) + '원 많습니다. 범위를 [부분 시공]으로 줄이거나 면적·자재등급을 낮추는 조건을 기획서에 넣었습니다.</div>' : '')
      + '</div>';

    /* 수익성 */
    var r = p.rev;
    h += '<div class="bs-rev">'
      + '<div class="bs-card-h"><b>💰 수익성 시뮬레이션</b><span>' + esc(p.use.name) + '</span></div>'
      + '<table class="bs-table"><tbody>'
      + r.items.map(function (it) {
        return '<tr><th>' + esc(it[0]) + '</th><td class="d">' + esc(it[1]) + '</td><td class="n' + (it[2] < 0 ? ' minus' : '') + '">' + (it[2] < 0 ? '-' : '') + eok(Math.abs(it[2])) + '</td></tr>';
      }).join('')
      + '</tbody></table>'
      + '<div class="bs-kpi">'
      + '<div><i>' + esc(r.label) + '</i><b class="' + (r.profit > 0 ? 'up' : 'down') + '">' + eok(r.profit) + '원</b></div>'
      + '<div><i>연 수익률(투자 대비)</i><b>' + (r.roi ? r.roi.toFixed(1) + '%' : '—') + '</b></div>'
      + '<div><i>투자 회수(공사비+보증금)</i><b>' + (r.payback ? r.payback + '개월' : '—') + '</b></div>'
      + '</div>'
      + '<p class="bs-note">' + esc(r.note) + '</p>'
      + '</div>';

    /* 인허가 체크 */
    h += '<div class="bs-check">'
      + '<b>✅ 계약·착공 전 확인 (이 순서대로)</b><ul>'
      + '<li><b>용도변경</b> — 건축물대장 주용도와 실제 용도가 다르면 구청 건축과에 용도변경 신고(위반건축물 이력 확인).</li>'
      + '<li><b>소방</b> — 상가·카페는 소방시설 완비증명 또는 소방검사 대상 여부 확인.</li>'
      + '<li><b>간판</b> — 옥외광고물 신고 대상(구청 도시디자인과). 무허가 간판은 과태료.</li>'
      + '<li><b>전기 증설</b> — 카페·사무실은 용량 부족이 잦습니다. 한전 증설 비용을 견적에 포함.</li>'
      + '<li><b>구조</b> — 벽체 철거 전 구조도면 확인. 내력벽 여부는 반드시 건축사 판단.</li>'
      + '<li><b>임대차</b> — 상가 임대는 권리금·원상복구 조항·층간 누수 책임을 계약서에 명시.</li>'
      + '</ul></div>';

    if (r.profit < 0) {
      h += '<div class="bs-warn">이 조건에서는 <b>월 순익이 적자</b>입니다 (' + eok(r.profit) + '원). '
        + '면적을 임차할 층·호수로 줄이거나, 임차료·객단가·영업일을 실제 조건으로 바꿔 다시 계산해 보세요.</div>';
    }
    if (p.area > 500) {
      h += '<div class="bs-warn">면적이 ' + p.area.toFixed(0) + '㎡(' + p.py.toFixed(0) + '평)로 큽니다. '
        + '건물 전체가 아니라 <b>실제로 공사할 층·호수의 면적</b>을 넣어야 견적과 맞습니다.</div>';
    }
    h += '<div class="bs-warn small">이 범위·수익은 <b>공개데이터와 업계 평균 단가</b>로 계산한 사전 기획 참고값입니다. 정밀 CAD 도면·mm 실측이 아니며, 실제 금액은 현장 실측과 2~3개 업체 견적으로 확정됩니다.</div>';
    $('#bsRes').innerHTML = h;
    S.lastRendered = h;
  }

  /* ── ② 사진 인테리어 ──────────────────────────────────────── */
  function onFile(e) {
    var f = (e.target.files || [])[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('사진 파일만 올릴 수 있어요'); return; }
    S.photoName = f.name || '사진';
    var rd = new FileReader();
    rd.onload = function () {
      S.photo = String(rd.result || '');
      var drop = $('#bsDrop');
      drop.classList.add('has');
      drop.innerHTML = '<input type="file" id="bsFile" accept="image/*" hidden>'
        + '<img src="' + S.photo + '" alt="올린 사진"><div class="bs-up-tx"><b>' + esc(S.photoName) + '</b><span>사진을 바꾸려면 다시 누르세요</span></div>'
        + '<button type="button" class="bs-upload-btn" id="bsPick">🔄 사진 바꾸기</button>';
      $('#bsFile').addEventListener('change', onFile);
      $('#bsPick').addEventListener('click', function () { $('#bsFile').click(); });
    };
    rd.readAsDataURL(f);
  }

  function runPhoto() {
    if (!S.photo) { toast('먼저 방·현장 사진을 올려 주세요'); return; }
    var st = $('#bsStyle').value, rm = $('#bsRoom').value, money = $('#bsMoney').value;
    var style = STYLES[st] || STYLES.modern;
    var room = (ROOMS.filter(function (x) { return x.id === rm; })[0] || ROOMS[1]).name;
    var scale = money === 'low' ? 0.45 : (money === 'high' ? 1.6 : 1);
    var mats = (MATERIALS[st] || MATERIALS.modern);
    var areaGuess = money === 'low' ? 6 : (money === 'high' ? 28 : 14);
    var rateSqm = st === 'luxury' ? 450000 : (st === 'cafe' ? 350000 : (st === 'minimal' ? 220000 : 180000));
    var matCost = Math.round(rateSqm * areaGuess);

    var h = '';
    h += '<div class="bs-before">'
      + '<div class="bs-ba"><i>BEFORE · 올린 사진</i><img src="' + S.photo + '" alt="전 사진"></div>'
      + '<div class="bs-ba"><i>AFTER 방향 · ' + esc(style.name) + '</i>'
      + '<div class="bs-swatch">' + style.swatch.map(function (c) { return '<span style="background:' + c + '"></span>'; }).join('') + '</div>'
      + '<p class="bs-after-tx">' + esc(style.desc) + '</p>'
      + '<button type="button" class="primary sm" id="bsAiImg">🖼️ 이 스타일 AI 참고 이미지 만들기</button>'
      + '<span class="bs-state" id="bsAiState"></span>'
      + '</div></div>';

    h += '<div class="bs-check"><b>🧰 셀프 인테리어 순서 (' + esc(room) + ')</b><ul>'
      + GUIDE.map(function (g) { return '<li><b>' + esc(g[0]) + '</b> — ' + esc(g[1]) + '</li>'; }).join('')
      + '</ul></div>';

    h += '<div class="bs-mats"><b>🧱 자재·시공 가이드 (약 ' + eok(matCost) + '원 규모 · ' + esc(areaGuess) + '㎡ 기준 · ' + esc(style.name) + ')</b>'
      + '<table class="bs-table"><tbody>'
      + mats.map(function (m) {
        return '<tr><th>' + esc(m[0]) + '</th><td class="d">' + esc(m[1]) + '</td><td class="n">' + esc(m[2]) + '</td></tr>';
      }).join('')
      + '</tbody></table>'
      + '<a class="bs-market" href="' + MARKET + '" target="_blank" rel="noopener">🛒 라노마켓에서 연관 자재·소품 보기 →</a>'
      + '<p class="bs-note">라노마켓 검색어: ' + mats.map(function (m) { return '[' + esc(m[3]) + ']'; }).join(' ') + '</p>'
      + '</div>';

    h += '<div class="bs-warn small">AI 참고 이미지는 <b>같은 스타일의 예시 그림</b>입니다. 올린 사진을 그대로 편집한 결과가 아니며, 실제 시공 결과와 다릅니다. 설계·시공은 실측 후 결정하세요.</div>';
    $('#bsPres').innerHTML = h;
    S.style = st;

    $('#bsAiImg').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      $('#bsAiState').textContent = 'AI가 그림을 그리는 중… (최대 2분)';
      var prompt = style.name + ' 스타일 ' + room + ' 인테리어, ' + style.desc
        + ' 한국 아파트 실내, 자연광, 실제 사진 같은 질감, 가구 배치 포함, 화려한 장식 없이 정돈된 구도';
      jpost('/ai/gen-image', { uid: window.LLANO_CREDIT ? window.LLANO_CREDIT.uid() : '', prompt: prompt, size: '1024x1024' }).then(function (r) {
        if (r && r.ok && (r.dataUrl || r.url || r.image || r.b64 || r.data)) {
          var src = r.dataUrl || r.url || r.image || r.b64 || r.data;
          if (typeof src !== 'string') throw new Error('image');
          if (!/^https:\/\//i.test(src) && !/^data:image\/(png|jpeg|webp);base64,/i.test(src)) src = 'data:image/png;base64,' + src;
          S.after = src;
          $('#bsAiState').textContent = '';
          var box = document.createElement('div');
          box.className = 'bs-ba after';
          box.innerHTML = '<i>AI 참고 이미지 · ' + esc(style.name) + '</i><img src="' + esc(src) + '" alt="AI 참고 이미지">';
          var host = $('#bsPres .bs-before');
          if (host) host.appendChild(box);
          toast('AI 참고 이미지를 만들었습니다');
        } else {
          $('#bsAiState').textContent = (r && (r.message || r.error)) ? (r.message || ('그림 엔진 응답: ' + r.error)) : '지금은 그림을 만들 수 없습니다. (스타일 팔레트와 자재 가이드를 쓰세요)';
        }
      }).catch(function () {
        $('#bsAiState').textContent = '그림 생성 실패 — 스타일 팔레트·자재 가이드는 그대로 쓰실 수 있습니다.';
      }).then(function () { btn.disabled = false; });
    });
  }

  /* ── 공유 · 기획서 ────────────────────────────────────────── */
  function share() {
    var u;
    if (S.tab === 'plan' && S.plan) {
      u = location.origin + '/ai/?tool=build&addr=' + encodeURIComponent(S.plan.addr)
        + '&use=' + encodeURIComponent(S.plan.use.id) + '&area=' + encodeURIComponent(String(Math.round(S.plan.area)));
    } else {
      u = location.origin + '/ai/?tool=build';
    }
    var title = '🏗️ AI 건축·인테리어 시뮬레이션';
    var text = S.plan
      ? ('[' + S.plan.addr + ' · ' + S.plan.use.name + '] 예상 공사비 ' + eok(S.plan.lo) + '~' + eok(S.plan.hi) + '원 — 라노 기획안')
      : '주소·사진만 넣으면 공사비·수익까지 — 라노 AI 시뮬레이션';
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: u }).catch(function () { });
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text + '\n' + u).then(function () { toast('공유 링크를 복사했어요 — 카톡·SNS에 붙여 넣으세요'); })
        .catch(function () { toast(u); });
    } else toast(u);

  }

  function planDoc() {
    var p = S.plan;
    if (!p) return '';
    var b = p.bldg || {};
    var L = [];
    L.push('AI 건축·인테리어 사전 기획서 (라노 LLANO)');
    L.push('작성 ' + new Date().toLocaleString('ko-KR'));
    L.push('');
    L.push('■ 대상');
    L.push('· 주소: ' + p.addr);
    if (b.roadAddr) L.push('· 도로명: ' + b.roadAddr);
    if (b.platPlc) L.push('· 지번: ' + b.platPlc);
    if (b.name) L.push('· 건물: ' + b.name);
    if (b.mainPurps) L.push('· 주용도: ' + b.mainPurps + (b.etcPurps ? ' / ' + b.etcPurps : ''));
    L.push('· 연면적: ' + p.area.toFixed(1) + '㎡ (' + p.py.toFixed(1) + '평)');
    if (b.grndFlrCnt) L.push('· 층수: 지상 ' + b.grndFlrCnt + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : ''));
    if (b.useAprDay) L.push('· 사용승인일: ' + b.useAprDay);
    if (b.strct) L.push('· 구조: ' + b.strct);
    L.push('');
    L.push('■ 계획');
    L.push('· 희망 용도: ' + p.use.name);
    L.push('· 공사 범위: ' + p.scope.name);
    L.push('· 예상 공사비: ' + won(p.lo) + '원 ~ ' + won(p.hi) + '원 (㎡당 ' + won(p.unit.lo) + '~' + won(p.unit.hi) + '원 기준)');
    L.push('· 항목 배분:');
    p.rows.forEach(function (r) { L.push('    - ' + r.name + ' (' + r.pct + '%): ' + won(r.lo) + '~' + won(r.hi) + '원'); });
    L.push('');
    L.push('■ 수익성(추정)');
    p.rev.items.forEach(function (it) { L.push('· ' + it[0] + ': ' + won(it[2]) + '원' + (it[1] ? ' (' + it[1] + ')' : '')); });
    L.push('· ' + p.rev.label + ': ' + won(p.rev.profit) + '원');
    if (p.rev.roi) L.push('· 연 수익률: ' + p.rev.roi.toFixed(1) + '%');
    if (p.rev.payback) L.push('· 투자 회수: ' + p.rev.payback + '개월');
    L.push('· 근거: ' + p.rev.note);
    L.push('');
    L.push('■ 설계·시공사에 확인할 것');
    ['용도변경 필요 여부(건축물대장 주용도 vs 실제 사용)',
      '내력벽·구조 변경 가능 범위',
      '전기 용량 증설 필요 여부와 비용',
      '급배수·환기·소방 설비 조건',
      '간판·옥외광고물 신고 대상 여부',
      '공정표와 착공·준공 예정일',
      '자재 등급(브랜드·모델)과 하자보수 기간'].forEach(function (x) { L.push('· ' + x); });
    L.push('');
    L.push('※ 이 문서는 공개데이터(건축물대장·국토부 실거래)와 업계 평균 단가로 만든 사전 기획 참고자료입니다.');
    L.push('   정밀 CAD 도면·mm 단위 실측이 아니며, 실제 공사비는 현장 실측과 2~3개 업체 견적으로 확정됩니다.');
    L.push('   라노 (LLANO) · llano.co.kr/ai/');
    return L.join('\n');
  }

  function saveDoc() {
    if (!S.plan) { toast('먼저 주소로 기획안을 계산해 주세요'); return; }
    var txt = planDoc();
    var blob = new Blob(['\ufeff' + txt], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '라노_건축기획서_' + S.plan.addr.replace(/[\\/:*?"<>|\s]/g, '_').slice(0, 30) + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('기획서를 파일로 저장했습니다 — 설계사·시공사에 그대로 보내세요');
  }

  /* ── CTA (초저가 월정액 · 1인 사업자 분양) ────────────────── */
  function openCta() {
    if ($('#bsCtaBox')) { $('#bsCtaBox').remove(); }
    var d = document.createElement('div');
    d.className = 'bs-ctabox';
    d.id = 'bsCtaBox';
    d.innerHTML = ''
      + '<div class="bs-cta-in">'
      + '<b>👑 라노 토탈 패스 · 월 9,900원</b>'
      + '<p>건축·인테리어 시뮬레이션 + 사주·부동산·경매 리포트 + SNS·화상회의까지 <b>한 번에</b>. 1인 사업자·중개사는 분양으로 내 상호 앱까지 받습니다.</p>'
      + '<div class="bs-plan-row">'
      + '  <button type="button" class="bs-plan on" data-plan="pass9900"><i>토탈 패스</i><b>월 9,900원</b><span>모든 AI 기능 무제한</span></button>'
      + '  <button type="button" class="bs-plan" data-plan="solo"><i>1인 사업자 분양</i><b>문의</b><span>내 상호·내 도메인 앱</span></button>'
      + '</div>'
      + '<label class="fld"><span>이름 / 상호</span><input id="bsCtaName" placeholder=""></label>'
      + '<label class="fld"><span>연락처 (전화 또는 이메일)</span><input id="bsCtaContact" placeholder=""></label>'
      + '<div class="sheet-btns"><button type="button" class="ghost" id="bsCtaCancel">닫기</button>'
      + '<button type="button" class="primary" id="bsCtaSend">신청 접수</button></div>'
      + '<p class="bs-note">접수는 서버에 저장되어 담당자가 확인합니다. 결제는 상담 후 진행되며, 지금 결제되지 않습니다.</p>'
      + '</div>';
    $('#sheetBuild .sheet-card').appendChild(d);
    var plan = 'pass9900';
    $$('#bsCtaBox .bs-plan').forEach(function (b) {
      b.addEventListener('click', function () {
        plan = b.getAttribute('data-plan');
        $$('#bsCtaBox .bs-plan').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    $('#bsCtaCancel').addEventListener('click', function () { d.remove(); });
    $('#bsCtaSend').addEventListener('click', function () {
      var nm = ($('#bsCtaName').value || '').trim();
      var ct = ($('#bsCtaContact').value || '').trim();
      if (!nm || !ct) { toast('이름과 연락처를 넣어 주세요'); return; }
      var btn = this; btn.disabled = true;
      jpost('/ai/b2b', {
        name: nm, contact: ct,
        type: plan === 'solo' ? '1인 사업자 분양' : '토탈 패스 9,900원',
        plan: plan, price: plan === 'solo' ? 0 : 9900,
        note: S.plan ? ('건축 시뮬레이션 기획안: ' + S.plan.addr + ' / ' + S.plan.use.name) : ''
      }).then(function (r) {
        if (r && r.ok) {
          d.remove();
          toast('🚀 신청이 접수되었습니다. 담당자가 곧 연락드립니다.');
        } else {
          toast((r && r.message) || '접수하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
          btn.disabled = false;
        }
      }).catch(function () { toast('접수 실패 — 네트워크를 확인해 주세요'); btn.disabled = false; });
    });
  }

  window.LLANO_BUILD = { open: open, close: close, _state: S };
})();
