#!/usr/bin/env python3
"""🏢 라노 그룹 조직도 · 3D 입체 로고 검수 (PC 1440×900 · 모바일 390×844)

확인 항목
· 3D 로고가 실제로 돌아가는지 (transform rotateY 값이 시간에 따라 변하는지)
· 명함 로고 모양(마스크)가 실제 SVG 로 적용됐는지 · 레이어 두께 개수
· 조직도 카드 7개 · 대표님 → 자연 → 부서 연결
· 부서 카드 클릭 → ① 임무 규칙 ② 업무 기록 ③ 기부 적립
· 나눔 원장 — 매출 0원이면 적립 0원, 샘플 매출을 넣으면 1%로 계산되는지
· 콘솔 오류 0 · 가로 넘침 0px
"""
import json, os, sys, functools, http.server, socketserver, threading
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT = "/workspace/downloads"
PORT = 8851
BASE = f"http://127.0.0.1:{PORT}/ceo/index.html?qa=org"


def stub(page):
    def j(route, obj):
        route.fulfill(status=200, content_type="application/json", body=json.dumps(obj, ensure_ascii=False))
    page.route("**/shop/admin/login", lambda r: j(r, {"ok": True}))
    page.route("**/ceo/vault", lambda r: j(r, {"ok": True, "docs": []}))
    page.route("**/ceo/settings", lambda r: j(r, {"ok": True, "settings": {}}))
    page.route("**/admin/leads", lambda r: j(r, {"ok": True, "leads": []}))
    page.route("**/saju/admin/orders", lambda r: j(r, {"ok": True, "orders": [],
                                                       "stats": {"total": 0, "wait": 0, "approved": 0, "rejected": 0, "done": 0},
                                                       "today": 0, "todayRevenue": 0}))
    page.route("**/shop/admin/products", lambda r: j(r, {"ok": True, "products": []}))
    page.route("**/shop/admin/orders", lambda r: j(r, {"ok": True, "orders": [],
                                                       "stats": {"all": 0, "wait": 0, "paid": 0, "ship": 0, "done": 0, "cancel": 0}}))
    page.route("**/health", lambda r: j(r, {"ok": True, "service": "llano-api"}))
    page.route("**/coupon/list*", lambda r: j(r, {"ok": True, "items": [], "totals": {}}))
    page.route("**/madangs/list*", lambda r: j(r, {"mode": "list", "total": 0, "items": []}))
    page.route("**/ai/realtime-session", lambda r: j(r, {"ok": False, "message": "검수용"}))
    page.route("**/ceo/session", lambda r: j(r, {"ok": True, "token": "", "until": ""}))
    for host in ("https://llano.co.kr/?*", "https://myeongunsaju.com/?*", "https://llanomarket.com/?*"):
        page.route(host, lambda r: r.fulfill(status=200, body=""))


def run(pg, tag, info):
    pg.add_init_script("try{sessionStorage.setItem('ceo.pin.v1','2026');}catch(e){}")
    errs = []
    pg.on("console", lambda m: errs.append("console:" + m.type + " " + m.text[:200]) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror " + str(e)[:240]))
    stub(pg)
    pg.goto(BASE, wait_until="load", timeout=90000)
    pg.wait_for_timeout(3200)

    d = {}
    d["shell"] = pg.evaluate("() => ({ authed: !document.getElementById('shell').hidden, org: !!document.getElementById('orgRoot'), cards: document.querySelectorAll('.og-dcard').length })")

    # 홈 무대 미니 3D 로고
    d["mini"] = pg.evaluate("""() => {
      const w = document.getElementById('ogHLogo');
      if (!w) return null;
      const o = w.querySelector('.ol3-obj');
      const r = w.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height),
               layers: w.querySelectorAll('.ol3-lyr').length,
               transform: o ? getComputedStyle(o).transform.slice(0, 40) : null,
               mask: o ? (getComputedStyle(o.querySelector('.ol3-face')).webkitMaskImage || '').slice(0, 90) : null };
    }""")

    # 조직도 탭 열기
    pg.click('nav.tabs button[data-tab="org"]')
    pg.wait_for_timeout(1400)

    d["panel"] = pg.evaluate("""() => {
      const p = document.getElementById('orgPanel');
      const r = p.getBoundingClientRect();
      return { shown: !p.hidden, w: Math.round(r.width),
               overflowX: document.documentElement.scrollWidth - window.innerWidth,
               cards: document.querySelectorAll('.og-dcard').length,
               names: [...document.querySelectorAll('.og-dcard .dn b')].map(x => x.textContent),
               leads: [...document.querySelectorAll('.og-dcard .dl .nm')].map(x => x.textContent),
               hasCeo: !!document.querySelector('.og-ceo'), hasJay: !!document.querySelector('.og-jayeon'),
               flow: !!document.querySelector('.og-flow'), ledgerRows: document.querySelectorAll('#ogLbody tr').length };
    }""")

    # 3D 로고 실제 회전
    rot = []
    for _ in range(4):
        rot.append(pg.evaluate("""() => { const o = document.querySelector('#ogLogoBig .ol3-obj');
          return o ? getComputedStyle(o).transform : null; }"""))
        pg.wait_for_timeout(520)
    d["rot"] = rot
    d["logo"] = pg.evaluate("""() => { const o = document.querySelector('#ogLogoBig .ol3-obj');
      const f = o ? o.querySelector('.ol3-face') : null;
      const r = o ? o.getBoundingClientRect() : null;
      return { layers: o ? o.querySelectorAll('.ol3-lyr').length : 0,
               w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
               mask: f ? ((getComputedStyle(f).webkitMaskImage || '') + '|' + (getComputedStyle(f).maskImage || '')).slice(0, 120) : null,
               bg: f ? getComputedStyle(f).backgroundImage.slice(0, 60) : null,
               rings: document.querySelectorAll('#ogLogoBig .ol3-ring').length }; }""")

    # 실제 매출 0원 상태의 원장
    d["ledger0"] = pg.evaluate("""() => ({ sum: document.getElementById('ogSumAcc').textContent,
      out: document.getElementById('ogSumOut').textContent,
      rows: [...document.querySelectorAll('#ogLbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()).slice(0, 5)) })""")

    pg.screenshot(path=os.path.join(OUT, f"20261213_조직도_{tag}.png"))
    if tag in ("pc","PC"):
        el = pg.query_selector('.og-hero')
        if el:
            el.screenshot(path=os.path.join(OUT, "20261213_3D로고_허브_PC.png"))
        try:
            pg.click('nav.tabs button[data-tab="home"]')
            pg.wait_for_timeout(1200)
            h = pg.query_selector('#d3hero')
            if h:
                pg.evaluate("document.getElementById('d3hero').scrollIntoView({block:'center'})")
                pg.wait_for_timeout(900)
                h.screenshot(path=os.path.join(OUT, "20261213_3D로고_홈무대_PC.png"))
            pg.click('nav.tabs button[data-tab="org"]')
            pg.wait_for_timeout(900)
        except Exception as e:
            d['heroShot'] = str(e)[:120]

    # 부서 카드 → 상세
    pg.click('.og-dcard[data-og="re"]')
    pg.wait_for_timeout(900)
    d["det"] = pg.evaluate("""() => { const b = document.querySelector('.og-det-card');
      if (!b) return null;
      return { title: b.querySelector('.og-det-hd .dt b').textContent,
               who: b.querySelector('.og-det-hd .who').textContent,
               cols: [...b.querySelectorAll('.og-col h5')].map(h => h.textContent.trim()),
               rules: [...b.querySelectorAll('.og-rule')].length,
               logs: [...b.querySelectorAll('.og-log li')].length,
               firstLog: (b.querySelector('.og-log li') || {}).textContent,
               money: [...b.querySelectorAll('.og-mrow')].map(x => x.textContent.trim()),
               pill: (b.querySelector('.og-pill') || {}).textContent }; }""")
    if tag in ("pc","PC"):
        el = pg.query_selector('#ogDet')
        if el:
            el.screenshot(path=os.path.join(OUT, "20261213_조직도_부서상세_PC.png"))

    # 투자·자산운용부 (7번째)
    pg.click('.og-dcard[data-og="invest"]')
    pg.wait_for_timeout(700)
    d["invest"] = pg.evaluate("""() => { const b = document.querySelector('.og-det-card');
      return { title: b.querySelector('.og-det-hd .dt b').textContent,
               who: b.querySelector('.og-det-hd .who').textContent,
               rules: [...b.querySelectorAll('.og-rule .t')].map(x => x.textContent.slice(0, 46)),
               empty: !!b.querySelector('.og-empty') }; }""")

    # 샘플 매출 주입 → 1% 적립 계산 확인 (저장되는 값 아님)
    d["ledgerSample"] = pg.evaluate("""() => {
      window.ORG.setRevenue({ totals: { monthBy: { llano: 19000, saju: 35000, shop: 12500 }, monthNet: 66500, todayApproved: 0 } });
      return { sum: document.getElementById('ogSumAcc').textContent,
               hero: document.getElementById('ogRevHero').textContent,
               rows: [...document.querySelectorAll('#ogLbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()).slice(0, 5)) };
    }""")
    # 원래대로 (0원)
    pg.evaluate("window.ORG.setRevenue({ totals: { monthBy: { llano: 0, saju: 0, shop: 0 }, monthNet: 0 } })")
    pg.wait_for_timeout(200)

    d["errors"] = errs
    info[tag] = d


def main():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    info = {}
    only = sys.argv[1] if len(sys.argv) > 1 else "both"
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
        if only in ("pc", "both"):
            ctx = br.new_context(viewport={"width": 1440, "height": 900})
            run(ctx.new_page(), "PC", info)
            ctx.close()
        if only in ("mob", "both"):
            ctx2 = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  user_agent="Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Mobile Safari/537.36",
                                  is_mobile=True, has_touch=True)
            run(ctx2.new_page(), "모바일", info)
            ctx2.close()
        br.close()

    print(json.dumps(info, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
