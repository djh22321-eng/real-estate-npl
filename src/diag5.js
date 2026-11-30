/* LLANO — 주소·사건번호 1초 원스톱 진단: 5종 유형별 자동계산 양식
   경매 · NPL · 부동산 개발 · 매수 · 매도
   ─────────────────────────────────────────────────────────────
   · 유형 버튼을 누르면 그 유형의 1장 분석표가 표준 예시값으로 바로 만들어집니다.
   · 주소를 넣으면 Cloudflare Worker(llano-api)를 통해 국토부 실거래가·건축물대장·
     온비드 공매를 실제로 조회해 대지면적·연면적·용적률/건폐율·용도·주변 시세를 자동으로 채웁니다.
   · 자동 조회가 안 되는 항목(대법원 경매 감정가 등)은 직접 고치면 1원 단위로 다시 계산합니다.
   · NPL 유형은 nplsheet.js 의 법원 매각표 PDF 양식 계산기를 그대로 씁니다. */
(function (global) {
  'use strict';
  var doc = global.document;

  function n(v) {
    if (typeof v === 'number') return v;
    var x = parseFloat(String(v === undefined || v === null ? '' : v).replace(/[,\s원%㎡평]/g, ''));
    return isNaN(x) ? 0 : x;
  }
  function won(v) { return Math.round(n(v)); }
  function fmt(v) { return (Math.round(n(v)) || 0).toLocaleString('ko-KR'); }
  function fmt1(v) { var x = n(v); return (Math.round(x * 10) / 10).toLocaleString('ko-KR'); }
  function pct(v) { return (Math.round(n(v) * 1000) / 10).toLocaleString('ko-KR') + '%'; }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today() {
    var d = new Date();
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  var PORTALS = [
    ['대법원 경매정보', 'https://www.courtauction.go.kr/'],
    ['국토부 실거래가', 'https://rt.molit.go.kr/'],
    ['토지이음', 'https://www.eum.go.kr/']
  ];
  function portalHtml() {
    return '<div class="ds-portals"><span class="ds-portals-lb">확인할 곳</span>' +
      PORTALS.map(function (p) {
        return '<a href="' + p[1] + '" target="_blank" rel="noopener">' + p[0] + ' ↗</a>';
      }).join('') + '</div>';
  }

  // ───────────────────────── 공통 필드 정의
  var TYPES = {
    auction: {
      label: '경매', em: '감정가·유찰·낙찰가율',
      desc: '감정가와 유찰 횟수로 최저가를 잡고, 낙찰가율·취득세·명도비까지 넣어 실투자금과 순수익을 계산합니다.',
      fields: [
        { group: '물건·사건', rows: [
          { k: 'caseNo', label: '사건번호', kind: 'text', def: '2026타경105432' },
          { k: 'addr', label: '소재지', kind: 'text', def: '인천 부평구 부평동 123-4' },
          { k: 'use', label: '용도', kind: 'text', def: '다세대주택 84㎡' },
          { k: 'appraisal', label: '감정가', kind: 'money', def: 480000000 },
          { k: 'fails', label: '유찰 횟수', kind: 'num', def: 1, unit: '회' },
          { k: 'cutRate', label: '유찰 저감률', kind: 'num', def: 30, unit: '%' },
          { k: 'bidRate', label: '예상 낙찰가율', kind: 'num', def: 85, unit: '%' }
        ] },
        { group: '권리·비용', rows: [
          { k: 'maxClaim', label: '채권최고액', kind: 'money', def: 360000000 },
          { k: 'senior', label: '선순위 채권·보증금', kind: 'money', def: 0 },
          { k: 'deposit', label: '임차보증금', kind: 'money', def: 0 },
          { k: 'takeDeposit', label: '보증금 인수', kind: 'select', def: 'no', options: [['no', '인수 없음(소멸)'], ['yes', '인수함']] },
          { k: 'taxRate', label: '취득세율', kind: 'num', def: 4.6, unit: '%' },
          { k: 'regRate', label: '등기·이전비율', kind: 'num', def: 1.4, unit: '%' },
          { k: 'evict', label: '명도비', kind: 'money', def: 3000000 },
          { k: 'dd', label: '실사·기타', kind: 'money', def: 1000000 }
        ] },
        { group: '매도·수익', rows: [
          { k: 'market', label: '주변 시세', kind: 'money', def: 460000000 },
          { k: 'saleRatio', label: '매도가(시세 대비)', kind: 'num', def: 95, unit: '%' },
          { k: 'sellFee', label: '매도 수수료', kind: 'num', def: 0.5, unit: '%' },
          { k: 'months', label: '보유 기간', kind: 'num', def: 6, unit: '개월' }
        ] }
      ],
      calc: function (s) {
        var minPrice = won(s.appraisal) * Math.pow(1 - n(s.cutRate) / 100, Math.max(0, n(s.fails)));
        var bid = minPrice * n(s.bidRate) / 100;
        var acq = bid * n(s.taxRate) / 100;
        var reg = bid * n(s.regRate) / 100;
        var deposit = s.takeDeposit === 'yes' ? won(s.deposit) : 0;
        var invest = bid + acq + reg + won(s.evict) + won(s.dd) + deposit;
        var sale = won(s.market) * n(s.saleRatio) / 100;
        var fee = sale * n(s.sellFee) / 100;
        var profit = sale - invest - fee;
        var roi = invest ? profit / invest : 0;
        var months = Math.max(1, n(s.months));
        return {
          kpis: [
            ['최저입찰가', fmt(minPrice), fmt(s.fails) + '회 유찰 · 저감 ' + fmt(s.cutRate) + '%'],
            ['예상 낙찰가', fmt(bid), '낙찰가율 ' + fmt(s.bidRate) + '%'],
            ['실투자금', fmt(invest), deposit ? '보증금 인수 포함' : '보증금 인수 없음'],
            ['예상 순수익', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi * 12 / months)]
          ],
          income: [['예상 매도가', sale], ['임차보증금 승계', 0]],
          cost: [['낙찰가', bid], ['취득세 ' + fmt1(s.taxRate) + '%', acq], ['등기·이전', reg],
            ['명도비', won(s.evict)], ['실사·기타', won(s.dd)], ['인수 보증금', deposit],
            ['매도 수수료', fee]],
          profit: profit, roi: roi, annual: roi * 12 / months,
          notes: []
        };
      }
    },

    npl: { label: 'NPL', em: '채권·질권·배당', desc: '', fields: [] },

    develop: {
      label: '부동산 개발', em: '토지·연면적·분양',
      desc: '대지면적과 용적률로 연면적을 잡고, 토지비·공사비·설계·금융비를 모아 총사업비와 분양수입·사업이익을 계산합니다.',
      fields: [
        { group: '대지·규모', rows: [
          { k: 'addr', label: '소재지', kind: 'text', def: '경기 용인시 처인구 역북동 123' },
          { k: 'zone', label: '용도지역', kind: 'text', def: '제2종일반주거지역' },
          { k: 'land', label: '대지면적', kind: 'num', def: 1000, unit: '㎡' },
          { k: 'far', label: '용적률', kind: 'num', def: 200, unit: '%' },
          { k: 'buildRatio', label: '건폐율', kind: 'num', def: 60, unit: '%' },
          { k: 'use', label: '건축 용도', kind: 'text', def: '공동주택 60세대' }
        ] },
        { group: '사업비', rows: [
          { k: 'landPrice', label: '토지비', kind: 'money', def: 3000000000 },
          { k: 'buildPerPy', label: '공사비(평당)', kind: 'money', def: 4500000 },
          { k: 'designPct', label: '설계·인허가', kind: 'num', def: 5, unit: '%공사비' },
          { k: 'financePct', label: '금융비', kind: 'num', def: 5, unit: '%' },
          { k: 'etcPct', label: '예비비·기타', kind: 'num', def: 3, unit: '%' }
        ] },
        { group: '분양·수익', rows: [
          { k: 'salePerPy', label: '분양가(평당)', kind: 'money', def: 12000000 },
          { k: 'saleRate', label: '분양률', kind: 'num', def: 95, unit: '%' },
          { k: 'months', label: '사업 기간', kind: 'num', def: 30, unit: '개월' }
        ] }
      ],
      calc: function (s) {
        var floorArea = n(s.land) * n(s.far) / 100;
        var floorPy = floorArea / 3.305785;
        var build = floorPy * won(s.buildPerPy);
        var design = build * n(s.designPct) / 100;
        var finance = (won(s.landPrice) + build) * n(s.financePct) / 100;
        var etc = (won(s.landPrice) + build) * n(s.etcPct) / 100;
        var total = won(s.landPrice) + build + design + finance + etc;
        var revenue = floorPy * won(s.salePerPy) * n(s.saleRate) / 100;
        var profit = revenue - total;
        var roi = total ? profit / total : 0;
        var months = Math.max(1, n(s.months));
        return {
          kpis: [
            ['연면적', fmt1(floorArea) + '㎡', '약 ' + fmt1(floorPy) + '평 · 용적률 ' + fmt(s.far) + '%'],
            ['분양수입', fmt(revenue), '분양가 평당 ' + fmt(s.salePerPy) + '원 · 분양률 ' + fmt(s.saleRate) + '%'],
            ['총사업비', fmt(total), '토지비 ' + fmt(s.landPrice) + ' 포함'],
            ['사업이익', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi * 12 / months)]
          ],
          income: [['분양수입', revenue]],
          cost: [['토지비', won(s.landPrice)], ['공사비(' + fmt1(floorPy) + '평)', build],
            ['설계·인허가', design], ['금융비', finance], ['예비비·기타', etc]],
          profit: profit, roi: roi, annual: roi * 12 / months,
          notes: ['용적률·건폐율은 지자체 도시계획 조례에 따라 달라집니다. 토지이음에서 대지의 실제 용도지역·규제를 확인하세요.']
        };
      }
    },

    buy: {
      label: '매수', em: '대출·임대·시세차익',
      desc: '매매가와 LTV로 대출·이자를 잡고, 취득세·등기비를 더해 실투자금을 구한 뒤 월세 수익과 시세차익을 합산합니다.',
      fields: [
        { group: '물건·가격', rows: [
          { k: 'addr', label: '소재지', kind: 'text', def: '서울 강서구 화곡동 456-7' },
          { k: 'use', label: '용도', kind: 'text', def: '아파트 59㎡' },
          { k: 'market', label: '주변 시세', kind: 'money', def: 500000000 },
          { k: 'price', label: '매매가', kind: 'money', def: 460000000 },
          { k: 'taxRate', label: '취득세율', kind: 'num', def: 4.6, unit: '%' },
          { k: 'regRate', label: '등기·이전비율', kind: 'num', def: 1.4, unit: '%' },
          { k: 'other', label: '실사·기타', kind: 'money', def: 2000000 }
        ] },
        { group: '대출·보유', rows: [
          { k: 'ltv', label: 'LTV', kind: 'num', def: 60, unit: '%' },
          { k: 'rate', label: '대출 금리', kind: 'num', def: 4.5, unit: '%/년' },
          { k: 'months', label: '보유 기간', kind: 'num', def: 36, unit: '개월' },
          { k: 'rent', label: '월 임대료', kind: 'money', def: 1500000 },
          { k: 'vacancy', label: '공실률', kind: 'num', def: 5, unit: '%' }
        ] },
        { group: '매도 계획', rows: [
          { k: 'saleAfter', label: '매도 예상가', kind: 'money', def: 550000000 },
          { k: 'sellFee', label: '매도 수수료', kind: 'num', def: 0.5, unit: '%' }
        ] }
      ],
      calc: function (s) {
        var price = won(s.price);
        var loan = price * n(s.ltv) / 100;
        var interest = loan * n(s.rate) / 100 * n(s.months) / 12;
        var acq = price * n(s.taxRate) / 100;
        var reg = price * n(s.regRate) / 100;
        var equity = price + acq + reg + won(s.other) + interest - loan;
        var rentYear = won(s.rent) * 12 * (1 - n(s.vacancy) / 100);
        var rentTotal = rentYear * n(s.months) / 12;
        var sale = won(s.saleAfter);
        var fee = sale * n(s.sellFee) / 100;
        var gain = sale - price - fee;
        var profit = gain + rentTotal;
        var roi = equity ? profit / equity : 0;
        return {
          kpis: [
            ['실투자금(자기자본)', fmt(equity), '대출 ' + fmt(loan) + ' · 이자 ' + fmt(interest)],
            ['연 임대수익', fmt(rentYear), '월 ' + fmt(s.rent) + ' · 공실 ' + fmt(s.vacancy) + '%'],
            ['Cap Rate', pct(rentYear / (price + acq + reg + won(s.other))), '매입원가 대비'],
            ['총수익(차익+임대)', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi * 12 / Math.max(1, n(s.months)))]
          ],
          income: [['매도가', sale], ['보유기간 임대수익', rentTotal]],
          cost: [['매매가', price], ['취득세', acq], ['등기·이전', reg], ['대출이자', interest],
            ['실사·기타', won(s.other)], ['매도 수수료', fee]],
          profit: profit, roi: roi, annual: roi * 12 / Math.max(1, n(s.months)),
          notes: ['임대수익은 보증금 운용수익을 뺀 월세만 계산했습니다. 실제 수익률은 세금·수선비·공실에 따라 달라집니다.']
        };
      }
    },

    sell: {
      label: '매도', em: '시세·세금·실수령',
      desc: '희망 매도가와 시세를 비교하고, 중개수수료와 양도세를 빼서 실제 손에 쥐는 금액과 원가 대비 차익을 계산합니다.',
      fields: [
        { group: '물건·가격', rows: [
          { k: 'addr', label: '소재지', kind: 'text', def: '경기 성남시 분당구 정자동 88' },
          { k: 'use', label: '용도', kind: 'text', def: '아파트 84㎡' },
          { k: 'market', label: '주변 시세', kind: 'money', def: 500000000 },
          { k: 'ask', label: '희망 매도가', kind: 'money', def: 520000000 },
          { k: 'cost', label: '취득원가(취득세 포함)', kind: 'money', def: 400000000 },
          { k: 'years', label: '보유 기간', kind: 'num', def: 3, unit: '년' }
        ] },
        { group: '비용·세금', rows: [
          { k: 'feeRate', label: '중개수수료', kind: 'num', def: 0.5, unit: '%' },
          { k: 'taxRate', label: '양도세율(간이)', kind: 'num', def: 22, unit: '%' },
          { k: 'other', label: '말소·이사 등', kind: 'money', def: 1000000 }
        ] }
      ],
      calc: function (s) {
        var ask = won(s.ask), market = won(s.market), cost = won(s.cost);
        var fee = ask * n(s.feeRate) / 100;
        var gain = Math.max(0, ask - cost);
        var tax = gain * n(s.taxRate) / 100;
        var net = ask - fee - tax - won(s.other);
        var profit = net - cost;
        var roi = cost ? profit / cost : 0;
        var gap = market ? ask / market - 1 : 0;
        return {
          kpis: [
            ['시세 대비', (gap >= 0 ? '+' : '') + pct(gap), '시세 ' + fmt(market) + ' · 희망가 ' + fmt(ask)],
            ['중개·세금', fmt(fee + tax + won(s.other)), '수수료 ' + fmt(fee) + ' + 양도세 ' + fmt(tax)],
            ['실수령액', fmt(net), '매도가 − 비용·세금'],
            ['원가 대비 차익', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi / Math.max(1, n(s.years)))]
          ],
          income: [['매도가', ask]],
          cost: [['중개수수료', fee], ['양도세(간이)', tax], ['말소·이사 등', won(s.other)], ['취득원가', cost]],
          profit: profit, roi: roi, annual: roi / Math.max(1, n(s.years)),
          notes: ['양도세는 보유·거주 기간, 조정대상지역 여부, 1세대1주택 비과세 등에 따라 크게 달라집니다. 국세청 홈택스 모의계산으로 확인하세요.']
        };
      }
    }
  };

  var state = { type: 'auction', vals: {}, images: {}, addr: '', caseNo: '', lookup: null, lookupState: '', lookupError: '', lookupAddr: '' };
  var root = null;

  // ───────────────────────── 공공데이터 자동 조회 (Cloudflare Worker 중계 서버)
  //   Worker: /lookup?addr=주소  → 국토부 실거래가 3종 + 건축물대장 + 온비드 공매를 한 번에.
  //   주소는 window.LLANO_API_BASE 또는 localStorage.llanoApiBase 로 바꿀 수 있습니다.
  var API_BASE = (function () {
    var v = '';
    try {
      v = (global.LLANO_API_BASE || (global.localStorage && global.localStorage.getItem('llanoApiBase')) || '').toString().trim();
    } catch (e) { v = ''; }
    if (!v) v = 'https://llano-api.djh22321.workers.dev';
    return v.replace(/\/+$/, '');
  })();

  function won2(v) {
    var x = Math.round(Number(v) || 0);
    if (!x) return '-';
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    return eok ? eok + '억' : man.toLocaleString('ko-KR') + '만';
  }

  function srcHtml() {
    var box;
    if (state.lookupState === 'loading') {
      box = '<div class="ds-src-row loading">🔎 국토부 실거래가·건축물대장·온비드 공매를 조회하는 중입니다…</div>';
    } else if (state.lookupState === 'error') {
      box = '<div class="ds-src-row err">⚠️ ' + esc(state.lookupError || '조회하지 못했습니다.') + '</div>' +
        '<div class="ds-src-row">숫자는 그대로 두고 직접 고쳐 계산할 수 있습니다. 대법원 경매정보·국토부 실거래가에서 확인한 값을 넣어 주세요.</div>';
    } else if (state.lookup && state.lookup.summary) {
      var L = state.lookup.summary;
      box = '<ul class="ds-src-list">' + (L.lines || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
      var ob = state.lookup.onbid;
      if (ob && ob.ok && ob.items && ob.items.length) {
        box += '<div class="ds-src-row from">온비드 공매 후보</div><ul class="ds-src-ob">' +
          ob.items.slice(0, 3).map(function (x) {
            var bits = [];
            if (x.appraisal) bits.push('감정 ' + won2(x.appraisal));
            if (x.lowBid) bits.push('최저 ' + won2(x.lowBid));
            else if (x.deposit) bits.push('보증금 ' + won2(x.deposit));
            if (x.round) bits.push((parseInt(x.round, 10) || x.round) + '회차');
            if (x.fails) bits.push(x.fails + '회 유찰');
            if (x.bidEnd) bits.push('마감 ' + String(x.bidEnd).slice(4, 6) + '.' + String(x.bidEnd).slice(6, 8));
            return '<li>' + esc(x.name) + ' <b>' + bits.join(' · ') + '</b>' + (x.sameJibun ? ' <em class="ds-same">이 지번</em>' : '') + '</li>';
          }).join('') + '</ul>';
      }
      if (state.type === 'auction') {
        var obx = state.lookup.onbid && state.lookup.onbid.ok ? (state.lookup.onbid.items || []).filter(function (x) { return x.sameJibun; })[0] : null;
        if (!obx && state.lookup.trades) {
          box += '<div class="ds-src-row">대법원 경매 <b>감정가</b>는 공개 API가 없어 <b>주변 시세(중위)</b>로 임시 적용했습니다. 법원 매각공고의 감정가·유찰 횟수로 고쳐 주세요.</div>';
        }
      }
      if (state.type === 'develop' && state.lookup.bldg && state.lookup.bldg.ok) {
        box += '<div class="ds-src-row">대지면적·용적률·건폐율·용도지역은 건축물대장에서 채웠습니다. <b>토지비·공사비·분양가는 직접 넣어 주세요.</b></div>';
      }
      var from = L.sources && L.sources.length ? '출처 · ' + L.sources.join(' / ') : '';
      box += '<div class="ds-src-row from">' +
        esc(String(state.lookup.fetchedAt || '').replace('T', ' ').slice(0, 16)) + ' 조회' + (from ? ' · ' + esc(from) : '') + '</div>';
    } else {
      box = '<div class="ds-src-row">주소를 넣고 <b>실제 시세·건축정보 불러오기</b>를 누르면 국토부 실거래가·건축물대장·온비드 공매를 자동으로 채웁니다. 채워진 숫자도 직접 고칠 수 있습니다.</div>';
    }
    return '<div class="ds-src" id="ds-src"><span class="ds-src-tag">공공데이터 자동 조회</span>' + box + '</div>';
  }

  function paintSrc() {
    if (!root) return;
    var box = root.querySelector('#ds-src');
    if (box) box.outerHTML = srcHtml();
  }

  function bestTrade(j) {
    var t = (j && j.trades) || {};
    var first = null;
    ['apt', 'offi', 'rh'].forEach(function (k) {
      var s = t[k];
      if (s && s.ok && s.median) {
        if (!first) first = s;
        if (k === 'apt' && s.count >= 3) first = s;
      }
    });
    return first;
  }

  function applyLookup(j) {
    var v = state.vals;
    if (!v || !j) return;
    var b = j.bldg && j.bldg.ok ? j.bldg : null;
    var t = bestTrade(j);
    var market = t && t.median ? t.median : 0;
    if (j.addr && ('addr' in v)) v.addr = j.addr;
    if ('caseNo' in v && String(v.caseNo || '') === String((defaults(state.type) || {}).caseNo || '\u0000')) v.caseNo = '';
    if ('use' in v) {
      var use = b && b.mainPurps ? b.mainPurps : '';
      if (t && t.avgArea) use += (use ? ' ' : '') + Math.round(t.avgArea) + '㎡';
      if (use) v.use = use;
    }
    if (state.type === 'develop') {
      if (b) {
        if (b.platArea) v.land = b.platArea;
        if (b.vlRat) v.far = b.vlRat;
        if (b.bcRat) v.buildRatio = b.bcRat;
        if (b.zones && b.zones.length) v.zone = b.zones.join(' / ');
        if (b.mainPurps) v.use = b.mainPurps + (b.hhldCnt ? ' ' + Number(b.hhldCnt).toLocaleString('ko-KR') + '세대' : '');
      }
    } else if (t && t.median) {
      v.market = t.median;
    }
    var ob = j.onbid && j.onbid.ok ? (j.onbid.items || []).filter(function (x) { return x.sameJibun; })[0] : null;
    var def = defaults(state.type) || {};
    if (state.type === 'auction') {
      if (ob) {
        if (ob.appraisal) v.appraisal = ob.appraisal;
        if (typeof ob.fails === 'number') v.fails = ob.fails;
      } else if (market && String(v.appraisal) === String(def.appraisal)) {
        // 대법원 감정가는 공개 API가 없습니다. 예시값이 남아 있으면 주변 시세(중위)로 임시 적용합니다.
        v.appraisal = market;
      }
    }
    if (state.type === 'buy' && market && String(v.price) === String(def.price)) v.price = market;
    if (state.type === 'sell' && market && String(v.ask) === String(def.ask)) v.ask = market;
  }

  function runLookup(addr, quiet) {
    addr = String(addr === undefined || addr === null ? '' : addr).trim();
    if (!addr && state.vals) addr = String(state.vals.addr || '').trim();
    if (!addr) {
      state.lookupState = 'error';
      state.lookupError = '주소를 먼저 넣어 주세요. (예: 인천 부평구 부평동 123-4)';
      paintSrc();
      return;
    }
    if (/(타경|타채|타합|타기)/.test(addr)) {
      state.lookupState = 'error';
      state.lookupError = '사건번호로는 자동 조회가 안 됩니다. 지번 주소(예: 인천 부평구 부평동 123-4)를 넣어 주세요.';
      paintSrc();
      return;
    }
    if (state.lookupState === 'loading' && state.lookupAddr === addr && !quiet) return;
    state.lookupAddr = addr;
    state.lookupState = 'loading';
    state.lookupError = '';
    paintSrc();
    var url = API_BASE + '/lookup?addr=' + encodeURIComponent(addr) + '&months=6';
    fetch(url, { method: 'GET', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.ok !== true) {
          state.lookupState = 'error';
          state.lookupError = (j && (j.reason || (j.geo && j.geo.reason) || j.error)) || '주소를 알아보지 못했습니다.';
          paintSrc();
          return;
        }
        state.lookup = j;
        state.lookupState = 'ok';
        applyLookup(j);
        render();
      })
      .catch(function (e) {
        state.lookupState = 'error';
        state.lookupError = '조회 결과를 받지 못했습니다. (' + ((e && e.message) || 'network') + ') 잠시 뒤 다시 눌러 주세요.';
        paintSrc();
      });
  }

  function defaults(type) {
    var out = {};
    (TYPES[type].fields || []).forEach(function (g) {
      g.rows.forEach(function (r) { out[r.k] = r.def; });
    });
    return out;
  }

  function mount(el, opts) {
    opts = opts || {};
    root = el;
    state.type = opts.type || state.type || 'auction';
    if (!el) return;
    state.vals = defaults(state.type);
    state.addr = opts.addr || '';
    state.caseNo = opts.caseNo || '';
    if (opts.type !== 'npl') state.images = {};
    applyInputs();
    if (!el.__dsBound) { bind(); el.__dsBound = true; }
    var given = String(opts.addr || '').trim();
    if (state.lookup && given && given === state.lookupAddr) applyLookup(state.lookup);
    render();
    if (given && given !== state.lookupAddr && !/(타경|타채|타합|타기)/.test(given)) runLookup(given);
  }

  function applyInputs() {
    if (state.addr) state.vals.addr = state.addr;
    if (state.caseNo) state.vals.caseNo = state.caseNo;
  }

  function mountNpl(box) {
    if (!global.NPLSheet) {
      box.innerHTML = '<div class="ds-empty">NPL 계산기를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</div>';
      return;
    }
    global.NPLSheet.mount(box, {});
    var line = ((state.caseNo || '') + ' ' + (state.addr || '')).trim();
    if (line && global.NPLSheet.setState) {
      var st = global.NPLSheet.state || {};
      var rest = String(st.overview || '').split('\n').slice(1).join('\n');
      global.NPLSheet.setState({ overview: line + (rest ? '\n' + rest : ''), title: line });
    }
  }

  function render() {
    if (!root) return;
    if (state.type === 'npl') {
      root.innerHTML = '<div class="ds-nplhead">' + portalHtml() + '</div>' + srcHtml() + '<div id="ds-npl-mount"></div>';
      mountNpl(root.querySelector('#ds-npl-mount'));
      return;
    }
    var def = TYPES[state.type];
    root.innerHTML =
      '<div class="ds-paper" id="ds-paper">' +
      '<div class="ds-title"><span class="ds-badge">' + def.label + '</span>' +
      '<b>' + esc(state.vals.addr || def.label + ' 분석 대상') + '</b>' +
      '<span class="ds-date">작성일 ' + esc(today()) + ' · (단위 원)</span></div>' +
      srcHtml() +
      '<div class="ds-cols">' +
      '<div class="ds-left">' + def.fields.map(groupHtml).join('') +
      '<div class="ds-note-box">' + esc(def.desc) + '</div></div>' +
      '<div class="ds-right" id="ds-right"></div>' +
      '</div>' + mediaHtml() +
      '<div class="ds-foot">LLANO DISCOVERY · 유형별 1장 자동계산 — 입력값 기준 추정치입니다. 실제 권리·시세·세금은 대법원 경매정보·국토부 실거래가·홈택스로 확인하세요.</div>' +
      '</div>' +
      '<div class="ds-actions">' +
      '<button type="button" class="ds-btn load" data-ds="lookup">🔎 실제 시세·건축정보 불러오기</button>' +
      '<button type="button" class="ds-btn pri" data-ds="print">🖨️ A4 1장 인쇄 / PDF 저장</button>' +
      '<button type="button" class="ds-btn" data-ds="save">💾 HTML 저장</button>' +
      '<button type="button" class="ds-btn" data-ds="reset">예시값으로 초기화</button>' +
      '<button type="button" class="ds-btn" data-ds="recalc">다시 계산</button>' +
      '<span class="ds-hint">입력칸을 고치면 1원 단위로 바로 다시 계산합니다</span>' +
      '</div>' + portalHtml();
    paint();
  }

  function groupHtml(g) {
    return '<div class="ds-box"><div class="ds-h">' + esc(g.group) + '</div>' +
      g.rows.map(function (r) {
        var val = state.vals[r.k];
        var inner;
        if (r.kind === 'select') {
          inner = '<select class="ds-in" data-k="' + r.k + '">' + r.options.map(function (o) {
            return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') + '</select>';
        } else if (r.kind === 'text') {
          inner = '<input class="ds-in txt" data-k="' + r.k + '" value="' + esc(val) + '">';
        } else {
          inner = '<span class="ds-unit"><input class="ds-in" data-k="' + r.k + '" inputmode="decimal" value="' +
            esc(r.kind === 'money' ? fmt(val) : String(val)) + '">' + (r.unit ? '<em>' + r.unit + '</em>' : '') + '</span>';
        }
        return '<div class="ds-row"><span class="ds-lb">' + esc(r.label) + '</span>' + inner + '</div>';
      }).join('') + '</div>';
  }

  function mediaHtml() {
    var ph = function (k, label) {
      return '<div class="ds-ph" data-ph="' + k + '">' +
        (state.images[k] ? '<img src="' + state.images[k] + '" alt="' + label + '">' :
          '<div class="ds-empty2">' + label + '<br><span>클릭해서 이미지 넣기</span></div>') +
        '<span class="ds-cap">' + label + '</span>' +
        '<label class="ds-pick">바꾸기<input type="file" accept="image/*" data-img="' + k + '"></label></div>';
    };
    return '<div class="ds-media">' + ph('map', '지도 · 지적도') + ph('photo', '건물 사진') + ph('plan', '평면도') + '</div>';
  }

  function bind() {
    root.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.k) { state.vals[t.dataset.k] = t.value; paint(); }
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.type === 'file' && t.dataset.img) {
        var f = t.files && t.files[0]; if (!f) return;
        if (f.size > 6 * 1024 * 1024) { alert('이미지는 6MB 이하로 넣어 주세요.'); return; }
        var fr = new FileReader(), key = t.dataset.img;
        fr.onload = function () {
          state.images[key] = String(fr.result || '');
          var box = root.querySelector('[data-ph="' + key + '"]');
          if (box) {
            var im = box.querySelector('img');
            if (im) im.src = state.images[key];
            else {
              var em = box.querySelector('.ds-empty2'); if (em) em.remove();
              var ni = document.createElement('img'); ni.src = state.images[key];
              box.insertBefore(ni, box.firstChild);
            }
          }
        };
        fr.readAsDataURL(f);
      }
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-ds]') : null;
      if (b) { act(b.dataset.ds); return; }
      var ph = e.target.closest ? e.target.closest('.ds-ph') : null;
      if (ph) { var f = ph.querySelector('input[type=file]'); if (f && e.target.tagName !== 'INPUT') f.click(); }
    });
  }

  function result() {
    var def = TYPES[state.type];
    return def.calc(state.vals);
  }

  function paint() {
    if (state.type === 'npl') return;
    var box = root.querySelector('#ds-right');
    if (!box) return;
    var r = result();
    box.innerHTML =
      '<div class="ds-kpis">' + r.kpis.map(function (k) {
        return '<div class="ds-kpi"><div class="ds-kl">' + k[0] + '</div><div class="ds-kv">' + k[1] + '</div><div class="ds-ks">' + k[2] + '</div></div>';
      }).join('') + '</div>' +
      '<div class="ds-box"><div class="ds-h">수입</div>' +
      r.income.map(function (x) { return '<div class="ds-row"><span class="ds-lb">' + x[0] + '</span><span class="ds-v">' + fmt(x[1]) + '</span></div>'; }).join('') +
      '<div class="ds-row tot"><span class="ds-lb">수입 합계</span><span class="ds-v">' + fmt(r.income.reduce(function (a, x) { return a + x[1]; }, 0)) + '</span></div></div>' +
      '<div class="ds-box"><div class="ds-h">지출</div>' +
      r.cost.map(function (x) { return '<div class="ds-row"><span class="ds-lb">' + x[0] + '</span><span class="ds-v">' + fmt(x[1]) + '</span></div>'; }).join('') +
      '<div class="ds-row tot"><span class="ds-lb">지출 합계</span><span class="ds-v">' + fmt(r.cost.reduce(function (a, x) { return a + x[1]; }, 0)) + '</span></div></div>' +
      '<div class="ds-box"><div class="ds-h">수익 · 수익성</div>' +
      '<div class="ds-row hl"><span class="ds-lb">순수익 (수입−지출)</span><span class="ds-v red">' + fmt(r.profit) + '</span></div>' +
      '<div class="ds-row hl2"><span class="ds-lb">수익률 (투입 대비)</span><span class="ds-v">' + pct(r.roi) + '</span></div>' +
      '<div class="ds-row"><span class="ds-lb">연환산 수익률</span><span class="ds-v red">' + pct(r.annual) + '</span></div>' +
      '</div>' +
      (r.notes && r.notes.length ? '<div class="ds-note-box">※ ' + r.notes.map(esc).join('<br>※ ') + '</div>' : '');
  }

  function act(kind) {
    if (kind === 'reset') { state.vals = defaults(state.type); state.images = {}; state.lookup = null; state.lookupState = ''; state.lookupAddr = ''; render(); return; }
    if (kind === 'recalc') { paint(); return; }
    if (kind === 'lookup') { runLookup(''); return; }
    if (kind === 'print' || kind === 'save') {
      var html = staticHtml();
      if (kind === 'save') {
        var blob = new Blob(['\ufeff' + html], { type: 'text/html;charset=utf-8' });
        var a = doc.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = TYPES[state.type].label + '_1장분석표_' + today() + '.html';
        doc.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      } else {
        var fr = doc.createElement('iframe');
        fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:198mm;height:290mm;border:0';
        doc.body.appendChild(fr);
        var d = fr.contentWindow.document;
        d.open(); d.write(html); d.close();
        var go = function () {
          try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) {}
          setTimeout(function () { if (fr.parentNode) fr.parentNode.removeChild(fr); }, 60000);
        };
        if (d.readyState === 'complete') setTimeout(go, 250); else fr.onload = function () { setTimeout(go, 250); };
      }
    }
  }

  function staticHtml() {
    var paper = root.querySelector('#ds-paper');
    var clone = paper.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll('input,select'), function (inp) {
      var span = doc.createElement('span');
      span.className = 'ds-v' + (inp.dataset.k === 'addr' ? ' addr' : '');
      if (inp.tagName === 'SELECT') span.textContent = inp.options[inp.selectedIndex] ? inp.options[inp.selectedIndex].text : '';
      else span.textContent = inp.value;
      inp.parentNode.replaceChild(span, inp);
    });
    Array.prototype.forEach.call(clone.querySelectorAll('.ds-pick'), function (x) { x.remove(); });
    var css = document.getElementById('ds-style');
    var npsCss = document.getElementById('nps-style');
    return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' +
      esc(TYPES[state.type].label + ' 1장 분석표') + '</title><style>html,body{margin:0;background:#fff}' +
      (css ? css.textContent : '') + (npsCss ? npsCss.textContent : '') +
      '@page{size:A4 portrait;margin:7mm}.ds-actions,.ds-portals,.ds-pick{display:none!important}' +
      '.ds-paper{max-width:none;border:0;box-shadow:none;padding:0}</style></head><body>' +
      clone.outerHTML + '</body></html>';
  }

  // ───────────────────────── 좌측 메뉴 「🧮 5종 1장 자동계산기」 화면(#view-calc5) 연결
  //   #c5Addr(주소·사건번호) + #c5Types(5종 버튼) + #c5Out(1장 표) 를 그대로 씁니다.
  function parseTarget(v) {
    v = String(v || '').trim();
    var isCase = /(타경|타채|타합|타기)/.test(v) || /^\d{4}\s*[.\-]\s*\d{4,}$/.test(v);
    return { addr: isCase ? '' : v, caseNo: isCase ? v : '' };
  }

  function mountView(host) {
    if (!host) return;
    var out = host.querySelector('#c5Out');
    var input = host.querySelector('#c5Addr');
    var types = host.querySelector('#c5Types');
    if (!out || !types) return;

    function markButtons(cur) {
      Array.prototype.forEach.call(types.querySelectorAll('button[data-type]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-type') === cur);
      });
    }

    function run(type) {
      type = type || host.__c5Type || 'auction';
      host.__c5Type = type;
      var p = parseTarget(input ? input.value : '');
      var mounted = out.querySelector('.ds-paper') || out.querySelector('.ds-nplhead');
      if (state.type === type && mounted) {
        // 같은 유형을 다시 열면 고쳐 쓴 숫자를 그대로 두고 주소만 갱신합니다.
        if (p.addr) state.vals.addr = p.addr;
        if (p.caseNo) state.vals.caseNo = p.caseNo;
        state.addr = p.addr;
        state.caseNo = p.caseNo;
        render();
      } else {
        mount(out, { type: type, addr: p.addr, caseNo: p.caseNo });
      }
      markButtons(type);
      var q = p.addr;
      if (q && q !== state.lookupAddr && !/(타경|타채|타합|타기)/.test(q)) runLookup(q);
    }

    if (!host.__c5Bound) {
      types.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-type]') : null;
        if (!b) return;
        run(b.getAttribute('data-type'));
      });
      if (input) input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); run(host.__c5Type); }
      });
      host.__c5Bound = true;
    }
    run(host.__c5Type || 'auction');
  }

  global.DIAG5 = { TYPES: TYPES, mount: mount, mountView: mountView, render: render, staticHtml: staticHtml, get state() { return state; } };
})(typeof window !== 'undefined' ? window : globalThis);
