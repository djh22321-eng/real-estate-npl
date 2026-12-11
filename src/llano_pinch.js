/* ══════════════════════════════════════════════════════════════════════════
   라노 — 두 손가락 핀치 줌 + 「🔍 100%」 배지  (2026-12-11)
   · 인앱 브라우저(안드로이드 WebView)·홈 화면 앱(PWA)·삼성 인터넷처럼
     브라우저 자체 핀치 줌이 막힌 곳에서도, 두 손가락을 쥐었다 펴면
     화면이 55%~220% 사이에서 바로 커지고 작아집니다.
   · 방식: html 한 겹에 zoom — 배치·기능·모션은 그대로 두고 화면 전체만 키우거나 줄임.
   · 한 손가락 터치는 절대 건드리지 않습니다(스크롤·탭·버튼 그대로).
   · 왼쪽 아래 작은 「🔍 100%」를 누르면 100% → 125% → 75% → 100% 순서로 바뀝니다.
   · 지도처럼 스스로 줌을 쓰는 영역은 [data-pinch-off] 로 표시해 두면 그 안에서는
     이 기능이 손대지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  if (window.__llanoPinch) return;
  window.__llanoPinch = true;

  var MIN = 0.55, MAX = 2.2, PRESETS = [1, 1.25, 0.75];
  var root = document.documentElement;
  var scale = 1;
  var px = null;            /* 핀치 시작 상태 {d0, s0} */
  var btn = null;
  var raf = 0, pending = null;

  function clamp(v) {
    v = Math.round(v * 100) / 100;
    return v < MIN ? MIN : (v > MAX ? MAX : v);
  }

  function nextPreset() {
    for (var i = 0; i < PRESETS.length; i++) {
      if (Math.abs(PRESETS[i] - scale) < 0.02) return PRESETS[(i + 1) % PRESETS.length];
    }
    return 1; /* 손가락으로 맞춘 값이면 먼저 100% 로 */
  }

  function paint() {
    if (!btn) return;
    var pct = Math.round(scale * 100);
    var tx = btn.querySelector('.lz-tx');
    if (tx) tx.textContent = pct + '%';
    btn.setAttribute('aria-label', '화면 ' + pct + '% — 누르면 ' + Math.round(nextPreset() * 100) + '%로');
    btn.setAttribute('title', '🔍 화면 ' + pct + '%');
  }

  function flush() {
    raf = 0;
    if (pending === null) return;
    var v = pending;
    pending = null;
    if (v === 1) root.style.zoom = ''; else root.style.zoom = String(v);
    if (root.classList) root.classList.toggle('lz-big', v > 1.001);
  }

  function set(v) {
    scale = clamp(v);
    pending = scale;
    if (!raf) raf = (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(flush);
    paint();
  }

  function dist(t) {
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx * dx + dy * dy) || 0;
  }

  function exempt(el) {
    return !!(el && el.closest && el.closest('[data-pinch-off],.maplibregl-map,.maplibregl-canvas,.llano-map'));
  }

  /* ── 두 손가락만 ── */
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 2 || exempt(e.target)) { px = null; return; }
    var d = dist(e.touches);
    if (!d) { px = null; return; }
    px = { d0: d, s0: scale };
  }, { passive: true });

  window.addEventListener('touchmove', function (e) {
    if (!px || e.touches.length !== 2) return;
    var d = dist(e.touches);
    if (!d || !px.d0) return;
    if (e.cancelable !== false) e.preventDefault();   /* 브라우저 기본 핀치 줌과 겹치지 않게 */
    set(px.s0 * d / px.d0);
  }, { passive: false });

  ['touchend', 'touchcancel'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      if (!px) return;
      if (e.touches && e.touches.length >= 2) return;
      px = null;
    }, { passive: true });
  });

  /* ── 작은 배지 버튼 ── */
  var CSS = ''
    + 'html,body{touch-action:pan-x pan-y pinch-zoom}'
    + '.lz-btn{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:8800;'
    + 'display:inline-flex;align-items:center;gap:4px;padding:6px 10px;border-radius:999px;'
    + 'border:1px solid rgba(6,95,70,.22);background:rgba(255,255,255,.94);color:#065F46;'
    + "font:900 11.5px/1 -apple-system,BlinkMacSystemFont,'Malgun Gothic',system-ui,sans-serif;"
    + 'letter-spacing:-.02em;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;'
    + 'box-shadow:0 6px 16px -8px rgba(6,95,70,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);'
    + 'transition:transform .12s}'
    + '.lz-btn:active{transform:scale(.94)}'
    + '.lz-btn .lz-ic{font-size:12px;line-height:1}'
    + '@media print{.lz-btn{display:none!important}}'
    /* 마우스가 있는 PC 화면에서는 브라우저 확대(Ctrl +/-)가 이미 있어 배지를 숨깁니다 */
    + '@media (hover:hover) and (pointer:fine){.lz-btn{display:none}}';

  function mount() {
    if (btn || !document.body) return;
    var st = document.createElement('style');
    st.id = 'llano-pinch-css';
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);

    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'llanoZoomBtn';
    btn.className = 'lz-btn';
    btn.innerHTML = '<span class="lz-ic" aria-hidden="true">🔍</span><span class="lz-tx">100%</span>';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      set(nextPreset());
    });
    document.body.appendChild(btn);
    paint();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.LlanoZoom = {
    set: set,
    step: function () { set(nextPreset()); },
    get: function () { return scale; }
  };
})();
