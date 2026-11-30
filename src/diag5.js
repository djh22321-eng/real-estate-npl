/* LLANO — 주소·사건번호 1초 원스톱 진단: 5종 유형별 자동계산 양식
   경매 · NPL · 부동산 개발 · 매수 · 매도
   ─────────────────────────────────────────────────────────────
   · 유형 버튼을 누르면 그 유형의 1장 분석표가 표준 예시값으로 바로 만들어집니다.
   · 아직 대법원 경매·국토부 실거래가 API 키가 없으므로 예시값을 채워 두고,
     대법원 경매 / 국토부 실거래가 / 토지이음에서 확인한 숫자로 고치면 1원 단위로 다시 계산합니다.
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
          cost: [['낙찰가', bid], ['취득세 ' + fmt(s.taxRate) + '%', acq], ['등기·이전', reg],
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

  var state = { type: 'auction', vals: {}, images: {}, addr: '', caseNo: '' };
  var root = null;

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
    state.vals = defaults(state.type);
    state.addr = opts.addr || '';
    state.caseNo = opts.caseNo || '';
    if (opts.type !== 'npl') state.images = {};
    applyInputs();
    if (!el.__dsBound) { bind(); el.__dsBound = true; }
    render();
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
      root.innerHTML = '<div class="ds-nplhead">' + portalHtml() + '</div><div id="ds-npl-mount"></div>';
      mountNpl(root.querySelector('#ds-npl-mount'));
      return;
    }
    var def = TYPES[state.type];
    root.innerHTML =
      '<div class="ds-paper" id="ds-paper">' +
      '<div class="ds-title"><span class="ds-badge">' + def.label + '</span>' +
      '<b>' + esc(state.vals.addr || def.label + ' 분석 대상') + '</b>' +
      '<span class="ds-date">작성일 ' + esc(today()) + ' · (단위 원)</span></div>' +
      '<div class="ds-cols">' +
      '<div class="ds-left">' + def.fields.map(groupHtml).join('') +
      '<div class="ds-note-box">' + esc(def.desc) + '</div></div>' +
      '<div class="ds-right" id="ds-right"></div>' +
      '</div>' + mediaHtml() +
      '<div class="ds-foot">LLANO DISCOVERY · 유형별 1장 자동계산 — 입력값 기준 추정치입니다. 실제 권리·시세·세금은 대법원 경매정보·국토부 실거래가·홈택스로 확인하세요.</div>' +
      '</div>' +
      '<div class="ds-actions">' +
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
    if (kind === 'reset') { state.vals = defaults(state.type); state.images = {}; render(); return; }
    if (kind === 'recalc') { paint(); return; }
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

  global.DIAG5 = { TYPES: TYPES, mount: mount, render: render, staticHtml: staticHtml, get state() { return state; } };
})(typeof window !== 'undefined' ? window : globalThis);
