#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 (#77029 · #77038)
   ① 🌐 통역 ON/OFF 원터치 토글을 통화 화면 상단에 항상 보이게 (자막 바는 그대로)
   ② 회원이든 아니든 📞 일반전화는 바로 / 비회원이 음성·화상을 누르면 가볍게 안내
"""
import io

h = io.open('index.html', encoding='utf-8').read()
c = io.open('app.css', encoding='utf-8').read()
j = io.open('app.js', encoding='utf-8').read()

assert 'btnInterpQuick' not in h and 'call-tr-btn' not in h

# ── ① 통화 상단에 🌐 통역 ON/OFF 원터치 토글 ────────────────────────
old = '''          <button type="button" class="call-opt-btn" id="btnCallOpts" aria-expanded="false" aria-controls="callOpts"'''
new = '''          <button type="button" class="call-tr-btn on" id="btnInterpQuick" aria-pressed="true"
                  title="자동 동시통역을 끄려면 누르세요">🌐 <span>통역 ON</span></button>
          <button type="button" class="call-opt-btn" id="btnCallOpts" aria-expanded="false" aria-controls="callOpts"'''
assert old in h
h = h.replace(old, new, 1)
io.open('index.html', 'w', encoding='utf-8').write(h)

# ── ② CSS ────────────────────────────────────────────────────────
c += r'''

/* ══════════════════════════════════════════════════════════════════════
   🌐 2026-12-16 (#77038) — 통역 ON/OFF 원터치 토글 (통화 화면에 항상 보이게)
   ══════════════════════════════════════════════════════════════════════ */
.call-tr-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 10px;border-radius:999px;
  border:1.5px solid #bfe3d3;background:#ffffff;color:#0b4a38;font-size:11.5px;font-weight:900;white-space:nowrap}
.call-tr-btn.on{background:#0f766e;border-color:#0f766e;color:#ffffff}
.call-tr-btn.off{background:#ffffff;border-color:#cbd5e1;color:#475569}
.call-tr-btn.off span{text-decoration:none}
@media (max-width:640px){
  .call-tr-btn{padding:0 8px;font-size:11px}
}

/* ══════════════════════════════════════════════════════════════════════
   😊 2026-12-16 (#77029) — 비회원에게 음성·화상을 눌렀을 때만 가볍게 안내
   ══════════════════════════════════════════════════════════════════════ */
.cp2-guide{display:flex;flex-direction:column;gap:8px;padding:2px 2px 4px}
.cp2-guide[hidden]{display:none!important}
.cp2-guide b{font-size:16px;font-weight:900;color:#0c2f22;text-align:center;padding-top:4px}
.cp2-guide p{margin:0 0 2px;font-size:13px;font-weight:700;color:#5b7268;line-height:1.5;text-align:center;word-break:keep-all}
.cp2-guide .cp2c-b.inv{background:#4f46e5;border-color:#4338ca;color:#ffffff}
.cp2c-note{display:block;font-size:11.5px;font-weight:800;color:#b45309;background:#fffbeb;
  border:1px solid #fde68a;border-radius:10px;padding:6px 9px;text-align:center}
'''
io.open('app.css', 'w', encoding='utf-8').write(c)

# ── ③ interpPaint — 상단 토글 상태 함께 갱신 ──────────────────────
old_paint = """      var ov = $('#interpOverlay');
      if (ov) ov.classList.toggle('off', !INTERP.on);"""
new_paint = """      /* #77038 — 통화 화면 상단 🌐 통역 ON/OFF 토글도 같은 상태로 */
      var qb = $('#btnInterpQuick');
      if (qb) {
        qb.classList.toggle('on', !!INTERP.on);
        qb.classList.toggle('off', !INTERP.on);
        qb.setAttribute('aria-pressed', INTERP.on ? 'true' : 'false');
        var qs = qb.querySelector('span');
        if (qs) qs.textContent = INTERP.on ? t1('통역 ON') : t1('통역 OFF');
        qb.title = INTERP.on ? t1('자동 동시통역을 끄려면 누르세요') : t1('자동 동시통역을 켜려면 누르세요');
      }
      var ov = $('#interpOverlay');
      if (ov) ov.classList.toggle('off', !INTERP.on);"""
assert old_paint in j
j = j.replace(old_paint, new_paint, 1)

# ── ④ 통역 토글 바인딩 ───────────────────────────────────────────
old_bind = """    if ($('#btnCallRooms')) $('#btnCallRooms').addEventListener('click', function () {"""
new_bind = """    if ($('#btnInterpQuick')) $('#btnInterpQuick').addEventListener('click', function () {
      /* 같은 동작을 한 곳에서 — 기존 통역 버튼을 그대로 눌러 줍니다 */
      var b = $('#btnInterp');
      if (b) { b.click(); return; }
      try { INTERP.on = !INTERP.on; interpPaint(); } catch (eIQ) { }
    });
    if ($('#btnCallRooms')) $('#btnCallRooms').addEventListener('click', function () {"""
assert old_bind in j
j = j.replace(old_bind, new_bind, 1)

# ── ⑤ 전화 시트 — 회원/비회원 구분 + 안내 시트 ────────────────────
old_choose_block = """          '<div class="cp2-choose" id="cp2Choose" hidden>' +
            '<div class="cp2c-who"><b id="cp2cName">—</b><i id="cp2cNum"></i></div>' +"""
new_choose_block = """          '<div class="cp2-choose" id="cp2Choose" hidden>' +
            '<div class="cp2c-who"><b id="cp2cName">—</b><i id="cp2cNum"></i></div>' +
            '<em class="cp2c-note" id="cp2cNote" hidden>📱 ' + esc(t1('앱 미가입 — 일반전화는 바로 걸립니다')) + '</em>' +"""
assert old_choose_block in j
j = j.replace(old_choose_block, new_choose_block, 1)

old_guide_anchor = """          '<button type="button" class="cp2c-back" id="cp2Back">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +"""
new_guide_anchor = """          '<button type="button" class="cp2c-back" id="cp2Back">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +
          '<div class="cp2-guide" id="cp2Guide" hidden>' +
            '<b>😊 ' + esc(t1('앱 미가입 상태')) + '</b>' +
            '<p id="cp2GuideTx">' + esc(t1('음성·화상 통화는 라노원에 가입해야 됩니다. 지금은 일반전화로 바로 걸 수 있어요.')) + '</p>' +
            '<button type="button" class="cp2c-b tel" id="cp2GuideTel"><span aria-hidden="true">📞</span><em>' + esc(t1('일반전화 바로 걸기')) + '</em></button>' +
            '<button type="button" class="cp2c-b inv" id="cp2GuideInv"><span aria-hidden="true">🔗</span><em>' + esc(t1('초대 링크 보내기')) + '</em></button>' +
            '<button type="button" class="cp2c-back" id="cp2GuideBack">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +"""
assert old_guide_anchor in j
j = j.replace(old_guide_anchor, new_guide_anchor, 1)

# showChoose 에서 안내 숨기고, 비회원 표시
old_show = """        choose.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
      }"""
new_show = """        var guide = box.querySelector('#cp2Guide');
        if (guide) guide.hidden = true;
        var note = box.querySelector('#cp2cNote');
        if (note) note.hidden = isRoom || !!(m.id && String(m.id).indexOf('loc-') !== 0);
        choose.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
      }
      /* 😊 비회원 — 음성·화상을 눌렀을 때만: 일반전화 바로 / 초대 링크 */
      function callIsMember(m) {
        if (!m) return false;
        var id = String(m.id || '');
        if (!id) return false;
        return id.indexOf('loc-') !== 0 && id.indexOf('me-') !== 0;
      }
      function showJoinGuide(m) {
        var g = box.querySelector('#cp2Guide');
        if (!g) return;
        cur = m;
        var telB = g.querySelector('#cp2GuideTel');
        if (telB) telB.hidden = !phoneOf(m);
        choose.hidden = true; g.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
      }
      function friendInviteUrl(m) {
        var nick = (S && S.profile && S.profile.nick) ? S.profile.nick : '라노원';
        var rm = 'dm-' + (m && m.id ? m.id : '');
        return location.origin + '/ai/?invite=' + encodeURIComponent(nick) +
          '&room=' + encodeURIComponent(rm) + '&install=1';
      }
      function sendFriendInvite(m) {
        var u = friendInviteUrl(m);
        var ph = phoneOf(m);
        if (ph) {
          var txt = '[' + ((S && S.profile && S.profile.nick) || '라노원') + '] 라노원에서 통화해요! 아래 링크를 누르면 설치 없이 바로 연결됩니다 👉 ' + u;
          var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
          try {
            location.href = 'sms:' + ph + (ios ? '&' : '?') + 'body=' + encodeURIComponent(txt);
            toast('💬 ' + t1('초대 문자를 준비했습니다'));
            return;
          } catch (e) { }
        }
        try {
          navigator.clipboard.writeText(u).then(function () { toast('🔗 ' + t1('초대 링크를 복사했습니다')); },
            function () { toast('🔗 ' + u); });
        } catch (e2) { toast('🔗 ' + u); }
      }"""
assert old_show in j
j = j.replace(old_show, new_show, 1)

# 안내 시트 버튼 바인딩 (choose 바인딩 근처)
old_cbind = """      choose.addEventListener('click', function (ev) {"""
new_cbind = """      var guideEl = box.querySelector('#cp2Guide');
      if (guideEl) {
        guideEl.querySelector('#cp2GuideBack').addEventListener('click', function () { showList(); });
        guideEl.querySelector('#cp2GuideTel').addEventListener('click', function () {
          var m = cur;
          if (!m) return;
          callTel(m);
        });
        guideEl.querySelector('#cp2GuideInv').addEventListener('click', function () {
          if (cur) sendFriendInvite(cur);
        });
      }
      choose.addEventListener('click', function (ev) {"""
assert old_cbind in j
j = j.replace(old_cbind, new_cbind, 1)

# 음성·화상 클릭 시 비회원이면 안내로
old_cc = """        if (what === 'tel') callTel(cur);
        else if (what === 'voice') callVoice(cur);
        else if (what === 'video') callVideo(cur);"""
new_cc = """        if (what === 'tel') callTel(cur);
        else if (what === 'voice') { if (!callIsMember(cur)) showJoinGuide(cur); else callVoice(cur); }
        else if (what === 'video') { if (!callIsMember(cur)) showJoinGuide(cur); else callVideo(cur); }"""
assert old_cc in j
j = j.replace(old_cc, new_cc, 1)

io.open('app.js', 'w', encoding='utf-8').write(j)
print('OK — 통역 토글 · 회원/비회원 안내 반영')
