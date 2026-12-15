#!/usr/bin/env python3
"""🎵 music.js — 2026-12-15 대표님 지시
  · AI 보컬 2곡(kpop·jazz) 채널에서 제거 → 조용한 연주 3곡(피아노·대초원·로파이)만 유지
  · 원하는 노래 검색 & 재생 (우리 서버 /ai/yt-search → 앱 안 미니 유튜브 플레이어)
  · 실시간 무료 라디오 (실제 HTTP 200/206 재생 확인된 스트림만) + 접속 국가별 1순위
  · 통화·읽어주기 시작 시 자동 일시정지 규칙 유지(유튜브는 iframe 을 내려 정지)
"""
import io, os, sys, re

D = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(D, 'music.js')
s = io.open(P, encoding='utf-8').read()
done = []

def rep(old, new, tag):
    global s
    if new.strip() and new in s:
        print('· %s: 이미 있음' % tag); return
    if old not in s:
        print('! %s: 앵커 없음' % tag); return
    s = s.replace(old, new, 1); done.append(tag)

# 1) AI 보컬 2곡 제거 (jazz, kpop)
m = re.search(r"\n    \{ k: 'jazz'.*?\n    \{ k: 'focus'", s, re.S)
if m:
    s = s[:m.start()] + "\n    { k: 'focus'" + s[m.end():]
    done.append('jazz 제거')
m = re.search(r",\n    \{ k: 'kpop'.*?\n  \];", s, re.S)
if m:
    s = s[:m.start()] + "\n  ];" + s[m.end():]
    done.append('kpop 제거')

# 2) 라디오 목록 (2026-12-15 curl 로 HTTP 200/206 · audio/* 확인한 스트림만)
RADIO = """
  /* ── 📻 실시간 무료 라디오 (2026-12-15 실측 HTTP 200/206 · audio 재생 확인된 스트림만) ──
     · 접속 국가(기본 국가 설정)에 맞는 채널이 목록 맨 위에 옵니다. */
  var RADIO = [
    { k: 'r-kpop', em: '🇰🇷', cc: 'KR', ko: 'K-POP 라디오', sub: '24시간 K-POP · 한국', url: 'https://antares.dribbcast.com/proxy/kpop?mp=/s' },
    { k: 'r-kr', em: '🎐', cc: 'KR', ko: '한국 음악 라디오', sub: '국악·재즈·로파이 · 한국', url: 'https://stream.yojosuknam.com/live.mp3' },
    { k: 'r-jpop', em: '🇯🇵', cc: 'JP', ko: 'J-POP 라디오', sub: '도쿄 · 시티팝·J-POP', url: 'https://radio.retroko.com/listen/retroko/radio.mp3' },
    { k: 'r-us', em: '🇺🇸', cc: 'US', ko: 'US Chill 라디오', sub: '팝·재즈·칠아웃 · 미국', url: 'https://stream.radioparadise.com/mellow-320' },
    { k: 'r-indie', em: '🎸', cc: 'US', ko: 'Indie Pop 라디오', sub: '인디팝 · SomaFM', url: 'https://ice6.somafm.com/indiepop-128-aac' },
    { k: 'r-uk', em: '🇬🇧', cc: 'GB', ko: 'UK Hits 라디오', sub: '캐피털 FM · 영국 팝', url: 'https://media-ssl.musicradio.com/CapitalUK' },
    { k: 'r-uk80s', em: '💿', cc: 'GB', ko: 'UK 80s 라디오', sub: '하트 80s · 영국', url: 'https://media-ssl.musicradio.com/Heart80sMP3' },
    { k: 'r-fr', em: '🇫🇷', cc: 'FR', ko: '프랑스 라디오', sub: '유럽1 · 프랑스 방송', url: 'https://europe1.lmn.fm/europe1.mp3' },
    { k: 'r-chanson', em: '🥐', cc: 'FR', ko: '샹송 라디오', sub: '셰리FM · 프랑스 팝', url: 'https://cdnradio.streamakaci.com/cheriefm1.mp3' },
    { k: 'r-de', em: '🇩🇪', cc: 'DE', ko: '독일 라디오', sub: 'MANGORADIO · 독일 팝', url: 'https://mangoradio.stream.laut.fm/mangoradio' },
    { k: 'r-th', em: '🇹🇭', cc: 'TH', ko: '태국 라디오', sub: 'Cool Fahrenheit · 태국 팝', url: 'https://coolism-web3rd.cdn.byteark.com/stream/1/' },
    { k: 'r-global', em: '🌍', cc: '', ko: '글로벌 라디오', sub: 'Radio Paradise · 세계 팝', url: 'https://stream.radioparadise.com/aac-320' }
  ];
"""
rep("  /* ── 말로 알아듣기 (27개국) ── */", RADIO + "\n  /* ── 말로 알아듣기 (27개국) ── */", '라디오 목록')

# 3) 채널 조회·이동을 연주 3곡 + 라디오 전체로
rep("  function chOf(k) { for (var i = 0; i < CH.length; i++) { if (CH[i].k === k) return CH[i]; } return null; }",
    """  function ALLCH() { return CH.concat(RADIO); }
  function chOf(k) { var A = ALLCH(); for (var i = 0; i < A.length; i++) { if (A[i].k === k) return A[i]; } return null; }
  /* 접속 국가(기본 국가 설정) — 그 나라 라디오가 목록 맨 위로 */
  function myCC() {
    try { var c = localStorage.getItem('llano.one.country.v1'); if (c) return String(c).toUpperCase(); } catch (e) { }
    var n = ''; try { n = String(navigator.language || 'ko').toLowerCase(); } catch (e) { n = 'ko'; }
    var M = { ko: 'KR', en: 'US', ja: 'JP', zh: 'CN', 'zh-tw': 'TW', th: 'TH', vi: 'VN', id: 'ID', ms: 'MY', tl: 'PH', km: 'KH', mn: 'MN', kk: 'KZ', ru: 'RU', es: 'ES', pt: 'BR', de: 'DE', fr: 'FR', it: 'IT', nl: 'NL', pl: 'PL', tr: 'TR', ar: 'SA', hi: 'IN', bn: 'BD', ur: 'PK', uz: 'UZ' };
    return M[n] || M[n.slice(0, 2)] || 'KR';
  }
  function radioSorted() {
    var cc = myCC();
    var a = RADIO.slice().sort(function (x, y) {
      var sx = (x.cc === cc ? 0 : (x.cc ? 1 : 2)), sy = (y.cc === cc ? 0 : (y.cc ? 1 : 2));
      return sx - sy;
    });
    return a;
  }""", '채널 조회·국가 정렬')

# 4) 라디오/유튜브 재생 지원
rep("""  function startChannel(k, silent) {
    var c = chOf(k) || chOf('kpop');""",
    """  function stopYt() {
    var b = document.getElementById('ytBox');
    if (!b) return;
    b.hidden = true;
    b.innerHTML = '';
    try { window.__lmYt = null; } catch (e) { }
  }
  function startChannel(k, silent) {
    var c = chOf(k) || chOf('steppe');""", '유튜브 정지 + 기본 채널')

rep("""    var a = audio();
    retry = 0;
    var key = 'b' + VER + ':' + c.f;
    if (a.getAttribute('data-key') !== key) {
      a.setAttribute('data-key', key);
      a.src = BASE + c.f + '?v=' + VER;
      a.load();
    }""",
    """    stopYt();
    var a = audio();
    retry = 0;
    var key = 'b' + VER + ':' + (c.url || c.f);
    if (a.getAttribute('data-key') !== key) {
      a.setAttribute('data-key', key);
      a.src = c.url ? c.url : (BASE + c.f + '?v=' + VER);
      a.loop = !c.url;
      a.load();
    }""", '라디오 주소 재생')

# 5) 블록(통화·읽기) 시작 시 유튜브도 멈춤
rep("""    if (!had && AU && !AU.paused) { try { AU.pause(); } catch (e) { } }
    paint();""",
    """    if (!had && AU && !AU.paused) { try { AU.pause(); } catch (e) { } }
    if (!had) stopYt();      /* 유튜브 미니 플레이어도 함께 멈춥니다 */
    paint();""", '블록 시 유튜브 정지')

# 6) 유튜브 검색·재생 함수 (음악 시트/바 안에서)
YT = """
  /* ══════════ 🔎 원하는 노래 검색 → 앱 안 미니 유튜브 플레이어 ══════════ */
  var YT_API = 'https://llano-api.djh22321.workers.dev';
  function ytBoxEl() {
    var b = document.getElementById('ytBox');
    if (b) return b;
    b = el('div', 'yt-mini');
    b.id = 'ytBox'; b.hidden = true;
    document.body.appendChild(b);
    return b;
  }
  function ytPlay(v, q) {
    if (!v || !v.id) return false;
    st.want = true;
    try { if (AU) { AU.pause(); } } catch (e) { }
    var b = ytBoxEl();
    b.hidden = false;
    b.innerHTML =
      '<div class="yt-bar"><b>▶ ' + esc(v.title || q || '') + '</b>' +
      '<a href="https://www.youtube.com/watch?v=' + esc(v.id) + '" target="_blank" rel="noopener">유튜브 ↗</a>' +
      '<button type="button" id="ytClose" aria-label="닫기">✕</button></div>' +
      '<div class="yt-frame"><iframe src="https://www.youtube.com/embed/' + esc(v.id) + '?autoplay=1&playsinline=1&rel=0" ' +
      'title="' + esc(v.title || 'YouTube') + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
    var cl = b.querySelector('#ytClose');
    if (cl) cl.addEventListener('click', function () { stopYt(); st.want = false; paint(); });
    st.ch = 'yt';
    paintYt(v.title || q || '');
    note('🎵 ' + (v.title || q || '') + ' · ' + t('유튜브에서 재생합니다'));
    return true;
  }
  function paintYt(title) {
    if (UI.bar) UI.bar.hidden = false;
    if (UI.emo) UI.emo.textContent = '▶️';
    if (UI.title) UI.title.textContent = title;
    if (UI.sub) UI.sub.textContent = t('YouTube 미니 플레이어');
    if (UI.play) UI.play.textContent = '❚❚';
  }
  function ytSearch(q, auto) {
    q = String(q || '').trim();
    if (!q) return Promise.resolve([]);
    return fetch(YT_API + '/ai/yt-search?q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.videos) || []; })
      .catch(function () { return []; });
  }
  function ytSearchPlay(q) {
    note('🔎 ' + q + ' · ' + t('노래를 찾는 중…'));
    ytSearch(q).then(function (v) {
      if (v && v.length) { ytPlay(v[0], q); return; }
      note('😔 ' + q + ' · ' + t('노래를 찾지 못했어요 — 유튜브에서 직접 찾아 주세요'));
      try { window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank'); } catch (e) { }
    });
  }
  function renderYtResults(list, q) {
    var box = document.getElementById('msYtRes');
    if (!box) return;
    if (!list || !list.length) { box.innerHTML = '<div class="yt-none">' + esc(t('찾지 못했어요 — 다른 말로 검색해 보세요')) + '</div>'; return; }
    box.innerHTML = list.slice(0, 8).map(function (v, i) {
      return '<button type="button" class="yt-row" data-yti="' + i + '"><span class="yt-th"><img src="' + esc(v.thumb || '') + '" alt="" loading="lazy"></span>' +
        '<span class="yt-tx"><b>' + esc(v.title || '') + '</b><i>' + esc((v.channel || '') + (v.dur ? ' · ' + v.dur : '')) + '</i></span></button>';
    }).join('');
    box.__list = list;
    Array.prototype.forEach.call(box.querySelectorAll('[data-yti]'), function (b) {
      b.addEventListener('click', function () {
        var v = list[+b.getAttribute('data-yti')];
        if (v) { ytPlay(v, q); if (UI.sheet) close(); }
      });
    });
  }
"""
rep("  function buildSheet() {", YT + "\n  function buildSheet() {", '유튜브 검색·재생')

# 7) 시트에 검색창 + 라디오 섹션
rep("""    var cards = CH.map(function (c) {
      return '<button class="mplay-ch" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');""",
    """    var cards = CH.map(function (c) {
      return '<button class="mplay-ch" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');
    var rad = radioSorted().map(function (c) {
      return '<button class="mplay-ch radio" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');""", '라디오 카드')

rep("""      '<p class="sheet-sub">' + esc(t('저작권 걱정 없는 자체 제작 5채널 · AAC 256kbps 48kHz 스테레오 · -14 LUFS 스튜디오 마스터')) + '</p>' +""",
    """      '<form class="yt-form" id="msYtForm" autocomplete="off"><input id="msYtQ" maxlength="80" placeholder="' + esc(t('노래·가수 검색 (임영웅, 아이유 밤편지, YOASOBI)')) + '"><button type="submit">🔎</button></form>' +
      '<div class="yt-res" id="msYtRes" hidden></div>' +
      '<p class="sheet-sub">' + esc(t('조용한 연주 3곡 · 나라별 실시간 라디오 · 원하는 노래는 유튜브에서 바로')) + '</p>' +""", '검색창')

rep("""      '<div class="mplay-chs">' + cards + '</div>' +""",
    """      '<div class="mplay-sec">🎹 ' + esc(t('조용한 연주')) + '</div><div class="mplay-chs">' + cards + '</div>' +
      '<div class="mplay-sec">📻 ' + esc(t('실시간 라디오 (내 나라 우선)')) + '</div><div class="mplay-chs">' + rad + '</div>' +""", '라디오 섹션')

rep("""    sh.querySelector('#msVol').addEventListener('input', function () { setVol(+this.value); });""",
    """    sh.querySelector('#msVol').addEventListener('input', function () { setVol(+this.value); });
    var yf = sh.querySelector('#msYtForm');
    if (yf) yf.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (sh.querySelector('#msYtQ').value || '').trim();
      if (!q) { try { sh.querySelector('#msYtQ').focus(); } catch (err) { } return; }
      var box = sh.querySelector('#msYtRes'); if (box) { box.hidden = false; box.innerHTML = '<div class="yt-none">' + t('찾는 중…') + '</div>'; }
      ytSearch(q).then(function (list) { renderYtResults(list, q); });
    });""", '검색 이벤트')

# 8) 말로: 채널에 없는 “○○ 노래 틀어줘” → 유튜브 검색·재생
rep("""    if (hasNoun) {
      if (wantStop && !wantPlay) { if (playing() || st.want) { stopUser(); return true; } return false; }
      if (wantPlay) { startChannel(st.ch || 'kpop'); return true; }""",
    """    if (hasNoun) {
      if (wantStop && !wantPlay) { if (playing() || st.want) { stopUser(); return true; } return false; }
      /* “임영웅 노래 틀어줘 / 아이유 밤편지 틀어줘” — 채널에 없는 곡은 유튜브에서 바로 찾아 재생 */
      var q2 = t0.replace(/(노래|곡|음악|뮤직|song|music|音楽|曲|音乐|música|musique|musik|музыка|أغنية|गाना|เพลง|nhạc|lagu|müzik)/g, ' ')
        .replace(/(틀어\s*줘|틀어|켜\s*줘|켜|재생|들려\s*줘|들려|play|put on|stream|再生|流して|播放|reproducir|pon|jouer|spielen|включи|شغل|चला|เล่น|phát|putar|çal)/g, ' ')
        .replace(/\\s+/g, ' ').trim();
      if (q2.length >= 2) { ytSearchPlay(q2); return true; }
      if (wantPlay) { startChannel(st.ch || 'steppe'); return true; }""", '말로 유튜브 검색')

# 9) step() 도 전체 채널
rep("""  function step(dir) {
    var i = 0;
    for (var j = 0; j < CH.length; j++) { if (CH[j].k === st.ch) i = j; }
    var n = CH[(i + dir + CH.length) % CH.length];
    startChannel(n.k);
  }""",
    """  function step(dir) {
    var A = ALLCH();
    var i = 0;
    for (var j = 0; j < A.length; j++) { if (A[j].k === st.ch) i = j; }
    var n = A[(i + dir + A.length) % A.length];
    startChannel(n.k);
  }""", '다음/이전 곡')

# 10) toggle 기본 채널
rep("    else startChannel(st.ch || 'kpop');", "    else startChannel(st.ch || 'steppe');", 'toggle 기본 채널')

# 11) 5채널 문구 → 새 구성
s = s.replace("'5채널 · 스튜디오 음질'", "'연주 3곡 · 라디오 · 검색'")

io.open(P, 'w', encoding='utf-8').write(s)
print('완료:', ', '.join(done) if done else '변경 없음')
