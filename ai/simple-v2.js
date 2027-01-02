/* ══════════════════════════════════════════════════════════════════════════
   라노원 v197 · 「카톡급 심플 v2 · 단색톤」 셸 (simple-v2.js) — 2027-01-02
   · 정본: work/llanoone-pages/ai/simple-v2.js = work/llano-repo/ai/simple-v2.js
   · 비파괴: app.js / app.css 는 손대지 않고(0 바이트 변경), 그 위에 4탭 셸만 얹습니다.
       상단(에메랄드 원형 L + LLANO · 🔍 · ＋) · 하단 4탭(친구·대화·통화·더보기) ·
       검색 오버레이 · 더보기 4열 타일(기존 버튼/서랍 항목을 그대로 눌러 줌).
   · 기존 기능은 전부 기존 핸들러를 그대로 호출(.click())합니다 — 새 기능/가짜 토스트 없음.
   · 롤백: ai/index.html 의 simple-v2.css / simple-v2.js 두 줄만 빼면 100% 원래 화면.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var W = window, D = document;
  var BODY = D.body;
  if (!BODY || BODY.getAttribute('data-sv2')) return;
  BODY.setAttribute('data-sv2', '197');

  /* ───────────────────────── 공통 유틸 ───────────────────────── */
  function $(s, r) { try { return (r || D).querySelector(s); } catch (e) { return null; } }
  function $$(s, r) { try { return Array.prototype.slice.call((r || D).querySelectorAll(s)); } catch (e) { return []; } }
  function T(s) { try { return (W.LLANO18 && W.LLANO18.t) ? W.LLANO18.t(s) : s; } catch (e) { return s; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function click(el) {
    if (typeof el === 'string') el = $(el);
    if (!el) return false;
    try { el.click(); return true; } catch (e) { return false; }
  }
  function setClass(name, on) { try { BODY.classList.toggle(name, !!on); } catch (e) { } }

  /* ───────────────────────── 아이콘 (단색 선 아이콘 · 24px) ───────────────────────── */
  var I = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.6 16.6 21 21"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5 8 12l7 7"/>',
    chev: '<path d="M9 5.5 15.5 12 9 18.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 19c.6-3.2 3.1-5 6.2-5s5.6 1.8 6.2 5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.2"/><path d="M17.6 14.3c2 .5 3.3 2.2 3.7 4.7"/>',
    chat: '<path d="M5 4.5h14a1.8 1.8 0 0 1 1.8 1.8v8.2a1.8 1.8 0 0 1-1.8 1.8h-8.4L6 20v-3.7h-1A1.8 1.8 0 0 1 3.2 14.5V6.3A1.8 1.8 0 0 1 5 4.5z"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    grid: '<rect x="3.8" y="3.8" width="7" height="7" rx="2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2"/>',
    video: '<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.2 21.5 6.8v10.4l-6-3.4"/>',
    dialpad: '<g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="1.7"/><circle cx="12" cy="6" r="1.7"/><circle cx="18" cy="6" r="1.7"/><circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/><circle cx="12" cy="18" r="1.7"/></g>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    contacts: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="2.6"/><path d="M7.5 17.5c.8-2 2.5-3 4.5-3s3.7 1 4.5 3"/>',
    chatimport: '<path d="M5 4.5h14a1.8 1.8 0 0 1 1.8 1.8v8.2a1.8 1.8 0 0 1-1.8 1.8h-8.4L6 20v-3.7h-1A1.8 1.8 0 0 1 3.2 14.5V6.3A1.8 1.8 0 0 1 5 4.5z"/><path d="M12 8v5M9.8 11 12 13.2 14.2 11"/>',
    pass: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 14.8h4"/>',
    coupon: '<path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.2a2.8 2.8 0 0 0 0 5.6V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.2a2.8 2.8 0 0 0 0-5.6z"/><path d="M14.5 5v2M14.5 11v2M14.5 17v2"/>',
    briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"/><path d="M3 12.5h18"/>',
    building: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 20.5v-4h4v4"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="6" rx="2"/><rect x="17" y="13" width="4" height="6" rx="2"/><path d="M20 19a3 3 0 0 1-3 3h-3"/>',
    bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2.2-.8 2.2-1.8 0-1.5-1-1.9-1-3 0-1 .8-1.7 1.8-1.7h2.2a3.3 3.3 0 0 0 3.3-3.3c0-4-3.8-7.2-8.5-7.2z"/><circle cx="8.3" cy="10.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.8" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.8" cy="10.2" r="1.2" fill="currentColor" stroke="none"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.6" ry="8.5"/><path d="M3.5 12h17"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1-3.8 3.7-5.8 7-5.8s6 2 7 5.8"/>',
    history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
    invite: '<circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="5.5" r="2.4"/><circle cx="17.5" cy="18.5" r="2.4"/><path d="M8.1 10.8 15.4 6.6M8.1 13.2l7.3 4.2"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'
  };
  function ic(name, extra) {
    return '<svg class="sv2-ic' + (extra ? ' ' + extra : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (I[name] || '') + '</svg>';
  }
  /* 에메랄드 원형 L 마크 (v2 시안 그대로 — #065F46 단색) */
  var LOGO = '<svg class="sv2-logosvg" viewBox="0 0 40 40" aria-hidden="true">' +
    '<circle cx="20" cy="20" r="20" fill="#065F46"/>' +
    '<path d="M14.5 10.5V27.5H26" fill="none" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="26" cy="13" r="2.3" fill="#FFFFFF"/></svg>';

  /* ───────────────────────── 더보기 타일 목록 ───────────────────────── */
  var TILES = [
    { k: 'music', lb: '라디오·음악', i: 'music' },
    { k: 'contacts', lb: '연락처 가져오기', i: 'contacts' },
    { k: 'chatimport', lb: '대화 가져오기', i: 'chatimport' },
    { k: 'pass', lb: '라노 패스', i: 'pass' },
    { k: 'coupon', lb: '쿠폰 지갑', i: 'coupon' },
    { k: 'jobs', lb: 'AI 일자리', i: 'briefcase' },
    { k: 'b2b', lb: '단체 분양', i: 'building' },
    { k: 'cs', lb: 'AI CS', i: 'headset' },
    { k: 'memory', lb: '기억한 것', i: 'bookmark' },
    { k: 'theme', lb: '테마·바탕색', i: 'palette' },
    { k: 'lang', lb: '언어 27개국', i: 'globe' },
    { k: 'install', lb: '앱 설치', i: 'download' },
    { k: 'profile', lb: '내 정보', i: 'user' },
    { k: 'history', lb: '기록 관리', i: 'history' },
    { k: 'invite', lb: '초대하기', i: 'invite' },
    { k: 'sound', lb: '알림·소리', i: 'bell' },
    { k: 'customize', lb: '툴 맞춤', i: 'sliders' },
    { k: 'talk', lb: '라노 톡', i: 'chat' },
    { k: 'meet', lb: '통역 회의', i: 'video' },
    { k: 'searchplus', lb: '통합검색+', i: 'search' }
  ];

  /* ───────────────────────── 1. 상단바 ───────────────────────── */
  function buildTopbar() {
    var tb = $('.topbar');
    if (!tb) return;
    var brand = D.createElement('div');
    brand.className = 'sv2-brand';
    brand.innerHTML = LOGO + '<b>LLANO</b>';
    tb.insertBefore(brand, tb.firstChild);

    var aiHead = D.createElement('div');
    aiHead.className = 'sv2-aihead';
    aiHead.id = 'sv2AiHead';
    aiHead.innerHTML =
      '<button type="button" class="sv2-ibtn" id="sv2AiBack" aria-label="' + esc(T('뒤로')) + '">' + ic('back') + '</button>' +
      LOGO.replace('sv2-logosvg', 'sv2-logosvg sv2-ailogo') +
      '<span class="sv2-ainame">' + esc(T('AI 비서')) + '</span>' +
      '<span class="sv2-aibadge">AI</span>';
    tb.appendChild(aiHead);

    /* 검색 바 (상단바 위에 겹쳐 열림) */
    var sb = D.createElement('div');
    sb.className = 'sv2-searchbar';
    sb.id = 'sv2Searchbar';
    sb.innerHTML =
      '<button type="button" class="sv2-ibtn" id="sv2SearchBack" aria-label="' + esc(T('검색 닫기')) + '">' + ic('back') + '</button>' +
      '<div class="sv2-searchfield" data-tapopen="off">' +
        ic('search') +
        '<input id="sv2Q" type="text" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="' + esc(T('검색')) + '">' +
      '</div>' +
      '<button type="button" class="sv2-textbtn" id="sv2SearchCancel">' + esc(T('취소')) + '</button>';
    tb.appendChild(sb);

    /* ＋ 버튼은 기존 [친구 추가] 버튼(#btnTopAddFr)을 그대로 씀 — 아이콘만 ＋ 로 */
    var add = $('#btnTopAddFr');
    if (add) {
      add.innerHTML = ic('plus');
      add.setAttribute('title', T('친구 추가'));
      add.setAttribute('aria-label', T('친구 추가'));
    }
    var sr = $('#btnTopSearch');
    if (sr) { sr.setAttribute('title', T('검색')); sr.setAttribute('aria-label', T('검색')); }
  }

  /* ───────────────────────── 2. 검색 오버레이 ───────────────────────── */
  var RKEY = 'llano.sv2.recent.v1';
  function getRecent() {
    try { var a = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 5) : []; }
    catch (e) { return []; }
  }
  function pushRecent(q) {
    q = String(q || '').trim(); if (!q) return;
    var a = getRecent().filter(function (x) { return x !== q; });
    a.unshift(q);
    try { localStorage.setItem(RKEY, JSON.stringify(a.slice(0, 5))); } catch (e) { }
  }
  function buildSearch() {
    var chat = $('.chat');
    if (!chat) return;
    var p = D.createElement('div');
    p.className = 'sv2-searchpanel';
    p.id = 'sv2SearchPanel';
    p.setAttribute('aria-hidden', 'true');
    p.innerHTML = '<div id="sv2SearchRecent"></div><div id="sv2SearchResults" hidden></div>';
    chat.appendChild(p);
  }
  function openSearch() {
    BODY.classList.add('sv2-search-open');
    var q = $('#sv2Q');
    if (q) { q.value = ''; setTimeout(function () { try { q.focus(); } catch (e) { } }, 40); }
    renderSearch('');
  }
  function closeSearch() {
    if (!BODY.classList.contains('sv2-search-open')) return;
    BODY.classList.remove('sv2-search-open');
    var q = $('#sv2Q'); if (q) q.value = '';
  }
  function renderSearch(qRaw) {
    var rec = $('#sv2SearchRecent'), res = $('#sv2SearchResults');
    if (!rec || !res) return;
    var q = String(qRaw || '').trim();
    if (!q) {
      res.hidden = true; res.innerHTML = '';
      rec.hidden = false;
      var list = getRecent(), html = '';
      if (list.length) {
        html += '<div class="sv2-slabel">' + esc(T('최근 검색')) + '</div>';
        list.forEach(function (t) {
          html += '<button type="button" class="sv2-srow" data-recent="' + esc(t) + '">' + ic('clock') + '<span class="sv2-sname">' + esc(t) + '</span></button>';
        });
      } else {
        html += '<div class="sv2-slabel">' + esc(T('바로 가기')) + '</div>';
        html += '<button type="button" class="sv2-srow" data-act="ai">' + ic('chat') + '<span class="sv2-sname">' + esc(T('AI 비서')) + '</span></button>';
        html += '<button type="button" class="sv2-srow" data-act="friends">' + ic('users') + '<span class="sv2-sname">' + esc(T('친구')) + '</span></button>';
        html += '<button type="button" class="sv2-srow" data-act="calls">' + ic('phone') + '<span class="sv2-sname">' + esc(T('통화 기록')) + '</span></button>';
      }
      rec.innerHTML = html;
      return;
    }
    rec.hidden = true; rec.innerHTML = '';
    res.hidden = false;

    var ql = q.toLowerCase(), qd = q.replace(/[^0-9]/g, '');
    var rows = [];
    if (('ai 비서').indexOf(ql) >= 0 || ('라노 ai').indexOf(ql) >= 0 || ql === 'ai') {
      rows.push({ k: 'ai', key: '', name: T('AI 비서'), sub: 'AI', av: '' });
    }
    $$('#snsFriendList .fl-row[data-fid]').forEach(function (r) {
      var nm = ((r.querySelector('.fl-txt b') || {}).textContent || '').trim();
      var ph = ((r.querySelector('.fl-txt em') || {}).textContent || '').trim();
      var hit = nm.toLowerCase().indexOf(ql) >= 0 || (qd && ph.replace(/[^0-9]/g, '').indexOf(qd) >= 0);
      if (hit) rows.push({ k: 'friend', key: r.getAttribute('data-fid') || '', name: nm, sub: ph || T('친구'), av: nm.slice(0, 1) });
    });
    $$('#snsRoomList .sns-room-row').forEach(function (r, i) {
      var nm = ((r.querySelector('.rr-txt b') || {}).textContent || '').trim();
      var pv = ((r.querySelector('.rr-txt i') || {}).textContent || '').trim();
      if (nm.toLowerCase().indexOf(ql) >= 0) rows.push({ k: 'room', key: String(i), name: nm, sub: pv || T('대화방'), av: nm.slice(0, 1) });
    });
    try {
      var cl = (W.LLANO_CALL_LOG && W.LLANO_CALL_LOG.list) ? W.LLANO_CALL_LOG.list() : [];
      (cl || []).forEach(function (c, i) {
        var nm = String((c && c.name) || '').trim();
        if (!nm) return;
        var ph = String((c && (c.phone || c.phoneText)) || '').replace(/[^0-9]/g, '');
        var hit = nm.toLowerCase().indexOf(ql) >= 0 || (qd && ph.indexOf(qd) >= 0);
        if (hit) rows.push({ k: 'call', key: String(i), name: nm, sub: T('통화 기록'), av: nm.slice(0, 1) });
      });
    } catch (e) { }

    var h = '<div class="sv2-slabel">' + esc(T('검색 결과')) + ' ' + rows.length + '</div>';
    if (!rows.length) h += '<div class="sv2-sempty">' + esc(T('찾는 결과가 없습니다')) + '</div>';
    rows.slice(0, 30).forEach(function (x) {
      h += '<button type="button" class="sv2-srow" data-kind="' + x.k + '" data-key="' + esc(x.key) + '" data-name="' + esc(x.name) + '">' +
        (x.k === 'ai' ? '<span class="sv2-slogo">' + LOGO + '</span>' : '<span class="sv2-sav">' + esc(x.av) + '</span>') +
        '<span class="sv2-sname">' + esc(x.name) + '</span><span class="sv2-ssub">' + esc(x.sub) + '</span></button>';
    });
    res.innerHTML = h;
  }
  function wireSearch() {
    var q = $('#sv2Q'), rec = $('#sv2SearchRecent'), res = $('#sv2SearchResults');
    if (q) {
      q.addEventListener('input', function () { renderSearch(q.value); });
      q.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); closeSearch(); }
        if (e.key === 'Enter' && !e.isComposing) {
          var v = String(q.value || '').trim(); if (v) { pushRecent(v); renderSearch(v); }
        }
      });
    }
    var back = $('#sv2SearchBack'), cancel = $('#sv2SearchCancel');
    if (back) back.addEventListener('click', closeSearch);
    if (cancel) cancel.addEventListener('click', closeSearch);
    if (rec) rec.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sv2-srow') : null;
      if (!b) return;
      var r = b.getAttribute('data-recent');
      if (r != null) { if (q) { q.value = r; renderSearch(r); try { q.focus(); } catch (e0) { } } return; }
      var a = b.getAttribute('data-act');
      if (a === 'ai') { closeSearch(); click('#modeTabs [data-mode="ai"]'); }
      else if (a === 'friends') { goTab('friends'); }
      else if (a === 'calls') { goTab('calls'); }
    });
    if (res) res.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sv2-srow') : null;
      if (!b) return;
      var k = b.getAttribute('data-kind'), key = b.getAttribute('data-key') || '', nm = b.getAttribute('data-name') || '';
      if (k === 'ai') { pushRecent('AI 비서'); closeSearch(); click('#modeTabs [data-mode="ai"]'); return; }
      if (k === 'call') { pushRecent(nm); closeSearch(); goTab('calls'); return; }
      if (k === 'friend') {
        pushRecent(nm); closeSearch(); goTab('friends');
        var sel = '#snsFriendList .fl-row[data-fid="' + esc(key) + '"] .fl-who';
        var who = null; try { who = D.querySelector(sel); } catch (e1) { who = null; }
        if (who) click(who);
        return;
      }
      if (k === 'room') {
        pushRecent(nm); closeSearch(); goTab('chats');
        var rows = $$('#snsRoomList .sns-room-row');
        var row = rows[+key];
        if (row) click(row);
      }
    });
  }

  /* ───────────────────────── 3. 더보기 뷰 + 타일 ───────────────────────── */
  var tileAction = {};
  function buildMore() {
    var chat = $('.chat');
    if (!chat) return;
    var sec = D.createElement('section');
    sec.className = 'sv2-more';
    sec.id = 'sv2More';
    sec.hidden = true;
    sec.setAttribute('aria-label', T('더보기'));
    var html = '<div class="sv2-grid" id="sv2Grid">';
    TILES.forEach(function (t) {
      html += '<button type="button" class="sv2-tile" data-tile="' + t.k + '">' +
        '<span class="sv2-tileic">' + ic(t.i) + '</span>' +
        '<span class="sv2-tilelb">' + esc(T(t.lb)) + '</span></button>';
    });
    html += '</div>';
    sec.innerHTML = html;
    chat.appendChild(sec);
    sec.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sv2-tile') : null;
      if (!b) return;
      var fn = tileAction[b.getAttribute('data-tile')];
      if (fn) { try { fn(); } catch (err) { } }
    });
  }
  /* LlanoTransfer 「한 번에 가져오기」 대화상자 열기 — 기존 레일 버튼을 그대로 누름 */
  function transferOpen() {
    var btn = $('#snsPaneFriends .lmrail .lmrow') || $('#snsPaneRooms .lmrail .lmrow') || $('.lmrail .lmrow');
    if (!btn) {
      /* 선택 모드 등으로 레일이 없으면 선택 해제 후 다시 렌더 */
      click('#flSelCancel'); click('#rmSelCancel');
      try { if (W.LLANO_SNS_TAB) W.LLANO_SNS_TAB('friends'); } catch (e) { }
      btn = $('#snsPaneFriends .lmrail .lmrow') || $('.lmrail .lmrow');
    }
    if (btn) click(btn);
  }
  function openSoundSheet() { var s = $('#sv2SheetSound'); if (s) s.hidden = false; }
  function openLangSheet() {
    var s = $('#sv2SheetLang'), bar = $('#langBar');
    if (!s) return;
    if (bar) bar.hidden = false;
    s.hidden = false;
  }
  function wireMoreActions() {
    tileAction = {
      music: function () {
        if (W.LLANO_MUSIC && typeof W.LLANO_MUSIC.open === 'function') { W.LLANO_MUSIC.open(); return; }
        click('#btnMusicRail');
      },
      contacts: function () {
        var tb = $('#flToolbar'), b = $('#snsListContactsBtn');
        if (tb && !tb.hidden && b && !b.hidden) { click(b); return; }
        transferOpen();
      },
      chatimport: transferOpen,
      pass: function () { click('#btnPass'); },
      coupon: function () { click('#btnCredit'); },
      jobs: function () { click('#btnJobs'); },
      b2b: function () { click('#btnB2b'); },
      cs: function () { click('#btnCs'); },
      memory: function () { click('#btnMemo'); },
      theme: function () { click('#btnTheme'); },
      lang: openLangSheet,
      install: function () { click('#btnInstall2'); },
      profile: function () { click('#btnProfile'); },
      history: function () { click('#btnClearChat'); },
      invite: function () { click('#snsInviteBtn'); },
      sound: openSoundSheet,
      customize: function () { click('#btnCustomize'); },
      talk: function () { location.href = '/talk/'; },
      meet: function () { location.href = '/meet/'; },
      searchplus: function () { location.href = '/search/'; }
    };
  }

  /* ───────────────────────── 4. 하단 4탭 바 ───────────────────────── */
  var TABS = [
    { k: 'friends', lb: '친구', i: 'users' },
    { k: 'chats', lb: '대화', i: 'chat' },
    { k: 'calls', lb: '통화', i: 'phone' },
    { k: 'more', lb: '더보기', i: 'grid' }
  ];
  var curTab = 'friends';
  function buildTabbar() {
    var chat = $('.chat');
    if (!chat) return;
    var nav = D.createElement('nav');
    nav.className = 'sv2-tabbar';
    nav.id = 'sv2Tabbar';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', T('하단 메뉴'));
    var h = '';
    TABS.forEach(function (t) {
      h += '<button type="button" class="sv2-tab' + (t.k === 'friends' ? ' active' : '') + '" role="tab" data-tab="' + t.k + '" aria-selected="' + (t.k === 'friends' ? 'true' : 'false') + '">' +
        ic(t.i) + '<span>' + esc(T(t.lb)) + '</span></button>';
    });
    nav.innerHTML = h;
    chat.appendChild(nav);
    nav.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sv2-tab') : null;
      if (!b) return;
      goTab(b.getAttribute('data-tab'));
    });
  }
  function setActive(tab) {
    $$('#sv2Tabbar .sv2-tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function goTab(tab) {
    closeSearch();
    if (tab === 'more') {
      curTab = 'more';
      setActive('more');
      BODY.classList.add('sv2-tab-more');
      var m = $('#sv2More'); if (m) m.hidden = false;
      return;
    }
    BODY.classList.remove('sv2-tab-more');
    var m2 = $('#sv2More'); if (m2) m2.hidden = true;
    var map = { friends: 'friends', chats: 'rooms', calls: 'calllog' };
    curTab = tab;
    setActive(tab);
    if (typeof W.LLANO_SNS_TAB === 'function') { try { W.LLANO_SNS_TAB(map[tab]); } catch (e) { } }
    else {
      click('#modeTabs [data-mode="sns"]');
      click('#snsQGrid [data-sq="' + map[tab] + '"]');
    }
  }
  function wireTabs() {
    var back = $('#sv2AiBack');
    if (back) back.addEventListener('click', function () { goTab('chats'); });
    var at = $('#sv2AiTalkBtn');
    if (at) at.addEventListener('click', function () {
      BODY.classList.add('sv2-ai-compose');
      var inp = $('#input');
      if (inp) { try { inp.focus(); } catch (e) { } }
    });
    var st = $('#sv2SnsTalkBtn');
    if (st) st.addEventListener('click', function () {
      BODY.classList.add('sv2-sns-compose');
      var si = $('#snsInput');
      if (si) { try { si.focus(); } catch (e) { } }
    });
  }

  /* ───────────────────────── 5. AI 방 · SNS 방 (대화하기 막대) ───────────────────────── */
  function ensureAiTalk() {
    var chat = $('.chat'); if (!chat) return;
    var wrap = D.createElement('div');
    wrap.className = 'sv2-aitalk';
    wrap.id = 'sv2AiTalk';
    wrap.innerHTML = '<button type="button" class="sv2-talkbtn" id="sv2AiTalkBtn">' + esc(T('대화하기')) + '</button>';
    chat.appendChild(wrap);
  }
  function ensureSnsTalk() {
    var pane = $('#snsPaneChat'); if (!pane) return;
    var form = $('#snsForm');
    var wrap = D.createElement('div');
    wrap.className = 'sv2-snstalk';
    wrap.id = 'sv2SnsTalk';
    wrap.innerHTML = '<button type="button" class="sv2-talkbtn" id="sv2SnsTalkBtn">' + esc(T('대화하기')) + '</button>';
    if (form && form.parentNode === pane) pane.insertBefore(wrap, form); else pane.appendChild(wrap);
    /* 대화방 머리 버튼 4종(번역·초대·전화·화상) — 글씨 대신 이모지 아이콘 원형으로 */
    var acts = pane.querySelector('.sns-room-acts');
    if (acts) acts.addEventListener('click', function () { setTimeout(decorateActs, 0); });
  }
  /* 대화방 머리 버튼 — 앱이 글자를 바꿔도(번역 ON/OFF) 단색 아이콘은 그대로 유지 */
  function decorateActs() {
    var map = { snsTransBtn: ['globe', '🌐'], snsInviteBtn: ['link', '🔗'], snsVoiceBtn: ['phone', '📞'], snsCallBtn: ['video', '📹'] };
    Object.keys(map).forEach(function (id) {
      var b = $('#' + id); if (!b) return;
      if (b.querySelector('.sv2-actemo')) return;
      var cur = String(b.textContent || '').trim();
      if (cur) { b.setAttribute('title', cur); b.setAttribute('aria-label', cur); }
      b.innerHTML = '<span class="sv2-actemo" aria-hidden="true">' + ic(map[id][0]) + '</span>';
    });
  }
  function ensureAiCard() {
    var pane = $('#snsPaneRooms'); if (!pane || $('#sv2AiCard')) return;
    var b = D.createElement('button');
    b.type = 'button'; b.className = 'sv2-aicard'; b.id = 'sv2AiCard';
    b.setAttribute('aria-label', T('AI 비서') + ' — ' + T('대화 열기'));
    b.innerHTML = LOGO.replace('sv2-logosvg', 'sv2-logosvg sv2-aicard-logo') +
      '<span class="sv2-aicard-t"><span class="sv2-aicard-n">' + esc(T('AI 비서')) + '</span><span class="sv2-aicard-b">AI</span></span>' +
      ic('chev', 'sv2-chev');
    pane.insertBefore(b, pane.firstChild);
    b.addEventListener('click', function () { click('#modeTabs [data-mode="ai"]'); });
  }
  function ensureCallActs() {
    var pane = $('#snsPaneCallLog'); if (!pane || $('#sv2CallActs')) return;
    var wrap = D.createElement('div');
    wrap.className = 'sv2-callacts'; wrap.id = 'sv2CallActs';
    wrap.innerHTML =
      '<button type="button" class="sv2-callact sv2-pri" data-callact="voice"><span class="sv2-caic">' + ic('phone') + '</span><span class="sv2-calb">' + esc(T('음성 통화')) + '</span></button>' +
      '<button type="button" class="sv2-callact" data-callact="video"><span class="sv2-caic">' + ic('video') + '</span><span class="sv2-calb">' + esc(T('화상·동시통역')) + '</span></button>' +
      '<button type="button" class="sv2-callact" data-callact="dial"><span class="sv2-caic">' + ic('dialpad') + '</span><span class="sv2-calb">' + esc(T('번호 걸기')) + '</span></button>';
    pane.insertBefore(wrap, pane.firstChild);
    wrap.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.sv2-callact') : null;
      if (!b) return;
      var k = b.getAttribute('data-callact');
      if (k === 'voice') { if (!click('#btnTopVoice2')) click('#btnTopVoice'); }
      else if (k === 'video') { if (!click('#btnTopCall2')) click('#btnTopCall'); }
      else if (k === 'dial') { if (!click('#btnDialPad')) click('#snsQGrid [data-sq="dial"]'); }
    });
  }

  /* ───────────────────────── 6. 시트 2종 (알림·소리 / 언어 27개국) ───────────────────────── */
  function buildSheet(id, title) {
    var sh = D.createElement('div');
    sh.className = 'sheet sv2-sheet'; sh.id = id; sh.hidden = true;
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', title);
    sh.innerHTML = '<div class="sheet-card sv2-card">' +
      '<div class="sv2-shead"><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="sv2-ibtn sv2-sx" aria-label="' + esc(T('닫기')) + '">' + ic('close2') + '</button></div>' +
      '<div class="sv2-sbody"></div></div>';
    D.body.appendChild(sh);
    sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
    var x = sh.querySelector('.sv2-sx');
    if (x) x.addEventListener('click', function () { sh.hidden = true; });
    return sh;
  }
  function buildSheets() {
    /* 글자 그대로의 닫기 아이콘 */
    I.close2 = '<path d="M6 6l12 12M18 6 6 18"/>';
    var sh1 = buildSheet('sv2SheetSound', T('알림·소리'));
    var sb = $('#sndBar');
    if (sb) sh1.querySelector('.sv2-sbody').appendChild(sb);

    var sh2 = buildSheet('sv2SheetLang', T('언어 27개국'));
    var lb = $('#langBar');
    if (lb) {
      sh2.querySelector('.sv2-sbody').appendChild(lb);
      lb.hidden = false;
      lb.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button') : null;
        if (b) setTimeout(function () { sh2.hidden = true; }, 60);
      });
    }
    if (sh1) sh1.addEventListener('click', function (e) { if (e.target === sh1) sh1.hidden = true; });
  }

  /* ───────────────────────── 7. 상태 동기화 (앱 내부 화면 전환 감시) ───────────────────────── */
  function syncState() {
    var th = $('#thread'), sv = $('#snsView'), cv = $('#callView');
    var ai = !!th && !th.hidden;
    var sns = !!sv && !sv.hidden;
    var pc = $('#snsPaneChat');
    var inRoom = sns && !!pc && !pc.hidden;
    setClass('sv2-ai-view', ai);
    setClass('sv2-room', inRoom);
    if (inRoom) { try { decorateActs(); } catch (eAct) { } }
    if (!inRoom) BODY.classList.remove('sv2-sns-compose');
    if (!ai) BODY.classList.remove('sv2-ai-compose');
    if (ai) {
      BODY.classList.remove('sv2-tab-more');
      var m = $('#sv2More'); if (m) m.hidden = true;
      curTab = 'chats'; setActive('chats');
    } else if (sns && !inRoom) {
      var pf = $('#snsPaneFriends'), pr = $('#snsPaneRooms'), pl = $('#snsPaneCallLog');
      var pane = (pf && !pf.hidden) ? 'friends' : (pr && !pr.hidden) ? 'chats' : (pl && !pl.hidden) ? 'calls' : curTab;
      if (!BODY.classList.contains('sv2-tab-more') && pane !== curTab) { curTab = pane; setActive(pane); }
    } else if (cv && !cv.hidden) {
      BODY.classList.remove('sv2-tab-more');
    }
  }
  function watch() {
    var mo = new MutationObserver(function () { syncState(); });
    ['#thread', '#snsView', '#callView', '#snsPaneChat', '#snsPaneFriends', '#snsPaneRooms', '#snsPaneCallLog'].forEach(function (s) {
      var el = $(s); if (el) { try { mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'class'] }); } catch (e) { } }
    });
    /* 다른 방으로 갈아탈 때만(= 방 제목이 실제로 바뀔 때) 입력칸을 [대화하기] 접힘 상태로 되돌립니다.
       renderSns 가 같은 제목을 다시 써도(폴링) 반응하지 않도록 글자 비교 */
    var rt = $('#snsRoomTitle'), lastTitle = rt ? String(rt.textContent || '') : '';
    if (rt) {
      try {
        new MutationObserver(function () {
          var now = String(rt.textContent || '');
          if (now === lastTitle) return;
          lastTitle = now;
          BODY.classList.remove('sv2-sns-compose');
          decorateActs();
        }).observe(rt, { childList: true, characterData: true, subtree: true });
      } catch (e2) { }
    }
    syncState();
  }

  /* ───────────────────────── 8. 기존 화면 덮어쓰기 방지용 정리 ───────────────────────── */
  function clearLegacy() {
    /* 상단 띠(라노 톡 · 통역 회의 · 통합검색+) — 더보기 타일로 이동했으므로 숨김 */
    $$('.chat > div').forEach(function (d) {
      if (d.querySelector && d.querySelector('a[href="/talk/"]')) d.classList.add('sv2-legacylink');
    });
    /* 통화 기록 머리글 — 시안대로 「최근 통화」 */
    var ch = $('.cl-head b');
    if (ch) ch.textContent = T('최근 통화');
    /* 입력칸 placeholder 속성 전부 비움 (이미 빈칸이지만 혹시 남은 것까지) */
    $$('input[placeholder], textarea[placeholder]').forEach(function (el) {
      if (el.getAttribute('placeholder')) { try { el.setAttribute('placeholder', ''); } catch (e) { } }
    });
  }

  /* ───────────────────────── 9. 상단 🔍 가로채기 (기존 AI 검색 핸들러 대신 검색 오버레이) ───────────────────────── */
  function hijackTopSearch() {
    D.addEventListener('click', function (e) {
      var t = e.target;
      var b = t && t.closest ? t.closest('#btnTopSearch') : null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (BODY.classList.contains('sv2-search-open')) closeSearch(); else openSearch();
    }, true);
  }

  /* ───────────────────────── init ───────────────────────── */
  function init() {
    if (BODY.classList.contains('sv2-ready')) return;
    BODY.classList.add('sv2');
    buildTopbar();
    buildSearch();
    buildMore();
    ensureAiTalk();
    ensureSnsTalk();
    ensureAiCard();
    ensureCallActs();
    buildSheetIconsFix();
    buildSheets();
    buildTabbar();
    clearLegacy();
    hijackTopSearch();
    wireSearch();
    wireMoreActions();
    wireTabs();
    watch();
    /* 첫 화면 = 친구 탭 (v2 시안) */
    try { goTab('friends'); } catch (e) { }
    BODY.classList.add('sv2-ready');
  }
  function buildSheetIconsFix() { I.close2 = '<path d="M6 6l12 12M18 6 6 18"/>'; }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init);
  else init();
})();
