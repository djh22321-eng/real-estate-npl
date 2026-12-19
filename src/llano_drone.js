/* ============================================================================
   LLANO — 가상 드론 360° 선회 임장 (Land Drone Orbit)  ·  2026-12-12 시안
   ----------------------------------------------------------------------------
   · 기존 라노 위성 줌인(src/llano_sat_zoom.js)과 같은 스택을 그대로 씁니다:
     MapLibre GL JS 5.24.1 + Esri World Imagery(실사 위성). API 키·결제 없음.
   · 여기에 얹은 것
     1) 3D 지형(DEM) — 산·언덕 기복을 입체로 (terrarium 타일, 30m SRTM)
     2) 브이월드 연속지적도 필지 경계 + 지번·지목·공시지가 (lp_pa_cbnd_bubun)
     3) 브이월드 건물 footprints + 층수/높이 → fill-extrusion 입체
     4) 100m·300m 반경 링, 방위 나침반, 고도/각도 HUD
     5) 360° 자동 선회(Orbit) + 재생/일시정지 + 속도/고도/각도 조절
     6) 땅(로드뷰) 바로 연결 — 네이버/카카오
   · 쓰는 법
       LLANO_DRONE.create(document.getElementById('box'), {
         site: window.LLANO_DRONE_SITES['cheonri'],     // 필지·건물·도로·지형 데이터
         preset: 'rural',                               // sites.presets 중 하나
         playing: true, speed: 6, pitch: 58, zoom: 16.1
       });
   · 지형 타일은 같은 출처(같은 도메인)에서 {z}/{x}/{y}.png 로 두면 그대로 뜹니다.
     (외부 DEM 은 CORS 를 열어 주지 않아 브라우저에서 직접 못 씁니다 → 파일로 두거나
      llano-api 프록시를 거쳐야 합니다.)
   ========================================================================== */
(function (global) {
  'use strict';
  if (!global || global.LLANO_DRONE) return;

  var CSS_ID = 'llano-drone-css';
  var LIB = 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js';
  var LIBCSS = 'https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css';
  var LIB2 = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js';
  var LIBCSS2 = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css';
  var SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

  var NAVY = '#0B1F33', EMER = '#0E7A5F', GOLD = '#D9B45A';

  var CSS = [
    '.ld{position:relative;--navy:' + NAVY + ';--emer:' + EMER + ';--gold:' + GOLD + ';font-family:"Noto Sans KR",system-ui,-apple-system,"Malgun Gothic",sans-serif;border-radius:16px;overflow:hidden;background:#0B1F33;box-shadow:0 18px 44px rgba(8,25,20,.22)}',
    '.ld *{box-sizing:border-box}',
    '.ld .ld-map{position:absolute!important;inset:0!important;width:auto!important;height:auto!important;z-index:1}',
    '.ld-map .maplibregl-ctrl-attrib,.ld-map .maplibregl-ctrl-bottom-right,.ld-map .maplibregl-ctrl-bottom-left{display:none!important}',
    '.ld canvas{outline:none}',

    /* 상단 바 */
    '.ld-top{position:absolute;left:0;right:0;top:0;z-index:6;display:flex;align-items:center;gap:10px;padding:11px 14px;background:linear-gradient(180deg,rgba(255,255,255,.97),rgba(255,255,255,.9));border-bottom:1px solid rgba(11,31,51,.08)}',
    '.ld-top img{height:22px;width:auto;display:block}',
    '.ld-top .t1{font-size:13.5px;font-weight:900;color:var(--navy);letter-spacing:-.02em;white-space:nowrap}',
    '.ld-top .t1 em{font-style:normal;color:var(--emer)}',
    '.ld-top .t2{font-size:11.2px;font-weight:700;color:#5C6B78;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ld-top .live{margin-left:auto;display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:900;color:#B42318;background:#FEF3F2;border:1px solid #FDA29B;border-radius:999px;padding:4px 9px;white-space:nowrap}',
    '.ld-top .live i{width:7px;height:7px;border-radius:50%;background:#D92D20;display:inline-block;animation:ldRec 1.4s infinite}',
    '@keyframes ldRec{0%,100%{opacity:1}50%{opacity:.25}}',

    /* 주소 카드 */
    '.ld-card{position:absolute;left:14px;top:56px;z-index:5;width:264px;background:rgba(255,255,255,.97);border:1px solid rgba(11,31,51,.1);border-radius:13px;padding:11px 12px;box-shadow:0 8px 22px rgba(8,25,20,.12)}',
    '.ld-chips{display:flex;gap:5px;margin-bottom:9px}',
    '.ld-chip{flex:1 1 0;border:1.4px solid #D7E3DD;background:#fff;color:#26424F;font-family:inherit;font-size:11px;font-weight:900;padding:7px 4px;border-radius:9px;cursor:pointer;line-height:1.15;white-space:nowrap}',
    '.ld-chip em{display:block;font-style:normal;font-size:9.5px;font-weight:800;color:#7A8B94;margin-top:2px}',
    '.ld-chip[aria-pressed="true"]{border-color:var(--emer);background:#EAF7F1;color:#0A5A46}',
    '.ld-chip[aria-pressed="true"] em{color:#2E7A61}',
    '.ld-addr{font-size:12.6px;font-weight:900;color:var(--navy);line-height:1.35;letter-spacing:-.02em}',
    '.ld-sub{font-size:11px;font-weight:800;color:#63757F;margin-top:3px}',
    '.ld-kv{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:9px}',
    '.ld-kv div{background:#F5F9F7;border:1px solid #E2EEE8;border-radius:8px;padding:5px 7px}',
    '.ld-kv b{display:block;font-size:9.4px;font-weight:800;color:#6C837A;letter-spacing:.01em}',
    '.ld-kv span{font-size:12px;font-weight:900;color:#12352C}',
    '.ld-note{margin-top:8px;font-size:10.2px;font-weight:700;color:#6F7F87;line-height:1.45}',

    /* 나침반 */
    '.ld-comp{position:absolute;right:14px;top:56px;z-index:5;width:104px;height:104px;background:rgba(255,255,255,.96);border:1px solid rgba(11,31,51,.1);border-radius:50%;box-shadow:0 8px 22px rgba(8,25,20,.12)}',
    '.ld-comp .dial{position:absolute;inset:6px;transition:none}',
    '.ld-comp .dial svg{width:100%;height:100%;display:block}',
    '.ld-comp .needle{position:absolute;left:50%;top:6px;width:0;height:0;transform:translateX(-50%);border-left:4.5px solid transparent;border-right:4.5px solid transparent;border-bottom:26px solid var(--emer);opacity:.95}',
    '.ld-comp-top{position:absolute;left:50%;top:-3px;transform:translateX(-50%);width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid '+GOLD+';z-index:3}',
    '.ld-comp .deg{position:absolute;left:0;right:0;bottom:-9px;text-align:center;font-size:10.5px;font-weight:900;color:var(--navy);background:#fff;border:1px solid rgba(11,31,51,.1);border-radius:999px;padding:1px 0;width:56px;margin:0 auto}',

    /* HUD */
    '.ld-hud{position:absolute;left:14px;bottom:86px;z-index:5;display:flex;gap:6px;flex-wrap:wrap;max-width:300px}',
    '.ld-hud div{background:rgba(11,31,51,.82);color:#EAF4F0;border:1px solid rgba(255,255,255,.16);border-radius:9px;padding:5px 8px;backdrop-filter:blur(3px)}',
    '.ld-hud b{display:block;font-size:8.8px;font-weight:800;color:#9FC0B4;letter-spacing:.06em}',
    '.ld-hud span{font-size:13px;font-weight:900;letter-spacing:-.01em;font-variant-numeric:tabular-nums}',

    /* 하단 컨트롤 */
    '.ld-bar{position:absolute;left:0;right:0;bottom:0;z-index:6;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;background:linear-gradient(0deg,rgba(255,255,255,.98),rgba(255,255,255,.92));border-top:1px solid rgba(11,31,51,.08)}',
    '.ld-btn{border:1.5px solid #CBDDD5;background:#fff;color:#173D33;font-family:inherit;font-size:11.5px;font-weight:900;line-height:1;padding:8px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}',
    '.ld-btn:hover{background:#EEF7F2;border-color:var(--emer)}',
    '.ld-btn[aria-pressed="true"]{background:var(--navy);border-color:var(--navy);color:#fff}',
    '.ld-play{background:var(--emer);border-color:var(--emer);color:#fff;min-width:96px;justify-content:center}',
    '.ld-play:hover{background:#0B6750;border-color:#0B6750;color:#fff}',
    '.ld-seg{display:inline-flex;border:1.5px solid #CBDDD5;border-radius:999px;overflow:hidden}',
    '.ld-seg button{border:0;background:#fff;font-family:inherit;font-size:11px;font-weight:900;color:#3C5A50;padding:8px 9px;cursor:pointer;line-height:1}',
    '.ld-seg button+button{border-left:1px solid #E2EDE7}',
    '.ld-seg button[aria-pressed="true"]{background:#E7F5EE;color:#0A5A46}',
    '.ld-sl{display:inline-flex;align-items:center;gap:6px;font-size:10.5px;font-weight:900;color:#4A6357;white-space:nowrap}',
    '.ld-sl input{-webkit-appearance:none;appearance:none;width:88px;height:4px;border-radius:99px;background:#D8E5DF;outline:none}',
    '.ld-sl input::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:var(--emer);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer}',
    '.ld-sl input::-moz-range-thumb{width:15px;height:15px;border:2px solid #fff;border-radius:50%;background:var(--emer);cursor:pointer}',
    '.ld-links{margin-left:auto;display:flex;gap:6px}',
    '.ld-a{border:1.5px solid #CBDDD5;background:#fff;color:#173D33;font-size:11px;font-weight:900;padding:8px 10px;border-radius:999px;text-decoration:none;white-space:nowrap}',
    '.ld-a:hover{background:#EEF7F2;border-color:var(--emer)}',

    /* 대상 필지 핀 */
    '.ld-pin{position:relative;width:30px;height:30px;pointer-events:none}',
    '.ld-pin .ring{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:2px solid rgba(217,180,90,.95);animation:ldPulse 2s ease-out infinite}',
    '.ld-pin .ring.r2{animation-delay:1s}',
    '@keyframes ldPulse{0%{transform:scale(.45);opacity:.95}100%{transform:scale(2.5);opacity:0}}',
    '.ld-pin .dot{position:absolute;left:50%;top:50%;width:15px;height:15px;margin:-7.5px 0 0 -7.5px;border-radius:50%;background:' + NAVY + ';border:3px solid ' + GOLD + ';box-shadow:0 2px 10px rgba(0,0,0,.5)}',
    '.ld-pin .tag{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);background:' + NAVY + ';color:#fff;font-size:10.5px;font-weight:900;padding:3px 8px;border-radius:7px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.35);border:1px solid rgba(217,180,90,.55)}',
    '.ld-pin .tag i{font-style:normal;color:#F0D79A}',

    /* 범례 */
    '.ld-leg{position:absolute;right:14px;bottom:86px;z-index:5;background:rgba(255,255,255,.95);border:1px solid rgba(11,31,51,.1);border-radius:11px;padding:8px 10px;box-shadow:0 6px 18px rgba(8,25,20,.1);font-size:10.2px;font-weight:800;color:#3F5A50;line-height:1.7}',
    '.ld-leg b{display:block;font-size:9.4px;color:#7A8B94;letter-spacing:.05em;margin-bottom:3px}',
    '.ld-leg i{display:inline-block;width:14px;height:0;border-top:2px solid ' + GOLD + ';vertical-align:middle;margin-right:6px}',
    '.ld-leg i.dash{border-top-style:dashed}',
    '.ld-leg i.fill{height:9px;border:1px solid ' + GOLD + ';background:rgba(217,180,90,.35);vertical-align:-1px}',

    '.ld-srcite{position:absolute;left:50%;transform:translateX(-50%);bottom:62px;z-index:4;font-size:9.6px;font-weight:800;color:rgba(255,255,255,.86);background:rgba(11,31,51,.5);padding:2px 8px;border-radius:6px;white-space:nowrap}',
    '.ld-load{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:9px;background:#0B1F33;color:#DFF5EC;font-size:12.5px;font-weight:800;transition:opacity .45s}',
    '.ld-load .sp{width:26px;height:26px;border:2.6px solid rgba(255,255,255,.22);border-top-color:#6EE7B7;border-radius:50%;animation:ldSpin .9s linear infinite}',
    '@keyframes ldSpin{to{transform:rotate(360deg)}}',
    '.ld-load.off{opacity:0;visibility:hidden;pointer-events:none}',

    '@media(max-width:820px){',
    '.ld-card{width:190px;top:52px;left:8px;padding:8px 9px}',
    '.ld-addr{font-size:11.4px}.ld-sub{font-size:10px}.ld-kv div{padding:4px 5px}.ld-kv span{font-size:11px}',
    '.ld-comp{width:74px;height:74px;right:8px;top:52px}',
    '.ld-comp .needle{border-bottom-width:20px}',
    '.ld-hud{bottom:96px;left:8px;gap:4px;max-width:210px}.ld-hud span{font-size:11px}',
    '.ld-leg{display:none}',
    '.ld-top .t2{display:none}',
    '.ld-bar{gap:6px;padding:7px 8px}.ld-btn{font-size:10.6px;padding:7px 9px}.ld-sl input{width:64px}',
    '.ld-links{margin-left:0;width:100%}',
    '}'
  ].join('\n');

  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style'); s.id = CSS_ID; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function loadLib() {
    if (global.maplibregl) return Promise.resolve(global.maplibregl);
    return new Promise(function (res, rej) {
      var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LIBCSS; document.head.appendChild(css);
      function tryLoad(src, next) {
        var s = document.createElement('script'); s.src = src; s.async = true; s.crossOrigin = 'anonymous';
        s.onload = function () { global.maplibregl ? res(global.maplibregl) : next(); };
        s.onerror = function () { next(); };
        document.head.appendChild(s);
      }
      tryLoad(LIB, function () {
        var css2 = document.createElement('link'); css2.rel = 'stylesheet'; css2.href = LIBCSS2; document.head.appendChild(css2);
        tryLoad(LIB2, function () { rej(new Error('maplibre load failed')); });
      });
    });
  }

  /* ───────── 기하 도구 ───────── */
  var R = 6371008.8;
  function toLocal(lat0, lng0) {
    var kx = Math.cos(lat0 * Math.PI / 180) * 111320, ky = 110574;
    return function (lat, lng) { return [(lng - lng0) * kx, (lat - lat0) * ky]; };
  }
  function ringArea(ring) {
    // m² (shoelace on local plane)
    var lat0 = ring[0][1], lng0 = ring[0][0], f = toLocal(lat0, lng0), a = 0;
    for (var i = 0; i < ring.length - 1; i++) {
      var p = f(ring[i][1], ring[i][0]), q = f(ring[i + 1][1], ring[i + 1][0]);
      a += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(a / 2);
  }
  function centroid(ring) {
    var x = 0, y = 0, n = Math.max(1, ring.length - 1);
    for (var i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; }
    return [x / n, y / n];
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    var t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    var qx = ax + t * dx, qy = ay + t * dy;
    return Math.hypot(px - qx, py - qy);
  }
  function nearestRoad(roads, lon, lat) {
    var f = toLocal(lat, lon), best = null;
    (roads.features || []).forEach(function (ft) {
      var c = ft.geometry.coordinates;
      for (var i = 0; i < c.length - 1; i++) {
        var a = f(c[i][1], c[i][0]), b = f(c[i + 1][1], c[i + 1][0]);
        var d = segDist(0, 0, a[0], a[1], b[0], b[1]);
        if (!best || d < best.d) best = { d: d, h: ft.properties.h || '', n: ft.properties.n || '' };
      }
    });
    return best;
  }
  function circle(lon, lat, meters, steps) {
    var co = [], kx = Math.cos(lat * Math.PI / 180) * 111320, ky = 110574;
    for (var i = 0; i <= steps; i++) {
      var a = i / steps * Math.PI * 2;
      co.push([lon + Math.cos(a) * meters / kx, lat + Math.sin(a) * meters / ky]);
    }
    return co;
  }
  function compass16(b) {
    var dirs = ['북', '북북동', '북동', '동북동', '동', '동남동', '남동', '남남동', '남', '남남서', '남서', '서남서', '서', '서북서', '북서', '북북서'];
    return dirs[Math.round((((b % 360) + 360) % 360) / 22.5) % 16];
  }
  var ROAD_KO = {
    motorway: '고속도로', trunk: '대로', primary: '큰길', secondary: '중로', tertiary: '대로3류',
    residential: '마을길', service: '골목', track: '농로', unclassified: '기타도로', footway: '보행로',
    path: '소로', cycleway: '자전거로', construction: '공사중 도로', living_street: '생활도로',
    motorway_link: '고속 진출입로', trunk_link: '대로 진출입로', primary_link: '큰길 진출입로',
    secondary_link: '중로 진출입로', tertiary_link: '연결로', pedestrian: '보행광장'
  };

  /* ───────── 본체 ───────── */
  function create(host, opts) {
    if (!host) return null;
    opts = opts || {};
    ensureCss();
    var site = opts.site || (global.LLANO_DRONE_SITES && global.LLANO_DRONE_SITES[Object.keys(global.LLANO_DRONE_SITES)[0]]);
    if (!site) throw new Error('LLANO_DRONE: site data missing');

    var presets = site.presets || [];
    var cur = opts.preset || (presets[0] && presets[0].id) || null;

    host.classList.add('ld');
    host.innerHTML =
      '<div class="ld-map" id="ld-map"></div>' +

      '<div class="ld-top">' +
        '<img src="assets/llano_trade_logo_clean.png?v=20261219clean" alt="LLANO">' +
        '<span class="t1">가상 드론 <em>360°</em> 임장</span>' +
        '<span class="t2">주소만 넣으면, 가지 않고도 한 바퀴 — 지형·지적·진입로를 하늘에서</span>' +
        '<span class="live"><i></i>DRONE VIEW</span>' +
      '</div>' +

      '<div class="ld-card">' +
        '<div class="ld-chips" id="ld-chips"></div>' +
        '<div class="ld-addr" id="ld-addr">—</div>' +
        '<div class="ld-sub" id="ld-sub">—</div>' +
        '<div class="ld-kv">' +
          '<div><b>지목</b><span id="ld-k1">—</span></div>' +
          '<div><b>면적</b><span id="ld-k2">—</span></div>' +
          '<div><b>공시지가</b><span id="ld-k3">—</span></div>' +
          '<div><b>도로 접면</b><span id="ld-k4">—</span></div>' +
        '</div>' +
        '<div class="ld-note" id="ld-note"></div>' +
      '</div>' +

      '<div class="ld-comp">' +
        '<div class="dial" id="ld-dial">' +
          '<div class="needle"></div>' +
          '<svg viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle cx="50" cy="50" r="42" fill="none" stroke="#DCE8E2" stroke-width="1"/>' +
            '<circle cx="50" cy="50" r="33" fill="none" stroke="#EDF4F0" stroke-width="1"/>' +
            '<g stroke="#A9C2B7" stroke-width="1.4">' +
              '<line x1="50" y1="8" x2="50" y2="16"/><line x1="50" y1="84" x2="50" y2="92"/>' +
              '<line x1="8" y1="50" x2="16" y2="50"/><line x1="84" y1="50" x2="92" y2="50"/>' +
            '</g>' +
            '<text x="50" y="30" font-size="12" font-weight="900" fill="#0B1F33" text-anchor="middle">N</text>' +
            '<text x="50" y="79" font-size="10" font-weight="900" fill="#7E9188" text-anchor="middle">S</text>' +
            '<text x="78" y="54" font-size="10" font-weight="900" fill="#7E9188" text-anchor="middle">E</text>' +
            '<text x="23" y="54" font-size="10" font-weight="900" fill="#7E9188" text-anchor="middle">W</text>' +
            '<text x="50" y="42" font-size="8.5" font-weight="800" fill="#0E7A5F" text-anchor="middle" id="ld-dm">기준</text>' +
          '</svg>' +
        '</div>' +
        '<div class="ld-comp-top"></div>' +
        '<div class="deg" id="ld-deg">0°</div>' +
      '</div>' +

      '<div class="ld-hud">' +
        '<div><b>고도</b><span id="ld-alt">—</span></div>' +
        '<div><b>기울기</b><span id="ld-pitch">—</span></div>' +
        '<div><b>방위</b><span id="ld-bear">—</span></div>' +
        '<div><b>반경</b><span id="ld-rad">—</span></div>' +
      '</div>' +

      '<div class="ld-leg">' +
        '<b>범례</b>' +
        '<div><i class="fill"></i>대상 필지</div>' +
        '<div><i></i>지적 경계</div>' +
        '<div><i class="dash"></i>100m · 300m 반경</div>' +
      '</div>' +

      '<div class="ld-srcite" id="ld-src">위성 Esri · 지적·건물 브이월드 · 지형 SRTM 30m · 도로 OSM</div>' +

      '<div class="ld-bar">' +
        '<button class="ld-btn ld-play" id="ld-play" aria-pressed="true">❚❚ 일시정지</button>' +
        '<span class="ld-seg" id="ld-speed">' +
          '<button data-sp="0.5" aria-pressed="false">0.5×</button>' +
          '<button data-sp="1" aria-pressed="true">1×</button>' +
          '<button data-sp="2" aria-pressed="false">2×</button>' +
          '<button data-sp="7.5" aria-pressed="false">시연</button>' +
        '</span>' +
        '<label class="ld-sl">각도 <input type="range" id="ld-pitchr" min="30" max="70" step="1" value="58"><span id="ld-pitchv">58°</span></label>' +
        '<label class="ld-sl">고도 <input type="range" id="ld-zoomr" min="16.6" max="18.6" step="0.05" value="18.0"><span id="ld-altv">—</span></label>' +
        '<button class="ld-btn" id="ld-t-ring" aria-pressed="true">반경 링</button>' +
        '<button class="ld-btn" id="ld-t-jibun" aria-pressed="true">지번</button>' +
        '<button class="ld-btn" id="ld-t-bldg" aria-pressed="true">건물 입체</button>' +
        '<button class="ld-btn" id="ld-t-jimok" aria-pressed="false">지목 색</button>' +
        '<span class="ld-links">' +
          '<a class="ld-a" id="ld-naver" href="#" target="_blank" rel="noopener" title="네이버 지도에서 위치를 열고 거리뷰 버튼으로 이어집니다">🗺️ 네이버 지도</a>' +
          '<a class="ld-a" id="ld-kakao" href="#" target="_blank" rel="noopener">🛣️ 카카오 로드뷰</a>' +
        '</span>' +
      '</div>' +

      '<div class="ld-load" id="ld-load"><div class="sp"></div><div>가상 드론을 띄우는 중…</div></div>';

    var $ = function (id) { return document.getElementById(id); };
    var mapHost = $('ld-map');
    var state = {
      bearing: opts.bearing != null ? +opts.bearing : 18,
      pitch: opts.pitch != null ? +opts.pitch : 58,
      zoom: opts.zoom != null ? +opts.zoom : 18.0,
      playing: opts.playing !== false,
      baseSpeed: opts.speed != null ? +opts.speed : 6,   /* 도/초 */
      mult: 1, target: null, center: null, map: null
    };

    /* 프리셋 칩 */
    var chips = $('ld-chips');
    presets.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'ld-chip'; b.type = 'button'; b.dataset.pid = p.id;
      b.setAttribute('aria-pressed', String(p.id === cur));
      b.innerHTML = p.label + '<em>' + (p.desc || '') + '</em>';
      b.addEventListener('click', function () { applyPreset(p.id); });
      chips.appendChild(b);
    });

    var PARCELS = site.parcels, BLDG = site.buildings, ROADS = site.roads, LAND = site.landuse;
    var p0 = (site.presets || [])[0];
    if (!state.center) state.center = (p0 && p0.center) || site.center;

    function presetById(id) { for (var i = 0; i < presets.length; i++) if (presets[i].id === id) return presets[i]; return presets[0]; }
    function targetFeature(p) {
      if (!p) return null;
      var f = PARCELS.features.filter(function (ft) {
        return (p.pnu && ft.properties.p === p.pnu) || (!p.pnu && Math.abs(ft.geometry.coordinates[0][0][0] - p.center[0]) < 1e-7);
      })[0];
      return f || null;
    }

    function applyPreset(id, skipFly) {
      var p = presetById(id); if (!p) return;
      cur = id;
      Array.prototype.forEach.call(chips.children, function (c) { c.setAttribute('aria-pressed', String(c.dataset.pid === id)); });
      var tf = targetFeature(p);
      var c = p.center || (tf ? centroid(tf.geometry.coordinates[0]) : site.center);
      state.center = c;
      state.target = tf;

      var props = tf ? tf.properties : null;
      var area = tf ? ringArea(tf.geometry.coordinates[0]) : 0;
      $('ld-addr').textContent = p.addr;
      $('ld-sub').textContent = props ? ('지번 ' + props.n + ' · ' + (p.desc || '')) : (p.desc || '');
      $('ld-k1').textContent = props ? (props.t || '—') : '—';
      $('ld-k2').textContent = area ? (Math.round(area).toLocaleString('ko-KR') + '㎡') : '—';
      $('ld-k3').textContent = props && props.j ? (props.j.toLocaleString('ko-KR') + '원/㎡') : '—';
      var nr = nearestRoad(ROADS, c[0], c[1]);
      $('ld-k4').textContent = nr ? (Math.round(nr.d) + 'm · ' + (ROAD_KO[nr.h] || nr.h || '도로')) : '—';
      $('ld-note').innerHTML = '지적·건물은 <b>브이월드 연속지적도</b>, 위성은 Esri, 지형은 SRTM 30m 기준입니다. ' +
        '층수 정보가 없는 건물은 2층(6.5m) 높이로 세웠고, 지형은 산세가 보이도록 1.35배 과장했습니다.';

      /* 핀·링·대상 필지 갱신 */
      if (state.map) {
        var pin = $('ld-pin');
        if (pin) pin.remove();
        if (tf) {
          var tag = document.createElement('div');
          tag.className = 'ld-pin';
          tag.id = 'ld-pin';
          tag.innerHTML = '<span class="ring"></span><span class="ring r2"></span><span class="dot"></span>' +
            '<span class="tag">' + p.addr.split(' ').slice(-2).join(' ') + ' <i>' + (props.t || '') + '</i></span>';
          state.pin = new global.maplibregl.Marker({ element: tag, anchor: 'center' }).setLngLat(c).addTo(state.map);
        }
        var tgt = { type: 'FeatureCollection', features: tf ? [tf] : [] };
        if (state.map.getSource('ld-target')) state.map.getSource('ld-target').setData(tgt);
        var rings = {
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', properties: { m: 100 }, geometry: { type: 'LineString', coordinates: circle(c[0], c[1], 100, 96) } },
            { type: 'Feature', properties: { m: 300 }, geometry: { type: 'LineString', coordinates: circle(c[0], c[1], 300, 160) } }
          ]
        };
        if (state.map.getSource('ld-rings')) state.map.getSource('ld-rings').setData(rings);
        var kx = Math.cos(c[1] * Math.PI / 180) * 111320;
        var rl = {
          type: 'FeatureCollection',
          features: [100, 300].map(function (m) {
            return { type: 'Feature', properties: { t: m + 'm' }, geometry: { type: 'Point', coordinates: [c[0] + m / kx, c[1]] } };
          })
        };
        if (state.map.getSource('ld-ringlab')) state.map.getSource('ld-ringlab').setData(rl);

        var urlN = 'https://map.naver.com/p?c=' + c[0].toFixed(6) + ',' + c[1].toFixed(6) + ',17,0,0,0,dh';
        var urlK = 'https://map.kakao.com/link/roadview/' + c[1].toFixed(6) + ',' + c[0].toFixed(6);
        $('ld-naver').href = 'https://map.naver.com/p/directions/-/' + encodeURIComponent(p.addr) + '/-/car';
        $('ld-kakao').href = urlK;
        $('ld-naver').setAttribute('data-naver', urlN);

        if (!skipFly) {
          state.map.setCenter(c);
        }
      }
    }

    loadLib().then(function (ml) {
      var map = new global.maplibregl.Map({
        container: mapHost,
        style: {
          version: 8,
          sources: {
            sat: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar', tiles: [SAT] }
          },
          layers: [
            { id: 'bg', type: 'background', paint: { 'background-color': '#0B1F33' } },
            { id: 'sat', type: 'raster', source: 'sat',
              paint: { 'raster-fade-duration': 120, 'raster-brightness-max': 1, 'raster-contrast': 0.05, 'raster-saturation': 0.06 } }
          ]
        },
        center: (presetById(cur).center || site.center),
        zoom: state.zoom,
        pitch: state.pitch,
        bearing: state.bearing,
        maxZoom: 18.6,
        minZoom: 12,
        maxPitch: 70,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        fadeDuration: 0,
        renderWorldCopies: false,
        preserveDrawingBuffer: !!opts.keepBuffer,
        antialias: opts.antialias !== false
      });
      state.map = map;
      global.LLANO_DRONE_LAST = state;

      map.on('load', function () {
        /* 지형(DEM) — 같은 출처에 둔 terrarium 타일 */
        try {
          map.addSource('dem', {
            type: 'raster-dem', encoding: 'terrarium', tileSize: 256,
            tiles: ['data/drone/terrain/{z}/{x}/{y}.png'],
            minzoom: 11, maxzoom: 14,
            bounds: site.terrainBounds || undefined
          });
          map.setTerrain({ source: 'dem', exaggeration: site.exaggeration || 1.35 });
        } catch (e) { /* 지형이 없어도 위성·지적은 그대로 뜹니다 */ }

        map.addSource('ld-land', { type: 'geojson', data: LAND });
        map.addLayer({
          id: 'ld-land-f', type: 'fill', source: 'ld-land',
          paint: {
            'fill-color': ['match', ['get', 'k'], 'wood', '#0E7A5F', 'residential', '#8C7A5B', 'water', '#123A5A', 'village_green', '#3E7A55', '#5B7A4A'],
            'fill-opacity': 0.18
          }
        });

        map.addSource('ld-roads', { type: 'geojson', data: ROADS });
        map.addLayer({
          id: 'ld-roads-c', type: 'line', source: 'ld-roads',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FFFFFF',
            'line-opacity': 0.82,
            'line-width': ['match', ['get', 'h'],
              'trunk', 4.4, 'trunk_link', 2.6, 'primary', 3.6, 'secondary', 3.1, 'tertiary', 2.4,
              'residential', 1.9, 'service', 1.4, 'track', 1.2, 1.2]
          }
        });

        /* ── 건물: 위성 지붕 사진이 비쳐 보이는 반투명 유리+네이비 입체 ──
           · fill-extrusion-opacity 0.30 → 아래 위성 지붕 사진이 그대로 투과(70%)
           · 외곽선(밝은 헤일로 + 네이비 실선)은 입체보다 **먼저** 깔아야
             입체 벽에 가려져 점선처럼 끊기지 않고 한 줄로 이어집니다.
           · 순서: 소스 → 외곽선 2겹 → 반투명 입체 */
        map.addSource('ld-bldg', { type: 'geojson', data: BLDG });
        map.addSource('ld-bldg-l', { type: 'geojson', data: BLDG });

        /* 외곽 헤일로 — 반투명 건물이 위성에 묻히지 않게 밝은 선을 먼저 */
        map.addLayer({
          id: 'ld-bldg-out', type: 'line', source: 'ld-bldg-l',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': 'rgba(248,252,251,.95)',
            'line-opacity': 0.9,
            'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1.2, 17, 2.2, 18.5, 3.2]
          }
        });
        /* 윤곽 실선 — 네이비 한 줄로 건물 경계를 또렷하게 */
        map.addLayer({
          id: 'ld-bldg-ln', type: 'line', source: 'ld-bldg-l',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': 'rgba(12,42,62,.96)',
            'line-opacity': 0.96,
            'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.6, 17, 1.1, 18.5, 1.7]
          }
        });

        map.addLayer({
          id: 'ld-bldg-x', type: 'fill-extrusion', source: 'ld-bldg',
          paint: {
            'fill-extrusion-color': '#7FA8C2',
            'fill-extrusion-opacity': 0.30,
            'fill-extrusion-height': ['case', ['>', ['get', 'h'], 0], ['get', 'h'],
              ['>', ['get', 'f'], 0], ['*', ['get', 'f'], 3.2], 6.5],
            'fill-extrusion-base': 0,
            'fill-extrusion-vertical-gradient': true
          }
        });

        map.addSource('ld-parcels', { type: 'geojson', data: PARCELS });
        map.addLayer({
          id: 'ld-parcels-l', type: 'line', source: 'ld-parcels',
          paint: { 'line-color': GOLD, 'line-opacity': 0.92, 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.5, 16, 1.2, 18, 1.9] }
        });

        /* 지목 색(선택) */
        map.addLayer({
          id: 'ld-jimok-f', type: 'fill', source: 'ld-parcels',
          layout: { visibility: 'none' },
          paint: {
            'fill-color': ['match', ['get', 't'], '임', '#0E7A5F', '답', '#D9B45A', '전', '#C79A3A',
              '대', '#0B1F33', '장', '#3C3E86', '도', '#9FB3AB', '#7E9188'],
            'fill-opacity': 0.3
          }
        });

        map.addSource('ld-target', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
          id: 'ld-target-f', type: 'fill', source: 'ld-target',
          paint: { 'fill-color': GOLD, 'fill-opacity': 0.44 }
        });
        map.addLayer({
          id: 'ld-target-l', type: 'line', source: 'ld-target',
          paint: { 'line-color': '#FFF4D6', 'line-width': 2.6, 'line-opacity': 1 }
        });

        map.addSource('ld-rings', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
          id: 'ld-rings-l', type: 'line', source: 'ld-rings',
          paint: { 'line-color': '#FFFFFF', 'line-opacity': 0.85, 'line-width': 1.6, 'line-dasharray': [2.2, 1.6] }
        });
        map.addSource('ld-ringlab', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({
          id: 'ld-ringlab-t', type: 'symbol', source: 'ld-ringlab',
          layout: {
            'text-field': ['get', 't'], 'text-size': 10.5,
            'text-font': ['Noto Sans Regular'], 'text-allow-overlap': true
          },
          paint: { 'text-color': '#FFFFFF', 'text-halo-color': 'rgba(11,31,51,.75)', 'text-halo-width': 1.6 }
        });

        map.addLayer({
          id: 'ld-jibun-t', type: 'symbol', source: 'ld-parcels',
          minzoom: 16.1,
          layout: {
            'text-field': ['get', 'n'], 'text-size': ['interpolate', ['linear'], ['zoom'], 16.1, 8.5, 18, 11],
            'text-font': ['Noto Sans Regular'],
            'text-padding': 1, 'symbol-placement': 'point'
          },
          paint: { 'text-color': '#FFF9EA', 'text-halo-color': 'rgba(20,32,28,.78)', 'text-halo-width': 1.7 }
        });

        applyPreset(cur, true);

        /* 지도 이동 반영 */
        map.jumpTo({ center: state.center, zoom: state.zoom, pitch: state.pitch, bearing: state.bearing });
        setTimeout(function () { map.resize(); }, 120);
        setTimeout(function () { $('ld-load').classList.add('off'); }, 520);
        map.on('idle', function () { $('ld-load').classList.add('off'); });
      });

      map.on('error', function () { /* 타일 한 장 실패는 조용히 */ });

      /* ── 360° 선회 ── */
      var last = 0;
      function tick(t) {
        if (!last) last = t;
        var dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        if (state.playing && state.center) {
          state.bearing = (state.bearing + state.baseSpeed * state.mult * dt) % 360;
          try { map.jumpTo({ center: state.center, zoom: state.zoom, pitch: state.pitch, bearing: state.bearing }); } catch (eJ) { }
        }
        state._frames = (state._frames || 0) + 1;
        hud();
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);

      var hudEls = { alt: $('ld-alt'), pitch: $('ld-pitch'), bear: $('ld-bear'), rad: $('ld-rad'), deg: $('ld-deg'), dial: $('ld-dial'), altv: $('ld-altv') };
      function altMeters() {
        /* MapLibre 기본 시야각 fov=0.6435rad(36.87°) → 화면 중심까지 거리 d, 그때 지면 위 카메라 높이 */
        var res = 156543.03392 * Math.cos(map.getCenter().lat * Math.PI / 180) / Math.pow(2, map.getZoom());
        var d = res * ((mapHost.clientHeight || 600) / 2) / Math.tan(0.6435 / 2);
        return Math.abs(d * Math.cos(map.getPitch() * Math.PI / 180));
      }
      function hud() {
        var alt = altMeters();
        hudEls.alt.textContent = (alt >= 1000 ? (alt / 1000).toFixed(1) + 'km' : Math.round(alt) + 'm');
        hudEls.altv.textContent = (alt >= 1000 ? (alt / 1000).toFixed(1) + 'km' : Math.round(alt) + 'm');
        hudEls.pitch.textContent = Math.round(state.pitch) + '°';
        hudEls.bear.textContent = Math.round((state.bearing + 360) % 360) + '° ' + compass16(state.bearing);
        hudEls.rad.textContent = Math.round(alt * Math.tan(state.pitch * Math.PI / 180)) + 'm';
        hudEls.deg.textContent = Math.round((state.bearing + 360) % 360) + '°';
        hudEls.dial.style.transform = 'rotate(' + (-state.bearing) + 'deg)';
      }

      /* ── 컨트롤 ── */
      var play = $('ld-play');
      function setPlaying(on) {
        state.playing = on;
        play.setAttribute('aria-pressed', String(on));
        play.textContent = on ? '❚❚ 일시정지' : '▶ 360° 선회';
      }
      play.addEventListener('click', function () { setPlaying(!state.playing); });

      var speed = $('ld-speed');
      speed.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        state.mult = +b.dataset.sp;
        Array.prototype.forEach.call(speed.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      });

      var pr = $('ld-pitchr');
      pr.addEventListener('input', function () {
        state.pitch = +pr.value;
        $('ld-pitchv').textContent = pr.value + '°';
        map.easeTo({ pitch: state.pitch, duration: 0 });
      });
      var zr = $('ld-zoomr');
      zr.addEventListener('input', function () {
        state.zoom = +zr.value;
        map.easeTo({ zoom: state.zoom, duration: 0 });
      });

      function toggle(btn, layerIds, startOn) {
        btn.addEventListener('click', function () {
          var on = btn.getAttribute('aria-pressed') === 'true';
          on = !on;
          btn.setAttribute('aria-pressed', String(on));
          layerIds.forEach(function (id) { try { map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); } catch (e) { } });
        });
      }
      toggle($('ld-t-ring'), ['ld-rings-l', 'ld-ringlab-t']);
      toggle($('ld-t-jibun'), ['ld-jibun-t']);
      toggle($('ld-t-bldg'), ['ld-bldg-x', 'ld-bldg-out', 'ld-bldg-ln']);
      toggle($('ld-t-jimok'), ['ld-jimok-f']);

      /* 마우스로 돌려 보기 허용(데모) */
      map.on('mousedown', function () { if (state.playing) setPlaying(false); });
      map.dragRotate.enable();

      /* 로드뷰 링크: 네이버는 거리뷰(로드뷰) URL 로 */
      $('ld-naver').addEventListener('click', function (ev) {
        var c = state.center; if (!c) return;
        ev.preventDefault();
        var u = 'https://map.naver.com/p?c=' + c[0].toFixed(6) + ',' + c[1].toFixed(6) + ',17,0,0,0,dh';
        global.open(u, '_blank', 'noopener');
      });
    }).catch(function (e) {
      $('ld-load').innerHTML = '<div>지도를 불러오지 못했습니다.</div><div style="font-size:11px;opacity:.8">' + (e && e.message ? e.message : '') + '</div>';
    });

    /* 외부 제어용 (자동 촬영·영상) */
    return {
      state: state,
      setBearing: function (d) { state.bearing = d; if (state.map && state.center) { try { state.map.jumpTo({ bearing: d, center: state.center, zoom: state.zoom, pitch: state.pitch }); } catch (e) { } } },
      setPitch: function (d) { state.pitch = d; if (state.map) state.map.jumpTo({ pitch: d }); },
      setZoom: function (z) { state.zoom = z; if (state.map) state.map.jumpTo({ zoom: z }); },
      preset: function (id) { applyPreset(id); },
      play: function (on) { state.playing = !!on; }
    };
  }

  global.LLANO_DRONE = { create: create, version: '1.0' };
})(typeof window !== 'undefined' ? window : globalThis);
