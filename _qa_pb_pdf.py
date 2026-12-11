#!/usr/bin/env python3
"""낙찰 후 실질 추가 부담금 — A4 인쇄(PDF) 검수
   python3 _qa_pb_pdf.py <out_pdf> "<addr>"
"""
from __future__ import annotations

import os
import subprocess
import sys
import time
import urllib.parse

import pymupdf
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8933
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"


def main() -> None:
    out = sys.argv[1]
    addr = sys.argv[2] if len(sys.argv) > 2 else "인천 계양구 서운동 230 116동 405호"
    api = "https://llano-api.djh22321.workers.dev/lookup?addr=" + urllib.parse.quote(addr) + "&months=6"
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errs = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            pg = br.new_page(viewport={"width": 1200, "height": 1000})
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto("http://127.0.0.1:%d/index.html" % PORT, wait_until="load")
            pg.wait_for_timeout(1800)
            j = pg.evaluate("""async (u) => { const r = await fetch(u); return await r.json(); }""", api)
            pg.evaluate("""(j) => {
              document.body.innerHTML = '<div id="pbsrc"></div>';
              window.LLANO_RPT.mount(document.querySelector('#pbsrc'), j, { noPrint: true });
              const root = document.createElement('div');
              root.id = 'llano-rpt-print';
              root.innerHTML = document.querySelector('#pbsrc').innerHTML;
              document.body.appendChild(root);
              document.documentElement.classList.add('rp-printmode');
            }""", j)
            pg.emulate_media(media="print")
            pg.wait_for_timeout(900)
            pg.pdf(path=out, format="A4", print_background=True,
                   margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            br.close()
    finally:
        srv.terminate()

    doc = pymupdf.open(out)
    print("PDF", out, doc.page_count, "pages")
    hit = []
    for i, page in enumerate(doc, 1):
        txt = page.get_text()
        if "낙찰 후 실질 추가 부담금" in txt or "말소기준권리" in txt:
            hit.append(i)
    print("낙찰 후 실질 추가 부담금 appears on pages:", hit)
    os.makedirs("/workspace/downloads/_qa_pb_pages", exist_ok=True)
    for i in hit:
        pix = doc[i - 1].get_pixmap(dpi=110)
        pix.save("/workspace/downloads/_qa_pb_pages/p%d.png" % i)
    if errs:
        print("!! errors:", errs[:5])


if __name__ == "__main__":
    main()
