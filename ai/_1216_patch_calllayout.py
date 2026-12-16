#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 (#76932 · #76954 · #76961 · #76970 · #76985)
   ① 화상·전화 화면 구도 — 통화 중 상단을 슬림하게, 영상 화면을 화면 높이의 58~65% 이상으로
   ② 초단순 전화 UX — ⚙️ 통화 옵션 한 겹 접기
   ③ 전화 걸기 시트 — 검색 1개 · ⭐즐겨찾기 · 🕒최근 통화 · 줄을 누르면 [📞 일반전화 / 🎙️ 음성 / 📹 화상] 3버튼만
   · AI 비서 / SNS 톡 화면은 손대지 않습니다.
"""
import io

HTML = 'index.html'
CSS = 'app.css'
JS = 'app.js'
SW = 'sw.js'

h = io.open(HTML, encoding='utf-8').read()
c = io.open(CSS, encoding='utf-8').read()
j = io.open(JS, encoding='utf-8').read()
w = io.open(SW, encoding='utf-8').read()

assert 'callOpts' not in h, '이미 적용됨(HTML)'

# ───────────────────────────────────────────────────────────────
# ① index.html — 통화 화면 재배치 (기능은 그대로, 한 겹 안으로)
# ───────────────────────────────────────────────────────────────
start = h.index('    <section class="call-view" id="callView" hidden>')
end = h.index('    </section>', start) + len('    </section>')
block = h[start:end]

i_pres = block.index('<div class="call-presets" id="callPresets">')
i_title = block.index('<b class="call-title"')
i_acts = block.index('<div class="call-acts">')
i_barclose = block.index('      </div>\n      <!-- 🌐 자동 동시통역')
i_interp = block.index('<div class="interp-bar" id="interpBar">')
i_invite_tail = block.index('<!-- 💬 통화 대기 중')
i_invite = block.index('<div class="call-invite" id="callInviteCard"')
i_stage = block.index('<div class="call-stage" id="callStage">')

presets_html = block[i_pres:i_title].rstrip()
dirfx_html = block[block.index('<div class="call-dir-fx"'):i_acts].rstrip()
acts_html = block[i_acts:i_barclose].rstrip()
interp_html = block[i_interp:i_invite_tail].rstrip()
invite_html = block[i_invite:i_stage].rstrip()
stage_html = block[i_stage:]

for chunk, name in ((presets_html, 'presets'), (dirfx_html, 'dirfx'), (acts_html, 'acts'),
                    (interp_html, 'interp'), (invite_html, 'invite'), (stage_html, 'stage')):
    assert chunk, name


def indent(txt, n):
    pad = ' ' * n
    return '\n'.join((pad + ln) if ln.strip() else ln for ln in txt.split('\n'))


new_block = (
    '    <section class="call-view" id="callView" hidden>\n'
    '      <!-- 2026-12-16 (#76932 · #76954 · #76985) — 통화 화면은 실제 영상만 크게.\n'
    '           방 고르기·동시통역·초대 링크·알림 모드·부가 버튼은 [⚙️ 통화 옵션 ▾] 한 겹 안으로 접었습니다. -->\n'
    '      <div class="call-top" id="callTop">\n'
    '        <div class="call-bar" id="callBar">\n'
    '          <b class="call-title" id="callTitle">📞 통화 대기 중</b>\n'
    '          <!-- ↗ 발신 중 / ↙ 수신 중 — 누가 걸었는지(이름·번호)와 방향 (2026-12-16 · #76426) -->\n'
    + indent(dirfx_html, 10) + '\n'
    '          <button type="button" class="call-opt-btn" id="btnCallOpts" aria-expanded="false" aria-controls="callOpts"\n'
    '                  title="방 고르기 · 자동 동시통역 · 초대 링크 · 알림 모드">⚙️ <span>통화 옵션</span><i class="co-caret" aria-hidden="true">▾</i></button>\n'
    '        </div>\n'
    '        <!-- ⚙️ 통화 옵션 — 눌렀을 때만 영상 위로 펼쳐집니다(영상 크기는 그대로) -->\n'
    '        <div class="call-opts" id="callOpts" hidden>\n'
    + indent(acts_html, 10) + '\n'
    + indent(presets_html, 10) + '\n'
    + indent(interp_html, 10) + '\n'
    '          <div class="call-opt-snd" id="callOptSnd" role="group" aria-label="알림 모드">\n'
    '            <button type="button" class="co-snd" data-call-snd="sound" aria-pressed="false">🔊 소리</button>\n'
    '            <button type="button" class="co-snd" data-call-snd="vibrate" aria-pressed="false">📳 진동</button>\n'
    '            <button type="button" class="co-snd" data-call-snd="silent" aria-pressed="false">🔇 무음</button>\n'
    '          </div>\n'
    + indent(invite_html, 10) + '\n'
    '        </div>\n'
    '      </div>\n'
    '      ' + stage_html + '\n'
    '    </section>'
)
h = h[:start] + new_block + h[end:]

for _id in ('callTitle', 'interpBar', 'callStage', 'callPresets', 'callInviteCard', 'callNetState'):
    assert h.count('id="%s"' % _id) == 1, _id

h = h.replace('<button type="button" class="c-ctrl" id="btnCamSwitch" aria-label="전면/후면">🔄 <span>카메라 전환</span></button>',
              '<button type="button" class="c-ctrl" id="btnCamSwitch" aria-label="전면/후면">🔄 <span>화면 전환</span></button>')

# ───────────────────────────────────────────────────────────────
# ② app.css — 통화 화면 슬림 구도 + 초단순 전화 시트
# ───────────────────────────────────────────────────────────────
assert 'body.call-mode' not in c
c += r'''

/* ══════════════════════════════════════════════════════════════════════
   📹 2026-12-16 (#76932 · #76954 · #76985) — 화상·전화 화면 구도
     · 통화 중(body.call-mode)에만 적용 — AI 비서 / SNS 톡 화면은 그대로입니다.
     · 상단(헤더·3탭·통화 줄)을 슬림하게, 실제 영상은 화면 높이의 58~65% 이상으로 넓게.
     · 방 고르기·동시통역·초대·알림 모드는 [⚙️ 통화 옵션 ▾] 한 겹 안에 있습니다.
   ══════════════════════════════════════════════════════════════════════ */
body.call-mode .call-view{position:relative;overflow:hidden}

/* 통화 중에는 알림 모드 바를 접습니다(벨이 울릴 때는 벨 화면 안에 🔊/📳/🔇 가 있습니다) */
body.call-mode .snd-bar{display:none!important}

/* 헤더·3탭 세로 여백 슬림 */
body.call-mode .topbar{padding:calc(4px + var(--safe-t)) 10px 4px;gap:6px;min-height:0}
body.call-mode .topbar .tb-mark{width:26px;height:26px}
body.call-mode .topbar .tb-word{height:15px}
body.call-mode .topbar .tb-talk{font-size:11.5px}
body.call-mode .topbar .icon-btn{width:32px;height:32px;border-radius:10px}
body.call-mode .topbar .call-chip.ico,body.call-mode .topbar .call-chip.vcall.ico{width:32px;height:32px;min-width:32px}
body.call-mode .topbar .call-chip.ico svg{width:17px;height:17px}
body.call-mode .mode-tabs{padding:4px 8px;gap:5px}
body.call-mode .mode-tabs button{height:29px;font-size:11.5px}

/* 통화 상단 — 제목 + 걸고/받은 표시 + [⚙️ 통화 옵션] 한 줄 */
.call-top{position:relative;z-index:12;flex-shrink:0}
body.call-mode .call-bar{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;padding:5px 8px;min-height:0}
body.call-mode .call-title{order:0;flex:1 1 auto;min-width:0;font-size:12.5px;padding:0 2px;font-weight:900;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.2px}
body.call-mode .call-dir-fx{order:1;flex:0 0 auto;width:auto;max-width:56%;padding:3px 8px;gap:6px;border-radius:999px}
body.call-mode .call-dir-fx .cdf-txt{flex-direction:row;align-items:baseline;gap:5px}
body.call-mode .call-dir-fx .cdf-txt b{font-size:11.5px;max-width:110px}
body.call-mode .call-dir-fx .cdf-time{font-size:11px}
body.call-mode .call-dir-fx .cdf-badge{font-size:10px;padding:2px 7px}
.call-opt-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 10px;border-radius:999px;
  border:1.5px solid #bfe3d3;background:#eaf8f1;color:#0b4a38;font-size:11.5px;font-weight:900;white-space:nowrap}
.call-opt-btn:hover{background:#ddf3e8}
.call-opt-btn.open{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff}
.call-opt-btn .co-caret{font-style:normal;font-size:9px;line-height:1;transition:transform .15s}
.call-opt-btn.open .co-caret{transform:rotate(180deg)}

/* ⚙️ 통화 옵션 패널 — 영상 위로 겹쳐 펼쳐집니다(영상 크기 그대로) */
.call-opts{position:absolute;left:0;right:0;top:100%;z-index:30;display:flex;flex-direction:column;gap:6px;
  padding:7px 8px 9px;background:#f4faf7;border-bottom:1px solid #cfe3d9;
  box-shadow:0 18px 32px -20px rgba(6,38,28,.75);max-height:min(68vh,540px);overflow-y:auto;-webkit-overflow-scrolling:touch}
.call-opts[hidden]{display:none!important}
.call-opts .call-acts{flex-wrap:wrap;gap:5px}
.call-opts .call-acts .sns-act{height:30px;padding:0 10px;font-size:11.5px;display:inline-flex;align-items:center;flex:0 0 auto}
.call-opts .call-acts .sns-net{margin-left:0;font-size:10.5px;padding:3px 8px;max-width:112px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.call-opts .call-presets{display:flex;flex-wrap:wrap;gap:5px;overflow:visible;min-width:0}
.call-opts .call-presets button{padding:5px 10px;font-size:11.5px}
.call-opts .interp-bar{padding:6px;border-radius:12px;border:1px solid rgba(15,107,79,.14);gap:5px}
.call-opts .interp-bar .sns-act{font-size:11.5px;padding:5px 9px}
.call-opts .interp-form{min-width:140px}
.call-opts .call-invite{margin:0}
.call-opt-snd{display:flex;gap:5px}
.call-opt-snd .co-snd{flex:1;height:30px;border-radius:10px;border:1.5px solid #cfe3d9;background:#ffffff;
  color:#0b4a38;font-size:11.5px;font-weight:800}
.call-opt-snd .co-snd.on{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff}

/* 영상 무대 — 남는 높이를 전부 영상에 */
body.call-mode .call-stage{flex:1 1 auto;min-height:0}
body.call-mode .video-grid{padding:0;gap:0}
body.call-mode .call-controls{padding:6px 10px calc(6px + var(--safe-b));gap:8px}
body.call-mode .c-ctrl{padding:5px 10px;border-radius:11px;gap:2px}
body.call-mode .c-ctrl span{font-size:10px;font-weight:800}
body.call-mode .interp-overlay{bottom:58px;left:6px;right:6px;max-height:40%}
body.call-mode .video-grid[data-layout="solo"] .video-box.remote{top:8px;right:8px;width:min(190px,44vw)}
body.call-mode .video-grid[data-layout="one-to-one"] .video-box.local{width:104px;height:138px;top:8px;right:8px;border-radius:12px}

@media (max-width:640px){
  body.call-mode .topbar{padding:calc(3px + var(--safe-t)) 8px 3px}
  body.call-mode .topbar .tb-mark{width:24px;height:24px}
  body.call-mode .topbar .tb-talk{display:none}
  body.call-mode .mode-tabs button{height:28px;font-size:11px}
  body.call-mode .call-title{font-size:12px}
  body.call-mode .call-dir-fx{max-width:50%;padding:3px 6px;gap:5px}
  body.call-mode .call-dir-fx .cdf-txt b{display:none}
  .call-opt-btn span{display:none}
  .call-opt-btn{padding:0 8px;font-size:13px}
  body.call-mode .call-controls{gap:5px;padding:5px 6px calc(5px + var(--safe-b))}
  body.call-mode .c-ctrl{padding:4px 7px;font-size:13px;border-radius:10px}
  body.call-mode .c-ctrl span{font-size:9.5px}
  body.call-mode .interp-overlay{bottom:52px;max-height:44%}
  body.call-mode .video-grid[data-layout="one-to-one"] .video-box.local{width:88px;height:118px;top:6px;right:6px}
}

/* ══════════════════════════════════════════════════════════════════════
   📞 2026-12-16 (#76954 · #76961 · #76970 · #76985) — 초단순 전화 걸기 시트
     검색창 1개 · ⭐즐겨찾기(위로 고정) · 🕒최근 통화
     · 사람 줄을 누르면 [📞 일반전화] [🎙️ 음성통화] [📹 화상통화] 세 버튼만 크게 뜹니다.
   ══════════════════════════════════════════════════════════════════════ */
.cp2-scrim{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:center;justify-content:center;
  padding:12px;background:rgba(8,20,14,.58);font-family:inherit}
.cp2-card{width:100%;max-width:440px;max-height:90vh;display:flex;flex-direction:column;gap:8px;
  background:#ffffff;border-radius:20px;padding:12px 12px 10px;box-shadow:0 26px 60px -26px rgba(0,0,0,.6)}
.cp2-head{display:flex;align-items:center;gap:8px}
.cp2-head b{font-size:15px;font-weight:900;color:#0b4a38;letter-spacing:-.3px}
.cp2-x{margin-left:auto;width:32px;height:32px;border-radius:99px;background:#f1f5f9;color:#334155;font-size:15px;font-weight:900}
.cp2-search{display:flex;align-items:center;gap:6px;height:44px;padding:0 12px;border-radius:99px;
  border:2px solid #0f6b4f;background:#ffffff}
.cp2-search input{flex:1;min-width:0;border:0;background:transparent;font-size:15px;font-weight:700;color:#0c2f22}
.cp2-search input:focus{outline:none}
.cp2-search .cp2-clr{width:24px;height:24px;border-radius:99px;background:#e2e8f0;color:#334155;font-size:12px;font-weight:900}
.cp2-body{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:5px}
.cp2-h{display:flex;align-items:center;gap:5px;margin:7px 2px 1px;font-size:11px;font-weight:900;color:#0f6b4f;letter-spacing:.02em}
.cp2-row{display:flex;align-items:center;gap:6px;padding:5px 6px;border:1px solid #e2efe8;border-radius:14px;background:#ffffff}
.cp2-row.fav{background:#fffbeb;border-color:#fde68a}
.cp2-star{flex:0 0 auto;width:36px;height:44px;border-radius:12px;background:#f4f7f5;color:#9aa8a1;font-size:16px;line-height:1}
.cp2-star.on{background:#fff3c4;color:#b45309}
.cp2-main{flex:1;min-width:0;display:flex;align-items:center;gap:8px;min-height:46px;text-align:left}
.cp2-who{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.24}
.cp2-who b{font-size:15px;font-weight:900;color:#0c2f22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cp2-who i{font-style:normal;font-size:12px;font-weight:700;color:#5b7268;font-variant-numeric:tabular-nums}
.cp2-go{flex:0 0 auto;font-size:14px;font-weight:900;color:#9fb5aa}
.cp2-btns{flex:0 0 auto;display:flex;gap:4px}
.cp2-b{width:40px;height:40px;border-radius:12px;font-size:16px;line-height:1;border:1.5px solid #cfe3d9;background:#f4faf7;color:#0b4a38}
.cp2-b.video{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff}
.cp2-b:active{transform:scale(.96)}
/* 이름·번호를 누르면 뜨는 3버튼 — 📞 일반전화 / 🎙️ 음성통화 / 📹 화상통화 */
.cp2-choose{display:flex;flex-direction:column;gap:8px;padding:2px 2px 4px}
.cp2-choose[hidden]{display:none!important}
.cp2c-who{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0 4px;text-align:center}
.cp2c-who b{font-size:19px;font-weight:900;color:#0c2f22;letter-spacing:-.3px}
.cp2c-who i{font-style:normal;font-size:13px;font-weight:800;color:#5b7268;font-variant-numeric:tabular-nums}
.cp2c-b{display:flex;align-items:center;gap:10px;width:100%;min-height:58px;padding:0 16px;border-radius:16px;
  border:2px solid #cfe3d9;background:#ffffff;font-size:16.5px;font-weight:900;color:#0c2f22;text-align:left}
.cp2c-b span{font-size:23px;line-height:1}
.cp2c-b.tel{background:#eaf8f1;border-color:#bfe3d3;color:#0b4a38}
.cp2c-b.voice{background:#e6f7fb;border-color:#a5dbe8;color:#0b6274}
.cp2c-b.video{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff}
.cp2c-b:active{transform:scale(.99)}
.cp2c-back{height:42px;border-radius:12px;background:#f1f5f9;color:#33475b;font-size:13.5px;font-weight:800}
.cp2-dial{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:14px;background:#0c2f22;color:#ffffff}
.cp2-dial b{flex:1;min-width:0;font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cp2-dial button{flex:0 0 auto;height:34px;padding:0 14px;border-radius:99px;background:#FEE500;color:#191919;font-size:13px;font-weight:900}
.cp2-empty{padding:18px 8px;text-align:center;font-size:12.5px;font-weight:700;color:#5b7268}
.cp2-foot{display:flex;gap:6px;padding-top:2px}
.cp2-foot button{flex:1;height:40px;border-radius:12px;border:1px solid #cbd8d1;background:#ffffff;color:#33475b;font-size:13px;font-weight:800}
.cp2-rooms{border-top:1px dashed #cfe3d9;padding-top:6px}
.cp2-rooms summary{cursor:pointer;font-size:12.5px;font-weight:800;color:#0f6b4f;padding:5px 2px}
.cp2-rm{display:flex;align-items:center;gap:6px;padding:6px 2px}
.cp2-rm b{flex:1;min-width:0;font-size:13px;font-weight:800;color:#0c2f22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body[data-theme="dark"] .cp2-card{background:#0f241f}
body[data-theme="dark"] .cp2-row{background:#16332b;border-color:#2b5748}
body[data-theme="dark"] .cp2-who b,body[data-theme="dark"] .cp2c-who b{color:#ffffff}
'''
io.open(CSS, 'w', encoding='utf-8').write(c)

# ───────────────────────────────────────────────────────────────
# ③ app.js
# ───────────────────────────────────────────────────────────────
assert 'callOptsToggle' not in j

old_switch = """    function switchMode(mode) {
      if (mode !== 'sns' && snsSelMode) { try { snsSelExit(); } catch (eSel1) { } }"""
new_switch = """    function switchMode(mode) {
      if (mode !== 'sns' && snsSelMode) { try { snsSelExit(); } catch (eSel1) { } }
      /* 2026-12-16 (#76932) — 통화 화면에서만 상단을 슬림하게 (AI 비서·SNS 톡 화면은 그대로) */
      try {
        document.body.classList.toggle('call-mode', mode === 'call');
        var _op = $('#callOpts');
        if (_op) _op.hidden = true;
        if (typeof callOptsPaint === 'function') callOptsPaint();
      } catch (eCM) { }"""
assert old_switch in j
j = j.replace(old_switch, new_switch, 1)

anchor = "    var pendingCallRoom = '', pendingCallName = '', pendingCallPhone = '';"
assert anchor in j
panel = r"""    /* ══════════════════════════════════════════════════════════════════════
       ⚙️ 통화 옵션 (2026-12-16 · #76954) — 방 고르기 · 동시통역 · 초대 · 알림 모드를
         한 겹 안에 접어 두고, 기본 화면은 큰 영상 + 하단 버튼만 보이게 합니다.
       ══════════════════════════════════════════════════════════════════════ */
    function callOptsPaint() {
      var p = $('#callOpts'), b = $('#btnCallOpts');
      var open = !!(p && !p.hidden);
      if (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.classList.toggle('open', open); }
      var m = '';
      try { m = (window.LLANO_SND && window.LLANO_SND.mode) ? window.LLANO_SND.mode() : ''; } catch (eS0) { }
      $$('#callOptSnd [data-call-snd]').forEach(function (x) {
        var on = x.getAttribute('data-call-snd') === m;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function callOptsToggle(force) {
      var p = $('#callOpts');
      if (!p) return;
      p.hidden = (typeof force === 'boolean') ? !force : !p.hidden;
      callOptsPaint();
      if (!p.hidden) { try { if (L18) L18.apply(p); } catch (eL) { } }
    }
    try {
      document.addEventListener('llano-snd-mode', function () { try { callOptsPaint(); } catch (e) { } });
    } catch (eSD) { }

"""
j = j.replace(anchor, panel + anchor, 1)

old_pres = """    $$('#callPresets button').forEach(function (b) {
      b.addEventListener('click', function () { joinInlineCall(b.getAttribute('data-croom')); });
    });"""
new_pres = """    if ($('#btnCallOpts')) $('#btnCallOpts').addEventListener('click', function () { callOptsToggle(); });
    if ($('#callOptSnd')) $('#callOptSnd').addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== this && !t.getAttribute) t = t.parentNode;
      var m = t && t.getAttribute ? t.getAttribute('data-call-snd') : '';
      if (!m) return;
      try { if (window.LLANO_SND) window.LLANO_SND.setMode(m); } catch (eSM) { }
      callOptsPaint();
    });
    $$('#callPresets button').forEach(function (b) {
      b.addEventListener('click', function () {
        joinInlineCall(b.getAttribute('data-croom'));
        /* 방을 고르면 옵션 패널은 접어 영상을 다시 넓게 */
        try { callOptsToggle(false); } catch (eCP) { }
      });
    });"""
assert old_pres in j
j = j.replace(old_pres, new_pres, 1)

p_start = j.index('    function callPicker(media) {')
p_end = j.index('    function openFriendList() {')
new_picker = r'''    /* ══════════════════════════════════════════════════════════════════════
       📞 누구에게 전화할까요? — 2026-12-16 (#76954 · #76961 · #76970 · #76985) 초단순
         · 맨 위 검색창 1개: 이름·번호 어느 쪽으로도 바로 찾기 (번호를 다 넣으면 그 자리에서 걸기)
         · ⭐ 즐겨찾기: 누르면 위로 고정(이 기기에 저장) · 🕒 최근 통화는 맨 위
         · 사람 줄을 누르면 [📞 일반전화] [🎙️ 음성통화] [📹 화상통화] 세 버튼만 크게 뜹니다
       ══════════════════════════════════════════════════════════════════════ */
    var CALL_FAV_LS = 'llano.call.fav.v1';
    function callFavRead() {
      try { var a = JSON.parse(localStorage.getItem(CALL_FAV_LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function callFavSave(a) { try { localStorage.setItem(CALL_FAV_LS, JSON.stringify((a || []).slice(0, 40))); } catch (e) { } }
    function callFavKey(m) {
      var ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      return String(m.id || '') || ('ph:' + ph);
    }
    function callPicker(media) {
      var isVid = media === 'video';
      var oldPick = document.getElementById('callPick');
      if (oldPick) oldPick.remove();
      var fr = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers.slice(0) : [];
      var favs = callFavRead();
      var rms = (typeof snsRooms !== 'undefined' && snsRooms) ? snsRooms.slice(0, 8) : [];
      var CALLL = (typeof CALLLOG !== 'undefined' && CALLLOG) ? CALLLOG : [];

      var box = document.createElement('div');
      box.id = 'callPick';
      box.className = 'cp2-scrim';
      box.innerHTML =
        '<div class="cp2-card" role="dialog" aria-modal="true" aria-label="' + esc(t1('누구에게 전화할까요?')) + '">' +
          '<div class="cp2-head"><b>' + (isVid ? '📹' : '📞') + ' ' + esc(t1('누구에게 전화할까요?')) + '</b>' +
            '<button type="button" class="cp2-x" id="cp2X" aria-label="' + esc(t1('닫기')) + '">✕</button></div>' +
          '<div class="cp2-search"><span aria-hidden="true">🔍</span>' +
            '<input id="cp2Q" type="search" autocomplete="off" enterkeyhint="search" placeholder="' + esc(t1('이름 또는 번호')) + '" aria-label="' + esc(t1('이름 또는 번호로 찾기')) + '">' +
            '<button type="button" class="cp2-clr" id="cp2Clr" aria-label="' + esc(t1('지우기')) + '" hidden>✕</button></div>' +
          '<div class="cp2-body" id="cp2Body"></div>' +
          '<div class="cp2-choose" id="cp2Choose" hidden>' +
            '<div class="cp2c-who"><b id="cp2cName">—</b><i id="cp2cNum"></i></div>' +
            '<button type="button" class="cp2c-b tel" data-choose="tel"><span aria-hidden="true">📞</span>' + esc(t1('일반전화')) + '</button>' +
            '<button type="button" class="cp2c-b voice" data-choose="voice"><span aria-hidden="true">🎙️</span>' + esc(t1('음성통화')) + '</button>' +
            '<button type="button" class="cp2c-b video" data-choose="video"><span aria-hidden="true">📹</span>' + esc(t1('화상통화')) + '</button>' +
            '<button type="button" class="cp2c-back" id="cp2Back">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +
          '<div class="cp2-foot"><button type="button" id="cp2Close">' + esc(t1('닫기')) + '</button></div>' +
        '</div>';
      document.body.appendChild(box);

      var body = box.querySelector('#cp2Body');
      var qEl = box.querySelector('#cp2Q');
      var choose = box.querySelector('#cp2Choose');
      var foot = box.querySelector('.cp2-foot');
      var searchWrap = box.querySelector('.cp2-search');
      var head = box.querySelector('.cp2-head');
      var close = function () { try { box.remove(); } catch (e) { } };
      box.addEventListener('click', function (ev) { if (ev.target === box) close(); });
      box.querySelector('#cp2X').addEventListener('click', close);
      box.querySelector('#cp2Close').addEventListener('click', close);
      box.querySelector('#cp2Back').addEventListener('click', function () { showList(); });

      function digits(v) { return String(v || '').replace(/[^0-9]/g, ''); }
      function phoneOf(m) { return (typeof phNorm === 'function') ? (phNorm(m.phone || '') || digits(m.phone || '')) : digits(m.phone || ''); }
      function phoneDisp(ph) { return ph ? ((typeof phFmt === 'function') ? phFmt(ph) : ph) : ''; }

      var cur = null;   /* 지금 고른 사람 */

      function showList() {
        choose.hidden = true; body.hidden = false;
        searchWrap.hidden = false; foot.hidden = false; head.hidden = false;
        cur = null;
        try { qEl.focus(); } catch (e) { }
      }
      function showChoose(m) {
        cur = m;
        var ph = phoneOf(m);
        box.querySelector('#cp2cName').textContent = m.name || t1('친구');
        box.querySelector('#cp2cNum').textContent = ph ? phoneDisp(ph) : t1('번호 없음');
        var telB = choose.querySelector('[data-choose="tel"]');
        if (telB) telB.hidden = !ph;
        choose.hidden = false; body.hidden = true;
        searchWrap.hidden = true; foot.hidden = true; head.hidden = false;
      }

      function callTel(m) {
        var ph = phoneOf(m);
        close();
        if (!ph) { toast(t1('번호가 없습니다 — [＋ 친구 추가]로 번호를 넣어 주세요')); return; }
        try { telDial(m.name || '', phoneDisp(ph), ph); } catch (e) { try { location.href = 'tel:' + ph; } catch (e2) { } }
      }
      function callVoice(m) {
        close();
        try { openMemberDm(m, false); } catch (e) { }
        try { startVoiceCall('dm-' + m.id, m.name, m.phone || ''); } catch (e2) { }
      }
      function callVideo(m) {
        close();
        try { openMemberDm(m, false); } catch (e) { }
        try { startVideoCall('dm-' + m.id, m.name, m.phone || ''); } catch (e2) { }
      }

      function rowHtml(m) {
        var ph = phoneOf(m);
        var disp = ph ? phoneDisp(ph) : t1('번호 없음');
        return '<div class="cp2-row" data-m="' + esc(String(m.id)) + '">' +
          '<button type="button" class="cp2-star" data-fav="' + esc(callFavKey(m)) + '" aria-label="' + esc(t1('즐겨찾기')) + '" aria-pressed="false">⭐</button>' +
          '<button type="button" class="cp2-main" data-open="' + esc(String(m.id)) + '">' +
            '<span class="cp2-who"><b>' + esc(m.name || t1('친구')) + '</b><i>' + esc(disp) + '</i></span>' +
            '<i class="cp2-go" aria-hidden="true">▸</i>' +
          '</button></div>';
      }

      function render() {
        var q = String(qEl.value || '').trim();
        var qd = digits(q);
        var ql = q.toLowerCase();
        var list = fr.filter(function (m) {
          if (!q) return true;
          if (ql && String(m.name || '').toLowerCase().indexOf(ql) >= 0) return true;
          var pd = digits(m.phone || '');
          return !!(qd && pd && pd.indexOf(qd) >= 0);
        });
        var isFav = function (m) { return favs.indexOf(callFavKey(m)) >= 0; };
        list.sort(function (a, b) {
          var fa = isFav(a) ? 0 : 1, fb = isFav(b) ? 0 : 1;
          if (fa !== fb) return fa - fb;
          return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
        });
        var html = '';

        /* ① 최근 통화 — 검색 전에는 맨 위에, 누르면 바로 다시 걸기 */
        if (!q && CALLL.length) {
          html += '<div class="cp2-h">🕒 ' + esc(t1('최근 통화')) + '</div>';
          CALLL.slice(0, 4).forEach(function (r, i) {
            var phR = digits(r.phone || '');
            html += '<div class="cp2-row" data-rec="' + i + '">' +
              '<button type="button" class="cp2-main" data-redial="' + i + '">' +
                '<span class="cp2-who"><b>' + esc(r.name || (phR ? phoneDisp(phR) : t1('알 수 없는 번호'))) + '</b>' +
                '<i>' + esc(callLogKindLabel(r) + ' · ' + callLogWhen(r.at)) + '</i></span>' +
                '<i class="cp2-go" aria-hidden="true">' + callLogKindIcon(r) + '</i>' +
              '</button></div>';
          });
        }

        /* ② 번호를 그대로 넣었을 때 — 바로 걸기 */
        var direct = (qd.length >= 9 && qd.length <= 11) ? qd : '';
        if (direct) {
          html += '<div class="cp2-dial"><b>' + esc(phoneDisp(direct) || direct) + '</b>' +
            '<button type="button" data-dial="' + esc(direct) + '">📞 ' + esc(t1('바로 걸기')) + '</button></div>';
        }

        /* ③ 사람 목록 — ⭐ 는 위로 고정 */
        var favCount = list.filter(isFav).length;
        if (favCount) html += '<div class="cp2-h">⭐ ' + esc(t1('즐겨찾기')) + '</div>';
        list.forEach(function (m) { if (isFav(m)) html += rowHtml(m).replace('class="cp2-row"', 'class="cp2-row fav"'); });
        if (favCount && list.length > favCount) html += '<div class="cp2-h">👥 ' + esc(t1('친구')) + '</div>';
        list.forEach(function (m) { if (!isFav(m)) html += rowHtml(m); });
        if (!list.length) {
          html += '<div class="cp2-empty">' + esc(q ? t1('찾는 사람이 없습니다') : t1('친구가 없습니다 — [＋ 친구 추가]로 번호를 넣어 보세요')) + '</div>';
        }

        /* ④ 대화방에서 걸기 (접어 둠) */
        if (rms.length && !q) {
          html += '<details class="cp2-rooms"><summary>💬 ' + esc(t1('대화방에서 걸기')) + ' (' + rms.length + ')</summary>';
          rms.forEach(function (r, i) {
            html += '<div class="cp2-rm"><b>' + esc(String(r.title || r.id).slice(0, 30)) + '</b>' +
              '<button type="button" class="cp2-b" data-room="' + i + '" data-media="audio" aria-label="' + esc(t1('음성통화')) + '">🎙️</button>' +
              '<button type="button" class="cp2-b video" data-room="' + i + '" data-media="video" aria-label="' + esc(t1('화상통화')) + '">📹</button></div>';
          });
          html += '</details>';
        }
        body.innerHTML = html;

        fr.forEach(function (m) {
          if (!isFav(m)) return;
          var st = body.querySelector('.cp2-star[data-fav="' + callFavKey(m).replace(/"/g, '') + '"]');
          if (st) { st.classList.add('on'); st.setAttribute('aria-pressed', 'true'); }
        });
      }

      qEl.addEventListener('input', function () {
        box.querySelector('#cp2Clr').hidden = !qEl.value;
        render();
      });
      box.querySelector('#cp2Clr').addEventListener('click', function () {
        qEl.value = ''; box.querySelector('#cp2Clr').hidden = true; qEl.focus(); render();
      });

      /* ⭐ 즐겨찾기 — 줄을 누르면 열리는 3버튼과 겹치지 않게 별도 버튼 */
      body.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== body && !t.getAttribute) t = t.parentNode;
        if (!t || t === body || !t.getAttribute) return;

        var favKey = t.getAttribute('data-fav');
        if (favKey) {
          var idx = favs.indexOf(favKey);
          if (idx >= 0) favs.splice(idx, 1); else favs.unshift(favKey);
          callFavSave(favs);
          render();
          return;
        }
        var openId = t.getAttribute('data-open');
        if (openId) {
          var mm = fr.filter(function (x) { return String(x.id) === String(openId); })[0];
          if (mm) showChoose(mm);
          return;
        }
        var rd = t.getAttribute('data-redial');
        if (rd !== null && rd !== undefined && rd !== '') {
          var rr = CALLL[Number(rd)];
          if (!rr) return;
          close();
          try { callLogRedial(rr); } catch (e5) { }
          return;
        }
        var num = t.getAttribute('data-dial');
        if (num) {
          close();
          try { telDial('', phoneDisp(num) || num, num); } catch (e3) { try { location.href = 'tel:' + num; } catch (e4) { } }
          return;
        }
        var rm = t.getAttribute('data-room');
        if (rm !== null && rm !== undefined && rm !== '') {
          var r2 = rms[Number(rm)];
          if (!r2) return;
          close();
          var nm2 = String(r2.title || r2.id || '').replace(/^[^\w가-힣]+/, '').replace(/\s*·.*$/, '');
          if (t.getAttribute('data-media') === 'video') startVideoCall(r2.id, nm2, '');
          else startVoiceCall(r2.id, nm2, '');
        }
      });

      /* 3버튼 선택 */
      choose.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== choose && !t.getAttribute) t = t.parentNode;
        var what = t && t.getAttribute ? t.getAttribute('data-choose') : '';
        if (!what || !cur) return;
        if (what === 'tel') callTel(cur);
        else if (what === 'voice') callVoice(cur);
        else if (what === 'video') callVideo(cur);
      });

      render();
      if (isVid) {
        /* 📹 화상 버튼으로 열었으면 화상통화를 맨 위에 강조 */
        try { choose.querySelector('[data-choose="video"]').style.borderWidth = '3px'; } catch (e0) { }
      }
      try { qEl.focus(); } catch (eF) { }
    }

'''
j = j[:p_start] + new_picker + j[p_end:]
io.open(JS, 'w', encoding='utf-8').write(j)

# ───────────────────────────────────────────────────────────────
# ④ 버전 갱신
# ───────────────────────────────────────────────────────────────
w = w.replace("const VERSION = 'llano-ai-v151-ring4';", "const VERSION = 'llano-ai-v151-call1';")
w = w.replace("   라노 AI (LLANO AI) 서비스워커 · 2026-12-16 (v151-ring4)",
              "   라노 AI (LLANO AI) 서비스워커 · 2026-12-16 (v151-call1)")
w = w.replace("  '/ai/app.css?v=20261216ring2',", "  '/ai/app.css?v=20261216call1',")
w = w.replace("  '/ai/app.js?v=20261216ring3',", "  '/ai/app.js?v=20261216call1',")
io.open(SW, 'w', encoding='utf-8').write(w)

h = h.replace('/ai/app.css?v=20261216ring2', '/ai/app.css?v=20261216call1')
h = h.replace('/ai/app.js?v=20261216ring3', '/ai/app.js?v=20261216call1')
io.open(HTML, 'w', encoding='utf-8').write(h)

print('OK — index.html / app.css / app.js / sw.js 갱신 완료')
