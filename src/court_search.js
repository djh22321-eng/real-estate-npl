/* ============================================================================
   LLANO — 전국 법원경매 실시간 조회 + NPL 5대 회사 물건 조회 (2026-12-01)
   ----------------------------------------------------------------------------
   · 경매마당 API(법원경매정보)를 llano-api Worker(/madangs/list)로 중계해
     시·도 · 법원 · 사건번호 · 주소 키워드로 전국 진행 물건을 바로 찾습니다.
   · 결과 카드마다 [📑 권리분석] [📊 경매·배당] 으로 분석기(analyzer.html)에
     주소·사건번호를 넘겨 그 화면이 바로 열리게 합니다(회원 잠금은 분석기가 판단).
   · NPL 5대 회사(유암코·우리금융F&I·하나F&I·대신F&I·키움F&I)의 '물건 조회' 직통
     페이지를 그대로 엽니다. 공개 목록이 없거나 접속이 막힌 곳은 그 사실을 표시합니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var API = (function () {
    try {
      var v = (global.LLANO_API_BASE || (global.localStorage && localStorage.getItem('llanoApiBase')) || '').toString().trim();
      return (v || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, '');
    } catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  })();

  var SIDO = [
    ['', '전국'], ['11', '서울'], ['26', '부산'], ['27', '대구'], ['28', '인천'], ['30', '대전'],
    ['31', '울산'], ['36', '세종'], ['41', '경기'], ['51', '강원'], ['43', '충북'], ['44', '충남'],
    ['52', '전북'], ['12', '광주·전남'], ['47', '경북'], ['48', '경남'], ['50', '제주']
  ];

  /* 2026-12-01 확인: 대표 5개 회사의 '물건 조회' 페이지.
     verified=false 는 이 환경에서 사이트가 자동·해외 접속을 막아 화면 확인만 못한 경우입니다. */
  var NPL5 = [
    {
      key: 'uamco', name: '유암코', full: '연합자산관리', tone: 'blue', mark: '유',
      url: 'https://www.uamco.co.kr/',
      where: '매각자산정보 → 담보부채권',
      note: '사이트가 자동·해외 접속을 차단합니다. 휴대폰에서는 정상 조회됩니다.',
      verified: false
    },
    {
      key: 'woori', name: '우리금융F&I', full: '우리금융에프엔아이', tone: 'sky', mark: '우',
      url: 'https://woorifni.co.kr/sub/thing/list.html',
      where: 'NPL 담보물건 · 추천물건',
      note: '물건종류·면적·지역으로 담보물건을 바로 검색합니다.',
      verified: true
    },
    {
      key: 'hana', name: '하나F&I', full: '하나에프엔아이', tone: 'green', mark: '하',
      url: 'http://www.hanafni.com/html/npl/2npl.jsp',
      where: '경매물건 검색(HNIS)',
      note: '경매 진행·예정 담보부동산을 지역·용도·감정가로 검색합니다. (HTTP 전용: 차단 시 주소 복사 후 크롬에서 여세요)',
      verified: true
    },
    {
      key: 'daishin', name: '대신F&I', full: '대신에프엔아이', tone: 'violet', mark: '대',
      url: 'https://fg.daishin.com/group/group/child/child_info2.html',
      where: '계열사 안내(공개 물건목록 없음)',
      note: '공개 매각물건 목록이 없습니다. 담당자 문의 또는 아래 경매마당·온비드에서 담보물건을 확인하세요.',
      verified: false
    },
    {
      key: 'kiwoom', name: '키움F&I', full: '키움에프엔아이', tone: 'rose', mark: '키',
      url: 'https://www.kiwoomfni.com/',
      where: '홈 → 보유자산정보 → 경매물건',
      note: '홈 첫 화면의 「경매물건」 미리보기에서 들어가면 사건번호·법원·감정가·최저가·기일까지 표로 조회됩니다(경매물건 주소는 직접 열면 404라 홈으로 연결).',
      verified: true
    }
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function money(v) {
    var x = Math.round(Number(v) || 0);
    if (!x) return '—';
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    return eok ? eok + '억' : man.toLocaleString('ko-KR') + '만';
  }
  function isPast(v) {
    var s = String(v || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var n = new Date();
    var today = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    return s < today;
  }
  function dday(v) {
    var s = String(v || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s || '—';
    var t = new Date(s + 'T00:00:00+09:00').getTime();
    var now = new Date();
    var today = new Date(now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') + 'T00:00:00+09:00').getTime();
    var diff = Math.round((t - today) / 86400000);
    return s.slice(5).replace('-', '.') + (diff === 0 ? ' (오늘)' : diff > 0 ? ' (D-' + diff + ')' : '');
  }
  function analyzerLink(it, view) {
    var q = 'addr=' + encodeURIComponent(it.addr || '') + '&case=' + encodeURIComponent(it.caseNo || '');
    if (view === 'rights') return 'analyzer.html?' + q + '&view=rights#rights';
    return 'analyzer.html?' + q + '&view=auction#auction';
  }

  /* ─────────────────────────── 법원경매 실시간 패널 ─────────────────────────── */
  function markup() {
    return '' +
      '<form class="cf-form" id="cfForm" autocomplete="off">' +
        '<label class="cf-f"><span>시·도</span><select id="cfSido">' +
          SIDO.map(function (s) { return '<option value="' + s[0] + '">' + esc(s[1]) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="cf-f"><span>법원</span><select id="cfCourt"><option value="">전체 법원</option></select></label>' +
        '<label class="cf-f cf-q"><span>사건번호 · 주소 · 단지/동 이름</span>' +
          '<input id="cfQ" type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" /></label>' +
        '<button class="cf-go" type="submit">⚖️ 전국 경매 조회</button>' +
      '</form>' +
      '<div class="cf-chips" id="cfChips">' +
        '<button type="button" data-cfq="2025타경838">2025타경838</button>' +
        '<button type="button" data-cfq="2026타경344">2026타경344</button>' +
        '<button type="button" data-cfq="서울 강남구 아파트">서울 강남구 아파트</button>' +
        '<button type="button" data-cfq="인천 부평구">인천 부평구</button>' +
      '</div>' +
      '<div class="cf-status" id="cfStatus">법원경매정보(경매마당) 실시간 · 매각기일이 오늘 이후인 진행 물건</div>' +
      '<div class="cf-list" id="cfList"></div>' +
      '<div class="cf-more" id="cfMore"></div>';
  }

  function fillCourts(courts) {
    var sel = $('#cfCourt');
    if (!sel || sel.dataset.filled) return;
    sel.dataset.filled = '1';
    sel.innerHTML = '<option value="">전체 법원</option>' + courts.map(function (c) {
      return '<option value="' + esc(c.code) + '">' + esc(c.name) + '</option>';
    }).join('');
  }

  function loadCodes() {
    fetch(API + '/madangs/codes', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok && j.courts) fillCourts(j.courts); })
      .catch(function () { /* 법원 목록이 없어도 검색은 됩니다 */ });
  }

  function card(it) {
    var ratio = it.ratio ? ' <i>' + it.ratio + '%</i>' : '';
    return '<article class="cf-card">' +
      '<div class="cf-ch">' +
        '<span class="cf-use">' + esc(it.use || '물건') + '</span>' +
        '<b class="cf-case">' + esc(it.caseNo || '') + '</b>' +
        '<span class="cf-court">' + esc(it.court || '') + '</span>' +
        (it.fails > 0 ? '<span class="cf-fails">' + it.fails + '회 유찰</span>' : '<span class="cf-new">신건</span>') +
        (isPast(it.bidDate) ? '<span class="cf-past">기일 지남</span>' : '') +
      '</div>' +
      '<div class="cf-addr">' + esc(it.addr || '') + '</div>' +
      '<div class="cf-money">' +
        '<div><span>감정가</span><b>' + money(it.appraisal) + '</b></div>' +
        '<em>→</em>' +
        '<div><span>최저가</span><b class="low">' + money(it.low) + ratio + '</b></div>' +
        '<div><span>매각기일</span><b>' + (it.bidDate ? esc(dday(it.bidDate)) : '기일 미정') + '</b></div>' +
      '</div>' +
      '<div class="cf-acts">' +
        '<a class="cf-a r" href="' + analyzerLink(it, 'rights') + '" data-gate="권리분석">📑 권리분석</a>' +
        '<a class="cf-a a" href="' + analyzerLink(it, 'auction') + '" data-gate="경매·배당">📊 경매·배당</a>' +
      '</div>' +
    '</article>';
  }

  function renderList(j, append) {
    var list = $('#cfList');
    if (!list) return;
    if (!j || j.ok !== true) {
      list.innerHTML = '<div class="cf-empty">' + esc((j && (j.error || j.reason)) || '조회 결과가 없습니다.') +
        '<span>경매마당은 진행 중(매각기일이 오늘 이후)인 물건만 보여 줍니다. 기일이 지난 사건은 법원경매정보에서 확인하세요.</span></div>';
      var more0 = $('#cfMore'); if (more0) more0.innerHTML = '';
      return;
    }
    var items = (j.items || []).slice();
    // 기일이 남은 물건을 먼저, 지난 기일은 뒤로 — 사건번호가 여러 법원에 있을 때 헷갈리지 않게.
    function rank(x) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(x.bidDate || ''))) return 1;   // 기일 미정
      return isPast(x.bidDate) ? 2 : 0;                                       // 진행 → 미정 → 지난 기일
    }
    items.sort(function (a, b) { return rank(a) - rank(b) || String(a.bidDate || '9999').localeCompare(String(b.bidDate || '9999')); });
    var html = items.map(card).join('');
    if (append) list.insertAdjacentHTML('beforeend', html);
    else list.innerHTML = html;
    if (!items.length) {
      list.innerHTML = '<div class="cf-empty">조건에 맞는 진행 물건이 없습니다.<span>지역을 넓히거나 사건번호·지번으로 다시 찾아보세요.</span></div>';
    }
    var more = $('#cfMore');
    if (more) {
      var canMore = j.mode !== 'case' && items.length >= (j.items.length) && j.partial && j.total > j.scanned;
      more.innerHTML = canMore
        ? '<button type="button" id="cfMoreBtn">법원경매정보에서 더 보기 →</button>'
        : '';
      if (canMore) {
        var b = $('#cfMoreBtn');
        if (b) b.onclick = function () { global.open('https://www.courtauction.go.kr/', '_blank', 'noopener'); };
      }
    }
  }

  var state = { page: 1, busy: false, q: '' };

  function search(opts) {
    opts = opts || {};
    if (state.busy) return;
    var qInp = $('#cfQ');
    var typed = qInp ? qInp.value.trim() : '';
    if (typed) state.q = typed;
    var q = state.q || '';
    if (qInp && qInp.value) qInp.value = '';   /* 2026-12-29 — 조회 후 입력칸 비움(검색어는 state.q에 유지) */
    var sido = $('#cfSido') ? $('#cfSido').value : '';
    var court = $('#cfCourt') ? $('#cfCourt').value : '';
    var st = $('#cfStatus');
    state.busy = true;
    if (st) st.innerHTML = '<b class="cf-busy">⚖️ 전국 법원경매 목록을 불러오는 중입니다…</b>';
    var url = API + '/madangs/list?' + [
      'q=' + encodeURIComponent(q),
      'sido=' + encodeURIComponent(sido),
      'court=' + encodeURIComponent(court),
      'rows=20'
    ].join('&');
    fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        state.busy = false;
        renderList(j);
        if (st) {
          if (j && j.ok) {
            var bits = ['⚖️ <b>' + (j.mode === 'case' ? '사건번호 일치 ' + (j.total || 0) + '건' : '검색 ' + (j.total || 0) + '건 중 ' + (j.items || []).length + '건 표시') + '</b>'];
            if (j.notes && j.notes.length) bits.push(esc(j.notes.join(' · ')));
            if (j.partial) bits.push('최근 기일순 ' + j.scanned + '건을 살펴 찾은 결과입니다');
            bits.push('<span class="cf-src">출처: 경매마당 API · 대법원 법원경매정보</span>');
            st.innerHTML = bits.join(' · ');
          } else {
            st.innerHTML = '<b class="cf-err">' + esc((j && (j.error || j.reason)) || '조회에 실패했습니다.') + '</b>';
          }
        }
      })
      .catch(function (e) {
        state.busy = false;
        renderList(null);
        if (st) st.innerHTML = '<b class="cf-err">조회 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.</b> (' + esc(e && e.message || 'network') + ')';
      });
  }

  function mountCourt(host) {
    if (!host || host.dataset.mounted) return;
    host.dataset.mounted = '1';
    host.innerHTML = markup();
    loadCodes();
    var form = $('#cfForm');
    if (form) form.onsubmit = function (e) { e.preventDefault(); search(); };
    var qInp0 = $('#cfQ');
    if (qInp0) qInp0.addEventListener('input', function () { if (!qInp0.value.trim()) state.q = ''; });
    Array.prototype.forEach.call(host.querySelectorAll('[data-cfq]'), function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-cfq');
        var inp = $('#cfQ');
        if (inp) inp.value = v;
        search();
      };
    });
    var sido = $('#cfSido');
    if (sido) sido.onchange = function () { search(); };
    var court = $('#cfCourt');
    if (court) court.onchange = function () { search(); };
  }

  /* ─────────────────────────── NPL 5대 회사 패널 ─────────────────────────── */
  function nplMarkup() {
    return '<div class="npl5-grid">' + NPL5.map(function (c) {
      var shortUrl = String(c.url || '').replace(/^https?:\/\//, '');
      return '<div class="npl5-card ' + c.tone + '" data-npl-url="' + esc(c.url) + '">' +
        '<span class="npl5-mark">' + esc(c.mark) + '</span>' +
        '<div class="npl5-body">' +
          '<b>' + esc(c.name) + '</b>' +
          '<span class="npl5-full">' + esc(c.full) + '</span>' +
          '<p>' + esc(c.where) + '</p>' +
          '<span class="npl5-note">' + esc(c.note || '') + '</span>' +
          '<span class="npl5-url">' + esc(shortUrl) + '</span>' +
        '</div>' +
        '<div class="npl5-acts">' +
          '<a class="npl5-go" href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">물건 조회 →</a>' +
          '<button type="button" class="npl5-copy" data-copy-url="' + esc(c.url) + '">주소 복사</button>' +
        '</div>' +
        (c.verified ? '' : '<span class="npl5-badge">접속 제한</span>') +
      '</div>';
    }).join('') + '</div>' +
    '<p class="npl5-foot">※ 각 회사가 공개한 담보물건 목록으로 바로 이동합니다. 앱 내 미리보기에서 새 창이 막히면 <b>[주소 복사]</b>를 눌러 크롬·사파리에 붙여 넣어 여세요. ' +
      '감정가·채권최고액·진행 기일은 회사 목록과 법원 공고를 함께 확인하세요.</p>';
  }

  function mountNpl5(host) {
    if (!host) return;
    host.innerHTML = nplMarkup();
    Array.prototype.forEach.call(host.querySelectorAll('a.npl5-go'), function (a) {
      a.addEventListener('click', function (e) {
        var u = a.getAttribute('href');
        if (!u) return;
        try {
          var w = global.open(u, '_blank', 'noopener');
          if (w) { e.preventDefault(); return; }
        } catch (err) { /* 폴백 */ }
        // 팝업/새창이 차단된 앱 내 브라우저에서는 현재 창에서 바로 이동
        e.preventDefault();
        global.location.href = u;
      });
    });
    Array.prototype.forEach.call(host.querySelectorAll('button.npl5-copy'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var u = b.getAttribute('data-copy-url') || '';
        var done = function () {
          var old = b.textContent;
          b.textContent = '복사됨 ✓';
          setTimeout(function () { b.textContent = old; }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(u).then(done).catch(function () { prompt('아래 주소를 복사하세요', u); });
        } else {
          prompt('아래 주소를 복사하세요', u);
        }
      });
    });
  }

  global.CourtSearch = { mount: mountCourt, mountNpl5: mountNpl5, NPL5: NPL5, search: search };
})(typeof window !== 'undefined' ? window : globalThis);
