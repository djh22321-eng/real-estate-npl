/* ============================================================================
   LLANO — 📋 계약서 · 건축물대장 자동 체크  (섹터 s11 · #board-s11)
   ---------------------------------------------------------------------------
   중개사가 계약서를 쓸 때 한 화면에서 끝내도록 만들었습니다.
     ① 주소 → 건축물대장 · 토지대장(브이월드 토지특성) · 개별공시지가 자동 채움
     ② 매매 / 전세 / 월세 거래 유형
     ③ 중개대상물 확인·설명 필수 체크리스트 (대장 값은 자동 확인 배지)
     ④ 상황별 표준 특약 선택 → 계약서에 붙일 문안 자동 정리
     ⑤ 특약 전체 복사 · A4 인쇄 / PDF 저장
   ---------------------------------------------------------------------------
   데이터: llano-api(중계 서버) /geo · /bldg · /unit + 브이월드 NED(JSONP)
   이 파일은 화면만 담당합니다. 키·개인정보를 저장하지 않습니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;
  var API = (function () {
    var v = '';
    try {
      v = (global.LLANO_API_BASE || (global.localStorage && global.localStorage.getItem('llanoApiBase')) || '').toString().trim();
    } catch (e) { v = ''; }
    if (!v) v = 'https://llano-api.djh22321.workers.dev';
    return v.replace(/\/+$/, '');
  })();

  var PRINT_ID = 'ccPrint';
  var V = '20261210a';

  /* ───────────────────────── 공통 도우미 ───────────────────────── */
  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function trim(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function num(v) { var x = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, '')); return isNaN(x) ? 0 : x; }
  function fmt(n) { return num(n) ? num(n).toLocaleString('ko-KR') : ''; }
  function m2(v) { return num(v) ? fmt(Math.round(num(v) * 100) / 100) + '㎡' : ''; }
  function pyeong(v) { return num(v) ? ((Math.round(num(v) / 3.305785 * 10) / 10).toLocaleString('ko-KR')) + '평' : ''; }
  function won(v, unit) {
    var n = num(v);
    if (!n) return '';
    if (unit === 'eok') {
      var eok = Math.floor(n / 100000000);
      var man = Math.round((n - eok * 100000000) / 10000);
      return (eok ? eok + '억 ' : '') + (man ? man.toLocaleString('ko-KR') + '만' : (eok ? '' : '0')) + '원';
    }
    return n.toLocaleString('ko-KR') + '원';
  }
  function ymd8(v) {
    var s = String(v || '').replace(/[^0-9]/g, '');
    if (s.length !== 8) return '';
    return s.slice(0, 4) + '. ' + s.slice(4, 6) + '. ' + s.slice(6, 8) + '.';
  }
  function today() {
    var d = new Date();
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '. ' + p(d.getMonth() + 1) + '. ' + p(d.getDate()) + '.';
  }
  function toast(msg) {
    var el = $('#ccToast');
    if (!el) {
      el = doc.createElement('div');
      el.id = 'ccToast';
      el.className = 'cc-toast';
      doc.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    global.setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  /* ───────────────────────── 상태 ───────────────────────── */
  var st = {
    addr: '', geo: null, bldg: null, unit: null, parcel: null,
    bldgPick: '', type: 'sale',
    facts: {},          // key → 문자열(사용자가 고친 값)
    factAuto: {},       // key → true(대장에서 채운 값)
    factSrc: {},        // key → 출처 배지 문구
    checks: {},         // id → true
    memos: {},          // id → 글
    memoOpen: {},
    clauses: {},        // id → true
    allClauses: false,
    picked: {},         // 자동 선택한 특약 id
    outText: ''
  };

  /* ───────────────────────── ① 대장 자동 채움 항목 ───────────────────────── */
  var FACT_DEFS = [
    { k: 'jibun', n: '소재지(지번)', wide: true },
    { k: 'road', n: '도로명 주소', wide: true },
    { k: 'bname', n: '건물명' },
    { k: 'purps', n: '주용도' },
    { k: 'strct', n: '주구조' },
    { k: 'useApr', n: '사용승인일' },
    { k: 'plat', n: '대지면적' },
    { k: 'tot', n: '연면적' },
    { k: 'unitA', n: '전유면적(해당 호)' },
    { k: 'floors', n: '층수' },
    { k: 'hh', n: '세대 · 호수' },
    { k: 'bcvl', n: '건폐율 · 용적률' },
    { k: 'zone', n: '용도지역' },
    { k: 'jibuk', n: '지목' },
    { k: 'gongsi', n: '개별공시지가' },
    { k: 'park', n: '주차대수', manual: '대장 원본·현장에서 확인해 적어 주세요. 예) 옥내 2대 · 옥외 2대' },
    { k: 'viol', n: '위반건축물', viol: true },
    { k: 'memo', n: '기타 특이사항', wide: true, manual: '무허가·미등기·도로 미접면 등 눈에 띈 점을 적어 두면 인쇄물에 함께 들어갑니다' }
  ];

  /* ───────────────────────── ③ 확인·설명 체크리스트 ───────────────────────── */
  var CHECK_GROUPS = [
    { id: 'A', t: '권리관계', items: [
      { id: 'a1', t: '등기부상 소유자가 매도인(임대인)과 일치' },
      { id: 'a2', t: '근저당·가압류·압류·경매개시 없음 (있으면 잔금 전 말소 확인)' },
      { id: 'a3', t: '가등기·신탁등기·전세권 등 제한물권 확인' },
      { id: 'a4', t: '임차인 전입·확정일자 확인 (보증금 승계 여부)' },
      { id: 'a5', t: '토지·건물 소유자 동일 여부 확인 (건물만 거래 시)' },
      { id: 'a6', t: '국세·지방세 체납 없음 (납세증명서 확인)' }
    ] },
    { id: 'B', t: '대장 · 건축', items: [
      { id: 'b1', t: '건축물대장 주용도·면적이 실제와 일치' },
      { id: 'b2', t: '사용승인(준공) 완료 · 미등기 건물 아님' },
      { id: 'b3', t: '위반건축물 · 불법증축 표기 없음' },
      { id: 'b4', t: '용도지역·규제(개발제한·그린벨트·지구단위) 확인' },
      { id: 'b5', t: '토지 경계·도로 접면(맹지 여부) 확인' },
      { id: 'b6', t: '주차대수 대장·현장 일치' },
      { id: 'b7', t: '지목·개별공시지가 확인 (토지분)' }
    ] },
    { id: 'C', t: '거래 · 금전', items: [
      { id: 'c1', t: '계약금·중도금·잔금 지급일과 조건 명시' },
      { id: 'c2', t: '관리비·장기수선충당금 정산 기준일 명시' },
      { id: 'c3', t: '대출 승계·근저당 말소 시점 확인' },
      { id: 'c4', t: '권리금·시설비·부속물 범위 확인' },
      { id: 'c5', t: '중개보수 요율·부가세 고지' },
      { id: 'c6', t: '계약금 반환·해제 조건(가계약금 포함) 확인' },
      { id: 'c7', t: '취득세·법무 비용 부담 주체 확인', type: 'sale' },
      { id: 'c8', t: '보증금 반환보증 가입 가능 여부 확인', type: 'jeonse' },
      { id: 'c9', t: '전입신고·확정일자 즉시 이행 안내', type: 'jeonse' },
      { id: 'c10', t: '차임·관리비 인상 조건과 인상 시기 확인', type: 'wolse' },
      { id: 'c11', t: '원상복구 범위와 퇴거 정산 방식 확인', type: 'wolse' }
    ] },
    { id: 'D', t: '하자 · 시설', items: [
      { id: 'd1', t: '누수·결로·곰팡이 이력 확인 후 특약에 반영' },
      { id: 'd2', t: '수선 필요 항목(보일러·배관·창호) 확인' },
      { id: 'd3', t: '가스·전기·수도·소방 시설 점검 확인' },
      { id: 'd4', t: '승강기 검사 유효기간 확인 (해당 시)' }
    ] },
    { id: 'E', t: '설명 · 교부', items: [
      { id: 'e1', t: '중개대상물 확인·설명서 작성·교부 (매수인·임차인 서명)' },
      { id: 'e2', t: '개인정보 수집·이용 동의서 징구' },
      { id: 'e3', t: '특약사항 최종 확인 후 쌍방 서명' }
    ] }
  ];

  function allItems() {
    var out = [];
    for (var i = 0; i < CHECK_GROUPS.length; i++) {
      var g = CHECK_GROUPS[i];
      for (var j = 0; j < g.items.length; j++) out.push(g.items[j]);
    }
    return out;
  }
  function visibleItems() {
    return allItems().filter(function (it) { return !it.type || it.type === st.type; });
  }
  function groupOf(id) {
    for (var i = 0; i < CHECK_GROUPS.length; i++) {
      for (var j = 0; j < CHECK_GROUPS[i].items.length; j++) {
        if (CHECK_GROUPS[i].items[j].id === id) return CHECK_GROUPS[i];
      }
    }
    return null;
  }
  function itemText(id) {
    var all = allItems();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i].t;
    return '';
  }

  /* ───────────────────────── ④ 표준 특약 ───────────────────────── */
  var CLAUSES = [
    /* 공통 */
    { id: 'x1', g: 'common', t: '민법·관련 법령 적용', body: '이 계약에 정하지 않은 사항은 「민법」, 「공인중개사법」 및 관련 법령과 상관례에 따른다.' },
    { id: 'x2', g: 'common', t: '확인·설명서 교부 완료', body: '매도인(임대인)과 매수인(임차인)은 계약 체결 전에 중개대상물 확인·설명서를 교부받고 그 내용을 확인하였음을 확인한다.' },
    { id: 'x3', g: 'common', t: '구두 약정 배제', body: '이 계약서에 기재되지 않은 구두 약정이나 별도 합의는 효력이 없다.' },
    { id: 'x4', g: 'common', t: '계약서 2부 작성·각 1부 보관', body: '이 계약서는 2부를 작성하여 매도인(임대인)과 매수인(임차인)이 각 1부씩 보관한다.' },
    /* 매매 */
    { id: 's1', g: 'sale', t: '잔금 전 근저당 말소', body: '매도인은 잔금일까지 이 물건에 설정된 근저당권·가압류·압류 등 제한물권을 모두 말소하고, 말소하지 못한 경우 매수인은 이 계약을 해제할 수 있으며 매도인은 계약금을 배액 배상한다.' },
    { id: 's2', g: 'sale', t: '위반건축물·불법증축 책임', body: '매도인은 이 물건에 건축물대장상 위반건축물 표기나 불법 증축·무단 용도변경이 없음을 확인하며, 계약 후 발견된 경우 양성화 비용과 이행강제금 등 공법상 책임은 매도인이 부담한다.' },
    { id: 's3', g: 'sale', t: '면적 상이 시 정산', body: '건축물대장·등기부상 면적과 실제 면적이 다른 경우 매매대금은 그 차이 비율에 따라 정산한다.' },
    { id: 's4', g: 'sale', t: '관리비·공과금 일할 정산', body: '관리비·장기수선충당금·수도·가스·전기요금 등 공과금은 잔금일을 기준으로 일할 정산하며, 잔금일 이후 발생분은 매수인이 부담한다.' },
    { id: 's5', g: 'sale', t: '세금 체납 정리', body: '매도인은 잔금일 현재 국세·지방세 체납이 없음을 확인하고, 체납이 발견되면 매도인이 직접 정리하며 그로 인해 매수인에게 발생한 손해를 배상한다.' },
    { id: 's6', g: 'sale', t: '하자 담보 3개월', body: '누수·결로 등 은폐된 하자는 잔금일로부터 3개월 안에 매수인이 통지하면 매도인이 보수하며, 매도인이 통지 후 2주 안에 이행하지 않으면 매수인이 보수한 뒤 그 비용을 매도인에게 청구할 수 있다.' },
    { id: 's7', g: 'sale', t: '임차인 명도·보증금', body: '이 물건에 임차인이 있는 경우 매도인은 잔금일까지 임차인의 명도와 퇴거를 완료하고 임차보증금 반환 책임을 부담한다. 명도가 완료되지 않으면 잔금일을 다시 정한다.' },
    { id: 's8', g: 'sale', t: '대출 미승인 시 해제', body: '매수인이 잔금일 전까지 주택담보대출을 승인받지 못한 경우 매수인은 이 계약을 해제할 수 있으며, 이 경우 매도인은 지급받은 금액 전액을 반환한다.' },
    { id: 's9', g: 'sale', t: '경계·도로 접면 책임', body: '토지의 경계와 도로 접면 상태는 현장 확인을 기준으로 하며, 계약 후 맹지·경계 분쟁이 확인되면 매도인이 그 책임을 진다.' },
    { id: 's10', g: 'sale', t: '잔금일 이전등기 서류 교부', body: '매도인은 잔금일에 소유권이전등기에 필요한 서류 일체(인감증명서, 등기필증, 위임장, 매도용 인감 등)를 교부하고 등기 접수에 협조한다.' },
    { id: 's11', g: 'sale', t: '상가·업무용 권리금 별도', body: '상가·업무용 건물인 경우 권리금·시설비·부속 설비는 이 계약과 별도로 합의하며, 기존 임대차의 승계 여부와 임대인의 동의 여부를 서면으로 정한다.' },
    /* 전세 */
    { id: 'j1', g: 'jeonse', t: '보증금 반환보증 협조', body: '임대인은 임차인의 전세보증금 반환보증(HUG·HF) 가입에 필요한 서류를 제공하고 이에 협조한다. 가입이 거절되면 그 사유를 임차인에게 서면으로 알린다.' },
    { id: 'j2', g: 'jeonse', t: '전입신고·확정일자', body: '임차인은 잔금일 즉시 전입신고와 확정일자를 받고, 임대인은 이에 필요한 임대차계약서 원본 등 서류를 교부한다.' },
    { id: 'j3', g: 'jeonse', t: '권리변동 금지·통지', body: '임대인은 임대차기간 중 근저당권 설정·가압류 등 보증금 반환에 영향을 주는 권리변동을 하지 않으며, 부득이한 사유로 변동이 생기면 즉시 임차인에게 알리고 보증금을 우선 변제한다.' },
    { id: 'j4', g: 'jeonse', t: '계약갱신요구·묵시적 갱신', body: '계약갱신요구권과 묵시적 갱신에 관한 사항은 「주택임대차보호법」에 따르며, 갱신 거절 통지는 기간 만료 6개월 전부터 2개월 전까지 서면으로 한다.' },
    { id: 'j5', g: 'jeonse', t: '보증금 증액 제한', body: '임대인은 임대차기간 중 임차인의 동의 없이 보증금을 증액하지 않는다. 증액이 필요한 경우 「주택임대차보호법」이 정한 범위에서 서면으로 합의한다.' },
    { id: 'j6', g: 'jeonse', t: '반전세 전환 금지', body: '임대인은 임차인의 서면 동의 없이 전세를 반전세나 월세로 전환하지 않는다.' },
    { id: 'j7', g: 'jeonse', t: '보증금 반환 기일·지연이자', body: '계약이 종료되면 임대인은 임차인의 명도와 동시에 보증금 전액을 반환하며, 반환을 지연한 기간에는 상법이 정한 이율의 지연이자를 가산한다.' },
    { id: 'j8', g: 'jeonse', t: '관리비 항목·인상 기준', body: '관리비는 별도로 부담하며 그 항목과 월액을 이 계약서에 표시한다. 관리비 인상은 3개월 전에 서면으로 통지한다.' },
    { id: 'j9', g: 'jeonse', t: '원상복구 범위', body: '임차인의 원상복구 범위는 통상의 사용에 따른 마모를 제외하며, 임차인이 설치한 시설물은 퇴거 시 철거하고 원상으로 회복한다.' },
    /* 월세 */
    { id: 'w1', g: 'wolse', t: '차임 지급·연체 해지', body: '차임은 매월 정한 날짜에 선불로 지급하며, 2기 이상 연체하면 임대인은 이 계약을 해지할 수 있다.' },
    { id: 'w2', g: 'wolse', t: '관리비 별도·인상 통지', body: '관리비는 차임과 별도로 부담하며 그 항목과 월액을 표시한다. 관리비를 인상할 때는 3개월 전에 서면으로 통지한다.' },
    { id: 'w3', g: 'wolse', t: '전대·용도변경 금지', body: '임차인은 임대인의 동의 없이 전대, 용도변경, 구조변경을 하지 않는다.' },
    { id: 'w4', g: 'wolse', t: '보증금 정산·공제', body: '보증금은 계약 종료 시 임차인의 명도와 동시에 반환하되, 미납 차임·관리비·임차인의 귀책으로 생긴 수선비는 보증금에서 공제할 수 있다.' },
    { id: 'w5', g: 'wolse', t: '수선 의무 구분', body: '시설물의 통상적인 수선은 임대인이 부담하고, 임차인의 고의·과실로 인한 파손은 임차인이 부담한다.' },
    { id: 'w6', g: 'wolse', t: '갱신·증액 서면 합의', body: '계약갱신과 차임 증액은 「주택임대차보호법」이 정한 범위에서 서면 합의로 정한다.' }
  ];
  var TYPE_LABEL = { sale: '매매', jeonse: '전세', wolse: '월세' };
  var TYPE_HINT = {
    sale: '매매 — 잔금·소유권 이전·근저당 말소 중심으로 특약을 정리합니다.',
    jeonse: '전세 — 보증금 반환·전입신고·확정일자·권리변동 금지 중심으로 정리합니다.',
    wolse: '월세 — 차임·관리비·원상복구·보증금 정산 중심으로 정리합니다.'
  };
  var RECOMMEND = {
    sale: ['s1', 's2', 's4', 's5', 's6', 'x2'],
    jeonse: ['j1', 'j2', 'j3', 'j7', 'j8', 'x2'],
    wolse: ['w1', 'w2', 'w4', 'w5', 'x2', 'x3']
  };
  function clauseById(id) {
    for (var i = 0; i < CLAUSES.length; i++) if (CLAUSES[i].id === id) return CLAUSES[i];
    return null;
  }

  /* ───────────────────────── 화면 뼈대 ───────────────────────── */
  function factsHtml() {
    var h = [];
    for (var i = 0; i < FACT_DEFS.length; i++) {
      var f = FACT_DEFS[i];
      var cls = 'cc-frow' + (f.wide ? ' wide' : '');
      if (f.viol) {
        h.push('<div class="' + cls + '" data-row="' + f.k + '">' +
          '<span class="cc-fk">' + esc(f.n) + '</span>' +
          '<select class="cc-sel" data-viol="1" aria-label="위반건축물 여부">' +
          '<option value="">확인 필요 (대장 원본에서 확인)</option>' +
          '<option value="위반 없음">위반 없음 — 대장 원본 확인함</option>' +
          '<option value="위반 있음">위반 있음 — 매도인 부담 특약 권장</option>' +
          '</select>' +
          '<span class="cc-fs" data-src="' + f.k + '">대장 원본(정부24·세움터)에서 확인</span></div>');
        continue;
      }
      h.push('<div class="' + cls + '" data-row="' + f.k + '">' +
        '<span class="cc-fk">' + esc(f.n) + '</span>' +
        '<input class="cc-fv" type="text" data-fact="' + f.k + '" aria-label="' + esc(f.n) + '" placeholder="' + (f.manual ? esc(f.manual) : '주소를 넣으면 자동으로 채워집니다') + '" autocomplete="off">' +
        '<span class="cc-fs" data-src="' + f.k + '"></span></div>');
    }
    return '<div class="cc-facts" id="ccFacts">' + h.join('') + '</div>';
  }

  function typesHtml() {
    var h = ['<div class="cc-types" role="radiogroup" aria-label="거래 유형">'];
    var keys = ['sale', 'jeonse', 'wolse'];
    var sub = { sale: '소유권 이전 · 잔금', jeonse: '보증금 · 확정일자', wolse: '차임 · 관리비' };
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      h.push('<button type="button" class="cc-type' + (st.type === k ? ' on' : '') + '" data-type="' + k + '" role="radio" aria-checked="' + (st.type === k ? 'true' : 'false') + '">' +
        '<b>' + TYPE_LABEL[k] + '</b><span>' + sub[k] + '</span></button>');
    }
    h.push('</div><p class="cc-small" id="ccTypeHint">' + esc(TYPE_HINT[st.type]) + '</p>');
    return h.join('');
  }

  function checksHtml() {
    var h = [];
    for (var gi = 0; gi < CHECK_GROUPS.length; gi++) {
      var g = CHECK_GROUPS[gi];
      var items = g.items.filter(function (it) { return !it.type || it.type === st.type; });
      if (!items.length) continue;
      h.push('<div class="cc-group" data-group="' + g.id + '"><div class="cc-group-h"><i>' + g.id + '</i>' + esc(g.t) + '</div>');
      for (var ii = 0; ii < items.length; ii++) {
        var it = items[ii];
        h.push('<div class="cc-item" data-id="' + it.id + '">' +
          '<label class="cc-lbl"><input type="checkbox" data-check="' + it.id + '"' + (st.checks[it.id] ? ' checked' : '') + '>' +
          '<span class="cc-t">' + esc(it.t) + '</span></label>' +
          '<span class="cc-badge" data-badge="' + it.id + '" hidden></span>' +
          '<button type="button" class="cc-memo-btn' + (st.memoOpen[it.id] ? ' on' : '') + '" data-memo="' + it.id + '">메모</button>' +
          '<input class="cc-memo" type="text" data-memoin="' + it.id + '" aria-label="' + esc(it.t) + ' 메모" placeholder="메모 — 이 항목에서 확인한 내용" value="' + esc(st.memos[it.id] || '') + '"' + (st.memoOpen[it.id] ? '' : ' hidden') + '>' +
          '</div>');
      }
      h.push('</div>');
    }
    return h.join('');
  }

  function clausesHtml() {
    var h = [];
    var groups = [
      { g: st.type, t: TYPE_LABEL[st.type] + ' 특약' },
      { g: 'common', t: '공통 특약' }
    ];
    var other = ['sale', 'jeonse', 'wolse'].filter(function (x) { return x !== st.type; });
    if (st.allClauses) { for (var o = 0; o < other.length; o++) groups.push({ g: other[o], t: TYPE_LABEL[other[o]] + ' 특약' }); }
    for (var gi = 0; gi < groups.length; gi++) {
      var grp = groups[gi];
      var list = CLAUSES.filter(function (c) { return c.g === grp.g; });
      if (!list.length) continue;
      h.push('<div class="cc-group"><div class="cc-group-h"><i>' + (grp.g === 'common' ? '★' : '✓') + '</i>' + esc(grp.t) + '</div><div class="cc-clauses">');
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        h.push('<label class="cc-cl' + (st.clauses[c.id] ? ' on' : '') + '" data-cl="' + c.id + '">' +
          '<input type="checkbox" data-clause="' + c.id + '"' + (st.clauses[c.id] ? ' checked' : '') + '>' +
          '<span><b>' + esc(c.t) + '</b><i>' + esc(c.body) + '</i></span></label>');
      }
      h.push('</div></div>');
    }
    return h.join('');
  }

  function skeleton() {
    return '' +
      '<div class="cc">' +
      '<div class="cc-hero">' +
      '<span class="cc-tag">📋 계약 전 점검 · 중개사 실무</span>' +
      '<h2 class="cc-title">계약서 · <em>건축물대장 자동 체크</em></h2>' +
      '<p class="cc-sub">주소만 넣으면 <b>건축물대장 · 토지대장 · 개별공시지가</b>를 확인해 확인·설명 항목을 채우고, 고른 <b>표준 특약</b>을 계약서에 붙일 문안으로 정리합니다. 인쇄하면 그대로 계약 전 점검표가 됩니다.</p>' +
      '<div class="cc-find">' +
      '<input class="cc-addr" id="ccAddr" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
      '<button type="button" class="cc-go" id="ccGo">대장 · 공시지가 자동 채움</button>' +
      '</div>' +
      '<div class="cc-chips"><span>예시</span>' +
      '<button type="button" class="cc-chip" data-addr="서울 강남구 대치동 316">서울 강남구 대치동 316</button>' +
      '<button type="button" class="cc-chip" data-addr="경기 용인시 처인구 이동읍 천리 975-1">경기 용인시 처인구 이동읍 천리 975-1</button>' +
      '<button type="button" class="cc-chip" data-addr="인천 연수구 선학동 340 8동 502호">인천 연수구 선학동 340 8동 502호</button>' +
      '</div>' +
      '<div class="cc-status" id="ccStatus" role="status" aria-live="polite">주소를 넣고 <b>대장 · 공시지가 자동 채움</b>을 누르면 소재지 · 주용도 · 면적 · 구조 · 사용승인일 · 지목 · 공시지가가 채워집니다.</div>' +
      '</div>' +

      '<section class="cc-card"><header class="cc-card-h"><h3>① 물건 · 대장 자동 확인</h3><span class="cc-card-note">값은 직접 고칠 수 있습니다</span></header>' +
      factsHtml() +
      '<p class="cc-small"><b>주차대수</b>와 <b>위반건축물</b>은 대장 원본에서 눈으로 확인해 주세요. 위반건축물 표기는 <a href="https://cloud.eais.go.kr/" target="_blank" rel="noopener">건축물대장(세움터)</a> 또는 <a href="https://www.gov.kr/" target="_blank" rel="noopener">정부24</a>에서 발급한 대장으로 확인합니다. 확인한 값은 인쇄물에 그대로 들어갑니다.</p>' +
      '</section>' +

      '<section class="cc-card"><header class="cc-card-h"><h3>② 거래 유형</h3><span class="cc-card-note">유형에 따라 체크 항목과 특약이 달라집니다</span></header>' +
      typesHtml() +
      '</section>' +

      '<section class="cc-card"><header class="cc-card-h"><h3>③ 확인 · 설명 체크리스트</h3><span class="cc-prog" id="ccProg">0 / 0</span></header>' +
      '<div id="ccGroups">' + checksHtml() + '</div>' +
      '<p class="cc-small">대장에서 확인된 항목은 <b>대장 자동 확인</b> 배지와 함께 미리 체크됩니다. 나머지는 등기부·현장에서 확인한 뒤 직접 체크하고, 확인한 내용은 <b>메모</b>에 남겨 두세요. 체크하지 않은 항목은 인쇄물에 <b>미확인</b>으로 표시됩니다.</p>' +
      '</section>' +

      '<section class="cc-card"><header class="cc-card-h"><h3>④ 표준 특약 고르기</h3><span class="cc-card-note">고른 특약이 번호 순서대로 문안이 됩니다</span></header>' +
      '<div class="cc-clause-bar">' +
      '<button type="button" class="cc-mini" data-cl="pick">권장 특약 자동 선택</button>' +
      '<button type="button" class="cc-mini' + (st.allClauses ? ' on' : '') + '" data-cl="all">모든 유형 특약 보기</button>' +
      '<button type="button" class="cc-mini" data-cl="clear">전체 해제</button>' +
      '<span class="cc-mini-n" id="ccClauseN">0개 선택</span>' +
      '</div>' +
      '<div id="ccClauses">' + clausesHtml() + '</div>' +
      '<div class="cc-out">' +
      '<div class="cc-out-h"><span style="font-size:13px;font-weight:900">계약서에 붙일 특약 문안</span><span id="ccOutN">0개</span></div>' +
      '<textarea id="ccOut" spellcheck="false" placeholder="특약을 고르면 번호 순서대로 문안이 만들어집니다. 이 칸은 직접 고쳐도 됩니다 — 고친 문안이 복사·인쇄에 쓰입니다."></textarea>' +
      '<div class="cc-actions">' +
      '<button type="button" class="cc-btn primary" id="ccCopy">특약 전체 복사</button>' +
      '<button type="button" class="cc-btn" id="ccPrintBtn">A4 인쇄 / PDF 저장</button>' +
      '<button type="button" class="cc-btn ghost" id="ccReset">모두 지우기</button>' +
      '</div>' +
      '</div>' +
      '<p class="cc-small">문안은 실무에서 흔히 쓰는 표준 문구입니다. 특약은 거래 당사자의 합의로 정해지므로, 계약 전 <b>당사자에게 확인</b>하고 필요한 내용을 더하거나 빼세요.</p>' +
      '</section>' +
      '</div>';
  }

  /* ───────────────────────── ① 조회 ───────────────────────── */
  function setStatus(cls, html) {
    var el = $('#ccStatus');
    if (!el) return;
    el.className = 'cc-status' + (cls ? ' ' + cls : '');
    el.innerHTML = html;
  }
  function busy(on, txt) {
    var b = $('#ccGo');
    if (!b) return;
    b.disabled = !!on;
    b.textContent = on ? (txt || '조회 중…') : '대장 · 공시지가 자동 채움';
  }
  function getJson(path, params, timeoutMs) {
    var qs = [];
    for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
    var url = API + path + '?' + qs.join('&');
    var opt = { cache: 'no-store' };
    var timer = null, ctl = null;
    if (global.AbortController) { ctl = new AbortController(); opt.signal = ctl.signal; }
    var p = fetch(url, opt).then(function (r) {
      if (timer) global.clearTimeout(timer);
      if (!r || !r.ok) throw new Error('HTTP ' + (r ? r.status : '?'));
      return r.json();
    });
    return new Promise(function (resolve, reject) {
      if (ctl) timer = global.setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeoutMs || 25000);
      p.then(resolve, reject);
    });
  }

  function shortName(b, u) {
    if (b && b.ok) {
      var nm = trim(b.name);
      if (b.ambiguous) {
        /* 동·호를 넣어 조회했으면 그 호가 있는 건물을 먼저 보여 줍니다. */
        if (u && u.ok && u.unitBldNm) return trim(u.unitBldNm) + ' ' + trim(u.dongNm || '') + ' ' + trim(u.hoNm || '');
        var list = (b.names || []).filter(Boolean);
        if (list.length) {
          var head = list.slice(0, 2).join(' · ');
          var rest = (b.buildingCount || list.length) - 2;
          return head + (rest > 0 ? ' 외 ' + rest + '동' : '');
        }
        return '같은 지번 ' + (b.buildingCount || '여러') + '동';
      }
      return nm || trim(u && u.unitBldNm) || '대장에 건물명 없음';
    }
    return '';
  }

  function clearAutoFacts() {
    for (var i = 0; i < FACT_DEFS.length; i++) {
      var k = FACT_DEFS[i].k;
      if (st.factAuto[k]) {
        st.facts[k] = '';
        st.factAuto[k] = false;
        try { delete st.factSrc[k]; } catch (e) { st.factSrc[k] = ''; }
      }
    }
  }

  function fillFromResult() {
    var b = st.bldg || {}, g = st.geo || {}, u = st.unit || {}, p = st.parcel || {};
    var F = st.facts, A = st.factAuto, S = st.factSrc;
    /* 앞 주소의 대장 값이 남아 다른 물건과섞이지 않도록, 자동으로 채운 값은 먼저 지웁니다. */
    clearAutoFacts();

    /* 소재지 — 대장 표시 지번이 있으면 그것을, 없으면 주소 해석 결과로 만듭니다. */
    var jibun = '';
    if (b.ok && b.platPlc) jibun = b.platPlc;
    else if (g.ok && g.sigungu) {
      jibun = (g.sido && g.sido.name ? g.sido.name + ' ' : '') + (g.sigungu.name || '') + ' ' + (g.dong || '') + ' ' +
        (g.jibun || '') + (String(g.platGbCd) === '1' ? ' (산)' : '');
    }
    if (jibun) { F.jibun = trim(jibun); A.jibun = true; }
    if (b.ok && b.roadAddr) { F.road = trim(b.roadAddr); A.road = true; }
    else if (!F.road && doc.getElementById('ccAddr')) { /* keep */ }

    if (b.ok) {
      F.bname = shortName(b, u);
      F.purps = trim(b.mainPurps) + (b.etcPurps ? ' / ' + trim(b.etcPurps) : '');
      if (!trim(F.purps)) F.purps = '대장에 용도 미기재';
      F.strct = trim(b.strct);
      F.useApr = ymd8(b.useAprDay);
      var plat = num(b.platAreaAll) || num(b.platArea);
      if (plat) { F.plat = m2(plat) + ' (' + pyeong(plat) + ')'; S.plat = '대장 자동 확인'; A.plat = true; }
      else if (p && num(p.area)) { F.plat = m2(p.area) + ' (' + pyeong(p.area) + ')'; S.plat = '브이월드 필지면적'; A.plat = true; }
      F.tot = num(b.totArea) ? m2(b.totArea) + ' (' + pyeong(b.totArea) + ')' : (num(b.totDongTotArea) ? m2(b.totDongTotArea) : '');
      F.floors = (b.grndFlrCnt || b.ugrndFlrCnt) ? ('지상 ' + (b.grndFlrCnt || 0) + '층' + (b.ugrndFlrCnt ? ' · 지하 ' + b.ugrndFlrCnt + '층' : '')) : '';
      F.hh = b.hhldCnt ? fmt(b.hhldCnt) + '세대' : (b.hoCnt ? fmt(b.hoCnt) + '호' : (b.dongCount ? b.dongCount + '동' : ''));
      var bc = num(b.bcRatAll) || num(b.bcRat), vl = num(b.vlRatAll) || num(b.vlRat);
      F.bcvl = (bc ? '건폐율 ' + bc + '%' : '') + (bc && vl ? ' · ' : '') + (vl ? '용적률 ' + vl + '%' : '');
      if (b.zones && b.zones.length) F.zone = b.zones.join(' · ');
      A.bname = A.purps = A.strct = A.useApr = A.tot = A.floors = A.hh = A.bcvl = A.zone = true;
      ['bname', 'purps', 'strct', 'useApr', 'tot', 'floors', 'hh', 'bcvl', 'zone'].forEach(function (k) { S[k] = '대장 자동 확인'; });
    }
    if (u.ok && num(u.unitArea)) {
      F.unitA = m2(u.unitArea) + ' (' + pyeong(u.unitArea) + ')' + (u.unitBldNm ? ' · ' + trim(u.unitBldNm) + ' ' + trim(u.dongNm || '') + ' ' + trim(u.hoNm || '') : '');
      A.unitA = true; S.unitA = '대장 전유부';
    }
    if (p && p.jibuk) { F.jibuk = trim(p.jibuk) + (num(p.area) ? ' · 필지 ' + m2(p.area) : ''); A.jibuk = true; S.jibuk = '브이월드 토지특성'; }
    if (!trim(F.zone) && p && p.useZone) { F.zone = trim(p.useZone); A.zone = true; S.zone = '브이월드 토지특성'; }
    if (!b.ok && p && num(p.area) && !F.plat) { F.plat = m2(p.area) + ' (' + pyeong(p.area) + ')'; A.plat = true; S.plat = '브이월드 필지면적'; }
    if (p && num(p.pricePerM2)) {
      F.gongsi = fmt(p.pricePerM2) + '원/㎡' + (p.priceYear ? ' (' + p.priceYear + '년 기준)' : '');
      A.gongsi = true; S.gongsi = '브이월드 개별공시지가';
    }
    paintFacts();
  }

  function paintFacts() {
    var host = $('#ccFacts') || $('.cc-facts');
    if (!host) return;
    for (var i = 0; i < FACT_DEFS.length; i++) {
      var f = FACT_DEFS[i];
      if (f.viol) continue;
      var inp = $('[data-fact="' + f.k + '"]', host);
      if (inp) {
        if (doc.activeElement !== inp) inp.value = st.facts[f.k] || '';
        if (st.lastAddr && !st.facts[f.k] && !f.manual) inp.placeholder = '대장에 값 없음 — 직접 적어도 됩니다';
      }
      var row = $('[data-row="' + f.k + '"]', host);
      if (row) row.className = 'cc-frow' + (f.wide ? ' wide' : '') + (st.factAuto[f.k] && (st.facts[f.k] || '') ? ' on' : '');
      var src = $('[data-src="' + f.k + '"]', host);
      if (src) {
        if (f.manual) { src.className = 'cc-fs manual'; src.textContent = st.facts[f.k] ? '직접 입력한 값' : '자동 조회 항목이 아닙니다 — 직접 확인'; }
        else if (st.factAuto[f.k] && (st.facts[f.k] || '')) { src.className = 'cc-fs auto'; src.textContent = st.factSrc[f.k] || '대장 자동 확인'; }
        else { src.className = 'cc-fs'; src.textContent = ''; }
      }
    }
    /* 위반건축물 상태 문구 */
    var vsrc = $('[data-src="viol"]', host);
    if (vsrc) {
      var v = st.facts.viol || '';
      vsrc.className = 'cc-fs ' + (v === '위반 없음' ? 'auto' : 'manual');
      vsrc.textContent = v ? '확인한 값으로 기록됩니다' : '대장 원본(정부24·세움터)에서 확인';
    }
  }

  function bldgExtra(result) {
    var bits = [];
    if (result.bldg && result.bldg.ok) {
      if (result.bldg.ambiguous) {
        var names = (result.bldg.names || []).slice(0, 3);
        bits.push('같은 지번에 건물 <b>' + (result.bldg.buildingCount || '여러') + '동</b> — ' + esc(names.join(' · ')) + (names.length < (result.bldg.names || []).length ? ' 외' : '') + ' (한 동만 계약하는 경우 대장 원본에서 해당 동을 확인하세요)');
      }
    }
    return bits;
  }

  function lookup() {
    var addrEl = $('#ccAddr');
    var raw = trim(addrEl ? addrEl.value : '');
    if (!raw) {
      setStatus('warn', '주소를 먼저 넣어 주세요. 예) <b>서울 강남구 대치동 316</b> · <b>인천 연수구 선학동 340 8동 502호</b>');
      if (addrEl) addrEl.focus();
      return;
    }
    if (raw.length < 5) {
      setStatus('warn', '주소가 너무 짧습니다. <b>시·군·구 + 동(리) + 번지</b>까지 넣어 주세요.');
      return;
    }
    var addr = raw;
    try {
      if (global.LLANO_ADDR_GUARD && global.LLANO_ADDR_GUARD.normAddr) {
        var n = global.LLANO_ADDR_GUARD.normAddr(raw);
        if (n) addr = n;
      }
    } catch (e) { /* 무시 */ }
    st.addr = addr;
    /* 2026-12-29 — 조회를 시작하면 입력칸을 비웁니다(결과·인쇄물에는 st.addr 그대로 표시). */
    if (addrEl) addrEl.value = '';
    /* 주소가 바뀌면 앞 물건의 확인·메모·직접 입력값은 지웁니다(계약서에 다른 물건 값이 섞이지 않게). */
    var newProp = st.lastAddr && st.lastAddr !== addr;
    if (newProp) {
      st.facts = {}; st.factAuto = {}; st.factSrc = {};
      st.checks = {}; st.memos = {}; st.memoOpen = {};
      var vs0 = $('[data-viol]');
      if (vs0) { vs0.value = ''; vs0.className = 'cc-sel'; }
    }
    st.lastAddr = addr;
    st.geo = null; st.bldg = null; st.unit = null; st.parcel = null;
    clearAutoFacts();
    paintFacts();
    busy(true, '건축물대장 조회 중…');
    setStatus('', '🏢 <b>건축물대장 · 토지정보 · 개별공시지가</b>를 조회하고 있습니다… (10~20초 걸릴 수 있습니다)');

    var jobs = [
      getJson('/geo', { addr: addr }).catch(function () { return null; }),
      getJson('/bldg', { addr: addr }).catch(function (e) { return { ok: false, reason: '건축물대장 응답을 받지 못했습니다 (' + e.message + ')' }; })
    ];
    Promise.all(jobs).then(function (res) {
      var geo = res[0], bldg = res[1];
      st.geo = geo; st.bldg = bldg;
      /* 건축물대장이 먼저 오면 바로 채워 보여 주고, 토지정보(지목·공시지가)는 이어서 붙입니다. */
      if (!(geo && geo.ok === false && (!bldg || bldg.ok !== true))) {
        fillFromResult(); autoCheckFromData(); paintChecks(); paintOut();
        finishLookup('partial');
      }
      /* 동·호가 주소에 있으면 전유면적까지 */
      var unitJob = Promise.resolve(null);
      if (/(\d+)\s*동/.test(addr) && /(\d+)\s*호/.test(addr)) {
        unitJob = getJson('/unit', { addr: addr }).catch(function () { return null; });
      }
      /* 브이월드 토지특성(지목·면적·공시지가) — 화면(브라우저)이 직접 JSONP 로 받습니다 */
      var parcelJob = Promise.resolve(null);
      try {
        if (global.LLANO_ADDR_GUARD && global.LLANO_ADDR_GUARD.fetchParcelVworld && global.LLANO_ADDR_GUARD.pnusOfLookup) {
          var pnus = global.LLANO_ADDR_GUARD.pnusOfLookup({ geo: geo, parcel: (bldg && bldg.parcel) || null });
          if (pnus && pnus.length) parcelJob = global.LLANO_ADDR_GUARD.fetchParcelVworld(pnus).catch(function () { return null; });
        }
      } catch (e) { parcelJob = Promise.resolve(null); }
      return Promise.all([unitJob, parcelJob]).then(function (r2) {
        st.unit = r2[0] || null;
        st.parcel = r2[1] || null;
        fillFromResult(); autoCheckFromData(); paintChecks(); paintOut();
        finishLookup();
      });
    }).catch(function (e) {
      busy(false);
      setStatus('err', '⚠️ 조회를 마치지 못했습니다 — ' + esc(e && e.message ? e.message : '네트워크 오류') + '. 잠시 뒤 다시 눌러 주세요.');
    });
  }

  function finishLookup(mode) {
    var partial = mode === 'partial';
    if (partial) busy(true, '토지정보(지목·공시지가) 확인 중…');
    else busy(false);
    var b = st.bldg || {}, g = st.geo || {}, u = st.unit || {}, p = st.parcel || {};

    if (g && g.ok === false && (!b || b.ok !== true)) {
      busy(false);
      setStatus('err', '⚠️ <b>입력한 주소(지번)를 찾을 수 없습니다.</b> ' + esc(g.reason || '') + '<br>시·도 · 시·군·구 · 동(읍·면)과 번지를 다시 확인해 주세요.');
      clearAutoFacts(); paintFacts(); paintChecks();
      return;
    }
    fillFromResult();

    var lines = [];
    var head = '';
    if (b.ok) {
      var kind = b.nonResidential ? '비주거(상업·업무)' : '주거용';
      head = '✅ <b>대장 확인 완료</b> — ' + esc(shortName(b, u) || '건물명 없음') + ' · ' + esc(b.mainPurps || '용도 미기재') + ' · ' + kind;
      if (num(b.totArea)) lines.push('연면적 ' + m2(b.totArea) + (num(b.platAreaAll || b.platArea) ? ' · 대지 ' + m2(b.platAreaAll || b.platArea) : '') + (b.useAprDay ? ' · 사용승인 ' + ymd8(b.useAprDay) : ''));
      if (b.zones && b.zones.length) lines.push('용도지역 ' + b.zones.join(' · '));
      lines = lines.concat(bldgExtra({ bldg: b }));
    } else {
      var noBldg = /건축물대장에 이 지번 건축물이 없습니다/.test(String(b.reason || ''));
      if (noBldg) head = '🏞️ <b>건축물이 없는 토지(나대지·임야)로 확인</b> — 대장 대신 지목·면적·공시지가로 정리합니다.';
      else head = '⚠️ <b>건축물대장을 확인하지 못했습니다</b> — ' + esc(b.reason || '응답 없음');
    }
    if (p && p.jibuk) lines.push('지목 ' + esc(trim(p.jibuk)) + (num(p.area) ? ' · 필지 ' + m2(p.area) : '') + (num(p.pricePerM2) ? ' · 공시지가 ' + fmt(p.pricePerM2) + '원/㎡' + (p.priceYear ? '(' + esc(p.priceYear) + '년)' : '') : ''));
    if (u && u.ok && num(u.unitArea)) lines.push('해당 호 전유면적 ' + m2(u.unitArea) + (u.unitBldNm ? ' · ' + esc(trim(u.unitBldNm)) + ' ' + esc(trim(u.dongNm || '')) + ' ' + esc(trim(u.hoNm || '')) : ''));
    if (!partial && (!p || !p.jibuk)) lines.push('지목·공시지가는 브이월드 응답이 없어 비어 있습니다 — 잠시 뒤 다시 조회하거나 필지 정보를 직접 적어 주세요.');
    if (partial) lines.push('지목 · 공시지가(브이월드 토지특성)를 이어서 확인하고 있습니다…');

    var cls = (b.ok ? 'ok' : (p && p.jibuk ? '' : 'warn'));
    if (!b.ok && !/건축물이 없는 토지/.test(head)) cls = 'warn';
    setStatus(cls, head + (lines.length ? '<ul>' + lines.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') +
      '<ul><li>' + (b.ok
        ? '주차대수 · 위반건축물은 대장 원본에서 눈으로 확인해 ①번 표에 적어 주세요 — 인쇄물에 함께 들어갑니다.'
        : '건축물이 없는 토지이므로 주차대수 · 위반건축물 항목은 해당 없음으로 두셔도 됩니다.') + '</li></ul>');

    autoCheckFromData();
    paintChecks();
    paintOut();
  }
  /* 대장에서 확인된 항목은 미리 체크 (값 배지와 함께) */
  function autoCheckFromData() {
    var b = st.bldg || {}, p = st.parcel || {}, u = st.unit || {};
    if (b.ok) {
      if (trim(b.mainPurps) || num(b.totArea)) st.checks.b1 = true;
      if (b.useAprDay) st.checks.b2 = true;
      if ((b.zones && b.zones.length) || trim(st.facts.zone)) st.checks.b4 = true;
    }
    if (p && (p.jibuk || num(p.pricePerM2))) st.checks.b7 = true;
    paintChecks();
  }

  /* ───────────────────────── ③ 배지 · 진행률 ───────────────────────── */
  function badgeOf(id) {
    var b = st.bldg || {}, p = st.parcel || {}, u = st.unit || {};
    if (id === 'b1') {
      if (b.ok && trim(b.mainPurps)) return { cls: 'ok', t: '대장 ' + trim(b.mainPurps) + (num(b.totArea) ? ' · ' + m2(b.totArea) : '') };
      return null;
    }
    if (id === 'b2') {
      if (b.ok && b.useAprDay) return { cls: 'ok', t: '사용승인 ' + ymd8(b.useAprDay) };
      if (b.ok && !b.useAprDay) return { cls: 'warn', t: '사용승인일 없음' };
      return null;
    }
    if (id === 'b3') {
      var v = st.facts.viol || '';
      if (v === '위반 없음') return { cls: 'ok', t: '위반 없음' };
      if (v === '위반 있음') return { cls: 'bad', t: '위반 있음 — 특약 필요' };
      return { cls: 'warn', t: '직접 확인' };
    }
    if (id === 'b4') {
      if (b.ok && b.zones && b.zones.length) return { cls: 'ok', t: b.zones.join('·') };
      if (trim(st.facts.zone)) return { cls: 'ok', t: trim(st.facts.zone) };
      return null;
    }
    if (id === 'b6') {
      return st.facts.park ? { cls: 'ok', t: st.facts.park } : { cls: 'warn', t: '직접 확인' };
    }
    if (id === 'b7') {
      if (p && num(p.pricePerM2)) return { cls: 'ok', t: fmt(p.pricePerM2) + '원/㎡' + (p.priceYear ? ' · ' + p.priceYear : '') };
      if (p && p.jibuk) return { cls: 'ok', t: trim(p.jibuk) };
      return null;
    }
    if (id === 'a4') return { cls: '', t: '전입·확정일자' };
    return null;
  }
  function paintChecks() {
    var host = $('#ccGroups');
    if (!host) return;
    var items = $$('.cc-item', host);
    for (var i = 0; i < items.length; i++) {
      var el = items[i], id = el.getAttribute('data-id');
      var on = !!st.checks[id];
      el.className = 'cc-item' + (on ? ' on' : '');
      var cb = $('[data-check="' + id + '"]', el);
      if (cb && cb.checked !== on) cb.checked = on;
      var bd = $('[data-badge="' + id + '"]', el);
      var info = badgeOf(id);
      if (bd) {
        if (info) { bd.hidden = false; bd.className = 'cc-badge' + (info.cls ? ' ' + info.cls : ''); bd.textContent = info.t; }
        else { bd.hidden = true; bd.textContent = ''; }
      }
    }
    var vis = visibleItems();
    var done = vis.filter(function (it) { return !!st.checks[it.id]; }).length;
    var prog = $('#ccProg');
    if (prog) {
      prog.textContent = done + ' / ' + vis.length;
      prog.style.background = done === vis.length ? '#15803D' : (done === 0 ? '#64748B' : '#047857');
    }
  }

  /* ───────────────────────── ④ 특약 문안 ───────────────────────── */
  function compose() {
    var order = [];
    var ids = [];
    for (var i = 0; i < CLAUSES.length; i++) {
      var c = CLAUSES[i];
      if (st.clauses[c.id]) ids.push(c);
    }
    /* 공통 → 현재 거래유형 → 나머지 순서 */
    function rank(c) {
      if (c.g === st.type) return 0;
      if (c.g === 'common') return 1;
      return 2;
    }
    ids.sort(function (a, b) {
      var d = rank(a) - rank(b);
      if (d) return d;
      return CLAUSES.indexOf(a) - CLAUSES.indexOf(b);
    });
    for (var j = 0; j < ids.length; j++) order.push((j + 1) + '. ' + ids[j].body);
    return { text: order.join('\n'), n: ids.length, ids: ids };
  }
  function paintOut() {
    var cp = compose();
    var ta = $('#ccOut');
    var edited = ta && ta.getAttribute('data-edited') === '1';
    if (ta && !edited) ta.value = cp.text;
    if (ta && !cp.n) ta.value = ta.getAttribute('data-edited') === '1' ? ta.value : '';
    var n1 = $('#ccOutN');
    if (n1) n1.textContent = cp.n + '개';
    var n2 = $('#ccClauseN');
    if (n2) n2.textContent = cp.n + '개 선택';
    /* 선택 상태 표시 */
    var els = $$('[data-cl]');
    for (var i = 0; i < els.length; i++) {
      var id = els[i].getAttribute('data-cl');
      if (!clauseById(id)) continue;
      var on = !!st.clauses[id];
      els[i].className = 'cc-cl' + (on ? ' on' : '');
      var cb = $('[data-clause="' + id + '"]', els[i]);
      if (cb && cb.checked !== on) cb.checked = on;
    }
    st.outText = ta ? ta.value : cp.text;
  }

  /* ───────────────────────── 인쇄물 ───────────────────────── */
  function factRowsForPrint() {
    var rows = [];
    function add(label, val, wide) {
      if (!trim(val)) val = '—';
      rows.push({ l: label, v: val, wide: !!wide });
    }
    add('소재지(지번)', st.facts.jibun, true);
    add('도로명 주소', st.facts.road, true);
    add('건물명', st.facts.bname);
    add('거래 유형', TYPE_LABEL[st.type]);
    add('주용도', st.facts.purps);
    add('주구조', st.facts.strct);
    add('사용승인일', st.facts.useApr);
    add('대지면적', st.facts.plat);
    add('연면적', st.facts.tot);
    add('전유면적(해당 호)', st.facts.unitA);
    add('층수', st.facts.floors);
    add('세대·호수', st.facts.hh);
    add('건폐율·용적률', st.facts.bcvl);
    add('용도지역', st.facts.zone);
    add('지목', st.facts.jibuk);
    add('개별공시지가', st.facts.gongsi);
    add('주차대수', st.facts.park || '대장 원본·현장 확인');
    add('위반건축물', st.facts.viol || '확인 필요 (대장 원본 확인)');
    if (trim(st.facts.memo)) add('기타 특이사항', st.facts.memo, true);
    return rows;
  }

  function buildPrintHtml() {
    var rows = factRowsForPrint();
    /* 2열 배치를 위해 2칸씩 묶습니다 */
    var pairs = [];
    for (var i = 0; i < rows.length; i++) {
      var a = rows[i], b = (!a.wide && rows[i + 1] && !rows[i + 1].wide) ? rows[++i] : null;
      pairs.push('<tr><th>' + esc(a.l) + '</th><td>' + esc(a.v) + '</td>' + (b ? '<th>' + esc(b.l) + '</th><td>' + esc(b.v) + '</td>' : '<td colspan="2"></td>') + '</tr>');
    }
    var vis = visibleItems();
    var done = vis.filter(function (it) { return !!st.checks[it.id]; });
    var todo = vis.filter(function (it) { return !st.checks[it.id]; });
    var chk = done.map(function (it) {
      var m = trim(st.memos[it.id] || '');
      return '<div class="ccp-chk"><i class="on"></i><b>' + esc(it.t) + '</b>' + (m ? ' <em>— ' + esc(m) + '</em>' : '') + '</div>';
    }).join('');
    var miss = todo.map(function (it) { return it.t; });
    var ta = $('#ccOut');
    var clauseText = (ta ? ta.value : st.outText) || '';
    var cl = clauseText.split('\n').filter(function (x) { return trim(x); }).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
    var now = today();
    return '<div class="ccp">' +
      '<div class="ccp-head"><div class="ccp-brand"><b>LLANO</b><span>계약 전 점검 · 특약 정리표</span></div><div class="ccp-date">작성일 ' + esc(now) + '</div></div>' +
      '<div class="ccp-title">부동산 계약 전 점검표 · 특약사항 (' + TYPE_LABEL[st.type] + ')</div>' +
      '<div class="ccp-sub">건축물대장 · 토지정보 · 개별공시지가를 확인해 정리한 자료입니다. 계약 전 등기부·대장 원본과 현장을 다시 확인하세요.</div>' +
      '<table><tbody>' + pairs.join('') + '</tbody></table>' +
      '<h2>확인 · 설명 체크 결과 <span>확인 ' + done.length + '건 / 전체 ' + vis.length + '건</span></h2>' +
      (chk ? '<div class="ccp-cols">' + chk + '</div>' : '<div class="ccp-chk"><i></i><b>체크된 항목이 없습니다.</b></div>') +
      (miss.length ? '<div class="ccp-warn">아직 확인하지 않은 항목 (' + miss.length + '건): ' + esc(miss.join(' · ')) + '</div>' : '<div class="ccp-warn" style="border-color:#15803D;background:#F0FDF4;color:#14532D">확인·설명 항목을 모두 확인했습니다.</div>') +
      '<h2>특약사항 <span>' + (cl ? (cl.match(/<p>/g) || []).length + '개' : '없음') + '</span></h2>' +
      (cl ? '<div class="ccp-clauses">' + cl + '</div>' : '<div class="ccp-chk"><i></i><b>선택한 특약이 없습니다.</b></div>') +
      '<div class="ccp-sign">' +
      '<div>매도인(임대인) <u></u> (인)</div>' +
      '<div>매수인(임차인) <u></u> (인)</div>' +
      '<div>개업공인중개사 <u></u> (인)</div>' +
      '</div>' +
      '<div class="ccp-foot"><b>출처</b> 국토교통부 건축물대장 · 브이월드 토지특성정보 · 개별공시지가 · LLANO 확인 자료. ' +
      '주차대수와 위반건축물 표기는 대장 원본(정부24·세움터)에서 확인한 값입니다. ' +
      '이 자료는 계약 준비를 돕기 위한 정리표이며 중개·법률 자문이 아닙니다. 최종 판단과 책임은 거래 당사자와 개업공인중개사에게 있습니다.</div>' +
      '</div>';
  }

  function doPrint() {
    var root = doc.getElementById(PRINT_ID);
    if (!root) {
      root = doc.createElement('div');
      root.id = PRINT_ID;
      doc.body.appendChild(root);
    }
    root.innerHTML = buildPrintHtml();
    doc.documentElement.classList.add('cc-printmode');
    var done = function () {
      doc.documentElement.classList.remove('cc-printmode');
      root.innerHTML = '';
      global.removeEventListener('afterprint', done);
    };
    global.addEventListener('afterprint', done);
    global.setTimeout(function () {
      try { global.print(); } catch (e) { done(); }
      global.setTimeout(done, 2000);
    }, 60);
  }

  /* ───────────────────────── 복사 ───────────────────────── */
  function copyText(txt) {
    var ta = $('#ccOut');
    var text = txt !== undefined ? txt : (ta ? ta.value : '');
    if (!trim(text)) { toast('복사할 특약이 없습니다 — 특약을 먼저 골라 주세요.'); return; }
    function fallback() {
      try {
        var t = doc.createElement('textarea');
        t.value = text;
        t.setAttribute('readonly', 'readonly');
        t.style.cssText = 'position:fixed;left:-9999px;top:0';
        doc.body.appendChild(t);
        t.select();
        var ok = doc.execCommand('copy');
        doc.body.removeChild(t);
        toast(ok ? '특약 ' + countLines(text) + '개를 복사했습니다 — 계약서 특약란에 붙여넣으세요.' : '복사가 막혔습니다 — 문안 칸에서 직접 선택해 복사해 주세요.');
      } catch (e) {
        toast('복사가 막혔습니다 — 문안 칸에서 직접 선택해 복사해 주세요.');
      }
    }
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      global.navigator.clipboard.writeText(text).then(function () {
        toast('특약 ' + countLines(text) + '개를 복사했습니다 — 계약서 특약란에 붙여넣으세요.');
      }, fallback);
    } else fallback();
  }
  function countLines(t) { return String(t || '').split('\n').filter(function (x) { return trim(x); }).length; }

  /* ───────────────────────── 이벤트 ───────────────────────── */
  function bind(host) {
    host.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      if (t.closest('.cc-chip')) {
        var chip = t.closest('.cc-chip');
        var a = chip.getAttribute('data-addr') || '';
        var inp = $('#ccAddr');
        if (inp) inp.value = a;
        lookup();
        return;
      }
      if (t.closest('#ccGo')) { lookup(); return; }
      if (t.closest('#ccCopy')) { copyText(); return; }
      if (t.closest('#ccPrintBtn')) { doPrint(); return; }
      if (t.closest('#ccReset')) {
        try {
          st.facts = {}; st.factAuto = {}; st.checks = {}; st.memos = {}; st.memoOpen = {};
          st.clauses = {}; st.bldg = null; st.geo = null; st.unit = null; st.parcel = null; st.addr = '';
          var a2 = $('#ccAddr'); if (a2) a2.value = '';
          var vs = $('[data-viol]'); if (vs) { vs.value = ''; vs.className = 'cc-sel'; }
          var ta = $('#ccOut'); if (ta) { ta.value = ''; ta.removeAttribute('data-edited'); }
          paintFacts(); refreshGroups(); paintChecks(); paintOut();
          setStatus('', '모두 지웠습니다. 주소를 넣고 <b>대장 · 공시지가 자동 채움</b>을 눌러 주세요.');
          toast('입력한 내용을 모두 지웠습니다.');
        } catch (eR) { /* 무시 */ }
        return;
      }
      if (t.closest('[data-type]')) {
        var b2 = t.closest('[data-type]');
        var ty = b2.getAttribute('data-type');
        if (ty && ty !== st.type) {
          st.type = ty;
          $$('[data-type]').forEach(function (x) {
            var on = x.getAttribute('data-type') === ty;
            x.className = 'cc-type' + (on ? ' on' : '');
            x.setAttribute('aria-checked', on ? 'true' : 'false');
          });
          var hint = $('#ccTypeHint');
          if (hint) hint.textContent = TYPE_HINT[ty];
          refreshGroups(); paintChecks(); paintOut();
        }
        return;
      }
      if (t.closest('.cc-memo-btn')) {
        var mb = t.closest('.cc-memo-btn');
        var id = mb.getAttribute('data-memo');
        var inp = $('[data-memoin="' + id + '"]');
        if (inp) {
          var open = inp.hasAttribute('hidden');
          if (open) { inp.removeAttribute('hidden'); mb.classList.add('on'); st.memoOpen[id] = true; try { inp.focus(); } catch (e) {} }
          else { inp.setAttribute('hidden', 'hidden'); mb.classList.remove('on'); st.memoOpen[id] = false; }
        }
        return;
      }
      var clBtn = t.closest('[data-cl]');
      if (clBtn) {
        var act = clBtn.getAttribute('data-cl');
        if (act === 'pick') {
          var rec = RECOMMEND[st.type] || [];
          for (var i = 0; i < rec.length; i++) st.clauses[rec[i]] = true;
          paintOut();
          toast(TYPE_LABEL[st.type] + ' 권장 특약 ' + (compose().n) + '개를 골랐습니다 — 문안을 확인하고 필요한 것을 더하세요.');
          return;
        }
        if (act === 'clear') { st.clauses = {}; paintOut(); return; }
        if (act === 'all') {
          st.allClauses = !st.allClauses;
          clBtn.className = 'cc-mini' + (st.allClauses ? ' on' : '');
          refreshGroups(); paintOut();
          return;
        }
      }
    });

    host.addEventListener('change', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.getAttribute && t.getAttribute('data-check')) {
        var id = t.getAttribute('data-check');
        st.checks[id] = !!t.checked;
        paintChecks();
        return;
      }
      if (t.getAttribute && t.getAttribute('data-clause')) {
        var cid = t.getAttribute('data-clause');
        st.clauses[cid] = !!t.checked;
        paintOut();
        return;
      }
      if (t.getAttribute && t.getAttribute('data-viol')) {
        st.facts.viol = t.value || '';
        t.className = 'cc-sel' + (t.value === '위반 있음' ? ' bad' : (t.value === '위반 없음' ? '' : ' warn'));
        paintFacts(); paintChecks();
        return;
      }
    });

    host.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-fact')) {
        var k = t.getAttribute('data-fact');
        st.facts[k] = t.value;
        st.factAuto[k] = false;
        var row = t.closest('.cc-frow');
        if (row) row.className = row.className.replace(' on', '');
        var src = $('[data-src="' + k + '"]');
        if (src) {
          var f = null;
          for (var i = 0; i < FACT_DEFS.length; i++) if (FACT_DEFS[i].k === k) f = FACT_DEFS[i];
          if (f && f.manual) { src.className = 'cc-fs manual'; src.textContent = t.value ? '직접 입력한 값' : '자동 조회 항목이 아닙니다 — 직접 확인'; }
          else { src.className = 'cc-fs'; src.textContent = t.value ? '직접 입력한 값' : ''; }
        }
        if (k === 'park') paintChecks();
        return;
      }
      if (t.getAttribute('data-memoin')) {
        st.memos[t.getAttribute('data-memoin')] = t.value;
        return;
      }
      if (t.id === 'ccOut') {
        t.setAttribute('data-edited', '1');
        st.outText = t.value;
        return;
      }
    });

    host.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'ccAddr') { e.preventDefault(); lookup(); }
    });
  }

  function refreshGroups() {
    var box = $('#ccGroups');
    if (box) box.innerHTML = checksHtml();
    var cb = $('#ccClauses');
    if (cb) cb.innerHTML = clausesHtml();
  }

  /* ───────────────────────── 시작 ───────────────────────── */
  function mount() {
    var host = doc.getElementById('ccHost');
    if (!host || host.getAttribute('data-cc-ready') === V) return;
    host.innerHTML = skeleton();
    host.setAttribute('data-cc-ready', V);
    bind(host);
    paintChecks();
    paintOut();
    paintFacts();
  }

  function boot() {
    try {
      var host = doc.getElementById('ccHost');
      if (!host) return;
      if (String(global.location.hash || '').indexOf('board-s11') >= 0) mount();
      else mount();      /* 화면에 미리 그려 두어도 부담이 없어 항상 준비합니다 */
    } catch (e) { /* 무시 */ }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
  global.addEventListener('hashchange', function () { global.setTimeout(boot, 60); });

  global.LLANO_CONTRACT_CHECK = {
    version: V,
    mount: mount,
    lookup: lookup,
    print: doPrint,
    state: st,
    compose: compose,
    buildPrint: buildPrintHtml,
    setAddress: function (a) { var i = $('#ccAddr'); if (i) i.value = a; },
    setType: function (t) { if (TYPE_LABEL[t]) st.type = t; },
    setFact: function (k, v) { st.facts[k] = v; paintFacts(); paintChecks(); },
    check: function (id, on) { st.checks[id] = on !== false; paintChecks(); },
    memo: function (id, v) { st.memos[id] = v; }
  };
})(typeof window !== 'undefined' ? window : this);
