#!/usr/bin/env python3
"""LLANO — 회원 잠금(llano-auth) 과 주소 조회 허브(addr_hub)를 HTML 에 심습니다.

    python3 build_llano_ui.py

· src/llano-auth.js  → index.html · analyzer.html  (<!-- LLANO_AUTH_START --> … <!-- LLANO_AUTH_END -->)
· src/addr_hub.js    + src/addr_hub.css → analyzer.html (<!-- ADDR_HUB_START --> … <!-- ADDR_HUB_END -->)
· 여러 번 돌려도 같은 결과가 되도록 마커 사이만 갈아 끼웁니다.
"""
from __future__ import annotations

import io
import os

BASE = os.path.dirname(os.path.abspath(__file__))

AUTH_START = "<!-- LLANO_AUTH_START -->"
AUTH_END = "<!-- LLANO_AUTH_END -->"
HUB_START = "<!-- ADDR_HUB_START -->"
HUB_END = "<!-- ADDR_HUB_END -->"


def read_src(name: str) -> str:
    with io.open(os.path.join(BASE, "src", name), encoding="utf-8") as f:
        return f.read()


def auth_block() -> str:
    js = read_src("llano-auth.js")
    return (AUTH_START + "\n<script>\n/* LLANO — 회원·관리자 전용 잠금 (src/llano-auth.js) */\n"
            + js.rstrip("\n") + "\n</script>\n" + AUTH_END)


def hub_block() -> str:
    css = read_src("addr_hub.css")
    js = read_src("addr_hub.js")
    return (HUB_START + "\n<style>\n/* LLANO — 주소 조회 바 · 1장 요약 · A4 인쇄 (src/addr_hub.css) */\n"
            + css.rstrip("\n") + "\n</style>\n<script>\n/* LLANO — 주소 하나로 모든 분석 화면 채우기 (src/addr_hub.js) */\n"
            + js.rstrip("\n") + "\n</script>\n" + HUB_END)


def replace_block(html: str, start: str, end: str, block: str) -> str:
    i = html.find(start)
    if i < 0:
        raise SystemExit(f"마커를 찾지 못했습니다: {start}")
    j = html.find(end, i)
    if j < 0:
        raise SystemExit(f"마커를 찾지 못했습니다: {end}")
    return html[:i] + block + html[j + len(end):]


def main() -> None:
    auth = auth_block()
    hub = hub_block()
    for name in ("index.html", "analyzer.html"):
        path = os.path.join(BASE, name)
        if not os.path.exists(path):
            continue
        with io.open(path, encoding="utf-8") as f:
            html = f.read()
        if AUTH_START not in html:
            # </body> 바로 앞에 처음 한 번 심습니다.
            k = html.rfind("</body>")
            if k < 0:
                k = len(html)
            html = html[:k] + AUTH_START + AUTH_END + "\n" + html[k:]
        html = replace_block(html, AUTH_START, AUTH_END, auth)
        if name == "analyzer.html":
            if HUB_START not in html:
                k = html.rfind("</body>")
                html = html[:k] + HUB_START + HUB_END + "\n" + html[k:]
            html = replace_block(html, HUB_START, HUB_END, hub)
        with io.open(path, "w", encoding="utf-8") as f:
            f.write(html)
        print(f"{name} · auth {len(auth) / 1024:.0f}KB" + (f" · hub {len(hub) / 1024:.0f}KB" if name == "analyzer.html" else "") + f" · 전체 {len(html) / 1024:,.0f}KB")


if __name__ == "__main__":
    main()
