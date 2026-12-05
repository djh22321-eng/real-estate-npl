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

  var V = 1;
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
      var asked = norm || q;
      return orig.apply(this, args).then(function (res) {
        try {
          if (!res || !res.ok) return res;
          var ct = (res.headers && res.headers.get('content-type')) || '';
          if (ct && ct.indexOf('json') < 0) return res;
          return res.clone().json().then(function (d) {
            var d2 = sanitize(d, asked);
            return new Response(JSON.stringify(d2), {
              status: res.status, statusText: res.statusText, headers: res.headers
            });
          }).catch(function () { return res; });
        } catch (e) { return res; }
      });
    }
    try { guarded.__llanoGuard = 1; } catch (e) {}
    global.fetch = guarded;
  }

  var API = {
    version: V,
    normAddr: normAddr,

    parts: addrParts,
    sameAddr: function (qAddr, cand) { return strictMatch(addrParts(qAddr), cand); },
    sanitize: sanitize,
    scopeNote: scopeNote,
    installFetch: installFetch
  };
  global.LLANO_ADDR_GUARD = API;
  try { if (global.fetch) installFetch(); } catch (e) { /* 무시 */ }
})(typeof window !== 'undefined' ? window : this);
