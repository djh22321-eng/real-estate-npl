/* ============================================================================
   LLANO — 다중 지번 일괄 권리분석  (2026-12-10)
   ----------------------------------------------------------------------------
   · 한 번에 여러 필지(지번)를 넣으면 필지마다 순서대로 조회해서
       ① 맨 위에 「📊 다중 지번 통합 합산 요약표」 — 총 필지 수 · 대지면적 합계 ·
          개별공시지가 합계 · AI 추정 감정가 합계 · 필지별 지목/경매·공매·NPL 상태
       ② 그 아래에 필지별 상세 권리분석 카드 (기존 LLANO_RPT 리포트 그대로)
     를 보여 줍니다.
   · 입력 예)  경기 용인시 처인구 이동읍 천리 975-1, 975-2
               경기 용인시 처인구 이동읍 천리 975-1
               경기 용인시 처인구 이동읍 천리 975-2      (줄바꿈)
   · 주소 안의 쉼표('테헤란로 123, 101동 1001호')는 필지 구분이 아니므로 나누지 않습니다.
   · 값은 /lookup(중계 서버) 응답에서 실제로 받은 것만 씁니다. 없으면 '미확인'.
   ========================================================================== */
(function (global) {
  'use strict';

  var PYEONG = 3.305785;
  var API = 'https://llano-api.djh22321.workers.dev';
  var CSS_ID = 'llano-multi-css';
  var MAX_PARCELS = 20;

  var SIDO_RE = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/;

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
  function wonS(v) {
    var n = Math.round(num(v));
    if (!n) return '—';
    var a = Math.abs(n), eok = Math.floor(a / 100000000), man = Math.round((a % 100000000) / 10000);
    if (eok >= 100) return comma(eok) + '억';
    if (eok) return comma(eok) + '억' + (man >= 500 ? ' ' + comma(man) + '만' : '');
    return comma(man) + '만';
  }
  function commaStr(s) {
    var parts = String(s).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }
  function m2txt(v) {
    var n = num(v);
    if (!n) return '—';
    var r = Math.round(n * 10) / 10;
    return commaStr(Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : r.toFixed(1)) + '㎡';
  }
  function pyeongTxt(v) {
    var n = num(v);
    if (!n) return '';
    var p = Math.round(n / PYEONG * 10) / 10;
    return commaStr(Math.abs(p - Math.round(p)) < 1e-9 ? String(Math.round(p)) : p.toFixed(1)) + '평';
  }

  /* ───────────── 입력 나누기 ───────────── */
  /* 쉼표 뒤 조각이 '필지'처럼 생겼을 때만 새 필지로 봅니다. */
  function looksParcelPiece(s) {
    var t = String(s || '').trim();
    if (!t) return false;
    if (/^\d+(?:-\d+)?\s*(번지|번)?$/.test(t)) return true;                 /* 975-2 · 12번지 */
    if (/^[가-힣]{1,10}(?:동|읍|면|리|가)\s*\d+(?:-\d+)?\s*(번지|번)?$/.test(t)) return true;  /* 천리 975-2 */
    if (SIDO_RE.test(t)) return true;                                       /* 경기 용인시 … */
    return false;
  }

  function splitText(text) {
    var out = [];
    String(text || '').replace(/\r/g, '').split(/\n/).forEach(function (line) {
      line.split(/[;\uFF1B]/).forEach(function (seg) {
        seg = String(seg || '').trim();
        if (!seg) return;
        var parts = seg.split(/\s*[,，]\s*/);
        var cur = parts[0];
        for (var i = 1; i < parts.length; i++) {
          var nx = String(parts[i] || '').trim();
          if (!nx) continue;
          if (looksParcelPiece(nx)) { out.push(cur.trim()); cur = nx; }
          else cur = cur + ', ' + nx;          /* 주소 안의 쉼표 (101동 1001호 등) */
        }
        out.push(String(cur || '').trim());
      });
    });
    return out.filter(function (x) { return x && /\d/.test(x); });
  }

  /* '975-1~975-3' 같은 범위를 펼칩니다(최대 20필지). */
  function expandRange(tok) {
    var m = String(tok).match(/^(\d+)\s*-\s*(\d+)\s*~\s*(?:(\d+)\s*-\s*)?(\d+)$/);
    if (!m) return [tok];
    var bun1 = Number(m[1]), ji1 = Number(m[2]);
    var bun2 = m[3] ? Number(m[3]) : bun1;
    var ji2 = Number(m[4]);
    if (bun1 !== bun2 || ji2 < ji1 || (ji2 - ji1) > MAX_PARCELS) return [tok];
    var list = [];
    for (var i = ji1; i <= ji2; i++) list.push(bun1 + '-' + i);
    return list;
  }

  /* 두 번째부터 '975-2' 처럼 번지만 쓴 경우 앞 필지의 '시·도 시·군·구 동·리'를 붙입니다. */
  function applyPrefix(list) {
    if (list.length < 2) return list;
    var first = list[0];
    var m = first.match(/^(.*?)(\d+(?:-\d+)?)\s*(번지|번)?$/);
    var prefix = m ? String(m[1] || '').replace(/[\s,]+$/, '') : '';
    var out = [first];
    for (var i = 1; i < list.length; i++) {
      var t = String(list[i]).trim();
      if (/^\d+(?:-\d+)?\s*(번지|번)?$/.test(t)) {
        out.push(prefix ? prefix + ' ' + t.replace(/\s*(번지|번)$/, '') : t);
        continue;
      }
      if (/^[가-힣]{1,10}(?:동|읍|면|리|가)\s*\d+(?:-\d+)?\s*(번지|번)?$/.test(t) && !SIDO_RE.test(t)) {
        /* 동·리부터 적은 경우 — 같은 시·군·구까지 붙입니다. */
        var base = prefix.replace(/\s*[가-힣0-9]+(?:동|읍|면|리|가)$/, '').trim();
        out.push((base ? base + ' ' : '') + t);
        continue;
      }
      out.push(t);
    }
    return out;
  }

  function parse(text) {
    var raw = [];
    splitText(text).forEach(function (tok) {
      expandRange(tok).forEach(function (x) { raw.push(x); });
    });
    var list = applyPrefix(raw);
    return list.slice(0, MAX_PARCELS);
  }

  /* 입력이 '여러 필지'인지 — 2개 이상이고, 두 개 이상이 번지/주소 꼴일 때만 */
  function isMulti(text) {
    var s = String(text || '');
    if (!s) return false;
    var list = parse(s);
    if (list.length < 2) return false;
    var ok = list.filter(function (x) { return /\d/.test(x) && (SIDO_RE.test(x) || /(동|읍|면|리|가)\s*\d/.test(x) || /^\d/.test(x)); });
    return ok.length >= 2;
  }

  /* ───────────── 스타일 ───────────── */
  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement('style');
    st.id = CSS_ID;
    st.textContent = [
      '.ml-wrap{max-width:1100px;margin:14px auto 0}',
      '.ml-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#065F46;color:#fff;border-radius:12px;padding:10px 14px;font-size:13.5px;font-weight:900;letter-spacing:-.01em}',
      '.ml-bar b{color:#fff}.ml-bar a{color:#D1FAE5;text-decoration:underline;font-weight:800;font-size:12.5px}',
      '.ml-prog{border:2px dashed #86EFAC;background:#F0FDF4;border-radius:14px;padding:14px 16px;margin:12px 0;display:flex;gap:12px;align-items:center}',
      '.ml-prog .sp{width:22px;height:22px;border-radius:50%;border:3px solid #BBF7D0;border-top-color:#15803D;animation:mlspin .8s linear infinite;flex:0 0 auto}',
      '@keyframes mlspin{to{transform:rotate(360deg)}}',
      '.ml-prog b{display:block;font-size:14.5px;color:#065F46}.ml-prog span{display:block;font-size:12.8px;color:#334155;font-weight:700;margin-top:2px;line-height:1.5}',
      '.ml-sumcard{background:#fff;border:2px solid #15803D;border-radius:16px;overflow:hidden;margin:6px 0 18px;box-shadow:0 6px 20px rgba(6,95,70,.08)}',
      '.ml-sumhd{background:linear-gradient(180deg,#065F46,#047857);color:#fff;padding:12px 16px;display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.ml-sumhd b{font-size:16.5px;font-weight:900;letter-spacing:-.02em}.ml-sumhd span{font-size:12.5px;font-weight:800;color:#D1FAE5}',
      '.ml-sumscroll{overflow-x:auto;-webkit-overflow-scrolling:touch}',
      'table.ml-sum{width:100%;border-collapse:collapse;font-size:12.8px;min-width:860px}',
      'table.ml-sum th{background:#ECFDF5;color:#065F46;font-size:12px;font-weight:900;padding:8px 9px;border-bottom:2px solid #A7F3D0;text-align:left;white-space:nowrap}',
      'table.ml-sum td{padding:9px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-weight:700;vertical-align:top;line-height:1.45}',
      'table.ml-sum tr:nth-child(even) td{background:#FAFAF9}',
      'table.ml-sum td.n,table.ml-sum th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      'table.ml-sum td a{color:#065F46;font-weight:900;text-decoration:none}table.ml-sum td a:hover{text-decoration:underline}',
      'table.ml-sum tr.ml-total td{background:#F0FDF4!important;border-top:2px solid #15803D;font-weight:900;color:#065F46;font-size:13px}',
      'table.ml-sum .mini{display:block;font-size:11.5px;color:#64748B;font-weight:700;margin-top:1px}',
      '.ml-chips{display:flex;gap:4px;flex-wrap:wrap}',
      '.ml-chip{font-size:11px;font-weight:900;padding:2px 7px;border-radius:999px;border:1px solid #CBD5E1;color:#475569;background:#fff;white-space:nowrap}',
      '.ml-chip.on{background:#FEF2F2;border-color:#FCA5A5;color:#991B1B}',
      '.ml-chip.ob{background:#EFF6FF;border-color:#BFDBFE;color:#1E40AF}',
      '.ml-sumfoot{padding:10px 14px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#475569;font-weight:700;line-height:1.55}',
      '.ml-sumfoot b{color:#065F46}',
      '.ml-plist{margin-top:6px}',
      '.ml-p-h{display:flex;align-items:center;gap:9px;margin:26px 0 4px;padding:10px 14px;background:#0F172A;color:#fff;border-radius:12px 12px 0 0}',
      '.ml-p-h .no{flex:0 0 auto;width:26px;height:26px;border-radius:50%;background:#22C55E;color:#052E16;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:13px}',
      '.ml-p-h b{font-size:14.5px;font-weight:900;letter-spacing:-.01em}',
      '.ml-p-h span.tag{font-size:11.5px;font-weight:800;color:#A7F3D0}',
      '.ml-p-h a{margin-left:auto;color:#A7F3D0;font-size:12px;font-weight:800;text-decoration:none}',
      '.ml-p-body{border:1px solid #E2E8F0;border-top:0;border-radius:0 0 12px 12px;padding:6px 0 2px;background:#fff}',
      '.ml-err{border:2px solid #FCA5A5;background:#FEF2F2;border-radius:12px;padding:14px 16px;color:#7F1D1D;font-weight:800;font-size:13.5px;line-height:1.6}',
      '@media (max-width:640px){.ml-bar{font-size:12.5px}.ml-sumhd b{font-size:15px}table.ml-sum{font-size:12px;min-width:760px}}',
      '@media print{.ml-prog{display:none!important}.ml-p-h{-webkit-print-color-adjust:exact;print-color-adjust:exact}.ml-sumcard{break-inside:avoid}}'
    ].join('\n');
    (document.head || document.body).appendChild(st);
  }

  /* ───────────── 값 뽑기 ───────────── */
  function metrics(j, addr) {
    var ol = j.officialLandPrice || {};
    var ap = j.aiAppraisal || {};
    var b = (j.bldg && j.bldg.ok) ? j.bldg : null;
    var geo = j.geo || {};
    var jibunAddr = (j.resolved && j.resolved.jibunAddr) || j.addr || addr || '';
    var area = num(ol.area) || num(ap.areaValue) || num(b && (b.platAreaAll || b.platArea)) || 0;
    var perM2 = num(ol.pricePerM2) || 0;
    var gongsi = num(ol.value) || (area && perM2 ? Math.round(area * perM2) : 0);
    var ai = num(ap.total) || 0;
    var au = j.auction || {};
    var auDetail = au.detail || null;
    var auCount = (au.items && au.items.length) ? au.items.length : 0;
    var obSame = ((j.onbid && j.onbid.items) || []).filter(function (x) { return x && x.sameJibun; });
    var zone = ol.useZone || (b && b.zones && b.zones.length ? b.zones.join(' · ') : '');
    return {
      addr: addr, jibunAddr: jibunAddr,
      jibuk: ol.jibuk || (b && b.jimok) || '',
      area: area, perM2: perM2, gongsi: gongsi, gongsiYear: ol.priceYear || '',
      ai: ai, aiOk: !!ai, perPyeong: num(ap.perPyeong),
      zone: zone,
      auction: auDetail && auDetail.caseNo ? String(auDetail.caseNo) : (auCount ? '후보 ' + auCount + '건' : ''),
      auctionOn: !!(auDetail && auDetail.caseNo),
      onbid: obSame.length, npl: '대조 전',
      useSittn: ol.useSittn || '', terrain: ol.terrain || '',
      ok: j.ok !== false
    };
  }

  function bldCell(m) {
    var B = global.LLANO_BUILDABLE;
    if (!B || !m.zone) return '<span style="color:#94A3B8">용도지역 미확인</span>';
    var z = B.find(m.zone);
    if (!z) return esc(m.zone);
    var txt = '<b>' + esc(z.name) + '</b><span class="mini">건폐 ' + z.bc + '% 이하 · 용적 ' + z.vlMin + '~' + z.vlMax + '%</span>';
    if (m.area > 0) txt += '<span class="mini">최대 연면적 ' + m2txt(m.area * z.vlMax / 100) + ' (' + pyeongTxt(m.area * z.vlMax / 100) + ')</span>';
    return txt;
  }

  function chips(m) {
    var out = '<div class="ml-chips">';
    out += m.auctionOn ? '<span class="ml-chip on">경매 ' + esc(m.auction) + '</span>'
      : (m.auction ? '<span class="ml-chip on">경매 ' + esc(m.auction) + '</span>' : '<span class="ml-chip">경매 없음</span>');
    out += m.onbid > 0 ? '<span class="ml-chip ob">공매 ' + m.onbid + '건</span>' : '<span class="ml-chip">공매 없음</span>';
    out += '<span class="ml-chip">NPL ' + esc(m.npl) + '</span>';
    out += '</div>';
    return out;
  }

  function summaryHtml(list) {
    var rows = '';
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m) {
        rows += '<tr data-ml-row="' + i + '"><td>' + (i + 1) + '</td><td colspan="7" style="color:#94A3B8;font-weight:700">조회 중…</td></tr>';
        continue;
      }
      rows += '<tr data-ml-row="' + i + '">' +
        '<td>' + (i + 1) + '</td>' +
        '<td><a href="#ml-p' + (i + 1) + '">' + esc(m.jibunAddr || m.addr) + '</a></td>' +
        '<td>' + (m.jibuk ? esc(m.jibuk) : '<span style="color:#94A3B8">—</span>') + '</td>' +
        '<td class="n">' + (m.area ? m2txt(m.area) + '<span class="mini">' + pyeongTxt(m.area) + '</span>' : '—') + '</td>' +
        '<td class="n">' + (m.gongsi ? wonS(m.gongsi) + '<span class="mini">' + (m.perM2 ? comma(m.perM2) + '원/㎡' : '') + (m.gongsiYear ? ' · ' + esc(m.gongsiYear) + '년' : '') + '</span>' : '<span style="color:#94A3B8">미확인</span>') + '</td>' +
        '<td class="n">' + (m.ai ? wonS(m.ai) : '<span style="color:#94A3B8">산출 보류</span>') + '</td>' +
        '<td>' + bldCell(m) + '</td>' +
        '<td>' + chips(m) + '</td>' +
        '</tr>';
    }
    return '<div class="ml-sumcard" id="mlSum">' +
      '<div class="ml-sumhd"><b>📊 다중 지번 통합 합산 요약표</b><span id="mlSumCount">' + list.length + '필지</span></div>' +
      '<div class="ml-sumscroll"><table class="ml-sum"><thead><tr>' +
      '<th>#</th><th>지번</th><th>지목</th><th class="n">대지면적</th><th class="n">개별공시지가액</th><th class="n">AI 추정 감정가</th><th>용도지역 · 건폐/용적</th><th>경매 · 공매 · NPL</th>' +
      '</tr></thead><tbody>' + rows + '<tr class="ml-total" id="mlTotal"><td colspan="8">조회한 필지의 값을 합산하고 있습니다…</td></tr></tbody></table></div>' +
      '<div class="ml-sumfoot" id="mlSumFoot">※ 대지면적·개별공시지가는 브이월드 토지특성·개별공시지가 공개자료, AI 추정 감정가는 실거래 기반 추정치입니다. 합계는 <b>값이 확인된 필지만</b> 더했습니다 — 확인되지 않은 필지는 합계에서 빠져 있습니다.</div>' +
      '</div>';
  }

  function totalsHtml(list) {
    var n = list.filter(Boolean).length;
    var area = 0, gongsi = 0, ai = 0, gArea = 0, aArea = 0, miss = [];
    list.forEach(function (m, i) {
      if (!m) { miss.push(i + 1); return; }
      if (m.area) area += m.area;
      if (m.gongsi) gongsi += m.gongsi;
      if (m.ai) { ai += m.ai; aArea += m.area; }
      if (m.area) gArea += m.area;
    });
    var auN = list.filter(function (m) { return m && m.auction; }).length;
    var obN = list.filter(function (m) { return m && m.onbid > 0; }).length;
    return '<td>합계</td><td>총 ' + n + '필지' + (miss.length ? ' (미확인 ' + miss.length + ')' : '') + '</td><td>—</td>' +
      '<td class="n">' + m2txt(area) + '<span class="mini">' + pyeongTxt(area) + '</span></td>' +
      '<td class="n">' + (gongsi ? wonS(gongsi) : '—') + '</td>' +
      '<td class="n">' + (ai ? wonS(ai) : '—') + '</td>' +
      '<td colspan="2">경매 <b>' + auN + '</b>필지 · 공매 <b>' + obN + '</b>필지</td>';
  }

  /* ───────────── 실행 ───────────── */
  function lookup(addr) {
    var url = API + '/lookup?addr=' + encodeURIComponent(addr) + '&months=6';
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function run(text, opts) {
    opts = opts || {};
    ensureCss();
    var target = opts.target || document.getElementById('heroRpt');
    if (!target) return false;
    var list = parse(text);
    if (list.length < 2) return false;

    var metricsList = new Array(list.length);
    var reports = new Array(list.length);

    var progId = 'mlProg';
    target.hidden = false;
    target.innerHTML =
      '<div class="ml-wrap">' +
      '<div class="ml-bar"><span>📑 <b>다중 지번 · ' + list.length + '필지</b> 통합 권리분석 — 조회 시점 기준</span>' +
      '<a href="' + (opts.anchor || '#heroRpt') + '" onclick="return false">위로 ↑</a></div>' +
      '<div class="ml-prog" id="' + progId + '"><span class="sp" aria-hidden="true"></span>' +
      '<div><b id="mlProgTtl">1 / ' + list.length + ' 필지 조회 중…</b>' +
      '<span id="mlProgSub">' + esc(list[0]) + ' — 건축물대장 · 실거래 · 공시지가 · 경매/공매를 조회합니다. 필지 수만큼 차례로 조회하므로 조금 걸립니다.</span></div></div>' +
      '<div id="mlSumHost">' + summaryHtml(metricsList) + '</div>' +
      '<div class="ml-plist" id="mlPList">' +
      list.map(function (a, i) {
        return '<div class="ml-p" id="ml-p' + (i + 1) + '" data-ml-idx="' + i + '">' +
          '<div class="ml-p-h"><span class="no">' + (i + 1) + '</span><b>' + esc(a) + '</b><span class="tag" data-ml-tag>대기</span>' +
          '<a href="#mlSum">합산표 ↑</a></div>' +
          '<div class="ml-p-body" data-ml-body><div class="ml-prog" style="margin:0"><span class="sp" aria-hidden="true"></span>' +
          '<div><b>조회 준비 중…</b><span>' + esc(a) + '</span></div></div></div></div>';
      }).join('') +
      '</div>' +
      '</div>';

    function q(id) { return document.getElementById(id); }
    function refreshSummary() {
      var host = q('mlSumHost');
      if (!host) return;
      var st = host.querySelector('.ml-sumscroll');
      var scrollLeft = st ? st.scrollLeft : 0;
      host.innerHTML = summaryHtml(metricsList);
      var st2 = host.querySelector('.ml-sumscroll');
      if (st2) st2.scrollLeft = scrollLeft;
    }
    function setProg(i, sub, total) {
      var t = q('mlProgTtl'), s = q('mlProgSub');
      if (t) t.textContent = (i + 1) + ' / ' + (total || list.length) + ' 필지 조회 중…';
      if (s) s.textContent = sub;
    }
    function finish() {
      var p = q(progId);
      if (p) p.parentNode.removeChild(p);
      var tot = q('mlTotal');
      if (tot) tot.innerHTML = totalsHtml(metricsList);
      var cnt = q('mlSumCount');
      if (cnt) cnt.textContent = list.length + '필지 · 총 ' + m2txt(metricsList.reduce(function (s, m) { return s + (m ? m.area : 0); }, 0));
      try { if (global.LLANO_RPT && LLANO_RPT.hydrate) LLANO_RPT.hydrate(target); } catch (e) { }
      try {
        var top = target.getBoundingClientRect().top + (global.pageYOffset || 0) - 64;
        global.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      } catch (e) { }
      try { if (opts.onDone) opts.onDone(metricsList, reports); } catch (e) { }
      try { global.__LLANO_MULTI_LAST = { list: list, metrics: metricsList }; } catch (e) { }
    }

    var idx = 0;
    function next() {
      if (idx >= list.length) { finish(); return; }
      var i = idx, addr = list[i];
      var body = target.querySelector('[data-ml-idx="' + i + '"] [data-ml-body]');
      var tag = target.querySelector('[data-ml-idx="' + i + '"] [data-ml-tag]');
      setProg(i, addr + ' — 조회 중입니다. (건축물대장 · 실거래 · 공시지가 · 경매/공매)', list.length);
      if (tag) tag.textContent = '조회 중';
      lookup(addr).then(function (j) {
        if (!j || j.ok === false) throw new Error((j && j.reason) || '주소를 확인하지 못했습니다');
        var m = metrics(j, addr);
        metricsList[i] = m;
        var reg = [];
        try { reg = (global.LLANO_FIND_CASES ? global.LLANO_FIND_CASES(m.jibunAddr, '') : []) || []; } catch (e) { reg = []; }
        var html = '';
        try { html = (global.LLANO_RPT && LLANO_RPT.html) ? LLANO_RPT.html(j, { reg: reg }) : ''; } catch (e) { html = ''; }
        reports[i] = { j: j, html: html, metrics: m };
        if (body) body.innerHTML = html || '<div class="ml-err">리포트를 만들지 못했습니다.</div>';
        if (tag) tag.textContent = '완료';
        refreshSummary();
        try { if (global.LLANO_RPT && LLANO_RPT.hydrate) LLANO_RPT.hydrate(body || target); } catch (e) { }
        idx++; next();
      }).catch(function (e) {
        metricsList[i] = null;
        if (body) body.innerHTML = '<div class="ml-err">⚠️ <b>' + esc(addr) + '</b> 를 조회하지 못했습니다.<br>' +
          esc((e && e.message) || '응답 없음') + '<br><span style="font-weight:700">지번을 조금 더 자세히(시·도 + 시·군·구 + 동·리 + 번지) 적어 주세요. 이 필지는 합계에서 빠집니다.</span></div>';
        if (tag) tag.textContent = '실패';
        refreshSummary();
        idx++; next();
      });
    }
    next();
    return true;
  }

  global.LLANO_MULTI = {
    version: '1.0',
    parse: parse,
    isMulti: isMulti,
    run: run,
    metrics: metrics,
    bindHeroUI: bindHeroUI
  };

  /* 메인 박스의 「여러 지번 한 번에」 입력칸 연결 */
  function bindHeroUI() {
    var tog = document.getElementById('heroMultiTog');
    var box = document.getElementById('heroMultiBox');
    var ta = document.getElementById('heroMultiAddr');
    var go = document.getElementById('heroMultiGo');
    if (!tog || !box || !ta || !go) return;
    if (tog.dataset.mlWired === '1') return;
    tog.dataset.mlWired = '1';
    tog.addEventListener('click', function () {
      var open = !!box.hidden;
      box.hidden = !open;
      tog.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { try { ta.focus(); } catch (e) { } }
    });
    go.addEventListener('click', function () {
      var v = String(ta.value || '').trim();
      if (!v) { try { ta.focus(); } catch (e) { } return; }
      if (isMulti(v)) {
        run(v, { target: document.getElementById('heroRpt'), anchor: '#heroRpt' });
        return;
      }
      /* 한 필지만 넣었으면 평소 메인 박스 조회로 */
      if (global.LLANO_HERO_LOOKUP) { global.LLANO_HERO_LOOKUP(v.replace(/\s+/g, ' ')); return; }
      run(v, { target: document.getElementById('heroRpt'), anchor: '#heroRpt' });
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindHeroUI);
    else bindHeroUI();
  }
})(typeof window !== 'undefined' ? window : globalThis);
