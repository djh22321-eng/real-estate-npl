/* ============================================================================
   LLANO — VIP 쿠폰 자동 인식 (2026-12-10)
   ----------------------------------------------------------------------------
   · 주소에 ?coupon=LN-XXXX-XXXX(1회용 일련번호) 또는 옛 고정 코드(LLANO-VIP-FREE)가
     있거나, 화면에서 코드를 넣으면 서버(llano-api /coupon/verify)에서 검증한 뒤
     「권리분석 리포트 1건 무료」로 열립니다.
   · 1회용 일련번호는 서버 기록이 최종 판단입니다 — 한 번 쓰면(used) 어느 기기에서도
     다시 쓸 수 없습니다. 옛 고정 코드만 예전처럼 기기 1회 제한으로 동작합니다.
   · 2026-12-11 — 관제실 'VIP 기간권'(perm:'unlimited')을 지원합니다.
     기간(until, 그날 23:59:59까지) 안에서는 1건 차감·소멸 없이 어떤 주소든 리포트가 열립니다.
     기간이 지나면 서버가 expired 로 답해 열리지 않습니다(코드는 그대로 둡니다).
   · 잠금 해제는 기존 회원 잠금(LLANO_AUTH)의 1건 이용권과 같은 방식으로 동작합니다:
       LLANO_COUPON.allows(addr)  → 이 쿠폰으로 이 물건을 볼 수 있는지
       LLANO_COUPON.consume(addr) → 쿠폰 사용 처리(24시간 재열람 유예)
   ========================================================================== */
(function (global) {
  'use strict';

  var CODE_KEY = 'llano_coupon';
  var DEV_KEY = 'llano_device';
  var BAR_ID = 'lcBar';
  var UNTIL = '2027-03-31';

  /* 서버가 닿지 않을 때 쓰는 최소 정보(코드 목록은 여기 있고, 사용 여부는 서버가 최종 판단) */
  var META = {
    'LLANO-VIP-FREE': { label: '라노 권리분석 리포트 1건 무료 이용권', listPrice: 5900, site: 'llano' }
  };
  /* 1회용 고유 일련번호 — 관제실에서 발급할 때마다 새로 나오는 번호 (LN-XXXX-XXXX) */
  var SERIAL_RE = /^(LN|SJ)-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;
  function isSerial(v) { return SERIAL_RE.test(norm(v || '')); }
  function labelOf(code) {
    var m = META[code];
    return (m && m.label) || '라노 권리분석 리포트 1건 무료 이용권';
  }

  var CP = { code: '', label: '', kind: '', used: false, addr: '', graceUntil: 0, at: 0, count: 0, site: 'llano', perm: 'single', until: '' };

  /* ── VIP 기간권(perm:'unlimited') — until(YYYY-MM-DD) 그날 23:59:59(한국시간)까지 ── */
  function untilEndMs(u) {
    var v = String(u || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 0;
    var t = Date.parse(v + 'T23:59:59+09:00');
    return isFinite(t) ? t : 0;
  }
  function isUnlimited() {
    if (String(CP.perm || '') !== 'unlimited') return false;
    var end = untilEndMs(CP.until);
    return !!end && Date.now() <= end;
  }
  /* 남은 날수(오늘 포함) — 안내 문구용 */
  function daysLeft() {
    var end = untilEndMs(CP.until);
    if (!end) return 0;
    var left = Math.ceil((end - Date.now()) / 86400000);
    return left > 0 ? left : 0;
  }

  function lsGet(k) { try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { global.localStorage && global.localStorage.setItem(k, v); } catch (e) { /* 무시 */ } }
  function lsDel(k) { try { global.localStorage && global.localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
  function search() { return String((global.location && global.location.search) || ''); }
  function nowIso() { return new Date().toISOString(); }
  function norm(v) { return String(v == null ? '' : v).toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '').slice(0, 24); }
  function sameAddr(a, b) {
    function n(v) { return String(v == null ? '' : v).replace(/\s+/g, '').trim(); }
    var x = n(a), y = n(b);
    return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0);
  }

  function apiBase() {
    try { if (global.LLANO_X4 && global.LLANO_X4.apiBase) return String(global.LLANO_X4.apiBase()).replace(/\/+$/, ''); } catch (e) { /* 기본값 */ }
    try { return String(global.LLANO_API_BASE || lsGet('llanoApiBase') || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, ''); }
    catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  }
  function api(path, opt) {
    var init = { method: (opt && opt.method) || 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (opt && opt.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return global.fetch(apiBase() + path, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return j || {}; });
    });
  }

  /* 이 브라우저를 가리키는 기기 값 — 쿠폰 1인 1회 확인에 씁니다. */
  function deviceId() {
    var v = '';
    try { v = String(lsGet(DEV_KEY) || ''); } catch (e) { v = ''; }
    if (!/^dv-[a-z0-9-]{8,40}$/.test(v)) {
      var a = 'abcdefghijkmnpqrstuvwxyz23456789', s = '';
      for (var i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
      v = 'dv-' + Date.now().toString(36) + '-' + s;
      lsSet(DEV_KEY, v);
    }
    return v;
  }

  function load() {
    try {
      var j = JSON.parse(lsGet(CODE_KEY) || 'null');
      if (j && j.code) {
        CP.code = norm(j.code);
        CP.label = String(j.label || (META[CP.code] && META[CP.code].label) || '');
        CP.kind = String(j.kind || '');
        CP.used = !!j.used;
        CP.addr = String(j.addr || '');
        CP.graceUntil = Number(j.graceUntil || 0);
        CP.at = Number(j.at || 0);
        CP.count = Number(j.count || 0);
        CP.site = String(j.site || 'llano');
        CP.perm = (String(j.perm || 'single') === 'unlimited') ? 'unlimited' : 'single';
        CP.until = String(j.until || '');
      }
    } catch (e) { /* 무시 */ }
  }
  function save() {
    lsSet(CODE_KEY, JSON.stringify({
      code: CP.code, label: CP.label, kind: CP.kind, used: CP.used, addr: CP.addr,
      graceUntil: CP.graceUntil, at: CP.at, count: CP.count, site: CP.site,
      perm: CP.perm, until: CP.until
    }));
  }

  function active() { return !!(CP.code && (META[CP.code] || isSerial(CP.code))); }

  /* 이 쿠폰으로 이 물건을 볼 수 있는가 — 1건 이용권과 같은 규칙
     (VIP 기간권은 기간 안에서 주소·횟수와 상관없이 통과) */
  function allows(addr) {
    if (!active()) return false;
    if (isUnlimited()) return true;
    if (!CP.used) {
      if (!CP.addr) return true;                       // 아직 안 쓴 쿠폰 → 아무 1건
      return !addr || sameAddr(addr, CP.addr);
    }
    return !!(addr && CP.addr && sameAddr(addr, CP.addr) && Date.now() < CP.graceUntil);
  }

  function consume(addr) {
    if (!active() || CP.used) return false;
    /* VIP 기간권 — 차감·소멸이 없습니다. 서버에도 '사용'으로 쓰지 않습니다(기간 동안 계속). */
    if (isUnlimited()) { try { paint(); } catch (e0) { /* 무시 */ } return false; }
    if (!CP.addr && addr) CP.addr = String(addr);
    CP.used = true;
    CP.graceUntil = Date.now() + 24 * 3600 * 1000;     // 한 번 연 물건은 하루 더
    save();
    paint();
    try { if (global.LLANO_AUTH && global.LLANO_AUTH.render) global.LLANO_AUTH.render(); } catch (e) { /* 무시 */ }
    try { if (global.LLANO_AUTH && global.LLANO_AUTH.clipReports) global.LLANO_AUTH.clipReports(); } catch (e) { /* 무시 */ }
    try {
      api('/coupon/redeem', { method: 'POST', body: { code: CP.code, device: deviceId(), addr: CP.addr, product: 'report1' } })
        .then(function (d) {
          /* 1회용 번호를 다른 기기에서 먼저 썼다면 이 화면의 열람도 닫습니다. */
          if (d && d.serial && d.ok === false && d.already) {
            CP.used = true; CP.addr = ''; CP.graceUntil = 0; save(); paint();
            try { if (global.LLANO_AUTH && global.LLANO_AUTH.clipReports) global.LLANO_AUTH.clipReports(); } catch (e2) { /* 무시 */ }
            toast('이 쿠폰은 방금 다른 곳에서 사용되었습니다 · 1회용 쿠폰입니다');
          }
          try { paint(); } catch (e3) { /* 무시 */ }
        }, function () { /* 오프라인이어도 로컬 기록 유지 */ });
    } catch (e) { /* 무시 */ }
    try { document.dispatchEvent(new CustomEvent('llano:coupon', { detail: { code: CP.code, used: true, addr: CP.addr } })); } catch (e) { /* 무시 */ }
    return true;
  }

  function clear() {
    CP = { code: '', label: '', kind: '', used: false, addr: '', graceUntil: 0, at: 0, count: 0, site: 'llano', perm: 'single', until: '' };
    lsDel(CODE_KEY);
    paint();
  }

  /* ───────────────────────────────────────────────────── 스타일 */
  function css() {
    if (document.getElementById('lc-style')) return;
    var st = document.createElement('style');
    st.id = 'lc-style';
    st.textContent = [
      '#lcBar{position:relative;z-index:61;background:linear-gradient(100deg,#065F46 0%,#0B5940 42%,#7A5B12 100%);color:#fff;box-shadow:0 10px 26px -20px rgba(0,0,0,.85)}',
      '#lcBar .lc-in{max-width:1200px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '#lcBar .lc-ico{width:34px;height:34px;border-radius:10px;background:linear-gradient(140deg,#F7DA8A,#C9A24B);display:grid;place-items:center;font-size:18px;flex:0 0 auto;box-shadow:0 6px 14px -8px rgba(0,0,0,.9)}',
      '#lcBar .lc-txt{font-size:13.5px;font-weight:800;letter-spacing:-.02em;line-height:1.45;color:#ECFDF5;flex:1 1 260px;min-width:0}',
      '#lcBar .lc-txt b{color:#FDE68A;font-weight:900}',
      '#lcBar .lc-txt .lc-code{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:6px;background:rgba(255,255,255,.14);border:1px solid rgba(253,230,138,.55);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;font-weight:900;letter-spacing:.04em;color:#FFF7DB;vertical-align:1px}',
      '#lcBar .lc-b{border:0;border-radius:9px;padding:8px 13px;font-family:inherit;font-size:12.5px;font-weight:900;letter-spacing:-.02em;cursor:pointer;white-space:nowrap;background:#FDE68A;color:#5B4207}',
      '#lcBar .lc-b:hover{background:#FCD34D}',
      '#lcBar .lc-b.ghost{background:transparent;border:1px solid rgba(255,255,255,.45);color:#fff}',
      '#lcBar .lc-b.ghost:hover{background:rgba(255,255,255,.12)}',
      '#lcBar .lc-x{border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;border-radius:8px;width:26px;height:26px;font-size:12px;font-weight:900;cursor:pointer;line-height:1;flex:0 0 auto}',
      '@media(max-width:720px){#lcBar .lc-in{padding:9px 12px;gap:8px}#lcBar .lc-txt{font-size:12.5px;flex:1 1 100%}#lcBar .lc-b{padding:8px 10px;font-size:12px;flex:1 1 auto;text-align:center}}',
      /* 리포트 잠금 창 안의 쿠폰 줄 */
      '.lc-veil-line{margin:9px 0 0;padding:9px 11px;border:1.5px dashed #C9A24B;border-radius:10px;background:#FFFBEB;color:#7C4A03;font-size:12.5px;font-weight:800;line-height:1.5;display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.lc-veil-line b{color:#065F46;font-weight:900}',
      '.lc-veil-line button{border:0;border-radius:8px;background:#065F46;color:#fff;padding:7px 11px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;margin-left:auto;white-space:nowrap}',
      '.lc-veil-line button:hover{background:#064E3B}',
      /* 쿠폰 코드 입력 창 */
      '.lc-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:9600;display:grid;place-items:center;padding:18px}',
      '.lc-modal{width:min(460px,96vw);background:#fff;border-radius:18px;border:2px solid #C9A24B;box-shadow:0 30px 70px -30px rgba(15,23,42,.8);overflow:hidden}',
      '.lc-h{background:linear-gradient(135deg,#065F46,#7A5B12);color:#fff;padding:16px 18px;font-size:16.5px;font-weight:900;letter-spacing:-.02em;display:flex;align-items:center;gap:8px}',
      '.lc-b2{padding:16px 18px 18px;color:#1E293B;font-size:13.5px;line-height:1.7}',
      '.lc-b2 input{width:100%;box-sizing:border-box;margin-top:9px;padding:12px 13px;border:1.5px solid #CBD5E1;border-radius:11px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:16px;font-weight:900;letter-spacing:.06em;text-align:center;color:#0F172A;text-transform:uppercase}',
      '.lc-b2 input:focus{outline:none;border-color:#065F46;box-shadow:0 0 0 3px rgba(6,95,70,.14)}',
      '.lc-err{color:#B91C1C;font-size:12.5px;font-weight:800;margin-top:8px;min-height:16px}',
      '.lc-act{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}',
      '.lc-act button{border:0;border-radius:10px;padding:11px 14px;font-family:inherit;font-size:13px;font-weight:900;cursor:pointer}',
      '.lc-act .lc-go{background:#065F46;color:#fff;flex:1 1 auto}',
      '.lc-act .lc-go:hover{background:#064E3B}',
      '.lc-act .lc-close{background:#F1F5F9;color:#334155}',
      '.lc-note{font-size:12px;color:#64748B;margin-top:10px;line-height:1.6}',
      '.lc-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#065F46;color:#fff;padding:12px 18px;border-radius:12px;font-size:13.5px;font-weight:800;z-index:9700;box-shadow:0 18px 40px -20px rgba(6,95,70,.95);max-width:min(92vw,520px);text-align:center;line-height:1.5}',
      'body.lc-on [data-la-strip]{display:none!important}',
      '@media print{#lcBar,.lc-veil-line,.lc-mask,.lc-toast{display:none!important}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.querySelector('.lc-toast');
    if (!el) { el = document.createElement('div'); el.className = 'lc-toast'; document.body.appendChild(el); }
    el.textContent = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }

  /* ───────────────────────────────────────────────────── 환영 배너 */
  function barHost() {
    return document.getElementById('publicTopbar') || document.getElementById('tb2') || document.body;
  }
  function paint() {
    css();
    try { document.body.classList.toggle('lc-on', active()); } catch (e0) { /* 무시 */ }
    var old = document.getElementById(BAR_ID);
    if (!active()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var meta = META[CP.code] || {};
    var serial = isSerial(CP.code);
    var listPrice = meta.listPrice ? String(meta.listPrice).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원' : (serial ? '5,900원' : '');
    var txt;
    if (isUnlimited()) {
      txt = '<b>👑 VIP 기간권이 적용되었습니다</b> — ' + esc(CP.label || labelOf(CP.code)) +
        '<span class="lc-code">' + esc(CP.code) + '</span>' +
        '<span style="margin-left:6px;font-size:11px;font-weight:900;color:#FDE68A">기간 내 무제한 · ' +
        esc(String(CP.until || '').replace(/-/g, '.')) + '까지 (' + daysLeft() + '일 남음)</span>';
    } else if (CP.used) {
      txt = '<b>쿠폰 사용 완료</b> · ' + (CP.addr ? esc(CP.addr) : '오늘 조회한 물건') + '은(는) 오늘까지 다시 보실 수 있습니다. 다른 물건은 정회원·1건 이용권으로 열립니다.';
    } else {
      txt = '<b>🎁 VIP 무료권이 적용되었습니다</b> — ' + (CP.label || labelOf(CP.code)) + (listPrice ? ' (' + listPrice + ' 상당)' : '') +
        '<span class="lc-code">' + esc(CP.code) + '</span>' + (serial ? '<span style="margin-left:6px;font-size:11px;font-weight:900;color:#FDE68A">1회용</span>' : '');
    }
    var unlim = isUnlimited();
    var btns = (CP.used && !unlim)
      ? '<button type="button" class="lc-b" data-lc="join">정회원 가입</button>'
      : '<button type="button" class="lc-b" data-lc="go">주소로 바로 열기 ▸</button>' +
        '<button type="button" class="lc-b ghost" data-lc="copy">코드 복사</button>';
    var html = '<div class="lc-in">' +
      '<span class="lc-ico">' + (isUnlimited() ? '👑' : (CP.used ? '✅' : '🎁')) + '</span>' +
      '<span class="lc-txt">' + txt + '</span>' + btns +
      '<button type="button" class="lc-x" data-lc="x" aria-label="쿠폰 안내 닫기">✕</button></div>';
    if (old) { old.innerHTML = html; bind(); return; }
    var bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.innerHTML = html;
    var host = barHost();
    if (host && host.parentNode && host.id !== '') host.parentNode.insertBefore(bar, host.nextSibling);
    else if (document.body) document.body.insertBefore(bar, document.body.firstChild);
    bind();
    function bind() {
      var el = document.getElementById(BAR_ID);
      if (!el) return;
      var go = el.querySelector('[data-lc="go"]');
      if (go) go.onclick = function () {
        var a = document.getElementById('heroAddr') || document.getElementById('ahAddr') || document.querySelector('input[type="search"]');
        if (a) { try { a.scrollIntoView({ behavior: 'smooth', block: 'center' }); a.focus(); } catch (e) { /* 무시 */ } }
        else {
          var t = document.getElementById('hero') || document.querySelector('#hubGo');
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
      var cp = el.querySelector('[data-lc="copy"]');
      if (cp) cp.onclick = function () {
        try {
          if (global.navigator && global.navigator.clipboard) global.navigator.clipboard.writeText(CP.code);
          toast('쿠폰 코드 ' + CP.code + ' 를 복사했습니다');
        } catch (e) { toast('코드: ' + CP.code); }
      };
      var jn = el.querySelector('[data-lc="join"]');
      if (jn) jn.onclick = function () {
        var a = document.getElementById('ctaMember') || document.getElementById('promoCta') || document.querySelector('a[href="#apply"]');
        if (a) { try { a.click(); } catch (e) { /* 무시 */ } }
        else { var t = document.getElementById('apply'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      };
      var x = el.querySelector('[data-lc="x"]');
      if (x) x.onclick = function () { el.style.display = 'none'; };
    }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ───────────────────────────────────────────────────── 코드 입력 창 */
  function openModal() {
    css();
    var old = document.querySelector('.lc-mask');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var mask = document.createElement('div');
    mask.className = 'lc-mask';
    mask.innerHTML =
      '<div class="lc-modal" role="dialog" aria-modal="true" aria-label="쿠폰 코드 입력">' +
      '<div class="lc-h">🎁 쿠폰 코드 입력</div>' +
      '<div class="lc-b2">' +
      '<div>받으신 쿠폰의 <b>일련번호</b>를 넣으면 <b>권리분석 리포트 1건이 무료</b>로 열립니다.<br>' +
      '카톡·문자로 받은 쿠폰 이미지의 QR을 스캔해도 같은 곳으로 옵니다.</div>' +
      '<input type="text" id="lc-code" autocomplete="off" spellcheck="false" placeholder="LN-XXXX-XXXX" maxlength="24">' +
      '<div class="lc-err" id="lc-err"></div>' +
      '<div class="lc-act"><button type="button" class="lc-go" id="lc-ok">쿠폰 적용하기</button>' +
      '<button type="button" class="lc-close" id="lc-cancel">닫기</button></div>' +
      '<div class="lc-note">· 쿠폰 1장은 <b>한 번만</b> 쓸 수 있습니다(사용 즉시 소멸).<br>· 사용기간 ' + UNTIL + '까지.</div>' +
      '</div></div>';
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    document.body.appendChild(mask);
    var input = document.getElementById('lc-code');
    var err = document.getElementById('lc-err');
    var go = document.getElementById('lc-ok');
    function close() { if (mask.parentNode) mask.parentNode.removeChild(mask); }
    function submit() {
      var code = norm(input.value);
      if (!code) { err.textContent = '쿠폰 일련번호를 넣어 주세요.'; input.focus(); return; }
      if (!META[code] && !isSerial(code)) { err.textContent = '일련번호를 확인해 주세요. (예: LN-4K7P-9QMX)'; input.focus(); return; }
      go.disabled = true; go.textContent = '확인 중…';
      apply(code, { fromModal: true }).then(function (ok) {
        if (ok) close();
        else { go.disabled = false; go.textContent = '쿠폰 적용하기'; err.textContent = ''; }
      });
    }
    go.onclick = submit;
    document.getElementById('lc-cancel').onclick = close;
    input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
    setTimeout(function () { try { input.focus(); } catch (e) { /* 무시 */ } }, 60);
  }

  /* ───────────────────────────────────────────────────── 쿠폰 적용 */
  function apply(code, opt) {
    css();
    var c = norm(code);
    if (!META[c] && !isSerial(c)) { toast('쿠폰 일련번호를 확인해 주세요.'); return Promise.resolve(false); }
    return api('/coupon/verify?code=' + encodeURIComponent(c) + '&device=' + encodeURIComponent(deviceId()))
      .then(function (d) {
        /* ── 1회용 고유 일련번호 — 서버 기록(status)이 최종 판단 ── */
        if (d && d.serial) {
          if (d.error === 'BAD_CODE') { toast('일련번호를 확인해 주세요.'); return false; }
          if (d.revoked) { toast('회수된 쿠폰입니다 · 발급한 곳에 문의해 주세요'); return false; }
          if (d.expired) { toast('사용기간이 지난 쿠폰입니다 · ' + UNTIL + '까지였습니다'); return false; }
          if (d.used) {
            /* 다른 기기에서 이미 쓴 번호 — 이 기기에는 적용하지 않습니다. */
            toast('이미 사용한 쿠폰입니다 · 1회용 쿠폰입니다');
            return false;
          }
          CP.code = c;
          CP.label = (d.coupon && d.coupon.label) || labelOf(c);
          CP.kind = 'free-report'; CP.site = 'llano';
          CP.perm = (d.coupon && d.coupon.perm === 'unlimited') ? 'unlimited' : 'single';
          CP.until = String((d.coupon && d.coupon.until) || '');
          CP.used = false; CP.addr = ''; CP.graceUntil = 0; CP.at = Date.now();
          save(); paint();
          try { if (global.LLANO_AUTH && global.LLANO_AUTH.render) global.LLANO_AUTH.render(); } catch (e) { /* 무시 */ }
          try { document.dispatchEvent(new CustomEvent('llano:coupon', { detail: { code: CP.code, used: false } })); } catch (e) { /* 무시 */ }
          toast(isUnlimited()
            ? ('👑 VIP 기간권이 적용되었습니다 · ' + String(CP.until).replace(/-/g, '.') + '까지 무제한으로 열립니다')
            : '🎁 VIP 무료권이 적용되었습니다 · 주소를 조회하면 권리분석 리포트 1건이 열립니다');
          return true;
        }
        if (d && d.valid === false && d.error === 'BAD_CODE') { toast('쿠폰 코드를 확인해 주세요.'); return false; }
        if (d && d.expired) { toast('사용기간이 지난 쿠폰입니다 · ' + UNTIL + '까지였습니다'); return false; }
        /* 서버가 「이 기기는 이미 사용」이라고 하면 열어 주지 않습니다(1인 1회). */
        if (d && d.used) {
          CP.code = c; CP.label = (d.coupon && d.coupon.label) || META[c].label; CP.kind = (d.coupon && d.coupon.kind) || '';
          CP.used = true; CP.at = Date.now(); CP.count = Number(d.count) || 0;
          save(); paint();
          toast('이미 사용한 쿠폰입니다 · 쿠폰은 1인 1회만 사용할 수 있습니다');
          return false;
        }
        CP.code = c;
        CP.label = (d && d.coupon && d.coupon.label) || META[c].label;
        CP.kind = (d && d.coupon && d.coupon.kind) || '';
        CP.site = 'llano';
        CP.perm = (d && d.coupon && d.coupon.perm === 'unlimited') ? 'unlimited' : 'single';
        CP.until = String((d && d.coupon && d.coupon.until) || '');
        CP.used = false; CP.addr = ''; CP.graceUntil = 0; CP.at = Date.now();
        CP.count = Number(d && d.count) || 0;
        save(); paint();
        try { if (global.LLANO_AUTH && global.LLANO_AUTH.render) global.LLANO_AUTH.render(); } catch (e) { /* 무시 */ }
        try { if (global.LLANO_AUTH && global.LLANO_AUTH.clipReports) global.LLANO_AUTH.clipReports(); } catch (e) { /* 무시 */ }
        try { document.dispatchEvent(new CustomEvent('llano:coupon', { detail: { code: CP.code, used: false } })); } catch (e) { /* 무시 */ }
        toast('🎁 VIP 무료권이 적용되었습니다 · 주소를 조회하면 권리분석 리포트 1건이 열립니다');
        return true;
      })
      .catch(function () {
        /* 1회용 일련번호는 서버 확인 없이 열지 않습니다(재사용 방지). 옛 고정 코드만 예전처럼. */
        if (isSerial(c)) { toast('쿠폰을 확인하지 못했습니다 · 잠시 뒤 다시 시도해 주세요'); return false; }
        /* 서버에 못 닿아도 코드가 맞으면 이 기기 기록으로 열어 둡니다(입금·결제가 없는 무료권). */
        CP.code = c; CP.label = labelOf(c); CP.kind = 'free-report'; CP.site = 'llano';
        CP.used = false; CP.addr = ''; CP.graceUntil = 0; CP.at = Date.now();
        save(); paint();
        toast('🎁 쿠폰이 적용되었습니다 (서버 확인은 나중에 다시 시도합니다)');
        return true;
      });
  }

  /* ───────────────────────────────────────────────────── 잠금 창에 「쿠폰 코드 입력」 */
  function decorateVeil() {
    if (!document.querySelector('.la-rpt-veil')) return;
    var veils = document.querySelectorAll('.la-rpt-veil');
    for (var i = 0; i < veils.length; i++) {
      var v = veils[i];
      if (v.querySelector('.lc-veil-line')) continue;
      if (active()) continue;                       // 쿠폰을 쓰는 중·다 쓴 뒤에는 이 줄을 넣지 않습니다
      var line = document.createElement('div');
      line.className = 'lc-veil-line';
      line.innerHTML = '🎁 <b>무료 쿠폰</b>이 있으신가요? 코드를 넣으면 이 리포트가 무료로 열립니다.' +
        '<button type="button">쿠폰 코드 입력</button>';
      var b = line.querySelector('button');
      if (b) b.onclick = function (e) { if (e && e.preventDefault) e.preventDefault(); openModal(); };
      v.appendChild(line);
    }
  }

  /* 리포트가 실제로 그려지면 = 쿠폰으로 1건을 연 것 → 사용 처리 */
  function watchReport() {
    var el = document.getElementById('heroRpt');
    if (!el) { setTimeout(watchReport, 1500); return; }
    var done = false;
    function check() {
      if (done || !active() || CP.used) return;
      var html = String(el.innerHTML || '');
      if (el.hidden || html.length < 4000) return;
      done = true;
      var a = document.getElementById('heroAddr') || document.getElementById('hubAddr') || document.getElementById('ahAddr');
      var addr = a ? String(a.value || '').trim() : '';
      if (isUnlimited()) {
        toast('👑 VIP 기간권으로 열었습니다 · ' + String(CP.until).replace(/-/g, '.') + '까지 무제한입니다');
        return;
      }
      consume(addr);
      toast('🎁 쿠폰으로 이 리포트를 열었습니다 · 이 물건은 오늘까지 다시 볼 수 있습니다');
    }
    try { new MutationObserver(check).observe(el, { childList: true, subtree: false }); } catch (e) { /* 무시 */ }
    setInterval(check, 2500);
  }

  function fromUrl() {
    var m = /[?&]coupon=([^&#]*)/.exec(search());
    return m ? decodeURIComponent(m[1]) : '';
  }

  function init() {
    css();
    load();
    var urlCode = fromUrl();
    if (urlCode) {
      apply(urlCode, { fromUrl: true });
    } else if (active()) {
      paint();
    }
    try { watchReport(); } catch (e) { /* 무시 */ }
    /* 잠금 창은 나중에 그려지므로 주기적으로 확인해 쿠폰 줄을 붙입니다. */
    setInterval(function () { try { decorateVeil(); } catch (e) { /* 무시 */ } }, 1800);
    setTimeout(function () { try { decorateVeil(); } catch (e) { /* 무시 */ } }, 900);
    document.addEventListener('llano:ready', function () { try { paint(); decorateVeil(); } catch (e) { /* 무시 */ } });
  }

  global.LLANO_COUPON = {
    code: function () { return CP.code; },
    state: function () {
      return { code: CP.code, label: CP.label, kind: CP.kind, used: CP.used, addr: CP.addr, at: CP.at, count: CP.count, active: active(), perm: CP.perm, until: CP.until, unlimited: isUnlimited(), daysLeft: daysLeft() };
    },
    allows: allows,
    consume: consume,
    apply: apply,
    open: openModal,
    clear: clear,
    deviceId: deviceId,
    isUnlimited: isUnlimited,
    until: UNTIL
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
