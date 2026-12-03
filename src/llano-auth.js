/* ============================================================================
   LLANO — 회원 · 관리자 전용 잠금 (2026-12-01)
   ----------------------------------------------------------------------------
   · 관리자 : 주소에 #admin 으로 들어오거나, [관리자 로그인]에서 PIN 2026 입력
              → localStorage.llano_admin = '1'
   · 정회원 : ?member=1 로 들어오거나 localStorage.llano_member = '1'
   · 비회원 : 화면·추천 물건·샘플은 그대로 볼 수 있고,
              직접 주소 조회 · 정밀 분석 · 1장 인쇄 · PDF/HTML 저장 · 등기부 판독은
              API 호출 전에 막고 가입 안내 모달만 띄웁니다(계산표에 옛 예시값이 남지 않습니다).
   · 예전 키(llanoMember · llano_admin_auth_v1)도 함께 인정해
     5종 계산기(src/diag5.js)의 회원 판정과 상태가 어긋나지 않게 합니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var PIN = '2026';
  var MEMBER_KEY = 'llano_member';
  var ADMIN_KEY = 'llano_admin';
  var OLD_MEMBER_KEY = 'llanoMember';
  var OLD_ADMIN_SESSION = 'llano_admin_auth_v1';
  var JOIN_PRICE = '19,000원';
  var LIST_PRICE = '49,000원';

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

  function isAdmin() {
    if (lsGet(ADMIN_KEY) === '1') return true;
    if (ssGet(OLD_ADMIN_SESSION) === '1') return true;
    if (/(^|#|&)admin\b/.test(hash()) || /[?&]admin=1(&|$)/.test(search())) {
      persistAdmin();
      return true;
    }
    return false;
  }

  function isMember() {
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
  function persistAdmin() {
    lsSet(ADMIN_KEY, '1');
    ssSet(OLD_ADMIN_SESSION, '1');
  }
  function logoutAdmin() {
    lsDel(ADMIN_KEY);
    ssDel(OLD_ADMIN_SESSION);
  }
  function logoutMember() {
    lsDel(MEMBER_KEY);
    lsDel(OLD_MEMBER_KEY);
  }

  function isAuthorized() { return isAdmin() || isMember(); }
  function stateLabel() {
    if (isAdmin()) return { cls: 'admin', icon: '', text: '관리자' };
    if (isMember()) return { cls: 'member', icon: '💎', text: '정회원' };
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
      '.la-chip.member{background:#EFF6FF;color:#1D4ED8;border-color:#BFDBFE}',
      '.la-chip.admin{background:transparent;color:#475569;border-color:transparent;font-weight:700;font-size:12px;padding:2px 2px;letter-spacing:-.01em;text-decoration:underline;text-underline-offset:3px;min-height:0;height:auto}',
      '.la-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 11px;border-radius:10px;border:1.5px solid #CBD5E1;background:#fff;color:#1E293B;font-size:12.5px;font-weight:800;cursor:pointer;white-space:nowrap;text-decoration:none}',
      '.la-btn:hover{background:#EFF6FF;border-color:#93C5FD;color:#1D4ED8}',
      '.la-btn.join{background:#1D4ED8;border-color:#1D4ED8;color:#fff}',
      '.la-btn.join:hover{background:#1E40AF;color:#fff}',
      '.la-btn b{font-weight:900}',
      '.la-guestlink{display:inline-flex;align-items:center;font-size:12px;font-weight:800;color:#475569;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:2px;white-space:nowrap}',
      '.la-guestlink:hover{color:#1D4ED8}',
      /* 비회원 안내 띠 */
      '.la-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#FFF7ED;border:1.5px solid #FED7AA;border-left:5px solid #EA580C;border-radius:12px;padding:10px 14px;margin:0 0 14px;color:#9A3412;font-size:13px;font-weight:700;line-height:1.6}',
      '.la-strip b{color:#7C2D12;font-weight:900}',
      '.la-strip .la-strip-b{margin-left:auto;background:#EA580C;color:#fff;border:none;border-radius:9px;padding:7px 12px;font-size:12.5px;font-weight:800;cursor:pointer;text-decoration:none;white-space:nowrap}',
      /* 모달 */
      '.la-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:9000;display:grid;place-items:center;padding:18px}',
      '.la-modal{width:min(520px,96vw);background:#fff;border-radius:18px;border:1.5px solid #BFDBFE;box-shadow:0 30px 70px -30px rgba(15,23,42,.75);overflow:hidden}',
      '.la-modal-h{background:linear-gradient(135deg,#1D4ED8,#1E3A8A);color:#fff;padding:18px 20px;font-size:17px;font-weight:900;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}',
      '.la-modal-b{padding:18px 20px 20px;color:#1E293B;font-size:13.5px;line-height:1.75}',
      '.la-modal-b ul{margin:8px 0 12px;padding-left:18px}',
      '.la-modal-b li{margin:3px 0}',
      '.la-price{background:#EFF6FF;border:1.5px solid #BFDBFE;border-radius:12px;padding:12px 14px;font-weight:800;color:#1E3A8A;font-size:13.5px;line-height:1.7}',
      '.la-price b{font-size:18px;font-weight:900;color:#1D4ED8}',
      '.la-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}',
      '.la-actions .la-btn{padding:10px 14px;font-size:13px}',
      '.la-note{font-size:12px;color:#64748B;margin-top:10px}',
      '.la-pin{display:flex;gap:8px;margin-top:12px}',
      '.la-pin input{flex:1;padding:11px 13px;border:1.5px solid #CBD5E1;border-radius:11px;font-size:16px;font-weight:800;letter-spacing:.28em;text-align:center;color:#0F172A}',
      '.la-err{color:#B91C1C;font-size:12.5px;font-weight:800;margin-top:8px;min-height:16px}',
      '.la-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#1D4ED8;color:#fff;padding:12px 18px;border-radius:12px;font-size:13.5px;font-weight:800;z-index:9500;box-shadow:0 18px 40px -20px rgba(29,78,216,.9)}',
      /* index.html 섹션 제목 → 툴 헤더 박스 */
      '.sec-head{max-width:none!important;background:linear-gradient(135deg,#EFF6FF 0%,#FFFFFF 72%);border:1.5px solid #BFDBFE;border-left:5px solid #1D4ED8;border-radius:16px;padding:20px 24px;box-shadow:0 14px 34px -28px rgba(29,78,216,.7);margin-bottom:26px}',
      '.sec-head h2{color:#0F172A!important;margin-top:8px}',
      '.sec-head p{color:#334155}',
      '.sec-head .tag{display:inline-flex;align-items:center;background:#DBEAFE!important;color:#1E3A8A!important;border:1px solid #BFDBFE!important;font-weight:900}',
      /* index.html 섹터 상단 대표 제목 — 같은 톤의 툴 헤더 박스 */
      '.ph-head{background:linear-gradient(135deg,#EFF6FF 0%,#FFFFFF 72%)!important;border:1.5px solid #BFDBFE!important;border-left:5px solid #1D4ED8!important;border-radius:16px!important;padding:18px 22px!important;box-shadow:0 16px 36px -32px rgba(29,78,216,.9);align-items:center!important}',
      '.ph-head h1{color:#0F172A!important}',
      '.ph-eyebrow{color:#1E3A8A!important;font-weight:900!important}',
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
    var h = '<span class="la-slot" data-la-slot>' +
      '<span class="la-chip ' + s.cls + '">' + s.icon + ' ' + s.text + '</span>';
    if (s.cls === 'guest') {
      // 상단 툴바가 두 줄로 처지지 않게 — 배지만 작게 두고, 가입·로그인은 아래 안내 띠에서 받습니다.
      h += '<span class="la-guestlink" data-la="login" role="button" tabindex="0" title="관리자 PIN으로 로그인">로그인</span>';
    } else if (s.cls === 'member') {
      h += '<button type="button" class="la-btn" data-la="logout">로그아웃</button>';
    } else {
      h += '<button type="button" class="la-btn" data-la="logout" style="background:transparent;border:0;color:#64748B;font-size:12px;font-weight:700;padding:4px 6px;text-decoration:underline;text-underline-offset:3px;box-shadow:none">로그아웃</button>';
    }
    return h + '</span>';
  }

  function mountSlot() {
    var host = document.querySelector('[data-auth-slot]') || document.querySelector('#publicTopbar .cta-group') ||
      document.querySelector('.topbar-actions') || document.querySelector('.topbar .wrap');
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
        renderSlot(); paintStrips();
        toast('로그아웃했습니다 · 비회원 보기 전용으로 돌아갑니다');
      };
    });
  }

  /* ---------------------------------------------------------------- 안내 띠 */
  function stripHtml() {
    return '<div class="la-strip" data-la-strip>🔒 <b>직접 주소 조회·정밀 분석·1장 인쇄는 정회원/관리자 전용</b>입니다. ' +
      '추천 물건과 화면은 그대로 보실 수 있습니다.' +
      '<a class="la-strip-b" href="' + joinHref() + '" data-la="join">💎 정회원 가입 (월 ' + JOIN_PRICE + ')</a>' +
      '<button type="button" class="la-strip-b" style="background:#1D4ED8" data-la="login">🔑 관리자 로그인</button></div>';
  }

  // 주소 입력칸이 있는 섹션·블록마다 안내 띠를 붙입니다(비회원일 때만).
  var STRIP_HOSTS = ['#hubGo', '#dSheetAddr', '#pfGo', '#blLookup', '#f1Run', '#obGo', '#c5Addr'];
  function paintStrips() {
    var guest = !isAuthorized();
    STRIP_HOSTS.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      var host = el.closest('section') || el.closest('.card') || el.parentNode;
      if (!host) return;
      if (host.querySelector('.ah-bar')) return;   // 분석기의 주소 바가 자체 안내를 그립니다.
      var have = host.querySelector('[data-la-strip]');
      if (!guest) { if (have) have.parentNode.removeChild(have); return; }
      if (have) return;
      var box = document.createElement('div');
      box.innerHTML = stripHtml();
      host.insertBefore(box.firstChild, host.firstChild);
    });
    // analyzer 의 주소 바(hub)는 자체 안내를 그립니다.
    document.querySelectorAll('[data-la-strip] [data-la="login"]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); openPin(); }; });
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
  function gate(feature) {
    if (isAuthorized()) return true;
    openModal(
      '<div class="la-modal" role="dialog" aria-modal="true" aria-label="정회원 전용 기능">' +
      '<div class="la-modal-h">🔒 정회원·관리자 전용 기능입니다</div>' +
      '<div class="la-modal-b">' +
      '<div><b>' + (feature ? escText(feature) : '주소 조회·정밀 분석') + '</b>은(는) 정회원과 관리자만 실행할 수 있습니다.</div>' +
      '<ul>' +
      '<li>✅ <b>누구나 무료로 보는 것</b> — 메인 화면, 섹터 소개, 추천 물건 1~16번, 샘플 화면</li>' +
      '<li>🔒 <b>정회원·관리자</b> — 주소 조회, 4종 정밀 분석(NPL·경매배당·권리·시세), 개발·인허가 로드맵, 평가·세금, 대출 검색, 5종 1장 계산, A4 1장 요약 인쇄·PDF 저장, 등기부 판독</li>' +
      '</ul>' +
      '<div class="la-price">얼리버드 정회원 <b>월 ' + JOIN_PRICE + '</b><br><span style="font-size:12.5px;font-weight:700;color:#475569">정가 월 ' + LIST_PRICE + ' · 선착순 30명 · 언제든 해지</span></div>' +
      '<div class="la-actions">' +
      '<a class="la-btn join" data-la="join" href="' + joinHref() + '">💎 정회원 가입 (월 ' + JOIN_PRICE + ')</a>' +
      '<button type="button" class="la-btn" data-la="login">🔑 관리자 로그인</button>' +
      '<button type="button" class="la-btn" data-la="close">둘러보기 계속</button>' +
      '</div>' +
      '<div class="la-note">※ 비회원 상태에서는 조회·계산을 실행하지 않으므로 계산표에 예전 예시값이 남지 않습니다.</div>' +
      '</div></div>'
    );
    return false;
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
    function submit() {
      if (String(input.value || '').trim() === PIN) {
        persistAdmin();
        closeModal();
        renderSlot(); paintStrips();
        toast('👑 관리자 모드로 전환했습니다 · 모든 기능이 열립니다');
        try { document.dispatchEvent(new CustomEvent('llano:auth', { detail: { admin: true } })); } catch (e) { /* 무시 */ }
      } else {
        err.textContent = 'PIN이 맞지 않습니다. 다시 확인해 주세요.';
        input.value = '';
        input.focus();
      }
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
    '.ah-go', '.ah-print', '.ah-cand'
  ].join(',');

  function gateLabel(el) {
    if (!el) return '주소 조회·정밀 분석';
    var t = String(el.getAttribute && (el.getAttribute('data-gate') || '') || '');
    if (t) return t;
    if (el.classList && el.classList.contains('ah-print')) return 'A4 1장 요약 인쇄';
    if (el.id === 'btn-rights-addr' || el.closest && el.closest('#rights-addr-card')) return '주소로 권리 조회';
    if (el.id === 'pdf-zone') return '등기부 PDF 판독';
    if (el.id === 'btn-export' || el.id === 'genHtml') return 'HTML 저장';
    if (/print/i.test(el.id || '')) return '인쇄·PDF 저장';
    return '주소 조회·정밀 분석';
  }

  function bindGate() {
    document.addEventListener('click', function (e) {
      if (isAuthorized()) return;
      var el = e.target && e.target.closest ? e.target.closest(GATE_SELECTOR) : null;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      gate(gateLabel(el));
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || isAuthorized()) return;
      var t = e.target;
      if (!t || !t.matches) return;
      if (t.matches('#dSheetAddr,#c5Addr,#rights-addr,#hubAddr,#blAddr,input[type="text"][id$="Addr"],input[type="text"][id$="addr"]')) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        gate('주소 조회·정밀 분석');
      }
    }, true);
  }

  /* ---------------------------------------------------------------- 시작 */
  function init() {
    css();
    renderSlot();
    paintStrips();
    bindGate();
    // 주소(?member=1 · #admin)로 들어온 경우 주소창을 깔끔하게 정리
    try {
      if (global.history && global.history.replaceState && (/([?&]member=1)/.test(search()) || /#admin/.test(hash()))) {
        var clean = search().replace(/([?&])member=1&?/, '$1').replace(/[?&]$/, '').replace(/\?&/, '?');
        global.history.replaceState(null, '', global.location.pathname + clean);
      }
    } catch (e) { /* 무시 */ }
  }

  global.LLANO_AUTH = {
    PIN: PIN,
    isAdmin: isAdmin,
    isMember: isMember,
    isAuthorized: isAuthorized,
    gate: gate,
    openPin: openPin,
    openJoin: function (feature) { gate(feature || '정회원 전용 기능'); },
    stripHtml: stripHtml,
    stateLabel: stateLabel,
    render: function () { renderSlot(); paintStrips(); },
    toast: toast,
    logout: function () { logoutAdmin(); logoutMember(); renderSlot(); paintStrips(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // 늦게 그려지는 화면(분석기 뷰 전환 등)에도 배지·띠를 다시 붙입니다.
  setTimeout(function () { try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ } }, 900);
  document.addEventListener('llano:ready', function () { try { renderSlot(); paintStrips(); } catch (e) { /* 무시 */ } });
})(typeof window !== 'undefined' ? window : globalThis);
