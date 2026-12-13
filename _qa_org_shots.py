#!/usr/bin/env python3
"""🏢 보고용 최종 스크린샷 — 3D 로고(정면 각도 고정) · 조직도 · 나눔 원장 (PC·모바일)"""
import json, os, functools, http.server, socketserver, threading
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT = "/workspace/downloads"
PORT = 8921
BASE = f"http://127.0.0.1:{PORT}/ceo/index.html?qa=shots"


def stub(page):
    def j(route, obj):
        route.fulfill(status=200, content_type="application/json", body=json.dumps(obj, ensure_ascii=False))
    page.route("**/shop/admin/login", lambda r: j(r, {"ok": True}))
    page.route("**/ceo/vault", lambda r: j(r, {"ok": True, "docs": [], "vault": {"key": "", "docs": []}}))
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


FREEZE = """(a) => { try { const s = window.ORG._spins[0]; s.drag = {x:0, deg:a}; s.deg = a;
  if (s.gl) s.gl.draw(a, s.tilt, performance.now()); } catch(e){} }"""


def run(pg, tag, info):
    pg.add_init_script("try{sessionStorage.setItem('ceo.pin.v1','2026');}catch(e){}")
    errs = []
    pg.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror " + str(e)[:160]))
    stub(pg)
    pg.goto(BASE, wait_until="load", timeout=90000)
    pg.wait_for_timeout(3000)

    # 홈 무대 위 미니 3D 로고 (정면 각도로 잠깐 고정)
    if tag == "PC":
        pg.evaluate("document.getElementById('d3hero').scrollIntoView({block:'center'})")
        pg.wait_for_timeout(600)
        pg.evaluate("() => { try { const s = window.ORG._spins[1]; s.drag={x:0,deg:24}; s.deg=24; if (s.gl) s.gl.draw(24, s.tilt, performance.now()); } catch(e){} }")
        pg.wait_for_timeout(500)
        pg.query_selector('#d3hero').screenshot(path=os.path.join(OUT, "20261213_3D로고_홈무대_PC.png"))
        pg.evaluate("() => { try { const s = window.ORG._spins[1]; s.drag = null; s.base = s.deg; s.t0 = performance.now(); s.hold = 0; } catch(e){} }")

    pg.click('nav.tabs button[data-tab="org"]')
    pg.wait_for_timeout(1600)
    pg.evaluate(FREEZE, 21)
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(OUT, f"20261213_라노그룹_조직도_{tag}.png"))

    el = pg.query_selector('.og-hero')
    if el:
        el.screenshot(path=os.path.join(OUT, f"20261213_3D로고_허브_{tag}.png"))

    # 조직도 카드 구역
    pg.evaluate("document.querySelector('.og-chart').scrollIntoView({block:'start'})")
    pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(OUT, f"20261213_라노그룹_부서_{tag}.png"))

    # 부서 상세 (부동산)
    pg.click('.og-dcard[data-og="re"]')
    pg.wait_for_timeout(900)
    el = pg.query_selector('#ogDet')
    if el:
        el.screenshot(path=os.path.join(OUT, f"20261213_부서상세_{tag}.png"))

    # 나눔 원장
    pg.evaluate("document.querySelector('.og-ledger').scrollIntoView({block:'center'})")
    pg.wait_for_timeout(700)
    el = pg.query_selector('.og-ledger-card')
    if el:
        el.screenshot(path=os.path.join(OUT, f"20261213_나눔원장_{tag}.png"))

    info[tag] = {"errors": errs[:4], "ok": True}
    # 회전 재개
    pg.evaluate("() => { try { const s = window.ORG._spins[0]; s.drag = null; s.base = s.deg; s.t0 = performance.now(); } catch(e){} }")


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
        ctx = br.new_context(viewport={"width": 1440, "height": 900})
        run(ctx.new_page(), "PC", info)
        ctx.close()
        ctx2 = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              user_agent="Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Mobile Safari/537.36",
                              is_mobile=True, has_touch=True)
        run(ctx2.new_page(), "모바일", info)
        ctx2.close()
        br.close()
    print(json.dumps(info, ensure_ascii=False))


if __name__ == "__main__":
    main()
