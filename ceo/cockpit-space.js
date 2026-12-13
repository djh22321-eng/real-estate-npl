/* ══════════════════════════════════════════════════════════════════════════
   라노 CEO 관제실 · 함교 창밖 1인칭 우주 항해 (cockpit-space.js) — 2026-12-13
   · 함교 아치 유리창 안쪽, 세이지 두뇌·LLANO 로고·13개 버튼 '뒤'에서
     정중앙 소실점으로부터 별빛이 사방으로 쏟아져 나가는 1인칭 항해.
   · 2026-12-13 (2차) 대표님 지시 — "화면이 조금 더 밝았으면" · "지구본이 매우 선명하거든, 푸르르고"
     · 창밖 배경: 검정 비네트를 걷고 밝은 은하수·빛나는 성운·푸른 별먼지로
     · 천체: 생성형 그림 대신 **실사 텍스처를 구(球)로 구운 WebP** (지구는 NASA Blue Marble +
       흰 구름 + 바다 반사광 + 푸른 대기 후광) → 창밖이 사진처럼 또렷하고 밝습니다.
     · 배치: 수·금·지·화·목·토·천·해·명 순서의 원근감 — 가까운 지구·달·화성은 크고 선명하게,
       먼 외행성은 실제 거리 순서대로 작고 아득하게(투명도·빛 번짐·패럴랙스 속도 차등).
   · 중앙 두뇌·로고·버튼·비서를 가리지 않도록 z-index(맨 뒤) + 좌우 레인 배치.
   · 탭이 가려지면 requestAnimationFrame 을 멈춥니다 (저사양 배터리 배려).
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__CPK_SPACE) return;
  window.__CPK_SPACE = true;

  var doc = document;
  var TAU = Math.PI * 2;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ── 0. 작은 도구들 ─────────────────────────────────────────────── */
  function cv(w, h) {
    var c = doc.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function rng(seed) {
    var s = (seed || 7) >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* 구(球) 음영 — 빛이 오는 쪽은 밝게, 반대쪽 어깨는 밤처럼 어둡게.
     반지름의 1.6배 거리에서 어두워지므로 행성이 '공'처럼 보입니다. */
  function sphereShade(x, cx, cy, r, lx, ly, k) {
    k = k == null ? 1 : k;
    var g = x.createRadialGradient(lx, ly, r * 0.02, lx, ly, r * 1.55);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.26 * k).toFixed(3) + ')');
    g.addColorStop(0.16, 'rgba(255,255,255,' + (0.09 * k).toFixed(3) + ')');
    g.addColorStop(0.34, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, 'rgba(0,0,0,' + (0.22 * k).toFixed(3) + ')');
    g.addColorStop(0.74, 'rgba(0,0,0,' + (0.58 * k).toFixed(3) + ')');
    g.addColorStop(0.90, 'rgba(0,0,0,' + (0.86 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(0,0,0,' + (0.95 * k).toFixed(3) + ')');
    x.fillStyle = g; x.fillRect(0, 0, cx * 2, cy * 2 + r * 2);
  }
  /* 가장자리만 살짝 어둡게 — 구의 테두리 */
  function limb(x, cx, cy, r, a) {
    var g = x.createRadialGradient(cx, cy, r * 0.74, cx, cy, r * 1.0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.72, 'rgba(0,0,0,' + (0.16 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(0,0,0,' + (0.55 * a).toFixed(3) + ')');
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  }

  /* ── 1. 행성 텍스처 ─────────────────────────────────────────────
     pad = 행성 원반 지름 / 텍스처 한 변  (고리·대기광 여백은 그 바깥) */

  function texEarth(S) {
    var c = cv(S, S), x = c.getContext('2d');
    var pad = 0.76, d = S * pad, cx = S / 2, cy = S / 2, r = d / 2;
    var rand = rng(20261213);

    /* 대기 헤일로 */
    x.save(); x.globalCompositeOperation = 'lighter';
    var halo = x.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 1.22);
    halo.addColorStop(0, 'rgba(96,170,255,0.42)');
    halo.addColorStop(0.42, 'rgba(84,150,255,0.20)');
    halo.addColorStop(1, 'rgba(70,130,255,0)');
    x.fillStyle = halo; x.beginPath(); x.arc(cx, cy, r * 1.22, 0, TAU); x.fill();
    x.restore();

    x.save();
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();

    /* 바다 */
    var og = x.createLinearGradient(0, cy - r, 0, cy + r);
    og.addColorStop(0, '#0a2f63'); og.addColorStop(0.24, '#0c4a8c');
    og.addColorStop(0.5, '#0f5ea8'); og.addColorStop(0.74, '#0b4b8b');
    og.addColorStop(1, '#082953');
    x.fillStyle = og; x.fillRect(cx - r, cy - r, d, d);
    for (var i = 0; i < 260; i++) {
      x.fillStyle = 'rgba(' + (20 + (rand() * 30 | 0)) + ',' + (95 + (rand() * 60 | 0)) + ',200,' + (0.05 + rand() * 0.08).toFixed(3) + ')';
      x.beginPath(); x.arc(cx - r + rand() * d, cy - r + rand() * d, 3 + rand() * 14, 0, TAU); x.fill();
    }

    /* 육지 — 작은 조각을 많이 겹쳐 자연스러운 해안선 */
    function land(px, py, w, h, n, tone) {
      var cols = tone === 'dry'
        ? ['#7d7442', '#8d7f4b', '#6c6a38', '#9a8a55', '#5f6b36']
        : ['#2c6239', '#367043', '#245530', '#3f7a49', '#2f6b3e'];
      for (var k = 0; k < n; k++) {
        var a = rand() * TAU, rr = rand() * 0.62;
        var ex = cx - r + px * d + Math.cos(a) * w * d * rr;
        var ey = cy - r + py * d + Math.sin(a) * h * d * rr;
        x.fillStyle = cols[(rand() * cols.length) | 0];
        x.globalAlpha = 0.86 + rand() * 0.14;
        x.save(); x.translate(ex, ey); x.rotate((rand() - 0.5) * 1.2);
        x.beginPath(); x.ellipse(0, 0, w * d * (0.16 + rand() * 0.30), h * d * (0.16 + rand() * 0.30), 0, 0, TAU); x.fill();
        x.restore();
      }
    }
    land(0.225, 0.28, 0.075, 0.15, 16, 'green');   /* 북미 */
    land(0.255, 0.52, 0.050, 0.13, 13, 'green');   /* 남미 */
    land(0.250, 0.72, 0.030, 0.09, 8, 'green');
    land(0.520, 0.44, 0.070, 0.15, 18, 'dry');     /* 아프리카 */
    land(0.548, 0.28, 0.055, 0.08, 9, 'dry');
    land(0.500, 0.235, 0.055, 0.055, 9, 'green');  /* 유럽 */
    land(0.638, 0.295, 0.145, 0.110, 24, 'dry');   /* 아시아 */
    land(0.716, 0.415, 0.080, 0.090, 13, 'green');
    land(0.640, 0.180, 0.095, 0.060, 11, 'green');
    land(0.662, 0.475, 0.042, 0.062, 8, 'green');  /* 인도 */
    land(0.732, 0.525, 0.042, 0.042, 7, 'green');  /* 동남아 */
    land(0.828, 0.635, 0.065, 0.055, 10, 'dry');   /* 호주 */
    land(0.360, 0.145, 0.040, 0.040, 6, 'green');  /* 그린란드 */

    /* 극지방 얼음 */
    x.save(); x.filter = 'blur(' + (S * 0.006).toFixed(1) + 'px)';
    x.fillStyle = 'rgba(242,250,255,0.95)';
    x.beginPath(); x.ellipse(cx, cy - r * 0.99, r * 0.86, r * 0.14, 0, 0, TAU); x.fill();
    x.beginPath(); x.ellipse(cx, cy + r * 0.99, r * 0.80, r * 0.16, 0, 0, TAU); x.fill();
    x.restore();

    /* 구름 — 얇은 띠와 소용돌이 */
    x.save(); x.filter = 'blur(' + (S * 0.010).toFixed(1) + 'px)';
    for (var q = 0; q < 46; q++) {
      var cxx = cx - r + rand() * d, cyy = cy - r + rand() * d;
      x.fillStyle = 'rgba(255,255,255,' + (0.16 + rand() * 0.34).toFixed(3) + ')';
      x.save(); x.translate(cxx, cyy); x.rotate((rand() - 0.5) * 0.9);
      x.beginPath(); x.ellipse(0, 0, d * (0.025 + rand() * 0.10), d * (0.006 + rand() * 0.020), 0, 0, TAU); x.fill();
      x.restore();
    }
    for (var b = 0; b < 9; b++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.08 + rand() * 0.14).toFixed(3) + ')';
      x.beginPath(); x.ellipse(cx - r + d * (0.25 + rand() * 0.5), cy - r + d * (0.16 + rand() * 0.7),
        d * (0.10 + rand() * 0.18), d * 0.012, 0, 0, TAU); x.fill();
    }
    x.restore();

    /* 낮 쪽 바다 반사 */
    x.save(); x.globalCompositeOperation = 'lighter';
    var sp = x.createRadialGradient(cx - r * 0.42, cy - r * 0.44, 0, cx - r * 0.42, cy - r * 0.44, r * 0.62);
    sp.addColorStop(0, 'rgba(190,230,255,0.18)');
    sp.addColorStop(1, 'rgba(190,230,255,0)');
    x.fillStyle = sp; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.restore();

    /* 밤 쪽 — 빛 반대편을 확실히 어둡게 */
    sphereShade(x, cx, cy, r, cx - r * 0.46, cy - r * 0.50, 1.06);
    limb(x, cx, cy, r, 0.9);

    /* 대기 테두리 — 낮 쪽 가장자리가 파랗게 빛납니다 */
    x.save();
    x.globalCompositeOperation = 'lighter';
    var rim = x.createRadialGradient(cx - r * 0.30, cy - r * 0.34, r * 0.30, cx, cy, r * 1.02);
    rim.addColorStop(0, 'rgba(120,190,255,0)');
    rim.addColorStop(0.72, 'rgba(120,195,255,0.16)');
    rim.addColorStop(0.93, 'rgba(150,215,255,0.44)');
    rim.addColorStop(1, 'rgba(170,225,255,0)');
    x.fillStyle = rim;
    x.beginPath(); x.arc(cx, cy, r * 1.02, 0, TAU); x.fill();
    x.restore();
    x.restore();  /* clip 해제 */

    return { c: c, pad: pad };
  }

  function texJupiter(S) {
    var c = cv(S, S), x = c.getContext('2d');
    var pad = 0.84, d = S * pad, cx = S / 2, cy = S / 2, r = d / 2;
    var rand = rng(77);
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();
    x.fillStyle = '#d8bd97'; x.fillRect(cx - r, cy - r, d, d);
    var pal = ['#efe0c2', '#cba87c', '#ab7c55', '#e8d4b2', '#9d6942', '#f6ead2', '#c39a6d', '#b98a5f'];
    var y = 0;
    while (y < d) {
      var bh = d * (0.012 + rand() * 0.048);
      x.fillStyle = pal[(rand() * pal.length) | 0];
      x.globalAlpha = 0.45 + rand() * 0.5;
      x.beginPath();
      var wob = d * 0.010 * (rand() - 0.5);
      x.moveTo(cx - r - 6, cy - r + y + wob);
      x.bezierCurveTo(cx - r + d * 0.34, cy - r + y - wob * 2.4, cx - r + d * 0.68, cy - r + y + wob * 3.2, cx + r + 6, cy - r + y + wob);
      x.lineTo(cx + r + 6, cy - r + y + bh + wob);
      x.bezierCurveTo(cx - r + d * 0.68, cy - r + y + bh - wob * 2.0, cx - r + d * 0.34, cy - r + y + bh + wob * 2.4, cx - r - 6, cy - r + y + bh + wob);
      x.closePath(); x.fill();
      y += bh * (0.9 + rand() * 0.45);
    }
    x.globalAlpha = 1;
    x.save(); x.filter = 'blur(' + (S * 0.004).toFixed(1) + 'px)';
    for (var i = 0; i < 110; i++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.03 + rand() * 0.10).toFixed(3) + ')';
      x.beginPath(); x.ellipse(cx - r + rand() * d, cy - r + rand() * d, d * (0.02 + rand() * 0.08), d * 0.008, 0, 0, TAU); x.fill();
    }
    /* 대적점 */
    var sx = cx - r + d * 0.34, sy = cy - r + d * 0.64;
    var sg = x.createRadialGradient(sx, sy, d * 0.004, sx, sy, d * 0.070);
    sg.addColorStop(0, 'rgba(206,104,62,0.95)');
    sg.addColorStop(0.55, 'rgba(176,80,48,0.88)');
    sg.addColorStop(1, 'rgba(150,90,64,0)');
    x.fillStyle = sg; x.beginPath(); x.ellipse(sx, sy, d * 0.078, d * 0.038, 0, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,226,198,0.42)';
    x.beginPath(); x.ellipse(sx, sy, d * 0.056, d * 0.020, 0, 0, TAU); x.fill();
    x.restore();
    sphereShade(x, cx, cy, r, cx - r * 0.44, cy - r * 0.48, 1.0);
    limb(x, cx, cy, r, 0.85);
    x.restore();
    return { c: c, pad: pad };
  }

  /* 토성 — 고리를 뒤/앞으로 나눠 그려 원근을 만듭니다 */
  function texSaturn(S) {
    var c = cv(S, S), x = c.getContext('2d');
    var rp = S * 0.135, cx = S / 2, cy = S / 2;
    var pad = (rp * 2) / S;
    var tilt = -0.28, flat = 0.30;
    var rin = rp * 1.32, rout = rp * 2.42;
    var rand = rng(515);

    function ringBand(back) {
      x.save();
      x.translate(cx, cy); x.rotate(tilt); x.scale(1, flat);
      x.beginPath(); x.arc(0, 0, rout, 0, TAU); x.arc(0, 0, rin, 0, TAU, true); x.clip();
      x.beginPath(); x.rect(-rout, back ? -rout : 0, rout * 2, rout); x.clip();
      var g = x.createRadialGradient(0, 0, rin, 0, 0, rout);
      var a = back ? 0.70 : 0.86;
      g.addColorStop(0, 'rgba(244,232,204,0)');
      g.addColorStop(0.05, 'rgba(250,240,214,' + (a * 0.55) + ')');
      g.addColorStop(0.32, 'rgba(255,246,224,' + a + ')');
      g.addColorStop(0.40, 'rgba(206,190,158,' + (a * 0.45) + ')');   /* 카시니 간극 */
      g.addColorStop(0.45, 'rgba(255,249,230,' + a + ')');
      g.addColorStop(0.76, 'rgba(246,234,208,' + (a * 0.72) + ')');
      g.addColorStop(0.95, 'rgba(232,218,186,' + (a * 0.26) + ')');
      g.addColorStop(1, 'rgba(210,192,152,0)');
      x.fillStyle = g;
      x.fillRect(-rout, -rout, rout * 2, rout * 2);
      x.restore();
    }
    ringBand(true);

    /* 행성 본체 */
    x.save();
    x.beginPath(); x.arc(cx, cy, rp, 0, TAU); x.clip();
    x.fillStyle = '#efdcb6'; x.fillRect(cx - rp, cy - rp, rp * 2, rp * 2);
    var pal = ['#fbf1d8', '#e6cfa6', '#d8bd92', '#fdf7e6', '#e0c9a0'];
    var y = 0;
    while (y < rp * 2) {
      var bh = rp * 2 * (0.02 + rand() * 0.07);
      x.fillStyle = pal[(rand() * pal.length) | 0];
      x.globalAlpha = 0.30 + rand() * 0.40;
      x.fillRect(cx - rp, cy - rp + y, rp * 2, bh);
      y += bh * (0.9 + rand() * 0.5);
    }
    x.globalAlpha = 1;
    sphereShade(x, cx, cy, rp, cx - rp * 0.42, cy - rp * 0.46, 1.0);
    limb(x, cx, cy, rp, 0.8);
    x.restore();

    ringBand(false);
    return { c: c, pad: pad };
  }

  function texBanded(S, o) {
    var c = cv(S, S), x = c.getContext('2d');
    var pad = 0.90, d = S * pad, cx = S / 2, cy = S / 2, r = d / 2;
    var rand = rng(o.seed || 9);
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();
    x.fillStyle = o.base; x.fillRect(cx - r, cy - r, d, d);
    if (o.bands) {
      for (var i = 0; i < o.bands; i++) {
        var by = cy - r + rand() * d, bh = d * (0.010 + rand() * 0.05);
        x.fillStyle = o.bandColors[(rand() * o.bandColors.length) | 0];
        x.globalAlpha = (o.bandAlpha || 0.22) * (0.4 + rand() * 0.8);
        x.fillRect(cx - r, by, d, bh);
      }
      x.globalAlpha = 1;
    }
    if (o.spot) {
      var sx = cx - r + d * o.spot[0], sy = cy - r + d * o.spot[1];
      var g = x.createRadialGradient(sx, sy, d * 0.003, sx, sy, d * 0.055);
      g.addColorStop(0, o.spot[2]); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(sx, sy, d * 0.065, d * 0.030, 0, 0, TAU); x.fill();
    }
    if (o.craters) {
      for (var k = 0; k < o.craters; k++) {
        var px = cx - r + rand() * d, py = cy - r + rand() * d, cr = d * (0.005 + Math.pow(rand(), 2.2) * 0.055);
        x.fillStyle = 'rgba(0,0,0,' + (0.08 + rand() * 0.20).toFixed(3) + ')';
        x.beginPath(); x.arc(px, py, cr, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(255,255,255,' + (0.05 + rand() * 0.13).toFixed(3) + ')';
        x.lineWidth = Math.max(0.6, cr * 0.20);
        x.beginPath(); x.arc(px, py, cr * 0.95, Math.PI * 0.9, Math.PI * 2.1); x.stroke();
      }
    }
    if (o.maria) {
      for (var m = 0; m < o.maria; m++) {
        x.fillStyle = 'rgba(56,58,66,' + (0.08 + rand() * 0.18).toFixed(3) + ')';
        x.beginPath();
        x.ellipse(cx - r + rand() * d, cy - r + rand() * d, d * (0.04 + rand() * 0.11), d * (0.03 + rand() * 0.08), rand() * 3, 0, TAU);
        x.fill();
      }
    }
    if (o.cap) {
      x.save(); x.filter = 'blur(' + (S * 0.006).toFixed(1) + 'px)';
      x.fillStyle = 'rgba(248,252,255,0.92)';
      x.beginPath(); x.ellipse(cx, cy - r * 0.96, r * 0.30, r * 0.09, 0, 0, TAU); x.fill();
      x.beginPath(); x.ellipse(cx, cy + r * 0.97, r * 0.22, r * 0.07, 0, 0, TAU); x.fill();
      x.restore();
    }
    if (o.swirl) {
      x.save(); x.filter = 'blur(' + (S * 0.008).toFixed(1) + 'px)';
      for (var s = 0; s < 24; s++) {
        x.fillStyle = 'rgba(255,252,232,' + (0.05 + rand() * 0.16).toFixed(3) + ')';
        x.beginPath();
        x.ellipse(cx - r + rand() * d, cy - r + rand() * d, d * (0.04 + rand() * 0.12), d * (0.010 + rand() * 0.018), (rand() - 0.5) * 0.6, 0, TAU);
        x.fill();
      }
      x.restore();
    }
    sphereShade(x, cx, cy, r, cx - r * 0.44, cy - r * 0.48, o.shade == null ? 1 : o.shade);
    limb(x, cx, cy, r, 0.9);
    if (o.rim) {
      x.globalCompositeOperation = 'lighter';
      var rg = x.createRadialGradient(cx - r * 0.28, cy - r * 0.30, r * 0.42, cx, cy, r * 1.03);
      rg.addColorStop(0, o.rim + '0)');
      rg.addColorStop(0.80, o.rim + '0.30)');
      rg.addColorStop(0.97, o.rim + '0.52)');
      rg.addColorStop(1, o.rim + '0)');
      x.fillStyle = rg; x.beginPath(); x.arc(cx, cy, r * 1.03, 0, TAU); x.fill();
      x.globalCompositeOperation = 'source-over';
    }
    x.restore();
    return { c: c, pad: pad };
  }

  /* 태양 — 흰빛 원반 + 따뜻한 코로나 */
  function texSun(S) {
    var c = cv(S, S), x = c.getContext('2d');
    var cx = S / 2, cy = S / 2, rc = S * 0.115;
    var pad = (rc * 2) / S;
    x.save();
    x.globalCompositeOperation = 'lighter';
    var g = x.createRadialGradient(cx, cy, rc * 0.4, cx, cy, S * 0.5);
    g.addColorStop(0, 'rgba(255,250,236,0.94)');
    g.addColorStop(0.10, 'rgba(255,243,206,0.86)');
    g.addColorStop(0.21, 'rgba(255,226,158,0.50)');
    g.addColorStop(0.34, 'rgba(255,196,104,0.22)');
    g.addColorStop(0.58, 'rgba(255,164,72,0.08)');
    g.addColorStop(0.82, 'rgba(255,140,56,0.025)');
    g.addColorStop(1, 'rgba(255,130,50,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    var rand = rng(31);
    for (var i = 0; i < 11; i++) {
      var a = (i / 11) * TAU + rand() * 0.5;
      var len = S * (0.20 + rand() * 0.20);
      x.save(); x.translate(cx, cy); x.rotate(a);
      var lg = x.createLinearGradient(rc, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,238,186,0.16)');
      lg.addColorStop(1, 'rgba(255,206,130,0)');
      x.fillStyle = lg;
      x.beginPath(); x.moveTo(rc * 0.6, -rc * 0.55); x.lineTo(len, -rc * 0.14); x.lineTo(len, rc * 0.14); x.lineTo(rc * 0.6, rc * 0.55); x.closePath(); x.fill();
      x.restore();
    }
    var dg = x.createRadialGradient(cx, cy, 0, cx, cy, rc * 1.75);
    dg.addColorStop(0, 'rgba(255,253,246,0.96)');
    dg.addColorStop(0.34, 'rgba(255,249,226,0.92)');
    dg.addColorStop(0.55, 'rgba(255,240,196,0.66)');
    dg.addColorStop(0.76, 'rgba(255,224,156,0.28)');
    dg.addColorStop(0.92, 'rgba(255,206,124,0.08)');
    dg.addColorStop(1, 'rgba(255,200,116,0)');
    x.fillStyle = dg; x.beginPath(); x.arc(cx, cy, rc * 1.75, 0, TAU); x.fill();
    x.restore();
    return { c: c, pad: pad };
  }

  /* ── 1-2. 실사 행성 구(球) — 미리 구워 둔 WebP(알파) ─────────────────
     2026-12-13 대표님 지시 — "지구본이 매우 선명하거든, 푸르르고"
     생성형 캔버스 그림 대신 실제 NASA Blue Marble(구름·대기 후광·바다 반사광)과
     태양계 실사 텍스처를 구(球)로 구워 넣어 창밖이 사진처럼 또렷합니다. */
  var IMG_SRC = {
    earth: './assets/space/earth.webp?v=1',
    moon: './assets/space/moon.webp?v=1',
    mars: './assets/space/mars.webp?v=1',
    jupiter: './assets/space/jupiter.webp?v=1',
    saturn: './assets/space/saturn.webp?v=1',
    venus: './assets/space/venus.webp?v=1',
    mercury: './assets/space/mercury.webp?v=1',
    uranus: './assets/space/uranus.webp?v=1',
    neptune: './assets/space/neptune.webp?v=1',
    pluto: './assets/space/pluto.webp?v=1'
  };
  var IMG_PAD = { earth: 0.70, moon: 0.84, mars: 0.84, jupiter: 0.84, saturn: 0.60, venus: 0.84, mercury: 0.84, uranus: 0.84, neptune: 0.84, pluto: 0.88 };
  var IMGS = {};

  /* ── 2. 천체 — 태양에서 먼 순서(수·금·지·화·목·토·천·해·명)의 원근감 ─────
     depth 1 = 창 바로 앞, 0 = 아득한 저편.
     가까운 지구·달·화성은 크고 또렷하게, 먼 외행성은 실제 거리 순서대로
     작고 흐릿하게(투명도·빛 번짐·패럴랙스 속도까지 차등). */
  var SPEC = [
    /* ── 왼쪽 창: 해왕성·천왕성(가장 아득) → 토성 → 금성 → 수성 → 지구·달(가장 가까이) */
    { k: 'neptune', lane: 'L', depth: 0.18, ax: 0.14, ay: 0.18, r: { w: 15, m: 12, n: 9 }, a: 0.62, dx: 0.006, dy: 0.004, sp: 0.030, ph: 1.1 },
    { k: 'uranus', lane: 'L', depth: 0.24, ax: 0.40, ay: 0.09, r: { w: 17, m: 13, n: 9 }, a: 0.66, dx: 0.007, dy: 0.005, sp: 0.034, ph: 3.4 },
    { k: 'saturn', lane: 'L', depth: 0.38, ax: 0.72, ay: 0.28, r: { w: 24, m: 18, n: 13 }, a: 0.88, dx: 0.010, dy: 0.007, sp: 0.042, ph: 1.7 },
    { k: 'venus', lane: 'L', depth: 0.50, ax: 0.14, ay: 0.47, r: { w: 23, m: 18, n: 13 }, a: 0.92, dx: 0.014, dy: 0.009, sp: 0.050, ph: 3.1 },
    { k: 'mercury', lane: 'L', depth: 0.44, ax: 0.90, ay: 0.56, r: { w: 13, m: 10, n: 7 }, a: 0.80, dx: 0.012, dy: 0.008, sp: 0.056, ph: 5.0 },
    { k: 'earth', lane: 'L', depth: 1.00, ax: 0.52, ay: 0.58, r: { w: 108, m: 70, n: 46 }, a: 1.00, dx: 0.030, dy: 0.020, sp: 0.048, ph: 0.0, near: true },
    { k: 'moon', lane: 'L', depth: 0.92, ax: 0.16, ay: 0.79, r: { w: 30, m: 23, n: 16 }, a: 0.97, dx: 0.028, dy: 0.019, sp: 0.070, ph: 3.8, near: true },
    /* ── 오른쪽 창: 명왕성(가장 아득) → 목성 → 화성(가까이) · 태양 */
    { k: 'pluto', lane: 'R', depth: 0.10, ax: 0.28, ay: 0.13, r: { w: 9, m: 7, n: 5 }, a: 0.55, dx: 0.005, dy: 0.004, sp: 0.024, ph: 2.6 },
    { k: 'jupiter', lane: 'R', depth: 0.42, ax: 0.70, ay: 0.28, r: { w: 46, m: 33, n: 22 }, a: 0.94, dx: 0.011, dy: 0.008, sp: 0.055, ph: 4.1 },
    { k: 'mars', lane: 'R', depth: 0.88, ax: 0.27, ay: 0.64, r: { w: 35, m: 26, n: 18 }, a: 0.98, dx: 0.026, dy: 0.018, sp: 0.064, ph: 2.2, near: true },
    { k: 'sun', lane: 'R', depth: 0.72, ax: 1.01, ay: 0.05, r: { w: 46, m: 36, n: 28 }, a: 0.96, dx: 0.004, dy: 0.003, sp: 0.040, ph: 1.2, tex: texSun, glow: true }
  ];

  /* ── 3. 상태 ───────────────────────────────────────────────────── */
  var glass = null, wrapEl = null, bg = null, canvas = null;
  var g2 = null, x2 = null;
  var W = 0, H = 0, DPR = 1, first = true;
  var lanes = { L: null, R: null };
  var stars = [], bodies = [];
  var t0 = 0, tPrev = 0, raf = 0, visible = true, dimmed = false;
  var fpsCap = 1000 / 26;
  var frameNo = 0;

  function pickDPR() {
    var d = window.devicePixelRatio || 1;
    /* 저사양 배려 — 캔버스 픽셀 예산(약 150만)을 넘지 않게 배율을 낮춥니다 */
    var budget = 1500000;
    var maxD = Math.sqrt(budget / Math.max(1, W * H));
    return Math.max(1, Math.min(d, maxD));
  }

  /* ── 4. 레인 측정 — 두뇌를 피한 좌·우 빈 유리창 (콘솔은 덮기만 하므로 무시) ── */
  function measure() {
    var core = glass.querySelector('.cpk-core');
    var coreL = W / 2 - 140, coreR = W / 2 + 140;
    if (core) {
      var r = core.getBoundingClientRect(), g = glass.getBoundingClientRect();
      if (r.width > 20) { coreL = r.left - g.left; coreR = r.right - g.left; }
    }
    var pad = 8, gap = 12;
    lanes.L = { a: pad, b: Math.max(pad + 10, coreL - gap) };
    lanes.R = { a: Math.min(W - pad - 10, coreR + gap), b: W - pad };
    lanes.L.w = lanes.L.b - lanes.L.a;
    lanes.R.w = lanes.R.b - lanes.R.a;
  }

  /* ── 4-2. 실사 행성 이미지 로드 ───────────────────────────────── */
  function loadImgs() {
    Object.keys(IMG_SRC).forEach(function (k) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        IMGS[k] = { c: im, pad: IMG_PAD[k] || 0.86, img: true };
        bodies.forEach(function (b) { if (b.s.k === k) b.tex = IMGS[k]; });
        if (!raf) renderOnce();
      };
      im.src = IMG_SRC[k];
    });
  }

  /* ── 5. 천체 자리 계산 ─────────────────────────────────────────── */
  function place() {
    measure();
    bodies = [];
    var minLane = Math.min(lanes.L.w, lanes.R.w);
    var mode = minLane >= 250 ? 'w' : minLane >= 110 ? 'm' : 'n';
    SPEC.forEach(function (s) {
      var lane = lanes[s.lane];
      if (!lane || lane.w < 10) return;
      var r = s.r[mode];
      var cx = lane.a + lane.w * s.ax;
      /* 좁은 창(폰)에서는 큰 천체를 창 밖으로 밀어 '지나가는 빛의 테두리'로 보이게 */
      if (mode === 'n' && s.r.n >= 20) cx += (s.lane === 'L' ? -1 : 1) * r * 0.34;
      bodies.push({
        s: s, tex: null, r: r,
        ax0: cx, ay0: H * s.ay,
        ampX: lane.w * s.dx, ampY: H * s.dy,
        ph: s.ph, sp: s.sp, a: s.a
      });
    });
    bodies.forEach(function (b) {
      if (b.r >= 40 && !b.s.glow && !b.s.near) {
        var gs = 128, gc = cv(gs, gs), gx = gc.getContext('2d');
        var gg = gx.createRadialGradient(gs / 2, gs / 2, gs * 0.36, gs / 2, gs / 2, gs * 0.5);
        gg.addColorStop(0, 'rgba(150,205,255,0.16)');
        gg.addColorStop(0.6, 'rgba(130,190,255,0.07)');
        gg.addColorStop(1, 'rgba(120,180,255,0)');
        gx.fillStyle = gg; gx.fillRect(0, 0, gs, gs);
        b.glow = gc;
        b.glowMix = true;
      }
    });
    bodies.forEach(function (b) {
      if (IMGS[b.s.k]) { b.tex = IMGS[b.s.k]; return; }
      if (!b.s.tex) return;                       /* 실사 이미지가 오기 전엔 비워 둡니다 */
      try { b.tex = b.s.tex(b.s.k === 'sun' ? 512 : 320); } catch (e) {}
    });
  }

  /* ── 6. 배경(성운) — 창밖이 환하게 빛나는 은하수 ──────────────────── */
  function paintBG() {
    var bw = Math.max(2, Math.round(W * 0.5)), bh = Math.max(2, Math.round(H * 0.5));
    bg.width = bw; bg.height = bh;
    var x = bg.getContext('2d');
    x.clearRect(0, 0, bw, bh);
    /* 바탕 — 깊은 사파이어 블루. 예전 검정에 가깝던 색을 한 단계 밝게 */
    var base = x.createLinearGradient(0, 0, 0, bh);
    base.addColorStop(0, '#0E2851'); base.addColorStop(0.42, '#0A1E40');
    base.addColorStop(0.78, '#061530'); base.addColorStop(1, '#040d1e');
    x.fillStyle = base; x.fillRect(0, 0, bw, bh);

    x.globalCompositeOperation = 'lighter';
    var rand = rng(424242);
    /* 빛나는 성운 — 보랏빛·청록·로열블루 덩어리 */
    [
      [0.14, 0.24, 0.46, '122,74,224', 0.26],
      [0.30, 0.64, 0.38, '32,164,210', 0.21],
      [0.52, 0.24, 0.44, '70,104,246', 0.20],
      [0.76, 0.56, 0.40, '172,82,210', 0.21],
      [0.90, 0.16, 0.34, '52,168,232', 0.18],
      [0.40, 0.90, 0.36, '84,70,206', 0.17],
      [0.64, 0.06, 0.30, '150,120,255', 0.15]
    ].forEach(function (c) {
      var g = x.createRadialGradient(bw * c[0], bh * c[1], 0, bw * c[0], bh * c[1], Math.max(bw, bh) * c[2]);
      g.addColorStop(0, 'rgba(' + c[3] + ',' + c[4] + ')');
      g.addColorStop(0.46, 'rgba(' + c[3] + ',' + (c[4] * 0.42).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + c[3] + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, bw, bh);
    });
    /* 은하수 띠 — 밝고 유려하게 */
    x.save();
    x.translate(bw * 0.5, bh * 0.5); x.rotate(-0.34);
    var mg = x.createLinearGradient(0, -bh * 0.40, 0, bh * 0.40);
    mg.addColorStop(0, 'rgba(170,205,255,0)');
    mg.addColorStop(0.36, 'rgba(170,205,255,0.10)');
    mg.addColorStop(0.50, 'rgba(226,240,255,0.26)');
    mg.addColorStop(0.64, 'rgba(170,205,255,0.10)');
    mg.addColorStop(1, 'rgba(170,205,255,0)');
    x.fillStyle = mg; x.fillRect(-bw, -bh * 0.46, bw * 2, bh * 0.92);
    /* 띠 안쪽 별먼지 */
    for (var d0 = 0; d0 < 2600; d0++) {
      var ux = (rand() - 0.5) * bw * 2;
      var uy = (rand() - 0.5) * bh * 0.72 * (rand() * 0.8 + 0.2);
      x.fillStyle = 'rgba(' + (198 + rand() * 57 | 0) + ',' + (216 + rand() * 39 | 0) + ',255,' + (0.10 + rand() * 0.55).toFixed(2) + ')';
      x.beginPath(); x.arc(ux, uy, rand() * 0.9 + 0.2, 0, TAU); x.fill();
    }
    x.restore();
    /* 창 안 가운데 은은한 푸른 빛 */
    var vg = x.createRadialGradient(bw * 0.5, bh * 0.46, 0, bw * 0.5, bh * 0.46, Math.min(bw, bh) * 0.55);
    vg.addColorStop(0, 'rgba(150,205,255,0.065)');
    vg.addColorStop(0.5, 'rgba(90,155,230,0.05)');
    vg.addColorStop(1, 'rgba(60,110,190,0)');
    x.fillStyle = vg; x.fillRect(0, 0, bw, bh);
    /* 오른쪽 위 태양 쪽 빛 */
    var sg = x.createRadialGradient(bw * 1.02, -bh * 0.06, 0, bw * 1.02, -bh * 0.06, Math.max(bw, bh) * 0.42);
    sg.addColorStop(0, 'rgba(255,244,214,0.26)');
    sg.addColorStop(0.42, 'rgba(255,226,170,0.09)');
    sg.addColorStop(1, 'rgba(255,210,140,0)');
    x.fillStyle = sg; x.fillRect(0, 0, bw, bh);
    /* 별 — 밝고 촘촘하게 */
    for (var i = 0; i < Math.round(bw * bh / 620); i++) {
      var sx = rand() * bw, sy = rand() * bh, sr = rand() * 0.85 + 0.18;
      x.fillStyle = 'rgba(' + (206 + rand() * 49 | 0) + ',' + (220 + rand() * 35 | 0) + ',255,' + (0.12 + rand() * 0.62).toFixed(2) + ')';
      x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill();
    }
    /* 큰 별 몇 개는 십자 광채까지 */
    for (var b0 = 0; b0 < 10; b0++) {
      var gx2 = rand() * bw, gy2 = rand() * bh, gr = 0.7 + rand() * 0.9;
      var gg = x.createRadialGradient(gx2, gy2, 0, gx2, gy2, gr * 3.2);
      gg.addColorStop(0, 'rgba(255,255,255,0.85)');
      gg.addColorStop(0.24, 'rgba(210,232,255,0.30)');
      gg.addColorStop(1, 'rgba(170,205,255,0)');
      x.fillStyle = gg; x.beginPath(); x.arc(gx2, gy2, gr * 3.2, 0, TAU); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    /* 성운은 화면 배경으로 한 번만 — 매 프레임 다시 합성하지 않습니다 */
    try {
      wrapEl.style.backgroundImage = 'url(' + bg.toDataURL('image/jpeg', 0.86) + ')';
      wrapEl.style.backgroundSize = W + 'px ' + H + 'px';
      wrapEl.style.backgroundRepeat = 'no-repeat';
      
    } catch (e) {}
  }

  /* ── 7. 별(성간 입자) ──────────────────────────────────────────── */
  function makeStars() {
    var n = Math.round(clamp(W * H / 1500, 120, 520));
    stars = [];
    var rand = rng(9001);
    for (var i = 0; i < n; i++) {
      var a = rand() * TAU, rr = Math.pow(rand(), 0.5);
      stars.push({
        dx: Math.cos(a) * rr, dy: Math.sin(a) * rr * 0.94,
        k: 0.22 + rand() * 2.55,
        sp: 0.5 + rand() * 0.9,
        br: 0.45 + rand() * 0.55,
        hue: rand(),
        w: 0.7 + rand() * 1.1
      });
    }
  }

  /* ── 8. 그리기 ─────────────────────────────────────────────────── */
  function drawStars(dt, now) {
    var L = Math.min(W, H) * 0.95;
    var vx = W * 0.5 + Math.sin(now * 0.115) * W * 0.028 + Math.sin(now * 0.041 + 1.2) * W * 0.014;
    var vy = H * 0.47 + Math.cos(now * 0.093 + 0.4) * H * 0.024 + Math.cos(now * 0.036) * H * 0.011;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var k0 = s.k;
      s.k += dt * (0.30 + s.k * 0.17) * s.sp;
      if (s.k > 3.1) {
        s.k -= 2.88; k0 = s.k;
        var a2 = Math.random() * TAU, rr2 = Math.pow(Math.random(), 0.5);
        s.dx = Math.cos(a2) * rr2; s.dy = Math.sin(a2) * rr2 * 0.94;
      }
      var p0 = k0 * L, p1 = s.k * L;
      var x0 = vx + s.dx * p0, y0 = vy + s.dy * p0;
      var x1 = vx + s.dx * p1, y1 = vy + s.dy * p1;
      if ((x1 < -160 && x0 < -160) || (x1 > W + 160 && x0 > W + 160) ||
          (y1 < -160 && y0 < -160) || (y1 > H + 160 && y0 > H + 160)) continue;
      var fade = Math.min(1, (s.k - 0.22) * 2.4) * clamp((3.05 - s.k) * 1.4, 0, 1);
      var al = Math.min(1, s.br * fade * (0.26 + 0.84 * clamp(s.k / 2.2, 0, 1)));
      var col = s.hue < 0.12 ? '255,226,188' : s.hue < 0.30 ? '208,234,255' : '242,249,255';
      x2.strokeStyle = 'rgba(' + col + ',' + al.toFixed(3) + ')';
      x2.lineWidth = s.w * (0.7 + fade * 0.8);
      x2.beginPath(); x2.moveTo(x0, y0); x2.lineTo(x1, y1); x2.stroke();
      if (s.br > 0.9 && s.k < 1.2) {
        x2.fillStyle = 'rgba(' + col + ',' + (al * 0.9).toFixed(3) + ')';
        x2.beginPath(); x2.arc(x1, y1, s.w * 1.2, 0, TAU); x2.fill();
      }
    }
  }

  function drawBodies(now) {
    var dim = dimmed ? 0.6 : 1;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i], s = b.s;
      var ph = now * s.sp + b.ph;
      var x = b.ax0 + Math.sin(ph) * b.ampX + Math.sin(ph * 0.47 + 1.1) * b.ampX * 0.35;
      var y = b.ay0 + Math.cos(ph * 0.83) * b.ampY;
      var tex = b.tex; if (!tex) continue;
      var size = (b.r * 2) / tex.pad;
      var dep = s.depth == null ? 0.6 : s.depth;
      var a = b.a * dim * (0.86 + 0.14 * dep);
      /* 먼 행성은 빛 번짐 뒤에 흐릿하게 떠 보이게 */
      if (!s.glow && !s.near) {
        var gr = size * 0.55;
        x2.globalCompositeOperation = 'lighter';
        x2.globalAlpha = a * (0.20 - 0.15 * dep);
        var gg = x2.createRadialGradient(x, y, 0, x, y, gr);
        gg.addColorStop(0, 'rgba(168,205,255,0.34)');
        gg.addColorStop(1, 'rgba(120,170,255,0)');
        x2.fillStyle = gg; x2.beginPath(); x2.arc(x, y, gr, 0, TAU); x2.fill();
        x2.globalCompositeOperation = 'source-over';
        x2.globalAlpha = 1;
      }
      x2.globalAlpha = a;
      if (s.glow) {
        x2.globalCompositeOperation = 'lighter';
        x2.drawImage(tex.c, x - size / 2, y - size / 2, size, size);
        x2.globalCompositeOperation = 'source-over';
      } else {
        x2.drawImage(tex.c, x - size / 2, y - size / 2, size, size);
      }
      if (!s.glow && b.glow) {
        x2.globalCompositeOperation = 'lighter';
        x2.globalAlpha = a * 0.9;
        x2.drawImage(b.glow, x - b.r * 1.45, y - b.r * 1.45, b.r * 2.9, b.r * 2.9);
        x2.globalAlpha = 1;
        x2.globalCompositeOperation = 'source-over';
      }
      x2.globalAlpha = 1;
    }
  }

  function frame(ts) {
    raf = 0;
    if (!visible) return;
    var dt = tPrev ? Math.min(0.06, (ts - tPrev) / 1000) : 0.016;
    if (ts - tPrev < fpsCap) { raf = requestAnimationFrame(frame); return; }
    tPrev = ts;
    var now = (ts - t0) / 1000;
    x2.clearRect(0, 0, W, H);
    drawStars(dt, now);
    drawBodies(now);
    raf = requestAnimationFrame(frame);
  }

  function renderOnce() {
    if (!x2) return;
    x2.clearRect(0, 0, W, H);
    drawStars(0.016, 3.2);
    drawBodies(3.2);
  }

  function start() { if (raf || reduce) { if (reduce) renderOnce(); return; } tPrev = 0; raf = requestAnimationFrame(frame); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  /* ── 9. 크기·배치 ──────────────────────────────────────────────── */
  var rszT = 0, lastResized = 0;
  function resize() {
    if (!glass) return;
    var r = glass.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return;
    if (!first && Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return;
    first = false;
    W = r.width; H = r.height;
    DPR = pickDPR();
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    bg.width = 2; bg.height = 2;
    x2.setTransform(DPR, 0, 0, DPR, 0, 0);
    paintBG();
    place();
    makeStars();
    renderOnce();
    start();
    lastResized = Date.now();
  }

  /* ── 10. 장착 ──────────────────────────────────────────────────── */
  function mount() {
    glass = doc.querySelector('.cpk-glass');
    if (!glass || doc.getElementById('cpkSpace')) return !!glass;
    wrapEl = doc.createElement('div');
    wrapEl.className = 'cockpit-space';
    wrapEl.id = 'cpkSpace';
    wrapEl.setAttribute('aria-hidden', 'true');
    bg = doc.createElement('canvas');          /* 화면에 붙이지 않는 그림판 — 성운을 한 번만 그립니다 */
    canvas = doc.createElement('canvas'); canvas.className = 'cpk-space-cv';
    wrapEl.appendChild(canvas);
    glass.insertBefore(wrapEl, glass.firstChild);
    g2 = bg.getContext('2d');
    x2 = canvas.getContext('2d');
    t0 = performance.now();
    loadImgs();
    resize();
    var re = function () { clearTimeout(rszT); rszT = setTimeout(resize, 200); };
    window.addEventListener('resize', re);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 340); });
    if (window.ResizeObserver) { try { new ResizeObserver(re).observe(glass); } catch (e) {} }
    doc.addEventListener('visibilitychange', function () {
      if (doc.visibilityState === 'hidden') { visible = false; stop(); }
      else { visible = true; start(); }
    });
    if (window.IntersectionObserver) {
      try {
        new IntersectionObserver(function (en) {
          var on = en[0] && en[0].isIntersecting;
          visible = on;
          if (on) start(); else stop();
        }, { threshold: 0.02 }).observe(glass);
      } catch (e) {}
    }
    /* 비서가 나오면 창밖을 살짝 가라앉혀 인물 대비를 살립니다 */
    setInterval(function () {
      try {
        var b = doc.body.classList;
        var a = doc.getElementById('cpkAssist');
        var on = b.contains('assistant-open') || b.contains('vs-open') || !!(a && a.classList.contains('show'));
        if (on !== dimmed) { dimmed = on; wrapEl.style.opacity = on ? '0.60' : '1'; }
      } catch (e) {}
    }, 400);
    window.CEO_SPACE = {
      resize: resize,
      paused: function () { return !raf; },
      stars: function () { return stars.length; },
      bodies: function () { return bodies.length; },
      lanes: function () { return lanes; },
      mode: function () { return Math.min(lanes.L.w, lanes.R.w) >= 250 ? 'w' : Math.min(lanes.L.w, lanes.R.w) >= 110 ? 'm' : 'n'; },
      sizes: function () { return bodies.map(function (b) { return { k: b.s.k, r: b.r, pad: b.tex ? b.tex.pad : 0, img: !!(b.tex && b.tex.img) }; }); }
    };
    return true;
  }

  function boot() {
    if (mount()) return;
    var n = 0;
    var t = setInterval(function () { if (mount() || ++n > 80) clearInterval(t); }, 200);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
