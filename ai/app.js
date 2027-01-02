/* ══════════════════════════════════════════════════════════════════════
   라노 AI (LLANO AI) — 단독 앱 프런트  · 2026-12-13
   · 대화 / 사주 / 부동산 / 이미지 / 음성 / 홈페이지 제작
   · 대화·프로필·기억은 이 브라우저(localStorage)에만 저장합니다.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = 'https://llano-api.djh22321.workers.dev';
  var LS = { profile: 'ai.profile.v2', thread: 'ai.thread.v2', memo: 'ai.memo.v2', chapters: 'ai.chapters.v1', activeChap: 'ai.activeChap.v1' };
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
    chapters: load(LS.chapters, []),
    activeChapId: load(LS.activeChap, ''),
    busy: false,
    lastReply: '',
    imgSize: '1024x1024',
    deferred: null,
    pendingText: '',
    chips: []
  };
  if (!Array.isArray(S.memo)) S.memo = [];
  if (!Array.isArray(S.thread)) S.thread = [];
  if (!Array.isArray(S.chapters)) S.chapters = [];
  if (!S.activeChapId) { S.activeChapId = 'ch_' + Date.now(); save(LS.activeChap, S.activeChapId); }

  /* 🔒 2026-12-22 — 예전에 기기에 저장된 대화(말풍선·예시 칩)에도 남아 있는 실제 사업자번호를
     공개 예시 번호(123-45-67890)로 바꿉니다(대표님 지시 — 예시 버튼 사업자번호 제거). */
  (function aiScrubBizNo() {
    var NEEDLE = ['549', '08', '03264'].join('-'), SAFE = '123-45-67890', hit = 0;
    function scrub(v) {
      if (typeof v === 'string') { if (v.indexOf(NEEDLE) >= 0) { hit++; return v.split(NEEDLE).join(SAFE); } return v; }
      if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) v[i] = scrub(v[i]); return v; }
      if (v && typeof v === 'object') { Object.keys(v).forEach(function (k) { v[k] = scrub(v[k]); }); return v; }
      return v;
    }
    try {
      scrub(S.thread); scrub(S.chapters); scrub(S.memo);
      if (hit) { save(LS.thread, S.thread); save(LS.chapters, S.chapters); save(LS.memo, S.memo); }
    } catch (eScrub) { }
  })();

  function chapTitleFromThread(arr) {
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].role === 'user' && arr[i].text) {
        var s = String(arr[i].text).replace(/\s+/g, ' ').trim();
        if (s) return s.length > 22 ? s.slice(0, 22) + '…' : s;
      }
    }
    return (typeof t1 === 'function' ? t1('새 대화 챕터') : '새 대화 챕터');
  }
  function saveCurrentChapter() {
    if (!S.thread.length) { renderChapters(); return; }
    var id = S.activeChapId || ('ch_' + Date.now());
    S.activeChapId = id; save(LS.activeChap, id);
    var title = chapTitleFromThread(S.thread);
    var idx = -1;
    for (var i = 0; i < S.chapters.length; i++) { if (S.chapters[i].id === id) { idx = i; break; } }
    var item = { id: id, title: title, updatedAt: Date.now(), msgs: S.thread.slice(-120) };
    if (idx >= 0) S.chapters.splice(idx, 1);
    S.chapters.unshift(item);
    if (S.chapters.length > 40) S.chapters = S.chapters.slice(0, 40);
    save(LS.chapters, S.chapters);
    renderChapters();
  }
  function openChapter(id) {
    if (S.thread.length) saveCurrentChapter();
    var found = null;
    for (var i = 0; i < S.chapters.length; i++) { if (S.chapters[i].id === id) { found = S.chapters[i]; break; } }
    if (!found) return;
    S.activeChapId = found.id; save(LS.activeChap, S.activeChapId);
    S.thread = Array.isArray(found.msgs) ? found.msgs.slice() : [];
    save(LS.thread, S.thread);
    S.chips = []; renderQuickbar(); renderThread(); renderChapters();
    closeRail();
    /* 🧹 2026-12-22 — ☰ 저장된 대화에서 고른 대화는 방금 불러온 그대로 보여야 하므로
       switchMode('ai') 의 '빈 창으로 새로 시작'을 잠시 끕니다. */
    if (typeof switchMode === 'function') {
      window.__llanoAiKeep = true;
      try { switchMode('ai'); } finally { window.__llanoAiKeep = false; }
    }
  }
  /* 🧹 2026-12-22 대표님 지시 — AI 비서 창은 열 때마다 항상 깨끗한 빈 대화로 시작합니다.
     이전 대화는 지우지 않고 '저장된 대화'(☰ 메뉴)에 챕터로 보관만 합니다. */
  function aiFreshStart() {
    if (S.thread.length) { try { saveCurrentChapter(); } catch (eAF0) { } }
    S.activeChapId = 'ch_' + Date.now(); save(LS.activeChap, S.activeChapId);
    S.thread = []; save(LS.thread, S.thread); S.chips = []; S.lastReply = '';
    try { if (inputEl) { inputEl.value = ''; autoGrow(); } } catch (eAF1) { }
    renderQuickbar(); renderThread(); renderChapters();
  }
  function deleteChapter(id) {
    S.chapters = S.chapters.filter(function (c) { return c.id !== id; });
    save(LS.chapters, S.chapters);
    if (S.activeChapId === id) {
      S.activeChapId = 'ch_' + Date.now(); save(LS.activeChap, S.activeChapId);
      S.thread = []; save(LS.thread, S.thread); S.chips = []; renderQuickbar(); renderThread();
    }
    renderChapters();
  }
  function renderChapters() {
    var box = $('#chapBox'), list = $('#chapList'), cnt = $('#chapCount');
    if (!box || !list) return;
    if (!S.chapters.length) { box.hidden = true; return; }
    box.hidden = false;
    if (cnt) cnt.textContent = String(S.chapters.length);
    list.innerHTML = '';
    S.chapters.forEach(function (c) {
      var row = el('div', 'chap-row');
      var b = el('button', 'chap-btn' + (c.id === S.activeChapId ? ' on' : ''));
      b.type = 'button';
      b.textContent = c.title || (typeof t1 === 'function' ? t1('대화 챕터') : '대화 챕터');
      b.title = c.title || '';
      b.addEventListener('click', function () { openChapter(c.id); });
      var d = el('button', 'chap-del', '×');
      d.type = 'button';
      d.title = (typeof t1 === 'function' ? t1('이 챕터 삭제') : '이 챕터 삭제');
      d.addEventListener('click', function (e) { e.stopPropagation(); deleteChapter(c.id); });
      row.appendChild(b); row.appendChild(d);
      list.appendChild(row);
    });
  }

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
    try { if (window.LLANO18) msg = window.LLANO18.t(msg); } catch (e) {}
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
  /* ── 라노 공식 마스코트 (2026-12-21) — 눈 깜빡임(투명 WebP)·숨쉬기(CSS)·통통 바운스 ── */
  var MASCOT_WEBP = './mascot/llano_mascot.webp';
  var MASCOT_PNG = './mascot/llano_mascot.png';
  function llmImgHtml(extra) {
    return '<img class="llm-img" src="' + MASCOT_WEBP + '" alt="" ' + (extra || '') +
      ' draggable="false" decoding="async" onerror="this.onerror=null;this.src=\'' + MASCOT_PNG + '\'">';
  }
  function llmHop(m) {
    if (!m || !m.classList) return;
    m.classList.remove('llm-hop');
    void m.offsetWidth;
    m.classList.add('llm-hop');
  }
  function llmFirstHop(m) { if (m) setTimeout(function () { llmHop(m); }, 380); }
  document.addEventListener('click', function (ev) {
    var t = ev.target, m = t && t.closest ? t.closest('.llm') : null;
    if (m) llmHop(m);
  }, { passive: true });
  document.addEventListener('animationend', function (ev) {
    if (ev && ev.animationName === 'llmHop' && ev.target && ev.target.classList) ev.target.classList.remove('llm-hop');
  });
  function avatarEl() {
    var a = el('div', 'avatar avm llm');
    a.setAttribute('role', 'img');
    a.setAttribute('aria-label', '라노 공식 마스코트');
    a.title = '라노 공식 마스코트';
    a.innerHTML = '<span class="llm-breathe">' + llmImgHtml('loading="lazy"') + '</span>';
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
    saveCurrentChapter();
  }
  /* ══════════════════════════════════════════════════════════════════════
     ☑️ AI 대화 선택 삭제 (2026-12-17 · 대표님 지시 "기록지우기도 선택으로 해서 지워야지")
       · 말풍선을 길게 누르면(480ms) 선택 모드 — 왼쪽 체크박스로 원하는 답변만 골라 삭제합니다.
       · ☰ 메뉴 「☑️ 대화 선택해서 지우기」로도 들어옵니다. 전체 삭제는 기존 그대로 남겨 둡니다.
       · 삭제는 이 기기의 대화(ai.thread.v2)에서 그 말풍선만 정확히 지웁니다. 나머지는 그대로.
     ══════════════════════════════════════════════════════════════════════ */
  var TH_SEL = { on: false, idx: {} };
  function thSelCount() { return Object.keys(TH_SEL.idx).length; }
  function thSelVisibleIdx() {
    var out = [];
    S.thread.forEach(function (m, i) { if (m && m.role !== 'me') out.push(i); });
    return out;
  }
  function thSelAllOn() {
    var v = thSelVisibleIdx();
    return v.length > 0 && v.every(function (i) { return !!TH_SEL.idx[String(i)]; });
  }
  function thSelSyncBar() {
    var bar = $('#thSelBar');
    if (threadEl) threadEl.classList.toggle('sel-mode', !!TH_SEL.on);
    if (bar) bar.hidden = !TH_SEL.on;
    if (!TH_SEL.on) return;
    var c = thSelCount();
    if ($('#thSelAll')) $('#thSelAll').textContent = thSelAllOn() ? t1('전체 해제') : t1('전체 선택');
    if ($('#thSelCount')) $('#thSelCount').textContent = t1('{n}개 선택', { n: c });
    if ($('#thSelDel')) { $('#thSelDel').textContent = '🗑️ ' + t1('선택 삭제') + '(' + c + ')'; $('#thSelDel').disabled = (c === 0); }
    if ($('#thSelCancel')) $('#thSelCancel').textContent = t1('취소');
  }
  function thSelEnter(idx) {
    TH_SEL.on = true; TH_SEL.idx = {};
    if (idx !== undefined && idx !== null && idx !== '') TH_SEL.idx[String(idx)] = true;
    thSelSyncBar(); renderThread();
  }
  function thSelExit() {
    if (!TH_SEL.on) return;
    TH_SEL.on = false; TH_SEL.idx = {};
    thSelSyncBar(); renderThread();
  }
  function thSelToggle(idx) {
    if (!TH_SEL.on) return;
    var k = String(idx);
    if (TH_SEL.idx[k]) delete TH_SEL.idx[k]; else TH_SEL.idx[k] = true;
    thSelSyncBar(); renderThread();
  }
  function thSelToggleAll() {
    if (!TH_SEL.on) return;
    var all = thSelAllOn();
    thSelVisibleIdx().forEach(function (i) {
      var k = String(i);
      if (all) delete TH_SEL.idx[k]; else TH_SEL.idx[k] = true;
    });
    thSelSyncBar(); renderThread();
  }
  function thSelDelete() {
    var ids = Object.keys(TH_SEL.idx);
    if (!ids.length) return;
    var n0 = ids.length;
    var ask = t1('선택한 대화 {n}개를 이 기기에서 지울까요?', { n: n0 }) + '\n' + t1('나머지 대화는 그대로 남습니다.');
    try { if (!confirm(ask)) return; } catch (e) { }
    var drop = {};
    ids.forEach(function (k) { drop[String(k)] = true; });
    S.thread = S.thread.filter(function (m, i) { return !drop[String(i)]; });
    try { save(LS.thread, S.thread); } catch (e2) { }
    try { if (S.thread.length) saveCurrentChapter(); } catch (e3) { }
    TH_SEL.on = false; TH_SEL.idx = {};
    thSelSyncBar(); renderThread();
    try { toast(t1('대화 {n}개를 지웠습니다', { n: n0 })); } catch (e4) { }
  }
  /* 480ms 길게 누르기(터치·마우스) — 친구 목록과 같은 방식 */
  var TH_LP_AT = 0;
  function thLongPress(node, fire) {
    var timer = null, sx = 0, sy = 0;
    function cancel() { if (timer) { clearTimeout(timer); timer = null; } }
    function go() {
      timer = null;
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (eV) { }
      fire();
    }
    node.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length > 1) { cancel(); return; }
      var t = (e.touches && e.touches[0]) || e;
      sx = t.clientX; sy = t.clientY;
      cancel(); timer = setTimeout(go, 480);
    }, { passive: true });
    node.addEventListener('touchmove', function (e) {
      if (!timer) return;
      var t = (e.touches && e.touches[0]) || e;
      if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) cancel();
    }, { passive: true });
    node.addEventListener('touchend', function () { TH_LP_AT = Date.now(); cancel(); }, { passive: true });
    node.addEventListener('touchcancel', cancel, { passive: true });
    node.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      if (Date.now() - TH_LP_AT < 900) return;
      sx = e.clientX; sy = e.clientY;
      cancel(); timer = setTimeout(go, 480);
    });
    node.addEventListener('mousemove', function (e) {
      if (!timer) return;
      if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel();
    });
    node.addEventListener('mouseup', cancel);
    node.addEventListener('mouseleave', cancel);
    node.addEventListener('contextmenu', function (e) { e.preventDefault(); cancel(); go(); });
  }
  function thDecorate(node, idx) {
    var picked = !!TH_SEL.idx[String(idx)];
    node.setAttribute('data-th-idx', String(idx));
    node.classList.add('sel');
    if (picked) node.classList.add('picked');
    var chk = document.createElement('span');
    chk.className = 'fl-check' + (picked ? ' on' : '');
    chk.setAttribute('aria-hidden', 'true');
    chk.textContent = picked ? '✓' : '';
    node.insertBefore(chk, node.firstChild);
    node.setAttribute('role', 'checkbox');
    node.setAttribute('aria-checked', picked ? 'true' : 'false');
    node.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      thSelToggle(idx);
    }, true);
  }
  try {
    if ($('#thSelAll')) $('#thSelAll').addEventListener('click', thSelToggleAll);
    if ($('#thSelDel')) $('#thSelDel').addEventListener('click', thSelDelete);
    if ($('#thSelCancel')) $('#thSelCancel').addEventListener('click', thSelExit);
  } catch (eThWire) { }
  window.LLANO_THREAD_SEL_OFF = function () { try { thSelExit(); } catch (e) { } };
  window.LLANO_THREAD_SEL = function () {
    if (!S.thread.some(function (m) { return m && m.role !== 'me'; })) { toast(t1('지울 대화가 아직 없습니다')); return; }
    thSelEnter('');
  };

  function renderThread() {
    threadEl.innerHTML = '';
    if (!S.thread.length) {
      if (TH_SEL.on) { TH_SEL.on = false; TH_SEL.idx = {}; }
      threadEl.classList.add('centered'); thSelSyncBar(); renderWelcome(); return;
    }
    threadEl.classList.remove('centered');
    ensureDayPill();
    /* 2026-12-16 대표님 지시 — 화면에는 비서의 답변만 보입니다(내 질문 말풍선은 그리지 않음). */
    S.thread.forEach(function (m, idx) {
      if (!m) return;
      /* 2026-12-22 대표님 지시 — 내가 친 글(노란 말풍선)도 AI 답변(민트 말풍선)과 색으로 확실히 구분해 함께 보입니다.
         단, 길게 눌러 선택 삭제할 때는 기존처럼 답변 말풍선만 고릅니다. */
      if (m.role === 'me' && TH_SEL.on) return;
      var node = buildMsg(m);
      if (!node) return;
      if (TH_SEL.on) thDecorate(node, idx);
      else thLongPress(node, function () { thSelEnter(idx); });
      threadEl.appendChild(node);
    });
    thSelSyncBar();
    scrollBottom(false);
  }
  /* 🌿 2026-12-15 첫 화면 — 카드는 입력창 바로 위에 슬림하게.
     개인 이름(대표님·동호님)은 기본으로 쓰지 않습니다(전 세계 사용자 공통). */
  function t1(ko, vars) { try { return window.LLANO18 ? window.LLANO18.t(ko, vars) : ko; } catch (e) { return ko; } }
  function logoMarkUrl() {
    var l = '';
    try { l = document.body.getAttribute('data-logo') || ''; } catch (e) { l = ''; }
    if (l === 'white') return '/ai/logo-mark-white.png?v=20261216tm';
    if (l === 'dark') return '/ai/logo-mark-dark.png?v=20261216tm';
    if (l === 'badge') return '/ai/icon-192.png?v=20261216tm';
    return '/ai/logo-llano-one.png?v=20261216tm';
  }
  function renderWelcome() {
    /* 2026-12-18 — 카톡 벤치마킹 시안 접목:
       슬로건 알약 → LIVE 통역 띠 → 검색 카드(4×2) → 바로 쓰는 기능 3카드 → 인기 검색 칩 → 27개국 띠.
       기존 기능(사주·부동산·검색·제작·통화 등)은 그대로 두고 '찾는 방식'만 카톡처럼 정리했습니다. */
    var w = el('div', 'welcome lk-welcome');
    var TILE = [
      { k: 'web',    b: '웹 검색',     svg: '<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.4 2.3 3.6 5.1 3.6 8.2S14.4 17.9 12 20.2c-2.4-2.3-3.6-5.1-3.6-8.2S9.6 6.1 12 3.8z"/>' },
      { k: 'image',  b: '이미지',      svg: '<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4.2 17.4l4.6-4.2 3.4 3 2.6-2.4 4.8 4.2"/>' },
      { k: 'video',  b: '영상',        svg: '<rect x="3.4" y="5.4" width="12.6" height="13.2" rx="3"/><path d="M16 11l4.6-2.9v7.8L16 13z"/>' },
      { k: 'place',  b: '맛집·장소',   svg: '<path d="M12 21c4-4.2 6.4-7.4 6.4-10.2A6.4 6.4 0 0 0 5.6 10.8C5.6 13.6 8 16.8 12 21z"/><circle cx="12" cy="10.4" r="2.3"/>' },
      { k: 'estate', b: '부동산·시세', svg: '<path d="M4 10.6 12 4l8 6.6V19a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19z"/><path d="M9.4 20.4v-5.2h5.2v5.2"/>' },
      { k: 'market', b: '최저가',      svg: '<path d="M5.4 8h13.2l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H8.2a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M8.8 8V6.6a3.2 3.2 0 0 1 6.4 0V8"/>' },
      { k: 'saju',   b: '사주·운세',   alt: 1, svg: '<path d="M12 3.4l1.9 4.6 4.9.4-3.7 3.2 1.1 4.8L12 13.9l-4.2 2.5 1.1-4.8-3.7-3.2 4.9-.4z"/><path d="M18.6 16.6l.8 1.9 2 .2-1.5 1.3.5 2-1.8-1.1-1.8 1.1.5-2-1.5-1.3 2-.2z"/>' },
      { k: 'gov',    b: '공공데이터',  svg: '<path d="M3.6 9.4 12 4.4l8.4 5z"/><path d="M5.4 9.4v8.2M9.8 9.4v8.2M14.2 9.4v8.2M18.6 9.4v8.2M3.6 19.4h16.8"/>' }
    ];
    var tiles = TILE.map(function (x) {
      return '<button type="button" class="lk-tile' + (x.alt ? ' alt' : '') + '" data-lk="' + x.k + '"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + x.svg + '</svg></span><b>' + esc(t1(x.b)) + '</b></button>';
    }).join('');
    var PC = [['오늘의 사주', '🔮'], ['역삼동 시세', '🏠'], ['성수동 맛집', '🍽️'], ['아이폰 최저가', '🛒'], ['도쿄 항공권', '✈️'], ['오늘 환율', '📈']];
    var chips = PC.map(function (c) {
      return '<button type="button" class="lk-chip" data-lkq="' + esc(c[0]) + '"><span class="k">' + c[1] + '</span>' + esc(t1(c[0])) + '</button>';
    }).join('');
    w.innerHTML =
      '<div class="lk-greet">' +
        '<span class="llm llm-hero" id="lkHeroMascot" role="img" aria-label="라노 공식 마스코트 — 눌러서 인사하기" title="라노">' +
          '<span class="llm-breathe">' + llmImgHtml('') + '</span>' +
        '</span>' +
        '<p class="hero-slogan">🌿 ' + esc(t1('하나로 다 통하는 세상, 라노 AI')) + '</p>' +
      '</div>' +
      '<div class="lk-live" aria-hidden="true"><span class="pulse"></span><b>LIVE</b> ' + esc(t1('통역')) +
        ' <span class="lg">KR</span> 안녕하세요 <span class="ar">→</span> <span class="lg">JP</span> こんにちは <span class="ar">→</span> <span class="lg">US</span> Hello</div>' +
      '<div class="lk-searchcard">' +
        '<form class="lk-field" id="lkSearchForm" autocomplete="off">' +
          '<svg class="mg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="M16 16l4 4"/></svg>' +
          '<input id="lkSearchInput" type="search" enterkeyhint="search" data-tio-label="🔍 검색" placeholder="" aria-label="' + esc(t1('AI 통합 검색')) + '">' +
          '<button type="button" class="lk-mic" id="lkSearchMic" aria-label="' + esc(t1('음성으로 말하기')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="10" rx="3"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v4"/></svg></button>' +
        '</form>' +
        '<div class="lk-grid4">' + tiles + '</div>' +
      '</div>' +
      '<div class="lk-secttl"><span class="t"><span class="dot"></span>' + esc(t1('바로 쓰는 기능')) + '</span></div>' +
      '<div class="lk-frow">' +
        '<button type="button" class="lk-fcard" data-lk="interp"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 6.2h8.2M7.5 4.2v2M9.6 6.2c-.5 3.4-2.6 5.8-5.6 7.2M4.6 9.4c1.2 2.2 3 3.6 5.2 4.4"/><path d="M12.6 19.8l3.4-8.6 3.4 8.6M13.9 17h4.2"/></svg></span><b>' + esc(t1('동시통역')) + '</b><i>' + esc(t1('27개국 실시간')) + '</i></button>' +
        '<button type="button" class="lk-fcard" data-lk="call"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="6.4" width="12.4" height="11.2" rx="3.2"/><path d="M15.6 11.4l4.4-2.8v7.2l-4.4-2.8z"/></svg></span><b>' + esc(t1('화상회의')) + '</b><i>' + esc(t1('설치 없이 1초')) + '</i></button>' +
        '<button type="button" class="lk-fcard" data-lk="make"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 3.8l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><path d="M6.4 12.6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><path d="M14.4 14.4 20 20M13.2 15.6l6.2 6.2" stroke-linecap="round"/></svg></span><b>' + esc(t1('원클릭 제작')) + '</b><i>' + esc(t1('이미지·영상·노래')) + '</i></button>' +
      '</div>' +
      '<div class="lk-chips">' + chips + '</div>' +
      '<div class="lk-world"><div class="wl">🌏 ' + esc(t1('27개국 동시통역 · 광고 없음')) + '</div><div class="wc">' +
        '<span class="on">KR</span><span>JP</span><span>US</span><span>VN</span><span>TH</span><span>ID</span><span>PH</span><span>MN</span>' +
      '</div></div>';
    threadEl.appendChild(w);
    llmFirstHop(w.querySelector('#lkHeroMascot'));

    function lkAct(k) {
      try {
        if (k === 'web') { inputEl.value = '일목요연하게 찾아 줘: '; inputEl.focus(); autoGrow(); toast(t1('무엇이든 물어보시면 실시간 검색해 정리해 드려요')); return; }
        if (k === 'image') { openImageSheet(''); return; }
        if (k === 'video') { inputEl.value = '영상 만들어 줘: '; inputEl.blur(); autoGrow(); return; }
        if (k === 'place') { var gb = document.querySelector('#moreMenu [data-act="geo"]'); if (gb) gb.click(); return; }
        if (k === 'estate') { toolStart('estate'); return; }
        if (k === 'market') { inputEl.value = '최저가 찾아 줘: '; inputEl.focus(); autoGrow(); return; }
        if (k === 'saju') { toolStart('saju'); return; }
        if (k === 'gov') { toolStart('gov'); return; }
        if (k === 'make') { toolStart('make'); return; }
        if (k === 'call') { var cb = document.querySelector('#modeTabs [data-mode="call"]'); if (cb) cb.click(); return; }
        if (k === 'interp') {
          var sb = document.querySelector('#modeTabs [data-mode="sns"]');
          if (sb) sb.click();
          setTimeout(function () { var qo = document.querySelector('#snsQGrid [data-sq="open"]'); if (qo) qo.click(); }, 260);
          return;
        }
      } catch (eLkA) { }
    }
    w.addEventListener('click', function (ev) {
      var t = ev.target;
      var b = t && t.closest ? t.closest('[data-lk]') : null;
      if (b) { lkAct(b.getAttribute('data-lk')); return; }
      var q = t && t.closest ? t.closest('[data-lkq]') : null;
      if (q) { send(q.getAttribute('data-lkq')); return; }
    });
    var f = w.querySelector('#lkSearchForm');
    if (f) f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var inp = w.querySelector('#lkSearchInput');
      var q = String((inp && inp.value) || '').trim();
      if (!q) { try { inputEl.focus(); } catch (e1) { } return; }
      send(q);
    });
    var mic = w.querySelector('#lkSearchMic');
    if (mic) mic.addEventListener('click', function () { var mb = document.querySelector('#btnMic'); if (mb) mb.click(); });
  }

  /* ── 말풍선 만들기 ────────────────────────────────────── */
  function buildMsg(m) {
    var isMe = m.role === 'me';
    var wrap = el('div', 'msg' + (isMe ? ' me' : ''));
    if (!isMe) wrap.appendChild(avatarEl());
    var col = el('div', 'col');
    if (!isMe) col.appendChild(el('div', 'name', '라노 AI · 자연'));

    /* 🔗 2026-12-16 — 실시간 검색: 출처 칩·전화·지도 바로가기 카드를 답변 말풍선 위에 */
    if (!isMe && m.card && m.card.type === 'web') {
      var _qk = webQuickCard(m.card);
      if (_qk) col.appendChild(_qk);
    }

    if (m.text) {
      var body = el('div', 'body');
      var b = el('div', 'bubble');
      b.setAttribute('data-orig', m.text);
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
    /* 2026-12-14 ① 3사 매출 원스톱 연결 — 답변 아래 바로 예약·발급 버튼
       (사주·부동산 카드는 카드 안에 같은 버튼이 있어 한 번만 보입니다) */
    var cardHasCta = !!(m.card && (m.card.type === 'saju' || m.card.type === 'estate'));
    if (!isMe && m.cta && m.cta.href && !cardHasCta) {
      var cta = el('a', 'cta');
      cta.href = m.cta.href;
      cta.target = '_blank';
      cta.rel = 'noopener';
      cta.innerHTML = '<span class="cta-em">' + esc(m.cta.emoji || '→') + '</span>' +
        '<span class="cta-tx"><b>' + esc(m.cta.label || '') + '</b><i>' + esc(m.cta.sub || '') + '</i></span>' +
        '<span class="cta-go">바로가기 ›</span>';
      col.appendChild(cta);
    }
    if (!isMe && m.text) {
      var acts = el('div', 'msg-acts');
      var say = el('button', 'mini-btn', '🔊 읽어주기');
      say.addEventListener('click', function () {
        var bEl = col.querySelector('.bubble');
        speak((bEl && bEl.getAttribute('data-tr-text')) || m.text, say);
      });
      acts.appendChild(say);
      var talk = el('button', 'mini-btn', '🎙️ 음성으로 만들기');
      talk.addEventListener('click', function () {
        var bEl = col.querySelector('.bubble');
        makeAudio(slim((bEl && bEl.getAttribute('data-tr-text')) || m.text).slice(0, 860));
      });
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
    if (c.type === 'artifact') return cardArtifact(c);
    if (c.type === 'image') return cardImage(c);
    if (c.type === 'audio') return cardAudio(c);
    if (c.type === 'web') return cardWeb(c);
    if (c.type === 'video') return cardVideo(c);
    if (c.type === 'song') return cardSong(c);
    if (c.type === 'gov') return cardGov(c);
    if (c.type === 'loading') return el('div', 'card', '<div class="card-h"><b>⏳ ' + esc(c.title || '만드는 중') + '</b></div><p class="art-sub">' + esc(c.sub || '') + '</p>');
    return null;
  }

  function cardSaju(c) {
    var box = el('div', 'card');    var h = el('div', 'card-h', '<b>🔮 사주 원국</b><span class="tag">' + esc(c.birthText || '') + '</span>');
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
    var a = el('a', 'btn primary', '🔮 명운사주 정밀 풀이');
    a.href = c.link || 'https://myeongunsaju.com'; a.target = '_blank'; a.rel = 'noopener';
    foot.appendChild(a);
    var a2 = el('a', 'btn', '🌙 달결 사주 (연애·궁합)');
    a2.href = 'https://dalkyeol.com'; a2.target = '_blank'; a2.rel = 'noopener';
    foot.appendChild(a2);
    var bEdit = el('button', 'btn', '✏️ 생년월일 수정');
    bEdit.addEventListener('click', function () { openSajuSheet(); });
    foot.appendChild(bEdit);
    box.appendChild(foot);
    box.appendChild(el('p', 'card-cta-note', '정밀 사주·궁합은 명운사주 · 달결 공식 사이트에서 24시간 바로 이용하실 수 있습니다.'));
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
    var a = el('a', 'btn primary', '📄 13,100원 정밀 권리분석 PDF 발급');
    a.href = c.link || 'https://llano.co.kr'; a.target = '_blank'; a.rel = 'noopener';
    foot.appendChild(a);
    box.appendChild(foot);
    box.appendChild(el('p', 'card-cta-note', '권리분석 리포트 · 필수서류 5종 · 발급 즉시 PDF'));
    return box;
  }

  /* 🏛️ 2026-12-15 — 공공데이터(건축물대장·공시지가·실거래·사업자) 표 카드 */
  function cardGov(c) {
    var box = el('div', 'card');
    var title = c.title || '공공데이터 조회';
    box.appendChild(el('div', 'card-h', '<b>🏛️ ' + esc(title) + '</b><span class="tag">' + esc(c.pending ? '확인 대기' : '정부 공개데이터') + '</span>'));
    var addr = c.road || c.jibun || c.addr || '';
    if (addr) box.appendChild(el('div', 'art-sub', esc(addr)));
    if (c.rows && c.rows.length) {
      var tb = el('div', 'gov-rows');
      c.rows.forEach(function (r) {
        var row = el('div', 'gov-row');
        row.appendChild(el('span', '', esc(r.k)));
        row.appendChild(el('b', '', esc(r.v)));
        tb.appendChild(row);
      });
      box.appendChild(tb);
    }
    var t = c.trades || null;
    if (t) {
      var tags = el('div', 'saju-meta');
      if (t.apt) tags.appendChild(el('span', 'pill-tag', '아파트 ' + t.apt + '건'));
      if (t.rh) tags.appendChild(el('span', 'pill-tag', '연립 ' + t.rh + '건'));
      if (t.offi) tags.appendChild(el('span', 'pill-tag', '오피스텔 ' + t.offi + '건'));
      if (t.land) tags.appendChild(el('span', 'pill-tag', '토지 ' + t.land + '건'));
      if (t.nrg) tags.appendChild(el('span', 'pill-tag', '상업업무용 ' + t.nrg + '건'));
      if (tags.children.length) box.appendChild(tags);
    }
    if (c.appraisal && c.appraisal.total) {
      box.appendChild(el('p', 'art-sub', '추정 감정가 ' + man(c.appraisal.total) + '원' +
        (c.appraisal.perPyeong ? ' · 평당 ' + won(Math.round(c.appraisal.perPyeong / 10000)) + '만원' : '') +
        ' · 신뢰도 ' + (c.appraisal.confidence || '—')));
    }
    if (c.recent && c.recent.length) {
      var ul = el('ul', 'est-lines');
      c.recent.forEach(function (x) {
        var a = Number(x.amount) || 0;
        var py = x.area ? Math.round((x.area / 3.305785) * 10) / 10 : 0;
        ul.appendChild(el('li', '', esc(x.kind + ' · ' + (x.name || '') + ' · ' +
          (x.area ? x.area + '㎡(' + py + '평) · ' : '') + man(a) + '원 · ' + x.ymd)));
      });
      box.appendChild(ul);
    }
    if (c.deed && c.deed.text) box.appendChild(el('p', 'art-sub', '📜 ' + esc(c.deed.text)));
    if (c.notice) box.appendChild(el('p', 'art-sub', '⚠ ' + esc(c.notice)));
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
    w.appendChild(el('span', 'img-zoom-hint', '🔍 눌러서 크게'));
    /* 2026-12-13 대표님 지적 — 만든 이미지를 누르면 확대되어야 합니다. */
    w.addEventListener('click', function () { openLightbox(c.dataUrl || c.url, c.prompt); });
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

  /* ── 🔗 2026-12-16 — 상단 출처·전화·지도 바로가기 카드 ──────────────
     · 출처 칩: 파비콘 + 제목·사이트명 → 누르면 새 창에서 엽니다.
     · 전화번호: tel: 로 바로 걸기(누르면 통화 기록에도 저장).
     * 지도: 네이버 지도 / 구글 지도 / 카카오맵으로 바로 보기. */
  function wqFav(site) {
    var d = String(site || '').replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./, '');
    return d ? ('https://www.google.com/s2/favicons?domain=' + encodeURIComponent(d) + '&sz=64') : '';
  }
  function webQuickCard(c) {
    if (!c) return null;
    var srcs = (c.sources || []).filter(function (s) { return s && s.url && /^https?:\/\//i.test(String(s.url)); });
    var phones = (c.phones || []).filter(function (p) { return p && p.digits; });
    var maps = (c.maps || []).filter(function (m) { return m && m.url && /^https?:\/\//i.test(String(m.url)); });
    if (!srcs.length && !phones.length && !maps.length) return null;
    var box = el('div', 'web-quick');
    if (srcs.length) {
      var head = el('div', 'wq-head');
      head.innerHTML = '<b>' + esc(t1('🔗 출처')) + '</b><span>' + esc(t1('실시간 검색')) + '</span>' +
        (c.addr ? '<em>' + esc(c.addr) + '</em>' : '');
      box.appendChild(head);
      var row = el('div', 'wq-src');
      srcs.slice(0, 6).forEach(function (s) {
        var a = el('a', 'wq-chip');
        a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.title = (s.title || s.site || '출처') + ' ↗';
        var fav = el('img', 'wq-fav');
        fav.alt = ''; fav.loading = 'lazy'; fav.decoding = 'async';
        fav.src = wqFav(s.site || s.url);
        fav.addEventListener('error', function () { try { fav.style.display = 'none'; } catch (e) { } });
        var tx = el('span', 'wq-t');
        tx.innerHTML = '<b>' + esc(s.title || s.site || '출처') + '</b><i>' + esc(s.site || '') + ' ↗</i>';
        a.appendChild(fav); a.appendChild(tx);
        row.appendChild(a);
      });
      box.appendChild(row);
    }
    if (phones.length || maps.length) {
      var acts = el('div', 'wq-acts');
      phones.slice(0, 3).forEach(function (p) {
        var a = el('a', 'wq-act tel');
        a.href = 'tel:' + String(p.digits).replace(/[^0-9+]/g, '');
        a.innerHTML = '<span aria-hidden="true">📞</span><b>' + esc(p.text || p.digits) + '</b>';
        a.title = (p.text || p.digits) + ' · ' + t1('눌러서 바로 전화');
        a.addEventListener('click', function (ev) {
          if (ev && ev.preventDefault) ev.preventDefault();   /* 2026-12-16 — 발신 중 화면 + 한 번만 걸리게 */
          try { telDial('', p.text || p.digits, p.digits); } catch (e) { }
        });
        acts.appendChild(a);
      });
      maps.forEach(function (m) {
        var a = el('a', 'wq-act map ' + esc(m.id || ''));
        a.href = m.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        var ic = m.id === 'naver' ? '🟢' : (m.id === 'kakao' ? '🟡' : '🔵');
        a.innerHTML = '<span aria-hidden="true">' + ic + '</span><b>' + esc(t1(m.label || m.id || '지도')) + '</b>';
        acts.appendChild(a);
      });
      box.appendChild(acts);
    }
    return box;
  }

  /* ── 🔍 실시간 웹 검색 카드 ──────────────────────────── */
  function cardWeb(c) {
    var box = el('div', 'card');
    var eng = c.engine === 'openai' ? '인터넷 실시간' : (c.engine ? String(c.engine) : '검색');
    box.appendChild(el('div', 'card-h', '<b>🔍 실시간 웹 검색</b><span class="tag">' + esc(eng) + '</span>'));
    if (c.query) box.appendChild(el('div', 'web-q', '<span>🔎</span><div>검색어 <b>' + esc(c.query) + '</b></div>'));
    var list = el('div', 'web-list');
    (c.sources || []).slice(0, 6).forEach(function (s) {
      if (!s || !s.url) return;
      var a = el('a', 'web-item');
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = '<b>' + esc(s.title || s.site || s.url) + '</b>' +
        (s.snippet ? '<span>' + esc(String(s.snippet).slice(0, 120)) + (String(s.snippet).length > 120 ? '…' : '') + '</span>' : '') +
        '<span class="web-site">' + esc(s.site || '출처') + ' ↗</span>';
      list.appendChild(a);
    });
    if (list.children.length) box.appendChild(list);
    else if (c.engine === 'openai') box.appendChild(el('p', 'art-sub', '이 답변은 방금 인터넷에서 확인한 내용입니다(출처 링크는 검색 결과에 없었습니다).'));
    else box.appendChild(el('p', 'art-sub', '출처 링크를 받지 못했습니다. 검색어를 조금 바꿔 다시 시켜 주세요.'));
    box.appendChild(el('p', 'art-sub', '※ 실시간 검색 결과(' + esc(c.at || '') + ')입니다. 가격·일정은 바뀔 수 있습니다.'));
    var foot = el('div', 'card-foot');
    var b = el('button', 'btn', '🔄 다시 검색');
    b.addEventListener('click', function () { send(c.query ? (c.query + ' 다시 찾아줘') : '다시 찾아줘'); });
    foot.appendChild(b);
    box.appendChild(foot);
    return box;
  }

  /* ── 🎬 영상 스토리보드 카드 ─────────────────────────── */
  function cardVideo(c) {
    var box = el('div', 'card');
    var fmt = c.format === 'long' ? '가로 16:9' : '쇼츠 9:16';
    box.appendChild(el('div', 'card-h', '<b>🎬 영상 스토리보드</b><span class="tag">' + esc(fmt) + ' · 약 ' + (c.totalSec || 0) + '초</span>'));
    box.appendChild(el('div', 'art-title', esc(c.title || '영상')));
    if (c.hook) box.appendChild(el('p', 'art-sub', '첫 3초: ' + esc(c.hook)));

    var wrap = el('div');
    (c.scenes || []).forEach(function (s) {
      var d = el('div', 'scene');
      d.innerHTML = '<div class="sn">' + s.n + '</div><div>' +
        '<div class="sc-cap">' + esc(s.caption || '') + '<span class="sc-sec">' + (s.sec || 0) + '초</span></div>' +
        (s.narr ? '<div class="sc-narr">' + esc(s.narr) + '</div>' : '') +
        (s.visual ? '<div class="sc-vis">🖼 ' + esc(s.visual) + '</div>' : '') + '</div>';
      wrap.appendChild(d);
    });
    box.appendChild(wrap);

    if (c.hashtags && c.hashtags.length) {
      var tags = el('div', 'saju-meta');
      c.hashtags.forEach(function (h) { tags.appendChild(el('span', 'pill-tag', esc(h))); });
      box.appendChild(tags);
    }
    if (c.bgm) box.appendChild(el('p', 'art-sub', '🎼 배경음악: ' + esc(c.bgm)));
    if (c.cta) box.appendChild(el('p', 'art-sub', '마무리: ' + esc(c.cta)));

    var btns = el('div', 'art-btns');
    var play = el('button', 'btn primary', '▶ 자막 미리보기');
    play.addEventListener('click', function () { openPlayer(c); });
    btns.appendChild(play);
    if (c.narration) {
      var na = el('button', 'btn', '🎙️ 나레이션 음성');
      na.addEventListener('click', function () { makeAudio(c.narration, 'onyx'); });
      btns.appendChild(na);
    }
    if (c.scenes && c.scenes[0] && c.scenes[0].visual) {
      var im = el('button', 'btn', '🖼️ 첫 장면 이미지');
      im.addEventListener('click', function () { openImageSheet(c.scenes[0].visual); });
      btns.appendChild(im);
    }
    var sv = el('button', 'btn', '📥 대본 저장');
    sv.addEventListener('click', function () {
      var t = ['# ' + (c.title || '영상 대본'), '', '형식: ' + fmt + ' · 약 ' + (c.totalSec || 0) + '초', ''];
      if (c.hook) t.push('첫 3초: ' + c.hook, '');
      (c.scenes || []).forEach(function (s) {
        t.push('## 장면 ' + s.n + ' (' + (s.sec || 0) + '초)');
        if (s.caption) t.push('- 자막: ' + s.caption);
        if (s.narr) t.push('- 나레이션: ' + s.narr);
        if (s.visual) t.push('- 화면: ' + s.visual);
        t.push('');
      });
      if (c.narration) t.push('## 전체 나레이션', c.narration, '');
      if (c.cta) t.push('## 마무리', c.cta, '');
      if (c.hashtags && c.hashtags.length) t.push(c.hashtags.join(' '));
      downloadText('llano-ai-video-' + Date.now() + '.txt', t.join('\n'));
    });
    btns.appendChild(sv);
    box.appendChild(btns);
    return box;
  }

  /* ── 🎵 노래 카드 ─────────────────────────────────────── */
  function cardSong(c) {
    var box = el('div', 'card');
    box.appendChild(el('div', 'card-h', '<b>🎵 노래</b><span class="tag">' + esc(c.genre || '') + ' · ' + (c.bpm || 80) + ' BPM</span>'));
    box.appendChild(el('div', 'art-title', esc(c.title || '노래')));
    var meta = el('div', 'song-meta');
    if (c.key) meta.appendChild(el('span', 'pill-tag', esc(c.key + '키')));
    if (c.mood) meta.appendChild(el('span', 'pill-tag', esc(c.mood)));
    if (c.durationSec) meta.appendChild(el('span', 'pill-tag', Math.round(c.durationSec / 60) + '분 ' + (c.durationSec % 60) + '초'));
    if (meta.children.length) box.appendChild(meta);

    (c.structure || []).forEach(function (p) {
      var d = el('div', 'song-part');
      d.appendChild(el('b', '', esc(p.part || '')));
      var pp = el('p', '', esc((p.lines || []).join('\n')));
      d.appendChild(pp);
      box.appendChild(d);
    });

    if (c.chords && c.chords.length) {
      var ch = el('div', 'chord-row');
      c.chords.forEach(function (x) {
        (x.prog || []).forEach(function (n) { ch.appendChild(el('span', 'chord', esc(n))); });
      });
      box.appendChild(ch);
      box.appendChild(el('p', 'art-sub', '※ 위 코드는 ' + esc((c.chords[0] || {}).part || '') + ' 기준입니다 · 코드 진행 순서대로 반복'));
    }
    if (c.singTip) box.appendChild(el('p', 'art-sub', '🎤 ' + esc(c.singTip)));

    var btns = el('div', 'art-btns');
    var gd = el('button', 'btn primary', '🎹 가이드 멜로디 듣기');
    gd.addEventListener('click', function () { playSongGuide(c, gd); });
    btns.appendChild(gd);
    if (c.lyrics) {
      var rd = el('button', 'btn', '🎙️ 가사 낭독');
      rd.addEventListener('click', function () { makeAudio(String(c.lyrics).replace(/\[/g, '').replace(/\]/g, ': '), 'coral'); });
      btns.appendChild(rd);
    }
    var sv = el('button', 'btn', '📥 가사 저장');
    sv.addEventListener('click', function () {
      var t = ['# ' + (c.title || '노래'),
        '장르: ' + (c.genre || '') + ' · ' + (c.bpm || 80) + ' BPM · ' + (c.key || 'C') + '키', ''];
      (c.structure || []).forEach(function (p) {
        t.push('[' + (p.part || '') + ']');
        (p.lines || []).forEach(function (l) { t.push(l); });
        t.push('');
      });
      if (c.chords && c.chords.length) {
        t.push('## 코드');
        c.chords.forEach(function (x) { t.push((x.part || '') + ': ' + (x.prog || []).join(' - ')); });
        t.push('');
      }
      if (c.stylePrompt) t.push('## 작곡 스타일 프롬프트', c.stylePrompt);
      downloadText('llano-ai-song-' + Date.now() + '.txt', t.join('\n'));
    });
    btns.appendChild(sv);
    var cp = el('button', 'btn', '📋 스타일 프롬프트 복사');
    cp.addEventListener('click', function () {
      var txt = (c.stylePrompt || '') || ((c.genre || '') + ' ' + (c.mood || '') + ' ' + (c.bpm || 80) + 'bpm');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast('📋 복사했습니다 — 작곡 AI에 붙여 넣으세요'); },
          function () { toast('복사할 수 없습니다. 길게 눌러 복사해 주세요.'); });
      } else toast('이 브라우저는 복사를 지원하지 않습니다.');
    });
    btns.appendChild(cp);
    box.appendChild(btns);
    return box;
  }

  /* ── 🎹 가이드 멜로디 (브라우저에서 직접 소리로) ── */
  var SONG = { ctx: null, stop: null, btn: null };
  var NOTE_BASE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function noteFreq(n) {
    var m = String(n || '').match(/^([A-G](?:#|b)?)(\d)$/);
    if (!m) return 0;
    var semi = NOTE_BASE[m[1]];
    if (semi == null) return 0;
    return 440 * Math.pow(2, ((Number(m[2]) + 1) * 12 + semi - 69) / 12);
  }
  function chordNotes(name) {
    var m = String(name || '').match(/^([A-G](?:#|b)?)(.*)$/);
    if (!m) return [];
    var root = noteFreq(m[1] + '3');
    if (!root) return [];
    var q = m[2] || '';
    var third = /m(?!aj)/.test(q) ? 3 : 4;
    var fifth = /dim/.test(q) ? 6 : (/aug/.test(q) ? 8 : 7);
    var semi = function (n) { return root * Math.pow(2, n / 12); };
    var out = [root, semi(third), semi(fifth)];
    if (/7/.test(q)) out.push(semi(/maj7/.test(q) ? 11 : 10));
    return out;
  }
  function stopSong() {
    if (SONG.stop) { try { SONG.stop(); } catch (e) {} SONG.stop = null; }
    if (SONG.ctx) {
      try { if (SONG.ctx.state !== 'closed') SONG.ctx.close(); } catch (e) {}
      SONG.ctx = null;
    }
    if (SONG.btn) { SONG.btn.textContent = '🎹 가이드 멜로디 듣기'; SONG.btn = null; }
  }
  function playSongGuide(c, btn) {
    if (SONG.ctx) { stopSong(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { toast('이 브라우저는 소리를 만들 수 없습니다.'); return; }
    var ctx = new AC();
    SONG.ctx = ctx; SONG.btn = btn;
    btn.textContent = '⏹ 멈춤';
    var bpm = Math.max(40, Math.min(200, Number(c.bpm) || 80));
    var beat = 60 / bpm;
    var chords = [];
    ((c.chords || []).length ? c.chords : [{ prog: ['C', 'G', 'Am', 'F'] }]).forEach(function (x) {
      (x.prog || []).forEach(function (n) { chords.push(n); });
    });
    if (!chords.length) chords = ['C', 'G', 'Am', 'F'];
    var melody = (c.melody || []).slice(0, 16);
    var t0 = ctx.currentTime + 0.08;
    var master = ctx.createGain();
    master.gain.value = 0.28; master.connect(ctx.destination);
    var total = 0;
    chords.slice(0, 8).forEach(function (name, i) {
      var at = t0 + i * beat * 4;
      chordNotes(name).forEach(function (f) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.12, at + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, at + beat * 3.6);
        o.connect(g); g.connect(master);
        o.start(at); o.stop(at + beat * 3.9);
      });
      total = Math.max(total, i * beat * 4 + beat * 4);
    });
    melody.forEach(function (n, i) {
      var f = noteFreq(n); if (!f) return;
      var at = t0 + i * beat;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + beat * 0.92);
      o.connect(g); g.connect(master);
      o.start(at); o.stop(at + beat);
      total = Math.max(total, i * beat + beat);
    });
    var endAt = Date.now() + total * 1000 + 300;
    SONG.stop = null;
    var tick = setInterval(function () {
      if (!SONG.ctx) { clearInterval(tick); return; }
      if (Date.now() >= endAt) { clearInterval(tick); stopSong(); toast('🎵 가이드 멜로디 끝'); }
    }, 300);
    toast('🎵 ' + Math.round(bpm) + ' BPM · ' + chords.slice(0, 8).join(' - '));
  }

  /* ── 🖼️ 이미지 확대 뷰어 (라이트박스) ────────────────── */
  var LB = { scale: 1, x: 0, y: 0, src: '', prompt: '', d0: 0, s0: 1, px: 0, py: 0, x0: 0, y0: 0, moved: false, lastTap: 0 };
  function lbClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lbApply() {
    var img = $('#lbImg');
    if (!img) return;
    img.style.transform = 'translate(' + LB.x.toFixed(1) + 'px,' + LB.y.toFixed(1) + 'px) scale(' + LB.scale.toFixed(3) + ')';
    var st = $('#lbStage');
    if (st) { if (LB.scale > 1.02) st.classList.add('zoomed'); else st.classList.remove('zoomed'); }
    var zb = $('#lbZoom');
    if (zb) zb.textContent = LB.scale > 1.02 ? '🔎 원래대로' : '🔍 확대';
  }
  function lbReset() { LB.scale = 1; LB.x = 0; LB.y = 0; lbApply(); var st = $('#lbStage'); if (st) st.classList.remove('drag'); }
  function openLightbox(src, prompt) {
    if (!src) return;
    LB.src = src; LB.prompt = prompt || '';
    var img = $('#lbImg');
    img.src = src;
    img.alt = prompt || '이미지';
    $('#lbCap').textContent = prompt || '';
    $('#lbTitle').textContent = '이미지 크게 보기';
    $('#imageLightbox').hidden = false;
    document.body.style.overflow = 'hidden';
    lbReset();
  }
  function closeLightbox() {
    $('#imageLightbox').hidden = true;
    document.body.style.overflow = '';
    lbReset();
    $('#lbImg').removeAttribute('src');
  }
  function lbToggleZoom(cx, cy) {
    var stage = $('#lbStage');
    var rect = stage.getBoundingClientRect();
    if (LB.scale > 1.02) { LB.scale = 1; LB.x = 0; LB.y = 0; }
    else {
      var zx = (cx == null ? rect.width / 2 : cx - rect.left) - rect.width / 2;
      var zy = (cy == null ? rect.height / 2 : cy - rect.top) - rect.height / 2;
      LB.scale = 2.5;
      LB.x = -zx * 0.6; LB.y = -zy * 0.6;
    }
    lbApply();
  }
  (function bindLightbox() {
    var box = $('#imageLightbox');
    if (!box) return;
    var stage = $('#lbStage');
    $('#lbClose').addEventListener('click', closeLightbox);
    var zb = $('#lbZoom');
    if (zb) zb.addEventListener('click', function () { lbToggleZoom(null, null); });
    $('#lbSave').addEventListener('click', function () {
      if (LB.src) downloadSrc(LB.src);
    });
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target === stage) closeLightbox();
    });
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      LB.scale = lbClamp(LB.scale * (e.deltaY < 0 ? 1.12 : 0.89), 1, 6);
      if (LB.scale <= 1.02) { LB.x = 0; LB.y = 0; }
      lbApply();
    }, { passive: false });
    stage.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        LB.d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        LB.s0 = LB.scale; LB.moved = true;
      } else if (e.touches.length === 1) {
        LB.px = e.touches[0].clientX; LB.py = e.touches[0].clientY;
        LB.x0 = LB.x; LB.y0 = LB.y; LB.moved = false;
      }
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && LB.d0 > 0) {
        var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        LB.scale = lbClamp(LB.s0 * d / LB.d0, 1, 6);
        lbApply(); e.preventDefault();
      } else if (e.touches.length === 1 && LB.scale > 1.02) {
        var t = e.touches[0];
        LB.x = LB.x0 + (t.clientX - LB.px);
        LB.y = LB.y0 + (t.clientY - LB.py);
        if (Math.abs(t.clientX - LB.px) > 5 || Math.abs(t.clientY - LB.py) > 5) {
          LB.moved = true; stage.classList.add('drag');
        }
        lbApply(); e.preventDefault();
      }
    }, { passive: false });
    stage.addEventListener('touchend', function (e) {
      stage.classList.remove('drag');
      if (e.touches.length > 0) return;
    });
    /* 두 번 탭/더블클릭 — pointerup 으로 한 곳에서 받습니다(터치·마우스 공통).
       dblclick 을 같이 두면 터치에서 두 번 토글되어 제자리로 돌아갔습니다(2026-12-14 확인). */
    stage.addEventListener('pointerup', function (e) {
      var now = Date.now();
      if (now - LB.lastTap < 340) {
        lbToggleZoom(e.clientX, e.clientY);
        LB.lastTap = 0;
      } else LB.lastTap = now;
    });
  })();

  /* ── ▶ 영상 스토리보드 플레이어 ───────────────────────── */
  var PL = { scenes: [], idx: 0, elapsed: 0, total: 0, timer: null, paused: false };
  function plFmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function openPlayer(c) {
    var scenes = (c.scenes || []).filter(function (s) { return s; });
    if (!scenes.length) { toast('장면이 없습니다.'); return; }
    PL.scenes = scenes; PL.idx = 0; PL.elapsed = 0; PL.paused = false;
    PL.total = scenes.reduce(function (a, s) { return a + (Number(s.sec) || 5); }, 0) || 1;
    $('#plTitle').textContent = c.title || '영상 미리보기';
    $('#storyPlayer').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#plPlay').textContent = '❚❚';
    plStep(0);
    clearInterval(PL.timer);
    PL.timer = setInterval(function () {
      if (PL.paused) return;
      PL.elapsed += 0.1;
      if (PL.elapsed >= PL.total) { PL.elapsed = PL.total; plStep(PL.scenes.length - 1); closePlayer(); return; }
      var acc = 0, k = 0;
      for (var i = 0; i < PL.scenes.length; i++) {
        acc += (Number(PL.scenes[i].sec) || 5);
        if (PL.elapsed < acc) { k = i; break; }
      }
      if (k !== PL.idx) plStep(k);
      else {
        $('#plBar').style.width = (PL.elapsed / PL.total * 100) + '%';
        $('#plTime').textContent = plFmt(PL.elapsed) + ' / ' + plFmt(PL.total);
      }
    }, 100);
  }
  function plStep(i) {
    PL.idx = i;
    var s = PL.scenes[i] || {};
    $('#plCaption').textContent = s.caption || '';
    $('#plNarr').textContent = s.narr || s.visual || '';
    $('#plBar').style.width = (PL.elapsed / PL.total * 100) + '%';
    $('#plTime').textContent = plFmt(PL.elapsed) + ' / ' + plFmt(PL.total);
    var f = $('#plFrame');
    f.style.animation = 'none';
    void f.offsetWidth;
    f.style.animation = 'fade .2s ease both';
  }
  function closePlayer() {
    clearInterval(PL.timer); PL.timer = null;
    $('#storyPlayer').hidden = true;
    document.body.style.overflow = '';
  }
  (function bindPlayer() {
    var p = $('#storyPlayer');
    if (!p) return;
    $('#plClose').addEventListener('click', closePlayer);
    $('#plPlay').addEventListener('click', function () {
      PL.paused = !PL.paused;
      $('#plPlay').textContent = PL.paused ? '▶' : '❚❚';
    });
  })();

  /* ── 텍스트·이미지 저장 도우미 ────────────────────────── */
  function downloadText(name, text) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast('📥 저장했습니다 — 다운로드 폴더를 확인하세요');
  }
  function downloadSrc(src) {
    var a = document.createElement('a');
    if (src.slice(0, 5) === 'data:') {
      a.href = src; a.download = 'llano-ai-image-' + Date.now() + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      toast('🖼️ 원본을 저장했습니다');
      return;
    }
    fetch(src).then(function (r) { return r.blob(); }).then(function (b) {
      var u = URL.createObjectURL(b);
      var a2 = document.createElement('a');
      a2.href = u; a2.download = 'llano-ai-image-' + Date.now() + '.png';
      document.body.appendChild(a2); a2.click(); a2.remove();
      toast('🖼️ 원본을 저장했습니다');
    }).catch(function () { window.open(src, '_blank', 'noopener'); });
  }

  /* ── 서버 통신 ────────────────────────────────────────── */
  function apiFetch(path, body, timeout) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeout || 95000);
    /* 2026-12-17 — 라노 원은 사용자 모드만입니다. 관리자 토큰(X-Admin-Token)을 보내지 않습니다. */
    var __h = { 'Content-Type': 'application/json' };
    return fetch(API + path, {
      method: 'POST',
      headers: __h,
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

  /* ══════════════════════════════════════════════════════════════════
     🪪 2026-12-18 — 화면이 서버에 보내는 계정 구분값(uid).
       · 음성 생성(/ai/tts)·이용권 지급은 이 uid 로 서버의 일일·월 한도와
         계정 차단이 그 계정에만 정확히 적용됩니다(다른 계정으로 빠져나가지 않게).
       · 지갈 화면(LLANO_CREDIT.uid)과 똑같은 값을 먼저 쓰고, 없으면 저장소에서 읽습니다.
     ══════════════════════════════════════════════════════════════════ */
  function loUid() {
    try { if (window.LLANO_CREDIT && typeof window.LLANO_CREDIT.uid === 'function') return window.LLANO_CREDIT.uid() || ''; } catch (e0) { }
    try {
      var a = JSON.parse(localStorage.getItem('llano.sns.acct.v1') || 'null');
      if (a && a.id) return String(a.id).toLowerCase().replace(/[^a-z0-9._:-]/g, '').slice(0, 64);
    } catch (e1) { }
    var u = '';
    try { u = localStorage.getItem('llano.one.uid.v1') || ''; } catch (e2) { u = ''; }
    return /^[a-z0-9][a-z0-9._:-]{5,63}$/.test(u) ? u : '';
  }

  /* ── 메시지 보내기 ─────────────────────────────────────── */
  /* ══════════════════════════════════════════════════════════════════
     🌍 2026-12-15 (#69662) — 앱에서 고른 나라를 서버에 함께 보냅니다.
       · 나라를 직접 고르면 그 나라가 1순위(예: 한국에서 프랑스 선택 → 프랑스 현지 뉴스·날씨·환율)
       · 아무것도 안 고르면(auto) 서버가 실제 접속 국가(request.cf.country)를 씁니다.
     ══════════════════════════════════════════════════════════════════ */
  var LS_LOC_CC = 'llano.one.country.v1';
  var LS_LOC_MANUAL = 'llano.one.lang.manual.v1';
  var LANG_CC = {
    ko: 'KR', en: 'US', ja: 'JP', zh: 'CN', 'zh-TW': 'TW', ms: 'MY', th: 'TH', id: 'ID', vi: 'VN', tl: 'PH',
    km: 'KH', mn: 'MN', kk: 'KZ', ru: 'RU', es: 'ES', pt: 'BR', de: 'DE', fr: 'FR', it: 'IT', nl: 'NL',
    pl: 'PL', tr: 'TR', ar: 'SA', hi: 'IN', bn: 'BD', ur: 'PK', uz: 'UZ'
  };
  var CC_NAME_KO = {
    KR: '대한민국', US: '미국', JP: '일본', CN: '중국', TW: '대만', MY: '말레이시아', TH: '태국',
    ID: '인도네시아', VN: '베트남', PH: '필리핀', KH: '캄보디아', MN: '몽골', KZ: '카자흐스탄', RU: '러시아',
    ES: '스페인', BR: '브라질', DE: '독일', FR: '프랑스', IT: '이탈리아', NL: '네덜란드', PL: '폴란드',
    TR: '튀르키예', SA: '사우디아라비아', IN: '인도', BD: '방글라데시', PK: '파키스탄', UZ: '우즈베키스탄',
    GB: '영국', SE: '스웨덴', CH: '스위스', AT: '오스트리아', PT: '포르투갈', CA: '캐나다', AU: '호주'
  };
  function ccFlag(cc) {
    cc = String(cc || '').toUpperCase();
    if (cc.length !== 2) return '🌍';
    try {
      return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65);
    } catch (e) { return '🌍'; }
  }
  function locCountry(lang) {
    var c = String(lang || '');
    return LANG_CC[c] || LANG_CC[c.slice(0, 2)] || '';
  }
  function locManual() { try { return localStorage.getItem(LS_LOC_MANUAL) === '1'; } catch (e) { return false; } }
  function locManualCC(lang) {
    var saved = '';
    try { saved = localStorage.getItem(LS_LOC_CC) || ''; } catch (e) { saved = ''; }
    return String(saved || locCountry(lang) || '').toUpperCase();
  }
  function locSetCC(cc, on) {
    try {
      if (cc && on !== false) {
        localStorage.setItem(LS_LOC_MANUAL, '1');
        localStorage.setItem(LS_LOC_CC, String(cc).toUpperCase());
      } else {
        localStorage.removeItem(LS_LOC_MANUAL);
        localStorage.removeItem(LS_LOC_CC);
      }
    } catch (e) {}
  }
  function locSetManual(lang, on) { locSetCC(on ? locCountry(lang) : '', on); }
  function locAutoLang() {
    var n = '';
    try { n = String(navigator.language || navigator.userLanguage || '').toLowerCase(); } catch (e) { n = ''; }
    if (!n) return 'en';
    if (n.indexOf('zh') === 0) return (n.indexOf('tw') >= 0 || n.indexOf('hk') >= 0 || n.indexOf('hant') >= 0) ? 'zh-TW' : 'zh';
    if (n.indexOf('fil') === 0 || n.indexOf('tl') === 0) return 'tl';
    var two = n.split('-')[0];
    if (two === 'ko') return 'ko';
    return LANG_CC[two] ? two : 'en';
  }

  function send(text, opts) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    /* 🎵 “음악 틀어줘 / K-POP 틀어줘 / 피아노 틀어줘 / 음악 꺼줘” — 서버 응답을 기다리지 않고
       클라이언트에서 0.1초 만에 바로 재생·정지하고 짧은 확인 말풍선만 띄웁니다. */
    if (window.LLANO_MUSIC && window.LLANO_MUSIC.intent(text)) { closeSheets(); renderQuickbar(); return; }
    /* 🛰️ “도쿄타워 위성 보여줘 / 에펠탑 위성 / 강남역 위치 위성” — 서버 응답 없이 바로 위성 뷰어 */
    if (typeof window.__llanoGeoSay === 'function' && window.__llanoGeoSay(text)) { renderQuickbar(); return; }
    /* 🎟️ 지갑 안내 칩 — 대화로 보내지 않고 바로 지갑/패스 화면을 엽니다 */
    var LCR = window.LLANO_CREDIT;
    if (/^🎟️/.test(text) || /쿠폰·크레딧 지갑|쿠폰 지갑|Credit wallet|Coupon wallet|クレジット/i.test(text)) { if (LCR && LCR.open) { LCR.open(); return; } }
    if (/^👑/.test(text) && /9,?900|패스|Pass/.test(text)) { if (LCR && LCR.pass) { LCR.pass(); return; } }
    if (/생년월일\s*수정|생년월일\s*고치기/.test(text)) { openSajuSheet(); return; }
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

    var _meMsg = { role: 'me', text: text, at: nowHM() };
    pushMsg(_meMsg);
    /* 2026-12-22 대표님 지시 — 내가 친 글은 노란 말풍선, 상대(AI)는 민트 말풍선으로 한눈에 색이 다르게 보입니다.
       (질문은 S.thread 에 남아 다음 턴의 history 로 서버에 함께 갑니다) */
    try { threadEl.appendChild(buildMsg(_meMsg)); } catch (eMeB) { }
    scrollBottom();
    S.chips = []; renderQuickbar();

    var live = startLive(text);
    S.busy = true; sendEl.disabled = true;

    var currentLang = 'ko';
    try { currentLang = (window.LLANO18 && window.LLANO18.lang) || localStorage.getItem(DH_LS_LANG) || 'ko'; } catch (e) {}
    /* 2026-12-16 — 한국어 톤 지시문을 붙이지 않습니다.
       서버 시스템 프롬프트(KO_POLITE)가 존댓말을 지키고, 매 메시지 앞에 같은 지시문을 반복하면
       토큰만 먹고 프롬프트 캐시(같은 앞부분)를 깨뜨립니다. 한국어가 아닐 때만 언어 지시를 붙입니다. */
    var textToSend = text;
    if (currentLang !== 'ko') {
      var langMeta = (window.LLANO18 && window.LLANO18.langInfo) ? window.LLANO18.langInfo(currentLang) : null;
      var langName = (langMeta && langMeta.name) ? langMeta.name : currentLang;
      textToSend = '[CRITICAL: Answer ONLY in ' + langName + ' (' + currentLang + '). Do NOT reply in Korean. Respond warmly, gently, and politely] ' + text;
    }

    /* 최근 6턴(12메시지)만 — 서버가 등급별로 다시 길이를 줄입니다(프롬프트 캐시 적중률). */
    var history = S.thread.slice(-13, -1).filter(function (m) { return m.role === 'me' || m.role === 'ai'; })
      .map(function (m) { return { role: m.role === 'me' ? 'user' : 'assistant', text: m.text || '' }; });

    var _locManual = locManual();
    var payload = {
      text: textToSend,
      lang: currentLang,
      country: _locManual ? locManualCC(currentLang) : '',
      langManual: _locManual,
      uid: (window.LLANO_CREDIT && window.LLANO_CREDIT.uid) ? window.LLANO_CREDIT.uid() : '',
      history: history,
      memo: S.memo,
      profile: S.profile,
      lastReply: S.lastReply
    };
    /* ⚡ 2026-12-16 — 실시간 스트리밍(/ai/chat/stream). 질문 직후 말풍선이 바로 뜨고 글자가 오는 대로 그립니다.
       스트림이 안 되면(구버전 워커·네트워크) chatStream 안에서 기존 /ai/chat JSON 으로 자동 전환합니다. */
    chatStream(payload, {
      onStart: function (o) { live.start(o); },
      onStatus: function (s) { live.status(s); },
      onSources: function (list) { live.sources(list); },
      onDelta: function (chunk) { live.push(chunk); },
      onFinal: function (d) {
        live.done();
        S.busy = false; sendEl.disabled = false;
        if (d && d.wallet && window.LLANO_CREDIT && window.LLANO_CREDIT.paint) { try { window.LLANO_CREDIT.paint(d.wallet); } catch (e) {} }
        if (!d || d.ok === false) {
          /* 2026-12-15 대표님 지시 — 하루 무료 한도를 다 쓰면 그 자리에서 충전·패스 시트를 엽니다 */
          try {
            var _lim = String((d && (d.message || d.error)) || '');
            if (/🎟️/.test(_lim) || /무료 사용량|free allowance|이용권|크레딧/.test(_lim)) {
              if (window.LLANO_CREDIT && LLANO_CREDIT.open) LLANO_CREDIT.open();
            }
          } catch (e0) { }
          showError(d && (d.message || d.error)); return;
        }
        handleReply(d, text);
      },
      onError: function (msg) {
        live.done();
        S.busy = false; sendEl.disabled = false;
        showError(msg);
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     ⚡ 2026-12-16 — 실시간 스트리밍 대화(/ai/chat/stream · SSE)
     · 서버가 `data: {"e":"start|status|sources|delta|final|error", ...}` 줄을 흘려보냅니다.
     · 스트림이 아니면(구버전 워커 404·JSON 응답) 기존 /ai/chat JSON 으로 조용히 전환합니다.
     ══════════════════════════════════════════════════════════════════ */
  function chatStream(body, handlers) {
    var h = handlers || {};
    var ctl = new AbortController();
    var timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 120000);
    var finished = false;
    function finish(j) { if (finished) return; finished = true; clearTimeout(timer); if (h.onFinal) h.onFinal(j); }
    function fail(msg) { if (finished) return; finished = true; clearTimeout(timer); if (h.onError) h.onError(msg || '연결이 잠시 끊겼습니다.'); }
    return fetch(API + '/ai/chat/stream', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}), signal: ctl.signal
    }).then(function (r) {
      var ct = String(r.headers.get('content-type') || '');
      if (!r.ok || ct.indexOf('text/event-stream') < 0) {
        /* 구버전 워커(경로 없음)면 기존 /ai/chat 으로 자동 전환 */
        if (r.status === 404 || r.status === 405 || r.status === 501) {
          return apiFetch('/ai/chat', body).then(function (j) { finish(j); }).catch(function (e) { fail((e && e.message) || '연결이 잠시 끊겼습니다.'); });
        }
        return r.text().then(function (txt) {
          var j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
          if (!j) { fail('서버 응답을 읽지 못했습니다.'); return; }
          if (!r.ok) { j.ok = false; j.message = j.message || j.error || ('HTTP ' + r.status); }
          finish(j);
        });
      }
      if (!r.body || !r.body.getReader) {
        return r.text().then(function (txt) {
          var got = null;
          String(txt || '').split(/\n+/).forEach(function (line) {
            line = line.replace(/\r$/, '');
            if (line.indexOf('data:') !== 0) return;
            try { var o = JSON.parse(line.slice(5).trim()); if (o && o.e === 'final') got = o; } catch (e) { }
          });
          if (got) finish(got); else fail('응답을 읽지 못했습니다.');
        });
      }
      var reader = r.body.getReader();
      var dec = new TextDecoder('utf-8');
      var buf = '';
      function handleLine(line) {
        line = line.replace(/\r$/, '');
        if (line.indexOf('data:') !== 0) return;
        var payload = line.slice(5).trim();
        if (!payload) return;
        var o = null; try { o = JSON.parse(payload); } catch (e) { return; }
        var ev = o.e || '';
        if (ev === 'start' || ev === 'meta') { if (h.onStart) h.onStart(o); }
        else if (ev === 'status') { if (h.onStatus) h.onStatus(o.text || ''); }
        else if (ev === 'sources') { if (h.onSources) h.onSources(o.sources || []); }
        else if (ev === 'delta') { if (h.onDelta && o.t) h.onDelta(o.t); }
        else if (ev === 'final') { finish(o); }
        else if (ev === 'error') { fail(o.message || '잠시 뒤 다시 말씀해 주세요.'); }
      }
      function pump() {
        return reader.read().then(function (rr) {
          if (rr.done) {
            buf += dec.decode();
            var tail = buf.replace(/\r$/, '');
            if (tail) { handleLine(tail); buf = ''; }
            if (!finished) fail('응답이 중간에 끊겼습니다. 다시 한 번 말씀해 주세요.');
            return;
          }
          buf += dec.decode(rr.value, { stream: true });
          var i;
          while (!finished && (i = buf.indexOf('\n')) >= 0) {
            handleLine(buf.slice(0, i));
            buf = buf.slice(i + 1);
          }
          if (finished) return reader.cancel().catch(function () {});
          return pump();
        });
      }
      return pump();
    }).catch(function (e) {
      if (finished) return;
      var msg = (e && e.name === 'AbortError') ? '응답이 너무 오래 걸려 끊었습니다. 다시 한 번 말씀해 주세요.'
        : (e && e.message) || '연결이 잠시 끊겼습니다.';
      fail(msg);
    });
  }

  /* 스트리밍 중간 텍스트에서 인용 마커(사용자영역 U+E200~ 등)를 걷어냅니다(서버 aipCleanCite 와 같은 규칙). */
  function streamClean(s) {
    return String(s || '')
      .replace(/\uE200cite\uE202[^\uE201]{0,80}\uE201/g, '')
      .replace(/\uE200[^\uE201]{0,80}\uE201/g, '')
      .replace(/[\uE200-\uE2FF]/g, '')
      .replace(/\uE200[\s\S]{0,120}$/, '')
      .replace(/\s*【[^】]{0,120}】/g, '')
      .replace(/\s*【[^】]{0,120}$/, '')
      .replace(/\s*\[(?:cite|source)[^\]]*\]/gi, '');
  }

  function handleReply(d, asked) {
    var m = { role: 'ai', text: d.reply || '', at: nowHM(), chips: d.chips || [] };
    /* 2026-12-17 — 오늘 무료 한도를 다 썼다는 답이면, 이용권 구매 창을 곧바로 띄웁니다 */
    try {
      if (d && (d.kind === 'wallet' || d.quota === 'over') && typeof window.LLANO_CREDIT_PAYWALL === 'function') {
        window.LLANO_CREDIT_PAYWALL();
      }
    } catch (eW) { }
    if (d.card) m.card = d.card;
    if (d.cta) m.cta = d.cta;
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
    /* 한도·결제 관련 오류면 구매 창을 함께 띄웁니다(딱딱한 오류 문구만 남기지 않음) */
    try {
      if (/한도|limit|quota|credit|이용권|잔액|429|too\s*many/i.test(String(msg || '')) && typeof window.LLANO_CREDIT_PAYWALL === 'function') {
        window.LLANO_CREDIT_PAYWALL('오늘 AI 사용 한도를 다 썼어요. 이용권을 선택하면 바로 이어서 쓸 수 있어요!');
      }
    } catch (eS) { }
    var m = { role: 'ai', text: '⚠ ' + (msg || '잠시 문제가 생겼습니다.') + '\n다시 한 번 말씀해 주시면 바로 이어서 하겠습니다.', at: nowHM() };
    pushMsg(m);
    threadEl.appendChild(buildMsg(m));
    scrollBottom();
  }

  function startTyping(asked) {
    var steps = ['생각하는 중…'];
    if (/사주|운세|팔자/.test(asked)) steps = ['만세력으로 원국을 세우는 중…', '절기·진태양시를 계산하는 중…', '오늘 일진과 견주는 중…'];
    else if (/부동산|아파트|시세|경매|토지/.test(asked)) steps = ['주소를 확인하는 중…', '국토부 실거래·건축물대장 조회 중…', '시세와 권리를 정리하는 중…'];
    else if (/영상|쇼츠|숏츠|릴스|비디오|동영상/.test(asked)) steps = ['장면을 나누는 중…', '대본과 자막을 쓰는 중… (20~40초)'];
    else if (/노래|가사|작곡|곡/.test(asked)) steps = ['가사를 쓰는 중…', '멜로디와 코드를 잡는 중… (20~40초)'];
    else if (/찾아|검색|날씨|뉴스|맛집|가격|제품|상품|비교/.test(asked)) steps = ['인터넷에서 찾는 중…', '출처와 가격을 확인하는 중…'];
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

  /* ⚡ 2026-12-16 — 실시간 스트리밍용 답변 말풍선.
     질문을 보낸 직후 곧바로 말풍선(대기 점)이 뜨고, 서버가 글자를 보내는 대로 화면에 그립니다.
     · sources(서버가 읽은 페이지) → 말풍선 위에 출처 칩 카드가 먼저 붙습니다.
     · final 이 오면 이 자리를 지우고 기존 handleReply 가 카드·칩까지 포함해 정식으로 그립니다. */
  function startLive(asked) {
    var steps = ['생각하는 중…'];
    if (/사주|운세|팔자/.test(asked)) steps = ['만세력으로 원국을 세우는 중…', '절기·진태양시를 계산하는 중…', '오늘 일진과 견주는 중…'];
    else if (/부동산|아파트|시세|경매|토지|중개사|사무소/.test(asked)) steps = ['주소를 확인하는 중…', '인터넷에서 업체·시세를 찾는 중…', '확인된 내용을 정리하는 중…'];
    else if (/영상|쇼츠|숏츠|릴스|비디오|동영상/.test(asked)) steps = ['장면을 나누는 중…', '대본과 자막을 쓰는 중… (20~40초)'];
    else if (/노래|가사|작곡|곡/.test(asked)) steps = ['가사를 쓰는 중…', '멜로디와 코드를 잡는 중… (20~40초)'];
    else if (/찾아|검색|날씨|뉴스|맛집|가격|제품|상품|비교|알려|어때|어디/.test(asked)) steps = ['🔎 인터넷에서 찾는 중…', '출처와 가격을 확인하는 중…'];
    else if (/홈페이지|랜딩|사이트|문서|보고서|대본/.test(asked)) steps = ['구성을 짜는 중…', '완성본을 작성하는 중… (20~40초)'];
    else if (/음성|목소리|이미지|그려/.test(asked)) steps = ['준비하는 중…'];

    var wrap = el('div', 'msg');
    wrap.appendChild(avatarEl());
    var col = el('div', 'col');
    col.appendChild(el('div', 'name', '라노 AI · 자연'));
    var top = el('div', 'live-top');
    top.hidden = true;
    col.appendChild(top);
    var body = el('div', 'body');
    var b = el('div', 'bubble typing', '<i></i><i></i><i></i>');
    var tm = el('span', 'time', hmLabel(nowHM()));
    body.appendChild(b); body.appendChild(tm);
    col.appendChild(body);
    var step = el('div', 'step', t1(steps[0]));
    col.appendChild(step);
    wrap.appendChild(col);
    threadEl.appendChild(wrap); scrollBottom();

    var raw = '', started = false, pending = false, i = 0;
    var timer = setInterval(function () {
      if (started) return;
      i = Math.min(steps.length - 1, i + 1);
      step.textContent = t1(steps[i]);
    }, 1500);
    function paint() {
      pending = false;
      b.innerHTML = fmt(streamClean(raw)) + '<span class="cur"></span>';
      scrollBottom();
    }
    return {
      start: function () { },
      status: function (txt) { if (!started && txt) { clearInterval(timer); step.hidden = false; step.textContent = t1(txt); } },
      sources: function (list) {
        if (!list || !list.length) return;
        var qc = webQuickCard({ sources: list });
        if (!qc) return;
        top.hidden = false; top.innerHTML = ''; top.appendChild(qc);
        scrollBottom();
      },
      push: function (chunk) {
        if (!chunk) return;
        if (!started) { started = true; clearInterval(timer); b.className = 'bubble streaming'; step.hidden = true; }
        raw += chunk;
        if (!pending) {
          pending = true;
          var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 30); };
          raf(paint);
        }
      },
      done: function () { clearInterval(timer); try { wrap.remove(); } catch (e) { } }
    };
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
    var curTtsLang = (window.LLANO18 && window.LLANO18.lang) || 'ko';
    fetch(API + '/ai/tts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, voice: voice, speed: 1.0, lang: curTtsLang, uid: loUid() })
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
      /* 2026-12-16 — 서버 음성(유료 엔진)이 한도·장애로 막히면 브라우저 음성으로 읽어 줍니다.
         (무료 회원은 이 폴백이 기본 동작이 되어 서버 음성 원가가 0원입니다) */
      if (speakLocal(text)) { toast('🔊 기기 음성으로 읽어 드립니다'); return; }
      showError((e && e.message) || '음성을 만들지 못했습니다.');
    });
  }

  /* 기기(브라우저) 음성 — 서버 음성이 막혔을 때 0원으로 읽어 줍니다. */
  function speakLocal(text) {
    try {
      var SS = window.speechSynthesis;
      if (!SS || typeof window.SpeechSynthesisUtterance !== 'function') return false;
      var u = new SpeechSynthesisUtterance(String(text || '').slice(0, 600));
      var lg = (window.LLANO18 && window.LLANO18.lang) || 'ko';
      u.lang = lg === 'ko' ? 'ko-KR' : (lg === 'ja' ? 'ja-JP' : (lg === 'zh' || lg === 'zh-tw' ? 'zh-CN' : (lg === 'es' ? 'es-ES' : (lg === 'fr' ? 'fr-FR' : (lg === 'de' ? 'de-DE' : lg)))));
      u.rate = 1.0; u.pitch = 1.0;
      SS.cancel(); SS.speak(u);
      return true;
    } catch (e) { return false; }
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
    scrollBottom();

    var host = el('div', 'msg');
    host.appendChild(avatarEl());
    var col = el('div', 'col');
    col.appendChild(el('div', 'name', '라노 AI · 자연'));
    var ph = el('div', 'card', '<div class="card-h"><b>🖼️ 이미지를 만드는 중…</b></div><p class="art-sub">' + esc(prompt.slice(0, 70)) + '<br>10~30초 걸립니다.</p>');
    col.appendChild(ph); host.appendChild(col);
    threadEl.appendChild(host); scrollBottom();

    /* 🔒 2026-12-20 — 유료 회원(토탈 패스·이용권) 판정용 uid 를 함께 보냅니다(비결제는 서버가 402 PAYWALL). */
    apiFetch('/ai/gen-image', { prompt: prompt, size: S.imgSize, uid: loUid() }, 120000).then(function (d) {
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

  /* ── 읽어주기(TTS 브라우저 — 27개국 언어 자동 대응) ────── */
  var speaking = false;
  function speak(text, btn) {
    if (!('speechSynthesis' in window)) { toast('이 브라우저는 읽어주기를 지원하지 않습니다.'); return; }
    if (speaking) { window.speechSynthesis.cancel(); speaking = false; if (btn) btn.textContent = t1('🔊 읽어주기'); return; }
    var curL = (window.LLANO18 && window.LLANO18.lang) || 'ko';
    var speechCode = (window.LLANO18 && window.LLANO18.langInfo && window.LLANO18.langInfo(curL) && window.LLANO18.langInfo(curL).speech) || 'ko-KR';
    var baseL = speechCode.split('-')[0].toLowerCase();
    var t = slim(text).replace(/[#*`>]/g, '').slice(0, 900);
    var u = new SpeechSynthesisUtterance(t);
    u.lang = speechCode; u.rate = 1.02; u.pitch = 1.0;
    var vs = window.speechSynthesis.getVoices().filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(baseL) === 0; });
    if (vs.length) u.voice = vs[0];
    u.onend = function () { speaking = false; if (btn) btn.textContent = t1('🔊 읽어주기'); };
    speaking = true; if (btn) btn.textContent = t1('⏹ 멈춤');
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
  /* 🏗️ AI 건축·인테리어 시뮬레이터 (build-sim.js) — 늦게 로드되어도 열리게 재시도합니다. */
  function openBuild(opts) {
    ['#sheetProfile', '#sheetBirth', '#sheetMemo', '#sheetImage', '#sheetInstall', '#sheetPlus'].forEach(function (s) {
      var el0 = $(s); if (el0) el0.hidden = true;
    });
    var tries = 0;
    (function go() {
      if (window.LLANO_BUILD && window.LLANO_BUILD.open) { window.LLANO_BUILD.open(opts || {}); return; }
      if (tries++ > 30) { toast('건축 시뮬레이터를 불러오지 못했습니다. 새로고침해 주세요.'); return; }
      setTimeout(go, 120);
    })();
  }
  function openSajuSheet() {
    if ($('#birthDate')) $('#birthDate').value = '';
    if ($('#birthTime')) { $('#birthTime').value = ''; $('#birthTime').disabled = false; }
    if ($('#birthUnknown')) $('#birthUnknown').checked = false;
    if ($('#sheetBirth')) $('#sheetBirth').hidden = false;
  }

  function toolStart(t) {
    if (t === 'build') { openBuild({}); return; }
    if (t === 'saju') { openSajuSheet(); return; }
    if (t === 'estate') {
      if (!S.thread.length || threadEl.querySelector('.welcome')) {
      threadEl.innerHTML = ''; threadEl.classList.remove('centered');
    }
      var m = { role: 'ai', text: '주소나 사건번호를 알려주시면 바로 진단해 드립니다.\n· 시세(추정 감정가·평당가)\n· 권리·경매 여부\n· 확인해야 할 것', at: nowHM(), chips: ['서울 강남구 역삼동 736', '2025타경10433', '부산 해운대구 우동 1400'] };
      pushMsg(m); threadEl.appendChild(buildMsg(m)); S.chips = m.chips; renderQuickbar(); scrollBottom();
      return;
    }
    if (t === 'video') {
      inputEl.value = '영상 만들어 줘: ';
      inputEl.blur(); autoGrow();
      toast('주제를 붙여 주세요 — 예) "오도산 숨은 가게 30초 쇼츠"');
      return;
    }
    if (t === 'music') {
      inputEl.value = '노래 만들어 줘: ';
      inputEl.blur(); autoGrow();
      toast('장르와 주제를 붙여 주세요 — 예) "트로트, 오도산 길"');
      return;
    }
    if (t === 'make') { $('#sheetPlus').hidden = false; return; }
    /* 🏛️ 2026-12-15 — 공공데이터·정부조회: 말로 주소/사업자번호를 대면 바로 표로 */
    if (t === 'gov') {
      if (!S.thread.length || threadEl.querySelector('.welcome')) {
        threadEl.innerHTML = ''; threadEl.classList.remove('centered');
      }
      var gvm = {
        role: 'ai',
        text: '🏛️ 공공데이터 · 정부조회를 열었습니다.\n· 건축물대장 — 용도·연면적·층·사용승인일·건폐율\n· 실거래가 — 아파트·연립·오피스텔·토지·상업업무용\n· 공시지가·토지 — 지목·면적·용도지역·㎡당 가격\n· 국세청 사업자 — 계속·휴업·폐업 상태\n주소나 사업자번호를 그대로 말하시면 즉시 조회해 표로 보여 드립니다.',
        at: nowHM(),
        chips: ['서울 강남구 역삼동 736 건축물대장', '경기 고양시 일산동 공시지가', '부산 해운대구 우동 실거래가', '사업자번호 123-45-67890 상태']
      };
      /* 🌍 2026-12-15 — 해외 기준이면 이 조회가 한국 공공데이터 전용임을 한 줄로 알립니다. */
      try {
        var _gl = (window.LLANO18 && window.LLANO18.lang) || 'ko';
        var _gcc = locManual() ? (locManualCC(_gl) || 'KR') : '';
        if ((_gcc && _gcc !== 'KR') || (!_gcc && _gl !== 'ko')) {
          gvm.text += '\n\n※ 건축물대장·실거래가·공시지가·사업자 상태는 한국 공공데이터입니다. 한국 주소·사업자번호만 조회됩니다.' +
            '\n(Korean public data only — Korean addresses and business numbers.)';
        }
      } catch (e) {}
      pushMsg(gvm); threadEl.appendChild(buildMsg(gvm)); S.chips = gvm.chips; renderQuickbar(); scrollBottom();
      return;
    }
  }

  /* ── 시트 열고 닫기 ───────────────────────────────────── */
  function closeSheets() {
    ['#sheetProfile', '#sheetBirth', '#sheetMemo', '#sheetImage', '#sheetInstall', '#sheetPlus', '#sheetSnsPhone', '#sheetArchive', '#sheetAttach', '#sheetGeo'].forEach(function (s) {
      var n = $(s); if (n) n.hidden = true;
    });
  }
  $$('.sheet').forEach(function (s) {
    s.addEventListener('click', function (e) { if (e.target === s && s.id !== 'sheetProfile') s.hidden = true; });
  });

  /* ── 프로필 ──────────────────────────────────────────── */
  /* ══ 2026-12-17 — 「라노 AI입니다 👋」 첫 방문 팝업은 한 번만 (대표님 지시) ══
     · 건너뛰기·닫기·저장 어느 쪽으로 끝내도 llano.ai.welcomed.v1 = '1' 을 남겨 다시는 자동으로 뜨지 않습니다.
     · 이미 기록(이름·대화·SNS 계정·친구·통화·방)이 하나라도 있으면 첫 방문 팝업을 띄우지 않습니다.
     · ☰ 메뉴·사이드바 [내 정보]로 직접 열 때(openProfile(false))만 열립니다. */
  var WELCOMED_LS = 'llano.ai.welcomed.v1';
  function aiWelcomed() {
    try { return localStorage.getItem(WELCOMED_LS) === '1'; } catch (e) { return false; }
  }
  function aiWelcomeDone() {
    try { localStorage.setItem(WELCOMED_LS, '1'); } catch (e) { }
  }
  function aiHasHistory() {
    try { if (S.profile && S.profile.nick) return true; } catch (e0) { }
    try { if (S.thread && S.thread.length) return true; } catch (e1) { }
    try {
      var acc = localStorage.getItem('llano.sns.account') || localStorage.getItem('llano.sns.acct.v1') || '';
      if (acc && acc !== 'null' && acc !== '""') return true;
    } catch (e2) { }
    try {
      var rm = JSON.parse(localStorage.getItem('llano.sns.rooms.v1') || 'null');
      if (Array.isArray(rm) && rm.some(function (r) { return r && r.msgs && r.msgs.length; })) return true;
    } catch (e3) { }
    try {
      var cl = JSON.parse(localStorage.getItem('llano.calllog.v1') || '[]');
      if (Array.isArray(cl) && cl.length) return true;
    } catch (e4) { }
    try {
      var fr = JSON.parse(localStorage.getItem('llano.sns.friends.v1') || '[]');
      if (Array.isArray(fr) && fr.length) return true;
    } catch (e5) { }
    try {
      var mb = JSON.parse(localStorage.getItem('llano.sns.members.v1') || '[]');
      if (Array.isArray(mb) && mb.length) return true;
    } catch (e6) { }
    return false;
  }
  /* 2027-01-02 — 「내 정보」는 ① 내 번호·계정 한 화면(이름·전화번호·가입·📥 전화번호 가져오기)으로 열고,
     생년월일·사주 정보는 그 화면의 [🎂 생년월일·사주 정보] 버튼(openProfile('detail'))으로만 엽니다. */
  function openProfile(first) {
    if (first !== 'detail') {
      if (window.LLANO_OPEN_ACCOUNT) window.LLANO_OPEN_ACCOUNT('me');
      if ($('#snsPhTitle')) $('#snsPhTitle').textContent = '내 정보';
      if ($('#snsPhSub')) $('#snsPhSub').innerHTML = '이름과 전화번호를 넣고 저장하면 <b>프로필과 계정이 바로 등록</b>됩니다.';
      return;
    }
    var p = S.profile;
    $('#profTitle').textContent = '생년월일 · 사주 정보';
    $('#profSub').textContent = '사주·운세 풀이에 쓰는 정보입니다. 모르면 비워 두어도 됩니다.';
    $('#profNick').value = p.nick || '';
    if (p.birth) {
      $('#profDate').value = p.birth.y + '-' + String(p.birth.m).padStart(2, '0') + '-' + String(p.birth.d).padStart(2, '0');
      if (!p.birth.hourUnknown) $('#profTime').value = String(p.birth.h).padStart(2, '0') + ':' + String(p.birth.mi || 0).padStart(2, '0');
      $('#profCal').value = p.birth.calendar === 'lunar' ? 'lunar' : 'solar';
      $('#profGender').value = p.birth.gender || '남';
    }
    $('#profSkip').hidden = false;
    $('#profSkip').textContent = '닫기';
    $('#profSave').textContent = '저장';
    $('#sheetProfile').hidden = false;
    try { if (window.LLANO_AVATAR) window.LLANO_AVATAR.paintMine(); } catch (eAvP) { }
  }
  function parseQuickDate(raw) {
    var d = String(raw || '').replace(/[^0-9]/g, '');
    if (d.length === 6) d = ((+d.slice(0, 2) > 30 ? '19' : '20') + d);
    if (d.length !== 8) return null;
    var y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
    if (y < 1900 || y > 2049 || m < 1 || m > 12 || day < 1 || day > 31) return null;
    return [y, m, day];
  }
  function parseQuickTime(raw) {
    var d = String(raw || '').replace(/[^0-9]/g, '');
    if (!d) return null;
    if (d.length === 1 || d.length === 2) d = d.padStart(2, '0') + '00';
    else if (d.length === 3) d = '0' + d;
    if (d.length < 4) return null;
    var h = +d.slice(0, 2), mi = +d.slice(2, 4);
    if (h > 23 || mi > 59) return null;
    return [h, mi];
  }
  function bindQuickDateMask(sel) {
    var el = $(sel);
    if (!el) return;
    el.addEventListener('input', function () {
      var d = el.value.replace(/[^0-9]/g, '').slice(0, 8);
      if (d.length > 6) el.value = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6);
      else if (d.length > 4) el.value = d.slice(0, 4) + '-' + d.slice(4);
      else el.value = d;
    });
  }
  function bindQuickTimeMask(sel) {
    var el = $(sel);
    if (!el) return;
    el.addEventListener('input', function () {
      var d = el.value.replace(/[^0-9]/g, '').slice(0, 4);
      if (d.length > 2) el.value = d.slice(0, 2) + ':' + d.slice(2);
      else el.value = d;
    });
  }
  bindQuickDateMask('#profDate'); bindQuickDateMask('#birthDate');
  bindQuickTimeMask('#profTime'); bindQuickTimeMask('#birthTime');

  function readProfileForm() {
    var nick = $('#profNick').value.trim().slice(0, 12);
    S.profile.nick = nick;
    var p = parseQuickDate($('#profDate').value);
    if (p) {
      var hm = parseQuickTime($('#profTime').value);
      S.profile.birth = {
        y: p[0], m: p[1], d: p[2],
        hourUnknown: !hm,
        h: hm ? hm[0] : 12, mi: hm ? hm[1] : 0,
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
    try { if (window.LLANO_MYPROFILE) window.LLANO_MYPROFILE.paint(); } catch (ePM1) { }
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

  /* 2026-12-22 — 서람의 '＋ 새 대화'를 누르면 서람을 덮고 빈 대화 창을 바로 보여 줍니다 */
  $('#btnNew').addEventListener('click', function () { try { closeRail(); } catch (eNR) { } newChat(); });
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
      /* 🏛️ 2026-12-14 라노 그룹 본사 사옥 — 사옥 3D 투어·층별 안내·27개국 네트워크 */
      if (a === 'hq') { try { window.open('https://llano.co.kr/group/', '_blank', 'noopener'); } catch (e) { location.href = 'https://llano.co.kr/group/'; } }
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
    if (S.thread.length) saveCurrentChapter();
    S.activeChapId = 'ch_' + Date.now(); save(LS.activeChap, S.activeChapId);
    S.thread = []; save(LS.thread, S.thread); S.chips = []; S.lastReply = '';
    try { if (inputEl) { inputEl.value = ''; autoGrow(); } } catch (eNC0) { }
    renderQuickbar(); renderThread(); renderChapters();
    /* 2026-12-19 (v176-tapinput) — 새 대화를 열자마자 입력창 자동 포커스 삭제(눌렀을 때만 열림) */
  }

  $('#btnMenu').addEventListener('click', function () { $('#rail').classList.add('open'); $('#railScrim').classList.add('on'); });
  function closeRail() { $('#rail').classList.remove('open'); $('#railScrim').classList.remove('on'); }
  $('#railScrim').addEventListener('click', closeRail);
  $('#railClose').addEventListener('click', closeRail);
  $$('#toolList .tool').forEach(function (b) {
    b.addEventListener('click', function () { closeRail(); toolStart(b.getAttribute('data-tool')); });
  });
  $('#btnProfile').addEventListener('click', function () { closeRail(); openProfile(false); });
  /* 2026-12-19 (v177-toponly) — ☰ 메뉴 서랍 맨 위 「내 정보」 카드 → 내 정보(프로필 사진·이름) 창 */
  if ($('#railMe')) $('#railMe').addEventListener('click', function () { closeRail(); openProfile(false); });
  $('#btnMemo').addEventListener('click', function () { closeRail(); renderMemo(); $('#sheetMemo').hidden = false; });
  $('#btnInstall2').addEventListener('click', function () { closeRail(); doInstall(); });

  /* 2026-12-15 — 상단 중복 설치 버튼 제거: 메뉴란의 [📲 앱 설치] 하나만 남깁니다 */

  $('#btnPlus').addEventListener('click', function () { $('#sheetPlus').hidden = false; });
  $('#plusClose').addEventListener('click', function () { $('#sheetPlus').hidden = true; });
  $$('#plusGrid button').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.getAttribute('data-act');
      $('#sheetPlus').hidden = true;
      if (a === 'saju') openSajuSheet();
      if (a === 'estate') toolStart('estate');
      if (a === 'web') { inputEl.value = '찾아 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'image') openImageSheet('');
      if (a === 'video') { inputEl.value = '영상 만들어 줘: '; inputEl.blur(); autoGrow(); }
      if (a === 'music') { inputEl.value = '노래 만들어 줘: '; inputEl.blur(); autoGrow(); }
      if (a === 'tts') { inputEl.value = '이 문구로 음성 만들어 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'site') { inputEl.value = '홈페이지 만들어 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'doc') { inputEl.value = '문서 작성해 줘: '; inputEl.focus(); autoGrow(); }
      if (a === 'memo') { renderMemo(); $('#sheetMemo').hidden = false; }
      if (a === 'build') openBuild({});
    });
  });

  $('#profSave').addEventListener('click', function () {
    readProfileForm();
    aiWelcomeDone();
    $('#sheetProfile').hidden = true;
    if (!S.thread.length) renderThread();
    toast(S.profile.nick ? S.profile.nick + ' 님, 저장했습니다' : '저장했습니다');
    try { openProfile(false); } catch (ePS0) { }   /* 생년월일·사주 정보 저장 → 내 정보 한 화면으로 복귀 */
  });
  $('#profSkip').addEventListener('click', function () { aiWelcomeDone(); $('#sheetProfile').hidden = true; try { openProfile(false); } catch (ePS1) { } });
  /* 바깥을 눌러 닫아도, Esc 로 닫아도 «본 것»으로 남깁니다 */
  try {
    $('#sheetProfile').addEventListener('click', function (e) { if (e.target === $('#sheetProfile')) aiWelcomeDone(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('#sheetProfile') && !$('#sheetProfile').hidden) aiWelcomeDone();
    });
  } catch (eProfCl) { }

  $('#birthSave').addEventListener('click', function () {
    var p = parseQuickDate($('#birthDate').value);
    if (!p) { toast('생년월일 숫자 8자리(예: 20000101)를 입력해 주세요.'); $('#birthDate').focus(); return; }
    var unknown = $('#birthUnknown').checked;
    var hm = unknown ? null : parseQuickTime($('#birthTime').value);
    S.profile.birth = {
      y: p[0], m: p[1], d: p[2],
      hourUnknown: !hm,
      h: hm ? hm[0] : 12, mi: hm ? hm[1] : 0,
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
  if ($('#instShareBtn')) $('#instShareBtn').addEventListener('click', function () {
    var nick = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO친구';
    var u = location.origin + '/ai/?invite=' + encodeURIComponent(nick) + '&room=global&install=1';
    if (navigator.share) {
      navigator.share({ title: '라노 (LLANO) · Global Open Talk', text: nick + '님이 글로벌 오픈톡에 초대했어요! 전 세계 친구와 1초 화상·음성·문자.', url: u }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(u).then(function () { toast(t1('글로벌 오픈톡 초대 링크를 복사했어요!')); }).catch(function () { try { prompt('초대 링크:', u); } catch (e) { } });
    }
  });

  /* ESC — 확대 뷰어·플레이어·시트를 위에서부터 닫습니다. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#imageLightbox').hidden) { closeLightbox(); return; }
    if (!$('#storyPlayer').hidden) { closePlayer(); return; }
    var open = $$('.sheet').filter(function (s) { return !s.hidden; });
    if (open.length) { open[open.length - 1].hidden = true; }
  });

  /* ══════════ 🎙 음성 입력(STT 받아쓰기) — 2026-12-16 대표님 지시 개편 ══════════
     · AI 비서는 **소리로 답하지 않습니다**. 인사·자동 발화·TTS 자동 재생·음성 대기 인터벌 없음.
     · 마이크를 누르고 말하면 → 받아쓰기(STT)만 하고 → 말이 끝나면 **곧바로 검색(/ai/chat) 실행**.
     · 화면에는 빠르고 세세한 **텍스트 정보만** 깔끔히 표시됩니다.
     · SNS 톡·화상·전화의 동시통역 음성 통화는 이 코드와 무관하며 그대로 유지됩니다. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, recOn = false, srLast = '', srLastAt = 0, srSent = false;
  /* 2026-12-17 (#77402) — 말이 끝나면 사용자가 ↑를 누르지 않아도 '바로 검색' */
  var srHeard = '', srBase = '', srSilence = null, srDone = false, srRetry = null;
  var SR_LANG = {
    ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', 'zh-TW': 'zh-TW', ms: 'ms-MY', th: 'th-TH',
    id: 'id-ID', vi: 'vi-VN', tl: 'fil-PH', km: 'km-KH', mn: 'mn-MN', kk: 'kk-KZ', ru: 'ru-RU',
    es: 'es-ES', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', nl: 'nl-NL', pl: 'pl-PL',
    tr: 'tr-TR', ar: 'ar-SA', hi: 'hi-IN', bn: 'bn-BD', ur: 'ur-PK', uz: 'uz-UZ'
  };
  function srLang() {
    var l = 'ko';
    try { l = (window.LLANO18 && window.LLANO18.lang) || localStorage.getItem('dh.lang.v1') || 'ko'; } catch (e) { l = 'ko'; }
    return SR_LANG[l] || SR_LANG[String(l).slice(0, 2)] || 'en-US';
  }
  /* 🎙 듣는 중 표시 — 검색란 위 작은 알약 + 마이크 버튼 점등 */
  function srHint(on) {
    var h = $('#srLive'), m = $('#btnMic');
    if (h) h.hidden = !on;
    if (m) {
      m.classList.toggle('on', !!on);
      try { m.setAttribute('aria-pressed', on ? 'true' : 'false'); } catch (e0) { }
      try { m.title = on ? t1('듣는 중 — 한 번 더 누르면 그때까지 들은 말로 바로 검색') : t1('음성으로 말하기'); } catch (e1) { }
    }
  }
  /* 받아쓴 질문을 그대로 검색으로 — 빈 값·중복 전송을 막고, 답변 중이면 입력창에 남겨 둡니다 */
  function srSend(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim();
    if (!q) { toast(t1('🎙 듣지 못했어요. 한 번 더 말씀해 주세요.')); return; }
    if (srSent) return;
    if (q === srLast && Date.now() - srLastAt < 2500) return;
    srSent = true; srLast = q; srLastAt = Date.now();
    if (S.busy) { inputEl.value = q; autoGrow(); toast(t1('지금 답하는 중이에요. 잠시 뒤 ↑ 를 눌러 주세요.')); return; }
    inputEl.value = ''; autoGrow();
    send(q);
  }
  /* 말이 끝났다 — 그때까지 검색란에 쓰인 말 그대로 바로 검색 */
  function srFinish() {
    clearTimeout(srSilence); srSilence = null;
    if (srDone) return;
    var said = String(srHeard || '').replace(/\s+/g, ' ').trim();
    var full = (srBase ? srBase + ' ' : '') + said;
    srDone = true;
    if (recOn) { try { rec.stop(); } catch (e0) { } }
    if (!said) { srHint(false); return; }
    srHint(false);
    setTimeout(function () { srSend(full); }, 60);   /* 마지막 조각 반영 여유 */
  }
  function srStart() {
    if (!SR) { toast(t1('이 브라우저는 음성 인식을 지원하지 않아요. 크롬·엣지·사파리에서 쓰시거나 입력창에 적어 주세요.')); return; }
    /* 듣는 중에 한 번 더 누르면 → 그때까지 들은 말로 바로 검색 */
    if (recOn) { srFinish(); return; }
    try { if (rec) { try { rec.abort(); } catch (e0) { } } } catch (eA) { }
    rec = new SR();
    rec.lang = srLang();
    rec.interimResults = true;
    rec.continuous = true;          /* 말이 끝날 때까지 듣고, 짧은 무음이면 자동 확정 */
    try { rec.maxAlternatives = 1; } catch (e) { }
    srBase = inputEl.value.trim();
    srHeard = ''; srSent = false; srDone = false;
    clearTimeout(srSilence); srSilence = null;
    rec.onresult = function (ev) {
      if (srDone) return;
      var all = '', finals = '';
      for (var i = 0; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (!r || !r[0]) continue;
        all += r[0].transcript || '';
        if (r.isFinal) finals += r[0].transcript || '';
      }
      var said = String(finals || all || '').replace(/\s+/g, ' ').trim();
      if (!said) return;
      srHeard = said;
      /* 말하는 동안에도 검색란에 실시간으로 그대로 쓰입니다 */
      inputEl.value = (srBase ? srBase + ' ' : '') + said;
      autoGrow();
      srHint(true);
      clearTimeout(srSilence);
      if (finals) { srSilence = setTimeout(srFinish, 240); return; }
      /* 아직 final 이 안 와도 1.25초 조용하면 말이 끝난 것으로 보고 바로 검색 */
      srSilence = setTimeout(function () { if (!srDone && srHeard) srFinish(); }, 1250);
    };
    rec.onerror = function (e) {
      var c = (e && e.error) || '';
      if (c === 'aborted') return;
      if (c === 'not-allowed' || c === 'service-not-allowed') {
        recOn = false; srHint(false);
        toast(t1('🎙 마이크 권한을 허용해 주세요. (주소창 자물쇠 → 마이크 → 허용)'));
        return;
      }
      if (c === 'network') {
        if (srHeard) { srFinish(); return; }
        recOn = false; srHint(false);
        toast(t1('🎙 인터넷이 잠깐 끊겨 음성을 못 들었어요. 다시 눌러 주세요.'));
        return;
      }
      if (c === 'no-speech') {
        if (srHeard) { srFinish(); return; }
        recOn = false; srHint(false);
        toast(t1('🎙 목소리를 못 들었어요. 다시 눌러 말씀해 주세요.'));
        return;
      }
      if (srHeard) { srFinish(); return; }
      recOn = false; srHint(false);
      toast(t1('🎙 음성을 못 들었어요. 다시 눌러 주세요.'));
    };
    rec.onend = function () {
      recOn = false;
      if (srDone) { srHint(false); return; }
      /* 브라우저가 final 없이 끊겨도, 들은 말이 있으면 그대로 검색 */
      if (String(srHeard).trim()) { srFinish(); return; }
      srHint(false);
    };
    try {
      rec.start();
      recOn = true;
      srHint(true);
      toast(t1('🎙 말씀하세요 — 끝나면 바로 찾아 드려요'));
    } catch (e) {
      recOn = false; srHint(false);
      /* 이미 켜져 있던 인식기(InvalidStateError) — 잠시 뒤 새 인식기로 한 번 더 */
      clearTimeout(srRetry);
      srRetry = setTimeout(function () { if (!recOn && !srDone && !srSent) srStart(); }, 400);
    }
  }
  $('#btnMic').addEventListener('click', function () {
    /* 2026-12-16 대표님 지시 — 마이크는 '질문 받아쓰기'만. 비서 음성(자동 발화·읽어주기 자동 재생)은 쓰지 않습니다. */
    if (V.on) { stopVoice(true); }
    srStart();
  });

  /* ══════════ 🎙 0.5초 실시간 음성 비서 (gpt-realtime · WebRTC) ══════════
     · 서버(/ai/voice-session)가 짧게 사는 임시 토큰만 주고, 소리는 브라우저↔OpenAI 로 직접 오감니다.
     · 막히면 워커 중계(/ai/voice-sdp) → 그래도 안 되면 예전 받아쓰기로 내려갑니다. */
  /* 2026-12-16 대표님 지시 — 비서 자동 발화(실시간 음성) 경로는 원천 차단합니다(기본 OFF).
     켜야 할 일이 생기면 이 값만 true 로 바꾸면 예전 동작이 돌아옵니다.
     (SNS 톡·화상·전화의 동시통역 음성 통화는 이 코드와 무관하며 그대로 유지됩니다) */
  var ALLOW_REALTIME_VOICE = false;
  var V = { on: false, pc: null, dc: null, mic: null, audio: null, token: '', buf: '', maxSec: 180, startedAt: 0, timer: null, muted: false, turns: 0 };
  function voiceSupported() {
    return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }
  function vcStatus(badge, title, sub) {
    var b = $('#vcBadge'), t = $('#vcTitle'), s = $('#vcSub');
    if (b) { b.textContent = badge; b.className = 'vc-badge' + (badge.indexOf('●') === 0 ? ' live' : '') + (badge.indexOf('⚠') === 0 ? ' warn' : ''); }
    if (t && title != null) t.textContent = title;
    if (s && sub != null) s.textContent = sub;
  }
  function vcLog(who, text) {
    text = String(text || '').trim();
    if (!text) return;
    var box = $('#vcLines');
    if (!box) return;
    var row = el('div', 'vc-line ' + (who === 'me' ? 'me' : 'ai'));
    row.innerHTML = '<b>' + (who === 'me' ? '나' : '라노') + '</b><span>' + esc(text) + '</span>';
    box.appendChild(row);
    while (box.children.length > 8) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
    /* 음성으로 나눈 말도 대화 기록에 남깁니다 */
    var m = { role: who === 'me' ? 'me' : 'ai', text: text, at: nowHM() };
    pushMsg(m);
    if (threadEl.querySelector('.welcome')) { threadEl.innerHTML = ''; threadEl.classList.remove('centered'); ensureDayPill(); }
    if (m.role !== 'me') threadEl.appendChild(buildMsg(m));
    scrollBottom();
  }
  function vcIce(pc, ms) {
    return new Promise(function (res) {
      if (pc.iceGatheringState === 'complete') { res(); return; }
      var done = false;
      function fin() { if (done) return; done = true; try { pc.removeEventListener('icegatheringstatechange', chk); } catch (e) {} res(); }
      function chk() { if (pc.iceGatheringState === 'complete') fin(); }
      try { pc.addEventListener('icegatheringstatechange', chk); } catch (e) {}
      setTimeout(fin, ms || 1200);
    });
  }
  function startVoice() {
    /* 자동 발화 차단 — 어떤 경로로 불려도 음성 세션을 열지 않고 받아쓰기로만 갑니다 */
    if (!ALLOW_REALTIME_VOICE) { try { var _vp = $('#voicePanel'); if (_vp) _vp.hidden = true; } catch (e) {} srStart(); return; }
    if (V.on) return;
    $('#voicePanel').hidden = false;
    $('#vcLines').innerHTML = '';
    V.turns = 0; V.buf = ''; V.muted = false;
    var mb = $('#vcMute'); if (mb) mb.textContent = '🎙️ 마이크 끄기';
    vcStatus('● 연결 중', '말로 물어보기', '음성 비서를 깨우고 있어요…');
    var ctxText = '';
    try {
      var last = S.thread.filter(function (m) { return m.role === 'ai' && m.text; }).slice(-1)[0];
      if (last) ctxText = last.text;
    } catch (e) {}
    /* 🔒 2026-12-20 — 음성 세션 유료 판정용 uid(비결제·익명은 서버가 402 PAYWALL). */
    apiFetch('/ai/voice-session', { uid: loUid(), profile: S.profile, memo: S.memo, contextText: ctxText }, 25000)
      .then(function (d) {
        if (!d || !d.ok || !d.clientSecret) throw new Error((d && (d.message || d.error)) || '음성 세션을 열지 못했습니다.');
        V.token = d.clientSecret.value;
        V.maxSec = (d.limits && d.limits.maxSeconds) || 180;
        return vcConnect(d.greeting || '네, 말씀하세요.');
      })
      .then(function () {
        V.on = true; V.live = true; V.startedAt = Date.now();
        vcStatus('● 듣는 중', '말씀하세요', '끝나면 바로 답합니다 · 최대 ' + Math.round(V.maxSec / 60) + '분');
        V.timer = setInterval(function () {
          var left = V.maxSec - Math.round((Date.now() - V.startedAt) / 1000);
          if (left <= 0) { toast('음성 대화 시간이 끝났습니다'); stopVoice(); return; }
          if (left <= 15) vcStatus('● 듣는 중', '말씀하세요', left + '초 남았습니다');
        }, 1000);
      })
      .catch(function (e) {
        stopVoice(true);
        var msg = (e && e.message) || '음성 연결에 실패했습니다.';
        toast('🎙 ' + msg + ' — 받아쓰기로 듣겠습니다');
        setTimeout(srStart, 300);
      });
  }
  function vcConnect(greet) {
    return new Promise(function (resolve, reject) {
      var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] });
      V.pc = pc;
      V.audio = document.createElement('audio');
      V.audio.autoplay = true; V.audio.setAttribute('playsinline', ''); V.audio.style.display = 'none';
      document.body.appendChild(V.audio);
      pc.ontrack = function (ev) {
        try { V.audio.srcObject = ev.streams[0]; var p = V.audio.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      };
      var dc = pc.createDataChannel('oai-events');
      V.dc = dc;
      var opened = false;
      dc.onmessage = function (e) { var ev; try { ev = JSON.parse(e.data); } catch (err) { return; } vcEvent(ev); };
      dc.onopen = function () {
        if (opened) return;
        opened = true;
        try { dc.send(JSON.stringify({ type: 'response.create', response: { instructions: '짧게 인사만 하세요(그 문장 그대로): "' + String(greet).replace(/"/g, '') + '"' } })); } catch (e) {}
        resolve();
      };
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then(function (mic) {
          V.mic = mic;
          mic.getTracks().forEach(function (t) { try { t.contentHint = 'speech'; } catch (e) {} pc.addTrack(t, mic); });
          mic.getTracks().forEach(function (t) { t.enabled = !V.muted; });
        })
        .catch(function () { try { pc.addTransceiver('audio', { direction: 'sendrecv' }); } catch (e) {} vcStatus('⚠ 마이크 권한', '마이크를 허용해 주세요', '주소창 옆 자물쇠 → 마이크 허용'); })
        .then(function () { return pc.createOffer(); })
        .then(function (off) {
          return pc.setLocalDescription(off).then(function () { return vcIce(pc, 1200); }).then(function () {
            return (pc.localDescription && pc.localDescription.sdp) || off.sdp;
          });
        })
        .then(function (sdp) {
          return fetch('https://api.openai.com/v1/realtime/calls', { method: 'POST', headers: { Authorization: 'Bearer ' + V.token, 'Content-Type': 'application/sdp' }, body: sdp })
            .then(function (r) { if (r.ok) return r.text(); return null; })
            .catch(function () { return null; })
            .then(function (ans) {
              if (ans) return ans;
              return fetch(API + '/ai/voice-sdp?uid=' + encodeURIComponent(loUid() || ''), { method: 'POST', headers: { 'Content-Type': 'application/sdp', 'X-RT-Token': V.token }, body: sdp })
                .then(function (r) { if (!r.ok) throw new Error('음성 연결 중계 실패(' + r.status + ')'); return r.text(); });
            });
        })
        .then(function (answer) { return pc.setRemoteDescription({ type: 'answer', sdp: answer }); })
        .then(function () { setTimeout(function () { if (!opened) reject(new Error('음성 연결 시간 초과')); }, 8000); })
        .catch(function (e) { reject(e); });
    });
  }
  function vcEvent(ev) {
    if (!ev || !ev.type) return;
    if (ev.type === 'conversation.item.input_audio_transcription.completed') {
      var t = ev.transcript || '';
      if (t) {
        vcLog('me', t); V.turns++;
        /* 🎙️ 음성으로 “음악 틀어줘” — 서버 왕복 없이 즉시 재생하고, AI 답변 음성은 취소해 겹치지 않게 */
        if (window.LLANO_MUSIC && window.LLANO_MUSIC.intent(t)) {
          try { if (V.dc && V.dc.readyState === 'open') V.dc.send(JSON.stringify({ type: 'response.cancel' })); } catch (e) { }
        }
      }
    } else if (ev.type === 'response.audio_transcript.delta') {
      V.buf += (ev.delta || '');
      var s = $('#vcSub'); if (s && V.buf) s.textContent = V.buf.slice(-90);
    } else if (ev.type === 'response.audio_transcript.done') {
      var full = ev.transcript || V.buf;
      V.buf = '';
      if (full) { vcLog('ai', full); V.turns++; }
      vcStatus('● 듣는 중', '말씀하세요', '끝나면 바로 답합니다');
    } else if (ev.type === 'input_audio_buffer.speech_started') {
      vcStatus('● 듣고 있어요', '듣는 중', '');
    } else if (ev.type === 'response.created') {
      vcStatus('● 답하는 중', '라노가 답하고 있어요', '');
    } else if (ev.type === 'response.done') {
      V.buf = '';
      vcStatus('● 듣는 중', '말씀하세요', '끝나면 바로 답합니다');
    } else if (ev.type === 'error') {
      var em = (ev.error && (ev.error.message || ev.error.code)) || '';
      if (/quota|billing|insufficient/i.test(em)) { toast('음성 사용량이 부족합니다'); stopVoice(); }
    }
  }
  function stopVoice(silent) {
    V.on = false;
    if (V.timer) { clearInterval(V.timer); V.timer = null; }
    try { if (V.dc) V.dc.close(); } catch (e) {}
    try { if (V.pc) V.pc.close(); } catch (e) {}
    try { if (V.mic) V.mic.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    try { if (V.audio) { V.audio.pause(); V.audio.srcObject = null; V.audio.remove(); } } catch (e) {}
    V.pc = null; V.dc = null; V.mic = null; V.audio = null; V.token = ''; V.buf = '';
    var p = $('#voicePanel'); if (p) p.hidden = true;
    if (!silent) {
      if (V.turns) toast('🎙 음성 대화를 마쳤습니다');
      else if (V.live) toast('음성 대화를 닫았습니다');
    }
    V.live = false;
  }
  $('#vcEnd').addEventListener('click', function () { stopVoice(); });
  $('#vcClose').addEventListener('click', function () { stopVoice(!V.turns); });
  $('#vcMute').addEventListener('click', function () {
    V.muted = !V.muted;
    try { if (V.mic) V.mic.getTracks().forEach(function (t) { t.enabled = !V.muted; }); } catch (e) {}
    this.textContent = V.muted ? '🔇 마이크 켜기' : '🎙️ 마이크 끄기';
    vcStatus(V.muted ? '● 마이크 꺼짐' : '● 듣는 중', V.muted ? '잠시 멈췄습니다' : '말씀하세요', V.muted ? '다시 누르면 다시 듣습니다' : '끝나면 바로 답합니다');
  });

  /* 2026-12-17 — ☎ 휴대폰 번호로 1초 불러오기(서버 기억)는 «내 정보» 창에서 뺐습니다.
     (SNS 톡의 번호 가입·로그인이 이미 그 역할을 하고, 첫 화면 «라노 AI입니다» 팝업은 이 기기에만 저장합니다) */

  /* ── PWA 설치 ────────────────────────────────────────── */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    S.deferred = e;
    /* 상단 설치 버튼은 없앴습니다(메뉴란 하나만) — 설치 창의 원클릭 버튼만 켭니다 */
    try { instOneClick(true); } catch (e0) {}
  });
  window.addEventListener('appinstalled', function () {
    try { instOneClick(false); } catch (e0) {}
    toast(t1('📲 라노 AI 앱이 설치되었습니다'));
  });
  /* 앱 안 브라우저(피클·카톡·인스타·네이버 등) 감지 — 여기서 깔면 크롬 딱지가 붙은 바로가기만 됩니다 */
  function inAppBrowser(ua) {
    return /KAKAOTALK|KAKAOSTORY|Instagram|FBAN|FBAV|FB_IAB|NAVER\(|Line\/|Daum|Pickle|; wv\)/i.test(ua || '');
  }
  function chromeIntentUrl(href) {
    var bare = String(href).replace(/^https?:\/\//, '');
    return 'intent://' + bare + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(href) + ';end';
  }
  function showChromeOpen() {
    var box = $('#instChrome'), btn = $('#instChromeBtn');
    if (!box || !btn) return;
    btn.setAttribute('href', chromeIntentUrl(location.href));
    box.hidden = false;
  }
  /* 🎨 설치 창 — 홈 화면에 생길 실제 앱 아이콘 미리보기(선택한 로고 연동) */
  function instIconSync() {
    var im = $('#instAppIcon');
    if (!im) return;
    var l = '';
    try { l = document.body.getAttribute('data-logo') || ''; } catch (e) { l = ''; }
    im.src = l === 'dark' ? '/ai/icon-mobius-dark.png?v=20261216tm'
      : (l === 'badge' ? '/ai/icon-llano-one.png?v=20261216tm' : '/ai/icon-mobius-white.png?v=20261216tm');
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
      b.addEventListener('click', function () { doInstall(true); });
      box.insertBefore(b, box.firstChild);
    }
    b.hidden = !on;
  }
  function doInstall(triggerPrompt) {
    try { instIconSync(); } catch (e0) {}
    try { instOneClick(!!S.deferred); } catch (e0) {}
    if (triggerPrompt && S.deferred) {
      S.deferred.prompt();
      S.deferred.userChoice.then(function (c) {
        if (c && c.outcome === 'accepted') { toast(t1('📲 설치를 시작했습니다')); }
        S.deferred = null;
      });
      return;
    }
    var ua = navigator.userAgent;
    var steps = $('#instSteps');
    var chromeBox = $('#instChrome');
    if (chromeBox) chromeBox.hidden = true;
    if (isStandalone()) {
      /* 2026-12-16 — 이미 홈 화면 앱(PWA)으로 실행 중이면 설치 안내 대신 현재 상태를 알려 줍니다 */
      $('#instSub').textContent = t1('이미 홈 화면 앱으로 실행 중입니다 — 주소창 없는 앱 모드로 정상 작동하고 있어요.');
      steps.innerHTML = '<li>' + t1('앱처럼 바로 열립니다') + '</li><li>' + t1('다른 폰에서도 QR을 찍으면 설치 화면이 열립니다') + '</li>';
    } else if (inAppBrowser(ua) && /Android/i.test(ua)) {
      $('#instSub').textContent = t1('지금은 앱 안 브라우저입니다. 아래 버튼으로 크롬에서 열어 설치해 주세요.');
      steps.innerHTML = '<li>' + t1('아래') + ' <b>' + t1('🌐 크롬으로 열어 깔끔히 설치하기') + '</b> ' + t1('를 누릅니다') + '</li><li>' + t1('크롬 오른쪽 위') + ' <b>⋮</b> → <b>' + t1('앱 설치') + '</b></li><li>' + t1('홈 화면에 아이콘(크롬 표시 없음)이 생깁니다') + '</li>';
      showChromeOpen();
    } else if (inAppBrowser(ua)) {
      $('#instSub').textContent = t1('지금은 앱 안 브라우저입니다. 오른쪽 위 ⋯ 에서 다른 브라우저로 열기를 누른 뒤 설치해 주세요.');
      if (/iPhone|iPad|iPod/i.test(ua)) showChromeOpen();
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      $('#instSub').textContent = t1('사파리 하단의 공유 버튼을 누르고 홈 화면에 추가를 선택하세요.');
      steps.innerHTML = '<li><b>' + t1('공유') + '</b> (□↑) → <b>' + t1('홈 화면에 추가') + '</b></li><li><b>' + t1('추가') + '</b>' + t1('를 누르면 완료') + '</li>';
    } else if (/SamsungBrowser/i.test(ua)) {
      $('#instSub').textContent = t1('삼성 인터넷 메뉴(≡) → 페이지 추가 → 홈 화면에 추가를 누르세요.');
      steps.innerHTML = '<li>' + t1('오른쪽 아래') + ' <b>≡</b> → <b>' + t1('페이지 추가') + '</b></li><li><b>' + t1('홈 화면에 추가') + '</b> ' + t1('를 선택') + '</li><li>' + t1('홈 화면의 LLANO 아이콘으로 실행') + '</li>';
    } else if (/Android/i.test(ua)) {
      $('#instSub').textContent = t1('크롬 오른쪽 위 ⋮ → 앱 설치를 누르세요. (바로가기 만들기는 크롬 표시가 붙습니다)');
      steps.innerHTML = '<li>' + t1('크롬 오른쪽 위') + ' <b>⋮</b></li><li><b>' + t1('앱 설치') + '</b> ' + t1('를 선택 (바로가기 만들기 아님)') + '</li><li>' + t1('홈 화면의 LLANO 아이콘으로 실행') + '</li>';
    } else {
      $('#instSub').textContent = t1('PC 크롬 주소창 오른쪽의 설치 아이콘을 누르면 앱처럼 열립니다.');
    }
    $('#sheetInstall').hidden = false;
  }
  window.__llanoDoInstall = doInstall;
  /* 2026-12-15 상단 [📲 설치] 버튼 제거 — 설치 입구는 좌측 메뉴란 [📲 앱 설치] 하나 */
  (function () { var bi = $('#btnInstall'); if (bi && bi.parentNode) bi.parentNode.removeChild(bi); })();

  /* 🌍 2026-12-15 — 새로 그려지는 화면(시트·목록·말풍선)도 자동으로 지금 언어로 바꿉니다 */
  (function autoI18n() {
    if (!window.LLANO18 || !window.MutationObserver) return;
    var timer = null, busy = false;
    function run() {
      if (busy) return;
      busy = true;
      try { window.LLANO18.apply(document.body); } catch (e) {}
      busy = false;
    }
    var obs = new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; run(); }, 120);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    run();
  })();

  /* ── 서비스워커 ──────────────────────────────────────── */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/ai/sw.js', { scope: '/ai/' }).catch(function () {});
    });
  }

  /* ── 시작 ────────────────────────────────────────────── */
  $('#memoCount').textContent = S.memo.length;
  /* 2026-12-18 — 메인 입력창은 27개국 모두 안내문구(placeholder)를 표시하지 않습니다 */
  /* 🧹 2026-12-22 대표님 지시 — 앱에 들어오면 AI 비서 창은 항상 깨끗한 빈 대화로 시작합니다.
     이전 대화는 지우지 않고 '저장된 대화'(☰ 메뉴)에 챕터로 보관만 합니다. */
  if (S.thread.length) {
    try { saveCurrentChapter(); } catch (eF0) { }
    S.activeChapId = 'ch_' + Date.now(); save(LS.activeChap, S.activeChapId);
    S.thread = []; save(LS.thread, S.thread); S.chips = []; S.lastReply = '';
  }
  updateWho();
  renderThread();
  renderChapters();
  /* 2026-12-18 대표님 확정 — 첫 방문자 자동 팝업('내 정보' 시트) 끄기.
     앱을 열면 바로 메인 화면이 시원하게 보입니다. 내 정보는 필요할 때만
     프로필 아이콘(우측 상단 · 서랍 [내 정보])으로 직접 엽니다. */
  document.body.classList.add('lk-nopop');
  autoGrow();

  /* 앱 바로가기 (?q=saju|estate|search) */
  function runShortcut() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('q') || ''; } catch (e) { q = ''; }
    if (!q) return;
    try { history.replaceState(null, '', '/ai/'); } catch (e) {}
    if (q === 'saju') openSajuSheet();
    else if (q === 'estate') toolStart('estate');
  }
  if (S.profile.nick) setTimeout(runShortcut, 700);
  else runShortcut._pending = true;
  $('#profSave').addEventListener('click', function () {
    if (runShortcut._pending) { runShortcut._pending = false; setTimeout(runShortcut, 600); }
  });

  /* ── 💎 2026-12-15 DH 글로벌 AI SNS 통합 확장 (맞춤 숨김/표시 · 영상통화 · 통합검색 · 수익/분양 · 4개국어) ── */
  (function initDHGlobal() {
    var DH_LS_TOOLS = 'dh.tools.v1';
    var DH_LS_LANG  = 'dh.lang.v1';
    var ALL_TOOLS = [
      { id: 'search',  icon: '🔍', name: 'AI 통합 검색',             sub: 'ChatGPT처럼 일목요연 정리' },
      { id: 'callsns', icon: '📹', name: '줌 화상회의 · 전화 · SNS', sub: '멀티 화상·음성·문자방' },
      { id: 'make',    icon: '✨', name: '원클릭 제작 (영상·음악·웹)', sub: '누르면 이미지·홈페이지 완성' },
      { id: 'saju',    icon: '🔮', name: '사주·운세',               sub: '오늘운·원국·대운' },
      { id: 'estate',  icon: '🏠', name: '부동산 진단',             sub: '시세·권리분석' },
      { id: 'market',  icon: '🛒', name: '라노마켓 쇼핑',           sub: '추천 상품 · 공식몰' },
      { id: 'video',   icon: '🎬', name: '영상 제작',               sub: '쇼츠·스토리보드 원클릭' },
      { id: 'music',   icon: '🎵', name: '노래 제작',               sub: '가사·멜로디 원클릭' },
      { id: 'build',   icon: '🏗️', name: 'AI 건축·인테리어 시뮬레이션', sub: '공사비·수익·사진 인테리어' },
      { id: 'gov',     icon: '🏛️', name: '공공데이터 · 정부조회',   sub: '건축물대장·실거래가·공시지가·사업자' }
    ];
    var PRESETS = {
      all:      ['search','callsns','saju','estate','gov','market','video','music','make','build'],
      personal: ['search','callsns','saju','market','video','music','gov'],
      biz:      ['search','callsns','market','video','make','build','gov']
    };
    var I18N = {
      ko: { label: '🇰🇷 한국어', newChat: '＋ 새 대화', cust: '🎛️ 툴 맞춤', ph: '', sub: '24시간 글로벌 AI · 온라인', pass: '라노 패스 · 친구초대', b2b: '단체·기업 전용 AI 분양' },
      en: { label: '🇺🇸 English', newChat: '＋ New Chat', cust: '🎛️ Tools', ph: '', sub: '24/7 Global AI · Online', pass: 'LLANO Pass · Invite', b2b: 'Team & Business AI' },
      ja: { label: '🇯🇵 日本語', newChat: '＋ 新しい会話', cust: '🎛️ ツール設定', ph: '', sub: '24時間グローバルAI · オンライン', pass: 'LLANOパス · 友達招待', b2b: '企業・団体専用AI導入' },
      zh: { label: '🇨🇳 简体中文', newChat: '＋ 新对话', cust: '🎛️ 自定义工具', ph: '', sub: '24小时全球AI · 在线', pass: 'LLANO通行证 · 邀请好友', b2b: '企业与团队定制AI' },
      'zh-TW': { label: '🇹🇼 繁體中文', newChat: '＋ 新對話', cust: '🎛️ 自訂工具', ph: '', sub: '24小時全球AI · 線上', pass: 'LLANO通行證 · 邀請好友', b2b: '企業與團隊專屬AI' },
      ms: { label: '🇲🇾 Melayu', newChat: '＋ Sembang Baru', cust: '🎛️ Alat', ph: '', sub: 'AI Global 24/7 · Dalam Talian', pass: 'Pas LLANO · Jemput', b2b: 'AI Perniagaan & Pasukan' },
      th: { label: '🇹🇭 ไทย', newChat: '＋ แชทใหม่', cust: '🎛️ เครื่องมือ', ph: '', sub: 'AI ระดับโลก 24 ชม.', pass: 'LLANO Pass · เชิญเพื่อน', b2b: 'AI สำหรับองค์กร' },
      id: { label: '🇮🇩 Indonesia', newChat: '＋ Obrolan Baru', cust: '🎛️ Alat', ph: '', sub: 'AI Global 24/7 · Online', pass: 'LLANO Pass · Undang', b2b: 'AI Bisnis & Tim' },
      vi: { label: '🇻🇳 Tiếng Việt', newChat: '＋ Trò chuyện mới', cust: '🎛️ Công cụ', ph: '', sub: 'AI Toàn cầu 24/7', pass: 'LLANO Pass · Mời bạn', b2b: 'AI Doanh nghiệp' },
      tl: { label: '🇵🇭 Filipino', newChat: '＋ Bagong Chat', cust: '🎛️ Mga Tool', ph: '', sub: '24/7 Global AI · Online', pass: 'LLANO Pass · Imbitahan', b2b: 'AI para sa Negosyo' },
      km: { label: '🇰🇭 ខ្មែរ', newChat: '＋ ការជជែកថ្មី', cust: '🎛️ ឧបករណ៍', ph: '', sub: 'AI សកល 24/7', pass: 'LLANO Pass', b2b: 'AI អាជីវកម្ម' },
      mn: { label: '🇲🇳 Монгол', newChat: '＋ Шинэ чат', cust: '🎛️ Хэрэгсэл', ph: '', sub: '24/7 Дэлхийн AI', pass: 'LLANO Pass', b2b: 'Байгууллагын AI' },
      kk: { label: '🇰🇿 Қазақша', newChat: '＋ Жаңа чат', cust: '🎛️ Құралдар', ph: '', sub: '24/7 Жаһандық AI', pass: 'LLANO Pass', b2b: 'Бизнес AI' },
      ru: { label: '🇷🇺 Русский', newChat: '＋ Новый чат', cust: '🎛️ Инструменты', ph: '', sub: 'Глобальный ИИ 24/7', pass: 'LLANO Pass · Пригласить', b2b: 'ИИ для бизнеса' },
      es: { label: '🇪🇸 Español', newChat: '＋ Nuevo chat', cust: '🎛️ Herramientas', ph: '', sub: 'IA Global 24/7 · En línea', pass: 'LLANO Pass · Invitar', b2b: 'IA para Empresas' },
      pt: { label: '🇧🇷 Português', newChat: '＋ Novo chat', cust: '🎛️ Ferramentas', ph: '', sub: 'IA Global 24/7 · Online', pass: 'LLANO Pass · Convidar', b2b: 'IA Empresarial' },
      de: { label: '🇩🇪 Deutsch', newChat: '＋ Neuer Chat', cust: '🎛️ Werkzeuge', ph: '', sub: '24/7 Globale KI · Online', pass: 'LLANO Pass · Einladen', b2b: 'Business-KI' },
      fr: { label: '🇫🇷 Français', newChat: '＋ Nouveau chat', cust: '🎛️ Outils', ph: '', sub: 'IA Mondiale 24/7', pass: 'LLANO Pass · Inviter', b2b: 'IA Entreprise' },
      it: { label: '🇮🇹 Italiano', newChat: '＋ Nuova chat', cust: '🎛️ Strumenti', ph: '', sub: 'IA Globale 24/7', pass: 'LLANO Pass · Invita', b2b: 'IA Aziendale' },
      nl: { label: '🇳🇱 Nederlands', newChat: '＋ Nieuwe chat', cust: '🎛️ Tools', ph: '', sub: '24/7 Wereldwijde AI', pass: 'LLANO Pass', b2b: 'Zakelijke AI' },
      pl: { label: '🇵🇱 Polski', newChat: '＋ Nowy czat', cust: '🎛️ Narzędzia', ph: '', sub: 'Globalna AI 24/7', pass: 'LLANO Pass', b2b: 'AI dla firm' },
      tr: { label: '🇹🇷 Türkçe', newChat: '＋ Yeni Sohbet', cust: '🎛️ Araçlar', ph: '', sub: '24/7 Küresel Yapay Zeka', pass: 'LLANO Pass · Davet Et', b2b: 'Kurumsal AI' },
      ar: { label: '🇸🇦 العربية', newChat: '＋ محادثة جديدة', cust: '🎛️ الأدوات', ph: '', sub: 'ذكاء اصطناعي عالمي 24/7', pass: 'LLANO Pass', b2b: 'ذكاء للأعمال' },
      hi: { label: '🇮🇳 हिन्दी', newChat: '＋ नई चैट', cust: '🎛️ टूल्स', ph: '', sub: '24/7 ग्लोबल AI', pass: 'LLANO Pass', b2b: 'बिज़नेस AI' },
      bn: { label: '🇧🇩 বাংলা', newChat: '＋ নতুন চ্যাট', cust: '🎛️ টুলস', ph: '', sub: '২৪/৭ গ্লোবাল AI', pass: 'LLANO Pass', b2b: 'বিজনেস AI' },
      ur: { label: '🇵🇰 اردو', newChat: '＋ نئی چیٹ', cust: '🎛️ ٹولز', ph: '', sub: '24/7 عالمی AI', pass: 'LLANO Pass', b2b: 'بزنس AI' },
      uz: { label: '🇺🇿 Oʻzbek', newChat: '＋ Yangi chat', cust: '🎛️ Vositalar', ph: '', sub: '24/7 Global AI', pass: 'LLANO Pass', b2b: 'Biznes AI' }
    };

    var enabledMap = {};
    try {
      var saved = JSON.parse(localStorage.getItem(DH_LS_TOOLS) || 'null');
      if (saved && typeof saved === 'object') enabledMap = saved;
    } catch (e) {}
    ALL_TOOLS.forEach(function (t) {
      if (typeof enabledMap[t.id] !== 'boolean') enabledMap[t.id] = true;
    });

    function applyToolVisibility() {
      $$('#toolList .tool').forEach(function (btn) {
        var id = btn.getAttribute('data-tool');
        btn.classList.toggle('dh-hidden', enabledMap[id] === false);
      });
    }
    function saveTools() {
      try { localStorage.setItem(DH_LS_TOOLS, JSON.stringify(enabledMap)); } catch (e) {}
      applyToolVisibility();
    }
    /* 2026-12-15 — 툴 맞춤 검색: 원하는 툴·기능 이름으로 바로 찾기 */
    var custQ = '';
    function custMatch(t, q) {
      if (!q) return true;
      var hay = (t.name + ' ' + t.sub + ' ' + t.id + ' ' + t.icon + ' ' + t1(t.name) + ' ' + t1(t.sub)).toLowerCase();
      return q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; });
    }
    function renderCustomizeSheet() {
      var box = $('#custList');
      if (!box) return;
      box.innerHTML = '';
      var shown = 0;
      ALL_TOOLS.forEach(function (t) {
        if (!custMatch(t, custQ)) return;
        shown++;
        var on = enabledMap[t.id] !== false;
        var row = document.createElement('div');
        row.className = 'cust-row';
        row.innerHTML = '<span>' + t.icon + '</span><div><b>' + t.name + '</b><i>' + t.sub + '</i></div>';
        var tg = document.createElement('button');
        tg.type = 'button';
        tg.className = 'cust-toggle' + (on ? '' : ' off');
        tg.textContent = on ? '👁️ 표시' : '숨김';
        tg.addEventListener('click', function () {
          enabledMap[t.id] = !(enabledMap[t.id] !== false);
          saveTools();
          renderCustomizeSheet();
        });
        row.appendChild(tg);
        box.appendChild(row);
      });
      if (!shown) {
        var empty = document.createElement('div');
        empty.className = 'cust-empty';
        empty.textContent = t1('검색 결과가 없습니다');
        box.appendChild(empty);
      }
    }
    function openCustomize() {
      var inp = $('#custSearch');
      if (inp) inp.value = '';
      custQ = '';
      renderCustomizeSheet();
      $('#sheetCustomize').hidden = false;
    }
    if ($('#custSearch')) $('#custSearch').addEventListener('input', function () {
      custQ = String(this.value || '').trim();
      renderCustomizeSheet();
    });

    var btnCust = $('#btnCustomize');
    if (btnCust) btnCust.addEventListener('click', function () { closeRail(); openCustomize(); });
    var btnCustDone = $('#custDone');
    if (btnCustDone) btnCustDone.addEventListener('click', function () { $('#sheetCustomize').hidden = true; toast('맞춤 툴 설정이 저장됐어요'); });
    $$('#presetRow button').forEach(function (b) {
      b.addEventListener('click', function () {
        var list = PRESETS[b.getAttribute('data-preset')] || PRESETS.all;
        ALL_TOOLS.forEach(function (t) { enabledMap[t.id] = list.indexOf(t.id) >= 0; });
        saveTools(); renderCustomizeSheet();
        toast('용도별 맞춤 툴로 변경했어요');
      });
    });

    $$('#toolList .tool').forEach(function (b) {
      var t = b.getAttribute('data-tool');
      if (t === 'search' || t === 'callsns' || t === 'market') {
        b.addEventListener('click', function () {
          closeRail();
          if (t === 'search') {
            inputEl.value = '일목요연하게 찾아 줘: ';
            inputEl.focus(); autoGrow();
            toast('무엇이든 물어보시면 실시간 검색해 정리해 드려요');
          } else if (t === 'callsns') {
            openCallSheet();
          } else if (t === 'market') {
            if (threadEl.querySelector('.welcome')) { threadEl.innerHTML = ''; threadEl.classList.remove('centered'); }
            var mm = {
              role: 'ai',
              text: '🛒 라노마켓 인기 상품 & 오행·생활 맞춤 추천을 도와드릴게요!\n· 직접 둘러보기: https://llanomarket.com\n· 필요한 물품 이름을 적어 주시면 바로 찾아드립니다.',
              at: nowHM(),
              chips: ['오행 맞춤 추천 상품', '캔들워머 추천해 줘', '선물용 가성비 상품']
            };
            pushMsg(mm); threadEl.appendChild(buildMsg(mm)); S.chips = mm.chips; renderQuickbar(); scrollBottom();
          }
        });
      }
    });

    var localStream = null;
    function getRoomUrl() {
      var rn = ($('#callRoomName').value || '').trim() || ('llano-' + Math.random().toString(36).slice(2, 7));
      if (!$('#callRoomName').value.trim()) $('#callRoomName').value = rn;
      return location.origin + '/ai/?mode=call&room=' + encodeURIComponent(String(rn).replace(/\s+/g, '-'));
    }
    function openCallSheet() {
      var rn = ($('#callRoomName') && $('#callRoomName').value.trim()) || '';
      if (!rn) {
        var nick = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO';
        rn = nick + '-' + Math.floor(100 + Math.random() * 900);
        if ($('#callRoomName')) $('#callRoomName').value = rn;
      }
      if ($('#callRoomInput') && !$('#callRoomInput').value.trim()) $('#callRoomInput').value = rn;
      if ($('#sheetCall')) $('#sheetCall').hidden = true;
      if (typeof switchMode === 'function') { switchMode('call'); return; }
      if ($('#sheetCall')) $('#sheetCall').hidden = false;
    }
    function stopLocalCam() {
      if (localStream) {
        try { localStream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
        localStream = null;
      }
      var v = $('#callLocalVideo'); if (v) v.srcObject = null;
      var ph = $('#callPh'); if (ph) ph.hidden = false;
    }
    if ($('#callClose')) $('#callClose').addEventListener('click', function () { stopLocalCam(); $('#sheetCall').hidden = true; });
    if ($('#callCamBtn')) $('#callCamBtn').addEventListener('click', function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast('브라우저에서 카메라 권한을 지원하지 않습니다'); return;
      }
      navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(function (st) {
        localStream = st;
        var v = $('#callLocalVideo'); if (v) v.srcObject = st;
        var ph = $('#callPh'); if (ph) ph.hidden = true;
        toast('카메라·마이크가 켜졌습니다');
      }).catch(function () {
        toast('카메라·마이크 권한을 허용해 주세요');
      });
    });
    if ($('#callCopyBtn')) $('#callCopyBtn').addEventListener('click', function () {
      var u = getRoomUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(function () { toast('통화방 초대 링크를 복사했어요! 메시지·공유로 보내세요'); }).catch(function () { prompt('초대 링크:', u); });
      } else { prompt('초대 링크:', u); }
    });
    if ($('#callOpenBtn')) $('#callOpenBtn').addEventListener('click', function () {
      var rn = ($('#callRoomName') && $('#callRoomName').value.trim()) || '';
      if (rn && $('#callRoomInput')) $('#callRoomInput').value = rn;
      stopLocalCam();
      $('#sheetCall').hidden = true;
      /* 2026-12-16 — 입력한 방 이름 그대로 입장(예전에는 무시하고 atomy-global 로 들어가 링크와 어긋났음) */
      if (typeof startCallWithRoom === 'function') startCallWithRoom(rn || 'atomy-global', '');
      else if (typeof switchMode === 'function') switchMode('call');
    });

    function openPassSheet() { $('#sheetPass').hidden = false; }
    if ($('#btnPass')) $('#btnPass').addEventListener('click', function () { closeRail(); openPassSheet(); });
    if ($('#passClose')) $('#passClose').addEventListener('click', function () { $('#sheetPass').hidden = true; });
    if ($('#passShareBtn')) $('#passShareBtn').addEventListener('click', function () {
      var enabled = ALL_TOOLS.filter(function (t) { return enabledMap[t.id] !== false; }).map(function (t) { return t.id; }).join(',');
      var shareUrl = location.origin + '/ai/?tools=' + encodeURIComponent(enabled);
      if (navigator.share) {
        navigator.share({ title: 'DH · 글로벌 AI SNS', text: '내 맞춤 AI 툴 공유! 접속하면 AI 이용권 혜택이 열립니다.', url: shareUrl }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(shareUrl).then(function () { toast('내 맞춤 DH 공유 링크를 복사했어요!'); }).catch(function () { try { prompt('공유 링크:', shareUrl); } catch (e) { } });
      }
    });
    if ($('#passSubBtn')) $('#passSubBtn').addEventListener('click', function () {
      $('#sheetPass').hidden = true;
      send('라노 패스(월 9,900원) 구독 혜택과 신청 방법 알려줘');
    });
    if ($('#passB2bBtn')) $('#passB2bBtn').addEventListener('click', function () {
      $('#sheetPass').hidden = true;
      inputEl.value = '우리 회사/단체 전용 DH AI 앱 분양 상담: (상호와 필요한 기능을 적어 주세요)';
      inputEl.focus(); autoGrow();
    });


    /* ══════════════════════════════════════════════════════════════
       🎟️ 쿠폰·크레딧 지갑 — 하루 무료(AI 10 · 공공 3) → 이용권 → 월 9,900원 패스
       · 서버: /ai/credit (지갑) · /ai/credit/redeem (코드 적립)
       · 이용권은 현금성 충전금이 아니라 AI·공공조회 이용권입니다(양도·환급 불가).
       ══════════════════════════════════════════════════════════════ */
    var LO_UID_LS = 'llano.one.uid.v1';
    var CR = { w: null, busy: false };
    function crUid() {
      try {
        var a = JSON.parse(localStorage.getItem('llano.sns.acct.v1') || 'null');
        if (a && a.id) return String(a.id).toLowerCase().replace(/[^a-z0-9._:-]/g, '').slice(0, 64);
      } catch (e) {}
      var u = '';
      try { u = localStorage.getItem(LO_UID_LS) || ''; } catch (e) { u = ''; }
      if (!/^[a-z0-9][a-z0-9._:-]{5,63}$/.test(u)) {
        u = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        try { localStorage.setItem(LO_UID_LS, u); } catch (e) {}
      }
      return u;
    }
    function crTr(ko) {
      try { if (window.LLANO18 && window.LLANO18.t) return window.LLANO18.t(ko) || ko; } catch (e) {}
      return ko;
    }
    function crPaint(w) {
      if (!w || !w.ok) return;
      /* 2026-12-17 — 라노 원은 사용자 모드만: 관리자 «무제한» 표시는 없습니다(서버 지갑 값 그대로). */
      CR.w = w;
      var un = !!w.unlimited;
      var limAi = (w.limit && w.limit.ai) || 10, limGov = (w.limit && w.limit.gov) || 3;
      var useAi = (w.free && w.free.ai) || 0, useGov = (w.free && w.free.gov) || 0;
      if ($('#crPlanName')) $('#crPlanName').textContent = (w.planLabel && w.planLabel.indexOf('무료') < 0) ? w.planLabel : '이용권 회원';
      if ($('#crPlanNote')) $('#crPlanNote').textContent = un ? crTr('무제한') : '오늘 AI 사용량';
      if ($('#crAiTx')) $('#crAiTx').textContent = un ? crTr('무제한') : (useAi + ' / ' + limAi);
      if ($('#crGovTx')) $('#crGovTx').textContent = un ? crTr('무제한') : (useGov + ' / ' + limGov);
      if ($('#crAiBar')) {
        $('#crAiBar').style.width = (un ? 100 : Math.min(100, Math.round(useAi / limAi * 100))) + '%';
        $('#crAiBar').className = (!un && useAi >= limAi) ? 'full' : '';
      }
      if ($('#crGovBar')) {
        $('#crGovBar').style.width = (un ? 100 : Math.min(100, Math.round(useGov / limGov * 100))) + '%';
        $('#crGovBar').className = (!un && useGov >= limGov) ? 'full' : '';
      }
      var cr = Number(w.credits) || 0;
      if ($('#crCredit')) $('#crCredit').textContent = String(cr);
      if ($('#crCreditNote')) $('#crCreditNote').textContent = un ? crTr('무제한 이용 중') : (w.welcome ? crTr('가입 축하 이용권 5매가 들어 있습니다.') : crTr('충전할수록 바로 이어서 씁니다.'));
      if ($('#crUid')) $('#crUid').textContent = w.uid || crUid();
      if ($('#crFoot') && w.foot) $('#crFoot').textContent = w.foot;
      /* 2026-12-17 — 보유 이용권이 있으면 «한 번 눌러 바로 사용» 버튼을 보여 줍니다 */
      var crN = Number(w.credits) || 0;
      if ($('#crUseNow')) {
        $('#crUseNow').hidden = !(crN > 0 || un);
        $('#crUseNow').textContent = un ? '⚡ 지금 바로 씁니다 (무제한 패스)' : ('⚡ 이용권 ' + crN + '매로 바로 사용하기');
      }
      if ($('#crCreditNote') && crN > 0) $('#crCreditNote').textContent = crTr('바로 쓸 수 있는 이용권이 ') + crN + crTr('매 있습니다.');
      if ($('#crRailMini')) $('#crRailMini').textContent = un ? '∞' : String(cr);
      /* 2026-12-18 — 서랍 크레딧 카드에도 같은 실제 지갑 값(가짜 숫자 없음) */
      if ($('#railWalletCredit')) $('#railWalletCredit').textContent = un ? '∞' : String(cr);
      if ($('#railWalletNote')) {
        var leftAi = Math.max(0, limAi - useAi);
        $('#railWalletNote').textContent = un ? crTr('무제한 패스 · 횟수 제한 없음') : (crTr('오늘 AI ') + leftAi + crTr('회 · 이용권 ') + cr + crTr('매'));
      }
      var chip = $('#btnCreditTop'), tx = $('#crChipTx');
      if (chip && tx) {
        chip.classList.toggle('pass', un);
        chip.classList.toggle('low', !un && (Number(w.left.ai) <= 0 && cr <= 0));
        tx.textContent = un ? crTr('무제한') : ('AI ' + (Number(w.left.ai) >= 0 ? w.left.ai : 0) + ' · 🎟️' + cr);
      }
      /* 2026-12-18 — 결제 수단을 누른 직후 payGo()가 띄운 안내(crMsg)를 지갑 재조회가 지우지 않게 합니다.
         (지갑을 새로 열 때의 초기화는 openCreditSheet()의 crMsg('', '')가 맡습니다.) */
      try { appRefPaint(); } catch (eRef) { }
    }
    function crMsg(txt, cls) {
      var n = $('#crMsg');
      if (!n) return;
      if (!txt) { n.hidden = true; n.textContent = ''; return; }
      n.hidden = false; n.className = 'sns-note cr-msg ' + (cls || '');
      n.textContent = txt;
    }
    function crLoad() {
      if (CR.busy) return;
      CR.busy = true;
      apiFetch('/ai/credit', { uid: crUid() }, 15000).then(function (d) {
        if (d && d.ok) crPaint(d);
      }).catch(function () {}).then(function () { CR.busy = false; });
    }
    function openCreditSheet() {
      closeSheets();
      if ($('#sheetCredit')) $('#sheetCredit').hidden = false;
      var _more = $('#crMore'); if (_more) _more.open = false;   /* 쿠폰 번호 칸은 기본으로 접어 둡니다 */
      crMsg('', '');
      if (CR.w) crPaint(CR.w);
      crLoad();
    }
    function crRedeem() {
      var code = ($('#crCode') && $('#crCode').value || '').trim();
      if (!code) { crMsg(crTr('이용권 코드를 넣어 주세요.'), 'bad'); return; }
      if ($('#crRedeem')) $('#crRedeem').disabled = true;
      crMsg(crTr('확인하는 중…'), '');
      apiFetch('/ai/credit/redeem', { uid: crUid(), code: code, ref: (APP_REF.valid ? APP_REF.code : '') }, 15000).then(function (d) {
        if (d && d.ok) {
          crPaint(d.wallet);
          /* 2026-12-18 — 패스 쿠폰(plan total_9900)은 매수가 아니라 기간이 열리므로 그걸 알려 줍니다 */
          var passOpened = (d.plan === 'total_9900' && !(d.added > 0));
          if (passOpened) {
            var until = String(d.passUntil || '').slice(0, 10);
            crMsg('👑 ' + crTr('월 무제한 토탈 패스가 열렸어요') + (until ? ' · ' + until + ' ' + crTr('까지') : ''), 'ok');
            toast('👑 ' + crTr('토탈 패스가 열렸어요'));
          } else {
            crMsg('✅ ' + crTr('이용권이 충전됐어요') + ' (+' + (d.added || 0) + ')', 'ok');
            toast('🎟️ ' + crTr('이용권이 충전됐어요'));
          }
          /* 2026-12-20 — 지인 초대 첫 코드 등록: 10% 를 더해 드립니다 */
          if (d.ref && (Number(d.bonus) > 0 || Number(d.bonusDays) > 0)) {
            crMsg('🎁 ' + crTr('지인 초대 10% 추가 적립') + ' (+' + (Number(d.bonus) > 0 ? d.bonus + crTr('매') : d.bonusDays + crTr('일')) + ')', 'ok');
            toast('🎁 ' + crTr('지인 초대 10%가 더해졌어요'));
          }
          if ($('#crCode')) $('#crCode').value = '';
        } else {
          crMsg((d && d.message) || crTr('코드를 확인해 주세요.'), 'bad');
        }
      }).catch(function () { crMsg(crTr('지갑을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.'), 'bad'); })
        .then(function () { if ($('#crRedeem')) $('#crRedeem').disabled = false; });
    }
    if ($('#btnCredit')) $('#btnCredit').addEventListener('click', function () { closeRail(); openCreditSheet(); });
    if ($('#btnCreditTop')) $('#btnCreditTop').addEventListener('click', function () { openCreditSheet(); });
    if ($('#crClose')) $('#crClose').addEventListener('click', function () { $('#sheetCredit').hidden = true; });
    if ($('#crRedeem')) $('#crRedeem').addEventListener('click', crRedeem);
    if ($('#crCode')) $('#crCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); crRedeem(); } });
    if ($('#crPassBtn')) $('#crPassBtn').addEventListener('click', function () { openPaySheet('pass9900'); });
    if ($('#crChargeBtn')) $('#crChargeBtn').addEventListener('click', function () {
      /* 2026-12-17 — «충전»은 코드 입력이 아니라 원클릭 구매 목록을 바로 엽니다
         2026-12-18 — 기본 선택은 «월 9,900원 무제한 토탈 패스» */
      openPaySheet('pass9900');
    });
    /* ═══ 2026-12-17 — 원클릭 구매 · 원클릭 사용 · 결제 수단(카드·휴대폰·네이버페이) ═══
       · 쿠폰 번호를 몰라도 상품을 한 번 누르면 결제 수단이 나오고, 공식몰 결제로 바로 이어집니다.
       · 결제는 네이버 스마트스토어(라노마켓)에서 카드·휴대폰 소액결제·네이버페이로 처리됩니다. */
    /* 2026-12-18 — 스마트스토어(라노라이프) 3종 상품 페이지에 1:1 로 바로 연결합니다.
       · 30회 13958272392 · 월 패스 13958275935 · 100회 13958279591 (스토어 판매상태는 건드리지 않습니다)
       2026-12-18 — 결제창의 기본 선택(첫 번째)을 👑 월 9,900원 무제한 토탈 패스로 바꿨습니다. */
    var CR_STORE = 'https://smartstore.naver.com/llanomarket';
    var CR_SKU = {
      pass9900: { name: crTr('월 9,900원 무제한 토탈 패스'), price: '9,900원/월', code: crTr('월 9,900원 무제한 패스'), url: CR_STORE + '/products/13958275935' },
      ticket30: { name: crTr('AI 이용권 30회'), price: '4,900원', code: crTr('이용권 30회'), url: CR_STORE + '/products/13958272392' },
      ticket100: { name: crTr('AI 이용권 100회'), price: '12,900원', code: crTr('이용권 100회'), url: CR_STORE + '/products/13958279591' }
    };
    var CR_SKU_ORDER = ['pass9900', 'ticket30', 'ticket100'];
    var CR_PAY = { sku: 'pass9900' };
    /* 결제창 안의 상품 선택 — 첫 칸이 기본 선택(pass9900)입니다. 누르면 그 상품으로 바뀝니다. */
    function renderPaySkus() {
      var box = $('#paySkus');
      if (!box) return;
      var html = '';
      CR_SKU_ORDER.forEach(function (k) {
        var it = CR_SKU[k]; if (!it) return;
        var on = (k === CR_PAY.sku);
        html += '<button type="button" class="pay-sku' + (on ? ' on' : '') + '" data-sku="' + k + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '">'
          + '<span class="pay-sku-dot" aria-hidden="true"></span>'
          + '<span class="pay-sku-tx"><b>' + it.name + (k === 'pass9900' ? ' <i class="pay-sku-rec">' + crTr('추천') + '</i>' : '') + '</b><em>' + it.price + '</em></span>'
          + '</button>';
      });
      box.innerHTML = html;
      $$('#paySkus .pay-sku').forEach(function (b) {
        b.addEventListener('click', function () { openPaySheet(b.getAttribute('data-sku')); });
      });
    }
    function openPaySheet(sku) {
      if (sku && CR_SKU[sku]) CR_PAY.sku = sku;
      var it = CR_SKU[CR_PAY.sku] || CR_SKU.pass9900;
      if ($('#paySub')) $('#paySub').textContent = it.name + ' · ' + it.price;
      renderPaySkus();
      if ($('#sheetPay')) $('#sheetPay').hidden = false;
      if ($('#sheetCredit')) $('#sheetCredit').hidden = true;
      try { appRefPaint(); } catch (eRef0) { }
      try { if (L18) L18.apply($('#sheetPay')); } catch (eL) { }
    }
    function payGo(method) {
      var it = CR_SKU[CR_PAY.sku] || CR_SKU.pass9900;
      var label = method === 'phone' ? crTr('휴대폰 결제') : (method === 'naver' ? crTr('네이버페이·간편결제') : crTr('카드 결제'));
      /* 선택한 이용권의 스마트스토어 상품 페이지를 바로 엽니다(엉뚱한 상품으로 가지 않게). */
      try { window.open(it.url || CR_STORE, '_blank', 'noopener'); } catch (e0) { }
      if ($('#sheetPay')) $('#sheetPay').hidden = true;
      openCreditSheet();
      var more = $('#crMore'); if (more) more.open = true;
      crMsg('🛒 ' + label + crTr('로 결제를 진행해 주세요 — 결제를 마치면 이용권 코드가 네이버 톡톡으로 발송됩니다. 받은 코드를 아래 칸에 넣으면 바로 적용됩니다.'), '');
      /* 2026-12-19 (v176-tapinput) — 결제창을 열자마자 코드 칸 자동 포커스 삭제 */
      toast('🛒 ' + it.name + ' · ' + label + crTr(' 결제 화면을 열었습니다'));
    }
    if ($('#crBuyTicket')) $('#crBuyTicket').addEventListener('click', function () { openPaySheet('ticket30'); });
    if ($('#crBuy100')) $('#crBuy100').addEventListener('click', function () { openPaySheet('ticket100'); });
    if ($('#crBuyPass')) $('#crBuyPass').addEventListener('click', function () { openPaySheet('pass9900'); });
    if ($('#payClose')) $('#payClose').addEventListener('click', function () { $('#sheetPay').hidden = true; openCreditSheet(); });
    if ($('#sheetPay')) $('#sheetPay').addEventListener('click', function (e) { if (e.target === $('#sheetPay')) { $('#sheetPay').hidden = true; } });
    if ($('#payStore')) $('#payStore').addEventListener('click', function () { try { window.open(CR_STORE, '_blank', 'noopener'); } catch (e2) { } });
    $$('#sheetPay .pay-m').forEach(function (b) {
      b.addEventListener('click', function () { payGo(b.getAttribute('data-pay') || 'card'); });
    });
    /* ⚡ 보유 이용권으로 바로 사용 — 창을 닫고 바로 이어서 씁니다 */
    if ($('#crUseNow')) $('#crUseNow').addEventListener('click', function () {
      $('#sheetCredit').hidden = true;
      toast('⚡ ' + crTr('바로 이어서 씁니다 — 이용권에서 차감됩니다'));
      /* 2026-12-19 (v176-tapinput) — 이용권 사용 후 메인 입력창 자동 포커스 삭제(눌렀을 때만 열림) */
      setTimeout(crLoad, 400);
    });
    /* 한도가 다 찼을 때 — 결제(구매) 창을 곧바로 띄웁니다 */
    window.LLANO_CREDIT_PAYWALL = function (why) {
      try {
        openCreditSheet();
        setTimeout(function () { openPaySheet('pass9900'); }, 260);
        toast('🎟️ ' + (why || '오늘 AI 사용 한도를 다 썼어요. 이용권을 선택하면 바로 이어서 쓸 수 있어요!'));
        if ($('#crMsg')) crMsg('오늘 AI 사용 한도를 다 썼어요. 아래 상품을 누르면 결제 수단이 나옵니다.', 'bad');
      } catch (e4) { }
    };
    if ($('#crCopy')) $('#crCopy').addEventListener('click', function () {
      var u = ($('#crUid') && $('#crUid').textContent) || crUid();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { toast(crTr('복사했어요')); }).catch(function () {});
    });
    window.LLANO_CREDIT = { open: openCreditSheet, load: crLoad, uid: crUid, paint: crPaint, pass: openPassSheet };

    /* ══════════════════════════════════════════════════════════════
       🔗 지인 초대 (2026-12-20) — ?ref=LA-XXXXX 를 30일 기억합니다.
       · 지인: 첫 코드 등록(첫 결제) 때 10% 를 더해 드립니다 (이용권 30회→33회 · 패스 30일→33일)
       · 나:   지인이 결제하면 내 이용권(토탈 패스) +7일 연장
       · 서버: GET /ai/ref/check · GET /ai/ref/me · POST /ai/credit/redeem { ref }
       ══════════════════════════════════════════════════════════════ */
    var APP_REF_LS = 'llano_app_ref';
    var APP_REF = { code: '', valid: false, pct: 10, days: 7, checked: false };
    function appRefNorm(v) { return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16); }
    function appRefFromUrl() {
      try { var m = /[?&]ref=([A-Za-z0-9-]{2,16})/.exec(String(location.search || '')); return m ? appRefNorm(m[1]) : ''; } catch (e) { return ''; }
    }
    function appRefRemember(code) { if (!code) return; try { localStorage.setItem(APP_REF_LS, JSON.stringify({ code: code, at: Date.now() })); } catch (e) { } }
    function appRefStored() {
      try {
        var j = JSON.parse(localStorage.getItem(APP_REF_LS) || 'null');
        if (j && j.code && j.at && Date.now() - Number(j.at) < 30 * 86400000) return appRefNorm(j.code);
      } catch (e) { }
      return '';
    }
    function appRefCopy(text) {
      return new Promise(function (res) {
        function fb() {
          try {
            var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
            document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta); res(!!ok);
          } catch (e) { res(false); }
        }
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { res(true); }, fb); return; } } catch (e) { }
        fb();
      });
    }
    function appRefPaint() {
      var note = $('#payRefNote');
      if (note) {
        note.hidden = !APP_REF.valid;
        if (APP_REF.valid) note.innerHTML = '🎁 <b>' + crTr('지인 초대 10% 할인 적용 중') + '</b> — ' + crTr('첫 코드 등록 때 10%를 더해 드립니다 (이용권 30회 → 33회 · 패스 30일 → 33일)');
      }
      var box = $('#crRefBox');
      if (!box) return;
      var w = CR.w || {};
      var code = String(w.refCode || '');
      if (!code) { box.hidden = true; return; }
      var link = String(w.refLink || ('https://llanoone.com/?ref=' + code));
      var days = Number(w.refDays) || APP_REF.days || 7;
      box.hidden = false;
      box.innerHTML =
        '<div class="cr-ref-h"><span data-no-i18n>🎁</span> ' + crTr('친구에게 10% 할인 링크를 보내면 내 이용권이 ') + '<b>+' + days + crTr('일') + '</b> ' + crTr('늘어납니다') + '</div>' +
        '<div class="cr-ref-link"><span class="url" id="crRefLink">' + esc(link) + '</span>' +
          '<button type="button" id="crRefCopy">🔗 ' + crTr('링크 복사') + '</button>' +
          '<button type="button" id="crRefShare" class="kakao">💬 ' + crTr('카톡 공유') + '</button></div>' +
        '<div class="cr-ref-stat">' + crTr('내 초대코드') + ' <b>' + esc(code) + '</b> · ' + crTr('초대 적립') + ' <b>' + (Number(w.refInvites) || 0) + crTr('건') + '</b></div>';
    }
    function appRefBoot() {
      var fromUrl = appRefFromUrl();
      if (fromUrl) appRefRemember(fromUrl);
      var code = fromUrl || appRefStored();
      if (!code) { APP_REF.checked = true; appRefPaint(); return; }
      fetch(API + '/ai/ref/check?code=' + encodeURIComponent(code), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          APP_REF.checked = true;
          APP_REF.valid = !!(d && d.valid);
          APP_REF.code = APP_REF.valid ? String((d && d.code) || code) : '';
          APP_REF.pct = Number(d && d.pct) || 10;
          APP_REF.days = Number(d && d.extendDays) || 7;
          appRefPaint();
        })
        .catch(function () { APP_REF.checked = true; appRefPaint(); });
      appRefPaint();
    }
    (function () {
      var box = $('#crRefBox');
      if (!box) return;
      box.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== box && !(t.id === 'crRefCopy' || t.id === 'crRefShare')) t = t.parentNode;
        if (!t || t === box) return;
        var linkEl = $('#crRefLink');
        var link = linkEl ? String(linkEl.textContent || '') : '';
        if (!link) return;
        if (t.id === 'crRefCopy') {
          appRefCopy(link).then(function (ok) { toast(ok ? '초대 링크를 복사했습니다. 카톡·문자에 붙여 넣으세요.' : '링크를 길게 눌러 복사해 주세요.'); });
          return;
        }
        try {
          if (navigator.share) {
            navigator.share({ title: '라노 (LLANO)', text: '라노에서 AI·공공데이터 조회하고 있어. 이 링크로 들어오면 첫 코드 등록 때 10% 더 받아.', url: link }).catch(function () { });
            return;
          }
        } catch (e) { }
        appRefCopy(link).then(function (ok) { toast(ok ? '카카오톡·문자에 붙여 넣으세요. 초대 링크를 복사했습니다.' : '링크를 길게 눌러 복사해 주세요.'); });
      });
    })();
    appRefBoot();

    /* 2026-12-17 — 🔐 관리자 모드(관리자 세션·무제한 표시)는 이 앱에서 완전히 제거했습니다. */
    setTimeout(crLoad, 2500);

    $$('#moreMenu button').forEach(function (b) {
      var a = b.getAttribute('data-act');
      if (a === 'customize') b.addEventListener('click', function () { $('#moreMenu').hidden = true; openCustomize(); });
      if (a === 'seldelete') b.addEventListener('click', function () {
        $('#moreMenu').hidden = true;
        /* 지금 보고 있는 화면에 맞춰 — SNS 대화창이면 메시지 선택, 아니면 AI 대화 선택 */
        var inChat = false;
        try { inChat = !!($('#snsView') && !$('#snsView').hidden && $('#snsPaneChat') && !$('#snsPaneChat').hidden); } catch (eSD0) { inChat = false; }
        if (inChat && typeof window.LLANO_SNS_MSG_SEL === 'function') { try { window.LLANO_SNS_MSG_SEL(); return; } catch (eSD1) { } }
        if (typeof window.LLANO_THREAD_SEL === 'function') { try { window.LLANO_THREAD_SEL(); return; } catch (eSD2) { } }
      });
      if (a === 'theme')     b.addEventListener('click', function () { $('#moreMenu').hidden = true; openThemePicker(); });
      if (a === 'callsns')   b.addEventListener('click', function () { $('#moreMenu').hidden = true; openCallSheet(); });
      if (a === 'dialpad')   b.addEventListener('click', function () { $('#moreMenu').hidden = true; try { dialPadOpen(); } catch (eDP0) { } });
      if (a === 'snsphone')  b.addEventListener('click', function () { $('#moreMenu').hidden = true; switchMode('sns'); openPhoneSheet('me'); });
      if (a === 'archive')   b.addEventListener('click', function () { $('#moreMenu').hidden = true; switchMode('sns'); openArchiveSheet(); });
      if (a === 'pass')      b.addEventListener('click', function () { $('#moreMenu').hidden = true; openPassSheet(); });
      if (a === 'credit')    b.addEventListener('click', function () { $('#moreMenu').hidden = true; openCreditSheet(); });
    });

    /* 바탕색(테마) 분리 변경: AI 비서 · 좌측 메뉴판 · SNS 톡 (서버 부하 0 · 폰 저장) */
    var LLANO_LS_THEME = 'llano.theme.v1';
    var LLANO_LS_RAIL  = 'llano.theme.rail.v1';
    var LLANO_LS_SNS   = 'llano.theme.sns.v1';
    var THEME_NAMES = { prairie: '라노 대초원', vivid: '선명한 대초원', meadow: '초원', sky: '하늘', white: '순백', bloom: '블룸', dark: '다크' };
    var activeThemeTarget = 'ai';
    var curThemes = { ai: 'prairie', rail: 'white', sns: 'sky' };
    try {
      curThemes.ai   = localStorage.getItem(LLANO_LS_THEME) || 'prairie';
      curThemes.rail = localStorage.getItem(LLANO_LS_RAIL)  || 'white';
      curThemes.sns  = localStorage.getItem(LLANO_LS_SNS)   || 'sky';
    } catch (e) {}

    function renderThemeSheet() {
      $$('#themeTargets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-target') === activeThemeTarget); });
      var v = curThemes[activeThemeTarget] || 'prairie';
      $$('#themeGrid button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-theme') === v); });
    }
    function applyThemeAll() {
      document.body.setAttribute('data-theme', curThemes.ai);
      document.body.setAttribute('data-rail-theme', curThemes.rail);
      document.body.setAttribute('data-sns-theme', curThemes.sns);
      try {
        localStorage.setItem(LLANO_LS_THEME, curThemes.ai);
        localStorage.setItem(LLANO_LS_RAIL,  curThemes.rail);
        localStorage.setItem(LLANO_LS_SNS,   curThemes.sns);
      } catch (e) {}
      if ($('#btnTheme')) $('#btnTheme').textContent = '🎨 ' + t1('바탕색') + ' · ' + t1(THEME_NAMES[curThemes.rail] || curThemes.rail);
      renderThemeSheet();
      applyLogo();
    }
    /* 2026-12-16 — 바탕색 시트를 열면 '지금 보고 있는 화면'을 자동 대상으로 (SNS 톡에서 바꾸면 SNS에 적용) */
    function openThemePicker() {
      try { activeThemeTarget = ($('#snsView') && !$('#snsView').hidden) ? 'sns' : 'ai'; } catch (e0) { activeThemeTarget = 'ai'; }
      renderThemeSheet();
      if ($('#sheetTheme')) $('#sheetTheme').hidden = false;
    }
    if ($('#btnTheme')) $('#btnTheme').addEventListener('click', function () { closeRail(); openThemePicker(); });
    if ($('#themeDone')) $('#themeDone').addEventListener('click', function () { $('#sheetTheme').hidden = true; });
    $$('#themeTargets button').forEach(function (b) {
      b.addEventListener('click', function () {
        activeThemeTarget = b.getAttribute('data-target') || 'ai';
        renderThemeSheet();
      });
    });
    $$('#themeGrid button').forEach(function (b) {
      b.addEventListener('click', function () {
        var val = b.getAttribute('data-theme') || 'meadow';
        curThemes[activeThemeTarget] = val;
        applyThemeAll();
        var nm = activeThemeTarget === 'rail' ? '메뉴판' : (activeThemeTarget === 'sns' ? 'SNS 톡' : 'AI 비서');
        toast(nm + ' 바탕색을 변경했어요');
        /* 모바일은 시트가 화면을 다 가려 바뀐 게 안 보이므로, 누르는 즉시 닫아 결과를 보여줍니다 */
        try { if (window.innerWidth <= 900) $('#sheetTheme').hidden = true; } catch (e1) { }
      });
    });

    /* 🎨 2026-12-15 라노 (LLANO) 뫼비우스 로고 3종 —
       순백 뫼비우스 / 딥다크 뫼비우스 / 기존 1안 원형 배지.
       '자동'이면 AI 비서 바탕이 다크일 때 딥다크, 그 외에는 순백 로고를 씁니다. */
    var LLANO_LS_LOGO = 'llano.logo.v1';
    var LOGO_NAMES = { auto: '공식 상표 로고', white: '나뭇잎 L · 밝은 화면', dark: '나뭇잎 L · 어두운 화면', badge: '공식 로고 · 앱 아이콘형' };
    var curLogo = 'auto';
    try { curLogo = localStorage.getItem(LLANO_LS_LOGO) || 'auto'; } catch (e) {}
    if (!LOGO_NAMES[curLogo]) curLogo = 'auto';

    function effectiveLogo() {
      if (curLogo !== 'auto') return curLogo;
      return 'official';   /* 2026-12-16 — 기본은 공식 상표 로고(모든 바탕에서 그대로) */
    }
    function applyLogo() {
      var eff = effectiveLogo();
      document.body.setAttribute('data-logo', eff);
      if ($('#logoNow')) {
        $('#logoNow').textContent = LOGO_NAMES[curLogo] || t1('공식 상표 로고');
      }
      $$('#logoGrid button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-logo') === curLogo); });
      try { localStorage.setItem(LLANO_LS_LOGO, curLogo); } catch (e) {}
      /* 🌿 첫 화면 로고·설치 아이콘 미리보기도 같은 로고로 */
      try {
        var wl = document.querySelector('.welcome .hero-logo img');
        if (wl) wl.src = logoMarkUrl();
        var ii = $('#instAppIcon');
        if (ii) ii.src = (eff === 'badge' ? '/ai/icon-llano-one.png?v=20261216tm' : '/ai/icon-mobius-white.png?v=20261216tm');
      } catch (e0) {}
    }
    $$('#logoGrid button').forEach(function (b) {
      b.addEventListener('click', function () {
        curLogo = b.getAttribute('data-logo') || 'auto';
        applyLogo();
        toast(t1('로고를 바꿨어요'));
      });
    });
    applyThemeAll();

    var UI_STRINGS = {
      ko: {
        modes: ['AI 비서', '💬 SNS 톡', '📹 화상·전화'],
        topCall: '📹 통화', topInstall: '📲 설치', online: '24시간 온라인',
        theme: '🎨 바탕색', newChat: '＋ 새 대화', cust: '🎛️ 툴 맞춤',
        pass: '라노 패스 · 친구초대', b2b: '단체·기업 전용 AI 분양', jobs: 'AI 일자리·채용 허브',
        profile: '👤 내 정보', memo: '🧠 기억한 것', install: '📲 앱 설치',
        snsNew: '＋ 새 친구방', snsTitle: '🌏 글로벌 오픈톡', snsSub: '전 세계 LLANO 친구들과 실시간 대화',
        snsTrans: '🌐 번역 ON', snsInvite: '🔗 초대', snsCall: '📹 통화', snsPh: '친구에게 SNS 메시지 보내기...', snsSend: '전송',
        callRooms: ['🌐 글로벌 톡', '🏠 부동산·경매', '🔮 사주·운세', '🛒 라노마켓', '💼 일자리·창업'],
        callBadge: '⚡ 프로그램 설치 0초 즉시 화상', callCopy: '🔗 초대 링크 복사', me: '나',
        remoteWait: '상대방이 초대 링크를 누르면 이 자리에 바로 얼굴이 뜹니다',
        remoteBtn: '🔗 친구·회원에게 초대 링크 보내기',
        camOn: '카메라 ON', micOn: '마이크 ON', camSwitch: '카메라 전환', callEnd: '통화 종료',
        aiPh: '',
        chips: ['오늘 내 운세', '부동산 진단', '이미지 만들어 줘', '친구와 통화'],
        passTag: '이용권+구독',
        langPrefix: '🌐 27개국 언어 · ',
        footLinks: ['라노', '명운사주', '라노마켓', '🏛️ 본사'],
        footSub: '24시간 · LLANO 글로벌 AI SNS',
        disclaimer: '라노 AI는 실수할 수 있습니다 · 중요한 결정은 한 번 더 확인해 주세요',
        tools: {
          search: ['AI 통합 검색', 'ChatGPT처럼 일목요연 정리'],
          callsns: ['줌 화상회의 · 전화 · SNS', '멀티 화상·음성·문자방'],
          make: ['원클릭 제작 (영상·음악·웹)', '누르면 이미지·홈페이지 완성'],
          saju: ['사주·운세', '오늘운·원국·대운'],
          estate: ['부동산 진단', '시세·권리분석'],
          market: ['라노마켓 쇼핑', '추천 상품 · 공식몰'],
          video: ['영상 제작', '쇼츠·스토리보드 원클릭'],
          music: ['노래 제작', '가사·멜로디 원클릭']
        }
      },
      en: {
        modes: ['AI Assistant', '💬 SNS Talk', '📹 Video · Call'],
        topCall: '📹 Call', topInstall: '📲 Install', online: '24/7 Online',
        theme: '🎨 Theme', newChat: '＋ New Chat', cust: '🎛️ Tools',
        pass: 'LLANO Pass · Invite', b2b: 'Team & Business AI', jobs: 'AI Jobs & Hiring Hub',
        profile: 'Profile', memo: 'Memory', install: 'Install App',
        snsNew: '+ New Room', snsTitle: '🌏 Global Open Talk', snsSub: 'Real-time chat with global friends',
        snsTrans: '🌐 Translate ON', snsInvite: '🔗 Invite', snsCall: '📹 Call', snsPh: 'Send SNS message...', snsSend: 'Send',
        callRooms: ['🌐 Global Talk', '🏠 Real Estate', '🔮 Fortune', '🛒 LLANO Market', '💼 Jobs & Startup'],
        callBadge: '⚡ 0-Sec Instant Video · No Install', callCopy: '🔗 Copy Invite Link', me: 'Me',
        remoteWait: 'When a friend clicks the link, their video appears here',
        remoteBtn: '🔗 Send Invite Link to Friends',
        camOn: 'Camera ON', micOn: 'Mic ON', camSwitch: 'Switch Cam', callEnd: 'End Call',
        aiPh: '',
        chips: ["Today's Fortune", 'Real Estate Audit', 'Generate Image', 'Call a friend'],
        passTag: 'Free+Sub',
        langPrefix: '🌐 27 Languages · ',
        footLinks: ['LLANO', 'Myeongun', 'Market', '🏛️ HQ'],
        footSub: '24/7 · LLANO Global AI SNS',
        disclaimer: 'LLANO can make mistakes · Please double-check important details',
        tools: {
          search: ['AI Unified Search', 'Organized answers like ChatGPT'],
          callsns: ['Zoom Video · Call · SNS', 'Multi-video, voice & chat room'],
          make: ['1-Click Studio', 'Create images, websites & media'],
          saju: ['Fortune & Saju', 'Daily luck & life reading'],
          estate: ['Real Estate Audit', 'Price & rights analysis'],
          market: ['LLANO Market', 'Curated goods & official mall'],
          video: ['Video Maker', '1-click Shorts & storyboards'],
          music: ['Music Maker', '1-click lyrics & melody']
        }
      },
      ja: {
        modes: ['AIアシスタント', '💬 SNSトーク', '📹 ビデオ・通話'],
        topCall: '📹 通話', topInstall: '📲 インストール', online: '24時間オンライン',
        theme: '🎨 テーマ', newChat: '＋ 新しい会話', cust: '🎛️ ツール設定',
        pass: 'LLANOパス · 友達招待', b2b: '企業・団体専用AI導入', jobs: 'AI求人・雇用ハブ',
        profile: 'マイ情報', memo: '記憶', install: 'アプリ導入',
        snsNew: '＋ 新規ルーム', snsTitle: '🌏 グローバルオープントーク', snsSub: '全世界の友達とリアルタイム対話',
        snsTrans: '🌐 翻訳 ON', snsInvite: '🔗 招待', snsCall: '📹 通話', snsPh: '友達にメッセージを送信...', snsSend: '送信',
        callRooms: ['🌐 グローバル・トーク', '🏠 不動産・競売', '🔮 四柱・運勢', '🛒 ラノマーケット', '💼 求人・創業'],
        callBadge: '⚡ インストール不要 0秒即時ビデオ通話', callCopy: '🔗 招待リンクをコピー', me: '自分',
        remoteWait: '相手がリンクを開くとここに顔が表示されます',
        remoteBtn: '🔗 友達に招待リンクを送信',
        camOn: 'カメラ ON', micOn: 'マイク ON', camSwitch: 'カメラ切替', callEnd: '通話終了',
        aiPh: '',
        chips: ['今日の運勢', '今日の天気', '不動産診断', '画像を生成して'],
        passTag: '無料+購読',
        langPrefix: '🌐 27言語 · ',
        footLinks: ['LLANO', '明雲四柱', 'マーケット', '🏛️ 本社'],
        footSub: '24時間 · LLANO グローバル AI SNS',
        disclaimer: 'LLANOは誤る場合があります · 大事なことは一度ご確認ください',
        tools: {
          search: ['AI統合検索', 'ChatGPTのように整理'],
          callsns: ['Zoom会議 · 通話 · SNS', 'マルチビデオ・音声・チャット'],
          make: ['ワンクリック制作', '画像・Web・動画・音楽を自動生成'],
          saju: ['四柱推命・運勢', '今日の運勢・大運精密鑑定'],
          estate: ['不動産診断', '相場・権利分析'],
          market: ['ラノマーケット', 'おすすめ商品・公式モール'],
          video: ['動画制作', 'ショート動画・構成ワンクリック'],
          music: ['音楽制作', '歌詞・メロディワンクリック']
        }
      },
      zh: {
        modes: ['AI 助手', '💬 SNS 聊天', '📹 视频·通话'],
        topCall: '📹 通话', topInstall: '📲 安装', online: '24小时在线',
        theme: '🎨 主题', newChat: '＋ 新对话', cust: '🎛️ 自定义工具',
        pass: 'LLANO通行证 · 邀请好友', b2b: '企业与团队定制AI', jobs: 'AI就职与招聘中心',
        profile: '个人信息', memo: '记忆', install: '安装应用',
        snsNew: '＋ 新建聊天室', snsTitle: '🌏 全球公开聊天', snsSub: '与全球好友实时互动',
        snsTrans: '🌐 翻译开启', snsInvite: '🔗 邀请', snsCall: '📹 通话', snsPh: '给好友发送消息...', snsSend: '发送',
        callRooms: ['🌐 LLANO 全球', '🏠 房产·法拍', '🔮 八字·运势', '🛒 拉诺商城', '💼 招聘·创业'],
        callBadge: '⚡ 无需安装 0秒即时视频通话', callCopy: '🔗 复制邀请链接', me: '我',
        remoteWait: '对方打开链接后视频将显示在此处',
        remoteBtn: '🔗 发送邀请链接给好友',
        camOn: '摄像头 开启', micOn: '麦克风 开启', camSwitch: '切换镜头', callEnd: '结束通话',
        aiPh: '',
        chips: ['今日运势', '今天天气', '房产投资评估', '帮我生成图片'],
        passTag: '免费+订阅',
        langPrefix: '🌐 27国语言 · ',
        footLinks: ['LLANO', '明云八字', '拉诺商城', '🏛️ 总部'],
        footSub: '24小时 · LLANO 全球 AI SNS',
        disclaimer: 'LLANO可能会出错 · 重要决定请再确认一次',
        tools: {
          search: ['AI 综合搜索', '像ChatGPT一样条理清晰'],
          callsns: ['Zoom会议 · 通话 · SNS', '多人视频、语音与聊天室'],
          make: ['一键创作', '自动生成图片、网页与音视频'],
          saju: ['八字·运势', '每日运势与命理分析'],
          estate: ['房产评估', '市场行情与产权分析'],
          market: ['拉诺商城', '精选商品与官方商城'],
          video: ['视频制作', '一键生成短视频脚本'],
          music: ['音乐制作', '一键创作歌词与旋律']
        }
      }
    };

    /* ══════════════════════════════════════════════════════════
       🌍 2026-12-15 — 27개국 100% 언어 전환
       · i18n27.js 사전(LLANO18)이 화면의 모든 한국어를 바꿉니다.
       · 사전에 없는 동적 문구는 t1() 로 직접 번역합니다.
       ══════════════════════════════════════════════════════════ */
    var L18 = window.LLANO18 || null;
    function curLang() { return (L18 && L18.lang) || 'ko'; }
    var aiTrCache = {};
    function translateAiThread(code) {
      var target = code || curLang();
      var bubbles = Array.prototype.slice.call(document.querySelectorAll('#thread .msg:not(.me) .bubble[data-orig]'));
      if (!bubbles.length) return;
      if (target === 'ko') {
        bubbles.forEach(function (b) {
          var orig = b.getAttribute('data-orig');
          if (orig) { b.removeAttribute('data-tr-text'); b.innerHTML = fmt(orig); }
        });
        return;
      }
      var need = [];
      bubbles.forEach(function (b) {
        var orig = b.getAttribute('data-orig') || '';
        if (!orig) return;
        var ck = target + '::' + orig;
        if (aiTrCache[ck]) {
          b.setAttribute('data-tr-text', aiTrCache[ck]);
          b.innerHTML = fmt(aiTrCache[ck]);
        } else {
          need.push({ b: b, orig: orig, ck: ck });
        }
      });
      if (!need.length) return;
      var uniq = [];
      need.forEach(function (it) { if (uniq.indexOf(it.orig) < 0) uniq.push(it.orig); });
      fetch(API + '/ai/tr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: target, texts: uniq.slice(0, 20) })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok || !Array.isArray(d.translations)) return;
        var map = {};
        uniq.slice(0, 20).forEach(function (s, i) { if (d.translations[i]) map[s] = d.translations[i]; });
        need.forEach(function (it) {
          var tr = map[it.orig];
          if (tr) {
            aiTrCache[it.ck] = tr;
            it.b.setAttribute('data-tr-text', tr);
            it.b.innerHTML = fmt(tr);
          }
        });
      }).catch(function () {});
    }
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
      var _lcc = locManual() ? (locManualCC(code) || '') : '';
      if ($('#langToggle')) {
        /* 2026-12-17 — 지금 쓰는 언어만 간단히 (🌐 한국어 ▾). 접속 국가·자동 선택은 앱이 알아서 합니다. */
        $('#langToggle').textContent = '🌐 ' + info.name + ' ▼';
      }
      try { var _selC = $('#locCountry'); if (_selC) _selC.value = _lcc; } catch (e) {}
      $$('#langBar button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-lang') === code); });

      /* 상단 부제 — 개인 이름은 사용자가 저장한 경우에만 */
      if ($('#topSub')) $('#topSub').textContent = (S.profile && S.profile.nick ? S.profile.nick + ' · ' : '') + t1('24시간 토탈 AI SNS');
      /* 화상 버튼은 인라인 SVG 아이콘 — textContent 로 덮으면 아이콘이 사라집니다(제목만 갱신) */
      if ($('#btnTopCall')) { $('#btnTopCall').title = t1('📹 화상 통화 (영상·음성 SNS)'); }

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
      /* 💬 저장된 대화 헤더 — 27개국 언어 (2026-12-15) */
      try {
        var chapHd = document.querySelector('#chapBox .chap-hd > span');
        if (chapHd) chapHd.textContent = t1('💬 저장된 대화');
      } catch (e) {}
      /* AI 비서 기존/현재 답변 말풍선도 선택한 언어로 즉시 번역 */
      try { translateAiThread(code); } catch (e) {}
      /* 첫 화면 다시 그리기 */
      try { if (!S.thread.length) renderThread(); } catch (e) {}
      try { if (typeof renderSns === 'function') renderSns(); } catch (e) {}
      try { if (typeof renderQuickbar === 'function') renderQuickbar(); } catch (e) {}
      try { instIconSync(); } catch (e) {}
      try { if (typeof interpApplyLang === 'function') interpApplyLang(); } catch (e) {}

      try { if (typeof applyThemeAll === 'function') applyThemeAll(); } catch (e) {}
      /* 남은 한국어(사전에 없는 것)를 화면 전체에서 한 번 더 훑습니다 */
      try { if (L18) L18.apply(document.body); } catch (e) {}

      /* 🧹 2026-12-22 대표님 지시 — 언어를 바꾸거나 화면에 다시 들어올 때 검색창·입력창은 늘 빈칸
         (안내문구·이전 검색어·입력값이 남지 않게) */
      try { clearChatSearchInputs(); } catch (eClr0) { }
      document.title = '라노 (LLANO) · ' + info.label;
    }
    /* 🧹 2026-12-22 — 검색창·채팅 입력창을 깨끗한 빈칸으로 (placeholder 는 HTML에서 이미 0건) */
    function clearChatSearchInputs() {
      try {
        ['#input', '#snsInput', '#snsTopSearch', '#snsFriendSearch', '#railSearch', '#custSearch', '#interpInput', '#lkSearchInput'].forEach(function (s) {
          var i0 = $(s); if (i0 && i0.value) i0.value = '';
        });
        lkRoomsQ = ''; CL_Q = '';
      } catch (e) { }
    }
    if ($('#langToggle') && $('#langBar')) {
      $('#langToggle').addEventListener('click', function () {
        var open = $('#langBar').hidden;
        $('#langBar').hidden = !open;
        $('#langToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    $$('#langBar button').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-lang');
        if (code === 'auto') {
          /* 🌍 자동 — 언어는 브라우저 언어, 기준 나라는 서버가 접속 국가(cf.country)로 판단 */
          locSetCC('', false);
          applyLang(locAutoLang());
        } else {
          /* 🌍 직접 고른 언어 = 그 나라를 1순위로 (한국에서 프랑스어를 고르면 프랑스 현지 자료) */
          locSetManual(code, true);
          applyLang(code);
        }
        if ($('#langBar')) $('#langBar').hidden = true;
        if ($('#langToggle')) $('#langToggle').setAttribute('aria-expanded', 'false');
        toast(t1('Language: ') + b.textContent);
      });
    });

    /* 🌍 기준 국가 선택기 — 언어는 그대로 두고 나라만 바꿉니다(한국어로 프랑스 현지 정보 확인). */
    (function initLocCountry() {
      var sel = $('#locCountry'); if (!sel) return;
      var order = ['KR', 'US', 'JP', 'CN', 'TW', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'PL', 'SE', 'CH', 'AT', 'PT',
        'MY', 'TH', 'ID', 'VN', 'PH', 'KH', 'MN', 'KZ', 'RU', 'TR', 'SA', 'IN', 'BD', 'PK', 'UZ', 'BR', 'CA', 'AU'];
      var seen = {};
      var opts = ['<option value="">🌍 Auto (접속 국가)</option>'];
      order.forEach(function (cc) {
        if (seen[cc]) return; seen[cc] = 1;
        var nm = CC_NAME_KO[cc] || cc;
        opts.push('<option value="' + cc + '">' + ccFlag(cc) + ' ' + nm + ' (' + cc + ')</option>');
      });
      sel.innerHTML = opts.join('');
      try { sel.value = locManual() ? (locManualCC(curLang()) || '') : ''; } catch (e) {}
      sel.addEventListener('change', function () {
        var cc = sel.value || '';
        if (cc) { locSetCC(cc); toast('🌍 기준 국가: ' + ccFlag(cc) + ' ' + (CC_NAME_KO[cc] || cc)); }
        else { locSetCC('', false); toast('🌍 자동 — 접속 국가 기준'); }
        applyLang(curLang());
      });
    })();

    try {
      var tp = new URLSearchParams(location.search).get('tools');
      if (tp) {
        var arr = tp.split(',');
        ALL_TOOLS.forEach(function (t) { enabledMap[t.id] = arr.indexOf(t.id) >= 0; });
        saveTools();
      }
    } catch (e) {}

    applyToolVisibility();
    var savedLang = '';
    try { savedLang = localStorage.getItem(DH_LS_LANG) || ''; } catch (e) { savedLang = ''; }
    if (!savedLang) savedLang = locAutoLang();   /* 첫 접속 — 브라우저 언어, 기준 나라는 접속 국가 */
    applyLang(savedLang);

    /* 🔄 창 변환 탭 (AI 비서 ↔ SNS 톡 ↔ 화상·전화) & 가입 회원 자동 노출·1초 톡 */
    var SNS_LS = 'llano.sns.rooms.v1';
    var FRIENDS_LS = 'llano.sns.friends.v1';
    var MEMBERS_LS = 'llano.sns.members.v1';
    /* 2026-12-16 — 🗑 친구 삭제 기록(이 기기) — 서버 공개 회원 목록이 다시 합쳐져도 지운 친구가 되살아나지 않게 합니다.
       사용자가 직접 [＋ 친구 추가]로 다시 넣으면 그 기록을 지웁니다. */
    var REMOVED_LS = 'llano.sns.removed.v1';
    var snsRemoved = (function () {
      try {
        var rv = JSON.parse(localStorage.getItem(REMOVED_LS) || '[]');
        return Array.isArray(rv) ? rv.filter(function (x) { return typeof x === 'string' && x; }) : [];
      } catch (e) { return []; }
    })();
    function snsRemovedSave() { try { localStorage.setItem(REMOVED_LS, JSON.stringify(snsRemoved.slice(-500))); } catch (e) { } }
    function snsRemovedKeys(m) {
      var keys = [];
      if (!m) return keys;
      if (m.id) keys.push(String(m.id));
      var ph = '';
      try { ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, ''); } catch (e) { ph = ''; }
      if (ph) keys.push('ph:' + ph);
      if (m.id && String(m.id).indexOf('me-') === 0 && m.name) keys.push('self:' + m.name);
      return keys;
    }
    function snsIsRemoved(m) {
      if (!m) return false;
      var keys = snsRemovedKeys(m);
      for (var i = 0; i < keys.length; i++) if (snsRemoved.indexOf(keys[i]) >= 0) return true;
      return false;
    }
    function snsMarkRemoved(m) {
      snsRemovedKeys(m).forEach(function (k) { if (snsRemoved.indexOf(k) < 0) snsRemoved.push(k); });
      snsRemovedSave();
    }
    function snsUnmarkRemoved(m) {
      var keys = snsRemovedKeys(m);
      var before = snsRemoved.length;
      snsRemoved = snsRemoved.filter(function (k) { return keys.indexOf(k) < 0; });
      if (snsRemoved.length !== before) snsRemovedSave();
    }
    function snsMembersSave() { try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { } }
    /* 2026-12-16 — 가상·샘플 명단은 전부 삭제(사용자 지시 #76459).
       앱을 받은 사람이 직접 등록한 이름·전화번호만 친구 목록에 남습니다. */
    var DEFAULT_MEMBERS = [];
    /* 예전 버전이 기기에 심어 둔 가상 명단 — 첫 로드 때 한 번만 조용히 지웁니다 (실제 친구는 건드리지 않음) */
    var LEGACY_FAKE_IDS = { 'm-dongho': 1, 'm-atomy-us': 1, 'm-atomy-jp': 1, 'm-myeongun': 1, 'm-llano': 1, 'm-market': 1 };
    var LEGACY_FAKE_NAMES = { 'llano hq': 1, 'jessica (us)': 1, 'kenji (tokyo)': 1, 'myeongun master ai': 1, 'llano realty team': 1, 'llano market manager': 1 };
    function isLegacyFakeMember(m) {
      if (!m) return true;
      var id = String(m.id || '');
      if (LEGACY_FAKE_IDS[id]) return true;
      var nm = String(m.name || '').trim().toLowerCase();
      if (LEGACY_FAKE_NAMES[nm]) return true;
      /* 전화번호가 없고 이름만 있는 예전 샘플(방금 가입 ✨ 자기 자신은 남깁니다) */
      if (!String(m.phone || '').replace(/[^0-9]/g, '') && LEGACY_FAKE_NAMES[nm]) return true;
      return false;
    }
    var snsMembers = DEFAULT_MEMBERS.slice();
    try {
      var mb = JSON.parse(localStorage.getItem(MEMBERS_LS) || 'null');
      if (Array.isArray(mb) && mb.length) {
        var mbKept = mb.filter(function (m) { return !snsIsRemoved(m); });
        snsMembers = mbKept;
        if (mbKept.length !== mb.length) { try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (eP0) { } }
      }
    } catch (e) {}
    /* 🧹 가상 명단 청소 — 한 번만 (버전 표시를 남겨 반복 청소하지 않음) */
    (function purgeFakeMembers() {
      try {
        var MARK = 'llano.sns.purgefake.v1';
        var kept = snsMembers.filter(function (m) { return !isLegacyFakeMember(m); });
        if (kept.length !== snsMembers.length) {
          snsMembers = kept;
          try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e1) { }
          try { localStorage.setItem(MARK, String(Date.now())); } catch (e2) { }
        }
      } catch (e0) { }
    })();
    function syncMyMember() {
      var myName = (S.profile && S.profile.nick) ? S.profile.nick : '';
      if (!myName) return;
      if (snsRemoved.indexOf('self:' + myName) >= 0) return;
      var exists = snsMembers.some(function (m) { return m.name === myName; });
      if (!exists) {
        snsMembers.unshift({ id: 'me-' + Date.now(), name: myName, flag: '✨', role: '방금 가입', online: true });
        try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) {}
      }
    }
    /* 1:1 방을 (없으면 만들어서) 준비만 합니다 — 화면 이동은 하지 않음 */
    function ensureDmRoom(member) {
      var rid = 'dm-' + member.id;
      var r = snsRooms.find(function (x) { return x.id === rid; });
      if (!r) {
        r = {
          id: rid,
          title: (member.flag || '👤') + ' ' + member.name,
          sub: member.role + ' · 자동 연결된 1:1 톡방',
          msgs: [{ who: member.name, me: false, text: '안녕하세요! ' + member.name + '입니다. 초대 없이 바로 대화하고 📹 통화도 할 수 있어요.', at: '방금' }]
        };
        snsRooms.unshift(r);
        try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) {}
        sharePost('/ai/sns/rooms', { action: 'create', id: rid, title: r.title, sub: r.sub, owner: member.name });
      }
      return rid;
    }
    function openMemberDm(member, wantFocus) {
      var rid = ensureDmRoom(member);
      activeRoomId = rid;
      /* 2026-12-16 — 친구를 한 번 누르면 곧바로 1:1 대화창이 열리고 입력창이 뜹니다 */
      snsChatOpen = true;
      try { if (window.LLANO_TAPIN) window.LLANO_TAPIN.closeAll(); } catch (eTI1) { }
      renderSns();
      shareRoomSwitch();
      /* 2026-12-19 (v176-tapinput) — 친구를 눌러 대화창에 들어가자마자 입력칸에 자동 포커스(폰 키보드가 화면을 가림) 삭제. 입력칸은 눌렀을 때만 열립니다. */
    }
    function renderMembersBar() {
      syncMyMember();
      var cnt = $('#snsMCount');
      /* 상단에는 깔끔하게 친구 수만 표시 (목록은 👥 친구·전화번호부 창에서) */
      if (cnt) cnt.textContent = t1('👥 {n}명', { n: snsMembers.length });
      renderFriendList();
    }

    /* 👥 친구 — 카톡 친구 목록처럼 이름·번호를 넉넉히, 오른쪽은 [💬 톡][📞 전화] 2버튼만 */
    /* ══════════════════════════════════════════════════════════════════════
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
      var hasCt = false; try { hasCt = !!(navigator.contacts && navigator.contacts.select); } catch (eCt) { }
      if (tb) tb.hidden = !!snsSelMode || !hasCt;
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

    /* 👤 2026-12-19 (v177-toponly) — SNS 톡 → 친구 목록 맨 위 「내 프로필」 줄
       · 내 얼굴 사진(미설정 시 이니셜 → 없으면 기본 👤)과 이름을 보여 주고, 누르면 내 정보 창
       · 친구 검색 중(q)이나 선택 모드에서는 숨깁니다 */
    function snsMeProfileRow() {
      var nm = myProfileName();
      var avUrl = myAvatarUrl();
      var ini = nm ? nm.slice(0, 1).toUpperCase() : '';
      var meRow = el('button', 'fl-row fl-row-me');
      meRow.type = 'button';
      meRow.id = 'snsMeRow';
      meRow.setAttribute('aria-label', t1('내 프로필') + ' — ' + t1('프로필 사진·이름 바꾸기'));
      meRow.innerHTML =
        '<span class="fl-ava' + (avUrl ? ' has-img' : '') + '" id="snsMyProfAva" aria-hidden="true">' +
          (avUrl ? avaSlotHtml(avUrl, '') : (ini ? '<b class="pf-ini">' + esc(ini) + '</b>' : '👤')) + '</span>' +
        '<span class="fl-txt"><b>' + esc(t1('내 프로필')) + '</b><em id="snsMyProfName">' + esc(nm || t1('이름·사진을 설정해 보세요')) + '</em></span>' +
        '<span class="fl-me-tag">' + esc(t1('내 정보')) + '</span>';
      meRow.addEventListener('click', function () { try { openProfile(false); } catch (e0) { } });
      return meRow;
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
        if (!snsSelMode && !q) box.appendChild(snsMeProfileRow());
      if(!snsSelMode && window.LlanoTransfer && window.LlanoTransfer.rows(box,'people',q))return;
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
      if (!snsSelMode && !q) box.appendChild(snsMeProfileRow());
      if(!snsSelMode && window.LlanoTransfer) window.LlanoTransfer.rows(box,'people',q);
      rows.forEach(function (m) {
        var key = String(m.id);
        var picked = snsSelMode && !!snsSelIds[key];
        var row = el('div', 'fl-row' + (snsChatOpen && activeRoomId === 'dm-' + m.id ? ' on' : '') +
          (snsSelMode ? ' sel' : '') + (picked ? ' picked' : ''));
        row.setAttribute('data-fid', key);
        var phRaw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, '');
        var status = phRaw ? phFmt(phRaw) : (m.role || (m.online ? t1('온라인') : ''));
        var avUrlRow = snsAvatarOf(m);
        var whoHtml =
          '<span class="fl-ava' + (avUrlRow ? ' has-img' : '') + '" aria-hidden="true">' + avaSlotHtml(avUrlRow, m.flag || '👤') + '</span>' +
          '<span class="fl-txt"><b>' + esc(m.name || t1('친구')) + '</b><em' + (phRaw ? ' class="fl-tel" title="' + esc(t1('눌러서 전화 걸기')) + '"' : '') + '>' + esc(status) + '</em></span>';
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
          who.addEventListener('click', function (ev) {
            if (snsLpBlocked()) return;
            /* 2026-12-17 (#77324) — 이름 아래 번호를 누르면 카톡처럼 바로 3색 전화 창 */
            var tg = ev.target;
            if (phRaw && tg && tg.className && String(tg.className).indexOf('fl-tel') >= 0) { snsCallNow(m); return; }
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
          call.title = (m.name || '') + ' · ' + t1('눌러서 바로 전화 걸기');
          call.setAttribute('aria-label', (m.name || t1('친구')) + ' ' + t1('바로 전화 걸기'));
          /* 화상·일반전화는 전화 버튼의 방법 고르기 시트에서 바로 (이름 줄을 잡아먹지 않게) */
          call.addEventListener('click', function (ev) { ev.stopPropagation(); if (snsLpBlocked()) return; snsCallNow(m); });
          /* 2026-12-17 (#77324) — 겹치던 📱 전화번호 버튼을 없애고 통일된 [📞 전화] 버튼 하나만
             (번호는 이름 아래 부제로만 — 번호를 눌러도 같은 3색 전화 창이 바로 뜹니다) */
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

    /* ══════════════════════════════════════════════════════════════════════
       🖼️ 2026-12-17 (#77288 · #77311) — 얼굴(프로필) 사진
         · 파일을 고르면 Canvas 로 정사각형 180×180 JPEG(≈15KB 이하)로 줄여 저장
         · 친구별: m.favAva (내 기기 + 내 계정 friends[].avatar 로 동기화, action 'friendavatar')
         · 내 사진: S.profile.avatar · ACCT.avatar (회원 목록 avatar — action 'avatar' / join)
         · 표시 우선순위: 내가 정한 친구 사진(favAva) → 그 사람이 올린 사진(m.avatar) → 이모지
       ══════════════════════════════════════════════════════════════════════ */
    var AVA_SIZE = 180, AVA_Q = 0.8, AVA_MAX = 17000;   /* dataURL 글자 수 상한(≈12.7KB) */
    var avPick = null;        /* 지금 사진을 고를 대상 { kind:'friend'|'my'|'add', target:m } */
    var avPendingAdd = '';    /* ＋ 친구 추가 시트에서 고른 사진 — 추가 완료 때 새 친구에게 붙임 */

    function avaShrinkDataUrl(file) {
      return new Promise(function (resolve, reject) {
        if (!file) { reject(new Error('NO_FILE')); return; }
        var type = String(file.type || '');
        if (type && type.indexOf('image/') !== 0) { reject(new Error('NOT_IMAGE')); return; }
        if (file.size > 25 * 1024 * 1024) { reject(new Error('TOO_BIG')); return; }
        var fr = new FileReader();
        fr.onerror = function () { reject(new Error('READ_FAIL')); };
        fr.onload = function () {
          var img = new Image();
          img.onerror = function () { reject(new Error('DECODE_FAIL')); };
          img.onload = function () {
            try {
              var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
              if (!w || !h) { reject(new Error('EMPTY_IMG')); return; }
              var side = Math.min(w, h);
              var sx = (w - side) / 2, sy = (h - side) / 2;
              var c = document.createElement('canvas');
              function drawAt(sz, q) {
                c.width = sz; c.height = sz;
                var ctx = c.getContext('2d');
                try { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; } catch (eQ) { }
                ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, sz, sz);
                ctx.drawImage(img, sx, sy, side, side, 0, 0, sz, sz);
                return c.toDataURL('image/jpeg', q);
              }
              var sz = AVA_SIZE, q = AVA_Q, out = drawAt(sz, q);
              var qs = [0.72, 0.64, 0.56, 0.48];
              for (var qi = 0; out.length > AVA_MAX && qi < qs.length; qi++) out = drawAt(sz, qs[qi]);
              while (out.length > AVA_MAX && sz > 96) { sz -= 24; out = drawAt(sz, 0.68); }
              if (out.length > 35000) { reject(new Error('TOO_BIG')); return; }
              resolve(out);
            } catch (eD) { reject(eD); }
          };
          img.src = String(fr.result || '');
        };
        fr.readAsDataURL(file);
      });
    }
    function avaPickStart(kind, target) {
      avPick = { kind: kind, target: target || null };
      var inp = $('#avaFile');
      if (!inp) { toast(t1('사진 선택을 열 수 없습니다')); return; }
      try { inp.value = ''; } catch (e0) { }
      try { inp.click(); } catch (e1) { avPick = null; }
    }
    function avaFileChosen() {
      var inp = $('#avaFile');
      var f = inp && inp.files && inp.files[0];
      var job = avPick; avPick = null;
      if (job) job = { kind: job.kind, target: job.target };
      if (inp) { try { inp.value = ''; } catch (e0) { } }
      if (!f || !job) return;
      toast('🖼️ ' + t1('얼굴 사진을 맞추는 중…'));
      avaShrinkDataUrl(f).then(function (url) {
        if (job.kind === 'my') { setMyAvatar(url); }
        else if (job.kind === 'add') { avPendingAdd = url; avaPaintAddPreview(); toast('🖼️ ' + t1('얼굴 사진을 넣었습니다')); }
        else if (job.kind === 'friend' && job.target) {
          snsFriendAvatarSet(job.target, url);
          try { frEditPaintWho(); } catch (eFP) { }
        }
      }).catch(function (err) {
        var m = String((err && err.message) || '');
        toast(m === 'NOT_IMAGE' ? t1('사진 파일(이미지)만 넣을 수 있습니다') : t1('사진을 읽지 못했습니다 — 다른 사진으로 해 주세요'));
      });
    }
    function myAvatarUrl() {
      try { return (S && S.profile && S.profile.avatar) || (ACCT && ACCT.avatar) || ''; } catch (e) { return ''; }
    }
    /* 🖼️ 2026-12-19 (v177-toponly) — 내 이름(호칭 → 계정 이름) */
    function myProfileName() {
      try { return String((S && S.profile && S.profile.nick) || (ACCT && ACCT.name) || '').trim(); } catch (e) { return ''; }
    }
    /* 👤 2026-12-19 (v177-toponly) — ☰ 서랍 맨 위 「내 정보」 · SNS 친구 목록 맨 위 「내 프로필」 줄의
       얼굴 사진(미설정 시 이니셜 → 없으면 기본 👤)과 이름을 최신 상태로 칠합니다. */
    function paintMyProfileRows() {
      var url = myAvatarUrl();
      var nm = myProfileName();
      var ini = nm ? nm.slice(0, 1).toUpperCase() : '';
      ['#railMeAva', '#snsMyProfAva'].forEach(function (sel) {
        var n = $(sel); if (!n) return;
        n.classList.toggle('has-img', !!url);
        n.innerHTML = url ? avaSlotHtml(url, '') : (ini ? '<b class="pf-ini">' + esc(ini) + '</b>' : '👤');
      });
      var sub = $('#railMeSub');
      if (sub) sub.textContent = nm ? (nm + ' 님') : t1('프로필 사진 · 이름 설정');
      var nmEl = $('#snsMyProfName');
      if (nmEl) nmEl.textContent = nm || t1('이름·사진을 설정해 보세요');
    }
    try { window.LLANO_MYPROFILE = { paint: paintMyProfileRows }; } catch (eMPX) { }
    /* 아바타 칸 안쪽 — 사진이 있으면 <img>, 없으면 기존 이모지 */
    function avaSlotHtml(url, fallback) {
      if (url) return '<img class="ava-img" src="' + esc(url) + '" alt="" loading="lazy" decoding="async">';
      return esc(fallback || '👤');
    }
    /* 이 친구의 얼굴 — ① 내가 정한 사진 ② 그 사람이 올린 사진 ③ 내가 나면 내 사진 */
    function snsAvatarOf(m) {
      if (!m) return '';
      if (m.favAva) return m.favAva;
      if (m.avatar) return m.avatar;
      try {
        var myAva = myAvatarUrl();
        if (myAva) {
          if (ACCT && ACCT.id && String(m.id) === String(ACCT.id)) return myAva;
          if (S && S.profile && S.profile.nick && m.name === S.profile.nick) return myAva;
          if (ACCT && ACCT.name && m.name && m.name === ACCT.name) return myAva;
        }
      } catch (e) { }
      return '';
    }
    function snsMemberByName(who) {
      var nm = String(who || '').trim();
      if (!nm) return null;
      var list = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].name || '').trim() === nm) return list[i];
      }
      return null;
    }
    function snsFriendAvatarSet(m, url) {
      if (!m || !m.id) return;
      m.favAva = url || '';
      try { snsMembersSave(); } catch (e0) { }
      if (ACCT && Array.isArray(ACCT.friends)) {
        ACCT.friends.forEach(function (f) {
          if (f && String(f.id) === String(m.id)) { if (url) f.avatar = url; else f.avatar = ''; }
        });
        try { acctSave(); } catch (e1) { }
      }
      try { renderMembersBar(); } catch (e2) { }
      try { renderSns(); } catch (e3) { }
      if (ACCT && ACCT.id && m.id && String(m.id).indexOf('loc-') !== 0 && String(m.id).indexOf('me-') !== 0) {
        try { sharePost('/ai/sns/members', { action: 'friendavatar', id: ACCT.id, friendId: m.id, avatar: url || '' }).catch(function () { }); } catch (e4) { }
      }
      toast(url ? '🖼️ ' + (m.name || '') + ' ' + t1('얼굴 사진을 저장했습니다') : '🖼️ ' + (m.name || '') + ' ' + t1('얼굴 사진을 지웠습니다'));
    }
    function paintMyAvatarUi() {
      var url = myAvatarUrl();
      ['#myAvaImg', '#snsMyAvaImg'].forEach(function (sel) {
        var n = $(sel); if (!n) return;
        n.classList.toggle('has-img', !!url);
        n.innerHTML = avaSlotHtml(url, '👤');
      });
      ['#profAvaDel', '#snsMyAvaDel'].forEach(function (sel) { var n = $(sel); if (n) n.hidden = !url; });
      ['#profAvaBtn', '#snsMyAvaBtn'].forEach(function (sel) { var n = $(sel); if (n) n.textContent = '📷 ' + t1(url ? '얼굴 사진 바꾸기' : '얼굴 사진 넣기'); });
      try { paintMyProfileRows(); } catch (ePM0) { }
    }
    function setMyAvatar(url) {
      url = url || '';
      try { S.profile.avatar = url; save(LS.profile, S.profile); } catch (e0) { }
      if (ACCT) { ACCT.avatar = url; try { acctSave(); } catch (e1) { } }
      try {
        snsMembers.forEach(function (m) {
          if (!m) return;
          if ((ACCT && ACCT.id && String(m.id) === String(ACCT.id)) || (S.profile && m.name && m.name === (S.profile.nick || ''))) m.avatar = url;
        });
        snsMembersSave();
      } catch (e2) { }
      try { paintMyAvatarUi(); } catch (e3) { }
      try { renderMembersBar(); } catch (e4) { }
      try { renderSns(); } catch (e5) { }
      if (ACCT && ACCT.id) {
        try {
          sharePost('/ai/sns/members', { action: 'avatar', id: ACCT.id, avatar: url }).then(function (j) {
            if (j && j.ok && j.members) { shareMergeMembers(j.members); try { renderMembersBar(); renderSns(); } catch (e6) { } }
          }).catch(function () { });
        } catch (e7) { }
      }
      toast(url ? '🖼️ ' + t1('내 얼굴 사진을 저장했습니다') : '🖼️ ' + t1('내 얼굴 사진을 지웠습니다'));
    }
    function avaPaintAddPreview() {
      var box = $('#addAvaImg'); if (!box) return;
      box.classList.toggle('has-img', !!avPendingAdd);
      box.innerHTML = avaSlotHtml(avPendingAdd, '👤');
      var d = $('#snsFriendAvaDel'); if (d) d.hidden = !avPendingAdd;
      var b = $('#snsFriendAvaBtn'); if (b) b.textContent = '📷 ' + t1(avPendingAdd ? '얼굴 사진 바꾸기' : '얼굴 사진 넣기');
    }
    function snsApplyPendingAddAva(mem) {
      if (!avPendingAdd || !mem) return;
      try {
        mem.favAva = avPendingAdd;
        snsMembersSave();
        if (ACCT && Array.isArray(ACCT.friends)) {
          ACCT.friends.forEach(function (x) { if (x && String(x.id) === String(mem.id)) x.avatar = avPendingAdd; });
          acctSave();
        }
        if (ACCT && ACCT.id && mem.id && String(mem.id).indexOf('loc-') !== 0 && String(mem.id).indexOf('me-') !== 0) {
          sharePost('/ai/sns/members', { action: 'friendavatar', id: ACCT.id, friendId: mem.id, avatar: avPendingAdd }).catch(function () { });
        }
      } catch (e) { }
      avPendingAdd = '';
      avaPaintAddPreview();
    }
    try {
      window.LLANO_AVATAR = { paintMine: paintMyAvatarUi, of: snsAvatarOf, pick: avaPickStart, setMine: setMyAvatar };
    } catch (eAVX) { }

    /* ══════════════════════════════════════════════════════════════════════
       ✏️🗑️ 2026-12-16 — 친구(전화번호) 추가 · 수정 · 삭제
         · 수정: [⋯] 또는 전화선택 시트의 [✏️ 이름·번호 수정] → 이름·전화번호 고쳐 저장
         · 삭제: [🗑️ 연락처 삭제] → 확인 시트 → 이 기기 localStorage 즉시 제거 + 서버 unfriend
         · 지운 친구 id/번호는 삭제 기록(snsRemoved)에 남겨 서버 회원 목록이 합쳐져도 되살아나지 않음
       ══════════════════════════════════════════════════════════════════════ */
    var frEditTarget = null;

    function snsFriendPhoneInputFmt(inp) {
      try {
        var d = String(inp.value || '').replace(/[^0-9]/g, '').slice(0, 11);
        inp.value = d.length > 7 ? (d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4))
          : (d.length > 3 ? (d.slice(0, 3) + '-' + d.slice(3)) : d);
      } catch (e) { }
    }

    function openFriendEditSheet(m) {
      if (!m) return;
      frEditTarget = m;
      var sh = $('#sheetFriendEdit');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetFriendEdit'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.setAttribute('aria-label', t1('친구 이름·전화번호 수정'));
        sh.innerHTML = '<div class="sheet-card" style="max-width:min(400px,100%)">' +
          '<h2>✏️ ' + esc(t1('친구 이름·번호 수정')) + '</h2>' +
          '<p class="sheet-sub">' + esc(t1('이름과 전화번호를 바로 고쳐 저장할 수 있습니다.')) + '</p>' +
          '<div class="fe-who" id="feWho"></div>' +
          '<div class="fe-ava-btns">' +
            '<button type="button" class="ava-pick-btn" id="frEditAvaBtn">📷 ' + esc(t1('얼굴 사진 넣기')) + '</button>' +
            '<button type="button" class="ava-pick-del" id="frEditAvaDel" hidden>' + esc(t1('사진 지우기')) + '</button>' +
          '</div>' +
          '<label class="fld"><span>' + esc(t1('친구 이름')) + '</span><input id="frEditName" placeholder="" maxlength="20" autocomplete="off"></label>' +
          '<label class="fld"><span>' + esc(t1('친구 전화번호')) + '</span><input id="frEditPhone" inputmode="numeric" placeholder="" maxlength="16" autocomplete="off"></label>' +
          '<div class="fe-btns">' +
            '<button type="button" class="fe-save" id="frEditSave">💾 ' + esc(t1('저장')) + '</button>' +
            '<button type="button" class="fe-cancel" id="frEditCancel">' + esc(t1('취소')) + '</button>' +
            '<button type="button" class="fe-del" id="frEditDel">🗑️ ' + esc(t1('삭제')) + '</button>' +
          '</div>' +
          '<p class="fe-note">' + esc(t1('저장하면 이 기기에 바로 반영되고, 가입(계정)돼 있으면 서버에도 함께 저장됩니다.')) + '</p>' +
          '</div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
        $('#frEditCancel').addEventListener('click', function () { sh.hidden = true; frEditTarget = null; });
        $('#frEditSave').addEventListener('click', function () { snsFriendSaveEdit(); });
        $('#frEditDel').addEventListener('click', function () {
          var t = frEditTarget;
          sh.hidden = true;
          if (t) openFriendDeleteConfirm(t);
        });
        $('#frEditPhone').addEventListener('input', function () { snsFriendPhoneInputFmt(this); });
        $('#frEditAvaBtn').addEventListener('click', function () { if (frEditTarget) avaPickStart('friend', frEditTarget); });
        $('#frEditAvaDel').addEventListener('click', function () {
          if (!frEditTarget) return;
          snsFriendAvatarSet(frEditTarget, '');
          try { frEditPaintWho(); } catch (e0) { }
        });
        ['#frEditName', '#frEditPhone'].forEach(function (sel) {
          var inp = $(sel);
          if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); snsFriendSaveEdit(); } });
        });
      }
      var raw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      frEditPaintWho();
      if ($('#frEditName')) $('#frEditName').value = m.name || '';
      if ($('#frEditPhone')) $('#frEditPhone').value = raw ? phFmt(raw) : '';
      sh.hidden = false;
      try { if (L18) L18.apply(sh); } catch (e) { }
      /* 2026-12-19 (v176-tapinput) — 친구 수정 창 자동 포커스 삭제 */
    }

    function frEditPaintWho() {
      var m = frEditTarget; if (!m) return;
      var raw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      var av = snsAvatarOf(m);
      if ($('#feWho')) {
        $('#feWho').innerHTML =
          '<span class="fe-ava' + (av ? ' has-img' : '') + '" aria-hidden="true">' + avaSlotHtml(av, m.flag || '👤') + '</span>' +
          '<span class="fe-who-txt"><b>' + esc(m.name || t1('친구')) + '</b>' + (raw ? '<i>' + esc(phFmt(raw)) + '</i>' : '') + '</span>';
      }
      var b = $('#frEditAvaBtn'); if (b) b.textContent = '📷 ' + t1(av ? '얼굴 사진 바꾸기' : '얼굴 사진 넣기');
      var d = $('#frEditAvaDel'); if (d) d.hidden = !av;
    }

    function snsFriendSaveEdit() {
      var m = frEditTarget;
      if (!m) return;
      var nm = String(($('#frEditName') && $('#frEditName').value) || '').trim();
      var raw = String(($('#frEditPhone') && $('#frEditPhone').value) || '').trim();
      var ph = raw ? phNorm(raw) : '';
      if (!nm) { toast(t1('친구 이름을 넣어 주세요')); try { $('#frEditName').focus(); } catch (e) { } return; }
      if (raw && !ph) { toast(t1('전화번호를 010-0000-0000 형식으로 넣어 주세요')); try { $('#frEditPhone').focus(); } catch (e) { } return; }
      if (ph && snsMembers.some(function (x) { return x !== m && x.id !== m.id && phNorm(x.phone || '') === ph; })) {
        toast(t1('이미 친구로 등록된 전화번호입니다'));
        return;
      }
      var oldName = m.name || '';
      var oldPhone = m.phone || '';
      m.name = nm;
      m.phone = ph;
      snsMembersSave();
      if (ACCT && Array.isArray(ACCT.friends)) {
        ACCT.friends.forEach(function (f) {
          if (f && f.id === m.id) { f.name = nm; f.phone = ph ? phFmt(ph) : ''; f.phoneFull = ph; }
        });
        acctSave();
      }
      /* 1:1 톡방 제목도 새 이름으로 */
      try {
        snsRooms.forEach(function (r) {
          if (r && r.id === ('dm-' + m.id)) r.title = (m.flag || '👤') + ' ' + nm;
        });
        saveSns();
      } catch (eS) { }
      try { renderMembersBar(); renderSns(); } catch (eR) { }
      try { acctPaint(); } catch (eA) { }
      var sh = $('#sheetFriendEdit'); if (sh) sh.hidden = true;
      frEditTarget = null;
      toast('✏️ ' + nm + ' · ' + (ph ? phFmt(ph) : t1('번호 없음')) + ' ' + t1('으로 수정했습니다'));
      /* 서버에도 저장 — 서버가 안 닿아도 이 기기에는 이미 저장됨 */
      if (ACCT && ACCT.id && m.id && String(m.id).indexOf('loc-') !== 0 && String(m.id).indexOf('me-') !== 0) {
        sharePost('/ai/sns/members', { action: 'friendupd', id: ACCT.id, friendId: m.id, name: nm, phone: ph }).then(function (j) {
          if (j && j.ok) {
            if (j.friends) { ACCT.friends = j.friends; acctSave(); }
            if (j.members) shareMergeMembers(j.members);
            try { renderMembersBar(); } catch (eR2) { }
          }
        });
      }
    }

    function openFriendDeleteConfirm(m) {
      if (!m) return;
      var sh = $('#sheetFriendDel');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetFriendDel'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.setAttribute('aria-label', t1('연락처 삭제 확인'));
        sh.innerHTML = '<div class="sheet-card" style="max-width:min(400px,100%)">' +
          '<h2>🗑️ ' + esc(t1('연락처 삭제')) + '</h2>' +
          '<p class="sheet-sub">' + esc(t1('이 친구를 연락처에서 삭제할까요?')) + '</p>' +
          '<div class="fd-who" id="fdWho"></div>' +
          '<p class="fd-note">' + esc(t1('삭제하면 친구 목록에서 바로 사라지고 새로고침해도 돌아오지 않습니다. 1:1 대화 기록은 그대로 남습니다.')) + '</p>' +
          '<div class="sheet-btns">' +
            '<button type="button" class="ghost" id="friendDelCancel">' + esc(t1('취소')) + '</button>' +
            '<button type="button" class="danger" id="friendDelOk">🗑️ ' + esc(t1('삭제')) + '</button>' +
          '</div>' +
          '</div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) { sh.hidden = true; frDelTarget = null; } });
        $('#friendDelCancel').addEventListener('click', function () { sh.hidden = true; frDelTarget = null; });
        $('#friendDelOk').addEventListener('click', function () {
          var t = frDelTarget;
          sh.hidden = true;
          frDelTarget = null;
          if (t) snsFriendDelete(t);
        });
      }
      frDelTarget = m;
      var raw = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      if ($('#fdWho')) $('#fdWho').innerHTML = '<span aria-hidden="true">' + esc(m.flag || '👤') + '</span><span><b>' + esc(m.name || t1('친구')) + '</b>' + (raw ? ' · ' + esc(phFmt(raw)) : (m.phone ? ' · ' + esc(String(m.phone)) : '')) + '</span>';
      sh.hidden = false;
      try { if (L18) L18.apply(sh); } catch (e) { }
    }
    var frDelTarget = null;

    function snsFriendDelete(m) {
      if (!m || !m.id) return;
      var wasId = String(m.id);
      var wasName = m.name || t1('친구');
      /* ① 이 기기에서 즉시 삭제 + 삭제 기록(되살아남 방지) */
      snsMarkRemoved(m);
      snsMembers = snsMembers.filter(function (x) { return x && x.id !== wasId; });
      snsMembersSave();
      if (ACCT && Array.isArray(ACCT.friends)) {
        ACCT.friends = ACCT.friends.filter(function (f) { return !f || f.id !== wasId; });
        acctSave();
      }
      /* 이 친구와의 1:1 방 제목만 정리(대화 기록은 남김) */
      try { renderMembersBar(); renderSns(); } catch (eR) { }
      try { acctPaint(); } catch (eA) { }
      toast('🗑 ' + wasName + ' ' + t1('님을 연락처에서 삭제했습니다'));
      /* ② 서버에서도 삭제 — 서버가 안 닿거나 오프라인이어도 이 기기 삭제는 그대로 유지 */
      if (ACCT && ACCT.id && wasId.indexOf('loc-') !== 0 && wasId.indexOf('me-') !== 0) {
        sharePost('/ai/sns/members', { action: 'unfriend', id: ACCT.id, friendId: wasId }).then(function (j) {
          if (j && j.ok) {
            if (Array.isArray(j.friends)) { ACCT.friends = j.friends; acctSave(); }
            if (j.members) shareMergeMembers(j.members);
            try { renderMembersBar(); } catch (eR2) { }
            try { acctPaint(); } catch (eA2) { }
          }
        });
      }
    }

    /* 📞 전화 버튼 — 2026-12-17 (#77155 · #77167) 카톡처럼 초단순 3색 버튼 창으로 통일
       · 친구 이름·번호 + [📞 일반전화](초록) [🎙️ 음성통화](파랑) [📹 화상통화](청록) 세 버튼만.
       · 최근 통화 기록·번호 박스·관리(수정/삭제) 버튼은 넣지 않습니다 — 수정·삭제는 친구 줄의 ⋯ 버튼에서.
       · 화상·전화 탭에서 사람을 눌렀을 때 뜨는 callPicker()의 그 3버튼 창을 목록 없이 바로 띄웁니다. */
    function snsDmMemberOfRoom(rid) {
      rid = String(rid || '');
      if (rid.indexOf('dm-') !== 0) return null;
      var mid = rid.slice(3);
      if (!mid) return null;
      var list = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].id) === mid) return list[i];
      }
      return null;
    }
    function openCallPickSheet(m) {
      if (!m) return;
      closeCallPick();
      try { callPicker('audio', 'one', m); } catch (e) { }
    }
    function closeCallPick() {
      var old = document.getElementById('callPick');
      if (old) { try { old.remove(); } catch (e) { } }
    }
    /* ☎ 2026-12-17 (#77402) — 📞 전화기 버튼은 '방법 고르기 창' 없이 곧바로 휴대폰 전화(tel:) */
    function snsMemberPhone(m) {
      if (!m) return '';
      var raw = String(m.phone || '').trim();
      if (/[*＊xX]/.test(raw)) return '';                       /* 가려진 번호는 걸지 않음 */
      var d = (typeof phNorm === 'function') ? phNorm(raw) : '';
      if (!d) d = raw.replace(/[^0-9]/g, '');
      if (d.length < 7 || d.length > 16) return '';
      return (raw.charAt(0) === '+' ? '+' : '') + d;
    }
    function snsCallNow(m) {
      if (!m) return false;
      var ph = snsMemberPhone(m);
      if (!ph) { toast(t1('번호가 없습니다 — ⋯ 에서 번호를 넣어 주세요')); return false; }
      var dig = ph.replace(/[^0-9]/g, '');
      var disp = (typeof phFmt === 'function' && dig.charAt(0) === '0') ? phFmt(dig) : dig;
      try { telDial(m.name || '', disp, ph); return true; }
      catch (e) { try { location.href = 'tel:' + ph; } catch (e2) { } return false; }
    }

    /* ══════════════════════════════════════════════════════════════════════
       📞 착신 벨 — 가입자는 앱이 켜져 있으면(AI 비서·SNS 톡 어느 화면이든)
         친구가 [📞 바로 전화]·[📹 화상]을 걸면 부드러운 벨소리 + [받기][거절] 배너
         · /ai/call/signal kind='ring' 을 'dm-<내 계정ID>' 방 사서함으로 받습니다
         · 'peek' 는 읽기만 합니다(KV 쓰기 0) — 무료 쓰기 한도를 지킵니다
       ══════════════════════════════════════════════════════════════════════ */
    var RING = { poll: null, tone: null, audio: null, timer: null, cur: null, seen: {}, hiddenAt: 0 };
    function ringPeek() {
      if (!ACCT || !ACCT.id) return;
      if (NETCALL && NETCALL.on) return;
      if (RING.cur) return;
      /* 2026-12-17 (#77510) — 화면이 가려져 있어도(다른 앱·화면 꺼짐) 벨은 와야 합니다.
         가려진 동안에는 12초에 한 번만 확인하고(통신·배터리 절약), 화면으로 돌아오면 즉시 확인합니다.
         (예전에는 가려져 있으면 아예 확인하지 않아, 상대가 앱을 켜 두었는데도 벨이 안 울렸습니다) */
      if (document.hidden) {
        var hiddenAt = Number(RING.hiddenAt || 0);
        if (Date.now() - hiddenAt < 11000) return;
        RING.hiddenAt = Date.now();
      } else RING.hiddenAt = 0;
      cnPost({ action: 'peek', room: 'dm-' + ACCT.id, me: ACCT.id }).then(function (r) {
        ((r && r.signals) || []).forEach(function (sig) {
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
        });
      }).catch(function () { });
    }
    function ringStartPoll() {
      if (RING.poll) return;
      RING.poll = setInterval(ringPeek, 6000);
      setTimeout(ringPeek, 2000);
      /* 2026-12-17 (#77510) — 앱으로 돌아오는 순간(잠금 해제·앱 전환) 바로 벨을 확인합니다.
         폰이 잠겨 있던 동안 걸려온 전화도 5분 안이면 여기서 바로 울립니다(서버 사서함 보관 5분). */
      try {
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) { RING.hiddenAt = 0; setTimeout(function () { try { ringPeek(); } catch (e) { } }, 120); }
        });
      } catch (eV0) { }
      try { window.addEventListener('focus', function () { try { ringPeek(); } catch (e) { } }); } catch (eV1) { }
    }
    /* 2026-12-16 (#76862) — 🔊 소리 / 📳 진동 / 🔇 무음 모드 연결 */
    function sndMode() { try { return (window.LLANO_SND && window.LLANO_SND.mode()) || 'sound'; } catch (e0) { return 'sound'; } }
    function ringTone(on) {
      try {
        if (!on) {
          if (RING.tone) { clearInterval(RING.tone); RING.tone = null; }
          if (RING.audio) { try { RING.audio.close(); } catch (e0) { } RING.audio = null; }
          try { if (window.LLANO_SND) window.LLANO_SND.stopVibrate(); } catch (eV0) { }
          return;
        }
        var md = sndMode();
        /* 📳 진동·🔊 소리 — 진동은 두 모드 모두 울립니다(🔇 무음은 진동도 끔) */
        try { if (window.LLANO_SND && md !== 'silent') window.LLANO_SND.startVibrate(); } catch (eV1) { }
        /* 📳 진동 모드에서는 수신 벨소리를 절대 울리지 않습니다 */
        if (md !== 'sound') return;
        if (RING.audio) return;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        var ctx = new AC();
        RING.audio = ctx;
        var beat = function () {
          if (!RING.audio) return;
          /* 벨이 울리는 도중에 🔇무음·📳진동으로 바꾸면 즉시 멈춥니다 */
          if (sndMode() !== 'sound') { ringTone(false); return; }
          [0, 0.36].forEach(function (t0, i) {
            var o = ctx.createOscillator(), g = ctx.createGain();
            o.type = 'sine';
            o.frequency.value = i ? 784 : 659;
            var at = ctx.currentTime + t0;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.16, at + 0.05);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.30);
            o.connect(g); g.connect(ctx.destination);
            o.start(at); o.stop(at + 0.32);
          });
          try { if (window.LLANO_SND) window.LLANO_SND.noteRingTone(); } catch (eR0) { }
        };
        beat();
        RING.tone = setInterval(beat, 1900);
      } catch (e1) { }
    }
    function ringHide() {
      ringTone(false);
      clearTimeout(RING.timer);
      RING.timer = null;
      RING.cur = null;
      var b = document.getElementById('ringBar');
      if (b) b.remove();
    }
    function ringIn(d, from) {
      var nm = String((d && d.n) || '친구').slice(0, 24);
      var media = (d && d.m === 'video') ? 'video' : 'audio';
      if (RING.cur) return;
      /* 2026-12-17 (#77324) — 초대 벨은 들어갈 방(data.rm)을 지정할 수 있습니다 (dm-… 뿐 아니라 모임방·글로벌 방도) */
      var rroom = (d && d.rm && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(String(d.rm))) ? String(d.rm).toLowerCase() : ('dm-' + ((ACCT && ACCT.id) || ''));
      RING.cur = { room: rroom, name: nm, media: media, from: from || '', phone: String((d && d.p) || ''), pid: String((d && d.pid) || '') };
      try { interpUnlock(); } catch (e0) { }
      ringTone(true);
      var b = document.getElementById('ringBar');
      if (b) b.remove();
      var box = document.createElement('div');
      box.id = 'ringBar';
      box.className = 'ring-screen';
      /* 2026-12-16 (#76426) — 일반전화처럼 '전화가 온 모습': 누가 걸었는지(이름·번호) + ↙ 수신 + 파동 */
      var phShowIn = '';
      try { var pcIn = telClean((RING.cur && RING.cur.phone) || ''); if (pcIn.ok) phShowIn = telPretty('', pcIn.digits); } catch (eP0) { }
      box.innerHTML = '<div class="ring-card">'
        + '<div class="ring-top"><span class="ring-kind">' + (media === 'video' ? '📹 ' + esc(t1('화상 통화')) : '📞 ' + esc(t1('음성 통화'))) + '</span>'
        + '<span class="ring-dir">↙ ' + esc(t1('수신')) + '</span></div>'
        + '<div class="ring-ring" aria-hidden="true"><span></span><span></span><span></span>'
        + '<div class="ring-ava">' + (media === 'video' ? '📹' : '📞') + '</div></div>'
        + '<b class="ring-name">' + esc(nm) + '</b>'
        + (phShowIn ? '<div class="ring-num">' + esc(phShowIn) + '</div>' : '')
        + '<div class="ring-sub">' + esc(t1('전화가 왔어요 — 받기를 누르면 바로 연결됩니다')) + '</div>'
        + '<div class="ring-btns">'
        + '<button type="button" id="ringNo" class="ring-no"><span aria-hidden="true">🔴</span> ' + esc(t1('거절')) + '</button>'
        + '<button type="button" id="ringYes" class="ring-yes"><span aria-hidden="true">📞</span> ' + esc(t1('받기')) + '</button>'
        + '</div>'
        /* 2026-12-16 (#76862) — 벨이 울리는 중에도 🔊소리·📳진동·🔇무음 바로 바꿀 수 있게 */
        + '<div class="ring-modes" role="group" aria-label="알림 모드">'
        + '<button type="button" class="ring-mode" data-ring-snd="sound">🔊 ' + esc(t1('소리')) + '</button>'
        + '<button type="button" class="ring-mode" data-ring-snd="vibrate">📳 ' + esc(t1('진동')) + '</button>'
        + '<button type="button" class="ring-mode" data-ring-snd="silent">🔇 ' + esc(t1('무음')) + '</button>'
        + '</div></div>';
      document.body.appendChild(box);
      /* 벨 화면의 알림 모드 알약 — 지금 모드를 켜 두고, 누르면 즉시 조용해집니다 */
      try {
        var rms = box.querySelectorAll('[data-ring-snd]');
        var curM = sndMode();
        Array.prototype.forEach.call(rms, function (x) { if (x.getAttribute('data-ring-snd') === curM) x.classList.add('on'); });
        Array.prototype.forEach.call(rms, function (x) {
          x.addEventListener('click', function (ev) {
            try { ev.stopPropagation(); } catch (e0) { }
            var m = x.getAttribute('data-ring-snd');
            try { if (window.LLANO_SND) window.LLANO_SND.setMode(m); } catch (e1) { }
            Array.prototype.forEach.call(rms, function (y) { y.classList.toggle('on', y === x); });
          });
        });
      } catch (eRM) { }
      var yes = document.getElementById('ringYes'), no = document.getElementById('ringNo');
      if (yes) yes.addEventListener('click', function () {
        var cur = RING.cur || {};
        ringHide();
        /* 2026-12-16 — 오디오 전용 여부를 '입장 전에' 먼저 정해야 카메라를 안 켭니다 */
        window.__LLANO_AUDIO_ONLY = (cur.media !== 'video');
        window.__LLANO_CALL_DIR = 'in';   /* ↙ 수신 표시 (#76426) */
        CALL_INCOMING = true;   /* 🕒 받은 전화 — cnStart 가 수신 기록으로 남깁니다 */
        try {
          if (typeof startCallWithRoom === 'function') startCallWithRoom(cur.room, cur.name, cur.phone || '');
          else switchMode('call');
        } catch (e2) { }
      });
      if (no) no.addEventListener('click', function () {
        var curN = RING.cur || {};
        ringHide();
        try { callLogAdd({ dir: 'in', kind: curN.media === 'video' ? 'video' : 'voice', name: curN.name || '', phone: curN.phone || '', status: 'rejected' }); } catch (eN) { }
        /* 2026-12-17 (#fixall) — 거절을 상대에게 바로 전달합니다(발신 화면 즉시 종료).
           받는 쪽은 발신자의 통화 피어 id(cur.pid)로 보내야 발신 폴링 사서함에 도착합니다. */
        try {
          var toPid = String(curN.pid || '');
          if (toPid && ACCT && ACCT.id) {
            cnPost({ action: 'send', room: curN.room || ('dm-' + ACCT.id), me: ACCT.id, to: toPid, kind: 'rej', data: {} }).catch(function () { });
          }
        } catch (eRJ) { }
        toast('통화를 거절했어요');
      });
      /* 45초 동안 받지 않으면 스스로 꺼집니다 — 부재중으로 기록 */
      RING.timer = setTimeout(function () {
        var curM = RING.cur || {};
        try { if (curM.name) callLogAdd({ dir: 'in', kind: curM.media === 'video' ? 'video' : 'voice', name: curM.name || '', phone: curM.phone || '', status: 'missed' }); } catch (eM) { }
        ringHide();
      }, 45000);
      /* 2026-12-16 (#76862) — 진동은 알림 모드에 따릅니다(🔇 무음이면 진동도 없음 · 반복 진동은 ringTone 이 담당) */
      try { if (!window.LLANO_SND && sndMode() !== 'silent' && navigator.vibrate) navigator.vibrate([220, 140, 220]); } catch (e3) { }
    }

    /* ══════════════════════════════════════════════════════════════════════
       📵 부재중 알림 · 💬 멘트 공유 (지시 #70584 · #70593)
         · 통화를 받지 않으면 1:1 톡방에 "📞 OOO님이 통화를 걸었어요 (부재중)" 기록
         · 친구·전화번호부·무응답 화면에서 초대 멘트를 메시지/공유로 바로 보냅니다
         · 멘트는 사용자가 고쳐서 이 기기에 저장(localStorage)합니다
         · 타사 이름은 쓰지 않습니다 — 라노 (LLANO) 표현만(27개국 번역에도 자연스럽게)
       ══════════════════════════════════════════════════════════════════════ */
    var MENT_LS = 'llano.call.ment.v1';
    var MENT_DEFAULT = '[이름]님이 라노로 통화를 걸었어요! 27개국 동시통역 무료통화 바로 받기 👉 https://llanoone.com/ai/';
    var MISS_SEEN = {};
    function mentGet() {
      var v = '';
      try { v = localStorage.getItem(MENT_LS) || ''; } catch (e) { v = ''; }
      return v || MENT_DEFAULT;
    }
    function mentSet(v) {
      try { localStorage.setItem(MENT_LS, String(v || '').slice(0, 300)); } catch (e) { }
    }
    function mentRender(name) {
      return mentGet().replace(/\[이름\]|\[name\]|\{이름\}/g, name || '친구');
    }
    /* 📵 2026-12-22 대표님 지시 — 부재중/통화 내역은 '통화기록' 탭에만 남깁니다(대화방에는 채팅만).
       통화 기록은 callLogStart/callLogFinish/callLogAdd 가 이미 통화기록에 쌓으므로, 여기서는 대화방에 쓰지 않습니다. */
    function missPost(roomId, name) {
      return Promise.resolve(null);
    }
    /* 💬 부재중 알림 · 초대 멘트 공유 시트 */
    function missSheet(name, phone, roomId) {
      var nm = String(name || '').replace(/\s*·.*$/, '') || '친구';
      var old = document.getElementById('mentSheet');
      if (old) old.remove();
      var box = document.createElement('div');
      box.id = 'mentSheet';
      box.style.cssText = 'position:fixed;inset:0;z-index:2147483001;background:rgba(8,20,14,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit';
      box.innerHTML = '<div style="width:100%;max-width:460px;background:#fff;border-radius:18px;padding:16px 16px 12px;box-shadow:0 24px 60px -24px rgba(0,0,0,.5)">'
        + '<b style="display:block;font-size:15px;font-weight:900;color:#0b4a38;margin-bottom:2px">💬 부재중 알림 · 초대 멘트 공유</b>'
        + '<i style="display:block;font-style:normal;font-size:11.5px;color:#5b7268;margin-bottom:10px">' + esc(nm) + '님께 보낼 멘트입니다. 문구는 자유롭게 고쳐 저장하세요.</i>'
        + '<textarea id="mentText" style="width:100%;box-sizing:border-box;height:96px;border:1.5px solid #cfe3d9;border-radius:12px;padding:10px;font-size:12.5px;line-height:1.5;color:#0c2f22;font-family:inherit;resize:vertical">' + esc(mentRender(nm)) + '</textarea>'
        + '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">'
        + '<button type="button" id="mentSave" style="flex:1;min-width:90px;border:1px solid #bfe3d3;background:#f2fbf6;color:#0b4a38;border-radius:99px;padding:10px 12px;font-size:12.5px;font-weight:900">저장</button>'
        + '<button type="button" id="mentShare" style="flex:2;min-width:150px;border:0;background:#0f6b4f;color:#fff;border-radius:99px;padding:10px 12px;font-size:12.5px;font-weight:900">📲 메시지/공유로 보내기</button>'
        + '</div>'
        + '<div style="display:flex;gap:6px;margin-top:6px">'
        + '<button type="button" id="mentCopy" style="flex:1;border:1px solid #cbd8d1;background:#fff;color:#33475b;border-radius:99px;padding:8px 10px;font-size:12px;font-weight:800">📋 복사</button>'
        + '<button type="button" id="mentClose" style="flex:1;border:1px solid #cbd8d1;background:#fff;color:#33475b;border-radius:99px;padding:8px 10px;font-size:12px;font-weight:800">닫기</button>'
        + '</div>'
        + '<div id="mentHint" style="font-size:11px;color:#5b7268;margin-top:8px;line-height:1.5">공유 창이 열리면 메시지 앱을 고르면 바로 넘어갑니다. 복사한 뒤 붙여넣어도 됩니다.</div>'
        + '</div>';
      document.body.appendChild(box);
      var ta = document.getElementById('mentText');
      var hint = document.getElementById('mentHint');
      var close = function () { box.remove(); };
      box.addEventListener('click', function (ev) { if (ev.target === box) close(); });
      document.getElementById('mentClose').addEventListener('click', close);
      document.getElementById('mentSave').addEventListener('click', function () {
        mentSet(ta.value);
        if (hint) hint.textContent = '✅ 이 문구로 저장했습니다 — 다음부터 이 멘트로 나갑니다.';
      });
      document.getElementById('mentCopy').addEventListener('click', function () {
        var t = ta.value;
        mentSet(t);
        try {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(t).then(function () {
              if (hint) hint.textContent = '📋 복사했습니다 — 대화창에 붙여넣기 하세요.';
            }).catch(function () { });
          } else { ta.select(); document.execCommand('copy'); if (hint) hint.textContent = '📋 복사했습니다.'; }
        } catch (e) { try { ta.select(); document.execCommand('copy'); } catch (e2) { } }
      });
      document.getElementById('mentShare').addEventListener('click', function () {
        var t = ta.value;
        mentSet(t);
        var ph = String(phone || '').replace(/[^0-9]/g, '');
        try {
          if (navigator.share) {
            navigator.share({ title: '라노', text: t, url: 'https://llanoone.com/ai/' }).catch(function () {
              if (ph) { try { location.href = 'sms:' + ph + '?&body=' + encodeURIComponent(t); } catch (e3) { } }
            });
            if (hint) hint.textContent = '공유 창에서 메시지 앱을 고르면 바로 넘어갑니다.';
            return;
          }
        } catch (e) { }
        if (ph) { try { location.href = 'sms:' + ph + '?&body=' + encodeURIComponent(t); return; } catch (e4) { } }
        try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e5) { }
        if (hint) hint.textContent = '📋 멘트를 복사했어요 — 메시지 앱에 붙여넣기 해 주세요.';
      });
      try { if (roomId) missPost(roomId, nm); } catch (e6) { }
    }

    /* ══════════════════════════════════════════════════════════════════════
       🕒 통화 기록 (2026-12-16 · 대표님 지시 "일반 전화번호처럼 다 기록")
         · 음성·화상·일반전화(tel:) 발신 / 착신(받기·거절·부재중)을 이 기기에 쌓습니다.
         · localStorage 'llano.calllog.v1' — 최근 200건.
         · 항목: { id, dir:'out'|'in', kind:'voice'|'video'|'tel', name, phone, at, dur(초), status }
       ══════════════════════════════════════════════════════════════════════ */
    var CALLLOG_LS = 'llano.calllog.v1';
    var CALLLOG = [];
    try { var cl0 = JSON.parse(localStorage.getItem(CALLLOG_LS) || '[]'); if (Array.isArray(cl0)) CALLLOG = cl0; } catch (e) { CALLLOG = []; }
    var CALL_INCOMING = false;   /* 착신 벨 [받기]를 누른 순간 true → cnStart 가 수신 통화로 기록 */
    function callLogSave() {
      try { localStorage.setItem(CALLLOG_LS, JSON.stringify(CALLLOG.slice(0, 200))); } catch (e) { }
    }
    function callLogNormPhone(v) {
      var d = '';
      try { d = (typeof phNorm === 'function') ? phNorm(v) : String(v || '').replace(/[^0-9]/g, ''); } catch (e) { d = String(v || '').replace(/[^0-9]/g, ''); }
      return d || String(v || '').replace(/[^0-9]/g, '');
    }
    function callLogFmtPhone(v) {
      var d = callLogNormPhone(v);
      if (!d) return String(v || '');
      try { return (typeof phFmt === 'function' && d.length >= 9 && d.length <= 11 && d.charAt(0) === '0') ? phFmt(d) : d; } catch (e) { return d; }
    }
    function callLogAdd(rec) {
      if (!rec) return null;
      var r = {
        id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        dir: rec.dir === 'in' ? 'in' : 'out',
        kind: (rec.kind === 'video' || rec.kind === 'tel') ? rec.kind : 'voice',
        name: String(rec.name || '').slice(0, 40) || callLogFmtPhone(rec.phone || '') || t1('알 수 없는 번호'),
        phone: callLogNormPhone(rec.phone || ''),
        phoneText: String(rec.phone || '').trim().slice(0, 24),
        at: rec.at || Date.now(),
        dur: Math.max(0, Math.round(Number(rec.dur) || 0)),
        status: rec.status || 'done'
      };
      CALLLOG.unshift(r);
      if (CALLLOG.length > 200) CALLLOG = CALLLOG.slice(0, 200);
      callLogSave();
      try { paintCallLog(); } catch (e) { }
      return r;
    }
    function callLogFind(id) {
      if (!id) return null;
      for (var i = 0; i < CALLLOG.length; i++) if (CALLLOG[i].id === id) return CALLLOG[i];
      return null;
    }
    function callLogStart(kind, name, phone, dir) {
      var r = callLogAdd({ kind: kind, dir: dir || 'out', name: name, phone: phone, at: Date.now(), dur: 0, status: 'active' });
      return r ? r.id : '';
    }
    function callLogFinish(id, sec, status) {
      var r = callLogFind(id);
      if (!r) return null;
      r.dur = Math.max(0, Math.round(Number(sec) || 0));
      r.status = status || (r.dur > 0 ? 'done' : 'missed');
      callLogSave();
      try { paintCallLog(); } catch (e) { }
      return r;
    }
    /* ══════════════════════════════════════════════════════════════════════
       📱 일반전화(tel:) 발신 — 2026-12-16
       · 실제 <a href="tel:..."> 요소를 눌러 전화 앱을 엽니다.
         (스크립트 location.href='tel:' 는 안드로이드 크롬·PWA·인앱 웹뷰에서 무시되는 일이 있음)
       · 누르면 화면에 "일반전화 연결 중" 발신 화면(#telDialOverlay)이 먼저 뜹니다 —
         연결 파동 · 경과 시간 · 큰 초록 [전화 앱으로 바로 걸기] · [번호 복사] · [통화 종료/닫기]
       · 자동 실행이 막히는 앱·브라우저에서는 초록 버튼을 한 번 더 누르면 100% 열립니다.
       ══════════════════════════════════════════════════════════════════════ */
    var TDL = { box: null, timer: null, probe: null, retry: null, t0: 0, tel: '', digits: '', name: '', left: false };
    function telClean(v) {
      var s = String(v == null ? '' : v).trim();
      var masked = /[*＊xX]/.test(s);
      if (masked) return { ok: false, masked: true, tel: '', digits: '' };   /* 가려진 번호는 걸지 않습니다 */
      var plus = s.charAt(0) === '+' || /^00/.test(s);
      var d = s.replace(/[^0-9]/g, '');
      if (!d) return { ok: false, masked: false, tel: '', digits: '' };
      if (d.indexOf('82') === 0 && d.length >= 12 && !plus) d = '0' + d.slice(2);
      if (d.length < 7 || d.length > 16) return { ok: false, masked: false, tel: '', digits: '' };
      return { ok: true, masked: false, tel: (plus ? '+' : '') + d, digits: d };
    }
    /* 01012345678 → 010-1234-5678 (그 밖의 번호는 화면에 적힌 모양 그대로) */
    function telPretty(shown, digits) {
      var d = String(digits || '').replace(/[^0-9]/g, '');
      if (d.charAt(0) === '0' && (d.length === 10 || d.length === 11)) return phFmt(d);
      if (d.charAt(0) === '0' && d.length === 9) return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
      var s = String(shown || '').trim();
      if (s && /[0-9]/.test(s)) return s;
      return d;
    }
    function telClock(ms) {
      var t = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(t / 60), s = t % 60;
      var h = Math.floor(m / 60); m = m % 60;
      var p = function (n) { return String(n).padStart(2, '0'); };
      return h ? (p(h) + ':' + p(m) + ':' + p(s)) : (p(m) + ':' + p(s));
    }
    function telDialEnsure() {
      if (TDL.box && document.body.contains(TDL.box)) return TDL.box;
      var b = el('div', 'tdl');
      b.id = 'telDialOverlay';
      b.hidden = true;
      b.setAttribute('role', 'dialog');
      b.setAttribute('aria-modal', 'true');
      b.setAttribute('aria-labelledby', 'tdlName');
      b.innerHTML =
        '<div class="tdl-card">' +
          '<div class="tdl-top"><span class="tdl-badge">📱 ' + esc(t1('일반전화')) + '</span>' +
            '<span class="tdl-dir" id="tdlDir">↗ ' + esc(t1('발신 중')) + '</span>' +
            '<button type="button" class="tdl-x" data-tdl="x" aria-label="' + esc(t1('닫기')) + '">✕</button></div>' +
          '<div class="tdl-ring" aria-hidden="true"><span></span><span></span><span></span><div class="tdl-ava">📞</div></div>' +
          '<b class="tdl-name" id="tdlName">—</b>' +
          '<div class="tdl-num" id="tdlNum">—</div>' +
          '<div class="tdl-state"><i class="tdl-dot"></i><span id="tdlState">' + esc(t1('일반전화 연결 중...')) + '</span><em id="tdlTime">00:00</em></div>' +
          '<a class="tdl-go" id="tdlGo" href="tel:"><span aria-hidden="true">📞</span><b>' + esc(t1('전화 앱으로 바로 걸기')) + '</b></a>' +
          '<div class="tdl-hint" id="tdlHint" hidden></div>' +
          '<div class="tdl-row">' +
            '<button type="button" class="tdl-copy" data-tdl="copy">📋 ' + esc(t1('번호 복사')) + '</button>' +
            '<button type="button" class="tdl-end" data-tdl="end">🔴 ' + esc(t1('통화 종료 / 닫기')) + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(b);
      b.addEventListener('click', function (ev) {
        var t = (ev.target && ev.target.closest) ? ev.target.closest('[data-tdl]') : null;
        if (t) {
          if (t.getAttribute('data-tdl') === 'copy') { telCopyNumber(); return; }
          telDialHide();
          return;
        }
        if (ev.target === b) telDialHide();     /* 바깥 어두운 곳을 누르면 닫기 */
      });
      var go = b.querySelector('#tdlGo');
      if (go) go.addEventListener('click', function () { telDialMark(); });   /* 실제 tel: 이동은 브라우저가 */
      document.addEventListener('keydown', function (ev) {
        if (ev && (ev.key === 'Escape' || ev.key === 'Esc') && TDL.box && !TDL.box.hidden) telDialHide();
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          if (TDL.box && !TDL.box.hidden) { TDL.left = true; clearTimeout(TDL.probe); TDL.probe = null; }
          return;
        }
        if (TDL.left && TDL.box && !TDL.box.hidden) {
          var st = TDL.box.querySelector('#tdlState');
          if (st) st.textContent = t1('통화 화면에서 돌아왔습니다 — 통화가 끝났다면 종료를 눌러 주세요');
          var h = TDL.box.querySelector('#tdlHint');
          if (h) h.hidden = true;
        }
      });
      TDL.box = b;
      return b;
    }
    /* 전화 앱을 여는 중이라는 표시(지금은 시간만 흐르게) */
    function telDialMark() {
      if (!TDL.box) return;
      var st = TDL.box.querySelector('#tdlState');
      if (st && !TDL.left) st.textContent = t1('일반전화 연결 중...');
    }
    function telDialShow(name, shown, digits, opts) {
      opts = opts || {};
      var c = telClean(digits || shown);
      if (c.masked) { try { toast(t1('번호가 가려져(*) 있어 걸 수 없습니다 — 전체 번호를 넣어 주세요')); } catch (e0) { } return null; }
      if (!c.ok) { try { toast(t1('전화번호가 없습니다 — [＋ 친구 추가]로 번호를 넣어 주세요')); } catch (e1) { } return null; }
      var b = telDialEnsure();
      var nm = String(name || '').trim();
      var pretty = telPretty(shown, c.digits);
      TDL.tel = c.tel; TDL.digits = c.digits; TDL.name = nm; TDL.left = false;
      TDL.t0 = Date.now();
      var q = function (s) { return b.querySelector(s); };
      if (q('#tdlName')) q('#tdlName').textContent = nm || t1('일반전화');
      if (q('#tdlNum')) q('#tdlNum').textContent = pretty;
      if (q('#tdlState')) q('#tdlState').textContent = t1('일반전화 연결 중...');
      if (q('#tdlTime')) q('#tdlTime').textContent = '00:00';
      var go = q('#tdlGo');
      if (go) { go.setAttribute('href', 'tel:' + c.tel); go.setAttribute('title', pretty + ' · ' + t1('눌러서 전화 앱 열기')); }
      var hint = q('#tdlHint');
      if (hint) { hint.hidden = true; hint.textContent = ''; }
      b.hidden = false;
      try { if (L18) L18.apply(b); } catch (e2) { }
      clearInterval(TDL.timer);
      TDL.timer = setInterval(function () {
        if (!TDL.box || TDL.box.hidden) return;
        var tm = TDL.box.querySelector('#tdlTime');
        if (tm) tm.textContent = telClock(Date.now() - TDL.t0);
      }, 500);
      return TDL;
    }
    function telDialHide() {
      clearInterval(TDL.timer); TDL.timer = null;
      clearTimeout(TDL.probe); TDL.probe = null;
      clearTimeout(TDL.retry); TDL.retry = null;
      if (TDL.box) {
        TDL.box.hidden = true;
        /* 2026-12-16 — backdrop-filter 가 남아 화면이 뿌옇게 굳는 일이 있어 아예 걷어 냅니다 */
        try { if (TDL.box.parentNode) TDL.box.parentNode.removeChild(TDL.box); } catch (eR) { }
        TDL.box = null;
      }
      TDL.left = false;
    }
    /* 실제 <a href="tel:..."> 클릭 — 화면 안의 초록 버튼을 그대로 누릅니다 */
    function telDialLaunch(tel) {
      var href = 'tel:' + String(tel || TDL.tel || '').replace(/[^0-9+]/g, '');
      if (!/^tel:\+?[0-9]{6,}$/.test(href)) return false;
      var go = TDL.box ? TDL.box.querySelector('#tdlGo') : null;
      if (go) {
        if (go.getAttribute('href') !== href) go.setAttribute('href', href);
        try { go.click(); return true; } catch (e0) { }
      }
      /* 화면에 버튼이 없을 때만 임시 <a> 로 */
      var a = document.createElement('a');
      a.href = href; a.target = '_self'; a.style.display = 'none';
      a.setAttribute('aria-hidden', 'true');
      document.body.appendChild(a);
      try { a.click(); } catch (e1) { try { location.href = href; } catch (e2) { } }
      setTimeout(function () { try { if (a.parentNode) a.parentNode.removeChild(a); } catch (e3) { } }, 4000);
      return true;
    }
    function telCopyLegacy(txt, done) {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e0) { ok = false; }
        document.body.removeChild(ta);
        if (ok) { setTimeout(done, 40); return; }
        toast(t1('번호를 길게 눌러 복사해 주세요') + ' ' + txt);
      } catch (e1) { }
    }
    function telCopyNumber() {
      var txt = TDL.digits ? telPretty('', TDL.digits) : String(TDL.tel || '').replace(/^[+]/, '');
      if (!txt) return;
      var done = function () {
        try { toast('📋 ' + t1('번호를 복사했습니다') + ' ' + txt); } catch (e0) { }
        var cbtn = TDL.box ? TDL.box.querySelector('.tdl-copy') : null;
        if (cbtn) {
          var old = cbtn.innerHTML;
          cbtn.innerHTML = '✅ ' + esc(t1('복사됨'));
          setTimeout(function () { try { cbtn.innerHTML = old; } catch (e1) { } }, 1800);
        }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done, function () { telCopyLegacy(txt, done); });
          return;
        }
      } catch (e2) { }
      telCopyLegacy(txt, done);
    }
    /* 일반전화 한 번에 — 기록 + 발신 화면 + tel: 실행
       2026-12-17 (#77402) — 두 프레임(rAF) 뒤가 아니라 **누른 그 손가락(사용자 제스처) 안에서 곧바로**
         실제 <a href="tel:..."> 를 눌러 전화 앱을 엽니다. 중간 확인 창·추가 탭 없이 바로 연결하고,
         iOS 사파리처럼 제스처 밖 tel: 이동을 막는 브라우저에서도 통화가 열립니다. */
    function telDial(name, shown, digits) {
      var c = telClean(digits || shown);
      var nm = String(name || '').trim() || (c.ok ? telPretty(shown, c.digits) : t1('일반전화'));
      var shownTxt = c.ok ? telPretty(shown, c.digits) : String(shown || digits || '');
      if (c.ok) {
        try {
          callLogAdd({ kind: 'tel', dir: 'out', name: nm, phone: c.digits, phoneText: shownTxt, at: Date.now(), dur: 0, status: 'done' });
        } catch (e0) { }
      }
      var st = telDialShow(name, shown, digits);
      if (!st) return null;
      telDialLaunch();                                      /* 같은 제스처 안에서 즉시 tel: */
      clearTimeout(TDL.retry);
      var coarse = false;
      try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (eC) { coarse = false; }
      if (coarse) {
        TDL.retry = setTimeout(function () {                /* 자동 실행이 막힌 휴대폰 — 한 번 더 */
          if (!TDL.box || TDL.box.hidden || TDL.left) return;
          if (document.visibilityState !== 'visible') return;
          telDialLaunch();
          clearTimeout(TDL.probe);
          TDL.probe = setTimeout(function () {              /* 그래도 안 열리면 초록 버튼 한 번 더 안내 */
            if (!TDL.box || TDL.box.hidden || TDL.left) return;
            var h = TDL.box.querySelector('#tdlHint');
            if (h) { h.hidden = false; h.textContent = t1('전화 앱이 자동으로 열리지 않았다면 위 초록 버튼을 한 번 더 눌러 주세요'); }
            var s2 = TDL.box.querySelector('#tdlState');
            if (s2) s2.textContent = t1('전화 앱을 여는 중...');
          }, 1200);
        }, 700);
      }
      return TDL;
    }
    /* 📱 일반전화(tel:) 발신 — 기록을 남기고 화면에 "발신 중"을 띄운 뒤 전화 앱으로 연결 */
    function callLogTel(name, shown, digits) {
      return telDial(name, shown, digits);
    }
    /* ══════════════════════════════════════════════════════════════════════
       ☎ 번호 직접 걸기(키패드) — 2026-12-17 (#77402)
         · 0~9 · ＊ · ＃ · ＋ · ⌫ 키패드로 번호를 누르고 [📞 전화 걸기] 한 번이면
           곧바로 휴대폰 전화(tel:)로 연결됩니다 — 실제 <a href="tel:..."> 를 그대로 누릅니다.
         · 친구로 등록하지 않은 번호도 여기서 바로 걸 수 있습니다(중간 확인 창 없음).
         · PC 에서는 번호를 키보드로 치고 Enter 로도 걸 수 있습니다.
       ══════════════════════════════════════════════════════════════════════ */
    var DP = { box: null, on: false };
    function dpKeysHtml() {
      var k = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '＊', '0', '＃'];
      var out = '';
      for (var i = 0; i < k.length; i++) {
        var c = k[i];
        out += '<button type="button" class="dp-k" data-k="' + esc(c) + '" aria-label="' + esc(c) + '"><b>' + esc(c) + '</b>' +
          '<i>' + (c === '2' ? 'ABC' : c === '3' ? 'DEF' : c === '4' ? 'GHI' : c === '5' ? 'JKL' : c === '6' ? 'MNO' : c === '7' ? 'PQRS' : c === '8' ? 'TUV' : c === '9' ? 'WXYZ' : c === '0' ? '＋ 길게' : '') + '</i></button>';
      }
      return out;
    }
    function dpBuild() {
      var b = el('div', 'dp');
      b.id = 'dialPad';
      b.hidden = true;
      b.setAttribute('role', 'dialog');
      b.setAttribute('aria-modal', 'true');
      b.setAttribute('aria-labelledby', 'dpTitle');
      b.innerHTML =
        '<div class="dp-card">' +
          '<div class="dp-head"><b id="dpTitle">☎ ' + esc(t1('번호 직접 걸기')) + '</b>' +
            '<button type="button" class="dp-x" id="dpClose" aria-label="' + esc(t1('닫기')) + '">✕</button></div>' +
          '<p class="dp-sub">' + esc(t1('번호를 누르고 아래 초록 버튼을 누르면 바로 전화가 걸립니다')) + '</p>' +
          '<div class="dp-show"><input id="dpInput" type="tel" inputmode="tel" autocomplete="off" maxlength="22" data-tio-label="☎ 번호 입력" placeholder="" aria-label="' + esc(t1('전화번호')) + '"><button type="button" class="dp-bk" id="dpBack" aria-label="' + esc(t1('한 자리 지우기')) + '">⌫</button></div>' +
          '<div class="dp-grid" id="dpGrid">' + dpKeysHtml() + '</div>' +
          '<a class="dp-call off" id="dpCall" href="tel:" role="button" aria-disabled="true"><span aria-hidden="true">📞</span><b>' + esc(t1('전화 걸기')) + '</b></a>' +
          '<div class="dp-foot"><button type="button" id="dpClear">' + esc(t1('전체 지우기')) + '</button>' +
            '<button type="button" id="dpFriend">👥 ' + esc(t1('친구에서 골라 걸기')) + '</button></div>' +
        '</div>';
      document.body.appendChild(b);
      DP.box = b;
      return b;
    }
    function dpPaint() {
      var b = DP.box;
      if (!b) return;
      var inp = b.querySelector('#dpInput');
      var go = b.querySelector('#dpCall');
      var v = String((inp && inp.value) || '');
      var tel = v.replace(/[^0-9+＊＃*#]/g, '').replace(/＊/g, '*').replace(/＃/g, '#');
      var digits = tel.replace(/[^0-9]/g, '');
      var ok = digits.length >= 3;
      if (go) {
        if (ok) { go.setAttribute('href', 'tel:' + tel); go.classList.remove('off'); go.setAttribute('aria-disabled', 'false'); }
        else { go.setAttribute('href', 'tel:'); go.classList.add('off'); go.setAttribute('aria-disabled', 'true'); }
      }
    }
    function dpSet(v) {
      var inp = DP.box && DP.box.querySelector('#dpInput');
      if (!inp) return;
      inp.value = String(v || '').slice(0, 22);
      dpPaint();
    }
    function dialPadOpen(prefill) {
      if (!DP.box || !document.body.contains(DP.box)) { dpBuild(); dialPadBind(); }
      DP.box.hidden = false;
      DP.on = true;
      /* 2026-12-19 (v176-tapinput) — 키패드를 열 때 번호 입력칸은 항상 접힌 자리(☎ 번호 입력)로 시작 — 누르면 직접 입력 */
      try { if (window.LLANO_TAPIN) window.LLANO_TAPIN.close('#dpInput'); } catch (eTI) { }
      dpSet(prefill || '');
      try { if (L18) L18.apply(DP.box); } catch (e) { }
      var inp = DP.box.querySelector('#dpInput');
      /* 2026-12-19 (v176-tapinput) — 키패드를 열자마자 입력칸에 자동 포커스(키보드가 키패드를 가림) 삭제 */
    }
    function dialPadClose() {
      DP.on = false;
      if (DP.box) { DP.box.hidden = true; }
    }
    function dpCallNow() {
      var inp = DP.box && DP.box.querySelector('#dpInput');
      var v = String((inp && inp.value) || '').trim();
      var tel = v.replace(/[^0-9+＊＃*#]/g, '').replace(/＊/g, '*').replace(/＃/g, '#');
      if (tel.replace(/[^0-9]/g, '').length < 3) { toast(t1('전화번호를 먼저 눌러 주세요')); return ''; }
      var c = telClean(tel.replace(/[*#]/g, ''));
      if (c.ok) { try { callLogAdd({ kind: 'tel', dir: 'out', name: telPretty('', c.digits), phone: c.digits, phoneText: telPretty('', c.digits), at: Date.now(), dur: 0, status: 'done' }); } catch (e0) { } }
      /* 실제 tel: 이동은 <a id="dpCall" href> 가 브라우저에서 그대로 합니다(우리는 막지 않음) */
      return tel;
    }
    function dialPadBind() {
      var b = DP.box;
      if (!b) return;
      b.addEventListener('click', function (ev) { if (ev.target === b) dialPadClose(); });
      b.querySelector('#dpClose').addEventListener('click', dialPadClose);
      b.querySelector('#dpClear').addEventListener('click', function () { dpSet(''); });
      b.querySelector('#dpBack').addEventListener('click', function () {
        var inp = b.querySelector('#dpInput');
        dpSet(String((inp && inp.value) || '').slice(0, -1));
      });
      b.querySelector('#dpGrid').addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest('[data-k]') : null;
        if (!t) return;
        var k = t.getAttribute('data-k') || '';
        var inp = b.querySelector('#dpInput');
        dpSet(String((inp && inp.value) || '') + k);
        /* 2026-12-19 (v176-tapinput) — 키패드 숫자를 눌러도 입력칸 포커스(키보드) 안 올라오게 */
      });
      b.querySelector('#dpFriend').addEventListener('click', function () {
        dialPadClose();
        try { callPicker('audio'); } catch (e) { }
      });
      b.querySelector('#dpInput').addEventListener('input', dpPaint);
      b.querySelector('#dpInput').addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          var telE = dpCallNow();
          if (!telE) return;
          var g = b.querySelector('#dpCall');
          if (g) { try { g.setAttribute('href', 'tel:' + telE); g.click(); } catch (e) { } }
          setTimeout(dialPadClose, 350);
        } else if (ev.key === 'Escape') { dialPadClose(); }
      });
      b.querySelector('#dpCall').addEventListener('click', function (ev) {
        var telC = dpCallNow();
        if (!telC) { ev.preventDefault(); return; }
        /* 실제 tel: 이동은 이 <a> 가 그대로 — 막지 않습니다 */
        setTimeout(dialPadClose, 350);
      });
      /* 키패드 0 길게 → ＋ (국제전화) */
      var zero = b.querySelector('[data-k="0"]');
      if (zero) {
        var zt = null;
        zero.addEventListener('pointerdown', function () { zt = setTimeout(function () { zt = null; var inp = b.querySelector('#dpInput'); dpSet(String((inp && inp.value) || '').replace(/0$/, '') + '+'); }, 550); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e2) { zero.addEventListener(e2, function () { if (zt) { clearTimeout(zt); zt = null; } }); });
      }
      document.addEventListener('keydown', function (ev) {
        if (!DP.on || ev.key !== 'Escape') return;
        dialPadClose();
      });
    }
    function callLogKindIcon(r) { return r.kind === 'video' ? '📹' : (r.kind === 'tel' ? '📱' : '📞'); }
    function callLogKindLabel(r) { return r.kind === 'video' ? t1('화상') : (r.kind === 'tel' ? t1('일반전화') : t1('음성')); }
    function callLogIsMiss(r) { return r.status === 'missed' || r.status === 'rejected'; }
    function callLogDirLabel(r) {
      if (r.status === 'missed') return '✕ ' + t1('부재중');
      if (r.status === 'rejected') return '✕ ' + t1('거절');
      return r.dir === 'in' ? ('↙ ' + t1('수신')) : ('↗ ' + t1('발신'));
    }
    /* 스마트폰 기본 통화 기록처럼 — ↗ 발신(초록) · ↙ 수신(청록) · ✕ 부재중/거절(빨강) */
    function callLogDirInfo(r) {
      /* 2026-12-18 — 부재중·거절은 '미연결'로 통일(에이닷 전화 최근기록 참고) */
      if (r.status === 'missed' || r.status === 'rejected') return { cls: 'miss', txt: '✕ ' + t1('미연결') };
      return r.dir === 'in' ? { cls: 'in', txt: '↙ ' + t1('수신') } : { cls: 'out', txt: '↗ ' + t1('발신') };
    }
    function callLogWhen(at) {
      var d = new Date(Number(at) || Date.now());
      var now = new Date();
      var hm = function (x) { return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
      var same = function (a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
      if (same(d, now)) return t1('오늘') + ' ' + hm(d);
      var y = new Date(now.getTime() - 86400000);
      if (same(d, y)) return t1('어제') + ' ' + hm(d);
      if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + t1('월') + ' ' + d.getDate() + t1('일') + ' ' + hm(d);
      return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' + hm(d);
    }
    function callLogDur(sec) {
      sec = Math.max(0, Math.round(Number(sec) || 0));
      if (!sec) return '';
      var m = Math.floor(sec / 60), s2 = sec % 60;
      if (m >= 60) { var h = Math.floor(m / 60); m = m % 60; return t1('{h}시간 {m}분', { h: h, m: m }); }
      if (m > 0) return t1('{m}분 {s}초', { m: m, s: s2 });
      return t1('{s}초', { s: s2 });
    }
    /* 예: "📹 화상 · 오늘 17:32 (3분 12초)" */
    function callLogLine(r) {
      return callLogKindIcon(r) + ' ' + callLogKindLabel(r) + ' · ' + callLogWhen(r.at) + (Number(r.dur) > 0 ? ' (' + callLogDur(r.dur) + ')' : '');
    }
    function callLogOfContact(name, phone) {
      var ph = callLogNormPhone(phone || '');
      var nm = String(name || '').trim();
      return CALLLOG.filter(function (r) {
        if (ph && r.phone && r.phone === ph) return true;
        if (!ph && nm && r.name && r.name === nm) return true;
        return false;
      }).slice(0, 3);
    }
    function callLogMember(r) {
      var ph = callLogNormPhone(r.phone || '');
      for (var i = 0; i < (snsMembers || []).length; i++) {
        var m = snsMembers[i];
        if (!m) continue;
        if (ph && callLogNormPhone(m.phone || '') === ph) return m;
        if (!ph && m.name && r.name && m.name === r.name) return m;
      }
      return null;
    }
    function callLogRedial(r) {
      if (!r) return;
      var mem = callLogMember(r);
      if (r.kind === 'tel' || !mem) {
        if (r.phone) { callLogTel(r.name, r.phoneText || callLogFmtPhone(r.phone), r.phone); return; }
        toast(t1('번호가 없어 다시 걸 수 없습니다')); return;
      }
      try {
        openMemberDm(mem, false);
        if (r.kind === 'video') startVideoCall('dm-' + mem.id, mem.name, mem.phone || '');
        else startVoiceCall('dm-' + mem.id, mem.name, mem.phone || '');
      } catch (e) { try { callLogTel(r.name, '', r.phone); } catch (e2) { } }
    }
    /* ══════════════════════════════════════════════════════════════════
       2026-12-18 카톡 벤치마킹(에이닷 전화 최근기록 참고) — 통화 기록 화면
         · 상단 필터 : 전체 | 미연결 전화(미연결·거절만 모아 보기)
         · 날짜 구분선 : 오늘 12. 18. 금요일
         · 행 : 방향 아이콘(↗ 발신 · ↙ 수신 · ✕ 미연결 빨강) + 이름 + 상태 + 시간(오전 11:37)
                + 오른쪽 초록 원형 통화 버튼(바로 걸기)
         · 검색 : 통화기록 + 연락처(친구)까지 이름·번호로 찾기
         · 길게 누르기 선택 삭제 등 기존 동작은 그대로 유지합니다.
       ══════════════════════════════════════════════════════════════════ */
    var CL_FILTER = 'all', CL_Q = '';
    function callLogDayKey(at) {
      var d = new Date(Number(at) || Date.now());
      return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    function callLogDayLabel(at) {
      var d = new Date(Number(at) || Date.now()), now = new Date();
      var wk = [t1('일'), t1('월'), t1('화'), t1('수'), t1('목'), t1('금'), t1('토')][d.getDay()];
      var md = (d.getMonth() + 1) + '. ' + d.getDate() + '. ' + wk + t1('요일');
      var same = function (a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
      if (same(d, now)) return t1('오늘') + ' ' + md;
      var y = new Date(now.getTime() - 86400000);
      if (same(d, y)) return t1('어제') + ' ' + md;
      if (d.getFullYear() === now.getFullYear()) return md;
      return d.getFullYear() + '. ' + md;
    }
    function callLogTime12(at) {
      var d = new Date(Number(at) || Date.now());
      var h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
      var ap = h < 12 ? t1('오전') : t1('오후');
      var hh = h % 12; if (hh === 0) hh = 12;
      return ap + ' ' + hh + ':' + m;
    }
    function clDirSvg(r) {
      if (callLogIsMiss(r)) return '<svg viewBox="0 0 24 24"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg>';
      if (r.dir === 'in') return '<svg viewBox="0 0 24 24"><path d="M17 7 7 17M15.5 17H7V8.5"/></svg>';
      return '<svg viewBox="0 0 24 24"><path d="M7 17 17 7M8.5 7H17v8.5"/></svg>';
    }
    var CL_CALL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 3.6h2.2l1.6 4-2 1.4a11 11 0 0 0 5 5l1.4-2 4 1.6v2.2a2.4 2.4 0 0 1-2.6 2.4C9.6 17.4 6 13.8 4 7.2a2.4 2.4 0 0 1 2.4-3.6z"/></svg>';
    function clRowNode(r) {
      var rid = String(r.id);
      var picked = CL_SEL.on && !!CL_SEL.ids[rid];
      var miss = callLogIsMiss(r);
      var row = el('div', 'cl-row' + (miss ? ' missed' : '') + (CL_SEL.on ? ' sel' : '') + (picked ? ' picked' : ''));
      if (CL_SEL.on) row.appendChild(el('span', 'fl-check' + (picked ? ' on' : ''), picked ? '✓' : ''));
      var ic = el('span', 'cl-ic' + (r.kind === 'tel' ? ' tel' : (r.kind === 'video' ? ' video' : '')) + (miss ? ' missed' : ''), clDirSvg(r));
      ic.setAttribute('aria-hidden', 'true');
      var main = el('button', 'cl-main');
      main.type = 'button'; main.title = t1('눌러서 다시 걸기');
      var phText = r.phone ? callLogFmtPhone(r.phone) : (r.phoneText || '');
      var txt = el('span', 'cl-txt');
      var dInfo = callLogDirInfo(r);
      var kCls = r.kind === 'video' ? 'kc-video' : (r.kind === 'tel' ? 'kc-tel' : 'kc-voice');
      txt.innerHTML = '<b>' + esc(r.name || phText || t1('알 수 없는 번호')) + '</b>' +
        '<span class="cl-sub"><span class="cl-when">' + esc(callLogTime12(r.at)) + '</span>' +
        '<span class="st ' + dInfo.cls + '">' + esc(dInfo.txt) + '</span>' +
        '<span class="kd ' + kCls + '" title="' + esc(callLogKindLabel(r)) + '">' + esc(callLogKindIcon(r)) + '</span>' +
        (phText ? '<span class="ph">' + esc(phText) + '</span>' : '') +
        (Number(r.dur) > 0 ? '<span class="cl-dur">' + esc(callLogDur(r.dur)) + '</span>' : '') + '</span>';
      main.appendChild(ic); main.appendChild(txt);
      if (CL_SEL.on) {
        main.addEventListener('click', function (ev) { ev.stopPropagation(); clSelToggle(rid); });
      } else {
        main.addEventListener('click', function () { if (lpBlockedAny()) return; callLogRedial(r); });
      }
      row.appendChild(main);
      if (!CL_SEL.on) {
        var cb = el('button', 'cl-call', CL_CALL_SVG);
        cb.type = 'button';
        cb.title = (r.name || '') + ' · ' + t1('바로 걸기');
        cb.setAttribute('aria-label', t1('바로 걸기'));
        cb.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (lpBlockedAny()) return;
          if (r.phone) { try { callLogRedial(r); return; } catch (eR) { } }
          var phT = String(r.phone || '').replace(/[^0-9]/g, '');
          if (!phT) { toast(t1('번호가 없습니다')); return; }
          try { telDial(r.name || '', r.phoneText || callLogFmtPhone(r.phone) || phT, phT); } catch (eT) { try { location.href = 'tel:' + phT; } catch (eT2) { } }
        });
        row.appendChild(cb);
        var mem = callLogMember(r);
        if (mem) {
          var talk = el('button', 'cl-talk', '💬');
          talk.type = 'button'; talk.title = t1('대화방 열기');
          talk.addEventListener('click', function (ev) { ev.stopPropagation(); try { switchMode('sns'); openMemberDm(mem, true); } catch (e) { } });
          row.appendChild(talk);
        }
      }
      if (CL_SEL.on) {
        row.setAttribute('role', 'checkbox');
        row.setAttribute('aria-checked', picked ? 'true' : 'false');
        row.addEventListener('click', function () { clSelToggle(rid); });
      }
      attachSelLongPress(row, function () { if (!CL_SEL.on) clSelEnter(rid); });
      return row;
    }
    function clContactRow(m) {
      var row = el('div', 'cl-row cl-contact');
      var ic = el('span', 'cl-ic', '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.4" r="3.6"/><path d="M4.6 19.6c.7-3.4 3.4-5 7.4-5s6.7 1.6 7.4 5"/></svg>');
      ic.setAttribute('aria-hidden', 'true');
      var main = el('button', 'cl-main');
      main.type = 'button'; main.title = t1('바로 걸기');
      var txt = el('span', 'cl-txt');
      var ph = '';
      try { ph = (typeof snsMemberPhone === 'function') ? snsMemberPhone(m) : (m.phone || ''); } catch (eP) { ph = m.phone || ''; }
      var phShow = ph; try { phShow = callLogFmtPhone(ph) || ph; } catch (ePh) { }
      txt.innerHTML = '<b>' + esc(m.name || '') + '</b><span class="cl-sub"><span class="st in">' + esc(t1('연락처')) + '</span>' + (phShow ? '<span class="ph">' + esc(phShow) + '</span>' : '') + '</span>';
      main.appendChild(ic); main.appendChild(txt);
      main.addEventListener('click', function () { if (lpBlockedAny()) return; try { snsCallNow(m); } catch (e) { } });
      var cb = el('button', 'cl-call', CL_CALL_SVG);
      cb.type = 'button'; cb.title = (m.name || '') + ' · ' + t1('바로 걸기'); cb.setAttribute('aria-label', t1('바로 걸기'));
      cb.addEventListener('click', function (ev) { ev.stopPropagation(); if (lpBlockedAny()) return; try { snsCallNow(m); } catch (e2) { } });
      row.appendChild(main); row.appendChild(cb);
      return row;
    }
    function paintCallLog() {
      var box = $('#snsCallLogList');
      var cnt = $('#clCount');
      if (!box) return;
      var q = String(CL_Q || '').trim().toLowerCase();
      var qd = q.replace(/[^0-9]/g, '');
      var rows = CALLLOG.filter(function (r) {
        if (CL_FILTER === 'missed' && !callLogIsMiss(r)) return false;
        if (q) {
          var hay = (String(r.name || '') + ' ' + String(r.phone || '') + ' ' + String(r.phoneText || '')).toLowerCase();
          if (hay.indexOf(q) < 0 && (!qd || String(r.phone || '').indexOf(qd) < 0)) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = CALLLOG.length ? (CL_FILTER === 'missed' ? t1('미연결 {n}건', { n: rows.length }) : t1('최근 {n}건', { n: CALLLOG.length })) : '';
      box.innerHTML = '';
      if (CL_SEL.on) {
        Object.keys(CL_SEL.ids).forEach(function (k) {
          if (!CALLLOG.some(function (r) { return String(r.id) === k; })) delete CL_SEL.ids[k];
        });
      }
      if (!CALLLOG.length) {
        box.appendChild(el('div', 'cl-empty', '<b>' + esc(t1('아직 통화 기록이 없습니다')) + '</b>' + esc(t1('📞 음성 · 📹 화상 · 📱 일반전화 발신이 여기에 저절로 쌓입니다'))));
        clSelSyncBar();
        return;
      }
      if (!rows.length) {
        box.appendChild(el('div', 'cl-empty', '<b>' + esc(CL_FILTER === 'missed' ? t1('미연결 전화가 없습니다') : t1('검색 결과가 없습니다')) + '</b>' + esc(CL_FILTER === 'missed' ? t1('연결된 통화만 있습니다.') : t1('다른 이름이나 번호로 찾아보세요.'))));
      } else {
        var lastDay = '';
        rows.forEach(function (r) {
          var dk = callLogDayKey(r.at);
          if (dk !== lastDay) { lastDay = dk; box.appendChild(el('div', 'cl-day', esc(callLogDayLabel(r.at)))); }
          box.appendChild(clRowNode(r));
        });
      }
      /* 검색어가 있으면 연락처(친구)에서도 찾아 보여 줍니다 */
      if (q) {
        var mems = (typeof snsMembers !== 'undefined' && snsMembers ? snsMembers : []).filter(function (m) {
          if (!m) return false;
          if (ACCT && ACCT.id && String(m.id) === String(ACCT.id)) return false;
          var nm = String(m.name || '').toLowerCase(), ph = String(m.phone || '').replace(/[^0-9]/g, '');
          if (nm.indexOf(q) >= 0) return true;
          if (qd && ph.indexOf(qd) >= 0) return true;
          return false;
        }).slice(0, 12);
        if (mems.length) {
          box.appendChild(el('div', 'cl-day', esc(t1('연락처'))));
          mems.forEach(function (m) { box.appendChild(clContactRow(m)); });
        }
      }
      clSelSyncBar();
    }
    try { window.LLANO_CALL_LOG = { tel: callLogTel, add: callLogAdd, list: function () { return CALLLOG; } }; } catch (eCLX) { }
    try { window.LLANO_TEL = { dial: telDial, open: telDialShow, hide: telDialHide, clean: telClean, state: function () { return TDL; } }; } catch (eTLX) { }
    try { window.LLANO_CALL_UI = { ring: ringIn, ringHide: ringHide, dirShow: callDirFxShow, dirHide: callDirFxHide }; } catch (eCUX) { }
    if ($('#clClearBtn')) $('#clClearBtn').addEventListener('click', function () {
      if (!CALLLOG.length) return;
      try { if (!window.confirm(t1('통화 기록을 모두 지울까요?'))) return; } catch (e) { }
      CALLLOG = []; callLogSave(); paintCallLog(); toast(t1('🕒 통화 기록을 지웠습니다'));
    });

    /* ══════════════════════════════════════════════════════════════════════
       📞 누구에게 전화할까요? — 상단 📞·📹 를 누르면 먼저 대상부터 고릅니다 (지시 #70606)
         · 친구·전화번호부(이름·번호 + 📞/📹) · 대화방 · 번호 직접 걸기
       ══════════════════════════════════════════════════════════════════════ */
    /* ══════════════════════════════════════════════════════════════════════
       📞 누구에게 전화할까요? — 2026-12-16 (#76954 · #76961 · #76970 · #76985) 초단순
         · 맨 위 검색창 1개: 이름·번호 어느 쪽으로도 바로 찾기 (번호를 다 넣으면 그 자리에서 걸기)
         · ⭐ 즐겨찾기: 누르면 위로 고정(이 기기에 저장) · 🕒 최근 통화는 맨 위
         · 사람 줄을 누르면 [📞 일반전화] [🎙️ 음성통화] [📹 화상통화] 세 버튼만 크게 뜹니다
       ══════════════════════════════════════════════════════════════════════ */
    var CALL_FAV_LS = 'llano.call.fav.v1';
    function callFavRead() {
      try { var a = JSON.parse(localStorage.getItem(CALL_FAV_LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function callFavSave(a) { try { localStorage.setItem(CALL_FAV_LS, JSON.stringify((a || []).slice(0, 40))); } catch (e) { } }
    function callFavKey(m) {
      var ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
      return String(m.id || '') || ('ph:' + ph);
    }
    /* ══════════════════════════════════════════════════════════════════════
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
    /* 눌린 요소에서 위로 올라가며 지정한 data-속성을 찾습니다(이름·번호 글자를 눌러도 줄 전체 클릭) */
    function pickUp(el, root, name) {
      var t = el;
      while (t && t !== root && t.nodeType === 1) {
        if (t.getAttribute && t.getAttribute(name) !== null) return t;
        t = t.parentNode;
      }
      return null;
    }
    /* 2026-12-17 (#77520) — [＋ 친구 추가]로 이 통화 창을 잠시 닫았을 때, 친구가 추가되면
       이 창을 그 사람의 3색 버튼(일반·음성·화상)으로 다시 띄우기 위한 표시 */
    var CALLPICK_RETURN = null;
    function callPicker(media, tab, preset) {
      CALLPICK_RETURN = null;   /* 새로 창을 열면 이전 '추가 후 돌아오기' 표시는 지움 */
      var isVid = media === 'video';
      /* 2026-12-17 — preset(친구·대화방)을 넘기면 목록·탭·검색 없이 그 사람의 3색 버튼 창만 바로 */
      var DIRECT = !!(preset && typeof preset === 'object');
      var oldPick = document.getElementById('callPick');
      if (oldPick) oldPick.remove();
      var fr = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers.slice(0) : [];
      var favs = callFavRead();
      var CALLL = (typeof CALLLOG !== 'undefined' && CALLLOG) ? CALLLOG : [];
      var TAB = (tab === 'room') ? 'room' : 'one';
      /* 2026-12-18 — 검색 입력칸은 기본으로 접힘. 🔍 버튼을 눌렀을 때만 열고 포커스합니다(모바일 키보드가 화면을 가리지 않게) */
      var qOpen = false;

      var box = document.createElement('div');
      box.id = 'callPick';
      box.className = 'cp2-scrim';
      box.innerHTML =
        '<div class="cp2-card" role="dialog" aria-modal="true" aria-label="' + esc(t1('전화 · 모임방')) + '">' +
          '<div class="cp2-head"><b>' + (isVid ? '📹' : '📞') + ' ' + esc(t1('누구에게 걸까요?')) + '</b>' +
            '<button type="button" class="cp2-hbtn" id="cp2SearchBtn" aria-label="' + esc(t1('이름 또는 번호로 찾기')) + '" aria-expanded="false" title="🔍 ' + esc(t1('이름 또는 번호로 찾기')) + '">🔍</button>' +
            '<button type="button" class="cp2-hbtn" id="cp2Pad" aria-label="' + esc(t1('번호 직접 걸기 (키패드)')) + '" title="☎ ' + esc(t1('번호 직접 걸기')) + '">☎</button>' +
            '<button type="button" class="cp2-x" id="cp2X" aria-label="' + esc(t1('닫기')) + '">✕</button></div>' +
          '<p class="cp2-sub" id="cp2Sub">' + esc(t1('이름을 누르면 📞 전화 · 📹 화상 두 버튼이 뜹니다')) + '</p>' +
          '<div class="cp2-tabs" id="cp2Tabs">' +
            '<button type="button" class="cp2-tab" data-tab="one">📞 ' + esc(t1('1:1 전화')) + '</button>' +
            '<button type="button" class="cp2-tab" data-tab="room">👥 ' + esc(t1('모임방')) + '</button>' +
          '</div>' +
          '<div class="cp2-search" id="cp2SearchWrap" hidden data-tapopen="off"><span aria-hidden="true">🔍</span>' +
            '<input id="cp2Q" type="search" autocomplete="off" enterkeyhint="search" placeholder="" aria-label="' + esc(t1('이름 또는 번호로 찾기')) + '">' +
            '<button type="button" class="cp2-clr" id="cp2Clr" aria-label="' + esc(t1('지우기')) + '" hidden>✕</button></div>' +
          '<div class="cp2-body" id="cp2Body"></div>' +
          '<div class="cp2-choose" id="cp2Choose" hidden>' +
            '<div class="cp2c-who"><span class="cp2c-ava" id="cp2cAva" hidden aria-hidden="true"></span><b id="cp2cName">—</b><i id="cp2cNum"></i></div>' +
            '<em class="cp2c-note" id="cp2cNote" hidden>📱 ' + esc(t1('앱 미가입 — 📞 전화는 일반전화로 바로 걸립니다')) + '</em>' +
            /* 2026-12-17 (#fixall) — 일반전화·음성·화상 3버튼 → 📞 전화 · 📹 화상 2버튼으로 통일 */
            '<button type="button" class="cp2c-b cp2k-tel" data-choose="tel"><span aria-hidden="true">📞</span><em class="cp2c-tx"></em></button>' +
            '<button type="button" class="cp2c-b cp2k-video" data-choose="video"><span aria-hidden="true">📹</span><em class="cp2c-tx"></em></button>' +
            '<button type="button" class="cp2c-back" id="cp2Back">← ' + esc(t1('목록으로')) + '</button>' +
          '</div>' +
          '<div class="cp2-guide" id="cp2Guide" hidden>' +
            '<b>😊 ' + esc(t1('앱 미가입 상태')) + '</b>' +
            '<p id="cp2GuideTx">' + esc(t1('음성·화상 통화는 라노에 가입해야 됩니다. 지금은 일반전화로 바로 걸 수 있어요.')) + '</p>' +
            '<button type="button" class="cp2c-b cp2k-tel" id="cp2GuideTel"><span aria-hidden="true">📞</span><em>' + esc(t1('일반전화 바로 걸기')) + '</em></button>' +
            '<button type="button" class="cp2c-b cp2k-inv" id="cp2GuideInv"><span aria-hidden="true">🔗</span><em>' + esc(t1('초대 링크 보내기')) + '</em></button>' +
            '<button type="button" class="cp2c-back" id="cp2GuideBack">← ' + esc(t1('목록으로')) + '</button>' +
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

      function refreshFr() {
        try { fr = (typeof snsMembers !== 'undefined' && snsMembers) ? snsMembers.slice(0) : []; } catch (e) { fr = []; }
      }
      /* 2026-12-17 (#77520) — 친구 0명일 때 안내 문구만 두지 않고, 그 자리에서 바로 누를 수 있는
         [＋ 친구 추가] · [📱 내 폰 연락처에서 가져오기] · [☎ 번호 직접] 큰 버튼 3개를 띄웁니다. */
      function emptyActsHtml(isSearch, raw) {
        return '<div class="cp2e">' +
          '<span class="cp2e-ico" aria-hidden="true">' + (isSearch ? '🔍' : '📇') + '</span>' +
          '<b class="cp2e-t">' + esc(isSearch ? t1('찾는 사람이 없습니다') : t1('아직 전화할 친구가 없어요')) + '</b>' +
          '<p class="cp2e-s">' + esc(isSearch
            ? t1('이 번호를 친구로 저장하면 음성·화상 통화를 바로 걸 수 있어요.')
            : t1('폰 연락처를 그대로 가져오면 이름·번호가 바로 친구가 되어 눌러서 걸 수 있습니다.')) + '</p>' +
          '<button type="button" class="cp2e-b cp2e-main" data-cpact="add" data-num="' + esc(raw || '') + '">＋ ' + esc(t1('친구 추가 (이름·번호 넣기)')) + '</button>' +
          '<button type="button" class="cp2e-b" data-cpact="contacts">📱 ' + esc(t1('내 폰 연락처에서 가져오기')) + '</button>' +
          '<button type="button" class="cp2e-b cp2e-ghost" data-cpact="pad">☎ ' + esc(t1('번호 직접 눌러 걸기')) + '</button>' +
          '</div>';
      }
      /* ＋ 친구 추가 — 이 창을 닫고 기존 '번호로 친구추가' 시트를 엽니다(번호는 미리 채워 둡니다).
         추가가 끝나면 snsAddFriend 가 CALLPICK_RETURN 을 보고 이 통화 창을 다시 띄웁니다. */
      function cpAddSheet(num) {
        var d = String(num || '').replace(/[^0-9]/g, '');
        CALLPICK_RETURN = { media: media, tab: TAB };
        close();
        try { openPhoneSheet('friend'); } catch (e) { }
        setTimeout(function () {
          try {
            if (d.length >= 9 && d.length <= 11 && $('#snsFriendPhone')) $('#snsFriendPhone').value = phoneDisp(d) || d;
            var nm = $('#snsFriendName');
            /* 2026-12-19 (v176-tapinput) — 번호 추가 창 자동 포커스 삭제 */
          } catch (e3) { }
        }, 150);
      }
      /* 📱 내 폰 연락처에서 가져오기 — 지원하면 즉시 연락처 고르기를 띄우고, 끝나면 이 창에 바로 채웁니다.
         미지원 브라우저는 안내 후 친구 추가 시트로 연결합니다. */
      function cpContacts() {
        var ok = false;
        try { ok = !!(navigator.contacts && navigator.contacts.select); } catch (e0) { ok = false; }
        if (!ok) {
          toast(t1('이 브라우저는 연락처 가져오기를 지원하지 않습니다 — 이름·번호를 직접 넣어 주세요'));
          cpAddSheet('');
          return;
        }
        toast('📱 ' + t1('연락처를 고르세요'));
        navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (list) {
          var added = 0;
          (list || []).forEach(function (c) {
            var nm = String((c && c.name && c.name[0]) || '').trim();
            var tel = String((c && c.tel && c.tel[0]) || '');
            var ph = phNorm(tel);
            if (!ph) return;
            if (snsMembers.some(function (m) { return phNorm(m.phone || '') === ph; })) return;
            try { snsUnmarkRemoved({ id: 'loc-' + ph, phone: ph }); } catch (eU) { }
            snsMembers.unshift({ id: 'loc-' + ph, name: nm || ('친구 ' + ph.slice(-4)), flag: '📱', role: t1('연락처에서 추가'), phone: ph, online: false });
            added++;
          });
          try { snsMembersSave(); } catch (eS) { }
          refreshFr();
          try { renderOne(); } catch (eR) { }
          try { renderFriendList(); } catch (eF) { }
          try { renderMembersBar(); } catch (eM) { }
          toast(added
            ? '📱 ' + t1('연락처 {n}명을 친구로 추가했습니다 — 눌러서 바로 거세요', { n: added })
            : t1('새로 추가할 번호가 없습니다'));
        }).catch(function () { toast(t1('연락처 가져오기를 취소했습니다')); });
      }

      function paintTabs() {
        tabs.querySelectorAll('[data-tab]').forEach(function (b) {
          b.classList.toggle('on', b.getAttribute('data-tab') === TAB);
          b.setAttribute('aria-selected', b.getAttribute('data-tab') === TAB ? 'true' : 'false');
        });
        var sb = box.querySelector('#cp2SearchBtn');
        var showSearch = (TAB === 'one' && qOpen);
        if (sb) {
          sb.hidden = (TAB !== 'one');
          sb.classList.toggle('on', showSearch);
          sb.setAttribute('aria-expanded', showSearch ? 'true' : 'false');
        }
        searchWrap.hidden = !showSearch;
      }
      /* 🔍 버튼을 사용자가 눌렀을 때만 검색 입력칸을 열고 포커스합니다 */
      function searchToggle(force) {
        var want = (typeof force === 'boolean') ? force : !qOpen;
        qOpen = !!want && (TAB === 'one');
        if (!qOpen) {
          if (qEl.value) {
            qEl.value = '';
            var c0 = box.querySelector('#cp2Clr'); if (c0) c0.hidden = true;
            try { renderOne(); } catch (eR0) { }
          }
          try { qEl.blur(); } catch (eB0) { }
        }
        paintTabs();
        if (qOpen) setTimeout(function () { try { qEl.focus(); } catch (eF0) { } }, 30);
      }
      function showList() {
        var g0 = box.querySelector('#cp2Guide');
        if (g0) g0.hidden = true;
        choose.hidden = true; body.hidden = false;
        tabs.hidden = false; foot.hidden = false;
        cur = null;
        paintTabs();
      }
      function showChoose(m) {
        cur = m;
        var isRoom = !!m.isRoom;
        var ph = isRoom ? '' : phoneOf(m);
        box.querySelector('#cp2cName').textContent = m.name || t1('친구');
        box.querySelector('#cp2cNum').textContent = isRoom ? t1('여러 사람 모임방 · 자동 번역 ON')
          : (ph ? phoneDisp(ph) : t1('번호 없음'));
        /* 2026-12-17 (#77288) — 3색 전화 창 위에 얼굴 사진 (사진이 있을 때만) */
        var avElC = box.querySelector('#cp2cAva');
        var avUrlC = isRoom ? '' : snsAvatarOf(m);
        if (avElC) {
          avElC.hidden = !avUrlC;
          avElC.classList.toggle('has-img', !!avUrlC);
          avElC.innerHTML = avUrlC ? avaSlotHtml(avUrlC, '') : '';
        }
        /* 2026-12-17 (#fixall) — 📞 전화 · 📹 화상 2버튼 — 회원이면 바로 무료 통화, 비회원이면 일반전화/초대 링크 */
        var bTel = choose.querySelector('[data-choose="tel"]');
        var bVi = choose.querySelector('[data-choose="video"]');
        var isMemberC = isRoom ? true : callIsMember(m);
        if (bTel) {
          bTel.hidden = false;
          bTel.querySelector('.cp2c-tx').textContent = isRoom ? t1('음성 회의')
            : (isMemberC ? t1('전화 (무료 음성통화)') : t1('전화 (일반전화)'));
        }
        if (bVi) {
          bVi.hidden = false;
          bVi.querySelector('.cp2c-tx').textContent = isRoom ? t1('화상 회의')
            : (isMemberC ? t1('화상 (무료 화상통화)') : t1('화상 (초대 링크 보내기)'));
        }
        var guide = box.querySelector('#cp2Guide');
        if (guide) guide.hidden = true;
        var note = box.querySelector('#cp2cNote');
        if (note) note.hidden = isRoom || !!(m.id && String(m.id).indexOf('loc-') !== 0) || !!(m.id && String(m.id).indexOf('me-') !== 0) || callIsMember(m);
        var bk = box.querySelector('#cp2Back');
        if (bk) bk.hidden = DIRECT;   /* 바로 띄운 3버튼 창에는 '← 목록으로'가 없습니다 */
        choose.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
      }
      /* 😊 비회원 — 음성·화상을 눌렀을 때만: 일반전화 바로 / 초대 링크 */
      function callIsMember(m) {
        if (!m) return false;
        var id = String(m.id || '');
        if (!id) return false;
        return id.indexOf('loc-') !== 0 && id.indexOf('me-') !== 0;
      }
      function showJoinGuide(m) {
        var g = box.querySelector('#cp2Guide');
        if (!g) return;
        cur = m;
        var telB = g.querySelector('#cp2GuideTel');
        if (telB) telB.hidden = !phoneOf(m);
        var gbk = g.querySelector('#cp2GuideBack');
        if (gbk) gbk.hidden = DIRECT;
        choose.hidden = true; g.hidden = false; body.hidden = true; tabs.hidden = true;
        searchWrap.hidden = true; foot.hidden = true;
      }
      function friendInviteUrl(m) {
        var nick = (S && S.profile && S.profile.nick) ? S.profile.nick : '라노';
        var rm = 'dm-' + (m && m.id ? m.id : '');
        return location.origin + '/ai/?invite=' + encodeURIComponent(nick) +
          '&room=' + encodeURIComponent(rm) + '&install=1';
      }
      function sendFriendInvite(m) {
        var u = friendInviteUrl(m);
        var ph = phoneOf(m);
        if (ph) {
          var txt = '[' + ((S && S.profile && S.profile.nick) || '라노') + '] 라노에서 통화해요! 아래 링크를 누르면 설치 없이 바로 연결됩니다 👉 ' + u;
          var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
          try {
            location.href = 'sms:' + ph + (ios ? '&' : '?') + 'body=' + encodeURIComponent(txt);
            toast('💬 ' + t1('초대 문자를 준비했습니다'));
            return;
          } catch (e) { }
        }
        try {
          navigator.clipboard.writeText(u).then(function () { toast('🔗 ' + t1('초대 링크를 복사했습니다')); },
            function () { toast('🔗 ' + u); });
        } catch (e2) { toast('🔗 ' + u); }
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
        var av = snsAvatarOf(m);
        return '<div class="cp2-row" data-m="' + esc(String(m.id)) + '">' +
          '<button type="button" class="cp2-star" data-fav="' + esc(callFavKey(m)) + '" aria-label="' + esc(t1('즐겨찾기')) + '" aria-pressed="false">⭐</button>' +
          '<button type="button" class="cp2-main" data-open="' + esc(String(m.id)) + '">' +
            '<span class="cp2-face' + (av ? ' has-img' : '') + '" aria-hidden="true">' + avaSlotHtml(av, m.flag || '👤') + '</span>' +
            '<span class="cp2-who"><b>' + esc(m.name || t1('친구')) + '</b><i>' + esc(disp) + '</i></span>' +
            '<i class="cp2-go" aria-hidden="true">▸</i>' +
          '</button></div>';
      }

      /* ① 1:1 전화 목록 */
      function renderOne() {
        refreshFr();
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
            var rmC = null;
            try { rmC = (typeof callLogMember === 'function') ? callLogMember(r) : null; } catch (eRM) { rmC = null; }
            var avR = rmC ? snsAvatarOf(rmC) : '';
            html += '<div class="cp2-row" data-rec="' + i + '">' +
              '<button type="button" class="cp2-main" data-redial="' + i + '">' +
                '<span class="cp2-face' + (avR ? ' has-img' : '') + '" aria-hidden="true">' + avaSlotHtml(avR, rmC ? (rmC.flag || '👤') : '📞') + '</span>' +
                '<span class="cp2-who"><b>' + esc(r.name || (phR ? phoneDisp(phR) : t1('알 수 없는 번호'))) + '</b>' +
                '<i>' + esc(callLogKindLabel(r) + ' · ' + callLogWhen(r.at)) + '</i></span>' +
                '<i class="cp2-go" aria-hidden="true">' + callLogKindIcon(r) + '</i>' +
              '</button>' +
              (phR ? '<button type="button" class="cp2-qd" data-qdial="' + i + '" aria-label="' + esc(t1('일반전화 바로 걸기')) + '" title="' + esc(t1('일반전화 바로 걸기')) + '">📞</button>' : '') +
              '</div>';
          });
        }
        var direct = (qd.length >= 9 && qd.length <= 11) ? qd : '';
        if (direct) {
          html += '<div class="cp2-dial"><b>' + esc(phoneDisp(direct) || direct) + '</b>' +
            '<button type="button" data-dial="' + esc(direct) + '">📞 ' + esc(t1('바로 걸기')) + '</button></div>';
          /* 2026-12-17 (#77520) — 번호만 입력해도 [친구로 저장하고 음성·화상으로 걸기]·[초대 링크]를 한 자리에서 */
          if (!list.length) {
            html += '<div class="cp2-dial2">' +
              '<button type="button" data-cpact="addnum" data-num="' + esc(direct) + '">＋ ' + esc(t1('이 번호로 친구 추가')) + '</button>' +
              '<button type="button" data-cpact="invnum" data-num="' + esc(direct) + '">🔗 ' + esc(t1('이 번호로 초대 링크')) + '</button>' +
              '</div>';
          }
        }
        var favCount = list.filter(isFav).length;
        if (favCount) html += '<div class="cp2-h">⭐ ' + esc(t1('즐겨찾기')) + '</div>';
        list.forEach(function (m) { if (isFav(m)) html += rowHtml(m).replace('class="cp2-row"', 'class="cp2-row fav"'); });
        if (favCount && list.length > favCount) html += '<div class="cp2-h">👥 ' + esc(t1('친구')) + '</div>';
        list.forEach(function (m) { if (!isFav(m)) html += rowHtml(m); });
        if (!list.length) {
          /* 2026-12-17 (#77520) — 친구 0명: 글자만 있는 안내 대신 바로 누를 수 있는 큰 버튼을 그 자리에 */
          if (!q) html += emptyActsHtml(false, '');
          else if (!direct) html += emptyActsHtml(true, q);
          else html += '<div class="cp2-empty">' + esc(t1('이 번호로 저장된 친구는 아직 없습니다')) + '</div>';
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
          '<input id="cp2NewName" type="text" maxlength="24" autocomplete="off" placeholder="" aria-label="' + esc(t1('모임방 이름')) + '">' +
          '<button type="button" class="n-ok" id="cp2NewOk">' + esc(t1('만들기')) + '</button>' +
          '<button type="button" class="n-no" id="cp2NewNo" aria-label="' + esc(t1('취소')) + '">✕</button>' +
          '</div>';
        html += '<div class="cp2-h">👥 ' + esc(t1('내 모임방')) + ' (' + rooms.filter(function (r) { return r.mine; }).length + ')</div>';
        var mineHtml = '', preHtml = '';
        rooms.forEach(function (rm, i) {
          var row = '<div class="cp2-row room" data-roomrow="' + i + '">' +
            '<span class="cp2-ava" aria-hidden="true">👥</span>' +
            '<button type="button" class="cp2-main" data-roompick="' + i + '">' +
              '<span class="cp2-who"><b>' + esc(rm.name) + '</b></span>' +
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
          if (row) { row.hidden = false; }   /* 2026-12-19 (v176-tapinput) — 자동 포커스 삭제 */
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
        var g1 = box.querySelector('#cp2Guide');
        if (g1) g1.hidden = true;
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
      /* ☎ 2026-12-17 (#77402) — 키패드로 번호를 직접 눌러 바로 걸기 */
      if (box.querySelector('#cp2Pad')) box.querySelector('#cp2Pad').addEventListener('click', function () {
        var pre = String(qEl.value || '').replace(/[^0-9+]/g, '');
        close();
        try { dialPadOpen(pre); } catch (e) { }
      });
      var sBtn0 = box.querySelector('#cp2SearchBtn');
      if (sBtn0) sBtn0.addEventListener('click', function () { searchToggle(); });
      tabs.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== tabs && !t.getAttribute) t = t.parentNode;
        var tb = t && t.getAttribute ? t.getAttribute('data-tab') : '';
        if (!tb || tb === TAB) return;
        TAB = tb;
        qOpen = false;
        if (qEl.value) { qEl.value = ''; var c1 = box.querySelector('#cp2Clr'); if (c1) c1.hidden = true; }
        try { qEl.blur(); } catch (eB1) { }
        render();
      });

      body.addEventListener('click', function (ev) {
        /* 2026-12-17 (#77520) — 빈 목록·번호 입력에서 바로 뜨는 액션 버튼 */
        var hitAct = pickUp(ev.target, body, 'data-cpact');
        if (hitAct) {
          var act = hitAct.getAttribute('data-cpact');
          var anum = hitAct.getAttribute('data-num') || '';
          if (act === 'add') { cpAddSheet(anum || (TAB === 'one' ? String(qEl.value || '') : '')); return; }
          if (act === 'addnum') { cpAddSheet(anum); return; }
          if (act === 'contacts') { cpContacts(); return; }
          if (act === 'invnum') {
            close();
            try { sendFriendInvite({ id: 'loc-' + anum, name: '', phone: anum }); } catch (eIN) { }
            return;
          }
          if (act === 'pad') {
            var preP = String(qEl.value || '').replace(/[^0-9+]/g, '');
            close();
            try { dialPadOpen(preP); } catch (ePD) { }
            return;
          }
        }
        var hitFav = pickUp(ev.target, body, 'data-fav');
        var hitOpen = pickUp(ev.target, body, 'data-open');
        var hitRoom = pickUp(ev.target, body, 'data-roompick');
        var hitRedial = pickUp(ev.target, body, 'data-redial');
        var hitDial = pickUp(ev.target, body, 'data-dial');
        var hitQd = pickUp(ev.target, body, 'data-qdial');
        var t = hitFav || hitOpen || hitRoom || hitRedial || hitDial || hitQd;
        if (!t) return;

        /* 📞 최근 통화 줄의 전화기 버튼 — 그 번호로 곧바로 일반전화 */
        var qd = hitQd ? hitQd.getAttribute('data-qdial') : '';
        if (qd !== null && qd !== undefined && qd !== '') {
          var rq = CALLL[Number(qd)];
          if (!rq) return;
          var phq = digits(rq.phone || '');
          if (!phq) { toast(t1('번호가 없습니다')); return; }
          close();
          try { telDial(rq.name || '', rq.phoneText || phoneDisp(phq) || phq, phq); } catch (eQ) { try { location.href = 'tel:' + phq; } catch (eQ2) { } }
          return;
        }

        var favKey = hitFav ? hitFav.getAttribute('data-fav') : '';
        if (favKey) {
          var idx = favs.indexOf(favKey);
          if (idx >= 0) favs.splice(idx, 1); else favs.unshift(favKey);
          callFavSave(favs);
          renderOne();
          return;
        }
        var openId = hitOpen ? hitOpen.getAttribute('data-open') : '';
        if (openId) {
          var mm = fr.filter(function (x) { return String(x.id) === String(openId); })[0];
          if (mm) showChoose(mm);
          return;
        }
        var rp = hitRoom ? hitRoom.getAttribute('data-roompick') : '';
        if (rp !== null && rp !== undefined && rp !== '') {
          var rm = roomList()[Number(rp)];
          if (rm) showChoose({ id: rm.id, name: rm.name, isRoom: true });
          return;
        }
        var rd = hitRedial ? hitRedial.getAttribute('data-redial') : '';
        if (rd !== null && rd !== undefined && rd !== '') {
          var rr = CALLL[Number(rd)];
          if (!rr) return;
          close();
          try { callLogRedial(rr); } catch (e5) { }
          return;
        }
        var num = hitDial ? hitDial.getAttribute('data-dial') : '';
        if (num) {
          close();
          try { telDial('', phoneDisp(num) || num, num); } catch (e3) { try { location.href = 'tel:' + num; } catch (e4) { } }
        }
      });

      var guideEl = box.querySelector('#cp2Guide');
      if (guideEl) {
        guideEl.querySelector('#cp2GuideBack').addEventListener('click', function () { showList(); });
        guideEl.querySelector('#cp2GuideTel').addEventListener('click', function () {
          var m = cur;
          if (!m) return;
          callTel(m);
        });
        guideEl.querySelector('#cp2GuideInv').addEventListener('click', function () {
          if (cur) sendFriendInvite(cur);
        });
      }
      choose.addEventListener('click', function (ev) {
        var tB = pickUp(ev.target, choose, 'data-choose');
        var what = tB ? tB.getAttribute('data-choose') : '';
        if (!what || !cur) return;
        if (cur.isRoom) {
          if (what === 'tel') callRoom(cur, 'audio');
          else if (what === 'video') callRoom(cur, 'video');
          return;
        }
        /* 2026-12-17 (#fixall) — 📞 전화: 회원=무료 음성통화 / 비회원=일반전화(tel:)
           📹 화상: 회원=바로 화상통화 / 비회원=설치 없는 초대 링크 */
        if (what === 'tel') {
          if (callIsMember(cur)) callVoice(cur);
          else {
            if (!phoneOf(cur)) { toast(t1('번호가 없습니다 — 초대 링크로 보내 주세요')); sendFriendInvite(cur); return; }
            callTel(cur);
          }
        } else if (what === 'video') {
          if (callIsMember(cur)) callVideo(cur);
          else sendFriendInvite(cur);
        }
      });

      render();
      if (DIRECT) { try { showChoose(preset); } catch (eD) { } }
    }

    function openFriendList() {
      closeSheets();
      /* 2026-12-16 — 별도 창 대신 SNS 톡의 [👥 친구] 화면으로 바로 갑니다 */
      try { switchMode('sns'); } catch (e) { }
      snsShowTab('friends');
    }

    /* ══════════════════════════════════════════════════════════════
       📞 번호 가입·친구추가 · 고유 계정(기기/번호 변경에도 대화 유지) · 🔒 영구 보존 (2026-12-15)
       ══════════════════════════════════════════════════════════════ */
    var ACCT_LS = 'llano.sns.acct.v1';
    var ACCT = null;
    try { ACCT = JSON.parse(localStorage.getItem(ACCT_LS) || 'null'); } catch (e) { ACCT = null; }
    if (!ACCT || typeof ACCT !== 'object') ACCT = {};
    function acctSave() { if(llMoveAccount!==ACCT.id){llMoveAccount=ACCT.id;if(window.LlanoTransfer)window.LlanoTransfer.lock();} try { localStorage.setItem(ACCT_LS, JSON.stringify(ACCT)); } catch (e) {} }
    function phNorm(v) {
      var d = String(v || '').replace(/[^0-9]/g, '');
      if (d.indexOf('82') === 0 && d.length >= 12) d = '0' + d.slice(2);
      return (d.length >= 9 && d.length <= 11 && d.charAt(0) === '0') ? d : '';
    }
    function phFmt(d) {
      d = String(d || '');
      if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
      if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
      return d;
    }
    function acctPaint() {
      var nm = $('#snsMyName'), ph = $('#snsMyPhone'), cd = $('#snsAcctCode'), bx = $('#snsAcctBox');
      if (nm && !nm.value) nm.value = ACCT.name || shareMyName() || '';
      if (ph && !ph.value) ph.value = ACCT.phone ? phFmt(ACCT.phone) : '';
      if (cd) cd.value = ACCT.code || '';
      if (bx) {
        bx.innerHTML = ACCT.id
          ? '✅ 가입됨 · <b>' + esc(ACCT.name || '') + '</b> · 번호 ' + esc(ACCT.phone ? phFmt(ACCT.phone) : '미등록') +
            '<br><span style="font-size:11.5px;font-weight:600;color:#475569">서버에 저장된 내 계정 · 친구 ' + ((ACCT.friends || []).length) + '명 · 대화는 기기를 바꿔도 이어집니다(14일 기준).</span>'
          : '아직 가입 전입니다. 이름과 번호를 넣고 [📲 내 번호로 가입·저장]을 눌러 주세요.';
      }
      try { paintMyAvatarUi(); } catch (eAv1) { }
    }
    function openPhoneSheet(tab) {
      closeSheets();
      if ($('#snsPhTitle')) $('#snsPhTitle').textContent = '📞 번호로 가입 · 친구추가';
      if ($('#snsPhSub')) $('#snsPhSub').innerHTML = '전화번호만 넣으면 <b>친구를 찾아 1:1 톡방을 바로 열고 통화까지</b> 걸 수 있습니다.';
      if ($('#sheetSnsPhone')) $('#sheetSnsPhone').hidden = false;
      snsPhTab(tab || 'me');
      acctPaint();
    }
    try { window.LLANO_OPEN_ACCOUNT = openPhoneSheet; } catch (eOP0) { }   /* 2027-01-02 — 「내 정보」(openProfile)에서 이 화면을 엽니다 */
    function snsPhTab(t) {
      $$('#snsPhTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-phtab') === t); });
      if ($('#phPaneMe')) $('#phPaneMe').hidden = t !== 'me';
      if ($('#phPaneFriend')) $('#phPaneFriend').hidden = t !== 'friend';
      try { paintMyAvatarUi(); } catch (eAv2) { }
      try { avaPaintAddPreview(); } catch (eAv3) { }
    }
    function snsJoin(withPhone) {
      var nm = ($('#snsMyName') && $('#snsMyName').value || '').trim();
      var raw = ($('#snsMyPhone') && $('#snsMyPhone').value || '').trim();
      var ph = raw ? phNorm(raw) : '';
      if (!nm) { toast('이름을 넣어 주세요'); return; }
      if (raw && !ph) { toast('전화번호를 010-0000-0000 형식으로 넣어 주세요'); return; }
      /* 2027-01-02 — 「내 정보」 한 화면: 이름을 프로필 이름(호칭)에도 바로 저장 */
      try { if (S.profile.nick !== nm) { S.profile.nick = nm; save(LS.profile, S.profile); updateWho(); } } catch (ePJ0) { }
      toast(withPhone ? '📲 내 번호로 가입 중…' : '🔁 번호 변경 중…');
      if (withPhone === 'change' && ACCT.id) {
        sharePost('/ai/sns/members', { action: 'phone', id: ACCT.id, phone: ph }).then(function (j) {
          if (!j || !j.ok) { toast((j && j.message) || '번호를 바꾸지 못했습니다'); return; }
          ACCT.phone = ph;
          if (j.me && j.me.id) ACCT.id = j.me.id;
          acctSave(); acctPaint();
          if (j.members) { shareMergeMembers(j.members); renderMembersBar(); }
          toast('🔁 번호를 ' + (ph ? phFmt(ph) : '비움') + ' 으로 바꿨습니다 — 계정·대화는 그대로입니다');
        });
        return;
      }
      sharePost('/ai/sns/members', { action: 'join', id: ACCT.id || '', name: nm, phone: ph, role: 'LLANO 회원', flag: '✨', avatar: myAvatarUrl() })
        .then(function (j) {
          if (!j || !j.ok) { toast((j && j.message) || '가입하지 못했습니다 — 잠시 뒤 다시 시도해 주세요'); return; }
          ACCT = { id: j.me.id, name: j.me.name, phone: ph, code: j.me.code, friends: j.friends || [], avatar: j.me.avatar || myAvatarUrl() };
          try { S.profile.nick = j.me.name || nm; save(LS.profile, S.profile); updateWho(); } catch (ePJ1) { }
          acctSave(); acctPaint();
          if (j.members) { shareMergeMembers(j.members); renderMembersBar(); }
          toast('✅ 가입 완료 · 계정 코드 ' + j.me.code + ' — 다른 기기에서 이 코드로 복구하세요');
        });
    }
    function snsRestore(code) {
      var c = String(code || ($('#snsAcctCode') && $('#snsAcctCode').value) || '').trim();
      if (!c) { toast('계정 코드(LN-XXXX-XXXX)를 넣어 주세요'); return; }
      toast('🔑 계정 대화·친구를 불러오는 중…');
      sharePost('/ai/sns/members', { action: 'code', code: c, phone: ($('#snsMyPhone') && $('#snsMyPhone').value) || '' })
        .then(function (j) {
          if (!j || !j.ok) { toast((j && j.message) || '그 계정 코드로 저장된 대화를 찾지 못했습니다'); return; }
          ACCT = { id: j.me.id, name: j.me.name, code: j.me.code, phone: phNorm(j.me.phone) || '', friends: j.friends || [], avatar: j.me.avatar || '' };
          if (j.me.avatar) { try { S.profile.avatar = j.me.avatar; save(LS.profile, S.profile); } catch (eAv0) { } }
          acctSave();
          if ($('#snsMyName')) $('#snsMyName').value = ACCT.name || '';
          if ($('#snsMyPhone') && ACCT.phone) $('#snsMyPhone').value = phFmt(ACCT.phone);
          acctPaint();
          (j.friends || []).forEach(function (f) { addFriendMember(f); });
          (j.rooms || []).forEach(function (r) {
            if (r && r.id && !snsRooms.some(function (x) { return x.id === r.id; })) snsRooms.push({ id: r.id, title: r.title || ('💬 ' + r.id), sub: r.sub || '복구된 대화방', msgs: [] });
          });
          if (j.members) shareMergeMembers(j.members);
          saveSns(); renderSns();
          toast('🔑 복구 완료 — 친구 ' + (j.friends || []).length + '명 · 대화방을 이어서 씁니다');
        });
    }
    var llMoveAccount=ACCT.id;
    (function contactDiscovery(){
      var el=function(k){return document.getElementById('ct'+k);};
      if(!el('Send')){
        /* v196 0원 배포: contact-api 서버 미배포 → Twilio 패널 없이 파일 가져오기/보관함만 연결, 서버 동작은 안내 */
        if(typeof window!=='undefined'&&window.LlanoTransfer)window.LlanoTransfer.init(function(){return ACCT.id;},function(){renderFriendList();snsPaintRooms();},async function(){return {summary:'현재 서버 연동 준비 중입니다.'};},function(){toast('휴대폰 주소록 자동 연결은 현재 서버 연동 준비 중입니다.');},function(f){
          var m=snsMembers.find(function(x){return x.id===f.id;});
          if(m&&!snsIsRemoved(m)){snsShowTab('rooms');openMemberDm(m,true);}
        });
        return;
      }
      var key='llano.contacts.195',busy=false,last=0;
      function session(){try{var x=JSON.parse(localStorage.getItem(key));if(x&&x.id===ACCT.id)return x;}catch(e){}return {};}
      function show(s){el('Status').textContent=s;}
      async function api(action,data){
        var id=ACCT.id,auth=session().token;
        if(!id)throw Error('먼저 본인 번호로 라노원에 가입하세요.');
        if(!auth&&!['send','verify'].includes(action))throw Error('본인 인증을 먼저 해 주세요.');
        var r=await fetch('/contact-api/'+action,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:auth||''},body:JSON.stringify(data||{})});
        if(id!==ACCT.id)throw Error('계정이 변경되었습니다.');
        var d=await r.json();
        if(!r.ok)throw Error(({SMS:'문자 발송 또는 인증 실패',ACCOUNT:'현재 가입 계정의 번호를 확인하세요.',LOGIN:'다시 인증하세요.',CONSENT:'전화번호로 찾기를 활성화하세요.',LIMIT:'요청 한도에 도달했습니다. 잠시 후 다시 시도하세요.',CONFIG:'문자 서비스가 설정되지 않았습니다.'})[d.error]||'서버 연결을 확인하세요.');
        return d;
      }
      function bind(k,fn){el(k).onclick=async function(){
        if(busy)return;busy=true;
        try{await fn();}catch(e){show(e.message||'요청 실패');}finally{busy=false;}
      };}
      function identity(){var phone=phNorm(el('Phone').value);if(!/^010\d{8}$/.test(phone))throw Error('010 번호 11자리를 확인하세요.');return {id:ACCT.id,phone:phone};}
      bind('Send',async function(){await api('send',identity());show('문자를 확인하세요.');});
      bind('Check',async function(){var x=identity();x.code=el('Otp').value.trim();var d=await api('verify',x);localStorage.setItem(key,JSON.stringify(d));el('Otp').value='';el('Phone').value='';show('인증 완료 · 검색 동의를 선택하고 활성화하세요.');});
      bind('Enable',async function(){if(!el('Agree').checked)throw Error('검색 동의가 필요합니다.');await api('enable',{consent:true});show('활성화 완료 · 전체 동기화 또는 연락처 선택을 누르세요.');});
      bind('Pair',async function(){var p=await api('pair');el('Launch').href='intent://pair?code='+p.code+'#Intent;scheme=llanocontacts;package=kr.co.llano.app;end';el('Launch').hidden=false;show('3분 안에 아래 앱 열기를 누르세요.');});
      async function refresh(){
        var d=await api('list'),n=0;
        d.friends.forEach(function(f){if(!snsIsRemoved(f)&&!snsMembers.some(function(m){return m.id===f.id;})){if(addFriendMember({id:f.id,name:f.name,role:'연락처 친구'}))n++;}});
        renderMembersBar();renderFriendList();last=Date.now();show('전체 일치 '+d.friends.length+'명 · 새로 추가 '+n+'명');return d.friends;
      }
      bind('List',refresh);
      bind('Pick',async function(){
        if(!navigator.contacts||!navigator.contacts.select)throw Error('이 브라우저에서는 안드로이드 앱 연결을 이용하세요.');
        var rows=await navigator.contacts.select(['tel'],{multiple:true}),phones=new Set();
        rows.forEach(function(r){(r.tel||[]).forEach(function(t){var p=phNorm(t);if(/^010\d{8}$/.test(p))phones.add(p);});});
        await fromNumbers(phones);
      });
      async function fromNumbers(phones){
        var who=ACCT.id;
        if(!who||!session().token)throw Error('휴대폰 주소록 자동 연결 설정에서 먼저 인증하고 검색을 활성화하세요.');
        var ids=[];
        for(var p of phones){var h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('p:'+p));ids.push('u-'+Array.from(new Uint8Array(h).slice(0,6),function(x){return x.toString(16).padStart(2,'0');}).join(''));}
        for(var i=0;i<ids.length;i+=80){
          if(who!==ACCT.id)throw Error('계정이 변경되었습니다.');
          await api('sync',{ids:ids.slice(i,i+80)});
        }
        if(who!==ACCT.id)throw Error('계정이 변경되었습니다.');
        var hits=await refresh();
        var selected=new Set(ids);
        var found=hits.filter(function(f){return selected.has(f.id)&&!snsIsRemoved(f);});
        return {summary:'선택한 번호 중 '+found.length+'명 일치',friend:found.length===1?found[0]:null};
      }
      if(typeof window!=='undefined'&&window.LlanoTransfer)window.LlanoTransfer.init(function(){return ACCT.id;},function(){renderFriendList();snsPaintRooms();},fromNumbers,function(){openPhoneSheet('friend');var panel=el('Phone').closest('details');panel.open=true;panel.scrollIntoView();},function(f){
        var m=snsMembers.find(function(x){return x.id===f.id;});
        if(m&&!snsIsRemoved(m)){snsShowTab('rooms');openMemberDm(m,true);}
      });
      bind('Off',async function(){if(!confirm('자동 친구 연결을 해제할까요? 기존 기기 친구 목록은 그대로 남습니다.'))return;
        await api('remove');localStorage.removeItem(key);el('Launch').hidden=true;el('Agree').checked=false;show('해제 완료 · 기존 기기 친구는 목록에서 삭제할 수 있습니다.');});
      function update(){if(!busy&&session().token&&Date.now()-last>15000&&!document.hidden)el('List').click();}
      document.addEventListener('visibilitychange',update);setTimeout(update,2000);
    })();
    function addFriendMember(f) {
      if (!f || !f.id) return null;
      if (snsIsRemoved(f)) return null;   /* 2026-12-16 — 사용자가 지운 친구는 서버 목록에서 다시 와도 넣지 않음 */
      var cur = snsMembers.filter(function (m) { return m.id === f.id; })[0];
      if (cur) {
        if (f.name) cur.name = f.name;
        if (f.phoneFull || f.phone) cur.phone = f.phoneFull || f.phone;
        if (f.role) cur.role = f.role;
        if (f.avatar !== undefined) cur.avatar = f.avatar || '';
        if (f.favAvatar !== undefined) cur.favAva = f.favAvatar || '';
        snsMembersSave();
        return cur;
      }
      var m = { id: f.id, name: f.name || '친구', flag: f.flag || '📞', role: f.role || '번호로 추가한 친구', phone: f.phoneFull || f.phone || '', online: false,
        avatar: f.avatar || '', favAva: f.favAvatar || '' };
      snsMembers.unshift(m);
      snsMembersSave();
      return m;
    }
    /* 📱 휴대폰 연락처에서 이름·전화번호 가져오기 (안드로이드 크롬 Contact Picker · #76471) */
    function contactsPickAdd() {
      try {
        if (!(navigator.contacts && navigator.contacts.select)) {
          toast(t1('이 브라우저는 연락처 가져오기를 지원하지 않습니다 — 이름·번호를 직접 넣어 주세요'));
          openPhoneSheet('friend');
          return;
        }
      } catch (e0) { openPhoneSheet('friend'); return; }
      toast('📱 ' + t1('연락처를 고르세요'));
      navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (list) {
        var added = 0;
        (list || []).forEach(function (c) {
          var nm = String((c && c.name && c.name[0]) || '').trim();
          var tel = String((c && c.tel && c.tel[0]) || '');
          var ph = phNorm(tel);
          if (!ph) return;
          if (snsMembers.some(function (m) { return phNorm(m.phone || '') === ph; })) return;
          try { snsUnmarkRemoved({ id: 'loc-' + ph, phone: ph }); } catch (eU0) { }
          snsMembers.unshift({ id: 'loc-' + ph, name: nm || ('친구 ' + ph.slice(-4)), flag: '📱', role: t1('연락처에서 추가'), phone: ph, online: false });
          added++;
        });
        if (added) {
          try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e1) { }
          try { renderFriendList(); } catch (e2) { }
          try { renderMembersBar(); } catch (e3) { }
          toast('📱 ' + t1('연락처 {n}명을 친구로 추가했습니다', { n: added }));
        } else {
          toast(t1('새로 추가할 번호가 없습니다'));
        }
      }).catch(function () { toast(t1('연락처 가져오기를 취소했습니다')); });
    }
    function snsAddFriend() {
      var nm = ($('#snsFriendName') && $('#snsFriendName').value || '').trim();
      var raw = ($('#snsFriendPhone') && $('#snsFriendPhone').value || '').trim();
      var ph = phNorm(raw);
      if (!ph) { toast('친구 전화번호만 넣어 주세요 (010-0000-0000)'); return; }
      if (!nm) nm = '친구 ' + ph.slice(-4);
      var hits = $('#snsFriendHits');
      if (hits) hits.innerHTML = '<div style="color:#475569;font-weight:700">친구 번호를 확인하는 중…</div>';
      sharePost('/ai/sns/members', { action: 'friend', id: ACCT.id || '', friend: { name: nm, phone: ph } })
        .then(function (j) {
          if (!j || !j.ok) {
            /* 2026-12-16 (#76471) — 서버에 닿지 않아도 이 기기에는 저장해 바로 전화를 걸 수 있게 */
            try { snsUnmarkRemoved({ id: 'loc-' + ph, phone: ph }); } catch (eU1) { }
            var memL = addFriendMember({ id: 'loc-' + ph, name: nm, phone: ph, role: t1('이 기기에 저장') });
            if (memL) try { snsApplyPendingAddAva(memL); } catch (eAVL) { }
            if (memL && CALLPICK_RETURN) {
              var crL = CALLPICK_RETURN; CALLPICK_RETURN = null;
              try { closeSheets(); } catch (eCL1) { }
              try { callPicker(crL.media || 'video', crL.tab || 'one', memL); return; } catch (eCL2) { }
            }
            if (memL) {
              try { renderMembersBar(); } catch (eL1) { }
              try { renderFriendList(); } catch (eL2) { }
              if (hits) {
                hits.innerHTML = '<div class="hit-card">' +
                  '<span>✅ <b>' + esc(nm) + '</b> · ' + esc(phFmt(ph)) + ' — ' + esc(t1('이 기기에 저장했습니다(서버 연결 없음)')) + '</span>' +
                  '<button type="button" id="snsHitTel">📱 ' + esc(t1('일반전화')) + '</button>' +
                  '<button type="button" id="snsHitTalk2">💬 ' + esc(t1('톡 열기')) + '</button></div>';
                if ($('#snsHitTel')) $('#snsHitTel').addEventListener('click', function () { closeSheets(); try { telDial(nm, phFmt(ph), ph); } catch (eT) { } });
                if ($('#snsHitTalk2')) $('#snsHitTalk2').addEventListener('click', function () { closeSheets(); switchMode('sns'); openMemberDm(memL); });
              }
              toast('✅ ' + t1('{who}님을 이 기기에 저장했습니다', { who: nm }));
              return;
            }
            if (hits) hits.innerHTML = '<div style="color:#b91c1c;font-weight:800">' + esc((j && j.message) || '친구를 추가하지 못했습니다') + '</div>';
            return;
          }
          var f = j.friend || { id: '', name: nm, phone: phFmt(ph) };
          try { snsUnmarkRemoved({ id: f.id || ('loc-' + ph), phone: ph }); } catch (eU2) { }
          var mem = addFriendMember(f) || f;
          try { snsApplyPendingAddAva(mem); } catch (eAVS) { }
          if (j.members) shareMergeMembers(j.members);
          /* 2026-12-17 (#77520) — [📹 화상·전화] 대상자 창에서 [＋ 친구 추가]로 온 경우,
             추가된 그 사람의 3색 통화 버튼을 바로 다시 띄워 고른 뒤 바로 걸 수 있게 */
          if (CALLPICK_RETURN) {
            var crA = CALLPICK_RETURN; CALLPICK_RETURN = null;
            try { closeSheets(); } catch (eCA1) { }
            try { callPicker(crA.media || 'video', crA.tab || 'one', mem); return; } catch (eCA2) { }
          }
          openMemberDm(mem);
          renderMembersBar();
          if (hits) {
            hits.innerHTML = '<div class="hit-card">' +
              '<span>✅ <b>' + esc(f.name) + '</b> · ' + esc(f.phone || phFmt(ph)) + ' — 1:1 톡방을 열었습니다' + (j.created ? ' (새로 등록)' : '') + '</span>' +
              '<button type="button" id="snsHitCall">📞 바로 통화</button>' +
              '<button type="button" id="snsHitTalk">💬 톡 열기</button>' +
              '<button type="button" id="snsHitUndo">🗑 추가 취소</button></div>';
            if ($('#snsHitCall')) $('#snsHitCall').addEventListener('click', function () { closeSheets(); try { openCallPickSheet(mem); } catch (eHC) { } });
            if ($('#snsHitTalk')) $('#snsHitTalk').addEventListener('click', function () { closeSheets(); switchMode('sns'); openMemberDm(mem); });
            if ($('#snsHitUndo')) $('#snsHitUndo').addEventListener('click', function () {
              sharePost('/ai/sns/members', { action: 'unfriend', id: ACCT.id || '', friendId: mem.id }).then(function (r) {
                if (!r || !r.ok) { toast('취소하지 못했습니다'); return; }
                snsMembers = snsMembers.filter(function (x) { return x.id !== mem.id; });
                snsRooms = snsRooms.filter(function (x) { return x.id !== ('dm-' + mem.id); });
                try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { }
                saveSns(); renderSns();
                if ($('#snsFriendHits')) $('#snsFriendHits').innerHTML = '<div style="color:#475569;font-weight:700">추가를 취소했습니다.</div>';
                toast('🗑 친구 추가를 취소했습니다');
              });
            });
          }
          toast('➕ ' + f.name + '님과 1:1 톡방을 열었습니다');
        });
    }
  /* ══════════════════════════════════════════════════════════════════════
     🎧 AI CS 고객센터 (2026-12-15) — 전담 AI 가 27개국 언어로 3~5줄 즉시 답변,
        사람 확인이 필요하면 접수번호를 발급해 관제실 인박스로 넘깁니다.
     ══════════════════════════════════════════════════════════════════════ */
  var CS_API = 'https://llano-api.djh22321.workers.dev';
  var csBusy = false;
  function csLangOf() { try { return (window.LLANO18 && window.LLANO18.lang) || 'ko'; } catch (e) { return 'ko'; } }
  function csTr(s) { try { return (window.LLANO18 && window.LLANO18.tr) ? (window.LLANO18.tr(s) || s) : s; } catch (e) { return s; } }
  function csOpenSheet() {
    closeSheets();
    var s = $('#sheetCs');
    if (!s) return;
    s.hidden = false;
    try { if (window.LLANO18) window.LLANO18.apply(s); } catch (e) { }
    if ($('#csAns')) { /* 지난 답변은 그대로 두고 다시 열 때 입력칸만 초기화 */ }
    /* 2026-12-19 (v176-tapinput) — AI CS 창 자동 포커스 삭제 */
  }
  function csShow(box, html) { if (!box) return; box.innerHTML = html; box.hidden = false; }
  function csEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function csAsk(msg, cat) {
    msg = String(msg || '').trim();
    if (!msg || csBusy) return;
    csBusy = true;
    var box = $('#csAns');
    csShow(box, '<div class="cs-think"><span class="cs-dot"></span><span class="cs-dot"></span><span class="cs-dot"></span> ' + csEsc(csTr('답변을 준비하고 있어요…')) + '</div>');
    var dev = '';
    try { dev = (navigator.userAgent || '').slice(0, 100) + ' · ' + (window.innerWidth || 0) + 'x' + (window.innerHeight || 0); } catch (e) { }
    fetch(CS_API + '/ai/cs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: msg, lang: csLangOf(), category: cat || '', deviceInfo: dev,
        nick: (S.profile && S.profile.nick) || '', roomId: (typeof activeRoomId === 'string' ? activeRoomId : '')
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (j) {
      csBusy = false;
      if (!j || j.ok !== true) {
        var m = (j && (j.message || j.error)) || '';
        csShow(box, '<div class="cs-a cs-bad">' + csEsc(m || csTr('지금은 답변을 드리지 못했어요. 잠시 뒤 다시 보내 주세요.')) + '</div>');
        return;
      }
      var lines = String(j.reply || '').split('\n').filter(function (x) { return String(x).trim() !== ''; });
      var html = '<div class="cs-a">' + lines.map(function (x) { return '<p>' + csEsc(x) + '</p>'; }).join('') + '</div>';
      html += '<div class="cs-meta">' + csEsc(csTr('접수번호')) + ' <b>' + csEsc(j.receipt || '') + '</b>' +
        (j.escalated ? ' · ' + csEsc(csTr('담당자가 확인해 답변드리겠습니다.')) : ' · ' + csEsc(csTr('AI가 바로 해결했어요'))) + '</div>';
      csShow(box, html);
      try { if (j.escalated && window.LLANO_CREDIT && LLANO_CREDIT.toast) LLANO_CREDIT.toast('🎧 접수 완료 ' + j.receipt); } catch (e) { }
    }).catch(function () {
      csBusy = false;
      csShow(box, '<div class="cs-a cs-bad">' + csEsc(csTr('연결이 잠시 끊겼습니다. 다시 보내 주세요.')) + '</div>');
    });
  }
  if ($('#btnCs')) $('#btnCs').addEventListener('click', function () { closeRail(); csOpenSheet(); });
  if ($('#csClose')) $('#csClose').addEventListener('click', function () { $('#sheetCs').hidden = true; });
  if ($('#csForm')) $('#csForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = ($('#csInput') && $('#csInput').value) || '';
    if (!v.trim()) { try { $('#csInput').focus(); } catch (err) { } return; }
    $('#csInput').value = '';
    csAsk(v, '');
  });
  $$('#csQuick button').forEach(function (b) {
    b.addEventListener('click', function () {
      var cat = b.getAttribute('data-cs') || '';
      var q = b.getAttribute('data-q') || b.textContent.replace(/^[^\w가-힣]+/, '').trim();
      if ($('#csInput')) $('#csInput').value = q;
      csAsk(q, cat);
    });
  });
  if ($('#sheetCs')) {
    $('#sheetCs').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
  }

  /* ══════════ 🛰️ 위성 장소 보기 — 왼쪽 메뉴 + 말로 부르기 (2026-12-15) ══════════ */
  function geoOpen() {
    closeRail(); closeSheets();
    try { if (window.LLANO_GEO && LLANO_GEO.open) { LLANO_GEO.open(); return; } } catch (e) { }
    toast('위성 화면을 여는 중입니다…');
  }
  $$('#toolList [data-tool="geo"]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.stopImmediatePropagation(); geoOpen(); }, true);
  });
  $$('[data-act="geo"]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); geoOpen(); }); });
  $$('[data-act="cs"]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); csOpenSheet(); }); });

  /* “도쿄타워 위성 보여줘 / 에펠탑 위성 / 강남역 위치 위성” — 서버를 기다리지 않고 바로 위성 뷰어 */
  var GEO_W = /(위성|satellite|衛星|卫星|sat[ée]lite|спутник|ดาวเทียม|ریڈار|उपग्रह)/i;
  var GEO_STRIP = /(위성|satellite|衛星|卫星|sat[ée]lite|спутник|ดาวเทียม|उपग्रह|보여\s*줘|보여|띄워\s*줘|띄워|열어\s*줘|열어|보내\s*줘|지도|위치|좌표|show me|show|open|view|見せて|見せ|表示|显示|mostrar|muestra|montre|zeig|покажи|عرض|दिखाओ|แสดง|hiện|map|location|地図|地图|mapa|carte|karte|карта|خريطة|नक्शा|แผนที่|bản đồ)/gi;
  function geoSay(text) {
    var m = String(text || '');
    if (!GEO_W.test(m) || m.length > 90) return false;
    if (/위성\s*(뷰\s*)?카드/.test(m)) return true;   /* 위성 뷰 카드(보내기)는 기존 시트로 */
    var q = m.replace(GEO_STRIP, ' ').replace(/[?!.,~]+$/g, '').replace(/\s+/g, ' ').trim();
    var G = window.LLANO_GEO;
    if (!G || !G.search || !G.viewer) return false;
    if (!q) { geoOpen(); return true; }
    toast('🛰️ ' + q + ' 위성을 찾는 중…');
    /* 2026-12-16 — 큰 화면(세계전도)을 열고 검색어를 넣어 둡니다(주소를 다시 칠 필요 없이) */
    function withQuery() {
      geoOpen();
      var qi = $('#geoViewQ');
      if (qi && q) { qi.value = q; try { qi.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { } }
      var list = $('#geoViewChips');
      if (list) { try { list.scrollIntoView({ block: 'nearest' }); } catch (e2) { } }
      toast('🛰️ ' + q + ' — 지도에서 직접 눌러 골라 주세요');
    }
    G.search(q).then(function (rows) {
      if (rows && rows.length) { try { G.viewer(rows[0]); } catch (e) { withQuery(); } return; }
      /* 한국어 지명은 세계 지도 검색에 없을 수 있어 영어로 한 번 더 (도쿄타워 → Tokyo Tower) */
      return fetch(CS_API + '/ai/tr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: q, to: 'en', from: 'ko' })
      }).then(function (r) { return r.json(); }).then(function (j) {
        var en = String((j && j.out) || '').trim();
        if (!en || en.toLowerCase() === q.toLowerCase()) { withQuery(); return; }
        return G.search(en).then(function (r2) {
          if (r2 && r2.length) { try { G.viewer(r2[0]); } catch (e) { withQuery(); } }
          else withQuery();
        });
      });
    }).catch(function () { withQuery(); });
    return true;
  }

  /* 말로 부른 위성 검색을 send()(다른 스코프)에서도 쓸 수 있게 노출 */
  try { window.__llanoGeoSay = geoSay; } catch (e0) { }

  /* ══════════ 📞 음성 통화 (카메라 없이 목소리만) ══════════ */
    /* 📞 1:1 방이면 상대에게 착신 벨을 보냅니다 — 상대가 앱을 켜 두면 어느 화면이든 벨이 울립니다. */
    function ringFriend(rid, nm, media) {
      if (!/^dm-/.test(String(rid || ''))) return;
      var to = String(rid).slice(3);
      if (!to) return;
      var nmMe = (S.profile && S.profile.nick) || (ACCT && ACCT.name) || '친구';
      cnPost({
        action: 'send', room: rid, me: (ACCT && ACCT.id) || cnPid(), to: to, kind: 'ring',
        /* 2026-12-17 (#fixall) — 받는 쪽이 거절(rej)을 돌려보낼 수 있도록 내 통화 피어 id(pid)도 싣습니다 */
        data: { n: nmMe, g: myGender(), m: media || 'audio', p: (ACCT && ACCT.phone) || '', pid: cnPid() }
      }).catch(function () { });
    }
    function startVoiceCall(rid, nm, ph) {
      window.__LLANO_AUDIO_ONLY = true;
      window.__LLANO_CALL_DIR = 'out';   /* ↗ 거는 중 (#76426) */
      try { ringFriend(rid, nm, 'audio'); } catch (eR) { }
    if (typeof startCallWithRoom === 'function') startCallWithRoom(rid || activeRoomId || 'global', nm || '', ph || '');
    else if (typeof switchMode === 'function') switchMode('call');
    toast('📞 음성 통화를 시작합니다 — 카메라를 켜지 않습니다');
  }
  function startVideoCall(rid, nm, ph) {
    window.__LLANO_AUDIO_ONLY = false;
    window.__LLANO_CALL_DIR = 'out';   /* ↗ 거는 중 (#76426) */
    try { ringFriend(rid, nm, 'video'); } catch (eR) { }
    if (typeof startCallWithRoom === 'function') startCallWithRoom(rid || activeRoomId || 'global', nm || '', ph || '');
    else if (typeof switchMode === 'function') switchMode('call');
  }
  if ($('#btnTopVoice')) $('#btnTopVoice').addEventListener('click', function () {
    /* 누구에게 거는지 먼저 고릅니다 (지시 #70606) */
    try { callPicker('audio'); } catch (eP) { startVoiceCall(activeRoomId, ''); }
  });
  if ($('#btnTopCall') && !$('#btnTopCall').__csVoice) {
    /* 화상 통화 버튼은 그대로 — 다만 음성 전용 플래그를 확실히 끕니다 */
    $('#btnTopCall').addEventListener('click', function () {
      window.__LLANO_AUDIO_ONLY = false;
      try { callPicker('video'); } catch (eP2) { }
    });
  }
  if ($('#btnCallLogTop')) $('#btnCallLogTop').addEventListener('click', function () {
    /* 🕒 통화 기록 — 화상·전화 화면에서도 한 번에 (SNS 톡의 통화 기록 화면으로) */
    try { if (typeof window.LLANO_SNS_TAB === 'function') window.LLANO_SNS_TAB('calllog'); } catch (eCL4) { }
  });
  if ($('#snsVoiceBtn')) $('#snsVoiceBtn').addEventListener('click', function () {
    /* 2026-12-17 (#77402) — 대화방 헤더 📞 는 곧바로 일반전화로. (라노 음성통화는 옆 📹 창에서) */
    var dmM = (typeof snsDmMemberOfRoom === 'function') ? snsDmMemberOfRoom(activeRoomId) : null;
    if (dmM && typeof snsCallNow === 'function' && snsCallNow(dmM)) return;
    if (dmM) { try { callPicker('audio', 'one', dmM); return; } catch (eDm) { } }
    startVoiceCall(activeRoomId, '');
  });
  if ($('#btnVoiceCallInCall')) $('#btnVoiceCallInCall').addEventListener('click', function () { startVoiceCall(activeRoomId, ''); });
  if ($('#btnVideoCallInCall')) $('#btnVideoCallInCall').addEventListener('click', function () { startVideoCall(activeRoomId, ''); });

    function startCallWithRoom(rid, nm, ph) {
      pendingCallRoom = rid || 'global';
      pendingCallName = nm || '';
      pendingCallPhone = ph || '';
      switchMode('call');
    }
    function openArchiveSheet() {
      /* 2026-12-17 (#fixall) — 저장 엔진(R2)이 아직 연결되지 않아(/ai/sns/archive 503)
         돈만 받고 보관하지 못하는 일이 없도록 결제 유도는 임시로 닫아 둡니다. */
      closeSheets();
      try { toast('🔒 영구 보존은 준비 중입니다 — 저장 서버 연결 뒤 열립니다 (지금은 결제되지 않습니다)'); } catch (eA) { }
      return;
    }
    function openArchiveSheetOld() {
      closeSheets();
      if ($('#arcName')) $('#arcName').value = (ACCT.name || shareMyName() || '');
      if ($('#arcContact')) $('#arcContact').value = ACCT.phone ? phFmt(ACCT.phone) : '';
      if ($('#arcAcct')) $('#arcAcct').value = ACCT.code || ACCT.id || '';
      if ($('#sheetArchive')) $('#sheetArchive').hidden = false;
    }
    function archiveSubmit() {
      var nm = ($('#arcName') && $('#arcName').value || '').trim();
      var ct = ($('#arcContact') && $('#arcContact').value || '').trim();
      var ac = ($('#arcAcct') && $('#arcAcct').value || '').trim();
      var plan = ($('#arcPlan') && $('#arcPlan').value) || 'archive_990';
      var price = plan === 'archive_990' ? 990 : 9900;
      if (!nm || !ct) { toast('이름과 연락처를 넣어 주세요'); return; }
      toast('🔒 영구 보존 신청을 접수하는 중…');
      sharePost('/ai/b2b', {
        name: nm, contact: ct, type: 'SNS 영구 보존', plan: plan, price: price,
        note: 'LLANO SNS 톡 대화·사진 영구 보관 신청 · 계정ID ' + (ac || '-') + ' · 결제 심사 승인 후 청구(지금은 결제 없음)'
      }).then(function (j) {
        if (j && j.ok) {
          if ($('#sheetArchive')) $('#sheetArchive').hidden = true;
          toast('🔒 신청 접수 완료 — 결제 심사 승인 후 자동 청구·안내 예정입니다 (지금은 결제되지 않았습니다)');
        } else {
          toast('접수하지 못했습니다 — 잠시 뒤 다시 시도해 주세요');
        }
      });
    }
    var DEFAULT_ROOMS = [
      { id: 'global', title: '🌏 글로벌 오픈톡', sub: '전 세계 LLANO 친구들과 실시간 대화', msgs: [
        { who: 'LLANO', me: false, text: '환영합니다! 여기서 친구와 카톡처럼 대화하고 📹 통화 버튼으로 바로 화상회의를 열 수 있어요.', at: '방금' }
      ]},
      { id: 'daily', title: '☕ 자유 소통방', sub: '일상·정보를 편하게 나누는 방', msgs: [
        { who: 'LLANO', me: false, text: '오늘 하루 있었던 일, 궁금한 것 무엇이든 편하게 나눠 주세요 ☕', at: '방금' }
      ]},
      { id: 'saju', title: '🔮 사주·운세 소통방', sub: '오늘의 일진·궁합 이야기방', msgs: [
        { who: '명운사주', me: false, text: '오늘 내 운세 보고 궁금한 점 편하게 이야기 나눠요 ✨', at: '방금' }
      ]}
    ];
    var snsRooms = DEFAULT_ROOMS;
    try {
      var sr = JSON.parse(localStorage.getItem(SNS_LS) || 'null');
      if (Array.isArray(sr) && sr.length) snsRooms = sr;
    } catch (e) {}
    /* 2026-12-17 — 이 기기에 저장된 옛 «📈 투자·부동산 톡» 방은 «☕ 자유 소통방»으로 바꿉니다.
       (코인·주식 이야기를 권하던 방 이름·첫 인사말을 없앱니다 · 대화 내용은 그대로 둡니다) */
    try {
      var hadDaily = snsRooms.some(function (r) { return r && String(r.id) === 'daily'; });
      var changedInv = false;
      snsRooms = snsRooms.filter(function (r) {
        if (!r || String(r.id) !== 'invest') return true;
        if (hadDaily) return false;                       /* 이미 자유 소통방이 있으면 옛 방은 감춥니다 */
        r.id = 'daily'; r.title = t1('☕ 자유 소통방'); r.sub = t1('일상·정보를 편하게 나누는 방');
        (r.msgs || []).forEach(function (m) {
          if (!m) return;
          if (String(m.who || '').indexOf('투자') >= 0 || /급등\s*코인|종목|주가|매수|매도|투자/.test(String(m.text || ''))) {
            m.who = 'LLANO';
            m.text = t1('오늘 하루 있었던 일, 궁금한 것 무엇이든 편하게 나눠 주세요 ☕');
          }
        });
        changedInv = true;
        return true;
      });
      if (changedInv) { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (eInv0) { } }
    } catch (eInv) { }
    /* 2026-12-16 — 예전 시험용 '지도(위성) 카드' 메시지가 폰 캐시에 남아 왼쪽에 떠 있던 문제.
       서버(/ai/sns/messages)는 0건이므로 브라우저 캐시만 한 번 청소합니다. */
    try {
      var GEO_PURGE = 'llano.purge.geo.v1';
      var purgeGeoCards = function () {
        try {
          if (localStorage.getItem(GEO_PURGE)) return true;
          if (!window.LLANO_GEO || !window.LLANO_GEO.parse) return false;   /* 아직 로드 전 — 나중에 다시 */
          var changed = false;
          snsRooms.forEach(function (r) {
            if (!r || !Array.isArray(r.msgs)) return;
            var before = r.msgs.length;
            r.msgs = r.msgs.filter(function (m) {
              try { return !(m && m.text && window.LLANO_GEO.parse(m.text)); } catch (e3) { return true; }
            });
            if (r.msgs.length !== before) changed = true;
          });
          if (changed) { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e4) { } }
          localStorage.setItem(GEO_PURGE, '1');
          return true;
        } catch (e5) { return false; }
      };
      if (!purgeGeoCards()) { setTimeout(purgeGeoCards, 900); setTimeout(purgeGeoCards, 2600); }
    } catch (e6) { }

    /* 2026-12-16 — 시험용으로 만들어진 방(e2e-·dbg-·test-·tmp-·prunetest)은 화면에서 걸러 냅니다 */
    function isTestRoomId(rid) {
      return /^(e2e[-_]|dbg[-_]|test[-_]|tmp[-_]|prunetest|debug[-_])/i.test(String(rid || ''));
    }
    try { snsRooms = snsRooms.filter(function (r) { return r && r.id && !isTestRoomId(r.id); }); } catch (e) {}
    if (!snsRooms.length) snsRooms = DEFAULT_ROOMS;
    var friends = [];
    try {
      var fr = JSON.parse(localStorage.getItem(FRIENDS_LS) || 'null');
      if (Array.isArray(fr)) friends = fr;
    } catch (e) {}
    var activeRoomId = snsRooms.length ? snsRooms[0].id : '';   /* 2026-12-16 — 대화방을 모두 지운 경우 대비 */
    var snsDeepRoom = '';   /* 2026-12-16 ?room=·?invite= 로 들어오면 그 방을 바로 열어 둡니다 */
    try {
      var sp = new URLSearchParams(location.search);
      var inv = sp.get('invite');
      var rParam = sp.get('room');
      if (inv && friends.indexOf(inv) < 0) {
        friends.push(inv);
        try { localStorage.setItem(FRIENDS_LS, JSON.stringify(friends)); } catch (e) {}
      }
      if (rParam) {
        var found = snsRooms.find(function (r) { return r.id === rParam; });
        if (!found) {
          snsRooms.push({ id: rParam, title: '💬 ' + (inv ? inv + '님과 톡' : rParam), sub: '친구 초대 대화방', msgs: [{ who: 'LLANO', me: false, text: (inv ? inv + '님이 초대한 대화방에 입장했어요!' : '친구 대화방에 입장했어요!'), at: '방금' }] });
        }
        activeRoomId = rParam;
        snsDeepRoom = rParam;
      }
    } catch (e) {}


    /* ══════════════════════════════════════════════════════════
       🌍 공용 서버 DB 연결 (2026-12-15)
       · 방·메시지·가입회원: localStorage 캐시 + llano-api 서버 저장
       · 서버가 닿지 않으면 기존처럼 이 기기에만 저장(폴백)
       ══════════════════════════════════════════════════════════ */
    var SHARE = { on: false, booted: false, timer: null, tick: 0, lastTs: 0, err: 0, memAt: 0 };
    function shareMyName() { return (S.profile && S.profile.nick) ? S.profile.nick : ''; }
    /* 2026-12-17 (#fixall) — 서버가 '내 계정'에게만 내 대화방을 돌려줍니다.
       모든 요청에 내 계정 id(X-Account-Id)를 붙입니다. (계정 없으면 공개 오픈톡만) */
    function shareAcctHdr() {
      var h = { 'Content-Type': 'application/json' };
      try { if (ACCT && ACCT.id) h['X-Account-Id'] = String(ACCT.id); } catch (e) { }
      return h;
    }
    function sharePost(path, body) {
      return llJson(API + path, {
        method: 'POST', headers: shareAcctHdr(), body: JSON.stringify(body || {})
      }).then(function (j) { SHARE.on = !!(j && j.ok); SHARE.err = 0; return j; })
        .catch(function () { SHARE.on = false; SHARE.err++; return null; });
    }
    function shareGet(path) {
      var p = API + path;
      try {
        if (ACCT && ACCT.id) p += (p.indexOf('?') < 0 ? '?' : '&') + 'me=' + encodeURIComponent(String(ACCT.id));
      } catch (e0) { }
      return llJson(p, { headers: shareAcctHdr(), cache: 'no-store' })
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
      b.textContent = SHARE.on ? t1('🌍 서버 공용') : t1('📴 이 기기 저장');
      b.title = SHARE.on
        ? t1('전 세계 접속자와 같은 대화방입니다. (해외 접속자는 전파에 수십 초 걸릴 수 있어요)')
        : t1('서버에 닿지 않아 이 기기에만 저장됩니다. 연결되면 자동으로 올라갑니다.');
    }
    function shareMergeRooms(list) {
      if (!Array.isArray(list) || !list.length) return;
      list.forEach(function (sr) {
        var id = String(sr.id || '');
        if (!id || isTestRoomId(id)) return;
        if (roomIsDeleted(id)) return;   /* 2026-12-16 — 사용자가 지운 대화방은 서버 목록에서 다시 가져오지 않습니다 */
        var cur = snsRooms.filter(function (r) { return r.id === id; })[0];
        if (cur) {
          cur.title = sr.title || cur.title;
          cur.sub = sr.sub || cur.sub;
        } else {
          snsRooms.push({ id: id, title: sr.title || ('💬 ' + id), sub: sr.sub || '서버 공용 대화방', msgs: [] });
        }
      });
    }
    /* 2026-12-15 — 방 목록의 기준은 서버입니다.
       · 서버 응답이 비어 있으면(일시 장애·초기 상태) 아무것도 지우지 않습니다.
       · 남는 방의 대화 내용(msgs)은 그대로 두고, 서버 순서로 다시 늘어놓습니다. */
    function shareSyncRooms(list) {
      if (!Array.isArray(list) || !list.length) return;
      var ids = {}, order = {};
      list.forEach(function (r, i) { if (r && r.id && !isTestRoomId(r.id) && !roomIsDeleted(r.id)) { ids[String(r.id)] = true; order[String(r.id)] = i; } });
      var before = snsRooms.length;
      snsRooms = snsRooms.filter(function (r) { return ids[String(r.id)]; });
      list.forEach(function (sr) {
        var id = String((sr && sr.id) || '');
        if (!id || snsRooms.some(function (r) { return r.id === id; })) return;
        if (roomIsDeleted(id)) return;   /* 2026-12-16 — 지운 대화방 되살아남 방지 */
        snsRooms.push({ id: id, title: sr.title || ('💬 ' + id), sub: sr.sub || '서버 공용 대화방', msgs: [] });
      });
      snsRooms.sort(function (a, b) {
        return (order[a.id] == null ? 999 : order[a.id]) - (order[b.id] == null ? 999 : order[b.id]);
      });
      if (snsRooms.length !== before) {
        if (!snsRooms.some(function (r) { return r.id === activeRoomId; })) {
          activeRoomId = snsRooms.length ? snsRooms[0].id : activeRoomId;
        }
        saveSns();
      }
    }
    function shareMergeMembers(list) {
      if (!Array.isArray(list) || !list.length) return;
      var seen = {};
      var byId = {};
      snsMembers.forEach(function (m) { seen[m.name] = m; if (m.id) byId[m.id] = m; });
      list.forEach(function (m) {
        if (!m || !m.name) return;
        if (snsIsRemoved(m)) return;   /* 2026-12-16 — 사용자가 지운 친구는 서버 공개 목록이 다시 와도 넣지 않음 */
        var cur = (m.id && byId[m.id]) || seen[m.name];
        if (cur) {
          cur.id = m.id || cur.id;
          /* 공개 회원 목록의 전화번호는 가려진 값(010-****-1234) — 이미 가진 전체 번호를 덮지 않습니다 */
          if (m.phone) {
            var dNew = String(m.phone).replace(/[^0-9]/g, '').length;
            var dOld = String(cur.phone || '').replace(/[^0-9]/g, '').length;
            if (dNew >= 9 || dNew >= dOld) cur.phone = m.phone;
          }
          cur.role = m.role || cur.role;
          cur.flag = m.flag || cur.flag;
          cur.online = !!m.online;
          /* 2026-12-17 (#77288) — 그 사람이 올린 얼굴 사진도 서버 회원 목록에서 함께 (내가 정한 favAva 는 건드리지 않음) */
          if (m.avatar !== undefined) cur.avatar = m.avatar || '';
          if (cur.id) byId[cur.id] = cur;
        } else {
          var nm = { id: m.id || ('u-' + m.name), name: m.name, flag: m.flag || '✨', role: m.role || 'LLANO 회원', phone: m.phone || '', online: !!m.online, avatar: m.avatar || '' };
          snsMembers.push(nm);
          if (nm.id) byId[nm.id] = nm;
        }
      });
      /* 2026-12-16 — 회원 목록의 기준도 서버입니다(방 목록 shareSyncRooms 와 같은 원칙).
         · 서버에서 사라진 회원(u-…)은 이 기기 목록에서도 지웁니다 — 테스트 회원 일괄 정리 뒤
           이미 앱을 열었던 기기에 옛 회원이 그대로 남지 않게 합니다.
         · 서버 목록이 80명에서 잘려 왔을 수 있으면 아무것도 지우지 않습니다.
         · 이 기기에만 있는 항목(내 이름표 me-… · 연락처 loc-…)은 그대로 둡니다. */
      shareSyncMembers(list);
      try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { }
    }
    function shareSyncMembers(list) {
      if (!Array.isArray(list) || !list.length) return;
      if (list.length >= 80) return;   /* 80명 상한에서 잘린 목록은 기준으로 삼지 않음 */
      var ids = {};
      list.forEach(function (m) { if (m && m.id) ids[String(m.id)] = true; });
      var before = snsMembers.length;
      snsMembers = snsMembers.filter(function (m) {
        if (!m) return false;
        var id = String(m.id || '');
        if (id.indexOf('u-') !== 0) return true;
        return !!ids[id];
      });
      if (snsMembers.length !== before) snsMembersSave();
    }
    function shareMsgShape(m) {
      var who = String(m.w || '익명');
      var mine = who === shareMyName();
      var at = '';
      try { at = new Date(Number(m.ts) || Date.now()).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { at = '방금'; }
      return { who: who, me: mine, text: String(m.t || ''), img: m.img || '', at: at, ts: Number(m.ts) || 0, i: String(m.i || '') };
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
        /* 공개 오픈톡만 먼저 합칩니다(서버 목록으로 지우지는 않음 — 내 1:1 방은 가입 확인 뒤에) */
        if (j && j.ok) shareMergeRooms(j.rooms);
        var nm = shareMyName();
        if (!nm || !ACCT.id) return null;   /* 가입 전이면 공개방만 */
        var joinBody = { action: 'join', id: ACCT.id || '', name: ACCT.name || nm, phone: ACCT.phone || '', role: 'LLANO 회원', flag: '✨' };
        var joinAva = myAvatarUrl();
        if (joinAva) joinBody.avatar = joinAva;
        return sharePost('/ai/sns/members', joinBody).then(function (m) {
          if (m && m.ok) {
            ACCT.id = m.me.id; ACCT.name = m.me.name || ACCT.name; ACCT.code = m.me.code || ACCT.code;
            if (m.me && m.me.avatar) ACCT.avatar = m.me.avatar;
            if (!ACCT.friends) ACCT.friends = [];
            acctSave();
            (m.friends || []).forEach(function (f) { addFriendMember(f); });
          }
          if (m && m.ok && m.members) shareMergeMembers(m.members);
          renderMembersBar(); shareBadge();
        });
      }).then(function () {
        /* 2026-12-17 (#fixall) — 가입 뒤에 '내 방 목록'을 서버에서 받아 기준으로 삼습니다 */
        if (!ACCT.id) return null;
        return shareGet('/ai/sns/rooms').then(function (j) {
          if (j && j.ok && Array.isArray(j.rooms) && j.rooms.length) { shareMergeRooms(j.rooms); shareSyncRooms(j.rooms); }
          try { snsUnreadInitFromRooms(j && j.rooms); } catch (eU0) { }
        });
      }).then(function () {
        return loadRoom();
      }).catch(function () { shareBadge(); }).finally(shareStartPoll);
    }
    function shareStartPoll() {
      if (SHARE.timer) return;
      SHARE.timer = setInterval(shareTick, 5000);
    }
    function shareStopPoll() {
      if (SHARE.timer) clearInterval(SHARE.timer);
      SHARE.timer = null;
    }
    /* ══════════════════════════════════════════════════════════════════
       2026-12-17 (#fixall) — 💬 SNS 새 메시지 알림(소리·진동·배지)
         · AI 비서·화상·전화 탭에 있어도 12초마다 '내 방'의 새 메시지를 확인합니다.
         · 읽지 않은 수를 대화방 목록·[💬 SNS 톡] 탭·앱 아이콘(setAppBadge)에 표시합니다.
         · 🔇 무음 모드면 소리·진동 없음(배지만 표시). 앱이 가려져 있으면 서버 Web Push 가 알립니다.
       ══════════════════════════════════════════════════════════════════ */
    var SNS_UN_LS = 'llano.sns.unread.v1';
    var SNS_UN = { read: {}, unread: {}, t: null, at: {} };
    try {
      var un0 = JSON.parse(localStorage.getItem(SNS_UN_LS) || 'null');
      if (un0 && typeof un0 === 'object') {
        if (un0.read && typeof un0.read === 'object') SNS_UN.read = un0.read;
        if (un0.unread && typeof un0.unread === 'object') SNS_UN.unread = un0.unread;
      }
    } catch (eUn0) { }
    function snsUnSave() { try { localStorage.setItem(SNS_UN_LS, JSON.stringify({ read: SNS_UN.read, unread: SNS_UN.unread })); } catch (e0) { } }
    function snsUnreadOf(rid) { return Number(SNS_UN.unread[String(rid || '')] || 0); }
    function snsUnreadTotal() { var n = 0; Object.keys(SNS_UN.unread).forEach(function (k) { n += Number(SNS_UN.unread[k] || 0); }); return n; }
    function snsUnreadClear(rid) {
      var k = String(rid || '');
      if (!k) return;
      var had = (SNS_UN.unread[k] != null);
      if (had) delete SNS_UN.unread[k];
      var r = snsRooms.filter(function (x) { return x.id === k; })[0];
      var msgs = (r && r.msgs) || [];
      var last = msgs.length ? (Number(msgs[msgs.length - 1].ts) || 0) : 0;
      if (last) SNS_UN.read[k] = Math.max(Number(SNS_UN.read[k] || 0), last);
      snsUnSave();
      if (had) snsPaintBadges();
    }
    function snsUnreadInitFromRooms(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (r) {
        if (!r || !r.id) return;
        var k = String(r.id);
        if (SNS_UN.read[k] == null) SNS_UN.read[k] = Number(r.at) || 0;
      });
      snsUnSave();
    }
    /* 탭·앱 아이콘·방 목록 배지 한 번에 */
    function snsPaintBadges() {
      var total = snsUnreadTotal();
      try {
        var tb = document.querySelector('#modeTabs [data-mode="sns"]');
        if (tb) {
          var d = tb.querySelector('.sns-tab-badge');
          if (total > 0) {
            if (!d) { d = document.createElement('i'); d.className = 'sns-tab-badge'; d.setAttribute('aria-hidden', 'true'); tb.appendChild(d); }
            d.textContent = total > 99 ? '99+' : String(total);
          } else if (d && d.parentNode) d.parentNode.removeChild(d);
        }
      } catch (e1) { }
      try {
        if (navigator.setAppBadge) {
          if (total > 0) { var pr = navigator.setAppBadge(total); if (pr && pr.catch) pr.catch(function () { }); }
          else if (navigator.clearAppBadge) { var pr2 = navigator.clearAppBadge(); if (pr2 && pr2.catch) pr2.catch(function () { }); }
        }
      } catch (e2) { }
      try { snsPaintRooms(); } catch (e3) { }
    }
    /* 짧은 '딩' — 🔇 무음 모드에서는 아무 소리도 내지 않습니다 */
    function snsDing() {
      try {
        if (typeof sndMode === 'function' && sndMode() === 'silent') return;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        var ctx = new AC();
        var t0 = ctx.currentTime;
        [1046, 1318].forEach(function (f, i) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f;
          var at = t0 + i * 0.12;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.1, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
          o.connect(g); g.connect(ctx.destination);
          o.start(at); o.stop(at + 0.24);
        });
        setTimeout(function () { try { ctx.close(); } catch (eC) { } }, 900);
      } catch (e0) { }
    }
    function snsNotifyPing(n, title, quietToast) {
      var md = (typeof sndMode === 'function') ? sndMode() : 'sound';
      if (md !== 'silent') {
        try { snsDing(); } catch (e1) { }
        try { if (navigator.vibrate) navigator.vibrate(150); } catch (e2) { }
      }
      if (!quietToast && title && typeof toast === 'function') toast('💬 ' + t1('{who} 새 메시지', { who: String(title).slice(0, 20) }));
    }
    function snsWatchStart() {
      if (SNS_UN.t) return;
      SNS_UN.t = setInterval(snsWatchTick, 12000);
      setTimeout(snsWatchTick, 4500);
    }
    function snsWatchTick() {
      if (!ACCT || !ACCT.id) return;
      if (NETCALL && NETCALL.on) return;      /* 통화 중에는 알림을 끕니다 */
      if (document.hidden) return;            /* 앱이 가려지면 서버 Web Push 가 알립니다 */
      var snsOpen = !!($('#snsView') && !$('#snsView').hidden);
      var snsChatView = snsOpen && !!snsChatOpen;   /* 대화창을 실제로 열어 보고 있는지 */
      shareGet('/ai/sns/rooms').then(function (j) {
        if (!j || !j.ok || !Array.isArray(j.rooms)) return;
        (j.rooms || []).forEach(function (r) {
          if (!r || !r.id) return;
          var k = String(r.id);
          var at = Number(r.at) || 0;
          if (!at || at <= Number(SNS_UN.read[k] || 0)) return;
          if (SNS_UN.at[k] === at) return;     /* 이 방은 이미 확인한 시각 */
          SNS_UN.at[k] = at;
          shareGet('/ai/sns/messages?room=' + encodeURIComponent(k) + '&since=' + (Number(SNS_UN.read[k]) || 0)).then(function (jj) {
            if (!jj || !jj.ok) return;
            var mine = shareMyName();
            var got = (jj.msgs || []).filter(function (m) { return m && String(m.w || '') !== mine; });
            var lastTs = Number(jj.lastTs) || 0;
            var viewing = snsChatView && k === String(activeRoomId);
            if (!got.length || viewing) {
              SNS_UN.read[k] = Math.max(Number(SNS_UN.read[k] || 0), lastTs);
              snsUnSave();
              if (viewing && SNS_UN.unread[k]) { delete SNS_UN.unread[k]; }
              snsPaintBadges();
              return;
            }
            SNS_UN.unread[k] = Number(SNS_UN.unread[k] || 0) + got.length;
            SNS_UN.read[k] = Math.max(Number(SNS_UN.read[k] || 0), lastTs);
            snsUnSave();
            snsPaintBadges();
            var rr = snsRooms.filter(function (x) { return x.id === k; })[0];
            snsNotifyPing(got.length, (rr && rr.title) || k);
          });
        });
      });
    }
    var roomEpoch = 0, reading = null;
    function readMessages(full) {
      var room = activeRoomId, epoch = roomEpoch, account = ACCT.id;
      if (!room) return Promise.resolve();
      if (reading && reading.room === room && reading.epoch === epoch) return reading.promise;
      var task = reading = {room:room, epoch:epoch};
      task.promise = shareGet('/ai/sns/messages?room=' + encodeURIComponent(room) + '&since=' + (full ? 0 : SHARE.lastTs || 0))
        .then(function (j) {
          if (epoch !== roomEpoch || room !== activeRoomId || account !== ACCT.id) return;
          var cur = shareCurRoom();
          if (!cur || cur.id !== room || !j || !j.ok || !Array.isArray(j.msgs)) return shareBadge();
          var old = cur.msgs || [], next = full && j.msgs.length ? [] : old.slice(), fresh = 0;
          var key = function (m) { return m.i ? 'id:' + m.i : JSON.stringify([m.ts,m.who,m.text,m.img]); };
          var seen = new Set(next.map(key));
          j.msgs.forEach(function (raw) {
            if (!raw || typeof raw !== 'object') return;
            var m = shareMsgShape(raw), k = key(m);
            if (seen.has(k)) {
              var echoed = next.find(function (x) { return x.delivery && key(x) === k; });
              if (echoed) { delete echoed.delivery; echoed.ts = m.ts; }
              return;
            }
            seen.add(k);
            next.push(m);
            if (!m.me) fresh++;
          });
          if (full && next.length) old.forEach(function (m) {
            if (m.delivery && !seen.has(key(m))) next.push(m);
          });
          cur.msgs = next;
          SHARE.lastTs = Math.max(SHARE.lastTs || 0, Number(j.lastTs) || 0);
          if (full || j.msgs.length) {
            saveSns(); renderSns();
            if (snsChatOpen) snsUnreadClear(room);
            if (!full && fresh && snsChatOpen) snsNotifyPing(fresh, cur.title || '');
          }
          shareBadge();
        }).catch(function () { shareBadge(); }).finally(function () { if (reading === task) reading = null; });
      return task.promise;
    }
    function loadRoom() {
      roomEpoch++;
      SHARE.lastTs = 0;
      return readMessages(true);
    }
    function shareTick() {
      if (document.hidden || ($('#snsView') && $('#snsView').hidden)) return;
      if (++SHARE.tick % 4 === 0) shareGet('/ai/sns/members').then(function (mm) {
        if (mm && mm.ok && mm.members) { shareMergeMembers(mm.members); renderMembersBar(); }
      });
      return readMessages(false);
    }
    function shareRoomSwitch() {
      if (!SHARE.booted) { shareBoot(); return; }
      return loadRoom();
    }
    function shareSend(payload) {
      var cur = shareCurRoom();
      if (!cur || cur.id !== activeRoomId) return toast('대화방을 다시 선택해 주세요.');
      cur.msgs = cur.msgs || [];
      var nick = shareMyName() || '나';
      var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      var local = { delivery: 'pending', who: nick, me: true, text: payload.text || '', img: payload.img || '', at: nowHM(), ts: Date.now(), i: id };
      cur.msgs.push(local);
      saveSns(); renderSns();
      sharePost('/ai/sns/messages', {
        room: cur.id, who: nick, text: payload.text || '', img: payload.img || '', id: id
      }).then(function (j) {
        if (!local.delivery) return;
        if (j && j.ok) {
          local.delivery = 'sent';
          if (j.msg && j.msg.i) local.i = String(j.msg.i);
          if (j.msg && j.msg.ts) local.ts = Number(j.msg.ts) || local.ts;
          if (activeRoomId === cur.id) shareBadge();
        } else {
          local.delivery = 'unknown';
          toast('전송을 확인하지 못했습니다. 대화방을 확인해 주세요.');
        }
        saveSns();
        if (activeRoomId === cur.id) renderSns();
      });
    }
    /* 2026-12-15 — 다른 모듈(geo-share.js)에서도 톡방 전송·알림을 쓸 수 있게 열어 둡니다. */
    window.LLANO_SNS_SEND = function (text) { switchMode('sns'); shareSend({ text: text }); };
    window.LLANO_SNS_TAB = function (tab) { switchMode('sns'); snsShowTab(tab); };
    /* 2026-12-17 (#fixall) — 알림 클릭 → 그 대화방 열기 / 거절 알림 → 발신 화면 정리 */
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', function (ev) {
          var d = (ev && ev.data) || {};
          if (d.t === 'sns-open' && d.room) {
            try {
              if (!snsRooms.some(function (r) { return r.id === d.room; })) snsRooms.push({ id: d.room, title: '💬 ' + d.room, sub: '', msgs: [] });
              switchMode('sns');
              snsOpenChat(d.room, true);
            } catch (e) { }
          } else if (d.t === 'call-rej') {
            try { cnRejected(''); } catch (e2) { }
          }
        });
      }
    } catch (eSWM) { }
    /* 2026-12-16 (#76862) — 🔔 백그라운드 알림·알림 클릭으로 들어올 때 */
    window.LLANO_CALL_RING = function (room, name, media, phone, pid) {
      try { ringIn({ n: name || '', m: (media === 'video' ? 'video' : 'audio'), rm: room || '', p: phone || '', pid: pid || '' }, 'push'); } catch (eR1) { }
    };
    /* 다시 걸기 · 알림에서 바로 걸기 — 거는 쪽(↗ 발신 중)으로 통화 화면을 엽니다 */
    window.LLANO_CALL_OUT = function (room, name, phone) {
      try {
        window.__LLANO_CALL_DIR = 'out';
        if (typeof startCallWithRoom === 'function') startCallWithRoom(room || '', name || '', phone || '');
        else switchMode('call');
      } catch (eR3) { }
    };
    window.LLANO_CALL_OPEN = function (room, name, media) {
      try {
        window.__LLANO_AUDIO_ONLY = (media !== 'video');
        window.__LLANO_CALL_DIR = 'in';
        CALL_INCOMING = true;
        if (typeof startCallWithRoom === 'function') startCallWithRoom(room || '', name || '', '');
        else switchMode('call');
      } catch (eR2) { }
    };
    window.LLANO_TOAST = toast;
    /* 사진은 폰에서 바로 줄여(가로 900px·JPEG) 서버 저장 한도(145KB)에 맞춥니다. */
    function shareShrink(file, cb) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var out = '';
          try {
          var w = img.width, h = img.height, max = 900;
          if (w > max || h > max) {
            var k = Math.min(max / w, max / h);
            w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
          }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0, w, h);
          var q = 0.62; out = cv.toDataURL('image/jpeg', q);
          var guard = 0;
          while (out.length > 140000 && q > 0.3 && guard++ < 5) {
            q -= 0.12;
            out = cv.toDataURL('image/jpeg', q);
          }
          while (out.length > 145000 && cv.width > 1 && cv.height > 1 && guard++ < 12) {
            cv.width = Math.max(1, Math.floor(cv.width * .8));
            cv.height = Math.max(1, Math.floor(cv.height * .8));
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            out = cv.toDataURL('image/jpeg', .45);
          }
          } catch (err) { out = ''; } finally { URL.revokeObjectURL(url); }
          cb(out.length > 145000 || !out.startsWith('data:image/jpeg;base64,') ? '' : out);
        };
        img.onerror = function () { URL.revokeObjectURL(url); cb(''); };
        img.src = url;
      } catch (e) { cb(''); }
    }

    function saveSns() { try { localStorage.setItem(SNS_LS, JSON.stringify(snsRooms)); } catch (e) { if (!saveSns.warned) toast('기기 저장 실패 · 저장 공간과 브라우저 설정을 확인해 주세요.'); saveSns.warned = true; } }
    /* ══════════════════════════════════════════════════════════
       🌐 2026-12-15 SNS 자동 번역 — 새 메시지 + 이미 떠 있는 과거 메시지까지
       · 현재 언어와 같은 언어면 호출 없음 · 한 번 번역한 문장은 localStorage 캐시(비용 0)
       ══════════════════════════════════════════════════════════ */
    var snsTransOn = true;
    var SNS_TR_LS = 'llano.tr.cache.v1';
    var SNS_TR = {};
    try { SNS_TR = JSON.parse(localStorage.getItem(SNS_TR_LS) || '{}') || {}; } catch (e) { SNS_TR = {}; }
    var snsTrQueue = {}, snsTrTimer = null, snsTrBusy = false;
    function langLabel(code) {
      try { var i = L18 && L18.langInfo(code); return i ? i.name : String(code || ''); } catch (e) { return String(code || ''); }
    }
    function trCacheKey(lang, txt) { return lang + '\u0001' + txt; }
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
      if (/[\uac00-\ud7a3\u1100-\u11ff]/.test(t)) return 'ko';
      if (/[\u3040-\u30ff]/.test(t)) return 'ja';
      if (/[\u0e00-\u0e7f]/.test(t)) return 'th';
      if (/[\u1780-\u17ff]/.test(t)) return 'km';
      if (/[\u0600-\u06ff]/.test(t)) return /[\u067e\u0686\u0698\u06af]/.test(t) ? 'ur' : 'ar';
      if (/[\u0900-\u097f]/.test(t)) return 'hi';
      if (/[\u0980-\u09ff]/.test(t)) return 'bn';
      if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
      if (/[\u0400-\u04ff]/.test(t)) return 'ru';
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
       { id: 'daily', t: '☕ 자유 소통방', s: '일상·정보를 편하게 나누는 방' },
       { id: 'saju', t: '🔮 사주·운세 소통방', s: '오늘의 일진·궁합 이야기방' }].forEach(function (x) {
        var r = snsRooms.filter(function (y) { return y.id === x.id; })[0];
        if (r) { r.title = t1(x.t); r.sub = t1(x.s); }
      });
    }
    /* ══════════════════════════════════════════════════════════════════════
       💬 2026-12-16 카톡식 3단 화면 — [👥 친구] / [💬 대화방] / 대화창
         · 친구 화면에서 이름을 한 번 누르면 곧바로 1:1 대화창
         · 대화방 화면에서 방을 누르면 그 방으로, 상단 [← 목록]으로 복귀
       ══════════════════════════════════════════════════════════════════════ */
    var SNS_TAB_LS = 'llano.sns.tab.v1';
    var snsTabCur = 'friends';
    /* 2026-12-18 카톡 벤치마킹 — 주제 알약(전체 · 오픈톡 · 사주·운세 · 자유 소통) + 검색어 */
    var lkPill = 'all', lkRoomsQ = '';
    var LK_PUBLIC_IDS = { global: 1, daily: 1, saju: 1 };   /* 누구나 들어오는 공개방(오픈톡) */
    function lkSyncQGrid(name) {
      var qg = document.getElementById('snsQGrid'); if (!qg) return;
      var act = (name === 'friends' || name === 'rooms' || name === 'calllog') ? name : '';
      Array.prototype.forEach.call(qg.querySelectorAll('[data-sq]'), function (x) {
        x.classList.toggle('on', !!act && x.getAttribute('data-sq') === act);
      });
    }
    /* 2026-12-22 대표님 지시 — 부재중·통화 기록은 '통화기록' 탭에만: 대화방 목록에서는 통화 메모만 있는 방을 숨기고,
       미리보기·제목에서는 통화 메모를 건너뛰어 마지막 채팅 메시지를 보여 줍니다. */
    function snsCallNoteText(t) {
      t = String(t || '').trim();
      return /^📞\s.*(통화를 걸었어요|부재중|거절|취소|연결)/.test(t) || /^📹\s.*(초대했어요|부재중|거절|통화)/.test(t);
    }
    function snsIsCallNote(m) {
      if (!m) return false;
      var t = String(m.text || '').trim();
      if (m.img || m.geo) return false;
      return snsCallNoteText(t);
    }
    function snsRoomLastChat(r) {
      var ms = (r && r.msgs) || [];
      for (var i = ms.length - 1; i >= 0; i--) { if (!snsIsCallNote(ms[i])) return ms[i]; }
      return null;
    }
    function snsRoomIsChat(r) {
      var ms = (r && r.msgs) || [];
      if (!ms.length) return true;          /* 새로 연 빈 대화방·공개방은 그대로 */
      return !!snsRoomLastChat(r);           /* 통화 메모만 쌓인 방은 대화방 목록에서 뺌 */
    }
    /* 전화번호는 대화방 목록·미리보기·제목에 그대로 찍지 않습니다 — 가운데를 가려 이름·별칭만 보이게 */
    function snsMaskPhones(s) {
      s = String(s == null ? '' : s);
      return s.replace(/(\+?82[-\s.]?)?0?1[016789][-.\s.]?\d{3,4}[-.\s.]?\d{4}/g, function (m) {
        var d = m.replace(/[^0-9]/g, '');
        if (d.indexOf('82') === 0) d = '0' + d.slice(2);
        return d.slice(0, 3) + '-****-' + d.slice(-4);
      }).replace(/(^|[^0-9])(0[2-6]\d?)[-.\s.]?(\d{3,4})[-.\s.]?(\d{4})(?![0-9])/g, function (m, p, a, b, c) {
        return p + a + '-****-' + c;
      });
    }
    function lkRoomList() {
      var q = String(lkRoomsQ || '').trim().toLowerCase();
      return snsRooms.filter(function (r) {
        if (!r) return false;
        if (!snsRoomIsChat(r)) return false;   /* 통화 메모만 있는 방은 '통화기록' 탭에만 */
        if (lkPill === 'open' && !LK_PUBLIC_IDS[String(r.id)]) return false;
        if (lkPill === 'saju' && String(r.id) !== 'saju') return false;
        if (lkPill === 'daily' && String(r.id) !== 'daily') return false;
        if (q) {
          var lastM = (r.msgs && r.msgs.length) ? r.msgs[r.msgs.length - 1] : null;
          var hay = (String(r.title || '') + ' ' + String(r.sub || '') + ' ' + String(lastM ? (lastM.text || '') : '')).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
    }
    try { var stv = localStorage.getItem(SNS_TAB_LS); if (stv === 'rooms' || stv === 'friends' || stv === 'calllog') snsTabCur = stv; } catch (e) { }
    var snsChatOpen = !!snsDeepRoom;
    function snsSyncPanes() {
      var name = snsChatOpen ? 'chat' : snsTabCur;
      var f = $('#snsPaneFriends'), r = $('#snsPaneRooms'), c = $('#snsPaneChat'), lg = $('#snsPaneCallLog');
      if (f) f.hidden = (name !== 'friends');
      if (r) r.hidden = (name !== 'rooms');
      if (c) c.hidden = (name !== 'chat');
      if (lg) lg.hidden = (name !== 'calllog');
      $$('#snsSubtabs button[data-snstab]').forEach(function (b) {
        var on = b.getAttribute('data-snstab') === snsTabCur;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      var v = $('#snsView'); if (v) v.classList.toggle('sns-chatting', name === 'chat');
      try { lkSyncQGrid(name); } catch (eQG) { }
    }
    function snsShowTab(tab) {
      if (snsSelMode) { try { snsSelExit(); } catch (eSel0) { } }
      snsTabCur = (tab === 'rooms' || tab === 'calllog') ? tab : 'friends';
      snsChatOpen = false;
      try { localStorage.setItem(SNS_TAB_LS, snsTabCur); } catch (e) { }
      /* 🧹 2026-12-22 — 탭을 옮길 때 상단 검색창·검색어를 비워 이전 검색어가 남지 않게 */
      try {
        var _ts0 = $('#snsTopSearch'); if (_ts0 && _ts0.value) _ts0.value = '';
        var _fs0 = $('#snsFriendSearch'); if (_fs0 && _fs0.value) _fs0.value = '';
        lkRoomsQ = ''; CL_Q = '';
      } catch (eClrTab) { }
      renderSns();
      try { snsFindApply(); } catch (eFA) { }
      /* 대화방 목록은 열 때마다 서버에서 새 소식을 한 번 당겨옵니다 */
      if (snsTabCur === 'rooms') { setTimeout(function () { try { shareBoot(); } catch (e) { } }, 40); }
      if (snsTabCur === 'calllog') { try { paintCallLog(); } catch (eCL2) { } }
    }
    function snsOpenChat(rid, wantFocus) {
      try { if (MSG_SEL.on) { MSG_SEL.on = false; MSG_SEL.ids = {}; msgSelSyncBar(); } } catch (eMS0) { }
      if (rid) activeRoomId = rid;
      snsChatOpen = true;
      /* 🧹 2026-12-22 — 대화방에 들어올 때 채팅 입력칸은 빈칸으로 */
      try { var _si0 = $('#snsInput'); if (_si0 && _si0.value) _si0.value = ''; } catch (eSi0) { }
      try { if (window.LLANO_TAPIN) window.LLANO_TAPIN.closeAll(); } catch (eTI2) { }
      renderSns();
      shareRoomSwitch();
      /* 2026-12-19 (v176-tapinput) — 대화방에 들어가자마자 입력칸에 자동 포커스(폰 키보드) 삭제 */
    }
    function snsRoomEmoji(title) {
      var t = String(title || '');
      var m = t.match(/^[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ\u00C0-\u024F\u0400-\u04FF]+/);
      var e = m ? m[0].trim() : '';
      return e ? e.slice(0, 2) : '💬';
    }
    function snsRoomName(title) {
      var t = String(title || '');
      return t.replace(/^[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ\u00C0-\u024F\u0400-\u04FF]+/, '').trim() || t;
    }
    /* ══════════════════════════════════════════════════════════════════════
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
      ids.forEach(function (id) { roomDelMark(id); });
      snsRooms = snsRooms.filter(function (r) { return ids.indexOf(String(r.id)) < 0; });
      RM_SEL.on = false; RM_SEL.ids = {};
      if (!snsRooms.some(function (r) { return r.id === activeRoomId; })) {
        activeRoomId = snsRooms.length ? snsRooms[0].id : '';
        roomEpoch++; SHARE.lastTs = 0;
        snsChatOpen = false;
      }
      try { saveSns(); } catch (e1) { }
      rmSelSyncBar(); snsPaintRooms();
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
    /* ── ☑️ 대화방 안 메시지 선택 모드 (2026-12-17 · 대표님 지시) ───────────
         · 말풍선을 길게 누르면 선택 모드 — 원하는 메시지만 골라 🗑️ 선택 삭제(N).
         · 이 기기 기록(localStorage)에서 그 메시지만 지우고,
           내가 보낸 메시지(서버 id 가 있는 것)는 서버 그 방에서도 지웁니다(m.u === 내 계정).
         · 나머지 메시지는 그대로 남습니다. */
    var MSG_SEL = { on: false, ids: {} };
    function msgSelCount() { return Object.keys(MSG_SEL.ids).length; }
    function msgSelAllOn() {
      var cur = shareCurRoom(); if (!cur) return false;
      var ms = cur.msgs || [];
      return ms.length > 0 && ms.every(function (m, i) { return !!MSG_SEL.ids[String(i)]; });
    }
    function msgSelSyncBar() {
      var bar = $('#msgSelBar'), box = $('#snsMsgs');
      if (box) box.classList.toggle('sel-mode', !!MSG_SEL.on);
      if (bar) bar.hidden = !MSG_SEL.on;
      if (!MSG_SEL.on) return;
      var c = msgSelCount();
      if ($('#msgSelAll')) $('#msgSelAll').textContent = msgSelAllOn() ? t1('전체 해제') : t1('전체 선택');
      if ($('#msgSelCount')) $('#msgSelCount').textContent = t1('{n}개 선택', { n: c });
      if ($('#msgSelDel')) { $('#msgSelDel').textContent = '🗑️ ' + t1('선택 삭제') + '(' + c + ')'; $('#msgSelDel').disabled = (c === 0); }
      if ($('#msgSelCancel')) $('#msgSelCancel').textContent = t1('취소');
    }
    function msgSelEnter(idx) {
      MSG_SEL.on = true; MSG_SEL.ids = {};
      if (idx !== undefined && idx !== null && idx !== '') MSG_SEL.ids[String(idx)] = true;
      msgSelSyncBar(); renderSns();
    }
    function msgSelExit() {
      if (!MSG_SEL.on) return;
      MSG_SEL.on = false; MSG_SEL.ids = {};
      msgSelSyncBar(); renderSns();
    }
    function msgSelToggle(idx) {
      if (!MSG_SEL.on) return;
      var k = String(idx);
      if (MSG_SEL.ids[k]) delete MSG_SEL.ids[k]; else MSG_SEL.ids[k] = true;
      msgSelSyncBar(); renderSns();
    }
    function msgSelToggleAll() {
      if (!MSG_SEL.on) return;
      var cur = shareCurRoom(); if (!cur) return;
      var all = msgSelAllOn();
      (cur.msgs || []).forEach(function (m, i) {
        var k = String(i);
        if (all) delete MSG_SEL.ids[k]; else MSG_SEL.ids[k] = true;
      });
      msgSelSyncBar(); renderSns();
    }
    function msgSelDelete() {
      var cur = shareCurRoom(); if (!cur) return;
      var ids = Object.keys(MSG_SEL.ids);
      if (!ids.length) return;
      var n0 = ids.length;
      try {
        if (!confirm(t1('선택한 메시지 {n}개를 지울까요?', { n: n0 }) + '\n' +
          t1('이 기기에서 지우고, 내가 보낸 메시지는 서버 대화방에서도 지웁니다. 나머지는 그대로 남습니다.'))) return;
      } catch (eC) { }
      var drop = {}, serverIds = [];
      ids.forEach(function (k) { drop[String(k)] = true; });
      cur.msgs = (cur.msgs || []).filter(function (m, i) {
        if (!drop[String(i)]) return true;
        if (m && m.me && m.i) serverIds.push(String(m.i));
        return false;
      });
      MSG_SEL.on = false; MSG_SEL.ids = {};
      try { saveSns(); } catch (e1) { }
      msgSelSyncBar(); renderSns();
      /* 내가 보낸 메시지는 서버 그 방에서도 지웁니다(서버는 m.u === 내 계정만 지웁니다) */
      if (serverIds.length) {
        try {
          sharePost('/ai/sns/messages', { room: cur.id, action: 'delmine', ids: serverIds }).catch(function () { });
        } catch (e2) { }
      }
      toast(t1('메시지 {n}개를 지웠습니다', { n: n0 }));
    }
    function msgSelApply(d, mi) {
      var picked = !!MSG_SEL.ids[String(mi)];
      d.setAttribute('data-msg-idx', String(mi));
      d.classList.add('sel');
      if (picked) d.classList.add('picked');
      var chk = document.createElement('span');
      chk.className = 'fl-check' + (picked ? ' on' : '');
      chk.setAttribute('aria-hidden', 'true');
      chk.textContent = picked ? '✓' : '';
      d.insertBefore(chk, d.firstChild);
      d.setAttribute('role', 'checkbox');
      d.setAttribute('aria-checked', picked ? 'true' : 'false');
      d.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        msgSelToggle(mi);
      }, true);
    }
    try {
      if ($('#msgSelAll')) $('#msgSelAll').addEventListener('click', msgSelToggleAll);
      if ($('#msgSelDel')) $('#msgSelDel').addEventListener('click', msgSelDelete);
      if ($('#msgSelCancel')) $('#msgSelCancel').addEventListener('click', msgSelExit);
    } catch (eMsgWire) { }
    window.LLANO_SNS_MSG_SEL_OFF = function () { try { msgSelExit(); } catch (e) { } };
    window.LLANO_SNS_MSG_SEL = function () {
      var cur = shareCurRoom();
      if (!cur || !(cur.msgs || []).length) { toast(t1('지울 메시지가 아직 없습니다')); return; }
      msgSelEnter('');
    };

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

    function snsPaintRooms() {
      var listEl = $('#snsRoomList');
      if (!listEl) return;
      listEl.innerHTML = '';
      /* 선택 모드 — 목록에서 이미 사라진 방은 선택에서도 뺍니다 */
      if (RM_SEL.on) {
        Object.keys(RM_SEL.ids).forEach(function (k) {
          if (!snsRooms.some(function (r) { return String(r.id) === k; })) delete RM_SEL.ids[k];
        });
      }
      /* 2026-12-18 — 주제 알약 · 검색어로 거른 목록 */
      var lkPubN = snsRooms.filter(function (r) { return r && LK_PUBLIC_IDS[String(r.id)]; }).length;
      if ($('#snsPillOpenN')) $('#snsPillOpenN').textContent = String(lkPubN);
      var lkList = lkRoomList();
      if(!RM_SEL.on && lkPill==='all' && window.LlanoTransfer && window.LlanoTransfer.rows(listEl,'rooms',lkRoomsQ) && !lkList.length)return;
      if (!snsRooms.length) {
        var emR = el('div', 'fl-empty');
        emR.innerHTML = '<div class="fl-empty-ic" aria-hidden="true">💬</div>' +
          '<b>' + esc(t1('대화방이 없습니다')) + '</b>' +
          '<span>' + esc(t1('아래 [+ 새 친구방]으로 새 대화방을 열 수 있습니다.')) + '</span>';
        listEl.appendChild(emR);
        return;
      }
      if (!lkList.length) {
        var emQ = el('div', 'fl-empty');
        emQ.innerHTML = '<div class="fl-empty-ic" aria-hidden="true">🔍</div>' +
          '<b>' + esc(t1('조건에 맞는 대화방이 없습니다')) + '</b>' +
          '<span>' + esc(t1('다른 주제를 고르거나 검색어를 지워 보세요.')) + '</span>';
        listEl.appendChild(emQ);
        rmSelSyncBar();
        return;
      }
      lkList.forEach(function (r) {
        /* 2026-12-22 — 미리보기는 마지막 '채팅' 메시지 기준(부재중·통화 메모는 건너뜀) */
        var last = snsRoomLastChat(r);
        var prev = last ? ((last.me ? t1('나') + ': ' : '') + String(last.text || (last.img ? t1('📷 사진') : ''))) : t1(r.sub || '');
        if (prev.length > 46) prev = prev.slice(0, 46) + '…';
        prev = snsMaskPhones(prev);
        var rid = String(r.id);
        var picked = RM_SEL.on && !!RM_SEL.ids[rid];
        var row = el('button', 'sns-room-row' + (r.id === activeRoomId ? ' on' : '') +
          (RM_SEL.on ? ' sel' : '') + (picked ? ' picked' : ''));
        row.type = 'button';
        /* 2026-12-17 (#77311) — 1:1 방(dm-…)은 상대 얼굴 사진, 사진이 없거나 단체방이면 기존 이모지 */
        var dmMemR = snsDmMemberOfRoom(r.id);
        var avR = dmMemR ? snsAvatarOf(dmMemR) : '';
        var titleShown = snsMaskPhones(snsRoomName(r.title));
        /* 2026-12-22 — 방 제목이 전화번호로만 되어 있으면 전화번호 대신 친구 이름만 표시 */
        if (dmMemR && dmMemR.name && /\d{3,4}[-.\s.]?\d{4}/.test(String(r.title || ''))) titleShown = snsMaskPhones(String(dmMemR.name));
        row.title = titleShown;
        row.innerHTML =
          (RM_SEL.on ? selCheckHtml(picked) : '') +
          '<span class="rr-ava' + (avR ? ' has-img' : '') + '" aria-hidden="true">' + (avR ? avaSlotHtml(avR, '') : esc(snsRoomEmoji(r.title))) + '</span>' +
          '<span class="rr-txt"><b>' + esc(titleShown) + '</b><i>' + esc(prev) + '</i></span>' +
          '<span class="rr-meta">' + (snsUnreadOf(rid) ? '<i class="rr-un" aria-label="' + esc(t1('읽지 않음')) + '">' + (snsUnreadOf(rid) > 99 ? '99+' : String(snsUnreadOf(rid))) + '</i>' : '') + esc(last ? (last.at || '') : '') + '</span>';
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
    }
    function renderSns() {
      renderMembersBar();
      snsPaintRooms();
      snsSyncPanes();
      if (snsTabCur === 'calllog' && !snsChatOpen) { try { paintCallLog(); } catch (eCL3) { } }

      var cur = snsRooms.find(function (r) { return r.id === activeRoomId; }) || snsRooms[0];
      if (!cur) { if ($('#snsMsgs')) $('#snsMsgs').innerHTML = ''; return; }
      if ($('#snsRoomTitle')) $('#snsRoomTitle').textContent = snsMaskPhones(cur.title);
      if ($('#snsRoomSub')) $('#snsRoomSub').textContent = t1(cur.sub) + (friends.length ? t1(' · 친구 {n}명', { n: friends.length }) : '');
      /* 2026-12-17 (#77311) — 1:1 대화방 헤더 얼굴 사진 (있을 때만) */
      var avaHd = $('#snsRoomAva');
      if (avaHd) {
        var dmHd = snsDmMemberOfRoom(cur.id);
        var avHd = dmHd ? snsAvatarOf(dmHd) : '';
        avaHd.hidden = !avHd;
        avaHd.classList.toggle('has-img', !!avHd);
        avaHd.innerHTML = avHd ? avaSlotHtml(avHd, '') : '';
      }
      var box = $('#snsMsgs'); if (!box) return;
      box.innerHTML = '';
      /* 2026-12-16 — 새 1:1 방처럼 대화가 비어 있을 때 빈 화면 대신 안내 */
      if (!(cur.msgs || []).length) {
        box.appendChild(el('div', 'sns-empty',
          '<b>' + esc(t1('아직 대화가 없습니다')) + '</b><span>' + esc(t1('아래에 첫 메시지를 보내 보세요')) + '</span>'));
      }
      var lang2 = curLang();
      /* 2026-12-17 (#77311) — 상대 말풍선 왼쪽에 그 사람 얼굴 사진 (사진이 없으면 기존 그대로) */
      function snsMsgMemberOf(m) {
        if (!m || m.me) return null;
        var byName = snsMemberByName(m.who);
        if (byName) return byName;
        if (String(cur.id || '').indexOf('dm-') === 0) return snsDmMemberOfRoom(cur.id);
        return null;
      }
      function snsMsgAppend(d, m) {
        var mm = snsMsgMemberOf(m);
        var avU = mm ? snsAvatarOf(mm) : '';
        if (!avU) { box.appendChild(d); return; }
        var row = document.createElement('div');
        row.className = 'sns-mrow other';
        var av = document.createElement('span');
        av.className = 'sns-msg-ava has-img';
        av.setAttribute('aria-hidden', 'true');
        av.innerHTML = avaSlotHtml(avU, '');
        row.appendChild(av); row.appendChild(d);
        box.appendChild(row);
      }
      (cur.msgs || []).forEach(function (m, mi) {
        var d = document.createElement('div');
        d.className = 'sns-msg ' + (m.me ? 'me' : 'other');
        /* 🛰️ 위성 뷰 카드(장소·여행지) — 좌표가 담긴 메시지는 지도 카드로 그립니다 */
        var geoMsg = null;
        try { if (window.LLANO_GEO && m.text) geoMsg = window.LLANO_GEO.parse(m.text); } catch (e) { geoMsg = null; }
        if (geoMsg) {
          d.innerHTML = '<small>' + esc(m.who) + ' · ' + esc(m.at || '') + (m.delivery === 'unknown' ? ' ⚠ 전송 미확인' : m.delivery === 'pending' ? ' …' : '') + '</small>';
          d.appendChild(window.LLANO_GEO.card(geoMsg));
          if (MSG_SEL.on) msgSelApply(d, mi);
          else attachSelLongPress(d, function () { if (!MSG_SEL.on) msgSelEnter(mi); });
          snsMsgAppend(d, m);
          return;
        }
        var body = m.img ? ('<img src="' + esc(m.img) + '" alt="첨부사진">' + (m.text ? '<div style="margin-top:4px">' + esc(m.text) + '</div>' : '')) : esc(m.text);
        d.innerHTML = '<small>' + esc(m.who) + ' · ' + esc(m.at || '') + (m.delivery === 'unknown' ? ' ⚠ 전송 미확인' : m.delivery === 'pending' ? ' …' : '') + '</small><div class="sb">' + body + '</div>';
        /* 🌐 번역 줄 — 같은 언어면 원문 하나, 다른 언어면 번역문을 말풍선 아래에 */
        if (m.text && m.img !== undefined && String(m.text).trim() && !/^📎|^📷/.test(String(m.text).trim())) {
          var showTr = snsTransOn;
          var tr = trCached(lang2, m.text);
          var flip = lang2 + '\u0002' + m.text;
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
        if (MSG_SEL.on) msgSelApply(d, mi);
        else attachSelLongPress(d, function () { if (!MSG_SEL.on) msgSelEnter(mi); });
        snsMsgAppend(d, m);
      });
      msgSelSyncBar();
      if (snsTransOn) { try { snsTranslatePending(); } catch (e) {} }
      try { if (L18) L18.apply(box); } catch (e) {}
      try { if (window.LLANO_GEO) window.LLANO_GEO.afterRender(box); } catch (e) {}
      box.scrollTop = box.scrollHeight;
    }

    function speakText(txt) {
      if (!txt) return;
      toast('🔊 음성으로 읽어드리는 중...');
      fetch(API + '/ai/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: txt, voice: 'coral', speed: 1.0, uid: loUid() })
      }).then(function (r) {
        if (!r.ok) throw new Error('tts_err');
        return r.blob();
      }).then(function (b) {
        var u = URL.createObjectURL(b);
        var au = new Audio(u);
        au.play().catch(function () {});
      }).catch(function () {
        if ('speechSynthesis' in window) {
          var u = new SpeechSynthesisUtterance(txt);
          u.lang = document.documentElement.lang || 'ko-KR';
          speechSynthesis.speak(u);
        }
      });
    }

    /* SNS 톡 음성 입력 (고정밀 연속 음성 인식) */
    var snsRec = null, snsRecOn = false;
    if ($('#snsMic')) $('#snsMic').addEventListener('click', function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { toast('이 브라우저는 음성 인식을 지원하지 않습니다'); return; }
      if (snsRecOn && snsRec) {
        try { snsRec.stop(); } catch (e) {}
        snsRecOn = false;
        $('#snsMic').classList.remove('on');
        return;
      }
      snsRec = new SR();
      var cl = 'ko-KR';
      try { var l = localStorage.getItem(DH_LS_LANG) || 'ko'; cl = l === 'ko' ? 'ko-KR' : (l === 'ja' ? 'ja-JP' : (l === 'zh' ? 'zh-CN' : 'en-US')); } catch (e) {}
      snsRec.lang = cl;
      snsRec.continuous = true;
      snsRec.interimResults = true;
      var baseTxt = ($('#snsInput') && $('#snsInput').value) || '';
      if (baseTxt && baseTxt.slice(-1) !== ' ') baseTxt += ' ';
      snsRec.onresult = function (ev) {
        var fin = '', inter = '';
        for (var i = 0; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) fin += ev.results[i][0].transcript;
          else inter += ev.results[i][0].transcript;
        }
        if ($('#snsInput')) $('#snsInput').value = (baseTxt + fin + inter).trim();
      };
      snsRec.onend = function () {
        snsRecOn = false;
        if ($('#snsMic')) $('#snsMic').classList.remove('on');
      };
      snsRec.onerror = function () {
        snsRecOn = false;
        if ($('#snsMic')) $('#snsMic').classList.remove('on');
        toast('마이크 권한을 허용해 주세요');
      };
      snsRec.start();
      snsRecOn = true;
      $('#snsMic').classList.add('on');
      toast('🎙️ 말씀하시면 바로 글자로 입력됩니다');
    });

    /* 📹 무설치 1초 자체 화상·카메라 엔진 (다단계 자동 폴백 + 1:1/다자간 자동 레이아웃) */
    var localStream = null;
    var roomKeys = ['atomy-global', 'llano-estate', 'myeongun-saju', 'llano-market', 'llano-jobs'];
    var callUrlRoomApplied = false;
    var camFacing = 'user';
    var camOn = true, micOn = true;
    var currentCallRoom = '글로벌 톡';
    var callLayoutMode = 'auto'; // 'auto' | 'solo' | 'one-to-one' | 'multi'
    var remotePeerCount = 0;

    /* 참여자 수(나 포함 n)에 따른 열 수 — 1명 1열 · 2명 2분할 · 3~4명 2×2 · 5~6명 3×2(모바일 2×3)
       · 7~9명 3×3 · 10~12명 PC 4×3 / 모바일 2×5 (지시 #70480) */
    function callGridCols(n) {
      var mob = (window.innerWidth || 1024) <= 640;
      if (n <= 1) return 1;
      if (n <= 4) return 2;
      if (n <= 6) return mob ? 2 : 3;
      if (n <= 9) return 3;
      return mob ? 2 : 4;
    }
    function updateCallLayout() {
      var g = $('#videoGrid');
      if (!g) return;
      var eff = callLayoutMode;
      var n = Math.max(1, Number(remotePeerCount || 0) + 1);
      if (eff === 'auto') {
        if (remotePeerCount >= 2) eff = 'multi';
        else if (remotePeerCount === 1) eff = 'one-to-one';
        else eff = 'solo';
      }
      g.setAttribute('data-layout', eff);
      g.setAttribute('data-count', String(Math.min(12, n)));
      if (eff === 'multi') {
        var cols = callGridCols(n);
        g.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
        /* 행 높이는 auto-rows 로 — 화면에 다 들어가면 균등하게 늘고, 넘치면 최소 높이를 지키며 스크롤됩니다
           (고정 rows 를 쓰면 모바일에서 타일이 칸보다 커져 겹쳐 보입니다) */
        g.style.gridTemplateRows = '';
        g.style.gridAutoRows = 'minmax(' + (window.innerWidth <= 640 ? 88 : 96) + 'px, 1fr)';
        g.style.overflowY = 'auto';
      } else {
        g.style.gridTemplateColumns = '';
        g.style.gridTemplateRows = '';
        g.style.gridAutoRows = '';
        g.style.overflowY = '';
      }
      var btn = $('#btnCallLayout');
      if (btn) btn.textContent = eff === 'multi' ? t1('👥 다자간 분할 ({n}명)', { n: n }) : t1('⛶ 1:1 전체화면');
    }

    function applyLocalStream(stream, label) {
      localStream = stream;
      try { cnAttachTracks(stream); } catch (e) { }
      var lv = $('#localVideo');
      if (lv) { lv.srcObject = stream; lv.play().catch(function () {}); }
      if ($('#camFallback') && !camManual) $('#camFallback').hidden = true;
      if ($('#camStatus')) $('#camStatus').textContent = label || t1('● 라이브 ON');
      try { if (camManual) camSettingsPaint(); } catch (e) {}
      updateCallLayout();
    }

    /* ══════════════════════════════════════════════════════════════════════
       📷 카메라 고르기 (2026-12-15) — LG 노트북 등에서 Mirametrix Virtual Camera 같은
         가상 카메라가 기본으로 잡혀 검은 화면·X 가 뜨는 문제를 막습니다.
         · 실제 물리 카메라(USB webcam·내장 카메라)를 먼저 고르고, 없거나 실패하면 기존 방식으로 폴백
         · 안내 화면에서 감지된 모든 카메라를 버튼으로 보여 주고, 누르면 그 카메라로 바로 켭니다
       ══════════════════════════════════════════════════════════════════════ */
    var CAM_VIRTUAL_RE = /(virtual|mirametrix|obs|snap camera|snapcam|manycam|droidcam|xsplit|epoccam|camtwist|iriun|ndi|screen ?capture|가상 ?카메라|仮想カメラ|虚拟摄像头)/i;
    var camDevices = [];      /* 마지막으로 확인한 videoinput 목록 */
    var camManual = false;    /* ⚙️ 설정 화면을 직접 열었는지 (켜져도 장치 목록 유지) */
    var camActiveId = '';     /* 지금 쓰는 카메라 deviceId */
    var camActiveLabel = '';
    function camIsVirtual(d) {
      return CAM_VIRTUAL_RE.test(String((d && d.label) || ''));
    }
    function camRank(d, i) {
      var l = String((d && d.label) || '');
      if (!l) return 5;                                     /* 권한 전 — 이름을 모릅니다 */
      if (camIsVirtual(d)) return 90;                       /* 가상 카메라는 맨 뒤 */
      if (/usb|webcam|external|외장|전면|logitech|c920|c922|brio|elgato|razer|fhd|1080/i.test(l)) return 1;
      if (/integrated|내장|built-?in|facetime|ir camera|hd camera|front/i.test(l)) return 2;
      return 3;
    }
    function camReal(list) {
      var vids = (list || []).filter(function (d) { return d && d.kind === 'videoinput'; });
      vids.sort(function (a, b) { return camRank(a) - camRank(b); });
      return vids;
    }
    function camFirstRealId(list) {
      var vids = camReal(list);
      for (var i = 0; i < vids.length; i++) {
        if (!camIsVirtual(vids[i]) && vids[i].deviceId) return vids[i].deviceId;
      }
      return '';
    }
    function camLoadDevices() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve([]);
      return navigator.mediaDevices.enumerateDevices().then(function (list) {
        camDevices = camReal(list);
        return camDevices;
      }).catch(function () { return camDevices; });
    }
    function camName(d, i) {
      var l = String((d && d.label) || '').trim();
      if (!l) return t1('카메라') + ' ' + (i + 1);
      return l.length > 38 ? l.slice(0, 38) + '…' : l;
    }

    function showCamGuide(err, voiceOnly, manual) {
      var name = (err && err.name) ? err.name : '';
      var title = voiceOnly ? t1('카메라만 꺼져 있어요 (음성 통화는 연결됨)') : t1('카메라가 꺼져 있거나 권한이 차단됐어요');
      var T = function (x) { return t1(x); };
      var guide =
        '<div>1️⃣ <b>' + T('인터넷 창') + '</b>: ' + T('주소창 왼쪽 🔒 → 카메라') + ' <b>' + T('허용') + '</b></div>' +
        '<div>2️⃣ <b>' + T('노트북') + '</b>: ' + T('설정 → 개인정보 → 카메라') + ' <b>' + T('켬') + '</b></div>' +
        '<div>3️⃣ <b>' + T('기타') + '</b>: ' + T(': 렌즈 덮개 · 다른 화상앱(줌/카톡) 종료') + '</div>';
      if (manual) {
        title = t1('⚙️ 카메라·마이크 설정');
        guide =
          '<div style="font-size:12.5px;color:#e2e8f0;line-height:1.55">' + t1('아래 버튼 한 번이면 바로 켜집니다.') + '<br><span style="font-size:11.5px;color:#94a3b8">' + t1('안 되면 주소창 🔒 → 카메라·마이크') + ' <b>' + t1('허용') + '</b>' + t1('만 눌러 주세요.') + '</span></div>';
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        title = voiceOnly ? t1('카메라 권한이 차단돼 있어요 (음성만 연결됨)') : t1('브라우저 카메라 권한이 차단돼 있어요');
        guide =
          '<div>1️⃣ <b>' + t1('주소창 왼쪽 🔒(설정)') + '</b> ' + t1('클릭') + ' → ' + t1('카메라') + ' <b>' + t1('허용') + '</b></div>' +
          '<div>2️⃣ <b>' + t1('노트북 설정') + '</b> → ' + t1('개인정보 및 보안 → 카메라') + ' <b>' + t1('켬') + '</b></div>' +
          '<div>3️⃣ ' + t1('설정 후 아래') + ' <b>' + t1('카메라 다시 켜기') + '</b>' + t1('를 눌러 주세요.') + '</div>';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        title = t1('노트북 카메라를 찾지 못했어요');
        guide =
          '<div>1️⃣ ' + t1('노트북') + ' <b>' + t1('웹캠 덮개') + '</b> ' + t1('키보드') + ' <b>Fn+&#128247;</b> ' + t1('확인') + '</div>' +
          '<div>2️⃣ <b>' + t1('설정') + '</b> → ' + t1('개인정보 및 보안 → 카메라') + ' <b>' + t1('켬') + '</b></div>' +
          '<div>3️⃣ ' + t1('외장 카메라는 USB 연결을 확인한 뒤 다시 눌러 주세요.') + '</div>';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        title = t1('다른 프로그램이 카메라를 사용 중이에요');
        guide =
          '<div>1️⃣ <b>Zoom</b> · ' + t1('다른 탭') + ' — ' + t1('켜진 카메라를 꺼 주세요.') + '</div>' +
          '<div>2️⃣ ' + t1('아래') + ' <b>' + t1('카메라 다시 켜기') + '</b> ' + t1('를 누르면 바로 연결돼요.') + '</div>';
      }
      if ($('#camFallbackTitle')) $('#camFallbackTitle').textContent = title;
      if ($('#camFallbackSub')) $('#camFallbackSub').innerHTML = guide;
      if ($('#btnCamRetry')) $('#btnCamRetry').textContent = manual ? t1('📸 지금 카메라·마이크 바로 켜기') : t1('📹 카메라 다시 켜기');
      if ($('#camFallback')) $('#camFallback').hidden = false;
      /* 🎛 장치 목록 — 브라우저가 알려 주는 카메라·마이크 이름을 보여 줍니다 (2026-12-15) */
      camPaintDevices();
    }

    /* 감지된 카메라를 버튼으로 — 누르면 그 카메라로 바로 켭니다 */
    function camPaintDevices() {
      var dv = $('#camGuideDevs');
      if (!dv) return;
      dv.innerHTML = '<div style="opacity:.85">' + t1('장치 확인 중…') + '</div>';
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) { dv.innerHTML = ''; return; }
      navigator.mediaDevices.enumerateDevices().then(function (list) {
        camDevices = camReal(list);
        var mics = (list || []).filter(function (d) { return d && d.kind === 'audioinput'; });
        var html = '';
        if (!camDevices.length) {
          html += '<div>' + t1('(권한 허용 후 이름이 보입니다)') + '</div>';
        } else {
          html += '<div style="font-weight:900;color:#fde68a;margin-bottom:4px">' + t1('📹 카메라 {n}개', { n: camDevices.length }) +
            ' — ' + t1('실제 카메라를 누르면 바로 그 카메라로 켜집니다') + '</div>';
          html += '<div style="display:flex;flex-wrap:wrap;gap:5px;justify-content:center">';
          camDevices.forEach(function (d, i) {
            var on = d.deviceId && d.deviceId === camActiveId;
            var vir = camIsVirtual(d);
            html += '<button type="button" data-camid="' + d.deviceId + '"' +
              ' style="max-width:100%;padding:6px 11px;border-radius:99px;font-size:11.5px;font-weight:800;cursor:pointer;' +
              'background:' + (on ? '#22c55e' : (vir ? 'rgba(148,163,184,.22)' : 'rgba(15,23,42,.72)')) + ';' +
              'color:' + (on ? '#04220f' : '#e2e8f0') + ';border:1px solid ' + (on ? '#16a34a' : 'rgba(226,232,240,.35)') + '">' +
              (on ? '✅ ' : (vir ? '⚠️ ' : '📷 ')) + camName(d, i) + '</button>';
          });
          html += '</div>';
          if (camDevices.some(camIsVirtual)) {
            html += '<div style="margin-top:6px;color:#fca5a5;font-weight:800">' + t1('가상 카메라가 잡히면 위 목록에서 실제 카메라를 눌러 주세요') + '</div>';
          }
        }
        html += '<div style="margin-top:6px">' + t1('🎙️ 마이크 {n}개', { n: mics.length }) + '</div>';
        html += '<div style="margin-top:6px"><button type="button" data-camcopy="chrome://settings/content/camera" ' +
          'style="padding:5px 10px;border-radius:99px;font-size:11px;font-weight:800;background:rgba(15,23,42,.72);color:#e2e8f0;border:1px solid rgba(226,232,240,.35);cursor:pointer">' +
          '📋 ' + t1('주소 복사') + '</button> <code style="font-size:10.5px;color:#cbd5e1">chrome://settings/content/camera</code></div>';
        dv.innerHTML = html;
      }).catch(function () { dv.innerHTML = ''; });
    }
    /* 목록·복사 버튼 — 화면이 다시 그려져도 한 번만 연결합니다 */
    if (!window.__camDevWired) {
      window.__camDevWired = true;
      document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target : null;
        var b = t && t.closest ? t.closest('[data-camid]') : null;
        if (b) {
          var id = b.getAttribute('data-camid');
          toast(t1('카메라를 바꾸는 중…'));
          startLocalMedia(id);
          return;
        }
        var c = t && t.closest ? t.closest('[data-camcopy]') : null;
        if (c) {
          var txt = c.getAttribute('data-camcopy') || '';
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(txt).then(function () { toast(t1('주소를 복사했어요 — 주소창에 붙여넣고 Enter')); }).catch(function () { toast(txt); });
            } else { toast(txt); }
          } catch (err) { toast(txt); }
        }
      }, true);
    }

    function startLocalMedia(deviceId) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if ($('#camStatus')) $('#camStatus').textContent = t1('브라우저 미지원');
        showCamGuide(null, false);
        return;
      }
      /* 📞 음성 통화 — 카메라를 아예 요청하지 않습니다(권한 팝업·검은 화면 없음) */
      if (window.__LLANO_AUDIO_ONLY) {
        if ($('#camStatus')) $('#camStatus').textContent = t1('음성 연결 중...');
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
          .then(function (s) { applyLocalStream(s, t1('🎙️ 음성만 ON')); if ($('#camFallback')) $('#camFallback').hidden = true; })
          .catch(function () {
            if ($('#camStatus')) $('#camStatus').textContent = t1('마이크 권한 필요');
            toast('🎙️ 마이크를 허용해 주세요 — 카메라 없이 음성으로 연결합니다');
          });
        return;
      }
      if ($('#camStatus')) $('#camStatus').textContent = t1('카메라 연결 중...');
      if ($('#camFallback') && !camManual) $('#camFallback').hidden = true;
      var gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      var wantId = String(deviceId || '');

      function okStream(s, label) {
        try {
          var tr = s.getVideoTracks ? s.getVideoTracks()[0] : null;
          var st = tr && tr.getSettings ? tr.getSettings() : null;
          if (st && st.deviceId) camActiveId = st.deviceId;
          camActiveLabel = (tr && tr.label) ? tr.label : '';
        } catch (e) { }
        var shown = (label || t1('● 라이브 ON'));
        var pretty = (camActiveLabel || '').replace(/\s*\([0-9a-f:]{4,}\)\s*$/i, '').trim();
        if (pretty) shown += ' · ' + (pretty.length > 20 ? pretty.slice(0, 20) + '…' : pretty);
        applyLocalStream(s, shown);
      }

      function tryPref(pref) {
        /* { deviceId: pref } 로 카메라 하나를 콕 집어 켭니다 (audio 는 항상 함께 시도) */
        return gUM({ video: { deviceId: pref, width: { ideal: 640 }, height: { ideal: 480 } }, audio: true })
          .then(function (s) { okStream(s, t1('● 라이브 ON')); return true; })
          .catch(function () { return false; });
      }

      /* ① 사용자가 고른 카메라가 있으면 그것부터 */
      var pre = Promise.resolve(false);
      if (wantId) pre = tryPref({ exact: wantId }).then(function (ok) { return ok || tryPref({ ideal: wantId }); });
      pre.then(function (picked) {
        if (picked) return true;
        /* ② 실제 물리 카메라 자동 선택 — 가상 카메라(Mirametrix 등)는 뒤로 */
        return camLoadDevices().then(function (list) {
          var realId = camFirstRealId(list);
          if (!realId) return false;
          return tryPref({ exact: realId }).then(function (ok) { return ok || tryPref({ ideal: realId }); });
        });
      }).then(function (picked) {
        if (picked) return;
        return gUM({ video: { facingMode: camFacing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: true })
          .then(function (s) { okStream(s, t1('● 라이브 ON')); })
          .catch(function (err1) {
            return gUM({ video: true, audio: true })
              .then(function (s) { okStream(s, t1('● 라이브 ON')); })
              .catch(function (err2) {
                return gUM({ video: true, audio: false })
                  .then(function (s) { okStream(s, t1('📹 영상만 ON')); toast('카메라만 연결됐어요 (마이크 권한 확인)'); })
                  .catch(function (err3) {
                    return gUM({ video: false, audio: true })
                      .then(function (s) {
                        applyLocalStream(s, t1('🎙️ 음성만 ON'));
                        showCamGuide(err3 || err2 || err1, true);
                      })
                      .catch(function (err4) {
                        if ($('#camStatus')) $('#camStatus').textContent = t1('권한 확인 필요');
                        showCamGuide(err4 || err3 || err2 || err1, false);
                      });
                  });
              });
          });
      });
    }

    if ($('#btnCamRetry')) $('#btnCamRetry').addEventListener('click', function () { startLocalMedia(camActiveId || ''); });
    /* ⚙️ 카메라·마이크 설정 — 누르는 즉시 카메라·마이크를 켭니다 (원클릭, 2026-12-15) */
    /* ⚙️ 설정은 화상 화면의 축소/확대(transform) 밖으로 꺼내 화면 폭 전체를 씁니다 */
    var camFallbackHome = null;
    function camDetachGuide() {
      var fb = $('#camFallback');
      if (!fb) return;
      if (!camFallbackHome) camFallbackHome = fb.parentNode;
      if (fb.parentNode !== document.body) document.body.appendChild(fb);
      fb.classList.add('cam-global');
    }
    function camReattachGuide() {
      var fb = $('#camFallback');
      if (!fb) return;
      fb.classList.remove('cam-global');
      if (camFallbackHome && fb.parentNode === document.body) camFallbackHome.appendChild(fb);
    }
    /* ⚙️ 전용 설정 창 — 화상 화면 구조가 다시 그려져도 안전하게 화면 위에 따로 띄웁니다 */
    function camSettingsPaint() {
      var box = document.getElementById('camSetList');
      if (!box) return;
      box.innerHTML = '<div style="opacity:.8;font-size:12px">' + t1('장치 확인 중…') + '</div>';
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) { box.innerHTML = ''; return; }
      navigator.mediaDevices.enumerateDevices().then(function (list) {
        camDevices = camReal(list);
        var mics = (list || []).filter(function (d) { return d && d.kind === 'audioinput'; });
        var h = '';
        if (!camDevices.length) {
          h += '<div style="font-size:12px;color:#cbd5e1">' + t1('(권한 허용 후 이름이 보입니다)') + '</div>';
        } else {
          h += '<div class="cam-set-hd">' + t1('📹 카메라 {n}개', { n: camDevices.length }) + ' — ' + t1('실제 카메라를 누르면 바로 그 카메라로 켜집니다') + '</div>';
          h += '<div class="cam-set-list">';
          camDevices.forEach(function (d, i) {
            var on = d.deviceId && d.deviceId === camActiveId;
            var vir = camIsVirtual(d);
            h += '<button type="button" class="cam-set-btn' + (on ? ' on' : '') + (vir ? ' vir' : '') + '" data-camid="' + d.deviceId + '">' +
              (on ? '✅ ' : (vir ? '⚠️ ' : '📷 ')) + camName(d, i) + '</button>';
          });
          h += '</div>';
          if (camDevices.some(camIsVirtual)) h += '<div class="cam-set-warn">' + t1('가상 카메라가 잡히면 위 목록에서 실제 카메라를 눌러 주세요') + '</div>';
        }
        h += '<div class="cam-set-mic">' + t1('🎙️ 마이크 {n}개', { n: mics.length }) + '</div>';
        h += '<div class="cam-set-copy"><button type="button" data-camcopy="chrome://settings/content/camera">📋 ' + t1('주소 복사') + '</button><code>chrome://settings/content/camera</code></div>';
        box.innerHTML = h;
      }).catch(function () { box.innerHTML = ''; });
    }
    function camSettingsClose() {
      var o = document.getElementById('camSettingsOverlay');
      if (o) o.remove();
      camManual = false;
    }
    function camSettingsOpen() {
      camManual = true;
      camSettingsClose();
      camManual = true;
      var o = document.createElement('div');
      o.id = 'camSettingsOverlay';
      o.className = 'cam-set-overlay';
      o.innerHTML =
        '<div class="cam-set-card">' +
          '<button type="button" class="cam-set-x" id="camSetX" aria-label="' + t1('닫기') + '">✕</button>' +
          '<h3>' + t1('⚙️ 카메라·마이크 설정') + '</h3>' +
          '<p>' + t1('아래 버튼 한 번이면 바로 켜집니다.') + ' ' + t1('안 되면 주소창 🔒 → 카메라·마이크') + ' <b>' + t1('허용') + '</b>' + t1('만 눌러 주세요.') + '</p>' +
          '<div id="camSetList"></div>' +
          '<div class="cam-set-acts"><button type="button" class="primary" id="camSetOn">📸 ' + t1('지금 카메라·마이크 바로 켜기') + '</button>' +
          '<button type="button" class="ghost" id="camSetClose">' + t1('닫기') + '</button></div>' +
        '</div>';
      document.body.appendChild(o);
      o.addEventListener('click', function (e) { if (e.target === o) camSettingsClose(); });
      var x = document.getElementById('camSetX'); if (x) x.addEventListener('click', camSettingsClose);
      var cl = document.getElementById('camSetClose'); if (cl) cl.addEventListener('click', camSettingsClose);
      var on = document.getElementById('camSetOn'); if (on) on.addEventListener('click', function () { startLocalMedia(camActiveId || ''); });
      camSettingsPaint();
      startLocalMedia(camActiveId || '');
      toast('📸 카메라·마이크를 켜는 중… 허용 창이 뜨면 [허용]만 눌러 주세요');
    }
    function avSettingsOpen() {
      camSettingsOpen();
    }
    if ($('#btnAvSettings')) $('#btnAvSettings').addEventListener('click', avSettingsOpen);
    if ($('#btnAvSettingsTop')) $('#btnAvSettingsTop').addEventListener('click', avSettingsOpen);
    if ($('#btnCamGuideClose')) $('#btnCamGuideClose').addEventListener('click', function () { camManual = false; if ($('#camFallback')) $('#camFallback').hidden = true; camReattachGuide(); });
    if ($('#btnCamPermNow')) $('#btnCamPermNow').addEventListener('click', function () { startLocalMedia(); });
    /* 💻 Windows 카메라 권한 설정 바로 열기 — 브라우저가 막으면 안내만 합니다(웹이 자동 해제할 수 없음) */
    if ($('#btnWinCamSettings')) $('#btnWinCamSettings').addEventListener('click', function (e) {
      e.preventDefault();
      try { window.location.href = 'ms-settings:privacy-webcam'; } catch (err) { }
      toast('💻 안 열리면: 시작 → 설정 → 개인정보 및 보안 → 카메라 → 켬');
    });
    if ($('#btnCallLayout')) $('#btnCallLayout').addEventListener('click', function () {
      var g = $('#videoGrid');
      var cur = g ? g.getAttribute('data-layout') : 'solo';
      callLayoutMode = (cur === 'multi') ? (remotePeerCount === 1 ? 'one-to-one' : 'solo') : 'multi';
      updateCallLayout();
      toast(callLayoutMode === 'multi' ? t1('👥 다자간 분할 화면으로 바꿨어요') : t1('⛶ 1:1 전체화면으로 바꿨어요'));
    });
    if ($('#btnCallFullscreen')) $('#btnCallFullscreen').addEventListener('click', function () {
      var st = $('#callStage');
      if (!st) return;
      if (!document.fullscreenElement && st.requestFullscreen) st.requestFullscreen().catch(function () {});
      else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    });

    function stopLocalMedia() {
      if (localStream) {
        localStream.getTracks().forEach(function (t) { t.stop(); });
        localStream = null;
      }
      var lv = $('#localVideo');
      if (lv) lv.srcObject = null;
      if ($('#camStatus')) $('#camStatus').textContent = '통화 종료';
    }


    /* ══════════════════════════════════════════════════════════
       📹 실제 화상 연결 (2026-12-15)
       · llano-api /ai/call/signal 로 Offer/Answer/ICE 를 주고받습니다(폴링 2.5초).
       · 상대 화면이 실제로 이 화면에 뜹니다. TURN 중계가 없어 일부 사내망·통신사에서는
         연결이 막힐 수 있고, 그때는 아래 [줌 링크]로 그대로 이어서 하실 수 있습니다.
       ══════════════════════════════════════════════════════════ */
    var NETCALL = { on: false, room: '', me: '', name: '', timer: null, pcs: {}, fail: 0, tick: 0, token: 0,
      g: '', lang: '', peerG: {}, peerLang: {}, peerCount: 0, dcs: [], targetPhone: '', targetName: '' };
    /* 2026-12-16 — STUN(공인 주소 확인) + TURN(중계) 목록. TURN 자격증명이 준비되면 window.__LLANO_TURN 으로 밀어 넣습니다. */
    function llanoIceServers() {
      var list = [
        { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.relay.metered.ca:80' }
      ];
      try {
        if (Array.isArray(window.__LLANO_TURN)) window.__LLANO_TURN.forEach(function (x) { if (x && x.urls) list.push(x); });
        else if (window.__LLANO_TURN && window.__LLANO_TURN.urls) list.push(window.__LLANO_TURN);
      } catch (e) { }
      return list;
    }
    /* 서버(/ai/call/ice)에 TURN 이 설정돼 있으면 받아 둡니다 (없으면 STUN 만으로 기존과 동일)
       2026-12-17 (#fixall) — 자격증명은 1시간이면 만료됩니다. 통화 시작 시·45분마다 새로 받아
       '앱을 켜 둔 채 오래 뒤에 건 통화'가 TURN 없이 실패하지 않게 합니다. */
    var LLANO_ICE = { at: 0, fetching: null };
    function llanoIceRefresh() {
      if (LLANO_ICE.fetching) return LLANO_ICE.fetching;
      LLANO_ICE.fetching = fetch(API + '/ai/call/ice').then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.ok && Array.isArray(j.iceServers)) {
          var t = j.iceServers.filter(function (x) { return x && /^turns?:/.test(String(x.urls || '')); });
          if (t.length) { window.__LLANO_TURN = t; LLANO_ICE.at = Date.now(); }
        }
        LLANO_ICE.fetching = null;
        return true;
      }).catch(function () { LLANO_ICE.fetching = null; return false; });
      return LLANO_ICE.fetching;
    }
    try { llanoIceRefresh(); } catch (eIce) { }
    try { window.__LLANO_CALL = NETCALL; } catch (e0) { }
    function cnPid() {
      var p = '';
      /* 같은 PC에서 창 두 개로 시험하거나, 한 기기를 여러 사람이 쓸 때를 위한 지정값 */
      try { p = new URLSearchParams(location.search).get('pid') || ''; } catch (e0) { p = ''; }
      if (p) return String(p).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'pguest';
      try { p = localStorage.getItem('llano.call.pid') || ''; } catch (e) { }
      if (!p) {
        p = 'p' + Math.random().toString(36).slice(2, 9);
        try { localStorage.setItem('llano.call.pid', p); } catch (e) { }
      }
      return p;
    }
    /* 2026-12-16 — 시그널 보내기를 '한 줄로' 세웁니다.
       서버는 보낸 사람별 사서함에 append(읽고-쓰기)하므로, 같은 사람이 두 건을 동시에 보내면
       늦은 쪽이 앞 문장을 덮을 수 있습니다. 큐로 순서를 지키면 유실이 사라집니다. */
    var CN_SEND_Q = Promise.resolve();
    function cnPostRaw(body) {
      return fetch(API + '/ai/call/signal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
      }).then(function (r) {
        if (r.status === 429) {
          /* 잠깐 몰렸을 때 한 번만 다시 시도 — 자막·연결 신호가 조용히 사라지지 않게 */
          return new Promise(function (res) { setTimeout(res, 450); })
            .then(function () {
              return fetch(API + '/ai/call/signal', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
              });
            }).then(function (r2) { return r2.json(); }).catch(function () { return null; });
        }
        return r.json();
      }).catch(function () { return null; });
    }
    function cnPost(body) {
      var act = String((body && body.action) || '').toLowerCase();
      if (act !== 'send') return cnPostRaw(body);
      var p = CN_SEND_Q.then(function () { return cnPostRaw(body); });
      CN_SEND_Q = p.catch(function () { });
      return p;
    }
    function cnStatus(txt, off) {
      var n = $('#callNetState');
      if (!n) return;
      n.textContent = txt;
      n.className = 'sns-net' + (off ? ' off' : '');
      if (off) cnFallbackBtn();
      try { callInvitePaint(); } catch (eP0) { }
    }
    /* ══════════════════════════════════════════════════════════════════════
       💬 통화 대기 중 문자 초대 (2026-12-16)
         · 상대가 라노를 안 켜 뒀거나 번호만 저장된 친구일 때, 통화 화면 안의
           큰 [💬 010-XXXX-XXXX로 통화 링크 바로 보내기(문자)] 버튼으로 sms: 링크 실행
         · 내 방 초대 링크(?mode=call&room=…)가 자동으로 채워집니다.
       ══════════════════════════════════════════════════════════════════════ */
    function callInviteUrl() {
      var rk = (NETCALL && NETCALL.room) || 'atomy-global';
      return location.origin + '/ai/?mode=call&room=' + encodeURIComponent(String(rk).replace(/\s+/g, '-'));
    }
    function callSmsHref() {
      var ph = String((NETCALL && NETCALL.targetPhone) || '').replace(/[^0-9]/g, '');
      if (ph.length < 9) return '';
      var who = (S.profile && S.profile.nick) ? S.profile.nick : '친구';
      var u = callInviteUrl();
      var txt = '[' + who + '] 라노로 화상·음성 통화를 걸었어요! 아래 링크를 누르면 설치 없이 바로 연결되고 27개국 동시통역이 무료로 됩니다 👉 ' + u;
      var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      return 'sms:' + ph + (ios ? '&' : '?') + 'body=' + encodeURIComponent(txt);
    }
    function callInvitePaint() {
      var card = $('#callInviteCard');
      if (!card) return;
      var on = !!(NETCALL && NETCALL.on && NETCALL.peerCount === 0);
      card.hidden = !on;
      if (!on) return;
      var ph = String((NETCALL && NETCALL.targetPhone) || '').replace(/[^0-9]/g, '');
      var who = String((NETCALL && NETCALL.targetName) || '').trim();
      var u = callInviteUrl();
      if ($('#callInviteUrl')) $('#callInviteUrl').textContent = u;
      var b = $('#btnSmsInvite');
      if (b) {
        if (ph.length >= 9) {
          b.hidden = false;
          b.textContent = t1('💬 {ph}로 통화 링크 바로 보내기 (문자)', { ph: phFmt(ph) });
          b.setAttribute('href', callSmsHref());
        } else {
          b.hidden = true;
          b.setAttribute('href', '#');
        }
      }
      if ($('#callInviteTitle')) $('#callInviteTitle').textContent = who
        ? t1('{who}님이 아직 응답하지 않았어요 — 문자로 바로 초대해 보세요', { who: who })
        : t1('상대에게 초대 링크를 보내면 바로 연결됩니다');
    }
    if ($('#btnSmsInvite')) $('#btnSmsInvite').addEventListener('click', function () {
      var href = callSmsHref();
      if (!href) return;
      /* PC 등 문자 앱이 없는 기기에서도 링크를 복사해 둡니다 */
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(callInviteUrl()).catch(function () { }); } catch (e0) { }
      toast(t1('💬 문자 앱으로 통화 링크를 보냅니다 — PC에서는 복사된 링크를 붙여넣어 보내세요'));
    });
    if ($('#btnSmsCopy')) $('#btnSmsCopy').addEventListener('click', function () {
      var u = callInviteUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { toast(t1('통화 초대 링크를 복사했어요!')); }).catch(function () { toast(u); });
      else toast(u);
    });
    /* 서버·네트워크 때문에 화면이 붙지 않을 때 — 외부 앱 이동 없이 현재 방 초대 링크 복사 */
    function cnFallbackBtn() {
      try {
        if (!NETCALL.room) return;
        var host = $('#callNetState');
        if (!host || !host.parentNode || $('#cnFallback')) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'cnFallback';
        b.className = 'sns-act';
        b.textContent = t1('🔗 방 초대 링크 복사');
        b.addEventListener('click', function () {
          var u = location.origin + '/ai/?call=' + encodeURIComponent(String(NETCALL.room).replace(/\s+/g, '-'));
          if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast(t1('화상방 초대 링크를 복사했어요!')); }).catch(function () { try { toast(u); } catch (e0) { } });
        });
        host.parentNode.appendChild(b);
      } catch (e) { }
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
    function cnNewPc(peerId, asOffer) {
      if (NETCALL.pcs[peerId]) { try { NETCALL.pcs[peerId].close(); } catch (e) { } }
      var pc = new RTCPeerConnection({ iceServers: llanoIceServers(), bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' });
      NETCALL.pcs[peerId] = pc;
      /* 🌐 동시통역 자막용 WebRTC 데이터채널 — 폴링(1.5초) 대신 0.05초로 넘깁니다.
         만드는 쪽(Offer)만 채널을 열고, 받는 쪽은 ondatachannel 로 받습니다. */
      if (asOffer) { try { pc._dc = pc.createDataChannel('interp', { ordered: true }); interpDcBind(pc._dc, peerId); } catch (eD) { } }
      pc.ondatachannel = function (ev) { try { interpDcBind(ev.channel, peerId); } catch (eC) { } };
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
          try { v.volume = (typeof interpRemoteVol === 'function') ? interpRemoteVol() : 1; } catch (eV) { }
          try { v.volume = (typeof interpRemoteVol === 'function') ? interpRemoteVol() : 1; } catch (eV) { }
          v.play().catch(function () { });
        } catch (e) { }
        var em = box && box.querySelector('.video-label em');
        if (em) em.textContent = '● 연결됨';
      };
      pc.onconnectionstatechange = function () {
        var st = pc.connectionState;
        var em = box && box.querySelector('.video-label em');
        if (em) em.textContent = st === 'connected' ? '● 연결됨' : (st === 'failed' ? '✕ 연결 실패' : (st === 'disconnected' ? '⋯ 끊김' : '연결 중'));
        if (st === 'failed') cnIceRestart(peerId);
        try { interpLiveCheck(); } catch (eL) { }
      };
      /* 2026-12-17 (#fixall) — 와이파이→LTE 전환·엘리베이터·지하주차장에서 끊기면 스스로 다시 연결합니다.
         (예전에는 '연결 실패'만 띄우고 상대가 방을 나갔다 들어오기 전까지 영구 실패) */
      pc.oniceconnectionstatechange = function () {
        var ics = String(pc.iceConnectionState || '');
        if (ics === 'connected' || ics === 'completed') {
          try { clearTimeout(pc._discT); } catch (e0) { }
          pc._restarts = 0;
          return;
        }
        if (ics === 'failed') { cnIceRestart(peerId); return; }
        if (ics === 'disconnected') {
          try { clearTimeout(pc._discT); } catch (e1) { }
          pc._discT = setTimeout(function () {
            var now = String(pc.iceConnectionState || '');
            if (now === 'disconnected' || now === 'failed') cnIceRestart(peerId);
          }, 3000);
        }
      };
      return pc;
    }
    /* ICE 재시작 — 끊긴 연결을 협상부터 다시 합니다(최대 3회). */
    function cnIceRestart(peerId) {
      var pc = NETCALL.pcs[peerId];
      if (!pc || !NETCALL.on) return;
      var tries = Number(pc._restarts || 0);
      if (tries >= 3) { cnStatus('연결 실패 · 줌 링크로 대체하세요', true); return; }
      pc._restarts = tries + 1;
      try { if (typeof pc.restartIce === 'function') pc.restartIce(); } catch (e) { }
      try { cnStatus('다시 연결 중…'); } catch (e2) { }
      var b = document.getElementById('peerbox-' + peerId);
      var em = b && b.querySelector('.video-label em');
      if (em) em.textContent = '⋯ 다시 연결 중';
      /* Offer 를 만드는 쪽(내 피어 id 가 큰 쪽)이 재협상을 시작합니다 */
      if (String(NETCALL.me) > String(peerId)) { try { cnRenegotiate(peerId); } catch (e3) { } }
    }
    /* 카메라·마이크가 연결 도중에 열리면(폰 권한 창이 늦게 닫힐 때) 이미 붙은 상대에게도 트랙을 보냅니다. */
    function cnAttachTracks(stream) {
      if (!stream || !NETCALL || !NETCALL.pcs) return;
      Object.keys(NETCALL.pcs).forEach(function (id) {
        var pc = NETCALL.pcs[id];
        if (!pc) return;
        var senders = [], trs = [];
        try { senders = pc.getSenders() || []; } catch (e) { senders = []; }
        try { trs = (typeof pc.getTransceivers === 'function' ? pc.getTransceivers() : []) || []; } catch (e) { trs = []; }
        stream.getTracks().forEach(function (t) {
          var same = senders.filter(function (sd) { return sd.track && sd.track.kind === t.kind; })[0];
          if (same) { try { same.replaceTrack(t); } catch (e) { } return; }
          /* 이미 있는 빈 트랜시버에 트랙만 채웁니다(중복 m-line·재협상 폭주 방지) */
          var empty = trs.filter(function (tr) {
            try { return tr.receiver && tr.receiver.track && tr.receiver.track.kind === t.kind && !tr.sender.track; } catch (e) { return false; }
          })[0];
          if (empty) {
            try { empty.direction = 'sendrecv'; empty.sender.replaceTrack(t); } catch (e) { }
            return;
          }
          try {
            pc.addTrack(t, stream);
            pc._reneg = Number(pc._reneg || 0) + 1;
            if (pc._reneg <= 3 && String(NETCALL.me) > String(id) && pc.signalingState === 'stable') {
              cnRenegotiate(id);
            }
          } catch (e) { }
        });
      });
    }
    function cnOfferTo(peerId) {
      var pc = cnNewPc(peerId, true);
      pc.createOffer()
        .then(function (off) { return pc.setLocalDescription(off); })
        .then(function () { return cnIceWait(pc, 1800); })
        .then(function (sdp) {
          if (!sdp) return null;
          return cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: peerId, kind: 'offer', data: { sdp: sdp } });
        })
        .catch(function () { });
    }
    /* 이미 연결된 상대에게 새 트랙을 알리는 재협상 — pc 를 새로 만들지 않습니다. */
    function cnRenegotiate(peerId) {
      var pc = NETCALL.pcs[peerId];
      if (!pc || pc.signalingState !== 'stable') return;
      pc.createOffer()
        .then(function (off) { return pc.setLocalDescription(off); })
        .then(function () { return cnIceWait(pc, 1500); })
        .then(function (sdp) {
          if (!sdp) return null;
          return cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: peerId, kind: 'offer', data: { sdp: sdp } });
        })
        .catch(function () { });
    }
    function cnAnswerExisting(peerId, sdp) {
      var pc = NETCALL.pcs[peerId];
      if (!pc) return false;
      if (pc.signalingState !== 'stable') return true; /* 지금 협상 중 — 무시 */
      pc.setRemoteDescription({ type: 'offer', sdp: sdp })
        .then(function () { return pc.createAnswer(); })
        .then(function (ans) { return pc.setLocalDescription(ans); })
        .then(function () { return cnIceWait(pc, 1500); })
        .then(function (s) {
          if (!s) return null;
          return cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: peerId, kind: 'answer', data: { sdp: s } });
        })
        .catch(function () { });
      return true;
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
    /* 2026-12-16 — 자막 패널이 영상 타일을 덮지 않도록, 다자간 격자에 '자막 높이만큼' 아래 여백을 줍니다.
       (PC 넓은 화면은 자막이 영상 위에 겹쳐 뜨는 구조라, 마지막 줄 타일도 스크롤로 자막 위까지 올라옵니다) */
    function callGridPad() {
      try {
        var g = $('#videoGrid'), ov = $('#interpOverlay');
        if (!g || !ov) return;
        if (window.innerWidth <= 640) { g.style.paddingBottom = ''; return; }
        var lay = g.getAttribute('data-layout');
        if (lay !== 'multi' || ov.classList.contains('off')) { g.style.paddingBottom = ''; return; }
        var h = Math.round(ov.getBoundingClientRect().height || 0);
        g.style.paddingBottom = (h + 12) + 'px';
      } catch (e) { }
    }
    try { window.addEventListener('resize', function () { setTimeout(callGridPad, 120); }); } catch (eP) { }
    function cnLayout() {
      var n = Object.keys(NETCALL.pcs).length;
      remotePeerCount = n;
      /* 2026-12-17 (#77510) — 통화 기록·부재중 판정은 '실제 미디어가 연결된 순간'을 기준으로 합니다.
         (피어 객체만 생겼는데 연결된 것으로 세면, 받지 않은 통화가 '통화함'으로 남습니다) */
      try {
        if (cnLivePeerCount() > 0) {
          NETCALL.everPeer = true;
          if (!NETCALL.connectedAt) NETCALL.connectedAt = Date.now();
        }
      } catch (eLive) { }
      try { callTitlePaint(($('#callTitle') && $('#callTitle').getAttribute('data-name')) || '', ''); } catch (eT3) { }
      var rb = $('#remoteVideoBox');
      if (rb) { if (n >= 1) rb.classList.add('hidepeer'); else rb.classList.remove('hidepeer'); }
      updateCallLayout();
      try { callInvitePaint(); } catch (eP1) { }
    }
    /* 2026-12-17 (#77510) — '연결됨' 판정: 방에 피어 객체가 있는지가 아니라,
       **실제로 미디어가 오가는 피어**(connectionState/iceConnectionState = connected·completed)가
       있는지를 셉니다. 협상 중(new·connecting·checking)이거나 방에 남아 있는 유령 접속만으로는
       절대 '연결됨'이 되지 않습니다. */
    function cnLivePeerCount() {
      var n = 0;
      try {
        var pcs = (NETCALL && NETCALL.pcs) || {};
        Object.keys(pcs).forEach(function (id) {
          var pc = pcs[id];
          if (!pc) return;
          var cs = String(pc.connectionState || ''), ics = String(pc.iceConnectionState || '');
          if (cs === 'connected' || ics === 'connected' || ics === 'completed') n++;
        });
      } catch (e0) { }
      return n;
    }
    function cnSyncPeers(peers) {
      var ids = {};
      NETCALL.peerG = NETCALL.peerG || {}; NETCALL.peerLang = NETCALL.peerLang || {};
      NETCALL.known = NETCALL.known || {};
      (peers || []).forEach(function (p) { if (p && p.id) NETCALL.known[p.id] = Date.now(); });
      (peers || []).forEach(function (p) {
        if (!p || !p.id) return;
        ids[p.id] = 1;
        /* 👨‍👩 상대 성별 · 상대 언어 — 통역 음성 목소리·번역 필요 여부 판단에 씁니다. */
        var pg = normG(p.g);
        if (pg) NETCALL.peerG[p.id] = pg;
        if (p.l) NETCALL.peerLang[p.id] = String(p.l).toLowerCase();
      });
      Object.keys(NETCALL.peerG).forEach(function (id) { if (!ids[id]) delete NETCALL.peerG[id]; });
      Object.keys(NETCALL.peerLang).forEach(function (id) { if (!ids[id]) delete NETCALL.peerLang[id]; });
      NETCALL.peerCount = Object.keys(ids).length;
      if (NETCALL.peerCount > 0) NETCALL.everPeer = true;
      if (NETCALL.peerCount > 0 && !NETCALL.connectedAt) NETCALL.connectedAt = Date.now();
      Object.keys(ids).forEach(function (id) {
        if (NETCALL.pcs[id]) return;
        /* 결정 규칙: id 가 큰 쪽이 Offer — 양쪽이 동시에 걸지 않게 합니다. */
        if (String(NETCALL.me) > String(id)) cnOfferTo(id);
      });
      Object.keys(NETCALL.pcs).forEach(function (id) { if (!ids[id]) cnDrop(id); });
      cnLayout();
      try { interpLiveCheck(); } catch (e0) { }
      try { callGridPad(); } catch (e1) { }
    }
    function cnOnSignal(sig) {
      if (!sig || !sig.f) return;
      if (sig.k === 'offer' && sig.d && sig.d.sdp) {
        var pcx = NETCALL.pcs[sig.f];
        if (pcx && pcx.connectionState === 'connected') { cnAnswerExisting(sig.f, sig.d.sdp); return; }
        cnAnswerTo(sig.f, sig.d.sdp);
      }
      else if (sig.k === 'answer' && sig.d && sig.d.sdp) {
        var pc = NETCALL.pcs[sig.f];
        if (pc && pc.signalingState === 'have-local-offer') {
          pc.setRemoteDescription({ type: 'answer', sdp: sig.d.sdp }).catch(function () { });
        }
      } else if (sig.k === 'sub') {
        try { interpPeer(sig.d || {}); } catch (e0) {}
      } else if (sig.k === 'rej') {
        /* 2026-12-17 (#fixall) — 상대가 거절 → 발신 화면 즉시 종료 */
        try { cnRejected(sig.f); } catch (eRj) { }
      } else if (sig.k === 'bye') cnDrop(sig.f);
    }
    /* 상대가 통화를 거절했습니다 — 벨·부재중 타이머·연결음을 세우고 화면을 닫습니다. */
    function cnRejected(from) {
      try { clearTimeout(NETCALL.missTimer); } catch (e0) { }
      try { if (window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (e1) { }
      if (NETCALL && NETCALL.on) {
        try {
          if (NETCALL.logId) { callLogFinish(NETCALL.logId, 0, 'rejected'); NETCALL.logId = ''; }
        } catch (e2) { }
        NETCALL.everPeer = true;   /* 부재중으로 다시 기록되지 않게 */
        try { cnStop(true); } catch (e3) { }
        try { stopLocalMedia(); } catch (e4) { }
        try { switchMode('ai'); } catch (e5) { }
      }
      toast('📵 상대가 통화를 거절했습니다');
    }
    /* 2026-12-16 — 자막 지연을 절반 이하로: 폴링 1.5초 → 0.6초.
       화면이 가려져도(앱 전환·화면 꺼짐) 3초에 한 번은 계속 폴링해 자막이 끊기지 않게 하고,
       복귀하는 순간 즉시 한 번 더 폴링합니다. */
    var CN_POLL_MS = 600;
    var CN_HIDDEN_POLL_MS = 3000;
    var cnLastPollAt = 0;
    /* 2026-12-16 — 사람이 많을수록 폴링 간격을 늘립니다(10명·100명 대비).
       2~4명 0.6초 · 5~6명 0.9초 · 7~9명 1.2초 · 10명 이상 2.0초.
       (KV 읽기 한도와 공유기 하나로 여러 명이 접속하는 상황을 함께 지키는 값입니다) */
    function cnPollMs() {
      var n = Number(NETCALL.peerCount || 0) + 1;
      if (n <= 4) return CN_POLL_MS;
      if (n <= 6) return 900;
      if (n <= 9) return 1200;
      return 2000;
    }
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
      var want = document.hidden ? CN_HIDDEN_POLL_MS : cnPollMs();
      if ((now - (cnLastPollAt || 0)) < want) return;
      cnLastPollAt = now;
      NETCALL.tick++;
      /* 45분마다 TURN 자격증명 갱신(만료 1시간) */
      try { if (!LLANO_ICE.fetching && (Date.now() - (LLANO_ICE.at || 0)) > 45 * 60 * 1000) llanoIceRefresh(); } catch (eIce1) { }
      cnPost({ action: 'poll', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name, g: NETCALL.g, l: NETCALL.lang,
        peers: cnKnownPeers() }).then(function (r) {
        if (!r || !r.ok) {
          NETCALL.fail++;
          if (NETCALL.fail >= 3) cnStatus('서버 연결 끊김 · 줌 링크 사용', true);
          return;
        }
        NETCALL.fail = 0;
        var others = r.peers || [];
        /* 연결 상태 표시를 실제 상태에서 다시 맞춥니다(이벤트를 놓친 경우 대비) */
        Object.keys(NETCALL.pcs).forEach(function (id) {
          var pc = NETCALL.pcs[id], b = document.getElementById('peerbox-' + id);
          var em2 = b && b.querySelector('.video-label em');
          if (!pc || !em2) return;
          var st = pc.connectionState;
          em2.textContent = st === 'connected' ? '● 연결됨' : (st === 'failed' ? '✕ 연결 실패' : (st === 'disconnected' ? '⋯ 끊김' : '연결 중'));
        });
        /* 2026-12-17 (#77510) — '참가자 n명'은 방에 이름만 올라온 사람(수락 전·유령 접속)이 아니라
           **실제로 연결된 사람** 수로 쀕니다(받지도 않았는데 '2명 연결'로 보이던 혼동 제거). */
        cnStatus(t1('🌍 서버 연결 · 참가자 {n}명', { n: cnLivePeerCount() + 1 }));
        cnSyncPeers(others);
        (r.signals || []).forEach(cnOnSignal);
      });
    }
    function cnStart(roomKey, targetPhone, targetName) {
      cnStop(true);
      NETCALL.on = true;
      NETCALL.room = roomKey || 'atomy-global';
      NETCALL.targetPhone = String(targetPhone || '');
      NETCALL.targetName = String(targetName || '');
      NETCALL.me = cnPid();
      NETCALL.name = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO 회원';
      /* 👨‍👩 내 성별 · 내 언어를 함께 실어 보냅니다 — 상대가 내 목소리 성별로 읽어 줍니다. */
      try { NETCALL.g = myGender(); NETCALL.lang = curLang(); } catch (eG) { NETCALL.g = ''; NETCALL.lang = ''; }
      NETCALL.peerG = {}; NETCALL.peerLang = {}; NETCALL.peerCount = 0; NETCALL.dcs = [];
      /* 2026-12-17 (#fixall) — 통화 직전에 TURN 자격증명(1시간 짜리)을 새로 받습니다 */
      try { if (!LLANO_ICE.at || (Date.now() - LLANO_ICE.at) > 30 * 60 * 1000) llanoIceRefresh(); } catch (eIce0) { }
      try { interpUnlock(); interpWarm(); } catch (eU) { }
      NETCALL.everPeer = false;
      NETCALL.missRoom = /^dm-/.test(String(NETCALL.room)) ? NETCALL.room : '';
      NETCALL.missName = NETCALL.name;
      try { clearTimeout(NETCALL.missTimer); } catch (eT) { }
      if (NETCALL.missRoom) NETCALL.missTimer = setTimeout(cnMissCheck, 32000);
      NETCALL.pcs = {}; NETCALL.fail = 0; NETCALL.tick = 0; NETCALL.byeSent = false;
      NETCALL.token = (NETCALL.token || 0) + 1;
      /* 🕒 통화 기록 — 통화 시작과 함께 기록을 만들고, 연결되면 시간을 재기 시작해 종료 때 마감합니다 */
      try {
        var clName = (($('#callTitle') && $('#callTitle').getAttribute('data-name')) || targetName || '');
        var clKind = window.__LLANO_AUDIO_ONLY ? 'voice' : 'video';
        var clDir = CALL_INCOMING ? 'in' : 'out';
        CALL_INCOMING = false;
        NETCALL.logId = callLogStart(clKind, clName, NETCALL.targetPhone || '', clDir);
        NETCALL.connectedAt = 0;
      } catch (eCL) { NETCALL.logId = ''; }
      cnStatus('연결 중…');
      var myTok = NETCALL.token;
      /* 카메라·마이크 권한 창이 늦게 닫히는 폰이 많아, 트랙이 준비될 때까지 최대 1.5초 기다렸다 들어갑니다. */
      var waitMs = localStream ? 0 : 1500;
      setTimeout(function () {
        if (!NETCALL.on || myTok !== NETCALL.token) return;
        cnJoinSend();
      }, waitMs);
    }
    /* 2026-12-16 — 창을 닫는 순간 '나갔습니다(bye)'를 즉시 알립니다.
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
    function cnJoinSend() {
      cnPost({ action: 'join', room: NETCALL.room, me: NETCALL.me, name: NETCALL.name, g: NETCALL.g, l: NETCALL.lang }).then(function (r) {
        if (!r || !r.ok) { cnStatus('서버 연결 실패 · 줌 링크로 대체', true); return; }
        var others = r.peers || [];
        cnStatus(t1('🌍 서버 연결 · 참가자 {n}명', { n: cnLivePeerCount() + 1 }));
        cnSyncPeers(others);
        if (NETCALL.timer) clearInterval(NETCALL.timer);
        /* 300ms 로 자주 깨워 '지금 인원수에 맞는 간격'인지 매번 판단합니다 */
        NETCALL.timer = setInterval(cnTick, 300);
      });
    }

    /* 32초 동안 아무도 붙지 않으면 부재중으로 기록하고 💬 멘트 시트를 띄웁니다 */
    function cnMissCheck() {
      try { clearTimeout(NETCALL.missTimer); } catch (e0) { }
      try { if (window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (eRB4) { }
      if (!NETCALL.on || NETCALL.everPeer) return;
      var room = NETCALL.missRoom || '';
      var nm = NETCALL.missName || '';
      if (!room) return;
      missPost(room, nm);
      toast('📵 ' + nm + '님이 받지 않아 부재중으로 남겼어요');
      try { missSheet(nm, '', room); } catch (e1) { }
    }
    function cnStop(silent) {
      /* 2026-12-16 (#76862) — 통화를 끊을 때 연결음을 멈춥니다.
         cnStart 가 새 통화를 열면서 부르는 cnStop(true) 에서는 멈추지 않습니다(연결음이 곧바로 시작됨). */
      try { if (!silent && window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (eRB3) { }
      if (NETCALL.timer) clearInterval(NETCALL.timer);
      NETCALL.timer = null;
      if (NETCALL.on && NETCALL.room && NETCALL.me) {
        cnPost({ action: 'bye', room: NETCALL.room, me: NETCALL.me });
      }
      /* 🕒 통화 기록 마감 — 연결된 적이 있으면 통화 시간, 없으면 부재중/취소 */
      try {
        if (NETCALL.logId) {
          var clSec = NETCALL.connectedAt ? Math.max(0, Math.round((Date.now() - NETCALL.connectedAt) / 1000)) : 0;
          var clSt = NETCALL.connectedAt ? 'done' : 'missed';
          callLogFinish(NETCALL.logId, clSec, clSt);
          NETCALL.logId = '';
        }
      } catch (eCL0) { }
      Object.keys(NETCALL.pcs).forEach(function (id) { try { NETCALL.pcs[id].close(); } catch (e) { } });
      NETCALL.pcs = {};
      NETCALL.peerG = {}; NETCALL.peerLang = {}; NETCALL.peerCount = 0; NETCALL.dcs = [];
      $$('#videoGrid .video-box.peer').forEach(function (b) { b.remove(); });
      NETCALL.on = false;
      /* 📞 통화 종료 — 음성인식과 통역 음성 재생 큐를 즉시 완전히 멈춥니다. */
      try { INTERP.live = false; interpStopAudio(); interpStopRec(); } catch (eS) { }
      try { clearTimeout(NETCALL.missTimer); } catch (eT2) { }
      /* 받지 않고 끝난 1:1 통화는 부재중으로 남깁니다 (지시 #70584) */
      if (!NETCALL.everPeer && NETCALL.missRoom && Number(NETCALL.tick || 0) > 0) {
        try { missPost(NETCALL.missRoom, NETCALL.missName || ''); } catch (eM2) { }
      }
      if (!silent) cnStatus('연결 대기');
      cnLayout();
    }


    /* 통화 화면 제목 — 📞 이름님과 음성 통화 / 📹 이름 화상 통화 + 인원 (지시 #70606) */
    function callTitlePaint(name, roomKey) {
      var el2 = $('#callTitle');
      if (!el2) return;
      var audio = !!window.__LLANO_AUDIO_ONLY;
      var nm = String(name || '').replace(/^[📹📞🌐🏠🔮🛒💼]\s*/, '').replace(/\s*회의실$/, '').trim();
      var n = Number(remotePeerCount || 0);
      /* 언어마다 '이름 + 조사' 순서가 달라 통째로 번역합니다(2026-12-16) */
      var head = nm
        ? t1(audio ? '📞 {who}님과 음성 통화' : '📹 {who}님과 화상 통화', { who: nm })
        : t1(audio ? '📞 음성 통화' : '📹 화상 통화');
      el2.textContent = head + (n > 0 ? t1(' · {n}명 연결', { n: n + 1 }) : t1(' · 대기 중'));
      el2.setAttribute('data-name', nm || '');
    }
    function joinInlineCall(roomKey, roomName, phone) {
      var map = {
        'atomy-global': t1('🌐 글로벌 톡 회의실'),
        'llano-estate': t1('🏠 부동산·경매 분석실'),
        'myeongun-saju': t1('🔮 사주·운세 상담실'),
        'llano-market': t1('🛒 라노마켓 미팅룸'),
        'llano-jobs': t1('💼 일자리·창업 면접실')
      };
      var rk = roomKey || 'atomy-global';
      /* 초대 링크(?mode=call&room=...)의 방 이름은 첫 입장 때 한 번만 적용합니다.
         (이후 화상방 버튼을 누르면 사용자가 고른 방으로 바뀌어야 합니다) */
      if (!callUrlRoomApplied) {
        try {
          var cq1 = new URLSearchParams(location.search);
          var rp = cq1.get('room') || cq1.get('call');
          if (rp) rk = String(rp).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || rk;
        } catch (e) { }
        callUrlRoomApplied = true;
      }
      currentCallRoom = roomName ? ('📹 ' + roomName + t1(' 님과 통화')) : (map[rk] || ('📹 ' + rk + t1(' 회의실')));
      callTitlePaint(roomName || map[rk] || (rk + t1(' 회의실')), rk);
      $$('#callPresets button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-croom') === rk); });
      if ($('#remoteRoomName')) $('#remoteRoomName').textContent = currentCallRoom;
      /* 2026-12-16 (#76426) — 화면 위에 ↗ 발신 중 / ↙ 수신 중 + 이름·번호 (카메라·연결보다 먼저 띄웁니다) */
      /* 2026-12-16 (#76862) — 1:1(dm-) 통화에서만 거는 쪽 연결음을 냅니다(회의실은 제외) */
      try { callDirFxShow(window.__LLANO_CALL_DIR === 'in' ? 'in' : 'out', roomName || map[rk] || rk, phone || '', /^dm-/.test(String(rk))); } catch (eDF) { }
      startLocalMedia();
      cnStart(rk, phone || '', roomName || '');
    }

    /* ══════════════════════════════════════════════════════════════════════
       📶 화상·음성 통화 화면 위 '↗ 발신 중 / ↙ 수신 중' 표시 (2026-12-16 · #76426)
       · 일반전화처럼 누가 걸었는지(이름·번호)와 방향이 또렷하게 보이도록
       ══════════════════════════════════════════════════════════════════════ */
    var CDF = { timer: null, t0: 0, dir: 'out', who: '', num: '', connected: false, lostTicks: 0 };
    function callDirFxShow(dir, name, phone, ringback) {
      var box = $('#callDirFx');
      if (!box) return;
      CDF.dir = (dir === 'in') ? 'in' : 'out';
      CDF.who = String(name || '').trim();
      CDF.num = '';
      try { var c = telClean(phone || ''); if (c.ok) CDF.num = telPretty('', c.digits); } catch (e0) { }
      CDF.t0 = Date.now();
      CDF.connected = false;
      CDF.lostTicks = 0;
      var bg = $('#cdfBadge'), wh = $('#cdfWho'), nu = $('#cdfNum'), tm = $('#cdfTime');
      if (bg) { bg.textContent = CDF.dir === 'in' ? '↙ ' + t1('수신 중') : '↗ ' + t1('발신 중'); bg.className = 'cdf-badge ' + CDF.dir; }
      if (wh) wh.textContent = CDF.who || (CDF.dir === 'in' ? t1('전화가 왔어요') : t1('거는 중'));
      if (nu) { nu.textContent = CDF.num; nu.hidden = !CDF.num; }
      if (tm) tm.textContent = '00:00';
      box.className = 'call-dir-fx show ' + CDF.dir;
      box.hidden = false;
      /* 2026-12-16 (#76862) — 거는 쪽 '뚜르르~' 연결음(440+480Hz · 1초 울리고 2초 쉼).
         1:1 통화가 연결되거나 통화가 끝나면 즉시 멈춥니다. */
      CDF.ringback = !!ringback && CDF.dir === 'out';
      try { if (CDF.ringback && window.LLANO_SND) window.LLANO_SND.ringbackStart(); } catch (eRB0) { }
      clearInterval(CDF.timer);
      CDF.timer = setInterval(function () {
        if (!box || box.hidden) return;
        var t = $('#cdfTime');
        if (t) t.textContent = telClock(Date.now() - CDF.t0);
        /* 2026-12-17 (#77510) — '↗ 연결됨'은 상대와 **미디어가 실제로 오갈 때만**.
           예전에는 방에 피어 객체가 하나라도 생기면(수락 전 협상 중·다른 기기 세션·유령 접속)
           곧바로 '연결됨'으로 바뀌어, 상대가 받지도 않았는데 받은 것처럼 보였습니다. */
        var live = 0;
        try { live = cnLivePeerCount(); } catch (eL0) { }
        if (live > 0) {
          CDF.lostTicks = 0;
          if (!CDF.connected) {
            CDF.connected = true;
            try { if (window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (eRB1) { }
            var b2 = $('#cdfBadge');
            if (b2) { b2.textContent = (CDF.dir === 'in' ? '↙ ' : '↗ ') + t1('연결됨'); b2.className = 'cdf-badge ' + CDF.dir + ' on'; }
          }
        } else if (CDF.connected) {
          /* 연결됐다가 끊긴 경우 — 1.5초(3회) 넘게 끊겨 있으면 표시를 정확히 내립니다 */
          CDF.lostTicks = (CDF.lostTicks || 0) + 1;
          if (CDF.lostTicks >= 3) {
            CDF.connected = false; CDF.lostTicks = 0;
            var b3 = $('#cdfBadge');
            if (b3) { b3.textContent = (CDF.dir === 'in' ? '↙ ' : '↗ ') + t1('연결 끊김'); b3.className = 'cdf-badge ' + CDF.dir; }
            try { if (window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (eRB2) { }
          }
        } else CDF.lostTicks = 0;
      }, 500);
    }
    function callDirFxHide() {
      clearInterval(CDF.timer); CDF.timer = null;
      CDF.connected = false; CDF.lostTicks = 0;
      try { if (window.LLANO_SND) window.LLANO_SND.ringbackStop(); } catch (eRB2) { }
      CDF.ringback = false;
      var box = $('#callDirFx');
      if (box) { box.hidden = true; box.className = 'call-dir-fx'; }
    }

    /* ══════════════════════════════════════════════════════════════════════
       ⚙️ 통화 옵션 (2026-12-16 · #76954) — 방 고르기 · 동시통역 · 초대 · 알림 모드를
         한 겹 안에 접어 두고, 기본 화면은 큰 영상 + 하단 버튼만 보이게 합니다.
       ══════════════════════════════════════════════════════════════════════ */
    function callOptsPaint() {
      var p = $('#callOpts'), b = $('#btnCallOpts');
      var open = !!(p && !p.hidden);
      if (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.classList.toggle('open', open); }
      var m = '';
      try { m = (window.LLANO_SND && window.LLANO_SND.mode) ? window.LLANO_SND.mode() : ''; } catch (eS0) { }
      $$('#callOptSnd [data-call-snd]').forEach(function (x) {
        var on = x.getAttribute('data-call-snd') === m;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function callOptsToggle(force) {
      var p = $('#callOpts');
      if (!p) return;
      p.hidden = (typeof force === 'boolean') ? !force : !p.hidden;
      callOptsPaint();
      if (!p.hidden) { try { if (L18) L18.apply(p); } catch (eL) { } }
    }
    /* ══════════════════════════════════════════════════════════════════════
       💬 2026-12-18 — 통화 중 채팅(번역 입력)은 기본으로 접힘
       · 통화 화면에 들어오면 입력칸이 숨겨진 채로 시작해 영상 화면을 가리지 않습니다(자동 포커스·키보드 금지).
       · 통화 컨트롤 줄의 [💬 채팅]을 사용자가 직접 눌렀을 때만 올라오고, 다시 누르거나 ✕를 누르면 접힙니다.
       ══════════════════════════════════════════════════════════════════════ */
    function callChatPaint() {
      var bar = $('#callChatBar'), btn = $('#btnCallChat'), st = $('#callStage');
      var open = !!(bar && !bar.hidden);
      if (btn) { btn.classList.toggle('on', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
      if (st) st.classList.toggle('chat-open', open);
      try { callGridPad(); } catch (eCC0) { }
    }
    function callChatToggle(force) {
      var bar = $('#callChatBar');
      if (!bar) return;
      var open = (typeof force === 'boolean') ? !!force : !!bar.hidden;
      bar.hidden = !open;
      callChatPaint();
      if (open) {
        try { if (L18) L18.apply(bar); } catch (eCC1) { }
        /* 사용자가 [💬 채팅]을 직접 눌렀을 때만 입력칸으로 포커스 */
        setTimeout(function () { try { if ($('#interpInput') && !bar.hidden) $('#interpInput').focus({ preventScroll: true }); } catch (eCC2) { } }, 40);
      } else {
        try { if ($('#interpInput')) $('#interpInput').blur(); } catch (eCC3) { }
      }
    }
    if ($('#btnCallChat')) $('#btnCallChat').addEventListener('click', function () { callChatToggle(); });
    if ($('#btnCallChatClose')) $('#btnCallChatClose').addEventListener('click', function () { callChatToggle(false); });
    try {
      document.addEventListener('llano-snd-mode', function () { try { callOptsPaint(); } catch (e) { } });
    } catch (eSD) { }

    var pendingCallRoom = '', pendingCallName = '', pendingCallPhone = '';
    function switchMode(mode) {
      /* 🧹 2026-12-22 — 다른 화면에서 AI 비서로 돌아오는 건지 판단(진입 전에 AI 창이 보이고 있었는지) */
      var _wasAi = false;
      try { _wasAi = !threadEl.hidden && ($('#snsView') ? $('#snsView').hidden : true) && ($('#callView') ? $('#callView').hidden : true); } catch (eWA) { }
      if (mode !== 'sns' && snsSelMode) { try { snsSelExit(); } catch (eSel1) { } }
      /* 2026-12-17 — 화면을 옮기면 AI 대화 선택 모드도 닫습니다(다른 화면에 바가 남지 않게) */
      try { if (mode !== 'ai' && window.LLANO_THREAD_SEL_OFF) window.LLANO_THREAD_SEL_OFF(); } catch (eSel2) { }
      /* 2026-12-16 (#76932) — 통화 화면에서만 상단을 슬림하게 (AI 비서·SNS 톡 화면은 그대로) */
      try {
        document.body.classList.toggle('call-mode', mode === 'call');
        var _op = $('#callOpts');
        if (_op) _op.hidden = true;
        if (typeof callOptsPaint === 'function') callOptsPaint();
        /* 2026-12-18 — 통화 화면에 들어올 때·나갈 때 채팅 입력칸은 항상 접힌 상태로 */
        if (typeof callChatToggle === 'function') callChatToggle(false);
      } catch (eCM) { }
      $$('#modeTabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });
      /* 2026-12-19 (v176-tapinput) — 화면을 옮길 때 열려 있던 입력창은 모두 접어 둡니다(진입 즉시 입력창이 열려 있지 않게) */
      try { if (window.LLANO_TAPIN) window.LLANO_TAPIN.closeAll(); } catch (eTI3) { }
      var comp = document.querySelector('.composer-wrap');
      if (mode === 'call') {
        threadEl.hidden = true;
        if (comp) comp.hidden = true;
        if ($('#snsView')) $('#snsView').hidden = true;
        if ($('#callView')) $('#callView').hidden = false;
        var pk = pendingCallRoom || 'atomy-global';
        var pn = pendingCallName || '';
        var pp = pendingCallPhone || '';
        pendingCallRoom = ''; pendingCallName = ''; pendingCallPhone = '';
        joinInlineCall(pk, pn, pp);
        /* 👥 모임방(여러 사람) 회의는 들어가자마자 자동 번역이 켜져 있게 */
        try {
          var _n = 0;
          try { _n = Number(remotePeerCount || 0); } catch (eN0) { }
          if (String(pk || '').indexOf('room-') === 0 || _n > 1) {
            callAutoTranslateOn();
            setTimeout(function () { try { callAutoTranslateOn(); } catch (eAT) { } }, 900);
          }
        } catch (eAT0) { }
        return;
      }
      if (NETCALL.on) cnStop(false);
      stopLocalMedia();
      if ($('#callView')) $('#callView').hidden = true;
      try { callDirFxHide(); } catch (eDFH) { }
      if (mode === 'sns') {
        threadEl.hidden = true;
        if (comp) comp.hidden = true;
        if ($('#snsView')) $('#snsView').hidden = false;
        /* 🧹 2026-12-22 — SNS 톡에 다시 들어올 때 검색창·채팅 입력창은 빈칸으로 */
        try { clearChatSearchInputs(); } catch (eClrS) { }
        renderSns();
        try { snsSyncPanes(); } catch (e) { }
      } else {
        threadEl.hidden = false;
        if (comp) comp.hidden = false;
        if ($('#snsView')) $('#snsView').hidden = true;
        /* 🧹 2026-12-22 대표님 지시 — AI 비서 탭으로 다시 들어오면 항상 깨끗한 빈 대화 창으로 시작
           (이전 대화는 '저장된 대화'에 보관). ☰ 저장된 대화에서 불러오는 중이면(__llanoAiKeep) 그대로 둡니다. */
        if (!_wasAi && !window.__llanoAiKeep) { try { aiFreshStart(); } catch (eAFS) { } }
      }
    }
    if ($('#btnCallOpts')) $('#btnCallOpts').addEventListener('click', function () { callOptsToggle(); });
    if ($('#btnInterpQuick')) $('#btnInterpQuick').addEventListener('click', function () {
      /* 같은 동작을 한 곳에서 — 기존 통역 버튼을 그대로 눌러 줍니다 */
      var b = $('#btnInterp');
      if (b) { b.click(); return; }
      try { INTERP.on = !INTERP.on; interpPaint(); } catch (eIQ) { }
    });
    if ($('#btnCallRooms')) $('#btnCallRooms').addEventListener('click', function () {
      try { callOptsToggle(false); } catch (eCR0) { }
      try { callPicker('video', 'room'); } catch (eCR) { }
    });
    /* 2026-12-17 (#77520) — 빈 회의실에 혼자 들어온 상태에서도 '누구에게 걸까요?'를 바로 누를 수 있게 */
    if ($('#btnCallWhom')) $('#btnCallWhom').addEventListener('click', function () {
      try { callOptsToggle(false); } catch (eCW0) { }
      try { callPicker('video'); } catch (eCW) { }
    });
    if ($('#callOptSnd')) $('#callOptSnd').addEventListener('click', function (ev) {
      var ts = (function (el, root) {
        var t = el;
        while (t && t !== root && t.nodeType === 1) {
          if (t.getAttribute && t.getAttribute('data-call-snd') !== null) return t;
          t = t.parentNode;
        }
        return null;
      })(ev.target, this);
      var m = ts ? ts.getAttribute('data-call-snd') : '';
      if (!m) return;
      try { if (window.LLANO_SND) window.LLANO_SND.setMode(m); } catch (eSM) { }
      callOptsPaint();
    });
    $$('#callPresets button').forEach(function (b) {
      b.addEventListener('click', function () {
        joinInlineCall(b.getAttribute('data-croom'));
        /* 방을 고르면 옵션 패널은 접어 영상을 다시 넓게 */
        try { callOptsToggle(false); } catch (eCP) { }
      });
    });
    function copyCallLink() {
      var rk = NETCALL.room || 'atomy-global';
      var u = location.origin + '/ai/?mode=call&room=' + encodeURIComponent(rk);
      var msg = '라노 화상회의 초대: ' + currentCallRoom + '\n' + u;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(msg).then(function () { toast('초대 링크를 복사했어요 — 같은 링크로 들어오면 화면이 연결됩니다'); })
          .catch(function () { toast(u); });
      } else toast(u);
    }
    if ($('#inlineCopyBtn')) $('#inlineCopyBtn').addEventListener('click', copyCallLink);
    if ($('#btnShareCallLink')) $('#btnShareCallLink').addEventListener('click', copyCallLink);

    /* ══════════════════════════════════════════════════════════════════════
       ➕ 초대 (2026-12-17 · #77324) — 통화 화면 플로팅 버튼 하나로 초대 끝
         · 친구·전화번호 목록에서 누르면: 회원 = 앱 벨 + 초대 톡 / 번호만 있으면 = 문자(sms:) 초대
         · 🔗 참가 링크 1탭 복사
       ══════════════════════════════════════════════════════════════════════ */
    function callInviteRoomId() {
      return String((NETCALL && NETCALL.room) || 'atomy-global').replace(/\s+/g, '-');
    }
    function callInviteJoinUrl() {
      return location.origin + '/ai/?mode=call&room=' + encodeURIComponent(callInviteRoomId());
    }
    function callInviteRoomName() {
      try { if (typeof currentCallRoom === 'string' && currentCallRoom) return currentCallRoom; } catch (e0) { }
      return callInviteRoomId();
    }
    function ciCopyLink() {
      var u = callInviteJoinUrl();
      var msg = '[' + ((S.profile && S.profile.nick) || '친구') + '] 라노 통화에 초대합니다 — ' + callInviteRoomName() + '\n' + u;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(msg).then(function () { toast('🔗 ' + t1('참가 링크를 복사했습니다 — 어디든 붙여넣어 보내세요')); })
            .catch(function () { toast(u); });
        } else toast(u);
      } catch (e1) { toast(u); }
    }
    function callInviteSend(m) {
      if (!m) return;
      var rk = callInviteRoomId();
      var u = callInviteJoinUrl();
      var myNm = (S.profile && S.profile.nick) || (ACCT && ACCT.name) || '친구';
      var ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : String(m.phone || '').replace(/[^0-9]/g, '');
      var isMem = !!(m.id && String(m.id).indexOf('loc-') !== 0 && String(m.id).indexOf('me-') !== 0);
      if (isMem) {
        try {
          cnPost({ action: 'send', room: 'dm-' + m.id, me: (ACCT && ACCT.id) || cnPid(), to: m.id, kind: 'ring',
            data: { n: myNm, g: myGender(), m: 'video', p: (ACCT && ACCT.phone) || '', rm: rk } }).catch(function () { });
        } catch (eR) { }
        try {
          if (typeof sharePost === 'function') sharePost('/ai/sns/messages', { room: 'dm-' + m.id, who: myNm, text: '📹 ' + myNm + '님이 통화에 초대했어요 — 눌러서 바로 참가: ' + u, img: '', id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }).catch(function () { });
          var rid = 'dm-' + m.id;
          if (!snsRooms.some(function (r) { return r.id === rid; })) {
            snsRooms.unshift({ id: rid, title: (m.flag || '👤') + ' ' + (m.name || t1('친구')), sub: (m.role || '') + ' · 초대한 통화', msgs: [] });
            saveSns();
          }
        } catch (eM) { }
        toast('➕ ' + (m.name || '') + ' ' + t1('님에게 초대 벨과 링크를 보냈습니다'));
        return;
      }
      if (ph) {
        var txt = '[' + myNm + '] 라노 통화에 초대합니다 — 아래 링크를 누르면 설치 없이 바로 참가됩니다 👉 ' + u;
        try {
          var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
          location.href = 'sms:' + ph + (ios ? '&' : '?') + 'body=' + encodeURIComponent(txt);
          toast('💬 ' + phFmt(ph) + ' ' + t1('문자로 초대합니다'));
          return;
        } catch (eS) { }
      }
      ciCopyLink();
    }
    function callInviteSheetPaint() {
      var box = $('#ciList'); if (!box) return;
      var q = String(($('#ciSearch') && $('#ciSearch').value) || '').trim().toLowerCase();
      var qd = q.replace(/[^0-9]/g, '');
      var list = (snsMembers || []).filter(function (m) {
        if (!m) return false;
        if (!q) return true;
        var nm0 = String(m.name || '').toLowerCase();
        var pd = String(m.phone || '').replace(/[^0-9]/g, '');
        return (nm0.indexOf(q) >= 0) || !!(qd && pd.indexOf(qd) >= 0);
      }).slice(0, 60);
      if (!list.length) {
        box.innerHTML = '<div class="ci-empty">' + esc(q ? t1('찾는 친구가 없습니다') : t1('저장된 친구가 없습니다 — 🔗 참가 링크를 복사해 보내 보세요')) + '</div>';
        return;
      }
      box.innerHTML = list.map(function (m) {
        var av = snsAvatarOf(m);
        var ph = (typeof phNorm === 'function') ? phNorm(m.phone || '') : '';
        var isMem = !!(m.id && String(m.id).indexOf('loc-') !== 0 && String(m.id).indexOf('me-') !== 0);
        return '<button type="button" class="ci-row" data-ci="' + esc(String(m.id)) + '">' +
          '<span class="ci-ava' + (av ? ' has-img' : '') + '" aria-hidden="true">' + avaSlotHtml(av, m.flag || '👤') + '</span>' +
          '<span class="ci-txt"><b>' + esc(m.name || t1('친구')) + '</b><i>' + esc(ph ? phFmt(ph) : (isMem ? t1('앱 회원') : '')) + '</i></span>' +
          '<span class="ci-go">' + (isMem ? '🔔 ' + esc(t1('초대')) : (ph ? '💬 ' + esc(t1('문자')) : '🔗 ' + esc(t1('복사')))) + '</span>' +
          '</button>';
      }).join('');
    }
    function openCallInviteSheet() {
      var sh = $('#sheetCallInvite');
      if (!sh) {
        sh = el('div', 'sheet'); sh.id = 'sheetCallInvite'; sh.hidden = true;
        sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
        sh.setAttribute('aria-label', t1('통화에 초대'));
        sh.innerHTML = '<div class="sheet-card ci-card">' +
          '<h2>➕ ' + esc(t1('통화에 초대')) + '</h2>' +
          '<p class="sheet-sub">' + esc(t1('친구를 누르면 바로 초대됩니다. 회원은 앱 벨 + 초대 톡, 번호만 있는 친구는 문자로 초대합니다.')) + '</p>' +
          '<button type="button" class="ci-link" id="ciCopyLink">🔗 ' + esc(t1('참가 링크 1탭 복사')) + '</button>' +
          '<div class="ci-url" id="ciUrl"></div>' +
          '<label class="fld"><span>🔍 ' + esc(t1('친구 · 전화번호 찾기')) + '</span><input id="ciSearch" type="search" autocomplete="off" placeholder=""></label>' +
          '<div class="ci-list" id="ciList"></div>' +
          '<div class="sheet-btns"><button type="button" class="ghost" id="ciClose">' + esc(t1('닫기')) + '</button></div>' +
          '</div>';
        document.body.appendChild(sh);
        sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
        $('#ciClose').addEventListener('click', function () { sh.hidden = true; });
        $('#ciCopyLink').addEventListener('click', ciCopyLink);
        $('#ciSearch').addEventListener('input', callInviteSheetPaint);
        $('#ciList').addEventListener('click', function (ev) {
          var t = ev.target, id = '';
          while (t && t !== this && t.nodeType === 1) { if (t.getAttribute && t.getAttribute('data-ci')) { id = t.getAttribute('data-ci'); break; } t = t.parentNode; }
          if (!id) return;
          var mm = (snsMembers || []).filter(function (x) { return x && String(x.id) === id; })[0];
          if (mm) callInviteSend(mm);
        });
      }
      try { if (L18) L18.apply(sh); } catch (eL0) { }
      if ($('#ciUrl')) $('#ciUrl').textContent = callInviteJoinUrl();
      if ($('#ciSearch')) $('#ciSearch').value = '';
      callInviteSheetPaint();
      sh.hidden = false;
    }
    if ($('#btnCallInvite')) $('#btnCallInvite').addEventListener('click', function () { try { openCallInviteSheet(); } catch (eCI) { } });

    /* 2026-12-17 (#77349) — ☰ 메뉴 서랍 안에 모은 버튼들 (전화·화상·음악·가입·보존·대화지우기) */
    if ($('#btnTopVoice2')) $('#btnTopVoice2').addEventListener('click', function () { closeRail(); try { callPicker('audio'); } catch (eR1) { } });
    /* ☎ 2026-12-17 (#77402) — 서랍 · SNS 탭 · ⋯ 메뉴에서 키패드로 번호 직접 걸기 */
    if ($('#btnDialPad')) $('#btnDialPad').addEventListener('click', function () { closeRail(); try { dialPadOpen(); } catch (eDP1) { } });
    if ($('#snsDialBtn')) $('#snsDialBtn').addEventListener('click', function (ev) { ev.stopPropagation(); try { dialPadOpen(); } catch (eDP2) { } });
    if ($('#btnTopCall2')) $('#btnTopCall2').addEventListener('click', function () { closeRail(); try { callPicker('video'); } catch (eR2) { } });
    if ($('#btnMusicRail')) $('#btnMusicRail').addEventListener('click', function () { closeRail(); try { if (window.LLANO_MUSIC && window.LLANO_MUSIC.open) window.LLANO_MUSIC.open(); } catch (eR3) { } });
    if ($('#btnSnsPhoneRail')) $('#btnSnsPhoneRail').addEventListener('click', function () { closeRail(); try { switchMode('sns'); openPhoneSheet('me'); } catch (eR4) { } });
    if ($('#btnArchiveRail')) $('#btnArchiveRail').addEventListener('click', function () { closeRail(); try { switchMode('sns'); openArchiveSheet(); } catch (eR5) { } });
    if ($('#btnClearChat')) $('#btnClearChat').addEventListener('click', function () {
      closeRail();
      if (confirm(t1('이 기기의 대화 기록을 모두 지울까요? (기억한 것은 남습니다)'))) {
        S.thread = []; save(LS.thread, S.thread); renderThread(); toast(t1('대화 기록을 지웠습니다'));
      }
    });
    if ($('#btnCamToggle')) $('#btnCamToggle').addEventListener('click', function () {
      camOn = !camOn;
      if (localStream) localStream.getVideoTracks().forEach(function (t) { t.enabled = camOn; });
      this.classList.toggle('on', camOn);
      this.classList.toggle('off', !camOn);
      this.querySelector('span').textContent = camOn ? t1('카메라 ON') : t1('카메라 OFF');
    });
    if ($('#btnMicToggle')) $('#btnMicToggle').addEventListener('click', function () {
      micOn = !micOn;
      if (!micOn) interpStopRec(); else if (INTERP.live) interpStartRec();
      if (localStream) localStream.getAudioTracks().forEach(function (t) { t.enabled = micOn; });
      this.classList.toggle('on', micOn);
      this.classList.toggle('off', !micOn);
      this.querySelector('span').textContent = micOn ? t1('마이크 ON') : t1('마이크 음소거');
    });
    if ($('#btnCamSwitch')) $('#btnCamSwitch').addEventListener('click', function () {
      camLoadDevices().then(function (list) {
        var real = (list || []).filter(function (d) { return d.deviceId && !camIsVirtual(d); });
        if (real.length >= 2) {
          var idx = -1;
          for (var i = 0; i < real.length; i++) if (real[i].deviceId === camActiveId) idx = i;
          var next = real[(idx + 1) % real.length];
          stopLocalMedia();
          startLocalMedia(next.deviceId);
          toast('📷 ' + camName(next, idx + 1));
        } else {
          camFacing = (camFacing === 'user') ? 'environment' : 'user';
          stopLocalMedia();
          startLocalMedia();
          toast('카메라를 전환했어요');
        }
      }).catch(function () {
        camFacing = (camFacing === 'user') ? 'environment' : 'user';
        stopLocalMedia(); startLocalMedia();
        toast('카메라를 전환했어요');
      });
    });
    if ($('#btnCallEnd')) $('#btnCallEnd').addEventListener('click', function () {
      cnStop(false);
      stopLocalMedia();
      switchMode('ai');
      toast('통화를 종료했어요');
    });
    /* ══════════════════════════════════════════════════════════════════════
       🌐 자동 동시통역 (2026-12-15) — 설정 없이 언어를 알아서 알아봅니다
         · 말하면(SpeechRecognition 연속 인식) / 입력하면(폴백) →
           언어 자동 감지 → 내 언어로 번역 → 화면 하단 자막 [원문] + [번역]
         · 🔊 통역 음성 ON 이면 /ai/tts 로 번역문을 바로 읽어 줍니다
         · /ai/call/signal kind='sub' 로 상대 기기에도 내 원문·번역이 전달됩니다
       ══════════════════════════════════════════════════════════════════════ */
    var INTERP = {
      on: true,            /* 자동 동시통역 — 통화 연결 시 기본 ON */
      voice: true,         /* 통역 음성 — 기본 ON (부드러운 남/녀 목소리) */
      rec: null, recOn: false, seen: {},
      recFail: 0,          /* 2026-12-17 (#fixall) — 음성인식 연속 실패 수 */
      recHold: 0,          /* 이 시각까지는 다시 켜지 않습니다(무한 재시작 루프 차단) */
      gv: '',              /* 사용자가 고른 성별 고정값('' = 자동, 'm', 'f') */
      tv: {},              /* 성별별 목소리 취향 */
      q: [], playing: null, au: null,
      cache: {}, cacheKeys: [],
      vol: 0.95,
      unlocked: false, actx: null,
      live: false          /* 상대가 실제로 입장·연결된 때만 true — 이때만 인식·번역·음성 */
    };
    try { INTERP.gv = localStorage.getItem('llano.interp.g') || ''; } catch (e0) { INTERP.gv = ''; }
    if (INTERP.gv !== 'm' && INTERP.gv !== 'f') INTERP.gv = '';
    try { INTERP.tv = JSON.parse(localStorage.getItem('llano.interp.tv') || '{}') || {}; } catch (e1) { INTERP.tv = {}; }
    try { if (localStorage.getItem('llano.interp.voice') === '0') INTERP.voice = false; } catch (e2) { }

    function interpOnline() { return !!(NETCALL && NETCALL.on && NETCALL.room && NETCALL.me); }
    function interpPeerIds() { return Object.keys((NETCALL && NETCALL.pcs) || {}); }

    /* ── 성별·목소리 ────────────────────────────────────────────────────────
       남자 = ash(중저음·말하듯 부드러운 톤) / 여자 = nova(나긋한 중음). 속도 1.02.
       (1순위는 일레븐랩스 사람 성우 남 oldtree · 여 miri — 서버 /ai/tts 가 알아서 고릅니다.
       내 정보(#sheetProfile)의 성별이 기본값이고, 상대가 말하면 그 사람 성별로 읽습니다. */
    var IG_VOICE = { m: 'ash', f: 'nova' };
    var IG_ALT = { m: ['ash', 'onyx', 'echo'], f: ['nova', 'shimmer', 'sage'] };
    var IG_SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

    function normG(v) {
      var s = String(v == null ? '' : v).trim().toLowerCase();
      if (s === 'm' || s === 'male' || s === 'man' || s === '남' || s === '남자') return 'm';
      if (s === 'f' || s === 'female' || s === 'woman' || s === '여' || s === '여자') return 'f';
      return '';
    }
    function profGender() {
      var g = '';
      try { g = (S.profile && S.profile.birth && S.profile.birth.gender) || ''; } catch (e) { g = ''; }
      return normG(g);
    }
    function myGender() { return profGender() || 'f'; }
    function igVoice(g) {
      var want = (INTERP.tv && INTERP.tv[g]) || '';
      var list = IG_ALT[g] || IG_ALT.f;
      return list.indexOf(want) >= 0 ? want : (g === 'm' ? IG_VOICE.m : IG_VOICE.f);
    }
    function igVoiceName(g) {
      var v = igVoice(g), n = { ash: '남성 · 부드러운 중저음', onyx: '남성 · 깊은 중저음', echo: '남성 · 맑은 중음', nova: '여성 · 나긋한 중음', shimmer: '여성 · 맑고 여린 톤', sage: '여성 · 차분한 톤' };
      return n[v] || v;
    }

    /* ── 모바일 자동재생 잠금 해제 (통화 버튼을 누른 그 순간에 준비) ── */
    function interpUnlock() {
      if (INTERP.unlocked) {
        try { if (INTERP.actx && INTERP.actx.state === 'suspended') INTERP.actx.resume(); } catch (e0) { }
        return;
      }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          if (!INTERP.actx) INTERP.actx = new AC();
          try { if (INTERP.actx.state === 'suspended') INTERP.actx.resume(); } catch (e1) { }
          var b = INTERP.actx.createBuffer(1, 1, 22050);
          var s = INTERP.actx.createBufferSource();
          s.buffer = b; s.connect(INTERP.actx.destination); s.start(0);
        }
      } catch (e2) { }
      try {
        var a = new Audio(IG_SILENT);
        a.volume = 0.01;
        var p = a.play();
        if (p && p.catch) p.catch(function () { });
      } catch (e3) { }
      INTERP.unlocked = true;
    }
    /* 첫 발화 전에 API 연결(TLS·HTTP2)을 미리 열어 두면 첫 문장이 0.3~0.8초 빨라집니다. */
    function interpWarm() {
      try { fetch(API + '/health', { cache: 'no-store' }).catch(function () { }); } catch (e) { }
    }

    function interpStopAudio() {
      try { INTERP.q.length = 0; } catch (e0) { }
      INTERP.playing = null;
      var au = INTERP.au; INTERP.au = null;
      if (au) { try { au.pause(); au.src = ''; } catch (e1) { } }
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e2) { }
      interpDuck(1);
    }

    /* ── 상대 원음 볼륨(ducking) ────────────────────────────────────────
       통역 음성이 나오는 동안에는 상대 원음을 0.15 로 낮춰 내 자국어 통역이 선명하게 들리게 하고,
       발화가 끝나면 0.55 로 물려 두고(같은 언어 발화는 그대로 들을 수 있게), 통역 OFF 면 1.0 복원. */
    /* 2026-12-16 — 프레즌스가 잠깐 비어 보여도(INTERP.live=false) 원음이 1.0으로 확 커지지 않게,
       '통역 음성 ON + 통화 중'이면 항상 0.55로 유지합니다. */
    function interpRemoteVol() { return (INTERP.voice && (INTERP.live || (NETCALL && NETCALL.on))) ? 0.55 : 1.0; }
    function interpDuck(level) {
      var lv = (typeof level === 'number') ? level : interpRemoteVol();
      var vs = [];
      try { vs = Array.prototype.slice.call(document.querySelectorAll('#videoGrid video, #remoteVideo')); } catch (e) { vs = []; }
      vs.forEach(function (v) {
        try { if (!v || v.id === 'localVideo') return; v.volume = Math.max(0, Math.min(1, lv)); } catch (e2) { }
      });
    }

    /* ── 부드러운 오디오 큐 — 문장이 겹치지 않게 차례로, 시작·끝은 볼륨 페이드 ── */
    function interpCachePut(key, url) {
      INTERP.cache[key] = url;
      INTERP.cacheKeys.push(key);
      while (INTERP.cacheKeys.length > 32) {
        var k = INTERP.cacheKeys.shift();
        var u = INTERP.cache[k];
        delete INTERP.cache[k];
        if (u && u !== url) { try { URL.revokeObjectURL(u); } catch (e) { } }
      }
    }
    function interpTtsUrl(item) {
      var body = { text: item.text, gender: item.g, voice: igVoice(item.g), speed: 1.02, lang: item.lang, mode: 'interp' };
      try { if (window.LLANO_CREDIT && window.LLANO_CREDIT.uid) body.uid = window.LLANO_CREDIT.uid() || ''; } catch (e0) { }
      return fetch(API + '/ai/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) throw new Error('tts_' + r.status);
        return r.blob();
      }).then(function (bl) {
        if (!bl || !bl.size) throw new Error('tts_empty');
        var u = URL.createObjectURL(bl);
        interpCachePut(item.lang + '|' + item.voice + '|' + item.text, u);
        return u;
      });
    }
    /* ── 2026-12-16 — 에코 가드 강화 ──────────────────────────────────────────
       내 스피커로 방금 나간 통역문이 마이크로 되돌아오면 '내가 한 말'로 다시 번역·전송되어
       말이 왕복했습니다(보고서 3-2 실측 1회). 20초 안에 재생한 문장과 같거나 매우 비슷하면 버립니다. */
    INTERP.played = [];
    function igNorm(s) {
      return String(s == null ? '' : s).toLowerCase()
        .replace(/[\s.,!?~'"`…·:;()\[\]{}<>\/\\|^$@#%&*+=_-]/g, '');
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
    function interpSay(text, g) {
      if (!INTERP.voice || !INTERP.live) return;
      var t = String(text == null ? '' : text).slice(0, 400).trim();
      if (!t) return;
      var gg = (g === 'm' || g === 'f') ? g : myGender();
      var key = curLang() + '|' + igVoice(gg) + '|' + t;
      var hit = INTERP.cache[key] || '';
      var item = { g: gg, voice: igVoice(gg), text: t, lang: curLang(), url: hit, ready: null };
      if (!hit) item.ready = interpTtsUrl(item).catch(function () { return ''; });
      INTERP.q.push(item);
      while (INTERP.q.length > 3) { INTERP.q.shift(); }
      interpPump();
    }
    function interpPump() {
      if (INTERP.playing || !INTERP.live || !INTERP.q.length) return;
      var it = INTERP.q.shift();
      INTERP.playing = it;
      var go = it.url ? Promise.resolve(it.url) : it.ready;
      if (!go) { INTERP.playing = null; return; }
      go.then(function (url) {
        if (!INTERP.live || INTERP.playing !== it) return;
        if (!url) throw Error('audio');
        var au = null;
        try { au = new Audio(); au.preload = 'auto'; au.src = url; } catch (e0) { au = null; }
        if (!au) throw new Error('no_audio');
        INTERP.au = au;
        igPlayed(it.text);
        interpDuck(0.15);
        var fin = function () {
          if (INTERP.playing === it) INTERP.playing = null;
          if (INTERP.au === au) INTERP.au = null;
          interpDuck(INTERP.q.length ? 0.15 : interpRemoteVol());
          interpPump();
        };
        au.onended = fin;
        au.onerror = fin;
        au.volume = INTERP.vol;
        /* 통역 음성은 번역이 끝나는 순간 바로 — 페이드인 0.18초 → 0.03초로 줄였습니다(지시 #70764).
           끝부분만 0.10초에 걸쳐 줄여 문장이 뚝 끊기지 않게 합니다. */
        au.addEventListener('timeupdate', function () {
          try {
            var d = au.duration;
            if (!isFinite(d) || d <= 0) return;
            var left = d - au.currentTime;
            if (left < 0.10) au.volume = Math.max(0.05, INTERP.vol * Math.max(0, left) / 0.10);
            else if (au.volume < INTERP.vol) au.volume = Math.min(INTERP.vol, 0.85 + (INTERP.vol - 0.85) * Math.min(1, au.currentTime / 0.03));
          } catch (e1) { }
        });
        /* 무음 구간(첫 음성까지)에서 낭비하는 시간을 줄입니다 — 바로 재생하고, 실패하면 그때 폴백. */
        var p = au.play();
        if (p && p.catch) p.catch(function () { interpSpeakBrowser(it.text, it.lang); fin(); });
      }).catch(function () {
        /* 네트워크·서버 장애일 때만 브라우저 기본 음성으로 마지막 폴백 */
        if (!INTERP.live || INTERP.playing !== it) return;
        interpSpeakBrowser(it.text, it.lang);
        if (INTERP.playing === it) INTERP.playing = null;
        interpPump();
      });
    }
    function interpSpeakBrowser(text, lang) {
      try {
        if (!('speechSynthesis' in window)) return;
        igPlayed(text);
        var u = new SpeechSynthesisUtterance(String(text).slice(0, 300));
        u.lang = (L18 && L18.langInfo(lang)) ? L18.langInfo(lang).speech : 'ko-KR';
        u.rate = 1.02; u.pitch = 1; u.volume = 1;
        window.speechSynthesis.speak(u);
      } catch (e) { }
    }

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
        b2.classList.toggle('off', !INTERP.voice);
      }
      var eff = INTERP.gv || myGender();
      var gm = $('#btnIGm'), gf = $('#btnIGf');
      if (gm) { gm.classList.toggle('on', eff === 'm'); gm.classList.toggle('lock', INTERP.gv === 'm'); }
      if (gf) { gf.classList.toggle('on', eff === 'f'); gf.classList.toggle('lock', INTERP.gv === 'f'); }
      var gb = $('#interpG');
      if (gb) gb.title = INTERP.gv ? t1('통역 음성 성별 고정 — 같은 버튼을 다시 누르면 자동으로 돌아갑니다')
        : t1('통역 음성 성별 자동 — 내 정보의 성별을 따르고, 상대가 말하면 상대 성별로 읽어 줍니다');
      /* #77038 — 통화 화면 상단 🌐 통역 ON/OFF 토글도 같은 상태로 */
      var qb = $('#btnInterpQuick');
      if (qb) {
        qb.classList.toggle('on', !!INTERP.on);
        qb.classList.toggle('off', !INTERP.on);
        qb.setAttribute('aria-pressed', INTERP.on ? 'true' : 'false');
        var qs = qb.querySelector('span');
        if (qs) qs.textContent = INTERP.on ? t1('통역 ON') : t1('통역 OFF');
        qb.title = INTERP.on ? t1('자동 동시통역을 끄려면 누르세요') : t1('자동 동시통역을 켜려면 누르세요');
      }
      var ov = $('#interpOverlay');
      if (ov) ov.classList.toggle('off', !INTERP.on);
      var st = $('#ioState');
      if (st) {
        st.textContent = !INTERP.live ? t1('● 상대 연결 대기')
          : (INTERP.recOn ? t1('🎙️ 듣는 중…') : (INTERP.on ? t1('● 자동 인식 대기') : t1('● 꺼짐')));
      }
      var ph = INTERP.live ? t1('말하거나 입력하면 자동으로 번역됩니다') : t1('상대방이 연결되면 통역이 시작됩니다');
      if ($('#interpInput')) $('#interpInput').placeholder = '';
      if ($('#ioTitle')) $('#ioTitle').textContent = t1('자동 언어 감지 · 원문 + 번역');
      var em = $('#ioEmpty');
      if (em) em.textContent = INTERP.live ? t1('통역 자막이 여기에 표시됩니다') : t1('상대방이 연결되면 통역이 시작됩니다');
      var mic = $('#btnInterpMic');
      if (mic) mic.classList.toggle('on', INTERP.recOn);
      try { callGridPad(); } catch (e0) { }
    }
    function interpApplyLang() { try {
      if (INTERP.live && NETCALL.lang !== curLang()) { NETCALL.lang=curLang(); interpStopAudio(); interpStopRec(); interpStartRec(); }
      interpPaint();
    } catch (e) { } }

    /* 상대가 실제로 입장·연결됐는지 — 이때만 인식·번역·음성을 켭니다(지시 #70461). */
    function interpPeersLive() {
      if (!(NETCALL && NETCALL.on)) return false;
      if (Number(NETCALL.peerCount || 0) > 0) return true;
      var ids = interpPeerIds();
      for (var i = 0; i < ids.length; i++) {
        var pc = NETCALL.pcs[ids[i]];
        var st = pc && pc.connectionState;
        if (st === 'connected' || st === 'connecting' || st === 'new') return true;
      }
      return false;
    }
    function interpLiveCheck() {
      var cv = $('#callView');
      var open = !!(cv && !cv.hidden);
      interpLiveSet(open && interpPeersLive());
    }
    function interpLiveSet(v) {
      v = !!v && !!INTERP.on;
      if (v === INTERP.live) {
        if (v && micOn && !INTERP.rec && !document.hidden && !INTERP.paused && Date.now() >= INTERP.recHold) interpStartRec();
        return;
      }
      INTERP.live = v;
      if (v) {
        interpUnlock();
        interpWarm();
        interpPaint();
        if (INTERP.voice) interpDuck(interpRemoteVol());
        if (INTERP.on && !INTERP.recOn) interpStartRec();
      } else {
        interpStopAudio();
        interpStopRec();
        interpPaint();
      }
    }

    /* ── 2026-12-16 — 번역 실패를 화면에 드러내고, 눌러서 다시 시도합니다 ─────────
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
      return llJson(API + '/ai/tr', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: txt, to: lang })
      },12000)
        .then(function (j) {
          if (j && j.ok && j.out != null) return { ok: true, out: String(j.out || ''), engine: String(j.engine || '') };
          return { ok: false, out: '', engine: '', err: (j && j.error) || 'http' };
        })
        .catch(function () { return { ok: false, out: '', engine: '', err: 'network' }; });
    }
    function interpTranslate(lang, txt, lineEl, opt) {
      opt = opt || {};
      var session = NETCALL.me, room = NETCALL.room;
      return trTextSafe(lang, txt).then(function (r) {
        if (!INTERP.live || session !== NETCALL.me || room !== NETCALL.room || lang !== curLang()) return '';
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

    function interpAdd(kind, who, orig, tr, lang, g) {
      var box = $('#ioLines');
      if (!box) return null;
      var empty = $('#ioEmpty');
      if (empty) empty.remove();
      var d = document.createElement('div');
      d.className = 'io-line' + (kind === 'peer' ? ' peer' : '');
      /* 여러 명이 동시에 말해도 누가 한 말인지 보이게 — [발화자 이름] 번역문 (지시 #70491) */
      if (who) d.setAttribute('data-who', who);
      d.setAttribute('data-g', g || '');
      var whoTxt = (kind === 'peer' ? t1('상대') : t1('나')) + (who ? ' · ' + who : '');
      var ge = g === 'm' ? '👨 ' : (g === 'f' ? '👩 ' : '');
      d.innerHTML = '<span class="io-who">' + ge + esc(whoTxt) + (lang ? ' · ' + esc(langLabel(lang)) : '') + '</span>' +
        '<span class="io-orig">' + esc(orig) + '</span>' +
        (tr ? '<span class="io-tr"><b>' + esc(t1('번역')) + '</b> ' + esc(tr) + '</span>' : '');
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;
      while (box.children.length > 40) box.removeChild(box.firstChild);
      return d;
    }
    function interpFill(lineEl, tr) {
      if (!lineEl || !tr) return;
      var w = '';
      try { w = lineEl.getAttribute('data-who') || ''; } catch (e) { w = ''; }
      var body = (w ? '[' + w + '] ' : '') + tr;
      var o = lineEl.querySelector('.io-tr');
      if (o) { o.innerHTML = '<b>' + esc(t1('번역')) + '</b> ' + esc(body); return; }
      var sp = document.createElement('span');
      sp.className = 'io-tr';
      sp.innerHTML = '<b>' + esc(t1('번역')) + '</b> ' + esc(body);
      lineEl.appendChild(sp);
    }
    /* 상대방이 쓰는 언어들 — 하나라도 내 언어와 다르면 번역이 필요합니다. */
    function interpPeerLangs() {
      var out = [];
      try { Object.keys(NETCALL.peerLang || {}).forEach(function (id) { var v = NETCALL.peerLang[id]; if (v) out.push(v); }); } catch (e) { }
      return out;
    }
    function interpNeedsForPeers(srcLang) {
      var ls = interpPeerLangs();
      if (!ls.length) return true;
      for (var i = 0; i < ls.length; i++) if (ls[i] !== srcLang) return true;
      return false;
    }
    /* WebRTC 데이터채널 — 폴링(1.5초)보다 훨씬 빠르게 자막을 넘깁니다. */
    function interpDcBind(ch, peerId) {
      if (!ch) return;
      NETCALL.dcs = NETCALL.dcs || [];
      try { ch.__peer = peerId || ''; } catch (eP) { }
      NETCALL.dcs.push(ch);
      ch.onmessage = function (ev) {
        var d = null;
        try { d = JSON.parse(String(ev.data || '')); } catch (e) { return; }
        if (d && d.k === 'sub') { try { interpPeer(d); } catch (e1) { } }
      };
    }
    function interpDcSend(obj) {
      var sent = false;
      (NETCALL.dcs || []).forEach(function (ch) {
        try { if (ch && ch.readyState === 'open') { ch.send(JSON.stringify(obj)); sent = true; } } catch (e) { }
      });
      return sent;
    }
    /* 특정 사람의 데이터채널로만 보냅니다(없으면 false → 서버 경로로 보냄) */
    function interpDcSendTo(peerId, obj) {
      var out = false;
      (NETCALL.dcs || []).forEach(function (ch) {
        try {
          if (!ch || ch.__peer !== peerId || ch.readyState !== 'open') return;
          ch.send(JSON.stringify(obj));
          out = true;
        } catch (e) { }
      });
      return out;
    }
    /* 2026-12-16 — 예전에는 '한 사람이라도 데이터채널이 열려 있으면' 전원에게 보내기를 건너뛰어,
       그 채널이 없는 사람(다른 망·P2P 실패 참가자)은 자막을 아예 못 받았습니다.
       이제는 사람마다 따로: 데이터채널이 열려 있으면 그쪽으로, 아니면 서버(폴링)로 보냅니다. */
    var INTERP_SEQ = 0;
    function interpBroadcast(txt, tr, lang, g) {
      if (!interpOnline()) return;
      /* 2026-12-16 — 같은 발화가 '데이터채널(즉시)'과 '서버 폴링(0.6초 뒤)' 두 길로 도착합니다.
         글자로만 중복을 판단하면 늦게 온 사본이 새 발화처럼 또 그려지거나, 반대로 진짜 새 발화가
         중복으로 오인될 수 있어 '발화 고유번호(id)'를 붙여 정확히 한 번만 표시합니다. */
      INTERP_SEQ = (INTERP_SEQ || 0) + 1;
      var body = {
        k: 'sub', t: String(txt).slice(0, 300), tr: String(tr || '').slice(0, 400), lang: lang || '',
        who: (S.profile && S.profile.nick) || '', g: g || myGender(), f: NETCALL.me, l: curLang(),
        id: String(NETCALL.me) + '-' + Date.now().toString(36) + '-' + INTERP_SEQ
      };
      var ids = interpPeerIds();
      if (!ids.length) { interpDcSend(body); return; }
      ids.forEach(function (to) {
        /* 데이터채널은 '빠른 길'일 뿐입니다 — 열려 있으면 동시에 보내고, 서버(폴링)로도 반드시 보냅니다.
           (데이터채널만 믿었다가 연결이 끊긴 사람이 자막을 통째로 못 받는 사고를 막습니다.
            받는 쪽은 같은 문장을 2.5초 안에 한 번만 표시합니다) */
        interpDcSendTo(to, body);
        cnPost({ action: 'send', room: NETCALL.room, me: NETCALL.me, to: to, kind: 'sub', data: body });
      });
    }
    /* 내가 말한 것 — 같은 언어면 그대로, 다르면 번역해서 상대에게 넘깁니다.
       (내 목소리는 이미 마이크로 상대에게 가므로 내 번역문을 다시 읽어 주지 않습니다) */
    function interpMine(text, spoken) {
      text = String(text || '').trim();
      /* 2026-12-16 — 상대 목록이 잠깐 비어 보여도(프레즌스 갱신 지연) 말이 사라지지 않게,
         '통역 켜짐 + 통화 화면 열림 + 접속 중'이면 보냅니다. (예전: INTERP.live 만 믿어 발화가 유실) */
      if (!text || !INTERP.on || !interpOnline()) return;
      if (!INTERP.live && interpPeersLive()) { INTERP.live = true; interpPaint(); }
      var lang = curLang();
      var g = guessLang(text);
      var srcL = spoken || (!g || g === 'en' || (g === 'ru' && ['kk','mn','uz'].includes(lang)) || (g === 'zh' && ['zh-TW','ja'].includes(lang)) ? lang : g);
      var myG = myGender();
      var nick = (S.profile && S.profile.nick) || '';
      var needPeer = interpNeedsForPeers(srcL);
      
      var line = interpAdd('me', nick, text, '', srcL, myG);
      interpBroadcast(text, '', srcL, myG);
      if (srcL === lang) return;
      interpTranslate(lang, text, line, {});
    }
    /* 상대가 보낸 자막 — 그 사람 성별 목소리로 내 언어로 읽어 줍니다. */
    function interpPeer(payload) {
      /* 2026-12-16 — 상대가 보낸 자막이 왔다는 것은 '상대가 실제로 연결돼 있다'는 증거입니다.
         프레즌스가 잠깐 비어 보여도(INTERP.live=false) 자막을 버리지 않고 표시합니다. */
      if (!payload || !payload.t || !INTERP.on || !interpOnline()) return;
      if (!INTERP.live) { INTERP.live = true; try { interpPaint(); } catch (e0) { } }
      /* 2026-12-16 — 20초 중복 차단이 '네'·'맞아요' 같은 짧은 대답을 통째로 삼켰습니다
         (실측: 6초 간격 두 번 → 두 번째 완전 무시). 같은 문장이라도 2.5초가 지나면
         새 발화로 봅니다 — 진짜 중복(같은 순간 두 번 도착)만 막습니다. */
      var seenNow = Date.now();
      /* ① 발화 고유번호가 같으면 같은 발화의 두 번째 사본 → 버립니다(정확한 중복 판정) */
      if (payload.id) {
        INTERP.ids = INTERP.ids || {};
        if (INTERP.ids[payload.id]) return;
        INTERP.ids[payload.id] = seenNow;
        var ik = Object.keys(INTERP.ids);
        if (ik.length > 200) ik.forEach(function (k) { if (seenNow - INTERP.ids[k] > 60000) delete INTERP.ids[k]; });
      } else {
        /* ② 고유번호가 없는 옛 형식은 글자로 2.5초 안의 진짜 중복만 막습니다 */
        var key = String(payload.t) + '|' + String(payload.lang || '');
        if (INTERP.seen[key] && seenNow - INTERP.seen[key] < 2500) return;
        INTERP.seen[key] = seenNow;
      }
      (function () {
        var ks = Object.keys(INTERP.seen);
        if (ks.length > 120) ks.forEach(function (k) { if (seenNow - INTERP.seen[k] > 60000) delete INTERP.seen[k]; });
      })();
      var lang = curLang();
      var g = String(payload.lang || guessLang(payload.t) || '');
      var pg = normG(payload.g);
      if (!pg && payload.f && NETCALL.peerG) pg = normG(NETCALL.peerG[payload.f]);
      if (!pg) pg = myGender();
      var mine = (S.profile && S.profile.nick) || '';
      if (payload.f && payload.f === NETCALL.me) return; /* 내가 보낸 자막은 한 번만 */
      /* 같은 언어끼리는 번역기를 돌리지 않습니다 — 원음 그대로 대화(지시 #70450) */
      if (g && g === lang) { interpAdd('peer', payload.who || '', payload.t, '', g, pg); return; }
      var line = interpAdd('peer', payload.who || '', payload.t, '', g, pg);
      var cached = trCached(lang, payload.t);
      if (cached) { interpFill(line, cached); interpSay(cached, pg); return; }
      interpTranslate(lang, payload.t, line, { speak: true, pg: pg });
    }

    if ($('#btnInterp')) $('#btnInterp').addEventListener('click', function () {
      INTERP.on = !INTERP.on;
      if (!INTERP.on) { INTERP.live = false; interpStopAudio(); interpStopRec(); }
      interpPaint();
      toast(INTERP.on ? t1('🌐 자동 동시통역을 켰어요') : t1('🌐 자동 동시통역을 껐어요'));
      if (INTERP.on) { interpUnlock(); interpLiveCheck(); }
    });
    if ($('#btnInterpVoice')) $('#btnInterpVoice').addEventListener('click', function () {
      INTERP.voice = !INTERP.voice;
      try { localStorage.setItem('llano.interp.voice', INTERP.voice ? '1' : '0'); } catch (e) { }
      if (INTERP.voice) {
        interpUnlock();
        /* 2026-12-16 — OFF→ON 했을 때 원음이 1.0 으로 남던 문제: 켜는 즉시 다시 덕킹합니다. */
        if (INTERP.live) interpDuck(interpRemoteVol());
      } else interpStopAudio();
      interpPaint();
      toast(INTERP.voice ? t1('🔊 통역 음성을 켰어요 — 번역문을 부드러운 목소리로 읽어 드립니다') : t1('🔊 통역 음성을 껐어요'));
    });
    /* 👨 남 / 👩 여 — 한 번 누르면 그 성별로 고정, 같은 버튼을 다시 누르면 자동(내 정보·상대 성별) */
    function igPick(g) {
      INTERP.gv = (INTERP.gv === g) ? '' : g;
      try { if (INTERP.gv) localStorage.setItem('llano.interp.g', INTERP.gv); else localStorage.removeItem('llano.interp.g'); } catch (e) { }
      interpStopAudio();
      interpUnlock();
      interpPaint();
      toast(INTERP.gv
        ? '🎙️ 통역 음성을 ' + (g === 'm' ? '👨 남자' : '👩 여자') + ' 목소리로 고정했어요 · ' + igVoiceName(g)
        : '🎙️ 통역 음성 성별을 자동으로 되돌렸어요');
    }
    /* 두 번 누르면(더블탭) 목소리 톤을 바꿉니다 — 남자 ash·onyx·echo / 여자 nova·shimmer·sage */
    function igTone(g) {
      var list = IG_ALT[g] || IG_ALT.f;
      var cur = igVoice(g);
      var next = list[(list.indexOf(cur) + 1) % list.length];
      INTERP.tv[g] = next;
      try { localStorage.setItem('llano.interp.tv', JSON.stringify(INTERP.tv)); } catch (e) { }
      interpStopAudio();
      interpPaint();
      toast('🎚️ ' + (g === 'm' ? '남자' : '여자') + ' 목소리 톤: ' + igVoiceName(g));
    }
    function igBtn(g, id) {
      var b = $(id);
      if (!b) return;
      var taps = 0, timer = null;
      b.addEventListener('click', function () {
        taps++;
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          if (taps >= 2) igTone(g); else igPick(g);
          taps = 0; timer = null;
        }, 320);
      });
    }
    igBtn('m', '#btnIGm');
    igBtn('f', '#btnIGf');

    if ($('#ioClear')) $('#ioClear').addEventListener('click', function () {
      var box = $('#ioLines');
      if (box) box.innerHTML = '<p class="io-empty" id="ioEmpty">' + esc(t1(INTERP.live ? '통역 자막이 여기에 표시됩니다' : '상대방이 연결되면 통역이 시작됩니다')) + '</p>';
    });
    if ($('#interpForm')) $('#interpForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#interpInput');
      var v = (inp.value || '').trim();
      if (!v) return;
      inp.value = '';
      if (!INTERP.live) { toast(t1('상대방이 연결되면 통역이 시작됩니다')); return; }
      interpMine(v);
    });

    function interpStopRec() {
      clearTimeout(INTERP.retry);
      var prev = INTERP.rec; INTERP.rec = null;
      if (prev) { prev.onend = prev.onresult = prev.onerror = null; try { prev.abort(); } catch (e) { } }
      INTERP.recOn = false;
      interpPaint();
    }
    function interpStartRec() {
      /* 상대가 없으면(혼자 대기) 절대 켜지 않습니다 — 지시 #70461 */
      if (!INTERP.on) return;
      if (!INTERP.live || !micOn || document.hidden || INTERP.paused || !interpPeersLive() || Date.now()<INTERP.recHold) { interpPaint(); return; }
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        /* 2026-12-18 — 여기서 입력칸에 자동 포커스하면 모바일 키보드가 통화 영상을 가립니다.
           입력은 통화 컨트롤의 [💬 채팅] 버튼을 눌렀을 때만 엽니다. */
        if (!INTERP._noSrAt || Date.now() - INTERP._noSrAt > 10000) {
          INTERP._noSrAt = Date.now();
          toast(t1('이 브라우저는 음성 인식을 지원하지 않습니다 — 💬 채팅 버튼으로 입력해 주세요'));
        }
        return;
      }
      if (INTERP.rec) return;
      var rec = new SR();
      var spokenLang = curLang();
      rec.lang = (L18 && L18.langInfo(curLang())) ? L18.langInfo(curLang()).speech : 'ko-KR';
      rec.continuous = true;
      rec.interimResults = true;
      var said = '';
      rec.onresult = function (ev) {
        if (INTERP.rec !== rec || !micOn || !INTERP.live || document.hidden) return;
        var fin = '', interim = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) fin += ev.results[i][0].transcript;
          else interim += ev.results[i][0].transcript;
        }
        if (fin) {
          said = '';
          INTERP.recFail = 0;   /* 한 문장이라도 들었으면 실패 횟수 초기화 */
          /* 내 통역 음성이 스피커로 나갔다가 다시 들어온 문장 → '내 발화'로 보내지 않습니다 */
          if (igEcho(fin)) {
            if ($('#ioState')) $('#ioState').textContent = t1('🎙️ 듣는 중…');
            interpPaint();
            return;
          }
          interpMine(fin, spokenLang);
          if ($('#ioState')) $('#ioState').textContent = t1('🎙️ 듣는 중…');
        } else if (interim && $('#interpInput')) {
          if ($('#ioState')) $('#ioState').textContent = interim.slice(-36);
        }
      };
      /* 2026-12-17 (#fixall) — audio-capture/network 오류에서 250ms 무한 재시작하던 문제.
         실패할수록 간격을 늘리고(1.2s→2.4s→4.8s…), 3회 연속이면 10분 쉬면서 입력창으로 안내합니다. */
      rec.onerror = function (e) {
        var er = String((e && e.error) || '');
        INTERP.recOn = false; interpPaint();
        if (er === 'not-allowed' || er === 'service-not-allowed') {
          INTERP.recHold = Date.now() + 10 * 60 * 1000;
          toast(t1('마이크 권한을 허용해 주세요'));
          return;
        }
        if (er === 'audio-capture' || er === 'network') {
          INTERP.recFail = Number(INTERP.recFail || 0) + 1;
          var wait = Math.min(30000, 1200 * Math.pow(2, INTERP.recFail - 1));
          INTERP.recHold = Date.now() + wait;
          if (INTERP.recFail === 1) toast(t1('마이크를 잠시 쓰지 못했습니다 — 다시 연결합니다'));
          if (INTERP.recFail >= 3) {
            INTERP.recHold = Date.now() + 10 * 60 * 1000;
            toast(t1('음성 인식을 잠시 껐습니다 — 아래 입력창으로 말씀해 주세요'));
          }
          return;
        }
        /* 그 밖(no-speech·aborted 등)은 1.2초만 쉬고 다시 */
        INTERP.recHold = Date.now() + 1200;
      };
      rec.onend = function () {
        if (INTERP.rec !== rec) return;
        INTERP.rec = null; INTERP.recOn = false; interpPaint();
        clearTimeout(INTERP.retry);
        INTERP.retry = setTimeout(interpStartRec, Math.max(350, INTERP.recHold - Date.now() + 20));
      };
      try {
        rec.start();
        INTERP.rec = rec;
        INTERP.recOn = true;
        interpPaint();
      } catch (e2) { INTERP.recOn = false; interpPaint(); }
    }
    if ($('#btnInterpMic')) $('#btnInterpMic').addEventListener('click', function () {
      interpUnlock();
      if (!INTERP.on) { INTERP.on = true; }
      if (!interpPeersLive()) { toast(t1('상대방이 연결되면 통역이 시작됩니다')); interpPaint(); return; }
      INTERP.live = true;
      if (INTERP.rec) { INTERP.paused=true; interpStopRec(); return; }
      INTERP.paused=false; INTERP.recHold=0; INTERP.recFail=0;
      var SRm = window.SpeechRecognition || window.webkitSpeechRecognition;
      /* 음성 인식이 없는 브라우저에서 사용자가 🎙️를 직접 눌렀을 때만 채팅 입력칸을 열어 줍니다 */
      if (!SRm) { try { callChatToggle(true); } catch (eM0) { } }
      interpStartRec();
    });
    /* 통화 화면에 들어와도, 상대가 실제로 연결되기 전에는 듣지 않습니다. */
    try {
      var interpObs = new MutationObserver(function () {
        var v = $('#callView');
        var open = !!(v && !v.hidden);
        if (open) { interpUnlock(); interpLiveCheck(); }
        else { INTERP.live = false; interpStopAudio(); interpStopRec(); interpPaint(); }
      });
      if ($('#callView')) interpObs.observe($('#callView'), { attributes: true, attributeFilter: ['hidden'] });
    } catch (e) { }
    /* 첫 터치에서 오디오 잠금을 미리 풉니다(iOS·안드로이드 자동재생 정책). */
    try {
      var interpOnce = function () {
        interpUnlock();
        document.removeEventListener('pointerdown', interpOnce, true);
        document.removeEventListener('touchstart', interpOnce, true);
        document.removeEventListener('click', interpOnce, true);
      };
      document.addEventListener('pointerdown', interpOnce, true);
      document.addEventListener('touchstart', interpOnce, true);
      document.addEventListener('click', interpOnce, true);
    } catch (e0) { }
    /* 통화 종료·창 닫기 — 인식과 재생을 즉시 멈춥니다. */
    try {
      window.addEventListener('pagehide', function () {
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
      } catch (e3) { }
    } catch (e1) { }
    interpPaint();

    try {
      var cq0 = new URLSearchParams(location.search);
      var cParam = cq0.get('mode');
      if (cParam === 'call' || (!cParam && cq0.get('call'))) switchMode('call');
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
    } catch (e) {}

    /* 🏢 단체·모임·체인점 맞춤 앱 분양 & 기능 주문 로직 */
    var B2B_LS = 'llano.b2b.orders.v1';
    function calcB2bPrice() {
      var base = 30000;
      var cbs = $$('#b2bOptions input[type="checkbox"]');
      var priceMap = { call: 20000, sns: 20000, bot: 30000, pay: 30000, admin: 30000 };
      var sum = base;
      cbs.forEach(function (cb) { if (cb.checked && priceMap[cb.value]) sum += priceMap[cb.value]; });
      if ($('#b2bPrice')) $('#b2bPrice').textContent = t1('월 {n}원', { n: sum.toLocaleString() });
      return sum;
    }
    if ($('#btnB2b')) $('#btnB2b').addEventListener('click', function () { closeRail(); $('#sheetB2b').hidden = false; calcB2bPrice(); });
    if ($('#b2bContractBtn')) $('#b2bContractBtn').addEventListener('click', function () {
      var nm = ($('#b2bName').value || '').trim();
      $('#sheetB2b').hidden = true;
      location.href = '/ai/b2b-contract.html' + (nm ? ('?name=' + encodeURIComponent(nm)) : '');
    });
    if ($('#b2bDone')) $('#b2bDone').addEventListener('click', function () { $('#sheetB2b').hidden = true; });
    $$('#b2bTypes button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#b2bTypes button').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    $$('#b2bOptions input').forEach(function (cb) { cb.addEventListener('change', calcB2bPrice); });
    if ($('#b2bPreviewBtn')) $('#b2bPreviewBtn').addEventListener('click', function () {
      var nm = ($('#b2bName').value || '우리 단체').trim();
      var activeT = ($('#b2bTypes button.on') && $('#b2bTypes button.on').getAttribute('data-type')) || 'company';
      toast(nm + ' 맞춤 미리보기를 생성 중입니다...');
      var u = location.origin + '/ai/?brand=' + encodeURIComponent(nm) + '&b2b=' + activeT;
      window.open(u, '_blank');
    });
    if ($('#b2bSubmitBtn')) $('#b2bSubmitBtn').addEventListener('click', function () {
      var nm = ($('#b2bName').value || '').trim();
      var ct = ($('#b2bContact').value || '').trim();
      if (!nm || !ct) { toast('단체명과 연락처를 입력해 주세요'); return; }
      var price = calcB2bPrice();
      var activeT = ($('#b2bTypes button.on') && $('#b2bTypes button.on').textContent) || '기업·회사';
      var orders = [];
      try { orders = JSON.parse(localStorage.getItem(B2B_LS) || '[]'); } catch (e) {}
      orders.unshift({ name: nm, contact: ct, type: activeT, price: price, at: new Date().toLocaleString() });
      try { localStorage.setItem(B2B_LS, JSON.stringify(orders)); } catch (e) {}
      $('#sheetB2b').hidden = true;
      sharePost('/ai/b2b', { name: nm, contact: ct, type: activeT, plan: 'b2b', price: price, note: '라노 (LLANO) 단체·기업 분양 신청' })
        .then(function (j) {
          toast(j && j.ok
            ? '🚀 ' + nm + ' 맞춤 분양 신청이 서버에 접수되었습니다! 담당자가 곧 연락드립니다.'
            : '이 기기에만 저장했습니다 — 서버 미연결(담당자 확인이 늦을 수 있어요)');
        });
    });
    $$('#modeTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        var md = b.getAttribute('data-mode');
        /* 2026-12-17 (#77520) — 통화 중이 아닐 때 [📹 화상·전화] 탭을 누르면 빈 회의실로 덩그러니 들어가지 않고
           '누구에게 걸까요?' 대상자 선택 창을 먼저 열어 바로 걸 사람을 고르게 합니다.
           (통화 중 전환 · 초대 링크/모임방으로 들어오는 길은 그대로 switchMode) */
        if (md === 'call' && !(typeof NETCALL !== 'undefined' && NETCALL && NETCALL.on)) {
          try { callPicker('video'); return; } catch (eCT) { }
        }
        switchMode(md);
      });
    });
    /* 💬 2026-12-16 카톡식 하위 탭 [👥 친구] / [💬 대화방] · [＋ 친구 추가] · [← 목록] */
    $$('#snsSubtabs button[data-snstab]').forEach(function (b) {
      b.addEventListener('click', function () { snsShowTab(b.getAttribute('data-snstab')); });
    });
    /* ══ 2026-12-18 카톡 벤치마킹 — SNS 상단 검색 · 4×2 바로가기 · 주제 알약 · 통화기록 필터 ══ */
    (function lkSnsWire() {
      var qg = $('#snsQGrid');
      if (qg) qg.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-sq]') : null;
        if (!b) return;
        var k = b.getAttribute('data-sq');
        Array.prototype.forEach.call(qg.querySelectorAll('[data-sq]'), function (x) { x.classList.toggle('on', x === b); });
        try {
          if (k === 'friends') snsShowTab('friends');
          else if (k === 'rooms') {lkPill='all';$$('#snsPills button').forEach(function(x){x.classList.toggle('on',x.dataset.pill==='all');});snsShowTab('rooms');}
          else if (k === 'open') snsOpenChat('global', false);
          else if (k === 'calllog') snsShowTab('calllog');
          else if (k === 'video') { var cb = document.querySelector('#modeTabs [data-mode="call"]'); if (cb) cb.click(); }
          else if (k === 'dial') dialPadOpen();
          else if (k === 'add') openPhoneSheet('friend');
          else if (k === 'music') { var mb = document.getElementById('btnMusicFold'); if (mb) mb.click(); }
        } catch (e) { }
      });
      var topS = $('#snsTopSearch');
      if (topS) topS.addEventListener('input', function () {
        var q = String(topS.value || '');
        lkRoomsQ = q; CL_Q = q;
        var fs = $('#snsFriendSearch'); if (fs && fs.value !== q) { fs.value = q; try { renderFriendList(); } catch (e1) { } }
        try { paintCallLog(); } catch (e2) { }
        try { snsPaintRooms(); } catch (e3) { }
        try { if (snsTabCur === 'rooms') { var f1 = qg; } } catch (e3b) { }
      });
      var topMic = $('#snsTopMic');
      if (topMic) topMic.addEventListener('click', function () {
        var inp = $('#snsTopSearch');
        if (inp) { inp.value = ''; inp.dispatchEvent(new Event('input')); try { inp.focus(); } catch (e) { } }
      });
      var pills = $('#snsPills');
      if (pills) pills.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-pill]') : null;
        if (!b) return;
        lkPill = b.getAttribute('data-pill') || 'all';
        Array.prototype.forEach.call(pills.querySelectorAll('[data-pill]'), function (x) {
          var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        try { snsPaintRooms(); } catch (e4) { }
      });
      var clf = $('#clFilter');
      if (clf) clf.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-clf]') : null;
        if (!b) return;
        CL_FILTER = b.getAttribute('data-clf') === 'missed' ? 'missed' : 'all';
        Array.prototype.forEach.call(clf.querySelectorAll('[data-clf]'), function (x) {
          var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        try { paintCallLog(); } catch (e5) { }
      });
    })();
    /* 2026-12-17 (#77300) — 상단은 아이콘 기호만: [🔍] 찾기 토글 · [👤+] 친구 추가 */
    var snsFindOpen = false;
    function snsFindApply() {
      var wrap = document.querySelector('#snsPaneFriends .sns-fsearch');
      var b = $('#snsFindBtn');
      if (wrap) wrap.hidden = !snsFindOpen;
      if (b) { b.classList.toggle('on', snsFindOpen); b.setAttribute('aria-expanded', snsFindOpen ? 'true' : 'false'); }
      if (!snsFindOpen) {
        var inp0 = $('#snsFriendSearch');
        if (inp0 && inp0.value) { inp0.value = ''; try { renderFriendList(); } catch (eF0) { } }
      }
    }
    function snsFindFocus() {
      setTimeout(function () { try { var i = $('#snsFriendSearch'); if (i) { i.focus(); try { i.select(); } catch (eFS) { } } } catch (eF1) { } }, 70);
    }
    function snsFindToggle(force) {
      snsFindOpen = (typeof force === 'boolean') ? force : !snsFindOpen;
      snsFindApply();
      if (snsFindOpen) snsFindFocus();
    }
    if ($('#snsFindBtn')) $('#snsFindBtn').addEventListener('click', function () {
      if (snsChatOpen || snsTabCur !== 'friends') {
        try { snsShowTab('friends'); } catch (eSF) { }
        snsFindOpen = true; snsFindApply(); snsFindFocus();
        return;
      }
      snsFindToggle();
    });
    if ($('#snsAddFriendBtn')) $('#snsAddFriendBtn').addEventListener('click', function () { try { openPhoneSheet('friend'); } catch (eAF0) { } });
    if ($('#snsListContactsBtn')) {
      try { if (navigator.contacts && navigator.contacts.select) { $('#snsListContactsBtn').hidden = false; if ($('#flToolbar')) $('#flToolbar').hidden = false; } } catch (eC0) { }
      $('#snsListContactsBtn').addEventListener('click', function () { try { contactsPickAdd(); } catch (e) { } });
    }
    if ($('#snsBackToList')) $('#snsBackToList').addEventListener('click', function () { snsChatOpen = false; try { if (MSG_SEL.on) { MSG_SEL.on = false; MSG_SEL.ids = {}; msgSelSyncBar(); } } catch (eMB) { } renderSns(); });
    /* 📞 번호 가입·친구추가 · 👥 친구·전화번호부 · 🔒 영구 보존 (2026-12-15) */
    if ($('#snsFriendsBtn')) $('#snsFriendsBtn').addEventListener('click', function () { openFriendList(); });
    if ($('#snsFriendsClose')) $('#snsFriendsClose').addEventListener('click', function () { $('#sheetFriends').hidden = true; });
    if ($('#snsFriendSearch')) $('#snsFriendSearch').addEventListener('input', function () { renderFriendList(); });
    /* 2026-12-16 — ☑️ 선택 모드 바 [전체 선택] [🗑️ 선택 삭제(N)] [취소] */
    if ($('#flSelAll')) $('#flSelAll').addEventListener('click', function () { try { snsSelToggleAll(); } catch (eSA) { } });
    if ($('#flSelDel')) $('#flSelDel').addEventListener('click', function () { try { openFriendMultiDeleteConfirm(); } catch (eSD) { } });
    if ($('#flSelCancel')) $('#flSelCancel').addEventListener('click', function () { try { snsSelExit(); } catch (eSC) { } });
    if ($('#snsPhoneBtn')) $('#snsPhoneBtn').addEventListener('click', function () { openPhoneSheet('me'); });
    if ($('#snsArchiveBtn')) $('#snsArchiveBtn').addEventListener('click', function () { openArchiveSheet(); });
    if ($('#snsPhoneClose')) $('#snsPhoneClose').addEventListener('click', function () { $('#sheetSnsPhone').hidden = true; CALLPICK_RETURN = null; });
    if ($('#arcClose')) $('#arcClose').addEventListener('click', function () { $('#sheetArchive').hidden = true; });
    if ($('#arcSubmit')) $('#arcSubmit').addEventListener('click', function () { archiveSubmit(); });
    $$('#snsPhTabs button').forEach(function (b) {
      b.addEventListener('click', function () { snsPhTab(b.getAttribute('data-phtab')); });
    });
    if ($('#snsJoinBtn')) $('#snsJoinBtn').addEventListener('click', function () { snsJoin(true); });
    if ($('#snsPhoneChgBtn')) $('#snsPhoneChgBtn').addEventListener('click', function () { snsJoin('change'); });
    /* 2027-01-02 — ① 내 번호·계정 안의 📥 전화번호 가져오기 · 🎂 생년월일·사주 정보 */
    if ($('#snsImportBtn')) $('#snsImportBtn').addEventListener('click', function () { try { if (window.LlanoTransfer && window.LlanoTransfer.open) window.LlanoTransfer.open(); } catch (eIM0) { } });
    if ($('#snsProfMoreBtn')) $('#snsProfMoreBtn').addEventListener('click', function () { try { closeSheets(); openProfile('detail'); } catch (ePM2) { } });
    if ($('#snsRestoreBtn')) $('#snsRestoreBtn').addEventListener('click', function () { snsRestore(''); });
    if ($('#snsCodeCopy')) $('#snsCodeCopy').addEventListener('click', function () {
      var c = ACCT.code || '';
      if (!c) { toast('아직 계정 코드가 없습니다 — 먼저 가입해 주세요'); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(c).then(function () { toast('📋 계정 코드 ' + c + ' 를 복사했습니다'); }).catch(function () { toast('내 계정 코드: ' + c); });
      else toast('내 계정 코드: ' + c);
    });
    if ($('#snsFriendBtn')) $('#snsFriendBtn').addEventListener('click', function () { snsAddFriend(); });
    /* 🖼️ 2026-12-17 (#77288) — 얼굴 사진 버튼 연결 */
    if ($('#avaFile')) $('#avaFile').addEventListener('change', avaFileChosen);
    if ($('#profAvaBtn')) $('#profAvaBtn').addEventListener('click', function () { avaPickStart('my'); });
    if ($('#profAvaDel')) $('#profAvaDel').addEventListener('click', function () { setMyAvatar(''); });
    if ($('#snsMyAvaBtn')) $('#snsMyAvaBtn').addEventListener('click', function () { avaPickStart('my'); });
    if ($('#snsMyAvaDel')) $('#snsMyAvaDel').addEventListener('click', function () { setMyAvatar(''); });
    if ($('#snsFriendAvaBtn')) $('#snsFriendAvaBtn').addEventListener('click', function () { avaPickStart('add'); });
    if ($('#snsFriendAvaDel')) $('#snsFriendAvaDel').addEventListener('click', function () { avPendingAdd = ''; try { avaPaintAddPreview(); } catch (e0) { } });
    /* 번호는 치는 대로 010-0000-0000 모양으로 자동 정리 (입력 부담 줄이기) */
    ['#snsMyPhone', '#snsFriendPhone'].forEach(function (sel) {
      var inp = $(sel);
      if (!inp) return;
      inp.addEventListener('input', function () {
        var d = String(this.value || '').replace(/[^0-9]/g, '').slice(0, 11);
        this.value = d.length > 7 ? (d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4))
          : (d.length > 3 ? (d.slice(0, 3) + '-' + d.slice(3)) : d);
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); snsJoin(true); } });
    });
    /* 영구 보존 — 계획 카드를 눌러 바로 고르고 바로 신청 */
    $$('.arc-plan').forEach(function (c) {
      c.addEventListener('click', function () {
        var ns = c.getAttribute('data-plan');
        if (ns === 'free') { toast('기본 보관은 최근 14일입니다 — 이 창을 닫으시면 그대로 쓰십니다'); return; }
        $$('.arc-plan').forEach(function (x) { x.classList.toggle('on', x === c); });
        if (ns && $('#arcPlan')) $('#arcPlan').value = ns;
      });
    });
    if ($('#snsNewRoom')) $('#snsNewRoom').addEventListener('click', function () {
      var name = prompt('새 친구방 이름을 입력하세요 (예: 우리 가족방)');
      if (!name || !name.trim()) return;
      var id = 'room-' + Date.now().toString(36);
      var newRoom = { id: id, title: '💬 ' + name.trim(), sub: '내 친구·팀 대화방', msgs: [{ who: 'LLANO', me: false, text: '새 대화방이 열렸어요! 상단 [🔗 초대] 버튼으로 친구를 가입·초대하세요.', at: '방금' }] };
      snsRooms.push(newRoom);
      activeRoomId = id; roomEpoch++; SHARE.lastTs = 0; snsChatOpen = true; snsTabCur = 'rooms'; saveSns(); renderSns();
      sharePost('/ai/sns/rooms', { action: 'create', id: id, title: newRoom.title, sub: newRoom.sub, owner: shareMyName() });
    });
    if ($('#snsPlus') && $('#snsFile')) {
      /* 2026-12-15 — ＋ 를 누르면 [사진·파일 / 🛰️ 위성 뷰 카드] 메뉴 (카톡과 같은 방식) */
      $('#snsPlus').addEventListener('click', function () {
        var sh = $('#sheetAttach');
        if (sh) { sh.hidden = false; try { if (L18) L18.apply(sh); } catch (e) {} }
        else $('#snsFile').click();
      });
      if ($('#attachClose')) $('#attachClose').addEventListener('click', function () { $('#sheetAttach').hidden = true; });
      if ($('#attachFile')) $('#attachFile').addEventListener('click', function () {
        $('#sheetAttach').hidden = true;
        $('#snsFile').click();
      });
      if ($('#attachGeo')) $('#attachGeo').addEventListener('click', function () {
        $('#sheetAttach').hidden = true;
        if (window.LLANO_GEO) window.LLANO_GEO.open();
      });
      $('#snsFile').addEventListener('change', function () {
        var files = Array.from(this.files || []);
        if (!files.length) return;
        var self = this, selectedRoom = activeRoomId, selectedEpoch = roomEpoch;
        files.forEach(function (f) {
          if (f.type && f.type.indexOf('image/') === 0) {
            shareShrink(f, function (data) {
              if (selectedRoom !== activeRoomId || selectedEpoch !== roomEpoch) return toast('방이 변경되어 사진 전송을 취소했습니다.');
              if (data) shareSend({ text: f.name, img: data });
              else toast('사진을 처리할 수 없습니다. 다른 사진을 선택해 주세요.');
            });
          } else {
            if (selectedRoom === activeRoomId && selectedEpoch === roomEpoch &&
                window.confirm(f.name + '\n파일 본문은 전송되지 않습니다. 이름과 용량만 공유할까요?')) {
              shareSend({ text: '📎 파일 정보 · ' + f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + 'KB)' });
            }
          }
        });
        self.value = '';
      });
    }
    function setSnsCompact(on) {
      var v = $('#snsView');
      var b = $('#snsToggleTop');
      if (!v) return;
      /* 2026-12-16 — 대화창이 따로 화면이라 위쪽 배너·목록을 접을 필요가 없습니다.
         접힘 클래스를 쓰면 [💬 대화방] 목록의 초대 배너가 사라져서 더는 쓰지 않습니다. */
      v.classList.remove('sns-compact');
      if (b) b.textContent = on ? t1('▾ 배너·방') : t1('▴ 접기');
      if (on && $('#snsMsgs')) {
        setTimeout(function () { try { $('#snsMsgs').scrollTop = $('#snsMsgs').scrollHeight; } catch (e) {} }, 60);
      }
    }
    if ($('#snsToggleTop')) $('#snsToggleTop').addEventListener('click', function () {
      var v = $('#snsView');
      setSnsCompact(!(v && v.classList.contains('sns-compact')));
    });
    if ($('#snsInput')) $('#snsInput').addEventListener('focus', function () { setSnsCompact(true); });
    if ($('#snsForm')) $('#snsForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#snsInput');
      var txt = (inp.value || '').trim();
      if (!txt) return;
      inp.value = '';
      setSnsCompact(true);
      shareSend({ text: txt });
    });
    if ($('#snsTransBtn')) {
      $('#snsTransBtn').addEventListener('click', function () {
        snsTransOn = !snsTransOn;
        this.textContent = snsTransOn ? t1('🌐 번역 ON') : t1('🌐 번역 OFF');
        this.classList.toggle('on', snsTransOn);
        toast(snsTransOn ? t1('SNS 자동 번역이 켜졌어요!') : t1('SNS 자동 번역이 꺼졌어요.'));
        renderSns();
      });
    }
    if ($('#snsInviteBtn')) $('#snsInviteBtn').addEventListener('click', function () {
      var nick = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO친구';
      var u = location.origin + '/ai/?invite=' + encodeURIComponent(nick) + '&room=' + encodeURIComponent(activeRoomId);
      if (navigator.share) {
        navigator.share({ title: 'LLANO 친구 초대', text: nick + '님이 LLANO SNS 대화방에 초대했어요!', url: u }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(u).then(function () { toast('친구 가입·대화방 초대 링크를 복사했어요!'); }).catch(function () { try { prompt('초대 링크:', u); } catch (e) { } });
      }
    });
    /* 🌏 글로벌 오픈톡 웰컴 배너 — 누르면 오픈톡방 이동 + 라노 마크·설치·초대 원스톱 창 오픈 */
    if ($('#snsWelcome')) $('#snsWelcome').addEventListener('click', function () {
      var openRoom = snsRooms.filter(function (r) { return String(r.id).indexOf('global') === 0 || String(r.title).indexOf('글로벌 오픈톡') >= 0; })[0] || snsRooms[0];
      if (openRoom && openRoom.id !== activeRoomId) { activeRoomId = openRoom.id; shareRoomSwitch(); renderSns(); }
      try { if (window.__llanoDoInstall) window.__llanoDoInstall(); else if ($('#sheetInstall')) $('#sheetInstall').hidden = false; } catch (e) { if ($('#sheetInstall')) $('#sheetInstall').hidden = false; }
      var nick = (S.profile && S.profile.nick) ? S.profile.nick : 'LLANO친구';
      var u = location.origin + '/ai/?invite=' + encodeURIComponent(nick) + '&room=' + encodeURIComponent(activeRoomId) + '&install=1';
      if (navigator.clipboard) navigator.clipboard.writeText(u).catch(function () {});
      toast(t1('글로벌 오픈톡 초대 링크를 복사했어요!'));
    });
    if ($('#snsCallBtn')) $('#snsCallBtn').addEventListener('click', function () {
      /* 2026-12-17 — 1:1 대화방 헤더 전화 버튼도 친구 전화 버튼과 같은 초단순 3색 버튼 창을 먼저 띄웁니다 */
      var dmM = (typeof snsDmMemberOfRoom === 'function') ? snsDmMemberOfRoom(activeRoomId) : null;
      if (dmM) { try { callPicker('video', 'one', dmM); return; } catch (eDm2) { } }
      var nm = '';
      var cur = snsRooms.filter(function (r) { return r.id === activeRoomId; })[0];
      if (cur && String(activeRoomId).indexOf('dm-') === 0) nm = String(cur.title || '').replace(/^[^\w가-힣]+/, '').replace(/\s*·.*$/, '');
      var mm = null;
      if (String(activeRoomId).indexOf('dm-') === 0) mm = snsMembers.filter(function (x) { return ('dm-' + x.id) === activeRoomId; })[0];
      startCallWithRoom(activeRoomId, nm, (mm && mm.phone) || '');
    });
    try {
      var sp0 = new URLSearchParams(location.search);
      /* 화상 초대 링크(?mode=call&room=...)로 들어오면 SNS 화면으로 덮어쓰지 않습니다. */
      if (sp0.get('mode') !== 'call' && (sp0.get('room') || sp0.get('invite'))) switchMode('sns');
      if (sp0.get('mode') === 'sns') switchMode('sns');
    } catch (e) {}
    /* 공용 서버 DB — 앱이 열리면 방·회원·대화를 서버에서 당겨옵니다. */
    setTimeout(function () { try { shareBoot(); } catch (e) { } try { snsWatchStart(); } catch (eW) { } try { if (window.LLANO_MYPROFILE) window.LLANO_MYPROFILE.paint(); } catch (ePMB) { } }, 900);
    /* 화면으로 돌아오면 바로 새 메시지를 확인합니다(가려진 동안은 Web Push 가 알림) */
    try {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) setTimeout(function () { try { snsWatchTick(); } catch (e) { } }, 400);
      });
    } catch (eVW) { }
    /* 📞 앱이 켜져 있는 동안 착신 벨을 받습니다(가입자·어느 화면이든) */
    setTimeout(function () { try { ringStartPoll(); } catch (eR2) { } }, 2600);
  try {
    var tq = new URLSearchParams(location.search);
    if (tq.get('tool') === 'build') setTimeout(function () { openBuild({}); }, 500);
  } catch (e) { }
    if ($('#snsView')) {
      var snsObs = new MutationObserver(function () {
        if (!$('#snsView').hidden) { shareBadge(); shareStartPoll(); }
      });
      snsObs.observe($('#snsView'), { attributes: true, attributeFilter: ['hidden'] });
    }

    /* 💼 AI 일자리·채용 허브 (구인·구직 & 5대 아이디어) */
    var HIRE_LS = 'llano.jobs.hire.v1', SEEK_LS = 'llano.jobs.seek.v1';
    var hires = [{ co: '(주)라노 LLANO GROUP', role: '1인 AI 지점장 · 글로벌 홍보 파트너', pay: '무자본 창업 + 수익 쉐어' }, { co: '명운사주 · 달결', role: '전통 명리·연애 상담 전문가', pay: '상담 건당 정산 + 예약 배정' }];
    var seeks = [{ name: '김민수', role: 'AI 홍보 파트너 · 영상 제작', bio: '쇼츠·SNS 마케팅 3년, 한국어·영어' }];
    try { var h0 = JSON.parse(localStorage.getItem(HIRE_LS) || 'null'); if (Array.isArray(h0) && h0.length) hires = h0; } catch (e) {}
    try { var s0 = JSON.parse(localStorage.getItem(SEEK_LS) || 'null'); if (Array.isArray(s0) && s0.length) seeks = s0; } catch (e) {}
    function renderJobs() {
      if ($('#hireList')) $('#hireList').innerHTML = hires.map(function (h) {
        return '<div style="padding:8px 10px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1"><b>' + esc(h.co) + '</b> · ' + esc(h.role) + '<br><span style="color:#0f6b4f;font-weight:700">' + esc(h.pay) + '</span></div>';
      }).join('');
      if ($('#seekList')) $('#seekList').innerHTML = seeks.map(function (s) {
        return '<div style="padding:8px 10px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0"><b>' + esc(s.name) + '</b> · ' + esc(s.role) + '<br><span>' + esc(s.bio) + '</span></div>';
      }).join('');
    }
    function loadJobs() {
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
    if ($('#btnJobs')) $('#btnJobs').addEventListener('click', function () { closeRail(); renderJobs(); loadJobs(); $('#sheetJobs').hidden = false; });
    if ($('#jobsDone')) $('#jobsDone').addEventListener('click', function () { $('#sheetJobs').hidden = true; });
    $$('.job-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-jtab');
        $$('.job-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('#jobPanelIdea').hidden = t !== 'idea';
        $('#jobPanelHire').hidden = t !== 'hire';
        $('#jobPanelSeek').hidden = t !== 'seek';
      });
    });
    if ($('#hireSubmit')) $('#hireSubmit').addEventListener('click', function () {
      var co = ($('#hireCompany').value || '').trim(), role = ($('#hireRole').value || '').trim(), pay = ($('#hirePay').value || '').trim() || '협의';
      if (!co || !role) { toast('기업명과 모집 직무를 입력해 주세요'); return; }
      hires.unshift({ co: co, role: role, pay: pay });
      try { localStorage.setItem(HIRE_LS, JSON.stringify(hires)); } catch (e) {}
      $('#hireCompany').value = ''; $('#hireRole').value = ''; $('#hirePay').value = '';
      renderJobs();
      sharePost('/ai/jobs', { type: 'hire', co: co, role: role, pay: pay }).then(function (j) {
        toast(j && j.ok ? '📢 구인 공고를 서버에 올렸어요 — 전 세계 회원이 봅니다' : '이 기기에만 저장했어요(서버 미연결)');
        if (j && j.ok) loadJobs();
      });
    });
    if ($('#seekSubmit')) $('#seekSubmit').addEventListener('click', function () {
      var nm = ($('#seekName').value || '').trim(), role = ($('#seekRole').value || '').trim(), bio = ($('#seekBio').value || '').trim() || '성실히 일하겠습니다';
      if (!nm || !role) { toast('이름과 희망 직무를 입력해 주세요'); return; }
      seeks.unshift({ name: nm, role: role, bio: bio });
      try { localStorage.setItem(SEEK_LS, JSON.stringify(seeks)); } catch (e) {}
      $('#seekName').value = ''; $('#seekRole').value = ''; $('#seekBio').value = '';
      renderJobs();
      sharePost('/ai/jobs', { type: 'seek', name: nm, role: role, bio: bio }).then(function (j) {
        toast(j && j.ok ? '🙋 인재 등록이 서버에 올라갔어요' : '이 기기에만 저장했어요(서버 미연결)');
        if (j && j.ok) loadJobs();
      });
    });
  })();

  /* ────────── 복사·복제·우클릭·개발자도구·인쇄 차단 (입력칸 제외) ────────── */
  (function lockCopyGuard() {
    var isEdit = function (t) { return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
    document.addEventListener('contextmenu', function (e) { if (!isEdit(e.target)) e.preventDefault(); });
    document.addEventListener('copy', function (e) { if (!isEdit(e.target)) { e.preventDefault(); toast('콘텐츠 보호를 위해 복사가 제한돼 있어요'); } });
    document.addEventListener('cut', function (e) { if (!isEdit(e.target)) e.preventDefault(); });
    document.addEventListener('keydown', function (e) {
      var k = (e.key || '').toUpperCase();
      if (k === 'F12' || ((e.ctrlKey || e.metaKey) && (k === 'U' || k === 'S' || k === 'P' || (e.shiftKey && (k === 'I' || k === 'J' || k === 'C'))))) {
        e.preventDefault(); toast('보안 보호 기능이 적용돼 있어요');
      }
    });
  })();
})();


/* ══════════════════════════════════════════════════════════════════════
   🔊📳🔇 라노 알림 모드 · 발신 연결음(ringback) · 착신 진동 · 🔔 꺼져 있어도 전화 (2026-12-16 · #76862)
   · 값은 모두 무료 표준 기술(Web Audio · Vibration API · Web Push)만 씁니다.
   · 알림 모드:  🔊 소리 → 벨소리+진동+연결음 / 📳 진동 → 진동만(수신 벨소리 금지) / 🔇 무음 → 화면만
     · 모드는 localStorage('llano.snd.mode.v1')에 저장되어 새로고침해도 유지됩니다.
   · 발신 연결음: 한국 일반 전화기와 같은 440Hz+480Hz 듀얼 톤, 1초 울리고 2초 쉼.
   · 🔔 백그라운드 알림: 서비스워커(sw.js) + VAPID 로 라노가 닫혀 있어도 알림이 옵니다.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.LLANO_SND) return;

  var API = 'https://llano-api.djh22321.workers.dev';
  var LS_MODE = 'llano.snd.mode.v1';
  var LS_PUSH = 'llano.push.saved.v1';
  var LS_SNOOZE = 'llano.push.snooze.v1';
  var MODES = ['sound', 'vibrate', 'silent'];
  var VIB = [400, 200, 400, 1000];   /* 안드로이드 진동 패턴(2초) */

  var S = {
    mode: 'sound',
    ctx: null, rbTimer: null, rbBeats: 0, rbActive: false,
    vibTimer: null, vibrates: 0,
    pushBusy: false, pushTries: 0, pushFails: 0, ringToneBeats: 0
  };

  function T(ko) { try { return window.LLANO18 ? window.LLANO18.t(ko) : ko; } catch (e) { return ko; } }
  function toast(msg) { try { if (window.LLANO_TOAST) window.LLANO_TOAST(msg); } catch (e) { } }
  function byId(id) { return document.getElementById(id); }

  /* ── 모드 ─────────────────────────────────────────────── */
  function readMode() {
    var v = '';
    try { v = localStorage.getItem(LS_MODE) || ''; } catch (e) { }
    return MODES.indexOf(v) >= 0 ? v : 'sound';
  }
  function mode() { return S.mode; }
  function setMode(m) {
    if (MODES.indexOf(m) < 0) return;
    S.mode = m;
    try { localStorage.setItem(LS_MODE, m); } catch (e) { }
    if (m === 'silent') { stopVibrate(); ringbackStop(); }
    if (m === 'vibrate') { ringbackStop(); }
    paint();
    try { document.dispatchEvent(new CustomEvent('llano-snd-mode', { detail: { mode: m } })); } catch (e) { }
    if (m === 'silent') toast(T('🔇 무음 — 벨소리·진동 없이 화면에만 표시합니다'));
    else if (m === 'vibrate') toast(T('📳 진동 — 벨소리 없이 진동으로만 알려 줍니다'));
    else toast(T('🔊 소리 — 벨소리와 진동으로 알려 줍니다'));
  }
  function paint() {
    var bar = byId('sndBar');
    if (!bar) return;
    var pills = bar.querySelectorAll('[data-snd]');
    for (var i = 0; i < pills.length; i++) {
      var on = pills[i].getAttribute('data-snd') === S.mode;
      if (on) pills[i].classList.add('on'); else pills[i].classList.remove('on');
      pills[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var pb = byId('sndPushBtn');
    if (pb) {
      var supported = pushSupported();
      var perm = supported ? Notification.permission : 'denied';
      var need = supported && perm !== 'granted' && !snoozed();
      pb.hidden = !need;
      if (need) pb.textContent = '🔔 ' + T('꺼져 있어도 전화 받기');
    }
  }

  /* ── 착신 진동 반복 (📳 진동·🔊 소리) ──────────────────── */
  function startVibrate() {
    if (!navigator.vibrate) return;
    if (S.mode === 'silent') return;
    try { navigator.vibrate(VIB); S.vibrates++; } catch (e) { }
    if (S.vibTimer) return;
    S.vibTimer = setInterval(function () {
      if (S.mode === 'silent') { stopVibrate(); return; }
      try { navigator.vibrate(VIB); S.vibrates++; } catch (e) { }
    }, 2100);   /* 패턴 2초 + 100ms */
  }
  function stopVibrate() {
    if (S.vibTimer) { clearInterval(S.vibTimer); S.vibTimer = null; }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }
  }

  /* ── 거는 쪽 연결음 ringback (440+480Hz · 1초 울림 / 2초 쉼) ── */
  function ringbackStart() {
    if (S.mode === 'silent') return;
    if (S.rbActive) return;
    if (S.mode === 'vibrate') {
      /* 📳 진동 모드 — 소리 없이 짧게 한 번만 알립니다 */
      try { if (navigator.vibrate) navigator.vibrate([120, 90, 120]); } catch (e) { }
      S.rbActive = true;
      setTimeout(function () { if (S.mode === 'vibrate') { S.rbActive = false; } }, 900);
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx = null;
    try { ctx = new AC(); } catch (e) { return; }
    S.ctx = ctx;
    S.rbActive = true;
    S.rbBeats = 0;
    function beat() {
      if (!S.ctx) return;
      if (S.mode !== 'sound') { ringbackStop(); return; }
      try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) { }
      var t0 = ctx.currentTime + 0.02;
      [440, 480].forEach(function (f) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.03);
        g.gain.setValueAtTime(0.085, t0 + 0.86);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0); o.stop(t0 + 1.02);
      });
      S.rbBeats++;
    }
    beat();
    S.rbTimer = setInterval(beat, 3000);
  }
  function ringbackStop() {
    if (S.rbTimer) { clearInterval(S.rbTimer); S.rbTimer = null; }
    if (S.ctx) { try { S.ctx.close(); } catch (e) { } S.ctx = null; }
    S.rbActive = false;
  }
  function ringbackActive() { return !!S.rbActive; }
  function noteRingTone() { S.ringToneBeats++; }

  /* ── 🔔 백그라운드 알림(Web Push) ──────────────────────── */
  function pushSupported() {
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  }
  function snoozed() {
    var t = 0;
    try { t = Number(localStorage.getItem(LS_SNOOZE) || 0) || 0; } catch (e) { }
    return t > Date.now();
  }
  function snooze(days) {
    try { localStorage.setItem(LS_SNOOZE, String(Date.now() + days * 24 * 3600 * 1000)); } catch (e) { }
  }
  function acctId() {
    try {
      var a = JSON.parse(localStorage.getItem('llano.sns.acct.v1') || 'null');
      return (a && a.id) || '';
    } catch (e) { return ''; }
  }
  function b64uToU8(v) {
    var t = String(v || '').replace(/-/g, '+').replace(/_/g, '/');
    var pad = t + '='.repeat((4 - (t.length % 4)) % 4);
    var raw = atob(pad), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  var VAPID_CACHE = '';
  function vapidKey() {
    if (VAPID_CACHE) return Promise.resolve(VAPID_CACHE);
    return fetch(API + '/ai/push/vapid', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { VAPID_CACHE = (j && j.ok && j.key) ? j.key : ''; return VAPID_CACHE; })
      .catch(function () { return ''; });
  }
  function subscribePush() {
    if (!pushSupported()) return Promise.resolve({ ok: false, error: 'NO_PUSH' });
    if (Notification.permission !== 'granted') return Promise.resolve({ ok: false, error: 'NO_PERM' });
    var id = acctId();
    if (!id) return Promise.resolve({ ok: false, error: 'NO_ID' });
    if (!navigator.serviceWorker.ready) return Promise.resolve({ ok: false, error: 'NO_SW' });
    return navigator.serviceWorker.ready.then(function (reg) {
      if (!reg || !reg.pushManager) return { ok: false, error: 'NO_SW' };
      return vapidKey().then(function (key) {
        if (!key) return { ok: false, error: 'NO_VAPID' };
        return reg.pushManager.getSubscription().then(function (sub) {
          if (sub) return sub;
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(key) });
        }).then(function (sub) {
          if (!sub) return { ok: false, error: 'NO_SUB' };
          return fetch(API + '/ai/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, sub: sub.toJSON(), ua: String(navigator.userAgent || '').slice(0, 60) })
          }).then(function (r) { return r.json(); }).then(function (j) {
            if (j && j.ok) { try { localStorage.setItem(LS_PUSH, id); } catch (e) { } }
            return { ok: !!(j && j.ok), id: id, res: j };
          });
        });
      });
    }).catch(function (e) { return { ok: false, error: String((e && e.message) || e) }; });
  }
  function askPush() {
    if (!pushSupported()) { toast(T('이 브라우저는 백그라운드 알림을 지원하지 않아요')); return; }
    var go = function (perm) {
      if (perm !== 'granted') {
        snooze(7);
        paint();
        toast(T('알림을 허용하면 라노가 꺼져 있어도 전화를 받을 수 있어요'));
        return;
      }
      subscribePush().then(function (res) {
        if (res && res.ok) { toast(T('🔔 이제 라노가 꺼져 있어도 전화가 옵니다')); paint(); }
        else if (res && res.error === 'NO_ID') { toast(T('번호로 가입(로그인)한 뒤 다시 눌러 주세요')); }
        else if (res && res.error === 'NO_SW') { toast(T('앱을 한 번 새로고침한 뒤 다시 눌러 주세요')); }
        else { toast(T('알림 등록을 마치지 못했어요 — 잠시 뒤 다시 시도해 주세요')); }
      });
    };
    if (Notification.permission === 'granted') { go('granted'); return; }
    try {
      var p = Notification.requestPermission(function (r) { go(r); });
      if (p && p.then) p.then(go).catch(function () { go(Notification.permission); });
    } catch (e) { go(Notification.permission); }
  }

  /* ── ?callroom= — 알림을 눌러 들어온 경우 받기 카드 ────── */
  function pendingCallRoom() {
    var q = null;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var room = q.get('callroom');
    if (!room) return;
    var name = q.get('callname') || '';
    var media = q.get('callmedia') === 'video' ? 'video' : 'audio';
    var cpid = q.get('callpid') || '';
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (typeof window.LLANO_CALL_RING === 'function') {
        clearInterval(iv);
        window.LLANO_CALL_RING(room, name, media, '', cpid);
        try {
          var u = new URL(location.href);
          ['callroom', 'callauto', 'callname', 'callmedia', 'callpid'].forEach(function (k) { u.searchParams.delete(k); });
          history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
        } catch (e) { }
      } else if (tries > 40) { clearInterval(iv); }
    }, 350);
  }

  /* ── 서비스워커 → 화면 (알림 클릭) ─────────────────────── */
  function bindSwMessages() {
    if (!('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        var d = (ev && ev.data) || {};
        if (d.t !== 'call-notify') return;
        if (d.action === 'decline') return;
        if (typeof window.LLANO_CALL_OPEN === 'function') window.LLANO_CALL_OPEN(d.room || '', d.name || '', d.media || 'audio');
        else if (typeof window.LLANO_CALL_RING === 'function') window.LLANO_CALL_RING(d.room || '', d.name || '', d.media || 'audio', '', d.pid || '');
      });
    } catch (e) { }
  }

  function bind() {
    var bar = byId('sndBar');
    if (bar) {
      bar.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== bar && !t.getAttribute) t = t.parentNode;
        if (!t || t === bar) return;
        var m = t.getAttribute && t.getAttribute('data-snd');
        if (m) { setMode(m); return; }
        if (t.id === 'sndPushBtn') askPush();
      });
    }
    /* 자동 확인 — 이미 알림을 허용한 기기는 조용히 구독을 다시 맞춥니다(로그인 뒤 id 생기면) */
    S.pushTries = 0;
    var iv = setInterval(function () {
      S.pushTries++;
      var saved = '';
      try { saved = localStorage.getItem(LS_PUSH) || ''; } catch (e) { }
      var id = acctId();
      if (pushSupported() && Notification.permission === 'granted' && id && saved !== id && !S.pushBusy && S.pushFails < 3) {
        S.pushBusy = true;
        subscribePush().then(function (r) {
          S.pushBusy = false;
          if (!r || !r.ok) S.pushFails++;
          paint();
        }, function () { S.pushBusy = false; S.pushFails++; });
      }
      if (S.pushTries > 24 || S.pushFails >= 3) { clearInterval(iv); }
    }, 5000);
  }

  window.LLANO_SND = {
    mode: mode,
    setMode: setMode,
    paint: paint,
    startVibrate: startVibrate,
    stopVibrate: stopVibrate,
    ringbackStart: ringbackStart,
    ringbackStop: ringbackStop,
    ringbackActive: ringbackActive,
    noteRingTone: noteRingTone,
    stats: function () { return { mode: S.mode, rbBeats: S.rbBeats, vibrates: S.vibrates, ringToneBeats: S.ringToneBeats, rbActive: S.rbActive }; },
    askPush: askPush,
    subscribePush: subscribePush,
    pushState: function () {
      return {
        supported: pushSupported(),
        permission: (typeof Notification !== 'undefined') ? Notification.permission : 'none',
        saved: (function () { try { return localStorage.getItem(LS_PUSH) || ''; } catch (e) { return ''; } })(),
        id: acctId()
      };
    }
  };

  function boot() {
    S.mode = readMode();
    paint();
    bind();
    bindSwMessages();
    pendingCallRoom();
    /* 언어가 바뀌면 알약 글씨도 그 언어로 */
    document.addEventListener('llano-lang', function () { paint(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* ══════════════════════════════════════════════════════════════════════════
   2026-12-18 카톡 벤치마킹 — 상단 우측 3아이콘 · 접이식 🎵 · 서랍 크레딧 카드 · 서랍 검색
   · 기존 흐름(탭 전환 · 친구추가 시트 · 크레딧 지갑 · 음악 플레이어)은 그대로 눌러서 씁니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function lkChrome() {
  'use strict';
  function q(s) { return document.querySelector(s); }
  function clickTab(mode) { var b = q('#modeTabs [data-mode="' + mode + '"]'); if (b) { b.click(); return true; } return false; }

  function bind() {
    /* ① 우측 상단 3아이콘 — 검색 · 친구추가 · 더보기(기존) */
    var sBtn = q('#btnTopSearch');
    if (sBtn && !sBtn.__lk) {
      sBtn.__lk = 1;
      sBtn.addEventListener('click', function () {
        clickTab('ai');
        setTimeout(function () { try { var i = q('#input'); if (i) i.focus(); } catch (e) { } }, 60);
        try { var th = q('#thread'); if (th) th.scrollTop = 0; } catch (e2) { }
      });
    }
    var aBtn = q('#btnTopAddFr');
    if (aBtn && !aBtn.__lk) {
      aBtn.__lk = 1;
      aBtn.addEventListener('click', function () { var b = q('#snsQGrid [data-sq="add"]'); if (b) b.click(); });
    }

    /* ② 접이식 🎵 — 평소엔 아이콘만, 누를 때만 미니 플레이어가 펼쳐집니다 */
    var mBtn = q('#btnMusicFold');
    if (mBtn && !mBtn.__lk) {
      mBtn.__lk = 1;
      mBtn.addEventListener('click', function () {
        var open = !document.body.classList.contains('lk-music-open');
        document.body.classList.toggle('lk-music-open', open);
        mBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        mBtn.classList.toggle('on', open);
        var M = window.LLANO_MUSIC;
        if (open && M) {
          try {
            if (!M.channel || !M.channel()) M.play('steppe');
            else if (!M.playing || !M.playing()) M.toggle();
          } catch (e) { }
        }
      });
    }
    setInterval(function () {
      var mm = q('#btnMusicFold'), M = window.LLANO_MUSIC;
      if (!mm || !M) return;
      var on = false; try { on = M.playing(); } catch (e) { }
      mm.classList.toggle('on', on || document.body.classList.contains('lk-music-open'));
    }, 1200);

    /* ③ 서랍 크레딧 지갑 카드 → 크레딧 지갑 열기(기존 버튼 눌러서) */
    var wBtn = q('#railWallet');
    if (wBtn && !wBtn.__lk) {
      wBtn.__lk = 1;
      var goW = function () { var b = q('#btnCredit'); if (b) b.click(); };
      wBtn.addEventListener('click', goW);
      wBtn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goW(); } });
    }

    /* ④ 서랍 검색 — 툴·기능을 바로 찾습니다 */
    var rs = q('#railSearch');
    if (rs && !rs.__lk) {
      rs.__lk = 1;
      var rail = q('#rail');
      if (rail) Array.prototype.forEach.call(rail.querySelectorAll('.tool, .rail-link, .rail-biz button, .rail-mid .rail-link'), function (it) { it.setAttribute('data-rk', '1'); });
      rs.addEventListener('input', function () {
        var v = String(rs.value || '').trim().toLowerCase();
        var rl = q('#rail'); if (!rl) return;
        Array.prototype.forEach.call(rl.querySelectorAll('.rail-sec'), function (sec) {
          var items = sec.querySelectorAll('[data-rk]');
          var hit = 0;
          Array.prototype.forEach.call(items, function (it) {
            var hay = (it.textContent + ' ' + (it.getAttribute('title') || '') + ' ' + (it.getAttribute('data-tool') || '')).toLowerCase();
            var ok = !v || hay.indexOf(v) >= 0;
            it.classList.toggle('rk-hide', !ok);
            if (ok) hit++;
          });
          sec.classList.toggle('rk-hide', !!v && hit === 0);
        });
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

/* ══════════════════════════════════════════════════════════════════════════
   👆 2026-12-19 (v176-tapinput) — 라노 앱의 모든 입력창은 '눌렀을 때만' 열립니다
   · 진입 즉시 입력창이 열려 있거나 자동 포커스로 폰 키보드가 올라오던 곳을 전부 없앱니다.
   · 원리: 모든 글자 입력칸(input/textarea)은 처음에 접힌 상태로 두고, 그 자리에는 같은 모양의
           안내 자리(twin · data-tio-ph)만 보입니다. 사용자가 그 자리를 직접 누르면 그때 실제
           입력칸이 나타나며 포커스됩니다. (내용이 있거나 열어 둔 채로 두면 그대로 유지)
   · 예외: 이미 버튼(🔍 · 💬 채팅)으로만 열리는 곳 — [data-tapopen="off"] 안
           (통화 채팅 #callChatBar · 전화 걸기 검색 #cp2SearchWrap · 친구 찾기 .sns-fsearch · 키패드 .dp-show)
   · 다른 코드가 .focus() 를 불러도 자동으로 펼쳐진 뒤 포커스되도록 HTMLElement.focus 를 감쌉니다.
   · API: window.LLANO_TAPIN = { open, close, closeAll, scan, decorate, isOpen }
   ══════════════════════════════════════════════════════════════════════════ */
(function tapInputOpen() {
  'use strict';
  var SEL = 'input:not([type]),input[type="text"],input[type="search"],input[type="tel"],input[type="email"],input[type="url"],input[type="password"],input[type="number"],textarea';
  var SKIP_TYPE = { file: 1, checkbox: 1, radio: 1, hidden: 1, submit: 1, button: 1, reset: 1, image: 1, range: 1, color: 1, date: 1, time: 1, 'datetime-local': 1, month: 1, week: 1 };
  var HTMLEl = window.HTMLElement && window.HTMLElement.prototype;
  var origFocus = HTMLEl && HTMLEl.focus;

  function propDesc(el) {
    var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    try { return Object.getOwnPropertyDescriptor(proto, 'value'); } catch (e) { return null; }
  }
  function rawValue(el) {
    var d = propDesc(el);
    if (d && d.get) { try { return d.get.call(el); } catch (e) { } }
    return el.value;
  }
  function isOff(el) {
    try { return !!(el && el.closest && el.closest('[data-tapopen="off"]')); } catch (e) { return false; }
  }
  function editable(el) {
    if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return false;
    if (!el.parentNode) return false;
    if (el.hasAttribute('data-tio-ph')) return false;
    if (el.tagName === 'INPUT') {
      var ty = String(el.getAttribute('type') || 'text').toLowerCase();
      if (SKIP_TYPE[ty]) return false;
    }
    if (el.readOnly || el.disabled) return false;
    if (isOff(el)) return false;
    return true;
  }
  function labelOf(el) {
    return String(el.getAttribute('data-tio-label') || el.getAttribute('placeholder') || '').trim();
  }
  /* 접힌 자리(twin)에 보이는 새 버튼 문구 — 27개국 언어에서도 영어·한국어로 읽히게 사전에 등록 */
  try {
    if (window.LLANO18 && window.LLANO18.DICT) {
      var TD = window.LLANO18.DICT;
      var TLAB = {
        '✏️ 입력': '✏️ Type',
        '💬 채팅 입력': '💬 Type a message',
        '🔍 검색': '🔍 Search',
        '🔍 툴 · 기능 검색': '🔍 Search tools',
        '🔍 툴 검색': '🔍 Search tools',
        '🔍 장소·주소 검색': '🔍 Search place / address',
        '🔍 주소·장소 검색': '🔍 Search address / place',
        '🔍 노래·가수 검색': '🔍 Search song / artist',
        '☎ 번호 입력': '☎ Enter number'
      };
      Object.keys(TLAB).forEach(function (k) { if (!TD[k]) TD[k] = { ko: k, en: TLAB[k] }; });
    }
  } catch (eD) { }
  function syncTwin(el) {
    var t = el && el.__tio; if (!t) return;
    try {
      var v = String(rawValue(el) == null ? '' : rawValue(el));
      if (t.ph.value !== v) t.ph.value = v;
      var lab = labelOf(el);
      if (t.ph.getAttribute('placeholder')) t.ph.setAttribute('placeholder', '');
    } catch (e) { }
  }
  function hookValue(el) {
    var d = propDesc(el);
    if (!d || !d.get || !d.set) return;
    try {
      Object.defineProperty(el, 'value', {
        configurable: true,
        get: function () { return d.get.call(this); },
        set: function (v) { d.set.call(this, v); try { syncTwin(el); } catch (e) { } }
      });
    } catch (e) { }
  }
  function open(el, doFocus) {
    var t = el && el.__tio; if (!t) return;
    var changed = false;
    if (el.getAttribute('data-tio') !== 'open') {
      el.setAttribute('data-tio', 'open');
      t.ph.hidden = true;
      changed = true;
    }
    if (changed && el.tagName === 'TEXTAREA') {
      /* 접혀 있는 동안 높이를 재지 못해 0으로 잡힌 높이를 다시 계산하게 */
      try { el.style.height = ''; } catch (e0) { }
      try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e1) { }
    }
    if (doFocus) {
      try { origFocus.call(el, { preventScroll: true }); } catch (e2) { try { origFocus.call(el); } catch (e3) { } }
    }
  }
  function close(el) {
    var t = el && el.__tio; if (!t) return;
    if (el.getAttribute('data-tio') !== 'open') return;
    try { if (document.activeElement === el) el.blur(); } catch (e0) { }
    el.setAttribute('data-tio', 'closed');
    t.ph.hidden = false;
    try { if (el.style && el.style.height) t.ph.style.height = el.style.height; } catch (e1) { }
    syncTwin(el);
  }
  function closeAll() {
    try {
      var list = document.querySelectorAll('[data-tio="open"]');
      for (var i = 0; i < list.length; i++) close(list[i]);
    } catch (e) { }
  }
  function decorate(el) {
    if (!editable(el) || el.__tio) return false;
    var doc = el.ownerDocument || document;
    var isTA = el.tagName === 'TEXTAREA';
    var ph = doc.createElement(isTA ? 'textarea' : 'input');
    if (!isTA) {
      var ty = el.getAttribute('type');
      if (ty) ph.setAttribute('type', ty === 'password' ? 'text' : ty);
    } else if (el.getAttribute('rows')) ph.setAttribute('rows', el.getAttribute('rows'));
    var cls = (typeof el.className === 'string') ? el.className : '';
    ph.className = (cls ? cls + ' ' : '') + 'tio-ph';
    var st = el.getAttribute('style'); if (st) ph.setAttribute('style', st);
    ph.readOnly = true;
    ph.tabIndex = -1;
    ph.autocomplete = 'off';
    ph.setAttribute('spellcheck', 'false');
    ph.setAttribute('role', 'button');
    ph.setAttribute('data-tio-ph', '1');
    if (el.id) ph.setAttribute('data-tio-for', el.id);
    var lab = labelOf(el);
    ph.setAttribute('placeholder', '');   /* 2026-12-22 — 입력칸 안내문구 0건: 눌렀을 때 열리는 자리에도 글씨를 두지 않습니다 */
    var al = el.getAttribute('aria-label') || lab;
    if (al) ph.setAttribute('aria-label', al);
    try { el.parentNode.insertBefore(ph, el.nextSibling); } catch (eIns) { return false; }
    el.setAttribute('data-tio', 'closed');
    el.__tio = { ph: ph };
    hookValue(el);
    syncTwin(el);

    /* 누르면 그때만 열림 */
    ph.addEventListener('click', function (ev) { try { ev.preventDefault(); } catch (e) { } open(el, true); });
    ph.addEventListener('focus', function () { try { ph.blur(); } catch (e) { } open(el, true); });
    ph.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { try { ev.preventDefault(); } catch (e) { } open(el, true); } });

    el.addEventListener('input', function () { syncTwin(el); });
    el.addEventListener('blur', function () {
      setTimeout(function () {
        try {
          if (el.getAttribute('data-tio') !== 'open') return;
          if (document.activeElement === el) return;
          if (String(rawValue(el) || '').trim()) return;   /* 내용이 있으면 펼친 채로 유지 */
          close(el);
        } catch (e) { }
      }, 200);
    });
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !ev.isComposing) {
        if (!String(rawValue(el) || '').trim()) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) { } close(el); }
      }
    });
    return true;
  }
  function scan(root) {
    if (!root) return;
    try {
      if (root.nodeType === 1) {
        if (root.matches && root.matches(SEL)) decorate(root);
        var list = root.querySelectorAll ? root.querySelectorAll(SEL) : null;
        if (list) for (var i = 0; i < list.length; i++) decorate(list[i]);
      } else if (root.nodeType === 11 && root.querySelectorAll) {
        var fl = root.querySelectorAll(SEL);
        for (var j = 0; j < fl.length; j++) decorate(fl[j]);
      }
    } catch (e) { }
  }

  /* 다른 코드가 .focus() 를 불러도(예: 검색 아이콘을 직접 누른 경우) 실제 입력칸을 펼친 뒤 포커스 */
  try {
    if (HTMLEl && origFocus) {
      HTMLEl.focus = function () {
        try {
          if (this && this.__tio && this.getAttribute('data-tio') === 'closed') open(this, false);
        } catch (e) { }
        return origFocus.apply(this, arguments);
      };
    }
  } catch (eF) { }

  /* 나중에 만들어진 입력칸(모달·키패드·시트)도 자동으로 같은 규칙 적용 */
  try {
    if (window.MutationObserver) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type !== 'childList' || !m.addedNodes) continue;
          for (var j = 0; j < m.addedNodes.length; j++) {
            var n = m.addedNodes[j];
            if (n.nodeType === 1) scan(n);
          }
        }
      });
      mo.observe(document.documentElement || document.body, { childList: true, subtree: true });
    }
  } catch (eMO) { }

  /* 언어를 바꾸면 안내 자리(twin) 문구도 다시 맞춤 */
  try {
    if (window.LLANO18 && window.LLANO18.onChange) {
      window.LLANO18.onChange(function () {
        setTimeout(function () {
          try {
            var ls = document.querySelectorAll('[data-tio-ph]');
            for (var i = 0; i < ls.length; i++) {
              var fid = ls[i].getAttribute('data-tio-for'); if (!fid) continue;
              var el = document.getElementById(fid); if (el) syncTwin(el);
            }
          } catch (e) { }
        }, 60);
      });
    }
  } catch (eL) { }

  function boot() { try { scan(document.body); } catch (e) { } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.LLANO_TAPIN = {
    open: function (sel) { var e = (typeof sel === 'string') ? document.querySelector(sel) : sel; if (e) open(e, true); },
    close: function (sel) { var e = (typeof sel === 'string') ? document.querySelector(sel) : sel; if (e) close(e); },
    closeAll: closeAll,
    scan: scan, decorate: decorate,
    isOpen: function (el) { return !!(el && el.getAttribute && el.getAttribute('data-tio') === 'open'); },
    version: 'v176-tapinput'
  };
})();


/* ══════════════════════════════════════════════════════════════════════════
   📱 2026-12-22 (v187-snsfit) — 보이는 화면 높이 자동 맞춤 + 낮은 화면 압축
   · window.visualViewport.height 를 --vvh 로 계속 동기화 →
     .chat/.app 이 주소창·폰 키보드까지 포함한 '지금 보이는 높이'에 딱 맞습니다.
   · 높이 ≤ 560px 이면 html.vv-short (상단 바·소리 줄·모드 탭·SNS 상단 자동 압축).
   · 손가락 확대(scale > 1.05) 중에는 건드리지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function snsFitViewport() {
  'use strict';
  var root = document.documentElement;
  if (!root) return;
  var raf = 0;
  function apply() {
    raf = 0;
    try {
      var vv = window.visualViewport;
      if (vv && vv.scale && vv.scale > 1.05) return;
      var h = (vv && vv.height) ? vv.height : (window.innerHeight || 0);
      var w = (vv && vv.width) ? vv.width : (window.innerWidth || 0);
      if (!h || !w) return;
      root.style.setProperty('--vvh', Math.round(h) + 'px');
      root.style.setProperty('--vvw', Math.round(w) + 'px');
      root.classList.add('vv-js');
      root.classList.toggle('vv-short', h <= 560);
    } catch (e) { }
  }
  function kick() {
    if (raf) return;
    if (window.requestAnimationFrame) raf = requestAnimationFrame(apply);
    else { raf = 1; setTimeout(apply, 16); }
  }
  apply();
  try {
    window.addEventListener('resize', kick, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(apply, 60); setTimeout(apply, 420); });
    window.addEventListener('pageshow', apply);
    window.addEventListener('load', apply);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(apply, 60); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', kick, { passive: true });
      window.visualViewport.addEventListener('scroll', kick, { passive: true });
    }
  } catch (eW) { }
  window.LLANO_FIT = { apply: apply, version: 'v187-snsfit' };
})();

/* ══════════════════════════════════════════════════════════════════════════
   👋 2026-12-22 (v187-snsfit) — 첫 진입 반가움 인사 (라노 공식 마스코트)
   대표님 지시(#99637): "라노를 켰을 때 우리 로고(마스코트)가 깜빡거리면서 반가워하는
   인사가 팍 나오고 열렸으면 좋겠네, 피클처럼."
   · 앱을 켤 때(페이지 첫 로드 1회) 마스코트가 통통 튀며 "안녕하세요! 반가워요" 를
     팍 보여 주고 1초부터 0.26초에 걸쳐 부드럽게 사라집니다(약 1.26초에 끝).
   · 화면을 누르면(탭/클릭/키) 바로 스킵.
   ══════════════════════════════════════════════════════════════════════════ */
(function llanoHiGreet() {
  'use strict';
  var el = document.getElementById('llanoHi');
  if (!el) return;
  var msg = document.getElementById('llanoHiMsg');
  try {
    var lang = String((window.LLANO18 && window.LLANO18.lang) || document.documentElement.lang || navigator.language || 'ko').toLowerCase();
    if (msg && lang.indexOf('ko') !== 0) {
      var T = {
        en: 'Hello! Nice to meet you', ja: 'こんにちは！はじめまして', zh: '你好！很高兴见到你', 'zh-tw': '你好！很高興認識你',
        es: '¡Hola! Encantado de verte', pt: 'Olá! Prazer em ver você', fr: 'Bonjour ! Ravi de vous voir',
        de: 'Hallo! Schön, dich zu sehen', it: 'Ciao! Felice di vederti', nl: 'Hallo! Leuk je te zien',
        ru: 'Привет! Рады видеть тебя', pl: 'Cześć! Miło cię widzieć', tr: 'Merhaba! Seni görmek güzel',
        ar: 'مرحباً! يسعدني لقاؤك', hi: 'नमस्ते! आपसे मिलकर खुशी हुई', th: 'สวัสดี! ยินดีที่ได้พบ',
        vi: 'Xin chào! Rất vui được gặp bạn', id: 'Halo! Senang bertemu', ms: 'Hai! Gembira berjumpa',
        mn: 'Сайн уу! Танилцсандаа баяртай', kk: 'Сәлем! Танысқаныма қуаныштымын', km: 'សួស្តី! រីករាយដែលបានជួប',
        bn: 'হ্যালো! আপনার সাথে দেখা হওয়ায় আনন্দিত', ur: 'سلام! آپ سے مل کر خوشی ہوئی', uz: 'Salom! Siz bilan tanishganimdan xursandman',
        tl: 'Kumusta! Ikinagagalak kitang makita'
      };
      var full = lang.replace('_', '-');
      msg.textContent = T[full] || T[lang.slice(0, 2)] || T.en;
    }
  } catch (e0) { }
  var done = false;
  function detach() {
    try { el.removeEventListener('pointerdown', onTap, true); } catch (e1) { }
    try { el.removeEventListener('touchstart', onTap, true); } catch (e2) { }
    try { el.removeEventListener('click', onTap, true); } catch (e3) { }
    try { document.removeEventListener('keydown', onKey, true); } catch (e4) { }
  }
  function finish(skip) {
    if (done) return; done = true;
    detach();
    try { el.classList.add(skip ? 'lhi-off' : 'lhi-done'); } catch (e5) { }
    setTimeout(function () {
      try { el.hidden = true; el.style.display = 'none'; } catch (e6) { }
    }, skip ? 140 : 300);
  }
  function onTap(ev) {
    try { ev.preventDefault(); ev.stopPropagation(); } catch (e0) { }
    finish(true);
  }
  function onKey(ev) {
    if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') { finish(true); }
  }
  var reduce = false;
  try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e7) { }
  el.addEventListener('pointerdown', onTap, true);
  el.addEventListener('touchstart', onTap, { capture: true, passive: false });
  el.addEventListener('click', onTap, true);
  document.addEventListener('keydown', onKey, true);
  setTimeout(function () { finish(false); }, reduce ? 420 : 1000);
  window.LLANO_HI = { skip: function () { finish(true); }, version: 'v187-snsfit' };
})();
