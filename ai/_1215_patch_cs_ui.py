#!/usr/bin/env python3
"""LLANO One 앱(ai/) — 2026-12-15 대표님 지시 UI 반영
  ① 🎧 AI CS 고객센터 버튼·창  ② 상단 헤더 가로형 타이틀/배지
  ③ 환영 배너 'O' 잘림 방지   ④ 🛰️ 위성 장소 보기를 좌측 메뉴로 이동 + 말로 호출
  ⑤ 📞 음성 통화(카메라 없이) 분리
  같은 작업을 두 번 돌려도 안전합니다(이미 반영된 항목은 skip).
"""
import io, os, sys, re

D = os.path.dirname(os.path.abspath(__file__))
IDX = os.path.join(D, 'index.html')
APP = os.path.join(D, 'app.js')
CSS = os.path.join(D, 'app.css')
BLOCK = os.path.join(D, '_cs_ui_block.js')

idx = io.open(IDX, encoding='utf-8').read()
app = io.open(APP, encoding='utf-8').read()
css = io.open(CSS, encoding='utf-8').read()
block = io.open(BLOCK, encoding='utf-8').read()
done = []

def rep(s, old, new, tag, count=1):
    global done
    if new in s:
        print('· %s: 이미 있음' % tag); return s
    if old not in s:
        print('! %s: 앵커 없음 — 건너뜀' % tag); return s
    done.append(tag)
    return s.replace(old, new, count)

# ── ① 상단 헤더: 로고 + LLANO One + Global Open Talk 배지 (한 줄) ──
idx = rep(idx,
"""      <div class="top-brand">
        <span class="top-logo" id="topLogoMark" aria-hidden="true"></span>
        <div><b>LLANO One</b><i id="topSub">24시간 토탈 AI SNS</i></div>
      </div>""",
"""      <div class="top-brand" title="LLANO One · Global Open Talk">
        <span class="top-logo" id="topLogoMark" aria-hidden="true"></span>
        <b class="top-name">LLANO One</b>
        <span class="top-badge">Global Open Talk</span>
        <i id="topSub" hidden>24시간 토탈 AI SNS</i>
      </div>""", '헤더 가로 타이틀')

# ── ② 상단바: 📞 음성 통화 + 📹 화상 통화 분리 ──
idx = rep(idx,
'        <button class="call-chip" id="btnTopCall" title="영상·음성통화 SNS">📹 통화</button>',
"""        <button class="call-chip voice" id="btnTopVoice" type="button" title="📞 음성 통화 — 카메라를 켜지 않고 목소리만">📞</button>
        <button class="call-chip" id="btnTopCall" title="📹 화상 통화 (영상·음성 SNS)">📹</button>""", '상단 음성통화 버튼')

# ── ③ 메뉴란: 🎧 AI CS 고객센터 ──
idx = rep(idx,
"""    <div class="rail-biz">
      <button class="biz-pass" id="btnPass">""",
"""    <div class="rail-biz">
      <button class="biz-cs" id="btnCs"><span>🎧</span><b>AI CS 고객센터</b><em>24시간</em></button>
      <button class="biz-pass" id="btnPass">""", '메뉴란 AI CS 버튼')

# ── ④ 툴 목록: 🛰️ 위성 장소 보기 (좌측 메뉴로 이동) ──
idx = rep(idx,
'''      <button class="tool" data-tool="gov"><span>🏛️</span><b>공공데이터 · 정부조회</b><i>건축물대장·실거래가·공시지가·사업자</i></button>''',
'''      <button class="tool" data-tool="gov"><span>🏛️</span><b>공공데이터 · 정부조회</b><i>건축물대장·실거래가·공시지가·사업자</i></button>
      <button class="tool" data-tool="geo"><span>🛰️</span><b>위성 장소 보기</b><i>도시·명소 위성 확대 (말로도 “도쿄타워 위성”)</i></button>''', '툴 목록 위성')

# ── ⑤ 더보기 메뉴에도 추가 ──
idx = rep(idx,
'        <button data-act="clear">🗑️ 대화 기록 지우기</button>',
"""        <button data-act="cs">🎧 AI CS 고객센터</button>
        <button data-act="geo">🛰️ 위성 장소 보기</button>
        <button data-act="clear">🗑️ 대화 기록 지우기</button>""", '더보기 메뉴')

# ── ⑥ SNS 방 헤더: 📞 음성 + 📹 화상 분리 ──
idx = rep(idx,
'          <button type="button" class="sns-act primary" id="snsCallBtn">📹 통화</button>',
"""          <button type="button" class="sns-act" id="snsVoiceBtn" title="📞 음성 통화 — 카메라 없이">📞 음성</button>
          <button type="button" class="sns-act primary" id="snsCallBtn" title="📹 화상 통화">📹 화상</button>""", 'SNS 방 헤더 통화 버튼')

# ── ⑦ SNS ＋ 메뉴: 위성 항목 제거(사진·파일만) ──
idx = rep(idx,
'    <button type="button" class="attach-row" id="attachGeo"><span>🛰️</span><b>위성 뷰 카드</b><i>장소·여행지·약속 장소를 실제 위성 사진으로</i></button>\n',
'', 'SNS ＋ 메뉴 위성 제거')

# ── ⑧ 화상 화면 안: 📞 음성 / 📹 화상 버튼 ──
idx = rep(idx,
'          <span class="sns-net" id="callNetState" title="서버 공용 시그널링 상태">연결 대기</span>',
'''          <span class="sns-net" id="callNetState" title="서버 공용 시그널링 상태">연결 대기</span>
          <button type="button" class="sns-act primary" id="btnVoiceCallInCall" title="📞 음성 통화 — 카메라를 켜지 않습니다">📞 음성 통화</button>
          <button type="button" class="sns-act" id="btnVideoCallInCall" title="📹 화상 통화">📹 화상</button>''', '화상화면 통화 버튼')

# ── ⑨ AI CS 창(#sheetCs) ──
CS_SHEET = """<!-- ────────── 🎧 AI CS 고객센터 (2026-12-15) ────────── -->
<div class="sheet" id="sheetCs" hidden role="dialog" aria-modal="true" aria-label="AI CS 고객센터">
  <div class="sheet-card cs-card">
    <h2>🎧 AI CS 고객센터</h2>
    <p class="sheet-sub">무엇이 불편하신가요? 24시간 바로 해결해 드립니다.</p>
    <div class="cs-quick" id="csQuick">
      <button type="button" data-cs="camera" data-q="카메라·마이크가 안 됩니다">📹 카메라·마이크 안 됨</button>
      <button type="button" data-cs="interp" data-q="동시통역이 안 들립니다">🌐 동시통역 안 들림</button>
      <button type="button" data-cs="lang" data-q="언어가 바뀌지 않거나 번역이 이상합니다">🔤 언어·번역 오류</button>
      <button type="button" data-cs="pass" data-q="이용권·결제에 대해 문의합니다">🎟️ 이용권·결제 문의</button>
      <button type="button" data-cs="bug" data-q="기타 오류를 신고합니다">🐞 기타 오류 신고</button>
    </div>
    <form class="cs-form" id="csForm" autocomplete="off">
      <textarea id="csInput" rows="3" maxlength="800" placeholder="증상을 적어 주세요 (예: 카메라가 검게 나와요)"></textarea>
      <div class="cs-btns">
        <button type="button" class="ghost" id="csClose">닫기</button>
        <button type="submit" class="primary" id="csSend">보내기</button>
      </div>
    </form>
    <div class="cs-ans" id="csAns" hidden></div>
    <p class="cs-foot">27개국 언어로 답합니다 · 사람 확인이 필요하면 접수번호가 발급되어 관제실로 넘어갑니다.</p>
  </div>
</div>

"""
idx = rep(idx, '<!-- ────────── 첫 방문 프로필 ────────── -->', CS_SHEET + '<!-- ────────── 첫 방문 프로필 ────────── -->', 'AI CS 창')

# ── ⑩ app.js / app.css 버전 갱신 (캐시 방지) ──
m = re.search(r'/ai/app\.js\?v=(\d+)', idx)
if m:
    nv = int(m.group(1)) + 1
    idx = idx.replace('/ai/app.js?v=%s' % m.group(1), '/ai/app.js?v=%d' % nv, 1)
    done.append('app.js 버전 v%d' % nv)
m2 = re.search(r'/ai/app\.css\?v=(\d+)', idx)
if m2:
    nv2 = int(m2.group(1)) + 1
    idx = idx.replace('/ai/app.css?v=%s' % m2.group(1), '/ai/app.css?v=%d' % nv2, 1)
    done.append('app.css 버전 v%d' % nv2)

# ── app.js: CS·위성·음성통화 블록 삽입 (startCallWithRoom 정의 뒤) ──
if 'AI CS 고객센터 (2026-12-15)' in app:
    print('· app.js CS 블록: 이미 있음')
else:
    anchor = "    function startCallWithRoom(rid, nm) {\n"
    if anchor not in app:
        sys.exit('! startCallWithRoom 앵커 없음')
    app = app.replace(anchor, block + "\n" + anchor, 1)
    done.append('app.js CS·위성·음성 블록')

# ── app.js: 말로 위성 부르기 (send 안, 음악 의도 다음) ──
app = rep(app,
"    if (window.LLANO_MUSIC && window.LLANO_MUSIC.intent(text)) { closeSheets(); renderQuickbar(); return; }",
"""    if (window.LLANO_MUSIC && window.LLANO_MUSIC.intent(text)) { closeSheets(); renderQuickbar(); return; }
    /* 🛰️ “도쿄타워 위성 보여줘 / 에펠탑 위성 / 강남역 위치 위성” — 서버 응답 없이 바로 위성 뷰어 */
    if (typeof geoSay === 'function' && geoSay(text)) { renderQuickbar(); return; }""", 'app.js 말로 위성')

# ── app.js: 음성 전용 getUserMedia (카메라 요청 안 함) ──
app = rep(app,
"""      if ($('#camStatus')) $('#camStatus').textContent = t1('카메라 연결 중...');""",
"""      /* 📞 음성 통화 — 카메라를 아예 요청하지 않습니다(권한 팝업·검은 화면 없음) */
      if (window.__LLANO_AUDIO_ONLY) {
        if ($('#camStatus')) $('#camStatus').textContent = t1('음성 연결 중...');
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
          .then(function (s) { applyLocalStream(s, '🎙️ 음성만 ON'); if ($('#camFallback')) $('#camFallback').hidden = true; })
          .catch(function () {
            if ($('#camStatus')) $('#camStatus').textContent = t1('마이크 권한 필요');
            toast('🎙️ 마이크를 허용해 주세요 — 카메라 없이 음성으로 연결합니다');
          });
        return;
      }
      if ($('#camStatus')) $('#camStatus').textContent = t1('카메라 연결 중...');""", 'app.js 음성전용 미디어')

# ── app.js: 친구 목록 — 📞 바로 전화(음성) + 📹 화상 분리 ──
app = rep(app,
"""        var call = el('button', 'fl-b call');
        call.type = 'button'; call.textContent = '📞 통화';
        call.title = m.name + '님과 화상·음성 통화';
        call.addEventListener('click', function () { closeSheets(); openMemberDm(m); startCallWithRoom('dm-' + m.id, m.name); });
        acts.appendChild(talk); acts.appendChild(call);""",
"""        var call = el('button', 'fl-b call');
        call.type = 'button'; call.textContent = '📞 바로 전화';
        call.title = m.name + '님과 음성 통화 (카메라 없이 바로 연결)';
        call.addEventListener('click', function () { closeSheets(); openMemberDm(m); startVoiceCall('dm-' + m.id, m.name); });
        var vcall = el('button', 'fl-b');
        vcall.type = 'button'; vcall.textContent = '📹 화상';
        vcall.title = m.name + '님과 화상 통화';
        vcall.addEventListener('click', function () { closeSheets(); openMemberDm(m); startVideoCall('dm-' + m.id, m.name); });
        acts.appendChild(talk); acts.appendChild(call); acts.appendChild(vcall);""", 'app.js 친구목록 음성/화상')

# ── CSS ──
CSS_ADD = """
/* ══════════════════════════════════════════════════════════════════════
   2026-12-15 대표님 지시 — 상단 헤더 가로 타이틀·Global Open Talk 배지,
   🎧 AI CS 고객센터, 📞 음성 통화, 환영 배너 'O' 잘림 방지
   ══════════════════════════════════════════════════════════════════════ */
.top-brand{display:flex;align-items:center;gap:7px;min-width:0;flex:0 1 auto;overflow:hidden}
.top-name{font-size:16.5px;font-weight:900;letter-spacing:-.4px;color:#0d2b22;white-space:nowrap;text-shadow:0 1px 0 rgba(255,255,255,.55)}
.top-badge{font-size:10.5px;font-weight:900;color:#0b5b41;background:linear-gradient(180deg,#eafff5,#c9f4dd);border:1px solid #93e5be;border-radius:99px;padding:3px 9px;white-space:nowrap;letter-spacing:-.2px;box-shadow:0 1px 2px rgba(15,107,79,.08)}
@media (max-width:560px){ .top-name{font-size:15px} .top-badge{font-size:9.5px;padding:2px 7px} .topbar{gap:6px;padding-left:10px;padding-right:10px} }
@media (max-width:400px){ .top-badge{display:none} .top-name{font-size:14.5px} }
body[data-theme="dark"] .top-name{color:#fff!important}
body[data-theme="dark"] .top-badge{color:#052e16!important;background:linear-gradient(180deg,#8bf8cb,#2fdca0)!important;border-color:#10b981!important}

/* 📞 음성 통화 칩 */
.call-chip.voice{background:linear-gradient(135deg,#0e7490,#0891b2);min-width:38px;padding:0 11px}
.call-chip.voice::after{content:''}
@media (max-width:400px){ .call-chip.voice{padding:0 9px} }

/* 🎧 AI CS 고객센터 (메뉴란) */
.biz-cs{display:flex;align-items:center;gap:9px;width:100%;padding:11px 13px;border-radius:14px;border:1px solid #9be6c3;background:linear-gradient(135deg,#effff7,#d6f8e7);color:#0a4b36;text-align:left;margin-bottom:8px;box-shadow:0 2px 8px -4px rgba(15,107,79,.3)}
.biz-cs span{font-size:17px;line-height:1}
.biz-cs b{font-size:13.5px;font-weight:900;letter-spacing:-.3px}
.biz-cs em{margin-left:auto;font-style:normal;font-size:10.5px;font-weight:900;color:#fff;background:#0f8a63;border-radius:99px;padding:2px 8px}
.biz-cs:hover{filter:brightness(1.02)}

/* 🎧 AI CS 창 */
.cs-card{max-width:min(560px,100%)}
.cs-quick{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:6px 0 10px}
.cs-quick button{padding:10px 9px;border-radius:12px;border:1px solid #bfe7d6;background:#f3fdf8;color:#0b4a37;font-size:12.5px;font-weight:800;text-align:left;line-height:1.35}
.cs-quick button:hover{background:#e8fbf1}
.cs-form textarea{width:100%;min-height:74px;padding:10px 12px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#111;font-size:13.5px;line-height:1.5;resize:vertical;font-family:inherit}
.cs-btns{display:flex;gap:7px;justify-content:flex-end;margin-top:8px}
.cs-ans{margin-top:12px;border-top:1px dashed #cfe6db;padding-top:11px}
.cs-a p{margin:0 0 5px;font-size:13.5px;line-height:1.62;color:#12281f;font-weight:600;white-space:pre-line}
.cs-a p:first-child{font-weight:900;color:#0a4b36}
.cs-a.cs-bad p,.cs-a.cs-bad{color:#b91c1c;font-weight:800;font-size:13px}
.cs-meta{margin-top:8px;font-size:11.5px;font-weight:800;color:#0f6b4f;background:#effaf4;border:1px solid #c8efdc;border-radius:10px;padding:7px 10px}
.cs-meta b{letter-spacing:.3px}
.cs-think{font-size:12.5px;font-weight:800;color:#475569;display:flex;align-items:center;gap:5px}
.cs-dot{width:6px;height:6px;border-radius:50%;background:#10b981;display:inline-block;animation:csb 1s infinite ease-in-out}
.cs-dot:nth-child(2){animation-delay:.15s}.cs-dot:nth-child(3){animation-delay:.3s}
@keyframes csb{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-2px)}}
.cs-foot{margin:10px 0 0;font-size:11px;color:#64748b;font-weight:600;line-height:1.5}
@media (max-width:420px){ .cs-quick{grid-template-columns:1fr} }

/* 🖼 환영 배너 — 오른쪽 'O'가 절대 잘리지 않게 (원본 1400x583 비율 그대로) */
.sns-welcome{width:100%!important;max-width:100%!important;overflow:visible!important;background:transparent!important}
.sns-welcome img{display:block!important;width:100%!important;height:auto!important;max-height:none!important;object-fit:contain!important;object-position:center!important;aspect-ratio:1400/583;background:#04120d;border-radius:14px}
.sns-welcome-cta{left:10px!important;right:auto!important;bottom:9px!important}
@media (max-width:560px){ .sns-welcome img{max-height:none!important;aspect-ratio:1400/583} }
"""
if 'AI CS 고객센터, 📞 음성 통화' in css:
    print('· CSS: 이미 있음')
else:
    css = css + CSS_ADD
    done.append('app.css 추가')

io.open(IDX, 'w', encoding='utf-8').write(idx)
io.open(APP, 'w', encoding='utf-8').write(app)
io.open(CSS, 'w', encoding='utf-8').write(css)
print('완료:', ', '.join(done) if done else '변경 없음')
