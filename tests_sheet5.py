"""로컬 검증 — 5종 양식(메인)·PDF 동일 NPL 1장 계산기(분석기)를 실제 Chromium으로 확인."""
from __future__ import annotations

import json
import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
SHOTS = "/workspace/.tmp/sheet"
os.makedirs(SHOTS, exist_ok=True)

SYSROOT = "/workspace/.tmp/sysroot/usr/lib/x86_64-linux-gnu"
if os.path.isdir(SYSROOT):
    os.environ["LD_LIBRARY_PATH"] = SYSROOT + ":" + os.environ.get("LD_LIBRARY_PATH", "")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def main():
    srv, port = serve()
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1400, "height": 1100})
        errors = []
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)

        # ── 메인: 5종 양식
        pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
        pg.fill("#dSheetAddr", "인천 부평구 부평동 123-4")
        pg.click('#dTypes [data-type="auction"]')
        pg.wait_for_timeout(400)
        out["auction_kpi"] = pg.inner_text(".ds-kpi .ds-kv") if pg.query_selector(".ds-kpi") else None
        pg.locator("#dSheetOut").scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(SHOTS, "main_auction.png"))

        for t in ["develop", "buy", "sell"]:
            pg.click(f'#dTypes [data-type="{t}"]')
            pg.wait_for_timeout(250)
            kpis = pg.query_selector_all(".ds-kpi .ds-kv")
            out[t] = [k.inner_text() for k in kpis]
            pg.screenshot(path=os.path.join(SHOTS, f"main_{t}.png"))

        # NPL 탭
        pg.click('#dTypes [data-type="npl"]')
        pg.wait_for_timeout(600)
        out["npl_present"] = bool(pg.query_selector(".nps-paper"))
        vals = pg.eval_on_selector_all("[data-out]", "els => els.map(e => [e.dataset.out, e.textContent])")
        out["npl_outs"] = dict(vals)
        pg.locator(".nps-paper").scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(SHOTS, "main_npl.png"))

        # ── 분석기: NPL 수익 → PDF 양식 탭
        pg2 = b.new_page(viewport={"width": 1500, "height": 1200})
        pg2.on("pageerror", lambda e: errors.append("analyzer pageerror: " + str(e)))
        pg2.on("console", lambda m: errors.append("analyzer console: " + m.text) if m.type == "error" else None)
        pg2.goto(f"http://127.0.0.1:{port}/analyzer.html", wait_until="networkidle")
        pg2.wait_for_timeout(600)
        pg2.click('button[data-view="npl"]')
        pg2.wait_for_timeout(500)
        pg2.click('#npl-tabs [data-ntab="sheet"]')
        pg2.wait_for_timeout(700)
        out["an_present"] = bool(pg2.query_selector("#npl-sheet-app .nps-paper"))
        out["an_outs"] = dict(pg2.eval_on_selector_all("#npl-sheet-app [data-out]",
                                                       "els => els.map(e => [e.dataset.out, e.textContent])"))
        pg2.locator("#npl-sheet-app .nps-paper").screenshot(path=os.path.join(SHOTS, "analyzer_npl_sheet.png"))
        pg2.screenshot(path=os.path.join(SHOTS, "analyzer_npl_full.png"))

        # 입력 수정 → 재계산 확인 (매입원가 10% 인상)
        pg2.fill('#npl-sheet-app input[data-k="purchaseCost"]', "5280000000")
        pg2.dispatch_event('#npl-sheet-app input[data-k="purchaseCost"]', "input")
        pg2.wait_for_timeout(300)
        out["after_edit"] = dict(pg2.eval_on_selector_all("#npl-sheet-app [data-out]",
                                                          "els => els.map(e => [e.dataset.out, e.textContent])"))
        pg2.locator("#npl-sheet-app .nps-paper").screenshot(path=os.path.join(SHOTS, "analyzer_npl_sheet_edit.png"))

        out["errors"] = errors
        b.close()
    srv.shutdown()
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
