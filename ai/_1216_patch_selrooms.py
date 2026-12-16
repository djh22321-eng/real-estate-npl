#!/usr/bin/env python3
"""2026-12-16 (#76768) — 대화방·통화 기록에도 '길게 누르기 다중 선택 & 선택 삭제' 적용.
+ 착신벨 30초 중복 차단 버그 수정(같은 사람이 30초 안에 다시 걸면 벨이 안 울리던 문제)
+ 서비스워커/버전 v149-sel2 올리기.
"""
import re, sys, pathlib

R = pathlib.Path('/workspace/work/llano-repo/ai')
app = (R / 'app.js').read_text()
css = (R / 'app.css').read_text()
idx = (R / 'index.html').read_text()
sw = (R / 'sw.js').read_text()
n = 0


def sub(old, new, label, src=None, count=1):
    global app, css, idx, sw, n
    text = {'app': app, 'css': css, 'idx': idx, 'sw': sw}[src or 'app']
    if old not in text:
        print('!! NOT FOUND:', label); sys.exit(1)
    text = text.replace(old, new, count)
    if src in (None, 'app'): app = text
    if src == 'css': css = text
    if src == 'idx': idx = text
    if src == 'sw': sw = text
    n += 1
    print('  ✓', label)


# ── 1) 착신벨 중복 차단 버그: 보낸 사람만으로 30초 막던 것을 '벨 한 건' 기준으로 ──
old_ring = """        ((r && r.signals) || []).forEach(function (sig) {
          if (!sig || sig.k !== 'ring') return;
          if (sig.f && RING.seen[sig.f] && (Date.now() - RING.seen[sig.f]) < 30000) return;
          if (sig.f) RING.seen[sig.f] = Date.now();
          ringIn(sig.d || {}, sig.f);
        });"""
new_ring = """        ((r && r.signals) || []).forEach(function (sig) {
          if (!sig || sig.k !== 'ring') return;
          /* 2026-12-16 (#76768) — 같은 사람이 30초 안에 다시 걸면 벨이 안 울리던 문제.
             중복 차단 기준을 '보낸 사람'이 아니라 '벨 한 건(보낸이+시각+방)'으로 바꿉니다.
             (서버가 방 사서함·정규 사서함 두 곳에 같은 벨을 넣어도 한 번만 울립니다) */
          var rk = String(sig.f || '') + '|' + String(sig.ts || '') + '|' + String((sig.d && sig.d.rm) || '');
          if (RING.seen[rk] && (Date.now() - RING.seen[rk]) < 60000) return;
          RING.seen[rk] = Date.now();
          /* 오래된 기록 정리 — 메모리 누수 방지 */
          Object.keys(RING.seen).forEach(function (k) { if (Date.now() - RING.seen[k] > 120000) delete RING.seen[k]; });
          ringIn(sig.d || {}, sig.f);
        });"""
sub(old_ring, new_ring, '착신벨 중복 차단 기준 수정')

# ── 2) 대화방/통화기록 다중 선택 블록 (snsPaintRooms 앞에 삽입) ──
anchor = """    function snsPaintRooms() {"""
block = r"""    /* ══════════════════════════════════════════════════════════════════════
       ☑️ 대화방 · 🕒 통화 기록 — 길게 누르기(480ms)·우클릭 다중 선택 + 선택 삭제 (2026-12-16 · #76768)
         · 친구 목록과 같은 방식·같은 디자인: 왼쪽 체크박스 · 전체 선택/N개 선택/🗑️ 선택 삭제(N)/취소
         · 대화방 삭제는 삭제 기록(tombstone)을 남겨 서버 동기화로 되살아나지 않게 합니다.
         · 통화 기록 삭제는 이 기기의 llano.calllog.v1 에서 정확히 그 항목만 지웁니다.
       ══════════════════════════════════════════════════════════════════════ */
    var RM_SEL = { on: false, ids: {} };
    var CL_SEL = { on: false, ids: {} };
    var ROOMS_DEL_LS = 'llano.sns.rooms.del.v1';
    var ROOMS_DEL = [];
    try { var rd0 = JSON.parse(localStorage.getItem(ROOMS_DEL_LS) || '[]'); if (Array.isArray(rd0)) ROOMS_DEL = rd0.map(String); } catch (eRD) { ROOMS_DEL = []; }
    function roomDelMark(id) {
      id = String(id || '');
      if (!id) return;
      if (ROOMS_DEL.indexOf(id) < 0) ROOMS_DEL.push(id);
      if (ROOMS_DEL.length > 300) ROOMS_DEL = ROOMS_DEL.slice(-300);
      try { localStorage.setItem(ROOMS_DEL_LS, JSON.stringify(ROOMS_DEL)); } catch (eRM) { }
    }
    function roomIsDeleted(id) { return ROOMS_DEL.indexOf(String(id || '')) >= 0; }
    try { snsRooms = snsRooms.filter(function (r) { return r && r.id && !roomIsDeleted(r.id); }); } catch (eRDF) { }

    /* 선택 모드에서 목록 행 클릭(1:1 톡 열기·재통화)이 겹치지 않게 막는 공통 가드 */
    function lpBlockedAny() {
      if (snsSelMode || RM_SEL.on || CL_SEL.on) return true;
      if (snsLpEat) { snsLpEat = false; return true; }
      return false;
    }
    /* 친구 목록과 같은 480ms 길게 누르기 (터치·마우스·우클릭) */
    function attachSelLongPress(row, fire) {
      var timer = null, sx = 0, sy = 0;
      function cancel() { if (timer) { clearTimeout(timer); timer = null; } }
      function go() {
        timer = null;
        snsLpGuardArm();
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (eV) { }
        fire();
      }
      row.addEventListener('touchstart', function (e) {
        if (e.touches && e.touches.length > 1) { cancel(); return; }
        var t = (e.touches && e.touches[0]) || e;
        sx = t.clientX; sy = t.clientY;
        cancel(); timer = setTimeout(go, FR_LP_MS);
      }, { passive: true });
      row.addEventListener('touchmove', function (e) {
        if (!timer) return;
        var t = (e.touches && e.touches[0]) || e;
        if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) cancel();
      }, { passive: true });
      row.addEventListener('touchend', function () { snsLpTouchAt = Date.now(); cancel(); }, { passive: true });
      row.addEventListener('touchcancel', cancel, { passive: true });
      row.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        if (Date.now() - snsLpTouchAt < 900) return;
        sx = e.clientX; sy = e.clientY;
        cancel(); timer = setTimeout(go, FR_LP_MS);
      });
      row.addEventListener('mousemove', function (e) {
        if (!timer) return;
        if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel();
      });
      row.addEventListener('mouseup', cancel);
      row.addEventListener('mouseleave', cancel);
      row.addEventListener('contextmenu', function (e) { e.preventDefault(); cancel(); go(); });
    }
    function selCheckHtml(picked) {
      return '<span class="fl-check' + (picked ? ' on' : '') + '" aria-hidden="true">' + (picked ? '✓' : '') + '</span>';
    }

    /* ── 대화방 선택 모드 ─────────────────────────────────────────── */
    function rmSelCount() { return Object.keys(RM_SEL.ids).length; }
    function rmSelAllOn() {
      var ids = snsRooms.map(function (r) { return String(r.id); });
      return ids.length > 0 && ids.every(function (id) { return !!RM_SEL.ids[id]; });
    }
    function rmSelSyncBar() {
      var pane = $('#snsPaneRooms'); if (!pane) return;
      var bar = $('#rmSelBar');
      pane.classList.toggle('sel-mode', !!RM_SEL.on);
      if (bar) bar.hidden = !RM_SEL.on;
      if (!RM_SEL.on) return;
      var c = rmSelCount();
      if ($('#rmSelAll')) $('#rmSelAll').textContent = rmSelAllOn() ? t1('전체 해제') : t1('전체 선택');
      if ($('#rmSelCount')) $('#rmSelCount').textContent = t1('{n}개 선택', { n: c });
      if ($('#rmSelDel')) { $('#rmSelDel').textContent = '🗑️ ' + t1('선택 삭제') + '(' + c + ')'; $('#rmSelDel').disabled = (c === 0); }
      if ($('#rmSelCancel')) $('#rmSelCancel').textContent = t1('취소');
    }
    function rmSelEnter(id) {
      RM_SEL.on = true; RM_SEL.ids = {};
      if (id) RM_SEL.ids[String(id)] = true;
      rmSelSyncBar(); snsPaintRooms();
    }
    function rmSelExit() {
      RM_SEL.on = false; RM_SEL.ids = {};
      rmSelSyncBar(); snsPaintRooms();
    }
    function rmSelToggle(id) {
      if (!RM_SEL.on) return;
      id = String(id);
      if (RM_SEL.ids[id]) delete RM_SEL.ids[id]; else RM_SEL.ids[id] = true;
      rmSelSyncBar(); snsPaintRooms();
    }
    function rmSelToggleAll() {
      if (!RM_SEL.on) return;
      var all = rmSelAllOn();
      snsRooms.forEach(function (r) {
        var k = String(r.id);
        if (all) delete RM_SEL.ids[k]; else RM_SEL.ids[k] = true;
      });
      rmSelSyncBar(); snsPaintRooms();
    }
    function rmSelDelete() {
      var ids = Object.keys(RM_SEL.ids);
      if (!ids.length) return;
      var n0 = ids.length;
      ids.forEach(function (id) {
        roomDelMark(id);
        try { if (ACT_ROOM && typeof ACT_ROOM === 'object') { } } catch (e0) { }
      });
      snsRooms = snsRooms.filter(function (r) { return ids.indexOf(String(r.id)) < 0; });
      RM_SEL.on = false; RM_SEL.ids = {};
      if (!snsRooms.some(function (r) { return r.id === activeRoomId; })) {
        activeRoomId = snsRooms.length ? snsRooms[0].id : '';
        snsChatOpen = false;
      }
      try { saveSns(); } catch (e1) { }
      rmSelSyncBar(); snsPaintRooms();
      try { if (snsTabCur !== 'rooms') { } } catch (e2) { }
      try { renderSns(); } catch (e3) { }
      toast(t1('대화방 {n}개를 삭제했습니다', { n: n0 }));
    }
    /* ── 통화 기록 선택 모드 ─────────────────────────────────────── */
    function clSelCount() { return Object.keys(CL_SEL.ids).length; }
    function clSelAllOn() {
      return CALLLOG.length > 0 && CALLLOG.every(function (r) { return !!CL_SEL.ids[String(r.id)]; });
    }
    function clSelSyncBar() {
      var pane = $('#snsPaneCallLog'); if (!pane) return;
      var bar = $('#clSelBar'), head = pane.querySelector('.cl-head');
      pane.classList.toggle('sel-mode', !!CL_SEL.on);
      if (bar) bar.hidden = !CL_SEL.on;
      if (head) head.hidden = !!CL_SEL.on;
      if (!CL_SEL.on) return;
      var c = clSelCount();
      if ($('#clSelAll')) $('#clSelAll').textContent = clSelAllOn() ? t1('전체 해제') : t1('전체 선택');
      if ($('#clSelCount')) $('#clSelCount').textContent = t1('{n}건 선택', { n: c });
      if ($('#clSelDel')) { $('#clSelDel').textContent = '🗑️ ' + t1('선택 삭제') + '(' + c + ')'; $('#clSelDel').disabled = (c === 0); }
      if ($('#clSelCancel')) $('#clSelCancel').textContent = t1('취소');
    }
    function clSelEnter(id) {
      CL_SEL.on = true; CL_SEL.ids = {};
      if (id) CL_SEL.ids[String(id)] = true;
      clSelSyncBar(); paintCallLog();
    }
    function clSelExit() {
      CL_SEL.on = false; CL_SEL.ids = {};
      clSelSyncBar(); paintCallLog();
    }
    function clSelToggle(id) {
      if (!CL_SEL.on) return;
      id = String(id);
      if (CL_SEL.ids[id]) delete CL_SEL.ids[id]; else CL_SEL.ids[id] = true;
      clSelSyncBar(); paintCallLog();
    }
    function clSelToggleAll() {
      if (!CL_SEL.on) return;
      var all = clSelAllOn();
      CALLLOG.forEach(function (r) {
        var k = String(r.id);
        if (all) delete CL_SEL.ids[k]; else CL_SEL.ids[k] = true;
      });
      clSelSyncBar(); paintCallLog();
    }
    function clSelDelete() {
      var ids = Object.keys(CL_SEL.ids);
      if (!ids.length) return;
      var n0 = ids.length;
      CALLLOG = CALLLOG.filter(function (r) { return ids.indexOf(String(r.id)) < 0; });
      CL_SEL.on = false; CL_SEL.ids = {};
      try { callLogSave(); } catch (e0) { }
      clSelSyncBar(); paintCallLog();
      toast(t1('통화 기록 {n}건을 삭제했습니다', { n: n0 }));
    }
    /* ── 선택 삭제 확인 시트 (친구 삭제 시트와 같은 모양) ───────────── */
    var SELDEL = { kind: '', text: '' };
    function openSelDeleteSheet(kind) {
      var cnt = kind === 'rooms' ? rmSelCount() : clSelCount();
      if (!cnt) return;
      SELDEL.kind = kind;
      var sh = $('#sheetSelDel');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetSelDel'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.innerHTML = '<div class="sheet-card" style="max-width:min(400px,100%)">' +
          '<h2 id="sdTitle">🗑️ ' + esc(t1('선택 삭제')) + '</h2>' +
          '<p class="sheet-sub" id="sdSub">—</p>' +
          '<p class="fd-note" id="sdNote">—</p>' +
          '<div class="sheet-btns">' +
          '<button type="button" class="ghost" id="sdCancel">' + esc(t1('취소')) + '</button>' +
          '<button type="button" class="danger" id="sdOk">🗑️ ' + esc(t1('삭제')) + '</button>' +
          '</div></div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
        var cb = $('#sdCancel'); if (cb) cb.addEventListener('click', function () { sh.hidden = true; });
        var ok = $('#sdOk'); if (ok) ok.addEventListener('click', function () {
          sh.hidden = true;
          if (SELDEL.kind === 'rooms') rmSelDelete();
          else if (SELDEL.kind === 'calllog') clSelDelete();
        });
      }
      if ($('#sdTitle')) $('#sdTitle').textContent = '🗑️ ' + (kind === 'rooms' ? t1('대화방 삭제') : t1('통화 기록 삭제'));
      if ($('#sdSub')) $('#sdSub').textContent = kind === 'rooms'
        ? t1('선택한 대화방 {n}개를 목록에서 삭제할까요?', { n: cnt })
        : t1('선택한 통화 기록 {n}건을 삭제할까요?', { n: cnt });
      if ($('#sdNote')) $('#sdNote').textContent = kind === 'rooms'
        ? t1('삭제하면 대화방 목록에서 사라지고 새로고침해도 다시 생기지 않습니다. 친구(연락처)는 그대로 남습니다.')
        : t1('삭제한 통화 기록은 되돌릴 수 없습니다. 이 기기의 기록에서만 지워집니다.');
      sh.hidden = false;
      try { if (L18) L18.apply(sh); } catch (eL) { }
    }
    try {
      if ($('#rmSelAll')) $('#rmSelAll').addEventListener('click', rmSelToggleAll);
      if ($('#rmSelDel')) $('#rmSelDel').addEventListener('click', function () { openSelDeleteSheet('rooms'); });
      if ($('#rmSelCancel')) $('#rmSelCancel').addEventListener('click', function () { rmSelExit(); });
      if ($('#clSelAll')) $('#clSelAll').addEventListener('click', clSelToggleAll);
      if ($('#clSelDel')) $('#clSelDel').addEventListener('click', function () { openSelDeleteSheet('calllog'); });
      if ($('#clSelCancel')) $('#clSelCancel').addEventListener('click', function () { clSelExit(); });
    } catch (eWire) { }

    function snsPaintRooms() {"""
sub(anchor, block, '대화방·통화기록 선택 블록 삽입')

# ── 3) snsPaintRooms 렌더링: 선택 모드 체크박스 + 삭제된 방 제외 + 빈 목록 안내 ──
old_paint = """    function snsPaintRooms() {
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
    }"""
new_paint = """    function snsPaintRooms() {
      var listEl = $('#snsRoomList');
      if (!listEl) return;
      listEl.innerHTML = '';
      /* 선택 모드 — 목록에서 이미 사라진 방은 선택에서도 뺍니다 */
      if (RM_SEL.on) {
        Object.keys(RM_SEL.ids).forEach(function (k) {
          if (!snsRooms.some(function (r) { return String(r.id) === k; })) delete RM_SEL.ids[k];
        });
      }
      if (!snsRooms.length) {
        var emR = el('div', 'fl-empty');
        emR.innerHTML = '<div class="fl-empty-ic" aria-hidden="true">💬</div>' +
          '<b>' + esc(t1('대화방이 없습니다')) + '</b>' +
          '<span>' + esc(t1('아래 [+ 새 친구방]으로 새 대화방을 열 수 있습니다.')) + '</span>';
        listEl.appendChild(emR);
        return;
      }
      snsRooms.forEach(function (r) {
        var msgs = r.msgs || [];
        var last = msgs.length ? msgs[msgs.length - 1] : null;
        var prev = last ? ((last.me ? t1('나') + ': ' : '') + String(last.text || (last.img ? t1('📷 사진') : ''))) : t1(r.sub || '');
        if (prev.length > 46) prev = prev.slice(0, 46) + '…';
        var rid = String(r.id);
        var picked = RM_SEL.on && !!RM_SEL.ids[rid];
        var row = el('button', 'sns-room-row' + (r.id === activeRoomId ? ' on' : '') +
          (RM_SEL.on ? ' sel' : '') + (picked ? ' picked' : ''));
        row.type = 'button';
        row.title = r.title;
        row.innerHTML =
          (RM_SEL.on ? selCheckHtml(picked) : '') +
          '<span class="rr-ava" aria-hidden="true">' + esc(snsRoomEmoji(r.title)) + '</span>' +
          '<span class="rr-txt"><b>' + esc(snsRoomName(r.title)) + '</b><i>' + esc(prev) + '</i></span>' +
          '<span class="rr-meta">' + esc(last ? (last.at || '') : '') + '</span>';
        if (RM_SEL.on) {
          row.setAttribute('role', 'checkbox');
          row.setAttribute('aria-checked', picked ? 'true' : 'false');
          row.addEventListener('click', function () { rmSelToggle(rid); });
        } else {
          row.addEventListener('click', function () { if (lpBlockedAny()) return; snsOpenChat(r.id, false); });
        }
        attachSelLongPress(row, function () { if (!RM_SEL.on) rmSelEnter(rid); });
        listEl.appendChild(row);
      });
      rmSelSyncBar();
    }"""
sub(old_paint, new_paint, '대화방 목록 렌더링(선택 모드)')

# ── 4) paintCallLog 렌더링: 선택 모드 체크박스 + 클릭 가드 ──
old_cl = """      CALLLOG.forEach(function (r) {
        var row = el('div', 'cl-row');
        var main = el('button', 'cl-main');
        main.type = 'button'; main.title = t1('눌러서 다시 걸기');"""
new_cl = """      if (CL_SEL.on) {
        Object.keys(CL_SEL.ids).forEach(function (k) {
          if (!CALLLOG.some(function (r) { return String(r.id) === k; })) delete CL_SEL.ids[k];
        });
      }
      CALLLOG.forEach(function (r) {
        var rid = String(r.id);
        var picked = CL_SEL.on && !!CL_SEL.ids[rid];
        var row = el('div', 'cl-row' + (CL_SEL.on ? ' sel' : '') + (picked ? ' picked' : ''));
        if (CL_SEL.on) row.appendChild(el('span', 'fl-check' + (picked ? ' on' : ''), picked ? '✓' : ''));
        var main = el('button', 'cl-main');
        main.type = 'button'; main.title = t1('눌러서 다시 걸기');"""
sub(old_cl, new_cl, '통화기록 렌더링(선택 모드 머리)')

old_cl2 = """        main.appendChild(ic); main.appendChild(txt);
        main.addEventListener('click', function () { callLogRedial(r); });"""
new_cl2 = """        main.appendChild(ic); main.appendChild(txt);
        if (CL_SEL.on) {
          main.addEventListener('click', function (ev) { ev.stopPropagation(); clSelToggle(rid); });
        } else {
          main.addEventListener('click', function () { if (lpBlockedAny()) return; callLogRedial(r); });
        }"""
sub(old_cl2, new_cl2, '통화기록 다시걸기 클릭 가드')

old_cl3 = """        var mem = callLogMember(r);
        if (mem) {
          var talk = el('button', 'cl-talk', '💬');
          talk.type = 'button'; talk.title = t1('대화방 열기');
          talk.addEventListener('click', function (ev) { ev.stopPropagation(); try { switchMode('sns'); openMemberDm(mem, true); } catch (e) { } });
          row.appendChild(talk);
        }
        box.appendChild(row);
      });
    }"""
new_cl3 = """        var mem = callLogMember(r);
        if (mem && !CL_SEL.on) {
          var talk = el('button', 'cl-talk', '💬');
          talk.type = 'button'; talk.title = t1('대화방 열기');
          talk.addEventListener('click', function (ev) { ev.stopPropagation(); try { switchMode('sns'); openMemberDm(mem, true); } catch (e) { } });
          row.appendChild(talk);
        }
        if (CL_SEL.on) {
          row.setAttribute('role', 'checkbox');
          row.setAttribute('aria-checked', picked ? 'true' : 'false');
          row.addEventListener('click', function () { clSelToggle(rid); });
        }
        attachSelLongPress(row, function () { if (!CL_SEL.on) clSelEnter(rid); });
        box.appendChild(row);
      });
      clSelSyncBar();
    }"""
sub(old_cl3, new_cl3, '통화기록 행 클릭/롱프레스')

# ── 5) 빈 대화방일 때 activeRoomId 안전 처리 ──
sub("    var activeRoomId = snsRooms[0].id;",
    "    var activeRoomId = snsRooms.length ? snsRooms[0].id : '';   /* 2026-12-16 — 대화방을 모두 지운 경우 대비 */",
    'activeRoomId 빈 목록 안전 처리')

# ── 6) 서버 방 동기화에서 '삭제한 방' 되살아나지 않게 ──
sub("""        var id = String(sr.id || '');
        if (!id || isTestRoomId(id)) return;
        var cur = snsRooms.filter(function (r) { return r.id === id; })[0];""",
    """        var id = String(sr.id || '');
        if (!id || isTestRoomId(id)) return;
        if (roomIsDeleted(id)) return;   /* 2026-12-16 — 사용자가 지운 대화방은 서버 목록에서 다시 가져오지 않습니다 */
        var cur = snsRooms.filter(function (r) { return r.id === id; })[0];""",
    'shareMergeRooms 삭제 방 제외')

sub("""      list.forEach(function (r, i) { if (r && r.id && !isTestRoomId(r.id)) { ids[String(r.id)] = true; order[String(r.id)] = i; } });""",
    """      list.forEach(function (r, i) { if (r && r.id && !isTestRoomId(r.id) && !roomIsDeleted(r.id)) { ids[String(r.id)] = true; order[String(r.id)] = i; } });""",
    'shareSyncRooms 삭제 방 제외')

sub("""      list.forEach(function (sr) {
        var id = String((sr && sr.id) || '');
        if (!id || snsRooms.some(function (r) { return r.id === id; })) return;
        snsRooms.push({ id: id, title: sr.title || ('💬 ' + id), sub: sr.sub || '서버 공용 대화방', msgs: [] });
      });""",
    """      list.forEach(function (sr) {
        var id = String((sr && sr.id) || '');
        if (!id || snsRooms.some(function (r) { return r.id === id; })) return;
        if (roomIsDeleted(id)) return;   /* 2026-12-16 — 지운 대화방 되살아남 방지 */
        snsRooms.push({ id: id, title: sr.title || ('💬 ' + id), sub: sr.sub || '서버 공용 대화방', msgs: [] });
      });""",
    'shareSyncRooms 재추가 방지')

# ── 7) index.html — 대화방·통화기록 선택 바 + 버전 ──
sub("""      <div class="sns-pane" id="snsPaneRooms" hidden>
        <button type="button" class="sns-welcome" id="snsWelcome" title="글로벌 오픈톡 — 전 세계 친구 초대하기">""",
    """      <div class="sns-pane" id="snsPaneRooms" hidden>
        <!-- 2026-12-16 (#76768) — ☑️ 대화방 길게 누르기 선택 모드 바 -->
        <div class="fl-selbar" id="rmSelBar" hidden>
          <button type="button" class="fl-sel-all" id="rmSelAll">전체 선택</button>
          <span class="fl-sel-count" id="rmSelCount">0개 선택</span>
          <button type="button" class="fl-sel-del" id="rmSelDel" disabled>🗑️ 선택 삭제(0)</button>
          <button type="button" class="fl-sel-cancel" id="rmSelCancel">취소</button>
        </div>
        <button type="button" class="sns-welcome" id="snsWelcome" title="글로벌 오픈톡 — 전 세계 친구 초대하기">""",
    'index.html 대화방 선택 바', 'idx')

sub("""        <div class="cl-list" id="snsCallLogList"></div>""",
    """        <!-- 2026-12-16 (#76768) — ☑️ 통화 기록 길게 누르기 선택 모드 바 -->
        <div class="fl-selbar" id="clSelBar" hidden>
          <button type="button" class="fl-sel-all" id="clSelAll">전체 선택</button>
          <span class="fl-sel-count" id="clSelCount">0건 선택</span>
          <button type="button" class="fl-sel-del" id="clSelDel" disabled>🗑️ 선택 삭제(0)</button>
          <button type="button" class="fl-sel-cancel" id="clSelCancel">취소</button>
        </div>
        <div class="cl-list" id="snsCallLogList"></div>""",
    'index.html 통화기록 선택 바', 'idx')

sub('app.css?v=20261216multi1', 'app.css?v=20261216multi2', 'index.html app.css 버전', 'idx')
sub('app.js?v=20261216multi1', 'app.js?v=20261216multi2', 'index.html app.js 버전', 'idx')

# ── 8) CSS ──
css_add = """
/* ══════════ 2026-12-16 (#76768) — 대화방·통화 기록 길게 누르기 다중 선택 (친구 목록과 같은 모양) ══════════ */
.sns-room-row.sel,.cl-row.sel{cursor:pointer}
.sns-room-row.sel .rr-txt,.sns-room-row.sel .rr-ava{pointer-events:none}
.cl-row.sel .cl-main{pointer-events:none}
.sns-room-row.picked,.cl-row.picked{background:#eefaf4!important;border-color:#0f6b4f!important}
.sns-room-row.picked .rr-txt b{color:#0b3d2c}
.sns-room-row .fl-check,.cl-row .fl-check{margin-right:2px}
#snsPaneRooms.sel-mode #snsWelcome,#snsPaneRooms.sel-mode .sns-room-foot{display:none!important}
#snsPaneCallLog.sel-mode .cl-head{display:none!important}
.sns-room-row:focus-visible,.cl-row:focus-visible{outline:2px solid #0f6b4f;outline-offset:2px}
body[data-sns-theme="dark"] .sns-room-row.picked,body[data-sns-theme="dark"] .cl-row.picked{background:#16332b!important;border-color:#10b981!important}
body[data-sns-theme="dark"] .sns-room-row.picked .rr-txt b{color:#a7f3d0!important}
"""
css = css.rstrip() + '\n' + css_add
n += 1
print('  ✓ CSS 추가')

# ── 9) 서비스워커 버전 ──
sub("const VERSION = 'llano-ai-v148-multi1';", "const VERSION = 'llano-ai-v149-sel2';", 'sw VERSION', 'sw')
sub("'/ai/app.css?v=20261216multi1',", "'/ai/app.css?v=20261216multi2',", 'sw app.css', 'sw')
sub("'/ai/app.js?v=20261216multi1',", "'/ai/app.js?v=20261216multi2',", 'sw app.js', 'sw')
sw = sw.replace('v148-multi1', 'v149-sel2')

(R / 'app.js').write_text(app)
(R / 'app.css').write_text(css)
(R / 'index.html').write_text(idx)
(R / 'sw.js').write_text(sw)
print(f'\n완료: {n}개 치환')
print('app.js', len(app), 'css', len(css), 'index', len(idx), 'sw', len(sw))
