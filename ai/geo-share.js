/* ══════════════════════════════════════════════════════════════════════
   라노 (LLANO) · 🛰️ 위성 뷰 카드 (장소·여행지·약속 장소) — 2026-12-15
   ──────────────────────────────────────────────────────────────────────
   · 프라이버시 100%: 휴대폰 GPS(navigator.geolocation)를 쓰지 않습니다.
     위치 권한 창 자체가 뜨지 않고, 사용자가 골라서 검색한 장소만 보냅니다.
     ("어디 있어? 위치 켜" 감시 오해가 생길 수 없도록 내 위치 기능을 아예 두지 않음)
   · 카톡 말풍선 카드: 실제 위성 사진(Esri World Imagery 타일) + 장소명·주소
     + [🛰️ 위성 줌인 보기] + [🗺️ Google Maps]
   · 누르면 지구 상공(Zoom 3)에서 그 자리(Zoom 18~19)까지 부드럽게 줌인(flyTo)
     하는 전체화면 위성 뷰어 + Google 길찾기 / Street View
   · 서버 공용 DB(/ai/sns/messages)의 text 안에 좌표를 담아 보내므로
     다른 기기·외국 친구 화면에도 그대로 뜨고, 주소는 화면 언어로 번역됩니다.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = 'https://llano-api.djh22321.workers.dev';
  var ESRI_TPL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  var ESRI_LABEL_TPL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
  var ESRI_ATTR = 'Imagery © Esri, Maxar, Earthstar Geographics';
  var MARK = 'LLGEO1|';
  var LS_Q = 'llano.geo.q.v1';      /* 검색 결과 캐시(같은 검색은 다시 부르지 않음) */
  var LS_TR = 'llano.geo.tr.v1';    /* 주소 번역 캐시 */
  var CHIPS = ['강남역', '남산서울타워', '도쿄타워', '에펠탑', '타임스스퀘어', '마리나베이 샌즈'];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function T(ko, vars) {
    try { return window.LLANO18 ? window.LLANO18.t(ko, vars) : ko; } catch (e) { return ko; }
  }
  function LANG() {
    try { return (window.LLANO18 && window.LLANO18.lang) || 'ko'; } catch (e) { return 'ko'; }
  }
  function applyI18n(node) {
    try { if (window.LLANO18 && window.LLANO18.apply && node) window.LLANO18.apply(node); } catch (e) {}
  }
  function toast(msg) {
    try { if (window.LLANO_TOAST) { window.LLANO_TOAST(msg); return; } } catch (e) {}
    var t = $('#toast'); if (!t) return;
    t.textContent = T(msg); t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function flagOf(cc) {
    cc = String(cc || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return '';
    return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65);
  }

  /* ───────────────────────── 좌표 ↔ 타일 ───────────────────────── */
  function project(lat, lng, z) {
    var size = 256 * Math.pow(2, z);
    var s = Math.sin(Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI / 180);
    return {
      x: (lng + 180) / 360 * size,
      y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
      size: size
    };
  }
  function tileUrl(z, x, y) {
    return ESRI_TPL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  }

  /* 위성 미니맵 — 타일을 직접 깔아 점이 정확히 가운데 오게 합니다(외부 라이브러리 없음) */
  function paintThumb(box, lat, lng, z) {
    if (!box) return;
    var paint = function () {
      if (box.getAttribute('data-painted') === '1') return;
      var w = Math.round(box.clientWidth || 0);
      if (!w) { w = 280; }
      var h = Math.round(box.clientHeight || 0) || Math.round(w * 0.5625);
      box.setAttribute('data-painted', '1');
      box.style.height = h + 'px';
      var p = project(lat, lng, z);
      var x0 = p.x - w / 2, y0 = p.y - h / 2;
      var t0x = Math.floor(x0 / 256), t1x = Math.floor((x0 + w - 1) / 256);
      var t0y = Math.floor(y0 / 256), t1y = Math.floor((y0 + h - 1) / 256);
      var span = Math.pow(2, z);
      var frag = document.createDocumentFragment();
      for (var ty = t0y; ty <= t1y; ty++) {
        if (ty < 0 || ty >= span) continue;
        for (var tx = t0x; tx <= t1x; tx++) {
          var wx = ((tx % span) + span) % span;
          var img = document.createElement('img');
          img.alt = ''; img.decoding = 'async';
          img.setAttribute('loading', 'lazy');
          img.setAttribute('referrerpolicy', 'no-referrer');
          img.src = tileUrl(z, wx, ty);
          img.style.left = Math.round(tx * 256 - x0) + 'px';
          img.style.top = Math.round(ty * 256 - y0) + 'px';
          frag.appendChild(img);
        }
      }
      box.appendChild(frag);
      var pin = document.createElement('i'); pin.className = 'geo-pin';
      box.appendChild(pin);
    };
    if (box.clientWidth) paint();
    else requestAnimationFrame(function () { requestAnimationFrame(paint); });
  }

  /* ───────────────────────── 메시지 ↔ 좌표 ───────────────────────── */
  function clean(s, max) {
    s = String(s == null ? '' : s).replace(/[|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max).trim() : s;
  }
  function build(place) {
    var name = clean(place.name, 48);
    var addr = clean(place.addr, 110);
    var cc = clean(place.cc, 2).toUpperCase();
    var head = name
      ? T('🛰️ 위성 뷰 · {name}', { name: name })
      : T('🛰️ 위성 뷰 · 위치');
    var body = MARK + [num(place.lat, 0).toFixed(6), num(place.lng, 0).toFixed(6), 0,
      name, addr, 'v', cc].join('|');
    return head + '\n' + body;
  }
  function parse(text) {
    var s = String(text || '');
    var i = s.indexOf(MARK);
    if (i < 0) return null;
    var line = s.slice(i + MARK.length).split('\n')[0];
    var p = line.split('|');
    if (p.length < 4) return null;
    var lat = parseFloat(p[0]), lng = parseFloat(p[1]);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return {
      lat: lat, lng: lng, rad: num(p[2], 0),
      name: p[3] || '', addr: p[4] || '', mode: p[5] || 'v', cc: (p[6] || '').toUpperCase()
    };
  }

  /* ───────────────────────── 주소 번역 (다른 나라 친구 화면) ───────────────────────── */
  var TRC = {};
  try { TRC = JSON.parse(localStorage.getItem(LS_TR) || '{}') || {}; } catch (e) { TRC = {}; }
  function trGet(lang, txt) { return TRC[lang + '\u0001' + txt] || ''; }
  function trPut(lang, txt, out) {
    TRC[lang + '\u0001' + txt] = out;
    var ks = Object.keys(TRC);
    if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(function (k) { delete TRC[k]; });
    try { localStorage.setItem(LS_TR, JSON.stringify(TRC)); } catch (e) {}
  }
  function looksForeign(txt, lang) {
    var t = String(txt || '');
    if (!t) return false;
    if (lang === 'ko') return !/[\uac00-\ud7a3]/.test(t);
    if (lang === 'ja') return !/[\u3040-\u30ff\u4e00-\u9fff]/.test(t);
    if (lang === 'zh' || lang === 'zh-TW') return !/[\u4e00-\u9fff]/.test(t);
    return /[\uac00-\ud7a3\u3040-\u30ff\u4e00-\u9fff\u0e00-\u0e7f\u1780-\u17ff\u0600-\u06ff\u0900-\u097f\u0980-\u09ff]/.test(t);
  }
  function trText(txt, lang) {
    return fetch(API + '/ai/tr', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: txt, to: lang })
    }).then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.ok) ? String(j.out || '') : ''; })
      .catch(function () { return ''; });
  }
  function autoTranslate(addrEl, txt) {
    if (!addrEl || !txt) return;
    var lang = LANG();
    if (!looksForeign(txt, lang)) return;
    var hit = trGet(lang, txt);
    if (hit) { showTr(addrEl, hit); return; }
    trText(txt, lang).then(function (out) {
      if (!out) return;
      trPut(lang, txt, out);
      showTr(addrEl, out);
    });
  }
  function showTr(addrEl, out) {
    var box = addrEl.parentNode;
    if (!box) return;
    var line = box.querySelector('.geo-tr');
    if (!line) {
      line = document.createElement('span');
      line.className = 'geo-tr';
      box.appendChild(line);
    }
    line.innerHTML = '<b>' + esc(T('번역')) + '</b>' + esc(out);
  }

  /* ───────────────────────── 말풍선 카드 ───────────────────────── */
  function miniBtn(label, cls, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'geo-btn ' + (cls || '');
    b.textContent = label;
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); onClick(); });
    return b;
  }
  function mapsUrl(o, mode) {
    var q = num(o.lat, 0).toFixed(6) + ',' + num(o.lng, 0).toFixed(6);
    if (mode === 'dir') return 'https://www.google.com/maps/dir/?api=1&destination=' + q;
    if (mode === 'pano') return 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + q;
    return 'https://www.google.com/maps/search/?api=1&query=' + q;
  }
  function openUrl(u) {
    try { window.open(u, '_blank', 'noopener,noreferrer'); }
    catch (e) { location.href = u; }
  }
  function card(o) {
    var wrap = document.createElement('div');
    wrap.className = 'geo-card';
    wrap.__geo = o;
    var thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'geo-thumb';
    thumb.setAttribute('aria-label', T('🛰️ 위성 줌인 보기'));
    var tiles = document.createElement('span');
    tiles.className = 'geo-tiles';
    thumb.appendChild(tiles);
    var badge = document.createElement('span');
    badge.className = 'geo-badge';
    badge.textContent = '🛰️';
    thumb.appendChild(badge);
    var cap = document.createElement('span');
    cap.className = 'geo-cap';
    cap.innerHTML = '<b>' + esc(T('🛰️ 위성 줌인 보기')) + '</b>';
    thumb.appendChild(cap);
    thumb.addEventListener('click', function () { openViewer(o); });
    wrap.appendChild(thumb);

    var body = document.createElement('div');
    body.className = 'geo-body';
    var nm = document.createElement('b');
    nm.className = 'geo-name';
    var fl = flagOf(o.cc);
    nm.textContent = (fl ? fl + ' ' : '') + (o.name || o.addr || T('🛰️ 위성 뷰 · 위치'));
    body.appendChild(nm);
    var addr = document.createElement('span');
    addr.className = 'geo-addr';
    addr.textContent = o.addr || '';
    if (o.addr) body.appendChild(addr);
    var acts = document.createElement('div');
    acts.className = 'geo-acts';
    acts.appendChild(miniBtn('🛰️ ' + T('위성 줌인 보기'), 'zoom', function () { openViewer(o); }));
    acts.appendChild(miniBtn('🗺️ Google Maps', 'maps', function () { openUrl(mapsUrl(o)); }));
    body.appendChild(acts);
    wrap.appendChild(body);

    setTimeout(function () {
      paintThumb(tiles, o.lat, o.lng, o.rad ? 14 : 15);
      autoTranslate(addr, o.addr);
    }, 30);
    return wrap;
  }
  function afterRender(box) {
    if (!box) return;
    var tiles = box.querySelectorAll('.geo-tiles:not([data-painted])');
    Array.prototype.forEach.call(tiles, function (el2) {
      var msg = el2.closest ? el2.closest('.geo-card') : null;
      if (!msg || !msg.__geo) return;
      var d = msg.__geo;
      paintThumb(el2, d.lat, d.lng, d.rad ? 14 : 15);
    });
  }

  /* ───────────────── 전체화면 위성 뷰어 (세계전도 → 검색하면 위성 줌인) ───────────────── */
  var map = null, mapReady = false, leafletTried = false, curView = null, marker = null, circle = null;

  function ensureLeaflet(cb) {
    if (window.L) { cb(null); return; }
    if (leafletTried) { cb(new Error('no-lib')); return; }
    leafletTried = true;
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/ai/vendor/leaflet.css?v=1';
    document.head.appendChild(css);
    var s = document.createElement('script');
    s.src = '/ai/vendor/leaflet.js?v=1';
    s.onload = function () { cb(null); };
    s.onerror = function () { cb(new Error('no-lib')); };
    document.head.appendChild(s);
  }

  function viewerEls() {
    return {
      root: $('#geoView'), box: $('#geoMap'), space: $('#geoSpace'),
      title: $('#geoViewTitle'), sub: $('#geoViewSub'), bar: $('#geoViewBar'), attr: $('#geoAttr'),
      form: $('#geoViewForm'), q: $('#geoViewQ'), chips: $('#geoViewChips')
    };
  }

  function setViewerText(o) {
    var e = viewerEls();
    var fl = o ? flagOf(o.cc) : '';
    if (e.title) e.title.textContent = o ? ((fl ? fl + ' ' : '') + (o.name || o.addr || T('🛰️ 위성 뷰'))) : T('🛰️ 세계 위성 지도');
    if (e.sub) e.sub.textContent = o ? (o.addr || '') : T('주소나 장소를 넣으면 그 자리까지 위성으로 줌인합니다');
    if (e.attr) e.attr.textContent = ESRI_ATTR;
  }

  /* 지도 객체는 한 번만 만들고 재사용합니다(닫으면 정리) */
  function ensureMap(e, maxZ) {
    if (map) return map;
    map = L.map(e.box, {
      zoomControl: false, attributionControl: false, minZoom: 1, maxZoom: maxZ || 19,
      worldCopyJump: true, zoomAnimation: true, fadeAnimation: true
    });
    try { L.control.zoom({ position: 'bottomright' }).addTo(map); } catch (errZ) {}
    L.tileLayer(ESRI_TPL, { maxNativeZoom: 19, maxZoom: 19, attribution: ESRI_ATTR }).addTo(map);
    try { L.tileLayer(ESRI_LABEL_TPL, { maxNativeZoom: 19, maxZoom: 19, opacity: 0.95 }).addTo(map); } catch (err2) {}
    mapReady = true;
    return map;
  }

  function dropMarker(o) {
    if (!map) return;
    if (marker) { try { map.removeLayer(marker); } catch (e1) {} marker = null; }
    if (circle) { try { map.removeLayer(circle); } catch (e2) {} circle = null; }
    if (!o) return;
    marker = L.marker([o.lat, o.lng], {
      interactive: false,
      icon: L.divIcon({ className: 'geo-mk', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 14] })
    }).addTo(map);
    if (o.rad) {
      circle = L.circle([o.lat, o.lng], { radius: o.rad, color: '#34d399', weight: 2, fillColor: '#34d399', fillOpacity: 0.14 }).addTo(map);
    }
  }

  /* 우주(세계전도)에서 그 자리까지 쭉 내려가는 연출 */
  function startFlight(e, o) {
    if (!map || !o) return;
    var target = o.rad ? 17 : 18.5;
    try { map.setView([o.lat, o.lng], 2.2, { animate: false }); } catch (err) {}
    if (e.space) { e.space.style.transition = 'none'; e.space.style.opacity = '1'; }
    setTimeout(function () {
      try { map.flyTo([o.lat, o.lng], target, { duration: 3.6, easeLinearity: 0.16 }); }
      catch (err) { map.setView([o.lat, o.lng], target); }
      if (e.space) { e.space.style.transition = 'opacity 3.2s ease-out'; e.space.style.opacity = '0'; }
    }, 300);
  }

  function renderViewerChips(list) {
    var e = viewerEls();
    if (!e.chips) return;
    e.chips.innerHTML = '';
    var arr = (list && list.length) ? list : CHIPS;
    arr.slice(0, 6).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = (list && list.length) ? ((flagOf(c.cc) ? flagOf(c.cc) + ' ' : '') + (c.name || c.addr || '')) : T(c);
      b.addEventListener('click', function () {
        if (list && list.length) { goPlace(c); }
        else { if (e.q) e.q.value = T(c); runViewerSearch(T(c)); }
      });
      e.chips.appendChild(b);
    });
  }

  function goPlace(o) {
    var e = viewerEls();
    curView = o;
    setViewerText(o);
    dropMarker(o);
    startFlight(e, o);
    if (e.q) { try { e.q.blur(); } catch (x) {} }
    renderViewerChips(null);
  }

  /* o 를 주지 않으면 '세계전도(글로벌 위성)'로 넓게 펼친 상태로 엽니다 */
  function openViewer(o) {
    var e = viewerEls();
    if (!e.root) return;
    e.root.hidden = false;
    e.root.setAttribute('data-open', '1');
    setViewerText(o || null);
    if (!o) curView = null;
    e.root.classList.add('loading');
    ensureLeaflet(function (err) {
      e.root.classList.remove('loading');
      if (err || !window.L) { if (o) fallbackView(e, o); else { if (e.box) e.box.innerHTML = ''; } return; }
      var maxZ = (o && o.rad) ? 17 : 19;
      ensureMap(e, maxZ);
      dropMarker(o || null);
      if (o) { startFlight(e, o); }
      else {
        try { map.setView([18, 12], 2.2, { animate: false }); } catch (err0) {}
        if (e.space) { e.space.style.transition = 'none'; e.space.style.opacity = '0'; }
      }
      renderViewerChips(null);
      setTimeout(function () { try { map.invalidateSize(); } catch (err3) {} }, 120);
    });
    if (!o) setTimeout(function () { try { if (e.q) e.q.focus(); } catch (x) {} }, 260);
  }

  /* 큰 화면을 열고 = 검색창에 바로 입력 */
  function openMap() {
    openViewer(null);
  }

  var vBusy = false;
  function runViewerSearch(q) {
    q = String(q || '').trim();
    if (!q) { toast('장소 이름이나 주소를 넣어 주세요'); return; }
    if (vBusy) return;
    vBusy = true;
    var e = viewerEls();
    if (e.box) e.box.classList.add('geo-searching');
    toast('🛰️ ' + q + ' 위성을 찾는 중…');
    search(q).then(function (list) {
      vBusy = false;
      if (e.box) e.box.classList.remove('geo-searching');
      if (!list.length) { toast('그 이름으로는 찾지 못했습니다. 다른 이름으로 해 보세요'); renderViewerChips(null); return; }
      goPlace(list[0]);
      renderViewerChips(list.length > 1 ? list : null);
    }).catch(function () {
      vBusy = false;
      if (e.box) e.box.classList.remove('geo-searching');
      toast('검색이 잠시 막혔습니다. 잠시 뒤 다시 시도해 주세요');
    });
  }

  function fallbackView(e, o) {
    if (e.box) {
      e.box.innerHTML = '';
      var thumb = document.createElement('span');
      thumb.className = 'geo-tiles';
      e.box.appendChild(thumb);
      setTimeout(function () { paintThumb(thumb, o.lat, o.lng, 17); }, 40);
      var note = document.createElement('div');
      note.className = 'geo-fallback-note';
      note.textContent = T('지도를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
      e.box.appendChild(note);
      applyI18n(note);
    }
  }

  function closeViewer() {
    var e = viewerEls();
    if (!e.root) return;
    e.root.hidden = true;
    e.root.removeAttribute('data-open');
    if (map) { try { map.remove(); } catch (err) {} map = null; }
    marker = null; circle = null; mapReady = false;
    if (e.box) e.box.innerHTML = '';
    if (e.q) { try { e.q.blur(); e.q.value = ''; } catch (x2) {} }
  }

  /* ───────────────────────── 검색 (Nominatim → Open-Meteo → 영어로 바꿔 재시도) ───────────────────────── */
  var Q = {};
  try { Q = JSON.parse(localStorage.getItem(LS_Q) || '{}') || {}; } catch (e) { Q = {}; }
  var lastNet = 0;
  function qKey(q, lang) { return lang + '\u0001' + String(q).toLowerCase(); }
  function qGet(q, lang) {
    var hit = Q[qKey(q, lang)];
    if (hit && hit.r && (Date.now() - hit.t) < 7 * 864e5) return hit.r;
    return null;
  }
  function qPut(q, lang, r) {
    Q[qKey(q, lang)] = { t: Date.now(), r: r };
    var ks = Object.keys(Q);
    if (ks.length > 150) ks.slice(0, ks.length - 150).forEach(function (k) { delete Q[k]; });
    try { localStorage.setItem(LS_Q, JSON.stringify(Q)); } catch (e) {}
  }
  function polite() { /* Nominatim 예절: 초당 1회 이하 */ return new Promise(function (res) {
    var wait = Math.max(0, 1100 - (Date.now() - lastNet));
    lastNet = Date.now() + wait;
    setTimeout(res, wait);
  }); }
  function compactAddr(a) {
    a = a || {};
    var road = a.road || a.pedestrian || a.footway || a.path || '';
    if (road && a.house_number) road = a.house_number + ' ' + road;
    var parts = [road, a.neighbourhood || a.suburb || a.quarter || a.hamlet,
      a.city_district || a.borough, a.city || a.town || a.village || a.municipality || a.county,
      a.state || a.province, a.country];
    var out = [], seen = {};
    parts.forEach(function (p) {
      p = String(p || '').trim();
      if (!p || seen[p]) return;
      seen[p] = 1; out.push(p);
    });
    var s = out.join(', ');
    return s.length > 110 ? s.slice(0, 110) : s;
  }
  function shapeNominatim(j) {
    return (j || []).map(function (it) {
      var a = it.address || {};
      return {
        lat: num(it.lat, 0), lng: num(it.lon, 0),
        name: it.name || String(it.display_name || '').split(',')[0],
        addr: compactAddr(a) || String(it.display_name || ''),
        cc: a.country_code || ''
      };
    });
  }
  function shapeOpenMeteo(j) {
    return ((j && j.results) || []).map(function (r) {
      return {
        lat: num(r.latitude, 0), lng: num(r.longitude, 0),
        name: r.name || '',
        addr: [r.admin1, r.country].filter(Boolean).join(', '),
        cc: r.country_code || ''
      };
    });
  }
  function nomSearch(q, lang) {
    var u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1'
      + '&accept-language=' + encodeURIComponent(lang) + '&q=' + encodeURIComponent(q);
    return polite().then(function () { return fetch(u).then(function (r) { return r.ok ? r.json() : []; }); })
      .then(shapeNominatim).catch(function () { return []; });
  }
  function omSearch(q, lang) {
    var l = (lang === 'zh-TW' ? 'zh' : lang) || 'en';
    var u = 'https://geocoding-api.open-meteo.com/v1/search?count=6&format=json&language='
      + encodeURIComponent(l) + '&name=' + encodeURIComponent(q);
    return fetch(u).then(function (r) { return r.ok ? r.json() : null; })
      .then(shapeOpenMeteo).catch(function () { return []; });
  }
  function toEnglish(q, lang) {
    if (!looksForeign(q, 'en')) return Promise.resolve('');
    return trText(q, 'en');
  }
  function search(q) {
    q = String(q || '').trim();
    if (!q) return Promise.resolve([]);
    var lang = LANG();
    var cached = qGet(q, lang);
    if (cached) return Promise.resolve(cached);
    return nomSearch(q, lang).then(function (a) {
      if (a && a.length) return a;
      return omSearch(q, lang).then(function (b) {
        if (b && b.length) return b;
        return toEnglish(q, lang).then(function (en) {
          if (!en || en.toLowerCase() === q.toLowerCase()) return [];
          return nomSearch(en, 'en').then(function (c) {
            if (c && c.length) return c;
            return omSearch(en, 'en');
          });
        });
      });
    }).then(function (r) {
      r = (r || []).filter(function (x) { return isFinite(x.lat) && isFinite(x.lng) && (x.lat || x.lng); });
      if (r.length) qPut(q, lang, r.slice(0, 8));
      return r.slice(0, 8);
    });
  }

  /* ───────────────────────── 시트 (검색 → 고르기 → 보내기) ───────────────────────── */
  var draft = null, busy = false;

  function sheetOpen() {
    var s = $('#sheetGeo');
    if (!s) return;
    draft = null;
    var res = $('#geoRes'); if (res) { res.innerHTML = ''; res.hidden = true; }
    var prev = $('#geoPrev'); if (prev) { prev.innerHTML = ''; prev.hidden = true; }
    var inp = $('#geoQ'); if (inp) inp.value = '';
    var send = $('#geoSend'); if (send) send.disabled = true;
    renderChips();
    s.hidden = false;
    applyI18n(s);
    setTimeout(function () { try { if (inp) inp.focus(); } catch (e) {} }, 120);
  }
  function sheetClose() {
    var s = $('#sheetGeo'); if (s) s.hidden = true;
  }
  function renderChips() {
    var box = $('#geoChips'); if (!box) return;
    box.innerHTML = '';
    CHIPS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'geo-chip';
      b.textContent = T(c);
      b.addEventListener('click', function () {
        var inp = $('#geoQ'); if (inp) inp.value = T(c);
        runSearch(T(c));
      });
      box.appendChild(b);
    });
  }
  function status(msg) {
    var res = $('#geoRes'); if (!res) return;
    res.hidden = false;
    res.innerHTML = '<div class="geo-st">' + esc(T(msg)) + '</div>';
  }
  function runSearch(q) {
    if (busy) return;
    busy = true;
    var res = $('#geoRes');
    var prev = $('#geoPrev');
    if (prev) { prev.innerHTML = ''; prev.hidden = true; }
    draft = null;
    var send = $('#geoSend'); if (send) send.disabled = true;
    status('찾는 중…');
    search(q).then(function (list) {
      busy = false;
      if (!list.length) { status('결과가 없습니다. 다른 이름으로 찾아보세요.'); return; }
      renderResults(list);
      if (list.length === 1) select(list[0]);
    }).catch(function () {
      busy = false;
      status('검색이 잠시 막혔습니다. 잠시 뒤 다시 시도해 주세요.');
    });
  }
  function renderResults(list) {
    var res = $('#geoRes'); if (!res) return;
    res.hidden = false;
    res.innerHTML = '';
    list.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'geo-row';
      var fl = flagOf(p.cc);
      b.innerHTML = '<b>' + esc((fl ? fl + ' ' : '') + (p.name || p.addr)) + '</b>'
        + '<span>' + esc(p.addr || '') + '</span>';
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(res.querySelectorAll('.geo-row'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        select(p);
      });
      res.appendChild(b);
    });
    applyI18n(res);
    if (list.length === 1) select(list[0]);
  }
  function select(p) {
    draft = p;
    var prev = $('#geoPrev');
    if (!prev) return;
    prev.hidden = false;
    prev.innerHTML = '';
    var cardEl = card({ lat: p.lat, lng: p.lng, rad: 0, name: p.name, addr: p.addr, cc: p.cc, mode: 'v' });
    prev.appendChild(cardEl);
    var send = $('#geoSend'); if (send) { send.disabled = false; send.classList.add('ready'); }
    applyI18n(prev);
  }
  function doSend() {
    if (!draft) { toast('보낼 장소를 먼저 골라 주세요'); return; }
    var text = build(draft);
    try {
      if (window.LLANO_SNS_SEND) window.LLANO_SNS_SEND(text);
      else toast('톡방을 열 수 없습니다');
    } catch (e) { toast('보내지 못했습니다'); return; }
    sheetClose();
    toast('🛰️ 위성 뷰 카드를 보냈습니다');
  }

  /* ───────────────────────── 배선 ───────────────────────── */
  function wire() {
    if ($('#geoView')) {
      var close = $('#geoViewClose');
      if (close) close.addEventListener('click', closeViewer);
      var bar = $('#geoViewBar');
      if (bar) {
        bar.addEventListener('click', function (e) {
          var b = e.target.closest ? e.target.closest('button') : null;
          if (!b || !curView) return;
          var a = b.getAttribute('data-a');
          if (a === 'close') closeViewer();
          else if (a === 'maps') openUrl(mapsUrl(curView));
          else if (a === 'dir') openUrl(mapsUrl(curView, 'dir'));
          else if (a === 'pano') openUrl(mapsUrl(curView, 'pano'));
          else if (a === 'replay') { var els = viewerEls(); startFlight(els, curView); }
          else if (a === 'send') { sendCurrentToRoom(); }
        });
      }
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && $('#geoView') && !$('#geoView').hidden) closeViewer();
      });
    }
    /* 2026-12-16 — 큰 화면 지도 검색창: 주소를 치면 세계전도에서 그 자리까지 줌인 */
    var vForm = $('#geoViewForm');
    if (vForm) vForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = ($('#geoViewQ') && $('#geoViewQ').value || '').trim();
      if (!q) { try { $('#geoViewQ').focus(); } catch (x) {} return; }
      runViewerSearch(q);
    });
    var chipBox = $('#geoChips');
    if (chipBox) renderChips();
    var form = $('#geoSearch');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = ($('#geoQ') && $('#geoQ').value || '').trim();
      if (!q) { toast('장소 이름이나 주소를 넣어 주세요'); return; }
      runSearch(q);
    });
    var cancel = $('#geoCancel'); if (cancel) cancel.addEventListener('click', sheetClose);
    var send = $('#geoSend'); if (send) send.addEventListener('click', doSend);
    var geoSheet = $('#sheetGeo');
    if (geoSheet) geoSheet.addEventListener('click', function (e) { if (e.target === geoSheet) sheetClose(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();

  /* 큰 화면에서 '톡방에 보내기' — 지금 보고 있는 장소를 초대 카드로 */
  function sendCurrentToRoom() {
    if (!curView) { toast('먼저 장소를 찾아 주세요'); return; }
    closeViewer();
    sheetOpen();
    select({ lat: curView.lat, lng: curView.lng, rad: 0, name: curView.name, addr: curView.addr, cc: curView.cc });
  }

  window.LLANO_GEO = {
    open: openMap,
    sheet: sheetOpen,
    world: openMap,
    close: sheetClose,
    parse: parse,
    build: build,
    card: card,
    afterRender: afterRender,
    viewer: openViewer,
    search: search,
    chips: CHIPS.slice()
  };
})();
