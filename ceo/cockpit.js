/* ══════════════════════════════════════════════════════════════════════════
   라노 CEO 관제실 · 우주 비행선 함교 엔진 (cockpit.js) — 2026-12-13
   · 첫 화면: 함교 중앙 유리창(3D LLANO 로고 + 세이지 유리 통 두뇌 + 음성 HUD)
   · 계기 데크: 실제 서버 데이터(#hubToday·#hubMonth·#hubCount·7일 차트·도넛)를
     그대로 비춥니다. 시안의 예시 숫자는 한 개도 넣지 않습니다.
   · 조직도 7개 부서 → 부서 도킹 우주 사무실 줌인 (실제 규칙·기록·실적)
   · 함교 콘솔 13개 탭을 3D 전기 버튼으로 (기존 클릭 동작 그대로)
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__CPK) return;
  window.__CPK = true;

  var doc = document;
  var LOGO = '../assets/llano_trade_logo_alpha.png?v=20261218trade';
  /* 3D 입체 뒤층 전용 — 반투명 번짐(후광)을 털어낸 또렷한 실루엣(검정 사각 바탕·어두운 번짐 0) */
  var LAYER_LOGO = './assets/llano_trade_logo_solid.png?v=20261219solid';
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var txt = function (s) { var e = $(s); return e ? (e.textContent || '').trim() : ''; };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ── 1. 3D 입체 로고 레이어 ─────────────────────────────────────── */
  function layerize(host, step) {
    if (!host) return;
    step = step || 1.5;
    var wrap = doc.createElement('div');
    wrap.className = 'l3';
    for (var i = 14; i >= 1; i--) {
      var im = doc.createElement('img');
      im.src = LAYER_LOGO; im.alt = ''; im.setAttribute('aria-hidden', 'true');
      im.style.transform = 'translateZ(' + (-i * step) + 'px)';
      im.style.filter = 'brightness(' + (0.30 + i * 0.020).toFixed(3) + ') saturate(1.45) drop-shadow(0 1px 0 rgba(255,226,150,.38))';
      wrap.appendChild(im);
    }
    var front = doc.createElement('img');
    front.src = LOGO; front.className = 'front'; front.alt = 'LLANO';
    wrap.appendChild(front);
    host.appendChild(wrap);
  }

  function buildHeaderLogo() {
    var img = $('header.top .hleft img.hlogo');
    if (!img) return;
    var box = doc.createElement('div');
    box.className = 'cpk-logo-mini';
    box.setAttribute('aria-hidden', 'true');
    img.parentNode.insertBefore(box, img);
    img.style.display = 'none';
    layerize(box);
  }

  /* ── 2. 13개 탭 — 3D 전기 버튼 ─────────────────────────────────── */
  var TABMAP = {
    cards: ['📇', '전화번호부'],
    home: ['🛰', '관제'],
    org: ['🏢', '조직도'],
    money: ['💰', '수익·제작실'],
    orders: ['📋', '주문·접수'],
    bookings: ['📅', '예약표'],
    vip: ['👑', 'VIP 권한'],
    bills: ['💳', '고정비·만기'],
    receipts: ['🧾', '영수증'],
    shop: ['🛒', '상품'],
    vault: ['📁', '자료함'],
    blueprint: ['🧭', '설계도'],
    links: ['🔗', '바로가기']
  };
  function buildTabs() {
    $$('nav.tabs button').forEach(function (btn) {
      if (btn.getAttribute('data-cpk') === '1') return;
      var key = btn.getAttribute('data-tab') || (btn.getAttribute('data-act') === 'cardopen' ? 'cards' : '');
      var m = TABMAP[key];
      if (!m) return;
      var badge = btn.querySelector('.b');
      var ic = doc.createElement('span'); ic.className = 'ic'; ic.textContent = m[0];
      var tx = doc.createElement('span'); tx.className = 'tx'; tx.textContent = m[1];
      if (badge) tx.appendChild(badge);
      while (btn.firstChild) btn.removeChild(btn.firstChild);
      btn.appendChild(ic); btn.appendChild(tx);
      btn.setAttribute('data-cpk', '1');
      btn.setAttribute('title', m[1]);
    });
  }

  /* ── 3. 함교 중앙 유리창 + 계기 데크 ───────────────────────────── */
  function heroHTML() {
    var wave = '';
    for (var i = 0; i < 16; i++) wave += '<i style="height:' + [7, 15, 22, 11, 19, 26, 14, 8, 18, 24, 12, 20, 9, 16, 6, 13][i] + 'px"></i>';
    return '' +
      '<div class="cpk-hero" id="cpkHero">' +
        '<div class="cpk-arch">' +
          '<div class="cpk-glass">' +
            '<span class="stars" aria-hidden="true"></span>' +
            '<i class="cpk-streak s1" aria-hidden="true"></i><i class="cpk-streak s2" aria-hidden="true"></i>' +
            '<i class="cpk-streak s3" aria-hidden="true"></i><i class="cpk-streak s4" aria-hidden="true"></i>' +
            '<span class="cpk-veil" aria-hidden="true"></span>' +
            '<span class="cpk-scan" aria-hidden="true"></span>' +
            '<span class="cpk-refl" aria-hidden="true"></span>' +

            '<span class="cpk-scrim" id="cpkScrim" aria-hidden="true"></span>' +
            '<button class="cpk-tab l" id="cpkTabL" type="button" data-side="L" aria-controls="cpkConsL" aria-expanded="false" aria-label="함교 콘솔 열기 · 메인 툴">' +
              '<span class="gr" aria-hidden="true"></span><i class="dt"></i><i class="dt"></i><i class="dt"></i><span class="ch" aria-hidden="true">›</span></button>' +
            '<button class="cpk-tab r" id="cpkTabR" type="button" data-side="R" aria-controls="cpkConsR" aria-expanded="false" aria-label="함교 콘솔 열기 · 권한·자산">' +
              '<span class="gr" aria-hidden="true"></span><i class="dt"></i><i class="dt"></i><i class="dt"></i><span class="ch" aria-hidden="true">‹</span></button>' +

            '<div class="cpk-cons l" id="cpkConsL"><div class="chead">함교 콘솔 · 메인 툴</div></div>' +
            '<div class="cpk-cons r" id="cpkConsR"><div class="chead">함교 콘솔 · 권한·자산</div></div>' +

            '<div class="cpk-logo"><span class="glow" aria-hidden="true"></span><div id="cpkLogoBig"></div>' +
              '<span class="pedestal" aria-hidden="true"></span></div>' +

            '<div class="cpk-core" id="stage">' +
              '<video class="dc" id="cpkDcVid" muted loop playsinline preload="metadata" autoplay ' +
                'poster="./assets/datacenter-bg.webp" src="./assets/datacenter-bg.mp4" aria-hidden="true"></video>' +
              '<span class="dcveil" aria-hidden="true"></span>' +
              '<span class="core-halo" aria-hidden="true"></span>' +
              '<canvas id="brain" aria-label="세이지 3D 두뇌 신경망"></canvas>' +
              '<span class="core-leds" aria-hidden="true"></span>' +
              '<span class="core-scan" aria-hidden="true"></span>' +
              '<span class="core-base" aria-hidden="true"></span>' +
              '<span class="core-rim" aria-hidden="true"></span>' +
              '<span class="core-tag"><img class="ct-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true"><span>SAGE AI CORE · 4사 통제 두뇌</span></span>' +
            '</div>' +

            /* 2026-12-13 함교 비서 — 뒤 배경 없는 실사 누끼 인물(투명 VP9)이 유리창 위에 직접 섭니다 */
            '<div class="cpk-assist" id="cpkAssist" data-state="idle" role="img" ' +
              'aria-label="함교 비서 라노 — 말할 때 입이 움직이고, 누르면 대화가 열립니다" title="누르면 자연을 부릅니다">' +
              '<span class="au-rim" aria-hidden="true"></span>' +
              '<span class="au-beam" aria-hidden="true"></span>' +
              '<div class="au-fig">' +
                '<video id="auIdle" class="au-v on" src="./assets/assistant/ceo_av_idle.webm" ' +
                  'poster="./assets/assistant/ceo_av_idle.png" muted loop playsinline preload="auto" aria-hidden="true"></video>' +
                '<video id="auTalk" class="au-v" src="./assets/assistant/ceo_av_talk.webm" ' +
                  'poster="./assets/assistant/ceo_av_talk.png" muted loop playsinline preload="auto" aria-hidden="true"></video>' +
                '<img class="au-fallback" src="./assets/assistant/ceo_av_idle.png" alt="" aria-hidden="true">' +
              '</div>' +
              '<span class="au-base" aria-hidden="true"></span>' +
            '</div>' +

            '<div class="cpk-voice" id="cpkVoice">' +
              '<div class="r1">' +
                '<button class="mic" id="cpkMic" type="button" aria-label="자연에게 말하기 — 음성 비서 열기">' +
                  '<svg viewBox="0 0 24 24" stroke-linecap="round"><rect x="9" y="2.6" width="6" height="10.4" rx="3"/>' +
                  '<path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8V21M8.6 21h6.8"/></svg></button>' +
                '<span class="said" id="cpkSaid">자연아 부르기 · 말로 시키세요</span>' +
                '<span class="wave" aria-hidden="true">' + wave + '</span>' +
                '<em class="ok" id="cpkMicState">대기</em>' +
              '</div>' +
              '<div class="r2">' +
                '<span class="heard" id="cpkHeard">“이번 달 마켓 수익 보여줘”</span>' +
                '<span class="arrow">→ <b id="cpkRoute">말하면 바로 실행합니다</b></span>' +
                '<span class="kw">' +
                  '<button type="button" data-cpk-cmd="오늘 매출 보여줘">수익</button>' +
                  '<button type="button" data-cpk-cmd="라노마켓 상품 보여줘">마켓</button>' +
                  '<button type="button" data-cpk-cmd="명운사주 주문 보여줘">사주</button>' +
                  '<button type="button" data-cpk-cmd="자료함 보여줘">자료함</button>' +
                  '<button type="button" data-cpk-cmd="조직도 보여줘">조직도</button>' +
                '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function deckHTML() {
    return '' +
      '<div class="cpk-deck" id="cpkDeck" aria-label="함교 계기판 · 실시간">' +
        '<div class="kstrip">' +
          '<div class="kbox"><span class="lb">오늘 3사 매출 합계 <em>LIVE</em></span>' +
            '<span class="vl gold" id="ckToday">–</span><span class="sub" id="ckTodaySub">–</span></div>' +
          '<div class="kbox"><span class="lb">이번 달 순수익 · 목표 대비</span>' +
            '<span class="vl" id="ckMonth">– <span style="font-size:13px;color:#FFD56B" id="ckPct">–</span></span>' +
            '<div class="bar"><i id="ckBar" style="width:0%"></i></div>' +
            '<span class="sub" id="ckMonthSub">–</span></div>' +
          '<div class="kbox"><span class="lb">오늘 주문·접수</span>' +
            '<span class="vl" id="ckCount">–</span><span class="sub" id="ckCountSub">–</span></div>' +
          '<div class="kbox"><span class="lb">최근 7일 매출 추이 · 사업별 비중</span>' +
            '<div class="row"><svg class="spark" id="ckSpark" viewBox="0 0 180 40" preserveAspectRatio="none" aria-hidden="true">' +
              '<defs><linearGradient id="ckSg" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0" stop-color="#7CE8FF" stop-opacity=".45"/><stop offset="1" stop-color="#7CE8FF" stop-opacity="0"/>' +
              '</linearGradient></defs><path id="ckSparkFill" d="" fill="url(#ckSg)"/>' +
              '<path id="ckSparkLine" d="" fill="none" stroke="#8CF2FF" stroke-width="2.2" stroke-linejoin="round"/></svg>' +
              '<div class="donut" id="ckDonut" aria-hidden="true"></div></div>' +
            '<span class="sub" id="ckSparkSub">–</span></div>' +
        '</div>' +
        '<div class="cpk-bizrow" id="ckBiz"></div>' +
      '</div>';
  }

  function buildCons() {
    var L = $('#cpkConsL'), R = $('#cpkConsR');
    if (!L || !R || L.getAttribute('data-b') === '1') return;
    var LEFT = [['cards', '📇', '전화번호부', '명함 스캔 · 바로 전화', '#b-cards'],
      ['vision', '🎬', '비전 연설', '영상 · 연설문 전문', ''],
      ['home', '🛰', '관제', '3사 통합 · LIVE', ''],
      ['org', '🏢', '조직도', '7개 부서 · 24시간', ''],
      ['money', '💰', '수익·제작실', '돈 버는 시스템', ''],
      ['orders', '📋', '주문·접수', '확인 대기', '#b-orders'],
      ['bookings', '📅', '예약표', '오늘 1:1', '#b-bookings']];
    var RIGHT = [['vip', '👑', 'VIP 권한', '기간권 · 무제한', '', 1],
      ['bills', '💳', '고정비·만기', 'D-day 알림', ''],
      ['receipts', '🧾', '영수증', 'PIN 보관', ''],
      ['shop', '🛒', '상품', '진열 · 품절 관리', ''],
      ['vault', '📁', '자료함', '3사 모든 자료', '#b-vault'],
      ['blueprint', '🧭', '설계도', '시스템 지도', ''],
      ['links', '🔗', '바로가기', '우리 사이트', '']];
    function tile(a) {
      return '<button class="cpk-ct' + (a[5] ? ' gold' : '') + '" type="button" data-cpk-tab="' + a[0] + '">' +
        '<span class="ic">' + a[1] + '</span><span class="tx"><b>' + a[2] + '</b><i>' + a[3] + '</i></span>' +
        (a[4] ? '<span class="n" data-ck="' + a[4].slice(1) + '" hidden>0</span>' : '') + '</button>';
    }
    L.insertAdjacentHTML('beforeend', LEFT.map(tile).join(''));
    R.insertAdjacentHTML('beforeend', RIGHT.map(tile).join(''));
    /* 서랍 손잡이 머리 — 누르면 스르륵 들어갑니다 */
    [['L', L], ['R', R]].forEach(function (p) {
      var h = p[1].querySelector('.chead');
      if (!h) return;
      var x = doc.createElement('button');
      x.type = 'button'; x.className = 'chead-x'; x.setAttribute('data-cons-x', p[0]); x.setAttribute('aria-label', '콘솔 접기');
      x.textContent = '✕';
      h.appendChild(x);
    });
    L.setAttribute('data-b', '1'); R.setAttribute('data-b', '1');
  }
  function syncCons() {
    $$('.cpk-ct .n').forEach(function (n) {
      var src = $('#' + n.getAttribute('data-ck'));
      var v = src ? (src.textContent || '').trim() : '';
      var zero = !v || v === '0';
      n.hidden = zero;
      if (!zero) n.textContent = v;
    });
  }

  function mountHero() {
    var home = $('section[data-panel="home"]');
    if (!home || $('#cpkHero')) return;
    var wrap = doc.createElement('div');
    wrap.innerHTML = heroHTML();
    home.insertBefore(wrap.firstChild, home.firstChild);
    var deck = doc.createElement('div');
    deck.innerHTML = deckHTML();
    var hero = $('#cpkHero');
    hero.parentNode.insertBefore(deck.firstChild, hero.nextSibling);

    var big = $('#cpkLogoBig');
    if (big) layerize(big, 1.05);
    buildCons();
    wireCons();
  }

  /* ── 3-2. 함교 콘솔 서랍 — 평소엔 벽면 홈으로, 누르거나 부르면 스르륵 ── */
  var CONS = { L: false, R: false, autoL: false };
  function consEl(side) { return $('#cpkCons' + side); }
  function consOpen(side) { var e = consEl(side); return !!(e && e.getAttribute('data-open') === '1'); }
  function wideScreen() { try { return window.matchMedia('(min-width:1181px)').matches; } catch (e) { return true; } }
  function setCons(side, on, opt) {
    var e = consEl(side), tab = $('#cpkTab' + side), glass = $('.cpk-glass');
    if (!e) return;
    opt = opt || {};
    e.setAttribute('data-open', on ? '1' : '0');
    e.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (tab) { tab.setAttribute('aria-expanded', on ? 'true' : 'false'); tab.classList.toggle('on', !!on); }
    CONS[side] = !!on;
    if (glass) glass.classList.toggle('cons-open', CONS.L || CONS.R);
    doc.body.classList.toggle('cons-' + side.toLowerCase() + '-open', !!on);
    if (opt.save !== false) {
      try { var st = JSON.parse(localStorage.getItem('ceo.cons.v1') || '{}'); st[side] = on ? '1' : '0'; localStorage.setItem('ceo.cons.v1', JSON.stringify(st)); } catch (e2) {}
    }
  }
  function toggleCons(side) {
    var on = !consOpen(side);
    /* 2026-12-13 대표님 — PC 와이드 화면에서는 좌·우 서랍을 같이 열어 둘 수 있게 합니다.
       좁은 화면(폰·태블릿)에서만 겹침을 막으려고 반대쪽을 닫습니다. */
    if (on && !wideScreen()) setCons(side === 'L' ? 'R' : 'L', false, { save: false });
    setCons(side, on);
  }
  function wireCons() {
    if (!$('#cpkConsL') || $('#cpkConsL').getAttribute('data-w') === '1') return;
    ['L', 'R'].forEach(function (s) { var e = consEl(s); if (e) e.setAttribute('data-w', '1'); });
    var tl = $('#cpkTabL'), tr = $('#cpkTabR');
    if (tl) tl.addEventListener('click', function (ev) { ev.stopPropagation(); toggleCons('L'); });
    if (tr) tr.addEventListener('click', function (ev) { ev.stopPropagation(); toggleCons('R'); });
    var sc = $('#cpkScrim');
    if (sc) sc.addEventListener('click', function () { setCons('L', false, { save: false }); setCons('R', false, { save: false }); });
    /* 창 안의 ✕ — 서랍을 닫습니다 */
    doc.addEventListener('click', function (ev) {
      var x = ev.target.closest ? ev.target.closest('[data-cons-x]') : null;
      if (!x) return;
      ev.stopPropagation(); ev.preventDefault();
      setCons(x.getAttribute('data-cons-x'), false, { save: false });
    }, true);
    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && (CONS.L || CONS.R)) { setCons('L', false, { save: false }); setCons('R', false, { save: false }); }
    });
    /* 처음엔 벽면 홈에 쏙 들어가 있습니다 — 저장된 손버릇이 있으면 그대로 */
    var st = {};
    try { st = JSON.parse(localStorage.getItem('ceo.cons.v1') || '{}'); } catch (e) {}
    setCons('L', st.L === '1', { save: false });
    setCons('R', st.R === '1', { save: false });
    /* 비서를 부르면 — 넓은 화면에서는 왼쪽 콘솔이 스르륵 나오고 오른쪽은 비켜 줍니다 */
    var was = doc.body.classList.contains('assistant-open') || doc.body.classList.contains('vs-open');
    function sync() {
      var on = doc.body.classList.contains('assistant-open') || doc.body.classList.contains('vs-open');
      if (on === was) return;
      was = on;
      if (!wideScreen()) return;
      if (on) {
        if (!consOpen('L')) { setCons('L', true, { save: false }); CONS.autoL = true; }
        if (consOpen('R')) setCons('R', false, { save: false });
      } else if (CONS.autoL) {
        setCons('L', false, { save: false }); CONS.autoL = false;
      }
    }
    if (window.MutationObserver) {
      try { new MutationObserver(sync).observe(doc.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    }
    window.addEventListener('resize', function () { setTimeout(sync, 60); });
    window.CEO_CONS = { open: setCons, toggle: toggleCons, state: function () { return { L: CONS.L, R: CONS.R }; } };
  }

  /* 비서 누끼·영상을 미리 받아 두어, 부르는 즉시 그 자리에서 나타납니다 */
  function preloadAssistant() {
    try {
      ['ceo_av_idle.png', 'ceo_av_talk.png'].forEach(function (f) { var im = new Image(); im.decoding = 'async'; im.src = './assets/assistant/' + f; });
      var conn = navigator.connection || {};
      if (conn.saveData) return;
      ['ceo_av_idle.webm', 'ceo_av_talk.webm'].forEach(function (f) {
        try { fetch('./assets/assistant/' + f, { cache: 'force-cache' }).catch(function () {}); } catch (e) {}
      });
    } catch (e) {}
  }

  /* 7일 차트의 실제 선(path)에서 7개 값을 꺼내 계기판 스파크로 */
  function sparkFromChart() {
    var svg = $('#ckSpark');
    var line = $('#ckSparkLine'), fill = $('#ckSparkFill');
    if (!svg || !line) return;
    var src = null;
    var paths = $$('#chart path[data-draw]');
    for (var i = 0; i < paths.length; i++) {
      var st = (paths[i].getAttribute('stroke') || '').toLowerCase();
      if (st === '#7ce8ff' || st === '#0284c7') { src = paths[i]; break; }
    }
    if (!src && paths.length) src = paths[0];
    var d = src ? (src.getAttribute('d') || '') : '';
    var nums = d.match(/-?\d+(\.\d+)?/g) || [];
    var ys = [];
    for (var j = 1; j < nums.length; j += 2) ys.push(parseFloat(nums[j]));
    if (ys.length < 2) { line.setAttribute('d', 'M0 34 L180 34'); fill.setAttribute('d', 'M0 34 L180 34 L180 40 L0 40 Z'); return; }
    /* 보기 좋게 7~14점으로 줄여 그립니다 */
    var n = Math.min(14, ys.length), step = (ys.length - 1) / (n - 1), pts = [];
    var mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys), span = Math.max(1, mx - mn);
    for (var k = 0; k < n; k++) {
      var v = ys[Math.round(k * step)];
      pts.push([(k / (n - 1)) * 180, 4 + 32 * ((v - mn) / span)]);
    }
    var dd = pts.map(function (p, idx) { return (idx ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    line.setAttribute('d', dd);
    fill.setAttribute('d', dd + ' L180 40 L0 40 Z');
  }

  function syncDeck() {
    if (!$('#ckToday')) return;
    var t = txt('#hubToday') || '–', ts = txt('#hubTodaySub');
    var m = txt('#hubMonth') || '–', ms = txt('#hubMonthSub');
    var c = txt('#hubCount') || '–', cs = txt('#hubCountSub');
    var pctv = '';
    var mm = ms.match(/달성\s*([\d.]+)\s*%/); if (mm) pctv = mm[1];
    if (!pctv) { var g = txt('.goalcard .gpct b') || txt('#gPct'); if (g) pctv = String(g).replace(/[^\d.]/g, ''); }
    var pnum = Math.max(0, Math.min(100, parseFloat(pctv) || 0));

    var e;
    if ((e = $('#ckToday'))) e.textContent = t;
    if ((e = $('#ckTodaySub'))) e.textContent = ts || '라노 · 명운사주 · 라노마켓';
    if ((e = $('#ckMonth'))) e.firstChild.nodeValue = m + ' ';
    if ((e = $('#ckPct'))) e.textContent = pctv ? pctv + '%' : '–';
    if ((e = $('#ckBar'))) e.style.width = pnum + '%';
    if ((e = $('#ckMonthSub'))) e.textContent = ms || '–';
    if ((e = $('#ckCount'))) e.textContent = c;
    if ((e = $('#ckCountSub'))) e.textContent = cs || '–';

    /* 사업별 4칸 */
    var biz = $$('#hubBiz .hbz');
    var box = $('#ckBiz');
    if (box && biz.length) {
      var html = '';
      biz.forEach(function (b) {
        var nm = ((b.querySelector('.tx b') || {}).textContent || '').trim();
        var day = ((b.querySelector('.tx span') || {}).textContent || '').trim();
        var mon = ((b.querySelector('.tx i') || {}).textContent || '').trim();
        var ic = ((b.querySelector('.ic') || {}).textContent || '🏢').trim();
        var url = nm.indexOf('부동산') >= 0 ? 'llano.co.kr' : nm.indexOf('사주') >= 0 ? 'myeongunsaju.com' : 'llanomarket.com';
        html += '<div class="cbiz"><div class="hd"><span>' + esc(ic) + '</span><span class="nm">' + esc(nm) + '</span>' +
          '<span class="url">' + url + '</span><span class="st">정상</span></div>' +
          '<div class="nums"><div class="nu"><b>오늘 매출</b><span class="g">' + esc(day.replace(/^오늘\s*/, '')) + '</span></div>' +
          '<div class="nu"><b>이번 달</b><span>' + esc(mon.split('·')[0].replace(/^이번 달\s*/, '').trim()) + '</span></div>' +
          '<div class="nu"><b>접수</b><span>' + esc((mon.split('·')[1] || '').replace(/접수\s*/, '').trim() || '0건') + '</span></div></div></div>';
      });
      if (box.getAttribute('data-h') !== html) { box.innerHTML = html; box.setAttribute('data-h', html); }
    }
    if ((e = $('#ckSparkSub'))) {
      var gd = txt('.chartcard .chd .right') || '';
      e.textContent = '7일 추이 · 실시간 차트 연동' + (gd ? ' · ' + gd : '');
    }

    /* 도넛 — 실제 사업별 비중 */
    var don = $('#ckDonut');
    if (don) {
      var ps = $$('#dLegend .dl, #dLegend > div').map(function (x) {
        var mm2 = (x.textContent || '').match(/([\d.]+)\s*%/); return mm2 ? parseFloat(mm2[1]) : 0;
      });
      var a = ps[0] || 0, b2 = a + (ps[1] || 0), c2 = b2 + (ps[2] || 0);
      don.style.setProperty('--p1', a + '%');
      don.style.setProperty('--p2', b2 + '%');
      don.style.setProperty('--p3', c2 + '%');
      don.classList.toggle('is-empty', !(c2 > 0));
    }
    sparkFromChart();
  }

  /* ── 4. 음성 HUD — 실제 비서 상태를 비춥니다 ───────────────────── */
  function syncVoice() {
    var said = $('#cpkSaid'), state = $('#cpkMicState'), heard = $('#cpkHeard'), route = $('#cpkRoute');
    if (!said) return;
    var open = (function () { var l = $('#vlay'); return l && !l.hidden; })();
    var st = txt('#vState');
    var wakeBtn = $('#vsWake');
    var wakeOn = wakeBtn ? wakeBtn.getAttribute('aria-pressed') === 'true' : true;
    var msgs = $$('#vLog .vmsg .bx');
    var lastMe = null, lastAi = null;
    $$('#vLog .vmsg').forEach(function (r) {
      var bx = r.querySelector('.bx'); if (!bx) return;
      if (r.classList.contains('me')) lastMe = bx.textContent; else lastAi = bx.textContent;
    });
    if (open) {
      said.innerHTML = esc(st || '듣는 중…');
      state.textContent = '연결';
      if (lastMe) heard.textContent = '「' + lastMe + '」';
      if (lastAi) route.textContent = lastAi.length > 40 ? lastAi.slice(0, 40) + '…' : lastAi;
    } else {
      said.innerHTML = '자연아 부르기 · ' + (wakeOn ? '<u>호출 대기 중</u>' : '호출어 꺼짐');
      state.textContent = wakeOn ? '호출 ON' : 'OFF';
      if (lastMe) heard.textContent = '「' + lastMe + '」';
    }
  }

  /* ── 5. 부서 도킹 우주 사무실 ───────────────────────────────────── */
  var DOCK = { id: null, ov: null };
  var SAGE_IMG = {
    '하린': './assets/w_harin.webp', '도윤': './assets/w_doyun.webp',
    '서아': './assets/w_seah.webp', '지후': './assets/w_jihoo.webp'
  };
  var SAGE_PEOPLE = [
    { n: '하린', r: '1:1 40분 상담 · 통화', st: '상담 중' },
    { n: '도윤', r: '원국 8자 · 오행 분석', st: '분석 중' },
    { n: '서아', r: '예약·입금 확인', st: '확인 중' },
    { n: '지후', r: '총괄 · 리포트', st: '대기' }
  ];

  function deptRevMap() {
    var out = {};
    var rows = $$('#ogLbody tr');
    rows.forEach(function (tr) {
      var td = tr.querySelectorAll('td');
      if (td.length < 2) return;
      var nb = td[0].querySelector('b');
      var name = ((nb ? nb.textContent : td[0].textContent) || '').trim();
      var rev = (td[1].textContent || '').trim();
      out[name] = rev;
    });
    return out;
  }

  function dockHTML() {
    return '' +
      '<div class="dhd">' +
        '<img src="../assets/llano_trade_logo_alpha.png?v=20261218trade" alt="LLANO">' +
        '<h2>부서 도킹 · 우주 사무실</h2>' +
        '<span class="live"><i></i>LIVE</span>' +
        '<button class="x" type="button" data-cpk-dockclose="1">✕ 함교로 돌아가기</button>' +
      '</div>' +
      '<div class="dbody">' +
        '<div class="cpk-dep" id="cpkDepList"></div>' +
        '<div class="cpk-room" id="cpkRoom"></div>' +
        '<div class="cpk-side" id="cpkSide"></div>' +
      '</div>' +
      '<div class="cpk-cmdwrap">' +
        '<div class="chead2">🎙️ <b>이 부서에 바로 명령 내리기</b><span class="who" id="cpkCmdWho">→ 자연(총괄 비서실장)이 부서별로 나눠 전달합니다</span></div>' +
        '<div class="cpk-cmdrow">' +
          '<button class="mic" type="button" data-cpk-dockvoice="1" aria-label="말로 명령">' +
            '<svg viewBox="0 0 24 24" stroke-linecap="round"><rect x="9" y="2.6" width="6" height="10.4" rx="3"/>' +
            '<path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8V21M8.6 21h6.8"/></svg></button>' +
          '<input id="cpkCmdText" type="text" autocomplete="off" placeholder="예: 오늘 40분 상담 리포트 먼저 올려줘">' +
          '<button class="send" type="button" data-cpk-docksend="1">명령 보내기 ⏎</button>' +
        '</div>' +
        '<div class="cmdhint">' +
          '<span class="lb">빠른 명령</span>' +
          '<button class="q" type="button" data-cpk-cmd="오늘 매출 알려줘">보고 받기</button>' +
          '<button class="q g" type="button" data-cpk-cmd="오늘 할 일 정리해줘">업무 지시</button>' +
          '<button class="q w" type="button" data-cpk-cmd="최근 주문 접수 보여줘">결과 확인</button>' +
          '<button class="q" type="button" data-cpk-cmd="조직도 보여줘">전체 부서 현황</button>' +
          '<span class="him">퍼지 매칭으로 “사주부·세이지·명운” 모두 인식 · 소리는 성우 <b>미리</b></span>' +
        '</div>' +
      '</div>' +
      '<div class="say" id="cpkDockSay">📡 부서 생중계 · 모든 업무는 함교 관제실에 실시간 보고됩니다<span class="st">대기</span></div>';
  }

  function buildDock() {
    if ($('#cpkDock')) return;
    var ov = doc.createElement('div');
    ov.id = 'cpkDock';
    ov.className = 'cpk-dockov';
    ov.hidden = true;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '부서 도킹 우주 사무실');
    ov.innerHTML = dockHTML();
    doc.body.appendChild(ov);
    DOCK.ov = ov;

    ov.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-cpk-dockclose]') : null;
      if (t || ev.target === ov) { dockClose(); return; }
      var vv = ev.target.closest ? ev.target.closest('[data-ogvideo]') : null;
      if (vv && window.ORG && window.ORG.video) { window.ORG.video(vv); return; }
      var tg = ev.target.closest ? ev.target.closest('[data-cpk-tags]') : null;
      if (tg) { toggleTags(); return; }
      var pick = ev.target.closest ? ev.target.closest('[data-cpk-dept]') : null;
      if (pick) { dockPaint(pick.getAttribute('data-cpk-dept')); return; }
      var q = ev.target.closest ? ev.target.closest('[data-cpk-cmd]') : null;
      if (q) { dockSend(q.getAttribute('data-cpk-cmd')); return; }
      var s = ev.target.closest ? ev.target.closest('[data-cpk-docksend]') : null;
      if (s) { var inp = $('#cpkCmdText'); if (inp) dockSend(inp.value); return; }
      var v = ev.target.closest ? ev.target.closest('[data-cpk-dockvoice]') : null;
      if (v) { dockVoice(); }
    });
    ov.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'cpkCmdText') { ev.preventDefault(); dockSend(ev.target.value); }
    });
    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && DOCK.id && !ov.hidden) dockClose();
    });
  }

  function deptList() {
    var data = (window.ORG && window.ORG.data) ? window.ORG.data : [];
    var list = $('#cpkDepList');
    if (!list) return;
    list.innerHTML = data.map(function (d, i) {
      return '<button type="button" data-cpk-dept="' + esc(d.id) + '">' +
        '<span class="ic">' + esc(d.em) + '</span>' +
        '<span class="tx"><b>' + esc(d.name) + '</b><i>' + esc(d.lead) + ' · ' + esc(d.role) + ' · 규칙 ' + d.rules.length + '</i></span>' +
        '<span class="n">' + (i + 1) + '</span></button>';
    }).join('');
  }

  function toggleTags() {
    var room = $('#cpkRoom');
    if (!room) return;
    var off = !room.classList.contains('tags-off');
    room.classList.toggle('tags-off', off);
    var b = room.querySelector('.rhd .tg');
    if (b) { b.classList.toggle('off', off); b.setAttribute('aria-pressed', off ? 'false' : 'true'); }
    try { localStorage.setItem('cpkTagsOff', off ? '1' : '0'); } catch (e) {}
  }

  /* ── 🔗 부서 자료 · 바로가기 (2026-12-14 대표님 "조직도 부서별 링크란" 지시) ── */
  function linkRows(d) {
    var L = d.links || [];
    if (!L.length) return '<div style="color:#8FB9C8">등록된 자료가 없습니다.</div>';
    return L.map(function (l) {
      var inner = '<b>' + (l.ic ? esc(l.ic) + ' ' : '') + esc(l.label) + '</b>' +
                  (l.note ? '<i>' + esc(l.note) + '</i>' : '');
      if (l.kind === 'video') {
        return '<button type="button" class="cplk vid" data-ogvideo="' + esc(l.href) + '"' +
               ' data-ogposter="' + esc(l.poster || '') + '" data-ogvtitle="' + esc(l.label) + '">' + inner + '</button>';
      }
      return '<a class="cplk" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + inner + '</a>';
    }).join('');
  }

  function dockPaint(id) {
    var data = (window.ORG && window.ORG.data) ? window.ORG.data : [];
    var d = data.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    DOCK.id = id;
    $$('#cpkDepList button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-cpk-dept') === id);
    });
    var revs = deptRevMap();
    var rev = revs[(d.em + ' ' + d.name).trim()] || revs[d.name] || revs[d.em + ' ' + d.name.replace('사업부', '사업부').trim()] || '';
    var room = $('#cpkRoom');
    if (room) {
      var crew = d.crew || [];
      var ptag = '', chips = '';
      crew.forEach(function (p) {
        if (p.x != null) {
          ptag += '<div class="ptag' + (p.lead ? ' lead' : '') + '" style="left:' + (Number(p.x) || 0) + '%;top:' + (Number(p.y) || 0) + '%">' +
            '<i class="an"></i><i class="ln"></i>' +
            '<span class="cd"><b>' + esc(p.n) + '</b><em>' + esc(p.r) + '</em></span></div>';
        }
        chips += '<span class="ch' + (p.lead ? ' lead' : '') + '"><b>' + esc(p.n) + '</b>' + esc(p.r) + '</span>';
      });
      var vposter = d.scene || '', vsrc = d.vid || '';
      var media = vsrc
        ? '<video class="bg vd" autoplay muted loop playsinline preload="metadata" poster="' + vposter + '" src="' + vsrc + '" aria-hidden="true"></video>'
        : (vposter ? '<img class="bg ph" src="' + vposter + '" alt="' + esc(d.name) + ' 사무실">' : '');
      var tagsOff = false;
      try { tagsOff = localStorage.getItem('cpkTagsOff') === '1'; } catch (e) {}
      var holo = '<div class="rhd"><h3>' + esc(d.em) + ' ' + esc(d.name) + ' · 우주 사무실</h3>' +
        '<span class="site">' + (d.id === 'sage' ? 'myeongunsaju.com' : d.id === 'market' ? 'llanomarket.com' : d.id === 're' ? 'llano.co.kr' : 'LLANO GROUP') + '</span>' +
        '<button class="tg' + (tagsOff ? ' off' : '') + '" type="button" data-cpk-tags="1" aria-pressed="' + (tagsOff ? 'false' : 'true') + '">🏷 이름표</button>' +
        '<span class="st"><span class="rstat">규칙 <b>' + d.rules.length + '</b></span>' +
        '<span class="rstat">기록 <b>' + d.logs.length + '</b></span>' +
        '<span class="rstat mi">이번 달 실적 <b>' + esc(rev || '–') + '</b></span></span></div>' +
        '<div class="stage">' + media + '<span class="veil"></span>' +
          '<div class="ptags">' + ptag + '</div>' +
        '</div>' +
        '<div class="holorow">' +
          '<div class="holo"><div class="hh">🎯 <b>부서 미션</b></div><div class="hv">' + esc(d.mission).slice(0, 46) + '</div>' +
            '<div class="hsub">담당 ' + esc(d.lead) + ' · ' + esc(d.role) + '</div></div>' +
          '<div class="holo"><div class="hh"><img class="sage-holo-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true" style="width:16px;height:16px;flex:none;display:block;border-radius:50%"> <b>세이지 AI 두뇌</b></div><div class="hv">4사 통합 <b>' + (d.state === 'new' ? '대기' : '정상') + '</b></div>' +
            '<div class="hsub">' + (d.state === 'new' ? '첫 지시를 기다립니다' : '24시간 가동 · 함교 보고') + '</div></div>' +
          '<div class="holo"><div class="hh">🕒 <b>다음 자동 실행</b></div><div class="hv">' + esc((d.rules[0] || {}).when || '상시') + '</div>' +
            '<div class="hsub">' + esc(((d.rules[0] || {}).what || '').slice(0, 40)) + '</div></div>' +
        '</div>' +
        (chips ? '<div class="roster">' + chips + '</div>' : '') +
        '<div class="rft"><span class="note">📡 부서 생중계 · 모든 업무는 함교 관제실에 실시간 보고됩니다</span>' +
        '<span class="k">' + (d.state === 'new' ? '신설 · 지시 대기' : '24시간 가동') + '</span></div>';
      room.innerHTML = holo;
      room.classList.toggle('tags-off', tagsOff);
      var vid = room.querySelector('video.vd');
      if (vid) {
        try {
          if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            vid.removeAttribute('autoplay'); vid.pause();
          } else {
            var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {});
          }
        } catch (e) {}
      }
    }
    var side = $('#cpkSide');
    if (side) {
      var rules = d.rules.slice(0, 3).map(function (r) {
        return '<div class="rrow">' + esc(r.when) + '<span class="rt">자동</span></div>';
      }).join('');
      var logs = d.logs.slice(0, 4).map(function (g) {
        return '<div><u>▸</u>' + esc(g.t).slice(0, 34) + ' <s>' + esc(g.d) + '</s></div>';
      }).join('') || '<div style="color:#8FB9C8">아직 수행 기록이 없습니다 — 첫 지시가 들어오면 쌓입니다.</div>';
      var sageBox = '';
      if (d.id === 'sage') {
        sageBox = '<div class="cpk-rbox"><h4>🔮 <b>상담사 4인</b></h4><div class="sages">' + SAGE_PEOPLE.map(function (p) {
          return '<div class="pod"><img src="' + (SAGE_IMG[p.n] || '') + '" alt="' + esc(p.n) + '">' +
            '<span class="tint"></span><span class="stat' + (p.st === '상담 중' ? ' busy' : '') + '">' + esc(p.st) + '</span>' +
            '<span class="nm">' + esc(p.n) + '</span></div>';
        }).join('') + '</div></div>';
      }
      side.innerHTML =
        '<div class="cpk-rbox"><h4>📊 <b>' + esc(d.name) + '</b></h4>' +
          '<div class="rrow">이번 달 실적 <b>' + esc(rev || '확인 중') + '</b><span class="rt g">1% 나눔</span></div>' +
          '<div class="rrow">규칙 <b>' + d.rules.length + '개</b><span class="rt">가동</span></div>' +
          '<div class="rrow">기록 <b>' + d.logs.length + '건</b><span class="rt">완료</span></div>' +
          '<div class="rrow">상태 <b>' + (d.state === 'new' ? '신설' : '가동 중') + '</b></div></div>' +
        '<div class="cpk-rbox"><h4>👥 <b>이 부서 사람들</b></h4><div class="crewlist">' +
          (d.crew || []).map(function (p) {
            return '<div class="crow' + (p.lead ? ' lead' : '') + '"><b>' + esc(p.n) + '</b><i>' + esc(p.r) + '</i></div>';
          }).join('') + '</div></div>' +
        sageBox +
        ((d.links && d.links.length) ? '<div class="cpk-rbox"><h4>🔗 <b>부서 자료 · 바로가기</b></h4><div class="cpk-links">' + linkRows(d) + '</div></div>' : '') +
        '<div class="cpk-rbox"><h4>🗒️ <b>최근 실제 기록</b></h4><div class="cpk-cmdlog">' + logs + '</div></div>' +
        '<div class="cpk-rbox"><h4>🎛️ <b>부서 제어</b></h4><div class="cpk-cmdlog">' + rules + '</div></div>';
    }
    var who = $('#cpkCmdWho');
    if (who) who.textContent = '→ ' + d.name + ' · ' + d.lead + ' ' + d.role + '에게 전달';
  }

  function dockOpen(id, fromEl) {
    buildDock();
    if (window.ORG && window.ORG.data) deptList();
    var ov = DOCK.ov;
    if (!ov) return;
    if (fromEl && fromEl.getBoundingClientRect) {
      var r = fromEl.getBoundingClientRect();
      ov.style.setProperty('--ox', ((r.left + r.width / 2) / Math.max(1, window.innerWidth) * 100).toFixed(1) + '%');
      ov.style.setProperty('--oy', ((r.top + r.height / 2) / Math.max(1, window.innerHeight) * 100).toFixed(1) + '%');
    }
    ov.hidden = false;
    try { doc.body.style.overflow = 'hidden'; } catch (e) {}
    requestAnimationFrame(function () { ov.classList.add('on'); });
    dockPaint(id || (window.ORG && window.ORG.data && window.ORG.data[0] ? window.ORG.data[0].id : 're'));
    var inp = $('#cpkCmdText'); if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 380);
  }

  function dockClose() {
    var ov = DOCK.ov; if (!ov) return;
    ov.classList.remove('on');
    DOCK.id = null;
    try { doc.body.style.overflow = ''; } catch (e) {}
    setTimeout(function () { if (!DOCK.id) { ov.hidden = true; var v = ov.querySelector('video.bg'); if (v) { try { v.pause(); } catch (e) {} } } }, 360);
  }

  function dockSend(text) {
    var q = String(text || '').trim();
    if (!q) return;
    var say = $('#cpkDockSay .st');
    var inp = $('#cpkCmdText');
    var d = (window.ORG && window.ORG.data) ? window.ORG.data.filter(function (x) { return x.id === DOCK.id; })[0] : null;
    try {
      if (window.CEO_CMD && window.CEO_CMD.handle) {
        window.CEO_CMD.handle(q);
        if (say) say.textContent = (d ? d.name : '부서') + ' · 전달';
        if (inp) inp.value = '';
      } else if (say) { say.textContent = '비서를 깨우는 중…'; }
    } catch (e) {
      if (say) say.textContent = '전달하지 못했습니다';
    }
  }
  function dockVoice() { try { var b = $('#btnVoiceTop'); if (b) b.click(); } catch (e) {} }

  /* 조직도 부서 카드 → 도킹 우주 사무실 */
  function wireOrgDock() {
    doc.addEventListener('click', function (ev) {
      var card = ev.target.closest ? ev.target.closest('.og-dcard[data-og]') : null;
      if (!card) return;
      var id = card.getAttribute('data-og');
      if (!id) return;
      /* 🎬 2026-12-14 카드 안의 영상 버튼은 도킹 대신 그 자리에서 영상 재생 (조직도 모듈이 처리) */
      if (ev.target.closest && ev.target.closest('[data-ogvideo]')) return;
      ev.stopPropagation(); ev.preventDefault();
      setTimeout(function () { dockOpen(id, card); }, 60);
    }, true);
  }

  /* ── 6. 두뇌 엔진 (work/sage-brain 원본 복사본) ───────────────── */
  function loadBrain() {
    if (!$('#brain') || window.SAGE_BRAIN) return;
    var s = doc.createElement('script');
    s.src = './assets/sage_brain_engine.js?v=1';
    s.defer = true;
    s.onerror = function () { var c = $('#stage'); if (c) c.classList.add('brain-off'); };
    s.onload = function () { try { window.SAGE_BRAIN && window.SAGE_BRAIN.resize(); } catch (e) {} keepBrainSized(); };
    doc.body.appendChild(s);
  }

  /* 잠금이 풀려 함교가 보이는 순간 두뇌 화면 크기를 다시 잠습니다.
     (처음엔 앱 껍데기가 hidden 이라 두뇌가 최소 크기 240×200 으로 시작합니다) */
  function keepBrainSized() {
    var fit = function () { try { if (window.SAGE_BRAIN) window.SAGE_BRAIN.resize(); } catch (e) {} };
    var n = 0;
    var t = setInterval(function () {
      var c = $('#brain'), st = $('#stage');
      if (st && st.clientWidth > 120 && c && Math.abs(c.clientWidth - st.clientWidth) > 4) fit();
      if (++n > 60) clearInterval(t);
    }, 500);
    window.addEventListener('resize', function () { setTimeout(fit, 250); });
    window.addEventListener('orientationchange', function () { setTimeout(fit, 400); });
    var shell = $('#shell');
    if (shell && window.MutationObserver) {
      new MutationObserver(function () { if (!shell.hidden) setTimeout(fit, 350); })
        .observe(shell, { attributes: true, attributeFilter: ['hidden', 'class'] });
    }
  }

  /* ── 7. 배선 ─────────────────────────────────────────────────── */
  function wireHero() {
    var mic = $('#cpkMic');
    if (mic) mic.addEventListener('click', function () { try { var b = $('#btnVoiceTop'); if (b) b.click(); else { var c = $('#btnVoiceBottom'); if (c) c.click(); } } catch (e) {} });
    /* 함교 콘솔 타일 → 기존 탭 그대로 열기 */
    doc.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-cpk-tab]') : null;
      if (t) {
        var key = t.getAttribute('data-cpk-tab');
        var b = key === 'cards' ? $('nav.tabs button[data-act="cardopen"]') : $('nav.tabs button[data-tab="' + key + '"]');
        if (b) { b.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }
        return;
      }
      var q = ev.target.closest ? ev.target.closest('[data-cpk-cmd]') : null;
      if (!q || DOCK.id) return;
      var cmd = q.getAttribute('data-cpk-cmd');
      try {
        if (window.CEO_CMD && window.CEO_CMD.handle) window.CEO_CMD.handle(cmd);
        var heard = $('#cpkHeard'); if (heard) heard.textContent = '「' + cmd + '」';
      } catch (e) {}
    });
  }

  function startVideo() {
    var v = $('#cpkDcVid');
    if (!v) return;
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) { v.removeAttribute('autoplay'); v.preload = 'none'; return; }
    var go = function () { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} };
    go();
    doc.addEventListener('pointerdown', function once() { go(); doc.removeEventListener('pointerdown', once); }, { passive: true });
  }

  /* ── 8-2. 함교 비서 누끼 영상 (idle ↔ talk) ─────────────────────
     2026-12-13 대표님 지시 — 함교에 선 사람이 말할 때는 입이 움직이는 talk 영상,
     말이 끝나면 숨 쉬는 idle 영상으로 스스로 돌아갑니다.
     음성 경로 3가지(일레븐랩스 성우 '미리' · OpenAI 실시간 음성 · 브라우저 음성) 모두 감지합니다. */
  function assistAV() {
    var box = $('#cpkAssist');
    if (!box || box.getAttribute('data-b') === '1') return;
    box.setAttribute('data-b', '1');
    var vi = $('#auIdle'), vt = $('#auTalk'), fb = box.querySelector('.au-fallback');
    var state = 'idle', noAlpha = false;

    function draw(which) {
      /* 누끼 첫 장면(PNG)을 먼저 보여 주고, 영상이 준비되면 그 위로 매끄럽게 넘깁니다 —
         부르는 즉시 그 자리에 서 있도록 (2026-12-13 대표님 “부르면 매우 늦게 나와”). */
      var v = which === 'talk' ? vt : vi;
      var ready = false;
      try { ready = !!(v && v.readyState >= 2 && v.videoWidth > 0); } catch (e) { ready = false; }
      if (noAlpha || !ready) {
        if (fb) {
          var src = which === 'talk' ? './assets/assistant/ceo_av_talk.png' : './assets/assistant/ceo_av_idle.png';
          if (fb.getAttribute('src') !== src) fb.setAttribute('src', src);
          fb.classList.add('on');
        }
        vi.classList.remove('on'); vt.classList.remove('on');
        try { vi.pause(); vt.pause(); } catch (e) {}
        return;
      }
      var on = which === 'talk';
      if (fb) fb.classList.remove('on');
      vt.classList.toggle('on', on);
      vi.classList.toggle('on', !on);
      try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      try { var o = on ? vi : vt; o.pause(); } catch (e) {}
    }
    function set(s) {
      if (s === state) return;
      state = s;
      box.setAttribute('data-state', s);
      draw(s);
    }
    window.CEO_ASSIST = { set: set, state: function () { return state; } };

    /* 알파(투명)를 못 읽는 브라우저 — Safari 등은 누끼 PNG 로 대신합니다 */
    function probe() {
      try {
        var c = doc.createElement('canvas'); c.width = 8; c.height = 8;
        var x = c.getContext('2d'); x.drawImage(vi, 0, 0, 8, 8);
        var d = x.getImageData(0, 0, 1, 1).data;
        if (d[3] > 8) { noAlpha = true; draw(state); }
      } catch (e) {}
    }
    if (vi && vi.requestVideoFrameCallback) {
      try { vi.requestVideoFrameCallback(function () { probe(); }); } catch (e) { setTimeout(probe, 1400); }
    } else { setTimeout(probe, 1400); }
    /* Safari 처럼 VP9 알파를 아예 못 여는 경우 — 오류·무프레임이면 누끼 PNG 로 */
    function fail() { if (!noAlpha) { noAlpha = true; draw(state); } }
    if (vi) vi.addEventListener('error', fail);
    if (vt) vt.addEventListener('error', fail);
    /* 영상이 준비되는 대로 첫 장면 → 실제 영상으로 바꿔 끼웁니다 */
    function warm() { try { draw(state); } catch (e) {} }
    if (vi) { vi.addEventListener('loadeddata', warm); vi.addEventListener('canplay', warm); }
    if (vt) { vt.addEventListener('loadeddata', warm); vt.addEventListener('canplay', warm); }
    try { if (vi) { vi.load(); } if (vt) { vt.load(); } } catch (e) {}
    setTimeout(function () { try { if (!vi || vi.readyState < 2 || !vi.videoWidth) fail(); } catch (e) { fail(); } }, 4000);
    draw('idle');
    /* 부르지 않았는데 계속 돌지 않도록 — 2.5초 뒤 한 번 멈춥니다 (부르면 다시 재생) */
    setTimeout(function () { if (!shown) paused(); }, 2500);

    function speaking() {
      try { if (window.CEO_TTS && window.CEO_TTS.owns && window.CEO_TTS.owns()) return true; } catch (e) {}
      try { if (window.CEO_TTS && window.CEO_TTS.level && window.CEO_TTS.level() > 0.03) return true; } catch (e) {}
      try { var l = doc.getElementById('vlay'); if (l && l.getAttribute('data-st') === 'spk') return true; } catch (e) {}
      try { if (window.speechSynthesis && window.speechSynthesis.speaking) return true; } catch (e) {}
      return false;
    }
    /* 비서를 부른 상태인가 — 음성 창이 열려 있거나(assistant-open) 지금 말하고 있으면 */
    function called() {
      try {
        var b = doc.body.classList;
        if (b.contains('assistant-open') || b.contains('vs-open')) return true;
        var l = doc.getElementById('vlay');
        if (l && !l.hidden) return true;
      } catch (e) {}
      return false;
    }
    function paused() {
      try { if (vi) vi.pause(); if (vt) vt.pause(); } catch (e) {}
    }
    function resume() {
      try { if (noAlpha) return; var v = state === 'talk' ? vt : vi; var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    /* 폰에서는 열린 음성 창 위쪽 빈자리에 서도록 — 창 높이에 맞춰 자리를 잡습니다 */
    function place() {
      try {
        var glass = $('.cpk-glass'), panel = doc.getElementById('vlay');
        if (!glass) return;
        var mob = window.matchMedia('(max-width:900px)').matches;
        var open = panel && !panel.hidden && doc.body.classList.contains('assistant-open');
        if (mob && open) {
          var g = glass.getBoundingClientRect(), p = panel.getBoundingClientRect();
          /* 로고 띠(위 54px)는 가리지 않고, 음성 창 위 빈자리에만 */
          var avail = Math.round(p.top - g.top - 34);
          var h = Math.max(112, Math.min(252, avail));
          box.style.height = h + 'px';
          box.style.width = Math.round(h * 0.4375) + 'px';
          box.style.bottom = Math.round(g.bottom - p.top + 6) + 'px';
        } else { box.style.height = ''; box.style.bottom = ''; box.style.width = ''; }
      } catch (e) {}
    }
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', place);

    var shown = false, quietSince = 0, tick = 0;
    setInterval(function () {
      if (doc.visibilityState === 'hidden') return;
      var spk = speaking(), want = spk || called();
      if (want) {
        quietSince = 0;
        if (!shown) {
          shown = true; place(); box.classList.add('show'); resume();
          /* 음성 창이 열리며 크기가 바뀌므로 조금 뒤 자리를 다시 잡습니다 */
          setTimeout(place, 180); setTimeout(place, 520); setTimeout(place, 1000);
        }
        set(spk ? 'talk' : 'idle');
        if ((++tick % 5) === 0) place();      /* 창이 커지거나 작아지면 계속 따라갑니다 */
        return;
      }
      if (!shown) return;
      if ((++tick % 6) === 0) place();
      /* 대화가 끝나면 0.7초 뒤 스르륵 물러나 사라집니다 */
      if (!quietSince) quietSince = Date.now();
      else if (Date.now() - quietSince > 700) { shown = false; quietSince = 0; box.classList.remove('show'); set('idle'); paused(); }
    }, 160);
    /* 화면이 가려지면 영상을 멈춰 배터리를 아낍니다 */
    doc.addEventListener('visibilitychange', function () {
      try {
        if (doc.visibilityState === 'hidden') { paused(); }
        else if (shown) { draw(state); resume(); }
      } catch (e) {}
    });
    /* 누르면 자연을 부릅니다 */
    box.addEventListener('click', function () {
      try {
        var b = $('#btnVoiceBottom') || $('#btnVoiceTop') || $('#cpkMic');
        if (b) b.click();
      } catch (e) {}
    });
  }

  function go() {
    doc.documentElement.classList.add('cpk');
    buildHeaderLogo();
    buildTabs();
    mountHero();
    wireHero();
    preloadAssistant();
    startVideo();
    assistAV();
    wireOrgDock();
    buildDock();
    syncDeck(); syncVoice();
    loadBrain();
    setInterval(function () {
      try { syncDeck(); syncVoice(); syncCons(); } catch (e) {}
    }, 2500);
    /* 테마 이름 — 시스템 설정의 밝은 테마 3개를 함교 색조로 */
    try {
      var picks = $$('[data-theme-pick]');
      var names = { navy: ['심해 네이비', '함교 기본 · 시안 + 골드'], gold: ['금장 골드', '금속 함교 · 금빛 계기'], white: ['아이스 실버', '서리빛 유리 · 은빛 계기'] };
      picks.forEach(function (el) {
        var k = el.getAttribute('data-theme-pick'); var n = names[k]; if (!n) return;
        var b = el.querySelector('b'), s = el.querySelector('span');
        if (b) b.textContent = n[0];
        if (s) s.textContent = n[1];
      });
    } catch (e) {}
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', go);
  else go();
})();

/* ══════════════════════════════════════════════════════════════════════════
   2026-12-13 화면 색상 — 💙 사파이어(기본) ↔ 🌿 눈편한 그린
   · 고른 색은 localStorage('ceo.skin.v1')에 남아 새로고침·앱 재실행 뒤에도 유지됩니다.
   · 그린은 cockpit-green.css 를 켜는 방식이라 레이아웃·기능은 하나도 건드리지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  var KEY = 'ceo.skin.v1';
  function read() {
    try { return localStorage.getItem(KEY) === 'green' ? 'green' : 'sapphire'; } catch (e) { return 'sapphire'; }
  }
  function metaColor(k) {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', k === 'green' ? '#0B1F18' : '#05090D');
  }
  function paint(k) {
    var green = k === 'green';
    try { document.documentElement.setAttribute('data-skin', green ? 'green' : 'sapphire'); } catch (e) {}
    ['skinGreenBase', 'skinGreenCss'].forEach(function (id) {
      var l = document.getElementById(id);
      if (l) l.media = green ? 'all' : 'not all';
    });
    metaColor(k);
    var bs = document.querySelectorAll('[data-skin-pick]');
    for (var i = 0; i < bs.length; i++) {
      var on = bs[i].getAttribute('data-skin-pick') === k;
      bs[i].classList.toggle('on', on);
      bs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      /* 폰 폭에서는 고른 색 하나만 보이므로, 그 버튼이 '누르면 다른 색'임을 알려 줍니다 */
      if (on) bs[i].setAttribute('title', '지금 ' + (green ? '🌿 눈편한 그린' : '💙 사파이어') + ' — 누르면 ' + (green ? '💙 사파이어' : '🌿 눈편한 그린'));
    }
    var tg = document.getElementById('skinTg');
    if (tg) tg.setAttribute('aria-label', '화면 색상 — 지금 ' + (green ? '눈편한 그린' : '사파이어') + ' (사파이어 / 눈편한 그린)');
    try { window.dispatchEvent(new CustomEvent('ceo-skin', { detail: { skin: k } })); } catch (e) {}
  }
  function apply(k) {
    try { localStorage.setItem(KEY, k); } catch (e) {}
    paint(k);
  }
  function place() {
    var tg = document.getElementById('skinTg');
    var hleft = document.querySelector('header.top .hleft');
    var hb = document.querySelector('header.top .hbtns');
    if (!tg || !hleft || !hb) return;
    var narrow = window.matchMedia && window.matchMedia('(max-width:760px)').matches;
    if (narrow) {
      if (tg.parentNode !== hleft) { hleft.appendChild(tg); tg.classList.add('in-hleft'); }
    } else if (tg.parentNode !== hb) {
      var clk = hb.querySelector('#clock');
      hb.insertBefore(tg, clk && clk.parentNode === hb ? clk.nextSibling : hb.firstChild);
      tg.classList.remove('in-hleft');
    }
  }
  function boot() {
    paint(read());
    place();
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(max-width:760px)');
        (mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place));
      } catch (e) {}
    }
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-skin-pick]') : null;
      if (!b) return;
      e.preventDefault();
      var pick = b.getAttribute('data-skin-pick');
      var other = pick === 'green' ? 'sapphire' : 'green';
      /* 폰 폭(색 하나만 보이는 화면)에서는 지금 색을 한 번 더 누르면 다른 색으로 바뀝니다 */
      var narrow = window.matchMedia && window.matchMedia('(max-width:760px)').matches;
      apply(pick === read() && narrow ? other : pick);
    }, true);
    /* 시스템 설정에서 테마를 바꿔도 상태줄 색은 고른 화면 색을 따릅니다 */
    window.addEventListener('ceo-theme', function () { metaColor(read()); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
