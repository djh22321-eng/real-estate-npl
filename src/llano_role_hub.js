/* ============================================================================
   LLANO — 이용자 목적별 4가지 맞춤 바로가기 목차 동작  (2026-12-10)
   · 카드(🏢 공인중개사 / 🏠 개인·매수자 / ⚖️ 경매·공매 / 💼 NPL)를 누르면
     그 이용자에게 필요한 도구 목록(.rl-pane)이 그 자리에서 펼쳐집니다.
   · '주소 바로 입력' 도구는 메인 검색창(#heroAddr)으로 커서를 옮깁니다.
   · 섹터 이동 링크(#board-s11 등)는 페이지의 기존 해시 이동을 그대로 씁니다.
   ========================================================================== */
(function () {
  'use strict';

  function each(sel, fn, root) {
    Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn);
  }

  function bind() {
    var hub = document.getElementById('roleHub');
    if (!hub || hub.dataset.rlWired === '1') return;
    hub.dataset.rlWired = '1';

    var cards = hub.querySelectorAll('.rl-card');
    var panes = hub.querySelectorAll('.rl-pane');

    function closeAll() {
      Array.prototype.forEach.call(cards, function (c) {
        c.setAttribute('aria-expanded', 'false');
        c.setAttribute('aria-selected', 'false');
      });
      Array.prototype.forEach.call(panes, function (p) { p.classList.remove('on'); });
    }
    function open(role) {
      closeAll();
      var card = hub.querySelector('.rl-card[data-role="' + role + '"]');
      var pane = document.getElementById('rl-pane-' + role);
      if (!card || !pane) return;
      card.setAttribute('aria-expanded', 'true');
      card.setAttribute('aria-selected', 'true');
      pane.classList.add('on');
      try {
        var top = pane.getBoundingClientRect().top + (window.pageYOffset || 0) - 70;
        if (pane.getBoundingClientRect().top > window.innerHeight * 0.75) {
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      } catch (e) { }
    }

    each('.rl-card', function (card) {
      card.addEventListener('click', function () {
        var role = card.getAttribute('data-role');
        var pane = document.getElementById('rl-pane-' + role);
        if (pane && pane.classList.contains('on')) { closeAll(); return; }
        open(role);
      });
    });

    /* 주소 바로 입력 — 메인 검색창(#heroAddr)으로 커서 이동 */
    each('.rl-tool[data-rl-hero]', function (b) {
      b.addEventListener('click', function () {
        var inp = document.getElementById('heroAddr');
        if (!inp) return;
        try {
          var top = inp.getBoundingClientRect().top + (window.pageYOffset || 0) - 90;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        } catch (e) { }
        try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); }
      });
    });

    /* 섹터 링크(#board-…)·서브 앵커(#selfserve)는 브라우저 기본 해시 이동을 그대로 사용 */
    each('.rl-tool[href^="#"]', function (a) {
      a.addEventListener('click', function () {
        var id = String(a.getAttribute('href') || '').replace(/^#/, '');
        if (!id) return;
        if (!document.getElementById(id)) {
          /* 앵커 id 가 없으면(해시 별칭만 있는 경우) 주소만 바꿔 페이지 라우터가 처리하게 둡니다 */
          try { location.hash = '#' + id; } catch (e) { }
        }
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  window.addEventListener('hashchange', function () { setTimeout(bind, 80); });

  window.LLANO_ROLE_HUB = { version: '1.0', bind: bind };
})();
