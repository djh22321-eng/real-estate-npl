#!/usr/bin/env python3
"""여러 주소를 메인 박스에서 조회 — 오류·중복·전세 멈춤·모순 카운트만 확인."""
import os, sys, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ROOT="/workspace/work/llano-repo"; CHROME="/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT="/workspace/work/_1209"; os.makedirs(OUT, exist_ok=True)
ADDRS = sys.argv[1:] or ["경기 남양주시 다산동 1234", "서울 강남구 역삼동 825"]
PORT=8815
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
h=functools.partial(Q, directory=ROOT)
s=socketserver.TCPServer(("127.0.0.1",PORT),h); s.allow_reuse_address=True
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox"])
    for i,a in enumerate(ADDRS):
        pg=br.new_page(viewport={"width":1440,"height":1100})
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console:"+m.text) if m.type=="error" else None)
        pg.goto(f"http://127.0.0.1:{PORT}/index.html?member=1", wait_until="load"); pg.wait_for_timeout(2200)
        pg.fill("#heroAddr", a); pg.press("#heroAddr","Enter")
        pg.wait_for_timeout(16000)
        r=pg.evaluate("""() => {
          const r=document.getElementById('heroRpt'); const t=r?r.innerText:'';
          const docs=document.querySelectorAll('.rp-doc[data-lr-card]').length;
          return {len:t.length, docs,
            kind:(document.querySelector('#heroRpt .rp-doc')||{getAttribute:()=>null}).getAttribute('data-lr-kind'),
            dup:(t.match(/PROPERTY RESEARCH REPORT/gi)||[]).length,
            status:(t.match(/진행 현황/g)||[]).length, buy:(t.match(/매수 관점/g)||[]).length, sell:(t.match(/매도 관점/g)||[]).length,
            jeonse:(t.match(/조회 중…/g)||[]).length, jeonseNo:(t.match(/최근 6개월 전세 신고 없음/g)||[]).length,
            ratio:(t.match(/전세가율/g)||[]).length,
            nonresi:(t.match(/시세를 계산하지 않았습니다/g)||[]).length,
            err:(r&&r.querySelector('.hr-err')?r.querySelector('.hr-err').innerText.slice(0,120):''),
            head:t.slice(0,180)};
        }""")
        print("==",a, json.dumps(r, ensure_ascii=False))
        if errs: print("  ERR:", errs[:4])
        pg.screenshot(path=f"{OUT}/multi_{i}.png")
        pg.close()
    br.close()
s.shutdown()
