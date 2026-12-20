/* =========================================================================
   sage_brain_volume.js — 「세이지 순수 과학 두뇌 · 실시간 학습 볼륨」 모션
   ─────────────────────────────────────────────────────────────────────────
   · 명운사주(myeongunsaju.com) 세이지 사주 영역 · 라노 CEO 관제실 세이지 사주 영역 공용
   · sage-brain-stats.json 의 **실제 지식창고 건수**로만 볼륨·시냅스·LEVEL·버전을 계산합니다.
     (랜덤 상승·지어낸 수치 없음: 자료가 늘면 게이지와 버전이 실제로 올라갑니다)
   · 순수 Canvas 2D + CSS (외부 라이브러리 0) — 크리스털 구체 · 에메랄드/골드 신경망
     · 아래에서 차오르는 데이터 볼륨 바 · 다크 옵시디언 하이테크 배경
   · 사용: <div data-sage-volume></div>  (스크립트가 스스로 그 자리에 그립니다)
   ========================================================================= */
(function () {
  'use strict';
  var SELF = document.currentScript || (function () { var s = document.getElementsByTagName('script'); return s[s.length - 1]; })();
  var REMOTE = 'https://myeongunsaju.com/sage-brain-stats.json';
  var LSK = 'sage.brain.stats.v2';
  var TAU = Math.PI * 2;
  var REDUCE = false;
  try { REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  /* ────────────── 작은 도구들 ────────────── */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function pad2(k) { return (k < 10 ? '0' : '') + k; }
  function kstHourKey() {
    var d = new Date(Date.now() + 9 * 3600e3);
    return '' + d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + pad2(d.getUTCHours());
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function compact(n) { try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); } }
  function pct(v) { return Math.round(clamp(v, 0, 1) * 100) + '%'; }

  /* ────────────── 실시간 학습 피드 문장 (전부 실제 지식창고 수치로만) ────────────── */
  function feedLines(M) {
    var out = [];
    var day = M.lastUpdated || '오늘';
    if (M.classics > 0) out.push('📚 ' + M.classics + '대 명리 고전(자평진전·적천수·궁통보감 등) 용신 체계 교차 검산 중…');
    if (M.lectures > 0) out.push('🎙️ 원장 직강 ' + compact(M.lectures) + '편 실전 통변 패턴 대조 학습 중…');
    if (M.rules > 0) out.push('📐 실전 통변 규칙 ' + compact(M.rules) + '개 오차율 0% 점검 중…');
    out.push('⏰ 매일 08:00 실제 인물·사건 사주 딥러닝 검증 예약 가동 중');
    if (M.cases > 0) out.push('🔎 일일 딥러닝 검증 사례 ' + compact(M.cases) + '건 누적 — ' + day + ' 검증분 반영');
    else out.push('📊 일일 딥러닝 검증 사례 0건 — 매일 08:00 자동 검증부터 차례로 쌓입니다');
    out.push('🧠 지식창고 ' + compact(M.total) + '건 · 시냅스 발광 ' + pct(M.glow) + ' — ' + M.toNext + '건 더 쌓이면 LEVEL ' + (M.level + 1));
    out.push('🗂️ 지식창고 ' + M.ver + (M.auto ? ' — 자료가 늘어 자동 승격' : ' — 자료가 쌓이면 실제로 올라갑니다'));
    return out;
  }
  function startTicker(host, M) {
    host.__svLines = feedLines(M);
    var a = host.querySelector('#svTickA'), b = host.querySelector('#svTickB');
    if (!a || !b) return;
    if (host.__svTickOn) return;
    host.__svTickOn = true;
    var idx = 0, flip = false;
    var step = function () {
      var lines = host.__svLines || [];
      if (!lines.length) return;
      var el = flip ? b : a, other = flip ? a : b;
      el.textContent = lines[idx % lines.length];
      el.classList.add('on');
      other.classList.remove('on');
      flip = !flip; idx++;
    };
    step();
    host.__svTick = setInterval(function () { if (!document.hidden) step(); }, 3800);
  }
  function baseURL() {
    /* 이 파일은 <사이트>/assets/ 아래에 있으므로 한 단계 위가 사이트(또는 /ceo/) 뿌리입니다 */
    var src = (SELF && SELF.src) || '';
    try { return new URL('..', src || location.href).href; } catch (e) { return location.href.replace(/[^/]*$/, ''); }
  }

  /* ────────────── 스타일 (한 번만 주입) ────────────── */
  var CSS = ''
    + '.sv-wrap{position:relative;display:block;margin:14px 0 4px;border-radius:20px;overflow:hidden;'
    + ' background:radial-gradient(120% 90% at 50% 0%,#0B1A18 0%,#06100F 46%,#03070A 100%);'
    + ' border:1px solid rgba(212,175,90,.34);box-shadow:0 18px 40px -22px rgba(0,0,0,.75), inset 0 1px 0 rgba(255,255,255,.05);'
    + ' color:#E9F7F0;font-family:inherit;box-sizing:border-box;-webkit-font-smoothing:antialiased;}'
    + '.sv-wrap *,.sv-wrap *:before,.sv-wrap *:after{box-sizing:border-box;}'
    + '.sv-wrap:before{content:"";position:absolute;inset:0;pointer-events:none;'
    + ' background-image:linear-gradient(rgba(80,220,180,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(80,220,180,.045) 1px,transparent 1px);'
    + ' background-size:34px 34px,34px 34px;mask-image:radial-gradient(120% 80% at 50% 40%,#000 30%,transparent 78%);'
    + ' -webkit-mask-image:radial-gradient(120% 80% at 50% 40%,#000 30%,transparent 78%);opacity:.9;}'
    + '.sv-wrap:after{content:"";position:absolute;left:0;right:0;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(242,201,107,.65),rgba(120,255,210,.55),transparent);}'
    + '.sv-in{position:relative;padding:13px 14px 12px;z-index:1;}'
    + '.sv-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px;}'
    + '.sv-eyebrow{display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 9px;border-radius:999px;'
    + ' background:rgba(34,211,160,.10);border:1px solid rgba(120,255,210,.28);color:#9DF5D2;'
    + ' font-size:calc(10.4px*var(--fs,1));font-weight:800;letter-spacing:.08em;text-transform:uppercase;}'
    + '.sv-eyebrow i{width:6px;height:6px;border-radius:50%;background:#34E0A8;box-shadow:0 0 8px #34E0A8;animation:svPulse 2.2s ease-in-out infinite;}'
    + '.sv-title{font-size:calc(15.4px*var(--fs,1));font-weight:800;letter-spacing:-.02em;color:#F3FBF7;line-height:1.25;}'
    + '.sv-title b{color:#F2C96B;font-weight:900;}'
    + '.sv-title .sv-logo{display:inline-block;width:28px;height:28px;margin-right:7px;vertical-align:-6px;border-radius:50%;object-fit:contain;'
    + ' filter:drop-shadow(0 0 7px rgba(255,214,120,.65)) drop-shadow(0 0 12px rgba(110,231,200,.3));}'
    + '.sv-sp{flex:1 1 auto;}'
    + '.sv-ver{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 10px;border-radius:8px;'
    + ' background:linear-gradient(180deg,rgba(242,201,107,.22),rgba(201,146,47,.14));border:1px solid rgba(242,201,107,.55);'
    + ' color:#FFE7B0;font-size:calc(11.6px*var(--fs,1));font-weight:900;letter-spacing:.02em;box-shadow:0 0 14px rgba(242,201,107,.18);}'
    + '.sv-ver.up{animation:svVerUp 1.8s ease-out 2;}'
    + '.sv-ver em{font-style:normal;font-size:calc(9.6px*var(--fs,1));font-weight:800;color:#C8A96A;letter-spacing:0;margin-right:4px;}'
    + '.sv-ver b{font-size:inherit;font-weight:900;}'
    /* ── 24시간 학습 가동 중 — 숨 쉬는 에메랄드 맥박 배지 ── */
    + '.sv-pulse{position:relative;display:flex;align-items:center;gap:8px;margin:0 0 9px;padding:7px 11px;border-radius:11px;overflow:hidden;'
    + ' background:linear-gradient(90deg,rgba(26,196,144,.20),rgba(22,170,126,.07) 48%,rgba(242,201,107,.12));'
    + ' border:1px solid rgba(90,240,196,.32);animation:svBreath 3.8s ease-in-out infinite;}'
    + '.sv-pulse:after{content:"";position:absolute;top:0;bottom:0;left:-45%;width:38%;pointer-events:none;'
    + ' background:linear-gradient(90deg,transparent,rgba(190,255,235,.20),transparent);animation:svSweep 5.4s linear infinite;}'
    + '.sv-pulse .d{position:relative;flex:0 0 auto;width:9px;height:9px;border-radius:50%;background:#2FF0B4;animation:svRing 2.1s ease-out infinite;}'
    + '.sv-pulse b{position:relative;z-index:1;font-size:calc(12.6px*var(--fs,1));font-weight:900;color:#C9FFEA;letter-spacing:-.01em;white-space:nowrap;}'
    + '.sv-pulse em{position:relative;z-index:1;font-style:normal;flex:1 1 auto;min-width:0;font-size:calc(10.6px*var(--fs,1));font-weight:700;color:#9FE0CA;letter-spacing:-.01em;'
    + ' white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
    + '.sv-pulse .w{position:relative;z-index:1;flex:0 0 auto;font-size:calc(10.2px*var(--fs,1));font-weight:800;color:#FFE3A6;white-space:nowrap;}'
    /* ── 실시간 학습 피드 — 한 줄 순환 티커 ── */
    + '.sv-tick{position:relative;display:flex;align-items:center;gap:7px;margin:8px 0 0;padding:6px 9px;border-radius:9px;'
    + ' background:rgba(6,22,19,.62);border:1px solid rgba(120,255,210,.18);overflow:hidden;}'
    + '.sv-tick .k{flex:0 0 auto;font-size:calc(9.4px*var(--fs,1));font-weight:900;letter-spacing:.06em;color:#06201A;'
    + ' background:linear-gradient(180deg,#8CF8D4,#2FD9A6);padding:1.5px 6px;border-radius:5px;}'
    + '.sv-tick .m{position:relative;flex:1 1 auto;min-width:0;height:16px;overflow:hidden;}'
    + '.sv-tick .m span{position:absolute;left:0;top:0;right:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
    + ' font-size:calc(11px*var(--fs,1));font-weight:800;color:#DEFBF0;letter-spacing:-.01em;line-height:16px;'
    + ' opacity:0;transform:translateY(8px);transition:opacity .32s ease,transform .32s ease;}'
    + '.sv-tick .m span.on{opacity:1;transform:translateY(0);}'
    + '.sv-stage{position:relative;width:100%;height:342px;border-radius:14px;overflow:hidden;}'
    + '.sv-cv{position:absolute;inset:0;width:100%;height:100%;display:block;}'
    + '.sv-hud{position:absolute;inset:0;pointer-events:none;}'
    + '.sv-chip{position:absolute;display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:7px;'
    + ' background:rgba(4,12,12,.62);border:1px solid rgba(120,255,210,.22);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);'
    + ' color:#CFF7E7;font-size:calc(10.2px*var(--fs,1));font-weight:800;letter-spacing:.04em;}'
    + '.sv-chip.lv{left:9px;top:9px;color:#FFE7B0;border-color:rgba(242,201,107,.42);background:rgba(36,22,4,.55);}'
    + '.sv-chip.lv b{font-size:calc(11.6px*var(--fs,1));font-weight:900;}'
    + '.sv-chip.live{right:9px;top:9px;background:rgba(4,30,24,.66);border-color:rgba(120,255,210,.42);color:#C7FFEA;}'
    + '.sv-chip.live i{width:6px;height:6px;border-radius:50%;background:#34E0A8;box-shadow:0 0 8px #34E0A8;animation:svPulse 1.6s ease-in-out infinite;}'
    + '.sv-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 2px 0;flex-wrap:wrap;}'
    + '.sv-foot span{font-size:calc(10.4px*var(--fs,1));font-weight:800;color:#9EBBB1;letter-spacing:-.01em;}'
    + '.sv-foot b{color:#7DF5CB;font-weight:900;}'
    + '.sv-foot .g{color:#FFE3A6;}'
    + '.sv-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin:9px 0 0;}'
    + '.sv-cell{position:relative;padding:8px 9px 7px;border-radius:11px;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02));'
    + ' border:1px solid rgba(150,255,220,.14);overflow:hidden;}'
    + '.sv-cell:before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;background:linear-gradient(180deg,#34E0◎8#34E0A8,#F2C96B);opacity:.85;}'
    + '.sv-cell.g:before{background:linear-gradient(180deg,#F2C96B,#C9922F);}'
    + '.sv-c-k{display:block;font-size:calc(10.4px*var(--fs,1));font-weight:800;color:#A9C9BE;letter-spacing:-.01em;line-height:1.3;white-space:normal;overflow-wrap:anywhere;min-height:2.6em;}'
    + '.sv-c-v{display:flex;align-items:baseline;gap:3px;margin-top:2px;}'
    + '.sv-c-v b{font-size:calc(19px*var(--fs,1));font-weight:900;letter-spacing:-.03em;color:#EFFFF8;line-height:1.1;font-variant-numeric:tabular-nums;}'
    + '.sv-c-v.g b{color:#FFE3A6;}'
    + '.sv-c-v span{font-size:calc(10px*var(--fs,1));font-weight:800;color:#8FB6A9;}'
    + '.sv-c-sub{display:block;margin-top:3px;font-size:calc(9.4px*var(--fs,1));font-weight:800;color:#8FD9C0;letter-spacing:-.015em;line-height:1.35;}'
    + '.sv-meter{display:flex;align-items:center;gap:9px;margin:9px 0 0;flex-wrap:wrap;}'
    + '.sv-ml{font-size:calc(10.8px*var(--fs,1));font-weight:800;color:#B9D8CD;white-space:nowrap;}'
    + '.sv-ml b{color:#FFE3A6;}'
    + '.sv-bar{position:relative;flex:1 1 120px;height:8px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;'
    + ' box-shadow:inset 0 1px 2px rgba(0,0,0,.5);min-width:90px;}'
    + '.sv-bar i{position:absolute;left:0;top:0;bottom:0;width:0%;border-radius:999px;'
    + ' background:linear-gradient(90deg,#1FBF8E,#34E0A8 55%,#F2C96B);box-shadow:0 0 12px rgba(52,224,168,.55);transition:width 1.1s cubic-bezier(.22,.8,.24,1);}'
    + '.sv-tot{font-size:calc(10.8px*var(--fs,1));font-weight:900;color:#EFFFF8;white-space:nowrap;font-variant-numeric:tabular-nums;}'
    + '.sv-note{margin:8px 0 0;font-size:calc(10.6px*var(--fs,1));line-height:1.6;font-weight:700;color:#9EBBB1;letter-spacing:-.01em;}'
    + '.sv-note b{color:#D9F3E8;font-weight:800;}'
    + '.sv-note em{font-style:normal;color:#FFE3A6;font-weight:800;}'
    + '.sv-wrap[data-sv-size="compact"] .sv-stage{height:272px;}'
    + '.sv-wrap[data-sv-size="compact"] .sv-grid{gap:6px;}'
    + '@media (min-width:1000px){ .sv-stage{height:392px;} }'
    + '@media (max-width:640px){'
    + ' .sv-stage{height:272px;}'
    + ' .sv-pulse{padding:6px 9px;gap:6px;}'
    + ' .sv-pulse em{display:none;}'
    + ' .sv-pulse .w{margin-left:auto;}'
    + ' .sv-pulse b{font-size:calc(12px*var(--fs,1));}'
    + ' .sv-tick{padding:5px 7px;gap:6px;}'
    + ' .sv-tick .m span{font-size:calc(10.4px*var(--fs,1));}'
    + ' .sv-grid{grid-template-columns:repeat(2,1fr);}'
    + ' .sv-c-v b{font-size:calc(17px*var(--fs,1));}'
    + ' .sv-in{padding:11px 11px 10px;}'
    + ' .sv-eyebrow{order:1;} .sv-ver{order:2;margin-left:auto;} .sv-sp{display:none;} .sv-title{order:3;flex:1 1 100%;}'
    + ' .sv-title{font-size:calc(14.2px*var(--fs,1));}'
    + '}'
    + '@media (max-width:380px){ .sv-stage{height:250px;} .sv-pulse .w{display:none;} }'
    + '@keyframes svPulse{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}'
    + '@keyframes svBreath{0%,100%{box-shadow:inset 0 0 16px rgba(40,220,165,.08);border-color:rgba(90,240,196,.26)}50%{box-shadow:inset 0 0 30px rgba(40,220,165,.20);border-color:rgba(130,255,214,.48)}}'
    + '@keyframes svSweep{0%{left:-45%}70%{left:110%}100%{left:110%}}'
    + '@keyframes svRing{0%{box-shadow:0 0 10px #2FF0B4,0 0 0 0 rgba(47,240,180,.55)}70%{box-shadow:0 0 12px #2FF0B4,0 0 0 9px rgba(47,240,180,0)}100%{box-shadow:0 0 10px #2FF0B4,0 0 0 0 rgba(47,240,180,0)}}'
    + '@keyframes svVerUp{0%{transform:translateY(0);box-shadow:0 0 0 rgba(242,201,107,0)}35%{transform:translateY(-3px);box-shadow:0 0 22px rgba(242,201,107,.75)}100%{transform:translateY(0)}}'
    + '.sv-wrap[data-sv-state="loading"] .sv-ver{opacity:.55;}'
    + '.sv-wrap[data-sv-state="offline"] .sv-chip.src{color:#FFC9A6;border-color:rgba(255,150,90,.4);}';
  CSS = CSS.replace('#34E0◎8#34E0A8', '#34E0A8');

  function injectCSS() {
    if (document.getElementById('sv-css')) return;
    var st = document.createElement('style');
    st.id = 'sv-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ────────────── 데이터 → 지표 (실제 건수만 사용) ────────────── */
  function metrics(d) {
    var classics = Math.max(0, num(d.classics, 0));
    var lectures = Math.max(0, num(d.lectures, 0));
    var rules = Math.max(0, num(d.rules, 0));
    var cases = Math.max(0, num(d.dailyCases, 0));
    var total = classics + lectures + rules + cases;
    var cap = d.capacity || {};
    var cCap = Math.max(1, num(cap.classics, 12));
    var lCap = Math.max(1, num(cap.lectures, 300));
    var rCap = Math.max(1, num(cap.rules, 300));
    var dCap = Math.max(1, num(cap.dailyCases, 365));
    var capTotal = cCap + lCap + rCap + dCap;
    var overall = clamp(total / capTotal, 0, 1);
    var level = 1 + Math.floor(total / 50);
    var inLevel = total % 50;
    var glow = 0.46 + 0.54 * overall;                     /* 시냅스 발광 강도 */
    var synRate = 0.66 + 0.95 * clamp(rules / rCap, 0, 1); /* 통변 규칙이 많을수록 시냅스가 더 자주 발화 */
    /* 버전: JSON 값 vs 실제 건수로 자동 승격된 값 중 높은 쪽 */
    var vJson = parseVer(d.version);
    var base = d.baseline || {};
    var baseItems = num(base.items, total);
    var step = Math.max(1, num(d.versionStepItems, 20));
    var bumps = Math.max(0, Math.floor((total - baseItems) / step));
    var vAuto = parseVer(base.version || d.version) + bumps * 0.1;
    var vShow = Math.max(vJson, Math.round(vAuto * 10) / 10);
    var auto = vShow > vJson + 1e-9;
    /* 볼륨 바 46개 — 4개 지식군이 차지하는 비율대로 나눠, 각 군의 채움률이 곧 진폭 */
    var N = 46;
    var groups = [
      { n: 7, fill: clamp(classics / cCap, 0, 1), gold: true },
      { n: 15, fill: clamp(lectures / lCap, 0, 1), gold: false },
      { n: 13, fill: clamp(rules / rCap, 0, 1), gold: false },
      { n: 11, fill: clamp(cases / dCap, 0, 1), gold: true }
    ];
    var bars = [];
    for (var gi = 0; gi < groups.length; gi++) {
      for (var k = 0; k < groups[gi].n && bars.length < N; k++) {
        bars.push({ amp: 0.10 + 0.90 * groups[gi].fill, gold: groups[gi].gold, g: gi });
      }
    }
    while (bars.length < N) bars.push({ amp: 0.1, gold: false, g: 0 });
    return {
      classics: classics, lectures: lectures, rules: rules, cases: cases,
      total: total, level: level, inLevel: inLevel,
      toNext: 50 - inLevel, gauge: inLevel / 50,
      overall: overall, glow: glow, synRate: synRate,
      ver: formatVer(vShow), auto: auto, bars: bars,
      lastUpdated: d.lastUpdated || '', labels: d.labels || {}
    };
  }
  function parseVer(v) {
    var m = /([0-9]+)(?:\.([0-9]+))?/.exec(String(v || ''));
    if (!m) return 0;
    return num(m[1], 0) + num(m[2] || 0, 0) / 10;
  }
  function formatVer(v) { return 'v' + v.toFixed(1); }
  function valid(d) {
    return !!d && typeof d === 'object' && typeof d.schema === 'string' && d.schema.indexOf('sage-brain-stats') === 0
      && (typeof d.classics === 'number' || typeof d.lectures === 'number' || typeof d.rules === 'number');
  }

  /* ────────────── 데이터 불러오기 (실패 시 마지막 정상값) ────────────── */
  function loadJSON(url) {
    var ctrl = null, timer = 0;
    var opts = { credentials: 'omit', mode: 'cors', cache: 'no-cache' };
    try { ctrl = new AbortController(); opts.signal = ctrl.signal; } catch (e) {}
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 4500);
    return fetch(url, opts).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var ct = r.headers.get('content-type') || '';
      /* 명운사주는 없는 주소를 index.html(200)로 돌려주므로 JSON 인지 반드시 확인합니다 */
      if (ct && ct.indexOf('json') < 0 && ct.indexOf('text/plain') < 0) throw new Error('not-json');
      return r.json();
    }).then(function (d) {
      if (timer) clearTimeout(timer);
      if (!valid(d)) throw new Error('schema');
      return d;
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function loadStats(cb) {
    var base = baseURL();
    var q = '?h=' + kstHourKey();
    var list = [];
    /* 2026-12-16 — 관제실(llano.co.kr/ceo/)에는 sage-brain-stats.json 이 없어
       로컬을 먼저 찾으면 진입할 때마다 콘솔 404 가 1건 떴습니다.
       이제 명운사주 원본(REMOTE)을 먼저 읽고, 그게 실패할 때만 같은 사이트 파일을 봅니다. */
    if (REMOTE.indexOf(base) === 0) {
      list.push(base + 'sage-brain-stats.json' + q);
    } else {
      list.push(REMOTE + q);
      list.push(base + 'sage-brain-stats.json' + q);
    }
    var i = 0;
    function next() {
      if (i >= list.length) { cb(null); return; }
      var u = list[i++];
      loadJSON(u).then(function (d) {
        try { localStorage.setItem(LSK, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {}
        cb(d);
      }).catch(function () { next(); });
    }
    next();
  }
  function cachedStats() {
    try {
      var raw = localStorage.getItem(LSK);
      if (!raw) return null;
      var o = JSON.parse(raw);
      return valid(o && o.data) ? o.data : null;
    } catch (e) { return null; }
  }

  /* ────────────── 스프라이트 캐시 ────────────── */
  var SPR = {};
  function sprite(key, r, g, b) {
    if (SPR[key]) return SPR[key];
    var s = 64, cn = document.createElement('canvas');
    cn.width = cn.height = s;
    var x = cn.getContext('2d');
    var grd = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.16, 'rgba(' + r + ',' + g + ',' + b + ',.92)');
    grd.addColorStop(0.42, 'rgba(' + r + ',' + g + ',' + b + ',.22)');
    grd.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = grd;
    x.fillRect(0, 0, s, s);
    SPR[key] = cn;
    return cn;
  }

  /* ────────────── 두뇌 형상 (한 번 생성) ────────────── */
  var NODES = [], EDGES = [], PULSES = [], MOTES = [], GYRI = [];
  function buildBrain() {
    NODES = []; EDGES = []; PULSES = []; MOTES = [];
    var per = REDUCE ? 62 : 92, i, j, s;
    for (s = -1; s <= 1; s += 2) {
      for (i = 0; i < per; i++) {
        var y = 1 - (i + 0.5) * 2 / per;
        var rr = Math.sqrt(Math.max(0, 1 - y * y));
        var ph = i * 2.399963229728653 + (s > 0 ? 0.83 : 0);
        var x = Math.cos(ph) * rr, z = Math.sin(ph) * rr;
        var X = s * Math.max(0.245, Math.abs(x));            /* 정중선(반구 사이 틈) */
        var Y = y * 1.02 + 0.05 * Math.cos(y * 2.4);        /* 위쪽이 살짝 더 둥글게 */
        var Z = z * 0.92;
        var wr = 1 + 0.055 * Math.sin(6.2 * ph) * Math.cos(3.1 * y) + 0.028 * Math.sin(11.3 * ph + 2 * y); /* 주름(이랑) */
        NODES.push({
          x: X * wr, y: Y * wr, z: Z * wr, h: s,
          ph: (i * 1.7 + (s > 0 ? 2.1 : 0)) % TAU,
          gold: (Math.abs(y) > 0.52 && Math.abs(z) < 0.55) || (Math.abs(x) > 0.72 && y > -0.1)
        });
      }
    }
    var seen = {}, k = REDUCE ? 2 : 3;
    for (i = 0; i < NODES.length; i++) {
      var a = NODES[i], best = [];
      for (j = 0; j < NODES.length; j++) {
        if (i === j) continue;
        var b = NODES[j];
        if (a.h !== b.h && Math.abs(a.x) > 0.34) continue;   /* 반구 사이는 정중선 근처만 잇습니다 */
        var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        best.push([dx * dx + dy * dy + dz * dz, j]);
      }
      best.sort(function (p, q) { return p[0] - q[0]; });
      for (var n2 = 0; n2 < k && n2 < best.length; n2++) {
        var j2 = best[n2][1];
        var key = i < j2 ? i + '_' + j2 : j2 + '_' + i;
        if (seen[key]) continue;
        seen[key] = 1;
        EDGES.push([i, j2, Math.random() < 0.26 ? 1 : 0]);
      }
    }
    var MN = REDUCE ? 16 : 34;
    for (i = 0; i < MN; i++) MOTES.push({ a: Math.random() * TAU, r: 0.15 + Math.random() * 0.72, y: Math.random(), sp: 0.05 + Math.random() * 0.09, ph: Math.random() * TAU });
    /* 뇌 주름(이랑) — 반구를 앞뒤로 감는 곡선 7가닥씩. 점만으로는 공처럼 보여서 */
    GYRI = [];
    for (s = -1; s <= 1; s += 2) {
      for (j = 0; j < 7; j++) {
        var u = -0.88 + 1.76 * (j / 6);
        var pts = [], last = null;
        for (var k = 0; k <= 26; k++) {
          var th = -1.42 + (2.84 * k / 26);
          var yy2 = Math.sin(th);
          var zz2 = Math.cos(th) * Math.sqrt(Math.max(0, 1 - u * u));
          var wob = 1 + 0.05 * Math.sin(k * 1.9 + j * 1.3);
          var pu = { x: s * Math.max(0.245, Math.abs(u)) * 1.01, y: yy2 * 1.02 * wob, z: zz2 * 0.92 * wob };
          pts.push(pu);
          last = pu;
        }
        if (last) GYRI.push({ pts: pts, s: s, w: 0.45 + (j % 3) * 0.12 });
      }
    }
  }

  /* ────────────── 렌더러 ────────────── */
  function Viewer(host) {
    var self = this;
    this.host = host;
    this.M = null;
    this.t0 = 0;
    this.visible = true;
    this.running = false;
    this.cv = host.querySelector('.sv-cv');
    this.ctx = this.cv.getContext('2d');
    this.dpr = 1; this.W = 0; this.H = 0; this.cx = 0; this.cy = 0; this.R = 110; this.BR = 70;
    this.build();
  }
  Viewer.prototype.build = function () {
    var self = this;
    function onResize() { self.resize(); }
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(onResize);
      this.ro.observe(this.cv.parentNode);
    } else {
      window.addEventListener('resize', onResize, false);
    }
    if (window.IntersectionObserver) {
      this.io = new IntersectionObserver(function (es) {
        self.visible = !!(es[0] && es[0].isIntersecting);
        self.sync();
      }, { rootMargin: '120px 0px' });
      this.io.observe(this.host);
    }
    document.addEventListener('visibilitychange', function () { self.sync(); }, false);
    this.resize();
    this.start();
  };
  Viewer.prototype.resize = function () {
    var r = this.cv.parentNode.getBoundingClientRect();
    if (!r.width) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = Math.max(220, Math.round(r.width));
    this.H = Math.max(160, Math.round(r.height));
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.R = Math.min(this.W * 0.315, this.H * 0.415);
    this.BR = this.R * 0.70;
    this.cx = this.W / 2;
    this.cy = this.H * 0.40;
  };
  Viewer.prototype.sync = function () {
    var on = this.visible && !document.hidden;
    if (on && !this.running) this.start();
    if (!on && this.running) { cancelAnimationFrame(this.raf); this.running = false; }
  };
  Viewer.prototype.start = function () {
    if (this.running) return;
    var self = this;
    this.running = true;
    this.t0 = this.t0 || performance.now();
    var step = function (now) {
      if (!self.running) return;
      self.raf = requestAnimationFrame(step);
      self.draw((now - self.t0) / 1000);
    };
    this.raf = requestAnimationFrame(step);
  };
  Viewer.prototype.draw = function (time) {
    var ctx = this.ctx, W = this.W, H = this.H, cx = this.cx, cy = this.cy, R = this.R, BR = this.BR;
    var M = this.M || { glow: 0.5, synRate: 0.7, bars: [], overall: 0 };
    var speed = REDUCE ? 0.22 : 1;
    var t = time * speed;
    var glow = M.glow;
    ctx.clearRect(0, 0, W, H);

    /* 1) 뒤 광원 — 구체 뒤 에메랄드 빛 */
    var g0 = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 1.42);
    g0.addColorStop(0, 'rgba(40,224,170,' + (0.20 * glow).toFixed(3) + ')');
    g0.addColorStop(0.42, 'rgba(22,150,120,' + (0.10 * glow).toFixed(3) + ')');
    g0.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g0;
    ctx.fillRect(0, 0, W, H);

    /* 2) 바닥 동심 링 (구체 아래 원형 무대) */
    this.drawFloor(ctx, t, cx, cy, R, glow);

    /* 3) 유리구 내부 — 은은한 내부 안개 */
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    var gIn = ctx.createRadialGradient(cx, cy - R * 0.15, R * 0.1, cx, cy, R);
    gIn.addColorStop(0, 'rgba(12,44,36,.42)');
    gIn.addColorStop(0.62, 'rgba(5,20,18,.34)');
    gIn.addColorStop(1, 'rgba(2,10,10,.62)');
    ctx.fillStyle = gIn;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    /* 4) 데이터 볼륨 바 — 아래에서 차오르는 에메랄드·골드 */
    this.drawBars(ctx, t, cx, cy, R, M);

    /* 5) 신경망 두뇌 */
    this.drawBrain(ctx, t, cx, cy, R, BR, M);

    /* 6) 떠오르는 입자 */
    this.drawMotes(ctx, t, cx, cy, R);

    /* 7) 유리 — 테두리·반사·스캔라인 */
    this.drawGlass(ctx, t, cx, cy, R, glow);
    ctx.restore();

    /* 8) 무대 위 금빛 받침 */
    this.drawPedestal(ctx, t, cx, cy, R);

    /* 9) 좌우 계측 눈금 — 넓은 화면에서 여백을 과학 장비처럼 채웁니다 */
    this.drawInstruments(ctx, t, cx, cy, R, M);
  };

  Viewer.prototype.drawFloor = function (ctx, t, cx, cy, R, glow) {
    var yb = cy + R * 1.04;
    for (var i = 2; i >= 0; i--) {
      var rx = R * (1.04 + i * 0.24), ry = rx * 0.185;
      ctx.beginPath();
      ctx.strokeStyle = i === 0 ? 'rgba(242,201,107,.42)' : 'rgba(110,220,190,' + (0.14 - i * 0.032).toFixed(3) + ')';
      ctx.lineWidth = i === 0 ? 1.4 : 1;
      ctx.ellipse(cx, yb + i * 1.5, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }
    /* 회전하는 눈금 점 — 무대가 살아 있음을 보여 줍니다 */
    var ring = R * 1.30, ry2 = ring * 0.185, spin = t * 0.18;
    for (var k = 0; k < 40; k++) {
      var a = spin + k * (TAU / 40);
      var x = cx + Math.cos(a) * ring, y = yb + 4.5 + Math.sin(a) * ry2;
      var back = (Math.sin(a) + 1) / 2;
      ctx.globalAlpha = (0.14 + 0.40 * back) * glow;
      ctx.fillStyle = k % 5 === 0 ? 'rgba(242,201,107,.9)' : 'rgba(150,240,215,.8)';
      ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  };

  Viewer.prototype.drawBars = function (ctx, t, cx, cy, R, M) {
    var N = M.bars.length || 46;
    var yb0 = cy + R * 0.60, rx = R * 0.815, ry = R * 0.185;
    var maxH = R * 0.50;
    for (var i = 0; i < N; i++) {
      var bar = M.bars[i] || { amp: 0.1, gold: false };
      var a = -1.30 + (i / (N - 1)) * 2.60;
      var x = cx + Math.sin(a) * rx;
      var yb = yb0 + Math.cos(a) * ry;
      var k = 0.62 + 0.38 * Math.cos(a);
      /* 호흡: 규칙적인 파동이 바를 따라 흐릅니다 (랜덤 아님) */
      var breath = 0.5 + 0.5 * Math.sin(t * 1.55 - i * 0.33);
      var rip = 0.80 + 0.20 * Math.sin(i * 1.87 + 0.7);   /* 고정된 결 — 데이터가 아니라 모양입니다 */
      var hgt = maxH * k * bar.amp * rip * (0.50 + 0.52 * breath);
      var w = Math.max(1.7, (rx * 2 / N) * 0.60);
      var g = ctx.createLinearGradient(0, yb, 0, yb - hgt);
      if (bar.gold) {
        g.addColorStop(0, 'rgba(242,201,107,.14)');
        g.addColorStop(0.5, 'rgba(242,201,107,.74)');
        g.addColorStop(1, 'rgba(255,242,198,1)');
      } else {
        g.addColorStop(0, 'rgba(34,211,160,.14)');
        g.addColorStop(0.5, 'rgba(34,211,160,.72)');
        g.addColorStop(1, 'rgba(214,255,240,1)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      var rr = Math.min(w / 2, 3);
      ctx.moveTo(x - w / 2, yb);
      ctx.lineTo(x - w / 2, yb - hgt + rr);
      ctx.quadraticCurveTo(x - w / 2, yb - hgt, x - w / 2 + rr, yb - hgt);
      ctx.lineTo(x + w / 2 - rr, yb - hgt);
      ctx.quadraticCurveTo(x + w / 2, yb - hgt, x + w / 2, yb - hgt + rr);
      ctx.lineTo(x + w / 2, yb);
      ctx.closePath();
      ctx.fill();
      /* 꼭대기 빛방울 */
      var tipA = 0.42 + 0.5 * breath;
      ctx.globalAlpha = tipA * 0.95;
      var sp = bar.gold ? sprite('g', 255, 226, 150) : sprite('e', 150, 255, 226);
      var rad = 3.4 + 2.9 * breath;
      ctx.drawImage(sp, x - rad, yb - hgt - rad, rad * 2, rad * 2);
      ctx.globalAlpha = 1;
    }
    /* 바닥 반사 */
    var gr = ctx.createLinearGradient(0, yb0, 0, yb0 + ry * 1.15);
    gr.addColorStop(0, 'rgba(150,255,225,.16)');
    gr.addColorStop(1, 'rgba(150,255,225,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(cx - rx, yb0 - 1, rx * 2, ry * 1.2);
  };

  Viewer.prototype.drawBrain = function (ctx, t, cx, cy, R, BR, M) {
    var yaw = 0.55 + t * 0.155, pitch = -0.14 + 0.055 * Math.sin(t * 0.42);
    var c1 = Math.cos(yaw), s1 = Math.sin(yaw), c2 = Math.cos(pitch), s2 = Math.sin(pitch);
    var cyB = cy - R * 0.045;
    function proj(px, py, pz) {
      var x1 = px * c1 + pz * s1;
      var z1 = -px * s1 + pz * c1;
      var y1 = py * c2 - z1 * s2;
      var z2 = py * s2 + z1 * c2;
      var k = 3.6 / (3.6 + z2 * 0.9);
      return { x: cx + x1 * BR * k, y: cyB + y1 * BR * k, z: z2, k: k };
    }
    var i, j;
    /* 뇌 전체를 감싸는 은은한 볼륨광 — 점만 보이지 않게 덩어리감을 줍니다 */
    var vg = ctx.createRadialGradient(cx, cyB, BR * 0.15, cx, cyB, BR * 1.12);
    vg.addColorStop(0, 'rgba(46,220,170,.13)');
    vg.addColorStop(0.55, 'rgba(28,170,140,.07)');
    vg.addColorStop(1, 'rgba(10,60,50,0)');
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.arc(cx, cyB, BR * 1.12, 0, TAU); ctx.fill();

    /* 뇌 주름(이랑) 곡선 */
    for (i = 0; i < GYRI.length; i++) {
      var gy = GYRI[i], pts = gy.pts;
      ctx.beginPath();
      var started = false, zsum = 0;
      for (j = 0; j < pts.length; j++) {
        var pp = proj(pts[j].x, pts[j].y, pts[j].z);
        zsum += pp.z;
        if (!started) { ctx.moveTo(pp.x, pp.y); started = true; }
        else ctx.lineTo(pp.x, pp.y);
      }
      var zm = zsum / pts.length;
      var ga = (0.40 - 0.20 * clamp(zm, -1, 1)) * M.glow;
      if (ga <= 0.01) { continue; }
      ctx.strokeStyle = 'rgba(120,255,215,' + ga.toFixed(3) + ')';
      ctx.lineWidth = gy.w;
      ctx.stroke();
    }

    var n = NODES.length, P = new Array(n);
    for (i = 0; i < n; i++) {
      var nd = NODES[i];
      var ac = 0.99 + 0.012 * Math.sin(t * 1.7 + nd.ph);   /* 두뇌가 아주 미세하게 숨쉬게 */
      P[i] = proj(nd.x * ac, nd.y * ac, nd.z * ac);
    }
    /* 시냅스(연결) */
    for (i = 0; i < EDGES.length; i++) {
      var e = EDGES[i], A = P[e[0]], B = P[e[1]];
      var dep = (A.z + B.z) / 2;
      var al = (0.48 - 0.28 * clamp(dep, -1, 1)) * M.glow;
      if (al <= 0.012) continue;
      ctx.strokeStyle = e[2] ? 'rgba(242,201,107,' + al.toFixed(3) + ')' : 'rgba(70,226,180,' + al.toFixed(3) + ')';
      ctx.lineWidth = 0.8 * ((A.k + B.k) / 2);
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.stroke();
    }
    /* 노드 발광 — 시냅스 발광 강도(M.glow)에 비례 */
    var spE = sprite('e', 90, 246, 190), spG = sprite('g', 255, 214, 130);
    for (i = 0; i < n; i++) {
      var p = P[i], nd2 = NODES[i];
      var front = clamp((1 - p.z) / 2, 0, 1);
      var flick = 0.62 + 0.38 * Math.sin(t * 2.3 + nd2.ph * 2.4);
      var rad = (2.3 + 3.3 * front) * (0.85 + 0.3 * flick) * p.k;
      ctx.globalAlpha = (0.28 + 0.72 * front) * M.glow * (0.72 + 0.3 * flick);
      var sp = nd2.gold ? spG : spE;
      ctx.drawImage(sp, p.x - rad * 2.6, p.y - rad * 2.6, rad * 5.2, rad * 5.2);
    }
    ctx.globalAlpha = 1;
    /* 정중선(대뇌 세로틈) — 두 반구를 갈라 주어 공이 아니라 '뇌'로 읽히게 */
    var seam = ctx.createLinearGradient(cx - BR * 0.055, 0, cx + BR * 0.055, 0);
    seam.addColorStop(0, 'rgba(3,12,11,0)');
    seam.addColorStop(0.38, 'rgba(3,12,11,.30)');
    seam.addColorStop(0.5, 'rgba(3,12,11,.46)');
    seam.addColorStop(0.62, 'rgba(3,12,11,.30)');
    seam.addColorStop(1, 'rgba(3,12,11,0)');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cyB, BR * 0.06, BR * 0.80, 0, 0, TAU);
    ctx.fillStyle = seam;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cyB - BR * 0.80);
    ctx.lineTo(cx, cyB + BR * 0.80);
    ctx.strokeStyle = 'rgba(255,232,170,.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    /* 중심 핵 — 금빛 데이터 코어 */
    var pulse = 0.86 + 0.14 * Math.sin(t * 1.9);
    var cg = ctx.createRadialGradient(cx, cyB, 0, cx, cyB, BR * 0.40 * pulse);
    cg.addColorStop(0, 'rgba(255,247,214,.95)');
    cg.addColorStop(0.22, 'rgba(255,214,120,.62)');
    cg.addColorStop(0.55, 'rgba(242,170,60,.16)');
    cg.addColorStop(1, 'rgba(242,170,60,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cyB, BR * 0.42 * pulse, 0, TAU); ctx.fill();

    /* 시냅스 빛 입자 — 선을 타고 실제로 흐릅니다 */
    var maxP = REDUCE ? 8 : 34;
    if (PULSES.length < maxP && Math.random() < 0.85 * M.synRate) {
      PULSES.push({ e: (Math.random() * EDGES.length) | 0, p: 0, sp: 0.55 + Math.random() * 0.85, gold: Math.random() < 0.32, w: 0.7 + Math.random() * 0.7 });
    }
    for (i = PULSES.length - 1; i >= 0; i--) {
      var pu = PULSES[i];
      pu.p += 0.012 * pu.sp * M.synRate;
      if (pu.p >= 1) { PULSES.splice(i, 1); continue; }
      var ed = EDGES[pu.e]; if (!ed) { PULSES.splice(i, 1); continue; }
      var A2 = P[ed[0]], B2 = P[ed[1]];
      var px = A2.x + (B2.x - A2.x) * pu.p, py = A2.y + (B2.y - A2.y) * pu.p;
      var f2 = clamp((1 - (A2.z + (B2.z - A2.z) * pu.p)) / 2, 0, 1);
      var rr2 = (1.7 + 2.4 * f2) * pu.w;
      ctx.globalAlpha = (0.45 + 0.55 * f2) * (0.6 + 0.4 * M.glow);
      ctx.drawImage(pu.gold ? spG : spE, px - rr2 * 3.4, py - rr2 * 3.4, rr2 * 6.8, rr2 * 6.8);
    }
    ctx.globalAlpha = 1;
  };

  /* 좌우 계측 눈금 + 데이터 스트림 — 넓은 PC 화면의 여백을 장비 느낌으로 채웁니다 */
  Viewer.prototype.drawInstruments = function (ctx, t, cx, cy, R, M) {
    if (this.W < 600) return;
    var pad = Math.max(12, (this.W / 2 - R * 1.42));
    var top = cy - R * 0.95, bottom = cy + R * 0.95, i, y;
    ctx.save();
    ctx.strokeStyle = 'rgba(120,230,200,.28)';
    ctx.lineWidth = 1;
    for (i = 0; i <= 16; i++) {
      y = top + (bottom - top) * i / 16;
      var long = i % 4 === 0;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + (long ? 13 : 6), y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.W - pad, y);
      ctx.lineTo(this.W - pad - (long ? 13 : 6), y);
      ctx.stroke();
    }
    /* 세로 캡션 */
    ctx.globalAlpha = 0.34;
    ctx.font = '800 9px system-ui,-apple-system,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(180,255,235,.75)';
    ctx.translate(pad + 26, cy);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('NEURAL SYNAPSE MAP', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.font = '800 9px system-ui,-apple-system,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,231,176,.78)';
    ctx.translate(this.W - pad - 26, cy);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('KNOWLEDGE VOLUME ' + M.total, 0, 0);
    ctx.restore();

    /* 배경 데이터 스트림 — 점선 세로줄이 천천히 흐릅니다 */
    ctx.save();
    var cols = Math.min(6, Math.floor((this.W / 2 - R * 1.5) / 26));
    for (var c = 0; c < cols; c++) {
      var off = 34 + c * 26;
      for (var side = 0; side < 2; side++) {
        var x = side ? this.W - off : off;
        var ph = (c * 0.37 + side * 1.9);
        for (var k = 0; k < 22; k++) {
          var yy = top + ((k / 22 + t * (0.05 + 0.012 * c) + ph) % 1) * (bottom - top);
          var a = 0.05 + 0.10 * (0.5 + 0.5 * Math.sin(k * 0.9 + t * 1.6 + ph));
          ctx.fillStyle = (k + c) % 5 === 0 ? 'rgba(242,201,107,' + a.toFixed(3) + ')' : 'rgba(120,240,205,' + a.toFixed(3) + ')';
          ctx.fillRect(x, yy, 1.4, 5);
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  Viewer.prototype.drawMotes = function (ctx, t, cx, cy, R) {
    for (var i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      var yy = 1 - ((m.y + t * m.sp) % 1);
      if (yy > 1) continue;
      var rr = m.r * R * (0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - Math.pow(yy * 2 - 1, 2))));
      var x = cx + Math.cos(m.a + t * 0.05) * rr;
      var y = cy + (yy * 2 - 1) * R * 0.92;
      var tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.6 + m.ph));
      ctx.globalAlpha = 0.62 * tw;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255,226,160,.95)' : 'rgba(180,255,235,.95)';
      ctx.beginPath(); ctx.arc(x, y, 1.1 + tw * 1.1, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  Viewer.prototype.drawGlass = function (ctx, t, cx, cy, R, glow) {
    /* 안쪽 유리 두께 */
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(190,255,235,.16)';
    ctx.lineWidth = 6;
    ctx.arc(cx, cy, R - 3, 0, TAU);
    ctx.stroke();
    /* 크리스털 테두리 — 에메랄드 → 골드 */
    var rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rim.addColorStop(0, 'rgba(200,255,235,.72)');
    rim.addColorStop(0.42, 'rgba(120,235,198,.42)');
    rim.addColorStop(0.72, 'rgba(242,201,107,.55)');
    rim.addColorStop(1, 'rgba(255,236,190,.72)');
    ctx.beginPath();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();
    /* 위쪽 반사광 */
    var sg = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.52, 0, cx - R * 0.34, cy - R * 0.52, R * 0.72);
    sg.addColorStop(0, 'rgba(255,255,255,.20)');
    sg.addColorStop(0.5, 'rgba(230,255,248,.05)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    /* 유리 위 스캔라인 (아주 옅게) */
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = 'rgba(180,255,235,.5)';
    ctx.lineWidth = 0.5;
    for (var y = cy - R + 4; y < cy + R; y += 4) {
      var half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
      ctx.beginPath(); ctx.moveTo(cx - half, y); ctx.lineTo(cx + half, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* 위에서 아래로 지나가는 스캔 빔 */
    var sy = cy - R + ((t * 40) % (R * 2));
    var half2 = Math.sqrt(Math.max(0, R * R - (sy - cy) * (sy - cy)));
    var bg = ctx.createLinearGradient(0, sy - 12, 0, sy + 2);
    bg.addColorStop(0, 'rgba(150,255,225,0)');
    bg.addColorStop(1, 'rgba(190,255,235,' + (0.30 * glow).toFixed(3) + ')');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - half2, sy - 12, half2 * 2, 13);

    /* 살아 있는 계측 링 — 구체를 도는 빛 호와 한 번씩 퍼지는 맥박 고리 (지금 가동 중이라는 신호) */
    var spin = t * 0.62;
    for (var q = 0; q < 2; q++) {
      var a0 = spin + q * Math.PI;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 6 + q * 5, a0, a0 + 0.85);
      ctx.strokeStyle = q ? 'rgba(242,201,107,.62)' : 'rgba(120,255,215,.62)';
      ctx.lineWidth = 2;
      ctx.stroke();
      var hx = cx + Math.cos(a0 + 0.85) * (R + 6 + q * 5), hy = cy + Math.sin(a0 + 0.85) * (R + 6 + q * 5);
      var hs = ctx.createRadialGradient(hx, hy, 0, hx, hy, 7);
      hs.addColorStop(0, q ? 'rgba(255,236,190,' + (0.85 * glow).toFixed(3) + ')' : 'rgba(200,255,238,' + (0.85 * glow).toFixed(3) + ')');
      hs.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hs;
      ctx.beginPath(); ctx.arc(hx, hy, 7, 0, TAU); ctx.fill();
    }
    var ph2 = (t % 4.4) / 4.4;
    ctx.beginPath();
    ctx.arc(cx, cy, R * (1.02 + 0.30 * ph2), 0, TAU);
    ctx.strokeStyle = 'rgba(120,255,215,' + (0.24 * (1 - ph2) * glow).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };

  Viewer.prototype.drawPedestal = function (ctx, t, cx, cy, R) {
    var yb = cy + R * 1.04;
    /* 구체가 앉은 금빛 받침 */
    var g = ctx.createLinearGradient(cx - R, yb, cx + R, yb);
    g.addColorStop(0, 'rgba(201,146,47,0)');
    g.addColorStop(0.2, 'rgba(242,201,107,.55)');
    g.addColorStop(0.5, 'rgba(255,241,205,.85)');
    g.addColorStop(0.8, 'rgba(242,201,107,.55)');
    g.addColorStop(1, 'rgba(201,146,47,0)');
    ctx.beginPath();
    ctx.ellipse(cx, yb, R * 0.94, R * 0.075, 0, 0, TAU);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    /* 받침 위 회전 무늬 */
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, yb, R * 0.90, R * 0.07, 0, 0, TAU);
    ctx.clip();
    for (var k = 0; k < 26; k++) {
      var a = t * 0.25 + k * (TAU / 26);
      var x = cx + Math.cos(a) * R * 0.90, y = yb + Math.sin(a) * R * 0.07;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(a * 3 + t);
      ctx.fillStyle = '#FFE7B0';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  /* ────────────── DOM ────────────── */
  function buildDOM(host) {
    host.classList.add('sv-wrap');
    host.innerHTML = ''
      + '<div class="sv-in">'
      + '  <div class="sv-head">'
      + '    <span class="sv-eyebrow"><i aria-hidden="true"></i>SAGE · SCIENCE CORE</span>'
      + '    <span class="sv-title"><img class="sv-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true">세이지 순수 과학 두뇌 <b>실시간 학습 볼륨</b></span>'
      + '    <span class="sv-sp"></span>'
      + '    <span class="sv-ver" id="svVer" title="세이지 사주 지식창고 버전 — 자료가 쌓이면 실제로 올라갑니다"><em>지식창고</em><b id="svVerN">–</b></span>'
      + '  </div>'
      + '  <div class="sv-pulse"><span class="d" aria-hidden="true"></span><b>24시간 학습 가동 중</b>'
      + '    <em>지금 이 순간에도 명리 엔진이 학습·검산하고 있습니다</em><span class="w" id="svPulseW">매일 08:00 자동 검증</span></div>'
      + '  <div class="sv-stage">'
      + '    <canvas class="sv-cv" role="img" aria-label="세이지 두뇌 — 실제 학습 자료 건수에 따라 맥동하는 신경망과 데이터 볼륨 바"></canvas>'
      + '    <div class="sv-hud" aria-hidden="true">'
      + '      <span class="sv-chip lv">LEVEL <b id="svLevel">–</b></span>'
      + '      <span class="sv-chip live"><i></i>LIVE</span>'


      + '    </div>'
      + '  </div>'
      + '  <div class="sv-tick" id="svTick"><span class="k">LIVE FEED</span><span class="m" aria-live="off"><span id="svTickA"></span><span id="svTickB"></span></span></div>'
      + '  <div class="sv-foot"><span>시냅스 발광 <b id="svSyn">–</b> · 지식창고 <b id="svTotal2">–</b>건</span><span class="g" id="svDate">최종 반영 –</span></div>'
      + '  <div class="sv-grid" id="svGrid"></div>'
      + '  <div class="sv-meter">'
      + '    <span class="sv-ml">다음 단계까지 <b id="svNext">–</b></span>'
      + '    <span class="sv-bar"><i id="svFill"></i></span>'
      + '    <span class="sv-tot"><span id="svTotal">–</span>건</span>'
      + '  </div>'
      + '  <p class="sv-note" id="svNote">신점·점술이 아니라, <b>명리 고전 · 원장 직강 · 실전 통변 규칙</b>을 데이터로 쌓아 쓰는 순수 과학 엔진입니다. 자료가 쌓이면 이 게이지와 버전이 <em>실제로</em> 올라가고, 매일 08:00 실제 인물·사건 사주 딥러닝 검증이 자동으로 들어갑니다.</p>'
      + '</div>';
  }

  function paint(host, M, view, offline) {
    var q = function (s) { return host.querySelector(s); };
    var verEl = q('#svVer');
    var verN = q('#svVerN');
    var before = verN ? verN.textContent : '';
    if (verN) verN.textContent = M.ver;
    if (before && before !== M.ver && before !== '–') {
      verEl.classList.remove('up');
      void verEl.offsetWidth;
      verEl.classList.add('up');
    }
    q('#svLevel').textContent = String(M.level);
    q('#svSyn').textContent = Math.round(M.glow * 100) + '%';
    q('#svNext').textContent = M.toNext + '건';
    q('#svFill').style.width = Math.round(M.gauge * 100) + '%';
    q('#svTotal').textContent = compact(M.total);
    var t2 = q('#svTotal2'); if (t2) t2.textContent = compact(M.total);
    var dt = q('#svDate'); if (dt) dt.textContent = '최종 반영 ' + (M.lastUpdated || '–');
    var L = M.labels || {};
    var cells = [
      { k: L.classics || '명리 고전 명서', v: M.classics, u: '권', g: true },
      { k: L.lectures || '원장 직강', v: M.lectures, u: '편', g: false },
      { k: L.rules || '실전 통변 규칙', v: M.rules, u: '개', g: false },
      { k: L.dailyCases || '일일 딥러닝 검증 사례', v: M.cases, u: '건', g: true }
    ];
    var html = '';
    for (var i = 0; i < cells.length; i++) {
      var sub = (i === 3 && M.cases === 0) ? '<span class="sv-c-sub">매일 08:00 자동 검증 누적</span>' : '';
      html += '<div class="sv-cell' + (cells[i].g ? ' g' : '') + '">'
        + '<span class="sv-c-k">' + esc(cells[i].k) + '</span>'
        + '<span class="sv-c-v' + (cells[i].g ? ' g' : '') + '"><b>' + compact(cells[i].v) + '</b><span>' + cells[i].u + '</span></span>'
        + sub
        + '</div>';
    }
    q('#svGrid').innerHTML = html;
    startTicker(host, M);
    var dt2 = q('#svDate');
    if (dt2) {
      dt2.textContent = offline ? '오프라인 · 마지막 정상값' : ('최종 반영 ' + (M.lastUpdated || '–'));
      dt2.style.color = offline ? '#FFC9A6' : '';
    }
    host.setAttribute('data-sv-state', offline ? 'offline' : 'ready');
    host.setAttribute('data-sv-version', M.ver);
    host.setAttribute('data-sv-total', String(M.total));
    try {
      window.SAGE_VOLUME = window.SAGE_VOLUME || {};
      window.SAGE_VOLUME.state = M;
      window.SAGE_VOLUME.data = view;
      window.SAGE_VOLUME.host = host;
    } catch (e) {}
  }

  function mount(host) {
    if (!host || host.getAttribute('data-sv-built') === '1') return;
    injectCSS();
    host.setAttribute('data-sv-built', '1');
    host.setAttribute('data-sv-state', 'loading');
    buildDOM(host);
    var view = new Viewer(host);
    var apply = function (d, offline) {
      if (!d) {
        host.setAttribute('data-sv-state', 'offline');
        var d0 = host.querySelector('#svDate');
        if (d0) { d0.textContent = '데이터 연결 실패 · 잠시 뒤 자동 재시도'; d0.style.color = '#FFC9A6'; }
        return;
      }
      var M = metrics(d);
      view.M = M;
      paint(host, M, d, offline);
      if (host.getBoundingClientRect().width < 430) host.setAttribute('data-sv-size', 'compact');
      else host.removeAttribute('data-sv-size');
    };
    var cached = cachedStats();
    if (cached) apply(cached, true);
    loadStats(function (d) {
      if (d) apply(d, false);
      else if (!cached) apply(null, true);
    });
    /* 자정을 넘겨도, 하루 중에 자료가 늘어도 최대 1시간 안에 새 수치로 갱신 */
    setInterval(function () {
      if (document.hidden) return;
      loadStats(function (d) { if (d) apply(d, false); });
    }, 3600e3);
    window.addEventListener('resize', function () {
      if (host.getBoundingClientRect().width < 430) host.setAttribute('data-sv-size', 'compact');
      else host.removeAttribute('data-sv-size');
      view.resize();
    }, false);
  }

  function boot() {
    buildBrain();
    var list = document.querySelectorAll('[data-sage-volume]');
    for (var i = 0; i < list.length; i++) mount(list[i]);
    window.SAGE_VOLUME = window.SAGE_VOLUME || {};
    window.SAGE_VOLUME.mount = mount;
    window.SAGE_VOLUME.metrics = metrics;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
