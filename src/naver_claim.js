/* ═══════════════════════════════════════════════════════════════════════════
   naver_claim.js — 「스마트스토어 주문번호로 결제 확인」 원클릭 (2026-12-17)
   ---------------------------------------------------------------------------
   손님이 스마트스토어(라노라이프)에서 카드·네이버페이로 결제한 뒤, 우리 사이트의
   결제 창에서 주문번호와 연락처만 넣으면 서버가 결제를 확인해 그 자리에서
   접수(명운사주·달결)나 정회원(라노 부동산)을 열어 줍니다.

   · 서버: POST https://llano-api.djh22321.workers.dev/shop/naver/claim
   · 스마트스토어 상품 버튼(a[href*="smartstore.naver.com/llanomarket/products/"])을
     찾아 그 옆에 「결제 확인」 버튼을 스스로 붙입니다(사이트별 마크업 수정 없음).
   · window.NAVER_CLAIM.open({productNo, ref, title}) 로 직접 열 수도 있습니다.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.NAVER_CLAIM) return;

  var API = 'https://llano-api.djh22321.workers.dev/shop/naver/claim';
  var BTN_CLASS = 'nvclaim-btn';
  var STYLE_ID = 'nvclaim-style';
  var Z = 2147480000;

  var CSS = ''
    + '.' + BTN_CLASS + '{flex:1 1 100%;display:flex;align-items:center;justify-content:center;gap:6px;'
    + 'margin-top:8px;padding:10px 12px;border-radius:11px;border:1.5px solid #03C75A;background:#fff;'
    + 'color:#0B7A3B;font-weight:900;font-size:13px;line-height:1.35;cursor:pointer;text-decoration:none;'
    + 'box-shadow:0 8px 18px -14px rgba(3,199,90,.9)}'
    + '.' + BTN_CLASS + ':active{transform:translateY(1px)}'
    + '.nvc-wrap{position:fixed;inset:0;z-index:' + Z + ';display:flex;align-items:center;justify-content:center;'
    + 'background:rgba(8,14,26,.62);padding:16px;font-family:inherit}'
    + '.nvc-card{width:100%;max-width:420px;max-height:88vh;overflow:auto;background:#fff;color:#16202E;'
    + 'border-radius:18px;padding:20px 18px 16px;box-shadow:0 26px 60px -22px rgba(0,0,0,.6);position:relative}'
    + '.nvc-card h4{margin:0 0 6px;font-size:17px;font-weight:900;letter-spacing:-.03em;color:#0E2C1C}'
    + '.nvc-card p.nvc-sub{margin:0 0 14px;font-size:12.5px;line-height:1.6;color:#4B5B52}'
    + '.nvc-card label{display:block;font-size:12px;font-weight:900;color:#35513F;margin:0 0 5px}'
    + '.nvc-card input{width:100%;box-sizing:border-box;padding:11px 12px;border:1.5px solid #CFE7DA;'
    + 'border-radius:11px;font-size:14px;margin:0 0 11px;background:#FBFFFC;color:#16202E;font-family:inherit}'
    + '.nvc-card input:focus{outline:none;border-color:#03C75A;background:#fff}'
    + '.nvc-card .nvc-go{width:100%;padding:13px;border:0;border-radius:12px;background:#03C75A;color:#fff;'
    + 'font-weight:900;font-size:15px;cursor:pointer}'
    + '.nvc-card .nvc-go[disabled]{opacity:.6;cursor:default}'
    + '.nvc-card .nvc-x{position:absolute;top:10px;right:12px;border:0;background:transparent;font-size:20px;'
    + 'line-height:1;color:#8195A8;cursor:pointer;padding:6px}'
    + '.nvc-msg{margin-top:12px;padding:11px 12px;border-radius:11px;font-size:13px;line-height:1.6;display:none}'
    + '.nvc-msg.on{display:block}'
    + '.nvc-msg.ok{background:#EAFBF1;border:1px solid #A9E7C3;color:#0B6B38}'
    + '.nvc-msg.wait{background:#FFF7E6;border:1px solid #F4D28A;color:#7A5600}'
    + '.nvc-msg.err{background:#FDECEC;border:1px solid #F3B6B6;color:#8C1D1D}'
    + '.nvc-hint{font-size:11.5px;color:#7A8A80;line-height:1.55;margin-top:10px}';

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* ── 확인 창 ─────────────────────────────────────────────── */
  function open(opts) {
    opts = opts || {};
    injectCss();
    var prev = document.querySelector('.nvc-wrap');
    if (prev) prev.parentNode.removeChild(prev);

    var wrap = el('div', { class: 'nvc-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': '스마트스토어 결제 확인' });
    var card = el('div', { class: 'nvc-card' });
    card.innerHTML =
      '<button type="button" class="nvc-x" aria-label="닫기">×</button>' +
      '<h4>주문번호로 결제 확인</h4>' +
      '<p class="nvc-sub">스마트스토어(라노라이프)에서 결제하셨으면 <b>주문번호</b>와 <b>결제할 때 쓴 연락처</b>만 넣어 주세요. 확인되는 즉시 신청하신 서비스가 열립니다.</p>' +
      '<label for="nvcNo">스마트스토어 주문번호</label>' +
      '<input id="nvcNo" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 2026121801234567">' +
      '<label for="nvcTel">연락처 (결제 시 입력한 번호)</label>' +
      '<input id="nvcTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000">' +
      '<label for="nvcRef">접수번호 (있으면 · 선택)</label>' +
      '<input id="nvcRef" type="text" autocomplete="off" placeholder="MS-20261218-ABCD / LN-20261218-ABCD">' +
      '<button type="button" class="nvc-go">결제 확인</button>' +
      '<div class="nvc-msg" id="nvcMsg"></div>' +
      '<div class="nvc-hint">주문번호는 스마트스토어 <b>주문내역</b>에서 볼 수 있습니다. 결제 직후에는 네이버 반영까지 1~2분 걸릴 수 있어요.</div>';
    wrap.appendChild(card);
    document.body.appendChild(wrap);

    var $no = card.querySelector('#nvcNo');
    var $tel = card.querySelector('#nvcTel');
    var $ref = card.querySelector('#nvcRef');
    var $go = card.querySelector('.nvc-go');
    var $msg = card.querySelector('#nvcMsg');

    if (opts.ref) $ref.value = opts.ref;
    if (opts.phone) $tel.value = opts.phone;
    if (opts.productNo) $no.setAttribute('placeholder', '예: 2026121801234567');

    function close() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    card.querySelector('.nvc-x').addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });

    function say(kind, html) {
      $msg.className = 'nvc-msg on ' + kind;
      $msg.innerHTML = html;
    }

    function submit() {
      var no = String($no.value || '').replace(/[^0-9A-Za-z-]/g, '');
      var tel = String($tel.value || '').replace(/[^0-9]/g, '');
      var ref = String($ref.value || '').trim().toUpperCase();
      if (!no || no.length < 8) { say('err', '스마트스토어 <b>주문번호</b>를 정확히 넣어 주세요.'); $no.focus(); return; }
      if (tel.length < 8) { say('err', '결제할 때 쓴 <b>연락처</b>를 넣어 주세요.'); $tel.focus(); return; }
      $go.disabled = true;
      var old = $go.textContent;
      $go.textContent = '확인 중…';
      say('wait', '네이버 결제 내역과 대조하고 있습니다…');
      fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeNo: no, phone: tel, ref: ref })
      }).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'BAD_RESPONSE' }; }); })
        .then(function (d) {
          $go.disabled = false;
          $go.textContent = old;
          if (!d || d.ok === false) {
            var m = (d && d.message) || '결제를 확인하지 못했습니다. 주문번호·연락처를 확인해 주세요.';
            say('err', esc(m));
            return;
          }
          if (d.pending && !d.found) { say('wait', esc(d.message || '아직 반영 전입니다. 1~2분 뒤 다시 눌러 주세요.')); return; }
          var o = d.opened || null;
          if (o && o.ok !== false) {
            var lines = [];
            if (o.receipt) lines.push('접수번호 <b>' + esc(o.receipt) + '</b>');
            if (o.productLabel || o.label) lines.push(esc(o.productLabel || o.label));
            if (o.memberCode) lines.push('회원코드 <b>' + esc(o.memberCode) + '</b>');
            if (o.expiresAt) lines.push('이용기간 ' + esc(String(o.expiresAt).slice(0, 10)) + '까지');
            say('ok', '✅ 결제가 확인되어 바로 열었습니다.<br>' + lines.join(' · ') +
              '<br><span style="font-size:12px">화면을 새로 고치면 바로 이용하실 수 있습니다.</span>');
            setTimeout(function () { try { location.reload(); } catch (e) { } }, 2200);
            return;
          }
          say('wait', esc(d.message || '결제는 확인됐습니다. 접수번호를 넣어 다시 확인해 주세요.'));
        })
        .catch(function () {
          $go.disabled = false;
          $go.textContent = old;
          say('err', '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
        });
    }

    $go.addEventListener('click', submit);
    $ref.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    $tel.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    setTimeout(function () { try { $no.focus(); } catch (e) { } }, 60);
  }

  /* ── 스마트스토어 버튼 옆에 「결제 확인」 자동 부착 ───────── */
  function bind() {
    injectCss();
    /* 결제 창이 직접 부르는 버튼( data-nvclaim ) */
    var hooks = document.querySelectorAll('[data-nvclaim]');
    for (var h = 0; h < hooks.length; h++) {
      var hk = hooks[h];
      if (hk.__nvBound) continue;
      hk.__nvBound = true;
      hk.addEventListener('click', function (e) {
        e.preventDefault();
        open({ ref: this.getAttribute('data-nvref') || '' });
      });
    }
    var anchors = document.querySelectorAll('a[href*="smartstore.naver.com/llanomarket"]');
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      var box = a.parentNode;
      if (!box || box.querySelector(':scope > .' + BTN_CLASS)) continue;
      var m = String(a.getAttribute('href') || '').match(/products\/(\d+)/);
      var b = el('button', { type: 'button', class: BTN_CLASS, 'data-product': m ? m[1] : '' },
        '🧾 결제한 주문번호로 확인');
      b.addEventListener('click', function (e) {
        e.preventDefault();
        open({ productNo: b.getAttribute('data-product') });
      });
      box.appendChild(b);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(bind, 400); });
  else setTimeout(bind, 400);
  /* 늦게 그려지는 결제 창(모달)에도 붙도록 한 번 더 */
  setTimeout(bind, 2500);
  /* 결제 창을 나중에 그리는 사이트(라노 payBox 등)에도 붙도록 DOM 변화를 지켜봅니다. */
  try {
    var pending = null;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(function () { pending = null; try { bind(); } catch (e) { } }, 350);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* 구형 브라우저는 무시 */ }

  window.NAVER_CLAIM = { open: open, bind: bind, api: API };
})();
