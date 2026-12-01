/* RE:NPL Pro — NPL 1장 계산기 (법원 매각표 PDF 양식 그대로)
   ─────────────────────────────────────────────────────────────
   · (2025-57375)용인시 처인구 천리 58-2 더피플종합건설 PDF 의 표·수식을 그대로 옮겼습니다.
   · 입력칸을 고치면 1원 단위로 다시 계산합니다. (A4 1장 인쇄 / HTML 저장 지원)
   · 수식
       채권권리가액 = 채권원금 + 가지급금 + 이자 + 연체이자(원금×연체이율×연체일수/365)
       배당기준가   = min(채권최고금액, 채권권리가액, 매도가)
       투자일       = 배당예정일 - 채권잔금일
       질권이자     = 질권대출금 × 질권이율 × 투자일/365
       수입소계     = 배당기준가 - 선순위정산금 - 경매비용
       지출소계     = 매입원가 + 질권이자 + 이전비용 + 선지출비용 + 후지출비용
       수익         = 수입소계 - 지출소계
       현금투자금   = 채권매입현금 + 질권이자 + 이전비용 + 선지출비용
       수익성(현금대비) = 수익 / 현금투자금 · 현금대비년수익성 = 수익성 × 365/투자일
   · 실시간 자동 조회가 없는 값(감정가·채권내역·일정)은 표준 예시로 채워 두고
     대법원 경매·국토부 실거래가·토지이음에서 확인한 숫자로 고쳐 쓰게 했습니다. */
(function (global) {
  'use strict';

  var SAMPLE = {
    title: '(2025-57375)용인시 처인구 천리 58-2 201호외 43개호실',
    written: '26-10-16',
    overview: [
      '(2025-57375)용인시 처인구 원삼면 천리 58-2,5',
      '대444평/연905.4평',
      '2층주거',
      '전용21평*44세대 (분양가2.4억→2.1억 가능) 전환형 924평',
      '=> 오피스텔 36실, 도생8호실',
      '감정평가 107억원',
      '보령수협',
      '더피플종합건설(주)',
      '경매개시일 25.8.13,  배당종기일 25.10.28',
      '1차 26.6.2 97억(유찰) → 2차 26.7.8일 68억(변경)',
      '1차예상 27.2.22 (107억)',
      '2차예상 27.3.29(75억)',
      '3차예상 27.5.3(53억) => 입찰 예상일',
      '배당예상일 27.7.27'
    ].join('\n'),
    evalPyeong: 902,
    exclusive: '',

    appraisal: 10756560000,
    aiPlanet: 10000000000,
    aiPiper: 0,
    minDefense: 0,
    saleExpect: 6500000000,
    nearbyAsk: 9020000000,
    nearbyNote: '주변매물 @440 @813 @772 @988',

    maxClaim: 6000000000,
    salePrice: 6500000000,

    saleClaim: 5500000000,
    principal: 4800000000,
    prepaid: 0,
    agreedInterest: 700000000,
    overdueRate: 8,
    overdueDays: 289,

    calcDate: '26-10-01',
    buyPlanDate: '26-10-25',
    balanceDate: '26-11-24',
    auctionStart: '25-08-13',
    dividendClose: '25-10-28',
    round1: '27-02-22',
    round2: '27-03-29',
    round3: '27-05-03',
    round3Bid: 5270714400,
    dividendDate: '27-07-17',

    pledgeRatio: 75,
    pledgeRate: 8,

    seniorMemo: 50000000,
    seniorSettle: 50000000,
    execCost: 0,

    purchaseCost: 4800000000,
    transferCost: 30000000,
    preCost: 0,
    postCost: 100000000

  };

  var MONEY = ['appraisal', 'aiPlanet', 'aiPiper', 'minDefense', 'saleExpect', 'nearbyAsk',
    'maxClaim', 'salePrice', 'saleClaim', 'principal', 'prepaid', 'agreedInterest',
    'round3Bid', 'seniorMemo', 'seniorSettle', 'execCost',
    'purchaseCost', 'transferCost', 'preCost', 'postCost'];

  var LSKEY = 'renpl.nplsheet.v1';

  // ────────────────────────────── 계산
  function num(v) {
    if (typeof v === 'number') return v;
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/[,\s원%]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function won(v) { return Math.round(num(v)); }
  function fmt(v) { return (Math.round(num(v)) || 0).toLocaleString('ko-KR'); }
  function pct(v) { return (Math.round(num(v) * 1000) / 10).toLocaleString('ko-KR') + '%'; }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function parseDate(s) {
    var t = String(s || '').trim();
    if (!t) return null;
    var m = t.match(/^(\d{2,4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/);
    if (!m) return null;
    var y = parseInt(m[1], 10); if (y < 100) y += 2000;
    var d = new Date(Date.UTC(y, parseInt(m[2], 10) - 1, parseInt(m[3], 10)));
    return isNaN(d.getTime()) ? null : d;
  }
  function daysBetween(a, b) {
    var x = parseDate(a), y = parseDate(b);
    if (!x || !y) return 0;
    return Math.round((y.getTime() - x.getTime()) / 86400000);
  }
  function yy(s) {
    var d = parseDate(s);
    if (!d) return String(s || '-');
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return String(d.getUTCFullYear()).slice(2) + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }

  function compute(st) {
    var principal = won(st.principal);
    var overdueRate = num(st.overdueRate) / 100;
    var overdueDays = Math.max(0, num(st.overdueDays));
    var overdueInterest = Math.round(principal * overdueRate * overdueDays / 365);
    var claimRight = principal + won(st.prepaid) + won(st.agreedInterest) + overdueInterest;
    var monthlyClaim = Math.round(principal * overdueRate / 12);

    var maxClaim = won(st.maxClaim), salePrice = won(st.salePrice);
    var cands = [maxClaim, claimRight, salePrice].filter(function (v) { return v > 0; });
    var distBase = cands.length ? Math.min.apply(null, cands) : 0;

    var investDays = Math.max(0, daysBetween(st.balanceDate, st.dividendDate));

    var loan = Math.round(principal * Math.max(0, num(st.pledgeRatio)) / 100);
    var purchaseCost = won(st.purchaseCost);
    var purchaseCash = purchaseCost - loan;
    var pledgeRate = num(st.pledgeRate) / 100;
    var pledgeInterest = Math.round(loan * pledgeRate * investDays / 365);
    var pledgeMonthly = Math.round(loan * pledgeRate / 12);

    var incomeSub = distBase - won(st.seniorSettle) - won(st.execCost);
    var costSub = purchaseCost + pledgeInterest + won(st.transferCost) + won(st.preCost) + won(st.postCost);
    var profit = incomeSub - costSub;
    var cashInvest = purchaseCash + pledgeInterest + won(st.transferCost) + won(st.preCost);
    var roiCash = cashInvest ? profit / cashInvest : 0;
    var roiCost = purchaseCost ? profit / purchaseCost : 0;
    var annualCash = investDays ? roiCash * 365 / investDays : 0;
    var pp = Math.max(0, num(st.evalPyeong));
    var per = function (v) { return pp > 0 && num(v) > 0 ? Math.round(num(v) / pp) : null; };

    return {
      // 채권원금·매입원가가 아직 없으면 0원짜리 표를 '계산 결과'처럼 보여 주지 않습니다.
      blank: !(principal > 0 || purchaseCost > 0),
      overdueInterest: overdueInterest, claimRight: claimRight, monthlyClaim: monthlyClaim,
      distBase: distBase, investDays: investDays, loan: loan, purchaseCash: purchaseCash,
      pledgeInterest: pledgeInterest, pledgeMonthly: pledgeMonthly,
      incomeSub: incomeSub, costSub: costSub, profit: profit, cashInvest: cashInvest,
      roiCash: roiCash, roiCost: roiCost, annualCash: annualCash,
      purchasePct: principal ? purchaseCost / principal : 0,
      pp: pp,
      per: {
        appraisal: per(st.appraisal), aiPlanet: per(st.aiPlanet), aiPiper: per(st.aiPiper),
        minDefense: per(st.minDefense), saleExpect: per(st.saleExpect), nearbyAsk: per(st.nearbyAsk),
        maxClaim: per(maxClaim), claimRight: per(claimRight), salePrice: per(salePrice)
      }
    };
  }

  function fresh() {
    var s = {};
    Object.keys(SAMPLE).forEach(function (k) { s[k] = SAMPLE[k]; });
    s.images = { map: '', photo: '', plan: '' };
    return s;
  }

  // ────────────────────────────── 스타일
  var CSS = [
    '.nps-blank{grid-column:1/-1;margin:0 0 8px;padding:8px 10px;border-radius:7px;background:#FFF7ED;border:1px solid #FED7AA;color:#9A3412;font-size:10.5px;font-weight:700;line-height:1.55}',
    '.nps-blank b{font-weight:900}',
    '.nps-wrap{--nps-line:#475569;--nps-ink:#111827;--nps-soft:#475569;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:var(--nps-ink)}',
    '.nps-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px}',
    '.nps-bar button{height:38px;padding:0 14px;border-radius:8px;border:1px solid #94A3B8;background:#FFFFFF;font-size:13.5px;font-weight:800;color:#0F2A24;cursor:pointer}',
    '.nps-bar button:hover{background:#F0FDF4;border-color:#15803D}',
    '.nps-bar button.pri{background:#15803D;border-color:#15803D;color:#fff}',
    '.nps-bar button.pri:hover{background:#116B32}',
    '.nps-bar .sp{flex:1}',
    '.nps-bar .hint{font-size:12px;color:#475569;font-weight:700}',
    '.nps-paper{background:#FFFFFF;border:1px solid #94A3B8;padding:6mm 5mm 5mm;max-width:210mm;margin:0 auto;box-shadow:0 8px 28px rgba(15,23,42,.10);font-size:13px}',
    '.nps-title{text-align:center;font-size:19px;font-weight:900;letter-spacing:-.02em;border:1.5px solid var(--nps-line);background:#F1F5F9;color:#0F172A;padding:6px 8px;line-height:1.3}',
    '.nps-title input{width:100%;border:0;background:transparent;text-align:center;font:inherit;color:inherit;outline:none}',
    '.nps-sub{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;color:#1E293B;padding:4px 2px 5px}',
    '.nps-sub input{border:0;border-bottom:1px dotted #94A3B8;background:transparent;font:inherit;color:inherit;width:62px;text-align:center;outline:none}',
    '.nps-cols{display:grid;grid-template-columns:69mm 55mm 69mm;gap:2.2mm;align-items:start}',
    '.nps-col{display:flex;flex-direction:column;gap:2.4mm;min-width:0}',
    '.nps-box{border:1px solid var(--nps-line);background:#FFFFFF}',
    '.nps-h{background:#F1F5F9;border-bottom:1.5px solid var(--nps-line);color:#0F172A;text-align:center;font-size:13.5px;font-weight:900;padding:4px 4px;line-height:1.25}',
    '.nps-h.l{text-align:left}',
    '.nps-row{display:grid;grid-template-columns:1fr 25mm;align-items:center;gap:4px;font-size:13px;line-height:1.45;padding:3px 6px;border-bottom:1px solid #E2E8F0;min-height:23px}',
    '.nps-row>*:last-child{justify-self:end;text-align:right}',
    '.nps-row:last-child{border-bottom:0}',
    '.nps-row .lb{font-weight:700;color:#1E293B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.nps-row .lb b{font-weight:900;color:#0F172A}',
    '.nps-row .v{font-weight:800;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:#111827}',
    '.nps-row .v.r{color:#B91C1C}',
    '.nps-row .v.b{color:#1D4ED8}',
    '.nps-row .v.g{color:#047857}',
    '.nps-row .v.n{font-weight:700;color:#334155}',
    '.nps-tr{display:grid;grid-template-columns:1fr 24mm 17mm;align-items:center;font-size:13px;line-height:1.45;padding:3px 4px;border-bottom:1px solid #E2E8F0;min-height:23px}',
    '.nps-tr:last-child{border-bottom:0}',
    '.nps-tr .lb{font-weight:700;color:#1E293B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.nps-tr .v{text-align:right;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;color:#111827}',
    '.nps-tr .v.n{font-weight:700;color:#334155;font-size:11.5px}',
    '.nps-tr .v.r{color:#B91C1C}',
    '.nps-tr .nps-in{width:23mm}',
    '.nps-tr.hl-blue{background:#DBEAFE}',
    '.nps-tr.hl-salmon{background:#FFE4E6}',
    '.nps-h.split{display:grid;grid-template-columns:1fr 17mm;padding:0}',
    '.nps-h.split span{padding:4px 4px;text-align:center;border-left:1.5px solid var(--nps-line)}',
    '.nps-h.split span:first-child{border-left:0}',
    '.nps-row.big{font-size:14px}',
    '.nps-row.big .lb,.nps-row.big .v{font-weight:900}',
    '.nps-row.tot{background:#F1F5F9;border-top:1.5px solid var(--nps-line);font-size:14px}',
    '.nps-row.tot .lb,.nps-row.tot .v{font-weight:900;color:#0F172A}',
    '.nps-row.hl-blue{background:#DBEAFE}',
    '.nps-row.hl-pink{background:#FCE7F3}',
    '.nps-row.hl-yellow{background:#FEF3C7}',
    '.nps-row.hl-salmon{background:#FFE4E6}',
    '.nps-row.hl-green{background:#DCFCE7;border-top:1.5px solid #047857;border-bottom:1.5px solid #047857}',
    '.nps-row.hl-orange{background:#FFEDD5;border-top:1.5px solid #C2410C;border-bottom:1.5px solid #C2410C}',
    '.nps-note{font-size:11px;color:#B91C1C;line-height:1.45;padding:3px 5px;font-weight:800}',
    '.nps-note b{color:#B91C1C}',
    '.nps-two{display:grid;grid-template-columns:1fr auto;align-items:center}',
    '.nps-in{border:0;background:#FFFDF5;font:inherit;font-weight:800;text-align:right;width:25mm;min-width:0;color:#111827;outline:none;border-bottom:1px dotted #64748B;font-variant-numeric:tabular-nums;padding:1px 2px}',
    '.nps-in:focus{background:#FEF9C3;border-bottom:2px solid #15803D}',
    '.nps-in.wide{width:100%;text-align:left}',
    '.nps-in.mid{width:100%;text-align:left}',
    '.nps-in.tiny{width:26mm}',
    '.nps-ov{overflow:hidden;width:100%;border:0;border-bottom:1px solid #E2E8F0;background:#FFFFFF;font-family:inherit;font-size:12.5px;line-height:1.45;color:#111827;padding:5px 6px;resize:vertical;min-height:66mm;outline:none;display:block;font-weight:600}',
    '.nps-ov:focus{background:#FFFDF5}',
    '.nps-caption{font-size:11px;color:#475569;padding:2px 5px 3px;line-height:1.35;font-weight:700}',
    '.nps-row .nps-in{text-align:right}',
    '.nps-pct{font-size:12px;color:#B91C1C;font-weight:900}',
    '.nps-media{display:grid;grid-template-columns:1fr 1fr;gap:2.4mm;margin-top:2.4mm}',
    '.nps-ph{position:relative;border:1.5px solid var(--nps-line);background:#F8FAFC;height:44mm;display:flex;align-items:center;justify-content:center;overflow:hidden}',
    '.nps-ph.tall{height:80mm}',
    '.nps-ph img{width:100%;height:100%;object-fit:cover;display:block}',
    '.nps-ph .empty{font-size:12.5px;color:#64748B;text-align:center;line-height:1.65;padding:8px;font-weight:700}',
    '.nps-ph .cap{position:absolute;left:0;bottom:0;background:#0F2A24;color:#fff;font-size:11px;font-weight:800;padding:2px 8px}',
    '.nps-ph .pick{position:absolute;right:5px;top:5px;background:#FFFFFF;border:1px solid #94A3B8;border-radius:5px;font-size:11px;font-weight:800;padding:2px 7px;color:#0F2A24;cursor:pointer;display:none}',
    '.nps-ph:hover .pick{display:block}',
    '.nps-ph input[type=file]{display:none}',
    '.nps-side{display:flex;flex-direction:column;gap:2.4mm}',
    '.nps-side .nps-ph{height:38mm}',
    '.nps-foot{font-size:10.5px;color:#475569;margin-top:2mm;line-height:1.45;display:flex;justify-content:space-between;gap:6px;font-weight:600}',
    '@media screen and (max-width:820px){',
    '.nps-paper{max-width:none;padding:10px}',
    '.nps-cols{display:block}',
    '.nps-col{margin-bottom:10px}',
    '.nps-media{display:block}',
    '.nps-ph,.nps-ph.tall{height:160px;margin-bottom:8px}',
    '}',
    '@media print{',
    '@page{size:A4 portrait;margin:6mm}',
    '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.nps-bar{display:none!important}',
    '.nps-paper{border:0;box-shadow:none;max-width:none;margin:0;padding:0}',
    '.nps-in{border-bottom:0;background:transparent}',
    '.nps-ov{border:1px solid #475569}',
    '.nps-ph{height:26mm}',
    '.nps-ph.tall{height:54mm}',
    '.nps-side .nps-ph{height:25mm}',
    '.nps-ph .pick{display:none!important}',
    '}'
  ].join('\n');

  function styleTag() {
    if (document.getElementById('nps-style')) return;
    var st = document.createElement('style');
    st.id = 'nps-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ────────────────────────────── 렌더
  var state = null;
  var rootEl = null;
  var mode = 'edit';

  function v(k, kind, cls) {
    var raw = state[k];
    var txt = kind === 'text' ? String(raw === undefined || raw === null ? '' : raw) : fmt(raw);
    if (mode === 'static') return '<span class="v ' + (cls || '') + '">' + esc(txt) + '</span>';
    return '<input class="nps-in ' + (cls || '') + '" data-k="' + k + '" inputmode="' +
      (kind === 'text' ? 'text' : 'decimal') + '" value="' + esc(txt) + '">';
  }
  function vm(k, cls) {
    if (num(state[k]) === 0) {
      if (mode === 'static') return '<span class="v n">-</span>';
      return '<input class="nps-in ' + (cls || '') + '" data-k="' + k + '" inputmode="decimal" placeholder="-" value="">';
    }
    return v(k, 'money', cls);
  }
  function out(k, cls) { return '<span class="v ' + (cls || '') + '" data-out="' + k + '">-</span>'; }
  function row(cls, label, inner) {
    return '<div class="nps-row ' + (cls || '') + '"><span class="lb">' + label + '</span>' + inner + '</div>';
  }
  function tblRow(label, valHtml, perHtml, cls) {
    return '<div class="nps-tr ' + (cls || '') + '"><span class="lb">' + label + '</span>' +
      valHtml + perHtml + '</div>';
  }

  function paperHtml() {
    var st = state;
    return '' +
      '<div class="nps-title">' +
      (mode === 'static' ? esc(st.title) : '<input data-k="title" value="' + esc(st.title) + '">') +
      '</div>' +
      '<div class="nps-sub"><span>' + (mode === 'static' ? '작성일 ' + esc(yy(st.written))
        : '작성일 <input data-k="written" value="' + esc(st.written) + '">') +
      '</span><span>(단위 원)</span></div>' +
      (mode === 'static' ? '' : '<div class="nps-blank" data-blank="1" style="display:none">채권원금(또는 매입원가)을 입력하면 <b>배당기준가·수익·수익성</b>이 계산됩니다. 입력 전에는 숫자를 <b>—</b>로 비워 둡니다(0원은 계산 결과가 아닙니다).</div>') +

      '<div class="nps-cols">' +

      /* ── 1열 ─────────────────────────────── */
      '<div class="nps-col">' +

      '<div class="nps-box">' +
      '<div class="nps-h">채권담보개요</div>' +
      (mode === 'static'
        ? '<div style="font-size:12.5px;line-height:1.45;padding:5px 6px;white-space:pre-wrap;min-height:66mm;font-weight:600">' + esc(st.overview) + '</div>'
        : '<textarea class="nps-ov" data-k="overview">' + esc(st.overview) + '</textarea>') +
      '<div class="nps-tr" style="border-top:1px solid var(--nps-line);grid-template-columns:24mm 1fr 1fr">' +
      '<span class="lb">평가기준</span><span class="v">' + v('evalPyeong', 'num', '') + '</span>' +
      '<span class="v n">전용 ' + (mode === 'static' ? esc(st.exclusive || '-') : '<input class="nps-in" data-k="exclusive" value="' + esc(st.exclusive || '') + '" placeholder="㎡" style="width:13mm">') + '</span>' +
      '</div>' +
      '</div>' +

      '<div class="nps-box">' +
      '<div class="nps-h split"><span>매각가예측</span><span>평당가</span></div>' +
      tblRow('감정가', v('appraisal', 'money', ''), out('pappraisal', 'n'), '') +
      tblRow('AI가(플래닛)', v('aiPlanet', 'money', ''), out('paiplanet', 'n'), '') +
      tblRow('AI가(파이퍼)', vm('aiPiper', ''), out('paipiper', 'n'), '') +
      tblRow('최저방어가', vm('minDefense', ''), out('pmindefense', 'n'), '') +
      tblRow('<b>매각예상가</b>', v('saleExpect', 'money', 'r'), out('psaleexpect', 'n'), 'hl-blue') +
      tblRow('주변 호가', v('nearbyAsk', 'money', ''), out('pnearbyask', 'r'), '') +
      '<div class="nps-caption" style="border-top:1px solid #e4e4e4"><input class="nps-in wide" data-k="nearbyNote" value="' + esc(st.nearbyNote) + '"></div>' +
      '</div>' +

      '<div class="nps-box">' +
      '<div class="nps-h split"><span>배당기준가</span><span>평당가</span></div>' +
      tblRow('<span class="v b" style="font-weight:800">채권최고금액</span>', v('maxClaim', 'money', 'b'), out('pmaxclaim', 'n'), '') +
      tblRow('<b>채권권리가액</b>', out('claimRight', 'r'), out('pclaimright', 'n'), 'hl-salmon') +
      tblRow('매도가(경락가)', v('salePrice', 'money', ''), out('psaleprice', 'n'), '') +
      '</div>' +

      '</div>' +

      /* ── 2열 ─────────────────────────────── */
      '<div class="nps-col">' +

      '<div class="nps-box">' +
      '<div class="nps-h">매각채권</div>' +
      row('', '<span class="v r" style="font-weight:800">매각채권</span>', v('saleClaim', 'money', 'r')) +
      row('', '채권원금', v('principal', 'money', 'r')) +
      row('', '가지급금', v('prepaid', 'money', '')) +
      row('', '이자', v('agreedInterest', 'money', '')) +
      row('', '연체이율', '<span style="display:flex;align-items:center;gap:2px">' + v('overdueRate', 'num', '') + '<span class="nps-pct">%</span></span>') +
      row('', '연체일수', '<span style="display:flex;align-items:center;gap:2px">' + v('overdueDays', 'num', '') + '<span class="nps-pct">일</span></span>') +
      row('', '연체이자', out('overdueInterest', 'r')) +
      '</div>' +
      '<div class="nps-caption" style="padding:0 2px">채권원금 월이자 <b data-out="monthlyClaim">-</b></div>' +

      '<div class="nps-box">' +
      '<div class="nps-h">일정</div>' +
      row('', '채권계산기준일', v('calcDate', 'text', 'r')) +
      row('', '채권매입예정일', v('buyPlanDate', 'text', '')) +
      row('hl-blue', '<b>채권잔금일</b>', v('balanceDate', 'text', 'r')) +
      row('', '경매개시일', v('auctionStart', 'text', '')) +
      row('', '배당종기일', v('dividendClose', 'text', '')) +
      row('', '1차경매일', v('round1', 'text', '')) +
      row('', '2차경매일', v('round2', 'text', '')) +
      row('', '3차경매일(추정)', v('round3', 'text', '')) +
      row('hl-pink', '(3차 최저입찰가)', v('round3Bid', 'money', '')) +
      row('hl-blue', '<b>배당예정일</b>', v('dividendDate', 'text', 'r')) +
      '</div>' +
      '<div class="nps-caption" style="padding:0 2px">질권대출금/원금 비율 : <b class="nps-pct" data-out="pledgeRatioTxt">75%</b></div>' +

      '<div class="nps-box">' +
      '<div class="nps-h">질권대출</div>' +
      row('hl-yellow', '<b>질권대출금</b>', out('loan', '')) +
      row('', '채권매입현금', out('purchaseCash', '')) +
      row('', '질권이율', '<span style="display:flex;align-items:center;gap:2px">' + v('pledgeRate', 'num', '') + '<span class="nps-pct">%</span></span>') +
      '<div class="nps-caption" style="border-top:1px solid #e4e4e4">비율 <input class="nps-in tiny" data-k="pledgeRatio" inputmode="decimal" value="' + fmt(st.pledgeRatio) + '"> % (원금 기준)</div>' +
      '</div>' +

      '</div>' +

      /* ── 3열 ─────────────────────────────── */
      '<div class="nps-col">' +

      '<div class="nps-box">' +
      '<div class="nps-h">수입</div>' +
      row('hl-salmon', '<b class="v b">배당기준가</b>', out('distBase', 'r')) +
      row('', '선순위(예상)', v('seniorMemo', 'money', 'g')) +
      row('', '(-)선순위 정산금', v('seniorSettle', 'money', 'r')) +
      row('', '(-)경매비용', v('execCost', 'money', '')) +
      row('tot', '수입소계', out('incomeSub', '')) +
      '<div class="nps-note"><b>** 선순위는 예상</b><br><b>** 유치권, 유치권 조사, 전세권·전입·전출 조사</b></div>' +
      '</div>' +

      '<div class="nps-box">' +
      '<div class="nps-h">지출</div>' +
      row('hl-orange', '<b>매입원가</b><span class="nps-caption" style="padding:0 0 0 3px">(원금 <span data-out="purchasePct">100</span>%)</span>', v('purchaseCost', 'money', 'r')) +
      row('', '(+ )질권이자', out('pledgeInterest', '')) +
      row('', '(+ )이전비용', v('transferCost', 'money', '')) +
      row('', '(+ )선 지출비용', v('preCost', 'money', '')) +
      row('hl-green', '<b>(+ )후 지출비용</b>', v('postCost', 'money', '')) +
      row('tot', '지출소계', out('costSub', '')) +
      '</div>' +
      '<div class="nps-caption" style="display:flex;justify-content:space-between;padding:0 3px">' +
      '<span>질권대출 월이자</span><b data-out="pledgeMonthly2">-</b></div>' +

      '<div class="nps-box">' +
      '<div class="nps-h">수익</div>' +
      row('hl-salmon', '<b class="v r">수익(수입-지출)</b>', out('profit', 'r')) +
      '</div>' +

      '<div class="nps-box">' +
      '<div class="nps-h">수익성계산</div>' +
      row('hl-yellow', '<b>현금투자금</b>', out('cashInvest', '')) +
      row('hl-blue', '<b class="v r">수익성(현금대비)</b>', out('roiCashTxt', 'r')) +
      row('', '수익성(원가대비)', out('roiCostTxt', '')) +
      row('', '현금대비년수익성', out('annualCashTxt', 'r')) +
      row('', '투자일', '<span><b data-out="investDays2">-</b>일</span>') +
      '</div>' +

      '</div>' +
      '</div>' +

      mediaHtml() +
      '<div class="nps-foot"><span>LLANO DISCOVERY · RE:NPL Pro — 법원 매각표 양식 NPL 1장 계산기 (입력값 기준 자동 계산)</span>' +
      '<span>감정가·채권·일정은 대법원 경매정보·등기부·채권계산서로 확인하세요.</span></div>';
  }

  function mediaHtml() {
    var imgs = state.images || {};
    var ph = function (k, label, cls) {
      return '<div class="nps-ph ' + (cls || '') + '" data-ph="' + k + '">' +
        (imgs[k] ? '<img src="' + imgs[k] + '" alt="' + label + '">' :
          '<div class="empty">' + label + '<br>클릭해서 이미지 넣기<br><span style="font-size:7pt">(지도·지적도 / 건물 사진 / 평면도)</span></div>') +
        '<span class="cap">' + label + '</span>' +
        (mode === 'static' ? '' : '<label class="pick">사진 바꾸기<input type="file" accept="image/*" data-img="' + k + '"></label>') +
        '</div>';
    };
    return '<div class="nps-media">' +
      ph('map', '지도 · 지적도', 'tall') +
      '<div class="nps-side">' + ph('photo', '건물 사진') + ph('plan', '평면도') + '</div>' +
      '</div>';
  }

  function mount(el, opts) {
    opts = opts || {};
    styleTag();
    rootEl = el;
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(LSKEY) || 'null'); } catch (e) { saved = null; }
    state = fresh();
    if (saved && opts.keepSaved !== false) {
      Object.keys(saved).forEach(function (k) { if (k !== 'images' && saved[k] !== undefined) state[k] = saved[k]; });
    }
    if (opts.seed) Object.keys(opts.seed).forEach(function (k) { state[k] = opts.seed[k]; });
    mode = 'edit';
    el.innerHTML =
      '<div class="nps-wrap">' +
      '<div class="nps-bar">' +
      '<button type="button" class="pri" data-nps="print">🖨️ A4 1장 인쇄 / PDF 저장</button>' +
      '<button type="button" data-nps="save">💾 HTML 저장</button>' +
      '<button type="button" data-nps="sample">📑 용인 천리 샘플 불러오기</button>' +
      '<button type="button" data-nps="reset">초기화</button>' +
      '<button type="button" data-nps="copy">요약 복사</button>' +
      '<span class="sp"></span><span class="hint">입력칸을 고치면 1원 단위로 바로 다시 계산합니다</span>' +
      '</div>' +
      '<div class="nps-paper" id="nps-paper">' + paperHtml() + '</div>' +
      '</div>';
    paint();
    bind(el);
    fitOverview(el);
    return { state: state, compute: function () { return compute(state); }, refresh: paint };
  }

  function fitOverview(scope) {
    var ta = (scope || rootEl || document).querySelector('.nps-ov');
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + 2) + 'px';
  }

  function bind(el) {
    el.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.k) {
        state[t.dataset.k] = t.value;
        if (t.classList && t.classList.contains('nps-ov')) fitOverview(rootEl);
        paint();
      }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.type === 'file' && t.dataset.img) {
        var f = t.files && t.files[0];
        if (!f) return;
        if (f.size > 6 * 1024 * 1024) { alert('이미지는 6MB 이하로 넣어 주세요.'); return; }
        var fr = new FileReader();
        var key = t.dataset.img;
        fr.onload = function () {
          state.images[key] = String(fr.result || '');
          var phBox = el.querySelector('[data-ph="' + key + '"]');
          if (phBox) {
            var old = phBox.querySelector('img');
            if (old) old.src = state.images[key];
            else {
              var e2 = phBox.querySelector('.empty');
              if (e2) e2.remove();
              var im = document.createElement('img');
              im.src = state.images[key]; im.alt = key;
              phBox.insertBefore(im, phBox.firstChild);
            }
          }
        };
        fr.readAsDataURL(f);
      }
      if (t.dataset && t.dataset.k && /money|num/.test(t.getAttribute('inputmode') || '')) {
        var now = fmt(t.value);
        if (now !== t.value && document.activeElement !== t) t.value = now;
      }
    });
    el.addEventListener('blur', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.k && (t.getAttribute('inputmode') === 'decimal')) {
        t.value = fmt(t.value);
        state[t.dataset.k] = t.value;
        paint();
      }
    }, true);
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-nps]') : null;
      if (b) { action(b.dataset.nps); return; }
      var ph = e.target.closest ? e.target.closest('.nps-ph') : null;
      if (ph && mode === 'edit') {
        var inp = ph.querySelector('input[type=file]');
        if (inp && e.target.tagName !== 'INPUT') inp.click();
      }
    });
  }

  function action(kind) {
    if (kind === 'sample') {
      var keep = state.images;
      state = fresh();
      state.images = keep || { map: '', photo: '', plan: '' };
      rerender();
      toast('ok', '용인 천리 샘플을 불러왔습니다', 'PDF와 같은 숫자로 계산됩니다.');
    } else if (kind === 'reset') {
      state = fresh();
      rerender();
    } else if (kind === 'print') {
      printSheet();
    } else if (kind === 'save') {
      saveHtml();
    } else if (kind === 'copy') {
      copySummary();
    }
  }

  function rerender() {
    if (!rootEl) return;
    var paper = rootEl.querySelector('#nps-paper');
    if (paper) paper.innerHTML = paperHtml();
    fitOverview(rootEl);
    paint();
    save();
  }

  function toast(kind, title, msg) {
    if (typeof global.__toast === 'function') { global.__toast(kind, title, msg); return; }
    if (kind === 'error') { alert(title + '\n' + (msg || '')); }
  }

  function save() {
    try {
      var copy = {};
      Object.keys(state).forEach(function (k) { if (k !== 'images') copy[k] = state[k]; });
      localStorage.setItem(LSKEY, JSON.stringify(copy));
    } catch (e) { /* 저장 실패는 무시 — 화면 계산은 계속 */ }
  }

  // ────────────────────────────── 갱신(paint)
  function paint() {
    if (!rootEl) return;
    paintInto(rootEl, compute(state));
    save();
  }

  function paintInto(container, r) {
    var set = function (k, txt) {
      var nodes = container.querySelectorAll('[data-out="' + k + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].textContent = txt;
    };
    set('claimRight', fmt(r.claimRight));
    set('overdueInterest', fmt(r.overdueInterest));
    set('monthlyClaim', fmt(r.monthlyClaim));
    set('loan', fmt(r.loan));
    set('purchaseCash', fmt(r.purchaseCash));
    set('pledgeMonthly', fmt(r.pledgeMonthly));
    set('pledgeMonthly2', fmt(r.pledgeMonthly));
    set('investDays', String(r.investDays));
    set('investDays2', String(r.investDays));
    set('distBase', fmt(r.distBase));
    set('incomeSub', fmt(r.incomeSub));
    set('pledgeInterest', fmt(r.pledgeInterest));
    set('costSub', fmt(r.costSub));
    set('profit', fmt(r.profit));
    set('cashInvest', fmt(r.cashInvest));
    set('roiCashTxt', Math.round(r.roiCash * 100) + '%');
    set('roiCostTxt', Math.round(r.roiCost * 100) + '%');
    set('annualCashTxt', Math.round(r.annualCash * 100) + '%');
    set('purchasePct', String(Math.round(r.purchasePct * 100)));
    set('pledgeRatioTxt', fmt(state.pledgeRatio) + '%');
    var perTxt = function (x) { return x === null ? '-' : fmt(x); };
    set('pappraisal', perTxt(r.per.appraisal));
    set('paiplanet', perTxt(r.per.aiPlanet));
    set('paipiper', perTxt(r.per.aiPiper));
    set('pmindefense', perTxt(r.per.minDefense));
    set('psaleexpect', perTxt(r.per.saleExpect));
    set('pnearbyask', perTxt(r.per.nearbyAsk));
    set('pmaxclaim', perTxt(r.per.maxClaim));
    set('pclaimright', perTxt(r.per.claimRight));
    set('psaleprice', perTxt(r.per.salePrice));
    var noteEl = container.querySelector('[data-blank]');
    if (noteEl) noteEl.style.display = r.blank ? 'block' : 'none';
    if (r.blank) {
      ['claimRight', 'overdueInterest', 'monthlyClaim', 'loan', 'purchaseCash', 'pledgeMonthly', 'pledgeMonthly2',
        'distBase', 'incomeSub', 'pledgeInterest', 'costSub', 'profit', 'cashInvest',
        'roiCashTxt', 'roiCostTxt', 'annualCashTxt', 'purchasePct',
        'pappraisal', 'paiplanet', 'paipiper', 'pmindefense', 'psaleexpect', 'pnearbyask',
        'pmaxclaim', 'pclaimright', 'psaleprice'].forEach(function (k) { set(k, '—'); });
    }
    var flags = rootEl.querySelectorAll('[data-flag]');
    for (var j = 0; j < flags.length; j++) {
      var f = flags[j];
      if (r.blank) { f.textContent = '—'; f.className = 'nps-flag'; continue; }
      f.textContent = r[f.dataset.flag] < 0 ? '손실' : '이익';
      f.className = 'nps-flag ' + (r[f.dataset.flag] < 0 ? 'down' : 'up');
    }
  }

  // ────────────────────────────── 인쇄 · 저장
  function staticHtml() {
    var old = mode;
    mode = 'static';
    var tmp = document.createElement('div');
    tmp.innerHTML = paperHtml();
    paintInto(tmp, compute(state));
    var body = tmp.innerHTML;
    mode = old;
    return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc((state.title || 'NPL 1장 계산서')) + '</title>' +
      '<style>html,body{margin:0;padding:0;background:#fff}' + CSS + '</style></head>' +
      '<body><div class="nps-paper">' + body + '</div></body></html>';
  }

  function printSheet() {
    var html = staticHtml();
    var fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:198mm;height:290mm;border:0';
    document.body.appendChild(fr);
    var d = fr.contentWindow.document;
    d.open(); d.write(html); d.close();
    var done = function () {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { /* 무시 */ }
      setTimeout(function () { if (fr.parentNode) fr.parentNode.removeChild(fr); }, 60000);
    };
    if (fr.contentWindow.document.readyState === 'complete') setTimeout(done, 250);
    else fr.onload = function () { setTimeout(done, 250); };
  }

  function saveHtml() {
    var html = staticHtml();
    var blob = new Blob(['\ufeff' + html], { type: 'text/html;charset=utf-8' });
    var a = document.createElement('a');
    var d = new Date();
    var name = 'NPL_1장계산서_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.html';
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('ok', 'HTML로 저장했습니다', name + ' — 브라우저에서 열어 인쇄할 수 있습니다.');
  }

  function copySummary() {
    var r = compute(state);
    var text = [
      '[NPL 1장 계산서] ' + (state.title || ''),
      '채권원금 ' + fmt(state.principal) + ' · 채권권리가액 ' + fmt(r.claimRight) + ' · 배당기준가 ' + fmt(r.distBase),
      '매입원가 ' + fmt(state.purchaseCost) + ' · 질권이자 ' + fmt(r.pledgeInterest) + ' · 지출소계 ' + fmt(r.costSub),
      '수입소계 ' + fmt(r.incomeSub) + ' · 순수익 ' + fmt(r.profit),
      '현금투자금 ' + fmt(r.cashInvest) + ' · 수익성(현금) ' + Math.round(r.roiCash * 100) + '% / (원가) ' + Math.round(r.roiCost * 100) + '% · 연 ' + Math.round(r.annualCash * 100) + '% · 투자일 ' + r.investDays + '일',
      '※ 감정가·채권·일정은 법원 매각공고·등기부·채권계산서로 확인하세요.'
    ].join('\n');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('ok', '요약을 복사했습니다', '메일·메시지에 붙여넣으세요.'); }, function () {});
    else toast('ok', '요약', text);
  }

  var API = {
    SAMPLE: SAMPLE, compute: compute, mount: mount, fresh: fresh, staticHtml: staticHtml,
    printSheet: printSheet, saveHtml: saveHtml, styleTag: styleTag,
    get state() { return state; },
    setState: function (patch) {
      Object.keys(patch || {}).forEach(function (k) { state[k] = patch[k]; });
      rerender();
    }
  };
  global.NPLSheet = API;
  if (global.REP) global.REP.nplSheet = API;
})(typeof window !== 'undefined' ? window : globalThis);
