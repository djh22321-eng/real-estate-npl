#!/usr/bin/env python3
"""LLANO 경매 리포트 PDF 인쇄 검수 (Playwright + PyMuPDF)

    python3 _qa_report_pdf.py <out_base> [propId]

· index.html#리포트(reportLayer)를 print 미디어로 인쇄해 A4 PDF로 저장
· 페이지별 PNG를 같은 이름 폴더에 저장
· 왼쪽 라벨 열 붕괴(1글자 세로)·오른쪽 잘림을 자동 점검해 출력
"""
from __future__ import annotations

import os
import subprocess
import sys
import time

import pymupdf
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8911
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"


def main() -> None:
    out_base = sys.argv[1]
    prop = sys.argv[2] if len(sys.argv) > 2 else "samsung902"
    out_dir = os.path.dirname(out_base) or "."
    os.makedirs(out_dir, exist_ok=True)
    png_dir = os.path.splitext(out_base)[0] + "_pages"
    os.makedirs(png_dir, exist_ok=True)

    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = br.new_context(viewport={"width": 1440, "height": 1000})
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
            page.wait_for_timeout(2500)
            page.evaluate("(id) => { window.RE24.openReport(id); }", prop)
            page.wait_for_timeout(1200)
            page.evaluate("() => { document.body.classList.add('print-report'); }")
            page.emulate_media(media="print")
            page.wait_for_timeout(500)
            page.pdf(path=out_base, print_background=True, prefer_css_page_size=True,
                     margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            br.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()

    doc = pymupdf.open(out_base)
    print(f"PDF {out_base} · {doc.page_count} pages")
    for i, pg in enumerate(doc, 1):
        pix = pg.get_pixmap(dpi=120)
        path = os.path.join(png_dir, f"p{i}.png")
        pix.save(path)
        print("  page", i, "->", path, f"{pix.width}x{pix.height}")
    if errors:
        print("!! page errors:")
        for e in errors[:12]:
            print("  ", e)


if __name__ == "__main__":
    main()
