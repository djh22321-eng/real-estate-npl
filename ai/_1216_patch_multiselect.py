# -*- coding: utf-8 -*-
"""2026-12-16 라노원 — ☑️ 친구 목록 길게 누르기(롱프레스) 다중 선택 · 선택 삭제
 · app.js : 롱프레스(터치/마우스/우클릭) → 선택 모드 · 왼쪽 체크박스 · 상단 선택 바 · 일괄 삭제(확인 시트)
 · app.css: 선택 바 · 체크박스 · 선택 행 스타일
 · index.html: #flSelBar(전체 선택 · N명 선택 · 🗑️ 선택 삭제(N) · 취소) · 버전 갱신
 · sw.js  : CACHE 버전 llano-ai-v148-multi1
"""
import io, os, shutil

BASE = '/workspace/work/llano-repo/ai/'
def rd(p):
    return io.open(BASE + p, encoding='utf-8').read()
def wr(p, s):
    io.open(BASE + p, 'w', encoding='utf-8').write(s)
def rep(s, old, new, cnt=1):
    n = s.count(old)
    if n != cnt:
        raise SystemExit('PATCH FAIL count=%d (want %d): %r' % (n, cnt, old[:90]))
    return s.replace(old, new)

# 백업 (이미 있으면 덮지 않음)
for src, bak in [('app.js', '_bak_app_1216_pre_multi.js'), ('app.css', '_bak_css_1216_pre_multi.css'),
                 ('index.html', '_bak_index_1216_pre_multi.html'), ('sw.js', '_bak_sw_1216_pre_multi.js')]:
    if not os.path.exists(BASE + bak):
        shutil.copyfile(BASE + src, BASE + bak)

app = rd('app.js')

# ── 1) renderFriendList 교체 + 선택 모듈 삽입 ─────────────────────────────
start_marker = '    function renderFriendList() {'
end_marker = '    /* ══════════════════════════════════════════════════════════════════════\n       ✏️🗑️ 2026-12-16 — 친구(전화번호) 추가 · 수정 · 삭제'
i = app.find(start_marker)
j = app.find(end_marker, i)
if i < 0 or j < 0 or j <= i:
    raise SystemExit('renderFriendList span not found i=%s j=%s' % (i, j))

NEW_BLOCK = r'''    /* ══════════════════════════════════════════════════════════════════════
       ☑️ 2026-12-16 — 친구 목록 길게 누르기(롱프레스) 다중 선택 · 선택 삭제
         · 450~500ms 꾹 누르면 선택 모드 진입 — 처음 누른 친구가 자동으로 체크됩니다.
         · 선택 모드: 모든 행 왼쪽에 체크박스 · 행 어디를 눌러도 체크/해제 · 위쪽 선택 바
           [전체 선택] [N명 선택] [🗑️ 선택 삭제(N)] [취소]
         · 삭제 확인 시 선택한 친구를 snsMembers · localStorage · llano.sns.removed.v1 에서
           한꺼번에 지우고 서버 unfriend 도 함께 보냅니다(1:1 대화 기록은 그대로 남음).
       ══════════════════════════════════════════════════════════════════════ */
    var FR_LP_MS = 480;            /* 길게 누르기 기준(ms) */
    var snsSelMode = false;        /* 선택 모드 켜짐 */
    var snsSelIds = {};            /* 선택된 친구 id → true */
    var snsLpEat = false;          /* 롱프레스 직후 따라오는 click 한 번만 무시 */
    var snsLpTouchAt = 0;          /* 최근 touch 시각 — 모바일 호환 mousedown 중복 방지 */

    function snsFriendFilterRows() {
      var q = String(($('#snsFriendSearch') && $('#snsFriendSearch').value) || '').replace(/[^0-9가-힣a-zA-Z]/g, '').toLowerCase();
      return snsMembers.filter(function (m) {
        if (!q) return true;
        var hay = (String(m.name || '') + String(m.phone || '')).replace(/[^0-9가-힣a-zA-Z]/g, '').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    function snsSelCount() {
      var n = 0;
      Object.keys(snsSelIds).forEach(function (k) {
        if (snsSelIds[k] && snsMembers.some(function (m) { return String(m.id) === k; })) n++;
      });
      return n;
    }
    function snsSelAllOn() {
      var rows = snsFriendFilterRows();
      return rows.length > 0 && rows.every(function (m) { return !!snsSelIds[String(m.id)]; });
    }
    function snsSelSyncBar() {
      var pane = $('#snsPaneFriends'); if (!pane) return;
      var bar = $('#flSelBar'), tb = pane.querySelector('.fl-toolbar');
      pane.classList.toggle('sel-mode', !!snsSelMode);
      if (bar) bar.hidden = !snsSelMode;
      if (tb) tb.hidden = !!snsSelMode;
      if (!snsSelMode) return;
      var n = snsSelCount();
      var allB = $('#flSelAll'), cnt = $('#flSelCount'), del = $('#flSelDel'), can = $('#flSelCancel');
      if (allB) allB.textContent = snsSelAllOn() ? t1('전체 해제') : t1('전체 선택');
      if (cnt) cnt.textContent = t1('{n}명 선택', { n: n });
      if (del) { del.textContent = '🗑️ ' + t1('선택 삭제') + '(' + n + ')'; del.disabled = (n === 0); }
      if (can) can.textContent = t1('취소');
    }
    function snsSelEnter(id) {
      snsSelMode = true;
      snsSelIds = {};
      if (id !== undefined && id !== null && id !== '') snsSelIds[String(id)] = true;
      snsSelSyncBar();
      renderFriendList();
    }
    function snsSelExit() {
      if (!snsSelMode) { snsSelSyncBar(); return; }
      snsSelMode = false;
      snsSelIds = {};
      snsSelSyncBar();
      renderFriendList();
    }
    function snsSelToggle(id) {
      if (!snsSelMode) return;
      id = String(id);
      if (snsSelIds[id]) delete snsSelIds[id]; else snsSelIds[id] = true;
      snsSelSyncBar();
      renderFriendList();
    }
    function snsSelToggleAll() {
      if (!snsSelMode) return;
      var rows = snsFriendFilterRows();
      var all = snsSelAllOn();
      rows.forEach(function (m) {
        var k = String(m.id);
        if (all) delete snsSelIds[k]; else snsSelIds[k] = true;
      });
      snsSelSyncBar();
      renderFriendList();
    }
    /* 롱프레스 직후 따라오는 일반 click(1:1 톡 열기·토글 해제)을 막는 가드 */
    function snsLpBlocked() {
      if (snsSelMode) return true;
      if (snsLpEat) { snsLpEat = false; return true; }
      return false;
    }
    /* 롱프레스가 일어나면: 손을 떼는 순간 다음 click 한 번만 '먹어치워' 1:1 톡 열기·토글 해제를 막고,
       새로 손을 누르면(pointerdown) 그 보호는 즉시 풀려 다음 탭은 바로 정상 동작합니다. */
    var snsLpGuardClean = null;
    function snsLpGuardArm() {
      if (snsLpGuardClean) { try { snsLpGuardClean(); } catch (eGC) { } snsLpGuardClean = null; }
      var upDone = false, cleared = false, upAt = 0;
      function clean() {
        if (cleared) return; cleared = true;
        try {
          window.removeEventListener('pointerup', onUp, true);
          window.removeEventListener('mouseup', onUp, true);
          window.removeEventListener('touchend', onUp, true);
          window.removeEventListener('touchcancel', onUp, true);
          window.removeEventListener('pointerdown', onDown, true);
          window.removeEventListener('mousedown', onDown, true);
          window.removeEventListener('touchstart', onDown, true);
        } catch (eC) { }
        if (snsLpGuardClean === clean) snsLpGuardClean = null;
      }
      function onUp() {
        if (upDone) return; upDone = true;
        upAt = Date.now();
        snsLpEat = true;
        window.addEventListener('pointerdown', onDown, true);
        window.addEventListener('mousedown', onDown, true);
        window.addEventListener('touchstart', onDown, true);
        setTimeout(function () { if (snsLpEat) snsLpEat = false; clean(); }, 900);
      }
      function onDown() {
        /* 손 뗀 직후 모바일이 따라 보내는 호환 mousedown 은 '새 누름'이 아니므로 무시 */
        if (Date.now() - upAt < 120) return;
        snsLpEat = false; clean();
      }
      snsLpGuardClean = clean;
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('mouseup', onUp, true);
      window.addEventListener('touchend', onUp, true);
      window.addEventListener('touchcancel', onUp, true);
      setTimeout(function () { if (!upDone) clean(); }, 8000);
    }

    function attachFriendLongPress(row, m) {
      var timer = null, sx = 0, sy = 0;
      function cancel() { if (timer) { clearTimeout(timer); timer = null; } }
      function fire() {
        timer = null;
        if (snsSelMode) return;
        snsLpGuardArm();
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (eV) { }
        snsSelEnter(m.id);
      }
      /* 모바일 — touchstart 로 타이머 시작, 10px 이상 움직이면 스크롤로 보고 취소 */
      row.addEventListener('touchstart', function (e) {
        if (snsSelMode) return;
        snsLpTouchAt = Date.now();
        if (e.touches && e.touches.length > 1) { cancel(); return; }
        var t = (e.touches && e.touches[0]) || e;
        sx = t.clientX; sy = t.clientY;
        cancel();
        timer = setTimeout(fire, FR_LP_MS);
      }, { passive: true });
      row.addEventListener('touchmove', function (e) {
        if (!timer) return;
        var t = (e.touches && e.touches[0]) || e;
        if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) cancel();
      }, { passive: true });
      row.addEventListener('touchend', function () { snsLpTouchAt = Date.now(); cancel(); }, { passive: true });
      row.addEventListener('touchcancel', function () { cancel(); }, { passive: true });
      /* PC — mousedown 로 타이머 시작 (모바일 터치 뒤 따라오는 호환 마우스 이벤트는 무시) */
      row.addEventListener('mousedown', function (e) {
        if (snsSelMode || e.button !== 0) return;
        if (Date.now() - snsLpTouchAt < 900) return;
        sx = e.clientX; sy = e.clientY;
        cancel();
        timer = setTimeout(fire, FR_LP_MS);
      });
      row.addEventListener('mousemove', function (e) {
        if (!timer) return;
        if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel();
      });
      row.addEventListener('mouseup', cancel);
      row.addEventListener('mouseleave', cancel);
      /* 우클릭(PC) — 브라우저 메뉴 대신 바로 선택 모드 · 모바일 롱프레스의 contextmenu 도 차단 */
      row.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        cancel();
        if (snsSelMode) return;
        snsLpGuardArm();
        snsSelEnter(m.id);
      });
    }

    function renderFriendList() {
      var box = $('#snsFriendList');
      if (!box) return;
      var q = String(($('#snsFriendSearch') && $('#snsFriendSearch').value) || '').replace(/[^0-9가-힣a-zA-Z]/g, '').toLowerCase();
      var rows = snsFriendFilterRows();
      /* 선택 모드 — 목록에서 이미 사라진 친구 id 는 선택에서도 뺍니다 */
      if (snsSelMode) {
        Object.keys(snsSelIds).forEach(function (k) {
          if (!snsMembers.some(function (m) { return String(m.id) === k; })) delete snsSelIds[k];
        });
      }
      var prevScroll = box.scrollTop;
      if (!rows.length) {
        /* 2026-12-16 (#76471) — 앱을 받은 사람이 여기서 바로 이름·번호를 등록합니다 */
        box.innerHTML = '';
        var em = el('div', 'fl-empty');
        if (q) {
          em.innerHTML = '<b>🔍 ' + esc(t1('찾는 친구가 없습니다')) + '</b><span>' + esc(t1('이름이나 전화번호를 다시 확인해 주세요')) + '</span>';
          box.appendChild(em);
          return;
        }
        em.innerHTML = '<div class="fl-empty-ic" aria-hidden="true">👥</div>' +
          '<b>' + esc(t1('아직 등록된 친구가 없습니다')) + '</b>' +
          '<span>' + esc(t1('이름과 전화번호만 넣으면 바로 일반전화·음성·화상 통화를 걸 수 있습니다.')) + '</span>';
        var addB = el('button', 'fl-add-big');
        addB.type = 'button';
        addB.innerHTML = '<span aria-hidden="true">＋</span> ' + esc(t1('친구 · 전화번호 등록하기'));
        addB.addEventListener('click', function () { try { openPhoneSheet('friend'); } catch (e) { } });
        em.appendChild(addB);
        if (navigator.contacts && navigator.contacts.select) {
          var cpB = el('button', 'fl-add-contacts');
          cpB.type = 'button';
          cpB.innerHTML = '📱 ' + esc(t1('휴대폰 연락처에서 가져오기'));
          cpB.addEventListener('click', function () { try { contactsPickAdd(); } catch (e) { } });
          em.appendChild(cpB);
        }
        em.appendChild(el('i', 'fl-empty-note', esc(t1('등록한 번호는 이 기기와 내 계정에만 저장됩니다'))));
        box.appendChild(em);
        return;
      }
      box.innerHTML = '';
      rows.forEach(function (m) {
        var key = String(m.id);
        var picked = snsSelMode && !!snsSelIds[key];
        var row = el('div', 'fl-row' + (snsChatOpen && activeRoomId === 'dm-' + m.id ? ' on' : '') +
          (snsSelMode ? ' sel' : '') + (picked ? ' picked' : ''));
        row.setAttribute('data-fid', key);
        var phRaw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, '');
        var status = phRaw ? phFmt(phRaw) : (m.role || (m.online ? t1('온라인') : ''));
        var whoHtml =
          '<span class="fl-ava" aria-hidden="true">' + esc(m.flag || '👤') + '</span>' +
          '<span class="fl-txt"><b>' + esc(m.name || t1('친구')) + '</b><em>' + esc(status) + '</em></span>';
        if (snsSelMode) {
          /* 선택 모드 — 왼쪽 체크박스 + 행 어디를 눌러도 체크/해제 */
          row.setAttribute('role', 'checkbox');
          row.setAttribute('aria-checked', picked ? 'true' : 'false');
          row.setAttribute('aria-label', (m.name || t1('친구')) + ' ' + t1('선택'));
          row.tabIndex = 0;
          var chk = el('span', 'fl-check' + (picked ? ' on' : ''));
          chk.setAttribute('aria-hidden', 'true');
          chk.textContent = picked ? '✓' : '';
          row.appendChild(chk);
          var whoD = el('div', 'fl-who');
          whoD.innerHTML = whoHtml;
          row.appendChild(whoD);
          row.addEventListener('click', function () {
            if (snsLpEat) { snsLpEat = false; return; }   /* 롱프레스 직후 손 뗄 때 따라오는 click 무시 */
            snsSelToggle(key);
          });
          row.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); snsSelToggle(key); }
          });
        } else {
          var who = el('button', 'fl-who');
          who.type = 'button';
          who.innerHTML = whoHtml;
          /* 이름·번호 영역을 한 번만 눌러도 바로 1:1 톡방 */
          who.addEventListener('click', function () {
            if (snsLpBlocked()) return;
            openMemberDm(m, true);
          });
          var acts = el('div', 'fl-acts');
          var talk = el('button', 'fl-b talk');
          talk.type = 'button';
          talk.textContent = t1('💬 톡');
          talk.title = (m.name || '') + ' · ' + t1('1:1 톡');
          talk.addEventListener('click', function (ev) { ev.stopPropagation(); if (snsLpBlocked()) return; openMemberDm(m, true); });
          var call = el('button', 'fl-b call');
          call.type = 'button';
          call.textContent = t1('📞 전화');
          call.title = (m.name || '') + ' · ' + t1('음성 통화') + ' / ' + t1('화상 통화') + ' / ' + t1('휴대폰 전화');
          /* 화상·일반전화는 전화 버튼의 방법 고르기 시트에서 바로 (이름 줄을 잡아먹지 않게) */
          call.addEventListener('click', function (ev) { ev.stopPropagation(); if (snsLpBlocked()) return; openCallPickSheet(m); });
          /* 📱 일반전화 바로 걸기 — 번호가 있으면 친구 줄에서 한 번에 (#76435) */
          if (phRaw) {
            var telb = el('button', 'fl-b tel');
            telb.type = 'button';
            telb.textContent = '📱';
            telb.title = (m.name || '') + ' · ' + t1('일반전화') + ' ' + phFmt(phRaw) + ' — ' + t1('눌러서 바로 걸기');
            telb.setAttribute('aria-label', t1('일반전화') + ' ' + phFmt(phRaw));
            telb.addEventListener('click', function (ev) {
              ev.stopPropagation();
              if (snsLpBlocked()) return;
              try { telDial(m.name || '', phFmt(phRaw), phRaw); } catch (e0) { }
            });
            acts.appendChild(telb);
          }
          acts.appendChild(talk); acts.appendChild(call);
          /* 2026-12-16 — ✏️ 이름·번호 수정 / 🗑️ 연락처 삭제 (⋯ 버튼 → 수정 시트, 시트 안에 삭제 버튼) */
          var more = el('button', 'fl-b more');
          more.type = 'button';
          more.textContent = '⋯';
          more.title = (m.name || t1('친구')) + ' · ' + t1('이름·번호 수정 / 연락처 삭제');
          more.setAttribute('aria-label', t1('이름·번호 수정 / 연락처 삭제'));
          more.addEventListener('click', function (ev) { ev.stopPropagation(); if (snsLpBlocked()) return; openFriendEditSheet(m); });
          acts.appendChild(more);
          row.appendChild(who); row.appendChild(acts);
          attachFriendLongPress(row, m);
        }
        box.appendChild(row);
      });
      box.scrollTop = prevScroll;
      if (snsSelMode) snsSelSyncBar();
    }

    /* 🗑️ 선택 삭제 — 확인 시트 → 선택한 친구 전부 한꺼번에 삭제 */
    var frMultiDelIds = null;
    function openFriendMultiDeleteConfirm() {
      if (!snsSelMode) return;
      var ids = Object.keys(snsSelIds).filter(function (k) { return snsSelIds[k]; });
      if (!ids.length || !snsSelCount()) { toast(t1('삭제할 친구를 먼저 선택해 주세요')); return; }
      frMultiDelIds = ids;
      var sh = $('#sheetFriendMultiDel');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetFriendMultiDel'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.setAttribute('aria-label', t1('연락처 선택 삭제 확인'));
        sh.innerHTML = '<div class="sheet-card" style="max-width:min(400px,100%)">' +
          '<h2>🗑️ ' + esc(t1('선택 삭제')) + '</h2>' +
          '<p class="sheet-sub" id="fmdMsg"></p>' +
          '<div class="fd-who" id="fmdWho"></div>' +
          '<p class="fd-note">' + esc(t1('선택한 친구를 연락처에서 한꺼번에 지웁니다. 1:1 대화 기록은 그대로 남습니다.')) + '</p>' +
          '<div class="sheet-btns">' +
            '<button type="button" class="ghost" id="fmdCancel">' + esc(t1('취소')) + '</button>' +
            '<button type="button" class="danger" id="fmdOk">🗑️ ' + esc(t1('삭제')) + '</button>' +
          '</div>' +
          '</div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) { sh.hidden = true; frMultiDelIds = null; } });
        $('#fmdCancel').addEventListener('click', function () { sh.hidden = true; frMultiDelIds = null; });
        $('#fmdOk').addEventListener('click', function () {
          var list = frMultiDelIds;
          sh.hidden = true;
          frMultiDelIds = null;
          if (list && list.length) snsFriendsMultiDelete(list);
        });
      }
      var targets = snsMembers.filter(function (m) { return ids.indexOf(String(m.id)) >= 0; });
      var names = targets.map(function (m) { return (m.flag || '👤') + ' ' + (m.name || t1('친구')); });
      if ($('#fmdMsg')) $('#fmdMsg').textContent = t1('{n}명의 연락처를 삭제할까요?', { n: targets.length });
      if ($('#fmdWho')) {
        $('#fmdWho').innerHTML = names.slice(0, 6).map(function (s) { return '<span class="fmd-chip">' + esc(s) + '</span>'; }).join('') +
          (names.length > 6 ? '<span class="fmd-chip more">+' + (names.length - 6) + '</span>' : '');
      }
      sh.hidden = false;
      try { if (L18) L18.apply(sh); } catch (eL) { }
    }

    function snsFriendsMultiDelete(ids) {
      ids = (ids || []).map(String);
      if (!ids.length) return;
      var targets = snsMembers.filter(function (m) { return m && ids.indexOf(String(m.id)) >= 0; });
      if (!targets.length) { snsSelExit(); return; }
      var serverIds = [];
      targets.forEach(function (m) {
        var wasId = String(m.id);
        /* ① 삭제 기록(tombstone) — 서버 공개 회원 목록이 다시 와도 되살아나지 않게 */
        try { snsMarkRemoved(m); } catch (eM) { }
        if (ACCT && Array.isArray(ACCT.friends)) {
          ACCT.friends = ACCT.friends.filter(function (f) { return !f || String(f.id) !== wasId; });
        }
        if (ACCT && ACCT.id && wasId.indexOf('loc-') !== 0 && wasId.indexOf('me-') !== 0) serverIds.push(wasId);
      });
      /* ② 이 기기에서 즉시 제거 */
      snsMembers = snsMembers.filter(function (m) { return m && ids.indexOf(String(m.id)) < 0; });
      snsMembersSave();
      if (ACCT && Array.isArray(ACCT.friends)) acctSave();
      snsSelExit();
      try { renderMembersBar(); renderSns(); } catch (eR) { }
      try { acctPaint(); } catch (eA) { }
      toast('🗑️ ' + t1('{n}명을 연락처에서 삭제했습니다', { n: targets.length }));
      /* ③ 서버에도 unfriend — 서버 회원 목록은 읽고-고쳐-쓰는 방식이라 동시에 보내면
            늦게 쓴 쪽이 다른 삭제를 덮어씁니다. 그래서 앞 요청 응답을 받은 뒤 다음 요청을 보내
            선택한 친구가 하나도 빠짐없이 지워지게 순서대로 호출합니다.
            (서버가 안 닿거나 오프라인이어도 이 기기 삭제는 그대로 유지) */
      if (serverIds.length) {
        var pChain = Promise.resolve();
        serverIds.forEach(function (fid) {
          pChain = pChain.then(function () {
            return sharePost('/ai/sns/members', { action: 'unfriend', id: ACCT.id, friendId: fid }).then(function (j) {
              if (j && j.ok) {
                if (Array.isArray(j.friends)) { ACCT.friends = j.friends; acctSave(); }
                if (j.members) shareMergeMembers(j.members);
              }
              return new Promise(function (res) { setTimeout(res, 150); });
            }).catch(function () { });
          });
        });
        pChain.then(function () {
          try { renderMembersBar(); } catch (eR2) { }
          try { acctPaint(); } catch (eA2) { }
        });
      }
    }

'''
app = app[:i] + NEW_BLOCK + app[j:]

# ── 2) 탭 전환 시 선택 모드 해제 ─────────────────────────────────────────
app = rep(app,
    "    function snsShowTab(tab) {\n      snsTabCur = (tab === 'rooms' || tab === 'calllog') ? tab : 'friends';",
    "    function snsShowTab(tab) {\n      if (snsSelMode) { try { snsSelExit(); } catch (eSel0) { } }\n      snsTabCur = (tab === 'rooms' || tab === 'calllog') ? tab : 'friends';")

app = rep(app,
    "    function switchMode(mode) {\n      $$('#modeTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });",
    "    function switchMode(mode) {\n      if (mode !== 'sns' && snsSelMode) { try { snsSelExit(); } catch (eSel1) { } }\n      $$('#modeTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });")

# ── 3) 선택 바 버튼 바인딩 ───────────────────────────────────────────────
old = "    if ($('#snsFriendSearch')) $('#snsFriendSearch').addEventListener('input', function () { renderFriendList(); });\n"
new = old + r"""    /* 2026-12-16 — ☑️ 선택 모드 바 [전체 선택] [🗑️ 선택 삭제(N)] [취소] */
    if ($('#flSelAll')) $('#flSelAll').addEventListener('click', function () { try { snsSelToggleAll(); } catch (eSA) { } });
    if ($('#flSelDel')) $('#flSelDel').addEventListener('click', function () { try { openFriendMultiDeleteConfirm(); } catch (eSD) { } });
    if ($('#flSelCancel')) $('#flSelCancel').addEventListener('click', function () { try { snsSelExit(); } catch (eSC) { } });
"""
app = rep(app, old, new)

wr('app.js', app)
print('app.js patched OK (%d bytes)' % len(app))

# ───────────────────────── app.css ─────────────────────────
css = rd('app.css')
css += r'''

/* ══════════════════════════════════════════════════════════════════════
   2026-12-16 — ☑️ 친구 목록 길게 누르기(롱프레스) 다중 선택 · 선택 삭제
     · 선택 바(전체 선택 · N명 선택 · 🗑️ 선택 삭제(N) · 취소) · 왼쪽 체크박스
   ══════════════════════════════════════════════════════════════════════ */
#snsPaneFriends .fl-row{-webkit-user-select:none;-moz-user-select:none;user-select:none;-webkit-touch-callout:none}
#snsPaneFriends .sns-fsearch input{-webkit-user-select:text;-moz-user-select:text;user-select:text}
.fl-toolbar[hidden]{display:none!important}
.fl-selbar{flex:0 0 auto;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;padding:0 12px 7px}
.fl-selbar[hidden]{display:none!important}
.fl-selbar button{height:38px;border-radius:12px;cursor:pointer;font-size:12.5px;font-weight:900;white-space:nowrap;font-family:inherit;padding:0 12px}
.fl-sel-all{border:1.5px solid #bfe3d3;background:#fff;color:#0b4a38}
.fl-sel-all:hover{background:#f1f8f4}
.fl-sel-count{display:inline-flex;align-items:center;height:38px;padding:0 10px;border-radius:12px;background:#eaf6f0;color:#0b4a38;
  font-size:12.5px;font-weight:900;white-space:nowrap;border:1px solid #d7efe3}
.fl-sel-del{border:0;background:#dc2626;color:#fff;box-shadow:0 8px 16px -12px rgba(220,38,38,.9)}
.fl-sel-del:hover{background:#b91c1c}
.fl-sel-del:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
.fl-sel-cancel{border:1.5px solid #cbd8d1;background:#fff;color:#334155}
.fl-sel-cancel:hover{background:#f5f7f8}

#snsPaneFriends .fl-row.sel{cursor:pointer}
#snsPaneFriends .fl-row.sel .fl-who{cursor:pointer}
.fl-check{flex:0 0 auto;width:24px;height:24px;border-radius:8px;border:2px solid #b6c6c0;background:#fff;color:#fff;
  display:inline-grid;place-items:center;font-size:15px;font-weight:900;line-height:1;box-sizing:border-box;transition:.12s}
.fl-check.on{background:#0f6b4f;border-color:#0f6b4f;color:#fff}
#snsPaneFriends .fl-row.picked{background:#eefaf4;border-color:#0f6b4f}
#snsPaneFriends .fl-row.picked .fl-txt b{color:#0b3d2c}
#snsPaneFriends .fl-row.sel:focus-visible{outline:2px solid #0f6b4f;outline-offset:2px;border-radius:14px}

#sheetFriendMultiDel .fd-who{flex-wrap:wrap;gap:6px}
#sheetFriendMultiDel .fmd-chip{display:inline-flex;align-items:center;max-width:100%;padding:3px 9px;border-radius:99px;background:#fff;
  border:1px solid #fecaca;font-size:12px;font-weight:800;color:#7f1d1d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#sheetFriendMultiDel .fmd-chip.more{background:#fee2e2}
#sheetFriendMultiDel .fd-note{margin:0;font-size:12px;font-weight:700;line-height:1.55;color:#475569}
#sheetFriendMultiDel .sheet-btns{margin-top:16px}
#sheetFriendMultiDel .sheet-btns .ghost{flex:1 1 0;height:44px;border-radius:13px;font-size:13.5px;font-weight:900}
#sheetFriendMultiDel .sheet-btns .danger{flex:1 1 0;height:44px;border-radius:13px;border:0;background:#dc2626;color:#fff;
  font-size:13.5px;font-weight:900;cursor:pointer;font-family:inherit}
#sheetFriendMultiDel .sheet-btns .danger:hover{background:#b91c1c}
#sheetFriendMultiDel .sheet-sub{font-size:14px;font-weight:900;color:#111;margin:0 0 10px}

@media (max-width:560px){
  .fl-selbar{padding:0 8px 6px;gap:5px}
  .fl-selbar button,.fl-sel-count{height:36px;padding:0 9px;font-size:11.5px;border-radius:10px}
  .fl-check{width:22px;height:22px;border-radius:7px;font-size:14px}
  #snsPaneFriends .fl-row.sel{gap:8px}
}
body[data-sns-theme="dark"] .fl-sel-all{background:#122c25!important;border-color:rgba(255,255,255,.18)!important;color:#e2e8f0!important}
body[data-sns-theme="dark"] .fl-sel-count{background:#16332b!important;color:#a7f3d0!important;border-color:rgba(255,255,255,.18)!important}
body[data-sns-theme="dark"] .fl-sel-cancel{background:#122c25!important;border-color:rgba(255,255,255,.18)!important;color:#e2e8f0!important}
body[data-sns-theme="dark"] .fl-check{background:#122c25!important;border-color:rgba(255,255,255,.35)!important}
body[data-sns-theme="dark"] .fl-check.on{background:#10b981!important;border-color:#10b981!important;color:#052e16!important}
body[data-sns-theme="dark"] #snsPaneFriends .fl-row.picked{background:#173a30!important;border-color:#10b981!important}
'''
wr('app.css', css)
print('app.css patched OK (%d bytes)' % len(css))

# ───────────────────────── index.html ─────────────────────────
html = rd('index.html')
old = '''        <div class="sns-fsearch">
          <input id="snsFriendSearch" type="search" autocomplete="off" enterkeyhint="search"
                 placeholder="🔍 이름 · 전화번호로 찾기" data-ph-short="🔍 이름·번호로 찾기" aria-label="이름 · 전화번호로 찾기">
        </div>
        <!-- 2026-12-16 — 친구가 있어도 목록 위에서 바로 추가 -->
        <div class="fl-toolbar">'''
new = '''        <div class="sns-fsearch">
          <input id="snsFriendSearch" type="search" autocomplete="off" enterkeyhint="search"
                 placeholder="🔍 이름 · 전화번호로 찾기" data-ph-short="🔍 이름·번호로 찾기" aria-label="이름 · 전화번호로 찾기">
        </div>
        <!-- 2026-12-16 — ☑️ 길게 누르기 선택 모드 바 (전체 선택 · N명 선택 · 🗑️ 선택 삭제(N) · 취소) -->
        <div class="fl-selbar" id="flSelBar" hidden>
          <button type="button" class="fl-sel-all" id="flSelAll">전체 선택</button>
          <span class="fl-sel-count" id="flSelCount">0명 선택</span>
          <button type="button" class="fl-sel-del" id="flSelDel" disabled>🗑️ 선택 삭제(0)</button>
          <button type="button" class="fl-sel-cancel" id="flSelCancel">취소</button>
        </div>
        <!-- 2026-12-16 — 친구가 있어도 목록 위에서 바로 추가 -->
        <div class="fl-toolbar">'''
html = rep(html, old, new)
html = html.replace('20261216crud1', '20261216multi1')
wr('index.html', html)
print('index.html patched OK')

# ───────────────────────── sw.js ─────────────────────────
sw = rd('sw.js')
sw = sw.replace('(v147-crud1)', '(v148-multi1)')
sw = sw.replace("const VERSION = 'llano-ai-v147-crud1';", "const VERSION = 'llano-ai-v148-multi1';")
sw = sw.replace('20261216crud1', '20261216multi1')
wr('sw.js', sw)
print('sw.js patched OK')
