#!/usr/bin/env python3
# 2026-12-15 (2) — 화상 자동 동시통역 · 로고 연동 · ?install=1 · 토스트 번역
import io
P = 'app.js'
s = io.open(P, encoding='utf-8').read()
n0 = len(s)
def rep(old, new, tag=''):
    global s
    if s.count(old) < 1:
        print('MISS[' + tag + ']', old[:70].replace('\n', ' ')); return False
    s = s.replace(old, new, 1); return True

# ① 로고 이름·연동(첫 화면·설치 아이콘 다시 그리기)
rep("    var LOGO_NAMES = { auto: '자동', white: '순백 뫼비우스', dark: '딥다크 뫼비우스', badge: '1안 원형 배지' };",
    "    var LOGO_NAMES = { auto: '자동', white: '순백 나뭇잎 L', dark: '딥다크 나뭇잎 L', badge: '1안 원형 배지' };", tag='logoNames')
rep("""      $$('#logoGrid button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-logo') === curLogo); });
      try { localStorage.setItem(LLANO_LS_LOGO, curLogo); } catch (e) {}""",
    """      $$('#logoGrid button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-logo') === curLogo); });
      try { localStorage.setItem(LLANO_LS_LOGO, curLogo); } catch (e) {}
      /* 🌿 첫 화면 로고·설치 아이콘 미리보기도 같은 로고로 */
      try {
        var wl = document.querySelector('.welcome .hero-logo img');
        if (wl) wl.src = logoMarkUrl();
        var ii = $('#instAppIcon');
        if (ii) ii.src = (eff === 'dark' ? '/ai/icon-mobius-dark.png?v=20261215leaf'
          : (eff === 'badge' ? '/ai/icon-192.png?v=20' : '/ai/icon-mobius-white.png?v=20261215leaf'));
      } catch (e0) {}""", tag='applyLogoHook')

# ② 토스트도 사전 번역(정확히 같은 문구만) — 한국어 잔여 최소화
rep("""  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;""",
    """  function toast(msg) {
    var t = $('#toast');
    try { if (window.LLANO18) msg = window.LLANO18.t(msg); } catch (e) {}
    t.textContent = msg; t.hidden = false;""", tag='toast')

# ③ 화상 자동 동시통역 엔진
anchor = "    try {\n      var cParam = new URLSearchParams(location.search).get('mode');\n      if (cParam === 'call') switchMode('call');\n    } catch (e) {}"
assert s.count(anchor) == 1
INTERP = r'''    /* ══════════════════════════════════════════════════════════════════════
       🌐 자동 동시통역 (2026-12-15) — 설정 없이 언어를 알아서 알아봅니다
         · 말하면(SpeechRecognition 연속 인식) / 입력하면(폴백) →
           언어 자동 감지 → 내 언어로 번역 → 화면 하단 자막 [원문] + [번역]
         · 🔊 통역 음성 ON 이면 /ai/tts 로 번역문을 바로 읽어 줍니다
         · /ai/call/signal kind='sub' 로 상대 기기에도 내 원문·번역이 전달됩니다
       ══════════════════════════════════════════════════════════════════════ */
    var INTERP = { on: true, voice: false, rec: null, recOn: false, seen: {}, mine: {}, lastAt: 0 };

    function interpOnline() { return !!(NETCALL && NETCALL.on && NETCALL.room && NETCALL.me); }
    function interpPeerIds() { return Object.keys((NETCALL && NETCALL.pcs) || {}); }

    function interpPaint() {
      var b1 = $('#btnInterp'), b2 = $('#btnInterpVoice');
      if (b1) {
        b1.textContent = INTERP.on ? t1('🌐 자동 동시통역 ON') : t1('🌐 자동 동시통역 OFF');
        b1.classList.toggle('on', INTERP.on);
        b1.classList.toggle('off', !INTERP.on);
      }
      if (b2) {
        b2.textContent = INTERP.voice ? t1('🔊 통역 음성 ON') : t1('🔊 통역 음성 OFF');
        b2.classList.toggle('on', INTERP.voice);
      }
      var ov = $('#interpOverlay');
      if (ov) ov.classList.toggle('off', !INTERP.on);
      var st = $('#ioState');
      if (st) st.textContent = INTERP.recOn ? t1('🎙️ 듣는 중…') : (INTERP.on ? t1('● 자동 인식 대기') : t1('● 꺼짐'));
      if ($('#interpInput')) $('#interpInput').placeholder = t1('말하거나 입력하면 자동으로 번역됩니다');
      if ($('#ioTitle')) $('#ioTitle').textContent = t1('자동 언어 감지 · 원문 + 번역');
      if ($('#ioEmpty')) $('#ioEmpty').textContent = t1('통역 자막이 여기에 표시됩니다');
      var mic = $('#btnInterpMic');
      if (mic) mic.classList.toggle('on', INTERP.recOn);
    }
    function interpApplyLang() { try { interpPaint(); } catch (e) {} }

    function interpAdd(kind, who, orig, tr, lang) {
      var box = $('#ioLines');
      if (!box) return null;
      var empty = $('#ioEmpty');
      if (empty) empty.remove();
      var d = document.createElement('div');
      d.className = 'io-line' + (kind === 'peer' ? ' peer' : '');
      var whoTxt = kind === 'peer' ? (t1('상대') + (who ? ' · ' + who : '')) : (t1('나') + (who ? ' · ' + who : ''));
      d.innerHTML = '<span class="io-who">' + esc(whoTxt) + (lang ? ' · ' + esc(langLabel(lang)) : '') + '</span>' +
        '<span class="io-orig">' + esc(orig) + '</span>' +
        (tr ? '<span class="io-tr"><b>' + esc(t1('번역')) + '</b>' + esc(tr) + '</span>' : '');
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;
      while (box.children.length > 40) box.removeChild(box.firstChild);
      return d;
    }
    function interpFill(lineEl, tr) {
      if (!lineEl || !tr) return;
      var o = lineEl.querySelector('.io-tr');
      if (o) { o.innerHTML = '<b>' + esc(t1('번역')) + '</b>' + esc(tr); return; }
      var sp = document.createElement('span');
      sp.className = 'io-tr';
      sp.innerHTML = '<b>' + esc(t1('번역')) + '</b>' + esc(tr);
      lineEl.appendChild(sp);
    }
    function interpTts(text, lang) {
      if (!INTERP.voice || !text) return;
      var lg = lang || curLang();
      fetch(API + '/ai/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: String(text).slice(0, 400), voice: 'coral', speed: 1.0, lang: lg })
      }).then(function (r) { if (!r.ok) throw new Error('tts'); return r.blob(); })
        .then(function (b) {
          var u = URL.createObjectURL(b);
          var au = new Audio(u);
          au.onended = function () { try { URL.revokeObjectURL(u); } catch (e) {} };
          au.play().catch(function () {});
        })
        .catch(function () {
          try {
            if ('speechSynthesis' in window) {
              var u2 = new SpeechSynthesisUtterance(String(text).slice(0, 300));
              u2.lang = (L18 && L18.langInfo(lg)) ? L18.langInfo(lg).speech : 'ko-KR';
              speechSynthesis.speak(u2);
            }
          } catch (e) {}
        });
    }
    function interpBroadcast(txt, tr, lang) {
      if (!interpOnline()) return;
      var ids = interpPeerIds();
      var body = { t: String(txt).slice(0, 300), tr: String(tr || '').slice(0, 400), lang: lang || '', who: (S.profile && S.profile.nick) || '' };
      ids.forEach(function (to) {
        cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: to, kind: 'sub', data: body });
      });
    }
    /* 내가 말한 것 — 감지 → 내 언어로 번역 → 자막 + (ON이면) 음성 */
    function interpMine(text) {
      text = String(text || '').trim();
      if (!text || !INTERP.on) return;
      var lang = curLang();
      var g = guessLang(text);
      var line = interpAdd('me', (S.profile && S.profile.nick) || t1('나'), text, '', g || lang);
      interpBroadcast(text, '', g || lang);
      if (!g || g === lang) { return; }
      trText(lang, text).then(function (tr) {
        if (!tr) return;
        interpFill(line, tr);
        trStore(lang, text, tr);
        interpTts(tr, lang);
        interpBroadcast(text, tr, g);
      });
    }
    /* 상대가 보낸 자막 — 내 언어로 번역해서 표시(필요하면 음성) */
    function interpPeer(payload) {
      if (!payload || !payload.t || !INTERP.on) return;
      var key = String(payload.t) + '|' + String(payload.lang || '');
      if (INTERP.seen[key] && Date.now() - INTERP.seen[key] < 20000) return;
      INTERP.seen[key] = Date.now();
      var lang = curLang();
      var g = String(payload.lang || guessLang(payload.t) || '');
      var mine = (S.profile && S.profile.nick) || '';
      if (payload.who && mine && payload.who === mine) return; /* 내가 보낸 자막은 한 번만 */
      var tr = (g && g === lang) ? '' : (payload.tr && payload.lang === lang ? payload.tr : trCached(lang, payload.t));
      var line = interpAdd('peer', payload.who || '', payload.t, tr, g);
      if (tr) { interpTts(tr, lang); return; }
      if (!g || g === lang) return;
      trText(lang, payload.t).then(function (out) {
        if (!out) return;
        interpFill(line, out);
        trStore(lang, payload.t, out);
        interpTts(out, lang);
      });
    }

    if ($('#btnInterp')) $('#btnInterp').addEventListener('click', function () {
      INTERP.on = !INTERP.on;
      interpPaint();
      toast(INTERP.on ? t1('🌐 자동 동시통역을 켰어요') : t1('🌐 자동 동시통역을 껐어요'));
      if (INTERP.on) interpStartRec();
    });
    if ($('#btnInterpVoice')) $('#btnInterpVoice').addEventListener('click', function () {
      INTERP.voice = !INTERP.voice;
      interpPaint();
      toast(INTERP.voice ? t1('🔊 통역 음성을 켰어요 — 번역문을 읽어 드립니다') : t1('🔊 통역 음성을 껐어요'));
    });
    if ($('#ioClear')) $('#ioClear').addEventListener('click', function () {
      var box = $('#ioLines');
      if (box) box.innerHTML = '<p class="io-empty" id="ioEmpty">' + esc(t1('통역 자막이 여기에 표시됩니다')) + '</p>';
    });
    if ($('#interpForm')) $('#interpForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#interpInput');
      var v = (inp.value || '').trim();
      if (!v) return;
      inp.value = '';
      interpMine(v);
    });

    function interpStopRec() {
      if (INTERP.rec) { try { INTERP.rec.stop(); } catch (e) {} }
      INTERP.recOn = false;
      interpPaint();
    }
    function interpStartRec() {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        if ($('#interpInput')) $('#interpInput').focus();
        toast(t1('이 브라우저는 음성 인식을 지원하지 않습니다 — 아래에 입력해 주세요'));
        return;
      }
      if (INTERP.recOn && INTERP.rec) { interpStopRec(); return; }
      var rec = new SR();
      rec.lang = (L18 && L18.langInfo(curLang())) ? L18.langInfo(curLang()).speech : 'ko-KR';
      rec.continuous = true;
      rec.interimResults = true;
      var said = '';
      rec.onresult = function (ev) {
        var fin = '', interim = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) fin += ev.results[i][0].transcript;
          else interim += ev.results[i][0].transcript;
        }
        if (fin) {
          said = '';
          interpMine(fin);
          if ($('#interpInput')) $('#interpInput').value = '';
        } else if (interim && $('#interpInput')) {
          $('#interpInput').value = interim;
        }
      };
      rec.onerror = function (e) {
        INTERP.recOn = false; interpPaint();
        if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) toast(t1('마이크 권한을 허용해 주세요'));
      };
      rec.onend = function () {
        INTERP.recOn = false; interpPaint();
        /* 통역이 켜져 있으면 계속 듣습니다(끊겨도 다시) */
        if (INTERP.on && $('#callView') && !$('#callView').hidden) {
          setTimeout(function () { if (INTERP.on && !INTERP.recOn) interpStartRec(); }, 700);
        }
      };
      try {
        rec.start();
        INTERP.rec = rec;
        INTERP.recOn = true;
        interpPaint();
      } catch (e2) { INTERP.recOn = false; interpPaint(); }
    }
    if ($('#btnInterpMic')) $('#btnInterpMic').addEventListener('click', function () {
      if (!INTERP.on) { INTERP.on = true; interpPaint(); }
      interpStartRec();
    });
    /* 통화 화면에 들어오면 자동으로 듣기 시작(통역 기본 ON) */
    try {
      var interpObs = new MutationObserver(function () {
        var v = $('#callView');
        if (v && !v.hidden) {
          if (INTERP.on && !INTERP.recOn) interpStartRec();
        } else if (INTERP.recOn) { interpStopRec(); }
      });
      if ($('#callView')) interpObs.observe($('#callView'), { attributes: true, attributeFilter: ['hidden'] });
    } catch (e) {}
    interpPaint();

'''
s = s.replace(anchor, INTERP + anchor, 1)

# ④ 상대 자막 수신 — cnOnSignal 에 'sub' 처리 추가
rep("""      } else if (sig.k === 'bye') cnDrop(sig.f);""",
    """      } else if (sig.k === 'sub') {
        try { interpPeer(sig.d || {}); } catch (e0) {}
      } else if (sig.k === 'bye') cnDrop(sig.f);""", tag='signalSub')

# ⑤ ?install=1 → 설치 창 자동 오픈 / ?lang= 강제 언어
rep("""    try {
      var cParam = new URLSearchParams(location.search).get('mode');
      if (cParam === 'call') switchMode('call');
    } catch (e) {}""",
    """    try {
      var cParam = new URLSearchParams(location.search).get('mode');
      if (cParam === 'call') switchMode('call');
    } catch (e) {}
    /* 📲 QR 스캔(llanoone.com/ai/?install=1) → 설치 창 바로 열기 */
    try {
      var spI = new URLSearchParams(location.search);
      if (spI.get('install') === '1') {
        setTimeout(function () {
          try { doInstall(); } catch (e) {}
          try { if ($('#sheetInstall')) $('#sheetInstall').hidden = false; } catch (e) {}
          try { instOneClick(!!S.deferred); } catch (e) {}
        }, 900);
      }
      var spL = (spI.get('lang') || '').toLowerCase();
      if (spL && L18 && L18.langInfo(spL)) applyLang(spL);
    } catch (e) {}""", tag='installParam')

io.open(P, 'w', encoding='utf-8').write(s)
print('2차 패치 완료', n0, '→', len(s))
