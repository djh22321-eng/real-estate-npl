#!/usr/bin/env python3
"""낙찰 후 실질 추가 부담금 란 검수 (2026-12-11)
   python3 _qa_pb.py [base_url] [addr]
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import urllib.parse

from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
PORT = 8931
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
OUT = "/workspace/downloads"


def main() -> None:
    base = sys.argv[1] if len(sys.argv) > 1 else "local"
    addr = sys.argv[2] if len(sys.argv) > 2 else "인천 계양구 서운동 230 116동 405호"
    pref = sys.argv[3] if len(sys.argv) > 3 else "main"
    os.makedirs(OUT, exist_ok=True)
    api = "https://llano-api.djh22321.workers.dev/lookup?addr=" + urllib.parse.quote(addr) + "&months=6"

    srv = None
    root = "http://127.0.0.1:%d" % PORT
    if base == "local":
        srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                               cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.2)
        root = "http://127.0.0.1:%d" % PORT
    else:
        root = base.rstrip("/")

    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            pg = br.new_page(viewport={"width": 1440, "height": 900})
            pg.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            pg.goto(root + "/index.html", wait_until="load")
            pg.wait_for_timeout(2500)
            j = pg.evaluate("""async (u) => { const r = await fetch(u); return await r.json(); }""", api)
            if not j or not j.get("ok"):
                print("!! lookup 실패", json.dumps(j, ensure_ascii=False)[:300])
                return
            has = pg.evaluate("""(j) => {
              document.body.className = '';
              document.body.innerHTML = '<div id="qatest" style="max-width:900px;margin:16px auto"></div>';
              const ok = window.LLANO_RPT.mount(document.querySelector('#qatest'), j, {});
              return ok;
            }""", j)
            pg.wait_for_timeout(900)
            info = pg.evaluate("""() => {
              const sec = document.querySelector('[data-lr-pb]');
              if (!sec) return { found: false };
              const r = sec.getBoundingClientRect();
              return { found: true, w: Math.round(r.width), h: Math.round(r.height),
                       kpis: [...sec.querySelectorAll('.rp-pb-kpi b')].map(x => x.textContent.trim()),
                       cols: sec.querySelectorAll('.rp-pb-col').length,
                       rows: sec.querySelectorAll('table.pb tbody tr').length,
                       overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
            }""")
            print("mount:", has, json.dumps(info, ensure_ascii=False))
            if info.get("found"):
                el = pg.query_selector("[data-lr-pb]")
                el.scroll_into_view_if_needed()
                pg.wait_for_timeout(300)
                pg.screenshot(path=os.path.join(OUT, "_qa_pb_pc_%s.png" % pref), full_page=False)
                el.screenshot(path=os.path.join(OUT, "_qa_pb_sec_pc_%s.png" % pref))
                # 시뮬레이터 동작 확인
                before = pg.evaluate("""() => [...document.querySelectorAll('[data-lr-pb] [data-pb-out]')].map(x=>x.textContent.trim())""")
                pg.evaluate("""() => {
                  const b = document.querySelector('[data-lr-pb-set="margin"]');
                  if (b && !b.disabled) b.click();
                }""")
                pg.wait_for_timeout(300)
                after = pg.evaluate("""() => [...document.querySelectorAll('[data-lr-pb] [data-pb-out]')].map(x=>x.textContent.trim())""")
                print("sim margin changed:", before != after)
                print(" before:", before[:4])
                print(" after :", after[:4])
            # 모바일
            pgm = br.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            pgm.on("console", lambda m: errors.append(f"[m console:{m.type}] {m.text}") if m.type == "error" else None)
            pgm.on("pageerror", lambda e: errors.append(f"[m pageerror] {e}"))
            pgm.goto(root + "/index.html", wait_until="load")
            pgm.wait_for_timeout(2000)
            pgm.evaluate("""(j) => {
              document.body.className = '';
              document.body.innerHTML = '<div id="qatest" style="margin:8px"></div>';
              window.LLANO_RPT.mount(document.querySelector('#qatest'), j, {});
            }""", j)
            pgm.wait_for_timeout(700)
            ov = pgm.evaluate("""() => {
              const sec = document.querySelector('[data-lr-pb]');
              const bad = [...document.querySelectorAll('[data-lr-pb] *')].filter(x => x.scrollWidth - x.clientWidth > 2 && getComputedStyle(x).overflow !== 'visible').length;
              return { found: !!sec, pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, clipped: bad };
            }""")
            print("mobile:", json.dumps(ov, ensure_ascii=False))
            m = pgm.query_selector("[data-lr-pb]")
            if m:
                m.scroll_into_view_if_needed()
                pgm.wait_for_timeout(300)
                m.screenshot(path=os.path.join(OUT, "_qa_pb_sec_mob_%s.png" % pref))
            br.close()
    finally:
        if srv:
            srv.terminate()

    if errors:
        print("!! errors:", errors[:10])
    else:
        print("no console/page errors")


if __name__ == "__main__":
    main()
