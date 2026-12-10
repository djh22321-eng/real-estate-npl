/* ============================================================================
   LLANO — '모든 주소창'을 눈에 확 띄게 (2026-12-10)
   ----------------------------------------------------------------------------
   · 라노(index.html)·RE:NPL Pro(analyzer.html)·리포트 안에서 주소를 넣는 모든
     입력창을 찾아 딥에메랄드 테두리(2px) · 밝은 민트 배경 · 핀 아이콘 ·
     포커스 글로우를 똑같이 입힙니다. (HTML은 건드리지 않고 class만 붙입니다)
   · 비어 있을 때 가운데 → 입력하면 왼쪽 정렬(승인된 원칙)은 큰 주소 바에만.
   · 나중에 JS가 만드는 입력창(계약서 체크 ccAddr · 임장 x4Addr · 주소찾기)도
     MutationObserver로 같은 규칙을 적용합니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var doc = global.document;
  if (!doc) return;
  var CSS_ID = 'llano-addr-emph-css';
  var STYLE_VER = '20261210a';

  var SKIP_INPUT_TYPES = /^(hidden|password|checkbox|radio|file|range|color|submit|button|reset|image|number|tel|email|date|datetime-local|month|time|week)$/;
  var ADDR_WORDS = /주소|지번|도로명/;
  var NOT_ADDR = /메모|연락처|전화|계좌|사업자|비밀번호|이름|상호|금액|면적|수량|가격|입찰가|감정가|임대료|보증금/;
  /* 큰 '주소 바' — 비었을 때만 가운데 정렬 (입력 시작하면 왼쪽) */
  var CENTER_IDS = { heroAddr: 1, hubQ: 1, f1Addr: 1, ccAddr: 1, x4Addr: 1, 'rights-addr': 1 };

  var PIN = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#047857" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#059669" stroke="none"/></svg>'
  );

  var CSS = [
    /* 기본 — 어디서나 같은 모양 */
    '.le-addr{border:2px solid #059669!important;background-color:#F7FEF9!important;',
    'background-image:linear-gradient(180deg,#F7FEF9,#ECFDF5)!important;',
    'box-shadow:0 3px 12px rgba(5,150,105,.14),inset 0 1px 0 #fff!important;',
    'color:#0F172A!important;font-weight:800!important;',
    'transition:border-color .16s,box-shadow .16s,background .16s}',
    '.le-addr::placeholder{color:#3F7E64!important;font-weight:800!important;opacity:1!important}',
    '.le-addr:hover{border-color:#047857!important;box-shadow:0 5px 16px rgba(5,150,105,.22),inset 0 1px 0 #fff!important}',
    '.le-addr:focus,.le-addr:focus-visible{outline:none!important;border-color:#047857!important;',
    'background-color:#FFFFFF!important;background-image:linear-gradient(180deg,#FFFFFF,#F0FDF4)!important;',
    'box-shadow:0 0 0 5px rgba(16,185,129,.26),0 10px 26px -10px rgba(5,150,105,.55)!important}',
    /* 핀 아이콘 — 큰 주소 바(텍스트 한 줄)에만 */
    '.le-addr.le-ic{background-image:url("' + PIN + '"),linear-gradient(180deg,#F7FEF9,#ECFDF5)!important;',
    'background-position:13px center,0 0!important;background-repeat:no-repeat,no-repeat!important;',
    'background-size:21px 21px,auto!important;padding-left:42px!important}',
    '.le-addr.le-ic:focus{background-image:url("' + PIN + '"),linear-gradient(180deg,#FFFFFF,#F0FDF4)!important}',
    /* 빈 칸일 때만 가운데 → 입력하면 왼쪽 */
    '.le-addr.le-center:placeholder-shown{text-align:center!important}',
    '.le-addr.le-center:not(:placeholder-shown){text-align:left!important}',
    /* 입력 시작 직후 한 번 반짝 (주소창으로 안내받았을 때) */
    '.le-addr.le-flash{animation:leAddrFlash 1.6s ease-out 1}',
    '@keyframes leAddrFlash{0%,100%{box-shadow:0 3px 12px rgba(5,150,105,.14),inset 0 1px 0 #fff}',
    '35%{box-shadow:0 0 0 8px rgba(16,185,129,.34),0 12px 28px -12px rgba(5,150,105,.6)}}',
    '@media print{.le-addr{border-color:#059669!important;background:#fff!important;box-shadow:none!important}}'
  ].join('');

  function injectCss() {
    if (doc.getElementById(CSS_ID)) return;
    var s = doc.createElement('style');
    s.id = CSS_ID;
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function txt(el) {
    return ((el.getAttribute && el.getAttribute('placeholder')) || '') + ' ' +
      ((el.getAttribute && el.getAttribute('aria-label')) || '');
  }
  function looksLikeAddr(el) {
    if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return false;
    if (el.disabled || el.readOnly) return false;
    if (el.tagName === 'INPUT' && SKIP_INPUT_TYPES.test(String(el.type || 'text').toLowerCase())) return false;
    if (el.hasAttribute('data-fact') || el.hasAttribute('data-le-skip')) return false;
    var idn = String(el.id || '') + ' ' + String(el.getAttribute('name') || '');
    var label = txt(el);
    if (NOT_ADDR.test(label) && !ADDR_WORDS.test(label)) return false;
    if (/addr|jibun/i.test(idn)) return true;
    return ADDR_WORDS.test(label);
  }
  function hasIconNear(el) {
    try {
      var par = el.parentNode;
      if (!par) return false;
      if (par.querySelector('svg')) return true;
      if (par.querySelector('.hr-pin,.icon,.pin')) return true;
    } catch (e) { }
    return false;
  }
  function nicePlaceholder(el) {
    var ph = String(el.getAttribute('placeholder') || '');
    if (el.tagName !== 'INPUT') return;
    if (!ph) {
      if (/addr|jibun/i.test(String(el.id || ''))) el.setAttribute('placeholder', '여기에 분석할 주소를 입력하세요');
      return;
    }
    if (ADDR_WORDS.test(ph)) return;
    if (/^예\s*[:)]/.test(ph)) el.setAttribute('placeholder', '주소 입력 예: ' + ph.replace(/^예\s*[:)]\s*/, ''));
    else if (ph.length <= 28) el.setAttribute('placeholder', '여기에 주소를 입력하세요 — ' + ph);
  }

  function decorate(el) {
    if (!el) return;
    if (el.__leAddr === 1) return;
    if (!looksLikeAddr(el)) return;
    el.__leAddr = 1;
    el.classList.add('le-addr');
    el.setAttribute('data-le-addr', STYLE_VER);
    nicePlaceholder(el);
    /* 화면에 아직 없던 입력창(접힌 패널·모달 안)은 열린 뒤 한 번 더 확인합니다 */
    try {
      if (el.getBoundingClientRect && el.getBoundingClientRect().height === 0) {
        var tries = +(el.getAttribute('data-le-tries') || 0);
        if (tries < 4) {
          el.setAttribute('data-le-tries', String(tries + 1));
          setTimeout(function () {
            el.classList.remove('le-ic');
            el.__leAddr = 0;
            decorate(el);
          }, 1400);
        }
      }
    } catch (eM) { }
    if (el.tagName === 'INPUT' && !hasIconNear(el)) el.classList.add('le-ic');
    if (el.tagName === 'INPUT' && CENTER_IDS[String(el.id || '')]) el.classList.add('le-center');
  }

  function scan(root) {
    var r = root || doc;
    if (!r.querySelectorAll) return;
    if (r.tagName === 'INPUT' || r.tagName === 'TEXTAREA') decorate(r);
    var list = r.querySelectorAll('input,textarea');
    for (var i = 0; i < list.length; i++) decorate(list[i]);
  }

  function flash(el) {
    if (!el || !el.classList) return;
    el.classList.remove('le-flash');
    /* 한 번 더 붙여 애니메이션이 다시 돌게 합니다 */
    void el.offsetWidth;
    el.classList.add('le-flash');
    setTimeout(function () { el.classList.remove('le-flash'); }, 1900);
  }

  function start() {
    injectCss();
    scan(doc);
    /* JS가 나중에 만드는 주소창(계약서 체크·임장·주소 찾기·리포트)도 처리 */
    if (global.MutationObserver) {
      /* 페이지를 만드는 동안 여러 묶음이 연달아 들어옵니다 — 묶음마다 바로 돌리면
         타이머 동안 들어온 새 입력창을 놓치므로, 추가된 노드를 모아 한 번에 훑습니다. */
      var queue = [], timer = null;
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var an = muts[i].addedNodes || [];
          for (var j = 0; j < an.length; j++) {
            var n = an[j];
            if (n && n.nodeType === 1) queue.push(n);
          }
        }
        if (timer) return;
        timer = setTimeout(function () {
          timer = null;
          var q = queue; queue = [];
          for (var k = 0; k < q.length; k++) scan(q[k]);
        }, 240);
      });
      try { mo.observe(doc.body || doc.documentElement, { childList: true, subtree: true }); } catch (e) { }
      /* 섹터·모달을 여는 순간에도 한 번 더 확인 (관찰자가 놓친 경우 대비) */
      doc.addEventListener('click', function (ev) {
        var t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest('.bdnav-t,.rl-tool,.hub-tcard,[data-bp],a[href^="#board-"]')) setTimeout(function () { scan(doc); }, 500);
      }, true);
    }
  }

  global.LLANO_ADDR_EMPH = { scan: scan, flash: flash, style: STYLE_VER };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof window !== 'undefined' ? window : globalThis);
