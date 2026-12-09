#!/usr/bin/env python3
"""LLANO — 2026-12-10 업그레이드 3종을 index.html · analyzer.html 에 심습니다.

    python3 build_llano_1210.py

① 다중 지번 일괄 권리분석   src/llano_multi_land.js   → index.html · analyzer.html
② 토지 건축 가능·건폐율/용적률 src/llano_buildable.js  → index.html · analyzer.html
③ 이용자 목적별 4가지 목차    src/llano_role_hub.{css,html,js} → index.html (메인 검색창 바로 아래)

여러 번 돌려도 같은 결과가 되도록 표시자(marker) 사이만 갈아 끼웁니다.
"""
from __future__ import annotations

import io
import os

BASE = os.path.dirname(os.path.abspath(__file__))

ROLE_START = "<!-- LLANO_ROLE_HUB_START -->"
ROLE_END = "<!-- LLANO_ROLE_HUB_END -->"
BUILD_START = "<!-- LLANO_BUILDABLE_START -->"
BUILD_END = "<!-- LLANO_BUILDABLE_END -->"
MULTI_START = "<!-- LLANO_MULTI_START -->"
MULTI_END = "<!-- LLANO_MULTI_END -->"

ROLE_ANCHOR = "    <!-- 주소를 넣으면 이 자리 바로 아래에 상세 권리분석 리포트가 펼쳐집니다 -->"


def read(name: str) -> str:
    with io.open(os.path.join(BASE, name), encoding="utf-8") as f:
        return f.read()


def write(path: str, text: str) -> None:
    with io.open(os.path.join(BASE, path), "w", encoding="utf-8") as f:
        f.write(text)


def script_block(src: str, title: str, start: str, end: str) -> str:
    js = read(os.path.join("src", src)).rstrip("\n")
    return start + "\n<script>\n/* " + title + " (src/" + src + ") */\n" + js + "\n</script>\n" + end


def replace_between(html: str, start: str, end: str, block: str) -> str:
    i = html.find(start)
    if i >= 0:
        j = html.find(end, i)
        if j < 0:
            raise SystemExit("끝 표시자를 찾지 못했습니다: " + end)
        return html[:i] + block + html[j + len(end):]
    k = html.rfind("</body>")
    if k < 0:
        raise SystemExit("</body> 를 찾지 못했습니다")
    return html[:k] + block + "\n" + html[k:]


def insert_once(html: str, start: str, end: str, block: str, anchor: str) -> str:
    i = html.find(start)
    if i >= 0:
        j = html.find(end, i)
        if j < 0:
            raise SystemExit("끝 표시자를 찾지 못했습니다: " + end)
        return html[:i] + block + html[j + len(end):]
    k = html.find(anchor)
    if k < 0:
        raise SystemExit("넣을 자리를 찾지 못했습니다: " + anchor)
    return html[:k] + block + "\n" + html[k:]


def role_block() -> str:
    css = read(os.path.join("src", "llano_role_hub.css")).rstrip("\n")
    body = read(os.path.join("src", "llano_role_hub.html")).rstrip("\n")
    js = read(os.path.join("src", "llano_role_hub.js")).rstrip("\n")
    return (ROLE_START + "\n<style>\n/* LLANO — 이용자 목적별 4가지 맞춤 목차 (src/llano_role_hub.css) */\n"
            + css + "\n</style>\n" + body + "\n<script>\n/* LLANO — 4가지 맞춤 목차 동작 (src/llano_role_hub.js) */\n"
            + js + "\n</script>\n" + ROLE_END)


def main() -> None:
    build = script_block("llano_buildable.js", "LLANO — 토지 건축 가능 용도 · 법정 건폐율/용적률", BUILD_START, BUILD_END)
    multi = script_block("llano_multi_land.js", "LLANO — 다중 지번 일괄 권리분석", MULTI_START, MULTI_END)
    role = role_block()

    for name in ("index.html", "analyzer.html"):
        html = read(name)
        html = replace_between(html, BUILD_START, BUILD_END, build)
        html = replace_between(html, MULTI_START, MULTI_END, multi)
        if name == "index.html":
            html = insert_once(html, ROLE_START, ROLE_END, role, ROLE_ANCHOR)
        write(name, html)
        print(name, "OK", len(html))


if __name__ == "__main__":
    main()
