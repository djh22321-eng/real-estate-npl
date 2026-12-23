/* ══════════════════════════════════════════════════════════════════════════
   🌤️ 라노 (LLANO) 현지 자동 날씨 배지 — 2026-12-24 · 독립 JS (외부 의존 0)
   · 달결·라노마켓·그룹 본사 공용 사본 — 호스트 언어(DK_I18N / llano:lang) 연동 추가
   ──────────────────────────────────────────────────────────────────────────
   · 상단 헤더에 작은 알약 배지 1개(아이콘 + 기온, 예: ☀️ 3°)를 띄웁니다.
   · 위치 권한 창 0개 — 접속자의 실제 위치는 서버(Cloudflare request.cf 접속 좌표)가
     판정한 뒤 날씨 값만 돌려줍니다. 브라우저 GPS 는 사용자가 팝오버에서
     「📍 정확한 내 동네(GPS)」를 직접 눌렀을 때만 한 번 요청합니다.
   · 서버(Worker /ai/local-weather)는 좌표·도시를 저장하지 않습니다(KV·DB·로그 0건).
     이 파일도 위치를 어디로도 보내지 않고, 사용자가 고른 도시 설정만 이 기기
     localStorage('llano.wx.pref.v1')에 남깁니다.
   · 누르면 팝오버: 현재 도시명·기온·5일 예보 + GPS 버튼 + 도시 직접 바꾸기 + 자동(내 접속지).
   · 화면 언어: LLANO18.lang(27개국) 기준 ko/en/ja/zh/zh-TW + 폴백 영어.

   연결 방법 (라노 앱) — index.html 에 2줄:
     <link rel="stylesheet" href="/ai/local-weather.css?v=20261224">
     <script src="/ai/local-weather.js?v=20261224" defer></script>

   다른 사이트(달결·라노마켓·그룹 본사 등)에 그대로 붙일 때:
     <script src="/local-weather.js?v=20261224" defer
             data-mount="#헤더 .actions" data-insert="start"
             data-api="https://llano-api.djh22321.workers.dev"></script>
     · data-mount 없으면 기본 '.top-actions' (라노 앱 상단 우측 아이콘 묶음)
     · data-insert: start(기본, 맨 앞) | end(맨 뒤)
     · data-auto="off" 로 끄고 window.LLANO_WEATHER.mount({ target: el }) 로 직접 가능
     · 옵션: data-lang="ko|en|ja|zh|zh-TW" · data-gps="off"(GPS 버튼 숨김)
     · 모든 클래스는 lwx- 접두사 · 호스트 CSS·변수에 의존하지 않음
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var W = window, D0 = document;
  if (W.LLANO_WEATHER && W.LLANO_WEATHER.__ready) return;

  var DEF_API = 'https://llano-api.djh22321.workers.dev';
  var PREF_KEY = 'llano.wx.pref.v1';
  var scriptEl = D0.currentScript;

  var CFG = { api: DEF_API, mount: '.top-actions', insert: 'start', auto: true, lang: '', gps: true };
  (function () {
    if (scriptEl && scriptEl.getAttribute) {
      var a = function (n) { return scriptEl.getAttribute(n); };
      if (a('data-api')) CFG.api = a('data-api');
      if (a('data-mount')) CFG.mount = a('data-mount');
      if (a('data-insert')) CFG.insert = a('data-insert');
      if (a('data-lang')) CFG.lang = a('data-lang');
      if (a('data-gps') === 'off') CFG.gps = false;
      if (a('data-auto') === 'off') CFG.auto = false;
    }
    try {
      var u = W.LLANO_WEATHER_CONFIG;
      if (u && typeof u === 'object') for (var k in u) if (u[k] !== undefined) CFG[k] = u[k];
    } catch (e0) { }
  })();

  /* ── 화면 문구 5개 언어 + 폴백 영어 ─────────────────────────────────── */
  var D = {
    ko: {
      cityPh: '도시 직접 바꾸기', search: '찾기', auto: '🔄 자동(내 접속지)', gps: '📍 정확한 내 동네(GPS)',
      today: '오늘', close: '닫기', openT: '날씨 자세히 보기', myLoc: '내 위치', popT: '현지 날씨',
      searching: '도시를 찾는 중…', gpsWait: '위치를 확인하는 중…', loading: '불러오는 중…',
      gpsDenied: '위치 권한이 거부되었습니다. 브라우저에서 허용하거나 아래에 도시를 직접 입력해 주세요.',
      gpsFail: '위치를 가져오지 못했습니다. 도시를 직접 입력해 주세요.',
      notFound: '도시를 찾지 못했습니다. 다른 이름으로 검색해 주세요.',
      fail: '날씨를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
    },
    en: {
      cityPh: 'Change city', search: 'Find', auto: '🔄 Auto (my connection)', gps: '📍 My exact area (GPS)',
      today: 'Today', close: 'Close', openT: 'See weather details', myLoc: 'My location', popT: 'Local weather',
      searching: 'Searching for the city…', gpsWait: 'Checking your location…', loading: 'Loading…',
      gpsDenied: 'Location permission was denied. Allow it in the browser or type a city below.',
      gpsFail: 'Could not get your location. Please type a city below.',
      notFound: 'City not found. Try another name.',
      fail: 'Could not load the weather. Please try again shortly.'
    },
    ja: {
      cityPh: '都市を直接変更', search: '検索', auto: '🔄 自動（接続地）', gps: '📍 正確な現在地(GPS)',
      today: '今日', close: '閉じる', openT: '天気の詳細を見る', myLoc: '現在地', popT: '現地の天気',
      searching: '都市を検索中…', gpsWait: '位置を確認中…', loading: '読み込み中…',
      gpsDenied: '位置情報の許可が拒否されました。ブラウザーで許可するか、下に都市を入力してください。',
      gpsFail: '位置を取得できませんでした。都市を直接入力してください。',
      notFound: '都市が見つかりません。別の名前で検索してください。',
      fail: '天気を読み込めませんでした。しばらくしてからもう一度お試しください。'
    },
    zh: {
      cityPh: '直接更改城市', search: '查找', auto: '🔄 自动（我的连接地）', gps: '📍 我的精确位置(GPS)',
      today: '今天', close: '关闭', openT: '查看天气详情', myLoc: '我的位置', popT: '当地天气',
      searching: '正在查找城市…', gpsWait: '正在确认位置…', loading: '加载中…',
      gpsDenied: '位置权限被拒绝。请在浏览器中允许，或在下方直接输入城市。',
      gpsFail: '无法获取位置。请直接输入城市。',
      notFound: '未找到该城市。请用其他名称搜索。',
      fail: '无法加载天气。请稍后重试。'
    },
    'zh-TW': {
      cityPh: '直接更改城市', search: '尋找', auto: '🔄 自動（我的連線地）', gps: '📍 我的精確位置(GPS)',
      today: '今天', close: '關閉', openT: '查看天氣詳情', myLoc: '我的位置', popT: '當地天氣',
      searching: '正在尋找城市…', gpsWait: '正在確認位置…', loading: '載入中…',
      gpsDenied: '位置權限被拒絕。請在瀏覽器中允許，或在下方直接輸入城市。',
      gpsFail: '無法取得位置。請直接輸入城市。',
      notFound: '找不到該城市。請用其他名稱搜尋。',
      fail: '無法載入天氣。請稍後再試。'
    }
  };

  /* WMO 날씨 코드 라벨(서버 영어 라벨) → 화면 언어 */
  var WX = {
    'Clear sky': { ko: '맑음', ja: '快晴', zh: '晴朗', 'zh-TW': '晴朗' },
    'Mainly clear': { ko: '대체로 맑음', ja: '晴れ', zh: '大部晴朗', 'zh-TW': '大部晴朗' },
    'Partly cloudy': { ko: '구름 조금', ja: '一部曇り', zh: '局部多云', 'zh-TW': '局部多雲' },
    'Overcast': { ko: '흐림', ja: '曇り', zh: '阴', 'zh-TW': '陰' },
    'Fog': { ko: '안개', ja: '霧', zh: '雾', 'zh-TW': '霧' },
    'Drizzle': { ko: '이슬비', ja: '霧雨', zh: '毛毛雨', 'zh-TW': '毛毛雨' },
    'Icy drizzle': { ko: '어는 이슬비', ja: '着氷性の霧雨', zh: '冻毛毛雨', 'zh-TW': '凍毛雨' },
    'Light rain': { ko: '약한 비', ja: '小雨', zh: '小雨', 'zh-TW': '小雨' },
    'Rain': { ko: '비', ja: '雨', zh: '雨', 'zh-TW': '雨' },
    'Heavy rain': { ko: '강한 비', ja: '強い雨', zh: '大雨', 'zh-TW': '大雨' },
    'Icy rain': { ko: '어는 비', ja: '着氷性の雨', zh: '冻雨', 'zh-TW': '凍雨' },
    'Light snow': { ko: '약한 눈', ja: '小雪', zh: '小雪', 'zh-TW': '小雪' },
    'Snow': { ko: '눈', ja: '雪', zh: '雪', 'zh-TW': '雪' },
    'Heavy snow': { ko: '많은 눈', ja: '大雪', zh: '大雪', 'zh-TW': '大雪' },
    'Snow grains': { ko: '싸락눈', ja: '霧雪', zh: '米雪', 'zh-TW': '米雪' },
    'Rain showers': { ko: '소나기', ja: 'にわか雨', zh: '阵雨', 'zh-TW': '陣雨' },
    'Heavy showers': { ko: '강한 소나기', ja: '強いにわか雨', zh: '强阵雨', 'zh-TW': '強陣雨' },
    'Snow showers': { ko: '눈 소나기', ja: 'にわか雪', zh: '阵雪', 'zh-TW': '陣雪' },
    'Heavy snow showers': { ko: '많은 눈 소나기', ja: '強いにわか雪', zh: '强阵雪', 'zh-TW': '強陣雪' },
    'Thunderstorm': { ko: '뇌우', ja: '雷雨', zh: '雷暴', 'zh-TW': '雷暴' },
    'Thunderstorm with hail': { ko: '우박을 동반한 뇌우', ja: '雹を伴う雷雨', zh: '雷暴伴冰雹', 'zh-TW': '雷暴伴冰雹' },
    'Weather': { ko: '날씨', ja: '天気', zh: '天气', 'zh-TW': '天氣' }
  };

  var LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', 'zh-TW': 'zh-TW' };

  function normLang(c) {
    c = String(c == null ? '' : c).trim();
    if (/^ko/i.test(c)) return 'ko';
    if (/^ja/i.test(c)) return 'ja';
    if (/^zh[-_]?(tw|hk|mo)/i.test(c) || /^zh-hant/i.test(c)) return 'zh-TW';
    if (/^zh/i.test(c)) return 'zh';
    if (/^en/i.test(c)) return 'en';
    return '';
  }
  function detectLang() {
    var c = normLang(CFG.lang);
    if (c) return c;
    try { c = normLang(W.LLANO18 && W.LLANO18.lang); if (c) return c; } catch (e1) { }
    try { c = normLang(W.DK_I18N && typeof W.DK_I18N.code === 'function' ? W.DK_I18N.code() : ''); if (c) return c; } catch (e1b) { }
    try { c = normLang(D0.documentElement && D0.documentElement.lang); if (c) return c; } catch (e2) { }
    try { c = normLang(navigator.language || navigator.userLanguage); if (c) return c; } catch (e3) { }
    return 'en';
  }

  function flagOf(cc) {
    cc = String(cc || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return '';
    try { return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65); } catch (e) { return ''; }
  }

  /* 이 기기에만 남기는 도시 설정 (서버 전송·저장 없음) */
  function getPref() {
    try { var j = JSON.parse(localStorage.getItem(PREF_KEY) || 'null'); return (j && typeof j === 'object') ? j : null; } catch (e) { return null; }
  }
  function setPref(p) {
    try { if (p) localStorage.setItem(PREF_KEY, JSON.stringify(p)); else localStorage.removeItem(PREF_KEY); } catch (e) { }
  }

  function fmtTemp(v) {
    var n = Number(v);
    return isFinite(n) && v !== null && v !== '' ? Math.round(n) + '°' : '–';
  }
  function weekdayOf(dateStr, lang) {
    try {
      var p = String(dateStr || '').split('-');
      if (p.length < 3) return '';
      var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      return new Intl.DateTimeFormat(LOCALE[lang] || 'en-US', { weekday: 'short' }).format(dt);
    } catch (e) { return ''; }
  }

  /* ─────────────────────────── 인스턴스 만들기 ─────────────────────────── */
  var live = [];   /* 살아 있는 인스턴스(보통 1개) */

  function mount(opts) {
    opts = opts || {};
    var target = opts.target || null;
    if (!target) {
      var sel = opts.mount || CFG.mount;
      try { target = sel ? D0.querySelector(sel) : null; } catch (e) { target = null; }
    }
    if (!target || !D0.body) return null;
    try { if (target.querySelector && target.querySelector('.lwx[data-mounted]')) return null; } catch (e0) { return null; }

    var apiBase = String(opts.api || CFG.api || DEF_API).replace(/\/+$/, '');
    var useGps = (opts.gps !== false) && (CFG.gps !== false);
    var insert = opts.insert || CFG.insert || 'start';

    var st = { lang: opts.lang ? (normLang(opts.lang) || 'en') : detectLang(), data: null, errKey: '', busy: false, open: false };

    function T(k) { var r = D[st.lang] || D.en; return r[k] || D.en[k] || k; }
    function WXL(en) { var r = WX[en]; return (r && (r[st.lang] || r.en)) || en; }

    /* ------- DOM ------- */
    var root = D0.createElement('div');
    root.className = 'lwx';
    root.setAttribute('data-no-i18n', '');
    root.setAttribute('data-mounted', '1');
    root.setAttribute('data-lwx', '1');

    var btn = D0.createElement('button');
    btn.type = 'button';
    btn.className = 'lwx-badge';
    btn.hidden = true;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    var icEl = D0.createElement('span'); icEl.className = 'lwx-ic'; icEl.setAttribute('aria-hidden', 'true');
    var tvEl = D0.createElement('span'); tvEl.className = 'lwx-t';
    btn.appendChild(icEl); btn.appendChild(tvEl);
    root.appendChild(btn);

    var pop = D0.createElement('div');
    pop.className = 'lwx-pop';
    pop.hidden = true;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('data-no-i18n', '');
    pop.setAttribute('data-lwx', '1');
    /* data-tapopen="off" — 팝오버 안 도시 입력칸은 app.js 「눌렀을 때만 열림」 접힘(twin)을 거치지 않습니다.
       팝오버 자체가 사용자가 배지를 직접 눌러 연 창이고 자동 포커스가 없어 키보드가 저절로 뜨지 않습니다. */
    pop.innerHTML =
      '<div class="lwx-hd"><span class="lwx-city"></span><span class="lwx-flag" aria-hidden="true"></span>' +
      '<button type="button" class="lwx-x"></button></div>' +
      '<div class="lwx-now"><span class="lwx-now-ic" aria-hidden="true"></span>' +
      '<span class="lwx-now-tx"><b class="lwx-now-t"></b><i class="lwx-now-l"></i></span></div>' +
      '<div class="lwx-days"></div>' +
      (useGps ? '<button type="button" class="lwx-gps"></button>' : '') +
      '<form class="lwx-form" autocomplete="off" data-tapopen="off">' +
      '<input class="lwx-in" type="search" enterkeyhint="search" maxlength="80" autocapitalize="off" spellcheck="false">' +
      '<button type="submit" class="lwx-go"></button></form>' +
      '<button type="button" class="lwx-auto"></button>' +
      '<div class="lwx-msg" role="status" aria-live="polite"></div>';

    var elCity = pop.querySelector('.lwx-city');
    var elFlag = pop.querySelector('.lwx-flag');
    var elX = pop.querySelector('.lwx-x');
    var elNowIc = pop.querySelector('.lwx-now-ic');
    var elNowT = pop.querySelector('.lwx-now-t');
    var elNowL = pop.querySelector('.lwx-now-l');
    var elDays = pop.querySelector('.lwx-days');
    var gpsBtn = pop.querySelector('.lwx-gps');
    var form = pop.querySelector('.lwx-form');
    var input = pop.querySelector('.lwx-in');
    var goBtn = pop.querySelector('.lwx-go');
    var autoBtn = pop.querySelector('.lwx-auto');
    var msgEl = pop.querySelector('.lwx-msg');

    /* ------- 그리기 ------- */
    function paintMsg() {
      var txt = st.errKey ? T(st.errKey) : '';
      if (msgEl.textContent !== txt) msgEl.textContent = txt;
    }
    function paintBadge() {
      var d = st.data;
      if (!d) { btn.hidden = true; return; }
      icEl.textContent = d.icon || '🌤️';
      tvEl.textContent = fmtTemp(d.temp);
      var desc = (d.city ? d.city + ', ' : '') + WXL(d.label) + ' ' + fmtTemp(d.temp);
      btn.title = desc + ' — ' + T('openT');
      btn.setAttribute('aria-label', desc + ' — ' + T('openT'));
      btn.hidden = false;
    }
    function paintData() {
      var d = st.data;
      if (!d) return;
      elCity.textContent = d.city || T('myLoc');
      var fl = flagOf(d.country);
      elFlag.textContent = fl;
      elFlag.hidden = !fl;
      elNowIc.textContent = d.icon || '🌤️';
      elNowT.textContent = fmtTemp(d.temp);
      elNowL.textContent = WXL(d.label);
      while (elDays.firstChild) elDays.removeChild(elDays.firstChild);
      var list = Array.isArray(d.daily) ? d.daily : [];
      for (var i = 0; i < list.length && i < 5; i++) {
        var day = list[i] || {};
        var col = D0.createElement('div'); col.className = 'lwx-day';
        var w = D0.createElement('span'); w.className = 'lwx-dw';
        w.textContent = i === 0 ? T('today') : weekdayOf(day.date, st.lang);
        var ic2 = D0.createElement('span'); ic2.className = 'lwx-di'; ic2.setAttribute('aria-hidden', 'true');
        ic2.textContent = day.icon || '';
        ic2.title = WXL(day.label);
        var dt = D0.createElement('span'); dt.className = 'lwx-dt';
        var b = D0.createElement('b'); b.textContent = fmtTemp(day.max);
        var i2 = D0.createElement('i'); i2.textContent = fmtTemp(day.min);
        dt.appendChild(b); dt.appendChild(i2);
        col.appendChild(w); col.appendChild(ic2); col.appendChild(dt);
        elDays.appendChild(col);
      }
      paintBadge();
    }
    function paintLabels() {
      pop.setAttribute('aria-label', T('popT'));
      elX.setAttribute('aria-label', T('close'));
      elX.textContent = '✕';
      if (gpsBtn) gpsBtn.textContent = T('gps');
      input.setAttribute('placeholder', T('cityPh'));
      input.setAttribute('aria-label', T('cityPh'));
      goBtn.textContent = T('search');
      autoBtn.textContent = T('auto');
      paintMsg();
      if (st.data) paintData(); else paintBadge();
    }

    /* ------- 위치(팝오버) 자리 잡기 ------- */
    function place() {
      if (pop.hidden) return;
      var b = btn.getBoundingClientRect();
      var vw = W.innerWidth || D0.documentElement.clientWidth || 390;
      var vh = W.innerHeight || D0.documentElement.clientHeight || 700;
      var w, left;
      if (vw <= 480) { w = Math.min(360, vw - 16); left = Math.round((vw - w) / 2); }
      else {
        w = 336;
        left = Math.round(Math.min(Math.max(8, b.right - w), vw - w - 8));
      }
      var top = Math.round(b.bottom + 8);
      if (top > vh - 240) top = Math.max(8, vh - 330);
      pop.style.width = w + 'px';
      pop.style.left = left + 'px';
      pop.style.top = top + 'px';
      pop.style.maxHeight = Math.max(200, vh - top - 12) + 'px';
    }

    function openPop() {
      if (st.open) return;
      st.open = true;
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      paintLabels();
      place();
    }
    function closePop() {
      if (!st.open) return;
      st.open = false;
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    /* ------- 서버 호출 (날씨 값만 받아 옴 · 브라우저 저장은 도시 설정뿐) ------- */
    var seq = 0;
    function fetchWeather(params, done) {
      var my = ++seq;
      var qs = [];
      for (var k in params) {
        var v = params[k];
        if (v === undefined || v === null || v === '') continue;
        qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
      }
      var url = apiBase + '/ai/local-weather' + (qs.length ? '?' + qs.join('&') : '');
      st.busy = true; btn.classList.add('is-loading');
      var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) { } }, 12000);
      var finish = function (ok, j) {
        clearTimeout(to);
        if (my !== seq) return;
        st.busy = false; btn.classList.remove('is-loading');
        if (ok && j) { st.data = j; st.errKey = ''; paintData(); }
        else {
          st.errKey = (j && j.error === 'CITY_NOT_FOUND') ? 'notFound' : 'fail';
        }
        paintMsg();
        if (done) done(ok, j);
      };
      try {
        fetch(url, { method: 'GET', credentials: 'omit', cache: 'default', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
          .then(function (r) {
            return r.json().catch(function () { return null; }).then(function (j) { return { ok: !!(r && r.ok), j: j }; });
          })
          .then(function (x) { finish(!!(x.ok && x.j && x.j.ok), x.j); })
          .catch(function () { finish(false, null); });
      } catch (e) { finish(false, null); }
    }

    function refresh() {
      var pref = getPref();
      var p = { lang: st.lang };
      /* 저장된 설정(이 기기에만) — 좌표·도시·국가. 없으면 접속지 자동(서버 request.cf). */
      if (pref && pref.lat != null && pref.lon != null && isFinite(pref.lat) && isFinite(pref.lon) && (pref.city || pref.t === 'gps')) {
        p.lat = pref.lat; p.lon = pref.lon;
        if (pref.city) p.city = pref.city;
        if (pref.country) p.cc = pref.country;
      } else if (pref && pref.t === 'city' && pref.city) {
        p.city = pref.city;
      }
      fetchWeather(p);
    }

    /* ------- 사용자가 직접 눌렀을 때만 GPS ------- */
    function onGps() {
      if (!navigator.geolocation) { st.errKey = 'gpsFail'; paintMsg(); return; }
      st.errKey = 'gpsWait'; paintMsg();
      gpsBtn.disabled = true;
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          gpsBtn.disabled = false;
          var la = Math.round(pos.coords.latitude * 100) / 100;
          var lo = Math.round(pos.coords.longitude * 100) / 100;
          st.errKey = ''; paintMsg();
          fetchWeather({ lat: la, lon: lo, lang: st.lang }, function (ok, j) {
            if (ok) setPref({ t: 'gps', lat: (j && j.lat != null) ? j.lat : la, lon: (j && j.lon != null) ? j.lon : lo, city: (j && j.city) || '', country: (j && j.country) || '' });
          });
        }, function (err) {
          gpsBtn.disabled = false;
          st.errKey = (err && err.code === 1) ? 'gpsDenied' : 'gpsFail';
          paintMsg();
        }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
      } catch (e) {
        gpsBtn.disabled = false; st.errKey = 'gpsFail'; paintMsg();
      }
    }

    /* ------- 이벤트 ------- */
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (st.open) closePop(); else openPop();
    });
    elX.addEventListener('click', function (e) { e.preventDefault(); closePop(); btn.focus(); });
    if (gpsBtn) gpsBtn.addEventListener('click', function (e) { e.preventDefault(); onGps(); });
    autoBtn.addEventListener('click', function (e) {
      e.preventDefault();
      setPref(null);
      st.errKey = ''; paintMsg();
      refresh();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nm = String(input.value || '').replace(/\s+/g, ' ').trim();
      if (!nm) { st.errKey = ''; paintMsg(); return; }
      st.errKey = 'searching'; paintMsg();
      goBtn.disabled = true;
      fetchWeather({ city: nm, lang: st.lang }, function (ok, j) {
        goBtn.disabled = false;
        if (ok) {
          setPref({ t: 'city', lat: (j && j.lat != null) ? j.lat : null, lon: (j && j.lon != null) ? j.lon : null, city: (j && j.city) || nm, country: (j && j.country) || '' });
          st.errKey = ''; paintMsg();
          input.value = '';
        }
      });
    });
    var onDocClick = function (e) {
      if (!st.open) return;
      var t = e.target;
      if (pop.contains(t) || root.contains(t)) return;
      closePop();
    };
    var onDocKey = function (e) { if (st.open && (e.key === 'Escape' || e.key === 'Esc')) { closePop(); } };
    var onMove = function () { if (st.open) place(); };
    D0.addEventListener('click', onDocClick, true);
    D0.addEventListener('keydown', onDocKey, true);
    W.addEventListener('resize', onMove);
    W.addEventListener('scroll', onMove, true);

    var offLang = null;
    try {
      if (W.LLANO18 && typeof W.LLANO18.onChange === 'function') {
        W.LLANO18.onChange(function () {
          var nl = detectLang();
          if (nl === st.lang) return;
          st.lang = nl;
          paintLabels();
          refresh();
        });
      }
    } catch (e4) { }
    /* 호스트 언어 전환(달결 dk:lang · 그룹 본사 llano:lang) — 새 언어로 다시 그립니다 */
    try {
      W.addEventListener('dk:lang', function (ev) {
        var c = normLang((ev && ev.detail && ev.detail.lang) || (W.DK_I18N && W.DK_I18N.code ? W.DK_I18N.code() : ''));
        remount(c || 'en');
      });
    } catch (e5a) { }
    try {
      D0.addEventListener('llano:lang', function (ev) {
        var c = normLang((ev && ev.detail && ev.detail.lang) || (D0.documentElement && D0.documentElement.lang));
        remount(c || 'en');
      });
    } catch (e5b) { }

    /* ------- 붙이기 ------- */
    if (insert === 'end') target.appendChild(root); else target.insertBefore(root, target.firstChild);
    D0.body.appendChild(pop);

    var inst = {
      root: root, button: btn, popover: pop,
      open: openPop, close: closePop, refresh: refresh, getLang: function () { return st.lang; },
      destroy: function () {
        try { root.parentNode && root.parentNode.removeChild(root); } catch (e5) { }
        try { pop.parentNode && pop.parentNode.removeChild(pop); } catch (e6) { }
        D0.removeEventListener('click', onDocClick, true);
        D0.removeEventListener('keydown', onDocKey, true);
        W.removeEventListener('resize', onMove);
        W.removeEventListener('scroll', onMove, true);
        var ix = live.indexOf(inst); if (ix >= 0) live.splice(ix, 1);
      }
    };
    live.push(inst);
    paintLabels();
    refresh();
    return inst;
  }

  function remount(langHint) {
    var cur = W.LLANO_WEATHER.instance;
    if (!cur || typeof cur.getLang !== 'function') return;
    if (langHint && cur.getLang() === langHint) return;
    try { cur.destroy(); } catch (e) { }
    var ni = mount({ lang: langHint || detectLang() });
    if (ni) W.LLANO_WEATHER.instance = ni;
  }

  function boot() {
    if (!CFG.auto) return;
    try {
      if (D0.querySelector('.lwx[data-mounted]')) return;
      var inst = mount({});
      if (inst && W.LLANO_WEATHER) W.LLANO_WEATHER.instance = inst;
    } catch (e) { }
  }

  W.LLANO_WEATHER = {
    __ready: true,
    version: '20261224-sites',
    config: CFG,
    mount: function (opts) { var i = mount(opts); if (i) W.LLANO_WEATHER.instance = i; return i; },
    instance: null,
    refresh: function () { if (W.LLANO_WEATHER.instance) W.LLANO_WEATHER.instance.refresh(); }
  };

  if (D0.readyState === 'loading') D0.addEventListener('DOMContentLoaded', boot); else boot();
})();
