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
          { k: 'caseNo', label: '사건번호', kind: 'text', def: '', ph: '예: 2026타경344' },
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

  var state = {
    type: 'auction', vals: {}, images: {}, addr: '', caseNo: '',
    lookup: null, lookupState: '', lookupError: '', lookupAddr: '',
    caseHit: null, lastReq: '', lastCommit: '', appraisalAuto: false
  };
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

  // ───────────────────────── 사건번호 → 사이트에 등록된 분석 물건
  //   대법원 경매정보는 공개 API가 없지만, LLANO에 이미 조사·등록된 물건은 사건번호로
  //   바로 찾아 감정가·최저가·시세를 채우고, 그 지번으로 공공데이터를 한 번 더 보강합니다.
  var CASEBOOK_RAW = [
    {"caseNo": "2026타경505433", "name": "계양효성해링턴플레이스 116동 901호", "court": "인천지법", "bidDate": "2026-12-10", "addr": "인천광역시 계양구 서운동 230, 서운로 34 계양효성해링턴플레이스 116동 901호", "jibun": "인천광역시 계양구 서운동 230", "market": 247000000, "low": 174300000, "appraisal": 249000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 2091600, "size": "아파트 전용 39.88㎡ (12.1평) · 2021년 준공 · 9층/31층", "type": "auction"},
    {"caseNo": "2026타경23", "name": "마곡우림필유 102동 108호 (1층)", "court": "서울남부지법", "bidDate": "2026-12-09", "addr": "서울특별시 강서구 마곡동 1467, 양천로28길 29 마곡우림필유아파트 102동 108호", "jibun": "서울특별시 강서구 마곡동 1467", "market": 888000000, "low": 659200000, "appraisal": 824000000, "fails": 1, "failRate": 0.2, "evict": 5000000, "other": 7910400, "size": "아파트 전용 74.95㎡ (22.7평) · 2003년 준공 · 1층/15층", "type": "auction"},
    {"caseNo": "2026타경61281", "name": "해오름마을3단지 제일풍경채그랑베뉴2차 302동 603호", "court": "의정부지법 고양지원", "bidDate": "2026-12-08", "addr": "경기도 파주시 다율동 1006, 청암로 161 해오름마을3단지 제일풍경채그랑베뉴2차 302동 603호", "jibun": "경기도 파주시 다율동 1006", "market": 480000000, "low": 300300000, "appraisal": 429000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 3603600, "size": "아파트 전용 84.96㎡ (25.7평) · 2023년 12월 준공 · 6층/23층", "type": "auction"},
    {"caseNo": "2026타경129", "name": "일루미스테이트 413동 404호", "court": "인천지법 부천지원", "bidDate": "2026-12-01", "addr": "경기도 부천시 소사구 범박동 327, 범안로 157-7 일루미스테이트 413동 404호", "jibun": "경기도 부천시 소사구 범박동 327", "market": 790000000, "low": 562100000, "appraisal": 803000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 6745200, "size": "아파트 전용 84.97㎡ (25.7평) · 2024년 1월 준공 · 4층/28층", "type": "auction"},
    {"caseNo": "2026타경503887", "name": "서해그린아파트(서해3차) 1동 605호", "court": "인천지법", "bidDate": "2026-12-14", "addr": "인천광역시 계양구 계산동 954-30, 주부토로501번길 26 서해그린아파트 1동 605호", "jibun": "인천광역시 계양구 계산동 954-30", "market": 159000000, "low": 102410000, "appraisal": 209000000, "fails": 2, "failRate": 0.3, "evict": 5000000, "other": 1228920, "size": "아파트 전용 59.97㎡ (18.1평) · 1991년 8월 준공 · 5층/6층", "type": "auction"},
    {"caseNo": "2026타경344", "name": "호원가든아파트 101동 1층 101호", "court": "의정부지법", "bidDate": "2026-12-09", "addr": "경기도 의정부시 호원동 360, 호동로 56 호원가든아파트 101동 101호", "jibun": "경기도 의정부시 호원동 360", "market": 374360000, "low": 238000000, "appraisal": 340000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 2856000, "size": "아파트 전용 84.96㎡ (25.7평) · 1997년 3월 준공 · 1층/24층", "type": "auction"},
    {"caseNo": "2026타경61631", "name": "일산요진와이시티 101동 2101호", "court": "의정부지법 고양지원", "bidDate": "2026-12-16", "addr": "경기도 고양시 일산동구 백석동 1237, 강송로 33 일산요진와이시티 101동 2101호", "jibun": "경기도 고양시 일산동구 백석동 1237", "market": 1020000000, "low": 729400000, "appraisal": 1042000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 8752800, "size": "아파트 전용 90.33㎡ (27.3평) · 2016년 6월 준공 · 21층/59층", "type": "auction"},
    {"caseNo": "2025타경500515", "name": "현대아파트 123동 11층 1106호", "court": "인천지법 부평지원", "bidDate": "2026-12-09", "addr": "인천광역시 부평구 산곡동 307, 경원대로 1269 현대아파트 123동 1106호", "jibun": "인천광역시 부평구 산곡동 307", "market": 372920000, "low": 270900000, "appraisal": 387000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 3250800, "size": "아파트 전용 84.60㎡ (25.6평) · 1985년 준공 · 11층/15층", "type": "auction"},
    {"caseNo": "2025타경13779", "name": "창동금호어울림아파트 106동 2층 202호", "court": "서울북부지법", "bidDate": "2026-12-08", "addr": "서울특별시 도봉구 창동 823, 도봉로136가길 68 창동금호어울림아파트 106동 202호", "jibun": "서울특별시 도봉구 창동 823", "market": 870640000, "low": 656000000, "appraisal": 820000000, "fails": 1, "failRate": 0.2, "evict": 5000000, "other": 7910400, "size": "아파트 전용 84.99㎡ (25.7평) · 2004년 1월 준공 · 2층/15층", "type": "auction"},
    {"caseNo": "2026-09416-001", "name": "간석두진아파트 10층 1009호", "court": "캠코 온비드 공매", "bidDate": "2026-12-21", "addr": "인천광역시 남동구 간석동 917-2, 호구포로899번길 8 간석두진아파트 10층 1009호", "jibun": "인천광역시 남동구 간석동 917-2", "market": 230000000, "low": 173600000, "appraisal": 248000000, "fails": 0, "failRate": 0.3, "evict": 5000000, "other": 2083200, "size": "아파트 전용 84.93㎡ (25.7평) · 1994년 12월 준공 · 10층/23층", "type": "auction", "agency": "onbid"}
  ];

  function jibunOf(a) {
    var m = /^(.+?(?:동|읍|면|리|가))\s*\d+(?:-\d+)?/.exec(String(a || ''));
    return m ? m[1] : String(a || '');
  }

  function caseKey(v) {
    var s = String(v || '').replace(/[\s.\-]/g, '');
    var m = /(\d{4})(?:타경|타채|타합|타기)?(\d+)$/.exec(s);
    if (!m) return '';
    return m[1] + '-' + String(parseInt(m[2], 10));
  }

  var _caseCache = null;
  function casebook() {
    if (_caseCache) return _caseCache;
    var list = [];
    try {
      var seed = global.__SEED__;
      if (seed && seed.properties && seed.properties.length) {
        list = seed.properties.filter(function (p) { return p && p.caseNo; }).map(function (p) {
          var ap = p.auctionParams || {};
          return {
            caseNo: p.caseNo, name: p.name || '', court: p.court || '', bidDate: p.bidDate || '',
            addr: p.address || '', jibun: jibunOf(p.address), market: p.marketPrice, low: p.askPrice,
            appraisal: ap.appraisal, fails: ap.failCount, failRate: ap.failRate,
            evict: ap.evictionCost, other: ap.otherCost, size: p.size || '', type: p.type || ''
          };
        });
      } else if (global.LLANO_CASEBOOK && global.LLANO_CASEBOOK.length) {
        list = Array.prototype.slice.call(global.LLANO_CASEBOOK);
      }
    } catch (e) { list = []; }
    if (!list.length) list = CASEBOOK_RAW;
    _caseCache = list.map(function (x) {
      var o = {};
      Object.keys(x || {}).forEach(function (k) { o[k] = x[k]; });
      o.key = caseKey(o.caseNo);
      if (!o.jibun) o.jibun = jibunOf(o.addr);
      return o;
    }).filter(function (o) { return !!o.key; });
    return _caseCache;
  }

  function findCase(v) {
    var k = caseKey(v);
    if (!k) return null;
    var list = casebook();
    for (var i = 0; i < list.length; i++) if (list[i].key === k) return list[i];
    return null;
  }

  // 주소인지 사건번호인지 가려냅니다.
  function parseTarget(v) {
    v = String(v || '').trim();
    if (!v) return { addr: '', caseNo: '' };
    var isCase = /(타경|타채|타합|타기)/.test(v) || /^\d{4}[\s.\-]?\d{3,}$/.test(v);
    return { addr: isCase ? '' : v, caseNo: isCase ? v : '' };
  }

  // 다 치기 전에 조회하지 않도록, 주소·사건번호가 끝까지 들어온 것처럼 보일 때만 true
  function looksComplete(v) {
    v = String(v || '').trim();
    if (!v) return false;
    if (/(타경|타채|타합|타기)\s*\d/.test(v)) return true;
    if (/^\d{4}[\s.\-]?\d{3,}$/.test(v)) return true;
    if (v.replace(/\s/g, '').length < 8) return false;
    return /(동|읍|면|리|가)\s*\d+(?:-\d+)?\s*$/.test(v) || /(로|길)\s*\d+(?:-\d+)?\s*$/.test(v);
  }

  // ── 자동조회 UI([조회] 버튼 등) 스타일은 필요한 화면에만 한 번 심습니다.
  var AUTO_CSS = [
    '.ds-addrwrap{display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;justify-content:flex-end}',
    '.ds-addrwrap .ds-in.txt{width:auto;flex:1;min-width:110px}',
    '.ds-row-addr{flex-wrap:wrap}',
    '.ds-lk{border:1.5px solid #15803D;background:#F0FDF4;color:#14532D;font:inherit;font-size:11.5px;font-weight:900;border-radius:7px;padding:3px 8px;cursor:pointer;line-height:1.2;white-space:nowrap;flex:none}',
    '.ds-lk:hover{background:#DCFCE7}',
    '.ds-lk:active{transform:translateY(1px)}',
    '.ds-src{position:relative}',
    '.ds-src .ds-lk.re{position:absolute;top:7px;right:9px;font-size:11px;padding:3px 8px}',
    '.ds-src-hit{margin:2px 0 6px;padding:6px 9px;background:#DCFCE7;border:1px solid #15803D;border-radius:7px;font-weight:800;color:#14532D;word-break:keep-all}',
    '.ds-src-hit span{display:block;font-weight:700;color:#334155;font-size:11.5px;margin-top:2px}',
    '@media(max-width:640px){.ds-row-addr .ds-addrwrap{flex:1 1 100%;margin-top:2px}.ds-lk{padding:4px 7px;font-size:11px}}',
    '@media print{.ds-lk{display:none!important}}'
  ].join('\n');

  function ensureCss() {
    try {
      if (!doc || doc.getElementById('ds-auto-style')) return;
      var st = doc.createElement('style');
      st.id = 'ds-auto-style';
      st.textContent = AUTO_CSS;
      (doc.head || doc.body || doc.documentElement).appendChild(st);
    } catch (e) { /* 무시 */ }
  }

  function won2(v) {
    var x = Math.round(Number(v) || 0);
    if (!x) return '-';
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    return eok ? eok + '억' : man.toLocaleString('ko-KR') + '만';
  }

  function srcHtml() {
    var rows = [];
    var hit = state.caseHit;
    if (hit) {
      var bits = [];
      if (hit.court) bits.push(hit.court);
      if (hit.bidDate) bits.push('입찰 ' + String(hit.bidDate).slice(0, 10));
      if (hit.appraisal) bits.push('감정 ' + won2(hit.appraisal));
      if (hit.low) bits.push('최저 ' + won2(hit.low));
      rows.push('<div class="ds-src-hit">🏷️ 사건번호 <b>' + esc(hit.caseNo) + '</b> → <b>' + esc(hit.name) + '</b>' +
        (bits.length ? '<span>' + esc(bits.join(' · ')) + '</span>' : '') + '</div>');
    }
    if (state.lookupState === 'loading') {
      rows.push('<div class="ds-src-row loading">🔎 국토부 실거래가·건축물대장·온비드 공매를 조회하는 중입니다…</div>');
    } else if (state.lookupState === 'error') {
      rows.push('<div class="ds-src-row err">⚠️ ' + esc(state.lookupError || '조회하지 못했습니다.') + '</div>' +
        '<div class="ds-src-row">숫자는 그대로 두고 직접 고쳐 계산할 수 있습니다. 대법원 경매정보·국토부 실거래가에서 확인한 값을 넣어 주세요.</div>');
    } else if (state.lookup && state.lookup.summary) {
      var L = state.lookup.summary;
      rows.push('<ul class="ds-src-list">' + (L.lines || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>');
      var ob = state.lookup.onbid;
      if (ob && ob.ok && ob.items && ob.items.length) {
        rows.push('<div class="ds-src-row from">온비드 공매 후보</div><ul class="ds-src-ob">' +
          ob.items.slice(0, 3).map(function (x) {
            var bits2 = [];
            if (x.appraisal) bits2.push('감정 ' + won2(x.appraisal));
            if (x.lowBid) bits2.push('최저 ' + won2(x.lowBid));
            if (x.round) bits2.push((parseInt(x.round, 10) || x.round) + '회차');
            if (x.fails) bits2.push(x.fails + '회 유찰');
            if (x.bidEnd) bits2.push('마감 ' + String(x.bidEnd).slice(4, 6) + '.' + String(x.bidEnd).slice(6, 8));
            return '<li>' + esc(x.name) + ' <b>' + bits2.join(' · ') + '</b>' + (x.sameJibun ? ' <em class="ds-same">이 지번</em>' : '') + '</li>';
          }).join('') + '</ul>');
      }
      if (state.type === 'auction' && !hit) {
        var obx = state.lookup.onbid && state.lookup.onbid.ok ? (state.lookup.onbid.items || []).filter(function (x) { return x.sameJibun; })[0] : null;
        if (!obx && state.lookup.trades) {
          rows.push('<div class="ds-src-row">대법원 경매 <b>감정가</b>는 공개 API가 없어 <b>주변 시세(중위)</b>로 임시 적용했습니다. 법원 매각공고의 감정가·유찰 횟수로 고쳐 주세요.</div>');
        }
      }
      if (hit && hit.market) {
        var t2 = bestTrade(state.lookup);
        var note2 = '사건번호 물건의 감정가·최저가·시세로 채웠습니다. 아래 실거래는 이 지번의 최근 거래입니다';
        if (t2 && t2.median) note2 += ' (중위 ' + won2(t2.median) + ' · ' + (t2.count || 0) + '건)';
        rows.push('<div class="ds-src-row">' + note2 + '. 입찰 전 법원 매각공고로 다시 확인하세요.</div>');
      }
      if (state.type === 'develop' && state.lookup.bldg && state.lookup.bldg.ok) {
        rows.push('<div class="ds-src-row">대지면적·용적률·건폐율·용도지역은 건축물대장에서 채웠습니다. <b>토지비·공사비·분양가는 직접 넣어 주세요.</b></div>');
      }
      var from = L.sources && L.sources.length ? '출처 · ' + L.sources.join(' / ') : '';
      rows.push('<div class="ds-src-row from">' +
        esc(String(state.lookup.fetchedAt || '').replace('T', ' ').slice(0, 16)) + ' 조회' + (from ? ' · ' + esc(from) : '') + '</div>');
    } else {
      rows.push('<div class="ds-src-row">주소나 사건번호를 넣으면 국토부 실거래가·건축물대장·온비드 공매를 자동으로 채웁니다. 채워진 숫자도 직접 고칠 수 있습니다.</div>');
    }
    return '<div class="ds-src" id="ds-src"><span class="ds-src-tag">공공데이터 자동 조회</span>' +
      '<button type="button" class="ds-lk re" data-ds="lookup" title="지금 입력값으로 다시 조회">🔄 다시 조회</button>' +
      rows.join('') + '</div>';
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

  function applyLookup(j, opts) {
    opts = opts || {};
    var v = state.vals;
    if (!v || !j) return;
    var hit = state.caseHit || null;
    var b = j.bldg && j.bldg.ok ? j.bldg : null;
    var t = bestTrade(j);
    var market = t && t.median ? t.median : 0;
    if (j.addr && ('addr' in v) && !opts.keepAddr && !hit) v.addr = j.addr;
    if ('caseNo' in v && !hit && String(v.caseNo || '') === String((defaults(state.type) || {}).caseNo || '\u0000')) v.caseNo = '';
    if ('use' in v && !hit) {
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
    } else if (t && t.median && !(hit && hit.market)) {
      v.market = t.median;
    }
    var ob = j.onbid && j.onbid.ok ? (j.onbid.items || []).filter(function (x) { return x.sameJibun; })[0] : null;
    var def = defaults(state.type) || {};
    if (state.type === 'auction') {
      if (ob) {
        if (ob.appraisal) { v.appraisal = ob.appraisal; state.appraisalAuto = false; }
        if (typeof ob.fails === 'number') v.fails = ob.fails;
      } else if (market && !(hit && hit.appraisal) && (state.appraisalAuto || String(v.appraisal) === String(def.appraisal))) {
        // 대법원 감정가는 공개 API가 없습니다. 예시값(또는 앞서 시세로 채운 값)이면 주변 시세(중위)로 임시 적용합니다.
        v.appraisal = market;
        state.appraisalAuto = true;
      }
    }
    if (state.type === 'buy' && market && String(v.price) === String(def.price)) v.price = market;
    if (state.type === 'sell' && market && String(v.ask) === String(def.ask)) v.ask = market;
  }

  // ── 주소·사건번호 한 번에 조회하기
  //   · 사건번호는 먼저 사이트에 등록된 분석 물건(CASEBOOK)에서 찾습니다.
  //   · 찾으면 감정가·최저가·시세를 채우고, 그 지번으로 공공데이터를 한 번 더 보강합니다.
  //   · 주소는 Cloudflare Worker 로 실거래가·건축물대장·온비드를 바로 조회합니다.
  function applyCase(item) {
    var v = state.vals;
    if (!v || !item) return;
    var d = defaults(state.type) || {};
    if ('addr' in v) v.addr = item.addr || v.addr;
    if ('use' in v && item.size) {
      var m = /(아파트|오피스텔|다세대|연립|단독|상가|근린생활|토지|건물)?[^0-9]*([\d.]+)\s*㎡/.exec(String(item.size));
      var u = (m && m[1] ? m[1] + ' ' : '') + (m && m[2] ? Math.round(parseFloat(m[2])) + '㎡' : '');
      if (u) v.use = u;
    }
    if (state.type === 'auction') {
      if (item.appraisal) { v.appraisal = item.appraisal; state.appraisalAuto = false; }
      if (typeof item.fails === 'number') v.fails = item.fails;
      if (item.failRate) v.cutRate = Math.round(item.failRate * 100);
      if (item.evict) v.evict = item.evict;
      if (item.other) v.dd = item.other;
      if (item.market) v.market = item.market;
    } else if (state.type === 'buy') {
      if (item.low) v.price = item.low;
      if (item.market) v.market = item.market;
    } else if (state.type === 'sell') {
      if (item.market) {
        v.market = item.market;
        if (String(v.ask) === String(d.ask)) v.ask = item.market;
      }
    }
  }

  function showLookupError(msg) {
    state.lookup = null;
    state.lookupState = 'error';
    state.lookupError = msg;
    paintSrc();
  }

  function runLookup(raw, opts) {
    opts = opts || {};
    var v = String(raw === undefined || raw === null ? '' : raw).trim();
    if (!v && state.vals) v = String(state.vals.caseNo || state.vals.addr || '').trim();
    var p = parseTarget(v);
    if (p.caseNo) { runCaseLookup(p.caseNo, opts); return; }
    runAddrLookup(p.addr, opts);
  }

  function runCaseLookup(caseNo, opts) {
    opts = opts || {};
    var raw = String(caseNo || '').trim();
    state.lastReq = raw;
    var item = findCase(raw);
    if (!item) {
      state.caseHit = null;
      var known = casebook().slice(0, 6).map(function (x) { return x.caseNo; });
      if (state.vals && 'caseNo' in state.vals) state.vals.caseNo = raw;
      showLookupError('사건번호 ' + raw + ' 는 등록된 분석 물건에서 찾지 못했습니다.' +
        (known.length ? ' (등록된 사건번호: ' + known.join(' · ') + ')' : '') +
        ' 대법원 경매정보는 공개 API가 없어 모든 사건번호를 자동으로 불러올 수 없습니다. 아래 소재지에 지번 주소(예: 인천 부평구 부평동 442-17)를 넣어 주시면 실거래가·건축물대장을 바로 채워 드립니다.');
      return;
    }
    state.caseHit = item;
    state.caseNo = item.caseNo;
    state.addr = item.addr || '';
    if (state.vals) {
      if ('caseNo' in state.vals) state.vals.caseNo = item.caseNo;
      applyCase(item);
    }
    state.lookup = null;
    state.lookupError = '';
    state.lookupAddr = '';
    state.lookupState = item.jibun ? 'loading' : '';
    render();
    if (item.jibun) runAddrLookup(item.jibun, { quiet: true, keepAddr: true, caseItem: item });
  }

  // 사건번호가 채워 놓은 값만 골라 예시값으로 되돌립니다(직접 고친 숫자는 그대로 둡니다).
  function revertCase(item) {
    var v = state.vals, d = defaults(state.type) || {};
    if (!v || !item) return;
    function undo(key, from) {
      if (key in v && from !== undefined && from !== null && String(v[key]) === String(from) && key in d) v[key] = d[key];
    }
    if (item.appraisal && String(v.appraisal) === String(item.appraisal)) state.appraisalAuto = false;
    undo('appraisal', item.appraisal);
    undo('market', item.market);
    undo('price', item.low);
    undo('fails', item.fails);
    undo('cutRate', item.failRate ? Math.round(item.failRate * 100) : undefined);
    undo('evict', item.evict);
    undo('dd', item.other);
    if (item.size && 'use' in v && 'use' in d && v.use !== d.use && /^\S+ \d+㎡$/.test(String(v.use))) v.use = d.use;
  }

  function runAddrLookup(addr, opts) {
    opts = opts || {};
    addr = String(addr === undefined || addr === null ? '' : addr).trim();
    if (!addr) {
      showLookupError('주소나 사건번호를 먼저 넣어 주세요. (예: 인천 부평구 부평동 123-4 / 2026타경344)');
      return;
    }
    if (state.lookupState === 'loading' && state.lookupAddr === addr) return;
    if (!opts.force && state.lookupState === 'ok' && state.lookupAddr === addr) return;
    if (!opts.caseItem && state.caseHit) {
      // 주소를 새로 넣었으므로 앞서 사건번호로 찾은 물건은 이 표의 대상이 아닙니다.
      // 사건번호가 채워 놓은 숫자만 골라 예시값으로 되돌려, 새 주소 결과로 다시 계산되게 합니다.
      revertCase(state.caseHit);
      state.caseHit = null;
      state.caseNo = '';
      if (state.vals && 'caseNo' in state.vals) state.vals.caseNo = '';
      try {
        var cnEl = root && root.querySelector('[data-k="caseNo"]');
        if (cnEl) cnEl.value = '';
      } catch (e) { /* 무시 */ }
    }
    state.lookupAddr = addr;
    state.lastReq = state.caseHit ? String(state.caseHit.caseNo || '') : addr;
    state.lookupState = 'loading';
    state.lookupError = '';
    paintSrc();
    var url = API_BASE + '/lookup?addr=' + encodeURIComponent(addr) + '&months=6';
    var mine = addr;
    fetch(url, { method: 'GET', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (state.lookupAddr !== mine) return;   // 그 사이 다른 주소를 조회했습니다.
        if (!j || j.ok !== true) {
          state.lookupState = 'error';
          state.lookupError = (j && (j.reason || (j.geo && j.geo.reason) || j.error)) || '주소를 알아보지 못했습니다.';
          paintSrc();
          return;
        }
        state.lookup = j;
        state.lookupState = 'ok';
        applyLookup(j, { keepAddr: opts.keepAddr, caseItem: opts.caseItem });
        render();
      })
      .catch(function (e) {
        if (state.lookupAddr !== mine) return;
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
    state.addr = String(opts.addr || '').trim();
    state.caseNo = String(opts.caseNo || '').trim();
    state.caseHit = null;
    state.appraisalAuto = false;
    if (opts.type !== 'npl') state.images = {};
    applyInputs();
    if (!el.__dsBound) { bind(); el.__dsBound = true; }
    ensureCss();
    if (state.caseNo) {
      render();
      runCaseLookup(state.caseNo, { force: true });
      return;
    }
    if (!state.addr) {
      // 대상이 없으면 예시값으로 돌아가므로, 다른 주소의 조회 결과를 남겨 두지 않습니다.
      state.lookup = null;
      state.lookupState = '';
      state.lookupError = '';
      state.lookupAddr = '';
      state.lastReq = '';
      render();
      return;
    }
    var given = state.addr;
    if (state.lookup && state.lookupState === 'ok' && given === state.lookupAddr) {
      applyLookup(state.lookup);
      render();
      return;
    }
    render();
    runLookup(given, { force: true });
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
    ensureCss();
    var keep = null, caret = null;
    try {
      var act0 = doc.activeElement;
      if (act0 && act0.dataset && act0.dataset.k && root.contains(act0)) {
        keep = act0.dataset.k;
        caret = act0.selectionStart;
      }
    } catch (e) { keep = null; }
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
    restoreFocus(keep, caret);
  }

  // 조회 뒤에도 방금 치던 칸에 커서를 그대로 둡니다.
  function restoreFocus(key, caret) {
    if (!key || !root) return;
    var el = root.querySelector('[data-k="' + key + '"]');
    if (!el || !el.focus) return;
    try {
      el.focus();
      if (caret !== null && caret !== undefined && el.setSelectionRange) el.setSelectionRange(caret, caret);
    } catch (e) { /* 무시 */ }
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
          var ph = r.ph ? ' placeholder="' + esc(r.ph) + '"' : '';
          if (r.k === 'addr' || r.k === 'caseNo') {
            inner = '<span class="ds-addrwrap"><input class="ds-in txt" data-k="' + r.k + '" value="' + esc(val) + '"' + ph + '>' +
              '<button type="button" class="ds-lk" data-ds="lookup" data-lk="' + r.k + '" title="이 ' + (r.k === 'addr' ? '주소' : '사건번호') + '로 바로 조회">조회</button></span>';
          } else {
            inner = '<input class="ds-in txt" data-k="' + r.k + '" value="' + esc(val) + '"' + ph + '>';
          }
        } else {
          inner = '<span class="ds-unit"><input class="ds-in" data-k="' + r.k + '" inputmode="decimal" value="' +
            esc(r.kind === 'money' ? fmt(val) : String(val)) + '">' + (r.unit ? '<em>' + r.unit + '</em>' : '') + '</span>';
        }
        return '<div class="ds-row' + (r.k === 'addr' || r.k === 'caseNo' ? ' ds-row-addr' : '') + '"><span class="ds-lb">' + esc(r.label) + '</span>' + inner + '</div>';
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
      if (!t || !t.dataset) return;
      if (t.dataset.k) {
        state.vals[t.dataset.k] = t.value;
        if (t.dataset.k === 'appraisal') state.appraisalAuto = false;
        paint();
      }
      if (t.dataset.k === 'addr' || t.dataset.k === 'caseNo') autoLookup(t.dataset.k, t.value);
    });
    root.addEventListener('keydown', function (e) {
      var t = e.target;
      if (!t || !t.dataset || (t.dataset.k !== 'addr' && t.dataset.k !== 'caseNo')) return;
      if (e.key !== 'Enter') return;
      e.preventDefault();
      state.vals[t.dataset.k] = t.value;
      lookupField(t.dataset.k, t.value);
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.dataset && (t.dataset.k === 'addr' || t.dataset.k === 'caseNo')) {
        var fv = String(t.value || '').trim();
        if (fv && fv !== state.lastCommit) { state.lastCommit = fv; state.vals[t.dataset.k] = fv; lookupField(t.dataset.k, fv); }
        return;
      }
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
      if (b) { act(b.dataset.ds, b.dataset.lk); return; }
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

  // ── 입력칸 → 바로 조회 (Enter · 포커스 이동 · [조회] 버튼 · 잠시 멈추면 자동)
  function syncTop(v) {
    try {
      ['dSheetAddr', 'c5Addr'].forEach(function (id) {
        var el = doc.getElementById(id);
        if (el && String(el.value || '').trim() !== v) el.value = v;
      });
    } catch (e) { /* 무시 */ }
  }

  function lookupField(key, val) {
    var v = String(val === undefined || val === null ? '' : val).trim();
    if (!v) { runLookup('', { force: true }); return; }
    state.lastCommit = v;
    syncTop(v);
    if (key === 'caseNo' || parseTarget(v).caseNo) runCaseLookup(v, { force: true });
    else runAddrLookup(v, { force: true });
  }

  var autoTimer = null;
  function autoLookup(key, val) {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    var v = String(val === undefined || val === null ? '' : val).trim();
    if (!v) return;
    var p = parseTarget(v);
    var probe = key === 'caseNo' ? v : p.addr;
    if (!looksComplete(probe)) return;
    if (probe === state.lastReq) return;
    if (key === 'caseNo' && findCase(v)) {   // 등록된 사건번호면 기다리지 않고 바로
      lookupField('caseNo', v);
      return;
    }
    autoTimer = setTimeout(function () {
      autoTimer = null;
      var now = state.vals ? String(state.vals[key] || '').trim() : '';
      if (!now || now !== v) return;          // 그 사이 더 입력했으면 다음에
      if (now === state.lastReq) return;
      lookupField(key, now);
    }, 1200);
  }

  function act(kind, field) {
    if (kind === 'reset') { state.vals = defaults(state.type); state.images = {}; state.caseHit = null; state.appraisalAuto = false; state.lookup = null; state.lookupState = ''; state.lookupAddr = ''; state.lastReq = ''; state.lastCommit = ''; render(); return; }
    if (kind === 'recalc') { paint(); return; }
    if (kind === 'lookup') {
      var v = field ? String((state.vals || {})[field] || '').trim() : '';
      if (v) lookupField(field, v);
      else runLookup('', { force: true });
      return;
    }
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
    Array.prototype.forEach.call(clone.querySelectorAll('.ds-lk'), function (x) { x.remove(); });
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

    function run(type, opts) {
      type = type || host.__c5Type || 'auction';
      opts = opts || {};
      var raw = opts.raw === undefined ? (input ? input.value : '') : opts.raw;
      var p = parseTarget(raw);
      var target = String(p.addr || p.caseNo || '').trim();
      var mounted = out.querySelector('.ds-paper') || out.querySelector('.ds-nplhead');
      host.__c5Type = type;
      markButtons(type);
      if (mounted && state.type === type && target === String(host.__c5Target || '')) {
        // 같은 대상·같은 유형이면 고쳐 쓴 숫자를 그대로 두고 다시 그립니다.
        if (p.addr) state.vals.addr = p.addr;
        if (p.caseNo) state.vals.caseNo = p.caseNo;
        state.addr = p.addr;
        state.caseNo = p.caseNo;
        render();
        if (opts.force) runLookup(target, { force: true });
      } else {
        host.__c5Target = target;
        mount(out, { type: type, addr: p.addr, caseNo: p.caseNo });
      }
    }

    if (!host.__c5Bound) {
      types.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-type]') : null;
        if (!b) return;
        run(b.getAttribute('data-type'));
      });
      if (input) {
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); run(host.__c5Type, { force: true }); }
        });
        input.addEventListener('change', function () {
          var v = String(input.value || '').trim();
          if (v && v !== host.__c5Target) run(host.__c5Type, { force: true });
        });
        var timer = null;
        input.addEventListener('input', function () {
          if (timer) { clearTimeout(timer); timer = null; }
          var v = String(input.value || '').trim();
          if (!v || !looksComplete(v) || v === state.lastReq) return;
          var p = parseTarget(v);
          if (p.caseNo && findCase(p.caseNo)) {   // 등록된 사건번호면 바로
            run(host.__c5Type, { raw: v, force: true });
            return;
          }
          timer = setTimeout(function () {
            timer = null;
            var now = String(input.value || '').trim();
            if (now !== v || now === state.lastReq) return;
            run(host.__c5Type, { raw: now, force: true });
          }, 1200);
        });
      }
      host.__c5Bound = true;
    }
    run(host.__c5Type || 'auction');
  }

  global.DIAG5 = {
    TYPES: TYPES,
    mount: mount,
    mountView: mountView,
    render: render,
    staticHtml: staticHtml,
    lookup: runLookup,
    findCase: findCase,
    casebook: casebook,
    parseTarget: parseTarget,
    looksComplete: looksComplete,
    get state() { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
