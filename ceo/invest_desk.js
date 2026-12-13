/* ══════════════════════════════════════════════════════════════════════════
   📈 라노 CEO 관제실 · AI 데일리 투자 전망실 (2026-12-13)
   ─ 투자·자산운용부(팀장 도훈 · 상우 · 아영)의 데일리 전망 화면입니다.
   ─ 실측 시세·정량 지표는 서버(llano-api)가 야후 파이낸스에서 직접 받아 계산하고,
     이 화면은 그 JSON 을 그리기만 합니다. 화면에서 숫자를 만들지 않습니다.
   ─ 여는 곳: ① 상단 메뉴 「📈 투자 전망실」 ② 헤더 「📈 투자 전망」
             ③ 조직도 → 투자·자산운용부 카드/사무실 안의 「AI 데일리 투자 전망실」 버튼
             (음성 「투자부 사무실 열어」로 연 경우에도 같은 버튼이 붙습니다)
   ─ 관리자 세션 토큰(localStorage ceo.sess.v1)이 있어야 열립니다 — PIN 은 화면에 남기지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__llanoInvestDesk) { try { window.__llanoInvestDesk.inject(); } catch (e) {} return; }

  var API = 'https://llano-api.djh22321.workers.dev';
  var ENDPOINT = API + '/ceo/invest-forecast';
  var S = { data: null, loading: false, err: '', lastTry: 0, timer: null };
  var ROOT = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function sessToken() {
    try {
      var j = JSON.parse(localStorage.getItem('ceo.sess.v1') || 'null');
      if (j && j.t && (!j.until || Date.parse(j.until) > Date.now())) return String(j.t);
    } catch (e) {}
    return '';
  }
  /* 관제실은 PIN 만 풀고 세션 토큰을 만들지 않는 경우가 있어(잠금 해제 직후),
     그때는 이 탭에만 들어 있는 PIN(sessionStorage ceo.pin.v1)을 헤더로 씁니다.
     — 새로 저장하거나 남기지 않고, 관제실이 이미 쓰는 값을 그대로 읽기만 합니다. */
  function sessPin() {
    try { return String(sessionStorage.getItem('ceo.pin.v1') || ''); } catch (e) { return ''; }
  }
  function authH() {
    var t = sessToken();
    if (t) return { 'X-Admin-Token': t };
    var p = sessPin();
    if (p) return { 'X-Admin-Pin': p };
    return null;
  }
  function num(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v), d = 2;
    if (a >= 10000) d = 0; else if (a >= 1000) d = 1; else if (a >= 1) d = 2; else d = 4;
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function px(v, unit) {
    if (v == null || !isFinite(v)) return '–';
    if (unit === '$') return '$' + num(v);
    if (unit === '%') return num(v) + '%';
    if (unit === '원') return num(v) + '원';
    return num(v) + (unit === 'pt' ? 'pt' : (unit ? unit : ''));
  }
  function pct(v, d) {
    if (v == null || !isFinite(v)) return '–';
    return (v > 0 ? '+' : '') + Number(v).toFixed(d == null ? 2 : d) + '%';
  }
  function cls(v) { return v == null ? 'flat' : (v > 0.0001 ? 'up' : (v < -0.0001 ? 'dn' : 'flat')); }
  function dirOf(d) { return d === 'up' ? { t: '▲ 상승', c: 'up' } : (d === 'down' ? { t: '▼ 하락', c: 'dn' } : (d === 'na' ? { t: '· 자료없음', c: 'na' } : { t: '– 중립', c: 'flat' })); }

  /* ── 틀 만들기 ───────────────────────────────────────────── */
  function shell() {
    if (ROOT) return ROOT;
    var w = document.createElement('div');
    w.className = 'idk-wrap';
    w.id = 'idkWrap';
    w.hidden = true;
    w.innerHTML =
      '<div class="idk-bd" id="idkBd"></div>' +
      '<div class="idk-modal" role="dialog" aria-modal="true" aria-label="AI 데일리 투자 전망실">' +
        '<header class="idk-hd">' +
          '<div class="idk-title"><span class="em">📈</span>' +
            '<div><b>AI 데일리 투자 전망실</b>' +
            '<small>투자·자산운용부 · 팀장 도훈 · 상우 · 아영</small></div>' +
          '</div>' +
          '<div class="idk-hd-side">' +
            '<span class="idk-live"><i></i>실시간 실측</span>' +
            '<span class="idk-at" id="idkAt">–</span>' +
            '<button class="idk-x" id="idkClose" type="button" aria-label="닫기">✕</button>' +
          '</div>' +
        '</header>' +
        '<div class="idk-body" id="idkBody"></div>' +
        '<footer class="idk-ft">' +
          '<button class="idk-b gold" id="idkCopy" type="button">📋 데일리 브리핑 복사</button>' +
          '<button class="idk-b" id="idkRefresh" type="button">🔄 최신 시세 다시 분석</button>' +
          '<span class="idk-src" id="idkSrc">실측 시세로 계산한 값입니다 · 투자 권유 아님</span>' +
        '</footer>' +
      '</div>';
    document.body.appendChild(w);
    ROOT = w;
    $('idkBd').addEventListener('click', close);
    $('idkClose').addEventListener('click', close);
    $('idkCopy').addEventListener('click', copyBrief);
    $('idkRefresh').addEventListener('click', function () { load(true); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ROOT && !ROOT.hidden) close();
    });
    return w;
  }

  function toast(msg) {
    var t = document.getElementById('idkToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'idkToast';
      t.className = 'idk-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t.__t);
    t.__t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* ── 열기/닫기 ─────────────────────────────────────────── */
  function open() {
    shell();
    ROOT.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    if (!S.data) load(false);
    var b = $('idkBody');
    if (b) b.scrollTop = 0;
  }
  function close() {
    if (!ROOT) return;
    ROOT.hidden = true;
    document.documentElement.style.overflow = '';
  }

  /* ── 데이터 ───────────────────────────────────────────── */
  function load(fresh) {
    if (S.loading) return;
    var h = authH();
    if (!h) {
      S.err = 'LOCKED';
      render();
      return;
    }
    S.loading = true;
    S.err = '';
    S.lastTry = Date.now();
    render();
    var url = ENDPOINT + (fresh ? '?fresh=1&t=' + Date.now() : '?t=' + Date.now());
    var ctl = null, timer = null;
    try { ctl = new AbortController(); timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 45000); } catch (e) {}
    fetch(url, { headers: h, cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; });
      })
      .then(function (o) {
        clearTimeout(timer);
        var j = o.j || {};
        if (o.status === 200 && j.ok) {
          S.data = j;
          S.err = '';
          if (fresh && j.throttled) toast('방금 만든 분석입니다 — 25초 뒤에 다시 눌러 주세요');
        } else if (o.status === 401) {
          S.err = 'AUTH';
        } else if (o.status === 429) {
          S.err = 'RATE';
        } else {
          S.err = (j && j.message) ? String(j.message) : ('HTTP ' + o.status);
        }
      })
      .catch(function (e) {
        clearTimeout(timer);
        S.err = 'NET:' + String((e && e.message) || e).slice(0, 80);
      })
      .then(function () {
        S.loading = false;
        render();
      });
  }

  function copyBrief() {
    if (!S.data || !S.data.briefing) { toast('아직 브리핑이 없습니다'); return; }
    var txt = S.data.briefing;
    var done = function () { toast('데일리 브리핑을 복사했습니다 — 카톡·메모에 붙여 넣으세요'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () { fallback(txt, done); });
        return;
      }
    } catch (e) {}
    fallback(txt, done);
  }
  function fallback(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했습니다 — 길게 눌러 복사해 주세요'); }
    document.body.removeChild(ta);
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function render() {
    shell();
    var body = $('idkBody');
    if (!body) return;
    var rf = $('idkRefresh');
    if (rf) { rf.disabled = !!S.loading; rf.textContent = S.loading ? '⏳ 실측 시세 받는 중…' : '🔄 최신 시세 다시 분석'; }

    if (S.loading && !S.data) {
      body.innerHTML = '<div class="idk-load"><div class="sp"></div>' +
        '<b>전 세계 6대 자산 실측 시세를 받고 있습니다</b>' +
        '<p>코스피·코스닥 · 미국·일본·중국 주식 · 코인 · 금·원유·구리 · 원/달러·금리<br>' +
        '야후 파이낸스 일봉 6개월을 서버가 직접 받아 이동평균·RSI·변동성을 계산합니다 (10~30초)</p></div>';
      $('idkAt').textContent = '–';
      return;
    }
    if (S.err && !S.data) {
      body.innerHTML = errHTML();
      bindErr();
      return;
    }
    if (S.err && S.data) {
      /* 새로 분석이 실패해도 지난 분석은 그대로 보여 줍니다. */
      var warn = document.createElement('div');
      warn.className = 'idk-err';
      warn.innerHTML = '<b>새 분석을 받지 못했습니다 — 아래는 직전 분석입니다</b><p>' + esc(errMsg()) + '</p>';
      body.innerHTML = warn.outerHTML + bodyHTML(S.data);
      bindErr();
      return;
    }
    if (!S.data) { body.innerHTML = '<div class="idk-load"><b>불러올 분석이 없습니다</b></div>'; return; }
    body.innerHTML = bodyHTML(S.data);
    bindErr();
  }

  function errMsg() {
    if (S.err === 'LOCKED') return '관제실 잠금을 먼저 풀어 주세요 — 잠금을 풀면 세션 토큰으로 바로 열립니다.';
    if (S.err === 'AUTH') return '관리자 세션이 만료되었습니다. 관제실을 다시 잠갔다가 새 PIN 으로 풀어 주세요.';
    if (S.err === 'RATE') return '다시 분석은 10분에 6번까지입니다. 잠시 뒤에 눌러 주세요.';
    if (S.err.indexOf('NET:') === 0) return '네트워크가 끊겼거나 응답이 늦었습니다(' + esc(S.err.slice(4)) + ').';
    return esc(S.err || '알 수 없는 오류');
  }
  function errHTML() {
    return '<div class="idk-err"><b>투자 전망을 열지 못했습니다</b><p>' + errMsg() + '</p>' +
      '<button class="idk-b" id="idkRetry" type="button">다시 시도</button></div>';
  }
  function bindErr() {
    var r = $('idkRetry');
    if (r) r.addEventListener('click', function () { load(false); });
  }

  function bodyHTML(d) {
    var when = (d.kst || '') + (d.throttled ? ' · 방금 만든 분석' : (d.cached ? ' · 캐시 ' + (d.cacheAgeMin || 0) + '분' : ' · 방금 계산'));
    var at = $('idkAt');
    if (at) at.textContent = when;
    var src = $('idkSrc');
    if (src) src.textContent = when + ' · 실측 시세로 계산 · 투자 권유 아님';
    var h = [];
    h.push(verdictHTML(d));
    h.push(picksHTML(d));
    h.push(groupsHTML(d));
    h.push(tableHTML(d));
    h.push(macroHTML(d));
    h.push('<p class="idk-note">' + noteHTML(d) + '</p>');
    return h.join('');
  }

  function noteHTML(d) {
    var n = [];
    if (d.count && d.count.delay) n.push('⚠ ' + d.count.delay + '종목은 시세 수신이 지연되어 분석에서 빠졌습니다(가짜 숫자를 넣지 않습니다).');
    n.push('출처: ' + esc(d.source || '실측 시세') + '.');
    n.push('방향·밴드·신뢰도는 일봉 6개월의 이동평균·RSI·ATR·모멘텀을 서버가 계산한 값이고, AI 해설은 그 숫자를 풀어 쓴 것입니다(' + (d.aiUsed ? 'gpt-4o-mini' : '규칙 기반') + ').');
    n.push('투자 판단과 집행은 대표님 최종 승인 후에만 — 이 화면은 분석·리서치입니다.');
    return n.join(' ');
  }

  function verdictHTML(d) {
    var v = d.verdict || 'selective';
    var em = v === 'buy' ? '🟢' : (v === 'wait' ? '🟠' : '🟡');
    var label = v === 'buy' ? '오늘 결론 · 매수 우위' : (v === 'wait' ? '오늘 결론 · 관망 우위' : '오늘 결론 · 선별 접근');
    return '<div class="idk-verdict ' + v + '"><span class="vi">' + em + '</span><div>' +
      '<b>' + label + '</b><p>' + esc(d.verdictNote || '') + '</p>' +
      (d.ai && d.ai.headline ? '<p style="margin-top:2px;color:#FFE9AE"><b style="display:inline;font-size:12.5px">' + esc(d.ai.headline) + '</b></p>' : '') +
      '</div></div>';
  }

  /* 유망 투자처의 근거는 실측 수치 칩(why)만 씁니다 — AI 가 원인을 지어내 붙이지 않게 하기 위해서입니다. */
  function aiPickNote(d, i) { return ''; }

  function picksHTML(d) {
    var picks = d.picks || [];
    if (!picks.length) return '';
    var cards = picks.map(function (p, i) {
      var dir = cls(p.chgPct);
      var why = (p.why || []).slice(0, 4).map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('');
      var note = aiPickNote(d, i);
      return '<div class="idk-pick' + (i === 0 ? ' top1' : '') + '">' +
        '<div class="idk-pick-hd">' +
          '<span class="idk-rank">' + (p.rank || i + 1) + '</span>' +
          '<span class="nm"><b>' + esc(p.name) + '</b><small>' + esc(p.sym) + ' · ' + esc(p.gname || '') + ' · ' + esc(p.trendTag || '') + '</small></span>' +
          '<span class="idk-px"><b>' + px(p.price, p.unit) + '</b><span class="' + dir + '">' + pct(p.chgPct, 2) + '</span></span>' +
        '</div>' +
        '<div class="idk-kv">' +
          '<div><span>진입 참고 구간</span><b>' + num(p.entryLo) + '~' + num(p.entryHi) + '</b></div>' +
          '<div class="tgt"><span>목표 단기 / 중기</span><b>' + pct(p.upShortPct, 1) + ' / ' + pct(p.upMidPct, 1) + '</b></div>' +
          '<div class="stop"><span>손절 기준선</span><b>' + num(p.stop) + '</b></div>' +
          '<div><span>목표가</span><b>' + num(p.targetShort) + ' → ' + num(p.targetMid) + '</b></div>' +
        '</div>' +
        '<div class="idk-bar"><div class="lb"><span>신호 신뢰도</span><span>' + (p.conf || 0) + '%</span></div>' +
          '<div class="tr"><div class="fl" style="width:' + Math.max(6, Math.min(100, p.conf || 0)) + '%"></div></div></div>' +
        (why ? '<div class="idk-why">' + why + '</div>' : '') +
        (note ? '<p class="idk-ai-note">' + esc(note) + '</p>' : '') +
      '</div>';
    }).join('');
    return '<section class="idk-sec"><h3>오늘의 돈 되는 투자처 TOP ' + picks.length +
      ' <small>상대 순위 · 진입가·목표가·손절선은 실측 변동성(ATR)으로 계산</small></h3>' +
      '<div class="idk-picks">' + cards + '</div></section>';
  }

  function groupsHTML(d) {
    var rows = (d.groups || []).map(function (g) {
      var dd = dirOf(g.dir);
      var body;
      if (g.dir === 'na') {
        body = '<div class="gv" style="color:#FFC46B">시세 수신 지연 — 이번 회차 제외</div>';
      } else {
        var lo = (g.lo == null ? 0 : g.lo), hi = (g.hi == null ? 0 : g.hi);
        var maxAbs = Math.max(Math.abs(lo), Math.abs(hi), 0.4);
        var total = maxAbs * 2;
        var leftPct = ((lo + maxAbs) / total) * 100;
        var widthPct = Math.max(2, ((hi - lo) / total) * 100);
        var zeroPct = 50;
        body = '<div class="gv">예상 ' + pct(g.mu, 2) + ' <span style="font-weight:700;color:#A9C8DA">· 밴드 ' + pct(g.lo, 1) + '~' + pct(g.hi, 1) + '</span></div>' +
          '<div class="gb"><i style="left:' + Math.max(0, Math.min(98, leftPct)) + '%;width:' + Math.min(100, widthPct) + '%;background:' +
          (g.mu >= 0 ? 'linear-gradient(90deg,#FF7B7B,#FFD56B)' : 'linear-gradient(90deg,#7FC3FF,#3FE0A6)') + '"></i>' +
          '<span class="zero" style="left:50%"></span></div>' +
          '<div class="gc">신뢰 ' + (g.conf == null ? '–' : g.conf + '%') + ' · 신호 일치 ' + g.agree + '/' + g.total +
          (g.missing ? ' · 지연 ' + g.missing : '') + '</div>';
      }
      var mem = (g.members || []).map(function (m) {
        if (m.delay) return '<span style="color:#FFC46B">' + esc(m.name) + ' 지연</span>';
        return '<span>' + esc(m.name) + ' <b class="' + cls(m.chgPct) + '">' + pct(m.chgPct, 1) + '</b></span>';
      }).join('');
      return '<div class="idk-group' + (g.dir === 'na' ? ' na' : '') + '">' +
        '<div class="gh"><span class="em">' + g.em + '</span><b>' + esc(g.name) + '</b>' +
        '<span class="dir ' + dd.c + '">' + dd.t + '</span></div>' + body +
        '<div class="gm">' + mem + '</div>' +
      '</div>';
    }).join('');
    var ai = d.ai && d.ai.summary ? '<p class="idk-ai-note" style="margin:0 0 9px"><b style="color:#FFE9AE">🤖 팀장 도훈 해설</b> — ' + esc(d.ai.summary) + '</p>' : '';
    return '<section class="idk-sec"><h3>6대 자산 데일리 전망 <small>방향 · 예상 변동 밴드 · 신뢰도</small></h3>' +
      ai + '<div class="idk-groups">' + rows + '</div></section>';
  }

  function tableHTML(d) {
    var rows = (d.assets || []).map(function (a) {
      if (a.delay) {
        return '<tr class="delay"><td class="l nm"><b>' + esc(a.name) + '</b><small>' + esc(a.sym) + '</small></td>' +
          '<td colspan="6" class="l">시세 수신 지연 — ' + esc(a.err || 'NO_DATA') + ' (가짜 숫자 없음)</td></tr>';
      }
      return '<tr>' +
        '<td class="l nm"><b>' + esc(a.name) + '</b><small>' + esc(a.sym) + '</small></td>' +
        '<td>' + px(a.price, a.unit) + '</td>' +
        '<td class="' + cls(a.chgPct) + '">' + pct(a.chgPct, 2) + '</td>' +
        '<td class="' + cls(a.bias20) + '">' + pct(a.bias20, 1) + '</td>' +
        '<td class="hide-s">' + (a.rsi == null ? '–' : Number(a.rsi).toFixed(0)) + '</td>' +
        '<td class="hide-s">' + (a.vol20 == null ? '–' : Number(a.vol20).toFixed(0) + '%') + '</td>' +
        '<td><span class="sc">' + (a.score == null ? '–' : a.score) + '</span></td>' +
      '</tr>';
    }).join('');
    return '<section class="idk-sec"><h3>전 종목 실측 지표 <small>' + (d.count ? d.count.live + '/' + d.count.total + '종목 수신' : '') +
      ' · 20일선 괴리 · RSI · 연 변동성 · 종합점수</small></h3>' +
      '<div class="idk-tablewrap"><table class="idk-table"><thead><tr>' +
      '<th class="l">자산</th><th>현재가</th><th>등락</th><th>20일선</th><th class="hide-s">RSI</th><th class="hide-s">변동성</th><th>점수</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }

  function macroHTML(d) {
    if (!d.macro || !d.macro.length) return '';
    var chips = d.macro.map(function (m) {
      return '<span>' + esc(m.note) + ' <b class="' + (m.r >= 0 ? 'up' : 'dn') + '">' + (m.r > 0 ? '+' : '') + Number(m.r).toFixed(2) + '</b></span>';
    }).join('');
    return '<section class="idk-sec"><h3>거시 상관 <small>최근 60일 일간 수익률 상관계수 (-1~+1)</small></h3><div class="idk-macro">' + chips + '</div></section>';
  }

  /* ── 관제실 안에 버튼 끼우기 ───────────────────────────────── */
  function inject() {
    try {
      var nav = document.querySelector('nav.tabs');
      if (nav && !$('btnInvestDesk')) {
        var b = document.createElement('button');
        b.id = 'btnInvestDesk';
        b.type = 'button';
        b.className = 'idk-tab';
        b.setAttribute('aria-label', 'AI 데일리 투자 전망실 열기');
        b.title = '📈 AI 데일리 투자 전망실 — 오늘의 투자처 TOP·6대 자산 전망';
        b.innerHTML = '📈 투자 전망실<span class="dot"></span>';
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); }, true);
        var org = nav.querySelector('[data-tab="org"]');
        if (org && org.parentNode === nav) nav.insertBefore(b, org.nextSibling); else nav.appendChild(b);
      }
      var hb = document.querySelector('header.top .hbtns');
      if (hb && !$('btnInvestDeskTop')) {
        var t = document.createElement('button');
        t.id = 'btnInvestDeskTop';
        t.type = 'button';
        t.className = 'idk-top';
        t.setAttribute('aria-label', 'AI 데일리 투자 전망실 열기');
        t.title = '📈 AI 데일리 투자 전망실';
        t.innerHTML = '📈 <span class="lbl">투자 전망</span>';
        t.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); }, true);
        var promo = hb.querySelector('#btnPromo');
        if (promo && promo.parentNode === hb) hb.insertBefore(t, promo); else hb.appendChild(t);
      }
    } catch (e) {}
  }

  /* 조직도 투자·자산운용부 상세가 열리면 그 안에 전망실 버튼을 붙입니다. */
  function ogHook(box) {
    if (!box || box.__idkObs) return;
    box.__idkObs = true;
    var obs = new MutationObserver(function () { ogInject(box); });
    obs.observe(box, { childList: true, subtree: false });
    ogInject(box);
  }
  function ogInject(box) {
    try {
      var card = box.querySelector('.og-det-card');
      if (!card) return;
      var txt = card.textContent || '';
      if (txt.indexOf('투자·자산운용부') < 0) return;
      if (card.querySelector('.idk-ogbtn')) return;
      var body = card.querySelector('.og-det-body');
      if (!body) return;
      var wrap = document.createElement('div');
      wrap.className = 'idk-ogbtn';
      wrap.style.cssText = 'grid-column:1/-1;margin:0 0 10px;padding:10px;border-radius:12px;border:1px solid rgba(255,213,107,.55);background:linear-gradient(180deg,rgba(255,213,107,.16),rgba(255,213,107,.05));display:flex;align-items:center;gap:10px;flex-wrap:wrap';
      wrap.innerHTML = '<span style="font-size:18px">📈</span>' +
        '<span style="flex:1;min-width:160px;font-size:12.5px;font-weight:900;color:#FFF7DC;line-height:1.45">' +
        'AI 데일리 투자 전망실 — 오늘의 투자처 TOP · 6대 자산 방향</span>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'idk-tab';
      btn.style.height = '32px';
      btn.textContent = '전망실 열기';
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); });
      wrap.appendChild(btn);
      body.insertBefore(wrap, body.firstChild);
    } catch (e) {}
  }
  /* 2026-12-13 — 조직도 카드 클릭은 새 '부서 도킹 우주 사무실'(#cpkDock)로 열립니다.
     그 방 오른쪽 사이드(#cpkSide) 맨 위에 「📈 AI 데일리 투자 전망실」 버튼을 붙입니다. */
  function dockHook() {
    var side = document.getElementById('cpkSide');
    var room = document.getElementById('cpkRoom');
    try {
      if (side && !side.__idkObs) {
        side.__idkObs = true;
        new MutationObserver(function () { dockInject(); }).observe(side, { childList: true, subtree: false });
      }
      if (room && !room.__idkObs) {
        room.__idkObs = true;
        new MutationObserver(function () { dockInject(); }).observe(room, { childList: true, subtree: false });
      }
    } catch (e) {}
    dockInject();
  }
  function dockInject() {
    try {
      var side = document.getElementById('cpkSide');
      var rhd = document.querySelector('#cpkRoom .rhd h3');
      var isInvest = rhd && String(rhd.textContent).indexOf('투자·자산운용부') >= 0;
      var dock = document.getElementById('cpkDock');
      if (!isInvest) {
        var old = side && side.querySelector('.idk-sidebtn');
        if (old) old.parentNode.removeChild(old);
        var fab0 = dock && dock.querySelector('.idk-dockfab');
        if (fab0) fab0.parentNode.removeChild(fab0);
        return;
      }
      var sideVisible = !!(side && side.offsetParent && side.getBoundingClientRect().width > 40);
      if (sideVisible) {
        var fab1 = dock && dock.querySelector('.idk-dockfab');
        if (fab1) fab1.parentNode.removeChild(fab1);
        if (!side.querySelector('.idk-sidebtn')) {
          var wrap = document.createElement('div');
          wrap.className = 'idk-sidebtn';
          wrap.innerHTML = '<button type="button" class="idk-sidego" aria-label="AI 데일리 투자 전망실 열기">' +
            '<b>📈 AI 데일리 투자 전망실</b><span>오늘의 투자처 TOP · 6대 자산 전망</span></button>';
          wrap.querySelector('button').addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation(); open();
          });
          side.insertBefore(wrap, side.firstChild);
        }
        return;
      }
      /* 폰처럼 오른쪽 사이드가 숨는 화면 — 사무실 위에 떠 있는 버튼으로 */
      if (side && side.querySelector('.idk-sidebtn')) side.querySelector('.idk-sidebtn').remove();
      if (dock && !dock.querySelector('.idk-dockfab')) {
        var fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'idk-dockfab';
        fb.setAttribute('aria-label', 'AI 데일리 투자 전망실 열기');
        fb.innerHTML = '📈 AI 데일리 투자 전망실';
        fb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); });
        dock.appendChild(fb);
      }
    } catch (e) {}
  }
  function watchOrg() {
    var n = 0;
    var t = setInterval(function () {
      n++;
      var box = document.getElementById('ogDet');
      if (box) ogHook(box);
      dockHook();
      if (n > 120) clearInterval(t);
    }, 500);
  }

  /* 음성 「투자부 사무실 열어」·카드 클릭 모두 같은 #ogDet 로 그려집니다. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var c = t.closest('[data-og="invest"]');
    if (c) setTimeout(function () { var box = document.getElementById('ogDet'); if (box) { ogHook(box); ogInject(box); } }, 60);
    var d = t.closest('[data-cpk-dept]');
    if (d) setTimeout(function () { dockHook(); dockInject(); }, 120);
  }, true);

  function boot() {
    shell();
    inject();
    watchOrg();
    /* 관제실이 늦게 그려지는 경우(잠금 해제 뒤)에도 버튼이 붙도록 몇 번 더 시도합니다. */
    var n = 0;
    var t = setInterval(function () { n++; inject(); if (n > 40) clearInterval(t); }, 750);
    try {
      window.addEventListener('ceo-skin', function () { /* 색은 CSS 가 따라갑니다 */ });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__llanoInvestDesk = { open: open, close: close, load: load, inject: inject, state: S, _render: render };
})();
