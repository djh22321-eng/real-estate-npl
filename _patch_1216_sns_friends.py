#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
2026-12-16 — 라노원 AI SNS 톡 · 카카오톡식 [👥 친구] / [💬 대화방] 개편

※ 이 스크립트는 2026-12-16 한 번 적용 완료된 기록입니다 (배포 v126 · v127).
   이후 손으로 더한 수정(ensureDmRoom 분리 · 빈 대화방 안내 · 접힘 클래스 제거 ·
   </section> 복원 · PC 카드 스타일)은 본문에 일부만 반영되어 있어,
   이미 개편된 파일에 다시 돌리면 MISS 가 납니다. 새 작업은 git 기록을 기준으로 하세요.
"""
 · SNS 톡 안에 하위 탭 [👥 친구] · [💬 대화방] · [＋ 친구 추가]
 · 친구 한 줄 = 이름 + 번호(상태) 넉넉히 + [💬 톡] [📞 전화] 2버튼만 (이름 잘림 0)
 · 친구를 한 번 누르면 곧바로 1:1 톡방 진입 + 입력창 포커스
 · 대화방 = 글로벌 오픈톡 · 사주 · 투자 · 1:1 방 목록 + 새 친구방, 상단 [← 목록]으로 복귀
"""
import io, json, sys

OK = []
MISS = []


def rd(p):
    return io.open(p, encoding='utf-8').read()


def wr(p, s):
    io.open(p, 'w', encoding='utf-8').write(s)


def rep(s, old, new, tag):
    if old not in s:
        MISS.append(tag)
        return s
    OK.append(tag)
    return s.replace(old, new, 1)


def splice(s, start, end, new, tag):
    i = s.find(start)
    if i < 0:
        MISS.append(tag + ':start')
        return s
    j = s.find(end, i)
    if j < 0:
        MISS.append(tag + ':end')
        return s
    OK.append(tag)
    return s[:i] + new + s[j + len(end):]


# ══════════════════════════════════════════════════════════════════
# ① index.html — SNS 톡 화면을 [친구] / [대화방] / [대화창] 3단으로
# ══════════════════════════════════════════════════════════════════
h = rd('ai/index.html')

OLD_SNS_START = '    <!-- ────────── 💬 카카오톡·라인 스타일 SNS 톡 창 ────────── -->'
OLD_SNS_END = '    </section>\n\n    <!-- ────────── 📹 앱 내장 1초 즉시 화상회의·통화 (프로그램 설치 100% 없음) ────────── -->'

NEW_SNS = '''    <!-- ────────── 💬 카카오톡식 SNS 톡 (2026-12-16 · [👥 친구] / [💬 대화방] / 대화창) ────────── -->
    <section class="sns-view" id="snsView" hidden>
      <!-- 상단 하위 탭 — 크게, 한눈에 -->
      <div class="sns-subtabs" id="snsSubtabs" role="tablist" aria-label="친구·대화방 전환">
        <button type="button" role="tab" data-snstab="friends" class="on" aria-selected="true">👥 친구</button>
        <button type="button" role="tab" data-snstab="rooms" aria-selected="false">💬 대화방</button>
        <button type="button" class="sns-sub-add" id="snsAddFriendBtn" title="전화번호로 친구 추가 · 1:1 톡방 바로 열기">＋ 친구 추가</button>
      </div>

      <!-- ① 👥 친구 화면 -->
      <div class="sns-pane" id="snsPaneFriends">
        <div class="sns-fsearch">
          <input id="snsFriendSearch" type="search" autocomplete="off" enterkeyhint="search"
                 placeholder="🔍 이름 · 전화번호로 찾기" data-ph-short="🔍 이름·번호로 찾기" aria-label="이름 · 전화번호로 찾기">
        </div>
        <div class="fl-list" id="snsFriendList"></div>
      </div>

      <!-- ② 💬 대화방 목록 화면 -->
      <div class="sns-pane" id="snsPaneRooms" hidden>
        <button type="button" class="sns-welcome" id="snsWelcome" title="글로벌 오픈톡 — 전 세계 친구 초대하기">
          <img class="sw-mark" src="/ai/logo-mark-white.png?v=20261215leaf" alt="" width="22" height="22" decoding="async">
          <span class="sw-txt"><b>LLANO One Global Open Talk</b><i>· 친구 초대</i></span>
          <span class="sns-welcome-cta">열기</span>
        </button>
        <div class="sns-room-list" id="snsRoomList"></div>
        <div class="sns-room-foot">
          <button type="button" class="sns-new-room" id="snsNewRoom">＋ 새 친구방</button>
          <button type="button" class="sns-lock-btn" id="snsArchiveBtn" title="대화·사진 영구 보존 신청 (월 990원)">🔒 영구 보존</button>
        </div>
      </div>

      <!-- ③ 💬 대화방(채팅) 화면 -->
      <div class="sns-pane sns-pane-chat" id="snsPaneChat" hidden>
        <div class="sns-room-head">
          <button type="button" class="sns-back" id="snsBackToList" title="대화방 목록으로 돌아가기">← 목록</button>
          <div class="sns-room-title-wrap"><b id="snsRoomTitle">🌏 글로벌 오픈톡</b><i id="snsRoomSub">전 세계 LLANO 친구들과 실시간 대화</i></div>
          <div class="sns-room-acts">
            <button type="button" class="sns-act" id="snsTransBtn">🌐 번역 ON</button>
            <button type="button" class="sns-act" id="snsInviteBtn">🔗 초대</button>
            <button type="button" class="sns-act" id="snsVoiceBtn" title="📞 음성 통화 — 카메라 없이">📞 음성</button>
            <button type="button" class="sns-act primary" id="snsCallBtn" title="📹 화상 통화">📹 화상</button>
          </div>
        </div>
        <div class="sns-msgs" id="snsMsgs"></div>
        <form class="sns-form" id="snsForm" autocomplete="off">
          <input type="file" id="snsFile" hidden multiple accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.hwp,.txt,.zip">
          <button type="button" class="sns-plus" id="snsPlus" aria-label="더 보내기 (사진·파일 · 위성 뷰 카드)">＋</button>
          <input id="snsInput" placeholder="친구에게 SNS 메시지 보내기..." maxlength="300">
          <button type="button" class="sns-mic" id="snsMic" aria-label="음성으로 입력">🎙️</button>
          <button type="submit" id="snsSend">전송</button>
        </form>
      </div>

      <!-- 예전 상단 구성원 줄 — 기능(친구 수·번호 추가)은 위 탭으로 옮겼고, 스크립트 호환용으로만 남깁니다 -->
      <div class="sns-members-bar" id="snsMembersBar" hidden>
        <button type="button" class="sns-phone-btn" id="snsFriendsBtn" title="친구·전화번호부 열기 (1:1 톡 · 바로 통화)">👥 친구·전화번호부</button>
        <button type="button" class="sns-add-btn" id="snsPhoneBtn" title="전화번호로 가입 · 친구추가">＋ 번호 추가</button>
        <span class="sns-m-title" id="snsMCount"></span>
        <div class="sns-m-list" id="snsMembersList" hidden></div>
      </div>
    </section>'''

h = splice(h, OLD_SNS_START, OLD_SNS_END,
           NEW_SNS + '\n\n    <!-- ────────── 📹 앱 내장 1초 즉시 화상회의·통화 (프로그램 설치 100% 없음) ────────── -->',
           'index:snsview')

# 친구 시트는 새 [👥 친구] 화면과 같은 id(#snsFriendSearch/#snsFriendList)를 써서 충돌 → 제거
OLD_FRIEND_SHEET = '''<!-- ────────── 👥 친구·전화번호부 (2026-12-15) ────────── -->
<div class="sheet" id="sheetFriends" hidden role="dialog" aria-modal="true" aria-label="친구 전화번호부">
  <div class="sheet-card" style="max-width:min(520px,100%)">
    <h2>👥 친구·전화번호부</h2>
    <p class="sheet-sub">이름을 누르면 <b>1:1 톡</b>, 📞를 누르면 <b>바로 화상·음성 통화</b>로 연결됩니다.</p>
    <input id="snsFriendSearch" placeholder="🔍 이름 · 전화번호로 찾기" style="width:100%;padding:11px 13px;border-radius:12px;border:1.5px solid #cbd5e1;font-size:14px;font-weight:700;margin-bottom:8px">
    <div id="snsFriendList" class="fl-list"></div>
    <div class="sheet-btns"><button type="button" class="ghost" id="snsFriendsClose">닫기</button></div>
  </div>
</div>

'''
h = rep(h, OLD_FRIEND_SHEET, '<!-- 2026-12-16 친구 목록은 SNS 톡의 [👥 친구] 화면으로 통합되었습니다 -->\n\n', 'index:friends_sheet_removed')

# 스크립트 버전 갱신 (폰 캐시 즉시 반영)
h = rep(h, '/ai/app.js?v=20261216polite', '/ai/app.js?v=20261216sns', 'index:appjs_ver')
h = rep(h, '/ai/app.css?v=20261216rail', '/ai/app.css?v=20261216sns', 'index:appcss_ver')
h = rep(h, '/ai/i18n27.js?v=20261216tm', '/ai/i18n27.js?v=20261216sns', 'index:i18n_ver')

wr('ai/index.html', h)


# ══════════════════════════════════════════════════════════════════
# ② app.css — [친구]/[대화방] 3단 화면 스타일
# ══════════════════════════════════════════════════════════════════
c = rd('ai/app.css')
CSS = '''

/* ══════════════════════════════════════════════════════════════════════════
   2026-12-16 (대표님 지시) 💬 SNS 톡 → 카카오톡식 [👥 친구] / [💬 대화방]
    · 상단 하위 탭을 크게, 친구는 이름·번호가 절대 잘리지 않게(2버튼만),
      방을 누르면 바로 대화창으로 들어가고 [← 목록]으로 언제든 나옵니다.
   ══════════════════════════════════════════════════════════════════════════ */
.sns-subtabs{display:flex;align-items:center;gap:6px;padding:8px 12px;background:rgba(255,255,255,.9);
  border-bottom:1px solid rgba(17,17,17,.09);flex-shrink:0;position:relative;z-index:6;
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.sns-subtabs button[data-snstab]{flex:1 1 0;min-width:0;height:44px;border-radius:13px;cursor:pointer;
  border:1.5px solid #d5e6f2;background:#ffffff;color:#24332E;font-size:14.5px;font-weight:900;letter-spacing:-.3px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:.15s}
.sns-subtabs button[data-snstab].on{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff;
  box-shadow:0 6px 16px -9px rgba(15,107,79,.85)}
.sns-subtabs .sns-sub-add{flex:0 0 auto;height:44px;padding:0 13px;border-radius:13px;cursor:pointer;
  border:1.5px solid #bfe3d3;background:#e8f6ef;color:#0f6b4f;font-size:13px;font-weight:900;white-space:nowrap}
.sns-subtabs .sns-sub-add:hover{background:#d8f2e6}

.sns-pane{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.sns-pane[hidden]{display:none!important}

/* ① 친구 — 검색 + 목록 */
.sns-fsearch{flex:0 0 auto;padding:9px 12px 7px;background:rgba(255,255,255,.72);display:flex;justify-content:center}
.sns-fsearch input{width:100%;max-width:860px;height:42px;padding:0 14px;border-radius:13px;border:1.5px solid #cbd8d1;
  background:#fff;font-size:14px;font-weight:700;color:#111;min-width:0}
.sns-fsearch input:focus{outline:none;border-color:#0f6b4f;box-shadow:0 0 0 3px rgba(15,107,79,.12)}
#snsPaneFriends .fl-list{flex:1 1 auto;max-height:none;overflow-y:auto;margin:0;padding:0 10px 12px;gap:0;align-items:center}
#snsPaneFriends .fl-row{gap:10px;padding:11px 6px;width:100%;max-width:860px}
.fl-ava{flex:0 0 auto;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;
  font-size:19px;background:linear-gradient(180deg,#eef6ff,#e3eefb);border:1px solid #dbe7f2}
.fl-txt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;align-items:flex-start;text-align:left}
.fl-txt b{font-size:15px;font-weight:900;color:#111;letter-spacing:-.2px;line-height:1.25;
  white-space:normal;overflow-wrap:anywhere;word-break:keep-all}
.fl-txt em{font-style:normal;font-size:12.5px;font-weight:800;color:#0f6b4f;letter-spacing:.1px;
  white-space:normal;overflow-wrap:anywhere;line-height:1.3}
.fl-who{flex:1 1 auto;min-width:0;display:flex;flex-direction:row;align-items:center;gap:10px;background:none;border:0;
  cursor:pointer;text-align:left;padding:0}
.fl-acts{display:flex;gap:6px;flex-shrink:0}
.fl-b.talk{background:#FEE500;border-color:#e6cf00;color:#191919;font-weight:900}
.fl-b.call{background:#ffffff;border-color:#0f6b4f;color:#0f6b4f}

/* ② 대화방 목록 */
.sns-room-list{flex:1 1 auto;min-height:0;overflow-y:auto;padding:8px 10px 10px;display:flex;flex-direction:column;gap:7px;align-items:center}
.sns-room-row{display:flex;align-items:center;gap:10px;width:100%;max-width:860px;padding:11px 11px;border-radius:15px;
  background:#fff;border:1.5px solid #e4eef6;cursor:pointer;text-align:left;transition:.14s}
.sns-room-row:hover{border-color:#0f6b4f;background:#f6fdfa}
.sns-room-row.on{border-color:#0f6b4f;background:#eefaf4;box-shadow:0 5px 14px -11px rgba(15,107,79,.9)}
.rr-ava{flex:0 0 auto;width:44px;height:44px;border-radius:15px;display:grid;place-items:center;font-size:20px;
  background:linear-gradient(180deg,#eef6ff,#e2eefb);border:1px solid #dbe7f2}
.rr-txt{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
.rr-txt b{display:block;font-size:14.5px;font-weight:900;color:#111;letter-spacing:-.2px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rr-txt i{display:block;font-style:normal;font-size:12px;font-weight:700;color:#5b6b66;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rr-meta{flex:0 0 auto;font-size:10.5px;font-weight:800;color:#7b8a84;align-self:flex-start;padding-top:3px}
.sns-room-foot{flex:0 0 auto;display:flex;gap:7px;padding:9px 10px calc(9px + var(--safe-b));
  border-top:1px solid rgba(17,17,17,.07);background:rgba(255,255,255,.9)}
.sns-room-foot .sns-new-room{flex:1 1 auto;height:40px;border-radius:12px;border:1.5px solid #bfe3d3;
  background:#e8f6ef;color:#0f6b4f;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}
.sns-room-foot .sns-lock-btn{flex:0 0 auto;height:40px;padding:0 12px;border-radius:12px;border:1.5px solid #cbd8d1;
  background:#fff;color:#24332E;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}

/* ③ 대화창 — [← 목록] + 방 이름 + 통화/번역 */
.sns-room-head{justify-content:flex-start}
.sns-back{flex:0 0 auto;height:34px;padding:0 11px;border-radius:10px;border:1.5px solid #cbd8d1;
  background:#fff;color:#0f6b4f;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}
.sns-back:hover{background:#eefaf4;border-color:#0f6b4f}
.sns-room-title-wrap{flex:1 1 auto;min-width:0}

/* 📞 전화 방법 고르기 시트 */
.call-pick{display:flex;flex-direction:column;gap:8px}
.call-pick-b{width:100%;height:50px;border-radius:14px;border:1.5px solid #cbd8d1;background:#fff;
  color:#111;font-size:14px;font-weight:900;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.call-pick-b.primary{background:#0f6b4f;border-color:#0f6b4f;color:#fff}
.call-pick-b:hover{border-color:#0f6b4f}

@media (max-width:560px){
  .sns-subtabs{padding:7px 8px;gap:5px}
  .sns-subtabs button[data-snstab]{height:40px;font-size:clamp(12.5px,3.7vw,14px)!important;border-radius:11px}
  .sns-subtabs .sns-sub-add{height:40px;padding:0 10px;font-size:clamp(11px,3.2vw,12.5px)!important;border-radius:11px}
  .sns-fsearch{padding:7px 8px 6px}
  .sns-fsearch input{height:40px;font-size:13px}
  #snsPaneFriends .fl-list{padding:0 6px 10px}
  #snsPaneFriends .fl-row{padding:9px 4px;gap:7px}
  .fl-ava{width:38px;height:38px;border-radius:12px;font-size:17px}
  .fl-txt b{font-size:clamp(13px,3.8vw,14.5px)!important}
  .fl-txt em{font-size:clamp(10.5px,3vw,12.5px)!important}
  .fl-acts{gap:5px}
  .fl-b{padding:7px 9px!important;font-size:clamp(10.5px,3vw,12px)!important}
  .sns-room-head{flex-wrap:wrap;row-gap:6px}
  .sns-room-head>.sns-room-title-wrap{flex:1 1 calc(100% - 82px)!important;min-width:0!important}
  .sns-room-head .sns-room-acts{flex:1 1 100%!important;min-width:0!important}
  .rr-ava{width:40px;height:40px;border-radius:13px;font-size:18px}
  .rr-txt b{font-size:clamp(13px,3.7vw,14.5px)!important}
  .rr-txt i{font-size:clamp(10.5px,3vw,12px)!important}
  .sns-room-foot .sns-new-room,.sns-room-foot .sns-lock-btn{height:38px;font-size:11.5px}
}
@media (max-width:348px){
  .sns-subtabs .sns-sub-add{padding:0 8px;font-size:10.5px!important}
  .fl-b{padding:6px 7px!important;font-size:10px!important}
}
/* 다크 테마 */
body[data-theme="dark"] .sns-subtabs{background:#0f241f!important;border-bottom-color:rgba(255,255,255,.14)!important}
body[data-theme="dark"] .sns-subtabs button[data-snstab]{background:#16332b!important;color:#f1f5f9!important;border-color:rgba(255,255,255,.18)!important}
body[data-theme="dark"] .sns-subtabs button[data-snstab].on{background:#10b981!important;color:#052e16!important;border-color:#10b981!important}
body[data-theme="dark"] .sns-room-row{background:#122c25!important;border-color:rgba(255,255,255,.14)!important}
body[data-theme="dark"] .rr-txt b{color:#f8fafc!important}
body[data-theme="dark"] .rr-txt i{color:#cbd5e1!important}
body[data-theme="dark"] .sns-fsearch input{background:#122c25!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}
body[data-theme="dark"] .fl-txt b{color:#f8fafc!important}
'''
if '.sns-subtabs' not in c:
    c = c + CSS
    OK.append('css:append')
else:
    MISS.append('css:already')

wr('ai/app.css', c)


# ══════════════════════════════════════════════════════════════════
# ③ app.js
# ══════════════════════════════════════════════════════════════════
a = rd('ai/app.js')

# ③-1 방 바로 열기(?room=) 플래그
a = rep(a, "    var activeRoomId = snsRooms[0].id;\n    try {\n      var sp = new URLSearchParams(location.search);",
        "    var activeRoomId = snsRooms[0].id;\n    var snsDeepRoom = '';   /* 2026-12-16 ?room=·?invite= 로 들어오면 그 방을 바로 열어 둡니다 */\n    try {\n      var sp = new URLSearchParams(location.search);",
        'js:deeproom_decl')

a = rep(a, "        activeRoomId = rParam;\n      }\n    } catch (e) {}",
        "        activeRoomId = rParam;\n        snsDeepRoom = rParam;\n      }\n    } catch (e) {}",
        'js:deeproom_set')

# ③-2 친구를 누르면 곧바로 1:1 대화창으로
a = rep(a, "    function openMemberDm(member) {", "    function openMemberDm(member, wantFocus) {", 'js:openMemberDm_sig')
a = rep(a, "      activeRoomId = rid;\n      renderSns();\n      shareRoomSwitch();\n    }\n    function renderMembersBar() {",
        "      activeRoomId = rid;\n      /* 2026-12-16 — 친구를 한 번 누르면 곧바로 1:1 대화창이 열리고 입력창이 뜹니다 */\n      snsChatOpen = true;\n      renderSns();\n      shareRoomSwitch();\n      if (wantFocus) {\n        setTimeout(function () { try { var i = $('#snsInput'); if (i) i.focus({ preventScroll: true }); } catch (e) {} }, 90);\n      }\n    }\n    function renderMembersBar() {",
        'js:openMemberDm_chat')

# ③-3 친구 목록 — 이름·번호 넉넉히 + [💬 톡] [📞 전화] 2버튼
NEW_FRIENDS = '''    /* 👥 친구 — 카톡 친구 목록처럼 이름·번호를 넉넉히, 오른쪽은 [💬 톡][📞 전화] 2버튼만 */
    function renderFriendList() {
      var box = $('#snsFriendList');
      if (!box) return;
      var q = String(($('#snsFriendSearch') && $('#snsFriendSearch').value) || '').replace(/[^0-9가-힣a-zA-Z]/g, '').toLowerCase();
      var rows = snsMembers.filter(function (m) {
        if (!q) return true;
        var hay = (String(m.name || '') + String(m.phone || '')).replace(/[^0-9가-힣a-zA-Z]/g, '').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
      if (!rows.length) {
        box.innerHTML = '<div class="fl-empty">' + esc(q ? t1('찾는 친구가 없습니다.') : t1('아직 친구가 없습니다. 위 [＋ 친구 추가]를 눌러 전화번호로 친구를 찾아보세요.')) + '</div>';
        return;
      }
      box.innerHTML = '';
      rows.forEach(function (m) {
        var row = el('div', 'fl-row' + (snsChatOpen && activeRoomId === 'dm-' + m.id ? ' on' : ''));
        var who = el('button', 'fl-who');
        who.type = 'button';
        var phRaw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, '');
        var status = phRaw ? phFmt(phRaw) : (m.role || (m.online ? t1('온라인') : ''));
        who.innerHTML =
          '<span class="fl-ava" aria-hidden="true">' + esc(m.flag || '👤') + '</span>' +
          '<span class="fl-txt"><b>' + esc(m.name || t1('친구')) + '</b><em>' + esc(status) + '</em></span>';
        /* 이름·번호 영역을 한 번만 눌러도 바로 1:1 톡방 */
        who.addEventListener('click', function () { openMemberDm(m, true); });
        var acts = el('div', 'fl-acts');
        var talk = el('button', 'fl-b talk');
        talk.type = 'button';
        talk.textContent = t1('💬 톡');
        talk.title = (m.name || '') + ' · ' + t1('1:1 톡');
        talk.addEventListener('click', function (ev) { ev.stopPropagation(); openMemberDm(m, true); });
        var call = el('button', 'fl-b call');
        call.type = 'button';
        call.textContent = t1('📞 전화');
        call.title = (m.name || '') + ' · ' + t1('음성 통화') + ' / ' + t1('화상 통화') + ' / ' + t1('휴대폰 전화');
        /* 화상·일반전화는 전화 버튼의 방법 고르기 시트에서 바로 (이름 줄을 잡아먹지 않게) */
        call.addEventListener('click', function (ev) { ev.stopPropagation(); openCallSheet(m); });
        acts.appendChild(talk); acts.appendChild(call);
        row.appendChild(who); row.appendChild(acts);
        box.appendChild(row);
      });
    }

    /* 📞 전화 버튼 — 음성 통화 · 화상 통화 · 휴대폰 전화를 한 번에 고르는 시트 */
    function openCallSheet(m) {
      openMemberDm(m, false);
      var phRaw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, '');
      var sh = $('#sheetCallPick');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetCallPick'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.innerHTML = '<div class="sheet-card" style="max-width:min(400px,100%)">' +
          '<h2 id="callPickWho">📞 ' + esc(t1('전화')) + '</h2>' +
          '<p class="sheet-sub">' + esc(t1('어떤 방법으로 연결할까요?')) + '</p>' +
          '<div class="call-pick" id="callPickBtns"></div>' +
          '<div class="sheet-btns"><button type="button" class="ghost" id="callPickClose">' + esc(t1('닫기')) + '</button></div>' +
          '</div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
        var cb = $('#callPickClose'); if (cb) cb.addEventListener('click', function () { sh.hidden = true; });
      }
      if ($('#callPickWho')) $('#callPickWho').textContent = '📞 ' + (m.name || t1('친구'));
      var box = $('#callPickBtns');
      if (box) {
        box.innerHTML = '';
        var mk = function (label, cls, fn) {
          var b = el('button', 'call-pick-b' + (cls ? ' ' + cls : ''));
          b.type = 'button'; b.textContent = label;
          b.addEventListener('click', fn);
          box.appendChild(b);
        };
        mk('📞 ' + t1('음성 통화'), 'primary', function () {
          sh.hidden = true;
          openMemberDm(m, false);
          try { startVoiceCall('dm-' + m.id, m.name); } catch (e) { }
        });
        mk('📹 ' + t1('화상 통화'), '', function () {
          sh.hidden = true;
          openMemberDm(m, false);
          try { startVideoCall('dm-' + m.id, m.name); } catch (e) { }
        });
        if (phRaw) {
          mk('📱 ' + t1('휴대폰 전화') + ' ' + phFmt(phRaw), '', function () {
            sh.hidden = true;
            try { location.href = 'tel:' + phRaw; } catch (e) { }
          });
        } else {
          mk('📱 ' + t1('휴대폰 전화'), '', function () {
            sh.hidden = true;
            toast(t1('번호가 없습니다 — [＋ 친구 추가]로 번호를 넣어 주세요'));
          });
        }
      }
      sh.hidden = false;
      try { if (L18) L18.apply(sh); } catch (e) { }
    }
'''
a = splice(a, "    /* 👥 친구·전화번호부 — 카톡 친구 목록처럼 이름 + 전화번호 세로 리스트 */\n    function renderFriendList() {",
           "        box.appendChild(row);\n      });\n    }",
           NEW_FRIENDS.rstrip('\n'), 'js:renderFriendList')

# ③-4 renderSns — 방 목록 + 3단 화면 전환
NEW_RENDERSNS = '''    /* ══════════════════════════════════════════════════════════════════════
       💬 2026-12-16 카톡식 3단 화면 — [👥 친구] / [💬 대화방] / 대화창
         · 친구 화면에서 이름을 한 번 누르면 곧바로 1:1 대화창
         · 대화방 화면에서 방을 누르면 그 방으로, 상단 [← 목록]으로 복귀
       ══════════════════════════════════════════════════════════════════════ */    var SNS_TAB_LS = 'llano.sns.tab.v1';
    var snsTabCur = 'friends';
    try { var stv = localStorage.getItem(SNS_TAB_LS); if (stv === 'rooms' || stv === 'friends') snsTabCur = stv; } catch (e) { }
    var snsChatOpen = !!snsDeepRoom;
    function snsSyncPanes() {
      var name = snsChatOpen ? 'chat' : snsTabCur;
      var f = $('#snsPaneFriends'), r = $('#snsPaneRooms'), c = $('#snsPaneChat');
      if (f) f.hidden = (name !== 'friends');
      if (r) r.hidden = (name !== 'rooms');
      if (c) c.hidden = (name !== 'chat');
      $$('#snsSubtabs button[data-snstab]').forEach(function (b) {
        var on = b.getAttribute('data-snstab') === snsTabCur;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      var v = $('#snsView'); if (v) v.classList.toggle('sns-chatting', name === 'chat');
    }
    function snsShowTab(tab) {
      snsTabCur = (tab === 'rooms') ? 'rooms' : 'friends';
      snsChatOpen = false;
      try { localStorage.setItem(SNS_TAB_LS, snsTabCur); } catch (e) { }
      renderSns();
      /* 대화방 목록은 열 때마다 서버에서 새 소식을 한 번 당겨옵니다 */
      if (snsTabCur === 'rooms') { setTimeout(function () { try { shareBoot(); } catch (e) { } }, 40); }
    }
    function snsOpenChat(rid, wantFocus) {
      if (rid) activeRoomId = rid;
      snsChatOpen = true;
      renderSns();
      shareRoomSwitch();
      if (wantFocus) setTimeout(function () { try { var i = $('#snsInput'); if (i) i.focus({ preventScroll: true }); } catch (e) { } }, 90);
    }
    function snsRoomEmoji(title) {
      var t = String(title || '');
      var m = t.match(/^[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ\\u00C0-\\u024F\\u0400-\\u04FF]+/);
      var e = m ? m[0].trim() : '';
      return e ? e.slice(0, 2) : '💬';
    }
    function snsRoomName(title) {
      var t = String(title || '');
      return t.replace(/^[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ\\u00C0-\\u024F\\u0400-\\u04FF]+/, '').trim() || t;
    }
    function snsPaintRooms() {
      var listEl = $('#snsRoomList');
      if (!listEl) return;
      listEl.innerHTML = '';
      snsRooms.forEach(function (r) {
        var msgs = r.msgs || [];
        var last = msgs.length ? msgs[msgs.length - 1] : null;
        var prev = last ? ((last.me ? t1('나') + ': ' : '') + String(last.text || (last.img ? t1('📷 사진') : ''))) : t1(r.sub || '');
        if (prev.length > 46) prev = prev.slice(0, 46) + '…';
        var row = el('button', 'sns-room-row' + (r.id === activeRoomId ? ' on' : ''));
        row.type = 'button';
        row.title = r.title;
        row.innerHTML =
          '<span class="rr-ava" aria-hidden="true">' + esc(snsRoomEmoji(r.title)) + '</span>' +
          '<span class="rr-txt"><b>' + esc(snsRoomName(r.title)) + '</b><i>' + esc(prev) + '</i></span>' +
          '<span class="rr-meta">' + esc(last ? (last.at || '') : '') + '</span>';
        row.addEventListener('click', function () { snsOpenChat(r.id, false); });
        listEl.appendChild(row);
      });
    }
    function renderSns() {
      renderMembersBar();
      snsPaintRooms();
      snsSyncPanes();

      var cur = snsRooms.find(function (r) { return r.id === activeRoomId; }) || snsRooms[0];
      if (!cur) { if ($('#snsMsgs')) $('#snsMsgs').innerHTML = ''; return; }
'''

a = splice(a, "    function renderSns() {\n      renderMembersBar();",
           "      if (newBtn) roomsEl.appendChild(newBtn);\n\n      var cur = snsRooms.find(function (r) { return r.id === activeRoomId; }) || snsRooms[0];\n",
           NEW_RENDERSNS, 'js:renderSns')

# ③-5 수신 지문 — 대화방 목록/친구 목록 상태 표시 갱신
a = rep(a, "    window.LLANO_SNS_SEND = function (text) { switchMode('sns'); shareSend({ text: text }); };",
        "    window.LLANO_SNS_SEND = function (text) { switchMode('sns'); shareSend({ text: text }); };\n    window.LLANO_SNS_TAB = function (tab) { switchMode('sns'); snsShowTab(tab); };",
        'js:sns_tab_api')

# ③-6 친구·전화번호부 창 → [👥 친구] 화면
a = rep(a, "    function openFriendList() {\n      closeSheets();\n      if ($('#sheetFriends')) $('#sheetFriends').hidden = false;\n      renderFriendList();\n    }",
        "    function openFriendList() {\n      closeSheets();\n      /* 2026-12-16 — 별도 창 대신 SNS 톡의 [👥 친구] 화면으로 바로 갑니다 */\n      try { switchMode('sns'); } catch (e) { }\n      snsShowTab('friends');\n    }",
        'js:openFriendList')

# ③-7 탭·뒤로가기·친구추가 버튼 연결
a = rep(a, "    $$('#modeTabs button').forEach(function (b) {\n      b.addEventListener('click', function () { switchMode(b.getAttribute('data-mode')); });\n    });",
        "    $$('#modeTabs button').forEach(function (b) {\n      b.addEventListener('click', function () { switchMode(b.getAttribute('data-mode')); });\n    });\n"
        "    /* 💬 2026-12-16 카톡식 하위 탭 [👥 친구] / [💬 대화방] · [＋ 친구 추가] · [← 목록] */\n"
        "    $$('#snsSubtabs button[data-snstab]').forEach(function (b) {\n"
        "      b.addEventListener('click', function () { snsShowTab(b.getAttribute('data-snstab')); });\n"
        "    });\n"
        "    if ($('#snsAddFriendBtn')) $('#snsAddFriendBtn').addEventListener('click', function () { openPhoneSheet('friend'); });\n"
        "    if ($('#snsBackToList')) $('#snsBackToList').addEventListener('click', function () { snsChatOpen = false; renderSns(); });",
        'js:tab_bindings')

# ③-9 새 친구방을 만들면 그 방으로 바로 들어가기
a = rep(a, "      snsRooms.push(newRoom);\n      activeRoomId = id; saveSns(); renderSns();",
        "      snsRooms.push(newRoom);\n      activeRoomId = id; snsChatOpen = true; snsTabCur = 'rooms'; saveSns(); renderSns();",
        'js:newroom_open')

# ③-10 SNS 탭 진입 시 화면 동기화
a = rep(a, "        if ($('#snsView')) $('#snsView').hidden = false;\n        renderSns();",
        "        if ($('#snsView')) $('#snsView').hidden = false;\n        renderSns();\n        try { snsSyncPanes(); } catch (e) { }",
        'js:switchmode_sync')

wr('ai/app.js', a)


# ══════════════════════════════════════════════════════════════════
# ④ i18n27.js — 새 UI 라벨 27개국 사전 추가
# ══════════════════════════════════════════════════════════════════
CODES = ["ko", "en", "ja", "zh", "zh-TW", "ms", "th", "id", "vi", "tl", "km", "mn", "kk", "ru", "es",
         "pt", "de", "fr", "it", "nl", "pl", "tr", "ar", "hi", "bn", "ur", "uz"]


def row(*vals):
    assert len(vals) == 27, len(vals)
    return dict(zip(CODES, vals))


NEW_I18N = {
    '👥 친구': row('👥 친구', '👥 Friends', '👥 友だち', '👥 好友', '👥 好友', '👥 Rakan', '👥 เพื่อน',
                  '👥 Teman', '👥 Bạn bè', '👥 Mga kaibigan', '👥 មិត្តភក្តិ', '👥 Найзууд', '👥 Достар',
                  '👥 Друзья', '👥 Amigos', '👥 Amigos', '👥 Freunde', '👥 Amis', '👥 Amici', '👥 Vrienden',
                  '👥 Znajomi', '👥 Arkadaşlar', '👥 الأصدقاء', '👥 मित्र', '👥 বন্ধু', '👥 دوست', '👥 Do‘stlar'),
    '💬 대화방': row('💬 대화방', '💬 Chats', '💬 トーク', '💬 聊天', '💬 聊天', '💬 Sembang', '💬 แชท',
                   '💬 Obrolan', '💬 Trò chuyện', '💬 Mga usapan', '💬 ការសន្ទនា', '💬 Чатууд', '💬 Әңгімелер',
                   '💬 Чаты', '💬 Chats', '💬 Conversas', '💬 Chats', '💬 Discussions', '💬 Chat', '💬 Chats',
                   '💬 Czaty', '💬 Sohbetler', '💬 المحادثات', '💬 चैट', '💬 চ্যাট', '💬 چیٹس', '💬 Suhbatlar'),
    '＋ 친구 추가': row('＋ 친구 추가', '＋ Add friend', '＋ 友だち追加', '＋ 添加好友', '＋ 新增好友', '＋ Tambah rakan',
                    '＋ เพิ่มเพื่อน', '＋ Tambah teman', '＋ Thêm bạn', '＋ Magdagdag ng kaibigan',
                    '＋ បន្ថែមមិត្តភក្តិ', '＋ Найз нэмэх', '＋ Досты қосу', '＋ Добавить друга',
                    '＋ Añadir amigo', '＋ Adicionar amigo', '＋ Freund hinzufügen', '＋ Ajouter un ami',
                    '＋ Aggiungi amico', '＋ Vriend toevoegen', '＋ Dodaj znajomego', '＋ Arkadaş ekle',
                    '＋ إضافة صديق', '＋ मित्र जोड़ें', '＋ বন্ধু যোগ করুন', '＋ دوست شامل کریں', '＋ Do‘st qo‘shish'),
    '📞 전화': row('📞 전화', '📞 Call', '📞 電話', '📞 电话', '📞 電話', '📞 Panggilan', '📞 โทร',
                 '📞 Panggilan', '📞 Gọi', '📞 Tawag', '📞 ហៅ', '📞 Звонок', '📞 Қоңырау', '📞 Позвонить',
                 '📞 Llamar', '📞 Ligar', '📞 Anrufen', '📞 Appeler', '📞 Chiama', '📞 Bellen', '📞 Zadzwoń',
                 '📞 Ara', '📞 اتصال', '📞 कॉल', '📞 কল', '📞 کال', '📞 Qo‘ng‘iroq'),
    '← 목록': row('← 목록', '← List', '← 一覧', '← 列表', '← 列表', '← Senarai', '← รายการ', '← Daftar',
                '← Danh sách', '← Listahan', '← បញ្ជី', '← Жагсаалт', '← Тізім', '← Список', '← Lista',
                '← Lista', '← Liste', '← Liste', '← Elenco', '← Lijst', '← Lista', '← Liste', '← القائمة',
                '← सूची', '← তালিকা', '← فہرست', '← Ro‘yxat'),
    '음성 통화': row('음성 통화', 'Voice call', '音声通話', '语音通话', '語音通話', 'Panggilan suara', 'โทรด้วยเสียง',
                  'Panggilan suara', 'Gọi thoại', 'Voice call', 'ការហៅជាសំឡេង', 'Дуут дуудлага',
                  'Дауыстық қоңырау', 'Голосовой звонок', 'Llamada de voz', 'Chamada de voz', 'Sprachanruf',
                  'Appel vocal', 'Chiamata vocale', 'Spraakoproep', 'Połączenie głosowe', 'Sesli arama',
                  'مكالمة صوتية', 'वॉइस कॉल', 'ভয়েস কল', 'صوتی کال', 'Ovozli qo‘ng‘iroq'),
    '화상 통화': row('화상 통화', 'Video call', 'ビデオ通話', '视频通话', '視訊通話', 'Panggilan video', 'วิดีโอคอล',
                  'Panggilan video', 'Gọi video', 'Video call', 'ការហៅវីដេអូ', 'Видео дуудлага',
                  'Бейне қоңырау', 'Видеозвонок', 'Videollamada', 'Chamada de vídeo', 'Videoanruf',
                  'Appel vidéo', 'Videochiamata', 'Videogesprek', 'Połączenie wideo', 'Görüntülü arama',
                  'مكالمة فيديو', 'वीडियो कॉल', 'ভিডিও কল', 'ویڈیو کال', 'Video qo‘ng‘iroq'),
    '휴대폰 전화': row('휴대폰 전화', 'Mobile phone', '携帯電話', '手机电话', '手機電話', 'Telefon bimbit',
                   'โทรศัพท์มือถือ', 'Ponsel', 'Điện thoại di động', 'Cellphone', 'ទូរស័ព្ទដៃ', 'Гар утас',
                   'Ұялы телефон', 'Мобильный телефон', 'Teléfono móvil', 'Telefone celular', 'Handy',
                   'Téléphone mobile', 'Telefono cellulare', 'Mobiele telefoon', 'Telefon komórkowy',
                   'Cep telefonu', 'هاتف محمول', 'मोबाइल फ़ोन', 'মোবাইল ফোন', 'موبائل فون', 'Mobil telefon'),
    '📷 사진': row('📷 사진', '📷 Photo', '📷 写真', '📷 照片', '📷 照片', '📷 Foto', '📷 รูป',
                 '📷 Foto', '📷 Ảnh', '📷 Larawan', '📷 រូបថត', '📷 Зураг', '📷 Сурет', '📷 Фото',
                 '📷 Foto', '📷 Foto', '📷 Foto', '📷 Photo', '📷 Foto', '📷 Foto', '📷 Zdjęcie',
                 '📷 Fotoğraf', '📷 صورة', '📷 फ़ोटो', '📷 ছবি', '📷 تصویر', '📷 Rasm'),
    '어떤 방법으로 연결할까요?': row('어떤 방법으로 연결할까요?', 'How would you like to connect?', 'どの方法でつなぎますか？',
                          '用哪种方式连接？', '用哪種方式連接？', 'Bagaimana anda mahu berhubung?',
                          'ต้องการเชื่อมต่อแบบไหน?', 'Mau tersambung dengan cara apa?', 'Kết nối bằng cách nào?',
                          'Paano ka gustong kumonekta?', 'ចង់ភ្ជាប់តាមវិធីណា?', 'Хэрхэн холбох вэ?',
                          'Қалай қосыласыз?', 'Как связаться?', '¿Cómo quieres conectar?',
                          'Como você quer conectar?', 'Wie möchten Sie verbinden?', 'Comment se connecter ?',
                          'Come vuoi connetterti?', 'Hoe wil je verbinden?', 'Jak chcesz się połączyć?',
                          'Nasıl bağlanmak istersiniz?', 'كيف تريد الاتصال؟', 'आप कैसे जुड़ना चाहेंगे?',
                          'কীভাবে সংযুক্ত হতে চান?', 'آپ کیسے جڑنا چاہیں گے؟', 'Qanday ulanmoqchisiz?'),
    '아직 친구가 없습니다. 위 [＋ 친구 추가]를 눌러 전화번호로 친구를 찾아보세요.':
        row('아직 친구가 없습니다. 위 [＋ 친구 추가]를 눌러 전화번호로 친구를 찾아보세요.',
            'No friends yet. Tap [＋ Add friend] above and find a friend by phone number.',
            'まだ友だちがいません。上の[＋ 友だち追加]から電話番号で友だちを探してください。',
            '还没有好友。请点击上方的[＋ 添加好友]，用手机号查找好友。',
            '還沒有好友。請點擊上方的[＋ 新增好友]，用電話號碼尋找好友。',
            'Belum ada rakan. Tekan [＋ Tambah rakan] di atas dan cari rakan dengan nombor telefon.',
            'ยังไม่มีเพื่อน กด [＋ เพิ่มเพื่อน] ด้านบนเพื่อค้นหาเพื่อนด้วยเบอร์โทร',
            'Belum ada teman. Tekan [＋ Tambah teman] di atas dan cari teman dengan nomor telepon.',
            'Chưa có bạn bè. Nhấn [＋ Thêm bạn] ở trên và tìm bạn bằng số điện thoại.',
            'Wala pang kaibigan. Pindutin ang [＋ Magdagdag ng kaibigan] sa itaas at hanapin sa numero ng telepono.',
            'មិនទាន់មានមិត្តភក្តិ។ ចុច [＋ បន្ថែមមិត្តភក្តិ] ខាងលើ ដើម្បីស្វែងរកដោយលេខទូរស័ព្ទ។',
            'Одоогоор найз байхгүй. Дээрх [＋ Найз нэмэх]-ыг дарж утасны дугаараар хайна уу.',
            'Әзірге достар жоқ. Жоғарыдағы [＋ Досты қосу] түймесін басып, телефон нөмірімен іздеңіз.',
            'Друзей пока нет. Нажмите [＋ Добавить друга] выше и найдите друга по номеру телефона.',
            'Aún no tienes amigos. Pulsa [＋ Añadir amigo] arriba y busca por número de teléfono.',
            'Ainda não há amigos. Toque em [＋ Adicionar amigo] acima e busque pelo número de telefone.',
            'Noch keine Freunde. Tippen Sie oben auf [＋ Freund hinzufügen] und suchen Sie per Telefonnummer.',
            'Pas encore d’amis. Appuyez sur [＋ Ajouter un ami] ci-dessus et cherchez par numéro.',
            'Nessun amico ancora. Tocca [＋ Aggiungi amico] sopra e cerca per numero di telefono.',
            'Nog geen vrienden. Tik op [＋ Vriend toevoegen] hierboven en zoek op telefoonnummer.',
            'Nie masz jeszcze znajomych. Dotknij [＋ Dodaj znajomego] powyżej i wyszukaj po numerze telefonu.',
            'Henüz arkadaş yok. Yukarıdaki [＋ Arkadaş ekle] düğmesine basıp telefon numarasıyla arayın.',
            'لا يوجد أصدقاء بعد. اضغط [＋ إضافة صديق] أعلى الشاشة وابحث برقم الهاتف.',
            'अभी कोई मित्र नहीं। ऊपर [＋ मित्र जोड़ें] दबाकर फ़ोन नंबर से मित्र खोजें।',
            'এখনও কোনো বন্ধু নেই। উপরে [＋ বন্ধু যোগ করুন] চেপে ফোন নম্বর দিয়ে বন্ধু খুঁজুন।',
            'ابھی کوئی دوست نہیں۔ اوپر [＋ دوست شامل کریں] دبا کر فون نمبر سے دوست تلاش کریں۔',
            'Hozircha do‘stlar yo‘q. Yuqoridagi [＋ Do‘st qo‘shish] tugmasini bosib telefon raqami bilan qidiring.'),
    '번호가 없습니다 — [＋ 친구 추가]로 번호를 넣어 주세요':
        row('번호가 없습니다 — [＋ 친구 추가]로 번호를 넣어 주세요',
            'No phone number — add one with [＋ Add friend]',
            '電話番号がありません — [＋ 友だち追加]で登録してください',
            '没有电话号码 — 请用[＋ 添加好友]登记号码',
            '沒有電話號碼 — 請用[＋ 新增好友]登錄號碼',
            'Tiada nombor telefon — tambah dengan [＋ Tambah rakan]',
            'ไม่มีเบอร์โทร — เพิ่มด้วย [＋ เพิ่มเพื่อน]',
            'Tidak ada nomor telepon — tambahkan lewat [＋ Tambah teman]',
            'Chưa có số điện thoại — thêm bằng [＋ Thêm bạn]',
            'Walang numero ng telepono — idagdag gamit ang [＋ Magdagdag ng kaibigan]',
            'គ្មានលេខទូរស័ព្ទ — បន្ថែមដោយ [＋ បន្ថែមមិត្តភក្តិ]',
            'Утасны дугаар байхгүй — [＋ Найз нэмэх]-ээр нэмнэ үү',
            'Телефон нөмірі жоқ — [＋ Досты қосу] арқылы қосыңыз',
            'Нет номера телефона — добавьте через [＋ Добавить друга]',
            'Sin número de teléfono — añádelo con [＋ Añadir amigo]',
            'Sem número de telefone — adicione com [＋ Adicionar amigo]',
            'Keine Telefonnummer — mit [＋ Freund hinzufügen] ergänzen',
            'Pas de numéro — ajoutez-le avec [＋ Ajouter un ami]',
            'Nessun numero — aggiungilo con [＋ Aggiungi amico]',
            'Geen telefoonnummer — voeg toe met [＋ Vriend toevoegen]',
            'Brak numeru telefonu — dodaj przez [＋ Dodaj znajomego]',
            'Telefon numarası yok — [＋ Arkadaş ekle] ile ekleyin',
            'لا يوجد رقم هاتف — أضفه عبر [＋ إضافة صديق]',
            'फ़ोन नंबर नहीं — [＋ मित्र जोड़ें] से जोड़ें',
            'ফোন নম্বর নেই — [＋ বন্ধু যোগ করুন] দিয়ে যোগ করুন',
            'فون نمبر نہیں — [＋ دوست شامل کریں] سے شامل کریں',
            'Telefon raqami yo‘q — [＋ Do‘st qo‘shish] bilan qo‘shing'),
}

i18 = rd('ai/i18n27.js')
anchor = 'var DICT = '
i = i18.index(anchor)
e = i18.index('\n', i)
line = i18[i:e]
head = 'var DICT = '
body = line[len(head):].rstrip()
if body.endswith(';'):
    body = body[:-1]
D = json.loads(body)
added = 0
for k, v in NEW_I18N.items():
    if k in D:
        continue
    D[k] = v
    added += 1
newline = head + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';'
i18 = i18[:i] + newline + i18[e:]
wr('ai/i18n27.js', i18)
OK.append('i18n:+%d keys (총 %d)' % (added, len(D)))


# ══════════════════════════════════════════════════════════════════
# ⑤ sw.js — 버전 올림 (v126)
# ══════════════════════════════════════════════════════════════════
s = rd('ai/sw.js')
s = rep(s, "const VERSION = 'llano-ai-v125-netfirst';", "const VERSION = 'llano-ai-v126-friendstab';", 'sw:version')
s = rep(s, '/ai/app.css?v=20261216rail', '/ai/app.css?v=20261216sns', 'sw:appcss')
s = rep(s, '/ai/app.js?v=20261216polite', '/ai/app.js?v=20261216sns', 'sw:appjs')
s = rep(s, '/ai/i18n27.js?v=20261216tm', '/ai/i18n27.js?v=20261216sns', 'sw:i18n')
s = rep(s, '라노 AI (LLANO AI) 서비스워커 · 2026-12-16 (v125)', '라노 AI (LLANO AI) 서비스워커 · 2026-12-16 (v126)', 'sw:header')
wr('ai/sw.js', s)

print('OK  :', len(OK))
for t in OK:
    print('   ✓', t)
if MISS:
    print('MISS:', len(MISS))
    for t in MISS:
        print('   ✗', t)
    sys.exit(1)
