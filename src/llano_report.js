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

  function html(j, opt) {
    opt = opt || {};
    if (!j || j.ok !== true) return '';
    ensureCss(); bind();   // html()만 쓰는 화면(1초 진단·5종 2단계)에서도 스타일·인쇄 버튼이 살아 있게
    var t = j.trades || {};
    var b = (j.bldg && j.bldg.ok) ? j.bldg : null;
    var ap = j.aiAppraisal || null;
    var geo = j.geo || {};
    var addr = j.addr || [geo.sido && geo.sido.name, geo.sigungu && geo.sigungu.name, geo.dong, geo.jibun].filter(Boolean).join(' ');
    var resi = resiOf(t);
    var resiLabel = resi ? resi.label : '주거';
    var ai = '';
    if (ap && ap.total) {
      ai = '<div class="lr-ai">' +
        '<div class="lr-ai-h"><b>🤖 LLANO AI 추정 감정가</b><span class="lr-tag">추정</span><span class="lr-conf lr-' + conf(ap.confidence) + '">신뢰도 ' + esc(conf(ap.confidence)) + '</span></div>' +
        '<div class="lr-ai-v">' + esc(won(ap.total)) + '</div>' +
        '<div class="lr-ai-p">평당 <b>' + esc(perPyeongTxt(ap.perPyeong)) + '</b>' +
        (ap.areaValue ? ' · ' + esc(ap.areaLabel) + ' ' + esc(m2(ap.areaValue)) : '') +
        (ap.range && ap.range.min && ap.range.max ? ' · 참고범위 ' + esc(won(ap.range.min)) + '~' + esc(won(ap.range.max)) : '') + '</div>' +
        '<div class="lr-ai-b">' + esc(ap.basis || '') + '</div>' +
        '<div class="lr-ai-n">' + esc(ap.confidenceNote || '') + ' ' + esc(ap.note || '') + '</div>' +
        '</div>';
    } else if (ap) {
      ai = '<div class="lr-ai lr-ai-x">' +
        '<div class="lr-ai-h"><b>🤖 LLANO AI 추정 감정가</b><span class="lr-tag">추정</span><span class="lr-conf lr-하">산출 보류</span></div>' +
        '<div class="lr-ai-b">' + esc(ap.basis || '실거래·면적 자료가 부족해 금액을 계산하지 않았습니다.') + '</div>' +
        (ap.comparable && ap.comparable.total ? '<div class="lr-ai-p">참고액 <b>' + esc(won(ap.comparable.total)) + '</b> <em style="font-style:normal;font-weight:700;color:#64748B;font-size:11px">' + esc(ap.comparable.label) + '</em></div>' : '') +
        (ap.perPyeong ? '<div class="lr-ai-p">같은 동 참고 평당 <b>' + esc(perPyeongTxt(ap.perPyeong)) + '</b></div>' : '') +
        '<div class="lr-ai-n">' + esc(ap.confidenceNote || '') + '</div></div>';
    } else {
      ai = '<div class="lr-ai lr-ai-x"><div class="lr-ai-h"><b>🤖 LLANO AI 추정 감정가</b><span class="lr-tag">추정</span></div>' +
        '<div class="lr-ai-b">이 응답에는 AI 추정 감정가가 없습니다. 주소를 다시 조회해 주세요.</div></div>';
    }

    var land = t.land || null, nrg = t.nrg || null;
    var ol = j.officialLandPrice || {};
    var eum = ol.euminUrl || 'https://www.eum.go.kr/';
    var printBtn = opt.noPrint ? '' : '<button type="button" class="lr-print" data-lr-print="1">🖨️ A4 1장 종합 리포트 인쇄 / PDF</button>';
    // 같은 화면에 리포트가 여러 개 있어도 각 카드가 자기 주소의 응답으로 인쇄되게 주소별로 기억합니다.
    var key = String(addr);
    try { (global.__LLANO_BY_ADDR = global.__LLANO_BY_ADDR || {})[key] = j; } catch (e0) { /* 무시 */ }

    return '<div class="lr-card" data-lr-card="1" data-lr-key="' + esc(key) + '">' +
      '<div class="lr-head"><div class="lr-t"><b>🧾 LLANO 종합 리포트</b><span>AI 추정 감정가 · 실거래(주거·토지·상업) · 주변 시세 · 건축물대장 · 공시지가</span></div>' + printBtn + '</div>' +
      '<div class="lr-sub">' + esc(addr) + (j.resolved && j.resolved.jibunAddr ? ' · <em>도로명→지번 ' + esc(j.resolved.jibunAddr) + '</em>' : '') + ' · ' + esc(atTxt(j.fetchedAt)) + ' 조회</div>' +
      ai +
      '<div class="lr-sec"><b>② 실거래가</b><span>국토교통부 실거래(최근 6개월) · 같은 지번 우선, 없으면 같은 동</span></div>' +
      '<table class="lr-t"><thead><tr><th>구분</th><th>표본</th><th class="r">중위 평당</th><th class="r">중위 거래액</th><th>최근 거래</th><th class="r">면적</th></tr></thead><tbody>' +
      tradeRow(resiLabel + ' (주거)', resi ? resi.t : null, resi) +
      tradeRow('토지', land, null) +
      tradeRow('상업·업무용', nrg, null) +
      '</tbody></table>' +
      (opt.compact ? '' :
      '<div class="lr-sec"><b>③ 주변 시세 범위</b><span>같은 동 최근 거래 평당가 최저~최고 (중위)</span></div>' +
      '<table class="lr-t lr-rng"><thead><tr><th>구분</th><th class="r">최저</th><th class="r">중위</th><th class="r">최고</th></tr></thead><tbody>' +
      rangeRow(resiLabel + ' (주거)', resi ? resi.t : null, resi) +
      rangeRow('토지', land, null) +
      rangeRow('상업·업무용', nrg, null) +
      '</tbody></table>') +
      (opt.compact ? '' :
      '<div class="lr-sec"><b>④ 건축물대장 요약</b><span>' + (b && b.name ? esc(b.name) : '건축물대장') + '</span></div>' +
      '<div class="lr-chips">' + bldgChips(b) + '</div>') +
      (opt.compact ? '' :
      '<div class="lr-sec"><b>⑤ 공시지가</b><span>브이월드 연동 예정 (12/7 점검 후)</span></div>') +
      '<div class="lr-ol"' + (opt.compact ? ' style="margin-top:8px"' : '') + '>📌 ' + esc(ol.note || '토지이음에서 이 지번의 공시지가를 바로 확인할 수 있습니다.') +
      ' <a href="' + esc(eum) + '" target="_blank" rel="noopener">🗺️ 토지이음에서 바로 확인 ↗</a>' +
      (ol.priceUrl ? ' · <a href="' + esc(ol.priceUrl) + '" target="_blank" rel="noopener">공시가격 알림이 ↗</a>' : '') + '</div>' +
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
      '.lr-card{--lr-navy:#0F2A4A;--lr-line:#CBD5E1;--lr-gray:#475569;border:1.5px solid var(--lr-line);border-radius:14px;background:#fff;padding:16px 16px 12px;margin:12px 0;box-shadow:0 1px 2px rgba(15,42,74,.05);font-family:Pretendard,"Noto Sans KR",system-ui,sans-serif;color:#0F172A}',
      '.lr-card *{box-sizing:border-box}',
      '.lr-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between;border-bottom:2px solid var(--lr-navy);padding-bottom:8px}',
      '.lr-head .lr-t{display:flex;flex-direction:column;gap:2px}',
      '.lr-head b{font-size:17px;font-weight:900;color:var(--lr-navy);letter-spacing:-.3px}',
      '.lr-head span{font-size:11.5px;color:#64748B;font-weight:700}',
      '.lr-print{flex:0 0 auto;background:var(--lr-navy);color:#fff;border:0;border-radius:9px;padding:10px 14px;font-size:13px;font-weight:800;cursor:pointer}',
      '.lr-print:hover{background:#163C66}',
      '.lr-sub{font-size:12px;color:#334155;font-weight:700;margin:8px 0 10px}',
      '.lr-sub em{font-style:normal;color:#64748B;font-weight:600}',
      '.lr-ai{border:1.5px solid #0F2A4A;border-radius:12px;background:linear-gradient(180deg,#F8FAFC,#EEF3F9);padding:12px 14px;margin-bottom:12px}',
      '.lr-ai-x{background:#FAFAF9;border-color:#CBD5E1}',
      '.lr-ai-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.lr-ai-h b{font-size:13.5px;font-weight:900;color:#0F2A4A}',
      '.lr-tag{font-size:10.5px;font-weight:800;color:#B45309;border:1px solid #FCD34D;background:#FFFBEB;border-radius:5px;padding:1px 5px}',
      '.lr-conf{font-size:10.5px;font-weight:800;border-radius:5px;padding:1px 6px;border:1px solid}',
      '.lr-conf.lr-상{color:#047857;border-color:#6EE7B7;background:#ECFDF5}',
      '.lr-conf.lr-중{color:#B45309;border-color:#FCD34D;background:#FFFBEB}',
      '.lr-conf.lr-하{color:#B91C1C;border-color:#FCA5A5;background:#FEF2F2}',
      '.lr-ai-v{font-size:26px;font-weight:900;color:#0F2A4A;letter-spacing:-.6px;margin:6px 0 2px}',
      '.lr-ai-p{font-size:12.5px;color:#1E293B;font-weight:800}',
      '.lr-ai-p b{color:#0F2A4A}',
      '.lr-ai-b{font-size:11.5px;color:#334155;font-weight:700;margin-top:5px;line-height:1.5}',
      '.lr-ai-n{font-size:10.5px;color:#64748B;font-weight:600;margin-top:4px;line-height:1.45}',
      '.lr-sec{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:12px 0 5px;border-left:4px solid #0F2A4A;padding-left:8px}',
      '.lr-sec b{font-size:13px;font-weight:900;color:#0F2A4A}',
      '.lr-sec span{font-size:10.5px;color:#64748B;font-weight:700}',
      'table.lr-t{width:100%;border-collapse:collapse;font-size:11.5px}',
      'table.lr-t th,table.lr-t td{border:1px solid #E2E8F0;padding:5px 7px;text-align:left;vertical-align:middle}',
      'table.lr-t thead th{background:#F1F5F9;color:#334155;font-weight:800;font-size:10.5px}',
      'table.lr-t tbody th{background:#F8FAFC;color:#0F172A;font-weight:800;white-space:nowrap}',
      'table.lr-t td.r,table.lr-t th.r{text-align:right;white-space:nowrap}',
      'table.lr-t td.b{font-weight:900;color:#0F2A4A}',
      'table.lr-t td.lr-none{color:#64748B;font-weight:600}',
      '.lr-chips{display:flex;flex-wrap:wrap;gap:5px}',
      '.lr-chip{font-size:11px;border:1px solid #E2E8F0;background:#FAFBFC;border-radius:7px;padding:4px 7px;color:#0F172A;font-weight:700}',
      '.lr-chip em{font-style:normal;color:#64748B;font-weight:700;margin-right:4px;font-size:10px}',
      '.lr-chip.lr-warn{color:#B45309;background:#FFFBEB;border-color:#FCD34D}',
      '.lr-ol{font-size:11.5px;color:#334155;font-weight:700;background:#FAFBFC;border:1px dashed #CBD5E1;border-radius:8px;padding:7px 9px;line-height:1.55}',
      '.lr-ol a{color:#1D4ED8;font-weight:800;text-decoration:underline}',
      '.lr-foot{font-size:10.5px;color:#64748B;font-weight:600;margin-top:10px;line-height:1.5;border-top:1px solid #E2E8F0;padding-top:7px}',
      '.lr-dambo-w{margin-top:10px;text-align:right}',
      '.lr-dambo{background:#237F38;color:#fff;border:0;border-radius:9px;padding:11px 16px;font-size:13.5px;font-weight:900;cursor:pointer}',
      '.lr-dambo:hover{background:#1B6B2E}',
      '.lr-lite-card{border:1px solid #E2E8F0;border-radius:12px;background:#fff;padding:10px 12px;margin:10px 0}',
      'table.lr-t.lr-rng th:first-child{width:34%}',
      'table.lr-t.lr-rng td:nth-child(n+2){width:22%}',
      /* ── A4 1장 인쇄 ── */
      '#llano-rpt-print{display:none}',
      '@media print{',
      '@page{size:A4 portrait;margin:9mm 10mm}',
      'html.lr-printmode body>*{display:none!important}',
      'html.lr-printmode body>#llano-rpt-print{display:block!important}',
      'html.lr-printmode body{background:#fff!important;margin:0!important;padding:0!important}',
      'html.lr-printmode #llano-rpt-print .lr-card{border:0;box-shadow:none;margin:0;padding:0;border-radius:0}',
      'html.lr-printmode #llano-rpt-print .lr-print,html.lr-printmode #llano-rpt-print .lr-dambo-w{display:none!important}',
      'html.lr-printmode #llano-rpt-print .lr-head{border-bottom:2px solid #0F2A4A}',
      'html.lr-printmode #llano-rpt-print .lr-head b{font-size:15pt}',
      'html.lr-printmode #llano-rpt-print .lr-ai-v{font-size:20pt}',
      'html.lr-printmode #llano-rpt-print .lr-sec{margin:5px 0 3px}',
      'html.lr-printmode #llano-rpt-print table.lr-t{margin-bottom:2px}',
      'html.lr-printmode #llano-rpt-print table.lr-t th,html.lr-printmode #llano-rpt-print table.lr-t td{padding:3.4px 6px;font-size:9.2pt}',
      'html.lr-printmode #llano-rpt-print .lr-ai{padding:7px 9px;margin-bottom:6px}',
      'html.lr-printmode #llano-rpt-print .lr-ai-b{font-size:8.2pt}',
      'html.lr-printmode #llano-rpt-print .lr-ai-n{font-size:7.4pt}',
      'html.lr-printmode #llano-rpt-print .lr-chip{font-size:7.8pt;padding:2px 5px}',
      'html.lr-printmode #llano-rpt-print .lr-ol,html.lr-printmode #llano-rpt-print .lr-foot{font-size:7.4pt}',
      'html.lr-printmode #llano-rpt-print .lr-print,.lr-card [data-lr-print]{display:none!important}',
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
