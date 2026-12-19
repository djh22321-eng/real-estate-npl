/*!
 * 라노 (LLANO) 안드로이드 앱 다운로드 버튼 — 홈페이지 공용 스크립트 (2026-12-19)
 *
 * ① 페이지에 스크립트 한 줄:
 *      <script src="/llano-app-download.js" defer></script>
 * ② 버튼 자리에 앵커 하나(문구는 페이지에 맞게):
 *      <a class="ll-dl-btn" data-llano-dl data-llano-dl-style="ai" href="/ai/download/llano-1.0.0.apk" download>
 *        <span class="ll-dl-ico">⬇</span>
 *        <span class="ll-dl-tx"><b data-llano-dl-label>안드로이드 앱 다운로드</b>
 *          <small data-llano-dl-sub>APK · v1.0.0 · 4.1MB · Android 7.0+</small></span>
 *      </a>
 *
 * ▶ 플레이스토어 승인 후 전환: 아래 CONFIG.mode 를 'store' 로 바꾸기만 하면
 *   세 페이지의 모든 [data-llano-dl] 버튼이 구글 플레이 링크 · 문구로 자동 전환됩니다.
 *   (버튼을 다시 만들 필요 없음 — 한 줄 변경)
 */
(function () {
  'use strict';

  var CONFIG = {
    // 'direct' = 홈페이지에서 APK 바로 내려받기 · 'store' = Google Play로 보내기
    mode: 'direct',
    apkUrl: '/ai/download/llano-1.0.0.apk',
    apkVersion: '1.0.0',
    apkSize: '4.1MB',
    playUrl: 'https://play.google.com/store/apps/details?id=kr.co.llano.app',
    directLabel: '안드로이드 앱 다운로드',
    directSub: 'APK · v1.0.0 · 4.1MB · Android 7.0+',
    storeLabel: 'Google Play에서 받기',
    storeSub: 'Android · 정식 출시'
  };

  window.LLANO_APP_DOWNLOAD = CONFIG;

  function isAndroid() {
    return /Android/i.test(navigator.userAgent || '');
  }

  function injectCss() {
    if (document.getElementById('llano-app-dl-css')) return;
    var css = ''
      + '.ll-dl-btn{display:flex!important;align-items:center;gap:12px;width:100%;box-sizing:border-box;'
      + 'padding:14px 18px;border-radius:16px;text-decoration:none!important;cursor:pointer;'
      + 'background:linear-gradient(135deg,#065F46 0%,#0A7C5A 100%);color:#fff!important;'
      + 'border:1px solid rgba(170,245,210,.32);box-shadow:0 14px 30px -18px rgba(0,0,0,.7);'
      + 'font-family:inherit;line-height:1.25;transition:transform .12s ease,filter .12s ease}'
      + '.ll-dl-btn:hover{filter:brightness(1.06)}'
      + '.ll-dl-btn:active{transform:translateY(1px)}'
      + '.ll-dl-btn .ll-dl-ico{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;'
      + 'background:rgba(255,255,255,.16);font-size:19px;line-height:1}'
      + '.ll-dl-btn .ll-dl-tx{display:flex;flex-direction:column;min-width:0;text-align:left}'
      + '.ll-dl-btn b{display:block;font-size:15.5px;font-weight:900;letter-spacing:-.01em;color:inherit!important}'
      + '.ll-dl-btn small{display:block;margin-top:3px;font-size:11.5px;font-weight:600;opacity:.86;color:inherit!important}'
      /* / (라노 부동산 허브) — 골드 버튼 */
      + '.ll-dl-btn[data-llano-dl-style="root"]{background:linear-gradient(135deg,#F5DC93 0%,#D9B45A 100%)!important;'
      + 'color:#0b1c13!important;border:1px solid rgba(255,255,255,.55)!important;box-shadow:0 12px 26px -16px rgba(0,0,0,.55)}'
      + '.ll-dl-btn[data-llano-dl-style="root"] .ll-dl-ico{background:rgba(11,28,19,.12)}'
      + '.ll-dl-btn[data-llano-dl-style="root"]{padding:12px 14px;gap:10px}'
      + '.ll-dl-btn[data-llano-dl-style="root"] .ll-dl-ico{background:rgba(11,28,19,.12);width:34px;height:34px;font-size:17px}'
      + '.ll-dl-btn[data-llano-dl-style="root"] b{font-size:14px}'
      + '.ll-dl-btn[data-llano-dl-style="root"] small{font-size:10.5px;white-space:nowrap}'
      /* /ai/ — 설치 시트 안 카드 */
      + '.ll-dl-btn[data-llano-dl-style="ai"]{margin:4px 0 14px}'
      /* /group/ — 다크 그린 + 골드 테두리 */
      + '.ll-dl-btn[data-llano-dl-style="group"]{background:linear-gradient(135deg,rgba(13,42,31,.96),rgba(18,58,42,.96))!important;'
      + 'color:#F1DFAE!important;border:1px solid rgba(214,183,91,.62)!important;box-shadow:0 14px 30px -18px rgba(0,0,0,.8)}'
      + '.ll-dl-btn[data-llano-dl-style="group"] .ll-dl-ico{background:rgba(214,183,91,.16);color:#F1DFAE}'
      + '.ll-dl-btn[data-llano-dl-style="group"] b{color:#F1DFAE!important}'
      + '.ll-dl-btn[data-llano-dl-style="group"] small{color:#CDE7D8!important}'
      /* /group/ 헤더·푸터용 작은 칩 */
      + '.ll-dl-chip{display:inline-flex!important;align-items:center;gap:6px;padding:7px 14px;border-radius:99px;'
      + 'text-decoration:none!important;font-weight:800;font-size:12.5px;white-space:nowrap;'
      + 'background:rgba(214,183,91,.12);border:1px solid rgba(214,183,91,.58);color:#F1DFAE!important}'
      + '.ll-dl-chip:hover{background:rgba(214,183,91,.22)}'
      /* 안드로이드가 아닐 때 안내 토스트 */
      + '#llanoDlToast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;'
      + 'max-width:min(92vw,430px);padding:13px 18px;border-radius:14px;background:rgba(7,28,20,.97);'
      + 'color:#E7F7EF;font-size:13px;line-height:1.6;font-weight:600;text-align:center;'
      + 'border:1px solid rgba(214,183,91,.5);box-shadow:0 24px 60px -30px #000;display:none}'
      + '#llanoDlToast.on{display:block}';
    var st = document.createElement('style');
    st.id = 'llano-app-dl-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function toast(msg) {
    var t = document.getElementById('llanoDlToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'llanoDlToast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.classList.remove('on'); }, 4200);
  }

  function apply() {
    injectCss();
    var store = CONFIG.mode === 'store' && !!CONFIG.playUrl;
    var els = document.querySelectorAll('[data-llano-dl],[data-llano-dl-chip]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var href = store ? CONFIG.playUrl : CONFIG.apkUrl;
      el.setAttribute('href', href);
      if (store) {
        el.removeAttribute('download');
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener');
      } else {
        el.setAttribute('download', 'llano-' + CONFIG.apkVersion + '.apk');
        el.removeAttribute('target');
      }
      el.setAttribute('data-llano-dl-mode', store ? 'store' : 'direct');
      var lab = el.querySelector('[data-llano-dl-label]');
      if (lab) lab.textContent = store ? CONFIG.storeLabel : CONFIG.directLabel;
      var sub = el.querySelector('[data-llano-dl-sub]');
      if (sub) sub.textContent = store ? CONFIG.storeSub : CONFIG.directSub;
    }
  }

  // 안드로이드가 아닌 기기에서 APK 버튼을 누르면 한 번 안내 (내려받기는 그대로 진행)
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-llano-dl],[data-llano-dl-chip]');
    if (!el) return;
    if (CONFIG.mode === 'store') return;
    if (isAndroid()) return;
    toast('안드로이드용 설치 파일(APK)입니다. 아이폰은 사파리 공유 → 홈 화면에 추가로 설치해 주세요.');
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();

  CONFIG.refresh = apply;
})();
