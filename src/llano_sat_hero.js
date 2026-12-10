/* ============================================================================
   LLANO — 첫 화면 '🛰️ 실시간 위성 줌인 미리보기' 미니 카드 (2026-12-10)
   ----------------------------------------------------------------------------
   · 히어로 흰색 주소 카드 아래·65초 소개 영상 위에 놓이는 콤팩트 카드입니다.
     배경(첨단도시·자연정원)과 흰색 주소 입력창은 건드리지 않습니다.
   · MapLibre GL JS + Esri World Imagery(실사 위성) — API 키·결제 없음
   · 카드가 화면에 가까워지면 그때 지도를 켜고(IntersectionObserver),
     시·도 상공(줌 11.4)에서 오늘의 추천 1순위 지번(줌 16.2 · 틸트 42°)으로
     부드럽게 내려옵니다. 그 전에는 같은 좌표의 정지 위성사진을 먼저 보여 줍니다.
   · 아래 칩(신월동 235-12 · 부평 하임힐 · 일산 동양아파트)을 누르면
     위성이 그 위치로 날아가고, '이 물건 바로 권리분석 →'은 메인 주소창
     (window.LLANO_HERO_LOOKUP)으로 그 지번의 권리분석 리포트를 엽니다.
   · WebGL·CDN·타일이 막히면 조용히 정지 위성사진만 남깁니다(오류 표시 없음).
   · cooperativeGestures: 한 손가락은 페이지 스크롤, 두 손가락이 지도 이동.
   ========================================================================== */
(function (global) {
  'use strict';
  if (!global || global.LLANO_HERO_SAT) return;

  var ROOT_ID = 'heroSat';
  var LIB_ID = 'hsat-lib';
  var CSS_ID = 'hsat-lib-css';
  var LIBS = ['https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js',
              'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js'];
  var CSSS = ['https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css',
              'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css'];
  var ESRI_SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

  /* 오늘의 추천 1~3순위 — 좌표는 히어로 추천물건(PROPERTIES)의 geo 값입니다. */
  var LIST = [
    { chip: '신월동 235-12', short: '서울 양천구 신월동 235-12',
      addr: '서울 양천구 신월동 235-12',
      sub: '서울 양천구 신월동 235-12 · 12/15 3차 · 최저 1억 9,904만',
      lat: 37.52892, lng: 126.83853 },
    { chip: '부평 하임힐', short: '인천 부평구 부평동 하임힐 1203호',
      addr: '인천 부평구 부평동 449-4',
      sub: '인천 부평구 부평동 하임힐 · 12/16 3차 · 최저 9,506만',
      lat: 37.4928286, lng: 126.7317089 },
    { chip: '일산 동양아파트', short: '경기 고양 일산동양아파트 106동 602호',
      addr: '경기 고양시 일산서구 일산동 955-2',
      sub: '경기 고양 일산동양아파트 · 12/16 2차 · 최저 2억 7,720만',
      lat: 37.6858252, lng: 126.7671011 }
  ];

  var SKY = { zoom: 11.4, pitch: 0, bearing: 0 };
  var LAND = { zoom: 16.2, pitch: 42, bearing: -12 };

  var ST = { lib: 0, waiters: [], map: null, idx: 0, started: false, webgl: null };

  /* ───────────── 도구 ───────────── */
  function webglOk() {
    if (ST.webgl !== null) return ST.webgl;
    try {
      var c = document.createElement('canvas');
      ST.webgl = !!(global.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { ST.webgl = false; }
    return ST.webgl;
  }
  function reduceMotion() {
    try { return global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function staticUrl(lat, lng, z, w, h) {
    lat = Number(lat); lng = Number(lng);
    if (!isFinite(lat) || !isFinite(lng)) return '';
    w = w || 1000; h = h || 420;
    var span = 360 / Math.pow(2, z || 16) * 3.2;
    var hw = span / 2, hh = hw * h / w;
    var bbox = [lng - hw, lat - hh, lng + hw, lat + hh].map(function (v) {
      return Number(v).toFixed(6);
    }).join(',');
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export' +
      '?bbox=' + bbox + '&bboxSR=4326&imageSR=4326&size=' + w + ',' + h + '&format=jpg&f=image';
  }
  function altText(map, host) {
    try {
      var z = map.getZoom(), lat = (map.getCenter() && map.getCenter().lat) || 36;
      var res = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, z);
      var h = (host && host.clientHeight) || 160;
      var a = res * h * 1.5;
      return a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + ' km' : Math.round(a) + ' m';
    } catch (e) { return '—'; }
  }

  /* ───────────── MapLibre 불러오기 (unpkg → jsdelivr) ───────────── */
  function loadLib(i) {
    i = i || 0;
    return new Promise(function (res, rej) {
      if (global.maplibregl) { ST.lib = 2; return res(global.maplibregl); }
      if (i >= LIBS.length) { ST.lib = 3; return rej(new Error('hsat maplibre load failed')); }
      try {
        if (!document.getElementById(CSS_ID)) {
          var lk = document.createElement('link');
          lk.id = CSS_ID; lk.rel = 'stylesheet'; lk.href = CSSS[i]; lk.crossOrigin = 'anonymous';
          (document.head || document.documentElement).appendChild(lk);
        }
      } catch (eC) { }
      var s = document.createElement('script');
      s.id = LIB_ID;
      s.src = LIBS[i];
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = function () {
        if (global.maplibregl) { ST.lib = 2; res(global.maplibregl); }
        else loadLib(i + 1).then(res, rej);
      };
      s.onerror = function () { try { s.remove(); } catch (e) { } loadLib(i + 1).then(res, rej); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function needLib() {
    if (global.maplibregl) { ST.lib = 2; return Promise.resolve(global.maplibregl); }
    if (ST.lib === 1) return new Promise(function (res, rej) { ST.waiters.push([res, rej]); });
    ST.lib = 1;
    return loadLib(0).then(function (ml) {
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

  /* ───────────── 지도 스타일 ───────────── */
  function style() {
    return {
      version: 8,
      sources: {
        sat: { type: 'raster', tileSize: 256, maxzoom: 19,
               attribution: 'Esri, Maxar, Earthstar Geographics', tiles: [ESRI_SAT] }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#0B1B2A' } },
        { id: 'sat', type: 'raster', source: 'sat',
          paint: { 'raster-fade-duration': 120, 'raster-brightness-max': 0.96, 'raster-contrast': 0.04 } }
      ]
    };
  }

  function pin(label) {
    var el = document.createElement('div');
    el.className = 'hsat-pin';
    el.innerHTML = '<span class="ring"></span><span class="ring r2"></span><span class="dot"></span>' +
      (label ? '<span class="tag">' + String(label).replace(/[<>&]/g, '') + '</span>' : '');
    return el;
  }

  /* ───────────── 카드 조각 ───────────── */
  function parts(box) {
    return {
      stage: box.querySelector('.hsat-stage'),
      host: box.querySelector('.hsat-map'),
      shot: box.querySelector('.hsat-shot'),
      sub: box.querySelector('.hsat-sub'),
      alt: box.querySelector('.hsat-alt')
    };
  }
  function paintStatic(box, item) {
    var p = parts(box);
    if (p.shot) {
      p.shot.src = staticUrl(item.lat, item.lng, 16, 1000, 420);
      p.shot.alt = '위성사진 — ' + item.short;
    }
  }
  function setSub(box, item) {
    var p = parts(box);
    if (p.sub) p.sub.textContent = item.sub;
  }
  function setAlt(box, text) {
    var p = parts(box);
    if (p.alt) p.alt.textContent = text;
  }

  /* ───────────── 지도 켜기 ───────────── */
  function start(box) {
    if (ST.started) return;
    ST.started = true;
    var p = parts(box);
    var item = LIST[ST.idx];
    if (!p.host || !webglOk()) { setAlt(box, '위성사진으로 보여 드립니다'); return; }

    needLib().then(function () {
      if (!box.isConnected || ST.map) return;
      var map;
      try {
        map = new global.maplibregl.Map({
          container: p.host,
          style: style(),
          center: [item.lng, item.lat],
          zoom: SKY.zoom,
          pitch: SKY.pitch,
          bearing: SKY.bearing,
          maxZoom: 18,
          minZoom: 3,
          maxPitch: 60,
          attributionControl: false,
          cooperativeGestures: true,   /* 한 손가락 = 페이지 스크롤, 두 손가락 = 지도 */
          dragRotate: false,
          pitchWithRotate: false,
          fadeDuration: 0,
          renderWorldCopies: false
        });
      } catch (e) {
        setAlt(box, '위성사진으로 보여 드립니다');
        return;
      }
      ST.map = map;
      box.setAttribute('data-hsat-state', 'live');
      var marker = null;

      /* 칩 선택 → 그 물건으로 날아가기 (지도가 아직 로딩 중이어도 바로 잡아 둡니다) */
      box.__hsatFly = function (i) {
        var it = LIST[i];
        if (!it) return;
        try {
          if (marker) {
            marker.setLngLat([it.lng, it.lat]);
            var el = marker.getElement && marker.getElement();
            var tg = el && el.querySelector ? el.querySelector('.tag') : null;
            if (tg) tg.textContent = it.chip;
          }
          if (reduceMotion()) map.jumpTo({ center: [it.lng, it.lat], zoom: LAND.zoom, pitch: LAND.pitch, bearing: LAND.bearing });
          else map.flyTo({ center: [it.lng, it.lat], zoom: LAND.zoom, pitch: LAND.pitch,
                           bearing: LAND.bearing, duration: 1500, curve: 1.4, essential: true });
        } catch (e) { }
      };

      map.on('load', function () {
        var it = LIST[ST.idx] || item;
        try {
          marker = new global.maplibregl.Marker({ element: pin(it.chip), anchor: 'center' })
            .setLngLat([it.lng, it.lat]).addTo(map);
        } catch (eM) { }
        map.resize();
        if (reduceMotion()) {
          try { map.jumpTo({ center: [it.lng, it.lat], zoom: LAND.zoom, pitch: LAND.pitch, bearing: LAND.bearing }); } catch (e) { }
          onSettled();
          return;
        }
        setTimeout(function () {
          var cur = LIST[ST.idx] || it;
          try {
            map.flyTo({ center: [cur.lng, cur.lat], zoom: LAND.zoom, pitch: LAND.pitch,
                        bearing: LAND.bearing, duration: 2400, curve: 1.45, speed: 0.9, essential: true });
          } catch (e) { }
        }, 260);
      });
      map.on('idle', onSettled);
      map.on('moveend', function () {
        setAlt(box, '지번 화면 · 시야 ' + altText(map, p.stage));
      });
      map.on('error', function () { /* 타일 한 장 실패는 조용히 넘어갑니다 */ });

      function onSettled() {
        if (p.stage) p.stage.classList.add('is-live');
        setAlt(box, '지번 화면 · 시야 ' + altText(map, p.stage));
      }

      /* 카드 폭이 바뀌면(회전·창 크기) 지도도 다시 잽니다 */
      var rt = null;
      function resizeSoon() {
        if (rt) return;
        rt = setTimeout(function () { rt = null; try { map.resize(); } catch (e) { } }, 180);
      }
      global.addEventListener('resize', resizeSoon);
      if (global.ResizeObserver) {
        try { new global.ResizeObserver(resizeSoon).observe(p.host); } catch (eRO) { }
      }
    }).catch(function () {
      setAlt(box, '위성사진으로 보여 드립니다');
    });
  }

  /* ───────────── 조작 ───────────── */
  function select(box, i, fly) {
    var item = LIST[i];
    if (!item) return;
    ST.idx = i;
    Array.prototype.forEach.call(box.querySelectorAll('.hsat-chip'), function (b) {
      b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-hsat')) === i));
    });
    setSub(box, item);
    var p = parts(box);
    paintStatic(box, item);
    setAlt(box, '지번 화면으로 이동 중…');
    if (fly && box.__hsatFly) box.__hsatFly(i);
    else if (fly) start(box);
  }

  function openRights(box) {
    var item = LIST[ST.idx] || LIST[0];
    function toReport() {
      try {
        var r = document.getElementById('heroRpt');
        if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e0) { }
    }
    try {
      if (typeof global.LLANO_HERO_LOOKUP === 'function') {
        var inp = document.getElementById('heroAddr');
        if (inp) inp.value = item.addr;
        global.LLANO_HERO_LOOKUP(item.addr);
        toReport();
        return;
      }
    } catch (e) { }
    /* 리포트 모듈이 아직 없을 때 — 주소만 채우고 검색 버튼을 누릅니다 */
    try {
      var a = document.getElementById('heroAddr');
      var f = document.getElementById('heroForm');
      if (a) a.value = item.addr;
      if (f) {
        if (typeof f.requestSubmit === 'function') f.requestSubmit();
        else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
      toReport();
    } catch (e2) { }
  }

  function bind(box) {
    if (!box || box.getAttribute('data-hsat-bound')) return;
    box.setAttribute('data-hsat-bound', '1');
    var item = LIST[0];
    paintStatic(box, item);
    setSub(box, item);
    setAlt(box, '지번까지 부드럽게 줌인');

    box.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var chip = t.closest('.hsat-chip');
      if (chip) {
        select(box, Number(chip.getAttribute('data-hsat')) || 0, true);
        try { chip.blur(); } catch (e) { }
        return;
      }
      var go = t.closest('.hsat-go');
      if (go) { openRights(box); try { go.blur(); } catch (e) { } }
    });

    /* 화면에 가까워질 때만 지도를 켭니다 (데이터·배터리 절약) */
    if (global.IntersectionObserver) {
      var io = new global.IntersectionObserver(function (ents) {
        for (var i = 0; i < ents.length; i++) {
          if (ents[i].isIntersecting) {
            start(box);
            io.disconnect();
            return;
          }
        }
      }, { rootMargin: '200px 0px' });
      io.observe(box);
    } else {
      setTimeout(function () { start(box); }, 900);
    }
  }

  function boot() {
    var box = document.getElementById(ROOT_ID);
    if (box) bind(box);
  }

  global.LLANO_HERO_SAT = {
    version: '1.0',
    boot: boot,
    open: function (i) {
      var box = document.getElementById(ROOT_ID);
      if (box) select(box, Math.max(0, Math.min(LIST.length - 1, Number(i) || 0)), true);
    },
    staticUrl: staticUrl,
    list: LIST
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
