#!/usr/bin/env python3
"""최종 스크린샷(회원 보기 ?member=1) — PC 1440x900 / 모바일 390x844"""
from __future__ import annotations
import json, os
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
OUT = "/workspace/downloads"
A = "인천 계양구 서운동 230 116동 405호"


def shot(br, w, h, dsf, mobile, path, z, off=-60):
    kw = dict(viewport={"width": w, "height": h}, device_scale_factor=dsf)
    if mobile:
        kw.update(is_mobile=True, has_touch=True)
    pg = br.new_page(**kw)
    pg.goto("https://llano.co.kr/?member=1", wait_until="load")
    pg.wait_for_timeout(3500)
    for sel in ['[data-lp="x"]', '[data-lp="close"]']:
        b = pg.query_selector(sel)
        if b and b.is_visible():
            b.click(); pg.wait_for_timeout(400)
    pg.fill("#heroAddr", A)
    pg.click("#heroGo")
    pg.wait_for_selector("[data-lr-pb]", timeout=70000)
    pg.wait_for_timeout(7000)
    for sel in ['[data-lp="x"]', '[data-lp="close"]']:
        b = pg.query_selector(sel)
        if b and b.is_visible():
            b.click(); pg.wait_for_timeout(400)
    if z:
        # 사용자가 손가락으로 확대한 상태(핀치 줌)와 같은 배율 — 사이트가 1200px 고정 폭이라
        # 휴대폰에서는 확대해서 읽습니다.
        pg.evaluate("(z) => { document.documentElement.style.zoom = z; }", z)
        pg.wait_for_timeout(600)
    pg.evaluate("""() => {
      const all = [...document.querySelectorAll('[data-lr-pb]')];
      let best = null, area = 0;
      for (const s of all) { const r = s.getBoundingClientRect(); const a = r.width * r.height;
        if (a > area) { area = a; best = s; } }
      if (best) { const y = best.getBoundingClientRect().top + scrollY - OFF; scrollTo(0, Math.max(0, y)); }
    }""".replace('OFF', str(off)))
    pg.wait_for_timeout(1200)
    pg.screenshot(path=path, full_page=False)
    print(path, pg.evaluate("""() => ({y: Math.round(scrollY), ov: document.documentElement.scrollWidth - document.documentElement.clientWidth})"""))
    pg.close()


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    shot(br, 1440, 900, 1, False, os.path.join(OUT, "llano_postbid_cost_pc.png"), None, 175)
    shot(br, 390, 844, 3, True, os.path.join(OUT, "llano_postbid_cost_mob.png"), "0.85", 330)
    br.close()
