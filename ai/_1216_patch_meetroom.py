#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 (#76996) — 👥 모임방(여러 사람 회의) 구조
   · 화상·전화 진입을 두 갈래로: [📞 1:1 전화] / [👥 모임방]
   · 모임방 = 기존 단체방 목록 + [＋ 모임방 추가](앱 안 이름 입력 시트, prompt 금지)
   · 모임방에서 음성/화상 회의를 시작하면 🌐 자동 동시통역(자동 번역)이 기본 ON
"""
import io

CSS = 'app.css'
JS = 'app.js'
h = io.open('index.html', encoding='utf-8').read()
c = io.open(CSS, encoding='utf-8').read()
j = io.open(JS, encoding='utf-8').read()

assert 'cp2-tabs' not in j, '이미 적용됨'

# ── ① 통화 옵션 패널에 [👥 모임방] 바로가기 ─────────────────────────
old = '''          <div class="call-opt-snd" id="callOptSnd" role="group" aria-label="알림 모드">'''
new = '''          <button type="button" class="call-rooms-btn" id="btnCallRooms" title="여러 사람 모임방 · 새 모임방">👥 모임방 목록 · ＋ 새 모임방</button>
          <div class="call-opt-snd" id="callOptSnd" role="group" aria-label="알림 모드">'''
assert old in h
h = h.replace(old, new, 1)
io.open('index.html', 'w', encoding='utf-8').write(h)

# ── ② CSS ────────────────────────────────────────────────────────
c += r'''

/* ══════════════════════════════════════════════════════════════════════
   👥 2026-12-16 (#76996) — 모임방(여러 사람 회의) · 화상·전화 진입 두 갈래
   ══════════════════════════════════════════════════════════════════════ */
.call-rooms-btn{width:100%;height:32px;border-radius:10px;border:1.5px dashed #bfe3d3;background:#ffffff;
  color:#0b4a38;font-size:12px;font-weight:900}
.call-rooms-btn:active{background:#eaf8f1}
.cp2-tabs{display:flex;gap:6px;padding:2px 0 0}
.cp2-tab{flex:1;height:42px;border-radius:13px;border:2px solid #e2efe8;background:#f7fbf9;
  color:#33475b;font-size:14px;font-weight:900}
.cp2-tab.on{background:#0f6b4f;border-color:#0f6b4f;color:#ffffff;box-shadow:0 8px 18px -12px rgba(15,107,79,.9)}
.cp2-roomsub{display:flex;align-items:center;gap:6px;margin:2px 2px 4px;font-size:11.5px;font-weight:800;color:#5b7268}
.cp2-addroom{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:46px;border-radius:14px;
  border:2px dashed #0f6b4f;background:#eaf8f1;color:#0b4a38;font-size:14.5px;font-weight:900}
.cp2-addroom:active{background:#d9f2e6}
.cp2-newrow{display:flex;align-items:center;gap:6px;padding:6px;border:2px solid #0f6b4f;border-radius:14px;background:#ffffff}
.cp2-newrow[hidden]{display:none!important}
.cp2-newrow input{flex:1;min-width:0;height:38px;border:0;background:transparent;font-size:14.5px;font-weight:800;color:#0c2f22}
.cp2-newrow input:focus{outline:none}
.cp2-newrow button{flex:0 0 auto;height:38px;padding:0 13px;border-radius:11px;font-size:13px;font-weight:900}
.cp2-newrow .n-ok{background:#0f6b4f;color:#ffffff}
.cp2-newrow .n-no{background:#f1f5f9;color:#33475b}
.cp2-row .cp2-ava{flex:0 0 auto;width:36px;height:36px;border-radius:12px;display:grid;place-items:center;
  background:#eaf8f1;color:#0b4a38;font-size:17px}
.cp2-row.room .cp2-who b{font-size:14.5px}
.cp2-badge-auto{flex:0 0 auto;padding:3px 8px;border-radius:99px;background:#e6f7fb;color:#0b6274;
  font-size:10.5px;font-weight:900;white-space:nowrap}

/* ══════════════════════════════════════════════════════════════════════
   🎨 2026-12-16 (#77007) — 통화 종류를 색으로 구분 (아이콘+색만 보고 바로 누르기)
     📞 일반전화 = 초록 #16a34a · 🎙️ 음성통화 = 파랑 #2563eb
     📹 화상통화 = 짙은 청록 #0f766e · 👥 모임방 = 인디고 #4f46e5  (모두 흰 글씨)
   ══════════════════════════════════════════════════════════════════════ */
.cp2c-b{color:#ffffff!important}
.cp2c-b.tel{background:#16a34a!important;border-color:#15803d!important}
.cp2c-b.voice{background:#2563eb!important;border-color:#1d4ed8!important}
.cp2c-b.video{background:#0f766e!important;border-color:#0f5f59!important}
.cp2c-b em{font-style:normal}
.cp2-tab[data-tab="one"]{color:#15803d;border-color:#bbf7d0;background:#f0fdf4}
.cp2-tab[data-tab="room"]{color:#4338ca;border-color:#c7d2fe;background:#eef2ff}
.cp2-tab[data-tab="one"].on{background:#16a34a!important;border-color:#16a34a!important;color:#ffffff!important}
.cp2-tab[data-tab="room"].on{background:#4f46e5!important;border-color:#4f46e5!important;color:#ffffff!important}
.cp2-addroom{background:#eef2ff!important;border-color:#4f46e5!important;color:#4338ca!important}
.cp2-ava{background:#e0e7ff!important;color:#4338ca!important}
.cp2-row.room .cp2-badge-auto{background:#e0f2f1;color:#0f766e}
.call-rooms-btn{background:#eef2ff!important;border-color:#c7d2fe!important;color:#4338ca!important}
/* ⚙️ 통화 옵션 안의 통화 종류 버튼도 같은 색으로 */
.call-opts #btnVoiceCallInCall{background:#2563eb!important;border-color:#2563eb!important;color:#ffffff!important}
.call-opts #btnVideoCallInCall{background:#0f766e!important;border-color:#0f766e!important;color:#ffffff!important}
.call-opts #inlineCopyBtn{background:#4f46e5!important;border-color:#4f46e5!important;color:#ffffff!important}
.cp2-b{color:#ffffff!important;border-width:0!important}
.cp2-b.video{background:#0f766e!important}
.cp2-dial button{background:#16a34a!important;color:#ffffff!important}
'''
io.open(CSS, 'w', encoding='utf-8').write(c)

# ── ③ app.js — callPicker (탭 구조) 전면 교체 ─────────────────────
p_start = j.index('    function callPicker(media) {')
p_end = j.index('    function openFriendList() {')
new_picker = r'''    /* ══════════════════════════════════════════════════════════════════════
       📞 누구에게 전화할까요? — 2026-12-16 (#76954 · #76961 · #76970 · #76985 · #76996)
         두 갈래로만 나눕니다.
          ① [📞 1:1 전화] — 검색창 1개 · ⭐즐겨찾기(위로 고정) · 🕒최근 통화
             · 사람 줄을 누르면 [📞 일반전화] [🎙️ 음성통화] [📹 화상통화] 세 버튼만 크게
          ② [👥 모임방] — 여러 사람 회의. 기존 단체방 목록 + [＋ 모임방 추가](앱 안 이름 입력)
             · 방을 고르면 [🎙️ 음성 회의] [📹 화상 회의] → 🌐 자동 동시통역이 기본 ON
       ══════════════════════════════════════════════════════════════════════ */
    var CALL_FAV_LS = 'llano.call.fav.v1';
    var CALL_PICK_TAB = 'one';
    function callFavRead() {
      try { var a = JSON.parse(localStorage.getItem(CALL_FAV_LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function callFavSave(a) { try { localStorage.setItem(CALL_FAV_LS, JSON.stringify((a || []).slice(0, 40))); } catch (e) { } }
    function callFavKey(m) {
      var ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      return String(m.id || '') || ('ph:' + ph);
    }
    /* 🌐 모임방 회의는 자동 동시통역(자동 번역)이 기본으로 켜집니다 */
    function callAutoTranslateOn() {
      try {
        INTERP.on = true;
        if (typeof interpPaint === 'function') interpPaint();
        if (typeof interpUnlock === 'function') interpUnlock();
        if (typeof interpLiveCheck === 'function') interpLiveCheck();
      } catch (e) { }
      try { if (window.LLANO_INTERP_ON) window.LLANO_INTERP_ON(); } catch (e2) { }
    }
    function callPresetRooms() {
      var out = [];
      try {
        $$('#callPresets button').forEach(function (b) {
          var id = b.getAttribute('data-croom') || '';
          if (id) out.push({ id: id, name: String(b.textContent || '').trim() });
        });
      } catch (e) { }
      return out;
    }
    function callMyRooms() {
      var out = [];
      try {
        (snsRooms || []).forEach(function (r) {
          if (!r || !r.id) return;
          if (String(r.id).indexOf('dm-') === 0) return;              /* 1:1 톡방은 모임방이 아닙니다 */
          out.push({ id: r.id, name: String(r.title || r.id).replace(/^💬\s*/, '') });
        });
      } catch (e) { }
      return out;
    }
    function callPicker(media, tab) {
      var isVid = media === 'video';
      var oldPick = document.getElementById('callPick');
      if (oldPick) oldPick.remove();
      var fr = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers.slice(0) : [];
      var favs = callFavRead();
      var CALLL = (typeof CALLLOG !== 'undefined' && CALLLOG) ? CALLLOG : [];
      var TAB = (tab === 'room') ? 'room' : 'one';

      var box = document.createElement('div');
      box.id = 'callPick';
      box.className = 'cp2-scrim';
      box.innerHTML =
        '<div class="cp2-card" role="dialog" aria-modal="true" aria-label="' + esc(t1('전화 · 모임방')) + '">' +
          '<div class="cp2-head"><b>' + (isVid ? '📹' : '📞') + ' ' + esc(t1('전화 걸기')) + '</b>' +
            '<button type="button" class="cp2-x" id="cp2X" aria-label="' + esc(t1('닫기')) + '">✕</button></div>' +
          '<div class="cp2-tabs" id="cp2Tabs">' +
            '<button type="button" class="cp2-tab" data-tab="one">📞 ' + esc(t1('1:1 전화')) + '</button>' +
            '<button type="button" class="cp2-tab" data-tab="room">👥 ' + esc(t1('모임방')) + '</button>' +
          '</div>' +
          '<div class="cp2-search" id="cp2SearchWrap"><span aria-hidden="true">🔍</span>' +
            '<input id="cp2Q" type="search" autocomplete="off" enterkeyhint="search" placeholder="' + esc(t1('이름 또는 번호')) + '" aria-label="' + esc(t1('이름 또는 번호로 찾기')) + '">' +
            '<button type="button" class="cp2-clr" id="cp2Clr" aria-label="' + esc(t1('지우기')) + '" hidden>✕</button></div>' +
          '<div class="cp2-body" id="cp2Body"></div>' +
          '<div class="cp2-choose" id="cp2Choose" hidden>' +
            '<div class="cp2c-who"><b id="cp2cName">—</b><i id="cp2cNum"></i></div>' +
            '<button type="button" class="cp2c-b tel" data-choose="tel"><span aria-hidden="true">📞</span><em class="cp2c-tx"></em></button>' +
            '<button type="button" class="cp2c-b voice" data-choose="voice"><span aria-hidden="true">🎙️</span><em class="cp2c-tx"></em></button>' +
            '<button type="button" class="cp2c-b video" data-choose="video"><span aria-hidden="true">📹</span><em class="cp2c-tx"></em></button>' +
            '<button type="button" class="cp2c-back" id="cp2Back">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +
          '<div class="cp2-foot"><button type="button" id="cp2Close">' + esc(t1('닫기')) + '</button></div>' +
        '</div>';
      document.body.appendChild(box);

      var body = box.querySelector('#cp2Body');
      var qEl = box.querySelector('#cp2Q');
      var choose = box.querySelector('#cp2Choose');
      var foot = box.querySelector('.cp2-foot');
      var searchWrap = box.querySelector('#cp2SearchWrap');
      var tabs = box.querySelector('#cp2Tabs');
      var close = function () { try { box.remove(); } catch (e) { } };
      box.addEventListener('click', function (ev) { if (ev.target === box) close(); });
      box.querySelector('#cp2X').addEventListener('click', close);
      box.querySelector('#cp2Close').addEventListener('click', close);
      box.querySelector('#cp2Back').addEventListener('click', function () { showList(); });

      function digits(v) { return String(v || '').replace(/[^0-9]/g, ''); }
      function phoneOf(m) { return (typeof phNorm === 'function') ? (phNorm(m.phone || '') || digits(m.phone || '')) : digits(m.phone || ''); }
      function phoneDisp(ph) { return ph ? ((typeof phFmt === 'function') ? phFmt(ph) : ph) : ''; }

      var cur = null;

      function paintTabs() {
        tabs.querySelectorAll('[data-tab]').forEach(function (b) {
          b.classList.toggle('on', b.getAttribute('data-tab') === TAB);
          b.setAttribute('aria-selected', b.getAttribute('data-tab') === TAB ? 'true' : 'false');
        });
        searchWrap.hidden = (TAB !== 'one');
      }
      function showList() {
        choose.hidden = true; body.hidden = false;
        tabs.hidden = false; searchWrap.hidden = (TAB !== 'one'); foot.hidden = false;
        cur = null;
        paintTabs();
        if (TAB === 'one') { try { qEl.focus(); } catch (e) { } }
      }
      function showChoose(m) {
        cur = m;
        var isRoom = !!m.isRoom;
        var ph = isRoom ? '' : phoneOf(m);
        box.querySelector('#cp2cName').textContent = m.name || t1('친구');
        box.querySelector('#cp2cNum').textContent = isRoom ? t1('여러 사람 모임방 · 자동 번역 ON')
          : (ph ? phoneDisp(ph) : t1('번호 없음'));
        var bTel = choose.querySelector('[data-choose="tel"]');
        var bVo = choose.querySelector('[data-choose="voice"]');
        var bVi = choose.querySelector('[data-choose="video"]');
        if (bTel) { bTel.hidden = isRoom || !ph; bTel.querySelector('.cp2c-tx').textContent = t1('일반전화'); }
        if (bVo) bVo.querySelector('.cp2c-tx').textContent = isRoom ? t1('음성 회의') : t1('음성통화');
        if (bVi) bVi.querySelector('.cp2c-tx').textContent = isRoom ? t1('화상 회의') : t1('화상통화');
        choose.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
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
      /* 👥 모임방 — 누르면 바로 자동 번역이 켜진 회의 통화 */
      function callRoom(rm, media) {
        close();
        callAutoTranslateOn();
        try {
          if (media === 'video') startVideoCall(rm.id, rm.name, '');
          else startVoiceCall(rm.id, rm.name, '');
        } catch (e) { try { startCallWithRoom(rm.id, rm.name, ''); } catch (e2) { } }
        toast('🌐 ' + t1('자동 번역 ON — {who} 모임방', { who: rm.name || '' }));
        setTimeout(function () { try { callAutoTranslateOn(); } catch (e3) { } }, 1200);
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

      /* ① 1:1 전화 목록 */
      function renderOne() {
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
        var direct = (qd.length >= 9 && qd.length <= 11) ? qd : '';
        if (direct) {
          html += '<div class="cp2-dial"><b>' + esc(phoneDisp(direct) || direct) + '</b>' +
            '<button type="button" data-dial="' + esc(direct) + '">📞 ' + esc(t1('바로 걸기')) + '</button></div>';
        }
        var favCount = list.filter(isFav).length;
        if (favCount) html += '<div class="cp2-h">⭐ ' + esc(t1('즐겨찾기')) + '</div>';
        list.forEach(function (m) { if (isFav(m)) html += rowHtml(m).replace('class="cp2-row"', 'class="cp2-row fav"'); });
        if (favCount && list.length > favCount) html += '<div class="cp2-h">👥 ' + esc(t1('친구')) + '</div>';
        list.forEach(function (m) { if (!isFav(m)) html += rowHtml(m); });
        if (!list.length) {
          html += '<div class="cp2-empty">' + esc(q ? t1('찾는 사람이 없습니다') : t1('친구가 없습니다 — [＋ 친구 추가]로 번호를 넣어 보세요')) + '</div>';
        }
        body.innerHTML = html;
        fr.forEach(function (m) {
          if (!isFav(m)) return;
          var st = body.querySelector('.cp2-star[data-fav="' + callFavKey(m).replace(/"/g, '') + '"]');
          if (st) { st.classList.add('on'); st.setAttribute('aria-pressed', 'true'); }
        });
      }

      /* ② 👥 모임방 목록 */
      function roomList() {
        var mine = callMyRooms();
        var pre = callPresetRooms();
        var out = [];
        mine.forEach(function (r) { out.push({ id: r.id, name: r.name, mine: true }); });
        pre.forEach(function (r) { out.push({ id: r.id, name: r.name, mine: false }); });
        return out;
      }
      function renderRooms() {
        var rooms = roomList();
        var html = '';
        html += '<button type="button" class="cp2-addroom" id="cp2AddRoom">＋ ' + esc(t1('모임방 추가')) + '</button>';
        html += '<div class="cp2-newrow" id="cp2NewRow" hidden>' +
          '<input id="cp2NewName" type="text" maxlength="24" autocomplete="off" placeholder="' + esc(t1('모임방 이름 (예: 우리 가족 회의)')) + '" aria-label="' + esc(t1('모임방 이름')) + '">' +
          '<button type="button" class="n-ok" id="cp2NewOk">' + esc(t1('만들기')) + '</button>' +
          '<button type="button" class="n-no" id="cp2NewNo" aria-label="' + esc(t1('취소')) + '">✕</button>' +
          '</div>';
        html += '<div class="cp2-h">👥 ' + esc(t1('내 모임방')) + ' (' + rooms.filter(function (r) { return r.mine; }).length + ')</div>';
        var mineHtml = '', preHtml = '';
        rooms.forEach(function (rm, i) {
          var row = '<div class="cp2-row room" data-roomrow="' + i + '">' +
            '<span class="cp2-ava" aria-hidden="true">👥</span>' +
            '<button type="button" class="cp2-main" data-roompick="' + i + '">' +
              '<span class="cp2-who"><b>' + esc(rm.name) + '</b><i>' + esc(t1('모임방 · 자동 번역')) + '</i></span>' +
              '<span class="cp2-badge-auto">🌐 ' + esc(t1('자동 번역 ON')) + '</span>' +
            '</button></div>';
          if (rm.mine) mineHtml += row; else preHtml += row;
        });
        html += mineHtml || ('<div class="cp2-empty">' + esc(t1('아직 모임방이 없습니다 — [＋ 모임방 추가]로 만드세요')) + '</div>');
        if (preHtml) {
          html += '<div class="cp2-h">🌐 ' + esc(t1('공용 모임방')) + '</div>' + preHtml;
        }
        body.innerHTML = html;
        var addBtn = body.querySelector('#cp2AddRoom');
        if (addBtn) addBtn.addEventListener('click', function () {
          var row = body.querySelector('#cp2NewRow');
          if (row) { row.hidden = false; try { body.querySelector('#cp2NewName').focus(); } catch (e) { } }
        });
        var okBtn = body.querySelector('#cp2NewOk');
        var noBtn = body.querySelector('#cp2NewNo');
        if (noBtn) noBtn.addEventListener('click', function () { body.querySelector('#cp2NewRow').hidden = true; });
        if (okBtn) okBtn.addEventListener('click', function () {
          var inp = body.querySelector('#cp2NewName');
          var nm = String((inp && inp.value) || '').trim();
          if (!nm) { toast(t1('모임방 이름을 넣어 주세요')); try { inp.focus(); } catch (e) { } return; }
          var id = 'room-' + Date.now().toString(36);
          try {
            snsRooms.push({ id: id, title: '👥 ' + nm, sub: '내 모임방 · 자동 번역 회의', msgs: [{ who: 'LLANO', me: false, text: '모임방이 열렸어요! 📹 화상 회의로 들어오면 27개국 자동 통역이 켜집니다.', at: '방금' }] });
            try { saveSns(); } catch (eS) { }
            try { sharePost('/ai/sns/rooms', { action: 'create', id: id, title: '👥 ' + nm, sub: '내 모임방 · 자동 번역 회의', owner: shareMyName() }); } catch (eP) { }
          } catch (e0) { }
          toast('👥 ' + nm + ' ' + t1('모임방을 만들었습니다'));
          renderRooms();
        });
      }

      function render() {
        paintTabs();
        if (TAB === 'room') renderRooms(); else renderOne();
      }

      qEl.addEventListener('input', function () {
        box.querySelector('#cp2Clr').hidden = !qEl.value;
        renderOne();
      });
      box.querySelector('#cp2Clr').addEventListener('click', function () {
        qEl.value = ''; box.querySelector('#cp2Clr').hidden = true; qEl.focus(); renderOne();
      });
      tabs.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== tabs && !t.getAttribute) t = t.parentNode;
        var tb = t && t.getAttribute ? t.getAttribute('data-tab') : '';
        if (!tb || tb === TAB) return;
        TAB = tb; render();
      });

      body.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== body && !t.getAttribute) t = t.parentNode;
        if (!t || t === body || !t.getAttribute) return;

        var favKey = t.getAttribute('data-fav');
        if (favKey) {
          var idx = favs.indexOf(favKey);
          if (idx >= 0) favs.splice(idx, 1); else favs.unshift(favKey);
          callFavSave(favs);
          renderOne();
          return;
        }
        var openId = t.getAttribute('data-open');
        if (openId) {
          var mm = fr.filter(function (x) { return String(x.id) === String(openId); })[0];
          if (mm) showChoose(mm);
          return;
        }
        var rp = t.getAttribute('data-roompick');
        if (rp !== null && rp !== undefined && rp !== '') {
          var rm = roomList()[Number(rp)];
          if (rm) showChoose({ id: rm.id, name: rm.name, isRoom: true });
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
        }
      });

      choose.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== choose && !t.getAttribute) t = t.parentNode;
        var what = t && t.getAttribute ? t.getAttribute('data-choose') : '';
        if (!what || !cur) return;
        if (cur.isRoom) {
          if (what === 'voice') callRoom(cur, 'audio');
          else if (what === 'video') callRoom(cur, 'video');
          return;
        }
        if (what === 'tel') callTel(cur);
        else if (what === 'voice') callVoice(cur);
        else if (what === 'video') callVideo(cur);
      });

      render();
      if (TAB === 'one') { try { qEl.focus(); } catch (eF) { } }
    }

'''
j = j[:p_start] + new_picker + j[p_end:]

# ── ④ 통화 옵션 패널의 [👥 모임방] 바로가기 바인딩 ────────────────
old_bind = """    if ($('#btnCallOpts')) $('#btnCallOpts').addEventListener('click', function () { callOptsToggle(); });"""
new_bind = """    if ($('#btnCallOpts')) $('#btnCallOpts').addEventListener('click', function () { callOptsToggle(); });
    if ($('#btnCallRooms')) $('#btnCallRooms').addEventListener('click', function () {
      try { callOptsToggle(false); } catch (eCR0) { }
      try { callPicker('video', 'room'); } catch (eCR) { }
    });"""
assert old_bind in j
j = j.replace(old_bind, new_bind, 1)

# ── ⑤ 모임방 회의는 자동 번역 기본 ON — joinInlineCall 진입에도 한 번 더 ──
old_join = """        joinInlineCall(pk, pn, pp);
        return;"""
new_join = """        joinInlineCall(pk, pn, pp);
        /* 👥 모임방(여러 사람) 회의는 들어가자마자 자동 번역이 켜져 있게 */
        try {
          var _n = 0;
          try { _n = Number(remotePeerCount || 0); } catch (eN0) { }
          if (String(pk || '').indexOf('room-') === 0 || _n > 1) {
            callAutoTranslateOn();
            setTimeout(function () { try { callAutoTranslateOn(); } catch (eAT) { } }, 900);
          }
        } catch (eAT0) { }
        return;"""
assert old_join in j
j = j.replace(old_join, new_join, 1)

io.open(JS, 'w', encoding='utf-8').write(j)
print('OK — 모임방 구조 반영 완료')
