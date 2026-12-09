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
      /* 목적 카드를 열면 메인 주소창을 화면 가운데로 데려와 잠시 강조합니다 (2026-12-10) */
      setTimeout(function () { try { spotlightHero(); } catch (e) { } }, 420);
    }

    /* 메인 주소창(#heroAddr)을 화면 가운데로 부드럽게 스크롤 + 잠시 강조 + 커서 */
    function spotlightHero() {
      var inp = document.getElementById('heroAddr');
      if (!inp) return;
      var box = (inp.closest && inp.closest('.hr-field')) || inp.parentNode || inp;
      function centerIt(mode) {
        try {
          var r = inp.getBoundingClientRect();
          var want = Math.max(80, (window.innerHeight - r.height) / 2);
          window.scrollTo({ top: Math.max(0, r.top + (window.pageYOffset || 0) - want), behavior: mode });
        } catch (e) { }
      }
      centerIt('smooth');
      /* 카드 펼침 스크롤이 겹쳐도 가운데로 확실히 오도록 한 번 더 자리를 잡습니다 */
      clearTimeout(inp._lrhTimer);
      inp._lrhTimer = setTimeout(function () {
        try {
          var r2 = inp.getBoundingClientRect();
          var want2 = Math.max(80, (window.innerHeight - r2.height) / 2);
          if (Math.abs(r2.top - want2) > 120) centerIt('auto');
        } catch (e) { }
      }, 950);
      try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) { } }
      try {
        box.classList.remove('hr-spot');
        void box.offsetWidth;
        box.classList.add('hr-spot');
        clearTimeout(box._hrSpotTimer);
        box._hrSpotTimer = setTimeout(function () { box.classList.remove('hr-spot'); }, 2600);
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

    /* 주소 바로 입력 — 메인 검색창(#heroAddr)을 화면 가운데로 데려오고 잠시 강조 + 커서 */
    each('.rl-tool[data-rl-hero]', function (b) {
      b.addEventListener('click', function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        spotlightHero();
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

  window.LLANO_ROLE_HUB = { version: '1.1', bind: bind, spotlightHero: function () { try { spotlightHero(); } catch (e) { } } };
})();
