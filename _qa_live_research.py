#!/usr/bin/env python3
"""LLANO 라이브 검수 — 주소 유형별 리서치 리포트를 실제 화면에서 인쇄해 PDF·PNG로 저장합니다.

    python3 _qa_live_research.py

· https://llano.co.kr/?member=1 에서 주소를 실제로 조회합니다(정회원 화면).
· [🖨️ 리서치 리포트 PDF 인쇄 / 저장] 버튼을 실제로 눌러 인쇄본 DOM을 만들고(print()만 가로챔)
  A4 PDF로 저장합니다 → 화면에서 나가는 인쇄물과 같은 결과.
"""
from __future__ import annotations

import os
import urllib.parse

import pymupdf
from playwright.sync_api import sync_playwright

LIVE = "https://llano.co.kr/?member=1"
OUT = "/workspace/downloads"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"

CASES = [
    ("상업_역삼동825", "서울 강남구 역삼동 825", "llano_검수_20261205_일반주소_풀리포트"),
    ("토지_다산동1234", "경기 남양주시 다산동 1234", "llano_검수_20261205_일반주소_토지리포트"),
    ("아파트_잠실동22", "서울 송파구 잠실동 22", "llano_검수_20261205_아파트_전세포함"),
    ("아파트_부평동505-4", "인천 부평구 부평동 505-4", "llano_검수_20261205_아파트_부평동505-4"),
    ("아파트상가_대치동316", "서울 강남구 대치동 316", "llano_검수_20261205_아파트상가혼재"),
]


def pages_to_png(pdf_path: str) -> int:
    doc = pymupdf.open(pdf_path)
    d = os.path.splitext(pdf_path)[0] + "_pages"
    os.makedirs(d, exist_ok=True)
    for i, page in enumerate(doc, 1):
        page.get_pixmap(dpi=120).save(os.path.join(d, f"p{i}.png"))
    n = doc.page_count
    doc.close()
    return n


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    problems: list[str] = []
    errors: list[str] = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
        for name, addr, fname in CASES:
            pg = br.new_page(viewport={"width": 1440, "height": 1100})
            pg.on("console", lambda m: errors.append(f"[{name} console:{m.type}] {m.text}") if m.type == "error" else None)
            pg.on("pageerror", lambda e: errors.append(f"[{name} pageerror] {e}"))
            pg.goto(LIVE, wait_until="load")
            pg.wait_for_timeout(2500)
            pg.evaluate("() => window.print = () => { window.__printed = true; }")
            pg.evaluate("(a) => { const el = document.getElementById('f1Addr'); el.value = a; document.getElementById('f1Run').click(); }", addr)
            pg.wait_for_timeout(16000)
            info = pg.evaluate("""() => {
              const c = document.querySelector('#f1Out [data-lr-card]');
              if (!c) return {ok: false, txt: (document.getElementById('f1Out')||{}).innerText};
              const bad = [];
              c.querySelectorAll('table').forEach((t,i) => {
                if (t.scrollWidth > t.clientWidth + 1) bad.push('table'+i+' overflow');
                t.querySelectorAll('th,td').forEach(td => {
                  if (td.scrollWidth > td.clientWidth + 1) bad.push('cell "'+td.innerText.slice(0,18)+'" '+td.scrollWidth+'>'+td.clientWidth);
                  const r = td.getBoundingClientRect();
                  if (r.width > 0 && r.height / r.width > 6) bad.push('tall "'+td.innerText.slice(0,8)+'"');
                });
              });
              return {ok: true, kind: c.getAttribute('data-lr-kind'), ai: (c.querySelector('.lr-sum-v')||{}).innerText,
                      btn: !!c.querySelector('[data-lr-print]'), bad: bad.slice(0,8)};
            }""")
            if not info.get("ok"):
                problems.append(f"{name}: 리포트 없음 — {str(info.get('txt'))[:120]}")
                print("!!", problems[-1])
                pg.close()
                continue
            print(f"== {name} kind={info['kind']} AI={info['ai']} 문제={len(info['bad'])}")
            for b in info["bad"]:
                problems.append(f"{name}: {b}")
                print("    ", b)
            # 실제 인쇄 버튼 → 인쇄용 DOM 생성 (print()만 가로채고, 2초 뒤 자동 정리되기 전에 캡처)
            pg.evaluate("() => { const b = document.querySelector('#f1Out [data-lr-print=\"1\"]'); b.click(); }")
            pg.wait_for_timeout(700)
            printed = pg.evaluate("() => !!window.__printed")
            if not printed:
                pg.wait_for_timeout(1200)
                printed = pg.evaluate("() => !!window.__printed")
            pg.emulate_media(media="print")
            pg.wait_for_timeout(200)
            pdf = os.path.join(OUT, fname + ".pdf")
            pg.pdf(path=pdf, print_background=True, prefer_css_page_size=True,
                   margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            pg.emulate_media(media="screen")
            n = pages_to_png(pdf)
            print(f"    print() 호출={printed} · PDF {n}쪽 → {pdf}")
            # 화면 스크린샷(리포트 상단)
            pg.evaluate("() => { const c = document.querySelector('#f1Out [data-lr-card]'); c.scrollIntoView({block:'start'}); }")
            pg.wait_for_timeout(600)
            pg.screenshot(path=os.path.join(OUT, fname + "_screen.png"))
            pg.close()
        # 경매·NPL 리포트 — 같은 라이브 자산으로 사건 JSON을 넣어 렌더
        pg = br.new_page(viewport={"width": 1440, "height": 1100})
        pg.on("pageerror", lambda e: errors.append(f"[auction pageerror] {e}"))
        pg.goto(LIVE, wait_until="load")
        pg.wait_for_timeout(2000)
        api = "https://llano-api.djh22321.workers.dev/lookup?addr=" + urllib.parse.quote("서울 강남구 역삼동 825-24")
        j = pg.evaluate("async (u) => (await fetch(u)).json()", api)
        pg.evaluate("""(j) => {
          document.documentElement.classList.add('lr-printmode');
          let root = document.getElementById('llano-rpt-print');
          if (!root) { root = document.createElement('div'); root.id = 'llano-rpt-print'; document.body.appendChild(root); }
          root.innerHTML = window.LLANO_RPT.html(j, {noPrint: true, kind: 'auction'});
        }""", j)
        pg.emulate_media(media="print")
        pg.wait_for_timeout(400)
        pdf = os.path.join(OUT, "llano_검수_20261205_경매_NPL리포트.pdf")
        pg.pdf(path=pdf, print_background=True, prefer_css_page_size=True,
               margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        print(f"== 경매·NPL PDF {pages_to_png(pdf)}쪽 → {pdf}")
        pg.close()
        br.close()
    if problems:
        print("\n!! 점검 필요:")
        for p in problems:
            print("  -", p)
    if errors:
        print("\n!! 콘솔 오류:")
        for e in errors[:10]:
            print("  -", e)
    if not problems and not errors:
        print("\n✅ 찌그러짐·잘림 0건 · 콘솔 오류 0건")


if __name__ == "__main__":
    main()
