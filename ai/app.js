/* ══════════════════════════════════════════════════════════════════════
   라노 AI (LLANO AI) — 단독 앱 프런트  · 2026-12-13
   · 대화 / 사주 / 부동산 / 투자 레이더 / 이미지 / 음성 / 홈페이지 제작
   · 대화·프로필·기억은 이 브라우저(localStorage)에만 저장합니다.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = 'https://llano-api.djh22321.workers.dev';
  var LS = { profile: 'ai.profile.v2', thread: 'ai.thread.v2', memo: 'ai.memo.v2' };
  var VOICES = {
    coral: { label: '여성 · 밝은', v: 'coral' },
    nova: { label: '여성 · 차분', v: 'nova' },
    onyx: { label: '남성 · 중저음', v: 'onyx' },
    echo: { label: '남성 · 젊은', v: 'echo' }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var el = function (tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  function load(k, d) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var S = {
    profile: load(LS.profile, { nick: '', birth: null }),
    memo: load(LS.memo, []),
    thread: load(LS.thread, []),
    busy: false,
    lastReply: '',
    imgSize: '1024x1024',
    deferred: null,
    pendingText: '',
    chips: []
  };
  if (!Array.isArray(S.memo)) S.memo = [];
  if (!Array.isArray(S.thread)) S.thread = [];

  var threadEl = $('#thread');
  var inputEl = $('#input');
  var sendEl = $('#btnSend');

  /* ── 공통 유틸 ─────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(s) {
    var t = esc(s);
    t = t.replace(/```[\s\S]*?(```|$)/g, '');
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
    t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    t = t.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    t = t.replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>');
    t = t.replace(/^[>\u2022]\s?/gm, '');
    t = t.replace(/\n/g, '<br>');
    return t;
  }
  function slim(s) { return String(s || '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' '); }
  function won(n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); }
  function man(n) {
    n = Number(n) || 0;
    if (n >= 100000000) {
      var eok = Math.floor(n / 100000000), man2 = Math.round((n % 100000000) / 10000);
      return eok + '억' + (man2 ? ' ' + won(man2) + '만' : '');
    }
    return won(Math.round(n / 10000)) + '만';
  }
  function num(v) {
    var n = Number(v);
    if (!isFinite(n)) return '—';
    if (Math.abs(n) >= 1000) return Math.round(n).toLocaleString('ko-KR');
    if (Math.abs(n) >= 100) return (Math.round(n * 10) / 10).toLocaleString('ko-KR');
    return (Math.round(n * 100) / 100).toLocaleString('ko-KR');
  }
  function pct(v, d) { var n = Number(v); if (!isFinite(n)) return '—'; return (n > 0 ? '+' : '') + n.toFixed(d == null ? 2 : d) + '%'; }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  var _pin = false;
  function scrollBottom() {
    _pin = true;
    requestAnimationFrame(function () { threadEl.scrollTop = threadEl.scrollHeight; });
    [80, 260, 600].forEach(function (ms) {
      setTimeout(function () { if (_pin) threadEl.scrollTop = threadEl.scrollHeight; }, ms);
    });
  }
  threadEl.addEventListener('scroll', function () {
    _pin = (threadEl.scrollHeight - threadEl.scrollTop - threadEl.clientHeight) < 120;
  }, { passive: true });
  if (window.MutationObserver) {
    try {
      new MutationObserver(function () {
        if (_pin) requestAnimationFrame(function () { threadEl.scrollTop = threadEl.scrollHeight; });
      }).observe(threadEl, { childList: true, subtree: true });
    } catch (e) {}
  }
  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  /* 카카오톡처럼 — 오후 11:15 */
  function hmLabel(at) {
    var m = String(at || '').match(/^(\d{1,2}):(\d{2})$/);
    var d = new Date();
    var h = m ? Number(m[1]) : d.getHours();
    var mi = m ? m[2] : String(d.getMinutes()).padStart(2, '0');
    var hh = h % 12; if (hh === 0) hh = 12;
    return (h < 12 ? '오전 ' : '오후 ') + hh + ':' + mi;
  }
  function avatarEl() {
    var a = el('div', 'avatar');
    a.innerHTML = '<img src="/ai/jayeon_avatar.png" alt="라노 AI 자연" loading="lazy" decoding="async">';
    return a;
  }
  function dayLabel(d) {
    d = d || new Date();
    var wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return '📅 ' + d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + wd + '요일';
  }
  /* 대화 시작·날짜가 바뀔 때 가운데 날짜 알약 */
  function ensureDayPill() {
    var cur = dayLabel();
    var pills = threadEl.querySelectorAll('.daypill');
    var last = pills.length ? pills[pills.length - 1].getAttribute('data-d') : '';
    if (last === cur) return;
    var p = el('div', 'daypill', cur);
    p.setAttribute('data-d', cur);
    threadEl.appendChild(p);
  }
  function greetWord() {
    var h = new Date().getHours();
    if (h < 5) return '늦은 시간에도';
    if (h < 11) return '좋은 아침입니다';
    if (h < 17) return '좋은 오후입니다';
    if (h < 22) return '좋은 저녁입니다';
    return '늦은 시간에도';
  }

  /* ── 대화 저장/복원 ────────────────────────────────────── */
  function pushMsg(m) {
    /* 이미지 데이터·음성 blob 주소는 기기에 쌓지 않습니다(저장 용량 보호). 다시 열면 안내 카드로 보입니다. */
    var copy = m;
    if (m && m.card) {
      if (m.card.type === 'image') copy = Object.assign({}, m, { card: { type: 'image', prompt: m.card.prompt, size: m.card.size, gap: true } });
      if (m.card.type === 'audio') copy = Object.assign({}, m, { card: { type: 'audio', label: m.card.label, gap: true, text: m.card.text } });
    }
    S.thread.push(copy);
    if (S.thread.length > 120) S.thread = S.thread.slice(-120);
    save(LS.thread, S.thread);
  }
  function renderThread() {
    threadEl.innerHTML = '';
    if (!S.thread.length) { threadEl.classList.add('centered'); renderWelcome(); return; }
    threadEl.classList.remove('centered');
    ensureDayPill();
    S.thread.forEach(function (m) { threadEl.appendChild(buildMsg(m)); });
    scrollBottom(false);
  }
  function renderWelcome() {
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
  }

  /* ── 말풍선 만들기 ────────────────────────────────────── */
  function buildMsg(m) {
    var isMe = m.role === 'me';
    var wrap = el('div', 'msg' + (isMe ? ' me' : ''));
    if (!isMe) wrap.appendChild(avatarEl());
    var col = el('div', 'col');
    if (!isMe) col.appendChild(el('div', 'name', '라노 AI · 자연'));

    if (m.text) {
      var body = el('div', 'body');
      var b = el('div', 'bubble');
      b.innerHTML = fmt(m.text);
      var tm = el('span', 'time', hmLabel(m.at));
      if (isMe) { body.appendChild(tm); body.appendChild(b); }
      else { body.appendChild(b); body.appendChild(tm); }
      col.appendChild(body);
    }
    if (m.card) {
      var cardEl = buildCard(m.card);
      if (cardEl) col.appendChild(cardEl);
      if (!m.text) {
        var tr = el('div', 'time-row');
        tr.appendChild(el('span', 'time', hmLabel(m.at)));
        col.appendChild(tr);
      }
    }
    if (!isMe && m.text) {
      var acts = el('div', 'msg-acts');
      var say = el('button', 'mini-btn', '🔊 읽어주기');
      say.addEventListener('click', function () { speak(m.text, say); });
      acts.appendChild(say);
      var talk = el('button', 'mini-btn', '🎙️ 음성으로 만들기');
      talk.addEventListener('click', function () { makeAudio(slim(m.text).slice(0, 860)); });
      acts.appendChild(talk);
      col.appendChild(acts);
    }
    if (m.chips && m.chips.length) col.appendChild(buildChips(m.chips));
    wrap.appendChild(col);
    if (isMe) col.style.alignItems = 'flex-end';
    return wrap;
  }
  function buildChips(list) {
    var c = el('div', 'chips');
    list.forEach(function (t) {
      var b = el('button', 'chip', esc(t));
      b.addEventListener('click', function () { send(t); });
      c.appendChild(b);
    });
    return c;
  }

  /* ── 카드 렌더러 ──────────────────────────────────────── */
  function buildCard(c) {
    if (!c || !c.type) return null;
    if (c.type === 'saju') return cardSaju(c);
    if (c.type === 'estate') return cardEstate(c);
    if (c.type === 'radar') return cardRadar(c);
    if (c.type === 'artifact') return cardArtifact(c);
    if (c.type === 'image') return cardImage(c);
    if (c.type === 'audio') return cardAudio(c);
    if (c.type === 'loading') return el('div', 'card', '<div class="card-h"><b>⏳ ' + esc(c.title || '만드는 중') + '</b></div><p class="art-sub">' + esc(c.sub || '') + '</p>');
    return null;
  }

  function cardSaju(c) {
    var box = el('div', 'card');
    var h = el('div', 'card-h', '<b>🔮 사주 원국</b><span class="tag">' + esc(c.birthText || '') + '</span>');
    box.appendChild(h);

    var pil = el('div', 'pillars');
    (c.pillars || []).forEach(function (p) {
      var d = el('div', 'pil' + (p.k === '일' ? '' : ''));
      d.innerHTML = '<div class="k">' + esc(p.k) + '주</div>' +
        '<div class="han">' + esc(p.han || '—') + '</div>' +
        '<div class="ko">' + esc(p.ko || '') + '</div>' +
        '<div class="god">' + esc(p.god || '') + '</div>';
      pil.appendChild(d);
    });
    box.appendChild(pil);

    if (c.today) {
      var st = el('div', 'today-strip');
      st.innerHTML = '<span style="font-size:15px">🌤️</span><div><b>오늘 ' + esc(c.today.gan || '') + '일</b> · ' +
        esc(c.today.god || '') + (c.today.rel ? ' · 일지와 ' + esc(c.today.rel) : '') +
        '<br><span style="color:#41564f">' + esc(c.today.note || '') + '</span></div>';
      box.appendChild(st);
    }

    var els = c.elements || {}, pcts = c.pct || {};
    var eg = el('div', 'el-grid');
    [['목', '木'], ['화', '火'], ['토', '土'], ['금', '金'], ['수', '水']].forEach(function (x) {
      var v = Number(els[x[0]]) || 0, p = Number(pcts[x[0]]) || 0;
      var d = el('div', 'el');
      d.innerHTML = '<b>' + x[0] + '</b>' + v + '<div class="bar"><i style="width:' + Math.min(100, p) + '%"></i></div>';
      eg.appendChild(d);
    });
    box.appendChild(eg);

    var meta = el('div', 'saju-meta');
    [
      c.zodiac ? c.zodiac + '띠' : '',
      c.level ? c.level + ' ' + c.strengthPct + '%' : '',
      c.gyeok ? c.gyeok : '',
      c.yong ? '용신 ' + c.yong : ''
    ].forEach(function (t) { if (t) meta.appendChild(el('span', 'pill-tag', esc(t))); });
    if (c.seun) meta.appendChild(el('span', 'pill-tag', esc(c.seun.y + '년 ' + (c.seun.gan || '') + ' ' + (c.seun.god || ''))));
    if (c.daeun) meta.appendChild(el('span', 'pill-tag', esc('대운 ' + (c.daeun.gan || '') + ' (' + (c.daeun.from || '') + '~' + (c.daeun.to || '') + ')')));
    box.appendChild(meta);

    var foot = el('div', 'card-foot');
    var a = el('a', 'btn primary', '🔮 정밀 사주 상담');
    a.href = c.link || 'https://myeongunsaju.com'; a.target = '_blank'; a.rel = 'noopener';
    foot.appendChild(a);
    var b2 = el('button', 'btn', '📅 이번 달 운세');
    b2.addEventListener('click', function () { send('이번 달 운세 알려줘'); });
    foot.appendChild(b2);
    box.appendChild(foot);
    return box;
  }

  function cardEstate(c) {
    var box = el('div', 'card');
    box.appendChild(el('div', 'card-h', '<b>🏠 부동산 진단</b><span class="tag">' + esc(c.landMode ? '토지' : (c.method || '실거래 기반')) + '</span>'));
    var addr = c.road || c.jibun || c.addr || '';
    box.appendChild(el('div', 'art-sub', esc(addr)));

    var pr = el('div', 'price-row');
    if (c.total) {
      pr.innerHTML = '<span class="price">' + man(c.total) + '원</span><small>추정 감정가</small>' +
        '<span class="badge ' + (c.confidence === '상' ? 'up' : (c.confidence === '하' ? 'warn' : '')) + '">신뢰도 ' + esc(c.confidence || '—') + '</span>';
    } else if (c.perPyeong) {
      pr.innerHTML = '<span class="price">평당 ' + won(Math.round(c.perPyeong / 10000)) + '만원</span><span class="badge warn">금액 미계산</span>';
    } else {
      pr.innerHTML = '<span class="price">시세 확인 중</span><span class="badge warn">자료 부족</span>';
    }
    box.appendChild(pr);

    if (c.basis) box.appendChild(el('p', 'art-sub', esc(c.basis)));

    if (c.lines && c.lines.length) {
      var ul = el('ul', 'est-lines');
      c.lines.forEach(function (l) { ul.appendChild(el('li', '', esc(l))); });
      box.appendChild(ul);
    }
    var tags = el('div', 'saju-meta');
    var t = c.trades || {};
    if (t.apt) tags.appendChild(el('span', 'pill-tag', '아파트 ' + t.apt + '건'));
    if (t.land) tags.appendChild(el('span', 'pill-tag', '토지 ' + t.land + '건'));
    if (t.offi) tags.appendChild(el('span', 'pill-tag', '오피스텔 ' + t.offi + '건'));
    if (c.auction) tags.appendChild(el('span', 'pill-tag', '법원경매 ' + c.auction + '건'));
    if (c.onbid) tags.appendChild(el('span', 'pill-tag', '온비드 ' + c.onbid + '건'));
    if (tags.children.length) box.appendChild(tags);

    if (c.note) box.appendChild(el('p', 'art-sub', '⚠ ' + esc(c.note)));

    var foot = el('div', 'card-foot');
    var a = el('a', 'btn primary', '📄 상세 권리분석 열기');
    a.href = c.link || 'https://llano.co.kr'; a.target = '_blank'; a.rel = 'noopener';
    foot.appendChild(a);
    box.appendChild(foot);
    return box;
  }

  function cardRadar(c) {
    var box = el('div', 'card');
    box.appendChild(el('div', 'card-h', '<b>📈 실시간 레이더</b><span class="tag">' + esc(c.at || '') + '</span>'));
    var v = c.verdict === 'buy' ? ['buy', '매수 우위'] : (c.verdict === 'selective' ? ['selective', '선별 접근'] : ['wait', '관망 우위']);
    var vd = el('div', 'verdict ' + v[0]);
    vd.innerHTML = '<span style="font-size:15px">' + (v[0] === 'buy' ? '🟢' : (v[0] === 'selective' ? '🟡' : '⚪')) + '</span><div><b>' + v[1] + '</b> · ' + esc(c.verdictNote || '') + '</div>';
    box.appendChild(vd);

    (c.picks || []).forEach(function (p) {
      var row = el('div', 'radar-row');
      row.innerHTML =
        '<div class="rank' + (p.rank === 1 ? ' top' : '') + '">' + p.rank + '</div>' +
        '<div><div class="radar-name">' + esc(p.name) + '</div>' +
        '<div class="radar-sub">' + num(p.price) + esc(p.unit || '') + ' · 진입 ' + num(p.entryLo) + '~' + num(p.entryHi) +
        (p.upShortPct != null ? ' · 목표 ' + pct(p.upShortPct, 1) : '') + '</div></div>' +
        '<div class="radar-right"><div class="conf">상승확률 ' + (p.conf == null ? '—' : p.conf + '%') + '</div>' +
        '<div class="chg' + (p.chgPct > 0 ? ' up' : '') + '">' + pct(p.chgPct, 2) + '</div>' +
        '<div class="conf-bar"><i style="width:' + Math.max(4, Math.min(100, Number(p.conf) || 4)) + '%"></i></div></div>';
      box.appendChild(row);
    });

    if (c.groups && c.groups.length) {
      var mg = el('div', 'macro');
      c.groups.slice(0, 8).forEach(function (g) {
        var mark = g.dir === 'up' ? '▲' : (g.dir === 'down' ? '▼' : '·');
        mg.appendChild(el('span', '', esc((g.em || '') + ' ' + g.name + ' ' + mark)));
      });
      box.appendChild(mg);
    }
    if (c.ai && c.ai.summary) box.appendChild(el('p', 'art-sub', esc(c.ai.summary)));
    box.appendChild(el('p', 'art-sub', '※ 실측 시세·정량 계산이며 투자 권유가 아닙니다.'));

    var foot = el('div', 'card-foot');
    var b = el('button', 'btn primary', '🔄 새로 분석');
    b.addEventListener('click', function () { send('투자 레이더 다시 분석해 줘'); });
    foot.appendChild(b);
    box.appendChild(foot);
    return box;
  }

  function cardArtifact(c) {
    var box = el('div', 'art-card');
    var isHtml = c.kind === 'html';
    box.appendChild(el('div', 'art-title', (isHtml ? '🌐 ' : '📄 ') + esc(isHtml ? '완성된 홈페이지' : '완성된 문서')));
    box.appendChild(el('div', 'art-sub', esc((c.code || '').length.toLocaleString()) + '자 · ' + esc(isHtml ? '단일 HTML 파일' : '마크다운 문서')));
    var btns = el('div', 'art-btns');
    if (isHtml) {
      var pv = el('button', 'btn primary', '🌐 실제 화면 미리보기');
      pv.addEventListener('click', function () { openPreview(c); });
      btns.appendChild(pv);
    } else {
      var md = el('button', 'btn primary', '📄 문서 미리보기');
      md.addEventListener('click', function () { openPreview(c); });
      btns.appendChild(md);
    }
    var dl = el('button', 'btn', '📥 ' + (isHtml ? 'HTML' : 'MD') + ' 파일 다운로드');
    dl.addEventListener('click', function () { downloadArtifact(c); });
    btns.appendChild(dl);
    var cd = el('button', 'btn', '⌨️ 코드 보기');
    cd.addEventListener('click', function () {
      var pre = box.querySelector('.code-box');
      if (pre) { pre.remove(); return; }
      var p = el('pre', 'code-box');
      p.textContent = c.code || '';
      box.appendChild(p);
    });
    btns.appendChild(cd);
    box.appendChild(btns);
    return box;
  }

  function cardImage(c) {
    var box = el('div', 'card');
    box.appendChild(el('div', 'card-h', '<b>🖼️ 생성 이미지</b><span class="tag">' + esc(c.size || '1024×1024') + '</span>'));
    if (c.gap) {
      box.appendChild(el('p', 'art-sub', '이 기기에는 이미지 파일을 보관하지 않습니다(용량 보호). 아래에서 같은 문구로 다시 만들 수 있습니다.'));
      var bt2 = el('div', 'art-btns');
      var ag2 = el('button', 'btn primary', '🖼️ 같은 문구로 다시 만들기');
      ag2.addEventListener('click', function () { openImageSheet(c.prompt || ''); });
      bt2.appendChild(ag2); box.appendChild(bt2);
      if (c.prompt) box.appendChild(el('p', 'art-sub', esc(c.prompt)));
      return box;
    }
    var w = el('div', 'img-wrap');
    var img = el('img');
    img.src = c.dataUrl || c.url || '';
    img.alt = c.prompt || '생성 이미지';
    w.appendChild(img);
    box.appendChild(w);
    if (c.prompt) box.appendChild(el('p', 'art-sub', esc(c.prompt)));
    var btns = el('div', 'art-btns');
    var dl = el('button', 'btn primary', '📥 이미지 저장');
    dl.addEventListener('click', function () { downloadImage(c); });
    btns.appendChild(dl);
    var again = el('button', 'btn', '🖼️ 다시 만들기');
    again.addEventListener('click', function () { openImageSheet(c.prompt || ''); });
    btns.appendChild(again);
    box.appendChild(btns);
    return box;
  }

  function cardAudio(c) {
    var box = el('div', 'audio-card');
    if (c.gap) {
      box.innerHTML = '<div class="play">🎙️</div><div class="audio-meta"><b>' + esc(c.label || '라노 AI 음성') + '</b><p class="art-sub" style="margin:2px 0 0">이 기기에는 음성 파일을 보관하지 않습니다.</p></div>';
      if (c.text) {
        var b = el('button', 'btn sm', '🎙️ 다시 만들기');
        b.addEventListener('click', function () { makeAudio(c.text); });
        box.appendChild(b);
      }
      return box;
    }
    var audio = el('audio');
    audio.preload = 'metadata';
    var play = el('button', 'play', '▶');
    var meta = el('div', 'audio-meta');
    meta.innerHTML = '<b>🎙️ ' + esc(c.label || '라노 AI 음성') + '</b><div class="track"><i></i></div><time>0:00 / 0:00</time>';
    var dl = el('a', 'btn sm', '📥');
    dl.href = c.url; dl.download = c.name || 'llano-ai.mp3';
    box.appendChild(play); box.appendChild(meta); box.appendChild(dl); box.appendChild(audio);

    var bar = meta.querySelector('.track i'), tt = meta.querySelector('time');
    function tm(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    audio.addEventListener('loadedmetadata', function () { tt.textContent = '0:00 / ' + tm(audio.duration); });
    audio.addEventListener('timeupdate', function () {
      if (audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + '%';
      tt.textContent = tm(audio.currentTime) + ' / ' + tm(audio.duration);
    });
    audio.addEventListener('ended', function () { play.textContent = '▶'; bar.style.width = '0'; });
    play.addEventListener('click', function () {
      if (audio.paused) { audio.play(); play.textContent = '❚❚'; } else { audio.pause(); play.textContent = '▶'; }
    });
    audio.src = c.url;
    if (audio.readyState >= 1 && audio.duration) tt.textContent = '0:00 / ' + tm(audio.duration);
    return box;
  }

  /* ── 서버 통신 ────────────────────────────────────────── */
  function apiFetch(path, body, timeout) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeout || 95000);
    return fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctl.signal
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = JSON.parse(t); } catch (e) { j = null; }
        if (!j) throw new Error('서버 응답을 읽지 못했습니다.');
        if (!r.ok && !j.reply) {
          var e2 = new Error(j.message || j.error || ('오류 ' + r.status));
          e2.code = j.error; throw e2;
        }
        return j;
      });
    }).finally(function () { clearTimeout(timer); });
  }

  /* ── 메시지 보내기 ─────────────────────────────────────── */
  function send(text, opts) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    opts = opts || {};
    closeSheets();
    if (!S.thread.length || threadEl.querySelector('.welcome')) {
      threadEl.innerHTML = ''; threadEl.classList.remove('centered');
      ensureDayPill();
    }

    var memoHit = text.match(/^(.*?)(?:을|를)?\s*(?:기억해\s*둬|기억해줘|기억해|외워\s*둬|외워줘)[.!]?$/);
    if (memoHit && memoHit[1] && memoHit[1].length > 3) {
      addMemo(memoHit[1].trim());
      toast('🧠 기억해 두었습니다');
    }

    pushMsg({ role: 'me', text: text, at: nowHM() });
    threadEl.appendChild(buildMsg({ role: 'me', text: text, at: nowHM() }));
    scrollBottom();
    S.chips = []; renderQuickbar();

    var t = startTyping(text);
    S.busy = true; sendEl.disabled = true;

    var history = S.thread.slice(-11, -1).filter(function (m) { return m.role === 'me' || m.role === 'ai'; })
      .map(function (m) { return { role: m.role === 'me' ? 'user' : 'assistant', text: m.text || '' }; });

    apiFetch('/ai/chat', {
      text: text,
      history: history,
      memo: S.memo,
      profile: S.profile,
      lastReply: S.lastReply
    }).then(function (d) {
      t.done();
      S.busy = false; sendEl.disabled = false;
      if (!d || d.ok === false) { showError(d && (d.message || d.error)); return; }
      handleReply(d, text);
    }).catch(function (e) {
      t.done();
      S.busy = false; sendEl.disabled = false;
      var msg = (e && e.name === 'AbortError') ? '응답이 너무 오래 걸려 끊었습니다. 다시 한 번 말씀해 주세요.'
        : (e && e.message) || '연결이 잠시 끊겼습니다.';
      showError(msg);
    });
  }

  function handleReply(d, asked) {
    var m = { role: 'ai', text: d.reply || '', at: nowHM(), chips: d.chips || [] };
    if (d.card) m.card = d.card;
    if (d.reply) S.lastReply = d.reply;

    if (d.needBirth) {
      m.chips = ['생년월일 넣기'];
    }
    pushMsg(m);
    threadEl.appendChild(buildMsg(m));
    scrollBottom();
    S.chips = d.chips || [];
    renderQuickbar();

    if (d.needBirth) { openBirthSheet(asked); return; }
    if (d.action === 'image' && d.prompt) { openImageSheet(d.prompt, true); return; }
    if (d.action === 'tts' && d.ttsText) { makeAudio(d.ttsText); return; }
  }

  function showError(msg) {
    var m = { role: 'ai', text: '⚠ ' + (msg || '잠시 문제가 생겼습니다.') + '\n다시 한 번 말씀해 주시면 바로 이어서 하겠습니다.', at: nowHM() };
    pushMsg(m);
    threadEl.appendChild(buildMsg(m));
    scrollBottom();
  }

  function startTyping(asked) {
    var steps = ['생각하는 중…'];
    if (/사주|운세|팔자/.test(asked)) steps = ['만세력으로 원국을 세우는 중…', '절기·진태양시를 계산하는 중…', '오늘 일진과 견주는 중…'];
    else if (/부동산|아파트|시세|경매|토지/.test(asked)) steps = ['주소를 확인하는 중…', '국토부 실거래·건축물대장 조회 중…', '시세와 권리를 정리하는 중…'];
    else if (/코인|주식|투자|종목|급등/.test(asked)) steps = ['시세를 받아오는 중…', '지표(이평·RSI·변동성)를 계산하는 중…', '상승확률을 정리하는 중…'];
    else if (/홈페이지|랜딩|사이트|문서|보고서|대본/.test(asked)) steps = ['구성을 짜는 중…', '완성본을 작성하는 중… (20~40초)'];
    else if (/음성|목소리|이미지|그려/.test(asked)) steps = ['준비하는 중…'];

    var wrap = el('div', 'msg');
    wrap.appendChild(avatarEl());
    var col = el('div', 'col');
    col.appendChild(el('div', 'name', '라노 AI · 자연'));
    var b = el('div', 'bubble typing', '<i></i><i></i><i></i>');
    var step = el('div', 'step', steps[0]);
    col.appendChild(b); col.appendChild(step);
    wrap.appendChild(col);
    threadEl.appendChild(wrap); scrollBottom();

    var i = 0;
    var timer = setInterval(function () {
      i = Math.min(steps.length - 1, i + 1);
      step.textContent = steps[i];
    }, 1800);
    return { done: function () { clearInterval(timer); wrap.remove(); } };
  }

  /* ── 사주 생년월일 시트 ────────────────────────────────── */
  function openBirthSheet(pendingText) {
    S.pendingText = pendingText || '';
    var b = S.profile.birth;
    if (b) {
      $('#birthDate').value = b.y + '-' + String(b.m).padStart(2, '0') + '-' + String(b.d).padStart(2, '0');
      if (!b.hourUnknown) $('#birthTime').value = String(b.h).padStart(2, '0') + ':' + String(b.mi || 0).padStart(2, '0');
      $('#birthUnknown').checked = !!b.hourUnknown;
      $('#birthCal').value = b.calendar === 'lunar' ? 'lunar' : 'solar';
      $('#birthGender').value = b.gender || '남';
    }
    $('#sheetBirth').hidden = false;
  }

  /* ── 음성 만들기 ──────────────────────────────────────── */
  function makeAudio(text, voiceKey) {
    text = String(text || '').trim();
    if (!text) { toast('읽을 문구가 없습니다.'); return; }
    if (text.length > 860) text = text.slice(0, 860);
    var host = el('div', 'msg');
    host.appendChild(avatarEl());
    var col = el('div', 'col');
    col.appendChild(el('div', 'name', '라노 AI · 자연'));
    var ph = el('div', 'card', '<div class="card-h"><b>🎙️ 음성을 만드는 중…</b></div><p class="art-sub">' + esc(text.slice(0, 60)) + (text.length > 60 ? '…' : '') + '</p>');
    col.appendChild(ph); host.appendChild(col);
    threadEl.appendChild(host); scrollBottom();

    var voice = voiceKey || 'coral';
    fetch(API + '/ai/tts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, voice: voice, speed: 1.0 })
    }).then(function (r) {
      if (!r.ok) throw new Error('음성 합성에 실패했습니다. (' + r.status + ')');
      return r.blob();
    }).then(function (blob) {
      host.remove();
      var url = URL.createObjectURL(blob);
      var card = { type: 'audio', url: url, label: '라노 AI 음성 · ' + (VOICES[voice] ? VOICES[voice].label : '기본'), name: 'llano-ai-' + Date.now() + '.mp3', text: text };
      var m = { role: 'ai', text: '', at: nowHM(), card: card };
      S.thread.push({ role: 'ai', text: '', at: nowHM(), card: { type: 'audio', label: card.label, gap: true, text: text } });
      if (S.thread.length > 120) S.thread = S.thread.slice(-120);
      save(LS.thread, S.thread);
      threadEl.appendChild(buildMsg(m));
      scrollBottom();
      toast('🎙️ 음성 완성 — ▶ 눌러 들어보세요');
    }).catch(function (e) {
      host.remove();
      showError((e && e.message) || '음성을 만들지 못했습니다.');
    });
  }

  /* ── 이미지 시트 ──────────────────────────────────────── */
  function openImageSheet(prompt, auto) {
    $('#imgPrompt').value = prompt || '';
    $('#sheetImage').hidden = false;
    if (auto) setTimeout(function () { makeImage(); }, 260);
  }
  function makeImage() {
    var prompt = $('#imgPrompt').value.trim();
    if (prompt.length < 2) { toast('무엇을 그릴지 적어 주세요.'); return; }
    $('#sheetImage').hidden = true;

    var um = { role: 'me', text: '🖼️ 이미지: ' + prompt, at: nowHM() };
    pushMsg(um);
    threadEl.appendChild(buildMsg(um));
    scrollBottom();

    var host = el('div', 'msg');
    host.appendChild(avatarEl());
    var col = el('div', 'col');
    col.appendChild(el('div', 'name', '라노 AI · 자연'));
    var ph = el('div', 'card', '<div class="card-h"><b>🖼️ 이미지를 만드는 중…</b></div><p class="art-sub">' + esc(prompt.slice(0, 70)) + '<br>10~30초 걸립니다.</p>');
    col.appendChild(ph); host.appendChild(col);
    threadEl.appendChild(host); scrollBottom();

    apiFetch('/ai/gen-image', { prompt: prompt, size: S.imgSize }, 120000).then(function (d) {
      host.remove();
      if (!d || d.ok === false) { showError((d && d.message) || '이미지를 만들지 못했습니다.'); return; }
      var card = { type: 'image', dataUrl: d.dataUrl, url: d.url, prompt: d.prompt || prompt, size: (d.size || '').replace('x', '×'), model: d.model };
      var m = { role: 'ai', text: '이미지를 만들었습니다. 마음에 안 들면 "다시 만들기"로 구도를 바꿔 보세요.', at: nowHM(), card: card };
      pushMsg(m);
      threadEl.appendChild(buildMsg(m));
      scrollBottom();
    }).catch(function (e) {
      host.remove();
      showError((e && e.message) || '이미지를 만들지 못했습니다.');
    });
  }

  /* ── 제작물 미리보기·저장 ──────────────────────────────── */
  function openPreview(c) {
    openPreview._cur = c;
    var frame = $('#pvFrame');
    $('#pvTitle').textContent = c.kind === 'html' ? '홈페이지 미리보기' : '문서 미리보기';
    if (c.kind === 'html') {
      frame.removeAttribute('srcdoc');
      frame.srcdoc = c.code || '';
    } else {
      frame.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{font-family:-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;padding:28px;line-height:1.7;color:#0f231c;max-width:820px;margin:0 auto}h1,h2,h3{letter-spacing:-.5px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #e4ebe7;padding:7px 9px;font-size:14px}th{background:#f4f9f6}code{background:#f1f6f3;padding:1px 5px;border-radius:5px}</style>' + mdToHtml(c.code || '');
    }
    $('#sheetPreview').hidden = false;
  }
  function mdToHtml(md) {
    var out = esc(md);
    out = out.replace(/^###\s*(.+)$/gm, '<h3>$1</h3>')
      .replace(/^##\s*(.+)$/gm, '<h2>$1</h2>')
      .replace(/^#\s*(.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
      .replace(/^\s*[-*]\s+(.+)$/gm, '<li>$1</li>')
      .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
      .replace(/\n{2,}/g, '</p><p>')
      .replace(/\n/g, '<br>');
    return '<p>' + out + '</p>';
  }
  function downloadArtifact(c) {
    var isHtml = c.kind === 'html';
    var blob = new Blob([c.code || ''], { type: isHtml ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'llano-ai-' + new Date().toISOString().slice(0, 10) + (isHtml ? '.html' : '.md');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast('📥 저장했습니다 — 다운로드 폴더를 확인하세요');
  }
  function downloadImage(c) {
    var src = c.dataUrl || c.url;
    if (!src) return;
    if (src.slice(0, 5) === 'data:') {
      var a = document.createElement('a');
      a.href = src; a.download = 'llano-ai-image-' + Date.now() + '.png';
      document.body.appendChild(a); a.click(); a.remove();
    } else {
      fetch(src).then(function (r) { return r.blob(); }).then(function (b) {
        var u = URL.createObjectURL(b);
        var a = document.createElement('a');
        a.href = u; a.download = 'llano-ai-image-' + Date.now() + '.png';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    toast('🖼️ 이미지를 저장했습니다');
  }

  /* ── 읽어주기(TTS 브라우저) ────────────────────────────── */
  var speaking = false;
  function speak(text, btn) {
    if (!('speechSynthesis' in window)) { toast('이 브라우저는 읽어주기를 지원하지 않습니다.'); return; }
    if (speaking) { window.speechSynthesis.cancel(); speaking = false; if (btn) btn.textContent = '🔊 읽어주기'; return; }
    var t = slim(text).replace(/[#*`>]/g, '').slice(0, 900);
    var u = new SpeechSynthesisUtterance(t);
    u.lang = 'ko-KR'; u.rate = 1.02; u.pitch = 1.0;
    var vs = window.speechSynthesis.getVoices().filter(function (v) { return /ko/i.test(v.lang); });
    if (vs.length) u.voice = vs[0];
    u.onend = function () { speaking = false; if (btn) btn.textContent = '🔊 읽어주기'; };
    speaking = true; if (btn) btn.textContent = '⏹ 멈춤';
    window.speechSynthesis.speak(u);
  }

  /* ── 기억(메모) ───────────────────────────────────────── */
  function addMemo(t) {
    t = String(t || '').trim().slice(0, 140);
    if (!t) return;
    if (S.memo.indexOf(t) >= 0) return;
    S.memo.unshift(t);
    S.memo = S.memo.slice(0, 30);
    save(LS.memo, S.memo);
    $('#memoCount').textContent = S.memo.length;
    renderMemo();
  }
  function renderMemo() {
    var box = $('#memoList');
    box.innerHTML = '';
    if (!S.memo.length) { box.innerHTML = '<p class="art-sub">아직 기억한 것이 없습니다. 대화에서 "이거 기억해 둬"라고 하면 자동으로 저장됩니다.</p>'; return; }
    S.memo.forEach(function (t, i) {
      var d = el('div', 'memo-item', '<span>' + esc(t) + '</span>');
      var x = el('button', '', '✕');
      x.addEventListener('click', function () {
        S.memo.splice(i, 1); save(LS.memo, S.memo);
        $('#memoCount').textContent = S.memo.length;
        renderMemo();
      });
      d.appendChild(x); box.appendChild(d);
    });
  }

  /* ── 퀵 칩 ────────────────────────────────────────────── */
  function renderQuickbar() {
    var q = $('#quickbar');
    q.innerHTML = '';
    if (!S.chips || !S.chips.length) return;
    S.chips.slice(0, 6).forEach(function (t) {
      var c = el('button', 'chip', esc(t));
      c.addEventListener('click', function () {
        if (t === '생년월일 넣기') { openBirthSheet('내 사주 봐줘'); return; }
        send(t);
      });
      q.appendChild(c);
    });
  }

  /* ── 기능 시작(도구 카드) ──────────────────────────────── */
  function toolStart(t) {
    if (t === 'saju') { send('오늘 내 운세 어때?'); return; }
    if (t === 'estate') {
      if (!S.thread.length || threadEl.querySelector('.welcome')) {
      threadEl.innerHTML = ''; threadEl.classList.remove('centered');
    }
      var m = { role: 'ai', text: '주소나 사건번호를 알려주시면 바로 진단해 드립니다.\n· 시세(추정 감정가·평당가)\n· 권리·경매 여부\n· 확인해야 할 것', at: nowHM(), chips: ['서울 강남구 역삼동 736', '2025타경10433', '부산 해운대구 우동 1400'] };
      pushMsg(m); threadEl.appendChild(buildMsg(m)); S.chips = m.chips; renderQuickbar(); scrollBottom();
      return;
    }
    if (t === 'invest') { send('지금 오를 코인 추천해 줘'); return; }
    if (t === 'make') { $('#sheetPlus').hidden = false; return; }
  }

  /* ── 시트 열고 닫기 ───────────────────────────────────── */
  function closeSheets() {
    ['#sheetProfile', '#sheetBirth', '#sheetMemo', '#sheetImage', '#sheetInstall', '#sheetPlus'].forEach(function (s) {
      var n = $(s); if (n) n.hidden = true;
    });
  }
  $$('.sheet').forEach(function (s) {
    s.addEventListener('click', function (e) { if (e.target === s && s.id !== 'sheetProfile') s.hidden = true; });
  });

  /* ── 프로필 ──────────────────────────────────────────── */
  function openProfile(first) {
    var p = S.profile;
    $('#profTitle').textContent = first ? '라노 AI입니다 👋' : '내 정보';
    $('#profSub').textContent = first ? '어떻게 불러 드릴까요? 이름만 넣으면 바로 시작합니다.' : '이름과 생년월일을 바꾸면 다음 답변부터 반영됩니다.';
    $('#profNick').value = p.nick || '';
    if (p.birth) {
      $('#profDate').value = p.birth.y + '-' + String(p.birth.m).padStart(2, '0') + '-' + String(p.birth.d).padStart(2, '0');
      if (!p.birth.hourUnknown) $('#profTime').value = String(p.birth.h).padStart(2, '0') + ':' + String(p.birth.mi || 0).padStart(2, '0');
      $('#profCal').value = p.birth.calendar === 'lunar' ? 'lunar' : 'solar';
      $('#profGender').value = p.birth.gender || '남';
    }
    $('#profSkip').hidden = !first;
    $('#sheetProfile').hidden = false;
    setTimeout(function () { try { $('#profNick').focus(); } catch (e) {} }, 120);
  }
  function readProfileForm() {
    var nick = $('#profNick').value.trim().slice(0, 12);
    S.profile.nick = nick;
    var dv = $('#profDate').value;
    if (dv) {
      var p = dv.split('-');
      var tv = $('#profTime').value;
      var hm = tv ? tv.split(':') : null;
      S.profile.birth = {
        y: +p[0], m: +p[1], d: +p[2],
        hourUnknown: !hm,
        h: hm ? +hm[0] : 12, mi: hm ? +hm[1] : 0,
        gender: $('#profGender').value,
        calendar: $('#profCal').value
      };
    }
    save(LS.profile, S.profile);
    updateWho();
  }
  function updateWho() {
    var n = S.profile.nick;
    $('#topSub').textContent = n ? n + '님 · 24시간 온라인' : '24시간 비서 · 온라인';
    document.title = (n ? n + '님 · ' : '') + '라노 AI';
  }

  /* ── 이벤트 연결 ──────────────────────────────────────── */
  $('#form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = inputEl.value.trim();
    if (!v) return;
    inputEl.value = ''; autoGrow();
    send(v);
  });
  inputEl.addEventListener('input', autoGrow);
  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      var v = inputEl.value.trim();
      if (!v) return;
      inputEl.value = ''; autoGrow(); send(v);
    }
  });
  function autoGrow() {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(132, inputEl.scrollHeight) + 'px';
  }

  $('#btnNew').addEventListener('click', newChat);
  $('#btnMore').addEventListener('click', function (e) {
    e.stopPropagation();
    var m = $('#moreMenu'); m.hidden = !m.hidden;
  });
  document.addEventListener('click', function (e) {
    var m = $('#moreMenu');
    if (m && !m.hidden && !m.contains(e.target) && e.target.id !== 'btnMore') m.hidden = true;
  });
  $$('#moreMenu button').forEach(function (b) {
    b.addEventListener('click', function () {
      $('#moreMenu').hidden = true;
      var a = b.getAttribute('data-act');
      if (a === 'new') newChat();
      if (a === 'profile') openProfile(false);
      if (a === 'memo') { renderMemo(); $('#sheetMemo').hidden = false; }
      if (a === 'install') doInstall();
      if (a === 'clear') {
        if (confirm('이 기기의 대화 기록을 모두 지울까요? (기억한 것은 남습니다)')) {
          S.thread = []; save(LS.thread, S.thread); renderThread();
          toast('대화 기록을 지웠습니다');
        }
      }
    });
  });
  function newChat() {
    S.thread = []; save(LS.thread, S.thread); S.chips = [];
    renderQuickbar(); renderThread();
    inputEl.focus();
  }

  $('#btnMenu').addEventListener('click', function () { $('#rail').classList.add('open'); $('#railScrim').classList.add('on'); });
  function closeRail() { $('#rail').classList.remove('open'); $('#railScrim').classList.remove('on'); }
  $('#railScrim').addEventListener('click', closeRail);
  $('#railClose').addEventListener('click', closeRail);
  $$('#toolList .tool').forEach(function (b) {
    b.addEventListener('click', function () { closeRail(); toolStart(b.getAttribute('data-tool')); });
  });
  $('#btnProfile').addEventListener('click', function () { closeRail(); openProfile(false); });
  $('#btnMemo').addEventListener('click', function () { closeRail(); renderMemo(); $('#sheetMemo').hidden = false; });
  $('#btnInstall2').addEventListener('click', function () { closeRail(); doInstall(); });

  $('#btnInstall').addEventListener('click', doInstall);

  $('#btnPlus').addEventListener('click', function () { $('#sheetPlus').hidden = false; });
  $('#plusClose').addEventListener('click', function () { $('#sheetPlus').hidden = true; });
  $$('#plusGrid button').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.getAttribute('data-act');
      $('#sheetPlus').hidden = true;
      if (a === 'saju') send('오늘 내 운세 어때?');
      if (a === 'estate') toolStart('estate');
      if (a === 'invest') send('지금 오를 코인 추천해 줘');
      if (a === 'image') openImageSheet('');
      if (a === 'tts') { inputEl.value = '이 문구로 음성 만들어 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'site') { inputEl.value = '홈페이지 만들어 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'doc') { inputEl.value = '문서 작성해 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'memo') { renderMemo(); $('#sheetMemo').hidden = false; }
    });
  });

  $('#profSave').addEventListener('click', function () {
    readProfileForm();
    $('#sheetProfile').hidden = true;
    if (!S.thread.length) renderThread();
    toast(S.profile.nick ? S.profile.nick + '님, 반갑습니다!' : '시작합니다!');
  });
  $('#profSkip').addEventListener('click', function () { $('#sheetProfile').hidden = true; });

  $('#birthSave').addEventListener('click', function () {
    var dv = $('#birthDate').value;
    if (!dv) { toast('생년월일을 넣어 주세요.'); return; }
    var p = dv.split('-');
    var unknown = $('#birthUnknown').checked;
    var tv = $('#birthTime').value;
    var hm = (!unknown && tv) ? tv.split(':') : null;
    S.profile.birth = {
      y: +p[0], m: +p[1], d: +p[2],
      hourUnknown: !hm,
      h: hm ? +hm[0] : 12, mi: hm ? +hm[1] : 0,
      gender: $('#birthGender').value,
      calendar: $('#birthCal').value
    };
    save(LS.profile, S.profile);
    $('#sheetBirth').hidden = true;
    send(S.pendingText || '내 사주 봐줘');
  });
  $('#birthCancel').addEventListener('click', function () { $('#sheetBirth').hidden = true; });
  $('#birthUnknown').addEventListener('change', function () { $('#birthTime').disabled = this.checked; });

  $('#memoAdd').addEventListener('click', function () {
    addMemo($('#memoInput').value); $('#memoInput').value = '';
  });
  $('#memoInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { addMemo(this.value); this.value = ''; }
  });
  $('#memoClose').addEventListener('click', function () { $('#sheetMemo').hidden = true; });

  $$('#imgSize button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#imgSize button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on'); S.imgSize = b.getAttribute('data-size');
    });
  });
  $('#imgGo').addEventListener('click', makeImage);
  $('#imgCancel').addEventListener('click', function () { $('#sheetImage').hidden = true; });
  $('#pvClose').addEventListener('click', function () { $('#sheetPreview').hidden = true; $('#pvFrame').srcdoc = ''; });
  $('#pvDownload').addEventListener('click', function () {
    var c = openPreview._cur;
    if (c) downloadArtifact(c);
  });
  $('#instOk').addEventListener('click', function () { $('#sheetInstall').hidden = true; });

  /* ── 음성 입력 ────────────────────────────────────────── */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, recOn = false;
  $('#btnMic').addEventListener('click', function () {
    if (!SR) { toast('이 브라우저는 음성 입력을 지원하지 않습니다. (크롬 권장)'); return; }
    if (recOn) { try { rec.stop(); } catch (e) {} return; }
    rec = new SR();
    rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = false;
    var base = inputEl.value;
    rec.onresult = function (ev) {
      var t = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) t += ev.results[i][0].transcript;
      inputEl.value = (base ? base + ' ' : '') + t;
      autoGrow();
    };
    rec.onerror = function () { toast('음성을 듣지 못했습니다. 다시 눌러 주세요.'); };
    rec.onend = function () { recOn = false; $('#btnMic').classList.remove('on'); };
    try { rec.start(); recOn = true; $('#btnMic').classList.add('on'); toast('🎙️ 말씀하세요…'); }
    catch (e) { recOn = false; }
  });

  /* ── PWA 설치 ────────────────────────────────────────── */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    S.deferred = e;
    if (!isStandalone()) $('#btnInstall').hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    $('#btnInstall').hidden = true;
    toast('📲 라노 AI 앱이 설치되었습니다');
  });
  function doInstall() {
    if (S.deferred) {
      S.deferred.prompt();
      S.deferred.userChoice.then(function (c) {
        if (c && c.outcome === 'accepted') { $('#btnInstall').hidden = true; toast('📲 설치를 시작했습니다'); }
        S.deferred = null;
      });
      return;
    }
    var ua = navigator.userAgent;
    var steps = $('#instSteps');
    if (/KAKAOTALK|Instagram|FBAN|FBAV|NAVER|Line/i.test(ua)) {
      $('#instSub').textContent = '지금은 앱 안 브라우저입니다. 오른쪽 위 ⋯ 에서 "다른 브라우저로 열기(크롬/사파리)"를 누른 뒤 설치해 주세요.';
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      $('#instSub').textContent = '사파리 하단의 공유 버튼을 누르고 "홈 화면에 추가"를 선택하세요.';
      steps.innerHTML = '<li><b>공유</b> 버튼(□↑) → <b>홈 화면에 추가</b></li><li><b>추가</b>를 누르면 완료</li>';
    } else if (/Android/i.test(ua)) {
      $('#instSub').textContent = '크롬 오른쪽 위 ⋮ → "홈 화면에 추가" 또는 "앱 설치"를 누르세요.';
      steps.innerHTML = '<li>크롬 오른쪽 위 <b>⋮</b></li><li><b>홈 화면에 추가</b> → <b>설치</b></li><li>홈 화면의 <b>라노 AI</b> 아이콘으로 실행</li>';
    } else {
      $('#instSub').textContent = 'PC 크롬 주소창 오른쪽의 설치 아이콘을 누르면 앱처럼 열립니다.';
    }
    $('#sheetInstall').hidden = false;
  }
  if (isStandalone()) {
    var bi = $('#btnInstall'); if (bi) bi.style.display = 'none';
  } else {
    var bi = $('#btnInstall'); if (bi) bi.style.display = 'inline-flex';
  }

  /* ── 서비스워커 ──────────────────────────────────────── */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/ai/sw.js', { scope: '/ai/' }).catch(function () {});
    });
  }

  /* ── 시작 ────────────────────────────────────────────── */
  $('#memoCount').textContent = S.memo.length;
  if (window.innerWidth < 560) inputEl.placeholder = '무엇이든 시켜 주세요';
  updateWho();
  renderThread();
  if (!S.profile.nick) setTimeout(function () { openProfile(true); }, 500);
  autoGrow();

  /* 앱 바로가기 (?q=saju|estate|invest) */
  function runShortcut() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('q') || ''; } catch (e) { q = ''; }
    if (!q) return;
    try { history.replaceState(null, '', '/ai/'); } catch (e) {}
    if (q === 'saju') send('오늘 내 운세 어때?');
    else if (q === 'estate') toolStart('estate');
    else if (q === 'invest') send('지금 오를 코인 추천해 줘');
  }
  if (S.profile.nick) setTimeout(runShortcut, 700);
  else runShortcut._pending = true;
  $('#profSave').addEventListener('click', function () {
    if (runShortcut._pending) { runShortcut._pending = false; setTimeout(runShortcut, 600); }
  });
})();
