/* ============================================================================
   LLANO RE:NPL Pro — 주소 하나로 모든 분석 화면을 채우는 공용 조회 바
   + 1장 핵심 요약 리포트 / A4 1장 인쇄 (2026-12-01)
   ----------------------------------------------------------------------------
   · 분석 4종(NPL 수익 · 경매·배당 · 권리분석 · 시세·투자성)과
     개발·인허가 / 평가·세금 / 대출 검색 / 5종 1장 계산기까지
     같은 바에서 도로명·지번·사건번호를 넣으면 llano-api /lookup 을 한 번 호출해
     건축물대장·실거래·온비드가 펼쳐지고, 그 실측값이 각 화면 계산칸에 자동으로 들어갑니다.
   · 조회한 주소는 localStorage(llanoLastAddr · llanoLookupCacheV1)에 남겨
     메뉴를 옮겨도 같은 주소의 실측·분석이 그대로 이어집니다.
   · 비회원은 LLANO_AUTH 가 API 호출 전에 막습니다(계산표에 옛 예시값이 남지 않음).
   ========================================================================== */
(function (global) {
  'use strict';

  var PYEONG = 3.305785;
  var CACHE_KEY = 'llanoLookupCacheV1';
  var LAST_KEY = 'llanoLastAddr';
  var MAX_AGE = 6 * 60 * 60 * 1000;         // 6시간 안에 조회한 주소는 캐시 재사용

  var API_BASE = (function () {
    try {
      var v = (global.LLANO_API_BASE || (global.localStorage && localStorage.getItem('llanoApiBase')) || '').toString().trim();
      return (v || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, '');
    } catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  })();

  var VIEWS = [
    { id: 'npl', label: 'NPL 수익', icon: '📈' },
    { id: 'auction', label: '경매·배당', icon: '⚖️' },
    { id: 'rights', label: '권리분석', icon: '📑' },
    { id: 'market', label: '시세·투자성', icon: '🏢' },
    { id: 'permit', label: '개발·인허가', icon: '🏗️' },
    { id: 'valuation', label: '평가·세금', icon: '🧾' },
    { id: 'loans', label: '대출 검색', icon: '🏦' },
    { id: 'calc5', label: '5종 1장 계산기', icon: '🧮' },
    { id: 'search', label: '통합 검색', icon: '🔎' }
  ];
  var VIEW_LABEL = {};
  VIEWS.forEach(function (v) { VIEW_LABEL[v.id] = v.label; });

  // 화면 상단 툴 헤더(제목 박스)
  var HEAD = {
    dashboard: ['대시보드', '등록한 물건의 권리·수익·위험을 한눈에', '📋'],
    calc5: ['5종 1장 자동계산기', '경매 · NPL · 부동산 개발 · 매수 · 매도 — 주소만 넣으면 A4 1장 표', '🧮'],
    search: ['통합 검색', '포털·기관을 한 번에 열고, 주소는 공공데이터로 바로 확인', '🔎'],
    radar: ['실시간 특가·NPL 레이더', '시세보다 저렴한 물건과 채권을 할인율 순으로', '📡'],
    npl: ['NPL 수익', '실측 시세로 채권·매입가·회수금·ROI를 바로 계산', '📈'],
    auction: ['경매·배당', '실측 시세·감정가로 입찰가·배당·순이익을 바로 계산', '⚖️'],
    rights: ['권리분석', '건축물대장 실측 + 등기부로 인수/소멸 판정', '📑'],
    market: ['시세·투자성', '국토부 실거래 표·평당 단가·저평가 판정', '🏢'],
    permit: ['개발·인허가 로드맵', '용도지역·대지면적으로 최대 연면적·절차·필요경비', '🏗️'],
    valuation: ['평가·세금', '월세 적정가 · 3대 평가공식 · 취득·양도·보유세', '🧾'],
    redev: ['재개발·재건축·뉴타운', '입주권 수익 예측과 단계별 확인 사항', '🌇'],
    loans: ['금융권 대출 검색·비교', '실측 시세로 한도·금리·월 상환액·DSR', '🏦'],
    tools: ['단위·환율 계산기', '㎡ ↔ 평·ha·acre, 평당 단가, 주요 통화 환율', '🔁'],
    contract: ['계약서·전자계약', '근저당 설정·말소부터 양수도·입주권까지', '✍️'],
    practice: ['부동산 개업·중개 실무', '개업 절차·법정 중개보수·확인설명서·서식', '🧑‍💼'],
    agent: ['24시간 AI 에이전트', '주기 스캔 · 브리핑 · 알림', '🤖'],
    settings: ['설정', '공공데이터 키, 스캔 주기, 알림 채널', '⚙️'],
    customize: ['디자인·기능 맞춤', '테마·색·글꼴·크기·지표·리포트 포맷', '🎨']
  };

  var state = { model: null, view: 'dashboard', loading: false };
  // 사건번호를 함께 받았을 때(홈 법원경매 목록 → [경매·배당]) 그 사건으로 경매 물건을 고정합니다.
  var PIN_CASE = '';

  /* ---------------------------------------------------------------- 유틸 */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function won(v) { return Math.round(Number(v) || 0); }
  function roundMan(v) { return Math.round((Number(v) || 0) / 10000) * 10000; }
  function money(v) {
    var x = Math.round(Number(v) || 0);
    if (!x) return '—';
    var neg = x < 0; x = Math.abs(x);
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    var out = eok && man ? eok + '억 ' + man.toLocaleString('ko-KR') + '만' : (eok ? eok + '억' : man.toLocaleString('ko-KR') + '만');
    return (neg ? '-' : '') + out + '원';
  }
  function pct(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return (Math.round(n * Math.pow(10, (d === undefined ? 1 : d))) / Math.pow(10, (d === undefined ? 1 : d))).toFixed(d === undefined ? 1 : d) + '%';
  }
  function num(v, d) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('ko-KR', { maximumFractionDigits: d === undefined ? 2 : d });
  }
  function dateDots(v) {
    var s = String(v || '');
    return s.length === 8 && /^\d+$/.test(s) ? s.slice(0, 4) + '.' + s.slice(4, 6) + '.' + s.slice(6) : (s || '—');
  }
  function nowLabel() {
    var d = new Date();
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function app() { return global.RE_APP || null; }
  function auth() { return global.LLANO_AUTH || { isAuthorized: function () { return true; }, gate: function () { return true; }, stripHtml: function () { return ''; } }; }

  /* ---------------------------------------------------------------- 캐시 */
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeCache(q, data) {
    try {
      var c = readCache();
      var key = (data && data.caseNo) ? (q + '|' + data.caseNo) : q;
      c[key] = { at: Date.now(), data: data };
      if (key !== q) c[q] = { at: Date.now(), data: data };
      var keys = Object.keys(c);
      if (keys.length > 12) keys.sort(function (a, b) { return c[a].at - c[b].at; }).slice(0, keys.length - 12).forEach(function (k) { delete c[k]; });
      localStorage.setItem(CACHE_KEY, JSON.stringify(c));
    } catch (e) { /* 무시 */ }
  }
  function saveLast(q, data) {
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ addr: q, at: Date.now(), road: (data && data.bldg && data.bldg.roadAddr) || '' })); } catch (e) { /* 무시 */ }
  }
  function lastAddr() {
    try { var o = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return o && o.addr ? String(o.addr) : ''; } catch (e) { return ''; }
  }

  /* ---------------------------------------------------------------- 조회 */
  function setStateAll(text, cls) {
    $$('.ah-state').forEach(function (el) {
      el.textContent = text;
      el.className = 'ah-state' + (cls ? ' ' + cls : '');
    });
  }

  function fetchLookup(q, months, caseNo) {
    var cn = caseNo === undefined ? PIN_CASE : caseNo;
    var url = API_BASE + '/lookup?addr=' + encodeURIComponent(q) + '&months=' + (months || 6) + (cn ? '&case=' + encodeURIComponent(cn) : '');
    return fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' }).then(function (r) { return r.json(); });
  }
  function fetchRoad(q) {
    return fetch(API_BASE + '/addr?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  // 도로명만 넣은 경우(예: 테헤란로 152) — 주소정보 API로 지번을 먼저 찾아 다시 조회합니다.
  function resolveAndLookup(q) {
    return fetchRoad(q).then(function (rr) {
      if (rr && rr.ok && rr.jibunAddr) {
        var target = rr.jibunAddr;
        return fetchLookup(target, 6).then(function (j) {
          if (j && j.ok) { j.inputGiven = q; j.resolved = j.resolved || rr; return j; }
          return j;
        });
      }
      if (rr && rr.ambiguous && (rr.candidates || []).length) {
        return { ok: false, ambiguous: true, candidates: rr.candidates, input: q, reason: rr.reason || '주소 후보가 여러 개입니다.' };
      }
      return null;
    });
  }

  function lookup(q0, opts) {
    /* 2026-12-10 : 여러 지번(쉼표·줄바꿈)이면 다중 지번 통합 권리분석으로 (src/llano_multi_land.js) */
    if (global.LLANO_MULTI && global.LLANO_MULTI.isMulti(q0)) {
      var _v = state.view || (app() && app().state && app().state.view) || 'rights';
      var _host = document.getElementById('ah-report-' + _v) ||
        document.querySelector('.view:not(.hidden) .ah-report') || document.querySelector('.ah-report');
      if (_host && global.LLANO_MULTI.run(String(q0), { target: _host })) {
        setStateAll('다중 지번 조회 중…', 'busy');
        return;
      }
    }
    var q = String(q0 || '').trim().replace(/\s+/g, ' ');
    PIN_CASE = (opts && opts.caseNo) ? String(opts.caseNo).replace(/\s+/g, '') : '';
    if (!q) { auth().gate('주소 조회'); return; }
    if (!auth().isAuthorized()) { auth().gate('주소 조회·정밀 분석'); return; }

    state.view = state.view || (app() && app().state && app().state.view) || 'npl';
    setStateAll('조회 중…', 'busy');
    renderLoading();

    var cacheKey = PIN_CASE ? (q + '|' + PIN_CASE) : q;
    var cache = readCache()[cacheKey];
    if (cache && Date.now() - cache.at < MAX_AGE && cache.data && cache.data.ok) {
      apply(cache.data, q, { cached: true });
      try { if (PIN_CASE) state.model.caseNo = state.model.caseNo || PIN_CASE; } catch (e) { /* 무시 */ }
      return;
    }

    // 시·도 없이 도로명만 넣은 경우(예: 테헤란로 152)는 주소정보 API로 지번을 먼저 찾습니다 — 왕복을 줄입니다.
    var roadOnly = !/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/.test(q)
      && /(대로|로|길)\s*\d/.test(q);

    var first = roadOnly
      ? resolveAndLookup(q).then(function (j3) { return j3 || fetchLookup(q, 6); })
      : fetchLookup(q, 6);

    first.then(function (j) {
      if (j && j.ok) return j;
      if (j && j.ambiguous && (j.candidates || []).length) return j;
      // 사건번호 → 등록 물건의 주소로 바꿔 조회
      var cn = caseKey(q);
      if (cn && global.DIAG5 && DIAG5.findCase) {
        var item = DIAG5.findCase(cn);
        if (item && item.addr) {
          return fetchLookup(item.addr, 6).then(function (j2) {
            if (j2 && j2.ok) { j2.inputGiven = q; j2.caseNo = cn; return j2; }
            return j2;
          });
        }
      }
      if (roadOnly) return j;
      // 도로명 주소로 보이면 지번으로 다시
      return resolveAndLookup(q).then(function (j4) { return j4 || j; });
    }).then(function (j) {
      if (!j) { renderError('조회 결과가 비어 있습니다. 잠시 뒤 다시 시도해 주세요.'); return; }
      if (j.ok) { apply(j, q, {}); return; }
      if (j.ambiguous && (j.candidates || []).length) { renderCandidates(q, j); return; }
      var msg = j.reason || '이 주소는 지번으로 확인되지 않았습니다.';
      if (j.roadName) msg += ' · 도로명은 시·도와 시·군·구를 함께 적으면 정확합니다(예: 서울 강남구 테헤란로 152).';
      renderError(msg, q);
    }).catch(function (e) {
      renderError('공공데이터 조회 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요. (' + (e && e.message ? e.message : 'network') + ')', q);
    });
  }

  function caseKey(v) {
    var s = String(v || '').replace(/\s+/g, '');
    var m = s.match(/^(20\d{2})타(경|채|합|기)(\d{1,6})$/);
    return m ? m[1] + '타' + m[2] + Number(m[3]) : '';
  }

  /* ---------------------------------------------------------------- 모델 */
  function buildModel(data, q) {
    var b = data.bldg || {};
    var u = (data.unit && data.unit.ok) ? data.unit : null;
    var trades = data.trades || {};
    var order = ['apt', 'rh', 'offi'];
    var series = null, seriesKey = '';
    order.forEach(function (k) {
      var t = trades[k];
      if (!series && t && t.ok && t.count) { series = t; seriesKey = k; }
    });
    var same = null;
    order.forEach(function (k) {
      var t = trades[k];
      if (same || !t || !t.ok) return;
      if (t.sameUnit && t.sameUnit.count) same = { t: t, su: t.sameUnit, key: k };
    });
    var sameJibun = (series && series.sameJibun && series.sameJibun.count) ? series.sameJibun : null;

    var nonResi = data.marketAllowed === false || b.nonResidential === true;
    var area = (u && u.unitArea) || (same && same.su.avgArea) || null;
    var price = null, priceBasis = '', samples = 0;
    if (!nonResi) {
      if (same) { price = won(same.su.median); samples = same.su.count; priceBasis = (same.t.label || '실거래') + ' 같은 지번 ' + num(same.su.avgArea) + '㎡ ' + same.su.count + '건 중위'; }
      else if (sameJibun) { price = won(sameJibun.median); samples = sameJibun.count; priceBasis = (series.label || '실거래') + ' 같은 지번 ' + sameJibun.count + '건 중위'; }
      else if (series) { price = won(series.median); samples = series.count; priceBasis = (series.label || '실거래') + ' 동 전체 ' + series.count + '건 중위(다른 단지·평형 포함)'; }
      if (!area && price) area = (series && series.avgArea) || null;
    }
    var perPyeong = (price && area) ? Math.round(price / (area / PYEONG)) : (nonResi ? null : ((series && series.perPyeong) || null));
    var builtYear = null;
    if (b.useAprDay && String(b.useAprDay).length >= 4) builtYear = parseInt(String(b.useAprDay).slice(0, 4), 10) || null;

    var addrText = (b.roadAddr || '').trim() || (data.resolved && data.resolved.roadAddr) || (data.resolved && data.resolved.jibunAddr) || (data.geo && data.geo.jibun && data.geo.dong ? [data.geo.sido && data.geo.sido.name, data.geo.sigungu && data.geo.sigungu.name, data.geo.dong, data.geo.jibun].filter(Boolean).join(' ') : q) || q;
    var g0 = data.geo || {};
    var jibunFromGeo = (g0.hasJibun && g0.dong && g0.jibun)
      ? [g0.sido && g0.sido.name, g0.sigungu && g0.sigungu.name, g0.dong, g0.jibun].filter(Boolean).join(' ')
      : '';
    var jibunText = (data.resolved && data.resolved.jibunAddr) || jibunFromGeo || addrText;

    var recent = [];
    ['apt', 'rh', 'offi'].forEach(function (k) {
      var t = trades[k];
      if (!t || !t.ok) return;
      var list = (same && same.key === k && (same.su.recent || []).length) ? same.su.recent : ((t.sameJibun && (t.sameJibun.recent || []).length) ? t.sameJibun.recent : (t.recent || []));
      list.forEach(function (r) { recent.push(Object.assign({ kindLabel: t.label || k }, r)); });
    });
    recent = recent.filter(function (r) { return r && r.amount; })
      .sort(function (a, b2) { return String(b2.ymd || '').localeCompare(String(a.ymd || '')); }).slice(0, 10);

    var onbidSame = ((data.onbid && data.onbid.items) || []).filter(function (x) { return x && x.sameJibun; });
    var onbidPool = onbidSame.length ? onbidSame : (((data.onbid && data.onbid.items) || []).slice(0, 6));
    var seenOb = {};
    var onbidTop = onbidPool.filter(function (x) {
      var k = String((x && x.name) || '') + '|' + String((x && x.jibun) || '') + '|' + String((x && x.jibunAddr) || '');
      if (seenOb[k]) return false;
      seenOb[k] = 1;
      return true;
    }).slice(0, 3);

    var au = data.auction || null;
    var auItems = (au && au.items) || [];
    var auDetail = (au && au.detail) || (auItems.length && auItems[0] && auItems[0].gicheol ? auItems[0] : null);

    var m = {
      q: q,
      at: nowLabel(),
      data: data,
      bldg: b,
      unit: u,
      nonResi: nonResi,
      series: series, seriesKey: seriesKey, same: same, sameJibun: sameJibun,
      price: price, priceBasis: priceBasis, perPyeong: perPyeong, samples: samples,
      area: area,
      builtYear: builtYear,
      name: (b.name || (data.resolved && data.resolved.bdNm) || '').trim(),
      purps: [b.mainPurps, b.etcPurps].filter(Boolean).join(' · ') || (nonResi ? '비주거' : ''),
      purpsKind: b.purpsKind || '',
      strct: b.strct || '',
      floors: (b.grndFlrCnt || b.ugrndFlrCnt) ? ('지상 ' + (b.grndFlrCnt || '-') + '층 / 지하 ' + (b.ugrndFlrCnt || '-') + '층') : '',
      useAprDay: dateDots(b.useAprDay),
      platArea: b.platArea || 0,
      totArea: b.totArea || 0,
      bcRat: b.bcRat || 0,
      vlRat: b.vlRat || 0,
      zones: (b.zones || []).slice(0, 3),
      hhld: b.hhldCnt || 0,
      ho: b.hoCnt || 0,
      addrText: addrText,
      jibunText: jibunText,
      recent: recent,
      onbid: onbidTop,
      onbidSame: onbidSame.length > 0,
      summary: (data.summary && data.summary.lines) || [],
      sources: (data.summary && data.summary.sources) || [],
      caseNo: data.caseNo || (auDetail && auDetail.caseNo) || '',
      auction: au,
      auctionItems: auItems,
      auctionDetail: auDetail,
      inputGiven: data.inputGiven || '',
      out: {}
    };
    m.risk = riskOf(m);
    return m;
  }

  function riskOf(m) {
    var bad = [], warn = [], ok = [];
    if (m.nonResi) warn.push('비주거(업무·상업) 건물 — 주거 실거래 시세를 자동 적용하지 않았습니다.');
    if (!m.nonResi && !m.price) bad.push('이 지번·평형의 최근 실거래가 없어 시세를 확인하지 못했습니다.');
    if (m.price && m.samples <= 2) warn.push('같은 평형 표본이 ' + m.samples + '건뿐 — 시세 신뢰도가 낮습니다.');
    if (m.price && m.samples >= 3) ok.push('같은 평형 실거래 ' + m.samples + '건으로 시세 확인.');
    if (!m.unit) warn.push('건축물대장에서 해당 동·호 전유면적을 찾지 못했습니다(호수 확인).');
    if (m.unit) ok.push('건축물대장 전유면적 ' + num(m.unit.unitArea) + '㎡ 실측 확인.');
    warn.push('인수 권리·임차인·관리비 체납은 공개자료에 없어 등기부·매각물건명세서로 확인해야 합니다.');
    var level = bad.length ? 'bad' : (warn.length > 1 ? 'warn' : 'ok');
    return { level: level, bad: bad, warn: warn, ok: ok };
  }

  /* ---------------------------------------------------------------- 적용 */
  function apply(data, q, opts) {
    var m = buildModel(data, q);
    state.model = m;
    writeCache(q, data);
    saveLast(q, data);
    setStateAll('실측 완료 · ' + m.at, 'ok');
    renderAll(m);
    applyToViews(m);
    $$('[data-auction-fill]').forEach(function (b) {
      b.onclick = function () { try { applyToViews(state.model); if (app() && app().toast) app().toast('ok', '경매마당 공고값을 계산기에 넣었습니다', (state.model.auctionDetail && state.model.auctionDetail.caseNo) || ''); } catch (e) { /* 무시 */ } };
    });
    if (!opts || !opts.cached) {
      try { if (app() && app().toast) app().toast('ok', '공공데이터로 실측했습니다', (m.name || q) + ' · ' + (m.price ? '시세 ' + money(m.price) : '비주거/표본없음') + ' · 화면 계산칸을 자동으로 채웠습니다.'); } catch (e) { /* 무시 */ }
    }
  }

  function renderAll(m) {
    VIEWS.forEach(function (v) {
      var facts = document.getElementById('ah-facts-' + v.id);
      if (facts) facts.innerHTML = factsHtml(m);
      var rep = document.getElementById('ah-report-' + v.id);
      if (rep) rep.innerHTML = reportHtml(m, v.id);
      var inp = document.getElementById('ah-input-' + v.id);
      if (inp && !inp.value) inp.value = m.q;
    });
    paintToolhead();
  }

  function renderLoading() {
    VIEWS.forEach(function (v) {
      var f = document.getElementById('ah-facts-' + v.id);
      if (f) f.innerHTML = '<div class="ah-card ah-loading">🔎 건축물대장 · 국토부 실거래 · 온비드를 조회하는 중입니다…</div>';
      var r = document.getElementById('ah-report-' + v.id);
      if (r) r.innerHTML = '';      // 조회 중에 앞 주소의 1장 리포트가 남아 보이지 않게
    });
  }
  function renderError(msg, q) {
    setStateAll('조회 실패', 'bad');
    VIEWS.forEach(function (v) {
      var f = document.getElementById('ah-facts-' + v.id);
      if (f) f.innerHTML = '<div class="ah-card ah-err"><b>ℹ️ 조회 안내</b><div class="ah-err-t">' + esc(msg) + '</div>' +
        (q ? '<div class="ah-err-a"><a class="ah-chip" href="https://www.iros.go.kr/" target="_blank" rel="noopener">📑 인터넷등기소</a>' +
          '<a class="ah-chip" href="https://www.courtauction.go.kr/" target="_blank" rel="noopener">⚖️ 대법원 경매정보</a>' +
          '<a class="ah-chip" href="https://www.onbid.co.kr/" target="_blank" rel="noopener">🏛️ 온비드</a></div>' : '') + '</div>';
    });
  }
  function renderCandidates(q, j) {
    setStateAll('주소 후보 선택', 'warn');
    var items = (j.candidates || []).map(function (c) {
      return '<button type="button" class="ah-cand" data-gate="주소 조회" data-cand="' + esc(c.jibunAddr || c.roadAddr) + '"><b>' + esc(c.roadAddr || '') + '</b><span>' + esc(c.jibunAddr || '') + (c.bdNm ? ' · ' + esc(c.bdNm) : '') + '</span></button>';
    }).join('');
    VIEWS.forEach(function (v) {
      var f = document.getElementById('ah-facts-' + v.id);
      if (f) f.innerHTML = '<div class="ah-card"><b>주소 후보가 여러 개입니다</b><div class="ah-err-t">' + esc(j.reason || '') + '</div><div class="ah-cands">' + items + '</div></div>';
    });
    bindCandidates();
  }
  function bindCandidates() {
    $$('.ah-cand').forEach(function (b) {
      b.onclick = function () {
        if (!auth().isAuthorized()) { auth().gate('주소 조회'); return; }
        var addr = b.getAttribute('data-cand');
        $$('.ah-input').forEach(function (i) { i.value = addr; });
        lookup(addr);
      };
    });
  }

  /* ---------------------------------------------------------------- 실측 카드 */
  function rowsHtml(rows) {
    return rows.filter(function (r) { return r && r[1] !== '' && r[1] !== null && r[1] !== undefined && r[1] !== '—'; })
      .map(function (r) {
        var v = String(r[1]);
        var html = r[2] === true || v.charAt(0) === '<';
        return '<tr><th>' + esc(r[0]) + '</th><td>' + (html ? v : esc(v)) + '</td></tr>';
      }).join('');
  }

  function auctionCardHtml(m) {
    var au = m.auction;
    if (!au) return '';
    var files = API_BASE;
    if (au.ok === false) {
      return '<div class="ah-sub-h">⚖️ 법원경매 실시간 <span>경매마당</span></div>' +
        '<div class="ah-note">진행 중인 법원경매 물건을 찾지 못했습니다.' + (au.reason ? ' (' + esc(au.reason) + ')' : '') +
        ' 기일이 지났거나 다른 관할 법원일 수 있으니 <a href="https://www.courtauction.go.kr/" target="_blank" rel="noopener">대법원 경매정보</a>에서 확인하세요.</div>';
    }
    var d = m.auctionDetail;
    var list = (m.auctionItems || []).filter(function (x) { return x && x.productId; });
    if (!d) {
      // 상세는 아직 없고 목록 요약만 있는 경우 — 요약 카드라도 보여 줍니다.
      return '<div class="ah-sub-h">⚖️ 법원경매 실시간 <span>경매마당 · ' + list.length + '건</span></div><div class="ah-onbid-list">' +
        list.slice(0, 3).map(function (x) {
          return '<div class="ah-onbid"><b>' + esc(x.caseNo || '') + ' · ' + esc(x.court || '') + '</b><span>' + esc(x.addr || '') +
            '<br>감정 ' + money(x.appraisal) + ' → 최저 ' + money(x.low) + (typeof x.fails === 'number' && x.fails > 0 ? ' · ' + x.fails + '회 유찰' : '') +
            (x.bidDate ? ' · 기일 ' + esc(x.bidDate) : '') + '</span></div>';
        }).join('') + '</div>';
    }

    var head = '<div class="ah-card-h" style="margin-top:4px"><b>⚖️ 법원경매 실시간</b>' +
      '<span class="ah-chip">' + esc(d.court || '') + '</span><span class="ah-chip">' + esc(d.caseNo || '') + '</span>' +
      (d.kind ? '<span class="ah-chip">' + esc(d.kind) + '</span>' : '') +
      '<span class="ah-at">경매마당 · 대법원 법원경매정보</span></div>';

    var kpi = [
      ['사건번호', '<b>' + esc(d.caseNo || '') + '</b> · ' + esc(d.court || '') + (d.dept ? ' ' + esc(d.dept) : '') + (d.tel ? ' (' + esc(d.tel) + ')' : '')],
      ['감정가 → 최저가', '<b>' + money(d.appraisal) + '</b> → <b style="color:#B91C1C">' + money(d.low) + '</b>' + (d.ratio ? ' (' + d.ratio + '%)' : '')],
      ['입찰보증금', (d.deposit ? money(d.deposit) : '—') + (d.depositRate ? ' (' + d.depositRate + '%)' : '') + (d.fails > 0 ? ' · ' + d.fails + '회 유찰' : ' · 신건')],
      ['매각기일', (d.bidDate || '—') + (d.bidTime ? ' ' + esc(d.bidTime) : '')],
      ['물건·면적', (esc(d.use || '—')) + (d.landArea ? ' · 토지 ' + num(d.landArea) + '㎡' : '') + (d.bldArea ? ' · 건물 ' + num(d.bldArea) + '㎡' : '')],
      ['청구액·채권합계', (d.claim ? money(d.claim) : '—') + (d.debtTotal ? ' / ' + money(d.debtTotal) : '')],
      ['접수·개시·배당종기', [d.receivedAt, d.startedAt, d.dividendDue ? '배당종기 ' + d.dividendDue : ''].filter(Boolean).join(' · ') || '—'],
      ['주소', '<b>' + esc(d.jibunAddr || d.addr || '—') + '</b>' + (d.roadAddr ? ' <span class="ah-tiny">(' + esc(d.roadAddr) + ')</span>' : ''), true]
    ];

    var gich = (d.gicheol || []).slice(0, 6).map(function (g) {
      return '<tr><td>' + esc(g.date || '') + '</td><td>' + esc(g.kind || '') + '</td><td>' + esc(g.result || '') + '</td><td class="r">' + (g.low ? money(g.low) : '—') + '</td><td>' + esc(g.place || '') + '</td></tr>';
    }).join('');
    var giHtml = gich ? '<div class="ah-sub-h">📅 기일내역 <span>최근 ' + Math.min(6, d.gicheol.length) + '건</span></div>' +
      '<div class="ah-scroll"><table class="ah-t"><thead><tr><th>기일</th><th>종류</th><th>결과</th><th class="r">최저가</th><th>장소</th></tr></thead><tbody>' + gich + '</tbody></table></div>' : '';

    var ten = (d.tenants || []).map(function (t) {
      return '<tr><td>' + esc(t.name || '—') + '</td><td class="r">' + (t.deposit !== null && t.deposit !== undefined ? money(t.deposit) : '—') + '</td><td>' + esc(t.moveIn || '—') + '</td><td>' + esc(t.confirm || '—') + '</td><td>' + esc(t.demand || '—') + '</td></tr>';
    }).join('');
    var tenHtml = (d.tenants && d.tenants.length)
      ? '<div class="ah-sub-h">👥 임차인 현황 <span>' + d.tenants.length + '명 · 보증금·전입일·배당요구</span></div>' +
        '<div class="ah-scroll"><table class="ah-t"><thead><tr><th>임차인</th><th class="r">보증금</th><th>전입일</th><th>확정일자</th><th>배당요구</th></tr></thead><tbody>' + ten + '</tbody></table></div>' +
        '<div class="ah-note">대항력·인수 여부는 일반형 발급키에서 제공되지 않습니다 — 매각물건명세서 원문으로 확인하세요.</div>'
      : '<div class="ah-sub-h">👥 임차인 현황</div><div class="ah-note">경매마당에 등록된 임차인이 없습니다. 현황조사서·매각물건명세서로 다시 확인하세요.</div>';

    var reg = (d.registry || []).slice(0, 8).map(function (r) {
      return '<tr><td>' + esc(r.date || '') + '</td><td>' + esc(r.kind || '') + (r.gb ? ' <span class="ah-tiny">' + esc(r.gb) + '구</span>' : '') + '</td><td class="r">' + (r.amount ? money(r.amount) : '—') + '</td><td>' + esc(r.note || '') + '</td></tr>';
    }).join('');
    var regHtml = reg ? '<div class="ah-sub-h">📑 등기 요약 <span>최근 ' + Math.min(8, d.registry.length) + '건 · 열람 ' + esc(d.registrySeenAt || '—') + '</span></div>' +
      '<div class="ah-scroll"><table class="ah-t"><thead><tr><th>등기일</th><th>권리</th><th class="r">채권액</th><th>비고</th></tr></thead><tbody>' + reg + '</tbody></table></div>' +
      '<div class="ah-note">권리자 이름·권리 내용은 일반형에서 제공되지 않습니다. 세부 등기사항은 <a href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소</a>에서 발급한 등기사항전부증명서를 아래 판독기에 붙여넣으면 인수/소멸까지 판정합니다.</div>'
      : '';

    var photos = (d.photos || []).filter(function (p) { return p.url; }).slice(0, 3).map(function (p) {
      return '<a class="ah-photo" href="' + files + esc(p.url) + '" target="_blank" rel="noopener"><img src="' + files + esc(p.url) + '" alt="' + esc(p.caption || '물건 사진') + '" loading="lazy"><span>' + esc(p.caption || '물건 사진') + '</span></a>';
    }).join('');
    var photoHtml = photos ? '<div class="ah-sub-h">🖼️ 법원 물건 사진 <span>' + (d.photos || []).length + '장</span></div><div class="ah-photos">' + photos + '</div>' : '';

    var docs = (d.docs || []).slice(0, 4).map(function (x) {
      return '<a class="ah-chip" href="' + files + '/madangs/file?u=' + encodeURIComponent(x.url) + '" target="_blank" rel="noopener">📄 ' + esc(x.kind) + (x.date ? ' · ' + esc(x.date) : '') + '</a>';
    }).join('');
    var docHtml = docs ? '<div class="ah-sub-h">📄 원문 서류</div><div class="ah-docs">' + docs + '</div>' : '';

    var multi = list.length > 1
      ? '<div class="ah-note">같은 주소에 진행 물건이 ' + list.length + '건 있습니다 — ' + list.map(function (x) { return esc(x.caseNo || '') + ' ' + esc(x.use || ''); }).join(' · ') + '</div>'
      : '';
    var acts = '<div class="ah-acts"><button type="button" class="ah-chip" data-auction-fill="1">⚖️ 경매·배당 계산기에 이 값 넣기</button>' +
      '<a class="ah-chip" href="https://www.courtauction.go.kr/" target="_blank" rel="noopener">대법원 경매정보</a>' +
      '<a class="ah-chip" href="https://www.iros.go.kr/" target="_blank" rel="noopener">📑 인터넷등기소</a></div>';

    return head +
      '<div class="ah-cols"><table class="ah-t"><tbody>' + rowsHtml(kpi) + '</tbody></table></div>' +
      giHtml + tenHtml + regHtml + photoHtml + docHtml + multi + acts +
      '<div class="ah-note">출처: 경매마당 API · 대법원 법원경매정보 (기준 ' + esc(m.at) + '). 기일 전 변경·취하가 있을 수 있으니 입찰 전 법원 공고를 다시 확인하세요.</div>';
  }

  function factsHtml(m) {
    var b = m.bldg || {};
    var basic = [
      ['건물명', m.name || '(건축물대장에 이름 없음)'],
      ['주용도', m.purps || '—'],
      ['도로명주소', b.roadAddr || (m.data.resolved && m.data.resolved.roadAddr) || '—'],
      ['지번', m.jibunText],
      ['전유면적', m.unit ? (num(m.unit.unitArea) + '㎡ · ' + [m.unit.unitBldNm, m.unit.dongNm, m.unit.hoNm].filter(Boolean).join(' ')) : '—'],
      ['연면적', m.totArea ? num(m.totArea) + '㎡' : '—'],
      ['대지면적', m.platArea ? num(m.platArea) + '㎡' : '—'],
      ['건폐율 / 용적률', (m.bcRat || m.vlRat) ? (num(m.bcRat) + '% / ' + num(m.vlRat) + '%') : '—'],
      ['층수', m.floors || '—'],
      ['사용승인일', m.useAprDay || '—'],
      ['구조', m.strct || '—'],
      ['용도지역', (m.zones || []).join(' · ') || '—'],
      ['세대수 / 호수', [(m.hhld ? m.hhld + '세대' : ''), (m.ho ? m.ho + '호' : '')].filter(Boolean).join(' / ') || '—']
    ];
    var priceRows = m.nonResi
      ? [['시세 적용', '<span style="color:#B45309;font-weight:800">비주거 건물 — 주거 실거래 시세를 자동 대입하지 않았습니다</span>'],
        ['접근 방법', '수익환원(임대수익 ÷ 환원이율) 또는 토지·건물 기준으로 직접 입력']]
      : [
        ['시세(중위)', m.price ? '<b>' + money(m.price) + '</b>' : '—'],
        ['근거', m.priceBasis || '최근 6개월 실거래 없음'],
        ['전용 ㎡당', (m.price && m.area) ? num(Math.round(m.price / m.area)) + '원' : '—'],
        ['평당 단가', m.perPyeong ? num(m.perPyeong) + '원' : '—'],
        ['최근 범위', (m.same && m.same.su) ? (money(m.same.su.min) + ' ~ ' + money(m.same.su.max)) : ((m.series && m.series.min) ? (money(m.series.min) + ' ~ ' + money(m.series.max)) : '—')]
      ];

    var trades = m.nonResi
      ? '<div class="ah-sub-h">📊 국토부 실거래</div><div class="ah-note">비주거(업무·상업) 건물은 주거 실거래를 표시하지 않습니다 — 주거/상업 오매칭을 막기 위해서입니다. 인근 오피스텔·상가 시세는 중개소 호가로 확인하세요.</div>'
      : (m.recent.length ? ('<div class="ah-sub-h">📊 국토부 최근 실거래 <span>' + m.recent.length + '건</span></div>' +
        '<div class="ah-scroll"><table class="ah-t ah-trades"><thead><tr><th>거래일</th><th>단지·동</th><th>전용</th><th>층</th><th class="r">거래금액</th></tr></thead><tbody>' +
        m.recent.map(function (r) {
          return '<tr><td>' + esc(r.ymd || '') + '</td><td>' + esc(r.name || '') + '</td><td>' + num(r.area) + '㎡</td><td>' + esc(r.floor || '-') + '</td><td class="r"><b>' + money(r.amount) + '</b></td></tr>';
        }).join('') + '</tbody></table></div>') : '<div class="ah-sub-h">📊 국토부 최근 실거래</div><div class="ah-note">이 지번의 최근 6개월 실거래 신고가 없습니다.</div>');

    var onbid = (m.onbid && m.onbid.length)
      ? '<div class="ah-sub-h">🏛️ 온비드 공매 <span>' + (m.onbidSame ? '같은 지번' : '인근 참고') + '</span></div><div class="ah-onbid-list">' +
        m.onbid.slice(0, 3).map(function (x) {
          return '<div class="ah-onbid"><b>' + esc(x.name || '물건') + '</b><span>감정 ' + money(x.appraisal) + (x.round ? ' · ' + x.round + '회차' : '') + ((typeof x.fails === 'number' && x.fails > 0) ? ' · ' + x.fails + '회 유찰' : '') + (x.closeDate ? ' · 마감 ' + esc(x.closeDate) : '') + '</span></div>';
        }).join('') + '</div>'
      : '<div class="ah-sub-h">🏛️ 온비드 공매</div><div class="ah-note">이 일대에 입찰 중인 온비드 공매 물건이 없습니다.</div>';

    var risk = '<div class="ah-risk ' + m.risk.level + '"><b>' + (m.risk.level === 'ok' ? '✅ 리스크 양호' : m.risk.level === 'warn' ? '⚠️ 확인 필요' : '⛔ 주의') + '</b>' +
      m.risk.ok.concat(m.risk.warn, m.risk.bad).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';

    return '<div class="ah-card">' +
      '<div class="ah-card-h"><b>🏢 국가 공부 실측</b><span class="ah-chip">건축물대장</span><span class="ah-chip">국토부 실거래</span><span class="ah-chip">온비드</span><span class="ah-at">' + esc(m.at) + ' 조회</span></div>' +
      '<div class="ah-cols"><table class="ah-t"><tbody>' + rowsHtml(basic) + '</tbody></table>' +
      '<table class="ah-t"><tbody>' + rowsHtml(priceRows) + '</tbody></table></div>' +
      auctionCardHtml(m) +
      trades + onbid + risk +
      '<div class="ah-src">출처: ' + esc((m.sources || []).slice(0, 4).join(' · ') || '국토교통부 건축물대장(건축HUB) · 실거래가 · 온비드') + '</div>' +
      '<div class="ah-note">※ 건축물대장·실거래는 국가 공부입니다. 채권·임차인·인수 권리는 등기부·매각물건명세서로 따로 확인해야 합니다.</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------- 1장 요약 */
  function reportHtml(m, view) {
    var o = m.out[view] || null;
    var rows = [];
    rows.push(['주소', m.addrText + (m.name ? ' (' + m.name + ')' : '')]);
    if (m.caseNo) rows.push(['사건번호', m.caseNo]);
    rows.push(['용도·구조', (m.purps || '—') + (m.strct ? ' · ' + m.strct : '')]);
    rows.push(['면적', (m.area ? '전유 ' + num(m.area) + '㎡ (' + num(m.area / PYEONG, 1) + '평)' : '—') + (m.totArea ? ' · 연면적 ' + num(m.totArea) + '㎡' : '')]);
    rows.push(['층·사용승인', [m.floors, m.useAprDay].filter(Boolean).join(' · ') || '—']);
    rows.push(['실측 시세', m.nonResi ? '비주거 — 주거 실거래 미적용' : (m.price ? money(m.price) + ' (' + (m.priceBasis || '') + ')' : '실거래 없음')]);
    rows.push(['평당 단가', m.perPyeong ? num(m.perPyeong) + '원' : '—']);

    var outRows = (o && o.rows) ? o.rows : [];
    var riskRows = (o && o.checks) ? o.checks : defaultChecks(m);

    return '<div class="ah-sheet" id="ah-sheet-' + view + '">' +
      '<div class="ah-sheet-h"><div><b>📄 1장 핵심 요약 리포트</b><span class="ah-sheet-v">' + esc(VIEW_LABEL[view] || '') + '</span></div>' +
      '<button type="button" class="ah-print" data-gate="A4 1장 요약 인쇄" data-print="' + view + '">🖨️ A4 1장 요약 인쇄</button></div>' +
      '<div class="ah-sheet-meta">' + esc(m.at) + ' 조회 · LLANO RE:NPL Pro · 공공데이터(건축물대장·실거래·온비드) 실측</div>' +
      '<table class="ah-t ah-sheet-t"><tbody>' + rowsHtml(rows) + '</tbody></table>' +
      (outRows.length ? '<div class="ah-sheet-sec">핵심 분석 수치</div><table class="ah-t ah-sheet-t"><tbody>' + rowsHtml(outRows) + '</tbody></table>' : '') +
      '<div class="ah-sheet-sec">리스크 판정 — <span class="ah-badge ' + m.risk.level + '">' + (m.risk.level === 'ok' ? '양호' : m.risk.level === 'warn' ? '확인 필요' : '주의') + '</span></div>' +
      '<ul class="ah-sheet-ul">' + m.risk.ok.concat(m.risk.warn, m.risk.bad).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<div class="ah-sheet-sec">필수 체크</div><ol class="ah-sheet-ol">' + riskRows.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' +
      '<div class="ah-sheet-foot">※ 이 리포트는 공개 공공데이터 + 화면 입력값으로 계산한 <b>추정치</b>입니다. 등기부·매각물건명세서·현장 확인 전에는 확정으로 보지 마세요.</div>' +
      '</div>';
  }

  function defaultChecks(m) {
    var c = ['인터넷등기소에서 등기사항전부증명서(말소사항 포함) 발급해 인수 권리 확인'];
    if (m.caseNo) c.push('법원 매각물건명세서·현황조사서로 임차인·보증금·점유 상태 확인');
    else c.push('등기부 갑구·을구로 근저당·가압류·임차권등기 확인');
    c.push('관리비·상하수도·전기 체납 확인(미납 시 낙찰자 부담 가능)');
    c.push('현장 확인 — 층·향·누수·소음·주차·엘리베이터');
    c.push('취득세·등기비용·대출 한도와 자금 일정 확인');
    return c;
  }

  /* ---------------------------------------------------------------- 화면별 자동 채우기 */
  function applyToViews(m) {
    var R = app();
    if (!R) return;
    var prop = matchProp(m.q);
    m.prop = prop;

    each('npl', function () { return fillNpl(m, R, prop); });
    each('auction', function () { return fillAuction(m, R, prop); });
    each('rights', function () { return fillRights(m, R, prop); });
    each('market', function () { return fillMarket(m, R, prop); });
    each('permit', function () { return fillPermit(m, R, prop); });
    each('valuation', function () { return fillValuation(m, R, prop); });
    each('loans', function () { return fillLoans(m, R, prop); });
    each('calc5', function () { return fillCalc5(m, R, prop); });

    renderAll(m);   // 각 화면 리포트에 방금 계산한 수치를 다시 반영
  }

  function each(view, fn) {
    try {
      var r = fn();
      if (r) state.model.out[view] = r;
    } catch (e) {
      if (global.console) console.warn('[LLANO addr ' + view + ']', e);
    }
  }

  function matchProp(q) {
    var R = app();
    try {
      if (R && R.RE && R.RE.matchPropertyByAddress) {
        var res = R.RE.matchPropertyByAddress(q, (R.state && R.state.properties) || []);
        if (res && res.ok && res.match && res.match.property) return res.match.property;
      }
    } catch (e) { /* 무시 */ }
    return null;
  }

  function assetTypeOf(m) {
    var p = m.purps || '';
    if (/오피스텔/.test(p)) return m.nonResi ? 'officetel' : 'officetel';
    if (/업무|상업|근린|판매|숙박/.test(p) || m.nonResi) return 'officetel';
    if (/공동주택|아파트|주택|다세대|연립/.test(p)) return 'apartment';
    if (/토지|대지|임야|전|답/.test(p)) return 'land';
    return 'apartment';
  }

  function estimateBanner(title, m, extra) {
    return '<div class="ah-est"><b>📐 ' + esc(title) + ' 자동 채움</b>' +
      '<span>건축물대장·실거래 실측값으로 계산칸을 채웠습니다. 채권·감정가처럼 공개되지 않은 값은 <b>추정</b>이며, 실제 서류 값으로 고치면 바로 다시 계산됩니다.</span>' +
      (extra ? '<span class="ah-est-x">' + esc(extra) + '</span>' : '') + '</div>';
  }

  // ---- NPL 수익
  function fillNpl(m, R, prop) {
    var box = document.getElementById('npl-result');
    if (prop && prop.nplParams) {
      R.setForm('npl', prop.nplParams);
      R.runNpl();
      var res0 = global.RE.simulateNpl(prop.nplParams);
      return nplRows(res0, '물건함 등록 채권값');
    }
    if (!m.price) {
      // 시세가 없으면 예전 예시값이 이 주소의 결과처럼 보이지 않게 입력칸도 비웁니다.
      R.setForm('npl', { principal: '', maxClaim: '', collateralValue: '', purchasePrice: '', seniorDebt: '' });
      if (box) box.innerHTML = estimateBanner('NPL 수익', m, '비주거/시세 없음 — 채권 정보를 직접 입력해 주세요.') +
        '<div class="card card-pad"><b>이 주소는 주거 실거래 시세가 없어 자동 계산을 하지 않았습니다.</b>' +
        '<p class="small muted" style="margin-top:6px">채권원금·채권최고액·담보 시세를 실제 론세일 자료로 넣고 [수익률 계산]을 누르면 바로 계산됩니다. ' +
        '비주거(업무·상업) 건물은 임대수익 ÷ 환원이율로 수익가치를 먼저 잡으세요.</p></div>';
      return { rows: [['자동 계산', '시세 없음 — 직접 입력 필요']] };
    }
    var S = m.price;
    var appraisal = roundMan(S);
    var maxClaim = roundMan(appraisal * 0.8);
    var principal = roundMan(maxClaim / 1.2);
    var purchase = roundMan(principal * 0.7);
    var params = {
      principal: principal, maxClaim: maxClaim, overdueRate: 18, overdueMonths: 12,
      collateralValue: appraisal, seniorDebt: 0, purchasePrice: purchase,
      bidRate: 72, holdingMonths: 10, resaleDiscount: 5,
      dueDiligenceCost: 3000000, transferCost: roundMan(principal * 0.005), evictionCost: 5000000,
      assetType: assetTypeOf(m), residential: !m.nonResi, houses: 1
    };
    R.setForm('npl', params);
    R.runNpl();
    if (box) box.insertAdjacentHTML('afterbegin', estimateBanner('NPL 수익', m, '채권최고액 = 시세 × 80% · 채권원금 = 채권최고액 ÷ 1.2 · 매입가 = 채권원금 × 70%'));
    return nplRows(global.RE.simulateNpl(params), '추정 채권값');
  }

  function nplRows(res, label) {
    return {
      rows: [
        ['채권원금·최고액', money(res.principal) + ' / ' + money(res.maxClaim) + ' (' + label + ')'],
        ['담보 시세', money(res.collateralValue)],
        ['매입가(할인)', money(res.purchasePrice) + ' (' + pct(res.discountRate * 100, 1) + ' 할인)'],
        ['예상 회수액·회수율', money(res.recovery) + ' · ' + pct(res.recoveryRate * 100, 1)],
        ['배당투자 ROI', pct(res.dividend.roi * 100, 1) + ' (투입 ' + money(res.dividend.investment) + ')'],
        ['직접낙찰 ROI', pct(res.direct.roi * 100, 1) + ' (투입 ' + money(res.direct.investment) + ')'],
        ['판정', res.verdict.summary + ' · 담보LTV ' + pct(res.ltv * 100, 1)]
      ],
      checks: ['채권계산서(원금·약정이자·지연손해금) 원문 확인', '선순위 채권·임차인 보증금과 배당 순위 확인',
        '말소기준권리 기준 인수 권리 확인', '등기부·매각물건명세서로 담보 취득 가능 여부 확인']
    };
  }

  // ---- 경매·배당
  function fillAuction(m, R, prop) {
    var box = document.getElementById('auction-result');
    var ad = m.auctionDetail;
    if (ad) {
      // 경매마당 실시간 공고값(감정가·최저가·유찰)을 그대로 계산기에 넣습니다.
      var ltvBase = ad.depositRate && ad.depositRate >= 20 ? 'bid' : 'bid';
      var params = {
        appraisal: ad.appraisal, failCount: ad.fails, failRate: 0.3,
        bidPrice: ad.low, ltvRate: 60, ltvBase: ltvBase,
        assetType: assetTypeOf(m), residential: !m.nonResi, houses: 1,
        evictionCost: 5000000, otherCost: roundMan(ad.low * 0.014),
        marketValue: m.price || ad.appraisal, resaleDiscount: 5, months: 8,
        depositRate: ad.depositRate || 10
      };
      if (global.RE && global.RE.simulateAuction) {
        try {
          R.setForm('auction', params);
          if (R.state) R.state.auctionPropId = null;
          var linked = document.getElementById('auction-linked');
          if (linked) linked.textContent = '경매마당 실시간 공고값';
          R.runAuction();
          if (box) {
            box.innerHTML = estimateBanner('경매·배당', m,
              (ad.caseNo || '') + ' · ' + (ad.court || '') + ' · ' + (ad.fails > 0 ? ad.fails + '회 유찰' : '신건') +
              (ad.depositRate ? ' · 입찰보증금 ' + ad.depositRate + '%' : '')) +
              (box.innerHTML || '');
          }
          return auctionRows(global.RE.simulateAuction(params), (ad.caseNo ? ad.caseNo + ' 공고값' : '경매마당 공고값'), null);
        } catch (e) { /* 계산기가 없으면 일반 흐름으로 */ }
      }
    }
    if (prop && prop.auctionParams) {
      R.setForm('auction', prop.auctionParams);
      if (R.state) R.state.auctionPropId = prop.id;
      var sel = document.getElementById('auction-prop');
      if (sel) sel.value = prop.id;
      R.runAuction();
      var resP = global.RE.simulateAuction(prop.auctionParams);
      return auctionRows(resP, prop.caseNo ? (prop.caseNo + ' 실제 공고값') : '물건함 값', prop);
    }
    if (!m.price) {
      R.setForm('auction', { appraisal: '', bidPrice: '', marketValue: '' });
      var linked0 = document.getElementById('auction-linked');
      if (linked0) linked0.textContent = '주소 실측(시세 없음)';
      if (box) box.innerHTML = estimateBanner('경매·배당', m, '비주거/시세 없음 — 감정가·입찰가를 직접 입력해 주세요.') +
        '<div class="card card-pad"><b>주거 실거래 시세가 없어 자동 계산을 하지 않았습니다.</b>' +
        '<p class="small muted" style="margin-top:6px">법원 감정가·유찰 횟수를 넣고 [낙찰·배당 계산]을 누르면 실투자금·순이익이 바로 계산됩니다.</p></div>';
      return { rows: [['자동 계산', '시세 없음 — 직접 입력 필요']] };
    }
    var S = m.price;
    var params = {
      appraisal: roundMan(S), failCount: 0, failRate: 0.2, bidPrice: roundMan(S * 0.7),
      ltvRate: 60, ltvBase: 'bid', assetType: assetTypeOf(m), residential: !m.nonResi, houses: 1,
      evictionCost: 5000000, otherCost: roundMan(S * 0.7 * 0.014), marketValue: roundMan(S),
      resaleDiscount: 5, months: 8
    };
    R.setForm('auction', params);
    if (R.state) R.state.auctionPropId = null;
    var linked = document.getElementById('auction-linked');
    if (linked) linked.textContent = '주소 실측(추정)';
    R.runAuction();
    if (box) box.insertAdjacentHTML('afterbegin', estimateBanner('경매·배당', m, '감정가 = 실거래 시세 · 입찰가 = 감정가 70% 가정 · 최저가·유찰은 법원 공고로 확인'));
    return auctionRows(global.RE.simulateAuction(params), '추정 감정가', null);
  }

  function auctionRows(res, label, prop) {
    return {
      rows: [
        ['감정가·최저가', money(res.lowest) + ' (' + label + ')'],
        ['입찰가·낙찰가율', money(res.bidPrice) + ' · ' + pct(res.bidRate * 100, 1)],
        ['대출·실투자금', money(res.loan) + ' / ' + money(res.equity)],
        ['취득세·등기·명도', money(res.tax.tax) + ' · ' + money(res.registration) + ' · ' + money(res.eviction)],
        ['예상 매도가(95%)', money(res.expectedSale)],
        ['예상 순수익', money(res.profit) + ' (수익률 ' + pct(res.roi * 100, 1) + ')'],
        ['판정', (res.profit >= 0 ? '수익 구간' : '손실 구간') + (prop && prop.bidDate ? ' · 매각기일 ' + prop.bidDate : '')]
      ],
      checks: ['법원 매각물건명세서·현황조사서로 인수 권리·임차인 확인', '유찰 횟수·최저매각가율 원문 확인(기일 전 변동)',
        '명도 비용·기간(점유자 유무) 확인', '관리비 체납·선순위 임차인 보증금 확인', '대출 실행 일정과 입찰보증금 준비']
    };
  }

  // ---- 권리분석
  function fillRights(m, R, prop) {
    var card = document.getElementById('rights-addr-card');
    if (card) {
      var sb = card.querySelector('.search-box');
      if (sb) sb.style.display = 'none';
    }
    var inp = document.getElementById('rights-addr');
    if (inp) inp.value = m.q;
    try { R.lookupAddress(m.data); } catch (e) { /* 무시 */ }
    var rows = [
      ['실측', (m.unit ? '전유 ' + num(m.unit.unitArea) + '㎡' : '전유면적 미확인') + ' · ' + (m.purps || '용도 미상')],
      ['등기부 판정', prop && prop.registryText ? '물건함 등기부로 판정 완료' : '등기부 원문 입력 필요(인수/소멸 미판정)'],
      ['인수 위험', '공개자료만으로는 확정 불가 — 말소기준권리·임차인 원문 확인']
    ];
    var ad = m.auctionDetail;
    // 경매마당 임차인 현황 → 왼쪽 임차인 칸(보증금·전입일·확정일자)에 넣어 대항력 판정을 이어 갑니다.
    if (ad && ad.tenants && ad.tenants.length) {
      var t0 = null;
      ad.tenants.forEach(function (t) {
        if (!t0 && (Number(t.deposit) > 0 || t.moveIn)) t0 = t;
      });
      if (t0) {
        try {
          R.setForm('tenant', {
            deposit: Number(t0.deposit) > 0 ? t0.deposit : '',
            moveIn: t0.moveIn || '',
            confirmDate: t0.confirm || ''
          });
        } catch (e) { /* 무시 */ }
      }
    }
    if (ad) {
      rows.push(['경매 사건', (ad.caseNo || '') + ' · ' + (ad.court || '') + (ad.fails > 0 ? ' · ' + ad.fails + '회 유찰' : ' · 신건')]);
      rows.push(['감정가 → 최저가', money(ad.appraisal) + ' → ' + money(ad.low) + (ad.ratio ? ' (' + ad.ratio + '%)' : '')]);
      rows.push(['임차인', (ad.tenants || []).length ? ad.tenants.length + '명 — 보증금·전입일은 왼쪽 카드 참고' : '등록된 임차인 없음(공개분)']);
      rows.push(['등기 요약', (ad.registry || []).length ? ad.registry.length + '건 — 말소기준·근저당 순위를 원문 확인' : '—']);
    }
    return {
      rows: rows,
      checks: ['인터넷등기소 등기사항전부증명서(말소사항 포함) 발급', '말소기준권리(가장 빠른 근저당·가압류) 확인',
        '임차인 전입일·확정일자·배당요구 여부 확인', '지상권·법정지상권·유치권 신고 여부 확인', '매각물건명세서와 등기부 대조']
    };
  }

  // ---- 시세·투자성
  function fillMarket(m, R, prop) {
    var box = document.getElementById('market-result');
    if (prop && prop.marketParams) {
      R.state.marketKind = 'apartment'; R.renderMarketForm && R.renderMarketForm();
      setMarketFields('apartment', prop.marketParams);
      R.runMarket();
      var r0 = global.RE.analyzeApartment(prop.marketParams);
      return marketRows(r0, m, '물건함 값');
    }
    if (m.nonResi) {
      setMarketFields('apartment', { price: '', jeonse: '', exclusiveArea: m.area || '', landSharePyeong: '', landPricePerSqm: '', far: m.vlRat || '', builtYear: m.builtYear || '', stationDistance: '', deposit: '', monthlyRent: '', loanAmount: '' });
      if (R.state) R.state.marketKind = 'apartment';
      if (box) box.innerHTML = nonResiMarketCard(m);
      return { rows: [['판정', '비주거 — 수익환원/토지·건물 기준 필요'], ['연면적', m.totArea ? num(m.totArea) + '㎡' : '—'], ['용도지역', (m.zones || []).join(' · ') || '—']] };
    }
    if (!m.price) {
      if (box) box.innerHTML = estimateBanner('시세·투자성', m, '실거래 없음') + '<div class="card card-pad"><b>이 지번의 최근 실거래가 없어 시세를 만들지 않았습니다.</b>' +
        '<p class="small muted" style="margin-top:6px">인근 단지·중개소 호가로 매매가를 넣고 [투자성 분석]을 눌러 주세요.</p></div>';
      return { rows: [['판정', '실거래 없음 — 호가로 직접 입력']] };
    }
    var params = {
      price: roundMan(m.price), jeonse: '', exclusiveArea: m.area || '', landSharePyeong: '', landPricePerSqm: '',
      far: m.vlRat || '', builtYear: m.builtYear || '', stationDistance: '', deposit: m.rentDeposit || '', monthlyRent: m.rentMonthly || '', loanAmount: ''
    };
    if (R.state) R.state.marketKind = 'apartment';
    R.renderMarketForm && R.renderMarketForm();
    setMarketFields('apartment', params);
    // 전세가·월세는 공개데이터에 없습니다 — 없는 값을 5단계 점수에 섞으면 '회피' 같은 그릇된 판정이 나옵니다.
    //   그래서 주소 실측값만으로 '저평가·투자성 판정'을 따로 내고, 5단계 의견은 전세가를 넣었을 때만 계산합니다.
    if (box) box.innerHTML = marketEstimateCard(m);
    return marketRows(null, m, '실거래 중위');
  }

  // 비주거(업무·상업) — 주거 실거래 오매칭을 막고 수익환원·토지/건물 기준을 안내합니다.
  function nonResiMarketCard(m) {
    return estimateBanner('시세·투자성', m, '비주거 건물 — 주거 실거래 오매칭 차단') +
      '<div class="card card-pad"><b>🏢 상업·업무용(비주거) 건물입니다.</b>' +
      '<p class="small muted" style="margin-top:6px">주거 실거래가와 값 체계가 달라 시세를 자동 대입하지 않았습니다. ' +
      '임대수익 ÷ 환원이율(수익환원법) 또는 토지·건물 기준으로 평가하세요.</p>' +
      '<div class="ah-facts-mini">' + rowsHtml([
        ['연면적', m.totArea ? num(m.totArea) + '㎡' : '—'],
        ['대지면적', m.platArea ? num(m.platArea) + '㎡' : '—'],
        ['용적률', m.vlRat ? num(m.vlRat) + '%' : '—'],
        ['용도지역', (m.zones || []).join(' · ') || '—'],
        ['사용승인', m.useAprDay]
      ]) + '</div></div>';
  }

  // 전세가가 비어 있는지 — 비어 있으면 5단계 점수는 의미가 없습니다.
  function marketNoJeonse() {
    var m = state.model;
    if (!m) return false;
    if (m.nonResi) return true;
    var je = document.querySelector('#view-market [data-market-panel="apartment"] [data-field="jeonse"]');
    if (!je) return false;
    return !String(je.value || '').replace(/[^\d]/g, '');
  }

  function marketEstimate(pressed) {
    var m = state.model;
    var box = document.getElementById('market-result');
    if (!m || !box) return;
    box.innerHTML = m.nonResi ? nonResiMarketCard(m) : marketEstimateCard(m);
    if (pressed) {
      try { app().toast('ok', '전세가가 비어 있습니다', '전세가·월세를 넣으면 전세가율·갭·5단계 의견까지 계산합니다.'); } catch (e) { /* 무시 */ }
    }
  }

  // 실거래 실측값만으로 내는 저평가·투자성 판정 (전세가 미입력 상태의 기본 화면)
  function marketEstimateCard(m) {
    var p = m.price;
    var max = (m.same && m.same.su && m.same.su.max) || (m.series && m.series.max) || null;
    var min = (m.same && m.same.su && m.same.su.min) || (m.series && m.series.min) || null;
    var bid = roundMan(p * 0.7);
    var disc = p ? (1 - bid / p) : 0;
    var level = 'warn', label = '확인 필요', why = [];
    if (m.samples >= 3 && max) {
      level = 'ok'; label = '시세 확인 · 입찰가 70% 기준 -30%';
      why.push('같은 평형 실거래 ' + m.samples + '건으로 중위 ' + money(p) + '을 확인했습니다.');
      why.push('최근 범위 ' + money(min) + ' ~ ' + money(max) + ' — 이 범위 아래로 들어가면 저평가입니다.');
      why.push('입찰가를 시세의 70%(' + money(bid) + ')로 잡으면 시세 대비 ' + pct(disc * 100, 1) + ' 낮습니다.');
    } else {
      why.push('같은 평형 표본이 ' + (m.samples || 0) + '건뿐이라 시세 신뢰도가 낮습니다.');
      why.push('인근 단지·중개소 호가로 매매가를 대조해 주세요.');
    }
    why.push('전세가·월세·대지지분은 공개데이터에 없어 비워 두었습니다 — 넣고 [투자성 분석]을 누르면 전세가율·갭·5단계 의견까지 계산됩니다.');
    return '<div class="ah-card" style="margin-bottom:12px">' +
      '<div class="ah-card-h"><b>📐 실거래 기준 저평가·투자성 판정</b>' +
      '<span class="ah-badge ' + level + '">' + esc(label) + '</span><span class="ah-at">' + esc(m.priceBasis || '') + '</span></div>' +
      '<div class="ah-cols"><table class="ah-t"><tbody>' + rowsHtml([
        ['실측 시세(중위)', '<b>' + money(p) + '</b>'],
        ['최근 범위', (min && max) ? money(min) + ' ~ ' + money(max) : '—'],
        ['전용 ㎡당', (m.price && m.area) ? num(Math.round(p / m.area)) + '원' : '—'],
        ['평당 단가', m.perPyeong ? num(m.perPyeong) + '원' : '—']
      ]) + '</tbody></table><table class="ah-t"><tbody>' + rowsHtml([
        ['입찰가 70% 가정', '<b>' + money(bid) + '</b>'],
        ['시세 대비', pct(disc * 100, 1) + ' 낮음'],
        ['감정가 80% 가정', money(roundMan(p * 0.8))],
        ['예상 매도가(95%)', money(roundMan(p * 0.95))]
      ]) + '</tbody></table></div>' +
      '<div class="ah-risk ' + level + '">' + why.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
      '</div>';
  }

  function marketRows(res, m, label) {
    var maxV = (m && m.same && m.same.su && m.same.su.max) || (m && m.series && m.series.max) || null;
    if (!res) {
      return {
        rows: [
          ['시세(매매가)', money(m.price) + ' (' + label + ')'],
          ['평당 단가', m.perPyeong ? num(m.perPyeong) + '원' : '—'],
          ['최근 범위', maxV ? money((m.same && m.same.su && m.same.su.min) || (m.series && m.series.min)) + ' ~ ' + money(maxV) : '—'],
          ['입찰가 70% 가정', money(roundMan(m.price * 0.7)) + ' · 시세 대비 -30%'],
          ['전세가율·갭', '전세가 미입력 — 넣으면 바로 계산'],
          ['5단계 의견', '전세가·월세를 넣고 [투자성 분석]을 누르면 계산됩니다']
        ],
        checks: ['같은 단지·같은 평형 실거래로 호가 검증', '전세가·월세 시세를 중개소에서 확인',
          '대지지분·용적률로 재건축 가치 확인', '층·향·수리 상태에 따른 감액 반영', '보유세·취득세·중개보수 포함 수익률 재계산']
      };
    }
    return {
      rows: [
        ['시세(매매가)', money(res.price) + ' (' + label + ')'],
        ['평당 단가', res.pricePerPyeong ? num(res.pricePerPyeong) + '원' : '—'],
        ['전세가율·갭', (res.jeonseRatio ? pct(res.jeonseRatio * 100, 1) : '전세가 미입력') + (res.jeonse ? ' · ' + money(res.gap) : '')],
        ['월세 수익률', res.rentYield ? pct(res.rentYield * 100, 2) : '—'],
        ['5단계 의견', res.opinion.label + ' (' + res.opinion.score + '점)' + (res.jeonse ? '' : ' · 전세가 미입력 참고치')],
        ['저평가 판정', m && m.price ? (m.priceBasis || '') : '실거래 없음'],
        ['연간 순임대수익', res.netRentAnnual ? money(res.netRentAnnual) : '—']
      ],
      checks: ['같은 단지·같은 평형 실거래로 호가 검증', '전세가·월세 시세를 중개소에서 확인',
        '대지지분·용적률로 재건축 가치 확인', '층·향·수리 상태에 따른 감액 반영', '보유세·취득세·중개보수 포함 수익률 재계산']
    };
  }

  function setMarketFields(panel, values) {
    var root = document.querySelector('#view-market [data-market-panel="' + panel + '"]');
    if (!root) return;
    $$('[data-field]', root).forEach(function (el) {
      var k = el.dataset.field;
      if (!(k in values)) return;
      var v = values[k];
      if (v === '' || v === null || v === undefined) { el.value = ''; return; }
      if (el.hasAttribute('data-money')) el.value = won(v) ? won(v).toLocaleString('ko-KR') : '';
      else el.value = String(v);
    });
  }

  // ---- 개발·인허가
  function fillPermit(m, R, prop) {
    var P = global.REP && global.REP.Permit;
    if (!P || !P.state) return null;
    var inp = P.state.input;
    inp.address = m.addrText || m.q;
    // 대지면적·용도지역은 건축물대장에 있을 때만 채우고, 없으면 비웁니다(예전 값이 새 주소에 붙지 않게).
    if (m.platArea) { inp.area = String(Math.round(m.platArea * 100) / 100); inp.unit = 'sqm'; } else { inp.area = ''; inp.unit = 'sqm'; }
    var zones = m.zones || [];
    var zoneKey = null;
    zones.forEach(function (z) {
      if (!zoneKey && P.ZONES && P.ZONES[z]) zoneKey = z;
    });
    var zoneKnown = !!zoneKey;
    if (zoneKnown) inp.zone = zoneKey;
    try {
      var keys = Object.keys(P.SECTORS || {});
      var pick = null;
      if (/공동주택|아파트/.test(m.purps || '')) pick = keys.filter(function (k) { return /apart|house/.test(k); })[0] || null;
      else if (/업무|상업|근린/.test(m.purps || '')) pick = keys.filter(function (k) { return /neigh|office|commerce/.test(k); })[0] || null;
      if (pick) inp.sector = pick;
    } catch (e) { /* 무시 */ }
    try { if (P.LS && P.LS.set) P.LS.set('permitInput', inp); } catch (e) { /* 무시 */ }
    if (!zoneKnown || !inp.area) {
      P.state.result = null;
      try { global.REP.views.permit(); } catch (e) { /* 무시 */ }
      var app = document.getElementById('pm-app');
      var note = '<div class="ah-est" style="margin:12px 0 0"><b>📐 개발·인허가 자동 채움</b>' +
        '<span>건축물대장에서 <b>' + (inp.area ? '대지면적 ' + num(inp.area) + '㎡' : '대지면적') + '</b>' +
        (zoneKnown ? ' · <b>' + esc(inp.zone) + '</b>' : '') + ' 을 확인했습니다. ' +
        (zoneKnown ? '' : '용도지역이 건축물대장에 없어 ') + (!inp.area ? '대지면적이 없어 ' : '') +
        '자동 계산을 하지 않았습니다 — <b>토지이음</b>에서 대지면적·용도지역을 확인해 넣고 [한눈에 진단]을 누르세요.</span></div>';
      if (app && !app.querySelector('.ah-est')) app.insertAdjacentHTML('afterbegin', note);
      return {
        rows: [
          ['주소', m.addrText],
          ['대지면적', inp.area ? num(inp.area) + '㎡' : '건축물대장에 없음 — 토지이음 확인'],
          ['용도지역', zoneKnown ? inp.zone : '건축물대장에 없음 — 토지이음 확인'],
          ['자동 계산', '대지면적·용도지역을 넣으면 최대 연면적·절차·필요경비가 바로 계산됩니다']
        ],
        checks: ['토지이음에서 용도지역·조례(건폐·용적)·지구단위계획 확인', '지적도로 대지면적·도로 접면 확인',
          '건축물대장·등기부로 기존 건축물·권리 확인', '설계·감리·공사비 견적 3곳 비교', '인허가 기간을 자금계획에 반영']
      };
    }
    try {
      P.state.result = P.compute(inp);
      global.REP.views.permit();
    } catch (e) { /* 무시 */ }
    var r = P.state.result;
    if (!r) return null;
    return {
      rows: [
        ['대지면적', num(r.area.sqm) + '㎡ (' + num(r.area.pyeong, 1) + '평)'],
        ['용도지역', r.zone.name + ' (건폐 ' + r.capacity.bcr + '% · 용적 ' + r.capacity.far + '%)'],
        ['최대 건축면적', num(r.capacity.maxBuildingArea) + '㎡'],
        ['최대 연면적·층수', num(r.capacity.maxFloorArea) + '㎡ · 약 ' + num(r.capacity.estFloors) + '층'],
        ['판정', r.verdict.label + ' — ' + r.verdict.headline],
        ['예상 필요경비', money(r.costs.total[0]) + ' ~ ' + money(r.costs.total[1])],
        ['절차 기간', '약 ' + r.roadmap.totalMonths[0] + '~' + r.roadmap.totalMonths[1] + '개월']
      ],
      checks: ['토지이음에서 실제 용도지역·조례(건폐·용적) 확인', '도로 접면·맹지 여부와 개발행위허가 대상 확인',
        '지구단위계획·고도지구·경관지구 규제 확인', '설계·감리·공사비 견적 3곳 비교', '인허가 일정과 자금 조달 계획 대조']
    };
  }

  // ---- 평가·세금
  function fillValuation(m, R, prop) {
    if (!m.price) return { rows: [['평가', '시세 없음 — 호가를 직접 입력']], checks: defaultChecks(m) };
    var S = roundMan(m.price);
    var area = m.area || 0;
    var age = m.builtYear ? (2026 - m.builtYear) : '';
    // 예전 예시값(월세·보증금·토지가·NOI·공시가)이 새 주소에 붙지 않도록 비웁니다.
    R.setForm('rent', { askPrice: S, deposit: '', monthlyRent: '', maintenance: '', otherAnnualCost: '' });
    R.setForm('three', { askPrice: S, areaPyeong: area ? Math.round(area / PYEONG * 100) / 100 : '', age: age === '' ? '' : age, compPerPyeong: m.perPyeong || '', landPrice: '', rebuildCost: '', noi: '' });
    R.setForm('acq', { price: S, area: area ? Math.round(area * 100) / 100 : '', assetType: assetTypeOf(m), houses: 1 });
    R.setForm('cg', { acquisitionPrice: S, salePrice: S, expenses: '' });
    R.setForm('hold', { officialPrice: '' });
    // 세금(취득세·양도세·보유세) 탭을 열어 실측 시세·면적으로 바로 계산되게 합니다.
    var taxBtn = document.querySelector('#val-tabs [data-valtab="tax"]');
    try { if (taxBtn) taxBtn.click(); else R.runValuation('tax'); } catch (e) { /* 무시 */ }
    var box = document.getElementById('val-result');
    if (box && !box.querySelector('.ah-est')) box.insertAdjacentHTML('afterbegin', estimateBanner('평가·세금', m, '취득가액 = 실거래 시세 · 전용면적 = 건축물대장 실측 · 월세·공시가격은 직접 입력'));
    var acq = global.RE.acquisitionTaxDetail({
      price: S, area: area ? Math.round(area * 100) / 100 : 0, assetType: assetTypeOf(m), houses: 1
    });
    return {
      rows: [
        ['기준 시세(취득가액)', money(S) + ' (실거래 중위)'],
        ['취득세', money(acq.tax || acq.total || 0) + ' (주택 1주택·전용 ' + (area ? num(area, 1) + '㎡' : '면적 미확인') + ')'],
        ['전용면적', area ? num(area) + '㎡ (' + num(area / PYEONG, 1) + '평)' : '—'],
        ['경과연수', age === '' ? '—' : age + '년 (사용승인 ' + m.useAprDay + ')'],
        ['평당 단가', m.perPyeong ? num(m.perPyeong) + '원' : '—'],
        ['공시가격', '공개데이터 없음 — 보유세는 직접 입력']
      ],
      checks: ['취득세는 주택 수·조정지역에 따라 달라짐(위택스 확인)', '양도세는 보유·거주 기간과 필요경비로 재계산',
        '공시가격은 국토부 공시가격 알림에서 확인', '월세·전세 시세로 수익률 재검증', '중개보수·등기비용 포함 실투자금 정리']
    };
  }

  // ---- 대출 검색
  function fillLoans(m, R, prop) {
    if (!m.price) return { rows: [['대출', '시세 없음 — 담보가치를 직접 입력']], checks: defaultChecks(m) };
    var P = global.REP;
    if (!P || !P.views || !P.views.loans) return null;
    try { P.views.loans(); } catch (e) { /* 무시 */ }
    function setLoanField(key, value) {
      var form = document.getElementById('loan-form');
      if (!form) return;
      var el = form.querySelector('[data-loan="' + key + '"]');
      if (!el) return;
      el.value = value;
      try {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e) { /* 무시 */ }
    }
    var form0 = document.getElementById('loan-form');
    if (!form0) return null;
    var col = form0.querySelector('[data-loan="collateral"]');
    if (col) {
      var want = m.nonResi ? (/업무|상업/.test(m.purps || '') ? 'commercial' : 'officetel') : 'apartment';
      var has = Array.prototype.some.call(col.options, function (o) { return o.value === want; });
      if (has) setLoanField('collateral', want);
    }
    setLoanField('value', roundMan(m.price).toLocaleString('ko-KR'));
    // 희망 금액도 이 물건 기준(LTV 70%)으로 맞춰 '한도 부족'만 보이는 일이 없게 합니다.
    setLoanField('request', roundMan(m.price * 0.7).toLocaleString('ko-KR'));
    var res = null;
    try { res = P.compareLoans(P.loanState && P.loanState.profile ? P.loanState.profile : {}); } catch (e) { res = null; }
    var rows = [['담보 시세', money(m.price) + ' (실거래 중위)']];
    if (res && res.rows && res.rows[0]) {
      var best = res.rows[0];
      rows.push(['최적 상품', best.name]);
      rows.push(['예상 한도·금리', money(best.limit) + ' · 연 ' + Number(best.rate || 0).toFixed(2) + '%']);
      rows.push(['월 상환액', money(best.monthly)]);
      rows.push(['DSR', Number(best.dsr || 0).toFixed(1) + '% (한도 ' + best.dsrLimit + '%)']);
    }
    return { rows: rows, checks: ['실제 한도는 은행 심사 기준(소득·신용·규제지역)', '스트레스 DSR·총부채 기준 확인', '중도상환수수료·인지세 확인', '입찰 잔금 일정과 대출 실행일 정합성 확인'] };
  }

  // ---- 5종 1장 계산기
  function fillCalc5(m, R, prop) {
    var inp = document.getElementById('c5Addr');
    if (!inp) return null;
    inp.value = m.q;
    try {
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    } catch (e) {
      try { inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (e2) { /* 무시 */ }
    }
    return {
      rows: [
        ['대상', m.q + (m.name ? ' (' + m.name + ')' : '')],
        ['실측 시세', m.price ? money(m.price) + ' (' + m.priceBasis + ')' : '비주거/실거래 없음'],
        ['전용면적', m.area ? num(m.area) + '㎡ (' + num(m.area / PYEONG, 1) + '평)' : '—'],
        ['5종 표', '아래 5종 1장 자동계산기에 같은 주소로 채워졌습니다 — 유형(경매·NPL·개발·매수·매도)을 눌러 A4 1장으로 인쇄하세요']
      ],
      checks: defaultChecks(m)
    };
  }

  /* ---------------------------------------------------------------- 툴 헤더 */
  function paintToolhead() {
    var el = document.getElementById('view-toolhead');
    if (!el) return;
    var v = state.view || 'dashboard';
    var h = HEAD[v] || [VIEW_LABEL[v] || v, '', '📋'];
    var m = state.model;
    var badge = m
      ? '<span class="vt-badge ok">📍 ' + esc((m.name || m.q)) + (m.price ? ' · ' + money(m.price) : '') + '</span>'
      : '<span class="vt-badge">📍 주소를 넣으면 이 화면이 바로 채워집니다</span>';
    el.innerHTML = '<span class="vt-ico">' + h[2] + '</span>' +
      '<div class="vt-txt"><h1>' + esc(h[0]) + '</h1><p>' + esc(h[1]) + '</p></div>' +
      badge + '<span class="vt-step">' + (m ? '실측 완료 · ' + esc(m.at) : '대기') + '</span>';
  }

  function onView(name) {
    state.view = name;
    paintToolhead();
    try { if (global.LLANO_AUTH) LLANO_AUTH.render(); } catch (e) { /* 무시 */ }
    // 개발·인허가 — 대지면적·용도지역이 없어 자동계산을 하지 않은 이유를 화면에 남깁니다.
    if (name === 'permit' && state.model && (!state.model.platArea || !(state.model.zones || []).length)) {
      setTimeout(function () {
        var app2 = document.getElementById('pm-app');
        if (!app2 || app2.querySelector('.ah-est')) return;
        var pp = global.REP && REP.Permit;
        var area = pp && pp.state && pp.state.input ? pp.state.input.area : '';
        var note = '<div class="ah-est" style="margin:12px 0 0"><b>📐 개발·인허가 자동 채움</b>' +
          '<span>건축물대장에서 ' + (area ? '<b>대지면적 ' + num(area) + '㎡</b>' : '대지면적') +
          '을 확인했습니다. ' + (area ? '용도지역이 건축물대장에 없어 ' : '대지면적·용도지역이 없어 ') +
          '자동 계산을 하지 않았습니다 — <b>토지이음</b>에서 대지면적·용도지역을 확인해 넣고 [한눈에 진단]을 누르세요.</span></div>';
        app2.insertAdjacentHTML('afterbegin', note);
      }, 80);
    }
  }

  /* ---------------------------------------------------------------- 인쇄 */
  function printSheet(view) {
    if (!auth().isAuthorized()) { auth().gate('A4 1장 요약 인쇄'); return; }
    var m = state.model;
    if (!m) { try { app().toast('error', '먼저 주소를 조회해 주세요', '위 주소창에서 조회하면 1장 요약이 만들어집니다.'); } catch (e) { /* 무시 */ } return; }
    var host = document.getElementById('ah-print');
    if (!host) return;
    host.innerHTML = sheetForPrint(m, view || state.view);
    document.body.classList.add('ah-printing');
    setTimeout(function () {
      try { global.print(); } catch (e) { /* 무시 */ }
      setTimeout(function () { document.body.classList.remove('ah-printing'); }, 800);
    }, 120);
  }

  function sheetForPrint(m, view) {
    var inner = reportHtml(m, view);
    return '<div class="ah-print-page">' +
      '<div class="ah-print-brand"><b>LLANO</b> Discovery · RE:NPL Pro<span>' + esc(m.at) + '</span></div>' +
      inner + '</div>';
  }

  /* ---------------------------------------------------------------- 마운트 */
  function barHtml(v) {
    return '<div class="ah-bar" data-ah-view="' + v + '">' +
      '<div class="ah-hd"><span class="ah-hd-ico">🔎</span><b>주소·사건번호로 바로 분석</b>' +
      '<span class="ah-sub">도로명 · 지번 · 사건번호 무엇이든 — 건축물대장·국토부 실거래·온비드가 바로 펼쳐지고 이 화면 계산칸까지 자동으로 채워집니다</span>' +
      '<span class="ah-state">대기</span></div>' +
      '<div class="ah-row">' +
      '<input class="ah-input" id="ah-input-' + v + '" type="text" autocomplete="off" placeholder="예: 인천 연수구 선학동 340 8동 502호 · 서울 강남구 테헤란로 152 · 2026타경344">' +
      '<button type="button" class="ah-go" data-gate="주소 조회·자동 분석" id="ah-go-' + v + '">조회 · 자동분석</button>' +
      '<button type="button" class="ah-clear" id="ah-clear-' + v + '">지우기</button>' +
      '</div>' +
      '<div class="ah-chips" id="ah-chips-' + v + '">' +
      '<span class="ah-chips-lb">빠른 입력</span>' +
      ['인천 연수구 선학동 340 8동 502호', '서울 강남구 테헤란로 152', '2026타경344', '경기 의정부시 호원동 360 호원가든아파트 101동 101호'].map(function (c) {
        return '<button type="button" class="ah-chip" data-gate="주소 조회" data-quick="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') +
      '</div>' +
      '<div class="ah-guest" id="ah-guest-' + v + '"></div>' +
      '<div class="ah-facts" id="ah-facts-' + v + '"></div>' +
      '<div class="ah-report" id="ah-report-' + v + '"></div>' +
      '</div>';
  }

  function bindBar(sec, v) {
    var wrap = sec.querySelector('.ah-bar');
    if (!wrap) return;
    var inp = wrap.querySelector('.ah-input');
    var go = wrap.querySelector('.ah-go');
    var clr = wrap.querySelector('.ah-clear');
    if (go) go.onclick = function () {
      if (!auth().isAuthorized()) { auth().gate('주소 조회·자동 분석'); return; }
      lookup(inp.value);
    };
    if (inp) {
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!auth().isAuthorized()) { auth().gate('주소 조회·자동 분석'); return; }
          lookup(inp.value);
        }
      };
    }
    if (clr) clr.onclick = function () {
      inp.value = '';
      state.model = null;
      wrap.querySelector('.ah-facts').innerHTML = '';
      wrap.querySelector('.ah-report').innerHTML = '';
      setStateAll('대기');
      paintToolhead();
    };
    $$('[data-quick]', wrap).forEach(function (b) {
      b.onclick = function () {
        if (!auth().isAuthorized()) { auth().gate('주소 조회·자동 분석'); return; }
        $$('.ah-input').forEach(function (i) { i.value = b.getAttribute('data-quick'); });
        lookup(b.getAttribute('data-quick'));
      };
    });
    var guest = wrap.querySelector('.ah-guest');
    if (guest && !auth().isAuthorized()) guest.innerHTML = auth().stripHtml();
  }

  function mount() {
    VIEWS.forEach(function (v) {
      var sec = document.getElementById('view-' + v.id);
      if (!sec || sec.querySelector('.ah-bar')) return;
      var box = document.createElement('div');
      box.className = 'ah-wrap';
      box.innerHTML = barHtml(v.id);
      sec.insertBefore(box, sec.firstChild);
      bindBar(sec, v.id);
    });
    if (!document.getElementById('ah-print')) {
      var p = document.createElement('div');
      p.id = 'ah-print';
      document.body.appendChild(p);
    }
    // 권리분석 화면은 자체 검색줄을 숨기고 공용 바를 씁니다.
    var rb = document.querySelector('#rights-addr-card .search-box');
    if (rb) rb.style.display = 'none';
    var rq = document.getElementById('rights-addr-quick');
    if (rq) rq.style.display = 'none';

    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ah-print') : null;
      if (b) { e.preventDefault(); printSheet(b.getAttribute('data-print')); }
    });
    document.addEventListener('llano:auth', function () {
      $$('.ah-guest').forEach(function (g) {
        g.innerHTML = auth().isAuthorized() ? '' : auth().stripHtml();
      });
    });

    paintToolhead();
    restoreLast();
  }

  function restoreLast() {
    var q = '';
    try {
      var sp = new URLSearchParams(location.search || '');
      q = (sp.get('addr') || '').trim();
    } catch (e) { /* 무시 */ }
    if (!q) q = lastAddr();
    if (!q) return;
    var cache = readCache()[q];
    if (cache && cache.data && cache.data.ok && Date.now() - cache.at < MAX_AGE) {
      apply(cache.data, q, { cached: true });
      return;
    }
    if (cache && cache.data && cache.data.ok) {
      apply(cache.data, q, { cached: true });     // 오래된 캐시라도 화면은 이어지게
    }
  }

  function boot() {
    var tries = 0;
    (function wait() {
      tries += 1;
      if (window.RE_APP) { mount(); return; }
      if (tries > 60) return;
      setTimeout(wait, 120);
    })();
  }

  global.AddrHub = {
    lookup: lookup,
    print: printSheet,
    onView: onView,
    marketNoJeonse: marketNoJeonse,
    marketEstimate: marketEstimate,
    get model() { return state.model; },
    remount: function () { mount(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
