#!/usr/bin/env python3
"""LIVE — analyzer.html + 토지 검수"""
from __future__ import annotations
import json, os
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
OUT = "/workspace/downloads"
AUCTION = "인천 계양구 서운동 230 116동 405호"
LAND = "충남 태안군 안면읍 승언리 1"


def info(pg):
    return pg.evaluate("""() => {
      const sec = document.querySelector('[data-lr-pb]');
      if (!sec) return { found: false, pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      return { found: true, kpi: [...sec.querySelectorAll('.rp-pb-kpi b')].map(x => x.textContent.trim()),
        rows: sec.querySelectorAll('table.pb tbody tr').length,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }""")


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    errs, bad = [], []

    def attach(pg):
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:180]))
        pg.on("console", lambda m: errs.append("console:%s %s" % (m.type, m.text[:150])) if m.type == "error" else None)
        pg.on("response", lambda r: bad.append("%d %s" % (r.status, r.url[:100])) if r.status >= 400 else None)

    an = br.new_page(viewport={"width": 1440, "height": 900})
    attach(an)
    an.goto("https://llano.co.kr/analyzer.html", wait_until="load")
    an.wait_for_timeout(3500)
    an.evaluate("""() => { const b = document.querySelector('#nav button[data-view="rights"]'); if (b) b.click(); }""")
    an.wait_for_timeout(1000)
    try:
        an.fill("#rights-addr", AUCTION, timeout=15000)
        an.click("#btn-rights-addr")
        an.wait_for_selector("[data-lr-pb]", timeout=70000)
        print("analyzer:", json.dumps(info(an), ensure_ascii=False))
        an.evaluate("() => document.querySelector('[data-lr-pb]').scrollIntoView({block:'center'})")
        an.wait_for_timeout(700)
        an.screenshot(path=os.path.join(OUT, "_live_pb_analyzer.png"))
    except Exception as e:
        print("analyzer 실패:", str(e)[:300], json.dumps(info(an), ensure_ascii=False))
    an.close()

    ld = br.new_page(viewport={"width": 1440, "height": 900})
    attach(ld)
    ld.goto("https://llano.co.kr/", wait_until="load")
    ld.wait_for_timeout(2500)
    ld.fill("#heroAddr", LAND)
    ld.click("#heroGo")
    ld.wait_for_timeout(40000)
    print("land:", json.dumps(info(ld), ensure_ascii=False))
    try:
        ld.screenshot(path=os.path.join(OUT, "_live_land.png"))
    except Exception:
        pass
    ld.close()
    br.close()

print("4xx/5xx:", len(bad))
for b in bad[:8]:
    print("  ", b)
print("console errors:", len(errs))
for e in errs[:12]:
    print("  ", e)
