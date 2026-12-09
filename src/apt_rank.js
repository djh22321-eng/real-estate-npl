/* ══════════════════════════════════════════════════════════════════
   LLANO — 전국 아파트 지역·단지규모별 실거래가 순위 검색 (src/apt_rank.js)
   · 중계: llano-api `/apt-rank` (국토부 아파트 매매 실거래 + 건축물대장 세대수)
   · 화면: 서울 · 강남구 기본값, 시·도 → 시·군·구 → 단지규모 → 전용면적 → 정렬 → 조회
   · [5종 분석 →] : 주소를 그대로 `주소·5종분석`(#f1Addr / #c5Addr)에 넣고 바로 조회
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = 'https://llano-api.djh22321.workers.dev';
  var DEF_SIDO = '11';
  var DEF_SGG = '11680';           // 서울 강남구 (시안과 같은 기본값)
  var LIMIT = 60;
  /* 2026-12-05 : 세대수 확인을 3라운드(72단지)에서 멈추지 않고 끝까지 이어 갑니다.
     · 중계 서버는 한 번에 24단지씩 건축물대장 세대수를 확인하고 `incomplete`로 다음 확인을 요청합니다.
     · 40라운드 × 24단지 = 960단지까지라 한 시·군·구의 단지를 사실상 다 덮습니다.
     · 같은 조건을 다시 보내도 확인 단지 수가 늘지 않으면(2회 연속) 무한 재요청을 막기 위해 멈춥니다. */
  var MAX_ROUNDS = 40;
  var MAX_STALL = 2;
  var ROUND_GAP = 300;             // 라운드 간격(ms) — 중계 서버 부하·한도 보호

  var BJD = null, BJD_P = null;
  var uid = 0;

  var SIZE_OPTS = [
    ['all', '단지 규모 — 전체'], ['1000plus', '1,000세대 이상 (대단지)'],
    ['500_999', '500~999세대'], ['300_499', '300~499세대'], ['under300', '300세대 미만']
  ];
  var AREA_OPTS = [
    ['all', '전체 평형'], ['sm', '60㎡ 미만 (소형)'], ['md', '60~85㎡ (중형)'], ['lg', '85㎡ 초과 (대형)']
  ];
  var SORT_OPTS = [
    ['price_desc', '실거래가 높은 순'], ['price_asc', '실거래가 낮은 순'],
    ['date_desc', '최근 거래일 순'], ['units_desc', '세대수 많은 순']
  ];
  var SIZE_CHIPS = [
    ['all', '전체'], ['1000plus', '1,000세대 이상'], ['500_999', '500~999세대'],
    ['300_499', '300~499세대'], ['under300', '300세대 미만']
  ];
  var SIZE_LABEL = {
    all: '전체 규모', '1000plus': '1,000세대 이상', '500_999': '500~999세대',
    '300_499': '300~499세대', under300: '300세대 미만'
  };
  var AREA_LABEL = { all: '전체 평형', sm: '60㎡ 미만', md: '60~85㎡', lg: '85㎡ 초과' };
  var SORT_LABEL = {
    price_desc: '실거래가 높은 순', price_asc: '실거래가 낮은 순',
    date_desc: '최근 거래일 순', units_desc: '세대수 많은 순'
  };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function qs(o) {
    return Object.keys(o).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(String(o[k]));
    }).join('&');
  }
  /* 만원 단위 → 29억 8,000만 */
  function won(man) {
    var v = Math.round(Number(man) || 0);
    if (v <= 0) return '—';
    if (v >= 10000) {
      var eok = Math.floor(v / 10000), rest = v % 10000;
      return eok.toLocaleString('ko-KR') + '억' + (rest ? ' ' + rest.toLocaleString('ko-KR') + '만' : '');
    }
    return v.toLocaleString('ko-KR') + '만';
  }
  function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  function fetchJson(url, ms) {
    var ctl = null, timer = null;
    try { ctl = new AbortController(); } catch (e) { ctl = null; }
    var opt = ctl ? { signal: ctl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' }
      : { headers: { Accept: 'application/json' }, cache: 'no-store' };
    if (ctl) timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 45000);
    return fetch(url, opt).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  /* ───────────────────────── 화면 뼈대 ───────────────────────── */
  function shell(id) {
    function opts(list) {
      return list.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
    }
    return '' +
      '<div class="apr-wrap">' +
      '  <div class="apr-hero">' +
      '    <div class="apr-hero-l">' +
      '      <span class="apr-pill">기본 조회</span>' +
      '      <div>' +
      '        <h2>전국 아파트 지역·단지규모별 실거래가 순위 검색</h2>' +
      '        <p>국토교통부 실거래가 × 건축물대장 세대수 연결 · 클릭 한 번으로 5종 수익성 분석</p>' +
      '      </div>' +
      '    </div>' +
      '    <div class="apr-hero-r">공공데이터 실시간</div>' +
      '  </div>' +
      '  <div class="apr-body">' +
      '    <div class="apr-bar">' +
      '      <div class="apr-field"><label for="' + id + '-sido">시·도</label>' +
      '        <select class="apr-select apr-sido" id="' + id + '-sido"><option value="">시·도 선택</option></select></div>' +
      '      <div class="apr-field"><label for="' + id + '-sgg">시·군·구</label>' +
      '        <select class="apr-select apr-sgg" id="' + id + '-sgg"><option value="">시·군·구 선택</option></select></div>' +
      '      <div class="apr-field"><label for="' + id + '-size">단지 규모</label>' +
      '        <select class="apr-select apr-size" id="' + id + '-size">' + opts(SIZE_OPTS) + '</select></div>' +
      '      <div class="apr-field"><label for="' + id + '-area">전용면적</label>' +
      '        <select class="apr-select apr-area" id="' + id + '-area">' + opts(AREA_OPTS) + '</select></div>' +
      '      <div class="apr-field"><label for="' + id + '-sort">정렬 기준</label>' +
      '        <select class="apr-select apr-sort" id="' + id + '-sort">' + opts(SORT_OPTS) + '</select></div>' +
      '      <button type="button" class="apr-go">🔍 검색</button>' +
      '    </div>' +
      '    <div class="apr-chips"><span>단지 규모 빠른 선택:</span>' +
      SIZE_CHIPS.map(function (c) {
        return '<button type="button" class="apr-chip' + (c[0] === 'all' ? ' on' : '') + '" data-size="' + c[0] + '">' + esc(c[1]) + '</button>';
      }).join('') +
      '    </div>' +
      '    <div class="apr-result"></div>' +
      '  </div>' +
      '  <div class="apr-foot">' +
      '    <b>출처</b> 국토교통부 아파트 매매 실거래가(최근 3개월, 해제거래 제외) · 건축HUB 건축물대장 세대수(hhldCnt)를 지번으로 연결했습니다. ' +
      '실거래 신고 지연으로 최근 1~2개월은 일부만 반영될 수 있습니다. 세대수는 그 지번 건축물대장(총괄표제부) 값이라, 같은 지번에 단지명이 여럿이면 한 줄로 묶어 표시합니다.' +
      '    <span class="apr-brand">LLANO Discovery</span>' +
      '  </div>' +
      '</div>';
  }

  /* ───────────────────────── 시·도 / 시·군·구 ───────────────────────── */
  function fillSido(host, S) {
    var sel = host.querySelector('.apr-sido');
    if (!sel) return;
    if (!BJD || !BJD.sido) {
      sel.innerHTML = '<option value="">목록 불러오기 실패 — 아래 [다시 시도]</option>';
      return;
    }
    sel.innerHTML = BJD.sido.map(function (s) {
      return '<option value="' + s.code + '">' + esc(s.name) + '</option>';
    }).join('');
    sel.value = S.sido;
    fillSgg(host, S);
  }
  function fillSgg(host, S) {
    var sel = host.querySelector('.apr-sgg');
    if (!sel || !BJD || !BJD.sido) return;
    var sido = null;
    for (var i = 0; i < BJD.sido.length; i++) if (BJD.sido[i].code === S.sido) sido = BJD.sido[i];
    if (!sido) { sel.innerHTML = '<option value="">시·도 선택</option>'; return; }
    sel.innerHTML = sido.sgg.map(function (g) {
      return '<option value="' + g.code + '">' + esc(g.name) + '</option>';
    }).join('');
    var ok = sido.sgg.some(function (g) { return g.code === S.sgg; });
    if (!ok) S.sgg = sido.sgg.length ? sido.sgg[0].code : '';
    sel.value = S.sgg;
  }
  function loadBjd(host, S) {
    if (BJD) { fillSido(host, S); return; }
    if (BJD_P) { BJD_P.then(function () { fillSido(host, S); }); return; }
    BJD_P = fetchJson(API + '/bjd-list', 15000).then(function (d) {
      if (d && d.ok && d.sido) BJD = d;
      fillSido(host, S);
    }).catch(function () { BJD_P = null; fillSido(host, S); });
  }

  /* 중계 서버 오류 문구를 화면에 그대로 보여 주지 않고 한국어 안내로 바꿉니다. */
  function errText(d) {
    var raw = String((d && (d.error || d.reason || d.message)) || '');
    if (!raw) return '중계 서버 응답이 없습니다.';
    if (/subrequest|Too many|worker|limit/i.test(raw)) return '중계 서버가 잠시 바쁩니다(건축물대장 조회 한도). 잠시 뒤 다시 시도해 주세요.';
    var m = raw.match(/HTTP\s*(\d{3})/);
    if (m) return '중계 서버가 잠시 응답하지 않습니다(HTTP ' + m[1] + '). 잠시 뒤 다시 시도해 주세요.';
    return raw;
  }

  /* ───────────────────────── 렌더 ───────────────────────── */
  function loadingHtml() {
    return '<div class="apr-loading"><span class="apr-spin"></span>실거래와 단지 세대수를 확인하고 있습니다… (처음 조회는 10~20초)</div>';
  }
  function emptyHtml(host, S) {
    return '<div class="apr-empty">시·도 → 시·군·구 → 단지 규모를 고르고 <b>[🔍 검색]</b>을 눌러 주세요.<br>' +
      '전국 아파트 실거래가를 단지 세대수와 함께 순위로 보여 드립니다.' +
      (!BJD ? '<br><br><button type="button" class="apr-chip apr-retry">지역 목록 다시 시도</button>' : '') +
      '</div>';
  }
  function sumLine(S, d) {
    var sido = '', sgg = '';
    if (BJD && BJD.sido) {
      BJD.sido.forEach(function (s) {
        if (s.code === S.sido) {
          sido = s.name;
          s.sgg.forEach(function (g) { if (g.code === S.sgg) sgg = g.name; });
        }
      });
    }
    return '<b>' + esc(sido) + ' ' + esc(sgg) + '</b><em>·</em>' + esc(SIZE_LABEL[S.size]) +
      '<em>·</em>' + esc(AREA_LABEL[S.area]) + '<em>·</em>' + esc(SORT_LABEL[S.sort]);
  }
  function rowsHtml(list, S) {
    var active = !!(S && S.loading);
    return list.map(function (c, i) {
      var rank = i + 1;
      var cls = rank <= 3 ? '' : ' mute';
      var sub = [c.umdNm + (c.jibun ? ' ' + c.jibun : ''), (c.buildYear ? c.buildYear + '년 준공' : ''), (c.count > 1 ? '거래 ' + c.count + '건' : '')]
        .filter(Boolean).join(' · ');
      var size = c.hhldCnt
        ? '<span class="apr-sizebadge">' + num(c.hhldCnt) + '세대' + (c.hhldCnt >= 1000 ? ' (대단지)' : '') + '</span>'
        : '<span class="apr-sizebadge unk">' + (active ? '세대수 확인 중' : '세대수 미확인') + '</span>';
      var py = c.pyeong ? '<small> (' + Math.round(c.pyeong) + '평)</small>' : '';
      return '<tr>' +
        '<td><span class="apr-rank' + cls + '">' + rank + '</span></td>' +
        '<td><div class="apr-apt">' + esc(c.aptNm) + '</div><div class="apr-sub">' + esc(sub) + '</div></td>' +
        '<td>' + size + '</td>' +
        '<td><span class="apr-area">' + (c.excluUseAr ? esc(c.excluUseAr) + '㎡' : '—') + py + '</span>' +
        '<div class="apr-sub">' + (c.floor ? esc(c.floor) + '층' : '층 미상') + '</div></td>' +
        '<td><span class="apr-price">' + won(c.dealAmount) + '</span>' +
        '<div class="apr-date">' + esc(c.dealDate || '') + (c.maxAmount && c.maxAmount !== c.dealAmount ? ' · 최고 ' + won(c.maxAmount) : '') + '</div></td>' +
        '<td><button type="button" class="apr-go2" data-addr="' + esc(c.fullAddr) + '">5종 분석 →</button></td>' +
        '</tr>';
    }).join('');
  }
  function render(host, S) {
    var box = host.querySelector('.apr-result');
    if (!box) return;
    if (!S.data) {
      box.innerHTML = S.loading ? loadingHtml() : emptyHtml(host, S);
      var rt = box.querySelector('.apr-retry');
      if (rt) rt.addEventListener('click', function () { BJD_P = null; loadBjd(host, S); });
      return;
    }
    var d = S.data;
    if (!d.ok) {
      box.innerHTML = '<div class="apr-sum">' +
        '<div class="apr-sum-l">' + sumLine(S, d) + '</div>' +
        '<div class="apr-sum-r">출처: 국토교통부 실거래가 · 건축HUB 건축물대장<br>' +
        '<span style="color:#B45309">조회를 마치지 못했습니다</span></div></div>' +
        '<div class="apr-empty">' + esc(errText(d) || '조회 결과가 없습니다.') +
        (S.loading ? '' : '<br><br><button type="button" class="apr-chip apr-again">다시 조회</button>') + '</div>';
      var ag = box.querySelector('.apr-again');
      if (ag) ag.addEventListener('click', function () { S.key = ''; search(host, S); });
      return;
    }
    var list = d.complexes || [];
    var totalN = Number(d.totalComplexes) || 0, checkedN = Number(d.checkedComplexes) || 0;
    var prog = '';
    var status = '';
    if (S.loading) {
      status = '<span class="apr-state">세대수 자동 확인 중… ' + num(Math.min(checkedN, totalN || checkedN)) + '/' + num(totalN) + '</span>';
      prog = '<div class="apr-prog" title="단지 세대수 자동 확인 진행률"><i style="width:' +
        (totalN ? Math.max(2, Math.min(100, Math.round(checkedN / totalN * 100))) : 8) + '%"></i></div>';
    } else if (d.incomplete) {
      status = '<span class="apr-state warn">세대수 확인 마침 · 단지 ' + num(totalN) + '곳 · 미확인 ' + num(d.pendingComplexes) + '곳</span>';
    } else {
      status = '<span class="apr-state">확인 완료 · 단지 ' + num(totalN) + '곳</span>';
    }
    var ym = (d.yms || []).slice().sort();
    var period = ym.length
      ? '최근 ' + d.months + '개월 (' + ym[0].slice(0, 4) + '.' + ym[0].slice(4) + '~' + ym[ym.length - 1].slice(0, 4) + '.' + ym[ym.length - 1].slice(4) + ')'
      : '최근 ' + d.months + '개월';
    var head = '<div class="apr-sum">' +
      '<div class="apr-sum-l">' + sumLine(S, d) + '</div>' +
      '<div class="apr-sum-r">출처: 국토교통부 실거래가 · 건축HUB 건축물대장<br>' +
      '<span style="color:#475569">' + period + ' · 실거래 ' + num(d.count) + '건 · ' + status + '</span></div>' +
      prog +
      '</div>' +
      (S.notice ? '<div class="apr-notice">⚠ ' + esc(S.notice) + '</div>' : '');
    if (!list.length) {
      box.innerHTML = head + '<div class="apr-empty">조건에 맞는 단지가 없습니다. ' +
        (d.incomplete ? '세대수 확인이 남아 있어 <b>[세대수 더 확인]</b>을 누르면 이어서 찾습니다.' : '단지 규모나 전용면적 조건을 바꿔 보세요.') +
        '</div>' + moreBtn(d, S);
    } else {
      box.innerHTML = head +
        '<div class="apr-tablewrap"><table class="apr-table">' +
        '<thead><tr><th>순위</th><th>단지명 · 법정동 · 준공</th><th>단지 규모</th><th>전용면적 · 층</th><th>실거래가 · 계약일</th><th>바로 분석</th></tr></thead>' +
        '<tbody>' + rowsHtml(list, S) + '</tbody></table></div>' +
        moreBtn(d, S);
    }
    var more = box.querySelector('.apr-more button');
    if (more) more.addEventListener('click', function () { continueRounds(host, S); });
  }
  function moreBtn(d, S) {
    if (!d.incomplete || S.loading) return '';
    var why = S.stopped === 'stall'
      ? '<div class="apr-more-why">같은 조건에서 더 늘지 않아 잠시 멈췄습니다 — 아래 버튼을 누르면 이어서 확인합니다.</div>'
      : (S.stopped === 'error' ? '<div class="apr-more-why">중계 서버 응답이 끊겨 여기서 멈췄습니다 — 아래 버튼으로 이어서 확인하세요.</div>' : '');
    return '<div class="apr-more"><button type="button">세대수 ' + num(d.pendingComplexes) + '곳 더 확인 →</button></div>' + why;
  }

  /* ───────────────────────── 조회 ───────────────────────── */
  function search(host, S) {
    if (!S.sgg) { S.error = '시·군·구를 먼저 골라 주세요.'; render(host, S); return; }
    var k = [S.sgg, S.size, S.area, S.sort].join('|');
    if (S.loading && S.key === k) return;        // 같은 조건으로 이미 조회 중이면 겹쳐 보내지 않습니다.
    if (!S.loading && S.data && S.data.ok && S.key === k) {
      /* 같은 조건 — 세대수 확인이 남아 있으면 끊긴 데서 이어서, 아니면 결과 그대로 */
      if (S.data.incomplete) { continueRounds(host, S); return; }
      render(host, S);
      return;
    }
    S.key = k;
    S.token += 1;
    S.round = 0;
    S.idle = 0;
    S.lastChecked = -1;
    S.retried = 0;
    S.stopped = '';
    S.notice = '';
    S.data = null;
    S.loading = true;
    render(host, S);
    step(host, S, S.token);
  }
  /* 2026-12-05 : 라운드를 끝까지 이어 가며, 늘지 않으면(2회 연속) 멈춥니다. */
  function step(host, S, token) {
    /* 같은 URL을 다시 불러도 브라우저가 예전 응답을 재사용하면 세대수가 늘지 않으므로 매번 주소를 다르게 보냅니다. */
    var url = API + '/apt-rank?' + qs({
      sgg: S.sgg, months: 3, size: S.size, area: S.area, sort: S.sort, limit: LIMIT
    }) + '&_=' + Date.now();
    fetchJson(url, 45000).then(function (d) {
      if (token !== S.token) return;
      S.round += 1;
      var prev = (S.data && S.data.ok) ? (Number(S.data.checkedComplexes) || 0) : -1;
      if (!d || !d.ok) {
        /* 이어 확인 중 실패하면 표는 그대로 두고 잠시 쉬었다 두 번까지 자동 재시도합니다.
           (중계 서버가 한 번에 너무 많은 건축물대장을 부르면 500을 돌려주는 경우가 있습니다.) */
        if (S.data && S.data.ok && S.retried < 2) {
          S.retried += 1;
          setTimeout(function () { if (token === S.token) step(host, S, token); }, 1500 * S.retried);
          return;
        }
        S.loading = false;
        S.stopped = 'error';
        S.notice = errText(d) + ' — 아래 [세대수 더 확인]으로 이어서 확인하세요.';
        if (!(S.data && S.data.ok)) S.data = { ok: false, reason: S.notice };
        render(host, S);
        return;
      }
      S.retried = 0;
      remember(S.known, d);
      S.data = d;
      S.loading = false;
      var checked = Number(d.checkedComplexes) || 0;
      if (checked > prev) S.idle = 0; else S.idle += 1;
      S.lastChecked = checked;
      if (d.incomplete && S.round < MAX_ROUNDS && S.idle < MAX_STALL) {
        S.loading = true;
        render(host, S);
        setTimeout(function () { if (token === S.token) step(host, S, token); }, ROUND_GAP);
        return;
      }
      S.stopped = d.incomplete ? 'stall' : '';
      S.notice = '';
      render(host, S);
      if (S.opts && S.opts.onResult) { try { S.opts.onResult(d); } catch (e) {} }
    }).catch(function () {
      if (token !== S.token) return;
      if (S.data && S.data.ok && S.retried < 2) {
        S.retried += 1;
        setTimeout(function () { if (token === S.token) step(host, S, token); }, 1500 * S.retried);
        return;
      }
      S.loading = false;
      S.stopped = 'error';
      S.notice = '중계 서버 응답이 없습니다 — 아래 [세대수 더 확인]으로 이어서 확인하세요.';
      if (!(S.data && S.data.ok)) S.data = { ok: false, reason: S.notice };
      render(host, S);
    });
  }
  /* 세대수는 한 번 확인한 지번을 기억해, 다음 라운드 응답이 일부 비어 와도 표가 되돌아가지 않게 합니다. */
  function remember(hh, d) {
    var list = (d && d.complexes) || [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || !c.fullAddr) continue;
      if (c.hhldCnt) hh[c.fullAddr] = c.hhldCnt;
      else if (hh[c.fullAddr]) c.hhldCnt = hh[c.fullAddr];
    }
  }
  function continueRounds(host, S) {
    if (!S.data || S.loading) return;
    S.token += 1;
    S.round = 0;
    S.idle = 0;
    S.retried = 0;
    S.stopped = '';
    S.notice = '';
    S.loading = true;
    render(host, S);
    step(host, S, S.token);
  }

  /* ───────────────────────── 5종 분석 연결 ───────────────────────── */
  function setAddr(inputId, btnId, addr) {
    var inp = document.getElementById(inputId);
    if (!inp) return false;
    try { inp.focus(); } catch (e) {}
    inp.value = addr;
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    var btn = btnId ? document.getElementById(btnId) : null;
    if (btn && btn.click) { btn.click(); return true; }
    try {
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    } catch (e) {
      try { var ev = document.createEvent('Event'); ev.initEvent('keydown', true, true); ev.key = 'Enter'; inp.dispatchEvent(ev); } catch (e2) {}
    }
    return true;
  }
  function goAnalyze(addr) {
    addr = String(addr || '').trim();
    if (!addr) return;
    /* 첫 화면(index.html) — 주소·5종분석 섹터로 이동해 #f1Addr 조회 */
    if (document.getElementById('f1Addr')) {
      if (location.hash !== '#board-s2') location.hash = '#board-s2';
      setTimeout(function () { setAddr('f1Addr', 'f1Run', addr); }, 280);
      setTimeout(function () {
        var inp = document.getElementById('f1Addr');
        if (inp && inp.value !== addr) setAddr('f1Addr', 'f1Run', addr);
      }, 900);
      return;
    }
    /* RE:NPL Pro(analyzer.html) — 5종 1장 계산기 화면의 #c5Addr */
    if (document.getElementById('c5Addr')) {
      var view = document.getElementById('view-calc5');
      var nav = document.querySelector('#nav button[data-view="calc5"]');
      if (view && view.classList.contains('hidden') && nav && nav.click) nav.click();
      setTimeout(function () { setAddr('c5Addr', null, addr); }, 420);
      return;
    }
    window.open('analyzer.html?addr=' + encodeURIComponent(addr) + '&view=calc5', '_blank', 'noopener');
  }

  /* ───────────────────────── 이벤트 연결 ───────────────────────── */
  function bind(host, S) {
    var sido = host.querySelector('.apr-sido');
    var sgg = host.querySelector('.apr-sgg');
    var size = host.querySelector('.apr-size');
    var area = host.querySelector('.apr-area');
    var sort = host.querySelector('.apr-sort');
    var go = host.querySelector('.apr-go');
    var chips = host.querySelector('.apr-chips');

    function syncChips() {
      Array.prototype.forEach.call(chips.querySelectorAll('.apr-chip'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-size') === S.size);
      });
    }
    if (sido) sido.addEventListener('change', function () { S.touched = true; S.sido = sido.value; fillSgg(host, S); });
    if (sgg) sgg.addEventListener('change', function () { S.touched = true; S.sgg = sgg.value; });
    if (size) size.addEventListener('change', function () { S.touched = true; S.size = size.value; syncChips(); });
    if (area) area.addEventListener('change', function () { S.touched = true; S.area = area.value; });
    if (sort) sort.addEventListener('change', function () { S.touched = true; S.sort = sort.value; });
    if (go) go.addEventListener('click', function () { search(host, S); });
    if (chips) {
      chips.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.apr-chip[data-size]') : null;
        if (!b) return;
        S.size = b.getAttribute('data-size');
        if (size) size.value = S.size;
        syncChips();
        if (S.data || S.loading) search(host, S);
      });
    }
    var box = host.querySelector('.apr-result');
    if (box) {
      box.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.apr-go2[data-addr]') : null;
        if (!b) return;
        goAnalyze(b.getAttribute('data-addr'));
      });
    }
  }

  /* 패널이 화면에 처음 나타날 때 한 번 자동 조회 (빈 화면 대신 기본 결과) */
  function watchVisible(host, S) {
    var fired = false;
    function once() {
      if (fired || S.data || S.loading || S.touched) return;
      var r = host.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      fired = true;
      search(host, S);
    }
    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (ents) {
        for (var i = 0; i < ents.length; i++) if (ents[i].isIntersecting) { once(); io.disconnect(); }
      }, { threshold: 0.15 });
      io.observe(host);
    } else {
      setTimeout(once, 800);
    }
  }

  /* ───────────────────────── 바깥에 내놓는 API ───────────────────────── */
  function mount(host, opts) {
    if (!host) return null;
    if (host.__apr) return host.__apr;
    uid += 1;
    var id = 'apr' + uid;
    var S = {
      id: id, sido: DEF_SIDO, sgg: DEF_SGG, size: 'all', area: 'all', sort: 'price_desc',
      data: null, loading: false, round: 0, token: 0, opts: opts || {},
      idle: 0, lastChecked: -1, retried: 0, stopped: '', notice: '', known: {}
    };
    host.__apr = S;
    host.innerHTML = shell(id);
    bind(host, S);
    loadBjd(host, S);
    watchVisible(host, S);
    return S;
  }

  window.AptRank = {
    mount: mount,
    goAnalyze: goAnalyze,
    /* 해시로 바로 열렸을 때(#board-s10) 기본 조회를 확실히 실행합니다. */
    open: function (host) {
      var S = host && host.__apr;
      if (!S) return;
      if (!S.data && !S.loading) search(host, S);
    }
  };
})();
