/* ============================================================================
   LLANO 주소·경매 매칭 가드  v1  (2026-12-05)
   ----------------------------------------------------------------------------
   왜 필요한가
     · '나주시 다시면 회진리56'(붙여 쓰기)처럼 주소를 붙여 쓰면 서버가 리·번지를
       떼어 내지 못해 엉뚱한 결과가 나왔습니다.  →  주소를 먼저 정규화합니다.
     · 경매마당 목록 매칭이 번지를 '부분 문자열'로 비교해
       '회진리 56' 에 '봉황면 만봉리 514-56' 사건이 붙었습니다.
       →  같은 동·리 + 같은 번지(본번-부번)일 때만 그 물건의 경매로 인정합니다.
     · 연립·다세대·오피스텔 실거래 API 는 법정동 필터가 비어 오는 경우가 있어
       '다시면 회진리' 조회에 '이창동·월태리·빛가람동' 거래가 딸려 왔습니다.
       →  다른 동·리 행이 섞인 계열은 그 물건의 시세로 쓰지 않고
          '해당 동·리 6개월 거래 없음 (시·군·구 참고)' 로 표시합니다.

   쓰는 방법
     · 이 파일을 index.html · analyzer.html 의 <head> 맨 앞에서 불러오면
       페이지의 모든 fetch('/lookup?addr=…') 요청과 응답을 자동으로 다룹니다.
     · 직접 부를 때:  LLANO_ADDR_GUARD.normAddr(주소)
                      LLANO_ADDR_GUARD.sanitize(응답JSON, 조회한주소)
   ========================================================================== */
(function (global) {
  'use strict';

  var V = 2;                       /* 2026-12-11 : 브이월드 JSONP 1회 재시도 */
  var MARK = '_llanoGuard';

  /* ───────── ① 주소 정규화 ───────── */
  function normAddr(s) {
    var t = String(s === undefined || s === null ? '' : s)
      .replace(/\u00a0/g, ' ')
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!t) return t;
    /* 한글 읍·면·동·리 뒤에 숫자가 바로 붙은 경우 (회진리56, 역삼동825, 봉천동123-4) */
    t = t.replace(/([가-힣](?:읍|면|동|리))(\d)/g, '$1 $2');
    /* 도로명 뒤에 건물번호가 붙은 경우 (테헤란로152, 봉은사로6길12)
       '강남대로84길'·'봉은사로6길'처럼 -길 번호가 붙은 도로명은 건드리지 않습니다. */
    t = t.replace(/([가-힣](?:로|길))(\d+(?:-\d+)?)(?!\s*(?:번)?길)/g, '$1 $2');
    /* 산 지번 붙여 쓰기 (회진리산12 → 회진리 산 12) */
    t = t.replace(/([가-힣](?:리|동|면|읍))\s*산(\d)/g, '$1 산 $2');
    /* '340번지' → '340' */
    t = t.replace(/(\d)\s*번지/g, '$1');
    return t.replace(/\s+/g, ' ').trim();
  }

  /* ───────── ② 주소 쪼개기 ───────── */
  function tokens(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[,;/·]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim().split(' ').filter(Boolean);
  }
  var DONG_RE = /^[가-힣]{1,10}(?:읍|면|리|동)$/;

  function normJibun(v) {
    var m = /(\d{1,5})(?:\s*-\s*(\d{1,5}))?/.exec(String(v === undefined || v === null ? '' : v));
    if (!m) return '';
    var bun = m[1].replace(/^0+(?=\d)/, '');
    var ji = m[2] === undefined ? '0' : String(m[2]).replace(/^0+(?=\d)/, '');
    return ji === '0' ? bun : bun + '-' + ji;
  }

  /* 주소 문자열 → { dong:[읍·면·동·리…], jibun:'본번-부번', ho:'호' } */
  function addrParts(s) {
    var list = tokens(s), dong = [], jibun = '', ho = '';
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      var m = /^([가-힣]{1,10}(?:읍|면|리|동))(\d{1,5}(?:-\d{1,5})?)$/.exec(x);   /* 회진리56 */
      if (m) { dong.push(m[1]); if (!jibun) jibun = normJibun(m[2]); continue; }
      if (DONG_RE.test(x)) { dong.push(x); continue; }
      if (/^제?\d{1,5}호$/.test(x)) { if (!ho) ho = x.replace(/[^0-9]/g, ''); continue; }
      if (/^\d{1,5}(?:-\d{1,5})?$/.test(x)) { if (!jibun) jibun = normJibun(x); continue; }
    }
    return { dong: dong, jibun: jibun, ho: ho };
  }

  function dongTokens(s) {
    return tokens(s).filter(function (t) { return DONG_RE.test(t); });
  }

  function queryParts(geo) {
    geo = geo || {};
    /* geo.dong 은 '다시면 회진리'처럼 리까지 담고, geo.emd 는 '다시면'만 담는 경우가 있습니다.
       더 좁은 쪽(dong)을 먼저 씁니다. */
    var d = dongTokens(geo.dong || '');
    if (!d.length) d = dongTokens(geo.emd || '');
    return { dong: d, jibun: normJibun(geo.jibun || '') };
  }

  function dongOk(qDong, cDong) {
    if (!qDong.length) return true;
    if (!cDong.length) return false;
    /* 마지막 토큰(리·동 이름)이 반드시 같아야 합니다.
       '다시면 회진리' ↔ '회진리' 처럼 읍·면이 생략된 표기도 받아 줍니다. */
    var leaf = qDong[qDong.length - 1];
    function has(list, tok) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c === tok) return true;
        if (c.length > tok.length && c.slice(c.length - tok.length) === tok) return true;
      }
      return false;
    }
    if (!has(cDong, leaf)) return false;
    /* 양쪽 모두 읍·면을 적었을 때는 그 이름도 같아야 합니다 (다시면 ↔ 봉황면). */
    for (var k = 0; k < qDong.length; k++) {
      if (!/(읍|면)$/.test(qDong[k])) continue;
      var anyMyeon = false, matched = false;
      for (var j = 0; j < cDong.length; j++) {
        if (!/(읍|면)$/.test(cDong[j])) continue;
        anyMyeon = true;
        if (cDong[j] === qDong[k]) matched = true;
      }
      if (anyMyeon && !matched) return false;
    }
    return true;
  }
  function jibunOk(qj, cj) {
    if (!qj) return true;
    if (!cj) return false;
    return String(qj) === String(cj);
  }
  /* 같은 동·리 + 같은 번지일 때만 true */
  function strictMatch(qp, cand) {
    var cp = addrParts(cand);
    return dongOk(qp.dong, cp.dong) && jibunOk(qp.jibun, cp.jibun);
  }
  function addrOf(o) {
    if (!o) return '';
    return String(o.jibunAddr || o.addr || o.roadAddr || o.name || '');
  }
  function rowDongOk(qp, row) {
    var d = (row && (row.dong || row.emd)) || '';
    if (!qp.dong.length) return true;
    return dongOk(qp.dong, dongTokens(d));
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var LABELS = { apt: '아파트', rh: '연립·다세대', offi: '오피스텔', land: '토지', nrg: '상업·업무용' };

  /* ───────── ③ 응답 검증·정리 ───────── */
  function sanitize(j, query) {
    if (!j || typeof j !== 'object' || j.ok !== true) return j;
    if (j[MARK] === V) return j;
    try { Object.defineProperty(j, MARK, { value: V, enumerable: false, configurable: true }); }
    catch (e) { try { j[MARK] = V; } catch (e2) { return j; } }

    var g = j.geo || {};
    var qp = queryParts(g);
    var canVerify = !!(qp.jibun || qp.dong.length);
    var qs = String(query || '');
    /* 사건번호로 직접 찾아온 응답은 주소 비교 없이 그대로 둡니다. */
    var caseSearch = /(19|20)\d{2}\s*(타경|타채|타합|타기|고단|고합|가단|가합|나단|나합|구단|구합|카단|카합)/.test(qs)
      || !!(g.caseNo && String(g.caseNo).trim())
      || !!(j.auction && j.auction.mode === 'case');

    /* ③-1 경매·공매 — 같은 동·리·번지가 아니면 그 물건의 경매로 쓰지 않습니다 */
    var au = j.auction;
    if (au && typeof au === 'object' && au.ok !== false && canVerify && !caseSearch) {
      var keepCase = String(au.pinnedCase || '');
      var items = Array.isArray(au.items) ? au.items : [];
      var kept = [], dropped = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it) continue;
        if (keepCase && String(it.caseNo || '') === keepCase) { kept.push(it); continue; }
        if (strictMatch(qp, addrOf(it))) kept.push(it); else dropped.push(it);
      }
      var det = au.detail || null, detDropped = false;
      if (det && !(keepCase && String(det.caseNo || '') === keepCase) && !strictMatch(qp, addrOf(det))) {
        detDropped = true; det = null;
      }
      au.items = kept;
      au.detail = det;
      au.matched = kept.length;
      var nDrop = dropped.length + (detDropped ? 1 : 0);
      if (nDrop) {
        /* 같은 사건을 목록과 상세에서 두 번 세지 않습니다. */
        var seen = {};
        dropped.forEach(function (x) { if (x && x.caseNo) seen[x.caseNo] = 1; });
        if (detDropped && det && det.caseNo) seen[det.caseNo] = 1;
        var uniq = Object.keys(seen).length || nDrop;
        au.reviewed = Math.max(num(au.reviewed), uniq);
        au.note = '주소(동·리·번지)가 다른 경매 물건 ' + au.reviewed + '건은 이 물건의 경매가 아니어서 표시하지 않았습니다.';
      }
      if (!kept.length && !det) {
        au.ok = false;
        au.reason = '이 주소(같은 동·리·번지)에 진행 중인 법원경매 물건이 없습니다.'
          + (au.reviewed ? ' 다른 주소의 물건 ' + au.reviewed + '건은 제외했습니다.' : '');
        if (j.caseNo) j.caseNo = '';
      } else if (j.caseNo) {
        var cn = String(j.caseNo), still = !!((det && String(det.caseNo || '') === cn)
          || kept.filter(function (x) { return String(x.caseNo || '') === cn; }).length);
        if (!still) j.caseNo = '';
      }
    }

    /* ③-2 온비드 공매 — '이 지번' 표시를 같은 동·리·번지로 다시 계산 */
    var ob = j.onbid;
    if (ob && Array.isArray(ob.items) && canVerify && !caseSearch) {
      var same = 0;
      for (var k = 0; k < ob.items.length; k++) {
        var x = ob.items[k];
        if (!x) continue;
        var okOb = strictMatch(qp, addrOf(x));
        if (okOb) { x.sameJibunServer = x.sameJibun; x.sameJibun = 1; same++; }
        else { x.sameJibunServer = x.sameJibun; x.sameJibun = 0; }
      }
      ob.sameJibun = same;
    }

    /* ③-3 실거래 — 다른 동·리 행이 섞인 계열은 이 물건의 시세로 쓰지 않습니다 */
    var t = j.trades;
    var notes = [];
    if (t && typeof t === 'object' && canVerify) {
      Object.keys(t).forEach(function (key) {
        var s = t[key];
        if (!s || typeof s !== 'object') return;
        var rows = Array.isArray(s.recent) ? s.recent : [];
        if (!s.ok || !rows.length) { if (!s.scope) s.scope = 'dong'; return; }
        var inDong = 0;
        for (var r = 0; r < rows.length; r++) if (rowDongOk(qp, rows[r])) inDong++;
        if (inDong === rows.length) { s.scope = 'dong'; return; }

        /* 다른 동·리 행이 섞임 → 이 계열 전체 통계는 시·군·구 단위 참고값입니다 */
        s.scope = 'sgg';
        s.sggRef = {
          count: num(s.count), median: num(s.median), avg: num(s.avg), min: num(s.min), max: num(s.max),
          from: s.from || '', to: s.to || '', label: s.label || LABELS[key] || key,
          sample: rows.length, inDong: inDong
        };
        s.dongRows = rows.filter(function (row) { return rowDongOk(qp, row); }).slice(0, 12);
        /* 같은 지번 통계는 본번·부번이 정확히 같은 값만 남깁니다. */
        if (!s.sameJibun || (qp.jibun && normJibun(s.sameJibun.jibun) !== qp.jibun)) { s.sameJibun = null; s.sameUnit = null; }
        var hasJibun = !!(s.sameJibun && num(s.sameJibun.count));
        s.ok = hasJibun;
        s.count = 0; s.avg = 0; s.median = 0; s.min = 0; s.max = 0;
        s.perPyeong = 0; s.avgArea = 0;
        s.recent = s.dongRows.slice(0, 8);
        s.reason = inDong === 0
          ? '해당 동·리 최근 6개월 거래 없음 (시·군·구 참고 ' + num(s.sggRef.count) + '건)'
          : '시·군·구 전체 ' + num(s.sggRef.count) + '건 — 다른 동·리 자료가 섞여 있어 이 물건 시세로 쓰지 않았습니다';
        notes.push({ label: s.sggRef.label, key: key, count: num(s.sggRef.count), inDong: inDong, reason: s.reason });
      });
    }

    /* ③-4 요약 문장에서 '이 동·리 실거래'처럼 보이던 시·군·구 값을 걷어 냅니다 */
    if (notes.length) {
      var dongTxt = String(g.dong || '').replace(/\s+/g, ' ').trim();
      var sm = j.summary;
      if (sm && Array.isArray(sm.lines)) {
        sm.lines = sm.lines.filter(function (line) {
          var s2 = String(line || '');
          for (var n = 0; n < notes.length; n++) {
            if (s2.indexOf(notes[n].label) === 0) return false;
            if (dongTxt && s2.indexOf(notes[n].label) >= 0 && s2.indexOf(dongTxt) >= 0) return false;
          }
          return true;
        });
        notes.forEach(function (n) {
          sm.lines.push(n.label + ' ' + (dongTxt || '이 주소') + ' — ' + n.reason);
        });
      }
      if (sm && Array.isArray(sm.sources)) {
        sm.sources = sm.sources.filter(function (src) {
          var s3 = String(src || '');
          for (var n = 0; n < notes.length; n++) {
            if (s3.indexOf(notes[n].label) >= 0 && dongTxt && s3.indexOf(dongTxt) >= 0) return false;
          }
          return true;
        });
      }
      j.addrGuard = { scope: 'sgg', notes: notes };
    }

    return j;
  }

  /* 이 주소에서 '다른 동·리' 자료를 걷어 냈으면 안내 문장을 돌려줍니다. */
  function scopeNote(j) {
    var t = (j && j.trades) || {}, none = [], mixed = [];
    Object.keys(t).forEach(function (k) {
      var s = t[k];
      if (!s || s.scope !== 'sgg' || !s.sggRef) return;
      if (s.sameJibun && num(s.sameJibun.count)) return;   /* 같은 지번 자료가 있으면 그게 먼저 보입니다 */
      var label = s.sggRef.label || LABELS[k] || k;
      if (num(s.sggRef.inDong) === 0) none.push(label + ' ' + num(s.sggRef.count) + '건');
      else mixed.push(label + ' ' + num(s.sggRef.count) + '건');
    });
    var out = [];
    if (none.length) out.push('해당 동·리 최근 6개월 거래 없음 (시·군·구 참고 ' + none.join(' · ') + ')');
    if (mixed.length) out.push('시·군·구 전체 자료 포함(' + mixed.join(' · ') + ') — 다른 동·리 값이라 이 물건 시세로 쓰지 않았습니다');
    return out.join(' · ');
  }

  /* ───────── ④ 페이지의 /lookup 요청·응답에 자동 적용 ───────── */
  /* ─────────────────────────────────────────────────────────────────
     ③-2 지목·면적·공시지가 보강 (2026-12-10)
       · 국토교통부 개별공시지가정보·토지임야정보는 data.go.kr 에서
         '제공처 바로가기'(LINK)로만 열리는 국가공간정보(브이월드) 자료입니다.
         브이월드는 Cloudflare 중계 서버의 접속을 520 으로 막아 서버에서 받아올 수 없어,
         화면(브라우저)이 브이월드 NED API 를 JSON P(script 태그)로 직접 부릅니다.
         브이월드 키는 llano.co.kr 도메인에만 등록된 공개용 개발키입니다.
       · 건축물이 없는 순수 토지도 지목·면적·공시지가·추정가치가 나오도록,
         받아 온 값을 /lookup 에 되돌려 보내 나머지 계산(추정 감정가·요약)을 서버가 다시 합니다.
     ───────────────────────────────────────────────────────────────── */
  var VWORLD_KEY = '70E690C8-5C2E-49CD-8ED2-1C2624C156B6';
  var VWORLD_NED = 'https://api.vworld.kr/ned/data';
  var parcelSeq = 0;

  function jsonpOnce(url, timeoutMs) {
    return new Promise(function (resolve) {
      var name = '__llanoLand' + (++parcelSeq);
      var done = false;
      var script = null;
      function finish(v) {
        if (done) return;
        done = true;
        try { delete global[name]; } catch (e) { global[name] = undefined; }
        if (script && script.parentNode) script.parentNode.removeChild(script);
        resolve(v);
      }
      global[name] = function (data) { finish(data); };
      var timer = global.setTimeout(function () { finish(null); }, timeoutMs || 6000);
      try {
        script = global.document.createElement('script');
        script.async = true;
        script.src = url + '&callback=' + name;
        script.onerror = function () { global.clearTimeout(timer); finish(null); };
        script.onload = function () { global.clearTimeout(timer); };
        (global.document.head || global.document.body).appendChild(script);
      } catch (e) { global.clearTimeout(timer); finish(null); }
    });
  }

  /* 2026-12-11 : 브이월드가 첫 요청을 끊거나(onerror) 늦게 응답하면 한 번 더 부릅니다.
     지적 조회가 비면 순수 토지 리포트의 지목·면적·공시지가가 통째로 비어
     '지적 정보 확인 지연'만 남기 때문입니다. 두 번째는 짧게(4.5초) 기다립니다. */
  function jsonpGet(url, timeoutMs) {
    var t = timeoutMs || 6000;
    return jsonpOnce(url, t).then(function (d) {
      if (d !== null && d !== undefined) return d;
      return jsonpOnce(url + '&_rt=' + Date.now(), Math.min(t, 4500));
    });
  }

  function parcelRows(d) {
    if (!d || typeof d !== 'object') return [];
    var box = d.landCharacteristicss || d.indvdLandPrices || d.indvdLandPriceAttr;
    var f = box && box.field;
    if (!f) return [];
    return Array.isArray(f) ? f : [f];
  }

  /* 브이월드 토지특성조회 — 지목·면적·용도지역·공시지가를 한 번에 받습니다. */
  var parcelCache = {};
  /* 한 PNU의 토지특성 응답 → 필지 정보. 최신 연도 행을 기본으로 쓰고,
     최신 행에 지목·용도지역 같은 설명 항목이 비어 있으면 값이 있는 최근 연도를 씁니다. */
  function parcelOne(pnu, rows) {
    rows.sort(function (a, b) { return (Number(b.stdrYear) || 0) - (Number(a.stdrYear) || 0); });
    var r = rows[0];
    var area = Number(r.lndpclAr) || 0;
    var perM2 = Number(r.pblntfPclnd) || 0;
    if (!area && !perM2) return null;
    var pickF = function (f) { for (var k = 0; k < rows.length; k++) { if (rows[k][f]) return rows[k][f]; } return ''; };
    return {
      pnu: r.pnu || pnu, area: area, pricePerM2: perM2,
      priceYear: String(r.stdrYear || ''),
      jibuk: r.lndcgrCodeNm || pickF('lndcgrCodeNm'),
      useZone: r.prposArea1Nm || pickF('prposArea1Nm'),
      useSittn: r.ladUseSittnNm || pickF('ladUseSittnNm'),
      terrain: [r.tpgrphHgCodeNm || pickF('tpgrphHgCodeNm'), r.tpgrphFrmCodeNm || pickF('tpgrphFrmCodeNm')].filter(Boolean).join('·'),
      roadSide: r.roadSideCodeNm || pickF('roadSideCodeNm')
    };
  }

  /* 새 법정동코드(12170…) 자료는 지목·면적·공시지가는 주면서 용도지역·이용상황 이름을 비워 두고,
     옛 코드(46170…) 자료에는 이름이 들어 있습니다. 둘 다 불러 값이 있는 쪽으로 채웁니다. */
  function mergeParcel(list) {
    var base = list[0];
    for (var i = 1; i < list.length; i++) {
      var p = list[i];
      if (!p) continue;
      if (!base.pricePerM2 && p.pricePerM2) { base.pricePerM2 = p.pricePerM2; base.priceYear = p.priceYear; }
      if (base.area !== p.area && !base.area) { base.area = p.area; }
      ['jibuk', 'useZone', 'useSittn', 'terrain', 'roadSide'].forEach(function (f) {
        if (!base[f] && p[f]) base[f] = p[f];
      });
    }
    return base;
  }

  function fetchParcelVworld(pnus) {
    var out = [];
    var i = 0;
    return new Promise(function (resolve) {
      function finish() {
        var got = out.filter(Boolean);
        if (!got.length) { resolve(null); return; }
        got.sort(function (a, b) { return (Number(b.priceYear) || 0) - (Number(a.priceYear) || 0); });
        var merged = mergeParcel(got);
        parcelCache[pnus[0]] = merged;
        resolve(merged);
      }
      function next() {
        if (i >= pnus.length) { finish(); return; }
        var pnu = pnus[i++];
        var hit = parcelCache[pnu];
        if (hit) { out.push(hit); next(); return; }
        var u = VWORLD_NED + '/getLandCharacteristics?key=' + encodeURIComponent(VWORLD_KEY) +
          '&domain=llano.co.kr&pnu=' + encodeURIComponent(pnu) + '&format=json&numOfRows=40&pageNo=1&_ts=' + Date.now();
        jsonpGet(u, 6000).then(function (d) {
          var rows = parcelRows(d);
          var info = rows.length ? parcelOne(pnu, rows) : null;
          if (info) { out.push(info); parcelCache[pnu] = info; }
          next();
        }).catch(function () { next(); });
      }
      next();
    });
  }

  function pnusOfLookup(d) {
    var pc = (d && d.parcel) || {};
    var list = [];
    if (pc.pnuTried && pc.pnuTried.length) list = pc.pnuTried.slice();
    else if (pc.pnu) list = [pc.pnu];
    else if (d && d.geo && d.geo.sigungu && d.geo.bjdongCd && d.geo.bun) {
      var san = String(d.geo.platGbCd) === '1' ? '2' : '1';
      list = [String(d.geo.sigungu.code) + d.geo.bjdongCd + san + d.geo.bun + (d.geo.ji || '0000')];
      /* 광주·전남 통합특별시(12)는 브이월드 속성자료가 옛 코드(전남 46·광주 29)로 남아 있음 */
      if (list[0].slice(0, 2) === '12') {
        var g = { '210': '29110', '240': '29140', '270': '29170', '300': '29200', '330': '29230' }[list[0].slice(2, 5)];
        list.push(g ? g + list[0].slice(5) : '46' + list[0].slice(2));
      }
    }
    return list.filter(Boolean);
  }

  /* ─────────────────────────────────────────────────────────────────
     조회 진행·소요 시간 표시 (2026-12-10)
       · 조회가 도는 동안 ① 주소·지적 → ② 실거래·공시지가 → ③ 경매·공매·NPL → ④ AI 가치판단
         단계와 경과 시간을 화면 오른쪽 아래에 시각적으로 보여 줍니다.
       · 끝나면 '조회 시각 · 분석 소요 시간'을 응답(__llanoTiming)에 담아
         리포트 상단 메타(LLANO_RPT)가 배지로 표시합니다.
     ───────────────────────────────────────────────────────────────── */
  var TM = { el: null, t0: 0, iv: null, step: 0, addr: '', seg: [], lbl: null, cur: null, sec: null, title: null };
  var TM_LABELS = ['주소·지적', '실거래·공시지가', '경매·공매·NPL 대조', '가치판단 작성'];

  /* 눈금(세그먼트) 게이지 — 단계가 끝날 때마다 오른쪽부터 눈금이 하나씩 사라집니다.
     style 요소 없이 인라인 + CSS transition 으로 '줄어드는 모습'을 보여 줍니다. */
  function tmBuild() {
    var wrap = global.document.createElement('div');
    wrap.setAttribute('data-llano-timing', '1');
    wrap.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483000;width:min(330px,calc(100vw - 28px));' +
      'background:#fff;border:1px solid #CBD5E1;border-left:4px solid #1D4ED8;border-radius:10px;' +
      'box-shadow:0 8px 24px rgba(15,23,42,.18);padding:11px 12px;font-family:inherit';

    var head = global.document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:8px';
    head.innerHTML = '<b data-title style="font-size:13px;color:#0F172A">🔎 권리분석 중…</b>' +
      '<span data-sec style="font-size:11.5px;color:#64748B;font-variant-numeric:tabular-nums">0.0초</span>';
    wrap.appendChild(head);

    var segRow = global.document.createElement('div');
    segRow.style.cssText = 'display:flex;gap:4px;margin-top:9px';
    for (var i = 0; i < 4; i++) {
      var seg = global.document.createElement('i');
      seg.style.cssText = 'display:block;flex:1 1 0;height:10px;border-radius:2px;' +
        'background:linear-gradient(180deg,#60A5FA,#1D4ED8);transform-origin:center;' +
        'transition:opacity .45s ease,transform .45s ease,background .45s ease;opacity:1';
      segRow.appendChild(seg);
      TM.seg.push(seg);
    }
    wrap.appendChild(segRow);

    var counts = global.document.createElement('div');
    counts.setAttribute('data-count', '1');
    counts.style.cssText = 'margin-top:6px;font-size:11.5px;font-weight:800;color:#1D4ED8';
    wrap.appendChild(counts);

    var cur = global.document.createElement('div');
    cur.style.cssText = 'margin-top:3px;font-size:12px;font-weight:800;color:#0F172A';
    wrap.appendChild(cur);

    var note = global.document.createElement('div');
    note.style.cssText = 'margin-top:4px;font-size:11px;color:#64748B';
    note.textContent = '국토부 실거래·건축물대장 · 공시지가 · 경매마당 · 온비드 대조';
    wrap.appendChild(note);

    return { wrap: wrap, counts: counts, cur: cur, sec: head.querySelector('[data-sec]'),
      title: head.querySelector('[data-title]') };
  }

  function tmRender() {
    if (!TM.el) return;
    var ms = Date.now() - TM.t0;
    /* 실제 이벤트(응답·공시지가·2차 조회)로 단계를 올리는 것이 기본이고,
       첫 응답이 6초·12초를 넘기면 눈금이 멈춰 보이지 않도록 한 칸씩 앞당겨 보여 줍니다. */
    var paced = ms > 12000 ? 2 : (ms > 6000 ? 1 : 0);
    var shown = Math.max(TM.step, Math.min(paced, 2));
    var remain = Math.max(0, 4 - shown);
    if (TM.sec) TM.sec.textContent = (ms / 1000).toFixed(1) + '초';
    for (var i = 0; i < TM.seg.length; i++) {
      var gone = i < shown;          // 먼저 끝난 단계의 눈금부터 사라집니다.
      var s = TM.seg[i].style;
      s.opacity = gone ? '0' : '1';
      s.transform = gone ? 'scaleY(.15)' : 'scaleY(1)';
      s.background = gone ? '#E2E8F0' : 'linear-gradient(180deg,#60A5FA,#1D4ED8)';
    }
    if (TM.cnt) TM.cnt.textContent = remain > 0 ? ('4단계 중 ' + shown + '단계 완료') : '4단계 모두 완료';
    if (TM.title) {
      TM.title.textContent = remain > 0 ? '🔎 권리분석 중…' : '✅ 권리분석 완료';
      TM.title.style.color = remain > 0 ? '#0F172A' : '#047857';
    }
    if (TM.lbl) {
      var idx = Math.min(3, shown);
      TM.lbl.textContent = remain > 0
        ? (['① ', '② ', '③ ', '④ '][idx] + TM_LABELS[idx] + ' 조회 중…')
        : '✔ 4단계 모두 끝났습니다';
      TM.lbl.style.color = remain > 0 ? '#0F172A' : '#047857';
    }
  }

  function tmBegin(addr) {
    try {
      /* 2026-12-10 : 주소가 비어 있는 내부 호출(페이지 로드 시 워머업 등)까지 타이머를 띄우면
         첫 화면에 '⚠ 조회를 마치지 못했습니다'가 반짝이고 사이트가 불안해 보입니다 — 건너뜁니다. */
      if (!addr || String(addr).trim().length < 2) return;
      if (!global.document || !global.document.body) return;
      if (TM.el && TM.addr === addr) return;      // 같은 주소의 2단계 호출은 타이머를 이어갑니다.
      tmClose();
      var parts = tmBuild();
      TM.seg = [];
      for (var i = 0; i < parts.wrap.querySelectorAll('i').length; i++) TM.seg.push(parts.wrap.querySelectorAll('i')[i]);
      TM.cnt = parts.counts;
      TM.lbl = parts.cur;
      TM.sec = parts.sec;
      TM.title = parts.title;
      global.document.body.appendChild(parts.wrap);
      TM.el = parts.wrap; TM.addr = addr; TM.t0 = Date.now(); TM.step = 0;
      tmRender();
      TM.iv = global.setInterval(tmRender, 120);
    } catch (e) { /* 무시 */ }
  }
  function tmStep(i) { if (i > TM.step) { TM.step = i; try { tmRender(); } catch (e) {} } }
  function tmClose() {
    try { if (TM.iv) global.clearInterval(TM.iv); } catch (e) {}
    TM.iv = null;
    try { if (TM.el && TM.el.parentNode) TM.el.parentNode.removeChild(TM.el); } catch (e) {}
    TM.el = null; TM.addr = ''; TM.seg = []; TM.cnt = null; TM.lbl = null; TM.sec = null; TM.title = null;
  }
  /* kind — ok=false 일 때의 구분 (2026-12-19)
     · 'guide' : /lookup 이 정상 응답했지만 입력 주소를 다시 봐야 하는 안내(도로명 후보 여러 개 등)
                 → 서버 오류처럼 '중단'이라고 겁주지 않고 안내로 표시합니다.
     · 'net'   : 연결 자체가 끊김 · 'error'(기본): 서버 오류(HTTP 5xx·응답 깨짐) */
  function tmDone(ms, ok, kind) {
    try {
      if (!TM.el) return;
      TM.step = 4;
      for (var i = 0; i < TM.seg.length; i++) {
        TM.seg[i].style.opacity = '0';
        TM.seg[i].style.transform = 'scaleY(.15)';
      }
      if (TM.cnt) { TM.cnt.textContent = ''; TM.cnt.style.display = 'none'; }
      var guide = !ok && kind === 'guide';
      var net = !ok && kind === 'net';
      if (TM.title) {
        TM.title.textContent = ok ? '✅ 권리분석 완료'
          : (guide ? 'ℹ️ 주소·사건번호 확인 안내' : (net ? '⚠ 조회 연결 실패' : '⚠ 조회 서버 응답 오류'));
        TM.title.style.color = ok ? '#047857' : (guide ? '#1D4ED8' : '#B45309');
      }
      if (TM.lbl) {
        TM.lbl.textContent = (ok ? '✔ 권리분석 완료'
          : (guide ? '아래 안내를 확인해 주세요' : (net ? '인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요' : '잠시 뒤 다시 시도해 주세요'))) + ' (' + (ms / 1000).toFixed(1) + '초)';
        TM.lbl.style.color = ok ? '#047857' : (guide ? '#1D4ED8' : '#B45309');
      }
      if (TM.sec) TM.sec.textContent = '';
      var self = TM.el;
      try { if (TM.iv) global.clearInterval(TM.iv); } catch (e) {}
      TM.iv = null;
      global.setTimeout(function () {
        try {
          if (self && self.parentNode) self.parentNode.removeChild(self);
          if (TM.el === self) { TM.el = null; TM.addr = ''; TM.seg = []; }
        } catch (e) {}
      }, 2600);
    } catch (e) { tmClose(); }
  }
  function tmInfo(t0) {
    var ms = Date.now() - t0;
    var d = new Date(t0);
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return {
      ms: ms,
      at: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()),
      sec: (ms / 1000).toFixed(1)
    };
  }

  function installFetch() {
    if (!global.fetch || global.fetch.__llanoGuard) return;
    var orig = global.fetch;
    function guarded(input, init) {
      var url = '';
      try { url = (typeof input === 'string') ? input : ((input && input.url) || ''); } catch (e) { url = ''; }
      if (url.indexOf('/lookup?') < 0) return orig.apply(this, arguments);
      var q = '';
      try { q = new URL(url, (global.location && global.location.href) || 'https://llano.co.kr/').searchParams.get('addr') || ''; }
      catch (e) { q = ''; }
      var norm = normAddr(q);
      var args = Array.prototype.slice.call(arguments);
      if (norm && norm !== q) {
        var nu = url;
        try { var u2 = new URL(url, (global.location && global.location.href) || 'https://llano.co.kr/'); u2.searchParams.set('addr', norm); nu = u2.toString(); }
        catch (e) { nu = url.replace(/([?&]addr=)[^&]*/, '$1' + encodeURIComponent(norm)); }
        try { args[0] = (typeof input === 'string') ? nu : new Request(nu, input); } catch (e) { args[0] = nu; }
      }
      var called = (args[0] && typeof args[0] === 'string') ? args[0] : url;
      var asked = norm || q;
      var __t0 = Date.now();
      tmBegin(asked);
      /* 브이월드에서 받아 온 지목·면적·공시지가를 붙여 /lookup 을 다시 부릅니다. */
      function augment(d) {
        if (!d || d.ok !== true) return Promise.resolve(d);
        if (d.parcel && d.parcel.ok) return Promise.resolve(d);
        var pnus = pnusOfLookup(d);
        if (!pnus.length) return Promise.resolve(d);
        tmStep(1);
        return fetchParcelVworld(pnus).then(function (p) {
          if (!p) return d;
          tmStep(2);
          var u3;
          try {
            u3 = new URL(called, (global.location && global.location.href) || 'https://llano.co.kr/');
            if (!u3.searchParams.get('addr')) u3.searchParams.set('addr', asked);
            u3.searchParams.set('pa', String(p.area));
            u3.searchParams.set('pp', String(p.pricePerM2));
            u3.searchParams.set('pj', p.jibuk);
            u3.searchParams.set('pz', p.useZone);
            u3.searchParams.set('py', p.priceYear);
            u3.searchParams.set('pn', p.pnu);
            u3.searchParams.set('ps', p.useSittn);
            u3.searchParams.set('pr', p.roadSide);
            u3.searchParams.set('pt', p.terrain);
            u3.searchParams.set('_t', 'p' + Date.now());
          } catch (e) { return d; }
          return orig(u3.toString(), { headers: { Accept: 'application/json' }, cache: 'no-store' })
            .then(function (r2) { return r2 && r2.ok ? r2.json() : null; })
            .then(function (j2) { return (j2 && j2.ok) ? sanitize(j2, asked) : d; })
            .catch(function () { return d; });
        }).catch(function () { return d; });
      }
      return orig.apply(this, args).then(function (res) {
        try {
          if (!res || !res.ok) {
            try { var im = tmInfo(__t0); tmDone(im.ms, false, 'error'); } catch (eT) { }
            return res;
          }
          var ct = (res.headers && res.headers.get('content-type')) || '';
          if (ct && ct.indexOf('json') < 0) return res;
          return res.clone().json().then(function (d) {
            var d2 = sanitize(d, asked);
            tmStep(1);
            return augment(d2).then(function (d3) {
              try {
                var im = tmInfo(__t0);
                d3.__llanoTiming = { at: im.at, ms: im.ms, sec: im.sec };
                tmStep(3);
                tmDone(im.ms, d3.onbid !== undefined || d3.ok === true, d3 && d3.ok === false ? 'guide' : 'error');
              } catch (eT) { }
              return new Response(JSON.stringify(d3), {
                status: res.status, statusText: res.statusText, headers: res.headers
              });
            });
          }).catch(function (eJ) {
            try { var im = tmInfo(__t0); tmDone(im.ms, false, 'error'); } catch (eT) { }
            return res;
          });
        } catch (e) { return res; }
      }).catch(function (eNet) {
        /* 2026-12-19 : fetch 자체가 거부(오프라인·연결 끊김)되면 타이머가 영원히 남던 문제 —
           여기서 정리하고 오류를 그대로 돌려줍니다. */
        try { var imN = tmInfo(__t0); tmDone(imN.ms, false, 'net'); } catch (eT2) { }
        throw eNet;
      });
    }
    try { guarded.__llanoGuard = 1; } catch (e) {}
    global.fetch = guarded;
  }

  var API = {
    version: V,
    normAddr: normAddr,
    fetchParcelVworld: fetchParcelVworld,
    pnusOfLookup: pnusOfLookup,
    timing: { begin: tmBegin, step: tmStep, done: tmDone, close: tmClose },

    parts: addrParts,
    sameAddr: function (qAddr, cand) { return strictMatch(addrParts(qAddr), cand); },
    sanitize: sanitize,
    scopeNote: scopeNote,
    installFetch: installFetch
  };
  global.LLANO_ADDR_GUARD = API;
  try { if (global.fetch) installFetch(); } catch (e) { /* 무시 */ }
})(typeof window !== 'undefined' ? window : this);
