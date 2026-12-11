/* ============================================================================
   LLANO — 회원 · 관리자 전용 잠금 (2026-12-01 · 보안 개편 2026-12-11)
   ----------------------------------------------------------------------------
   · 관리자 : 소스에 PIN 을 두지 않습니다. PIN 은 서버(llano-api)에서만 대조합니다.
      ① [관리자 로그인]에 PIN 을 넣으면 서버가 확인하고, 통과했을 때만 이 창이 관리자로 열립니다.
      ② 관제실(컨트롤 박스)이 넘겨 준 어드민 토큰(#admin_tok=…)은 서버에 확인한 뒤
         이 창의 sessionStorage 에만 두고, 주소창에서는 즉시 지웁니다.
      → 창(탭)을 닫으면 sessionStorage 가 비워지므로, 다시 열 때 PIN 을 한 번 더 넣습니다.
      → ?admin=1 · #admin 같은 주소만으로는 절대 관리자가 되지 않습니다(시도는 서버에 기록).
   · 정회원 : ?member=1 로 들어오거나 localStorage.llano_member = '1'
   · 비회원 : 화면·추천 물건·샘플은 그대로 볼 수 있고,
              직접 주소 조회 · 정밀 분석 · 1장 인쇄 · PDF/HTML 저장 · 등기부 판독은
              API 호출 전에 막고 가입 안내 모달만 띄웁니다(계산표에 옛 예시값이 남지 않습니다).
   · 예전 키(llanoMember · llano_admin_auth_v1)도 함께 인정해
     5종 계산기(src/diag5.js)의 회원 판정과 상태가 어긋나지 않게 합니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var MEMBER_KEY = 'llano_member';
  var OLD_MEMBER_KEY = 'llanoMember';
  /* ── 관리자 세션 (2026-12-11 보안 개편) ──────────────────────────────────
     모두 sessionStorage — 창(탭)을 닫으면 함께 사라집니다(창을 껐다 열면 PIN 다시). */
  var SS_AUTH = 'llano_admin_auth_v1';      // 이 창의 관리자 세션 표시(관리자 데스크와 공유)
  var SS_TOK = 'llano_admin_tok';           // 서버가 발급한 어드민 세션 토큰
  var SS_PIN = 'llano_x4_pin';              // 서버 호출용 PIN(이 창에서만 · 토큰 발급 전 임시)
  var LEGACY_ADMIN_KEY = 'llano_admin';     // 예전 localStorage 관리자 표시 — 찾으면 지웁니다
  var SITE = 'llano';
  var JOIN_PRICE = '19,000원';
  var LIST_PRICE = '49,000원';
  var SINGLE_PRICE = '5,900원';

  /* ── 2026-12-10 추가 ② — 1건 이용권 → 정회원 전환 ─────────────────
     「이 물건 1건만(5,900원)」으로 열어 본 분께, 이미 낸 5,900원을 인정하고
     차액 13,100원만 더 받고 한 달 무제한 정회원(19,000원)으로 전환해 드리는 안내.
     · 대상: 이 브라우저에 1건 이용권(LN-ONE-XXXX)이 있고 아직 정회원이 아닌 분
     · 이용권 결제 후 30일이 지난 이용권은 차액 인정 대상에서 뺍니다. */
  var SINGLE_PAID_N = 5900;
  var MEMBER_PRICE_N = 19000;
  var UPGRADE_DUE = MEMBER_PRICE_N - SINGLE_PAID_N;          // 13,100
  var UPGRADE_DUE_TEXT = '13,100원';
  var PASS_HOLD_MS = 30 * 24 * 3600 * 1000;

  /* ── 2026-12-10 추가 ─────────────────────────────────────────────
     ① 건별 1건 열기(5,900원) — 결제가 확인되면 그 1건(1회 이용권)만 열립니다.
     ② 이용기간 만료 — 회원코드(LN-MEM-XXXX)의 expireAt 이 지난 경우 잠금을 풀지 않고
        만료 안내 + 재결제/연장 창을 보여 줍니다. (만료일을 모르는 예전 수동 회원은
        기존처럼 그대로 두어 갑자기 잠기지 않게 합니다.) */
  var PASS_KEY = 'llano_pass';
  var SINGLE_LEAD_KEY = 'llano_single_lead';
  var EXP_KEY = 'llano_expire_at';
  var EXP_ON = 'llano_expired';
  var BANK = { bank: '카카오뱅크', account: '3333-28-6555156', holder: '라노' };

  var EXP = { on: false, at: '', checked: false, code: '' };
  var PASS = { code: '', addr: '', used: false, graceUntil: 0, paidAt: 0 };

  function apiBase() {
    try { if (global.LLANO_X4 && global.LLANO_X4.apiBase) return String(global.LLANO_X4.apiBase()).replace(/\/+$/, ''); } catch (e) { /* 기본값 */ }
    try { return String(global.LLANO_API_BASE || lsGet('llanoApiBase') || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, ''); }
    catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  }
  function apiJSON(path, opt) {
    var init = { method: (opt && opt.method) || 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (opt && opt.headers) {
      Object.keys(opt.headers).forEach(function (k) { if (opt.headers[k]) init.headers[k] = opt.headers[k]; });
    }
    if (opt && opt.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return global.fetch(apiBase() + path, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        j = (j && typeof j === 'object') ? j : {};
        j.__status = r.status;             // 401(틀린 PIN)·404(미배포)를 구분하려고 함께 담습니다
        return j;
      });
    });
  }
  function memberCodeRaw() { return String(lsGet('llano_member_code') || '').toUpperCase(); }
  function memberRefCode() {
    var m = /^LN-MEM-([A-Z0-9]{4,6})$/.exec(memberCodeRaw());
    return m ? ('LN-' + m[1]) : '';
  }
  function normAddr(v) { return String(v == null ? '' : v).replace(/\s+/g, '').trim(); }
  function sameAddr(a, b) { var x = normAddr(a), y = normAddr(b); return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0); }

  /* ── 1회 이용권(5,900원) ───────────────────────────────────────── */
  function loadPass() {
    try {
      var j = JSON.parse(lsGet(PASS_KEY) || 'null');
      if (j && j.code) {
        PASS.code = String(j.code); PASS.addr = String(j.addr || ''); PASS.used = !!j.used;
        PASS.graceUntil = Number(j.graceUntil || 0);
        PASS.paidAt = Number(j.paidAt || j.at || 0);      // 이용권을 산 시각(차액 인정 기간 계산)
      }
    } catch (e) { /* 무시 */ }
  }
  function savePass() {
    lsSet(PASS_KEY, JSON.stringify({ code: PASS.code, addr: PASS.addr, used: PASS.used, graceUntil: PASS.graceUntil, paidAt: PASS.paidAt, at: Date.now() }));
  }
  function passAllowsRaw(addr) {
    if (!PASS.code) return false;
    if (!PASS.used) {
      if (!PASS.addr) return true;                       // 주소 없이 산 이용권 → 아무 1건
      return !addr || sameAddr(addr, PASS.addr);
    }
    return !!(addr && PASS.addr && sameAddr(addr, PASS.addr) && Date.now() < PASS.graceUntil);
  }
  /* VIP 쿠폰(라노 무료 이용권)도 1건 이용권과 똑같이 이 1건을 엽니다. */
  function couponAllows(addr) {
    try { return !!(global.LLANO_COUPON && global.LLANO_COUPON.allows && global.LLANO_COUPON.allows(addr)); }
    catch (e) { return false; }
  }
  function passAllows(addr) { return passAllowsRaw(addr) || couponAllows(addr); }
  function consumePass(addr) {
    /* 무료 쿠폰이 있으면 쿠폰을 먼저 씁니다 — 유료 1건 이용권은 다른 물건에 남겨 둡니다. */
    if (couponAllows(addr)) {
      try { global.LLANO_COUPON.consume(addr); } catch (e0) { /* 무시 */ }
      return;
    }
    if (!PASS.code || PASS.used) return;
    if (!PASS.addr && addr) PASS.addr = String(addr);
    PASS.used = true;
    PASS.graceUntil = Date.now() + 24 * 3600 * 1000;     // 한 번 연 물건은 이 브라우저에서 하루 더
    savePass();
    try { unclipReports(); } catch (e0) { /* 무시 */ }
    try {
      apiJSON('/pass/use', { method: 'POST', body: { code: PASS.code, addr: PASS.addr } }).then(function (d) {
        if (d && d.used) { PASS.used = true; savePass(); }
      }, function () { /* 오프라인이어도 로컬 기록 유지 */ });
    } catch (e) { /* 무시 */ }
    try { mountUpgradeCard(true); } catch (e1) { /* 무시 */ }
  }

  /* ── 1건 이용권 → 정회원 전환 (차액 13,100원) ────────────────────
     이용권을 산 지 30일 안이고, 아직 정회원·관리자가 아니며, 이용기간 만료도 아닐 때만
     차액 전환 안내를 띄웁니다. */
  function upgradeEligible() {
    if (!PASS.code) return false;
    if (isAdmin() || isMember()) return false;
    if (EXP.on) return false;
    if (PASS.paidAt && (Date.now() - PASS.paidAt) > PASS_HOLD_MS) return false;
    return true;
  }
  function upgradeCardHtml() {
    return '<div class="la-upcard-in">' +
      '<span class="la-upcard-tag">🎫 1건 이용권으로 여신 리포트입니다</span>' +
      '<h4>오늘 낸 <b>5,900원 빼고 13,100원만</b> 더 내시면<br>한 달 무제한 정회원(<b>19,000원</b>)으로 바로 전환해 드려요!</h4>' +
      '<p>정회원이 되면 이 물건은 물론 <b>어떤 주소든 한 달 내내</b> 주소 조회 · 정밀 수익률 · 권리분석 · A4 1장 인쇄 · 계약서·건축물대장 체크를 무제한으로 쓰실 수 있습니다.</p>' +
      '<div class="la-upcard-act">' +
      '<button type="button" class="la-upcard-b" data-la="upgrade">💎 13,100원만 더 내고 정회원 전환</button>' +
      '<span class="la-upcard-n">이용권 <b>' + escText(PASS.code) + '</b> · 5,900원은 이미 낸 것으로 인정 · 다음 달부터 월 ' + LIST_PRICE + ' · 언제든 해지</span>' +
      '</div></div>';
  }
  function mountUpgradeCard(force) {
    var old = document.querySelector('[data-la-upcard]');
    if (!upgradeEligible()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var host = document.getElementById('heroRpt');
    if (!host || host.hidden || host.classList.contains('la-rpt-clip')) {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      return;
    }
    if (String(host.innerHTML || '').length < 4000) return;   // 결과가 없을 때는 붙이지 않습니다.
    if (old && !force) return;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var card = document.createElement('div');
    card.className = 'la-upcard';
    card.setAttribute('data-la-upcard', '1');
    card.innerHTML = upgradeCardHtml();
    if (host.parentNode) host.parentNode.insertBefore(card, host.nextSibling);
  }
  function removeUpgradeCard() {
    var old = document.querySelector('[data-la-upcard]');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }
  /* 화면 맨 위 띠 — 1건 이용권 보유자가 첫 화면에서 바로 보게 */
  function mountUpTop() {
    var old = document.getElementById('laUpTop');
    if (!upgradeEligible() || ssGet('llano_uptop_off') === '1') {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      return;
    }
    if (old) return;
    var bar = document.createElement('div');
    bar.id = 'laUpTop';
    bar.className = 'la-uptop';
    bar.innerHTML = '<div class="la-uptop-in">' +
      '<span class="la-uptop-t">🎫 오늘 낸 <b>5,900원 빼고 13,100원만</b> 더 내시면 한 달 무제한 정회원(19,000원)으로 바로 전환해 드려요!</span>' +
      '<button type="button" class="la-uptop-b" data-la="upgrade">💎 13,100원만 더 내고 정회원 전환</button>' +
      '<button type="button" class="la-uptop-x" data-la="upx" aria-label="전환 안내 닫기">✕</button></div>';
    var host = document.getElementById('publicTopbar') || document.getElementById('tb2');
    if (host && host.parentNode) host.parentNode.insertBefore(bar, host.nextSibling);
    else if (document.body) document.body.insertBefore(bar, document.body.firstChild);
    var x = bar.querySelector('[data-la="upx"]');
    if (x) x.onclick = function () { ssSet('llano_uptop_off', '1'); if (bar.parentNode) bar.parentNode.removeChild(bar); };
  }

  /* ── 메인 검색 결과 — 앞부분만 공개, 아래는 정회원 잠금(30% 맛보기) ── */
  function rptBoxes() {
    var out = [];
    ['heroRpt'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) out.push(el);
    });
    return out;
  }
  function unclipReports() {
    rptBoxes().forEach(function (el) {
      el.classList.remove('la-rpt-clip');
      var v = el.querySelector(':scope > .la-rpt-veil');
      if (v && v.parentNode) v.parentNode.removeChild(v);
    });
  }
  function veilHtml(addr) {
    var up = upgradeEligible();
    return '<div class="la-rpt-veil" data-la-veil>' +
      '<h4>' + (up ? '🎫 이 리포트는 1건 이용권으로 열립니다' : '🔒 여기부터는 정회원 리포트입니다') + '</h4>' +
      '<p>' + (up
        ? '지금 보시는 이 물건은 정회원으로 전환하시면 <b>한 달 내내 무제한</b>으로 다시 보실 수 있습니다. 오늘 낸 <b>5,900원은 그대로 인정</b>해 드립니다.'
        : '앞부분 <b>핵심 팩트</b>까지는 그대로 보실 수 있습니다. 아래 <b>실투자금·수익률·권리분석 상세·A4 1장 인쇄</b>는 정회원이나 1건 이용권으로 열립니다.') +
      (addr ? '<br>물건 <b>' + escText(addr) + '</b>' : '') + '</p>' +
      '<div class="la-picks">' +
        (up
          ? '<button type="button" class="la-pick member" data-la="upgrade"><span class="pk-t"><span class="pk-badge">추천</span>정회원 전환 <span style="font-size:12px;font-weight:900;color:#047857">· 5,900원 빼고</span></span>' +
            '<span class="pk-price">13,100<small>원</small></span><span class="pk-s">한 달 무제한 정회원(19,000원) · 이미 낸 5,900원 인정</span></button>'
          : '<button type="button" class="la-pick member" data-la="join"><span class="pk-t"><span class="pk-badge">추천</span>정회원 가입</span>' +
            '<span class="pk-price">19,000<small>원</small></span><span class="pk-s">전 기능 무제한 · 첫 달</span></button>') +
        '<button type="button" class="la-pick single" data-la="single"><span class="pk-t">이 물건 1건만</span>' +
        '<span class="pk-price">5,900<small>원</small></span><span class="pk-s">1회 이용권</span></button>' +
      '</div>' +
      '<div class="la-actions"><button type="button" class="la-btn" data-la="login">🔑 관리자 로그인</button>' +
      '<button type="button" class="la-btn" data-la="pin-top">이 화면 위로 ↑</button></div>' +
      '</div>';
  }
  function clipReports() {
    if (isAuthorized()) { unclipReports(); removeUpgradeCard(); return; }
    /* 1건 이용권으로 열어 본 리포트 아래에 차액 전환(13,100원) 안내 카드를 붙입니다. */
    try { if (upgradeEligible()) mountUpgradeCard(); } catch (e0) { /* 무시 */ }
    rptBoxes().forEach(function (el) {
      if (!el || el.hidden) return;
      var html = String(el.innerHTML || '');
      if (html.length < 4000) return;                 // 짧은 안내·오류 화면은 잠그지 않습니다.
      var addr = '';
      try {
        var a = document.getElementById('heroAddr');
        addr = a ? String(a.value || '').trim() : '';
      } catch (e) { /* 무시 */ }
      if (passAllows(addr)) { unclipReports(); return; }
      if (el.querySelector(':scope > .la-rpt-veil')) { el.classList.add('la-rpt-clip'); return; }
      el.classList.add('la-rpt-clip');
      var wrap = document.createElement('div');
      wrap.innerHTML = veilHtml(addr);
      var veil = wrap.firstChild;
      veil.querySelectorAll('[data-la="pin-top"]').forEach(function (b) {
        b.onclick = function (ev) { ev.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      });
      el.appendChild(veil);
    });
  }
  function watchReports() {
    var boxes = rptBoxes();
    if (!boxes.length) return;
    var t = null;
    function later() { if (t) clearTimeout(t); t = setTimeout(function () { try { clipReports(); } catch (e) { } }, 250); }
    boxes.forEach(function (el) {
      try { new MutationObserver(later).observe(el, { childList: true, subtree: false }); } catch (e) { /* 무시 */ }
    });
    clipReports();
    setInterval(function () { try { clipReports(); } catch (e) { } }, 2500);
  }

  /* ── 이용기간 만료 ─────────────────────────────────────────────── */
  function applyExpire(at) {
    var t = at ? Date.parse(at) : NaN;
    EXP.checked = true;
    if (!isFinite(t)) { EXP.on = false; EXP.at = ''; return EXP; }
    EXP.at = new Date(t).toISOString();
    EXP.on = t <= Date.now();
    lsSet(EXP_KEY, EXP.at);
    lsSet(EXP_ON, EXP.on ? '1' : '0');
    if (EXP.on) { lsDel(MEMBER_KEY); lsDel(OLD_MEMBER_KEY); }
    else if (memberCodeRaw()) persistMember();
    return EXP;
  }
  function checkExpire() {
    loadPass();
    var rc = memberRefCode();
    EXP.code = rc;
    if (!rc) {                         // 만료일을 모르는 수동·레거시 회원 → 기존 동작 유지
      if (lsGet(EXP_ON) === '1') { EXP.on = true; EXP.at = lsGet(EXP_KEY) || ''; EXP.checked = true; }
      return Promise.resolve(EXP);
    }
    return apiJSON('/ref/me?code=' + encodeURIComponent(rc)).then(function (d) {
      if (d && d.ok) applyExpire(d.expireAt);
      try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ }
      return EXP;
    }).catch(function () { return EXP; });   // 서버 확인 실패 → 잠그지 않음(결제한 회원 보호)
  }
  function expireText() { return EXP.at ? String(EXP.at).slice(0, 10).replace(/-/g, '.') : ''; }

  // 화면 오류 기록(검수·장애 확인용) — window.__LLANO_ERRORS 에 쌓입니다.
  try {
    global.__LLANO_ERRORS = global.__LLANO_ERRORS || [];
    global.addEventListener('error', function (e) {
      global.__LLANO_ERRORS.push({ at: new Date().toISOString(), type: 'error', msg: String(e && e.message || ''), src: String(e && e.filename || ''), line: e && e.lineno });
    });
    global.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      global.__LLANO_ERRORS.push({ at: new Date().toISOString(), type: 'rejection', msg: String((r && r.message) || r || '') });
    });
  } catch (e) { /* 무시 */ }

  function lsGet(k) { try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { global.localStorage && global.localStorage.setItem(k, v); } catch (e) { /* 무시 */ } }
  function lsDel(k) { try { global.localStorage && global.localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
  function ssGet(k) { try { return global.sessionStorage ? global.sessionStorage.getItem(k) : null; } catch (e) { return null; } }
  function ssSet(k, v) { try { global.sessionStorage && global.sessionStorage.setItem(k, v); } catch (e) { /* 무시 */ } }
  function ssDel(k) { try { global.sessionStorage && global.sessionStorage.removeItem(k); } catch (e) { /* 무시 */ } }

  function search() { return String((global.location && global.location.search) || ''); }
  function hash() { return String((global.location && global.location.hash) || ''); }

  /* ── 관리자 세션 ──────────────────────────────────────────────────────── */
  function adminToken() { return String(ssGet(SS_TOK) || ''); }
  function adminPinInSession() { return String(ssGet(SS_PIN) || ''); }

  /* 서버로 보내는 관리자 인증 헤더 — 토큰이 있으면 토큰, 없으면(토큰 배포 전) 이 창의 PIN. */
  function adminHeaders(h) {
    h = h || {};
    var t = adminToken();
    if (t) h['X-Admin-Token'] = t;
    var p = adminPinInSession();
    if (p) h['X-Admin-Pin'] = p;
    return h;
  }
  function openAdminSession(tok, pin) {
    if (tok != null) { if (tok) ssSet(SS_TOK, tok); else ssDel(SS_TOK); }
    if (pin != null) { if (pin) ssSet(SS_PIN, pin); else ssDel(SS_PIN); }
    ssSet(SS_AUTH, '1');
  }
  function clearAdminSession() {
    ssDel(SS_AUTH); ssDel(SS_TOK); ssDel(SS_PIN);
  }

  /* 무단 관리자 접속 시도 — 서버(/ceo/security-alerts)에 남깁니다. 화면 동작은 막지 않습니다. */
  var ALERT_SENT = {};
  function reportIntrusion(kind, extra) {
    try {
      var key = String(kind) + '|' + Math.floor(Date.now() / 60000);
      if (ALERT_SENT[key]) return;
      ALERT_SENT[key] = 1;
      var body = {
        kind: String(kind || 'unknown'), site: SITE,
        at: new Date().toISOString(),
        page: String((global.location && global.location.pathname) || '').slice(0, 120),
        query: search().slice(0, 160),
        referrer: String((document && document.referrer) || '').slice(0, 160),
        ua: String((global.navigator && global.navigator.userAgent) || '').slice(0, 200)
      };
      if (extra) { Object.keys(extra).forEach(function (k) { body[k] = extra[k]; }); }
      apiJSON('/ceo/security-alerts', { method: 'POST', body: body }).catch(function () { /* 기록 실패는 무시 */ });
    } catch (e) { /* 무시 */ }
  }

  /* 관리자 판정 — 서버에서 확인한 이 창의 세션(또는 관제실이 넘긴 토큰)만 인정합니다.
     주소(?admin=1 · #admin)나 localStorage 값만으로는 열리지 않습니다. */
  function isAdmin() {
    return ssGet(SS_AUTH) === '1';
  }

  /* PIN 을 서버에서 확인합니다. → {ok, token, pin, reason}
     · 새 어드민 세션 API(POST /ceo/session)가 있으면 토큰을 받아 씁니다.
     · 아직 없으면(404) 지금 쓰는 PIN 확인 경로(/coupon/list · X-Admin-Pin)로 대조합니다. */
  function verifyPinServer(pin) {
    var p = String(pin == null ? '' : pin).trim();
    if (!p) return Promise.resolve({ ok: false, reason: 'empty' });
    return apiJSON('/ceo/session', { method: 'POST', body: { pin: p, site: SITE } }).then(function (d) {
      if (d && d.ok && d.token) return { ok: true, token: String(d.token), pin: '' };
      if (d && (d.__status === 401 || d.__status === 403 || d.error === 'ADMIN_PIN')) return { ok: false, reason: 'pin' };
      if (d && d.__status && d.__status !== 404 && d.__status !== 405) return { ok: false, reason: 'pin' };
      /* 아직 세션 API 가 없는 서버 — 기존 PIN 확인 경로 */
      return apiJSON('/coupon/list?limit=1', { headers: { 'X-Admin-Pin': p } }).then(function (r) {
        if (r && r.ok) return { ok: true, token: '', pin: p };
        if (r && (r.__status === 401 || r.__status === 403 || r.error === 'ADMIN_PIN')) return { ok: false, reason: 'pin' };
        return { ok: false, reason: 'net' };
      }, function () { return { ok: false, reason: 'net' }; });
    }, function () { return { ok: false, reason: 'net' }; });
  }

  /* PIN 로그인 — 화면(관리자 데스크 포함)이 함께 쓰는 한 곳.
     성공하면 그 창이 닫힐 때까지 관리자로 유지됩니다. */
  function loginPin(pin) {
    return verifyPinServer(pin).then(function (r) {
      if (!r.ok) {
        if (r.reason === 'pin') reportIntrusion('admin_wrong_pin', { site: SITE });
        return r;
      }
      openAdminSession(r.token, r.pin);
      try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ }
      try { document.dispatchEvent(new CustomEvent('llano:auth', { detail: { admin: true } })); } catch (e2) { /* 무시 */ }
      return r;
    });
  }

  /* 관제실이 넘긴 토큰(#admin_tok=…) — 주소창에서 즉시 지우고 서버에 확인합니다. */
  function takeTokenFromHash() {
    var m = /(?:^#|&)admin_tok=([A-Za-z0-9._~\-]{6,300})/.exec(hash());
    if (!m) return false;
    var tok = m[1];
    try {
      if (global.history && global.history.replaceState) {
        var rest = hash().replace(/(^#|&)admin_tok=[^&]*/, function (all, lead) { return lead === '#' ? '#' : ''; });
        if (rest === '#') rest = '';
        global.history.replaceState(null, '', global.location.pathname + search() + rest);
      }
    } catch (e) { /* 무시 */ }
    /* 확인 전에는 관리자로 열지 않습니다(위조 토큰으로 화면이 열리지 않게). */
    apiJSON('/ceo/session?token=' + encodeURIComponent(tok), { headers: { 'X-Admin-Token': tok } })
      .then(function (d) {
        if (d && d.ok) {
          openAdminSession(tok, '');
          try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ }
          try { document.dispatchEvent(new CustomEvent('llano:auth', { detail: { admin: true, token: true } })); } catch (e2) { /* 무시 */ }
          return;
        }
        if (d && (d.__status === 401 || d.__status === 403 || d.__status === 404)) {
          reportIntrusion('admin_bad_token', { site: SITE });
        }
      }, function () { /* 연결 실패 → 열지 않음 */ });
    return true;
  }

  /* 예전 방식(localStorage.llano_admin='1')으로 계속 열려 있던 브라우저 정리 + 기록 */
  function purgeLegacyAdmin() {
    try {
      if (lsGet(LEGACY_ADMIN_KEY) === '1') {
        lsDel(LEGACY_ADMIN_KEY);
        reportIntrusion('admin_legacy_flag', { site: SITE });
      }
    } catch (e) { /* 무시 */ }
    try { lsDel('llano_admin_pin_v1'); } catch (e2) { /* 무시 */ }
  }

  function isMember() {
    if (EXP.on) return false;          // 이용기간 만료 → 정회원 잠금 해제하지 않음
    if (lsGet(MEMBER_KEY) === '1' || lsGet(OLD_MEMBER_KEY) === '1') return true;
    if (/[?&]member=1(&|$)/.test(search())) {
      persistMember();
      return true;
    }
    return false;
  }

  function persistMember() {
    lsSet(MEMBER_KEY, '1');
    lsSet(OLD_MEMBER_KEY, '1');
  }
  function logoutAdmin() {
    clearAdminSession();
  }
  function logoutMember() {
    lsDel(MEMBER_KEY);
    lsDel(OLD_MEMBER_KEY);
  }

  function isAuthorized() { return isAdmin() || isMember(); }
  function stateLabel() {
    if (EXP.on) return { cls: 'expired', icon: '⏳', text: '이용기간 만료' };
    if (isAdmin()) return { cls: 'admin', icon: '', text: '관리자' };
    if (isMember()) return { cls: 'member', icon: '💎', text: '정회원' };
    try {
      var cpn = global.LLANO_COUPON && global.LLANO_COUPON.state && global.LLANO_COUPON.state();
      if (cpn && cpn.code) return { cls: 'coupon', icon: '🎁', text: cpn.used ? '쿠폰 사용' : '쿠폰 적용' };
    } catch (e0) { /* 무시 */ }
    if (PASS.code && (!PASS.used || passAllows(''))) return { cls: 'single', icon: '🎫', text: '1건 이용권' };
    return { cls: 'guest', icon: '🔒', text: '비회원 · 보기 전용' };
  }

  /* ---------------------------------------------------------------- 스타일 */
  function css() {
    if (document.getElementById('la-style')) return;
    var st = document.createElement('style');
    st.id = 'la-style';
    st.textContent = [
      /* 권한 칩 */
      '.la-slot{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin-right:6px}',
      '.la-chip{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;font-size:12.5px;font-weight:800;letter-spacing:-.01em;white-space:nowrap;border:1.5px solid transparent}',
      '.la-chip.guest{background:#FEF2F2;color:#B91C1C;border-color:#FECACA}',
      '.la-chip.member{background:#F0FDF4;color:#047857;border-color:#A7F3D0}',
      '.la-chip.admin{background:transparent;color:#475569;border-color:transparent;font-weight:700;font-size:12px;padding:2px 2px;letter-spacing:-.01em;text-decoration:underline;text-underline-offset:3px;min-height:0;height:auto}',
      '.la-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 11px;border-radius:10px;border:1.5px solid #CBD5E1;background:#fff;color:#1E293B;font-size:12.5px;font-weight:800;cursor:pointer;white-space:nowrap;text-decoration:none}',
      '.la-btn:hover{background:#F0FDF4;border-color:#6EE7B7;color:#047857}',
      '.la-btn.join{background:#047857;border-color:#047857;color:#fff}',
      '.la-btn.join:hover{background:#065F46;color:#fff}',
      '.la-btn b{font-weight:900}',
      '.la-guestlink{display:inline-flex;align-items:center;font-size:12px;font-weight:800;color:#475569;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:2px;white-space:nowrap}',
      '.la-guestlink:hover{color:#047857}',
      /* 비회원 안내 띠 */
      '.la-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#FFF7ED;border:1.5px solid #FED7AA;border-left:5px solid #EA580C;border-radius:12px;padding:10px 14px;margin:0 0 14px;color:#9A3412;font-size:13px;font-weight:700;line-height:1.6}',
      '.la-strip b{color:#7C2D12;font-weight:900}',
      '.la-strip .la-strip-b{margin-left:auto;background:#EA580C;color:#fff;border:none;border-radius:9px;padding:7px 12px;font-size:12.5px;font-weight:800;cursor:pointer;text-decoration:none;white-space:nowrap}',
      /* 2026-12-10 — 1건 이용권 → 정회원 전환(차액 13,100원) 안내 */
      '.la-strip.la-up{display:block;background:linear-gradient(135deg,#ECFDF5,#FFFFFF 72%);border-color:#6EE7B7;border-left-color:#047857;color:#065F46}',
      '.la-strip.la-up .la-up-t{display:block;font-size:14px;font-weight:900;line-height:1.55;letter-spacing:-.02em;color:#064E3B}',
      '.la-strip.la-up .la-up-t b{color:#047857;font-weight:900}',
      '.la-strip.la-up .la-up-s{display:block;font-size:12px;font-weight:800;color:#0F766E;margin-top:4px;line-height:1.6}',
      '.la-strip.la-up .la-up-s b{color:#065F46}',
      '.la-strip.la-up .la-up-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}',
      '.la-strip.la-up .la-strip-b{margin-left:0;padding:9px 14px;font-size:13px}',
      '.la-strip.la-up .la-up-b{background:#047857;font-size:13.5px!important}',
      '.la-upcard{max-width:1180px;margin:14px auto 0;background:linear-gradient(135deg,#065F46,#047857 60%,#0B2239);border-radius:16px;padding:18px 20px;color:#fff;box-shadow:0 20px 44px -30px rgba(6,78,59,.95)}',      '.la-upcard-in{display:block}',
      '.la-upcard-tag{display:inline-block;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.32);border-radius:999px;padding:4px 11px;font-size:11.5px;font-weight:900;letter-spacing:-.01em}',
      '.la-upcard h4{margin:9px 0 6px;font-size:19px;font-weight:900;color:#fff;line-height:1.42;letter-spacing:-.03em}',
      '.la-upcard h4 b{color:#FDE68A;font-weight:900}',
      '.la-upcard p{margin:0 0 12px;font-size:12.5px;font-weight:700;color:#D1FAE5;line-height:1.65}',
      '.la-upcard p b{color:#fff}',
      '.la-upcard-act{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '.la-upcard-b{border:0;border-radius:12px;background:#FDE68A;color:#7C2D12;padding:13px 20px;font-family:inherit;font-size:14.5px;font-weight:900;letter-spacing:-.02em;cursor:pointer;box-shadow:0 12px 26px -18px rgba(0,0,0,.8)}',
      '.la-upcard-b:hover{background:#FCD34D}',
      '.la-upcard-n{font-size:11.5px;font-weight:800;color:#BBF7D0;line-height:1.55}',
      '.la-upcard-n b{color:#fff}',
      /* 화면 맨 위 전환 띠 */
      '#laUpTop{background:linear-gradient(90deg,#064E3B,#047857 55%,#0F766E);color:#fff;box-shadow:0 8px 22px -16px rgba(6,78,59,.9);position:relative;z-index:60}',
      '#laUpTop .la-uptop-in{max-width:1200px;margin:0 auto;padding:9px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '#laUpTop .la-uptop-t{font-size:13px;font-weight:800;letter-spacing:-.02em;line-height:1.5;color:#ECFDF5}',
      '#laUpTop .la-uptop-t b{color:#FDE68A;font-weight:900}',
      '#laUpTop .la-uptop-b{margin-left:auto;border:0;border-radius:10px;background:#FDE68A;color:#7C2D12;padding:9px 15px;font-family:inherit;font-size:13px;font-weight:900;letter-spacing:-.02em;cursor:pointer;white-space:nowrap}',
      '#laUpTop .la-uptop-b:hover{background:#FCD34D}',
      '#laUpTop .la-uptop-x{border:1px solid rgba(255,255,255,.45);background:transparent;color:#fff;border-radius:8px;width:26px;height:26px;font-size:12px;font-weight:900;cursor:pointer;line-height:1;flex:0 0 auto}',
      '@media(max-width:760px){#laUpTop .la-uptop-in{padding:8px 12px;gap:8px}#laUpTop .la-uptop-t{font-size:12px;flex:1 1 100%}#laUpTop .la-uptop-b{margin-left:0;flex:1 1 auto;text-align:center;padding:9px 10px;font-size:12.5px}}',
      '@media(max-width:560px){.la-upcard{margin:12px 10px 0;padding:16px 15px}.la-upcard h4{font-size:16.5px}.la-upcard-b{width:100%;padding:14px 12px;font-size:14px}.la-upcard-n{font-size:11px}}',
      /* 모달 */
      '.la-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:9000;display:grid;place-items:center;padding:18px}',
      '.la-modal{width:min(520px,96vw);background:#fff;border-radius:18px;border:1.5px solid #A7F3D0;box-shadow:0 30px 70px -30px rgba(15,23,42,.75);overflow:hidden}',
      '.la-modal-h{background:linear-gradient(135deg,#047857,#065F46);color:#fff;padding:18px 20px;font-size:17px;font-weight:900;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}',
      '.la-modal-b{padding:18px 20px 20px;color:#1E293B;font-size:13.5px;line-height:1.75}',
      '.la-modal-b ul{margin:8px 0 12px;padding-left:18px}',
      '.la-modal-b li{margin:3px 0}',
      '.la-price{background:#F0FDF4;border:1.5px solid #A7F3D0;border-radius:12px;padding:12px 14px;font-weight:800;color:#065F46;font-size:13.5px;line-height:1.7}',
      '.la-price b{font-size:18px;font-weight:900;color:#047857}',
      '.la-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
      '.la-actions .la-btn{padding:10px 14px;font-size:13px}',
      '.la-note{font-size:12px;color:#64748B;margin-top:10px}',
      '.la-chip.single{background:#ECFDF5;color:#047857;border-color:#A7F3D0}',
      '.la-chip.coupon{background:#FFFBEB;color:#92400E;border-color:#F3D27A}',
      '.la-chip.expired{background:#FFF7ED;color:#B45309;border-color:#FED7AA}',
      /* 2026-12-10 — 잠금 창 상품 2개: 정회원 / 1건 열기 (금액 크게·진하게) */
      '.la-picks{display:grid;gap:10px;margin:12px 0 4px}',
      '.la-pick{display:flex;position:relative;flex-direction:column;width:100%;text-align:left;cursor:pointer;font-family:inherit;border:2px solid #CBD5E1;border-radius:14px;background:#fff;padding:14px 16px;transition:.15s}',
      '.la-pick:hover{border-color:#047857;box-shadow:0 10px 24px -18px rgba(4,120,87,.9)}',
      '.la-pick .pk-t{display:block;font-size:15px;font-weight:900;color:#0F172A;letter-spacing:-.03em;line-height:1.35;padding-right:38px}',
      '.la-pick .pk-s{display:block;font-size:12px;font-weight:800;color:#475569;margin-top:4px;line-height:1.5}',
      '.la-pick .pk-price{display:block;font-size:26px;font-weight:900;letter-spacing:-.05em;line-height:1.05;margin-top:6px;font-variant-numeric:tabular-nums;color:#065F46}',
      '.la-pick .pk-price small{font-size:15px;font-weight:900;margin-left:2px;letter-spacing:0;color:#065F46}',
      '.la-pick .pk-badge{display:inline-flex;align-items:center;background:#065F46;color:#fff;border-radius:999px;font-size:11px;font-weight:900;padding:3px 8px;letter-spacing:-.01em;white-space:nowrap;margin-right:6px}',
      '.la-pick.member{border-color:#065F46;background:linear-gradient(135deg,#ECFDF5,#FFFFFF 70%)}',
      '.la-pick.member .pk-price{color:#065F46;font-size:28px}',
      '.la-pick.single .pk-price{color:#0B2239;font-size:26px}',
      '.la-pick .pk-go{position:absolute;right:14px;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:999px;display:grid;place-items:center;background:#065F46;color:#fff;font-size:16px;font-weight:900}',
      '.la-pick.single .pk-go{background:#0B2239}',
      '.la-exp{background:#FFF7ED;border:1.5px solid #FED7AA;border-radius:12px;padding:12px 14px;margin:10px 0 0;color:#9A3412;font-weight:800;font-size:13px;line-height:1.6}',
      '.la-exp b{color:#7C2D12;font-weight:900}',
      '.la-total{display:flex;align-items:baseline;justify-content:space-between;gap:10px;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:12px;padding:12px 14px;margin:10px 0 0}',
      '.la-total span{font-size:12.5px;font-weight:900;color:#334155}',
      '.la-total b{font-size:30px;font-weight:900;color:#065F46;letter-spacing:-.05em;font-variant-numeric:tabular-nums}',
      '.la-total b small{font-size:15px;font-weight:900;margin-left:2px}',
      '.la-bank{margin-top:10px;background:#EFF6FF;border:1.5px solid #BFDBFE;border-radius:12px;padding:11px 13px;font-size:13px;font-weight:800;color:#1E3A8A;line-height:1.65}',
      '.la-bank b{font-size:14.5px;font-weight:900;color:#1E40AF;letter-spacing:-.01em}',
      '.la-rc{background:#0B2239;color:#fff;border-radius:12px;padding:12px 14px;margin:10px 0 0}',
      '.la-rc span{display:block;font-size:11px;font-weight:900;letter-spacing:.08em;color:#A7F3D0}',
      '.la-rc b{display:block;font-size:19px;font-weight:900;letter-spacing:.02em;margin-top:3px}',
      '.la-field{display:block;margin-top:10px}',
      '.la-field span{display:block;font-size:12px;font-weight:900;color:#334155;margin-bottom:5px}',
      '.la-field input{width:100%;box-sizing:border-box;padding:11px 13px;border:1.5px solid #CBD5E1;border-radius:11px;font-size:15px;font-weight:800;color:#0F172A;font-family:inherit}',
      '.la-field input:focus{outline:none;border-color:#047857;box-shadow:0 0 0 3px rgba(4,120,87,.14)}',
      /* 2026-12-10 — 메인 검색 결과는 앞부분(핵심 팩트)만 보여 주고 아래는 정회원 잠금 */
      '#heroRpt.la-rpt-clip{position:relative;max-height:2100px;overflow:hidden}',
      '#heroRpt.la-rpt-clip:after{content:"";position:absolute;left:0;right:0;bottom:0;height:300px;pointer-events:none;',
      '  background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.96) 62%,#fff 100%)}',
      '.la-rpt-veil{position:absolute;left:12px;right:12px;bottom:14px;z-index:5;background:#fff;border:2px solid #065F46;',
      '  border-radius:16px;box-shadow:0 26px 60px -34px rgba(15,23,42,.65);padding:16px 18px;text-align:left}',
      '.la-rpt-veil h4{margin:0 0 4px;font-size:16px;font-weight:900;color:#0F172A;letter-spacing:-.03em}',
      '.la-rpt-veil p{margin:0 0 10px;font-size:12.5px;font-weight:800;color:#475569;line-height:1.55}',
      '.la-rpt-veil .la-picks{grid-template-columns:1fr 1fr;margin:0 0 8px}',
      '.la-rpt-veil .la-pick{padding:11px 12px}',
      '.la-rpt-veil .pk-price{font-size:24px;margin-top:3px}',
      '.la-rpt-veil .pk-t{font-size:12.5px;padding-right:0}',
      '.la-rpt-veil .pk-s{font-size:11px}',
      '.la-rpt-veil .pk-go{display:none}',
      '.la-rpt-veil .la-actions{margin-top:4px}',
      '@media(max-width:560px){#heroRpt.la-rpt-clip{max-height:1600px}.la-rpt-veil .la-picks{grid-template-columns:1fr}}',
      '.la-pin{display:flex;gap:8px;margin-top:12px}',
      '.la-pin input{flex:1;padding:11px 13px;border:1.5px solid #CBD5E1;border-radius:11px;font-size:16px;font-weight:800;letter-spacing:.28em;text-align:center;color:#0F172A}',
      '.la-err{color:#B91C1C;font-size:12.5px;font-weight:800;margin-top:8px;min-height:16px}',
      '.la-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#047857;color:#fff;padding:12px 18px;border-radius:12px;font-size:13.5px;font-weight:800;z-index:9500;box-shadow:0 18px 40px -20px rgba(29,78,216,.9)}',
      /* index.html 섹션 제목 → 툴 헤더 박스 */
      '.sec-head{max-width:none!important;background:linear-gradient(135deg,#F0FDF4 0%,#FFFFFF 72%);border:1.5px solid #A7F3D0;border-left:5px solid #047857;border-radius:16px;padding:20px 24px;box-shadow:0 14px 34px -28px rgba(29,78,216,.7);margin-bottom:26px}',
      '.sec-head h2{color:#0F172A!important;margin-top:8px}',
      '.sec-head p{color:#334155}',
      '.sec-head .tag{display:inline-flex;align-items:center;background:#ECFDF5!important;color:#065F46!important;border:1px solid #A7F3D0!important;font-weight:900}',
      /* index.html 섹터 상단 대표 제목 — 같은 톤의 툴 헤더 박스 */
      '.ph-head{background:linear-gradient(135deg,#F0FDF4 0%,#FFFFFF 72%)!important;border:1.5px solid #A7F3D0!important;border-left:5px solid #047857!important;border-radius:16px!important;padding:18px 22px!important;box-shadow:0 16px 36px -32px rgba(29,78,216,.9);align-items:center!important}',
      '.ph-head h1{color:#0F172A!important}',
      '.ph-eyebrow{color:#065F46!important;font-weight:900!important}',
      '@media print{.la-slot,.la-strip,.la-mask,.la-toast{display:none!important}}',
      /* 상단 툴바 한 줄 유지 (2026-12-01) */
      '#publicTopbar .wrap{flex-wrap:nowrap!important;gap:10px!important;align-items:center!important}',
      '#publicTopbar .topnav{min-width:0;overflow:hidden}',
      '#publicTopbar .cta-group{display:flex!important;flex:0 0 auto;gap:6px!important;align-items:center!important}',
      '.la-slot{display:inline-flex!important;flex:0 0 auto;align-items:center;gap:4px!important;margin-right:2px!important}',
      '.la-chip{white-space:nowrap!important}',
      /* 비회원 안내 띠는 검색창과 같은 줄에 끼지 않게 자기 줄을 씁니다 */
      '[data-la-strip]{flex:0 0 100%!important;width:100%!important;box-sizing:border-box!important;margin:0 0 14px 0!important}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------------------------------------------------------- 토스트 */
  var toastTimer = null;
  function toast(msg) {
    var el = document.querySelector('.la-toast');
    if (!el) { el = document.createElement('div'); el.className = 'la-toast'; document.body.appendChild(el); }
    el.textContent = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ---------------------------------------------------------------- 권한 배지 */
  function joinHref() {
    var onIndex = !!document.querySelector('#publicTopbar');
    return onIndex ? '#apply' : './index.html#apply';
  }

  function slotHtml() {
    var s = stateLabel();
    // 2026-12-08 — 상단 '정회원' 버튼은 하나만: 비회원일 때는 헤더 오른쪽 [정회원] CTA 하나만 두고,
    //                  로그인한 경우에는 상태 배지 하나만 보입니다(중복 버튼 제거).
    if (s.cls === 'expired') {
      return '<span class="la-slot" data-la-slot><span class="la-chip expired">' + s.icon + ' ' + s.text + '</span>' +
        '<button type="button" class="la-btn" data-la="renew" style="background:#B45309;border-color:#B45309;color:#fff">재결제 · 연장</button></span>';
    }
    if (s.cls === 'coupon') {
      return '<span class="la-slot" data-la-slot><span class="la-chip coupon">' + s.icon + ' ' + s.text + '</span>' +
        '<a class="la-btn" href="' + joinHref() + '" data-la="join">정회원 가입</a></span>';
    }
    if (s.cls === 'single' || (s.cls === 'guest' && upgradeEligible())) {
      return '<span class="la-slot" data-la-slot><span class="la-chip single">🎫 1건 이용권</span>' +
        '<button type="button" class="la-btn" data-la="upgrade" style="background:#065F46;border-color:#065F46;color:#fff" title="1건 이용권 5,900원을 인정하고 13,100원만 더 받고 정회원으로 전환">💎 13,100원 전환</button></span>';
    }
    if (s.cls === 'guest') {
      return '<span class="la-slot" data-la-slot><span class="la-guestlink" data-la="login" role="button" tabindex="0" title="관리자 PIN으로 로그인">로그인</span></span>';
    }
    var h = '<span class="la-slot" data-la-slot>' +
      '<span class="la-chip ' + s.cls + '">' + s.icon + ' ' + s.text + '</span>';
    if (s.cls === 'member') {
      h += '<button type="button" class="la-btn" data-la="logout">로그아웃</button>';
    } else {
      h += '<button type="button" class="la-btn" data-la="logout" style="background:transparent;border:0;color:#64748B;font-size:12px;font-weight:700;padding:4px 6px;text-decoration:underline;text-underline-offset:3px;box-shadow:none">로그아웃</button>';
    }
    return h + '</span>';
  }

  function mountSlot() {
    var host = document.querySelector('[data-auth-slot]') || document.querySelector('#publicTopbar .cta-group') ||
      document.querySelector('.topbar-actions') || document.querySelector('.topbar .wrap');
    try { document.body.setAttribute('data-auth', stateLabel().cls); } catch (e) { }
    if (!host) return;
    var old = document.querySelectorAll('[data-la-slot]');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    var tmp = document.createElement('span');
    tmp.innerHTML = slotHtml();
    var node = tmp.firstChild;
    host.insertBefore(node, host.firstChild);
  }

  function renderSlot() {
    mountSlot();
    document.querySelectorAll('[data-la="login"], #adminLink').forEach(function (b) {
      b.onclick = function (e) {
        if (b.id === 'adminLink' && isAdmin()) return;
        e.preventDefault();
        openPin();
      };
    });
    document.querySelectorAll('[data-la="join"]').forEach(function (b) {
      b.onclick = function (e) {
        var href = b.getAttribute('href') || joinHref();
        if (href.charAt(0) === '#') {
          e.preventDefault();
          var t = document.querySelector('#apply');
          closeModal();
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
    });
    document.querySelectorAll('[data-la="logout"]').forEach(function (b) {
      b.onclick = function (e) {
        e.preventDefault();
        logoutAdmin(); logoutMember();
        EXP.on = false; lsSet(EXP_ON, '0');
        renderSlot(); paintStrips();
        toast('로그아웃했습니다 · 비회원 보기 전용으로 돌아갑니다');
      };
    });
  }

  /* ---------------------------------------------------------------- 안내 띠 */
  function upgradeStripHtml() {
    return '<div class="la-strip la-up" data-la-strip data-la-up="1">' +
      '<span class="la-up-t">🎫 오늘 낸 <b>5,900원 빼고 13,100원만</b> 더 내시면 한 달 무제한 정회원(19,000원)으로 바로 전환해 드려요!</span>' +
      '<span class="la-up-s">1건 이용권 <b>' + escText(PASS.code) + '</b> 보유 — 그 5,900원을 그대로 인정해 드립니다.</span>' +
      '<span class="la-up-act">' +
      '<button type="button" class="la-strip-b la-up-b" data-la="upgrade">💎 13,100원만 더 내고 정회원 전환</button>' +
      '<button type="button" class="la-strip-b" style="background:#0B2239" data-la="single">🎫 다른 물건 1건 (' + SINGLE_PRICE + ')</button>' +
      '</span></div>';
  }
  function stripHtml() {
    if (EXP.on) {
      return '<div class="la-strip" data-la-strip style="background:#FFF7ED;border-color:#FED7AA;border-left-color:#B45309;color:#7C2D12">' +
        '⏳ <b>정회원 이용기간이 만료되었습니다' + (expireText() ? ' (' + expireText() + ')' : '') + '</b> — 잠금 기능은 재결제·연장 후 다시 열립니다. ' +
        '<a class="la-strip-b" href="' + joinHref() + '" data-la="renew" style="background:#B45309">💳 재결제 (첫 달 ' + JOIN_PRICE + ')</a>' +
        '<button type="button" class="la-strip-b" style="background:#0B2239" data-la="single">🎫 이 물건 1건 (' + SINGLE_PRICE + ')</button></div>';
    }
    if (upgradeEligible()) return upgradeStripHtml();
    return '<div class="la-strip" data-la-strip>🔒 <b>직접 주소 조회·정밀 분석·1장 인쇄는 정회원/관리자 전용</b>입니다. ' +
      '추천 물건과 화면은 그대로 보실 수 있습니다.' +
      '<a class="la-strip-b" href="' + joinHref() + '" data-la="join">💎 정회원 가입 (월 ' + JOIN_PRICE + ')</a>' +
      '<button type="button" class="la-strip-b" style="background:#0B2239" data-la="single">🎫 이 물건 1건 (' + SINGLE_PRICE + ')</button>' +
      '<button type="button" class="la-strip-b" style="background:#047857" data-la="login">🔑 관리자 로그인</button></div>';
  }


  // 주소 입력칸이 있는 섹션·블록마다 안내 띠를 붙입니다(비회원일 때만).
  var STRIP_HOSTS = ['#hubGo', '#dSheetAddr', '#pfGo', '#blLookup', '#f1Run', '#obGo', '#c5Addr'];
  function paintStrips() {
    var guest = !isAuthorized();
    /* 1건 이용권 보유자에게는 섹션마다 띠를 붙이지 않고, 화면 맨 위 전환 띠 하나만 씁니다. */
    var up = guest && !EXP.on && upgradeEligible();
    try { mountUpTop(); } catch (e0) { /* 무시 */ }
    STRIP_HOSTS.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      var host = el.closest('section') || el.closest('.card') || el.parentNode;
      if (!host) return;
      if (host.querySelector('.ah-bar')) return;   // 분석기의 주소 바가 자체 안내를 그립니다.
      var have = host.querySelector('[data-la-strip]');
      if (!guest || up) { if (have) have.parentNode.removeChild(have); return; }
      if (have) return;
      var box = document.createElement('div');
      box.innerHTML = stripHtml();
      host.insertBefore(box.firstChild, host.firstChild);
    });
    // analyzer 의 주소 바(hub)는 자체 안내를 그립니다.
    document.querySelectorAll('[data-la-strip] [data-la="login"]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); openPin(); }; });
    document.querySelectorAll('[data-la-strip] [data-la="upgrade"]').forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); openUpgrade(); };
    });
    document.querySelectorAll('[data-la-strip] [data-la="join"]').forEach(function (b) {
      b.onclick = function (e) {
        var href = b.getAttribute('href') || joinHref();
        if (href.charAt(0) === '#') {
          e.preventDefault();
          var t = document.querySelector('#apply');
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
    });
  }

  /* ---------------------------------------------------------------- 모달 */
  function closeModal() {
    var m = document.querySelector('.la-mask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function openModal(html) {
    closeModal();
    var mask = document.createElement('div');
    mask.className = 'la-mask';
    mask.innerHTML = html;
    mask.addEventListener('click', function (e) { if (e.target === mask) closeModal(); });
    document.body.appendChild(mask);
    document.querySelectorAll('.la-mask [data-la="close"]').forEach(function (b) { b.onclick = closeModal; });
    document.querySelectorAll('.la-mask [data-la="login"]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); openPin(); }; });
    document.querySelectorAll('.la-mask [data-la="join"]').forEach(function (b) {
      b.onclick = function (e) {
        var href = b.getAttribute('href') || joinHref();
        if (href.charAt(0) === '#') {
          e.preventDefault();
          var t = document.querySelector('#apply');
          closeModal();
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          closeModal();
        }
      };
    });
    return mask;
  }

  // 회원 전용 기능을 실행하려 할 때 — API 호출 전에 여기서 멈춥니다.
  function gate(feature, addr) {
    if (isAuthorized()) return true;
    /* LLANO X4 — 비회원에게 30% 맛보기(블러 잠금)를 보여 주려면 계산 실행은 허용하고 결과만 잠급니다. */
    if (global.LLANO_X4_GATE && global.LLANO_X4_GATE(feature)) return true;
    if (EXP.on) { openRenew(feature, addr); return false; }
    openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="정회원 전용 기능">' +
      '<div class="la-modal-h">🔒 정회원 전용 기능입니다</div>' +
      '<div class="la-modal-b">' +
      '<div><b>' + (feature ? escText(feature) : '주소 조회·정밀 분석') + '</b>은(는) 정회원과 관리자만 실행할 수 있습니다. 아래 둘 중 하나를 고르세요.</div>' +
      '<div class="la-picks">' +
        '<button type="button" class="la-pick member" data-la="join">' +
          '<span class="pk-t"><span class="pk-badge">추천</span>① 정회원 가입 <span style="font-size:12px;font-weight:900;color:#047857">· 전 기능 무제한</span></span>' +
          '<span class="pk-price">19,000<small>원</small></span>' +
          '<span class="pk-s">첫 달 19,000원 · 정가 월 ' + LIST_PRICE + ' — 주소 조회·5종 계산·A4 인쇄·계약서 체크까지 모두 열립니다</span>' +
          '<span class="pk-go">›</span>' +
        '</button>' +
        '<button type="button" class="la-pick single" data-la="single">' +
          '<span class="pk-t">② 이 물건 1건만 열기 <span style="font-size:12px;font-weight:900;color:#334155">· 단건 이용</span></span>' +
          '<span class="pk-price">5,900<small>원</small></span>' +
          '<span class="pk-s">이 1건만 1회 이용권으로 열립니다 · 다른 물건은 정회원 가입</span>' +
          '<span class="pk-go">›</span>' +
        '</button>' +
      '</div>' +
      '<ul style="margin:12px 0 0;padding-left:18px;font-size:12.5px;color:#475569">' +
      '<li>✅ <b>비회원 공개</b> — 주소 검색 + 기본 시세(1단계)까지, 4가지 맞춤 목차·추천 물건</li>' +
      '<li>🔒 <b>정회원</b> — 정밀 수익률·권리분석, A4 1장 리포트 인쇄·PDF, 정밀 5종 계산, 계약서·건축물대장 체크, 다중 지번 합산표</li>' +
      '</ul>' +
      '<div class="la-actions" style="margin-top:12px">' +
      '<button type="button" class="la-btn" data-la="login">🔑 관리자 로그인</button>' +
      '<button type="button" class="la-btn" data-la="close">둘러보기 계속</button>' +
      '</div>' +
      '<div class="la-note">※ 결제창에서 <b>신용·체크카드 / 무통장 입금 / 전화 가입</b> 중 하나를 고르시면 됩니다. 결제 확인 후 정회원 기능이 열립니다.</div>' +
      '</div></div>'
    );
    return false;
  }

  /* ── 이용기간 만료 안내 · 재결제/연장 ─────────────────────────── */
  function openRenew(feature, addr) {
    openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="정회원 이용기간 만료">' +
      '<div class="la-modal-h" style="background:linear-gradient(135deg,#B45309,#7C2D12)">⏳ 정회원 이용기간이 만료되었습니다</div>' +
      '<div class="la-modal-b">' +
      '<div>' + (expireText() ? '만료일 <b>' + escText(expireText()) + '</b> — ' : '') +
      '<b>' + (feature ? escText(feature) : '정회원 기능') + '</b>은(는) 이용기간이 지나 잠겼습니다. 재결제하거나 지인 초대(+10일)로 늘리면 바로 다시 열립니다.</div>' +
      '<div class="la-picks">' +
        '<button type="button" class="la-pick member" data-la="renew" data-la-pay="1">' +
          '<span class="pk-t"><span class="pk-badge">재결제</span>정회원 다시 열기 <span style="font-size:12px;font-weight:900;color:#047857">· 전 기능 무제한</span></span>' +
          '<span class="pk-price">19,000<small>원</small></span>' +
          '<span class="pk-s">첫 달 19,000원 · 정가 월 ' + LIST_PRICE + ' — 입금 확인 즉시 잠금이 풀립니다</span>' +
          '<span class="pk-go">›</span>' +
        '</button>' +
        '<button type="button" class="la-pick single" data-la="single">' +
          '<span class="pk-t">② 이 물건 1건만 열기 <span style="font-size:12px;font-weight:900;color:#334155">· 단건 이용</span></span>' +
          '<span class="pk-price">5,900<small>원</small></span>' +
          '<span class="pk-s">지금 보려는 1건만 1회 이용권으로 열기</span>' +
          '<span class="pk-go">›</span>' +
        '</button>' +
      '</div>' +
      '<div class="la-exp">🎁 <b>지인 초대 +10일</b> — 정회원이 지인을 초대해 그분이 결제하면 이용기간이 10일 늘어납니다. 아래 [지인 초대] 버튼에서 내 링크를 복사하세요.</div>' +
      '<div class="la-actions" style="margin-top:12px">' +
      '<button type="button" class="la-btn" data-la="invite">🎁 지인 초대</button>' +
      '<button type="button" class="la-btn" data-la="login">🔑 관리자 로그인</button>' +
      '<button type="button" class="la-btn" data-la="close">닫기</button>' +
      '</div>' +
      '</div></div>'
    );
  }

  /* ── 1건 열기(5,900원) — 접수 → 입금 → 이용권 자동 열림 ─────────── */
  var singlePending = { feature: '', addr: '', el: null };
  var singleTimer = null;

  function openSingle(feature, addr) {
    var item = String(addr || '').trim();
    singlePending = { feature: feature || '', addr: item, el: singlePending.el || null };
    openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="이 물건 1건만 열기">' +
      '<div class="la-modal-h" style="background:linear-gradient(135deg,#0B2239,#065F46)">🎫 이 물건 1건만 열기</div>' +
      '<div class="la-modal-b">' +
      '<div>' + (feature ? '<b>' + escText(feature) + '</b><br>' : '') +
      (item ? '물건 <b>' + escText(item) + '</b>' : '지금 보려는 1건') + ' — 결제가 확인되면 <b>이 1건의 잠금이 바로 풀립니다.</b></div>' +
      '<div class="la-total"><span>1건 이용 금액</span><b>5,900<small>원</small></b></div>' +
      '<label class="la-field"><span>이름 (입금자명과 같게)</span><input type="text" id="la-s-name" autocomplete="name" placeholder="예) 홍길동" maxlength="20"></label>' +
      '<label class="la-field"><span>휴대폰 번호</span><input type="tel" id="la-s-phone" autocomplete="tel" inputmode="tel" placeholder="010-0000-0000" maxlength="20"></label>' +
      '<div class="la-err" id="la-s-err"></div>' +
      '<div class="la-actions">' +
      '<button type="button" class="la-btn join" id="la-s-go" style="background:#065F46;border-color:#065F46">🎫 1건 결제 접수 (5,900원)</button>' +
      '<button type="button" class="la-btn" data-la="close">취소</button>' +
      '</div>' +
      '<div class="la-note">접수증이 나오면 안내된 계좌로 <b>5,900원</b>을 입금하시면 됩니다. 입금 확인은 보통 1~3분 · 24시간 자동.</div>' +
      '<div id="la-s-rc"></div>' +
      '</div></div>'
    );
    var go = document.getElementById('la-s-go');
    if (go) go.onclick = function () { submitSingle(); };
  }

  function submitSingle() {
    var nameEl = document.getElementById('la-s-name');
    var phoneEl = document.getElementById('la-s-phone');
    var errEl = document.getElementById('la-s-err');
    var go = document.getElementById('la-s-go');
    var name = String((nameEl && nameEl.value) || '').trim();
    var phone = String((phoneEl && phoneEl.value) || '').replace(/[^0-9-]/g, '');
    var bad = name.length < 2 ? '이름을 넣어 주세요.' : (phone.replace(/[^0-9]/g, '').length < 9 ? '휴대폰 번호를 정확히 넣어 주세요.' : '');
    if (errEl) errEl.textContent = bad;
    if (bad) return;
    if (go) { go.disabled = true; go.textContent = '접수 중…'; }
    apiJSON('/lead', {
      method: 'POST',
      body: {
        type: 'single', name: name, contact: phone, contactType: '단건 이용',
        addr: singlePending.addr || '', product: '1건 열기 (5,900원)',
        memo: '[1건 열기] ' + (singlePending.feature || '정회원 잠금 기능') + (singlePending.addr ? ' / ' + singlePending.addr : '') + ' · 5,900원',
        page: String(global.location && global.location.href || '').slice(0, 280), source: 'site-lock'
      }
    }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.message) || '접수하지 못했습니다.');
      lsSet(SINGLE_LEAD_KEY, JSON.stringify({ ref: d.receipt, id: d.id, addr: singlePending.addr, at: Date.now() }));
      paintSingleReceipt(d, name);
      pollSingle(d.receipt);
    }).catch(function (e) {
      if (go) { go.disabled = false; go.textContent = '🎫 1건 결제 접수 (5,900원)'; }
      if (errEl) errEl.textContent = '⚠️ ' + String((e && e.message) || '연결하지 못했습니다.') + ' 잠시 뒤 다시 시도해 주세요.';
    });
  }

  function paintSingleReceipt(d, name) {
    var box = document.getElementById('la-s-rc');
    if (!box) return;
    box.innerHTML =
      '<div class="la-rc"><span>접수번호 · OFFICIAL RECEIPT NO.</span><b>' + escText(d.receipt || '') + '</b></div>' +
      '<div class="la-bank">🏦 <b>' + BANK.bank + ' ' + BANK.account + '</b> (예금주 ' + BANK.holder + ')<br>' +
      '입금자명 <b>' + escText(name || '') + '</b> · 금액 <b>5,900원</b> — 금액과 이름이 같아야 자동으로 열립니다.' +
      '<br><span style="font-weight:800;color:#1E3A8A">입금하면 이 창이 자동으로 열립니다 (1~3분).</span></div>' +
      '<div class="la-exp">⏳ 입금 확인을 기다리고 있습니다… 창을 닫아도 접수번호로 다시 열 수 있습니다.</div>' +
      '<div class="la-actions"><button type="button" class="la-btn" id="la-s-check">🔄 입금 확인 · 지금 열기</button>' +
      '<button type="button" class="la-btn" data-la="close">닫기</button></div>';
    var chk = document.getElementById('la-s-check');
    if (chk) chk.onclick = function () { checkSingle(d.receipt); };
    var go = document.getElementById('la-s-go');
    if (go) { go.disabled = true; go.textContent = '✅ 접수 완료'; }
  }

  function pollSingle(ref) {
    if (singleTimer) clearInterval(singleTimer);
    var tries = 0;
    singleTimer = setInterval(function () {
      if (++tries > 60) { clearInterval(singleTimer); singleTimer = null; return; }
      checkSingle(ref, true);
    }, 8000);
    setTimeout(function () { checkSingle(ref, true); }, 20000);
  }

  function checkSingle(ref, quiet) {
    if (!ref) return;
    apiJSON('/member-status?ref=' + encodeURIComponent(ref)).then(function (d) {
      if (!d || !d.ok || !d.approved) {
        if (!quiet) toast('아직 입금 확인 전입니다 · 입금 후 1~3분 안에 자동으로 열립니다');
        return;
      }
      if (d.kind !== 'single' || !d.pass) { if (!quiet) toast('접수 정보를 확인하지 못했습니다'); return; }
      PASS.code = String(d.pass); PASS.addr = String(d.addr || singlePending.addr || '');
      PASS.used = false; PASS.graceUntil = 0; PASS.paidAt = Date.now();
      savePass(); lsDel(SINGLE_LEAD_KEY);
      if (singleTimer) { clearInterval(singleTimer); singleTimer = null; }
      closeModal();
      try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ }
      toast('🎫 1건이 열렸습니다 — 방금 누른 기능을 다시 눌러 주세요');
      var el = singlePending.el;
      if (el && document.contains(el)) setTimeout(function () { try { el.click(); } catch (e) { /* 무시 */ } }, 450);
    }).catch(function () { if (!quiet) toast('연결하지 못했습니다 · 잠시 뒤 다시 시도해 주세요'); });
  }

  function openPin() {
    var mask = openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="관리자 로그인">' +
      '<div class="la-modal-h">🔑 관리자 로그인</div>' +
      '<div class="la-modal-b">' +
      '<div>관리자 PIN을 넣으면 모든 주소 조회·정밀 분석·1장 인쇄를 제한 없이 쓸 수 있습니다.</div>' +
      '<div class="la-pin"><input type="password" inputmode="numeric" maxlength="8" id="la-pin-input" autocomplete="off" placeholder="PIN"></div>' +
      '<div class="la-err" id="la-pin-err"></div>' +
      '<div class="la-actions"><button type="button" class="la-btn join" id="la-pin-ok">로그인</button>' +
      '<button type="button" class="la-btn" data-la="close">취소</button></div>' +
      '</div></div>'
    );
    var input = mask.querySelector('#la-pin-input');
    var err = mask.querySelector('#la-pin-err');
    var ok = mask.querySelector('#la-pin-ok');
    var busy = false;
    function submit() {
      if (busy) return;
      var v = String(input.value || '').trim();
      if (!v) { err.textContent = 'PIN을 넣어 주세요.'; input.focus(); return; }
      busy = true;
      ok.disabled = true; ok.textContent = '확인 중…';
      if (err) err.textContent = '';
      loginPin(v).then(function (r) {
        busy = false;
        ok.disabled = false; ok.textContent = '로그인';
        if (r && r.ok) {
          try { closeModal(); } catch (e) { /* 무시 */ }
          renderSlot(); paintStrips();
          toast('👑 관리자 모드로 전환했습니다 · 모든 기능이 열립니다');
          return;
        }
        err.textContent = (r && r.reason === 'net')
          ? '서버에 연결하지 못했습니다 · 잠시 뒤 다시 시도해 주세요.'
          : 'PIN이 맞지 않습니다. 다시 확인해 주세요.';
        input.value = '';
        input.focus();
      });
    }
    ok.onclick = submit;
    input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
    setTimeout(function () { try { input.focus(); } catch (e) { /* 무시 */ } }, 60);
  }

  function escText(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ---------------------------------------------------------------- 실행 차단 */
  var GATE_SELECTOR = [
    '[data-gate]',
    '.ds-search',                     // 5종 계산기 [🔎 검색]
    '#hubGo', '#pfGo', '#pfOnbidGo',  // index — 히어로·섹터2·온비드 실시간
    '#f1Run', '#blLookup', '#obGo',   // index — 1초 진단·담보/자금·공매
    '#sdApply', '#genReport', '#genHtml', '#genText',
    '#reportPrint', '#receiptPrint', '#docPrint', '#dCopy',
    '#btn-rights-addr', '#btn-npl-run', '#btn-auction-run', '#btn-market-run',
    '#btn-rent-run', '#btn-three-run', '#btn-tax-run', '#pm-run',
    '#btn-export', '#pdf-zone', '#contract-print',
    /* 2026-12-10 — 계약서·건축물대장 자동 체크(#board-s11) · 다중 지번 합산표 */
    '#ccGo', '#ccPrintBtn', '#ccCopy', '#ccReset',
    '#heroMultiTog', '#heroMultiGo', '#mlPrint', '#mlReport',
    '.cc-go',
    '.ah-go', '.ah-print', '.ah-cand'
  ].join(',');

  /* 지금 누른 기능 이름·물건 주소 — 1건 이용권(5,900원)은 이 1건만 엽니다. */
  var LA_CTX = { feature: '', addr: '', el: null };

  function addrFor(el) {
    try {
      var box = el && el.closest ? el.closest('section, .card, form, .ah-bar, #board-s11, #ccHost') : null;
      if (box) {
        var cand = box.querySelectorAll('input[type="text"],input[type="search"],input[type="tel"],input:not([type])');
        for (var i = 0; i < cand.length; i++) {
          var v = String(cand[i].value || '').trim();
          if (v.length > 3 && !/^0\d{1,2}-?\d{3,4}/.test(v)) return v;
        }
      }
      var ids = ['ccAddr', 'hubAddr', 'dSheetAddr', 'blAddr', 'c5Addr', 'f1Addr', 'ahAddr'];
      for (var j = 0; j < ids.length; j++) {
        var e = document.getElementById(ids[j]);
        if (e && String(e.value || '').trim().length > 3) return String(e.value).trim();
      }
    } catch (e) { /* 무시 */ }
    return '';
  }

  function gateLabel(el) {
    if (!el) return '주소 조회·정밀 분석';
    var t = String(el.getAttribute && (el.getAttribute('data-gate') || '') || '');
    if (t) return t;
    if (el.id === 'ccGo' || el.id === 'ccPrintBtn' || el.id === 'ccCopy' || el.id === 'ccAddr') return '계약서·건축물대장 자동 체크';
    if (el.id === 'heroMultiTog' || el.id === 'mlPrint' || el.id === 'mlReport') return '다중 지번 일괄 합산표';
    if (el.classList && el.classList.contains('ah-print')) return 'A4 1장 요약 인쇄';
    if (el.id === 'btn-rights-addr' || el.closest && el.closest('#rights-addr-card')) return '주소로 권리 조회';
    if (el.id === 'pdf-zone') return '등기부 PDF 판독';
    if (el.id === 'btn-export' || el.id === 'genHtml') return 'HTML 저장';
    if (/print/i.test(el.id || '')) return '인쇄·PDF 저장';
    return '주소 조회·정밀 분석';
  }

  function bindGate() {
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest(GATE_SELECTOR) : null;
      if (!el) return;
      var addr = addrFor(el);
      var feat = gateLabel(el);
      LA_CTX = { feature: feat, addr: addr, el: el };
      if (isAuthorized()) return;
      if (passAllows(addr)) {                 // 1건 이용권으로 이번 1건만 통과
        consumePass(addr);
        try { renderSlot(); } catch (e2) { /* 무시 */ }
        toast('🎫 1건 이용권으로 열었습니다 · 이 물건은 오늘까지 다시 볼 수 있습니다');
        return;
      }
      /* LLANO X4 — 5종 계산·담보 한도·주소 조회는 비회원도 실행하고 결과를 블러 잠금합니다. */
      if (global.LLANO_X4_CLICK && global.LLANO_X4_CLICK(el)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      gate(feat, addr);
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var t = e.target;
      if (!t || !t.matches) return;
      if (t.matches('#dSheetAddr,#c5Addr,#rights-addr,#hubAddr,#blAddr,#ccAddr,input[type="text"][id$="Addr"],input[type="text"][id$="addr"]')) {
        var addr = String(t.value || '').trim();
        LA_CTX = { feature: '주소 조회·정밀 분석', addr: addr, el: null };
        if (isAuthorized()) return;
        if (passAllows(addr)) { consumePass(addr); try { renderSlot(); } catch (e3) { /* 무시 */ } return; }
        if (global.LLANO_X4_CLICK && global.LLANO_X4_CLICK(t)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        gate('주소 조회·정밀 분석', addr);
      }
    }, true);

    /* 잠금 창·안내 띠의 [1건 열기] · [재결제] · [지인 초대] */
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-la="single"],[data-la="renew"],[data-la="invite"],[data-la="upgrade"]') : null;
      if (!b) return;
      var k = b.getAttribute('data-la');
      if (k === 'upgrade') { e.preventDefault(); openUpgrade(); return; }
      if (k === 'single') {
        e.preventDefault();
        if (!LA_CTX.addr) {           // 안내 띠·리포트 잠금 카드에서 열 때도 지금 조회한 주소를 1건에 묶습니다.
          var ai = document.getElementById('heroAddr') || document.getElementById('ccAddr');
          if (ai && String(ai.value || '').trim().length > 3) LA_CTX.addr = String(ai.value).trim();
        }
        openSingle(LA_CTX.feature, LA_CTX.addr);
        return;
      }
      if (k === 'renew') { e.preventDefault(); openPayRenew(); return; }
      if (k === 'invite') {
        e.preventDefault();
        closeModal();
        var lref = document.getElementById('lrefHead');
        if (lref) lref.click();
        else toast('상단 🎁 지인 초대 버튼에서 내 링크를 복사할 수 있습니다');
      }
    }, true);
  }

  function openPayRenew() {
    closeModal();
    try { if (global.LLANO_X4 && global.LLANO_X4.openPay) { global.LLANO_X4.openPay(''); return; } } catch (e) { /* 아래 */ }
    try {
      var a = document.getElementById('ctaMember') || document.getElementById('promoCta');
      if (a) { a.click(); return; }
      var t = document.getElementById('apply');
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) { /* 무시 */ }
  }

  /* ── 1건 이용권(5,900원) → 정회원 전환 (차액 13,100원) ─────────────
     정회원 신청·결제 모달(LLANO_X4.openPay)을 '전환 모드'로 열어,
     무통장 입금 안내와 요청 메모가 모두 「1건 이용권(LN-ONE-XXXX) 5,900원 차액 13,100원 전환 신청」으로
     자동으로 채워지게 합니다. */
  function openUpgrade() {
    if (isAdmin() || isMember()) { toast('이미 정회원입니다 · 모든 기능을 그대로 쓰실 수 있습니다'); return; }
    if (EXP.on) { openRenew('정회원 전환'); return; }
    if (!upgradeEligible()) { gate('정회원 전환 (1건 이용권 5,900원 차액 13,100원)'); return; }
    var code = String(PASS.code || '');
    closeModal();
    try {
      if (global.LLANO_X4 && global.LLANO_X4.openUpgrade) {
        global.LLANO_X4.openUpgrade({ passCode: code, paid: SINGLE_PAID_N, due: UPGRADE_DUE, addr: PASS.addr || '' });
        return;
      }
    } catch (e) { /* 아래 자체 창으로 */ }
    openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="정회원 전환">' +
      '<div class="la-modal-h">💎 정회원 전환 — 5,900원 빼고 13,100원</div>' +
      '<div class="la-modal-b">' +
      '<div>이미 낸 <b>1건 이용권 ' + escText(code) + '</b>(5,900원)을 그대로 인정해 드립니다. ' +
      '<b>13,100원만</b> 더 내시면 한 달 무제한 정회원(19,000원)으로 바로 전환됩니다.</div>' +
      '<div class="la-total"><span>오늘 더 내실 금액</span><b>13,100<small>원</small></b></div>' +
      '<div class="la-bank">🏦 <b>' + BANK.bank + ' ' + BANK.account + '</b> (예금주 ' + BANK.holder + ')<br>' +
      '입금자명 <b>성함 + 연락처 뒤 4자리</b> · 금액 <b>13,100원</b><br>' +
      '<span style="font-weight:800;color:#1E3A8A">요청 메모: 1건 이용권(' + escText(code) + ') 5,900원 차액 13,100원 전환 신청</span></div>' +
      '<div class="la-actions"><a class="la-btn join" href="' + joinHref() + '" data-la="join">💎 정회원 신청서로 이동</a>' +
      '<button type="button" class="la-btn" data-la="close">닫기</button></div>' +
      '<div class="la-note">13,100원 입금이 확인되면 <b>자동으로 정회원(30일)</b>으로 전환됩니다 — 보통 1~3분(24시간 자동). 신청서에는 상품란에 <b>「1건 이용권 ' + escText(code) + ' 5,900원 차액 13,100원 전환」</b>을 적어 주세요.</div>' +
      '</div></div>'
    );
  }

  /* ---------------------------------------------------------------- 시작 */
  function init() {
    css();
    loadPass();
    /* 2026-12-11 보안: 예전 localStorage 관리자 표시 정리 → 관제실 토큰 확인 → 우회 시도 기록 */
    purgeLegacyAdmin();
    try { takeTokenFromHash(); } catch (e0) { /* 무시 */ }
    try {
      if (/[?&]admin=1(&|$)/.test(search())) {
        reportIntrusion('admin_url_bypass', { site: SITE });
        if (global.history && global.history.replaceState) {
          var clean0 = search().replace(/([?&])admin=1&?/, '$1').replace(/[?&]$/, '').replace(/\?&/, '?');
          global.history.replaceState(null, '', global.location.pathname + clean0 + hash());
        }
      }
    } catch (e1) { /* 무시 */ }
    renderSlot();
    paintStrips();
    bindGate();
    /* 이용기간 만료 확인 — 서버(ref/me)의 expireAt 이 지났으면 잠금을 풀지 않고 만료 안내를 띄웁니다. */
    setTimeout(function () {
      checkExpire().then(function (x) {
        try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ }
        if (x && x.on) toast('⏳ 정회원 이용기간이 만료되었습니다 · 재결제하거나 지인 초대(+10일)로 연장할 수 있습니다');
      });
    }, 400);
    /* 다중 지번·계약서 체크는 화면 안에서 먼저 실행되는 곳이 있어, 실행 자체를 한 번 더 잠급니다. */
    setTimeout(wrapFeatureRuns, 60);
    setTimeout(wrapFeatureRuns, 1200);
    setTimeout(watchReports, 200);
    // 주소(?member=1 · #admin)로 들어온 경우 주소창을 깔끔하게 정리
    try {
      if (global.history && global.history.replaceState && (/([?&]member=1)/.test(search()) || /#admin/.test(hash()))) {
        var clean = search().replace(/([?&])member=1&?/, '$1').replace(/[?&]$/, '').replace(/\?&/, '?');
        /* 2026-12-11 : #board-s1 같은 섹터·앵커는 지우지 않고 그대로 남깁니다. */
        global.history.replaceState(null, '', global.location.pathname + clean + hash());
      }
    } catch (e) { /* 무시 */ }
  }

  /* ── 화면 안에서 직접 실행되는 모듈(다중 지번·계약서 체크)을 실행 직전에 잠급니다 ── */
  function wrapFeatureRuns() {
    try {
      var M = global.LLANO_MULTI;
      if (M && typeof M.run === 'function' && !M.run.__laWrapped) {
        var run = M.run;
        var wrapped = function (list, opts) {
          if (!isAuthorized()) {
            var addr = String(list || '').slice(0, 160);
            if (passAllows(addr)) { consumePass(addr); try { renderSlot(); } catch (e) { /* 무시 */ } }
            else { LA_CTX = { feature: '다중 지번 일괄 합산표', addr: addr, el: null }; gate('다중 지번 일괄 합산표', addr); return false; }
          }
          return run.apply(this, arguments);
        };
        wrapped.__laWrapped = true;
        M.run = wrapped;
      }
      var C = global.LLANO_CONTRACT_CHECK;
      if (C && typeof C === 'object' && !C.__laWrapped) {
        ['run', 'fill', 'autofill', 'print', 'copy'].forEach(function (k) {
          var fn = C[k];
          if (typeof fn !== 'function' || fn.__laWrapped) return;
          var wrap = function () {
            if (!isAuthorized()) {
              var addr = '';
              try { var el = document.getElementById('ccAddr'); addr = el ? String(el.value || '') : ''; } catch (e2) { /* 무시 */ }
              LA_CTX = { feature: '계약서·건축물대장 자동 체크', addr: addr, el: null };
              if (!passAllows(addr)) { gate('계약서·건축물대장 자동 체크', addr); return undefined; }
              consumePass(addr);
            }
            return fn.apply(this, arguments);
          };
          wrap.__laWrapped = true;
          C[k] = wrap;
        });
        C.__laWrapped = true;
      }
    } catch (e) { /* 무시 */ }
  }

  global.LLANO_AUTH = {
    /* 2026-12-11 : PIN 상수를 공개하지 않습니다(예전 PIN: PIN 은 소스에서 그대로 읽혔습니다). */
    isAdmin: isAdmin,
    loginPin: loginPin,
    adminHeaders: adminHeaders,
    adminToken: adminToken,
    reportIntrusion: reportIntrusion,
    logoutAdmin: logoutAdmin,
    isMember: isMember,
    isAuthorized: isAuthorized,
    gate: gate,
    openPin: openPin,
    openJoin: function (feature) { gate(feature || '정회원 전용 기능'); },
    openSingle: openSingle,
    openRenew: openRenew,
    openUpgrade: openUpgrade,
    upgradeEligible: upgradeEligible,
    upgradeDue: function () { return UPGRADE_DUE; },
    stripHtml: stripHtml,
    stateLabel: stateLabel,
    render: function () { renderSlot(); paintStrips(); },
    toast: toast,
    expiresAt: function () { return EXP.at || ''; },
    isExpired: function () { return !!EXP.on; },
    checkExpire: checkExpire,
    pass: function () { return { code: PASS.code, addr: PASS.addr, used: PASS.used }; },
    hasPassFor: function (addr) { return passAllows(addr || ''); },
    clipReports: clipReports,
    logout: function () { logoutAdmin(); logoutMember(); renderSlot(); paintStrips(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // 늦게 그려지는 화면(분석기 뷰 전환 등)에도 배지·띠를 다시 붙입니다.
  setTimeout(function () { try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ } }, 900);
  document.addEventListener('llano:ready', function () { try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ } });
})(typeof window !== 'undefined' ? window : globalThis);
