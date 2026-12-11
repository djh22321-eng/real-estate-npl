#!/usr/bin/env python3
"""최종 스크린샷 — PC 1440x900 / 모바일 390x844 (라이브 llano.co.kr)"""
from __future__ import annotations
import json, os
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
OUT = "/workspace/downloads"
A = "인천 계양구 서운동 230 116동 405호"


def pick(pg):
    # 가장 크게 보이는(클립 안에 숨지 않은) 낙찰 후 부담금 섹션
    return pg.evaluate_handle("""() => {
      const all = [...document.querySelectorAll('[data-lr-pb]')];
      let best = null, area = 0;
      for (const s of all) {
        const r = s.getBoundingClientRect();
        const vis = getComputedStyle(s).visibility !== 'hidden' && r.width > 300;
        if (vis && r.width * r.height > area) { area = r.width * r.height; best = s; }
      }
      return best;
    }""")


def shoot(br, w, h, path, mobile=False):
    kw = dict(viewport={"width": w, "height": h})
    if mobile:
        kw.update(device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = br.new_page(**kw)
    pg.goto("https://llano.co.kr/", wait_until="load")
    pg.wait_for_timeout(3000)
    # 첫 방문 팝업(회원가입 특별할인)이 스크롤을 잠그므로 먼저 닫습니다.
    for sel in ['[data-lp="x"]', '[data-lp="close"]']:
        try:
            b = pg.query_selector(sel)
            if b and b.is_visible():
                b.click()
                pg.wait_for_timeout(600)
        except Exception:
            pass
    pg.evaluate("() => { document.body.style.overflow=''; document.documentElement.style.overflow=''; }")
    pg.fill("#heroAddr", A)
    pg.click("#heroGo")
    pg.wait_for_selector("[data-lr-pb]", timeout=70000)
    pg.wait_for_timeout(9000)  # 게이트·토스트가 사라질 때까지
    el = None
    try:
        el = pick(pg).as_element()
    except Exception:
        el = None
    for sel in ['[data-lp="x"]', '[data-lp="close"]']:
        try:
            b = pg.query_selector(sel)
            if b and b.is_visible():
                b.click(); pg.wait_for_timeout(500)
        except Exception:
            pass
    if el:
        pg.evaluate("""(s) => { const y = s.getBoundingClientRect().top + scrollY - 70; scrollTo({top:y, behavior:'instant'}); }""", el)
        pg.wait_for_timeout(1500)
    pg.screenshot(path=path, full_page=False)
    info = pg.evaluate("""() => {
      const all=[...document.querySelectorAll('[data-lr-pb]')];
      const s=all.map(x=>x.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
      return { n: all.length, w: s?Math.round(s.width):0, h: s?Math.round(s.height):0,
               overflow: document.documentElement.scrollWidth-document.documentElement.clientWidth, y: Math.round(scrollY) };
    }""")
    print(path, json.dumps(info, ensure_ascii=False))
    pg.close()


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    shoot(br, 1440, 900, os.path.join(OUT, "llano_postbid_cost_pc.png"))
    shoot(br, 390, 844, os.path.join(OUT, "llano_postbid_cost_mob.png"), mobile=True)
    br.close()
