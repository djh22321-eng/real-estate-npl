#!/usr/bin/env python3
"""LIVE 검수 — 낙찰 후 실질 추가 부담금 (llano.co.kr)
   python3 _qa_pb_live.py
"""
from __future__ import annotations

import json
import os
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
OUT = "/workspace/downloads"
AUCTION = "인천 계양구 서운동 230 116동 405호"
LAND = "충남 태안군 안면읍 승언리 1"


def attach(pg, errs):
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:180]))
    pg.on("console", lambda m: errs.append(("console:%s " % m.type) + m.text[:160]) if m.type == "error" else None)


def run_index(pg, addr, errs, wait=45000):
    pg.goto("https://llano.co.kr/", wait_until="load")
    pg.wait_for_timeout(2500)
    pg.fill("#heroAddr", addr)
    pg.click("#heroGo")
    try:
        pg.wait_for_selector("[data-lr-pb]", timeout=wait)
        return True
    except Exception:
        return False


def section_info(pg):
    return pg.evaluate("""() => {
      const sec = document.querySelector('[data-lr-pb]');
      if (!sec) return { found: false };
      const c = sec.querySelectorAll('.rp-pb-kpi b');
      return {
        found: true,
        kpi: [...c].map(x => x.textContent.trim()),
        cols: sec.querySelectorAll('.rp-pb-col').length,
        rows: sec.querySelectorAll('table.pb tbody tr').length,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        secOverflow: sec.scrollWidth - sec.clientWidth
      };
    }""")


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    errs: list[str] = []
    bad: list[str] = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

        # ---------- A. PC 1440 ----------
        pg = br.new_page(viewport={"width": 1440, "height": 900})
        attach(pg, errs)
        pg.on("response", lambda r: bad.append("%d %s" % (r.status, r.url[:100])) if r.status >= 400 else None)
        ok = run_index(pg, AUCTION, errs)
        print("PC auction section:", ok, json.dumps(section_info(pg), ensure_ascii=False))
        if ok:
            sec = pg.query_selector("[data-lr-pb]")
            sec.scroll_into_view_if_needed()
            pg.wait_for_timeout(600)
            pg.screenshot(path=os.path.join(OUT, "llano_postbid_cost_pc.png"), full_page=False)
            sec.screenshot(path=os.path.join(OUT, "_live_pb_sec_pc.png"))
            # 시뮬레이터 클릭(라이브)
            before = pg.evaluate("() => document.querySelector('[data-pb-out=\"extra\"]').textContent.trim()")
            pg.evaluate("""() => { const b=document.querySelector('[data-lr-pb-set="margin"]'); if(b && !b.disabled) b.click(); }""")
            pg.wait_for_timeout(400)
            after = pg.evaluate("() => document.querySelector('[data-pb-out=\"extra\"]').textContent.trim()")
            print("PC sim:", before, "->", after)
        print("PC console errors:", len(errs))
        for e in errs[:8]:
            print("  ", e)
        pg.close()

        # ---------- B. 모바일 390 ----------
        m = br.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        attach(m, errs)
        okm = run_index(m, AUCTION, errs)
        print("MOB auction section:", okm, json.dumps(section_info(m), ensure_ascii=False))
        if okm:
            m.evaluate("""() => { const s=document.querySelector('[data-lr-pb]'); s.scrollIntoView({block:'start'}); }""")
            m.wait_for_timeout(700)
            m.screenshot(path=os.path.join(OUT, "llano_postbid_cost_mob.png"), full_page=False)
            se = m.query_selector("[data-lr-pb]")
            se.screenshot(path=os.path.join(OUT, "_live_pb_sec_mob.png"))
        m.close()

        # ---------- C. ?member=1 ----------
        pg2 = br.new_page(viewport={"width": 1440, "height": 900})
        attach(pg2, errs)
        pg2.goto("https://llano.co.kr/?member=1", wait_until="load")
        pg2.wait_for_timeout(2500)
        pg2.fill("#heroAddr", AUCTION)
        pg2.click("#heroGo")
        try:
            pg2.wait_for_selector("[data-lr-pb]", timeout=45000)
            print("member=1 section:", json.dumps(section_info(pg2), ensure_ascii=False))
            pg2.screenshot(path=os.path.join(OUT, "_live_pb_member.png"))
        except Exception as e:
            print("member=1 실패:", e)
        pg2.close()

        # ---------- D. analyzer.html ----------
        an = br.new_page(viewport={"width": 1440, "height": 900})
        attach(an, errs)
        an.goto("https://llano.co.kr/analyzer.html", wait_until="load")
        an.wait_for_timeout(3000)
        an.evaluate("""() => { const b = document.querySelector('#nav button[data-view=\"rights\"]'); if (b) b.click(); }""")
        an.wait_for_timeout(800)
        an.fill("#rights-addr", AUCTION)
        an.click("#btn-rights-addr")
        try:
            an.wait_for_selector("[data-lr-pb]", timeout=60000)
            print("analyzer section:", json.dumps(section_info(an), ensure_ascii=False))
            an.screenshot(path=os.path.join(OUT, "_live_pb_analyzer.png"), full_page=False)
        except Exception as e:
            print("analyzer 실패:", e, json.dumps(section_info(an), ensure_ascii=False))
        an.close()

        # ---------- E. 토지 ----------
        ld = br.new_page(viewport={"width": 1440, "height": 900})
        attach(ld, errs)
        ld.goto("https://llano.co.kr/", wait_until="load")
        ld.wait_for_timeout(2500)
        ld.fill("#heroAddr", LAND)
        ld.click("#heroGo")
        ld.wait_for_timeout(35000)
        print("land:", json.dumps(section_info(ld), ensure_ascii=False),
              "overflow:", ld.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth"))
        ld.close()

        br.close()

    print("=== 4xx/5xx responses:", len(bad))
    for b in bad[:10]:
        print("  ", b)
    print("=== all console errors:", len(errs))
    for e in errs[:20]:
        print("  ", e)


if __name__ == "__main__":
    main()
