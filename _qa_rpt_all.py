#!/usr/bin/env python3
"""LLANO 리서치 리포트 로컬 검수 — 유형별로 PDF·PNG를 만들고 표 넘침/깨짐을 점검합니다.

    python3 _qa_rpt_all.py [out_dir]

· _qa_rpt/lk_*.json (실제 워커 /lookup 응답) 을 그대로 리포트에 넣습니다.
· 화면 스크린샷(전체) + 인쇄 PDF + 페이지 PNG를 저장합니다.
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys
import time

import pymupdf
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8923
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/work/_qa_rpt/out"

CASES = [
    ("resi", "lk_서울_송파구_잠실동_22.json", {}),
    ("resi_unit", "lk_서울_강남구_대치동_316.json", {}),
    ("nrg", "lk_서울_강남구_역삼동_825.json", {}),
    ("land", "lk_인천_부평구_부평동_505-4.json", {}),
    ("land2", "lk_경기_남양주시_다산동_1234.json", {}),
    ("auction", "lk_서울_강남구_역삼동_825-24.json", {"kind": "auction"}),
]


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
            for name, fname, opt in CASES:
                path = os.path.join(BASE, "_qa_rpt", fname)
                if not os.path.exists(path):
                    print("skip (없음)", path)
                    continue
                j = json.load(open(path, encoding="utf-8"))
                pg = br.new_page(viewport={"width": 1000, "height": 1200})
                pg.on("console", lambda m: errors.append(f"[{name} console:{m.type}] {m.text}") if m.type == "error" else None)
                pg.on("pageerror", lambda e: errors.append(f"[{name} pageerror] {e}"))
                pg.goto(f"http://127.0.0.1:{PORT}/_qa_rpt_page.html", wait_until="load")
                pg.evaluate("(a) => window.mountRpt(a.j, a.opt)", {"j": j, "opt": opt})
                pg.wait_for_timeout(2500)
                shot = os.path.join(OUT, f"{name}_screen.png")
                pg.locator("#rpt").screenshot(path=shot)
                info = pg.evaluate("""() => {
                  const c = document.querySelector('.lr-card');
                  const bad = [];
                  document.querySelectorAll('.lr-card table').forEach((t,i) => {
                    if (t.scrollWidth > t.clientWidth + 1) bad.push('table'+i+' overflow '+t.scrollWidth+'>'+t.clientWidth);
                    t.querySelectorAll('th,td').forEach(td => {
                      if (td.scrollWidth > td.clientWidth + 1) bad.push('cell "'+td.innerText.slice(0,20)+'" '+td.scrollWidth+'>'+td.clientWidth);
                      const r = td.getBoundingClientRect();
                      if (r.width > 0 && r.height / r.width > 6) bad.push('tall cell "'+td.innerText.slice(0,10)+'" h/w='+Math.round(r.height/r.width));
                    });
                  });
                  return {kind: c && c.getAttribute('data-lr-kind'), h: c && c.scrollHeight, bad: bad.slice(0,12)};
                }""")
                print(f"== {name} kind={info['kind']} height={info['h']}px 문제={len(info['bad'])}")
                for b in info["bad"]:
                    print("   ", b)
                # 인쇄 미리보기 PDF
                pg.evaluate("""() => document.documentElement.classList.add('lr-printmode')""")
                pg.evaluate("""(a) => {
                  let root = document.getElementById('llano-rpt-print');
                  if (!root) { root = document.createElement('div'); root.id = 'llano-rpt-print'; document.body.appendChild(root); }
                  const j = a.j, o = {noPrint: true};
                  if (a.opt && a.opt.kind) o.kind = a.opt.kind;
                  root.innerHTML = window.LLANO_RPT.html(j, o);
                }""", {"j": j, "opt": opt})
                pg.emulate_media(media="print")
                pg.wait_for_timeout(500)
                pdf = os.path.join(OUT, f"{name}.pdf")
                pg.pdf(path=pdf, print_background=True, prefer_css_page_size=True,
                       margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
                pg.emulate_media(media="screen")
                pg.evaluate("() => document.documentElement.classList.remove('lr-printmode')")
                doc = pymupdf.open(pdf)
                print(f"   PDF {doc.page_count} pages")
                png_dir = os.path.join(OUT, name + "_pages")
                os.makedirs(png_dir, exist_ok=True)
                for i, page in enumerate(doc, 1):
                    page.get_pixmap(dpi=110).save(os.path.join(png_dir, f"p{i}.png"))
                doc.close()
                pg.close()
            br.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()
    if errors:
        print("!! 오류:")
        for e in errors[:20]:
            print("  ", e)


if __name__ == "__main__":
    main()
