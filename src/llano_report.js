/* ============================================================================
   LLANO 종합 리포트 — AI 추정 감정가 + 실거래(주거·토지·상업업무용) + 주변 시세 +
   건축물대장 요약 + 공시지가 안내 + 🖨️ A4 1장 인쇄 (2026-12-05)
   ----------------------------------------------------------------------------
   · 어디서 주소를 조회하든(llano-api /lookup 응답 JSON) 이 카드 하나로 같은 5가지를 봅니다.
   · 인쇄는 화면을 복제해 A4 세로 1장으로만 출력합니다(창 이동 없음).
   · 금액은 모두 '추정·참고'입니다. 감정평가사 감정가가 아닙니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var PYEONG = 3.305785;
  var CSS_ID = 'llano-rpt-css';
  var PRINT_ID = 'llano-rpt-print';

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function comma(v) {
    var n = Math.round(Number(v) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(v) {
    var n = Math.round(Number(v) || 0);
    if (!n) return '—';
    var neg = n < 0; var a = Math.abs(n);
    var eok = Math.floor(a / 100000000);
    var man = Math.round((a % 100000000) / 10000);
    var t = eok && man ? comma(eok) + '억 ' + comma(man) + '만' : (eok ? comma(eok) + '억' : comma(man) + '만');
    return (neg ? '-' : '') + t + '원';
  }
  function perPyeongTxt(v) {
    var n = Math.round(Number(v) || 0);
    return n ? comma(Math.round(n / 10000)) + '만원' : '—';
  }
  function m2(v) {
    var n = Number(v) || 0;
    return n ? comma(Math.round(n * 100) / 100) + '㎡' : '—';
  }
  function pyung(v) {
    var n = Number(v) || 0;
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
  function conf(label) {
    return label === '상' ? '상' : (label === '중' ? '중' : '하');
  }

  /* 카드 하나의 3중 값(주거/토지/상업) 뽑기 */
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

  function tradeRow(label, t, resiRow) {
    var stat = resiRow ? resiRow.stat : t;
    if (!stat || (!stat.count && !stat.ok)) {
      var why = (t && t.reason) ? t.reason : '최근 6개월 신고 없음';
      return '<tr><th>' + esc(label) + '</th><td colspan="5" class="lr-none">' + esc(why) + '</td></tr>';
    }
    var lv = resiRow ? (resiRow.level === 'jibun' ? '같은 지번 ' + (stat.jibun || '') + ' ' + stat.count + '건' : '같은 동 ' + stat.count + '건') : '같은 동 ' + stat.count + '건';
    var last = (stat.recent && stat.recent[0]) ? stat.recent[0] : null;
    if (!last && t && t.recent && t.recent[0]) last = t.recent[0];
    var pp = stat.perPyeong || (stat.median && stat.avgArea ? Math.round(stat.median / (stat.avgArea / PYEONG)) : 0);
    return '<tr><th>' + esc(label) + '</th>' +
      '<td>' + esc(lv) + '</td>' +
      '<td class="r">' + esc(perPyeongTxt(pp)) + '</td>' +
      '<td class="r">' + (stat.median ? esc(won(stat.median)) : '—') + '</td>' +
      '<td>' + (last ? esc(ymd(last.ymd)) + (last.jimok ? ' · ' + esc(last.jimok) : (last.use ? ' · ' + esc(last.use) : '')) : '—') + '</td>' +
      '<td class="r">' + (last && last.area ? m2(last.area) : '—') + '</td></tr>';
  }

  function rangeRow(label, t, resiRow) {
    var r = resiRow ? rangeOf(resiRow.stat) : rangeOf(t);
    if (!r) return '<tr><th>' + esc(label) + '</th><td colspan="3" class="lr-none">같은 동 최근 거래 없음</td></tr>';
    return '<tr><th>' + esc(label) + '</th><td class="r">' + esc(perPyeongTxt(r.min)) + '</td>' +
      '<td class="r b">' + esc(perPyeongTxt(r.median)) + '</td>' +
      '<td class="r">' + esc(perPyeongTxt(r.max)) + '</td></tr>';
  }

  function bldgChips(b) {
    if (!b) return '<span class="lr-chip lr-warn">건축물대장 미확인 — 지번(동·번지)을 함께 넣어 주세요</span>';
    var c = [];
    function add(k, v) { if (v) c.push('<span class="lr-chip"><em>' + esc(k) + '</em>' + esc(v) + '</span>'); }
    add('주용도', (b.mainPurps || '') + (b.etcPurps ? ' / ' + b.etcPurps : ''));
    add('연면적', b.totArea ? m2(b.totArea) : '');
    add('대지면적', (b.platAreaAll || b.platArea) ? m2(b.platAreaAll || b.platArea) : '');
    add('준공', b.useAprDay ? ymd(b.useAprDay) : '');
    add('층수', (b.grndFlrCnt || b.ugrndFlrCnt) ? '지상 ' + (b.grndFlrCnt || 0) + '층' + (b.ugrndFlrCnt ? '/지하 ' + b.ugrndFlrCnt + '층' : '') : '');
    add('용적률', b.vlRat ? b.vlRat + '%' : '');
    add('건폐율', b.bcRat ? b.bcRat + '%' : '');
    add('세대', b.hhldCnt ? comma(b.hhldCnt) + '세대' : (b.hoCnt ? comma(b.hoCnt) + '호' : ''));
    return c.length ? c.join('') : '<span class="lr-chip lr-warn">건축물대장 값이 비어 있습니다</span>';
  }

  /* LLANO 로고 (index.html logoSvg와 같은 패스) — 리포트 머리글용 */
  var LOGO_W = 'M0,10 H49 V121 H106 V160 H0 Z M115,10 H164 V121 H340 V160 H115 Z M279,10 H322 L376,160 H333 Z M250,65 H293 L273,160 H230 Z M384,160 V10 H492 A23,23 0 0 1 515,33 V160 H471 V63 A20,20 0 0 0 451,43 H430 V160 Z M534,79.5 A87.5,79.5 0 1 1 709,79.5 A87.5,79.5 0 1 1 534,79.5 Z M587.5,79 A34,40 0 1 0 655.5,79 A34,40 0 1 0 587.5,79 Z';
  var LOGO_S = 'M341.85 208H360.84V202.76H348.11V176.66H341.85Z M372.57 208.59C374.01 208.59 375.02 208.34 375.74 208.04L374.98 203.43C374.56 203.52 374.39 203.52 374.13 203.52C373.54 203.52 372.91 203.05 372.91 201.61V174.25H366.69V201.36C366.69 205.76 368.21 208.59 372.57 208.59Z M386.71 208.59C389.46 208.59 391.83 207.28 393.86 205.46H394.07L394.49 208H399.57V194.17C399.57 187.32 396.48 183.72 390.47 183.72C386.75 183.72 383.37 185.16 380.62 186.85L382.82 191C385.02 189.69 387.13 188.71 389.33 188.71C392.25 188.71 393.27 190.49 393.35 192.82C383.83 193.83 379.73 196.5 379.73 201.53C379.73 205.59 382.48 208.59 386.71 208.59ZM388.78 203.73C386.96 203.73 385.65 202.92 385.65 201.06C385.65 198.91 387.56 197.34 393.35 196.67V201.4C391.87 202.88 390.56 203.73 388.78 203.73Z M406.81 208H413.03V191.72C414.77 189.98 416.03 189.05 417.94 189.05C420.26 189.05 421.28 190.32 421.28 194V208H427.5V193.24C427.5 187.28 425.3 183.72 420.18 183.72C416.96 183.72 414.55 185.42 412.48 187.45H412.35L411.89 184.32H406.81Z M444.72 208.59C450.65 208.59 456.1 204.02 456.1 196.16C456.1 188.29 450.65 183.72 444.72 183.72C438.76 183.72 433.35 188.29 433.35 196.16C433.35 204.02 438.76 208.59 444.72 208.59ZM444.72 203.52C441.47 203.52 439.69 200.64 439.69 196.16C439.69 191.72 441.47 188.8 444.72 188.8C447.94 188.8 449.76 191.72 449.76 196.16C449.76 200.64 447.94 203.52 444.72 203.52Z M473.22 208H482.14C491.4 208 497.28 202.76 497.28 192.18C497.28 181.65 491.4 176.66 481.8 176.66H473.22ZM479.48 202.92V181.69H481.38C487.26 181.69 490.9 184.57 490.9 192.18C490.9 199.8 487.26 202.92 481.38 202.92Z M503.81 208H510.03V184.32H503.81ZM506.94 180.47C509.06 180.47 510.54 179.16 510.54 177.08C510.54 175.05 509.06 173.7 506.94 173.7C504.74 173.7 503.35 175.05 503.35 177.08C503.35 179.16 504.74 180.47 506.94 180.47Z M524.34 208.59C530.47 208.59 533.77 205.29 533.77 201.11C533.77 196.75 530.3 195.14 527.17 193.96C524.64 193.03 522.48 192.39 522.48 190.66C522.48 189.31 523.49 188.38 525.65 188.38C527.38 188.38 529.03 189.22 530.73 190.41L533.52 186.64C531.57 185.12 528.91 183.72 525.48 183.72C520.07 183.72 516.64 186.73 516.64 190.96C516.64 194.93 519.98 196.75 522.99 197.89C525.48 198.86 527.93 199.67 527.93 201.44C527.93 202.92 526.88 203.94 524.51 203.94C522.27 203.94 520.28 202.97 518.16 201.36L515.33 205.29C517.7 207.24 521.17 208.59 524.34 208.59Z M549.48 208.59C552.1 208.59 554.97 207.7 557.22 205.72L554.76 201.61C553.45 202.71 551.89 203.52 550.15 203.52C546.73 203.52 544.27 200.64 544.27 196.16C544.27 191.72 546.73 188.8 550.36 188.8C551.68 188.8 552.78 189.35 553.96 190.32L556.92 186.39C555.19 184.82 552.94 183.72 550.03 183.72C543.6 183.72 537.93 188.29 537.93 196.16C537.93 204.02 542.96 208.59 549.48 208.59Z M572.5 208.59C578.42 208.59 583.88 204.02 583.88 196.16C583.88 188.29 578.42 183.72 572.5 183.72C566.54 183.72 561.12 188.29 561.12 196.16C561.12 204.02 566.54 208.59 572.5 208.59ZM572.5 203.52C569.24 203.52 567.47 200.64 567.47 196.16C567.47 191.72 569.24 188.8 572.5 188.8C575.71 188.8 577.53 191.72 577.53 196.16C577.53 200.64 575.71 203.52 572.5 203.52Z M595.31 208H602.5L610.41 184.32H604.45L600.98 196.12C600.34 198.44 599.71 200.89 599.07 203.31H598.86C598.19 200.89 597.59 198.44 596.92 196.12L593.49 184.32H587.23Z M625.57 208.59C628.48 208.59 631.49 207.58 633.81 205.97L631.7 202.16C629.96 203.22 628.31 203.77 626.41 203.77C622.86 203.77 620.32 201.78 619.81 197.93H634.4C634.57 197.34 634.7 196.2 634.7 195.06C634.7 188.46 631.32 183.72 624.8 183.72C619.18 183.72 613.77 188.5 613.77 196.16C613.77 203.98 618.93 208.59 625.57 208.59ZM619.69 193.75C620.19 190.32 622.39 188.55 624.89 188.55C627.98 188.55 629.37 190.58 629.37 193.75Z M640.72 208H646.94V193.87C648.29 190.45 650.49 189.22 652.31 189.22C653.33 189.22 654 189.35 654.85 189.6L655.86 184.23C655.19 183.94 654.42 183.72 653.11 183.72C650.66 183.72 648.12 185.42 646.39 188.5H646.26L645.8 184.32H640.72Z M662.14 217.47C667.42 217.47 669.96 214.3 672.03 208.72L680.45 184.32H674.49L671.23 195.31C670.64 197.51 670.05 199.8 669.54 201.99H669.33C668.65 199.71 668.06 197.43 667.34 195.31L663.58 184.32H657.32L666.54 207.53L666.11 208.97C665.44 211.05 664.08 212.57 661.67 212.57C661.12 212.57 660.45 212.4 660.02 212.27L658.88 217.05C659.81 217.3 660.74 217.47 662.14 217.47Z';
  function logoSvg(h) {
    var w = (h * 709 / 218).toFixed(1);
    return '<svg class="lr-logo" width="' + w + '" height="' + h + '" viewBox="0 0 709 218" role="img" aria-label="LLANO Discovery" preserveAspectRatio="xMinYMid meet">' +
      '<path class="w" d="' + LOGO_W + '"/><path class="s" d="' + LOGO_S + '"/></svg>';
  }

  function secHead(n, title, en) {
    return '<div class="lr-sec"><span class="lr-n">' + n + '</span><h3>' + title + '</h3><em>' + en + '</em></div>';
  }

  /* 노란 주의 박스에 담을 것들 — 값이 비었거나 표본이 적을 때만 */
  function warnOf(ap, b, j) {
    var out = [];
    if (!ap || !ap.total) {
      out.push(['🤖 AI 추정 감정가 산출 보류', '실거래·면적 자료가 부족해 금액을 계산하지 않았습니다. 아래 실거래 표와 토지이음 공시지가를 함께 보세요.']);
    } else if (conf(ap.confidence) === '하') {
      out.push(['🟡 주의 — 표본이 적은 추정값입니다', (ap.confidenceNote || '') + ' 계약 전 호가·감정가를 꼭 확인하세요.']);
    }
    if (!b) {
      out.push(['📋 건축물대장 미확인', '지번(동·번지)을 함께 넣으면 연면적·층수·세대수가 채워집니다.']);
    } else if (b.ambiguous) {
      out.push(['📋 건축물대장 동(棟) 특정 필요', '한 지번에 건물이 여러 동입니다. 동을 지정하면 연면적·층수·세대수를 정확히 봅니다.']);
    }
    return out.slice(0, 2);
  }

  function html(j, opt) {
    opt = opt || {};
    if (!j || j.ok !== true) return '';
    ensureCss(); bind();   // html()만 쓰는 화면(1초 진단·5종 2단계)에서도 스타일·인쇄 버튼이 살아 있게
    var t = j.trades || {};
    var b = (j.bldg && j.bldg.ok) ? j.bldg : null;
    var ap = j.aiAppraisal || null;
    var geo = j.geo || {};
    var addr = j.addr || [geo.sido && geo.sido.name, geo.sigungu && geo.sigungu.name, geo.dong, geo.jibun].filter(Boolean).join(' ');
    var jibunAddr = (j.resolved && j.resolved.jibunAddr) || [geo.sido && geo.sido.name, geo.sigungu && geo.sigungu.name, geo.dong, geo.jibun].filter(Boolean).join(' ');
    var resi = resiOf(t);
    var resiLabel = resi ? resi.label : '주거';
    var land = t.land || null, nrg = t.nrg || null;
    var ol = j.officialLandPrice || {};
    var eum = ol.euminUrl || 'https://www.eum.go.kr/';
    var hasAI = !!(ap && ap.total);
    var printBtn = opt.noPrint ? '' : '<button type="button" class="lr-print" data-lr-print="1">🖨️ A4 1장 인쇄 / PDF</button>';
    // 같은 화면에 리포트가 여러 개 있어도 각 카드가 자기 주소의 응답으로 인쇄되게 주소별로 기억합니다.
    var key = String(addr);
    try { (global.__LLANO_BY_ADDR = global.__LLANO_BY_ADDR || {})[key] = j; } catch (e0) { /* 무시 */ }

    /* ── 머리글 : LLANO 로고 + PROPERTY RESEARCH REPORT ── */
    var repId = 'LR-' + String((j.resolved && j.resolved.bdMgtSn) || String(jibunAddr).replace(/\s/g, '')).slice(-8) + '-' + String(j.fetchedAt || '').slice(0, 10).replace(/-/g, '');
    var head = '<div class="lr-head">' +
        '<div class="lr-head-l">' +
          '<div class="lr-brand">' + logoSvg(30) + '<span>Property Research Report</span></div>' +
          '<h2>LLANO 종합 리포트</h2>' +
          '<div class="lr-addr">' + esc(addr) + (jibunAddr && jibunAddr !== addr ? ' · <em>' + esc(jibunAddr) + '</em>' : '') + '</div>' +
          '<div class="lr-addr2">AI 추정 감정가 · 실거래(주거·토지·상업) · 주변 시세 · 건축물대장 · 공시지가 · ' + esc(atTxt(j.fetchedAt)) + ' 조회</div>' +
        '</div>' +
        (hasAI
          ? '<div class="lr-stamp"><b>' + esc(perPyeongTxt(ap.perPyeong)) + '</b><span>평당 · AI 추정</span></div>'
          : '<div class="lr-stamp lr-stamp-x"><b>산출 보류</b><span>실거래 없음</span></div>') +
      '</div>' +
      '<div class="lr-meta"><span>REPORT ' + esc(repId) + ' · AS OF ' + esc(String(j.fetchedAt || '').slice(0, 10)) + '</span>' +
        '<span class="lr-srcs"><i>국토부 실거래가</i><i>건축물대장</i><i>자체 모델</i></span></div>' +
      (printBtn ? '<div class="lr-actions">' + printBtn + '</div>' : '');

    /* ── 노란 주의 박스 ── */
    var warns = warnOf(ap, b, j);
    var warnBox = warns.length
      ? '<div class="lr-warn"><div class="lr-warn-h">⚠ 확인이 필요한 항목</div>' +
        warns.map(function (w) { return '<div class="lr-warn-r"><b>' + esc(w[0]) + '</b><span>' + esc(w[1]) + '</span></div>'; }).join('') +
        '</div>'
      : '';

    /* ── 연초록 요약 박스 : 이 주소의 한 줄 결론 ── */
    var sumBox = '';
    if (hasAI) {
      var rng = (ap.range && ap.range.min && ap.range.max)
        ? '참고범위 <b>' + esc(won(ap.range.min)) + ' ~ ' + esc(won(ap.range.max)) + '</b>' : '';
      var same = ap.sample && ap.sample.sameJibun ? ap.sample.sameJibun : 0;
      var cntAll = ap.sample && ap.sample.count ? ap.sample.count : 0;
      sumBox = '<div class="lr-sum">' +
          '<div class="lr-sum-h">🤖 AI 추정 감정가 — 공개 실거래로 계산</div>' +
          '<div class="lr-sum-v">' + esc(won(ap.total)) + '<em>평당 ' + esc(perPyeongTxt(ap.perPyeong)) + '</em></div>' +
          '<div class="lr-sum-m">' + rng + (rng ? ' · ' : '') + '표본 <b>' + cntAll + '건</b>' + (same ? ' (같은 지번 ' + same + '건)' : '') +
            ' · 신뢰도 <b>' + esc(conf(ap.confidence)) + '</b></div>' +
          (resi && resi.t && resi.t.perPyeong
            ? '<div class="lr-sum-n">참고: 같은 동 ' + esc(resiLabel) + ' 최근 중위 평당 <b>' + esc(perPyeongTxt(resi.t.perPyeong)) + '</b> — 단지·연식이 달라 이 주소 값과 직접 비교하지 마세요.</div>'
            : '') +
        '</div>';
    }

    /* ── 1. AI 추정 감정가 ── */
    var sec1 = secHead(1, 'AI 추정 감정가', 'Appraisal');
    if (hasAI) {
      sec1 += '<div class="lr-ai">' +
        '<div class="lr-ai-row"><div><span>평당 추정가</span><b>' + esc(perPyeongTxt(ap.perPyeong)) + '</b></div>' +
          '<div><span>적용 면적</span><b>' + esc(ap.areaValue ? (ap.areaLabel || '면적') + ' ' + m2(ap.areaValue) : '—') + '</b></div>' +
          '<div><span>표본</span><b>' + ((ap.sample && ap.sample.count) || 0) + '건' + (ap.sample && ap.sample.sameJibun ? ' <em class="lr-same">같은 지번 ' + ap.sample.sameJibun + '건</em>' : '') + '</b></div>' +
          '<div><span>신뢰도</span><b class="lr-c-' + esc(conf(ap.confidence)) + '">' + esc(conf(ap.confidence)) + '</b></div></div>' +
        '<div class="lr-ai-b">' + esc(ap.basis || '') + '</div>' +
        '<div class="lr-ai-n">' + esc(ap.confidenceNote || '') + ' ' + esc(ap.note || '') + '</div>' +
        '</div>';
    } else {
      sec1 += '<div class="lr-ai lr-ai-x"><div class="lr-ai-b">' + esc((ap && ap.basis) || '실거래·면적 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
        (ap && ap.perPyeong ? '<div class="lr-ai-b">같은 동 참고 평당 <b>' + esc(perPyeongTxt(ap.perPyeong)) + '</b></div>' : '') +
        '<div class="lr-ai-n">' + esc((ap && ap.confidenceNote) || '') + '</div></div>';
    }

    /* ── 2. 실거래가 ── */
    var sec2 = secHead(2, '실거래가', 'Trades') +
      '<div class="lr-cap">국토교통부 실거래(최근 6개월) · 같은 지번 우선, 없으면 같은 동</div>' +
      '<table class="lr-t"><thead><tr><th>구분</th><th>표본</th><th class="r">중위 평당</th><th class="r">중위 거래액</th><th>최근 거래</th><th class="r">면적</th></tr></thead><tbody>' +
      tradeRow(resiLabel + ' (주거)', resi ? resi.t : null, resi) +
      tradeRow('토지', land, null) +
      tradeRow('상업·업무용', nrg, null) +
      '</tbody></table>';

    /* ── 3. 주변 시세 범위 ── */
    var sec3 = '';
    if (!opt.compact) {
      sec3 = secHead(3, '주변 시세 범위', 'Range') +
        '<div class="lr-cap">같은 동 최근 거래의 평당가 최저~최고 (중위)</div>' +
        '<table class="lr-t lr-rng"><thead><tr><th>구분</th><th class="r">최저</th><th class="r">중위</th><th class="r">최고</th></tr></thead><tbody>' +
        rangeRow(resiLabel + ' (주거)', resi ? resi.t : null, resi) +
        rangeRow('토지', land, null) +
        rangeRow('상업·업무용', nrg, null) +
        '</tbody></table>';
    }

    /* ── 4. 건축물대장 · 공시지가 ── */
    var sec4 = '';
    if (!opt.compact) {
      sec4 = secHead(4, '건축물대장 · 공시지가', 'Building · Land') +
        '<div class="lr-cap">' + (b && b.name ? esc(b.name) + ' · ' + (b.platPlc || '') : '건축물대장') + '</div>' +
        '<div class="lr-chips">' + bldgChips(b) + '</div>';
    }
    sec4 += '<div class="lr-land">' +
        '<span class="lr-land-k">공시지가 · LAND</span>' +
        '<span class="lr-land-v"><b>' + esc(jibunAddr || addr) + '</b> 지번으로 토지이음에서 개별공시지가·용도지역을 확인하세요.' +
          (ol.status === 'pending_vworld' ? ' 자동 조회는 브이월드 점검(12/7) 후 연결됩니다.' : '') + '</span>' +
        '<span class="lr-land-b"><a href="' + esc(eum) + '" target="_blank" rel="noopener">🗺️ 토지이음 열기 ↗</a>' +
        (ol.priceUrl ? '<a href="' + esc(ol.priceUrl) + '" target="_blank" rel="noopener">공시가격 알림이 ↗</a>' : '') +
        (ol.searchUrl ? '<a href="' + esc(ol.searchUrl) + '" target="_blank" rel="noopener">지번으로 찾기 ↗</a>' : '') + '</span>' +
      '</div>';

    return '<div class="lr-card" data-lr-card="1" data-lr-key="' + esc(key) + '">' +
      head +
      warnBox +
      sumBox +
      '<section class="lr-s">' + sec1 + '</section>' +
      '<section class="lr-s">' + sec2 + '</section>' +
      (sec3 ? '<section class="lr-s">' + sec3 + '</section>' : '') +
      '<section class="lr-s">' + sec4 + '</section>' +
      '<div class="lr-foot">※ AI 추정 감정가는 국토부 실거래·건축물대장 공개자료를 결합한 <b>추정치</b>이며 감정평가사 감정가·실제 거래 가능가가 아닙니다. ' +
      '출처: 국토교통부 실거래가(아파트·연립다세대·오피스텔·토지·상업업무용) · 건축물대장(건축HUB)' + (ol.status === 'pending_vworld' ? ' · 공시지가는 연동 준비 중' : '') + '.</div>' +
      (opt.dambo ? '<div class="lr-dambo-w"><button type="button" class="lr-dambo" data-lr-dambo="1">💰 이 추정가로 담보 한도 계산하기</button></div>' : '') +
      '</div>';
  }

  /* 주소 조회 결과의 토지·상업 실거래 표만 (기존 실측 카드 아래 덧붙이는 용도) */
  function tradesHtml(j) {
    if (!j || j.ok !== true) return '';
    var t = j.trades || {};
    var land = t.land, nrg = t.nrg;
    if ((!land || !land.ok) && (!nrg || !nrg.ok)) return '';
    var rows = [];
    if (land && land.ok) {
      rows.push('<tr><th>토지</th><td>같은 동 ' + land.count + '건</td><td class="r">' + esc(perPyeongTxt(land.perPyeong)) + '</td><td>' +
        (land.byJong || []).slice(0, 2).map(function (x) { return esc(x.name) + ' ' + esc(perPyeongTxt(x.perPyeong)); }).join(' · ') + '</td></tr>');
    }
    if (nrg && nrg.ok) {
      rows.push('<tr><th>상업·업무용</th><td>같은 동 ' + nrg.count + '건</td><td class="r">' + esc(perPyeongTxt(nrg.perPyeong)) + '</td><td>' +
        (nrg.byJong || []).slice(0, 2).map(function (x) { return esc(x.name) + ' ' + esc(perPyeongTxt(x.perPyeong)); }).join(' · ') + '</td></tr>');
    }
    return '<div class="lr-lite-card"><div class="lr-sec"><b>🧱 토지·상업 실거래</b><span>국토교통부 토지·상업업무용 매매(최근 6개월)</span></div>' +
      '<table class="lr-t"><thead><tr><th>구분</th><th>표본</th><th class="r">중위 평당</th><th>지목·용도별</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var css = document.createElement('style');
    css.id = CSS_ID;
    css.textContent = [
      /* ── PROPERTY RESEARCH REPORT 톤 (경매 리포트와 같은 서체·색) ── */
      '.lr-card{--lr-ink:#16202A;--lr-navy:#081320;--lr-green:#237F38;--lr-line:#E2E8F0;--lr-line2:#DDE3EA;--lr-muted:#475569;--lr-faint:#64748B;--lr-ok:#1C7A52;--lr-red:#A83226;border:1px solid var(--lr-line2);border-radius:0;background:#fff;padding:18px 20px 14px;margin:12px 0;box-shadow:0 1px 2px rgba(8,19,32,.04);font-family:Pretendard,"Noto Sans KR","Malgun Gothic",system-ui,sans-serif;color:var(--lr-ink);font-size:13px;line-height:1.55}',
      '.lr-card *{box-sizing:border-box}',
      '.lr-logo .w{fill:#166534}.lr-logo .r{stroke:#166534;fill:none}.lr-logo .s{fill:#1E293B}',
      '.lr-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;border-bottom:2px solid var(--lr-navy);padding-bottom:12px}',
      '.lr-head-l{min-width:0}',
      '.lr-brand{display:flex;align-items:center;gap:11px;margin-bottom:8px}',
      '.lr-brand .lr-logo{height:30px;width:auto;display:block;flex:0 0 auto}',
      '.lr-brand span{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:8.5px;letter-spacing:.16em;color:var(--lr-faint);font-weight:700;text-transform:uppercase;padding-left:11px;border-left:1px solid var(--lr-line2)}',
      '.lr-head h2{font-size:21px;line-height:1.28;letter-spacing:-.04em;font-weight:800;margin:0 0 3px;color:var(--lr-navy)}',
      '.lr-addr{font-size:12.5px;color:var(--lr-muted);font-variant-numeric:tabular-nums;line-height:1.5}',
      '.lr-addr em{font-style:normal;color:var(--lr-faint)}',
      '.lr-addr2{font-size:11.5px;color:var(--lr-faint);margin-top:2px}',
      '.lr-stamp{flex:0 0 auto;border:1px solid #CFE2D5;background:#FAFBF6;padding:8px 12px;text-align:center;min-width:104px;align-self:flex-start}',
      '.lr-stamp b{display:block;font-size:15px;color:var(--lr-green);letter-spacing:-.03em;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.lr-stamp span{display:block;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;color:#4C7D5B;letter-spacing:.08em;margin-top:1px}',
      '.lr-stamp-x b{font-size:12.5px;color:var(--lr-faint)}',
      '.lr-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.06em;color:var(--lr-faint);padding:7px 0 0}',
      '.lr-srcs{display:flex;gap:4px;flex-wrap:wrap}',
      '.lr-srcs i{font-style:normal;display:inline-block;padding:1px 6px;border:1px solid var(--lr-line2);background:#F5F7FA;border-radius:2px;font-size:8px;color:#5A6D7E;letter-spacing:.02em}',
      '.lr-actions{margin:10px 0 2px;text-align:right}',
      '.lr-print{background:var(--lr-navy);color:#fff;border:0;border-radius:2px;padding:9px 14px;font-size:12.5px;font-weight:800;cursor:pointer}',
      '.lr-print:hover{background:#163C66}',
      /* 노란 주의 박스 — 경매 리포트의 매수 후 예상 문제점 박스와 같은 톤 */
      '.lr-warn{border:1.5px solid #D7A22A;border-radius:6px;background:#FFFCF2;padding:11px 13px;margin-top:12px}',
      '.lr-warn-h{font-size:12.5px;font-weight:900;color:#7A4A00;margin-bottom:5px}',
      '.lr-warn-r{display:flex;gap:7px;font-size:12px;color:#4A3A18;line-height:1.55;margin-top:3px}',
      '.lr-warn-r b{flex:0 0 auto;font-weight:800;color:#7A4A00}',
      '.lr-warn-r span{min-width:0;word-break:keep-all}',
      /* 연초록 요약 박스 — 경매 리포트의 수익 요약 박스와 같은 톤 */
      '.lr-sum{border:1.5px solid #2F8F45;border-radius:6px;background:#F4FAF5;padding:12px 14px;margin-top:12px}',
      '.lr-sum-h{font-size:12.5px;font-weight:800;color:#1F5B33}',
      '.lr-sum-v{font-size:24px;font-weight:800;letter-spacing:-.045em;color:#0F2A1C;margin:3px 0 2px;font-variant-numeric:tabular-nums}',
      '.lr-sum-v em{font-style:normal;font-size:12.5px;font-weight:800;color:#2F6B45;margin-left:8px;letter-spacing:-.02em}',
      '.lr-sum-m{font-size:12px;color:#33523D;line-height:1.6;font-variant-numeric:tabular-nums}',
      '.lr-sum-m b{color:#0F2A1C}',
      '.lr-sum-n{font-size:11px;color:#4C7D5B;margin-top:4px;line-height:1.55;border-top:1px dashed #CFE2D5;padding-top:5px}',
      '.lr-s{margin-top:2px}',
      /* 번호 섹션 배지 */
      '.lr-sec{display:flex;align-items:center;gap:8px;margin:16px 0 7px;padding-bottom:5px;border-bottom:1px solid var(--lr-navy)}',
      '.lr-sec .lr-n{flex:0 0 auto;width:17px;height:17px;background:var(--lr-navy);color:#fff;font-family:ui-monospace,Menlo,monospace;font-size:11px;font-weight:700;display:grid;place-items:center;border-radius:2px;line-height:1}',
      '.lr-sec h3{font-size:13px;font-weight:800;letter-spacing:-.02em;margin:0;color:var(--lr-navy)}',
      '.lr-sec em{font-style:normal;margin-left:auto;font-family:ui-monospace,Menlo,monospace;font-size:8.5px;letter-spacing:.1em;color:var(--lr-faint);text-transform:uppercase}',
      '.lr-cap{font-size:11px;color:var(--lr-faint);margin:0 0 5px;line-height:1.5}',
      /* AI 추정 감정가 상세 */
      '.lr-ai{border:1px solid var(--lr-line2);background:#F7F9FB;padding:10px 12px}',
      '.lr-ai-x{background:#FAFAF9}',
      '.lr-ai-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--lr-line2);border:1px solid var(--lr-line2)}',
      '.lr-ai-row>div{background:#fff;padding:7px 9px;min-width:0}',
      '.lr-ai-row span{display:block;font-family:ui-monospace,Menlo,monospace;font-size:9.5px;letter-spacing:.06em;color:var(--lr-faint);text-transform:uppercase}',
      '.lr-ai-row b{display:block;font-size:14px;font-weight:800;letter-spacing:-.03em;margin-top:2px;font-variant-numeric:tabular-nums;word-break:keep-all}',
      '.lr-same{font-style:normal;font-size:9.5px;font-weight:700;color:#4C7D5B;margin-left:3px}',
      '.lr-ai-row b.lr-c-상{color:var(--lr-ok)}.lr-ai-row b.lr-c-중{color:#B45309}.lr-ai-row b.lr-c-하{color:var(--lr-red)}',
      '.lr-ai-b{font-size:11.5px;color:#334155;font-weight:600;margin-top:7px;line-height:1.55;word-break:keep-all}',
      '.lr-ai-n{font-size:10.5px;color:var(--lr-faint);margin-top:4px;line-height:1.5;word-break:keep-all}',
      /* 표 */
      'table.lr-t{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;font-variant-numeric:tabular-nums}',
      'table.lr-t th,table.lr-t td{border:1px solid var(--lr-line);padding:5px 7px;text-align:left;vertical-align:middle;word-break:keep-all;overflow-wrap:break-word}',
      'table.lr-t thead th{background:#F1F5F9;color:#334155;font-weight:800;font-size:10.5px}',
      'table.lr-t tbody th{background:#F8FAFC;color:var(--lr-navy);font-weight:800;font-size:11.5px}',
      'table.lr-t th:first-child{width:22%}',
      'table.lr-t td.r,table.lr-t th.r{text-align:right}',
      'table.lr-t.lr-rng th:first-child{width:34%}',
      'table.lr-t.lr-rng td:nth-child(n+2){width:22%}',
      'table.lr-t td.lr-none{color:var(--lr-faint);font-weight:600}',
      '.lr-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '.lr-chip{font-size:11px;border:1px solid var(--lr-line);background:#FAFBFC;border-radius:2px;padding:4px 7px;color:var(--lr-ink);font-weight:700}',
      '.lr-chip em{font-style:normal;color:var(--lr-faint);font-weight:700;margin-right:4px;font-size:10px}',
      '.lr-chip.lr-warn{color:#B45309;background:#FFFBEB;border-color:#FCD34D}',
      '.lr-land{display:grid;grid-template-columns:96px minmax(0,1fr) auto;align-items:center;gap:10px;border:1px solid #D6E7DA;background:#FAFBF6;padding:9px 11px;margin-top:9px;font-size:11.5px;color:#3D5643;line-height:1.55}',
      '.lr-land-k{font-family:ui-monospace,Menlo,monospace;font-size:10px;letter-spacing:.1em;color:var(--lr-green);font-weight:700}',
      '.lr-land-v{min-width:0;word-break:keep-all}',
      '.lr-land-v b{color:#1F3A2A}',
      '.lr-land-b{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}',
      '.lr-land-b a{display:inline-flex;align-items:center;gap:4px;background:#fff;border:1px solid #BBD8C4;border-radius:2px;padding:5px 8px;font-size:11.5px;font-weight:800;color:#2F4636;white-space:nowrap;text-decoration:none}',
      '.lr-land-b a:hover{background:#EFF6F0}',
      '.lr-foot{margin-top:14px;padding-top:10px;border-top:1px solid var(--lr-line);font-size:10.5px;color:var(--lr-faint);line-height:1.6}',
      '.lr-dambo-w{margin-top:10px;text-align:right}',
      '.lr-dambo{background:var(--lr-green);color:#fff;border:0;border-radius:2px;padding:10px 15px;font-size:12.5px;font-weight:900;cursor:pointer}',
      '.lr-dambo:hover{background:#1B6B2E}',
      '.lr-lite-card{border:1px solid var(--lr-line);background:#fff;padding:10px 12px;margin:10px 0}',
      '@media(max-width:620px){.lr-card{padding:14px 13px 10px}.lr-head{flex-direction:column;gap:8px}.lr-stamp{align-self:flex-start}.lr-ai-row{grid-template-columns:1fr 1fr}.lr-land{grid-template-columns:1fr;align-items:start}.lr-land-b{justify-content:flex-start}.lr-sum-v{font-size:21px}.lr-head h2{font-size:19px}}',
      /* 휴대폰에서는 표를 5칸으로 줄이고 글자를 낮춰 한 줄에 읽히게 (면적 열은 숨김) */
      '@media(max-width:620px){table.lr-t{font-size:10px}table.lr-t th,table.lr-t td{padding:4px 4px}table.lr-t:not(.lr-rng) th:last-child,table.lr-t:not(.lr-rng) td:last-child{display:none}table.lr-t:not(.lr-rng) th:nth-child(1){width:17%}table.lr-t:not(.lr-rng) th:nth-child(2){width:27%}table.lr-t:not(.lr-rng) th:nth-child(3){width:18%}table.lr-t:not(.lr-rng) th:nth-child(4){width:20%}table.lr-t:not(.lr-rng) th:nth-child(5){width:18%}}',
      /* ── A4 인쇄 (경매 리포트와 같은 @page 13mm) ── */
      '#llano-rpt-print{display:none}',
      '@media print{',
      '@page{size:A4 portrait;margin:12mm 13mm}',
      'html.lr-printmode body>*{display:none!important}',
      'html.lr-printmode body>#llano-rpt-print{display:block!important}',
      'html.lr-printmode body{background:#fff!important;margin:0!important;padding:0!important}',
      'html.lr-printmode #llano-rpt-print .lr-card{border:0;box-shadow:none;margin:0;padding:0}',
      'html.lr-printmode #llano-rpt-print .lr-actions,html.lr-printmode #llano-rpt-print .lr-dambo-w{display:none!important}',
      'html.lr-printmode #llano-rpt-print .lr-head{padding-bottom:9px}',
      'html.lr-printmode #llano-rpt-print .lr-head h2{font-size:18px;margin-bottom:2px}',
      'html.lr-printmode #llano-rpt-print .lr-brand{margin-bottom:5px}',
      'html.lr-printmode #llano-rpt-print .lr-addr2{font-size:10px}',
      'html.lr-printmode #llano-rpt-print .lr-sum{padding:8px 11px;margin-top:8px}',
      'html.lr-printmode #llano-rpt-print .lr-sum-v{font-size:18px;margin:2px 0 1px}',
      'html.lr-printmode #llano-rpt-print .lr-warn{padding:9px 11px;margin-top:9px}',
      'html.lr-printmode #llano-rpt-print .lr-sec{margin:8px 0 3px;padding-bottom:4px}',
      'html.lr-printmode #llano-rpt-print .lr-ai{padding:8px 10px}',
      'html.lr-printmode #llano-rpt-print .lr-ai-row>div{padding:5px 8px}',
      'html.lr-printmode #llano-rpt-print .lr-foot{margin-top:8px;padding-top:6px;font-size:9px;line-height:1.45}',
      'html.lr-printmode #llano-rpt-print table.lr-t th,html.lr-printmode #llano-rpt-print table.lr-t td{padding:3.6px 6px;font-size:9.4px}',
      'html.lr-printmode #llano-rpt-print .lr-warn,html.lr-printmode #llano-rpt-print .lr-sum{break-inside:avoid;page-break-inside:avoid}',
      'html.lr-printmode #llano-rpt-print .lr-ai,html.lr-printmode #llano-rpt-print .lr-land{break-inside:avoid;page-break-inside:avoid}',
      'html.lr-printmode #llano-rpt-print table.lr-t tr{break-inside:avoid;page-break-inside:avoid}',
      'html.lr-printmode #llano-rpt-print .lr-warn,html.lr-printmode #llano-rpt-print .lr-sum,html.lr-printmode #llano-rpt-print .lr-chip{-webkit-print-color-adjust:exact;print-color-adjust:exact}',
      '}'
    ].join('');
    (document.head || document.documentElement).appendChild(css);
  }

  function allowed(label) {
    try {
      var A = global.LLANO_AUTH;
      if (A && typeof A.gate === 'function' && typeof A.isAuthorized === 'function' && !A.isAuthorized()) return A.gate(label);
    } catch (e) { /* 게이트가 없으면 그대로 진행 */ }
    return true;
  }

  function doPrint(j) {
    if (!j || j.ok !== true) return;
    if (!allowed('A4 1장 종합 리포트 인쇄')) return;
    ensureCss();
    var root = document.getElementById(PRINT_ID);
    if (!root) {
      root = document.createElement('div');
      root.id = PRINT_ID;
      document.body.appendChild(root);
    }
    root.innerHTML = html(j, { noPrint: true });
    document.documentElement.classList.add('lr-printmode');
    var done = function () {
      document.documentElement.classList.remove('lr-printmode');
      root.innerHTML = '';
      global.removeEventListener('afterprint', done);
    };
    global.addEventListener('afterprint', done);
    setTimeout(function () {
      try { global.print(); } catch (e) { done(); }
      setTimeout(done, 1500);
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

  /* 화면에 붙인 뒤 인쇄·담보 버튼 연결 (위임 등록은 한 번만) */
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
        if (j) { e.preventDefault(); doPrint(j); }
        return;
      }
      var db = t.closest('[data-lr-dambo]');
      if (db) { e.preventDefault(); fillDambo(db.closest('[data-lr-card]')); }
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
    return true;
  }

  global.LLANO_RPT = { html: html, mount: mount, print: doPrint, tradesHtml: tradesHtml, ensureCss: ensureCss, bind: bind };
})(typeof window !== 'undefined' ? window : globalThis);
