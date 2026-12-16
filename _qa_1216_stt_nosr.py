import os, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB="/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.ThreadingTCPServer.allow_reuse_address=True
h=functools.partial(Q, directory='/workspace/work/llano-repo')
s=socketserver.ThreadingTCPServer(("127.0.0.1",0),h); port=s.server_address[1]
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=CHROME, env={**os.environ,'LD_LIBRARY_PATH':LIB}, args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx=br.new_context(viewport={"width":390,"height":844}, service_workers="block")
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.add_init_script("try{ delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition=undefined; window.webkitSpeechRecognition=undefined; }catch(e){}")
    pg.goto(f"http://127.0.0.1:{port}/ai/index.html", wait_until="load"); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelectorAll('.sheet').forEach(function(s){s.hidden=true})")
    pg.click("#btnMic"); pg.wait_for_timeout(600)
    t=pg.inner_text("#toast") if pg.locator("#toast").count() else ""
    print("toast:", t)
    print("pageerrors:", errs)
    br.close()
