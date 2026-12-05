/* ===== 라노 앱 설치(PWA) — 공통 동작 =====
   2026-12-04 최초 · 2026-12-05 카톡·링크 공유 / 아이콘 다운로드 추가
   · [data-pwa-install] 를 누르면: 안드로이드 크롬이면 설치창을 바로 띄우고,
     그 외(아이폰·PC·설치창 미지원)에는 단계별 설치 안내를 보여 줍니다.
   · [data-pwa-share] 를 누르면: 휴대폰은 공유 시트(카카오톡·문자 바로 보내기),
     PC·미지원 환경은 초대 문구+링크를 클립보드에 복사하고 토스트로 안내합니다.
   · 플레이 스토어 정식 링크는 data-playstore 에 주소만 넣으면 연결됩니다.
*/
(function () {
  var PLAY_STORE_URL = ''; // 예: 'https://play.google.com/store/apps/details?id=kr.co.llano.app'
  var SHARE_URL = 'https://llano.co.kr/';
  var SHARE_TITLE = '라노(LLANO) — 주말 임장 필수 앱';
  var SHARE_TEXT = '주소만 넣으면 경매·공매·실거래가 1초 분석! 휴대폰 홈 화면에 바로 설치하세요.';
  var deferred = null;
  var installed = false;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isAndroid() { return /Android/i.test(navigator.userAgent); }
  function isMobile() {
    return isIOS() || isAndroid() || (navigator.maxTouchPoints > 1 && /Mobile|Tablet/i.test(navigator.userAgent));
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#pwaToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pwaToast';
      t.className = 'pwa-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.innerHTML = '<b>✅</b><span>' + msg + '</span>';
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3400);
  }

  /* ---------- 카톡·링크 공유 ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  function shareInvite() {
    // 카카오톡(안드로이드)은 text에 들어 있는 주소와 url을 각각 붙여 같은 링크가 두 번 나옵니다.
    //  → 공유 시트에는 text(주소 없이) + url 한 번만 넘깁니다. (2026-12-05)
    var payload = { title: SHARE_TITLE, text: SHARE_TEXT, url: SHARE_URL };
    if (isMobile() && navigator.share) {
      navigator.share(payload).catch(function (e) {
        if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) return; // 사용자가 취소한 경우
        fallbackCopy();
      });
      return;
    }
    // PC·데스크톱은 OS 공유창이 떠도 카카오톡으로 바로 가지 않으므로 복사+토스트로 안내합니다.
    fallbackCopy();
  }

  function fallbackCopy() {
    var full = SHARE_TEXT + '\n' + SHARE_URL;
    copyText(full).then(function () {
      toast('초대 링크가 복사됐어요! 카카오톡에 붙여넣기 하세요');
    }).catch(function () {
      window.prompt('아래 문구를 복사해 카카오톡에 붙여넣으세요.', full);
    });
  }

  /* ---------- 모달 뼈대 ---------- */
  function buildModal() {
    if ($('#pwaModal')) return;
    var box = document.createElement('div');
    box.className = 'pwa-modal';
    box.id = 'pwaModal';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '라노 앱 설치 안내');
    box.innerHTML =
      '<div class="pwa-modal-bd" data-pwa-close></div>' +
      '<div class="pwa-card" role="document">' +
        '<button class="pwa-close" type="button" data-pwa-close aria-label="닫기">✕</button>' +
        '<div class="pwa-head">' +
          '<img src="./icons/icon-192.png" alt="라노 앱 아이콘">' +
          '<div><b>라노 앱 설치</b><small>주말 임장 필수 앱 · 주소만 넣으면 1초 분석</small></div>' +
        '</div>' +
        '<div class="pwa-tabs" role="tablist">' +
          '<button class="pwa-tab" type="button" data-pwa-tab="android" role="tab">안드로이드</button>' +
          '<button class="pwa-tab" type="button" data-pwa-tab="ios" role="tab">아이폰</button>' +
          '<button class="pwa-tab" type="button" data-pwa-tab="pc" role="tab">PC</button>' +
        '</div>' +
        '<div class="pwa-pane" data-pwa-pane="android">' +
          '<div class="pwa-sec"><h4><span class="n">1</span>크롬(Chrome)으로 llano.co.kr 접속</h4>' +
            '<ul class="pwa-steps">' +
              '<li><span class="ic">📱</span><span>휴대폰 <b>크롬</b> 주소창에 <b>llano.co.kr</b> 입력</span></li>' +
              '<li><span class="ic">⋮</span><span>오른쪽 위 <b>⋮</b> 메뉴를 눌러 <b>[앱 설치]</b> 또는 <b>[홈 화면에 추가]</b> 선택</span></li>' +
              '<li><span class="ic">✅</span><span><b>[설치]</b>를 누르면 홈 화면에 라노 아이콘이 생깁니다</span></li>' +
            '</ul>' +
          '</div>' +
          '<div class="pwa-hint">안내 문구가 안 보이면 이 화면의 <b>📲 앱 설치하기</b> 버튼을 한 번 더 눌러 주세요. 크롬이 설치 창을 바로 띄워 드립니다.</div>' +
        '</div>' +
        '<div class="pwa-pane" data-pwa-pane="ios">' +
          '<div class="pwa-sec"><h4><span class="n">1</span>사파리(Safari)로 llano.co.kr 접속</h4>' +
            '<ul class="pwa-steps">' +
              '<li><span class="ic">🧭</span><span>아이폰은 <b>사파리</b>에서만 설치됩니다 (크롬·네이버앱 불가)</span></li>' +
              '<li><span class="ic">⬆️</span><span>화면 아래 <b>공유 버튼</b>(네모에 화살표)을 누릅니다</span></li>' +
              '<li><span class="ic">➕</span><span>목록에서 <b>[홈 화면에 추가]</b>를 선택하고 <b>[추가]</b></span></li>' +
            '</ul>' +
          '</div>' +
          '<div class="pwa-ios-tip">✔ 추가하면 아이폰 홈 화면에 라노 아이콘이 생기고, 앱처럼 전체 화면으로 열립니다.</div>' +
        '</div>' +
        '<div class="pwa-pane" data-pwa-pane="pc">' +
          '<div class="pwa-sec"><h4><span class="n">1</span>크롬·엣지로 설치</h4>' +
            '<ul class="pwa-steps">' +
              '<li><span class="ic">💻</span><span>주소창 오른쪽 <b>설치 아이콘</b>(모니터에 화살표)을 누릅니다</span></li>' +
              '<li><span class="ic">✅</span><span><b>[설치]</b>를 누르면 바탕화면·시작 메뉴에 라노 앱이 생깁니다</span></li>' +
            '</ul>' +
          '</div>' +
          '<div class="pwa-hint">PC에서는 휴대폰처럼 전체 화면 창으로 열려, 다른 창과 섞이지 않고 편하게 쓸 수 있습니다.</div>' +
        '</div>' +
        '<div class="pwa-share-row">' +
          '<button class="pwa-share-btn" type="button" data-pwa-share>📤 카톡·링크 보내기</button>' +
          '<a class="pwa-icon-btn" href="./icons/icon-512.png" download="라노_앱아이콘.png">🖼️ 라노 아이콘 다운</a>' +
        '</div>' +
        '<button class="pwa-play" type="button" data-pwa-play aria-disabled="true">▶ 플레이 스토어 (준비 중)</button>' +
        '<div class="pwa-law">라노는 접수·정회원 이용 때 이름·연락처·이메일·입금자명만 받고 AES-256으로 암호화합니다. ' +
          '<a href="./privacy.html" target="_blank" rel="noopener">개인정보처리방침 보기 →</a></div>' +
      '</div>';
    document.body.appendChild(box);

    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-pwa-close]')) closeModal();
      if (e.target.closest('[data-pwa-share]')) shareInvite();
    });
    $$('[data-pwa-tab]', box).forEach(function (t) {
      t.addEventListener('click', function () { showTab(t.getAttribute('data-pwa-tab')); });
    });
    var play = $('[data-pwa-play]', box);
    if (PLAY_STORE_URL) {
      play.setAttribute('aria-disabled', 'false');
      play.textContent = '▶ 플레이 스토어에서 설치';
      play.addEventListener('click', function () { window.open(PLAY_STORE_URL, '_blank', 'noopener'); });
    }
  }

  function showTab(name) {
    $$('[data-pwa-tab]').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-pwa-tab') === name);
      t.setAttribute('aria-selected', t.getAttribute('data-pwa-tab') === name ? 'true' : 'false');
    });
    $$('[data-pwa-pane]').forEach(function (p) {
      p.classList.toggle('on', p.getAttribute('data-pwa-pane') === name);
    });
  }

  function openModal() {
    buildModal();
    var name = isIOS() ? 'ios' : (isAndroid() ? 'android' : 'pc');
    if (!isIOS() && !isAndroid()) name = 'pc';
    showTab(name);
    $('#pwaModal').classList.add('on');
    document.documentElement.style.overflow = 'hidden';
  }
  function closeModal() {
    var m = $('#pwaModal');
    if (!m) return;
    m.classList.remove('on');
    document.documentElement.style.overflow = '';
  }

  /* ---------- 설치 실행 ---------- */
  /* 이미 설치된 경우 — 설치·공유 모달을 다시 띄우지 않고 '앱 화면'으로만 이동합니다. */
  function openApp() {
    if (isStandalone()) {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      toast('라노 앱으로 열려 있습니다');
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e2) { /* 무시 */ }
      return;
    }
    // 브라우저에서 열려 있으면 설치된 앱 아이콘으로 열도록 안내합니다(공유·설치 안내와 분리).
    toast('앱이 설치돼 있습니다 · 홈 화면의 <b>라노</b> 아이콘을 누르면 앱으로 열립니다');
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e3) { window.scrollTo(0, 0); }
  }

  function runInstall() {
    if (installed || isStandalone()) { openApp(); return; }
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (c) {
        if (c && c.outcome === 'accepted') markInstalled(true);
        deferred = null;
        syncButtons();
      }).catch(function () { deferred = null; });
      return;
    }
    openModal();
  }

  function markInstalled(done) {
    installed = !!done;
    // 이미 설치된 기기에서는 '설치하기' 버튼을 중복으로 바꿔 달지 않고 숨깁니다(2026-12-05).
    $$('[data-pwa-install]').forEach(function (b) {
      var card = b.closest('.appdl');
      if (card) card.classList.add('appdl-done');
      b.setAttribute('aria-hidden', 'true');
      b.style.display = 'none';
    });
  }

  function syncButtons() {
    $$('[data-pwa-install]').forEach(function (b) {
      b.disabled = false;
      b.removeAttribute('aria-disabled');
    });
  }

  function boot() {
    buildModal();

    // 안드로이드 크롬 설치창 잡아 두기
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
      syncButtons();
    });
    window.addEventListener('appinstalled', function () {
      deferred = null;
      markInstalled(true);
      closeModal();
    });

    $$('[data-pwa-install]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        runInstall();
      });
    });

    $$('[data-pwa-share]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        shareInvite();
      });
    });

    $$('[data-playstore]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (!PLAY_STORE_URL) {
          e.preventDefault();
          openModal();
        } else {
          a.setAttribute('href', PLAY_STORE_URL);
        }
      });
    });

    if (isStandalone() || window.matchMedia('(display-mode: standalone)').matches) markInstalled(true);

    if (isIOS()) {
      var mini = $('.pwa-mini');
      if (mini) mini.title = '아이폰은 사파리 공유 → 홈 화면에 추가로 설치합니다';
    }

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 서비스 워커 등록
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  window.LLANO_PWA = {
    open: openModal,
    close: closeModal,
    share: shareInvite,
    toast: toast,
    hasPrompt: function () { return !!deferred; }
  };
})();
