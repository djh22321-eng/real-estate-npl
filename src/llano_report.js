/* ============================================================================
   LLANO Property Research Report  v3.0  (2026-12-05)
   ----------------------------------------------------------------------------
   · 사용자가 승인한 5쪽 리포트(index.html buildReport)의 뼈대를 그대로 공유합니다.
        rp-head / rp-meta / rp-safe / rp-deal / rp-must
        ① 물건 기본내역 + 핵심지표 4카드
        ② 기일·유찰(경매) 또는 건축물대장 상세(일반)
        ③ 권리·임차인(경매) 또는 입지·건축물·확인권리(일반)
        ④ AI 감정가 · 실거래 근거 · 적정가 산정
        ⑤ 낙찰 후 실질 추가 부담금(경매) — 말소기준일 기준 소멸/인수 + 추가 비용 + 입찰가 시뮬레이터
        ⑥ 수익·매수(입찰가) 계산 + 마지노선 + 가정·민감도
        + 투자 관점 · 전세/임대 비교 · 원문 · 임장 체크 · 고지
   · 값은 /lookup · /rents · 경매 데이터에서 실제로 받은 것만 씁니다.
        없는 값은 절대 만들어 넣지 않고 "조회 데이터 없음 · 등기부/현장 확인 필요"로 표기합니다.
        계산에 쓰는 LTV·금리·보유개월·취득세·매도가율은 '가정'임을 표에 함께 적습니다.
   · 물건 종류는 건축물대장 → AI 산출 방식 → 실거래 순으로 판별합니다.
        순수 토지/상가·업무용/아파트·주거/오피스텔을 섞지 않습니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var PYEONG = 3.305785;
  var CSS_ID = 'llano-rpt-css';
  var PRINT_ID = 'llano-rpt-print';
  var API_BASE = 'https://llano-api.workers.dev';
  try { if (global.LLANO_API_BASE) API_BASE = global.LLANO_API_BASE; } catch (e0) {}
  API_BASE = 'https://llano-api.djh22321.workers.dev';

  /* 계산 가정 — 실측값이 아닙니다. 화면에도 그대로 표기합니다. */
  var PRINTING = false;
  var A = {
    ltv: 60, rate: 4.5, months: 8, acq: 4.6, fee: 1.4,
    evict: 5000000, sellRate: 0.5, salePct: 89, roi: 20, jeonseRate: 3.5
  };

  /* ───────────── 기본 서식 ───────────── */
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function num(v) { return Number(v) || 0; }
  function comma(v) {
    var n = Math.round(num(v));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(v) {
    var n = Math.round(num(v));
    if (!n) return '—';
    var neg = n < 0; var a = Math.abs(n);
    var eok = Math.floor(a / 100000000);
    var man = Math.round((a % 100000000) / 10000);
    var t = eok && man ? comma(eok) + '억 ' + comma(man) + '만' : (eok ? comma(eok) + '억' : comma(man) + '만');
    return (neg ? '-' : '') + t + '원';
  }
  function wonS(v) {
    var n = Math.round(num(v));
    if (!n) return '—';
    var a = Math.abs(n);
    var eok = Math.floor(a / 100000000);
    var man = Math.round((a % 100000000) / 10000);
    if (eok >= 100) return (n < 0 ? '-' : '') + comma(eok) + '억';
    if (eok) return (n < 0 ? '-' : '') + comma(eok) + '억' + (man >= 500 ? ' ' + comma(man) + '만' : '');
    return (n < 0 ? '-' : '') + comma(man) + '만';
  }
  function perPyeongTxt(v) {
    var n = Math.round(num(v));
    return n ? comma(Math.round(n / 10000)) + '만원' : '—';
  }
  function m2(v) {
    var n = num(v);
    if (!n) return '—';
    var r = Math.round(n * 100) / 100;
    var str = r.toFixed(Math.abs(r - Math.round(r)) < 1e-9 ? 0 : 2).replace(/\.?0+$/, function (x) { return x.indexOf('.') === 0 ? '' : x; });
    var parts = str.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.') + '㎡';
  }
  function pyung(v) {
    var n = num(v);
    return n ? (Math.round(n / PYEONG * 10) / 10) + '평' : '';
  }
  function ymd(v) {
    var s = String(v || '');
    if (/^\d{8}$/.test(s)) return s.slice(0, 4) + '.' + s.slice(4, 6) + '.' + s.slice(6);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10).replace(/-/g, '.');
    return s;
  }
  function ymdP(v) {
    var s = String(v || '');
    var y, m, d;
    if (/^\d{8}$/.test(s)) { y = s.slice(0, 4); m = +s.slice(4, 6); d = +s.slice(6, 8); }
    else if (/^\d{4}-\d{2}-\d{2}/.test(s)) { y = s.slice(0, 4); m = +s.slice(5, 7); d = +s.slice(8, 10); }
    else return ymd(s);
    var t = new Date(+y, m - 1, d);
    var w = ['일', '월', '화', '수', '목', '금', '토'][t.getDay()];
    return y + '.' + (m < 10 ? '0' : '') + m + '.' + (d < 10 ? '0' : '') + d + ' (' + w + ')';
  }
  function atTxt(v) {
    var s = String(v || '');
    if (!s) return '';
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function ymdOf(v) { var s = String(v || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : (/^\d{8}$/.test(s) ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6) : ''); }
  function conf(label) { return label === '상' ? '상' : (label === '중' ? '중' : '하'); }
  function ageTxt(d8) {
    var s = String(d8 || '');
    if (!/^\d{8}$/.test(s)) return '';
    var y = Number(s.slice(0, 4));
    if (!y) return '';
    return (new Date().getFullYear() - y) + '년차';
  }
  function pct1(x) {
    var n = num(x);
    return (n > 0 ? '+' : '') + (Math.round(n * 10) / 10) + '%';
  }
  function pct(x) { return (Math.round(num(x) * 10) / 10) + '%'; }
  function noData(txt) { return '<span class="nodata">' + esc(txt || '조회 데이터 없음 · 등기부/현장 확인 필요') + '</span>'; }

  /* ───────────── 응답에서 값 뽑기 ───────────── */
  function resiOf(trades) {
    var order = ['apt', 'rh', 'offi'];
    var best = null;
    for (var i = 0; i < order.length; i++) {
      var t = trades && trades[order[i]];
      if (!t || !t.ok) continue;
      if (t.sameJibun && t.sameJibun.count) return { key: order[i], label: t.label, stat: t.sameJibun, level: 'jibun', t: t };
      if (!best && t.count) best = { key: order[i], label: t.label, stat: t, level: 'dong', t: t };
    }
    return best;
  }
  function jibunKey(s) {
    var m = String(s || '').replace(/\s+/g, ' ').trim().match(/(\d+)(?:-(\d+))?\s*(?:번지)?\s*$/);
    return m ? (Number(m[1]) + (m[2] ? '-' + Number(m[2]) : '')) : '';
  }
  function spPurps(s) { return String(s || '').replace(/\s*,\s*/g, ' · ').trim(); }
  function yearsOf(b) {
    if (!b || !b.useAprDay) return 0;
    var y = Number(String(b.useAprDay).slice(0, 4));
    return y ? new Date().getFullYear() - y : 0;
  }
  function useTxt(v) {
    var s = String(v || '').trim();
    return /^\d{8}$/.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s) ? s : '';
  }
  function shortName(b) {
    if (!b) return '';
    var names = (b.names && b.names.length) ? b.names : String(b.name || '').split(' · ');
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    return names.slice(0, 2).join(' · ') + ' 외 ' + (names.length - 2) + '동';
  }
  /* 대표 건물명 — 유형에 맞는 이름을 고릅니다 (아파트 지번에 상가 동이 섞인 경우 등) */
  function titleName(c) {
    var b = c.b;
    if (!b) return '';
    var names = (b.names && b.names.length) ? b.names.slice() : String(b.name || '').split(' · ');
    if (!names.length) return '';
    if (c.type === 'resi') {
      var hit = names.filter(function (n) { return /아파트|주공|자이|래미안|힐스|파크|캐슬|마을|빌라|맨션|하이츠|타운|하임|포레|어울림|푸르지오|더샵|한신|현대|삼성|대우|동아|두산|롯데|SK|GS|주상복합/.test(n); });
      if (hit.length) return hit[0];
    }
    if (c.type === 'nrg') {
      var hit2 = names.filter(function (n) { return /상가|프라자|빌딩|타워|오피스|센터|몰|스퀘어|플라자|빌/.test(n); });
      if (hit2.length) return hit2[0];
    }
    return names[0] || '';
  }

  function resiProfile(c) {
    var b = c.b, r = c.recap || {};
    var hasRecap = !!(num(r.hhldCnt) || num(r.mainBldCnt) || num(r.totArea));
    var names = (b && b.names) || [];
    var multiName = names.length > 1;
    var byName = (b && b.byName) || {};
    var sumHhld = 0, sumTot = 0, sumDong = 0;
    for (var k in byName) {
      if (!Object.prototype.hasOwnProperty.call(byName, k)) continue;
      sumHhld += num(byName[k].hhld); sumTot += num(byName[k].totArea); sumDong += num(byName[k].dongs);
    }
    return {
      name: (hasRecap && r.name) ? r.name : shortName(b),
      purps: (hasRecap && r.mainPurps) ? r.mainPurps : (b ? b.mainPurps : ''),
      etc: spPurps(hasRecap ? (r.etcPurps || '') : ((b && b.etcPurps) || '')),
      useApr: useTxt(hasRecap && r.useAprDay) || useTxt(b && b.useAprDay),
      hhld: num(r.hhldCnt) || num(b && b.hhldCnt) || sumHhld,
      bld: num(r.mainBldCnt) || num(b && b.buildingCount) || num(b && b.dongCount) || sumDong,
      tot: num(r.totArea) || num(b && b.totArea) || sumTot || num(b && b.totDongTotArea),
      plat: num(r.platArea) || num(b && (b.platAreaAll || b.platArea)),
      vl: num(r.vlRat) || num(b && b.vlRatAll) || num(b && b.vlRat),
      bc: num(r.bcRat) || num(b && b.bcRatAll) || num(b && b.bcRat),
      floors: (b && !multiName && (b.grndFlrCnt || b.ugrndFlrCnt))
        ? ('지상 ' + comma(b.grndFlrCnt || 0) + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : ''))
        : (multiName ? '동별 상이' : ''),
      ho: num(b && b.hoCnt)
    };
  }

  /* ───────────── 물건 종류 판별 ───────────── */
  var NONRESI_RE = /근린생활|업무|판매|숙박|공장|창고|위락|교육연구|의료|종교|자동차|운동|노유자|방송통신|발전|묘지/;
  var RESI_RE = /주택|아파트|다세대|연립|오피스텔|주상복합|도시형생활|기숙사|공동주거/;

  function kindOf(j, opt) {
    opt = opt || {};
    if (opt.type === 'resi' || opt.type === 'nrg' || opt.type === 'land') return opt.type;
    var b = (j && j.bldg && j.bldg.ok) ? j.bldg : null;
    var ap = (j && j.aiAppraisal) || {};
    var t = (j && j.trades) || {};
    /* 2026-12-10 : 순수 토지 — 서버가 landMode 로 내려주거나(건축물대장에 건물 없음),
       건축물대장이 없는데 필지 정보(지목·면적)가 확인되면 토지 리포트로 그립니다.
       이 처리가 없으면 연면적 0인 주소가 '상업·업무용'으로 잡혀 금액이 비고
       남의 상가 평당가가 토지 시세처럼 보였습니다. */
    if (j && j.landMode === true) return 'land';
    /* 서버가 landMode:false 로 '건물 주소'라고 판정했으면(건축물대장 지연분을 주거 실거래로 확인한 경우)
       필지정보만 보고 토지로 뒤집지 않습니다 — 2026-12-11 토지/건물 오분류 방지. */
    if (j && j.landMode !== false && !b && j.parcel && j.parcel.ok === true && !(j.unit && j.unit.ok)) return 'land';
    /* ① 건축물대장이 한 동으로 명확하면 그 용도가 우선 */
    if (b && !b.ambiguous && b.buildings && b.buildings.length <= 2) {
      if (b.residential === true) return 'resi';
      var purps = String(b.mainPurps || '') + ' ' + String(b.etcPurps || '');
      var non = NONRESI_RE.test(purps), resi = RESI_RE.test(purps);
      if (non && !resi) return 'nrg';
      if (resi) return 'resi';
    }
    /* ② AI 산출 방식 (서버가 실거래 종류로 판단) */
    if (ap.method === 'resi') return 'resi';
    if (ap.method === 'nrg') return 'nrg';
    if (ap.method === 'land') return 'land';
    /* ③ 남은 경우 */
    if (b) {
      var p2 = String(b.mainPurps || '') + ' ' + String(b.etcPurps || '');
      if (NONRESI_RE.test(p2) && !RESI_RE.test(p2)) return 'nrg';
      if (b.residential === true || RESI_RE.test(p2)) return 'resi';
    }
    if (t.land && t.land.ok && !resiOf(t)) return 'land';
    if (resiOf(t)) return 'resi';
    if (t.nrg && t.nrg.ok) return 'nrg';
    if (t.land && t.land.ok) return 'land';
    return 'resi';
  }

  var TYPE_META = {
    resi: { label: '아파트·주거', short: '아파트', en: 'Residential', icon: '🏠' },
    nrg: { label: '상업·업무용', short: '상가·빌딩', en: 'Commercial', icon: '🏢' },
    land: { label: '토지', short: '토지', en: 'Land', icon: '🌳' }
  };

  /* 경매·NPL 결합 여부 — 같은 지번에 진행 중인 경매가 있고, 그 호실을 콕 집어 조회했거나
     필지가 한 동짜리(부번 포함)일 때만 경매 리포트로 결합합니다.
     (리센츠 22번지처럼 단지 전체 지번을 조회했을 때 특정 세대 경매를 물건 경매로 오인하지 않습니다) */
  function auctionOf(j, opt, geo, b, jibun) {
    var d = j && j.auction && j.auction.detail;
    if (!d) return null;
    var want = jibunKey(jibun) || jibunKey(geo && geo.jibun);
    var got = jibunKey(d.jibunAddr) || jibunKey(d.addr);
    if (!want || !got || want !== got) return null;
    var unit = !!(geo && (geo.hoNm || geo.dongNm));
    var dash = /-\d+$/.test(String(jibun || (geo && geo.jibun) || ''));
    var solo = !b || num(b.buildingCount) <= 1;
    if (dash || unit) return d;
    if (solo && /(타경|타경)/.test(String(d.caseNo || ''))) return d;
    return null;
  }

  function areaLabel0(ap, unit, userCalc) {
    if (userCalc) return '대지면적(직접 입력)';
    return ap.areaLabel || (unit ? '전용면적' : '');
  }
  function ctxOf(j, opt) {
    opt = opt || {};
    var t = j.trades || {};
    var geo = j.geo || {};
    var b = (j.bldg && j.bldg.ok) ? j.bldg : null;
    var recap = (b && b.recap) || {};
    var unit = (j.unit && j.unit.ok) ? j.unit : null;
    var ap = j.aiAppraisal || {};
    var resi = resiOf(t);
    var jibunAddr = (j.resolved && j.resolved.jibunAddr) || [geo.sido && geo.sido.name, geo.sigungu && geo.sigungu.name, geo.dong, geo.jibun].filter(Boolean).join(' ');
    var roadAddr = (b && b.roadAddr) || (j.resolved && j.resolved.roadAddr) || '';
    var type = kindOf(j, opt);
    var d = auctionOf(j, opt, geo, b, geo.jibun);
    var total = num(ap.total);
    var areaValue = num(ap.areaValue) || (unit ? num(unit.unitArea) : 0);
    /* 2026-12-05 : 대지면적을 공공데이터에서 못 받은 토지 — 사용자가 직접 넣은 면적(㎡)이 있으면
       같은 동·시군구 토지 중위 평당가 × 입력 면적으로 AI 추정 감정가를 계산합니다.
       (입력 전에는 절대 임의 면적을 만들지 않고 '대지면적 확인 후 입력 시 즉시 계산'으로 둡니다) */
    var userArea = num(j._userAreaSqm);
    var userCalc = !!(userArea > 0 && num(ap.perPyeong) > 0 && !num(ap.total));
    if (userCalc) {
      total = Math.round(num(ap.perPyeong) * (userArea / PYEONG));
      areaValue = userArea;
    }
    return {
      j: j, opt: opt, type: type, kind: d ? 'auction' : type, auction: !!d,
      t: t, geo: geo, b: b, recap: recap, unit: unit,
      ap: ap, resi: resi, land: t.land || null, nrg: t.nrg || null,
      addr: jibunAddr || j.addr || '', jibunAddr: jibunAddr, roadAddr: roadAddr,
      total: total, perPyeong: num(ap.perPyeong), areaValue: areaValue,
      areaLabel: areaLabel0(ap, unit, userCalc),
      areaUser: userArea, userCalc: userCalc, areaSrc: userCalc ? 'user' : '',
      hasAI: !!(total && (ap.ok !== false || userCalc)), conf: conf(ap.confidence),
      d: d, npl: j.npl || null,
      rents: j.rents || rentsCache[String(jibunAddr) + '|' + String((resi && resi.key) || 'apt')] || null,
      ol: j.officialLandPrice || {},
      landRep: j.landReport || null,
      landMode: !!(j.landMode || (j.landReport && j.landReport.mode === 'land')),
      dongNm: geo.dongNm || '', hoNm: geo.hoNm || ''
    };
  }

  function mainStat(c) {
    if (c.type === 'resi') return c.resi ? tradeStat(c, c.resi.key) : null;
    if (c.type === 'nrg') return tradeStat(c, 'nrg');
    return tradeStat(c, 'land');
  }
  function tradeStat(c, key) {
    var t = c.t[key];
    if (!t || !t.ok) return null;
    var _resi = (key === 'apt' || key === 'rh' || key === 'offi');
    if (_resi) {
      /* 2026-12-29 : 같은 지번 실거래가 없을 때 동 전체(다른 단지·다른 평형) 중위값을 이 호실 시세로 쓰지 않습니다.
         analyzer.html 의 '국가 공부 실측' 과 같은 원칙 —
         같은 지번 같은 평형(sameUnit) → 같은 지번 유사 평형(평균면적 ±30%) → 같은 동 유사 평형 ±30%(sameArea) 만 인정,
         표본이 없으면 null → 화면은 '유사 평형 실거래 없음'으로 비웁니다. */
      var _ua = num(c.areaValue) || 0;
      if (t.sameUnit && t.sameUnit.count) return { stat: t.sameUnit, level: 'jibun', label: t.label, t: t, key: key };
      if (t.sameJibun && t.sameJibun.count && (!_ua || !num(t.sameJibun.avgArea) || Math.abs(num(t.sameJibun.avgArea) - _ua) <= _ua * 0.3)) {
        return { stat: t.sameJibun, level: 'jibun', label: t.label, t: t, key: key };
      }
      if (t.sameArea && t.sameArea.count) {
        return { stat: t.sameArea, level: 'sameArea', label: (t.label || '실거래') + ' 유사 평형(전용 ±30%)', t: t, key: key };
      }
      return null;
    }
    if (t.sameJibun && t.sameJibun.count) return { stat: t.sameJibun, level: 'jibun', label: t.label, t: t, key: key };
    if (t.count) return { stat: t, level: 'dong', label: t.label, t: t, key: key };
    return null;
  }

  /* ───────────── 계산 ───────────── */
  function calcDeal(buy, sale) {
    var acq = buy * A.acq / 100;
    var etc = buy * A.fee / 100;
    var evict = A.evict;
    var loan = buy * A.ltv / 100;
    var interest = loan * A.rate / 100 * A.months / 12;
    var cash = buy + acq + etc + evict + interest - loan;
    var fee = sale * A.sellRate / 100;
    var totalCost = buy + acq + etc + evict + interest;
    var proceeds = sale - loan - fee;
    var profit = sale - fee - totalCost;
    var roi = cash ? profit / cash * 100 : 0;
    return { buy: buy, acq: acq, etc: etc, evict: evict, loan: loan, interest: interest, cash: cash, fee: fee, totalCost: totalCost, proceeds: proceeds, sale: sale, profit: profit, roi: roi };
  }
  function roiAt(buy, sale) {
    var r = calcDeal(buy, sale);
    return r.roi;
  }
  function marginBid(sale, low) {
    var lo = Math.max(1, low || sale * 0.3), hi = sale * 1.02;
    if (roiAt(lo, sale) < A.roi) return 0;
    if (roiAt(hi, sale) >= A.roi) return Math.round(hi / 10000) * 10000;
    for (var i = 0; i < 40; i++) {
      var mid = (lo + hi) / 2;
      if (roiAt(mid, sale) >= A.roi) lo = mid; else hi = mid;
    }
    return Math.round(lo / 10000) * 10000;
  }
  /* 기준가(살 때 쓰는 값) — 실측: AI 추정 감정가 → 없으면 실거래 중위 */
  function basePrice(c) {
    if (c.hasAI) return { v: c.total, label: 'AI 추정 감정가', assumed: false };
    if (c.type === 'land' && !c.areaValue) return { v: 0, label: '면적 미확인', assumed: false };
    var st = mainStat(c);
    if (st && num(st.stat.median)) return { v: num(st.stat.median), label: st.label + ' 실거래 중위', assumed: false };
    return { v: 0, label: '조회 데이터 없음', assumed: false };
  }
  function tradeMedian(c) {
    var st = mainStat(c);
    if (st && num(st.stat.median)) return { v: num(st.stat.median), label: st.label + ' 실거래 중위' };
    return { v: 0, label: '실거래 없음' };
  }
  function marketValue(c) {
    if (c.hasAI) return { v: c.total, label: 'AI 추정 시세' };
    var st = mainStat(c);
    if (st && num(st.stat.median)) return { v: num(st.stat.median), label: st.label + ' 실거래 중위' };
    return { v: 0, label: '조회 데이터 없음' };
  }

  /* ───────────── 위험·체크 (노란/초록 박스) ───────────── */
  function verdict(c) {
    var b = c.b, ap = c.ap;
    if (c.auction) {
      var d = c.d || {};
      var tenants = d.tenants || [];
      var assumeSum = 0, assumeN = 0;
      tenants.forEach(function (x) {
        var dp = num(x.deposit);
        if (dp > 1e12) return; /* 파싱 오류값은 쓰지 않습니다 */
        if (x.assume === 'Y' || x.assume === true) { assumeSum += dp; assumeN++; }
      });
      var occ = String(d.occupancy || '').replace(/\s+/g, ' ').slice(0, 120);
      if (assumeN) {
        return {
          lv: 'red', badge: '🔴 위험 · 인수 부담 있음',
          line: '낙찰 뒤 <b>' + wonS(assumeSum) + '</b> 보증금을 인수해야 합니다 — 내 돈으로 돌려줘야 합니다.',
          chk: '확인: 임차인 보증금·배당요구 · 발급용 등기부 · 등기부는 반드시 발급용으로 다시 떼어 보세요.'
        };
      }
      if (tenants.length) {
        var nm = tenants[0].name ? String(tenants[0].name).slice(0, 24) : '';
        return {
          lv: 'amber', badge: '🟡 주의 · 원문 확인 필요',
          line: '임차인 현황 <b>' + tenants.length + '명</b>' + (nm ? '(' + esc(nm) + ')' : '') + '이 조회됩니다. 인수 여부는 매각물건명세서 원문에서 확인해야 합니다' + (occ ? ' · 현황조사: “' + esc(occ) + '…”' : '') + '.',
          chk: '확인: 매각물건명세서 인수 여부 · 배당요구 · 점유자 · 등기부는 반드시 발급용으로 다시 떼어 보세요.'
        };
      }
      return {
        lv: 'amber', badge: '🟡 주의 · 점유 확인 필요',
        line: '임차인 현황은 조회되지 않았습니다' + (occ ? ' · 현황조사: “' + esc(occ) + '…”' : '') + '. 점유자·체납 관리비는 현장에서 확인해야 합니다.',
        chk: '확인: 점유자 · 체납 관리비 · 발급용 등기부 · 등기부는 반드시 발급용으로 다시 떼어 보세요.'
      };
    }

    /* 일반 주소 */
    if (!c.hasAI) {
      return {
        lv: 'amber', badge: '🟡 주의 · AI 감정가 산출 보류',
        line: (c.ap.basis ? esc(c.ap.basis) : '면적·실거래 자료가 부족해 금액을 계산하지 않았습니다.') + ' 평당 참고값만 유효하니 중개소 호가와 함께 보세요.',
        chk: '확인: ' + (c.type === 'land' ? '지목·대지면적(토지이음·토지대장)' : '건축물대장 면적·동·호') + ' · 주변 중개소 호가 · 등기부는 반드시 발급용으로 다시 떼어 보세요.'
      };
    }
    var extra = [];
    var age = yearsOf(b);
    if (age >= 30) extra.push('준공 ' + age + '년차 노후 건물');
    if (b && c.type === 'resi' && NONRESI_RE.test(String(b.mainPurps || ''))) extra.push('같은 지번에 상가 동이 섞인 단지(표제부 주용도 ' + b.mainPurps + ')');
    if (b && NONRESI_RE.test(String(b.mainPurps || '')) && c.type === 'nrg') extra.push('주용도 ' + b.mainPurps);
    if (c.type === 'land' && !b) extra.push('건축물대장에 등록된 건물이 없는 필지');
    var lv = (c.conf === '상' && !extra.length) ? 'green' : 'amber';
    var badge = lv === 'green' ? '🟢 큰 리스크 없음 · 현장 확인' : '🟡 주의 · 원문 확인 필요';
    var line = 'AI 추정 감정가는 <b class="ok">' + won(c.total) + '</b> (평당 ' + perPyeongTxt(c.perPyeong) + ', 신뢰도 ' + esc(c.conf) + ')입니다. ' +
      (c.ap.confidenceNote ? esc(c.ap.confidenceNote) + ' ' : '') +
      (extra.length ? ' 다만 ' + esc(extra.join(' · ')) + '여서 계약 전 건축물대장·등기부를 대조해야 합니다.' : ' 그래도 계약 전 중개소 호가와 등기부는 확인하세요.');
    return {
      lv: lv, badge: badge, line: line,
      chk: '확인: ' + (c.type === 'land' ? '지목·용도지역·도로 접면' : (c.type === 'nrg' ? '주용도·위반건축물·임대차 현황' : '위반건축물·관리비 체납·점유자')) + ' · 등기부는 반드시 발급용으로 다시 떼어 보세요.'
    };
  }

  function checksOf(c) {
    if (c.auction) {
      var d = c.d || {};
      return [
        '① <b>인수 권리·보증금</b>: 매각물건명세서 원문으로 확인 (' + (d.caseNo || '사건번호') + ')',
        '② <b>입찰보증금 ' + wonS(num(d.low) * (num(d.depositRate) || 10) / 100) + '원</b> — 최저가 ' + wonS(d.low) + '의 ' + (num(d.depositRate) || 10) + '%, 기일 전날까지 준비',
        '③ <b>체납 관리비 · 점유자</b> — 관리사무소·현장에서 확인',
        '④ <b>주변 중개소 급매 호가</b> — 아래 버튼으로 바로 보고 전화로 확인'
      ];
    }
    var b = c.b;
    var dp = c.hasAI ? Math.round(c.total * 0.1) : 0;
    return [
      '① <b>건축물대장·등기부 일치</b>: 동·호, ' + (c.type === 'land' ? '지목·면적' : '전용/연면적') + ' , 위반건축물 표시까지',
      '② <b>계약금 ' + (dp ? wonS(dp) + '원 (기준가의 10%)' : '산출 보류') + '</b> — 기준가는 ' + (dp ? (c.hasAI ? 'AI 추정 감정가' : '실거래 중위') : '면적·실거래 확인 후 계산') + '입니다',
      '③ <b>' + (c.type === 'nrg' ? '임대차 현황·공실률' : (c.type === 'land' ? '도로 접면·맹지 여부' : '관리비 체납·점유자')) + '</b> — 현장에서 확인',
      '④ <b>주변 중개소 급매 호가</b> — 아래 버튼으로 바로 보고 전화로 확인'
    ];
  }

  /* ───────────── 공통 조각 ───────────── */
  var LOGO_W = 'M0,10 H49 V121 H106 V160 H0 Z M115,10 H164 V121 H340 V160 H115 Z M279,10 H322 L376,160 H333 Z M250,65 H293 L273,160 H230 Z M384,160 V10 H492 A23,23 0 0 1 515,33 V160 H471 V63 A20,20 0 0 0 451,43 H430 V160 Z M534,79.5 A87.5,79.5 0 1 1 709,79.5 A87.5,79.5 0 1 1 534,79.5 Z M587.5,79 A34,40 0 1 0 655.5,79 A34,40 0 1 0 587.5,79 Z';
  var LOGO_S = 'M341.85 208H360.84V202.76H348.11V176.66H341.85Z M372.57 208.59C374.01 208.59 375.02 208.34 375.74 208.04L374.98 203.43C374.56 203.52 374.39 203.52 374.13 203.52C373.54 203.52 372.91 203.05 372.91 201.61V174.25H366.69V201.36C366.69 205.76 368.21 208.59 372.57 208.59Z M386.71 208.59C389.46 208.59 391.83 207.28 393.86 205.46H394.07L394.49 208H399.57V194.17C399.57 187.32 396.48 183.72 390.47 183.72C386.75 183.72 383.37 185.16 380.62 186.85L382.82 191C385.02 189.69 387.13 188.71 389.33 188.71C392.25 188.71 393.27 190.49 393.35 192.82C383.83 193.83 379.73 196.5 379.73 201.53C379.73 205.59 382.48 208.59 386.71 208.59ZM388.78 203.73C386.96 203.73 385.65 202.92 385.65 201.06C385.65 198.91 387.56 197.34 393.35 196.67V201.4C391.87 202.88 390.56 203.73 388.78 203.73Z M406.81 208H413.03V191.72C414.77 189.98 416.03 189.05 417.94 189.05C420.26 189.05 421.28 190.32 421.28 194V208H427.5V193.24C427.5 187.28 425.3 183.72 420.18 183.72C416.96 183.72 414.55 185.42 412.48 187.45H412.35L411.89 184.32H406.81Z M444.72 208.59C450.65 208.59 456.1 204.02 456.1 196.16C456.1 188.29 450.65 183.72 444.72 183.72C438.76 183.72 433.35 188.29 433.35 196.16C433.35 204.02 438.76 208.59 444.72 208.59ZM444.72 203.52C441.47 203.52 439.69 200.64 439.69 196.16C439.69 191.72 441.47 188.8 444.72 188.8C447.94 188.8 449.76 191.72 449.76 196.16C449.76 200.64 447.94 203.52 444.72 203.52Z M473.22 208H482.14C491.4 208 497.28 202.76 497.28 192.18C497.28 181.65 491.4 176.66 481.8 176.66H473.22ZM479.48 202.92V181.69H481.38C487.26 181.69 490.9 184.57 490.9 192.18C490.9 199.8 487.26 202.92 481.38 202.92Z M503.81 208H510.03V184.32H503.81ZM506.94 180.47C509.06 180.47 510.54 179.16 510.54 177.08C510.54 175.05 509.06 173.7 506.94 173.7C504.74 173.7 503.35 175.05 503.35 177.08C503.35 179.16 504.74 180.47 506.94 180.47Z M524.34 208.59C530.47 208.59 533.77 205.29 533.77 201.11C533.77 196.75 530.3 195.14 527.17 193.96C524.64 193.03 522.48 192.39 522.48 190.66C522.48 189.31 523.49 188.38 525.65 188.38C527.38 188.38 529.03 189.22 530.73 190.41L533.52 186.64C531.57 185.12 528.91 183.72 525.48 183.72C520.07 183.72 516.64 186.73 516.64 190.96C516.64 194.93 519.98 196.75 522.99 197.89C525.48 198.86 527.93 199.67 527.93 201.44C527.93 202.92 526.88 203.94 524.51 203.94C522.27 203.94 520.28 202.97 518.16 201.36L515.33 205.29C517.7 207.24 521.17 208.59 524.34 208.59Z M549.48 208.59C552.1 208.59 554.97 207.7 557.22 205.72L554.76 201.61C553.45 202.71 551.89 203.52 550.15 203.52C546.73 203.52 544.27 200.64 544.27 196.16C544.27 191.72 546.73 188.8 550.36 188.8C551.68 188.8 552.78 189.35 553.96 190.32L556.92 186.39C555.19 184.82 552.94 183.72 550.03 183.72C543.6 183.72 537.93 188.29 537.93 196.16C537.93 204.02 542.96 208.59 549.48 208.59Z M572.5 208.59C578.42 208.59 583.88 204.02 583.88 196.16C583.88 188.29 578.42 183.72 572.5 183.72C566.54 183.72 561.12 188.29 561.12 196.16C561.12 204.02 566.54 208.59 572.5 208.59ZM572.5 203.52C569.24 203.52 567.47 200.64 567.47 196.16C567.47 191.72 569.24 188.8 572.5 188.8C575.71 188.8 577.53 191.72 577.53 196.16C577.53 200.64 575.71 203.52 572.5 203.52Z M595.31 208H602.5L610.41 184.32H604.45L600.98 196.12C600.34 198.44 599.71 200.89 599.07 203.31H598.86C598.19 200.89 597.59 198.44 596.92 196.12L593.49 184.32H587.23Z M625.57 208.59C628.48 208.59 631.49 207.58 633.81 205.97L631.7 202.16C629.96 203.22 628.31 203.77 626.41 203.77C622.86 203.77 620.32 201.78 619.81 197.93H634.4C634.57 197.34 634.7 196.2 634.7 195.06C634.7 188.46 631.32 183.72 624.8 183.72C619.18 183.72 613.77 188.5 613.77 196.16C613.77 203.98 618.93 208.59 625.57 208.59ZM619.69 193.75C620.19 190.32 622.39 188.55 624.89 188.55C627.98 188.55 629.37 190.58 629.37 193.75Z M640.72 208H646.94V193.87C648.29 190.45 650.49 189.22 652.31 189.22C653.33 189.22 654 189.35 654.85 189.6L655.86 184.23C655.19 183.94 654.42 183.72 653.11 183.72C650.66 183.72 648.12 185.42 646.39 188.5H646.26L645.8 184.32H640.72Z M662.14 217.47C667.42 217.47 669.96 214.3 672.03 208.72L680.45 184.32H674.49L671.23 195.31C670.64 197.51 670.05 199.8 669.54 201.99H669.33C668.65 199.71 668.06 197.43 667.34 195.31L663.58 184.32H657.32L666.54 207.53L666.11 208.97C665.44 211.05 664.08 212.57 661.67 212.57C661.12 212.57 660.45 212.4 660.02 212.27L658.88 217.05C659.81 217.3 660.74 217.47 662.14 217.47Z';
  /* 2026-12-10 4안(심플·고급 LLANO) 대표 로고 — A4 리포트 인쇄에서도 깨지지 않게 인라인 SVG */
  var LOGO_V4_BODY = '<g id="mark" transform="scale(0.16835)"><path fill-rule="evenodd" d="M497.4 3.1 L485.0 13.2 L380.2 102.2 L379.2 104.0 L379.0 490.0 L379.2 492.8 L380.2 493.8 L386.0 494.0 L391.0 493.0 L399.9 492.8 L401.4 491.8 L401.9 490.0 L402.2 117.0 L403.2 115.4 L410.0 109.2 L457.0 69.2 L473.0 56.2 L474.9 55.4 L475.8 55.6 L476.8 57.1 L477.2 170.0 L480.0 174.0 L495.9 187.5 L497.4 188.0 L497.8 187.6 L498.0 6.0Z" fill="#004020"/><path fill-rule="evenodd" d="M477.6 189.1 L477.0 192.0 L477.2 489.8 L479.1 490.9 L483.8 490.8 L484.8 489.8 L485.0 215.0 L485.6 211.2 L487.1 210.4 L489.0 210.8 L491.0 212.2 L535.0 251.0 L539.8 256.0 L540.8 258.0 L541.2 491.8 L542.2 492.8 L547.9 492.8 L549.4 491.8 L550.0 489.0 L549.8 254.0 L547.9 251.0 L541.0 244.0 L482.0 192.2Z" fill="#C19423"/><path fill-rule="evenodd" d="M5.1 591.4 L35.0 581.7 L63.0 573.4 L107.0 562.4 L158.0 552.2 L194.0 546.2 L229.0 541.2 L243.0 539.8 L254.0 538.0 L280.0 535.8 L284.0 535.0 L291.0 535.0 L295.0 534.2 L303.0 534.0 L308.0 533.0 L316.0 533.0 L321.0 532.0 L330.0 532.0 L335.0 531.0 L346.0 531.0 L351.0 530.0 L364.0 530.0 L369.0 529.0 L388.0 529.0 L394.0 528.0 L421.0 528.0 L428.0 527.0 L510.0 527.0 L518.0 528.0 L547.0 528.0 L553.0 529.0 L571.0 529.0 L576.0 530.0 L588.0 530.0 L593.0 531.0 L603.0 531.0 L608.0 532.0 L631.0 533.0 L636.0 534.0 L642.0 534.0 L647.0 535.0 L654.0 535.0 L659.0 536.0 L664.0 536.0 L677.0 538.0 L684.0 538.2 L745.0 546.2 L788.0 553.2 L819.0 559.2 L855.0 567.4 L882.0 574.4 L906.0 581.4 L938.9 592.2 L921.0 581.8 L894.0 568.3 L883.0 563.4 L855.0 552.4 L831.0 544.0 L788.0 531.1 L744.0 520.4 L708.0 513.2 L685.0 509.2 L634.0 502.2 L628.0 501.8 L615.0 500.0 L610.0 500.0 L596.0 498.0 L589.0 498.0 L584.0 497.0 L575.0 497.0 L570.0 496.0 L558.0 496.0 L544.0 494.0 L514.0 494.0 L506.0 493.0 L430.0 493.0 L423.0 494.0 L385.0 494.0 L375.0 496.0 L364.0 496.0 L348.0 498.0 L339.0 498.0 L308.0 501.8 L302.0 502.2 L241.0 511.2 L192.0 521.4 L156.0 530.4 L122.0 540.4 L84.0 553.4 L49.0 567.8 L30.0 576.8 L18.0 583.4Z" fill="#007C44"/></g><g id="word" transform="translate(178.75,38.00) scale(0.36257)"><path fill-rule="evenodd" d="M479.6 7.6 L478.0 17.0 L478.0 27.0 L479.0 34.0 L479.0 81.0 L478.0 89.0 L478.0 101.0 L479.0 108.0 L479.0 120.0 L478.0 127.0 L478.0 147.0 L479.0 153.0 L479.0 157.0 L478.0 162.0 L478.6 165.6 L480.1 166.2 L520.8 166.2 L521.8 165.6 L522.0 49.0 L522.6 45.2 L524.1 44.2 L593.0 44.0 L596.8 44.6 L597.8 46.1 L598.2 165.6 L599.2 166.2 L641.4 166.1 L642.0 163.0 L642.0 30.0 L638.7 20.0 L636.8 17.0 L631.0 11.4 L628.0 9.8 L618.0 7.0 L483.0 7.0Z" fill="#004020"/><path fill-rule="evenodd" d="M147.2 8.2 L147.0 163.0 L147.6 166.1 L438.0 166.0 L445.0 166.9 L453.3 165.4 L452.7 163.0 L416.8 85.0 L385.7 16.0 L382.0 8.2 L380.8 7.2 L340.0 7.0 L338.2 7.2 L337.6 8.2 L343.8 23.0 L388.6 122.0 L390.6 127.9 L389.8 129.4 L388.0 129.9 L329.1 129.8 L327.6 128.8 L327.4 127.0 L349.2 73.1 L349.3 71.6 L348.8 71.2 L346.0 71.0 L338.0 72.0 L311.0 71.8 L309.4 72.4 L305.4 81.0 L287.0 126.0 L285.8 127.9 L284.0 129.4 L280.0 130.0 L196.0 130.0 L192.2 129.4 L191.2 127.9 L190.8 8.2 L189.8 7.2 L150.0 7.0 L148.2 7.2Z" fill="#004020"/><path fill-rule="evenodd" d="M1.6 7.6 L1.0 11.0 L1.0 162.0 L1.6 165.6 L3.1 166.2 L122.4 166.1 L123.0 164.0 L122.8 131.2 L121.8 130.2 L49.0 129.8 L47.2 128.8 L46.2 127.0 L45.8 8.2 L44.8 7.2 L4.0 7.0Z" fill="#004020"/><path fill-rule="evenodd" d="M750.0 0.0 L741.0 1.2 L728.0 4.1 L715.0 9.3 L703.0 16.4 L699.0 19.4 L688.2 30.0 L683.4 36.0 L678.8 43.0 L674.8 51.0 L670.7 62.0 L668.0 75.0 L668.0 95.0 L669.4 103.0 L672.0 112.0 L674.8 119.0 L678.8 127.0 L687.2 139.0 L698.0 149.8 L710.0 158.2 L722.0 164.2 L729.0 166.6 L738.0 168.8 L746.0 170.0 L764.0 170.0 L776.0 167.9 L784.0 165.6 L799.0 158.7 L813.0 148.8 L822.8 139.0 L832.2 125.0 L838.6 110.0 L840.8 101.0 L842.0 94.0 L842.0 76.0 L840.6 68.0 L838.3 59.0 L836.2 53.0 L831.7 44.0 L822.8 31.0 L814.0 22.2 L802.0 13.4 L794.0 8.8 L787.0 6.0 L779.0 3.4 L769.0 1.2 L761.0 0.0ZM750.0 39.0 L760.0 39.0 L767.0 40.4 L775.0 43.5 L784.0 49.2 L791.8 57.0 L795.2 62.0 L798.2 68.0 L800.3 74.0 L802.0 83.0 L800.8 93.0 L798.6 101.0 L795.6 107.0 L790.0 115.0 L784.0 120.8 L775.0 126.2 L766.0 129.6 L758.0 131.0 L753.0 131.0 L743.0 129.3 L735.0 126.2 L726.0 120.8 L717.2 112.0 L713.8 107.0 L709.7 97.0 L708.0 89.0 L708.0 80.0 L709.4 74.0 L712.3 66.0 L717.2 58.0 L726.0 49.2 L734.0 44.0 L742.0 40.7Z" fill="#004020"/></g>';
  function logoSvg(h) {
    /* 2026-12-18 대표님 확정 — 공식 트레이드 로고 (딥 에메랄드 바탕 + 입체 나뭇잎 원형 L + 민트 LLANO · 비율 1144:516) */
    var w = (h * 1144 / 516).toFixed(1);
    return '<img class="ll-logo" src="https://llano.co.kr/assets/llano_trade_logo_clean.png?v=20261219clean" width="' + w + '" height="' + h + '" alt="LLANO Discovery" style="display:block;height:' + h + 'px;width:auto">';
  }
  function brokerUrl(addr, which) {
    var q = encodeURIComponent(String(addr || '').replace(/\s+/g, ' ').trim() + ' 공인중개사');
    return which === 'naver' ? 'https://map.naver.com/p/search/' + q : 'https://map.kakao.com/link/search/' + q;
  }
  function secHead(n, title, en, em) {
    return '<section class="rp-sec"><div class="rp-secnum">' + n + '</div>' +
      '<h3 class="rp-h">' + title + (em ? ' <em>' + em + '</em>' : '') + '<span>' + en + '</span></h3>';
  }
  function kvTable(rows, cls) {
    var body = rows.filter(Boolean).map(function (r) {
      if (!r) return '';
      return '<tr' + (r[3] ? ' class="' + r[3] + '"' : '') + '><th>' + r[0] + '</th><td' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + r[1] + '</td></tr>';
    }).join('');
    return '<table class="rt kvr' + (cls ? ' ' + cls : '') + '">' + body + '</table>';
  }
  function kpis(items) {
    return '<div class="rp-kpis">' + items.map(function (x) {
      return '<div class="rp-kpi"><span>' + x[0] + '</span><b' + (x[2] ? ' class="' + x[2] + '"' : '') + '>' + x[1] + '</b></div>';
    }).join('') + '</div>';
  }

  /* ───────────── 머리글 ───────────── */
  /* 물건 유형별 권리분석 이름 (2026-12-10)
     · 법원경매 물건 → ⚖️ 경매 권리분석 / NPL 채권·등록 물건 → 💼 NPL 권리분석
     · 순수 토지 → 🏞️ 토지 권리분석 / 그 밖의 주소 → 🏠 일반 부동산 권리분석
     리포트 상단 배지와 권리 섹션 제목이 같은 이름을 씁니다. */
  function docKind(c) {
    if (c.auction) return { icon: '⚖️', label: '경매 권리분석', cls: 'kind-auction' };
    var npl = c.npl || (c.j && c.j.npl) || null;
    var nItems = npl ? (npl.items || (npl.ok === false ? [] : [npl])) : [];
    var regNpl = [];
    try {
      if (typeof global.LLANO_FIND_CASES === 'function') {
        regNpl = (global.LLANO_FIND_CASES(c.jibunAddr, c.roadAddr) || []).filter(function (x) {
          return !/타경|타채|타합|타기/.test(String((x && x.caseNo) || ''));
        });
      }
    } catch (eN) { regNpl = []; }
    if (nItems.length || regNpl.length) return { icon: '💼', label: 'NPL 권리분석', cls: 'kind-npl' };
    if (c.type === 'land') return { icon: '🏞️', label: '토지 권리분석', cls: 'kind-land' };
    return { icon: '🏠', label: '일반 부동산 권리분석', cls: 'kind-prop' };
  }
  function headHtml(c) {
    var b = c.b, d = c.d || {};
    var meta = TYPE_META[c.type] || TYPE_META.resi;
    var kd = docKind(c);
    var tn = titleName(c);
    var title = (tn ? tn + (b && b.names && b.names.length > 1 ? ' 외 ' + (b.names.length - 1) + '동' : '') : '') || (c.unit && c.unit.unitBldNm) || c.jibunAddr;
    if (c.auction) {
      var unitTxt = '';
      if (c.hoNm) unitTxt = (c.dongNm ? c.dongNm + ' ' : '') + c.hoNm + '호';
      else if (d.addr && b && d.addr.indexOf(String(b.name || '###')) >= 0) {
        var m = String(d.addr).match(/(\d+층\s*\d+호|\d+호)/);
        if (m) unitTxt = m[1];
      }
      if (unitTxt) title += ' ' + unitTxt;
    }
    var sub1, sub2;
    if (c.auction) {
      sub1 = esc(d.caseNo || '사건번호 미확인') + ' · ' + esc(d.court || '법원 미확인') +
        (d.dept ? ' ' + esc(d.dept) : '') + ' · 매각기일 ' + esc(ymdP(d.bidDate)) + (d.bidTime ? ' ' + esc(d.bidTime) : '');
      sub2 = esc(c.roadAddr || '') + (c.roadAddr ? ' (' + esc(c.jibunAddr) + ')' : esc(c.jibunAddr));
    } else {
      sub1 = '지번 조회 · ' + meta.label + ' · ' + (c.hasAI ? 'AI 추정 감정가 산출' : (c.type === 'land' && num(c.areaValue) ? '토지 실거래·공시지가 기준' : 'AI 추정 감정가 산출 보류')) +
        (c.hoNm ? ' · ' + esc((c.dongNm ? c.dongNm + ' ' : '') + c.hoNm + '호') : '');
      sub2 = (c.roadAddr ? esc(c.roadAddr) + ' (' + esc(c.jibunAddr) + ')' : esc(c.jibunAddr));
    }
    var stampVal, stampSub;
    if (c.auction && num(d.low) && c.hasAI) {
      var _sp = Math.max(0, Math.round((1 - num(d.low) / c.total) * 1000) / 10);
      stampVal = (_sp > 0 ? '-' : '') + _sp + '%';
      stampSub = 'VS AI 추정';
    } else if (c.hasAI) {
      stampVal = perPyeongTxt(c.perPyeong);
      stampSub = 'AI 추정 평당';
    } else if (c.type === 'land' && c.landRep && num(c.landRep.officialValue)) {
      /* 순수 토지 — 금액을 만들지 못했어도 국가 공부로 확인된 공시지가액을 크게 보여 줍니다. */
      stampVal = wonS(c.landRep.officialValue);
      stampSub = '공시지가액 (국가 공부)';
    } else {
      stampVal = '산출 보류';
      stampSub = '면적·실거래 부족';
    }
    var id = 'LD-' + String((c.j && c.j.resolved && c.j.resolved.bdMgtSn) || c.jibunAddr).replace(/[^0-9]/g, '').slice(-8) + '-' + String(ymdOf(c.j && c.j.fetchedAt) || '').replace(/-/g, '');
    var srcs = c.auction ? ['법원 매각공고', '국토부 실거래가', '등기·명세서', '자체 모델'] : ['국토부 실거래가', '건축물대장', '자체 모델', '공시지가'];

    return '<div class="rp-head"><div>' +
      '<div class="rp-brand">' + logoSvg(36) + '<span>Property Research Report</span></div>' +
      '<div class="rp-kind ' + kd.cls + '">' + kd.icon + ' ' + esc(kd.label) + '</div>' +
      '<h2>' + esc(title) + '</h2>' +
      '<div class="sub">' + sub1 + '</div>' +
      '<div class="sub">' + sub2 + '</div>' +
      '</div><div class="rp-stamp"><b>' + esc(stampVal) + '</b><span>' + stampSub + '</span></div></div>' +
      '<div class="rp-meta"><span>REPORT ' + esc(id) + ' · AS OF ' + esc(ymdOf(c.j && c.j.fetchedAt) || ymdOf(c.j && c.j.fetchedAt)) + ' · ' + esc(meta.label) + ' · ' + esc(kd.label) + '</span>' +
      '<span class="srcs">' + srcs.map(function (s) { return '<span class="src">' + s + '</span>'; }).join('') + '</span></div>' +
      (function () {
        var tm = c.j && c.j.__llanoTiming;
        if (!tm) return '';
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px">' +
          '<span style="display:inline-flex;align-items:center;gap:5px;background:#F0FDF4;border:1px solid #86EFAC;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:900;color:#166534">⏱ 분석 완료 (' + esc(tm.sec) + '초)</span>' +
          '<span style="display:inline-flex;align-items:center;gap:5px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;color:#334155;font-variant-numeric:tabular-nums">🕒 기준 시각 ' + esc(tm.at) + '</span>' +
          '</div>';
      })();
  }

  /* ───────────── ⓿ 물건 상태 스트립 (리포트 상단) ───────────── */
  function statusStrip(c) {
    var j = c.j || {}, geo = c.geo || {}, d = c.d || {};
    var au = j.auction || {}, ob = j.onbid || {};
    var items = au.items || [];
    var same = items.filter(function (x) { return sameJibunItem(x, geo); });
    var reg = [];
    try { if (typeof global.LLANO_FIND_CASES === 'function') reg = global.LLANO_FIND_CASES(c.jibunAddr, c.roadAddr) || []; } catch (eR) { reg = []; }
    var obSame = ((ob.ok && ob.items) ? ob.items : []).filter(function (x) { return x && x.sameJibun; });
    var obAll = (ob.ok && ob.items) ? ob.items : [];
    function chip(label, txt, on) {
      return '<div style="flex:1 1 0;min-width:118px;background:#fff;border:1px solid ' + (on ? '#F0B4AD' : '#E2E8F0') + ';border-left:4px solid ' + (on ? '#B91C1C' : '#94A3B8') + ';padding:7px 10px">' +
        '<span style="display:block;font-size:11px;font-weight:800;color:#64748B;letter-spacing:.02em">' + esc(label) + '</span>' +
        '<b style="display:block;font-size:12.5px;margin-top:2px;color:' + (on ? '#991B1B' : '#334155') + '">' + txt + '</b></div>';
    }
    var aTxt, aOn = false;
    if (c.auction) { aOn = true; aTxt = '진행 중 · ' + esc(d.caseNo || '사건번호 미확인'); }
    else if (same.length) { aOn = true; aTxt = '진행 중 ' + same.length + '건 · ' + esc(same[0].caseNo || ''); }
    else aTxt = '미확인(공개 DB 없음)';
    var oTxt = obSame.length ? '입찰 중 ' + obSame.length + '건' : ((c.type === 'land' && num(obAll.length)) ? '같은 지번 없음 · 지역 ' + obAll.length + '건' : '미확인(공개 DB 없음)');
    var nTxt = '미확인(NPL 5사 대조 전)';
    var gTxt = reg.length ? '라노 등록 ' + reg.length + '건' : '미확인(등록 없음)';
    return '<div style="display:flex;gap:1px;flex-wrap:wrap;margin:10px 0 4px">' +
      chip('법원경매', aTxt, aOn) + chip('온비드 공매', oTxt, obSame.length > 0) +
      chip('NPL 채권', nTxt, false) + chip('일반 매물', gTxt, reg.length > 0) + '</div>';
  }

  /* ───────────── ① 물건 기본내역 ───────────── */
  function baseSection(c, brief) {
    var b = c.b, d = c.d || {}, rp = resiProfile(c);
    var rows = [], meta = TYPE_META[c.type];
    if (c.auction) {
      rows.push(['사건번호', '<b>' + esc(d.caseNo || '—') + '</b> <span class="mini">' + esc(d.kind || '') + '</span>']);
      rows.push(['관할 법원 · 계', esc(d.court || '—') + (d.dept ? ' ' + esc(d.dept) : '') + (d.tel ? ' <span class="mini">☎ ' + esc(d.tel) + '</span>' : '')]);
      rows.push(['물건 종류 · 면적', esc(d.use || meta.label) + (d.bldArea ? ' · 건물 ' + m2(d.bldArea) : '') + (d.landArea ? ' · 대지 ' + m2(d.landArea) : '')]);
      rows.push(['매각기일 · 유찰', esc(ymdP(d.bidDate)) + (d.bidTime ? ' ' + esc(d.bidTime) : '') + ' · ' + (num(d.fails) ? num(d.fails) + '회 유찰 (이번 ' + (num(d.fails) + 1) + '회차)' : '유찰 없음')]);
      rows.push(['감정가 · 최저가', wonS(d.appraisal) + ' / <b>' + wonS(d.low) + '</b>' + (num(d.appraisal) && num(d.low) ? ' <span class="mini">(감정가의 ' + Math.round(num(d.low) / num(d.appraisal) * 100) + '%)</span>' : '')]);
      rows.push(['입찰보증금', won(d.deposit) + (num(d.depositRate) ? ' <span class="mini">최저가의 ' + num(d.depositRate) + '%</span>' : '')]);
      rows.push(['청구금액 · 채권총액', (num(d.claim) ? wonS(d.claim) : '—') + ' / ' + (num(d.debtTotal) ? wonS(d.debtTotal) : '—') + ' <span class="mini">경매마당 공고 요약</span>']);
      rows.push(['소재지', esc(d.addr || c.jibunAddr) + '<br><span class="mini">지번 ' + esc(d.jibunAddr || c.jibunAddr) + (d.roadAddr ? ' · 도로명 ' + esc(d.roadAddr) : '') + '</span>']);
      if (b) rows.push(['건축물대장', esc(b.name || '—') + ' · ' + esc(b.mainPurps || '—') + (b.etcPurps ? ' / ' + esc(spPurps(b.etcPurps)) : '') + ' · 연면적 ' + m2(num(b.totArea) || rp.tot) +
        (rp.hhld ? ' · ' + comma(rp.hhld) + '세대' : (num(b.hoCnt) ? ' · ' + comma(b.hoCnt) + '호' : '')) + ' · 준공 ' + (useTxt(b.useAprDay) ? ymd(b.useAprDay) : '—')]);
      /* 2026-12-10 : 경매·공매로 잡힌 토지도 용도지역·건축 상한을 같이 (src/llano_buildable.js) */
      try {
        if (c.type === 'land') {
          var _adb = (global.LLANO_BUILDABLE ? global.LLANO_BUILDABLE.rows(c) : []);
          for (var _ai = 0; _ai < _adb.length; _ai++) rows.push(_adb[_ai]);
        }
      } catch (eADB) { }
    } else {
      rows.push(['소재지 (도로명)', c.roadAddr ? esc(c.roadAddr) : noData('도로명 주소 미확인 — 지번으로 조회')]);
      rows.push(['지번', '<b>' + esc(c.jibunAddr || c.addr) + '</b>']);
      rows.push(['건물명', b ? esc(shortName(b) || b.name || '건축물대장에 이름 없음') + (num(b.buildingCount) > 1 ? ' <span class="mini">같은 지번 ' + b.buildingCount + '개동</span>' : '') : noData('건축물대장 미확인')]);
      if (c.type === 'land') {
        var _ol = c.ol || {};
        var _ok = (_ol.status === 'ok');
        rows.push(['지목', _ok && _ol.jibuk ? '<b>' + esc(_ol.jibuk) + '</b>' : (b && b.jimok ? esc(b.jimok) : noData('토지이음·토지대장에서 확인'))]);
        rows.push(['용도지역', _ok && _ol.useZone ? esc(_ol.useZone) : (b && b.zones && b.zones.length ? esc(b.zones.join(' · ')) : noData('토지이음에서 확인'))]);
        rows.push(['필지면적', c.areaValue ? m2(c.areaValue) + ' (' + pyung(c.areaValue) + ')' : (_ok && num(_ol.area) ? m2(_ol.area) + ' (' + pyung(_ol.area) + ') <span class="mini">토지특성정보</span>' : (num(b && b.platAreaAll) ? m2(b.platAreaAll) : noData('면적 미확인')))]);
        rows.push(['건축 가능성', b && (num(b.bcRatAll) || num(b.vlRatAll)) ? '건폐율 ' + comma(b.bcRatAll) + '% · 용적률 ' + comma(b.vlRatAll) + '% <span class="mini">표제부 기준</span>' : '아래 법정 상한 참고 <span class="mini">실제 가능 여부는 지자체 조례·토지이음</span>']);
        /* 2026-12-10 : 용도지역별 법정 건폐율·용적률 상한과 최대 건축 가능 면적 (src/llano_buildable.js) */
        try {
          var _bd = (global.LLANO_BUILDABLE ? global.LLANO_BUILDABLE.rows(c) : []);
          for (var _bi = 0; _bi < _bd.length; _bi++) rows.push(_bd[_bi]);
        } catch (eBD) { }
        rows.push(['형상 · 도로 접면', _ok && (_ol.terrain || _ol.roadSide || _ol.useSittn)
          ? esc([_ol.useSittn, _ol.terrain, _ol.roadSide ? _ol.roadSide + ' 접면' : ''].filter(Boolean).join(' · '))
          : noData('현장·토지이음 확인 (맹지 여부 포함)')]);
        rows.push(['개별공시지가', olTxt(c)]);
      } else {
        rows.push(['주용도', b ? esc(b.mainPurps || '—') + (b.etcPurps ? ' / ' + esc(spPurps(b.etcPurps)) : '') : noData('건축물대장 미확인')]);
        rows.push([c.type === 'resi' ? '전용면적 (기준)' : '연면적 (기준)',
          (c.areaValue ? m2(c.areaValue) + ' (' + pyung(c.areaValue) + ') <span class="mini">' + esc(c.areaLabel || '') + '</span>' : noData('면적 미확인'))]);
        rows.push(['연면적 · 대지면적', (rp.tot ? m2(rp.tot) : (num(b && b.totArea) ? m2(b.totArea) : '—')) + ' / ' + (rp.plat ? m2(rp.plat) : '—')]);
        rows.push(['준공일 · 연식', (rp.useApr ? ymd(rp.useApr) : '—') + (ageTxt(rp.useApr) ? ' <span class="mini">· ' + ageTxt(rp.useApr) + '</span>' : '')]);
        rows.push([c.type === 'resi' ? '층수 · 세대수' : '층수 · 호수',
          (rp.floors || (b && b.grndFlrCnt ? '지상 ' + comma(b.grndFlrCnt) + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : '') : '—')) + ' · ' +
          (rp.hhld ? comma(rp.hhld) + '세대' : (rp.ho ? comma(rp.ho) + '호' : (num(b && b.hoCnt) ? comma(b.hoCnt) + '호' : '—')))]);
        rows.push(['용적률 · 건폐율', (rp.vl ? comma(rp.vl) + '%' : '—') + ' / ' + (rp.bc ? comma(rp.bc) + '%' : '—')]);
        if (b && b.strct) rows.push(['구조', esc(b.strct)]);
        if (b && b.zones && b.zones.length) rows.push(['용도지역', esc(b.zones.join(' · '))]);
      }
    }
    var kp = c.auction
      ? [['감정가', wonS(d.appraisal)], ['이번 최저가', wonS(d.low), 'red'], ['AI 추정 시세', c.hasAI ? wonS(c.total) : '산출 보류'], ['입찰보증금(' + (num(d.depositRate) || 10) + '%)', wonS(num(d.low) * (num(d.depositRate) || 10) / 100)]]
      : (c.type === 'land'
        ? landKpis(c)
        : [['AI 추정 감정가', c.hasAI ? wonS(c.total) : '산출 보류', c.hasAI ? '' : 'red'], ['평당 (AI 추정)', c.hasAI ? perPyeongTxt(c.perPyeong) : '—'],
          [c.type === 'nrg' ? '연면적' : '전용/기준면적', c.areaValue ? m2(c.areaValue) : '미확인'],
          ['준공 · 연식', (rp.useApr ? ymd(rp.useApr) : '—') + (ageTxt(rp.useApr) ? ' · ' + ageTxt(rp.useApr) : '')]]);
    if (brief) return secHead(1, c.auction ? '사건 요약' : '물건 요약', 'Case') + kvTable(rows.slice(0, 5)) + '</section>';
    return secHead(1, c.auction ? '사건 기본내역' : '물건 기본내역', 'Case') +
      kvTable(rows) + kpis(kp) + '</section>';
  }

  /* 순수 토지 KPI — '산출 보류' 만 네 칸에 늘어놓으면 데이터가 없는 것처럼 보입니다.
     국가 공부로 확인된 공시지가액·지목·면적과 토지 시세를 먼저 보여 줍니다. */
  function landKpis(c) {
    var ol = c.ol || {}, L = c.landRep || {}, tr = L.trades || {};
    var area = num(c.areaValue || ol.area || L.area);
    var perM2 = num(ol.pricePerM2 || L.pricePerM2);
    var val = num(ol.value || L.officialValue) || (area && perM2 ? Math.round(area * perM2) : 0);
    var tradeTxt = (tr.ok && num(tr.count)) ? perPyeongTxt(tr.perPyeong)
      : (landJongStat(c) ? perPyeongTxt(landJongStat(c).perPyeong)
        : (num(tr.sigunguPerPyeong) ? perPyeongTxt(tr.sigunguPerPyeong) : '—'));
    return [
      ['공시지가액', val ? wonS(val) : '미확인', val ? '' : 'red'],
      ['지목 · 개별공시지가', (L.jibuk || ol.jibuk || '—') + (perM2 ? ' · ' + comma(perM2) + '/㎡' : '')],
      ['필지면적', area ? m2(area) + ' (' + pyung(area) + ')' : '미확인'],
      ['토지 시세 (평당)', tradeTxt, tradeTxt === '—' ? 'red' : '']
    ];
  }
  /* ───────────── ② 기일·유찰 (경매) / 건축물대장 상세 (일반) ───────────── */
  function scheduleSection(c) {
    var d = c.d || {};
    if (c.auction) {
      var rows = (d.gicheol || []).slice().sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : 1; });
      var body = '', lastIdx = rows.length - 1;
      var market = c.hasAI ? c.total : num(d.appraisal);
      if (rows.length) {
        body = rows.map(function (x, i) {
          var price = num(x.low);
          var vsApp = num(d.appraisal) && price ? Math.round(price / num(d.appraisal) * 100) : 0;
          var vsMkt = market && price ? (1 - price / market) * 100 : null;
          var cur = i === lastIdx;
          return '<tr' + (cur ? ' class="total"' : '') + '><td>' + esc(ymdP(x.date)) + (cur ? ' <em class="now">이번</em>' : '') + '</td>' +
            '<td class="num">' + (price ? wonS(price) : '—') + '</td>' +
            '<td class="num">' + (vsApp ? vsApp + '%' : '—') + '</td>' +
            '<td class="num">' + (vsMkt === null ? '—' : (vsMkt >= 0 ? '-' : '+') + Math.abs(vsMkt).toFixed(1) + '%') + '</td>' +
            '<td>' + esc(x.result || '') + (x.place ? ' <span class="mini">' + esc(x.place) + '</span>' : '') + '</td></tr>';
        }).join('');
        var html = '<table class="rt ladder"><thead><tr><th>기일</th><th style="text-align:right">최저매각가</th><th style="text-align:right">감정가 대비</th><th style="text-align:right">AI 시세 대비</th><th>결과 · 장소</th></tr></thead><tbody>' + body + '</tbody></table>' +
          '<p class="rp-note">회차별 최저매각가는 경매마당 기일내역에 공고된 값입니다. 법원 경매는 1회 유찰마다 감정가의 20~30%씩 낮아지며(사건별 상이), 실제 저감률은 법원·사건별로 다릅니다. 기일 전 변경·취하가 있을 수 있으니 입찰 전 대법원 경매정보에서 다시 확인하세요.</p>';
        return secHead(2, '기일 및 유찰 내역', 'Schedule') + html + '</section>';
      }
      return secHead(2, '기일 및 유찰 내역', 'Schedule') +
        kvTable([['유찰 횟수', num(d.fails) ? num(d.fails) + '회 (이번 ' + (num(d.fails) + 1) + '회차)' : '유찰 없음'],
          ['매각기일', esc(ymdP(d.bidDate)) + (d.bidTime ? ' ' + esc(d.bidTime) : '')],
          ['최저매각가', wonS(d.low) + ' <span class="mini">감정가의 ' + (num(d.appraisal) ? Math.round(num(d.low) / num(d.appraisal) * 100) : '—') + '%</span>'],
          ['기일내역 원문', noData('경매마당 기일내역이 조회되지 않았습니다 — 사건번호로 대법원 경매정보 확인')]]) + '</section>';
    }

    /* 일반 주소 — 건축물대장 상세 (①과 겹치지 않게 동별 구성·구조·확인항목) */
    var b = c.b, rp = resiProfile(c);
    if (c.type === 'land') {
      /* 2026-12-10 : 용도지역별 법정 건폐율·용적률 상한과 최대 건축 가능 면적 (src/llano_buildable.js) */
      var _bld = (global.LLANO_BUILDABLE || null);
      var _bz = null, _bArea = 0;
      try { _bz = _bld ? _bld.find(_bld.zoneOf(c)) : null; _bArea = _bld ? _bld.areaOf(c) : 0; } catch (eBZ) { _bz = null; }
      var _bLawTxt = _bz ? '법정 상한 건폐 ' + _bz.bc + '% · 용적 ' + _bz.vlMin + '~' + _bz.vlMax + '%' : '';
      var _bMaxTxt = (_bz && _bArea > 0) ? ('바닥 ' + m2(_bArea * _bz.bc / 100) + ' · 연면적 ' + m2(_bArea * _bz.vlMax / 100)) : '';
      var landRows = [
        ['지목', (c.ol && c.ol.status === 'ok' && c.ol.jibuk) ? esc(c.ol.jibuk) : (b && b.jimok ? esc(b.jimok) : noData('조회 데이터 없음 · 토지이음/토지대장'))],
        ['용도지역', (c.ol && c.ol.status === 'ok' && c.ol.useZone) ? esc(c.ol.useZone) : (b && b.zones && b.zones.length ? esc(b.zones.join(' · ')) : noData('조회 데이터 없음 · 토지이음'))],
        ['대지면적', c.areaValue ? m2(c.areaValue) + ' (' + pyung(c.areaValue) + ')' : ((c.ol && num(c.ol.area)) ? m2(c.ol.area) + ' (' + pyung(c.ol.area) + ') <span class="mini">토지특성정보</span>' : (num(b && b.platAreaAll) ? m2(b.platAreaAll) : noData('면적 미확인')))],
        ['건폐율 · 용적률', (num(b && b.bcRatAll) ? comma(b.bcRatAll) + '%' : (_bz ? comma(_bz.bc) + '%' : '—')) + ' / ' + (num(b && b.vlRatAll) ? comma(b.vlRatAll) + '%' : (_bz ? comma(_bz.vlMin) + '~' + comma(_bz.vlMax) + '%' : '—')) + (_bLawTxt ? ' <span class="mini">' + _bLawTxt + (b && num(b.bcRatAll) ? '' : ' (법정 상한)') + '</span>' : ' <span class="mini">용도지역 상한은 토지이음</span>')],
        ['건축 가능 면적', (c.areaValue && num(b && b.bcRatAll)) ? '바닥 ' + m2(c.areaValue * num(b.bcRatAll) / 100) + ' · 연면적 ' + m2(c.areaValue * num(b.vlRatAll) / 100) : (_bMaxTxt ? _bMaxTxt + ' <span class="mini">' + _bz.name + ' 법정 상한</span>' : noData('면적·건폐율 확인 필요'))],
        ['도로 접면 · 형상', (c.ol && c.ol.status === 'ok' && (c.ol.roadSide || c.ol.terrain)) ? esc([c.ol.terrain, c.ol.roadSide ? c.ol.roadSide + ' 접면' : ''].filter(Boolean).join(' · ')) : noData('조회 데이터 없음 · 현장/토지이음 확인')],
        ['지적도 · 경계', noData('조회 데이터 없음 · 한국국토정보공사 경계점좌표')],
        ['개별공시지가', olTxt(c)]
      ];
      return secHead(2, '토지 상세 (지목·용도지역)', 'Detail') + kvTable(landRows) +
        '<p class="rp-note">건축물대장·토지 실거래에서 받은 값입니다. 지목·용도지역·개발행위허가는 <b>토지이음</b>에서 지번으로 다시 확인하세요.</p></section>';
    }

    var bl = (b && b.buildings) ? b.buildings : [];
    if (c.type === 'resi' && bl.length > 1) {
      var anyName = bl.some(function (x) { return x.name && x.name !== (b.name || ''); });
      var rows = bl.slice(0, 8).map(function (x, i) {
        return '<tr><td>' + (anyName ? esc(x.name || '—') : '표제부 ' + (i + 1)) + '</td><td class="num">' + (num(x.totArea) ? m2(x.totArea) : '—') + '</td>' +
          '<td class="num">' + (num(x.hhld) ? comma(x.hhld) + '세대' : (num(x.ho) ? comma(x.ho) + '호' : '—')) + '</td>' +
          '<td>' + (useTxt(x.useAprDay) ? ymd(x.useAprDay) : '—') + '</td></tr>';
      }).join('');
      return secHead(2, '동별 규모 · 세대 구성', 'Complex') +
        '<table class="rt ladder"><thead><tr><th>동 (표제부)</th><th style="text-align:right">연면적</th><th style="text-align:right">세대수</th><th>사용승인</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<p class="rp-note">건축물대장 표제부의 동별 값 중 앞 ' + Math.min(8, bl.length) + '개 동입니다' + (bl.length > 8 ? ' (전체 ' + bl.length + '개 동)' : '') + '. 단지 전체 세대수는 ' + (rp.hhld ? comma(rp.hhld) + '세대' : '조회값 없음') + '입니다. 표제부에 동 이름이 같아 순번으로 표기했습니다.</p>' +
        kvTable([
          ['층수 · 구조', (rp.floors || '—') + ' · ' + (b && b.strct ? esc(b.strct) : noData('조회 데이터 없음'))],
          ['호수', num(b && b.hoCnt) ? comma(b.hoCnt) + '호' : noData('표제부에 호수 없음')],
          ['위반건축물 표시', noData('조회 데이터 없음 · 건축물대장 발급본')],
          ['주차 · 난방 · 승강기', noData('조회 데이터 없음 · 건축물대장/관리사무소')]
        ]) + '</section>';
    }

    var rows2 = [
      ['건축면적 (바닥)', num(b && b.archArea) ? m2(b.archArea) : noData('표제부에 없음')],
      ['건폐율 · 용적률', (rp.bc ? comma(rp.bc) + '%' : '—') + ' / ' + (rp.vl ? comma(rp.vl) + '%' : '—') + ' <span class="mini">표제부 기준</span>'],
      ['지상 · 지하 층수', (rp.floors || '—')],
      [c.type === 'resi' ? '총 세대수 · 호수' : '호수 (전유부 단위)', (rp.hhld ? comma(rp.hhld) + '세대' : '—') + (num(b && b.hoCnt) ? ' · ' + comma(b.hoCnt) + '호' : '')],
      ['구조', b && b.strct ? esc(b.strct) : noData('건축물대장 미확인')],
      ['위반건축물 표시', noData('조회 데이터 없음 · 건축물대장 표제부/전유부')],
      ['주차 · 난방 · 승강기', noData('조회 데이터 없음 · 건축물대장/현장')],
      ['용도지역', b && b.zones && b.zones.length ? esc(b.zones.join(' · ')) : noData('토지이음에서 확인')]
    ];
    return secHead(2, '건축물대장 상세', 'Detail') + kvTable(rows2) +
      '<p class="rp-note">건축물대장(건축HUB)에서 받은 값입니다. 위반건축물·불법 증축·용도변경 이력은 이 API에 없어 <b>건축물대장 발급본과 현장</b>에서 확인해야 합니다.</p></section>';
  }

  /* ───────────── ③ 권리·입차인 (경매) / 입지·확인권리 (일반) ───────────── */
  function rightsSection(c) {
    var d = c.d || {};
    var kd = docKind(c);
    if (c.auction) {
      var reg = d.registry || [];
      var base = null;
      for (var i = 0; i < reg.length; i++) if (/말소기준/.test(String(reg[i].note || ''))) { base = reg[i]; break; }
      var tenants = d.tenants || [];
      var assumeSum = 0, assumeN = 0;
      tenants.forEach(function (x) {
        var dp = num(x.deposit);
        if (dp > 1e12) return;
        if (x.assume === 'Y' || x.assume === true) { assumeSum += dp; assumeN++; }
      });
      var tenTxt;
      if (tenants.length) {
        tenTxt = '<b>' + tenants.length + '명</b> <span class="mini">' + tenants.map(function (x) {
          var dp = num(x.deposit);
          return esc(x.name || '이름 미확인') + (dp > 0 && dp < 1e12 ? ' ' + wonS(dp) : (dp > 1e12 ? ' 보증금 원문 확인' : '')) + (x.moveIn ? ' · 전입 ' + esc(ymd(x.moveIn)) : '');
        }).join(' / ') + '</span>';
      } else tenTxt = noData('매각물건명세서로 확인');
      var assumeTxt = assumeN
        ? '<em>' + wonS(assumeSum) + ' 인수 추정</em>'
        : (tenants.length ? noData2('조회 데이터에 인수 여부 없음 · 매각물건명세서 확인') : '0원 <span class="mini">임차인 조회 없음 — 명세서로 최종 확인</span>');
      var tl = '<div class="tl">' +
        '<div class="pt"><div class="d">기준선 (말소기준권리)</div><div class="t">' + (base ? esc(ymd(base.date)) + ' ' + esc(String(base.kind).replace(/\n/g, ' ')) + (num(base.amount) ? ' ' + wonS(base.amount) : '') + ' — 이 시점이 경매를 시작한 기준' : '등기부 원문에서 확인 필요') + '</div></div>' +
        '<div class="pt sold"><div class="d">이후 등기</div><div class="t">' + (reg.length ? '가압류·저당권·임차권등기는 매각대금에서 배당되고 <b>사라짐</b> — 내가 갚지 않음' : '등기부 원문 확인 필요') + '</div></div>' +
        '<div class="pt risk"><div class="d">내가 떠안는 것</div><div class="t">' + (assumeN ? '<b>' + wonS(assumeSum) + '</b> 보증금 인수' : '인수 부담 <b>조회 데이터 없음</b> — 매각물건명세서 원문 확인') + '</div></div>' +
        '</div>';
      var kv = [
        ['낙찰되면 사라지는 기준 빚', base ? '<b>' + esc(ymd(base.date)) + ' ' + esc(String(base.kind).replace(/\n/g, ' ')) + '</b>' + (num(base.amount) ? ' ' + wonS(base.amount) : '') : noData('법원 공고 원문에서 확인')],
        ['세입자 (임차인)', tenTxt],
        ['내가 떠안을 빚 총액', assumeTxt, 'num', assumeN ? 'total' : ''],
        ['확인 방법', '법원 열람 → <b>발급용 등기부</b> + 매각물건명세서 재확인']
      ];
      var occ = String(d.occupancy || '').replace(/\s+/g, ' ').slice(0, 400);
      var tip = '<div class="rp-tip"><b>매각물건명세 · 현황조사 요약</b><br>' +
        (occ ? esc(occ) : noData('현황조사 내용이 조회되지 않았습니다 — 매각물건명세서 원문 확인')) +
        (d.unpaid ? '<br>미납 관리비: ' + wonS(d.unpaid) : '') + '</div>';
      var special = '';
      var sp = reg.filter(function (x) { return x !== base && !/소유자|경매기입|경매개시/.test(String(x.kind)) && num(x.amount) > 0; }).slice(0, 4);
      if (sp.length) {
        special = '<ul class="rp-list warn">' + sp.map(function (x) {
          return '<li>' + esc(ymd(x.date)) + ' ' + esc(String(x.kind).replace(/\n/g, ' ')) +
            (num(x.amount) ? ' ' + wonS(x.amount) : '') + ' <span class="mini">(' + esc(x.gb || '') + esc(x.rank || '') + ') — 배당·말소 여부는 등기부 원문 확인</span></li>';
        }).join('') + '</ul>';
      } else if (tenants.length) {
        special = '<ul class="rp-list warn"><li>임차인 보증금·전입일·확정일자는 매각물건명세서 원문으로 확인해야 인수 여부가 확정됩니다.</li></ul>';
      }
      return secHead(3, kd.icon + ' ' + kd.label + ' · 임차인', kd.en || 'Auction Rights') +
        '<div class="rp-two"><div>' + tl + '</div><div>' + kvTable(kv) + '</div></div>' + tip + special + '</section>';
    }

    /* 일반 주소 — 입지·건축물 해설 + 확인해야 할 권리 */
    var b = c.b, meta = TYPE_META[c.type];
    var narrative = [];
    if (b) {
      narrative.push('이 지번의 건축물대장은 <b>' + esc(b.name || '이름 없음') + '</b>' + (num(b.buildingCount) > 1 ? ' (같은 지번 ' + b.buildingCount + '개동)' : '') +
        '이며 주용도는 <b>' + esc(b.mainPurps || '—') + '</b>' + (b.etcPurps ? ' / ' + esc(spPurps(b.etcPurps)) : '') + '입니다.');
      if (b.zones && b.zones.length) narrative.push('용도지역은 ' + esc(b.zones.join(' · ')) + '입니다.');
      if (useTxt(b.useAprDay)) narrative.push('사용승인일 ' + ymd(b.useAprDay) + '(' + ageTxt(b.useAprDay) + ')로, ' + (yearsOf(b) >= 30 ? '노후 건물이므로 설비·배관·수선 이력을 확인해야 합니다.' : '준공 연차가 길지 않아 잔여 수명은 상대적으로 양호합니다.'));
      if (c.type === 'nrg') narrative.push('상업·업무용 건물은 호실별 임대차(보증금·월세·관리비)가 가치를 좌우합니다. 이 리포트의 AI 추정가는 <b>연면적 × 상업·업무용 실거래 평당가</b> 기준이며 실제 임대수익과는 별개입니다.');
      if (c.type === 'resi' && NONRESI_RE.test(String(b.mainPurps || ''))) narrative.push('표제부 주용도가 ' + esc(b.mainPurps) + '로, 같은 지번에 상가 동이 섞인 단지입니다. 주거 실거래로 시세를 계산했으니 취득세·주택 수 산정은 세무에서 확인하세요.');
    } else {
      narrative.push('건축물대장에서 이 지번의 건축물을 확인하지 못했습니다(미등기·산 지번·번지 확인 필요). ' +
        (c.type === 'land'
          ? ((c.ol && c.ol.status === 'ok')
            ? '다만 <b>국토부 토지특성정보로 지목·면적·용도지역은 확인됐습니다</b> — 순수 토지로 보고 공시지가·토지 실거래 기준으로 계산했습니다. 건축 가능 여부는 토지이음·토지대장에서 다시 확인하세요.'
            : '지목·면적·용도지역을 토지이음과 토지대장에서 확인해야 AI 감정가와 건축 가능 면적을 계산할 수 있습니다.')
          : '동·호를 포함한 지번으로 다시 조회해 주세요.'));
    }
    if (c.hasAI && c.ap.basis) narrative.push('AI 추정 감정가는 ' + esc(c.ap.basis) + '.');
    var kv2 = [
      ['소유자 · 근저당 · 가압류', noData('조회 데이터 없음 · 인터넷등기소 발급용 등기부')],
      ['임차인 · 보증금 · 월세', noData('조회 데이터 없음 · 임대차계약서/확인설명서' + (c.type === 'resi' ? ' (전세 실거래는 아래 시세·전세 비교에서 조회)' : ''))],
      ['위반건축물 · 불법 증축', noData('조회 데이터 없음 · 건축물대장 발급본')],
      ['체납 관리비 · 공과금', noData('조회 데이터 없음 · 관리사무소/현장 확인')],
      ['토지이용계획 · 행위제한', (b && b.zones && b.zones.length) ? esc(b.zones.join(' · ')) + ' <span class="mini">토지이음에서 지구단위계획·행위제한 확인</span>' : noData('조회 데이터 없음 · 토지이음')]
    ];
    /* 2026-12-10 : 건축물이 있는 땅도 용도지역 상한을 한 줄로 (src/llano_buildable.js) */
    try {
      var _sr = (global.LLANO_BUILDABLE ? global.LLANO_BUILDABLE.summaryRow(c) : null);
      if (_sr) kv2.push(_sr);
    } catch (eSR) { }
    return secHead(3, kd.icon + ' ' + kd.label + ' · 입지 · 건축물', 'Rights & Site') +
      '<div class="rp-two"><div><div class="rp-tip">' + narrative.join(' ') + '</div></div><div>' + kvTable(kv2) + '</div></div>' +
      '<p class="rp-note">이 리포트는 공개 실거래·건축물대장만 조회합니다. <b>등기부 권리관계와 임대차는 조회하지 않으므로</b> 계약 전 반드시 발급용 등기부와 현장 확인이 필요합니다.</p></section>';
  }

  function noData2(txt) { return '<span class="nodata">' + esc(txt) + '</span>'; }

  /* ───────────── 진행 현황 · 물건 출처 (2026-12-09) ─────────────
     · 이 주소가 어디에 나와 있는지(경매마당·온비드·LLANO 등록·건축물대장·실거래)를
       조회된 사실만 적습니다. 조회되지 않으면 "없음"이라고 분명히 적고, 인근 사건을
       이 물건의 사건처럼 섞지 않습니다. */
  function sameJibunItem(it, geo) {
    var t = String((it && it.addr) || '') + ' ' + String((it && it.jibunAddr) || '');
    var jb = String((geo && geo.jibun) || '').trim();
    if (!jb) return false;
    var dong = String((geo && geo.dong) || '');
    if (dong && t.indexOf(dong) < 0) return false;
    var re = new RegExp('(^|[^0-9-])' + jb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^0-9-]|$)');
    return re.test(t);
  }
  function statusSection(c) {
    var j = c.j || {}, geo = c.geo || {}, d = c.d || {};
    var au = j.auction || {}, ob = j.onbid || {};
    var items = au.items || [];
    var same = items.filter(function (x) { return sameJibunItem(x, geo); });
    var near = items.filter(function (x) { return same.indexOf(x) < 0; });
    var scanned = num(au.scanned || au.total);

    /* LLANO에 등록된 사건 — 주소(동+번지) 대조로 실제 일치만 */
    var reg = [];
    try { if (typeof global.LLANO_FIND_CASES === 'function') reg = global.LLANO_FIND_CASES(c.jibunAddr, c.roadAddr) || []; } catch (eR) { reg = []; }
    var regAuc = reg.filter(function (x) { return /타경|타채|타합|타기/.test(String((x && x.caseNo) || '')); });

    /* ① 법원경매 */
    var auTxt;
    if (c.auction) {
      auTxt = '<b>진행 중 · ' + esc(d.caseNo || '사건번호 미확인') + '</b>' +
        '<br><span class="mini">' + esc(d.court || '법원 미확인') + (d.dept ? ' ' + esc(d.dept) : '') +
        ' · 매각기일 ' + esc(ymdP(d.bidDate)) + (d.bidTime ? ' ' + esc(d.bidTime) : '') +
        ' · ' + (num(d.fails) ? num(d.fails) + '회 유찰(이번 ' + (num(d.fails) + 1) + '회차)' : '유찰 없음') +
        ' · 감정 ' + wonS(d.appraisal) + ' / 최저 ' + wonS(d.low) + '</span>';
    } else if (same.length) {
      auTxt = same.slice(0, 3).map(function (x) {
        return '<b>' + esc(x.caseNo || '사건번호 미확인') + '</b> <span class="mini">' + esc(x.court || '') +
          (x.bidDate ? ' · 매각기일 ' + esc(ymdP(x.bidDate)) : '') + (num(x.fails) ? ' · ' + num(x.fails) + '회 유찰' : '') +
          ' · 최저 ' + wonS(x.low) + '</span>';
      }).join('<br>');
    } else if (regAuc.length) {
      auTxt = '<b>LLANO 등록 사건 ' + regAuc.length + '건</b> <span class="mini">(경매마당 실시간 일치 0건 · 아래 등록 정보로 확인)</span><br>' +
        regAuc.slice(0, 3).map(function (x) {
          return '<b>' + esc(x.caseNo || '') + '</b> <span class="mini">' + esc(x.court || '') +
            (x.bidDate ? ' · 매각기일 ' + esc(x.bidDate) : '') + (num(x.low) ? ' · 최저 ' + wonS(x.low) : '') + '</span>';
        }).join('<br>') +
        '<br><span class="mini">※ 기일·유찰은 바뀔 수 있어 대법원 경매정보에서 사건번호로 재확인하세요.</span>';
    } else if (near.length) {
      auTxt = '<b>이 지번의 사건은 조회되지 않았습니다</b> <span class="mini">(같은 지번 일치 0건 · 경매마당 ' + comma(scanned) + '건 스캔)</span>' +
        '<br><span class="mini">※ 아래는 같은 법원·도로 인근의 다른 주소 사건입니다 — 이 물건의 경매가 아닙니다.<br>' +
        near.slice(0, 2).map(function (x) {
          return esc(x.caseNo || '') + ' · ' + esc(String(x.addr || '').slice(0, 38)) + ' · 최저 ' + wonS(x.low);
        }).join('<br>') + '</span>';
    } else {
      auTxt = noData('미확인(공개 DB 기준 진행 내역 없음)') +
        '<br><span class="mini">경매마당 실시간 ' + comma(scanned) + '건 스캔 · 이 지번 일치 0건 — 대법원 경매정보에서 사건번호로 재확인</span>';
    }

    /* ② 온비드 공매 */
    var obItems = (ob.ok && ob.items) ? ob.items : [];
    var obSame = obItems.filter(function (x) { return x && x.sameJibun; });
    var obTxt;
    if (obSame.length) {
      obTxt = obSame.slice(0, 3).map(function (x) {
        return '<b>' + esc(String(x.name || '').slice(0, 44)) + '</b>' +
          '<br><span class="mini">' + (x.gonggoNo ? '공고번호 ' + esc(x.gonggoNo) + ' · ' : '') +
          '감정 ' + wonS(x.appraisal) + ' · 최저 ' + wonS(x.lowBid) + (x.round ? ' · ' + x.round + '회차' : '') +
          (x.fails ? ' · ' + x.fails + '회 유찰' : '') + (x.bidEnd ? ' · 입찰마감 ' + esc(ymd(x.bidEnd)) : '') + '</span>';
      }).join('<br>');
    } else if (ob.ok) {
      obTxt = noData('미확인(공개 DB 기준 같은 지번 입찰 중 공매 없음)') +
        '<br><span class="mini">' + esc(String((ob.region || geo.dong || '') + ' ' + (geo.sigungu && geo.sigungu.name ? geo.sigungu.name : '')).trim()) + ' 지역 ' + comma(num(ob.count)) + '건 조회</span>';
    } else {
      obTxt = noData('미확인(공개 DB 기준 입찰 중 공매 내역 없음)');
    }

    /* ③ NPL·LLANO 등록 */
    var npls = (j.npl && (j.npl.items || (j.npl.ok === false ? [] : [j.npl]))) || [];
    var regNpl = reg.filter(function (x) { return regAuc.indexOf(x) < 0; });
    var nplTxt;
    if (npls.length) {
      nplTxt = npls.slice(0, 3).map(function (x) {
        return '<b>' + esc(x.name || x.caseNo || 'NPL 물건') + '</b> <span class="mini">' + esc(x.company || x.court || '') + (x.balance ? ' · 채권 ' + wonS(x.balance) : '') + '</span>';
      }).join('<br>');
    } else if (regNpl.length) {
      nplTxt = regNpl.slice(0, 3).map(function (x) {
        return '<b>' + esc(x.caseNo || '') + '</b> <span class="mini">' + esc(x.court || '') + (x.name ? ' · ' + esc(String(x.name).slice(0, 34)) : '') + (x.bidDate ? ' · 기일 ' + esc(x.bidDate) : '') + '</span>';
      }).join('<br>');
    } else {
      nplTxt = noData('미확인(공개 DB 기준 NPL 채권 등록 내역 없음)') +
        (regAuc.length ? '<br><span class="mini">이 주소의 LLANO 등록 경매 사건 ' + regAuc.length + '건은 위 <b>법원경매</b>에 표시했습니다.</span>' : '<br><span class="mini">LLANO 등록 추천물건·NPL에 이 주소 없음 — NPL 5사 공개 목록과 대조 필요</span>');
    }

    /* ③-b 일반 매물 */
    var genTxt;
    if (regAuc.length || regNpl.length) {
      genTxt = '<b>라노 등록 물건 ' + (regAuc.length + regNpl.length) + '건</b> <span class="mini">아래 등록 정보·기일로 확인</span>';
    } else {
      genTxt = noData('미확인(공개 DB 기준 일반 매물 등록 내역 없음)') + '<br><span class="mini">주변 중개소 호가·매물 확인 필요 — 라노는 등록된 물건만 표시합니다</span>';
    }

    /* ④ 출처 */
    var t = c.t || {};
    var trLine = function (k, label) {
      var x = t[k];
      if (!x || !x.ok) return '';
      var n = x.sameJibun && x.sameJibun.count ? x.sameJibun.count : x.count;
      if (!n) return '';
      return [label, comma(num(n)) + '건 <span class="mini">' + esc(x.label || '') + ' · ' + esc(String(x.from || '').slice(0, 6)) + '~' + esc(String(x.to || '').slice(0, 6)) + (x.sameJibun && x.sameJibun.count ? ' · 같은 지번' : ' · 같은 동 전체') + '</span>'];
    };
    var srcRows = [];
    srcRows.push(['건축물대장 (건축HUB)', c.b ? esc(shortName(c.b) || c.b.name || '확인') + ' <span class="mini">' + esc(c.b.mainPurps || '') + (c.b.useAprDay ? ' · 사용승인 ' + esc(ymd(c.b.useAprDay)) : '') + '</span>' : noData('건축물대장 미확인')]);
    ['apt', 'rh', 'offi', 'nrg', 'land'].forEach(function (k) {
      var row = trLine(k, '국토부 ' + (k === 'apt' ? '아파트 매매' : k === 'rh' ? '연립·다세대 매매' : k === 'offi' ? '오피스텔 매매' : k === 'nrg' ? '상업·업무용 매매' : '토지 매매') + ' 실거래');
      if (row) srcRows.push(row);
    });
    if (c.rents && c.rents.ok) {
      var rj = (c.rents.sameJibun && c.rents.sameJibun.jeonse) || c.rents.jeonse || null;
      var rm = (c.rents.sameJibun && c.rents.sameJibun.monthly) || c.rents.monthly || null;
      srcRows.push(['국토부 전월세 실거래', (rj ? '전세 ' + comma(num(rj.count)) + '건' : '전세 0건') + (rm ? ' · 월세 ' + comma(num(rm.count)) + '건' : '') + ' <span class="mini">최근 6개월</span>']);
    }
    srcRows.push(['경매마당 실시간', (au.ok || scanned) ? comma(scanned) + '건 스캔 · 이 지번 일치 ' + same.length + '건' + (au.ok ? '' : ' (일부 응답 종료)') : noData('응답 없음 · 대법원 경매정보에서 확인')]);
    srcRows.push(['온비드 공매', ob.ok ? comma(num(ob.count)) + '건 조회 · 같은 지번 ' + obSame.length + '건' : noData('이 지역 입찰 물건 없음')]);
    srcRows.push(['개별공시지가', olTxt(c)]);
    srcRows.push(['LLANO AI 추정', c.hasAI ? won(c.total) + ' <span class="mini">평당 ' + perPyeongTxt(c.perPyeong) + ' · 표본 ' + comma(num(c.ap.sample && c.ap.sample.count)) + '건</span>' : noData('산출 보류')]);

    var q = encodeURIComponent(c.jibunAddr || c.roadAddr || '');
    return '<section class="rp-sec plain">' +
      '<h3 class="rp-h">진행 현황 · 물건 출처<span>Status &amp; Sources</span></h3>' +
      '<div class="rp-two"><div>' +
      '<h4 class="rp-sub">경매 · 공매 · NPL 진행 현황</h4>' +
      kvTable([
        ['법원경매', auTxt, 'val'],
        ['온비드 공매', obTxt, 'val'],
        ['NPL · LLANO 등록', nplTxt, 'val'],
        ['일반 매물', genTxt, 'val']
      ]) +
      '<div class="rp-tip">조회 시점 기준입니다. 기일 변경·취하·새 사건은 조회 후에도 생길 수 있어 <b>원문(대법원 경매정보·온비드·인터넷등기소)</b>으로 다시 확인해야 합니다.</div>' +
      '</div><div>' +
      '<h4 class="rp-sub">이 주소가 나온 자료</h4>' +
      kvTable(srcRows) +
      '<div class="src-links" style="margin-top:8px">' +
      '<a href="https://www.courtauction.go.kr/" target="_blank" rel="noopener"><b>대법원 경매정보\u00A0↗</b><span>사건번호·기일·공고문</span></a>' +
      '<a href="https://www.onbid.co.kr/" target="_blank" rel="noopener"><b>온비드 공매\u00A0↗</b><span>공고번호·입찰기간</span></a>' +
      '<a href="https://www.iros.go.kr/" target="_blank" rel="noopener"><b>인터넷등기소\u00A0↗</b><span>등기부 발급·열람</span></a>' +
      '<a href="https://rt.molit.go.kr/" target="_blank" rel="noopener"><b>국토부 실거래가\u00A0↗</b><span>매매·전월세 신고</span></a>' +
      '<a href="https://map.kakao.com/?q=' + q + '" target="_blank" rel="noopener"><b>지도에서 보기\u00A0↗</b><span>위치·주변 중개소</span></a>' +
      '</div></div></div></section>';
  }

  /* ───────────── 매수 · 매도 관점 요약 (2026-12-09) ─────────────
     · AI 추정 감정가와 실거래 중위만 근거로, 매수(실투자금·마지노선)와 매도(보수적 매도가·
       중개보수·양도세 안내)를 한 표에 정리합니다. 값이 없으면 계산하지 않고 그렇게 적습니다. */
  function buySellSection(c) {
    var bp = basePrice(c), mv = tradeMedian(c);
    var base = c.hasAI ? c.total : bp.v;
    var basis = c.hasAI
      ? ('AI 추정 감정가 ' + won(c.total) + ' (평당 ' + perPyeongTxt(c.perPyeong) + ' × ' + m2(c.areaValue) + ', 표본 ' + comma(num(c.ap.sample && c.ap.sample.count)) + '건 · 신뢰도 ' + esc(c.conf) + ')')
      : (bp.v ? (esc(bp.label) + ' ' + won(bp.v)) : '');
    if (!base) {
      return '<section class="rp-sec plain"><h3 class="rp-h">매수 · 매도 관점 요약<span>Buy / Sell</span></h3>' +
        '<div class="rp-tip">기준 시세가 확인되지 않아 매수·매도 금액을 계산하지 않았습니다. ' + noData('면적·실거래 확인 후 자동 계산') + '</div></section>';
    }
    var buy = Math.round(base);
    var sale = Math.round(base * A.salePct / 100);
    var r = calcDeal(buy, sale);
    var margin = marginBid(base, buy * 0.45);
    var mgTxt = margin > 0 ? won(margin) : '산출 불가 (목표 수익률 미달)';
    var fee = Math.round(sale * A.sellRate / 100);
    return '<section class="rp-sec plain">' +
      '<h3 class="rp-h">매수 · 매도 관점 요약<span>Buy / Sell</span></h3>' +
      '<div class="rp-two"><div>' +
      '<h4 class="rp-sub">🏠 매수 관점 — 얼마에 사야 하나</h4>' +
      kvTable([
        ['기준 (적정 매수가)', '<b>' + won(buy) + '</b> <span class="mini">' + basis + '</span>', 'val'],
        ['LTV ' + A.ltv + '% 기준 실투자금', '<b>' + won(r.cash) + '</b> <span class="mini">취득세 ' + A.acq + '%·등기 ' + A.fee + '%·예비비 ' + wonS(A.evict) + '·이자 ' + A.months + '개월 포함 − 대출 ' + wonS(r.loan) + '</span>', 'val'],
        ['보수적 마지노선 매수가', '<b>' + esc(mgTxt) + '</b>' + (margin > 0 ? ' <span class="mini">이 가격을 넘기면 목표 수익률 ' + A.roi + '% 미달 (매도가 ' + wonS(sale) + ' 가정)</span>' : ''), 'val'],
        ['매수 시 총 필요자금', won(r.totalCost) + ' <span class="mini">매수가 + 취득·보유비용</span>', 'val']
      ]) +
      '</div><div>' +
      '<h4 class="rp-sub">📤 매도 관점 — 얼마에 팔 수 있나</h4>' +
      kvTable([
        ['예상 매도가 (시세)', '<b>' + won(buy) + '</b> <span class="mini">AI 추정 시세 기준 · 실제 호가 아님</span>', 'val'],
        ['보수적 매도가 (시세 × ' + A.salePct + '%)', '<b>' + won(sale) + '</b> <span class="mini">급하게 팔 때 잡는 가정값</span>', 'val'],
        ['매도 중개보수 (가정 ' + A.sellRate + '%)', won(fee) + ' <span class="mini">법정 요율 아님 · 계약서 확인</span>', 'val'],
        ['양도세', noData('취득가액·보유기간 미확인 — 계산 보류') + ' <span class="mini">1세대1주택 비과세(2년 보유)·다주택 중과·조정대상지역에 따라 달라집니다. 홈택스/세무사 확인</span>', 'val'],
        ['매도 후 예상 회수액', won(r.proceeds) + ' <span class="mini">대출 상환·중개보수 차감 후(양도세 제외)</span>', 'val']
      ]) +
      '</div></div>' +
      '<div class="rp-tip"><b>이 표의 숫자는 이렇게 나왔습니다</b><br>기준가는 ' + (c.hasAI ? (c.type === 'land' ? '국토교통부 <b>토지 매매 실거래</b>(같은 동·리 → 시·군·구 같은 지목, 최근 24개월) 중위 평당가 × 필지면적으로 계산한 <b>AI 추정 감정가</b>' : '국토교통부 실거래(최근 6개월) 평당가 × 적용면적으로 계산한 <b>AI 추정 감정가</b>') : '실거래 중위값') + '입니다. ' +
      'LTV ' + A.ltv + '% · 금리 연 ' + A.rate + '% · 보유 ' + A.months + '개월 · 취득세 ' + A.acq + '% · 등기·법무비 ' + A.fee + '% · 매도가 시세의 ' + A.salePct + '% · 중개보수 ' + A.sellRate + '%는 <b>계산을 위한 가정</b>이며 실측값이 아닙니다. 양도세는 취득가액을 확인할 수 없어 계산하지 않았습니다.</div>' +
      '</section>';
  }

  /* ───────────── ④ 시세 · 실거래 근거 · 적정가 ───────────── */
  function recentRows(c, st) {
    if (!st) return [];
    var s = st.stat;
    var list = (st.level !== 'dong' && s.recent) ? s.recent : (st.t.recent || []);
    if (!list.length) return [];
    return list.slice(0, 8);
  }
  function recentTable(c, st) {
    var rows = recentRows(c, st);
    if (!rows.length) return '';
    var isLand = (st && st.key === 'land');
    var body = rows.map(function (r) {
      var label = r.name || ((r.dong || '') + ' ' + (r.jibun || '')).trim();
      return '<tr><td>' + esc(ymd(r.ymd)) + '</td>' +
        '<td class="numw">' + esc(r.area ? m2(r.area) : '—') + '</td>' +
        '<td>' + esc(r.floor ? r.floor + '층' : (isLand ? (r.jimok || '—') : '—')) + '</td>' +
        '<td class="num">' + wonS(r.amount) + '</td>' +
        '<td class="mini">' + esc(label) + (isLand && r.landUse ? ' · ' + esc(r.landUse) : '') + '</td></tr>';
    }).join('');
    return '<table class="rt tx" style="margin-top:8px"><thead><tr><th>계약일</th><th>면적</th><th>' + (isLand ? '지목' : '층') + '</th><th>거래금액</th><th>단지·지번</th></tr></thead><tbody>' + body + '</tbody></table>';
  }
  function rangeStrip(c, st) {
    if (!st) return '';
    var s = st.stat, rows = recentRows(c, st);
    var ps = [];
    if (num(s.perPyeongMin) && num(s.perPyeongMax)) ps = [num(s.perPyeongMin), num(s.perPyeong) || num(s.perPyeongP25), num(s.perPyeongMax)];
    else if (num(s.perPyeongP25) && num(s.perPyeongP75)) ps = [num(s.perPyeongP25), num(s.perPyeong), num(s.perPyeongP75)];
    if (!ps.length) {
      var arr = rows.map(function (r) { return num(r.perPyeong) || (num(r.area) ? num(r.amount) / (num(r.area) / PYEONG) : 0); }).filter(function (x) { return x > 0; });
      if (arr.length) { arr.sort(function (a, b) { return a - b; }); ps = [arr[0], num(s.perPyeong) || arr[Math.floor(arr.length / 2)], arr[arr.length - 1]]; }
    }
    if (!ps.length) return '';
    var scope = st.level === 'jibun' ? '같은 지번 ' + comma(num(s.count)) + '건' : (st.level === 'sameArea' ? '유사 평형(전용 ±30%) ' + comma(num(s.count)) + '건' : '같은 동 ' + comma(num(s.count)) + '건');
    return '<div class="rp-range"><div><span>최저</span><b>' + perPyeongTxt(ps[0]) + '</b><em>평당</em></div>' +
      '<div><span>중위</span><b>' + perPyeongTxt(ps[1]) + '</b><em>평당</em></div>' +
      '<div><span>최고</span><b>' + perPyeongTxt(ps[2]) + '</b><em>평당</em></div></div>' +
      '<p class="rp-note">' + esc(st.label) + ' ' + scope + ' 최근 6개월 기준 평당가 범위입니다.' + (st.key === 'land' ? ' 도로·구거 등 특수 지목은 제외했습니다.' : '') + '</p>';
  }
  function aiBox(c) {
    var ap = c.ap;
    var src = '자체 모델';
    if (!c.hasAI) {
      /* 2026-12-14 : 집합건물·단지 필지(은마아파트 등)는 필지 전체 땅값을 감정가로 쓰지 않고
         '필지 전체 기준(참고)'로만 보여 줍니다 — 세대별 시세와 헷갈리지 않게. */
      var pv = ap.parcelValue || null;
      return '<div class="ai-box"><div class="hd"><b>AI 감정가 (자체 추정)</b><span class="src">자체 모델</span></div>' +
        '<div class="val" style="font-size:15px;color:#a83226">산출 보류</div>' +
        (pv && num(pv.total)
          ? '<div class="f" style="margin-top:6px">필지 전체 기준(참고) <b>' + won(num(pv.total)) + '</b>' +
            (num(pv.area) ? ' · 대지 ' + m2(num(pv.area)) : '') + (num(pv.households) ? ' · ' + comma(num(pv.households)) + '세대' : '') +
            ' <span class="mini">세대별 시세 아님 — 감정가로 쓰지 않았습니다</span></div>' : '') +
        '<div class="f">' + esc(ap.basis || '면적·실거래 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
        (pv ? '' : (ap.perPyeong ? '<p class="rp-note">같은 동 참고 평당 <b>' + perPyeongTxt(ap.perPyeong) + '</b> — 아래에 대지면적을 넣으면 바로 계산됩니다.</p>' : '')) +
        (pv ? '' : areaInputBox(c)) + '</div>';
    }
    var basisTxt = ap.basis || '';
    if (c.userCalc) basisTxt = '대지면적 ' + m2(c.areaValue) + '를 직접 입력해 ' + perPyeongTxt(c.perPyeong) + ' × 면적으로 계산했습니다. ' + basisTxt;
    return '<div class="ai-box"><div class="hd"><b>AI 감정가 (자체 추정)</b><span class="src">' + (c.userCalc ? '면적 직접 입력' : src) + '</span></div>' +
      '<div class="val">' + won(c.total) + '</div>' +
      '<div class="f">' + esc(basisTxt) + '</div>' +
      '<p class="rp-note">산출 방식 <b>' + esc(ap.methodLabel || '자체 모델') + '</b> · 신뢰도 <b>' + esc(c.conf) + '</b> · 표본 ' + comma(num(ap.sample && ap.sample.count)) + '건' +
      (num(ap.sample && ap.sample.sameJibun) ? ' (같은 지번 ' + comma(ap.sample.sameJibun) + '건)' : '') +
      ' · 감정평가사 감정가가 아닌 <b>추정치</b>입니다.</p></div>';
  }
  /* 대지면적 입력칸 — 공공데이터에 면적이 없을 때만. 입력 전에는 금액을 만들지 않습니다. */
  function areaInputBox(c) {
    if (c.hasAI) return '';
    var pp = num(c.ap && c.ap.perPyeong);
    if (!(pp > 0)) return '';
    var land = (c.type === 'land');
    return '<div class="rp-area" data-rp-area="1">' +
      '<div class="rp-area-h">📐 ' + (land ? '대지면적' : '전용면적') + '을 넣으면 <b>AI 추정가를 바로 계산</b>합니다</div>' +
      '<div class="rp-area-r">' +
      '<input type="number" min="1" step="0.1" inputmode="decimal" class="rp-area-in" data-rp-area-in placeholder="' + (land ? '예: 330' : '예: 84.97') + '" aria-label="' + (land ? '대지면적' : '전용면적') + '">' +
      '<select class="rp-area-u" data-rp-area-u aria-label="면적 단위"><option value="sqm">㎡</option><option value="pyeong">평</option></select>' +
      '<button type="button" class="rp-area-go" data-rp-area-go>AI 추정가 계산</button>' +
      '</div>' +
      '<div class="rp-area-n" data-rp-area-n>평당 <b>' + perPyeongTxt(pp) + '</b> × 입력 면적 · <b>대지면적 확인 후 입력 시 즉시 계산</b> — 입력 전에는 금액을 만들지 않습니다.</div>' +
      '</div>';
  }
  function marketSection(c) {
    var st = mainStat(c);
    var html = secHead(4, '시세 · 실거래 근거', 'Valuation');
    var left = '<div>' + aiBox(c) + '</div>';
    var right = '';
    var scopeN = '';
    try {
      var gd = global.LLANO_ADDR_GUARD;
      if (gd && gd.scopeNote) scopeN = gd.scopeNote(c.j);
    } catch (eS) { scopeN = ''; }
    if (st) {
      var s = st.stat;
      var scope = st.level === 'jibun' ? '같은 지번 ' + comma(num(s.count)) + '건' : (st.level === 'sameArea' ? '유사 평형(전용 ±30%) ' + comma(num(s.count)) + '건' : '같은 동 ' + comma(num(s.count)) + '건');
      right = kvTable([
        [(st.level === 'jibun' ? '1년·6개월 실거래 (' + esc(st.label) + ')' : (st.level === 'sameArea' ? '유사 평형 실거래 (' + esc(st.label) + ')' : '같은 동 실거래 (' + esc(st.label) + ')')), '<b>' + wonS(s.median) + '</b> 중위 <span class="mini">' + scope + '</span>'],
        ['평균 거래액', wonS(s.avg) + ' <span class="mini">평균 ' + m2(s.avgArea) + '</span>'],
        ['거래 범위', (num(s.min) ? wonS(s.min) : '—') + ' ~ ' + (num(s.max) ? wonS(s.max) : '—'), 'val'],
        ['거래 건수', comma(num(s.count)) + '건 <span class="mini">' + esc(String(s.from || '').slice(0, 4)) + '.' + esc(String(s.from || '').slice(4, 6)) + '~' + esc(String(s.to || '').slice(0, 4)) + '.' + esc(String(s.to || '').slice(4, 6)) + '</span>'],
        ['중위 평당', perPyeongTxt(s.perPyeong)],
        ['전세 참고', c.type === 'resi' ? ('<span data-lr-rentsum="1">' + (c.rents ? rentSumTxt(c.rents) : (PRINTING ? '전세 실거래 미조회 — 국토부 실거래가 확인' : '전세 실거래 조회 중…')) + '</span>') : '<span class="mini">' + (c.type === 'land' ? '토지는 전세 개념 없음(임대차는 현장 확인)' : '상업·업무용은 호실 임대차로 확인') + '</span>', 'val'],
        ['전세가율', c.type === 'resi' ? ('<span data-lr-ratio="1">' + jeonseRatioTxt(c, c.rents) + '</span>') : '<span class="mini">주거용만 계산</span>', 'val']
      ]);
    } else {
      var _lt = (c.t && c.t.land) || {};
      right = kvTable([[(TYPE_META[c.type] || {}).label + ' 실거래', (c.type === 'land'
        ? noData(_lt.quota ? '국토부 토지 실거래 일일 한도 초과 — 오늘 조회 불가(내일 복구)' : ((_lt.reason || '최근 토지 실거래 신고 없음') + ' · 국토부 실거래가에서 확인'))
        : noData('유사 평형 실거래 없음 · 국토부 실거래가에서 확인'))]]);
      /* 2026-12-29 : 동 전체(다른 단지·다른 평형) 중위는 이 호실 면적으로 나누지 않고 참고 줄로만 보여 줍니다. */
      if (c.type === 'resi') {
        var _ord = ['apt', 'rh', 'offi'];
        for (var _oi = 0; _oi < _ord.length; _oi++) {
          var _tt = c.t && c.t[_ord[_oi]];
          if (_tt && _tt.ok && num(_tt.count)) {
            right += '<p class="rp-note" style="margin-top:6px">참고(타 단지·타 평형 전체): ' + esc(_tt.label || _ord[_oi]) + ' 같은 동 전체 ' + comma(num(_tt.count)) + '건 · ' + wonS(_tt.min) + ' ~ ' + wonS(_tt.max) + ' · 중위 ' + wonS(_tt.median) + ' <span class="mini">— 이 호실 면적으로 나누지 않음</span></p>';
            break;
          }
        }
      }
      if (scopeN) right += '<p class="rp-note" style="color:#8A5A00;font-weight:800">※ ' + esc(scopeN) + '</p>';
    }
    html += '<div class="rp-two">' + left + '<div>' + right + '</div></div>';
    html += recentTable(c, st);
    html += rangeStrip(c, st);
    html += landPriceRow(c);
    html += '<h4 class="rp-sub">적정가 산정</h4>' + fairTable(c);
    html += '<div class="rp-tip"><b>기준시세를 이렇게 잡았습니다</b><br>' + whyText(c) + '</div>';
    return html + '</section>';
  }
  /* 개별공시지가 표시 — 브이월드(토지특성·공시지가)에서 받은 실제 값을 씁니다. */
  /* ── 물건 상태(경매·공매·NPL·일반 매물) — 확인된 것만 사건번호·출처와 함께, 없는 것은 '미확인'으로 (2026-12-10) ── */
  function statusRows(j, prop) {
    if (!j || j.ok !== true) return [];
    var au = j.auction || {};
    var ob = j.onbid || {};
    var auItems = (au.items || []).filter(function (x) { return x && (x.caseNo || x.productId); });
    var one = au.detail || (auItems.length ? auItems[0] : null);
    var out = [];
    /* 법원경매 */
    if (one && (one.caseNo || au.detail)) {
      var bits = ['<b>' + esc(one.caseNo || '') + '</b>'];
      if (one.court) bits.push(esc(one.court) + (one.dept ? ' ' + esc(one.dept) : ''));
      if (num(one.appraisal)) bits.push('감정 ' + won(num(one.appraisal)));
      if (num(one.low)) bits.push('최저 <b>' + won(num(one.low)) + '</b>' + (one.ratio ? '(' + num(one.ratio) + '%)' : ''));
      if (one.bidDate) bits.push('기일 ' + esc(one.bidDate));
      if (auItems.length > 1) bits.push('같은 주소 ' + auItems.length + '건');
      out.push(['법원경매', '<b style="color:#9B2C1F">진행 중</b> · ' + bits.join(' · ') + ' <span class="mini">경매마당(대법원 법원경매정보)</span>']);
    } else if (au.ok === false) {
      out.push(['법원경매', '미확인 — 경매마당 응답을 받지 못했습니다(대법원 경매정보에서 직접 확인)']);
    } else {
      out.push(['법원경매', '미확인(공개 DB 기준 진행 내역 없음)' + (num(au.scanned) ? ' <span class="mini">경매마당 ' + comma(num(au.scanned)) + '건 스캔 · 이 지번 일치 0건</span>' : '')]);
    }
    /* 온비드 공매 */
    var obItems = ob.items || [];
    if (ob.ok && num(ob.count)) {
      var f = obItems[0] || {};
      out.push(['온비드 공매', '<b style="color:#9B2C1F">' + comma(num(ob.count)) + '건</b>' +
        (f.name ? ' · ' + esc(String(f.name).slice(0, 40)) : '') +
        (num(f.appraisal) ? ' · 감정 ' + won(num(f.appraisal)) : '') +
        (num(f.lowBid) ? ' · 최저 ' + won(num(f.lowBid)) : '') +
        (f.bidEnd ? ' · 마감 ' + esc(String(f.bidEnd).slice(0, 4) + '.' + String(f.bidEnd).slice(4, 6) + '.' + String(f.bidEnd).slice(6, 8)) : '') +
        ' <span class="mini">한국자산관리공사 온비드</span>']);
    } else {
      out.push(['온비드 공매', '미확인(공개 DB 기준 입찰 중 물건 없음)']);
    }
    /* NPL — 라노는 NPL 5사 목록을 자동 수집하지 않습니다(사실대로) */
    out.push(['NPL 채권', '미확인(공개 DB 기준 확인 내역 없음) — NPL 5사 공개 목록과 대조 필요']);
    /* 일반 매물 */
    if (prop) {
      var isAuc = String(prop.type || '') === 'auction';
      out.push(['일반 매물', (isAuc ? '라노 경매 물건으로 등재' : '라노에 매물로 등재') +
        (prop.name ? ' — ' + esc(prop.name) : '') +
        (num(prop.askPrice) ? ' · 제시 ' + won(num(prop.askPrice)) : '')]);
    } else {
      out.push(['일반 매물', '미확인(공개 DB 기준 등록 매물 없음) — 중개소 호가 확인 필요']);
    }
    return out;
  }
  function statusHtml(j, prop) {
    var rows = statusRows(j, prop);
    if (!rows.length) return '';
    return '<div class="ah-sub-h">🧭 물건 상태 <span>경매 · 공매 · NPL · 일반 매물</span></div>' +
      '<table class="ah-t"><tbody>' + rows.map(function (r) {
        return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="ah-note">공개 DB(법원경매정보·온비드·국토부)에서 확인된 내역만 적었습니다. 확인되지 않은 것은 지어내지 않고 ‘미확인’으로 표기합니다.</div>';
  }

  /* ── 가치 판단 — 실거래가 · 공시지가액 · AI 추정가를 나란히, 적정 금액선까지 (2026-12-10) ── */
  function valueRows(j) {
    if (!j || j.ok !== true) return [];
    var p = j.parcel || {}, ol = j.officialLandPrice || {}, ap = j.aiAppraisal || {}, t = j.trades || {};
    var area = num(p.area || ol.area);
    var offVal = num(p.value || ol.value);
    var market = (ap.ok && num(ap.total)) ? num(ap.total) : 0;
    /* 건축물이 있는 땅의 공시지가액은 '건물값'과 비교할 수 없습니다 — 참고로만 표기합니다. */
    var isLand = !(j.bldg && j.bldg.ok);
    var out = [];
    /* ① 실거래 */
    var tl = t.land || {}, ta = t.apt || {}, th = t.rh || {}, to = t.offi || {};
    var tradeTxt = '';
    var _ljv = isLand ? landJongStat({ landRep: { jibuk: p.jibuk || ol.jibuk || '', trades: tl } }) : null;
    if (isLand && _ljv && num(_ljv.perPyeong)) {
      /* 2026-12-30 : 토지 실거래가는 같은 지목 중위를 먼저 — 동 전체 전 지목 혼합은 참고로만 */
      tradeTxt = '시·군·구 같은 지목(' + esc(_ljv.name) + ') ' + comma(num(_ljv.count)) + '건 · 중위 평당 ' + comma(Math.round(num(_ljv.perPyeong) / 10000)) + '만원';
      if (tl.ok && num(tl.count) && num(tl.perPyeong)) tradeTxt += ' · 참고(전 지목 혼합 · 다른 지목 포함): 같은 동·리 ' + comma(num(tl.count)) + '건 중위 평당 ' + comma(Math.round(num(tl.perPyeong) / 10000)) + '만원';
    } else if (tl.ok && num(tl.count)) {
      tradeTxt = (isLand ? '참고(전 지목 혼합 · 다른 지목 포함): 같은 동·리 ' : '토지 ') + comma(num(tl.count)) + '건 · 중위 평당 ' + comma(Math.round(num(tl.perPyeong) / 10000)) + '만원';
      if (num(tl.perPyeongMin)) tradeTxt += ' (범위 ' + comma(Math.round(num(tl.perPyeongMin) / 10000)) + '~' + comma(Math.round(num(tl.perPyeongMax) / 10000)) + '만원 · 최근 ' + num(tl.months) + '개월)';
    } else if (num(tl.sigunguPerPyeong)) {
      tradeTxt = '이 동·리 ' + num(tl.months) + '개월 토지 거래 없음 — 시·군·구 전체 ' + comma(num(tl.sigunguCount)) + '건 중위 평당 ' + comma(Math.round(num(tl.sigunguPerPyeong) / 10000)) + '만원';
    } else if (isLand && tl.quota) {
      tradeTxt = '국토부 토지 실거래 <b>일일 조회 한도 초과</b> — 오늘은 더 받을 수 없습니다(내일 자동 복구). 공시지가액 기준으로 보세요.';
    } else if (isLand && tl.reason) {
      tradeTxt = '미확인 — ' + esc(String(tl.reason).slice(0, 80));
    }
    var resi = [ta, th, to].filter(function (x) { return x && x.ok && num(x.count); })[0];
    if (resi) tradeTxt += (tradeTxt ? ' · ' : '') + '참고(타 단지·타 평형 전체): ' + esc(resi.label || '') + ' ' + comma(num(resi.count)) + '건 · 중위 ' + won(num(resi.median));
    out.push(['실거래가', tradeTxt || '미확인 — 이 지번·동 최근 6개월 실거래 신고 없음']);
    /* ② 공시지가액 — 토지는 땅값 전체, 건물이 있는 땅은 ㎡당 단가만(대지 전체 금액은 건물값과
       비교할 수 없고, 은마처럼 큰 단지에서는 수조원대 숫자가 나와 화면을 망칩니다). */
    var perM2v = num(p.pricePerM2 || ol.pricePerM2);
    var yearV = p.priceYear || ol.priceYear || '';
    if (isLand) {
      out.push(['공시지가액', offVal
        ? '<b>' + won(offVal) + '</b> <span class="mini">' + (p.jibuk ? esc(p.jibuk) + ' ' : '') + comma(area) + '㎡ × ' + comma(perM2v) + '원/㎡' + (yearV ? ' · ' + esc(yearV) + '년 고시' : '') + '</span>'
        : ((j.landReport && j.landReport.parcelPending)
          ? '지적 확인 지연 · 토지이음에서 확인 <span class="mini">브이월드 응답 없음 — 아래 토지 요약에서 지적 재조회</span>'
          : '미확인 · 토지이음에서 확인')]);
    } else {
      out.push(['대지 공시지가 (㎡당)', perM2v
        ? '<b>' + comma(perM2v) + '원/㎡</b>' + (area ? ' <span class="mini">대지 ' + comma(area) + '㎡</span>' : '') + (yearV ? ' <span class="mini">· ' + esc(yearV) + '년 고시</span>' : '') + '<br><span class="mini">건물값과 비교하는 값이 아닙니다 — 땅값 참고용</span>'
        : (ol.status === 'unavailable' ? '미확인 — 브이월드(VWorld) 응답 없음(점검·지연) · 잠시 후 다시 조회 또는 토지이음에서 확인' : '미확인 · 토지이음에서 확인')]);
    }
    /* ③ AI 추정 감정가 */
    out.push(['AI 추정 감정가', market
      ? '<b>' + won(market) + '</b> <span class="mini">' + esc(ap.basis || '') + ' · 신뢰도 ' + esc(ap.confidence || '') + '</span>' +
        (num(ap.range && ap.range.min) && num(ap.range.max) ? '<br><span class="mini" style="display:block;margin-top:2px">· 참고 범위 ' + won(num(ap.range.min)) + ' ~ ' + won(num(ap.range.max)) + ' (' + comma(num(ap.range.count)) + '건)</span>' : '')
      : (isLand && ap.refByOfficial && num(ap.refByOfficial.low)
        ? '산출 보류 <span class="mini">— 토지 실거래 표본 없음. 공시지가액 기준 참고범위 <b>' + won(num(ap.refByOfficial.low)) + ' ~ ' + won(num(ap.refByOfficial.high)) + '</b> (' + esc(ap.refByOfficial.note || '') + ')</span>'
        : (ap.parcelValue && num(ap.parcelValue.total)
          ? '산출 보류 <span class="mini">— 집합건물·단지 필지(대지 ' + comma(num(ap.parcelValue.area)) + '㎡' + (num(ap.parcelValue.households) ? ' · ' + comma(num(ap.parcelValue.households)) + '세대' : '') + '). 필지 전체 기준(참고) <b>' + won(num(ap.parcelValue.total)) + '</b> — 세대별 시세가 아닙니다</span>'
          : '계산 보류 — 면적·실거래 표본 부족'))]);
    /* ④ 배율 */
    if (market && offVal && isLand) out.push(['공시지가 대비', (Math.round(market / offVal * 100) / 100) + '배 <span class="mini">토지 시세는 통상 공시지가의 1.3~2배 수준 — 이 배율로 과소·과대 추정을 가늠합니다</span>']);
    /* ⑤ 적정 금액선 */
    if (market) {
      var buy = Math.round(market * 0.85 / 10000) * 10000;
      var bid = Math.round(market * 0.78 / 10000) * 10000;
      out.push(['직거래 적정 상한', '<b>' + won(buy) + '</b> <span class="mini">시세의 85% — 취득 부대비용 5.5%·매도비용 1%·목표 수익 10%를 반영한 역산</span>']);
      out.push(['경매·공매 입찰 상한', '<b>' + won(bid) + '</b> <span class="mini">시세의 78% — 같은 비용에 목표 수익 20%를 잡은 상한(이보다 높으면 수익이 남지 않음)</span>']);
    }
    /* ⑥ 판단 */
    var judge;
    if (!isLand) {
      judge = market
        ? '건물이 있는 땅입니다 — 건물값은 위 실거래·AI 추정으로 보고, 대지 공시지가는 땅값 참고로만 쓰세요. 적정 상한(직거래 ' + won(Math.round(market * 0.85 / 10000) * 10000) + ' · 입찰 ' + won(Math.round(market * 0.78 / 10000) * 10000) + ') 이하에서 검토하세요.'
        : '건물·토지 값이 확인되지 않았습니다 — 실거래와 중개소 호가를 직접 확인하세요.';
    } else if (market && offVal) {
      var ratio = market / offVal;
      var rr = Math.round(ratio * 100) / 100;
      if (ratio < 1) judge = '공시지가액이 AI 추정 시세보다 높습니다(' + rr + '배) — 실거래 표본이 시·군·구 전체 통계라 낮게 잡혔을 수 있으니, 공시지가액을 하한선으로 보세요.';
      else if (ratio < 1.3) judge = '공시지가의 ' + rr + '배 — 일반적인 토지 시세 범위(1.3~2배)보다 낮게 잡혔습니다. 실제 시세가 더 높을 수 있으나 표본이 시·군·구 전체 통계라 단정하지 않습니다 — 인근 같은 지목 실거래·중개소 호가로 확인한 뒤 상한을 올리세요.';
      else if (ratio <= 2) judge = '공시지가의 ' + rr + '배 — 일반적인 토지 시세 범위(1.3~2배) 안입니다. 위 적정 상한 이하에서만 매수를 검토하세요.';
      else judge = '공시지가의 ' + rr + '배 — 시세 상단입니다. 표본에 다른 지목·용도지역 거래가 섞였을 수 있으니 같은 지목·같은 용도지역 실거래로 다시 확인하세요.';
    } else if (offVal) {
      judge = '실거래 표본이 없어 시세 추정이 보류됐습니다 — 공시지가액 ' + won(offVal) + '을 기준으로 중개소 호가를 확인한 뒤 상한을 정하세요.';
    } else if (market) {
      judge = '공시지가(국가 고시가)는 확인되지 않았지만, 같은 지목 시·군·구 실거래로 AI 추정 감정가 ' + won(market) + '을 계산했습니다(신뢰도 ' + esc(ap.confidence || '하') + '). 표본이 시·군·구 전체 통계라 참고값으로만 쓰고, 공시지가·중개소 호가로 다시 확인하세요.';
    } else {
      judge = '공시지가·실거래 모두 확인되지 않아 금액 판단을 보류합니다 — 지번(동·번지)을 정확히 넣어 주세요.';
    }
    out.push(['가치 판단', judge]);
    return out;
  }
  function valueHtml(j) {
    var rows = valueRows(j);
    if (!rows.length) return '';
    return '<div class="ah-sub-h">💰 가치 판단 · 적정 금액 <span>실거래 · 공시지가 · AI 추정</span></div>' +
      '<table class="ah-t"><tbody>' + rows.map(function (r) {
        return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="ah-note">금액은 공개 공공데이터로 계산한 <b>추정치</b>입니다. 감정평가사 감정가·실제 거래 가능가가 아니며, 매수·입찰 전 등기부·현장·중개소 호가로 다시 확인하세요.</div>';
  }

  /* 보고서용 가치 판단 박스 — 실거래·공시지가·AI 추정을 한 표에 (valueRows 재사용) */
  function valueBox(c) {
    var ol = c.ol || {};
    var hasOff = (ol.status === 'ok' && num(ol.pricePerM2));
    var j2 = {
      ok: true,
      bldg: c.b ? { ok: true } : { ok: false },
      parcel: hasOff ? { ok: true, jibuk: ol.jibuk, area: ol.area, pricePerM2: ol.pricePerM2, priceYear: ol.priceYear, value: ol.value, useZone: ol.useZone } : { ok: false, reason: '브이월드 조회 전' },
      officialLandPrice: ol,
      aiAppraisal: Object.assign({}, c.ap || {}, {
        ok: !!c.hasAI && num(c.total), total: num(c.total),
        confidence: c.conf || (c.ap && c.ap.confidence) || '',
        basis: (c.ap && c.ap.basis) || ''
      }),
      trades: c.t || {}
    };
    var rows = valueRows(j2);
    if (!rows.length) return '';
    return '<h3 class="rp-h">공시지가 · 가치 판단<span>Value &amp; Price</span></h3>' +
      kvTable(rows.map(function (r) { return [r[0], r[1], 'val']; })) +
      '<p class="rp-note">금액은 공개 공공데이터로 계산한 <b>추정치</b>입니다. 감정평가사 감정가·실제 거래 가능가가 아니며, 적정 상한은 취득 부대비용 5.5%·매도비용 1%와 목표 수익(직거래 10%·입찰 20%)을 반영해 시세에서 역산한 값입니다. 매수·입찰 전 등기부·현장·중개소 호가로 다시 확인하세요.</p>';
  }

  /* 이 필지의 19자리 PNU — 있으면 토지이음 해당 지번 상세로 바로 엽니다. */
  function pnuOf(c) {
    var cands = [
      (c && c.ol && c.ol.pnu), (c && c.parcel && c.parcel.pnu),
      (c && c.j && c.j.parcel && c.j.parcel.pnu), (c && c.pnu)
    ];
    for (var i = 0; i < cands.length; i++) {
      var d = String(cands[i] || '').replace(/[^0-9]/g, '');
      if (d.length === 19) return d;
    }
    return '';
  }
  function eumUrl(c) {
    var p = pnuOf(c);
    if (p) return 'https://www.eum.go.kr/web/ar/lu/luLandDet.jsp?pnu=' + p + '&mode=search&isNoScr=script';
    var ol = (c && c.ol) || {};
    if (ol.euminUrl) return ol.euminUrl;
    return 'https://www.eum.go.kr/';
  }
  /* 지도 버튼용 컬러 SVG 아이콘 (이모지 대신 선명한 벡터) */
  function mapIcon(kind) {
    var w = ' width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" focusable="false"';
    if (kind === 'pin') return '<svg' + w + '><path d="M12 1.8c-4.1 0-7.4 3.3-7.4 7.4 0 5.5 7.4 13 7.4 13s7.4-7.5 7.4-13c0-4.1-3.3-7.4-7.4-7.4z" fill="#E11D48" stroke="#8B0F2E" stroke-width="1"/><circle cx="12" cy="9.2" r="2.7" fill="#fff"/></svg>';
    if (kind === 'road') return '<svg width="17" height="15" viewBox="0 0 26 24" aria-hidden="true" focusable="false"><rect x="1.5" y="5" width="15" height="14" rx="3" fill="#F59E0B" stroke="#92400E" stroke-width="1"/><path d="M17 10.2l7-3.6v11l-7-3.6z" fill="#B45309" stroke="#7C2D12" stroke-width="1"/><circle cx="9" cy="12" r="3.1" fill="#fff"/><circle cx="9" cy="12" r="1.4" fill="#1F2937"/></svg>';
    if (kind === 'naver') return '<svg' + w + '><rect x="1.6" y="3.6" width="20.8" height="16.8" rx="3" fill="#03C75A"/><path d="M7.2 8h2.6l3.4 5V8h2.6v8h-2.6l-3.4-5v5H7.2z" fill="#fff"/></svg>';
    if (kind === 'land') return '<svg' + w + '><path d="M2.4 20.4V6.6l6-3 6.2 3 7-3v13.8l-7 3-6.2-3z" fill="#15803D" stroke="#0B5B2A" stroke-width="1"/><path d="M8.4 3.6v14M14.6 6.6v14" stroke="#fff" stroke-width="1.3"/></svg>';
    return '';
  }
  function olTxt(c) {
    var ol = (c && c.ol) || {};
    if (ol.status === 'ok' && num(ol.pricePerM2)) {
      return comma(num(ol.pricePerM2)) + '원/㎡' +
        (ol.priceYear ? ' <span class="mini">' + esc(ol.priceYear) + '년 기준' : '</span>') +
        (num(ol.value) ? ' · 공시지가액 ' + won(ol.value) : '') +
        (ol.jibuk ? ' · 지목 ' + esc(ol.jibuk) : '');
    }
    return noData('미조회 · 토지이음에서 확인');
  }
  function landPriceRow(c) {
    var ol = c.ol || {};
    var eum = eumUrl(c);
    var has = (ol.status === 'ok' && num(ol.pricePerM2));
    var L = c.landRep || {};
    var fb = L.fallback || {};
    var v = has
      ? '<b>' + esc(c.jibunAddr) + '</b>' + (ol.jibuk ? ' · 지목 ' + esc(ol.jibuk) : '') +
        (num(ol.area) ? ' · ' + m2(ol.area) + ' (' + pyung(ol.area) + ')' : '') +
        (ol.useZone ? ' · ' + esc(ol.useZone) : '') +
        (ol.useSittn ? ' · ' + esc(ol.useSittn) : '') +
        '<br>개별공시지가 <b>' + comma(num(ol.pricePerM2)) + '원/㎡</b>' +
        (ol.priceYear ? ' (' + esc(ol.priceYear) + '년 고시)' : '') +
        (num(ol.value) ? ' → 공시지가액 <b>' + won(ol.value) + '</b>' +
          /* 건물·단지가 있는 땅의 공시지가액은 '필지 전체 땅값'입니다 — 세대·호실 값과 섞이지 않게 표시합니다. */
          (c && c.b && (num(c.b.hhldCnt) >= 30 || c.b.ambiguous) ? ' <span class="mini">(필지 전체 땅값 · 세대별 값 아님)</span>' : '') : '')
      : '<b>' + esc(c.jibunAddr) + '</b>' +
        ((L.jibuk || fb.jibuk) ? ' · 지목 <b>' + esc(L.jibuk || fb.jibuk) + '</b>' : '') +
        (num(L.area || fb.area) ? ' · ' + m2(L.area || fb.area) + ' (' + pyung(L.area || fb.area) + ')' : '') +
        (L.parcelPending
          ? ((L.jibuk || L.area) ? ' <span class="mini">' + esc(L.areaSource || fb.source || '경매·공매 명세') + ' 기준</span>' : '') +
            '<br>⚠ 브이월드 지적 응답 지연 — 개별공시지가·용도지역을 받지 못했습니다. ' + parcelRetryBtn(c.jibunAddr || c.addr, pnuOf(c))
          : (ol.status === 'unavailable' ? ' 브이월드(VWorld) 서비스 점검·지연으로 공시지가를 불러오지 못했습니다 — 잠시 후 다시 조회하거나 토지이음에서 확인하세요.' : ' 지번으로 개별공시지가·용도지역·지목을 확인하세요.'));
    return '<div class="rp-land"><span class="k">공시지가 · LAND</span>' +
      '<span class="v">' + v + '</span>' +
      '<span class="b"><a href="' + esc(eum) + '" target="_blank" rel="noopener">' + mapIcon('land') + ' 토지이음 열기\u00A0↗</a></span></div>';
  }
  /* ───────── 지적 재조회 버튼 (2026-12-11) ─────────
     브이월드 지적 조회가 지연되면 카드를 통째로 숨기지 않고, 이 버튼으로 다시 받아 옵니다.
       · 페이지에 LLANO_RETRY_LOOKUP 이 있으면 주소를 다시 조회해 리포트 전체를 새로 그립니다.
       · 없으면(RE:NPL Pro) 이 카드의 지목·면적·공시지가 칸만 브이월드 값으로 고칩니다. */
  function parcelRetryBtn(addr, pnu, label) {
    return '<button type="button" class="rp-retry" data-llano-parcel-retry="' + esc(addr || '') + '"' +
      ' data-llano-pnu="' + esc(pnu || '') + '"' +
      ' style="display:inline-flex;align-items:center;gap:5px;border:1.5px solid #B45309;background:#FFFBEB;color:#92400E;' +
      'border-radius:8px;padding:5px 11px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;vertical-align:middle">' +
      '🔄 ' + esc(label || '지적 재조회') + '</button>';
  }
  function bindParcelRetry() {
    if (global.__llanoParcelRetryBound) return;
    if (!global.document || !global.document.addEventListener) return;
    global.__llanoParcelRetryBound = 1;
    global.document.addEventListener('click', function (e) {
      var t = e.target;
      var b = (t && t.closest) ? t.closest('[data-llano-parcel-retry]') : null;
      if (!b) return;
      e.preventDefault();
      var addr = b.getAttribute('data-llano-parcel-retry') || '';
      var pnu = b.getAttribute('data-llano-pnu') || '';
      var old = b.innerHTML;
      b.disabled = true;
      b.innerHTML = '🔄 재조회 중…';
      function restore(txt) { b.disabled = false; b.innerHTML = txt || old; }
      /* ① 페이지 훅 — 리포트 전체를 다시 조회합니다(가장 정확). */
      if (typeof global.LLANO_RETRY_LOOKUP === 'function' && addr) {
        try { if (global.LLANO_RETRY_LOOKUP(addr)) return; } catch (e1) { /* 아래 ②로 */ }
      }
      /* ② 브이월드에서 직접 받아 이 카드만 채웁니다. */
      var g = global.LLANO_ADDR_GUARD;
      if (!g || typeof g.fetchParcelVworld !== 'function' || !pnu) { restore('🔄 다시 시도'); return; }
      g.fetchParcelVworld([pnu]).then(function (p) {
        if (!p || (!p.area && !p.pricePerM2 && !p.jibuk)) { restore('🔄 응답 없음 · 다시 시도'); return; }
        function set(k, v) {
          var els = global.document.querySelectorAll('[data-llano-pf="' + k + '"]');
          for (var i = 0; i < els.length; i++) {
            if (v) els[i].innerHTML = v;
            else if (!els[i].innerHTML || els[i].innerHTML === '—') els[i].innerHTML = '—';
          }
        }
        if (p.jibuk) set('jibuk', '<b>' + esc(p.jibuk) + '</b>');
        if (p.area) set('area', '<b>' + num(p.area) + '㎡ (' + (Math.round(p.area / 3.305785 * 10) / 10) + '평)</b>');
        if (p.pricePerM2) {
          set('price', '<b>' + comma(p.pricePerM2) + '원/㎡</b>' + (p.priceYear ? ' <span class="mini">' + esc(p.priceYear) + '년 기준</span>' : ''));
          if (p.area) set('value', '<b>' + won(Math.round(p.area * p.pricePerM2)) + '</b> <span class="mini">면적 × ㎡당 공시지가</span>');
        }
        if (p.useZone) set('zone', esc(p.useZone));
        if (p.useSittn) set('sittn', esc(p.useSittn));
        if (p.terrain) set('terrain', esc(p.terrain));
        if (p.roadSide) set('road', esc(p.roadSide));
        var notes = global.document.querySelectorAll('[data-llano-parcel-note]');
        for (var j2 = 0; j2 < notes.length; j2++) {
          notes[j2].innerHTML = '✅ 브이월드에서 지적을 다시 받았습니다. 공시지가·용도지역은 토지이음에서 최종 확인하세요.';
        }
        restore('✅ 지적 재조회 완료');
      }).catch(function () { restore('🔄 다시 시도'); });
    });
  }

  /* 지적·공시지가 카드 — 건축물이 없는 순수 토지에서도 화면이 비지 않도록 (2026-12-10)
     2026-12-11 : 브이월드 지적이 비었을 때 카드를 숨기지 않고
     '지적 정보 확인 지연' 배지 + 재조회 버튼을 보여 줍니다(경매·공매 명세 폴백은 출처 표시). */
  function parcelHtml(j) {
    if (!j || j.ok !== true) return '';
    try { bindParcelRetry(); } catch (e) { }
    var p = j.parcel || {};
    var ol = j.officialLandPrice || {};
    var L = j.landReport || {};
    var fb = p.fallback || L.fallback || null;
    var okP = (p.ok === true);
    var okOl = (ol.status === 'ok');
    var pending = !okP && !okOl;
    if (pending && !fb && !L.parcelPending && !L.jibuk && !L.area) return '';
    var ap = j.aiAppraisal || {};
    var area = num(p.area || ol.area || (fb && fb.area) || L.area);
    var perM2 = num(p.pricePerM2 || ol.pricePerM2);
    var val = num(p.value || ol.value) || (area && perM2 ? Math.round(area * perM2) : 0);
    var year = p.priceYear || p.year || ol.priceYear || '';
    var b = j.bldg || {};
    var jibuk = p.jibuk || ol.jibuk || (fb && fb.jibuk) || L.jibuk || '';
    var srcTxt = okP ? '' : ((fb && fb.source) || L.areaSource || '');
    var jibukSrc = (p.jibuk || ol.jibuk) ? '' : ((fb && fb.jibuk && (fb.source || '')) || '');
    var zone = [p.useZone || ol.useZone, p.useZone2].filter(Boolean).join(' · ');
    var shape = [p.terrain || ol.terrain, p.shape].filter(Boolean).join(' · ');
    var addr = (j.geo && j.geo.dong ? j.geo.dong + ' ' : '') + (j.geo && j.geo.jibun ? j.geo.jibun : '');
    var pnu = p.pnu || (typeof pnuOf === 'function' ? pnuOf(j) : '') || '';
    var rows1 =
      '<tr><th>지번</th><td>' + esc(addr) +
        (pnu ? ' <span class="ah-tiny">PNU ' + esc(pnu) + '</span>' : '') + '</td></tr>' +
      '<tr><th>지목</th><td data-llano-pf="jibuk"><b>' + esc(jibuk || '—') + '</b>' +
        (jibuk ? (jibukSrc ? ' <span class="mini">' + esc(jibukSrc) + '</span>' : '') : '') +
        (!jibuk && pending ? ' <span class="mini">확인 지연</span>' : '') + '</td></tr>' +
      '<tr><th>면적</th><td data-llano-pf="area"><b>' + (area ? num(area) + '㎡ (' + (Math.round(area / 3.305785 * 10) / 10) + '평)' : '—') + '</b>' +
        (area && srcTxt ? ' <span class="mini">' + esc(srcTxt) + '</span>' : '') +
        (!area && pending ? ' <span class="mini">확인 지연</span>' : '') + '</td></tr>' +
      '<tr><th>용도지역</th><td data-llano-pf="zone">' + (zone ? esc(zone) : (pending ? '<span class="mini">확인 지연</span>' : '—')) + '</td></tr>' +
      '<tr><th>이용상황</th><td data-llano-pf="sittn">' + (p.useSittn || ol.useSittn ? esc(p.useSittn || ol.useSittn) : '—') + '</td></tr>' +
      '<tr><th>지형·형상</th><td data-llano-pf="terrain">' + (shape ? esc(shape) : '—') + '</td></tr>' +
      '<tr><th>도로 접면</th><td data-llano-pf="road">' + (p.roadSide || ol.roadSide ? esc(p.roadSide || ol.roadSide) : '—') + '</td></tr>';
    var aiTxt = (ap.ok && num(ap.total))
      ? '<b>' + won(num(ap.total)) + '</b> <span class="mini">' + esc(ap.areaLabel || '대지면적') + ' ' + comma(area) + '㎡ · ' + esc(ap.basis || '') + ' · 신뢰도 ' + esc(ap.confidence || '') + '</span>'
      : noData(pending ? '지적 확인 지연 — 재조회 후 계산' : '토지 실거래 표본 없음 — 공시지가액을 기준으로 보세요');
    var rows2 =
      '<tr><th>개별공시지가</th><td data-llano-pf="price">' + (perM2 ? '<b>' + comma(perM2) + '원/㎡</b>' + (year ? ' <span class="mini">' + esc(year) + '년 기준</span>' : '') : (pending ? '<span class="mini">확인 지연</span>' : '—')) + '</td></tr>' +
      '<tr><th>공시지가액</th><td data-llano-pf="value">' + (val ? '<b>' + won(val) + '</b> <span class="mini">면적 × ㎡당 공시지가</span>' : (pending ? '<span class="mini">확인 지연</span>' : '—')) + '</td></tr>' +
      '<tr><th>AI 추정 시세</th><td>' + aiTxt + '</td></tr>' +
      '<tr><th>건축물</th><td>' + (b.ok ? '건축물대장에 건물이 있습니다 — 위 실측 카드를 함께 보세요' : '건축물대장에 등록된 건물 없음(나지·순수 토지)') + '</td></tr>';
    var head = '<div class="ah-sub-h">🌳 지적 · 개별공시지가 <span>국토교통부 토지특성·공시지가</span>' +
      (pending
        ? '<span style="margin-left:8px;background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:900">⚠ 지적 정보 확인 지연</span>'
        : '') + '</div>';
    var note = pending
      ? '<div class="ah-note" data-llano-parcel-note>⚠ <b>브이월드 지적 응답이 지연되어</b> ' +
        (area || jibuk ? '지목·면적은 ' + esc(srcTxt || '공개 자료') + ' 기준으로 표시했습니다. ' : '지목·면적을 받지 못했습니다. ') +
        '공시지가·용도지역은 확인되지 않았습니다. ' + parcelRetryBtn(addr, pnu) +
        ' 또는 토지이음에서 지번으로 확인하세요.</div>'
      : '<div class="ah-note">지목·면적·공시지가는 국가 공부(고시) 값입니다. 공시지가는 시세의 참고 기준으로 실제 거래가와 다릅니다 — 매매가는 실거래·중개소 호가로 확인하세요.</div>';
    return head +
      '<div class="ah-cols"><table class="ah-t"><tbody>' + rows1 + '</tbody></table>' +
      '<table class="ah-t"><tbody>' + rows2 + '</tbody></table></div>' + note;
  }
  /* ───────────── 🏞️ 순수 토지 요약 (리포트 상단) — 2026-12-10 ─────────────
     건축물이 없는 필지는 건축물대장·주거 실거래가 없어 첫 화면이 비어 보였습니다.
     무료로 보이는 위쪽에 지목·면적·공시지가·토지 시세·경매 여부를 먼저 채웁니다. */
  /* 이 필지 지목과 같은 지목의 시·군·구 통계 — 답·전·임야가 섞인 중위값보다 정확합니다. */
  function landJongStat(c) {
    var L = (c && c.landRep) || {};
    var tr = L.trades || {};
    var jk = String(L.jibuk || '').trim();
    if (!jk) return null;
    var list = tr.sigunguByJong || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].name === jk && num(list[i].perPyeong)) return list[i];
    }
    return null;
  }
  function landSummaryHtml(c) {
    var L = c.landRep || {};
    var p = (c.j && c.j.parcel) || {};
    var ol = c.ol || {};
    var area = num(L.area || p.area || ol.area);
    var perM2 = num(L.pricePerM2 || p.pricePerM2 || ol.pricePerM2);
    var val = num(L.officialValue || p.value || ol.value) || (area && perM2 ? Math.round(area * perM2) : 0);
    var tr = L.trades || {};
    var ap = c.ap || {};
    var jibuk = L.jibuk || p.jibuk || ol.jibuk || '';
    var zone = L.useZone || ol.useZone || '';
    /* 지적 지연(2026-12-11) — 브이월드가 비어도 카드를 숨기지 않고 배지 + 재조회 버튼 */
    var pending = !!L.parcelPending;
    var fb = L.fallback || p.fallback || null;
    var srcTxt = L.areaSource || (fb && fb.source) || '';
    var retryBtn = pending ? parcelRetryBtn(c.jibunAddr || c.addr, pnuOf(c)) : '';
    var rows = [];
    rows.push(['지목 · 면적', (jibuk ? '<b>' + esc(jibuk) + '</b>' : noData(pending ? '지적 확인 지연' : '토지이음에서 확인')) +
      (area ? ' · <b>' + comma(area) + '㎡ (' + pyung(area) + ')</b>' : ' · ' + noData('면적 미확인')) +
      (pending && (jibuk || area) && srcTxt ? ' <span class="mini">' + esc(srcTxt) + ' 기준</span>' : '')]);
    rows.push(['용도지역', zone ? esc(zone) : noData('토지이음에서 확인')]);
    rows.push(['이용상황 · 형상', (L.useSittn || L.terrain || L.roadSide)
      ? esc([L.useSittn, L.terrain, L.roadSide ? L.roadSide + ' 접면' : ''].filter(Boolean).join(' · '))
      : noData('현장·토지이음 (맹지 여부)')]);
    rows.push(['개별공시지가', perM2
      ? '<b>' + comma(perM2) + '원/㎡</b>' + (L.priceYear ? ' <span class="mini">' + esc(L.priceYear) + '년 고시</span>' : '') + (val ? ' → 공시지가액 <b>' + won(val) + '</b>' : '')
      : noData(pending ? '지적 확인 지연 — 브이월드 응답 없음' : '브이월드·공시지가 알리미에서 확인')]);
    var tradeTxt;
    if (tr.ok && num(tr.count)) {
      tradeTxt = '같은 동·리 ' + comma(num(tr.count)) + '건 중위 <b>' + perPyeongTxt(tr.perPyeong) + '</b>' +
        (num(tr.perPyeongMin) ? ' <span class="mini">(' + perPyeongTxt(tr.perPyeongMin) + '~' + perPyeongTxt(tr.perPyeongMax) + ' · 최근 ' + num(tr.months) + '개월)</span>' : '');
    } else if (landJongStat(c)) {
      var _js = landJongStat(c);
      tradeTxt = '이 동·리 거래 없음 — 시·군·구 같은 지목(' + esc(_js.name) + ') ' + comma(num(_js.count)) + '건 중위 ' + perPyeongTxt(_js.perPyeong);
    } else if (num(tr.sigunguPerPyeong)) {
      tradeTxt = '이 동·리 거래 없음 — 시·군·구 전체 중위 ' + perPyeongTxt(tr.sigunguPerPyeong);
    } else {
      tradeTxt = noData(tr.quota ? '국토부 토지 실거래 일일 한도 초과 — 오늘은 조회 불가(내일 자동 복구)' : (tr.reason || '최근 토지 실거래 신고 없음'));
    }
    rows.push(['토지 시세 (평당)', tradeTxt]);
    if (ap.ok && num(ap.total)) {
      rows.push(['LLANO 토지 추정가', '<b>' + won(num(ap.total)) + '</b> <span class="mini">' + esc(ap.methodLabel || '') + ' · 신뢰도 ' + esc(ap.confidence || '') + (ap.areaSource && ap.areaSource !== '건축물대장' && ap.areaSource !== '토지특성정보' ? ' · 면적 ' + esc(ap.areaSource) : '') + (ap.range && num(ap.range.min) ? ' · 참고 ' + wonS(ap.range.min) + '~' + wonS(ap.range.max) : '') + '</span>']);
    } else if (ap.refByOfficial && num(ap.refByOfficial.low)) {
      rows.push(['공시지가 기준 참고범위', won(ap.refByOfficial.low) + ' ~ ' + won(ap.refByOfficial.high) + ' <span class="mini">' + esc(ap.refByOfficial.note || '') + '</span>']);
    }
    var ob = L.onbid || {}, au = L.auction || {};
    var aucTxt = [];
    if (au.ok) aucTxt.push('법원경매 ' + comma(num(au.count) || 1) + '건');
    if (num(ob.count)) aucTxt.push('온비드 ' + comma(num(ob.count)) + '건' + (num(ob.sameJibun) ? ' (같은 지번 ' + num(ob.sameJibun) + '건)' : ''));
    rows.push(['경매 · 공매', aucTxt.length ? aucTxt.join(' · ') : '미확인(공개 DB 기준 이 지번 진행 없음)']);
    return '<h3 class="rp-h">🏞️ 토지 요약<span>Land Summary</span>' +
      (pending ? '<em style="margin-left:8px;display:inline-block;background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;border-radius:999px;padding:2px 9px;font-size:11.5px;font-style:normal;font-weight:900;vertical-align:middle">⚠ 지적 정보 확인 지연</em>' : '') +
      '</h3>' + kvTable(rows) +
      (pending
        ? '<p class="rp-note warn" data-llano-parcel-note>⚠ <b>브이월드 지적 응답이 지연되었습니다.</b> ' +
          ((jibuk || area) ? '지목·면적은 ' + esc(srcTxt || '경매·공매 물건 명세') + ' 기준으로 표시했고, ' : '지목·면적을 받지 못했고, ') +
          '공시지가·용도지역은 확인되지 않았습니다. 잠시 뒤 <b>지적 재조회</b>를 누르거나 토지이음(eum.go.kr)에서 지번으로 확인하세요. ' + retryBtn + '</p>'
        : '') +
      (L.provisional
        ? '<p class="rp-note warn">⚠ <b>건축물대장·토지특성정보 응답이 지연되어 건물 유무를 확정하지 못했습니다.</b> 토지 기준으로 표시한 참고 자료입니다. 잠시 뒤 다시 조회하거나 건축물대장·토지대장 발급본으로 확인하세요.</p>'
        : '') +
      '<p class="rp-note">건축물대장에 건물이 없는 <b>순수 토지</b>입니다. 지목·면적·공시지가는 국가 공부 값이고, 토지 시세는 국토교통부 토지 매매 신고 기준입니다. 건물이 있는 땅과 비교하는 실거래가 아니므로 그대로 옮겨 쓰지 마세요.</p>';
  }

  /* ───────────── 🏞️ 토지 상세 (실거래·감정가 사례·경매·체크리스트·원클릭 링크) ───────────── */
  /* 20261231 → 2026.12.31 (온비드 입찰마감은 YYYYMMDDHHmm로 옵니다) */
  function d8(v) {
    var s = String(v || '').replace(/[^0-9]/g, '');
    if (s.length < 8) return String(v || '');
    return s.slice(0, 4) + '.' + s.slice(4, 6) + '.' + s.slice(6, 8);
  }
  function landDeepHtml(c) {
    var L = c.landRep || {};
    var tr = L.trades || {};
    var out = '';
    /* ① 같은 동·리 최근 토지 거래 */
    var rec = (tr.recent || []).slice(0, 10);
    if (rec.length) {
      out += '<h4 class="rp-sub">토지 실거래 · 같은 동·리 최근 ' + num(tr.months) + '개월</h4>' +
        '<table class="rt"><thead><tr><th>계약일</th><th style="text-align:right">면적</th><th>지목</th><th style="text-align:right">거래금액</th><th style="text-align:right">평당</th></tr></thead><tbody>' +
        rec.map(function (r) {
          return '<tr><td>' + esc(ymd(r.ymd)) + '</td>' +
            '<td style="text-align:right">' + (num(r.area) ? m2(r.area) : '—') + '</td>' +
            '<td>' + esc(r.jimok || '—') + (r.landUse ? ' <span class="mini">' + esc(r.landUse) + '</span>' : '') + '</td>' +
            '<td style="text-align:right">' + (num(r.amount) ? wonS(r.amount) : '—') + '</td>' +
            '<td style="text-align:right">' + perPyeongTxt(r.perPyeong) + '<br><span class="mini">' + esc(((r.dong || '') + ' ' + (r.jibun || '')).trim()) + '</span></td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="rp-note">국토교통부 토지 매매 신고 자료(같은 동·리)입니다. 지분 거래·해제 거래는 뺐습니다. 특수 지목(도로·구거 등)은 대표 평당가에서 제외했습니다.</p>';
    }
    /* ② 같은 지목 통계 — 시·군·구 */
    var sj = (tr.sigunguByJong || []).slice(0, 6);
    if (sj.length) {
      out += '<h4 class="rp-sub">지목별 시세 · 시·군·구 전체</h4>' +
        '<table class="rt"><thead><tr><th>지목</th><th style="text-align:right">거래</th><th style="text-align:right">중위 평당</th><th>이 필지와 비교</th></tr></thead><tbody>' +
        sj.map(function (x) {
          var mine = (L.jibuk && x.name === L.jibuk);
          return '<tr' + (mine ? ' class="total"' : '') + '><td><b>' + esc(x.name) + '</b></td><td style="text-align:right">' + comma(num(x.count)) + '건</td><td style="text-align:right">' + perPyeongTxt(x.perPyeong) + '</td><td>' + (mine ? '<b>이 필지의 지목</b> — 이 값을 우선 적용' : '<span class="mini">다른 지목 — 참고용</span>') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="rp-note">답·전·임야·대처럼 지목이 다르면 평당가가 몇 배 차이 납니다. 그래서 이 필지와 <b>같은 지목</b> 중위값을 우선 적용했습니다.</p>';
    }
    /* ③ 인근 감정가 사례 — 토지 실거래가 없거나 적을 때 */
    var comps = (L.comps || []).slice(0, 6);
    if (comps.length) {
      out += '<h4 class="rp-sub">인근 토지 감정가 사례 · 온비드·경매</h4>' +
        '<table class="rt"><thead><tr><th>물건</th><th style="text-align:right">토지면적</th><th style="text-align:right">감정가</th><th style="text-align:right">평당</th><th>출처</th></tr></thead><tbody>' +
        comps.map(function (x) {
          return '<tr><td>' + esc(x.name || '—') + '</td><td style="text-align:right">' + (num(x.area) ? m2(x.area) : '—') + '</td><td style="text-align:right">' + (num(x.appraisal) ? wonS(x.appraisal) : '—') + '</td><td style="text-align:right">' + perPyeongTxt(x.perPyeong) + '</td><td>' + esc(x.source || '') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="rp-note">건물이 없는 <b>순수 토지</b> 공매·경매 물건의 감정평가액만 골라 평당으로 환산한 값입니다. 감정가는 시세가 아니므로 참고로만 보세요.</p>';
    }
    /* ④ 경매·공매 */
    var ob = L.onbid || {}, au = L.auction || {};
    var obItems = (ob.items || []).slice(0, 5);
    var auItems = (au.items || []).slice(0, 3);
    if (obItems.length || auItems.length) {
      /* 이 지번 자체가 경매·공매로 나온 경우 감정가와 AI 추정가가 크게 벌어질 수 있습니다.
         (맹지·접면·지목 차이) 숫자가 서로 모순처럼 보이지 않도록 이유를 같이 적습니다. */
      var sameApp = 0, sameCase = '';
      for (var _ai2 = 0; _ai2 < auItems.length; _ai2++) {
        if (auItems[_ai2] && auItems[_ai2].sameJibun && num(auItems[_ai2].appraisal)) { sameApp = num(auItems[_ai2].appraisal); sameCase = auItems[_ai2].caseNo || ''; break; }
      }
      if (!sameApp && c.auction && c.d && num(c.d.appraisal)) { sameApp = num(c.d.appraisal); sameCase = c.d.caseNo || ''; }
      var auNote = '';
      if (sameApp && c.hasAI && num(c.total)) {
        var _r = Math.round(sameApp / c.total * 1000) / 10;
        /* 2026-12-14 : 감정가가 AI 추정보다 낮을 때만 '낮게 평가됐다'고 단정하지 않습니다.
           반대(감정가가 훨씬 낮다 = AI 추정이 과대할 수 있다)도 같이 적어 양쪽을 검토하게 합니다. */
        auNote = '<b>이 지번 ' + (sameCase ? '경매(' + esc(sameCase) + ') ' : '') + '감정가 ' + wonS(sameApp) + '는 AI 추정가의 ' + _r + '%</b>입니다 — ' +
          (sameApp < c.total * 0.6
            ? '감정평가액이 현장·도로 접면·현황을 반영해 낮게 나온 경우가 많지만, AI 추정은 시·군·구 같은 지목 통계라 <b>AI 쪽이 과대</b>일 수도 있습니다. 두 값을 함께 보고 중개소 호가로 확인하세요.'
            : '시세·감정 기준이 서로 달라 차이가 날 수 있습니다. 입찰 전 두 값과 등기·현장을 함께 확인하세요.') + ' ';
      }
      out += '<h4 class="rp-sub">이 지역 경매 · 공매 진행</h4>' +
        '<table class="rt"><thead><tr><th>구분</th><th>물건</th><th style="text-align:right">감정가</th><th style="text-align:right">최저가</th><th>기일</th></tr></thead><tbody>' +
        auItems.map(function (x) {
          return '<tr><td>법원경매' + (x.sameJibun ? ' <b>같은 지번</b>' : '') + '</td><td>' + esc(String(x.addr || x.jibunAddr || '').slice(0, 46)) + (x.caseNo ? ' <span class="mini">' + esc(x.caseNo) + '</span>' : '') + '</td><td style="text-align:right">' + (num(x.appraisal) ? wonS(x.appraisal) : '—') + '</td><td style="text-align:right"><b>' + (num(x.low) ? wonS(x.low) : '—') + '</b></td><td>' + esc(x.bidDate || '') + '</td></tr>';
        }).join('') +
        obItems.map(function (x) {
          return '<tr><td>온비드' + (x.sameJibun ? ' <b>같은 지번</b>' : '') + '</td><td>' + esc(String(x.name || '').slice(0, 46)) + '</td><td style="text-align:right">' + (num(x.appraisal) ? wonS(x.appraisal) : '—') + '</td><td style="text-align:right"><b>' + (num(x.lowBid) ? wonS(x.lowBid) : '—') + '</b></td><td>' + esc(d8(x.bidEnd)) + (x.round ? ' <span class="mini">' + esc(x.round) + '회차</span>' : '') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<p class="rp-note">' + auNote + '조회 시점 공개 목록 기준입니다. 기일·취하·새 사건은 입찰 전 대법원 경매정보·온비드 원문으로 다시 확인하세요.</p>';
    }
    /* ⑤ 토지 체크리스트 */
    var checks = (L.checks || []).slice(0, 10);
    if (checks.length) {
      out += '<h4 class="rp-sub">토지 매수 전 체크리스트</h4><ul class="rp-list warn">' +
        checks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    /* ⑥ 원클릭 원문 링크 */
    var lk = L.links || {};
    var links = [
      lk.eum ? ['🌳', '토지이음 — 이 필지 용도지역·행위제한', lk.eum] : null,
      lk.realty ? ['🏛️', '부동산공시가격 알리미 — 공시지가 원문', lk.realty] : null,
      lk.seereal ? ['🗺️', '씨:리얼 — 토지·건물 종합정보', lk.seereal] : null,
      lk.gov24 ? ['📄', '정부24 — 토지대장·임야대장 발급', lk.gov24] : null,
      lk.soil ? ['🌱', '흙토람 — 토양·지적 정보', lk.soil] : null,
      lk.forest ? ['🌲', '산림청 — 임야·산지 정보', lk.forest] : null
    ].filter(Boolean);
    if (links.length) {
      out += '<h4 class="rp-sub">토지 원문 바로가기</h4><div class="src-links">' +
        links.map(function (x) {
          return '<a href="' + esc(x[2]) + '" target="_blank" rel="noopener"><b>' + x[0] + ' ' + esc(x[1]) + '</b><span>원문에서 최종 확인</span></a>';
        }).join('') + '</div>';
    }
    var notes = (L.notes || []);
    if (notes.length) out += '<ul class="rp-list">' + notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return out ? '<h3 class="rp-h">🏞️ 토지 상세 자료<span>Land Detail</span></h3>' + out : '';
  }

  /* 할인율 표기 — 값이 0일 때 '-0%'가 되지 않게 */
  function pctVs(base, val) {
    var a = num(base), b = num(val);
    if (!a || !b) return '—';
    var v = Math.round((1 - b / a) * 1000) / 10;
    if (!isFinite(v)) return '—';
    if (v === 0) return '0%';
    return (v > 0 ? '-' : '+') + Math.abs(v) + '%';
  }
  function fairTable(c) {
    var mv = tradeMedian(c), bp = basePrice(c);
    var rows = [];
    rows.push(['AI 감정가 (자체 추정)', c.hasAI ? '<b>' + won(c.total) + '</b>' : ((c.type === 'land' && c.ap && c.ap.refByOfficial && num(c.ap.refByOfficial.low))
      ? '산출 보류 — 공시지가액 기준 참고범위 <b>' + won(num(c.ap.refByOfficial.low)) + ' ~ ' + won(num(c.ap.refByOfficial.high)) + '</b> <span class="mini">실거래 표본 없음</span>'
      : noData('산출 보류 — 면적·실거래 확인 필요')), 'num']);
    rows.push(['보수적 매도가 (시세 × ' + A.salePct + '%)', c.hasAI ? won(c.total * A.salePct / 100) + ' <span class="mini">가정</span>' : '—', 'num']);
    if (c.type === 'nrg') {
      rows.push(['수익환원 적정가 (연 5% 환원)', noData('임대료 조회 데이터 없음 · 호실 임대차계약서 확인 후 계산'), 'val']);
    } else if (c.type === 'resi') {
      rows.push(['수익환원 적정가', '주거용 — 전세·매매 시장 기준 <span class="mini">(전세 참고는 위 표)</span>', 'val']);
    } else {
      rows.push(['수익환원 적정가', '토지 — 개발·지목 전환 가치는 미반영 <span class="mini">(공시지가·실거래 기준)</span>', 'val']);
    }
    if (num(c.ap.range && c.ap.range.min) && num(c.ap.range.max)) {
      rows.push(['참고 범위 (평당 25~75%)', wonS(c.ap.range.min) + ' ~ ' + wonS(c.ap.range.max) + ' <span class="mini">' + comma(c.ap.range.count) + '건</span>', 'val']);
    }
    if (c.auction) {
      var d = c.d || {};
      rows.push(['법원 감정가 / 최저입찰가', wonS(d.appraisal) + ' / <b>' + wonS(d.low) + '</b>', 'num']);
      rows.push(['감정가 대비 할인율', pctVs(d.appraisal, d.low), 'num']);
      rows.push(['실거래 시세 대비 할인율', (c.hasAI && num(d.low)) ? pctVs(c.total, d.low) : '—', 'num total']);
    } else {
      if (bp.v && mv.v) {
        var gap = (bp.v - mv.v) / mv.v * 100;
        rows.push(['기준가 대비 실거래 중위', (Math.abs(gap) < 0.5 ? '같은 수준' : (gap >= 0 ? '+' : '') + (Math.round(gap * 10) / 10) + '%') + ' <span class="mini">중위 ' + wonS(mv.v) + ' · ' + esc(bp.label) + '</span>', 'num total']);
      }
    }
    return kvTable(rows);
  }
  function whyText(c) {
    var parts = [];
    if (c.auction) {
      var d = c.d || {};
      parts.push('법원 감정가 ' + wonS(d.appraisal) + '에서 ' + (num(d.fails) ? num(d.fails) + '회 유찰 ' : '') + '최저가 ' + wonS(d.low) + '(감정가의 ' + (num(d.appraisal) ? Math.round(num(d.low) / num(d.appraisal) * 100) : '—') + '%)입니다.');
      if (c.hasAI) parts.push('AI 추정 시세 ' + wonS(c.total) + '(평당 ' + perPyeongTxt(c.perPyeong) + ')와 비교해 ' + (Math.round((1 - num(d.low) / c.total) * 1000) / 10) + '% 낮은 수준입니다.');
      else parts.push('AI 추정 시세는 산출되지 않아 감정가·최저가만 제시합니다.');
      parts.push('보수적 매도가는 AI 추정 시세의 ' + A.salePct + '%(' + wonS(c.total * A.salePct / 100) + ')로 잡았습니다. 이 가정이 틀리면 순이익도 달라집니다.');
    } else if (c.hasAI) {
      if (c.userCalc) parts.push('공공데이터에 대지면적이 없어 직접 입력한 ' + m2(c.areaValue) + '에 평당 ' + perPyeongTxt(c.perPyeong) + '을 곱해 추정했습니다.');
      parts.push(esc(c.ap.basis || ''));
      parts.push('보수적 매도가는 시세의 ' + A.salePct + '%(' + wonS(c.total * A.salePct / 100) + ')로 낮춰 잡았습니다.');
    } else {
      var st = mainStat(c);
      if (st && num(st.stat.median)) parts.push('AI 감정가가 산출되지 않아 ' + esc(st.label) + ' 실거래 중위 ' + wonS(st.stat.median) + '을 기준값으로 씁니다.');
      else parts.push('면적·실거래가 확인되지 않아 금액을 만들지 않았습니다. 지번(동·호 포함)을 정확히 넣으면 바로 계산합니다.');
    }
    return parts.join(' ');
  }

  /* ───────────── ⑤ 낙찰 후 실질 추가 부담금 (경매 · 2026-12-11) ─────────────
     동호님 지시: "낙찰받고 난 뒤에도 내가 부담해야 될 돈"을 한 란에서 명확히.
     · 말소기준권리(기준일)를 축으로 ① 소멸되는 권리(부담 0원)와 ② 소멸되지 않아 인수하는 권리·
       보증금을 나눠 보여 주고, 인수액이 취득세·등기·명도·미납관리비·수리·보유이자와 합쳐져
       '실질 총 취득원가'와 '대출 제외 내 현금'으로 이어지게 합니다.
     · 없는 날짜·권리는 만들지 않고 '미확인 · 등기부/명세서 확인'으로 남깁니다. */
  function pbDate(s) {
    var m = String(s || '').match(/(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/);
    return m ? (m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2)) : '';
  }
  function pbWon(v) { var n = Math.round(num(v)); return n ? won(n) : '0원'; }
  function pbMoney(v, approx) { return (approx && num(v) ? '약 ' : '') + pbWon(v); }

  /* 등기부현황 → 말소기준일 기준 소멸/인수/미확인 분류 */
  function pbRegRows(reg, base) {
    var out = { ext: [], sur: [], unknown: [] };
    var baseDate = base ? pbDate(base.date) : '';
    (reg || []).forEach(function (x) {
      if (x === base) return;
      var kind = String(x.kind || '').replace(/\n/g, ' ').trim();
      if (!kind) return;
      if (/소유자|경매개시|경매기입|공매개시|임의경매/.test(kind)) return; /* 소유권·경매개시 등기는 인수 대상 아님 */
      var dd = pbDate(x.date);
      if (!dd && !num(x.amount)) return;
      var item = {
        kind: kind, date: dd, amount: num(x.amount), gb: x.gb || '', rank: x.rank || '',
        lease: /임차권/.test(kind)
      };
      if (!baseDate || !dd) { out.unknown.push(item); return; }
      if (dd > baseDate) out.ext.push(item); else out.sur.push(item);
    });
    return out;
  }

  /* 임차인현황 → 말소기준일·배당요구로 인수 여부를 판정.
     같은 전입일이라도 이름이 다르면(예: 임차인 / HUG 승계) 별도 행으로 두고,
     합산은 전입일별로 가장 큰 금액만 합니다(같은 임대차를 두 번 더하지 않도록). */
  function pbLeases(tenants, baseDate) {
    var groups = [], byKey = {};
    (tenants || []).forEach(function (t) {
      var mv = pbDate(t.moveIn);
      var nm = String(t.name || '').replace(/\s+/g, '');
      var key = (mv ? 'm:' + mv : 'n:') + '|' + (nm || ('d:' + String(t.deposit || '')));
      if (!byKey[key]) { byKey[key] = { moveIn: mv, names: [], deposits: [], assumeY: false, assumeN: false, demand: '', n: 0 }; groups.push(byKey[key]); }
      var g = byKey[key];
      g.n++;
      var dp = num(t.deposit);
      if (dp > 0 && dp < 1e12) g.deposits.push(dp);
      if (t.name) g.names.push(String(t.name).slice(0, 40));
      if (t.assume === 'Y' || t.assume === true) g.assumeY = true;
      if (t.assume === 'N' || t.assume === false) g.assumeN = true;
      var dm = String(t.demand || '').trim();
      if (dm && dm !== '-' && dm !== '없음' && dm !== '무') g.demand = dm;
    });
    groups.forEach(function (g) {
      g.deposit = g.deposits.length ? Math.max.apply(null, g.deposits) : 0;
      if (g.assumeY) g.status = 'assume';
      else if (g.assumeN) g.status = 'none';
      else if (!g.moveIn || !baseDate) g.status = 'unknown';
      else if (g.moveIn >= baseDate) g.status = 'junior';
      else if (g.demand) g.status = 'dividend';
      else g.status = 'potential';
    });
    return groups;
  }
  /* 같은 전입일 임차인이 여러 행이면 가장 큰 보증금만 합산 대상으로 남깁니다. */
  function pbPick(list) {
    var best = {};
    list.forEach(function (g) {
      if (!g.moveIn) { g._keep = true; return; }
      if (!best[g.moveIn] || g.deposit > best[g.moveIn].deposit) best[g.moveIn] = g;
    });
    list.forEach(function (g) { if (g.moveIn) g._keep = (best[g.moveIn] === g); });
    return list;
  }

  function postBidSection(c) {
    if (!c.auction) return '';
    var d = c.d || {};
    var bid = num(d.low);
    if (!bid) {
      return secHead(5, '💸 낙찰 후 실질 추가 부담금', 'Post-bid Cost', '낙찰가 외에 내가 떠안는 돈') +
        '<div class="rp-tip">최저매각가가 조회되지 않아 추가 부담금을 계산하지 않았습니다. ' +
        noData('최저매각가 · 등기부 · 매각물건명세서 확인 후 계산') + '</div></section>';
    }

    var reg = d.registry || [], tenants = d.tenants || [];
    var base = null;
    for (var i = 0; i < reg.length; i++) if (/말소기준/.test(String(reg[i].note || ''))) { base = reg[i]; break; }
    var baseDate = base ? pbDate(base.date) : '';
    var leases = pbLeases(tenants, baseDate);
    var rw = pbRegRows(reg, base);
    /* 등기부 임차권설정 금액과 임차인 보증금이 같으면 두 번 더하지 않습니다. */
    rw.sur.forEach(function (x) {
      if (x.lease && leases.some(function (g) { return g.deposit && g.deposit === x.amount; })) x.dup = true;
    });
    var regSurSum = 0;
    rw.sur.forEach(function (x) { if (!x.dup) regSurSum += x.amount; });
    /* 말소기준일을 모를 때 등기 금액(근저당 채권액 등)은 낙찰자 부담액이 아니므로 합산하지 않고,
       '미확인'으로만 남깁니다. 임차인 보증금만 미확인 금액으로 셉니다. */
    var assumeC = regSurSum, assumeP = 0, assumeU = 0;
    var leaseAssume = pbPick(leases.filter(function (g) { return g.status === 'assume'; }));
    var leasePot = pbPick(leases.filter(function (g) { return g.status === 'potential'; }));
    var leaseUnk = pbPick(leases.filter(function (g) { return g.status === 'unknown'; }));
    leaseAssume.forEach(function (g) { if (g._keep) assumeC += g.deposit; });
    leasePot.forEach(function (g) { if (g._keep) assumeP += g.deposit; });
    leaseUnk.forEach(function (g) { if (g._keep) assumeU += g.deposit; });

    var tax = Math.round(bid * A.acq / 100);
    var regFee = Math.round(bid * A.fee / 100);
    var evict = A.evict;
    var unpaidM = num(d.unpaid);
    var isBld = c.type !== 'land';
    var mgmtRes = isBld ? 300000 : 0;
    var repair = c.type === 'resi' ? 3000000 : (c.type === 'nrg' ? 5000000 : 0);
    var loan = Math.round(bid * A.ltv / 100);
    var interest = Math.round(loan * A.rate / 100 * A.months / 12);
    var extra = assumeC + assumeP + tax + regFee + evict + unpaidM + mgmtRes + repair + interest;
    var totalCost = bid + extra;
    var cash = totalCost - loan;
    var approx = !!(assumeP > 0 || assumeU > 0 || (!baseDate && (reg.length > 0 || tenants.length > 0)));

    var saleBase = c.hasAI ? c.total : (num(d.appraisal) || bid);
    var mg = marginBid(saleBase, bid);
    var mgOk = mg > 0 && mg !== bid;

    var tag = function (k) {
      if (k === 'meas') return '<span class="pb-tag meas">실측</span>';
      if (k === 'unk') return '<span class="pb-tag unk">미확정</span>';
      return '<span class="pb-tag asm">가정</span>';
    };

    /* ── 핵심 요약 4칸 ── */
    var kpiHtml = '<div class="rp-kpis rp-pb-kpis">' +
      '<div class="rp-kpi rp-pb-kpi"><span>낙찰 기준가</span><b>' + wonS(bid) + '</b><i>최저매각가' + (num(d.fails) ? ' · ' + num(d.fails) + '회 유찰' : '') + '</i></div>' +
      '<div class="rp-kpi rp-pb-kpi"><span>낙찰 후 추가 부담금</span><b class="red" data-pb-out="extra">' + pbMoney(extra, approx) + '</b><i>' +
      (assumeP > 0
        ? '인수금 ' + wonS(assumeP) + '은 명세서로 확정 필요 · 나머지는 세금·명도·관리비·수리·이자'
        : (assumeU > 0 ? '인수 여부 미확인 ' + wonS(assumeU) + ' 별도 · 세금·명도·관리비·수리·이자' : '인수금+세금+등기+명도+관리비+수리+이자')) + '</i></div>' +
      '<div class="rp-kpi rp-pb-kpi"><span>실질 총 취득원가</span><b data-pb-out="total">' + pbMoney(totalCost, approx) + '</b><i>낙찰가 + 추가 부담금</i></div>' +
      '<div class="rp-kpi rp-pb-kpi"><span>대출 제외 내 현금</span><b class="ok" data-pb-out="cash">' + pbMoney(cash, approx) + '</b><i>실질 원가 − 대출(LTV ' + A.ltv + '% 가정)</i></div>' +
      '</div>';

    /* ── 입찰가 시뮬레이터 ── */
    var sim = '<div class="rp-pb-sim">' +
      '<div class="h">🔧 입찰 예정가를 바꿔 보세요 — 낙찰가별 추가 부담금 · 실질 취득원가가 바로 바뀝니다</div>' +
      '<div class="r">' +
      '<button type="button" data-lr-pb-set="low">최저가 ' + wonS(bid) + '</button>' +
      '<button type="button" data-lr-pb-set="margin"' + (mgOk ? '' : ' disabled') + '>적정 상한 ' + (mgOk ? wonS(mg) : '산출 불가') + '</button>' +
      '<input class="rp-pb-in" type="text" inputmode="numeric" value="' + comma(bid) + '" aria-label="입찰 예정가"><span class="pb-unit">원</span>' +
      '</div>' +
      '<div class="mini">숫자만 넣어도 됩니다. 인수 보증금·미납관리비·수리 예비는 입찰가와 상관없이 그대로 더합니다.</div>' +
      '</div>';

    /* ── 말소기준권리 · 소멸 vs 인수 ── */
    var baseHtml = '<div class="rp-pb-base">' +
      '<span>말소기준권리 · 기준일</span>' +
      (base
        ? '<b>' + esc(ymd(baseDate)) + ' · ' + esc(String(base.kind || '').replace(/\n/g, ' ')) + (num(base.amount) ? ' / ' + wonS(base.amount) : '') + '</b>' +
          '<em>이 날짜보다 <b>뒤</b>에 등기된 근저당·가압류 등은 낙찰로 소멸해 내가 갚지 않고, <b>앞선</b> 권리와 임차인 보증금은 소멸하지 않아 내가 떠안습니다.</em>'
        : (reg.length
          ? '<b>조회 데이터에서 말소기준권리를 찾지 못했습니다</b>' +
            '<em>인터넷등기소 <b>발급용 등기부</b>로 말소기준일을 직접 확인해야 인수·소멸을 나눌 수 있습니다. 그전까지 인수액은 ' + noData2('미확인') + '으로 둡니다.</em>'
          : '<b>등기부현황이 조회되지 않았습니다</b>' +
            '<em>공개 조회값에 등기부 내역이 없어 인수·소멸을 나눌 수 없습니다. <b>발급용 등기부 + 매각물건명세서</b>로 말소기준일과 인수 권리를 확인해야 합니다.</em>')) +
      '</div>';

    var extList = [], surList = [];
    rw.ext.forEach(function (x) {
      var dual = x.lease && leases.some(function (g) { return g.deposit && g.deposit === x.amount && g.status !== 'junior' && g.status !== 'none'; });
      extList.push(esc(ymd(x.date)) + ' ' + esc(x.kind) + (x.amount ? ' <b>' + wonS(x.amount) + '</b>' : '') +
        (dual ? ' <span class="mini">등기만 소멸 — 임차인 대항력은 인수란에서 따로 판정</span>' : ''));
    });
    rw.sur.forEach(function (x) {
      surList.push(esc(ymd(x.date)) + ' ' + esc(x.kind) + (x.amount ? ' <b>' + wonS(x.amount) + '</b>' : '') +
        (x.dup ? ' <span class="mini">임차인 보증금과 같은 금액 — 아래에서 한 번만 계산</span>' : ''));
    });
    rw.unknown.forEach(function (x) {
      surList.push(esc(x.date ? ymd(x.date) : '등기일 미확인') + ' ' + esc(x.kind) + (x.amount ? ' ' + wonS(x.amount) : '') +
        ' <span class="mini">기준일 대비 선·후순위 미확인 — 발급용 등기부 확인</span>');
    });
    var byMove = {};
    leases.forEach(function (g) { if (g.moveIn) byMove[g.moveIn] = (byMove[g.moveIn] || 0) + 1; });
    leases.forEach(function (g) {
      var who = g.names.length ? esc(g.names.join(' / ')) : '임차인';
      var mv = g.moveIn ? '전입 ' + esc(ymd(g.moveIn)) : '전입일 미확인';
      /* 인수·미확인 줄은 금액을 굵게 따로 쓰므로 여기서는 보증금을 반복하지 않습니다. */
      var keepDp = (g.status === 'junior' || g.status === 'dividend' || g.status === 'none');
      var dp = keepDp ? (g.deposit ? '보증금 ' + wonS(g.deposit) : '보증금 미확인') : '';
      var same = (g.moveIn && byMove[g.moveIn] > 1) ? ' <span class="mini">같은 전입일 임차인 ' + byMove[g.moveIn] + '건 — 같은 임대차일 수 있어 큰 금액만 인수액으로 잡았습니다</span>' : '';
      var dup = (g._keep === false) ? ' <span class="mini">중복 계산 제외</span>' : '';
      var line = who + ' · ' + mv + (g.n > 1 ? ' · ' + g.n + '건' : '') + (dp ? ' · ' + dp : '') + same;
      if (g.status === 'junior') extList.push(line + ' <span class="mini">기준일 이후 전입 — 대항력 없음, 인수 아님</span>');
      else if (g.status === 'dividend') extList.push(line + ' <span class="mini">배당요구 ' + esc(g.demand) + ' — 배당 후 소멸(인수 아님)</span>');
      else if (g.status === 'none') extList.push(line + ' <span class="mini">명세서상 인수 없음</span>');
      else if (g.status === 'assume') surList.push(line + ' — <b class="warn">인수 확정 ' + wonS(g.deposit) + '</b>' + (dup ? ' <span class="mini">중복 계산 제외</span>' : ''));
      else if (g.status === 'potential') surList.push(line + ' — <b class="warn">인수 위험 약 ' + wonS(g.deposit) + '</b> <span class="mini">기준일 이전 전입 + 배당요구 없음 · 명세서 원문으로 확정</span>' + dup);
      else surList.push(line + ' <span class="mini">인수 여부 미확인 — 매각물건명세서 원문 확인</span>' + dup);
    });
    if (!extList.length) extList.push('조회된 말소 대상 등기가 없습니다 <span class="mini">등기부 원문으로 최종 확인</span>');
    surList.push('유치권 · 법정지상권 · 분묘기지권 — 등기부에 표시되지 않아 조회값으로는 알 수 없습니다 <span class="mini">현황조사서 · 매각물건명세서 · 현장 확인 (금액 미정)</span>');

    var extSum = 0;
    rw.ext.forEach(function (x) { extSum += x.amount; });
    var rightsHtml = '<div class="rp-pb-r">' + baseHtml +
      '<div class="rp-pb-2col">' +
      '<div class="rp-pb-col ok"><div class="hd">✅ 낙찰로 소멸되는 권리 — 낙찰자 부담 0원</div>' +
      '<ul>' + extList.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<div class="sum">합계 <b>' + (extSum ? wonS(extSum) : '0원') + '</b> 소멸 · 내가 갚지 않음</div>' +
      '<div class="ft">매각대금에서 배당되고 사라집니다. 배당에서 다 받지 못한 후순위 채권은 채권자 몫으로 남고, 낙찰자가 갚는 돈이 아닙니다.</div></div>' +
      '<div class="rp-pb-col bad"><div class="hd">🚨 소멸하지 않고 내가 떠안는 권리·금액</div>' +
      '<ul>' + surList.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<div class="sum">인수 합계 <b>' + pbMoney(assumeC + assumeP, approx) + '</b>' + (assumeU ? ' <span class="mini">+ 인수 여부 미확인 ' + wonS(assumeU) + ' 별도</span>' : '') +
      (!assumeC && !assumeP && !assumeU ? ' <span class="mini">조회된 인수 권리·보증금 없음 — 명세서로 최종 확인</span>' : '') + '</div>' +
      '<div class="ft">낙찰대금과 별도로 내 돈에서 나갑니다. 인수 보증금은 임차인에게 돌려줘야 하고, 선순위 근저당은 그 채권자에게 갚아야 말소됩니다.</div></div>' +
      '</div></div>';

    /* ── 항목별 상세 내역표 ── */
    var assumeNote = [];
    if (assumeC > 0) assumeNote.push('조회 데이터로 확인된 인수 ' + wonS(assumeC));
    if (assumeP > 0) assumeNote.push('인수 미확정 약 ' + wonS(assumeP) + ' — 매각물건명세서 원문으로 확정');
    if (assumeU > 0) assumeNote.push('인수 여부 미확인 ' + wonS(assumeU) + ' (합계에 넣지 않음)');
    if (!assumeC && !assumeP && !assumeU) assumeNote.push('조회된 인수 권리·보증금 없음 — 0원이어도 명세서·발급용 등기부로 최종 확인');

    var taxWhy;
    if (c.type === 'resi') taxWhy = '주택 세율은 6억 이하 1%(1주택)·6~9억 2%·9억 초과 3% + 지방교육세(취득세의 10%) + 85㎡ 초과 농특세 0.2%입니다. 여기서는 보수적으로 ' + A.acq + '%를 적용했습니다 — 다주택 8~12%, 법인 12%면 더 늘어납니다.';
    else if (c.type === 'nrg') taxWhy = '상가·업무용은 취득세 4% + 지방교육세 0.4% + 농특세 0.2% = 4.6%가 기본입니다. 법인·과밀억제권역 중과 대상이면 더 높습니다.';
    else taxWhy = '토지는 취득세 4% + 지방교육세 0.4% + 농특세 0.2% = 4.6%가 기본입니다. 농지·감면 대상 여부를 세무에서 확인하세요.';

    var occSnip = String(d.occupancy || '').replace(/\s+/g, ' ').trim().slice(0, 70);

    var rowsHtml = '<table class="rt pb"><thead><tr><th>항목</th><th style="text-align:right">금액</th><th>구분</th><th>근거 · 산출</th></tr></thead><tbody>' +
      '<tr><th>1) 인수 보증금 · 선순위 권리</th><td class="num"><b data-pb-out="assume">' + pbMoney(assumeC + assumeP, approx) + '</b></td>' +
      '<td>' + tag(assumeP > 0 || !baseDate ? 'unk' : (assumeC > 0 ? 'meas' : 'asm')) + '</td><td class="val">' + assumeNote.join('<br>') + '</td></tr>' +
      '<tr><th>2) 취득세 · 지방교육세 · 농특세</th><td class="num"><span data-pb-out="acq">' + pbWon(tax) + '</span></td>' +
      '<td>' + tag('asm') + '</td><td class="val">' + taxWhy + '</td></tr>' +
      '<tr><th>3) 소유권이전 등기 · 법무사 · 국민주택채권</th><td class="num"><span data-pb-out="fee">' + pbWon(regFee) + '</span></td>' +
      '<td>' + tag('asm') + '</td><td class="val">낙찰가의 ' + A.fee + '% 가정(법무사 보수·등기신청 + 국민주택채권 매입·할인). 채권 매입률·할인율은 금리·주택 수에 따라 다릅니다.</td></tr>' +
      '<tr><th>4) 명도비 · 강제집행 예비</th><td class="num"><span data-pb-out="evict">' + pbWon(evict) + '</span></td>' +
      '<td>' + tag('asm') + '</td><td class="val">협의 이사비·점유이전 집행 예비 ' + wonS(evict) + ' 가정. ' + (occSnip ? '현황조사: “' + esc(occSnip) + '…”' : '점유자 현황 조회값 없음 — 현장 확인') + '</td></tr>' +
      '<tr><th>5) 미납 관리비 · 공과금</th><td class="num"><span data-pb-out="unpaid">' + pbWon(unpaidM + mgmtRes) + '</span></td>' +
      '<td>' + tag(isBld ? 'asm' : 'meas') + '</td><td class="val">' +
      (isBld
        ? '조회된 미납 ' + (unpaidM ? wonS(unpaidM) : '0원') + ' + 공용부분 승계·체납 공과금 예비 ' + wonS(mgmtRes) + ' 가정. 관리사무소에서 낙찰 전 확인하세요.'
        : '토지는 집합건물 관리비가 없어 해당 없음(0원). 체납 공과금만 확인하세요.') + '</td></tr>' +
      '<tr><th>6) 기본 수리 · 원상복구 예비</th><td class="num"><span data-pb-out="repair">' + pbWon(repair) + '</span></td>' +
      '<td>' + tag(repair ? 'asm' : 'meas') + '</td><td class="val">' + (repair ? '내부 상태 미확인 기준 예비 ' + wonS(repair) + ' 가정 — 현장 확인 후 조정하세요.' : '토지는 건물 수리 예비 해당 없음(0원).') + '</td></tr>' +
      '<tr><th>7) 보유 · 처분 기간 금융이자</th><td class="num"><span data-pb-out="interest">' + pbWon(interest) + '</span></td>' +
      '<td>' + tag('asm') + '</td><td class="val">낙찰가 × LTV ' + A.ltv + '% × 연 ' + A.rate + '% × ' + A.months + '개월 가정. 대출 실행 시점·금리·기간에 따라 달라집니다.</td></tr>' +
      '<tr class="total"><th>낙찰 후 추가 부담금 합계 (1~7)</th><td class="num"><b data-pb-out="extra">' + pbMoney(extra, approx) + '</b></td><td>—</td><td class="val">인수금 + 세금 + 등기 + 명도 + 관리비 + 수리 + 이자의 합</td></tr>' +
      '<tr class="total"><th>실질 총 취득원가 (낙찰가 + 추가 부담금)</th><td class="num"><b data-pb-out="total">' + pbMoney(totalCost, approx) + '</b></td><td>—</td><td class="val">이 물건에 실제로 들어가는 원가입니다</td></tr>' +
      '<tr><th>대출 (LTV ' + A.ltv + '% 가정)</th><td class="num">− <span data-pb-out="loan">' + pbWon(loan) + '</span></td><td>' + tag('asm') + '</td><td class="val">낙찰가 기준 LTV ' + A.ltv + '%. 실제 한도는 감정·심사에 따라 다릅니다.</td></tr>' +
      '<tr class="total"><th>대출 제외 실제 내 현금</th><td class="num"><b data-pb-out="cash">' + pbMoney(cash, approx) + '</b></td><td>—</td><td class="val">낙찰대금 잔금일에 준비해야 하는 현금(입찰보증금은 대금에 충당되어 제외)</td></tr>' +
      '</tbody></table>';

    var taxAltNote = '';
    if (c.type === 'resi' && bid <= 600000000) {
      var taxAlt = Math.round(bid * 1.1 / 100);
      taxAltNote = '<div class="rp-tip"><b>세율 민감도</b><br>1주택(6억 이하) 1.1%로 인정되면 취득세가 ' + wonS(tax) + ' → <b>' + wonS(taxAlt) + '</b>으로 줄어, 추가 부담금 합계는 <b>' + wonS(extra - tax + taxAlt) + '</b>이 됩니다. 반대로 다주택 중과(8%)면 ' + wonS(Math.round(bid * 8.4 / 100)) + '까지 늘어납니다.</div>';
    }

    var notes = '<div class="rp-tip"><b>이 란의 숫자는 이렇게 나왔습니다</b><br>' +
      '· 인수·소멸 판정은 등기부현황 ' + (d.registrySeenAt ? esc(ymd(d.registrySeenAt)) + ' 열람분' : '조회분') + '과 임차인 현황(전입일·배당요구)을 말소기준일과 대조해 내렸습니다. ' +
      '· 취득세 ' + A.acq + '% · 등기·법무 ' + A.fee + '% · 명도비 ' + wonS(evict) + ' · 미납관리비 예비 ' + wonS(mgmtRes) + ' · 수리 예비 ' + wonS(repair) + ' · LTV ' + A.ltv + '% · 금리 연 ' + A.rate + '% · 보유 ' + A.months + '개월은 <b>가정</b>입니다. ' +
      '· 조회된 미납관리비는 ' + (unpaidM ? wonS(unpaidM) : '0원') + '입니다. 입찰보증금은 낙찰대금에 충당되므로 원가에서 뺐습니다.</div>' +
      '<div class="rp-tip"><b>⑥ 수익 계산과 다른 점</b><br>⑥은 낙찰가·세금·등기·명도·이자만 넣어 수익률을 냅니다. 이 란은 여기에 <b>인수 보증금 · 미납관리비 · 수리 예비</b>를 더해 “내가 실제로 준비해야 하는 돈”을 보여 줍니다. 인수 보증금이 확정되면 ⑥의 실투자금도 그만큼 늘어납니다.</div>' +
      '<div class="rp-tip"><b>반드시 원문으로 확정하세요</b><br>말소기준권리일 · 임차인 대항력 · 배당요구 · 유치권은 <b>발급용 등기부등본 + 매각물건명세서 + 현황조사서</b>로 최종 확인해야 합니다. 이 리포트는 공개 조회값 기준이라, 인수 여부가 데이터에 없으면 0원으로 단정하지 않고 <b>미확인</b>으로 남겼습니다.</div>';

    var attrs = ' data-lr-pb="1" data-pb-bid="' + bid + '" data-pb-low="' + bid + '" data-pb-margin="' + (mgOk ? mg : 0) + '"' +
      ' data-pb-assumec="' + assumeC + '" data-pb-assumep="' + assumeP + '" data-pb-poten="' + (assumeP > 0 ? 1 : 0) + '"' +
      ' data-pb-pounk="' + (assumeU > 0 ? 1 : 0) + '" data-pb-nobase="' + (baseDate ? 0 : 1) + '"' +
      ' data-pb-evict="' + evict + '" data-pb-unpaid="' + (unpaidM + mgmtRes) + '" data-pb-repair="' + repair + '"' +
      ' data-pb-acq="' + A.acq + '" data-pb-fee="' + A.fee + '" data-pb-ltv="' + A.ltv + '" data-pb-rate="' + A.rate + '" data-pb-months="' + A.months + '"';

    return '<section class="rp-sec rp-pb"' + attrs + '>' +
      '<div class="rp-secnum">5</div>' +
      '<h3 class="rp-h">💸 낙찰 후 실질 추가 부담금 <em>낙찰가 외에 내가 떠안는 돈</em><span>Post-bid Cost</span></h3>' +
      kpiHtml + sim + rightsHtml + rowsHtml + taxAltNote + notes + '</section>';
  }

  /* ───────────── ⑥ 수익 · 매수(입찰) 계산 ───────────── */
  /* 일반 주소 — 매수 자금·비용 계산 (매도 차익 시나리오는 쓰지 않습니다) */
  function buyCostSection(c) {
    var bp = basePrice(c);
    var buy = bp.v;
    if (!buy) {
      return secHead(6, '수익 · 매수 계산', 'Return') +
        '<div class="rp-tip">기준가가 확인되지 않아 계산하지 않았습니다. ' + noData('AI 감정가 산출 또는 실거래·면적 확인 후 계산') + '</div></section>';
    }
    var r = calcDeal(buy, buy);
    var costSum = r.acq + r.etc + r.evict + r.interest;
    var needAll = buy + costSum;
    var monthCost = r.loan * A.rate / 100 / 12;
    var margin = marginBid(c.hasAI ? c.total : buy, buy * 0.4);
    var mgTxt = margin > 0 ? won(margin) : '산출 불가';
    var gapTxt = margin > 0 ? ('기준가보다 ' + won(buy - margin) + ' 낮은 가격 — 협상 여지 ' + (Math.round((1 - margin / buy) * 1000) / 10) + '%') : '목표 수익률을 만족하는 가격이 없습니다.';

    var kp = kpis([
      ['기준가 (' + esc(bp.label) + ')', wonS(buy)],
      ['실투자금(내 돈)', wonS(r.cash)],
      ['취득·보유 비용 합계', wonS(costSum)],
      ['월 보유비용(이자)', wonS(monthCost)]
    ]);

    var cost = kvTable([
      ['매수 기준가 (' + esc(bp.label) + ')', won(buy), 'num'],
      ['계약금 (가정 10%)', won(buy * 0.1), 'num'],
      ['취득세 (가정 ' + A.acq + '%)', won(r.acq), 'num'],
      ['등기·법무비 (가정 ' + A.fee + '%)', won(r.etc), 'num'],
      ['수리·명도 예비비 (가정)', won(r.evict), 'num'],
      ['대출금 (LTV ' + A.ltv + '% 가정)', '− ' + won(r.loan), 'num'],
      ['대출이자 (연 ' + A.rate + '% · ' + A.months + '개월 가정)', won(r.interest), 'num'],
      ['실투자금 (내가 준비할 현금)', '<em>' + won(r.cash) + '</em>', 'num', 'total']
    ]) + kvTable([
      ['취득·보유 비용 합계 (세금+등기+예비비+이자)', won(costSum), 'num'],
      ['필요 총자금 (기준가 + 비용)', won(needAll), 'num'],
      ['대출 포함 자기자본 비중', pct(r.cash / needAll * 100) + ' <span class="mini">실투자금 ÷ 총자금</span>', 'num total']
    ], 'st2');

    var right = '<div class="mg"><div class="mg-l"><span>보수적 마지노선 매수가</span>' +
      '<b>' + esc(mgTxt) + '</b><small>' + (margin > 0 ? gapTxt + ' (매도가를 AI 추정 시세 ' + wonS(c.hasAI ? c.total : buy) + '로 보고 목표 수익률 ' + A.roi + '%를 맞춘 값)' : gapTxt) + '</small></div></div>' +
      '<div class="rp-tip"><b>적용 가정 (실측값 아님)</b><br>LTV ' + A.ltv + '% · 금리 연 ' + A.rate + '% · 보유 ' + A.months + '개월 · 취득세 ' + A.acq + '% · 등기·법무비 ' + A.fee + '% · 수리·명도 예비비 ' + wonS(r.evict) + '. 기준가만 실측(' + esc(bp.label) + ')입니다.</div>' +
      '<div class="rp-tip"><b>민감도</b><br>매수가 +5%(' + won(buy * 0.05) + ')면 실투자금은 약 ' + won(calcDeal(buy * 1.05, buy * 1.05).cash) + ', 월 이자는 약 ' + won(buy * 1.05 * A.ltv / 100 * A.rate / 100 / 12) + '으로 늘어납니다.</div>' +
      '<div class="rp-tip"><b>이 계산이 말하는 것</b><br>이 값에 사려면 현금 ' + won(r.cash) + '이 필요하고, 대출 ' + wonS(r.loan) + '의 이자로 매달 ' + won(monthCost) + '이 나간다는 뜻입니다. ' +
      (margin > 0 ? '투자 목적이라면 ' + wonS(margin) + ' 이하로 사야 목표 수익률 ' + A.roi + '%가 나옵니다.' : '') + '</div>';

    return secHead(6, '수익 · 매수 자금 계산', 'Return') +
      kp + '<div class="rp-two"><div>' + cost + '</div><div>' + right + '</div></div></section>';
  }

  function profitSection(c) {
    if (!c.auction) return buyCostSection(c);
    var d = c.d || {};
    var bp = basePrice(c);
    var buy = c.auction ? num(d.low) : bp.v;
    var saleBase = c.hasAI ? c.total : (num(d.appraisal) ? num(d.appraisal) : bp.v);
    var sale = Math.round(saleBase * A.salePct / 100);
    if (!buy || !sale) {
      return secHead(6, c.auction ? '수익 · 입찰가 계산' : '수익 · 매수 계산', 'Return') +
        '<div class="rp-tip">기준가와 시세가 확인되지 않아 계산하지 않았습니다. ' +
        noData('AI 감정가 산출 또는 실거래·면적 확인 후 계산') + '</div></section>';
    }
    var r = calcDeal(buy, sale);
    var margin = marginBid(sale, buy);
    var mgText = margin > 0 ? won(margin) : '목표 미달';
    var mgNote;
    if (margin > buy) mgNote = '이 가격을 넘기면 목표 수익률 ' + A.roi + '% 아래로 떨어집니다 (최저가보다 ' + won(margin - buy) + ' 위).';
    else if (margin > 0) mgNote = '목표 수익률 ' + A.roi + '% 기준 상한입니다. 이 가격을 넘기면 수익률이 ' + A.roi + '% 아래로 떨어집니다.';
    else mgNote = '시세 기준으로는 목표 수익률 ' + A.roi + '%가 나오지 않습니다 — 투자 목적이면 보류, 실거주 목적이면 아래 월 비용을 보세요.';

    var kp = c.auction
      ? kpis([['시세 대비 할인', c.hasAI ? '-' + (Math.round((1 - buy / c.total) * 1000) / 10) + '%' : '—', 'red'],
        ['실투자금(내 돈)', wonS(r.cash)], ['예상 수익률', pct(r.roi), 'ok'], ['예상 순이익(세금·비용 후)', wonS(r.profit), 'ok']])
      : kpis([['기준가 (' + esc(bp.label) + ')', wonS(buy)], ['실투자금(내 돈)', wonS(r.cash)],
        ['예상 수익률 (가정)', pct(r.roi), r.roi >= 0 ? 'ok' : 'red'], ['예상 순이익 (가정)', wonS(r.profit), r.profit >= 0 ? 'ok' : 'red']]);

    var cost = kvTable([
      [(c.auction ? '입찰가 (최저입찰가)' : '매수 기준가 (' + esc(bp.label) + ')'), won(buy), 'num'],
      [(c.auction ? '입찰보증금 (' + (num(d.depositRate) || 10) + '%)' : '계약금 (가정 10%)'), won(buy * (c.auction ? (num(d.depositRate) || 10) : 10) / 100), 'num'],
      ['취득세 (가정 ' + A.acq + '%)', won(r.acq), 'num'],
      ['등기·법무비 (가정 ' + A.fee + '%)', won(r.etc), 'num'],
      [(c.auction ? '명도비 (가정)' : '수리·명도 예비비 (가정)'), won(r.evict), 'num'],
      ['대출금 (LTV ' + A.ltv + '% 가정)', '− ' + won(r.loan), 'num'],
      ['대출이자 (연 ' + A.rate + '% · ' + A.months + '개월 가정)', won(r.interest), 'num'],
      ['실투자금 (내가 준비할 현금)', '<em>' + won(r.cash) + '</em>', 'num', 'total']
    ]) + kvTable([
      ['예상 매도가 (시세 × ' + A.salePct + '% 가정)', won(sale), 'num'],
      ['매도 중개수수료 (가정 ' + A.sellRate + '%)', '− ' + won(r.fee), 'num'],
      ['총투입 (기준가+비용+이자)', '− ' + won(r.totalCost), 'num'],
      ['대출 상환 후 회수액', won(r.proceeds), 'num'],
      ['예상 순이익 / 수익률', '<em>' + won(r.profit) + ' · ' + pct(r.roi) + '</em>', 'num', 'total']
    ], 'st2');

    var right = '<div class="mg"><div class="mg-l"><span>' + (c.auction ? '보수적 마지노선 입찰가' : '보수적 마지노선 매수가') + '</span>' +
      '<b>' + esc(mgText) + '</b><small>' + mgNote + '</small></div></div>' +
      '<div class="rp-tip"><b>적용 가정 (실측값 아님)</b><br>LTV ' + A.ltv + '% · 금리 연 ' + A.rate + '% · 보유 ' + A.months + '개월 · 취득세 ' + A.acq + '% · 등기·법무비 ' + A.fee + '% · ' +
      (c.auction ? '명도비 ' : '수리·명도 예비비 ') + wonS(r.evict) + ' · 매도가 ' + wonS(sale) + ' (' + (c.hasAI ? 'AI 추정 시세' : '감정가') + '의 ' + A.salePct + '%) · 중개수수료 ' + A.sellRate + '%</div>' +
      '<div class="rp-tip"><b>민감도</b><br>' + (c.auction ? '입찰가' : '매수가') + ' +5%(' + won(buy * 0.05) + ') 시 순이익은 약 ' + won(r.profit - buy * 0.05 * (1 + A.acq / 100)) + '으로 감소합니다.</div>' +
      '<div class="rp-tip"><b>이 계산이 말하는 것</b><br>' + (c.auction ? '최저가에 받고 ' : '이 값에 사고 ') + A.months + '개월 뒤 ' + wonS(sale) + '에 판다면, 현금 ' + won(r.cash) + '을 넣고 ' + won(r.profit) + '이 남는다는 뜻입니다. ' +
      (r.profit >= 0 ? '매수·매도 가격이 조금만 움직여도 수익률은 빠르게 줄어듭니다.' : '이 가정에서는 손실이므로 매수 근거를 다시 확인하세요.') + '</div>';

    return secHead(6, c.auction ? '수익 · 입찰가 계산' : '수익 · 매수 계산', 'Return', c.auction ? '+ 원문' : '') +
      kp + '<div class="rp-two"><div>' + cost + '</div><div>' + right + '</div></div></section>';
  }

  /* ───────────── ⑦ 관점 · 비교 · 원문 · 체크 ───────────── */
  function perspectiveText(c) {
    var b = c.b;
    if (c.auction) {
      return '낙찰가가 낮을수록 수익이 커지는 구조입니다. 이 리포트는 <b>최저가 입찰</b>을 가정했으므로, 실제 경쟁이 붙으면 수익률은 빠르게 줄어듭니다. ' +
        (c.type === 'resi' ? '실거주·전세 탈출 목적이라면 매도 차익보다 <b>매월 주거비</b>와 명도 기간을 먼저 보세요.' :
          c.type === 'nrg' ? '상업·업무용은 임대수익과 공실률이 핵심입니다. 인수 보증금과 임대차 승계 여부를 명세서로 확인하세요.' :
            '토지는 개발·지목 전환 가치가 별도입니다. 건폐율·용적률과 도로 접면을 먼저 확인하세요.') +
        ' 수익률은 모두 <b>가정값</b>이며 보장되지 않습니다.';
    }
    if (c.type === 'resi') {
      return '실거주·전세 탈출 관점의 물건입니다. AI 추정 감정가 ' + (c.hasAI ? wonS(c.total) : '산출 보류') + '와 실거래 중위를 기준으로, ' +
        '전세 대비 매수 시 <b>매월 주거비</b>가 얼마나 늘고 그만큼 자산이 남는지를 보세요. ' +
        (yearsOf(b) >= 30 ? '준공 ' + yearsOf(b) + '년차로 재건축·리모델링 이슈를 함께 봐야 합니다.' : '준공 ' + (yearsOf(b) || '—') + '년차입니다.');
    }
    if (c.type === 'nrg') {
      return '상업·업무용은 <b>임대수익과 공실률</b>이 가치를 결정합니다. 이 리포트의 AI 추정가는 연면적 × 상업·업무용 실거래 평당가로 계산한 <b>자산가치</b>이며, ' +
        '실제 임대수익은 호실별 계약서로 확인해야 합니다. 아래 표의 손익분기 임대료보다 실제 월세가 높아야 보유가 성립합니다.';
    }
    return '토지는 <b>개발 가능성</b>과 <b>지목·용도지역</b>이 가치를 좌우합니다. AI 추정가는 토지 실거래 평당가 × 대지면적 기준이며, ' +
      '건축 가능 면적·도로 접면·행위제한은 토지이음에서 확인해야 합니다. 지목 전환·개발 인허가 가치는 이 추정가에 포함되지 않습니다.';
  }
  function compareBlock(c) {
    if (c.type === 'resi') {
      var inner = c.rents ? rentCompare(c, c.rents)
        : '<div data-lr-rents="1" data-addr="' + esc(c.jibunAddr) + '" data-type="' + esc((c.resi && c.resi.key) || 'apt') + '">' +
        kvTable([['전세 실거래', '조회 중… <span class="mini">국토부 전월세 신고 · 최근 6개월</span>']]) + '</div>';
      return '<h4 class="rp-sub">전세 vs 매수 — 월 주거비 비교</h4>' + inner;
    }
    if (c.type === 'nrg') {
      var bp = basePrice(c);
      var buy = bp.v;
      if (!buy) return '<h4 class="rp-sub">임대수익 vs 대출이자 — 월 현금흐름</h4>' + kvTable([['기준가', noData('산출 보류')]]);
      var loan = buy * A.ltv / 100, intr = loan * A.rate / 100 / 12;
      return '<h4 class="rp-sub">임대수익 vs 대출이자 — 월 현금흐름</h4>' + kvTable([
        ['기준가 (' + esc(bp.label) + ')', wonS(buy), 'num'],
        ['대출금 (LTV ' + A.ltv + '% 가정)', wonS(loan), 'num'],
        ['월 이자 (연 ' + A.rate + '% 가정)', wonS(intr), 'num'],
        ['손익분기 월 임대료', '<b>' + won(intr) + '</b> <span class="mini">이 금액 이상 받아야 이자 이상</span>', 'num total'],
        ['실제 월 임대료·공실률', noData('조회 데이터 없음 · 호실별 임대차계약서/관리비 내역')]
      ]) + '<div class="rp-tip">임대료·공실률·관리비는 이 API에 없어 가정하지 않았습니다. 호실별 계약서를 받으면 월 현금흐름과 수익률을 같은 표로 다시 계산해 드립니다.</div>';
    }
    var bp2 = basePrice(c), b = c.b;
    var area = c.areaValue || num(b && b.platAreaAll);
    var bc = num(b && b.bcRatAll), vl = num(b && b.vlRatAll);
    var bcNote = '';
    /* 건축물대장이 없는 순수 토지는 용도지역 법정 상한으로 대신 계산합니다(src/llano_buildable.js). */
    if (!bc || !vl) {
      try {
        var BL = global.LLANO_BUILDABLE;
        var z = BL ? BL.find(BL.zoneOf(c)) : null;
        if (z) { bc = num(bc || z.bc); vl = num(vl || z.vlMax); bcNote = ' <span class="mini">' + esc(z.name) + ' 법정 상한</span>'; }
      } catch (eB2) { /* 무시 */ }
    }
    var loan2 = bp2.v * A.ltv / 100, intr2 = loan2 * A.rate / 100 / 12;
    return '<h4 class="rp-sub">토지 — 건폐율·용적률 개발 면적 · 보유이자</h4>' + kvTable([
      ['대지면적', area ? m2(area) + ' (' + pyung(area) + ')' : noData('면적 미확인 · 토지이음'), 'num'],
      ['건폐율 · 용적률', (bc ? comma(bc) + '%' : noData('미확인')) + ' / ' + (vl ? comma(vl) + '%' : noData('미확인')) + bcNote, 'num'],
      ['건축 가능 바닥면적', (area && bc) ? m2(area * bc / 100) : noData('건폐율 확인 필요'), 'num'],
      ['건축 가능 연면적', (area && vl) ? m2(area * vl / 100) : noData('용적률 확인 필요'), 'num'],
      ['매수 시 월 보유이자 (LTV ' + A.ltv + '% · 연 ' + A.rate + '% 가정)', bp2.v ? won(intr2) : noData('기준가 산출 보류'), 'num total']
    ]) + '<div class="rp-tip">건폐율·용적률은 건축물대장 표제부 값입니다. 개발 전 토지이음에서 용도지역 상한·지구단위계획·개발행위허가 필요 여부를 다시 확인하세요.</div>';
  }
  function rentSumTxt(r) {
    if (!r || r.ok === false) return (r && r.reason === 'error') ? noData('전세 자동 조회 실패 · 국토부 실거래가 확인') : '전세 실거래 없음';
    var sj = r.sameJibun && r.sameJibun.jeonse;
    var all = r.jeonse;
    var s = sj || all;
    if (!s || !num(s.medianDeposit)) return '전세 실거래 없음';
    return '<b>' + wonS(s.medianDeposit) + '</b> <span class="mini">' + (sj ? '같은 지번 ' + comma(num(sj.count)) + '건' : '같은 동 ' + comma(num(all.count)) + '건') + ' 중위</span>';
  }
  function jeonseDepOf(r) {
    if (!r || r.ok === false) return 0;
    var sj = r.sameJibun && r.sameJibun.jeonse;
    var s = sj || r.jeonse;
    return s ? num(s.medianDeposit) : 0;
  }
  /* 전세가율 — 전세 중위보증금 ÷ AI 추정 감정가 (자체 계산 · 근거 함께 표기) */
  function jeonseRatioTxt(c, r) {
    var dep = jeonseDepOf(r);
    if (!dep) return (r && r.reason === 'error') ? noData('전세 자동 조회 실패 — 비율 계산 보류') : noData('전세 실거래 없음 — 비율 계산 불가');
    if (!c.hasAI || !c.total) return '전세 중위 ' + wonS(dep) + ' <span class="mini">AI 추정가 산출 보류로 비율 계산 불가</span>';
    var v = Math.round(dep / c.total * 1000) / 10;
    return '<b>' + v + '%</b> <span class="mini">전세 중위 ' + wonS(dep) + ' ÷ AI 추정가 ' + wonS(c.total) + (v >= 80 ? ' · 갭 작음' : (v < 65 ? ' · 갭 큼' : '')) + '</span>';
  }
  function rentCompare(c, r) {
    var sum = rentSumTxt(r);
    var sj = r && r.sameJibun && r.sameJibun.jeonse;
    var s = r ? (sj || (r.jeonse || null)) : null;
    var dep = s ? num(s.medianDeposit) : 0;
    var bp = basePrice(c);
    if (!dep) {
      var why = (r && r.reason === 'error') ? '전세 실거래 자동 조회에 실패했습니다 · 국토부 실거래가에서 직접 확인' : '최근 6개월 전세 신고 없음 · 국토부 실거래가 확인';
      return kvTable([['전세 실거래', noData(why)]]) +
        '<div class="rp-tip">전세 시세가 ' + ((r && r.reason === 'error') ? '조회되지 않아' : '신고되지 않아') + ' 월 주거비 비교를 만들지 않았습니다.</div>';
    }
    var jInt = dep * 0.8 * A.jeonseRate / 100 / 12;
    var loan = bp.v * A.ltv / 100;
    var ownInt = loan * A.rate / 100 / 12;
    var diff = ownInt - jInt;
    return kvTable([
      ['전세 중위 (' + (sj ? '같은 지번' : '같은 동') + ')', sum, 'val'],
      ['전세대출 80% 월 이자 (연 ' + A.jeonseRate + '% 가정)', won(jInt), 'num'],
      ['매수 시 월 이자 (LTV ' + A.ltv + '% · 연 ' + A.rate + '% 가정)', bp.v ? won(ownInt) + ' <span class="mini">대출 ' + wonS(loan) + '</span>' : noData('기준가 산출 보류'), 'numw'],
      ['월 주거비 차이', (diff >= 0 ? '+' : '') + won(diff) + ' <span class="mini">' + (diff >= 0 ? '매수가 더 듦' : '매수가 더 쌈') + '</span>', 'num total']
    ]) + '<div class="rp-tip">전세는 돌려받는 보증금, 매수는 내 명의 자산이 되는 차이를 뺀 단순 비교입니다. 원금 상환·취득세·보유세·수선비는 넣지 않았습니다.</div>';
  }
  var LINKS = [
    { n: '대법원 경매정보', u: 'https://www.courtauction.go.kr/', d: '사건번호로 기일·공고문' },
    { n: '인터넷등기소', u: 'https://www.iros.go.kr/', d: '발급용 등기부 열람' },
    { n: '국토부 실거래가', u: 'https://rt.molit.go.kr/', d: '매매·전월세 신고가' },
    { n: '토지이음', u: 'https://www.eum.go.kr/', d: '용도지역·공시지가' }
  ];
  function linksHtml(c) {
    var eumU = eumUrl(c);
    return '<h4 class="rp-sub">원문 바로가기</h4><div class="src-links">' + LINKS.map(function (l) {
      var u = (l.n === '토지이음') ? eumU : l.u;
      return '<a href="' + u + '" target="_blank" rel="noopener"><b>' + esc(l.n) + '\u00A0↗</b><span>' + esc(l.d) + '</span></a>';
    }).join('') + '</div>' +
      '<p class="rp-note">' + (c.auction ? '사건번호 <b>' + esc((c.d || {}).caseNo || '') + '</b>로 각 사이트에서 기일·공고문·등기부 원문을 확인하세요. ' : '지번 <b>' + esc(c.jibunAddr) + '</b>으로 등기부·실거래·토지이용계획을 확인하세요. ') + 'LLANO는 원문을 보관하지 않습니다.</p>';
  }
  function fieldChecks(c) {
    if (c.type === 'resi') return [
      '실제 사는 사람(점유자)·전입세대, 보증금을 돌려줘야 하는지',
      '누수·곰팡이·결로·소음·층간 진동, 화장실·주방 상태',
      '관리비 체납·장기수선충당금, 주차 대수와 주차 난이도',
      '같은 단지 다른 매물 호가와 최근 3개월 거래',
      '학군·교통·생활편의 — 같은 평형의 거래 속도',
      '재건축·리모델링 추진 여부(안전진단·조합)와 위반건축물 표시'
    ];
    if (c.type === 'nrg') return [
      '호실별 임차인·보증금·월세·관리비, 인수되는 권리',
      '공실 호실 수와 임대 기간, 주요 임차인의 잔여 계약',
      '소방·전기·가스·엘리베이터·냉난방 설비 상태',
      '위반건축물·용도변경 이력, 주차 대수',
      '상권 변화·유동인구·주변 공실률',
      '건축물대장 주용도와 실제 사용 용도 일치 여부'
    ];
    if (c.type === 'land') return [
      '지목과 실제 이용 상태 (대·전·답·임야)',
      '도로 접면 폭(4m 이상), 맹지·가구사이 토지 여부',
      '경사·배수·성토 필요 여부, 지하 매설물',
      '용도지역·지구단위계획·개발행위허가 필요 여부',
      '주변 토지 실거래와 공시지가 추이',
      '지적도·경계 복원 여부(측량 성과도)'
    ];
    return [
      '발급용 등기부와 매각물건명세서로 말소기준·인수 권리 재확인',
      '임차인·점유자 현황, 명도 소요 기간과 비용',
      '체납 관리비·공과금, 선순위 권리',
      '현장 출입 가능 여부, 내부 상태(사진·영상)',
      '주변 중개소 급매 호가 2곳 이상'
    ];
  }
  /* 용어·계산 기준 — 리포트 마지막 해설 (숫자의 뜻을 그대로 설명) */
  function glossaryHtml(c) {
    var bp = basePrice(c);
    var rows = [
      ['AI 추정 감정가', c.type === 'land'
        ? '국토교통부 <b>토지 매매 실거래</b>(같은 동·리 → 시·군·구 같은 지목)의 중위 평당가 × <b>필지면적</b>으로 계산한 자체 추정치입니다. 실거래 표본이 없으면 금액을 단정하지 않고 <b>공시지가액·참고범위</b>만 제시합니다. 감정평가사 감정가·실제 거래가가 아닙니다.'
        : '국토교통부 실거래(최근 6개월)와 건축물대장 면적을 결합해 <b>평당가 × 적용면적</b>으로 계산한 자체 추정치입니다. 감정평가사 감정가·실제 거래가가 아니며, 같은 주소라도 기준(실거래 종류·면적·준공연차 보정)에 따라 값이 달라집니다.'],
      ['적용면적 · 평당가', (c.hasAI
        ? '이 리포트는 <b>' + esc(c.areaLabel || '면적') + ' ' + m2(c.areaValue) + '</b>에 평당 <b>' + perPyeongTxt(c.perPyeong) + '</b>을 곱해 계산했습니다.'
        : ((c.type === 'land' && num(c.areaValue))
          ? '필지면적 <b>' + m2(c.areaValue) + '</b>은 확인했습니다. 토지 실거래 표본이 없어 금액은 공시지가액·참고범위로만 제시합니다.'
          : '면적을 확인하지 못해 금액을 계산하지 않았습니다.'))],
      ['실투자금 (내 돈)', '기준가에 취득세·등기·법무·예비비·보유이자를 더하고 대출금을 뺀 <b>실제로 준비해야 하는 현금</b>입니다. 입찰가·매매가와 다릅니다.'],
      [c.auction ? '보수적 마지노선 입찰가' : '보수적 마지노선 매수가', '목표 수익률 ' + A.roi + '%를 맞추는 가격 상한입니다. 이 가격을 넘기면 같은 매도가 가정에서 수익률이 ' + A.roi + '% 아래로 떨어집니다(가정 계산).'],
      ['전세가율', '전세 중위보증금 ÷ AI 추정 감정가입니다. 80% 이상이면 갭이 작아 매수 부담이 적고, 65% 미만이면 갭이 큽니다.'],
      ['계산 가정', 'LTV ' + A.ltv + '% · 금리 연 ' + A.rate + '% · 보유 ' + A.months + '개월 · 취득세 ' + A.acq + '% · 등기·법무비 ' + A.fee + '% · ' + (c.auction ? '명도비 ' : '수리·명도 예비비 ') + wonS(A.evict) + ' · 매도가 ' + (c.hasAI ? 'AI 추정 시세' : '감정가') + '의 ' + A.salePct + '% · 중개수수료 ' + A.sellRate + '% — 모두 <b>실측값이 아닌 가정</b>입니다.'],
      ['기준가', bp.v ? '이 리포트의 계산 기준가는 <b>' + esc(bp.label) + ' ' + won(bp.v) + '</b>입니다.' : '기준가가 확인되지 않아 금액 계산을 하지 않았습니다.'],
      ['조회하지 않은 것', '등기부 권리관계(근저당·가압류)·임대차계약·위반건축물·체납 관리비는 이 리포트가 조회하지 않습니다. <b>발급용 등기부·건축물대장 발급본·현장</b>에서 확인해야 합니다.']
    ];
    return '<h3 class="rp-h" style="margin-top:16px">용어 · 계산 기준<span>Glossary</span></h3>' +
      kvTable(rows) +
      '<p class="rp-note">위 설명은 이 리포트에 실제로 쓰인 값과 가정을 그대로 적은 것입니다. 값이 바뀌면 계산도 함께 바뀝니다.</p>';
  }

  /* ───────────── ⚠️ 주소 미확인 안내 (2026-12-10) ─────────────
     행안부 주소·지번 매칭, 건축물대장, 브이월드 토지(공시지가), 경매마당, 온비드 어디에서도
     이 지번을 찾지 못했을 때만 뜹니다. 실제 주소·순수 토지·경매 물건에는 나오지 않습니다. */
  function addrUnmatched(c) {
    var j = c.j || {};
    var pc = j.parcel || {};
    var ol = c.ol || {};
    var bldgOk = !!c.b;
    var landOk = (ol.status === 'ok' && (num(ol.area) || num(ol.pricePerM2) || ol.jibuk)) || pc.ok === true;
    var auN = (j.auction && j.auction.items ? j.auction.items.length : 0) + (c.auction ? 1 : 0);
    var obN = (j.onbid && j.onbid.items ? j.onbid.items.length : 0);
    var aiOk = !!(c.hasAI && num(c.total));
    return !bldgOk && !landOk && !auN && !obN && !aiOk;
  }
  function addrWarnHtml(c) {
    var addr = c.jibunAddr || c.addr || c.roadAddr || '';
    return '<div class="rp-warn-addr">' +
      '<div class="rp-warn-h">⚠️ 입력하신 주소(지번)가 확인되지 않습니다</div>' +
      '<div class="rp-warn-b"><b>' + esc(addr) + '</b> — 건축물대장 · 토지(공시지가) · 경매마당 · 온비드 어디에서도 이 지번을 찾지 못했습니다. ' +
      '시·군·구와 동, <b>번지(지번)</b>를 다시 확인하시거나 <b>도로명 + 건물번호</b>로 넣어 주세요. ' +
      '아래 분석은 지번이 확인되지 않은 상태의 조회 결과이니 금액·권리 판단에 쓰지 마세요.' +
      (function () { try { var pr = (c.j && c.j.parcel) || {}; return (pr.ok === false && /브이월드/.test(String(pr.reason || ''))) ? ' <br><span style="font-weight:800">※ 브이월드(VWorld) 서비스 점검·지연 중에는 토지·공시지가를 불러오지 못해 이 경고가 표시될 수 있습니다. 잠시 후 다시 조회해 주세요.</span>' : ''; } catch (eW) { return ''; } })() +
      '</div></div>';
  }

  /* ───────────── 🗺️ 위치 및 연속지적도 · 위성사진 (2026-12-10) ─────────────
     · 브이월드 지도 이미지 API 두 장: ① 배경지도 + 연속지적도(필지 경계) ② 위성·항공사진.
     · 좌표는 브이월드 지오코더(주소 → 경·위도)로 구합니다. 키는 llano.co.kr 도메인 전용 공개키.
     · 좌표를 못 구하면 그림을 그리지 않고(가짜 지도 금지) 토지이음·카카오맵 바로가기만 안내합니다. */
  var VW_KEY = '70E690C8-5C2E-49CD-8ED2-1C2624C156B6';
  var VW_DOM = 'llano.co.kr';
  var vwPt = {};        /* 주소 → {x, y} */
  var vwPend = {};      /* 주소 → [콜백] */
  var vwSeq = 0;

  function vwGeocode(addr, cb) {
    if (!addr) { cb(null); return; }
    if (vwPt[addr]) { cb(vwPt[addr]); return; }
    if (vwPend[addr]) { vwPend[addr].push(cb); return; }
    vwPend[addr] = [cb];
    var fired = false;
    var fin = function (pt) {
      if (fired) return; fired = true;
      if (pt && pt.x && pt.y) vwPt[addr] = pt;
      var list = vwPend[addr] || [];
      delete vwPend[addr];
      for (var i = 0; i < list.length; i++) { try { list[i](pt); } catch (eF) { } }
    };
    var url = 'https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=epsg:4326' +
      '&type=parcel&format=json&key=' + VW_KEY + '&domain=' + VW_DOM + '&address=' + encodeURIComponent(addr);
    var jsonp = function () {
      var name = '__vwPt' + (++vwSeq);
      var s = document.createElement('script');
      var closed = false;
      var end = function (v) {
        if (closed) return; closed = true;
        try { delete global[name]; } catch (eD) { }
        if (s.parentNode) s.parentNode.removeChild(s);
        var r = v && v.response;
        var pt = r && r.status === 'OK' && r.result && r.result.point;
        fin(pt ? { x: pt.x, y: pt.y } : null);
      };
      global[name] = function (d) { end(d); };
      s.onerror = function () { end(null); };
      s.src = url + '&callback=' + name;
      (document.head || document.body).appendChild(s);
      setTimeout(function () { end(null); }, 7000);
    };
    var tried = 0;
    try {
      if (global.fetch) {
        global.fetch(url, { mode: 'cors' }).then(function (r) { return r.json(); }).then(function (d) {
          if (tried++) return;
          var r = d && d.response;
          var pt = r && r.status === 'OK' && r.result && r.result.point;
          if (pt) fin({ x: pt.x, y: pt.y }); else jsonp();
        }).catch(function () { if (!tried++) jsonp(); });
      } else { jsonp(); }
    } catch (eG) { jsonp(); }
  }

  function vwMapUrl(kind, pt) {
    return 'https://api.vworld.kr/req/image?service=image&request=getmap&version=2.0&format=png&errorformat=blank' +
      '&key=' + VW_KEY + '&domain=' + VW_DOM +
      '&basemap=' + (kind === 'photo' ? 'PHOTO' : 'GRAPHIC') +
      '&layers=lp_pa_cbnd_bubun,lp_pa_cbnd_bonbun&styles=' +
      '&crs=EPSG:4326&center=' + pt.x + ',' + pt.y + '&zoom=18&size=660,440';
  }

  /* 지도 아래 바로가기 — 좌표가 있으면 지도·로드뷰, 없으면 주소 검색 */
  function mapLinksHtml(c, pt) {
    var addr = c.jibunAddr || c.roadAddr || '';
    var nm = String(c.jibunAddr || addr).replace(/\s+/g, ' ').trim();
    var out = [];
    if (pt) out.push(['pin', '카카오맵 지도 · 지적편집도', 'https://map.kakao.com/link/map/' + encodeURIComponent(nm) + ',' + pt.y + ',' + pt.x]);
    else out.push(['pin', '카카오맵에서 주소로 보기', 'https://map.kakao.com/link/search/' + encodeURIComponent(addr)]);
    if (pt) out.push(['road', '카카오 로드뷰', 'https://map.kakao.com/link/roadview/' + pt.y + ',' + pt.x]);
    out.push(['naver', '네이버 지도', 'https://map.naver.com/p/search/' + encodeURIComponent(addr)]);
    out.push(['land', '토지이음 · 지적·용도지역', eumUrl(c)]);
    return '<div class="rp-maplinks">' + out.map(function (x) {
      return '<a class="mk-' + x[0] + '" href="' + x[2] + '" target="_blank" rel="noopener">' +
        mapIcon(x[0]) + '<span>' + x[1] + '\u00A0↗</span></a>';
    }).join('') + '</div>';
  }
  function mapFiguresHtml(pt) {
    return '<div class="rp-maps">' +
      '<figure class="rp-mapfig"><div class="rp-mapimg">' +
      '<img data-lr-wait="1" width="660" height="440" alt="연속지적도 (필지 경계)" src="' + esc(vwMapUrl('graphic', pt)) + '"></div>' +
      '<figcaption>연속지적도 · 필지 경계 <b>브이월드</b></figcaption></figure>' +
      '<figure class="rp-mapfig"><div class="rp-mapimg">' +
      '<img data-lr-wait="1" width="660" height="440" alt="위성·항공사진" src="' + esc(vwMapUrl('photo', pt)) + '">' +
      '<span class="rp-mapmk" title="이 필지 중심"></span></div>' +
      '<figcaption>위성 · 항공사진 (빨간 원 = 이 지번 위치) <b>브이월드</b></figcaption></figure>' +
      '</div>';
  }
  /* ───────────── 🛰️ 콤팩트 3D 위성 줌인 카드 (2026-12-10) ─────────────
     · 의뢰인이 위치·주변 현황을 한눈에 보도록 리포트 지도 섹션 맨 위에 넣습니다.
     · 실제 지도는 src/llano_sat_zoom.js(MapLibre + Esri)가 그리고, 여기서는 틀만 만듭니다.
     · 좌표가 없으면 정지 위성사진(Esri)만 들어가고, 인쇄에도 그 사진이 함께 인쇄됩니다. */
  function esriStillUrl(pt) {
    if (!pt) return '';
    var x = Number(pt.x), y = Number(pt.y);
    if (!isFinite(x) || !isFinite(y) || !x || !y) return '';
    var span = 360 / Math.pow(2, 16) * 3.2, hw = span / 2, hh = span * 0.30;
    var bbox = [x - hw, y - hh, x + hw, y + hh].map(function (v) { return Number(v).toFixed(6); }).join(',');
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export' +
      '?bbox=' + bbox + '&bboxSR=4326&imageSR=4326&size=1000,600&format=jpg&f=image';
  }
  function satCardHtml(c) {
    var addr = c.jibunAddr || c.roadAddr || '';
    var pt = vwPt[addr] || null;
    var label = String((c.geo && c.geo.jibun) || '').trim();
    if (!label) { var mm = String(addr).match(/(\d+(?:-\d+)?)\s*(?:번지)?\s*$/); label = mm ? mm[1] : ''; }
    var still = esriStillUrl(pt);
    return '<div class="lsat" data-lr-sat="' + esc(addr) + '" data-lr-satlabel="' + esc(label) + '"' +
      (pt ? ' data-lat="' + esc(String(pt.y)) + '" data-lng="' + esc(String(pt.x)) + '"' : '') + '>' +
      '<div class="lsat-hd"><b>🛰️ 3D 위성 줌인</b><span class="lsat-sub">' + esc(addr) + '</span>' +
      '<div class="lsat-btns">' +
      '<button type="button" class="lsat-btn" data-lsat="fly">🛰️ 다시 줌인</button>' +
      '<button type="button" class="lsat-btn" data-lsat="tilt" aria-pressed="false">2D 보기</button>' +
      '</div></div>' +
      '<div class="lsat-stage">' +
      '<div class="lsat-map" data-lsat-map="1"></div>' +
      '<div class="lsat-load"><span class="sp"></span><span>🛰️ 실사 위성으로 내려오는 중…</span></div>' +
      '<span class="lsat-badge lsat-zoom">3D 실사 위성</span>' +
      '<span class="lsat-src">Esri World Imagery</span>' +
      '</div>' +
      '<div class="lsat-photo"><img alt="위성사진 — ' + esc(addr) + '"' +
      (still ? ' src="' + esc(still) + '"' : '') + '></div>' +
      '<div class="lsat-note">📍 <b>3D 위성 줌인</b> — 이 지번의 위치와 주변 현황을 실사 위성으로 바로 확인하세요. ' +
      '지도를 두 손가락(PC는 <b>Ctrl</b>+휠)으로 확대하면 골목·건물 모양까지 보입니다. ' +
      '<span class="lsat-note-x">인쇄본에는 위성사진이 함께 들어갑니다.</span></div>' +
      '</div>';
  }
  function mapSection(c) {
    var addr = c.jibunAddr || c.roadAddr || '';
    var pt = vwPt[addr] || null;
    var figs = pt ? mapFiguresHtml(pt)
      : '<div class="rp-map-load" data-lr-map="' + esc(addr) + '">🗺️ 연속지적도 · 위성사진을 불러오는 중…</div>';
    return '<h3 class="rp-h" style="margin-top:18px">🗺️ 위치 및 연속지적도<span>Location &amp; Cadastre</span></h3>' +
      '<div data-lr-mapsec="1">' + satCardHtml(c) + '<div data-lr-mapfigs="1">' + figs + '</div>' +
      '<div data-lr-maplinks="1">' + mapLinksHtml(c, pt) + '</div>' +
      '<p class="rp-map-src">지적도·항공사진은 <b>브이월드(VWorld)</b> 공개 지도 이미지(연속지적도 lp_pa_cbnd) 기준입니다. ' +
      '지적 경계는 참고용이며, 정확한 경계는 한국국토정보공사 경계점좌표·측량 성과도로 확인하세요.' +
      (pt ? ' · 좌표 ' + esc(String(pt.x)) + ', ' + esc(String(pt.y)) + ' (WGS84)' : '') + '</p></div>';
  }
  function hydrateMaps(root) {
    if (!root || !root.querySelectorAll) return;
    var els = root.querySelectorAll('[data-lr-map]');
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        if (el.getAttribute('data-lr-busy')) return;
        el.setAttribute('data-lr-busy', '1');
        var addr = el.getAttribute('data-lr-map') || '';
        var cOf = null;
        try {
          var card = el.closest('[data-lr-card]');
          var jj = card && (card.__llanoJ || (global.__LLANO_BY_ADDR && global.__LLANO_BY_ADDR[card.getAttribute('data-lr-key')])) || global.__LLANO_LAST_LOOKUP;
          if (jj) cOf = ctxOf(jj, {});
        } catch (eC) { cOf = null; }
        vwGeocode(addr, function (pt) {
          var sec = el.closest ? el.closest('[data-lr-mapsec]') : null;
          var box = sec ? sec.querySelector('[data-lr-mapfigs]') : null;
          if (box) {
            box.innerHTML = pt ? mapFiguresHtml(pt)
              : '<div class="rp-map-fallback">📍 <b>브이월드(VWorld) 주소 좌표 응답이 없어</b> 지적도·항공사진을 그리지 않았습니다. ' +
                '브이월드 서비스 점검·지연 중일 수 있으니 잠시 후 다시 조회해 보세요. ' +
                '아래 <b>토지이음</b>·<b>카카오맵</b>에서 이 지번의 지적과 위치를 직접 확인하세요.</div>';
          }
          var lk = sec ? sec.querySelector('[data-lr-maplinks]') : null;
          if (lk) lk.innerHTML = mapLinksHtml(cOf || { jibunAddr: addr }, pt);
          /* 🛰️ 위성 줌인 카드 — 좌표가 오면 바로 그 자리에서 켭니다 */
          try {
            var sc = sec ? sec.querySelector('[data-lr-sat]') : null;
            if (sc && pt) {
              sc.setAttribute('data-lat', String(pt.y));
              sc.setAttribute('data-lng', String(pt.x));
              if (sc.getAttribute('data-lsat-state') === 'none') sc.removeAttribute('data-lsat-state');
              var simg = sc.querySelector('.lsat-photo img');
              if (simg && !simg.getAttribute('src')) {
                simg.setAttribute('src', esriStillUrl(pt));
                if (sc.closest && sc.closest('#llano-rpt-print')) simg.setAttribute('data-lr-wait', '1');
              }
            }
          } catch (eSC) { }
          satScan(root);
        });
      })(els[i]);
    }
    /* 좌표가 이미 있는 지도 섹션(연속지적도 그림이 바로 뜬 경우)도 위성 카드를 켭니다 */
    satScan(root);
  }

  /* ───────────── 🛰️ 위성 줌인 모듈 (src/llano_sat_zoom.js) ───────────── */
  var SAT_LOADING = 0;
  function satBase() {
    try {
      var ss = document.getElementsByTagName('script');
      for (var i = 0; i < ss.length; i++) {
        var src = ss[i].src || '';
        if (/llano_report\.js/.test(src)) return src.replace(/llano_report\.js.*$/, '');
      }
    } catch (e) { }
    return '';
  }
  function satScan(root) {
    if (global.LLANO_SAT) {
      try { global.LLANO_SAT.scan(root || document); } catch (eS) { }
      return;
    }
    if (SAT_LOADING === 2) return;      /* 이미 실패 — 조용히 넘어갑니다 */
    if (SAT_LOADING === 1) return;
    SAT_LOADING = 1;
    var s = document.createElement('script');
    s.src = satBase() + 'llano_sat_zoom.js?v=20261210e';
    s.async = true;
    s.onload = function () {
      SAT_LOADING = 0;
      try { global.LLANO_SAT && global.LLANO_SAT.scan(root || document); } catch (e) { }
    };
    s.onerror = function () { SAT_LOADING = 2; };
    (document.head || document.documentElement).appendChild(s);
  }

  function footHtml(c) {
    var j = c.j || {};
    var srcAll = (j.summary && j.summary.sources) ? j.summary.sources.slice() : [];
    var keep = c.type === 'nrg' ? /상업|업무|건축물대장|온비드|AI 추정/
      : (c.type === 'land' ? /토지|건축물대장|AI 추정|온비드/ : /아파트|연립|오피스텔|전월세|건축물대장|AI 추정/);
    var srcPick = srcAll.filter(function (x) { return keep.test(String(x)); });
    if (!srcPick.length) srcPick = srcAll;
    var srcs = srcPick.slice(0, 4).join(' · ');
    return '<div class="rp-foot"><b>출처</b> ' + esc(srcs || '국토교통부 실거래가 · 건축물대장(건축HUB) · 온비드/경매마당 · LLANO AI 추정 모델') +
      ' · 조회 기준 ' + esc(ymdOf(j.fetchedAt) || '') + ' · LLANO Discovery' +
      '<br>본 리포트는 공개 실거래·건축물대장·매각공고를 정리한 <b>분석 자료</b>이며, 법률 대리·중개·투자자문이 아닙니다. ' +
      'AI 감정가·적정가·수익률·세금은 <b>추정치</b>로 실제와 다를 수 있고(같은 주소라도 계산 기준에 따라 값이 달라집니다), ' +
      'LTV·금리·보유기간·취득세·매도가율은 계산을 위한 <b>가정</b>입니다. 수익을 보장하지 않으며 최종 판단과 책임은 이용자에게 있습니다.</div>';
  }

  /* ───────────── 2026-12-29 : 핵심 6줄 권리분석 ─────────────
     대표님 확정 — 토지·건물·아파트·경매·NPL 구분 없이 맨 위에 같은 '핵심 6줄'만 크게 보여 주고,
     길고 복잡한 기존 세부 표·계산식·원문은 모두 <details> 안으로 접습니다.
     ① 물건 ② 시세 ③ 경매 ④ 권리 판정 ⑤ 입찰·매수 참고가 ⑥ 남은 확인
     값은 실제 조회값만 쓰고, 없는 값은 '미확인·미확정'으로 정직하게 표기합니다. */
  function c6Txt(s) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function c6Address(c) {
    var d = c.d || {};
    var a = (c.auction && d.addr) ? d.addr : (c.jibunAddr || c.addr || '');
    a = c6Txt(a);
    var unit = c.hoNm ? ((c.dongNm ? c.dongNm + ' ' : '') + c.hoNm + '호') : '';
    if (unit && a.indexOf(String(c.hoNm)) < 0) a += ' ' + unit;
    return a || '주소 미확인';
  }

  function c6AreaTxt(c) {
    var d = c.d || {}, b = c.b || {}, L = c.landRep || {}, ol = c.ol || {}, p = (c.j && c.j.parcel) || {};
    var av = num(c.areaValue);
    /* 경매 물건 — 경매 공고의 건물·토지 면적을 먼저 (평균 거래면적 같은 추정 면적보다 정확) */
    if (c.auction && (num(d.bldArea) || num(d.landArea))) {
      var aab = [];
      if (num(d.bldArea)) aab.push('건물 ' + m2(d.bldArea) + (pyung(d.bldArea) ? ' (' + pyung(d.bldArea) + ')' : ''));
      if (num(d.landArea)) aab.push('토지 ' + m2(d.landArea));
      return aab.join(' · ');
    }
    if (c.type === 'land') {
      /* 경매 건물인데 건축물대장 지연으로 '토지'로 잡힌 경우 — 경매 공고의 건물·토지 면적을 함께 */
      if (c.auction && num(d.bldArea)) {
        var ab = ['건물 ' + m2(d.bldArea) + (pyung(d.bldArea) ? ' (' + pyung(d.bldArea) + ')' : '')];
        if (num(d.landArea)) ab.push('토지 ' + m2(d.landArea));
        return ab.join(' · ');
      }
      var la = av || num(L.area || p.area || ol.area) || num(d.landArea);
      return la ? ('토지 ' + m2(la) + (pyung(la) ? ' (' + pyung(la) + ')' : '')) : '면적 미확인';
    }
    if (av) {
      var lb = String(c.areaLabel || '');
      var pre = /연면적/.test(lb) ? '연면적 ' : (/전유/.test(lb) ? '전유 ' : (/전용/.test(lb) ? '전용 ' : ''));
      return pre + m2(av) + (pyung(av) ? ' (' + pyung(av) + ')' : '');
    }
    var out = [];
    if (num(d.bldArea)) out.push('건물 ' + m2(d.bldArea) + (pyung(d.bldArea) ? ' (' + pyung(d.bldArea) + ')' : ''));
    if (num(d.landArea)) out.push('토지 ' + m2(d.landArea));
    if (out.length) return out.join(' · ');
    if (b && num(b.totArea)) return '연면적 ' + m2(b.totArea);
    if (b && num(b.platArea)) return '대지 ' + m2(b.platArea);
    return '면적 미확인';
  }

  function rp6Row(no, label, mainHtml, subHtml) {
    return '<li class="rp6-row"><span class="rp6-no" aria-hidden="true">' + no + '</span>' +
      '<span class="rp6-k">' + label + '</span>' +
      '<div class="rp6-v"><div class="rp6-main">' + mainHtml + '</div>' +
      (subHtml ? '<div class="rp6-sub">' + subHtml + '</div>' : '') + '</div></li>';
  }

  function rp6Row1(c) {
    var d = c.d || {}, b = c.b || {};
    var kd = docKind(c);
    var tag = c.auction ? '경매 물건' : ((kd && kd.cls === 'kind-npl') ? 'NPL 물건' : '');
    /* 용도는 쉬운 말로 — 아파트 / 오피스텔 / 빌라·주택 / 상가·빌딩 / 토지 / (경매) 공고 용도 */
    var use = '';
    var _useTxt = c.auction ? c6Txt(d.use || '') : '';
    var _useIsLand = /^(토지|대지|임야|전|답|과수원|목장|잡종지)/.test(_useTxt);
    if (_useTxt && !_useIsLand) use = _useTxt;   /* 경매 공고에 적힌 용도(사무실·아파트·다세대 …)를 우선 */
    else if (c.type === 'land') use = '토지';
    else if (_useTxt) use = _useTxt;
    else if (b && (b.mainPurps || b.etcPurps)) {
      var raw = [b.mainPurps, b.etcPurps].filter(Boolean).join(' ');
      if (/아파트|공동주택/.test(raw)) use = '아파트';
      else if (/오피스텔/.test(raw)) use = '오피스텔';
      else if (/연립|다세대|빌라|단독|주택/.test(raw)) use = '빌라·주택';
      else if (/업무시설|근린생활|판매|상업|숙박|의료|교육/.test(raw)) use = '상가·빌딩';
      else if (/공장|창고/.test(raw)) use = '공장·창고';
      else use = c6Txt(b.mainPurps || '');
    }
    if (!use) use = (TYPE_META[c.type] || {}).label || '부동산';
    var bits = [];
    if (tag) bits.push(tag);
    if (use) bits.push(use);
    if (c.type === 'land' && b && b.jimok) bits.push('지목 ' + b.jimok);
    bits.push(c6AreaTxt(c));
    return { main: esc(c6Address(c)), sub: esc(bits.join(' · ')) };
  }

  function rp6Row2(c) {
    var t = c.t || {}, ol = c.ol || {}, L = c.landRep || {}, ap = c.ap || {}, d = c.d || {};
    var main = '미확인', bits = [];
    var st = mainStat(c);
    var _use = String(d.use || '').trim();
    var auctionBldg = !!(c.auction && _use && !/^(토지|대지|임야|전|답|과수원|목장|잡종지|대|창고|공장|주차장)/.test(_use));
    if (c.type === 'land' && auctionBldg) {
      /* 건축물대장 응답 지연으로 '토지'로 잡힌 경매 건물 — 같은 동 토지 통계를 이 호실 시세로 쓰지 않고 참고로만 */
      var tl0 = t.land || {};
      bits.push('건축물대장 응답 지연 — 이 호실 평형 실거래를 확인하지 못했습니다');
      if (tl0.ok && num(tl0.perPyeong)) bits.push('참고: ' + c6Txt((c.geo && c.geo.dong) || '동') + ' 토지 실거래 ' + comma(num(tl0.count)) + '건 중위 평당 ' + perPyeongTxt(tl0.perPyeong));
    } else if (c.type === 'land') {
      var tl = t.land || {};
      var lj = landJongStat(c);
      /* 2026-12-30 : 이 필지 시세 — 동 전체 '전 지목 혼합' 중위(tl.perPyeong)를 대표 가격으로 쓰지 않습니다.
         ① 같은 지목으로 계산한 AI 추정가(c.hasAI) → ② 같은 지목 실거래(landJongStat) → ③ 미확인.
         (여주 교동 30-3: AI 4,877만원·평당 27만원 vs 전 지목 혼합 평당 442만원 — 18배 충돌 수정) */
      var ljSamePp = !!(lj && num(lj.perPyeong) && num(ap.perPyeong) && Math.abs(num(lj.perPyeong) - num(ap.perPyeong)) <= num(ap.perPyeong) * 0.05);
      if (c.hasAI && num(c.total)) {
        main = won(c.total);
        bits.push('LLANO AI 추정 감정가 (신뢰도 ' + esc(c.conf) + ')' + (num(ap.perPyeong) ? ' · 평당 ' + perPyeongTxt(ap.perPyeong) : '') +
          (ljSamePp ? ' (시·군·구 같은 지목 ' + esc(lj.name) + ' ' + comma(num(lj.count)) + '건 중위)' : ''));
        if (lj && num(lj.perPyeong) && !ljSamePp) bits.push('시·군·구 같은 지목(' + esc(lj.name) + ') ' + comma(num(lj.count)) + '건 중위 평당 ' + perPyeongTxt(lj.perPyeong));
      } else if (lj && num(lj.perPyeong)) {
        main = '평당 ' + perPyeongTxt(lj.perPyeong);
        bits.push('시·군·구 같은 지목(' + esc(lj.name) + ') 토지 실거래 ' + comma(num(lj.count)) + '건 중위');
      } else if (tl.ok && num(tl.perPyeong)) {
        main = '미확인';
        bits.push('같은 지목 실거래 없음 — 지목·면적 확인 필요');
      }
      /* 동 전체 전 지목 혼합 통계는 절대 대표 가격으로 쓰지 않고 참고로만 구분 표기 */
      if (tl.ok && num(tl.perPyeong)) {
        bits.push('참고(전 지목 혼합 · 다른 지목 포함): ' + c6Txt((c.geo && c.geo.dong) || '동') + ' 토지 실거래 ' + comma(num(tl.count)) + '건 중위 평당 ' + perPyeongTxt(tl.perPyeong) +
          (num(tl.perPyeongMin) && num(tl.perPyeongMax) ? ' · 범위 ' + perPyeongTxt(tl.perPyeongMin) + '~' + perPyeongTxt(tl.perPyeongMax) : '') +
          (num(tl.months) ? ' · 최근 ' + num(tl.months) + '개월' : ''));
      }
    } else if (st && num(st.stat.median)) {
      main = won(num(st.stat.median));
      bits.push(c6Txt(st.label || '유사 평형 실거래') + ' ' + comma(num(st.stat.count)) + '건 중위');
      if (num(st.stat.perPyeong)) bits.push('평당 ' + perPyeongTxt(st.stat.perPyeong));
    } else if (c.hasAI) {
      main = won(c.total);
      bits.push('LLANO AI 추정 감정가 (신뢰도 ' + esc(c.conf) + ')' + (num(ap.perPyeong) ? ' · 평당 ' + perPyeongTxt(ap.perPyeong) : ''));
    }
    var offVal = num(ol.value || L.officialValue || (c.j && c.j.parcel && c.j.parcel.value));
    if (ol.status === 'ok' && num(ol.pricePerM2)) {
      bits.push('공시지가 ' + comma(num(ol.pricePerM2)) + '원/㎡' + (offVal ? ' (공시지가액 ' + won(offVal) + ')' : ''));
    } else if (offVal) {
      bits.push('공시지가액 ' + won(offVal));
    } else {
      bits.push(ol.status === 'unavailable' ? '공시지가 미확인(브이월드 지연)' : '공시지가 미확인');
    }
    if (main === '미확인' && !(c.type === 'land' && auctionBldg)) {
      if (c.type === 'land') {
        if (!(t.land && t.land.ok && num(t.land.perPyeong))) bits.unshift('토지 실거래 없음');
      } else bits.unshift('유사 평형 실거래 없음');
    }
    return { main: esc(main), sub: esc(bits.filter(Boolean).join(' · ')) };
  }

  function rp6Row3(c) {
    var d = c.d || {}, j = c.j || {};
    if (c.auction) {
      var main = (d.court || '법원 미확인') + (d.dept ? ' ' + d.dept : '') + ' · ' + (d.caseNo || '사건번호 미확인');
      var stTxt;
      if (d.bidDate) {
        stTxt = '매각기일 ' + ymdP(d.bidDate) + (d.bidTime ? ' ' + d.bidTime : '') +
          (num(d.fails) ? ' · ' + num(d.fails) + '회 유찰(이번 ' + (num(d.fails) + 1) + '회차)' : ' · 신건');
      } else {
        var planned = (d.gicheol || []).filter(function (x) { return x && x.planned; })[0] || null;
        stTxt = '예정물건 · ' + (planned && planned.date ? '최초기일 예상 ' + planned.date + ' (매각기일 미지정)' : '매각기일 미지정');
      }
      var money = [];
      money.push('감정가 ' + (num(d.appraisal) ? won(d.appraisal) : ('미확정' + (d.appraisedAt ? ' (' + d.appraisedAt + ')' : ''))));
      money.push('최저가 ' + (num(d.low) ? won(d.low) : '미확정'));
      if (num(d.claim)) money.push('청구금액 ' + won(d.claim) + ' (' + comma(num(d.claim)) + '원)');
      return { main: esc(main), sub: esc((d.kind ? d.kind + ' · ' : '') + stTxt) + '<br>' + esc(money.join(' · ')) };
    }
    var ob = ((j.onbid && j.onbid.ok && j.onbid.items) ? j.onbid.items : []).filter(function (x) { return x && x.sameJibun; })[0] || null;
    if (ob) {
      return {
        main: '온비드 공매 · ' + esc(ob.name || '공매 물건'),
        sub: esc('감정 ' + won(ob.appraisal) + (ob.round ? ' · ' + ob.round + '회차' : '') +
          (typeof ob.fails === 'number' ? ' · ' + ob.fails + '회 유찰' : '') + (ob.closeDate ? ' · 마감 ' + ob.closeDate : ''))
      };
    }
    var auSame = ((j.auction && j.auction.items) ? j.auction.items : []).filter(function (x) { return x && sameJibunItem(x, c.geo); })[0] || null;
    if (auSame) {
      return {
        main: '법원경매 진행 · ' + esc(auSame.caseNo || '사건번호 미확인'),
        sub: esc([auSame.court || '', auSame.bidDate ? '매각기일 ' + ymdP(auSame.bidDate) : '', num(auSame.low) ? '최저 ' + won(auSame.low) : ''].filter(Boolean).join(' · '))
      };
    }
    return { main: '일반 매물 · 경매 이력 없음', sub: '' };
  }

  function rp6Row4(c) {
    var d = c.d || {};
    if (c.auction) {
      var tenants = d.tenants || [], assumeN = 0, assumeSum = 0;
      tenants.forEach(function (x) {
        var dp = num(x.deposit);
        if (dp > 1e12) return;
        if (x.assume === 'Y' || x.assume === true) { assumeSum += dp; assumeN++; }
      });
      if (assumeN) return { cls: 'danger', label: '위험', line: '낙찰 뒤 임차인 보증금 ' + wonS(assumeSum) + '원을 내가 돌려줘야 합니다 — 매각물건명세서 원문 확인.' };
      if (!tenants.length && !(d.registry || []).length) {
        return { cls: 'unknown', label: '미확인', line: '등기부·임차인 내역이 아직 없습니다 — 발급용 등기부와 매각물건명세서 원문으로 확인하세요.' };
      }
      if (tenants.length) {
        var noAss = tenants.every(function (x) { return !(x.assume === 'Y' || x.assume === true); });
        return {
          cls: 'warn', label: '주의',
          line: '임차인 ' + tenants.length + '명이 조회됩니다 — ' + (noAss ? '대항력이 없으면 인수 부담 0원, 매각물건명세서 원문으로 확인.' : '대항력·인수 여부를 매각물건명세서에서 확인.')
        };
      }
      return { cls: 'warn', label: '주의', line: '임차인은 조회되지 않았지만 점유자·미납 관리비·등기부 원문 확인이 필요합니다.' };
    }
    var v = verdict(c);
    if (v.lv === 'green') return { cls: 'safe', label: '안전', line: '큰 위험 신호는 없습니다 — 계약 전 등기부·현장만 확인하세요.' };
    if (!c.hasAI && !c.b) return { cls: 'unknown', label: '미확인', line: '면적·공시지가 등 확인되지 않은 자료가 있어 판정을 보류했습니다 — 원문으로 확인하세요.' };
    if (!c.hasAI) return { cls: 'warn', label: '주의', line: 'AI 추정 감정가 산출 보류 — ' + (c.ap.basis ? String(c.ap.basis).slice(0, 60) : '면적·실거래 자료가 부족합니다.') };
    return { cls: 'warn', label: '주의', line: 'AI 추정 감정가 ' + won(c.total) + ' (신뢰도 ' + esc(c.conf) + ') — 계약 전 등기부·임대차 원문 확인이 필요합니다.' };
  }

  function rp6Row5(c) {
    var d = c.d || {};
    var market = c.hasAI ? c.total : 0;
    if (c.auction) {
      var assumeN = 0;
      (d.tenants || []).forEach(function (x) { if (x.assume === 'Y' || x.assume === true) assumeN++; });
      if (market && num(d.low)) {
        var low = num(d.low);
        var sale = Math.round(market * A.salePct / 100);
        var mg = marginBid(sale, low);
        if (mg <= 0) {
          return { main: '안전 입찰 상한 없음', sub: '최저가 ' + wonS(low) + '원으로 사도 목표 수익 20%가 나오지 않습니다 · ' + (assumeN ? '인수 보증금 별도' : '인수금 0원 가정') };
        }
        return {
          main: '안전 입찰 상한 ' + wonS(mg) + '원',
          sub: '이번 최저가 ' + wonS(low) + '원 대비 ' + wonS(Math.max(0, mg - low)) + '원 여유 · 예상 수익률 20% 기준 · ' + (assumeN ? '인수 보증금 별도' : '인수금 0원 가정')
        };
      }
      return {
        main: '계산 보류',
        sub: '감정가·최저가와 AI 추정 시세가 확인되면 안전 입찰 상한을 계산합니다' + (num(d.low) ? ' (현재 최저가 ' + wonS(num(d.low)) + '원)' : '') + '.'
      };
    }
    if (market) {
      var buy = Math.round(market * 0.85 / 10000) * 10000;
      return { main: '적정 매수 상한 ' + wonS(buy) + '원', sub: 'AI 추정 시세 ' + won(market) + '의 85% — 취득세·매도비용·목표 수익 10% 반영 (이보다 싸게 사야 남습니다)' };
    }
    var ol = c.ol || {}, L = c.landRep || {};
    var off = num(L.officialValue || ol.value);
    if (off) return { main: '계산 보류', sub: '공시지가액 ' + wonS(off) + '원 참고 — 실거래 표본이 없어 매수 상한은 계산하지 않았습니다.' };
    return { main: '계산 보류', sub: '실거래·AI 추정 시세가 확인되면 적정 매수 상한을 계산합니다.' };
  }

  function rp6Row6(c) {
    var items = [];
    if (c.auction) {
      items = ['발급용 등기부 원문', '임차인 대항력·인수 여부', '미납 관리비·점유자', '현장 상태'];
    } else if (c.type === 'land') {
      items = ['발급용 등기부 원문', '토지이음 용도지역·행위제한', '도로 접면·맹지 여부', '중개소 호가 2곳'];
    } else if (c.type === 'nrg') {
      items = ['발급용 등기부 원문', '임대차·월세 계약', '미납 관리비', '위반건축물'];
    } else {
      items = ['발급용 등기부 원문', '임대차(전입·확정일자)', '미납 관리비', '위반건축물'];
    }
    var main = items.map(function (x) { return '<span class="rp6-chk">☐ ' + esc(x) + '</span>'; }).join('');
    return { mainHtml: main, sub: '' };
  }

  function coreGalleryHtml(c) {
    var d = c.d || {};
    var photos = (d && d.photos) ? d.photos.filter(function (x) { return x && x.url; }).slice(0, 6) : [];
    var ph = '';
    if (photos.length) {
      ph = '<div class="rp6-photos">' + photos.map(function (p) {
        var u = /^https?:/i.test(String(p.url)) ? String(p.url) : (API_BASE + String(p.url));
        return '<a class="rp6-photo" href="' + esc(u) + '" target="_blank" rel="noopener">' +
          '<img src="' + esc(u) + '" alt="' + esc(p.caption || '물건 사진') + '" loading="lazy" onerror="this.style.display=\'none\';if(this.parentNode)this.parentNode.classList.add(\'rp6-photo-err\')">' +
          '<span>' + esc(p.caption || '물건 사진') + '</span></a>';
      }).join('') + '</div>';
    }
    return '<div class="rp6-gallery">' + ph + mapSection(c) + '</div>';
  }

  function core6FromC(c, opt) {
    opt = opt || {};
    var kd = docKind(c);
    var r1 = rp6Row1(c), r2 = rp6Row2(c), r3 = rp6Row3(c), r4 = rp6Row4(c), r5 = rp6Row5(c), r6 = rp6Row6(c);
    var act = opt.actions || '';
    if (opt.pdf) act = '<button type="button" class="rp-btn rp6-pdf" data-lr-print="1">📄 PDF 저장</button>';
    return '<section class="rp6" aria-label="핵심 6줄 권리분석">' +
      '<div class="rp6-top"><div class="rp6-title"><span class="rp6-kicker">' + esc(((kd && kd.icon) || '') + ' ' + ((kd && kd.label) || '') + ' · 반드시 알아야 할 6가지') + '</span>' +
      '<b>핵심 6줄 권리분석</b></div>' + (act ? '<div class="rp6-act">' + act + '</div>' : '') + '</div>' +
      '<ol class="rp6-rows">' +
      rp6Row(1, '물건', r1.main, r1.sub) +
      rp6Row(2, '시세', r2.main, r2.sub) +
      rp6Row(3, '경매', r3.main, r3.sub) +
      rp6Row(4, '권리 판정', '<span class="rp6-badge ' + r4.cls + '">' + r4.label + '</span>', r4.line) +
      rp6Row(5, '입찰·매수 참고가', r5.main, r5.sub) +
      rp6Row(6, '남은 확인', r6.mainHtml, r6.sub) +
      '</ol></section>';
  }

  /* ───────────── 조립 ───────────── */
  function html(j, opt) {
    opt = opt || {};
    if (!j || j.ok !== true) return '';
    /* 2026-12-05 : 다른 동·리 경매·실거래가 이 물건의 값으로 섮지 않도록 여기서 한 번 더 검증합니다. */
    try {
      var gd = global.LLANO_ADDR_GUARD;
      if (gd && gd.sanitize) j = gd.sanitize(j, j.addr || (j.geo && (j.geo.input || j.geo.caseNo)) || '');
    } catch (eG) { /* 무시 */ }
    ensureCss(); bind();
    try { j.__llanoOpt = opt; } catch (eO) { }
    var c = ctxOf(j, opt);
    var key = String(c.addr);
    try { (global.__LLANO_BY_ADDR = global.__LLANO_BY_ADDR || {})[key] = j; } catch (e0) { }

    var meta = TYPE_META[c.type] || TYPE_META.resi;
    var v = verdict(c);
    var ic = v.lv === 'green' ? '🟢' : (v.lv === 'red' ? '🔴' : '🟡');
    var safe = '<div class="rp-safe ' + (v.lv === 'green' ? '' : v.lv) + '">' +
      '<div class="rp-safe-h">' + ic + ' 매수 후 예상 문제점 — ' + (v.lv === 'green' ? '없음' : '있음') + ' — ' + esc(v.badge.replace(/^[^\s]+\s/, '')) + '</div>' +
      '<div class="rp-safe-l">' + v.line + '</div>' +
      '<div class="rp-safe-chk">' + v.chk + '</div>' +
      '<div class="rp-map">' +
      '<a class="brk" href="' + brokerUrl(c.jibunAddr || c.roadAddr, 'kakao') + '" target="_blank" rel="noopener">🏢 주변 중개소 위치·전화(카카오맵)</a>' +
      '<a class="brk" href="' + brokerUrl(c.jibunAddr || c.roadAddr, 'naver') + '" target="_blank" rel="noopener">🏢 네이버 부동산 중개소</a>' +
      '</div></div>';

    var d = c.d || {};
    var bp = basePrice(c), mv = tradeMedian(c);
    var deal;
    if (c.auction && c.hasAI && num(d.low)) {
      var pf = calcDeal(num(d.low), Math.round(c.total * A.salePct / 100));
      deal = '<div class="rp-deal"><div class="rp-deal-h">💰 사면 얼마나 남을까 — 같은 가정으로 계산</div>' +
        '<div class="rp-deal-1">AI 추정 시세 ' + wonS(c.total) + ' 원보다 <b>' + wonS(c.total - num(d.low)) + ' 원</b> 싸게 입찰</div>' +
        '<div class="rp-deal-ai" style="margin-top:5px;font-size:13px;font-weight:900;color:#14532D;line-height:1.5">🤖 LLANO AI 추정 감정가 <b style="color:#047857">' + won(c.total) + '</b>' +
        '<span style="font-weight:800;font-size:12px;color:#3F6B4F;margin-left:6px">자체 모델 · 평당 ' + perPyeongTxt(c.perPyeong) + ' · 최저가 대비 ' + (Math.round((1 - num(d.low) / c.total) * 1000) / 10) + '% 낮음</span></div>' +
        '<div class="rp-deal-2">세금·비용 다 빼고 <b class="' + (pf.profit >= 0 ? '' : 'neg') + '">' + (pf.profit >= 0 ? '+' : '−') + wonS(Math.abs(pf.profit)) + ' 원</b> ' + (pf.profit >= 0 ? '남습니다' : '손해입니다') +
        '<em>내 돈 ' + wonS(pf.cash) + ' 대비 ' + pct(pf.roi) + '</em></div>' +
        '<div class="rp-safe-chk" style="margin-top:6px">매도가는 AI 추정 시세의 ' + A.salePct + '%(' + wonS(Math.round(c.total * A.salePct / 100)) + ' 원)로 보수적으로 잡았고, 취득세·등기·명도·이자·매도 수수료를 모두 뺀 <b>가정 계산</b>입니다.</div></div>';
    } else if (c.hasAI) {
      var pr = calcDeal(c.total, Math.round(c.total * A.salePct / 100));
      var gapTxt = (mv.v && bp.v) ? Math.round((bp.v - mv.v) / mv.v * 1000) / 10 : 0;
      var cmpTxt = !mv.v
        ? (c.type === 'land' ? '같은 동·리 실거래 없음 — 시·군·구 같은 지목 기준' : '비교할 실거래 중위 없음')
        : (Math.abs(gapTxt) < 0.5 ? '실거래 중위 ' + won(mv.v) + '과 같은 수준' : '실거래 중위 ' + won(mv.v) + ' 대비 ' + (gapTxt >= 0 ? '+' : '') + gapTxt + '%');
      deal = '<div class="rp-deal"><div class="rp-deal-h">💰 AI 추정 감정가 · 적정 가치 한눈에 보기</div>' +
        '<div class="rp-deal-1">AI 추정 감정가 <b>' + won(c.total) + '</b></div>' +
        '<div class="rp-deal-ai" style="margin-top:5px;font-size:13px;font-weight:900;color:#14532D;line-height:1.5">' +
        cmpTxt + ' · 평당 <b style="color:#047857">' + perPyeongTxt(c.perPyeong) + '</b>' +
        '<span style="font-weight:800;font-size:12px;color:#3F6B4F;margin-left:6px">신뢰도 ' + esc(c.conf) + '</span></div>' +
        '<div class="rp-deal-2">이 값에 사면 내 돈 <b>' + wonS(pr.cash) + '</b> 필요' +
        '<em>LTV ' + A.ltv + '% · 취득세 등 포함 가정</em></div>' +
        '<div class="rp-safe-chk" style="margin-top:6px">기준가 ' + wonS(c.total) + '에 계약금 10%(' + wonS(Math.round(c.total * 0.1)) + ') · 취득세 ' + A.acq + '%(' + wonS(pr.acq) + ') · 등기·법무 ' + A.fee + '% · 예비비 ' + wonS(pr.evict) + ' · 이자 ' + wonS(pr.interest) + '를 넣고 대출 ' + A.ltv + '%(' + wonS(pr.loan) + ')를 뺀 금액입니다. 실제 대출·세금은 심사·지자체에 따라 다릅니다.</div></div>';
    } else if (c.type === 'land' && c.ap && c.ap.refByOfficial && num(c.ap.refByOfficial.low)) {
      /* 토지 실거래 표본이 없을 때 — 확정된 공시지가액에 통상 배율 범위만 참고로 보여 줍니다. */
      deal = '<div class="rp-deal" style="border-color:#B45309;background:linear-gradient(180deg,#FFFBEB,#FFFFFF)"><div class="rp-deal-h" style="color:#92400E">💰 토지 가치 · 공시지가 기준 참고범위</div>' +
        '<div class="rp-deal-1">공시지가액 <b>' + won(num(c.ap.officialValue)) + '</b> 기준 <b>' + won(c.ap.refByOfficial.low) + ' ~ ' + won(c.ap.refByOfficial.high) + '</b></div>' +
        '<div class="rp-deal-2" style="font-size:13px;border-top-color:#FCD34D">토지 실거래 표본이 없어 시세를 단정하지 않았습니다 — ' + esc(c.ap.refByOfficial.note || '') + '</div>' +
        '<div class="rp-safe-chk" style="margin-top:6px">매수 전 <b>토지이음 용도지역·행위제한</b>, <b>도로 접면(맹지)</b>, <b>인근 중개소 호가 2곳</b>을 확인하세요. 아래 <b>토지 상세 자료</b>에 경매·공매와 원문 링크가 있습니다.</div></div>';
    } else {
      deal = '<div class="rp-deal" style="border-color:#CBD5E1;background:linear-gradient(180deg,#F8FAFC,#FFFFFF)"><div class="rp-deal-h" style="color:#334155">💰 AI 추정 감정가 · 산출 보류</div>' +
        '<div class="rp-deal-1" style="font-size:13px">' + esc(c.ap.basis || '면적·실거래 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
        (c.ap.perPyeong ? '<div class="rp-deal-2" style="font-size:13px;border-top-color:#E2E8F0">같은 동 참고 평당 <b style="color:#0F172A;font-size:16px">' + perPyeongTxt(c.ap.perPyeong) + '</b> — 면적이 확인되면 바로 계산합니다.</div>' : '') +
        areaInputBox(c) + '</div>';
    }

    var checks = checksOf(c);
    var must = '<div class="rp-must" id="rpMust"><div class="rp-must-h">✅ 의뢰인 필수 체크리스트<em><span class="rp-must-n">0</span>/4 확인</em></div>' +
      checks.map(function (t) { return '<label class="rp-must-l"><span class="rp-cb" role="checkbox" aria-checked="false" tabindex="0"></span><span>' + t + '</span></label>'; }).join('') + '</div>';

    var s4 = marketSection(c);
    var sPB = postBidSection(c); /* 2026-12-11 : 경매 — 낙찰 후 실질 추가 부담금 */
    var s5 = profitSection(c);
    var view = '<h3 class="rp-h" style="margin-top:18px">' + esc((TYPE_META[c.type] || {}).label) + (c.auction ? ' 경매' : '') + ' 관점<span>Perspective</span></h3>' +
      '<p style="font-size:13.5px;color:#33414E;line-height:1.8;margin:0">' + perspectiveText(c) + '</p>' +
      compareBlock(c);
    var chkList = '<h3 class="rp-h">' + (c.auction ? '입찰 전' : '임장 전') + ' 체크리스트<span>Checklist</span></h3><ul class="rp-list warn">' +
      fieldChecks(c).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') +
      '<li>주변 부동산중개소 2곳에서 <b>지금 팔면 얼마인지(급매 호가)</b> 확인 — <a href="' + brokerUrl(c.jibunAddr || c.roadAddr, 'kakao') + '" target="_blank" rel="noopener" style="font-weight:900;color:#9A3412;text-decoration:underline">🏢 이 주소 주변 중개소 보기</a></li></ul>';

    var tools = opt.noPrint ? '' : '<div class="rp-tools">' +
      '<button type="button" class="rp-btn" data-lr-print="1">🖨️ 리서치 리포트 PDF 인쇄 / 저장</button>' +
      '<button type="button" class="rp-btn rp-btn2" data-lr-print="2">📄 1장 요약</button></div>';

    var brief = !!opt.brief;
    var brief0 = !!opt.brief;
    var isLandDoc = (c.type === 'land');
    /* 순수 토지는 무료로 보이는 상단에 지목·면적·공시지가·토지 시세를 먼저 채워
       '토지가 나오지 않는' 화면이 되지 않게 합니다. */
    var landTop = (isLandDoc && !brief) ? landSummaryHtml(c) : '';
    var warnAddr = addrUnmatched(c) ? addrWarnHtml(c) : '';
    var body = headHtml(c) + statusStrip(c) + tools + safe + deal + valueBox(c) + landTop +
      (brief0 ? '' : (statusSection(c) + buySellSection(c) + must)) + baseSection(c, brief0);
    if (!brief) body += scheduleSection(c) + rightsSection(c) + s4 + (isLandDoc ? landDeepHtml(c) : '') + sPB + s5 + view + linksHtml(c) + chkList;
    if (!brief) body += glossaryHtml(c);
    body += footHtml(c);

    if (!opt.noPrint) scheduleHydrate();
    var _cls = 'rp-doc' + (brief ? ' rp-brief' : '');
    var _attr = ' data-lr-card="1"' + (brief ? ' data-lr-brief="1"' : '') + ' data-lr-key="' + esc(key) + '" data-lr-kind="' + esc(c.kind) + '" data-lr-type="' + esc(c.type) + '"';
    /* 2026-12-29 핵심 6줄 통일 — ① 큰 사진·지적도·지도 → ② 핵심 6줄 → ③ 나머지 세부는 접기.
       noCore6(analyzer 실측 카드 안) 은 접힌 세부 본문만 돌려줍니다. */
    if (brief || opt.noCore6) return '<div class="' + _cls + '"' + _attr + '>' + body + '</div>';
    var _gallery = coreGalleryHtml(c);
    var _core6 = core6FromC(c, { pdf: !opt.noPrint });
    var _more = '<details class="rp6-more"' + ((opt.noPrint || opt.expand) ? ' open' : '') + '>' +
      '<summary><span>세부 내역·계산 표 펼치기</span><span class="rp6-ar" aria-hidden="true">▾</span></summary>' +
      '<div class="rp6-rest">' + body + '</div></details>';
    return '<div class="' + _cls + '"' + _attr + '>' + warnAddr + _gallery + _core6 + _more + '</div>';
  }

  /* ───────────── 스타일 ───────────── */
  var RP_CSS = ".rp-doc{color:#16202A;font-size:12.5px}\n.rp-doc .rp-head{display:flex;justify-content:space-between;gap:20px;padding-bottom:16px;border-bottom:2px solid var(--navy);margin-bottom:6px}\n.rp-doc .rp-brand{display:flex;align-items:center;gap:12px;margin-bottom:10px}\n.rp-doc .rp-brand .ll-logo{height:36px;width:auto}\n.rp-doc .rp-brand span{font-family:var(--mono);font-size:8.5px;letter-spacing:.16em;color:var(--faint);font-weight:700;text-transform:uppercase;padding-left:12px;border-left:1px solid var(--line)}\n.rp-doc .rp-head h2{font-size:23px;letter-spacing:-.04em;line-height:1.3;margin:7px 0 4px;font-weight:800}\n.rp-doc .rp-head .sub{font-size:13.5px;color:var(--muted);font-variant-numeric:tabular-nums}\n.rp-doc .rp-stamp{flex:0 0 auto;border:1px solid var(--gold-line);background:#FAFBF6;padding:9px 12px;text-align:center;min-width:104px;align-self:flex-start}\n.rp-doc .rp-stamp b{display:block;font-size:17px;color:#237F38;letter-spacing:-.04em;font-variant-numeric:tabular-nums}\n.rp-doc .rp-stamp span{font-family:var(--mono);font-size:8.5px;color:#4C7D5B;letter-spacing:.08em}\n.rp-doc .rp-meta{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;padding:8px 0 0;font-family:var(--mono);font-size:12px;color:var(--faint);letter-spacing:.04em}\n.rp-doc .rp-meta .srcs{display:flex;gap:4px;flex-wrap:wrap}\n.rp-doc .rp-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line);margin:18px 0 4px}\n.rp-doc .rp-kpi{background:#fff;padding:11px 12px}\n.rp-doc .rp-kpi span{font-family:var(--mono);font-size:12px;letter-spacing:.08em;color:var(--muted);display:block;text-transform:uppercase}\n.rp-doc .rp-kpi b{font-size:15px;letter-spacing:-.04em;display:block;margin-top:3px;font-variant-numeric:tabular-nums}\n.rp-doc .rp-kpi b.ok{color:var(--ok)}\n.rp-doc .rp-kpi b.red{color:var(--red)}\n.rp-doc .rp-h{font-size:17px;font-weight:900;letter-spacing:-.02em;line-height:1.3;margin:24px 0 9px;padding:8px 12px;background:#F1F7F2;border-left:5px solid #15803D;border-radius:4px;color:#0B3B22;display:flex;justify-content:space-between;align-items:baseline;gap:10px}\n.rp-doc .rp-h span{font-family:var(--mono);font-size:10px;color:#3F6B4F;letter-spacing:.1em;font-weight:700;text-transform:uppercase;white-space:nowrap}\n.rp-doc table.rt{width:100%;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}\n.rp-doc table.rt th,.rp-doc table.rt td{border:1px solid var(--line2);padding:7px 9px;text-align:left;vertical-align:top;line-height:1.5}\n.rp-doc table.rt th{background:#f5f7fa;font-size:13px;color:#4a5b6b;font-weight:800;width:25%}\n.rp-doc table.rt td.num{text-align:right;white-space:nowrap}\n.rp-doc table.rt tr.total th,.rp-doc table.rt tr.total td{background:#F4F8F3;font-weight:800;border-top:1px solid var(--gold-line)}\n.rp-doc table.rt thead th{width:auto;text-align:center;background:#eef2f6;font-size:12.5px;letter-spacing:.02em}\n.rp-doc table.rt thead th:first-child{text-align:left}\n.rp-doc table.rt td em{font-style:normal;color:var(--ok);font-weight:700}\n.rp-doc table.rt{table-layout:fixed}\n.rp-doc table.rt th,.rp-doc table.rt td{word-break:keep-all;overflow-wrap:break-word}\n.rp-doc table.rt th{white-space:normal}\n.rp-doc table.rt td.val{text-align:left;white-space:normal;word-break:keep-all;overflow-wrap:break-word}\n.rp-doc table.rt td.numw{text-align:right;white-space:normal;word-break:keep-all;overflow-wrap:break-word}\n.rp-doc table.rt.kvr th{width:132px}\n.rp-doc table.rt.kvr td{white-space:normal}\n.rp-doc table.rt.ladder thead th:nth-child(1){width:18%}\n.rp-doc table.rt.ladder thead th:nth-child(2){width:32%}\n.rp-doc table.rt.ladder thead th:nth-child(3){width:25%}\n.rp-doc table.rt.ladder thead th:nth-child(4){width:25%}\n.rp-doc table.rt.tx thead th:first-child{width:28%}\n.rp-doc table.rt.tx thead th:nth-child(2){width:40%}\n.rp-doc table.rt.tx thead th:nth-child(3){width:32%}\n.rp-doc .rp-range{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:var(--line2);border:1px solid var(--line2);margin-top:9px}\n.rp-doc .rp-range div{background:#fff;padding:9px 11px}\n.rp-doc .rp-range span{font-family:var(--mono);font-size:11px;letter-spacing:.06em;color:var(--muted);display:block}\n.rp-doc .rp-range b{display:block;font-size:15px;letter-spacing:-.03em;margin-top:2px;font-variant-numeric:tabular-nums}\n.rp-doc .rp-range em{display:block;font-style:normal;font-size:11.5px;color:#5a6d7e;margin-top:2px;font-variant-numeric:tabular-nums}\n.rp-doc .rp-land{display:grid;grid-template-columns:104px minmax(0,1fr) auto;align-items:center;gap:10px;border:1px solid #D6E7DA;background:#FAFBF6;padding:10px 12px;margin-top:9px;font-size:12.5px;color:#3D5643;line-height:1.6}\n.rp-doc .rp-land .k{font-family:var(--mono);font-size:10.5px;letter-spacing:.1em;color:#237F38;font-weight:700}\n.rp-doc .rp-land .v{min-width:0;word-break:keep-all}\n.rp-doc .rp-land .b{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}\n.rp-doc .rp-land a{display:inline-flex;align-items:center;gap:5px;background:#fff;border:1px solid #BBD8C4;border-radius:999px;padding:5px 10px;font-size:12.5px;font-weight:900;color:#0F172A;white-space:nowrap}\n.rp-doc .rp-land a:hover{background:#EFF6F0}\n.rp-doc .rp-note{font-size:12.5px;color:var(--muted);line-height:1.65;margin-top:6px}\n.rp-doc .rp-cols{display:grid;grid-template-columns:1fr 1fr;gap:20px}\n.rp-doc .rp-two{display:grid;grid-template-columns:1.05fr .95fr;gap:20px}\n.rp-doc .ai-box{border:1px solid var(--line);background:var(--paper);padding:12px 13px;margin-top:8px}\n.rp-doc .ai-box .hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}\n.rp-doc .ai-box .hd b{font-size:12.5px;letter-spacing:.08em;color:var(--muted);font-family:var(--mono);text-transform:uppercase}\n.rp-doc .ai-box .val{font-size:18px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}\n.rp-doc .ai-box .f{font-family:var(--mono);font-size:12.5px;color:#5a6d7e;margin-top:5px;line-height:1.65;background:#fff;border:1px dashed #d5dde6;padding:6px 7px}\n.rp-doc .tl{border-left:1px solid var(--gold-line);padding-left:14px;margin-top:6px}\n.rp-doc .tl .pt{position:relative;margin-bottom:10px}\n.rp-doc .tl .pt:before{content:\"\";position:absolute;left:-18px;top:5px;width:6px;height:6px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 2px #fff}\n.rp-doc .tl .pt .d{font-family:var(--mono);font-size:12px;letter-spacing:.06em;color:var(--muted)}\n.rp-doc .tl .pt .t{font-size:13.5px;font-weight:700;line-height:1.45}\n.rp-doc .tl .pt.sold:before{background:var(--ok)}\n.rp-doc .tl .pt.risk:before{background:var(--red)}\n.rp-doc .rp-list li{position:relative;padding-left:13px;font-size:13.5px;color:#33414E;line-height:1.65;margin-bottom:5px}\n.rp-doc .rp-list li:before{content:\"\";position:absolute;left:1px;top:7px;width:4px;height:4px;background:var(--gold)}\n.rp-doc .rp-list.warn li:before{background:var(--red)}\n.rp-doc .rp-tip{background:#FAFBF6;border:1px solid #D6E7DA;padding:10px 12px;font-size:13px;color:#3D5643;line-height:1.7;margin-top:9px}\n.rp-doc .rp-foot{margin-top:22px;padding-top:12px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);line-height:1.7}\n.rp-doc .rp-cta{margin-top:14px;background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#fff;border-radius:2px;padding:15px 17px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}\n.rp-doc .rp-cta b{font-size:13px;letter-spacing:-.02em}\n.rp-doc .rp-cta span{font-size:13px;color:#a9bccc;display:block;margin-top:2px}\n.rp-doc .rp-cta .btn{font-size:13.5px;padding:9px 13px}\n.rp-doc .rp-safe{margin:0 0 14px;border:2px solid #15803D;border-radius:10px;background:#F0FDF4;padding:12px 14px}\n.rp-doc .rp-safe.amber{border-color:#D97706;background:#FFFBEB}\n.rp-doc .rp-safe.red{border-color:#DC2626;background:#FEF2F2}\n.rp-doc .rp-safe-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font-size:15.5px;font-weight:900;color:#14532D;letter-spacing:-.02em;line-height:1.35}\n.rp-doc .rp-safe.amber .rp-safe-h{color:#92400E}\n.rp-doc .rp-safe.red .rp-safe-h{color:#991B1B}\n.rp-doc .rp-safe-h em{font-style:normal;font-size:13px;font-weight:900;background:#DCFCE7;border:1px solid #86EFAC;color:#14532D;border-radius:999px;padding:2px 9px;white-space:nowrap}\n.rp-doc .rp-safe.amber .rp-safe-h em{background:#FDE68A;border-color:#F59E0B;color:#92400E}\n.rp-doc .rp-safe.red .rp-safe-h em{background:#FEE2E2;border-color:#FCA5A5;color:#991B1B}\n.rp-doc .rp-safe-l{margin-top:6px;font-size:13.5px;font-weight:800;color:#1F2937;line-height:1.6}\n.rp-doc .rp-safe-l b{color:#B91C1C}\n.rp-doc .rp-safe-l b.ok{color:#047857}\n.rp-doc .rp-safe-chk{margin-top:6px;font-size:13.5px;font-weight:700;color:#475569;line-height:1.65}\n.rp-doc .rp-safe-chk b{color:#92400E}\n.rp-doc .rp-deal{margin:0 0 14px;border:2px solid #15803D;border-radius:10px;background:linear-gradient(180deg,#F0FDF4,#FFFFFF);padding:11px 13px}\n.rp-doc .rp-deal-h{font-size:12.5px;font-weight:900;color:#14532D;letter-spacing:-.01em}\n.rp-doc .rp-deal-1{margin-top:5px;font-size:14px;font-weight:900;color:#0F172A;line-height:1.5}\n.rp-doc .rp-deal-1 b{font-size:18px;font-weight:900;color:#B91C1C;letter-spacing:-.03em}\n.rp-doc .rp-deal-2{margin-top:5px;padding-top:7px;border-top:1px dashed #86EFAC;font-size:14px;font-weight:900;color:#0F172A;line-height:1.5}\n.rp-doc .rp-deal-2 b{font-size:20px;font-weight:900;color:#047857;letter-spacing:-.035em}\n.rp-doc .rp-deal-2 b.neg{color:#B91C1C}\n.rp-doc .rp-deal-2 em{display:inline-block;margin-left:6px;font-style:normal;font-size:13.5px;font-weight:900;color:#065F46;background:#DCFCE7;border:1px solid #86EFAC;border-radius:999px;padding:1px 8px}\n.rp-doc .rp-must{margin:0 0 14px;border:2px solid #B45309;border-radius:10px;background:#FFFBEB;padding:11px 13px}\n.rp-doc .rp-must-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font-size:14px;font-weight:900;color:#7C2D12;letter-spacing:-.01em}\n.rp-doc .rp-must-h em{font-style:normal;font-size:13px;font-weight:900;color:#92400E;background:#FDE68A;border-radius:999px;padding:1px 8px}\n.rp-doc .rp-must-l{display:flex;align-items:flex-start;gap:7px;margin-top:6px;font-size:12.5px;font-weight:800;color:#1F2937;line-height:1.55;cursor:pointer}\n.rp-doc .rp-must-l input{flex:none;width:16px;height:16px;margin-top:2px;accent-color:#B45309;cursor:pointer}\n.rp-doc .rp-must-l b{color:#7C2D12}\n.rp-doc .rp-must-l b.ok{color:#047857}\n.rp-doc .rp-must-l b.warn{color:#B91C1C}\n.rp-doc .rp-must-l a{color:#9A3412;font-weight:900;text-decoration:underline}\n.rp-doc .rp-must.done{border-color:#15803D;background:#F0FDF4}\n.rp-doc .rp-must.done .rp-must-h{color:#14532D}\n.rp-doc .rp-must.done .rp-must-h em{background:#DCFCE7;color:#14532D}\n.rp-doc .rp-sec{position:relative;margin-bottom:6px}\n.rp-doc .rp-secnum{position:absolute;top:10px;left:11px;width:23px;height:23px;border-radius:6px;background:#0B5B2A;color:#fff;font-size:13.5px;font-weight:900;display:flex;align-items:center;justify-content:center;font-family:var(--mono)}\n.rp-doc .rp-sec .rp-h{padding-left:52px}\n.rp-doc .rp-h em{font-style:normal;font-size:13px;font-weight:800;color:#B45309;margin-left:6px}\n.rp-doc .rp-sub{font-size:15.5px;font-weight:900;color:#0F172A;letter-spacing:-.01em;line-height:1.35;margin:16px 0 7px;padding-left:10px;border-left:4px solid #94A3B8}\n.rp-doc .rt .mini{font-size:12.5px;color:#334155;line-height:1.5}\n.rp-doc .rt em.now{font-style:normal;font-size:12px;font-weight:800;color:#fff;background:var(--red,#C0392B);border-radius:4px;padding:1px 4px;margin-left:4px}\n.rp-doc .mg{display:flex;gap:10px;border:1px solid #DCE6F0;border-left:4px solid var(--gold);border-radius:10px;background:#FBFCFE;padding:12px 14px;margin-bottom:10px;flex-wrap:wrap}\n.rp-doc .mg-l{flex:1 1 190px;min-width:0}\n.rp-doc .mg-l span{display:block;font-size:13px;font-weight:800;color:#54697D;letter-spacing:.01em}\n.rp-doc .mg-l b{display:block;font-size:19px;font-weight:900;color:var(--navy);letter-spacing:-.02em;margin:2px 0 3px}\n.rp-doc .mg-l small{display:block;font-size:12.5px;color:#334155;line-height:1.55}\n.rp-doc .mg-r{flex:0 1 200px;border-left:1px dashed #D7E0EA;padding-left:12px;font-size:12.5px;color:#54697D;line-height:1.6}\n.rp-doc .mg-r b{display:block;font-size:13px;color:#8A6A1F;margin-bottom:2px}\n.rp-doc .mg-r span{display:block;margin-bottom:5px}\n.rp-doc .mg-r a{display:inline-block;font-size:13px;font-weight:800;color:#fff;background:#1D4ED8;border-radius:5px;padding:5px 9px;text-decoration:none}\n.rp-doc .mg-open{margin:4px 0 2px;border:0;background:var(--gold);color:#3B2A00;font-size:13.5px;font-weight:900;border-radius:6px;padding:6px 11px;cursor:pointer;letter-spacing:-.02em}\n.rp-doc .mg-open:hover{filter:brightness(.96)}\n.rp-doc .mg-l small.mg-free{color:#15803D;font-weight:800}\n.rp-doc .src-links{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:7px;margin:8px 0 4px}\n.rp-doc .src-links a{display:block;border:1px solid #DCE6F0;border-radius:8px;padding:9px 10px;text-decoration:none;background:#fff;transition:.14s}\n.rp-doc .src-links a:hover{border-color:var(--navy);background:#F7FAFD}\n.rp-doc .src-links b{display:block;font-size:13px;font-weight:800;color:var(--navy)}\n.rp-doc .src-links span{display:block;font-size:12.5px;color:#475569;margin-top:2px;line-height:1.45}\n.rp-doc .src{display:inline-flex;align-items:center;gap:5px;font-family:var(--mono);font-size:12.5px;letter-spacing:.04em;color:#5a6d7e;background:#f2f5f8;border:1px solid #e2e8ee;padding:2px 6px;border-radius:2px;white-space:nowrap}\n.rp-doc .src{font-size:12.5px;font-weight:700;background:#F8FAFC;border:1px solid #E2E8F0;color:#334155;padding:2px 7px;border-radius:3px}\n.rp-doc .rp-map{margin-top:6px;display:flex;gap:5px;flex-wrap:wrap}\n.rp-doc .rp-map a{font-size:13px;font-weight:900;border-radius:5px;padding:3px 9px;border:1px solid #CBD5E1;background:#fff;color:#0F172A}\n.rp-doc .rp-map a.brk{border-color:#F97316;background:#FFF7ED;color:#9A3412}\n\n\n.rp-doc{--navy:#081320;--navy2:#0c1c2c;--gold:#237F38;--gold-line:#CFE2D5;--muted:#334155;--faint:#475569;--line:#dde3ea;--line2:#e9eef3;--paper:#f7f8fa;--ok:#1c7a52;--red:#a83226;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,\"Liberation Mono\",monospace;position:relative;background:#fff;border:1px solid #E2E8F0;padding:30px 32px 24px;margin:14px 0;color:#16202A;font-size:12.5px;line-height:1.6;font-family:Pretendard,-apple-system,BlinkMacSystemFont,\"Apple SD Gothic Neo\",\"Malgun Gothic\",\"맑은 고딕\",\"Noto Sans KR\",Roboto,sans-serif;-webkit-text-size-adjust:100%}\n.rp-doc *{box-sizing:border-box}\n.rp-doc .ll-logo{display:block;flex:0 0 auto;overflow:visible}\n.rp-doc .ll-logo .w{fill:#2E7D32}\n.rp-doc .ll-logo .s{fill:#334155}\n.rp-doc .nodata{color:#92400E;font-weight:800;background:#FFFBEB;border:1px dashed #FCD34D;border-radius:3px;padding:0 4px}\n.rp-doc .mini{font-size:11.5px;color:#64748B;font-weight:600;line-height:1.5}\n.rp-doc h3.rp-h{margin:22px 0 8px}\n.rp-doc .rp-sec h3.rp-h{margin:20px 0 6px}\n.rp-doc ul.rp-list{margin:0;padding:0;list-style:none}\n.rp-doc .rp-list li{list-style:none}\n.rp-doc .rp-kpis{margin:12px 0 4px}\n.rp-doc .rp-tools{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;margin:8px 0 2px}\n.rp-doc .rp-btn{border:0;border-radius:3px;background:#081320;color:#fff;font-size:12.5px;font-weight:800;padding:8px 13px;cursor:pointer;font-family:inherit}\n.rp-doc .rp-btn:hover{background:#17324d}\n.rp-doc .rp-btn2{background:#fff;color:#081320;border:1px solid #CBD5E1}\n.rp-doc .rp-btn2:hover{background:#F1F5F9}\n.rp-doc table.rt.kvr.st2{margin-top:8px}\n.rp-doc .rp-head h2{word-break:keep-all;overflow-wrap:break-word}\n.rp-doc .rp-head{flex-wrap:nowrap}\n.rp-doc .ai-box .hd{flex-wrap:nowrap}\n.rp-doc .ai-box .hd b{white-space:nowrap;font-size:11.5px;letter-spacing:.05em}\n.rp-doc table.rt.ladder thead th:nth-child(1){width:19%}\n.rp-doc table.rt.ladder thead th:nth-child(2){width:17%}\n.rp-doc table.rt.ladder thead th:nth-child(3){width:14%}\n.rp-doc table.rt.ladder thead th:nth-child(4){width:14%}\n.rp-doc table.rt.ladder thead th:nth-child(5){width:36%}\n.rp-doc table.rt.tx thead th:nth-child(1){width:16%}\n.rp-doc table.rt.tx thead th:nth-child(2){width:15%}\n.rp-doc table.rt.tx thead th:nth-child(3){width:9%}\n.rp-doc table.rt.tx thead th:nth-child(4){width:22%}\n.rp-doc table.rt.tx thead th:nth-child(5){width:38%}\n.rp-doc table.rt.ladder td,.rp-doc table.rt.tx td{vertical-align:middle}\n.rp-doc table.rt.tx td:nth-child(2){text-align:right}\n.rp-doc table.rt.tx td:nth-child(3){text-align:center}\n.rp-doc .rp-land .k{white-space:nowrap;font-size:9.5px;letter-spacing:.06em}\n.rp-doc .rp-land{grid-template-columns:96px minmax(0,1fr) auto}\n.rp-doc .rp-head h2{font-size:22px}\n.rp-doc table.rt td em.now{font-style:normal;font-size:11px;font-weight:800;color:#fff;background:#B91C1C;border-radius:4px;padding:1px 4px;margin-left:4px}\n.rp-doc .rp-note b{color:#334155}\n.rp-doc .rp-tip b{color:#14532D}\n.rp-doc .rp-sec .rp-h em{color:#237F38}\n@media(max-width:640px){\n.rp-doc{padding:18px 14px 14px}\n.rp-doc .rp-head{flex-direction:column;gap:8px}\n.rp-doc .rp-two{grid-template-columns:1fr}\n.rp-doc .rp-kpis{grid-template-columns:1fr 1fr}\n.rp-doc .rp-range{grid-template-columns:1fr}\n.rp-doc .src-links{grid-template-columns:1fr 1fr}\n.rp-doc table.rt.kvr th{width:104px}\n.rp-doc .mg-r{border-left:0;border-top:1px dashed #D7E0EA;padding-left:0;padding-top:8px;flex-basis:100%}\n}\n\n\n#llano-rpt-print{display:none}\n@media print{\n@page{size:A4 portrait;margin:10mm 11mm}\nhtml.rp-printmode body>*{display:none!important}\nhtml.rp-printmode body>#llano-rpt-print{display:block!important}\nhtml.rp-printmode body{background:#fff!important;margin:0!important;padding:0!important}\nhtml.rp-printmode #llano-rpt-print .rp-doc{border:0;box-shadow:none;margin:0;padding:0;font-size:12px;line-height:1.55}\nhtml.rp-printmode #llano-rpt-print .rp-tools{display:none!important}\nhtml.rp-printmode #llano-rpt-print .rp-kpis{grid-template-columns:repeat(4,minmax(0,1fr))!important;margin:10px 0 4px;break-inside:avoid;page-break-inside:avoid}\nhtml.rp-printmode #llano-rpt-print .rp-two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:14px}\nhtml.rp-printmode #llano-rpt-print .rp-two>div{min-width:0;overflow-wrap:break-word}\nhtml.rp-printmode #llano-rpt-print .rp-head{padding-bottom:9px;flex-direction:row!important;flex-wrap:nowrap!important}\nhtml.rp-printmode #llano-rpt-print .rp-head h2{font-size:20px;margin:5px 0 3px}\nhtml.rp-printmode #llano-rpt-print .rp-brand{margin-bottom:5px}\nhtml.rp-printmode #llano-rpt-print .rp-brand .ll-logo{height:28px;width:91px;min-height:0}\nhtml.rp-printmode #llano-rpt-print .rp-brand span{font-size:8px}\nhtml.rp-printmode #llano-rpt-print .rp-head .sub{font-size:12px;line-height:1.55}\nhtml.rp-printmode #llano-rpt-print .rp-meta{font-size:10.2px;padding:5px 0 0}\nhtml.rp-printmode #llano-rpt-print .rp-stamp{padding:7px 10px;min-width:0}\nhtml.rp-printmode #llano-rpt-print .rp-stamp b{font-size:15px}\nhtml.rp-printmode #llano-rpt-print .rp-safe{padding:9px 11px;margin-bottom:10px}\nhtml.rp-printmode #llano-rpt-print .rp-safe-h{font-size:13.4px;gap:6px}\nhtml.rp-printmode #llano-rpt-print .rp-safe-h em{font-size:10.6px;padding:1px 7px}\nhtml.rp-printmode #llano-rpt-print .rp-safe-l{font-size:12.4px;margin-top:4px;line-height:1.5}\nhtml.rp-printmode #llano-rpt-print .rp-safe-chk{font-size:11.6px;margin-top:4px;line-height:1.5}\nhtml.rp-printmode #llano-rpt-print .rp-deal{padding:9px 11px;margin-bottom:10px}\nhtml.rp-printmode #llano-rpt-print .rp-deal-h{font-size:10.4px}\nhtml.rp-printmode #llano-rpt-print .rp-deal-1{font-size:13px;margin-top:4px}\nhtml.rp-printmode #llano-rpt-print .rp-deal-1 b{font-size:15px}\nhtml.rp-printmode #llano-rpt-print .rp-deal-2{font-size:13px;margin-top:4px;padding-top:5px}\nhtml.rp-printmode #llano-rpt-print .rp-deal-2 b{font-size:16px}\nhtml.rp-printmode #llano-rpt-print .rp-must{padding:9px 11px;margin-bottom:10px}\nhtml.rp-printmode #llano-rpt-print .rp-must-h{font-size:12px}\nhtml.rp-printmode #llano-rpt-print .rp-must-l{font-size:11.8px;margin-top:3px;line-height:1.5}\nhtml.rp-printmode #llano-rpt-print .rp-must-l input{width:11px;height:11px;margin-top:1px}\nhtml.rp-printmode #llano-rpt-print .rp-sec{margin-bottom:6px}\nhtml.rp-printmode #llano-rpt-print .rp-sec h3.rp-h{margin:14px 0 6px;padding:5px 9px 5px 44px;font-size:14.5px;line-height:1.3;border-left:4px solid #15803D;background:#F1F7F2}\nhtml.rp-printmode #llano-rpt-print .rp-secnum{top:7px;left:8px;width:19px;height:19px;font-size:11.5px;border-radius:4px}\nhtml.rp-printmode #llano-rpt-print .rp-sec .rp-h{padding-left:44px}\nhtml.rp-printmode #llano-rpt-print .rp-h em{font-size:12px}\nhtml.rp-printmode #llano-rpt-print table.rt{font-size:12.6px}\nhtml.rp-printmode #llano-rpt-print table.rt th,html.rp-printmode #llano-rpt-print table.rt td{padding:3.9px 6px}\nhtml.rp-printmode #llano-rpt-print table.rt th{font-size:12.2px}\nhtml.rp-printmode #llano-rpt-print table.rt.kvr th{width:126px}\nhtml.rp-printmode #llano-rpt-print .rp-kpi{padding:7px 9px}\nhtml.rp-printmode #llano-rpt-print .rp-kpi span{font-size:10.4px}\nhtml.rp-printmode #llano-rpt-print  .rp-kpi b{font-size:14px;margin-top:1px}\nhtml.rp-printmode #llano-rpt-print .ai-box{padding:8px 10px;margin-top:6px}\nhtml.rp-printmode #llano-rpt-print .ai-box .hd b{font-size:10px}\nhtml.rp-printmode #llano-rpt-print .ai-box .val{font-size:15px}\nhtml.rp-printmode #llano-rpt-print .ai-box .f{font-size:10.4px;padding:5px 6px;margin-top:4px;line-height:1.5}\nhtml.rp-printmode #llano-rpt-print .rp-range{grid-template-columns:repeat(3,minmax(0,1fr))!important}\nhtml.rp-printmode #llano-rpt-print .rp-range div{padding:6px 8px}\nhtml.rp-printmode #llano-rpt-print .rp-range b{font-size:13px}\nhtml.rp-printmode #llano-rpt-print .rp-range span,html.rp-printmode #llano-rpt-print .rp-range em{font-size:10.2px}\nhtml.rp-printmode #llano-rpt-print .rp-land{padding:6px 9px;margin-top:6px;font-size:10.6px;grid-template-columns:96px minmax(0,1fr) auto}\nhtml.rp-printmode #llano-rpt-print .rp-land a{font-size:9.8px;padding:3px 6px}\nhtml.rp-printmode #llano-rpt-print .rp-tip{padding:8px 10px;margin-top:6px;font-size:11.4px;line-height:1.55}\nhtml.rp-printmode #llano-rpt-print .rp-note{font-size:11px;line-height:1.55;margin-top:5px}\nhtml.rp-printmode #llano-rpt-print .rp-sub{font-size:12.6px;margin:11px 0 5px;line-height:1.35;padding-left:8px;border-left:3px solid #94A3B8}\nhtml.rp-printmode #llano-rpt-print .mg{padding:8px 10px;margin-bottom:7px}\nhtml.rp-printmode #llano-rpt-print .mg-l b{font-size:15px}\nhtml.rp-printmode #llano-rpt-print .mg-l span{font-size:11px}\nhtml.rp-printmode #llano-rpt-print .mg-l small{font-size:10.6px}\nhtml.rp-printmode #llano-rpt-print .tl .pt{margin-bottom:7px}\nhtml.rp-printmode #llano-rpt-print .tl .pt .d{font-size:10px}\nhtml.rp-printmode #llano-rpt-print .tl .pt .t{font-size:11.6px}\nhtml.rp-printmode #llano-rpt-print .rp-list li{font-size:12.2px;margin-bottom:4px;line-height:1.55}\nhtml.rp-printmode #llano-rpt-print .src-links{display:flex;flex-wrap:nowrap;gap:4px;margin:6px 0 3px}\nhtml.rp-printmode #llano-rpt-print .src-links a{flex:1 1 0;min-width:0;padding:5px 3px;text-align:center}\nhtml.rp-printmode #llano-rpt-print .src-links b{font-size:9.4px;line-height:1.3;word-break:keep-all}\nhtml.rp-printmode #llano-rpt-print .src-links span{display:none}\nhtml.rp-printmode #llano-rpt-print .rp-foot{margin-top:11px;padding-top:7px;font-size:10px;line-height:1.55}\nhtml.rp-printmode #llano-rpt-print .mini{font-size:10.4px}\nhtml.rp-printmode #llano-rpt-print .nodata{font-size:10.4px}\nhtml.rp-printmode #llano-rpt-print .rp-map a{font-size:10.2px;padding:2px 6px}\nhtml.rp-printmode #llano-rpt-print .rp-safe,html.rp-printmode #llano-rpt-print .rp-deal,html.rp-printmode #llano-rpt-print .rp-must,html.rp-printmode #llano-rpt-print .ai-box,html.rp-printmode #llano-rpt-print .rp-tip,html.rp-printmode #llano-rpt-print .rp-range,html.rp-printmode #llano-rpt-print .rp-land,html.rp-printmode #llano-rpt-print .mg,html.rp-printmode #llano-rpt-print .tl .pt,html.rp-printmode #llano-rpt-print .rp-kpi,html.rp-printmode #llano-rpt-print .src-links a,html.rp-printmode #llano-rpt-print .rp-stamp{break-inside:avoid;page-break-inside:avoid}\nhtml.rp-printmode #llano-rpt-print .rp-two,html.rp-printmode #llano-rpt-print .rp-cols{break-inside:avoid;page-break-inside:avoid}\nhtml.rp-printmode #llano-rpt-print table.rt{break-inside:auto;page-break-inside:auto}\nhtml.rp-printmode #llano-rpt-print table.rt thead{display:table-header-group}\nhtml.rp-printmode #llano-rpt-print table.rt tr{break-inside:avoid;page-break-inside:avoid}\nhtml.rp-printmode #llano-rpt-print .rp-sec{break-inside:auto;page-break-inside:auto}\nhtml.rp-printmode #llano-rpt-print .rp-h{break-after:avoid;page-break-after:avoid}\nhtml.rp-printmode #llano-rpt-print h3.rp-h{font-size:14px;line-height:1.3;padding:5px 9px;background:#F1F7F2;border-left:4px solid #15803D;border-radius:3px}\nhtml.rp-printmode #llano-rpt-print .rp-sub{break-after:avoid;page-break-after:avoid}\nhtml.rp-printmode #llano-rpt-print .rp-safe,html.rp-printmode #llano-rpt-print .rp-deal,html.rp-printmode #llano-rpt-print .rp-must,html.rp-printmode #llano-rpt-print .rp-kpi,html.rp-printmode #llano-rpt-print table.rt th,html.rp-printmode #llano-rpt-print .rp-tip,html.rp-printmode #llano-rpt-print .ll-logo{-webkit-print-color-adjust:exact;print-color-adjust:exact}\n}\n";

  var RP_BRIEF_CSS = "\n.rp-doc.rp-brief .rp-safe-l,.rp-doc.rp-brief .rp-safe-chk{font-size:11.5px}\n.rp-doc.rp-brief .rp-deal-1{font-size:12.5px}\n.rp-doc.rp-brief table.rt{font-size:11px}\n@media print{\nhtml.rp-printmode #llano-rpt-print .rp-brief{font-size:11px;line-height:1.42}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-head{padding-bottom:7px;margin-bottom:4px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-head h2{font-size:16.5px;margin:3px 0 2px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-brand{margin-bottom:3px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-brand .ll-logo{height:22px;width:72px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-head .sub{font-size:10.4px;line-height:1.45}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-kind{font-size:10px;padding:1px 8px;margin:1px 0 2px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-meta{font-size:9px;padding:3px 0 0}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-stamp{padding:5px 8px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-stamp b{font-size:13px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-kpis{margin:7px 0 3px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-kpi{padding:5px 8px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-kpi span{font-size:9.4px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-kpi b{font-size:12.4px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-safe{padding:7px 9px;margin-bottom:7px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-safe-h{font-size:12px;gap:5px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-safe-h em{font-size:10px;padding:1px 6px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-safe-l,html.rp-printmode #llano-rpt-print .rp-brief .rp-safe-chk{font-size:10.6px;margin-top:3px;line-height:1.45}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal{padding:7px 9px;margin-bottom:7px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-h{font-size:10px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-1{font-size:11.4px;margin-top:3px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-1 b{font-size:13px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-2{font-size:11.4px;margin-top:3px;padding-top:4px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-2 b{font-size:13.6px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-deal-2 em{font-size:10.4px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-sec h3.rp-h{margin:9px 0 4px;padding:3px 7px 3px 30px;font-size:12.5px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-secnum{top:5px;left:6px;width:16px;height:16px;font-size:9.8px}\nhtml.rp-printmode #llano-rpt-print .rp-brief h3.rp-h{font-size:12.5px;padding:3px 7px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-sec .rp-h{padding-left:32px}\nhtml.rp-printmode #llano-rpt-print .rp-brief table.rt{font-size:10.6px}\nhtml.rp-printmode #llano-rpt-print .rp-brief table.rt th{font-size:10.2px}\nhtml.rp-printmode #llano-rpt-print .rp-brief table.rt th,html.rp-printmode #llano-rpt-print .rp-brief table.rt td{padding:2.6px 5px;line-height:1.4}\nhtml.rp-printmode #llano-rpt-print .rp-brief .mini{font-size:9.2px;line-height:1.35}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-note{font-size:9.4px;line-height:1.45;margin-top:3px}\nhtml.rp-printmode #llano-rpt-print .rp-brief .rp-foot{margin-top:7px;padding-top:5px;font-size:8.6px;line-height:1.45}\n}\n";

  /* 2026-12-05 : 체크박스가 인쇄에서 'on' 글자로 찍히지 않게 ☐ span 으로 그리고,
     대지면적 입력칸·표 정렬을 보강하는 추가 CSS. */
  /* 2026-12-09 : 옅은 대각선 라노(LLANO · 라노) 워터마크 — 화면·A4 인쇄 공통.
     본문 뒤(화면)에 반복 배치하고, 인쇄에서는 position:fixed 로 모든 페이지에 반복됩니다. */
  var WM_TILE = (function () {
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='320' height='186'>" +
      "<g transform='rotate(-30 160 93)'>" +
      "<text x='160' y='101' text-anchor='middle' font-family='Arial, Helvetica, sans-serif' font-size='26' font-weight='700' letter-spacing='4' fill='#64748B' fill-opacity='0.025'>LLANO</text>" +
      "</g></svg>";
    return "url(\"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) + "\")";
  })();
  var RP_EXTRA_CSS = [
    '.rp-doc[data-lr-card]:after{content:"";position:absolute;inset:0;pointer-events:none;z-index:2;background-image:' + WM_TILE + ';background-repeat:repeat;background-size:320px 186px;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.rp-doc .rp-sec.plain .rp-h{padding-left:0}',
    '@media print{html.rp-printmode #llano-rpt-print .rp-doc[data-lr-card]:after{display:none}}',
    '@media print{html.rp-printmode #llano-rpt-print:before{content:"";position:fixed;left:0;top:0;right:0;bottom:0;background-image:' + WM_TILE + ';background-repeat:repeat;background-size:320px 186px;z-index:9999;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}}',
    '.rp-doc .rp-cb{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;margin-top:2px;border:1.5px solid #B45309;border-radius:3px;background:#fff;font-size:12px;font-weight:900;line-height:1;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.rp-doc .rp-cb.on{background:#B45309;color:#fff}',
    '.rp-doc .rp-cb.on:before{content:"✓"}',
    '.rp-doc .rp-must-l{cursor:pointer;-webkit-user-select:none;user-select:none}',
    '.rp-doc .rp-area{margin:10px 0 2px;border:2px dashed #15803D;border-radius:10px;background:#F7FDF9;padding:11px 13px}',
    '.rp-doc .rp-area-h{font-size:13.5px;font-weight:900;color:#14532D;letter-spacing:-.01em;line-height:1.45}',
    '.rp-doc .rp-area-r{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}',
    '.rp-doc .rp-area-in{width:150px;max-width:46vw;height:40px;border:1.5px solid #86EFAC;border-radius:8px;padding:0 10px;font-size:15px;font-weight:900;color:#0F172A;background:#fff;text-align:right;font-variant-numeric:tabular-nums;font-family:inherit}',
    '.rp-doc .rp-area-u{height:40px;border:1.5px solid #86EFAC;border-radius:8px;padding:0 6px;font-size:13.5px;font-weight:900;color:#14532D;background:#fff;font-family:inherit}',
    '.rp-doc .rp-area-go{height:40px;border:0;border-radius:8px;background:#15803D;color:#fff;font-size:13.5px;font-weight:900;padding:0 14px;cursor:pointer;font-family:inherit}',
    '.rp-doc .rp-area-go:hover{background:#116232}',
    '.rp-doc .rp-area-n{margin-top:7px;font-size:12px;font-weight:700;color:#3F6B4F;line-height:1.6}',
    '.rp-doc .rp-area-err{color:#B91C1C}',
    /* 2026-12-05 : analyzer.html 안에 남아 있는 옛 .rp-doc 규칙(작성일 상자용 — text-align:right / b{display:block} /
       .rp-foot{display:flex})을 이 리포트가 물려받아 줄 맞춤이 깨지던 문제를 되돌립니다. */
    '.rp-doc[data-lr-card]{text-align:left;min-width:0;font-weight:400;color:#16202A}',
    '.rp-doc[data-lr-card] b{display:inline;color:inherit;font-size:inherit}',
    '.rp-doc .rp-head{align-items:flex-start}',
    '.rp-doc .rp-brand{white-space:normal;color:inherit;font-size:inherit;font-weight:inherit;letter-spacing:normal}',
    '.rp-doc .rp-meta{border-bottom:0}',
    '.rp-doc .rp-foot{display:block;gap:0;align-items:initial;border-top:1px solid var(--line);padding-top:12px;font-size:12px;color:var(--muted);line-height:1.7;margin-top:22px}',
    '.rp-doc .rp-foot .fl{flex:none}',
    /* 좌우 잘림 방지 — 어떤 폭에서도 2열·4열이 줄어들 수 있게 */
    '.rp-doc .rp-two{grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)}',
    '.rp-doc .rp-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}',
    '.rp-doc .rp-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}',
    '@media print{.rp-doc .rp-area{border-style:solid;background:#F7FDF9;break-inside:avoid;page-break-inside:avoid}',
    '.rp-doc .rp-cb{width:12px;height:12px;font-size:10px;border-width:1px}',
    '.rp-doc .rp-area-n{font-size:9.6px}}',
    /* 물건 유형별 권리분석 배지 (경매·NPL·토지·일반) */
    '.rp-doc .rp-kind{display:inline-flex;align-items:center;gap:5px;margin:3px 0 3px;padding:3px 11px;border:1.5px solid #86EFAC;border-radius:999px;background:#F0FDF4;color:#14532D;font-size:12.5px;font-weight:900;letter-spacing:-.01em;line-height:1.4}',
    '.rp-doc .rp-kind.kind-npl{border-color:#FCD34D;background:#FEFCE8;color:#854D0E}',
    '.rp-doc .rp-kind.kind-land{border-color:#A7D7B0;background:#F3FAF4;color:#166534}',
    '.rp-doc .rp-kind.kind-prop{border-color:#BFDBFE;background:#EFF6FF;color:#1D4ED8}',
    /* ⚠️ 주소 미확인 배너 */
    '.rp-doc .rp-warn-addr{margin:0 0 14px;border:2px solid #DC2626;border-radius:10px;background:#FEF2F2;padding:12px 14px}',
    '.rp-doc .rp-warn-h{font-size:15px;font-weight:900;color:#991B1B;letter-spacing:-.01em;line-height:1.4}',
    '.rp-doc .rp-warn-b{margin-top:5px;font-size:13px;font-weight:700;color:#7F1D1D;line-height:1.6;word-break:keep-all}',
    /* 🗺️ 위치 및 연속지적도 */
    '.rp-doc .rp-maps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin:8px 0 4px}',
    '.rp-doc .rp-mapfig{margin:0;min-width:0}',
    '.rp-doc .rp-mapimg{position:relative;border:1px solid #D6E7DA;background:#F8FAF9;line-height:0;overflow:hidden}',
    '.rp-doc .rp-mapimg img{display:block;width:100%;height:auto}',
    '.rp-doc .rp-mapmk{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #DC2626;background:rgba(220,38,38,.22);box-shadow:0 0 0 3px rgba(255,255,255,.82)}',
    '.rp-doc .rp-mapfig figcaption{margin-top:4px;font-size:12px;font-weight:800;color:#334155;line-height:1.4;word-break:keep-all}',
    '.rp-doc .rp-mapfig figcaption b{color:#15803D}',
    '.rp-doc .rp-maplinks{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
    '.rp-doc .rp-maplinks a{display:inline-flex;align-items:center;gap:6px;border:1.5px solid #94A3B8;border-radius:999px;background:#fff;padding:6px 12px;font-size:12.5px;font-weight:900;color:#0F172A;text-decoration:none;white-space:nowrap;line-height:1.2}',
    '.rp-doc .rp-maplinks a svg{flex:none;display:block}',
    '.rp-doc .rp-maplinks a:hover{background:#EFF6F0}',
    '.rp-doc .rp-map-load{border:1px dashed #CBD5E1;background:#F8FAFC;padding:16px;font-size:12.5px;font-weight:700;color:#475569;text-align:center}',
    '.rp-doc .rp-map-fallback{border:1px dashed #FCD34D;background:#FFFBEB;padding:11px 13px;font-size:12.5px;font-weight:700;color:#92400E;line-height:1.6}',
    '.rp-doc .rp-map-src{margin-top:6px;font-size:12px;color:#475569;line-height:1.6;word-break:keep-all}',
    '@media print{.rp-doc .rp-kind{font-size:11px;padding:2px 9px;margin:2px 0 2px}',
    '.rp-doc .rp-warn-addr{padding:9px 11px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid}',
    '.rp-doc .rp-warn-h{font-size:13px}',
    '.rp-doc .rp-warn-b{font-size:11.4px;line-height:1.5}',
    '.rp-doc .rp-maps{gap:8px;break-inside:avoid;page-break-inside:avoid}',
    '.rp-doc .rp-mapfig figcaption{font-size:9.4px;margin-top:3px}',
    '.rp-doc .rp-maplinks a{font-size:9.6px;padding:3px 8px;gap:4px}',
    '.rp-doc .rp-map-src{font-size:9.4px}}',
    /* 2026-12-11 : 낙찰 후 실질 추가 부담금 (경매) */
    '.rp-doc .rp-pb-kpi b{font-size:14.5px;line-height:1.3}',
    '.rp-doc .rp-pb-kpi i{display:block;font-style:normal;font-family:inherit;font-size:11px;font-weight:700;color:#475569;margin-top:3px;line-height:1.35;letter-spacing:0;text-transform:none}',
    '.rp-doc .rp-pb-sim{margin:12px 0 2px;border:2px dashed #15803D;border-radius:10px;background:#F7FDF9;padding:10px 12px}',
    '.rp-doc .rp-pb-sim .h{font-size:13px;font-weight:900;color:#14532D;line-height:1.45;letter-spacing:-.01em}',
    '.rp-doc .rp-pb-sim .r{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}',
    '.rp-doc .rp-pb-sim button{border:1px solid #86EFAC;background:#fff;color:#14532D;font-weight:900;font-size:12.5px;border-radius:999px;padding:6px 11px;cursor:pointer;font-family:inherit;line-height:1.2}',
    '.rp-doc .rp-pb-sim button:hover{background:#ECFDF3}',
    '.rp-doc .rp-pb-sim button[disabled]{opacity:.45;cursor:default}',
    '.rp-doc .rp-pb-in{width:170px;max-width:52vw;height:40px;border:1.5px solid #86EFAC;border-radius:8px;padding:0 10px;font-size:15px;font-weight:900;text-align:right;font-variant-numeric:tabular-nums;font-family:inherit;color:#0F172A;background:#fff}',
    '.rp-doc .rp-pb-in:focus{outline:2px solid #15803D;outline-offset:1px}',
    '.rp-doc .pb-unit{font-size:13px;font-weight:900;color:#14532D}',
    '.rp-doc .rp-pb-r{margin-top:12px}',
    '.rp-doc .rp-pb-base{border:1px solid #CFE2D5;border-left:5px solid #15803D;background:#FAFBF6;border-radius:6px;padding:9px 12px}',
    '.rp-doc .rp-pb-base span{display:block;font-family:var(--mono);font-size:11px;letter-spacing:.08em;color:#3F6B4F;font-weight:800;text-transform:uppercase}',
    '.rp-doc .rp-pb-base b{display:block;font-size:15.5px;color:#0F172A;letter-spacing:-.02em;margin:2px 0;line-height:1.4}',
    '.rp-doc .rp-pb-base em{font-style:normal;font-size:12px;color:#475569;line-height:1.55;display:block}',
    '.rp-doc .rp-pb-base em b{display:inline;font-size:inherit;margin:0}',
    '.rp-doc .rp-pb-2col{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
    '.rp-doc .rp-pb-col{border:1px solid #E2E8F0;border-radius:8px;padding:9px 11px;background:#fff;min-width:0}',
    '.rp-doc .rp-pb-col.ok{border-color:#BBF7D0;background:#F7FEF9}',
    '.rp-doc .rp-pb-col.bad{border-color:#FECACA;background:#FFF7F7}',
    '.rp-doc .rp-pb-col .hd{font-size:13px;font-weight:900;letter-spacing:-.01em;line-height:1.4}',
    '.rp-doc .rp-pb-col.ok .hd{color:#15803D}',
    '.rp-doc .rp-pb-col.bad .hd{color:#B91C1C}',
    '.rp-doc .rp-pb-col ul{list-style:none;margin:6px 0 0;padding:0}',
    '.rp-doc .rp-pb-col li{position:relative;padding-left:11px;font-size:12.5px;color:#1F2937;line-height:1.55;margin-bottom:4px;word-break:keep-all;overflow-wrap:break-word}',
    '.rp-doc .rp-pb-col li:before{content:"";position:absolute;left:1px;top:7px;width:4px;height:4px;border-radius:50%;background:#94A3B8}',
    '.rp-doc .rp-pb-col.ok li:before{background:#15803D}',
    '.rp-doc .rp-pb-col.bad li:before{background:#DC2626}',
    '.rp-doc .rp-pb-col li b{font-variant-numeric:tabular-nums}',
    '.rp-doc .rp-pb-col li b.warn{color:#B91C1C}',
    '.rp-doc .rp-pb-col li .mini{display:block;font-size:11px;margin-top:1px}',
    '.rp-doc .rp-pb-col .sum{margin-top:7px;padding-top:7px;border-top:1px dashed #CBD5E1;font-size:12.5px;font-weight:800;color:#1F2937;line-height:1.5}',
    '.rp-doc .rp-pb-col.ok .sum{border-top-color:#86EFAC;color:#14532D}',
    '.rp-doc .rp-pb-col.bad .sum{border-top-color:#FCA5A5;color:#991B1B}',
    '.rp-doc .rp-pb-col .ft{margin-top:6px;font-size:11.5px;color:#475569;line-height:1.5;word-break:keep-all}',
    '.rp-doc .pb-tag{display:inline-block;font-size:11px;font-weight:900;border-radius:4px;padding:1px 6px;white-space:nowrap;line-height:1.5}',
    '.rp-doc .pb-tag.meas{background:#DCFCE7;border:1px solid #86EFAC;color:#14532D}',
    '.rp-doc .pb-tag.asm{background:#F1F5F9;border:1px solid #CBD5E1;color:#334155}',
    '.rp-doc .pb-tag.unk{background:#FEF3C7;border:1px solid #FCD34D;color:#92400E}',
    '.rp-doc table.rt.pb{table-layout:fixed}',
    '.rp-doc table.rt.pb thead th:nth-child(1){width:27%}',
    '.rp-doc table.rt.pb thead th:nth-child(2){width:17%}',
    '.rp-doc table.rt.pb thead th:nth-child(3){width:11%}',
    '.rp-doc table.rt.pb thead th:nth-child(4){width:45%}',
    '.rp-doc table.rt.pb th{font-size:12.5px}',
    '.rp-doc table.rt.pb td.val{font-size:12.5px}',
    '@media(max-width:640px){.rp-doc .rp-pb-2col{grid-template-columns:1fr}.rp-doc .rp-pb-kpi b{font-size:13.5px}.rp-doc table.rt.pb thead th:nth-child(1){width:34%}.rp-doc table.rt.pb thead th:nth-child(2){width:22%}.rp-doc table.rt.pb thead th:nth-child(3){width:12%}.rp-doc table.rt.pb thead th:nth-child(4){width:32%}}',
    '@media print{.rp-doc .rp-pb-sim{display:none!important}.rp-doc .rp-pb-base,.rp-doc .rp-pb-col,.rp-doc .rp-pb-2col{break-inside:avoid;page-break-inside:avoid}.rp-doc .rp-pb-col li{font-size:11px;line-height:1.45}.rp-doc .rp-pb-col .hd{font-size:11.4px}.rp-doc .rp-pb-base b{font-size:13px}.rp-doc .rp-pb-base em{font-size:10.4px}.rp-doc table.rt.pb th{font-size:11px}.rp-doc table.rt.pb td.val{font-size:11px}}'
  ].join('\n');

  var RP6_CSS = ".rp-doc.rp6-shell{text-align:left;font-size:12.5px;color:#16202A;font-weight:400;line-height:1.6}\n.rp-doc.rp6-shell b{display:inline;color:inherit;font-size:inherit;font-weight:inherit}\n.rp6-gallery{margin:0 0 14px}\n.rp6-photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:0 0 12px}\n.rp6-photo{position:relative;display:block;border:1.5px solid #D6E7DA;border-radius:14px;overflow:hidden;background:#F8FAF9;text-decoration:none;box-shadow:0 10px 24px -18px rgba(15,23,42,.5)}\n.rp6-photo img{display:block;width:100%;height:240px;object-fit:cover}\n.rp6-photo.rp6-photo-err img{display:none}\n.rp6-photo.rp6-photo-err::before{content:\"사진을 불러오지 못했습니다\";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#64748B;font-size:13.5px;font-weight:800}\n.rp6-photo span{position:absolute;left:10px;bottom:10px;background:rgba(15,23,42,.74);color:#fff;font-size:13px;font-weight:800;border-radius:8px;padding:4px 9px;line-height:1.2}\n.rp6{position:relative;z-index:3;margin:0 0 14px;border:2px solid #0F5132;border-radius:16px;background:#fff;padding:16px 18px 4px;box-shadow:0 16px 34px -28px rgba(15,23,42,.55);color:#0F172A;font-family:Pretendard,-apple-system,BlinkMacSystemFont,\"Apple SD Gothic Neo\",\"Malgun Gothic\",\"맑은 고딕\",\"Noto Sans KR\",Roboto,sans-serif}\n.rp6-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:10px;border-bottom:2px solid #0F5132}\n.rp6-title{min-width:0}\n.rp6-kicker{display:block;font-size:12.5px;font-weight:800;color:#0F5132;letter-spacing:-.01em;line-height:1.4}\n.rp6 .rp6-title b{display:block;font-size:23px;font-weight:900;color:#0F172A;letter-spacing:-.04em;line-height:1.25;margin-top:1px}\n.rp6-act{flex:0 0 auto;margin-left:auto}\n.rp6 .rp6-pdf,.rp-doc .rp-btn.rp6-pdf{border:0;border-radius:10px;background:#0F5132;color:#fff;font-size:14.5px;font-weight:900;padding:10px 16px;cursor:pointer;font-family:inherit;letter-spacing:-.01em}\n.rp6 .rp6-pdf:hover,.rp-doc .rp-btn.rp6-pdf:hover{background:#0B3D27}\n.rp6-rows{list-style:none;margin:0;padding:0}\n.rp6-row{display:grid;grid-template-columns:32px 128px minmax(0,1fr);gap:12px;align-items:start;padding:12px 0;border-bottom:1px solid #E2E8F0}\n.rp6-row:last-child{border-bottom:0}\n.rp6-no{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#0F5132;color:#fff;font-size:13.5px;font-weight:900;margin-top:1px;line-height:1}\n.rp6 .rp6-k{font-size:16.5px;font-weight:900;color:#0F5132;line-height:1.55;letter-spacing:-.02em;word-break:keep-all}\n.rp6-v{min-width:0}\n.rp6 .rp6-main{font-size:18px;font-weight:900;color:#0F172A;line-height:1.45;letter-spacing:-.02em;word-break:keep-all;overflow-wrap:break-word}\n.rp6 .rp6-sub{margin-top:4px;font-size:15px;font-weight:700;color:#334155;line-height:1.6;word-break:keep-all;overflow-wrap:break-word}\n.rp6 .rp6-badge{display:inline-flex;align-items:center;gap:6px;font-size:16px;font-weight:900;border-radius:999px;padding:3px 15px;line-height:1.5;letter-spacing:-.01em}\n.rp6 .rp6-badge.safe{background:#DCFCE7;color:#14532D;border:1.5px solid #4ADE80}\n.rp6 .rp6-badge.warn{background:#FEF3C7;color:#92400E;border:1.5px solid #F59E0B}\n.rp6 .rp6-badge.danger{background:#FEE2E2;color:#991B1B;border:1.5px solid #F87171}\n.rp6 .rp6-badge.unknown{background:#E2E8F0;color:#1E293B;border:1.5px solid #94A3B8}\n.rp6-chk{display:inline-block;margin-right:10px;white-space:nowrap}\n.rp6-more{margin:0 0 4px;border:1.5px solid #CBD5E1;border-radius:14px;background:#F8FAFC}\n.rp6-more>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:14px 18px;font-size:16px;font-weight:900;color:#0F172A;letter-spacing:-.01em;line-height:1.4}\n.rp6-more>summary::-webkit-details-marker{display:none}\n.rp6-more>summary::marker{content:\"\"}\n.rp6-ar{display:inline-block;transition:transform .15s;font-size:14px;color:#0F5132;line-height:1}\n.rp6-more[open]>summary .rp6-ar{transform:rotate(180deg)}\n.rp6-rest{padding:0 6px 6px}\n.rp6-rest .rp-head{padding-top:14px;border-top:1px dashed #CBD5E1}\n@media(max-width:640px){\n.rp6-photo img{height:200px}\n.rp6{padding:14px 12px 2px;border-radius:14px}\n.rp6 .rp6-title b{font-size:20px}\n.rp6-row{grid-template-columns:24px 78px minmax(0,1fr);gap:8px;padding:10px 0}\n.rp6-no{width:22px;height:22px;font-size:12px}\n.rp6 .rp6-k{font-size:14.5px}\n.rp6 .rp6-main{font-size:16px}\n.rp6 .rp6-sub{font-size:14px;line-height:1.55}\n.rp6 .rp6-badge{font-size:15px}\n.rp6-more>summary{font-size:15px;padding:13px 14px}\n.rp6-chk{margin-right:8px}\n}\n@media print{\nhtml.rp-printmode #llano-rpt-print .rp6-more>summary{display:none!important}\nhtml.rp-printmode #llano-rpt-print .rp6{border-width:1.5px;box-shadow:none}\nhtml.rp-printmode #llano-rpt-print .rp6-row{padding:6px 0}\nhtml.rp-printmode #llano-rpt-print .rp6 .rp6-main{font-size:14px}\nhtml.rp-printmode #llano-rpt-print .rp6 .rp6-sub{font-size:12px}\nhtml.rp-printmode #llano-rpt-print .rp6 .rp6-k{font-size:13px}\nhtml.rp-printmode #llano-rpt-print .rp6-photo img{height:150px}\n}\n";

  function ensureCss() {
    if (document.getElementById(CSS_ID)) { return; }
    var css = document.createElement('style');
    css.id = CSS_ID;
    css.textContent = RP_CSS + RP_BRIEF_CSS + '\n' + RP_EXTRA_CSS + '\n' + RP6_CSS;
    (document.head || document.documentElement).appendChild(css);
  }

  /* ───────────── 인쇄 ───────────── */
  function allowed(label) {
    try {
      var A2 = global.LLANO_AUTH;
      if (A2 && typeof A2.gate === 'function' && typeof A2.isAuthorized === 'function' && !A2.isAuthorized()) return A2.gate(label);
    } catch (e) { }
    return true;
  }
  function rentKey(c) { return String(c.jibunAddr || c.addr || '') + '|' + String((c.resi && c.resi.key) || 'apt'); }
  var rentsCache = {};
  function fetchRents(c) {
    var rk = rentKey(c);
    if (rentsCache[rk]) return Promise.resolve(rentsCache[rk]);
    var url = API_BASE + '/rents?addr=' + encodeURIComponent(c.jibunAddr || c.addr) + '&type=' + encodeURIComponent((c.resi && c.resi.key) || 'apt') + '&months=6';
    return fetch(url, { credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (r) { rentsCache[rk] = r; return r; });
  }
  function doPrint(j, mode, kind) {
    if (!j || j.ok !== true) return;
    if (!allowed(mode === '2' ? '리서치 리포트 1장 요약 인쇄' : '리서치 리포트 PDF 인쇄')) return;
    var opt = kind && (kind === 'resi' || kind === 'nrg' || kind === 'land') ? { type: kind } : {};
    var c = null;
    try { c = ctxOf(j, opt); } catch (e0) { }
    if (c && c.type === 'resi' && !rentsCache[rentKey(c)]) {
      var done = false;
      var go = function () { if (done) return; done = true; printNow(j, mode, kind); };
      setTimeout(go, 4500);
      fetchRents(c).then(go).catch(go);
      return;
    }
    printNow(j, mode, kind);
  }
  function printNow(j, mode, kind) {
    ensureCss();
    PRINTING = true;
    var root = document.getElementById(PRINT_ID);
    if (!root) {
      root = document.createElement('div');
      root.id = PRINT_ID;
      document.body.appendChild(root);
    }
    root.innerHTML = html(j, { noPrint: true, brief: mode === '2', type: kind });
    try { hydrateMaps(root); } catch (eHM) { }
    try { satScan(root); } catch (eSC2) { }
    document.documentElement.classList.add('rp-printmode');
    var done = function () {
      document.documentElement.classList.remove('rp-printmode');
      root.innerHTML = '';
      PRINTING = false;
      global.removeEventListener('afterprint', done);
    };
    global.addEventListener('afterprint', done);
    /* 지적도·항공사진 이미지가 다 받아진 뒤에 인쇄합니다(최대 4초 기다림). */
    settleBeforePrint(root, function () {
      setTimeout(function () {
        try { global.print(); } catch (e) { done(); }
        setTimeout(done, 2000);
      }, 80);
    });
  }

  /* 인쇄 직전 — 지도 블록(좌표 대기)과 이미지 로딩이 끝날 때까지 잠깐 기다립니다. */
  function settleBeforePrint(root, cb) {
    var t0 = Date.now(), done = false;
    var finish = function () { if (done) return; done = true; cb(); };
    (function tick() {
      var maps = root.querySelectorAll('[data-lr-map]:not([data-lr-busy])').length;
      var imgs = root.querySelectorAll('img[data-lr-wait]');
      var loading = 0;
      for (var i = 0; i < imgs.length; i++) {
        if (!(imgs[i].complete && imgs[i].naturalWidth)) loading++;
      }
      if (!maps && !loading) return finish();
      if (Date.now() - t0 > 4000) return finish();
      setTimeout(tick, 120);
    })();
  }

  /* 담보·자금: 추정가 → 담보 시세 칸 자동 입력 */
  function fillDambo(card) {
    var ap = card && card.__llanoJ ? card.__llanoJ.aiAppraisal : null;
    var price = ap && ap.total ? ap.total : 0;
    if (!price) return;
    var el = document.querySelector('#blPrice');
    if (!el) return;
    el.value = Math.round(price).toLocaleString('ko-KR');
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { }
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } catch (e) { }
    var hint = document.querySelector('#blPriceHint');
    if (hint) hint.innerHTML = 'LLANO AI 추정 감정가(추정) ' + perPyeongTxt(ap.perPyeong) + '/평 기준 — 아래 한도·이자 자동 재계산';
    if (typeof global.calcLoan === 'function') { try { global.calcLoan(); } catch (e) { } }
  }

  /* 전세 실거래 — /rents 를 불러 표를 채웁니다 (같은 주소는 한 번만) */
  /* 2026-12-09 : 리포트 DOM이 붙기 전에 hydrate가 돌면 '조회 중…'이 영원히 남는 문제를 막기 위해
     삽입 직후 여러 번 다시 확인하고, 응답이 없으면 12초 뒤 확실한 문구로 바꿉니다. */
  var hydrateTimers = [];
  function scheduleHydrate() {
    [0, 400, 1200, 3000, 6000].forEach(function (ms) {
      var t = setTimeout(function () {
        try { hydrateRents(document); } catch (eR) { }
        try { hydrateMaps(document); } catch (eM2) { }
      }, ms);
      hydrateTimers.push(t);
    });
  }
  function hydrateRents(scope) {
    var boxes = (scope || document).querySelectorAll('[data-lr-rents]');
    for (var bi = 0; bi < boxes.length; bi++) hydrateOneRent(boxes[bi]);
    var sums = (scope || document).querySelectorAll('[data-lr-rentsum]');
    for (var si = 0; si < sums.length; si++) hydrateRentSum(sums[si]);
    var ratios = (scope || document).querySelectorAll('[data-lr-ratio]');
    for (var ri = 0; ri < ratios.length; ri++) hydrateRatio(ratios[ri]);
  }
  function cardOf(box) {
    var card = box.closest('[data-lr-card]');
    var j = (card && card.__llanoJ) || (card && global.__LLANO_BY_ADDR && global.__LLANO_BY_ADDR[card.getAttribute('data-lr-key')]) || global.__LLANO_LAST_LOOKUP || null;
    return { card: card, j: j };
  }
  function hydrateOneRent(box) {
    if (!box || box.getAttribute('data-lr-done')) return;
    var addr = box.getAttribute('data-addr') || '';
    var type = box.getAttribute('data-type') || 'apt';
    if (!addr) { box.innerHTML = kvTable([['전세 실거래', noData('조회할 주소가 없습니다')]]); box.removeAttribute('data-lr-rents'); return; }
    box.setAttribute('data-lr-done', '1');
    var key = addr + '|' + type;
    var cj = cardOf(box);
    var finished = false;
    var paint = function (r) {
      if (finished) return; finished = true;
      var c = null;
      try { c = cj.j ? ctxOf(cj.j, {}) : null; } catch (e) { }
      if (!c) { box.innerHTML = kvTable([['전세 실거래', noData('표시할 수 없습니다')]]); box.removeAttribute('data-lr-rents'); return; }
      c.rents = r;
      box.innerHTML = rentCompare(c, r);
      box.removeAttribute('data-lr-rents');
      try { hydrateRatio((cj.card || document).querySelector('[data-lr-ratio]')); } catch (e) { }
    };
    if (rentsCache[key]) { paint(rentsCache[key]); return; }
    /* 응답이 12초 안에 없으면 '조회 중…'을 남기지 않고 확실한 안내로 바꿉니다. */
    setTimeout(function () {
      if (finished) return;
      finished = true;
      box.innerHTML = kvTable([['전세 실거래', noData('전세 실거래 응답 지연 · 국토부 실거래가(rt.molit.go.kr)에서 직접 확인')]]);
      box.removeAttribute('data-lr-rents');
    }, 12000);
    var url = API_BASE + '/rents?addr=' + encodeURIComponent(addr) + '&type=' + encodeURIComponent(type) + '&months=6';
    fetch(url, { credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (r) {
      if (!r || r.ok === false) { rentsCache[key] = { ok: false }; paint({ ok: false }); return; }
      rentsCache[key] = r; paint(r);
    }).catch(function (e) {
      if (finished) return;
      finished = true;
      var why = (e && e.message) ? ' (' + e.message + ')' : '';
      box.innerHTML = kvTable([['전세 실거래', noData('자동 조회 실패' + why + ' · 국토부 실거래가에서 직접 확인')]]);
      box.removeAttribute('data-lr-rents');
    });
  }
  function hydrateRentSum(el) {
    if (!el || el.getAttribute('data-lr-done')) return;
    var cj = cardOf(el);
    if (!cj.j) return;
    var c = null;
    try { c = ctxOf(cj.j, {}); } catch (e) { return; }
    if (c.type !== 'resi') return;
    el.setAttribute('data-lr-done', '1');
    var done = false;
    var put = function (r) {
      if (done) return; done = true;
      c.rents = r;
      el.innerHTML = r && r.ok !== false ? rentSumTxt(r) : ((r && r.reason === 'error') ? noData('전세 자동 조회 실패 · 국토부 실거래가 확인') : noData('최근 6개월 전세 신고 없음'));
      try { hydrateRatio((cj.card || document).querySelector('[data-lr-ratio]'), r); } catch (e) { }
    };
    setTimeout(function () { if (!done) { done = true; el.innerHTML = noData('전세 실거래 응답 지연 · 국토부 실거래가 확인'); } }, 12000);
    fetchRents(c).then(put).catch(function () { put({ ok: false, reason: 'error' }); });
  }
  function hydrateRatio(el, r) {
    if (!el) return;
    if (el.getAttribute('data-lr-done') && !r) return;
    var cj = cardOf(el);
    if (!cj.j) return;
    var c = null;
    try { c = ctxOf(cj.j, {}); } catch (e) { return; }
    if (c.type !== 'resi') return;
    el.setAttribute('data-lr-done', '1');
    var put = function (rr) { c.rents = rr; el.innerHTML = jeonseRatioTxt(c, rr); };
    if (r) { put(r); return; }
    if (c.rents) { put(c.rents); return; }
    fetchRents(c).then(put).catch(function () { put({ ok: false, reason: 'error' }); });
  }

  /* ── 낙찰 후 실질 추가 부담금 — 입찰가 시뮬레이터 (2026-12-11) ──
     상세 계산은 서버(이 모듈)에서 처음 그릴 때와 같은 식을 그대로 씁니다.
     입찰가만 바뀌면 취득세·등기·이자·대출·총원가가 같이 바뀝니다. */
  function pbReadBid(el) { return num(String((el && el.value) || '').replace(/[^0-9]/g, '')); }
  function pbRecalc(root) {
    if (!root) return;
    var g = function (k) { return num(root.getAttribute('data-pb-' + k)); };
    var inp = root.querySelector('.rp-pb-in');
    var bid = inp ? pbReadBid(inp) : g('bid');
    if (bid <= 0) { bid = g('low'); if (inp) inp.value = comma(bid); }
    var acq = Math.round(bid * g('acq') / 100);
    var fee = Math.round(bid * g('fee') / 100);
    var loan = Math.round(bid * g('ltv') / 100);
    var interest = Math.round(loan * g('rate') / 100 * g('months') / 12);
    var assume = g('assumec') + g('assumep');
    var extra = assume + acq + fee + g('evict') + g('unpaid') + g('repair') + interest;
    var total = bid + extra;
    var cash = total - loan;
    var approx = !!(g('poten') > 0 || g('pounk') > 0 || g('nobase') > 0);
    var vals = { bid: bid, acq: acq, fee: fee, loan: loan, interest: interest, assume: assume, extra: extra, total: total, cash: cash };
    var outs = root.querySelectorAll('[data-pb-out]');
    for (var i = 0; i < outs.length; i++) {
      var el = outs[i], k = el.getAttribute('data-pb-out');
      if (!(k in vals)) continue;
      var v = vals[k];
      var ap = approx && (k === 'assume' || k === 'extra' || k === 'total' || k === 'cash');
      el.innerHTML = (ap ? '약 ' : '') + pbWon(v);
    }
  }
  function pbApply(root, which) {
    if (!root) return;
    var inp = root.querySelector('.rp-pb-in');
    if (!inp) return;
    var v = num(root.getAttribute('data-pb-' + (which === 'margin' ? 'margin' : 'low')));
    if (v > 0) inp.value = comma(v);
    pbRecalc(root);
  }

  /* 위임 등록은 한 번만 */
  var bound = false;
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var pb = t.closest('[data-lr-print]');
      if (pb) {
        var cj = cardOf(pb);
        if (cj.j) { e.preventDefault(); doPrint(cj.j, pb.getAttribute('data-lr-print'), cj.card && cj.card.getAttribute('data-lr-type')); }
        return;
      }
      var db = t.closest('[data-lr-dambo]');
      if (db) { e.preventDefault(); fillDambo(db.closest('[data-lr-card]')); return; }
      var pbs = t.closest('[data-lr-pb-set]');
      if (pbs) { e.preventDefault(); pbApply(pbs.closest('[data-lr-pb]'), pbs.getAttribute('data-lr-pb-set')); return; }
      var ag = t.closest('[data-rp-area-go]');
      if (ag) { e.preventDefault(); applyUserArea(ag.closest('[data-lr-card]')); return; }
      var cb = t.closest('.rp-cb');
      if (cb) {
        e.preventDefault();
        cb.classList.toggle('on');
        try { cb.setAttribute('aria-checked', cb.classList.contains('on') ? 'true' : 'false'); } catch (eA) { }
        var mbox = cb.closest('.rp-must');
        if (mbox) {
          var on = mbox.querySelectorAll('.rp-cb.on').length;
          var all = mbox.querySelectorAll('.rp-cb').length;
          var cnt = mbox.querySelector('.rp-must-n');
          if (cnt) cnt.textContent = String(on);
          mbox.classList.toggle('done', !!all && on === all);
        }
        return;
      }
    });
    document.addEventListener('keydown', function (e) {
      if (!e || e.key !== 'Enter' || !e.target || !e.target.closest) return;
      var inp = e.target.closest('[data-rp-area-in]');
      if (!inp) return;
      e.preventDefault();
      applyUserArea(inp.closest('[data-lr-card]'));
    });
    /* 2026-12-11 : 낙찰 후 실질 추가 부담금 — 입찰가 입력 */
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.closest || !t.closest('.rp-pb-in')) return;
      pbRecalc(t.closest('[data-lr-pb]'));
    });
    document.addEventListener('focusout', function (e) {
      var t = e.target;
      if (!t || !t.closest || !t.closest('.rp-pb-in')) return;
      var root = t.closest('[data-lr-pb]');
      var v = pbReadBid(t);
      t.value = comma(v > 0 ? v : num(root.getAttribute('data-pb-low')));
      pbRecalc(root);
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.closest || !/^INPUT$/.test(t.tagName)) return;
      var box = t.closest('.rp-must');
      if (!box) return;
      var ins = box.querySelectorAll('input[type="checkbox"]');
      var on = 0;
      for (var i = 0; i < ins.length; i++) if (ins[i].checked) on++;
      var cnt = box.querySelector('.rp-must-n');
      if (cnt) cnt.textContent = String(on);
      box.classList.toggle('done', on === ins.length);
    });
  }

  /* 대지면적 입력값으로 AI 추정가를 다시 계산해 리포트 전체를 다시 그립니다. */
  function applyUserArea(card) {
    if (!card) return;
    var j = card.__llanoJ
      || (global.__LLANO_BY_ADDR && global.__LLANO_BY_ADDR[card.getAttribute('data-lr-key')])
      || global.__LLANO_LAST_LOOKUP || null;
    if (!j) return;
    var inp = card.querySelector('[data-rp-area-in]');
    var sel = card.querySelector('[data-rp-area-u]');
    var hint = card.querySelector('[data-rp-area-n]');
    var raw = String((inp && inp.value) || '').replace(/[^0-9.]/g, '');
    var v = Number(raw);
    if (!(v > 0)) {
      if (hint) hint.innerHTML = '<span class="rp-area-err">숫자로 넣어 주세요. 예: 330 (㎡) · 100 (평)</span>';
      try { if (inp) inp.focus(); } catch (e1) { }
      return;
    }
    var sqm = (sel && sel.value === 'pyeong') ? v * PYEONG : v;
    sqm = Math.round(sqm * 100) / 100;
    if (sqm > 33000000) {
      if (hint) hint.innerHTML = '<span class="rp-area-err">면적이 너무 큽니다. ㎡ 로 다시 확인해 주세요.</span>';
      return;
    }
    j._userAreaSqm = sqm;
    var opt = j.__llanoOpt || {};
    var h = html(j, opt);
    if (!h) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = h;
    var nc = tmp.firstChild;
    if (!nc) return;
    nc.__llanoJ = j;
    card.parentNode.replaceChild(nc, card);
    /* 같은 주소의 리포트가 화면에 여러 개(5종 계산기 상단·종이 안) 있으면 모두 같은 값으로 다시 그립니다. */
    try {
      var key = nc.getAttribute('data-lr-key') || '';
      var others = document.querySelectorAll('.rp-doc[data-lr-card]');
      for (var i = 0; i < others.length; i++) {
        var el = others[i];
        if (el === nc) continue;
        if (key && el.getAttribute('data-lr-key') !== key) continue;
        var h2 = html(j, el.getAttribute('data-lr-brief') === '1' ? { brief: true } : opt);
        var t2 = document.createElement('div');
        t2.innerHTML = h2;
        var n2 = t2.firstChild;
        if (n2 && el.parentNode) { n2.__llanoJ = j; el.parentNode.replaceChild(n2, el); }
      }
    } catch (eOther) { }
    try { hydrateRents(nc.parentNode || document); } catch (e2) { }
    try { nc.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e3) { }
  }

  function mount(container, j, opt) {
    if (!container) return false;
    ensureCss(); bind();
    var h = html(j, opt);
    if (!h) return false;
    container.innerHTML = h;
    var card = container.querySelector('[data-lr-card]');
    if (card) card.__llanoJ = j;
    try { global.__LLANO_LAST_LOOKUP = j; } catch (e) { }
    try { hydrateRents(container); } catch (e2) { }
    try { hydrateMaps(container); } catch (e4) { }
    try { satScan(container); } catch (e5) { }
    return true;
  }

  /* 실거래 요약(기존 호출부 호환) */
  function tradesHtml(j) {
    if (!j || j.ok !== true) return '';
    var c = ctxOf(j, {});
    var st = mainStat(c);
    if (!st) return '';
    return '<div class="rp-doc" style="padding:14px 16px">' + kvTable([
      [esc(st.label) + ' 실거래', '중위 ' + wonS(st.stat.median) + ' · 평균 ' + wonS(st.stat.avg) + ' · ' + comma(num(st.stat.count)) + '건', 'val']
    ]) + '</div>';
  }

  global.LLANO_RPT = {
    html: html, mount: mount, print: doPrint, tradesHtml: tradesHtml, parcelHtml: parcelHtml,
    statusHtml: statusHtml, statusRows: statusRows, valueHtml: valueHtml, valueRows: valueRows, valueBox: valueBox,
    ensureCss: ensureCss, bind: bind, kindOf: kindOf, hydrateRents: hydrateRents,
    /* 2026-12-29 핵심 6줄 — analyzer 실측 카드 맨 위에도 같은 카드를 그립니다. */
    core6Html: function (j, opt) {
      try {
        if (!j || j.ok !== true) return '';
        opt = opt || {};
        ensureCss(); bind();
        var c6 = ctxOf(j, opt);
        return coreGalleryHtml(c6) + core6FromC(c6, opt);
      } catch (e6) { return ''; }
    },
    hydrate: function (root) {
      try { hydrateRents(root || document); } catch (e) { }
      try { hydrateMaps(root || document); } catch (e2) { }
    },
    version: '3.5'
  };
})(typeof window !== 'undefined' ? window : globalThis);
