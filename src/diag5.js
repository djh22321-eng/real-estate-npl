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
  // 면적은 소수 둘째자리까지 그대로 (64.38㎡ → 64.38㎡)
  function fmtA(v) { var x = n(v); return (Math.round(x * 100) / 100).toLocaleString('ko-KR'); }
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
          { k: 'bidRate', label: '예상 낙찰가율', kind: 'num', def: 78, unit: '%',
            hint: '최저입찰가에 그대로 입찰하면 100%. 사건번호로 조회하면 그 물건의 최저가에 맞춰 자동으로 채웁니다.' },
          { k: 'bidTarget', label: '입찰가 지정 (0이면 최저가×낙찰가율)', kind: 'money', def: 0,
            hint: '사건번호로 조회하면 그 물건의 최저입찰가가 그대로 들어갑니다(홈 카드와 같은 값).' }
        ] },
        { group: '권리·비용', rows: [
          { k: 'maxClaim', label: '채권최고액 (등기부상 빚 최대 한도)', kind: 'money', def: 360000000,
            need: '등기부등본의 채권최고액(근저당)을 넣어 주세요 · 근저당이 없으면 0' },
          { k: 'senior', label: '선순위 빚·보증금 (나보다 먼저 받는 돈)', kind: 'money', def: 0 },
          { k: 'deposit', label: '임차보증금', kind: 'money', def: 0 },
          { k: 'takeDeposit', label: '보증금 인수', kind: 'select', def: 'no', options: [['no', '인수 없음(내가 안 갚음)'], ['yes', '인수함(내가 돌려줘야 함)']] },
          { k: 'taxRate', label: '취득세율', kind: 'num', def: 4.6, unit: '%' },
          { k: 'regRate', label: '등기·이전비율', kind: 'num', def: 1.4, unit: '%' },
          { k: 'depositRate', label: '입찰보증금 비율', kind: 'num', def: 10, unit: '%',
            hint: '법원 경매 10%, 재매각 사건은 20%입니다.' },
          { k: 'evict', label: '명도비', kind: 'money', def: 5000000 },
          { k: 'dd', label: '실사·기타', kind: 'money', def: 0 }
        ] },
        { group: '매도·수익', rows: [
          { k: 'market', label: '주변 시세', kind: 'money', def: 460000000,
            need: '국토부 실거래가로 확인하지 못했습니다 · 확인한 시세를 넣어 주세요' },
          { k: 'saleTarget', label: '보수적 매도가 (0이면 시세×%)', kind: 'money', def: 0,
            hint: '물건별로 정한 보수적 매도가가 있으면 그 금액을 그대로 씁니다(홈 카드·분석기와 같은 값).' },
          { k: 'saleRatio', label: '매도가(시세 대비)', kind: 'num', def: 95, unit: '%' },
          { k: 'sellFee', label: '매도 수수료', kind: 'num', def: 0.5, unit: '%' },
          { k: 'ltv', label: 'LTV(낙찰가 대비 대출)', kind: 'num', def: 60, unit: '%' },
          { k: 'rate', label: '대출 금리', kind: 'num', def: 4.5, unit: '%/년' },
          { k: 'months', label: '보유 기간', kind: 'num', def: 8, unit: '개월' }
        ] }
      ],
      calc: function (s) {
        var ap = won(s.appraisal);
        if (!ap) {
          // 감정가가 없으면(예시값을 비운 상태) 숫자를 지어내지 않고 안내만 남깁니다.
          return {
            nd: '감정가가 없어 계산하지 않았습니다. 대법원 경매정보·온비드 매각공고의 감정가를 넣으면 최저입찰가·실투자금·순수익이 바로 계산됩니다.',
            kpis: [['최저입찰가', '—', '감정가 입력 후 계산'], ['예상 낙찰가', '—', '감정가 입력 후 계산'],
              ['실투자금', '—', '감정가 입력 후 계산'], ['예상 순수익', '—', '감정가 입력 후 계산']],
            income: [], cost: [], profit: 0, roi: 0, annual: 0, notes: []
          };
        }
        var minPrice = ap * Math.pow(1 - n(s.cutRate) / 100, Math.max(0, n(s.fails)));
        var bid = won(s.bidTarget) || minPrice * n(s.bidRate) / 100;
        var acq = bid * n(s.taxRate) / 100;
        var reg = bid * n(s.regRate) / 100;
        var deposit = s.takeDeposit === 'yes' ? won(s.deposit) : 0;
        var months = Math.max(1, n(s.months));
        // 2026-12-01 표준 공식 — 홈 카드·분석기와 같은 숫자가 나오도록 맞췄습니다.
        //  · 실투자금 = 낙찰가 + 취득세 + 등기 + 명도비 + 기타 + 인수보증금 + 보유이자 − 대출
        //  · 순이익 = 매도가 − 매도수수료 − (낙찰가 + 취득세 + 등기 + 명도비 + 기타 + 인수보증금 + 보유이자)
        var loan = bid * n(s.ltv) / 100;
        var interest = loan * n(s.rate) / 100 * months / 12;
        var spend = bid + acq + reg + won(s.evict) + won(s.dd) + deposit + interest;
        var invest = spend - loan;
        var sale = won(s.saleTarget) || won(s.market) * n(s.saleRatio) / 100;
        var fee = sale * n(s.sellFee) / 100;
        var profit = sale - fee - spend;
        var roi = invest ? profit / invest : 0;
        var dRate = n(s.depositRate) || state.depositRate || 10;
        return {
          kpis: [
            ['최저입찰가', fmt(minPrice), fmt(s.fails) + '회 유찰 · 저감 ' + fmt(s.cutRate) + '%'],
            ['예상 낙찰가', fmt(bid), '낙찰가율 ' + fmt(s.bidRate) + '%'],
            ['실투자금', fmt(invest), '대출 ' + fmt(loan) + ' 제외 · 이자 ' + fmt(interest) + ' 포함' + (deposit ? ' · 보증금 인수' : '')],
            ['예상 순수익', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi * 12 / months)]
          ],
          income: [['예상 매도가', sale], ['임차보증금 승계', 0]],
          cost: [['낙찰가', bid], ['취득세 ' + fmt1(s.taxRate) + '%', acq], ['등기·이전', reg],
            ['명도비', won(s.evict)], ['실사·기타', won(s.dd)], ['인수 보증금', deposit],
            ['보유이자(' + months + '개월)', interest], ['(−) 대출', -loan], ['매도 수수료', fee]],
          profit: profit, roi: roi, annual: roi * 12 / months,
          deal: { market: won(s.market), buy: bid, gain: won(s.market) - bid, profit: profit, roi: roi, kind: 'auction',
            depositRate: dRate, deposit: Math.round(minPrice * dRate / 100), assumeDeposit: deposit },
          notes: ['입찰보증금 ' + dRate + '% · 실투자금에 보유이자 ' + fmt(interest) + '원 포함(홈 카드·분석기와 같은 기준)']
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
          { k: 'land', label: '대지면적', kind: 'num', def: 1000, unit: '㎡', need: '건축물대장에서 대지면적을 확인하지 못했습니다 · 직접 입력해 주세요' },
          { k: 'far', label: '용적률', kind: 'num', def: 200, unit: '%', need: '용적률을 확인하지 못했습니다 · 토지이음·조례에서 확인해 넣어 주세요' },
          { k: 'buildRatio', label: '건폐율', kind: 'num', def: 60, unit: '%', need: '건폐율을 확인하지 못했습니다 · 토지이음·조례에서 확인해 넣어 주세요' },
          { k: 'use', label: '건축 용도', kind: 'text', def: '공동주택 60세대' }
        ] },
        { group: '사업비', note: '※ 토지비·공사비는 공공데이터에 없는 예시값입니다. 실제 값을 넣으면 총사업비·사업이익이 바로 다시 계산됩니다.', rows: [
          { k: 'landPrice', label: '토지비', kind: 'money', def: 3000000000, eg: true },
          { k: 'buildPerPy', label: '공사비(평당)', kind: 'money', def: 4500000, eg: true },
          { k: 'designPct', label: '설계·인허가', kind: 'num', def: 5, unit: '%공사비' },
          { k: 'financePct', label: '금융비', kind: 'num', def: 5, unit: '%' },
          { k: 'etcPct', label: '예비비·기타', kind: 'num', def: 3, unit: '%' }
        ] },
        { group: '분양·수익', note: '※ 분양가는 공공데이터에 없는 예시값입니다. 실제 분양가를 넣어 주세요.', rows: [
          { k: 'salePerPy', label: '분양가(평당)', kind: 'money', def: 12000000, eg: true },
          { k: 'saleRate', label: '분양률', kind: 'num', def: 95, unit: '%' },
          { k: 'months', label: '사업 기간', kind: 'num', def: 30, unit: '개월' }
        ] }
      ],
      calc: function (s) {
        var blank = function (msg) {
          return {
            nd: msg,
            kpis: [['연면적', '—', '대지면적·용적률 입력 후 계산'], ['분양수입', '—', '분양가 입력 후 계산'],
              ['총사업비', '—', '사업비 입력 후 계산'], ['사업이익', '—', '사업비·분양가 입력 후 계산']],
            income: [], cost: [], profit: 0, roi: 0, annual: 0, notes: []
          };
        };
        if (!n(s.land)) return blank('대지면적을 확인하지 못했습니다. 건축물대장·토지이음에서 확인한 대지면적을 넣어 주세요.');
        if (!n(s.far)) return blank('용적률을 확인하지 못했습니다. 토지이음·지자체 조례에서 확인해 넣어 주세요.');
        if (!n(s.salePerPy)) return blank('분양가(평당)를 넣으면 분양수입·사업이익이 계산됩니다.');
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
          { k: 'rent', label: '월 임대료', kind: 'money', def: 1500000,
            need: '월 임대료를 넣으면 임대수익·Cap Rate가 계산됩니다' },
          { k: 'vacancy', label: '공실률', kind: 'num', def: 5, unit: '%' }
        ] },
        { group: '매도 계획', rows: [
          { k: 'saleAfter', label: '매도 예상가', kind: 'money', def: 550000000 },
          { k: 'sellFee', label: '매도 수수료', kind: 'num', def: 0.5, unit: '%' }
        ] }
      ],
      calc: function (s) {
        var price = won(s.price);
        if (!price) {
          return {
            nd: '매매가(또는 주변 시세)가 없어 계산하지 않았습니다. 매매가를 넣으면 대출·실투자금·수익률이 바로 계산됩니다.',
            kpis: [['실투자금(자기자본)', '—', '매매가 입력 후 계산'], ['연 임대수익', '—', '매매가 입력 후 계산'],
              ['Cap Rate', '—', '매매가 입력 후 계산'], ['총수익(차익+임대)', '—', '매매가 입력 후 계산']],
            income: [], cost: [], profit: 0, roi: 0, annual: 0, notes: []
          };
        }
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
            ['연 임대수익', fmt(rentYear), n(s.rent) ? '월 ' + fmt(s.rent) + ' · 공실 ' + fmt(s.vacancy) + '%' : '월 임대료를 입력하면 계산됩니다'],
            ['Cap Rate', n(s.rent) ? pct(rentYear / (price + acq + reg + won(s.other))) : '—', n(s.rent) ? '매입원가 대비' : '월 임대료 입력 후'],
            ['총수익(차익+임대)', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi * 12 / Math.max(1, n(s.months)))]
          ],
          income: [['매도가', sale], ['보유기간 임대수익', rentTotal]],
          cost: [['매매가', price], ['취득세', acq], ['등기·이전', reg], ['대출이자', interest],
            ['실사·기타', won(s.other)], ['매도 수수료', fee]],
          profit: profit, roi: roi, annual: roi * 12 / Math.max(1, n(s.months)),
          deal: { market: won(s.market), buy: price, gain: won(s.market) - price, profit: profit, roi: roi, kind: 'buy' },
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
          { k: 'market', label: '주변 시세', kind: 'money', def: 500000000,
            need: '국토부 실거래가로 확인하지 못했습니다 · 확인한 시세를 넣어 주세요' },
          { k: 'ask', label: '희망 매도가', kind: 'money', def: 520000000 },
          { k: 'cost', label: '취득원가(취득세 포함)', kind: 'money', def: 400000000,
            need: '취득원가(매입가)를 입력하면 차익·양도세가 계산됩니다' },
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
        // 취득원가는 공공데이터에 없습니다. 비어 있으면(0) 양도세·차익을 지어내지 않습니다.
        var hasCost = cost > 0;
        var fee = ask * n(s.feeRate) / 100;
        var gain = hasCost ? Math.max(0, ask - cost) : 0;
        var tax = hasCost ? gain * n(s.taxRate) / 100 : 0;
        var net = ask - fee - tax - won(s.other);
        var profit = hasCost ? net - cost : 0;
        var roi = hasCost && cost ? profit / cost : 0;
        var gap = market ? ask / market - 1 : 0;
        var costRows = [['중개수수료', fee]];
        if (hasCost) costRows.push(['양도세(간이)', tax]);
        costRows.push(['말소·이사 등', won(s.other)]);
        if (hasCost) costRows.push(['취득원가', cost]);
        var notes = ['양도세는 보유·거주 기간, 조정대상지역 여부, 1세대1주택 비과세 등에 따라 크게 달라집니다. 국세청 홈택스 모의계산으로 확인하세요.'];
        if (!hasCost) notes.unshift('취득원가(매입가)를 입력하면 양도세와 원가 대비 차익이 계산됩니다. 지금은 취득원가를 쓰지 않고 실수령액(양도세 제외)만 보여 줍니다.');
        return {
          kpis: [
            market
              ? ['시세 대비', (gap >= 0 ? '+' : '') + pct(gap), '시세 ' + fmt(market) + ' · 희망가 ' + fmt(ask)]
              : ['시세 대비', '시세 미확인', '국토부 실거래가로 시세를 찾지 못했습니다', 'txt'],
            hasCost
              ? ['중개·세금', fmt(fee + tax + won(s.other)), '수수료 ' + fmt(fee) + ' + 양도세 ' + fmt(tax)]
              : ['중개·기타', fmt(fee + won(s.other)), '수수료 ' + fmt(fee) + ' + 말소·이사 등 ' + fmt(won(s.other)) + ' · 양도세는 취득원가 입력 후'],
            ['실수령액', fmt(net), hasCost ? '매도가 − 비용·세금' : '매도가 − 중개수수료·기타 (양도세 제외)'],
            hasCost
              ? ['원가 대비 차익', fmt(profit), '수익률 ' + pct(roi) + ' · 연 ' + pct(roi / Math.max(1, n(s.years)))]
              : ['원가 대비 차익', '취득원가 미입력', '취득원가(매입가)를 넣으면 차익·수익률이 계산됩니다', 'txt']
          ],
          income: [['매도가', ask]],
          cost: costRows,
          profit: profit, roi: roi, annual: roi / Math.max(1, n(s.years)),
          noCost: !hasCost,
          profitText: hasCost ? '' : '취득원가 입력 후 계산',
          roiText: hasCost ? '' : '—',
          annualText: hasCost ? '' : '—',
          notes: notes
        };
      }
    }
  };

  var state = {
    depositRate: 10,
    type: 'auction', vals: {}, images: {}, addr: '', caseNo: '',
    lookup: null, lookupState: '', lookupError: '', lookupAddr: '',
    caseHit: null, lastReq: '', lastCommit: '', appraisalAuto: false, must: {},
    paste: null, roadAddr: '', marketBlocked: false,
    // 2026-12-01 : 3회를 넘겼을 때 숫자를 가리지 않는 안내 배너 상태
    nudge: false, nudgeOff: false,
    // 2026-12-01 : 어떤 칸이 '조회로 자동 채움'된 값인지 기억합니다.
    //   true = 자동 채움(새 주소·새 시세로 다시 맞춰야 하는 값) / false = 사용자가 직접 고친 값.
    auto: {}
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

  /* ───────────────────────── 무료 = 주소 조회 + 5종 계산 (제한 없음)
     · 2026-12-01 : **주소 조회와 5종 계산은 횟수 제한이 없습니다.** 언제나 실제 공공데이터로 계산합니다.
       (예전에는 3회를 넘기면 조회를 막고 표준 예시값을 그대로 남겨 두어, 1단계는 실제 시세인데
        아래 계산표만 4억 6,000만 같은 예시값으로 보이는 원인이 됐습니다. 그 잠금을 없앴습니다.)
     · 정회원 전환 안내는 **부가·저장 기능**(A4 인쇄/PDF · HTML 저장 · 경매·등기부 붙여넣기 ·
       보수적 마지노선 입찰가 3안)에만 겁니다. 3회를 넘기면 숫자를 건드리지 않는 안내 배너만 띄웁니다.
     · 관리자(#admin 로그인)·정회원(member=1)에게는 제한을 걸지 않습니다. */
  var TRIAL_KEY = 'llanoTrialV1';
  var TRIAL_LIMIT = 3;
  var MEMBER_KEY = 'llanoMember';
  var TRIAL = (function () {
    function read() {
      try {
        var raw = global.localStorage && global.localStorage.getItem(TRIAL_KEY);
        var o = raw ? JSON.parse(raw) : null;
        if (!o || typeof o !== 'object') o = {};
        o.used = Number(o.used) > 0 ? Number(o.used) : 0;      // 인쇄·저장 등 부가 기능 사용 횟수
        o.views = Number(o.views) > 0 ? Number(o.views) : 0;    // 주소 조회 횟수(세기만 함 — 막지 않음)
        if (!(o.addrs instanceof Array)) o.addrs = [];
        // 2026-12-01 이전 판은 주소 조회까지 used에 셌습니다. 그 값을 조회 횟수로 옮겨,
        //  조회만 하다 잠긴 사용자도 인쇄·저장 무료 3회는 그대로 쓰게 합니다.
        if (!o.v2) { o.views = Math.max(o.views, o.used); o.used = 0; o.v2 = 1; write(o); }
        return o;
      } catch (e) { return { used: 0, views: 0, addrs: [], v2: 1 }; }
    }
    function write(o) { try { global.localStorage && global.localStorage.setItem(TRIAL_KEY, JSON.stringify(o)); } catch (e) { /* 무시 */ } }
    function isAdmin() {
      try { return !!(global.sessionStorage && global.sessionStorage.getItem('llano_admin_auth_v1') === '1'); } catch (e) { return false; }
    }
    function isMember() {
      try {
        if (global.localStorage && global.localStorage.getItem(MEMBER_KEY) === '1') return true;
        var q = String((global.location && global.location.search) || '');
        if (/[?&]member=1(&|$)/.test(q)) { global.localStorage.setItem(MEMBER_KEY, '1'); return true; }
        return false;
      } catch (e) { return false; }
    }
    function used() { return read().used; }
    function left() { return Math.max(0, TRIAL_LIMIT - used()); }
    function unlimited() { return isAdmin() || isMember(); }
    // 부가·저장 기능(인쇄·HTML 저장·붙여넣기·마지노선)만 3회까지 무료로 셉니다.
    function use(tag) {
      if (unlimited()) return { ok: true, left: TRIAL_LIMIT, counted: false, unlimited: true };
      var o = read();
      var t = String(tag || '').trim();
      if (t && o.addrs.indexOf(t) >= 0) return { ok: o.used < TRIAL_LIMIT, left: Math.max(0, TRIAL_LIMIT - o.used), counted: false };
      if (o.used >= TRIAL_LIMIT) return { ok: false, left: 0, counted: false };
      o.used += 1;
      if (t) o.addrs = o.addrs.concat([t]).slice(-20);
      write(o);
      paintChips();
      return { ok: o.used <= TRIAL_LIMIT, left: Math.max(0, TRIAL_LIMIT - o.used), counted: true };
    }
    // 주소 조회 — 횟수를 세기만 하고 **절대 막지 않습니다**. 3회를 넘으면 안내 배너만 띄웁니다.
    function count(tag) {
      if (unlimited()) return { ok: true, n: 0, nudge: false };
      var o = read();
      var t = String(tag || '').trim();
      if (!(t && o.addrs.indexOf('v:' + t) >= 0)) {
        o.views += 1;
        if (t) o.addrs = o.addrs.concat(['v:' + t]).slice(-30);
        write(o);
      }
      return { ok: true, n: o.views, nudge: o.views > TRIAL_LIMIT };
    }
    function views() { return read().views; }
    function can() { return true; }   // 조회·계산은 언제나 허용 (부가 기능만 use()로 셉니다)
    function reset() { write({ used: 0, views: 0, addrs: [], v2: 1 }); paintChips(); }
    return { limit: TRIAL_LIMIT, used: used, left: left, use: use, count: count, views: views, can: can, reset: reset, isAdmin: isAdmin, isMember: isMember, unlimited: unlimited };
  })();

  function trialChipHtml() {
    if (TRIAL.unlimited()) {
      return '<span class="ds-trial member" data-ds-trial>' + (TRIAL.isAdmin() ? '관리자 · 제한 없음' : '정회원 · 제한 없음') + '</span>';
    }
    return '<span class="ds-trial" data-ds-trial>조회·계산 무제한 · 인쇄/저장 ' + TRIAL.left() + '/' + TRIAL.limit + '</span>';
  }
  function paintChips() {
    try {
      var all = doc.querySelectorAll('[data-ds-trial]');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (TRIAL.unlimited()) {
          el.className = 'ds-trial member';
          el.textContent = TRIAL.isAdmin() ? '관리자 · 제한 없음' : '정회원 · 제한 없음';
        } else {
          el.className = 'ds-trial';
          el.textContent = '조회·계산 무제한 · 인쇄/저장 ' + TRIAL.left() + '/' + TRIAL.limit;
        }
      }
    } catch (e) { /* 무시 */ }
  }

  // 3회를 넘겨도 계산은 그대로 — **숫자를 가리지 않는** 안내 배너만 띄웁니다.
  function nudgeHtml() {
    if (!state.nudge || state.nudgeOff || TRIAL.unlimited()) return '';
    return '<div class="ds-nudge">' +
      '<span>✅ <b>주소 조회·5종 계산은 계속 무제한 무료</b>입니다. <b>A4 인쇄·PDF·HTML 저장</b>과 경매·등기부 붙여넣기 자동채움만 정회원 기능입니다.</span>' +
      '<button type="button" class="ds-nudge-b" data-ds="nudge-show">정회원 안내</button>' +
      '<button type="button" class="ds-nudge-x" data-ds="nudge-off" aria-label="닫기">×</button>' +
      '</div>';
  }

  // 얼리버드 정회원 안내 — 무료 3회를 다 쎼거나 정회원 기능을 누를 때.
  var EARLY_BIRD = {
    price: '19,000원', listPrice: '49,000원', seats: 30,
    mail: 'llanodiscovery@naver.com',
    kakao: 'https://open.kakao.com/o/sJNeXgZi'
  };
  function ensureTrialCss() {
    if (doc.getElementById('ds-trial-style')) return;
    var st = doc.createElement('style');
    st.id = 'ds-trial-style';
    st.textContent = [
      '.ds-trial{display:inline-block;margin-left:6px;padding:3px 9px;border-radius:999px;background:#ECFDF5;color:#15803D;border:1px solid #A7F3D0;font-size:13.5px;font-weight:800;white-space:nowrap}',
      '.ds-trial.off{background:#FEF2F2;color:#B91C1C;border-color:#FECACA}',
      '.ds-trial.member{background:#EFF6FF;color:#1D4ED8;border-color:#BFDBFE}',
      '.ds-nudge{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;padding:10px 12px;border-radius:10px;background:#F0FDF4;border:1px solid #BBF7D0;font-size:13.5px;line-height:1.55;color:#14532D}',
      '.ds-nudge span{flex:1 1 260px;min-width:0}',
      '.ds-nudge b{font-weight:900}',
      '.ds-nudge-b{border:1px solid #15803D;background:#fff;color:#15803D;border-radius:8px;padding:6px 11px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap}',
      '.ds-nudge-x{border:0;background:transparent;color:#475569;font-size:18px;line-height:1;cursor:pointer;padding:0 2px}',
      '.ds-eb-wrap{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}',
      '.ds-eb{width:100%;max-width:430px;background:#fff;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.35);padding:22px 20px 18px;font-family:inherit;color:#0F172A}',
      '.ds-eb h3{margin:0;font-size:18px;font-weight:900;letter-spacing:-.03em;line-height:1.4}',
      '.ds-eb .ds-eb-badge{display:inline-block;background:#DC2626;color:#fff;font-size:13px;font-weight:900;border-radius:999px;padding:3px 10px;margin-bottom:8px}',
      '.ds-eb p{margin:8px 0 0;font-size:13px;line-height:1.65;color:#334155}',
      '.ds-eb .ds-eb-price{margin-top:12px;padding:12px 14px;border-radius:12px;background:#F0FDF4;border:1px solid #BBF7D0}',
      '.ds-eb .ds-eb-price b{font-size:24px;font-weight:900;color:#15803D;letter-spacing:-.03em}',
      '.ds-eb .ds-eb-price s{color:#475569;font-size:13px;margin-left:6px}',
      '.ds-eb .ds-eb-price span{display:block;font-size:13.5px;color:#166534;font-weight:700;margin-top:2px}',
      '.ds-eb ul{margin:10px 0 0;padding-left:18px;font-size:12.5px;line-height:1.75;color:#334155}',
      '.ds-eb .ds-eb-btns{display:flex;flex-direction:column;gap:8px;margin-top:14px}',
      '.ds-eb a.ds-eb-btn{display:block;text-align:center;text-decoration:none;padding:11px 12px;border-radius:10px;font-size:13.5px;font-weight:800}',
      '.ds-eb a.pri{background:#15803D;color:#fff}',
      '.ds-eb a.sec{background:#F1F5F9;color:#0F172A;border:1px solid #CBD5E1}',
      '.ds-eb .ds-eb-x{position:absolute;top:10px;right:12px;border:0;background:transparent;font-size:20px;color:#475569;cursor:pointer}',
      '.ds-eb .ds-eb-foot{margin-top:10px;font-size:13px;color:#475569;text-align:center}'
    ].join('\n');
    doc.head.appendChild(st);
  }
  function openEarlyBird(reason) {
    ensureTrialCss();
    try { var old = doc.querySelector('.ds-eb-wrap'); if (old) old.remove(); } catch (e) { /* 무시 */ }
    var why = reason === 'print'
      ? 'A4 1장 PDF · 보고서 저장은 정회원 기능입니다.'
      : reason === 'margin'
        ? '보수적 마지노선 입찰가(3안)는 정회원 기능입니다.'
        : reason === 'paste'
          ? '경매·등기부 붙여넣기 자동채움은 정회원 기능입니다.'
          : '주소 조회·5종 계산은 무료입니다. 인쇄·PDF·저장은 정회원 기능입니다.';
    var wrap = doc.createElement('div');
    wrap.className = 'ds-eb-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML =
      '<div class="ds-eb" style="position:relative">' +
      '<button type="button" class="ds-eb-x" aria-label="닫기">×</button>' +
      '<span class="ds-eb-badge">얼리버드 · 선착순 ' + EARLY_BIRD.seats + '명</span>' +
      '<h3>' + esc(why) + '<br>첫 달 ' + EARLY_BIRD.price + '으로 계속 쓰세요</h3>' +
      '<div class="ds-eb-price"><b>월 ' + EARLY_BIRD.price + '</b><s>정가 월 ' + EARLY_BIRD.listPrice + '</s>' +
      '<span>얼리버드 정회원 · 선착순 ' + EARLY_BIRD.seats + '명 한정 (첫 달 이후 월 ' + EARLY_BIRD.listPrice + ')</span></div>' +
      '<ul>' +
      '<li>전국 저평가 경매·공매 물건 <b>주 2회</b> 발굴 리포트</li>' +
      '<li>보수·기본·공격 <b>입찰가 3안</b> + 배당표</li>' +
      '<li>5종 1장 계산기 <b>무제한</b> · A4 PDF 저장·인쇄</li>' +
      '<li>권리분석·실거래·건축물대장 자동 조회 무제한</li>' +
      '</ul>' +
      '<div class="ds-eb-btns">' +
      '<a class="ds-eb-btn pri" href="' + EARLY_BIRD.kakao + '" target="_blank" rel="noopener">💬 카카오톡으로 바로 가입하기</a>' +
      '<a class="ds-eb-btn sec" href="mailto:' + EARLY_BIRD.mail + '?subject=' + encodeURIComponent('[LLANO 얼리버드 정회원] 첫 달 19,000원 신청') + '&body=' + encodeURIComponent('성함 / 연락처 / 물건 관심 지역을 적어 보내주세요.\n\n· 얼리버드 첫 달 19,000원 (정가 월 49,000원)\n· 선착순 30명\n') + '">✉️ 메일로 신청 (' + EARLY_BIRD.mail + ')</a>' +
      '<a class="ds-eb-btn sec" href="#apply" data-eb-apply="1">📝 사이트 신청 폼으로 이동</a>' +
      '</div>' +
      '<div class="ds-eb-foot">가입·결제 확인 후 정회원 링크를 보내 드립니다 · 언제든 해지할 수 있습니다</div>' +
      '</div>';
    doc.body.appendChild(wrap);
    var x = wrap.querySelector('.ds-eb-x');
    if (x) x.onclick = function () { wrap.remove(); };
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { wrap.remove(); return; }
      var ap = e.target.closest ? e.target.closest('[data-eb-apply]') : null;
      if (ap) {
        wrap.remove();
        try {
          var t = doc.getElementById('apply') || doc.getElementById('ctaMember');
          if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var m = doc.getElementById('memo') || doc.getElementById('fName');
          if (m && m.focus) setTimeout(function () { m.focus(); }, 400);
        } catch (err) { /* 무시 */ }
      }
    });
    return wrap;
  }

  // ───────────────────────── 사건번호 → 사이트에 등록된 분석 물건
  //   대법원 경매정보는 공개 API가 없지만, LLANO에 이미 조사·등록된 물건은 사건번호로
  //   바로 찾아 감정가·최저가·시세를 채우고, 그 지번으로 공공데이터를 한 번 더 보강합니다.
  var CASEBOOK_RAW = [
    {"caseNo": "2026타경5279", "name": "가산양우내안애애플 11층 1101호", "court": "서울남부지법", "bidDate": "2026-12-03", "addr": "서울특별시 금천구 가산동 141-2, 남부순환로 1266 가산양우내안애애플 제11층 제1101호", "jibun": "서울특별시 금천구 가산동 141-2", "market": 100500000, "low": 70400000, "appraisal": 110000000, "fails": 2, "failRate": 0.2, "evict": 2000000, "other": 985600, "size": "아파트 전용 12.04㎡ (3.6평) · 2013년 9월 준공 · 11층/18층", "type": "auction", "saleTarget": 95000000, "depositRate": 10, "riskNote": "임차권등기 말소조건부"},
    {"caseNo": "2026타경31491", "name": "송내대우아파트 104동 13층 1301호", "court": "인천지법 부천지원", "bidDate": "2026-12-08", "addr": "경기도 부천시 소사구 송내동 457-1, 경인로134번길 72 송내대우아파트 104동 1301호", "jibun": "경기도 부천시 소사구 송내동 457-1", "market": 430000000, "low": 315000000, "appraisal": 450000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 4410000, "size": "아파트 전용 80.67㎡ (24.4평) · 2001년 10월 준공 · 13층/15층", "type": "auction", "saleTarget": 415000000, "depositRate": 10},
    {"caseNo": "2026타경502707", "name": "태원아파트 4층 402호", "court": "인천지법", "bidDate": "2026-12-09", "addr": "인천광역시 부평구 부평동 451-77, 원적로488번길 32 태원아파트 4층 402호", "jibun": "인천광역시 부평구 부평동 451-77", "market": 145000000, "low": 80850000, "appraisal": 165000000, "fails": 2, "failRate": 0.3, "evict": 5000000, "other": 1131900, "size": "아파트 전용 59.82㎡ (18.1평) · 2002년 5월 준공 · 4층/6층", "type": "auction", "saleTarget": 140000000, "depositRate": 10, "riskNote": "임차인 배당요구 확인"},
    {"caseNo": "2026타경505433", "name": "계양효성해링턴플레이스 116동 901호", "court": "인천지법", "bidDate": "2026-12-10", "addr": "인천광역시 계양구 서운동 230, 서운로 34 계양효성해링턴플레이스 116동 901호", "jibun": "인천광역시 계양구 서운동 230", "market": 247000000, "low": 174300000, "appraisal": 249000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 2091600, "size": "아파트 전용 39.88㎡ (12.1평) · 2021년 준공 · 9층/31층", "type": "auction"},
    {"caseNo": "2026타경23", "name": "마곡우림필유 102동 108호 (1층)", "court": "서울남부지법", "bidDate": "2026-12-09", "addr": "서울특별시 강서구 마곡동 1467, 양천로28길 29 마곡우림필유아파트 102동 108호", "jibun": "서울특별시 강서구 마곡동 1467", "market": 888000000, "low": 659200000, "appraisal": 824000000, "fails": 1, "failRate": 0.2, "evict": 5000000, "other": 7910400, "size": "아파트 전용 74.95㎡ (22.7평) · 2003년 준공 · 1층/15층", "type": "auction"},
    {"caseNo": "2026타경61281", "name": "해오름마을3단지 제일풍경채그랑베뉴2차 302동 603호", "court": "의정부지법 고양지원", "bidDate": "2026-12-08", "addr": "경기도 파주시 다율동 1006, 청암로 161 해오름마을3단지 제일풍경채그랑베뉴2차 302동 603호", "jibun": "경기도 파주시 다율동 1006", "market": 480000000, "low": 300300000, "appraisal": 429000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 3603600, "size": "아파트 전용 84.96㎡ (25.7평) · 2023년 12월 준공 · 6층/23층", "type": "auction"},
    {"caseNo": "2026타경503887", "name": "서해그린아파트(서해3차) 1동 605호", "court": "인천지법", "bidDate": "2026-12-14", "addr": "인천광역시 계양구 계산동 954-30, 주부토로501번길 26 서해그린아파트 1동 605호", "jibun": "인천광역시 계양구 계산동 954-30", "market": 159000000, "low": 102410000, "appraisal": 209000000, "fails": 2, "failRate": 0.3, "evict": 5000000, "other": 1228920, "size": "아파트 전용 59.97㎡ (18.1평) · 1991년 8월 준공 · 5층/6층", "type": "auction"},
    {"caseNo": "2026타경344", "name": "호원가든아파트 101동 1층 101호", "court": "의정부지법", "bidDate": "2026-12-09", "addr": "경기도 의정부시 호원동 360, 호동로 56 호원가든아파트 101동 101호", "jibun": "경기도 의정부시 호원동 360", "market": 374360000, "low": 238000000, "appraisal": 340000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 2856000, "size": "아파트 전용 84.96㎡ (25.7평) · 1997년 3월 준공 · 1층/24층", "type": "auction"},
    {"caseNo": "2026타경61631", "name": "일산요진와이시티 101동 2101호", "court": "의정부지법 고양지원", "bidDate": "2026-12-16", "addr": "경기도 고양시 일산동구 백석동 1237, 강송로 33 일산요진와이시티 101동 2101호", "jibun": "경기도 고양시 일산동구 백석동 1237", "market": 1020000000, "low": 729400000, "appraisal": 1042000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 8752800, "size": "아파트 전용 90.33㎡ (27.3평) · 2016년 6월 준공 · 21층/59층", "type": "auction"},
    {"caseNo": "2025타경500515", "name": "현대아파트 123동 11층 1106호", "court": "인천지법 부평지원", "bidDate": "2026-12-09", "addr": "인천광역시 부평구 산곡동 307, 경원대로 1269 현대아파트 123동 1106호", "jibun": "인천광역시 부평구 산곡동 307", "market": 372920000, "low": 270900000, "appraisal": 387000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 3250800, "size": "아파트 전용 84.60㎡ (25.6평) · 1985년 준공 · 11층/15층", "type": "auction"},
    {"caseNo": "2025타경13779", "name": "창동금호어울림아파트 106동 2층 202호", "court": "서울북부지법", "bidDate": "2026-12-08", "addr": "서울특별시 도봉구 창동 823, 도봉로136가길 68 창동금호어울림아파트 106동 202호", "jibun": "서울특별시 도봉구 창동 823", "market": 870640000, "low": 656000000, "appraisal": 820000000, "fails": 1, "failRate": 0.2, "evict": 5000000, "other": 7910400, "size": "아파트 전용 84.99㎡ (25.7평) · 2004년 1월 준공 · 2층/15층", "type": "auction"},
    {"caseNo": "2026-09416-001", "name": "간석두진아파트 10층 1009호", "court": "캠코 온비드 공매", "bidDate": "2026-12-21", "addr": "인천광역시 남동구 간석동 917-2, 호구포로899번길 8 간석두진아파트 10층 1009호", "jibun": "인천광역시 남동구 간석동 917-2", "market": 230000000, "low": 173600000, "appraisal": 248000000, "fails": 0, "failRate": 0.3, "evict": 5000000, "other": 2083200, "size": "아파트 전용 84.93㎡ (25.7평) · 1994년 12월 준공 · 10층/23층", "type": "auction", "agency": "onbid"},
    {"caseNo": "2026타경501976", "name": "송도에듀포레푸르지오 202동 2701호", "court": "인천지법", "bidDate": "2026-12-09", "addr": "인천광역시 연수구 송도동 191-4, 송도문화로84번길 24 송도에듀포레푸르지오 202동 2701호", "jibun": "인천광역시 연수구 송도동 191-4", "market": 788950000, "low": 571200000, "appraisal": 816000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 6854400, "size": "아파트 전용 84.52㎡ (25.6평) · 2016년 8월 준공 · 27층/41층", "type": "auction", "saleTarget": 740000000, "depositRate": 10},
    {"caseNo": "2026타경4148", "name": "별장양지쉐르빌 제씨동 202호", "court": "서울남부지법", "bidDate": "2026-12-04", "addr": "서울특별시 구로구 오류동 279, 서해안로 2220 별장양지쉐르빌 제씨동 제2층 제202호", "jibun": "서울특별시 구로구 오류동 279", "market": 273500000, "low": 208800000, "appraisal": 261000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 2505600, "size": "다세대 전용 42.77㎡ (12.9평) · 2015년 12월 준공 · 2층/5층", "type": "auction", "saleTarget": 250000000, "depositRate": 10, "riskNote": "HUG 인수조건변경부"},
    {"caseNo": "2026-17873-014", "name": "신월동 52-13 제5층 505호 오피스텔", "court": "캠코 온비드 공매", "bidDate": "2026-11-30", "addr": "서울특별시 양천구 신월동 52-13, 남부순환로 323 제5층 제505호", "jibun": "서울특별시 양천구 신월동 52-13", "market": 287225000, "low": 225400000, "appraisal": 322000000, "fails": 0, "failRate": 0.3, "evict": 5000000, "other": 2704800, "size": "오피스텔 전용 29.77㎡ (9.0평) · 2022년 8월 준공 · 5층/10층", "type": "auction", "agency": "onbid", "saleTarget": 272000000, "depositRate": 10, "riskNote": "공매"},
    {"caseNo": "2025타경838", "name": "청천푸르지오아파트 101동 1층 103호", "court": "인천지법", "bidDate": "2026-12-14", "addr": "인천광역시 부평구 청천동 176, 세월천로 16 청천푸르지오아파트 101동 103호", "jibun": "인천광역시 부평구 청천동 176", "market": 478000000, "low": 241570000, "appraisal": 493000000, "fails": 2, "failRate": 0.3, "evict": 5000000, "other": 3381980, "size": "아파트 전용 133.71㎡ (40.4평) · 1998년 6월 준공 · 1층/25층", "type": "auction", "saleTarget": 450000000, "depositRate": 20, "riskNote": "재매각"},
    {"caseNo": "2026타경60105", "name": "후곡마을6단지 601동 4층 401호", "court": "의정부지법 고양지원", "bidDate": "2026-12-30", "addr": "경기도 고양시 일산서구 일산동 1050, 일산로 612 후곡마을6단지 601동 401호", "jibun": "경기도 고양시 일산서구 일산동 1050", "market": 490000000, "low": 311500000, "appraisal": 445000000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 4361000, "size": "아파트 전용 84.93㎡ (25.7평) · 1994년 12월 준공 · 4층/18층", "type": "auction", "saleTarget": 445000000, "depositRate": 10},
    {"caseNo": "2026-16570-005", "name": "등촌동 643-69 고센아트빌 5층 503호", "court": "캠코 온비드 공매", "bidDate": "2026-12-02", "addr": "서울특별시 강서구 등촌동 643-69, 공항대로53나길 9 고센아트빌 제5층 제503호", "jibun": "서울특별시 강서구 등촌동 643-69", "market": 230000000, "low": 109625000, "appraisal": 219250000, "fails": 1, "failRate": 0.3, "evict": 5000000, "other": 1534750, "size": "도시형생활주택 건물 30.16㎡ (9.1평) · 미등기 5㎡ 포함 · 2015년 12월 준공 · 5층/6층", "type": "auction", "agency": "onbid", "saleTarget": 185000000, "depositRate": 10, "riskNote": "공매"},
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
            evict: ap.evictionCost, other: ap.otherCost, size: p.size || '', type: p.type || '',
            saleTarget: x.saleTarget || (p.detail && p.detail.saleTarget) || 0, depositRate: ap.depositRate || x.depositRate || 10,
            riskNote: x.riskNote || ''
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
    '.ds-paper-note{margin:8px 0 0;padding:9px 12px;border-radius:9px;background:#EFF6FF;border:1px solid #BFDBFE;color:#1E3A8A;font-size:12px;font-weight:700;line-height:1.6}',
    '.ds-paper-note b{font-weight:900}',
    '.ds-paper-note.warn{background:#FEF2F2;border-color:#FECACA;color:#991B1B}',
    '.ds-addrwrap{display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;justify-content:flex-end}',
    '.ds-addrwrap .ds-in.txt{width:auto;flex:1;min-width:110px}',
    '.ds-row-addr{flex-wrap:wrap}',
    '.ds-lk{border:1.5px solid #15803D;background:#F0FDF4;color:#14532D;font:inherit;font-size:13.5px;font-weight:900;border-radius:7px;padding:3px 8px;cursor:pointer;line-height:1.2;white-space:nowrap;flex:none}',
    '.ds-lk:hover{background:#DCFCE7}',
    '.ds-lk:active{transform:translateY(1px)}',
    '.ds-src{position:relative}',
    '.ds-src .ds-lk.re{position:absolute;top:7px;right:9px;font-size:13px;padding:3px 8px}',
    '.ds-src-hit{margin:2px 0 6px;padding:6px 9px;background:#DCFCE7;border:1px solid #15803D;border-radius:7px;font-weight:800;color:#14532D;word-break:keep-all}',
    '.ds-src-hit span{display:block;font-weight:700;color:#334155;font-size:13.5px;margin-top:2px}',
    '.ds-src-row.ds-unit{margin:2px 0 4px;padding:6px 9px;background:#EFF6FF;border:1px solid #1D4ED8;border-radius:7px;font-weight:800;color:#1E3A8A;word-break:keep-all}',
    '.ds-src-row.ds-unit em{font-style:normal;font-size:13px;font-weight:700;color:#475569;margin-left:4px}',
    '.ds-src-row.ds-hit{margin:2px 0 6px;padding:7px 9px;background:#F0FDF4;border:1.5px solid #15803D;border-radius:7px;font-weight:800;color:#14532D;word-break:keep-all}',
    '.ds-src-row.ds-hit b{color:#0F2A24}',
    '.ds-src-row.warn{margin:2px 0 6px;padding:6px 9px;background:#FFF7ED;border:1px solid #C2410C;border-radius:7px;font-weight:800;color:#9A3412;word-break:keep-all}',
    '.ds-rights{display:inline-block;margin:8px 0 4px;padding:8px 14px;border-radius:9px;background:#1D4ED8;color:#fff;font-size:12.5px;font-weight:900;text-decoration:none;border:1.5px solid #1D4ED8}',
    '.ds-rights:hover{background:#15803D;border-color:#15803D;color:#fff}',
    '.ds-acts2{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 4px}',
    '.ds-regpaste{display:inline-block;padding:8px 14px;border-radius:9px;background:#fff;color:#0F2A24;border:1.5px solid #0F2A24;font-family:inherit;font-size:12.5px;font-weight:900;cursor:pointer}',
    '.ds-regpaste:hover{background:#F0FDF4}',
    '.ds-reg-modal{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}',
    '.ds-reg-card{background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(15,23,42,.35);width:min(640px,100%);max-height:88vh;overflow:auto;padding:16px 18px 18px}',
    '.ds-reg-h{display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:900;color:#0F172A}',
    '.ds-reg-x{border:0;background:#F1F5F9;color:#334155;font-size:14px;font-weight:900;border-radius:8px;width:30px;height:30px;cursor:pointer}',
    '.ds-reg-p{margin:8px 0 10px;font-size:12.5px;color:#334155;line-height:1.65}',
    '.ds-reg-ta{width:100%;min-height:180px;border:1.5px solid #94A3B8;border-radius:10px;padding:10px;font:13px/1.6 ui-monospace,Menlo,Consolas,monospace;color:#0F172A;background:#F8FAFC;resize:vertical}',
    '.ds-reg-ta:focus{outline:none;border-color:#15803D;box-shadow:0 0 0 3px rgba(21,128,61,.18)}',
    '.ds-reg-rep{margin-top:10px;font-size:12.5px;line-height:1.6}',
    '.ds-reg-ok{padding:8px 10px;background:#F0FDF4;border:1px solid #15803D;border-radius:8px;color:#14532D;font-weight:800;word-break:keep-all}',
    '.ds-reg-miss{margin-top:6px;padding:7px 10px;background:#FFF7ED;border:1px solid #C2410C;border-radius:8px;color:#9A3412;font-weight:800;word-break:keep-all}',
    '.ds-reg-note{margin-top:6px;font-size:13.5px;color:#475569}',
    '.ds-reg-btns{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}',
    '.ds-searchwrap{display:flex;align-items:center;gap:8px;width:100%;max-width:100%;min-width:0;box-sizing:border-box}',
    '.ds-searchwrap #dSheetAddr,.ds-searchwrap #c5Addr{flex:1 1 auto!important;width:auto!important;min-width:0}',
    /* 그리드 칸(min-width:auto)이 100% 입력칸+버튼 폭을 밀어내 390px에서 30px 넘치던 문제 — 칸을 0부터 줄어들게 */
    '.d-sheet-bar>*,.c5-bar>*{min-width:0}',
    '.ds-quick{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 8px;padding:8px 9px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:9px}',
    '.ds-quick-lb{font-size:13.5px;font-weight:900;color:#0F2A24;margin-right:2px}',
    '.ds-quick-a{display:inline-block;padding:6px 10px;border:1.5px solid #15803D;border-radius:8px;background:#fff;color:#14532D;font-size:12px;font-weight:900;text-decoration:none;white-space:nowrap}',
    '.ds-quick-a:hover{background:#F0FDF4}',
    '.ds-quick-cp{border:1.5px solid #94A3B8;background:#fff;color:#334155;border-radius:8px;padding:5px 9px;font-family:inherit;font-size:13.5px;font-weight:900;cursor:pointer;white-space:nowrap}',
    '.ds-quick-cp:hover{background:#F1F5F9}',
    '.ds-quick-note{flex:1 1 100%;font-size:13.5px;font-weight:800;color:#15803D;line-height:1.5;word-break:keep-all}',
    '.ds-quick-note:empty{display:none}',
    '.ds-fact{margin:0 0 9px;border:1.5px solid #15803D;border-radius:10px;background:#fff;overflow:hidden}',
    '.ds-fact-h{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:3px 8px;padding:7px 11px;background:#F0FDF4;border-bottom:1px solid #BBE5C9;font-size:13px;font-weight:900;color:#14532D;word-break:keep-all}',
    '.ds-fact-h span{font-size:13px;font-weight:800;color:#15803D;white-space:normal;text-align:right;flex:1 1 160px;min-width:0;word-break:keep-all;line-height:1.5}',
    '.ds-fact-g{display:grid;grid-template-columns:1fr 1fr;gap:0}',
    '.ds-fact-r{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:6px 11px;border-bottom:1px solid #E2E8F0;font-size:12.5px;min-width:0}',
    '.ds-fact-r .k{color:#475569;font-weight:800;white-space:nowrap;flex:none}',
    '.ds-fact-r .v{color:#0F172A;font-weight:900;text-align:right;word-break:keep-all;min-width:0}',
    '.ds-fact-r .v em{font-style:normal;font-size:13px;font-weight:800;color:#475569}',
    '.ds-fact-n{padding:7px 11px;font-size:13.5px;color:#334155;font-weight:700;line-height:1.55;background:#F8FAFC;word-break:keep-all}',
    '.ds-fact-n b{color:#0F172A}',
    '.ds-fact-sub{padding:6px 11px;font-size:13.5px;color:#334155;line-height:1.75;background:#F8FAFC;border-top:1px solid #E2E8F0;word-break:keep-all}',
    '.ds-fact-sub b{color:#0F172A}',
    '.ds-tbl{width:100%;border-collapse:collapse;font-size:12.5px;table-layout:fixed}',
    '.ds-tbl th{background:#F1F5F9;border-bottom:1.5px solid #94A3B8;padding:5px 4px;font-weight:900;color:#334155;font-size:13.5px;white-space:nowrap}',
    '.ds-tbl td{border-bottom:1px solid #E2E8F0;padding:5px 4px;font-weight:800;color:#0F172A;text-align:center;font-variant-numeric:tabular-nums;word-break:keep-all}',
    '.ds-tbl td em{display:block;font-style:normal;font-size:13px;font-weight:700;color:#334155;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ds-tbl td.money{text-align:right;white-space:nowrap}',
    '.ds-tbl tr:last-child td{border-bottom:0}',
    '.ds-tbl .none{text-align:center;font-weight:800;color:#9A3412;background:#FFF7ED}',
    '.ds-juso-box{width:100%;height:420px;border:1px solid #CBD5E1;border-radius:8px;overflow:auto;background:#F8FAFC}',
    '.ds-juso-box .ds-empty{padding:18px;font-size:12.5px;line-height:1.7}',
    '.ds-search{flex:none;height:48px;padding:0 18px;border-radius:9px;border:1.5px solid #15803D;background:#15803D;color:#fff;font-family:inherit;font-size:15px;font-weight:900;cursor:pointer;white-space:nowrap}',
    '.ds-search:hover{background:#1E40AF;border-color:#1E40AF}',
    '.ds-search:active{transform:translateY(1px)}',
    '.ds-needbar{margin:6px 0 8px;padding:8px 10px;background:#FFF7ED;border:1.5px solid #C2410C;border-radius:8px;font-size:12px;font-weight:800;color:#9A3412;line-height:1.55;word-break:keep-all}',
    '.ds-needbar b{color:#7C2D12}',
    '.ds-needbar.pre{background:#F1F5F9;border-color:#475569;color:#334155}',
    '.ds-needbar.pre b{color:#0F172A}',
    '.ds-need{margin:-2px 0 5px;font-size:13px;font-weight:800;color:#C2410C;line-height:1.4;word-break:keep-all}',
    '.ds-in.need{background:#FFF7ED;border-bottom-color:#C2410C}',
    '.ds-eg{font-style:normal;font-size:12.5px;font-weight:900;color:#9A3412;background:#FFEDD5;border:1px solid #FDBA74;border-radius:5px;padding:1px 4px;margin-left:4px}',
    '.ds-gnote{padding:5px 7px;margin:0 0 4px;font-size:13px;font-weight:800;color:#9A3412;background:#FFF7ED;border-bottom:1px solid #FDBA74;line-height:1.45;word-break:keep-all}',
    '.ds-kv.txt{font-size:14px!important;white-space:normal!important;line-height:1.3}',
    '.ds-need-box{margin-top:8px;padding:10px 12px;background:#FFF7ED;border:1.5px solid #C2410C;border-radius:8px;font-size:12px;font-weight:800;color:#9A3412;line-height:1.6;word-break:keep-all}',
    '@media(max-width:640px){.ds-row-addr .ds-addrwrap{flex:1 1 100%;margin-top:2px}.ds-lk{padding:4px 7px;font-size:13px}.ds-search{height:46px;padding:0 13px;font-size:13.5px}.ds-quick-a{padding:6px 8px;font-size:13.5px}.ds-fact-g{grid-template-columns:1fr}.ds-fact-r{padding:6px 9px}.ds-tbl{font-size:12px}.ds-tbl th,.ds-tbl td{padding:5px 3px}}',
    /* ── 2026-12-01 동호님 피드백 : 한눈 손익 요약 · 의뢰인 필수 체크 · 주변 중개소 ── */
    '.ds-deal{margin:0 0 9px;border:2px solid #15803D;border-radius:11px;background:linear-gradient(180deg,#F0FDF4,#FFFFFF);padding:9px 11px 10px;word-break:keep-all}',
    '.ds-deal-h{font-size:12.5px;font-weight:900;color:#14532D;letter-spacing:-.01em}',
    '.ds-deal-r{display:flex;flex-wrap:wrap;align-items:baseline;gap:5px;margin-top:5px;font-size:12.5px;font-weight:800;color:#334155}',
    '.ds-deal-k{font-size:13.5px;font-weight:800;color:#475569}',
    '.ds-deal-mk{font-size:13.5px;font-weight:900;color:#0F172A;text-decoration:line-through;text-decoration-color:#475569}',
    '.ds-deal-ar{font-weight:900;color:#15803D}',
    '.ds-deal-by{font-size:15px;font-weight:900;color:#B91C1C}',
    '.ds-deal-g{margin-top:6px;font-size:14.5px;font-weight:900;color:#0F172A;line-height:1.45}',
    '.ds-deal-g b{font-size:17px;font-weight:900;color:#B91C1C;letter-spacing:-.03em}',
    '.ds-deal-g b.neg{color:#B91C1C}',
    '.ds-deal-p{margin-top:4px;padding-top:6px;border-top:1px dashed #86EFAC;font-size:14.5px;font-weight:900;color:#0F172A;line-height:1.45}',
    '.ds-deal-p b{font-size:19px;font-weight:900;letter-spacing:-.035em}',
    '.ds-deal-p b.pos{color:#047857}',
    '.ds-deal-p b.neg{color:#B91C1C}',
    '.ds-deal-p em{display:inline-block;margin-left:6px;font-style:normal;font-size:13.5px;font-weight:900;color:#065F46;background:#DCFCE7;border:1px solid #86EFAC;border-radius:999px;padding:1px 8px}',
    '.ds-must{margin:0 0 9px;border:2px solid #B45309;border-radius:11px;background:#FFFBEB;padding:8px 10px 9px;word-break:keep-all}',
    '.ds-must-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;font-size:12.5px;font-weight:900;color:#7C2D12;letter-spacing:-.01em}',
    '.ds-must-h em{font-style:normal;font-size:13px;font-weight:900;color:#92400E;background:#FDE68A;border-radius:999px;padding:1px 7px}',
    '.ds-must.done{border-color:#15803D;background:#F0FDF4}',
    '.ds-must.done .ds-must-h{color:#14532D}',
    '.ds-must.done .ds-must-h em{color:#14532D;background:#DCFCE7}',
    '.ds-must-l{display:flex;align-items:flex-start;gap:6px;margin-top:5px;font-size:12.5px;font-weight:800;color:#1F2937;line-height:1.5;cursor:pointer}',
    '.ds-must-l input{flex:none;width:16px;height:16px;margin-top:2px;accent-color:#B45309;cursor:pointer}',
    '.ds-must-l b{color:#7C2D12;font-weight:900}',
    '.ds-must-l .ok{color:#047857}',
    '.ds-must-l .warn{color:#B91C1C}',
    '.ds-must-l a{color:#1D4ED8;font-weight:900;text-decoration:underline}',
    '.ds-broker{display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding:2px 8px;border-radius:999px;background:#FFF7ED;border:1.5px solid #F97316;color:#9A3412!important;font-size:13.5px;font-weight:900;text-decoration:none!important;white-space:nowrap}',
    '.ds-broker:hover{background:#FFEDD5}',
    '.ds-risk{margin:0 0 9px;border:2px solid #15803D;border-radius:11px;background:#F0FDF4;padding:9px 11px 10px;word-break:keep-all}',
    '.ds-risk.amber{background:#FFFBEB;border-color:#D97706}',
    '.ds-risk.red{background:#FEF2F2;border-color:#DC2626}',
    '.ds-risk-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;font-size:15px;font-weight:900;color:#14532D;letter-spacing:-.02em}',
    '.ds-risk.amber .ds-risk-h{color:#92400E}',
    '.ds-risk.red .ds-risk-h{color:#991B1B}',
    '.ds-risk-h em{font-style:normal;font-size:13px;font-weight:900;color:#14532D;background:#DCFCE7;border:1px solid #86EFAC;border-radius:999px;padding:1px 8px}',
    '.ds-risk.amber .ds-risk-h em{color:#92400E;background:#FDE68A;border-color:#F59E0B}',
    '.ds-risk.red .ds-risk-h em{color:#991B1B;background:#FEE2E2;border-color:#FCA5A5}',
    '.ds-risk-l{margin-top:5px;font-size:13.5px;font-weight:800;color:#1F2937;line-height:1.55}',
    '.ds-risk-l b{color:#B91C1C}',
    '.ds-risk-chk{margin-top:5px;font-size:13.5px;font-weight:800;color:#475569;line-height:1.55}',
    '.ds-risk-chk b{color:#92400E}',
    '@media print{.ds-search,.ds-rights,.ds-regpaste,.ds-reg-modal,.ds-must{display:none!important}}'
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

  // ── 주소·사건번호 입력칸 바로 옆 [🔎 검색] 버튼 (모바일에서도 한눈에)
  //    index.html(#dSheetAddr)과 analyzer.html(#c5Addr) 두 화면 모두에 붙입니다.
  function attachTopSearch() {
    try {
      ['dSheetAddr', 'c5Addr'].forEach(function (id) {
        var inp = doc.getElementById(id);
        if (!inp || inp.__dsSearch) return;
        inp.__dsSearch = true;
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'ds-search';
        btn.textContent = '🔎 검색';
        btn.title = '주소·사건번호로 바로 조회';
        btn.setAttribute('aria-label', '주소·사건번호로 바로 조회');
        btn.addEventListener('click', function () {
          // 주소를 그대로 두고 다시 눌러도 방금 결과를 재사용하지 않고 새로 조회합니다.
          state.searchForce = true;
          try {
            var ev = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true });
            inp.dispatchEvent(ev);
          } catch (e) {
            var ev2 = doc.createEvent('Event');
            ev2.initEvent('keydown', true, true);
            ev2.key = 'Enter';
            inp.dispatchEvent(ev2);
          }
          inp.focus();
        });
        var wrap = doc.createElement('span');
        wrap.className = 'ds-searchwrap';
        inp.parentNode.insertBefore(wrap, inp);
        wrap.appendChild(inp);
        wrap.appendChild(btn);
      });
    } catch (e) { /* 무시 */ }
  }

  // ── 등기부 권리분석기로 이어가기 (analyzer.html #rights 화면)
  function rightsLink(addr) {
    var a = String(addr || '').trim();
    return 'analyzer.html' + (a ? '?addr=' + encodeURIComponent(a) + '&view=rights' : '?view=rights') + '#rights';
  }
  function openRights(addr) {
    if (window.LLANO_AUTH && !window.LLANO_AUTH.gate('권리분석 정밀 조회')) return;
    var inp = doc.getElementById('rights-addr');
    if (!inp) return false;
    var navBtn = doc.querySelector('#nav button[data-view="rights"]');
    if (navBtn && navBtn.click) navBtn.click();
    try {
      if (addr) {
        inp.value = String(addr);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } catch (e) { /* 무시 */ }
    var go = doc.getElementById('btn-rights-addr');
    if (go) setTimeout(function () { try { go.click(); } catch (e) { /* 무시 */ } }, 80);
    return true;
  }

  // 분석기(analyzer.html)의 권리분석 핸드오프는 분석기 안의 bindRightsHandoff()가 담당합니다(2026-12-01).
  //  · 예전에는 여기서도 열어 두 번 조회되는 경우가 있었습니다 — 한 곳에서만 실행합니다.
  function initHandoff() { /* analyzer.html 이 직접 처리합니다 */ }

  function initAll() {
    ensureCss();
    attachTopSearch();
    initHandoff();
  }

  function won2(v) {
    var x = Math.round(Number(v) || 0);
    if (!x) return '-';
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    return eok ? eok + '억' : man.toLocaleString('ko-KR') + '만';
  }

  // ── 공공데이터로 확인되지 않는 값 안내 (5종 공통)
  var NEED = {
    auction: '채권최고액·선순위 채권·임차보증금은 등기부 기준입니다. 공공데이터로 확인되지 않는 값은 비워 두었으니 <b>「경매·등기부 붙여넣기 자동채움」</b>이나 직접 입력으로 채워 주세요.',
    npl: '채권원금·양수가·질권대출은 등기부·채권명세서 기준으로 직접 입력해 주세요. 주소 조회로는 채워지지 않습니다.',
    develop: '토지비·공사비·분양가는 공공데이터에 없는 <b>예시값</b>입니다. 실제 값을 넣으면 총사업비·사업이익이 바로 다시 계산됩니다.',
    buy: '월 임대료·매도 예상가는 공공데이터에 없습니다. 월 임대료를 넣으면 임대수익·Cap Rate가 계산됩니다.',
    sell: '취득원가는 공공데이터에 없습니다. <b>취득원가(매입가)</b>를 넣으면 차익·양도세가 계산됩니다.'
  };
  function needHtml() {
    var live = state.lookupState === 'ok' || !!state.caseHit;
    var t = live ? (NEED[state.type] || '')
      : '아래 숫자는 <b>표준 예시값</b>입니다. 주소나 사건번호를 넣고 [🔎 검색]을 누르면 실제 공공데이터로 다시 채웁니다.';
    if (!t) return '';
    return '<div class="ds-needbar' + (live ? '' : ' pre') + '">※ ' + t + '</div>';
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
    if (state.lookupState === 'road') {
      var rd = state.roadAddr || state.lookupAddr || curAddr();
      rows.push('<div class="ds-src-row warn">🛣️ <b>도로명 주소</b>로 보입니다: ' + esc(rd) + '</div>');
      rows.push('<div class="ds-src-row">' + esc(state.lookupError || '도로명 주소를 지번으로 자동 변환하지 못했습니다.') + '</div>' +
        '<div class="ds-src-row">지번을 알면 <b>‘신월동 52-13’</b>처럼 동과 번지를 넣어 주세요. 모르면 <b>[🔎 주소로 지번 찾기]</b>로 골라 주세요.</div>' +
        '<div class="ds-acts2"><button type="button" class="ds-regpaste" data-ds="juso">🔎 주소로 지번 찾기(무료)</button>' +
        '<a class="ds-regpaste" href="https://map.kakao.com/?q=' + encodeURIComponent(rd) + '" target="_blank" rel="noopener">🗺️ 지도에서 지번 보기</a>' +
        '<a class="ds-broker" href="https://map.kakao.com/link/search/' + encodeURIComponent(rd + ' 공인중개사') + '" target="_blank" rel="noopener">🏢 주변 중개소</a>' +
        '<a class="ds-regpaste" href="https://www.juso.go.kr/" target="_blank" rel="noopener">📮 도로명주소 안내</a></div>');
    } else if (state.lookupState === 'loading') {
      rows.push('<div class="ds-src-row loading">🔎 국토부 실거래가·건축물대장·온비드 공매를 조회하는 중입니다…</div>');
    } else if (state.lookupState === 'error') {
      rows.push('<div class="ds-src-row err">⚠️ ' + esc(state.lookupError || '조회하지 못했습니다.') + '</div>' +
        '<div class="ds-src-row">숫자는 그대로 두고 직접 고쳐 계산할 수 있습니다. 대법원 경매정보·국토부 실거래가에서 확인한 값을 넣어 주세요.</div>' +
        '<div class="ds-acts2"><button type="button" class="ds-regpaste" data-ds="juso">🔎 도로명·지번 주소 찾기</button></div>');
    } else if (state.lookup && state.lookup.summary) {
      var L = state.lookup.summary;
      var U = unitInfo(state.lookup);
      var bt = bestTrade(state.lookup);
      var nb = state.lookup.bldg || {};
      var isNonResi = state.lookup.marketAllowed === false || !!nb.nonResidential;
      // ⓪ 비주거(상업·업무·근생) 건물 — 주거 실거래가를 시세로 쓰지 않았다는 것을 먼저 밝힙니다.
      if (state.lookup.marketAllowed === false || nb.nonResidential) {
        rows.push('<div class="ds-src-row err">🏢 <b>상업·업무용(비주거) 건물</b>' +
          (nb.mainPurps ? ' — 주용도 <b>' + esc(nb.mainPurps) + '</b>' : '') +
          '<br>' + esc(state.lookup.marketBlockedReason || '상업·업무용(비주거) 건물은 주거 실거래가와 달라 시세를 자동 대입하지 않았습니다. 토지·수익가치 기준으로 직접 입력해 주세요.') + '</div>');
        if (nb.ok) {
          var bbits = [];
          if (nb.platArea) bbits.push('대지 <b>' + num3(nb.platArea) + '㎡</b>');
          if (nb.totArea) bbits.push('연면적 <b>' + num3(nb.totArea) + '㎡</b>');
          if (nb.bcRat) bbits.push('건폐율 ' + nb.bcRat + '%');
          if (nb.vlRat) bbits.push('용적률 ' + nb.vlRat + '%');
          if (nb.grndFlrCnt) bbits.push('지상 ' + nb.grndFlrCnt + '층');
          if (nb.useAprDay) bbits.push('사용승인 ' + dateKo(nb.useAprDay));
          if (nb.zones && nb.zones.length) bbits.push(nb.zones.join(' · '));
          if (bbits.length) rows.push('<div class="ds-src-row ds-hit">📐 건축물대장 실측 — ' + bbits.join(' · ') + '</div>');
        }
        if (bt && bt.median) {
          rows.push('<div class="ds-src-row warn">아래 수치는 <b>' + esc((state.lookup.geo || {}).dong || '동') + ' 전체 주거 실거래</b> 통계입니다. 이 건물의 시세가 아니므로 <b>참고용</b>으로만 보세요.</div>');
        }
      }
      // ① 이 호의 실제 전용면적 (건축물대장 전유면적)
      if (U) {
        var who = unitLabel(U);
        rows.push('<div class="ds-src-row ds-unit">🏢 <b>' + esc(who) + '</b> 전용 <b>' + fmtA(U.unitArea) + '㎡</b>' +
          (U.matched ? ' <em>건축물대장 전유면적</em>' : ' <em>건축물대장 이 호</em>') + '</div>');
      } else if (state.lookup.geo && (state.lookup.geo.dongNm || state.lookup.geo.hoNm)) {
        var ur = (state.lookup.unit && state.lookup.unit.reason) || '전유면적을 찾지 못했습니다.';
        rows.push('<div class="ds-src-row warn">ℹ️ ' + esc((state.lookup.geo.dongNm || '') + ' ' + (state.lookup.geo.hoNm || '')).trim() + ' 호별 전용면적: ' + esc(ur) + '</div>');
      }
      // ② 이 지번·이 평형 실거래 (가장 중요 — 동 전체 평균과 섞이지 않게 따로 표시)
      if (bt && bt.kind === 'unit') {
        rows.push('<div class="ds-src-row ds-hit">📍 해당 지번(<b>' + esc((bt.name ? bt.name + ' ' : '') + bt.jibun) + '</b>) ' +
          '<b>' + fmtA(bt.unitArea || bt.avgArea) + '㎡ 같은 평형</b> 최근 실거래 <b>' + fmt(bt.count) + '건</b> · ' +
          '중위 <b>' + won2(bt.median) + '</b> · 평균 ' + won2(bt.avg) + '</div>');
      } else if (bt && bt.kind === 'jibun') {
        rows.push('<div class="ds-src-row ds-hit">📍 해당 지번(<b>' + esc((bt.name ? bt.name + ' ' : '') + bt.jibun) + '</b>) 실거래 <b>' + fmt(bt.count) + '건</b> · ' +
          '중위 <b>' + won2(bt.median) + '</b> · 평균 ' + won2(bt.avg) + (bt.avgArea ? ' · 평균 ' + fmtA(bt.avgArea) + '㎡' : '') + '</div>');
        if (U) {
          rows.push('<div class="ds-src-row warn">⚠️ 이 호의 평형(<b>' + fmtA(U.unitArea) + '㎡</b>) 최근 6개월 실거래는 없습니다. 위 중위값은 <b>같은 지번의 다른 평형까지 섞인 값</b>입니다.</div>');
        }
      } else if (U && bt) {
        rows.push('<div class="ds-src-row warn">⚠️ 이 지번(' + esc((state.lookup.geo || {}).jibun || '') + ')에는 최근 6개월 실거래 신고가 없습니다. 아래 수치는 <b>동 전체(다른 단지·평형 포함)</b> 기준입니다.</div>');
      } else if (bt && bt.kind === 'dong' && !isNonResi && state.lookup.geo && state.lookup.geo.jibun) {
        rows.push('<div class="ds-src-row warn">⚠️ 이 지번(' + esc(state.lookup.geo.jibun) + ')의 최근 6개월 실거래 신고가 없습니다. 아래 시세는 <b>' + esc(state.lookup.geo.dong || '동') + ' 전체(다른 단지·평형 포함)</b> 중위입니다.</div>');
      }
      if (state.marketNote === 'appraisal') {
        rows.push('<div class="ds-src-row warn">ℹ️ 이 지번 실거래가 없어 <b>같은 지번 공매 감정가</b>를 주변 시세 대신 넣었습니다. 감정가와 실거래 시세는 다를 수 있습니다.</div>');
      }
      var summaryLines = (L.lines || []).filter(function (t) {
        // 비주거 안내는 바로 위 카드에 이미 있으므로 요약 줄에서는 빼서 두 번 보이지 않게 합니다.
        if (isNonResi && /상업·업무용/.test(t)) return false;
        return true;
      });
      rows.push('<ul class="ds-src-list">' + summaryLines.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>');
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
        var btA = bestTrade(state.lookup);
        if (!obx && btA && btA.median) {
          rows.push('<div class="ds-src-row">대법원 경매 <b>감정가</b>는 공개 API가 없어 <b>주변 시세(중위)</b>로 임시 적용했습니다. 법원 매각공고의 감정가·유찰 횟수로 고쳐 주세요.</div>');
        } else if (!obx) {
          rows.push('<div class="ds-src-row warn">⚠️ 감정가·주변 시세를 확인하지 못했습니다. 법원 매각공고(온비드 공매 포함)의 감정가를 직접 넣어 주세요. 확인 전에는 계산하지 않습니다.</div>');
        }
      }
      if (hit && hit.market) {
        var t2 = bestTrade(state.lookup);
        var note2 = '사건번호 물건의 감정가·최저가·시세로 채웠습니다. 아래 실거래는 이 지번의 최근 거래입니다';
        if (t2 && t2.median) note2 += ' (중위 ' + won2(t2.median) + ' · ' + (t2.count || 0) + '건)';
        rows.push('<div class="ds-src-row">' + note2 + '. 입찰 전 법원 매각공고로 다시 확인하세요.</div>');
      }
      if (state.type === 'develop' && state.lookup.bldg && state.lookup.bldg.ok) {
        var gotLand = !!(state.lookup.bldg.platArea), gotFar = !!(state.lookup.bldg.vlRat);
        rows.push('<div class="ds-src-row' + (gotLand || gotFar ? '' : ' warn') + '">' +
          (gotLand || gotFar
            ? '대지면적·용적률·건폐율·용도지역 중 <b>건축물대장에서 확인된 값만</b> 채웠습니다. '
            : '⚠️ 건축물대장에서 대지면적·용적률을 확인하지 못했습니다. ') +
          '<b>토지비·공사비·분양가는 직접 넣어 주세요.</b></div>');
      }
      var from = L.sources && L.sources.length ? '출처 · ' + L.sources.join(' / ') : '';
      var rightsAddr = String(state.lookup.addr || (state.vals || {}).addr || '');
      rows.push('<div class="ds-acts2"><a class="ds-rights" href="' + esc(rightsLink(rightsAddr)) + '" data-rights-addr="' + esc(rightsAddr) + '">📑 등기부 권리분석기 열기</a>' +
        '<button type="button" class="ds-regpaste" data-ds="registry">📋 경매·등기부 붙여넣기 자동채움</button></div>');
      rows.push('<div class="ds-src-row from">' +
        esc(String(state.lookup.fetchedAt || '').replace('T', ' ').slice(0, 16)) + ' 조회' + (from ? ' · ' + esc(from) : '') + '</div>');
    } else {
      rows.push('<div class="ds-src-row">주소나 사건번호를 넣으면 국토부 실거래가·건축물대장·온비드 공매를 자동으로 채웁니다. 채워진 숫자도 직접 고칠 수 있습니다.</div>');
    }
    return '<div class="ds-src" id="ds-src"><span class="ds-src-tag">공공데이터 자동 조회</span>' +
      '<button type="button" class="ds-lk re" data-ds="lookup" title="지금 입력값으로 다시 조회">🔄 다시 조회</button>' +
      rows.join('') + '</div>';
  }

  /* ───────────────────────── 주소 조회 결과 카드
     · 바로 위: 대법원 경매정보 · 옥션원 · 인터넷등기소 바로가기(주소 복사)
     · 결과 아래: 「📋 해당 지번 상세 정보」(건축물대장) + 「📊 최근 실거래 내역」표 */
  function pad2s(x) { x = parseInt(x, 10) || 0; return (x < 10 ? '0' : '') + x; }
  function dateKo(v) {
    var s = String(v || '').replace(/\D/g, '');
    return s.length === 8 ? s.slice(0, 4) + '.' + s.slice(4, 6) + '.' + s.slice(6) : String(v || '').trim();
  }
  function monthKo(v) { return String(v || '').slice(0, 7).replace('-', '.'); }
  function num3(v) { return Math.round(Number(v) || 0).toLocaleString('ko-KR'); }
  function curAddr() {
    var a = (state.lookup && state.lookup.addr) || (state.vals || {}).addr || state.addr || '';
    return String(a).trim();
  }
  function curCase() { return String((state.vals || {}).caseNo || state.caseNo || '').trim(); }

  function copyText(txt) {
    try {
      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(String(txt));
        return true;
      }
    } catch (e) { /* 아래 예비 경로 */ }
    try {
      var ta = doc.createElement('textarea');
      ta.value = String(txt);
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      doc.body.appendChild(ta);
      ta.select();
      var ok = doc.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }
  function note(txt) {
    var el = doc.getElementById('ds-quick-note');
    if (!el) return;
    el.textContent = String(txt || '');
    if (el.__timer) clearTimeout(el.__timer);
    el.__timer = setTimeout(function () { el.textContent = ''; }, 6000);
  }

  var QUICK_LINKS = [
    ['⚖️ 대법원 경매 확인', 'https://www.courtauction.go.kr/'],
    ['🔍 옥션원/경매 검색', 'https://www.auction1.co.kr/'],
    ['📑 등기부등본 열람(인터넷등기소)', 'https://www.iros.go.kr/PMainJ.jsp']
  ];
  function quickHtml() {
    var a = curAddr(), c = curCase();
    var html = '<div class="ds-quick" id="ds-quickbar"><span class="ds-quick-lb">경매·등기 바로가기</span>';
    html += QUICK_LINKS.map(function (q) {
      return '<a class="ds-quick-a" href="' + q[1] + '" target="_blank" rel="noopener" data-quick="1"' +
        ' title="주소를 복사한 뒤 그 사이트 검색창에 붙여넣으세요">' + esc(q[0]) + ' ↗</a>';
    }).join('');
    html += '<button type="button" class="ds-quick-cp" data-ds="copyaddr">📋 주소 복사</button>';
    html += trialChipHtml();
    if (a || c) {
      html += '<span class="ds-quick-note">대상: <b>' + esc((c ? c + ' · ' : '') + (a || '')) + '</b></span>';
    }
    html += '<span class="ds-quick-note" id="ds-quick-note"></span></div>';
    return html;
  }
  function quickBlock() { return '<div id="ds-quick">' + quickHtml() + '</div>'; }

  // 조회 전·실패 상태에서 표 안의 숫자가 '이 주소의 값'으로 오해되지 않도록 밝힙니다.
  function paperNoticeHtml() {
    var addr = String((state.vals && state.vals.addr) || '').trim();
    if (!addr || state.caseHit) return '';
    if (state.lookupState === 'loading') {
      return '<div class="ds-paper-note">🔎 <b>' + esc(addr) + '</b> 의 실제 시세·건축물대장을 조회하는 중입니다. 아래 숫자는 아직 <b>표준 예시값</b>입니다.</div>';
    }
    if (!state.lookupState) {
      return '<div class="ds-paper-note">ℹ️ <b>' + esc(addr) + '</b> 의 공공데이터를 아직 불러오지 않았습니다. 아래 숫자는 <b>표준 예시값</b>이며, [🔎 실제 시세·건축정보 불러오기]를 누르면 이 주소의 실측값으로 바뀝니다.</div>';
    }
    if (state.lookupState === 'error' || state.lookupState === 'road') {
      return '<div class="ds-paper-note warn">⚠️ <b>' + esc(addr) + '</b> 의 공공데이터를 반영하지 못했습니다. 아래 숫자는 <b>표준 예시값</b>이니 그대로 인쇄·저장하지 말고 직접 값을 넣어 주세요.</div>';
    }
    return '';
  }

  // 「📋 해당 지번 상세 정보」 — 건축물대장이 돌려주는 값을 빠짐없이 정리합니다.
  function specCardHtml(j) {
    if (!j || !j.bldg) return '';
    var b = j.bldg;
    var u = unitInfo(j);
    var g = (j.geo || {});
    var rows = [];
    var add = function (k, v) {
      var s = (v === undefined || v === null ? '' : String(v)).trim();
      if (s && s !== '-' && s !== '0') rows.push([k, s]);
    };
    if (b.ok) {
      var nmMain = b.name || (u && u.unitBldNm) || '';
      add('건물명', nmMain || '건축물대장에 이름 없음');
      add('주용도', [b.mainPurps, b.etcPurps].filter(Boolean).join(' · '));
      if (u) add('전유면적', fmtA(u.unitArea) + '㎡ <em>' + esc(unitLabel(u)) + '</em>');
      else if (g.dongNm || g.hoNm) add('전유면적', '확인 안 됨');
      add('대지면적', b.platArea ? num3(b.platArea) + '㎡' : '');
      add('건축면적', b.archArea ? num3(b.archArea) + '㎡' : '');
      add('연면적', b.totArea ? num3(b.totArea) + '㎡' : '');
      add('건폐율 / 용적률', [b.bcRat ? b.bcRat + '%' : '', b.vlRat ? b.vlRat + '%' : ''].filter(Boolean).join(' / '));
      add('사용승인일', dateKo(b.useAprDay));
      add('세대수 / 호수', [b.hhldCnt ? num3(b.hhldCnt) + '세대' : '', b.hoCnt ? num3(b.hoCnt) + '호' : ''].filter(Boolean).join(' / '));
      add('층수', (b.grndFlrCnt || b.ugrndFlrCnt) ? '지상 ' + (b.grndFlrCnt || '-') + '층 / 지하 ' + (b.ugrndFlrCnt || '-') + '층' : '');
      add('구조', b.strct);
      add('용도지역', (b.zones || []).join(' · '));
      add('도로명주소', b.roadAddr);
      add('건축물대장', [b.regstrKind, (b.buildingCount > 1 ? '이 지번 건물 ' + b.buildingCount + '동' : '')].filter(Boolean).join(' · '));
      if (b.ambiguous) {
        // 여러 동이어도 대지·건폐율·용적률은 같은 필지 값입니다.
        add('대지면적(이 지번)', b.platAreaAll ? num3(b.platAreaAll) + '㎡' : '');
        add('건폐율 / 용적률(이 지번)', [b.bcRatAll ? b.bcRatAll + '%' : '', b.vlRatAll ? b.vlRatAll + '%' : ''].filter(Boolean).join(' / '));
        var mineKey = '';
        if (u && u.unitBldNm && b.byName) {
          mineKey = Object.keys(b.byName).filter(function (k) {
            return k === u.unitBldNm || k.indexOf(u.unitBldNm) >= 0 || u.unitBldNm.indexOf(k) >= 0;
          })[0] || '';
        }
        if (mineKey) {
          var mine = b.byName[mineKey] || {};
          if (mine.totArea) add('이 단지 연면적', num3(Math.round(mine.totArea)) + '㎡');
          if (mine.hhld) add('이 단지 세대수', num3(mine.hhld) + '세대 <em>' + esc(mineKey) + '</em>');
        }
      }
      var rc = b.recap;
      if (rc && (rc.mainBldCnt > 1 || (rc.hhldCnt && b.hhldCnt && rc.hhldCnt !== b.hhldCnt))) {
        add('단지 전체(총괄표제부)', [rc.mainBldCnt ? rc.mainBldCnt + '개 동' : '', rc.hhldCnt ? num3(rc.hhldCnt) + '세대' : '', rc.totArea ? num3(rc.totArea) + '㎡' : ''].filter(Boolean).join(' · '));
      }
    }
    var sub = '';
    if (b.ok && b.ambiguous && b.byName) {
      var list = Object.keys(b.byName).slice(0, 6).map(function (k) {
        var x = b.byName[k] || {};
        var bits = [x.dongs ? x.dongs + '동' : '', x.hhld ? num3(x.hhld) + '세대' : '', x.totArea ? num3(Math.round(x.totArea)) + '㎡' : ''].filter(Boolean).join(' · ');
        return '<b>' + esc(k) + '</b>' + (bits ? ' (' + esc(bits) + ')' : '');
      });
      sub = '<div class="ds-fact-sub">이 지번에 주건축물 <b>' + num3(b.buildingCount) + '동</b>이 있어 대지·연면적·세대수는 동별로 다릅니다. ' +
        (u && u.unitBldNm ? '<b>' + esc(u.unitBldNm) + '</b> 기준으로 확인했습니다.<br>' : '주소에 <b>동·호</b>를 함께 적으면 그 호 기준으로 확인합니다.<br>') + list.join(' / ') +
        (!b.platAreaAll && b.platAreaAll === 0 ? '<br>※ 건축물대장 표제부에 이 지번의 <b>대지면적·건폐율·용적률</b>이 없습니다(집합건물·대지권). 토지이음(eum.go.kr)에서 확인하세요.' : '') + '</div>';
    }
    if (!b.ok) {
      sub = '<div class="ds-fact-sub">⚠️ 건축물대장에서 이 지번 건물을 확인하지 못했습니다. ' + esc(b.reason || '') +
        '<br>도로명이 아닌 <b>지번</b>(예: 인천 부평구 부평동 442-17)으로 다시 조회해 보세요.</div>';
    } else if (!rows.length) {
      sub = '<div class="ds-fact-sub">건축물대장이 이 지번의 상세 값을 돌려주지 않았습니다. (미등기 건물·산 지번일 수 있습니다)</div>';
    }
    var jibun = g.jibun ? ('지번 ' + esc(g.jibun) + (g.platGbCd === '1' ? ' (산)' : '')) : '';
    return '<div class="ds-fact" id="ds-spec">' +
      '<div class="ds-fact-h">📋 해당 지번 상세 정보<span>' + (jibun ? jibun + ' · ' : '') + '건축물대장</span></div>' +
      (rows.length ? '<div class="ds-fact-g">' + rows.map(function (r) {
        return '<div class="ds-fact-r"><span class="k">' + esc(r[0]) + '</span><span class="v">' + r[1] + '</span></div>';
      }).join('') + '</div>' : '') +
      sub +
      '<div class="ds-fact-n">출처 · 국토교통부 건축HUB 건축물대장(표제부·총괄표제부·지역지구·전유공용면적). 표제부 값과 실제 현황은 다를 수 있습니다.</div></div>';
  }

  // 「📊 최근 실거래 내역」 — 같은 지번·같은 평형 우선, 최대 5건.
  function tradePick(j) {
    var t = (j && j.trades) || {};
    var rank = { unit: 3, jibun: 2, dong: 1 };
    var best = null;
    ['apt', 'offi', 'rh'].forEach(function (k) {
      var s = t[k];
      if (!s || !s.ok) return;
      var cands = [];
      if (s.sameUnit && s.sameUnit.count) cands.push({ kind: 'unit', stat: s.sameUnit, label: s.label, type: k });
      if (s.sameJibun && s.sameJibun.count) cands.push({ kind: 'jibun', stat: s.sameJibun, label: s.label, type: k });
      if (s.recent && s.recent.length) cands.push({ kind: 'dong', stat: s, label: s.label, type: k });
      cands.forEach(function (o) {
        o.score = (rank[o.kind] || 1) * 1000 + Math.min(999, o.stat.count || 0);
        if (!best || o.score > best.score) best = o;
      });
    });
    return best;
  }
  function tradeCardHtml(j) {
    if (!j || !j.trades) return '';
    var pick = tradePick(j);
    var u = unitInfo(j);
    var g = (j.geo || {});
    var head = '<thead><tr><th>계약월</th><th>층</th><th>전용면적</th><th>거래금액</th></tr></thead>';
    var body = '';
    var cap = '';
    var note2 = '';
    if (!pick) {
      body = '<tr><td class="none" colspan="4">최근 6개월 실거래 신고 내역이 없습니다.</td></tr>';
      cap = '<span>국토부 실거래가</span>';
      var anyReason = '';
      ['apt', 'offi', 'rh'].forEach(function (k) { var s = (j.trades || {})[k]; if (!anyReason && s && s.reason) anyReason = String(s.reason); });
      note2 = '<div class="ds-fact-n">' + esc(anyReason || '이 동·기간에 실거래 신고가 없습니다.') + '</div>';
    } else {
      var rows = (pick.stat.recent || []).slice();
      var sameArea = false;
      if (pick.kind !== 'unit' && u && u.unitArea) {
        var near = rows.filter(function (r) { return Math.abs((Number(r.area) || 0) - u.unitArea) <= 5; });
        if (near.length) { rows = near; sameArea = true; }
      }
      rows.sort(function (a, b) { return String(b.ymd || '') < String(a.ymd || '') ? -1 : 1; });
      var total = rows.length;
      rows = rows.slice(0, 5);
      body = rows.map(function (r) {
        var nmTag = (pick.kind === 'dong' && r.name) ? '<em>' + esc(r.name) + '</em>' : '';
        return '<tr><td>' + monthKo(r.ymd) + nmTag + '</td><td>' + (r.floor ? esc(r.floor) + '층' : '—') +
          '</td><td>' + (r.area ? fmtA(r.area) + '㎡' : '—') + '</td><td class="money" title="' + num3(r.amount) + '원">' + won2(r.amount) + '</td></tr>';
      }).join('');
      var who = ((pick.stat.name ? pick.stat.name + ' ' : '') + (pick.stat.jibun || '')).trim();
      if (pick.kind === 'unit') {
        cap = '같은 지번 <b>' + esc(who) + '</b> · 같은 평형 ' + fmtA(pick.stat.area || (u && u.unitArea) || 0) + '㎡ ' + num3(pick.stat.count) + '건 중 최근 ' + rows.length + '건';
      } else if (pick.kind === 'jibun') {
        cap = '같은 지번 <b>' + esc(who || (g.jibun || '')) + '</b> ' + num3(pick.stat.count) + '건 중 최근 ' + rows.length + '건' + (sameArea ? ' · 같은 평형 우선' : '');
      } else {
        cap = '<b>' + esc(g.dong || '동') + ' 전체</b> ' + num3(pick.stat.count) + '건 중 최근 ' + rows.length + '건 · 다른 단지·평형 포함';
      }
      if (pick.stat.median) cap += ' · 중위 ' + won2(pick.stat.median);
      if (pick.kind === 'dong' && g.jibun) {
        note2 = '<div class="ds-fact-n">⚠️ 이 지번(<b>' + esc(g.jibun) + '</b>)의 최근 6개월 실거래가 없어 <b>동 전체</b> 값을 보여 줍니다. 다른 단지·평형이 섞여 있으니 위 표의 면적·건물명을 꼭 확인하세요.</div>';
      } else if (total > rows.length) {
        note2 = '<div class="ds-fact-n">최근 ' + total + '건 중 ' + rows.length + '건만 표시했습니다. 매각·매입 전 국토부 실거래가에서 전체 내역을 확인하세요.</div>';
      }
    }
    return '<div class="ds-fact" id="ds-trade">' +
      '<div class="ds-fact-h">📊 최근 실거래 내역<span>' + cap + '</span></div>' +
      '<table class="ds-tbl">' + head + '<tbody>' + body + '</tbody></table>' + note2 + '</div>';
  }

  // 붙여넣기로 읽은 경매·등기 값 요약 카드
  function pasteHtml(p) {
    if (!p) return '';
    var rows = [];
    if (p.caseNo) rows.push(['사건번호', esc(p.caseNo) + (p.court ? ' <em>' + esc(p.court) + '</em>' : '')]);
    if (p.appraisal) rows.push(['감정가', won2(p.appraisal)]);
    if (p.low) rows.push(['최저가', won2(p.low) + (p.appraisal ? ' <em>' + pct(p.low / p.appraisal) + '</em>' : '')]);
    if (p.fails >= 0) rows.push(['유찰', p.fails + '회']);
    if (p.bidDate) rows.push(['매각기일', esc(p.bidDate)]);
    if (p.cancelBase) rows.push(['말소기준일', esc(p.cancelBase)]);
    if (p.maxClaim) rows.push(['근저당 채권최고액', won2(p.maxClaim) + (p.maxClaimCount > 1 ? ' <em>' + p.maxClaimCount + '건 합계</em>' : '')]);
    if (p.deposit) rows.push(['임차인 보증금', won2(p.deposit)]);
    if (p.seizure) rows.push(['가압류·압류', won2(p.seizure) + (p.seizureCount > 1 ? ' <em>' + p.seizureCount + '건</em>' : '')]);
    if (p.unitArea) rows.push(['전유면적', fmtA(p.unitArea) + '㎡']);
    if (!rows.length) return '';
    return '<div class="ds-fact" id="ds-paste">' +
      '<div class="ds-fact-h">📋 붙여넣기로 읽은 경매·등기 정보<span>원문과 대조 필수</span></div>' +
      '<div class="ds-fact-g">' + rows.map(function (r) {
        return '<div class="ds-fact-r"><span class="k">' + esc(r[0]) + '</span><span class="v">' + r[1] + '</span></div>';
      }).join('') + '</div>' +
      '<div class="ds-fact-n">읽은 값으로 계산표를 채웠습니다. 금액·날짜는 <b>경매정보 원문</b>과 반드시 대조하세요. ' +
      '<button type="button" class="ds-quick-cp" data-ds="paste-clear">이 정보 지우기</button></div></div>';
  }
  function factsHtml() {
    return specCardHtml(state.lookup) + tradeCardHtml(state.lookup) + pasteHtml(state.paste);
  }
  function factsBlock() { return '<div id="ds-facts">' + factsHtml() + '</div>'; }
  function paintPaste() {
    if (!root) return;
    var f = root.querySelector('#ds-facts');
    if (f) f.outerHTML = factsBlock();
    paintNotice();
  }

  // 표를 새로 그리지 않고 안내 줄만 갱신합니다(입력 중 포커스 유지).
  function paintNotice() {
    if (!root) return;
    var host = root.querySelector('#ds-paper');
    if (!host) return;
    var el = host.querySelector('.ds-paper-note');
    var html = paperNoticeHtml();
    if (!html) { if (el) el.remove(); return; }
    if (el) { el.outerHTML = html; return; }
    var q = host.querySelector('#ds-quick');
    if (q) q.insertAdjacentHTML('afterend', html);
    else host.insertAdjacentHTML('afterbegin', html);
  }

  function paintSrc() {
    if (!root) return;
    var q = root.querySelector('#ds-quick');
    if (q) q.outerHTML = quickBlock();
    var box = root.querySelector('#ds-src');
    if (box) box.outerHTML = srcHtml();
    var f = root.querySelector('#ds-facts');
    if (f) f.outerHTML = factsBlock();
  }

  // 시세 고르기 : 1단계(주소 팩트 조회)와 **완전히 같은 규칙**을 씁니다(2026-12-01).
  //   건물 용도(오피스텔·업무시설 → 오피스텔, 연립·다세대 → 연립, 그 외 → 아파트)에 맞는
  //   거래 종류를 먼저 보고, 같은 지번·같은 평형 > 같은 지번 > 동 전체 순으로 고릅니다.
  //   (예전에는 모든 종류를 같은 등급으로 점수만 매겨서, 오피스텔 건물에 아파트 동 전체 중위
  //    (역삼동 677-12: 아파트 14.2억)가 잡혀 1단계의 오피스텔 시세(2.98억)와 달라졌습니다.)
  function tradeKind(j) {
    var b = (j && j.bldg) || {};
    var txt = String(b.mainPurps || '') + ' ' + String(b.etcPurps || '') + ' ' +
      String((j && j.unit && j.unit.unitBldNm) || '') + ' ' + String(b.name || '');
    if (/오피스텔|업무시설/.test(txt)) return 'offi';
    if (/연립|다세대|빌라/.test(txt)) return 'rh';
    return 'apt';
  }

  function bestTrade(j) {
    var t = (j && j.trades) || {};
    var hint = tradeKind(j);
    var order = hint === 'offi' ? ['offi', 'rh', 'apt'] : (hint === 'rh' ? ['rh', 'apt', 'offi'] : ['apt', 'rh', 'offi']);
    for (var i = 0; i < order.length; i++) {
      var s = tradeStat(t[order[i]]);
      if (s && s.ok && s.median) return s;
    }
    return null;
  }

  // 거래 통계에서 "이 물건 기준" 값을 골라냅니다.
  //   kind: 'unit'(같은 지번·같은 평형) > 'jibun'(같은 지번) > 'dong'(동 전체)
  function tradeStat(s) {
    if (!s) return null;
    var out = {
      label: s.label, ok: !!s.ok, count: s.count || 0, median: s.median || 0, avg: s.avg || 0,
      avgArea: s.avgArea || 0, perPyeong: s.perPyeong || 0, name: '', jibun: '', kind: 'dong',
      sameJibun: s.sameJibun || null, sameUnit: s.sameUnit || null, raw: s
    };
    var su = s.sameUnit, sj = s.sameJibun;
    if (su && su.count) {
      out.count = su.count; out.median = su.median; out.avg = su.avg;
      out.avgArea = su.area || su.avgArea || s.avgArea || 0; out.perPyeong = su.perPyeong || 0;
      out.name = su.name || ''; out.jibun = su.jibun || ''; out.kind = 'unit'; out.unitArea = su.area || 0;
      return out;
    }
    if (sj && sj.count) {
      out.count = sj.count; out.median = sj.median; out.avg = sj.avg;
      out.avgArea = sj.avgArea || 0; out.perPyeong = sj.perPyeong || 0;
      out.name = sj.name || ''; out.jibun = sj.jibun || ''; out.kind = 'jibun';
    }
    return out;
  }

  function unitInfo(j) {
    var u = j && j.unit;
    return u && u.ok && n(u.unitArea) > 0 ? u : null;
  }
  // "별장양지쉐르빌A동 A동 202" 처럼 건물명에 동 이름이 이미 들어 있으면 한 번만 씁나다.
  function unitLabel(u) {
    if (!u) return '';
    var bld = String(u.unitBldNm || '').trim();
    var dong = String(u.dongNm || '').trim();
    var ho = String(u.hoNm || '').trim();
    if (bld && dong && bld.replace(/\s+/g, '').slice(-dong.length) === dong.replace(/\s+/g, '')) dong = '';
    return (bld + ' ' + dong + ' ' + ho).replace(/\s+/g, ' ').trim();
  }

  // 1단계(주소 팩트 조회)가 받아 둔 공공데이터 응답(j)을 그대로 2단계 계산표에 넣습니다.
  //  · 다시 부르지 않으므로 두 단계의 시세·면적이 언제나 같습니다.
  //  · 실패한 응답은 넣지 않습니다(예시값으로 되돌리지 않고, 조회 실패를 그대로 알립니다).
  // 조회한 주소를 페이지·분석기(권리분석)에 넘깁니다 — 어디서 눌러도 같은 주소로 권리분석이 열립니다.
  function rememberAddr() {
    try {
      var a = curAddr();
      if (a && global.LLANO_SET_ADDR) global.LLANO_SET_ADDR(a);
    } catch (e) { /* 무시 */ }
  }

  function useFacts(j, opts) {
    opts = opts || {};
    if (!j || j.ok !== true) return false;
    state.lookup = j;
    state.lookupState = 'ok';
    state.lookupAt = Date.now();
    if (!state.lookupAddr) state.lookupAddr = String(j.addr || '');
    applyLookup(j, { keepAddr: opts.keepAddr, caseItem: opts.caseItem });
    state.nudge = !!TRIAL.count('addr:' + String(state.lookupAddr || j.addr || '').replace(/\s+/g, '')).nudge;
    render();
    paintChips();
    rememberAddr();
    return true;
  }

  function applyLookup(j, opts) {
    opts = opts || {};
    var v = state.vals;
    if (!v || !j) return;
    var hit = state.caseHit || null;
    var b = j.bldg && j.bldg.ok ? j.bldg : null;
    var u = unitInfo(j);
    var t = bestTrade(j);
    var market = t && t.median ? t.median : 0;
    // 비주거(상업·업무·근생) 건물 — 같은 동네 주거 실거래가를 시세로 넣지 않습니다.
    //  예: 서초동 1317-14(제1종근린생활시설)에 아파트 중위 14.5억이 들어가는 오류를 막습니다.
    var nonResi = !!((j && j.marketAllowed === false) || (b && b.nonResidential));
    state.marketBlocked = nonResi;
    if (nonResi) state.marketNote = 'nonresi';
    if (j.addr && ('addr' in v) && !opts.keepAddr && !hit) v.addr = j.addr;
    if ('caseNo' in v && !hit && String(v.caseNo || '') === String((defaults(state.type) || {}).caseNo || '\u0000')) v.caseNo = '';
    if ('use' in v && !hit) {
      var purp = b && b.mainPurps ? b.mainPurps : '';
      if (nonResi) {
        // 비주거 건물은 건축물대장 주용도 + 연면적을 그대로 적습니다(주거 평형으로 바꾸지 않음).
        var nrUse = (b && b.mainPurps) ? b.mainPurps : '';
        if (b && b.totArea) nrUse += (nrUse ? ' · ' : '') + '연면적 ' + Math.round(b.totArea).toLocaleString('ko-KR') + '㎡';
        else if (b && b.platArea) nrUse += (nrUse ? ' · ' : '') + '대지 ' + Math.round(b.platArea).toLocaleString('ko-KR') + '㎡';
        if (nrUse) v.use = nrUse;
      } else if (u) {
        // 건축물대장 전유면적(호별 실제 전용면적)이 확인되면 그 값을 그대로 씁니다.
        var nm = purp && !/공동주택/.test(purp) ? purp : (/아파트/.test(String(u.unitBldNm || '')) ? '아파트' : (purp || '아파트'));
        v.use = nm + ' ' + u.unitArea + '㎡';
      } else {
        var use = purp;
        if (t && t.avgArea) use += (use ? ' ' : '') + Math.round(t.avgArea) + '㎡';
        if (use) v.use = use;
      }
    }
    if (state.type === 'develop') {
      if (b) {
        if (b.platArea) v.land = b.platArea;
        if (b.vlRat) v.far = b.vlRat;
        if (b.bcRat) v.buildRatio = b.bcRat;
        if (b.zones && b.zones.length) v.zone = b.zones.join(' / ');
        if (b.mainPurps) v.use = b.mainPurps + (b.hhldCnt ? ' ' + Number(b.hhldCnt).toLocaleString('ko-KR') + '세대' : '');
      }
    } else if (t && t.median && !nonResi && !(hit && hit.market)) {
      v.market = t.median;
    }
    var ob = j.onbid && j.onbid.ok ? (j.onbid.items || []).filter(function (x) { return x.sameJibun; })[0] : null;
    var def = defaults(state.type) || {};
    if (state.type === 'auction' && !hit) state.depositRate = n(v.depositRate) || 10;
    if (state.type === 'auction') {
      if (ob) {
        if (ob.appraisal) { v.appraisal = ob.appraisal; state.appraisalAuto = false; }
        if (typeof ob.fails === 'number') v.fails = ob.fails;
      } else if (market && !nonResi && !(hit && hit.appraisal) && (state.appraisalAuto || String(v.appraisal) === String(def.appraisal))) {
        // 대법원 감정가는 공개 API가 없습니다. 예시값(또는 앞서 시세로 채운 값)이면 주변 시세(중위)로 임시 적용합니다.
        v.appraisal = market;
        state.appraisalAuto = true;
        // 감정가를 시세로 임시 적용할 때는 유찰 0회 기준으로 두어, 홈 [1초 진단]과 같은
        //  '낙찰가 = 시세의 78%' 가정이 되게 맞춥니다(두 화면의 수익률이 갈라지지 않도록).
        if (!ob) v.fails = 0;
      }
    }
    // 이 지번 실거래가 없는데 공매 감정가(같은 지번)가 있으면, 동 전체 중위 대신 그 감정가를 시세로 넣습니다.
    if (state.type === 'auction' && ob && ob.appraisal && (!t || t.kind === 'dong') && !(hit && hit.market)) {
      v.market = ob.appraisal;
      state.marketNote = 'appraisal';
    }
    if (state.type === 'auction' && !hit) {
      // 시세도 새 주소 기준으로 다시 맞춥니다(앞 주소 시세가 남지 않도록).
      var aa = state.auto || (state.auto = {});
      if (aa.market !== false) {
        if (market > 0 && !nonResi) { v.market = market; aa.market = true; }
        else if (!(ob && ob.appraisal)) { if ('market' in v) { v.market = 0; aa.market = true; } }
      }
    }
    if (state.type === 'buy' || state.type === 'sell') {
      // ── 자동 채움 추적(2026-12-01) ───────────────────────────────────────
      //  예전에는 '칸 값이 예시값과 같을 때만' 새 시세로 덮어써서,
      //  앞 주소에서 자동으로 채워진 매매가·매도가가 새 주소에서도 그대로 남았습니다.
      //  이제는 조회로 채운 칸(auto[k] === true)은 항상 새 시세로 다시 맞추고,
      //  사용자가 직접 고친 칸(false)만 그대로 둡니다.
      var auto = state.auto || (state.auto = {});
      var autoSet = function (k, val) { if (!(k in v)) return; v[k] = val; auto[k] = true; };
      var isAutoVal = function (k) {
        if (!(k in v)) return false;
        if (auto[k] === true) return true;     // 조회로 채운 값 → 새 시세로 갱신
        if (auto[k] === false) return false;   // 사용자가 직접 고친 값 → 그대로
        return !n(v[k]) || String(v[k]) === String(def[k]);   // 예시값·빈칸도 갱신 대상
      };
      auto.market = true;
      var priceKeys = state.type === 'buy' ? ['price', 'saleAfter'] : ['ask'];
      priceKeys.forEach(function (k) {
        if (!(k in v)) return;
        if (market > 0 && !nonResi) { if (isAutoVal(k)) autoSet(k, market); }
        else if (isAutoVal(k)) { v[k] = 0; auto[k] = true; }   // 시세를 못 믿는 주소(비주거·시세 미확인)는 비워 둡니다
      });
    }
    // 비주거 건물이면 예시값·앞 주소에서 들어온 시세를 지웁니다(직접 입력한 값은 그대로 둡니다).
    if (nonResi) {
      var na = state.auto || (state.auto = {});
      ['market', 'price', 'saleAfter', 'ask'].forEach(function (k) {
        if (!(k in v)) return;
        if (na[k] !== false) { v[k] = 0; na[k] = true; }
      });
      if (state.type === 'auction' && !(ob && ob.appraisal)) { if ('appraisal' in v) v.appraisal = 0; state.appraisalAuto = false; }
    }

    // ── 공공데이터로 확인되지 않는 예시값은 새 주소의 실제 값처럼 남기지 않습니다.
    //    조회로 채우지 못했는데 칸에 기본 예시값이 그대로 있으면 0으로 비웁니다.
    var wipeIfExample = function (k) {
      if (!(k in v)) return false;
      var au = state.auto || {};
      if (au[k] === true && n(v[k])) return false;   // 조회로 채운 값은 예시값이 아닙니다
      if (String(v[k]) !== String(def[k])) return false;
      v[k] = 0;
      return true;
    };
    // 채권최고액은 사건번호로 찾은 물건도 공공데이터에 없습니다 — 예시값을 남기지 않습니다.
    if (state.type === 'auction') wipeIfExample('maxClaim');
    if (!hit) {
      if (state.type === 'auction') {
        // 앞 주소에서 시세로 채운 감정가도 이 주소 확인값이 아니면 지웁니다.
        if (!market && !(ob && ob.appraisal) && state.appraisalAuto) { v.appraisal = def.appraisal; state.appraisalAuto = false; }
        wipeIfExample('appraisal');
        wipeIfExample('market');
      } else if (state.type === 'buy') {
        wipeIfExample('market');
        wipeIfExample('price');
        wipeIfExample('rent');
        wipeIfExample('saleAfter');
        wipeIfExample('other');
        wipeIfExample('vacancy');
        if (String(v.months) === String(def.months)) v.months = 8;
        // 매도 예상가가 비어 있으면 현재 시세로 맞춰 둡니다(비주거는 시세를 쓰지 않으므로 제외).
        if (market && !nonResi && !n(v.saleAfter)) { v.saleAfter = market; state.auto.saleAfter = true; }
      } else if (state.type === 'sell') {
        var sellMarket = market > 0;
        wipeIfExample('market');
        wipeIfExample('cost');
        wipeIfExample('other');
        if (String(v.years) === String(def.years)) v.years = 0;
        if (!sellMarket) wipeIfExample('ask');
      } else if (state.type === 'develop') {
        // 건축물대장에서 확인하지 못한 대지면적·용적률·건폐율은 예시값을 남기지 않습니다.
        if (!(b && b.platArea)) wipeIfExample('land');
        if (!(b && b.vlRat)) wipeIfExample('far');
        if (!(b && b.bcRat)) wipeIfExample('buildRatio');
        if (!(b && b.zones && b.zones.length) && String(v.zone || '') === String(def.zone || '')) v.zone = '';
      }
      // 용도도 건축물대장·실거래로 확인된 경우에만 남깁니다.
      if ('use' in v && 'use' in def && !(u && u.unitArea) && !(b && b.mainPurps) && !(t && t.avgArea)) {
        if (String(v.use || '') === String(def.use || '')) v.use = '';
      }
    }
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
      var u = (m && m[1] ? m[1] + ' ' : '') + (m && m[2] ? (Math.round(parseFloat(m[2]) * 100) / 100) + '㎡' : '');
      if (u) v.use = u;
    }
    if (state.type === 'auction') {
      if (item.appraisal) { v.appraisal = item.appraisal; state.appraisalAuto = false; }
      if (typeof item.fails === 'number') v.fails = item.fails;
      if (item.failRate) v.cutRate = Math.round(item.failRate * 100);
      if (item.evict) v.evict = item.evict;
      // 등기·기타 1.4%(regRate)에 이미 포함된 비용이라 '실사·기타'에 또 넣지 않습니다(이중 계상 방지).
      if ('dd' in v) v.dd = 0;
      if ('saleTarget' in v) v.saleTarget = item.saleTarget || 0;
      if ('bidTarget' in v) v.bidTarget = item.low || 0;
      if (item.market) v.market = item.market;
      // 채권최고액은 공공데이터에도 사건정보에도 없습니다 — 기본 예시값이 남아 다른 물건의 채권으로 보이지 않게 비웁니다.
      if (item.maxClaim) v.maxClaim = item.maxClaim;
      else if ('maxClaim' in v && String(v.maxClaim) === String(d.maxClaim)) v.maxClaim = 0;
      // ── 표준 공식 통일(2026-12-01): 홈 카드·분석기와 같은 '최저가 그대로 입찰' 기준으로 맞춥니다.
      if (item.low && n(v.appraisal)) {
        var minP = n(v.appraisal) * Math.pow(1 - n(v.cutRate) / 100, Math.max(0, n(v.fails)));
        if (minP > 0) v.bidRate = Math.round(Math.min(120, Math.max(50, item.low / minP * 100)) * 10) / 10;
      }
      if (item.saleTarget && n(v.market)) v.saleRatio = Math.round(item.saleTarget / n(v.market) * 1000) / 10;
      v.depositRate = item.depositRate || (/재매각/.test(String(item.name || '')) ? 20 : 10);
      v.months = 8;
      state.depositRate = v.depositRate;
    } else if (state.type === 'buy') {
      if (!state.auto) state.auto = {};
      if (item.low) { v.price = item.low; state.auto.price = true; }
      if (item.market) { v.market = item.market; state.auto.market = true; }
      // 사건번호로 찾은 물건에 다른 물건의 예시값(월세 150만·보유 36개월·매도 5.5억)이 섞이지 않게 비웁니다.
      if (String(v.rent) === String(d.rent)) v.rent = 0;
      if (String(v.other) === String(d.other)) v.other = 0;
      if (String(v.vacancy) === String(d.vacancy)) v.vacancy = 0;
      if (String(v.months) === String(d.months)) v.months = 8;
      if (v.market && (state.auto.saleAfter === true || String(v.saleAfter) === String(d.saleAfter) || !n(v.saleAfter))) {
        v.saleAfter = won(v.market); state.auto.saleAfter = true;
      }
    } else if (state.type === 'sell') {
      if (!state.auto) state.auto = {};
      if (item.market) {
        v.market = item.market; state.auto.market = true;
        if (state.auto.ask === true || String(v.ask) === String(d.ask) || !n(v.ask)) { v.ask = item.market; state.auto.ask = true; }
      }
      // 취득원가는 공공데이터에 없습니다 — 4억 예시값을 남기지 않습니다.
      if (String(v.cost) === String(d.cost)) v.cost = 0;
      if (String(v.other) === String(d.other)) v.other = 0;
      if (String(v.years) === String(d.years)) v.years = 0;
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
    // 동·호까지 넘겨야 그 호의 전용면적(건축물대장 전유면적)까지 한 번에 확인됩니다.
    if (item.jibun || item.addr) runAddrLookup(item.addr || item.jibun, { quiet: true, keepAddr: true, caseItem: item });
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

  function openJuso() {
    try {
      var old = doc.getElementById('ds-juso-modal');
      if (old) old.remove();
      var hint = curAddr();
      var box = doc.createElement('div');
      box.id = 'ds-juso-modal';
      box.className = 'ds-reg-modal';
      box.innerHTML =
        '<div class="ds-reg-card" role="dialog" aria-label="도로명·지번 주소 찾기">' +
        '<div class="ds-reg-h">🔎 도로명·지번 주소 찾기' +
        '<button type="button" class="ds-reg-x" data-ds="juso-close" aria-label="닫기">✕</button></div>' +
        '<p class="ds-reg-p">도로명 주소를 검색해 목록에서 주소를 고르면 <b>지번주소</b>로 바꿔 바로 조회합니다. ' +
        '(무료 주소 검색 · 키 필요 없음)</p>' +
        '<div id="ds-juso-box" class="ds-juso-box"><div class="ds-empty">주소 검색을 불러오는 중입니다…</div></div>' +
        '<div class="ds-reg-btns">' +
        '<a class="ds-regpaste" href="https://map.kakao.com/?q=' + encodeURIComponent(hint || '') + '" target="_blank" rel="noopener">🗺️ 카카오맵</a>' +
        '<a class="ds-regpaste" href="https://map.naver.com/p/search/' + encodeURIComponent(hint || '') + '" target="_blank" rel="noopener">🧭 네이버지도</a>' +
        '<a class="ds-broker" href="https://map.kakao.com/link/search/' + encodeURIComponent((hint || '') + ' 공인중개사') + '" target="_blank" rel="noopener">🏢 주변 중개소</a>' +
        '<a class="ds-regpaste" href="https://www.juso.go.kr/" target="_blank" rel="noopener">📮 도로명주소 안내</a>' +
        '<button type="button" class="ds-btn" data-ds="juso-close">닫기</button></div></div>';
      doc.body.appendChild(box);
      box.addEventListener('click', function (e) {
        if (e.target === box) { box.remove(); return; }
        var b = e.target.closest ? e.target.closest('[data-ds]') : null;
        if (b && b.getAttribute('data-ds') === 'juso-close') box.remove();
      });
      loadPostcode(function (ok) {
        if (ok) return;
        var host = doc.getElementById('ds-juso-box');
        if (host) host.innerHTML = '<div class="ds-empty">주소 검색을 불러오지 못했습니다(인터넷 연결 확인).<br>위 <b>카카오맵</b>에서 주소를 검색하면 지번을 볼 수 있으니, 그 지번을 위 주소칸에 넣어 주세요.</div>';
      });
    } catch (e) { /* 무시 */ }
  }

  // 카카오 우편번호(주소 검색) — 무료·키 없음. 고른 주소의 지번으로 바로 조회합니다.
  function loadPostcode(cb) {
    function embed() {
      var host = doc.getElementById('ds-juso-box');
      if (!host || !(global.kakao && global.kakao.Postcode)) { cb(false); return; }
      try {
        new global.kakao.Postcode({
          oncomplete: function (data) {
            var road = String((data && data.roadAddress) || '').trim();
            var jibun = String((data && (data.jibunAddress || data.autoJibunAddress)) || '').trim();
            var pick = jibun || road;
            var modal = doc.getElementById('ds-juso-modal');
            if (modal) modal.remove();
            if (!pick) return;
            state.roadAddr = road && road !== pick ? road : '';
            if (state.vals && 'addr' in state.vals) state.vals.addr = pick;
            state.addr = pick;
            try {
              var el = root && root.querySelector('[data-k="addr"]');
              if (el) el.value = pick;
            } catch (e) { /* 무시 */ }
            syncTop(pick);
            runAddrLookup(pick, { force: true });
          },
          width: '100%',
          height: '100%'
        }).embed(host);
      } catch (e) { cb(false); }
    }
    if (global.kakao && global.kakao.Postcode) { embed(); return; }
    try {
      var s = doc.createElement('script');
      s.src = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
      s.async = true;
      s.onload = function () { embed(); };
      s.onerror = function () { cb(false); };
      (doc.head || doc.body).appendChild(s);
    } catch (e) { cb(false); }
  }

  // 도로명 주소(지번 없음)인지 — 이 경우 공공데이터로 지번을 만들 수 없어 안내합니다.
  function looksRoadLike(v) {
    var s = String(v || '').trim();
    if (!s) return false;
    if (/(동|읍|면|리|가)\s*\d+(?:-\d+)?/.test(s)) return false;   // 지번이 함께 있음
    if (/(동|읍|면|리|가)\s*$/.test(s)) return false;              // 동 이름만
    return /(로|길|대로|번길)\s*\d+(?:-\d+)?/.test(s);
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
    // 도로명 주소도 중계 서버(llano-api)가 지번으로 바꿔 조회합니다 (2026-12-01).
    //  변환은 /lookup 응답의 resolved(도로명→지번)로 돌려받고, 실패하면 서버가 이유를 알려 줍니다.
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
    state.lookup = null;          // 앞 주소의 상세·실거래 카드를 남겨 두지 않습니다
    state.lookupState = 'loading';
    state.lookupError = '';
    state.marketNote = '';
    // 2026-12-01 : 1단계(주소 팩트 조회)가 이미 받아 둔 응답을 넘겨받으면 다시 부르지 않습니다.
    //   같은 응답을 쓰므로 두 단계의 시세·면적이 언제나 같습니다(중복 조회·불일치 제거).
    if (opts.data && opts.data.ok === true) {
      useFacts(opts.data, { keepAddr: opts.keepAddr, caseItem: opts.caseItem });
      return;
    }
    paintSrc();
    var url = API_BASE + '/lookup?addr=' + encodeURIComponent(addr) + '&months=6' + '&_t=' + Date.now();
    var mine = addr;
    fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (state.lookupAddr !== mine) return;   // 그 사이 다른 주소를 조회했습니다.
        if (!j || j.ok !== true) {
          if (j && j.roadName) {
            state.lookup = null;
            state.lookupState = 'road';
            state.roadAddr = addr;
            state.lookupError = (j && (j.reason || (j.geo && j.geo.reason))) || '';
            paintSrc();
            return;
          }
          state.lookup = null;
          state.lookupState = 'error';
          state.lookupError = (j && (j.reason || (j.geo && j.geo.reason) || j.error)) || '주소를 알아보지 못했습니다.';
          paintSrc();
          return;
        }
        state.lookup = j;
        state.lookupState = 'ok';
        state.lookupAt = Date.now();
        // 주소 조회·계산은 제한 없이 항상 허용합니다(2026-12-01).
        //  횟수는 세기만 하고, 3회를 넘겨도 숫자는 그대로 — 안내 배너만 띄웁니다.
        applyLookup(j, { keepAddr: opts.keepAddr, caseItem: opts.caseItem });
        state.nudge = !!TRIAL.count('addr:' + String(addr).replace(/\s+/g, '')).nudge;
        render();
        paintChips();
        rememberAddr();
      })
      .catch(function (e) {
        if (state.lookupAddr !== mine) return;
        state.lookup = null;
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

  /* ───────────────────────── 경매정보·등기부 텍스트 → 표 자동채움
     · 사건번호·감정가·최저가·유찰·매각기일·말소기준일·채권최고액·임차보증금·전유면적만 읽습니다.
     · 읽지 못한 항목은 건드리지 않습니다(0이나 임의값으로 덮어쓰지 않음). */
  function money(s) {
    var x = String(s || '').replace(/[^\d]/g, '');
    return x ? parseInt(x, 10) : 0;
  }
  // "2억 6,100만원" · "261,000,000원" · "8,700만" → 원 단위 숫자
  function amt(s) {
    var t = String(s || '').replace(/,/g, '').replace(/\s+/g, '');
    var total = 0, hit = false, m;
    var re = /(\d+(?:\.\d+)?)(억|만|천)?/g;
    while ((m = re.exec(t))) {
      var v = parseFloat(m[1]);
      if (isNaN(v)) continue;
      hit = true;
      total += m[2] === '억' ? v * 100000000 : m[2] === '만' ? v * 10000 : m[2] === '천' ? v * 1000 : v;
    }
    return hit ? Math.round(total) : 0;
  }
  function pickMoney(t, labels) {
    for (var i = 0; i < labels.length; i++) {
      var re = new RegExp('(?:' + labels[i] + ')[^0-9\\n]{0,10}([0-9][0-9,\\s억만천.]{0,26})');
      var m = re.exec(t);
      if (!m) continue;
      var v = amt(m[1]);
      if (v >= 10000) return { value: v, text: String(m[1]).trim() };
    }
    return null;
  }
  function pickDate(t, labels) {
    for (var i = 0; i < labels.length; i++) {
      var re = new RegExp('(?:' + labels[i] + ')[^0-9\\n]{0,12}(\\d{4})\\s*[.\\-/년]\\s*(\\d{1,2})\\s*[.\\-/월]\\s*(\\d{1,2})');
      var m = re.exec(t);
      if (m) return m[1] + '-' + pad2s(m[2]) + '-' + pad2s(m[3]);
    }
    return '';
  }
  function pickCaseNo(t) {
    var m = /(\d{4})\s*타\s*([경채합기])\s*(\d{1,6})/.exec(t);
    if (m) return m[1] + '타' + m[2] + String(parseInt(m[3], 10));
    var m2 = /(?:사건\s*번호|관리\s*번호)[^0-9]{0,6}(\d{4})\s*[-–]\s*(\d{2,6})/.exec(t);
    if (m2) return m2[1] + '-' + m2[2];
    var m3 = /(20\d{2})-(\d{4,6})-(\d{2,4})/.exec(t);   // 온비드 관리번호 2026-17873-014
    return m3 ? m3[0] : '';
  }
  function pickFails(t) {
    var m = /(\d{1,2})\s*회\s*유찰/.exec(t) || /유찰\s*(?:횟수)?\s*[:：]?\s*(\d{1,2})\s*회?/.exec(t);
    return m ? parseInt(m[1], 10) : -1;
  }
  // 임차보증금 — 감정가의 10%인 '입찰보증금'과 구분합니다.
  function pickDeposit(t) {
    var re = /(임차인?\s*보증금|보증금)[^0-9\n]{0,8}([0-9][0-9,\s억만천.]{0,24})/g, m;
    while ((m = re.exec(t))) {
      var pre = t.slice(Math.max(0, m.index - 12), m.index);
      if (/입찰|공탁|낙찰|배당/.test(pre)) continue;
      var v = amt(m[2]);
      if (v >= 10000) return v;
    }
    return 0;
  }

  /* ───────────────────────── 붙여넣기 텍스트 → 경매·등기 값
     대법원 경매정보·옥션원·딸깍경매·리치고·인터넷등기소에서 복사한 글에서
     사건번호·감정가·최저가·유찰·매각기일·말소기준일·채권최고액·임차보증금을 나눕니다.
     · 읽지 못한 항목은 건드리지 않습니다(0이나 임의값으로 덮어쓰지 않음). */
  function parsePaste(text) {
    var out = { caseNo: '', court: '', appraisal: 0, low: 0, fails: -1, bidDate: '', cancelBase: '',
      maxClaim: 0, maxClaimCount: 0, seizure: 0, seizureCount: 0, seizureUnknown: 0,
      deposit: 0, unitArea: 0, addr: '', lines: [] };
    var t = String(text || '').replace(/\r/g, '');
    if (!t.trim()) return out;

    out.caseNo = pickCaseNo(t);
    var mc = /([가-힣]{2,8}(?:지방법원|고등법원|가정법원|법원)(?:\s*[가-힣]{2,4}지원)?)/.exec(t);
    if (mc) out.court = mc[1].replace(/\s+/g, ' ').trim();
    var ap = pickMoney(t, ['감정평가액', '감정가격', '감정가', '감정\\s*평가액']);
    if (ap) out.appraisal = ap.value;
    var lo = pickMoney(t, ['최저매각가격', '최저입찰가격', '최저입찰가', '최저매각가', '최저가']);
    if (lo) out.low = lo.value;
    out.fails = pickFails(t);
    out.bidDate = pickDate(t, ['매각기일', '입찰기일', '매각일자', '매각일']);
    out.cancelBase = pickDate(t, ['말소기준권리', '말소기준일', '말소기준', '등기말소기준']);
    out.deposit = pickDeposit(t);
    var maddr = /소재지\s*[:：]?\s*([^\n]{4,90})/.exec(t);
    if (maddr) out.addr = maddr[1].trim();

    // ① 근저당 채권최고액 — "채권최고액  금 240,000,000원" (줄바꿈·'금' 표기 허용)
    var reClaim = /채권\s*최고액[^\d]{0,20}?([\d,]{4,})\s*원/g;
    var m;
    while ((m = reClaim.exec(t))) {
      var v = money(m[1]);
      if (v > 0) { out.maxClaim += v; out.maxClaimCount += 1; }
    }

    // ② 가압류·압류 — 목적 줄부터 다음 등기 항목 전까지의 청구금액만 씁니다(중복 합산 방지)
    var lines = t.split('\n');
    var starts = [];
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i] || '';
      if (!/가압류|압류/.test(ln)) continue;
      if (/말소/.test(ln)) continue;
      if (!starts.length || i - starts[starts.length - 1] > 3) starts.push(i);
    }
    for (var k = 0; k < starts.length; k++) {
      var from = starts[k];
      var to = k + 1 < starts.length ? starts[k + 1] : Math.min(lines.length, from + 8);
      var win = lines.slice(from, Math.min(to, from + 10)).join(' ');
      var mm = /청구금액\s*금?\s*([\d,]{4,})\s*원/.exec(win) || /(?:^|\s)금\s*([\d,]{4,})\s*원/.exec(win);
      if (mm && money(mm[1]) > 0) { out.seizure += money(mm[1]); out.seizureCount += 1; }
      else out.seizureUnknown += 1;
    }

    // ③ 전유부분 면적 — "( 전유부분의 건물의 표시 )" 뒤의 ㎡
    var idx = t.indexOf('전유부분');
    if (idx >= 0) {
      var seg = t.slice(idx, idx + 900);
      var ma = /(?<![\d.])(\d{1,4}(?:\.\d{1,4})?)\s*㎡/.exec(seg);
      if (ma) out.unitArea = parseFloat(ma[1]);
    }
    if (!out.unitArea) {   // 전유부분 표기가 없으면 '면적 …㎡' 중 10~1,000㎡ 범위의 첫 값
      var reAll = /(?<![\d.])(\d{1,4}(?:\.\d{1,4})?)\s*㎡/g, m2;
      while ((m2 = reAll.exec(t))) {
        var a = parseFloat(m2[1]);
        if (a >= 10 && a <= 1000) { out.unitArea = a; break; }
      }
    }
    return out;
  }
  // 예전 이름(global.DIAG5.parseRegistry) 그대로 쓸 수 있게 남깁니다.
  function parseRegistry(text) { return parsePaste(text); }

  function setField(k, val) {
    if (!state.vals || !(k in state.vals)) return false;
    state.vals[k] = val;
    var el = root && root.querySelector('[data-k="' + k + '"]');
    if (el) {
      var row = null;
      (TYPES[state.type].fields || []).forEach(function (g) {
        g.rows.forEach(function (r) { if (r.k === k) row = r; });
      });
      el.value = row && row.kind === 'money' ? fmt(val) : String(val);
    }
    return true;
  }

  function applyRegistry() {
    var box = doc.getElementById('ds-reg-text');
    // 경매·등기부 붙여넣기 자동채움은 정회원(부가) 기능 — 3회까지 무료, 숫자 계산과는 무관합니다.
    var pass = TRIAL.use('paste:' + state.type);
    if (!pass.ok) { try { var mm = doc.getElementById('ds-reg-modal'); if (mm) mm.remove(); } catch (e) { /* 무시 */ } openEarlyBird('paste'); return; }
    var res = parsePaste(box ? box.value : '');
    var done = [];
    var miss = [];
    var isNpl = state.type === 'npl';
    var put = function (k, val, label) {
      if (setField(k, val)) { done.push(label); return true; }
      if (!isNpl) miss.push(label.replace(/ <b>[^<]*<\/b>/g, '') + '(이 계산표에는 그 칸이 없음)');
      return false;
    };

    // ① 사건번호 — 경매·NPL
    if (res.caseNo) put('caseNo', res.caseNo, '사건번호 <b>' + esc(res.caseNo) + '</b>' + (res.court ? ' <span>(' + esc(res.court) + ')</span>' : ''));
    else if (!isNpl) miss.push('사건번호');

    // ② 감정가
    if (res.appraisal) {
      if (setField('appraisal', res.appraisal)) { state.appraisalAuto = false; done.push('감정가 <b>' + won2(res.appraisal) + '</b>'); }
      else if (!isNpl) miss.push('감정가(이 계산표에는 그 칸이 없음)');
    } else if (!isNpl) miss.push('감정가');

    // ③ 유찰 횟수 — 없으면 감정가·최저가 비율로 계산(유찰 저감 30%)
    var fails = res.fails, derived = false;
    if (fails < 0 && res.appraisal && res.low && res.low < res.appraisal) {
      fails = Math.max(0, Math.round(Math.log(res.low / res.appraisal) / Math.log(0.7)));
      derived = true;
    }
    if (fails >= 0) put('fails', fails, '유찰 <b>' + fails + '회</b>' + (derived ? ' <span>(감정가·최저가로 계산)</span>' : ''));
    else if (!isNpl) miss.push('유찰 횟수');

    // ④ 근저당 채권최고액
    if (res.maxClaimCount) put('maxClaim', res.maxClaim, '채권최고액 ' + res.maxClaimCount + '건 합계 <b>' + won2(res.maxClaim) + '</b> → 채권최고액');
    else if (!isNpl) miss.push('근저당 채권최고액');

    // ⑤ 가압류·압류 → 선순위
    if (res.seizureCount) put('senior', res.seizure, '가압류·압류 ' + res.seizureCount + '건 <b>' + won2(res.seizure) + '</b> → 선순위 채권·보증금');
    else if (res.seizureUnknown) miss.push('가압류·압류 금액(' + res.seizureUnknown + '건은 금액 표시 없음)');

    // ⑥ 임차보증금
    if (res.deposit) put('deposit', res.deposit, '임차보증금 <b>' + won2(res.deposit) + '</b> → 임차보증금');
    else if (!isNpl) miss.push('임차인 보증금');

    // ⑦ 전유면적 → 용도
    if (res.unitArea) {
      var cur = String((state.vals || {}).use || '');
      var pre = (/^([가-힣]+)/.exec(cur) || [])[1] || '전유';
      if (setField('use', pre + ' ' + res.unitArea + '㎡')) done.push('전유부분 <b>' + res.unitArea + '㎡</b> → 용도');
      else if (!isNpl) miss.push('전유부분 면적');
    } else if (!isNpl) miss.push('전유부분 면적');

    // ⑧ NPL 계산서(법원 매각표)에도 바로 넣습니다.
    if (isNpl && global.NPLSheet && global.NPLSheet.setState) {
      var seed = {}, put2 = [];
      if (res.appraisal) { seed.appraisal = res.appraisal; put2.push('감정가'); }
      if (res.maxClaim) { seed.maxClaim = res.maxClaim; put2.push('채권최고금액'); }
      if (res.low) { seed.round3Bid = res.low; put2.push('3차 최저입찰가'); }
      if (res.bidDate) { seed.round3 = res.bidDate.slice(2); put2.push('3차경매일'); }
      if (put2.length) {
        try { global.NPLSheet.setState(seed); done.push('NPL 계산서 → <b>' + put2.join(' · ') + '</b>'); } catch (e) { /* 무시 */ }
      }
    }

    state.paste = res;
    var rep = doc.getElementById('ds-reg-report');
    if (rep) {
      var got = [['사건번호', res.caseNo], ['감정가', res.appraisal ? won2(res.appraisal) : ''],
        ['최저가', res.low ? won2(res.low) : ''], ['유찰', res.fails >= 0 ? res.fails + '회' : '']];
      rep.innerHTML = '<div class="ds-reg-ok">' +
        (done.length ? done.map(function (x) { return '· ' + x; }).join('<br>') : '· 읽어낸 항목이 없습니다.') + '</div>' +
        '<div class="ds-reg-note">읽은 값: ' + got.map(function (g) { return esc(g[0]) + ' ' + (g[1] ? '<b>' + esc(String(g[1])) + '</b>' : '—'); }).join(' · ') +
        (res.bidDate ? ' · 매각기일 <b>' + esc(res.bidDate) + '</b>' : '') +
        (res.cancelBase ? ' · 말소기준일 <b>' + esc(res.cancelBase) + '</b>' : '') + '</div>' +
        (miss.length ? '<div class="ds-reg-miss">읽지 못해 <b>그대로 둔</b> 항목: ' + esc(miss.join(' · ')) + '</div>' : '') +
        '<div class="ds-reg-note">경매정보·등기부 원문과 반드시 대조하세요. 근저당이 여러 건이면 합계로 넣었습니다.</div>';
    }
    paintPaste();
    paint();
    return res;
  }

  function openRegistry() {
    try {
      var old = doc.getElementById('ds-reg-modal');
      if (old) old.remove();
      var box = doc.createElement('div');
      box.id = 'ds-reg-modal';
      box.className = 'ds-reg-modal';
      box.innerHTML =
        '<div class="ds-reg-card" role="dialog" aria-label="경매·등기부 붙여넣기 자동채움">' +
        '<div class="ds-reg-h">📋 경매·등기부 붙여넣기 자동채움' +
        '<button type="button" class="ds-reg-x" data-ds="registry-close" aria-label="닫기">✕</button></div>' +
        '<p class="ds-reg-p"><b>대법원 경매정보</b>·<b>옥션원</b>·<b>딸깍경매</b>·<b>리치고</b>·<b>인터넷등기소</b> 화면의 글을 그대로 복사해 붙여넣으세요. ' +
        '사건번호 · 감정가 · 최저가 · 유찰 횟수 · 매각기일 · 말소기준일 · 근저당 채권최고액 · 임차인 보증금 · 전유면적을 한 번에 읽어 계산표에 넣습니다.</p>' +
        '<textarea id="ds-reg-text" class="ds-reg-ta" placeholder="예) 2026타경4148  서울남부지법  감정가 261,000,000원  최저가 208,800,000원  유찰 1회\n매각기일 2026.12.04 10:00  말소기준권리 2021.05.03  전용면적 42.77㎡\n【 을 구 】 2  근저당권설정  채권최고액  금 240,000,000원\n3  임차권설정  보증금 120,000,000원"></textarea>' +
        '<div id="ds-reg-report" class="ds-reg-rep"></div>' +
        '<div class="ds-reg-btns"><button type="button" class="ds-btn pri" data-ds="registry-apply">자동 분석·채우기</button>' +
        '<button type="button" class="ds-btn" data-ds="registry-close">닫기</button></div></div>';
      doc.body.appendChild(box);
      box.addEventListener('click', function (e) {
        if (e.target === box) box.remove();
        var b = e.target.closest ? e.target.closest('[data-ds]') : null;
        if (!b) return;
        if (b.getAttribute('data-ds') === 'registry-apply') applyRegistry();
        else if (b.getAttribute('data-ds') === 'registry-close') box.remove();
      });
      var ta = doc.getElementById('ds-reg-text');
      if (ta) setTimeout(function () { try { ta.focus(); } catch (e) { /* 무시 */ } }, 60);
    } catch (e) { /* 무시 */ }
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
    state.auto = {};
    if (opts.type !== 'npl') state.images = {};
    applyInputs();
    if (!el.__dsBound) { bind(); el.__dsBound = true; }
    ensureCss();
    attachTopSearch();
    setTimeout(attachTopSearch, 400);
    // 2026-12-01 : 1단계가 받아 둔 응답을 그대로 쓰므로 다시 조회하지 않고, 두 단계 숫자가 같습니다.
    if (opts.data && opts.data.ok === true) {
      if (state.caseNo) { try { state.caseHit = findCase(state.caseNo) || null; } catch (e) { state.caseHit = null; } }
      state.searchForce = false;
      useFacts(opts.data, { keepAddr: opts.keepAddr, caseItem: opts.caseItem });
      return;
    }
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
    var fresh = state.lookupAt && (Date.now() - state.lookupAt) < 120000;
    if (!state.searchForce && fresh && state.lookup && state.lookupState === 'ok' && given === state.lookupAddr) {
      applyLookup(state.lookup);
      render();
      return;
    }
    state.searchForce = false;
    render();
    runLookup(given, { force: true });
  }

  function applyInputs() {
    if (state.addr) state.vals.addr = state.addr;
    if (state.caseNo) state.vals.caseNo = state.caseNo;
  }

  // NPL 탭: 주소만 넣었는데 용인 천리 샘플 금액이 그대로 남으면 다른 물건의 값이 이 주소의 값처럼 보입니다.
  //   → 계산서에 저장된 제목이 지금 주소와 다르면 금액·일정을 비운 빈 계산서로 시작합니다.
  //     (샘플은 [📑 용인 천리 샘플 불러오기] 버튼으로 언제든 복원됩니다)
  function nplSavedTitle() {
    try {
      var s = JSON.parse((global.localStorage && global.localStorage.getItem('renpl.nplsheet.v1')) || 'null');
      return s && String(s.title || '').trim();
    } catch (e) { return ''; }
  }
  function nplBlankSeed(line) {
    var s = {
      title: line, written: today(), overview: line, exclusive: '', nearbyNote: '',
      evalPyeong: 0, appraisal: 0, aiPlanet: 0, aiPiper: 0, minDefense: 0,
      saleExpect: 0, nearbyAsk: 0, maxClaim: 0, salePrice: 0,
      saleClaim: 0, principal: 0, prepaid: 0, agreedInterest: 0,
      overdueRate: 0, overdueDays: 0, round3Bid: 0,
      seniorMemo: 0, seniorSettle: 0, execCost: 0,
      purchaseCost: 0, transferCost: 0, preCost: 0, postCost: 0
    };
    ['calcDate', 'buyPlanDate', 'balanceDate', 'auctionStart', 'dividendClose', 'round1', 'round2', 'round3', 'dividendDate']
      .forEach(function (k) { s[k] = ''; });
    return s;
  }

  function mountNpl(box) {
    if (!global.NPLSheet) {
      box.innerHTML = '<div class="ds-empty">NPL 계산기를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</div>';
      return;
    }
    var line = ((state.caseNo || '') + ' ' + (state.addr || '')).trim();
    var seed = null;
    if (line && nplSavedTitle() !== line) seed = nplBlankSeed(line);
    global.NPLSheet.mount(box, seed ? { seed: seed } : {});
    if (seed || !line) return;
    // 같은 주소를 다시 열었으면 사용자가 넣은 값을 그대로 둡니다.
    if (global.NPLSheet.setState) {
      var st = global.NPLSheet.state || {};
      var rest = String(st.overview || '').split('\n').slice(1).join('\n');
      if (!st.overview) global.NPLSheet.setState({ overview: line + (rest ? '\n' + rest : ''), title: line });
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
      root.innerHTML = '<div class="ds-nplhead">' + portalHtml() + '</div>' + nudgeHtml() + quickBlock() + srcHtml() + factsBlock() + needHtml() + '<div id="ds-npl-mount"></div>';
      mountNpl(root.querySelector('#ds-npl-mount'));
      return;
    }
    var def = TYPES[state.type];
    root.innerHTML =
      '<div class="ds-paper" id="ds-paper">' +
      '<div class="ds-title"><span class="ds-badge">' + def.label + '</span>' +
      '<b>' + esc(state.vals.addr || def.label + ' 분석 대상') + '</b>' +
      '<span class="ds-date">작성일 ' + esc(today()) + ' · (단위 원)</span></div>' +
      nudgeHtml() +
      quickBlock() +
      paperNoticeHtml() +
      srcHtml() +
      factsBlock() +
      needHtml() +
      '<div class="ds-cols">' +
      '<div class="ds-left">' + def.fields.map(groupHtml).join('') +
      '<div class="ds-note-box">' + esc(def.desc) + '</div></div>' +
      '<div class="ds-right" id="ds-right"></div>' +
      '</div>' + mediaHtml() +
      '<div class="ds-foot">LLANO DISCOVERY · 유형별 1장 자동계산 — 입력값 기준 추정치입니다. 실제 권리·시세·세금은 대법원 경매정보·국토부 실거래가·홈택스로 확인하세요.</div>' +
      '</div>' +
      '<div class="ds-actions">' +
      '<button type="button" class="ds-btn load" data-ds="lookup">🔎 실제 시세·건축정보 불러오기</button>' +
      '<button type="button" class="ds-btn" data-ds="registry">📋 경매·등기부 붙여넣기 자동채움</button>' +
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
      (g.note ? '<div class="ds-gnote">' + esc(g.note) + '</div>' : '') +
      g.rows.map(function (r) {
        var val = state.vals[r.k];
        var inner, under = '';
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
          var isMoney = r.kind === 'money';
          var empty = !!r.need && !n(val);
          var shown = empty ? '' : (isMoney ? fmt(val) : String(val));
          var ph2 = empty ? ' placeholder="' + esc(r.need) + '"' : '';
          inner = '<span class="ds-unit"><input class="ds-in' + (empty ? ' need' : '') + '" data-k="' + r.k + '" inputmode="decimal" value="' +
            esc(shown) + '"' + ph2 + '>' + (r.unit ? '<em>' + r.unit + '</em>' : '') + '</span>';
          if (empty) under = '<div class="ds-need">※ ' + esc(r.need) + '</div>';
        }
        var badge = (r.eg && String(val) === String(r.def)) ? '<em class="ds-eg">예시</em>' : '';
        return '<div class="ds-row' + (r.k === 'addr' || r.k === 'caseNo' ? ' ds-row-addr' : '') + '"><span class="ds-lb">' + esc(r.label) + badge + '</span>' + inner + '</div>' + under;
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
        // 사용자가 직접 고친 칸은 다음 주소 조회에서 자동으로 덮어쓰지 않습니다.
        if (t.dataset.k !== 'addr' && t.dataset.k !== 'caseNo') {
          if (!state.auto) state.auto = {};
          state.auto[t.dataset.k] = false;
        }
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
      // 의뢰인 필수 체크 — 직접 체크한 상태를 기억해 다시 그려도 유지합니다.
      if (t && t.dataset && t.dataset.dsMust !== undefined && t.type === 'checkbox') {
        state.must[t.dataset.dsMust] = t.checked;
        var box2 = root.querySelector('.ds-must');
        var cnt = box2 ? box2.querySelector('.ds-must-n') : null;
        if (cnt) {
          var all = box2.querySelectorAll('input[type="checkbox"]');
          var on = 0;
          for (var i2 = 0; i2 < all.length; i2++) if (all[i2].checked) on++;
          cnt.textContent = String(on);
          box2.classList.toggle('done', on === all.length && all.length > 0);
        }
        return;
      }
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
      var qa = e.target.closest ? e.target.closest('a[data-quick]') : null;
      if (qa) {
        var qv = curAddr() || curCase();
        if (qv && copyText(qv)) note('주소를 복사했습니다 — 사이트 검색창에 붙여넣으세요: ' + qv);
        return;
      }
      var b = e.target.closest ? e.target.closest('[data-ds]') : null;
      if (b) { act(b.dataset.ds, b.dataset.lk); return; }
      var rl = e.target.closest ? e.target.closest('.ds-rights') : null;
      if (rl && openRights(rl.getAttribute('data-rights-addr') || '')) { e.preventDefault(); return; }
      var ph = e.target.closest ? e.target.closest('.ds-ph') : null;
      if (ph) { var f = ph.querySelector('input[type=file]'); if (f && e.target.tagName !== 'INPUT') f.click(); }
    });
  }

  function result() {
    var def = TYPES[state.type];
    return def.calc(state.vals);
  }

  // ── 2026-12-01 피드백 : 매수 후 예상 문제점 판정 · 한눈 손익 · 의뢰인 필수 체크
  function brokerLinks(addr) {
    var q = String(addr || '').replace(/\s+/g, ' ').trim();
    if (!q) return '';
    var kq = encodeURIComponent(q + ' 공인중개사');
    return '<a class="ds-broker" href="https://map.kakao.com/link/search/' + kq + '" target="_blank" rel="noopener" title="이 주소 주변 공인중개사 위치·전화번호 보기">🏢 카카오맵 주변 중개소</a>' +
      '<a class="ds-broker" href="https://map.naver.com/p/search/' + kq + '" target="_blank" rel="noopener" title="네이버지도에서 주변 부동산 보기">🏢 네이버 주변 중개소</a>';
  }

  // 매수(또는 낙찰) 뒤 생길 수 있는 문제를 신호등 3단계로 판정합니다.
  function riskOf() {
    var v = state.vals, t = state.type;
    var checks = ['체납 관리비', '집 비우는 사람(점유자)', '미등기·위반건축물'];
    if (t === 'auction') {
      var assume = v.takeDeposit === 'yes' ? won(v.deposit) : 0;
      if (assume) {
        return { lv: 'red', label: '위험 · 추가 부담 있음',
          line: '떠안아야 할 <b>임차보증금 ' + won2(assume) + '</b>이 있습니다. 낙찰 뒤 내 돈으로 돌려줘야 하니 실투자금에 넣어 계산했습니다.',
          chk: '등기부·매각물건명세서로 선순위 보증금·미소멸 권리가 더 있는지 꼭 대조하세요 (인수는 내 부담).' };
      }
      if (v.senior && won(v.senior) > 0) {
        return { lv: 'amber', label: '주의 · 현장 확인 필요',
          line: '입력하신 <b>선순위 채권·보증금 ' + won2(won(v.senior)) + '</b>이 있습니다. 배당으로 사라지는 권리인지, 내가 떠안는 권리인지 등기부로 구분해야 합니다.',
          chk: '확인 필요: ' + checks.join(' · ') + ' · 등기부 권리' };
      }
      if (!won(v.appraisal) || !won(v.market)) {
        return { lv: 'amber', label: '주의 · 확인 전 단정 불가',
          line: '감정가·시세가 비어 있어 권리·수익을 단정할 수 없습니다. 감정가·최저가·시세를 넣으면 다시 판정합니다.',
          chk: '확인 필요: 등기부 권리 · ' + checks.join(' · ') };
      }
      var item = state.caseHit || null;
      if (item) {
        var note = String(item.riskNote || '');
        if (/재매각/.test(note)) {
          return { lv: 'amber', label: '주의 · 현장 확인 필요',
            line: '<b>재매각</b> 사건입니다 — 떠안을 빚·보증금은 확인되지 않았지만 <b>입찰보증금이 최저가의 20%</b>이고 잔금 일정이 촉박합니다.',
            chk: '확인 필요: 입찰보증금 20%(최저가 기준) · 잔금 일정 · ' + checks.join(' · ') };
        }
        if (/조건변경/.test(note)) {
          return { lv: 'red', label: '위험 · 추가 부담 확인',
            line: 'HUG <b>인수조건변경부</b> 물건입니다 — 공고문 조건이 어긋나면 보증금을 떠안을 수 있습니다.',
            chk: '확인 필요: 공고문의 인수 조건 문구 · ' + checks.join(' · ') };
        }
        if (/공매/.test(note) || item.agency === 'onbid') {
          return { lv: 'amber', label: '주의 · 현장 확인 필요',
            line: '법원 경매가 아닌 <b>온비드 공매</b>입니다 — 인도명령 제도가 없어 점유자가 있으면 별도 명도 소송이 필요합니다.',
            chk: '확인 필요: 공매공고문 인수조건 · ' + checks.join(' · ') };
        }
      }
      return { lv: 'green', label: '리스크 없음 (입력 조건 기준)',
        line: '입력하신 조건에서 <b>떠안을 빚·보증금이 없습니다</b>(인수 0원). 낙찰 뒤 예상되는 권리 문제는 확인되지 않았습니다.',
        chk: '다만 등기부·공매공고문으로 선순위 보증금·미소멸 권리를 마지막으로 대조하고, 현장에서 <b>' + checks.join(' · ') + '</b>을 확인하세요.' };
    }
    if (t === 'buy') {
      return { lv: 'amber', label: '주의 · 등기부·임대차 확인 필요',
        line: '매수 전 <b>등기부(근저당·가압류·보증금)</b>와 <b>임대차계약(보증금 반환)</b>을 직접 확인해야 합니다. 매매가에 그 빚이 포함돼 있는지가 핵심입니다.',
        chk: '확인 필요: ' + checks.join(' · ') + ' · 임대차 보증금 반환 의무' };
    }
    return null;
  }
  function riskHtml() {
    var r = riskOf();
    if (!r) return '';
    var ic = r.lv === 'green' ? '🟢' : (r.lv === 'red' ? '🔴' : '🟡');
    return '<div class="ds-risk ' + r.lv + '">' +
      '<div class="ds-risk-h">' + ic + ' 매수 후 예상 문제점 — ' + esc(r.label) + '<em>' + (r.lv === 'green' ? '안전' : (r.lv === 'red' ? '위험' : '주의')) + '</em></div>' +
      '<div class="ds-risk-l">' + r.line + '</div>' +
      (r.chk ? '<div class="ds-risk-chk">' + r.chk + '</div>' : '') +
      '</div>';
  }

  // 현시세 대비 얼마나 싸게 사는지 · 세금·비용 빼고 얼마 남는지를 한 줄로 보여 줍니다.
  function renderDeal(d) {
    if (!d || !(d.market > 0) || !(d.buy > 0)) return '';
    var gain = Math.round(d.gain);
    var pf = Math.round(d.profit);
    var buyWord = d.kind === 'auction' ? '예상 낙찰가' : '매매가';
    var head = d.kind === 'auction' ? '경매로 사면' : '지금 사면';
    return '<div class="ds-deal">' +
      '<div class="ds-deal-h">💰 한눈에 보는 손익 — ' + head + '</div>' +
      '<div class="ds-deal-r"><span class="ds-deal-k">현시세</span><b class="ds-deal-mk">' + won2(d.market) + '</b>' +
        '<span class="ds-deal-ar">→</span><span class="ds-deal-k">' + buyWord + '</span><b class="ds-deal-by">' + won2(d.buy) + '</b></div>' +
      '<div class="ds-deal-g">' + (gain > 0
        ? '현시세보다 <b>' + won2(gain) + ' 싸게</b> 삽니다'
        : (gain < 0
          ? '현시세보다 <b>' + won2(-gain) + ' 비싸게</b> 삽니다 — 가격을 다시 확인하세요'
          : (d.kind === 'auction'
            ? '시세와 <b>같은 금액</b>입니다 — 낙찰가·감정가를 확인하세요'
            : '시세와 <b>같은 금액</b>입니다 — 주소로 확인한 시세를 그대로 넣었습니다. 매매가·매도가를 고치면 차익이 바로 계산됩니다'))) + '</div>' +
      '<div class="ds-deal-p">세금·비용 다 빼고 <b class="' + (pf >= 0 ? 'pos' : 'neg') + '">' + (pf >= 0 ? '+' : '−') + won2(Math.abs(pf)) + '</b> ' + (pf >= 0 ? '남습니다' : '손해입니다') +
        (d.roi ? '<em>내 돈 대비 ' + (d.roi >= 0 ? '+' : '') + pct(d.roi) + '</em>' : '') + '</div>' +
      '</div>';
  }

  // 의뢰인이 입찰 전에 반드시 확인해야 할 항목 — 직접 체크하며 점검합니다.
  function renderMust() {
    var v = state.vals, t = state.type;
    if (t !== 'auction' && t !== 'buy') return '';
    var items = [];
    if (t === 'auction') {
      var assume = v.takeDeposit === 'yes' ? won(v.deposit) : 0;
      items.push(assume
        ? ['떠안을 보증금 <b class="warn">' + won2(assume) + ' 인수</b> — 내 돈으로 돌려줘야 함', '']
        : ['떠안을 빚·보증금 <b class="ok">없음(인수 0원)</b> — 등기부로 마지막 확인', '']);
      var ap = won(v.appraisal);
      var minP = ap ? ap * Math.pow(1 - n(v.cutRate) / 100, Math.max(0, n(v.fails))) : 0;
      var dRate = n(v.depositRate) || state.depositRate || 10;
      items.push([minP
        ? '입찰보증금 <b>' + won2(Math.round(minP * dRate / 100)) + '</b> (최저가 ' + won2(Math.round(minP)) + '의 ' + dRate + '%' + (dRate === 20 ? ' · 재매각' : '') + ') 준비'
        : '입찰보증금 = 최저입찰가의 <b>' + dRate + '%</b> (재매각은 20%)', '']);
      items.push(['체납 <b>관리비</b>와 집 비우는 사람(<b>점유자</b>) 확인', '']);
    } else {
      items.push(['등기부상 <b>근저당·가압류·보증금</b>이 매매가에 포함됐는지 확인', '']);
      items.push(['취득세·등기비까지 넣은 <b>내 돈(실투자금)</b> 준비', '']);
      items.push(['체납 <b>관리비</b>·<b>임대차(세입자)</b> 확인', '']);
    }
    items.push(['주변 부동산중개소에서 <b>급매 호가</b> 확인' + brokerLinks(v.addr), 'broker']);
    var onN = 0;
    items.forEach(function (it, i) { if (state.must[i]) onN++; });
    var n0 = '<span class="ds-must-n">' + onN + '</span>/' + items.length;
    return '<div class="ds-must' + (onN === items.length ? ' done' : '') + '">' +
      '<div class="ds-must-h">✅ 의뢰인 필수 체크<em>' + n0 + ' 확인</em></div>' +
      items.map(function (it, i) {
        return '<label class="ds-must-l"><input type="checkbox" data-ds-must="' + i + '"' + (state.must[i] ? ' checked' : '') + '><span>' + '①②③④⑤⑥'[i] + ' ' + it[0] + '</span></label>';
      }).join('') +
      '</div>';
  }

  function paint() {
    if (state.type === 'npl') return;
    var box = root.querySelector('#ds-right');
    if (!box) return;
    var r = result();
    var kpiHtml = '<div class="ds-kpis">' + r.kpis.map(function (k) {
      return '<div class="ds-kpi"><div class="ds-kl">' + k[0] + '</div><div class="ds-kv' + (k[3] ? ' ' + k[3] : '') + '">' + k[1] + '</div><div class="ds-ks">' + k[2] + '</div></div>';
    }).join('') + '</div>';
    var dealHtml = renderDeal(r.deal);
    var mustHtml = renderMust();
    var riskHtml0 = riskHtml();
    if (r.nd) {
      // 필수 값이 비어 있으면 숫자를 지어내지 않고 안내만 보여 줍니다.
      box.innerHTML = riskHtml0 + dealHtml + mustHtml + kpiHtml + '<div class="ds-need-box">※ ' + esc(r.nd) + '</div>';
      return;
    }
    box.innerHTML =
      riskHtml0 + dealHtml + mustHtml + kpiHtml +
      '<div class="ds-box"><div class="ds-h">수입</div>' +
      r.income.map(function (x) { return '<div class="ds-row"><span class="ds-lb">' + x[0] + '</span><span class="ds-v">' + fmt(x[1]) + '</span></div>'; }).join('') +
      '<div class="ds-row tot"><span class="ds-lb">수입 합계</span><span class="ds-v">' + fmt(r.income.reduce(function (a, x) { return a + x[1]; }, 0)) + '</span></div></div>' +
      '<div class="ds-box"><div class="ds-h">지출</div>' +
      r.cost.map(function (x) { return '<div class="ds-row"><span class="ds-lb">' + x[0] + '</span><span class="ds-v">' + fmt(x[1]) + '</span></div>'; }).join('') +
      '<div class="ds-row tot"><span class="ds-lb">지출 합계</span><span class="ds-v">' + fmt(r.cost.reduce(function (a, x) { return a + x[1]; }, 0)) + '</span></div></div>' +
      '<div class="ds-box"><div class="ds-h">수익 · 수익성</div>' +
      '<div class="ds-row hl"><span class="ds-lb">순수익 (수입−지출)</span><span class="ds-v' + (r.profitText ? '' : ' red') + '">' + (r.profitText || fmt(r.profit)) + '</span></div>' +
      '<div class="ds-row hl2"><span class="ds-lb">수익률 (투입 대비)</span><span class="ds-v">' + (r.roiText || pct(r.roi)) + '</span></div>' +
      '<div class="ds-row"><span class="ds-lb">연환산 수익률</span><span class="ds-v' + (r.annualText ? '' : ' red') + '">' + (r.annualText || pct(r.annual)) + '</span></div>' +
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
    if (kind === 'reset') { state.vals = defaults(state.type); state.images = {}; state.caseHit = null; state.appraisalAuto = false; state.lookup = null; state.lookupState = ''; state.lookupAddr = ''; state.lastReq = ''; state.lastCommit = ''; state.paste = null; state.roadAddr = ''; render(); return; }
    if (kind === 'recalc') { paint(); return; }
    if (kind === 'nudge-off') { state.nudgeOff = true; render(); return; }
    if (kind === 'nudge-show') { openEarlyBird('free'); return; }
    if (kind === 'registry') { openRegistry(); return; }
    if (kind === 'juso') { openJuso(); return; }
    if (kind === 'paste-clear') { state.paste = null; paintPaste(); return; }
    if (kind === 'copyaddr') {
      var cv = curAddr() || curCase();
      if (!cv) { note('복사할 주소가 없습니다. 주소나 사건번호를 먼저 넣어 주세요.'); return; }
      note(copyText(cv) ? ('복사했습니다: ' + cv) : '복사하지 못했습니다. 주소를 직접 선택해 복사해 주세요.');
      return;
    }
    if (kind === 'lookup') {
      var v = field ? String((state.vals || {})[field] || '').trim() : '';
      if (v) lookupField(field, v);
      else runLookup('', { force: true });
      return;
    }
    if (kind === 'print' || kind === 'save') {
      // 인쇄·PDF·HTML 저장은 정회원(부가) 기능 — 3회까지 무료. 계산 숫자와는 무관합니다.
      if (!TRIAL.can()) { openEarlyBird('print'); return; }
      var pass = TRIAL.use('output:' + state.type + ':' + (state.vals.addr || state.vals.caseNo || ''));
      if (!pass.ok) { openEarlyBird('print'); return; }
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
      if (window.LLANO_AUTH && !window.LLANO_AUTH.gate('5종 정밀 계산(경매·NPL·개발·매수·매도)')) return;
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
      });      if (input) {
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
    attachTopSearch();
  }

  // 페이지가 뜨면 CSS·[🔎 검색] 버튼·권리분석 이어받기를 준비합니다.
  try {
    if (doc && doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { initAll(); setTimeout(attachTopSearch, 600); });
    else setTimeout(function () { initAll(); setTimeout(attachTopSearch, 600); }, 0);
  } catch (e) { /* 무시 */ }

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
    parseRegistry: parseRegistry,
    parsePaste: parsePaste,
    useFacts: useFacts,
    looksRoadLike: looksRoadLike,
    openJuso: openJuso,
    looksComplete: looksComplete,
    trial: TRIAL,
    openEarlyBird: openEarlyBird,
    get state() { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
