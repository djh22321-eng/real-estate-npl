/* ══════════════════════════════════════════════════════════════════════════
   라노 CEO 관제실 · 🛰️ 위성 ↔ 📺 유튜브 · TV 전환  (sat_tv.js · 2026-12-13)
   대표님 지시 — "위성 화면에서 유튜브·실시간 뉴스 TV 를 바로 보게 해 줘."
   · 위성 화면 바로 위에 [🛰️ 위성 보기] ↔ [📺 유튜브 · TV] 전환 바
   · TV 를 고르면 위성 화면과 같은 자리·크기에 유튜브 플레이어가 뜹니다
   · 위성 보기로 돌리면 유튜브를 즉시 멈추고(iframe 해제) 위성 지도로 복귀
   · 원클릭 채널 + 자유 입력(링크·영상 ID·검색어)
   · 배경음악·라디오가 켜져 있으면 TV 시작 때 한 번 멈추고, 비서가 켜져 있으면
     TV 소리에 반응하지 않도록 그 자리에서 🔇 비서 OFF 를 누를 수 있게 안내합니다.
   ※ 다른 작업과 파일이 겹치지 않도록 이 기능은 이 파일 하나에서만 만듭니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var YT = 'https://www.youtube.com/embed/';
  var Q = 'autoplay=1&rel=0&modestbranding=1&playsinline=1';

  /* ── 원클릭 채널 ───────────────────────────────────────────────
     ※ 2026-12-13 확인: 유튜브의 옛 채널 생방송 주소(embed/live_stream?channel=)는
       더 이상 재생되지 않습니다(“이 동영상은 볼 수 없습니다”).
       그래서 각 방송사의 **지금 켜져 있는 공식 생방송 영상 ID**를 직접 넣었습니다.
       (같은 날 실제 화면에서 재생되는 것까지 확인 · oEmbed 임베드 허용 200)
       · 영상 ID는 방송사가 새 생방송을 열면 바뀝니다. 그때는 칩 옆 「유튜브에서 ↗」를
         누르면 그 채널의 지금 생방송으로 바로 가고, 그 주소를 아래 입력칸에 붙이면 됩니다. */
  var CHANNELS = [
    { id: 'lano',   ic: '🏢', nm: '라노 비전',     live: false, vid: 'Fxdzzarw3AQ', hd: 'limdongho8' },
    { id: 'ytn',    ic: '🔴', nm: 'YTN',           live: true,  vid: 'aZyD6EPl6KU', hd: 'ytnnews24' },
    { id: 'yonhap', ic: '🔴', nm: '연합뉴스TV',    live: true,  vid: '6QZ_qc75ihU', hd: 'yonhapnewstv23' },
    { id: 'hk',     ic: '📈', nm: '한국경제TV',    live: true,  vid: 'VlaCnp1fxI8', hd: 'hkwowtv' },
    { id: 'lofi',   ic: '🎵', nm: '드라이브·힐링', live: true,  vid: '4t4AQ15yj1M', hd: 'LofiGirl' }
  ];
  /* 방송사 이름을 넣으면 그 채널 생방송을 바로 켭니다. 그 밖의 말은 모두 유튜브 검색으로 갑니다.
     (2026-12-13 대표님 — "화면에서 바로 유튜브 검색해서 보게". '재즈'처럼 곡·주제어는 채널이 아니라 검색 결과로) */
  var KEYWORDS = [
    { re: /^(ytn|와이티엔)$/i, id: 'ytn' },
    { re: /^(연합뉴스tv|연합|yonhap)$/i, id: 'yonhap' },
    { re: /^(한국경제tv|한경|wowtv)$/i, id: 'hk' },
    { re: /^(라노|llano|라노 비전)$/i, id: 'lano' },
    { re: /^(드라이브·힐링|로파이|lofi|힐링)$/i, id: 'lofi' }
  ];

  /* 자주 보는 검색어 — 검색 판 안에서 한 번에 누를 수 있습니다 */
  var SUGGEST = ['오늘 뉴스', '트로트', '재즈', '경제 전망'];
  var API = 'https://llano-api.djh22321.workers.dev';

  var stage = null, card = null, bar = null, tv = null, frame = null, hd = null, foot = null;
  var nowEl = null, input = null, msgEl = null, musicBtn = null, openLink = null, liveBadge = null;
  var schEl = null;
  var cur = '', open = false, musicPaused = false, built = false;
  var sSeq = 0, sQ = '', sCount = 0;   /* 검색 판 상태 — 늦게 도착한 옛 응답을 버리는 번호 */
  var holdSrc = '';                    /* 검색 판을 여는 동안 잠시 멈춰 둔 영상 주소 */

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function chById(id) {
    for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].id === id) return CHANNELS[i];
    return CHANNELS[0];
  }
  function chSrc(c) {
    if (!c) return 'about:blank';
    if (c.vid) return YT + c.vid + '?' + Q;
    if (c.ch) return YT + 'live_stream?channel=' + c.ch + '&' + Q;
    return 'about:blank';
  }
  function chWatch(c) {
    if (!c) return 'https://www.youtube.com';
    if (c.hd) return 'https://www.youtube.com/@' + c.hd + '/live';
    return c.vid ? ('https://www.youtube.com/watch?v=' + c.vid) : ('https://www.youtube.com/channel/' + c.ch + '/live');
  }

  /* ── 배경음악/라디오 상태 ───────────────────────────────────── */
  function musicState() {
    try {
      if (window.__ceoMusic && window.__ceoMusic.state) {
        var s = window.__ceoMusic.state() || {};
        return s.on ? 'on' : 'off';
      }
    } catch (e) {}
    return 'unknown';
  }
  function musicToggle() {
    try { if (window.__ceoMusic && window.__ceoMusic.toggle) { window.__ceoMusic.toggle(); return true; } } catch (e) {}
    return false;
  }

  /* ── 안내 줄 (음악·비서) ────────────────────────────────────── */
  function renderMsg() {
    if (!msgEl) return;
    var parts = [];
    try {
      if (window.__ceoAssistPower && window.__ceoAssistPower.isOn && window.__ceoAssistPower.isOn()) {
        parts.push({ t: '🎙️ 비서가 켜져 있어 TV 소리에 반응할 수 있습니다.', b: '🔇 비서 OFF', fn: function () {
          try { window.__ceoAssistPower.set(false); } catch (e) {}
          renderMsg();
        } });
      }
    } catch (e) {}
    msgEl.innerHTML = '';
    if (!parts.length) { msgEl.hidden = true; return; }
    parts.forEach(function (p) {
      var s = el('span', null, p.t);
      msgEl.appendChild(s);
      var b = el('button', null, p.b);
      b.type = 'button';
      b.addEventListener('click', p.fn);
      msgEl.appendChild(b);
    });
    msgEl.hidden = false;
  }
  function paintMusicBtn() {
    if (!musicBtn) return;
    var st = musicState();
    musicBtn.classList.toggle('on', st === 'on');
    musicBtn.classList.toggle('off', st === 'off');
    /* 🎵 2026-12-17 — TV 를 열어도 음악은 계속 나오므로, 버튼은 ‘끄기/켜기’ 한 번으로 동작합니다 */
    musicBtn.textContent = st === 'on' ? '🎵 음악 끄기' : (st === 'unknown' ? '🎵 음악' : '🎵 음악 켜기');
    musicBtn.title = st === 'on' ? '배경음악 끄기 — TV 를 봐도 음악은 계속 나옵니다' : '배경음악 켜기 — TV 위에 음악이 함께 나옵니다';
  }

  /* ── 화면 만들기 ────────────────────────────────────────────── */
  function build() {
    if (built) return true;
    stage = $('satStage');
    card = $('satCard');
    if (!stage || !card) return false;
    built = true;
    liveBadge = $('satLive');

    /* 1) 전환 바 */
    bar = el('div', 'sattvbar');
    bar.id = 'satTvBar';
    var seg = el('div', 'sattvseg');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', '위성 보기와 유튜브 TV 전환');
    var bSat = el('button', 'on', '🛰️ 위성 보기');
    bSat.type = 'button'; bSat.setAttribute('data-tv', 'sat'); bSat.setAttribute('aria-pressed', 'true');
    var bTv = el('button', null, '📺 유튜브 · TV');
    bTv.type = 'button'; bTv.setAttribute('data-tv', 'tv'); bTv.setAttribute('aria-pressed', 'false');
    bSat.addEventListener('click', function () { tvClose(); });
    bTv.addEventListener('click', function () { tvOpen(cur || load('ceo.sattv.ch') || 'ytn'); });
    seg.appendChild(bSat); seg.appendChild(bTv);
    bar.appendChild(seg);

    nowEl = el('span', 'sattv-now');
    nowEl.id = 'satTvNow';
    var dot = el('i'); dot.setAttribute('aria-hidden', 'true');
    nowEl.appendChild(dot);
    var nowTx = el('span', null, '실시간 위성 · 3D 지구본');
    nowEl.appendChild(nowTx);
    bar.appendChild(nowEl);
    bar.dataset.tx = '실시간 위성 · 3D 지구본';
    card.insertBefore(bar, stage);

    /* 2) TV 판 */
    tv = el('div', 'sattv');
    tv.id = 'satTv';
    tv.hidden = true;

    hd = el('div', 'sattv-hd');
    /* 전체화면 TV 에서도 한 번에 위성으로 돌아오는 버튼 */
    var xb = el('button', 'sattv-x', '✕ 위성');
    xb.type = 'button';
    xb.setAttribute('aria-label', '위성 보기로 돌아가기 (TV 끄기)');
    xb.title = '유튜브·TV 를 끄고 위성 지도로 돌아갑니다';
    xb.addEventListener('click', function () { tvClose(); });
    tv.appendChild(xb);
    CHANNELS.forEach(function (c) {
      var b = el('button', 'sattv-ch');
      b.type = 'button';
      b.setAttribute('data-ch', c.id);
      b.setAttribute('aria-label', c.nm + (c.live ? ' 실시간 생방송 보기' : ' 영상 보기'));
      b.appendChild(document.createTextNode(c.ic + ' ' + c.nm));
      if (c.live) {
        var lv = el('span', 'lv');
        var li = el('i'); li.setAttribute('aria-hidden', 'true');
        lv.appendChild(li);
        lv.appendChild(document.createTextNode('LIVE'));
        b.appendChild(lv);
      }
      b.addEventListener('click', function () { tvPlay(c.id); });
      hd.appendChild(b);
    });
    /* 🔍 유튜브 검색 — 새 창으로 나가지 않고 이 TV 화면 안에서 검색합니다 */
    var bFind = el('button', 'sattv-ch sattv-find', '🔍 유튜브 검색');
    bFind.type = 'button';
    bFind.setAttribute('aria-label', '유튜브 검색 — 이 화면 안에서 검색 결과를 봅니다');
    bFind.addEventListener('click', function () { tvSearch(''); });
    hd.insertBefore(bFind, hd.firstChild);   /* 폰에서도 스크롤 없이 바로 보이도록 맨 앞 */
    [
      { ic: '▶', nm: '유튜브', url: 'https://www.youtube.com/' },
      { ic: '🎬', nm: '넷플릭스', url: 'https://www.netflix.com/' }
    ].forEach(function (ext) {
      var a = document.createElement('a');
      a.className = 'sattv-ch';
      a.href = ext.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.textDecoration = 'none';
      a.textContent = ext.ic + ' ' + ext.nm + ' ↗';
      hd.appendChild(a);
    });
    tv.appendChild(hd);

    var scr = el('div', 'sattv-screen');
    frame = document.createElement('iframe');
    frame.id = 'satTvFrame';
    frame.title = '유튜브 · 실시간 TV';
    frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.setAttribute('loading', 'lazy');
    scr.appendChild(frame);

    msgEl = el('div', 'sattv-msg');
    msgEl.id = 'satTvMsg';
    msgEl.hidden = true;
    scr.appendChild(msgEl);

    /* 🔍 검색 결과 판 — 영상 위에 겹쳐 뜨고, 카드를 누르면 그 자리에서 재생 */
    schEl = el('div', 'sattv-search');
    schEl.id = 'satTvSearch';
    schEl.hidden = true;
    schEl.setAttribute('role', 'dialog');
    schEl.setAttribute('aria-label', '유튜브 검색 결과');
    scr.appendChild(schEl);
    tv.appendChild(scr);

    foot = el('div', 'sattv-foot');
    input = document.createElement('input');
    input.id = 'satTvQ';
    input.type = 'search';
    input.autocomplete = 'off';
    input.inputMode = 'search';
    input.placeholder = '유튜브 링크·영상 ID·채널·검색어를 붙여넣으세요 (검색하면 이 화면에 결과가 뜹니다)';
    input.setAttribute('aria-label', '유튜브 링크·영상 ID·검색어');
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tvInput(); } });
    foot.appendChild(input);

    var go = el('button', 'go');
    go.type = 'button';
    go.appendChild(document.createTextNode('▶'));
    go.appendChild(el('span', 'lbl', ' 재생'));
    go.addEventListener('click', tvInput);
    foot.appendChild(go);

    musicBtn = el('button', 'mu');
    musicBtn.type = 'button';
    musicBtn.setAttribute('aria-label', '배경음악 끄기·켜기');
    musicBtn.addEventListener('click', function () {
      if (musicToggle()) { musicPaused = false; setTimeout(paintMusicBtn, 400); renderMsg(); }
    });
    foot.appendChild(musicBtn);

    openLink = document.createElement('a');
    openLink.href = 'https://www.youtube.com';
    openLink.target = '_blank';
    openLink.rel = 'noopener';
    openLink.title = '지금 생방송이 나오지 않으면 여기서 새 방송을 열 수 있습니다';
    openLink.appendChild(el('span', 'lbl', '유튜브에서 '));
    openLink.appendChild(document.createTextNode('↗'));
    foot.appendChild(openLink);

    tv.appendChild(foot);
    stage.appendChild(tv);

    /* 3) 전체화면이면 전환 바를 화면 안으로 옮깁니다 */
    try {
      new MutationObserver(function () {
        var fs = stage.classList.contains('fs');
        if (fs && bar.parentNode !== stage) stage.insertBefore(bar, stage.firstChild);
        else if (!fs && bar.parentNode !== card) card.insertBefore(bar, stage);
      }).observe(stage, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}

    /* 4) ESC — 검색 판이 떠 있으면 그것부터, 아니면 TV 를 닫습니다 */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (searchOpen()) { e.stopPropagation(); searchClose(); return; }
      if (open) { e.stopPropagation(); tvClose(); }
    }, true);

    /* 비서 스위치가 켜지거나 꺼지면 TV 안내줄도 바로 맞춥니다 */
    window.addEventListener('ceo-assist-power', function () { renderMsg(); });

    paintMusicBtn();
    return true;
  }

  function setSeg(mode) {
    if (!bar) return;
    Array.prototype.forEach.call(bar.querySelectorAll('[data-tv]'), function (b) {
      var on = b.getAttribute('data-tv') === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (nowEl) {
      nowEl.classList.toggle('tv', mode === 'tv');
      nowEl.lastChild.textContent = mode === 'tv'
        ? ('유튜브 · ' + (chById(cur).nm))
        : '실시간 위성 · 3D 지구본';
    }
    if (liveBadge) {
      if (mode === 'tv') liveBadge.innerHTML = '<i></i>LIVE TV';
      else liveBadge.innerHTML = '<i></i>3D GLOBE';
    }
  }

  /* ── 열기 / 닫기 ───────────────────────────────────────────── */
  function tvOpen(id) {
    if (!build()) return;
    if (!open) {
      card.classList.add('tv-on');
      stage.classList.add('tvmode');
      document.body.classList.add('sattv-on');
      tv.hidden = false;
      open = true;
      /* 🎵 2026-12-17 대표님 지시 — TV·유튜브 화면을 열어도 배경음악·라디오는 그대로 이어집니다.
         소리를 끄고 싶을 때는 아래 🎵 버튼을 직접 누릅니다(한 번 더 누르면 다시 켜집니다). */
      musicPaused = false;
      paintMusicBtn();
      /* 대표님이 ‘왜 안 들리지’ 헷갈리지 않게 — 음악은 TV 위에서도 계속 나간다고 한 줄로 알려 줍니다 */
      try {
        if (musicState() === 'on' && window.__ceoToast) window.__ceoToast('🎵 음악은 TV 위에서도 계속 나옵니다 · 끄려면 🎵 버튼', false);
      } catch (e) {}
      /* 폰에서는 화면 아래 고정 바(하단 독)에 영상이 가리지 않게 TV 판을 위로 맞춰 줍니다 */
      if (window.innerWidth <= 900) {
        setTimeout(function () {
          try {
            var r = stage.getBoundingClientRect();
            var room = window.innerHeight - 122;
            if (r.bottom > room) window.scrollBy({ top: r.bottom - room + 8, behavior: 'smooth' });
          } catch (e) {}
        }, 120);
      }
    }
    tvPlay(id || cur || 'ytn');
    renderMsg();
    try {
      window.dispatchEvent(new CustomEvent('ceo-sattv', { detail: { open: true, ch: cur } }));
    } catch (e) {}
  }

  function tvClose() {
    if (!build()) return;
    if (searchOpen()) searchClose(true);
    holdSrc = '';
    if (open) {
      /* 즉시 정지 — iframe 주소를 비우면 소리·영상이 바로 끊깁니다 */
      try { frame.src = 'about:blank'; } catch (e) {}
      tv.hidden = true;
      open = false;
      card.classList.remove('tv-on');
      stage.classList.remove('tvmode');
      document.body.classList.remove('sattv-on');
      if (msgEl) { msgEl.hidden = true; msgEl.innerHTML = ''; }
      setSeg('sat');
      try { if (window.__SAT && window.__SAT.map) window.__SAT.map.resize(); } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('ceo-sattv', { detail: { open: false } }));
      } catch (e) {}
    } else {
      setSeg('sat');
    }
  }

  /* ── 채널/링크 재생 ────────────────────────────────────────── */
  function tvPlay(id) {
    if (!build()) return;
    if (searchOpen()) searchClose(true);
    holdSrc = '';
    var c = chById(id);
    cur = c.id;
    store('ceo.sattv.ch', cur);
    Array.prototype.forEach.call(hd.querySelectorAll('[data-ch]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-ch') === cur);
    });
    try { frame.src = chSrc(c); } catch (e) {}
    if (openLink) openLink.href = chWatch(c);
    if (!open) { tvOpen(cur); return; }
    setSeg('tv');
  }

  /* 링크·영상 ID·채널·검색어 */
  function parseYT(v) {
    v = String(v || '').trim();
    if (!v) return null;
    var m = v.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([\w-]{11})/);
    if (m) return { id: m[1] };
    var ch = v.match(/youtube\.com\/channel\/(UC[\w-]{22})/);
    if (ch) return { ch: ch[1] };
    var hd2 = v.match(/youtube\.com\/@([\w.\-]+)/);
    if (hd2) return { handle: hd2[1] };
    if (/^[\w-]{11}$/.test(v)) return { id: v };
    return { q: v };
  }

  function tvInput() {
    if (!build() || !input) return;
    var v = String(input.value || '').trim();
    if (!v) { tvSearch(''); return; }   /* 빈 칸에서 ▶ — 추천 검색어와 함께 검색 판을 엽니다 */
    var p = parseYT(v);
    if (p && p.id) {
      tvPlayRaw(YT + p.id + '?' + Q, '내가 고른 영상', 'https://www.youtube.com/watch?v=' + p.id);
      input.value = '';
      return;
    }
    if (p && p.ch) {
      /* 채널 주소는 임베드가 막혀 있는 경우가 많아, 그 채널의 지금 생방송을 새 창으로 엽니다 */
      window.open('https://www.youtube.com/channel/' + p.ch + '/live', '_blank', 'noopener');
      input.value = '';
      return;
    }
    if (p && p.handle) {
      window.open('https://www.youtube.com/@' + p.handle + '/live', '_blank', 'noopener');
      return;
    }
    /* 채널 이름이면 그 채널 생방송을 바로 */
    for (var i = 0; i < KEYWORDS.length; i++) {
      if (KEYWORDS[i].re.test(v)) { tvPlay(KEYWORDS[i].id); input.value = ''; return; }
    }
    /* 그 밖의 말은 전부 이 화면 안 유튜브 검색 — 새 창을 열지 않습니다 */
    tvSearch(v);
  }

  /* ══ 🔍 화면 안 유튜브 검색 (2026-12-13) ══════════════════════════════
     서버(llano-api /ai/yt-search)가 유튜브에서 찾은 목록을 받아, 영상 위에 카드로 깝니다.
     카드를 누르면 같은 iframe 에서 즉시 재생하고 판을 닫습니다. */
  function searchOpen() { return !!(schEl && !schEl.hidden); }
  /* 검색 판을 여는 동안 소리가 겹치지 않게, 보던 영상을 잠시 세워 둡니다.
     close(인자 없음) = 보던 영상으로 복귀 · close(true) = 새 영상/채널로 넘어가므로 복귀 안 함 */
  function searchHold() {
    if (!frame || holdSrc) return;
    var s = String(frame.getAttribute('src') || '');
    if (!s || s === 'about:blank') return;
    holdSrc = s;
    try { frame.src = 'about:blank'; } catch (e) {}
  }
  function searchClose(noRestore) {
    sSeq++;
    if (!schEl) return;
    schEl.hidden = true;
    schEl.innerHTML = '';
    var back = holdSrc;
    holdSrc = '';
    if (!noRestore && back) { try { frame.src = back; } catch (e) {} }
    if (input) input.blur();
  }

  function chipRow(activeQ) {
    var row = el('div', 'stv-chips');
    var lbl = el('span', 'stv-clbl', '자주 보는 검색어');
    row.appendChild(lbl);
    SUGGEST.forEach(function (q) {
      var b = el('button', 'stv-chip' + (q === activeQ ? ' on' : ''), q);
      b.type = 'button';
      b.addEventListener('click', function () { if (input) input.value = q; tvSearch(q); });
      row.appendChild(b);
    });
    return row;
  }

  function tvSearch(q) {
    if (!build() || !schEl) return;
    q = String(q || '').trim();
    if (input) input.value = q;
    if (!open) tvOpen(cur || 'ytn');
    searchHold();
    if (!q) {
      /* 검색어 없이 열면 — 무엇을 찾을지 안내하고 추천 검색어만 */
      sSeq++; sQ = ''; sCount = 0;
      schEl.hidden = false;
      schEl.innerHTML = '';
      schEl.appendChild(schHead('🔍 유튜브 검색', '검색어를 넣고 ▶ 재생 · 또는 아래 검색어를 누르세요', true));
      schEl.appendChild(chipRow(''));
      var hint = el('div', 'stv-empty', '이 화면 안에서 유튜브를 찾아 바로 재생합니다. 새 창이 열리지 않습니다.');
      schEl.appendChild(hint);
      if (input) input.focus();
      return;
    }
    var my = ++sSeq;
    sQ = q; sCount = 0;
    schEl.hidden = false;
    schEl.innerHTML = '';
    var cntEl;
    var head = schHead('🔍 ' + q, '검색 중…', true);
    cntEl = head.querySelector('.stv-scnt');
    schEl.appendChild(head);
    var list = el('div', 'stv-slist');
    schEl.appendChild(list);
    /* 불러오는 동안 자리 표시 */
    for (var k = 0; k < 4; k++) list.appendChild(el('div', 'stv-card sk'));
    schEl.appendChild(chipRow(q));

    fetch(API + '/ai/yt-search?q=' + encodeURIComponent(q) + '&site=ceo&v=3', { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (my !== sSeq) return;              /* 그 사이 다른 검색을 했으면 버립니다 */
        var vs = (d && d.ok && Array.isArray(d.videos)) ? d.videos.filter(function (v) {
          return v && /^[\w-]{11}$/.test(String(v.id || ''));
        }) : [];
        list.innerHTML = '';
        if (!vs.length) {
          if (cntEl) cntEl.textContent = '찾은 영상이 없습니다';
          var em = el('div', 'stv-empty');
          em.appendChild(document.createTextNode('“' + q + '”로 찾은 영상이 없습니다. 다른 말로 찾아보시겠어요? '));
          var a = document.createElement('a');
          a.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
          a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.textContent = '유튜브에서 직접 검색 ↗';
          em.appendChild(a);
          list.appendChild(em);
          return;
        }
        sCount = vs.length;
        if (cntEl) cntEl.textContent = vs.length + '개 · 누르면 바로 재생';
        vs.forEach(function (v) {
          list.appendChild(videoCard(v));
        });
      })
      .catch(function () {
        if (my !== sSeq) return;
        list.innerHTML = '';
        if (cntEl) cntEl.textContent = '불러오지 못했습니다';
        var em = el('div', 'stv-empty');
        em.appendChild(document.createTextNode('유튜브 검색을 불러오지 못했습니다. '));
        var a = document.createElement('a');
        a.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.textContent = '유튜브에서 직접 검색 ↗';
        em.appendChild(a);
        list.appendChild(em);
      });
  }

  function schHead(title, note, close) {
    var h = el('div', 'stv-schd');
    var b = el('b', 'stv-stitle', title);
    h.appendChild(b);
    var n = el('span', 'stv-scnt', note);
    h.appendChild(n);
    if (close) {
      var x = el('button', 'stv-sx', '🔍 검색 결과 닫기');
      x.type = 'button';
      x.setAttribute('aria-label', '검색 결과를 닫고 지금 보던 화면으로 돌아갑니다');
      x.addEventListener('click', function () { searchClose(); });
      h.appendChild(x);
    }
    return h;
  }

  function videoCard(v) {
    var b = el('button', 'stv-card');
    b.type = 'button';
    b.setAttribute('data-vid', v.id);
    b.title = v.title + ' — 누르면 이 화면에서 바로 재생';
    var th = el('span', 'stv-th');
    var im = document.createElement('img');
    im.src = v.thumb || ('https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg');
    /* width·height 를 함께 적어 두면 그림이 오기 전에도 16:9 자리를 지킵니다 */
    im.width = 320; im.height = 180;
    im.alt = '';
    im.loading = 'lazy';
    im.decoding = 'async';
    im.referrerPolicy = 'no-referrer';
    th.appendChild(im);
    var dur = el('em', 'stv-dur' + (v.dur ? '' : ' live'), v.dur || 'LIVE');
    th.appendChild(dur);
    b.appendChild(th);
    var tx = el('span', 'stv-tx');
    tx.appendChild(el('b', 'stv-tt', v.title));
    if (v.channel) tx.appendChild(el('i', 'stv-ch', v.channel));
    var meta = [];
    if (v.views) meta.push(String(v.views).replace(/^조회수\s*/, '조회 '));
    if (v.pub) meta.push(v.pub);
    if (meta.length) tx.appendChild(el('em', 'stv-mt', meta.join(' · ')));
    b.appendChild(tx);
    b.addEventListener('click', function () {
      tvPlayRaw(YT + v.id + '?' + Q, v.title, 'https://www.youtube.com/watch?v=' + v.id);
    });
    return b;
  }

  function tvPlayRaw(src, label, watch) {
    if (!build()) return;
    if (!open) tvOpen(cur || 'ytn');
    if (searchOpen()) searchClose(true);
    holdSrc = '';
    Array.prototype.forEach.call(hd.querySelectorAll('[data-ch]'), function (b) { b.classList.remove('on'); });
    try { frame.src = src; } catch (e) {}
    if (openLink) openLink.href = watch || 'https://www.youtube.com';
    cur = '';
    setSeg('tv');
    if (nowEl) nowEl.lastChild.textContent = '유튜브 · ' + label;
  }

  /* ── 부팅 ─────────────────────────────────────────────────── */
  function boot() {
    if (!build()) {
      /* 위성 카드가 아직 없으면 잠깐 기다립니다 (잠금 해제 뒤 그려지는 화면 대비) */
      var n = 0;
      var t = setInterval(function () {
        n++;
        if (build() || n > 40) clearInterval(t);
      }, 250);
      return;
    }
    if (open) setSeg('tv'); else setSeg('sat');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 검수·음성 명령용 (화면에는 나오지 않음) */
  window.__ceoSatTv = {
    open: function (id) { tvOpen(id || 'ytn'); return true; },
    close: function () { tvClose(); return true; },
    play: function (id) { tvPlay(id); return true; },
    playUrl: function (u) { tvPlayRaw(u, '직접 주소', u); return true; },
    search: function (q) { tvSearch(q); return true; },
    searchClose: function () { searchClose(); return true; },
    state: function () {
      return {
        built: built, open: open, ch: cur,
        src: frame ? String(frame.getAttribute('src') || '') : '',
        music: musicState(), musicPaused: musicPaused,
        search: { open: searchOpen(), q: sQ, count: sCount,
                  cards: schEl ? schEl.querySelectorAll('.stv-card[data-vid]').length : 0,
                  visible: schEl ? !schEl.hidden : false },
        channels: CHANNELS.map(function (c) { return c.id; })
      };
    }
  };
})();
