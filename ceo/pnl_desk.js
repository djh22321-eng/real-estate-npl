/* ══════════════════════════════════════════════════════════════════════════════
   💹 라노 실시간 손익판 — ceo/pnl.html 전용 스크립트 (2026-12-17)
   ──────────────────────────────────────────────────────────────────────────────
   · 들어오는 돈(매출) → 카드·스토어 수수료 → 세금(부가세·소득세) → 비용 → 순수익
   · 자료 출처(모두 llano-api 실시간 · 관제실 PIN/세션 토큰 필요)
       /ceo/receipts      확정 지출 원장(원화·달러·분류·날짜)
       /admin/leads       라노 부동산 정회원·단건 승인 결제
       /saju/admin/orders 명운사주 · 달결 입금 승인/완료
       /shop/admin/orders 라노마켓 결제·배송·완료 (X-Shop-Pin)
       /health            일레븐랩스(성우) 실시간 사용 글자
       /ceo/fup-alerts    상한 초과 고객 (서버 미배포면 0건으로 조용히 표시)
   · 숫자는 전부 실제 기록에서 계산합니다 — 가상·더미 값 0건.
   ══════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__LLANO_PNL_READY__) return;
  window.__LLANO_PNL_READY__ = true;

  var API = 'https://llano-api.djh22321.workers.dev';
  var SESSKEY = 'ceo.sess.v1';
  var PINKEY = 'ceo.pin.v1';

  /* ── 계산 기준값 (화면 아래 ‘산출 기준’에 그대로 적혀 있습니다) ── */
  var FX = 1430;             /* $1 = 1,430원 — 영수증의 원화 환산($5 → 7,150원)과 같은 기준 */
  var FEE_CARD = 0.058;      /* 카드 · 스마트스토어 결제 수수료 5.8% */
  var FEE_BANK = 0;          /* 계좌이체 · 무통장 0% */
  var VAT_IN = 1 / 11;       /* 일반과세 — 매출 가격에 포함된 부가세(10/110 = 9.09%) */
  var TAX_SOB = 0.165;       /* 사업소득세 15% + 지방소득세 1.5% (예상 충당) */
  var MARGIN_DEF = 0.30;     /* 라노마켓 위탁판매 마진율 기본 30%(상품원가 70%) */
  var EL_USD_PER_CHAR = 0.0002; /* 일레븐랩스 $5 = 25,000크레딧 ≈ 글자당 $0.0002 */

  var BIZ = [
    { id: 'one',      name: '라노 원',      ic: '🌿', note: 'LLANO One · 이용권·월 패스', pay: 'card' },
    { id: 'saju',     name: '명운사주',     ic: '🔮', note: '사주 상담 · A4 리포트',      pay: 'bank' },
    { id: 'dalkyeol', name: '달결',         ic: '🌙', note: '2030 연애·궁합·재회',        pay: 'bank' },
    { id: 'estate',   name: '라노 부동산',  ic: '🏠', note: '정회원 · LLANO Discovery',  pay: 'bank' },
    { id: 'market',   name: '라노마켓',     ic: '🛒', note: '위탁판매 실상품',            pay: 'card' }
  ];

  var CAT = {
    ai:        { label: 'AI·성우 사용료',        color: '#7C3AED' },
    fixed:     { label: '서버·도메인·사무실',     color: '#0EA5E9' },
    tool:      { label: '앱·구독 도구',           color: '#F59E0B' },
    reg:       { label: '특허·관공서 등록비',     color: '#64748B' },
    marketing: { label: '마케팅·홍보비',           color: '#EC4899' },
    cogs:      { label: '상품 원가(위탁·매입)',   color: '#0F766E' },
    etc:       { label: '기타',                   color: '#94A3B8' }
  };

  var P = {
    period: 'month',
    token: '', pin: '',
    busy: false,
    fupMissing: false,
    fup: [],
    fee: {},                 /* 사업별 결제수단 card|bank */
    d: null,
    shown: { rev: 0, fee: 0, tax: 0, cost: 0, net: 0, pct: 0 }
  };
  BIZ.forEach(function (b) { P.fee[b.id] = b.pay; });
  try { var saved = JSON.parse(localStorage.getItem('pnl.fee.v1') || 'null'); if (saved) BIZ.forEach(function (b) { if (saved[b.id]) P.fee[b.id] = saved[b.id]; }); } catch (e) {}

  /* ── 작은 도구들 ── */
  function $(s) { return document.querySelector(s); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function won(n) { var v = Math.round(num(n)); return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ko-KR') + '원'; }
  function pct(n) { var v = num(n); return (v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace(/\.0$/, '') + '%'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function kstDate(iso) {
    if (!iso) return '';
    var t = Date.parse(iso);
    if (!t) { var m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : ''; }
    return new Date(t + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function hm(iso) {
    var t = Date.parse(iso);
    if (!t) return '';
    var d = new Date(t + 9 * 3600 * 1000);
    return String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + String(d.getUTCDate()).padStart(2, '0') + ' ' +
      String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function todayKST() { return kstDate(new Date().toISOString()); }
  function shortErr(e) {
    if (!e) return '연결 실패';
    if (e.status === 401) return 'PIN 인증이 필요합니다';
    if (e.status === 404) return '아직 서버에 없습니다';
    var s = String(e.message || e);
    if (/Failed to fetch|NetworkError|load failed/i.test(s)) return '인터넷 연결을 확인해 주세요';
    return s.slice(0, 60);
  }
  function countUp(el, to, fmt, ms) {
    if (!el) return;
    var from = num(el.getAttribute('data-v'));
    el.setAttribute('data-v', to);
    if (from === to) { el.textContent = fmt(to); return; }
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), d = ms || 900;
    function frame(now) {
      var k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ── 인증 — 관제실이 localstorage 에 둔 세션 토큰을 그대로 씁니다(새 창에서도 로그인 없이) ── */
  function sessRead() {
    try {
      var j = JSON.parse(localStorage.getItem(SESSKEY) || 'null');
      if (j && j.t && (!j.until || Date.parse(j.until) > Date.now())) return j;
    } catch (e) {}
    return null;
  }
  function sessWrite(t, until) {
    P.token = String(t || '');
    try { localStorage.setItem(SESSKEY, JSON.stringify({ t: P.token, until: until || '' })); } catch (e) {}
  }
  function adminH() {
    var h = {};
    if (P.token) h['X-Admin-Token'] = P.token;
    if (P.pin) h['X-Admin-Pin'] = P.pin;
    return h;
  }
  function gate(show, msg) {
    var g = $('#pnlGate'), a = $('#pnlAuth');
    if (g) g.hidden = !show;
    if (a) {
      a.className = 'pnl-auth' + (show ? ' need' : '');
      a.textContent = show ? '🔒 PIN 필요' : '🔐 PIN 인증됨 · 관제실과 같은 세션';
    }
    if (msg) { var er = $('#pnlPinErr'); if (er) er.textContent = msg; }
  }

  function getJSON(path, extra) {
    var h = adminH();
    Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
    return fetch(API + path, { headers: h, cache: 'no-store', credentials: 'omit' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d || d.ok !== true) {
            var e = new Error((d && (d.message || d.error)) || ('응답 오류(' + r.status + ')'));
            e.status = r.status; e.code = d && d.error;
            throw e;
          }
          return d;
        });
      });
  }
  function postJSON(path, body) {
    var h = adminH();
    h['Content-Type'] = 'application/json';
    return fetch(API + path, { method: 'POST', headers: h, body: JSON.stringify(body || {}), cache: 'no-store', credentials: 'omit' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d || d.ok !== true) {
            var e = new Error((d && (d.message || d.error)) || ('처리 실패(' + r.status + ')'));
            e.status = r.status; e.code = d && d.error;
            throw e;
          }
          return d;
        });
      });
  }

  /* ── 기간 ── */
  function range() {
    var t = todayKST();
    if (P.period === 'today') return { from: t, to: t, label: '오늘(' + t.slice(5).replace('-', '/') + ')' };
    if (P.period === 'month') return { from: t.slice(0, 8) + '01', to: t, label: '이번 달(' + Number(t.slice(5, 7)) + '월)' };
    return { from: '2000-01-01', to: '9999-12-31', label: '전체 기간' };
  }
  function inR(when, r) { var d = kstDate(when); return !!d && d >= r.from && d <= r.to; }

  /* ══════════════ 자료 불러오기 ══════════════ */
  function load(silent, forceProbe) {
    if (P.busy) return Promise.resolve();
    P.busy = true;
    var btn = $('#pnlReload');
    if (btn && !silent) { btn.disabled = true; btn.classList.add('spin'); }
    function soft(p) { return p.catch(function (e) { return { __err: shortErr(e), __status: e && e.status }; }); }

    /* ① 먼저 /health(공개) — 서버가 어떤 경로를 열었는지 보고, 없는 경로는 부르지 않습니다.
       (없는 경로를 함부로 부르면 콘솔에 404 오류만 쌓입니다) */
    return soft(getJSON('/health')).then(function (health) {
      var hp = health && !health.__err ? health : null;
      var eps = (hp && Array.isArray(hp.endpoints)) ? hp.endpoints : [];
      var probeFup = true;   /* 2026-12-17 서버에 배포됨(/ceo/fup-alerts) — 없어도 404 로 조용히 지나갑니다 */
      var probeTr = !!(forceProbe || eps.indexOf('/ceo/traffic') >= 0);
      P.forced = probeFup;
      var shopH = P.pin ? { 'X-Shop-Pin': P.pin } : {};
      var jobs = [
        soft(getJSON('/ceo/receipts')),
        soft(getJSON('/admin/leads')),
        soft(getJSON('/saju/admin/orders')),
        soft(getJSON('/shop/admin/orders', shopH)),
        soft(getJSON('/saju/admin/members')),
        soft(getJSON('/ceo/llano-one')),
        probeFup ? soft(getJSON('/ceo/fup-alerts')) : Promise.resolve({ __off: true, __status: 404 }),
        probeTr ? soft(getJSON('/ceo/traffic')) : Promise.resolve({ __off: true, __status: 404 })
      ];
      return Promise.all(jobs).then(function (a) {
        var fupRaw = a[6];
        P.fupMissing = !!(fupRaw && (fupRaw.__off || fupRaw.__status === 404));
        P.fup401 = !!(fupRaw && fupRaw.__status === 401);
        P.fup = (P.fupMissing || P.fup401) ? [] : parseFup(fupRaw);
        P.trafficMissing = !!(a[7] && (a[7].__off || a[7].__status === 404));
        P.d = {
          receipts: a[0], leads: a[1], saju: a[2], shop: a[3], health: hp,
          members: a[4] && !a[4].__err ? a[4] : null,
          one: a[5] && !a[5].__err ? a[5] : null,
          traffic: a[7] && !a[7].__err && !a[7].__off ? a[7] : null,
          errors: [a[0], a[1], a[2], a[3]].filter(function (x) { return x && x.__err; }).map(function (x) { return x.__err; })
        };
        var unauth = [a[0], a[1], a[2]].some(function (x) { return x && x.__status === 401; });
        if (unauth) { P.token = ''; P.pin = ''; gate(true, '세션이 만료되었습니다. PIN을 다시 넣어 주세요.'); }
        P.lastAt = Date.now();
        render();
      });
    }).then(function () {
      P.busy = false;
      if (btn) { btn.disabled = false; btn.classList.remove('spin'); }
    });
  }

  /* ══════════════ 계산 ══════════════ */
  function margin() {
    try {
      var t = window.__CEO_TOTALS && window.__CEO_TOTALS();
      var m = t && Number(t.marketMargin);
      if (m > 0 && m < 1) return m;
    } catch (e) {}
    return MARGIN_DEF;
  }

  function compute() {
    var r = range(), d = P.d || {};
    var out = {
      r: r,
      rev: {}, total: 0, count: 0, waiting: 0, waitCount: 0,
      fee: 0, feeIfCard: 0, settled: 0,
      vat: 0, incomeTax: 0, tax: 0,
      cogs: 0, ledger: 0, expenses: 0,
      costByCat: {}, costByBiz: {}, costCount: 0, costItems: [],
      net: 0, rate: 0, margin: margin(),
      el: { used: 0, budget: 0, left: 0, krw: 0, pct: 0 }
    };
    BIZ.forEach(function (b) { out.rev[b.id] = { sum: 0, n: 0, tag: '' }; });

    /* ── 매출 ── */
    var leads = (d.leads && d.leads.leads) || [];
    leads.forEach(function (l) {
      var st = String(l.status || 'wait');
      var amt = num(l.payAmount);
      var when = l.approvedAt || l.updatedAt || l.at;
      if (!inR(when, r)) return;
      if (st === 'approved' || st === 'single') {
        out.rev.estate.sum += amt;
        if (amt > 0) { out.rev.estate.n++; out.count++; }
      } else if (st === 'wait' || st === 'review') {
        out.waiting += amt; out.waitCount++;
      }
    });

    var orders = (d.saju && d.saju.orders) || [];
    orders.forEach(function (o) {
      var st = String(o.status || 'wait');
      var amt = num(o.price);
      var when = o.approvedAt || o.updatedAt || o.at;
      if (!inR(when, r)) return;
      var dk = isDalkyeol(o);
      if (st === 'approved' || st === 'done') {
        var k = dk ? 'dalkyeol' : 'saju';
        out.rev[k].sum += amt; out.count++;
        if (amt > 0) out.rev[k].n++;
      } else if (st === 'wait') {
        out.waiting += amt; out.waitCount++;
      }
    });

    var sorders = (d.shop && d.shop.orders) || [];
    sorders.forEach(function (o) {
      var st = String(o.status || 'wait');
      var amt = num(o.total);
      if (!inR(o.at, r)) return;
      if (st === 'paid' || st === 'ship' || st === 'done') {
        out.rev.market.sum += amt; out.count++;
        if (amt > 0) out.rev.market.n++;
      } else if (st === 'wait') {
        out.waiting += amt; out.waitCount++;
      }
    });

    BIZ.forEach(function (b) { out.total += out.rev[b.id].sum; });
    out.rev.one.tag = '서버 결제 기록 없음';

    /* ── 결제 수수료 (사업별 결제수단 기준) ── */
    BIZ.forEach(function (b) {
      var rate = P.fee[b.id] === 'card' ? FEE_CARD : FEE_BANK;
      out.rev[b.id].fee = Math.round(out.rev[b.id].sum * rate);
      out.rev[b.id].rate = rate;
      out.rev[b.id].settled = out.rev[b.id].sum - out.rev[b.id].fee;
      out.fee += out.rev[b.id].fee;
      out.feeIfCard += Math.round(out.rev[b.id].sum * FEE_CARD);
    });
    out.settled = out.total - out.fee;

    /* ── 지출 원장 ── */
    var items = (d.receipts && d.receipts.receipts && d.receipts.receipts.items) || [];
    var picked = items.filter(function (it) { return inR(it.date, r); });
    out.costCount = picked.length;
    picked.forEach(function (it) {
      var amt = itemKrw(it);
      if (!amt) { out.costItems.push({ date: it.date, title: it.title, vendor: it.vendor, amt: 0 }); return; }
      var cat = catOf(it);
      out.costByCat[cat] = (out.costByCat[cat] || 0) + amt;
      var bid = bizOf(it);
      if (bid === 'split3') { ['market', 'dalkyeol', 'saju'].forEach(function (k) { out.costByBiz[k] = (out.costByBiz[k] || 0) + amt / 3; }); }
      else if (bid === 'shared') { out.costByBiz.shared = (out.costByBiz.shared || 0) + amt; }
      else { out.costByBiz[bid] = (out.costByBiz[bid] || 0) + amt; }
      out.ledger += amt;
      out.costItems.push({ date: it.date, title: it.title, vendor: it.vendor, amt: amt, cat: cat });
    });
    out.costByBiz.shared = out.costByBiz.shared || 0;

    /* ── 상품 원가(라노마켓 위탁·매입 추정) ── */
    out.cogs = Math.round(out.rev.market.sum * (1 - out.margin));
    if (out.cogs > 0) out.costByCat.cogs = (out.costByCat.cogs || 0) + out.cogs;

    out.expenses = out.ledger + out.cogs;

    /* ── 세금 ── */
    out.vat = Math.round(out.total * VAT_IN);
    var taxable = Math.max(0, out.total - out.vat - out.fee - out.expenses);
    out.incomeTax = Math.round(taxable * TAX_SOB);
    out.tax = out.vat + out.incomeTax;

    /* ── 최종 순수익 · 수익률 ── */
    out.net = out.total - out.fee - out.tax - out.expenses;
    out.rate = out.total > 0 ? (out.net / out.total) * 100 : 0;

    /* ── 일레븐랩스 실시간 사용(선불 충전분 소진) ── */
    try {
      var el = (d.health && d.health.elevenlabs) || {};
      out.el.used = num(el.used);
      out.el.budget = num(el.budget);
      out.el.left = num(el.left);
      out.el.pct = out.el.budget ? (out.el.used / out.el.budget) * 100 : 0;
      out.el.krw = Math.round(out.el.used * EL_USD_PER_CHAR * FX);
    } catch (e) {}

    return out;
  }

  function itemKrw(it) {
    var k = num(it.krw);
    var u = num(it.usd);
    if (u) k += num(it.krwApprox) || Math.round(u * FX);
    return Math.round(k);
  }
  function catOf(it) {
    var t = (it.title || '') + ' ' + (it.vendor || '');
    if (/광고|마케팅|홍보|애드|ads|adwords|meta|facebook|인스타|블로그|체험단/i.test(t)) return 'marketing';
    if (it.cat === 'ai') return /OpenAI|ElevenLabs|일레븐|오픈AI/i.test(t) ? 'ai' : 'fixed';
    if (it.cat === 'domain' || it.cat === 'contract') return 'fixed';
    if (it.cat === 'app') return 'tool';
    if (it.cat === 'gov') return 'reg';
    return 'etc';
  }
  function bizOf(it) {
    var t = (it.title || '') + ' ' + (it.vendor || '');
    if (/llanoone|LLANO One/i.test(t)) return 'one';
    if (/상표\s*출원료\s*3건|라노마켓.*달결.*명운사주/.test(t)) return 'split3';
    if (/dalkyeol|달결/i.test(t)) return 'dalkyeol';
    if (/myeongunsaju|명운사주/i.test(t)) return 'saju';
    if (/llanomarket|라노마켓/i.test(t)) return 'market';
    if (/llano\.co\.kr/i.test(t)) return 'estate';
    return 'shared';
  }
  function isDalkyeol(o) {
    var s = String(o.source || '') + ' ' + String(o.email || '') + ' ' + String(o.product || '') + ' ' + String(o.productLabel || '');
    return /dalkyeol|달결|dkvoice|@guest\./i.test(s) || num(o.guest) === 1;
  }

  /* ══════════════ 🧾 일반과세자 실시간 세금 · 부가가치세 · 신고 자료 (2026-12-20) ══════════════
     · 자료 출처: 같은 P.d ( /ceo/receipts 지출 원장 · /admin/leads · /saju/admin/orders · /shop/admin/orders )
     · 매출세액 = 국내 확정 매출(부가세 포함가) × 10/110 · 해외(JPY·TWD PayPal)는 영세율 0% 구분 표시(매출세액 0)
     · 매입세액 = 과세기간 안 · 국내 · 사업용 · 적격증빙 지출의 공급대가 × 10/110 (그 외는 사유와 함께 불공제 표기)
     · 모든 숫자는 실제 기록에서만 계산합니다 — 가상·더미 값 0건. */
  var BIZ_INFO = {
    name: '라노', no: '549-08-03264', type: '일반과세자', open: '2026-12-16',
    addr: '서울특별시 강남구 언주로134길 18, 5층 (논현동, 신승빌딩)'
  };
  var TAX_PERIODS = [
    { id: '2026-2',  short: '2026년 2기 확정', label: '2026년 2기 확정', from: '2026-12-16', to: '2026-12-31', due: '2027-01-25',
      span: '2027-01-01 ~ 2027-01-25', note: '신규 개업(12/16) 최초 과세기간 · 예정신고 없음' },
    { id: '2027-1e', short: '2027년 1기 예정', label: '2027년 1기 예정', from: '2027-01-01', to: '2027-03-31', due: '2027-04-26',
      span: '2027-04-01 ~ 2027-04-26', note: '2027년 1~3월 실적 · 4/25(일) → 4/26(월) 마감' },
    { id: '2027-1',  short: '2027년 1기 확정', label: '2027년 1기 확정', from: '2027-01-01', to: '2027-06-30', due: '2027-07-26',
      span: '2027-07-01 ~ 2027-07-26', note: '2027년 1~6월 실적(예정신고 납부액 차감) · 7/25(일) → 7/26(월) 마감' }
  ];
  var TAX_SCHEDULE = [
    { id: 'vat-2026-2',  kind: 'vat',    open: '2027-01-01', due: '2027-01-25', title: '2026년 2기 부가가치세 확정신고',
      target: '2026-12-16 ~ 2026-12-31', span: '2027-01-01 ~ 2027-01-25', note: '개업(12-16) 후 첫 신고 · 예정고지 없음 · 납부기한 2027-01-25' },
    { id: 'vat-2027-1e', kind: 'vat',    open: '2027-04-01', due: '2027-04-26', title: '2027년 1기 부가가치세 예정신고',
      target: '2027-01-01 ~ 2027-03-31', span: '2027-04-01 ~ 2027-04-26', note: '1~3월 실적 · 예정납부 · 4/25(일) → 4/26(월) 마감' },
    { id: 'it-2026',     kind: 'income', open: '2027-05-01', due: '2027-05-31', title: '2026년 귀속 종합소득세 신고',
      target: '2026-01-01 ~ 2026-12-31 (사업소득 2026-12-16 ~ 12-31)', span: '2027-05-01 ~ 2027-05-31', note: '사업소득 + 다른 소득 합산 · 성실신고확인 대상은 6/30' },
    { id: 'vat-2027-1',  kind: 'vat',    open: '2027-07-01', due: '2027-07-26', title: '2027년 1기 부가가치세 확정신고',
      target: '2027-01-01 ~ 2027-06-30', span: '2027-07-01 ~ 2027-07-26', note: '1~6월 실적 확정 · 예정납부액 차감 · 7/25(일) → 7/26(월) 마감' },
    { id: 'vat-2027-2e', kind: 'vat',    open: '2027-10-01', due: '2027-10-25', title: '2027년 2기 부가가치세 예정신고',
      target: '2027-07-01 ~ 2027-09-30', span: '2027-10-01 ~ 2027-10-25', note: '7~9월 실적 · 예정납부' },
    { id: 'vat-2027-2',  kind: 'vat',    open: '2028-01-01', due: '2028-01-25', title: '2027년 2기 부가가치세 확정신고',
      target: '2027-07-01 ~ 2027-12-31', span: '2028-01-01 ~ 2028-01-25', note: '7~12월 실적 확정' }
  ];
  var TAX_BRACKETS = [
    { up: 14000000,   label: '1,400만원 이하',          rate: 0.06, cut: 0 },
    { up: 50000000,   label: '1,400만 ~ 5,000만원',     rate: 0.15, cut: 1260000 },
    { up: 88000000,   label: '5,000만 ~ 8,800만원',     rate: 0.24, cut: 5760000 },
    { up: 150000000,  label: '8,800만 ~ 1억 5,000만원', rate: 0.35, cut: 15440000 },
    { up: 300000000,  label: '1억 5,000만 ~ 3억원',     rate: 0.38, cut: 19940000 },
    { up: 500000000,  label: '3억 ~ 5억원',             rate: 0.40, cut: 25940000 },
    { up: 1000000000, label: '5억 ~ 10억원',            rate: 0.42, cut: 35940000 },
    { up: Infinity,   label: '10억원 초과',             rate: 0.45, cut: 65940000 }
  ];
  var TAX_PERSONAL_DED = 1500000;  /* 본인 기본공제만 반영(단순 참고용) */
  var TAXP = { period: '', last: null };

  var VAT_KIND = {
    ok:       { name: '공제 가능',   tag: 'ok',   short: '적격증빙(세금계산서·사업용카드) — 공급대가 × 10/110', desc: '국내 사업용 · 적격증빙(세금계산서·사업용카드·현금영수증) — 공급대가 × 10/110 공제' },
    need:     { name: '확인 필요',   tag: 'warn', short: '계좌이체 등 — 세금계산서 수취 확인 필요', desc: '국내 사업용이나 결제수단이 계좌이체 등 — 세금계산서 수취 확인 전까지 공제 0' },
    exempt:   { name: '관납료·면세', tag: 'na',   short: '부가세 미부과 — 매입세액 공제 없음', desc: '부가가치세가 부과되지 않는 관납료·면세 거래 — 매입세액 공제 없음(소득세 경비는 가능)' },
    overseas: { name: '해외 결제',   tag: 'na',   short: '국외 사업자 결제 — 공제 대상 아님', desc: '국외 사업자 결제(달러·해외 카드) — 국내 매입세액 공제 대상 아님' },
    preopen:  { name: '개업일 이전', tag: 'na',   short: '개업일(12-16) 이전 — 원칙 불공제', desc: '개업일(2026-12-16)·사업자등록 신청 전 매입 — 부가가치세법 제39조①8 원칙 불공제' },
    personal: { name: '개인 지출',   tag: 'bad',  short: '사업용 아님 — 제외', desc: '사업용 아님(원장 biz=false) — 부가세·소득세 경비 모두 제외' },
    zero:     { name: '0원 지출',    tag: 'na',   short: '금액 0원 — 계산 영향 없음', desc: '금액 0원 — 계산 영향 없음' }
  };
  var TAX_OVERSEAS_RE = /OpenAI|오픈AI|ElevenLabs|일레븐|Cloudflare|Vultr|Anthropic|OpenRouter|Google\s*Cloud|AWS|Amazon Web|Stripe|PayPal|해외/i;
  var TAX_EXEMPT_RE = /특허청|특허로|국세청|홈택스|Dun\s*&\s*Bradstreet|D-U-N-S|정부24|공공요금|면세|등기소|법원/i;

  function taxKindOf(it) {
    var t = (it.title || '') + ' ' + (it.vendor || '');
    if (it.biz === false) return 'personal';
    if (!itemKrw(it)) return 'zero';
    if (num(it.usd) > 0 || TAX_OVERSEAS_RE.test(t)) return 'overseas';
    if (TAX_EXEMPT_RE.test(t)) return 'exempt';
    if (String(it.date || '') < BIZ_INFO.open) return 'preopen';
    if (/세금계산서|현금영수증|사업용\s*카드|카드/i.test(String(it.pay || ''))) return 'ok';
    return 'need';
  }
  function taxPeriod() {
    if (!TAXP.period) {
      var t = todayKST();
      var hit = TAX_PERIODS.filter(function (p) { return t >= p.from && t <= p.to; })[0];
      TAXP.period = hit ? hit.id : TAX_PERIODS[0].id;
    }
    return TAX_PERIODS.filter(function (p) { return p.id === TAXP.period; })[0] || TAX_PERIODS[0];
  }
  function inRange(dte, from, to) { return !!dte && dte >= from && dte <= to; }
  function dayDiff(fromDate, toDate) {
    var a = Date.parse(fromDate + 'T00:00:00+09:00'), b = Date.parse(toDate + 'T00:00:00+09:00');
    if (!isFinite(a) || !isFinite(b)) return 0;
    return Math.round((b - a) / 86400000);
  }

  /* 확정 결제 매출만 — 기간 안에서 통화별로 나눠 셉니다(KRW=국내 과세 · JPY/TWD=해외 영세율 구분). */
  function collectSales(d, from, to) {
    var out = { dom: 0, domCount: 0, jpy: 0, jpyCount: 0, twd: 0, twdCount: 0, rows: [] };
    var leads = (d.leads && d.leads.leads) || [];
    leads.forEach(function (l) {
      var st = String(l.status || '');
      if (st !== 'approved' && st !== 'single') return;
      var amt = num(l.payAmount); if (!amt) return;
      var when = kstDate(l.approvedAt || l.updatedAt || l.at);
      if (!inRange(when, from, to)) return;
      out.dom += amt; out.domCount++;
      out.rows.push({ date: when, biz: '라노 부동산', title: String(l.plan || l.product || '정회원·단건 승인'), cur: 'KRW', amt: amt });
    });
    var orders = (d.saju && d.saju.orders) || [];
    orders.forEach(function (o) {
      var st = String(o.status || '');
      if (st !== 'approved' && st !== 'done') return;
      var amt = num(o.price); if (!amt) return;
      var when = kstDate(o.approvedAt || o.updatedAt || o.at);
      if (!inRange(when, from, to)) return;
      var cur = String(o.currency || 'KRW').toUpperCase();
      var biz = isDalkyeol(o) ? '달결' : '명운사주';
      var title = String(o.productLabel || o.product || '사주 상담');
      if (cur === 'JPY') { out.jpy += amt; out.jpyCount++; out.rows.push({ date: when, biz: biz, title: title, cur: 'JPY', amt: amt }); }
      else if (cur === 'TWD') { out.twd += amt; out.twdCount++; out.rows.push({ date: when, biz: biz, title: title, cur: 'TWD', amt: amt }); }
      else { out.dom += amt; out.domCount++; out.rows.push({ date: when, biz: biz, title: title, cur: 'KRW', amt: amt }); }
    });
    var sorders = (d.shop && d.shop.orders) || [];
    sorders.forEach(function (o) {
      var st = String(o.status || '');
      if (st !== 'paid' && st !== 'ship' && st !== 'done') return;
      var amt = num(o.total); if (!amt) return;
      var when = kstDate(o.at);
      if (!inRange(when, from, to)) return;
      out.dom += amt; out.domCount++;
      var nm = (o.items && o.items[0] && (o.items[0].name || o.items[0].label)) || o.name || o.product || '주문';
      out.rows.push({ date: when, biz: '라노마켓', title: String(nm), cur: 'KRW', amt: amt });
    });
    out.rows.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return out;
  }

  function computeTax() {
    var per = taxPeriod();
    var d = P.d || {};
    var s = collectSales(d, per.from, per.to);
    var out = {
      per: per,
      sales: s.rows, sDom: s.dom, sDomCount: s.domCount, sJpy: s.jpy, jpyCount: s.jpyCount, sTwd: s.twd, twdCount: s.twdCount,
      outVat: Math.round(s.dom * 10 / 110),
      supply: s.dom - Math.round(s.dom * 10 / 110),
      receipts: [], inVat: 0, inBase: 0, inCount: 0,
      byKind: { ok: 0, need: 0, exempt: 0, overseas: 0, preopen: 0, personal: 0, zero: 0 },
      cntKind: { ok: 0, need: 0, exempt: 0, overseas: 0, preopen: 0, personal: 0, zero: 0 },
      vatDue: 0, y: null
    };
    var items = (d.receipts && d.receipts.receipts && d.receipts.receipts.items) || [];

    items.forEach(function (it) {
      var dte = kstDate(it.date) || String(it.date || '');
      if (!inRange(dte, per.from, per.to)) return;
      var kind = taxKindOf(it);
      var amt = itemKrw(it);
      var vat = kind === 'ok' ? Math.round(amt * 10 / 110) : 0;
      out.receipts.push({ date: dte, vendor: it.vendor || '', title: it.title || '', pay: it.pay || '', kind: kind, amt: amt, vat: vat });
      out.byKind[kind] += amt; out.cntKind[kind]++;
      if (vat) { out.inVat += vat; out.inBase += amt - vat; out.inCount++; }
    });
    out.receipts.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    out.vatDue = out.outVat - out.inVat;

    /* ── 2026년 귀속 종합소득세 추산 (단순 참고용) ── */
    var yr = collectSales(d, '2026-01-01', '2026-12-31');
    var y = { from: '2026-01-01', to: '2026-12-31', salesDom: yr.dom, sJpy: yr.jpy, sTwd: yr.twd,
              salesSupply: yr.dom - Math.round(yr.dom * 10 / 110), bizExp: 0, inputVatDeduct: 0, expCount: 0,
              expense: 0, bizIncome: 0, deduction: 0, taxBase: 0, bracket: TAX_BRACKETS[0], calcTax: 0, localTax: 0, totalTax: 0 };
    items.forEach(function (it) {
      var dte = kstDate(it.date) || String(it.date || '');
      if (!inRange(dte, y.from, y.to)) return;
      if (it.biz === false) return;   /* 개인 지출은 소득세 경비에서도 제외 */
      var amt = itemKrw(it); if (!amt) return;
      var vat = taxKindOf(it) === 'ok' ? Math.round(amt * 10 / 110) : 0;
      y.bizExp += amt; y.inputVatDeduct += vat; y.expCount++;
    });
    y.expense = y.bizExp - y.inputVatDeduct;
    y.bizIncome = Math.max(0, y.salesSupply - y.expense);
    y.deduction = Math.min(y.bizIncome, TAX_PERSONAL_DED);
    y.taxBase = Math.max(0, y.bizIncome - y.deduction);
    y.bracket = TAX_BRACKETS.filter(function (b) { return y.taxBase <= b.up; })[0] || TAX_BRACKETS[TAX_BRACKETS.length - 1];
    y.calcTax = y.taxBase > 0 ? Math.max(0, Math.round(y.taxBase * y.bracket.rate - y.bracket.cut)) : 0;
    y.localTax = Math.round(y.calcTax * 0.1);
    y.totalTax = y.calcTax + y.localTax;
    out.y = y;
    return out;
  }

  /* ── 🖼 그리기 ── */
  function paintTax() {
    if (!P.d) return;
    var t = computeTax();
    TAXP.last = t;
    var per = t.per, Y = t.y;

    var pbox = $('#taxPeriod');
    if (pbox) {
      if (!pbox.getAttribute('data-built')) {
        pbox.innerHTML = TAX_PERIODS.map(function (p) {
          return '<button type="button" class="pnl-chip" data-taxperiod="' + esc(p.id) + '">' + esc(p.short) + '</button>';
        }).join('');
        pbox.setAttribute('data-built', '1');
      }
      Array.prototype.forEach.call(pbox.querySelectorAll('[data-taxperiod]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-taxperiod') === per.id);
      });
    }
    var stamp = $('#taxStamp');
    if (stamp) stamp.textContent = '마지막 갱신 ' + new Date().toLocaleTimeString('ko-KR', { hour12: false }) + ' · ' + per.label;

    /* 다음 신고 띠 */
    var nx = $('#taxNext');
    if (nx) {
      var today = todayKST(), active = null, next = null;
      TAX_SCHEDULE.forEach(function (s) { if (!active && today >= s.open && today <= s.due) active = s; });
      TAX_SCHEDULE.forEach(function (s) { if (!next && s.due >= today) next = s; });
      if (active) {
        nx.className = 'tax-next now';
        nx.innerHTML = '<span>🔔 <b>신고기간 진행 중</b> — ' + esc(active.title) + '</span>' +
          '<span class="hs">대상 ' + esc(active.target) + ' · 신고·납부 ' + esc(active.span) + '</span>' +
          '<span class="dd">마감 D-' + Math.max(0, dayDiff(today, active.due)) + '</span>';
      } else if (next) {
        nx.className = 'tax-next';
        nx.innerHTML = '<span>⏰ <b>다음 신고</b> — ' + esc(next.title) + '</span>' +
          '<span class="hs">대상 ' + esc(next.target) + ' · 신고·납부 ' + esc(next.span) + ' · 납부기한 ' + esc(next.due) + '</span>' +
          '<span class="dd">D-' + dayDiff(today, next.due) + '</span>';
      } else {
        nx.className = 'tax-next done';
        nx.innerHTML = '<span>✅ 등록된 신고 일정을 모두 지났습니다 — 다음 일정이 생기면 다시 안내합니다.</span>';
      }
    }

    /* 핵심 숫자 4장 */
    var cards = $('#taxCards');
    if (cards) {
      var excl = t.receipts.length - t.inCount;
      var exParts = [];
      [['overseas', '해외'], ['exempt', '관납료·면세'], ['preopen', '개업 전'], ['personal', '개인'], ['need', '확인 필요']].forEach(function (p) { if (t.cntKind[p[0]]) exParts.push(p[1] + ' ' + t.cntKind[p[0]]); });
      var dueLbl = t.vatDue > 0 ? '📌 예상 부가가치세 납부' : (t.vatDue < 0 ? '📌 예상 부가가치세 환급(이월)' : '📌 예상 부가가치세 납부(환급)');
      cards.innerHTML =
        '<div class="pnl-k sale">' +
          '<em>💰 매출세액 (예상) <span class="tag">' + esc(per.short) + '</span></em>' +
          '<b>' + won(t.outVat) + '</b>' +
          '<span>국내 확정 매출 <b>' + won(t.sDom) + '</b> × 10/110 · <b>' + t.sDomCount + '건</b><br>해외(영세율 구분) <b>¥' + t.sJpy + ' · NT$' + t.sTwd + '</b></span>' +
        '</div>' +
        '<div class="pnl-k buy">' +
          '<em>🧾 매입세액 공제 (예상)</em>' +
          '<b>' + won(t.inVat) + '</b>' +
          '<span>적격 매입 <b>' + t.inCount + '건</b> · 공급가액 <b>' + won(t.inBase) + '</b><br>공제 제외 <b>' + excl + '건</b>' + (exParts.length ? ' — ' + esc(exParts.join(' · ')) : '') + '</span>' +
        '</div>' +
        '<div class="pnl-k due' + (t.vatDue < 0 ? ' refund' : '') + '">' +
          '<em>' + dueLbl + '</em>' +
          '<b>' + won(Math.abs(t.vatDue)) + '</b>' +
          '<span>매출세액 ' + won(t.outVat) + ' − 매입세액 ' + won(t.inVat) + '<br>확정신고 ' + esc(per.span) + ' · 납부기한 ' + esc(per.due) + '</span>' +
        '</div>' +
        '<div class="pnl-k inc">' +
          '<em>📊 종합소득세 (예상) <span class="tag">2026년 귀속 · 참고용</span></em>' +
          '<b>' + won(Y.totalTax) + '</b>' +
          '<span>과세표준 <b>' + won(Y.taxBase) + '</b> · 세율 <b>' + Math.round(Y.bracket.rate * 100) + '%</b> + 지방소득세 10%<br>2027-05-01 ~ 05-31 신고 · 단순 참고용</span>' +
        '</div>';
    }

    paintTaxVatPL(t);
    paintTaxTimeline();
    paintTaxReceipts(t);
    paintTaxIncome(t);

    var meta = $('#taxCsvMeta');
    if (meta && !meta.getAttribute('data-done')) {
      meta.innerHTML = '현재 <b>' + esc(per.label) + '</b> — 매출 <b>' + t.sales.length + '건</b> · 매입 <b>' + t.receipts.length + '건</b> · CSV에는 매출·매입 명세와 신고 요약, 종합소득세 추산이 함께 들어갑니다.';
    }

    var noteEl = $('#taxNote');
    if (noteEl) {
      noteEl.innerHTML =
        '<b>산출 기준</b> — ① <b>일반과세자(549-08-03264 · 개업일 2026-12-16)</b> 기준입니다. 매출세액 = 국내 확정 매출(부가세 포함가) × <b>10/110</b>. ' +
        '일본(¥)·대만(NT$) PayPal 매출은 <b>국외 공급 용역</b>으로 구분해 매출세액 0원(영세율 0% 해당 여부는 세무대리인 확인)으로 별도 표시합니다.<br>' +
        '② 매입세액 = 과세기간 안 · 국내 사업용 · 적격증빙 지출의 <b>공급대가 × 10/110</b>. 해외 결제(OpenAI·ElevenLabs·Cloudflare·Vultr 등), 개업일 이전 매입(부가가치세법 제39조①8), 관납료·면세(특허청 등), 개인 지출은 <b>공제 제외</b>로 사유와 함께 표시합니다.<br>' +
        '③ 종합소득세는 2026년 귀속 기준 <b>단순 참고용 추산</b>입니다 — 본인 기본공제 150만원만 반영했고, 부양가족·노란우산·연금·사업용 카드 등 공제, 단순·기준경비율, 성실신고 여부에 따라 실제 세액은 달라집니다. 개업 전(2026-11-30~12-15) 사업 준비 지출도 경비에 포함했고, 해외(¥·NT$) 매출은 원화 환산 전이라 과세표준 추산에서 제외했습니다.<br>' +
        '④ 모든 금액은 <b>실시간 예상치</b>이며, 실제 신고는 홈택스에서 대표님 또는 세무대리인이 확인 후 진행합니다. 납부기한이 토·일·공휴일이면 다음 영업일로 순연됩니다(예: 2027-04-25 일 → 04-26 월 · 2027-07-25 일 → 07-26 월).';
    }
  }

  function paintTaxVatPL(t) {
    var box = $('#taxVatPL');
    if (!box) return;
    var per = t.per, rows = [];
    function row(nm, sub, am, cls) {
      rows.push('<div class="pnl-pr' + (cls ? ' ' + cls : '') + '"><span class="nm">' + nm + (sub ? '<i>' + sub + '</i>' : '') + '</span><span class="am">' + am + '</span></div>');
    }
    row('① 국내 과세 매출 (확정)', per.from + ' ~ ' + per.to + ' · ' + t.sDomCount + '건 · 부가세 포함가', won(t.sDom), t.sDom ? '' : 'zero');
    row('· 해외 매출 (영세율 0% 구분)', '일본 ¥' + t.sJpy + ' (' + t.jpyCount + '건) · 대만 NT$' + t.sTwd + ' (' + t.twdCount + '건) — 국외 공급 용역, 매출세액 0원 계산(영세율 적용 여부 세무 확인)', '매출세액 0원', 'sub' + ((t.sJpy || t.sTwd) ? '' : ' zero'));
    row('② 매출세액 (① × 10/110)', '공급가액 ' + won(t.supply) + ' + 매출세액 ' + won(t.outVat), won(t.outVat), t.outVat ? '' : 'zero');
    row('③ (−) 매입세액 공제 (적격 매입 × 10/110)', '적격 매입 ' + t.inCount + '건 · 공급가액 ' + won(t.inBase) + ' · 공제 제외 ' + (t.receipts.length - t.inCount) + '건', t.inVat ? '−' + won(t.inVat) : '0원', (t.inVat ? 'minus' : 'minus zero'));
    row('④ = 예상 부가가치세 ' + (t.vatDue < 0 ? '환급(이월)' : '납부'), '확정신고 ' + per.span + ' · 납부기한 ' + per.due, won(Math.abs(t.vatDue)) + (t.vatDue < 0 ? ' 환급' : ''), 'total' + (t.vatDue < 0 ? ' refund' : '') + (t.vatDue ? '' : ' zero'));
    box.innerHTML = rows.join('');
    var vp = $('#taxVatPeriod');
    if (vp) vp.textContent = per.label + ' (' + per.from + ' ~ ' + per.to + ')';
  }

  function paintTaxTimeline() {
    var box = $('#taxTimeline');
    if (!box) return;
    var today = todayKST(), nextId = '', activeId = '';
    TAX_SCHEDULE.forEach(function (s) { if (!nextId && s.due >= today) nextId = s.id; });
    TAX_SCHEDULE.forEach(function (s) { if (!activeId && today >= s.open && today <= s.due) activeId = s.id; });
    box.innerHTML = TAX_SCHEDULE.map(function (s) {
      var state = today > s.due ? 'done' : (s.id === activeId ? 'now' : (s.id === nextId ? 'next' : 'wait'));
      var stTxt = state === 'done' ? '지남' : (state === 'now' ? '진행 중 · D-' + Math.max(0, dayDiff(today, s.due)) : 'D-' + Math.max(0, dayDiff(today, s.due)));
      return '<div class="tax-tli ' + state + '" data-taxsched="' + esc(s.id) + '" title="납부기한 ' + esc(s.due) + '">' +
        '<span class="dt">' + esc(s.due.slice(5).replace('-', '/')) + '<br>' + esc(s.due.slice(0, 4)) + '</span>' +
        '<div><div class="tt">' + (s.kind === 'income' ? '💼 ' : '🧾 ') + esc(s.title) + '</div>' +
        '<div class="sb">대상 <b>' + esc(s.target) + '</b><br>신고·납부 <b>' + esc(s.span) + '</b> · ' + esc(s.note) + '</div></div>' +
        '<span class="st">' + esc(stTxt) + '</span></div>';
    }).join('');
  }

  function paintTaxReceipts(t) {
    var body = $('#taxReceiptBody');
    if (!body) return;
    var note = $('#taxReceiptNote');
    if (note) {
      var gross = t.byKind.ok + t.byKind.need + t.byKind.exempt + t.byKind.overseas + t.byKind.preopen + t.byKind.personal;
      note.textContent = t.receipts.length + '건 · ' + won(gross) + ' · 공제 가능 ' + t.inCount + '건';
    }
    if (!t.receipts.length) {
      body.innerHTML = '<tr><td class="bz empty" colspan="5" style="text-align:center;color:#94A3B8;padding:14px">이 과세기간(' + esc(t.per.from) + ' ~ ' + esc(t.per.to) + ') 지출 원장 기록이 없습니다.</td></tr>';
    } else {
      body.innerHTML = t.receipts.map(function (r) {
        var k = VAT_KIND[r.kind];
        return '<tr>' +
          '<td class="bz" data-l="일자·거래처"><span class="bn">' + esc(r.date.slice(5).replace('-', '/')) + ' · ' + esc(r.vendor || '—') + '</span>' +
            '<span class="bi">' + esc(r.title) + '</span></td>' +
          '<td class="num' + (r.amt ? '' : ' zero') + '" data-l="금액">' + won(r.amt) + '</td>' +
          '<td class="lf" data-l="결제수단">' + esc(r.pay || '—') + '</td>' +
          '<td class="lf" data-l="부가세 처리"><span class="tv"><span class="tag ' + k.tag + '" title="' + esc(k.desc) + '">' + esc(k.name) + '</span> <span class="tdesc">' + esc(k.short) + '</span></span></td>' +
          '<td class="num' + (r.vat ? ' pos' : ' zero') + '" data-l="매입세액">' + (r.vat ? won(r.vat) : '0원') + '</td>' +
        '</tr>';
      }).join('');
    }
    var sum = $('#taxReceiptSummary');
    if (sum) {
      var parts = ['ok', 'need', 'exempt', 'overseas', 'preopen', 'personal'].filter(function (k) { return t.cntKind[k] > 0; }).map(function (k) {
        var v = VAT_KIND[k];
        return '<span class="tax-chip ' + (v.tag === 'warn' ? 'warn' : v.tag) + '">' + esc(v.name) + ' ' + t.cntKind[k] + '건 · ' + won(t.byKind[k]) + '</span>';
      });
      if (!t.receipts.length) parts = ['<span class="tax-chip">지출 원장 0건</span>'];
      parts.push('<span class="tax-chip ok">매입세액 공제 ' + won(t.inVat) + '</span>');
      sum.innerHTML = parts.join('');
    }
  }

  function paintTaxIncome(t) {
    var body = $('#taxBracketBody');
    if (!body) return;
    var Y = t.y;
    body.innerHTML = TAX_BRACKETS.map(function (b) {
      var hit = (b === Y.bracket);
      return '<tr' + (hit ? ' class="hit"' : '') + '>' +
        '<td class="bz" data-l="과세표준 구간">' + esc(b.label) + '</td>' +
        '<td class="num" data-l="세율">' + Math.round(b.rate * 100) + '%</td>' +
        '<td class="num" data-l="누진공제">' + (b.cut ? won(b.cut) : '—') + '</td>' +
        '<td class="num' + (hit && Y.calcTax ? ' pos' : (hit ? ' zero' : ' zero')) + '" data-l="산출세액(예상)">' + (hit ? won(Y.calcTax) : '—') + '</td>' +
        '</tr>';
    }).join('');
    var note = $('#taxIncomeNote');
    if (note) {
      note.innerHTML =
        '<span class="tax-chip">2026년 매출(공급가액) <b>' + won(Y.salesSupply) + '</b></span>' +
        '<span class="tax-chip">− 사업용 경비(부가세 제외) <b>' + won(Y.expense) + '</b></span>' +
        '<span class="tax-chip">사업소득금액 <b>' + won(Y.bizIncome) + '</b></span>' +
        '<span class="tax-chip">기본공제 <b>' + won(Y.deduction) + '</b></span>' +
        '<span class="tax-chip ok">과세표준 <b>' + won(Y.taxBase) + '</b> → 산출세액 <b>' + won(Y.calcTax) + '</b> + 지방소득세 <b>' + won(Y.localTax) + '</b> = <b>' + won(Y.totalTax) + '</b></span>';
    }
  }

  /* ── 📥 CSV · 인쇄용 요약표 ── */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvRow(a) { return a.map(csvCell).join(','); }

  function buildTaxCsv(t) {
    var per = t.per, Y = t.y, L = [];
    L.push(csvRow(['라노(LLANO) 부가가치세 신고 자료']));
    L.push(csvRow(['상호', BIZ_INFO.name]));
    L.push(csvRow(['사업자등록번호', BIZ_INFO.no]));
    L.push(csvRow(['과세유형', BIZ_INFO.type]));
    L.push(csvRow(['개업일', BIZ_INFO.open]));
    L.push(csvRow(['사업장', BIZ_INFO.addr]));
    L.push(csvRow(['과세기간', per.label + ' (' + per.from + ' ~ ' + per.to + ')']));
    L.push(csvRow(['신고·납부기간', per.span + ' · 납부기한 ' + per.due]));
    L.push(csvRow(['생성시각', new Date().toLocaleString('ko-KR', { hour12: false })]));
    L.push('');
    L.push(csvRow(['[1] 매출 명세 — 확정 결제']));
    L.push(csvRow(['No', '일자', '사업', '내용', '통화', '금액', '공급가액(원)', '매출세액(원)', '비고']));
    t.sales.forEach(function (r, i) {
      if (r.cur === 'KRW') {
        var vat = Math.round(r.amt * 10 / 110);
        L.push(csvRow([i + 1, r.date, r.biz, r.title, 'KRW', r.amt, r.amt - vat, vat, '']));
      } else {
        var sign = r.cur === 'JPY' ? '¥' : 'NT$';
        L.push(csvRow([i + 1, r.date, r.biz, r.title, r.cur, sign + r.amt, '', 0, '해외(국외 공급) — 영세율 0% 적용 여부 세무 확인']));
      }
    });
    if (!t.sales.length) L.push(csvRow(['(확정 매출 0건)']));
    L.push(csvRow(['소계', '', '', '국내 과세 매출 ' + t.sDomCount + '건', 'KRW', t.sDom, t.supply, t.outVat, '']));
    L.push(csvRow(['참고', '', '', '해외 매출(영세율 구분)', 'JPY/TWD', '¥' + t.sJpy + ' / NT$' + t.sTwd, '', 0, '매출세액 0원 계산']));
    L.push('');
    L.push(csvRow(['[2] 매입 명세 — 지출 원장(과세기간)']));
    L.push(csvRow(['No', '일자', '거래처', '내용', '결제수단', '금액(원)', '부가세 처리', '공제여부', '매입세액(원)', '사유']));
    t.receipts.forEach(function (r, i) {
      var k = VAT_KIND[r.kind];
      L.push(csvRow([i + 1, r.date, r.vendor, r.title, r.pay, r.amt, k.name, (r.kind === 'ok' ? 'Y' : 'N'), r.vat, k.desc]));
    });
    if (!t.receipts.length) L.push(csvRow(['(과세기간 지출 0건)']));
    L.push(csvRow(['소계', '', '', '매입세액 공제 ' + t.inCount + '건', '', t.inBase + t.inVat, '', '', t.inVat, '']));
    L.push('');
    L.push(csvRow(['[3] 신고 요약 (예상)']));
    L.push(csvRow(['항목', '금액(원)', '비고']));
    L.push(csvRow(['① 매출세액 (국내 확정 매출 × 10/110)', t.outVat, '공급가액 ' + t.supply]));
    L.push(csvRow(['② 매입세액 공제 (적격 매입 × 10/110)', t.inVat, '적격 ' + t.inCount + '건']));
    L.push(csvRow(['③ 예상 납부(환급)세액 = ① − ②', t.vatDue, t.vatDue < 0 ? '환급(이월) 예상' : (t.vatDue > 0 ? '납부 예상' : '납부·환급 0원')]));
    L.push(csvRow(['참고 — 해외 매출(영세율 구분)', '¥' + t.sJpy + ' / NT$' + t.sTwd, '매출세액 0원 계산 · 영세율 적용 여부 세무 확인']));
    L.push('');
    L.push(csvRow(['[4] 2026년 귀속 종합소득세 추산 (단순 참고용)']));
    L.push(csvRow(['항목', '금액(원)', '비고']));
    L.push(csvRow(['2026년 국내 매출(공급가액)', Y.salesSupply, '확정 결제 기준']));
    L.push(csvRow(['사업용 경비(부가세 제외)', Y.expense, '지출 원장 사업용 ' + Y.expCount + '건 · 개업 전 지출 포함']));
    L.push(csvRow(['사업소득금액', Y.bizIncome, '']));
    L.push(csvRow(['기본공제(본인)', Y.deduction, '부양가족 등 추가 공제 미반영']));
    L.push(csvRow(['과세표준(추정)', Y.taxBase, '적용 구간 ' + Y.bracket.label + ' · 세율 ' + Math.round(Y.bracket.rate * 100) + '%']));
    L.push(csvRow(['산출세액(예상)', Y.calcTax, '']));
    L.push(csvRow(['지방소득세(10%)', Y.localTax, '']));
    L.push(csvRow(['종합소득세 합계(예상)', Y.totalTax, '실제 세액은 세무대리인 확인 필요']));
    L.push('');
    L.push(csvRow(['안내', '홈택스 최종 제출은 대표님 인증이 필요해 본 화면에서 계산·자료 생성까지 자동 준비됩니다. 실제 신고·납부는 홈택스에서 확인 후 진행합니다.']));
    return '\uFEFF' + L.join('\r\n') + '\r\n';
  }

  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      return true;
    } catch (e) { return false; }
  }

  function taxCsvDownload() {
    if (!P.d) return;
    var t = computeTax();
    var csv = buildTaxCsv(t);
    var name = '라노_부가세신고자료_' + t.per.id + '_' + todayKST().replace(/-/g, '') + '.csv';
    var ok = downloadText(name, csv, 'text/csv;charset=utf-8');
    var meta = $('#taxCsvMeta');
    if (meta) {
      meta.setAttribute('data-done', '1');
      meta.innerHTML = ok
        ? '✅ 내려받기 완료 — <b>' + esc(name) + '</b> (매출 ' + t.sales.length + '건 · 매입 ' + t.receipts.length + '건 · ' + esc(t.per.label) + ')<br>엑셀에서 열면 한글·금액이 그대로 보입니다(UTF-8 BOM).'
        : '⚠ 브라우저가 내려받기를 막았습니다. 다시 눌러 주세요.';
    }
  }

  function buildTaxPrintHtml(t) {
    var per = t.per, Y = t.y;
    var escH = function (s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }); };
    var saleRows = t.sales.map(function (r, i) {
      if (r.cur === 'KRW') { var v = Math.round(r.amt * 10 / 110); return '<tr><td>' + (i + 1) + '</td><td>' + r.date + '</td><td>' + escH(r.biz) + '</td><td class="l">' + escH(r.title) + '</td><td>KRW</td><td class="r">' + r.amt.toLocaleString('ko-KR') + '</td><td class="r">' + (r.amt - v).toLocaleString('ko-KR') + '</td><td class="r">' + v.toLocaleString('ko-KR') + '</td></tr>'; }
      return '<tr><td>' + (i + 1) + '</td><td>' + r.date + '</td><td>' + escH(r.biz) + '</td><td class="l">' + escH(r.title) + '</td><td>' + r.cur + '</td><td class="r">' + (r.cur === 'JPY' ? '¥' : 'NT$') + r.amt.toLocaleString('ko-KR') + '</td><td class="r">—</td><td class="r">0</td></tr>'; 
    }).join('');
    if (!saleRows) saleRows = '<tr><td colspan="8" class="c">확정 매출 0건</td></tr>';
    var buyRows = t.receipts.map(function (r, i) {
      var k = VAT_KIND[r.kind];
      return '<tr><td>' + (i + 1) + '</td><td>' + r.date + '</td><td>' + escH(r.vendor) + '</td><td class="l">' + escH(r.title) + '</td><td class="r">' + r.amt.toLocaleString('ko-KR') + '</td><td>' + escH(k.name) + '</td><td class="c">' + (r.kind === 'ok' ? 'Y' : 'N') + '</td><td class="r">' + r.vat.toLocaleString('ko-KR') + '</td></tr>';
    }).join('');
    if (!buyRows) buyRows = '<tr><td colspan="8" class="c">과세기간 지출 0건</td></tr>';
    return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>라노 부가가치세 신고용 요약표 — ' + escH(per.label) + '</title>' +
      '<style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0;padding:18px 16px 28px;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;color:#0B2239;font-size:12px;line-height:1.5}' +
      '.bar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.bar button{border:0;border-radius:9px;background:#0B2239;color:#fff;font:inherit;font-weight:900;padding:9px 14px;cursor:pointer}' +
      'h1{margin:0 0 2px;font-size:19px;letter-spacing:-.03em}h2{margin:16px 0 6px;font-size:13.5px;letter-spacing:-.02em;border-left:4px solid #0E8F5B;padding-left:7px}' +
      '.meta{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:11.5px;color:#33475B;margin-top:6px}.meta b{color:#0B2239}' +
      'table{width:100%;border-collapse:collapse;margin-top:4px}th,td{border:1px solid #CBD5E1;padding:5px 6px;text-align:right;font-variant-numeric:tabular-nums;vertical-align:top}th{background:#EEF4FA;font-weight:900;font-size:11px;text-align:center}td.l,th.l{text-align:left}td.c{text-align:center}td.r{text-align:right}' +
      'tr.sum td{font-weight:900;background:#F8FAFC}.big{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}.big div{border:1.5px solid #CBD5E1;border-radius:10px;padding:8px 10px}.big em{display:block;font-style:normal;font-size:10.5px;font-weight:800;color:#5A6E85}.big b{font-size:17px;letter-spacing:-.03em}' +
      '.note{margin-top:12px;font-size:10.5px;color:#5A6E85;line-height:1.65}.foot{margin-top:14px;font-size:10.5px;color:#5A6E85;border-top:1px solid #CBD5E1;padding-top:7px}' +
      '@media print{.bar{display:none}body{padding:0}}</style></head><body>' +
      '<div class="bar"><span><b>🖨 인쇄용 요약표</b> — 브라우저 인쇄(Ctrl+P)로 A4 1~2장에 담을 수 있습니다.</span><button type="button" onclick="window.print()">🖨 인쇄하기</button></div>' +
      '<h1>라노(LLANO) 부가가치세 신고용 요약표</h1>' +
      '<div class="meta">' +
        '<div><b>상호</b> ' + escH(BIZ_INFO.name) + ' · <b>사업자등록번호</b> ' + escH(BIZ_INFO.no) + ' · <b>과세유형</b> ' + escH(BIZ_INFO.type) + '</div>' +
        '<div><b>개업일</b> ' + escH(BIZ_INFO.open) + ' · <b>사업장</b> ' + escH(BIZ_INFO.addr) + '</div>' +
        '<div><b>과세기간</b> ' + escH(per.label) + ' (' + per.from + ' ~ ' + per.to + ')</div>' +
        '<div><b>신고·납부</b> ' + escH(per.span) + ' · <b>납부기한</b> ' + escH(per.due) + '</div>' +
      '</div>' +
      '<div class="big">' +
        '<div><em>① 매출세액 (예상)</em><b>' + t.outVat.toLocaleString('ko-KR') + '원</b></div>' +
        '<div><em>② 매입세액 공제 (예상)</em><b>' + t.inVat.toLocaleString('ko-KR') + '원</b></div>' +
        '<div><em>③ 예상 납부(환급)세액 ①−②</em><b>' + t.vatDue.toLocaleString('ko-KR') + '원</b></div>' +
      '</div>' +
      '<h2>[1] 매출 명세 — 확정 결제 (국내 과세 · 해외 영세율 구분)</h2>' +
      '<table><thead><tr><th>No</th><th>일자</th><th>사업</th><th class="l">내용</th><th>통화</th><th>금액</th><th>공급가액(원)</th><th>매출세액(원)</th></tr></thead><tbody>' + saleRows +
      '<tr class="sum"><td colspan="5">합계 — 국내 과세 매출 ' + t.sDomCount + '건</td><td class="r">' + t.sDom.toLocaleString('ko-KR') + '</td><td class="r">' + t.supply.toLocaleString('ko-KR') + '</td><td class="r">' + t.outVat.toLocaleString('ko-KR') + '</td></tr>' +
      '<tr><td colspan="5">참고 — 해외 매출(영세율 0% 구분 · 매출세액 0원 계산)</td><td class="r" colspan="3">¥' + t.sJpy.toLocaleString('ko-KR') + ' / NT$' + t.sTwd.toLocaleString('ko-KR') + '</td></tr>' +
      '</tbody></table>' +
      '<h2>[2] 매입 명세 — 지출 원장 (부가세 처리 구분)</h2>' +
      '<table><thead><tr><th>No</th><th>일자</th><th>거래처</th><th class="l">내용</th><th>금액(원)</th><th>부가세 처리</th><th>공제</th><th>매입세액(원)</th></tr></thead><tbody>' + buyRows +
      '<tr class="sum"><td colspan="4">소계 — 매입세액 공제 ' + t.inCount + '건</td><td class="r">' + (t.inBase + t.inVat).toLocaleString('ko-KR') + '</td><td></td><td></td><td class="r">' + t.inVat.toLocaleString('ko-KR') + '</td></tr>' +
      '</tbody></table>' +
      '<h2>[3] 신고 요약 (예상)</h2>' +
      '<table><thead><tr><th class="l">항목</th><th>금액(원)</th><th class="l">비고</th></tr></thead><tbody>' +
      '<tr><td class="l">① 매출세액 (국내 확정 매출 × 10/110)</td><td class="r">' + t.outVat.toLocaleString('ko-KR') + '</td><td class="l">공급가액 ' + t.supply.toLocaleString('ko-KR') + '원</td></tr>' +
      '<tr><td class="l">② 매입세액 공제 (적격 매입 × 10/110)</td><td class="r">' + t.inVat.toLocaleString('ko-KR') + '</td><td class="l">적격 ' + t.inCount + '건</td></tr>' +
      '<tr class="sum"><td class="l">③ 예상 납부(환급)세액 = ① − ②</td><td class="r">' + t.vatDue.toLocaleString('ko-KR') + '</td><td class="l">' + (t.vatDue < 0 ? '환급(이월) 예상' : (t.vatDue > 0 ? '납부 예상' : '납부·환급 0원')) + '</td></tr>' +
      '</tbody></table>' +
      '<h2>[4] 2026년 귀속 종합소득세 추산 (단순 참고용)</h2>' +
      '<table><thead><tr><th class="l">항목</th><th>금액(원)</th><th class="l">비고</th></tr></thead><tbody>' +
      '<tr><td class="l">2026년 국내 매출(공급가액)</td><td class="r">' + Y.salesSupply.toLocaleString('ko-KR') + '</td><td class="l">확정 결제 기준</td></tr>' +
      '<tr><td class="l">사업용 경비(부가세 제외)</td><td class="r">' + Y.expense.toLocaleString('ko-KR') + '</td><td class="l">지출 원장 사업용 ' + Y.expCount + '건 · 개업 전 지출 포함</td></tr>' +
      '<tr><td class="l">사업소득금액</td><td class="r">' + Y.bizIncome.toLocaleString('ko-KR') + '</td><td class="l"></td></tr>' +
      '<tr><td class="l">과세표준(추정) · 기본공제 ' + Y.deduction.toLocaleString('ko-KR') + '원 반영</td><td class="r">' + Y.taxBase.toLocaleString('ko-KR') + '</td><td class="l">' + escH(Y.bracket.label) + ' · 세율 ' + Math.round(Y.bracket.rate * 100) + '%</td></tr>' +
      '<tr class="sum"><td class="l">종합소득세 합계(예상) = 산출세액 + 지방소득세 10%</td><td class="r">' + Y.totalTax.toLocaleString('ko-KR') + '</td><td class="l">산출 ' + Y.calcTax.toLocaleString('ko-KR') + ' + 지방 ' + Y.localTax.toLocaleString('ko-KR') + '</td></tr>' +
      '</tbody></table>' +
      '<p class="note">※ 본인 기본공제 150만원만 반영한 단순 참고용 추산입니다. 부양가족·노란우산·연금·사업용 카드 등 공제, 단순·기준경비율, 성실신고 여부에 따라 실제 세액은 달라집니다. 개업 전(2026-11-30~12-15) 사업 준비 지출도 경비에 포함했고, 해외(¥·NT$) 매출은 원화 환산 전이라 과세표준 추산에서 제외했습니다.</p>' +
      '<p class="foot">홈택스 최종 제출은 대표님 인증이 필요해 본 화면에서 계산·자료 생성까지 자동 준비됩니다. 실제 신고·납부는 홈택스에서 대표님 또는 세무대리인이 확인 후 진행합니다. · 생성 ' + escH(new Date().toLocaleString('ko-KR', { hour12: false })) + '</p>' +
      '</body></html>';
  }

  function openTaxPrint() {
    if (!P.d) return false;
    var t = computeTax();
    var html = buildTaxPrintHtml(t);
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) {}
    if (w && !w.closed) {
      try {
        w.document.open(); w.document.write(html); w.document.close();
        try { w.focus(); } catch (e) {}
        return true;
      } catch (e) {}
    }
    downloadText('라노_부가세신고요약표_' + taxPeriod().id + '.html', html, 'text/html;charset=utf-8');
    return false;
  }

  /* ══════════════ 그리기 ══════════════ */
  function render() {
    if (!P.d) return;
    var c = compute();
    P.c = c;
    var r = c.r;

    /* 머리말 */
    var stamp = $('#pnlStamp');
    if (stamp) stamp.textContent = '마지막 갱신 ' + new Date().toLocaleTimeString('ko-KR', { hour12: false }) + ' · ' + r.label;
    var live = $('#pnlLive');
    var okLoad = !(P.d.errors && P.d.errors.length);
    if (live) { live.className = 'pnl-live' + (okLoad ? '' : ' off'); live.innerHTML = '<i></i>' + (okLoad ? 'LIVE' : '일부 지연'); }
    var tag = $('#pnlRevTag'); if (tag) tag.textContent = r.label.replace(/\(.*\)/, '');

    /* ① 핵심 4카드 */
    countUp($('#pnlRevMain'), c.total, won);
    var revSub = $('#pnlRevSub');
    if (revSub) {
      revSub.innerHTML = '<b>' + (c.count || 0) + '건</b> 확정 결제' +
        (c.waiting > 0 ? ' · 입금 전 <b>' + won(c.waiting) + '</b>(' + c.waitCount + '건)' : ' · 입금 전 0원');
    }
    countUp($('#pnlFeeMain'), -c.fee, function (v) { return (v > 0 ? '−' : '') + won(Math.abs(v)).replace('−', ''); });
    var feeSub = $('#pnlFeeSub');
    if (feeSub) {
      var cardN = BIZ.filter(function (b) { return P.fee[b.id] === 'card'; }).length;
      feeSub.innerHTML = '카드·스토어 <b>5.8%</b> ' + cardN + '개 사업 · 무통장 <b>0%</b><br>실정산 입금액 <b>' + won(c.settled) + '</b>';
    }
    countUp($('#pnlCostMain'), c.expenses + c.tax, won);
    var costSub = $('#pnlCostSub');
    if (costSub) {
      costSub.innerHTML = '비용 <b>' + won(c.expenses) + '</b> + 세금 <b>' + won(c.tax) + '</b><br>지출 원장 <b>' + c.costCount + '건</b>';
    }
    var netCard = $('#pnlNetCard');
    if (netCard) netCard.className = 'pnl-k net' + (c.net < 0 ? ' bad' : '');
    countUp($('#pnlNetMain'), c.net, won);
    var netSub = $('#pnlNetSub');
    if (netSub) {
      netSub.innerHTML = '수익률 <b>' + (c.total > 0 ? pct(c.rate) : '0%') + '</b>' +
        (c.total > 0 ? '' : ' <span style="color:#94A3B8">(매출 0원)</span>') +
        '<br>매출 ' + won(c.total) + ' − 수수료 ' + won(c.fee) + ' − 세금 ' + won(c.tax) + ' − 비용 ' + won(c.expenses);
    }

    /* ② 돈의 흐름 막대 */
    var scale = Math.max(c.total, c.fee + c.tax + c.expenses, 1);
    function bar(id, v, vid, neg) {
      var el = document.getElementById(id), lb = document.getElementById(vid);
      var w = Math.max(0, Math.min(100, (Math.abs(v) / scale) * 100));
      if (el) { el.style.width = (w < 0.6 && v !== 0 ? 0.6 : w) + '%'; if (neg) el.style.background = 'linear-gradient(90deg,#F26D6D,#B91C1C)'; }
      if (lb) { lb.textContent = won(v); lb.className = 'vl' + (v < 0 && id === 'pnlBarNet' ? ' bad' : ''); }
    }
    requestAnimationFrame(function () {
      bar('pnlBarRev', c.total, 'pnlBarRevV');
      bar('pnlBarFee', c.fee, 'pnlBarFeeV');
      bar('pnlBarTax', c.tax, 'pnlBarTaxV');
      bar('pnlBarCost', c.expenses, 'pnlBarCostV');
      bar('pnlBarNet', c.net, 'pnlBarNetV', c.net < 0);
    });
    var fs = $('#pnlFlowScale');
    if (fs) fs.textContent = c.total > 0 ? '매출 ' + won(c.total) + ' 기준' : '나가는 돈 ' + won(c.fee + c.tax + c.expenses) + ' 기준';

    /* ②-2 도넛 */
    var R = 46, C = 2 * Math.PI * R;
    var arcNet = $('#pnlArcNet');
    var netPct = c.total > 0 ? Math.max(-100, Math.min(100, c.rate)) : 0;
    if (arcNet) {
      arcNet.setAttribute('stroke', netPct < 0 ? '#DC2626' : '#1D4ED8');
      arcNet.setAttribute('stroke-dasharray', (Math.abs(netPct) / 100 * C).toFixed(1) + ' ' + C.toFixed(1));
    }
    countUp($('#pnlNetPct'), netPct, function (v) { return (v < 0 ? '−' : '') + Math.abs(Math.round(v)) + '%'; });
    var netPctSub = $('#pnlNetPctSub');
    if (netPctSub) netPctSub.textContent = c.total > 0 ? '매출 ' + won(c.total) : '매출 0원';

    var arcs = $('#pnlCostArcs');
    var cats = Object.keys(c.costByCat).filter(function (k) { return c.costByCat[k] > 0; })
      .sort(function (a, b) { return c.costByCat[b] - c.costByCat[a]; });
    var catTotal = cats.reduce(function (a, k) { return a + c.costByCat[k]; }, 0);
    if (arcs) {
      if (!catTotal) {
        arcs.innerHTML = '';
      } else {
        arcs.innerHTML = cats.map(function (k) {
          var share = c.costByCat[k] / catTotal;
          return '<circle class="arc" cx="60" cy="60" r="' + R + '" stroke="' + CAT[k].color + '" ' +
            'stroke-dasharray="0 ' + C.toFixed(1) + '" data-dash="' + (share * C).toFixed(1) + ' ' + C.toFixed(1) + '" ' +
            'stroke-dashoffset="' + (-cats.slice(0, cats.indexOf(k)).reduce(function (a, x) { return a + c.costByCat[x] / catTotal * C; }, 0)).toFixed(1) + '"/>';
        }).join('');
        requestAnimationFrame(function () {
          Array.prototype.forEach.call(arcs.querySelectorAll('.arc'), function (a, i) {
            setTimeout(function () { a.setAttribute('stroke-dasharray', a.getAttribute('data-dash')); }, 60 * i);
          });
        });
      }
    }
    var topCat = cats[0];
    var cdC = $('#pnlCostDonutC'), cdTop = $('#pnlCostDonutTop');
    if (cdC) cdC.textContent = topCat ? Math.round(c.costByCat[topCat] / catTotal * 100) + '%' : '0%';
    if (cdTop) cdTop.textContent = topCat ? CAT[topCat].label : '지출 없음';
    var cs = document.querySelector('#pnlCostArcs') && document.querySelector('#pnlCostArcs').parentNode.parentNode.querySelector('.cs');
    if (cs) cs.textContent = '최대 비중';
    var rn = $('#pnlRatioNote'); if (rn) rn.textContent = c.total > 0 ? '매출 대비 비율' : '매출 0원 · 지출 구성';

    /* ③ 손익계산서 */
    paintPL(c);
    /* ④ 지출 분류 */
    paintCosts(c);
    /* ⑤ 사업별 표 */
    paintTable(c);
    /* ⑤-2 공식 목표 도표 · 판정 */
    paintGoal(c);
    /* ⑥ 상한 초과 감시 */
    paintFup();
    /* ⑦ 접속·회원 현황 */
    paintLive();
    /* ⑧ 일반과세자 실시간 세금 · 부가가치세 · 신고 자료 */
    paintTax();

    /* 산출 기준 각주 */
    var note = $('#pnlNote');
    if (note) {
      var elTxt = c.el.used ? ('일레븐랩스 성우 사용 <b>' + c.el.used.toLocaleString('ko-KR') + '자 / ' + c.el.budget.toLocaleString('ko-KR') + '자</b>(' + Math.round(c.el.pct) + '%) — 남은 ' + c.el.left.toLocaleString('ko-KR') + '자, 선불 충전분에서 차감(소진 추정 <b>' + won(c.el.krw) + '</b> · 지출에 이중 계산 없음)') : '성우 사용량을 읽지 못했습니다.';
      note.innerHTML =
        '<b>산출 기준</b> — ① 매출은 서버에 기록된 <b>확정 결제</b>만 셉니다(라노 부동산 정회원·단건 승인 / 명운사주·달결 입금 승인·완료 / 라노마켓 결제·배송·완료). 대기·반려·취소는 빼고 ‘입금 전’으로 따로 표시합니다. ' +
        '<b>라노 원</b>은 이용권·월 패스 판매가 서버 결제 기록으로 남지 않아 <b>0원</b>으로 정직하게 표시합니다(스마트스토어 판매분은 관제실 원장에 기록해 주세요).<br>' +
        '② 수수료 — 카드·스마트스토어 <b>5.8%</b>, 계좌이체·무통장 <b>0%</b>. 건별 결제수단이 서버에 남지 않아 <b>사업별 기본값</b>으로 계산하며, 표의 결제수단 단추로 바로 바꿀 수 있습니다.' +
        (c.feeIfCard !== c.fee ? ' (모두 카드·스토어로 결제되면 수수료 ' + won(c.feeIfCard) + ')' : '') + '<br>' +
        '③ 세금 — 부가세는 일반과세 기준 매출의 <b>1/11(9.09%)</b>, 사업소득세 충당은 (매출−부가세−수수료−비용)의 <b>16.5%</b>(소득세 15% + 지방소득세 1.5%)로 계산한 <b>예상치</b>입니다. 실제 신고 금액은 경비·공제에 따라 달라집니다.<br>' +
        '④ 비용 — 관제실 <b>지출 원장(/ceo/receipts)</b>의 같은 기간 확정 지출(원화 + 달러×' + FX.toLocaleString('ko-KR') + '원), 라노마켓 상품 원가는 매출×(1−마진 ' + Math.round(c.margin * 100) + '%). ' +
        '⑤ ' + elTxt;
    }
  }

  function paintPL(c) {
    var box = $('#pnlPL');
    if (!box) return;
    var rows = [];
    function row(label, sub, amt, cls, key) {
      rows.push('<div class="pnl-pr' + (cls ? ' ' + cls : '') + '">' +
        '<span class="nm">' + label + (sub ? '<i>' + sub + '</i>' : '') + '</span>' +
        '<span class="am">' + (key === 'rate' ? amt : amt) + '</span></div>');
    }
    row('① 총 매출', c.r.label + ' · 확정 결제 ' + c.count + '건', won(c.total), c.total ? '' : 'zero');
    row('② (−) 카드·스토어 결제 수수료', '카드·스토어 5.8% / 무통장 0%', '−' + won(c.fee), 'minus' + (c.fee ? '' : ' zero'));
    row('③ = 실정산 입금액', '실제로 통장에 들어오는 돈', won(c.settled), c.settled ? '' : 'zero');
    row('④ (−) 예상 세금', '부가세 + 사업소득세 충당', '−' + won(c.tax), 'minus' + (c.tax ? '' : ' zero'));
    row('부가세 (매출 × 1/11)', '일반과세 · 분기 납부', won(c.vat), 'sub' + (c.vat ? '' : ' zero'));
    row('사업소득세 충당 (16.5%)', '과세표준 ' + won(Math.max(0, c.total - c.vat - c.fee - c.expenses)), won(c.incomeTax), 'sub' + (c.incomeTax ? '' : ' zero'));
    row('⑤ (−) 매출을 올리기 위한 비용', '지출 원장 ' + c.costCount + '건 + 상품 원가', '−' + won(c.expenses), 'minus' + (c.expenses ? '' : ' zero'));
    var order = ['ai', 'fixed', 'tool', 'reg', 'marketing', 'cogs'];
    order.forEach(function (k) {
      var v = c.costByCat[k] || 0;
      row('· ' + CAT[k].label, '', won(v), 'sub' + (v ? '' : ' zero'));
    });
    rows.push('<div class="pnl-pr total' + (c.net < 0 ? ' bad' : '') + '">' +
      '<span class="nm">⑥ = 최종 순수익<i>수익률 ' + (c.total > 0 ? pct(c.rate) : '0% (매출 0원)') + '</i></span>' +
      '<span class="am" id="pnlPLNet">' + won(c.net) + '</span></div>');
    box.innerHTML = rows.join('');
    var plp = $('#pnlPLPeriod'); if (plp) plp.textContent = c.r.label;
  }

  function paintCosts(c) {
    var box = $('#pnlCostCats');
    if (!box) return;
    var keys = Object.keys(CAT);
    var total = keys.reduce(function (a, k) { return a + (c.costByCat[k] || 0); }, 0);
    box.innerHTML = keys.map(function (k) {
      var v = c.costByCat[k] || 0;
      var w = total ? (v / total) * 100 : 0;
      return '<div class="pnl-crow"><span class="nm" style="--c:' + CAT[k].color + '">' + CAT[k].label + '</span>' +
        '<span class="am' + (v ? '' : ' zero') + '">' + won(v) + '</span>' +
        '<span class="bar"><i style="--c:' + CAT[k].color + '" data-w="' + w.toFixed(1) + '"></i></span></div>';
    }).join('');
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(box.querySelectorAll('.bar i'), function (el) { el.style.width = el.getAttribute('data-w') + '%'; });
    });
    var cc = $('#pnlCostCount'); if (cc) cc.textContent = '원장 ' + c.costCount + '건 · ' + won(c.ledger);
    var rec = $('#pnlCostRecent');
    if (rec) {
      var list = (c.costItems || []).filter(function (x) { return x.amt > 0; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 4);
      rec.innerHTML = list.length ? '<div style="font-size:11px;font-weight:900;color:#7C8FA6;margin:2px 0 4px">최근 지출</div>' +
        list.map(function (x) {
          return '<div style="display:flex;gap:8px;align-items:baseline;padding:3px 0;border-bottom:1px dashed #EEF3F8">' +
            '<span style="font-size:11px;font-weight:900;color:#7C8FA6;white-space:nowrap">' + esc(String(x.date).slice(5).replace('-', '/')) + '</span>' +
            '<span title="' + esc(x.title) + '" style="flex:1;min-width:0;font-size:11.5px;font-weight:800;color:#33475B;overflow:hidden;text-overflow:ellipsis;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.3">' + esc(x.title) + '</span>' +
            '<span style="font-size:11.5px;font-weight:900;color:#0B2239;white-space:nowrap">' + won(x.amt) + '</span></div>';
        }).join('') : '';
    }
  }

  function paintTable(c) {
    var body = $('#pnlTblBody');
    if (!body) return;
    var rows = BIZ.map(function (b) {
      var rv = c.rev[b.id];
      var direct = Math.round(c.costByBiz[b.id] || 0);
      var cogs = b.id === 'market' ? c.cogs : 0;
      var cost = direct + cogs;
      var net = rv.sum - rv.fee - cost;
      var rate = rv.sum > 0 ? (net / rv.sum) * 100 : null;
      var pay = P.fee[b.id] === 'card' ? 'card' : 'bank';
      return '<tr>' +
        '<td class="bz" data-l="사업"><span class="bn"><span class="ic">' + b.ic + '</span>' + b.name + '</span>' +
          '<span class="bi">' + esc(b.note) + (b.id === 'one' ? ' · 서버 결제 기록 없음' : '') + '</span></td>' +
        '<td data-l="매출" class="' + (rv.sum ? '' : 'zero') + '">' + won(rv.sum) + '</td>' +
        '<td data-l="결제수단"><button type="button" class="pnl-pay' + (pay === 'bank' ? ' bank' : '') + '" data-pnlpay="' + b.id + '">' +
          (pay === 'card' ? '카드 5.8%' : '무통장 0%') + '</button></td>' +
        '<td data-l="수수료" class="' + (rv.fee ? 'neg' : 'zero') + '">' + (rv.fee ? '−' + won(rv.fee) : '0원') + '</td>' +
        '<td data-l="정산액" class="' + (rv.settled ? '' : 'zero') + '">' + won(rv.settled) + '</td>' +
        '<td data-l="원가" class="' + (cost ? 'neg' : 'zero') + '">' + (cost ? '−' + won(cost) : '0원') + '</td>' +
        '<td data-l="순수익" class="' + (net > 0 ? 'pos' : (net < 0 ? 'neg' : 'zero')) + '">' + won(net) + '</td>' +
        '<td data-l="수익률" class="' + (rate == null ? 'zero' : (rate > 0 ? 'pos' : 'neg')) + '">' + (rate == null ? '—' : pct(rate)) + '</td>' +
      '</tr>';
    }).join('');

    var sharedCost = Math.round(c.costByBiz.shared || 0);
    var sharedNet = -sharedCost;
    rows += '<tr class="shared">' +
      '<td class="bz" data-l="공통"><span class="bn"><span class="ic">🏛️</span>공통(전사 운영)</span>' +
        '<span class="bi">AI·성우 · 서버·도메인·사무실 · 앱·구독 · 등록비</span></td>' +
      '<td data-l="매출" class="zero">—</td><td data-l="결제수단" class="zero">—</td><td data-l="수수료" class="zero">—</td>' +
      '<td data-l="정산액" class="zero">—</td>' +
      '<td data-l="원가" class="' + (sharedCost ? 'neg' : 'zero') + '">' + (sharedCost ? '−' + won(sharedCost) : '0원') + '</td>' +
      '<td data-l="순수익" class="' + (sharedCost ? 'neg' : 'zero') + '">' + won(sharedNet) + '</td>' +
      '<td data-l="수익률" class="zero">—</td></tr>';

    rows += '<tr class="sum">' +
      '<td class="bz" data-l="합계"><span class="bn">합계 (전사)</span><span class="bi">실정산 ' + won(c.settled) + ' − 세금 ' + won(c.tax) + ' − 비용 ' + won(c.expenses + (c.total - c.settled)) + '</span></td>' +
      '<td data-l="매출">' + won(c.total) + '</td><td data-l="결제수단" class="zero">—</td>' +
      '<td data-l="수수료" class="' + (c.fee ? 'neg' : 'zero') + '">' + (c.fee ? '−' + won(c.fee) : '0원') + '</td>' +
      '<td data-l="정산액">' + won(c.settled) + '</td>' +
      '<td data-l="원가" class="' + (c.expenses ? 'neg' : 'zero') + '">' + (c.expenses ? '−' + won(c.expenses) : '0원') + '</td>' +
      '<td data-l="순수익" class="' + (c.net > 0 ? 'pos' : (c.net < 0 ? 'neg' : 'zero')) + '">' + won(c.net) + '</td>' +
      '<td data-l="수익률">' + (c.total > 0 ? pct(c.rate) : '0%') + '</td></tr>';

    body.innerHTML = rows;

    var note = $('#pnlTblNote');
    if (note) note.textContent = c.r.label + ' · 공통비는 사업에 나누지 않고 한 줄로(임의 배분 없음)';
  }

  /* ══════════════ 📐 라노 그룹 공식 순수익률 목표 & 판매가 계산기 ══════════════ */
  var GOAL = {
    digital: {
      label: '디지털 서비스', target: 45, targetText: '순수익률 45% 이상',
      ded: '카드 6% + 부가세 9.1% + AI 원가 + 인플루언서 쉐어(최대 15%)',
      inf: 15
    },
    retail: {
      label: '실물 쇼핑몰', target: 20, targetLo: 15, targetText: '순수익률 15~20% 이상',
      ded: '매입·배송 원가 + 카드 6% + 부가세 9.1% + 인플루언서 쉐어(5~8%)',
      inf: 8
    }
  };
  var GOAL_TYPE = { one: 'digital', saju: 'digital', dalkyeol: 'digital', estate: 'digital', market: 'retail' };

  function paintGoal(c) {
    var body = $('#pnlGoalBody');
    if (!body) return;
    body.innerHTML = BIZ.map(function (b) {
      var g = GOAL[GOAL_TYPE[b.id] || 'digital'];
      var rv = c.rev[b.id];
      var direct = Math.round(c.costByBiz[b.id] || 0) + (b.id === 'market' ? c.cogs : 0);
      var vat = Math.round(rv.sum / 11);
      var rate = rv.sum > 0 ? ((rv.sum - rv.fee - vat - direct) / rv.sum) * 100 : null;
      var verdict, vcls;
      if (rate === null) {
        if (direct > 0) { verdict = '🔴 적자 (매출 0원)'; vcls = 'bad'; }
        else { verdict = '⚪ 판정 전 (매출 0원)'; vcls = 'na'; }
      } else if (rate >= g.target) { verdict = '🟢 기준 충족'; vcls = 'ok'; }
      else if (g.targetLo && rate >= g.targetLo) { verdict = '🟢 기준 충족(하한)'; vcls = 'ok'; }
      else if (rate >= 0) { verdict = '🔴 기준 미달'; vcls = 'bad'; }
      else { verdict = '🔴 적자 주의'; vcls = 'bad'; }
      return '<tr>' +
        '<td class="l" data-l="사업"><span class="ic">' + b.ic + '</span>' + b.name + '</td>' +
        '<td data-l="종류"><span class="kind' + (GOAL_TYPE[b.id] === 'retail' ? ' retail' : '') + '">' + g.label + '</span></td>' +
        '<td data-l="공식 목표"><span class="goal">' + g.targetText + '</span></td>' +
        '<td data-l="차감 항목"><span class="ded">' + g.ded + '</span></td>' +
        '<td data-l="현재 수익률" style="font-size:14px;color:' + (rate === null ? '#94A3B8' : (rate < 0 ? '#C81E1E' : '#0B2239')) + '">' +
          (rate === null ? '—' : pct(rate)) + '</td>' +
        '<td data-l="판정"><span class="ver ' + vcls + '">' + verdict + '</span></td></tr>';
    }).join('');
  }

  function calcRead() {
    function v(id, d) { var e = document.getElementById(id); return e ? num(e.value) : d; }
    return {
      cost: v('cCost', 0), etc: v('cEtc', 0), inf: v('cInf', 15), fee: v('cFee', 5.8),
      vat: v('cVat', 9.09), target: v('cTarget', 45), price: v('cPrice', 0)
    };
  }
  function calcRender() {
    var v = calcRead();
    var vf = v.vat / 100, ff = v.fee / 100, inf = v.inf / 100, tg = v.target / 100;
    var denom = 1 - vf - ff - inf - tg;
    var base = v.cost + v.etc;
    var minPrice = (denom > 0 && base > 0) ? Math.ceil((base / denom) / 10) * 10 : null;
    var maxSpend = (denom > 0 && v.price > 0) ? Math.floor(v.price * denom) : null;

    var mpEl = $('#cMinPrice');
    if (mpEl) { mpEl.textContent = minPrice === null ? '—' : won(minPrice); }
    var mn = $('#cMinNote');
    if (mn) mn.textContent = denom <= 0
      ? '⚠ 요율 합(부가세+수수료+쉐어+목표)이 100%를 넘어 맞출 수 없습니다'
      : (base > 0 ? ('원가 ' + won(v.cost) + ' + 경비 ' + won(v.etc) + ' 기준 · VAT 포함 판매가') : '원가·경비를 넣으면 바로 계산됩니다');

    var msEl = $('#cMaxSpend');
    if (msEl) { msEl.textContent = maxSpend === null ? '—' : won(maxSpend); }
    var mx = $('#cMaxNote');
    if (mx) mx.textContent = maxSpend === null
      ? '판매가를 넣으면 지출 상한(=원가+경비)이 나옵니다'
      : ('판매가 ' + won(v.price) + ' 에서 원가+경비로 쓸 수 있는 최대치');

    /* 가격 구성 막대 — 기준 판매가(최소판매가 또는 입력 판매가) */
    var refPrice = minPrice !== null ? (v.price > 0 ? Math.max(v.price, minPrice) : minPrice) : v.price;
    var bar = $('#cBar'), leg = $('#cLegend');
    if (!bar) return;
    if (!refPrice) {
      bar.innerHTML = '';
      if (leg) leg.innerHTML = '<span style="--c:#94A3B8">원가·경비를 넣으면 가격 구성이 그려집니다</span>';
      return;
    }
    var segs = [
      { k: '원가·경비', v: base, c: '#0F766E' },
      { k: '카드수수료', v: refPrice * ff, c: '#B45309' },
      { k: '부가세', v: refPrice * vf, c: '#C2410C' },
      { k: '인플루언서 쉐어', v: refPrice * inf, c: '#EC4899' },
      { k: '순수익', v: Math.max(0, refPrice * tg), c: '#1D4ED8' }
    ];
    var total = segs.reduce(function (a, s) { return a + s.v; }, 0) || 1;
    bar.innerHTML = segs.map(function (s) {
      return '<i data-w="' + ((s.v / total) * 100).toFixed(1) + '" style="background:' + s.c + '" title="' + s.k + ' ' + won(s.v) + '"></i>';
    }).join('');
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(bar.querySelectorAll('i'), function (el) { el.style.width = el.getAttribute('data-w') + '%'; });
    });
    if (leg) leg.innerHTML = segs.map(function (s) {
      return '<span style="--c:' + s.c + '">' + s.k + ' ' + Math.round(s.v).toLocaleString('ko-KR') + '원(' + Math.round(s.v / total * 100) + '%)</span>';
    }).join('');
  }

  function bindCalc() {
    var box = $('#pnlCalc');
    if (!box) return;
    box.addEventListener('input', calcRender);
    box.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'cType') {
        var g = GOAL[ev.target.value] || GOAL.digital;
        var t = document.getElementById('cTarget'), i = document.getElementById('cInf');
        if (t) t.value = g.target;
        if (i) i.value = g.inf;
      }
      calcRender();
    });
    calcRender();
  }

  /* ══════════════ 🚨 상한 초과 고객 ══════════════ */
  var PLAN_LB = { free: '무료', member: '정회원', total_pass: '월 패스(무제한)', pass: '월 패스', guest: '손님' };
  var REASON_LB = {
    day_all: '오늘 전체 사용 한도 초과', mon_all: '이번 달 전체 한도 초과',
    day_ai: '오늘 AI 질문 한도 초과', mon_ai: '이번 달 AI 질문 한도 초과',
    day_gov: '오늘 공공조회 한도 초과', mon_gov: '이번 달 공공조회 한도 초과',
    day_web: '오늘 실시간 검색 한도 초과', mon_web: '이번 달 실시간 검색 한도 초과',
    rt_day: '오늘 실시간 음성 한도 초과', rt_month: '이번 달 실시간 음성 한도 초과',
    tts_day: '오늘 성우 글자 한도 초과', tts_month: '이번 달 성우 글자 한도 초과',
    free_limit: '무료 한도 초과', manual_block: '관리자 직접 차단'
  };
  function parseFup(d) {
    if (!d || d.__err) return [];
    var rows = d.accounts || d.alerts || d.rows || d.items || d.list || d.customers || [];
    if (!Array.isArray(rows)) rows = [];
    return rows.map(function (x, i) {
      if (typeof x !== 'object' || !x) return null;
      var uid = x.uid || x.id || x.deviceId || x.device || x.key || x.user || ('#' + (i + 1));
      var plan = String(x.plan || '');
      var reason = String(x.reason || x.kind || x.why || '');
      var hits = num(x.hits);
      return {
        uid: String(uid),
        plan: PLAN_LB[plan] || plan || '무료',
        planRaw: plan,
        reason: (REASON_LB[reason] || reason || '상한 초과') + (hits > 1 ? ' ×' + hits : ''),
        kind: String(x.kind || ''),
        at: String(x.at || x.time || x.when || x.updatedAt || x.blockedAt || ''),
        count: num(x.count || x.n || x.used || 0),
        limit: num(x.limit || x.max || 0),
        blocked: !!(x.blocked || x.isBlocked || x.status === 'blocked')
      };
    }).filter(Boolean);
  }

  function fupToast(n) {
    var t = document.getElementById('pnlToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pnlToast'; t.className = 'pnl-toast';
      var host = document.querySelector('.pnl-page') || document.body;
      host.insertBefore(t, document.querySelector('.pnl-tabs') || host.firstChild);
    }
    t.innerHTML = '<b>🚨 상한 초과 고객 ' + n + '명 새로 발생</b><span>아래 「상한 초과 · 과다 사용 고객」에서 바로 차단할 수 있습니다.</span>';
    t.classList.add('on');
    clearTimeout(fupToast._t);
    fupToast._t = setTimeout(function () { t.classList.remove('on'); }, 8000);
  }

  function paintFup() {
    var card = $('#pnlFupCard'), body = $('#pnlFupBody'), cnt = $('#pnlFupCount');
    if (!body) return;
    var list = P.fup || [];
    if (cnt) cnt.textContent = list.length + '건';
    if (card) card.className = 'pnl-card pnl-fup' + (list.length ? ' bad' : '');
    /* 🔔 알림 — 새 상한 초과가 생기면 창 제목·상단 띠로 바로 알립니다 */
    try {
      document.title = list.length ? ('🚨 ' + list.length + '건 · 라노 실시간 손익판') : '💹 라노 실시간 손익판 — 매출·수수료·세금·비용·순수익';
    } catch (e) {}
    if (typeof P.lastFupN === 'number' && list.length > P.lastFupN) fupToast(list.length - P.lastFupN);
    P.lastFupN = list.length;
    if (P.fup401) {
      body.innerHTML = '<div class="pnl-empty bad">🔒 상한 감시는 <b>관제실 PIN</b>이 있어야 볼 수 있습니다(세션 토큰만으로는 열리지 않을 수 있습니다).<br>' +
        '<span style="font-size:11px">PIN을 넣으면 바로 목록과 차단 단추가 나타납니다. (관제실과 같은 PIN · 이 창에만 기억)</span>' +
        '<div style="display:flex;gap:6px;justify-content:center;margin-top:9px;flex-wrap:wrap">' +
        '<input id="fupPin" type="password" inputmode="numeric" maxlength="32" placeholder="관제실 PIN" ' +
        'style="width:150px;padding:8px 10px;border-radius:9px;border:1.5px solid #FBD5D5;background:#fff;font:inherit;font-size:13px;font-weight:900;letter-spacing:.14em;text-align:center">' +
        '<button type="button" class="pnl-btn" data-fuppin="1" style="padding:8px 12px">열기</button></div>' +
        '<div id="fupPinErr" style="margin-top:6px;font-size:11px;font-weight:900;color:#C81E1E"></div></div>';
      return;
    }
    if (P.fupMissing) {
      body.innerHTML = '<div class="pnl-empty">상한 감시 서버(<b>/ceo/fup-alerts</b>)가 아직 배포되지 않았습니다 — <b>상한 초과 고객 0건</b>으로 표시합니다.<br>' +
        '<span style="font-size:11px">서버에 배포되면 이 칸이 자동으로 실제 목록으로 바뀝니다(새로고침만 하면 됩니다).</span></div>';
      return;
    }
    if (!list.length) {
      body.innerHTML = '<div class="pnl-empty">✅ 상한 초과 고객 <b>0건</b> — 지금은 모두 한도 안에서 사용하고 있습니다.<br>' +
        '<span style="font-size:11px">라노 원 이용권·월 패스 사용 한도(일일·월간)를 넘긴 고객이 생기면 이 자리에 바로 뜹니다.</span></div>';
      return;
    }
    body.innerHTML = list.map(function (a, i) {
      var meta = ['플랜 ' + a.plan];
      if (a.count || a.limit) meta.push('사용 ' + a.count.toLocaleString('ko-KR') + (a.limit ? ' / 한도 ' + a.limit.toLocaleString('ko-KR') : ''));
      return '<div class="frow">' +
        '<div class="uid">' + esc(a.uid) +
          '<div class="meta"><span class="rs">' + esc(a.reason) + '</span>' +
          (a.at ? '<span>' + esc(hm(a.at) || a.at.slice(0, 16)) + '</span>' : '') +
          meta.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') +
          (a.blocked ? '<span class="rs">차단됨</span>' : '') + '</div></div>' +
        '<div class="act"><button type="button" class="blk' + (a.blocked ? ' off' : '') + '" data-fupuid="' + esc(a.uid) + '" data-fupblock="' + (a.blocked ? '0' : '1') + '">' +
        (a.blocked ? '🔓 차단 해제' : '🚫 즉시 차단') + '</button></div></div>';
    }).join('');
  }

  function fupToggle(btn) {
    if (!btn) return;
    var uid = btn.getAttribute('data-fupuid');
    var blocked = btn.getAttribute('data-fupblock') === '1';
    btn.disabled = true;
    postJSON('/ceo/fup-block', { uid: uid, blocked: blocked })
      .then(function () {
        btn.textContent = blocked ? '🔓 차단 해제' : '🚫 즉시 차단';
        loadFup(true);
      })
      .catch(function (e) {
        btn.disabled = false;
        if (e && e.status === 401) { P.fup401 = true; paintFup(); return; }
        btn.textContent = '⚠︎ ' + (e.status === 404 ? '서버 미배포' : shortErr(e));
        setTimeout(function () { btn.textContent = blocked ? '🚫 즉시 차단' : '🔓 차단 해제'; }, 2600);
      });
  }
  function loadFup(silent) {
    return getJSON('/ceo/fup-alerts').then(function (d) {
      P.fupMissing = false; P.fup401 = false; P.fup = parseFup(d); paintFup();
    }).catch(function (e) {
      P.fupMissing = (e && (e.status === 404 || e.code === 'NOT_FOUND'));
      P.fup401 = !!(e && e.status === 401);
      if (!P.fupMissing) P.fup = [];
      paintFup();
    });
  }
  function fupPinGo() {
    var inp = document.getElementById('fupPin'), er = document.getElementById('fupPinErr');
    var pin = inp ? String(inp.value || '').trim() : '';
    if (!/^.{4,32}$/.test(pin)) { if (er) er.textContent = 'PIN은 4자리 이상 넣어 주세요.'; return; }
    if (er) er.textContent = '확인 중…';
    postJSON('/ceo/session', { pin: pin, site: 'ceo', days: 30 }).then(function (d) {
      P.pin = pin;
      P.token = String((d && d.token) || P.token || '');
      if (P.token) sessWrite(P.token, d.until || '');
      gate(false);
      load(false, true);
    }).catch(function (e) { if (er) er.textContent = 'PIN이 맞지 않습니다(' + shortErr(e) + ')'; });
  }

  /* ══════════════ 👥 접속 · 회원 현황 ══════════════ */
  var LIV = { period: 'today' };
  var SITES = [
    { id: 'saju',     name: '명운사주',    ic: '🔮', color: '#7C3AED' },
    { id: 'estate',   name: '라노 부동산', ic: '🏠', color: '#0E8F5B' },
    { id: 'market',   name: '라노마켓',    ic: '🛒', color: '#F59E0B' },
    { id: 'dalkyeol', name: '달결',        ic: '🌙', color: '#6366F1' },
    { id: 'one',      name: '라노 원',     ic: '🌿', color: '#0EA5E9' }
  ];
  function normSite(k) {
    var s = String(k || '').toLowerCase();
    if (/saju|myeongun|명운/.test(s)) return 'saju';
    if (/llano|estate|realt|부동산/.test(s)) return 'estate';
    if (/market|shop|마켓/.test(s)) return 'market';
    if (/dalkyeol|dalgyeol|달결/.test(s)) return 'dalkyeol';
    if (/one|ai|라노원/.test(s)) return 'one';
    return s;
  }
  function parseTraffic(d) {
    var out = {};
    if (!d) return out;
    var s = d.sites || d.traffic || d.rows || d.visitors || null;
    if (Array.isArray(s)) {
      s.forEach(function (x) {
        if (x && x.site) out[normSite(x.site)] = num(x.today || x.visitors || x.todayVisitors || x.todayUv || x.uv || x.count || 0);
      });
    } else if (s && typeof s === 'object') {
      Object.keys(s).forEach(function (k) {
        var v = s[k];
        out[normSite(k)] = num(v && typeof v === 'object' ? (v.today || v.visitors || v.todayVisitors || v.todayUv || v.uv || 0) : v);
      });
    }
    if (!Object.keys(out).length && (d.today || d.total)) out.all = num(d.today || d.total);
    return out;
  }
  function lvRange() {
    var t = todayKST();
    if (LIV.period === 'month') return { from: t.slice(0, 8) + '01', to: t, label: '이번 달' };
    return { from: t, to: t, label: '오늘' };
  }
  function computeLive() {
    var d = P.d || {}, r = lvRange();
    var out = { r: r, sites: {}, visit: 0, members: 0, fresh: 0, trafficMissing: !!P.trafficMissing };
    SITES.forEach(function (s) { out.sites[s.id] = { visit: 0, members: 0, fresh: 0, note: '', extra: 0 }; });

    /* 오늘 접속자 — /ceo/traffic 이 생기면 바로 살아납니다 */
    var tr = parseTraffic(d.traffic);
    Object.keys(tr).forEach(function (k) {
      if (out.sites[k]) out.sites[k].visit = tr[k];
      out.visit += tr[k];
    });

    /* 명운사주 · 달결 회원 */
    var mem = (d.members && d.members.members) || [];
    var st = (d.members && d.members.stats) || {};
    mem.forEach(function (m) {
      var em = String(m.email || '');
      var isGuest = /@guest\.dalkyeol$/i.test(em);
      var key = isGuest ? 'dalkyeol' : 'saju';
      out.sites[key].members++;
      if (inR(m.since, r)) out.sites[key].fresh++;
    });
    out.sites.saju.extra = num(st.member || 0);
    out.sites.saju.note = '정회원 ' + num(st.member || 0) + ' · 무료 ' + num(st.free || 0);
    out.sites.dalkyeol.note = out.sites.dalkyeol.members ? '게스트 손님(회원가입 없음)' : '아직 게스트 손님 0명';

    /* 라노 부동산 — 정회원 승인 */
    var leads = (d.leads && d.leads.leads) || [];
    leads.forEach(function (l) {
      var s2 = String(l.status || '');
      if (s2 !== 'approved' && s2 !== 'single') return;
      out.sites.estate.members++;
      if (inR(l.approvedAt || l.updatedAt || l.at, r)) out.sites.estate.fresh++;
    });
    out.sites.estate.note = (d.leads && d.leads.count ? d.leads.count : leads.length) + '건 접수 중 승인 ' + out.sites.estate.members + '명';

    /* 라노마켓 — 회원 제도 없이 주문만 */
    var so = (d.shop && d.shop.orders) || [];
    so.forEach(function (o) {
      var s3 = String(o.status || '');
      if (s3 === 'paid' || s3 === 'ship' || s3 === 'done') {
        out.sites.market.members++;
        if (inR(o.at, r)) out.sites.market.fresh++;
      }
    });
    out.sites.market.note = '회원 제도 없음 · 결제 고객 ' + out.sites.market.members + '명';

    /* 라노 원 — 가입 회원 */
    var lo = (d.one && d.one.llanoOne) || {};
    out.sites.one.members = num(lo.members);
    out.sites.one.extra = num(lo.accounts);
    out.sites.one.note = '가입 ' + num(lo.members) + '명 · 고유 계정 ' + num(lo.accounts) + ' · 대화방 ' + num(lo.roomCount) + ' · 메시지 ' + num(lo.messages);

    SITES.forEach(function (s) {
      out.members += out.sites[s.id].members;
      out.fresh += out.sites[s.id].fresh;
    });
    return out;
  }

  function paintLive() {
    var box = $('#lvCards');
    if (!box || !P.d) return;
    var c = computeLive();
    var maxV = Math.max(1, c.visit);
    var maxM = Math.max(1, Math.max.apply(null, SITES.map(function (s) { return c.sites[s.id].members; })));

    box.innerHTML = SITES.map(function (s) {
      var v = c.sites[s.id];
      var primary = c.trafficMissing ? v.members : v.visit;
      var cap = c.trafficMissing ? '가입 회원' : '오늘 접속자';
      var sub = c.trafficMissing
        ? ('오늘 접속 <b>0명</b> · 신규 <b>' + v.fresh + '명</b>')
        : ('가입 회원 <b>' + v.members.toLocaleString('ko-KR') + '명</b> · 신규 <b>' + v.fresh + '명</b>');
      return '<div class="pnl-k" style="--c:' + s.color + '">' +
        '<em><span class="ic">' + s.ic + '</span>' + s.name + '</em>' +
        '<b><span class="num" data-lvnum="' + s.id + '" data-v="0">0</span><span class="unit">명</span></b>' +
        '<span class="cap">' + cap + '</span>' +
        '<span>' + sub + '</span>' +
        '<span class="badge ' + (c.trafficMissing ? 'wait' : 'ok') + '">' + (c.trafficMissing ? '접속 집계 시작 전' : '실시간 집계') + '</span>' +
        '</div>';
    }).join('');
    /* 카운트업 */
    SITES.forEach(function (s) {
      var v = c.sites[s.id];
      countUp(document.querySelector('[data-lvnum="' + s.id + '"]'), c.trafficMissing ? v.members : v.visit, function (n) { return Math.round(n).toLocaleString('ko-KR'); }, 1100);
    });

    /* 비교 막대 */
    var bars = $('#lvBars');
    if (bars) {
      bars.innerHTML = SITES.map(function (s) {
        var v = c.sites[s.id];
        return '<div class="pnl-lvrow">' +
          '<span class="nm">' + s.ic + ' ' + s.name + '</span>' +
          '<div class="lvtrks">' +
            '<span class="tk v"><i data-w="' + ((v.visit / maxV) * 100).toFixed(1) + '"></i></span>' +
            '<span class="tk m"><i data-w="' + ((v.members / maxM) * 100).toFixed(1) + '"></i></span>' +
          '</div>' +
          '<span class="vl"><b>' + v.visit.toLocaleString('ko-KR') + '</b>명 접속 · <b>' + v.members.toLocaleString('ko-KR') + '</b>명 가입</span>' +
          '</div>';
      }).join('');
      requestAnimationFrame(function () {
        Array.prototype.forEach.call(bars.querySelectorAll('.tk i'), function (el) { el.style.width = el.getAttribute('data-w') + '%'; });
      });
    }

    /* 합계 */
    var R = 46, C = 2 * Math.PI * R;
    countUp($('#lvMemberTotal'), c.members, function (v) { return Math.round(v).toLocaleString('ko-KR'); }, 1000);
    countUp($('#lvVisitSum'), c.visit, function (v) { return Math.round(v).toLocaleString('ko-KR') + '명'; });
    countUp($('#lvMemberSum'), c.members, function (v) { return Math.round(v).toLocaleString('ko-KR') + '명'; });
    countUp($('#lvNewSum'), c.fresh, function (v) { return Math.round(v).toLocaleString('ko-KR') + '명'; });

    var tot = c.members || 0;
    var arcs = $('#lvArcs');
    if (arcs) {
      if (!tot) { arcs.innerHTML = ''; }
      else {
        var acc = 0;
        arcs.innerHTML = SITES.map(function (s) {
          var v = c.sites[s.id].members;
          if (!v) return '';
          var len = (v / tot) * C, off = -acc;
          acc += len;
          return '<circle class="arc" cx="60" cy="60" r="' + R + '" stroke="' + s.color + '" stroke-dasharray="0 ' + C.toFixed(1) + '" data-dash="' + len.toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>';
        }).join('');
        requestAnimationFrame(function () {
          Array.prototype.forEach.call(arcs.querySelectorAll('.arc'), function (a, i) {
            setTimeout(function () { a.setAttribute('stroke-dasharray', a.getAttribute('data-dash')); }, 70 * i);
          });
        });
      }
    }
    var top = SITES.slice().sort(function (a, b) { return c.sites[b.id].members - c.sites[a.id].members; })[0];
    var topEl = $('#lvTopSite');
    if (topEl) topEl.textContent = (c.members && c.sites[top.id].members) ? (top.ic + ' ' + top.name + ' ' + Math.round(c.sites[top.id].members / c.members * 100) + '%') : '아직 가입 회원 없음';

    var conv = c.visit > 0 ? (c.fresh / c.visit) * 100 : 0;
    var arcV = $('#lvArcVisit');
    if (arcV) arcV.setAttribute('stroke-dasharray', (Math.min(100, conv) / 100 * C).toFixed(1) + ' ' + C.toFixed(1));
    countUp($('#lvVisitPct'), conv, function (v) { return Math.round(v) + '%'; });
    var vs = $('#lvVisitSub');
    if (vs) vs.textContent = c.visit > 0 ? ('접속 ' + c.visit + '명 → 신규 ' + c.fresh + '명') : '접속 집계 시작 전 (0명)';

    var st = $('#lvStamp');
    if (st) st.textContent = '마지막 갱신 ' + new Date().toLocaleTimeString('ko-KR', { hour12: false }) + ' · ' + c.r.label;
    var bn = $('#lvBarNote'); if (bn) bn.textContent = c.r.label + ' 기준 · 접속자·가입 회원';
    var tn = $('#lvTotalNote'); if (tn) tn.textContent = c.r.label;
  }

  /* ── 창 안의 두 화면 전환 (💹 손익 정산 ↔ 👥 접속·회원 현황) ── */
  function showWindow(name) {
    var tab = (name === 'live' || name === 'tax') ? name : 'pnl';
    Array.prototype.forEach.call(document.querySelectorAll('[data-pnltab]'), function (b) {
      var on = b.getAttribute('data-pnltab') === tab;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-pnltabpanel]'), function (p) {
      p.hidden = p.getAttribute('data-pnltabpanel') !== tab;
    });
    try { history.replaceState(null, '', tab === 'live' ? '#live' : (tab === 'tax' ? '#tax' : location.pathname)); } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab === 'live' && P.d) paintLive();
    if (tab === 'tax' && P.d) paintTax();
  }

  /* ══════════════ 사건 연결 ══════════════ */
  function bind() {
    var reload = $('#pnlReload');
    if (reload) reload.addEventListener('click', function () { load(false, true); });
    var per = $('#pnlPeriod');
    if (per) per.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-pnlperiod]');
      if (!b) return;
      P.period = b.getAttribute('data-pnlperiod');
      Array.prototype.forEach.call(per.querySelectorAll('.pnl-chip'), function (x) { x.classList.toggle('on', x === b); });
      render();
    });
    var tb = $('#pnlTblBody');    if (tb) tb.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-pnlpay]');
      if (!b) return;
      var id = b.getAttribute('data-pnlpay');
      P.fee[id] = P.fee[id] === 'card' ? 'bank' : 'card';
      try { localStorage.setItem('pnl.fee.v1', JSON.stringify(P.fee)); } catch (e) {}
      render();
    });
    var fb = $('#pnlFupBody');
    if (fb) fb.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-fupuid]');
      if (b) fupToggle(b);
      if (ev.target.closest('[data-fuppin]')) fupPinGo();
    });
    if (fb) fb.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'fupPin') fupPinGo();
    });
    var fr = $('#pnlFupReload');
    if (fr) fr.addEventListener('click', function () { fr.disabled = true; loadFup(false).then(function () { fr.disabled = false; }); });

    /* 두 화면 전환 + 접속·회원 기간 */
    var tabs = document.querySelector('.pnl-tabs');
    if (tabs) tabs.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-pnltab]');
      if (b) showWindow(b.getAttribute('data-pnltab'));
    });
    var lp = $('#lvPeriod');
    if (lp) lp.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-lvperiod]');
      if (!b) return;
      LIV.period = b.getAttribute('data-lvperiod');
      Array.prototype.forEach.call(lp.querySelectorAll('.pnl-chip'), function (x) { x.classList.toggle('on', x === b); });
      paintLive();
    });

    /* 🧾 세금 신고 탭 — 과세기간 전환 · CSV 내려받기 · 인쇄용 요약표 */
    var tp = $('#taxPeriod');
    if (tp) tp.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-taxperiod]');
      if (!b) return;
      TAXP.period = b.getAttribute('data-taxperiod');
      if (P.d) paintTax();
    });
    var tcsv = $('#taxCsvBtn');
    if (tcsv) tcsv.addEventListener('click', taxCsvDownload);
    var tpr = $('#taxPrintBtn');
    if (tpr) tpr.addEventListener('click', openTaxPrint);

    var go = $('#pnlPinGo'), inp = $('#pnlPinInput');    function tryPin() {
      var pin = (inp && inp.value || '').trim();
      if (!/^.{4,32}$/.test(pin)) { gate(true, 'PIN은 4자리 이상 넣어 주세요.'); return; }
      var er = $('#pnlPinErr'); if (er) er.textContent = '확인 중…';
      postJSON('/ceo/session', { pin: pin, site: 'ceo', days: 30 }).then(function (d) {
        P.pin = pin; P.token = String((d && d.token) || '');
        if (P.token) sessWrite(P.token, d.until || '');
        else try { sessionStorage.setItem(PINKEY, pin); } catch (e) {}
        gate(false);
        if (inp) inp.value = '';
        load(false);
      }).catch(function (e) {
        gate(true, 'PIN이 맞지 않습니다(' + shortErr(e) + ')');
      });
    }
    if (go) go.addEventListener('click', tryPin);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryPin(); });

    /* 2분마다 조용히 새로 갱신 — 창이 보일 때만 */
    setInterval(function () {
      if (document.visibilityState === 'visible' && P.token && !P.busy) load(true);
    }, 120000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && P.token && P.lastAt && Date.now() - P.lastAt > 60000) load(true);
    });
  }

  /* ══════════════ 시작 ══════════════ */
  function boot() {
    bind();
    bindCalc();
    try { if (location.hash === '#live') showWindow('live'); else if (location.hash === '#tax') showWindow('tax'); } catch (e) {}
    var s = sessRead();
    if (s) {
      P.token = s.t;
      getJSON('/ceo/session?token=' + encodeURIComponent(P.token)).then(function () {
        P.pin = '';
        gate(false);
        load(false);
      }).catch(function () {
        P.token = '';
        try { localStorage.removeItem(SESSKEY); } catch (e) {}
        try { P.pin = sessionStorage.getItem(PINKEY) || ''; } catch (e) {}
        if (P.pin) { gate(false); load(false); }
        else { gate(true, ''); paintEmpty(); }
      });
    } else {
      try { P.pin = sessionStorage.getItem(PINKEY) || ''; } catch (e) {}
      if (P.pin) { gate(false); load(false); }
      else { gate(true, ''); paintEmpty(); }
    }
  }
  function paintEmpty() {
    var stamp = $('#pnlStamp'); if (stamp) stamp.textContent = 'PIN을 넣으면 바로 계산합니다';
    var body = $('#pnlTblBody');
    if (body) body.innerHTML = '<tr><td class="bz" colspan="8" style="text-align:center;color:#94A3B8">PIN 인증 후 표시됩니다</td></tr>';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.LLANO_PNL = { refresh: function () { return load(true); }, compute: compute, tax: computeTax, openTaxPrint: openTaxPrint, csv: function () { return buildTaxCsv(computeTax()); } };
})();
