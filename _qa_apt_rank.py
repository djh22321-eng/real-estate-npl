#!/usr/bin/env python3
"""LLANO 아파트 실거래 순위 — 로컬 빌드 화면 검수 (Playwright)

    python3 _qa_apt_rank.py            # 로컬 http 서버(8899)에서 index/analyzer 검사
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
OUT = os.path.join(BASE, "..", "downloads", "llano_검수_20261203")
PORT = 8899

CASES = []


def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    page.screenshot(path=p, full_page=False)
    return p


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path="/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome", args=["--no-sandbox","--disable-dev-shm-usage"])
            ctx = br.new_context(viewport={"width": 1440, "height": 1000})
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(("console", m.type, m.text)) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))

            url = f"http://127.0.0.1:{PORT}/index.html"
            page.goto(url, wait_until="load", timeout=60000)
            page.wait_for_timeout(1200)
            # 첫 화면 아이콘 8개 + 4열 배열
            icons = page.eval_on_selector_all(".ao-icons#hubGrid .ao-icon", "els => els.map(e => e.innerText.replace(/\\n/g,' '))")
            cols = page.eval_on_selector(".ao-icons#hubGrid", "el => getComputedStyle(el).gridTemplateColumns")
            print("icons:", len(icons), icons)
            print("grid columns:", cols)
            page.eval_on_selector("#hubGrid", "el => el.scrollIntoView({block:'center'})")
            page.wait_for_timeout(300)
            print("shot:", shot(page, "01_첫화면_아이콘8개.png"))

            # 아이콘 클릭 → 섹터 s10
            page.click('.ao-icon[href="#board-s10"]')
            page.wait_for_timeout(800)
            vis = page.eval_on_selector("#board-s10", "el => !!el.offsetParent")
            print("s10 visible:", vis, "hash:", page.evaluate("location.hash"))
            page.wait_for_timeout(300)
            print("shot:", shot(page, "02_섹터10_기본조회_로딩.png"))

            # 결과 대기 (최대 90초)
            t0 = time.time()
            page.wait_for_selector("#board-s10 .apr-table tbody tr", timeout=120000)
            print("first rows after", round(time.time() - t0, 1), "s")
            page.wait_for_timeout(600)
            print("shot:", shot(page, "03_섹터10_결과_첫조회.png"))

            # 강남구 1,000세대 이상 · 실거래가 높은 순
            page.select_option("#board-s10 .apr-sido", "11")
            page.wait_for_timeout(200)
            page.select_option("#board-s10 .apr-sgg", "11680")
            page.select_option("#board-s10 .apr-size", "1000plus")
            page.select_option("#board-s10 .apr-sort", "price_desc")
            page.click("#board-s10 .apr-go")
            page.wait_for_timeout(2500)
            # 세대수 확인 라운드가 끝날 때까지
            for _ in range(40):
                txt = page.inner_text("#board-s10 .apr-sum-r") if page.query_selector("#board-s10 .apr-sum-r") else ""
                if "확인 완료" in txt or "남음" in txt:
                    break
                page.wait_for_timeout(1500)
            page.wait_for_timeout(500)
            rows = page.eval_on_selector_all("#board-s10 .apr-table tbody tr", """els => els.slice(0,6).map(tr => {
                const t = Array.from(tr.querySelectorAll('td')).map(td => td.innerText.replace(/\\n/g,' · '));
                return t.join(' | ');
            })""")
            print("--- 1000세대 이상 · 높은 순 ---")
            for r in rows:
                print("  ", r)
            print("summary:", page.inner_text("#board-s10 .apr-sum"))
            print("shot:", shot(page, "04_강남구_1000세대이상_높은순.png"))

            # 낮은 순
            page.select_option("#board-s10 .apr-sort", "price_asc")
            page.click("#board-s10 .apr-go")
            page.wait_for_timeout(3000)
            for _ in range(40):
                txt = page.inner_text("#board-s10 .apr-sum-r") if page.query_selector("#board-s10 .apr-sum-r") else ""
                if "확인 완료" in txt or "남음" in txt:
                    break
                page.wait_for_timeout(1500)
            rows2 = page.eval_on_selector_all("#board-s10 .apr-table tbody tr", """els => els.slice(0,5).map(tr => {
                const t = Array.from(tr.querySelectorAll('td')).map(td => td.innerText.replace(/\\n/g,' · '));
                return t.join(' | ');
            })""")
            print("--- 1000세대 이상 · 낮은 순 ---")
            for r in rows2:
                print("  ", r)
            print("shot:", shot(page, "05_강남구_1000세대이상_낮은순.png"))

            # 5종 분석 연결
            page.click("#board-s10 .apr-table tbody tr:first-child .apr-go2")
            page.wait_for_timeout(2500)
            print("after 5종:", page.evaluate("location.hash"),
                  "| f1Addr:", page.input_value("#f1Addr") if page.query_selector("#f1Addr") else None,
                  "| s2 visible:", page.eval_on_selector("#diag", "el => !!el.offsetParent"))
            print("shot:", shot(page, "06_5종분석_주소_자동입력.png"))

            # 모바일
            page2 = ctx.new_page()
            page2.set_viewport_size({"width": 390, "height": 844})
            page2.goto(url + "#board-s10", wait_until="load", timeout=60000)
            page2.wait_for_timeout(1500)
            try:
                page2.wait_for_selector("#board-s10 .apr-table tbody tr", timeout=120000)
            except Exception as e:  # noqa: BLE001
                print("mobile rows wait:", e)
            page2.wait_for_timeout(600)
            sw = page2.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
            print("mobile scrollWidth:", sw)
            print("shot:", shot(page2, "07_모바일390_섹터10.png"))

            # analyzer
            page3 = ctx.new_page()
            page3.on("console", lambda m: errors.append(("console", m.type, m.text)) if m.type == "error" else None)
            page3.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
            page3.goto(f"http://127.0.0.1:{PORT}/analyzer.html", wait_until="load", timeout=60000)
            page3.wait_for_timeout(1500)
            nav = page3.query_selector('#nav button[data-view="aptrank"]')
            print("analyzer nav:", nav.inner_text() if nav else None)
            if nav:
                nav.click()
                page3.wait_for_timeout(1500)
                try:
                    page3.wait_for_selector("#view-aptrank .apr-table tbody tr", timeout=120000)
                except Exception as e:  # noqa: BLE001
                    print("analyzer rows wait:", e)
                page3.wait_for_timeout(500)
                print("analyzer title:", page3.inner_text("#page-title"))
                print("shot:", shot(page3, "08_분석기_아파트실거래.png"))
                # 5종 분석 연결 (분석기 안)
                if page3.query_selector("#view-aptrank .apr-go2"):
                    page3.click("#view-aptrank .apr-table tbody tr:first-child .apr-go2")
                    page3.wait_for_timeout(2500)
                    print("analyzer calc5 addr:", page3.input_value("#c5Addr") if page3.query_selector("#c5Addr") else None,
                          "| calc5 visible:", page3.eval_on_selector("#view-calc5", "el => !el.classList.contains('hidden')"))
                    print("shot:", shot(page3, "09_분석기_5종분석_연결.png"))
            br.close()
    finally:
        srv.terminate()

    errs = [e for e in errors if "favicon" not in str(e[2])]
    print("\n=== 콘솔/페이지 오류:", len(errs))
    for e in errs[:12]:
        print("  ", e)


if __name__ == "__main__":
    main()
