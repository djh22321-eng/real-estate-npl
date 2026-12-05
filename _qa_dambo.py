#!/usr/bin/env python3
"""담보·자금(#board-s4) 시세 자동 채움 검수 — 상가 동이 섞인 아파트 / 순수 상가."""
from __future__ import annotations
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "..", "downloads", "llano_검수_20261205")
PORT = 8906
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    errors, out = [], {}
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = br.new_context(viewport={"width": 1500, "height": 1100})
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/index.html#board-s4", wait_until="load")
            page.wait_for_timeout(2200)
            for addr in ["서울 강남구 대치동 316", "서울 종로구 종로 1"]:
                page.fill("#blAddr", addr)
                page.click("#blLookup")
                page.wait_for_timeout(11000)
                info = page.evaluate("""() => {
                    const price = document.querySelector('#blPrice');
                    const msg = document.querySelector('#blSrcMsg');
                    const hint = document.querySelector('#blPriceHint');
                    const cards = [...document.querySelectorAll('.bl-card')].map(c => c.innerText.replace(/\\n+/g,' | ').slice(0,120));
                    return {price: price ? price.value : null, msg: msg ? msg.innerText.slice(0,400) : null,
                            hint: hint ? hint.textContent : null, cards: cards.slice(0,4),
                            links: [...document.querySelectorAll('#blSrcMsg a')].map(a=>a.textContent)};
                }""")
                out[addr] = info
                if addr == "서울 강남구 대치동 316":
                    page.screenshot(path=os.path.join(OUT, "05_담보자금_시세_대치동316.png"), full_page=False)
            br.close()
    finally:
        srv.terminate()
    out["console_errors"] = errors
    print(json.dumps(out, ensure_ascii=False, indent=1)[:6000])


if __name__ == "__main__":
    main()
