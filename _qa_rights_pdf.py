#!/usr/bin/env python3
"""LLANO — 의뢰인용 권리분석 1장 PDF + 아파트 실거래 세대수 전체 조회 로컬 검수 (Playwright)

    python3 _qa_rights_pdf.py [--apt]
· analyzer.html#rights : 예시 → 권리분석 → 1장 리포트 미리보기/인쇄(PDF 1쪽) 검증
· index.html#board-s10 : 세대수 자동 확인이 라운드에서 멈추지 않고 진행률·완료까지 가는지
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "..", "downloads", "llano_검수_20261205")
PORT = 8904
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"


def pages_of(pdf_path: str) -> int:
    with open(pdf_path, "rb") as f:
        d = f.read()
    return len(re.findall(rb"/Type\s*/Page[^s]", d))


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    only_apt = "--apt" in sys.argv
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors: list[str] = []
    report: dict = {}
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = br.new_context(viewport={"width": 1500, "height": 1100})
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))

            if not only_apt:
                page.goto(f"http://127.0.0.1:{PORT}/analyzer.html?member=1#rights", wait_until="load")
                page.wait_for_timeout(2200)
                page.evaluate("""() => { const n = document.querySelector('#nav button[data-view=\"rights\"]'); if (n) n.click(); }""")
                page.wait_for_timeout(600)
                page.click("#btn-rights-sample")
                page.wait_for_timeout(300)
                page.fill("#rights-market", "1250000000")
                page.fill("#rights-bidrate", "75")
                page.fill('[data-form="tenant"] [data-field="deposit"]', "470000000")
                page.fill('[data-form="tenant"] [data-field="moveIn"]', "2022-03-02")
                page.fill('[data-form="tenant"] [data-field="confirmDate"]', "2022-03-03")
                page.click("#btn-rights-run")
                page.wait_for_timeout(800)
                has_btn = page.locator("#rp-print").count()
                paper = page.locator("#rp-paper")
                has_paper = paper.count()
                report["rights"] = {"print_button": has_btn, "paper": has_paper,
                                    "paper_text": (paper.inner_text()[:900] if has_paper else "")}
                # 대전 근저당·임차권등기 샘플로 한 번 더 (인수/소멸·임차인 표가 찬 리포트)
                page.evaluate("""() => { const sel = document.querySelector('#rights-prop'); if (!sel) return;
                    sel.value = 'prop-daejeon-auction'; sel.dispatchEvent(new Event('change')); }""")
                page.wait_for_timeout(700)
                paper2 = page.locator("#rp-paper")
                report["rights"]["daejeon_text"] = paper2.inner_text()[:1400] if paper2.count() else ""
                if paper2.count():
                    paper = paper2
                    has_paper = True
                if has_paper:
                    paper.scroll_into_view_if_needed()
                    page.wait_for_timeout(300)
                    paper.screenshot(path=os.path.join(OUT, "02_권리분석_1장_종이.png"))
                # 인쇄 (print media) — 버튼 → 종이 복제 → A4 PDF
                page.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed++; }; }")
                page.click("#rp-print")
                page.wait_for_timeout(200)
                body_cls = page.evaluate("() => document.body.className")
                page.emulate_media(media="print")
                page.wait_for_timeout(250)
                page.screenshot(path=os.path.join(OUT, "03_권리분석_1장_인쇄화면.png"), full_page=True)
                pdf_path = os.path.join(OUT, "llano_검수_20261205_권리분석1장.pdf")
                page.pdf(path=pdf_path, format="A4", print_background=True)
                page.emulate_media(media="screen")
                report["rights"].update({"print_called": page.evaluate("() => window.__printed"),
                                         "body_class": body_cls, "pdf": pdf_path,
                                         "pdf_pages": pages_of(pdf_path)})
                page.wait_for_timeout(4200)
                report["rights"]["body_class_after"] = page.evaluate("() => document.body.className")
                report["rights"]["print_root_after"] = page.evaluate("() => document.querySelectorAll('#rp-print-root').length")

            # ── 아파트 실거래 세대수 전체 조회 (아직 캐시가 없는 시·군·구로) ──
            page2 = ctx.new_page()
            page2.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            page2.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page2.goto(f"http://127.0.0.1:{PORT}/index.html#board-s10", wait_until="load")
            page2.wait_for_timeout(2000)
            apt = {}
            for sgg in ["11620", "11230"]:
                seq = page2.evaluate("""(sgg) => {
                    const h = document.querySelector('#aptRankHost'); if (!h || !h.__apr) return {err:'no host'};
                    const S = h.__apr; S.sgg = sgg; S.size = 'all'; S.key = '';
                    const b = h.querySelector('.apr-go'); if (b) b.click();
                    return {started: true};
                }""", sgg)
                samples, t0 = [], time.time()
                while time.time() - t0 < 120:
                    st = page2.evaluate("""() => {
                        const h = document.querySelector('#aptRankHost'); const s = h.__apr || {};
                        const el = h.querySelector('.apr-state');
                        return {loading: !!s.loading, round: s.round, status: el ? el.textContent : '',
                                unk: h.querySelectorAll('.apr-sizebadge.unk').length,
                                rows: h.querySelectorAll('.apr-table tbody tr').length,
                                more: !!h.querySelector('.apr-more button'),
                                checked: s.data ? s.data.checkedComplexes : null,
                                total: s.data ? s.data.totalComplexes : null,
                                incomplete: s.data ? s.data.incomplete : null};
                    }""")
                    samples.append(st)
                    if not st["loading"] and (st["status"].startswith("확인 완료") or "마침" in st["status"]):
                        break
                    page2.wait_for_timeout(700)
                apt[sgg] = {"seq": seq, "rounds": len(samples), "final": samples[-1],
                            "progress_texts": sorted({s["status"] for s in samples})[:6]}
                if sgg == "11620":
                    page2.screenshot(path=os.path.join(OUT, "04_아파트실거래_세대수.png"), full_page=False)
                    # 단지 규모 필터 자동 갱신 확인
                    page2.evaluate("""() => { const h=document.querySelector('#aptRankHost'); const c=h.querySelector('.apr-chip[data-size=\"1000plus\"]'); if(c) c.click(); }""")
                    page2.wait_for_timeout(600)
                    t0 = time.time()
                    while time.time() - t0 < 90:
                        st = page2.evaluate("""() => { const h=document.querySelector('#aptRankHost'); const s=h.__apr||{}; const el=h.querySelector('.apr-state');
                            return {loading:!!s.loading, status: el?el.textContent:'', rows:h.querySelectorAll('.apr-table tbody tr').length,
                                    sizes:[...h.querySelectorAll('.apr-table tbody .apr-sizebadge')].slice(0,4).map(x=>x.textContent)}; }""")
                        if not st["loading"]:
                            break
                        page2.wait_for_timeout(700)
                    apt["11620_filter_1000"] = st
            report["aptrank"] = apt
            br.close()
    finally:
        srv.terminate()
    report["console_errors"] = errors
    print(json.dumps(report, ensure_ascii=False, indent=1)[:9000])


if __name__ == "__main__":
    main()
