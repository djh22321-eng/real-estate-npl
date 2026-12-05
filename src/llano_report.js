/* ============================================================================
   LLANO Property Research Report  v2.0  (2026-12-05)
   ----------------------------------------------------------------------------
   · 어디서 주소를 조회하든(llano-api /lookup 응답 JSON) 같은 양식의 리포트를 냅니다.
        LLANO 로고 · PROPERTY RESEARCH REPORT · 노란 확인 포인트 · 연초록 AI 추정 요약
        · 의뢰인 4항 체크리스트 · ① 물건 기본내역(.kvr) ② AI 감정가·실거래·주변 시세
        · ③ 담보 한도·월 주거비(물건 유형별) ④ 원문 바로가기·임장 체크
   · 물건 유형을 자동 판별해 표의 항목과 체크리스트를 바꿉니다.
        아파트·주거(resi) / 상업·업무용(nrg) / 토지(land) / 경매·NPL(auction·npl)
   · 인쇄는 화면을 복제해 A4 세로 다중 페이지(2~3쪽)로 출력합니다. 1장 요약도 지원.
   · 금액은 모두 '추정·참고'입니다. 감정평가사 감정가가 아닙니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var PYEONG = 3.305785;
  var CSS_ID = 'llano-rpt-css';
  var PRINT_ID = 'llano-rpt-print';
  var API_BASE = 'https://llano-api.djh22321.workers.dev';
  var RATE = 4.5;           // 보유이자 가정 (연 %)
  var RATE_JEONSE = 3.5;    // 전세대출 가정 (연 %)
  var MONTHS = 8;           // 보유 개월 가정
  var TARGET_ROI = 20;      // 경매 목표 수익률 가정 (%)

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
  /* 표 안에서 좁게 쓰는 축약 금액 — 2,728억 / 4억 5,000만 */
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
    return n ? comma(Math.round(n * 100) / 100) + '㎡' : '—';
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
  function atTxt(v) {
    var s = String(v || '');
    if (!s) return '';
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function conf(label) { return label === '상' ? '상' : (label === '중' ? '중' : '하'); }
  function ageTxt(d8) {
    var s = String(d8 || '');
    if (!/^\d{8}$/.test(s)) return '';
    var y = Number(s.slice(0, 4));
    if (!y) return '';
    var now = new Date().getFullYear();
    return (now - y) + '년차';
  }
  function pct1(x) {
    var n = num(x);
    return (n > 0 ? '+' : '') + (Math.round(n * 10) / 10) + '%';
  }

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
  function rangeOf(t) {
    if (!t) return null;
    if (t.perPyeongMin && t.perPyeongMax) return { min: t.perPyeongMin, max: t.perPyeongMax, median: t.perPyeong, n: t.count };
    var rows = (t.recent || []).filter(function (r) { return r.amount > 0 && r.area > 0; });
    if (!rows.length) return null;
    var ps = rows.map(function (r) { return r.amount / (r.area / PYEONG); }).sort(function (a, b) { return a - b; });
    return { min: Math.round(ps[0]), max: Math.round(ps[ps.length - 1]), median: t.perPyeong || Math.round(ps[Math.floor(ps.length / 2)]), n: rows.length };
  }
  function jibunKey(s) {
    var m = String(s || '').replace(/\s+/g, ' ').trim().match(/(\d+)(?:-(\d+))?\s*(?:번지)?\s*$/);
    return m ? (Number(m[1]) + (m[2] ? '-' + Number(m[2]) : '')) : '';
  }
  /* '업무시설,근린생활시설' → '업무시설 · 근린생활시설' */
  function spPurps(s) {
    return String(s || '').replace(/\s*,\s*/g, ' · ').trim();
  }
  function yearsOf(b) {
    if (!b || !b.useAprDay) return 0;
    var y = Number(String(b.useAprDay).slice(0, 4));
    return y ? new Date().getFullYear() - y : 0;
  }
  function useTxt(v) {
    var s = String(v || '').trim();
    return /^\d{8}$/.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s) ? s : '';
  }
  /* 건축물대장 이름이 여러 동을 한 줄로 붙여 준 경우 — 앞 2개만 */
  function shortName(b) {
    if (!b) return '';
    var names = (b.names && b.names.length) ? b.names : String(b.name || '').split(' · ');
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    return names.slice(0, 2).join(' · ') + ' 외 ' + (names.length - 2) + '동';
  }
  /* 아파트 단지 — 총괄표제부(recap)가 있으면 단지 전체 값을 우선합니다 */
  function resiProfile(c) {
    var b = c.b, r = c.recap || {};
    var hasRecap = !!(num(r.hhldCnt) || num(r.mainBldCnt) || num(r.totArea));
    var names = (b && b.names) || [];
    var multiName = names.length > 1;
    return {
      name: (hasRecap && r.name) ? r.name : shortName(b),
      purps: (hasRecap && r.mainPurps) ? r.mainPurps : (b ? b.mainPurps : ''),
      etc: spPurps(hasRecap ? (r.etcPurps || '') : ((b && b.etcPurps) || '')),
      useApr: useTxt(hasRecap && r.useAprDay) || useTxt(b && b.useAprDay),
      hhld: num(r.hhldCnt) || num(b === null ? 0 : (b && b.hhldCnt)),
      bld: num(r.mainBldCnt) || num(b && b.buildingCount) || num(b && b.dongCount),
      tot: num(r.totArea) || num(b && b.totArea),
      plat: num(r.platArea) || num(b && (b.platAreaAll || b.platArea)),
      vl: num(r.vlRat) || num(b && b.vlRat),
      bc: num(r.bcRat) || num(b && b.bcRat),
      floors: (b && !multiName && (b.grndFlrCnt || b.ugrndFlrCnt))
        ? ('지상 ' + comma(b.grndFlrCnt || 0) + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : ''))
        : (multiName ? '동별 상이' : ''),
      ho: num(b && b.hoCnt)
    };
  }

  /* ───────────── 유형 판별 ───────────── */
  var NONRESI_RE = /근린생활|업무|판매|숙박|공장|창고|위락|교육연구|의료|종교|자동차|운동|노유자|방송통신|발전|묘지/;
  var RESI_RE = /주택|아파트|다세대|연립|오피스텔|주상복합|도시형생활|기숙사|공동주거/;

  function isAuctionMatch(j, geo) {
    var d = j && j.auction && j.auction.detail;
    if (!d) return false;
    var want = jibunKey(geo && geo.jibun);
    var got = jibunKey(d.jibunAddr) || jibunKey(d.addr);
    if (!want || !got) return false;
    return want === got;
  }

  function kindOf(j, opt) {
    opt = opt || {};
    if (opt.kind === 'auction' || opt.kind === 'npl') return opt.kind;
    if (opt.kind === 'resi' || opt.kind === 'nrg' || opt.kind === 'land') return opt.kind;
    var ap = (j && j.aiAppraisal) || {};
    var b = (j && j.bldg && j.bldg.ok) ? j.bldg : null;
    if (ap.method === 'resi') return 'resi';
    if (ap.method === 'nrg') return 'nrg';
    if (ap.method === 'land') {
      if (b && (b.residential === true || (b.recap && b.recap.hhldCnt > 0))) return 'resi';
      return 'land';
    }
    if (b) {
      var purps = String(b.mainPurps || '') + ' ' + String(b.etcPurps || '');
      if (NONRESI_RE.test(purps) && !RESI_RE.test(purps)) return 'nrg';
      if (b.residential === true || RESI_RE.test(purps)) return 'resi';
    }
    var t = (j && j.trades) || {};
    if (t.land && t.land.ok) return 'land';
    if (resiOf(t)) return 'resi';
    if (t.nrg && t.nrg.ok) return 'nrg';
    return 'resi';
  }

  var KIND_META = {
    resi: { label: '아파트·주거', en: 'Residential', icon: '🏠' },
    nrg: { label: '상업·업무용', en: 'Commercial', icon: '🏢' },
    land: { label: '토지', en: 'Land', icon: '🌳' },
    auction: { label: '경매·NPL', en: 'Auction · NPL', icon: '⚖️' },
    npl: { label: 'NPL 채권', en: 'NPL', icon: '💳' }
  };

  /* ───────────── 문맥 만들기 ───────────── */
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
    var kind = kindOf(j, opt);
    var d = (j.auction && j.auction.detail) || null;
    var total = num(ap.total);
    var areaValue = num(ap.areaValue) || (unit ? num(unit.unitArea) : 0);
    return {
      j: j, opt: opt, kind: kind, t: t, geo: geo, b: b, recap: recap, unit: unit,
      ap: ap, resi: resi, land: t.land || null, nrg: t.nrg || null,
      addr: jibunAddr || j.addr || '', jibunAddr: jibunAddr, roadAddr: roadAddr,
      total: total, perPyeong: num(ap.perPyeong), areaValue: areaValue,
      areaLabel: ap.areaLabel || (unit ? '전용면적' : ''),
      hasAI: !!(total && ap.ok !== false), conf: conf(ap.confidence),
      d: d, npl: j.npl || null, rents: j.rents || null,
      ol: j.officialLandPrice || {}
    };
  }

  /* ───────────── 노란 확인 포인트 ───────────── */
  function warnItems(c) {
    var out = [];
    var b = c.b, ap = c.ap;
    var age = yearsOf(b);
    var tname = KIND_META[c.kind] ? KIND_META[c.kind].label : '물건';

    /* 1) 시세 신뢰도 — 항상 첫 줄 */
    if (!c.hasAI) {
      out.push(['🤖 AI 추정 감정가 산출 보류', '실거래·면적이 확인되지 않아 금액을 계산하지 않았습니다. 아래 실거래와 공시지가를 기준으로 중개소 호가를 확인하세요.']);
    } else if (c.conf === '하') {
      out.push(['🟡 표본이 적은 추정값입니다', (ap.confidenceNote || '표본이 적습니다.') + ' 계약 전 중개소 호가·감정가를 꼭 대조하세요.']);
    } else if (c.conf === '중') {
      out.push(['🟡 같은 동 통계 기준 추정값입니다', (ap.confidenceNote || '') + ' 단지·층·연식 차이를 감안하세요.']);
    } else {
      out.push(['🟢 같은 지번 실거래로 계산했습니다', (ap.confidenceNote || '') + ' 그래도 계약 전 호가 확인은 필요합니다.']);
    }

    /* 2) 유형별 핵심 */
    if (c.kind === 'resi') {
      if (age >= 30) out.push(['🏗️ 준공 ' + String(b.useAprDay || '').slice(0, 4) + '년 · ' + age + '년차', '재건축·리모델링 추진 여부, 수선·배관 상태를 확인하세요. 노후 단지는 관리비와 수리비가 올라갑니다.']);
      if (b && b.ambiguous && b.buildingCount > 1) out.push(['🏢 같은 지번에 건물 ' + b.buildingCount + '동', '동(棟)을 지정하지 않으면 연면적·세대수를 정확히 볼 수 없습니다. 건축물대장에서 해당 동을 확인하세요.']);
      if (b && NONRESI_RE.test(String(b.mainPurps || '')) && c.resi) out.push(['🏬 표제부 용도가 ' + esc(b.mainPurps) + '', '같은 지번에 상가 동이 섞인 단지입니다. 이 주소의 주거 실거래(' + (c.resi && c.resi.label || '') + ')로 시세를 계산했으니 취득세·주택 수 산정은 세무에서 확인하세요.']);
      if (c.unit) out.push(['📐 ' + (b && b.name || '건물') + ' ' + (c.geo.dongNm || '') + ' ' + (c.geo.hoNm || '') + ' 호', '해당 호의 전용면적 ' + m2(c.unit.unitArea) + ' 기준입니다. 같은 단지 다른 평형과 섞지 마세요.']);
    } else if (c.kind === 'nrg') {
      out.push(['🏢 상업·업무용 건물입니다', '주거 실거래로 시세를 계산하지 않았습니다. 임대수익·공실률·관리비를 함께 봐야 실제 값이 나옵니다.']);
      if (b && b.mainPurps) out.push(['📋 주용도 ' + esc(b.mainPurps) + (b.etcPurps ? ' / ' + esc(spPurps(b.etcPurps)) : ''), '용도별로 대출 한도·취득세가 달라집니다. 위반건축물 표시와 용도변경 이력을 건축물대장에서 확인하세요.']);
      if (age >= 25) out.push(['🏗️ 준공 ' + String(b.useAprDay || '').slice(0, 4) + '년 · ' + age + '년차', '노후 건물은 설비·소방·엘리베이터 교체 비용이 큽니다. 수선 계획과 관리비 체납을 확인하세요.']);
      if (b && num(b.vlRat) >= 400) out.push(['📊 용적률 ' + comma(b.vlRat) + '%', '토지 대비 건물 비중이 큽니다. 재건축·삭개 시 권리가액이 낮을 수 있습니다.']);
    } else if (c.kind === 'land') {
      out.push(['🌳 토지 기준 평가입니다', 'AI 추정은 토지 실거래 평당가 × 대지면적으로 계산했습니다. 건축물·영업권·인허가는 별도 가치입니다.']);
      if (b && b.zones && b.zones.length) out.push(['📋 용도지역 ' + esc(b.zones.join(' · ')), '지역별 건폐율·용적률 상한과 행위제한을 토지이음에서 확인하세요.']);
      if (!b) out.push(['📋 건축물대장 미확인', '지번(동·번지)을 정확히 넣으면 대지면적·지목을 더 분명히 봅니다. 토지이음·토지대장으로 지목을 확인하세요.']);
      if (!c.hasAI) out.push(['🧮 대지면적 확인 필요', '면적을 확인하지 못해 금액을 계산하지 않았습니다. 토지이음에서 면적·지목을 확인하면 바로 추정가를 냅니다.']);
    } else {
      var d = c.d || {};
      out.push(['⚖️ 경매·NPL 물건입니다', '감정가·최저가는 법원 공고 원문, 인수 권리는 발급용 등기부·매각물건명세서로 최종 확인하세요.']);
      if (num(d.fails) >= 2) out.push(['🔻 ' + d.fails + '회 유찰 — 최저가가 낮아졌습니다', '유찰이 반복된 물건은 권리·점유 문제 또는 수요 부족일 수 있습니다. 현장과 등기부를 함께 보세요.']);
      if (d.bidDate) out.push(['📅 매각기일 ' + esc(d.bidDate), '기일 전 변경·취하가 있으니 입찰 전 대법원 경매정보에서 다시 확인하세요.']);
    }

    /* 3) 상업·토지 공통: 공시지가 미연동 */
    if (c.ol && c.ol.status === 'pending_vworld' && out.length < 4) {
      out.push(['🗺️ 공시지가·용도지역 자동조회 준비 중', '지금은 토지이음에서 지번으로 직접 확인하세요. (브이월드 점검 후 자동 연결)']);
    }
    return out.slice(0, 4);
  }

  /* ───────────── 체크리스트 4항 (유형별) ───────────── */
  function checklist(c) {
    if (c.kind === 'resi') return [
      ['건축물대장·등기부 일치', '동·호, 전용면적, 위반건축물 표시까지 — 소유자와 실제가 같은지'],
      ['주변 중개소 급매 호가', '아래 [주변 중개소] 버튼으로 지금 팔면 얼마인지 2곳 이상 확인'],
      ['현장 임장', '점유자·누수·곰팡이·소음·관리비 체납·주차'],
      ['공시지가·토지이용계획', '토지이음에서 용도지역·지구단위계획 확인']
    ];
    if (c.kind === 'nrg') return [
      ['건축물대장·등기부 일치', '주용도·연면적·위반건축물 표시, 근저당·가압류'],
      ['임대차 현황·공실률', '호실별 임차인·보증금·월세·관리비, 인수되는 권리'],
      ['현장 임장', '점유·누수·소방·전기·엘리베이터·주차'],
      ['용도지역·공시지가', '토지이음에서 건폐율·용적률·행위제한 확인']
    ];
    if (c.kind === 'land') return [
      ['지목·용도지역', '토지이음·토지대장에서 지목(대·전·답·임야)과 용도지역 확인'],
      ['도로 접면·맹지 여부', '건축법상 도로(4m 이상) 접면인지, 맹지·가구사이 토지인지'],
      ['건축 가능 여부', '건폐율·용적률·높이제한·개발행위허가 필요 여부'],
      ['공시지가·실거래 비교', '개별공시지가와 주변 실거래 평당가를 함께 보기']
    ];
    if (c.kind === 'npl') return [
      ['채권 원금·이자·비용', '채권권리가액과 배당 예상액 대조'],
      ['담보 물건 권리', '선순위 근저당·임차인·유치권 여부'],
      ['배당 순서·회수액', '경매비용·당해세·최우선변제 차감 후 회수'],
      ['매입가·목표 수익', '마지노선 매입가와 목표 수익률 대조']
    ];
    return [
      ['발급용 등기부·매각물건명세서', '말소기준권리와 인수 권리를 원문으로 재확인'],
      ['임차인·점유자', '보증금 인수 여부, 명도 난이도, 체납관리비'],
      ['입찰보증금·기일', '최저가의 10%(재매각 20%)와 매각기일 확인'],
      ['주변 중개소 급매 호가', '낙찰 후 팔 수 있는 가격을 2곳 이상 확인']
    ];
  }

  /* ───────────── 표 행 만들기 ───────────── */
  function kvTable(rows) {
    var body = rows.filter(Boolean).map(function (r) {
      return '<tr><th>' + r[0] + '</th><td' + (r[2] ? ' class="' + r[2] + '"' : '') + '>' + r[1] + '</td></tr>';
    }).join('');
    return '<table class="lr-t kvr"><tbody>' + body + '</tbody></table>';
  }
  function secHead(n, title, en) {
    return '<div class="lr-sec"><span class="lr-n">' + n + '</span><h3>' + title + '</h3><em>' + en + '</em></div>';
  }

  /* LLANO 로고 (index.html logoSvg와 같은 패스) */
  var LOGO_W = 'M0,10 H49 V121 H106 V160 H0 Z M115,10 H164 V121 H340 V160 H115 Z M279,10 H322 L376,160 H333 Z M250,65 H293 L273,160 H230 Z M384,160 V10 H492 A23,23 0 0 1 515,33 V160 H471 V63 A20,20 0 0 0 451,43 H430 V160 Z M534,79.5 A87.5,79.5 0 1 1 709,79.5 A87.5,79.5 0 1 1 534,79.5 Z M587.5,79 A34,40 0 1 0 655.5,79 A34,40 0 1 0 587.5,79 Z';
  var LOGO_S = 'M341.85 208H360.84V202.76H348.11V176.66H341.85Z M372.57 208.59C374.01 208.59 375.02 208.34 375.74 208.04L374.98 203.43C374.56 203.52 374.39 203.52 374.13 203.52C373.54 203.52 372.91 203.05 372.91 201.61V174.25H366.69V201.36C366.69 205.76 368.21 208.59 372.57 208.59Z M386.71 208.59C389.46 208.59 391.83 207.28 393.86 205.46H394.07L394.49 208H399.57V194.17C399.57 187.32 396.48 183.72 390.47 183.72C386.75 183.72 383.37 185.16 380.62 186.85L382.82 191C385.02 189.69 387.13 188.71 389.33 188.71C392.25 188.71 393.27 190.49 393.35 192.82C383.83 193.83 379.73 196.5 379.73 201.53C379.73 205.59 382.48 208.59 386.71 208.59ZM388.78 203.73C386.96 203.73 385.65 202.92 385.65 201.06C385.65 198.91 387.56 197.34 393.35 196.67V201.4C391.87 202.88 390.56 203.73 388.78 203.73Z M406.81 208H413.03V191.72C414.77 189.98 416.03 189.05 417.94 189.05C420.26 189.05 421.28 190.32 421.28 194V208H427.5V193.24C427.5 187.28 425.3 183.72 420.18 183.72C416.96 183.72 414.55 185.42 412.48 187.45H412.35L411.89 184.32H406.81Z M444.72 208.59C450.65 208.59 456.1 204.02 456.1 196.16C456.1 188.29 450.65 183.72 444.72 183.72C438.76 183.72 433.35 188.29 433.35 196.16C433.35 204.02 438.76 208.59 444.72 208.59ZM444.72 203.52C441.47 203.52 439.69 200.64 439.69 196.16C439.69 191.72 441.47 188.8 444.72 188.8C447.94 188.8 449.76 191.72 449.76 196.16C449.76 200.64 447.94 203.52 444.72 203.52Z M473.22 208H482.14C491.4 208 497.28 202.76 497.28 192.18C497.28 181.65 491.4 176.66 481.8 176.66H473.22ZM479.48 202.92V181.69H481.38C487.26 181.69 490.9 184.57 490.9 192.18C490.9 199.8 487.26 202.92 481.38 202.92Z M503.81 208H510.03V184.32H503.81ZM506.94 180.47C509.06 180.47 510.54 179.16 510.54 177.08C510.54 175.05 509.06 173.7 506.94 173.7C504.74 173.7 503.35 175.05 503.35 177.08C503.35 179.16 504.74 180.47 506.94 180.47Z M524.34 208.59C530.47 208.59 533.77 205.29 533.77 201.11C533.77 196.75 530.3 195.14 527.17 193.96C524.64 193.03 522.48 192.39 522.48 190.66C522.48 189.31 523.49 188.38 525.65 188.38C527.38 188.38 529.03 189.22 530.73 190.41L533.52 186.64C531.57 185.12 528.91 183.72 525.48 183.72C520.07 183.72 516.64 186.73 516.64 190.96C516.64 194.93 519.98 196.75 522.99 197.89C525.48 198.86 527.93 199.67 527.93 201.44C527.93 202.92 526.88 203.94 524.51 203.94C522.27 203.94 520.28 202.97 518.16 201.36L515.33 205.29C517.7 207.24 521.17 208.59 524.34 208.59Z M549.48 208.59C552.1 208.59 554.97 207.7 557.22 205.72L554.76 201.61C553.45 202.71 551.89 203.52 550.15 203.52C546.73 203.52 544.27 200.64 544.27 196.16C544.27 191.72 546.73 188.8 550.36 188.8C551.68 188.8 552.78 189.35 553.96 190.32L556.92 186.39C555.19 184.82 552.94 183.72 550.03 183.72C543.6 183.72 537.93 188.29 537.93 196.16C537.93 204.02 542.96 208.59 549.48 208.59Z M572.5 208.59C578.42 208.59 583.88 204.02 583.88 196.16C583.88 188.29 578.42 183.72 572.5 183.72C566.54 183.72 561.12 188.29 561.12 196.16C561.12 204.02 566.54 208.59 572.5 208.59ZM572.5 203.52C569.24 203.52 567.47 200.64 567.47 196.16C567.47 191.72 569.24 188.8 572.5 188.8C575.71 188.8 577.53 191.72 577.53 196.16C577.53 200.64 575.71 203.52 572.5 203.52Z M595.31 208H602.5L610.41 184.32H604.45L600.98 196.12C600.34 198.44 599.71 200.89 599.07 203.31H598.86C598.19 200.89 597.59 198.44 596.92 196.12L593.49 184.32H587.23Z M625.57 208.59C628.48 208.59 631.49 207.58 633.81 205.97L631.7 202.16C629.96 203.22 628.31 203.77 626.41 203.77C622.86 203.77 620.32 201.78 619.81 197.93H634.4C634.57 197.34 634.7 196.2 634.7 195.06C634.7 188.46 631.32 183.72 624.8 183.72C619.18 183.72 613.77 188.5 613.77 196.16C613.77 203.98 618.93 208.59 625.57 208.59ZM619.69 193.75C620.19 190.32 622.39 188.55 624.89 188.55C627.98 188.55 629.37 190.58 629.37 193.75Z M640.72 208H646.94V193.87C648.29 190.45 650.49 189.22 652.31 189.22C653.33 189.22 654 189.35 654.85 189.6L655.86 184.23C655.19 183.94 654.42 183.72 653.11 183.72C650.66 183.72 648.12 185.42 646.39 188.5H646.26L645.8 184.32H640.72Z M662.14 217.47C667.42 217.47 669.96 214.3 672.03 208.72L680.45 184.32H674.49L671.23 195.31C670.64 197.51 670.05 199.8 669.54 201.99H669.33C668.65 199.71 668.06 197.43 667.34 195.31L663.58 184.32H657.32L666.54 207.53L666.11 208.97C665.44 211.05 664.08 212.57 661.67 212.57C661.12 212.57 660.45 212.4 660.02 212.27L658.88 217.05C659.81 217.3 660.74 217.47 662.14 217.47Z';
  function logoSvg(h) {
    var w = (h * 709 / 218).toFixed(1);
    return '<svg class="lr-logo" width="' + w + '" height="' + h + '" viewBox="0 0 709 218" role="img" aria-label="LLANO Discovery" preserveAspectRatio="xMinYMid meet">' +
      '<path class="w" d="' + LOGO_W + '"/><path class="s" d="' + LOGO_S + '"/></svg>';
  }

  function brokerUrl(addr, which) {
    var q = encodeURIComponent(String(addr || '').replace(/\s+/g, ' ').trim() + ' 공인중개사');
    return which === 'naver' ? 'https://map.naver.com/p/search/' + q : 'https://map.kakao.com/link/search/' + q;
  }

  /* ───────────── ① 물건 기본내역 ───────────── */
  function baseRows(c) {
    var b = c.b, ap = c.ap, r = c.recap;
    var rows = [];
    rows.push(['소재지 (도로명)', c.roadAddr ? esc(c.roadAddr) : '<span class="lr-dim">도로명 주소 미확인 — 지번으로 조회</span>']);
    rows.push(['지번', '<b>' + esc(c.jibunAddr || c.addr) + '</b>' + (c.geo.hasJibun === false ? ' <span class="lr-dim">(지번 없이 조회)</span>' : '')]);
    if (c.kind === 'resi') {
      var rp = resiProfile(c);
      var nm = rp.name || (c.unit && c.unit.unitBldNm) || '';
      if (nm) rows.push(['건물명', esc(nm) + (rp.bld > 1 && b && b.names && b.names.length > 1 ? ' <span class="lr-dim">· 같은 지번 ' + rp.bld + '개동</span>' : '')]);
      rows.push(['주용도', rp.purps ? (esc(rp.purps) + (rp.etc ? ' / ' + esc(rp.etc) : '')) : '<span class="lr-dim">건축물대장 미확인</span>']);
      if (c.unit) rows.push(['해당 호', esc((c.geo.dongNm || '') + ' ' + (c.geo.hoNm || '')) + ' · 전용 ' + m2(c.unit.unitArea) + ' (' + pyung(c.unit.unitArea) + ')']);
      else if (c.areaValue) rows.push([(c.areaLabel === '평균 거래면적' ? '적용 면적 (추정)' : (c.areaLabel || '적용 면적')) + (c.areaLabel === '평균 거래면적' ? '' : ' (추정 기준)'), m2(c.areaValue) + ' (' + pyung(c.areaValue) + ')']);
      rows.push(['연면적 · 대지면적', (rp.tot ? m2(rp.tot) : '—') + ' / ' + (rp.plat ? m2(rp.plat) : '—')]);
      rows.push(['준공일 · 연식', (rp.useApr ? ymd(rp.useApr) : '—') + (ageTxt(rp.useApr) ? ' <span class="lr-dim">· ' + ageTxt(rp.useApr) + '</span>' : '')]);
      rows.push(['층수 · 세대수', (rp.floors || '—') + ' · ' + (rp.hhld ? comma(rp.hhld) + '세대' : (rp.ho ? comma(rp.ho) + '호' : (rp.bld ? comma(rp.bld) + '개동' : '—')))]);
      rows.push(['용적률 · 건폐율', (rp.vl ? comma(rp.vl) + '%' : '—') + ' / ' + (rp.bc ? comma(rp.bc) + '%' : '—')]);
      if (b && b.zones && b.zones.length) rows.push(['용도지역', esc(b.zones.join(' · '))]);
    } else if (c.kind === 'nrg') {
      rows.push(['건물명', (shortName(b) || '<span class="lr-dim">건축물대장 미확인</span>')]);
      rows.push(['주용도', b ? (esc(b.mainPurps || '—') + (b.etcPurps ? ' / ' + esc(spPurps(b.etcPurps)) : '')) : '<span class="lr-dim">건축물대장 미확인</span>']);
      rows.push(['연면적', b && (b.totArea || r.totArea) ? m2(num(b.totArea) || r.totArea) + ' (' + pyung(num(b.totArea) || r.totArea) + ')' : '—']);
      rows.push(['대지면적', b && (b.platAreaAll || r.platArea) ? m2(num(b.platAreaAll) || r.platArea) : '—']);
      rows.push(['용적률 · 건폐율', (b && (b.vlRat || r.vlRat) ? comma(num(b.vlRat) || r.vlRat) + '%' : '—') + ' / ' + (b && (b.bcRat || r.bcRat) ? comma(num(b.bcRat) || r.bcRat) + '%' : '—')]);
      rows.push(['층수 · 호수', b && (b.grndFlrCnt || b.ugrndFlrCnt) ? '지상 ' + comma(b.grndFlrCnt || 0) + '층' + (b.ugrndFlrCnt ? ' / 지하 ' + b.ugrndFlrCnt + '층' : '') + (b.hoCnt ? ' · ' + comma(b.hoCnt) + '호' : '') : '—']);
      rows.push(['준공일 · 연식', (b && useTxt(b.useAprDay) ? ymd(b.useAprDay) : '—') + (ageTxt(b && b.useAprDay) ? ' <span class="lr-dim">· ' + ageTxt(b.useAprDay) + '</span>' : '')]);
      rows.push(['구조', b && b.strct ? esc(b.strct) : '—']);
      if (b && b.zones && b.zones.length) rows.push(['용도지역', esc(b.zones.join(' · '))]);
    } else if (c.kind === 'land') {
      rows.push(['지목', b && b.jimok ? esc(b.jimok) : '<span class="lr-dim">토지이음·토지대장에서 확인</span>']);
      rows.push(['용도지역', b && b.zones && b.zones.length ? esc(b.zones.join(' · ')) : '<span class="lr-dim">토지이음에서 확인</span>']);
      rows.push(['대지면적', c.areaValue ? m2(c.areaValue) + ' (' + pyung(c.areaValue) + ')' : (b && b.platAreaAll ? m2(b.platAreaAll) : '—')]);
      rows.push(['형상 · 도로 접면', '<span class="lr-dim">현장·토지이음에서 확인 (맹지 여부 포함)</span>']);
      rows.push(['건축 가능성', b && (b.bcRat || b.vlRat) ? '건폐율 ' + comma(b.bcRat || 0) + '% · 용적률 ' + comma(b.vlRat || 0) + '% <span class="lr-dim">(건축물대장 표제부 기준)</span>' : '<span class="lr-dim">용도지역별 상한을 토지이음에서 확인</span>']);
      rows.push(['개별공시지가', '<span class="lr-dim">토지이음에서 지번으로 조회 (자동 연동 준비 중)</span>']);
    } else {
      /* 경매·NPL */
      var d = c.d || {};
      if (!d.caseNo && c.npl) {
        var np = c.npl;
        rows.push(['사건번호', np.caseNo ? '<b>' + esc(np.caseNo) + '</b>' : '<span class="lr-dim">원문 확인</span>']);
        rows.push(['채권 원금 · 권리가액', (np.principal ? wonS(np.principal) : '—') + ' / ' + (np.claimRight ? wonS(np.claimRight) : '—')]);
        rows.push(['담보 감정가 · 예상 매도가', (np.appraisal ? wonS(np.appraisal) : '—') + ' / ' + (np.salePrice ? wonS(np.salePrice) : '—')]);
        rows.push(['채권 매입가', np.buyPrice ? '<b>' + wonS(np.buyPrice) + '</b>' : '—']);
      } else {
        rows.push(['사건번호', d.caseNo ? '<b>' + esc(d.caseNo) + '</b> <span class="lr-dim">· ' + esc(d.kind || '') + '</span>' : '<span class="lr-dim">원문 확인</span>']);
        rows.push(['법원 · 계', d.court ? esc(d.court) + (d.dept ? ' ' + esc(d.dept) : '') : '—']);
        rows.push(['물건 종류 · 면적', (d.use ? esc(d.use) : '—') + (d.bldArea ? ' · 건물 ' + m2(d.bldArea) : '') + (d.landArea ? ' · 대지 ' + m2(d.landArea) : '')]);
        rows.push(['매각기일 · 유찰', (d.bidDate ? esc(d.bidDate) : '—') + (num(d.fails) ? ' · ' + d.fails + '회 유찰' : ' · 유찰 없음') + (d.bidTime ? ' <span class="lr-dim">' + esc(d.bidTime) + '</span>' : '')]);
        rows.push(['감정가 · 최저가', (d.appraisal ? wonS(d.appraisal) : '—') + ' / <b>' + (d.low ? wonS(d.low) : '—') + '</b>' + (d.appraisal && d.low ? ' <span class="lr-dim">(' + Math.round(d.low / d.appraisal * 100) + '%)</span>' : '')]);
        rows.push(['입찰보증금', d.deposit ? won(d.deposit) + (d.depositRate ? ' <span class="lr-dim">최저가의 ' + d.depositRate + '%</span>' : '') : '—']);
        rows.push(['청구금액 · 채권총액', (d.claim ? wonS(d.claim) : '—') + ' / ' + (d.debtTotal ? wonS(d.debtTotal) : '—')]);
        rows.push(['물건 소재지', esc(d.jibunAddr || d.addr || c.jibunAddr)]);
      }
      if (c.b) {
        rows.push(['건물 주용도', esc(c.b.mainPurps || '—') + (c.b.etcPurps ? ' / ' + esc(spPurps(c.b.etcPurps)) : '')]);
        rows.push(['연면적 · 대지면적', (num(c.b.totArea) || num(c.recap.totArea) ? m2(num(c.b.totArea) || c.recap.totArea) : '—') + ' / ' + (num(c.b.platAreaAll) || num(c.b.platArea) ? m2(num(c.b.platAreaAll) || c.b.platArea) : '—')]);
        rows.push(['준공일 · 층수', (useTxt(c.b.useAprDay) ? ymd(c.b.useAprDay) + (ageTxt(c.b.useAprDay) ? ' <span class="lr-dim">· ' + ageTxt(c.b.useAprDay) + '</span>' : '') : '—') + ' · ' + (c.b.grndFlrCnt ? '지상 ' + comma(c.b.grndFlrCnt) + '층' + (c.b.ugrndFlrCnt ? ' / 지하 ' + c.b.ugrndFlrCnt + '층' : '') : '—')]);
      }
    }
    return rows;
  }

  /* ───────────── ② 실거래 표 ───────────── */
  function tradeStat(c, key) {
    var t = c.t[key];
    if (!t || !t.ok) return null;
    if (t.sameJibun && t.sameJibun.count) return { stat: t.sameJibun, level: 'jibun', label: t.label, t: t };
    if (t.count) return { stat: t, level: 'dong', label: t.label, t: t };
    return null;
  }
  function tradeRowHtml(x, caption) {
    if (!x) return '<tr><th>' + caption + '</th><td colspan="5" class="lr-none">최근 6개월 신고 없음</td></tr>';
    var s = x.stat;
    var pp = num(s.perPyeong) || (s.median && s.avgArea ? Math.round(s.median / (s.avgArea / PYEONG)) : 0);
    var last = (s.recent && s.recent[0]) || null;
    var lv = x.level === 'jibun' ? '같은 지번 ' + (s.jibun || x.t && x.t.jibun || '') + ' ' + comma(s.count) + '건' : '같은 동 ' + comma(s.count) + '건';
    return '<tr><th>' + caption + '</th>' +
      '<td>' + lv + '</td>' +
      '<td class="r">' + perPyeongTxt(pp) + '</td>' +
      '<td class="r">' + (s.median ? wonS(s.median) : '—') + '</td>' +
      '<td>' + (last ? ymd(last.ymd) + (last.floor ? ' · ' + esc(last.floor) + '층' : '') : '—') + '</td>' +
      '<td class="r">' + (last && last.area ? m2(last.area) : '—') + '</td></tr>';
  }
  function tradesTable(c) {
    var rows = [];
    if (c.kind === 'resi') {
      var order = ['apt', 'rh', 'offi'];
      var shownMain = false;
      for (var i = 0; i < order.length; i++) {
        var x = tradeStat(c, order[i]);
        if (!x) continue;
        var isMain = c.resi && c.resi.key === order[i];
        rows.push(tradeRowHtml(x, x.label + (isMain ? ' (주거)' : ' <span class="lr-dim">참고</span>')));
        if (isMain) shownMain = true;
      }
      if (!rows.length) rows.push(tradeRowHtml(null, '주거'));
      if (tradeStat(c, 'land')) rows.push(tradeRowHtml(tradeStat(c, 'land'), '토지 <span class="lr-dim">참고</span>'));
    } else if (c.kind === 'nrg') {
      rows.push(tradeRowHtml(tradeStat(c, 'nrg'), '상업·업무용'));
      if (tradeStat(c, 'land')) rows.push(tradeRowHtml(tradeStat(c, 'land'), '토지 <span class="lr-dim">참고</span>'));
      if (c.resi && c.resi.level === 'jibun') rows.push(tradeRowHtml(tradeStat(c, c.resi.key), c.resi.label + ' <span class="lr-dim">참고</span>'));
    } else if (c.kind === 'land') {
      rows.push(tradeRowHtml(tradeStat(c, 'land'), '토지'));
      if (tradeStat(c, 'nrg')) rows.push(tradeRowHtml(tradeStat(c, 'nrg'), '상업·업무용 <span class="lr-dim">참고</span>'));
    } else {
      if (c.resi) rows.push(tradeRowHtml(tradeStat(c, c.resi.key), c.resi.label + ' (주거)'));
      if (tradeStat(c, 'land')) rows.push(tradeRowHtml(tradeStat(c, 'land'), '토지 <span class="lr-dim">참고</span>'));
      if (tradeStat(c, 'nrg')) rows.push(tradeRowHtml(tradeStat(c, 'nrg'), '상업·업무용 <span class="lr-dim">참고</span>'));
    }
    return '<table class="lr-t lr-tr"><thead><tr><th>구분</th><th>표본</th><th class="r">중위 평당</th><th class="r">중위 거래액</th><th>최근 거래</th><th class="r">면적</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }

  function recentTable(c) {
    var key = c.kind === 'resi' ? (c.resi && c.resi.key) : (c.kind === 'nrg' ? 'nrg' : (c.kind === 'land' ? 'land' : null));
    var st = key ? tradeStat(c, key) : null;
    var rows = st ? ((st.level === 'jibun' && st.stat.recent) ? st.stat.recent : (st.t.recent || [])).slice(0, 5) : [];
    if (!rows.length) return '';
    var trs = rows.map(function (r) {
      return '<tr><td>' + esc(ymd(r.ymd)) + '</td><td>' + esc(r.name || (r.dong || '') + ' ' + (r.jibun || '')) + '</td>' +
        '<td class="r">' + m2(r.area) + '</td><td>' + esc(r.floor ? r.floor + '층' : '—') + '</td>' +
        '<td class="r"><b>' + wonS(r.amount) + '</b></td></tr>';
    }).join('');
    return '<div class="lr-sub">최근 거래 ' + rows.length + '건 <span>국토교통부 실거래 · ' + esc((c.ap && c.ap.sample && c.ap.sample.months) || 6) + '개월</span></div>' +
      '<table class="lr-t lr-rt"><thead><tr><th>거래일</th><th>단지·지번</th><th class="r">면적</th><th>층</th><th class="r">금액</th></tr></thead><tbody>' + trs + '</tbody></table>';
  }

  var SPECIAL_JIMOK = /도로|구거|하천|공원|유지|잡종|묘지|철도|제방/;
  function rangeOfLand(t) {
    if (!t) return null;
    var rows = (t.recent || []).filter(function (r) { return r.perPyeong > 0 && !SPECIAL_JIMOK.test(String(r.jimok || '')); });
    if (!rows.length) return rangeOf(t);
    var ps = rows.map(function (r) { return r.perPyeong; }).sort(function (a, b) { return a - b; });
    return { min: ps[0], max: ps[ps.length - 1], median: (t.core && t.core.perPyeong) || ps[Math.floor(ps.length / 2)], n: rows.length };
  }
  function rangeCards(c) {
    var key = c.kind === 'resi' ? (c.resi && c.resi.key) : (c.kind === 'nrg' ? 'nrg' : (c.kind === 'land' ? 'land' : null));
    if (!key) return '';
    var st = tradeStat(c, key);
    if (!st) return '';
    var s = st.stat;
    var r = key === 'land' ? rangeOfLand(s) : rangeOf(s);
    if (!r) return '';
    var label = st.label + (st.level === 'jibun' ? ' · 같은 지번' : ' · 같은 동') + (key === 'land' ? ' · 도로·구거 등 특수 지목 제외' : '');
    return '<div class="lr-rng3">' +
      '<div><span>최저</span><b>' + perPyeongTxt(r.min) + '</b><em>평당</em></div>' +
      '<div class="mid"><span>중위</span><b>' + perPyeongTxt(r.median) + '</b><em>평당</em></div>' +
      '<div><span>최고</span><b>' + perPyeongTxt(r.max) + '</b><em>평당</em></div>' +
      '<div class="lr-rng-cap">' + esc(label) + ' 최근 거래 ' + comma(r.n) + '건 기준 평당가 범위</div>' +
      '</div>';
  }

  function landBlock(c) {
    var ol = c.ol || {};
    var eum = ol.euminUrl || 'https://www.eum.go.kr/';
    return '<div class="lr-land">' +
      '<span class="lr-land-k">공시지가 · LAND</span>' +
      '<span class="lr-land-v"><b>' + esc(c.jibunAddr || c.addr) + '</b> 지번으로 토지이음에서 개별공시지가·용도지역·지목을 확인하세요.' +
        (ol.status === 'pending_vworld' ? ' 자동 조회는 브이월드 점검(12/7) 후 연결됩니다.' : '') + '</span>' +
      '<span class="lr-land-b"><a href="' + esc(eum) + '" target="_blank" rel="noopener">🗺️ 토지이음 열기 ↗</a>' +
      (ol.priceUrl ? '<a href="' + esc(ol.priceUrl) + '" target="_blank" rel="noopener">공시가격 알림이 ↗</a>' : '') +
      '</span></div>';
  }

  /* ───────────── ③ 담보 · 월 주거비 ───────────── */
  function loanRows(c) {
    if (!c.hasAI) {
      return '<tr><th>AI 추정 감정가</th><td class="lr-none">산출 보류 — 면적·실거래를 확인한 뒤 다시 계산하세요.</td></tr>' +
        '<tr><th>담보 한도 계산</th><td class="lr-none">감정가가 나오면 LTV 60/70% 한도와 월 이자를 바로 보여 줍니다.</td></tr>' +
        '<tr><th>확인할 것</th><td>' + (c.kind === 'land' ? '지목 · 대지면적 · 용도지역(토지이음)' : '건축물대장 면적 · 같은 지번 실거래') + '</td></tr>';
    }
    var v = c.total;
    var l60 = v * 0.6, l70 = v * 0.7;
    var i60 = l60 * RATE / 100 / 12;
    var i70 = l70 * RATE / 100 / 12;
    return '<tr><th>AI 추정 감정가</th><td class="r"><b>' + won(v) + '</b></td></tr>' +
      '<tr><th>LTV 60% 예상 한도</th><td class="r">' + won(l60) + ' <span class="lr-dim">· 월 이자 ' + won(i60) + '</span></td></tr>' +
      '<tr><th>LTV 70% 예상 한도</th><td class="r">' + won(l70) + ' <span class="lr-dim">· 월 이자 ' + won(i70) + '</span></td></tr>' +
      '<tr class="total"><th>내 현금 (LTV 60% 기준)</th><td class="r">' + won(v - l60) + ' <span class="lr-dim">+ 취득세·비용 별도</span></td></tr>';
  }

  function financeHtml(c) {
    var head = '<table class="lr-t kvr"><tbody>' + loanRows(c) + '</tbody></table>' +
      '<div class="lr-assume">가정 — 연 ' + RATE + '% · 원리금이 아닌 <b>이자만</b> · 실제 한도는 은행 심사·물건·지역에 따라 달라집니다' +
      (c.kind === 'land' ? ' · 토지는 은행별로 40~50%까지 낮아질 수 있습니다' : '') + '.</div>';

    if (c.kind === 'resi') {
      var rk = rentKey(c);
      var rents = c.rents || rentCache[rk];
      var inner = rents ? rentsTableHtml(c, rents)
        : '<div class="lr-rents" data-lr-rents="1" data-addr="' + esc(c.jibunAddr) + '" data-type="' + esc((c.resi && c.resi.key) || 'apt') + '">' +
          '<div class="lr-none">전세 실거래를 불러오는 중… <span class="lr-dim">(국토부 전월세 신고 · 최근 6개월)</span></div></div>';
      return '<div class="lr-two"><div>' + head + '</div><div>' + inner + '</div></div>';
    }
    if (c.kind === 'nrg') {
      var v = c.total;
      var yieldPct = 5;
      var annual = v * yieldPct / 100, monthly = annual / 12;
      var i60 = v * 0.6 * RATE / 100 / 12;
      var t = '<table class="lr-t kvr"><tbody>' +
        '<tr><th>연 임대수익률 가정</th><td class="r"><b>' + yieldPct + '%</b> <span class="lr-dim">(상업용 참고 가정)</span></td></tr>' +
        '<tr><th>연 임대료 (추정)</th><td class="r">' + won(annual) + '</td></tr>' +
        '<tr><th>월 임대료 (추정)</th><td class="r">' + won(monthly) + '</td></tr>' +
        '<tr><th>LTV 60% 월 이자</th><td class="r">− ' + won(i60) + '</td></tr>' +
        '<tr class="total"><th>월 현금흐름 (이자 차감)</th><td class="r">' + (monthly - i60 >= 0 ? '+' : '') + won(monthly - i60) + '</td></tr>' +
        '</tbody></table>' +
        '<div class="lr-assume">임대수익률 ' + yieldPct + '%는 <b>가정값</b>입니다. 실제 임대료·공실률·관리비는 호실별 임대차계약서로 확인하세요. 취득세·보유세·수선비는 빼지 않았습니다.</div>';
      return '<div class="lr-two"><div>' + head + '</div><div>' + t + '</div></div>';
    }
    if (c.kind === 'land') {
      var bb = c.b;
      var bc = num(bb && bb.bcRat), vl = num(bb && bb.vlRat);
      var t2;
      if (!c.areaValue) {
        t2 = '<table class="lr-t kvr"><tbody>' +
          '<tr><th>대지면적</th><td class="lr-none">미확인 — 토지이음·토지대장에서 확인</td></tr>' +
          '<tr><th>건축 가능 면적</th><td>대지면적 × 건폐율(바닥) · × 용적률(연면적)</td></tr>' +
          '<tr><th>도로 접면</th><td>건축법상 도로(4m 이상) 접면 여부가 건축 가능성을 가릅니다</td></tr>' +
          '<tr class="total"><th>개발행위허가</th><td>용도지역·지구단위계획에 따라 필요 — 토지이음 확인</td></tr>' +
          '</tbody></table>' +
          '<div class="lr-assume">지번을 정확히 넣고 다시 조회하면 대지면적·지목을 반영해 건축 가능 면적까지 계산합니다.</div>';
      } else {
        t2 = '<table class="lr-t kvr"><tbody>' +
          '<tr><th>대지면적</th><td class="r">' + m2(c.areaValue) + ' (' + pyung(c.areaValue) + ')</td></tr>' +
          '<tr><th>건축 가능 바닥면적 (건폐율 기준)</th><td class="r">' + (bc ? m2(c.areaValue * bc / 100) : '—') + '</td></tr>' +
          '<tr><th>건축 가능 연면적 (용적률 기준)</th><td class="r">' + (vl ? m2(c.areaValue * vl / 100) : '—') + '</td></tr>' +
          '<tr><th>개발행위허가</th><td>용도지역·지구단위계획에 따라 필요 — 토지이음 확인</td></tr>' +
          '<tr class="total"><th>도로 접면</th><td>건축법상 도로(4m 이상) 접면 여부가 건축 가능성을 가릅니다</td></tr>' +
          '</tbody></table>' +
          '<div class="lr-assume">건폐율·용적률은 건축물대장 표제부 값입니다. 개발 전 토지이음에서 용도지역 상한과 행위제한을 다시 확인하세요.</div>';
      }
      return '<div class="lr-two"><div>' + head + '</div><div>' + t2 + '</div></div>';
    }
    return head;
  }

  function rentsTableHtml(c, r) {
    if (!r || r.ok === false) return '<div class="lr-none">전세 실거래를 찾지 못했습니다. 국토부 실거래가에서 직접 확인하세요.</div>';
    var sj = r.sameJibun && r.sameJibun.jeonse;
    var all = r.jeonse;
    var dep = sj ? sj.medianDeposit : (all ? all.medianDeposit : 0);
    var scope = sj ? '같은 지번 ' + comma(sj.count) + '건' : (all ? '같은 동 ' + comma(all.count) + '건' : '');
    if (!dep || !c.hasAI) {
      return '<table class="lr-t kvr"><tbody><tr><th>전세 실거래</th><td class="lr-none">최근 6개월 전세 신고 ' + (all && all.count ? comma(all.count) + '건 (같은 동)' : '없음') +
        (c.kind === 'resi' ? '' : '') + '</td></tr></tbody></table>' +
        '<div class="lr-assume">전세가는 국토부 실거래가에서 확인하세요.</div>';
    }
    var ratio = c.total ? dep / c.total * 100 : 0;
    var jLoan = dep * 0.8 * RATE_JEONSE / 100 / 12;
    var ownLoan = c.total * 0.6 * RATE / 100 / 12;
    var diff = ownLoan - jLoan;
    var ratioNote = ratio >= 80 ? '전세가가 매매 추정가에 가깝습니다(갭 작음).' : (ratio >= 65 ? '전세가율 보통 구간입니다.' : '전세가율이 낮아 갭이 큰 편입니다.');
    return '<table class="lr-t kvr"><tbody>' +
      '<tr><th>전세 실거래 중위</th><td class="r"><b>' + won(dep) + '</b> <span class="lr-dim">' + esc(scope) + '</span></td></tr>' +
      '<tr><th>전세가율 (AI 추정가 대비)</th><td class="r"><b>' + (Math.round(ratio * 10) / 10) + '%</b> <span class="lr-dim">' + esc(ratioNote) + '</span></td></tr>' +
      '<tr><th>전세대출 80% 월 이자</th><td class="r">' + won(jLoan) + ' <span class="lr-dim">연 ' + RATE_JEONSE + '%</span></td></tr>' +
      '<tr><th>취득 후 보유이자</th><td class="r">' + won(ownLoan) + ' <span class="lr-dim">LTV 60% · 연 ' + RATE + '%</span></td></tr>' +
      '<tr class="total"><th>월 주거비 차이</th><td class="r">' + (diff >= 0 ? '+' : '') + won(diff) + ' <span class="lr-dim">' + (diff >= 0 ? '취득이 더 듦' : '취득이 더 쌈') + '</span></td></tr>' +
      '</tbody></table>' +
      '<div class="lr-assume">전세는 돌려받는 보증금, 취득은 내 자산이 되는 차이를 뺀 단순 비교입니다. 원금 상환·취득세·보유세는 넣지 않았습니다.</div>';
  }

  /* ───────────── 경매·NPL 분석 ───────────── */
  function auctionHtml(c) {
    var d = c.d || {};
    var rows = '';
    var reg = d.registry || [];
    var malso = null;
    for (var i = 0; i < reg.length; i++) if (/말소기준/.test(String(reg[i].note || ''))) { malso = reg[i]; break; }
    var tenants = d.tenants || [];
    var assumeTenants = tenants.filter(function (t) { return t.assume === true || t.assume === 'Y'; });
    var assumeSum = assumeTenants.reduce(function (s, t) { return s + num(t.deposit); }, 0);

    rows += '<tr><th>사건번호 · 법원</th><td><b>' + esc(d.caseNo || '—') + '</b> · ' + esc(d.court || '—') + (d.kind ? ' <span class="lr-dim">' + esc(d.kind) + '</span>' : '') + '</td></tr>';
    rows += '<tr><th>말소기준권리</th><td>' + (malso ? '<b>' + esc(ymd(malso.date)) + ' ' + esc(malso.kind) + '</b>' + (malso.amount ? ' ' + wonS(malso.amount) : '') + ' <span class="lr-dim">이보다 늦은 권리는 매각으로 소멸</span>' : '<span class="lr-dim">등기부 원문에서 확인</span>') + '</td></tr>';
    rows += '<tr><th>인수 권리 (임차인)</th><td>' + (assumeTenants.length
      ? '<b class="lr-warn-t">' + assumeTenants.length + '명 · 보증금 ' + wonS(assumeSum) + ' 인수 추정</b>'
      : (tenants.length ? '<b>인수 0명</b> <span class="lr-dim">임차인 ' + tenants.length + '명 · 매각물건명세서로 재확인</span>' : '<span class="lr-dim">매각물건명세서로 확인</span>')) + '</td></tr>';
    rows += '<tr><th>청구금액 · 채권총액</th><td>' + (d.claim ? wonS(d.claim) : '—') + ' / ' + (d.debtTotal ? wonS(d.debtTotal) : '—') + '</td></tr>';

    var low = num(d.low), appr = num(d.appraisal);
    var saleP = c.hasAI ? c.total : (appr ? appr * 0.9 : 0);
    var est = '';
    if (low && saleP) {
      var acq = low * 0.046 + 5000000;
      var interest = low * 0.6 * RATE / 100 * MONTHS / 12;
      var saleCost = saleP * 0.005;
      var profit = saleP - saleCost - low - acq - interest;
      var cash = low + acq - low * 0.6;
      var roi = cash ? profit / cash * 100 : 0;
      var margin = marginBid(saleP, low);
      rows += '<tr><th>예상 매도가 (AI 추정)</th><td class="r">' + won(saleP) + ' <span class="lr-dim">추정가 기준 · 실제 낙찰·매도가 아님</span></td></tr>';
      rows += '<tr><th>예상 순이익 · 수익률</th><td class="r"><b class="' + (profit >= 0 ? 'lr-ok-t' : 'lr-warn-t') + '">' + (profit >= 0 ? '+' : '') + won(profit) + '</b> · ' + (Math.round(roi * 10) / 10) + '% <span class="lr-dim">내 현금 ' + wonS(cash) + '</span></td></tr>';
      rows += '<tr class="total"><th>마지노선 입찰가</th><td class="r"><b>' + (margin > 0 ? won(margin) : '최저가에서도 목표 미달') + '</b> <span class="lr-dim">목표 수익률 ' + TARGET_ROI + '% 기준</span></td></tr>';
      est = '<div class="lr-assume">가정 — 매도가 ' + (c.hasAI ? 'AI 추정가' : '감정가 90%') + ' · 취득세 등 4.6% · 명도비 500만원 · 보유 ' + MONTHS + '개월 · 연 ' + RATE + '% · 매도비 0.5%. 실제 비용·기간에 따라 달라집니다.</div>';
    }
    if (num(d.claim) || num(d.debtTotal)) {
      var claim = num(d.claim) || num(d.debtTotal);
      var recover = Math.min(claim, saleP || claim);
      var buyMax = recover / (1 + TARGET_ROI / 100);
      rows += '<tr><th>NPL 채권 매입가 참고</th><td class="r">' + won(buyMax) + ' <span class="lr-dim">회수 예상 ' + wonS(recover) + ' ÷ (1+' + TARGET_ROI + '%)</span></td></tr>';
    }
    return '<table class="lr-t kvr"><tbody>' + rows + '</tbody></table>' + est +
      '<div class="lr-assume">말소기준·인수 권리는 경매마당 공고 요약입니다. <b>발급용 등기부와 매각물건명세서</b>로 최종 확인하세요. NPL 채권 매입가는 선순위 배당·경매비용을 반영하지 않은 단순 참고값입니다.</div>';
  }

  function roiAt(bid, saleP) {
    var acq = bid * 0.046 + 5000000;
    var interest = bid * 0.6 * RATE / 100 * MONTHS / 12;
    var profit = saleP - saleP * 0.005 - bid - acq - interest;
    var cash = bid + acq - bid * 0.6;
    return cash ? profit / cash * 100 : 0;
  }
  function marginBid(saleP, low) {
    var lo = low || saleP * 0.3, hi = saleP * 1.05;
    if (roiAt(lo, saleP) < TARGET_ROI) return 0;
    if (roiAt(hi, saleP) >= TARGET_ROI) return hi;
    for (var i = 0; i < 50; i++) {
      var mid = (lo + hi) / 2;
      if (roiAt(mid, saleP) >= TARGET_ROI) lo = mid; else hi = mid;
    }
    return Math.round(lo / 10000) * 10000;
  }

  /* ───────────── ④ 원문 · 임장 체크 ───────────── */
  var LINKS = [
    { n: '인터넷등기소', u: 'https://www.iros.go.kr/', d: '등기부·말소기준권리' },
    { n: '토지이음', u: 'https://www.eum.go.kr/', d: '용도지역·공시지가' },
    { n: '대법원 경매정보', u: 'https://www.courtauction.go.kr/', d: '사건·기일·공고문' },
    { n: '국토부 실거래가', u: 'https://rt.molit.go.kr/', d: '매매·전월세 신고가' }
  ];
  function linksHtml() {
    return '<div class="lr-lks">' + LINKS.map(function (l) {
      return '<a class="lr-lk" href="' + l.u + '" target="_blank" rel="noopener"><b>' + l.n + '</b><span>' + l.d + '</span><em>↗</em></a>';
    }).join('') + '</div>';
  }
  function fieldChecks(c) {
    if (c.kind === 'resi') return [
      '실제 사는 사람(점유자)·전입세대, 보증금을 돌려줘야 하는지',
      '누수·곰팡이·결로·소음·층간 진동, 화장실·주방 상태',
      '관리비 체납·장기수선충당금, 주차 대수와 주차 난이도',
      '같은 단지 다른 매물 호가와 최근 3개월 거래',
      '학군·교통·생활편의 — 같은 평형의 거래 속도'
    ];
    if (c.kind === 'nrg') return [
      '호실별 임차인·보증금·월세·관리비, 인수되는 권리',
      '공실 호실 수와 임대 기간, 주요 임차인의 잔여 계약',
      '소방·전기·가스·엘리베이터·냉난방 설비 상태',
      '위반건축물·용도변경 이력, 주차 대수',
      '상권 변화·유동인구·주변 공실률'
    ];
    if (c.kind === 'land') return [
      '지목과 실제 이용 상태 (대·전·답·임야)',
      '도로 접면 폭(4m 이상), 맹지·가구사이 토지 여부',
      '경사·배수·성토 필요 여부, 지하 매설물',
      '용도지역·지구단위계획·개발행위허가 필요 여부',
      '주변 토지 실거래와 공시지가 추이'
    ];
    if (c.kind === 'npl') return [
      '채권 원금·이자·비용, 채권최고액과 실제 권리가액',
      '담보 물건의 선순위 근저당·임차인·유치권',
      '경매 진행 상황과 예상 배당일',
      '회수 예상액에서 경매비용·당해세 차감',
      '매입가·목표 수익률 대조'
    ];
    return [
      '발급용 등기부와 매각물건명세서로 말소기준·인수 권리 재확인',
      '임차인·점유자 현황, 명도 소요 기간과 비용',
      '체납 관리비·공과금, 선순위 권리',
      '현장 출입 가능 여부, 내부 상태(사진·영상)',
      '주변 중개소 급매 호가 2곳 이상'
    ];
  }

  /* ───────────── 리포트 조립 ───────────── */
  /* 같은 지번 중위 거래액을 그대로 쓴 경우(면적 곱과 차이) — 산출 근거를 정직하게 보충 */
  function totalNote(c) {
    if (!c.hasAI || c.ap.method !== 'resi' || !c.resi || c.resi.level !== 'jibun') return '';
    var med = num(c.resi.stat && c.resi.stat.median);
    var calc = (c.perPyeong && c.areaValue) ? Math.round(c.perPyeong * (c.areaValue / PYEONG) / 10000) * 10000 : 0;
    if (!med || !calc) return '';
    if (Math.abs(med - calc) / med < 0.05) return '';
    return '※ 같은 지번 최근 거래의 <b>중위 거래액 ' + won(med) + '</b>을 우선 적용했습니다 (평당가 × 면적 계산값 ' + won(calc) + ').';
  }

  function html(j, opt) {
    opt = opt || {};
    if (!j || j.ok !== true) return '';
    ensureCss(); bind();
    var c = ctxOf(j, opt);
    var t = c.t, b = c.b, ap = c.ap;

    var key = String(c.addr);
    try { (global.__LLANO_BY_ADDR = global.__LLANO_BY_ADDR || {})[key] = j; } catch (e0) { /* 무시 */ }

    var repId = 'LR-' + String((j.resolved && j.resolved.bdMgtSn) || String(c.jibunAddr).replace(/\s/g, '')).slice(-8) + '-' + String(j.fetchedAt || '').slice(0, 10).replace(/-/g, '');
    var meta = KIND_META[c.kind] || KIND_META.resi;
    var kindLabel = meta.label + (c.kind === 'land' && !c.b ? ' · 대장 미확인' : '');
    var badgeVal = c.hasAI ? perPyeongTxt(c.perPyeong) : '산출 보류';
    var badgeSub = c.hasAI ? 'AI 추정 평당가' : '면적·실거래 부족';
    if (c.kind === 'auction' && c.d && num(c.d.low) && c.hasAI) {
      badgeVal = '-' + Math.max(0, Math.round((1 - num(c.d.low) / c.total) * 100)) + '%';
      badgeSub = '최저가 vs AI 추정';
    }

    /* 머리글 */
    var head = '<div class="lr-head">' +
        '<div class="lr-head-l">' +
          '<div class="lr-brand">' + logoSvg(30) + '<span>Property Research Report</span></div>' +
          '<h2>LLANO 리서치 리포트 <em class="lr-kind">' + kindLabel + '</em></h2>' +
          '<div class="lr-addr">' + esc(c.roadAddr || c.jibunAddr) + (c.roadAddr && c.jibunAddr ? ' · <em>' + esc(c.jibunAddr) + '</em>' : '') + '</div>' +
          '<div class="lr-addr2">AI 추정 감정가 · ' + meta.label + ' 실거래 · 담보 한도 · 임장 체크 · ' + esc(atTxt(j.fetchedAt)) + ' 조회</div>' +
        '</div>' +
        '<div class="lr-stamp' + (c.hasAI ? '' : ' lr-stamp-x') + '"><b>' + esc(badgeVal) + '</b><span>' + badgeSub + '</span>' + (c.hasAI ? '<i>신뢰도 ' + esc(c.conf) + '</i>' : '') + '</div>' +
      '</div>' +
      '<div class="lr-meta"><span>REPORT ' + esc(repId) + ' · AS OF ' + esc(String(j.fetchedAt || '').slice(0, 10)) + '</span>' +
        '<span class="lr-srcs"><i>국토부 실거래가</i><i>건축물대장</i><i>경매마당</i><i>자체 모델</i></span></div>';

    /* 인쇄 버튼 */
    var printBtn = opt.noPrint ? '' : '<div class="lr-actions">' +
      '<button type="button" class="lr-print" data-lr-print="1">🖨️ 리서치 리포트 PDF 인쇄 / 저장</button>' +
      '<button type="button" class="lr-print lr-print2" data-lr-print="2">📄 1장 요약</button></div>';

    /* 노란 확인 포인트 */
    var warns = warnItems(c);
    var warnBox = '<div class="lr-warn"><div class="lr-warn-h">⚠ 매수·임장 전 확인 포인트 <em>' + meta.en + '</em></div>' +
      warns.map(function (w) { return '<div class="lr-warn-r"><b>' + w[0] + '</b><span>' + w[1] + '</span></div>'; }).join('') +
      '<div class="lr-map">' +
        '<a class="lr-brk" href="' + brokerUrl(c.jibunAddr || c.roadAddr, 'kakao') + '" target="_blank" rel="noopener">🗺️ 주변 중개소 위치·전화(카카오맵)</a>' +
        '<a class="lr-brk" href="' + brokerUrl(c.jibunAddr || c.roadAddr, 'naver') + '" target="_blank" rel="noopener">🏢 네이버 부동산 중개소</a>' +
      '</div></div>';

    /* 연초록 AI 요약 */
    var sumBox = '';
    if (c.hasAI) {
      var rng = (ap.range && ap.range.min && ap.range.max)
        ? '참고범위 <b>' + wonS(ap.range.min) + ' ~ ' + wonS(ap.range.max) + '</b>' : '';
      var same = ap.sample && ap.sample.sameJibun ? ap.sample.sameJibun : 0;
      var cntAll = ap.sample && ap.sample.count ? ap.sample.count : 0;
      sumBox = '<div class="lr-sum">' +
          '<div class="lr-sum-h">🤖 LLANO AI 추정 감정가 · 한눈에 보기 <em>자체 모델</em></div>' +
          '<div class="lr-sum-v">' + won(c.total) + '<em>평당 ' + perPyeongTxt(c.perPyeong) + '</em></div>' +
          '<div class="lr-sum-r">' + rng + (rng ? ' <span class="lr-dim">(평당 25~75%)</span>' : '') + '</div>' +
          '<div class="lr-sum-b"><b>산출 근거</b> ' + esc(ap.basis || '') + '</div>' +
          '<div class="lr-sum-m">표본 <b>' + comma(cntAll) + '건</b>' + (same ? ' (같은 지번 ' + same + '건)' : '') +
            ' · 신뢰도 <b>' + esc(c.conf) + '</b> · 적용면적 <b>' + m2(c.areaValue) + '</b>' + (c.areaLabel ? ' (' + esc(c.areaLabel) + ')' : '') + '</div>' +
          (c.conf === '하' ? '<div class="lr-sum-n">' + esc(ap.confidenceNote || '') + '</div>' : '') +
          (totalNote(c) ? '<div class="lr-sum-n">' + totalNote(c) + '</div>' : '') +
        '</div>';
    } else {
      sumBox = '<div class="lr-sum lr-sum-x">' +
          '<div class="lr-sum-h">🤖 LLANO AI 추정 감정가 · 산출 보류</div>' +
          '<div class="lr-sum-b">' + esc(ap.basis || '면적·실거래 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
          (ap.perPyeong ? '<div class="lr-sum-m">같은 동 참고 평당 <b>' + perPyeongTxt(ap.perPyeong) + '</b> · 면적이 확인되면 바로 계산됩니다.</div>' : '') +
        '</div>';
    }

    /* 체크리스트 */
    var checks = checklist(c);
    var mustBox = '<div class="lr-must"><div class="lr-must-h">✅ 의뢰인 필수 체크리스트 <em><span class="lr-must-n">0</span>/4 확인</em></div>' +
      checks.map(function (x, i) {
        return '<label class="lr-must-l"><input type="checkbox"><span>' + '①②③④'.charAt(i) + ' <b>' + esc(x[0]) + '</b> — ' + esc(x[1]) + '</span></label>';
      }).join('') + '</div>';

    /* ① 물건 기본내역 */
    var s1 = secHead(1, '물건 기본내역', 'Property') + kvTable(baseRows(c));

    /* ② AI 감정가 · 실거래 · 주변 시세 */
    var s2 = secHead(2, 'AI 추정 감정가 · 실거래가 · 주변 시세 근거', 'Valuation');
    if (c.hasAI) {
      s2 += '<div class="lr-ai"><div class="lr-ai-row">' +
        '<div><span>평당 추정가</span><b>' + perPyeongTxt(c.perPyeong) + '</b></div>' +
        '<div><span>적용 면적</span><b>' + m2(c.areaValue) + '</b><small>' + esc(c.areaLabel || '면적') + '</small></div>' +
        '<div><span>표본</span><b>' + comma((ap.sample && ap.sample.count) || 0) + '건' + (ap.sample && ap.sample.sameJibun ? ' <em class="lr-same">같은 지번 ' + ap.sample.sameJibun + '</em>' : '') + '</b></div>' +
        '<div><span>신뢰도</span><b class="lr-c-' + esc(c.conf) + '">' + esc(c.conf) + '</b></div>' +
        '</div><div class="lr-ai-b">' + esc(ap.basis || '') + '</div>' +
        '<div class="lr-ai-n">' + esc(ap.confidenceNote || '') + ' ' + esc(ap.note || '') + '</div></div>';
    } else {
      s2 += '<div class="lr-ai lr-ai-x"><div class="lr-ai-b">' + esc(ap.basis || '실거래·면적 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
        (ap.perPyeong ? '<div class="lr-ai-b">같은 동 참고 평당 <b>' + perPyeongTxt(ap.perPyeong) + '</b></div>' : '') +
        '<div class="lr-ai-n">' + esc(ap.confidenceNote || '') + '</div></div>';
    }
    if (!opt.brief) {
      s2 += '<div class="lr-cap">국토교통부 실거래(최근 6개월) · 같은 지번 우선, 없으면 같은 동</div>' + tradesTable(c);
      s2 += recentTable(c);
      s2 += rangeCards(c);
      s2 += landBlock(c);
    }

    /* ③④⑤ … */
    var sections = [s1, s2];
    var n = 3;
    if (c.kind === 'auction' || c.kind === 'npl') {
      sections.push(secHead(n++, '경매 · NPL 분석', 'Auction · NPL') + auctionHtml(c));
    }
    if (!opt.brief) {
      sections.push(secHead(n++, c.kind === 'resi' ? '담보 한도 · 월 주거비 비교' : (c.kind === 'nrg' ? '담보 한도 · 수익성 참고' : (c.kind === 'land' ? '담보 한도 · 개발 체크' : '담보 한도 · 보유이자')), 'Finance') + financeHtml(c));
      sections.push(secHead(n++, '원문 바로가기 · 임장 전 체크리스트', 'Sources') + linksHtml() +
        '<div class="lr-sub">임장에서 볼 것 <span>' + meta.label + '</span></div>' +
        '<ul class="lr-fl">' + fieldChecks(c).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
    }

    var foot = '<div class="lr-foot">※ AI 추정 감정가는 국토부 실거래·건축물대장 공개자료를 결합한 <b>추정치</b>이며 감정평가사 감정가·실제 거래 가능가가 아닙니다. 같은 주소라도 계산 기준에 따라 값이 달라집니다. ' +
      'LLANO Discovery · <b>llano.co.kr</b> · 문의 <b>llanodiscovery@naver.com</b>' +
      (c.kind === 'auction' || c.kind === 'npl' ? ' · 출처: 법원 매각공고(경매마당) · 등기부 · 국토부 실거래가' : ' · 출처: 국토교통부 실거래가 · 건축물대장(건축HUB)') + '</div>';

    if (!opt.noPrint) setTimeout(function () { try { hydrateRents(document); } catch (eR) { /* 무시 */ } }, 0);
    return '<div class="lr-card" data-lr-card="1" data-lr-key="' + esc(key) + '" data-lr-kind="' + esc(c.kind) + '">' +
      head + printBtn + warnBox + sumBox + mustBox +
      sections.map(function (s) { return '<section class="lr-s">' + s + '</section>'; }).join('') +
      (opt.brief ? '<div class="lr-assume">※ 실거래 전체·담보 한도·원문 링크는 <b>풀 리포트(🖨️ 리서치 리포트 PDF)</b>에 있습니다.</div>' : '') +
      foot + '</div>';
  }

  /* ───────────── 실거래 요약(기존 호출부 호환) ───────────── */
  function tradesHtml(j) {
    if (!j || j.ok !== true) return '';
    var t = j.trades || {};
    var land = t.land, nrg = t.nrg;
    if ((!land || !land.ok) && (!nrg || !nrg.ok)) return '';
    var rows = [];
    if (land && land.ok) {
      rows.push('<tr><th>토지</th><td>같은 동 ' + comma(land.count) + '건</td><td class="r">' + perPyeongTxt(land.perPyeong) + '</td><td>' +
        (land.byJong || []).slice(0, 2).map(function (x) { return esc(x.name) + ' ' + esc(perPyeongTxt(x.perPyeong)); }).join(' · ') + '</td></tr>');
    }
    if (nrg && nrg.ok) {
      rows.push('<tr><th>상업·업무용</th><td>같은 동 ' + comma(nrg.count) + '건</td><td class="r">' + perPyeongTxt(nrg.perPyeong) + '</td><td>' +
        (nrg.byJong || []).slice(0, 2).map(function (x) { return esc(x.name) + ' ' + esc(perPyeongTxt(x.perPyeong)); }).join(' · ') + '</td></tr>');
    }
    return '<div class="lr-lite-card"><div class="lr-sec"><b>🧱 토지·상업 실거래</b><span>국토교통부 토지·상업업무용 매매(최근 6개월)</span></div>' +
      '<table class="lr-t"><thead><tr><th>구분</th><th>표본</th><th class="r">중위 평당</th><th>지목·용도별</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  /* ───────────── 스타일 ───────────── */
  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var css = document.createElement('style');
    css.id = CSS_ID;
    css.textContent = [
      '.lr-card{--lr-ink:#16202A;--lr-navy:#081320;--lr-green:#237F38;--lr-line:#E2E8F0;--lr-line2:#DDE3EA;--lr-muted:#475569;--lr-faint:#64748B;--lr-ok:#1C7A52;--lr-red:#A83226;border:1px solid var(--lr-line2);border-radius:0;background:#fff;padding:18px 20px 14px;margin:12px 0;box-shadow:0 1px 2px rgba(8,19,32,.04);font-family:Pretendard,"Noto Sans KR","Malgun Gothic",system-ui,sans-serif;color:var(--lr-ink);font-size:13px;line-height:1.55}',
      '.lr-card *{box-sizing:border-box}',
      '.lr-logo .w{fill:#166534}.lr-logo .r{stroke:#166534;fill:none}.lr-logo .s{fill:#1E293B}',
      '.lr-dim{color:var(--lr-faint);font-weight:600}',
      '.lr-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;border-bottom:2px solid var(--lr-navy);padding-bottom:12px}',
      '.lr-head-l{min-width:0}',
      '.lr-brand{display:flex;align-items:center;gap:11px;margin-bottom:8px}',
      '.lr-brand .lr-logo{height:30px;width:auto;display:block;flex:0 0 auto}',
      '.lr-brand span{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:8.5px;letter-spacing:.16em;color:var(--lr-faint);font-weight:700;text-transform:uppercase;padding-left:11px;border-left:1px solid var(--lr-line2)}',
      '.lr-head h2{font-size:21px;line-height:1.28;letter-spacing:-.04em;font-weight:800;margin:0 0 3px;color:var(--lr-navy)}',
      '.lr-kind{display:inline-block;font-style:normal;font-size:11px;font-weight:800;color:#166534;background:#EAF5EC;border:1px solid #CBE3D1;border-radius:2px;padding:2px 7px;margin-left:6px;vertical-align:middle;letter-spacing:-.02em}',
      '.lr-addr{font-size:12.5px;color:var(--lr-muted);font-variant-numeric:tabular-nums;line-height:1.5;word-break:keep-all}',
      '.lr-addr em{font-style:normal;color:var(--lr-faint)}',
      '.lr-addr2{font-size:11.5px;color:var(--lr-faint);margin-top:2px}',
      '.lr-stamp{flex:0 0 auto;border:1px solid #CFE2D5;background:#FAFBF6;padding:8px 12px;text-align:center;min-width:112px;align-self:flex-start}',
      '.lr-stamp b{display:block;font-size:15px;color:var(--lr-green);letter-spacing:-.03em;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.lr-stamp span{display:block;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;color:#4C7D5B;letter-spacing:.06em;margin-top:1px}',
      '.lr-stamp i{display:block;font-style:normal;font-size:9px;color:#4C7D5B;margin-top:2px;font-weight:700}',
      '.lr-stamp-x b{font-size:12.5px;color:var(--lr-faint)}',
      '.lr-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.06em;color:var(--lr-faint);padding:7px 0 0}',
      '.lr-srcs{display:flex;gap:4px;flex-wrap:wrap}',
      '.lr-srcs i{font-style:normal;display:inline-block;padding:1px 6px;border:1px solid var(--lr-line2);background:#F5F7FA;border-radius:2px;font-size:8px;color:#5A6D7E;letter-spacing:.02em}',
      '.lr-actions{margin:10px 0 2px;text-align:right;display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}',
      '.lr-print{background:var(--lr-navy);color:#fff;border:0;border-radius:2px;padding:9px 14px;font-size:12.5px;font-weight:800;cursor:pointer}',
      '.lr-print:hover{background:#163C66}',
      '.lr-print2{background:#fff;color:var(--lr-navy);border:1px solid var(--lr-line2)}',
      '.lr-print2:hover{background:#F1F5F9}',
      /* 노란 박스 */
      '.lr-warn{border:1.5px solid #D7A22A;border-radius:6px;background:#FFFCF2;padding:11px 13px;margin-top:12px}',
      '.lr-warn-h{font-size:12.5px;font-weight:900;color:#7A4A00;margin-bottom:5px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
      '.lr-warn-h em{font-style:normal;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.1em;color:#A16207;font-weight:700;text-transform:uppercase}',
      '.lr-warn-r{display:flex;gap:7px;font-size:12px;color:#4A3A18;line-height:1.55;margin-top:4px}',
      '.lr-warn-r b{flex:0 0 auto;font-weight:800;color:#7A4A00}',
      '.lr-warn-r span{min-width:0;word-break:keep-all;overflow-wrap:break-word}',
      '.lr-map{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}',
      '.lr-brk{display:inline-flex;align-items:center;gap:4px;background:#fff;border:1.5px solid #D7A22A;border-radius:3px;padding:6px 10px;font-size:11.5px;font-weight:800;color:#7A4A00;text-decoration:none;white-space:nowrap}',
      '.lr-brk:hover{background:#FFF3D6}',
      /* 연초록 요약 */
      '.lr-sum{border:1.5px solid #2F8F45;border-radius:6px;background:#F4FAF5;padding:12px 14px;margin-top:12px}',
      '.lr-sum-h{font-size:12.5px;font-weight:800;color:#1F5B33;display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
      '.lr-sum-h em{font-style:normal;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.08em;color:#4C7D5B;font-weight:700}',
      '.lr-sum-v{font-size:24px;font-weight:800;letter-spacing:-.045em;color:#0F2A1C;margin:3px 0 2px;font-variant-numeric:tabular-nums}',
      '.lr-sum-v em{font-style:normal;font-size:12.5px;font-weight:800;color:#2F6B45;margin-left:8px;letter-spacing:-.02em}',
      '.lr-sum-r{font-size:12px;color:#33523D;font-variant-numeric:tabular-nums}',
      '.lr-sum-b{font-size:11.5px;color:#33523D;line-height:1.55;margin-top:3px;word-break:keep-all}',
      '.lr-sum-m{font-size:11.5px;color:#33523D;line-height:1.6;font-variant-numeric:tabular-nums;margin-top:3px;border-top:1px dashed #CFE2D5;padding-top:5px}',
      '.lr-sum-m b{color:#0F2A1C}',
      '.lr-sum-n{font-size:10.5px;color:#4C7D5B;margin-top:3px;line-height:1.5}',
      '.lr-sum-x{border-color:#CBD5E1;background:#FAFAF9}.lr-sum-x .lr-sum-h{color:#475569}',
      /* 체크리스트 */
      '.lr-must{border:1px solid #E2E8F0;border-left:3px solid var(--lr-navy);background:#FBFCFD;padding:10px 12px;margin-top:12px}',
      '.lr-must-h{font-size:12.5px;font-weight:900;color:var(--lr-navy);margin-bottom:4px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
      '.lr-must-h em{font-style:normal;font-size:10.5px;color:var(--lr-faint);font-weight:700}',
      '.lr-must-l{display:flex;gap:7px;align-items:flex-start;font-size:12px;color:#334155;line-height:1.5;margin-top:4px;cursor:pointer}',
      '.lr-must-l input{flex:0 0 auto;margin:2px 0 0;width:13px;height:13px;accent-color:#237F38}',
      '.lr-must-l span{min-width:0;word-break:keep-all;overflow-wrap:break-word}',
      '.lr-must-l b{color:#0F172A}',
      '.lr-must.done{border-left-color:#237F38;background:#F4FAF5}',
      /* 섹션 */
      '.lr-s{margin-top:2px}',
      '.lr-sec{display:flex;align-items:center;gap:8px;margin:16px 0 7px;padding-bottom:5px;border-bottom:1px solid var(--lr-navy)}',
      '.lr-sec .lr-n{flex:0 0 auto;width:17px;height:17px;background:var(--lr-navy);color:#fff;font-family:ui-monospace,Menlo,monospace;font-size:11px;font-weight:700;display:grid;place-items:center;border-radius:2px;line-height:1}',
      '.lr-sec h3{font-size:13px;font-weight:800;letter-spacing:-.02em;margin:0;color:var(--lr-navy);min-width:0}',
      '.lr-sec em{font-style:normal;margin-left:auto;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.1em;color:var(--lr-faint);text-transform:uppercase;white-space:nowrap}',
      '.lr-cap{font-size:11px;color:var(--lr-faint);margin:8px 0 5px;line-height:1.5}',
      '.lr-sub{font-size:11.5px;font-weight:800;color:#334155;margin:9px 0 4px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
      '.lr-sub span{font-family:ui-monospace,Menlo,monospace;font-size:8.5px;font-weight:700;color:var(--lr-faint);letter-spacing:.06em}',
      /* AI 상세 */
      '.lr-ai{border:1px solid var(--lr-line2);background:#F7F9FB;padding:10px 12px}',
      '.lr-ai-x{background:#FAFAF9}',
      '.lr-ai-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--lr-line2);border:1px solid var(--lr-line2)}',
      '.lr-ai-row>div{background:#fff;padding:7px 9px;min-width:0}',
      '.lr-ai-row span{display:block;font-family:ui-monospace,Menlo,monospace;font-size:9.5px;letter-spacing:.06em;color:var(--lr-faint);text-transform:uppercase}',
      '.lr-ai-row b{display:block;font-size:14px;font-weight:800;letter-spacing:-.03em;margin-top:2px;font-variant-numeric:tabular-nums;word-break:keep-all}',
      '.lr-ai-row small{display:block;font-size:10px;color:var(--lr-faint);margin-top:1px}',
      '.lr-same{font-style:normal;font-size:9.5px;font-weight:700;color:#4C7D5B;margin-left:3px}',
      '.lr-ai-row b.lr-c-상{color:var(--lr-ok)}.lr-ai-row b.lr-c-중{color:#B45309}.lr-ai-row b.lr-c-하{color:var(--lr-red)}',
      '.lr-ai-b{font-size:11.5px;color:#334155;font-weight:600;margin-top:7px;line-height:1.55;word-break:keep-all}',
      '.lr-ai-n{font-size:10.5px;color:var(--lr-faint);margin-top:4px;line-height:1.5;word-break:keep-all}',
      /* 표 */
      'table.lr-t{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;font-variant-numeric:tabular-nums}',
      'table.lr-t th,table.lr-t td{border:1px solid var(--lr-line);padding:5px 7px;text-align:left;vertical-align:middle;word-break:keep-all;overflow-wrap:break-word}',
      'table.lr-t thead th{background:#F1F5F9;color:#334155;font-weight:800;font-size:10.5px}',
      'table.lr-t tbody th{background:#F8FAFC;color:var(--lr-navy);font-weight:800;font-size:11.5px}',
      'table.lr-t td.r,table.lr-t th.r{text-align:right}',
      'table.lr-t tr.total th,table.lr-t tr.total td{background:#F4F8F3;font-weight:800}',
      'table.lr-t td.lr-none{color:var(--lr-faint);font-weight:600}',
      'table.lr-t.kvr th{width:132px}',
      'table.lr-t.kvr td{white-space:normal}',
      'table.lr-tr th:nth-child(1){width:19%}table.lr-tr th:nth-child(2){width:21%}table.lr-tr th:nth-child(3){width:17%}table.lr-tr th:nth-child(4){width:18%}table.lr-tr th:nth-child(5){width:15%}table.lr-tr th:nth-child(6){width:10%}',
      'table.lr-rt th:nth-child(1){width:18%}table.lr-rt th:nth-child(2){width:42%}table.lr-rt th:nth-child(3){width:13%}table.lr-rt th:nth-child(4){width:9%}table.lr-rt th:nth-child(5){width:18%}',
      '.lr-rng3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--lr-line2);border:1px solid var(--lr-line2);margin-top:8px}',
      '.lr-rng3>div{background:#fff;padding:8px 10px;min-width:0}',
      '.lr-rng3 span{display:block;font-family:ui-monospace,Menlo,monospace;font-size:9px;letter-spacing:.08em;color:var(--lr-faint);text-transform:uppercase}',
      '.lr-rng3 b{display:block;font-size:14px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.lr-rng3 em{display:block;font-style:normal;font-size:9px;color:var(--lr-faint)}',
      '.lr-rng3 .mid{background:#F7FBF7}.lr-rng3 .mid b{color:#166534}',
      '.lr-rng3 .lr-rng-cap{grid-column:1/-1;background:#F8FAFC;font-size:10.5px;color:var(--lr-faint);padding:5px 10px}',
      '.lr-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}',
      '.lr-land{display:grid;grid-template-columns:96px minmax(0,1fr) auto;align-items:center;gap:10px;border:1px solid #D6E7DA;background:#FAFBF6;padding:9px 11px;margin-top:9px;font-size:11.5px;color:#3D5643;line-height:1.55}',
      '.lr-land-k{font-family:ui-monospace,Menlo,monospace;font-size:10px;letter-spacing:.1em;color:var(--lr-green);font-weight:700}',
      '.lr-land-v{min-width:0;word-break:keep-all}',
      '.lr-land-v b{color:#1F3A2A}',
      '.lr-land-b{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}',
      '.lr-land-b a{display:inline-flex;align-items:center;gap:4px;background:#fff;border:1px solid #BBD8C4;border-radius:2px;padding:5px 8px;font-size:11.5px;font-weight:800;color:#2F4636;white-space:nowrap;text-decoration:none}',
      '.lr-land-b a:hover{background:#EFF6F0}',
      '.lr-assume{font-size:10.5px;color:var(--lr-faint);line-height:1.55;margin-top:5px;word-break:keep-all}',
      '.lr-ok-t{color:var(--lr-ok)}.lr-warn-t{color:var(--lr-red)}',
      '.lr-lks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px}',
      '.lr-lk{display:block;border:1px solid var(--lr-line2);border-radius:3px;padding:8px 9px;text-decoration:none;background:#fff;min-width:0;position:relative}',
      '.lr-lk:hover{background:#F8FAFC;border-color:#94A3B8}',
      '.lr-lk b{display:block;font-size:11.5px;font-weight:800;color:var(--lr-navy);word-break:keep-all}',
      '.lr-lk span{display:block;font-size:10px;color:var(--lr-faint);margin-top:2px;word-break:keep-all}',
      '.lr-lk em{position:absolute;right:7px;top:6px;font-style:normal;font-size:11px;color:#94A3B8}',
      '.lr-fl{margin:4px 0 0;padding-left:17px;font-size:11.5px;color:#334155;line-height:1.65;list-style:disc outside}',
      '.lr-fl li{margin-top:2px;word-break:keep-all;list-style:disc outside}',
      '.lr-foot{margin-top:14px;padding-top:10px;border-top:1px solid var(--lr-line);font-size:10.5px;color:var(--lr-faint);line-height:1.6}',
      '.lr-lite-card{border:1px solid var(--lr-line);background:#fff;padding:10px 12px;margin:10px 0}',
      '@media(max-width:620px){.lr-card{padding:14px 13px 10px}.lr-head{flex-direction:column;gap:8px}.lr-stamp{align-self:flex-start}.lr-ai-row{grid-template-columns:1fr 1fr}.lr-land{grid-template-columns:1fr;align-items:start}.lr-land-b{justify-content:flex-start}.lr-sum-v{font-size:21px}.lr-head h2{font-size:19px}.lr-two{grid-template-columns:1fr}.lr-lks{grid-template-columns:1fr 1fr}.lr-rng3 b{font-size:12px}}',
      '@media(max-width:620px){table.lr-t{font-size:10px}table.lr-t th,table.lr-t td{padding:4px 4px}table.lr-tr th:nth-child(5),table.lr-tr td:nth-child(5),table.lr-tr th:nth-child(6),table.lr-tr td:nth-child(6){display:none}table.lr-tr th:nth-child(1){width:24%}table.lr-tr th:nth-child(2){width:30%}table.lr-tr th:nth-child(3){width:22%}table.lr-tr th:nth-child(4){width:24%}table.lr-rt th:nth-child(1){width:22%}table.lr-rt th:nth-child(2){width:40%}table.lr-rt th:nth-child(3){width:14%}table.lr-rt th:nth-child(5){width:24%}table.lr-t.kvr th{width:38%}}',
      /* ── A4 인쇄 : 2~3쪽, 표·박스 쪼개짐 없이 ── */
      '#llano-rpt-print{display:none}',
      '@media print{',
      '@page{size:A4 portrait;margin:11mm 12mm}',
      'html.lr-printmode body>*{display:none!important}',
      'html.lr-printmode body>#llano-rpt-print{display:block!important}',
      'html.lr-printmode body{background:#fff!important;margin:0!important;padding:0!important}',
      'html.lr-printmode #llano-rpt-print .lr-card{border:0;box-shadow:none;margin:0;padding:0;font-size:10.5px;line-height:1.45}',
      'html.lr-printmode #llano-rpt-print .lr-actions,html.lr-printmode #llano-rpt-print .lr-dambo-w{display:none!important}',
      'html.lr-printmode #llano-rpt-print .lr-must{padding:7px 10px;margin-top:7px}',
      'html.lr-printmode #llano-rpt-print .lr-must-h{font-size:9.6px;margin-bottom:2px}',
      'html.lr-printmode #llano-rpt-print .lr-must-l{font-size:9.2px;margin-top:1.5px;line-height:1.4}',
      'html.lr-printmode #llano-rpt-print .lr-must-l input{width:9px;height:9px;margin-top:1px}',
      'html.lr-printmode #llano-rpt-print .lr-head{padding-bottom:8px}',
      'html.lr-printmode #llano-rpt-print .lr-head h2{font-size:17px;margin-bottom:2px}',
      'html.lr-printmode #llano-rpt-print .lr-brand{margin-bottom:4px}',
      'html.lr-printmode #llano-rpt-print .lr-brand .lr-logo{height:24px}',
      'html.lr-printmode #llano-rpt-print .lr-addr{font-size:10.5px}',
      'html.lr-printmode #llano-rpt-print .lr-addr2{font-size:9px}',
      'html.lr-printmode #llano-rpt-print .lr-stamp{padding:6px 9px;min-width:0}',
      'html.lr-printmode #llano-rpt-print .lr-stamp b{font-size:12px}',
      'html.lr-printmode #llano-rpt-print .lr-warn{padding:8px 10px;margin-top:8px}',
      'html.lr-printmode #llano-rpt-print .lr-warn-r{font-size:9.4px;margin-top:2px}',
      'html.lr-printmode #llano-rpt-print .lr-brk{padding:4px 7px;font-size:9px}',
      'html.lr-printmode #llano-rpt-print .lr-sum{padding:8px 11px;margin-top:8px}',
      'html.lr-printmode #llano-rpt-print .lr-sum-v{font-size:17px;margin:2px 0 1px}',
      'html.lr-printmode #llano-rpt-print .lr-sum-v em{font-size:10px}',
      'html.lr-printmode #llano-rpt-print .lr-sum-b,html.lr-printmode #llano-rpt-print .lr-sum-m,html.lr-printmode #llano-rpt-print .lr-sum-r{font-size:9.2px}',
      'html.lr-printmode #llano-rpt-print .lr-sec{margin:9px 0 4px;padding-bottom:3px}',
      'html.lr-printmode #llano-rpt-print .lr-sec h3{font-size:11px}',
      'html.lr-printmode #llano-rpt-print .lr-ai{padding:7px 9px}',
      'html.lr-printmode #llano-rpt-print .lr-ai-row>div{padding:4px 7px}',
      'html.lr-printmode #llano-rpt-print .lr-ai-row b{font-size:11px}',
      'html.lr-printmode #llano-rpt-print .lr-ai-b,html.lr-printmode #llano-rpt-print .lr-ai-n{font-size:8.8px;margin-top:3px}',
      'html.lr-printmode #llano-rpt-print table.lr-t{font-size:9.2px}',
      'html.lr-printmode #llano-rpt-print table.lr-t th,html.lr-printmode #llano-rpt-print table.lr-t td{padding:2.8px 5px}',
      'html.lr-printmode #llano-rpt-print table.lr-t thead th{font-size:8.6px}',
      'html.lr-printmode #llano-rpt-print table.lr-t tbody th{font-size:9px}',
      'html.lr-printmode #llano-rpt-print .lr-rng3 b{font-size:11px}',
      'html.lr-printmode #llano-rpt-print .lr-land{padding:6px 9px;margin-top:6px;font-size:9px}',
      'html.lr-printmode #llano-rpt-print .lr-land-b a{font-size:9px;padding:3px 6px}',
      'html.lr-printmode #llano-rpt-print .lr-cap,html.lr-printmode #llano-rpt-print .lr-assume{font-size:8.6px}',
      'html.lr-printmode #llano-rpt-print .lr-sub{font-size:9.4px;margin:6px 0 3px}',
      'html.lr-printmode #llano-rpt-print .lr-lk{padding:6px 7px}',
      'html.lr-printmode #llano-rpt-print .lr-lk b{font-size:9.4px}',
      'html.lr-printmode #llano-rpt-print .lr-lk span{font-size:8.4px}',
      'html.lr-printmode #llano-rpt-print .lr-fl{font-size:9.2px;line-height:1.5}',
      'html.lr-printmode #llano-rpt-print .lr-foot{margin-top:8px;padding-top:6px;font-size:8.4px;line-height:1.45}',
      /* 쪼개짐 방지 */
      'html.lr-printmode #llano-rpt-print .lr-warn,html.lr-printmode #llano-rpt-print .lr-sum,html.lr-printmode #llano-rpt-print .lr-ai,html.lr-printmode #llano-rpt-print .lr-land,html.lr-printmode #llano-rpt-print .lr-rng3,html.lr-printmode #llano-rpt-print .lr-lks{break-inside:avoid;page-break-inside:avoid}',
      'html.lr-printmode #llano-rpt-print table.lr-t tr,html.lr-printmode #llano-rpt-print .lr-must-l{break-inside:avoid;page-break-inside:avoid}',
      'html.lr-printmode #llano-rpt-print .lr-sec{break-after:avoid;page-break-after:avoid}',
      'html.lr-printmode #llano-rpt-print .lr-s{break-inside:auto}',
      'html.lr-printmode #llano-rpt-print .lr-warn,html.lr-printmode #llano-rpt-print .lr-sum,html.lr-printmode #llano-rpt-print .lr-chip,html.lr-printmode #llano-rpt-print .lr-kind{-webkit-print-color-adjust:exact;print-color-adjust:exact}',
      '}'
    ].join('');
    (document.head || document.documentElement).appendChild(css);
  }

  /* ───────────── 인쇄 ───────────── */
  function allowed(label) {
    try {
      var A = global.LLANO_AUTH;
      if (A && typeof A.gate === 'function' && typeof A.isAuthorized === 'function' && !A.isAuthorized()) return A.gate(label);
    } catch (e) { /* 게이트가 없으면 그대로 진행 */ }
    return true;
  }

  function rentKey(c) { return String(c.jibunAddr || c.addr || '') + '|' + String((c.resi && c.resi.key) || 'apt'); }
  function fetchRents(c) {
    var rk = rentKey(c);
    if (rentCache[rk]) return Promise.resolve(rentCache[rk]);
    var url = API_BASE + '/rents?addr=' + encodeURIComponent(c.jibunAddr || c.addr) + '&type=' + encodeURIComponent((c.resi && c.resi.key) || 'apt') + '&months=6';
    return fetch(url, { credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (r) { rentCache[rk] = r; return r; });
  }

  function doPrint(j, mode, kind) {
    if (!j || j.ok !== true) return;
    if (!allowed(mode === '2' ? '리서치 리포트 1장 요약 인쇄' : '리서치 리포트 PDF 인쇄')) return;
    var opt = kind ? { kind: kind } : {};
    var c = null;
    try { c = ctxOf(j, opt); } catch (e0) { /* 무시 */ }
    /* 아파트면 전세 실거래를 먼저 받아 인쇄본에도 넣습니다 (최대 2.2초 기다림) */
    if (c && c.kind === 'resi' && !rentCache[rentKey(c)]) {
      var done = false;
      var go = function () { if (done) return; done = true; printNow(j, mode, kind); };
      setTimeout(go, 2200);
      fetchRents(c).then(go).catch(go);
      return;
    }
    printNow(j, mode, kind);
  }

  function printNow(j, mode, kind) {
    ensureCss();
    var root = document.getElementById(PRINT_ID);
    if (!root) {
      root = document.createElement('div');
      root.id = PRINT_ID;
      document.body.appendChild(root);
    }
    root.innerHTML = html(j, { noPrint: true, brief: mode === '2', kind: kind || '' });
    document.documentElement.classList.add('lr-printmode');
    var done = function () {
      document.documentElement.classList.remove('lr-printmode');
      root.innerHTML = '';
      global.removeEventListener('afterprint', done);
    };
    global.addEventListener('afterprint', done);
    setTimeout(function () {
      try { global.print(); } catch (e) { done(); }
      setTimeout(done, 2000);
    }, 60);
  }

  /* 담보·자금: 추정가 → 담보 시세 칸 자동 입력 */
  function fillDambo(card) {
    var ap = card && card.__llanoJ ? card.__llanoJ.aiAppraisal : null;
    var price = ap && ap.total ? ap.total : 0;
    if (!price) return;
    var el = document.querySelector('#blPrice');
    if (!el) return;
    el.value = Math.round(price).toLocaleString('ko-KR');
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* 무시 */ }
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } catch (e) { /* 무시 */ }
    var hint = document.querySelector('#blPriceHint');
    if (hint) hint.innerHTML = 'LLANO AI 추정 감정가(추정) ' + perPyeongTxt(ap.perPyeong) + '/평 기준 — 아래 한도·이자 자동 재계산';
    if (typeof global.calcLoan === 'function') { try { global.calcLoan(); } catch (e) { /* 무시 */ } }
  }

  /* 전세 실거래 — /rents 를 불러 표를 채웁니다 (같은 주소는 한 번만) */
  var rentCache = {};
  function hydrateRents(scope) {
    var boxes = (scope || document).querySelectorAll('[data-lr-rents]');
    for (var bi = 0; bi < boxes.length; bi++) hydrateOneRent(boxes[bi]);
  }
  function hydrateOneRent(box) {
    if (!box || box.getAttribute('data-lr-done')) return;
    var addr = box.getAttribute('data-addr') || '';
    var type = box.getAttribute('data-type') || 'apt';
    if (!addr) { box.innerHTML = '<div class="lr-none">전세 실거래를 조회할 주소가 없습니다.</div>'; return; }
    box.setAttribute('data-lr-done', '1');
    var key = addr + '|' + type;
    var card = box.closest('[data-lr-card]');
    var j = (card && card.__llanoJ) ||
      (card && global.__LLANO_BY_ADDR && global.__LLANO_BY_ADDR[card.getAttribute('data-lr-key')]) ||
      global.__LLANO_LAST_LOOKUP || null;
    var paint = function (r) {
      var c = null;
      try { c = j ? ctxOf(j, {}) : null; } catch (e) { c = null; }
      if (!c) { box.innerHTML = '<div class="lr-none">전세 실거래를 표시할 수 없습니다.</div>'; return; }
      c.rents = r;
      box.innerHTML = rentsTableHtml(c, r);
      box.removeAttribute('data-lr-rents');
    };
    if (rentCache[key]) { paint(rentCache[key]); return; }
    var url = API_BASE + '/rents?addr=' + encodeURIComponent(addr) + '&type=' + encodeURIComponent(type) + '&months=6';
    fetch(url, { credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (r) {
      rentCache[key] = r;
      paint(r);
    }).catch(function () {
      box.innerHTML = '<table class="lr-t kvr"><tbody><tr><th>전세 실거래</th><td class="lr-none">자동 조회에 실패했습니다. 국토부 실거래가에서 직접 확인하세요.</td></tr></tbody></table>';
    });
  }

  /* 화면에 붙인 뒤 인쇄·담보·체크리스트 연결 (위임 등록은 한 번만) */
  var bound = false;
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var pb = t.closest('[data-lr-print]');
      if (pb) {
        var card = pb.closest('[data-lr-card]');
        var j = card && card.__llanoJ;
        if (!j && card && card.getAttribute) {
          var k = card.getAttribute('data-lr-key') || '';
          j = (global.__LLANO_BY_ADDR && global.__LLANO_BY_ADDR[k]) || null;
        }
        if (!j && global.__LLANO_LAST_LOOKUP) j = global.__LLANO_LAST_LOOKUP;
        if (j) { e.preventDefault(); doPrint(j, pb.getAttribute('data-lr-print'), card && card.getAttribute('data-lr-kind')); }
        return;
      }
      var db = t.closest('[data-lr-dambo]');
      if (db) { e.preventDefault(); fillDambo(db.closest('[data-lr-card]')); }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.closest || !/^INPUT$/.test(t.tagName)) return;
      var box = t.closest('.lr-must');
      if (!box) return;
      var ins = box.querySelectorAll('input[type="checkbox"]');
      var on = 0;
      for (var i = 0; i < ins.length; i++) if (ins[i].checked) on++;
      var cnt = box.querySelector('.lr-must-n');
      if (cnt) cnt.textContent = String(on);
      box.classList.toggle('done', on === ins.length);
    });
  }

  /* 카드 HTML을 컨테이너에 넣고 조회 JSON을 기억시킵니다. */
  function mount(container, j, opt) {
    if (!container) return false;
    ensureCss(); bind();
    var h = html(j, opt);
    if (!h) return false;
    container.innerHTML = h;
    var card = container.querySelector('[data-lr-card]');
    if (card) card.__llanoJ = j;
    try { global.__LLANO_LAST_LOOKUP = j; } catch (e) { /* 무시 */ }
    try { hydrateRents(container); } catch (e2) { /* 무시 */ }
    return true;
  }

  global.LLANO_RPT = {
    html: html, mount: mount, print: doPrint, tradesHtml: tradesHtml,
    ensureCss: ensureCss, bind: bind, kindOf: kindOf, hydrateRents: hydrateRents
  };
})(typeof window !== 'undefined' ? window : globalThis);
