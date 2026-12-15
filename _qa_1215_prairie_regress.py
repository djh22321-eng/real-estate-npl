#!/usr/bin/env python3
"""기존 🌿 라노 대초원(prairie) 테마 회귀 확인 — 새 vivid 규칙이 prairie 화면을 바꾸지 않았는지."""
import os, json, base64
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
OUT = "/workspace/work/_1215_vivid/live"
URL = "https://llanoone.com/ai/"


def shot(pg, path):
    try:
        pg.screenshot(path=path, animations="disabled", caret="hide", timeout=15000)
    except Exception:
        cdp = pg.context.new_cdp_session(pg)
        d = cdp.send("Page.captureScreenshot", {"format": "png"})
        open(path, "wb").write(base64.b64decode(d["data"]))


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, "LD_LIBRARY_PATH": LIB},
                            args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader"])
    ctx = br.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR", timezone_id="Asia/Seoul")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(2500)
    if pg.is_visible("#profSkip"):
        pg.click("#profSkip"); pg.wait_for_timeout(400)
    out = {}
    out["theme"] = pg.evaluate("document.body.getAttribute('data-theme')")
    out["bg"] = pg.evaluate("getComputedStyle(document.getElementById('thread')).backgroundImage")[:200]
    shot(pg, os.path.join(OUT, "20_prairie_default.png"))
    # 명시적으로 prairie 선택
    pg.evaluate("document.getElementById('sheetTheme').hidden=false")
    pg.wait_for_timeout(300)
    pg.click("#themeGrid button[data-theme='prairie']")
    pg.wait_for_timeout(500)
    pg.evaluate("document.getElementById('sheetTheme').hidden=true")
    pg.wait_for_timeout(400)
    out["theme_after"] = pg.evaluate("document.body.getAttribute('data-theme')")
    out["bg_after"] = pg.evaluate("getComputedStyle(document.getElementById('thread')).backgroundImage")[:200]
    out["errs"] = errs
    shot(pg, os.path.join(OUT, "21_prairie_selected.png"))
    print(json.dumps(out, ensure_ascii=False, indent=2))
    br.close()
