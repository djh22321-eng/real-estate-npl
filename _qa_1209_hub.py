#!/usr/bin/env python3
import os, sys, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT="/workspace/work/llano-repo"; CHROME="/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT="/workspace/work/_1209"; os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve(port):
    h=functools.partial(Q, directory=ROOT)
    s=socketserver.TCPServer(("127.0.0.1",port),h); s.allow_reuse_address=True
    threading.Thread(target=s.serve_forever,daemon=True).start(); return s
srv=serve(8814)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox"])
    pg=br.new_page(viewport={"width":1440,"height":1100})
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:"+m.text) if m.type=="error" else None)
    pg.goto("http://127.0.0.1:8814/index.html?member=1", wait_until="load"); pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/hub_top2.png")
    # 탭 상자 검색 → 메인 리포트
    pg.evaluate("() => { document.getElementById('hubQ').value='인천 연수구 선학동 340'; document.getElementById('hubGo').click(); }")
    pg.wait_for_timeout(17000)
    st=pg.evaluate("""() => {
      const r=document.getElementById('heroRpt');
      return {heroLen: r?r.innerText.length:0, hidden: r?r.hidden:null,
              scrolled: window.scrollY,
              addr: (document.getElementById('heroAddr')||{}).value,
              docs: document.querySelectorAll('.rp-doc[data-lr-card]').length,
              diagVisible: (()=>{const d=document.querySelector('[data-bp=s2]'); return d?getComputedStyle(d).display:null})()};
    }""")
    print(json.dumps(st,ensure_ascii=False))
    pg.screenshot(path=f"{OUT}/hub_after_tab.png")
    # 사건번호 탭 확인
    pg.evaluate("() => document.querySelector('.ao-stab[data-aotab=case]').click()")
    pg.wait_for_timeout(300)
    print("case pane visible:", pg.evaluate("() => getComputedStyle(document.querySelector('[data-aopane=case]')).display"))
    print("ERRORS:", errs[:6])
    br.close()
srv.shutdown()
