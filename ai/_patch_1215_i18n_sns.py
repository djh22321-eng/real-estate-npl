#!/usr/bin/env python3
# 2026-12-15 — LLANO One 27개국 UI · SNS 자동번역 · 화상 자동 동시통역 · 첫 화면/설치/로고 정리
import io, re, sys

P = 'app.js'
s = io.open(P, encoding='utf-8').read()
orig = s
def rep(old, new, count=1, tag=''):
    global s
    if s.count(old) < 1:
        print('MISS[' + tag + ']:', old[:80].replace('\n', ' '))
        return False
    s = s.replace(old, new, count)
    return True

# ────────────────────────────────────────────────────────────────
# ① 첫 화면 — 로고 + 한 줄 슬로건 + 슬림 4대 카드 (초원이 시원하게 보이도록)
# ────────────────────────────────────────────────────────────────
old_welcome = """  function renderWelcome() {
    var nick = S.profile.nick ? esc(S.profile.nick) + '님' : '대표님';
    var w = el('div', 'welcome');
    w.innerHTML =
      '<div class="who"><span style="width:7px;height:7px;border-radius:50%;background:#17c07f;display:inline-block"></span> 라노 그룹 공식 AI · 24시간</div>' +
      '<h1>' + greetWord() + ', <span>' + nick + '</span><br>무엇이든 시키면 만들어 드립니다</h1>' +
      '<p>대화·사주·부동산·투자 레이더는 물론, 홈페이지·이미지·음성·문서까지 이 앱 안에서 바로 뽑아 드립니다.</p>';
    threadEl.appendChild(w);

    var grid = el('div', 'hero-grid');
    [
      { t: 'saju', e: '🔮', b: '사주·오늘운', i: '원국·대운·오늘 일진' },
      { t: 'estate', e: '🏠', b: '부동산 진단', i: '시세·권리·경매' },
      { t: 'invest', e: '📈', b: '코인·주식', i: '상승확률 %' },
      { t: 'make', e: '✨', b: '무엇이든 제작', i: '홈페이지·이미지·음성' }
    ].forEach(function (x) {
      var b = el('button', 'hero-card',
        '<span>' + x.e + '</span><b>' + x.b + '</b><i>' + x.i + '</i>');
      b.addEventListener('click', function () { toolStart(x.t); });
      grid.appendChild(b);
    });
    threadEl.appendChild(grid);

    var chips = el('div', 'chips');
    chips.style.cssText = 'max-width:720px;margin:14px auto 0;justify-content:center';
    ['오늘 내 운세 어때?', '지금 오를 코인 추천해 줘', '서울 강남구 역삼동 736 시세', '가을 한옥 카페 포스터 이미지 만들어 줘'].forEach(function (t) {
      var c = el('button', 'chip', esc(t));
      c.addEventListener('click', function () { send(t); });
      chips.appendChild(c);
    });
    threadEl.appendChild(chips);

    var note = el('p', 'hero-note', '라노 AI는 계산값(사주 엔진·실거래·실시간 시세)만 근거로 답합니다. 수치는 서버 계산값이며 투자 권유가 아닙니다.');
    threadEl.appendChild(note);
  }"""

new_welcome = """  /* 🌿 2026-12-15 첫 화면 — 로고 + 한 줄 슬로건만 남기고, 카드는 입력창 바로 위에 슬림하게.
     개인 이름(대표님·동호님)은 기본으로 쓰지 않습니다(전 세계 사용자 공통). */
  function t1(ko, vars) { try { return window.LLANO18 ? window.LLANO18.t(ko, vars) : ko; } catch (e) { return ko; } }
  function logoMarkUrl() {
    var l = '';
    try { l = document.body.getAttribute('data-logo') || ''; } catch (e) { l = ''; }
    if (l === 'dark') return '/ai/logo-mark-dark.png?v=20261215leaf';
    if (l === 'badge') return '/ai/icon-192.png?v=20';
    return '/ai/logo-mark-white.png?v=20261215leaf';
  }
  function renderWelcome() {
    var w = el('div', 'welcome');
    w.innerHTML =
      '<div class="hero-logo"><img src="' + logoMarkUrl() + '" alt="LLANO One" decoding="async"></div>' +
      '<p class="hero-slogan">' + t1('하나로 다 통하는 세상, 라노원 AI') + '</p>' +
      '<span class="hero-brand">LLANO One</span>';
    threadEl.appendChild(w);

    var grid = el('div', 'hero-grid slim');
    [
      { t: 'saju', e: '🔮', b: '사주·오늘운' },
      { t: 'estate', e: '🏠', b: '부동산 진단' },
      { t: 'invest', e: '📈', b: '코인·주식' },
      { t: 'make', e: '✨', b: '무엇이든 제작' }
    ].forEach(function (x) {
      var b = el('button', 'hero-slim', '<span>' + x.e + '</span><b>' + t1(x.b) + '</b>');
      b.title = t1(x.b);
      b.addEventListener('click', function () { toolStart(x.t); });
      grid.appendChild(b);
    });
    threadEl.appendChild(grid);

    var note = el('p', 'hero-note', t1('라노 AI는 계산값(사주 엔진·실거래·실시간 시세)만 근거로 답합니다. 수치는 서버 계산값이며 투자 권유가 아닙니다.'));
    threadEl.appendChild(note);
  }"""
rep(old_welcome, new_welcome, tag='welcome')

# ────────────────────────────────────────────────────────────────
# ② 상단 설치 버튼 제거 · 설치창 아이콘/QR/원클릭 설치
# ────────────────────────────────────────────────────────────────
rep("  $('#btnInstall').addEventListener('click', doInstall);\n", "  /* 2026-12-15 — 상단 중복 설치 버튼 제거: 메뉴란의 [📲 앱 설치] 하나만 남깁니다 */\n", tag='btnInstall-remove')
rep("        if (c && c.outcome === 'accepted') { $('#btnInstall').hidden = true; toast('📲 설치를 시작했습니다'); }",
    "        if (c && c.outcome === 'accepted') { toast(t1('📲 설치를 시작했습니다')); }", tag='btnInstall-ref')

old_do = """  function doInstall() {
    if (S.deferred) {"""
new_do = """  /* 🎨 설치 창 — 홈 화면에 생길 실제 앱 아이콘 미리보기(선택한 로고 연동) */
  function instIconSync() {
    var im = $('#instAppIcon');
    if (!im) return;
    var l = '';
    try { l = document.body.getAttribute('data-logo') || ''; } catch (e) { l = ''; }
    im.src = l === 'dark' ? '/ai/icon-mobius-dark.png?v=20261215leaf'
      : (l === 'badge' ? '/ai/icon-192.png?v=20' : '/ai/icon-mobius-white.png?v=20261215leaf');
  }
  /* 📲 QR 스캔(?install=1) → 설치 창 자동 오픈 + 원클릭 설치 버튼 */
  function instOneClick(on) {
    var box = document.querySelector('#sheetInstall .sheet-btns');
    if (!box) return;
    var b = $('#instOneClick');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'instOneClick';
      b.className = 'primary';
      b.textContent = '📲 지금 바로 설치하기';
      b.addEventListener('click', function () { doInstall(); });
      box.insertBefore(b, box.firstChild);
    }
    b.hidden = !on;
  }
  function doInstall() {
    try { instIconSync(); } catch (e0) {}
    try { instOneClick(!!S.deferred); } catch (e0) {}
    if (S.deferred) {"""
rep(old_do, new_do, tag='doInstall')

# ────────────────────────────────────────────────────────────────
# ③ 언어 적용 — 27개국 사전(LLANO18) 기반으로 전면 교체
# ────────────────────────────────────────────────────────────────
start = s.index('    function applyLang(lang) {')
end = s.index("    if ($('#langToggle') && $('#langBar')) {")
new_apply = r"""    /* ══════════════════════════════════════════════════════════
       🌍 2026-12-15 — 27개국 100% 언어 전환
       · i18n27.js 사전(LLANO18)이 화면의 모든 한국어를 바꿉니다.
       · 사전에 없는 동적 문구는 t1() 로 직접 번역합니다.
       ══════════════════════════════════════════════════════════ */
    var L18 = window.LLANO18 || null;
    function curLang() { return (L18 && L18.lang) || 'ko'; }
    function applyLang(lang) {
      var code = lang || 'ko';
      if (!L18 || !L18.langInfo(code)) code = 'ko';
      try { localStorage.setItem(DH_LS_LANG, code); } catch (e) {}
      try { localStorage.setItem('llano.one.lang.v1', code); } catch (e) {}
      if (L18) L18.setLang(code, { apply: false });

      var d = I18N[code] || I18N.en;
      var info = L18 ? L18.langInfo(code) : { label: '한국어', dir: 'ltr', speech: 'ko-KR' };
      document.documentElement.lang = code;
      document.documentElement.dir = info.dir || 'ltr';

      /* 언어 버튼 표시 */
      if ($('#langToggle')) $('#langToggle').textContent = '🌐 ' + t1('27개국 언어') + ' · ' + info.label + ' ▾';
      $$('#langBar button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-lang') === code); });

      /* 상단 부제 — 개인 이름은 사용자가 저장한 경우에만 */
      if ($('#topSub')) $('#topSub').textContent = (S.profile && S.profile.nick ? S.profile.nick + ' · ' : '') + t1('24시간 토탈 AI SNS');
      if ($('#btnTopCall')) $('#btnTopCall').textContent = t1('📹 통화');

      /* 좌측 툴 11개 — 사전에 없는 신규 툴까지 포함 */
      $$('#toolList .tool').forEach(function (btn) {
        var bEl = btn.querySelector('b'), iEl = btn.querySelector('i');
        if (bEl && bEl.__ko == null) bEl.__ko = bEl.textContent;
        if (iEl && iEl.__ko == null) iEl.__ko = iEl.textContent;
        if (bEl && bEl.__ko) bEl.textContent = t1(bEl.__ko);
        if (iEl && iEl.__ko) iEl.textContent = t1(iEl.__ko);
      });

      /* SNS 방 이름·부제 (기본 시드 방은 사전 번역) */
      try { if (typeof snsLocalizeRooms === 'function') snsLocalizeRooms(); } catch (e) {}
      /* 첫 화면 다시 그리기 */
      try { if (!S.thread.length) renderThread(); } catch (e) {}
      try { if (typeof renderSns === 'function') renderSns(); } catch (e) {}
      try { if (typeof renderQuickbar === 'function') renderQuickbar(); } catch (e) {}
      try { instIconSync(); } catch (e) {}
      try { if (typeof interpApplyLang === 'function') interpApplyLang(); } catch (e) {}

      /* 남은 한국어(사전에 없는 것)를 화면 전체에서 한 번 더 훑습니다 */
      try { if (L18) L18.apply(document.body); } catch (e) {}

      document.title = 'LLANO One · ' + info.label;
    }
"""
s = s[:start] + new_apply + s[end:]

# ④ 언어 버튼 클릭 — 토스트도 번역
rep("""        toast('Language: ' + b.textContent);""", """        toast(t1('Language: ') + b.textContent);""", tag='langToast')

# ⑤ 27개국 언어 토글 문구(사전 키 추가를 위해 '27개국 언어' 사용)
# ⑥ SNS 번역 ON/OFF 토글 — 실제 번역 연동
old_trans = """    if ($('#snsTransBtn')) {
      var transOn = true;
      $('#snsTransBtn').addEventListener('click', function () {
        transOn = !transOn;
        this.textContent = transOn ? '🌐 번역 ON' : '🌐 번역 OFF';
        toast(transOn ? 'SNS 자동 번역이 켜졌어요!' : 'SNS 자동 번역이 꺼졌어요.');
      });
    }"""
new_trans = """    if ($('#snsTransBtn')) {
      $('#snsTransBtn').addEventListener('click', function () {
        snsTransOn = !snsTransOn;
        this.textContent = snsTransOn ? t1('🌐 번역 ON') : t1('🌐 번역 OFF');
        this.classList.toggle('on', snsTransOn);
        toast(snsTransOn ? t1('SNS 자동 번역이 켜졌어요!') : t1('SNS 자동 번역이 꺼졌어요.'));
        renderSns();
      });
    }"""
rep(old_trans, new_trans, tag='transToggle')

# ⑦ applyLang 뒤에 SNS 번역 상태 초기화(전역 선언)
rep("""    function saveSns() { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {} }""",
    """    function saveSns() { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {} }
    /* ══════════════════════════════════════════════════════════
       🌐 2026-12-15 SNS 자동 번역 — 새 메시지 + 이미 떠 있는 과거 메시지까지
       · 현재 언어와 같은 언어면 호출 없음 · 한 번 번역한 문장은 localStorage 캐시(비용 0)
       ══════════════════════════════════════════════════════════ */
    var snsTransOn = true;
    var SNS_TR_LS = 'llano.tr.cache.v1';
    var SNS_TR = {};
    try { SNS_TR = JSON.parse(localStorage.getItem(SNS_TR_LS) || '{}') || {}; } catch (e) { SNS_TR = {}; }
    var snsTrQueue = {}, snsTrTimer = null, snsTrBusy = false;
    function trCacheKey(lang, txt) { return lang + '\\u0001' + txt; }
    function trCached(lang, txt) { return SNS_TR[trCacheKey(lang, txt)] || ''; }
    function trStore(lang, txt, out) {
      SNS_TR[trCacheKey(lang, txt)] = out;
      var keys = Object.keys(SNS_TR);
      if (keys.length > 600) { keys.slice(0, keys.length - 600).forEach(function (k) { delete SNS_TR[k]; }); }
      try { localStorage.setItem(SNS_TR_LS, JSON.stringify(SNS_TR)); } catch (e) {}
    }
    /* 문자 체계로 언어를 빠르게 알아봅니다 — 같은 언어면 서버를 부르지 않습니다 */
    function guessLang(txt) {
      var t = String(txt || '');
      if (!t) return '';
      if (/[\\uac00-\\ud7a3\\u1100-\\u11ff]/.test(t)) return 'ko';
      if (/[\\u3040-\\u30ff]/.test(t)) return 'ja';
      if (/[\\u0e00-\\u0e7f]/.test(t)) return 'th';
      if (/[\\u1780-\\u17ff]/.test(t)) return 'km';
      if (/[\\u0600-\\u06ff]/.test(t)) return /[\\u067e\\u0686\\u0698\\u06af]/.test(t) ? 'ur' : 'ar';
      if (/[\\u0900-\\u097f]/.test(t)) return 'hi';
      if (/[\\u0980-\\u09ff]/.test(t)) return 'bn';
      if (/[\\u4e00-\\u9fff]/.test(t)) return 'zh';
      if (/[\\u0400-\\u04ff]/.test(t)) return 'ru';
      if (/[a-zA-Z]/.test(t)) return 'en';
      return '';
    }
    function needTr(txt, lang) {
      var g = guessLang(txt);
      if (!g) return false;
      if (g === lang) return false;
      if (lang === 'zh-TW' && g === 'zh') return true;
      if (lang === 'zh' && g === 'zh') return false;
      if ((g === 'ar' || g === 'ur') && (lang === 'ar' || lang === 'ur')) return false;
      return true;
    }
    function trText(lang, txt) {
      return fetch(API + '/ai/tr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: txt, to: lang })
      }).then(function (r) { return r.json(); })
        .then(function (j) { return (j && j.ok) ? String(j.out || '') : ''; })
        .catch(function () { return ''; });
    }
    /* 대기열에 모아 한 번에(최대 20문장) 번역 — 호출·비용 최소화 */
    function snsTranslatePending() {
      if (!snsTransOn) return;
      var lang = curLang();
      if (lang === 'ko' && !snsTrQueue.__any) { /* 한국어 사용자는 외국어만 번역 */ }
      var items = Object.keys(snsTrQueue);
      if (!items.length) return;
      var batch = items.slice(0, 20);
      batch.forEach(function (k) { delete snsTrQueue[k]; });
      var grouped = {};
      batch.forEach(function (k) { grouped[k] = trCached(lang, k); });
      var todo = batch.filter(function (k) { return !grouped[k]; });
      if (!todo.length) { renderSns(); return; }
      snsTrBusy = true;
      fetch(API + '/ai/tr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: todo, to: lang })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.ok && Array.isArray(j.out)) {
          todo.forEach(function (k, i) { if (j.out[i]) trStore(lang, k, j.out[i]); });
        }
      }).catch(function () {}).then(function () {
        snsTrBusy = false;
        try { renderSns(); } catch (e) {}
        if (Object.keys(snsTrQueue).length) setTimeout(snsTranslatePending, 260);
      });
    }
    function snsTranslateNow(k) {
      if (snsTrQueue[k]) return;
      snsTrQueue[k] = 1;
      if (snsTrTimer) return;
      snsTrTimer = setTimeout(function () { snsTrTimer = null; snsTranslatePending(); }, 240);
    }
    /* 기본 시드 방·메시지 제목을 지금 언어로 (서버에 저장된 방 이름은 그대로) */
    function snsLocalizeRooms() {
      [{ id: 'global', t: '🌏 글로벌 오픈톡', s: '전 세계 LLANO 친구들과 실시간 대화' },
       { id: 'invest', t: '📈 투자·부동산 톡', s: '실시간 종목·경매 정보 공유방' },
       { id: 'saju', t: '🔮 사주·운세 소통방', s: '오늘의 일진·궁합 이야기방' }].forEach(function (x) {
        var r = snsRooms.filter(function (y) { return y.id === x.id; })[0];
        if (r) { r.title = t1(x.t); r.sub = t1(x.s); }
      });
    }""", tag='snsTrEngine')

# ⑧ renderSns — 말풍선 아래 번역 줄 + 원문/번역 전환
old_render = """      (cur.msgs || []).forEach(function (m) {
        var d = document.createElement('div');
        d.className = 'sns-msg ' + (m.me ? 'me' : 'other');
        var body = m.img ? ('<img src="' + esc(m.img) + '" alt="첨부사진">' + (m.text ? '<div style="margin-top:4px">' + esc(m.text) + '</div>' : '')) : esc(m.text);
        d.innerHTML = '<small>' + esc(m.who) + ' · ' + esc(m.at || '') + '</small><div class="sb">' + body + '</div>';
        if (m.text) {
          var tb = document.createElement('button');
          tb.type = 'button';
          tb.className = 'sns-tts';
          tb.textContent = '🔊 읽어주기';
          tb.addEventListener('click', function () { speakText(m.text); });
          d.appendChild(tb);
        }
        box.appendChild(d);
      });"""
new_render = """      var lang2 = curLang();
      (cur.msgs || []).forEach(function (m) {
        var d = document.createElement('div');
        d.className = 'sns-msg ' + (m.me ? 'me' : 'other');
        var body = m.img ? ('<img src="' + esc(m.img) + '" alt="첨부사진">' + (m.text ? '<div style="margin-top:4px">' + esc(m.text) + '</div>' : '')) : esc(m.text);
        d.innerHTML = '<small>' + esc(m.who) + ' · ' + esc(m.at || '') + '</small><div class="sb">' + body + '</div>';
        /* 🌐 번역 줄 — 같은 언어면 원문 하나, 다른 언어면 번역문을 말풍선 아래에 */
        if (m.text && m.img !== undefined && String(m.text).trim() && !/^📎|^📷/.test(String(m.text).trim())) {
          var showTr = snsTransOn;
          var tr = trCached(lang2, m.text);
          var flip = lang2 + '\\u0002' + m.text;
          if (showTr && needTr(m.text, lang2)) {
            var line = document.createElement('div');
            line.className = 'sns-tr' + (tr ? '' : ' loading') + (m._trFlip ? ' orig' : '');
            if (!tr) {
              line.innerHTML = '<b>' + esc(t1('번역 중…')) + '</b>' + esc(t1('번역 중…'));
              snsTranslateNow(m.text);
            } else {
              line.innerHTML = '<b>' + esc(t1('번역')) + ' · ' + esc(langLabel(guessLang(m.text))) + ' → ' + esc(langLabel(lang2)) + '</b>' + esc(tr);
            }
            line.title = t1('누르면 원문과 번역이 바뀝니다');
            line.addEventListener('click', function () {
              m._trFlip = !m._trFlip;
              var sb = d.querySelector('.sb');
              if (m._trFlip) {
                sb.innerHTML = esc(tr || t1('번역 중…'));
                line.className = 'sns-tr orig';
                line.innerHTML = '<b>' + esc(t1('원문')) + '</b>' + esc(m.text);
              } else {
                sb.innerHTML = body;
                line.className = 'sns-tr';
                line.innerHTML = '<b>' + esc(t1('번역')) + ' · ' + esc(langLabel(guessLang(m.text))) + ' → ' + esc(langLabel(lang2)) + '</b>' + esc(tr);
              }
            });
            d.appendChild(line);
          }
        }
        if (m.text) {
          var tb = document.createElement('button');
          tb.type = 'button';
          tb.className = 'sns-tts';
          tb.textContent = t1('🔊 읽어주기');
          tb.addEventListener('click', function () { speakText(m.text); });
          d.appendChild(tb);
        }
        box.appendChild(d);
      });
      if (snsTransOn) { try { snsTranslatePending(); } catch (e) {} }
      try { if (L18) L18.apply(box); } catch (e) {}"""
rep(old_render, new_render, tag='renderSns')

# ⑨ 방 부제 + 인원 표기 번역
rep("""      if ($('#snsRoomSub')) $('#snsRoomSub').textContent = cur.sub + (friends.length ? ' · 친구 ' + friends.length + '명' : '');""",
    """      if ($('#snsRoomSub')) $('#snsRoomSub').textContent = t1(cur.sub) + (friends.length ? t1(' · 친구 {n}명', { n: friends.length }) : '');""", tag='roomSub')
rep("""      if (cnt) cnt.textContent = '👥 ' + snsMembers.length + '명';""",
    """      if (cnt) cnt.textContent = t1('👥 {n}명', { n: snsMembers.length });""", tag='memberCount')

# ⑩ 언어 이름 라벨 도우미 (번역 줄에 사용)
rep("""    function trCacheKey(lang, txt) { return lang + '\\u0001' + txt; }""",
    """    function langLabel(code) {
      try { var i = L18 && L18.langInfo(code); return i ? i.name : String(code || ''); } catch (e) { return String(code || ''); }
    }
    function trCacheKey(lang, txt) { return lang + '\\u0001' + txt; }""", tag='langLabel')

io.open(P, 'w', encoding='utf-8').write(s)
print('app.js 패치 완료 ·', len(orig), '→', len(s))
