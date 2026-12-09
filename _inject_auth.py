#!/usr/bin/env python3
"""src/llano-auth.js → index.html · analyzer.html 의 LLANO_AUTH 마커 사이만 갈아 끼웁니다.
   (build_llano_ui.py 는 addr_hub 까지 다시 심어 분석기의 최신 허브를 되돌리므로,
    회원 잠금만 바꿀 때는 이 스크립트를 씁니다.)"""
import io, os
BASE = os.path.dirname(os.path.abspath(__file__))
START, END = "<!-- LLANO_AUTH_START -->", "<!-- LLANO_AUTH_END -->"
js = io.open(os.path.join(BASE, "src", "llano-auth.js"), encoding="utf-8").read()
block = START + "\n<script>\n/* LLANO — 회원·관리자 전용 잠금 (src/llano-auth.js) */\n" + js.rstrip("\n") + "\n</script>\n" + END
for name in ("index.html", "analyzer.html"):
    p = os.path.join(BASE, name)
    html = io.open(p, encoding="utf-8").read()
    i = html.find(START); j = html.find(END, i)
    assert i >= 0 and j > i, name
    html = html[:i] + block + html[j + len(END):]
    io.open(p, "w", encoding="utf-8").write(html)
    print(name, "auth", round(len(block)/1024), "KB · 전체", round(len(html)/1024), "KB")
