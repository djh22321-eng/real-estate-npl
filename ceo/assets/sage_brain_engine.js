/* =========================================================================
   brain.js — 세이지 3D 두뇌 렌더러 (순수 Canvas 2D, 외부 라이브러리 없음)
   · 두 개의 반구 + 소뇌 + 뇌간 + 오행 코어를 3D 노드로 생성
   · 근접 노드를 시냅스로 연결하고, 빛 입자가 실제로 그 선을 타고 흐름
   · 한글·한문·수치가 3개의 기울어진 궤도 위를 회전
   ========================================================================= */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var cv = document.getElementById('brain');
  var ctx = cv.getContext('2d', { alpha: true });
  var stage = document.getElementById('stage');

  var W = 320, H = 320, cx = 160, cy = 160, dpr = 1, pxF = 110, ringK = 1;

  /* ---------------- 팔레트 ---------------- */
  var LOBE_COLOR = {
    '전두엽': [150, 195, 255],
    '두정엽': [110, 226, 255],
    '측두엽': [96, 168, 255],
    '후두엽': [158, 148, 255],
    '변연계': [118, 208, 240],
    '소뇌': [78, 226, 200],
    '뇌간': [86, 156, 238]
  };
  var CORE_COLOR = [
    [82, 232, 164],   /* 木 */
    [255, 126, 126],  /* 火 */
    [246, 202, 104],  /* 土 */
    [226, 236, 252],  /* 金 */
    [96, 164, 255]    /* 水 */
  ];

  /* ---------------- 스프라이트 캐시 ---------------- */
  function hexA(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  function glowSprite(c) {
    var s = 72, cn = document.createElement('canvas');
    cn.width = cn.height = s;
    var g = cn.getContext('2d');
    var grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.11, hexA(c, 0.95));
    grd.addColorStop(0.28, hexA(c, 0.24));
    grd.addColorStop(0.58, hexA(c, 0.045));
    grd.addColorStop(1, hexA(c, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    return cn;
  }
  var SPR = {};
  function sprite(c) {
    var k = c[0] + '_' + c[1] + '_' + c[2];
    if (!SPR[k]) SPR[k] = glowSprite(c);
    return SPR[k];
  }
  /* 노드 한 점을 못 박듯 선명하게 만드는 흰 심지 스프라이트 */
  var SPR_CORE = null;
  function coreSprite() {
    if (SPR_CORE) return SPR_CORE;
    var s = 32, cn = document.createElement('canvas');
    cn.width = cn.height = s;
    var g = cn.getContext('2d');
    var grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.36, 'rgba(255,255,255,.92)');
    grd.addColorStop(0.62, 'rgba(210,240,255,.36)');
    grd.addColorStop(1, 'rgba(180,230,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    SPR_CORE = cn;
    return cn;
  }

  var TXT = {};
  function textSprite(text, size, c, font, glow) {
    var key = text + '|' + size + '|' + c.join(',') + '|' + font + '|' + glow;
    if (TXT[key]) return TXT[key];
    var cn = document.createElement('canvas');
    var g = cn.getContext('2d');
    var f = size + 'px ' + font;
    g.font = f;
    var pad = Math.ceil(size * 0.9);
    var tw = Math.ceil(g.measureText(text).width) + pad * 2;
    var th = Math.ceil(size * 1.9) + pad;
    cn.width = tw; cn.height = th;
    g = cn.getContext('2d');
    g.font = f;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (glow) {
      g.shadowColor = hexA(c, 0.95);
      g.shadowBlur = size * 0.85;
      g.fillStyle = hexA(c, 1);
      g.fillText(text, tw / 2, th / 2);
      g.shadowBlur = size * 0.35;
      g.fillText(text, tw / 2, th / 2);
    }
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.fillText(text, tw / 2, th / 2);
    TXT[key] = { c: cn, w: tw, h: th };
    return TXT[key];
  }

  /* ---------------- 두뇌 생성 ---------------- */
  var MAX_N = 0, HEMI_N = 0, nodes = [], edges = [], pulses = [];
  var state = {
    density: 1, densityT: 1,
    speed: 1, speedT: 1,
    vi: 3,
    energy: 0, energyT: 0,
    yaw: 0.5, pitch: -0.12, vyaw: 0, vpitch: 0,
    auto: 0.11, lastTouch: -1e9,
    shock: []
  };
  var focus = { lobe: null, t: 0 };
  var cam = { dist: 3.5, fov: 3.6 };

  function fibHemisphere(n, sign) {
    var out = [];
    for (var k = 0; k < n; k++) {
      var y0 = 1 - (k + 0.5) / n * 2;
      var rr = Math.sqrt(Math.max(0, 1 - y0 * y0));
      var th = k * 2.3999632297 + (sign > 0 ? 1.9 : 0);
      var dx = Math.cos(th) * rr, dy = y0, dz = Math.sin(th) * rr;
      var phi = Math.asin(Math.max(-1, Math.min(1, dy)));

      /* 피질 주름 — 낮은 주파수의 굴곡으로 두뇌 실루엣을 만든다 */
      var fold = 1
        + 0.075 * Math.sin(5.5 * th + 2.4 * Math.sin(2.2 * phi))
        + 0.045 * Math.cos(4.2 * phi + 0.7)
        + 0.022 * Math.sin(9.0 * th + 1.3);

      var RX = 0.405, RY = 0.475, RZ = 0.680;
      var x = dx * RX * fold;
      var y = dy * RY * fold;
      var z = dz * RZ * fold;

      /* 앞머리 둥글게, 아래쪽 평평하게(측두엽 밑면), 관자놀이 볼록 */
      if (z > 0.10) y *= 1 - 0.05 * (z / RZ);
      if (y < -0.12) y = -0.12 + (y + 0.12) * 0.66;
      if (y < 0.10 && Math.abs(z) < 0.42) x *= 1.07;
      if (y > 0.28) x *= 0.95;

      x += sign * 0.335;
      y += 0.045;

      /* 대뇌종렬 — 중앙에 세로 틈을 만든다 */
      if (Math.abs(x) < 0.085) x = sign * (0.085 + Math.abs(x) * 0.55);

      out.push([x, y, z]);
    }
    return out;
  }

  function lobeOf(x, y, z) {
    if (z > 0.24) return '전두엽';
    if (z < -0.26) return '후두엽';
    if (Math.abs(x) > 0.52) return '측두엽';
    if (y > 0.20) return '두정엽';
    return '변연계';
  }

  function build() {
    nodes = []; edges = []; pulses = [];
    var HEMI = W < 520 ? 225 : 290;

    /* 대뇌 반구 */
    [-1, 1].forEach(function (sgn) {
      fibHemisphere(HEMI, sgn).forEach(function (p) {
        var lo = lobeOf(p[0], p[1], p[2]);
        nodes.push({
          x: p[0], y: p[1], z: p[2],
          col: LOBE_COLOR[lo], lobe: lo,
          r: 0.014 + Math.random() * 0.009,
          birth: Math.random() * 0.62,
          act: 0
        });
      });
    });
    HEMI_N = HEMI;

    /* 소뇌 */
    for (var h = 0; h < 2; h++) {
      var sgn2 = h ? 1 : -1;
      for (var k = 0; k < 42; k++) {
        var y0 = 1 - (k + 0.5) / 42 * 2;
        var rr = Math.sqrt(Math.max(0, 1 - y0 * y0));
        var th = k * 2.399963 + 0.7;
        var fold = 1 + 0.075 * Math.sin(9 * th + 4 * y0);
        nodes.push({
          x: sgn2 * 0.235 + Math.cos(th) * rr * 0.215 * fold,
          y: -0.335 + y0 * 0.150 * fold,
          z: -0.505 + Math.sin(th) * rr * 0.180 * fold,
          col: LOBE_COLOR['소뇌'], lobe: '소뇌',
          r: 0.011 + Math.random() * 0.006,
          birth: 0.45 + Math.random() * 0.3,
          act: 0
        });
      }
    }
    /* 뇌간 */
    for (var i = 0; i < 16; i++) {
      var t = i / 15;
      nodes.push({
        x: 0.015 * Math.sin(t * 4),
        y: -0.30 - t * 0.34,
        z: -0.10 + t * 0.13,
        col: LOBE_COLOR['뇌간'], lobe: '뇌간',
        r: 0.012,
        birth: 0.3 + t * 0.45,
        act: 0
      });
    }

    MAX_N = nodes.length;

    /* 시냅스 — 근접 노드 연결 */
    var n = nodes.length;
    for (var a = 0; a < n; a++) {
      var na = nodes[a];
      if (na.lobe === '뇌간') continue;
      var best = [];
      for (var b = 0; b < n; b++) {
        if (a === b) continue;
        var nb = nodes[b];
        if (nb.lobe === '뇌간' && na.lobe !== '뇌간') continue;
        var dx = na.x - nb.x, dy = na.y - nb.y, dz = na.z - nb.z;
        var d2 = dx * dx + dy * dy + dz * dz;
        var lim = na.lobe === '소뇌' ? 0.055 : 0.13;
        if (d2 < lim) best.push([d2, b]);
      }
      best.sort(function (p, q) { return p[0] - q[0]; });
      var lim2 = na.lobe === '소뇌' ? 3 : 2;
      for (var c = 0; c < Math.min(lim2, best.length); c++) {
        if (best[c][1] < a) continue;
        edges.push({
          a: a, b: best[c][1],
          birth: Math.max(na.birth, nodes[best[c][1]].birth) + Math.random() * 0.04,
          ph: Math.random() * TAU, gold: false
        });
      }
    }

    /* 오행 코어 → 피질 연결 (금빛 시냅스) */
    var coreIdx = [];
    for (var e = 0; e < 5; e++) {
      nodes.push({
        x: 0, y: 0, z: 0, core: e,
        col: CORE_COLOR[e], lobe: '오행 코어',
        r: 0.029, birth: 0.0, act: 1
      });
      coreIdx.push(nodes.length - 1);
    }
    /* 중심핵 */
    nodes.push({ x: 0, y: 0, z: 0, core: -1, col: [255, 236, 190], lobe: '오행 코어', r: 0.023, birth: 0, act: 1 });
    MAX_N = nodes.length;

    for (var ci = 0; ci < coreIdx.length; ci++) {
      for (var q = 0; q < 9; q++) {
        var tgt = Math.floor(Math.random() * (nodes.length - 6));
        if (nodes[tgt].lobe === '뇌간') continue;
        edges.push({ a: coreIdx[ci], b: tgt, birth: 0.5, ph: Math.random() * TAU, gold: true });
      }
      edges.push({ a: coreIdx[ci], b: coreIdx[(ci + 1) % 5], birth: 0, ph: 0, gold: true });
    }
  }

  /* ---------------- 크기 --------------
     배경 영상·이미지 속 '유리 챔버 안 두뇌'의 자리·크기에 3D 두뇌를 정확히 맞춘다.
     배경은 object-fit:cover + object-position:50% 46% 로 그려지므로,
     이미지 좌표(0~1) → 화면 좌표를 그대로 계산해 쓴다. */
  var BG = { w: 1280, h: 720, px: 0.5, py: 0.46 };   /* 배경 미디어는 16:9(1440×810) 유지 — 비율이 바뀌면 CHAMBER 값도 다시 잰다 */
  /* background(datacenter-bg.jpg)에서 잰 유리 챔버 안 두뇌 실루엣
     x 527~754 (폭 227), y 194~380 (뇌간 끝 포함) → 중심 (0.5004, 0.3986) */
  var CHAMBER = { cx: 0.5004, cy: 0.3986, w: 0.1774 };
  var FIT = 1.05;

  function bgPoint(nx, ny) {
    var sc = Math.max(W / BG.w, H / BG.h);
    var rw = BG.w * sc, rh = BG.h * sc;
    return { x: (W - rw) * BG.px + nx * rw, y: (H - rh) * BG.py + ny * rh, s: sc };
  }

  /* 모델 실루엣의 화면 좌표 경계(정면 기준) — 챔버 안 두뇌에 맞춰 넣을 때 쓴다 */
  function modelBounds() {
    var sy = state.yaw, sp = state.pitch;
    state.yaw = 0; state.pitch = 0;
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, i;
    for (i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      if (nd.core !== undefined) continue;
      var q = proj(nd.x, nd.y, nd.z);
      if (q.x < minX) minX = q.x;
      if (q.x > maxX) maxX = q.x;
      if (q.y < minY) minY = q.y;
      if (q.y > maxY) maxY = q.y;
    }
    state.yaw = sy; state.pitch = sp;
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
  }

  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(240, Math.round(r.width));
    H = Math.max(200, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';

    var bp = bgPoint(CHAMBER.cx, CHAMBER.cy);
    var targetW = CHAMBER.w * BG.w * bp.s * FIT;
    cx = bp.x; cy = bp.y;
    pxF = Math.min(W * 0.335, H * 0.385);
    /* 폭을 맞추고 → 중심을 다시 맞추는 계산을 두 번 돌려 챔버 중앙에 정확히 앉힌다 */
    for (var it = 0; it < 2; it++) {
      var b = modelBounds();
      if (!(b.w > 1)) break;
      pxF *= targetW / b.w;
      b = modelBounds();
      cx += bp.x - b.x;
      cy += bp.y - b.y;
    }
    ringK = Math.min(1.02, (W / 2 - 6) / (pxF * 2.18));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------------- 투영 ---------------- */
  /* VST — 배경 그림 속 두뇌(세로/가로 ≈ 0.82)에 맞춰 모델을 세로로 살짝 늘린다 */
  var VST = 1.05;
  function proj(x, y, z) {
    var cyw = Math.cos(state.yaw), syw = Math.sin(state.yaw);
    var X = x * cyw - z * syw;
    var Z = x * syw + z * cyw;
    var cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    var Y = (y * cp - Z * sp) * VST;
    var Z2 = y * sp + Z * cp;
    var d = cam.dist + Z2;
    var s = cam.fov / Math.max(0.9, d) * pxF;
    return { x: cx + X * s, y: cy - Y * s, s: s, z: Z2, d: d };
  }

  /* ---------------- 궤도 ---------------- */
  var FONT_KO = "Pretendard, -apple-system, 'Apple SD Gothic Neo', system-ui, sans-serif";
  var FONT_HAN = "Hahmlet, 'Noto Serif KR', serif";

  var RINGS = [
    {
      r: 1.78, tilt: 0.36, tiltZ: -0.34, yOff: 0.06, speed: 0.105, minV: 1, vis: 1, stag: 7,
      col: [130, 205, 255], size: 11.5, font: FONT_KO, glow: true,
      items: ['용신', '대운', '세운', '식신', '정재', '비견', '12운성', '물상', '신강', '공망', '조후', '억부', '격국', '통관', '병약', '월령']
    },
    {
      r: 2.12, tilt: 0.46, tiltZ: 0.40, yOff: -0.04, speed: -0.072, minV: 0, vis: 1, stag: 10,
      col: [242, 200, 118], size: 13, font: FONT_HAN, glow: true,
      items: ['甲子', '乙丑', '丙午', '丁未', '壬申', '木火土金水', '己卯', '庚辰', '辛亥', '癸酉', '戊寅', '庚午', '丁卯', '癸未']
    },
    {
      r: 1.24, tilt: 0.26, tiltZ: 0.64, yOff: 0.02, speed: 0.165, minV: 2, vis: 1, stag: 6,
      col: [104, 226, 196], size: 9.5, font: "'Barlow Condensed', ui-monospace, monospace", glow: true,
      items: ['216/216', '102.5h', '198', '×12', '5,025', '60갑자', '8글자', '10인', '24절기', '17분야']
    }
  ];

  function ringPos(ring, ang) {
    var x = Math.cos(ang) * ring.r * ringK;
    var z = Math.sin(ang) * ring.r * ringK;
    var y = 0;
    var ct = Math.cos(ring.tilt), st = Math.sin(ring.tilt);
    var y1 = y * ct - z * st, z1 = y * st + z * ct;
    y = y1; z = z1;
    var cz = Math.cos(ring.tiltZ), sz = Math.sin(ring.tiltZ);
    var x2 = x * cz - y * sz, y2 = x * sz + y * cz;
    return [x2, y2 + ring.yOff, z];
  }

  /* ---------------- 별 ---------------- */
  var STARS = [];
  for (var si = 0; si < 110; si++) {
    var sd = Math.random() * 2 * Math.PI;
    var sp2 = Math.acos(2 * Math.random() - 1);
    STARS.push({
      x: Math.sin(sp2) * Math.cos(sd) * 3.2,
      y: Math.cos(sp2) * 3.0,
      z: Math.sin(sp2) * Math.sin(sd) * 3.2,
      p: Math.random() * TAU, s: 0.6 + Math.random() * 1.3
    });
  }

  /* ---------------- 렌더 ---------------- */
  var last = 0, tick = 0, raf = 0, running = true, hudT = 0;

  function edgeBuckets() {
    return [{ a: 0.15, p: [] }, { a: 0.24, p: [] }, { a: 0.36, p: [] }, { a: 0.52, p: [] }];
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running) return;
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick += dt;
    dtSafe = dt;

    /* 이징 */
    state.density += (state.densityT - state.density) * Math.min(1, dt * 2.4);
    state.speed += (state.speedT - state.speed) * Math.min(1, dt * 2.0);
    state.energy += (state.energyT - state.energy) * Math.min(1, dt * 1.6);
    state.energyT *= (1 - Math.min(1, dt * 0.35));
    focus.t *= (1 - Math.min(1, dt * 0.75));

    /* 회전 */
    var idle = (performance.now() - state.lastTouch) / 1000;
    var autoW = idle > 1.6 ? Math.min(1, (idle - 1.6) / 1.5) : 0;
    state.yaw += (state.vyaw + state.auto * autoW) * dt * (0.75 + state.speed * 0.35);
    state.pitch += state.vpitch * dt;
    state.pitch += (Math.sin(tick * 0.31) * 0.035 - state.pitch) * dt * 0.35;
    state.vyaw *= (1 - Math.min(1, dt * 2.6));
    state.vpitch *= (1 - Math.min(1, dt * 2.6));

    draw(now);
  }

  function draw(now) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    /* --- 성진 --- */
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < STARS.length; i++) {
      var st = STARS[i];
      var q = proj(st.x, st.y, st.z);
      if (q.d < 0.4) continue;
      var tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tick * 1.3 + st.p));
      ctx.globalAlpha = tw * 0.16;
      var sc = st.s * 1.9 * (q.s / pxF);
      ctx.drawImage(sprite([190, 220, 255]), q.x - sc, q.y - sc, sc * 2, sc * 2);
    }

    /* --- 성운 (배경을 가리지 않을 만큼만) --- */
    var g1 = ctx.createRadialGradient(cx - W * 0.14, cy - H * 0.10, 0, cx - W * 0.14, cy - H * 0.10, Math.max(W, H) * 0.55);
    g1.addColorStop(0, 'rgba(30,80,180,' + (0.05 + state.energy * 0.06) + ')');
    g1.addColorStop(1, 'rgba(30,80,180,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(cx + W * 0.20, cy + H * 0.22, 0, cx + W * 0.20, cy + H * 0.22, Math.max(W, H) * 0.5);
    g2.addColorStop(0, 'rgba(20,140,170,' + (0.04 + state.energy * 0.05) + ')');
    g2.addColorStop(1, 'rgba(20,140,170,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    /* --- 궤도 경로 --- */
    drawOrbitPaths();

    /* --- 궤도(뒤) --- */
    tickRings = collectRings();
    drawRings(-1);

    /* --- 챔버 뒤광 · 두뇌 외곽 윤곽 --- */
    drawChamberGlow();
    drawSilhouette();

    /* --- 시냅스 --- */
    var buckets = edgeBuckets();
    var goldBucket = { a: 0.34, p: [] };
    var act = state.density;
    var spd = 0.5 + state.speed;

    for (var e = 0; e < edges.length; e++) {
      var ed = edges[e];
      if (ed.birth > act) continue;
      var na = nodes[ed.a], nb = nodes[ed.b];
      var pa = proj(na.x, na.y, na.z), pb = proj(nb.x, nb.y, nb.z);
      var depth = (pa.d + pb.d) * 0.5;
      var k = depth < 3.05 ? 3 : depth < 3.45 ? 2 : depth < 3.9 ? 1 : 0;
      if (ed.gold) { goldBucket.p.push(pa, pb); continue; }
      buckets[k].p.push(pa, pb);
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    for (var bi = 0; bi < buckets.length; bi++) {
      var B = buckets[bi];
      if (!B.p.length) continue;
      ctx.beginPath();
      for (var j = 0; j < B.p.length; j += 2) {
        ctx.moveTo(B.p[j].x, B.p[j].y);
        ctx.lineTo(B.p[j + 1].x, B.p[j + 1].y);
      }
      ctx.strokeStyle = 'rgba(118,206,255,' + B.a + ')';
      ctx.lineWidth = 0.7 + bi * 0.24;
      ctx.stroke();
    }
    if (goldBucket.p.length) {
      ctx.beginPath();
      for (var gj = 0; gj < goldBucket.p.length; gj += 2) {
        ctx.moveTo(goldBucket.p[gj].x, goldBucket.p[gj].y);
        ctx.lineTo(goldBucket.p[gj + 1].x, goldBucket.p[gj + 1].y);
      }
      ctx.strokeStyle = 'rgba(246,202,110,.3)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }

    /* --- 노드 --- */
    var nAct = 0;
    for (var n = 0; n < nodes.length; n++) {
      var nd = nodes[n];
      var on = nd.birth <= act ? 1 : 0;
      nd.act += (on - nd.act) * 0.12;
      if (nd.act < 0.02) continue;
      nAct++;

      var px, py, ps;
      if (nd.core !== undefined) {
        /* 오행 코어 — 자체 회전 */
        var base = nd.core >= 0 ? (nd.core * TAU / 5 + tick * 0.55) : 0;
        var rad = nd.core >= 0 ? 0.155 : 0.0;
        var cyr = tick * 0.4;
        var wx = Math.cos(base) * rad;
        var wy = Math.sin(base) * rad * 0.55;
        var wz = Math.sin(base) * rad * 0.35 + (nd.core >= 0 ? 0.02 : 0);
        var cr = Math.cos(cyr), sr = Math.sin(cyr);
        var rx = wx * cr - wz * sr, rz = wx * sr + wz * cr;
        var p = proj(rx, wy, rz);
        px = p.x; py = p.y; ps = p.s;
      } else {
        var pp = proj(nd.x, nd.y, nd.z);
        px = pp.x; py = pp.y; ps = pp.s;
      }

      var depthA = Math.max(0.12, Math.min(1.15, (4.95 - (cam.dist + (nd.z || 0))) / 2.0));
      var pulse = nd.core !== undefined
        ? 1 + 0.25 * Math.sin(tick * 2.2 + (nd.core || 0))
        : 1 + 0.18 * Math.sin(tick * 1.4 + n);
      var size = nd.r * ps * (2.85 + state.energy * 1.05) * pulse;
      if (focus.lobe && nd.lobe === focus.lobe) size *= 1 + focus.t * 1.1;
      ctx.globalAlpha = Math.min(1, nd.act * depthA * (0.58 + state.energy * 0.24) * (focus.lobe && nd.lobe === focus.lobe ? 1 + focus.t * 0.5 : 1));
      var spr = sprite(nd.col);
      ctx.drawImage(spr, px - size, py - size, size * 2, size * 2);
      /* 흰 심지 — 노드 하나하나가 못 박히듯 선명하게 */
      var cs = Math.max(0.45, size * 0.22);
      ctx.globalAlpha = Math.min(1, nd.act * depthA * 0.4);
      ctx.drawImage(coreSprite(), px - cs, py - cs, cs * 2, cs * 2);
    }

    /* --- 빛 입자 --- */
    ctx.globalCompositeOperation = 'lighter';
    var want = Math.floor((edges.length * 0.012 + state.energy * 46) * (0.4 + state.speed));
    while (pulses.length < want) {
      var pick = edges[Math.floor(Math.random() * edges.length)];
      if (!pick || pick.birth > act) continue;
      pulses.push({ e: pick, t: 0, sp: 0.45 + Math.random() * 0.75, rev: Math.random() < 0.5 });
    }
    for (var pi = pulses.length - 1; pi >= 0; pi--) {
      var pu = pulses[pi];
      pu.t += dtSafe * pu.sp * (0.7 + state.speed * 0.9);
      if (pu.t >= 1) { pulses.splice(pi, 1); continue; }
      var A = nodes[pu.e.a], Bn = nodes[pu.e.b];
      var t0 = pu.rev ? 1 - pu.t : pu.t;
      var wx2 = A.x + (Bn.x - A.x) * t0;
      var wy2 = A.y + (Bn.y - A.y) * t0;
      var wz2 = A.z + (Bn.z - A.z) * t0;
      var q2 = proj(wx2, wy2, wz2);
      var sz = Math.max(1.1, 2.6 * (q2.s / pxF));
      ctx.globalAlpha = Math.sin(pu.t * Math.PI) * 0.95;
      ctx.drawImage(sprite(pu.e.gold ? [255, 220, 140] : [180, 240, 255]), q2.x - sz, q2.y - sz, sz * 2, sz * 2);
    }

    /* --- 궤도(앞) --- */
    drawRings(1);

    /* --- 충격파 --- */
    for (var sh = state.shock.length - 1; sh >= 0; sh--) {
      var s2 = state.shock[sh];
      s2.t += dtSafe;
      if (s2.t > s2.life) { state.shock.splice(sh, 1); continue; }
      var k2 = s2.t / s2.life;
      ctx.globalAlpha = (1 - k2) * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, k2 * pxF * 2.2, 0, TAU);
      ctx.strokeStyle = s2.gold ? 'rgba(242,196,99,1)' : 'rgba(90,220,255,1)';
      ctx.lineWidth = 2.2 * (1 - k2) + 0.4;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    /* HUD */
    hudT += dtSafe;
    if (hudT > 0.22) {
      hudT = 0;
      var hn = document.getElementById('hudNodes');
      if (hn) hn.textContent = 'NODES ' + String(nAct).padStart(3, '0') + ' · LINKS ' + String(Math.floor(edges.length * act)).padStart(4, '0');
    }
  }

  var dtSafe = 0.016;

  function collectRings() {
    var items = [];
    for (var ri = 0; ri < RINGS.length; ri++) {
      var ring = RINGS[ri];
      var target = ring.minV <= state.vi ? 1 : 0;
      ring.vis += (target - ring.vis) * 0.055;
      if (ring.vis < 0.02) continue;
      var n = ring.items.length;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * TAU + tick * ring.speed * (0.5 + state.speed) + ri * 1.7;
        var pos = ringPos(ring, a);
        var q = proj(pos[0], pos[1], pos[2]);
        var edgeFade =
          (1 - sm(0.74, 1.0, Math.abs(q.x - cx) / (W / 2))) *
          (1 - sm(0.80, 1.02, Math.abs(q.y - cy) / (H / 2)));
        var depth = Math.max(0.42, Math.min(1, (q.d - 2.15) / 2.0));
        var alpha = (q.z >= 0 ? 1 : 0.72) * depth * edgeFade * 1.22 * ring.vis;
        if (alpha > 1) alpha = 1;
        if (alpha < 0.05) continue;
        var sc = q.s / pxF;
        var sz = Math.max(9, Math.min(20, Math.round(ring.size * (0.82 + 0.30 * depth))));
        var tsp = textSprite(ring.items[i], sz, ring.col, ring.font, ring.glow);
        var w = tsp.w, h = tsp.h;
        var py = q.y + ((i % 2) ? 1 : -1) * (ring.stag || 0) * (0.55 + depth * 0.7);
        items.push({ side: q.z >= 0 ? 1 : 0, alpha: alpha, tsp: tsp, x: q.x, y: py, w: w, h: h });
      }
    }
    /* 앞쪽·진한 것부터 자리를 잡고, 겹치는 글자는 이번 프레임에서 숨긴다 */
    items.sort(function (p, q2) { return (q2.side - p.side) || (q2.alpha - p.alpha); });
    var chosen = [], rects = [];
    var brx = pxF * 0.82, bry = pxF * 0.70;
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      /* 두뇌 몸통 위에 걸친 글자는 흐리게 */
      var inBrain = Math.pow((it.x - cx) / brx, 2) + Math.pow((it.y - cy) / bry, 2) < 1;
      if (inBrain) { it.alpha *= 0.14; chosen.push(it); continue; }
      var rw = it.w * 0.86, rh = it.h * 0.34;
      var rx = it.x - rw / 2, ry = it.y - rh / 2;
      var bad = false;
      for (var m = 0; m < rects.length; m++) {
        var o = rects[m];
        if (rx < o.x + o.w + 1 && rx + rw + 1 > o.x && ry < o.y + o.h && ry + rh > o.y) { bad = true; break; }
      }
      if (bad) { it.alpha *= 0.34; chosen.push(it); continue; }
      rects.push({ x: rx, y: ry, w: rw, h: rh });
      chosen.push(it);
    }
    return chosen;
  }

  /* 유리 챔버 뒤광 — 3D 두뇌가 챔버 안에 또렷이 떠 있는 느낌 */
  function drawChamberGlow() {
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(cx, cy, pxF * 0.10, cx, cy, pxF * 1.34);
    g.addColorStop(0, 'rgba(120,190,255,' + (0.10 + state.energy * 0.09) + ')');
    g.addColorStop(0.5, 'rgba(80,150,255,' + (0.04 + state.energy * 0.04) + ')');
    g.addColorStop(1, 'rgba(40,95,205,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /* 반구별 외곽 윤곽 — 노드가 퍼진 테두리를 각도 구간별 최대 반경으로 이어 그린다 */
  var RIM_BINS = 48, rimBuf = [], rimFill = [], rimSmooth = [];

  function drawSilhouette() {
    if (!HEMI_N) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    for (var h = 0; h < 2; h++) {
      var hc = proj((h ? 1 : -1) * 0.335, 0.045, 0);
      var i, b;
      rimBuf.length = RIM_BINS; rimFill.length = 0; rimSmooth.length = 0;
      for (b = 0; b < RIM_BINS; b++) rimBuf[b] = 0;
      var n0 = h * HEMI_N;
      for (i = n0; i < n0 + HEMI_N; i += 2) {
        var nd = nodes[i];
        if (nd.birth > state.density) continue;
        var q = proj(nd.x, nd.y, nd.z);
        var dx = q.x - hc.x, dy = q.y - hc.y;
        var rr = Math.sqrt(dx * dx + dy * dy);
        var ang = Math.atan2(dy, dx) + Math.PI;
        b = Math.floor(ang / TAU * RIM_BINS) % RIM_BINS;
        if (rr > rimBuf[b]) rimBuf[b] = rr;
      }
      var cnt = 0;
      for (b = 0; b < RIM_BINS; b++) if (rimBuf[b] > 0) cnt++;
      if (cnt < 10) continue;
      for (b = 0; b < RIM_BINS; b++) {
        if (rimBuf[b] > 0) { rimFill.push(rimBuf[b]); continue; }
        var lo = 1, hi = 1;
        while (rimBuf[(b - lo + RIM_BINS * 2) % RIM_BINS] === 0 && lo < RIM_BINS) lo++;
        while (rimBuf[(b + hi) % RIM_BINS] === 0 && hi < RIM_BINS) hi++;
        var va = rimBuf[(b - lo + RIM_BINS * 2) % RIM_BINS], vb = rimBuf[(b + hi) % RIM_BINS];
        rimFill.push((va * hi + vb * lo) / (lo + hi));
      }
      for (b = 0; b < RIM_BINS; b++) {
        var sum = 0;
        for (var k = -2; k <= 2; k++) sum += rimFill[(b + k + RIM_BINS) % RIM_BINS];
        rimSmooth.push(sum / 5);
      }
      ctx.beginPath();
      for (b = 0; b <= RIM_BINS; b++) {
        var idx = b % RIM_BINS;
        var a2 = idx / RIM_BINS * TAU - Math.PI;
        var x = hc.x + Math.cos(a2) * rimSmooth[idx];
        var y = hc.y + Math.sin(a2) * rimSmooth[idx];
        if (b === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.18 + focus.t * 0.12;
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(80,170,255,.5)';
      ctx.stroke();
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(186,236,255,.66)';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawOrbitPaths() {
    ctx.globalCompositeOperation = 'lighter';
    for (var ri = 0; ri < RINGS.length; ri++) {
      var ring = RINGS[ri];
      if (ring.vis < 0.05) continue;
      ctx.beginPath();
      for (var k = 0; k <= 72; k++) {
        var a = k / 72 * TAU;
        var pos = ringPos(ring, a);
        var q = proj(pos[0], pos[1], pos[2]);
        if (k === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
      }
      ctx.setLineDash([2, 7]);
      ctx.strokeStyle = 'rgba(' + ring.col[0] + ',' + ring.col[1] + ',' + ring.col[2] + ',' + (0.16 * ring.vis) + ')';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawRingSide(list, side) {
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.side !== side) continue;
      ctx.globalAlpha = it.alpha * (side ? 1 : 0.82);
      ctx.drawImage(it.tsp.c, it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
    }
  }

  function drawRings(side) {
    drawRingSide(tickRings, side);
  }
  var tickRings = [];

  function sm(a, b, x) {
    var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  /* ---------------- 상호작용 ---------------- */
  var drag = null;
  function onDown(ev) {
    var t = ev.touches ? ev.touches[0] : ev;
    drag = { x: t.clientX, y: t.clientY, lx: t.clientX, ly: t.clientY, moved: 0 };
    state.lastTouch = performance.now();
  }
  function onMove(ev) {
    if (!drag) return;
    var t = ev.touches ? ev.touches[0] : ev;
    var dx = t.clientX - drag.lx, dy = t.clientY - drag.ly;
    drag.lx = t.clientX; drag.ly = t.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    state.yaw -= dx * 0.0075;
    state.pitch = Math.max(-0.85, Math.min(0.85, state.pitch + dy * 0.0055));
    state.vyaw = -dx * 0.22;
    state.vpitch = dy * 0.10;
    state.lastTouch = performance.now();
    if (ev.cancelable && ev.type === 'touchmove') ev.preventDefault();
  }
  function onUp(ev) {
    if (!drag) return;
    if (drag.moved < 8) tapHandler(drag);
    drag = null;
    state.lastTouch = performance.now();
  }

  function tapHandler(d) {
    var rc = cv.getBoundingClientRect();
    var mx = d.x - rc.left, my = d.y - rc.top;
    var best = null, bd = 1e9;
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      if (nd.core !== undefined) continue;
      if (nd.birth > state.density) continue;
      var q = proj(nd.x, nd.y, nd.z);
      var dd = (q.x - mx) * (q.x - mx) + (q.y - my) * (q.y - my);
      if (dd < bd) { bd = dd; best = nd; }
    }
    if (best && bd < 900) {
      var el = document.getElementById('hudLobe');
      if (el) {
        el.textContent = best.lobe + ' · ' + (best.lobe === '소뇌' ? '균형·기억 정리' : best.lobe === '뇌간' ? '생명 리듬' : best.lobe === '변연계' ? '기억피질 · 정서' : '연산 노드');
      }
      ping('cyan', 0.5);
    }
  }

  cv.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  cv.addEventListener('touchstart', onDown, { passive: true });
  cv.addEventListener('touchmove', onMove, { passive: false });
  cv.addEventListener('touchend', onUp);

  /* ---------------- 공개 API ---------------- */
  function stats() {
    var n = 0, e = 0, d = state.densityT;
    for (var i = 0; i < nodes.length; i++) if (nodes[i].birth <= d) n++;
    for (var j = 0; j < edges.length; j++) if (edges[j].birth <= d) e++;
    return { nodes: n, links: e };
  }

  function setVersion(v) {
    state.densityT = v.density;
    state.speedT = v.speed;
    if (typeof v.vi === 'number') state.vi = v.vi;
  }
  function ping(kind, strength) {
    state.shock.push({ t: 0, life: kind === 'gold' ? 1.15 : 0.8, gold: kind === 'gold' });
    state.energyT = Math.max(state.energyT, strength === undefined ? 0.6 : strength);
  }
  function focusLobe(name) { focus.lobe = name; focus.t = 1; }
  function surge(level) { state.energyT = Math.max(state.energyT, level); }

  /* 화면에 보일 때만 렌더 */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      running = es[0].isIntersecting;
      if (running) last = 0;
    }, { threshold: 0.02 }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) last = 0;
  });

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { resize(); }, 120);
  });

  resize();
  build();
  resize();
  raf = requestAnimationFrame(frame);

  window.SAGE_BRAIN = { setVersion: setVersion, ping: ping, surge: surge, resize: resize, focus: focusLobe, stats: stats,
    /* 배치 검수용: 캔버스 중심·배율·모델 실루엣 경계(화면 px) */
    probe: function () { return { W: W, H: H, cx: cx, cy: cy, pxF: pxF, ringK: ringK, bounds: modelBounds(), chamber: bgPoint(CHAMBER.cx, CHAMBER.cy) }; } };
})();
