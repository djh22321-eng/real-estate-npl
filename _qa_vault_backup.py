#!/usr/bin/env python3
"""📁 자료함 — 비공개 백업 항목이 맨 앞에 뜨고, 프로그램·셋업 섹터에 들어가는지 검수"""
import json, os, functools, http.server, socketserver, threading
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT = "/workspace/downloads"
PORT = 8911
BASE = f"http://127.0.0.1:{PORT}/ceo/index.html?qa=vault"

DOCS = [
    {"id": "sector-llano", "title": "라노 부동산 — 섹터 설계", "summary": "기존 자료", "badge": "설계",
     "tone": "mint", "date": "2026-12-10", "tags": ["설계"], "html": "<p>기존</p>"},
    {"id": "promo-llano", "title": "라노 홍보 원고", "summary": "기존 홍보", "badge": "홍보",
     "tone": "mint", "date": "2026-12-10", "tags": ["홍보"], "html": "<p>기존</p>"},
]


def stub(page):
    def j(route, obj):
        route.fulfill(status=200, content_type="application/json", body=json.dumps(obj, ensure_ascii=False))
    page.route("**/shop/admin/login", lambda r: j(r, {"ok": True}))
    page.route("**/ceo/vault", lambda r: j(r, {"ok": True, "docs": [], "vault": {"key": "", "docs": DOCS}}))
    page.route("**/ceo/settings", lambda r: j(r, {"ok": True, "settings": {}}))
    page.route("**/admin/leads", lambda r: j(r, {"ok": True, "leads": []}))
    page.route("**/saju/admin/orders", lambda r: j(r, {"ok": True, "orders": [], "stats": {}, "today": 0}))
    page.route("**/shop/admin/products", lambda r: j(r, {"ok": True, "products": []}))
    page.route("**/shop/admin/orders", lambda r: j(r, {"ok": True, "orders": [], "stats": {}}))
    page.route("**/health", lambda r: j(r, {"ok": True}))
    page.route("**/coupon/list*", lambda r: j(r, {"ok": True, "items": [], "totals": {}}))
    page.route("**/madangs/list*", lambda r: j(r, {"mode": "list", "total": 0, "items": []}))
    page.route("**/ai/realtime-session", lambda r: j(r, {"ok": False}))
    page.route("**/ceo/session", lambda r: j(r, {"ok": True, "token": "", "until": ""}))
    for host in ("https://llano.co.kr/?*", "https://myeongunsaju.com/?*", "https://llanomarket.com/?*"):
        page.route(host, lambda r: r.fulfill(status=200, body=""))


def main():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    info = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--enable-unsafe-swiftshader"])
        pg = br.new_context(viewport={"width": 1440, "height": 950}).new_page()
        errs = []
        pg.on("console", lambda m: errs.append(m.text[:200]) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errs.append("pageerror " + str(e)[:200]))
        pg.add_init_script("try{sessionStorage.setItem('ceo.pin.v1','2026');}catch(e){}")
        stub(pg)
        pg.goto(BASE, wait_until="load", timeout=90000)
        pg.wait_for_timeout(2800)
        pg.click('nav.tabs button[data-tab="vault"]')
        pg.wait_for_timeout(1500)
        info["first"] = pg.evaluate("""() => {
          const c = document.querySelector('.vdoc');
          return c ? { title: c.querySelector('.vh').textContent, badge: c.querySelector('.vbadge').textContent,
                       sec: document.querySelector('.vsecc.on') ? document.querySelector('.vsecc.on').textContent.trim() : null,
                       total: document.querySelectorAll('.vdoc').length } : null;
        }""")
        # 프로그램·셋업 섹터 필터
        pg.evaluate("""() => { const b=[...document.querySelectorAll('.vsecc')].find(x=>/프로그램/.test(x.textContent)); if (b) b.click(); }""")
        pg.wait_for_timeout(700)
        info["prog"] = pg.evaluate("() => [...document.querySelectorAll('.vdoc .vh')].map(x => x.textContent)")
        # 상세 열기
        pg.evaluate("""() => { const b=[...document.querySelectorAll('[data-vdoc="backup-private"]')][0]; if (b) b.click(); }""")
        pg.wait_for_timeout(900)
        info["detail"] = pg.evaluate("""() => {
          const m = document.getElementById('vModal');
          if (!m || m.hidden) return null;
          const b = document.getElementById('vMBody');
          return { title: document.getElementById('vMTitle').textContent,
                   h4: [...b.querySelectorAll('h4')].map(x => x.textContent),
                   tables: b.querySelectorAll('table').length,
                   links: [...b.querySelectorAll('a.vb')].map(a => a.href),
                   copyBtn: [...b.querySelectorAll('.vb')].filter(x => /복사|클립|복사/.test(x.textContent)).length };
        }""")
        pg.screenshot(path=os.path.join(OUT, "20261213_자료함_비공개백업.png"))
        info["errors"] = errs[:5]
        br.close()
    print(json.dumps(info, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
