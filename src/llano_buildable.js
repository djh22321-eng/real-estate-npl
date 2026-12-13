/* ============================================================================
   LLANO — 토지 건축 가능 용도 · 법정 건폐율 / 용적률  (2026-12-10)
   ----------------------------------------------------------------------------
   · 브이월드 토지특성(용도지역) + 필지면적으로 「이 땅에 최대 얼마까지 건축할 수 있는지」를
     국토의 계획 및 이용에 관한 법률 시행령 제84조(건폐율) · 제85조(용적률) 상한으로 계산합니다.
   · 상한(maximum)입니다. 실제 허용 비율은 지자체 도시계획조례로 더 낮게 정해지는 경우가 많고,
     지구단위계획 · 도로 접면 · 개발행위허가에 따라 건축 자체가 제한될 수 있습니다.
     그래서 화면에는 항상 '법정 상한 · 조례 확인 필요' 안내를 함께 적습니다.
   · 값이 없으면 만들지 않습니다(용도지역·면적 미확인 → '확인 필요' 표기).
   ========================================================================== */
(function (global) {
  'use strict';

  var PYEONG = 3.305785;

  /* 시행령 제84조 건폐율 상한 / 제85조 용적률 범위(최소~최대).
     대표 건축 가능 용도는 용도지역별 건축법 시행령 제3조의4·별표1 허용 범위를 요약한 안내입니다. */
  var ZONE_LIST = [
    ['제1종전용주거지역', 50, 50, 100, '단독주택(제1·2종), 다가구주택'],
    ['제2종전용주거지역', 50, 50, 150, '단독주택, 연립·다세대주택'],
    ['제1종일반주거지역', 60, 100, 200, '단독·다가구·다세대·연립주택, 제1종 근린생활시설(일부)'],
    ['제2종일반주거지역', 60, 100, 250, '아파트·연립·다세대·단독주택, 근린생활시설(일부)'],
    ['제3종일반주거지역', 50, 100, 300, '아파트 등 공동주택, 근린생활시설, 업무시설(일부)'],
    ['준주거지역', 70, 200, 500, '공동주택(아파트), 근린생활시설, 업무·판매시설'],
    ['중심상업지역', 90, 200, 1500, '근린생활시설, 판매·업무시설, 숙박시설, 주상복합(조건)'],
    ['일반상업지역', 80, 200, 1300, '근린생활시설, 판매·업무시설, 숙박시설, 주상복합(조건)'],
    ['근린상업지역', 70, 200, 900, '근린생활시설, 판매시설, 업무시설(일부)'],
    ['유통상업지역', 80, 200, 1100, '유통시설(도매시장·물류), 판매·업무시설, 근린생활시설'],
    ['전용공업지역', 70, 150, 300, '공장, 창고시설'],
    ['일반공업지역', 70, 150, 350, '공장, 창고시설, 공업 관련 시설'],
    ['준공업지역', 70, 150, 400, '공장, 창고시설, 근린생활·업무시설(일부)'],
    ['보전녹지지역', 20, 50, 80, '원칙적 건축 제한 — 공원·운동시설 등 공공시설 일부'],
    ['생산녹지지역', 20, 50, 100, '농업·임업용 시설, 창고(일부)'],
    ['자연녹지지역', 20, 50, 100, '단독주택(조건), 창고·근린생활시설(일부)'],
    ['보전관리지역', 20, 50, 80, '농업·임업용 시설(축사·창고 등), 단독주택(일부)'],
    ['생산관리지역', 20, 50, 80, '농업·임업용 시설, 창고·공장(일부)'],
    ['계획관리지역', 40, 50, 100, '창고·공장·근린생활시설·단독주택 — 관리지역 중 건축 범위가 가장 넓음'],
    ['농림지역', 20, 50, 80, '농업·임업용 시설(축사·창고 등), 단독주택(일부 조건)'],
    ['자연환경보전지역', 20, 50, 80, '원칙적 건축 제한 — 보전·공공시설 일부']
  ];

  var ZONES = [];
  for (var zi = 0; zi < ZONE_LIST.length; zi++) {
    var z = ZONE_LIST[zi];
    ZONES.push({ name: z[0], bc: z[1], vlMin: z[2], vlMax: z[3], uses: z[4], kind: z[0].replace(/(지역)$/, '') });
  }

  var NOTE = '국토계획법 시행령 제84·85조 <b>법정 상한</b> 기준입니다 — 실제 건축 가능 여부·비율은 지자체 도시계획조례·지구단위계획·도로 접면·토지이음 확인이 필요합니다.';

  function num(v) { return Number(v) || 0; }
  function comma(v) {
    var n = Math.round(num(v));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  /* 소수점을 살린 채로 천단위 쉼표만 넣습니다 (183.4㎡ → 183.4㎡ · 55.5평) */
  function commaStr(s) {
    var parts = String(s).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }
  function m2txt(v) {
    var n = num(v);
    if (!n) return '';
    var r = Math.round(n * 10) / 10;
    var s = (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : r.toFixed(1);
    return commaStr(s) + '㎡';
  }
  function pyeongTxt(v) {
    var n = num(v);
    if (!n) return '';
    var p = Math.round(n / PYEONG * 10) / 10;
    var s = (Math.abs(p - Math.round(p)) < 1e-9) ? String(Math.round(p)) : p.toFixed(1);
    return commaStr(s) + '평';
  }
  function noData(txt) { return '<span class="nodata">' + txt + '</span>'; }

  /* 용도지역 문자열에서 표준 용도지역 하나를 찾습니다(가장 긴 이름 우선). */
  function find(zoneText) {
    var t = String(zoneText || '').replace(/[\s·,]/g, '');
    if (!t) return null;
    var best = null;
    for (var i = 0; i < ZONES.length; i++) {
      if (t.indexOf(ZONES[i].name) >= 0 && (!best || ZONES[i].name.length > best.name.length)) best = ZONES[i];
    }
    return best;
  }

  function zoneOf(c) {
    var ol = (c && c.ol) || {};
    if (ol.useZone) return String(ol.useZone);
    var b = c && c.b;
    if (b && b.zones && b.zones.length) return b.zones.join(' · ');
    if (ol.useZone) return String(ol.useZone);
    var j = c && c.j;
    var jz = j && j.officialLandPrice && j.officialLandPrice.useZone;
    return jz ? String(jz) : '';
  }

  function areaOf(c) {
    /* 2026-12-14 : 건축 상한은 '대지면적' 기준입니다. 예전에는 전용면적(c.areaValue)을 먼저 써서
       은마아파트 79㎡ 세대에 '최대 연면적 238㎡'처럼 엉뚱한 값이 나왔습니다. */
    var a = num(c && c.ol && c.ol.area);
    if (!a && c && c.b) a = num(c.b.platAreaAll) || num(c.b.platArea);
    if (!a && c && c.j) a = num(c.j.parcel && c.j.parcel.area);
    if (!a && c && c.landRep) a = num(c.landRep.area);
    if (!a && c && c.type === 'land') a = num(c && c.areaValue);
    return a;
  }

  /* 리포트 표에 들어갈 행 묶음 — [라벨, 값HTML] */
  function rows(c) {
    var out = [];
    var zt = zoneOf(c);
    var z = find(zt);
    var area = areaOf(c);
    if (!z) {
      out.push(['건축 가능 용도 (법정)', noData(zt ? ('용도지역 ‘' + zt + '’ — 상한 기준 확인 필요') : '용도지역 확인 후 계산 (토지이음·토지대장)')]);
      out.push(['법정 건폐율 · 용적률', noData('용도지역 미확인 — 토지이음에서 용도지역을 먼저 확인하세요')]);
      return out;
    }
    out.push(['건축 가능 용도 (법정)', '<b>' + escHtml(z.uses) + '</b> <span class="mini">' + escHtml(z.name) + ' · 국토계획법 상한</span>']);
    out.push(['법정 건폐율 · 용적률', '건폐율 <b>' + z.bc + '%</b> 이하 · 용적률 <b>' + z.vlMin + '~' + z.vlMax + '%</b> <span class="mini">시행령 제84·85조 상한</span>']);
    if (area > 0) {
      var floorMax = area * z.bc / 100;
      var grossMax = area * z.vlMax / 100;
      out.push(['최대 건축 가능 면적', '바닥 <b>' + m2txt(floorMax) + '</b> (' + pyeongTxt(floorMax) + ') · 연면적 <b>' + m2txt(grossMax) + '</b> (' + pyeongTxt(grossMax) + ')' +
        ' <span class="mini">대지 ' + m2txt(area) + ' (' + pyeongTxt(area) + ') 기준</span>']);
    } else {
      out.push(['최대 건축 가능 면적', noData('대지면적 확인 후 계산 — 건폐율 ' + z.bc + '% · 용적률 ' + z.vlMax + '% 적용 예정')]);
    }
    out.push(['건축 확인', '<span class="mini">' + NOTE + '</span>']);
    return out;
  }

  /* 다른 종류(주거·상가) 리포트의 권리 표에 넣는 한 줄 요약 */
  function summaryRow(c) {
    var z = find(zoneOf(c));
    if (!z) return null;
    var area = areaOf(c);
    var txt = '<b>' + escHtml(z.name) + '</b> · 건폐율 ' + z.bc + '% 이하 · 용적률 ' + z.vlMin + '~' + z.vlMax + '%';
    if (area > 0) txt += ' <span class="mini">→ 최대 연면적 ' + m2txt(area * z.vlMax / 100) + ' (' + pyeongTxt(area * z.vlMax / 100) + ')</span>';
    txt += ' <span class="mini">법정 상한 · 조례 확인</span>';
    return ['토지 건축 상한 (법정)', txt];
  }

  /* 표 밖에 따로 붙이는 안내문 */
  function noteHtml() {
    return '<p class="rp-note">🏗️ ' + NOTE + '</p>';
  }

  function escHtml(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  /* 계산 한 건 — 스크립트·검수용 */
  function calc(zoneText, areaSqm) {
    var z = find(zoneText);
    if (!z) return null;
    var a = num(areaSqm);
    return {
      zone: z.name, bc: z.bc, vlMin: z.vlMin, vlMax: z.vlMax, uses: z.uses, area: a,
      floorMax: a > 0 ? a * z.bc / 100 : 0,
      grossMax: a > 0 ? a * z.vlMax / 100 : 0
    };
  }

  global.LLANO_BUILDABLE = {
    version: '1.0',
    zones: ZONES,
    note: NOTE,
    find: find,
    zoneOf: zoneOf,
    areaOf: areaOf,
    rows: rows,
    summaryRow: summaryRow,
    noteHtml: noteHtml,
    calc: calc,
    m2txt: m2txt,
    pyeongTxt: pyeongTxt
  };
})(typeof window !== 'undefined' ? window : globalThis);
