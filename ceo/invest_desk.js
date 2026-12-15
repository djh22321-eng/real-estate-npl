/* ══════════════════════════════════════════════════════════════════════════
   📈 라노 CEO 관제실 · AI 데일리 투자 전망실 (2026-12-13)
   ─ 투자·자산운용부(팀장 도훈 · 상우 · 아영)의 데일리 전망 화면입니다.
   ─ 실측 시세·정량 지표는 서버(llano-api)가 직접 받아 계산하고,
     이 화면은 그 JSON 을 그리기만 합니다. 화면에서 숫자를 만들지 않습니다.
   ─ 탭 3개
       ① 📈 오늘의 전망     — 6대 자산 + 오늘의 투자처 (기존)
       ② 🪙 코인 급등 레이더 — 업비트·빗썸 원화 마켓 전 종목 스캔 + 선제 매수 타점
       ③ 📊 장전 상승 유망주 — 국내·미국·일본·중국(홍콩) 장전 후보 + 상승 확률
   ─ 여는 곳: ① 상단 메뉴 「📈 투자 전망실」 ② 헤더 「📈 투자 전망」
             ③ 조직도 → 투자·자산운용부 카드/사무실 안의 「AI 데일리 투자 전망실」 버튼
   ─ 관리자 세션 토큰(localStorage ceo.sess.v1)이 있어야 열립니다 — PIN 은 화면에 남기지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__llanoInvestDesk) { try { window.__llanoInvestDesk.inject(); } catch (e) {} return; }

  var API = 'https://llano-api.djh22321.workers.dev';
  var ENDPOINT = API + '/ceo/invest-forecast';
  var SCAN = API + '/ceo/invest-scanner';
  var PRED = API + '/ceo/stock-predict';   /* 🔬 종목 정밀 진단 (2026-12-14) */
  var RADAR = API + '/ceo/invest-radar';   /* 🚨 실시간 호재·위험 속보 */
  var S = {
    tab: 'daily',
    data: null, loading: false, err: '', lastTry: 0, timer: null,
    c: { data: null, loading: false, err: '' },     /* 코인 레이더 */
    s: { data: null, loading: false, err: '' },     /* 장전 유망주 */
    view: 'upbit',                                  /* 거래소 화면: upbit·bithumb·daishin_kr·daishin_us */
    viewSym: 'BTC',                                 /* 코인 차트 종목 */
    viewKr: '005930',                               /* 국내 차트 종목 */
    viewUs: 'NASDAQ:NVDA',                          /* 해외 차트 종목 */
    st: { data: null, loading: false, err: '', q: '' },   /* 종목 정밀 진단 */
    cards: {}, card: null, fromTab: '',                    /* 🎬 추천 카드 → 곧바로 4줄 진단·타이밍 */
    radar: { data: null, loading: false, err: '', at: 0 }
  };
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
    /* 2026-12-14 — 워커를 새로 올리면 세션 토큰이 무효가 됩니다(서버 메모리).
       그때 '세션 만료'로 막히지 않게, 이 탭에 들어 있는 PIN 을 먼저 씁니다(PIN 은 만료가 없음). */
    var p = sessPin();
    if (p) return { 'X-Admin-Pin': p };
    var t = sessToken();
    if (t) return { 'X-Admin-Token': t };
    return null;
  }
  function num(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v), d = 2;
    if (a >= 10000) d = 0; else if (a >= 1000) d = 1; else if (a >= 1) d = 2; else d = 4;
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  /* 코인은 0.00001234 처럼 소수점이 길어 따로 표기합니다. */
  function pxf(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v), d = 2;
    if (a >= 1000) d = 0; else if (a >= 100) d = 1; else if (a >= 1) d = 2;
    else if (a >= 0.1) d = 4; else if (a >= 0.01) d = 5; else if (a >= 0.001) d = 6;
    else if (a >= 0.0001) d = 7; else d = 8;
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function moneyKRW(v) {
    if (v == null || !isFinite(v)) return '–';
    if (v >= 1e12) return (v / 1e12).toFixed(1) + '조';
    if (v >= 1e8) return Math.round(v / 1e8).toLocaleString('ko-KR') + '억';
    if (v >= 1e4) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
    return Math.round(v).toLocaleString('ko-KR');
  }
  function px(v, unit) {
    if (v == null || !isFinite(v)) return '–';
    if (unit === '$') return '$' + num(v);
    if (unit === '%') return num(v) + '%';
    if (unit === '원') return num(v) + '원';
    if (unit === 'KRW') return num(v) + '원';
    if (unit === 'USD') return '$' + num(v);
    return num(v) + (unit === 'pt' ? 'pt' : (unit ? unit : ''));
  }
  function pct(v, d) {
    if (v == null || !isFinite(v)) return '–';
    return (v > 0 ? '+' : '') + Number(v).toFixed(d == null ? 2 : d) + '%';
  }
  function cls(v) { return v == null ? 'flat' : (v > 0.0001 ? 'up' : (v < -0.0001 ? 'dn' : 'flat')); }
  function dirOf(d) { return d === 'up' ? { t: '▲ 상승', c: 'up' } : (d === 'down' ? { t: '▼ 하락', c: 'dn' } : (d === 'na' ? { t: '· 자료없음', c: 'na' } : { t: '– 중립', c: 'flat' })); }
  function probCls(p) { return p >= 78 ? 'p-hi' : (p >= 68 ? 'p-mid' : (p >= 58 ? 'p-low' : 'p-watch')); }
  function curSym(cur) { return cur === 'USD' ? '$' : (cur === 'JPY' ? '¥' : (cur === 'CNY' ? '¥' : (cur === 'HKD' ? 'HK$' : (cur === 'KRW' ? '원' : '')))); }
  /* 달러·홍콩달러는 기호를 앞에, 엔·위안·원은 뒤에 붙입니다. */
  function moneyDisp(v, cur) {
    var u = curSym(cur);
    if (v == null || !isFinite(v)) return '–';
    if (u === '$' || u === 'HK$') return u + pxf(v);
    if (u === '¥') return '¥' + pxf(v);
    if (u === '원') return pxf(v) + '원';
    return pxf(v);
  }

  /* ══════════════════════════════════════════════════════════════════════
     🎬 모션 그래픽 매매 타이밍 시뮬레이터 (2026-12-14 · 대표님 지시)
     ─ 투자 전망실의 추천 1·2·3·4·5 카드를 누르면, 종목을 다시 치지 않고
       그 종목의 「🔬 4줄 정밀 진단」과 함께 이 시뮬레이터가 바로 올라옵니다.
       (화면이 그리는 애니메이션 — 서버 응답을 기다리지 않고 즉시 구동)
     ─ 화면이 새 숫자를 만들지 않습니다. 쓰는 값은 전부 서버가 계산한 것입니다.
         진입가 = 추천 카드의 진입 구간(없으면 현재가)
         목표가 = 추천 카드의 1차 목표(없으면 진단의 target1)
         손절선 = 추천 카드의 손절(없으면 진단의 stop)
         날짜   = 180일 백테스트가 낸 중앙 도달 거래일(medUpDays)
         수익률·손익비 = 위 가격들의 비율 계산(반올림) — 임의 가정 없음
     ─ 주식은 「하루 1회 장전·일봉 기준」, 코인은 「실시간 3~5분 캐시」 배지로 구분합니다.
     ══════════════════════════════════════════════════════════════════════ */
  var SIM_WD = ['일', '월', '화', '수', '목', '금', '토'];

  function simTwo(n) { return (n < 10 ? '0' : '') + n; }
  function simNow() {
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      return { y: +o.year, m: +o.month, d: +o.day, hh: +o.hour % 24, mm: +o.minute };
    } catch (e) {
      var d0 = new Date();
      return { y: d0.getFullYear(), m: d0.getMonth() + 1, d: d0.getDate(), hh: d0.getHours(), mm: d0.getMinutes() };
    }
  }
  function simNum(y, m, d) { return Date.UTC(y, m - 1, d); }
  function simParts(n) { var d = new Date(n); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() }; }
  function simDay(n) { var p = simParts(n); return simTwo(p.m) + '-' + simTwo(p.d) + '(' + SIM_WD[p.wd] + ')'; }
  function simAddTrade(n, k) {
    while (k > 0) { n += 86400000; var w = simParts(n).wd; if (w !== 0 && w !== 6) k--; }
    return n;
  }
  /* 주식 — 다음 장 시작(09:05)까지의 거래일. 장중이면 다음 거래일 아침. */
  function simNextSession() {
    var o = simNow(), n = simNum(o.y, o.m, o.d), w = simParts(n).wd;
    if (w >= 1 && w <= 5 && o.hh < 9) return { n: n, hh: 9, mm: 5 };
    n += 86400000;
    while (simParts(n).wd === 0 || simParts(n).wd === 6) n += 86400000;
    return { n: n, hh: 9, mm: 5 };
  }

  /* 이 진단이 어느 추천 카드에서 왔는지 — 이름 또는 심볼로 찾습니다 */
  function simCardFor(p) {
    if (!S.card) return null;
    var c = S.card;
    if (c.name === p.name) return c;
    if (c.sym && p.symbol && String(p.symbol).indexOf(String(c.sym).split('.')[0]) === 0) return c;
    return null;
  }

  function simMoney(v, cur) { return moneyDisp(v, cur); }

  function simPath(x0, y0, x1, y1, up) {
    var d = [], n = 26;
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var e = up ? 1 - Math.pow(1 - t, 1.9) : Math.pow(t, 1.4);
      var w = Math.sin(t * Math.PI * 2.4) * 6 * (1 - t * 0.6);
      var x = x0 + (x1 - x0) * t;
      var y = y0 + (y1 - y0) * e + w;
      d.push((i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return d.join(' ');
  }

  function simHTML(p) {
    var card = simCardFor(p);
    var isCoin = p.market === 'COIN';
    var cur = p.cur || 'KRW';
    var eLo = (card && card.entryLo != null) ? card.entryLo : null;
    var eHi = (card && card.entryHi != null) ? card.entryHi : null;
    var entry = (eLo != null && eHi != null) ? (eLo + eHi) / 2 : p.price;
    var tgt = (card && card.t1 != null) ? card.t1 : (p.ind && p.ind.target1 != null ? p.ind.target1 : null);
    var stp = (card && card.stop != null) ? card.stop : (p.ind && p.ind.stop != null ? p.ind.stop : null);
    if (!entry) return '';
    var bt = p.bt || {};
    var upD = bt.medUpDays != null ? bt.medUpDays : (bt.horizon || 5);
    var upPct = (tgt != null) ? (tgt / entry - 1) * 100 : null;
    var stPct = (stp != null) ? (stp / entry - 1) * 100 : null;
    var rr = (upPct != null && stPct != null && stPct < 0) ? upPct / Math.abs(stPct) : null;

    var o = simNow(), today = simNum(o.y, o.m, o.d);
    var buyTxt, buySub, sellTxt, sellSub, buyShort, sellShort, badge, badgeCls;
    if (isCoin) {
      buyTxt = '지금 즉시 · ' + simTwo(o.hh) + ':' + simTwo(o.mm);
      buySub = '코인은 24시간 — 지금부터 진입 구간';
      sellTxt = simDay(today + 86400000 * upD) + ' 무렵';
      sellSub = '백테스트 중앙 ' + upD + '일 도달';
      buyShort = 'D-0 즉시'; sellShort = '+' + upD + '일';
      badge = '⚡ 코인 · 실시간 3~5분 캐시 갱신'; badgeCls = 'coin';
    } else {
      var ns = simNextSession();
      buyTxt = simDay(ns.n) + ' ' + simTwo(ns.hh) + ':' + simTwo(ns.mm);
      buySub = '장초반 눌림목 · 진입 구간';
      sellTxt = simDay(simAddTrade(ns.n, upD)) + ' 15:20';
      sellSub = '백테스트 중앙 ' + upD + '거래일 도달';
      buyShort = 'D-0 ' + simTwo(ns.hh) + ':' + simTwo(ns.mm); sellShort = '+' + upD + '거래일';
      badge = '📅 주식 · 하루 1회 장전·일봉 기준 갱신'; badgeCls = 'stock';
    }

    /* 그래프 좌표 — 진입·목표·손절 사이만 씁니다 */
    var lo = entry, hi = entry;
    [tgt, stp, p.ind && p.ind.sup1, p.ind && p.ind.res1].forEach(function (v) {
      if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    });
    var pad = (hi - lo) * 0.22 || entry * 0.02;
    lo -= pad; hi += pad;
    var Y = function (v) { return 182 - (v - lo) / (hi - lo) * 140; };
    var X0 = 58, X1 = 688;
    var yE = Y(entry), yT = Y(tgt != null ? tgt : entry * 1.03), yS = stp != null ? Y(stp) : null;

    var svg = [];
    svg.push('<svg class="sim-svg" viewBox="0 0 820 224" preserveAspectRatio="xMidYMid meet" aria-hidden="true">');
    svg.push('<defs>' +
      '<linearGradient id="simFill" x1="0" y1="1" x2="0" y2="0">' +
        '<stop offset="0" stop-color="#FF7B7B" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#FF7B7B" stop-opacity=".28"/></linearGradient>' +
      '<filter id="simGlow" x="-20%" y="-45%" width="140%" height="210%">' +
        '<feGaussianBlur stdDeviation="3" result="b"/>' +
        '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>');
    for (var gi = 0; gi <= 3; gi++) {
      var gy = 52 + gi * 46;
      svg.push('<line x1="' + X0 + '" y1="' + gy + '" x2="' + X1 + '" y2="' + gy + '" stroke="#7CE8FF" stroke-opacity=".10" stroke-width="1"/>');
    }
    if (yS != null) {
      svg.push('<rect x="' + X0 + '" y="' + Math.min(yE, yS).toFixed(1) + '" width="' + (X1 - X0) + '" height="' + Math.abs(yS - yE).toFixed(1) + '" fill="#7FC3FF" fill-opacity=".09"/>');
    }
    svg.push('<rect x="' + X0 + '" y="' + Math.min(yE, yT).toFixed(1) + '" width="' + (X1 - X0) + '" height="' + Math.abs(yT - yE).toFixed(1) + '" fill="url(#simFill)"/>');
    svg.push('<line x1="' + X0 + '" y1="' + yE.toFixed(1) + '" x2="' + X1 + '" y2="' + yE.toFixed(1) + '" stroke="#FFD56B" stroke-width="1.4" stroke-dasharray="7 5"/>');
    svg.push('<line x1="' + X0 + '" y1="' + yT.toFixed(1) + '" x2="' + X1 + '" y2="' + yT.toFixed(1) + '" stroke="#FF7B7B" stroke-opacity=".50" stroke-width="1.2" stroke-dasharray="3 4"/>');
    if (yS != null) svg.push('<line x1="' + X0 + '" y1="' + yS.toFixed(1) + '" x2="' + X1 + '" y2="' + yS.toFixed(1) + '" stroke="#7FC3FF" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="3 4"/>');
    svg.push('<path id="simUpPath" class="sim-line" d="' + simPath(X0 + 4, yE, X1 - 4, yT, true) + '" fill="none" stroke="#FF7B7B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#simGlow)"/>');
    svg.push('<circle class="sim-pulse" cx="' + (X1 - 4) + '" cy="' + yT.toFixed(1) + '" r="9" fill="#FF7B7B" fill-opacity=".16" stroke="#FF9B9B" stroke-opacity=".85" stroke-width="1.4"/>');
    svg.push('<circle class="sim-dot" r="4.6" fill="#FFF6E4" stroke="#FF7B7B" stroke-width="2.4">' +
      '<animateMotion dur="2.4s" begin=".15s" repeatCount="indefinite"><mpath href="#simUpPath"/></animateMotion></circle>');
    svg.push('<text class="sim-t" x="' + (X1 + 10) + '" y="' + (yT - 5).toFixed(1) + '" fill="#FFB3B3">목표 ' + esc(simMoney(tgt != null ? tgt : entry, cur)) + '</text>');
    svg.push('<text class="sim-t" x="' + (X1 + 10) + '" y="' + (yE + 13).toFixed(1) + '" fill="#FFE9AE">진입 ' + esc(simMoney(entry, cur)) + '</text>');
    if (yS != null) svg.push('<text class="sim-t" x="' + (X1 + 10) + '" y="' + (yS + 13).toFixed(1) + '" fill="#A9D6FF">손절 ' + esc(simMoney(stp, cur)) + '</text>');
    svg.push('<text class="sim-x" x="' + X0 + '" y="212">매수 ' + esc(buyShort) + '</text>');
    svg.push('<text class="sim-x" x="' + X1 + '" y="212" text-anchor="end">매도 ' + esc(sellShort) + '</text>');
    svg.push('</svg>');

    var h = [];
    h.push('<section class="sim" aria-label="모션 그래픽 매매 타이밍 시뮬레이터">');
    h.push('<div class="sim-hd"><b>🎬 매매 타이밍 시뮬레이터</b>' +
      '<span class="sim-badge ' + badgeCls + '">' + esc(badge) + '</span></div>');
    if (card) {
      h.push('<div class="sim-from">🎯 <b>' + esc(card.from || '추천 목록') + ' ' + esc(card.rank) + '번</b> 카드에서 바로 — 종목명을 다시 치지 않았습니다</div>');
    }
    h.push('<div class="sim-steps">' +
      '<div class="sim-step buy"><i>①</i><div><span>매수 추천</span><b>' + esc(buyTxt) + '</b>' +
        '<em>' + esc(buySub) + (eLo != null ? ' · ' + esc(simMoney(eLo, cur)) + '~' + esc(simMoney(eHi, cur)) : '') + '</em></div></div>' +
      '<div class="sim-flow" aria-hidden="true">→</div>' +
      '<div class="sim-step sell"><i>②</i><div><span>매도 목표</span><b>' + esc(sellTxt) + '</b>' +
        '<em>' + esc(sellSub) + ' · ' + esc(simMoney(tgt != null ? tgt : entry, cur)) + '</em></div></div>' +
      '</div>');
    h.push('<div class="sim-chart">' + svg.join('') + '</div>');
    h.push('<div class="sim-nums">' +
      '<div class="up"><span>예상 수익률</span><b data-cnt="' + (upPct == null ? '' : upPct.toFixed(2)) + '" data-fmt="pct">0.00%</b></div>' +
      '<div class="dn"><span>손절 방어선</span><b data-cnt="' + (stPct == null ? '' : stPct.toFixed(2)) + '" data-fmt="pct">0.00%</b></div>' +
      '<div class="rr"><span>손익비</span><b data-cnt="' + (rr == null ? '' : rr.toFixed(2)) + '" data-fmt="rr">0.0:1</b></div>' +
      '<div class="pr"><span>상승 확률</span><b data-cnt="' + (p.upProb == null ? '' : p.upProb) + '" data-fmt="int">0%</b></div>' +
      '</div>');
    h.push('<p class="sim-disc">※ ' + esc(p.disclaimer || '본 분석은 참고용 통계이며 최종 투자 판단과 책임은 전적으로 투자자 본인에게 있습니다.') +
      ' 수익률·손익비는 서버가 준 진입·목표·손절 가격의 비율 계산입니다. 주문은 대표님이 직접 누릅니다.</p>');
    h.push('</section>');
    return h.join('');
  }

  /* 숫자 카운트업 — 화면이 열리면 0에서 실제 값까지 올라갑니다 */
  function simAnim() {
    var els = document.querySelectorAll('#idkBody .sim-nums b[data-cnt]');
    if (!els.length) return;
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        var raw = el.getAttribute('data-cnt');
        if (raw === '' || raw == null) { el.textContent = '–'; return; }
        var to = parseFloat(raw), fmt = el.getAttribute('data-fmt');
        function draw(v) {
          if (fmt === 'pct') el.textContent = (v > 0 ? '+' : '') + v.toFixed(2) + '%';
          else if (fmt === 'rr') el.textContent = v.toFixed(1) + ':1';
          else el.textContent = Math.round(v) + '%';
        }
        if (reduce || !isFinite(to)) { draw(isFinite(to) ? to : 0); return; }
        var start = null;
        function step(ts) {
          if (start == null) start = ts;
          var t = Math.min(1, (ts - start) / 900);
          draw(to * (1 - Math.pow(1 - t, 3)));
          if (t < 1) requestAnimationFrame(step);
        }
        draw(0);
        requestAnimationFrame(step);
      })(els[i]);
    }
  }

  /* 카드의 심볼·지역 → 서버가 이해하는 시장 코드 (사전에 없는 종목도 바로 진단) */
  function simMkt(sym, region) {
    var s = String(sym || ''), r = String(region || '').toUpperCase();
    if (r === 'COIN' || /-USD$/.test(s)) return 'COIN';
    if (r === 'KR' || /^\d{6}/.test(s)) return 'KR';
    if (r === 'JP' || /\.T$/.test(s)) return 'JP';
    if (r === 'CN' || r === 'HK' || /\.(HK|SS|SZ)$/.test(s)) return 'HK';
    return 'US';
  }

  /* 추천 카드 → 진단 + 시뮬레이터 (종목명을 다시 치지 않습니다) */
  function openStock(q, card, fromTab) {
    if (!q) return;
    S.fromTab = fromTab || (S.tab === 'stock' ? S.fromTab : S.tab) || 'crypto';
    S.card = card || null;
    setTab('stock');
    loadStock(q, false);
  }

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
        '<div class="idk-tabs" id="idkTabs" role="tablist">' +
          '<button type="button" class="idk-tb on" data-tab="daily" role="tab"><span class="tbf">📈 오늘의 전망</span><span class="tbs">📈 전망</span></button>' +
          '<button type="button" class="idk-tb" data-tab="crypto" role="tab"><span class="tbf">🪙 코인 급등 레이더</span><span class="tbs">🪙 코인</span></button>' +
          '<button type="button" class="idk-tb" data-tab="stocks" role="tab"><span class="tbf">📊 장전 상승 유망주</span><span class="tbs">📊 장전</span></button>' +
          '<button type="button" class="idk-tb" data-tab="stock" role="tab"><span class="tbf">🔬 종목 정밀 진단</span><span class="tbs">🔬 진단</span></button>' +
          '<button type="button" class="idk-tb" data-tab="view" role="tab"><span class="tbf">🏦 거래소 화면</span><span class="tbs">🏦 거래소</span></button>' +
        '</div>' +
        '<div class="idk-radar" id="idkRadar"><span class="rd-wait">🚨 실시간 전 세계 호재·위험 속보를 받는 중…</span></div>' +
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
    /* 추천 카드(1·2·3·4·5)를 누르면 그 종목의 4줄 진단 + 타이밍 시뮬레이터로 바로 (2026-12-14) */
    $('idkBody').addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('a,summary,input,.idk-stk-chip,.ex-b,.ex-s,.idk-b')) return;
      var c = t.closest('[data-q]');
      if (!c) return;
      var q = c.getAttribute('data-q'), key = c.getAttribute('data-ck');
      if (!q) return;
      e.preventDefault();
      openStock(q, (key && S.cards[key]) || null, S.tab === 'stock' ? S.fromTab : S.tab);
    });
    $('idkBody').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var c = e.target && e.target.closest ? e.target.closest('.simq') : null;
      if (!c) return;
      e.preventDefault();
      openStock(c.getAttribute('data-q'), S.cards[c.getAttribute('data-ck')] || null, S.tab === 'stock' ? S.fromTab : S.tab);
    });
    $('idkRefresh').addEventListener('click', function () { refresh(); });
    var tabs = $('idkTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.idk-tb') : null;
        if (!b) return;
        setTab(b.getAttribute('data-tab'));
      });
    }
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

  /* ── 탭 ─────────────────────────────────────────────────── */
  function setTab(tab) {
    if (tab !== 'daily' && tab !== 'crypto' && tab !== 'stocks' && tab !== 'stock' && tab !== 'view') tab = 'daily';
    S.tab = tab;
    var tabs = $('idkTabs');
    if (tabs) {
      var bs = tabs.querySelectorAll('.idk-tb');
      for (var i = 0; i < bs.length; i++) {
        bs[i].classList.toggle('on', bs[i].getAttribute('data-tab') === tab);
      }
    }
    var cb = $('idkCopy');
    if (cb) cb.textContent = (tab === 'crypto' || tab === 'view') ? '📋 코인 레이더 복사' : (tab === 'stocks' ? '📋 장전 브리핑 복사' : (tab === 'stock' ? '📋 4줄 진단 복사' : '📋 데일리 브리핑 복사'));
    var body = $('idkBody');
    if (body) body.scrollTop = 0;
    if (tab === 'crypto' && !S.c.data) loadScan('crypto', false);
    else if (tab === 'stocks' && !S.s.data) loadScan('stocks', false);
    else if (tab === 'view' && !S.c.data) loadScan('crypto', false);
    if (!S.radar.data) loadRadar(false);
    render();
  }

  /* ── 열기/닫기 ─────────────────────────────────────────── */
  function open(tab) {
    shell();
    ROOT.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    if (tab && typeof tab === 'string') {
      S.tab = tab;
      var tabs = $('idkTabs');
      if (tabs) {
        tabs.querySelectorAll('button').forEach(function (btn) {
          btn.classList.toggle('on', btn.getAttribute('data-t') === S.tab);
        });
      }
      render();
    }
    if (!S.data) load(false);
    if (S.tab === 'crypto' && !S.c.data) loadScan('crypto', false);
    if (S.tab === 'stocks' && !S.s.data) loadScan('stocks', false);
    if (S.tab === 'view' && !S.c.data) loadScan('crypto', false);
    if (!S.radar.data) loadRadar(false);
    var b = $('idkBody');
    if (b) b.scrollTop = 0;
  }
  function close() {
    if (!ROOT) return;
    ROOT.hidden = true;
    document.documentElement.style.overflow = '';
  }
  function refresh() {
    if (S.tab === 'crypto') loadScan('crypto', true);
    else if (S.tab === 'stocks') loadScan('stocks', true);
    else if (S.tab === 'stock') {
      if (S.st.q) loadStock(S.st.q, true); else renderStock();
      return;
    }
    else if (S.tab === 'view') {
      /* 거래소 화면은 차트를 새로 그려 새 시세를 받습니다(코인 데이터도 함께 갱신). */
      if (!S.c.data) loadScan('crypto', true); else render();
    } else load(true);
  }

  /* ── 데이터 (오늘의 전망) ───────────────────────────────── */
  function load(fresh) {
    if (S.loading) return;
    var h = authH();
    if (!h) { S.err = 'LOCKED'; render(); return; }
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

  /* ── 데이터 (코인 레이더 · 장전 유망주) ─────────────────── */
  function loadScan(part, fresh) {
    var slot = (part === 'crypto') ? S.c : S.s;
    if (slot.loading) return;
    var h = authH();
    if (!h) { slot.err = 'LOCKED'; render(); return; }
    slot.loading = true;
    slot.err = '';
    render();
    var url = SCAN + '?part=' + part + (fresh ? '&fresh=1&t=' + Date.now() : '&t=' + Date.now());
    var ctl = null, timer = null;
    try { ctl = new AbortController(); timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 60000); } catch (e) {}
    fetch(url, { headers: h, cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; });
      })
      .then(function (o) {
        clearTimeout(timer);
        var j = o.j || {};
        var d = (part === 'crypto') ? j.crypto : j.stocks;
        if (o.status === 200 && j.ok && d) {
          slot.data = d;
          slot.err = '';
        } else if (o.status === 401) {
          slot.err = 'AUTH';
        } else if (o.status === 429) {
          slot.err = 'RATE';
        } else {
          slot.err = (j && j.message) ? String(j.message) : ('HTTP ' + o.status);
        }
      })
      .catch(function (e) {
        clearTimeout(timer);
        slot.err = 'NET:' + String((e && e.message) || e).slice(0, 80);
      })
      .then(function () {
        slot.loading = false;
        render();
      });
  }

  function copyBrief() {
    var txt = '', label = '브리핑';
    if (S.tab === 'crypto' || S.tab === 'view') { txt = (S.c.data && S.c.data.brief) || ''; label = '코인 레이더'; }
    else if (S.tab === 'stocks') { txt = (S.s.data && S.s.data.brief) || ''; label = '장전 브리핑'; }
    else if (S.tab === 'stock') { txt = (S.st.data && S.st.data.brief) || ''; label = '종목 진단'; }
    else { txt = (S.data && S.data.briefing) || ''; label = '데일리 브리핑'; }
    if (!txt) { toast('아직 ' + label + '이 없습니다'); return; }
    var done = function () { toast(label + '을 복사했습니다 — 카톡·메모에 붙여 넣으세요'); };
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
    if (S.tab === 'crypto') { if (rf) { rf.disabled = !!S.c.loading; rf.textContent = S.c.loading ? '⏳ 업비트·빗썸 전 종목 스캔 중…' : '🔄 지금 다시 스캔'; } }
    else if (S.tab === 'stocks') { if (rf) { rf.disabled = !!S.s.loading; rf.textContent = S.s.loading ? '⏳ 장전 후보 계산 중…' : '🔄 지금 다시 스캔'; } }
    else if (S.tab === 'stock') { if (rf) { rf.disabled = !!S.st.loading; rf.textContent = S.st.loading ? '⏳ 종목 계산 중…' : '🔄 다시 진단'; } }
    else if (S.tab === 'view') { if (rf) { rf.disabled = false; rf.textContent = '🔄 차트 새로고침'; } }
    else if (rf) { rf.disabled = !!S.loading; rf.textContent = S.loading ? '⏳ 실측 시세 받는 중…' : '🔄 최신 시세 다시 분석'; }

    if (S.tab === 'crypto') return renderCrypto();
    if (S.tab === 'stock') return renderStock();
    if (S.tab === 'stocks') return renderStocks();
    if (S.tab === 'view') return renderView();

    if (S.loading && !S.data) {
      body.innerHTML = '<div class="idk-load"><div class="sp"></div>' +
        '<b>전 세계 6대 자산 실측 시세를 받고 있습니다</b>' +
        '<p>코스피·코스닥 · 미국·일본·중국 주식 · 코인 · 금·원유·구리 · 원/달러·금리<br>' +
        '야후 파이낸스 일봉 6개월을 서버가 직접 받아 이동평균·RSI·변동성을 계산합니다 (10~30초)</p></div>';
      $('idkAt').textContent = '–';
      return;
    }
    if (S.err && !S.data) {
      body.innerHTML = errHTML(S.err, function () { load(false); });
      bindErr();
      return;
    }
    if (S.err && S.data) {
      /* 새로 분석이 실패해도 지난 분석은 그대로 보여 줍니다. */
      var warn = document.createElement('div');
      warn.className = 'idk-err';
      warn.innerHTML = '<b>새 분석을 받지 못했습니다 — 아래는 직전 분석입니다</b><p>' + esc(errMsg(S.err)) + '</p>';
      body.innerHTML = warn.outerHTML + bodyHTML(S.data);
      bindErr();
      return;
    }
    if (!S.data) { body.innerHTML = '<div class="idk-load"><b>불러올 분석이 없습니다</b></div>'; return; }
    body.innerHTML = bodyHTML(S.data);
    bindErr();
  }

  function errMsg(e) {
    if (e === 'LOCKED') return '관제실 잠금을 먼저 풀어 주세요 — 잠금을 풀면 세션 토큰으로 바로 열립니다.';
    if (e === 'AUTH') return '관리자 세션이 만료되었습니다. 관제실을 다시 잠갔다가 새 PIN 으로 풀어 주세요.';
    if (e === 'RATE') return '다시 분석·다시 스캔은 횟수 제한이 있습니다. 잠시 뒤에 눌러 주세요.';
    if (String(e).indexOf('NET:') === 0) return '네트워크가 끊겼거나 응답이 늦었습니다(' + esc(String(e).slice(4)) + ').';
    return esc(e || '알 수 없는 오류');
  }
  function errHTML(e, fn) {
    return '<div class="idk-err"><b>불러오지 못했습니다</b><p>' + errMsg(e) + '</p>' +
      '<button class="idk-b" id="idkRetry" type="button">다시 시도</button></div>';
  }
  function bindErr() {
    var r = $('idkRetry');
    if (r) r.addEventListener('click', function () { refresh(); });
  }

  /* ══════════════════════════════════════════════════════════
     ① 오늘의 전망 (기존 화면)
     ══════════════════════════════════════════════════════════ */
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

  function aiPickNote(d, i) { return ''; }

  function picksHTML(d) {
    var picks = d.picks || [];
    if (!picks.length) return '';
    var cards = picks.map(function (p, i) {
      var dir = cls(p.chgPct);
      var why = (p.why || []).slice(0, 4).map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('');
      var note = aiPickNote(d, i);
      var dpKey = 'd:' + p.sym;
      S.cards[dpKey] = { name: p.name, sym: String(p.sym || '').replace(/-USD$/, ''), region: /-USD$/.test(String(p.sym || '')) ? 'COIN' : 'US',
        entryLo: p.entryLo, entryHi: p.entryHi, t1: p.targetShort, stop: p.stop, rank: p.rank || i + 1, from: '오늘의 전망' };
      return '<div class="idk-pick simq' + (i === 0 ? ' top1' : '') + '" data-q="' + esc(p.name) + '" data-ck="' + esc(dpKey) + '" role="button" tabindex="0">' +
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
        '<span class="simgo">🔬 4줄 진단 + 🎬 매매 타이밍 ›</span>' +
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

  /* ══════════════════════════════════════════════════════════
     🚨 실시간 호재🟢·위험🔴 속보 띠 (2026-12-14)
     ══════════════════════════════════════════════════════════ */
  function loadRadar(fresh) {
    var r = S.radar;
    if (r.loading) return;
    var h = authH();
    if (!h) return;
    r.loading = true;
    var url = RADAR + (fresh ? '?fresh=1&t=' : '?t=') + Date.now();
    var ctl = null, timer = null;
    try { ctl = new AbortController(); timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 30000); } catch (e) {}
    fetch(url, { headers: h, cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r0) { return r0.json().catch(function () { return {}; }); })
      .then(function (j) {
        clearTimeout(timer);
        if (j && j.ok) { r.data = j; r.err = ''; r.at = Date.now(); }
        else r.err = (j && (j.message || j.error)) || '속보 수신 실패';
      })
      .catch(function (e) { clearTimeout(timer); r.err = String((e && e.message) || e).slice(0, 60); })
      .then(function () { r.loading = false; paintRadar(); });
  }

  function cut(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }

  function paintRadar() {
    var box = $('idkRadar');
    if (!box) return;
    var d = S.radar.data;
    if (!d) {
      box.innerHTML = '<span class="rd-wait">' + (S.radar.err ? '🚨 속보를 받지 못했습니다 — ' + esc(S.radar.err) : '🚨 실시간 전 세계 호재·위험 속보를 받는 중…') + '</span>';
      return;
    }
    var moodCls = d.mood === 'risk_on' ? 'on' : (d.mood === 'risk_off' ? 'off' : 'mid');
    var moodTxt = d.mood === 'risk_on' ? '🟢 위험 선호' : (d.mood === 'risk_off' ? '🔴 위험 회피' : '🟡 중립');
    var items = [];
    (d.green || []).slice(0, 2).forEach(function (g) {
      items.push('<span class="rd-it g" title="' + esc(g.t) + '">🟢 ' + esc(cut(g.t, 32)) + '<i>' + esc(g.ago || '') + '</i></span>');
    });
    (d.red || []).slice(0, 2).forEach(function (g) {
      items.push('<span class="rd-it r" title="' + esc(g.t) + '">🔴 ' + esc(cut(g.t, 32)) + '<i>' + esc(g.ago || '') + '</i></span>');
    });
    /* 급등·급락은 한 칸에 — 띠에는 핵심 5건까지만 (나머지는 종목 탭에서) */
    var mv = d.movers || {};
    var mvBits = [];
    if ((mv.up || []).length) mvBits.push('🚀 ' + (mv.up || []).slice(0, 2).map(function (x) { return esc(x.name) + ' +' + Number(x.pct).toFixed(0) + '%'; }).join(' · '));
    if ((mv.down || []).length) mvBits.push('💧 ' + (mv.down || []).slice(0, 2).map(function (x) { return esc(x.name) + ' ' + Number(x.pct).toFixed(0) + '%'; }).join(' · '));
    if (mvBits.length) items.push('<span class="rd-it m" title="빗썸 원화 24시간">' + mvBits.join('  ') + '</span>');
    if (!items.length) items.push('<span class="rd-wait">지금은 걸러 낼 만한 속보가 없습니다 — 잠시 뒤 다시 확인합니다.</span>');
    box.innerHTML = '<span class="rd-mood ' + moodCls + '">' + moodTxt + '</span>' +
      '<div class="rd-flow">' + items.join('') + '</div>' +
      '<span class="rd-at">' + esc((d.kst || '').slice(5)) + '</span>';
  }

  /* ══════════════════════════════════════════════════════════
     🔬 종목 정밀 진단 — 4줄(정보·상승·하락·검증)
     ══════════════════════════════════════════════════════════ */
  var STK_CHIPS = ['삼성전자', 'SK하이닉스', '엔비디아', '테슬라', '비트코인', '리플', '도지코인', '카카오'];

  function loadStock(q, fresh) {
    var st = S.st;
    if (st.loading) return;
    var h = authH();
    if (!h) { st.err = 'LOCKED'; renderStock(); return; }
    st.loading = true; st.err = ''; st.q = q;
    renderStock();
    var hint = '';
    if (S.card && (S.card.name === q || (S.card.sym && String(S.card.sym).split('.')[0] === String(q).toUpperCase()))) {
      hint = '&sym=' + encodeURIComponent(S.card.sym || '') + '&mkt=' + encodeURIComponent(simMkt(S.card.sym, S.card.region));
    }
    var url = PRED + '?q=' + encodeURIComponent(q) + hint + (fresh ? '&fresh=1&t=' : '&t=') + Date.now();
    var ctl = null, timer = null;
    try { ctl = new AbortController(); timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 45000); } catch (e) {}
    fetch(url, { headers: h, cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; });
      })
      .then(function (o) {
        clearTimeout(timer);
        var j = o.j || {};
        if (o.status === 200 && j.ok) { st.data = j; st.err = ''; }
        else if (o.status === 401) st.err = 'AUTH';
        else if (o.status === 404) st.err = j.message || '종목을 찾지 못했습니다.';
        else if (o.status === 429) st.err = 'RATE';
        else st.err = j.message || ('HTTP ' + o.status);
      })
      .catch(function (e) { clearTimeout(timer); st.err = 'NET:' + String((e && e.message) || e).slice(0, 60); })
      .then(function () { st.loading = false; renderStock(); });
  }

  function renderStock() {
    var body = $('idkBody');
    if (!body) return;
    var st = S.st;
    var chips = STK_CHIPS.map(function (c) {
      return '<button type="button" class="idk-stk-chip' + (st.q === c ? ' on' : '') + '" data-q="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    var back = '';
    if (S.fromTab && S.fromTab !== 'stock') {
      var bnm = { daily: '오늘의 전망', crypto: '코인 급등 레이더', stocks: '장전 상승 유망주', view: '거래소 화면' }[S.fromTab] || '목록';
      back = '<button type="button" class="idk-back" id="idkBack">‹ ' + bnm + ' 목록으로</button>';
    }
    var h = back + '<section class="idk-stk-top">' +
      '<div class="idk-stk-search">' +
        '<input id="idkSTQ" type="search" inputmode="search" autocomplete="off" spellcheck="false" placeholder="종목 이름을 치세요 — 삼성전자 · 엔비디아 · 비트코인 · 리플 · 005930 · NVDA" value="' + esc(st.q || '') + '">' +
        '<button type="button" class="idk-b gold" id="idkSTGO">🔬 진단</button>' +
      '</div>' +
      '<div class="idk-stk-chips">' + chips + '</div>' +
      '<p class="idk-stk-hint">서버가 1년 실제 일봉 · 글로벌 거시 · 실시간 뉴스를 받아 <b>과거 180일 같은 신호의 적중률</b>까지 계산합니다 (5~15초).</p>' +
    '</section>';

    if (st.err) {
      var msg = st.err === 'LOCKED' ? '관제실 잠금을 먼저 풀어 주세요.' : (st.err === 'AUTH' ? '관리자 세션이 만료되었습니다 — 다시 잠갔다 풀어 주세요.' : (st.err === 'RATE' ? '다시 진단은 5분에 10번까지입니다. 잠시 뒤 눌러 주세요.' : st.err));
      h += '<div class="idk-err"><b>진단하지 못했습니다</b><p>' + esc(msg) + '</p>' +
        (st.err !== 'RATE' ? '<div class="idk-stk-chips" style="margin-top:8px">' + chips + '</div>' : '') + '</div>';
    }
    if (st.loading) {
      h += '<div class="idk-load"><div class="sp"></div><b>' + esc(st.q || '종목') + ' 정밀 계산 중…</b>' +
        '<p>일봉 250개 → RSI·MACD·볼린저·이동평균·거래량·ATR 계산 → 과거 180일 같은 신호의 5거래일 성과 백테스트 → 거시·뉴스 믹싱</p></div>';
    }
    if (st.data && !st.loading) h += stockHTML(st.data);
    if (!st.data && !st.loading && !st.err) {
      h += '<div class="idk-stk-intro"><b>🔬 아무 종목이나 넣어 보세요</b>' +
        '<p>딱 4줄로 답합니다 — <b>📰 핵심 정보 · 📈 상승(언제) · 📉 하락(언제) · ⚖️ 적중률</b></p>' +
        '<div class="idk-stk-sample"><span>📈 상승 62% · 저항 183,540원 위 마감 + 거래량 1.2배 → 3~5거래일 내 186,885원 도전</span>' +
        '<span>📉 하락 38% · 종가 169,982원 이탈 → 평균 2~4거래일 내 169,000원까지 조정 위험</span></div>' +
        '<p class="idk-stk-hint">표본이 적으면 “표본 적음”이라고 그대로 적습니다. 없는 숫자는 만들지 않습니다.</p></div>';
    }
    body.innerHTML = h;
    bindStock();
  }

  function bindStock() {
    var go = $('idkSTGO');
    var inp = $('idkSTQ');
    function submit() {
      if (!inp) return;
      var q = String(inp.value || '').trim();
      if (!q) { toast('종목 이름을 먼저 넣어 주세요'); return; }
      loadStock(q, false);
    }
    if (go) go.addEventListener('click', submit);
    if (inp) {
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      if (!S.st.q) { try { inp.focus(); } catch (e) {} }
    }
    var cp = $('idkSTCopy');
    if (cp) cp.addEventListener('click', function () { copyBrief(); });
    var ag = $('idkSTAgain');
    if (ag) ag.addEventListener('click', function () { if (S.st.q) loadStock(S.st.q, true); });
    var bk = $('idkBack');
    if (bk) bk.addEventListener('click', function () { setTab(S.fromTab || 'crypto'); });
    simAnim();
    var chips2 = document.querySelectorAll('#idkBody .idk-stk-chip');
    for (var i = 0; i < chips2.length; i++) {
      chips2[i].addEventListener('click', function () {
        var q = this.getAttribute('data-q');
        if (q) loadStock(q, false);
      });
    }
  }

  function stockHTML(p) {
    var chg = p.chgPct;
    var kst = (p.kst || '').slice(5);
    var up = p.upProb == null ? 0 : p.upProb, dn = 100 - up;
    var h = '<section class="idk-stk-card">' +
      '<div class="idk-stk-hd">' +
        '<div class="nm"><b>' + esc(p.name) + '</b><small>' + esc(p.symbol) + (p.exch ? ' · ' + esc(p.exch) : '') + ' · ' + esc(kst) + '</small></div>' +
        '<div class="px"><b>' + esc(p.priceTxt || num(p.price)) + '</b><span class="' + cls(chg) + '">' + pct(chg, 2) + '</span></div>' +
      '</div>' +
      '<div class="idk-stk-prob">' +
        '<div class="bar"><i class="u" style="width:' + up + '%"></i><i class="d" style="width:' + dn + '%"></i></div>' +
        '<div class="lb"><span class="u">📈 상승 ' + up + '%</span><span class="d">📉 하락 ' + dn + '%</span></div>' +
      '</div>' +
      simHTML(p) +
      lineRow('📰', '핵심 정보', p.lines.info, 'n') +
      lineRow('📈', '상승 · 언제', p.lines.up, 'u') +
      lineRow('📉', '하락 · 언제', p.lines.down, 'd') +
      lineRow('⚖️', '검증 · 고지', p.lines.verify, 'v');

    var ind = p.ind || {};
    var chips = [];
    if (ind.rsi != null) chips.push('RSI ' + Number(ind.rsi).toFixed(0));
    if (ind.ma20) chips.push('20일선 ' + num(ind.ma20));
    if (ind.volRatio != null) chips.push('거래량 ' + Number(ind.volRatio).toFixed(2) + '배');
    if (ind.atrP != null) chips.push('변동성 ' + Number(ind.atrP).toFixed(1) + '%/일');
    if (ind.res1) chips.push('저항 ' + num(ind.res1));
    if (ind.sup1) chips.push('지지 ' + num(ind.sup1));
    if (chips.length) h += '<div class="idk-stk-ind">' + chips.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>';

    var bt = p.bt || {};
    if (bt.n != null) {
      h += '<div class="idk-stk-bt"><div class="h">⚖️ 180일 실제 백테스트 <small>같은 신호 점수대(±' + bt.band + ') · 기준 ' + bt.horizon + '거래일</small></div>' +
        '<div class="idk-stk-bt-row">' +
          '<div><span>유사 신호</span><b>' + bt.n + '회</b></div>' +
          '<div><span>상승 적중</span><b>' + bt.hits + '회</b></div>' +
          '<div class="' + ((bt.rate || 0) >= (bt.baseRate || 0) ? 'good' : 'bad') + '"><span>적중률</span><b>' + (bt.rate == null ? '–' : bt.rate.toFixed(1) + '%') + '</b></div>' +
          '<div><span>전체 평균</span><b>' + (bt.baseRate == null ? '–' : bt.baseRate.toFixed(1) + '%') + '</b></div>' +
          '<div><span>5일 평균</span><b class="' + cls(bt.avgFwd) + '">' + (bt.avgFwd == null ? '–' : pct(bt.avgFwd, 2)) + '</b></div>' +
        '</div></div>';
    }
    if (p.warn && p.warn.length) {
      h += '<p class="idk-stk-warn">⚠ ' + p.warn.map(esc).join(' · ') + '</p>';
    }
    if (p.news && p.news.length) {
      h += '<div class="idk-stk-news"><div class="h">📰 이 종목 최근 뉴스 <small>호재 🟢 / 위험 🔴 자동 분류</small></div>' +
        p.news.map(function (n) {
          return '<a href="' + esc(n.url || '#') + '" target="_blank" rel="noopener" class="' + (n.side === 'good' ? 'g' : 'r') + '">' +
            (n.side === 'good' ? '🟢 ' : '🔴 ') + esc(iaShort(n.title, 60)) + '<i>' + esc(iaAgo(n.at)) + '</i></a>';
        }).join('') + '</div>';
    }
    h += '<div class="idk-stk-foot">' +
      '<button type="button" class="idk-b gold" id="idkSTCopy">📋 4줄 복사</button>' +
      '<button type="button" class="idk-b" id="idkSTAgain">🔄 다시 진단</button>' +
      '<span class="src">업비트·야후 실측 시세로 서버가 계산 · 투자 권유 아님</span></div>' +
      '<p class="idk-stk-disc">' + esc(p.disclaimer || '본 분석은 참고용 통계이며 최종 투자 판단과 책임은 전적으로 투자자 본인에게 있습니다.') + '</p>' +
      '</section>';
    return h;
  }

  function lineRow(em, label, txt, kind) {
    var body = String(txt || '').replace(/^(📰|📈|📉|⚖️)\s*/, '');
    return '<div class="idk-4l ' + kind + '"><span class="lb"><i>' + em + '</i>' + esc(label) + '</span><span class="tx">' + esc(body) + '</span></div>';
  }

  function iaShort(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function iaAgo(iso) {
    var t = Date.parse(iso || '');
    if (!isFinite(t)) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 60) return m <= 0 ? '방금' : m + '분 전';
    if (m < 1440) return Math.round(m / 60) + '시간 전';
    return Math.round(m / 1440) + '일 전';
  }

  /* ══════════════════════════════════════════════════════════
     ② 🪙 코인 급등 레이더
     ══════════════════════════════════════════════════════════ */
  function renderCrypto() {
    var body = $('idkBody');
    var st = S.c;
    if (st.loading && !st.data) {
      body.innerHTML = '<div class="idk-load"><div class="sp"></div>' +
        '<b>업비트 · 빗썸 원화 마켓 전 종목을 훑고 있습니다</b>' +
        '<p>① 전 종목 시세·24시간 거래대금·당일 거래대금 배수 스캔 (2~3초)<br>' +
        '② 거래대금·급등·급락 상위 종목의 200시간봉 정밀 분석 — 이평선·RSI·볼린저·거래대금 급증 배수<br>' +
        '가짜 숫자를 만들지 않습니다. 시세가 없으면 그 종목은 빠집니다 (10~25초)</p></div>';
      $('idkAt').textContent = '–';
      return;
    }
    if (st.err && !st.data) { body.innerHTML = errHTML(st.err); bindErr(); return; }
    var d = st.data;
    if (!d) { body.innerHTML = '<div class="idk-load"><b>스캔 결과가 없습니다</b></div>'; return; }
    var when = (d.kst || '') + (d.cached ? ' · 캐시 ' + (d.cacheAgeMin || 0) + '분' : ' · 방금 스캔');
    if (st.err) when = '⚠ 새 스캔 실패 — 직전 결과 · ' + when;
    var at = $('idkAt'); if (at) at.textContent = when;
    var src = $('idkSrc'); if (src) src.textContent = when + ' · ' + (d.source || '실측 시세') + ' · 투자 권유 아님';

    var h = [];
    h.push(scanBar(d));
    h.push('<div class="ex-bar mini">' +
      '<button type="button" class="ex-b" data-ex="upbit">🪙 업비트 화면</button>' +
      '<button type="button" class="ex-b" data-ex="bithumb">🪙 빗썸 화면</button>' +
      '<button type="button" class="ex-b" data-ex="daishin_kr">📈 대신증권</button>' +
      '</div>');
    if (d.timing && d.timing.length) {
      h.push('<section class="idk-sec"><h3>🎯 선제 매수 타점 — 지금이 상승 초입 <small>상승 확률 순 · 진입 구간·1차 목표·손절</small></h3>' +
        '<div class="idk-cards">' + d.timing.map(function (c, i) { return coinCard(c, i, true); }).join('') + '</div></section>');
    } else {
      h.push('<section class="idk-sec"><h3>🎯 선제 매수 타점</h3><div class="idk-none">지금은 기준을 넘는 타점이 없습니다 — <b>추격 매수보다 관망</b>이 낫습니다. 아래 1시간·1~2일 후보는 계속 지켜보세요.</div></section>');
    }
    h.push(coinList('⚡ 1시간 내 급등 모멘텀 TOP 5', '거래대금 3시간 급증 · 1시간/3시간 양전 · 과열 제외', d.fast_1h,
      '지금은 3시간 거래대금이 평소의 1.8배를 넘고 1시간·3시간 흐름이 양전인 종목이 없습니다. 급등 초기 신호가 약한 시간이라 <b>억지로 채우지 않았습니다</b>.'));
    h.push(coinList('📅 1~2일 데일리 스윙 TOP 5', '이평선 눌림 지지 · 골든크로스 임박 · RSI 반등 구간', d.swing_1d,
      '지금은 이평선 지지·골든크로스·RSI 반등이 겹치는 종목이 없습니다.'));
    if (d.hot && d.hot.length) {
      h.push('<section class="idk-sec"><h3>🚫 추격 금지 — 이미 많이 오른 종목 <small>30~50% 폭등 뒤 상투 위험</small></h3>' +
        '<div class="idk-hot">' + d.hot.map(function (c) {
          var why = (c.chg72 != null && c.chg72 > 45) ? ('3일 ' + pct(c.chg72, 0)) : ('24h ' + pct(c.chg24, 1));
          return '<span>' + esc(dispName(c.name, c.sym)) + ' <b class="' + cls(c.chg24) + '">' + pct(c.chg24, 1) + '</b><em>' + why + ' · RSI ' + (c.rsi == null ? '–' : c.rsi.toFixed(0)) + '</em></span>';
        }).join('') + '</div>' +
        '<p class="idk-note" style="margin-top:6px">이 종목들은 확률 계산에서 과열 감점을 받아 상위에서 빠졌습니다. 눌림이 온 뒤에 다시 보십시오.</p></section>');
    }
    if (d.watch && d.watch.length) {
      h.push('<section class="idk-sec"><h3>👀 관찰 후보 <small>기준(거래대금 급증 1.8배·확률 58% 이상)에는 못 미침 — 추천 아님</small></h3>' +
        '<div class="idk-watch">' + d.watch.map(function (c) {
          return '<span><b>' + esc(dispName(c.name, c.sym)) + '</b> ' + pxf(c.price) + '원 <em class="' + cls(c.chg24) + '">' + pct(c.chg24, 1) + '</em> <i>' + c.prob + '%</i></span>';
        }).join('') + '</div></section>');
    }
    h.push(moversHTML(d));
    h.push(topsHTML(d));
    h.push('<p class="idk-note">' + esc(cryptoNote(d)) + '</p>');
    body.innerHTML = h.join('');
    var eb = body.querySelector('.ex-bar.mini');
    if (eb) eb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ex-b') : null;
      if (!b) return;
      S.view = b.getAttribute('data-ex');
      setTab('view');
    });
  }

  function scanBar(d) {
    var s = d.stats || {};
    return '<div class="idk-scan">' +
      '<div><i>업비트</i><b>' + (s.upbit_markets || 0) + '</b><span>원화 마켓</span></div>' +
      '<div><i>빗썸</i><b>' + (s.bithumb_markets || 0) + '</b><span>원화 마켓</span></div>' +
      '<div><i>상승</i><b class="up">' + (s.rise || 0) + '</b><span>24h +</span></div>' +
      '<div><i>하락</i><b class="dn">' + (s.fall || 0) + '</b><span>24h −</span></div>' +
      '<div><i>정밀 분석</i><b>' + (s.candle_checked || 0) + '</b><span>200시간봉</span></div>' +
      '</div>';
  }

  function coinCard(c, i, big) {
    var ex = c.src === 'upbit' ? '업비트' : '빗썸';
    var pcls = probCls(c.prob);
    var entryMid = (c.entryLo != null && c.entryHi != null) ? (c.entryLo + c.entryHi) / 2 : c.price;
    var toEntry = entryMid ? (entryMid / c.price - 1) * 100 : null;
    var toT1 = (c.t1 && c.price) ? (c.t1 / c.price - 1) * 100 : null;
    var toStop = (c.stop && c.price) ? (c.stop / c.price - 1) * 100 : null;
    var why = (c.why || []).slice(0, big ? 5 : 3).map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('');
    var basis = (c.basis || []).map(function (b) {
      return '<span class="' + (b.v < 0 ? 'neg' : '') + '">' + esc(b.k) + ' <b>' + (b.v > 0 ? '+' : '') + b.v + '</b></span>';
    }).join('');
    var cKey = 'c:' + c.sym;
    var recAtRaw = (S.c.data && S.c.data.at) ? new Date(S.c.data.at) : new Date();
    if (isNaN(recAtRaw.getTime())) recAtRaw = new Date();
    var recTime = recAtRaw.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
    var estEta = (c.surge3 >= 3.0 || c.chg1 >= 4.0) ? '약 1~3시간'
      : ((c.surge3 >= 1.8 || c.chg3 >= 3.0) ? '약 2~5시간' : '약 4~10시간');
    S.cards[cKey] = { name: dispName(c.name, c.sym), sym: c.sym, region: 'COIN',
      entryLo: c.entryLo, entryHi: c.entryHi, t1: c.t1, stop: c.stop, rank: i + 1, from: big ? '선제 매수 타점' : '코인 레이더' };
    return '<div class="idk-coin simq' + (big && i === 0 ? ' top1' : '') + '" data-q="' + esc(dispName(c.name, c.sym)) + '" data-ck="' + esc(cKey) + '" role="button" tabindex="0">' +
      '<div class="ic-hd">' +
        '<span class="idk-rank">' + (i + 1) + '</span>' +
        '<span class="nm"><b>' + esc(dispName(c.name, c.sym)) + '</b><small>' + ex + ' · ' + esc(c.sym) + ' · 24h <b class="' + cls(c.chg24) + '">' + pct(c.chg24, 1) + '</b></small></span>' +
        '<span class="idk-prob ' + pcls + '"><i>상승 확률</i><b>' + c.prob + '%</b></span>' +
      '</div>' +
      '<div class="ic-px"><b>' + pxf(c.price) + '원</b>' +
        '<span class="' + cls(c.chg1) + '">1시간 ' + pct(c.chg1, 1) + '</span>' +
        '<span class="' + cls(c.chg3) + '">3시간 ' + pct(c.chg3, 1) + '</span>' +
        '<em class="idk-phase">' + esc(c.phase || '') + '</em></div>' +
      '<div class="ic-kv">' +
        '<div><span>진입 구간</span><b>' + pxf(c.entryLo) + '~' + pxf(c.entryHi) + '</b><em>지금 대비 ' + pct(toEntry, 1) + '</em></div>' +
        '<div class="tgt"><span>1차 목표</span><b>' + pxf(c.t1) + '</b><em>' + pct(toT1, 1) + '</em></div>' +
        '<div class="stop"><span>손절</span><b>' + pxf(c.stop) + '</b><em>' + pct(toStop, 1) + '</em></div>' +
      '</div>' +
      '<div class="ic-eta" style="margin:6px 0 4px;padding:6px 10px;border-radius:8px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.32);font-size:12px;color:#e0f2fe;display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
        '<span>⏱️ 추천 시각 <b>' + esc(recTime) + '</b></span>' +
        '<span>🚀 상승까지 <b>' + estEta + '</b></span>' +
        (toT1 != null ? '<span>예상 <b style="color:#34d399">' + pct(toT1, 1) + '</b></span>' : '') +
      '</div>' +
      '<div class="ic-meta">거래대금 <b>' + moneyKRW(c.vol24h) + '</b> · 3시간 급증 <b>' + mulText(c.surge3) + '</b> · RSI <b>' + (c.rsi == null ? '–' : c.rsi.toFixed(0)) + '</b> · 손익비 <b>' + (c.rr ? c.rr.toFixed(1) + ':1' : '–') + '</b></div>' +
      (why ? '<div class="idk-why">' + why + '</div>' : '') +
      (big ? '<details class="ic-basis"><summary>상승 확률 ' + c.prob + '% 계산 근거 (지표 ' + (c.pts == null ? '–' : c.pts) + '/' + (c.ptsMax || 68) + '점)</summary><div>' + basis + '</div></details>' : '') +
      '<div class="ic-links">' +
        '<a href="' + esc(c.upbitUrl) + '" target="_blank" rel="noopener">업비트 차트 ↗</a>' +
        '<a href="' + esc(c.bithumbUrl) + '" target="_blank" rel="noopener">빗썸 차트 ↗</a>' +
      '</div>' +
      '<span class="simgo">🔬 4줄 진단 + 🎬 매매 타이밍 ›</span>' +
    '</div>';
  }

  function mulText(v) { return (v == null || !isFinite(v)) ? '–' : Number(v).toFixed(1) + '배'; }
  /* 빗썸에만 있는 코인은 한글 이름이 없어 이름=심볼입니다 — 두 번 찍지 않습니다. */
  function dispName(name, sym) {
    var n = String(name || ''), s = String(sym || '');
    if (!s) return n;
    if (n === s) return s;
    if (n.slice(-s.length) === s) return n.slice(0, -s.length).trim() || s;
    return n;
  }

  function coinList(title, sub, list, emptyMsg) {
    if (!list || !list.length) {
      return '<section class="idk-sec"><h3>' + title + ' <small>' + sub + '</small></h3>' +
        '<div class="idk-none">' + (emptyMsg || '이번 회차에는 기준을 넘는 종목이 없습니다.') + '</div></section>';
    }
    return '<section class="idk-sec"><h3>' + title + ' <small>' + sub + '</small></h3>' +
      '<div class="idk-cards">' + list.map(function (c, i) { return coinCard(c, i, false); }).join('') + '</div></section>';
  }

  /* 전 종목 스캔에서 오늘 가장 크게 움직인 종목 — 위/아래 각 5 */
  function moversHTML(d) {
    var mv = d.movers || {};
    var mk = function (title, rows, up) {
      if (!rows || !rows.length) return '';
      return '<div class="idk-top-tbl"><h4>' + title + '</h4><div class="idk-tablewrap"><table class="idk-table"><thead><tr>' +
        '<th class="l">종목</th><th>현재가</th><th>24시간</th><th>거래대금</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><td class="l nm"><b>' + esc(dispName(r.name, r.sym)) + '</b><small>' + (r.src === 'upbit' ? '업비트' : '빗썸') + '</small></td>' +
            '<td>' + pxf(r.price) + '</td>' +
            '<td class="' + (up ? 'up' : 'dn') + '">' + pct(r.chg24, 1) + '</td>' +
            '<td>' + moneyKRW(r.vol24) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    };
    var a = mk('🔥 오늘 급등 (전 종목)', mv.up, true);
    var b = mk('💧 오늘 급락 (전 종목)', mv.down, false);
    if (!a && !b) return '';
    return '<section class="idk-sec"><h3>📊 오늘 가장 크게 움직인 종목 <small>업비트·빗썸 전 종목 스캔 · 거래대금 2억 이상</small></h3>' +
      '<div class="idk-two">' + a + b + '</div>' +
      '<p class="idk-note" style="margin-top:6px">여기 있는 종목은 <b>이미 움직인</b> 종목입니다 — 위 '+"'선제 매수 타점'"+'은 이렇게 오르기 <b>전</b>에 잡으려는 계산입니다.</p></section>';
  }

  function topsHTML(d) {
    var mk = function (title, rows) {
      if (!rows || !rows.length) return '';
      return '<div class="idk-top-tbl"><h4>' + title + '</h4><div class="idk-tablewrap"><table class="idk-table"><thead><tr>' +
        '<th class="l">종목</th><th>현재가</th><th>24시간</th><th>거래대금</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><td class="l nm"><b>' + esc(dispName(r.name, r.sym)) + '</b><small>' + (dispName(r.name, r.sym) === r.sym ? '' : esc(r.sym)) + '</small></td>' +
            '<td>' + pxf(r.price) + '</td>' +
            '<td class="' + cls(r.chg24) + '">' + pct(r.chg24, 1) + '</td>' +
            '<td>' + moneyKRW(r.vol24) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    };
    var a = mk('업비트 거래대금 TOP 10', d.upbit_top);
    var b = mk('빗썸 거래대금 TOP 10', d.bithumb_top);
    if (!a && !b) return '';
    return '<section class="idk-sec"><h3>🏦 거래소별 거래대금 순위 <small>전 종목 ticker 스캔 결과</small></h3><div class="idk-two">' + a + b + '</div></section>';
  }

  function cryptoNote(d) {
    var s = d.stats || {};
    return '스캔 범위: 업비트 원화 ' + (s.upbit_markets || 0) + '종목 · 빗썸 원화 ' + (s.bithumb_markets || 0) + '종목 전수 → ' +
      (s.candle_checked || 0) + '종목 200시간봉 정밀 분석. ' +
      '상승 확률은 난수가 아니라 거래대금 급증(20점)·이평선 정배열(8점)·골든크로스(8점)·지지(7점)·RSI(9점)·볼린저(6점)·모멘텀(6점)·유동성(4점) = 68점 만점의 지표 점수를 40~88% 로 옮긴 값입니다. ' +
      '이미 30% 이상 오른 종목은 감점되고, 거래대금이 평소와 같으면 확률 상한이 묶입니다. ' +
      '출처: ' + (d.source || '업비트·빗썸 공개 API') + ' · 투자 판단과 주문은 대표님 최종 승인 후에만.';
  }

  /* ══════════════════════════════════════════════════════════
     ④ 🏦 거래소 화면 — 업비트 · 빗썸 · 대신증권
     ─ 업비트·빗썸·대신 사이트는 iframe 임베드를 막는 곳이 있어(X-Frame-Options),
       시세 차트는 트레이딩뷰 실시간 위젯으로 띄우고, 실제 주문창은 버튼 한 번으로 엽니다.
       대신증권은 자사 화면을 그대로 임베드합니다(막혀 있으면 아래 버튼으로 엽니다).
     ══════════════════════════════════════════════════════════ */
  var EX = {
    upbit:       { label: '🪙 업비트',        ex: 'UPBIT',   order: 'https://upbit.com/exchange?code=CRIX.UPBIT.KRW-', coin: true },
    bithumb:     { label: '🪙 빗썸',          ex: 'BITHUMB', order: 'https://www.bithumb.com/react/trade/order/KRW-', coin: true },
    daishin_kr:  { label: '📈 대신증권 국내', kr: true, order: 'https://www.daishin.com/' },
    daishin_us:  { label: '🇺🇸 대신증권 해외', us: true, order: 'https://www.daishin.com/' }
  };
  var EX_COINS = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE'];
  var EX_KR = [
    { name: '삼성전자', code: '005930' }, { name: 'SK하이닉스', code: '000660' },
    { name: '현대차', code: '005380' }, { name: 'NAVER', code: '035420' },
    { name: '카카오게임즈', code: '293490' }
  ];
  var EX_US = [
    { name: '엔비디아', sym: 'NASDAQ:NVDA' }, { name: '마이크로소프트', sym: 'NASDAQ:MSFT' },
    { name: '애플', sym: 'NASDAQ:AAPL' }, { name: '테슬라', sym: 'NASDAQ:TSLA' },
    { name: '브로드컴', sym: 'NASDAQ:AVGO' }
  ];

  function tvURL(sym) {
    return 'https://s.tradingview.com/widgetembed/?symbol=' + encodeURIComponent(sym) +
      '&interval=60&hidesidetoolbar=1&symboledit=0&saveimage=0&theme=dark&style=1' +
      '&timezone=' + encodeURIComponent('Asia/Seoul') + '&locale=kr&withdateranges=1&hideideas=1';
  }
  function setView(v) {
    S.view = v;
    if (!S.c.data) loadScan('crypto', false);
    render();
  }
  function setViewSym(sym) { S.viewSym = sym; render(); }
  function setViewKr(code) { S.viewKr = code; render(); }
  function setViewUs(sym) { S.viewUs = sym; render(); }

  function renderView() {
    var body = $('idkBody');
    var v = S.view || 'upbit';
    var cfg = EX[v] || EX.upbit;
    var when = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    var at = $('idkAt'); if (at) at.textContent = '실시간 차트 · ' + when;
    var src = $('idkSrc'); if (src) src.textContent = '차트: 트레이딩뷰 실시간 위젯 · 주문은 거래소 앱/사이트에서';

    var h = [];
    /* 거래소 선택 바 */
    h.push('<div class="ex-bar">' + Object.keys(EX).map(function (k) {
      return '<button type="button" class="ex-b' + (k === v ? ' on' : '') + '" data-ex="' + k + '">' + EX[k].label + '</button>';
    }).join('') + '</div>');

    /* 종목 선택 */
    if (cfg.coin) {
      h.push('<div class="ex-syms">' + EX_COINS.map(function (c) {
        return '<button type="button" class="ex-s' + (c === S.viewSym ? ' on' : '') + '" data-sym="' + c + '">' + c + '</button>';
      }).join('') + '</div>');
    } else if (cfg.kr) {
      h.push('<div class="ex-syms">' + EX_KR.map(function (c) {
        return '<button type="button" class="ex-s' + (c.code === S.viewKr ? ' on' : '') + '" data-kr="' + c.code + '">' + c.name + '</button>';
      }).join('') + '</div>');
    } else if (cfg.us) {
      h.push('<div class="ex-syms">' + EX_US.map(function (c) {
        return '<button type="button" class="ex-s' + (c.sym === S.viewUs ? ' on' : '') + '" data-us="' + c.sym + '">' + c.name + '</button>';
      }).join('') + '</div>');
    }

    /* 차트 */
    var frame = '';
    if (cfg.coin) {
      var sym = cfg.ex + ':' + S.viewSym + 'KRW';
      frame = '<iframe class="ex-frame" src="' + tvURL(sym) + '" title="' + esc(cfg.label) + ' 실시간 차트" loading="lazy" frameborder="0" allowtransparency="true" scrolling="no"></iframe>';
    } else if (cfg.us) {
      frame = '<iframe class="ex-frame" src="' + tvURL(S.viewUs) + '" title="해외주식 실시간 차트" loading="lazy" frameborder="0" allowtransparency="true" scrolling="no"></iframe>';
    } else {
      /* 국내: 트레이딩뷰가 한국 거래소 심볼을 위젯에 열어 주지 않아, 네이버 금융 차트로 대신 띄웁니다. */
      var krName = (EX_KR.filter(function (x) { return x.code === S.viewKr; })[0] || {}).name || S.viewKr;
      frame = '<div class="ex-krbox"><div class="ex-krhd"><b>' + esc(krName) + '</b><span>네이버 금융 일봉·캔들 차트</span>' +
        '<button type="button" class="ex-reload" id="exKrReload">🔄 차트 새로고침</button></div>' +
        '<img class="ex-img" alt="' + esc(krName) + ' 차트" src="https://ssl.pstatic.net/imgfinance/chart/item/candle/day/' + S.viewKr + '.png?t=' + Date.now() + '">' +
        '</div>' +
        '<p class="idk-note" style="margin:6px 0 0">대신증권 사이트는 다른 화면 안에 띄우는 것을 막고(해외 접속 차단 안내) 있어, 국내 차트는 네이버 금융 차트로 보여 드립니다. 실제 주문·잔고는 아래 <b>대신증권 열기</b>로 새 창에서 하십시오.</p>';
    }
    h.push('<div class="ex-wrap">' + frame + '</div>');

    /* 주문·사이트 바로가기 */
    var links = [];
    if (cfg.coin) {
      links.push('<a class="ex-go gold" href="' + cfg.order + S.viewSym + '" target="_blank" rel="noopener">' + esc(cfg.label) + '에서 ' + S.viewSym + ' 주문창 열기 ↗</a>');
      links.push('<a class="ex-go" href="https://upbit.com/exchange?code=CRIX.UPBIT.KRW-' + S.viewSym + '" target="_blank" rel="noopener">업비트 ↗</a>');
      links.push('<a class="ex-go" href="https://www.bithumb.com/react/trade/order/KRW-' + S.viewSym + '" target="_blank" rel="noopener">빗썸 ↗</a>');
    } else if (cfg.kr) {
      links.push('<a class="ex-go gold" href="' + cfg.order + '" target="_blank" rel="noopener">대신증권 열기 ↗</a>');
      links.push('<a class="ex-go" href="https://finance.naver.com/item/main.naver?code=' + S.viewKr + '" target="_blank" rel="noopener">네이버 종목 페이지 ↗</a>');
      links.push('<a class="ex-go" href="https://www.daishin.com/" target="_blank" rel="noopener">대신증권 해외주식 ↗</a>');
    } else {
      links.push('<a class="ex-go gold" href="' + cfg.order + '" target="_blank" rel="noopener">대신증권 해외주식 주문 ↗</a>');
      links.push('<a class="ex-go" href="https://finance.yahoo.com/quote/' + S.viewUs.split(':')[1] + '" target="_blank" rel="noopener">야후 파이낸스 ↗</a>');
    }
    h.push('<div class="ex-links">' + links.join('') + '</div>');

    /* 오늘의 타점 → 바로 주문 */
    var d = S.c.data;
    if (d && d.timing && d.timing.length) {
      h.push('<section class="idk-sec" style="margin-top:14px"><h3>⚡ 오늘의 타점 — 바로 주문' +
        ' <small>차트로 확인하고 거래소 주문창으로 한 번에</small></h3><div class="ex-buys">' +
        d.timing.map(function (c) {
          var u = c.src === 'upbit' ? c.upbitUrl : c.bithumbUrl;
          return '<div class="ex-buy"><b>' + esc(dispName(c.name, c.sym)) + '</b>' +
            '<span>' + pxf(c.price) + '원 · <em class="' + cls(c.chg24) + '">' + pct(c.chg24, 1) + '</em></span>' +
            '<i class="' + probCls(c.prob) + '">' + c.prob + '%</i>' +
            '<a href="' + esc(u) + '" target="_blank" rel="noopener">주문창 열기 ↗</a></div>';
        }).join('') + '</div>' +
        '<p class="idk-note" style="margin-top:6px">진입 구간·손절은 「🪙 코인 급등 레이더」 탭에서 확인하세요. 주문은 대표님이 직접 누르십니다.</p></section>');
    }
    h.push('<p class="idk-note">차트는 트레이딩뷰 실시간 위젯입니다 — 업비트·빗썸 사이트는 자체 화면을 다른 창에 띄우는 것을 막아 두어(X-Frame-Options: SAMEORIGIN) 차트만 안에 띄웁니다. 주문 버튼은 실제 거래소 주문 화면으로 이동합니다.</p>');
    body.innerHTML = h.join('');
    var bar = body.querySelector('.ex-bar');
    if (bar) bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ex-b') : null;
      if (b) setView(b.getAttribute('data-ex'));
    });
    var syms = body.querySelector('.ex-syms');
    if (syms) syms.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ex-s') : null;
      if (!b) return;
      if (b.getAttribute('data-sym')) return setViewSym(b.getAttribute('data-sym'));
      if (b.getAttribute('data-kr')) return setViewKr(b.getAttribute('data-kr'));
      if (b.getAttribute('data-us')) return setViewUs(b.getAttribute('data-us'));
    });
    var rl = $('exKrReload');
    if (rl) rl.addEventListener('click', function () {
      var img = body.querySelector('.ex-img');
      if (img) img.src = 'https://ssl.pstatic.net/imgfinance/chart/item/candle/day/' + S.viewKr + '.png?t=' + Date.now();
    });
  }

  /* ══════════════════════════════════════════════════════════
     ③ 📊 장전 상승 유망주
     ══════════════════════════════════════════════════════════ */
  function renderStocks() {
    var body = $('idkBody');
    var st = S.s;
    if (st.loading && !st.data) {
      body.innerHTML = '<div class="idk-load"><div class="sp"></div>' +
        '<b>국내·미국·일본·중국(홍콩) 장전 후보를 계산하고 있습니다</b>' +
        '<p>야후 파이낸스 일봉 6개월로 5·20·60일선, RSI, 볼린저, 5일/20일 거래량 배수, ATR 을 계산합니다<br>가짜 숫자를 만들지 않습니다 (8~20초)</p></div>';
      $('idkAt').textContent = '–';
      return;
    }
    if (st.err && !st.data) { body.innerHTML = errHTML(st.err); bindErr(); return; }
    var d = st.data;
    if (!d) { body.innerHTML = '<div class="idk-load"><b>스캔 결과가 없습니다</b></div>'; return; }
    var when = (d.kst || '') + (d.cached ? ' · 캐시 ' + (d.cacheAgeMin || 0) + '분' : ' · 방금 계산');
    if (st.err) when = '⚠ 새 계산 실패 — 직전 결과 · ' + when;
    var at = $('idkAt'); if (at) at.textContent = when;
    var src = $('idkSrc'); if (src) src.textContent = when + ' · ' + (d.source || '') + ' · 투자 권유 아님';

    var h = [];
    h.push('<div class="idk-scan">' + (d.indices || []).map(function (x) {
      return '<div><i>' + esc(x.name) + '</i><b class="' + cls(x.chg) + '">' + (x.delay ? '지연' : pct(x.chg, 2)) + '</b><span>밤사이</span></div>';
    }).join('') +
      '<div><i>후보</i><b>' + (d.count ? d.count.live : 0) + '</b><span>/' + (d.count ? d.count.total : 0) + '종목</span></div>' +
      '<div><i>기준</i><b style="font-size:12px">' + esc(d.marketOpenState || '') + '</b></div></div>');

    h.push('<section class="idk-sec"><h3>🇰🇷 국내 장전 상승 유망 TOP 3 <small>코스피·코스닥 · 20일선 눌림 지지 · 거래량 증가</small></h3>' +
      stockCards(d.morning_picks) + '</section>');
    h.push('<section class="idk-sec"><h3>🌎 해외 상승 유망 (미국·일본·중국) <small>국내 증권사 앱에서 바로 주문 가능한 종목</small></h3>' +
      stockCards(d.global_picks) + '</section>');
    var byReg = [['US', '🇺🇸 미국 (나스닥·S&P)'], ['JP', '🇯🇵 일본 (도쿄)'], ['CN', '🇨🇳 중국·홍콩']];
    var regHTML = byReg.map(function (r) {
      var rows = (d.all || []).filter(function (c) { return c.region === r[0]; });
      if (!rows.length) return '';
      return '<div class="idk-top-tbl"><h4>' + r[1] + '</h4><div class="idk-tablewrap"><table class="idk-table"><thead><tr>' +
        '<th class="l">종목</th><th>현재가</th><th>등락</th><th>확률</th><th>진입</th><th>1차 목표</th><th>손절</th></tr></thead><tbody>' +
        rows.map(function (c) {
          return '<tr><td class="l nm"><b>' + esc(c.name) + '</b><small>' + esc(c.sym) + '</small></td>' +
            '<td>' + moneyDisp(c.price, c.cur) + '</td>' +
            '<td class="' + cls(c.chg) + '">' + pct(c.chg, 2) + '</td>' +
            '<td><span class="pc ' + probCls(c.prob) + '">' + c.prob + '%</span></td>' +
            '<td>' + pxf(c.entryLo) + '~' + pxf(c.entryHi) + '</td>' +
            '<td>' + pxf(c.t1) + '</td>' +
            '<td>' + pxf(c.stop) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }).join('');
    h.push('<section class="idk-sec"><h3>📋 해외 전 종목 후보 <small>상승 확률 · 진입가 · 1차 목표 · 손절</small></h3>' + regHTML + '</section>');
    h.push('<p class="idk-note">' + esc(stockNote(d)) + '</p>');
    body.innerHTML = h.join('');
  }

  function stockCards(list) {
    if (!list || !list.length) return '<div class="idk-none">이번 회차에는 기준을 넘는 종목이 없습니다.</div>';
    return '<div class="idk-cards">' + list.map(function (c, i) {
      var pcls = probCls(c.prob);
      var why = (c.why || []).slice(0, 4).map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('');
      var toEntry = c.price ? ((c.entryLo + c.entryHi) / 2 / c.price - 1) * 100 : null;
      var skKey = 's:' + c.sym;
      S.cards[skKey] = { name: c.name, sym: c.sym, region: c.region || '',
        entryLo: c.entryLo, entryHi: c.entryHi, t1: c.t1, stop: c.stop, rank: i + 1, from: '장전 상승 유망주' };
      return '<div class="idk-coin simq'  + (i === 0 ? ' top1' : '') + '" data-q="' + esc(c.name) + '" data-ck="' + esc(skKey) + '" role="button" tabindex="0">' +
        '<div class="ic-hd">' +
          '<span class="idk-rank">' + (i + 1) + '</span>' +
          '<span class="nm"><b>' + c.em + ' ' + esc(c.name) + '</b><small>' + esc(c.market) + ' · ' + esc(c.sym) + '</small></span>' +
          '<span class="idk-prob ' + pcls + '"><i>상승 확률</i><b>' + c.prob + '%</b></span>' +
        '</div>' +
        '<div class="ic-px"><b>' + moneyDisp(c.price, c.cur) + '</b>' +
          '<span class="' + cls(c.chg) + '">' + pct(c.chg, 2) + '</span>' +
          '<em class="idk-phase">' + (c.volRatio ? '거래량 ' + c.volRatio.toFixed(2) + '배' : '') + (c.rsi != null ? ' · RSI ' + c.rsi.toFixed(0) : '') + '</em></div>' +
        '<div class="ic-kv">' +
          '<div><span>진입 구간</span><b>' + pxf(c.entryLo) + '~' + pxf(c.entryHi) + '</b><em>' + pct(toEntry, 1) + '</em></div>' +
          '<div class="tgt"><span>1차 목표</span><b>' + pxf(c.t1) + '</b><em>' + pct(c.price ? (c.t1 / c.price - 1) * 100 : null, 1) + '</em></div>' +
          '<div class="stop"><span>손절</span><b>' + pxf(c.stop) + '</b><em>' + pct(c.price ? (c.stop / c.price - 1) * 100 : null, 1) + '</em></div>' +
        '</div>' +
        '<div class="ic-meta">20일선 <b>' + pct(c.distMa20, 1) + '</b> · 5일 <b class="' + cls(c.ret5) + '">' + pct(c.ret5, 1) + '</b> · 손익비 <b>' + (c.rr ? c.rr.toFixed(1) + ':1' : '–') + '</b></div>' +
        (why ? '<div class="idk-why">' + why + '</div>' : '') +
        '<details class="ic-basis"><summary>상승 확률 ' + c.prob + '% 계산 근거 (지표 ' + (c.pts == null ? '–' : c.pts) + '/' + (c.ptsMax || 57) + '점)</summary><div>' +
          (c.basis || []).map(function (b) { return '<span class="' + (b.v < 0 ? 'neg' : '') + '">' + esc(b.k) + ' <b>' + (b.v > 0 ? '+' : '') + b.v + '</b></span>'; }).join('') +
        '</div></details>' +
        '<div class="ic-links"><a href="' + esc(c.url) + '" target="_blank" rel="noopener">종목 차트 ↗</a>' +
          '<a href="' + esc(c.altUrl) + '" target="_blank" rel="noopener">보조 차트 ↗</a></div>' +
        '<span class="simgo">🔬 4줄 진단 + 🎬 매매 타이밍 ›</span>' +
      '</div>';
    }).join('') + '</div>';
  }

  function stockNote(d) {
    return '상승 확률은 일봉 지표 일치율입니다 — 거래량 5일/20일 배수(12점)·5>20>60일선 정배열(10점)·골든크로스 임박(6점)·20일선 눌림 지지(8점)·RSI(9점)·볼린저(6점)·5일 흐름(4점)·양봉(2점) = 57점 만점을 36~88% 로 옮겼습니다. ' +
      '20일 30% 이상 급등주·볼린저 상단·60일선 대비 -12% 이탈 종목은 감점·제외합니다. ' +
      '출처: ' + (d.source || 'Yahoo Finance') + ' · 수치는 전일 종가 기준이며 투자 권유가 아닙니다.';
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
        b.title = '📈 AI 데일리 투자 전망실 — 오늘의 투자처 TOP·6대 자산 전망·코인 레이더·장전 유망주';
        b.innerHTML = '📈 투자 전망실<span class="dot"></span>';
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); }, true);
        var org = nav.querySelector('[data-tab="org"]');
        if (org && org.parentNode === nav) nav.insertBefore(b, org.nextSibling); else nav.appendChild(b);
      }
      if (nav && !$('btnCoinPopup')) {
        var cp = document.createElement('button');
        cp.id = 'btnCoinPopup';
        cp.type = 'button';
        cp.className = 'idk-tab';
        cp.style.cssText = 'background:rgba(250,204,21,.16);border-color:rgba(250,204,21,.45);color:#fde047;font-weight:900';
        cp.setAttribute('aria-label', '추천주·코인 팝업 열기');
        cp.title = '🪙 추천주 · 급등 코인 팝업 바로 보기';
        cp.innerHTML = '🪙 추천주·코인';
        cp.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open('crypto'); }, true);
        var invB = $('btnInvestDesk');
        if (invB && invB.parentNode === nav) nav.insertBefore(cp, invB.nextSibling); else nav.appendChild(cp);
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
      if (hb && !$('btnCoinPopupTop')) {
        var ct = document.createElement('button');
        ct.id = 'btnCoinPopupTop';
        ct.type = 'button';
        ct.className = 'idk-top';
        ct.style.cssText = 'background:rgba(250,204,21,.18);border-color:rgba(250,204,21,.5);color:#fde047';
        ct.setAttribute('aria-label', '추천주·코인 팝업 열기');
        ct.title = '🪙 추천주 · 코인 팝업';
        ct.innerHTML = '🪙 <span class="lbl">추천주·코인</span>';
        ct.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open('crypto'); }, true);
        var topInv = $('btnInvestDeskTop');
        if (topInv && topInv.parentNode === hb) hb.insertBefore(ct, topInv.nextSibling); else hb.appendChild(ct);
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
        'AI 데일리 투자 전망실 — 오늘의 투자처 TOP · 코인 급등 레이더 · 장전 유망주</span>';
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
            '<b>📈 AI 데일리 투자 전망실</b><span>오늘의 투자처 · 코인 레이더 · 장전 유망주</span></button>';
          wrap.querySelector('button').addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation(); open();
          });
          side.insertBefore(wrap, side.firstChild);
        }
        return;
      }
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
    var n = 0;
    var t = setInterval(function () { n++; inject(); if (n > 40) clearInterval(t); }, 750);
    try {
      window.addEventListener('ceo-skin', function () { /* 색은 CSS 가 따라갑니다 */ });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__llanoInvestDesk = { open: open, close: close, load: load, loadScan: loadScan, setTab: setTab, inject: inject, state: S, _render: render };
})();
