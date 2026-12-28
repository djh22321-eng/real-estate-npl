/* ============================================================================
   라노 관제실 — 1회용 쿠폰 금장 카드 그리기 (2026-12-10)
   ----------------------------------------------------------------------------
   · 관제실에서 발급한 새 일련번호(LN-XXXX-XXXX · SJ-XXXX-XXXX)를
     금장 카드 이미지(1080×1620 PNG)로 그립니다. QR 에는 그 번호의 링크가 들어갑니다.
   · 사용:  CEO_COUPON_CARD.draw(canvas, {type:'LN'|'SJ', code:'LN-XXXX-XXXX'})
            CEO_COUPON_CARD.make({...})  → Promise<canvas>
   · QR 은 ceo/qrcode.js(qrcode-generator, MIT) 를 씁니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var W = 1080, H = 1620;
  var SANS = 'Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",Roboto,"Helvetica Neue",Arial,sans-serif';
  var SERIF = '"Nanum Myeongjo","Noto Serif KR","Apple SD Gothic Neo","Malgun Gothic","Times New Roman",serif';
  var MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

  var THEME = {
    LN: {
      site: 'llano', name: 'LLANO DISCOVERY',
      sub: '부동산 권리분석 · 24시간 자동 리포트', host: 'llano.co.kr',
      bg0: '#20472A', bg1: '#0E2A1A', bg2: '#040D07',
      gold: '#C9A24B', goldLt: '#F2D675', goldPale: '#FBF0C4',
      title1: '권리분석 리포트', title2: '1건 무료 이용권',
      kind: '초대 전용 무료권', badge: '초대권',
      priceLines: [{ left: '', right: '정가 5,900원 → 무료' }],
      help: ['QR 스캔 또는 사이트 [쿠폰 번호 입력]에 번호를 넣으면', '권리분석 리포트 1건이 바로 열립니다'],
      foot: '라노 · LLANO Discovery · 문의 llanodiscovery@naver.com',
      logo: '../icons/icon-192.png', logoRound: false
    },
    SJ: {
      site: 'saju', name: '명운사주',
      sub: 'MYEONGUN SAJU · 사주 상담', host: 'myeongunsaju.com',
      bg0: '#4A2E16', bg1: '#2A1A0B', bg2: '#120A04',
      gold: '#D8AE5C', goldLt: '#F3DA9C', goldPale: '#FFF6DC',
      title1: '정밀 사주풀이', title2: '50% VIP 우대권',
      kind: '초대 전용 우대권', badge: '우대권',
      priceLines: [
        { left: '24시간 AI 15분 상담', right: '19,900원 → 9,950원' },
        { left: '황금 엑기스 PDF (A4 20쪽)', right: '29,900원 → 14,950원' }
      ],
      help: ['QR 스캔 또는 사이트 [쿠폰 번호 입력]에 번호를 넣으면', '50% 할인 금액이 자동으로 적용됩니다'],
      foot: '명운사주 · 임동호 · 문의 llanodiscovery@naver.com',
      logo: '../assets/myeongun-saju-icon@2x.png', logoRound: true
    }
  };

  function rr(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function goldGrad(ctx, y0, y1, t) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, t.goldPale);
    g.addColorStop(0.42, t.goldLt);
    g.addColorStop(0.62, t.gold);
    g.addColorStop(1, t.goldLt);
    return g;
  }
  function spaced(ctx, text, cx, y, sp, align) {
    var chars = String(text).split('');
    var w = 0, i;
    for (i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width + sp;
    w -= sp;
    var x = align === 'center' ? cx - w / 2 : cx;
    for (i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += ctx.measureText(chars[i]).width + sp;
    }
    return w;
  }
  function fit(ctx, text, maxW, weight, size, family) {
    var s = size;
    for (var i = 0; i < 24; i++) {
      ctx.font = weight + ' ' + s + 'px ' + family;
      if (ctx.measureText(text).width <= maxW) break;
      s -= 2;
    }
    return s;
  }
  function loadImage(src) {
    return new Promise(function (resolve) {
      try {
        var im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = function () { resolve(null); };
        im.src = src;
      } catch (e) { resolve(null); }
    });
  }
  function drawLogo(ctx, img, t, x, y, size) {
    ctx.save();
    if (img) {
      if (t.logoRound) {
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        /* 아이콘 아래쪽 글자(명운사주)는 빼고 12지신 문양만 정사각으로 잘라 원 안에 담습니다. */
        var IW = img.width || img.naturalWidth || 320;
        var IH = img.height || img.naturalHeight || 320;
        var side = Math.min(IW, IH) * 0.66;
        ctx.drawImage(img, (IW - side) / 2, IH * 0.008, side, side, x, y, size, size);
      } else {
        rr(ctx, x, y, size, size, size * 0.24);
        ctx.clip();
        ctx.drawImage(img, x, y, size, size);
      }
    } else {
      rr(ctx, x, y, size, size, size * 0.24);
      var lg = ctx.createLinearGradient(x, y, x + size, y + size);
      lg.addColorStop(0, t.goldLt); lg.addColorStop(1, t.gold);
      ctx.fillStyle = lg;
      ctx.fill();
    }
    ctx.restore();
    if (t.logoRound) {
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2 + 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(242,214,117,.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      rr(ctx, x - 2, y - 2, size + 4, size + 4, size * 0.26);
      ctx.strokeStyle = 'rgba(242,214,117,.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  function drawQR(ctx, text, x, y, size, dark) {
    var pad = Math.round(size * 0.06);
    var box = size - pad * 2;
    var qr = null;
    try {
      qr = (global.qrcode || qrcode)(0, 'M');
      qr.addData(String(text));
      qr.make();
    } catch (e) { qr = null; }
    if (!qr) return;
    var n = qr.getModuleCount();
    var cell = box / n;
    ctx.fillStyle = dark;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(Math.floor(x + pad + c * cell), Math.floor(y + pad + r * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
        }
      }
    }
  }

  function draw(canvas, opt) {
    var t = THEME[opt && opt.type === 'SJ' ? 'SJ' : 'LN'];
    var code = String((opt && opt.code) || 'LN-0000-0000').toUpperCase();
    var link = String((opt && opt.link) || (t.site === 'saju' ? 'https://myeongunsaju.com/' : 'https://llano.co.kr/') + '?coupon=' + encodeURIComponent(code));
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    /* ── 배경 ── */
    var bg = ctx.createLinearGradient(0, 0, W * 0.3, H);
    bg.addColorStop(0, t.bg0); bg.addColorStop(0.55, t.bg1); bg.addColorStop(1, t.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(W * 0.5, H * 0.34, 40, W * 0.5, H * 0.34, W * 0.85);
    glow.addColorStop(0, 'rgba(255,236,180,.13)');
    glow.addColorStop(0.55, 'rgba(255,236,180,.04)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    /* ── 테두리 ── */
    ctx.strokeStyle = t.gold;
    ctx.lineWidth = 3;
    rr(ctx, 28, 28, W - 56, H - 56, 26); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,162,75,.45)';
    ctx.lineWidth = 1.5;
    rr(ctx, 46, 46, W - 92, H - 92, 18); ctx.stroke();
    /* 모서리 다이아몬드 */
    [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]].forEach(function (p) {
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = t.goldLt;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    });

    /* ── 머리 ── */
    drawLogo(ctx, opt && opt.logoImg, t, 76, 82, 106);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F7FBF7';
    var nameSize = t.site === 'saju' ? 46 : 42;
    ctx.font = '900 ' + nameSize + 'px ' + SANS;
    ctx.fillText(t.name, 202, 134);
    ctx.fillStyle = t.goldPale;
    ctx.font = '700 23px ' + SANS;
    ctx.fillText(t.sub, 204, 172);
    ctx.fillStyle = 'rgba(240,230,200,.78)';
    ctx.font = '600 22px ' + SANS;
    ctx.fillText(t.host, 204, 203);

    /* VIP 배지 */
    ctx.save();
    ctx.translate(930, 136);
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.strokeStyle = t.gold; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 57, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(242,214,117,.55)'; ctx.lineWidth = 1.5;
    try { ctx.setLineDash([3, 4]); } catch (e) { }
    ctx.stroke();
    try { ctx.setLineDash([]); } catch (e) { }
    ctx.textAlign = 'center';
    ctx.fillStyle = goldGrad(ctx, -34, 18, t);
    ctx.font = '700 48px ' + SERIF;
    ctx.fillText('VIP', 0, 6);
    ctx.fillStyle = t.goldLt;
    ctx.font = '700 18px ' + SANS;
    ctx.fillText(t.badge, 0, 36);
    ctx.restore();

    /* 구분선 */
    ctx.strokeStyle = 'rgba(201,162,75,.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(78, 246); ctx.lineTo(W - 78, 246); ctx.stroke();

    /* ── 초대 문구 ── */
    ctx.textAlign = 'left';
    ctx.fillStyle = t.goldLt;
    ctx.font = '700 26px ' + SANS;
    var invW = spaced(ctx, 'VIP INVITATION', W / 2 - 108, 316, 8, 'left');
    ctx.fillStyle = 'rgba(245,238,220,.9)';
    ctx.font = '700 24px ' + SANS;
    ctx.fillText('·  ' + t.kind, W / 2 - 108 + invW + 22, 316);

    /* ── 제목 ── */
    ctx.textAlign = 'center';
    var s1 = fit(ctx, t.title1, 900, '900', 86, SANS);
    ctx.font = '900 ' + s1 + 'px ' + SANS;
    ctx.fillStyle = '#F8FAF6';
    ctx.fillText(t.title1, W / 2, 418);
    var s2 = fit(ctx, t.title2, 940, '900', 92, SERIF);
    ctx.font = '900 ' + s2 + 'px ' + SERIF;
    ctx.fillStyle = goldGrad(ctx, 440, 520, t);
    ctx.fillText(t.title2, W / 2, 512);

    /* ── 가격 ── */
    if (t.priceLines.length === 1) {
      var line = t.priceLines[0].right;
      ctx.font = '800 34px ' + SANS;
      var wAll = ctx.measureText(line).width;
      var startX = W / 2 - wAll / 2;
      var cut = line.indexOf('→');
      var leftTxt = line.slice(0, cut).trim();
      var rightTxt = line.slice(cut).trim();
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(240,236,224,.85)';
      ctx.fillText(leftTxt, startX, 584);
      var lw = ctx.measureText(leftTxt).width;
      ctx.strokeStyle = 'rgba(240,236,224,.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(startX, 574); ctx.lineTo(startX + lw, 574); ctx.stroke();
      ctx.fillStyle = t.goldPale;
      ctx.font = '900 34px ' + SANS;
      ctx.fillText(rightTxt, startX + lw + 16, 584);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(242,214,117,.88)';
      ctx.font = '700 27px ' + SANS;
      ctx.fillText('어떤 주소든 1건 — 5쪽급 권리분석 리포트를 바로 열람', W / 2, 632);
    } else {
      var rows = t.priceLines;
      var y0 = 566;
      rows.forEach(function (row, i) {
        var y = y0 + i * 52;
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(245,238,220,.92)';
        ctx.font = '700 28px ' + SANS;
        ctx.fillText(row.left, 112, y);
        /* 오른쪽: 취소선 + 화살표 + 할인가 */
        var rt = row.right;
        var arrow = rt.indexOf('→');
        var a = rt.slice(0, arrow).trim(), b = rt.slice(arrow).trim();
        ctx.textAlign = 'right';
        ctx.fillStyle = t.goldPale;
        ctx.font = '900 30px ' + SANS;
        var bw = ctx.measureText(b).width;
        ctx.fillText(b, W - 112, y);
        ctx.font = '700 26px ' + SANS;
        ctx.fillStyle = 'rgba(210,200,180,.72)';
        ctx.fillText(a + '  ', W - 112 - bw - 8, y);
        var aw = ctx.measureText(a).width;
        ctx.strokeStyle = 'rgba(210,200,180,.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(W - 112 - bw - 8 - aw - 10, y - 9);
        ctx.lineTo(W - 112 - bw - 18, y - 9);
        ctx.stroke();
      });
    }

    /* ── 절취선 ── */
    var perfY = 674;
    try { ctx.setLineDash([16, 14]); } catch (e) { }
    ctx.strokeStyle = t.gold;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(36, perfY); ctx.lineTo(W - 36, perfY); ctx.stroke();
    try { ctx.setLineDash([]); } catch (e) { }
    [36, W - 36].forEach(function (x) {
      ctx.beginPath(); ctx.arc(x, perfY, 22, 0, Math.PI * 2);
      ctx.fillStyle = t.bg2; ctx.fill();
      ctx.strokeStyle = t.gold; ctx.lineWidth = 2.5; ctx.stroke();
    });

    /* ── 안쪽 판 ── */
    rr(ctx, 72, 706, W - 144, 738, 18);
    ctx.fillStyle = 'rgba(255,255,255,.028)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,75,.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /* ── QR ── */
    var qs = 388, qx = (W - qs) / 2, qy = 726;
    rr(ctx, qx, qy, qs, qs, 22);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,75,.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawQR(ctx, link, qx, qy, qs, '#101010');

    /* ── 번호 ── */
    ctx.textAlign = 'center';
    ctx.fillStyle = t.goldLt;
    ctx.font = '800 25px ' + SANS;
    spaced(ctx, 'C O U P O N   C O D E', W / 2, 1178, 0, 'center');
    ctx.fillStyle = 'rgba(250,244,226,.92)';
    ctx.font = '700 25px ' + SANS;
    ctx.fillText('·  쿠폰 번호', W / 2 + 190, 1178);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    var cs = fit(ctx, code, 800, '900', 66, SANS);
    ctx.font = '900 ' + cs + 'px ' + SANS;
    try { ctx.letterSpacing = '4px'; } catch (e) { /* 구형 브라우저 */ }
    ctx.fillText(code, W / 2, 1246);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* 무시 */ }

    ctx.fillStyle = t.goldPale;
    ctx.font = '700 28px ' + SANS;
    ctx.fillText(t.host + '/?coupon=' + code, W / 2, 1296);

    ctx.strokeStyle = 'rgba(201,162,75,.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(212, 1324); ctx.lineTo(W - 212, 1324); ctx.stroke();

    ctx.fillStyle = 'rgba(246,240,226,.92)';
    ctx.font = '700 26px ' + SANS;
    ctx.fillText(t.help[0], W / 2, 1366);
    ctx.fillStyle = t.goldPale;
    ctx.font = '900 27px ' + SANS;
    ctx.fillText(t.help[1], W / 2, 1406);

    /* ── 바닥 ── */
    ctx.fillStyle = 'rgba(240,230,205,.8)';
    ctx.font = '700 23px ' + SANS;
    ctx.fillText('이 쿠폰 1장 = 1회 한정 (사용 즉시 소멸) · 사용기간 2027.03.31까지', W / 2, 1492);
    ctx.font = '700 21px ' + SANS;
    ctx.fillText('다른 할인과 중복 불가', W / 2, 1524);
    ctx.fillStyle = 'rgba(210,200,180,.55)';
    ctx.font = '600 21px ' + SANS;
    ctx.fillText(t.foot, W / 2, 1560);

    return canvas;
  }

  function make(opt) {
    var t = THEME[opt && opt.type === 'SJ' ? 'SJ' : 'LN'];
    return loadImage(t.logo).then(function (img) {
      var c = document.createElement('canvas');
      draw(c, Object.assign({}, opt, { logoImg: img }));
      return c;
    });
  }

  global.CEO_COUPON_CARD = {
    draw: function (canvas, opt) {
      var t = THEME[opt && opt.type === 'SJ' ? 'SJ' : 'LN'];
      if (opt && opt.logoImg) return draw(canvas, opt);
      loadImage(t.logo).then(function (img) { draw(canvas, Object.assign({}, opt, { logoImg: img })); });
      return draw(canvas, opt);
    },
    make: make,
    theme: THEME,
    size: { w: W, h: H }
  };
})(typeof window !== 'undefined' ? window : globalThis);
