/* ==========================================================================
   LLANO X4 — 2026-12-04
   ① 30% 맛보기 블러 잠금(비회원)  ② 고객 접수 → 서버 DB(llano-api /lead)
   ③ 현장 임장 모드(길찾기·건축물대장·실거래·체크리스트)  ④ 음성 질문 · 한국어 TTS
   ⑤ 관리자 실시간 접수함(index.html#adminView)
   index.html · analyzer.html 공통. 기존 LLANO_AUTH·DIAG5·토큰 디자인은 건드리지 않습니다.
   ========================================================================== */
(function (global) {
  'use strict';
  if (global.LLANO_X4) return;

  var DOC = global.document;
  var DEFAULT_API = 'https://llano-api.djh22321.workers.dev';
  /* 2026-12-11 보안 개편 — 관리자 PIN 을 소스에 두지 않습니다.
     PIN 은 로그인할 때 서버가 확인하고, 이 창(sessionStorage)에만 남깁니다. */

  function apiBase() {
    try {
      return String(global.LLANO_API_BASE || (global.localStorage && localStorage.getItem('llanoApiBase')) || DEFAULT_API).replace(/\/+$/, '');
    } catch (e) { return DEFAULT_API; }
  }
  function $(sel, root) { try { return (root || DOC).querySelector(sel); } catch (e) { return null; } }
  function $$(sel, root) { try { return Array.prototype.slice.call((root || DOC).querySelectorAll(sel)); } catch (e) { return []; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function won(v) {
    var n = Math.round(Number(v) || 0);
    if (!n) return '—';
    var eok = Math.floor(n / 100000000);
    var man = Math.round((n % 100000000) / 10000);
    if (eok && man) return eok.toLocaleString('ko-KR') + '억 ' + man.toLocaleString('ko-KR') + '만';
    if (eok) return eok.toLocaleString('ko-KR') + '억';
    return man.toLocaleString('ko-KR') + '만';
  }
  function wonFull(v) { return (Math.round(Number(v) || 0)).toLocaleString('ko-KR') + '원'; }
  function num(v) { return (Number(v) || 0).toLocaleString('ko-KR'); }
  function date8(s) { s = String(s || ''); return s.length === 8 ? s.slice(0, 4) + '.' + s.slice(4, 6) + '.' + s.slice(6) : s; }
  function ymd(s) { return String(s || '').replace(/-/g, '.').slice(0, 10); }

  /* 2026-12-29 : 사건번호 정규화 — '2025타경 52373'·'2025 타경 52373' → '2025타경52373'.
     같은 사건번호가 여러 법원에 있을 수 있어 앞에 적은 법원명(예: 수원지방법원 안산지원)도 함께 뽑습니다. */
  function caseQuery(raw) {
    var s = String(raw || '').trim().replace(/\s+/g, ' ');
    var m = s.match(/(20\d{2})\s*타\s*(경|채|합|기)\s*(\d{1,6})/);
    if (!m) return null;
    var caseNo = m[1] + '타' + m[2] + String(parseInt(m[3], 10));
    var court = s.replace(m[0], ' ').replace(/사건번호|사건/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/법원|지원|지법|본원/.test(court)) court = '';
    return { caseNo: caseNo, court: court };
  }
  function resolvedAddrOf(lk) {
    var g = (lk && lk.geo) || {};
    var r = (lk && lk.resolved) || g.resolved || {};
    if (r.jibunAddr) return r.jibunAddr;
    if (g.sigungu && g.dong) return (g.sido && g.sido.name ? g.sido.name + ' ' : '') + (g.sigungu.name || '') + ' ' + g.dong + ' ' + (g.jibun || '');
    return '';
  }

  function isGuest() {
    try { return !(global.LLANO_AUTH && global.LLANO_AUTH.isAuthorized && global.LLANO_AUTH.isAuthorized()); }
    catch (e) { return true; }
  }
  function toast(msg, bad) {
    try {
      if (global.LLANO_AUTH && global.LLANO_AUTH.toast) { global.LLANO_AUTH.toast(msg, bad); return; }
    } catch (e) { /* 무시 */ }
    var t = DOC.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:' + (bad ? '#B91C1C' : '#0F172A') + ';color:#fff;font-size:13px;font-weight:800;padding:11px 16px;border-radius:10px;z-index:9999;max-width:88vw;text-align:center;line-height:1.5';
    DOC.body.appendChild(t);
    setTimeout(function () { try { DOC.body.removeChild(t); } catch (e) {} }, 3200);
  }

  function fetchJSON(path, opt) {
    opt = opt || {};
    var url = apiBase() + path;
    var ctrl = ('AbortController' in global) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, opt.timeout || 25000) : null;
    var init = { method: opt.method || 'GET', headers: Object.assign({ 'Accept': 'application/json' }, opt.headers || {}) };
    if (opt.body) { init.headers['Content-Type'] = 'application/json'; init.body = opt.body; }
    if (ctrl) init.signal = ctrl.signal;
    return fetch(url, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, ok: r.ok, data: j }; });
    }).then(function (r) { if (timer) clearTimeout(timer); return r; }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  /* ═══════════════════════════════════════════════════════════════════
     ① 30% 맛보기 블러 잠금
     ═══════════════════════════════════════════════════════════════════ */
  // ※ 주소 조회·자동분석(.ah-go)·권리분석·A4 인쇄는 잠금 그대로 둡니다(유료 상품).
  var TEASER_RE = /5종 정밀 계산|담보 한도/;
  var TEASER_CLICK = '.ds-search,#blLookup,#dSheetAddr,#c5Addr,#blAddr';
  var LOCK_TARGETS = [
    { sel: '#dSheetOut', addr: '#dSheetAddr' },
    { sel: '#blOut', addr: '#blAddr' },
    { sel: '#c5Out', addr: '#c5Addr' }
  ];

  function lockEligible() { return isGuest(); }

  function lockCardHtml() {
    return '<div class="x4-lock-card">' +
      '<h4>💎 여기부터는 정회원 리포트입니다</h4>' +
      '<p>핵심 팩트 30%는 여기까지 공개됩니다.<br>아래 <b>예상 수익률 · 실투자금 · 권리분석 상세 · A4 인쇄</b>는 정회원에게 열립니다.</p>' +
      '<ul class="x4-lock-list">' +
      '<li class="ok">주소 · 면적 · 최저가 · 시세 요약 (지금 보이는 부분)</li>' +
      '<li>취득세·법무비 포함 실투자금 1원 단위 계산</li>' +
      '<li>예상 수익률 · 순이익 · 입찰가 3안</li>' +
      '<li>권리분석 상세 · A4 1장 인쇄·PDF 저장</li>' +
      '</ul>' +
      '<a class="x4-join" href="#apply">💎 정회원 가입 (월 1.9만)으로 전체 보기</a>' +
      '<div class="x4-row"><button type="button" data-x4="login">🔑 관리자 로그인</button><button type="button" data-x4="close">둘러보기</button></div>' +
      '<div class="x4-note">정회원·관리자로 로그인하면 이 잠금이 즉시 풀립니다.</div>' +
      '</div>';
  }

  var FACT_CACHE = {};

  function shellOf(box) {
    var p = box && box.parentNode;
    return (p && p.classList && p.classList.contains('x4-lockshell')) ? p : null;
  }

  /* 2026-12-30 : 이 호실 시세는 같은 평형(sameUnit) → 같은 지번(sameJibun) → 같은 동 유사 평형 ±30%(sameArea)만 인정.
     동 전체 중위(다른 단지·다른 평형 포함 291건 · 9억 7,000만 등)는 이 호실 시세가 아니므로 숫자를 보여 주지 않습니다. */
  function unitTradeStat(t) {
    if (!t || !t.ok) return null;
    if (t.sameUnit && t.sameUnit.count) return t.sameUnit;
    if (t.sameJibun && t.sameJibun.count) return t.sameJibun;
    if (t.sameArea && t.sameArea.count) return t.sameArea;
    return null;
  }

  function factChips(addr) {
    var k = String(addr || '').trim();
    if (FACT_CACHE[k]) return FACT_CACHE[k];
    var p = fetchJSON('/lookup?addr=' + encodeURIComponent(k) + '&months=3', { timeout: 25000 }).then(function (r) {
      var d = r && r.data;
      if (!d || !d.ok) return null;
      var b = d.bldg || {}, u = d.unit || {}, t = (d.trades && d.trades.apt) || {};
      var tr = unitTradeStat(t);
      var out = {
        addr: (d.resolved && (d.resolved.roadAddr || d.resolved.jibunAddr)) || k,
        jibun: (d.resolved && d.resolved.jibunAddr) || '',
        name: (u && u.unitBldNm) || b.name || '',
        area: (u && u.unitArea) ? u.unitArea + '㎡' : '',
        built: b.useAprDay ? date8(b.useAprDay).slice(0, 4) : '',
        price: (tr && tr.median) ? won(tr.median) : '',
        perPy: (tr && tr.perPyeong) ? won(tr.perPyeong) : '',
        count: tr ? tr.count : 0,
        priceLabel: tr ? (tr === t.sameArea ? '최근 매매 중위(유사 평형 ±30%)' : '최근 매매 중위') : '',
        noNear: !tr && !!(t.ok && Number(t.count))
      };
      FACT_CACHE[k] = out;
      return out;
    }).catch(function () { return null; });
    FACT_CACHE[k] = p;
    return p;
  }

  function paintFacts(box, shell, addr) {
    var holder = shell.querySelector('.x4-facts');
    if (!holder) {
      holder = DOC.createElement('div');
      holder.className = 'x4-facts';
      holder.innerHTML = '<div class="x4-facts-h">✅ <b>핵심 팩트 30%</b> 공개 <span class="x4-pct">💎 아래는 정회원</span></div>' +
        '<div class="x4-facts-b" id="x4Facts-' + Math.random().toString(36).slice(2, 7) + '"><span class="x4-facts-load">주소·면적·시세를 조회하고 있습니다…</span></div>';
      shell.insertBefore(holder, box);
    }
    syncVeil(shell);
    var body = holder.querySelector('.x4-facts-b');
    if (!body || body.getAttribute('data-filled') === '1') return;
    var pr = factChips(addr);
    if (!pr || !pr.then) return;
    pr.then(function (f) {
      if (!f) { if (body) body.innerHTML = '<span class="x4-facts-x">' + esc(addr) + ' · 공공데이터 요약은 아래 잠금 해제 후 표시됩니다.</span>'; return; }
      var chips = [];
      if (f.name) chips.push(['건물', f.name]);
      chips.push(['주소', f.jibun || f.addr]);
      if (f.area) chips.push(['전용면적', f.area]);
      if (f.built) chips.push(['준공', f.built + '년']);
      if (f.price) chips.push([f.priceLabel || '최근 매매 중위', f.price + (f.count ? ' · ' + f.count + '건' : '')]);
      if (f.perPy) chips.push(['평당', f.perPy]);
      if (!f.price && f.noNear) chips.push(['시세', '이 호실 유사 평형 실거래 없음']);
      body.innerHTML = chips.map(function (c) {
        return '<span class="x4-fact"><i>' + esc(c[0]) + '</i><b>' + esc(c[1]) + '</b></span>';
      }).join('');
      body.setAttribute('data-filled', '1');
      syncVeil(shell);
    });
  }

  function syncVeil(shell) {
    try {
      var f = shell.querySelector('.x4-facts');
      var v = shell.querySelector('.x4-lock-veil');
      if (f && v) v.style.top = (f.offsetHeight + 8) + 'px';
    } catch (e) { /* 무시 */ }
  }

  function applyLock(box) {
    if (!box) return;
    var shell = shellOf(box);
    if (shell && shell.querySelector('.x4-lock-veil')) { paintFacts(box, shell, addrOf(box)); return; }
    var txt = String(box.textContent || '').replace(/\s+/g, '');
    if (txt.length < 40) return;
    if (box.querySelector('.ds-empty,.f1-empty,.x4-empty,.c5-empty,.ah-empty,.ds-skeleton')) return;
    if (!box.parentNode) return;

    if (shell) { // 잠금 UI만 사라진 경우 — 다시 그립니다.
      shell.parentNode.insertBefore(box, shell);
      shell.parentNode.removeChild(shell);
    }
    shell = DOC.createElement('div');
    shell.className = 'x4-lockshell';
    box.parentNode.insertBefore(shell, box);
    shell.appendChild(box);
    box.classList.add('x4-lockedbox');

    var veil = DOC.createElement('div');
    veil.className = 'x4-lock-veil';
    veil.innerHTML = lockCardHtml();
    shell.appendChild(veil);
    $$('[data-x4]', veil).forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-x4');
        if (k === 'close') {
          veil.style.display = 'none';
          box.style.filter = '';
          box.classList.remove('x4-lockedbox');
        } else if (k === 'login') {
          if (global.LLANO_AUTH && global.LLANO_AUTH.openPin) global.LLANO_AUTH.openPin();
          else if (global.LLANO_AUTH && global.LLANO_AUTH.openJoin) global.LLANO_AUTH.openJoin('정회원 전용');
        }
      };
    });
    var join = $('.x4-join', veil);
    if (join) join.onclick = function (ev) {
      var t = DOC.getElementById('apply');
      if (t) { ev.preventDefault(); try { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
    };
    paintFacts(box, shell, addrOf(box));
  }

  function addrOf(box) {
    for (var i = 0; i < LOCK_TARGETS.length; i++) {
      if ($(LOCK_TARGETS[i].sel) === box) {
        var el = $(LOCK_TARGETS[i].addr);
        return String((el && el.value) || '').trim();
      }
    }
    return '';
  }

  function removeLock(box) {
    var shell = shellOf(box);
    if (!shell) {
      box.classList.remove('x4-lockedbox');
      try { box.style.filter = ''; } catch (e) {}
      return;
    }
    try { box.style.filter = ''; } catch (e) {}
    box.classList.remove('x4-lockedbox');
    if (box.parentNode === shell) shell.parentNode.insertBefore(box, shell);
    if (shell.parentNode) shell.parentNode.removeChild(shell);
  }

  function scanLocks() {
    LOCK_TARGETS.forEach(function (t) {
      var box = $(t.sel);
      if (!box) return;
      if (lockEligible()) {
        if (box.getAttribute('data-x4lock') !== '1') {
          // 렌더가 끝난 뒤(레이아웃 확정) 잠급니다.
          setTimeout(function () { if (lockEligible()) applyLock(box); }, 60);
          setTimeout(function () { if (lockEligible()) applyLock(box); }, 420);
        }
      } else {
        removeLock(box);
      }
    });
  }

  function observeLocks() {
    if (!global.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (global.__x4lockTimer) clearTimeout(global.__x4lockTimer);
      global.__x4lockTimer = setTimeout(scanLocks, 120);
    });
    LOCK_TARGETS.forEach(function (t) {
      var box = $(t.sel);
      if (box) mo.observe(box, { childList: true, subtree: true });
    });
    // 화면이 늦게 그려지는 경우(뷰 전환·템플릿 복제)를 위해 한 번 더
    setTimeout(function () {
      LOCK_TARGETS.forEach(function (t) {
        var box = $(t.sel);
        if (box && !box.__x4obs) { box.__x4obs = 1; mo.observe(box, { childList: true, subtree: true }); }
      });
      scanLocks();
    }, 1500);
  }

  /* ═══════════════════════════════════════════════════════════════════
     ② 고객 접수 → 서버 DB
     ═══════════════════════════════════════════════════════════════════ */
  function pushLead(type, data, ctx) {
    var body = leadBody(type, data);
    if (!body.name || !body.contact) return Promise.resolve(null);
    return postLead(body).then(function (lead) {
      markReceipt(ctx, lead);
      if (ctx && ctx.modal) {
        try { officialReceipt(lead, Object.assign({ type: body.type, name: body.name, contact: body.contact }, ctx.modal)); } catch (e) { /* 무시 */ }
      }
      return lead;
    }).catch(function (e) {
      // 실패해도 기존 localStorage 접수는 그대로 살아 있습니다.
      if (ctx && ctx.onFail) try { ctx.onFail(e); } catch (x) {}
      if (ctx && ctx.modalFail) try { failModal(body.type, data, e); } catch (x) {}
      return null;
    });
  }

  function postLead(body) {
    return fetchJSON('/lead', { method: 'POST', body: JSON.stringify(body), timeout: 15000 }).then(function (r) {
      if (!r.ok || !r.data || !r.data.ok) {
        var err = new Error((r.data && r.data.message) || ('접수 저장 실패 (HTTP ' + r.status + ')'));
        err.status = r.status; err.data = r.data;
        throw err;
      }
      return r.data;
    });
  }

  function markReceipt(ctx, lead) {
    if (!ctx) return;
    try {
      if (ctx.receipt) {
        var el = $(ctx.receipt);
        if (el) {
          el.textContent = lead.receipt || lead.id;
          el.setAttribute('title', '서버 접수번호 · 관리자 페이지에서 확인됩니다');
          try {
            var bx = el.closest ? el.closest('.bdrcpt') : null;
            if (bx) bx.setAttribute('data-lead', JSON.stringify({ receipt: lead.receipt || lead.id, at: lead.at, type: lead.type || '' }));
          } catch (e2) { /* 무시 */ }
        }
      }
      if (ctx.body) {
        var bodyEl = $(ctx.body);
        if (bodyEl) {
          var line = '[접수 완료 · 전문가 검토 중]\n· 접수번호: ' + (lead.receipt || lead.id) + ' (관리자 페이지 자동 저장)\n';
          var txt = String(bodyEl.textContent || '');
          if (txt.indexOf('접수번호: ' + (lead.receipt || '')) < 0) bodyEl.textContent = line + txt;
        }
      }
      if (ctx.sheet) {
        var rb = DOC.getElementById('receiptBody');
        if (rb) {
          var old = rb.querySelector('.x4-server-receipt');
          if (old && old.parentNode) old.parentNode.removeChild(old);
          var box = DOC.createElement('div');
          box.className = 'x4-server-receipt';
          box.style.cssText = 'margin:0 0 10px;background:#ECFDF5;border:1.5px solid #86EFAC;color:#14532D;border-radius:10px;padding:11px 14px;font-size:13px;font-weight:900;line-height:1.6';
          box.innerHTML = '✅ 접수 완료 · 전문가 검토 중<br>접수번호 <b style="font-size:15px">' + esc(lead.receipt || lead.id) + '</b> — 담당자 화면(관리자 페이지)에 자동 저장되었습니다.';
          rb.insertBefore(box, rb.firstChild);
        }
      }
    } catch (e) { /* 무시 */ }
  }

  /* ═══════════════════════════════════════════════════════════════════
     ③ 현장 임장 모드
     ═══════════════════════════════════════════════════════════════════ */
  var CHECK_ITEMS = [
    ['light', '채광·일조 (창 방향·앞 건물)'],
    ['leak', '누수·곰팡이 (천장·화장실·베란다)'],
    ['water', '수압·배관 (주방·욕실 동시 사용)'],
    ['park', '주차 (세대당 면수·방문 주차)'],
    ['fee', '관리비 (전년 대비·수선충당금)'],
    ['rights', '등기 특이사항 (근저당·가압류·전세권)'],
    ['noise', '소음·층간 (벽·바닥·주변 도로)'],
    ['heat', '난방·보일러 (개별/지역·배관 상태)']
  ];
  /* 순수 토지 현장 체크 — 건물 항목(채광·수압·보일러)은 의미가 없어 토지용으로 바꿉니다. */
  var LAND_CHECK_ITEMS = [
    ['road', '도로 접면 폭 4m 이상 · 맹지 아님'],
    ['bound', '지적 경계·면적 (측량 성과도, 이웃 필지)'],
    ['slope', '경사·성토·배수 (물 고이는 자리)'],
    ['use', '지목과 실제 이용 상태 (전·답·임야·대)'],
    ['under', '지하 매설물·송전선·분묘 유무'],
    ['rights', '등기 특이사항 (근저당·가압류·지상권·임차권)'],
    ['access', '진입로·통행권 · 공유 지분 여부'],
    ['util', '전기·상수·가스 인입 가능 거리']
  ];
  function checkItems() {
    var d = FIELD.data || {};
    return (d.landMode || (d.landReport && d.landReport.mode === 'land')) ? LAND_CHECK_ITEMS : CHECK_ITEMS;
  }

  var FIELD = { addr: '', point: null, data: null, rent: null, ttsOn: true };

  function maskEl() { return DOC.getElementById('x4FieldMask'); }

  function buildField() {
    if (maskEl()) return maskEl();
    var mask = DOC.createElement('div');
    mask.className = 'x4-sheet-mask';
    mask.id = 'x4FieldMask';
    mask.style.display = 'none';
    mask.innerHTML =
      '<div class="x4-sheet" role="dialog" aria-modal="true" aria-label="현장 임장 모드">' +
      '<div class="x4-sheet-h"><b>📍 현장 임장 모드</b><span>주소만 넣으면 길찾기 · 건축물대장 · 실거래 · 체크리스트</span>' +
      '<button type="button" class="x4-x" data-x4close="1">닫기 ✕</button></div>' +
      '<div class="x4-sheet-b">' +
      '<div class="x4-search">' +
      '<input id="x4Addr" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="임장 주소">' +
      '<button type="button" class="x4-btn go" id="x4Go">🔎 현장 브리핑</button>' +
      '<button type="button" class="x4-btn voice" id="x4Mic">🎙️ 말로 찾기</button>' +
      '</div>' +
      '<div class="x4-nav" id="x4Nav"></div>' +
      '<div class="x4-hint" id="x4Hint">주소를 넣고 <b>현장 브리핑</b>을 누르면 국토부 건축물대장·실거래·전월세를 조회하고, 네이버지도·카카오맵·티맵 길찾기를 바로 열 수 있습니다.</div>' +
      '<div id="x4Out"></div>' +
      '<div class="x4-check" id="x4Check" style="display:none">' +
      '<h5>✅ 현장 체크리스트 <span id="x4CheckSum">0 / 8</span></h5>' +
      '<div class="x4-check-grid" id="x4CheckGrid"></div>' +
      '<textarea id="x4Memo" placeholder="한 줄 메모 (예: 3층 채광 양호, 주차 1대만 가능, 관리비 18만)"></textarea>' +
      '<div class="x4-check-foot"><span class="x4-chip" id="x4Saved">저장됨 · 이 기기에 보관</span><button type="button" class="x4-btn" id="x4Save" style="height:40px;font-size:12.5px">메모 저장</button><button type="button" class="x4-btn" id="x4Copy" style="height:40px;font-size:12.5px">체크리스트 복사</button></div>' +
      '</div>' +
      '</div></div>';
    DOC.body.appendChild(mask);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeField(); });
    $$('[data-x4close]', mask).forEach(function (b) { b.onclick = closeField; });
    var input = DOC.getElementById('x4Addr');
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); runField(input.value, true); }
    });
    DOC.getElementById('x4Go').onclick = function () { runField(input.value, true); };
    DOC.getElementById('x4Mic').onclick = function () { startVoice(input.value); };
    DOC.getElementById('x4Save').onclick = function () { saveCheck(); toast('임장 메모를 저장했습니다.'); };
    DOC.getElementById('x4Copy').onclick = function () { copyCheck(); };
    renderCheckEmpty();
    return mask;
  }

  function openField(addr) {
    var mask = buildField();
    mask.style.display = 'flex';
    try { DOC.body.classList.add('no-scroll'); } catch (e) {}
    if (addr) {
      runField(addr, true);
    } else {
      setTimeout(function () { var i = DOC.getElementById('x4Addr'); if (i) try { i.focus(); } catch (e) {} }, 80);
    }
  }
  function closeField() {
    var mask = maskEl();
    if (mask) mask.style.display = 'none';
    try { DOC.body.classList.remove('no-scroll'); } catch (e) {}
    if (global.speechSynthesis) try { global.speechSynthesis.cancel(); } catch (e) {}
  }

  function checkKey(addr) { return 'llano_x4_check_' + String(addr || '').replace(/\s+/g, '_').slice(0, 80); }
  function loadCheck(addr) {
    try { return JSON.parse(global.localStorage.getItem(checkKey(addr)) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveCheck() {
    var st = { items: {}, memo: '' };
    $$('#x4CheckGrid input').forEach(function (i) { st.items[i.getAttribute('data-k')] = !!i.checked; });
    var m = DOC.getElementById('x4Memo'); st.memo = m ? m.value : '';
    st.at = new Date().toISOString();
    try { global.localStorage.setItem(checkKey(FIELD.addr), JSON.stringify(st)); } catch (e) {}
    var s = DOC.getElementById('x4Saved');
    if (s) s.textContent = '저장됨 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }
  function renderCheckEmpty() {
    var grid = DOC.getElementById('x4CheckGrid');
    if (!grid) return;
    var items = checkItems();
    grid.innerHTML = items.map(function (it) {
      return '<label><input type="checkbox" data-k="' + it[0] + '">' + esc(it[1]) + '</label>';
    }).join('');
    $$('#x4CheckGrid input').forEach(function (i) {
      i.onchange = function () {
        var n = $$('#x4CheckGrid input:checked').length;
        var s = DOC.getElementById('x4CheckSum'); if (s) s.textContent = n + ' / ' + items.length;
        saveCheck();
      };
    });
  }
  function renderCheck(addr) {
    var box = DOC.getElementById('x4Check'); if (!box) return;
    box.style.display = 'block';
    renderCheckEmpty();
    var st = loadCheck(addr);
    $$('#x4CheckGrid input').forEach(function (i) {
      i.checked = !!(st.items && st.items[i.getAttribute('data-k')]);
    });
    var m = DOC.getElementById('x4Memo'); if (m) m.value = st.memo || '';
    var n = $$('#x4CheckGrid input:checked').length;
    var s = DOC.getElementById('x4CheckSum'); if (s) s.textContent = n + ' / ' + checkItems().length;
    var sv = DOC.getElementById('x4Saved');
    if (sv) sv.textContent = st.at ? '저장됨 · ' + String(st.at).slice(5, 10).replace('-', '.') : '아직 저장 전 · 체크하면 자동 저장';
  }
  function copyCheck() {
    var lines = ['[LLANO 현장 임장] ' + FIELD.addr];
    $$('#x4CheckGrid label').forEach(function (l) {
      var i = $('input', l);
      lines.push((i && i.checked ? '✔ ' : '☐ ') + String(l.textContent || '').trim());
    });
    var m = DOC.getElementById('x4Memo');
    if (m && m.value) lines.push('메모: ' + m.value);
    var txt = lines.join('\n');
    if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('체크리스트를 복사했습니다.'); }, function () { fallbackCopy(txt); });
    } else fallbackCopy(txt);
  }
  function fallbackCopy(txt) {
    try {
      var ta = DOC.createElement('textarea'); ta.value = txt; DOC.body.appendChild(ta); ta.select();
      DOC.execCommand('copy'); DOC.body.removeChild(ta); toast('체크리스트를 복사했습니다.');
    } catch (e) { toast('복사가 막혔습니다. 길게 눌러 직접 복사해 주세요.', true); }
  }

  function navLinks(addr, pt) {
    var q = encodeURIComponent(addr);
    var nm = encodeURIComponent(String(addr).slice(0, 40));
    var out = [];
    if (pt && pt.lat && pt.lng) {
      out.push({ cls: 'nv', label: '🟢 네이버지도 길찾기', href: 'https://map.naver.com/p/directions/-/-/-/' + pt.lng + ',' + pt.lat + ',' + nm + '/-/car' });
      out.push({ cls: 'kk', label: '🟡 카카오맵 길찾기', href: 'https://map.kakao.com/link/to/' + nm + ',' + pt.lat + ',' + pt.lng });
      out.push({ cls: 'tm', label: '🔵 티맵 길찾기(앱)', href: 'tmap://route?goalname=' + nm + '&goalx=' + pt.lng + '&goaly=' + pt.lat });
      out.push({ cls: 'gg', label: '구글 지도 길찾기', href: 'https://www.google.com/maps/dir/?api=1&destination=' + pt.lat + ',' + pt.lng });
    } else {
      out.push({ cls: 'nv', label: '🟢 네이버지도에서 찾기', href: 'https://map.naver.com/p/search/' + q });
      out.push({ cls: 'kk', label: '🟡 카카오맵에서 찾기', href: 'https://map.kakao.com/?q=' + q });
      out.push({ cls: 'gg', label: '구글 지도에서 찾기', href: 'https://www.google.com/maps/search/?api=1&query=' + q });
    }
    out.push({ cls: 'cp', label: '📋 주소 복사', href: '#' });
    return out;
  }
  function renderNav(addr, pt) {
    var box = DOC.getElementById('x4Nav'); if (!box) return;
    box.innerHTML = navLinks(addr, pt).map(function (l) {
      return '<a class="' + l.cls + '" href="' + esc(l.href) + '" target="_blank" rel="noopener" data-href="' + esc(l.href) + '">' + esc(l.label) + '</a>';
    }).join('');
    $$('#x4Nav [data-href="#"]').forEach(function (a) {
      a.onclick = function (ev) {
        ev.preventDefault();
        if (global.navigator && navigator.clipboard) navigator.clipboard.writeText(addr).then(function () { toast('주소를 복사했습니다.'); }, function () { fallbackCopy(addr); });
        else fallbackCopy(addr);
      };
    });
  }

  function loading(html) {
    var out = DOC.getElementById('x4Out');
    if (out) out.innerHTML = '<div class="x4-loading"><span class="x4-spin"></span>' + esc(html) + '</div>';
  }

  function runField(addr, speakAfter) {
    addr = String(addr || '').trim();
    if (addr.length < 2) { toast('주소나 단지명을 넣어 주세요.', true); return; }
    var cq = caseQuery(addr);
    FIELD.addr = addr;
    FIELD.caseInfo = cq;
    try { global.localStorage.setItem('llano_x4_lastaddr', addr); } catch (e) {}
    /* 2026-12-29 — 조회를 시작하면 입력칸을 비웁니다(결과·지도 링크·체크리스트는 FIELD.addr 사용). */
    var input = DOC.getElementById('x4Addr'); if (input) input.value = '';
    renderNav(cq ? cq.caseNo : addr, null);
    loading('「' + (cq ? (cq.court ? cq.court + ' ' : '') + cq.caseNo : addr) + '」 건축물대장·실거래·전월세를 조회하고 있습니다…');
    var h = DOC.getElementById('x4Hint');
    if (h) h.innerHTML = '국토부 건축물대장·실거래·온비드·경매마당을 실시간으로 조회합니다. 실거래는 최근 6개월, 전월세는 최근 3개월 기준입니다. <b>건축물이 없는 순수 토지는 토지 실거래·공시지가로 자동 전환됩니다.</b>';

    /* 2026-12-29 : 사건번호는 공백을 모두 뺀 '2025타경52373' 형식으로만 조회합니다.
       사건번호로는 전월세·좌표 API가 주소를 못 읽으므로, /lookup이 물건 주소를 확정한 뒤 그 지번으로 다시 조회합니다. */
    var lookupURL = '/lookup?addr=' + encodeURIComponent(cq ? cq.caseNo : addr) + '&months=6' + (cq && cq.court ? '&court=' + encodeURIComponent(cq.court) : '');
    var lkP = fetchJSON(lookupURL, { timeout: 30000 }).catch(function () { return null; });
    var restP;
    if (!cq) {
      restP = Promise.all([
        fetchJSON('/rents?addr=' + encodeURIComponent(addr) + '&type=apt&months=3', { timeout: 25000 }).catch(function () { return null; }),
        fetchJSON('/point?addr=' + encodeURIComponent(addr), { timeout: 15000 }).catch(function () { return null; })
      ]);
    } else {
      restP = lkP.then(function (r1) {
        var lk0 = r1 && r1.data;
        var gaddr = (lk0 && lk0.ok) ? resolvedAddrOf(lk0) : '';
        if (!gaddr) return [null, null];
        return Promise.all([
          fetchJSON('/rents?addr=' + encodeURIComponent(gaddr) + '&type=apt&months=3', { timeout: 25000 }).catch(function () { return null; }),
          fetchJSON('/point?addr=' + encodeURIComponent(gaddr), { timeout: 15000 }).catch(function () { return null; })
        ]);
      });
    }
    Promise.all([lkP, restP]).then(function (resAll) {
      var res = [resAll[0], resAll[1] && resAll[1][0], resAll[1] && resAll[1][1]];
      var lk = res[0] && res[0].data, rt = res[1] && res[1].data, pt = res[2] && res[2].data;
      if (!lk || !lk.ok) {
        var out = DOC.getElementById('x4Out');
        if (cq) {
          var msg = (lk && (lk.reason || lk.error)) || '';
          if (out) out.innerHTML = '<div class="x4-card"><h5>⚠ 사건번호 조회</h5><div class="x4-empty"><b>' + esc((cq.court ? cq.court + ' ' : '') + cq.caseNo) + '</b> 사건번호를 확인 중입니다.<br>' + (msg ? esc(msg) + '<br>' : '') +
            '같은 사건번호가 여러 법원에 있을 수 있습니다. <b>법원명과 함께 다시 입력해 주세요.</b> 예: <b>수원지방법원 안산지원 ' + esc(cq.caseNo) + '</b></div></div>' +
            '<div class="x4-nav">' + navLinks(cq.caseNo, null).map(function (l) { return '<a class="' + l.cls + '" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>'; }).join('') + '</div>';
          renderCheck(addr);
          return;
        }
        var why = (lk && (lk.reason || lk.error)) || '주소를 알아보지 못했습니다.';
        if (out) out.innerHTML = '<div class="x4-card"><h5>⚠ 조회 결과</h5><div class="x4-empty">' + esc(why) + '<br>주소를 <b>「시·군·구 + 동 + 번지」</b> 형태로 넣어 주세요. 예: <b>서울 강남구 대치동 316</b></div></div>' +
          '<div class="x4-nav">' + navLinks(addr, null).map(function (l) { return '<a class="' + l.cls + '" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>'; }).join('') + '</div>';
        renderCheck(addr);
        return;
      }
      /* 사건번호로 조회했는데 경매 물건이 없거나 확인된 물건 주소가 조회 주소와 다르면 — 엉뚱한 주소로 그리지 않고 정직하게 안내합니다. */
      if (cq) {
        var au0 = lk.auction || {};
        var a0 = au0.detail || (au0.items && au0.items[0]) || null;
        var gj = String((lk.geo && lk.geo.dong) || '').replace(/\s+/g, '') + String((lk.geo && lk.geo.jibun) || '').replace(/\s+/g, '');
        var aj = a0 ? String((a0.jibunAddr || '') + ' ' + (a0.addr || '')).replace(/\s+/g, '') : '';
        if (!a0 || (gj && aj && aj.indexOf(gj) < 0)) {
          var out2 = DOC.getElementById('x4Out');
          if (out2) out2.innerHTML = '<div class="x4-card"><h5>⚠ 사건번호 조회</h5><div class="x4-empty"><b>' + esc((cq.court ? cq.court + ' ' : '') + cq.caseNo) + '</b> 사건번호를 확인 중입니다.<br>이 사건번호의 경매 물건을 확인하지 못했습니다. <b>법원명과 함께 다시 입력해 주세요.</b> 예: <b>수원지방법원 안산지원 ' + esc(cq.caseNo) + '</b></div></div>';
          renderCheck(addr);
          return;
        }
      }
      FIELD.data = lk; FIELD.rent = rt; FIELD.point = (pt && pt.ok) ? pt : null;
      if (FIELD.point) renderNav(cq ? (resolvedAddrOf(lk) || addr) : addr, FIELD.point);
      renderBrief(lk, rt, addr);
      renderCheck(addr);
      if (speakAfter !== false) speakBrief(lk, rt, addr);
    }).catch(function () {
      var out = DOC.getElementById('x4Out');
      if (out) out.innerHTML = '<div class="x4-card"><h5>⚠ 연결 실패</h5><div class="x4-empty">중계 서버(llano-api)에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.</div></div>';
    });
  }

  function bldgBits(b) {
    var bits = [];
    if (b.platArea) bits.push(['대지면적', num(b.platArea) + '㎡']);
    if (b.totArea) bits.push(['연면적', num(b.totArea) + '㎡']);
    if (b.bcRat) bits.push(['건폐율', b.bcRat + '%']);
    if (b.vlRat) bits.push(['용적률', b.vlRat + '%']);
    if (b.hhldCnt) bits.push(['세대수', num(b.hhldCnt) + '세대']);
    if (b.mainPurps) bits.push(['주용도', b.mainPurps]);
    if (b.useAprDay) bits.push(['사용승인', date8(b.useAprDay)]);
    return bits;
  }

  function tradeRows(list) {
    if (!list || !list.length) return '';
    return '<div class="x4-tblwrap"><table class="x4-trades"><thead><tr><th>계약월</th><th>층</th><th>면적</th><th class="num">금액</th></tr></thead><tbody>' +
      list.slice(0, 5).map(function (r) {
        return '<tr><td>' + esc(ymd(r.ymd).slice(0, 7)) + '</td><td>' + esc(r.floor || '') + '</td><td>' + (r.area ? num(r.area) + '㎡' : '') + '</td><td class="num">' + won(r.amount) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function landBits(LR, pc) {
    var bits = [];
    var j = LR.jibuk || (pc && pc.jibuk) || '';
    var area = num(LR.area || (pc && pc.area));
    var zone = LR.useZone || (pc && pc.useZone) || '';
    var terr = LR.terrain || '';
    var road = LR.roadSide || '';
    var pm2 = num(LR.pricePerM2 || (pc && pc.pricePerM2));
    var val = num(LR.officialValue);
    if (j) bits.push(['지목', j]);
    if (area) bits.push(['필지면적', num(area) + '㎡ (' + (Math.round(area / 3.305785 * 10) / 10) + '평)']);
    if (zone) bits.push(['용도지역', zone]);
    if (terr || road) bits.push(['형상·접면', [terr, road ? road + ' 접면' : ''].filter(Boolean).join(' · ')]);
    if (pm2 > 0) bits.push(['개별공시지가', num(pm2) + '원/㎡' + (val > 0 ? ' → ' + won(val) : '')]);
    return bits;
  }
  /* 배열 중위값 — 인근 감정가 사례의 대표 평당 */
  function medianOf(arr) {
    var a = (arr || []).map(function (v) { return Number(v) || 0; }).filter(function (v) { return v > 0; }).sort(function (x, y) { return x - y; });
    if (!a.length) return 0;
    return Math.round(a[Math.floor((a.length - 1) / 2)]);
  }
  /* 토지 실거래 표 — 아파트 표와 열이 달라 따로 그립니다(지목·평당). */
  function landTradeRows(list) {
    if (!list || !list.length) return '';
    return '<div class="x4-tblwrap"><table class="x4-trades"><thead><tr><th>계약월</th><th>지목</th><th>면적</th><th class="num">금액</th><th class="num">평당</th></tr></thead><tbody>' +
      list.slice(0, 5).map(function (r) {
        return '<tr><td>' + esc(ymd(r.ymd).slice(0, 7)) + '</td><td>' + esc(r.jimok || '—') + '</td><td>' + (num(r.area) ? num(r.area) + '㎡' : '') + '</td><td class="num">' + won(r.amount) + '</td><td class="num">' + won(r.perPyeong) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderBrief(lk, rt, addr) {
    var out = DOC.getElementById('x4Out'); if (!out) return;
    var g = lk.geo || {}, b = lk.bldg || {}, u = lk.unit || {}, t = (lk.trades && lk.trades.apt) || {};
    var sj = t.sameJibun || null, su = t.sameUnit || null, sa = unitTradeStat(t);
    var res = lk.resolved || (lk.geo && lk.geo.resolved) || {};
    var addrRoad = res.roadAddr || (g.roadNm ? (g.roadNm + ' ' + (g.roadNmBonbun || '')) : '');
    var addrJibun = res.jibunAddr || ((g.sigungu && g.sigungu.name ? g.sigungu.name + ' ' : '') + (g.dong || '') + ' ' + (g.bun ? String(parseInt(g.bun, 10)) : '') + (g.ji && g.ji !== '0000' ? '-' + parseInt(g.ji, 10) : ''));

    /* 2026-12-29 : 사건번호는 같은 번호가 여러 법원에 있을 수 있습니다. 조용히 하나만 고르지 않고
       지금 보고 있는 사건과 다른 법원의 같은 번호 사건을 모두 보여 주고, 눌러서 전환하게 합니다. */
    var AU = lk.auction || {};
    var AU0 = AU.detail || (AU.items && AU.items[0]) || AU.item || null;
    var caseNoShown = lk.caseNo || (AU0 && AU0.caseNo) || '';
    var html = '';
    if (AU.ok && AU.items && AU.items.length > 1) {
      html += '<div class="x4-casebar" style="margin:14px 0 0;padding:12px 14px;border:1.5px solid #BBF7D0;background:#F0FDF4;border-radius:14px">' +
        '<div style="font-size:13px;font-weight:900;color:#15803D">⚖️ 사건번호 ' + esc(caseNoShown) + ' — 같은 번호가 ' + AU.items.length + '개 법원에 있습니다</div>' +
        '<div style="font-size:12px;color:#475569;font-weight:700;margin-top:3px">입찰기일이 가까운 진행 사건을 먼저 보여 드립니다. 다른 법원 물건은 눌러서 전환하세요.</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' +
        AU.items.map(function (it, i) {
          var on = (i === 0);
          return '<button type="button" data-x4case="' + esc((it.court || '') + ' ' + (it.caseNo || caseNoShown)) + '" style="text-align:left;cursor:pointer;border:1.5px solid ' + (on ? '#16A34A' : '#CBD5E1') + ';background:' + (on ? '#16A34A' : '#fff') + ';color:' + (on ? '#fff' : '#0F172A') + ';border-radius:10px;padding:7px 10px;font-size:11.5px;font-weight:800;line-height:1.45;max-width:100%">' +
            '<b>' + esc(it.court || '법원 미상') + '</b>' + (on ? ' ✓' : '') +
            (on && it.addr ? '<br>' + esc(String(it.addr).replace(/\s+/g, ' ')) : '') +
            (it.bidDate ? '<br>입찰 ' + esc(it.bidDate) : ' · 입찰기일 없음(종료 추정)') + '</button>';
        }).join('') + '</div></div>';
    }
    html += '<div class="x4-cards">';
    /* 2026-12-10 : 순수 토지(건축물 없음)는 아파트 실거래·전월세가 비어 '빈 화면'처럼 보였습니다.
       현장에서 필요한 순서(필지 → 토지 시세 → 공시지가 → 경매·공매)로 다시 그립니다. */
    var isLand = !!(lk.landMode || (lk.landReport && lk.landReport.mode === 'land'));
    var LR = lk.landReport || {};

    // ① 주소·건물
    var many = (b.ok && (b.buildingCount > 1 || (b.names && b.names.length > 1)));
    var un0 = (u && u.ok && u.unitBldNm) ? u.unitBldNm : '';
    var title = un0 || (many ? (addrJibun || addr) : (b.name || addrJibun || addr));
    if (lk.caseNo && AU0 && AU0.addr && !(b.ok && b.name)) title = String(AU0.addr).replace(/\s+/g, ' ');
    html += '<div class="x4-card"><h5>' + (isLand ? '🏞️ 주소 · 필지' : '🏠 주소 · 건물') + ' <span class="x4-live">공공데이터</span></h5>' +
      '<div class="big">' + esc(title) + '</div>' +
      '<dl>' +
      '<dt>도로명</dt><dd>' + esc(addrRoad || '—') + '</dd>' +
      '<dt>지번</dt><dd>' + esc(addrJibun || addr) + '</dd>' +
      (u && u.ok && u.unitArea ? '<dt>해당 호</dt><dd>' + esc([u.unitBldNm, u.dongNm, u.hoNm].filter(Boolean).join(' ')) + ' · 전용 ' + num(u.unitArea) + '㎡</dd>' : '') +
      (isLand ? landBits(LR, lk.parcel) : bldgBits(b)).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') +
      (many ? '<dt>건물</dt><dd style="font-weight:700;color:#475569">' + esc(String((b.names || []).slice(0, 4).join(' · '))) + ((b.names || []).length > 4 ? ' 외 ' + (b.names.length - 4) + '동' : '') + '</dd>' : '') +
      '</dl>' +
      (isLand ? '<div class="sub" style="margin-top:8px">건축물대장에 건물이 없는 <b>순수 토지</b>입니다. 현장에서 도로 접면(맹지)·지적 경계·배수를 확인하세요.</div>' : '') +
      (many ? '<div class="sub" style="margin-top:8px">이 지번에 건물 ' + b.buildingCount + '동 — 동·호를 함께 넣으면 그 호의 전용면적을 정확히 조회합니다.</div>' : '') +
      '</div>';

    if (isLand) {
      /* ② 토지 시세 — 같은 지번 → 시·군·구 같은 지목(landJongStat) → (표본 없을 때만) 같은 동·리 참고.
         2026-12-30 : 동 전체 전 지목 혼합 평당(442만원/평)을 이 필지 시세로 쓰지 않습니다(AI 추정가와 18배 충돌). */
      var lt = (lk.trades && lk.trades.land) || {};
      var lsj = lt.sameJibun && lt.sameJibun.count ? lt.sameJibun : null;
      var ljib = String(LR.jibuk || (lk.parcel && lk.parcel.jibuk) || '').trim();
      var jongL = null;
      if (!lsj && ljib) {
        var arrJ = (lt.sigunguByJong || []);
        for (var i = 0; i < arrJ.length; i++) { if (arrJ[i] && arrJ[i].name === ljib && Number(arrJ[i].perPyeong) > 0) { jongL = arrJ[i]; break; } }
      }
      var lsame = lsj ? { s: lsj, label: '같은 지번' } : (jongL ? { s: jongL, label: '시·군·구 같은 지목(' + ljib + ')' } : null);
      var lpp = lsame ? (Number(lsame.s.perPyeong) || 0) : (Number(lt.perPyeong) || 0);
      var lcnt = lsame ? (lsame.s.count || 0) : (lt.count || 0);
      html += '<div class="x4-card"><h5>🌾 토지 실거래 <span class="x4-live">국토부 토지</span></h5>' +
        (lpp > 0
          ? '<div class="big">평당 ' + won(lpp) + '</div>' +
            '<div class="sub">' + (lsame ? esc(lsame.label) : '참고(전 지목 혼합 · 다른 지목 포함): 같은 동·리') + ' 중위 · ' + lcnt + '건' + ((!lsame && Number(lt.perPyeongMin)) ? ' · ' + won(lt.perPyeongMin) + '~' + won(lt.perPyeongMax) : '') + (Number(lt.months) ? ' · 최근 ' + num(lt.months) + '개월' : '') + '</div>'
          : '<div class="x4-empty">' + (lt.quota
            ? '국토부 토지 실거래 <b>일일 조회 한도 초과</b> — 오늘은 더 받을 수 없습니다(내일 자동 복구).<br>아래 공시지가·감정가 사례로 판단하세요.'
            : esc(lt.reason || '최근 토지 실거래 신고가 없습니다.')) + '</div>') +
        landTradeRows(lt.recent) +
        '</div>';

      /* ③ 공시지가 · 추정가 — 전월세 대신 토지에서 실제로 쓰는 값 */
      var apL = LR.appraisal || {};
      var rng = apL.refByOfficial || {};
      html += '<div class="x4-card"><h5>🏛️ 공시지가 · 추정가 <span class="x4-live">국가 공부</span></h5>' +
        '<dl>' +
        (num(LR.pricePerM2) ? '<dt>공시지가</dt><dd>' + num(LR.pricePerM2) + '원/㎡' + (LR.priceYear ? ' (' + esc(LR.priceYear) + ')' : '') + '</dd>' : '') +
        (num(LR.officialValue) ? '<dt>공시지가액</dt><dd><b>' + won(LR.officialValue) + '</b></dd>' : '') +
        (apL.ok && num(apL.total) ? '<dt>LLANO 추정가</dt><dd><b>' + won(apL.total) + '</b> <span class="mini">' + esc(apL.methodLabel || apL.method || '') + ' · 신뢰도 ' + esc(apL.confidence || '') + '</span></dd>' : '') +
        (!apL.ok && num(rng.low) ? '<dt>참고범위</dt><dd>' + won(rng.low) + ' ~ ' + won(rng.high) + ' <span class="mini">공시지가 배율</span></dd>' : '') +
        (num((LR.comps || []).length) ? '<dt>인근 감정가</dt><dd>' + (LR.comps || []).length + '건' + ((LR.comps || []).length > 1 ? ' 중위' : '') + ' 평당 ' + won(medianOf((LR.comps || []).map(function (x) { return x.perPyeong; }))) + ' <span class="mini">참고</span></dd>' : '') +
        '</dl><div class="sub">공시지가는 시세의 참고 기준입니다. 실제 매매가는 중개소 호가로 다시 확인하세요.</div>' +
        '</div>';
    } else {
    // ② 매매 실거래
    var head = su ? { label: '같은 평형', s: su } : (sj ? { label: '같은 지번', s: sj } : (sa ? { label: '같은 동 유사 평형(전용 ±30%)', s: sa } : { label: '동 전체(다른 단지·평형 포함)', s: t }));
    var s = head.s || {};
    html += '<div class="x4-card"><h5>💰 매매 실거래 <span class="x4-live">국토부</span></h5>' +
      (t.ok && (s.median || s.count)
        ? '<div class="big">' + won(s.median) + '</div>' +
          '<div class="sub">' + esc(head.label) + ' 중위 실거래 · ' + (s.count || 0) + '건 · 평당 ' + won(s.perPyeong) + (s.avgArea ? ' · 평균 ' + num(s.avgArea) + '㎡' : '') + '</div>'
        : '<div class="x4-empty">최근 6개월 아파트 매매 실거래가 없습니다.' + (t.reason && t.reason !== '생략' ? '<br>' + esc(t.reason) : '') + '</div>') +
      tradeRows(t.recent) +
      '</div>';

    // ③ 전월세
    var rent = rt || {};
    var rj = rent.sameJibun || {};
    var jeon = (rj.jeonse && rj.jeonse.count) ? rj.jeonse : rent.jeonse;
    var wol = (rj.monthly && rj.monthly.count) ? rj.monthly : rent.monthly;
    html += '<div class="x4-card"><h5>🔑 전월세 <span class="x4-live">국토부</span></h5>' +
      (rent.ok
        ? '<dl>' + (jeon ? '<dt>전세</dt><dd>' + won(jeon.medianDeposit) + ' · ' + jeon.count + '건</dd>' : '') +
          (wol ? '<dt>월세</dt><dd>보증금 ' + won(wol.medianDeposit) + ' · 월 ' + won(wol.medianRent) + ' · ' + wol.count + '건</dd>' : '') +
          (rj.avgArea ? '<dt>평균면적</dt><dd>' + num(rj.avgArea) + '㎡</dd>' : '') + '</dl>' +
          '<div class="sub">같은 지번 우선 · 최근 3개월 · ' + esc(rent.label || '아파트') + '</div>'
        : '<div class="x4-empty">' + esc(rent.reason || '전월세 실거래를 불러오지 못했습니다.') + (/신고가 없습니다|거래가 없습니다/.test(String(rent.reason || '')) ? '' : '<br><b>전월세 API는 국토부 활용신청이 따로 필요합니다.</b> 매매 실거래·건축물대장은 위에 그대로 나옵니다.') + '</div>') +
      '</div>';
    }

    // ④ 공매·경매
    var ob = lk.onbid || {}, au = lk.auction || {};
    var a0 = AU0 || au.detail || (au.items && au.items[0]) || au.item || null;
    var hasAuction = (ob.ok && ob.items && ob.items.length) || !!(a0 && (a0.caseNo || a0.addr));
    html += '<div class="x4-card"><h5>⚖️ 공매 · 경매</h5>' +
      (hasAuction
        ? '<dl>' +
          (a0 ? '<dt>경매</dt><dd>' + esc(a0.caseNo || '') + (a0.court ? ' · ' + esc(a0.court) : '') + '</dd>' +
            (a0.addr ? '<dt>물건</dt><dd>' + esc(String(a0.addr).replace(/\s+/g, ' ')) + '</dd>' : '') +
            (a0.use ? '<dt>용도</dt><dd>' + esc(a0.use) + '</dd>' : '') +
            (num(a0.appraisal) ? '<dt>감정가</dt><dd>' + won(a0.appraisal) + '</dd>' : '') +
            '<dt>최저가</dt><dd><b>' + won(a0.low || a0.minBid) + '</b>' + (a0.bidDate ? ' · 입찰일 ' + esc(a0.bidDate) : ' · 입찰기일 없음(종료 추정)') + '</dd>' : '') +
          (ob.ok && ob.items && ob.items.length ? '<dt>온비드</dt><dd>' + esc(String(ob.items[0].name || '').slice(0, 30)) + ' · 감정 ' + won(ob.items[0].appraisal) + ' · 최저 ' + won(ob.items[0].lowBid) + '</dd>' : '') +
          '</dl><div class="sub">입찰 전 매각물건명세서·등기부 원문을 다시 확인하세요.</div>'
        : '<div class="x4-empty">이 주소의 진행 중인 공매·경매 물건이 확인되지 않았습니다.</div>') +
      '</div>';

    html += '</div>';

    // TTS 바
    html += '<div class="x4-tts"><span class="x4-tts-txt" id="x4TtsTxt">🔊 핵심 요약을 음성으로 들려드립니다.</span>' +
      '<button type="button" id="x4Replay" class="on">🔊 다시 듣기</button>' +
      '<button type="button" id="x4TtsOff">🔇 음성 끄기</button></div>';

    out.innerHTML = html;
    $$('[data-x4case]', out).forEach(function (b) {
      b.onclick = function () { runField(b.getAttribute('data-x4case'), true); };
    });
    var replay = DOC.getElementById('x4Replay');
    if (replay) replay.onclick = function () { speakBrief(FIELD.data, FIELD.rent, FIELD.addr, true); };
    var off = DOC.getElementById('x4TtsOff');
    if (off) {
      off.className = FIELD.ttsOn ? '' : 'on';
      off.textContent = FIELD.ttsOn ? '🔇 음성 끄기' : '🔊 음성 켜기';
      off.onclick = function () {
        FIELD.ttsOn = !FIELD.ttsOn;
        if (!FIELD.ttsOn && global.speechSynthesis) try { global.speechSynthesis.cancel(); } catch (e) {}
        off.className = FIELD.ttsOn ? '' : 'on';
        off.textContent = FIELD.ttsOn ? '🔇 음성 끄기' : '🔊 음성 켜기';
        toast(FIELD.ttsOn ? '음성 안내를 켰습니다.' : '음성 안내를 껐습니다.');
      };
    }
  }

  function briefText(lk, rt, addr) {
    if (!lk || !lk.ok) return addr + ' 정보를 찾지 못했습니다.';
    var b = lk.bldg || {}, t = (lk.trades && lk.trades.apt) || {};
    /* 2026-12-10 : 순수 토지는 아파트 실거래·전월세가 없어 브리핑도 빈 문장이었습니다. */
    if (lk.landMode || (lk.landReport && lk.landReport.mode === 'land')) {
      var LR = lk.landReport || {};
      var lt = (lk.trades && lk.trades.land) || {};
      var lp = ['속 토지 현장 브리핑입니다.'];
      lp.push(String(LR.addr || addr) + '.');
      if (LR.jibuk) lp.push('지목 ' + LR.jibuk + '.');
      if (num(LR.area)) lp.push('면적 ' + num(LR.area) + '제곱미터, ' + (Math.round(num(LR.area) / 3.305785 * 10) / 10) + '평.');
      if (LR.useZone) lp.push('용도지역 ' + LR.useZone + '.');
      if (num(LR.pricePerM2)) lp.push('개별공시지가 제곱미터당 ' + num(LR.pricePerM2) + '원' + (num(LR.officialValue) ? ', 공시지가액 ' + won(LR.officialValue) : '') + '.');
      var ljS = null;
      if (LR.jibuk) {
        var _ja = (lt.sigunguByJong || []);
        for (var _ji = 0; _ji < _ja.length; _ji++) { if (_ja[_ji] && _ja[_ji].name === LR.jibuk && Number(_ja[_ji].perPyeong) > 0) { ljS = _ja[_ji]; break; } }
      }
      if (ljS) lp.push('시군구 같은 지목 ' + LR.jibuk + ' 토지 실거래 중위 평당 ' + won(ljS.perPyeong) + ', ' + (ljS.count || 0) + '건.');
      if (lt.ok && Number(lt.perPyeong) > 0) lp.push((ljS ? '참고로 같은 동리 전체 전 지목 혼합 중위 평당 ' : '같은 동리 토지 실거래 중위 평당 ') + won(lt.perPyeong) + ', ' + (lt.count || 0) + '건.');
      else if (lt.quota) lp.push('토지 실거래는 국토부 일일 조회 한도를 넘어 오늘 받지 못했습니다.');
      var apL = LR.appraisal || {};
      if (apL.ok && num(apL.total)) lp.push('LLANO 토지 추정가 ' + won(apL.total) + '.');
      lp.push('현장에서 도로 접면과 맹지 여부, 지적 경계를 확인하세요.');
      return lp.join(' ');
    }
    var s = unitTradeStat(t) || {};
    var parts = [];
    parts.push('현장 브리핑입니다.');
    var un = (lk.unit && lk.unit.ok && lk.unit.unitBldNm) ? lk.unit.unitBldNm + ' ' + (lk.unit.dongNm || '') + ' ' + (lk.unit.hoNm || '') : '';
    parts.push(String(un || b.name || addr) + '.');
    if (b.useAprDay) parts.push(date8(b.useAprDay).slice(0, 4) + '년 준공.');
    if (b.hhldCnt) parts.push(num(b.hhldCnt) + '세대.');
    if (b.mainPurps) parts.push('용도는 ' + b.mainPurps + '.');
    if (b.totArea) parts.push('연면적 ' + num(b.totArea) + '제곱미터.');
    if (t.ok && s && s.median) parts.push((s === t.sameArea ? '같은 동 유사 평형(전용 ±30%) 매매 실거래 중위 ' : '최근 매매 실거래 중위 ') + won(s.median) + ', ' + s.count + '건.');
    if (s && s.perPyeong) parts.push('평당 ' + won(s.perPyeong) + '.');
    if (rt && rt.ok) {
      var rj = rt.sameJibun || {};
      var jeon = (rj.jeonse && rj.jeonse.count) ? rj.jeonse : rt.jeonse;
      var wol = (rj.monthly && rj.monthly.count) ? rj.monthly : rt.monthly;
      if (jeon) parts.push('전세 중위 ' + won(jeon.medianDeposit) + '.');
      if (wol) parts.push('월세는 보증금 ' + won(wol.medianDeposit) + ', 월 ' + won(wol.medianRent) + '.');
    }
    parts.push('현장 체크리스트로 채광·누수·수압을 확인하세요.');
    return parts.join(' ');
  }

  function speakBrief(lk, rt, addr, force) {
    var txt = briefText(lk, rt, addr);
    var bar = DOC.getElementById('x4TtsTxt');
    if (bar) bar.textContent = '🔊 ' + txt.slice(0, 90) + (txt.length > 90 ? '…' : '');
    if (!FIELD.ttsOn && !force) return;
    if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(txt);
      u.lang = 'ko-KR'; u.rate = 1.02; u.pitch = 1;
      global.speechSynthesis.speak(u);
    } catch (e) { /* 무시 */ }
  }

  /* ═══════════════════════════════════════════════════════════════════
     ④ 음성 질문
     ═══════════════════════════════════════════════════════════════════ */
  var SR = global.SpeechRecognition || global.webkitSpeechRecognition;
  var REC = null;

  function cleanSpeech(txt) {
    var s = String(txt || '').replace(/[.。]/g, ' ').trim();
    s = s.replace(/^(알려줘|조회해줘|검색해줘|찾아줘|말해줘|브리핑해줘)\s*/g, '');
    s = s.replace(/\s*(알려줘|조회해줘|검색해줘|찾아줘|레포트|브리핑|어때|어떻게|좀)$/g, '');
    s = s.replace(/아파트$/, '아파트').replace(/\s+/g, ' ').trim();
    return s;
  }

  function startVoice(seed) {
    if (!SR) { toast('이 브라우저는 음성 인식을 지원하지 않습니다. Chrome·Safari 최신 버전에서 사용해 주세요.', true); return; }
    var mask = buildField(); mask.style.display = 'flex';
    var mic = DOC.getElementById('x4Mic');
    if (REC) { try { REC.abort(); } catch (e) {} REC = null; }
    try {
      REC = new SR();
      REC.lang = 'ko-KR';
      REC.interimResults = true;
      REC.maxAlternatives = 1;
      var got = '';
      if (mic) { mic.classList.add('rec'); mic.textContent = '🎙️ 듣는 중…'; }
      var hint = DOC.getElementById('x4Hint');
      if (hint) hint.innerHTML = '🎙️ 주소나 단지명을 말씀하세요. 예: <b>「대치동 은마아파트」</b>';
      REC.onresult = function (ev) {
        var txt = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
        got = txt;
        var input = DOC.getElementById('x4Addr');
        if (input && txt) input.value = cleanSpeech(txt);
        if (ev.results[ev.results.length - 1].isFinal) {
          if (mic) { mic.classList.remove('rec'); mic.textContent = '🎙️ 말로 찾기'; }
          var q = cleanSpeech(got);
          if (q) { toast('🎙️ 「' + q + '」 조회합니다.'); runField(q, true); }
        }
      };
      REC.onerror = function (e) {
        if (mic) { mic.classList.remove('rec'); mic.textContent = '🎙️ 말로 찾기'; }
        var msg = (e && e.error === 'not-allowed') ? '마이크 권한을 허용해 주세요.' : ((e && e.error === 'no-speech') ? '소리가 들리지 않았습니다. 다시 말씀해 주세요.' : '음성 인식을 시작하지 못했습니다. 주소를 직접 입력해 주세요.');
        toast(msg, true);
      };
      REC.onend = function () {
        if (mic) { mic.classList.remove('rec'); mic.textContent = '🎙️ 말로 찾기'; }
        REC = null;
      };
      REC.start();
    } catch (e) {
      if (mic) { mic.classList.remove('rec'); mic.textContent = '🎙️ 말로 찾기'; }
      toast('음성 인식을 시작하지 못했습니다. 주소를 직접 입력해 주세요.', true);
    }
  }

  /* ═══════════════════════════════════════════════════════════════════
     ⑤ 관리자 실시간 접수함 (index.html#adminView)
     ═══════════════════════════════════════════════════════════════════ */
  var ADMIN = { leads: [], loadedAt: 0, timer: null };

  function leadTypeName(t) {
    return TYPE_LABEL[t] || ({ apply: '24시 의뢰', quick: '급매 등록', loan: '담보 진단', coinvest: '공동투자', member: '정회원 신청' })[t] || t || '접수';
  }
  function leadStatusLabel(s) { return ({ wait: '대기', review: '검토중', done: '완료', approved: '정회원 승인' })[s] || '대기'; }

  function mountAdmin() {
    var tabs = DOC.getElementById('adminTabs');
    if (!tabs || tabs.querySelector('[data-tab="leads"]')) return;
    var b = DOC.createElement('button');
    b.setAttribute('data-tab', 'leads');
    b.className = 'x4-admin-tab';
    b.textContent = '⑤ 실시간 고객 접수함';
    tabs.appendChild(b);
    var panel = DOC.createElement('div');
    panel.className = 'adp';
    panel.id = 'tab-leads';
    panel.innerHTML =
      '<div class="x4-leads">' +
      '<div class="x4-leads-top"><h3>실시간 고객 접수함 (서버 DB)</h3><span class="x4-live">LIVE</span><span class="x4-sp"></span>' +
      '<span class="x4-newpill" id="x4NewPill">새 접수 없음</span>' +
      '<button type="button" class="btn btn-line btn-sm" id="x4LeadReload">새로고침</button></div>' +
      '<div class="x4-stat4"><div><span>전체 접수</span><b id="x4StTotal">0</b></div><div><span>대기</span><b id="x4StWait">0</b></div><div><span>검토중</span><b id="x4StReview">0</b></div><div><span>완료</span><b id="x4StDone">0</b></div></div>' +
      '<div id="x4LeadList"><div class="x4-loading"><span class="x4-spin"></span>서버에서 접수 목록을 불러오고 있습니다…</div></div>' +
      '<div class="x4-admin-note">외부 고객이 다른 기기에서 급매·담보·공동투자·24시 의뢰·정회원 신청을 접수하면 <b>llano-api 서버(KV)</b>에 저장되고 이 화면에 즉시 나타납니다. 상태 버튼을 누르면 서버에 바로 반영됩니다. 30초마다 자동 새로고침합니다.</div>' +
      '</div>';
    var wrap = tabs.parentNode;
    var cfg = wrap.querySelector('#tab-config');
    if (cfg && cfg.parentNode) cfg.parentNode.insertBefore(panel, cfg.nextSibling);
    else wrap.appendChild(panel);

    b.onclick = function () {
      $$('#adminTabs button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      $$('.adp', wrap).forEach(function (p) { p.classList.toggle('on', p.id === 'tab-leads'); });
      loadLeads(true);
      markSeen();
    };
    var rb = panel.querySelector('#x4LeadReload');
    if (rb) rb.onclick = function () { loadLeads(true); };
    if (ADMIN.timer) clearInterval(ADMIN.timer);
    ADMIN.timer = setInterval(function () {
      var p2 = DOC.getElementById('tab-leads');
      if (p2 && p2.classList.contains('on')) loadLeads(false);
    }, 30000);
  }

  function leadRow(l) {
    var when = String(l.at || '').replace('T', ' ').slice(5, 16);
    var bits = [];
    if (l.addr) bits.push('<span class="k">주소</span>' + esc(l.addr));
    if (l.caseNo) bits.push('<span class="k">사건/지역</span>' + esc(l.caseNo));
    if (l.budget) bits.push('<span class="k">예산</span>' + esc(l.budget));
    if (l.amount) bits.push('<span class="k">금액</span>' + esc(l.amount));
    if (l.product) bits.push('<span class="k">상품</span>' + esc(l.product));
    if (l.memo) bits.push('<span class="k">내용</span>' + esc(l.memo));
    var tel = String(l.contact || '').replace(/[^0-9+]/g, '');
    var isMemberLead = !!MEMBER_TYPES[l.type];
    var approveBtn = !isMemberLead ? '' :
      (l.status !== 'approved'
        ? '<button type="button" data-approve="1" style="background:#15803D;color:#fff;border-color:#15803D">✅ 정회원 승인</button>'
        : '<span class="x4-mcode">정회원 ' + esc(l.memberCode || '') + '</span>');
    return '<div class="x4-lead-row ' + esc(l.status || 'wait') + '" data-id="' + esc(l.id) + '">' +
      '<div class="x4-lead-h"><span class="ty">' + esc(leadTypeName(l.type)) + '</span><b>' + esc(l.name || '이름 없음') + '</b>' +
      '<span class="rc">' + esc(l.receipt || l.id) + '</span><span class="at">' + esc(when) + '</span></div>' +
      '<div class="x4-lead-b"><span class="k">연락처</span>' + esc((l.contactType ? l.contactType + ' · ' : '') + (l.contact || '')) +
      (bits.length ? '<br>' + bits.join(' &nbsp;·&nbsp; ') : '') + '</div>' +
      '<div class="x4-lead-f">' +
      ['wait', 'review', 'done'].map(function (s) {
        return '<button type="button" data-set="' + s + '" class="' + ((l.status || 'wait') === s ? 'on' : '') + '">' + leadStatusLabel(s) + '</button>';
      }).join('') +
      approveBtn +
      (tel.length >= 7 ? '<a href="tel:' + esc(tel) + '">📞 전화</a>' : '') +
      '<button type="button" class="del" data-del="1">삭제</button>' +
      '</div></div>';
  }

  function renderLeads() {
    var list = DOC.getElementById('x4LeadList');
    if (!list) return;
    var st = { total: ADMIN.leads.length, wait: 0, review: 0, done: 0 };
    ADMIN.leads.forEach(function (l) { var k = l.status || 'wait'; if (st[k] != null) st[k]++; });
    var set = function (id, v) { var e = DOC.getElementById(id); if (e) e.textContent = v; };
    set('x4StTotal', st.total); set('x4StWait', st.wait); set('x4StReview', st.review); set('x4StDone', st.done);
    if (!ADMIN.leads.length) {
      list.innerHTML = '<div class="x4-leads-empty">아직 서버에 저장된 접수가 없습니다.<br>고객이 급매·담보·공동투자·24시 의뢰·정회원 신청을 넣으면 여기에 바로 쌓입니다.</div>';
      return;
    }
    list.innerHTML = ADMIN.leads.map(leadRow).join('');
    $$('#x4LeadList [data-set]').forEach(function (b) {
      b.onclick = function () {
        var row = b.closest('.x4-lead-row'); if (!row) return;
        var id = row.getAttribute('data-id');
        var next = b.getAttribute('data-set');
        setLeadStatus(id, next);
      };
    });
    $$('#x4LeadList [data-approve]').forEach(function (b) {
      b.onclick = function () {
        var row = b.closest('.x4-lead-row'); if (!row) return;
        var id = row.getAttribute('data-id');
        if (!global.confirm('이 신청을 정회원으로 승인할까요? 승인하면 회원코드가 발급되고 신청자 화면에서 정회원이 열립니다.')) return;
        b.disabled = true; b.textContent = '승인 중…';
        fetchJSON('/admin/leads', { method: 'PATCH', headers: { 'X-Admin-Pin': adminPin() }, body: JSON.stringify({ id: id, status: 'approved' }), timeout: 15000 })
          .then(function (r) {
            if (r.ok && r.data && r.data.ok) {
              toast('✅ 정회원 승인 완료 · 회원코드 ' + ((r.data.memberCode) || ''));
              loadLeads(true);
            } else { b.disabled = false; b.textContent = '✅ 정회원 승인'; toast((r.data && r.data.message) || '승인하지 못했습니다.', true); }
          }).catch(function () { b.disabled = false; b.textContent = '✅ 정회원 승인'; toast('서버에 연결하지 못했습니다.', true); });
      };
    });
    $$('#x4LeadList [data-del]').forEach(function (b) {
      b.onclick = function () {
        var row = b.closest('.x4-lead-row'); if (!row) return;
        var id = row.getAttribute('data-id');
        if (!global.confirm('이 접수를 서버에서 삭제할까요? 되돌릴 수 없습니다.')) return;
        fetchJSON('/admin/leads?id=' + encodeURIComponent(id), { method: 'DELETE', headers: { 'X-Admin-Pin': adminPin() } })
          .then(function (r) {
            if (r.ok && r.data && r.data.ok) { toast('접수를 삭제했습니다.'); loadLeads(true); }
            else toast((r.data && r.data.message) || '삭제하지 못했습니다.', true);
          }).catch(function () { toast('서버에 연결하지 못했습니다.', true); });
      };
    });
  }

  function adminPin() {
    /* 이 창에서 로그인한 PIN 만 씁니다(기본값 없음 → 소스만 보고는 관리자 API 를 부를 수 없습니다). */
    try {
      var p = global.sessionStorage.getItem('llano_x4_pin');
      if (p) return String(p);
    } catch (e) {}
    try {
      if (global.LLANO_AUTH && global.LLANO_AUTH.adminToken && global.LLANO_AUTH.adminToken()) return '';
    } catch (e2) {}
    return '';
  }

  function loadLeads(showSpinner) {
    var list = DOC.getElementById('x4LeadList');
    if (showSpinner && list) list.innerHTML = '<div class="x4-loading"><span class="x4-spin"></span>서버에서 접수 목록을 불러오고 있습니다…</div>';
    fetchJSON('/admin/leads', { headers: { 'X-Admin-Pin': adminPin() }, timeout: 15000 }).then(function (r) {
      if (r.status === 401) {
        if (list) list.innerHTML = '<div class="x4-leads-empty">관리자 PIN이 서버와 맞지 않습니다.<br>관리자 PIN을 다시 확인해 주세요.</div>';
        return;
      }
      if (!r.data || !r.data.ok) {
        if (list) list.innerHTML = '<div class="x4-leads-empty">' + esc((r.data && (r.data.message || r.data.error)) || '접수 목록을 불러오지 못했습니다.') + '</div>';
        return;
      }
      ADMIN.leads = r.data.leads || [];
      ADMIN.loadedAt = Date.now();
      renderLeads();
      try {
        var n = newLeadsCount();
        paintNewBadge(n);
        if (!showSpinner && n > ADMIN.lastNotified && ADMIN.lastNotified >= 0) {
          toast('🔔 새 접수 ' + n + '건이 들어왔습니다.');
        }
        ADMIN.lastNotified = n;
      } catch (e) { /* 무시 */ }
    }).catch(function () {
      if (list) list.innerHTML = '<div class="x4-leads-empty">중계 서버(llano-api)에 연결하지 못했습니다.<br>잠시 뒤 <b>새로고침</b>을 눌러 주세요.</div>';
    });
  }

  function setLeadStatus(id, status) {
    fetchJSON('/admin/leads', { method: 'PATCH', headers: { 'X-Admin-Pin': adminPin() }, body: JSON.stringify({ id: id, status: status }), timeout: 15000 })
      .then(function (r) {
        if (r.ok && r.data && r.data.ok) {
          var i = ADMIN.leads.findIndex(function (x) { return x.id === id; });
          if (i >= 0) ADMIN.leads[i] = r.data.lead;
          renderLeads();
          toast('상태를 「' + leadStatusLabel(status) + '」로 바꿨습니다.');
        } else toast((r.data && r.data.message) || '상태를 바꾸지 못했습니다.', true);
      }).catch(function () { toast('서버에 연결하지 못했습니다.', true); });
  }

  /* ═══════════════════════════════════════════════════════════════════
     ⑥ 정회원 10초 결제 · 공식 접수증 · 새 접수 알림 (2026-12-04)
     ═══════════════════════════════════════════════════════════════════ */
  var PAY = {
    bank: '카카오뱅크', account: '3333-28-6555156', holder: '라노',
    price: '19,000원', priceNum: 19000, listPrice: '49,000원', seats: 30,
    mail: 'llanodiscovery@naver.com',
    tel: '02-2066-1970'
  };
  /* 결제 링크 — 토스페이먼츠 · 카카오페이 · 페이앱/결제선생 등 실제 결제 URL이 생기면
     아래 세 칸에 넣고 배포하면 결제창 버튼이 그 링크로 바로 열립니다. 비어 있으면
     「카드 결제 요청 접수 → 담당자가 링크·전화 안내」로 동작합니다(결제 완료처럼 보이게 하지 않습니다). */
  var PAY_LINKS = { card: '', toss: '', kakao: '' };
  (function () {
    var src = null;
    try { src = global.LLANO_PAY_LINKS || null; } catch (e) {}
    if (src && typeof src === 'object') {
      ['card', 'toss', 'kakao'].forEach(function (k) { if (src[k]) PAY_LINKS[k] = String(src[k]); });
    }
  })();
  var TYPE_LABEL = {
    apply: '24시 분석 의뢰', quick: '급매물 등록', loan: '담보 자금 상담',
    coinvest: '공동투자 관심 접수', member: '정회원 신청', memberpay: '정회원 입금 확인',
    cardpay: '정회원 카드결제 요청', callpay: '정회원 전화가입 요청',
    upgrade: '정회원 전환 (1건 이용권 차액 13,100원)',
    counsel: '1:1 상담 신청', doc: '서류 작성 의뢰', partner: '제휴 중개사 등록'
  };
  var TYPE_REPLY = {
    memberpay: '입금 확인 후 1시간 이내(밤 10시 이후·휴일은 다음 영업일 오전)에 정회원 이용 링크를 문자로 보내 드립니다.',
    member: '입금 확인 후 1시간 이내(밤 10시 이후·휴일은 다음 영업일 오전)에 정회원 이용 링크를 문자로 보내 드립니다.',
    cardpay: '담당자가 바로 연락해 카드 결제 링크를 문자로 보내 드립니다(보통 1시간 이내, 밤 10시 이후·휴일은 다음 영업일 오전). 결제 링크를 받으신 뒤 결제하시면 됩니다.',
    callpay: '담당자가 바로 전화드려 결제 방법을 하나씩 안내합니다(보통 1시간 이내, 밤 10시 이후·휴일은 다음 영업일 오전).',
    quick: '담당자가 매물 내용을 확인한 뒤 24시간 이내에 연락드립니다.',
    loan: '제휴 금융기관 조건과 비교해 영업일 기준 1~2일 이내에 연락드립니다.',
    coinvest: '조건이 맞는 물건이 확인되는 대로 순서대로 연락드립니다.',
    partner: '등록 내용을 확인한 뒤 24시간 이내에 안내 문자를 보내 드립니다.',
    doc: '접수 내용을 확인한 뒤 영업일 기준 24시간 이내에 연락드립니다.',
    counsel: '영업일 기준 24시간 이내에 담당자가 연락드립니다.',
    single: '5,900원 입금을 확인하면 이 1건이 바로 열립니다 — 보통 1~3분(24시간 자동).',
    upgrade: '차액 13,100원 입금을 확인하면 정회원(30일)으로 자동 전환됩니다 — 보통 1~3분, 늦어도 10분 안에 이 접수번호로 열립니다(24시간 자동).',
    apply: '접수 순서대로 영업일 기준 24시간 이내에 담당자가 연락드립니다.'
  };

  function copyText2(txt) {
    txt = String(txt == null ? '' : txt);
    return new Promise(function (resolve) {
      try {
        if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { resolve(true); }, function () { resolve(fallbackCopy2(txt)); });
          return;
        }
      } catch (e) { /* 무시 */ }
      resolve(fallbackCopy2(txt));
    });
  }
  function fallbackCopy2(txt) {
    try {
      var ta = DOC.createElement('textarea');
      ta.value = txt;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      DOC.body.appendChild(ta); ta.select();
      var ok = DOC.execCommand('copy');
      DOC.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function kstText(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    try {
      return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return String(iso || ''); }
  }

  function payMask() { return DOC.getElementById('x4PayMask'); }
  /* 결제창만 닫습니다 — 방금 뜬 공식 접수증(#x4RcMask)은 남겨 둡니다. */
  function closePayCard() {
    var m = payMask();
    if (m && m.parentNode) m.parentNode.removeChild(m);
    if (!DOC.getElementById('x4RcMask')) { try { DOC.body.classList.remove('no-scroll'); } catch (e) {} }
  }
  function closePay() {
    var m = payMask();
    if (m && m.parentNode) m.parentNode.removeChild(m);
    var r = DOC.getElementById('x4RcMask');
    if (r && r.parentNode) r.parentNode.removeChild(r);
    try { DOC.body.classList.remove('no-scroll'); } catch (e) {}
  }

  /* ── 정회원 10초 결제 — 카드 · 무통장 · 전화 (어르신도 한눈에) ──
     2026-12-10 · opts.upgrade = {passCode, paid, due} 이면 「1건 이용권(5,900원) 차액 13,100원 전환」
     모드로 열립니다 — 금액 안내·무통장 입금 금액·요청 메모가 모두 차액으로 채워집니다. */
  var UP = null;
  function openUpgrade(info) {
    info = info || {};
    var paid = Number(info.paid) || 5900;
    var due = Number(info.due) || (PAY.priceNum - paid);
    return openPay('', { upgrade: { passCode: String(info.passCode || ''), paid: paid, due: due, addr: String(info.addr || '') } });
  }
  function upMemoHead(up) {
    return '1건 이용권(' + (up.code || 'LN-ONE') + ') 5,900원 차액 ' + num(up.due) + '원 전환 신청';
  }

  function openPay(reason, opts) {
    closePay();
    UP = null;
    var opt = opts || {};
    if (opt.upgrade) {
      var dueN = Number(opt.upgrade.due) || (PAY.priceNum - (Number(opt.upgrade.paid) || 5900));
      if (dueN > 0) UP = { code: String(opt.upgrade.passCode || ''), paid: Number(opt.upgrade.paid) || 5900, due: dueN, addr: String(opt.upgrade.addr || '') };
    }
    var up = UP;
    var priceText = up ? num(up.due) + '원' : PAY.price;          // 화면에 보이는 결제 금액
    var payNum = up ? up.due : PAY.priceNum;
    var headTitle = up ? ('정회원 전환 · 차액 ' + priceText) : '정회원 결제';
    var headBadge = up ? '1건 이용권 5,900원 인정' : ('얼리버드 · 선착순 ' + PAY.seats + '명');
    var priceBox = up
      ? '<div class="x4-pay-price"><b>' + priceText + '</b><s>정회원 첫 달 ' + PAY.price + '</s>' +
          '<span>오늘 낸 <b class="up-em">5,900원 빼고 ' + priceText + '만</b> 더 내시면 한 달 무제한 정회원으로 바로 전환됩니다 · 다음 달부터 월 ' + PAY.listPrice + ' · 언제든 해지</span>' +
          (up.code ? '<span style="color:#065F46">🎫 1건 이용권 <b class="up-em" style="color:#065F46">' + esc(up.code) + '</b> — 그 5,900원을 그대로 인정해 드립니다</span>' : '') + '</div>'
      : '<div class="x4-pay-price"><b>' + PAY.price + '</b><s>정가 월 ' + PAY.listPrice + '</s>' +
          '<span>얼리버드 첫 달 ' + PAY.price + ' · 다음 달부터 월 ' + PAY.listPrice + ' · 언제든 해지</span></div>';
    var m = DOC.createElement('div');
    m.className = 'x4-pay-mask';
    m.id = 'x4PayMask';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', '정회원 결제');
    var mini = '';
    if (PAY_LINKS.toss) mini += '<a class="x4-pick-mini toss" href="' + esc(PAY_LINKS.toss) + '" target="_blank" rel="noopener">토스로 결제 →</a>';
    if (PAY_LINKS.kakao) mini += '<a class="x4-pick-mini kakao" href="' + esc(PAY_LINKS.kakao) + '" target="_blank" rel="noopener">카카오페이로 결제 →</a>';
    m.innerHTML =
      '<div class="x4-pay"' + (up ? ' data-up="1"' : '') + '>' +
      '<div class="x4-pay-h"><span class="x4-pay-badge">' + esc(headBadge) + '</span><b>' + esc(headTitle) + '</b>' +
        '<button type="button" class="x4-pay-x" data-pay="close" aria-label="닫기">닫기 ✕</button></div>' +
      '<div class="x4-pay-b">' +
        (reason ? '<div class="x4-pay-why">🔒 <b>' + esc(String(reason)) + '</b>은(는) 정회원 전용 기능입니다. 결제 확인 후 바로 열립니다.</div>' : '') +
        priceBox +

        /* ① 결제 방법 고르기 */
        '<div class="x4-step" id="x4StepPick">' +
          '<div class="x4-pick-h">💡 결제 방법을 하나만 골라 주세요</div>' +
          '<button type="button" class="x4-pick card" data-pick="card"><span class="x4-pick-ic">💳</span>' +
            '<span class="x4-pick-tx"><b>신용 · 체크카드</b><em>카드로 결제 — 결제 링크를 문자로 보내 드립니다</em></span><span class="x4-pick-go">›</span></button>' +
          '<button type="button" class="x4-pick bank" data-pick="bank"><span class="x4-pick-ic">🏦</span>' +
            '<span class="x4-pick-tx"><b>무통장 입금' + (up ? ' — ' + priceText + '만' : '') + '</b><em>' + esc(PAY.bank) + ' ' + esc(PAY.account) + ' (예금주 ' + esc(PAY.holder) + ')' + (up ? ' · 보낼 금액 ' + priceText : '') + '</em></span><span class="x4-pick-go">›</span></button>' +
          '<button type="button" class="x4-pick call" data-pick="call"><span class="x4-pick-ic">📞</span>' +
            '<span class="x4-pick-tx"><b>전화로 가입 · 결제</b><em>연락처만 남기면 담당자가 전화로 하나씩 안내합니다</em></span><span class="x4-pick-go">›</span></button>' +
          (mini ? '<div class="x4-pick-minirow">' + mini + '</div>' : '') +
          '<div class="x4-pay-note">카드·간편결제는 결제 링크로 안내합니다. 결제가 끝나면 담당자가 확인하고 정회원을 열어 드립니다.</div>' +
          '<div class="x4-pay-note" style="color:#065F46;font-weight:800">무통장 입금은 입금 후 1~3분 내 자동 열림 · 카드·네이버페이 결제는 스마트스토어 결제 후 주문번호를 입력하거나 확인 요청 시 바로 열립니다.</div>' +
          '<div class="x4-pay-foot" style="margin-top:9px">이미 입금하셨나요? ' +
            '<button type="button" data-pay="check" style="border:0;background:transparent;color:#1D4ED8;font-family:inherit;font-size:12px;font-weight:900;text-decoration:underline;cursor:pointer;padding:0">접수번호로 정회원 열기 ›</button></div>' +
          /* 2026-12-17 — 스마트스토어(라노라이프)에서 카드·네이버페이로 결제한 분: 주문번호만으로 바로 열기 */
          '<div class="x4-pay-foot" style="margin-top:6px">스마트스토어에서 결제하셨나요? ' +
            '<button type="button" data-nvclaim data-nvref="" style="border:0;background:transparent;color:#0B7A3B;font-family:inherit;font-size:12px;font-weight:900;text-decoration:underline;cursor:pointer;padding:0">주문번호로 결제 확인 ›</button></div>' +
        '</div>' +

        /* 이미 입금한 분 — 접수번호로 정회원 열기 */
        '<div class="x4-step hidden" id="x4StepCheck">' +
          '<button type="button" class="x4-back" data-pick="back">← 결제 방법 다시 고르기</button>' +
          '<div class="x4-pick-h">🔄 접수번호로 정회원 열기</div>' +
          '<div class="x4-acct-pending" style="background:#EFF6FF;border-color:#BFDBFE;color:#1E3A8A">입금 후 받으신 <b>공식 접수번호</b>(예: LN-20261204-AB12)를 넣으면 정회원이 열립니다.</div>' +
          '<div class="x4-pay-form"><label>공식 접수번호<input type="text" id="x4ckRef" placeholder="LN-20261204-AB12" autocomplete="off"></label>' +
          '<div class="x4-pay-err" id="x4ckErr" aria-live="polite"></div>' +
          '<button type="button" class="x4-pay-submit" id="x4ckGo">🔄 정회원 열기</button></div>' +
        '</div>' +

        /* ② 카드 결제 */
        '<div class="x4-step hidden" id="x4StepCard">' +
          '<button type="button" class="x4-back" data-pick="back">← 결제 방법 다시 고르기</button>' +
          '<div class="x4-pick-h">💳 신용 · 체크카드 결제</div>' +
          (PAY_LINKS.card
            ? '<div class="x4-acct"><div class="x4-acct-k">카드 결제창</div>' +
                '<a class="x4-pay-submit" style="display:block;text-align:center;text-decoration:none" href="' + esc(PAY_LINKS.card) + '" target="_blank" rel="noopener">카드 결제창 열기 (' + priceText + ') →</a>' +
                '<div class="x4-pay-note">결제가 끝나면 성함·연락처를 남겨 주세요. 결제 확인 후 정회원이 열립니다.</div></div>'
            : '<div class="x4-acct-pending">아직 자동 카드 결제창을 연결하지 않았습니다.<br>아래에 <b>성함·연락처</b>만 남겨 주시면 담당자가 <b>카드 결제 링크</b>를 문자로 보내 드리거나 <b>전화로 안내</b>해 드립니다. <b>지금 결제되는 것이 아닙니다.</b></div>') +
          '<form class="x4-pay-form" id="x4CardForm" novalidate autocomplete="off">' +
            '<div class="x4-py2">' +
              '<label>성함 <i>*</i><input type="text" id="x4cName" placeholder="예: 홍길동" autocomplete="name"></label>' +
              '<label>연락처 <i>*</i><input type="tel" id="x4cPhone" placeholder="010-0000-0000" inputmode="tel"></label>' +
            '</div>' +
            '<label>관심 지역 (선택)<input type="text" id="x4cArea" placeholder="예: 인천·부평 / 서울 전체"></label>' +
            '<div class="x4-pay-err" id="x4cErr" aria-live="polite"></div>' +
            '<button type="submit" class="x4-pay-submit" id="x4cSubmit">💳 카드 결제 링크 받기 (문자 · 전화 안내)</button>' +
            '<div class="x4-pay-note">누르면 <b>공식 접수번호</b>가 발급되고 담당자 접수함에 바로 들어갑니다. 담당자가 결제 링크를 보내 드립니다.</div>' +
          '</form>' +
        '</div>' +

        /* ③ 무통장 입금 */
        '<div class="x4-step hidden" id="x4StepBank">' +
          '<button type="button" class="x4-back" data-pick="back">← 결제 방법 다시 고르기</button>' +
          '<div class="x4-pick-h">🏦 무통장 입금 (큰 글씨)</div>' +
          '<div class="x4-acct">' +
            '<div class="x4-acct-k">' + esc(PAY.bank) + '</div>' +
            '<div class="x4-acct-code-big" id="x4AcctBig">' + esc(PAY.account) + '</div>' +
            '<div class="x4-acct-n">예금주 <b>' + esc(PAY.holder) + '</b> · 보내실 금액 <b>' + priceText + '</b></div>' +
            '<button type="button" class="x4-copybig" data-copy-acct="1">📋 계좌번호 복사하기</button>' +
            '<div class="x4-acct-tip">입금하실 때 <b>입금자명</b>을 <b>성함 + 연락처 뒤 4자리</b>로 적어 주세요. (예: 홍길동1234)</div>' +
            (up ? '<div class="x4-acct-tip" style="background:#F0FDF4;border:1.5px solid #86EFAC;color:#065F46;font-weight:800">🎫 이미 낸 <b>5,900원 + 오늘 ' + priceText + '</b> = 정회원 첫 달 ' + PAY.price + '<br>접수 내용: ' + esc(upMemoHead(up)) + '</div>' : '') +
          '</div>' +
          '<form class="x4-pay-form" id="x4BankForm" novalidate autocomplete="off">' +
            '<div class="x4-py2">' +
              '<label>입금자명(성함) <i>*</i><input type="text" id="x4pName" placeholder="예: 홍길동" autocomplete="name"></label>' +
              '<label>연락처 <i>*</i><input type="tel" id="x4pPhone" placeholder="010-0000-0000" inputmode="tel"></label>' +
            '</div>' +
            '<label>관심 지역 (선택)<input type="text" id="x4pArea" placeholder="예: 인천·부평 / 서울 전체"></label>' +
            '<label class="x4-pay-agree"><input type="checkbox" id="x4pAgree"> ' + (up ? '이미 낸 5,900원을 인정받아 ' + priceText + '만 결제하며, ' : '첫 달 ' + PAY.price + ', ') + '다음 달부터 월 ' + PAY.listPrice + ' 결제 조건과 이용 안내를 확인했습니다.</label>' +
            '<div class="x4-pay-err" id="x4pErr" aria-live="polite"></div>' +
            '<button type="submit" class="x4-pay-submit" id="x4pSubmit">💰 입금 완료 확인 · 정회원 신청</button>' +
            '<div class="x4-pay-note">' + (up
              ? '입금 후 이 버튼을 누르면 <b>공식 접수번호</b>가 즉시 발급됩니다. <b>13,100원 입금이 확인되면 정회원(30일)으로 자동 전환</b>됩니다 — 보통 1~3분(24시간 자동).'
              : '입금 후 이 버튼을 누르면 <b>공식 접수번호</b>가 즉시 발급되고 담당자 접수함에 바로 들어갑니다. 담당자가 입금을 확인하면 정회원 링크를 문자로 보내 드립니다.') + '</div>' +
          '</form>' +
        '</div>' +

        /* ④ 전화 가입 */
        '<div class="x4-step hidden" id="x4StepCall">' +
          '<button type="button" class="x4-back" data-pick="back">← 결제 방법 다시 고르기</button>' +
          '<div class="x4-pick-h">📞 전화로 편하게 가입 · 결제</div>' +
          '<div class="x4-acct-pending" style="background:#EFF6FF;border-color:#BFDBFE;color:#1E3A8A">기계가 어려우시면 <b>전화로 하시면 됩니다.</b><br>연락처만 남겨 주시면 담당자가 <b>직접 전화</b>해 결제 방법을 하나씩 안내하고, 결제 확인 후 정회원을 열어 드립니다.</div>' +
          '<form class="x4-pay-form" id="x4CallForm" novalidate autocomplete="off">' +
            '<div class="x4-py2">' +
              '<label>성함 <i>*</i><input type="text" id="x4lName" placeholder="예: 홍길동" autocomplete="name"></label>' +
              '<label>전화받으실 번호 <i>*</i><input type="tel" id="x4lPhone" placeholder="010-0000-0000" inputmode="tel"></label>' +
            '</div>' +
            '<label>전화 받기 편한 시간<select id="x4lWhen" class="x4-pay-sel">' +
              '<option>아무 때나 괜찮습니다</option><option>오전 (9시~12시)</option><option>오후 (12시~6시)</option>' +
              '<option>저녁 (6시~9시)</option><option>내일 오전에</option></select></label>' +
            '<div class="x4-pay-err" id="x4lErr" aria-live="polite"></div>' +
            '<button type="submit" class="x4-pay-submit" id="x4lSubmit">📞 전화로 가입 신청하기 (연락처만)</button>' +
            '<div class="x4-pay-note">누르면 <b>공식 접수번호</b>가 발급되고 담당자 접수함에 바로 들어갑니다. 담당자가 전화드립니다. 결제는 전화로 안내해 드립니다.</div>' +
          '</form>' +
        '</div>' +

        '<div class="x4-mkt">🎟️ <a href="https://llanomarket.com/?from=llano" target="_blank" rel="noopener">라노마켓</a>에서 <b>1~2만 원대 상품</b>을 구매하면 <b>라노 리포트 1건 이용권</b>(5,900원 상당) + <b>명운사주 50%</b> 1회용 금장 쿠폰이 주문 완료 화면에서 바로 발급됩니다.</div>' +
        '<div class="x4-pay-foot">문의 ' + esc(PAY.mail) + ' · 결제·환불 문의는 같은 번호로 접수됩니다</div>' +
      '</div></div>';
    DOC.body.appendChild(m);
    try { DOC.body.classList.add('no-scroll'); } catch (e) {}

    var showStep = function (key) {
      ['Pick', 'Card', 'Bank', 'Call', 'Check'].forEach(function (k) {
        var el = m.querySelector('#x4Step' + k);
        if (el) el.classList.toggle('hidden', k.toLowerCase() !== key.toLowerCase() && !(k === 'Pick' && key === 'pick'));
      });
      try { m.querySelector('.x4-pay-b').scrollTop = 0; } catch (e) {}
      var focusId = { card: '#x4cName', bank: '#x4pName', call: '#x4lName' }[key];
      if (focusId) setTimeout(function () { var i = m.querySelector(focusId); if (i) try { i.focus(); } catch (e) {} }, 90);
    };
    m.addEventListener('click', function (e) {
      if (e.target === m) { closePay(); return; }
      var c = e.target.closest ? e.target.closest('[data-pay="close"]') : null;
      if (c) { closePay(); return; }
      var pk = e.target.closest ? e.target.closest('[data-pick]') : null;
      if (pk) {
        var k = pk.getAttribute('data-pick');
        showStep(k === 'back' ? 'pick' : k);
        return;
      }
      var cp = e.target.closest ? e.target.closest('[data-copy-acct]') : null;
      if (cp) {
        copyText2(PAY.bank + ' ' + PAY.account + ' (예금주 ' + PAY.holder + ')').then(function (ok) {
          toast(ok ? '계좌번호를 복사했습니다. ' + PAY.price + '을 입금해 주세요.' : '복사가 막혔습니다. 계좌번호 ' + PAY.account + ' 를 직접 적어 주세요.', !ok);
        });
      }
    });

    var ckGo = m.querySelector('#x4ckGo');
    if (ckGo) ckGo.onclick = function () {
      var ref = String((m.querySelector('#x4ckRef') || {}).value || '').trim().toUpperCase();
      var err = m.querySelector('#x4ckErr');
      if (err) err.textContent = '';
      if (ref.replace(/[^0-9A-Z-]/g, '').length < 8) { if (err) err.textContent = '접수번호를 정확히 넣어 주세요. (예: LN-20261204-AB12)'; return; }
      ckGo.disabled = true; ckGo.textContent = '확인 중…';
      checkMember(ref).then(function (d) {
        ckGo.disabled = false; ckGo.textContent = '🔄 정회원 열기';
        if (d && d.approved) {
          grantMember(d.code, d.name);
          toast('🎉 정회원이 열렸습니다. 회원코드 ' + (d.code || ''));
          closePay();
        } else if (err) {
          err.textContent = '아직 입금 확인 전입니다. 담당자 확인 후 1~3분 안에 열립니다.';
        }
      });
    };

    var phoneOk = function (v) { return String(v || '').replace(/[^0-9]/g, '').length >= 7; };
    var busy = function (btn, on, txt) { if (!btn) return; btn.disabled = !!on; if (txt) btn.textContent = txt; };

    /* 카드 결제 요청 */
    var cf = m.querySelector('#x4CardForm');
    if (cf) cf.onsubmit = function (ev) {
      ev.preventDefault();
      var name = String((m.querySelector('#x4cName') || {}).value || '').trim();
      var phone = String((m.querySelector('#x4cPhone') || {}).value || '').trim();
      var area = String((m.querySelector('#x4cArea') || {}).value || '').trim();
      var err = m.querySelector('#x4cErr');
      var btn = m.querySelector('#x4cSubmit');
      var bad = name.length < 2 ? '성함을 넣어 주세요.' : (!phoneOk(phone) ? '연락처를 정확히 넣어 주세요. (예: 010-0000-0000)' : '');
      if (err) err.textContent = bad;
      if (bad) return;
      busy(btn, true, '접수 중…');
      submitLead(up ? 'upgrade' : 'cardpay', {
        name: name, contact: phone, contactType: up ? '전환(카드)' : '카드결제', addr: area,
        passCode: up ? up.code : '',
        product: up ? ('정회원 전환 · 1건 이용권 차액 ' + priceText) : ('얼리버드 정회원 · 첫 달 ' + PAY.price + ' (카드 결제)'),
        amount: String(payNum),
        memo: up
          ? (upMemoHead(up) + ' · 카드 결제 링크 요청 · 신용·체크카드 결제 희망' + (PAY_LINKS.card ? '' : ' · 결제 링크 미연결 상태') + ' · ' + priceText + ' / 첫 달 ' + PAY.price)
          : ('카드 결제 링크 요청 · 신용·체크카드 결제 희망' + (PAY_LINKS.card ? '' : ' · 결제 링크 미연결 상태') + ' · 첫 달 ' + PAY.price + ' / 정가 월 ' + PAY.listPrice)
      }, {
        up: !!up,
        reply: up ? ('차액 ' + priceText + ' 결제 링크를 문자로 보내 드립니다. 결제가 확인되면 정회원(1건 이용권 5,900원 인정)으로 바로 전환해 드립니다.') : '',
        summary: up
          ? [
              ['상품', '정회원 전환 (1건 이용권 5,900원 인정 · 오늘 ' + priceText + ' / 첫 달 ' + PAY.price + ')'],
              ['결제 방법', '신용 · 체크카드 (담당자가 결제 링크 문자 발송)'],
              ['신청자', name + ' · ' + phone],
              ['1건 이용권', up.code || '—']
            ]
          : [
              ['상품', '얼리버드 정회원 (첫 달 ' + PAY.price + ' / 정가 월 ' + PAY.listPrice + ')'],
              ['결제 방법', '신용 · 체크카드 (담당자가 결제 링크 문자 발송)'],
              ['신청자', name + ' · ' + phone]
            ]
      }).then(function (lead) { busy(btn, false, '💳 카드 결제 링크 받기 (문자 · 전화 안내)'); if (lead) closePayCard(); });
    };

    /* 무통장 입금 확인 */
    var bf = m.querySelector('#x4BankForm');
    if (bf) bf.onsubmit = function (ev) {
      ev.preventDefault();
      var name = String((m.querySelector('#x4pName') || {}).value || '').trim();
      var phone = String((m.querySelector('#x4pPhone') || {}).value || '').trim();
      var area = String((m.querySelector('#x4pArea') || {}).value || '').trim();
      var agree = !!(m.querySelector('#x4pAgree') || {}).checked;
      var err = m.querySelector('#x4pErr');
      var btn = m.querySelector('#x4pSubmit');
      var bad = name.length < 2 ? '입금자명(성함)을 넣어 주세요.' :
        (!phoneOk(phone) ? '연락처를 정확히 넣어 주세요. (예: 010-0000-0000)' : (!agree ? '결제 조건 확인에 체크해 주세요.' : ''));
      if (err) err.textContent = bad;
      if (bad) return;
      busy(btn, true, '접수 중…');
      submitLead(up ? 'upgrade' : 'memberpay', {
        name: name, contact: phone, contactType: up ? '전환(입금)' : '입금 확인',
        passCode: up ? up.code : '',
        product: up ? ('정회원 전환 · 1건 이용권 차액 ' + priceText) : ('얼리버드 정회원 · 첫 달 ' + PAY.price + ' (정가 월 ' + PAY.listPrice + ')'),
        amount: String(payNum), addr: area,
        memo: up
          ? (upMemoHead(up) + ' · 입금자명 ' + name + ' · 연락처 뒤 4자리 ' + phone.replace(/[^0-9]/g, '').slice(-4) +
             ' · 입금 계좌 ' + PAY.bank + ' ' + PAY.account + ' · ' + priceText + ' (이미 낸 5,900원 인정 · 정회원 첫 달 ' + PAY.price + ')')
          : ('입금 완료 확인 요청 · 입금자명 ' + name + ' · 연락처 뒤 4자리 ' + phone.replace(/[^0-9]/g, '').slice(-4) +
             ' · 입금 계좌 ' + PAY.bank + ' ' + PAY.account + ' · ' + PAY.price)
      }, {
        up: !!up,
        reply: up ? ('차액 ' + priceText + ' 입금을 확인하면 정회원(30일)으로 자동 전환됩니다 — 보통 1~3분, 늦어도 10분 안에 이 접수번호로 열립니다(24시간 자동).') : '',
        summary: up
          ? [
              ['상품', '정회원 전환 (1건 이용권 5,900원 인정 · 오늘 ' + priceText + ' / 첫 달 ' + PAY.price + ')'],
              ['1건 이용권', up.code || '—'],
              ['입금 계좌', PAY.bank + ' ' + PAY.account + ' (예금주 ' + PAY.holder + ')'],
              ['입금 금액', priceText],
              ['입금자명', name + ' (연락처 뒤 4자리 ' + phone.replace(/[^0-9]/g, '').slice(-4) + ')']
            ]
          : [
              ['상품', '얼리버드 정회원 (첫 달 ' + PAY.price + ' / 정가 월 ' + PAY.listPrice + ')'],
              ['입금 계좌', PAY.bank + ' ' + PAY.account + ' (예금주 ' + PAY.holder + ')'],
              ['입금 금액', PAY.price],
              ['입금자명', name + ' (연락처 뒤 4자리 ' + phone.replace(/[^0-9]/g, '').slice(-4) + ')']
            ]
      }).then(function (lead) { busy(btn, false, '💰 입금 완료 확인 · 정회원 신청'); if (lead) closePayCard(); });
    };

    /* 전화 가입 요청 */
    var lf = m.querySelector('#x4CallForm');
    if (lf) lf.onsubmit = function (ev) {
      ev.preventDefault();
      var name = String((m.querySelector('#x4lName') || {}).value || '').trim();
      var phone = String((m.querySelector('#x4lPhone') || {}).value || '').trim();
      var when = String((m.querySelector('#x4lWhen') || {}).value || '');
      var err = m.querySelector('#x4lErr');
      var btn = m.querySelector('#x4lSubmit');
      var bad = name.length < 2 ? '성함을 넣어 주세요.' : (!phoneOk(phone) ? '전화받으실 번호를 정확히 넣어 주세요.' : '');
      if (err) err.textContent = bad;
      if (bad) return;
      busy(btn, true, '접수 중…');
      submitLead(up ? 'upgrade' : 'callpay', {
        name: name, contact: phone, contactType: up ? '전환(전화)' : '전화가입',
        passCode: up ? up.code : '',
        product: up ? ('정회원 전환 · 1건 이용권 차액 ' + priceText + ' (전화)') : '얼리버드 정회원 · 전화 가입 신청',
        amount: String(payNum),
        memo: up
          ? (upMemoHead(up) + ' · 전화 가입·결제 안내 요청 · 희망 시간 ' + (when || '아무 때나') + ' · ' + priceText)
          : ('전화 가입·결제 안내 요청 · 희망 시간 ' + (when || '아무 때나') + ' · 첫 달 ' + PAY.price)
      }, {
        up: !!up,
        reply: up ? ('담당자가 바로 전화드려 차액 ' + priceText + ' 결제를 안내합니다(보통 1시간 이내). 확인 즉시 정회원으로 전환해 드립니다.') : '',
        summary: up
          ? [
              ['상품', '정회원 전환 (1건 이용권 5,900원 인정 · 오늘 ' + priceText + ')'],
              ['1건 이용권', up.code || '—'],
              ['결제 방법', '전화 안내 (담당자가 직접 전화)'],
              ['신청자', name + ' · ' + phone],
              ['희망 시간', when || '아무 때나']
            ]
          : [
              ['상품', '얼리버드 정회원 (첫 달 ' + PAY.price + ' / 정가 월 ' + PAY.listPrice + ')'],
              ['결제 방법', '전화 안내 (담당자가 직접 전화)'],
              ['신청자', name + ' · ' + phone],
              ['희망 시간', when || '아무 때나']
            ]
      }).then(function (lead) { busy(btn, false, '📞 전화로 가입 신청하기 (연락처만)'); if (lead) closePayCard(); });
    };
  }
  /* ── 정회원 승인 확인 · 자동 활성화 ── */
  var MEMBER_TYPES = { member: 1, memberpay: 1, cardpay: 1, callpay: 1, upgrade: 1 };
  function grantMember(code, name) {
    try {
      localStorage.setItem('llano_member', '1');
      localStorage.setItem('llanoMember', '1');
      if (code) localStorage.setItem('llano_member_code', String(code));
      if (name) localStorage.setItem('llano_member_name', String(name));
    } catch (e) { /* 무시 */ }
    try { DOC.dispatchEvent(new CustomEvent('llano:auth', { detail: { member: true } })); } catch (e) { /* 무시 */ }
    try { if (global.LLANO_AUTH && global.LLANO_AUTH.render) global.LLANO_AUTH.render(); } catch (e) { /* 무시 */ }
    LOCK_TARGETS.forEach(function (t) { var b = $(t.sel); if (b) removeLock(b); });
    try { scanLocks(); } catch (e) { /* 무시 */ }
  }
  function savedMemberCode() { try { return localStorage.getItem('llano_member_code') || ''; } catch (e) { return ''; } }
  function checkMember(ref, contact) {
    var q = '/member-status?ref=' + encodeURIComponent(String(ref || ''));
    if (contact) q += '&contact=' + encodeURIComponent(String(contact));
    return fetchJSON(q, { timeout: 12000 }).then(function (r) {
      return (r && r.data && r.data.ok) ? r.data : null;
    }).catch(function () { return null; });
  }
  function paintApproved(m, d) {
    if (!m) return;
    var b = m.querySelector('.x4-rc-b');
    if (!b) return;
    var old = b.querySelector('.x4-rc-done');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = DOC.createElement('div');
    box.className = 'x4-rc-done';
    box.style.cssText = 'background:#F0FDF4;border:2px solid #15803D;border-radius:12px;padding:12px 14px;margin:12px 0 0;font-size:14px;font-weight:900;color:#14532D;line-height:1.65;text-align:center';
    box.innerHTML = '🎉 정회원이 열렸습니다!<br><span style="font-size:12px;font-weight:800;color:#166534">회원코드 ' + esc((d && d.code) || savedMemberCode() || '') + ' · 지금부터 정회원 기능이 모두 열립니다.</span>';
    var acts = b.querySelector('.x4-rc-acts');
    if (acts && acts.parentNode) acts.parentNode.insertBefore(box, acts);
    else b.appendChild(box);
    var pb = b.querySelector('[data-rc="member"]');
    if (pb) pb.textContent = '✅ 정회원 열림 · 닫기';
    /* 2026-12-20 — 정회원이 열린 화면에 추천인 공유 바 (친구 첫 결제 10% 할인 → 내 이용 기간 +7일) */
    try { if (global.LLANO_REF && global.LLANO_REF.barInto) global.LLANO_REF.barInto(b); } catch (eLref) { }
  }

  /* ── 공식 접수 확인증 ── */
  var LAST_RC = null;
  function officialReceipt(lead, meta) {
    lead = lead || {};
    meta = meta || {};
    var num = String(lead.receipt || lead.id || '');
    var type = String(meta.type || lead.type || 'apply');
    var isUp = !!(meta && meta.up);
    var rows = meta.summary || [];
    if (!rows.length) {
      if (meta.name) rows.push(['이름', meta.name]);
      if (meta.contact) rows.push(['연락처', meta.contact]);
    }
    var old = DOC.getElementById('x4RcMask');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var m = DOC.createElement('div');
    m.className = 'x4-pay-mask';
    m.id = 'x4RcMask';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', '공식 접수 확인증');
    m.innerHTML =
      '<div class="x4-pay x4-rc">' +
      '<div class="x4-rc-h"><span class="x4-rc-ok">✓</span><b>공식 접수 완료</b>' +
        '<button type="button" class="x4-pay-x" data-rc="close" aria-label="닫기">닫기 ✕</button></div>' +
      '<div class="x4-rc-b">' +
        '<div class="x4-rc-num"><span>공식 접수번호 · OFFICIAL RECEIPT NO.</span><b>' + esc(num) + '</b></div>' +
        '<table class="x4-rc-tbl">' +
          '<tr><th>접수 항목</th><td>' + esc(TYPE_LABEL[type] || type) + '</td></tr>' +
          '<tr><th>접수 일시</th><td>' + esc(kstText(lead.at)) + ' (한국시간)</td></tr>' +
          rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') +
          '<tr><th>처리 상태</th><td>' + (isUp ? '접수 완료 · 입금 확인 중<small>13,100원 입금이 확인되면 자동으로 정회원(30일) 전환됩니다.</small>' : '접수 완료 · 담당자 확인 대기<small>이 번호로 문의하시면 바로 확인됩니다.</small>') + '</td></tr>' +
        '</table>' +
        '<div class="x4-rc-reply"><b>예상 회신 안내</b> — ' + esc(meta.reply || TYPE_REPLY[type] || TYPE_REPLY.apply) + '</div>' +
        '<div class="x4-rc-acts">' +
          (MEMBER_TYPES[type] ? '<button type="button" class="pri" data-rc="member">🔄 입금 확인 · 정회원 바로 열기</button>' : '') +
          '<button type="button" class="pri" data-rc="print">🖨️ 인쇄 · PDF 저장</button>' +
          '<button type="button" data-rc="copy">📋 접수번호 복사</button>' +
          '<button type="button" data-rc="close">닫기</button>' +
        '</div>' +
        '<div class="x4-rc-foot">접수 내용은 LLANO 담당자 접수함에 저장되었습니다 · (주)라노 · LLANO Discovery<br>법률 대리·수익 보장이 아닌 공개 자료 기반 분석 자료 서비스입니다.</div>' +
      '</div></div>';
    DOC.body.appendChild(m);
    try { DOC.body.classList.add('no-scroll'); } catch (e) {}
    LAST_RC = { lead: lead, meta: { type: type, summary: rows } };
    m.addEventListener('click', function (e) {
      if (e.target === m) { closePay(); return; }
      var b = e.target.closest ? e.target.closest('[data-rc]') : null;
      if (!b) return;
      var k = b.getAttribute('data-rc');
      if (k === 'close') closePay();
      else if (k === 'print') printReceipt(LAST_RC);
      else if (k === 'copy') copyText2(num).then(function (ok) { toast(ok ? '접수번호 ' + num + ' 를 복사했습니다.' : '복사가 막혔습니다. 접수번호 ' + num, !ok); });
      else if (k === 'member') {
        b.disabled = true;
        var oldTxt = b.textContent;
        b.textContent = '확인 중…';
        checkMember(num, lead.contact).then(function (d) {
          b.disabled = false;
          if (d && d.approved) {
            grantMember(d.code, d.name);
            paintApproved(m, d);
            toast('🎉 정회원이 열렸습니다. 회원코드 ' + (d.code || ''));
          } else {
            b.textContent = oldTxt;
            toast(isUp
              ? '아직 입금 확인 전입니다 · 차액 13,100원 입금을 확인하면 정회원으로 자동 전환됩니다(보통 1~3분).'
              : '아직 입금 확인 전입니다. 입금 후 보통 1~3분 안에 자동으로 열립니다.', true);
          }
        });
      }
    });
    if (MEMBER_TYPES[type]) {
      var tries = 0;
      var timer = setInterval(function () {
        if (!DOC.getElementById('x4RcMask')) { clearInterval(timer); return; }
        if (++tries > 24) { clearInterval(timer); return; }
        checkMember(num, lead.contact).then(function (d) {
          if (d && d.approved) { clearInterval(timer); grantMember(d.code, d.name); paintApproved(m, d); toast('🎉 입금이 확인되어 정회원이 열렸습니다.'); }
        });
      }, 15000);
    }
    try { (m.querySelector('[data-rc="member"]') || m.querySelector('[data-rc="print"]')).focus(); } catch (e) {}
    return m;
  }

  /* ── 접수증 인쇄 · PDF ── */
  function printReceipt(rc) {
    rc = rc || LAST_RC;
    if (!rc) return;
    var lead = rc.lead || {}, meta = rc.meta || {};
    var num = String(lead.receipt || lead.id || '');
    var type = String(meta.type || lead.type || 'apply');
    var rows = (meta.summary || []).slice();
    var doc = DOC.getElementById('x4PrintDoc');
    if (!doc) { doc = DOC.createElement('div'); doc.id = 'x4PrintDoc'; DOC.body.appendChild(doc); }
    doc.innerHTML =
      '<div class="x4p-sheet">' +
      '<h1>LLANO 공식 접수 확인증</h1>' +
      '<p class="x4p-sub">(주)라노 · LLANO Discovery · llano.co.kr · 문의 ' + esc(PAY.mail) + '</p>' +
      '<div class="x4p-num">접수번호 ' + esc(num) + '</div>' +
      '<table>' +
      '<tr><th>접수 항목</th><td>' + esc(TYPE_LABEL[type] || type) + '</td></tr>' +
      '<tr><th>접수 일시</th><td>' + esc(kstText(lead.at)) + ' (한국시간)</td></tr>' +
      rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') +
      '<tr><th>처리 상태</th><td>' + (meta && meta.up ? '접수 완료 · 입금 확인 중 (13,100원 입금 확인 시 자동 전환)' : '접수 완료 · 담당자 확인 대기') + '</td></tr>' +
      '<tr><th>회신 안내</th><td>' + esc((rc.meta && rc.meta.reply) || TYPE_REPLY[type] || TYPE_REPLY.apply) + '</td></tr>' +
      '</table>' +
      '<div class="x4p-foot">이 확인증은 llano.co.kr 에서 접수한 내용을 그대로 담고 있습니다. 법률 대리·중개·수익 보장 서비스가 아니며, 모든 수치는 추정치입니다.<br>' +
      '출력일 ' + esc(kstText(new Date().toISOString())) + '</div>' +
      '</div>';
    try { DOC.body.classList.add('x4-printing'); } catch (e) {}
    var done = function () {
      try { DOC.body.classList.remove('x4-printing'); } catch (e) {}
      if (global.removeEventListener) global.removeEventListener('afterprint', done);
    };
    try { global.addEventListener('afterprint', done); } catch (e) {}
    setTimeout(function () {
      try { global.print(); } catch (e) { done(); }
      setTimeout(done, 1200);
    }, 60);
  }

  function failModal(type, data, err) {
    var old = DOC.getElementById('x4RcMask');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var m = DOC.createElement('div');
    m.className = 'x4-pay-mask';
    m.id = 'x4RcMask';
    m.innerHTML =
      '<div class="x4-pay x4-rc">' +
      '<div class="x4-rc-h" style="background:#7F1D1D"><span class="x4-rc-ok" style="background:#FCA5A5;color:#7F1D1D">!</span><b>접수를 저장하지 못했습니다</b>' +
        '<button type="button" class="x4-pay-x" data-rc="close">닫기 ✕</button></div>' +
      '<div class="x4-rc-b">' +
        '<div style="font-size:13px;font-weight:800;color:#334155;line-height:1.7">신청 내용은 화면에 그대로 남아 있습니다. 잠시 뒤 다시 눌러 주세요.<br>' +
        '계속 안 되면 <b>' + esc(PAY.mail) + '</b> 로 성함·연락처·접수 항목을 보내 주시면 담당자가 직접 접수합니다.</div>' +
        '<div style="font-size:12px;color:#64748B;font-weight:700;margin-top:8px">(' + esc((err && err.message) || '서버 연결 실패') + ')</div>' +
        '<div class="x4-rc-acts"><button type="button" class="pri" data-rc="retry">다시 접수하기</button><button type="button" data-rc="close">닫기</button></div>' +
      '</div></div>';
    DOC.body.appendChild(m);
    m.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-rc]') : null;
      if (!b) { if (e.target === m) closePay(); return; }
      var k = b.getAttribute('data-rc');
      if (k === 'close') closePay();
      else if (k === 'retry') { closePay(); submitLead(type, data); }
    });
  }

  /* ── 접수 저장 + 공식 접수증 (화면 전체가 쓰는 단일 창구) ── */
  function submitLead(type, data, opts) {
    data = data || {};
    opts = opts || {};
    var body = leadBody(type, data);
    if (!body.name || !body.contact) {
      toast('이름과 연락처를 넣어 주세요.', true);
      return Promise.resolve(null);
    }
    return postLead(body).then(function (lead) {
      var meta = Object.assign({ type: type, name: body.name, contact: body.contact }, opts);
      delete meta.modal;
      officialReceipt(lead, meta);
      return lead;
    }).catch(function (e) {
      failModal(type, data, e);
      return null;
    });
  }

  function leadBody(type, data) {
    return {
      type: type || 'apply',
      name: String(data.name || '').slice(0, 40),
      contact: String(data.contact || '').slice(0, 80),
      contactType: String(data.contactType || '').slice(0, 20),
      passCode: String(data.passCode || '').slice(0, 24),
      addr: String(data.addr || '').slice(0, 200),
      caseNo: String(data.caseNo || '').slice(0, 120),
      budget: String(data.budget || '').slice(0, 40),
      amount: String(data.amount || '').slice(0, 40),
      memo: String(data.memo || '').slice(0, 2000),
      product: String(data.product || '').slice(0, 60),
      page: String(global.location && global.location.href || '').slice(0, 300),
      source: 'site'
    };
  }

  /* ── 관리자 새 접수 배지 ── */
  function seenAt() {
    try { return Number(global.localStorage.getItem('llano_x4_seen_at') || 0) || 0; } catch (e) { return 0; }
  }
  function markSeen() {
    try { global.localStorage.setItem('llano_x4_seen_at', String(Date.now())); } catch (e) {}
    paintNewBadge(0);
  }
  function newLeadsCount() {
    var t = seenAt();
    if (!t) return ADMIN.leads.filter(function (l) { return (l.status || 'wait') === 'wait'; }).length;
    return ADMIN.leads.filter(function (l) { return new Date(l.at || 0).getTime() > t; }).length;
  }
  function paintNewBadge(n) {
    var tab = DOC.querySelector('#adminTabs [data-tab="leads"]');
    if (tab) {
      var old = tab.querySelector('.x4-newbadge');
      if (n > 0) {
        if (!old) { old = DOC.createElement('span'); old.className = 'x4-newbadge'; tab.appendChild(old); }
        old.textContent = '새 ' + n;
      } else if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    var pill = DOC.getElementById('x4NewPill');
    if (pill) {
      pill.textContent = n > 0 ? '🔔 새 접수 ' + n + '건' : '새 접수 없음';
      pill.className = 'x4-newpill' + (n > 0 ? ' on' : '');
    }
    var bar = DOC.getElementById('x4FlashBar');
    if (n > 0 && !bar && ADMIN.leads.length) {
      bar = DOC.createElement('div');
      bar.id = 'x4FlashBar';
      bar.className = 'x4-flashbar';
      bar.textContent = '🔔 새 접수 ' + n + '건 — 눌러서 확인';
      bar.onclick = function () {
        var t = DOC.querySelector('#adminTabs [data-tab="leads"]');
        if (t) t.click();
        if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
      };
      DOC.body.appendChild(bar);
    } else if (bar) {
      if (n > 0) bar.textContent = '🔔 새 접수 ' + n + '건 — 눌러서 확인';
      else if (bar.parentNode) bar.parentNode.removeChild(bar);
    }
  }

  /* ═══════════════════════════════════════════════════════════════════
     화면 도구 · 시작
     ═══════════════════════════════════════════════════════════════════ */
  /* 2026-12-09 : 오른쪽 아래 세로 플로팅 → 페이지 상단 한 줄로.
     AI 음성 비서(별도 스크립트가 #x4VoiceSlot 에 넣습니다) · 현장 임장 모드 · 말로 찾기.
     헤더(#publicTopbar)가 sticky 라서 띠를 헤더 안에 붙이면 스크롤해도 늘 맨 위에 남습니다. */
  function buildToolbar() {
    if (DOC.getElementById('x4Toolbar')) return;
    var bar = DOC.createElement('div');
    bar.className = 'x4-toolbar';
    bar.id = 'x4Toolbar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', '라노 빠른 실행 — AI 음성 비서 · 현장 임장 모드');
    bar.innerHTML =
      '<span class="x4-bar-t" aria-hidden="true">⚡ 바로 쓰기</span>' +
      '<span class="x4-voice-slot" id="x4VoiceSlot"></span>' +
      '<button type="button" class="x4-tb x4-tb-main" id="x4OpenField"><svg class="x4-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg><span>현장 임장 모드</span></button>';
    /* 2026-12-29 : '말로 찾기' 버튼은 분석기 상단 🎙️ 음성 메뉴로 통합 — 바로 쓰기 띠는 AI에게 묻기 · 현장 임장 모드 2개만 */
    /* 2026-12-29 : llano.co.kr 모바일 상단 2행 — 바로 쓰기 띠 끝에 [LLANO Pro] 알약 (PC 1181px+ 에서는 CSS 로 숨김 · 분석기에는 안 붙임) */
    if (DOC.getElementById('publicTopbar')) {
      var _lp = DOC.createElement('a');
      _lp.className = 'x4-pro';
      _lp.id = 'x4LlanoPro';
      _lp.href = 'https://pro.llano.co.kr/';
      _lp.target = '_blank';
      _lp.rel = 'noopener';
      _lp.title = 'LLANO Pro · 전국 공인중개사 전용 업무 상황실';
      _lp.innerHTML = '<span style="color:#FFFFFF;font-weight:800;letter-spacing:0.01em">LLANO</span> <span style="color:#F5D98E;font-weight:900;letter-spacing:0.04em">PRO</span>';
      bar.appendChild(_lp);
    }
    mountToolbar(bar);
    if (bar.classList.contains('x4-toolbar-sticky')) { setTimeout(syncBandTop, 400); setTimeout(syncBandTop, 1500); }
    var _f = DOC.getElementById('x4OpenField'); if (_f) _f.onclick = function () { openField(''); };
    var _v = DOC.getElementById('x4OpenVoice'); if (_v) _v.onclick = function () { startVoice(''); };
  }

  function mountToolbar(bar) {
    var head = DOC.getElementById('publicTopbar');
    if (head) { head.appendChild(bar); return; }
    var tb = DOC.querySelector('.main > .topbar') || DOC.querySelector('.topbar');
    if (tb && tb.parentNode) {
      tb.parentNode.insertBefore(bar, tb.nextSibling);
      /* 분석기처럼 sticky 헤더가 따로 있는 화면 — 띠도 그 아래에 붙여 늘 보이게 */
      bar.classList.add('x4-toolbar-sticky');
      syncBandTop();
      global.addEventListener('resize', syncBandTop);
      return;
    }
    var main = DOC.querySelector('.main') || DOC.querySelector('#publicView');
    if (main) { main.insertBefore(bar, main.firstChild); return; }
    if (DOC.body) DOC.body.insertBefore(bar, DOC.body.firstChild);
  }

  function syncBandTop() {
    var bar = DOC.getElementById('x4Toolbar');
    if (!bar || !bar.classList.contains('x4-toolbar-sticky')) return;
    var tb = bar.previousElementSibling;
    if (!tb) return;
    var h = Math.round(tb.getBoundingClientRect().height) || 0;
    DOC.documentElement.style.setProperty('--x4-tb-top', h + 'px');
  }

  // LLANO_AUTH(잠금) 연동 — 비회원 30% 맛보기
  global.LLANO_X4_GATE = function (feature) {
    return isGuest() && TEASER_RE.test(String(feature || ''));
  };
  global.LLANO_X4_CLICK = function (el) {
    if (!isGuest() || !el) return false;
    try { return !!(el.closest && el.closest(TEASER_CLICK)); } catch (e) { return false; }
  };

  function onAuth() { setTimeout(scanLocks, 80); }

  /* 정회원 가입으로 이어지는 모든 버튼 → 10초 결제창(카드·무통장·전화)으로 모읍니다. */
  function bindPayEntry() {
    try {
      DOC.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-la="join"],.x4-join,#promoCta,#ctaMember,[data-eb-apply],[data-eb-pay]') : null;
        if (!t) return;
        e.preventDefault();
        e.stopPropagation();
        try { if (global.LLANO_AUTH && global.LLANO_AUTH.closeModal) global.LLANO_AUTH.closeModal(); } catch (x) {}
        ['.la-mask', '.ds-eb-wrap'].forEach(function (sel) {
          var el = DOC.querySelector(sel);
          if (el && el.parentNode) el.parentNode.removeChild(el);
        });
        openPay('');
      }, true);
    } catch (e) { /* 무시 */ }
  }

  function init() {
    buildToolbar();
    bindPayEntry();
    observeLocks();
    // 화면이 다시 그려져도(뷰 전환·템플릿 복제) 잠금을 계속 유지합니다.
    setInterval(function () { try { scanLocks(); } catch (e) {} }, 1500);
    try {
      DOC.addEventListener('llano:auth', onAuth);
    } catch (e) {}
    mountAdmin();
    setTimeout(mountAdmin, 900);
    setTimeout(mountAdmin, 2500);
    if (global.MutationObserver) {
      try {
        var mo = new MutationObserver(function () { mountAdmin(); });
        var root = DOC.getElementById('adminRoot');
        if (root) mo.observe(root, { childList: true, subtree: true });
        var body = DOC.body;
        if (body) mo.observe(body, { childList: true });
      } catch (e) {}
    }
    global.addEventListener('hashchange', function () { setTimeout(mountAdmin, 300); });
  }

  global.LLANO_X4 = {
    pushLead: pushLead,
    submitLead: submitLead,
    postLead: postLead,
    openPay: openPay,
    openUpgrade: openUpgrade,
    closePay: closePay,
    showReceipt: officialReceipt,
    printReceipt: printReceipt,
    payConfig: PAY,
    grantMember: grantMember,
    checkMember: checkMember,
    payLinks: PAY_LINKS,
    typeLabel: TYPE_LABEL,
    openField: openField,
    runField: runField,
    startVoice: startVoice,
    speak: function (t) { if (t) { try { var u = new global.SpeechSynthesisUtterance(String(t)); u.lang = 'ko-KR'; global.speechSynthesis.cancel(); global.speechSynthesis.speak(u); } catch (e) {} } },
    loadLeads: loadLeads,
    scanLocks: scanLocks,
    isGuest: isGuest,
    apiBase: apiBase
  };

  if (DOC.readyState === 'loading') DOC.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
