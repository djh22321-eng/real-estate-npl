#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CEO 관제실(ceo/index.html)에 👆 지문·얼굴 1초 간편 로그인 UI 를 넣습니다.

  python3 _ceo_passkey_patch.py <입력 index.html> <출력 index.html>

· 잠금 화면: [👆 지문·얼굴로 1초 열기] 버튼(이 기기에 등록된 경우에만 보입니다)
· 상단 바: 👆 버튼(누르면 이 기기 등록 / 등록 기기 관리)
· ⚙️ 관리자 모드 → [👆 간편 로그인] 탭: 등록 버튼 + 등록된 기기 목록 + 원격 해제
· 이미 들어 있으면 건너뜁니다. 앵커가 없으면 아무것도 쓰지 않고 중단합니다.
"""
from __future__ import annotations

import os
import sys

CSS = r"""
/* ══════════ 👆 지문·얼굴 1초 간편 로그인 (WebAuthn 패스키) — 2026-12-13 ══════════ */
.pkbtn{width:100%;margin-top:10px;display:flex;align-items:center;justify-content:center;gap:10px;padding:11px 12px;border-radius:13px;border:1px solid rgba(52,211,153,.5);background:rgba(52,211,153,.13);color:var(--ink);font:inherit;cursor:pointer;transition:transform .12s,background .12s}
.pkbtn:hover{background:rgba(52,211,153,.2)}
.pkbtn:active{transform:scale(.98)}
.pkbtn[disabled]{opacity:.6}
.pkbtn .pk-ic{flex:none;width:22px;height:22px;display:block;color:#0F766E}
.pkbtn .pk-ic svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round}
.pkbtn .pk-tx{display:flex;flex-direction:column;align-items:flex-start;line-height:1.25;text-align:left;min-width:0}
.pkbtn .pk-tx b{font-size:14px;font-weight:900;letter-spacing:-.01em}
.pkbtn .pk-tx i{font-style:normal;margin-top:2px;font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:215px}
#btnPk.pkicon svg{width:17px;height:17px;stroke:var(--ink2);fill:none;stroke-width:1.9;stroke-linecap:round}
body[data-theme] #btnPk.pkicon svg{stroke:#1E3F55}
body[data-theme] .pkbtn{background:#EAFBF3;border:1.5px solid #9FE3C4;color:#065F46}
body[data-theme] .pkbtn:hover{background:#DDF7EA}
body[data-theme] .pkbtn .pk-tx i{color:#3E7D66}
.pkdevs{display:flex;flex-direction:column;gap:7px;margin:8px 0 4px}
.pkrow{display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid rgba(255,255,255,.12);border-radius:11px;background:rgba(255,255,255,.04)}
.pkrow-t{display:flex;flex-direction:column;line-height:1.3;min-width:0;flex:1}
.pkrow-t b{font-size:12.5px;font-weight:800}
.pkrow-t span{font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pkempty{font-size:11.5px;color:var(--muted);padding:10px 2px}
body[data-theme] .pkrow{background:#F7FCFF;border:1px solid #D8E9F4}
body[data-theme] .pkempty,body[data-theme] .pkrow-t span{color:#5B7387}
@media(max-width:760px){ .pkbtn .pk-tx b{font-size:13px} .pkbtn .pk-tx i{max-width:170px} }
@media(max-width:480px){ #btnPk.pkicon{display:none} }
"""

LOCK_BTN = r"""    <button class="pkbtn" id="btnPkLogin" type="button" hidden aria-label="지문·얼굴로 간편 로그인">
      <span class="pk-ic" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6c-4.6 0-8.4 3.8-8.4 8.4"/><path d="M20.4 12c0-4.6-3.8-8.4-8.4-8.4"/><path d="M12 7.2c-2.6 0-4.8 2.2-4.8 4.8v1.7"/><path d="M16.8 12c0-2.6-2.2-4.8-4.8-4.8"/><path d="M12 10.6c-.9 0-1.6.7-1.6 1.6v2.3c0 2.6-.9 4.4-2.1 5.6"/><path d="M15.2 15.4c0 2-.4 3.5-1.1 4.9"/><path d="M12 14.7v3c0 1.2-.2 2.2-.6 3.1"/><path d="M7.2 16.8c.6-1.1.8-2.2.8-3.4"/></svg></span>
      <span class="pk-tx"><b>지문·얼굴로 1초 열기</b><i id="pkLoginSub">이 기기에 등록한 간편 로그인</i></span>
    </button>
"""

TOP_BTN = r"""      <button class="iconbtn pkicon" id="btnPk" type="button" aria-label="지문·얼굴 간편 로그인" title="👆 이 기기 지문·얼굴 간편 로그인 등록 · 등록 기기 관리"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6c-4.6 0-8.4 3.8-8.4 8.4"/><path d="M20.4 12c0-4.6-3.8-8.4-8.4-8.4"/><path d="M12 7.2c-2.6 0-4.8 2.2-4.8 4.8v1.7"/><path d="M16.8 12c0-2.6-2.2-4.8-4.8-4.8"/><path d="M12 10.6c-.9 0-1.6.7-1.6 1.6v2.3c0 2.6-.9 4.4-2.1 5.6"/><path d="M15.2 15.4c0 2-.4 3.5-1.1 4.9"/><path d="M12 14.7v3c0 1.2-.2 2.2-.6 3.1"/><path d="M7.2 16.8c.6-1.1.8-2.2.8-3.4"/></svg></button>
"""

TAB_BTN = r"""      <button data-atab="passkey" type="button">👆 간편 로그인</button>
"""

PANEL = r"""      <div data-apanel="passkey" hidden>
        <div class="agrp">
          <h4>👆 이 기기 지문·얼굴 간편 로그인</h4>
          <p class="anote">한 번 등록해 두면 다음부터는 PIN을 누르지 않고 <b>지문·얼굴 한 번</b>으로 이 관제실이 열립니다. 비밀키는 이 기기 안에만 있고 서버에는 공개키만 둡니다. PIN은 그대로 쓸 수 있습니다.</p>
          <button class="btn pri" id="btnPkRegister" type="button" style="width:100%;justify-content:center;padding:11px">👆 이 기기 지문·얼굴 간편 로그인 등록</button>
          <p class="anote" id="pkRegNote">삼성폰·지문 있는 노트북에서 각각 한 번씩 등록하세요. 등록한 기기에서만 지문·얼굴로 열립니다.</p>
        </div>
        <div class="agrp">
          <h4>등록된 기기 <em id="pkDevCount">0</em></h4>
          <div class="pkdevs" id="pkDevices"><div class="pkempty">불러오는 중…</div></div>
          <p class="anote">기기를 잃어버렸으면 여기서 <b>해제</b>하세요. 서버에서 즉시 지워져 그 기기에서는 지문으로 열 수 없고, <b>그 기기가 받은 로그인 세션도 함께 끊깁니다</b>. 다른 기기는 PIN으로 계속 열 수 있습니다.</p>
        </div>
      </div>

"""

JS = r"""  /* ══════════ 👆 지문·얼굴 1초 간편 로그인 (WebAuthn 패스키) — 2026-12-13 ══════════
     · 비밀키는 기기 안에만, 서버에는 공개키만 둡니다. 서버가 챌린지·출처·서명을 확인한 뒤 세션을 줍니다.
     · PIN(어디서든 혼자 열기)은 그대로 두고, 등록한 기기에서만 지문·얼굴로 빠르게 엽니다. */
  var PK_HINT = 'ceo.pk.v1';
  var PK_BUSY = false;
  function pkSupported(){
    try { return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get && window.isSecureContext !== false); } catch (e){ return false; }
  }
  function pkHint(){ try { return JSON.parse(localStorage.getItem(PK_HINT) || 'null'); } catch (e){ return null; } }
  function pkHintSet(v){ try { if (v) localStorage.setItem(PK_HINT, JSON.stringify(v)); else localStorage.removeItem(PK_HINT); } catch (e){} }
  function pkU8(s){
    var t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    try {
      var bin = atob(t), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return u;
    } catch (e){ return new Uint8Array(0); }
  }
  function pkB64(buf){
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i += 4096) s += String.fromCharCode.apply(null, u.subarray(i, i + 4096));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function pkApi(sub, body, method){
    var m = method || 'POST';
    var h = { 'Content-Type': 'application/json' };
    if (AUTH_TOK) h['X-Admin-Token'] = AUTH_TOK;
    if (PIN) h['X-Admin-Pin'] = PIN;
    var opt = { method: m, headers: h, cache: 'no-store', credentials: 'omit' };
    if (body !== null && body !== undefined) opt.body = JSON.stringify(body);
    return fetch(API + '/ceo/passkey/' + sub, opt).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(d){
        if (!r.ok || !d || d.ok !== true){
          var e = new Error((d && (d.message || d.error)) || ('실패(' + r.status + ')'));
          e.status = r.status; e.code = d && d.error; e.detail = d;
          throw e;
        }
        return d;
      });
    });
  }
  function pkPaintLock(){
    var b = $('#btnPkLogin'); if (!b) return;
    var h = pkHint();
    b.hidden = !(h && h.name);
    var s = $('#pkLoginSub');
    if (s) s.textContent = (h && h.name) ? h.name : '이 기기에 등록한 간편 로그인';
  }
  function pkLogin(){
    if (PK_BUSY) return;
    if (!pkSupported()){ fail('이 브라우저에서는 지문·얼굴 로그인을 쓸 수 없습니다. PIN으로 열어 주세요.'); return; }
    PK_BUSY = true;
    var b = $('#btnPkLogin'); if (b) b.disabled = true;
    $('#errmsg').textContent = '';
    pkApi('login-begin', {}).then(function(d){
      var pk = d.publicKey || {};
      var opts = {
        challenge: pkU8(pk.challenge),
        rpId: pk.rpId,
        allowCredentials: (pk.allowCredentials || []).map(function(c){ return { type: 'public-key', id: pkU8(c.id) }; }),
        timeout: pk.timeout || 120000,
        userVerification: pk.userVerification || 'preferred'
      };
      return navigator.credentials.get({ publicKey: opts }).then(function(cred){
        if (!cred) throw new Error('취소되었습니다');
        var r = cred.response;
        return pkApi('login-finish', { cid: d.cid, credential: {
          id: cred.id, rawId: pkB64(cred.rawId), type: cred.type,
          response: {
            clientDataJSON: pkB64(r.clientDataJSON),
            authenticatorData: pkB64(r.authenticatorData),
            signature: pkB64(r.signature),
            userHandle: r.userHandle ? pkB64(r.userHandle) : ''
          }
        } });
      });
    }).then(function(d){
      AUTH_TOK = String(d.token || '');
      PIN = '';
      try { localStorage.setItem(SESSKEY, JSON.stringify({ t: AUTH_TOK, until: d.until || '' })); } catch (e){}
      var h = pkHint() || {};
      h.at = new Date().toISOString();
      if (d.device && d.device.name) h.name = d.device.name;
      pkHintSet(h);
      digits = '';
      if ($('#pinTextInput')) $('#pinTextInput').value = '';
      try { paintDots(); } catch (e){}
      unlock();
      toast('👆 ' + ((d.device && d.device.name) || '지문·얼굴') + '로 관제실을 열었습니다');
    }).catch(function(e){
      var nm = String((e && e.name) || '');
      var msg = String((e && e.message) || e);
      if (e && e.code === 'NO_PASSKEY'){ pkHintSet(null); pkPaintLock(); msg = '이 기기에는 등록된 간편 로그인이 없습니다. PIN으로 열고 [👆 등록]을 눌러 주세요.'; }
      else if (nm === 'NotAllowedError' || nm === 'AbortError' || /취소/.test(msg)) msg = '지문·얼굴 확인이 취소되었습니다. 다시 누르거나 PIN으로 열어 주세요.';
      else if (nm === 'SecurityError') msg = '지문·얼굴 로그인은 llano.co.kr 주소에서만 됩니다.';
      fail(msg.slice(0, 90));
    }).then(function(){
      PK_BUSY = false;
      var b2 = $('#btnPkLogin'); if (b2) b2.disabled = false;
    });
  }
  function pkPaintDevices(list){
    var box = $('#pkDevices'); if (!box) return;
    var arr = list || [];
    var c = $('#pkDevCount'); if (c) c.textContent = String(arr.length);
    if (!arr.length){ box.innerHTML = '<div class="pkempty">아직 등록된 기기가 없습니다. 위 버튼으로 이 기기를 등록해 주세요.</div>'; return; }
    box.innerHTML = arr.map(function(x){
      var last = x.last ? String(x.last).slice(0, 10) : '';
      var made = x.created ? String(x.created).slice(0, 10) : '';
      return '<div class="pkrow">' +
        '<div class="pkrow-t"><b>' + esc(x.name || '내 기기') + '</b>' +
        '<span>' + (last ? '마지막 사용 ' + last : '등록 ' + made) + (x.sid ? ' · ' + esc(x.sid) : '') + '</span></div>' +
        '<button class="btn xs" type="button" data-pkrevoke="' + esc(x.id) + '">해제</button>' +
      '</div>';
    }).join('');
  }
  function pkLoadDevices(){
    var box = $('#pkDevices');
    if (!authed){ if (box) box.innerHTML = '<div class="pkempty">PIN으로 들어오면 등록된 기기를 볼 수 있습니다.</div>'; return; }
    pkApi('list', null, 'GET').then(function(d){ pkPaintDevices(d.devices || []); })
      .catch(function(e){ if (box) box.innerHTML = '<div class="pkempty">목록을 불러오지 못했습니다: ' + esc(String((e && e.message) || e).slice(0, 60)) + '</div>'; });
  }
  function pkRevoke(id, btn){
    if (!id) return;
    if (!window.confirm('이 기기의 지문·얼굴 간편 로그인을 해제할까요?\n해제하면 그 기기에서는 PIN으로만 열 수 있습니다.')) return;
    if (btn){ btn.disabled = true; btn.textContent = '해제 중…'; }
    pkApi('revoke', { id: id }).then(function(d){
      pkPaintDevices(d.devices || []);
      var h = pkHint();
      if (h && h.sid && String(h.sid) === String(id).slice(0, 10)){ pkHintSet(null); pkPaintLock(); }
      toast('이 기기의 간편 로그인과 세션을 해제했습니다');
    }).catch(function(e){
      toast('해제 실패: ' + String((e && e.message) || e).slice(0, 60), true);
      if (btn){ btn.disabled = false; btn.textContent = '해제'; }
    });
  }
  function pkRegister(btn){
    if (PK_BUSY) return;
    if (!pkSupported()){ toast('이 브라우저에서는 지문·얼굴을 쓸 수 없습니다 (llano.co.kr 주소에서 열어 주세요)', true); return; }
    PK_BUSY = true;
    var label = btn ? btn.textContent : '';
    if (btn){ btn.disabled = true; btn.textContent = '등록 중…'; }
    var note = $('#pkRegNote');
    pkApi('register-begin', {}).then(function(d){
      var pk = d.publicKey || {};
      var opts = {
        rp: pk.rp,
        user: { id: pkU8(pk.user.id), name: pk.user.name, displayName: pk.user.displayName },
        challenge: pkU8(pk.challenge),
        pubKeyCredParams: pk.pubKeyCredParams || [{ type: 'public-key', alg: -7 }],
        timeout: pk.timeout || 120000,
        attestation: pk.attestation || 'none',
        authenticatorSelection: pk.authenticatorSelection || { residentKey: 'preferred', userVerification: 'preferred' },
        excludeCredentials: (pk.excludeCredentials || []).map(function(c){ return { type: 'public-key', id: pkU8(c.id) }; })
      };
      return navigator.credentials.create({ publicKey: opts }).then(function(cred){
        if (!cred) throw new Error('등록이 취소되었습니다');
        var r = cred.response;
        var transports = [];
        try { if (r.getTransports) transports = r.getTransports() || []; } catch (e){}
        return pkApi('register-finish', { cid: d.cid, credential: {
          id: cred.id, rawId: pkB64(cred.rawId), type: cred.type,
          response: { clientDataJSON: pkB64(r.clientDataJSON), attestationObject: pkB64(r.attestationObject), transports: transports }
        } });
      });
    }).then(function(d){
      var dev = d.device || {};
      pkHintSet({ name: dev.name || '이 기기', sid: dev.sid || '', at: new Date().toISOString() });
      pkPaintLock();
      pkPaintDevices(d.devices || []);
      if (note) note.textContent = '등록 완료: ' + (dev.name || '이 기기') + '. 이 기기에서는 이제 PIN 없이 지문·얼굴로 열립니다.';
      toast('👆 ' + (dev.name || '이 기기') + ' 등록 완료 — 다음부터 지문·얼굴로 열립니다');
    }).catch(function(e){
      var nm = String((e && e.name) || '');
      if (e && e.code === 'NO_PASSKEY') { /* 목록 새로고침만 */ }
      if (nm === 'NotAllowedError' || nm === 'AbortError') toast('등록을 취소했습니다', true);
      else if (nm === 'InvalidStateError') toast('이미 등록된 기기입니다 — 아래 목록에서 확인해 주세요', true);
      else if (e && e.status === 401) toast('관리자 인증이 만료되었습니다. 🔒 로 잠갔다가 PIN으로 다시 열어 주세요', true);
      else toast('등록 실패: ' + String((e && e.message) || e).slice(0, 70), true);
    }).then(function(){
      PK_BUSY = false;
      if (btn){ btn.disabled = false; btn.textContent = label || '👆 이 기기 지문·얼굴 간편 로그인 등록'; }
    });
  }
  if ($('#btnPkLogin')) $('#btnPkLogin').addEventListener('click', pkLogin);
  if ($('#btnPkRegister')) $('#btnPkRegister').addEventListener('click', function(){ pkRegister(this); });
  if ($('#btnPk')) $('#btnPk').addEventListener('click', function(){
    if (!authed){ toast('PIN으로 먼저 들어와 주세요', true); return; }
    openAdmin();
    aTab('passkey');
    pkLoadDevices();
    if (!pkHint()) setTimeout(function(){ if (authed) pkRegister($('#btnPkRegister')); }, 260);
  });
  document.addEventListener('click', function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-pkrevoke]') : null;
    if (!b) return;
    ev.preventDefault();
    pkRevoke(b.getAttribute('data-pkrevoke'), b);
  });
  document.addEventListener('click', function(ev){
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-atab="passkey"]') : null;
    if (t) pkLoadDevices();
  });
  pkPaintLock();

"""

ANCHORS = {
    'css': '</style>\n</head>',
    'lock': '      <button class="ok" id="btnLogin">입력 완료</button>\n    </div>',
    'top': '      <button class="iconbtn" id="btnLock" aria-label="잠금" title="잠금">',
    'tab': '<button data-atab="pin" type="button">PIN·보안</button>',
    'panel': '      <div data-apanel="avatar" hidden>',
    'js': "  /* ── 잠금/해제 ── */\n  var digits = '';",
}


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit('사용: python3 _ceo_passkey_patch.py <입력 index.html> <출력 index.html>')
    src_path, out_path = sys.argv[1], sys.argv[2]
    src = open(src_path, encoding='utf-8').read()
    before = len(src)
    if 'id="btnPkLogin"' in src:
        print(' 이미 들어 있음 — 그대로 둡니다:', src_path)
        if os.path.abspath(src_path) != os.path.abspath(out_path):
            open(out_path, 'w', encoding='utf-8').write(src)
        return
    for name, a in ANCHORS.items():
        if src.count(a) != 1:
            sys.exit('앵커 이상(%s): %d회 — 손대지 않고 중단합니다.' % (name, src.count(a)))

    src = src.replace(ANCHORS['css'], CSS + ANCHORS['css'], 1)
    src = src.replace(ANCHORS['lock'], ANCHORS['lock'] + '\n' + LOCK_BTN, 1)
    src = src.replace(ANCHORS['top'], TOP_BTN + ANCHORS['top'], 1)
    src = src.replace(ANCHORS['tab'], ANCHORS['tab'] + '\n' + TAB_BTN.rstrip('\n'), 1)
    src = src.replace(ANCHORS['panel'], PANEL + ANCHORS['panel'], 1)
    src = src.replace(ANCHORS['js'], JS + ANCHORS['js'], 1)
    delta = len(src) - before
    open(out_path, 'w', encoding='utf-8').write(src)
    print(' patched:', src_path, '→', out_path, '(+%d bytes)' % delta)


if __name__ == '__main__':
    main()
