#!/usr/bin/env python3
"""로컬 index.html 검수 — 메인 박스 → 상세 리포트 인라인 렌더 확인."""
import os, sys, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT = "/workspace/work/_1209"
os.makedirs(OUT, exist_ok=True)

ADDR = sys.argv[1] if len(sys.argv) > 1 else "서울 강남구 대치동 316"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8811
TAG = sys.argv[3] if len(sys.argv) > 3 else "local"

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    handler = functools.partial(Q, directory=ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    httpd.allow_reuse_address = True
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd

httpd = serve()
errs, reqs = [], []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    pg = br.new_page(viewport={"width": 1440, "height": 1100})
    pg.on("console", lambda m: errs.append(f"console:{m.type} {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(f"pageerror {e}"))
    pg.on("requestfailed", lambda r: reqs.append(f"{r.url[:110]} {r.failure}"))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html?member=1", wait_until="load", timeout=60000)
    pg.wait_for_timeout(3000)
    # 메인 화면 상태
    top = pg.evaluate("""() => ({
      hero: !!document.getElementById('heroRights'),
      addr: (document.getElementById('heroAddr')||{}).placeholder,
      tabs: Array.from(document.querySelectorAll('.ao-stab')).map(b=>b.dataset.aotab+':'+b.className),
      panes: Array.from(document.querySelectorAll('.ao-spane')).map(b=>b.dataset.aopane+':'+b.className),
      submitBtn: (document.getElementById('heroGo')||{}).innerText
    })""")
    print("TOP:", json.dumps(top, ensure_ascii=False))
    pg.screenshot(path=os.path.join(OUT, f"{TAG}_top.png"))

    # 엔터로 조회
    pg.fill("#heroAddr", ADDR)
    pg.press("#heroAddr", "Enter")
    pg.wait_for_timeout(16000)
    res = pg.evaluate("""() => {
      const rpt = document.getElementById('heroRpt');
      const f1 = document.getElementById('f1Out');
      const docs = Array.from(document.querySelectorAll('.rp-doc[data-lr-card]'));
      const t = rpt ? rpt.innerText : '';
      const cnt = (s) => (t.match(new RegExp(s, 'g'))||[]).length;
      return {
        hidden: rpt.hidden, len: t.length,
        docsAll: docs.length,
        docsInHero: docs.filter(d=>d.closest('#heroRpt')).length,
        docsElse: docs.filter(d=>!d.closest('#heroRpt')).map(d=> d.closest('#f1Out')?'f1Out':(d.closest('#ds-facts')?'ds-facts':(d.parentElement&&d.parentElement.id)||'other')),
        dupRpt: (t.match(/PROPERTY RESEARCH REPORT/gi)||[]).length,
        status: cnt('진행 현황'), buySell: cnt('매수 관점'), sell: cnt('매도 관점'),
        jeonse: cnt('조회 중…'), jeonseNo: cnt('최근 6개월 전세 신고 없음'), jeonseRatio: cnt('전세가율'),
        nonresi: cnt('시세를 계산하지 않았습니다'),
        watermark: (()=>{ const d=docs.find(x=>x.closest('#heroRpt')); if(!d) return null; const cs=getComputedStyle(d,'::after'); return {bg: (cs.backgroundImage||'').slice(0,40), op: cs.opacity, pos: cs.position}; })(),
        firstLines: t.slice(0, 260)
      };
    }""")
    print("RPT:", json.dumps(res, ensure_ascii=False, indent=1))
    pg.evaluate("() => document.getElementById('heroRpt').scrollIntoView({block:'start'})")
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(OUT, f"{TAG}_rpt_top.png"))
    pg.evaluate("() => window.scrollBy(0, 1000)")
    pg.wait_for_timeout(400)
    pg.screenshot(path=os.path.join(OUT, f"{TAG}_rpt_mid.png"))

    # 인쇄 PDF
    pg.evaluate("() => window.print = () => { window.__printed = 1; }")
    try:
        pg.evaluate("() => { const b=document.querySelector('#heroRpt [data-lr-print=\"1\"]'); if (b) b.click(); }")
        pg.wait_for_timeout(700)
        pg.emulate_media(media="print")
        pg.wait_for_timeout(300)
        pdf = os.path.join(OUT, f"{TAG}_report.pdf")
        pg.pdf(path=pdf, print_background=True, prefer_css_page_size=True,
               margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        pg.emulate_media(media="screen")
        print("PDF:", pdf, os.path.getsize(pdf))
        print("printed flag:", pg.evaluate("() => !!window.__printed"))
    except Exception as e:
        print("PDF FAIL", e)
    print("ERRORS:", errs[:8])
    print("REQFAIL:", reqs[:6])

    # 1단계(s2) 흐름 — 같은 리포트가 두 번 나오지 않는지, 비주거 배지 오류 확인
    pg.emulate_media(media="screen")
    pg.evaluate("(a) => { const el=document.getElementById('f1Addr'); el.value=a; document.getElementById('f1Run').click(); }", ADDR)
    pg.wait_for_timeout(18000)
    s2 = pg.evaluate("""() => {
      const f1=document.getElementById('f1Out');
      const ds=document.getElementById('ds-facts');
      const docs=Array.from(document.querySelectorAll('.rp-doc[data-lr-card]'));
      const badge=document.querySelector('#f1Out .f1-badge, .f1-badge');
      return {
        badge: badge?badge.innerText:null,
        docsAll: docs.length,
        f1Docs: docs.filter(d=>d.closest('#f1Out')).length,
        dsDocs: docs.filter(d=>d.closest('#ds-facts')).length,
        dsRptlink: !!(ds&&ds.querySelector('.ds-rptlink')),
        nonresiWarn: f1?(f1.innerText.match(/시세를 계산하지 않았습니다/g)||[]).length:-1,
        jeonse: f1?(f1.innerText.match(/조회 중…/g)||[]).length:-1
      };
    }""")
    print("S2:", json.dumps(s2, ensure_ascii=False))
    pg.evaluate("() => { const e=document.getElementById('f1Out'); if(e) e.scrollIntoView({block:'start'}); }")
    pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(OUT, f"{TAG}_s2.png"))

    # 모바일
    mob = br.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    mob.on("pageerror", lambda e: errs.append(f"mobile pageerror {e}"))
    mob.goto(f"http://127.0.0.1:{PORT}/index.html?member=1", wait_until="load", timeout=60000)
    mob.wait_for_timeout(2500)
    mob.screenshot(path=os.path.join(OUT, f"{TAG}_mobile_top.png"))
    mob.fill("#heroAddr", ADDR)
    mob.press("#heroAddr", "Enter")
    mob.wait_for_timeout(17000)
    mob.evaluate("() => document.getElementById('heroRpt').scrollIntoView({block:'start'})")
    mob.wait_for_timeout(500)
    mob.screenshot(path=os.path.join(OUT, f"{TAG}_mobile_rpt.png"))
    print("MOBILE ok")
    print("ERRORS-ALL:", errs[:10])
    br.close()
httpd.shutdown()
