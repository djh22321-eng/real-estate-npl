/* ══════════════════════════════════════════════════════════════════════════
 * 🤖 라노 자체 AI 비서실 — 피클형 대화 · 영구 교육 · 부서 지휘 (2026-12-13)
 *   · 화면(ceo/index.html)은 이 파일을 불러오기만 합니다. 관제실 다른 스크립트와
 *     충돌하지 않도록 .lpk 안에서만 동작하고, 전역은 window.LLANO_PICKLE 하나뿐입니다.
 *   · 대화·교육 저장은 전부 서버(llano-api)가 합니다 — 브라우저에는 남기지 않습니다.
 *       GET  /ceo/pickle-brain   POST /ceo/pickle-learn   POST /ceo/pickle-chat
 * ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.LLANO_PICKLE) return;
  var API = 'https://llano-api.djh22321.workers.dev';
  var PINKEY = 'ceo.pin.v1';
  var TOKKEY = 'ceo.tok.v1';
  var CAT_ORDER = ['core', 'rule', 'ops', 'sales', 'market', 'saju', 'promo', 'invest'];
  var CHIPS = [
    { t: '오늘 3사 현황 브리핑', q: '오늘 3사 매출·주문·예약 현황을 브리핑해 줘.' },
    { t: '이번 달 수익', q: '이번 달 순수익과 목표 대비 어디까지 왔는지 알려 줘.' },
    { t: '오늘 할 일 3가지', q: '오늘 대표님이 먼저 할 일 3가지를 순서대로 정해 줘.' },
    { t: '홍보 문구 3개', q: '라노 그룹 4개 사업 홍보 문구를 채널별로 3개 써 줘.' },
    { t: '부동산 사업부 열기', q: '부동산 사업부 사무실 열어 줘' },
    { t: '📲 어플 다운로드', install: true },
    { t: '🧠 교육함', brain: true },
    { t: '✏️ 가르치기', teach: true }
  ];

  var S = { open: false, loaded: false, brain: null, count: 0, busy: false, brainOpen: false, greeted: false };

  /* ── 인증 ─────────────────────────────────────────────── */
  function pinGet() { try { return String(sessionStorage.getItem(PINKEY) || ''); } catch (e) { return ''; } }
  function pinSet(v) { try { sessionStorage.setItem(PINKEY, String(v || '')); } catch (e) { /* 무시 */ } }
  function tokGet() {
    try {
      var j = JSON.parse(sessionStorage.getItem(TOKKEY) || 'null');
      if (j && j.t && (!j.until || Date.parse(j.until) > Date.now())) return String(j.t);
    } catch (e) { /* 무시 */ }
    return '';
  }
  function authHeaders() {
    var h = { 'Content-Type': 'application/json' };
    var p = pinGet(); if (p) h['X-Admin-Pin'] = p;
    var t = tokGet(); if (t) h['X-Admin-Token'] = t;
    return h;
  }
  function api(path, opt) {
    opt = opt || {};
    var ctl = null, timer = 0;
    try { ctl = new AbortController(); timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 70000); } catch (e) { ctl = null; }
    return fetch(API + path, {
      method: opt.method || 'GET',
      headers: authHeaders(),
      body: opt.body ? JSON.stringify(opt.body) : undefined,
      cache: 'no-store',
      credentials: 'omit',
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || !d || d.ok !== true) {
          var e = new Error((d && (d.message || d.error)) || ('실패(' + r.status + ')'));
          e.status = r.status; e.code = d && d.error;
          throw e;
        }
        return d;
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  /* ── 유틸 ─────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nfmt(n) {
    var x = Number(n);
    return isFinite(x) ? x.toLocaleString('ko-KR') : String(n == null ? '' : n);
  }
  /* 말풍선은 평문 — 모델이 마크다운을 섞어도 기호가 그대로 보이지 않게 정리합니다. */
  function plain(s) {
    var t = String(s == null ? '' : s);
    t = t.replace(/\[([^\]\n]{1,60})\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)');
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1');
    t = t.replace(/__(.+?)__/g, '$1');
    t = t.replace(/^#{1,6}\s*/gm, '');
    return t;
  }
  function hhmm(iso) {
    try {
      var d = iso ? new Date(iso) : new Date();
      return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) { return ''; }
  }
  function curTab() {
    try {
      var b = document.querySelector('nav.tabs button.on');
      return b ? String(b.getAttribute('data-tab') || '') : '';
    } catch (e) { return ''; }
  }
  function txtOf(id, max) {
    try {
      var e = $(id);
      if (!e) return '';
      var t = String(e.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t === '–' || t === '-' || t === '—') return '';
      return t.slice(0, max || 120);
    } catch (e2) { return ''; }
  }
  function screenContext() {
    var ctx = { tab: curTab() };
    try {
      var g = txtOf('gFoot', 160);
      if (g) ctx.gFoot = g;
      /* 관제 홈에 지금 찍힌 실제 숫자만 — 없으면 빈 문자열로 보내 서버가 지어내지 않게 합니다. */
      var warn = txtOf('banner', 170);
      ctx.live = { pay: txtOf('ePay', 40), newCount: txtOf('eNew', 40), next: txtOf('eNext', 60), foot: g };
      /* 관제실이 "일부 정보를 불러오지 못했습니다"를 띄웠으면 그대로 전합니다 —
         숫자가 0으로 보여도 실제 0이 아닐 수 있기 때문입니다. */
      if (warn && warn.indexOf('일부 정보') === 0) ctx.live.warn = warn;
    } catch (e) { /* 무시 */ }
    return ctx;
  }
  function toast(msg) {
    try {
      var el = $('lpkToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'lpkToast';
        el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000;' +
          'max-width:88vw;padding:10px 16px;border-radius:12px;background:rgba(8,24,20,.94);color:#DFFBEC;' +
          'font-size:12.5px;font-weight:800;line-height:1.5;box-shadow:0 16px 34px -18px #000;' +
          'border:1px solid rgba(52,211,153,.45);opacity:0;transition:opacity .18s;pointer-events:none';
        document.body.appendChild(el);
      }
      el.textContent = String(msg || '');
      el.style.opacity = '1';
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.opacity = '0'; }, 2200);
    } catch (e) { /* 무시 */ }
  }

  /* ── 화면 뼈대 ─────────────────────────────────────────── */
  function build() {
    if ($('lpkRoot')) return;
    var av = './assets/mascot/llano_mascot.webp';
    var html = '' +
      '<div class="lpk-mask" data-lpk="close"></div>' +
      '<section class="lpk-win" role="dialog" aria-modal="true" aria-label="라노 AI 비서실 — 대표님 전용">' +
        '<header class="lpk-hd">' +
          '<span class="lpk-logo" aria-hidden="true">🌿</span>' +
          '<span class="lpk-t"><b>LLANO AI</b><i>대표님 전용 비서실 · 자연</i></span>' +
          '<span class="lpk-stat" id="lpkStat"><i></i>온라인</span>' +
          '<button class="lpk-hb" id="lpkInstall" type="button" title="📲 어플 다운로드 — 홈 화면에 앱으로 설치" aria-label="어플 다운로드">📲</button>' +
          '<button class="lpk-hb" id="lpkBrainBtn" type="button" title="🧠 회사 지식 교육함" aria-label="회사 지식 교육함">🧠</button>' +
          '<button class="lpk-hb" id="lpkClose" type="button" title="닫기" aria-label="닫기">✕</button>' +
        '</header>' +
        '<div class="lpk-sub">' +
          '<img class="llm llm-breathe" src="' + av + '" alt="라노 공식 마스코트" draggable="false" decoding="async">' +
          '<span><b>자연</b> · 총괄 비서실장</span>' +
          '<span class="lpk-cnt" id="lpkCnt"><em>기억 —</em><em>대화 —</em></span>' +
        '</div>' +
        '<div class="lpk-chips" id="lpkChips"></div>' +
        '<div class="lpk-body" id="lpkBody"><div class="lpk-msgs" id="lpkMsgs"></div></div>' +
        '<div class="lpk-typing" id="lpkTyping" hidden><span></span><span></span><span></span><em>자연이 생각 중…</em></div>' +
        '<form class="lpk-in" id="lpkForm" autocomplete="off">' +
          '<textarea id="lpkText" rows="1" placeholder="자연에게 말하거나 가르치세요"></textarea>' +
          '<button class="lpk-send" id="lpkSend" type="submit">전송</button>' +
        '</form>' +
        '<div class="lpk-foot"><span class="lpk-fhint">Enter 전송 · Shift+Enter 줄바꿈 · 가르친 내용은 🧠에 영구 저장</span>' +
          '<button class="lpk-instlink" id="lpkInstall2" type="button" title="휴대폰·PC 홈 화면에 앱으로 설치">📲 어플 다운로드</button></div>' +
        '<div class="lpk-brain" id="lpkBrain" hidden>' +
          '<div class="lpk-bh">' +
            '<span style="font-size:15px">🧠</span>' +
            '<span><b>회사 지식 교육함</b><small>여기 저장한 규칙은 앞으로 모든 대화에 자동 적용됩니다</small></span>' +
            '<button class="lpk-hb" id="lpkBrainClose" type="button" aria-label="교육함 닫기">✕</button>' +
          '</div>' +
          '<div class="lpk-btop" id="lpkBTop">불러오는 중…</div>' +
          '<div class="lpk-blist" id="lpkBList"></div>' +
          '<div class="lpk-badd">' +
            '<textarea id="lpkBText" placeholder="가르칠 내용 — 예: “사주 상담은 40분 기준으로 안내한다”"></textarea>' +
            '<div class="row">' +
              '<select id="lpkBCat" aria-label="분류"></select>' +
              '<button class="clr" id="lpkBClear" type="button" title="저장된 대화 기록만 지웁니다(지식은 그대로)">대화 비우기</button>' +
              '<button class="save" id="lpkBSave" type="button">교육 저장</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>';
    var root = document.createElement('div');
    root.className = 'lpk';
    root.id = 'lpkRoot';
    root.hidden = true;
    root.innerHTML = html;
    document.body.appendChild(root);

    var fab = document.createElement('button');
    fab.className = 'lpk-fab';
    fab.id = 'lpkFab';
    fab.type = 'button';
    fab.setAttribute('aria-label', '라노 AI 비서실 열기 — 피클형 대화·교육');
    fab.innerHTML = '<span class="fi" aria-hidden="true">💬</span>' +
      '<span class="fn"><b>라노 비서실</b><i>대화·교육</i></span><span class="fdot" aria-hidden="true"></span>';
    document.body.appendChild(fab);

    wire();
    paintChips();
    paintCats();
  }

  function paintChips() {
    var box = $('lpkChips'); if (!box) return;
    box.innerHTML = CHIPS.map(function (c, i) {
      return '<button class="lpk-chip' + (c.brain ? ' brain' : '') + '" type="button" data-chip="' + i + '">' + esc(c.t) + '</button>';
    }).join('');
  }
  function paintCats() {
    var sel = $('lpkBCat'); if (!sel) return;
    sel.innerHTML = CAT_ORDER.map(function (k) {
      var nm = (S.brain && S.brain.cats && S.brain.cats[k]) || k;
      return '<option value="' + k + '">' + esc(nm) + '</option>';
    }).join('');
  }

  /* ── 말풍선 ───────────────────────────────────────────── */
  function bubble(role, text, opt) {
    opt = opt || {};
    var box = $('lpkMsgs'); if (!box) return null;
    var row = document.createElement('div');
    row.className = 'lpk-row ' + (role === 'user' ? 'me' : role === 'sys' ? 'sys' : 'ai');
    var inner = '';
    if (role === 'ai') inner += '<img class="lpk-av llm llm-breathe" src="./assets/mascot/llano_mascot.webp" alt="라노 공식 마스코트" draggable="false" decoding="async">';
    inner += '<div class="lpk-bub">' + esc(plain(text));
    if (opt.learned && opt.learned.length) {
      inner += '<div class="lpk-learned">🧠 교육함에 저장 — ' + esc(opt.learned.map(function (l) { return l.text; }).join(' / ')) + '</div>';
    }
    if (opt.retry) inner += '<div style="margin-top:8px"><input class="lpk-pin" id="lpkPinInline" type="password" inputmode="numeric" placeholder="관리자 PIN"> ' +
      '<button type="button" class="lpk-chip" id="lpkPinGo" style="font-size:11px">다시 연결</button></div>';
    inner += '</div>';
    if (opt.at || opt.tag) {
      inner += '<span class="lpk-meta">' + (opt.tag ? '<span class="tag">' + esc(opt.tag) + '</span>' : '') + esc(opt.at || '') + '</span>';
    }
    row.innerHTML = inner;
    box.appendChild(row);
    scrollBottom();
    return row;
  }
  function scrollBottom() {
    var b = $('lpkBody');
    if (b) { try { b.scrollTop = b.scrollHeight + 40; } catch (e) { /* 무시 */ } }
  }

  function greet() {
    if (S.greeted) return;
    S.greeted = true;
    var box = $('lpkMsgs');
    if (box && !box.children.length) {
      var n = (S.brain && S.brain.rules) ? S.brain.rules.length : 0;
      bubble('ai', '대표님, 라노 AI 비서실입니다.\n지금까지 가르쳐 주신 회사 지식 ' + n + '건을 기억하고 있습니다.\n\n' +
        '· 현황·일정을 물으시면 바로 답합니다\n' +
        '· “앞으로 이렇게 해”라고 가르치시면 영구히 배웁니다\n' +
        '· “부동산 사업부 열어 줘”처럼 화면을 시키실 수 있습니다', { tag: '처음 방문', at: hhmm() });
    }
  }

  /* ── 대화 전송 ─────────────────────────────────────────── */
  function send(text) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    bubble('user', text, { at: hhmm() });
    var ta = $('lpkText'); if (ta) { ta.value = ''; autoGrow(ta); }
    setBusy(true);
    api('/ceo/pickle-chat', { method: 'POST', body: { text: text, context: screenContext() } })
      .then(function (d) {
        setBusy(false);
        onBrain(d.brain);
        var dupNote = !!(d.reply && (d.reply.indexOf('저장했') >= 0 || d.reply.indexOf('기억하고') >= 0));
        bubble('ai', d.reply || '네.', {
          learned: dupNote ? null : d.learned,
          at: hhmm(),
          tag: d.learned && d.learned.length ? '새로 배움' : ''
        });
        if (d.actions && d.actions.length) runActions(d.actions);
      })
      .catch(function (e) { fail(e, text); });
  }

  function setBusy(b) {
    S.busy = !!b;
    var t = $('lpkTyping'); if (t) t.hidden = !b;
    var s = $('lpkSend'); if (s) s.disabled = !!b;
    var st = $('lpkStat');
    if (st) { st.classList.toggle('off', !!b); st.innerHTML = '<i></i>' + (b ? '답하는 중' : '온라인'); }
    if (b) scrollBottom();
  }

  function fail(e, retryText) {
    setBusy(false);
    var code = e && (e.code || '');
    var st = $('lpkStat');
    if (st) { st.classList.add('off'); st.innerHTML = '<i></i>연결 끊김'; }
    if (code === 'ADMIN_PIN') {
      var row = bubble('sys', '관제실 PIN 세션이 만료되었습니다. 아래에 PIN을 넣으면 바로 이어집니다.', { retry: true });
      if (row) {
        var go = $('lpkPinGo'), inp = $('lpkPinInline');
        if (go && inp) {
          go.addEventListener('click', function () {
            var v = String(inp.value || '').trim();
            if (!v) { inp.focus(); return; }
            pinSet(v); row.remove();
            loadBrain(true);
            if (retryText) send(retryText);
          });
          inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); go.click(); } });
          try { inp.focus(); } catch (e2) {}
        }
      }
      return;
    }
    var msg = (code === 'RATE_LIMIT') ? '말이 너무 잦았습니다. 잠시 뒤 다시 말씀해 주세요.'
      : (code === 'OPENAI_KEY_MISSING') ? '서버에 AI 키가 없습니다. 대표님께 확인이 필요합니다.'
        : 'AI 연결이 잠시 막혔습니다 — 다시 한 번 말씀해 주세요.';
    bubble('sys', msg + (e && e.message ? '\n(' + e.message + ')' : ''), { at: hhmm() });
  }

  function runActions(list) {
    var done = 0;
    (list || []).forEach(function (a) {
      var t = String((a && a.tool) || ''), args = (a && a.args) || {};
      try {
        if (t === 'open_brain') { openBrain(true); toast('회사 지식 교육함을 열었습니다'); return; }
        if (t === 'switch_view') {
          var v = String(args.view || '');
          if (v === 'revenue') v = 'money';
          goTab(v); done++;
          toast('화면을 열었습니다 — ' + v);
          return;
        }
        if (t === 'open_dept') {
          var dept = String(args.dept || '');
          goTab('org');
          setTimeout(function () { try { if (window.ORG && window.ORG.open) window.ORG.open(dept); } catch (e) { /* 무시 */ } }, 430);
          done++;
          toast('부서 사무실을 열었습니다');
          return;
        }
        if (t === 'open_site') {
          var u = String(args.url || '');
          if (/^https:\/\//.test(u)) { try { window.open(u, '_blank', 'noopener'); } catch (e) { /* 무시 */ } }
          done++; toast('사이트를 새 창으로 열었습니다');
          return;
        }
      } catch (e2) { /* 실행 실패는 대화를 막지 않습니다 */ }
    });
    if (done) setTimeout(close, 700);
  }

  function goTab(tab) {
    if (!tab) return;
    try { if (window.CEO_CMD && window.CEO_CMD.go) { window.CEO_CMD.go(tab); return; } } catch (e) { /* 무시 */ }
    try {
      var b = document.querySelector('nav.tabs button[data-tab="' + tab + '"]');
      if (b) b.click();
    } catch (e2) { /* 무시 */ }
  }

  /* ── 🧠 교육함 ─────────────────────────────────────────── */
  function loadBrain(force) {
    if (S.loaded && !force) return Promise.resolve();
    return api('/ceo/pickle-brain').then(function (d) {
      S.loaded = true;
      onBrain(d.brain);
      renderRules();
      renderHistory(d.history || []);
    }).catch(function (e) {
      var top = $('lpkBTop');
      if (top) top.textContent = (e && e.code === 'ADMIN_PIN') ? 'PIN 세션이 만료되었습니다 — 관제실에 다시 로그인해 주세요.' : '지식을 불러오지 못했습니다. 잠시 뒤 다시 시도합니다.';
      if (e && e.code === 'ADMIN_PIN' && !S.pinAsked) {
        S.pinAsked = true;
        bubble('sys', '관제실 PIN 세션이 만료되었습니다. 아래에 PIN을 넣어 주세요.', { retry: true });
        var go = $('lpkPinGo'), inp = $('lpkPinInline');
        if (go && inp) go.addEventListener('click', function () { var v = String(inp.value || '').trim(); if (!v) return; pinSet(v); loadBrain(true); });
      }
    });
  }

  function onBrain(b) {
    if (!b) return;
    S.brain = b;
    S.count = (b.rules || []).length;
    var c = $('lpkCnt');
    if (c) c.innerHTML = '<em>기억 ' + S.count + '건</em><em>대화 ' + nfmt(b.chatCount || 0) + '회</em>';
    var top = $('lpkBTop');
    if (top) {
      top.innerHTML = '지금 <b>' + S.count + '건</b>의 회사 지식을 기억하고 있습니다 · 대화 ' + nfmt(b.chatCount || 0) + '회';
    }
    paintCats();
    if (S.brainOpen) renderRules();
  }

  function renderRules() {
    var box = $('lpkBList'); if (!box) return;
    var b = S.brain || { rules: [], cats: {} };
    var rules = b.rules || [];
    if (!rules.length) {
      box.innerHTML = '<div class="lpk-bempty">아직 가르친 지식이 없습니다.<br>아래 칸에 “앞으로 이렇게 해”라고 적어 저장해 주세요.</div>';
      return;
    }
    var byCat = {};
    rules.forEach(function (r) { var k = r.cat || 'rule'; (byCat[k] = byCat[k] || []).push(r); });
    var html = '';
    CAT_ORDER.forEach(function (k) {
      var arr = byCat[k]; if (!arr || !arr.length) return;
      html += '<div class="lpk-grp">' + esc((b.cats && b.cats[k]) || k) + ' · ' + arr.length + '건</div>';
      arr.forEach(function (r) {
        html += '<div class="lpk-rule" data-rid="' + esc(r.id) + '">' +
          '<div class="rt"><span class="rg">' + esc((b.cats && b.cats[r.cat]) || '지식') + '</span>' + esc(r.text) +
          (r.src === 'seed' ? '<span class="rseed">기본</span>' : '') + '</div>' +
          '<button class="lpk-del" type="button" data-del="' + esc(r.id) + '" title="이 지식 지우기" aria-label="지식 지우기">✕</button>' +
          '</div>';
      });
    });
    box.innerHTML = html || '';
  }

  function renderHistory(list) {
    var box = $('lpkMsgs'); if (!box) return;
    if (!list || !list.length) { greet(); return; }
    box.innerHTML = '';
    list.slice(-20).forEach(function (m) {
      if (!m || !m.text) return;
      if (m.role === 'user') bubble('user', m.text, { at: hhmm(m.at) });
      else bubble('ai', m.text, { at: hhmm(m.at) });
    });
    S.greeted = true;
  }

  /* 📲 어플 다운로드 — 관제실이 이미 받아 둔 설치 창(beforeinstallprompt·안내 모달)을
     같은 손짓(사용자 제스처) 안에서 눌러 줍니다. 그래야 브라우저가 설치 창을 띄웁니다. */
  function installApp() {
    var hit = false;
    try {
      var b = $('btnInstall') || $('btnInstall2') || $('btnInstallLock') || $('btnInstallNow');
      if (b) { b.click(); hit = true; }
    } catch (e) { hit = false; }
    setTimeout(close, 160);
    if (!hit) toast('브라우저 메뉴 ⋮ → 「앱 설치」 또는 「홈 화면에 추가」를 눌러 주세요');
  }

  function openBrain(force) {
    S.brainOpen = true;
    var p = $('lpkBrain'); if (p) p.hidden = false;
    var btn = $('lpkBrainBtn'); if (btn) btn.classList.add('on');
    loadBrain(force);
    setTimeout(function () { var t = $('lpkBText'); if (t) try { t.focus(); } catch (e) {} }, 120);
  }
  function closeBrain() {
    S.brainOpen = false;
    var p = $('lpkBrain'); if (p) p.hidden = true;
    var btn = $('lpkBrainBtn'); if (btn) btn.classList.remove('on');
  }

  function learnAdd() {
    var ta = $('lpkBText'), sel = $('lpkBCat');
    var text = String((ta && ta.value) || '').trim();
    if (!text) { toast('가르칠 내용을 적어 주세요'); if (ta) ta.focus(); return; }
    var btn = $('lpkBSave'); if (btn) btn.disabled = true;
    api('/ceo/pickle-learn', { method: 'POST', body: { action: 'add', text: text, cat: (sel && sel.value) || 'rule' } })
      .then(function (d) {
        if (btn) btn.disabled = false;
        if (ta) ta.value = '';
        onBrain(d.brain); renderRules();
        toast(d.dup ? '이미 같은 지식을 기억하고 있습니다' : '교육함에 저장했습니다 — 앞으로 모든 대화에 적용됩니다');
        bubble('sys', (d.dup ? '이미 기억하고 있는 지식입니다 — ' : '🧠 교육함에 저장했습니다 — ') + (d.rule ? d.rule.text : text), { at: hhmm() });
      })
      .catch(function (e) { if (btn) btn.disabled = false; toast('저장하지 못했습니다 — ' + (e.message || '다시 시도')); });
  }

  function learnDelete(id, btn) {
    if (!id) return;
    if (btn && btn.getAttribute('data-armed') !== '1') {
      btn.setAttribute('data-armed', '1');
      btn.textContent = '삭제?';
      btn.style.fontSize = '10px';
      setTimeout(function () { if (btn) { btn.removeAttribute('data-armed'); btn.textContent = '✕'; btn.style.fontSize = ''; } }, 2600);
      return;
    }
    api('/ceo/pickle-learn', { method: 'POST', body: { action: 'delete', id: id } })
      .then(function (d) { onBrain(d.brain); renderRules(); toast('지식을 지웠습니다'); })
      .catch(function (e) { toast('지우지 못했습니다 — ' + (e.message || '')); });
  }

  function clearHistory() {
    api('/ceo/pickle-learn', { method: 'POST', body: { action: 'clear-history' } })
      .then(function () {
        var box = $('lpkMsgs'); if (box) box.innerHTML = '';
        S.greeted = false; greet();
        toast('대화 기록을 비웠습니다 — 가르친 지식은 그대로입니다');
      })
      .catch(function (e) { toast('비우지 못했습니다 — ' + (e.message || '')); });
  }

  /* ── 열기 / 닫기 ───────────────────────────────────────── */
  function open() {
    build();
    var root = $('lpkRoot');
    if (!root) return;
    root.hidden = false;
    S.open = true;
    document.body.classList.add('lpk-open');
    try { document.documentElement.classList.add('lpk-lock'); document.documentElement.style.overflow = 'hidden'; } catch (e) {}
    if (!S.loaded) loadBrain(false);
    else greet();
    setTimeout(function () { var t = $('lpkText'); if (t) try { t.focus(); } catch (e) {} }, 160);
  }
  function close() {
    var root = $('lpkRoot');
    if (root) root.hidden = true;
    S.open = false;
    closeBrain();
    document.body.classList.remove('lpk-open');
    try { document.documentElement.classList.remove('lpk-lock'); document.documentElement.style.overflow = ''; } catch (e) {}
  }
  function toggle() { if (S.open) close(); else open(); }

  /* ── 배선 ─────────────────────────────────────────────── */
  function autoGrow(ta) {
    try { ta.style.height = 'auto'; ta.style.height = Math.min(132, Math.max(42, ta.scrollHeight)) + 'px'; } catch (e) { /* 무시 */ }
  }

  function wire() {
    var root = $('lpkRoot'); if (!root) return;
    root.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.getAttribute && t.getAttribute('data-lpk') === 'close') { close(); return; }
      var chip = t.closest ? t.closest('[data-chip]') : null;
      if (chip) {
        var c = CHIPS[Number(chip.getAttribute('data-chip'))];
        if (c) {
          if (c.install) installApp();
          else if (c.brain) openBrain(false);
          else if (c.teach) { var ta = $('lpkText'); if (ta) { ta.value = '앞으로 이렇게 해: '; ta.focus(); autoGrow(ta); } }
          else send(c.q);
        }
        return;
      }
      var del = t.closest ? t.closest('[data-del]') : null;
      if (del) { learnDelete(del.getAttribute('data-del'), del); return; }
    });

    var cl = $('lpkClose'); if (cl) cl.addEventListener('click', close);
    var inb = $('lpkInstall'); if (inb) inb.addEventListener('click', installApp);
    var inb2 = $('lpkInstall2'); if (inb2) inb2.addEventListener('click', installApp);
    var bb = $('lpkBrainBtn'); if (bb) bb.addEventListener('click', function () { if (S.brainOpen) closeBrain(); else openBrain(false); });
    var bc = $('lpkBrainClose'); if (bc) bc.addEventListener('click', closeBrain);
    var bs = $('lpkBSave'); if (bs) bs.addEventListener('click', learnAdd);
    var bx = $('lpkBClear'); if (bx) bx.addEventListener('click', clearHistory);

    var form = $('lpkForm');
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ta = $('lpkText');
      send(ta ? ta.value : '');
    });
    var ta2 = $('lpkText');
    if (ta2) {
      ta2.addEventListener('input', function () { autoGrow(ta2); });
      ta2.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); send(ta2.value); }
      });
    }
    var bt = $('lpkBText');
    if (bt) bt.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); learnAdd(); }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && S.open) { if (S.brainOpen) closeBrain(); else close(); }
    });

    var fab = $('lpkFab'); if (fab) fab.addEventListener('click', function (ev) { ev.preventDefault(); open(); });
    var tb = $('lpkTopBar'); if (tb) tb.addEventListener('click', function (ev) { ev.preventDefault(); open(); });

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var b = t.closest('[data-act="lpk"], #btnPickleTop, [data-lpk-open]');
      if (b) { ev.preventDefault(); ev.stopPropagation(); open(); }
    }, true);
  }

  /* ── 진입점 주입 — 헤더 · 하단 메뉴(dock) ─────────────────── */
  function injectEntries() {
    try {
      /* 2026-12-13 대표님 — "상황실 제일 위에다가 링크를 클릭할 수 있도록"
         관제실 머리띠 바로 위, 화면 맨 위에 한 줄 링크 막대를 둡니다. */
      var hd = document.querySelector('header.top');
      if (hd && hd.parentNode && !$('lpkTopBar')) {
        var bar = document.createElement('button');
        bar.type = 'button';
        bar.id = 'lpkTopBar';
        bar.className = 'lpk-topbar';
        bar.setAttribute('data-act', 'lpk');
        bar.setAttribute('aria-label', '라노 AI 비서실 열기 — 피클형 대화와 영구 교육');
        bar.title = '라노 AI 비서실 — 누르면 대화·교육·지휘 창이 열립니다';
        bar.innerHTML = '<span class="tb-ic" aria-hidden="true">💬</span>' +
          '<span class="tb-tx"><b>라노 AI 비서 앱</b><i>카톡 스타일 우리 회사 전용 AI — 대화 · 사주 · 부동산 · 투자 레이더</i></span>' +
          '<a href="/ai/" target="_blank" rel="noopener" class="tb-go" style="text-decoration:none;margin-left:auto;display:inline-flex;align-items:center;gap:4px">📲 단독 앱 다운로드 ›</a>';
        hd.parentNode.insertBefore(bar, hd);
      }
      var hb = document.querySelector('header.top .hbtns');
      if (hb && !$('btnPickleTop')) {
        var b = document.createElement('button');
        b.className = 'vbtn lpkbtn';
        b.id = 'btnPickleTop';
        b.type = 'button';
        b.setAttribute('data-act', 'lpk');
        b.setAttribute('aria-label', '라노 자체 AI 비서실 — 피클형 대화·영구 교육');
        b.title = '💬 라노 자체 비서실 — 피클처럼 대화하고 계속 가르치면 회사 전용 비서가 됩니다';
        b.innerHTML = '💬 <span class="vl">라노 비서실</span>';
        var clock = $('clock');
        if (clock && clock.parentNode === hb) hb.insertBefore(b, clock); else hb.appendChild(b);
      }
      var dock = $('dock');
      if (dock && !$('btnPickleDock')) {
        var d = document.createElement('button');
        d.className = 'dock-it';
        d.id = 'btnPickleDock';
        d.type = 'button';
        d.setAttribute('data-act', 'lpk');
        d.innerHTML = '<span class="ic">💬</span><b>라노 비서실</b>';
        var promo = dock.querySelector('[data-act="promo"]');
        if (promo) dock.insertBefore(d, promo); else dock.appendChild(d);
      }
    } catch (e) { /* 무시 */ }
  }

  function boot() {
    build();
    injectEntries();
    setTimeout(injectEntries, 1200);
    window.addEventListener('llano:pickle', function () { open(); });
  }

  window.LLANO_PICKLE = {
    open: open, close: close, toggle: toggle, openBrain: openBrain, install: installApp,
    reload: function () { S.loaded = false; return loadBrain(true); },
    state: function () { return { open: S.open, brain: S.brainOpen, rules: S.count }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 900);
})();
