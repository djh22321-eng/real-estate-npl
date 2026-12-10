/* ============================================================================
   LLANO — 📒 세금 자동 기장 (부동산 · 임대 · 중개사)        2026-12-10
   ----------------------------------------------------------------------------
   1) 거래 입력        : 날짜·구분·금액·메모 한 건 입력 / 엑셀·CSV·카드·통장
                         여러 줄 붙여넣기 → 수입·필요경비 자동 분류(미리보기에서 수정)
   2) 자동 장부        : 월별(1~12월) · 항목별 자동 집계 + 거래 상세
   3) 세액 모의 산출   : 종합소득세(간편장부·단순경비율·기준경비율 3가지 비교,
                         주택임대 분리과세 14% 비교) · 부가가치세(임대·중개)
                         · 취득세 · 양도소득세(보유기간·다주택 중과·1세대1주택)
   4) 저장·내보내기    : 브라우저 로컬 자동 저장 + CSV(엑셀) + A4 인쇄/PDF
                         (라노 명함 로고 워터마크)
   5) 회원 정책        : 입력·요약·간이 추정은 누구나 체험,
                         정밀 세무 리포트·엑셀·PDF 내보내기는 정회원(LLANO_AUTH)
   ----------------------------------------------------------------------------
   ※ 모든 세액은 세무사 최종 확인용 모의 산출이며 홈택스 직접 연동이 아닙니다.
   ※ 세율·경비율은 2025년 귀속(2026년 신고) 국세청 고시 기준을 기본값으로 넣고,
      화면에서 직접 조정할 수 있게 했습니다(정책 변경 시 직접 수정).
   ========================================================================== */
(function (global) {
  'use strict';
  if (global.LLANO_TAXBOOK) return;

  var KEY = 'llano_taxbook_v1';
  var YEAR_NOW = new Date().getFullYear();

  /* ── 항목(구분) ─────────────────────────────────────────────────── */
  var CATS = {
    rent:     { name: '임대수입',          dir: 'in'  },
    sale:     { name: '매각수입',          dir: 'in'  },
    fee:      { name: '중개수수료',        dir: 'in'  },
    etc_in:   { name: '기타수입',          dir: 'in'  },
    repair:   { name: '수리비·인테리어',   dir: 'out' },
    interest: { name: '이자비용',          dir: 'out' },
    mgmt:     { name: '관리비·재산세',     dir: 'out' },
    etc_out:  { name: '기타경비',          dir: 'out' }
  };
  var CAT_KEYS = ['rent', 'sale', 'fee', 'etc_in', 'repair', 'interest', 'mgmt', 'etc_out'];

  /* ── 업종별 경비율(2025년 귀속 · 국세청 고시) ─────────────────────
     단순경비율/기준경비율은 업종코드별 고시값입니다. 화면에서 수정 가능. */
  var LEASE = {
    residential: { label: '주거용 건물 임대업', code: '701102', simple: 42.6, base: 20.2, vat: false },
    commercial:  { label: '상가·비주거 임대업', code: '701201', simple: 41.5, base: 19.9, vat: true  },
    land:        { label: '토지 임대업',        code: '701400', simple: 14.6, base: 3.7,  vat: false },
    none:        { label: '임대 없음(중개만)',  code: '',       simple: 0,    base: 0,    vat: false }
  };
  var BROKER = { label: '부동산 중개 및 대리업', code: '702001', simple: 78.2, base: 23.4, vat: true };

  /* ── 종합소득세 기본세율(소득세법 §55, 2026년 시행) ──────────────── */
  var BRACKET = [
    [14000000, 0.06, 0],           [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],     [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],   [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],  [Infinity, 0.45, 65940000]
  ];

  /* ── 자동 분류 사전 ─────────────────────────────────────────────── */
  var KW = [
    { c: 'rent',     w: ['월세', '임대료', '임대수입', '임대료입금', '렌트', '임대', '상가월세', '주차수입', '간주임대료'] },
    { c: 'sale',     w: ['매매대금', '매도대금', '매각', '양도대금', '매매잔금', '부동산매도', '처분대금'] },
    { c: 'fee',      w: ['중개수수료', '중개보수', '복비', '중개료', '수수료수입', '중개수입'] },
    { c: 'repair',   w: ['수리', '인테리어', '도배', '장판', '보일러', '교체', '공사', '수선', '에어컨', '설비',
                         '타일', '방수', '철거', '페인트', '싱크', '창호', '전기공사', '누수', '입주청소', '시트', '샷시'] },
    { c: 'interest',  w: ['대출이자', '이자비용', '이자', '금융비용', '원리금', '대출상환'] },
    { c: 'mgmt',     w: ['관리비', '재산세', '종합부동산세', '종부세', '보험료', '보험', '공과금', '전기요금', '수도요금',
                         '가스요금', '도시가스', '통신비', '인터넷', '청소비', '경비용역', '소방', '상하수도', '위탁관리'] },
    { c: 'etc_out',  w: ['세무', '기장', '장부', '광고', '홍보', '전단', '현수막', '간판', '사무용품', '차량', '유류',
                         '주유', '통행료', '택시', '교통비', '접대', '식대', '회의', '택배', '우편', '임차료', '급여',
                         '인건비', '4대보험', '노무', '법무', '변호사', '등기', '카드수수료', '이체수수료', '출금수수료',
                         '연체료', '과태료', '소모품', '복사', '문구', '협회비', '교육', '연수'] }
  ];
  var IN_W = ['입금', '받음', '수입', '매출', '매출입금', 'cms입금', '자동이체입금', '수납'];
  var OUT_W = ['출금', '승인', '결제', '지출', '납부', '청구', '이체출금', '자동이체출금', '감액', '취소'];

  /* ── 상태 ───────────────────────────────────────────────────────── */
  function defState() {
    return {
      v: 1,
      year: YEAR_NOW,
      biz: { name: '', no: '', ceo: '', kind: '' },
      txns: [],
      tax: {
        lease: 'residential', broker: true, method: 'auto', houses: '2', reg: false,
        other: 0, dependents: 1, pension: 0, extra: 0, credit: 70000, mainExp: 0,
        simpleRate: null, baseRate: null
      },
      vat: { taxableRent: null, purchase: 0, included: true, simple: false, buya: 30 },
      acq: { kind: 'house', price: 0, houses: '1', adjust: false, over85: false },
      cap: { kind: 'house', sell: 0, buy: 0, cost: 0, from: '', to: '', live: 0,
             one: true, houses: '1', adjust: false, heavy: true },
      savedAt: 0
    };
  }
  var S = load();

  function load() {
    var d = defState();
    try {
      var raw = global.localStorage && global.localStorage.getItem(KEY);
      if (!raw) return d;
      var j = JSON.parse(raw) || {};
      d.year = Number(j.year) || d.year;
      if (j.biz) for (var k in d.biz) if (j.biz[k] != null) d.biz[k] = String(j.biz[k]);
      if (Array.isArray(j.txns)) d.txns = j.txns.filter(function (t) { return t && t.date && CATS[t.cat]; })
        .map(function (t) { return { id: String(t.id || uid()), date: String(t.date).slice(0, 10), cat: t.cat, amt: Math.abs(Number(t.amt) || 0), memo: String(t.memo || '') }; });
      if (j.tax) for (var a in d.tax) if (j.tax[a] != null) d.tax[a] = j.tax[a];
      if (j.vat) for (var b in d.vat) if (j.vat[b] != null) d.vat[b] = j.vat[b];
      if (j.acq) for (var c in d.acq) if (j.acq[c] != null) d.acq[c] = j.acq[c];
      if (j.cap) for (var e in d.cap) if (j.cap[e] != null) d.cap[e] = j.cap[e];
      d.savedAt = Number(j.savedAt) || 0;
    } catch (err) { /* 저장값이 깨졌으면 기본값 */ }
    return d;
  }
  function save() {
    S.savedAt = Date.now();
    try { global.localStorage && global.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가(사생활 보호 모드) */ }
    paintStat();
  }
  function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ── 도우미 ─────────────────────────────────────────────────────── */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function n(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[^\d.\-]/g, '');
    var x = parseFloat(s);
    return isFinite(x) ? x : 0;
  }
  function fmt(x) {
    x = Math.round(n(x));
    var neg = x < 0; x = Math.abs(x);
    return (neg ? '-' : '') + String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(x) { return fmt(x) + '원'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function auth() { try { return global.LLANO_AUTH || null; } catch (e) { return null; } }
  function member() {
    var A = auth();
    try { return !!(A && A.isAuthorized && A.isAuthorized()); } catch (e) { return false; }
  }
  function toast(msg, bad) {
    var A = auth();
    if (A && A.toast) { try { A.toast(msg, !!bad); return; } catch (e) { /* 기본 */ } }
    var d = document.getElementById('tbToast');
    if (!d) { d = document.createElement('div'); d.id = 'tbToast'; document.body.appendChild(d); }
    d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9600;background:' +
      (bad ? '#B91C1C' : '#047857') + ';color:#fff;padding:12px 18px;border-radius:12px;font-size:13.5px;font-weight:800;box-shadow:0 18px 40px -20px rgba(0,0,0,.6)';
    clearTimeout(d.__t); d.__t = setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2800);
  }
  function logoSvg() {
    var el = document.querySelector('#publicTopbar .brand .ll-logo') || document.querySelector('.ll-logo');
    if (!el) return '';
    var s = el.outerHTML || '';
    return s.replace(/class="[^"]*"/, 'class="ll-logo"').replace(/width="[\d.]+"/, '').replace(/height="[\d.]+"/, '');
  }

  /* ── 장부 집계 ──────────────────────────────────────────────────── */
  function yearTxns() {
    var y = String(S.year);
    return S.txns.filter(function (t) { return String(t.date).slice(0, 4) === y; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function biz() {
    var rows = yearTxns(), b = { rent: 0, sale: 0, fee: 0, etc_in: 0, repair: 0, interest: 0, mgmt: 0, etc_out: 0 };
    rows.forEach(function (t) { b[t.cat] = (b[t.cat] || 0) + Math.abs(Number(t.amt) || 0); });
    b.rev = b.rent + b.fee + b.etc_in;                 // 사업 수입(매각수입 제외)
    b.exp = b.repair + b.interest + b.mgmt + b.etc_out; // 실제 필요경비
    b.biz = Math.max(0, b.rev - b.exp);
    b.net = b.rev - b.exp;
    return b;
  }

  /* ── 세액 계산 ──────────────────────────────────────────────────── */
  function incomeTaxOf(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < BRACKET.length; i++) {
      if (taxBase <= BRACKET[i][0]) return Math.max(0, Math.round(taxBase * BRACKET[i][1] - BRACKET[i][2]));
    }
    return 0;
  }
  function floor1000(x) { return x > 0 ? Math.floor(x / 1000) * 1000 : 0; }

  function taxInputs() {
    var b = biz(), L = LEASE[S.tax.lease] || LEASE.none;
    var sRate = S.tax.simpleRate == null ? L.simple : n(S.tax.simpleRate);
    var bRate = S.tax.baseRate == null ? L.base : n(S.tax.baseRate);
    var brk = !!S.tax.broker;
    var leaseRev = b.rent + b.etc_in;
    var feeRev = b.fee;
    var simpleExp = leaseRev * sRate / 100 + (brk ? feeRev * BROKER.simple / 100 : 0);
    var baseExp = n(S.tax.mainExp) + leaseRev * bRate / 100 + (brk ? feeRev * BROKER.base / 100 : 0);
    if (baseExp > simpleExp) baseExp = simpleExp;      // 기준경비율 경비는 단순경비율 상당액을 넘을 수 없습니다
    var deduct = Math.max(0, n(S.tax.dependents) * 1500000) + n(S.tax.pension) + n(S.tax.extra);
    return {
      b: b, L: L, brk: brk, leaseRev: leaseRev, feeRev: feeRev,
      actual: b.exp, simple: Math.round(simpleExp), base: Math.round(baseExp),
      deduct: deduct, sRate: sRate, bRate: bRate
    };
  }
  function methodSet() {
    var t = taxInputs();
    var m = {
      book:   { key: 'book',   label: '간편장부(실제 경비)', exp: t.actual, sub: '실제로 쓴 경비를 증빙과 함께 인정' },
      simple: { key: 'simple', label: '단순경비율',         exp: t.simple, sub: '수입 × ' + t.sRate + '% (업종 고시)' },
      base:   { key: 'base',   label: '기준경비율',         exp: t.base,   sub: '주요경비 + 수입 × ' + t.bRate + '%' }
    };
    ['book', 'simple', 'base'].forEach(function (k) {
      var inc = Math.max(0, t.b.rev - m[k].exp);
      var total = Math.max(0, inc + n(S.tax.other));
      var tbase = floor1000(Math.max(0, total - t.deduct));
      var calc = incomeTaxOf(tbase);
      var credit = Math.min(calc, Math.max(0, n(S.tax.credit)));
      var decided = Math.max(0, calc - credit);
      var local = Math.floor(decided / 10);
      m[k].income = inc; m[k].total = total; m[k].tbase = tbase;
      m[k].calc = calc; m[k].credit = credit; m[k].decided = decided; m[k].local = local;
      m[k].sum = decided + local;
    });
    var pick = S.tax.method;
    if (pick === 'auto') {
      pick = 'book';
      if (m.simple.sum < m[pick].sum) pick = 'simple';
      if (m.base.sum < m[pick].sum) pick = 'base';
    }
    return { t: t, m: m, key: pick, chosen: m[pick] };
  }

  function separateTax() {
    var t = taxInputs(), b = t.b;
    if (S.tax.lease !== 'residential') return null;
    var rentIn = b.rent;
    if (rentIn <= 0) return null;
    var reg = !!S.tax.reg;
    var rate = reg ? 60 : 50, ded = reg ? 4000000 : 2000000;
    if (n(S.tax.other) > 20000000) ded = 0;           // 다른 종합소득금액 2천만원 초과 시 공제 없음
    var tb = Math.max(0, rentIn - rentIn * rate / 100 - ded);
    var tax = Math.floor(tb * 0.14);
    var local = Math.floor(tax / 10);
    return {
      rentIn: rentIn, rate: rate, ded: ded, tb: tb, tax: tax, local: local, sum: tax + local,
      eligible: rentIn <= 20000000,
      oneHouse: S.tax.houses === '1'
    };
  }

  function vatCalc() {
    var b = biz(), L = LEASE[S.tax.lease] || LEASE.none;
    var taxableRent = S.vat.taxableRent == null ? (L.vat ? b.rent : 0) : n(S.vat.taxableRent);
    var exemptRent = Math.max(0, b.rent - taxableRent);
    var taxable = taxableRent + b.fee + b.etc_in;
    var supply = S.vat.included ? Math.round(taxable / 1.1) : Math.round(taxable);
    var out = Math.round(supply * 0.1);
    var inn = Math.max(0, n(S.vat.purchase));
    var simplePay = Math.round(supply * n(S.vat.buya) / 100 * 0.1);
    var pay = S.vat.simple ? simplePay : out - inn;
    return {
      taxableRent: taxableRent, exemptRent: exemptRent, taxable: taxable, supply: supply,
      out: out, inn: inn, simplePay: simplePay, pay: pay, excl: inn - out,
      liable: (L.vat || b.fee > 0 || b.etc_in > 0 || taxableRent > 0)
    };
  }

  function acqCalc() {
    var p = Math.max(0, n(S.acq.price)), kind = S.acq.kind, houses = S.acq.houses, adj = !!S.acq.adjust;
    var rate, edu, farm, base = p, label = '';
    if (kind === 'house') {
      var basic = p <= 600000000 ? 0.01 : (p <= 900000000 ? Math.round(((p / 100000000) * 2 / 3 - 3) / 100 * 1e5) / 1e5 : 0.03);
      if (houses === '1') { rate = basic; label = '1주택(일시적 2주택 포함) 기본세율'; }
      else if (houses === '2') { rate = adj ? 0.08 : basic; label = adj ? '조정대상지역 2주택 중과' : '비조정지역 2주택 기본세율'; }
      else if (houses === '3') { rate = adj ? 0.12 : 0.08; label = adj ? '조정대상지역 3주택 이상 중과' : '비조정지역 3주택 중과'; }
      else { rate = 0.12; label = '4주택 이상(조정지역 밖) 중과'; }
      var heavy = rate >= 0.08;
      edu = heavy ? Math.round(p * 0.004) : Math.round(p * rate * 0.1);
      farm = S.acq.over85 ? Math.round(p * (heavy ? 0.006 : 0.002)) : 0;
    } else if (kind === 'commercial') {
      rate = 0.04; label = '상가·오피스텔(비주거) 4%';
      edu = Math.round(p * 0.004); farm = Math.round(p * 0.002);
    } else {
      rate = 0.04; label = '토지 4%';
      edu = Math.round(p * 0.004); farm = Math.round(p * 0.002);
    }
    var tax = Math.round(p * rate);
    return { p: p, rate: rate, label: label, tax: tax, edu: edu, farm: farm, sum: tax + edu + farm, base: base };
  }

  function monthsBetween(a, b) {
    if (!a || !b) return 0;
    var d1 = new Date(a), d2 = new Date(b);
    if (isNaN(d1) || isNaN(d2) || d2 <= d1) return 0;
    return (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth()) - (d2.getDate() < d1.getDate() ? 1 : 0);
  }

  function capCalc() {
    var c = S.cap;
    var sell = Math.max(0, n(c.sell)), buy = Math.max(0, n(c.buy)), cost = Math.max(0, n(c.cost));
    var months = monthsBetween(c.from, c.to);
    var years = months / 12;
    if (!months) years = n(c.live) > 0 ? n(c.live) : 0;
    var gain = Math.max(0, sell - buy - cost);
    var isHouse = c.kind === 'house';
    var heavy = isHouse && S.tax.houses !== '1' && !!c.adjust && !!c.heavy;
    var oneHouse = isHouse && !!c.one;

    /* 1세대1주택 비과세(보유 2년 이상 + 조정대상지역 취득 시 거주 2년) */
    var exempt = oneHouse && months >= 24 && sell <= 1200000000 && !(c.adjust && n(c.live) < 2);
    /* 고가주택(12억 초과) 안분 */
    var ratio = (oneHouse && sell > 1200000000) ? (sell - 1200000000) / sell : 1;
    var taxedGain = gain * ratio;

    /* 장기보유특별공제 */
    var holdPct = 0, livePct = 0, ltb = 0, ltbLabel = '';
    if (heavy) {
      ltbLabel = '다주택 중과 — 장기보유특별공제 배제';
    } else if (oneHouse) {
      holdPct = Math.min(40, Math.floor(years) * 4);
      livePct = Math.min(40, Math.floor(n(c.live)) * 4);
      ltb = Math.round(taxedGain * (holdPct + livePct) / 100);
      ltbLabel = '1세대1주택 보유 연4%(' + holdPct + '%) + 거주 연4%(' + livePct + '%)';
      if (n(c.live) < 2) ltbLabel += ' · 거주 2년 미만이면 공제 배제(요건 확인)';
    } else {
      holdPct = years >= 3 ? Math.min(30, Math.floor(years) * 2) : 0;
      ltb = Math.round(taxedGain * holdPct / 100);
      ltbLabel = '일반 부동산 보유 연2%(' + holdPct + '%, 최대 30%)';
    }
    var income = Math.max(0, taxedGain - ltb);
    var tbase = floor1000(Math.max(0, income - 2500000));

    /* 세율 */
    var rate = 0, add = 0, rateLabel = '';
    if (months > 0 && months < 12) {
      rate = isHouse ? 0.70 : 0.50; rateLabel = '보유 1년 미만 ' + (rate * 100) + '%';
    } else if (months >= 12 && months < 24) {
      rate = isHouse ? 0.60 : 0.40; rateLabel = '보유 1~2년 ' + (rate * 100) + '%';
    } else {
      for (var i = 0; i < BRACKET.length; i++) {
        if (tbase <= BRACKET[i][0]) { rate = BRACKET[i][1]; add = BRACKET[i][2]; break; }
      }
      rateLabel = '기본세율 ' + (rate * 100) + '%';
      if (heavy) {
        var extra = S.tax.houses === '2' ? 0.20 : 0.30;
        rate += extra;
        rateLabel = '중과 기본세율 + ' + (extra * 100) + '%p = ' + Math.round(rate * 100) + '%';
      }
    }
    var tax = Math.max(0, Math.round(tbase * rate - (months >= 24 ? add : 0)));
    var local = Math.floor(tax / 10);
    return {
      gain: gain, years: years, months: months, exempt: exempt, ratio: ratio, taxedGain: taxedGain,
      ltb: ltb, ltbLabel: ltbLabel, holdPct: holdPct, livePct: livePct, income: income,
      tbase: tbase, rate: rate, rateLabel: rateLabel, tax: tax, local: local, sum: tax + local,
      heavy: heavy, oneHouse: oneHouse
    };
  }

  /* ================================================================
     화면
     ================================================================ */
  var mounted = false;
  var PREVIEW = [];

  function mount() {
    var host = document.getElementById('taxBookHost');
    if (!host || mounted) return;
    mounted = true;
    host.innerHTML = skeleton();
    fillCatSelects();
    setDefaults();
    bind();
    renderAll();
  }

  function skeleton() {
    return '' +
      '<div class="tbx">' +
        '<div class="tbx-head">' +
          '<span class="tbx-eyebrow">📒 세금 자동 기장 · 부동산 · 임대 · 중개사</span>' +
          '<h2 class="tbx-h">통장·카드 내역을 붙여넣으면 <b>장부와 세금</b>이 한 번에 정리됩니다</h2>' +
          '<p class="tbx-sub">임대수입 · 중개수수료 · 수리비 · 이자 · 관리비를 자동으로 분류해 월별 장부를 만들고, ' +
            '종합소득세·부가가치세·취득세·양도소득세를 입력하는 즉시 모의 산출합니다.</p>' +
          '<div class="tbx-warn">※ 실제 신고 전 세무사 최종 확인용 모의 산출이며 홈택스 직접 연동이 아닙니다. ' +
            '세율·경비율은 2025년 귀속(2026년 신고) 기준을 기본값으로 넣었고, 화면에서 직접 바꿀 수 있습니다.</div>' +
        '</div>' +

        '<div class="tbx-kpi" id="tbKpi"></div>' +

        '<div class="tbx-2col">' +
          /* ── 1. 입력 ── */
          '<section class="tbx-card">' +
            '<div class="tbx-card-h"><b>1. 거래 입력</b><span>한 건씩 넣거나, 여러 줄을 그대로 붙여넣으세요</span></div>' +
            '<div class="tbx-quick">' +
              '<label><span>날짜</span><input type="date" id="tbDate"></label>' +
              '<label><span>구분</span><select id="tbCat"></select></label>' +
              '<label><span>금액(원)</span><input type="text" id="tbAmt" inputmode="numeric" placeholder="1,200,000"></label>' +
              '<label class="tbx-wide"><span>메모</span><input type="text" id="tbMemo" placeholder="예: A동 201호 12월 월세"></label>' +
              '<button type="button" class="tbx-btn primary" id="tbAdd" style="align-self:end">＋ 장부에 추가</button>' +
            '</div>' +
            '<div class="tbx-paste">' +
              '<label class="tbx-lb">엑셀 · CSV · 카드/통장 내역 붙여넣기 <span>여러 줄 OK · 탭/쉼표 자동 인식 · 수입/경비 자동 분류</span></label>' +
              '<textarea id="tbPaste" placeholder="2026-12-01&#9;임대료&#9;A동 201호&#9;1,200,000&#10;2026-12-03&#9;수리비&#9;보일러 교체&#9;380,000&#10;2026-12-05&#9;중개수수료&#9;OO아파트 매매&#9;2,400,000&#10;2026-12-10&#9;재산세&#9;2기분&#9;182,000"></textarea>' +
              '<div class="tbx-row">' +
                '<button type="button" class="tbx-btn primary" id="tbParse">붙여넣기 분석 →</button>' +
                '<button type="button" class="tbx-btn" id="tbSample">예시 6건 채우기</button>' +
                '<span class="tbx-hint" id="tbHint"></span>' +
              '</div>' +
            '</div>' +
            '<div id="tbPreview"></div>' +
          '</section>' +

          /* ── 2. 장부 ── */
          '<section class="tbx-card">' +
            '<div class="tbx-card-h"><b>2. 자동 장부</b><span id="tbYearWrap"></span></div>' +
            '<div id="tbMonthly"></div>' +
            '<div id="tbCatSum" style="margin-top:12px"></div>' +
            '<div id="tbRows" style="margin-top:12px"></div>' +
          '</section>' +
        '</div>' +

        /* ── 3. 세액 모의 ── */
        '<section class="tbx-card">' +
          '<div class="tbx-card-h"><b>3. 세액 자동 모의 산출</b><span>장부 숫자가 바뀌면 바로 다시 계산됩니다</span></div>' +
          '<div class="tbx-cfg" id="tbCfg">' + cfgHtml() + '</div>' +
          '<div class="tbx-res" id="tbTaxOut"></div>' +
        '</section>' +

        '<div class="tbx-2col">' +
          '<section class="tbx-card">' +
            '<div class="tbx-card-h"><b>4. 부가가치세</b><span>임대 · 중개 사업자</span></div>' +
            '<div id="tbVatCfg"></div><div id="tbVatOut"></div>' +
          '</section>' +
          '<section class="tbx-card">' +
            '<div class="tbx-card-h"><b>5. 취득세</b><span>매수할 때 한 번</span></div>' +
            '<div id="tbAcqCfg"></div><div id="tbAcqOut"></div>' +
          '</section>' +
        '</div>' +

        '<section class="tbx-card">' +
          '<div class="tbx-card-h"><b>6. 양도소득세</b><span>보유기간 · 1세대1주택 · 다주택 중과 참고</span></div>' +
          '<div id="tbCapCfg"></div><div id="tbCapOut"></div>' +
        '</section>' +

        '<section class="tbx-card">' +
          '<div class="tbx-card-h"><b>7. 장부 저장 · 내보내기</b><span>세무사 전달용</span></div>' +
          '<div class="tbx-mini">' +
            '<label class="tbx-f"><span>상호</span><input type="text" id="tbBizName" placeholder="예: 라노공인중개사사무소"></label>' +
            '<label class="tbx-f"><span>사업자등록번호</span><input type="text" id="tbBizNo" placeholder="000-00-00000"></label>' +
            '<label class="tbx-f"><span>대표자</span><input type="text" id="tbBizCeo" placeholder="임동호"></label>' +
            '<label class="tbx-f"><span>업태 · 종목</span><input type="text" id="tbBizKind" placeholder="부동산업 · 부동산 중개"></label>' +
          '</div>' +
          '<div class="tbx-row" style="margin-top:12px">' +
            '<button type="button" class="tbx-btn primary" id="tbCsv">📥 엑셀(CSV) 다운로드</button>' +
            '<button type="button" class="tbx-btn primary" id="tbPdf">🖨️ A4 인쇄 · PDF</button>' +
            '<button type="button" class="tbx-btn" id="tbWipe">장부 비우기</button>' +
            '<span class="tbx-stat" id="tbStat"></span>' +
          '</div>' +
          '<p class="tbx-note">※ 엑셀·PDF 내보내기와 정밀 리포트는 <b>정회원</b> 전용입니다. 입력·장부·간이 추정은 누구나 그대로 쓰실 수 있습니다.</p>' +
        '</section>' +
      '</div>';
  }

  /* ── 세액 설정 UI ───────────────────────────────────────────────── */
  function cfgHtml() {
    return '' +
      '<label class="tbx-f"><span>임대 업종(경비율)</span><select id="tbLease">' +
        ['residential', 'commercial', 'land', 'none'].map(function (k) {
          return '<option value="' + k + '">' + LEASE[k].label + (LEASE[k].code ? ' · ' + LEASE[k].code : '') + '</option>';
        }).join('') + '</select></label>' +
      '<label class="tbx-f"><span>신고 방식</span><select id="tbMethod">' +
        '<option value="auto">자동 추천(유리한 방법)</option>' +
        '<option value="book">간편장부(실제 경비)</option>' +
        '<option value="simple">단순경비율</option>' +
        '<option value="base">기준경비율</option></select></label>' +
      '<label class="tbx-f"><span>부부합산 보유 주택 수</span><select id="tbHouses">' +
        '<option value="1">1주택</option><option value="2">2주택</option><option value="3">3주택 이상</option></select></label>' +
      '<label class="tbx-f"><span>다른 종합소득금액(근로 등)</span><input type="text" id="tbOther" inputmode="numeric" placeholder="0"></label>' +
      '<label class="tbx-f"><span>부양가족 수(본인 포함)</span><input type="number" id="tbDep" min="1" max="10" step="1"></label>' +
      '<label class="tbx-f"><span>국민연금 · 기타 소득공제</span><input type="text" id="tbPension" inputmode="numeric" placeholder="0"></label>' +
      '<label class="tbx-f"><span>기준경비율 주요경비(증빙)</span><input type="text" id="tbMain" inputmode="numeric" placeholder="임차료·인건비 등"></label>' +
      '<label class="tbx-f"><span>단순경비율 직접 입력(%)</span><input type="text" id="tbSRate" inputmode="decimal" placeholder="업종 고시값 사용"></label>' +
      '<div class="tbx-f chk"><label><input type="checkbox" id="tbBroker"> 부동산 중개업 겸업(702001)</label></div>' +
      '<div class="tbx-f chk"><label><input type="checkbox" id="tbReg"> 등록임대주택(분리과세 60%·400만)</label></div>' +
      '<p class="tbx-lease-note" id="tbLeaseNote"></p>';
  }

  function vatCfgHtml() {
    return '' +
      '<div class="tbx-mini">' +
        '<label class="tbx-f"><span>과세 임대수입(상가 등) <small>부가세 포함</small></span><input type="text" id="tbVatRent" inputmode="numeric" placeholder="0"></label>' +
        '<label class="tbx-f"><span>매입세액(세금계산서·카드)</span><input type="text" id="tbVatIn" inputmode="numeric" placeholder="0"></label>' +
        '<label class="tbx-f"><span>간이과세 부가율(%)</span><input type="text" id="tbBuya" inputmode="decimal" placeholder="30"></label>' +
        '<div class="tbx-f chk" style="justify-content:flex-end;display:flex;gap:10px;flex-wrap:wrap">' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbVatInc"> 금액에 부가세 포함</label>' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbVatSimple"> 간이과세</label>' +
        '</div>' +
      '</div>' +
      '<div class="tbx-row" style="margin-top:8px"><button type="button" class="tbx-btn sm" id="tbVatEst">매입세액 자동 추정</button></div>';
  }

  function acqCfgHtml() {
    return '' +
      '<div class="tbx-mini">' +
        '<label class="tbx-f"><span>물건 종류</span><select id="tbAcqKind">' +
          '<option value="house">주택</option><option value="commercial">상가·오피스텔(비주거)</option><option value="land">토지</option></select></label>' +
        '<label class="tbx-f"><span>취득가액(원)</span><input type="text" id="tbAcqPrice" inputmode="numeric" placeholder="700,000,000"></label>' +
        '<label class="tbx-f"><span>취득 후 주택 수</span><select id="tbAcqHouses">' +
          '<option value="1">1주택(일시적 2주택)</option><option value="2">2주택</option><option value="3">3주택</option><option value="4">4주택 이상</option></select></label>' +
        '<div class="tbx-f chk" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbAcqAdj"> 조정대상지역</label>' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbAcq85"> 85㎡ 초과</label>' +
        '</div>' +
      '</div>';
  }

  function capCfgHtml() {
    return '' +
      '<div class="tbx-mini" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
        '<label class="tbx-f"><span>물건 종류</span><select id="tbCapKind">' +
          '<option value="house">주택</option><option value="etc">상가·토지</option></select></label>' +
        '<label class="tbx-f"><span>취득일</span><input type="date" id="tbCapFrom"></label>' +
        '<label class="tbx-f"><span>양도일</span><input type="date" id="tbCapTo"></label>' +
        '<label class="tbx-f"><span>거주기간(년)</span><input type="number" id="tbCapLive" min="0" max="40" step="1"></label>' +
        '<label class="tbx-f"><span>양도가액(원)</span><input type="text" id="tbCapSell" inputmode="numeric" placeholder="1,500,000,000"></label>' +
        '<label class="tbx-f"><span>취득가액(원)</span><input type="text" id="tbCapBuy" inputmode="numeric" placeholder="900,000,000"></label>' +
        '<label class="tbx-f"><span>필요경비(자본적지출·양도비)</span><input type="text" id="tbCapCost" inputmode="numeric" placeholder="30,000,000"></label>' +
        '<label class="tbx-f"><span>양도 시 주택 수</span><select id="tbCapHouses">' +
          '<option value="1">1주택</option><option value="2">2주택</option><option value="3">3주택 이상</option></select></label>' +
        '<div class="tbx-f chk" style="grid-column:span 2;display:flex;gap:10px;flex-wrap:wrap">' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbCapOne"> 1세대 1주택</label>' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbCapAdj"> 조정대상지역</label>' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#1E293B;background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px"><input type="checkbox" id="tbCapHeavy"> 다주택 중과 적용</label>' +
        '</div>' +
      '</div>';
  }

  /* ── 채우기 ─────────────────────────────────────────────────────── */
  function fillCatSelects() {
    var sel = document.getElementById('tbCat');
    if (!sel) return;
    sel.innerHTML = CAT_KEYS.map(function (k) {
      return '<option value="' + k + '">' + CATS[k].name + ' (' + (CATS[k].dir === 'in' ? '수입' : '경비') + ')</option>';
    }).join('');
  }

  function setDefaults() {
    var d = document.getElementById('tbDate');
    if (d) d.value = new Date().toISOString().slice(0, 10);
    $('#tbLease').value = S.tax.lease;
    $('#tbMethod').value = S.tax.method;
    $('#tbHouses').value = S.tax.houses;
    $('#tbOther').value = S.tax.other ? fmt(S.tax.other) : '';
    $('#tbDep').value = S.tax.dependents;
    $('#tbPension').value = S.tax.pension ? fmt(S.tax.pension) : '';
    $('#tbMain').value = S.tax.mainExp ? fmt(S.tax.mainExp) : '';
    $('#tbSRate').value = S.tax.simpleRate == null ? '' : S.tax.simpleRate;
    $('#tbBroker').checked = !!S.tax.broker;
    $('#tbReg').checked = !!S.tax.reg;

    $('#tbVatCfg').innerHTML = vatCfgHtml();
    $('#tbAcqCfg').innerHTML = acqCfgHtml();
    $('#tbCapCfg').innerHTML = capCfgHtml();
    $('#tbVatRent').value = S.vat.taxableRent == null ? '' : fmt(S.vat.taxableRent);
    $('#tbVatIn').value = S.vat.purchase ? fmt(S.vat.purchase) : '';
    $('#tbBuya').value = S.vat.buya;
    $('#tbVatInc').checked = !!S.vat.included;
    $('#tbVatSimple').checked = !!S.vat.simple;

    $('#tbAcqKind').value = S.acq.kind; $('#tbAcqPrice').value = S.acq.price ? fmt(S.acq.price) : '';
    $('#tbAcqHouses').value = S.acq.houses; $('#tbAcqAdj').checked = !!S.acq.adjust; $('#tbAcq85').checked = !!S.acq.over85;

    $('#tbCapKind').value = S.cap.kind; $('#tbCapSell').value = S.cap.sell ? fmt(S.cap.sell) : '';
    $('#tbCapBuy').value = S.cap.buy ? fmt(S.cap.buy) : ''; $('#tbCapCost').value = S.cap.cost ? fmt(S.cap.cost) : '';
    $('#tbCapFrom').value = S.cap.from || ''; $('#tbCapTo').value = S.cap.to || '';
    $('#tbCapLive').value = S.cap.live || 0; $('#tbCapOne').checked = !!S.cap.one;
    $('#tbCapAdj').checked = !!S.cap.adjust; $('#tbCapHeavy').checked = !!S.cap.heavy;
    $('#tbCapHouses').value = S.cap.houses;

    $('#tbBizName').value = S.biz.name; $('#tbBizNo').value = S.biz.no;
    $('#tbBizCeo').value = S.biz.ceo; $('#tbBizKind').value = S.biz.kind;
  }

  /* ── 이벤트 ─────────────────────────────────────────────────────── */
  function bind() {
    var host = document.getElementById('taxBookHost');

    /* 입력 */
    $('#tbAdd').onclick = addManual;
    $('#tbAmt').addEventListener('keydown', function (e) { if (e.key === 'Enter') addManual(); });
    $('#tbMemo').addEventListener('keydown', function (e) { if (e.key === 'Enter') addManual(); });
    $('#tbAmt').addEventListener('blur', function () { var v = n(this.value); this.value = v ? fmt(v) : ''; });
    $('#tbParse').onclick = doParse;
    $('#tbSample').onclick = fillSample;

    /* 세액 설정 */
    var cfg = document.getElementById('tbCfg');
    cfg.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.id) return;
      switch (t.id) {
        case 'tbLease': S.tax.lease = t.value; S.tax.simpleRate = null; S.tax.baseRate = null; S.vat.taxableRent = null; $('#tbSRate').value = ''; $('#tbVatRent').value = ''; break;
        case 'tbMethod': S.tax.method = t.value; break;
        case 'tbHouses': S.tax.houses = t.value; break;
        case 'tbOther': S.tax.other = n(t.value); break;
        case 'tbDep': S.tax.dependents = Math.max(1, Math.min(10, n(t.value) || 1)); break;
        case 'tbPension': S.tax.pension = n(t.value); break;
        case 'tbMain': S.tax.mainExp = n(t.value); break;
        case 'tbSRate': S.tax.simpleRate = t.value === '' ? null : n(t.value); break;
        case 'tbBroker': S.tax.broker = !!t.checked; break;
        case 'tbReg': S.tax.reg = !!t.checked; break;
      }
      save(); renderTax(); renderVat();
    });
    cfg.addEventListener('blur', function (e) {
      var t = e.target;
      if (t && /tbOther|tbPension|tbMain/.test(t.id)) { var v = n(t.value); t.value = v ? fmt(v) : ''; }
    }, true);

    /* 부가세 */
    var vat = document.getElementById('tbVatCfg');
    vat.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.id) return;
      if (t.id === 'tbVatRent') S.vat.taxableRent = n(t.value);
      if (t.id === 'tbVatIn') S.vat.purchase = n(t.value);
      if (t.id === 'tbBuya') S.vat.buya = n(t.value);
      if (t.id === 'tbVatInc') S.vat.included = !!t.checked;
      if (t.id === 'tbVatSimple') S.vat.simple = !!t.checked;
      save(); renderVat();
    });
    vat.addEventListener('blur', function (e) {
      var t = e.target;
      if (t && /tbVatRent|tbVatIn/.test(t.id)) { var v = n(t.value); t.value = v ? fmt(v) : ''; }
    }, true);
    var estBtn = document.getElementById('tbVatEst');
    if (estBtn) estBtn.onclick = function () {
      var b = biz();
      var est = Math.round((b.repair + b.mgmt + b.etc_out) / 11);
      S.vat.purchase = est; $('#tbVatIn').value = fmt(est); save(); renderVat();
      toast('과세 매입 경비의 1/11로 매입세액을 채웠습니다 (' + won(est) + ')');
    };

    /* 취득세 */
    var acq = document.getElementById('tbAcqCfg');
    acq.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.id) return;
      if (t.id === 'tbAcqKind') S.acq.kind = t.value;
      if (t.id === 'tbAcqPrice') S.acq.price = n(t.value);
      if (t.id === 'tbAcqHouses') S.acq.houses = t.value;
      if (t.id === 'tbAcqAdj') S.acq.adjust = !!t.checked;
      if (t.id === 'tbAcq85') S.acq.over85 = !!t.checked;
      save(); renderAcq();
    });
    acq.addEventListener('blur', function (e) {
      if (e.target && e.target.id === 'tbAcqPrice') { var v = n(e.target.value); e.target.value = v ? fmt(v) : ''; }
    }, true);

    /* 양도세 */
    var cap = document.getElementById('tbCapCfg');
    cap.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.id) return;
      if (t.id === 'tbCapKind') S.cap.kind = t.value;
      if (t.id === 'tbCapFrom') S.cap.from = t.value;
      if (t.id === 'tbCapTo') S.cap.to = t.value;
      if (t.id === 'tbCapLive') S.cap.live = n(t.value);
      if (t.id === 'tbCapSell') S.cap.sell = n(t.value);
      if (t.id === 'tbCapBuy') S.cap.buy = n(t.value);
      if (t.id === 'tbCapCost') S.cap.cost = n(t.value);
      if (t.id === 'tbCapOne') S.cap.one = !!t.checked;
      if (t.id === 'tbCapAdj') S.cap.adjust = !!t.checked;
      if (t.id === 'tbCapHeavy') S.cap.heavy = !!t.checked;
      if (t.id === 'tbCapHouses') { S.cap.houses = t.value; S.tax.houses = t.value; }
      save(); renderCap(); renderTax();
    });
    cap.addEventListener('blur', function (e) {
      var t = e.target;
      if (t && /tbCapSell|tbCapBuy|tbCapCost/.test(t.id)) { var v = n(t.value); t.value = v ? fmt(v) : ''; }
    }, true);

    /* 사업자 정보 */
    ['tbBizName', 'tbBizNo', 'tbBizCeo', 'tbBizKind'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('input', function () {
        S.biz[{ tbBizName: 'name', tbBizNo: 'no', tbBizCeo: 'ceo', tbBizKind: 'kind' }[id]] = el.value;
        save();
      });
    });

    /* 내보내기 */
    document.getElementById('tbCsv').onclick = function () {
      if (!gate('엑셀(CSV) 장부 내보내기')) return;
      exportCsv();
    };
    document.getElementById('tbPdf').onclick = function () {
      if (!gate('A4 세무사 전달용 인쇄·PDF')) return;
      printReport();
    };
    document.getElementById('tbWipe').onclick = function () {
      if (!S.txns.length) { toast('비울 장부가 없습니다.'); return; }
      if (!global.confirm('이 브라우저에 저장된 장부 ' + S.txns.length + '건을 모두 지웁니다. 계속할까요?')) return;
      S.txns = []; save(); renderAll(); toast('장부를 비웠습니다.');
    };

    /* 월 이동(장부 표 안의 삭제 버튼) */
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-tbdel]') : null;
      if (!b) return;
      var id = b.getAttribute('data-tbdel');
      S.txns = S.txns.filter(function (t) { return t.id !== id; });
      save(); renderAll();
    });

    /* 연도 이동 */
    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'tbYearSel') {
        S.year = n(e.target.value) || YEAR_NOW; save(); renderAll();
      }
    });

    /* 회원 상태가 바뀌면 잠금 화면을 다시 그립니다 */
    document.addEventListener('llano:auth', function () { renderTax(); renderVat(); renderAcq(); renderCap(); paintStat(); });
    setInterval(function () { renderGateOnly(); }, 3000);
  }

  function gate(feature) {
    if (member()) return true;
    var A = auth();
    if (A && A.gate) { try { A.gate(feature); return false; } catch (e) { /* 아래 안내 */ } }
    toast('정회원 전용 기능입니다.', true);
    return false;
  }

  /* ── 거래 추가 ──────────────────────────────────────────────────── */
  function addManual() {
    var date = ($('#tbDate').value || new Date().toISOString().slice(0, 10)).slice(0, 10);
    var cat = $('#tbCat').value, amt = Math.abs(n($('#tbAmt').value)), memo = $('#tbMemo').value.trim();
    if (!amt) { toast('금액을 넣어 주세요.', true); $('#tbAmt').focus(); return; }
    S.txns.push({ id: uid(), date: date, cat: cat, amt: amt, memo: memo });
    $('#tbAmt').value = ''; $('#tbMemo').value = '';
    if (String(date).slice(0, 4) !== String(S.year)) S.year = Number(String(date).slice(0, 4));
    save(); renderAll();
    toast(CATS[cat].name + ' ' + won(amt) + ' 추가했습니다.');
  }

  function fillSample() {
    var y = S.year;
    var rows = [
      [y + '-01-05', 'rent', 1200000, 'A동 201호 1월 월세'],
      [y + '-02-05', 'rent', 1200000, 'A동 201호 2월 월세'],
      [y + '-03-11', 'repair', 380000, '보일러 교체'],
      [y + '-04-05', 'rent', 1200000, 'A동 201호 4월 월세'],
      [y + '-05-20', 'fee', 2400000, 'OO아파트 매매 중개수수료'],
      [y + '-06-10', 'mgmt', 182000, '재산세 1기분'],
      [y + '-07-05', 'rent', 1200000, 'A동 201호 7월 월세'],
      [y + '-08-14', 'interest', 420000, '임대사업자 대출이자'],
      [y + '-09-05', 'rent', 1200000, 'A동 201호 9월 월세'],
      [y + '-10-02', 'repair', 650000, '도배·장판'],
      [y + '-11-05', 'rent', 1200000, 'A동 201호 11월 월세'],
      [y + '-12-05', 'rent', 1200000, 'A동 201호 12월 월세']
    ];
    rows.forEach(function (r) {
      if (!S.txns.some(function (t) { return t.date === r[0] && t.cat === r[1] && t.amt === r[2]; }))
        S.txns.push({ id: uid(), date: r[0], cat: r[1], amt: r[2], memo: r[3] });
    });
    save(); renderAll(); toast('예시 12건을 장부에 넣었습니다. 숫자를 바꾸면 세액도 바로 바뀝니다.');
  }

  /* ── 붙여넣기 분석 ──────────────────────────────────────────────── */
  function doParse() {
    var txt = document.getElementById('tbPaste').value || '';
    var hint = document.getElementById('tbHint');
    var lines = txt.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) { hint.className = 'tbx-hint err'; hint.textContent = '붙여넣은 내용이 없습니다.'; return; }
    var head = null, parsed = [];
    lines.forEach(function (line, idx) {
      if (idx === 0 && isHeader(line)) { head = headerMap(line); return; }
      var p = parseLine(line, head);
      if (p) parsed.push(p);
    });
    PREVIEW = parsed;
    if (!parsed.length) {
      hint.className = 'tbx-hint err';
      hint.textContent = '금액을 찾지 못했습니다. "날짜  구분  금액  메모" 순서로 한 줄에 하나씩 넣어 주세요.';
      return;
    }
    hint.className = 'tbx-hint';
    hint.textContent = parsed.length + '줄을 읽었습니다 · 자동 분류 결과를 확인하고 아래에서 장부에 넣으세요.';
    renderPreview();
  }

  function isHeader(line) {
    var hits = ['날짜', '일자', '거래일', '적요', '내용', '금액', '입금', '출금', '메모', '구분', '거래내용', '사용처'];
    var c = 0; hits.forEach(function (h) { if (line.indexOf(h) >= 0) c++; });
    return c >= 2;
  }
  function headerMap(line) {
    var cols = splitRow(line), map = {};
    cols.forEach(function (c, i) {
      var v = c.replace(/\s/g, '');
      if (/날짜|일자|거래일/.test(v)) map.date = i;
      else if (/금액|거래금액|사용금액|승인금액/.test(v)) map.amt = i;
      else if (/입금/.test(v)) map.inAmt = i;
      else if (/출금|지출/.test(v)) map.outAmt = i;
      else if (/구분|분류|항목/.test(v)) map.cat = i;
      else if (/적요|내용|메모|거래내용|사용처|가맹점/.test(v)) map.memo = i;
    });
    return map;
  }
  /* 콤마·탭 구분 CSV 와 "1,200,000" 같은 천단위 콤마를 구분합니다. */
  function splitRow(line) {
    if (line.indexOf('\t') >= 0) return line.split('\t').map(function (t) { return t.trim(); });
    if (line.indexOf(',') < 0) return [line];
    var parts = [], cur = '';
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (ch === ',') {
        var prev = line.charAt(i - 1), nxt = line.slice(i + 1, i + 4), after = line.charAt(i + 4);
        var thousand = /\d/.test(prev) && /^\d{3}$/.test(nxt) && !/\d/.test(after);
        if (thousand) { cur += ch; continue; }
        parts.push(cur.trim()); cur = ''; continue;
      }
      cur += ch;
    }
    parts.push(cur.trim());
    return parts.length > 1 ? parts : [line];
  }

  var DATE_PATTERNS = [
    /(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})/,
    /(\d{4})(\d{2})(\d{2})(?!\d)/,
    /(\d{1,2})[-./](\d{1,2})(?!\d)/,
    /(\d{1,2})\s*월\s*(\d{1,2})\s*일/
  ];
  /* 날짜를 찾고, 그 자리(위치·길이)까지 돌려줍니다 — 금액 계산에서 날짜 숫자를 빼기 위해. */
  function findDateInfo(s) {
    var m = DATE_PATTERNS[0].exec(s);
    if (m) return { d: pad4(m[1]) + '-' + pad2(m[2]) + '-' + pad2(m[3]), i: m.index, len: m[0].length + (/[일日]/.test(s.charAt(m.index + m[0].length)) ? 1 : 0) };
    m = DATE_PATTERNS[1].exec(s);
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) {
      return { d: m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]), i: m.index, len: m[0].length };
    }
    m = DATE_PATTERNS[2].exec(s);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= 31) {
      return { d: S.year + '-' + pad2(m[1]) + '-' + pad2(m[2]), i: m.index, len: m[0].length };
    }
    m = DATE_PATTERNS[3].exec(s);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= 31) {
      return { d: S.year + '-' + pad2(m[1]) + '-' + pad2(m[2]), i: m.index, len: m[0].length };
    }
    return null;
  }
  function findDate(s) { var r = findDateInfo(s); return r ? r.d : ''; }
  function pad2(v) { return ('0' + String(n(v))).slice(-2); }
  function pad4(v) { var s = String(n(v)); return s.length === 4 ? s : String(YEAR_NOW); }

  /* 가장 구체적인(긴) 키워드가 이깁니다 — '대출이자'가 '임대'보다 먼저 잡히도록. */
  function classify(text) {
    var t = String(text || ''), best = null;
    for (var i = 0; i < KW.length; i++) {
      for (var j = 0; j < KW[i].w.length; j++) {
        var w = KW[i].w[j];
        if (t.indexOf(w) < 0) continue;
        if (!best || w.length > best.why.length) best = { cat: KW[i].c, why: w };
      }
    }
    return best;
  }
  function direction(text, raw) {
    var t = String(text || '');
    var out = OUT_W.some(function (w) { return t.indexOf(w) >= 0; });
    var inn = IN_W.some(function (w) { return t.indexOf(w) >= 0; });
    if (out && !inn) return 'out';
    if (inn && !out) return 'in';
    if (/-\s*[\d,]{3,}/.test(raw)) return 'out';
    if (/\+/.test(raw)) return 'in';
    return '';
  }

  /* 한 칸이 "금액"인지 — 201호·12월 같은 숫자 섞인 글자는 금액이 아닙니다. */
  function cellAmt(c) {
    var s = String(c == null ? '' : c).replace(/\s/g, '').replace(/원$/, '');
    if (!/^[-+]?[\d,]+(?:\.\d+)?$/.test(s)) return 0;
    var v = Math.abs(n(s));
    return v >= 10 ? v : 0;
  }
  /* 한 줄에서 금액을 고릅니다 — 콤마·'원'·자릿수가 붙은 숫자를 우선, 201호·12월 같은 숫자는 제외. */
  function pickAmount(text) {
    var nums = [], re = /[-+]?\d[\d,]*(?:\.\d+)?/g, mm;
    while ((mm = re.exec(text))) {
      var token = mm[0], at = mm.index;
      var after = text.slice(at + token.length, at + token.length + 2);
      var v = Math.abs(n(token));
      if (v < 10) continue;
      var sc = 0;
      if (token.indexOf(',') >= 0) sc += 3;
      if (token.replace(/[^\d]/g, '').length >= 5) sc += 2;
      if (/원/.test(after)) sc += 3;
      if (/호|층|개|대|㎡|평|년|월|일|%|명|건|개월/.test(after)) sc -= 6;
      if (v < 1000) sc -= 3;
      nums.push({ v: v, sc: sc, i: at });
    }
    if (!nums.length) return { v: 0, count: 0 };
    nums.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return { v: nums[0].v, count: nums.length };
  }
  function blankDate(work, di) {
    if (!di) return work;
    return work.slice(0, di.i) + new Array(di.len + 1).join(' ') + work.slice(di.i + di.len);
  }

  function parseLine(line, head) {
    var raw = line;
    var work = line.replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ').replace(/\s+/g, ' ').trim();
    var cols = splitRow(line);
    var date = '', amt = 0, memo = '', cat = '', warn = false, forceOut = false;

    if (head) {
      if (head.date != null) date = findDate(String(cols[head.date] || ''));
      if (head.inAmt != null && cellAmt(cols[head.inAmt])) amt = cellAmt(cols[head.inAmt]);
      if (head.outAmt != null && cellAmt(cols[head.outAmt])) { amt = cellAmt(cols[head.outAmt]); forceOut = true; }
      if (head.amt != null && !amt) amt = cellAmt(cols[head.amt]);
      if (head.cat != null) cat = catFromText(String(cols[head.cat] || ''));
      memo = cols.filter(function (c, i) {
        return c && i !== head.date && i !== head.amt && i !== head.inAmt && i !== head.outAmt && i !== head.cat;
      }).join(' ');
    } else if (cols.length > 1) {
      date = findDate(cols.join(' '));
      var best = 0;
      cols.forEach(function (c) {
        var v = cellAmt(c);
        if (v > best) best = v;
        else if (v && v === best) warn = true;
      });
      /* 은행·카드 내역은 [거래금액, 잔액]처럼 숫자가 둘일 수 있어 첫 금액을 씁니다. */
      var firstAmt = 0;
      cols.forEach(function (c) { if (!firstAmt && cellAmt(c)) firstAmt = cellAmt(c); });
      amt = firstAmt || best;
      var cnt = cols.filter(function (c) { return cellAmt(c); }).length;
      if (cnt > 1) warn = true;
      memo = cols.filter(function (c) { return c && !cellAmt(c) && !findDate(c); }).join(' ');
      if (!amt) {                                  // "스타벅스 -5,600" 처럼 한 칸에 금액이 섞인 경우
        var r2 = pickAmount(blankDate(cols.join(' '), findDateInfo(cols.join(' '))));
        if (r2.v) { amt = r2.v; warn = true; }
      }
    } else {
      var di = findDateInfo(work);
      date = di ? di.d : '';
      var scan = blankDate(work, di);
      var r1 = pickAmount(scan);
      if (r1.v) { amt = r1.v; if (r1.count > 1) warn = true; }
      memo = scan.replace(/[-+]?\d[\d,]*(?:\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();
    }

    if (!date) date = new Date().toISOString().slice(0, 10);
    if (!amt) return null;
    if (!cat) cat = catFromText(work) || catFromText(memo);
    var dir = forceOut ? 'out' : direction(work + ' ' + memo, raw);
    if (forceOut && cat && CATS[cat].dir === 'in') { cat = ''; }
    if (!cat) {
      cat = dir === 'in' ? 'etc_in' : 'etc_out';
      warn = true;
    }
    memo = memo.replace(/\s+/g, ' ').trim().slice(0, 60);
    return { date: date, cat: cat, amt: Math.abs(amt), memo: memo, warn: warn, ok: true };
  }
  function catFromText(t) {
    var r = classify(t);
    if (r) return r.cat;
    var map = { '임대': 'rent', '월세': 'rent', '중개': 'fee', '수리': 'repair', '이자': 'interest', '관리비': 'mgmt', '재산세': 'mgmt', '매각': 'sale', '매매': 'sale' };
    for (var k in map) if (t.indexOf(k) >= 0) return map[k];
    return '';
  }

  function renderPreview() {
    var host = document.getElementById('tbPreview');
    if (!PREVIEW.length) { host.innerHTML = ''; return; }
    var rows = PREVIEW.map(function (p, i) {
      return '<tr data-pv="' + i + '">' +
        '<td><input type="date" data-pv-f="date" value="' + esc(p.date) + '"></td>' +
        '<td><select data-pv-f="cat">' + CAT_KEYS.map(function (k) {
          return '<option value="' + k + '"' + (k === p.cat ? ' selected' : '') + '>' + CATS[k].name + '</option>';
        }).join('') + '</select></td>' +
        '<td class="n"><input type="text" data-pv-f="amt" inputmode="numeric" value="' + fmt(p.amt) + '" style="text-align:right"></td>' +
        '<td><input type="text" data-pv-f="memo" value="' + esc(p.memo) + '"></td>' +
        '<td>' + (p.warn ? '<span class="tbx-flag chk">확인</span>' : '<span class="tbx-flag ok">자동</span>') + '</td>' +
        '<td><button type="button" class="tbx-x" data-pvdel="' + i + '">✕</button></td>' +
        '</tr>';
    }).join('');
    host.innerHTML = '<div class="tbx-prev">' +
      '<div class="tbx-prev-h"><b>붙여넣기 분석 결과 ' + PREVIEW.length + '건</b>' +
      '<span>수입/경비와 항목을 확인·수정한 뒤 장부에 넣으세요. 「확인」은 금액·분류가 애매한 줄입니다.</span></div>' +
      '<div class="tbx-scroll"><table class="tbx-tb"><thead><tr><th>날짜</th><th>구분</th><th class="n">금액</th><th>메모</th><th>분류</th><th></th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="tbx-row"><button type="button" class="tbx-btn primary" id="tbPvAdd">이 ' + PREVIEW.length + '건 장부에 넣기</button>' +
      '<button type="button" class="tbx-btn" id="tbPvCancel">취소</button></div></div>';

    var box = host.querySelector('.tbx-prev');
    box.addEventListener('input', function (e) {
      var t = e.target, f = t.getAttribute && t.getAttribute('data-pv-f');
      if (!f) return;
      var tr = t.closest('tr'), i = Number(tr.getAttribute('data-pv'));
      if (!PREVIEW[i]) return;
      if (f === 'amt') PREVIEW[i].amt = Math.abs(n(t.value));
      else PREVIEW[i][f] = t.value;
      PREVIEW[i].warn = false;
      var fl = tr.querySelector('.tbx-flag');
      if (fl) { fl.className = 'tbx-flag ok'; fl.textContent = '자동'; }
    });
    box.addEventListener('blur', function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-pv-f') === 'amt') {
        var v = n(e.target.value); e.target.value = v ? fmt(v) : '';
      }
    }, true);
    box.addEventListener('click', function (e) {
      var d = e.target.closest ? e.target.closest('[data-pvdel]') : null;
      if (d) {
        PREVIEW.splice(Number(d.getAttribute('data-pvdel')), 1);
        renderPreview();
        document.getElementById('tbHint').textContent = PREVIEW.length + '건 남았습니다.';
        return;
      }
      if (e.target.id === 'tbPvCancel') { PREVIEW = []; renderPreview(); document.getElementById('tbHint').textContent = ''; return; }
      if (e.target.id === 'tbPvAdd') {
        var added = 0;
        PREVIEW.forEach(function (p) {
          if (!p.amt) return;
          S.txns.push({ id: uid(), date: p.date, cat: p.cat, amt: Math.abs(p.amt), memo: p.memo || '' });
          added++;
        });
        PREVIEW = [];
        save(); renderAll();
        document.getElementById('tbPaste').value = '';
        document.getElementById('tbHint').textContent = added + '건을 장부에 넣었습니다.';
        toast(added + '건을 장부에 넣었습니다.');
      }
    });
  }

  /* ── 렌더 ───────────────────────────────────────────────────────── */
  function renderAll() {
    renderKpi(); renderLedger(); renderTax(); renderVat(); renderAcq(); renderCap(); paintStat();
  }

  function renderKpi() {
    var b = biz(), mi = methodSet(), ch = mi.chosen, sep = separateTax();
    var isMem = member();
    var taxSum = ch.sum;
    var vat = vatCalc();
    var vatPay = (isMem && vat.liable && vat.pay > 0) ? vat.pay : 0;   // 부가세 상세는 정회원 리포트
    var yearLabel = '2026년 귀속(장부 기준)';
    document.getElementById('tbKpi').innerHTML = '' +
      '<div class="tbx-k in"><span>올해 사업수입</span><b>' + fmt(b.rev) + '<small>원</small></b><i>임대 · 중개 · 기타 (매각대금 제외)</i></div>' +
      '<div class="tbx-k out"><span>올해 필요경비</span><b>' + fmt(b.exp) + '<small>원</small></b><i>수리 · 이자 · 관리비 · 기타</i></div>' +
      '<div class="tbx-k"><span>사업소득금액</span><b>' + fmt(b.biz) + '<small>원</small></b><i>' + (member() ? '신고 방식: ' + mi.chosen.label : '장부 기준 수입 − 실제 경비') + '</i></div>' +
      '<div class="tbx-k tax"><span>예상 총부담(모의)</span><b>' + fmt(taxSum + vatPay) + '<small>원</small></b><i>' + (isMem ? '종합소득세+지방 ' + fmt(taxSum) + ' · 부가세 ' + fmt(vatPay) : '종합소득세·지방소득세 기준 · 부가세는 정회원 리포트') + '</i></div>';
    var yw = document.getElementById('tbYearWrap');
    var years = {}; years[S.year] = 1;
    S.txns.forEach(function (t) { years[String(t.date).slice(0, 4)] = 1; });
    years[YEAR_NOW] = 1;
    var list = Object.keys(years).sort().reverse();
    yw.innerHTML = '기준 연도 <select id="tbYearSel" style="width:auto;display:inline-block;padding:4px 8px;font-size:12.5px;border-radius:8px;margin-left:4px">' +
      list.map(function (y) { return '<option value="' + y + '"' + (String(S.year) === y ? ' selected' : '') + '>' + y + '년</option>'; }).join('') + '</select>';
  }

  function renderLedger() {
    var rows = yearTxns();
    var months = [], i;
    for (i = 0; i < 12; i++) months.push({ in: 0, out: 0, sale: 0, n: 0 });
    rows.forEach(function (t) {
      var m = Number(String(t.date).slice(5, 7)) - 1; if (m < 0 || m > 11) return;
      if (t.cat === 'sale') { months[m].sale += t.amt; return; }
      if (CATS[t.cat].dir === 'in') months[m].in += t.amt; else months[m].out += t.amt;
      months[m].n++;
    });
    var tot = months.reduce(function (a, m) { return { in: a.in + m.in, out: a.out + m.out, sale: a.sale + m.sale, n: a.n + m.n }; }, { in: 0, out: 0, sale: 0, n: 0 });

    var mh = '<div class="tbx-scroll"><table class="tbx-tb"><thead><tr><th>월</th><th class="n">수입</th><th class="n">경비</th><th class="n">순액</th><th class="n">건</th></tr></thead><tbody>';
    months.forEach(function (m, k) {
      var net = m.in - m.out;
      mh += '<tr' + ((m.in || m.out) ? '' : ' class="zero"') + '><td>' + (k + 1) + '월</td>' +
        '<td class="n">' + (m.in ? fmt(m.in) : '-') + '</td>' +
        '<td class="n">' + (m.out ? fmt(m.out) : '-') + '</td>' +
        '<td class="n">' + (m.in || m.out ? '<span class="' + (net >= 0 ? 'pos' : 'neg') + '">' + fmt(net) + '</span>' : '-') + '</td>' +
        '<td class="n">' + (m.n || '-') + '</td></tr>';
    });
    mh += '<tr class="sum"><td>합계</td><td class="n">' + fmt(tot.in) + '</td><td class="n">' + fmt(tot.out) + '</td><td class="n">' + fmt(tot.in - tot.out) + '</td><td class="n">' + tot.n + '</td></tr></tbody></table></div>';
    if (tot.sale) mh += '<p class="tbx-note">매각수입 ' + won(tot.sale) + '은 사업 매출이 아니라 <b>양도소득세</b> 대상입니다(6번 계산기 참고). 장부 수입·경비 집계에서 뺐습니다.</p>';
    document.getElementById('tbMonthly').innerHTML = mh ||
      '<p class="tbx-empty">아직 거래가 없습니다. 왼쪽에서 한 건 넣거나 「예시 6건 채우기」로 먼저 써 보세요.</p>';

    /* 항목별 */
    var b = biz();
    var cats = [
      ['rent', b.rent, '#047857'], ['fee', b.fee, '#0F766E'], ['etc_in', b.etc_in, '#0891B2'],
      ['repair', b.repair, '#B45309'], ['interest', b.interest, '#B91C1C'],
      ['mgmt', b.mgmt, '#7C3AED'], ['etc_out', b.etc_out, '#475569']
    ].filter(function (c) { return c[1] > 0; });
    if (b.sale) cats.push(['sale', b.sale, '#334155']);
    var maxv = Math.max.apply(null, cats.map(function (c) { return c[1]; }).concat([1]));
    var ch = '<div class="tbx-scroll"><table class="tbx-tb"><thead><tr><th>항목</th><th class="n">금액</th><th class="n">비중</th><th style="width:38%">비율</th></tr></thead><tbody>';
    if (!cats.length) ch += '<tr><td colspan="4" class="tbx-empty">아직 집계할 항목이 없습니다.</td></tr>';
    cats.forEach(function (c) {
      var pct = c[0] === 'sale' ? (b.rev ? c[1] / b.rev * 100 : 0) : (CATS[c[0]].dir === 'in' ? c[1] / (b.rev || 1) * 100 : c[1] / (b.exp || 1) * 100);
      ch += '<tr><td><b style="color:' + c[2] + '">●</b> ' + CATS[c[0]].name + '</td>' +
        '<td class="n">' + fmt(c[1]) + '</td><td class="n">' + pct.toFixed(1) + '%</td>' +
        '<td><div style="background:#EEF2F6;border-radius:6px;height:8px;overflow:hidden"><div style="width:' + Math.max(3, c[1] / maxv * 100) + '%;height:100%;background:' + c[2] + '"></div></div></td></tr>';
    });
    ch += '</tbody></table></div>';
    document.getElementById('tbCatSum').innerHTML = '<div class="tbx-card-h" style="margin:0 0 8px;padding-bottom:8px"><b>항목별 집계</b><span>수입은 총수입, 경비는 총경비 대비</span></div>' + ch;

    /* 상세 */
    var list = rows.slice().sort(function (a, b2) { return a.date < b2.date ? 1 : a.date > b2.date ? -1 : 0; });
    var rh = '<div class="tbx-card-h" style="margin:0 0 8px;padding-bottom:8px"><b>거래 상세</b><span>' + list.length + '건 · 이 브라우저에만 저장</span></div>';
    if (!list.length) rh += '<p class="tbx-empty">거래가 없습니다.</p>';
    else {
      rh += '<div class="tbx-scroll" style="max-height:280px;overflow-y:auto"><table class="tbx-tb"><thead><tr><th>날짜</th><th>구분</th><th class="n">금액</th><th>메모</th><th></th></tr></thead><tbody>';
      list.slice(0, 300).forEach(function (t) {
        var inn = CATS[t.cat].dir === 'in';
        rh += '<tr><td>' + esc(t.date.slice(5).replace('-', '/')) + '</td><td>' + CATS[t.cat].name + '</td>' +
          '<td class="n"><span class="' + (inn ? 'pos' : 'neg') + '">' + (inn ? '+' : '−') + fmt(t.amt) + '</span></td>' +
          '<td style="white-space:normal;color:#475569">' + esc(t.memo || '') + '</td>' +
          '<td><button type="button" class="tbx-x" data-tbdel="' + esc(t.id) + '" aria-label="삭제">✕</button></td></tr>';
      });
      rh += '</tbody></table></div>';
    }
    document.getElementById('tbRows').innerHTML = rh;
  }

  /* ── 세액 결과 ──────────────────────────────────────────────────── */
  function renderTax() {
    var host = document.getElementById('tbTaxOut');
    if (!host) return;
    var mi = methodSet(), t = mi.t, ch = mi.chosen, sep = separateTax();
    var note = document.getElementById('tbLeaseNote');
    if (note) {
      var L = t.L;
      note.innerHTML = '업종 코드 <b>' + (L.code || '-') + '</b> · 단순경비율 <b>' + t.sRate + '%</b> · 기준경비율 <b>' + t.bRate + '%</b>' +
        (L.code ? '' : ' · 임대업 없음(중개만)') + ' · 부가세 ' + (L.vat ? '<b>과세</b>' : '면세') +
        ' · 수입 7,500만원 미만이면 단순경비율 신고 가능(직전 연도 2,400만원 미만 등 요건 확인), 7,500만원 이상은 복식부기 의무일 수 있습니다.';
    }

    var head = '<div class="tbx-r4">' +
      '<div class="tbx-r"><span>사업수입</span><b>' + fmt(t.b.rev) + '원</b></div>' +
      '<div class="tbx-r"><span>필요경비 · ' + esc(ch.label) + '</span><b>' + fmt(ch.exp) + '원</b></div>' +
      '<div class="tbx-r"><span>사업소득금액</span><b>' + fmt(ch.income) + '원</b></div>' +
      '<div class="tbx-r key"><span>예상 종합소득세 + 지방소득세</span><b>' + fmt(ch.sum) + '<small>원</small></b></div>' +
      '</div>';

    if (!member()) {
      host.innerHTML = head + lockHtml() +
        '<p class="tbx-note">지금 보이는 사업소득금액은 <b>실제 경비(간편장부)</b> 기준입니다. 신고 방식 3가지 비교·주택임대 분리과세(14%) 비교·산식 상세·절세 참고는 정회원 리포트에서 열립니다.</p>';
      return;
    }

    var cmp = '<div class="tbx-calclist">';
    ['book', 'simple', 'base'].forEach(function (k) {
      var m = mi.m[k], on = (k === mi.key);
      cmp += '<div class="cl' + (on ? ' tot' : '') + '"><b>' + (on ? '✓ ' : '') + m.label +
        ' <i style="font-weight:700;color:#94A3B8">· ' + m.sub + '</i></b>' +
        '<i>경비 ' + fmt(m.exp) + '</i><span>' + fmt(m.sum) + '원</span></div>';
    });
    cmp += '</div>';

    var steps = '<div class="tbx-calclist">' +
      row('사업수입 (임대·중개·기타)', '', fmt(t.b.rev)) +
      row('− 필요경비 (' + ch.label + ')', '', fmt(ch.exp)) +
      row('= 사업소득금액', '', fmt(ch.income), true) +
      row('＋ 다른 종합소득금액', '', fmt(n(S.tax.other))) +
      row('− 소득공제 (기본 ' + fmt(n(S.tax.dependents) * 1500000) + ' + 연금·기타 ' + fmt(n(S.tax.pension) + n(S.tax.extra)) + ')', '', fmt(t.deduct)) +
      row('= 종합소득 과세표준', '1천원 미만 절사', fmt(ch.tbase), true) +
      row('산출세액 (기본세율 6~45%)', '', fmt(ch.calc)) +
      row('− 세액공제 (표준 등)', '', fmt(ch.credit)) +
      row('= 결정세액', '', fmt(ch.decided)) +
      row('＋ 개인지방소득세 10%', '', fmt(ch.local)) +
      row('= 총 납부 예상액', '', fmt(ch.sum) + '원', true) +
      '</div>';

    var sepHtml = '';
    if (sep) {
      var cmpSep = sep.sum < ch.sum;
      sepHtml = '<div class="tbx-calclist">' +
        row('주택임대 수입 (분리과세 대상)', '', fmt(sep.rentIn)) +
        row('− 필요경비 ' + sep.rate + '%' + (sep.ded ? ' − 공제 ' + fmt(sep.ded) : ''), '미등록 50%·200만 / 등록 60%·400만', fmt(sep.tb)) +
        row('과세표준 × 14%', '', fmt(sep.tax)) +
        row('＋ 지방소득세 10%', '', fmt(sep.local)) +
        row('= 분리과세 총액', '', fmt(sep.sum) + '원', true) +
        '</div>' +
        '<p class="tbx-note">' + (sep.eligible
          ? '주택임대 수입 <b>2천만원 이하</b>라 14% 분리과세와 종합과세 중 유리한 쪽을 고를 수 있습니다. 이번 숫자로는 <b>' +
            (cmpSep ? '분리과세' : '종합과세') + '</b>가 ' + fmt(Math.abs(sep.sum - ch.sum)) + '원 유리합니다.'
          : '주택임대 수입이 <b>2천만원을 넘어</b> 분리과세를 고를 수 없고 다른 소득과 합산해 종합과세합니다.') + '</p>';
      if (sep.oneHouse) sepHtml += '<p class="tbx-note alert">부부합산 <b>1주택</b>이고 기준시가 12억원 이하인 주택의 국내 월세는 소득세 <b>비과세</b>입니다(소득세법 §12). 위 계산은 참고용입니다.</p>';
    }

    host.innerHTML = head +
      '<div class="tbx-card-h" style="margin-top:14px"><b>신고 방식 3가지 비교</b><span>자동 추천은 세금이 가장 낮은 방법입니다</span></div>' + cmp +
      '<div class="tbx-card-h" style="margin-top:14px"><b>산출 과정</b><span>' + esc(ch.label) + ' 기준</span></div>' + steps +
      (sep ? '<div class="tbx-card-h" style="margin-top:14px"><b>주택임대 분리과세(14%) 비교</b><span>2천만원 이하 선택 가능</span></div>' + sepHtml : '') +
      '<p class="tbx-note">※ 세액공제·감면·중간예납·기납부세액은 반영하지 않은 모의 산출입니다. 실제 신고는 <b>세무사 최종 확인</b>이 필요합니다. ' +
        '간편장부 대상자는 5월 신고 때 장부를 갖추고 있어야 하며, 수입 7,500만원 이상은 복식부기 의무자일 수 있습니다.</p>';
  }
  function row(label, sub, val, strong) {
    return '<div class="cl' + (strong ? ' tot' : '') + '"><b>' + label + '</b>' + (sub ? '<i>' + sub + '</i>' : '') + '<span>' + val + '</span></div>';
  }

  function renderVat() {
    var host = document.getElementById('tbVatOut');
    if (!host) return;
    var v = vatCalc();
    var cfgBox = document.getElementById('tbVatCfg');
    var rentInput = document.getElementById('tbVatRent');
    if (rentInput && document.activeElement !== rentInput) {
      rentInput.value = S.vat.taxableRent == null ? '' : fmt(S.vat.taxableRent);
    }
    if (!v.liable) {
      host.innerHTML = '<div class="tbx-r warn" style="margin-top:10px"><span>부가가치세</span><b>면세사업자</b></div>' +
        '<p class="tbx-note">주거용·토지 임대만 있고 중개수수료·기타 과세 수입이 없으면 <b>부가가치세 신고 대상이 아닙니다</b>(면세). ' +
        '상가 임대나 중개업이 있으면 아래에 과세 임대수입을 넣어 주세요.</p>';
      return;
    }
    var head = '<div class="tbx-r4" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">' +
      '<div class="tbx-r"><span>과세 매출(공급가액)</span><b>' + fmt(v.supply) + '원</b></div>' +
      '<div class="tbx-r key"><span>' + (v.pay >= 0 ? '납부 예상세액' : '환급·이월 예상') + '</span><b>' + fmt(Math.abs(v.pay)) + '<small>원</small></b></div>' +
      '</div>';
    if (!member()) { host.innerHTML = head + lockHtml('부가세 신고서 요약 · 매입세액 공제 상세'); return; }
    host.innerHTML = head +
      '<div class="tbx-calclist">' +
      row('과세 임대수입', '상가 등', fmt(v.taxableRent)) +
      row('＋ 중개수수료 · 기타수입', '', fmt(biz().fee + biz().etc_in)) +
      row('= 과세 매출', S.vat.included ? '부가세 포함 금액' : '부가세 별도 금액', fmt(v.taxable)) +
      row('공급가액', S.vat.included ? '÷ 1.1' : '그대로', fmt(v.supply)) +
      row('매출세액 10%', '', fmt(v.out)) +
      row('− 매입세액', '세금계산서·카드 증빙', fmt(v.inn)) +
      row('= 납부(환급) 세액', S.vat.simple ? '간이과세 부가율 ' + n(S.vat.buya) + '% 반영' : '', fmt(v.pay) + '원', true) +
      '</div>' +
      (v.excl > 0 ? '<p class="tbx-note">매입세액이 매출세액보다 커서 <b>' + won(v.excl) + '</b> 환급 또는 다음 기간 이월 대상입니다.</p>' : '') +
      '<p class="tbx-note">신고 기한 — 일반과세 <b>1기(1~6월) 7월 25일 · 2기(7~12월) 다음 해 1월 25일</b>, 간이과세 <b>다음 해 1월 25일</b>. ' +
        '면세 임대수입 ' + won(v.exemptRent) + '은 부가세 신고에서 빠집니다. 간이과세는 연매출 1억 400만원 미만 등 요건이 있습니다.</p>';
  }

  function renderAcq() {
    var host = document.getElementById('tbAcqOut');
    if (!host) return;
    var a = acqCalc();
    var head = '<div class="tbx-r4" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">' +
      '<div class="tbx-r"><span>적용 세율</span><b>' + (a.rate * 100).toFixed(2) + '%</b></div>' +
      '<div class="tbx-r key"><span>취득세 합계(모의)</span><b>' + fmt(a.sum) + '<small>원</small></b></div>' +
      '</div>';
    if (!member()) { host.innerHTML = head + lockHtml('취득세 정밀 내역 · 중과 판정'); return; }
    host.innerHTML = head +
      '<div class="tbx-calclist">' +
      row('과세표준', '실거래가·공시가 중 높은 금액', fmt(a.p)) +
      row('취득세 본세', a.label, fmt(a.tax)) +
      row('＋ 지방교육세', a.rate >= 0.08 ? '중과 0.4%' : '본세의 10%', fmt(a.edu)) +
      row('＋ 농어촌특별세', a.farm ? '85㎡ 초과 0.2%' : '85㎡ 이하 면제', fmt(a.farm)) +
      row('= 총 납부액', '', fmt(a.sum) + '원', true) +
      '</div>' +
      '<p class="tbx-note">주택 6억 초과~9억 이하 세율은 <b>(취득가액[억] × 2/3 − 3)%</b>이고, 조정대상지역 2주택 8% · 3주택 이상 12% 중과입니다. ' +
        '생애최초·출산 감면, 증여·상속·신축(원시취득), 지분 취득은 반영하지 않았습니다.</p>';
  }

  function renderCap() {
    var host = document.getElementById('tbCapOut');
    if (!host) return;
    var c = capCalc();
    var head = '<div class="tbx-r4" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">' +
      '<div class="tbx-r"><span>양도차익</span><b>' + fmt(c.gain) + '원</b></div>' +
      '<div class="tbx-r key"><span>예상 양도소득세 + 지방</span><b>' + fmt(c.sum) + '<small>원</small></b></div>' +
      '</div>';
    if (!member()) { host.innerHTML = head + lockHtml('양도세 정밀 계산 · 장특공제·중과 상세'); return; }
    var exemptNote = c.exempt ? '<p class="tbx-note alert">1세대 1주택 <b>비과세 요건 충족</b>으로 보입니다(보유 2년 이상 · 양도가 12억 이하). 실제로는 조정대상지역 취득 시 거주 2년 등 요건을 함께 확인해야 합니다.</p>' : '';
    host.innerHTML = head + exemptNote +
      '<div class="tbx-calclist">' +
      row('양도가액 − 취득가액 − 필요경비', '보유 ' + (c.months ? Math.floor(c.months / 12) + '년 ' + (c.months % 12) + '개월' : '기간 미입력'), fmt(c.gain)) +
      (c.ratio < 1 ? row('고가주택 12억 초과분 안분', '× (양도가 − 12억) ÷ 양도가', fmt(c.taxedGain)) : '') +
      row('− 장기보유특별공제', c.ltbLabel, fmt(c.ltb)) +
      row('= 양도소득금액', '', fmt(c.income), true) +
      row('− 양도소득 기본공제', '연 250만원', fmt(Math.min(2500000, c.income))) +
      row('= 과세표준', '1천원 미만 절사', fmt(c.tbase), true) +
      row('적용 세율', '', c.rateLabel) +
      row('산출세액', '', fmt(c.tax)) +
      row('＋ 지방소득세 10%', '', fmt(c.local)) +
      row('= 총 납부 예상', '', fmt(c.sum) + '원', true) +
      '</div>' +
      '<p class="tbx-note">참고 — ① <b>일시적 2주택</b>은 새 집 취득 후 3년 안에 종전 주택을 팔면 1주택으로 봅니다(조정대상지역 2년). ' +
        '② 다주택 중과는 2026년 5월 9일 유예 종료로 <b>조정대상지역 주택</b>에 2주택 +20%p · 3주택 +30%p, 장기보유특별공제 배제입니다. ' +
        '③ 1세대1주택 장특공제는 보유 연4% + 거주 연4%(최대 80%)이고 <b>거주 2년 이상</b>이어야 합니다. ' +
        '④ 세율·공제는 정책에 따라 바뀌므로 신고 전 세무사 확인이 필요합니다.</p>';
  }

  function lockHtml(what) {
    var A = auth();
    var price = '정회원 · 첫 달 19,000원';
    var s = '<div class="tbx-lock"><b>🔒 ' + (what || '정밀 세무 리포트') + '는 정회원 전용입니다</b>' +
      '<p>신고 방식 3가지 비교 · 주택임대 분리과세(14%) 비교 · 산출 과정 전체 · 부가세·취득세·양도세 정밀 계산 · ' +
      '엑셀(CSV)·A4 PDF(세무사 전달용)까지 한 번에 열립니다. 장부 입력과 요약은 지금처럼 그대로 쓰실 수 있습니다.</p>' +
      '<div class="tbx-row">';
    if (A && A.openJoin) {
      s += '<button type="button" class="tbx-btn primary" data-tbjoin>정회원으로 열기 · 19,000원</button>';
      s += '<button type="button" class="tbx-btn" data-tbsingle>1건 이용권 5,900원</button>';
    } else {
      s += '<a class="tbx-btn primary" href="#apply">정회원으로 열기 · 19,000원</a>';
    }
    s += '<span class="tbx-price">' + price + ' · 언제든 해지</span></div></div>';
    return s;
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var A = auth();
    if (t.closest('[data-tbjoin]') && A && A.openJoin) { e.preventDefault(); A.openJoin('세금 자동 기장 정밀 리포트'); }
    if (t.closest('[data-tbsingle]') && A && A.openSingle) { e.preventDefault(); A.openSingle('세금 자동 기장 정밀 리포트'); }
  });

  function renderGateOnly() {
    var txt = member() ? 'm' : 'g';
    if (renderGateOnly.last === txt) return;
    renderGateOnly.last = txt;
    renderTax(); renderVat(); renderAcq(); renderCap();
  }

  function paintStat() {
    var el = document.getElementById('tbStat');
    if (!el) return;
    el.innerHTML = '저장 <b>' + S.txns.length + '건</b> · ' +
      (S.savedAt ? new Date(S.savedAt).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '아직 없음') +
      ' · ' + (member() ? '<b>정회원</b>' : '비회원(체험)');
  }

  /* ── CSV ────────────────────────────────────────────────────────── */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    var rows = yearTxns(), b = biz(), mi = methodSet(), ch = mi.chosen, v = vatCalc();
    var L = [];
    L.push(['LLANO 세금 자동 기장 — ' + S.year + '년 장부']);
    if (S.biz.name || S.biz.no) L.push(['상호', S.biz.name, '사업자번호', S.biz.no, '대표자', S.biz.ceo, '업태', S.biz.kind]);
    L.push(['생성일', new Date().toLocaleString('ko-KR')]);
    L.push([]);
    L.push(['날짜', '구분', '수입/경비', '금액(원)', '메모']);
    rows.forEach(function (t) {
      L.push([t.date, CATS[t.cat].name, CATS[t.cat].dir === 'in' ? '수입' : '경비', t.amt, t.memo || '']);
    });
    L.push([]);
    L.push(['합계', '사업수입', '', b.rev, '']);
    L.push(['합계', '필요경비(실제)', '', b.exp, '']);
    L.push(['합계', '매각수입(양도세 대상)', '', b.sale, '']);
    L.push([]);
    L.push(['월별 집계', '수입', '경비', '순액']);
    for (var m = 0; m < 12; m++) {
      var mm = String(m + 1).padStart(2, '0'), i2 = 0, o2 = 0;
      rows.forEach(function (t) {
        if (String(t.date).slice(5, 7) !== mm || t.cat === 'sale') return;
        if (CATS[t.cat].dir === 'in') i2 += t.amt; else o2 += t.amt;
      });
      if (i2 || o2) L.push([mm + '월', i2, o2, i2 - o2]);
    }
    L.push([]);
    L.push(['세액 모의', ch.label, '사업소득금액', ch.income, '종합소득세+지방', ch.sum]);
    if (v.liable) L.push(['부가세', '과세매출', v.supply, '납부예상', v.pay]);
    L.push([]);
    L.push(['※ 세무사 최종 확인용 모의 산출이며 홈택스 직접 연동이 아닙니다.']);

    var csv = L.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'LLANO_장부_' + S.year + '_' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
    toast('엑셀(CSV) 파일을 내려받았습니다.');
  }

  /* ── A4 인쇄 / PDF ──────────────────────────────────────────────── */
  function monthAgg() {
    var rows = yearTxns(), out = [];
    for (var m = 1; m <= 12; m++) {
      var mm = String(m).padStart(2, '0'), i2 = 0, o2 = 0, n2 = 0;
      rows.forEach(function (t) {
        if (String(t.date).slice(5, 7) !== mm || t.cat === 'sale') return;
        if (CATS[t.cat].dir === 'in') i2 += t.amt; else o2 += t.amt;
        n2++;
      });
      out.push({ m: m, i: i2, o: o2, n: n2 });
    }
    return out;
  }
  function printReport() {
    var rows = yearTxns(), b = biz(), mi = methodSet(), t = mi.t, ch = mi.chosen, v = vatCalc();
    var logo = logoSvg();
    var months = monthAgg();
    var tot = months.reduce(function (x, m) { return { i: x.i + m.i, o: x.o + m.o, n: x.n + m.n }; }, { i: 0, o: 0, n: 0 });

    var h = '<div class="tb-pw">' + logo + '</div><div class="tb-p">';
    h += '<div class="tb-ph">' + logo + '<div class="r"><b>라노 LLANO Discovery</b><br>' +
      '경매 · NPL · 부동산 리서치<br>llano.co.kr</div></div>';
    h += '<h1>' + S.year + '년 세금 자동 기장 장부</h1>';
    h += '<div class="tb-pmeta">' +
      '상호 <b>' + esc(S.biz.name || '-') + '</b> · 사업자등록번호 <b>' + esc(S.biz.no || '-') + '</b> · 대표자 <b>' + esc(S.biz.ceo || '-') + '</b><br>' +
      '업태·종목 ' + esc(S.biz.kind || '-') + ' · 업종코드 ' + (t.L.code || '-') + ' · 신고방식 ' + esc(ch.label) + '<br>' +
      '작성일 ' + new Date().toLocaleDateString('ko-KR') + ' · 거래 ' + rows.length + '건</div>';

    h += '<h2>1. 요약</h2><table><thead><tr><th>사업수입</th><th>필요경비(' + esc(ch.label) + ')</th><th>사업소득금액</th><th>예상 종합소득세+지방</th><th>예상 부가세</th></tr></thead><tbody>' +
      '<tr><td class="n">' + fmt(b.rev) + '</td><td class="n">' + fmt(ch.exp) + '</td><td class="n">' + fmt(ch.income) + '</td>' +
      '<td class="n">' + fmt(ch.sum) + '</td><td class="n">' + (v.liable ? fmt(Math.max(0, v.pay)) : '면세') + '</td></tr></tbody></table>';

    h += '<h2>2. 월별 집계</h2><table class="tb-ptbl"><thead><tr><th>월</th><th class="n">수입</th><th class="n">경비</th><th class="n">순액</th><th class="n">건수</th></tr></thead><tbody>';
    months.forEach(function (m) {
      if (!m.i && !m.o) return;
      h += '<tr><td>' + m.m + '월</td><td class="n">' + fmt(m.i) + '</td><td class="n">' + fmt(m.o) + '</td><td class="n">' + fmt(m.i - m.o) + '</td><td class="n">' + m.n + '</td></tr>';
    });
    h += '<tr class="sum"><td>합계</td><td class="n">' + fmt(tot.i) + '</td><td class="n">' + fmt(tot.o) + '</td><td class="n">' + fmt(tot.i - tot.o) + '</td><td class="n">' + tot.n + '</td></tr></tbody></table>';

    var catRows = [['rent', b.rent], ['fee', b.fee], ['etc_in', b.etc_in], ['sale', b.sale], ['repair', b.repair], ['interest', b.interest], ['mgmt', b.mgmt], ['etc_out', b.etc_out]]
      .filter(function (x) { return x[1] > 0; });
    h += '<h2>3. 항목별 집계</h2><table><thead><tr><th>항목</th><th class="n">금액</th><th>구분</th></tr></thead><tbody>';
    catRows.forEach(function (x) {
      h += '<tr><td>' + CATS[x[0]].name + '</td><td class="n">' + fmt(x[1]) + '</td><td>' + (CATS[x[0]].dir === 'in' ? '수입' : '필요경비') + '</td></tr>';
    });
    h += '</tbody></table>';

    h += '<h2>4. 거래 상세</h2><table class="tb-ptbl"><thead><tr><th>날짜</th><th>구분</th><th class="n">금액</th><th>메모</th></tr></thead><tbody>';
    rows.forEach(function (x) {
      h += '<tr><td>' + x.date + '</td><td>' + CATS[x.cat].name + '</td><td class="n">' + fmt(x.amt) + '</td><td>' + esc(x.memo || '') + '</td></tr>';
    });
    h += '</tbody></table>';

    h += '<h2>5. 세액 모의 산출</h2><table><thead>' +
      '<tr><th>구분</th><th class="n">금액</th></tr></thead><tbody>' +
      '<tr><td>사업수입</td><td class="n">' + fmt(b.rev) + '</td></tr>' +
      '<tr><td>필요경비 (' + esc(ch.label) + ')</td><td class="n">' + fmt(ch.exp) + '</td></tr>' +
      '<tr><td>사업소득금액</td><td class="n">' + fmt(ch.income) + '</td></tr>' +
      '<tr><td>종합소득 과세표준</td><td class="n">' + fmt(ch.tbase) + '</td></tr>' +
      '<tr><td>산출세액 − 세액공제</td><td class="n">' + fmt(ch.decided) + '</td></tr>' +
      '<tr><td>지방소득세 10%</td><td class="n">' + fmt(ch.local) + '</td></tr>' +
      '<tr class="sum"><td>총 납부 예상액</td><td class="n">' + fmt(ch.sum) + '</td></tr>' +
      '</tbody></table>';

    h += '<div class="tb-psign"><div><span>작성자(사업자)</span></div><div><span>확인자(세무사)</span></div></div>';
    h += '<div class="tb-pfoot"><b>※ 이 장부와 세액은 세무사 최종 확인용 모의 산출이며 홈택스 직접 연동이 아닙니다.</b><br>' +
      '세율·경비율은 2025년 귀속(2026년 신고) 기준 기본값이고, 세액공제·감면·중간예납은 반영하지 않았습니다. ' +
      '실제 신고 전 반드시 세무사 확인을 받으세요. · 생성 ' + new Date().toLocaleString('ko-KR') + ' · LLANO 세금 자동 기장</div>';
    h += '</div>';

    var wrap = document.getElementById('tbPrintWrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'tbPrintWrap'; document.body.appendChild(wrap); }
    wrap.innerHTML = h;
    document.body.classList.add('tb-printing');
    var done = function () {
      document.body.classList.remove('tb-printing');
      global.removeEventListener('afterprint', done);
    };
    global.addEventListener('afterprint', done);
    setTimeout(function () { try { global.print(); } catch (e) { toast('인쇄 창을 열 수 없습니다. 브라우저 인쇄(Ctrl+P)를 사용해 주세요.', true); } }, 120);
    setTimeout(done, 60000);
  }

  /* ── 시작 ───────────────────────────────────────────────────────── */
  function boot() {
    if (document.getElementById('taxBookHost')) mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1200);

  global.LLANO_TAXBOOK = { mount: mount, state: S, exportCsv: exportCsv, print: printReport, calc: { tax: methodSet, vat: vatCalc, acq: acqCalc, cap: capCalc } };
})(typeof window !== 'undefined' ? window : globalThis);
