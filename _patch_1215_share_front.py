#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""LLANO One 프런트 — 공용 서버 DB 연결 + 실제 화상(WebRTC) + 건축 시뮬레이터 연결
   2026-12-15 · python3 _patch_1215_share_front.py
"""
import io
import sys

P = 'ai/app.js'
s = io.open(P, encoding='utf-8').read()
orig = s
n0 = len(s)


def rep(old, new, cnt=1):
    global s
    assert s.count(old) == cnt, 'anchor %d회 (기대 %d): %s' % (s.count(old), cnt, old[:90])
    s = s.replace(old, new, cnt)


# ────────────────────────────────────────────────────────────
# ① 툴 목록 · 프리셋
# ────────────────────────────────────────────────────────────
rep("""      { id: 'music',   icon: '🎵', name: '노래 제작',               sub: '가사·멜로디 원클릭' }
    ];""",
    """      { id: 'music',   icon: '🎵', name: '노래 제작',               sub: '가사·멜로디 원클릭' },
      { id: 'build',   icon: '🏗️', name: 'AI 건축·인테리어 시뮬레이션', sub: '공사비·수익·사진 인테리어' }
    ];""")

rep("all:      ['search','callsns','saju','estate','invest','market','atomy','video','music','make'],",
    "all:      ['search','callsns','saju','estate','invest','market','atomy','video','music','make','build'],")
rep("biz:      ['search','callsns','atomy','market','video','make']",
    "biz:      ['search','callsns','atomy','market','video','make','build']")

# ────────────────────────────────────────────────────────────
# ② toolStart — 건축 시뮬레이터 열기
# ────────────────────────────────────────────────────────────
rep("""  function toolStart(t) {
    if (t === 'saju') { send('오늘 내 운세 어때?'); return; }""",
    """  /* 🏗️ AI 건축·인테리어 시뮬레이터 (build-sim.js) — 늦게 로드되어도 열리게 재시도합니다. */
  function openBuild(opts) {
    var tries = 0;
    (function go() {
      if (window.LLANO_BUILD && window.LLANO_BUILD.open) { window.LLANO_BUILD.open(opts || {}); return; }
      if (tries++ > 30) { toast('건축 시뮬레이터를 불러오지 못했습니다. 새로고침해 주세요.'); return; }
      setTimeout(go, 120);
    })();
  }

  function toolStart(t) {
    if (t === 'build') { openBuild({}); return; }
    if (t === 'saju') { send('오늘 내 운세 어때?'); return; }""")

# ③ + 시트 버튼
rep("      if (a === 'memo') { renderMemo(); $('#sheetMemo').hidden = false; }\n    });\n  });",
    "      if (a === 'memo') { renderMemo(); $('#sheetMemo').hidden = false; }\n      if (a === 'build') openBuild({});\n    });\n  });")

# ────────────────────────────────────────────────────────────
# ④ 공용 서버 DB 동기화 — SNS 톡 · 회원 · 방 목록
# ────────────────────────────────────────────────────────────
SHARE = r"""
    /* ══════════════════════════════════════════════════════════
       🌍 공용 서버 DB 연결 (2026-12-15)
       · 방·메시지·가입회원: localStorage 캐시 + llano-api 서버 저장
       · 서버가 닿지 않으면 기존처럼 이 기기에만 저장(폴백)
       ══════════════════════════════════════════════════════════ */
    var SHARE = { on: false, booted: false, timer: null, tick: 0, lastTs: 0, err: 0, memAt: 0 };
    function shareMyName() { return (S.profile && S.profile.nick) ? S.profile.nick : ''; }
    function sharePost(path, body) {
      return fetch(API + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
      }).then(function (r) { return r.json(); }).then(function (j) { SHARE.on = !!(j && j.ok); SHARE.err = 0; return j; })
        .catch(function () { SHARE.on = false; SHARE.err++; return null; });
    }
    function shareGet(path) {
      return fetch(API + path).then(function (r) { return r.json(); })
        .then(function (j) { SHARE.on = !!(j && j.ok); SHARE.err = 0; return j; })
        .catch(function () { SHARE.on = false; SHARE.err++; return null; });
    }
    function shareBadge() {
      var host = $('.sns-room-head b');
      if (!host) return;
      var b = $('#snsNetBadge');
      if (!b) {
        b = el('span', 'sns-net');
        b.id = 'snsNetBadge';
        host.appendChild(b);
      }
      b.className = 'sns-net' + (SHARE.on ? '' : ' off');
      b.textContent = SHARE.on ? '🌍 서버 공용' : '📴 이 기기 저장';
      b.title = SHARE.on
        ? '전 세계 접속자와 같은 대화방입니다. (해외 접속자는 전파에 수십 초 걸릴 수 있어요)'
        : '서버에 닿지 않아 이 기기에만 저장됩니다. 연결되면 자동으로 올라갑니다.';
    }
    function shareMergeRooms(list) {
      if (!Array.isArray(list) || !list.length) return;
      list.forEach(function (sr) {
        var id = String(sr.id || '');
        if (!id) return;
        var cur = snsRooms.filter(function (r) { return r.id === id; })[0];
        if (cur) {
          cur.title = sr.title || cur.title;
          cur.sub = sr.sub || cur.sub;
        } else {
          snsRooms.push({ id: id, title: sr.title || ('💬 ' + id), sub: sr.sub || '서버 공용 대화방', msgs: [] });
        }
      });
    }
    function shareMergeMembers(list) {
      if (!Array.isArray(list) || !list.length) return;
      var seen = {};
      snsMembers.forEach(function (m) { seen[m.name] = m; });
      list.forEach(function (m) {
        if (!m || !m.name) return;
        if (seen[m.name]) {
          var cur = seen[m.name];
          cur.role = m.role || cur.role;
          cur.flag = m.flag || cur.flag;
          cur.online = !!m.online;
        } else {
          snsMembers.push({ id: m.id || ('u-' + m.name), name: m.name, flag: m.flag || '✨', role: m.role || 'LLANO 회원', online: !!m.online });
        }
      });
      try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { }
    }
    function shareMsgShape(m) {
      var who = String(m.w || '익명');
      var mine = who === shareMyName();
      var at = '';
      try { at = new Date(Number(m.ts) || Date.now()).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { at = '방금'; }
      return { who: who, me: mine, text: String(m.t || ''), img: m.img || '', at: at, ts: Number(m.ts) || 0 };
    }
    function shareCurRoom() {
      return snsRooms.filter(function (r) { return r.id === activeRoomId; })[0] || snsRooms[0];
    }
    /* 방 목록 + 회원 + 첫 메시지 — 앱이 열릴 때 한 번 */
    function shareBoot() {
      if (SHARE.booted) return;
      SHARE.booted = true;
      sharePost('/ai/sns/rooms', {
        action: 'ensure',
        rooms: DEFAULT_ROOMS.map(function (r) { return { id: r.id, title: r.title, sub: r.sub }; })
      }).then(function (j) {
        if (j && j.ok) shareMergeRooms(j.rooms);
        var nm = shareMyName();
        if (nm) {
          sharePost('/ai/sns/members', { action: 'join', name: nm, role: 'LLANO 회원', flag: '✨' }).then(function (m) {
            if (m && m.ok && m.members) shareMergeMembers(m.members);
            renderMembersBar(); shareBadge();
          });
        }
        return shareGet('/ai/sns/messages?room=' + encodeURIComponent(activeRoomId) + '&since=0');
      }).then(function (j) {
        if (j && j.ok && Array.isArray(j.msgs) && j.msgs.length) {
          var cur = shareCurRoom();
          cur.msgs = j.msgs.map(shareMsgShape);
          SHARE.lastTs = Number(j.lastTs) || 0;
          saveSns();
        }
        shareBadge();
        renderSns();
        shareStartPoll();
      }).catch(function () { shareBadge(); });
    }
    function shareStartPoll() {
      if (SHARE.timer) return;
      SHARE.timer = setInterval(shareTick, 3000);
    }
    function shareStopPoll() {
      if (SHARE.timer) clearInterval(SHARE.timer);
      SHARE.timer = null;
    }
    function shareTick() {
      if (document.hidden) return;
      if ($('#snsView') && $('#snsView').hidden) return;
      SHARE.tick++;
      shareGet('/ai/sns/messages?room=' + encodeURIComponent(activeRoomId) + '&since=' + (SHARE.lastTs || 0))
        .then(function (j) {
          if (!j || !j.ok) { shareBadge(); return; }
          if (Array.isArray(j.msgs) && j.msgs.length) {
            var cur = shareCurRoom();
            var have = {};
            (cur.msgs || []).forEach(function (m) { if (m.ts) have[m.ts] = 1; });
            j.msgs.forEach(function (m) {
              if (!have[Number(m.ts)]) (cur.msgs = cur.msgs || []).push(shareMsgShape(m));
            });
            SHARE.lastTs = Math.max(SHARE.lastTs || 0, Number(j.lastTs) || 0);
            saveSns();
            renderSns();
          }
          shareBadge();
          if (SHARE.tick % 4 === 0) shareGet('/ai/sns/members').then(function (mm) {
            if (mm && mm.ok && mm.members) { shareMergeMembers(mm.members); renderMembersBar(); }
          });
        });
    }
    /* 방을 바꾸면 그 방의 서버 대화를 새로 받아옵니다. */
    function shareRoomSwitch() {
      if (!SHARE.booted) { shareBoot(); return; }
      SHARE.lastTs = 0;
      shareGet('/ai/sns/messages?room=' + encodeURIComponent(activeRoomId) + '&since=0').then(function (j) {
        if (!j || !j.ok) return;
        var cur = shareCurRoom();
        cur.msgs = (j.msgs || []).map(shareMsgShape);
        SHARE.lastTs = Number(j.lastTs) || 0;
        saveSns(); renderSns();
      });
    }
    function shareSend(payload) {
      var cur = shareCurRoom();
      var nick = shareMyName() || '나';
      var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      cur.msgs.push({ who: nick, me: true, text: payload.text || '', img: payload.img || '', at: nowHM(), ts: Date.now() });
      saveSns(); renderSns();
      sharePost('/ai/sns/messages', {
        room: cur.id, who: nick, text: payload.text || '', img: payload.img || '', id: id
      }).then(function (j) {
        if (j && j.ok) {
          if (j.msg) SHARE.lastTs = Math.max(SHARE.lastTs || 0, Number(j.msg.ts) || 0);
          shareBadge();
        } else {
          toast('서버에 못 보냈습니다 — 이 기기에만 저장했어요');
        }
      });
    }
    /* 사진은 폰에서 바로 줄여(가로 900px·JPEG) 서버 저장 한도(145KB)에 맞춥니다. */
    function shareShrink(file, cb) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.width, h = img.height, max = 900;
          if (w > max || h > max) {
            var k = Math.min(max / w, max / h);
            w = Math.round(w * k); h = Math.round(h * k);
          }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          var q = 0.62, out = cv.toDataURL('image/jpeg', q);
          var guard = 0;
          while (out.length > 140000 && q > 0.3 && guard++ < 5) {
            q -= 0.12;
            out = cv.toDataURL('image/jpeg', q);
          }
          URL.revokeObjectURL(url);
          cb(out.length > 145000 ? '' : out);
        };
        img.onerror = function () { URL.revokeObjectURL(url); cb(''); };
        img.src = url;
      } catch (e) { cb(''); }
    }
"""

rep("    function saveSns() { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {} }",
    SHARE + "\n    function saveSns() { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {} }")

# 방 이동 · 새 방 · 회원 1:1 방 → 서버에도 반영
rep("        b.addEventListener('click', function () { activeRoomId = r.id; renderSns(); });",
    "        b.addEventListener('click', function () { activeRoomId = r.id; renderSns(); shareRoomSwitch(); });")

rep("""      snsRooms.unshift(r);
        try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {}
      }
      activeRoomId = rid;
      renderSns();""",
    """      snsRooms.unshift(r);
        try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {}
        sharePost('/ai/sns/rooms', { action: 'create', id: rid, title: r.title, sub: r.sub, owner: member.name });
      }
      activeRoomId = rid;
      renderSns();
      shareRoomSwitch();""")

# 메시지 전송 → 서버
rep("""      var cur = snsRooms.find(function (r) { return r.id === activeRoomId; }) || snsRooms[0];
      var nick = (S.profile && S.profile.nick) ? S.profile.nick : '나';
      cur.msgs.push({ who: nick, me: true, text: txt, at: nowHM() });
      saveSns(); renderSns();
    });""",
    """      shareSend({ text: txt });
    });""")

# 사진·파일 첨부 → 서버
rep("""      $('#snsFile').addEventListener('change', function () {
        var files = Array.from(this.files || []);
        if (!files.length) return;
        var cur = snsRooms.find(function (r) { return r.id === activeRoomId; }) || snsRooms[0];
        var nick = (S.profile && S.profile.nick) ? S.profile.nick : '나';
        files.forEach(function (f) {
          if (f.type && f.type.indexOf('image/') === 0) {
            var rd = new FileReader();
            rd.onload = function () {
              cur.msgs.push({ who: nick, me: true, img: rd.result, text: f.name, at: nowHM() });
              saveSns(); renderSns();
            };
            rd.readAsDataURL(f);
          } else {
            cur.msgs.push({ who: nick, me: true, text: '📎 ' + f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + 'KB)', at: nowHM() });
            saveSns(); renderSns();
          }
        });
        this.value = '';
      });""",
    """      $('#snsFile').addEventListener('change', function () {
        var files = Array.from(this.files || []);
        if (!files.length) return;
        var self = this;
        files.forEach(function (f) {
          if (f.type && f.type.indexOf('image/') === 0) {
            shareShrink(f, function (data) {
              if (data) shareSend({ text: f.name, img: data });
              else shareSend({ text: '📷 ' + f.name + ' (사진이 커서 글자로만 전송)' });
            });
          } else {
            shareSend({ text: '📎 ' + f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + 'KB)' });
          }
        });
        self.value = '';
      });""")

# 새 친구방 → 서버
rep("""      var id = 'room-' + Date.now().toString(36);
      snsRooms.push({ id: id, title: '💬 ' + name.trim(), sub: '내 친구·팀 대화방', msgs: [{ who: 'LLANO', me: false, text: '새 대화방이 열렸어요! 상단 [🔗 초대] 버튼으로 친구를 가입·초대하세요.', at: '방금' }] });
      activeRoomId = id; saveSns(); renderSns();""",
    """      var id = 'room-' + Date.now().toString(36);
      var newRoom = { id: id, title: '💬 ' + name.trim(), sub: '내 친구·팀 대화방', msgs: [{ who: 'LLANO', me: false, text: '새 대화방이 열렸어요! 상단 [🔗 초대] 버튼으로 친구를 가입·초대하세요.', at: '방금' }] };
      snsRooms.push(newRoom);
      activeRoomId = id; saveSns(); renderSns();
      sharePost('/ai/sns/rooms', { action: 'create', id: id, title: newRoom.title, sub: newRoom.sub, owner: shareMyName() });""")

# 프로필 저장 시 회원 등록 · SNS 화면 열 때 부팅
rep("""    try {
      var sp0 = new URLSearchParams(location.search);
      if (sp0.get('room') || sp0.get('invite')) switchMode('sns');
    } catch (e) {}""",
    """    try {
      var sp0 = new URLSearchParams(location.search);
      if (sp0.get('room') || sp0.get('invite')) switchMode('sns');
      if (sp0.get('mode') === 'sns') switchMode('sns');
    } catch (e) {}
    /* 공용 서버 DB — 앱이 열리면 방·회원·대화를 서버에서 당겨옵니다. */
    setTimeout(function () { try { shareBoot(); } catch (e) { } }, 900);
    if ($('#snsView')) {
      var snsObs = new MutationObserver(function () {
        if (!$('#snsView').hidden) { shareBadge(); shareStartPoll(); }
      });
      snsObs.observe($('#snsView'), { attributes: true, attributeFilter: ['hidden'] });
    }""")

# ────────────────────────────────────────────────────────────
# ⑤ 일자리 · B2B → 서버
# ────────────────────────────────────────────────────────────
rep("""    if ($('#btnJobs')) $('#btnJobs').addEventListener('click', function () { closeRail(); renderJobs(); $('#sheetJobs').hidden = false; });""",
    """    function loadJobs() {
      Promise.all([
        fetch(API + '/ai/jobs?type=hire').then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(API + '/ai/jobs?type=seek').then(function (r) { return r.json(); }).catch(function () { return null; })
      ]).then(function (rs) {
        var h = rs[0], sk = rs[1];
        if (h && h.ok && Array.isArray(h.rows) && h.rows.length) {
          hires = h.rows.map(function (x) { return { co: x.co, role: x.role, pay: x.pay }; });
        }
        if (sk && sk.ok && Array.isArray(sk.rows) && sk.rows.length) {
          seeks = sk.rows.map(function (x) { return { name: x.name, role: x.role, bio: x.bio }; });
        }
        renderJobs();
      });
    }
    if ($('#btnJobs')) $('#btnJobs').addEventListener('click', function () { closeRail(); renderJobs(); loadJobs(); $('#sheetJobs').hidden = false; });""")

rep("""      hires.unshift({ co: co, role: role, pay: pay });
      try { localStorage.setItem(HIRE_LS, JSON.stringify(hires)); } catch (e) {}
      $('#hireCompany').value = ''; $('#hireRole').value = ''; $('#hirePay').value = '';
      renderJobs(); toast('구인 공고를 등록했어요!');""",
    """      hires.unshift({ co: co, role: role, pay: pay });
      try { localStorage.setItem(HIRE_LS, JSON.stringify(hires)); } catch (e) {}
      $('#hireCompany').value = ''; $('#hireRole').value = ''; $('#hirePay').value = '';
      renderJobs();
      sharePost('/ai/jobs', { type: 'hire', co: co, role: role, pay: pay }).then(function (j) {
        toast(j && j.ok ? '📢 구인 공고를 서버에 올렸어요 — 전 세계 회원이 봅니다' : '이 기기에만 저장했어요(서버 미연결)');
        if (j && j.ok) loadJobs();
      });""")

rep("""      seeks.unshift({ name: nm, role: role, bio: bio });
      try { localStorage.setItem(SEEK_LS, JSON.stringify(seeks)); } catch (e) {}
      $('#seekName').value = ''; $('#seekRole').value = ''; $('#seekBio').value = '';
      renderJobs(); toast('구직·창업 인재 등록이 완료됐어요!');""",
    """      seeks.unshift({ name: nm, role: role, bio: bio });
      try { localStorage.setItem(SEEK_LS, JSON.stringify(seeks)); } catch (e) {}
      $('#seekName').value = ''; $('#seekRole').value = ''; $('#seekBio').value = '';
      renderJobs();
      sharePost('/ai/jobs', { type: 'seek', name: nm, role: role, bio: bio }).then(function (j) {
        toast(j && j.ok ? '🙋 인재 등록이 서버에 올라갔어요' : '이 기기에만 저장했어요(서버 미연결)');
        if (j && j.ok) loadJobs();
      });""")

rep("""      orders.unshift({ name: nm, contact: ct, type: activeT, price: price, at: new Date().toLocaleString() });
      try { localStorage.setItem(B2B_LS, JSON.stringify(orders)); } catch (e) {}
      $('#sheetB2b').hidden = true;
      toast('🚀 ' + nm + ' 맞춤 분양 신청이 접수되었습니다! 담당자가 곧 연락드립니다.');""",
    """      orders.unshift({ name: nm, contact: ct, type: activeT, price: price, at: new Date().toLocaleString() });
      try { localStorage.setItem(B2B_LS, JSON.stringify(orders)); } catch (e) {}
      $('#sheetB2b').hidden = true;
      sharePost('/ai/b2b', { name: nm, contact: ct, type: activeT, plan: 'b2b', price: price, note: 'LLANO One 단체·기업 분양 신청' })
        .then(function (j) {
          toast(j && j.ok
            ? '🚀 ' + nm + ' 맞춤 분양 신청이 서버에 접수되었습니다! 담당자가 곧 연락드립니다.'
            : '이 기기에만 저장했습니다 — 서버 미연결(담당자 확인이 늦을 수 있어요)');
        });""")

# ────────────────────────────────────────────────────────────
# ⑥ 실제 화상회의 — 서버 시그널링 + WebRTC 메시
# ────────────────────────────────────────────────────────────
CALL = r"""
    /* ══════════════════════════════════════════════════════════
       📹 실제 화상 연결 (2026-12-15)
       · llano-api /ai/call/signal 로 Offer/Answer/ICE 를 주고받습니다(폴링 2.5초).
       · 상대 화면이 실제로 이 화면에 뜹니다. TURN 중계가 없어 일부 사내망·통신사에서는
         연결이 막힐 수 있고, 그때는 아래 [줌 링크]로 그대로 이어서 하실 수 있습니다.
       ══════════════════════════════════════════════════════════ */
    var NETCALL = { on: false, room: '', me: '', name: '', timer: null, pcs: {}, fail: 0, tick: 0 };
    function cnPid() {
      var p = '';
      try { p = localStorage.getItem('llano.call.pid') || ''; } catch (e) { }
      if (!p) {
        p = 'p' + Math.random().toString(36).slice(2, 9);
        try { localStorage.setItem('llano.call.pid', p); } catch (e) { }
      }
      return p;
    }
    function cnPost(body) {
      return fetch(API + '/ai/call/signal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
      }).then(function (r) { return r.json(); }).catch(function () { return null; });
    }
    function cnStatus(txt, off) {
      var n = $('#callNetState');
      if (!n) return;
      n.textContent = txt;
      n.className = 'sns-net' + (off ? ' off' : '');
    }
    function cnIceWait(pc, ms) {
      return new Promise(function (res) {
        if (pc.iceGatheringState === 'complete') { res((pc.localDescription && pc.localDescription.sdp) || ''); return; }
        var done = false;
        function fin() {
          if (done) return; done = true;
          try { pc.removeEventListener('icegatheringstatechange', chk); } catch (e) { }
          res((pc.localDescription && pc.localDescription.sdp) || '');
        }
        function chk() { if (pc.iceGatheringState === 'complete') fin(); }
        try { pc.addEventListener('icegatheringstatechange', chk); } catch (e) { }
        setTimeout(fin, ms || 1800);
      });
    }
    function cnPeerBox(peerId) {
      var host = $('#videoGrid');
      if (!host) return null;
      var b = document.getElementById('peerbox-' + peerId);
      if (b) return b;
      b = document.createElement('div');
      b.className = 'video-box remote peer';
      b.id = 'peerbox-' + peerId;
      b.innerHTML = '<video autoplay playsinline></video><div class="video-label"><span>👥 ' + esc(String(peerId).slice(-4)) + '</span><em>연결 중</em></div>';
      host.appendChild(b);
      return b;
    }
    function cnNewPc(peerId) {
      if (NETCALL.pcs[peerId]) { try { NETCALL.pcs[peerId].close(); } catch (e) { } }
      var pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }]
      });
      NETCALL.pcs[peerId] = pc;
      if (localStream) {
        localStream.getTracks().forEach(function (t) { try { pc.addTrack(t, localStream); } catch (e) { } });
      } else {
        try { pc.addTransceiver('audio', { direction: 'sendrecv' }); pc.addTransceiver('video', { direction: 'sendrecv' }); } catch (e) { }
      }
      var box = cnPeerBox(peerId);
      pc.ontrack = function (ev) {
        var v = box && box.querySelector('video');
        if (!v) return;
        try {
          if (ev.streams && ev.streams[0]) v.srcObject = ev.streams[0];
          else {
            if (!v.srcObject) v.srcObject = new MediaStream();
            v.srcObject.addTrack(ev.track);
          }
          v.play().catch(function () { });
        } catch (e) { }
        var em = box && box.querySelector('.video-label em');
        if (em) em.textContent = '● 연결됨';
      };
      pc.onconnectionstatechange = function () {
        var st = pc.connectionState;
        var em = box && box.querySelector('.video-label em');
        if (em) em.textContent = st === 'connected' ? '● 연결됨' : (st === 'failed' ? '✕ 연결 실패' : (st === 'disconnected' ? '⋯ 끊김' : '연결 중'));
        if (st === 'failed') cnStatus('연결 실패 · 줌 링크로 대체하세요', true);
      };
      return pc;
    }
    function cnOfferTo(peerId) {
      var pc = cnNewPc(peerId);
      pc.createOffer()
        .then(function (off) { return pc.setLocalDescription(off); })
        .then(function () { return cnIceWait(pc, 1800); })
        .then(function (sdp) {
          if (!sdp) return null;
          return cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: peerId, kind: 'offer', data: { sdp: sdp } });
        })
        .catch(function () { });
    }
    function cnAnswerTo(peerId, sdp) {
      var pc = cnNewPc(peerId);
      pc.setRemoteDescription({ type: 'offer', sdp: sdp })
        .then(function () { return pc.createAnswer(); })
        .then(function (ans) { return pc.setLocalDescription(ans); })
        .then(function () { return cnIceWait(pc, 1800); })
        .then(function (s) {
          if (!s) return null;
          return cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: peerId, kind: 'answer', data: { sdp: s } });
        })
        .catch(function () { });
    }
    function cnDrop(peerId) {
      var pc = NETCALL.pcs[peerId];
      if (pc) { try { pc.close(); } catch (e) { } }
      delete NETCALL.pcs[peerId];
      var b = document.getElementById('peerbox-' + peerId);
      if (b) b.remove();
      cnLayout();
    }
    function cnLayout() {
      var n = Object.keys(NETCALL.pcs).length;
      remotePeerCount = n;
      var rb = $('#remoteVideoBox');
      if (rb) { if (n >= 1) rb.classList.add('hidepeer'); else rb.classList.remove('hidepeer'); }
      updateCallLayout();
    }
    function cnSyncPeers(peers) {
      var ids = {};
      (peers || []).forEach(function (p) { if (p && p.id) ids[p.id] = 1; });
      Object.keys(ids).forEach(function (id) {
        if (NETCALL.pcs[id]) return;
        /* 결정 규칙: id 가 큰 쪽이 Offer — 양쪽이 동시에 걸지 않게 합니다. */
        if (String(NETCALL.me) > String(id)) cnOfferTo(id);
      });
      Object.keys(NETCALL.pcs).forEach(function (id) { if (!ids[id]) cnDrop(id); });
      cnLayout();
    }
    function cnOnSignal(sig) {
      if (!sig || !sig.f) return;
      if (sig.k === 'offer' && sig.d && sig.d.sdp) cnAnswerTo(sig.f, sig.d.sdp);
      else if (sig.k === 'answer' && sig.d && sig.d.sdp) {
        var pc = NETCALL.pcs[sig.f];
        if (pc && pc.signalingState === 'have-local-offer') {
          pc.setRemoteDescription({ type: 'answer', sdp: sig.d.sdp }).catch(function () { });
        }
      } else if (sig.k === 'bye') cnDrop(sig.f);
    }
    function cnTick() {
      if (!NETCALL.on || document.hidden) return;
      NETCALL.tick++;
      cnPost({ action: 'poll', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name }).then(function (r) {
        if (!r || !r.ok) {
          NETCALL.fail++;
          if (NETCALL.fail >= 3) cnStatus('서버 연결 끊김 · 줌 링크 사용', true);
          return;
        }
        NETCALL.fail = 0;
        var others = r.peers || [];
        cnStatus('🌍 서버 연결 · 참가자 ' + (others.length + 1) + '명');
        cnSyncPeers(others);
        (r.signals || []).forEach(cnOnSignal);
      });
    }
    function cnStart(roomKey) {
      cnStop(true);
      NETCALL.on = true;
      NETCALL.room = roomKey || 'atomy-global';
      NETCALL.me = cnPid();
      NETCALL.name = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO 회원';
      NETCALL.pcs = {}; NETCALL.fail = 0; NETCALL.tick = 0;
      cnStatus('연결 중…');
      cnPost({ action: 'join', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name }).then(function (r) {
        if (!r || !r.ok) { cnStatus('서버 연결 실패 · 줌 링크로 대체', true); return; }
        var others = r.peers || [];
        cnStatus('🌍 서버 연결 · 참가자 ' + (others.length + 1) + '명');
        cnSyncPeers(others);
        if (NETCALL.timer) clearInterval(NETCALL.timer);
        NETCALL.timer = setInterval(cnTick, 2500);
      });
    }
    function cnStop(silent) {
      if (NETCALL.timer) clearInterval(NETCALL.timer);
      NETCALL.timer = null;
      if (NETCALL.on && NETCALL.room && NETCALL.me) {
        cnPost({ action: 'bye', room: NETCALL.room, me: NETCALL.me });
      }
      Object.keys(NETCALL.pcs).forEach(function (id) { try { NETCALL.pcs[id].close(); } catch (e) { } });
      NETCALL.pcs = {};
      $$('#videoGrid .video-box.peer').forEach(function (b) { b.remove(); });
      NETCALL.on = false;
      if (!silent) cnStatus('연결 대기');
      cnLayout();
    }
"""

rep("""    function joinInlineCall(roomKey) {
      var map = {""",
    CALL + """
    function joinInlineCall(roomKey) {
      var map = {""")

rep("""      currentCallRoom = map[roomKey] || ('📹 ' + roomKey + ' 회의실');
      $$('#callPresets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-croom') === roomKey); });
      if ($('#remoteRoomName')) $('#remoteRoomName').textContent = currentCallRoom;
      startLocalMedia();
    }""",
    """      currentCallRoom = map[roomKey] || ('📹 ' + roomKey + ' 회의실');
      var rk = roomKey || 'atomy-global';
      try {
        var rp = new URLSearchParams(location.search).get('room');
        if (rp && roomKeys.indexOf(rp) < 0) { rk = rp; currentCallRoom = '📹 ' + rp + ' 회의실'; }
      } catch (e) { }
      $$('#callPresets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-croom') === rk); });
      if ($('#remoteRoomName')) $('#remoteRoomName').textContent = currentCallRoom;
      startLocalMedia();
      cnStart(rk);
    }""")

rep("""    var localStream = null;
    var camFacing = 'user';""",
    """    var localStream = null;
    var roomKeys = ['atomy-global', 'llano-estate', 'myeongun-saju', 'llano-market', 'llano-jobs'];
    var camFacing = 'user';""")

rep("""    function copyCallLink() {
      var u = location.origin + '/ai/?mode=call&room=' + encodeURIComponent(currentCallRoom);
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('프로그램 설치 없는 화상회의 링크를 복사했어요!'); });
    }""",
    """    function copyCallLink() {
      var rk = NETCALL.room || 'atomy-global';
      var u = location.origin + '/ai/?mode=call&room=' + encodeURIComponent(rk);
      var msg = '라노 화상회의 초대: ' + currentCallRoom + '\\n' + u;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(msg).then(function () { toast('초대 링크를 복사했어요 — 같은 링크로 들어오면 화면이 연결됩니다'); })
          .catch(function () { toast(u); });
      } else toast(u);
    }""")

# 통화 종료 · 화면 전환 시 시그널 정리
rep("""    if ($('#btnCallEnd')) $('#btnCallEnd').addEventListener('click', function () {
      stopLocalMedia();""",
    """    if ($('#btnCallEnd')) $('#btnCallEnd').addEventListener('click', function () {
      cnStop(false);
      stopLocalMedia();""")

rep("""      stopLocalMedia();
      if ($('#callView')) $('#callView').hidden = true;
      if (mode === 'sns') {""",
    """      if (NETCALL.on) cnStop(false);
      stopLocalMedia();
      if ($('#callView')) $('#callView').hidden = true;
      if (mode === 'sns') {""")

# 통화 링크로 들어오면 그 방으로 바로 입장
rep("""    try {
      var cParam = new URLSearchParams(location.search).get('mode');
      if (cParam === 'call') switchMode('call');
    } catch (e) {}""",
    """    try {
      var cParam = new URLSearchParams(location.search).get('mode');
      if (cParam === 'call') switchMode('call');
    } catch (e) {}""")

# ?tool=build 로 들어오면 시뮬레이터를 바로 엽니다.
rep("""  setTimeout(function () { try { shareBoot(); } catch (e) { } }, 900);""",
    """  setTimeout(function () { try { shareBoot(); } catch (e) { } }, 900);
  try {
    var tq = new URLSearchParams(location.search);
    if (tq.get('tool') === 'build') setTimeout(function () { openBuild({}); }, 500);
  } catch (e) { }""")

io.open(P, 'w', encoding='utf-8').write(s)
print('ai/app.js patched: %d -> %d bytes (%+d)' % (n0, len(s), len(s) - n0))
