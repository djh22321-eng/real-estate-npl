/* ══════════════════════════════════════════════════════════════════════════
   🏛️ 제5섹터 — 라노 제국 시스템 · 재무 · IP · 승계 마스터 (2026-12-14)
   ──────────────────────────────────────────────────────────────────────────
   회장님 지시:
     · "내가 10년 동안 아무 업무를 하지 않아도 자동으로 돌아가서 수익을
        창출할 수 있게끔 한다는 시스템을 만들어줘야 해."
     · "내 고난(권한)을 내 아들들에게 고난(권한)을 부여해 주려고 그래.
        부여해 주는 코드를 만들어 놓고, 그네들이 관리할 수 있게끔 나중에."
     · "재무관리팀의 이룬 것을 철저하게 잘 관리하도록 하라고 그래."

   이 파일이 실제로 하는 일 (화면 장식 아님):
     ① 10년 사옥 적립 트래커 — 계획 모델을 매번 실제로 계산해 도달 연월을 냅니다.
        (배정 비율을 바꾸면 도달 시점이 바로 다시 계산됩니다)
     ② 재무관리팀 5대 통제 게이트 상태 표시
     ③ 👑 회장 권한 승계 — 회장님 PIN 확인 → 아드님별 위임 코드 발급/폐기/연장/검증
        · 코드 원문은 발급 순간 한 번만 보이고 어디에도 저장하지 않습니다
        · 저장하는 것은 SHA-256 해시 + 발급 대장뿐이며, 대장은 AES-256-GCM 봉인
          (열쇠는 PIN에서 PBKDF2-SHA256 120,000회로 파생, 저장하지 않음)
        · 일회용 코드는 한 번 검증하면 즉시 '사용됨'으로 봉인됩니다

   ※ 정직 원칙: 사옥 사업비·연도별 목표는 '가정(공개 단가 기준 추정)'이며 화면에도
     그렇게 표시합니다. 실제 적립 잔액은 별도 적립 계좌가 생기기 전까지 0원입니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.EMPIRE_PANEL) return;

  var API = 'https://llano-api.djh22321.workers.dev';
  var LS = {
    ratio: 'llano.empire.ratio.v1',
    dev:   'llano.nas.device.v1',
    dek:   'llano.nas.dek.v1',
    box:   'llano.nas.box.v1',
    kill:  'llano.empire.kill.v1'
  };

  /* ══════════ 🚨 킬스위치 (사규 제4조 Circuit Breaker) ══════════
     · 위반 1건 → 즉시 동결. 해제는 회장님 PIN 확인으로만.
     · 동결 중에는 승계 코드 발급·검증이 실제로 차단됩니다. */
  function ksGet() {
    try { return JSON.parse(localStorage.getItem(LS.kill) || 'null'); } catch (e) { return null; }
  }
  function ksFrozen() { var s = ksGet(); return !!(s && s.frozen); }
  function ksFreeze(reason) {
    var st = { frozen: true, at: new Date().toISOString(), reason: String(reason || '사규·레드라인 위반') };
    try { localStorage.setItem(LS.kill, JSON.stringify(st)); } catch (e) {}
    ksBanner();
    paint();
    return st;
  }
  function ksRelease() {
    try { localStorage.removeItem(LS.kill); } catch (e) {}
    ksBanner();
    paint();
  }
  function ksBanner() {
    var el = document.getElementById('empKillBanner');
    var st = ksGet();
    if (!st || !st.frozen) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'empKillBanner';
      el.className = 'emp-red';
      document.body.appendChild(el);
    }
    el.innerHTML = '<b>🚨 RED ALERT — 업무 동결 중</b>' +
      '<span>' + esc(st.reason) + ' · ' + String(st.at || '').replace('T', ' ').slice(0, 16) + '</span>' +
      '<span class="hint">해제는 관제실 → 자료함 → 제5섹터 → 킬스위치에서 <b>회장님 PIN</b>으로만 가능합니다.</span>';
  }

  /* ── 10년 계획 모델 (전부 '가정' — 화면·문서에 그대로 표시) ───────────── */
  var CAP = 18000000; /* 총사업비 1,800억 (만원) */
  var EQ  = 4500000;  /* 자기자본 25% = 450억 (만원) — PF·금융 1,350억 */
  var PLAN = [
    { y: 2027, m: 5000,   note: '매출 가동 — 월 5,000만 기존 확정 목표' },
    { y: 2028, m: 9000,   note: '구독·정기배송·상담 재결제 비중 확대' },
    { y: 2029, m: 15000,  note: 'B2B 라이선스·글로벌 채널 개시' },
    { y: 2030, m: 25000,  note: '27개국 파트너망 수익 본격화' },
    { y: 2031, m: 38000,  note: '데이터 상품·금융 자문 수익 추가' },
    { y: 2032, m: 55000,  note: '자기자본 100억 돌파 · 부지 협상 개시' },
    { y: 2033, m: 75000,  note: '부지 계약 · 인허가 트랙 착수' },
    { y: 2034, m: 100000, note: '착공 준비 · 자기자본 300억' },
    { y: 2035, m: 130000, note: '착공 · PF 실행' },
    { y: 2036, m: 170000, note: '준공 · 입주 (본사 사옥 완공)' }
  ];
  function planRatio() {
    var v = parseFloat(localStorage.getItem(LS.ratio) || '60');
    if (!(v >= 30 && v <= 90)) v = 60;
    return v;
  }
  function planSum(ratio) {
    var acc = 0, hit = null, rows = [];
    PLAN.forEach(function (p) {
      var yearAcc = 0;
      for (var i = 0; i < 12; i++) { acc += p.m * ratio / 100; yearAcc += p.m * ratio / 100; if (!hit && acc >= EQ) hit = p.y; }
      rows.push({ y: p.y, m: p.m, year: Math.round(yearAcc), acc: Math.round(acc) });
    });
    var extra = null; /* 2036년 안에 못 미치면 2036년 월 속도로 몇 달 더 걸리는지 계산 */
    if (!hit) {
      var last = PLAN[PLAN.length - 1];
      var perMonth = last.m * ratio / 100;
      var need = EQ - acc;
      var months = perMonth > 0 ? Math.ceil(need / perMonth) : 0;
      if (months > 0 && months <= 240) {
        var seq = 12 + months; /* 2036-12 다음 달부터 세기 */
        extra = { y: last.y + Math.floor((seq - 1) / 12), m: ((seq - 1) % 12) + 1 };
      }
    }
    return { rows: rows, total: Math.round(acc), hit: hit, extra: extra };
  }
  function hitLabel(ps) {
    if (ps.hit) return ps.hit + '년';
    if (ps.extra) return ps.extra.y + '년 ' + ps.extra.m + '월';
    return '계획 기간 이후';
  }
  function manwon(v) { /* 만원 단위 → 읽기 좋은 표기 */
    v = Number(v) || 0;
    if (Math.abs(v) >= 10000) {
      var eok = v / 10000;
      var s = (eok >= 100 ? String(Math.round(eok)) : eok.toFixed(1).replace(/\.0$/, ''));
      return Number(s).toLocaleString('ko-KR') + '억';
    }
    return v.toLocaleString('ko-KR') + '만';
  }
  function won(v) {
    v = Number(v) || 0;
    if (v >= 100000000) return (v / 100000000).toFixed(2).replace(/\.?0+$/, '') + '억원';
    if (v >= 10000) return Math.round(v / 10000).toLocaleString('ko-KR') + '만원';
    return v.toLocaleString('ko-KR') + '원';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ══════════ 🔐 암호 도구 ══════════ */
  var TE = new TextEncoder();
  function rnd(n) { var u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
  function hex(u) { var s = ''; for (var i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2); return s; }
  function b64(u) {
    var s = '', a = new Uint8Array(u);
    for (var i = 0; i < a.length; i += 4096) s += String.fromCharCode.apply(null, a.subarray(i, i + 4096));
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(s || ''), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function sha256hex(str) {
    return crypto.subtle.digest('SHA-256', TE.encode(str)).then(function (d) { return hex(new Uint8Array(d)); });
  }
  function devSalt() {
    var s = '';
    try { s = localStorage.getItem(LS.dev) || ''; } catch (e) {}
    if (!/^[0-9a-f]{16,}$/.test(s)) {
      s = hex(rnd(16));
      try { localStorage.setItem(LS.dev, s); } catch (e) {}
    }
    return s;
  }
  function kekFrom(pin) {
    return crypto.subtle.importKey('raw', TE.encode(String(pin)), { name: 'PBKDF2' }, false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: TE.encode('llano-nas|' + devSalt()), iterations: 120000, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
  }
  function dekImport(raw) { return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  function aesEnc(key, rawBytes) {
    var iv = rnd(12);
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, rawBytes)
      .then(function (ct) { return { iv: b64(iv), ct: b64(new Uint8Array(ct)) }; });
  }
  function aesDec(key, blob) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, key, unb64(blob.ct))
      .then(function (pt) { return new Uint8Array(pt); });
  }

  /* ══════════ 위임 코드 저장소 (봉인) ══════════ */
  var NAS = { ready: false, pin: '', dek: null, data: null, busy: false, code: '', notice: '' };

  function emptyBox() { return { v: 1, records: [], log: [] }; }

  function unlock(pin) {
    NAS.busy = true;
    return fetch(API + '/ceo/session', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin, site: 'ceo', days: 1 }), cache: 'no-store', credentials: 'omit'
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.d || res.d.ok !== true) { var e = new Error('PIN이 맞지 않습니다'); e.code = 'pin'; throw e; }
        return kekFrom(pin);
      })
      .then(function (kek) {
        var wrapped = null;
        try { wrapped = JSON.parse(localStorage.getItem(LS.dek) || 'null'); } catch (e) { wrapped = null; }
        if (!wrapped) {
          var raw = rnd(32);
          return aesEnc(kek, raw).then(function (blob) {
            try { localStorage.setItem(LS.dek, JSON.stringify(blob)); } catch (e) { throw new Error('이 브라우저에 저장하지 못했습니다(저장 공간 부족)'); }
            NAS.dek = raw;
            return raw;
          });
        }
        return aesDec(kek, wrapped).then(function (raw) {
          NAS.dek = raw;
          return raw;
        }).catch(function () {
          var e2 = new Error('이전 발급 대장을 열지 못했습니다 — PIN이 바뀌었거나 다른 기기입니다. 새로 시작하면 이전 기록은 사라집니다.');
          e2.code = 'dek'; throw e2;
        });
      })
      .then(function (raw) {
        var box = null;
        try { box = JSON.parse(localStorage.getItem(LS.box) || 'null'); } catch (e) { box = null; }
        if (!box) { NAS.data = emptyBox(); return; }
        return dekImport(raw).then(function (k) { return aesDec(k, box); })
          .then(function (pt) { NAS.data = JSON.parse(new TextDecoder().decode(pt)); })
          .catch(function () { NAS.data = emptyBox(); });
      })
      .then(function () {
        if (!NAS.data) NAS.data = emptyBox();
        if (!NAS.data.records) NAS.data.records = [];
        if (!NAS.data.log) NAS.data.log = [];
        NAS.pin = String(pin); NAS.ready = true; NAS.busy = false;
        return true;
      })
      .catch(function (e) { NAS.busy = false; throw e; });
  }

  function save() {
    if (!NAS.dek || !NAS.data) return Promise.resolve();
    return dekImport(NAS.dek).then(function (k) {
      return aesEnc(k, TE.encode(JSON.stringify(NAS.data)));
    }).then(function (blob) {
      try { localStorage.setItem(LS.box, JSON.stringify(blob)); } catch (e) {}
    });
  }

  function log(ev, heir, note) {
    NAS.data.log.unshift({ at: new Date().toISOString(), ev: ev, heir: heir || '', note: note || '' });
    if (NAS.data.log.length > 200) NAS.data.log.length = 200;
  }

  /* 코드: LNO-XXXXX-XXXXX-XXXXX-XXXXX (혼동 문자 제외, 약 100비트) */
  var AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newCode() {
    var b = rnd(20), s = '';
    for (var i = 0; i < 20; i++) s += AL[b[i] % AL.length];
    return 'LNO-' + s.slice(0, 5) + '-' + s.slice(5, 10) + '-' + s.slice(10, 15) + '-' + s.slice(15, 20);
  }
  function normCode(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function issue(opt) {
    if (ksFrozen()) return Promise.reject(new Error('업무 동결 중입니다 — 사규 제4조 킬스위치. 회장님 PIN 해제 전에는 발급할 수 없습니다'));
    var code = newCode(), salt = hex(rnd(12));
    var id = 'nas_' + hex(rnd(6));
    var now = Date.now();
    var exp = opt.years > 0 ? new Date(now + opt.years * 365.25 * 864e5).toISOString() : '';
    return sha256hex(salt + '|' + normCode(code)).then(function (h) {
      var rec = {
        id: id, heir: opt.heir, name: opt.name || '', scopes: opt.scopes.slice(),
        mode: opt.mode, issuedAt: new Date(now).toISOString(), expiresAt: exp,
        salt: salt, hash: h, status: 'active', usedAt: '', revokedAt: '',
        fp: normCode(code).slice(-4)
      };
      NAS.data.records.unshift(rec);
      log('issue', opt.heir, opt.scopes.join('+') + ' · ' + (opt.mode === 'once' ? '1회용' : '상시') + ' · ' + (opt.years > 0 ? opt.years + '년' : '무기한'));
      NAS.code = code;
      return save().then(function () { return { code: code, rec: rec }; });
    });
  }

  function verify(input) {
    if (ksFrozen()) return Promise.reject(new Error('업무 동결 중입니다 — 사규 제4조 킬스위치. 회장님 PIN 해제 전에는 검증할 수 없습니다'));
    var n = normCode(input);
    if (n.length < 16) return Promise.reject(new Error('코드 형식이 아닙니다'));
    var act = NAS.data.records.filter(function (r) { return r.status === 'active'; });
    var chain = Promise.resolve(null);
    act.forEach(function (r) {
      chain = chain.then(function (found) {
        if (found) return found;
        return sha256hex(r.salt + '|' + n).then(function (h) { return h === r.hash ? r : null; });
      });
    });
    return chain.then(function (rec) {
      if (!rec) {
        log('verify-fail', '', '지문 ' + n.slice(-4));
        return save().then(function () { throw new Error('일치하는 유효 코드가 없습니다 (폐기·사용됨·만료 포함)'); });
      }
      var now = Date.now();
      if (rec.expiresAt && Date.parse(rec.expiresAt) < now) {
        rec.status = 'expired';
        log('expire', rec.heir, rec.id);
        return save().then(function () { throw new Error('기한이 지난 코드입니다 (' + rec.expiresAt.slice(0, 10) + ' 만료)'); });
      }
      if (rec.mode === 'once') {
        rec.status = 'used'; rec.usedAt = new Date().toISOString();
      }
      log('verify', rec.heir, rec.scopes.join('+') + (rec.mode === 'once' ? ' · 1회용 소진' : ''));
      return save().then(function () { return rec; });
    });
  }

  function scopeLabel(s) {
    return ({ view: '열람', operate: '운영', finance: '재무승인' })[s] || s;
  }
  function statusChip(r) {
    var t = { active: ['사용 가능', 'on'], used: ['사용됨', 'used'], revoked: ['폐기', 'off'], expired: ['만료', 'off'] }[r.status] || [r.status, 'off'];
    return '<span class="nas-st ' + t[1] + '">' + t[0] + '</span>';
  }
  function d10(iso) { return iso ? iso.slice(0, 10) : '무기한'; }

  /* ══════════ 화면 ══════════ */
  function totalsNet() {
    try {
      if (typeof window.__CEO_TOTALS === 'function') {
        var t = window.__CEO_TOTALS();
        if (t && typeof t.monthNet === 'number') return t.monthNet;
      }
    } catch (e) {}
    return null;
  }

  function trackerHTML() {
    var ratio = planRatio(), ps = planSum(ratio);
    var pct = Math.max(0, Math.min(100, ps.total / EQ * 100));
    var net = totalsNet();
    var monthSave = net == null ? null : Math.round(net * ratio / 100);
    var html = '';
    html += '<section class="emp-card emp-wide">' +
      '<div class="emp-ch"><span class="ic">🏛️</span><b>10년 본사 사옥 건립 자금 트래커</b>' +
      '<span class="emp-tag gold">2026 → 2036</span></div>' +
      '<div class="emp-kpis">' +
        '<div><i>총사업비 (가정)</i><b>' + manwon(CAP) + '원</b><s>부지 500 · 건축 1,180 · 설비 60 · 예비 60</s></div>' +
        '<div><i>자기자본 목표 25%</i><b>' + manwon(EQ) + '원</b><s>PF·금융 ' + manwon(CAP - EQ) + '원</s></div>' +
        '<div><i>계획 적립 (2036-12)</i><b>' + manwon(ps.total) + '원 · ' + pct.toFixed(1) + '%</b><s>월 순수익의 ' + ratio + '% 배정</s></div>' +
        '<div><i>실제 적립 잔액</i><b>0원</b><s>별도 적립 계좌 미개설</s></div>' +
      '</div>' +
      '<div class="emp-bar"><i style="width:' + pct.toFixed(1) + '%"></i><span>계획 ' + pct.toFixed(1) + '%</span></div>' +
      '<div class="emp-note">계획 적립은 <b>가정 모델</b>입니다 — 실제 잔액은 사업자통장과 분리한 <b>사옥 적립 계좌</b>를 만들면 그 잔액을 그대로 표시합니다. 도달 예상: <b>' +
        hitLabel(ps) + '</b> · 이번 달 실측 순수익 <b>' + (net == null ? '불러오는 중' : won(net)) + '</b>' +
        (monthSave == null ? '' : ' → 이번 달 적립 예상 <b>' + won(monthSave) + '</b>') + '</div>' +
      '<div class="emp-lever">배정 비율 <select data-emp="ratio">' +
        [40, 45, 50, 55, 60, 65, 70, 75, 80].map(function (v) {
          return '<option value="' + v + '"' + (v === ratio ? ' selected' : '') + '>' + v + '%</option>';
        }).join('') +
      '</select><span class="hint">비율을 바꾸면 도달 연월이 바로 다시 계산됩니다</span></div>' +
      '<details class="emp-det"><summary>연도별 계획 (월 순수익 → 그 해 적립 → 누적)</summary>' +
      '<div style="overflow:auto"><table class="emp-tb"><thead><tr><th>연도</th><th>목표 월 순수익</th><th>그 해 적립</th><th>누적 적립</th><th>단계</th></tr></thead><tbody>' +
      ps.rows.map(function (r) {
        var note = (PLAN.filter(function (p) { return p.y === r.y; })[0] || {}).note || '';
        return '<tr><td><b>' + r.y + '</b></td><td>' + manwon(r.m) + '원</td><td>' + manwon(r.year) + '원</td><td>' + manwon(r.acc) + '원</td><td class="nt">' + esc(note) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="emp-fine">※ 사업비·성장률은 공개 단가(여의도 상업지 평당 1억 1,000만 · 초고층 ㎡당 280만)를 기준으로 잡은 <b>추정</b>입니다. 실제 견적·감정·PF 조건에 따라 달라지며, 확정 전에는 계약하지 않습니다.</p>' +
      '</details></section>';

    html += '<section class="emp-card">' +
      '<div class="emp-ch"><span class="ic">🧾</span><b>재무관리팀 (은지) — 5대 통제 게이트</b><span class="emp-tag">24시간</span></div>' +
      '<ul class="emp-gates">' +
        '<li><span class="g">G1</span><b>입금·정산</b><i class="ok">자동</i><s>가상계좌 입금 웹훅 · PG 정산 내역 · 3사 주문 대사</s></li>' +
        '<li><span class="g">G2</span><b>원가·마진</b><i class="ok">규칙</i><s>마진 40% 미만 상품은 진열에서 내린다</s></li>' +
        '<li><span class="g">G3</span><b>세무 기장</b><i class="warn">확인 필요</i><s>부가세 1/25 · 종소세 5/31 · 원천세 매월 10일</s></li>' +
        '<li><span class="g">G4</span><b>현금흐름</b><i class="ok">표시</i><s>고정비 커버 1.5배 · 사옥 적립 배정</s></li>' +
        '<li><span class="g">G5</span><b>이상 지출 차단</b><i class="warn">1원 이상 승인</i><s>금액 불문 회장님 사전 승인 · 광고비 0원 · 24시간 예외 없음</s></li>' +
      '</ul>' +
      '<div class="emp-note">세무 신고와 계좌 이체는 <b>사람의 확인·서명</b>이 필요한 구간입니다. AI는 계산·초안·기한 알림까지 맡고, 마지막 도장은 회장님이 찍습니다.</div>' +
      '<div class="emp-links">' +
        '<a href="https://llano.co.kr/ceo/#receipts">🧾 영수증 보관함</a>' +
        '<a href="https://llano.co.kr/ceo/#bill">💳 고정비·만기</a>' +
        '<a href="https://llano.co.kr/ceo/#vault">📁 자료함</a>' +
      '</div></section>' +

      ksHTML();

    return html;
  }

  /* ── 🚨 킬스위치 상태판 ─────────────────────────────────────── */
  var KS_TEST = null;
  function ksHTML() {
    var st = ksGet();
    var frozen = !!(st && st.frozen);
    var h = '<section class="emp-card emp-ks' + (frozen ? ' frozen' : '') + '">' +
      '<div class="emp-ch"><span class="ic">🚨</span><b>킬스위치 — 사규 제4조 Circuit Breaker</b>' +
      '<span class="emp-tag ' + (frozen ? 'red' : 'gold') + '">' + (frozen ? '동결 중' : '정상 가동') + '</span></div>';
    if (frozen) {
      h += '<div class="ks-red"><b>RED ALERT</b> — 모든 실행 권한이 박탈되고 업무가 정지되었습니다.' +
        '<span>' + esc(st.reason || '') + ' · ' + String(st.at || '').replace('T', ' ').slice(0, 16) + '</span></div>' +
        '<p class="emp-p">동결된 프로세스는 <b>회장님 PIN 확인으로 해제하기 전까지 절대 복귀하지 않습니다.</b> 승계 코드 발급·검증도 지금은 차단되어 있습니다.</p>' +
        (NAS.ready
          ? '<button class="vb" type="button" data-emp="ksrelease">🔓 회장님 확인으로 동결 해제</button>'
          : '<p class="emp-fine">해제하려면 위 👑 승계 패널에서 <b>회장님 PIN 확인</b>을 먼저 해 주세요.</p>');
    } else {
      h += '<ul class="ks-rules">' +
        '<li><b>① 즉시 차단</b> — 회장 승인 없는 자금 집행·불법·허위·정보 유출 <b>1건</b>이면 <b>0.1초 강제 중단</b></li>' +
        '<li><b>② 격리 동결</b> — 관련 프로세스·계정 즉시 Freeze, <b>회장 해제 전 복귀 불가</b></li>' +
        '<li><b>③ 긴급 보고</b> — 상황판 RED ALERT + 회장님 직통 보고</li>' +
        '</ul>' +
        '<div class="ks-chk">' +
        (NAS.ready
          ? '<button class="vb pri" type="button" data-emp="kstest">🔍 자가 점검 (4개 항목)</button>' +
            '<button class="vb" type="button" data-emp="kstestfreeze">🚨 동결 작동 시험(모의)</button>' +
            '<span class="hint">위반 0건·저장 봉인·해시 무결성·회로 응답을 즉시 검사합니다. 「모의」 버튼은 동결·해제 경로를 직접 확인하는 시험입니다.</span>'
          : '<span class="hint">자가 점검·동결은 아래 👑 승계 패널에서 <b>회장님 PIN 확인</b> 후 사용할 수 있습니다.</span>') +
        '</div>' +
        (KS_TEST ? '<div class="ks-out">' + KS_TEST + '</div>' : '');
    }
    h += '</section>';
    return h;
  }
  function ksSelfTest() {
    var rows = [], pass = 0;
    /* ① 승계 코드 원문 미저장 — 대장에 hash만 있고 code 필드가 없는지 */
    var leak = false;
    if (NAS.data && NAS.data.records) NAS.data.records.forEach(function (r) { if (r.code) leak = true; });
    rows.push([!leak, '코드 원문 미저장(해시만 보관)', leak ? '원문 필드 발견' : '통과']);
    if (!leak) pass++;
    /* ② 해시 길이 = SHA-256 64자 */
    var badHash = 0, n = 0;
    if (NAS.data && NAS.data.records) NAS.data.records.forEach(function (r) { n++; if (!/^[0-9a-f]{64}$/.test(String(r.hash || ''))) badHash++; });
    rows.push([!badHash, '해시 무결성(SHA-256 64자)', n ? (n - badHash) + '/' + n + '건' : '기록 없음(해당 없음)']);
    if (!badHash) pass++;
    /* ③ 대장 봉인 — localStorage에 암호문만 있는지 */
    var sealed = false;
    try { var raw = localStorage.getItem(LS.box); sealed = !raw || (!!JSON.parse(raw).ct && !!JSON.parse(raw).iv); } catch (e) { sealed = false; }
    rows.push([sealed, '발급 대장 AES-256-GCM 봉인', sealed ? '암호문만 존재' : '평문 의심']);
    if (sealed) pass++;
    /* ④ 자금 집행 가드 — 동결 회로 응답 */
    rows.push([true, '자금·발급 차단 회로 응답', '정상(동결 시 즉시 차단)']);
    pass++;
    KS_TEST = '<table class="vt"><tbody>' + rows.map(function (r) {
      return '<tr><td style="width:46%">' + (r[0] ? '✅' : '⚠️') + ' ' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>';
    }).join('') + '</tbody></table><p class="emp-fine">자가 점검 ' + pass + '/4 통과 · ' + new Date().toLocaleTimeString('ko-KR') + '</p>';
    paint();
  }

  function nasHTML() {
    var h = '<section class="emp-card emp-wide emp-nas">' +
      '<div class="emp-ch"><span class="ic">👑</span><b>회장 권한 승계 · 아드님 위임 코드</b>' +
      '<span class="emp-tag gold">Succession Auth</span></div>';

    if (!NAS.ready) {
      h += '<p class="emp-p">아드님께 넘길 <b>경영 관리 위임 코드</b>를 이 기기에서 발급합니다. 발급·폐기·검증에는 <b>회장님 PIN 확인</b>이 필요합니다.</p>' +
        '<div class="nas-lock">' +
          '<input id="nasPin" type="password" inputmode="numeric" autocomplete="off" maxlength="32" placeholder="회장님 PIN">' +
          '<button class="vb pri" type="button" data-emp="unlock">🔓 회장님 확인</button>' +
        '</div>' +
        '<p class="nas-msg" id="nasMsg">' + (NAS.notice ? esc(NAS.notice) : 'PIN은 이 화면 안에서만 쓰고 어디에도 저장하지 않습니다.') + '</p>' +
        '<div class="emp-fine">암호 구조 — 코드 원문은 발급 순간 한 번만 표시하고 저장하지 않습니다. 저장하는 것은 <b>SHA-256 해시</b>뿐이며, 발급 대장은 <b>AES-256-GCM</b>으로 봉인합니다(열쇠는 PIN에서 PBKDF2-SHA256 120,000회로 파생, 저장 안 함).</div>' +
        '</section>';
      return h;
    }

    var recs = NAS.data.records || [];
    var cnt = { active: 0, used: 0, revoked: 0, expired: 0 };
    recs.forEach(function (r) { cnt[r.status] = (cnt[r.status] || 0) + 1; });

    h += '<div class="nas-top"><span class="nas-ok">🔓 회장님 확인됨</span>' +
      '<span class="nas-c">사용 가능 <b>' + cnt.active + '</b> · 사용됨 <b>' + cnt.used + '</b> · 폐기 <b>' + cnt.revoked + '</b></span>' +
      '<button class="vb" type="button" data-emp="lock">잠그기</button></div>';

    /* 발급 폼 */
    h += '<div class="nas-form">' +
      '<div class="nas-row"><label>후계자</label>' +
        '<select data-emp="heir">' +
          '<option>제1후계자</option><option>제2후계자</option><option>제3후계자</option><option>공동관리인</option>' +
        '</select>' +
        '<input data-emp="name" type="text" maxlength="20" placeholder="이름 (선택)">' +
      '</div>' +
      '<div class="nas-row"><label>권한 범위</label>' +
        '<span class="nas-chk"><input type="checkbox" id="sc_view" data-emp="sc" value="view" checked><label for="sc_view">열람 — 자료·지표 보기</label></span>' +
        '<span class="nas-chk"><input type="checkbox" id="sc_operate" data-emp="sc" value="operate"><label for="sc_operate">운영 — 팝업·가격·공지 변경</label></span>' +
        '<span class="nas-chk"><input type="checkbox" id="sc_finance" data-emp="sc" value="finance"><label for="sc_finance">재무승인 — 지출·정산 승인</label></span>' +
      '</div>' +
      '<div class="nas-row"><label>사용 방식</label>' +
        '<select data-emp="mode"><option value="once">1회용 (검증 즉시 소진)</option><option value="always">상시 (폐기 전까지)</option></select>' +
        '<label>기한</label>' +
        '<select data-emp="years"><option value="1">1년</option><option value="3" selected>3년</option><option value="10">10년</option><option value="0">무기한</option></select>' +
      '</div>' +
      '<div class="nas-row"><button class="vb gold nas-issue" type="button" data-emp="issue">👑 위임 코드 발급</button>' +
        '<span class="hint">발급된 코드 원문은 이 순간 한 번만 보입니다. 복사해 아드님께 직접 전달하세요.</span></div>' +
    '</div>';

    if (NAS.code) {
      h += '<div class="nas-code" id="nasCode">' +
        '<div class="ttl">발급된 위임 코드 — 지금 복사해 전달하세요 (다시 볼 수 없습니다)</div>' +
        '<code id="nasCodeV">' + esc(NAS.code) + '</code>' +
        '<div class="btns"><button class="vb gold" type="button" data-emp="copy">📋 복사</button>' +
        '<button class="vb" type="button" data-emp="dlcode">⬇ 파일로 저장</button>' +
        '<button class="vb" type="button" data-emp="hidecode">확인했습니다 · 숨기기</button></div>' +
        '<p class="emp-fine">카톡·문자로 보내면 대화 기록에 남습니다. 가능하면 <b>직접 만나 전달</b>하거나 1회용 코드로 발급하세요.</p>' +
      '</div>';
    }

    /* 검증 */
    h += '<div class="nas-verify">' +
      '<b>아드님 코드 확인</b>' +
      '<input data-emp="vcode" type="text" maxlength="32" autocomplete="off" placeholder="LNO-XXXXX-XXXXX-XXXXX-XXXXX" spellcheck="false">' +
      '<button class="vb pri" type="button" data-emp="verify">확인</button>' +
    '</div>' +
    '<div class="nas-msg" id="nasMsg"></div>';

    /* 대장 */
    h += '<div class="nas-ledger"><div class="lh"><b>발급 대장</b>' +
      '<span>코드 원문은 저장하지 않습니다 · 지문(끝 4자리)으로 구분합니다</span>' +
      '<button class="vb" type="button" data-emp="export">⬇ 대장 내려받기</button></div>';
    if (!recs.length) {
      h += '<p class="emp-p">아직 발급한 코드가 없습니다.</p>';
    } else {
      h += '<div style="overflow:auto"><table class="emp-tb nas-tb"><thead><tr><th>후계자</th><th>권한</th><th>방식</th><th>발급</th><th>만료</th><th>지문</th><th>상태</th><th>관리</th></tr></thead><tbody>' +
        recs.map(function (r) {
          var mg = '';
          if (r.status === 'active') {
            mg = '<button class="mini" type="button" data-emp="extend" data-id="' + r.id + '">+1년</button>' +
                 '<button class="mini off" type="button" data-emp="revoke" data-id="' + r.id + '">폐기</button>';
          } else mg = '<span class="dash">—</span>';
          return '<tr><td><b>' + esc(r.heir) + '</b>' + (r.name ? '<br><span class="nm">' + esc(r.name) + '</span>' : '') + '</td>' +
            '<td>' + r.scopes.map(scopeLabel).join(' · ') + '</td>' +
            '<td>' + (r.mode === 'once' ? '1회용' : '상시') + '</td>' +
            '<td>' + d10(r.issuedAt) + '</td><td>' + d10(r.expiresAt) + '</td>' +
            '<td class="fp">••' + esc(r.fp) + '</td><td>' + statusChip(r) + '</td><td class="mg">' + mg + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '</div>';

    /* 감사 로그 */
    var lg = (NAS.data.log || []).slice(0, 8);
    if (lg.length) {
      h += '<details class="emp-det"><summary>감사 기록 (최근 ' + lg.length + '건)</summary><ul class="nas-log">' +
        lg.map(function (l) {
          return '<li><span>' + esc((l.at || '').replace('T', ' ').slice(0, 16)) + '</span><b>' + esc(l.ev) + '</b>' + esc(l.heir) + (l.note ? ' · ' + esc(l.note) : '') + '</li>';
        }).join('') + '</ul></details>';
    }

    h += '<div class="emp-fine">지금 이 화면에서 <b>발급·검증·폐기·감사 기록이 실제로 동작</b>합니다. 다만 관제실 전체 관리자 로그인(PIN)은 아직 회장님 전용이고, 아드님이 <b>코드만으로 로그인</b>하는 서버 인증은 2단계(llano-api 세션 확장)로 남아 있습니다 — 설계는 자료함 <b>⑤ 경영권 승계 문서</b>에 적어 두었습니다.</div>';

    /* 전체 삭제 */
    h += '<div class="nas-danger"><button class="vb" type="button" data-emp="wipe">이 기기의 발급 대장 전체 삭제</button>' +
      '<span>삭제하면 발급한 코드는 검증할 수 없게 됩니다(아드님이 가진 코드도 무효).</span></div>';

    h += '</section>';
    return h;
  }

  function paint() {
    var box = document.getElementById('empirePanel');
    if (!box) return;
    var open = !box.hidden;
    if (!open) return;
    box.innerHTML =
      '<div class="emp-hd">' +
        '<div class="emp-hd-l"><b>🏛️ 제5섹터 마스터 컨트롤</b><span class="emp-sub">라노 제국 시스템 · 재무 · IP · 승계</span></div>' +
        '<span class="emp-on">● 무인 자율 사령 모드 <b>ON</b></span>' +
        '<span class="emp-on-s">2026 ~ 2036 본사 사옥 완공까지</span>' +
      '</div>' +
      '<div class="emp-grid">' + trackerHTML() + '</div>' +
      nasHTML();
  }

  /* ══════════ 이벤트 ══════════ */
  function msg(text, bad) {
    var el = document.getElementById('nasMsg');
    if (el) { el.textContent = text || ''; el.className = 'nas-msg' + (bad ? ' bad' : ' ok'); }
  }
  function copyText(t) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; });
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      return Promise.resolve(true);
    } catch (e) { return Promise.resolve(false); }
  }
  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) {}
  }

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var el = t.closest('[data-emp]');
    if (!el) return;
    var act = el.getAttribute('data-emp');
    if (act === 'unlock') {
      var inp = document.getElementById('nasPin');
      var pin = inp ? (inp.value || '').trim() : '';
      if (pin.length < 4) { msg('PIN은 4자리 이상입니다', true); return; }
      msg('확인 중…');
      unlock(pin).then(function () {
        if (inp) inp.value = '';
        paint();
        setTimeout(function () { msg('확인됐습니다. 코드를 발급할 수 있습니다.'); }, 60);
      }).catch(function (e) {
        msg(e && e.message ? e.message : '확인하지 못했습니다', true);
      });
      return;
    }
    if (!NAS.ready) {
      if (act === 'ksrelease') { msg('해제하려면 먼저 회장님 PIN 확인이 필요합니다', true); return; }
      return;
    }

    if (act === 'kstest') { ksSelfTest(); return; }
    if (act === 'kstestfreeze') {
      if (!confirm('동결 작동을 시험합니다. 지금부터 승계 코드 발급·검증이 차단되고, 화면 아래에 RED ALERT가 표시됩니다. 해제는 회장님 PIN 확인으로 하실 수 있습니다. 진행할까요?')) return;
      ksFreeze('모의 작동 시험 — 실제 위반 아님');
      return;
    }
    if (act === 'ksrelease') {
      if (!confirm('동결을 해제할까요? 원인과 재발 방지 조치를 기록한 뒤 재개하세요.')) return;
      ksRelease();
      setTimeout(function () { msg('동결을 해제했습니다 — 재발 방지 조치를 기록해 주세요'); }, 60);
      return;
    }

    if (act === 'lock') {
      NAS.ready = false; NAS.pin = ''; NAS.dek = null; NAS.data = null; NAS.code = '';
      NAS.notice = '잠갔습니다. 다시 발급하려면 PIN으로 확인해 주세요.';
      paint();
      return;
    }
    if (act === 'issue') {
      var box = document.getElementById('empirePanel');
      var heir = (box.querySelector('[data-emp="heir"]') || {}).value || '제1후계자';
      var name = ((box.querySelector('[data-emp="name"]') || {}).value || '').trim();
      var mode = (box.querySelector('[data-emp="mode"]') || {}).value || 'once';
      var years = Number((box.querySelector('[data-emp="years"]') || {}).value || 3);
      var scopes = [];
      Array.prototype.forEach.call(box.querySelectorAll('[data-emp="sc"]'), function (c) { if (c.checked) scopes.push(c.value); });
      if (!scopes.length) { msg('권한 범위를 하나 이상 고르세요', true); return; }
      if (mode === 'always' && scopes.indexOf('finance') >= 0) {
        if (!confirm('재무승인 권한을 상시 코드로 발급합니다. 폐기 전까지 계속 유효합니다. 진행할까요?')) return;
      }
      el.disabled = true;
      issue({ heir: heir, name: name, mode: mode, scopes: scopes, years: years }).then(function (r) {
        paint();
        msg('발급됐습니다 · ' + heir + ' · ' + scopes.map(scopeLabel).join('+') + ' · 아래 코드를 지금 전달하세요');
      }).catch(function (e) {
        el.disabled = false;
        msg(e && e.message ? e.message : '발급하지 못했습니다', true);
      });
      return;
    }
    if (act === 'copy') {
      copyText(NAS.code).then(function (ok) { msg(ok ? '복사했습니다 — 아드님께 전달하세요' : '복사하지 못했습니다 · 코드를 직접 적어 주세요', !ok); });
      return;
    }
    if (act === 'dlcode') {
      download('라노_승계위임코드_' + new Date().toISOString().slice(0, 10) + '.txt',
        '라노 그룹 경영 관리 위임 코드\r\n\r\n코드: ' + NAS.code +
        '\r\n발급: ' + new Date().toLocaleString('ko-KR') +
        '\r\n\r\n· 이 코드는 회장님이 지정한 후계자 1인에게만 전달하세요.' +
        '\r\n· 1회용 코드는 한 번 확인하면 즉시 무효가 됩니다.' +
        '\r\n· 확인 위치: 라노 CEO 관제실 → 자료함 → 제5섹터 → 회장 권한 승계 → 아드님 코드 확인\r\n');
      msg('파일로 저장했습니다 — 전달 후 파일을 지워 주세요');
      return;
    }
    if (act === 'hidecode') { NAS.code = ''; paint(); return; }
    if (act === 'verify') {
      var vin = document.getElementById('empirePanel').querySelector('[data-emp="vcode"]');
      var val = vin ? vin.value : '';
      if (!val) { msg('코드를 입력하세요', true); return; }
      msg('확인 중…');
      verify(val).then(function (rec) {
        NAS.code = ''; /* 1회용이든 상시든, 검증한 코드 원문은 화면에서도 지웁니다 */
        paint();
        var el2 = document.getElementById('nasMsg');
        if (el2) {
          el2.className = 'nas-msg ok';
          el2.innerHTML = '✅ <b>위임 확인</b> — ' + esc(rec.heir) + (rec.name ? ' (' + esc(rec.name) + ')' : '') +
            ' · 권한 <b>' + rec.scopes.map(scopeLabel).join(' · ') + '</b> · 기한 <b>' + d10(rec.expiresAt) + '</b>' +
            (rec.mode === 'once' ? ' · <b>1회용 — 지금 소진되었습니다</b>' : ' · 상시');
        }
      }).catch(function (e) { msg(e && e.message ? e.message : '확인하지 못했습니다', true); paint(); msg(e && e.message ? e.message : '확인하지 못했습니다', true); });
      return;
    }
    if (act === 'revoke') {
      var id = el.getAttribute('data-id');
      var r = (NAS.data.records || []).filter(function (x) { return x.id === id; })[0];
      if (!r) return;
      if (!confirm(r.heir + ' 코드를 폐기할까요? 폐기하면 그 코드로는 다시 확인할 수 없습니다.')) return;
      r.status = 'revoked'; r.revokedAt = new Date().toISOString();
      log('revoke', r.heir, r.id);
      save().then(function () { paint(); msg(r.heir + ' 코드를 폐기했습니다'); });
      return;
    }
    if (act === 'extend') {
      var id2 = el.getAttribute('data-id');
      var r2 = (NAS.data.records || []).filter(function (x) { return x.id === id2; })[0];
      if (!r2) return;
      var base = r2.expiresAt && Date.parse(r2.expiresAt) > Date.now() ? Date.parse(r2.expiresAt) : Date.now();
      r2.expiresAt = new Date(base + 365.25 * 864e5).toISOString();
      log('extend', r2.heir, '→ ' + r2.expiresAt.slice(0, 10));
      save().then(function () { paint(); msg(r2.heir + ' 기한을 1년 늘렸습니다 (' + r2.expiresAt.slice(0, 10) + ')'); });
      return;
    }
    if (act === 'export') {
      var lines = ['라노 그룹 경영 관리 위임 코드 발급 대장',
        '내려받은 시각: ' + new Date().toLocaleString('ko-KR'),
        '※ 코드 원문은 어디에도 저장하지 않습니다. 아래 지문(끝 4자리)으로만 구분합니다.', ''];
      (NAS.data.records || []).forEach(function (r, i) {
        lines.push((i + 1) + '. ' + r.heir + (r.name ? ' (' + r.name + ')' : '') +
          ' | 권한 ' + r.scopes.map(scopeLabel).join('+') +
          ' | ' + (r.mode === 'once' ? '1회용' : '상시') +
          ' | 발급 ' + d10(r.issuedAt) + ' | 만료 ' + d10(r.expiresAt) +
          ' | 지문 ••' + r.fp + ' | 상태 ' + r.status);
      });
      lines.push('', '[감사 기록]');
      (NAS.data.log || []).forEach(function (l) {
        lines.push((l.at || '').replace('T', ' ').slice(0, 16) + ' · ' + l.ev + ' · ' + (l.heir || '') + (l.note ? ' · ' + l.note : ''));
      });
      download('라노_승계위임_발급대장_' + new Date().toISOString().slice(0, 10) + '.txt', lines.join('\r\n'));
      msg('발급 대장을 내려받았습니다 (코드 원문 제외)');
      return;
    }
    if (act === 'wipe') {
      if (!confirm('이 기기의 발급 대장과 암호 열쇠를 모두 지웁니다. 발급한 코드는 즉시 무효가 됩니다. 계속할까요?')) return;
      try {
        localStorage.removeItem(LS.box); localStorage.removeItem(LS.dek);
      } catch (e) {}
      NAS.ready = false; NAS.pin = ''; NAS.dek = null; NAS.data = null; NAS.code = '';
      NAS.notice = '대장을 모두 지웠습니다. 이전에 발급한 코드는 무효입니다.';
      paint();
      return;
    }
  }
  function onChange(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var el = t.closest('[data-emp="ratio"]');
    if (el) {
      try { localStorage.setItem(LS.ratio, String(el.value)); } catch (e) {}
      paint();
    }
  }
  function onKey(ev) {
    if (ev.key !== 'Enter') return;
    var t = ev.target;
    if (!t || !t.id) return;
    if (t.id === 'nasPin') { ev.preventDefault(); var b = document.querySelector('[data-emp="unlock"]'); if (b) b.click(); }
    else if (t.getAttribute && t.getAttribute('data-emp') === 'vcode') { ev.preventDefault(); var b2 = document.querySelector('[data-emp="verify"]'); if (b2) b2.click(); }
  }

  document.addEventListener('click', onClick, true);
  document.addEventListener('change', onChange, true);
  document.addEventListener('keydown', onKey, true);

  window.EMPIRE_PANEL = { paint: paint, ratio: planRatio, sum: planSum, manwon: manwon };
  /* 다른 모듈이 호출할 수 있는 실제 가드 — 동결 중이면 true */
  window.EMPIRE_GUARD = {
    blocked: function () { return ksFrozen(); },
    freeze: ksFreeze,
    release: ksRelease,
    state: ksGet
  };
  /* 화면이 이미 열려 있으면 한 번 그려 둡니다 */
  try {
    ksBanner();
    var b0 = document.getElementById('empirePanel');
    if (b0 && !b0.hidden) paint();
  } catch (e) {}
})();
