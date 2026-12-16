/* ============================================================================
   LLANO — 정회원 특별할인 가입 팝업 (2026-12-10, 노출 시점 조정)
   ----------------------------------------------------------------------------
   · 2026-12-10 지인 피드백 반영: 홈페이지를 열자마자 화면을 블러로 덮지 않습니다.
     이제 팝업은 아래 두 순간에만 뜹니다.
       ① 주소를 1회 검색해 권리분석 리포트가 화면에 나온 직후 (약 4초 뒤)
       ② 헤더의 「정회원」 버튼을 눌렀을 때
   · [첫 회원가입 특별할인 받기] → 사이트의 실제 정회원 결제창(LLANO_X4.openPay)을
     그대로 열어 줍니다. 금액은 결제창과 같은 값(19,000원 / 정가 49,000원)을
     LLANO_X4.payConfig 에서 읽어 쓰므로 화면과 결제 금액이 어긋나지 않습니다.
   · [오늘 하루 보지 않기] → 오늘 날짜를 localStorage 에 저장하고 그날 하루만 띄우지 않습니다.
   · [닫기 ✕] → 이번 화면에서만 닫습니다(다음에 열면 다시 뜹니다).
   · 자동 노출은 첫 화면(/) 에서만입니다. 주소를 칠 때마다 새로 열리는 분석기
     (analyzer.html)에서는 조회 결과를 가리지 않도록 자동으로 띄우지 않습니다.
   · 값 없이 준다는 뜻의 표현은 쓰지 않습니다. (표현: 무제한 · 제한 없이)
   ========================================================================== */
(function (global) {
  'use strict';

  var OFF_KEY = 'llano_join_popup_off';    // 오늘 하루 보지 않기 (YYYY-MM-DD)
  var MOUNT_ID = 'lpJoinPopup';
  var DEFAULT = { price: '19,000원', listPrice: '49,000원', seats: 30 };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function lsGet(k) { try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { global.localStorage && global.localStorage.setItem(k, v); } catch (e) { /* 무시 */ } }

  /* 실제 결제창(LLANO_X4)과 같은 금액·좌석 수를 씁니다. */
  function cfg() {
    var p = { price: DEFAULT.price, listPrice: DEFAULT.listPrice, seats: DEFAULT.seats };
    try {
      var c = global.LLANO_X4 && global.LLANO_X4.payConfig;
      if (c) {
        if (c.price) p.price = String(c.price);
        if (c.listPrice) p.listPrice = String(c.listPrice);
        if (c.seats) p.seats = c.seats;
      }
    } catch (e) { /* 무시 */ }
    return p;
  }

  function css() {
    if (document.getElementById('lp-style')) return;
    var st = document.createElement('style');
    st.id = 'lp-style';
    st.textContent = [
      '.lp-mask{position:fixed;inset:0;z-index:8850;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,20,34,.62);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);font-family:inherit;animation:lpFade .22s ease-out}',
      '.lp-card{position:relative;width:min(432px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:22px;border:1px solid #DCE6F0;box-shadow:0 34px 90px -26px rgba(6,20,34,.72);animation:lpIn .3s cubic-bezier(.2,.9,.3,1);-webkit-overflow-scrolling:touch}',
      '.lp-head{position:relative;padding:22px 22px 20px;background:linear-gradient(135deg,#0A2647 0%,#0E3A52 52%,#0B4F3F 100%);color:#fff;overflow:hidden}',
      '.lp-head:after{content:"";position:absolute;right:-46px;top:-56px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(16,185,129,.5),rgba(16,185,129,0) 70%);pointer-events:none}',
      '.lp-badge{position:relative;display:inline-block;background:#DC2626;color:#fff;font-size:13.5px;font-weight:900;border-radius:999px;padding:5px 12px;letter-spacing:-.02em;box-shadow:0 8px 18px -10px rgba(220,38,38,.9)}',
      '.lp-title{position:relative;margin:11px 0 0;font-size:26px;font-weight:900;letter-spacing:-.045em;line-height:1.22;color:#fff}',
      '.lp-sub{position:relative;margin:7px 0 0;font-size:15px;font-weight:800;color:#BBF7D0;line-height:1.5;letter-spacing:-.02em}',
      '.lp-x{position:absolute;top:11px;right:11px;z-index:2;width:38px;height:38px;display:flex;align-items:center;justify-content:center;border:1.5px solid rgba(255,255,255,.45);background:rgba(255,255,255,.14);color:#fff;font-size:17px;font-weight:900;line-height:1;border-radius:50%;cursor:pointer;padding:0}',
      '.lp-x:hover{background:rgba(255,255,255,.26)}',
      '.lp-body{padding:18px 20px 0;color:#0F172A}',
      '.lp-price{position:relative;display:flex;align-items:flex-end;gap:9px;flex-wrap:wrap;background:#F0FDF4;border:2px solid #16A34A;border-radius:14px;padding:13px 15px}',
      '.lp-off{position:absolute;top:11px;right:13px;width:-moz-max-content;width:max-content;max-width:calc(100% - 26px);background:#DC2626;color:#fff;font-size:13.5px;font-weight:900;letter-spacing:-.02em;border-radius:999px;padding:4px 11px;box-shadow:0 8px 18px -10px rgba(220,38,38,.9)}',
      '.lp-price-l{display:block;width:100%;padding-right:92px;font-size:13px;font-weight:900;color:#166534;letter-spacing:-.02em;margin-bottom:2px}',
      '.lp-price b{font-size:33px;font-weight:900;color:#15803D;letter-spacing:-.05em;line-height:1.05}',
      '.lp-price s{font-size:14px;font-weight:800;color:#64748B;padding-bottom:4px}',
      '.lp-price-n{display:block;width:100%;font-size:13px;font-weight:800;color:#166534;line-height:1.55;margin-top:4px}',
      '.lp-ben{margin:15px 0 0;padding:0;list-style:none}',
      '.lp-ben li{position:relative;padding:0 0 0 27px;margin:0 0 9px;font-size:15px;font-weight:700;line-height:1.55;color:#1E293B;letter-spacing:-.02em}',
      '.lp-ben li:last-child{margin-bottom:0}',
      '.lp-ben li:before{content:"";position:absolute;left:0;top:2px;width:19px;height:19px;border-radius:50%;background:#0B4F3F}',
      '.lp-ben li:after{content:"";position:absolute;left:6px;top:6px;width:6px;height:9px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(42deg)}',
      '.lp-ben b{font-weight:900;color:#0A2647}',
      '.lp-btns{padding:16px 20px calc(14px + env(safe-area-inset-bottom));background:#fff}',
      '.lp-go{display:block;width:100%;border:0;border-radius:15px;padding:17px 14px;background:linear-gradient(135deg,#15803D,#0B4F3F);color:#fff;font-family:inherit;font-size:17.5px;font-weight:900;letter-spacing:-.03em;cursor:pointer;box-shadow:0 16px 30px -16px rgba(21,128,61,.95)}',
      '.lp-go:hover{filter:brightness(1.06)}',
      '.lp-go:active{transform:translateY(1px)}',
      '.lp-note{margin:9px 0 0;text-align:center;font-size:12.5px;font-weight:700;color:#64748B;line-height:1.5}',
      '.lp-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:12px;border-top:1px solid #E2E8F0}',
      '.lp-foot button{border:0;background:transparent;font-family:inherit;font-size:13.5px;font-weight:800;color:#64748B;cursor:pointer;padding:8px 4px;text-decoration:underline;text-underline-offset:3px}',
      '.lp-foot button:hover{color:#0A2647}',
      '@keyframes lpFade{from{opacity:0}to{opacity:1}}',
      '@keyframes lpIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}',
      '@keyframes lpUp{from{transform:translateY(100%)}to{transform:none}}',
      '@media (max-width:560px){',
      '  .lp-mask{padding:0;align-items:flex-end}',
      '  .lp-card{width:100%;max-width:none;max-height:94vh;border-radius:22px 22px 0 0;border-bottom:0;animation:lpUp .3s cubic-bezier(.2,.9,.3,1)}',
      '  .lp-head{padding:20px 20px 18px;border-radius:22px 22px 0 0}',
      '  .lp-title{font-size:24px}',
      '  .lp-price b{font-size:31px}',
      '  .lp-ben li{font-size:15px}',
      '  .lp-go{font-size:17px;padding:17px 14px}',
      '}',
      /* ── 휴대폰 모드 (2026-12-10 복원) ──
         라노는 화면 폭을 1200px 로 고정해 두고 휴대폰에서 축소해 보여 줍니다.
         그래서 휴대폰에서는 팝업을 1200px 기준으로 크게 잡아야 눈에 제대로 들어옵니다. */
      '.lp-mask.lp-phone{padding:0;align-items:flex-end}',
      '.lp-mask.lp-phone .lp-card{width:100%;max-width:none;max-height:86vh;border-radius:44px 44px 0 0;border-bottom:0;animation:lpUp .3s cubic-bezier(.2,.9,.3,1)}',
      '.lp-mask.lp-phone .lp-head{padding:46px 46px 40px;border-radius:44px 44px 0 0}',
      '.lp-mask.lp-phone .lp-badge{font-size:34px;padding:12px 28px}',
      '.lp-mask.lp-phone .lp-title{font-size:66px;margin-top:22px}',
      '.lp-mask.lp-phone .lp-sub{font-size:38px;margin-top:16px}',
      '.lp-mask.lp-phone .lp-x{width:88px;height:88px;font-size:38px;top:24px;right:24px;border-width:3px}',
      '.lp-mask.lp-phone .lp-body{padding:36px 42px 0}',
      '.lp-mask.lp-phone .lp-price{position:relative;padding:28px 32px;border-radius:28px;border-width:4px;gap:18px}',
      '.lp-mask.lp-phone .lp-off{font-size:32px;padding:10px 24px;top:22px;right:24px}',
      '.lp-mask.lp-phone .lp-price-l{padding-right:250px;font-size:32px;margin-bottom:4px}',
      '.lp-mask.lp-phone .lp-price b{font-size:92px}',
      '.lp-mask.lp-phone .lp-price s{font-size:34px;padding-bottom:12px}',
      '.lp-mask.lp-phone .lp-price-n{font-size:32px;margin-top:8px}',
      '.lp-mask.lp-phone .lp-ben{margin-top:34px}',
      '.lp-mask.lp-phone .lp-ben li{font-size:42px;padding-left:64px;margin-bottom:26px;line-height:1.45}',
      '.lp-mask.lp-phone .lp-ben li:before{width:46px;height:46px;top:6px}',
      '.lp-mask.lp-phone .lp-ben li:after{left:16px;top:16px;width:13px;height:22px;border-width:0 5px 5px 0}',
      '.lp-mask.lp-phone .lp-btns{padding:34px 42px calc(34px + env(safe-area-inset-bottom))}',
      '.lp-mask.lp-phone .lp-go{font-size:54px;padding:44px 30px;border-radius:30px}',
      '.lp-mask.lp-phone .lp-note{font-size:30px;margin-top:22px}',
      '.lp-mask.lp-phone .lp-foot{margin-top:28px;padding-top:28px;border-top-width:3px}',
      '.lp-mask.lp-phone .lp-foot button{font-size:34px;padding:18px 8px}',
      /* 결제창(LLANO_X4)도 휴대폰에서는 1200px 기준으로 키워 실제 휴대폰 크기처럼 보이게 합니다. */
      'body.lp-phone .x4-pay-mask{padding:40px 20px!important;align-items:flex-start!important}',
      'body.lp-phone .x4-pay{width:394px!important;max-width:394px!important;margin:0 auto!important;zoom:3.03}',
      '@media print{.lp-mask{display:none!important}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* 정가 대비 할인율(%). 결제창 금액과 같은 값에서 계산합니다. */
  function offRate(c) {
    var a = parseInt(String(c.price).replace(/[^0-9]/g, ''), 10);
    var b = parseInt(String(c.listPrice).replace(/[^0-9]/g, ''), 10);
    if (!a || !b || b <= a) return '';
    return String(Math.round((b - a) / b * 100));
  }

  function html() {
    var c = cfg();
    var off = offRate(c);
    return '<div class="lp-mask' + (phoneMode() ? ' lp-phone' : '') + '" data-lp="mask">' +
      '<div class="lp-card" role="dialog" aria-modal="true" aria-labelledby="lpTitle">' +
        '<div class="lp-head">' +
          '<button type="button" class="lp-x" data-lp="x" aria-label="닫기">✕</button>' +
          '<span class="lp-badge">🎉 첫 회원가입 특별할인 · 선착순 ' + c.seats + '명</span>' +
          '<h2 class="lp-title" id="lpTitle">첫 회원가입 특별할인</h2>' +
          '<p class="lp-sub">라노 정회원 · 첫 달 ' + c.price + ' 특별할인가</p>' +
        '</div>' +
        '<div class="lp-body">' +
          '<div class="lp-price">' +
            (off ? '<span class="lp-off">' + off + '% 할인</span>' : '') +
            '<span class="lp-price-l">첫 달 특별할인가</span>' +
            '<b>' + c.price + '</b><s>정가 월 ' + c.listPrice + '</s>' +
            '<span class="lp-price-n">다음 달부터 월 ' + c.listPrice + ' · 선착순 ' + c.seats + '명 · 언제든 해지</span>' +
          '</div>' +
          '<ul class="lp-ben">' +
            '<li>매일 오전·저녁 <b>추천 물건</b> + 전국 실시간 주소 조회</li>' +
            '<li><b>권리분석 · 실거래가 · AI 감정가</b> 제한 없이</li>' +
            '<li>보수·기본·공격 <b>입찰가 3안</b> · A4 1장 리포트 인쇄·PDF</li>' +
            '<li><b>RE:NPL Pro · 5종 계산기</b> · 경매·등기부 서류 자동 채움</li>' +
          '</ul>' +
        '</div>' +
        '<div class="lp-btns">' +
          '<button type="button" class="lp-go" data-lp="go">🎉 첫 회원가입 특별할인 받기</button>' +
          '<p class="lp-note">결제 확인 후 정회원이 바로 열립니다 · 카드 · 무통장 · 전화</p>' +
          '<div class="lp-foot">' +
            '<button type="button" data-lp="off">오늘 하루 보지 않기</button>' +
            '<button type="button" data-lp="close">닫기</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* 2026-12-16 — viewport 가 device-width 로 바뀌었습니다(축소 표시 없음).
     · 예전: width=1200 이라 휴대폰에서 0.3배로 줄어 보였고, 팝업을 1200px 기준으로
       크게 키워(sheet 형태) 눈에 들어오게 했습니다.
     · 지금: 기기 폭 그대로 그리므로, 작은 화면에서는 일반 모바일 스타일(@media 560px)을
       그대로 씁니다. 1200px 로 축소 표시되는 환경에서만 크게 키웁니다. */
  function phoneMode() {
    try {
      if (global.innerWidth && global.innerWidth <= 620) return false;
      var vv = global.visualViewport;
      if (vv && vv.scale && vv.scale < 0.75) return true;
    } catch (e) { /* 무시 */ }
    return false;
  }

  function mount() {
    css();
    try { if (phoneMode()) document.body.classList.add('lp-phone'); } catch (e) { /* 무시 */ }
    var old = document.getElementById(MOUNT_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.id = MOUNT_ID;
    box.innerHTML = html();
    document.body.appendChild(box);
    bind(box);
    return box;
  }

  function close() {
    var el = document.getElementById(MOUNT_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.removeEventListener('keydown', onKey);
  }

  function onKey(e) { if (e.key === 'Escape' || e.key === 'Esc') close(); }

  function openJoin() {
    close();
    // 사이트의 실제 정회원 결제창 — 금액·결제수단 안내가 같은 창
    try {
      if (global.LLANO_X4 && typeof global.LLANO_X4.openPay === 'function') {
        global.LLANO_X4.openPay('');
        return;
      }
    } catch (e) { /* 무시 */ }
    // 결제 모듈이 아직 없으면 예전 얼리버드 안내창 → 그래도 없으면 접수 화면으로
    try {
      if (global.DIAG5 && typeof global.DIAG5.openEarlyBird === 'function') {
        global.DIAG5.openEarlyBird('가입');
        return;
      }
    } catch (e2) { /* 무시 */ }
    var t = document.getElementById('apply') || document.getElementById('ctaMember');
    if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bind(box) {
    box.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-lp]') : null;
      if (!t) {
        // 바깥(어두운 배경)을 눌러도 닫습니다.
        if (e.target && e.target.getAttribute && e.target.getAttribute('data-lp') === 'mask') close();
        return;
      }
      var k = t.getAttribute('data-lp');
      if (k === 'go') { openJoin(); return; }
      if (k === 'off') { lsSet(OFF_KEY, today()); close(); return; }
      if (k === 'x' || k === 'close') { close(); return; }
      if (k === 'mask') { close(); }
    });
    var go = box.querySelector('[data-lp="go"]');
    setTimeout(function () { try { if (go) go.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }, 120);
  }

  function busy() {
    // 다른 안내창이 떠 있으면 그 위에 겹쳐 띄우지 않습니다.
    return !!(document.querySelector('.la-mask') || document.querySelector('.ds-eb-wrap') || document.querySelector('.x4-pay-mask'));
  }

  function show(force) {
    if (!force) {
      // 막는 조건은 '오늘 하루 보지 않기' 뿐입니다(로그인·정회원 여부는 보지 않습니다).
      if (lsGet(OFF_KEY) === today()) return false;
    }
    if (document.getElementById(MOUNT_ID)) return true;
    if (busy()) return false;
    mount();
    document.addEventListener('keydown', onKey);
    return true;
  }

  function isHomePage() {
    try {
      var p = String((global.location && global.location.pathname) || '/');
      if (p === '' || p === '/') return true;
      return /\/index\.html?$/i.test(p);
    } catch (e) { return true; }
  }

  /* CEO_POPUP_SWITCH — 관제실(https://llano.co.kr/ceo/) 관리자 모드에서 팝업을 끄면
     서버 설정(llano-api /ceo/settings)을 읽어 팝업을 띄우지 않습니다.
     서버가 응답하지 않거나 설정이 없으면 지금까지처럼 팝업을 띄웁니다(안전한 기본값). */
  var CEO_API = 'https://llano-api.djh22321.workers.dev';
  function ceoPopupOff(cb) {
    var done = false;
    function fin(v) { if (done) return; done = true; cb(!!v); }
    try {
      var ctl = (typeof window.AbortController === 'function') ? new window.AbortController() : null;
      var t = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) {} fin(false); }, 1600);
      fetch(CEO_API + '/ceo/settings', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          clearTimeout(t);
          var st = j && j.ok && j.settings;
          fin(!!(st && st.popup === false));
        })
        .catch(function () { clearTimeout(t); fin(false); });
    } catch (e) { fin(false); }
  }

  /* ① 주소를 1회 검색해 리포트가 화면에 나온 직후 — 결과를 가리지 않도록 4초 뒤에 */
  function watchResult() {
    var rpt = document.getElementById('heroRpt');
    if (!rpt || !global.MutationObserver) return;
    var fired = false;
    var mo = new global.MutationObserver(function () {
      if (fired) return;
      // 실제 결과(리포트 머리띠)가 그려진 순간만 봅니다. 오류·로딩 화면에서는 뜨지 않습니다.
      if (!rpt.querySelector('.hr-rptbar')) return;
      fired = true;
      try { mo.disconnect(); } catch (e) { /* 무시 */ }
      ceoPopupOff(function (off) {
        if (off) return;
        setTimeout(function () { show(false); }, 4000);
      });
    });
    mo.observe(rpt, { childList: true, subtree: true });
  }

  /* ② 헤더의 「정회원」을 눌렀을 때 (가입 의사를 보인 순간) */
  function watchJoinClicks() {
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#ctaMember,.cta-member,[data-join-popup]') : null;
      if (!t) return;
      ceoPopupOff(function (off) { if (!off) show(false); });
    }, true);
  }

  function initAll() {
    css();
    if (!isHomePage()) return;
    watchJoinClicks();
    watchResult();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();

  global.LLANO_POPUP = {
    open: function () { return show(true); },
    close: close,
    reset: function () {
      try { global.localStorage.removeItem(OFF_KEY); } catch (e) { /* 무시 */ }
      try { global.sessionStorage.removeItem('llano_join_popup_seen'); } catch (e2) { /* 무시 */ }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
