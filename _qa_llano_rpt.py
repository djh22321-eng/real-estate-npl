#!/usr/bin/env python3
"""LLANO 종합 리포트(AI 감정가·실거래·주변 시세·건축물대장·공시지가) A4 인쇄 검수

    python3 _qa_llano_rpt.py <out_pdf> "<주소>"
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import urllib.parse

import pymupdf
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8913
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"


def main() -> None:
    out_pdf = sys.argv[1]
    addr = sys.argv[2] if len(sys.argv) > 2 else "인천광역시 부평구 장제로52번길 9"
    os.makedirs(os.path.dirname(out_pdf) or ".", exist_ok=True)
    png_dir = os.path.splitext(out_pdf)[0] + "_pages"
    os.makedirs(png_dir, exist_ok=True)
    api = "https://llano-api.djh22321.workers.dev/lookup?addr=" + urllib.parse.quote(addr) + "&months=6"

    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            pg = br.new_page(viewport={"width": 1200, "height": 1000})
            pg.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
            pg.wait_for_timeout(2000)
            j = pg.evaluate("""async (u) => { const r = await fetch(u); return await r.json(); }""", api)
            if not j or not j.get("ok"):
                print("!! lookup 실패", json.dumps(j, ensure_ascii=False)[:300])
                return
            pg.evaluate("""(j) => {
              document.body.className = '';
              document.body.innerHTML = '<div id="qatest" style="max-width:860px;margin:16px auto"></div>';
              window.LLANO_RPT.mount(document.querySelector('#qatest'), j, { dambo: true });
            }""", j)
            pg.wait_for_timeout(700)
            # 화면 모습도 한 장
            pg.screenshot(path=os.path.splitext(out_pdf)[0] + "_screen.png", full_page=True)
            # 인쇄 모드(doPrint와 같은 구조)
            pg.evaluate("""() => {
              const root = document.createElement('div');
              root.id = 'llano-rpt-print';
              root.innerHTML = document.querySelector('#qatest').innerHTML;
              document.body.appendChild(root);
              document.documentElement.classList.add('lr-printmode');
            }""")
            pg.emulate_media(media="print")
            pg.wait_for_timeout(400)
            pg.pdf(path=out_pdf, format="A4", print_background=True,
                   margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            br.close()
    finally:
        srv.terminate()

    doc = pymupdf.open(out_pdf)
    print(f"PDF {out_pdf} · {doc.page_count} pages")
    for i, page in enumerate(doc, 1):
        pix = page.get_pixmap(dpi=120)
        path = os.path.join(png_dir, f"p{i}.png")
        pix.save(path)
        print("  page", i, "->", path)
    if errors:
        print("!! errors:", errors[:8])


if __name__ == "__main__":
    main()
