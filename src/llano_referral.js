/* =============================================================================
   라노 LLANO — 친구 초대 리워드 (2026-12-10)
   -----------------------------------------------------------------------------
   · 카톡·문자로 받은 ?ref=LN-XXXX 링크로 들어오면 그 코드를 30일 기억합니다.
   · 지인은 첫 결제 10% 할인 — 19,000원 → 17,100원으로 가입합니다.
     결제창(무통장·카드·전화) 금액이 17,100원으로 바뀝니다.
   · 정회원은 「내 초대 링크 복사 · 카톡 공유하기」로 동료(투자자·중개사)를 부르고,
     동료의 첫 달 결제가 확인되면 내 이용 기간이 +7일 늘어납니다.
   · 초대코드는 회원코드에서 나옵니다(LN-MEM-7K2P → LN-7K2P).
   · 2026-12-10: 화면 좌측 하단에 떠 있던 플로팅 버튼(🎁 지인 초대 15,000원 / 🎁 내 초대 +10일)을
     제거했습니다. 초대 입구는 ① 상단 헤더 '🎁 지인 초대' ② 모바일 ☰ 메뉴 항목
     ③ 로그인·정회원 창 안의 초대 블록 세 곳만 남깁니다. 다시 띄우지 마세요.
   · 서버(llano-api)의 /ref/check · /ref/me 와 짝을 이룹니다.
   ========================================================================== */
(function (global) {
  'use strict';
  var DOC = global.document;
  if (!DOC) return;

  var LS_REF = 'llano_ref_code';
  var LS_REF_AT = 'llano_ref_at';
  var LS_HIDE = 'llano_ref_hide';
  var KEEP_MS = 30 * 24 * 60 * 60 * 1000;
  var REF_PCT = 10;      /* 2026-12-20 — 지인 첫 결제 10% 할인 */
  var PRICE = 19000;
  var SETTLE = 17100;    /* 19,000원 - 10% = 17,100원 */
  function rcut(base) {
    var p = Math.max(0, Number(base) || 0);
    return Math.min(Math.round(p * REF_PCT / 100 / 10) * 10, Math.max(0, p - 1000));
  }
  var SITE = 'https://llano.co.kr';

  var REF = { code: '', valid: false, test: false };
  var STATE = { code: '', invites: 0, extendDays: 7, expireAt: null, loaded: false, error: '' };

  function ls(k, v) {
    try {
      if (v === undefined) return global.localStorage ? global.localStorage.getItem(k) : null;
      if (v === null) { global.localStorage && global.localStorage.removeItem(k); return null; }
      global.localStorage && global.localStorage.setItem(k, String(v));
    } catch (e) { /* 사생활 보호 모드 */ }
    return v;
  }
  function apiBase() {
    try { if (global.LLANO_X4 && global.LLANO_X4.apiBase) return String(global.LLANO_X4.apiBase()).replace(/\/+$/, ''); } catch (e) { /* 기본값 */ }
    try { return String(global.LLANO_API_BASE || ls('llanoApiBase') || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, ''); }
    catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function toast(msg) {
    try { if (global.LLANO_X4 && global.LLANO_X4.toast) { global.LLANO_X4.toast(msg); return; } } catch (e) { /* 아래 */ }
    var el = DOC.getElementById('lrefToast');
    if (!el) {
      el = DOC.createElement('div');
      el.id = 'lrefToast';
      el.className = 'lref-toast';
      DOC.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    global.clearTimeout(el._t);
    el._t = global.setTimeout(function () { el.classList.remove('on'); }, 3400);
  }
  function copy(text) {
    return new Promise(function (res) {
      function fallback() {
        try {
          var ta = DOC.createElement('textarea');
          ta.value = text;
          ta.style.cssText = 'position:fixed;left:-9999px;top:0';
          DOC.body.appendChild(ta); ta.select();
          var ok = DOC.execCommand('copy');
          DOC.body.removeChild(ta);
          res(!!ok);
        } catch (e) { res(false); }
      }
      try {
        if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { res(true); }, fallback);
          return;
        }
      } catch (e) { /* fallback */ }
      fallback();
    });
  }
  function share(title, text, url) {
    try {
      if (global.navigator && navigator.share) {
        navigator.share({ title: title, text: text, url: url }).catch(function () { /* 취소 */ });
        return;
      }
    } catch (e) { /* 아래 */ }
    copy(url).then(function (ok) { toast(ok ? '카카오톡·문자에 붙여 넣으세요. 초대 링크를 복사했습니다.' : '링크를 길게 눌러 복사해 주세요.'); });
  }
  function isMember() {
    try { return ls('llano_member') === '1' || ls('llanoMember') === '1'; } catch (e) { return false; }
  }
  function myCode() {
    try {
      var saved = String(ls('llano_member_code') || '').toUpperCase();
      var m = /^LN-MEM-([A-Z0-9]{4,6})$/.exec(saved);
      if (m) return 'LN-' + m[1];
    } catch (e) { /* 무시 */ }
    return '';
  }
  function refFromUrl() {
    try {
      var m = /[?&]ref=([A-Za-z0-9-]{2,16})/.exec(String(global.location && global.location.search || ''));
      return m ? m[1].toUpperCase() : '';
    } catch (e) { return ''; }
  }
  function stored() {
    var c = String(ls(LS_REF) || '').toUpperCase();
    if (!c) return '';
    var at = Number(ls(LS_REF_AT) || 0);
    if (at && Date.now() - at > KEEP_MS) { ls(LS_REF, null); ls(LS_REF_AT, null); return ''; }
    return c;
  }
  function remember(code) {
    if (!code) return;
    ls(LS_REF, code);
    ls(LS_REF_AT, String(Date.now()));
  }
  function check(code) {
    return global.fetch(apiBase() + '/ref/check?code=' + encodeURIComponent(code), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { return (d && d.ok && d.valid) ? d : null; })
      .catch(function () { return null; });
  }

  /* ────────────────────────────────── 스타일 ─────────────────────────────── */
  function css() {
    if (DOC.getElementById('lref-style')) return;
    var st = DOC.createElement('style');
    st.id = 'lref-style';
    st.textContent = [
      '.lref-bar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;position:relative;z-index:60;',
      '  background:linear-gradient(135deg,#ECFDF5,#D1FAE5);border:1.5px solid #6EE7B7;border-left:6px solid #047857;',
      '  border-radius:12px;padding:10px 14px;margin:10px auto;max-width:1180px;color:#065F46;font-weight:800;',
      '  font-size:14px;line-height:1.55;letter-spacing:-.02em;box-shadow:0 10px 26px -20px rgba(4,120,87,.9)}',
      '.lref-bar .gift{font-size:17px;line-height:1;flex:0 0 auto}',
      '.lref-bar b{color:#065F46;font-weight:900;text-decoration:underline;text-underline-offset:3px}',
      '.lref-bar .cut{background:#047857;color:#fff;border-radius:8px;padding:2px 9px;font-weight:900;white-space:nowrap}',
      '.lref-bar .x{margin-left:auto;border:0;background:transparent;color:#059669;font-size:15px;cursor:pointer;padding:2px 4px;font-family:inherit}',
      '.lref-note{margin:9px 0 13px;padding:9px 12px;border:1.5px dashed #34D399;border-radius:10px;background:#F0FDF4;',
      '  color:#065F46;font-weight:800;font-size:13px;line-height:1.6}',
      '.lref-note em{font-style:normal;color:#047857;font-weight:900}',
      '.lref-head{display:inline-flex;align-items:center;gap:5px;padding:9px 11px;border-radius:7px;border:1.5px solid #6EE7B7;',
      '  background:#ECFDF5;color:#047857;font-weight:900;font-size:12.5px;cursor:pointer;font-family:inherit;white-space:nowrap;',
      '  line-height:1.15;box-shadow:0 2px 8px rgba(4,120,87,.12)}',
      '.lref-head:hover{background:#D1FAE5;border-color:#34D399}',
      '#lrefNav{display:none!important}',
      '.lref-inmodal{margin-top:14px;padding:12px 13px;border:1.5px solid #A7F3D0;border-radius:12px;background:#F0FDF4;text-align:left}',
      '.lref-inmodal .h{display:flex;align-items:center;gap:6px;font-weight:900;color:#065F46;font-size:13.5px;margin-bottom:6px;flex-wrap:wrap}',
      '.lref-inmodal p{margin:0;font-size:12.4px;line-height:1.65;color:#065F46;font-weight:700}',
      '.lref-inmodal .lref-link{margin:8px 0 2px}',
      '@media(max-width:780px){.lref-head{display:none!important}','  #lrefNav{display:block!important;color:#047857!important;font-weight:900}}',
      '.lref-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:9100;',
      '  display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto;font-family:inherit}',
      '.lref-modal{width:min(520px,96vw);background:#fff;border-radius:16px;border:1.5px solid #A7F3D0;',
      '  box-shadow:0 30px 70px -30px rgba(15,23,42,.75);overflow:hidden;margin:auto}',
      '.lref-h{background:linear-gradient(135deg,#047857,#065F46);color:#fff;padding:15px 18px;display:flex;align-items:center;gap:8px;',
      '  font-size:16px;font-weight:900;letter-spacing:-.02em}',
      '.lref-h button{margin-left:auto;border:0;background:transparent;color:#D1FAE5;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit}',
      '.lref-b{padding:16px 18px 18px;color:#1E293B;font-size:13.5px;line-height:1.7}',
      '.lref-b p{margin:0 0 8px}',
      '.lref-code{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:#ECFDF5;',
      '  border:1.3px solid #A7F3D0;color:#047857;font-weight:900;font-size:12.5px}',
      '.lref-link{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:10px 0 4px}',
      '.lref-link .url{flex:1 1 200px;min-width:0;padding:9px 11px;border:1.4px solid #CBD5E1;border-radius:9px;',
      '  background:#F8FAFC;color:#334155;font-weight:800;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.lref-btn{display:inline-flex;align-items:center;gap:5px;padding:9px 13px;border-radius:9px;border:1.5px solid #CBD5E1;',
      '  background:#fff;color:#0F172A;font-weight:900;font-size:12.8px;cursor:pointer;font-family:inherit;white-space:nowrap}',
      '.lref-btn:hover{background:#ECFDF5;border-color:#6EE7B7;color:#047857}',
      '.lref-btn.kakao{background:#FEE500;border-color:#F1D800;color:#3C1E1E}',
      '.lref-btn.green{background:#047857;border-color:#047857;color:#fff}',
      '.lref-stat{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}',
      '.lref-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;background:#F8FAFC;',
      '  border:1.3px solid #E2E8F0;color:#334155;font-weight:900;font-size:12px}',
      '.lref-chip b{color:#047857}',
      '.lref-warn{margin-top:10px;padding:10px 12px;border-radius:10px;background:#FFFBEB;border:1.3px solid #FDE68A;color:#92400E;font-weight:800;font-size:12.5px;line-height:1.6}',
      '.lref-toast{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);background:#0F172A;color:#fff;',
      '  padding:11px 16px;border-radius:12px;font-weight:800;font-size:13.5px;opacity:0;pointer-events:none;transition:.24s;',
      '  z-index:9999;max-width:88vw;text-align:center;line-height:1.5}',
      '.lref-toast.on{opacity:1;transform:translate(-50%,0)}',
      '.lref-done{margin:12px 0 0;padding:11px 12px;border:1.5px solid #6EE7B7;border-radius:12px;background:#F0FDF4;text-align:left}',
      '.lref-done .h{font-weight:900;color:#065F46;font-size:13px;line-height:1.5;margin-bottom:5px}',
      '.lref-done .h b{color:#047857}',
      '@media(max-width:560px){.lref-link .url{flex:1 1 100%}}'
    ].join('\n');
    DOC.head.appendChild(st);
  }

  /* ────────────────────────────────── 상단 안내 띠 ───────────────────────── */
  function bar() {
    if (!REF.valid) {
      var old = DOC.getElementById('lrefBar');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      return;
    }
    var el = DOC.getElementById('lrefBar');
    if (!el) {
      el = DOC.createElement('div');
      el.id = 'lrefBar';
      el.className = 'lref-bar';
      el.setAttribute('role', 'status');
      var host = DOC.getElementById('publicView') || DOC.querySelector('main') || DOC.body;
      if (host.firstChild) host.insertBefore(el, host.firstChild);
      else host.appendChild(el);
    }
    el.innerHTML =
      '<span class="gift" aria-hidden="true">🎁</span>' +
      '<span>지인 초대 적용 — 첫 결제 <b>10% 할인</b> ' +
      '<span class="cut">' + won(PRICE) + ' → ' + won(PRICE - rcut(PRICE)) + '</span></span>' +
      '<button type="button" class="x" data-lref="bar-close" aria-label="지인 초대 안내 닫기">✕</button>';
  }

  /* ────────────────────────────────── 결제창 금액 17,100원 (10% 할인) ───────────────── */
  /* 결제창이 쓰는 금액(LLANO_X4.payConfig)을 17,100원으로 바꿔 둡니다.
     무통장 메모·접수증·동의 문구까지 같은 금액으로 찍히게 하기 위해서입니다. */
  function applyPayConfig() {
    if (!REF.valid) return;
    try {
      var cfg = global.LLANO_X4 && global.LLANO_X4.payConfig;
      if (!cfg || cfg.__lrefDone) return;
      cfg.__lrefBase = cfg.price;
      cfg.__lrefBaseNum = cfg.priceNum;
      cfg.price = '17,100원';
      cfg.priceNum = 17100;
      cfg.__lrefDone = true;
    } catch (e) { /* 무시 */ }
  }

  function patchPayModal(mask) {
    if (!mask || mask.getAttribute('data-lref') === '1') return;
    mask.setAttribute('data-lref', '1');
    if (!REF.valid) return;
    /* 2026-12-10 — 1건 이용권 차액 전환(13,100원) 창은 금액이 이미 정해져 있어
       지인 할인(19,000→17,100) 문구를 겹치지 않습니다. */
    if (mask.querySelector('.x4-pay[data-up="1"]')) return;
    applyPayConfig();
    /* 19,000원으로 적힌 결제 금액만 17,100원으로 바꿉니다(정가 49,000원은 그대로). */
    var walk = DOC.createTreeWalker(mask, NodeFilter.SHOW_TEXT, null, false);
    var node;
    var hits = [];
    while ((node = walk.nextNode())) {
      var t = node.nodeValue || '';
      if (t.indexOf('19,000') >= 0 && t.indexOf('49,000') < 0) hits.push(node);
    }
    hits.forEach(function (n) {
      n.nodeValue = String(n.nodeValue).replace(/19,000\s*원/g, '17,100원').replace(/19,000/g, '17,100');
    });
    /* 금액 안내 아래에 할인 한 줄 */
    var priceBox = mask.querySelector('.x4-pay-price');
    if (priceBox && !mask.querySelector('.lref-note')) {
      var note = DOC.createElement('div');
      note.className = 'lref-note';
      note.innerHTML = '🎁 <b>지인 초대 첫 결제 10% 할인</b> — ' + won(PRICE) + ' → <em>' + won(SETTLE) + '</em> (' + rcut(PRICE) + '원 할인). ' +
        '입금하실 때도 <b>' + won(SETTLE) + '</b>을 보내 주세요.' +
        (REF.test ? ' <small>(검수용 코드)</small>' : '');
      priceBox.parentNode.insertBefore(note, priceBox.nextSibling);
    }
    /* 카드 결제 링크 문구(19,000원)도 함께 바뀝니다 — 위 text walk 로 처리됩니다. */
  }

  function watchPay() {
    function scan() {
      var mask = DOC.getElementById('x4PayMask');
      if (mask) patchPayModal(mask);
    }
    try {
      var mo = new MutationObserver(function () { scan(); });
      mo.observe(DOC.body, { childList: true, subtree: false });
    } catch (e) { /* 구형 브라우저는 아래 주기 확인 */ }
    global.setInterval(scan, 700);
    scan();
  }

  /* ────────────────────────────────── 접수에 초대코드 넣기 ───────────────── */
  function wrapFetch() {
    if (!global.fetch || global.fetch.__lrefWrapped) return;
    var orig = global.fetch;
    var wrapped = function (input, init) {
      try {
        var url = (typeof input === 'string') ? input : (input && input.url) || '';
        if (init && init.body && typeof init.body === 'string' && /\/lead(\?|$)/.test(url) && REF.valid) {
          var b = JSON.parse(init.body);
          if (b && typeof b === 'object' && !b.ref) {
            b.ref = REF.code;
            init = Object.assign({}, init, { body: JSON.stringify(b) });
          }
        }
      } catch (e) { /* 본문을 못 건드려도 접수는 그대로 */ }
      return orig.call(global, input, init);
    };
    wrapped.__lrefWrapped = true;
    global.fetch = wrapped;
  }

  /* ────────────────────────────────── 내 초대 링크 ───────────────────────── */
  function inviteLink(code) { return SITE + '/?ref=' + encodeURIComponent(code || ''); }

  function loadMine() {
    STATE.code = myCode();
    if (!STATE.code) { STATE.loaded = true; return; }
    global.fetch(apiBase() + '/ref/me?code=' + encodeURIComponent(STATE.code), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        STATE.loaded = true;
        if (d && d.ok) {
          STATE.invites = Number(d.invites) || 0;
          STATE.extendDays = Number(d.extendDays) || 7;
          STATE.expireAt = d.expireAt || null;
        } else { STATE.error = 'STATUS'; }
        paintHeader();
        if (DOC.getElementById('lrefMask')) paintModal();
      })
      .catch(function () { STATE.loaded = true; STATE.error = 'OFFLINE'; if (DOC.getElementById('lrefMask')) paintModal(); });
  }

  /* ── 상단 헤더 「💎 정회원」 바로 옆 + 모바일 메뉴 안 초대 버튼 ── */
  function mountHeader() {
    var member = DOC.getElementById('ctaMember');
    if (member && member.parentNode && !DOC.getElementById('lrefHead')) {
      var b = DOC.createElement('button');
      b.id = 'lrefHead';
      b.type = 'button';
      b.className = 'lref-head';
      b.setAttribute('data-lref', 'open');
      b.title = '지인 초대 — 내 초대 링크 복사 · 카톡 공유 (지인은 첫 결제 10% 할인)';
      member.parentNode.insertBefore(b, member.nextSibling);
    }
    var nav = DOC.querySelector('#publicTopbar .topnav') || DOC.getElementById('topnav');
    if (nav && !DOC.getElementById('lrefNav')) {
      var a = DOC.createElement('a');
      a.id = 'lrefNav';
      a.href = '#';
      a.setAttribute('data-lref', 'open');
      a.title = '지인 초대 — 내 초대 링크 복사 · 카톡 공유';
      nav.insertBefore(a, nav.firstChild);
    }
    paintHeader();
  }
  function paintHeader() {
    var narrow = 0;
    try { narrow = (global.innerWidth || 0) <= 780 ? 1 : 0; } catch (e) { narrow = 0; }
    var member = isMember() ? '🎁 내 초대' : '🎁 지인 초대';
    var h = DOC.getElementById('lrefHead');
    if (h) h.innerHTML = narrow ? '<span aria-hidden="true">🎁</span>' : '<span class="cf-emo" aria-hidden="true">🎁 </span>내 초대';
    var n = DOC.getElementById('lrefNav');
    if (n) n.innerHTML = member + ' (내 링크 복사·카톡 공유)';
  }

  /* ── 회원가입·로그인·내 정보 창 안에도 초대 링크 ── */
  function inviteBlockHTML() {
    var member = isMember() && STATE.code;
    if (!member) {
      return '<div class="h">🎁 지인 초대 — 첫 결제 10% 할인</div>' +
        '<p>정회원이 되면 여기에 <b>내 초대 링크</b>가 생깁니다. 지인이 그 링크로 가입하면 <b>첫 결제 10% 할인</b>(' + won(SETTLE) + '), ' +
        '보낸 회원은 <b>이용 기간 +7일</b>을 받습니다.</p>' +
        '<div class="lref-link"><button type="button" class="lref-btn green" data-lref="pay">정회원 신청 · 결제 안내</button></div>';
    }
    return '<div class="h">🎁 내 초대 링크 <span class="lref-code">' + esc(STATE.code) + '</span></div>' +
      '<p>지인은 첫 결제 10% 할인(' + won(SETTLE) + ')으로 시작하고, 입금이 확인되면 내 이용 기간이 <b>+' + STATE.extendDays + '일</b> 늘어납니다.</p>' +
      '<div class="lref-link">' +
        '<span class="url">' + esc(inviteLink(STATE.code)) + '</span>' +
        '<button type="button" class="lref-btn" data-lref="copy">🔗 링크 복사</button>' +
        '<button type="button" class="lref-btn kakao" data-lref="share">💬 카톡 공유</button>' +
      '</div>' +
      '<div class="lref-stat"><span class="lref-chip">초대 적립 <b>' + STATE.invites + '건</b></span></div>';
  }
  function paintAuthModals() {
    var masks = DOC.querySelectorAll('.la-mask');
    for (var i = 0; i < masks.length; i++) {
      var body = masks[i].querySelector('.la-modal-b') || masks[i].querySelector('.la-modal');
      if (!body || body.querySelector('.lref-inmodal')) continue;
      body.insertAdjacentHTML('beforeend', '<div class="lref-inmodal">' + inviteBlockHTML() + '</div>');
    }
  }

  function modalHTML() {
    var member = isMember() && STATE.code;
    var head = '<div class="lref-h">🎁 ' + (member ? '내 초대 링크 · 적립 현황' : '지인 초대 첫 결제 10% 할인') +
      '<button type="button" data-lref="close" aria-label="닫기">닫기 ✕</button></div>';
    if (!member) {
      return '<div class="lref-mask" id="lrefMask" role="dialog" aria-modal="true"><div class="lref-modal">' + head +
        '<div class="lref-b">' +
        '<p>라노 정회원이 지인에게 링크를 보내면, <b>받은 분은 첫 결제 10% 할인 — ' + won(PRICE) + ' → ' + won(SETTLE) + '</b>으로 시작합니다.</p>' +
        '<p>지인이 입금을 마치면 <b>보낸 정회원의 이용 기간이 +7일</b> 자동으로 늘어납니다.</p>' +
        (REF.valid ? '<div class="lref-stat"><span class="lref-chip">지금 이 브라우저는 지인 초대 코드 <b>' + esc(REF.code) + '</b> 로 들어왔습니다</span></div>' : '') +
        '<div class="lref-link"><button type="button" class="lref-btn green" data-lref="pay">정회원 신청 · 결제 안내 열기</button></div>' +
        '<div class="lref-warn">입금 확인 후 회원코드가 발급되면, 이 화면에 <b>내 초대 링크</b>가 생깁니다.</div>' +
        '</div></div></div>';
    }
    var exp = STATE.expireAt ? String(STATE.expireAt).slice(0, 10) : '';
    return '<div class="lref-mask" id="lrefMask" role="dialog" aria-modal="true"><div class="lref-modal">' + head +
      '<div class="lref-b">' +
      '<p>초대 코드 <span class="lref-code">' + esc(STATE.code) + '</span></p>' +
      '<p>아래 링크를 카톡·문자로 보내 주세요. 받은 동료(투자자·중개사)는 <b>첫 결제 10% 할인</b>(' + won(SETTLE) + ')으로 시작하고, ' +
      '그분이 입금을 마치면 <b>내 이용 기간이 +7일</b> 늘어납니다.</p>' +
      '<div class="lref-link">' +
        '<span class="url" id="lrefUrl">' + esc(inviteLink(STATE.code)) + '</span>' +
        '<button type="button" class="lref-btn" data-lref="copy">🔗 링크 복사</button>' +
        '<button type="button" class="lref-btn kakao" data-lref="share">💬 카톡 공유</button>' +
      '</div>' +
      '<div class="lref-stat">' +
        '<span class="lref-chip">초대 적립 <b>' + STATE.invites + '건</b></span>' +
        '<span class="lref-chip">이용 기간 <b>+' + (STATE.invites * STATE.extendDays) + '일</b></span>' +
        (exp ? '<span class="lref-chip">이용 만료 <b>' + esc(exp) + '</b></span>' : '') +
        (STATE.error ? '<span class="lref-chip">현황을 불러오지 못했습니다</span>' : '') +
      '</div>' +
      '<div class="lref-warn">지인이 <b>같은 이름·연락처</b>로 입금하면 자동 승인과 함께 적립됩니다. ' +
      '적립은 한 건당 +' + STATE.extendDays + '일이며, 입금 확인은 보통 1~3분 안에 끝납니다.</div>' +
      '</div></div></div>';
  }

  /* ────────────────────────────────── 정회원 열림 — 추천인 공유 바 ─────────── */
  /* 정회원이 막 열린 화면(접수증 .x4-rc-b)에 바로 붙는 공유 바 — 원클릭 링크 복사·카톡 공유. */
  function shareBarHTML() {
    var code = myCode();
    if (!code) return '';
    return '<div class="lref-done" id="lrefDoneBar">' +
      '<div class="h">🎁 친구에게 <b>10% 할인 링크</b>를 보내면 내 이용 기간이 <b>+' + (Number(STATE.extendDays) || 7) + '일</b> 늘어납니다</div>' +
      '<div class="lref-link">' +
        '<span class="url">' + esc(inviteLink(code)) + '</span>' +
        '<button type="button" class="lref-btn" data-lref="copy">🔗 링크 복사</button>' +
        '<button type="button" class="lref-btn kakao" data-lref="share">💬 카톡 공유</button>' +
      '</div>' +
      '<div class="lref-stat">' +
        '<span class="lref-chip">내 초대코드 <b>' + esc(code) + '</b></span>' +
        '<span class="lref-chip">초대 적립 <b>' + (STATE.invites || 0) + '건</b></span>' +
      '</div>' +
    '</div>';
  }
  function barInto(host) {
    if (!host) return false;
    STATE.code = myCode() || STATE.code;
    if (!STATE.code) { try { loadMine(); } catch (e0) { /* 무시 */ } STATE.code = myCode() || STATE.code; }
    if (!STATE.code) return false;
    var old = DOC.getElementById('lrefDoneBar');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    host.insertAdjacentHTML('beforeend', shareBarHTML());
    try { loadMine(); } catch (e) { /* 무시 */ }
    return true;
  }
  global.LLANO_REF = {
    barInto: barInto,
    shareBarHTML: shareBarHTML,
    code: myCode,
    link: function () { return inviteLink(myCode() || STATE.code); },
    refresh: loadMine
  };

  function paintModal() {
    STATE.code = myCode() || STATE.code;
    var old = DOC.getElementById('lrefMask');
    if (old) { old.outerHTML = modalHTML(); }
    else { DOC.body.insertAdjacentHTML('beforeend', modalHTML()); }
    try { DOC.body.classList.add('no-scroll'); } catch (e) { /* 무시 */ }
  }
  function closeModal() {
    var m = DOC.getElementById('lrefMask');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    try { if (!DOC.getElementById('x4PayMask') && !DOC.getElementById('x4RcMask')) DOC.body.classList.remove('no-scroll'); } catch (e) { /* 무시 */ }
  }

  /* ────────────────────────────────── 이벤트 ─────────────────────────────── */
  DOC.addEventListener('click', function (ev) {
    var t = ev.target;
    while (t && t !== DOC && !(t.getAttribute && t.getAttribute('data-lref'))) t = t.parentNode;
    if (!t || t === DOC || !t.getAttribute) return;
    var act = t.getAttribute('data-lref');
    if (act === 'bar-close') {
      var b0 = DOC.getElementById('lrefBar');
      if (b0 && b0.parentNode) b0.parentNode.removeChild(b0);
      ls(LS_HIDE, '1');
      return;
    }
    if (act === 'close') { closeModal(); return; }
    if (act === 'open') {
      if (ev && ev.preventDefault) ev.preventDefault();
      /* 회원코드가 새로 생겼으면(방금 승인) 다시 읽고 그립니다. */
      if (myCode() !== STATE.code) { STATE.loaded = false; loadMine(); }
      paintModal();
      if (isMember() && !STATE.loaded) loadMine();
      return;
    }
    if (act === 'copy') {
      copy(inviteLink(STATE.code)).then(function (ok) {
        toast(ok ? '초대 링크를 복사했습니다. 카톡·문자에 붙여 넣으세요.' : '링크를 길게 눌러 복사해 주세요.');
      });
      return;
    }
    if (act === 'share') {
      share('라노 LLANO — 경매·NPL 24시 분석',
        '라노에서 경매·NPL 물건 조회하고 있어. 이 링크로 가입하면 첫 결제 10% 할인이야.',
        inviteLink(STATE.code));
      return;
    }
    if (act === 'pay') {
      closeModal();
      try { if (global.LLANO_X4 && global.LLANO_X4.openPay) { global.LLANO_X4.openPay(''); return; } } catch (e) { /* 아래 */ }
      try {
        var a = DOC.getElementById('ctaMember') || DOC.getElementById('promoCta');
        if (a) { a.click(); return; }
      } catch (e) { /* 아래 */ }
      toast('화면의 「정회원」 버튼에서 신청할 수 있습니다.');
      return;
    }
  }, true);

  DOC.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });
  /* 정회원이 막 열렸을 때(접수증에서 승인) 초대 버튼과 현황을 바로 새로 그립니다. */
  DOC.addEventListener('llano:auth', function () {
    try { STATE.loaded = false; loadMine(); } catch (e) { /* 무시 */ }
  });

  /* ────────────────────────────────── 시작 ───────────────────────────────── */
  function boot() {
    css();
    wrapFetch();
    mountHeader();
    var fromUrl = refFromUrl();
    if (fromUrl) { remember(fromUrl); ls(LS_HIDE, null); }
    var code = fromUrl || stored();
    if (code) {
      check(code).then(function (d) {
        /* 내 초대코드로 내가 들어온 경우에는 할인 띠를 띄우지 않습니다(자기 결제 자기 할인 방지). */
        var mine = '';
        try { mine = myCode(); } catch (e) { mine = ''; }
        if (d && mine && d.code === mine) d = null;
        REF.code = d ? d.code : '';
        REF.valid = !!d;
        REF.test = !!(d && d.test);
        if (d) applyPayConfig();
        if (d && !ls(LS_HIDE)) bar();
        var mask = DOC.getElementById('x4PayMask');
        if (mask) patchPayModal(mask);
      });
    }
    watchPay();
    loadMine();
  }
  if (DOC.readyState === 'loading') DOC.addEventListener('DOMContentLoaded', boot);
  else boot();
  global.setTimeout(function () { try { wrapFetch(); mountHeader(); paintAuthModals(); } catch (e) { /* 무시 */ } }, 1400);
  global.setInterval(function () { try { mountHeader(); paintAuthModals(); } catch (e) { /* 무시 */ } }, 900);
  global.setTimeout(function () { try { loadMine(); } catch (e) { /* 무시 */ } }, 3000);
})(typeof window !== 'undefined' ? window : globalThis);
