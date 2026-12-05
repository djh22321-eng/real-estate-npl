#!/usr/bin/env python3
"""라이브(llano.co.kr) 검수 — 경매 리포트 + 주소 종합 리포트를 실제로 인쇄해 PDF/PNG로 저장

    python3 _qa_live_pdf.py
"""
from __future__ import annotations

import os
import sys
import urllib.parse

import pymupdf
from playwright.sync_api import sync_playwright

LIVE = "https://llano.co.kr/"
OUT = "/workspace/downloads"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
ADDR = "인천광역시 부평구 장제로52번길 9"


def render_pages(pdf_path: str) -> None:
    doc = pymupdf.open(pdf_path)
    png_dir = os.path.splitext(pdf_path)[0] + "_pages"
    os.makedirs(png_dir, exist_ok=True)
    print(f"{pdf_path} · {doc.page_count} pages")
    for i, page in enumerate(doc, 1):
        out = os.path.join(png_dir, f"p{i}.png")
        page.get_pixmap(dpi=120).save(out)
        print("   ", out)
    doc.close()


def main() -> None:
    errors: list[str] = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        pg = br.new_page(viewport={"width": 1440, "height": 1000})
        pg.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        pg.goto(LIVE, wait_until="load")
        pg.wait_for_timeout(3000)

        # 1) 경매 리포트 2026타경502888
        pg.evaluate("() => window.RE24.openReport('samsung902')")
        pg.wait_for_timeout(1200)
        pg.evaluate("() => document.body.classList.add('print-report')")
        pg.emulate_media(media="print")
        pg.wait_for_timeout(400)
        auction = os.path.join(OUT, "llano_검수_20261205_리서치리포트_수정본.pdf")
        pg.pdf(path=auction, print_background=True, prefer_css_page_size=True,
               margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        pg.evaluate("() => document.body.classList.remove('print-report')")
        pg.emulate_media(media="screen")

        # 2) 주소 조회 종합 리포트 (실제 워커 API)
        pg.evaluate("() => window.scrollTo(0,0)")
        api = "https://llano-api.djh22321.workers.dev/lookup?addr=" + urllib.parse.quote(ADDR) + "&months=6"
        j = pg.evaluate("async (u) => { const r = await fetch(u); return await r.json(); }", api)
        print("lookup ok:", bool(j and j.get("ok")), "aiAppraisal:", (j or {}).get("aiAppraisal", {}).get("total"))
        pg.evaluate("""(j) => {
          document.body.className = '';
          document.body.innerHTML = '<div id="llano-rpt-print"></div>';
          window.LLANO_RPT.mount(document.querySelector('#llano-rpt-print'), j, {});
          document.documentElement.classList.add('lr-printmode');
        }""", j)
        pg.emulate_media(media="print")
        pg.wait_for_timeout(500)
        addr_pdf = os.path.join(OUT, "llano_검수_20261205_종합리포트_수정본.pdf")
        pg.pdf(path=addr_pdf, print_background=True, prefer_css_page_size=True,
               margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        br.close()

    render_pages(auction)
    render_pages(addr_pdf)
    if errors:
        print("!! 콘솔 오류:", errors[:8])


if __name__ == "__main__":
    main()
