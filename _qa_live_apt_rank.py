#!/usr/bin/env python3
"""LLANO — 라이브(llano.co.kr) 전국 아파트 실거래 순위 검수 (Playwright)"""
from __future__ import annotations

import os
import time

from playwright.sync_api import sync_playwright

OUT = "/workspace/downloads/llano_검수_20261203"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"


def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    page.screenshot(path=p)
    print("shot:", p)


def main() -> None:
    errors = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = br.new_context(viewport={"width": 1440, "height": 1000})
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(("console", m.type, m.text)) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))

        page.goto("https://llano.co.kr/", wait_until="load", timeout=90000)
        page.wait_for_timeout(1500)
        icons = page.eval_on_selector_all(".ao-icons#hubGrid .ao-icon", "els => els.map(e => e.innerText.replace(/\\n/g,' '))")
        cols = page.eval_on_selector(".ao-icons#hubGrid", "el => getComputedStyle(el).gridTemplateColumns")
        print("live icons:", len(icons), "| columns:", cols)
        print("last:", icons[-1] if icons else None)
        page.eval_on_selector("#hubGrid", "el => el.scrollIntoView({block:'center'})")
        page.wait_for_timeout(400)
        shot(page, "10_라이브_첫화면_아이콘8개.png")

        page.click('.ao-icon[href="#board-s10"]')
        page.wait_for_timeout(600)
        print("hash:", page.evaluate("location.hash"),
              "| s10 visible:", page.eval_on_selector("#board-s10", "el => !!el.offsetParent"))

        # 서울특별시 → 강남구 → 1,000세대 이상 → 실거래가 높은 순
        page.select_option("#board-s10 .apr-sido", "11")
        page.wait_for_timeout(250)
        page.select_option("#board-s10 .apr-sgg", "11680")
        page.wait_for_timeout(250)
        page.select_option("#board-s10 .apr-size", "1000plus")
        page.select_option("#board-s10 .apr-sort", "price_desc")
        page.click("#board-s10 .apr-go")
        page.wait_for_timeout(3000)
        for _ in range(50):
            txt = page.inner_text("#board-s10 .apr-sum-r") if page.query_selector("#board-s10 .apr-sum-r") else ""
            if "확인 완료" in txt or "남음" in txt:
                break
            page.wait_for_timeout(2000)
        page.wait_for_timeout(600)
        rows = page.eval_on_selector_all("#board-s10 .apr-table tbody tr", """els => els.slice(0,6).map(tr =>
            Array.from(tr.querySelectorAll('td')).map(td => td.innerText.replace(/\\n/g,' · ')).join(' | '))""")
        print("--- 라이브 1000세대 이상 · 높은 순 ---")
        for r in rows:
            print("  ", r)
        print("summary-r:", page.inner_text("#board-s10 .apr-sum-r"))
        shot(page, "11_라이브_강남구_1000세대이상_높은순.png")

        n1 = page.eval_on_selector_all("#board-s10 .apr-table tbody tr .apr-price", "els => els.slice(0,4).map(e => e.innerText)")
        page.select_option("#board-s10 .apr-sort", "price_asc")
        page.click("#board-s10 .apr-go")
        page.wait_for_timeout(3000)
        for _ in range(50):
            txt = page.inner_text("#board-s10 .apr-sum-r") if page.query_selector("#board-s10 .apr-sum-r") else ""
            if "확인 완료" in txt or "남음" in txt:
                break
            page.wait_for_timeout(2000)
        page.wait_for_timeout(600)
        rows2 = page.eval_on_selector_all("#board-s10 .apr-table tbody tr", """els => els.slice(0,5).map(tr =>
            Array.from(tr.querySelectorAll('td')).map(td => td.innerText.replace(/\\n/g,' · ')).join(' | '))""")
        n2 = page.eval_on_selector_all("#board-s10 .apr-table tbody tr .apr-price", "els => els.slice(0,4).map(e => e.innerText)")
        print("--- 라이브 1000세대 이상 · 낮은 순 ---")
        for r in rows2:
            print("  ", r)
        print("정렬 전환 확인:", n1, "→", n2)
        shot(page, "12_라이브_강남구_1000세대이상_낮은순.png")

        # 5종 분석 연결
        page.click("#board-s10 .apr-table tbody tr:first-child .apr-go2")
        page.wait_for_timeout(3000)
        print("5종:", page.evaluate("location.hash"),
              "| f1Addr:", page.input_value("#f1Addr") if page.query_selector("#f1Addr") else None,
              "| s2 visible:", page.eval_on_selector("#diag", "el => !!el.offsetParent"))
        shot(page, "13_라이브_5종분석_연결.png")

        # 모바일
        m = ctx.new_page()
        m.set_viewport_size({"width": 390, "height": 844})
        m.goto("https://llano.co.kr/#board-s10", wait_until="load", timeout=90000)
        m.wait_for_timeout(2500)
        try:
            m.wait_for_selector("#board-s10 .apr-table tbody tr", timeout=120000)
        except Exception as e:  # noqa: BLE001
            print("mobile wait:", e)
        m.wait_for_timeout(500)
        print("mobile overflow:", m.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})"))
        m.eval_on_selector("#board-s10", "el => el.scrollIntoView({block:'start'})")
        m.wait_for_timeout(400)
        shot(m, "14_라이브_모바일390.png")

        # 분석기
        a = ctx.new_page()
        a.on("console", lambda mm: errors.append(("console", mm.type, mm.text)) if mm.type == "error" else None)
        a.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
        a.goto("https://llano.co.kr/analyzer.html", wait_until="load", timeout=90000)
        a.wait_for_timeout(2000)
        nav = a.query_selector('#nav button[data-view="aptrank"]')
        print("analyzer nav:", nav.inner_text() if nav else None)
        if nav:
            nav.click()
            a.wait_for_timeout(1500)
            try:
                a.wait_for_selector("#view-aptrank .apr-table tbody tr", timeout=120000)
            except Exception as e:  # noqa: BLE001
                print("analyzer wait:", e)
            a.wait_for_timeout(600)
            print("analyzer title:", a.inner_text("#page-title"),
                  "| rows:", a.eval_on_selector_all("#view-aptrank .apr-table tbody tr", "e => e.length"))
            shot(a, "15_라이브_분석기_아파트실거래.png")
            if a.query_selector("#view-aptrank .apr-go2"):
                a.click("#view-aptrank .apr-table tbody tr:first-child .apr-go2")
                a.wait_for_timeout(3000)
                print("analyzer 5종:", a.input_value("#c5Addr") if a.query_selector("#c5Addr") else None,
                      "| calc5:", a.eval_on_selector("#view-calc5", "el => !el.classList.contains('hidden')"))
                shot(a, "16_라이브_분석기_5종분석.png")
        br.close()
    errs = [e for e in errors if "favicon" not in str(e[2])]
    print("\n=== 라이브 콘솔/페이지 오류:", len(errs))
    for e in errs[:12]:
        print("  ", e)


if __name__ == "__main__":
    main()
