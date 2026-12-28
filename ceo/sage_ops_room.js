/* ══════════════════════════════════════════════════════════════════════════
   🧠 SAGE 실시간 작동 · 보안 상황실 (SAGE OPS ROOM v2.0) — 2026-12-14
   ──────────────────────────────────────────────────────────────────────────
   회장님 지시:
     "미래의 우리 본사에 들어가는 데이터 센터의 세이지가 들어갈 건데, 그렇게
      형상화된 그래픽 모션을 만들어서 그 옆에 딥러닝 된 모습을 그래픽으로
      보여주면서 현재 무엇을 하고 있고 어떻게 돼 있다는 그런 모습을 보고 싶어."
     "내 상황실에 미래의 본사 영상이나 이미지를 만들었잖아. 거기에 … 실시간으로
      볼 수 있게끔. 세이지가 어떻게 보안이 돼 있고, 어떻게 딥러닝을 하고 있고,
      현재 어떻게 하고 있으며, 그것을 실시간으로 보고 싶은 거야."

   화면 구성
     ┌──────────────── 좌 : 무대 ────────────────┬──── 우 : 실시간 모니터 ────┐
     │ 미래 라노타워 본사 데이터센터 영상/이미지   │ 지금 세이지가 하는 일      │
     │  · 데이터센터 가동 뷰 (datacenter-bg)      │  수집 → 검증 → 봉인 → 백업  │
     │  · 라노타워 본사 3D 투어 (llano_hq_3d)     │ 3중 방어 (L1·L2·L3)        │
     │  · 코스믹 코어 (sage_cosmic_datacenter)    │ SHA-256 해시 스캔           │
     │  그 위 HUD: 세이지 코어 · 3중 방어 링 ·    │ 딥러닝 진화 · 7개 부서 게이지 │
     │  7개 부서 데이터 입자 · 3중 백업 파이프라인 │ 실시간 활동 스트림          │
     └───────────────────────────────────────────┴────────────────────────────┘

   ※ 수치는 전부 brain_knowledge_vault.js 의 실제 기록에서 계산한 값입니다.
     '침투 차단 시연'만 화면 효과이며, 실제 차단 건수는 절대 올리지 않습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.SAGE_ROOM) return;

  var BASE = './';

  /* ──────────────────────────────────────────────────────────────
     무대 배경 탭 — 실제 자산
     ────────────────────────────────────────────────────────────── */
  var TABS = [
    {
      id: 'dc', label: '🏢 데이터센터 가동 뷰',
      v: BASE + 'assets/datacenter-bg.mp4',
      p: BASE + 'assets/datacenter-bg.webp',
      coreY: 0.46, brain: 0.55, scrim: 'rgba(2,10,20,.52)'
    },
    {
      id: 'hq', label: '🏙️ 라노타워 본사 3D',
      v: BASE + 'assets/video/llano_hq_3d_tour_20261214.mp4',
      p: BASE + 'assets/video/llano_hq_3d_tour_20261214_poster.jpg',
      coreY: 0.46, brain: 1, scrim: 'rgba(2,9,18,.62)'
    },
    {
      id: 'cosmic', label: '🌌 코스믹 코어',
      v: '',
      p: BASE + 'assets/sage_cosmic_datacenter_hd.webp',
      coreY: 0.46, brain: 0.7, scrim: 'rgba(2,8,18,.45)'
    }
  ];
  var TAB = TABS[0];
  /* 부서 이름은 좁은 무대에서 짧게 */
  var SHORT = { re: '부동산', sage: '사주', market: '마켓', invest: '투자', promo: '홍보', sec: '보안', fin: '재무' };

  /* ──────────────────────────────────────────────────────────────
     스타일
     ────────────────────────────────────────────────────────────── */
  var CSS = [
    /* 껍데기 */
    '#scPanel{max-width:1440px}',
    '.sr{margin:12px 12px 0}',
    '.sr-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:stretch}',
    '@media(min-width:980px){.sr-grid{grid-template-columns:minmax(0,1.62fr) minmax(360px,1fr)}}',
    /* ── 좌 : 무대 ── */
    '.sr-left{position:relative;display:flex;border-radius:15px;overflow:hidden;border:1px solid rgba(120,224,255,.3);',
    'background:#04101d;box-shadow:inset 0 0 70px rgba(24,120,180,.14),0 18px 50px -30px rgba(0,0,0,.9)}',
    '.sr-stage{position:relative;flex:1 1 auto;min-height:clamp(420px,54vh,560px);overflow:hidden;',
    'background:#03111f url("./assets/media/hq_datacenter-full.webp") center/cover no-repeat}',
    '.sr-media{position:absolute;inset:0;overflow:hidden}',
    '.sr-media video,.sr-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none}',
    '.sr-media video.on,.sr-media img.on{display:block}',
    '.sr-scrim{position:absolute;inset:0;pointer-events:none;transition:background .4s ease;',
    'background:linear-gradient(180deg,rgba(2,10,20,.78) 0%,rgba(2,10,20,.28) 34%,rgba(2,10,20,.42) 62%,rgba(2,10,20,.86) 100%)}',
    '#srCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation}',
    '.sr-tabs{position:absolute;left:9px;top:9px;display:flex;gap:4px;flex-wrap:wrap;z-index:4;max-width:82%}',
    '@media(max-width:559px){.sr-tabs{left:7px;top:7px;right:7px;max-width:none;gap:3px;flex-wrap:nowrap}}',
    '.sr-tabs button{border:1px solid rgba(120,224,255,.32);background:rgba(3,18,32,.78);color:#A8D6EF;border-radius:999px;',
    'padding:5px 9px;font:900 9.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(4px)}',
    '.sr-tabs button.on{border-color:rgba(124,242,192,.7);background:rgba(10,60,48,.85);color:#B7F7D8;box-shadow:0 0 14px -4px rgba(52,211,153,.8)}',
    '@media(max-width:559px){.sr-tabs button{font-size:8px;padding:4px 5px;flex:1 1 auto;text-align:center}}',
    '.sr-corner{position:absolute;display:flex;gap:5px;align-items:center;font:800 9.5px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#A8D6EF;',
    'letter-spacing:.03em;pointer-events:none;z-index:3;text-shadow:0 1px 6px rgba(0,0,0,.9)}',
    '.sr-corner.tr{right:9px;top:9px;flex-wrap:wrap;justify-content:flex-end;max-width:60%}',
    '.sr-corner .dot{width:6px;height:6px;border-radius:50%;background:#5BE9A8;box-shadow:0 0 8px #5BE9A8;animation:srBlink 1.7s infinite}',
    '.sr-corner #srClock{color:#7FB2CC;font-variant-numeric:tabular-nums}',
    '.sr-chip{font:800 9.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#BFE4FF;border:1px solid rgba(120,224,255,.32);background:rgba(3,18,32,.8);',
    'border-radius:999px;padding:4px 7px;white-space:nowrap;font-variant-numeric:tabular-nums;backdrop-filter:blur(4px)}',
    '.sr-chip.ok{color:#9BF7C6;border-color:rgba(52,211,153,.5);background:rgba(8,52,38,.8)}',
    '.sr-chip.bad{color:#FCA5A5;border-color:rgba(248,113,113,.55);background:rgba(60,12,12,.8)}',
    '.sr-core-tag{position:absolute;left:50%;top:58.5%;top:min(58.5%,calc(73% - 99px));transform:translate(-50%,0);text-align:center;pointer-events:none;z-index:3;',
    'padding:5px 11px 6px;border-radius:11px;background:linear-gradient(180deg,rgba(2,14,26,.34),rgba(2,10,20,.2));',
    'border:1px solid rgba(120,224,255,.22);backdrop-filter:blur(2px)}',
    '.sr-core-tag .sr-tagline{display:flex;align-items:center;justify-content:center;gap:6px}',
    '.sr-core-tag .sr-logo{width:22px;height:22px;flex:none;display:block;border-radius:50%;',
    'filter:drop-shadow(0 0 7px rgba(255,214,120,.7)) drop-shadow(0 0 12px rgba(110,231,200,.35))}',
    '.sr-core-tag b{display:block;font:900 14px/1.08 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#F6FDFF;letter-spacing:.015em;',
    'text-shadow:0 0 14px rgba(60,200,255,.95),0 1px 6px rgba(0,0,0,.95)}',
    '.sr-core-tag span{display:block;margin-top:2px;font:800 9px/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#C2F1FF;font-variant-numeric:tabular-nums;',
    'text-shadow:0 1px 4px rgba(0,0,0,.9)}',
    '.sr-core-tag u{display:block;margin-top:1px;text-decoration:none;font:900 8.5px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#FFE2A8;font-variant-numeric:tabular-nums;',
    'text-shadow:0 1px 4px rgba(0,0,0,.9)}',
    '.sr-cap{position:absolute;left:11px;bottom:26px;font:800 8.5px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;',
    'color:rgba(255,214,150,.85);letter-spacing:.02em;pointer-events:none;z-index:3;text-shadow:0 0 10px rgba(0,0,0,.95),0 1px 4px rgba(0,0,0,.9)}',
    '.sr-ticker{position:absolute;left:0;right:0;bottom:7px;padding:0 12px;font:800 9.5px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#8CF0CB;',
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;z-index:3;',
    'text-shadow:0 0 12px rgba(52,211,153,.6),0 1px 6px rgba(0,0,0,.95)}',
    '.sr-demo{position:absolute;left:50%;top:42px;transform:translateX(-50%);font:900 9px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#FFDCDC;',
    'border:1px solid rgba(248,113,113,.65);background:rgba(120,16,16,.66);border-radius:999px;padding:4px 9px;',
    'opacity:0;transition:opacity .25s ease;pointer-events:none;z-index:5;letter-spacing:.05em}',
    '.sr-demo.on{opacity:1}',
    /* 2026-12-14 🎵 세이지 사운드 — 살아 숨쉬는 시네마틱 BGM 토글 + 볼륨 */
    '.sr-snd{position:absolute;left:9px;top:36px;display:flex;align-items:center;gap:4px;z-index:5;padding:3px 7px 3px 3px;',
    'border-radius:999px;border:1px solid rgba(120,224,255,.3);background:rgba(3,18,32,.82);backdrop-filter:blur(5px);',
    'box-shadow:0 6px 18px -12px rgba(0,0,0,.95)}',
    '.sr-snd button{border:1px solid rgba(120,224,255,.42);background:rgba(56,189,248,.14);color:#CFE9FF;border-radius:999px;',
    'padding:4px 9px;font:900 9.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;cursor:pointer;',
    '-webkit-tap-highlight-color:transparent;white-space:nowrap;transition:all .2s ease}',
    '.sr-snd button:active{transform:scale(.97)}',
    '.sr-snd button.on{border-color:rgba(124,242,192,.78);background:rgba(10,60,48,.92);color:#B7F7D8;box-shadow:0 0 16px -5px rgba(52,211,153,.95)}',
    '.sr-snd input[type=range]{-webkit-appearance:none;appearance:none;width:66px;height:16px;background:transparent;cursor:pointer;margin:0}',
    '.sr-snd input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:999px;background:linear-gradient(90deg,#7CF2C0,#38BDF8)}',
    '.sr-snd input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:11px;height:11px;margin-top:-4px;border-radius:50%;background:#EAFBFF;box-shadow:0 0 8px rgba(124,242,192,.95)}',
    '.sr-snd input[type=range]::-moz-range-track{height:3px;border-radius:999px;background:linear-gradient(90deg,#7CF2C0,#38BDF8)}',
    '.sr-snd input[type=range]::-moz-range-thumb{width:11px;height:11px;border:0;border-radius:50%;background:#EAFBFF}',
    '.sr-snd var{font-style:normal;font:900 8.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#8FB9D2;min-width:20px;text-align:right;font-variant-numeric:tabular-nums}',
    /* 2026-12-14 🌿 호흡 인디케이터 배지 — 코어 명판 바로 아래 */
    '.sr-core-tag .sr-breath{display:inline-flex;align-items:center;gap:5px;margin-top:3px;padding:2px 9px;border-radius:999px;',
    'border:1px solid rgba(124,242,192,.5);background:linear-gradient(180deg,rgba(8,52,46,.8),rgba(2,16,28,.66));',
    'font:900 8px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#B7F7D8;white-space:nowrap;',
    'box-shadow:0 0 18px -7px rgba(52,211,153,.95)}',
    '.sr-core-tag .sr-breath i{width:7px;height:7px;border-radius:50%;background:#7CF2C0;flex:0 0 auto;',
    'box-shadow:0 0 9px #7CF2C0;animation:srBreathDot 4s ease-in-out infinite}',
    '.sr-core-tag .sr-breath em{font-style:normal;font:900 8px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;',
    'color:#B7F7D8;white-space:nowrap}',
    '.sr-core-tag .sr-breath em.bp{color:#8FE3C0;font-variant-numeric:tabular-nums;letter-spacing:.02em}',
    '@keyframes srBreathDot{0%,100%{transform:scale(.5);opacity:.45;box-shadow:0 0 4px #7CF2C0}',
    '50%{transform:scale(1.55);opacity:1;box-shadow:0 0 15px #7CF2C0}}',
    '@media(prefers-reduced-motion:reduce){.sr-core-tag .sr-breath i{animation:none}}',
    /* ── 우 : 모니터 ── */
    '.sr-right{display:flex;flex-direction:column;gap:7px;min-height:0}',
    '.sr-right::-webkit-scrollbar{width:5px}',
    '.sr-right::-webkit-scrollbar-thumb{background:rgba(120,224,255,.28);border-radius:9px}',
    '.sr-now{border:1px solid rgba(124,242,192,.42);border-radius:13px;padding:8px 10px 9px;',
    'background:linear-gradient(135deg,rgba(8,52,46,.55),rgba(4,22,40,.75));position:relative;overflow:hidden}',
    '.sr-now::after{content:"";position:absolute;left:-40%;top:0;width:40%;height:100%;',
    'background:linear-gradient(90deg,transparent,rgba(124,242,192,.12),transparent);animation:srSweep 3.4s linear infinite}',
    '.sr-now-hd{display:flex;align-items:center;gap:6px;font:900 9.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#9BF7C6;letter-spacing:.05em}',
    '.sr-now-hd .dot{width:6px;height:6px;border-radius:50%;background:#5BE9A8;box-shadow:0 0 9px #5BE9A8;animation:srBlink 1.3s infinite}',
    '.sr-now-hd .sr-now-logo{width:15px;height:15px;flex:none;display:block;border-radius:50%;filter:drop-shadow(0 0 6px rgba(255,214,120,.65))}',
    '.sr-now-hd .r{margin-left:auto;font:900 8.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#5FBF9B;border:1px solid rgba(124,242,192,.35);border-radius:999px;padding:3px 6px}',
    '.sr-now-txt{margin-top:5px;font:900 11.5px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#EAFBFF;letter-spacing:-.01em;',
    'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.sr-cycle{display:flex;align-items:center;gap:3px;margin-top:6px;flex-wrap:nowrap;overflow:hidden;font:900 8.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif}',
    '.sr-cycle span{border:1px solid rgba(120,224,255,.26);background:rgba(255,255,255,.04);color:#8FB9D2;',
    'border-radius:999px;padding:3px 6px;transition:all .3s ease;white-space:nowrap}',
    '.sr-cycle span.on{border-color:rgba(255,214,120,.8);background:rgba(255,196,96,.2);color:#FFE7B0;box-shadow:0 0 14px -3px rgba(255,196,96,.9)}',
    '.sr-cycle i{font-style:normal;color:#5C87A0;font-size:8px}',
    '.sr-wave{height:22px;margin-top:4px;position:relative}',
    '.sr-wave canvas{width:100%;height:100%;display:block}',
    '.sr-box{border:1px solid rgba(120,224,255,.2);border-radius:13px;background:rgba(5,22,38,.62);overflow:hidden}',
    '.sr-box>h5{margin:0;padding:7px 10px;font:900 11px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#BFE4FF;letter-spacing:-.01em;',
    'background:rgba(56,189,248,.1);border-bottom:1px solid rgba(120,224,255,.14);display:flex;align-items:center;gap:6px}',
    '.sr-box>h5 em{margin-left:auto;font-style:normal;font:800 8.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#7FA6BE}',
    '.sr-shields{display:grid;gap:3px;padding:6px 8px 2px}',
    '.sr-sh{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;align-items:center;',
    'border:1px solid rgba(120,224,255,.14);border-radius:8px;padding:2px 6px;background:rgba(255,255,255,.03);min-height:24px}',
    '.sr-sh>i{font-style:normal;font:900 8px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#0A2033;background:#7CF2C0;border-radius:4px;padding:3px 4px}',
    '.sr-sh.l2>i{background:#5AD7FF}.sr-sh.l3>i{background:#FFC65C}',
    '.sr-sh b{display:block;font:900 10.4px/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#EAF6FF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sr-sh small{display:inline;font:800 8px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#8FB9D2;margin-left:4px}',
    '.sr-sh .st{font:900 8.6px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#9BF7C6;text-align:right;white-space:nowrap}',
    '.sr-sh .st.wait{color:#FDE68A}',
    '.sr-scan{padding:1px 8px 7px}',
    '.sr-scan .lb{display:flex;justify-content:space-between;font:800 9px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#8FB9D2;margin-bottom:3px}',
    '.sr-scan .bar{height:7px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;border:1px solid rgba(110,247,176,.22);position:relative}',
    '.sr-scan .bar i{display:block;height:100%;width:100%;border-radius:999px;',
    'background:linear-gradient(90deg,rgba(110,247,176,.25),#6EF7B0,rgba(110,247,176,.25));',
    'background-size:220% 100%;animation:srScan 2.2s linear infinite}',
    '.sr-scan .hash{margin-top:3px;font:800 8px/1.3 ui-monospace,Menlo,monospace;color:#6FA8C6;word-break:break-all}',
    '.sr-evo{padding:7px 8px 3px}',
    '.sr-evo .bar{height:8px;border-radius:999px;background:rgba(255,255,255,.09);overflow:hidden;border:1px solid rgba(251,191,36,.25)}',
    '.sr-evo .bar i{display:block;height:100%;width:0;border-radius:999px;transition:width 1s cubic-bezier(.2,.9,.2,1);',
    'background:linear-gradient(90deg,#38BDF8,#7CF2C0 55%,#FBBF24);box-shadow:0 0 12px rgba(56,189,248,.8)}',
    '.sr-evo .lb{display:flex;justify-content:space-between;font:800 9px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#9EC4DC;margin-top:3px;font-variant-numeric:tabular-nums}',
    '.sr-dlrow{display:grid;grid-template-columns:112px minmax(0,1fr);gap:7px;align-items:center;padding:1px 8px 6px}',
    '.sr-radar{display:flex;justify-content:center;padding:0}',
    '.sr-radar canvas{width:110px;height:110px;display:block}',
    '.sr-depts{display:grid;gap:1px;padding:0}',
    '.sr-dp{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px;align-items:start;padding:2px 0}',
    '.sr-dp .em{font-size:11px;line-height:1}',
    '.sr-dp .tx b{display:flex;justify-content:space-between;gap:4px;font:900 10px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#E4F4FF;font-variant-numeric:tabular-nums}',
    '.sr-dp .tx b s{text-decoration:none;color:#9BF7C6;font-weight:900}',
    '.sr-dp .tx small{display:block;font:800 8.2px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#7FA6BE;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.5px}',
    '.sr-dp .bar{height:4px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:1.5px}',
    '.sr-dp .bar i{display:block;height:100%;width:0;border-radius:999px;transition:width 1.1s cubic-bezier(.2,.9,.2,1)}',
    '.sr-feed{display:grid;gap:0;padding:4px 8px 6px;max-height:94px;overflow:auto;scrollbar-width:thin}',
    '.sr-feed::-webkit-scrollbar{width:4px}.sr-feed::-webkit-scrollbar-thumb{background:rgba(120,224,255,.25);border-radius:9px}',
    '.sr-fd{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:5px;padding:3px 0;border-bottom:1px dashed rgba(120,224,255,.1);align-items:start}',
    '.sr-fd:last-child{border-bottom:0}',
    '.sr-fd .t{font:800 8.4px/1.5 ui-monospace,Menlo,monospace;color:#6FA8C6;white-space:nowrap}',
    '.sr-fd .x{font:800 9.5px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#C6E2F5;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '.sr-fd .x em{font-style:normal;color:#8FB9D2}',
    '.sr-fd .k{font:900 8.4px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#9BF7C6;border:1px solid rgba(52,211,153,.35);border-radius:999px;padding:1px 5px;white-space:nowrap;height:15px}',
    '.sr-fd.new{animation:srFeedIn .6s ease}',
    /* ── 하단 버튼 ── */
    '.sr-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:10px 12px 0;padding:9px 10px;border-radius:14px;',
    'border:1px solid rgba(120,224,255,.24);background:linear-gradient(180deg,rgba(6,26,45,.92),rgba(3,14,26,.96))}',
    '.sr-bar button{border:1px solid rgba(120,224,255,.35);background:rgba(255,255,255,.055);color:#CFE9FF;border-radius:11px;',
    'padding:8px 11px;font:900 11.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '.sr-bar button:active{transform:scale(.97)}',
    '.sr-bar button.gold{border-color:rgba(251,191,36,.62);background:rgba(251,191,36,.16);color:#FDE68A}',
    '.sr-bar button.red{border-color:rgba(248,113,113,.55);background:rgba(248,113,113,.13);color:#FCA5A5}',
    '.sr-bar button.ghost{border-color:rgba(120,224,255,.28);background:rgba(255,255,255,.03);color:#9EC4DC}',
    '.sr-bar .sp{margin-left:auto;font:800 9px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic",sans-serif;color:#6FA8C6;padding-right:3px}',
    '@keyframes srBlink{0%,100%{opacity:1}50%{opacity:.22}}',
    '@keyframes srSweep{0%{left:-40%}100%{left:120%}}',
    '@keyframes srScan{0%{background-position:120% 0}100%{background-position:-120% 0}}',
    '@keyframes srFeedIn{from{opacity:0;transform:translateY(-6px);background:rgba(124,242,192,.14)}to{opacity:1;transform:none;background:transparent}}',
    /* 폰 */
    '@media(max-width:979px){.sr-dlrow{grid-template-columns:120px minmax(0,1fr)}.sr-radar canvas{width:118px;height:118px}.sr-feed{max-height:210px}',
    '.sr-bar{position:fixed;left:10px;right:10px;bottom:10px;z-index:6;margin:0;padding:7px 8px;border-radius:12px;',
    'background:linear-gradient(180deg,rgba(6,26,45,.96),rgba(3,14,26,.98));backdrop-filter:blur(8px);box-shadow:0 12px 30px -10px rgba(0,0,0,.95)}',
    '.sc .sc-wrap{padding-bottom:104px}}',
    '@media(max-width:559px){.sr{margin:8px 8px 0}.sr-stage{min-height:clamp(330px,54vh,440px)}.sr-core-tag{top:44%;padding:4px 9px 5px}',
    '.sr-core-tag b{font-size:12.5px}.sr-core-tag span{font-size:8.5px}.sr-core-tag u{font-size:8px}',
    '.sr-corner.tr{top:36px;right:7px;max-width:78%;gap:4px}.sr-corner{font-size:8px}.sr-chip{font-size:8px;padding:3px 6px}',
    '.sr-bar button{font-size:11px;padding:7px 9px}.sr-bar .sp{width:100%;margin:2px 0 0}',
    '.sr-now-txt{font-size:11.5px}.sr-radar canvas{width:112px;height:112px}',
    '.sr-snd{left:auto;right:7px;top:56px;padding:2px 6px 2px 2px;gap:3px}.sr-snd button{font-size:9px;padding:3px 7px}',
    '.sr-snd input[type=range]{width:46px}.sr-snd var{font-size:8px;min-width:16px}',
    '.sr-snd:not(.on) input[type=range],.sr-snd:not(.on) var{display:none}',
    '.sr-core-tag .sr-breath{font-size:8px;padding:2px 7px;gap:4px;margin-top:4px}.sr-core-tag .sr-breath em{font-size:8px}}',
    /* 전체화면 상황실 */
    '.sc.sc-roomfull .sc-wrap{padding:0;overflow:auto}',
    '.sc.sc-roomfull .sc-panel{max-width:none;width:100%;height:100vh;height:100dvh;border-radius:0;border:0;display:flex;flex-direction:column}',
    '.sc.sc-roomfull #scHead{display:none}',
    '.sc.sc-roomfull #scBody{display:none}',
    '.sc.sc-roomfull #scRoomHost{flex:1 1 auto;display:flex;flex-direction:column;min-height:0}',
    '.sc.sc-roomfull .sr{flex:1 1 auto;display:flex;flex-direction:column;min-height:0;margin:0}',
    '.sc.sc-roomfull .sr-grid{flex:1 1 auto;min-height:0}',
    '@media(min-width:980px){.sc.sc-roomfull .sr-grid{grid-template-rows:minmax(0,1fr)}.sc.sc-roomfull .sr-right{overflow:auto}}',
    '.sc.sc-roomfull .sr-left{display:flex;flex-direction:column;min-height:0}',
    '.sc.sc-roomfull .sr-stage{flex:1 1 auto;height:auto;min-height:46vh}',
    '.sc.sc-roomfull .sr-right{max-height:none;height:100%}',
    '.sc.sc-roomfull .sr-bar{margin:6px 0 0;border-radius:0}'
  ].join('');

  /* ──────────────────────────────────────────────────────────────
     상태
     ────────────────────────────────────────────────────────────── */
  var API = null;
  var HOST = null, CV = null, CTX = null, VID = null, IMG = null, SCRIM = null;
  var W = 0, H = 0, DPR = 1, RAF = 0, LAST = 0, RUN = false, FRAME = 0;
  var DATA = null;
  var CORE = { x: 0, y: 0, r: 80, rot: 0, tilt: 0.34, flash: 0, kick: 0, shake: 0 };
  var NODES = [], PKTS = [], ATK = [], SPARK = [], WAVE = [];
  var PIPE = { at: 0, lit: [0, 0, 0] };
  var BUSY = { rush: 0, demo: 0 };
  var TICKS = [], TICK_I = 0, TICK_AT = 0, CLOCK_AT = 0, DATA_AT = 0, RIGHT_AT = 0, CYCLE = 0;
  var FEED_TOP = '';
  var REDUCE = false;
  try { REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  /* ─────────────────────────────────────────────
     🎵 세이지 사운드 — 살아 숨쉬는 시네마틱 BGM
     · 상황실이 열리면 열기 클릭(사용자 제스처) 직후 재생 시도 → 막히면 버튼으로
     · 볼륨 슬라이더 + 1.6초 페이드인 · 설정은 이 기기에 기억(localStorage)
     ───────────────────────────────────────────── */
  var BGM = null, BGM_BTN = null, BGM_VOL = null;
  var BGM_ON = false, BGM_WANT = true, BGM_VOL_DEF = 0.38, BGM_FADE = 0;

  /* 🌿 호흡 — 4초 주기(15 BPM)로 깊게 들이쉬고 내쉼 */
  var BREATH_MS = 4000, BR_AT = 0, BR_PHASE = '';
  function breathPhase(t) {
    var p = (((t % BREATH_MS) + BREATH_MS) % BREATH_MS) / BREATH_MS;
    var e = 0.5 - 0.5 * Math.cos(p * TAU);   /* 0(최대 수축) → 1(최대 팽창) → 0 */
    return { p: p, e: e, inhale: p < 0.5 };
  }

  var TAU = Math.PI * 2;
  function clock() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function shortName(n) { return String(n || '').split('·')[0].split(' ')[0]; }
  function q(s) { return HOST ? HOST.querySelector(s) : null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function hhmm(iso) {
    try {
      var d = new Date(iso);
      if (!isFinite(d.getTime())) return '--:--';
      return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) { return String(iso || '').slice(11, 16) || '--:--'; }
  }
  function kb(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + 'KB' : (n / 1048576).toFixed(2) + 'MB'; }

  /* ──────────────────────────────────────────────────────────────
     두뇌 점구름
     ────────────────────────────────────────────────────────────── */
  var BRAIN = [], LINKS = [];
  function buildBrain() {
    BRAIN = []; LINKS = [];
    var half = 150, GA = Math.PI * (3 - Math.sqrt(5));
    for (var h = -1; h <= 1; h += 2) {
      for (var i = 0; i < half; i++) {
        var y = 1 - 2 * (i + 0.5) / half;
        var rr = Math.sqrt(Math.max(0, 1 - y * y));
        var th = i * GA + (h > 0 ? 0.7 : 0);
        var x = Math.cos(th) * rr, z = Math.sin(th) * rr;
        var px = x * 0.60 + h * 0.255;
        var py = y * 0.565;
        var pz = z * 0.86;
        var bump = 1 + 0.058 * Math.sin(th * 4.6 + y * 7.2) + 0.032 * Math.cos(th * 8.4 - y * 3.1);
        BRAIN.push({ x: px * bump, y: py * bump, z: pz * bump, g: Math.random() < 0.13, tw: Math.random() * TAU });
      }
    }
    for (var k = 0; k < 110; k++) {
      var a = (Math.random() * BRAIN.length) | 0;
      var best = -1, bd = 0.34;
      for (var t = 0; t < 14; t++) {
        var b = (Math.random() * BRAIN.length) | 0;
        var dx = BRAIN[b].x - BRAIN[a].x, dy = BRAIN[b].y - BRAIN[a].y, dz = BRAIN[b].z - BRAIN[a].z;
        var d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = b; }
      }
      if (best >= 0 && best !== a) LINKS.push([a, best]);
    }
  }

  /* ──────────────────────────────────────────────────────────────
     DOM
     ────────────────────────────────────────────────────────────── */
  function injectCSS() {
    if (document.getElementById('sageRoomCss')) return;
    var s = document.createElement('style');
    s.id = 'sageRoomCss';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function mount(host, api) {
    if (api) API = api;
    if (!host) return;
    injectCSS();
    if (host.getAttribute('data-sr') === '1') { HOST = host; resize(); sync(); return; }
    HOST = host;
    host.setAttribute('data-sr', '1');

    var tabsHtml = TABS.map(function (t, i) {
      return '<button type="button" data-tab="' + t.id + '"' + (i === 0 ? ' class="on"' : '') + '>' + t.label + '</button>';
    }).join('');

    host.innerHTML =
      '<div class="sr">' +
        '<div class="sr-grid">' +
          /* ── 좌 : 무대 ── */
          '<div class="sr-left">' +
            '<div class="sr-stage">' +
              '<div class="sr-media">' +
                '<video id="srVideo" muted loop playsinline preload="none" poster="' + TABS[0].p + '" aria-hidden="true"></video>' +
                '<img id="srImg" alt="" aria-hidden="true">' +
              '</div>' +
              '<div class="sr-scrim" id="srScrim"></div>' +
              '<canvas id="srCanvas" aria-label="미래 라노타워 데이터센터 위에 세이지 코어와 3중 보안 링, 7개 부서 데이터 유입이 실시간으로 움직이는 상황실 그래픽"></canvas>' +
              /* 2026-12-14 🎵 세이지 사운드 — 살아 숨쉬는 시네마틱 BGM (2분 9초 · 인스트루멘탈) */
              '<audio id="srBgm" src="./assets/audio/sage_living_breath.mp3" loop preload="none" playsinline aria-hidden="true"></audio>' +
              '<div class="sr-snd" id="srSnd">' +
                '<button type="button" id="srSndBtn" title="세이지 상황실 배경 음악 — 살아 숨쉬는 시네마틱 BGM">🔇 세이지 사운드</button>' +
                '<input type="range" id="srSndVol" min="0" max="100" step="1" value="38" aria-label="세이지 사운드 볼륨">' +
                '<var id="srSndPct">38</var>' +
              '</div>' +
              '<div class="sr-tabs" id="srTabs">' + tabsHtml + '</div>' +
              '<div class="sr-corner tr">' +
                '<span class="sr-chip" id="srChipInteg">무결성 확인 중</span>' +
                '<span class="sr-chip" id="srChipBlock">침투 차단 –</span>' +
                '<span class="sr-chip" id="srChipSeal">봉인 –</span>' +
              '</div>' +
              '<div class="sr-demo" id="srDemo">시연 · 실제 차단 기록 아님</div>' +
              '<div class="sr-core-tag" id="srCoreTag">' +
                '<div class="sr-tagline"><img class="sr-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true"><b id="srVer">SAGE CORE</b></div>' +
                '<span id="srXp">경험치 – XP</span>' +
                '<u id="srSyn">시냅스 –</u>' +
                '<div class="sr-breath" id="srBreath" title="Breathing Pulse 15 BPM — 4초 주기로 깊게 들이쉬고 내쉽니다">' +
                  '<i></i><em>🌿 살아 숨쉬는 SAGE 코어</em><em class="bp" id="srBreathBpm">15 BPM</em>' +
                '</div>' +
              '</div>' +
              '<div class="sr-cap">미래 라노타워 본사 · 하이퍼스케일 데이터센터 — 세이지(SAGE) 코어 실시간 뷰</div>' +
              '<div class="sr-ticker" id="srTicker">세이지 코어 가동 중 — 7개 부서가 학습한 데이터를 저장하고 있습니다.</div>' +
            '</div>' +
          '</div>' +
          /* ── 우 : 실시간 모니터 ── */
          '<div class="sr-right">' +
            '<div class="sr-now">' +
              '<div class="sr-now-hd"><i class="dot"></i><img class="sr-now-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true">지금 세이지가 하는 일<span class="r">REAL-TIME</span></div>' +
              '<div class="sr-now-txt" id="srNowTxt">7개 부서 지식 통합 · 암호화 봉인 · 침투 방어 감시 중</div>' +
              '<div class="sr-cycle" id="srCycle">' +
                '<span data-c="0">수집</span><i>›</i><span data-c="1">검증</span><i>›</i>' +
                '<span data-c="2">암호화 봉인</span><i>›</i><span data-c="3">3중 백업</span>' +
              '</div>' +
              '<div class="sr-wave"><canvas id="srWave" aria-hidden="true"></canvas></div>' +
            '</div>' +
            '<div class="sr-box">' +
              '<h5>🛡️ 보안 — 3중 방어 실시간<em id="srSecHd">Zero-Trust</em></h5>' +
              '<div class="sr-shields">' +
                '<div class="sr-sh l1"><i>L1</i><span><b>이 기기 봉인<small>PBKDF2→AES-256-GCM</small></b></span><span class="st" id="srL1">–</span></div>' +
                '<div class="sr-sh l2"><i>L2</i><span><b>비공개 GitHub 미러<small>일별 불변 스냅샷</small></b></span><span class="st" id="srL2">–</span></div>' +
                '<div class="sr-sh l3"><i>L3</i><span><b>라노 API KV<small>라노 소유 · 영구 보관</small></b></span><span class="st" id="srL3">–</span></div>' +
              '</div>' +
              '<div class="sr-scan">' +
                '<div class="lb"><span>SHA-256 무결성 해시 스캔</span><span id="srScanPct">–</span></div>' +
                '<div class="bar"><i></i></div>' +
                '<div class="hash" id="srHash">해시 계산 전</div>' +
              '</div>' +
            '</div>' +
            '<div class="sr-box">' +
              '<h5>🧬 딥러닝 진화 · 부서별 학습<em id="srEvoHd">—</em></h5>' +
              '<div class="sr-evo">' +
                '<div class="bar"><i id="srEvoBar"></i></div>' +
                '<div class="lb"><span id="srEvoL">경험치 –</span><span id="srEvoR">–</span></div>' +
              '</div>' +
              '<div class="sr-dlrow">' +
                '<div class="sr-radar"><canvas id="srRadar" aria-label="7개 부서 학습량 레이더"></canvas></div>' +
                '<div class="sr-depts" id="srDepts"></div>' +
              '</div>' +
            '</div>' +
            '<div class="sr-box">' +
              '<h5>📡 실시간 활동 스트림<em id="srFeedN">—</em></h5>' +
              '<div class="sr-feed" id="srFeed"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="sr-bar">' +
          '<button type="button" data-sc="evolve">⚡ 딥러닝 1회 실행</button>' +
          '<button type="button" data-sc="seal" class="gold">🔒 지금 봉인</button>' +
          '<button type="button" data-sc="attack" class="red">🛡️ 침투 차단 시연</button>' +
          '<button type="button" data-sc="verify" class="ghost">🔐 무결성 재검증</button>' +
          '<button type="button" data-sc="export" class="ghost">⬇ 스냅샷</button>' +
          '<button type="button" data-sc="full" class="ghost" id="srFull">⛶ 전체화면</button>' +
          '<span class="sp">시연 효과는 실제 보안 기록·수치를 바꾸지 않습니다</span>' +
        '</div>' +
      '</div>';

    CV = host.querySelector('#srCanvas');
    CTX = CV.getContext('2d');
    VID = host.querySelector('#srVideo');
    IMG = host.querySelector('#srImg');
    SCRIM = host.querySelector('#srScrim');
    BGM = host.querySelector('#srBgm');
    BGM_BTN = host.querySelector('#srSndBtn');
    BGM_VOL = host.querySelector('#srSndVol');
    if (!BRAIN.length) buildBrain();
    layoutNodes();
    bindStage();
    bindSnd();
    setTab('dc', true);
    resize();
    sync();
  }

  /* ──────────────────────────────────────────────────────────────
     🎵 세이지 사운드 — BGM 재생·정지·볼륨
     ────────────────────────────────────────────────────────────── */
  function bgmSave(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function bgmLoad(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function bindSnd() {
    if (!BGM) return;
    var pre = bgmLoad('sage.bgm');
    var vol = parseFloat(bgmLoad('sage.bgm.vol'));
    if (isFinite(vol)) BGM_VOL_DEF = clamp(vol > 1 ? vol / 100 : vol, 0, 1);
    BGM_WANT = (pre !== 'off');
    try { BGM.volume = 0; } catch (e) {}
    if (BGM_VOL) BGM_VOL.value = Math.round(BGM_VOL_DEF * 100);
    if (BGM_BTN) BGM_BTN.addEventListener('click', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      toggleSound();
    }, false);
    if (BGM_VOL) BGM_VOL.addEventListener('input', function () { setBgmVolume(this.value / 100, true); }, false);
    BGM.addEventListener('error', function () {
      BGM_ON = false;
      if (BGM_BTN) { BGM_BTN.className = ''; BGM_BTN.textContent = '🔇 사운드 불러오기 실패'; }
    }, false);
    paintSound();
  }

  function paintSound() {
    var mob = (W || window.innerWidth || 0) < 560;
    if (BGM_BTN) {
      BGM_BTN.className = BGM_ON ? 'on' : '';
      BGM_BTN.textContent = BGM_ON ? (mob ? '🔊 사운드' : '🔊 세이지 사운드 ON') : (mob ? '🔇 사운드' : '🔇 세이지 사운드 OFF');
      BGM_BTN.title = BGM_ON
        ? '배경 음악 끄기 (살아 숨쉬는 SAGE 테마)'
        : '배경 음악 켜기 — 살아 숨쉬는 SAGE 시네마틱 테마';
    }
    var box = q('#srSnd');
    if (box) box.className = 'sr-snd' + (BGM_ON ? ' on' : '');
    var pc = q('#srSndPct');
    if (pc) pc.textContent = String(Math.round(BGM_VOL_DEF * 100));
  }

  function fadeBgm(target, ms) {
    if (!BGM) return;
    if (BGM_FADE) { clearInterval(BGM_FADE); BGM_FADE = 0; }
    var from = BGM.volume, t0 = clock(), dur = Math.max(60, ms || 900);
    BGM_FADE = setInterval(function () {
      var k = clamp((clock() - t0) / dur, 0, 1);
      try { BGM.volume = clamp(from + (target - from) * k, 0, 1); } catch (e) {}
      if (k >= 1) { clearInterval(BGM_FADE); BGM_FADE = 0; }
    }, 40);
  }

  /* 다른 음악(라디오·음원·유튜브)이 이미 나오고 있으면 자동 재생은 삼킵니다 — 두 곡이 겹치지 않게
     · 2026-12-17 관제실 음악(노래·라디오·내장 음원 무엇이든)이 나오는 중이면 세이지 BGM 은 양보합니다 */
  function radioOn() {
    try {
      if (window.__ceoMusic && window.__ceoMusic.state) {
        var s = window.__ceoMusic.state() || {};
        if (s.on) return true;
      }
    } catch (e) {}
    try {
      var a = document.getElementById('mAudio');
      return !!(a && a.getAttribute('src') && !a.paused && a.currentTime > 0);
    } catch (e) { return false; }
  }

  function playBgm() {
    if (!BGM || BGM_ON) return;
    BGM_WANT = true;
    bgmSave('sage.bgm', 'on');
    try { BGM.volume = 0; } catch (e) {}
    var pr = null;
    try { pr = BGM.play(); } catch (e) { pr = null; }
    var ok = function () {
      BGM_ON = true;
      paintSound();
      fadeBgm(BGM_VOL_DEF, 1600);
    };
    var no = function () {
      /* 자동재생 차단 — 사운드 버튼을 한 번 누르면 바로 켜집니다 */
      BGM_ON = false;
      paintSound();
      if (BGM_BTN) BGM_BTN.title = '브라우저가 자동재생을 막았습니다 — 눌러서 음악 켜기';
    };
    if (pr && pr.then) pr.then(ok, no); else ok();
  }

  function stopBgm(soft) {
    if (!BGM) return;
    BGM_ON = false;
    paintSound();
    if (BGM.paused) { try { BGM.volume = 0; } catch (e) {} return; }
    if (soft === false) { try { BGM.pause(); BGM.volume = 0; } catch (e) {} return; }
    fadeBgm(0, 420);
    setTimeout(function () {
      if (!BGM || BGM_ON) return;
      if (!BGM.volume || BGM_FADE) { try { BGM.pause(); } catch (e) {} }
      try { BGM.currentTime = 0; } catch (e) {}
    }, 480);
  }

  function setBgmVolume(v, save) {
    BGM_VOL_DEF = clamp(v, 0, 1);
    if (BGM && BGM_FADE) { clearInterval(BGM_FADE); BGM_FADE = 0; }
    if (BGM && BGM_ON) { try { BGM.volume = BGM_VOL_DEF; } catch (e) {} }
    if (save) bgmSave('sage.bgm.vol', String(Math.round(BGM_VOL_DEF * 100)));
    if (BGM_VOL && save) BGM_VOL.value = Math.round(BGM_VOL_DEF * 100);
    var pc = q('#srSndPct');
    if (pc) pc.textContent = String(Math.round(BGM_VOL_DEF * 100));
    if (save && BGM_VOL_DEF > 0 && BGM && !BGM_ON) playBgm();
  }

  function toggleSound() {
    if (!BGM) return;
    if (BGM_ON) { BGM_WANT = false; bgmSave('sage.bgm', 'off'); stopBgm(); }
    else playBgm();
  }

  function bindStage() {
    if (!CV) return;
    CV.addEventListener('click', function (e) {
      var r = CV.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      for (var i = 0; i < NODES.length; i++) {
        var nd = NODES[i];
        if (Math.abs(x - nd.ax) <= nd.hw + 8 && Math.abs(y - nd.ay) <= nd.hh + 8) {
          if (API && API.poke) API.poke(nd.id);
          poke(nd.id);
          return;
        }
      }
    }, false);
    CV.addEventListener('mousemove', function (e) {
      var r = CV.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top, hit = false;
      for (var i = 0; i < NODES.length; i++) {
        var nd = NODES[i];
        if (Math.abs(x - nd.ax) <= nd.hw + 8 && Math.abs(y - nd.ay) <= nd.hh + 8) { hit = true; break; }
      }
      CV.style.cursor = hit ? 'pointer' : 'default';
    }, false);

    var tabs = q('#srTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-tab]') : null;
      if (b) setTab(b.getAttribute('data-tab'));
    }, false);

    window.addEventListener('resize', resize, { passive: true });
    var full = q('#srFull');
    if (full) full.addEventListener('click', function () { setTimeout(updateFullLabel, 40); }, false);
    /* 자동재생·코덱 문제로 영상이 못 뜨면 포스터 이미지로 그대로 보여 줍니다 */
    if (VID) {
      VID.addEventListener('error', function () {
        VID.classList.remove('on');
        if (IMG) { IMG.setAttribute('src', TAB.p); IMG.classList.add('on'); }
      }, false);
      VID.addEventListener('stalled', function () {
        if (!VID.currentTime && IMG) { IMG.setAttribute('src', TAB.p); IMG.classList.add('on'); }
      }, false);
    }
  }

  /* 배경 탭 — 영상이 막히면 포스터가 그대로 보입니다 */
  function setTab(id, first) {
    var t = TABS.filter(function (x) { return x.id === id; })[0] || TABS[0];
    TAB = t;
    if (VID) {
      if (t.v) {
        VID.classList.add('on');
        if (VID.getAttribute('src') !== t.v) { VID.setAttribute('poster', t.p); VID.setAttribute('src', t.v); VID.load(); }
        try { VID.currentTime = 0; } catch (e) {}
        var pr = VID.play();
        if (pr && pr.catch) pr.catch(function () { /* 자동재생 차단 → 포스터 유지 */ });
      } else {
        VID.pause();
        VID.classList.remove('on');
      }
    }
    if (IMG) {
      IMG.setAttribute('src', t.p);
      if (!t.v) IMG.classList.add('on'); else IMG.classList.remove('on');
    }
    if (SCRIM) SCRIM.style.background =
      'linear-gradient(180deg,' + t.scrim.replace(/[\d.]+\)$/, '0.86)') + ' 0%,' +
      t.scrim.replace(/[\d.]+\)$/, '0.34)') + ' 34%,' +
      t.scrim.replace(/[\d.]+\)$/, '0.5)') + ' 62%,' +
      t.scrim.replace(/[\d.]+\)$/, '0.9)') + ' 100%)';
    var btns = HOST ? HOST.querySelectorAll('#srTabs [data-tab]') : [];
    for (var i = 0; i < btns.length; i++) btns[i].className = (btns[i].getAttribute('data-tab') === t.id ? 'on' : '');
    resize();
    if (first !== true) sync();
    return t;
  }

  function updateFullLabel() {
    var b = HOST && q('#srFull');
    if (!b) return;
    var on = !!(b.closest('.sc') && b.closest('.sc').classList.contains('sc-roomfull'));
    b.textContent = on ? '⛶ 나가기' : '⛶ 전체화면';
    setTimeout(resize, 60);
  }

  /* ──────────────────────────────────────────────────────────────
     실제 데이터 → 화면
     ────────────────────────────────────────────────────────────── */
  function sync() {
    if (!API || !API.feed) return;
    try { DATA = API.feed(); } catch (e) { DATA = null; }
    if (!DATA) return;
    var st = DATA.stats, vs = DATA.ver, se = DATA.seal, srv = DATA.srv, integ = DATA.integ;
    var snaps = DATA.snaps || [];

    /* 7개 부서 */
    if (!NODES.length) layoutNodes();
    NODES.forEach(function (nd) {
      var s = (st && st.dept && st.dept[nd.id]) || { n: 0, syn: 0, kb: '0 B' };
      nd.n = s.n || 0; nd.syn = s.syn || 0; nd.kb = s.kb || '0 B';
    });

    /* 무대 중앙 라벨 — 2026-12-28 실서버 실시간 값(sage-brain-stats.json) 자동 표시 */
    var lv = DATA.live || {};
    var ver = q('#srVer'), xp = q('#srXp'), syn = q('#srSyn');
    if (ver) {
      ver.textContent = lv.engine ? ('SAGE 실서버 엔진 ' + lv.engine + (lv.workerVer ? ' · 워커 ' + lv.workerVer : '') + (lv.round != null ? ' · ' + lv.round + '회차' : ''))
        : (lv.ready ? ('SAGE 실서버 ' + (lv.version || '')) : 'SAGE 실서버 확인 중…');
    }
    if (xp) {
      if (lv.ready) {
        var lp = [];
        if (lv.cards != null) lp.push(lv.cards + '장 정본'); else if (lv.label) lp.push(lv.label);
        if (lv.cases != null) lp.push('dailyCases ' + lv.cases + '건');
        if (lv.candidates != null) lp.push('candidates ' + lv.candidates + '건');
        xp.textContent = lp.length ? lp.join(' · ') : '실서버 통계 기준';
      } else {
        xp.textContent = '경험치 ' + (vs ? vs.xp.toLocaleString() : '—') + ' XP';
      }
    }
    if (syn) syn.textContent = '시냅스 ' + (st ? st.total.syn.toLocaleString() : '—') +
      ' · 누적 ' + (st ? st.total.n : '—') + '건 ' + (st ? st.total.kb : '');

    /* 무대 상단 칩 */
    var ci = q('#srChipInteg'), cb = q('#srChipBlock'), cs = q('#srChipSeal');
    if (ci) {
      ci.textContent = '무결성 ' + (integ && integ.ok ? '100%' : '점검 필요');
      ci.className = 'sr-chip ' + (integ && integ.ok ? 'ok' : 'bad');
    }
    if (cb) {
      var b24 = srv ? srv.block24h : null;
      cb.textContent = '침투 차단 ' + (b24 == null ? (srv && srv.ok ? '기록 없음' : '확인 중') : b24 + '건');
      cb.className = 'sr-chip' + (b24 ? ' bad' : '');
    }
    if (cs) {
      cs.textContent = '봉인 ' + snaps.length + '일치' + (se && se.kb ? ' · ' + se.kb : '');
      cs.className = 'sr-chip' + (snaps.length ? ' ok' : '');
    }

    /* ── 보안 박스 ── */
    var l1 = q('#srL1'), l2 = q('#srL2'), l3 = q('#srL3');
    if (l1) { l1.textContent = se && se.on ? '봉인 ' + se.kb : '대기'; l1.className = 'st' + (se && se.on ? '' : ' wait'); }
    if (l2) { l2.textContent = snaps.length ? snaps.length + '일치 파일' : '대기'; l2.className = 'st' + (snaps.length ? '' : ' wait'); }
    if (l3) { l3.textContent = srv && srv.ok ? '정상 ' + (srv.latency == null ? '' : srv.latency + 'ms') : '확인 중'; l3.className = 'st' + (srv && srv.ok ? '' : ' wait'); }
    var sp = q('#srScanPct'), sh = q('#srHash'), shd = q('#srSecHd');
    if (sp) sp.textContent = integ && integ.ok ? '100% · ' + (integ.checked || 0) + '건 서명' : '재검증 필요';
    if (sh) sh.textContent = integ && integ.head ? integ.head : '해시 계산 전';
    if (shd) shd.textContent = srv && srv.ok ? 'llano-api 정상' : 'Zero-Trust';
    var chip = q('#srChipBlock');
    if (chip && srv && srv.ok) chip.title = '가동 엔드포인트 ' + (srv.endpoints || 0) + '개 · 응답 ' + (srv.latency == null ? '—' : srv.latency + 'ms');

    /* ── 진화 게이지 ── */
    var eb = q('#srEvoBar'), el = q('#srEvoL'), er = q('#srEvoR'), eh = q('#srEvoHd');
    if (eb) eb.style.width = (vs ? vs.pct : 0) + '%';
    if (el) el.textContent = '경험치 ' + (vs ? vs.xp.toLocaleString() : '—') + ' XP';
    if (er) er.textContent = vs && vs.next ? '다음 단계까지 ' + vs.left.toLocaleString() + ' XP' : '최고 단계';
    if (eh) eh.textContent = '로컬 기록 기준';

    /* ── 부서 게이지 (실제 건수 비율) ── */
    var box = q('#srDepts');
    var depts = (DATA.depts || []);
    var sig = depts.map(function (d) { return d.id; }).join(',');
    var maxn = 1;
    NODES.forEach(function (n) { if (n.n > maxn) maxn = n.n; });
    if (box && box._sig !== sig) {
      /* 구조가 바뀔 때만 새로 그림 — 4초마다 다시 그리면 막대가 깜빡입니다 */
      box._sig = sig;
      var html = '';
      for (var i = 0; i < depts.length; i++) {
        var d0 = depts[i];
        html += '<div class="sr-dp" data-dp="' + esc(d0.id) + '">' +
          '<span class="em">' + d0.em + '</span>' +
          '<span class="tx"><b><span>' + esc(SHORT[d0.id] || shortName(d0.name)) + ' · ' + esc(d0.lead) + '</span>' +
          '<s>–</s></b>' +
          '<small>–</small>' +
          '<span class="bar"><i style="width:6%;background:linear-gradient(90deg,' + (d0.tone || '#38BDF8') + '99,' + (d0.tone || '#38BDF8') + ')"></i></span></span>' +
          '</div>';
      }
      box.innerHTML = html;
    }
    for (var k2 = 0; k2 < depts.length; k2++) {
      var d = depts[k2];
      var nd = null;
      for (var k3 = 0; k3 < NODES.length; k3++) if (NODES[k3].id === d.id) nd = NODES[k3];
      if (!nd || !box) continue;
      var row = box.querySelector('[data-dp="' + d.id + '"]');
      if (!row) continue;
      row.setAttribute('title', d.name + ' · ' + String(d.learn || '') + ' · ' + nd.kb);
      var num = row.querySelector('b s');
      if (num) num.textContent = nd.n + '건 · 시' + nd.syn;
      var ln = row.querySelector('small');
      if (ln) ln.textContent = String(d.learn || '').slice(0, 52) + '…';
      var bar = row.querySelector('.bar i');
      if (bar) bar.style.width = Math.max(6, Math.round(nd.n / maxn * 100)) + '%';
    }

    /* ── 실시간 활동 스트림 (실제 기록) ── */
    var recs = (DATA.records || []).slice().sort(function (a, b) {
      return String(b.at || b.d || '').localeCompare(String(a.at || a.d || ''));
    }).slice(0, 14);
    var fn = q('#srFeedN');
    if (fn) fn.textContent = (DATA.records || []).length + '건 누적';
    var top = recs.length ? (recs[0].id || recs[0].at) : '';
    if (top !== FEED_TOP) {
      FEED_TOP = top;
      var fb = q('#srFeed');
      if (fb) {
        var emap = {};
        (DATA.depts || []).forEach(function (d) { emap[d.id] = d.em; });
        fb.innerHTML = recs.map(function (r, i) {
          return '<div class="sr-fd' + (i === 0 ? ' new' : '') + '">' +
            '<span class="t">' + esc(hhmm(r.at)) + '</span>' +
            '<span class="x">' + (emap[r.dept] || '·') + ' ' + esc(String(r.t || '').slice(0, 90)) + '</span>' +
            '<span class="k">' + esc(r.kind || '기록') + '</span></div>';
        }).join('') || '<div class="sr-fd"><span class="t">—</span><span class="x">아직 쌓인 기록이 없습니다.</span></div>';
      }
    }
    DATA_AT = clock();
    updateNow();
  }

  /* 지금 하는 일 — 실제 사이클(수집→검증→봉인→백업) 표시 */
  function updateNow() {
    var list = [
      '7개 부서가 시장·가격·전환 데이터를 수집해 코어로 모으는 중',
      'SHA-256 해시 체인으로 기록 변조 여부를 검증하는 중',
      'AES-256-GCM 으로 스냅샷을 암호화 봉인하는 중',
      'L1 기기 → L2 비공개 미러 → L3 라노 KV 로 3중 백업 중'
    ];
    var txt = q('#srNowTxt');
    if (txt) txt.textContent = list[CYCLE % 4];
    var chips = HOST ? HOST.querySelectorAll('#srCycle span') : [];
    for (var i = 0; i < chips.length; i++) chips[i].className = (i === (CYCLE % 4) ? 'on' : '');
  }

  function tick(msg) {
    if (!msg) return;
    TICKS.push({ m: msg, t: clock() });
    if (TICKS.length > 6) TICKS.shift();
    TICK_I = TICKS.length - 1; TICK_AT = 0;
    var el = q('#srTicker');
    if (el) el.textContent = msg;
  }

  /* ──────────────────────────────────────────────────────────────
     레이아웃
     ────────────────────────────────────────────────────────────── */
  function layoutNodes() {
    var list = (API && API.feed && API.feed().depts) || [];
    if (!list.length) list = [{ id: 're', em: '🏠', name: '부동산·NPL 사업부', lead: '서진', tone: '#38BDF8' }];
    NODES = list.map(function (d, i) {
      return {
        id: d.id, em: d.em, name: d.name, lead: d.lead, tone: d.tone || '#38BDF8',
        short: SHORT[d.id] || shortName(d.name), n: 0, syn: 0, kb: '0 B',
        ax: 0, ay: 0, cp: { x: 0, y: 0 }, next: 0, hw: 60, hh: 22, pulse: 0, i: i
      };
    });
  }

  function resize() {
    if (!CV) return;
    var r = CV.getBoundingClientRect();
    if (!r.width || !r.height) return;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    CV.width = Math.round(W * DPR);
    CV.height = Math.round(H * DPR);
    if (CTX && CTX.setTransform) CTX.setTransform(DPR, 0, 0, DPR, 0, 0);
    fitSmall();
  }

  function fitSmall() {
    ['#srRadar', '#srWave'].forEach(function (sel) {
      var c = q(sel);
      if (!c) return;
      var r = c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * d);
      c.height = Math.round(r.height * d);
      var g = c.getContext('2d');
      if (g.setTransform) g.setTransform(d, 0, 0, d, 0, 0);
      c._w = r.width; c._h = r.height;
    });
  }

  function place() {
    var narrow = W < 620;
    CORE.x = W / 2;
    CORE.y = H * (TAB.coreY || 0.44) * (narrow ? 1.0 : 1.0);
    CORE.r = clamp(Math.min(W * 0.135, H * 0.135), 36, 82);
    var rx = Math.min(W * 0.355, 430);
    var ry = H * (narrow ? 0.275 : 0.30);
    NODES.forEach(function (nd, i) {
      var a = -Math.PI / 2 + i * TAU / 7;
      nd.ax = CORE.x + Math.cos(a) * rx;
      nd.ay = CORE.y + Math.sin(a) * ry;
      nd.a = a;
      nd.hw = narrow ? 24 : 58;
      nd.hh = narrow ? 24 : 21;
      var dx = CORE.x - nd.ax, dy = CORE.y - nd.ay, d = Math.hypot(dx, dy) || 1;
      var nx = -dy / d, ny = dx / d, bend = d * 0.13;
      nd.cp.x = nd.ax + dx * 0.46 + nx * bend;
      nd.cp.y = nd.ay + dy * 0.46 + ny * bend;
    });
  }

  /* ──────────────────────────────────────────────────────────────
     모션 조각
     ────────────────────────────────────────────────────────────── */
  function spawnPkt(nd, fast) {
    PKTS.push({
      nd: nd, t: 0, dur: fast ? rnd(520, 780) : rnd(1000, 1500),
      c: Math.random() < 0.16 ? [255, 208, 120] : [128, 236, 255], r: fast ? 2.3 : 1.7
    });
    if (PKTS.length > 220) PKTS.shift();
  }
  function absorb(p, t) {
    CORE.flash = t;
    WAVE.push({ t0: t, r0: CORE.r * 0.98, r1: CORE.r * 1.5, c: hexRgb(p.nd.tone), w: 1.5, life: 580 });
    p.nd.pulse = t;
    for (var i = 0; i < 3; i++) {
      var a = Math.random() * TAU;
      SPARK.push({
        x: CORE.x + Math.cos(a) * CORE.r * 0.6, y: CORE.y + Math.sin(a) * CORE.r * 0.6,
        vx: Math.cos(a) * rnd(0.4, 1.5), vy: Math.sin(a) * rnd(0.4, 1.5),
        t0: t, life: rnd(400, 720), c: p.c, r: rnd(0.7, 1.6)
      });
    }
  }
  function hexRgb(hex) {
    var h = String(hex || '#38BDF8').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }
  function poke(id) {
    var nd = null;
    for (var i = 0; i < NODES.length; i++) if (NODES[i].id === id) nd = NODES[i];
    if (!nd) return;
    nd.pulse = clock();
    for (var k = 0; k < 14; k++) spawnPkt(nd, true);
    tick(nd.em + ' ' + nd.name + ' → 코어 · 누적 ' + nd.n + '건 · 시냅스 ' + nd.syn);
  }
  function rush(n) {
    var t = clock();
    BUSY.rush = t + 2400;
    NODES.forEach(function (nd) {
      nd.pulse = t;
      for (var i = 0; i < 9; i++) spawnPkt(nd, true);
    });
    WAVE.push({ t0: t, r0: CORE.r * 1.1, r1: CORE.r * 2.3, c: '255,214,120', w: 2.2, life: 1100 });
    CORE.kick = t;
    tick('⚡ 딥러닝 실행 — 7개 부서 ' + (n || 7) + '건이 코어로 유입 · 저장·흡수 중');
  }
  function sealFx(bytes, mode) {
    var t = clock();
    PIPE.at = t; PIPE.lit = [0, 0, 0];
    CORE.kick = t + 120;
    WAVE.push({ t0: t, r0: CORE.r * 1.02, r1: CORE.r * 2.7, c: '255,205,110', w: 2.6, life: 1500 });
    WAVE.push({ t0: t + 220, r0: CORE.r * 1.02, r1: CORE.r * 3.1, c: '255,235,170', w: 1.3, life: 1700 });
    tick('🔒 봉인 완료 — AES-256-GCM' + (bytes ? ' ' + kb(bytes) : '') +
      (mode === 'device' ? ' (기기 열쇠)' : ' (PIN 열쇠)') + ' · L1 → L2 → L3 순차 저장');
  }
  function attack() {
    var t = clock();
    ATK = [];
    for (var i = 0; i < 18; i++) {
      ATK.push({ a: Math.random() * TAU, r: CORE.r * (2.55 + Math.random() * 1.35), sp: rnd(1.5, 3), t0: t + i * 90, trail: [] });
    }
    BUSY.demo = t + 3400;
    var d = q('#srDemo');
    if (d) d.classList.add('on');
    tick('🛡️ 시연 — 외부 침투 파형 18건이 Zero-Trust 방화벽에 부딪혀 차단됩니다 (실제 기록 아님)');
  }
  function versionFx(ver) {
    var t = clock();
    CORE.kick = t;
    WAVE.push({ t0: t, r0: CORE.r * 0.9, r1: CORE.r * 3.4, c: '255,222,140', w: 3, life: 1800 });
    WAVE.push({ t0: t + 200, r0: CORE.r * 0.9, r1: CORE.r * 4, c: '120,235,255', w: 1.6, life: 2000 });
    for (var i = 0; i < 44; i++) {
      var a = Math.random() * TAU;
      SPARK.push({
        x: CORE.x + Math.cos(a) * CORE.r * 0.7, y: CORE.y + Math.sin(a) * CORE.r * 0.7,
        vx: Math.cos(a) * rnd(1, 3.2), vy: Math.sin(a) * rnd(1, 3.2),
        t0: t, life: rnd(600, 1300), c: Math.random() < 0.5 ? [255, 214, 120] : [130, 235, 255], r: rnd(1, 2.3)
      });
    }
    if (SPARK.length > 300) SPARK = SPARK.slice(-300);
    tick('🎉 SAGE CORE ' + ver + ' 진화 — 7개 부서 지식이 새 버전으로 굳었습니다');
  }
  function integrityFx() {
    WAVE.push({ t0: clock(), r0: CORE.r * 1.1, r1: CORE.r * 2.1, c: '110,247,176', w: 2, life: 900 });
    tick('🔐 SHA-256 무결성 재검증 — 해시 체인 대조 완료');
  }
  function burst(n) {
    var t = clock();
    for (var i = 0; i < (n || 30); i++) {
      var a = Math.random() * TAU;
      SPARK.push({
        x: CORE.x + Math.cos(a) * CORE.r * 0.5, y: CORE.y + Math.sin(a) * CORE.r * 0.5,
        vx: Math.cos(a) * rnd(0.5, 2.5), vy: Math.sin(a) * rnd(0.5, 2.5),
        t0: t, life: rnd(400, 950), c: Math.random() < 0.5 ? [255, 214, 120] : [130, 235, 255], r: rnd(0.7, 1.9)
      });
    }
  }

  /* ──────────────────────────────────────────────────────────────
     물리
     ────────────────────────────────────────────────────────────── */
  function step(dt, t) {
    var sp = dt / 16.667;
    CORE.rot += 0.007 * sp * (REDUCE ? 0.3 : 1);

    NODES.forEach(function (nd) {
      if (!nd.next) nd.next = t + rnd(200, 2200);
      if (t > nd.next) {
        spawnPkt(nd, t < BUSY.rush);
        var gap = clamp(3200 - nd.n * 90, 900, 3200);
        nd.next = t + gap * rnd(0.7, 1.35);
      }
    });

    for (var i = PKTS.length - 1; i >= 0; i--) {
      var p = PKTS[i];
      p.t += sp / (p.dur / 16.667);
      if (p.t >= 1) { absorb(p, t); PKTS.splice(i, 1); }
    }

    for (var j = ATK.length - 1; j >= 0; j--) {
      var a = ATK[j];
      if (t < a.t0) continue;
      a.r -= a.sp * sp;
      a.trail.push(a.r);
      if (a.trail.length > 9) a.trail.shift();
      if (a.r <= CORE.r * 1.72) {
        var wx = CORE.x + Math.cos(a.a) * CORE.r * 1.72;
        var wy = CORE.y + Math.sin(a.a) * CORE.r * 1.72;
        WAVE.push({ t0: t, r0: CORE.r * 1.72, r1: CORE.r * 1.72 + 24, c: '255,120,120', w: 2.4, life: 520, x: wx, y: wy, mini: 1 });
        for (var k = 0; k < 6; k++) {
          var aa = a.a + rnd(-0.9, 0.9);
          SPARK.push({
            x: wx, y: wy, vx: Math.cos(aa) * rnd(1, 3), vy: Math.sin(aa) * rnd(1, 3),
            t0: t, life: rnd(300, 680), c: [255, 120, 120], r: rnd(0.7, 1.7)
          });
        }
        CORE.shake = t;
        ATK.splice(j, 1);
      }
    }
    if (BUSY.demo && t > BUSY.demo) {
      BUSY.demo = 0;
      var d = q('#srDemo');
      if (d) d.classList.remove('on');
    }

    for (var w = WAVE.length - 1; w >= 0; w--) if (t - WAVE[w].t0 > WAVE[w].life) WAVE.splice(w, 1);
    for (var s = SPARK.length - 1; s >= 0; s--) {
      var qq = SPARK[s];
      qq.x += qq.vx * sp; qq.y += qq.vy * sp; qq.vx *= 0.985; qq.vy *= 0.985;
      if (t - qq.t0 > qq.life) SPARK.splice(s, 1);
    }

    if (PIPE.at) {
      var el = (t - PIPE.at) / 1000;
      for (var n = 0; n < 3; n++) if (el > 0.3 + n * 0.55 && !PIPE.lit[n]) PIPE.lit[n] = t;
    }
  }

  /* ──────────────────────────────────────────────────────────────
     그리기 — 무대 HUD (영상 위에 얹힘)
     ────────────────────────────────────────────────────────────── */
  function drawVignette(g) {
    var vg = g.createRadialGradient(CORE.x, CORE.y, CORE.r * 1.2, CORE.x, CORE.y, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(2,12,24,0)');
    vg.addColorStop(0.7, 'rgba(2,10,20,.28)');
    vg.addColorStop(1, 'rgba(1,6,12,.62)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    /* 스캔 라인 */
    var sy = (performance.now() * 0.028) % (H + 160) - 80;
    var sg = g.createLinearGradient(0, sy - 60, 0, sy + 60);
    sg.addColorStop(0, 'rgba(90,215,255,0)');
    sg.addColorStop(0.5, 'rgba(90,215,255,.05)');
    sg.addColorStop(1, 'rgba(90,215,255,0)');
    g.fillStyle = sg;
    g.fillRect(0, sy - 60, W, 120);
  }

  /* 미래 본사 데이터센터 — 자가발전 전력 라인 · 냉각 펄스 */
  function drawFacility(g, t) {
    var top = H * 0.10, bot = H * 0.80;
    [0.035, 0.965].forEach(function (fx, i) {
      var x = W * fx;
      g.strokeStyle = 'rgba(120,230,255,.18)';
      g.lineWidth = 1;
      g.setLineDash([2, 6]);
      g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
      g.setLineDash([]);
      for (var k = 0; k < 3; k++) {
        var ph = ((t * 0.00018) + i * 0.33 + k * 0.34) % 1;
        var y = bot - (bot - top) * ph;
        var al = Math.sin(Math.PI * ph) * 0.85;
        g.fillStyle = 'rgba(140,240,255,' + al.toFixed(2) + ')';
        g.beginPath(); g.arc(x, y, 1.7, 0, TAU); g.fill();
      }
    });
    /* 냉각 웨이브 — 아래에서 위로 훑는 옅은 띠 */
    var cy = H * 0.86 - ((t * 0.00006) % 1) * H * 0.55;
    var cg = g.createLinearGradient(0, cy - 26, 0, cy + 26);
    cg.addColorStop(0, 'rgba(120,200,255,0)');
    cg.addColorStop(0.5, 'rgba(120,200,255,.055)');
    cg.addColorStop(1, 'rgba(120,200,255,0)');
    g.fillStyle = cg;
    g.fillRect(0, cy - 26, W, 52);
  }

  function drawLinks(g, t) {
    NODES.forEach(function (nd) {
      var grad = g.createLinearGradient(nd.ax, nd.ay, CORE.x, CORE.y);
      grad.addColorStop(0, 'rgba(' + hexRgb(nd.tone) + ',.42)');
      grad.addColorStop(0.55, 'rgba(120,220,255,.18)');
      grad.addColorStop(1, 'rgba(200,248,255,.55)');
      g.strokeStyle = grad;
      g.lineWidth = 1.15;
      g.setLineDash([3, 7]);
      g.lineDashOffset = -((t * 0.028 + nd.i * 9) % 240);
      g.beginPath();
      g.moveTo(nd.ax, nd.ay);
      g.quadraticCurveTo(nd.cp.x, nd.cp.y, CORE.x, CORE.y);
      g.stroke();
      g.setLineDash([]);
    });
  }

  function ring(g, r, squash, rot, ang, rgb, lw, dash, gl) {
    var k = gl == null ? 1 : gl;
    g.save();
    g.translate(CORE.x, CORE.y);
    g.rotate(rot);
    g.strokeStyle = 'rgba(' + rgb + ',' + (0.4 * k).toFixed(3) + ')';
    g.lineWidth = lw * (0.85 + k * 0.25);
    g.setLineDash(dash);
    g.lineDashOffset = -(CORE.rot * 60 % 360);
    g.beginPath(); g.ellipse(0, 0, r, r * squash, 0, 0, TAU); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(' + rgb + ',' + Math.min(1, 0.95 * k).toFixed(3) + ')';
    g.lineWidth = lw + 1.3;
    g.beginPath(); g.ellipse(0, 0, r, r * squash, 0, ang, ang + 0.5); g.stroke();
    g.restore();
  }

  /* 2026-12-14 🌿 호흡 — 3중 방어 링이 4초 주기로 함께 부풀고 밝아졌다가 가라앉습니다 */
  function drawRings(g, t) {
    var R = CORE.r;
    var br = breathPhase(t);
    var kb = 1 + 0.055 * br.e;          /* 링 반지름 팽창 */
    var gl = 0.72 + 0.5 * br.e;         /* 밝기 */
    ring(g, R * 1.24 * kb, 0.42, 0.34, CORE.rot * 0.8, '90,215,255', 1.5, [9, 13], gl);
    ring(g, R * 1.45 * kb, 0.88, -0.55, -CORE.rot * 1.1, '110,247,176', 1.2, [2, 6], gl);
    /* Zero-Trust 방화벽 링 */
    g.save();
    g.translate(CORE.x, CORE.y);
    g.rotate(0.85 + CORE.rot * 0.18);
    var segs = 8, rr = R * 1.7 * kb;
    for (var i = 0; i < segs; i++) {
      var a0 = i * TAU / segs + 0.08, a1 = a0 + TAU / segs - 0.16;
      var alarm = (BUSY.demo && (t | 0) % 380 < 190 && i % 3 === 0);
      g.strokeStyle = alarm ? 'rgba(255,120,120,.95)' : 'rgba(255,198,92,' + (0.34 + 0.34 * br.e).toFixed(3) + ')';
      g.lineWidth = alarm ? 2.5 : 1.7 * (0.85 + gl * 0.2);
      g.beginPath(); g.ellipse(0, 0, rr, rr * 0.62, 0, a0, a1); g.stroke();
    }
    g.restore();

    if (W >= 760) {
      label(g, CORE.x + Math.cos(Math.PI * 1.06) * R * 1.24 * kb, CORE.y + Math.sin(Math.PI * 1.06) * R * 1.24 * kb * 0.42, 'AES-256-GCM', 'rgba(130,228,255,.9)');
      label(g, CORE.x + Math.cos(Math.PI * 0.06) * R * 1.45 * kb, CORE.y + Math.sin(Math.PI * 0.06) * R * 1.45 * kb * 0.88, 'SHA-256 SCAN', 'rgba(130,247,180,.9)');
      label(g, CORE.x + Math.cos(Math.PI * 0.74) * R * 1.7 * kb, CORE.y + Math.sin(Math.PI * 0.74) * R * 1.7 * kb * 0.62, 'ZERO-TRUST', 'rgba(255,208,120,.9)');
    }

    /* SHA-256 레이저 */
    var sa = t * 0.0009;
    var sx = CORE.x + Math.cos(sa) * R * 1.48, sy = CORE.y + Math.sin(sa) * R * 1.48 * 0.9;
    var lg = g.createLinearGradient(CORE.x, CORE.y, sx, sy);
    lg.addColorStop(0, 'rgba(110,247,176,0)');
    lg.addColorStop(1, 'rgba(110,247,176,.6)');
    g.strokeStyle = lg;
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(CORE.x, CORE.y); g.lineTo(sx, sy); g.stroke();
    g.fillStyle = 'rgba(170,255,210,.95)';
    g.beginPath(); g.arc(sx, sy, 1.8, 0, TAU); g.fill();
  }

  function label(g, x, y, txt, color) {
    g.save();
    g.font = '800 8.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var w = g.measureText(txt).width + 10;
    g.fillStyle = 'rgba(2,14,26,.7)';
    g.strokeStyle = 'rgba(120,220,255,.25)';
    g.lineWidth = 1;
    roundRect(g, x - w / 2, y - 7, w, 14, 7);
    g.fill(); g.stroke();
    g.fillStyle = color;
    g.fillText(txt, x, y + 0.5);
    g.restore();
  }

  function roundRect(g, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function drawCore(g, t) {
    var R = CORE.r;
    var shake = 0;
    if (t - CORE.shake < 260) shake = (Math.random() - 0.5) * 3 * (1 - (t - CORE.shake) / 260);
    var cx = CORE.x + shake, cy = CORE.y + shake;

    /* 2026-12-14 🌿 호흡 — 들이쉬면 코어가 부풀고 밝아지고, 내쉬면 가라앉고 은은해집니다 */
    var br = breathPhase(t);
    var bsz = 1 + 0.07 * br.e;                 /* 점구름 팽창·수축 */
    var bgl = 0.78 + 0.34 * br.e;              /* 밝기 */
    var pulse = 1 + 0.045 * Math.sin(t * 0.0022);
    var hR = R * (1.86 + 0.26 * br.e) * pulse;
    var hg = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, hR);
    hg.addColorStop(0, 'rgba(70,200,255,' + (0.26 + 0.18 * br.e).toFixed(3) + ')');
    hg.addColorStop(0.42, 'rgba(40,140,220,' + (0.11 + 0.09 * br.e).toFixed(3) + ')');
    hg.addColorStop(1, 'rgba(10,40,80,0)');
    g.fillStyle = hg;
    g.beginPath(); g.arc(cx, cy, hR, 0, TAU); g.fill();

    var fl = clamp(1 - (t - CORE.flash) / 520, 0, 1);
    if (fl > 0) {
      g.fillStyle = 'rgba(180,245,255,' + (0.15 * fl) + ')';
      g.beginPath(); g.arc(cx, cy, R * 1.02, 0, TAU); g.fill();
    }

    /* 3D 두뇌 점구름 — 영상 위에서도 보이도록 */
    var alpha = TAB.brain == null ? 0.8 : TAB.brain;
    var rotY = CORE.rot, ct = Math.cos(rotY), st = Math.sin(rotY);
    var tilt = CORE.tilt + Math.sin(t * 0.0006) * 0.08;
    var ctt = Math.cos(tilt), stt = Math.sin(tilt);
    var pts = [];
    var stride = (W < 620) ? 2 : 1;
    for (var i = 0; i < BRAIN.length; i++) {
      var p = BRAIN[i];
      var x1 = p.x * ct + p.z * st;
      var z1 = -p.x * st + p.z * ct;
      var y2 = p.y * ctt - z1 * stt;
      var z2 = p.y * stt + z1 * ctt;
      var s = 1.55 / (1.55 + z2 * 0.52);
      pts.push({ x: cx + x1 * R * s * bsz, y: cy + y2 * R * s * bsz, d: (z2 + 1) / 2, g: p.g, tw: p.tw });
    }
    g.save();
    g.globalAlpha = clamp(alpha * bgl, 0, 1);
    g.lineWidth = 0.7 * (0.9 + br.e * 0.3);
    for (var k = 0; k < LINKS.length; k++) {
      var a = pts[LINKS[k][0]], b = pts[LINKS[k][1]];
      if (!a || !b) continue;
      g.strokeStyle = 'rgba(120,225,255,' + ((0.06 + Math.min(a.d, b.d) * 0.18) * (0.8 + br.e * 0.45)).toFixed(3) + ')';
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    for (var j = 0; j < pts.length; j += stride) {
      var qq = pts[j];
      var tw = 0.75 + 0.25 * Math.sin(t * 0.003 + qq.tw);
      var al = (0.16 + qq.d * 0.84) * tw * (0.86 + br.e * 0.3);
      g.fillStyle = qq.g ? 'rgba(255,214,130,' + Math.min(1, al).toFixed(3) + ')' : 'rgba(150,240,255,' + Math.min(1, al).toFixed(3) + ')';
      g.beginPath(); g.arc(qq.x, qq.y, (0.75 + qq.d * 1.4) * (1 + br.e * 0.26), 0, TAU); g.fill();
    }
    for (var m = 0; m < pts.length; m += 9 * stride) {
      var pp = pts[m];
      if (pp.d < 0.72) continue;
      var gr2 = 7 * (1 + br.e * 0.4);
      var gg = g.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, gr2);
      gg.addColorStop(0, pp.g ? 'rgba(255,214,130,' + (0.34 + br.e * 0.26).toFixed(3) + ')' : 'rgba(150,240,255,' + (0.3 + br.e * 0.26).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(150,240,255,0)');
      g.fillStyle = gg;
      g.beginPath(); g.arc(pp.x, pp.y, gr2, 0, TAU); g.fill();
    }
    g.restore();

    g.strokeStyle = 'rgba(150,240,255,' + (0.24 + br.e * 0.22).toFixed(3) + ')';
    g.lineWidth = 1.1;
    g.beginPath(); g.arc(cx, cy, R * 1.02 * (1 + br.e * 0.05), 0, TAU); g.stroke();

    var pct = (DATA && DATA.ver) ? DATA.ver.pct : 0;
    if (pct > 0) {
      g.strokeStyle = 'rgba(255,208,110,.9)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(cx, cy, R * 1.09 * (1 + br.e * 0.05), -Math.PI / 2, -Math.PI / 2 + TAU * (pct / 100));
      g.stroke();
    }
    /* 호흡과 같은 4초 주기로 퍼지는 잔물결 */
    var bp = (((t % BREATH_MS) + BREATH_MS) % BREATH_MS) / BREATH_MS;
    g.strokeStyle = 'rgba(120,225,255,' + (0.26 * (1 - bp)).toFixed(3) + ')';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(cx, cy, R * (1.04 + bp * 0.52), 0, TAU); g.stroke();
  }

  function drawAttacks(g, t) {
    for (var i = 0; i < ATK.length; i++) {
      var a = ATK[i];
      if (t < a.t0) continue;
      for (var k = 0; k < a.trail.length; k++) {
        var rr = a.trail[k];
        g.fillStyle = 'rgba(255,90,90,' + ((k / a.trail.length) * 0.42).toFixed(3) + ')';
        g.beginPath();
        g.arc(CORE.x + Math.cos(a.a) * rr, CORE.y + Math.sin(a.a) * rr, 1.6, 0, TAU);
        g.fill();
      }
      var x = CORE.x + Math.cos(a.a) * a.r, y = CORE.y + Math.sin(a.a) * a.r;
      var gg = g.createRadialGradient(x, y, 0, x, y, 9);
      gg.addColorStop(0, 'rgba(255,120,120,.98)');
      gg.addColorStop(1, 'rgba(255,60,60,0)');
      g.fillStyle = gg;
      g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill();
    }
  }

  function drawWaves(g, t) {
    for (var i = 0; i < WAVE.length; i++) {
      var w = WAVE[i];
      var k = (t - w.t0) / w.life;
      if (k < 0 || k > 1) continue;
      var r = w.r0 + (w.r1 - w.r0) * (1 - Math.pow(1 - k, 2));
      var cx = w.x == null ? CORE.x : w.x, cy = w.y == null ? CORE.y : w.y;
      g.strokeStyle = 'rgba(' + w.c + ',' + ((1 - k) * 0.68).toFixed(3) + ')';
      g.lineWidth = w.w * (1 - k * 0.6);
      g.beginPath();
      if (w.mini) g.arc(cx, cy, r - w.r0 + 4, 0, TAU);
      else g.arc(cx, cy, r, 0, TAU);
      g.stroke();
    }
  }

  function drawPackets(g, t) {
    for (var i = 0; i < PKTS.length; i++) {
      var p = PKTS[i], e = p.t * p.t;
      var x0 = p.nd.ax, y0 = p.nd.ay, cp = p.nd.cp;
      var x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cp.x + e * e * CORE.x;
      var y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cp.y + e * e * CORE.y;
      var al = clamp(Math.sin(Math.PI * Math.min(1, p.t * 1.15)), 0, 1);
      g.fillStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',' + (al * 0.95).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, p.r * (0.6 + al * 0.8), 0, TAU); g.fill();
      var e2 = Math.max(0, e - 0.05);
      var x2 = (1 - e2) * (1 - e2) * x0 + 2 * (1 - e2) * e2 * cp.x + e2 * e2 * CORE.x;
      var y2 = (1 - e2) * (1 - e2) * y0 + 2 * (1 - e2) * e2 * cp.y + e2 * e2 * CORE.y;
      g.strokeStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',' + (al * 0.32).toFixed(3) + ')';
      g.lineWidth = p.r * 0.9;
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke();
    }
  }

  function drawSparks(g, t) {
    for (var i = 0; i < SPARK.length; i++) {
      var s = SPARK[i];
      var k = clamp(1 - (t - s.t0) / s.life, 0, 1);
      if (k <= 0) continue;
      g.fillStyle = 'rgba(' + s.c[0] + ',' + s.c[1] + ',' + s.c[2] + ',' + (k * 0.9).toFixed(3) + ')';
      g.beginPath(); g.arc(s.x, s.y, s.r * (0.5 + k * 0.8), 0, TAU); g.fill();
    }
  }

  function drawNodes(g, t) {
    var narrow = W < 620;
    NODES.forEach(function (nd) {
      var tone = nd.tone;
      var pulse = clamp(1 - (t - nd.pulse) / 700, 0, 1);
      if (narrow) {
        var r = 15 + pulse * 3;
        var gg = g.createRadialGradient(nd.ax, nd.ay, 2, nd.ax, nd.ay, r * 2);
        gg.addColorStop(0, 'rgba(' + hexRgb(tone) + ',' + (0.36 + pulse * 0.3).toFixed(2) + ')');
        gg.addColorStop(1, 'rgba(' + hexRgb(tone) + ',0)');
        g.fillStyle = gg;
        g.beginPath(); g.arc(nd.ax, nd.ay, r * 2, 0, TAU); g.fill();
        g.fillStyle = 'rgba(3,18,32,.86)';
        g.strokeStyle = 'rgba(' + hexRgb(tone) + ',.85)';
        g.lineWidth = 1.3 + pulse;
        g.beginPath(); g.arc(nd.ax, nd.ay, r, 0, TAU); g.fill(); g.stroke();
        g.font = '13px -apple-system,"Segoe UI Emoji",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(nd.em, nd.ax, nd.ay + 1);
        return;
      }
      var w = 116, h = 42;
      var x = nd.ax - w / 2, y = nd.ay - h / 2;
      var bg = g.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, 'rgba(4,24,42,.88)');
      bg.addColorStop(1, 'rgba(2,12,24,.9)');
      g.fillStyle = bg;
      g.strokeStyle = 'rgba(' + hexRgb(tone) + ',' + (0.6 + pulse * 0.4).toFixed(2) + ')';
      g.lineWidth = 1.2 + pulse * 1.3;
      roundRect(g, x, y, w, h, 9);
      g.fill(); g.stroke();
      g.fillStyle = 'rgba(' + hexRgb(tone) + ',.9)';
      roundRect(g, x, y + 6, 3, h - 12, 2); g.fill();
      g.font = '13px -apple-system,"Segoe UI Emoji",sans-serif';
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(nd.em, x + 9, nd.ay);
      g.font = '900 10.5px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
      g.fillStyle = 'rgba(236,250,255,.97)';
      g.fillText(nd.short, x + 28, nd.ay - 6);
      g.font = '800 8.5px -apple-system,sans-serif';
      g.fillStyle = 'rgba(' + hexRgb(tone) + ',.95)';
      g.fillText('팀장 ' + (nd.lead || '—'), x + 28, nd.ay + 7);
      g.textAlign = 'right';
      g.font = '900 9.5px -apple-system,sans-serif';
      g.fillStyle = nd.n ? 'rgba(155,247,198,.98)' : 'rgba(140,170,190,.85)';
      g.fillText(nd.n + '건', x + w - 8, nd.ay - 6);
      g.font = '800 8px -apple-system,sans-serif';
      g.fillStyle = 'rgba(160,220,245,.85)';
      g.fillText('시 ' + nd.syn, x + w - 8, nd.ay + 7);
    });
  }

  function drawPipe(g, t) {
    var y = H * 0.855;
    var xs = [W * 0.255, W * 0.5, W * 0.745];
    var narrow = W < 620;
    var bw = narrow ? 78 : 146, bh = narrow ? 36 : 42;

    var band = g.createLinearGradient(0, y - 38, 0, y + 40);
    band.addColorStop(0, 'rgba(2,12,22,0)');
    band.addColorStop(0.5, 'rgba(2,14,26,.6)');
    band.addColorStop(1, 'rgba(2,10,20,.82)');
    g.fillStyle = band;
    g.fillRect(0, y - 38, W, 80);

    for (var i = 0; i < 2; i++) {
      var x1 = xs[i] + bw / 2 - 4, x2 = xs[i + 1] - bw / 2 + 4;
      g.strokeStyle = 'rgba(255,200,110,.34)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
      var ph = ((t * 0.00035) + i * 0.5) % 1;
      g.fillStyle = 'rgba(255,220,150,.85)';
      g.beginPath(); g.arc(x1 + (x2 - x1) * ph, y, 2, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,200,110,.55)';
      g.beginPath(); g.moveTo(x2 - 6, y - 3.5); g.lineTo(x2, y); g.lineTo(x2 - 6, y + 3.5); g.fill();
    }

    var items = narrow
      ? [['L1', '기기 봉인'], ['L2', '비공개 미러'], ['L3', 'API KV']]
      : [['L1', '이 기기 봉인', 'PBKDF2 → AES-256-GCM'], ['L2', '비공개 GitHub 미러', '일별 불변 스냅샷'], ['L3', '라노 API KV', '라노 소유 영구 보관']];
    for (var n = 0; n < 3; n++) {
      var lit = PIPE.lit[n] ? clamp(1 - (t - PIPE.lit[n]) / 4200, 0, 1) : 0;
      var x = xs[n] - bw / 2, yy = y - bh / 2;
      var gg = g.createLinearGradient(x, yy, x + bw, yy + bh);
      gg.addColorStop(0, 'rgba(255,196,96,' + (0.1 + lit * 0.3).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(3,18,32,.9)');
      g.fillStyle = gg;
      g.strokeStyle = lit > 0 ? 'rgba(255,220,150,' + (0.6 + lit * 0.4).toFixed(2) + ')' : 'rgba(255,196,96,.38)';
      g.lineWidth = 1.3 + lit * 1.4;
      roundRect(g, x, yy, bw, bh, 9);
      g.fill(); g.stroke();

      g.textAlign = narrow ? 'center' : 'left';
      g.textBaseline = 'middle';
      g.font = '900 10.5px -apple-system,BlinkMacSystemFont,sans-serif';
      g.fillStyle = lit > 0.2 ? '#FFF0C4' : 'rgba(255,226,170,.9)';
      var tx = narrow ? xs[n] : x + 11;
      g.fillText(items[n][0] + (narrow ? '' : ' · ' + items[n][1]), tx, narrow ? y - 3 : y - 5);
      g.font = '800 8px -apple-system,sans-serif';
      g.fillStyle = 'rgba(186,218,236,.9)';
      g.fillText(narrow ? items[n][1] : items[n][2], tx, narrow ? y + 7 : y + 8);

      g.beginPath(); g.arc(x + bw - 8, y, 3, 0, TAU);
      g.fillStyle = lit > 0.15 ? 'rgba(255,225,150,.95)' : 'rgba(120,150,170,.5)';
      g.fill();
      if (lit > 0.15) {
        g.strokeStyle = 'rgba(255,230,170,' + (lit * 0.5).toFixed(2) + ')';
        g.lineWidth = 1;
        g.beginPath(); g.arc(x + bw - 8, y, 6 + (1 - lit) * 6, 0, TAU); g.stroke();
      }
    }

    if (PIPE.at) {
      var el = (t - PIPE.at) / 1000;
      for (var s = 0; s < 2; s++) {
        var k = (el - (0.35 + s * 0.55)) / 0.45;
        if (k > 0 && k < 1) {
          var xa = xs[s] + bw / 2, xb = xs[s + 1] - bw / 2, xm = xa + (xb - xa) * k;
          var rg = g.createRadialGradient(xm, y, 0, xm, y, 13);
          rg.addColorStop(0, 'rgba(255,235,170,.95)');
          rg.addColorStop(1, 'rgba(255,200,110,0)');
          g.fillStyle = rg;
          g.beginPath(); g.arc(xm, y, 13, 0, TAU); g.fill();
        }
      }
    }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '900 8.5px -apple-system,sans-serif';
    g.fillStyle = 'rgba(255,205,120,.85)';
    g.fillText('3중 불멸 백업 파이프라인', 11, y - bh / 2 - 11);
  }

  function draw(g, t) {
    g.clearRect(0, 0, W, H);
    drawVignette(g);
    drawFacility(g, t);
    drawLinks(g, t);
    drawRings(g, t);
    drawCore(g, t);
    drawAttacks(g, t);
    drawWaves(g, t);
    drawPackets(g, t);
    drawSparks(g, t);
    drawPipe(g, t);
    drawNodes(g, t);
  }

  /* ──────────────────────────────────────────────────────────────
     우측 모니터 — 레이더 · 파형
     ────────────────────────────────────────────────────────────── */
  function drawRadar(t) {
    var c = q('#srRadar');
    if (!c || !c._w) return;
    var g = c.getContext('2d'), w = c._w, h = c._h;
    g.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 15;
    var depts = (DATA && DATA.depts) || [];
    var vals = NODES.map(function (n) { return n.n; });
    var max = Math.max.apply(null, vals.concat([1]));
    var n7 = Math.max(1, NODES.length);

    /* 격자 */
    for (var ring = 1; ring <= 3; ring++) {
      g.strokeStyle = 'rgba(120,224,255,' + (0.1 + ring * 0.03) + ')';
      g.lineWidth = 1;
      g.beginPath();
      for (var i = 0; i <= n7; i++) {
        var a = -Math.PI / 2 + i * TAU / n7;
        var x = cx + Math.cos(a) * R * ring / 3, y = cy + Math.sin(a) * R * ring / 3;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (var k = 0; k < n7; k++) {
      var aa = -Math.PI / 2 + k * TAU / n7;
      g.strokeStyle = 'rgba(120,224,255,.12)';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(aa) * R, cy + Math.sin(aa) * R); g.stroke();
    }
    /* 데이터 다각형 */
    g.beginPath();
    NODES.forEach(function (nd, i) {
      var a = -Math.PI / 2 + i * TAU / n7;
      var v = 0.12 + 0.88 * (nd.n / max);
      var x = cx + Math.cos(a) * R * v, y = cy + Math.sin(a) * R * v;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.closePath();
    var grad = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, 'rgba(124,242,192,.5)');
    grad.addColorStop(1, 'rgba(56,189,248,.16)');
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(124,242,192,.85)';
    g.lineWidth = 1.4;
    g.stroke();
    /* 점 + 이름 */
    g.font = '900 7.5px -apple-system,BlinkMacSystemFont,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    NODES.forEach(function (nd, i) {
      var a = -Math.PI / 2 + i * TAU / n7;
      var v = 0.12 + 0.88 * (nd.n / max);
      var x = cx + Math.cos(a) * R * v, y = cy + Math.sin(a) * R * v;
      g.fillStyle = nd.tone || '#7CF2C0';
      g.beginPath(); g.arc(x, y, 2.1, 0, TAU); g.fill();
      var lx = cx + Math.cos(a) * (R + 11), ly = cy + Math.sin(a) * (R + 11);
      g.fillStyle = 'rgba(180,220,240,.9)';
      g.fillText(nd.short, lx, ly);
    });
    /* 회전 스윕 */
    var sa = (t * 0.0008) % TAU;
    var sg = g.createLinearGradient(cx, cy, cx + Math.cos(sa) * R, cy + Math.sin(sa) * R);
    sg.addColorStop(0, 'rgba(124,242,192,.28)');
    sg.addColorStop(1, 'rgba(124,242,192,0)');
    g.strokeStyle = sg;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(sa) * R, cy + Math.sin(sa) * R); g.stroke();
  }

  function drawWave(t) {
    var c = q('#srWave');
    if (!c || !c._w) return;
    var g = c.getContext('2d'), w = c._w, h = c._h;
    g.clearRect(0, 0, w, h);
    var amp = (BUSY.rush > t || BUSY.demo > t) ? 0.9 : 0.5;
    g.beginPath();
    for (var x = 0; x <= w; x += 2) {
      var k = x / w;
      var y = h / 2 +
        Math.sin(k * 22 + t * 0.004) * h * 0.16 * amp +
        Math.sin(k * 9 - t * 0.0022) * h * 0.12 * amp +
        Math.sin(k * 41 + t * 0.006) * h * 0.05 * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    var lg = g.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, 'rgba(124,242,192,.15)');
    lg.addColorStop(0.5, 'rgba(124,242,192,.95)');
    lg.addColorStop(1, 'rgba(90,215,255,.2)');
    g.strokeStyle = lg;
    g.lineWidth = 1.6;
    g.stroke();
  }

  /* ──────────────────────────────────────────────────────────────
     루프
     ────────────────────────────────────────────────────────────── */
  function loop(now) {
    if (!RUN) return;
    RAF = requestAnimationFrame(loop);
    /* 30fps 상한 — 이 종류의 모션은 30fps로 충분하고, 폰 발열·배터리를 아낍니다 */
    if (now - LAST < (REDUCE ? 66 : 30)) return;
    var dt = Math.min(90, now - LAST);
    LAST = now;
    if (!W || !H) { resize(); if (!W || !H) return; }
    FRAME++;
    place();
    step(dt, now);
    draw(CTX, now);
    if (FRAME % 2 === 0) { drawWave(now); drawRadar(now); }

    /* 🌿 호흡 배지 — 지금 들이쉬는 중인지 내쉬는 중인지 */
    if (now - BR_AT > 240) {
      BR_AT = now;
      var ph = breathPhase(now).inhale ? '들이쉬는 중' : '내쉬는 중';
      if (ph !== BR_PHASE) {
        BR_PHASE = ph;
        var bb = q('#srBreathBpm');
        if (bb) bb.textContent = '15 BPM · ' + ph;
      }
    }
    if (now - CLOCK_AT > 1000) {
      CLOCK_AT = now;
      var c = q('#srClock');
      if (c) {
        var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; };
        c.textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
      }
    }
    /* 가동 사이클 — 2.6초마다 다음 단계로 */
    if (now - RIGHT_AT > 2600) {
      RIGHT_AT = now;
      CYCLE++;
      updateNow();
    }
    if (now - DATA_AT > 4000) sync();
    if (TICKS.length > 1 && now - TICK_AT > 6000) {
      TICK_AT = now;
      TICK_I = (TICK_I + 1) % TICKS.length;
      var el = q('#srTicker');
      if (el) el.textContent = TICKS[TICK_I].m;
    } else if (!TICK_AT) TICK_AT = now;
  }

  function resume() {
    if (!HOST) return;
    resize();
    sync();
    /* 🎵 상황실을 여는 클릭(사용자 제스처) 직후 — BGM 자동 재생 시도 (라디오가 나오 중이면 양보) */
    if (BGM && BGM_WANT && !BGM_ON && !radioOn()) playBgm();
    if (RUN) return;
    RUN = true;
    LAST = clock();
    RAF = requestAnimationFrame(loop);
  }
  function pause() {
    RUN = false;
    if (RAF) cancelAnimationFrame(RAF);
    RAF = 0;
    if (VID && VID.pause) { try { VID.pause(); } catch (e) {} }
    if (BGM) stopBgm();   /* 상황실을 닫으면 BGM 도 멈춥니다 */
  }

  window.SAGE_ROOM = {
    version: 'v2.1',
    mount: mount, sync: sync, resume: resume, pause: pause, resize: resize,
    setTab: setTab, rush: rush, sealFx: sealFx, attack: attack, versionFx: versionFx,
    integrityFx: integrityFx, burst: burst, poke: poke, tick: tick,
    updateFullLabel: updateFullLabel,
    /* 🎵 사운드 제어 — 음성·버튼 어느 쪽에서든 같은 함수 */
    toggleSound: toggleSound,
    sound: function (on) {
      if (on === false) { BGM_WANT = false; bgmSave('sage.bgm', 'off'); stopBgm(); }
      else playBgm();
      return BGM_ON;
    },
    setVolume: function (pct) { setBgmVolume((pct > 1 ? pct / 100 : pct), true); return BGM_VOL_DEF; },
    breath: function () { var b = breathPhase(clock()); return { bpm: 15, periodMs: BREATH_MS, e: +b.e.toFixed(3), inhale: b.inhale }; },
    info: function () {
      return {
        mounted: !!HOST, running: RUN, w: W, h: H, frames: FRAME, tab: TAB.id,
        video: VID ? { src: VID.getAttribute('src'), playing: !!(VID.currentTime > 0 && !VID.paused), error: VID.error ? VID.error.code : 0 } : null,
        nodes: NODES.map(function (n) { return { id: n.id, n: n.n, syn: n.syn, x: Math.round(n.ax), y: Math.round(n.ay) }; }),
        packets: PKTS.length, attacks: ATK.length, demo: !!BUSY.demo,
        sound: BGM ? {
          on: BGM_ON, want: BGM_WANT, paused: !!(BGM.paused), vol: +BGM.volume.toFixed(2), volPref: +BGM_VOL_DEF.toFixed(2),
          t: +(BGM.currentTime || 0).toFixed(2), dur: +(BGM.duration || 0).toFixed(1),
          src: BGM.getAttribute('src'), err: BGM.error ? BGM.error.code : 0
        } : null,
        breath: (function () { var b = breathPhase(clock()); return { bpm: 15, periodMs: BREATH_MS, e: +b.e.toFixed(3), inhale: b.inhale }; })(),
        pipeLit: PIPE.lit.slice(), core: { x: Math.round(CORE.x), y: Math.round(CORE.y), r: Math.round(CORE.r) },
        ver: DATA && DATA.ver ? DATA.ver.ver : null, xp: DATA && DATA.ver ? DATA.ver.xp : null,
        live: DATA && DATA.live ? DATA.live : null,
        total: DATA && DATA.stats ? DATA.stats.total.n : null,
        feed: (DATA && DATA.records ? DATA.records.length : 0)
      };
    }
  };
})();
