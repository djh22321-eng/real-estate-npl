# -*- coding: utf-8 -*-
"""2026-12-16 — 🛠️ 동시통역 5대 버그 수정 (프론트 ai/app.js 몫)

② 짧은 대답("네") 20초 중복 차단 → 2.5초 (진짜 중복만 차단)
① 폴링 1.5초 → 0.6초 + 보낸 사람별 사서함용 '최근 참가자' 전달 + 보내기 순차 큐
③ 창 닫기 sendBeacon 즉시 퇴장(bye) + 화면 가려지면 마이크 정지 + 에코(자기 목소리 되먹임) 차단 강화
⑤ 번역 실패 배지 + 눌러서 다시 시도 + 통역 음성 ON 시 원음 덕킹 복원
   통화 화면 한국어 잔존 문구(t1) 정리
사용법: python3 _1216_patch_interp_app.py  (두 번 실행해도 안전)
"""
import io
import sys

P = 'app.js'
src = io.open(P, encoding='utf-8').read()
orig = src
applied = []


def rep(old, new, tag, count=1):
    global src
    if new in src:
        applied.append(tag + '(이미 적용)')
        return
    if src.count(old) != count:
        raise SystemExit('!! [%s] 대상을 찾지 못했습니다 (발견 %d회)' % (tag, src.count(old)))
    src = src.replace(old, new, count)
    applied.append(tag)


# ───────────────────────────────────────────────────────────────
# ② 중복 차단 20초 → 2.5초
# ───────────────────────────────────────────────────────────────
rep(
    """      var key = String(payload.t) + '|' + String(payload.lang || '');
      if (INTERP.seen[key] && Date.now() - INTERP.seen[key] < 20000) return;
      INTERP.seen[key] = Date.now();""",
    """      /* 2026-12-16 — 20초 중복 차단이 '네'·'맞아요' 같은 짧은 대답을 통째로 삼켰습니다
         (실측: 6초 간격 두 번 → 두 번째 완전 무시). 같은 문장이라도 2.5초가 지나면
         새 발화로 봅니다 — 진짜 중복(같은 순간 두 번 도착)만 막습니다. */
      var seenNow = Date.now();
      var key = String(payload.t) + '|' + String(payload.lang || '');
      if (INTERP.seen[key] && seenNow - INTERP.seen[key] < 2500) return;
      INTERP.seen[key] = seenNow;
      (function () {
        var ks = Object.keys(INTERP.seen);
        if (ks.length > 120) ks.forEach(function (k) { if (seenNow - INTERP.seen[k] > 60000) delete INTERP.seen[k]; });
      })();""",
    '② 중복창 2.5초',
)

# ───────────────────────────────────────────────────────────────
# ⑤ 번역 실패 배지 + 재시도 + 번역 헬퍼
# ───────────────────────────────────────────────────────────────
rep(
    """    function interpAdd(kind, who, orig, tr, lang, g) {""",
    """    /* ── 2026-12-16 — 번역 실패를 화면에 드러내고, 눌러서 다시 시도합니다 ─────────
       서버가 2차 엔진(무료)까지 실패했을 때만 배지가 뜹니다(보고서 P0 '번역 실패가 화면에 안 보임'). */
    var TR_FAIL_N = 0;
    function trBadgeSet(on, txt) {
      var head = document.querySelector('#interpOverlay .io-head');
      if (!head) return;
      var b = document.getElementById('trBadge');
      if (!on) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('span');
        b.id = 'trBadge';
        b.className = 'io-badge';
        b.addEventListener('click', function () {
          var n = 0;
          $$('#ioLines .io-line').forEach(function (l) {
            if (l.__trRetry) { n++; l.__trRetry(); }
          });
          if (!n) { trBadgeSet(false); }
        });
        head.insertBefore(b, head.querySelector('.io-x'));
      }
      b.textContent = txt || t1('⚠️ 번역 실패 · 다시 시도');
      b.title = t1('번역 서버가 응답하지 않았습니다 — 눌러서 다시 시도하세요');
    }
    function trBadgeRefresh() {
      if (!TR_FAIL_N) trBadgeSet(false);
    }
    function trFailMark(lineEl, lang, txt, opt) {
      if (!lineEl) return;
      if (lineEl.querySelector('.io-err')) return;
      var sp = document.createElement('button');
      sp.type = 'button';
      sp.className = 'io-err';
      sp.textContent = t1('⚠️ 번역 실패 · 다시 시도');
      sp.addEventListener('click', function () { if (lineEl.__trRetry) lineEl.__trRetry(); });
      lineEl.appendChild(sp);
      TR_FAIL_N++;
      lineEl.__trRetry = function () {
        try { sp.remove(); } catch (e0) { }
        TR_FAIL_N = Math.max(0, TR_FAIL_N - 1);
        trBadgeRefresh();
        interpTranslate(lang, txt, lineEl, opt || {});
      };
    }
    function trFailClear(lineEl) {
      if (!lineEl) return;
      var e = lineEl.querySelector('.io-err');
      if (e) { e.remove(); lineEl.__trRetry = null; TR_FAIL_N = Math.max(0, TR_FAIL_N - 1); }
    }
    /* 번역 1건 — 성공/실패를 구분해 돌려줍니다(실패하면 배지 표시). */
    function trTextSafe(lang, txt) {
      return fetch(API + '/ai/tr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: txt, to: lang })
      }).then(function (r) { return r.json().catch(function () { return null; }); })
        .then(function (j) {
          if (j && j.ok && j.out != null) return { ok: true, out: String(j.out || ''), engine: String(j.engine || '') };
          return { ok: false, out: '', engine: '', err: (j && j.error) || 'http' };
        })
        .catch(function () { return { ok: false, out: '', engine: '', err: 'network' }; });
    }
    function interpTranslate(lang, txt, lineEl, opt) {
      opt = opt || {};
      return trTextSafe(lang, txt).then(function (r) {
        if (r.ok && r.out && r.out !== txt) {
          trStore(lang, txt, r.out);
          interpFill(lineEl, r.out);
          trFailClear(lineEl);
          trBadgeRefresh();
          if (opt.speak) interpSay(r.out, opt.pg);
          return r.out;
        }
        if (!r.ok) { trFailMark(lineEl, lang, txt, opt); trBadgeSet(true); return ''; }
        /* 번역문이 원문과 같으면(이미 그 언어) 표시할 것이 없습니다 */
        trFailClear(lineEl);
        trBadgeRefresh();
        return '';
      });
    }

    function interpAdd(kind, who, orig, tr, lang, g) {""",
    '⑤ 번역 실패 배지',
)

# interpMine·interpPeer 의 번역 호출을 새 헬퍼로
rep(
    """      if (srcL === lang) return;
      trText(lang, text).then(function (tr) {
        if (!tr || tr === text) return;
        interpFill(line, tr);
        trStore(lang, text, tr);
      });""",
    """      if (srcL === lang) return;
      interpTranslate(lang, text, line, {});""",
    '⑤-1 내 발화 번역 호출',
)

rep(
    """      var cached = trCached(lang, payload.t);
      if (cached) { interpFill(line, cached); interpSay(cached, pg); return; }
      trText(lang, payload.t).then(function (out) {
        if (!out || out === payload.t) return;
        interpFill(line, out);
        trStore(lang, payload.t, out);
        interpSay(out, pg);
      });""",
    """      var cached = trCached(lang, payload.t);
      if (cached) { interpFill(line, cached); interpSay(cached, pg); return; }
      interpTranslate(lang, payload.t, line, { speak: true, pg: pg });""",
    '⑤-2 상대 발화 번역 호출',
)

# ───────────────────────────────────────────────────────────────
# ③ 에코(자기 통역 음성 되먹임) 차단 강화
# ───────────────────────────────────────────────────────────────
rep(
    """    function interpSay(text, g) {""",
    """    /* ── 2026-12-16 — 에코 가드 강화 ──────────────────────────────────────────
       내 스피커로 방금 나간 통역문이 마이크로 되돌아오면 '내가 한 말'로 다시 번역·전송되어
       말이 왕복했습니다(보고서 3-2 실측 1회). 20초 안에 재생한 문장과 같거나 매우 비슷하면 버립니다. */
    INTERP.played = [];
    function igNorm(s) {
      return String(s == null ? '' : s).toLowerCase()
        .replace(/[\\s.,!?~'"`…·:;()\\[\\]{}<>\\/\\\\|^$@#%&*+=_-]/g, '');
    }
    function igGrams(s) {
      var g = {};
      for (var i = 0; i < s.length - 1; i++) { var k = s.substr(i, 2); g[k] = (g[k] || 0) + 1; }
      return g;
    }
    function igSim(a, b) {
      if (!a || !b) return 0;
      if (a === b) return 1;
      var ga = igGrams(a), gb = igGrams(b), inter = 0, uni = 0;
      Object.keys(ga).forEach(function (k) { uni += ga[k]; if (gb[k]) inter += Math.min(ga[k], gb[k]); });
      Object.keys(gb).forEach(function (k) { if (!ga[k]) uni += gb[k]; });
      return uni ? inter / uni : 0;
    }
    function igPlayed(text) {
      var n = igNorm(text);
      if (!n) return;
      var now = Date.now();
      INTERP.played = (INTERP.played || []).filter(function (x) { return now - x.at < 20000; });
      INTERP.played.push({ n: n, at: now });
      if (INTERP.played.length > 12) INTERP.played.shift();
    }
    function igEcho(text) {
      var t = igNorm(text);
      if (t.length < 2) return false;
      var now = Date.now();
      for (var i = 0; i < (INTERP.played || []).length; i++) {
        var it = INTERP.played[i];
        if (now - it.at > 20000) continue;
        var p = it.n;
        if (!p) continue;
        if (p === t) return true;
        if (p.length >= 4 && t.length >= 4) {
          var sh = p.length < t.length ? p : t, lg = p.length < t.length ? t : p;
          if (lg.indexOf(sh) >= 0 && sh.length / lg.length >= 0.62) return true;
          if (igSim(p, t) >= 0.72) return true;
        }
      }
      return false;
    }
    function interpSay(text, g) {""",
    '③ 에코 판정 함수',
)

rep(
    """      rec.onresult = function (ev) {""",
    """      rec.onresult = function (ev) {""",
    '③-0 (자리표시)',
)

rep(
    """        if (fin) {
          said = '';
          interpMine(fin);
          if ($('#interpInput')) $('#interpInput').value = '';
        } else if (interim && $('#interpInput')) {""",
    """        if (fin) {
          said = '';
          /* 내 통역 음성이 스피커로 나갔다가 다시 들어온 문장 → '내 발화'로 보내지 않습니다 */
          if (igEcho(fin)) {
            if ($('#interpInput')) $('#interpInput').value = '';
            interpPaint();
            return;
          }
          interpMine(fin);
          if ($('#interpInput')) $('#interpInput').value = '';
        } else if (interim && $('#interpInput')) {""",
    '③-1 인식 결과 에코 차단',
)

# 재생 시작 시점에 '내가 낸 소리'로 기록
rep(
    """        var au = null;
        try { au = new Audio(); au.preload = 'auto'; au.src = url; } catch (e0) { au = null; }
        if (!au) throw new Error('no_audio');
        INTERP.au = au;
        interpDuck(0.15);""",
    """        var au = null;
        try { au = new Audio(); au.preload = 'auto'; au.src = url; } catch (e0) { au = null; }
        if (!au) throw new Error('no_audio');
        INTERP.au = au;
        igPlayed(it.text);
        interpDuck(0.15);""",
    '③-2 재생 통역문 기록',
)

rep(
    """    function interpSpeakBrowser(text, lang) {
      try {
        if (!('speechSynthesis' in window)) return;""",
    """    function interpSpeakBrowser(text, lang) {
      try {
        if (!('speechSynthesis' in window)) return;
        igPlayed(text);""",
    '③-3 브라우저 음성 기록',
)

# ───────────────────────────────────────────────────────────────
# ① 폴링 0.6초 · 화면 가려짐 · 최근 참가자 전달 · 보내기 순차 큐
# ───────────────────────────────────────────────────────────────
rep(
    """    function cnPost(body) {
      return fetch(API + '/ai/call/signal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
      }).then(function (r) { return r.json(); }).catch(function () { return null; });
    }""",
    """    /* 2026-12-16 — 시그널 보내기를 '한 줄로' 세웁니다.
       서버는 보낸 사람별 사서함에 append(읽고-쓰기)하므로, 같은 사람이 두 건을 동시에 보내면
       늦은 쪽이 앞 문장을 덮을 수 있습니다. 큐로 순서를 지키면 유실이 사라집니다. */
    var CN_SEND_Q = Promise.resolve();
    function cnPostRaw(body) {
      return fetch(API + '/ai/call/signal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
      }).then(function (r) { return r.json(); }).catch(function () { return null; });
    }
    function cnPost(body) {
      var act = String((body && body.action) || '').toLowerCase();
      if (act !== 'send') return cnPostRaw(body);
      var p = CN_SEND_Q.then(function () { return cnPostRaw(body); });
      CN_SEND_Q = p.catch(function () { });
      return p;
    }""",
    '①-1 보내기 순차 큐',
)

rep(
    """    function cnTick() {
      if (!NETCALL.on || document.hidden) return;
      NETCALL.tick++;
      cnPost({ action: 'poll', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name, g: NETCALL.g, l: NETCALL.lang }).then(function (r) {""",
    """    /* 2026-12-16 — 자막 지연을 절반 이하로: 폴링 1.5초 → 0.6초.
       화면이 가려져도(앱 전환·화면 꺼짐) 3초에 한 번은 계속 폴링해 자막이 끊기지 않게 하고,
       복귀하는 순간 즉시 한 번 더 폴링합니다. */
    var CN_POLL_MS = 600;
    var CN_HIDDEN_POLL_MS = 3000;
    var cnLastPollAt = 0;
    function cnKnownPeers() {
      var now = Date.now();
      var out = [];
      var known = NETCALL.known || {};
      Object.keys(known).forEach(function (id) {
        if (now - known[id] > 300000) delete known[id];
        else out.push(id);
      });
      return out.slice(0, 24);
    }
    function cnTick() {
      if (!NETCALL.on) return;
      var now = Date.now();
      if (document.hidden && (now - (cnLastPollAt || 0)) < CN_HIDDEN_POLL_MS) return;
      cnLastPollAt = now;
      NETCALL.tick++;
      cnPost({ action: 'poll', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name, g: NETCALL.g, l: NETCALL.lang,
        peers: cnKnownPeers() }).then(function (r) {""",
    '①-2 폴링 0.6초·가려짐 대응',
)

rep(
    """        NETCALL.timer = setInterval(cnTick, 1500);""",
    """        NETCALL.timer = setInterval(cnTick, CN_POLL_MS);""",
    '①-3 폴링 주기 적용',
)

rep(
    """    function cnSyncPeers(peers) {
      var ids = {};
      NETCALL.peerG = NETCALL.peerG || {}; NETCALL.peerLang = NETCALL.peerLang || {};""",
    """    function cnSyncPeers(peers) {
      var ids = {};
      NETCALL.peerG = NETCALL.peerG || {}; NETCALL.peerLang = NETCALL.peerLang || {};
      NETCALL.known = NETCALL.known || {};
      (peers || []).forEach(function (p) { if (p && p.id) NETCALL.known[p.id] = Date.now(); });""",
    '①-4 최근 참가자 기억',
)

# ───────────────────────────────────────────────────────────────
# ③ 창 닫기 sendBeacon 즉시 퇴장
# ───────────────────────────────────────────────────────────────
rep(
    """    function cnJoinSend() {""",
    """    /* 2026-12-16 — 창을 닫는 순간 '나갔습니다(bye)'를 즉시 알립니다.
       sendBeacon 은 페이지가 사라져도 전송이 보장되어, 상대 목록에서 바로 빠집니다. */
    function cnByeBeacon() {
      try {
        if (!(NETCALL && NETCALL.on && NETCALL.room && NETCALL.me)) return;
        if (NETCALL.byeSent) return;
        NETCALL.byeSent = true;
        var payload = JSON.stringify({ action: 'bye', room: NETCALL.room, me: NETCALL.me });
        if (navigator.sendBeacon) {
          /* sendBeacon 은 CORS 안전 타입(text/plain)만 허용 — 본문은 그대로 JSON 입니다 */
          var bl = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
          if (navigator.sendBeacon(API + '/ai/call/signal', bl)) return;
        }
        fetch(API + '/ai/call/signal', {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: payload, keepalive: true
        }).catch(function () { });
      } catch (e) { }
    }
    function cnJoinSend() {""",
    '③-1 퇴장 비컨',
)

rep(
    """      window.addEventListener('pagehide', function () { INTERP.live = false; interpStopAudio(); interpStopRec(); });
      window.addEventListener('beforeunload', function () { INTERP.live = false; interpStopAudio(); interpStopRec(); });""",
    """      window.addEventListener('pagehide', function () {
        INTERP.live = false; interpStopAudio(); interpStopRec();
        try { cnByeBeacon(); } catch (e0) { }
      });
      window.addEventListener('beforeunload', function () {
        INTERP.live = false; interpStopAudio(); interpStopRec();
        try { cnByeBeacon(); } catch (e0) { }
      });
      /* 화면이 가려지면 마이크를 바로 끕니다(폰 배터리·사생활). 돌아오면 즉시 다시 듣고 폴링합니다. */
      try {
        document.addEventListener('visibilitychange', function () {
          if (document.hidden) { try { interpStopRec(); } catch (e0) { } }
          else {
            cnLastPollAt = 0;
            if (NETCALL && NETCALL.on) { try { cnTick(); } catch (e1) { } }
            try { interpLiveCheck(); } catch (e2) { }
          }
        });
      } catch (e3) { }""",
    '③-2 pagehide 퇴장 + 가려짐 처리',
)

# cnStart 에서 byeSent 초기화
rep(
    """      NETCALL.pcs = {}; NETCALL.fail = 0; NETCALL.tick = 0;
      NETCALL.token = (NETCALL.token || 0) + 1;""",
    """      NETCALL.pcs = {}; NETCALL.fail = 0; NETCALL.tick = 0; NETCALL.byeSent = false;
      NETCALL.token = (NETCALL.token || 0) + 1;""",
    '③-3 byeSent 초기화',
)

# ───────────────────────────────────────────────────────────────
# ⑤ 통역 음성 ON 시 원음 덕킹 복원
# ───────────────────────────────────────────────────────────────
rep(
    """      if (INTERP.voice) interpUnlock(); else interpStopAudio();
      interpPaint();
      toast(INTERP.voice ? t1('🔊 통역 음성을 켰어요 — 번역문을 부드러운 목소리로 읽어 드립니다') : t1('🔊 통역 음성을 껐어요'));""",
    """      if (INTERP.voice) {
        interpUnlock();
        /* 2026-12-16 — OFF→ON 했을 때 원음이 1.0 으로 남던 문제: 켜는 즉시 다시 덕킹합니다. */
        if (INTERP.live) interpDuck(interpRemoteVol());
      } else interpStopAudio();
      interpPaint();
      toast(INTERP.voice ? t1('🔊 통역 음성을 켰어요 — 번역문을 부드러운 목소리로 읽어 드립니다') : t1('🔊 통역 음성을 껐어요'));""",
    '⑤-3 음성 ON 덕킹',
)

# ───────────────────────────────────────────────────────────────
# 다국어 — 통화 화면에 남아 있던 한국어를 t1() 로
# ───────────────────────────────────────────────────────────────
rep(
    """        b.textContent = '🔗 방 초대 링크 복사';
        b.addEventListener('click', function () {
          var u = location.origin + '/ai/?call=' + encodeURIComponent(String(NETCALL.room).replace(/\\s+/g, '-'));
          if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('화상방 초대 링크를 복사했어요!'); });""",
    """        b.textContent = t1('🔗 방 초대 링크 복사');
        b.addEventListener('click', function () {
          var u = location.origin + '/ai/?call=' + encodeURIComponent(String(NETCALL.room).replace(/\\s+/g, '-'));
          if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast(t1('화상방 초대 링크를 복사했어요!')); });""",
    '다국어-1 방 초대 링크',
)

rep(
    """      if (btn) btn.textContent = eff === 'multi' ? '👥 다자간 분할 (' + n + '명)' : '⛶ 1:1 전체화면';""",
    """      if (btn) btn.textContent = eff === 'multi' ? t1('👥 다자간 분할 ({n}명)', { n: n }) : t1('⛶ 1:1 전체화면');""",
    '다국어-2 다자간 분할',
)

rep(
    """      var what = audio ? '음성 통화' : '화상 통화';
      el2.textContent = (audio ? '📞 ' : '📹 ') + who + what + (n > 0 ? ' · ' + (n + 1) + '명 연결' : ' · 대기 중');""",
    """      var what = audio ? t1('음성 통화') : t1('화상 통화');
      el2.textContent = (audio ? '📞 ' : '📹 ') + who + what
        + (n > 0 ? ' · ' + t1('{n}명 연결', { n: n + 1 }) : ' · ' + t1('대기 중'));""",
    '다국어-3 통화 제목',
)

rep(
    """      var who = nm ? (nm + '님과 ') : '';""",
    """      var who = nm ? (nm + t1('님과 ')) : '';""",
    '다국어-4 통화 제목 조사',
)

rep(
    """      var map = {
        'atomy-global': '🌐 글로벌 톡 회의실',
        'llano-estate': '🏠 부동산·경매 분석실',
        'myeongun-saju': '🔮 사주·운세 상담실',
        'llano-market': '🛒 라노마켓 미팅룸',
        'llano-jobs': '💼 일자리·창업 면접실'
      };""",
    """      var map = {
        'atomy-global': t1('🌐 글로벌 톡 회의실'),
        'llano-estate': t1('🏠 부동산·경매 분석실'),
        'myeongun-saju': t1('🔮 사주·운세 상담실'),
        'llano-market': t1('🛒 라노마켓 미팅룸'),
        'llano-jobs': t1('💼 일자리·창업 면접실')
      };""",
    '다국어-5 회의실 이름',
)

rep(
    """      toast(callLayoutMode === 'multi' ? '👥 다자간 분할 화면으로 바꿨어요' : '⛶ 1:1 전체화면으로 바꿨어요');""",
    """      toast(callLayoutMode === 'multi' ? t1('👥 다자간 분할 화면으로 바꿨어요') : t1('⛶ 1:1 전체화면으로 바꿨어요'));""",
    '다국어-6 화면 전환 토스트',
)

if src == orig:
    print('변경 없음(이미 모두 적용됨)')
else:
    io.open(P, 'w', encoding='utf-8').write(src)
    print('적용:', ', '.join(applied))
