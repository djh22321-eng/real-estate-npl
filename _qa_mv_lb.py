import os, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright
BASE='/workspace/work/llano-repo'
PORT=8842
Handler=functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE)
class Q(socketserver.TCPServer): allow_reuse_address=True
httpd=Q(('127.0.0.1',PORT),Handler); threading.Thread(target=httpd.serve_forever,daemon=True).start()
EXE='/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
ARGS=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote']
ENV=dict(os.environ)
for p0 in ('/workspace/_chromedeps/root/usr/lib/x86_64-linux-gnu','/workspace/.local/chromedeps/root/usr/lib/x86_64-linux-gnu'):
    if os.path.isdir(p0):
        ENV['LD_LIBRARY_PATH']=p0+((':'+ENV['LD_LIBRARY_PATH']) if ENV.get('LD_LIBRARY_PATH') else ''); break
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=EXE,args=ARGS,env=ENV)
    ctx=b.new_context(viewport={'width':1440,'height':900})
    pg=ctx.new_page()
    errs=[]
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto('http://127.0.0.1:%d/ceo/index.html'%PORT, wait_until='domcontentloaded')
    pg.wait_for_timeout(2000)
    pg.evaluate("var l=document.getElementById('lock'); if(l) l.style.display='none'; var sh=document.getElementById('shell'); if(sh) sh.hidden=false;")
    pg.wait_for_timeout(500)
    pg.locator('[data-tab="vault"]:visible').first.click()
    pg.wait_for_timeout(1200)
    pg.click('#mvOpen'); pg.wait_for_timeout(1200)
    # 설계도 주제
    pg.click('[data-mvgrp="plan"]'); pg.wait_for_timeout(800)
    pg.click('[data-mvimg]'); pg.wait_for_timeout(900)
    a=pg.evaluate("() => ({name:document.getElementById('mvLbName').textContent, cap:document.getElementById('mvLbCap').textContent, src:document.getElementById('mvLbImg').getAttribute('src'), nw:document.getElementById('mvLbImg').naturalWidth})")
    print('plan first ->', json.dumps(a, ensure_ascii=False))
    pg.click('#mvLbNext'); pg.wait_for_timeout(700)
    b2=pg.evaluate("() => ({name:document.getElementById('mvLbName').textContent, src:document.getElementById('mvLbImg').getAttribute('src')})")
    print('next ->', json.dumps(b2, ensure_ascii=False))
    pg.click('#mvLbNext'); pg.wait_for_timeout(700)
    c=pg.evaluate("() => ({name:document.getElementById('mvLbName').textContent})")
    print('next again (wrap) ->', json.dumps(c, ensure_ascii=False))
    pg.click('#mvLbClose'); pg.wait_for_timeout(300)
    # 지사 주제 첫 이미지
    pg.click('[data-mvgrp="all"]'); pg.wait_for_timeout(600)
    pg.click('[data-mvgrp="branch"]'); pg.wait_for_timeout(700)
    pg.click('[data-mvimg]'); pg.wait_for_timeout(800)
    d=pg.evaluate("() => ({name:document.getElementById('mvLbName').textContent, nw:document.getElementById('mvLbImg').naturalWidth})")
    print('branch first ->', json.dumps(d, ensure_ascii=False))
    pg.screenshot(path='/workspace/work/_qa1214_mv/lb_branch.png')
    print('errors', errs)
    b.close()
httpd.shutdown()
