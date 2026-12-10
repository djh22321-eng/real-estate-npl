/* ============================================================================
   LLANO — 권리분석 리포트 안의 '콤팩트 3D 위성 줌인' (2026-12-10)
   ----------------------------------------------------------------------------
   · MapLibre GL JS + Esri World Imagery(실사 위성) — API 키·결제 없이 동작
   · 리포트를 열면 시·도 상공(약 1,000km)에서 해당 지번으로 부드럽게 내려오는
     flyTo 줌인 + 지번 핀(펄스) + 「다시 줌인」·「2D/3D」 버튼
   · WebGL·CDN·좌표 확인이 막히면 조용히 '정지 위성사진(Esri)'으로 대체
   · 인쇄(A4)에는 WebGL 캔버스 대신 정지 위성사진이 들어갑니다
   · 쓰는 곳: src/llano_report.js 의 🗺️ 위치 및 연속지적도 섹션(mapSection)
   ========================================================================== */
(function (global) {
  'use strict';
  if (!global || global.LLANO_SAT) return;

  var CSS_ID = 'llano-sat-css';
  var LIB_ID = 'llano-sat-lib';
  var LIBS = ['https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js',
              'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js'];
  var CSSS = ['https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css',
              'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css'];
  var ESRI_SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  var ESRI_LBL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

  var START = { zoom: 6.4, pitch: 0, bearing: 0 };   /* 시·도 상공에서 시작 */
  var LAND = { zoom: 16.6, pitch: 52, bearing: -18 }; /* 지번 내려다보기 */
  var MAXLIVE = 2;      /* 한 화면에 3D 지도를 2개까지만 (그 이상은 정지 위성사진) */
  var SEQ = 0;

  var ST = { lib: 0, waiters: [], live: 0, geo: {}, geoPend: {} };
  var HAS = { webgl: null };

  /* ───────────── 스타일 ───────────── */
  var CSS = [
    '.lsat{position:relative;margin:10px 0 12px;border:1px solid #D6E7DA;border-radius:12px;background:#fff;overflow:hidden;box-shadow:0 2px 10px rgba(6,95,70,.06)}',
    '.lsat-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 11px;background:linear-gradient(180deg,#F0FDF4,#FFFFFF);border-bottom:1px solid #DCEFE1}',
    '.lsat-hd b{font-size:13.5px;font-weight:900;color:#14532D;letter-spacing:-.01em;white-space:nowrap}',
    '.lsat-hd .lsat-sub{font-size:11.5px;font-weight:800;color:#4B7A5F;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 120px}',
    '.lsat-btns{display:flex;gap:5px;flex:0 0 auto;margin-left:auto}',
    '.lsat-btn{border:1.5px solid #86EFAC;background:#fff;color:#065F46;font-family:inherit;font-size:11.8px;font-weight:900;line-height:1;padding:6px 9px;border-radius:999px;cursor:pointer;white-space:nowrap}',
    '.lsat-btn:hover{background:#DCFCE7;border-color:#059669}',
    '.lsat-btn:focus-visible{outline:2px solid #059669;outline-offset:2px}',
    '.lsat-stage{position:relative;height:320px;background:linear-gradient(180deg,#0B1B2A,#123A2A)}',
    /* MapLibre가 붙는 .maplibregl-map(position:relative)보다 우선하도록 두 단계 선택자 */
    '.lsat .lsat-map{position:absolute!important;inset:0!important;width:auto!important;height:auto!important}',
    '.lsat-map canvas{outline:none}',
    '.lsat-map .maplibregl-ctrl-attrib,.lsat-map .maplibregl-ctrl-bottom-right,.lsat-map .maplibregl-ctrl-bottom-left{display:none!important}',
    '.lsat-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;background:rgba(8,25,20,.72);color:#E7FFF4;font-size:12.5px;font-weight:800;letter-spacing:-.01em;text-align:center;padding:12px;transition:opacity .3s;z-index:3}',
    '.lsat-load .sp{width:22px;height:22px;border:2.5px solid rgba(255,255,255,.28);border-top-color:#6EE7B7;border-radius:50%;animation:lsatSpin .9s linear infinite}',
    '@keyframes lsatSpin{to{transform:rotate(360deg)}}',
    '.lsat-load.off{opacity:0;visibility:hidden;pointer-events:none}',
    '.lsat-badge{position:absolute;left:9px;bottom:9px;z-index:2;display:inline-flex;align-items:center;gap:5px;background:rgba(6,30,22,.72);color:#D1FAE5;border:1px solid rgba(110,231,183,.45);border-radius:999px;padding:3px 8px;font-size:10.6px;font-weight:900;letter-spacing:.01em;backdrop-filter:blur(2px)}',
    '.lsat-src{position:absolute;right:8px;bottom:8px;z-index:2;font-size:9.6px;font-weight:800;color:#ECFDF5;background:rgba(6,30,22,.55);border-radius:6px;padding:2px 6px}',
    /* 지번 핀 */
    '.lsat-pin{position:relative;width:26px;height:26px;pointer-events:none}',
    '.lsat-pin .dot{position:absolute;left:50%;top:50%;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#DC2626;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.45)}',
    '.lsat-pin .ring{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:2px solid rgba(220,38,38,.85);animation:lsatPulse 1.8s ease-out infinite}',
    '.lsat-pin .ring.r2{animation-delay:.9s}',
    '@keyframes lsatPulse{0%{transform:scale(.5);opacity:.9}100%{transform:scale(2.6);opacity:0}}',
    '.lsat-pin .tag{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);background:#065F46;color:#fff;font-size:10.5px;font-weight:900;padding:2px 7px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3)}',
    /* 인쇄·대체 정지 위성사진 */
    '.lsat-photo{display:none;position:relative}',
    '.lsat-photo img{display:block;width:100%;height:auto;background:#0B1B2A}',
    '.lsat-note{padding:10px 12px;font-size:12px;font-weight:700;color:#3D5643;line-height:1.6;background:#F8FBF8;border-top:1px solid #E6F0E9}',
    '.lsat-note b{color:#14532D}',
    '.lsat-fail .lsat-stage{display:none}',
    '.lsat-fail .lsat-photo{display:block}',
    '@media(max-width:640px){',
    '.lsat{margin:9px 0 11px;border-radius:10px}',
    '.lsat-stage{height:236px}',
    '.lsat-hd{padding:7px 9px;gap:6px}',
    '.lsat-hd b{font-size:12.5px}',
    '.lsat-hd .lsat-sub{font-size:11px;flex:1 1 100%;order:3}',
    '.lsat-btn{font-size:11.2px;padding:5px 8px}',
    '.lsat-note{font-size:11.4px;padding:8px 10px}',
    '}',
    '@media print{',
    '.lsat{border:1px solid #CFE2D5;border-radius:0;box-shadow:none;margin:8px 0;break-inside:avoid;page-break-inside:avoid}',
    '.lsat-hd{padding:5px 8px;background:#F1F7F2}',
    '.lsat-hd b{font-size:10.4px}',
    '.lsat-hd .lsat-sub{font-size:9px}',
    '.lsat-btns{display:none!important}',
    '.lsat-stage{display:none!important}',
    '.lsat-photo{display:block!important}',
    '.lsat-photo img{max-height:88mm;object-fit:cover;width:100%}',
    '.lsat-note{font-size:8.6px;padding:5px 7px;line-height:1.45;background:#fff}',
    '}'
  ].join('\n');

  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ───────────── MapLibre 불러오기 (unpkg → jsdelivr) ───────────── */
  function lib(i) {
    i = i || 0;
    return new Promise(function (res, rej) {
      if (global.maplibregl) { ST.lib = 2; return res(global.maplibregl); }
      if (i >= LIBS.length) { ST.lib = 3; return rej(new Error('maplibre load failed')); }
      try {
        var id = 'llano-sat-csslib';
        if (!document.getElementById(id)) {
          var lk = document.createElement('link');
          lk.id = id; lk.rel = 'stylesheet'; lk.href = CSSS[i]; lk.crossOrigin = 'anonymous';
          document.head.appendChild(lk);
        }
      } catch (eC) { }
      var prev = document.getElementById(LIB_ID);
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
      var s = document.createElement('script');
      s.id = LIB_ID; s.src = LIBS[i]; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = function () {
        if (global.maplibregl) { ST.lib = 2; res(global.maplibregl); }
        else lib(i + 1).then(res, rej);
      };
      s.onerror = function () { try { s.remove(); } catch (e) { } lib(i + 1).then(res, rej); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function needLib() {
    if (global.maplibregl) { ST.lib = 2; return Promise.resolve(global.maplibregl); }
    if (ST.lib === 1) return new Promise(function (res, rej) { ST.waiters.push([res, rej]); });
    ST.lib = 1;
    return lib(0).then(function (ml) {
      var w = ST.waiters; ST.waiters = [];
      w.forEach(function (x) { try { x[0](ml); } catch (e) { } });
      return ml;
    }, function (e) {
      ST.lib = 3;
      var w = ST.waiters; ST.waiters = [];
      w.forEach(function (x) { try { x[1](e); } catch (e2) { } });
      throw e;
    });
  }

  /* ───────────── 도구 ───────────── */
  function webglOk() {
    if (HAS.webgl !== null) return HAS.webgl;
    try {
      var c = document.createElement('canvas');
      HAS.webgl = !!(global.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { HAS.webgl = false; }
    return HAS.webgl;
  }
  function reduceMotion() {
    try { return global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function staticUrl(lat, lng, z) {
    lat = Number(lat); lng = Number(lng);
    if (!isFinite(lat) || !isFinite(lng)) return '';
    var span = 360 / Math.pow(2, z || 16) * 3.2;
    var hw = span / 2, hh = span * 0.30;
    var bbox = [lng - hw, lat - hh, lng + hw, lat + hh].map(function (v) { return Number(v).toFixed(6); }).join(',');
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export' +
      '?bbox=' + bbox + '&bboxSR=4326&imageSR=4326&size=1000,600&format=jpg&f=image';
  }
  function cleanAddr(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  /* ───────────── 주소 → 좌표 ─────────────
     브이월드(지번 정확) → llano-api /geo 정규화 → Esri 월드 지오코더 → OSM(Photon) */
  function apiBase() {
    try {
      if (global.LLANO_API) return String(global.LLANO_API).replace(/\/+$/, '');
    } catch (e) { }
    return 'https://llano-api.djh22321.workers.dev';
  }
  function getJson(url, ms) {
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res(null); } }, ms || 5000);
      try {
        global.fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store' }).then(function (r) {
          return r.ok ? r.json() : null;
        }).then(function (d) { if (!done) { done = true; clearTimeout(t); res(d); } })
          .catch(function () { if (!done) { done = true; clearTimeout(t); res(null); } });
      } catch (e) { if (!done) { done = true; clearTimeout(t); res(null); } }
    });
  }
  function vworldPt(addr) {
    var u = 'https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=epsg:4326' +
      '&type=parcel&format=json&key=70E690C8-5C2E-49CD-8ED2-1C2624C156B6&domain=llano.co.kr&address=' + encodeURIComponent(addr);
    return getJson(u, 4500).then(function (d) {
      var r = d && d.response;
      var p = r && r.status === 'OK' && r.result && r.result.point;
      return (p && isFinite(+p.x) && isFinite(+p.y)) ? { lat: +p.y, lng: +p.x, src: '브이월드' } : null;
    });
  }
  function esriPt(q) {
    var u = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates' +
      '?f=json&maxLocations=3&SingleLine=' + encodeURIComponent(q);
    return getJson(u, 5500).then(function (d) {
      var c = d && d.candidates && d.candidates[0];
      if (!c || !c.location) return null;
      return { lat: +c.location.y, lng: +c.location.x, score: +c.score || 0, src: 'Esri', label: c.address || q };
    });
  }
  function photonPt(q) {
    var u = 'https://photon.komoot.io/api/?limit=6&lat=36.5&lon=127.9&q=' + encodeURIComponent(q);
    return getJson(u, 5500).then(function (d) {
      var fs = (d && d.features) || [];
      for (var i = 0; i < fs.length; i++) {
        var f = fs[i] || {}, p = f.properties || {}, c = (f.geometry && f.geometry.coordinates) || [];
        if (!c.length) continue;
        if (p.countrycode && p.countrycode !== 'KR') continue;
        return { lat: +c[1], lng: +c[0], score: 70, src: 'OSM' };
      }
      return null;
    });
  }
  /* 행안부 지번 분해(법정동 코드)로 만든 정규화 주소 — Esri 지오코딩 정확도를 올립니다 */
  function normAddr(addr) {
    return getJson(apiBase() + '/geo?addr=' + encodeURIComponent(addr), 6000).then(function (g) {
      if (!g || !g.ok || !g.hasJibun) return '';
      return cleanAddr([(g.sido && g.sido.name) || '', (g.sigungu && g.sigungu.name) || '', g.dong || '', g.jibun || ''].join(' '));
    });
  }
  function resolve(addr) {
    var key = cleanAddr(addr);
    if (!key) return Promise.resolve(null);
    if (ST.geo[key]) return Promise.resolve(ST.geo[key]);
    if (ST.geoPend[key]) return ST.geoPend[key];
    var cands = [key];
    var noFloor = key.replace(/제?\s*\d+\s*층/g, '').replace(/제?\s*\d+\s*호/g, '').replace(/\s+/g, ' ').trim();
    if (noFloor && noFloor !== key) cands.push(noFloor);

    var p = vworldPt(key).then(function (vw) {
      if (vw) return vw;
      return normAddr(key).then(function (nm) {
        var list = nm ? [nm].concat(cands) : cands;
        var best = null;
        var step = function (i) {
          if (i >= list.length) return Promise.resolve(best);
          return esriPt(list[i]).then(function (r) {
            if (r && (!best || r.score > best.score)) best = r;
            if (best && best.score >= 96) return best;
            return step(i + 1);
          });
        };
        return step(0).then(function (b) {
          if (b && b.score >= 78) return b;
          return photonPt(key).then(function (ph) {
            if (b && b.score >= 60) return b;
            if (ph) return ph;
            return getJson(apiBase() + '/point?addr=' + encodeURIComponent(key), 6000).then(function (pt) {
              return (pt && pt.ok && pt.lat) ? { lat: +pt.lat, lng: +pt.lng, src: 'OSM' } : (b || null);
            });
          });
        });
      });
    }).catch(function () { return null; });

    ST.geoPend[key] = p.then(function (r) {
      delete ST.geoPend[key];
      if (r && isFinite(r.lat) && isFinite(r.lng)) ST.geo[key] = r;
      return r;
    }, function () { delete ST.geoPend[key]; return null; });
    return ST.geoPend[key];
  }

  /* ───────────── 지도 스타일 ───────────── */
  function style() {
    return {
      version: 8,
      sources: {
        sat: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar Geographics',
               tiles: [ESRI_SAT] },
        lbl: { type: 'raster', tileSize: 256, maxzoom: 13, tiles: [ESRI_LBL] }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#0B1B2A' } },
        { id: 'sat', type: 'raster', source: 'sat',
          paint: { 'raster-fade-duration': 120, 'raster-brightness-max': 0.96, 'raster-contrast': 0.04 } },
        { id: 'lbl', type: 'raster', source: 'lbl', minzoom: 9, maxzoom: 13, layout: { visibility: 'none' },
          paint: { 'raster-opacity': 0.8 } }
      ]
    };
  }

  function altText(map, host) {
    try {
      var z = map.getZoom(), lat = map.getCenter().lat || 36;
      var res = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, z);
      var h = (host && host.clientHeight) || 300;
      var a = res * h * 1.5;
      return a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + ' km' : Math.round(a) + ' m';
    } catch (e) { return '—'; }
  }

  function hideLoad(box) {
    var l = box.querySelector('.lsat-load');
    if (l) l.classList.add('off');
  }

  /* 정지 위성사진으로 대체 (WebGL 불가·CDN 차단·좌표만 있는 경우 공통) */
  function fallback(box, msg, lat, lng) {
    box.classList.add('lsat-fail');
    hideLoad(box);
    var img = box.querySelector('.lsat-photo img');
    if (img && lat != null && lng != null) {
      img.src = staticUrl(lat, lng, 16);
      img.setAttribute('alt', '위성사진 — ' + cleanAddr(box.getAttribute('data-lr-sat')));
    }
    var note = box.querySelector('.lsat-note');
    if (note && msg) {
      var extra = note.querySelector('.lsat-note-x');
      if (!extra) {
        extra = document.createElement('span');
        extra.className = 'lsat-note-x';
        note.appendChild(extra);
      }
      extra.innerHTML = ' ' + msg;
    }
  }

  function makePin(label) {
    var el = document.createElement('div');
    el.className = 'lsat-pin';
    el.innerHTML = '<span class="ring"></span><span class="ring r2"></span><span class="dot"></span>' +
      (label ? '<span class="tag">' + String(label).replace(/[<>&]/g, '') + '</span>' : '');
    return el;
  }

  function boot(box, lat, lng) {
    var addr = cleanAddr(box.getAttribute('data-lr-sat'));
    var label = box.getAttribute('data-lr-satlabel') || '';
    /* 인쇄용 사본 안에서는 WebGL 지도를 만들지 않고 정지 위성사진만 준비합니다 */
    var inPrint = !!(box.closest && box.closest('#llano-rpt-print'));
    if (inPrint) {
      var pimg = box.querySelector('.lsat-photo img');
      if (pimg && !pimg.getAttribute('src')) {
        pimg.src = staticUrl(lat, lng, 16);
        pimg.setAttribute('data-lr-wait', '1');
        pimg.setAttribute('alt', '위성사진 — ' + addr);
      }
      return;
    }
    if (ST.live >= MAXLIVE) { fallback(box, '이 리포트에는 3D 위성을 두 곳까지만 켭니다 — 위성사진으로 보여 드립니다.', lat, lng); return; }
    if (!webglOk()) { fallback(box, '이 기기에서는 3D 위성을 열 수 없어 정지 위성사진으로 보여 드립니다.', lat, lng); return; }

    var host = box.querySelector('.lsat-map');
    if (!host) return;
    ensureCss();
    needLib().then(function () {
      if (!box.isConnected) return;
      var map;
      try {
        map = new global.maplibregl.Map({
          container: host,
          style: style(),
          center: [lng, lat],
          zoom: START.zoom,
          pitch: START.pitch,
          bearing: START.bearing,
          maxZoom: 18.4,
          minZoom: 3,
          maxPitch: 60,
          attributionControl: false,
          cooperativeGestures: true,   /* 한 손가락은 페이지 스크롤, 지도는 두 손가락 */
          dragRotate: false,
          pitchWithRotate: false,
          fadeDuration: 0,
          renderWorldCopies: false
        });
      } catch (e) {
        fallback(box, '이 기기에서는 3D 위성을 열 수 없어 정지 위성사진으로 보여 드립니다.', lat, lng);
        return;
      }
      ST.live++;
      box.__lsatMap = map;
      box.setAttribute('data-lsat-state', 'live');

      var state = { tilt: false, flying: false };
      var guard = setTimeout(function () {
        if (!map.loaded()) { hideLoad(box); }
      }, 9000);

      map.on('load', function () {
        clearTimeout(guard);
        try {
          new global.maplibregl.Marker({ element: makePin(label), anchor: 'center' })
            .setLngLat([lng, lat]).addTo(map);
        } catch (eM) { }
        map.resize();
        /* 처음엔 시·도 상공 → 지번으로 천천히 내려옵니다 */
        setTimeout(function () {
          if (reduceMotion()) {
            map.jumpTo({ center: [lng, lat], zoom: LAND.zoom, pitch: LAND.pitch, bearing: LAND.bearing });
            hideLoad(box); return;
          }
          state.flying = true;
          map.flyTo({ center: [lng, lat], zoom: LAND.zoom, pitch: LAND.pitch, bearing: LAND.bearing,
                      duration: 2600, curve: 1.5, speed: 0.9, essential: true });
        }, 420);
      });
      map.on('idle', function () { hideLoad(box); });
      map.on('moveend', function () {
        state.flying = false;
        var hud = box.querySelector('.lsat-zoom');
        if (hud) hud.textContent = '3D 실사 위성 · 고도 ' + altText(map, host);
      });
      map.on('error', function () { /* 타일 한 장 실패는 조용히 넘어갑니다 */ });

      function pinZoom(instant) {
        try {
          map.jumpTo({ center: [lng, lat], zoom: instant ? START.zoom : map.getZoom(), pitch: instant ? 0 : map.getPitch(), bearing: instant ? 0 : map.getBearing() });
          setTimeout(function () {
            map.flyTo({ center: [lng, lat], zoom: LAND.zoom, pitch: state.tilt ? 0 : LAND.pitch,
                        bearing: state.tilt ? 0 : LAND.bearing, duration: 1500, curve: 1.45, essential: true });
          }, 180);
        } catch (e) { }
      }

      box.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-lsat]') : null;
        if (!b) return;
        var act = b.getAttribute('data-lsat');
        if (act === 'fly') { pinZoom(true); b.blur(); }
        else if (act === 'tilt') {
          state.tilt = !state.tilt;
          b.textContent = state.tilt ? '3D 보기' : '2D 보기';
          b.setAttribute('aria-pressed', state.tilt ? 'true' : 'false');
          try {
            map.flyTo({ center: [lng, lat], zoom: Math.max(15.4, map.getZoom()),
                        pitch: state.tilt ? 0 : LAND.pitch, bearing: state.tilt ? 0 : LAND.bearing,
                        duration: 900, essential: true });
          } catch (e) { }
          b.blur();
        }
      });

      /* 카드 폭이 바뀌면(모바일 회전·리포트 다시 열기) 지도도 다시 잽니다 */
      var rt = null;
      function resizeSoon() {
        if (rt) return;
        rt = setTimeout(function () { rt = null; try { map.resize(); } catch (e) { } }, 180);
      }
      global.addEventListener('resize', resizeSoon);
      if (global.ResizeObserver) {
        try { new global.ResizeObserver(resizeSoon).observe(host); } catch (eRO) { }
      }
      /* 화면에 들어올 때(아코디언·모달 뒤에 있었다면) 다시 잽니다 */
      setTimeout(function () { try { map.resize(); } catch (e) { } }, 600);
    }).catch(function () {
      fallback(box, '3D 위성을 불러오지 못해 정지 위성사진으로 보여 드립니다.', lat, lng);
    });
  }

  /* ───────────── 공개 API ───────────── */
  function mount(box) {
    if (!box || box.getAttribute('data-lsat-state')) return;
    box.setAttribute('data-lsat-state', 'boot');
    ensureCss();
    var addr = cleanAddr(box.getAttribute('data-lr-sat'));
    var lat = parseFloat(box.getAttribute('data-lat'));
    var lng = parseFloat(box.getAttribute('data-lng'));
    if (isFinite(lat) && isFinite(lng) && lat && lng) { boot(box, lat, lng); return; }
    resolve(addr).then(function (r) {
      if (!r) {
        box.setAttribute('data-lsat-state', 'none');
        fallback(box, '이 주소의 위성 좌표를 확인하지 못했습니다. 아래 <b>카카오맵 · 네이버지도</b>에서 위치를 확인하세요.', null, null);
        return;
      }
      boot(box, r.lat, r.lng);
    });
  }

  function scan(root) {
    var r = root || document;
    if (!r.querySelectorAll) return;
    var list = r.querySelectorAll('[data-lr-sat]');
    for (var i = 0; i < list.length; i++) mount(list[i]);
  }

  global.LLANO_SAT = {
    mount: mount,
    scan: scan,
    resolve: resolve,
    staticUrl: staticUrl,
    version: '1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);
