#!/usr/bin/env python3
"""analyzer.html 의 5종 자동계산(diag5) 스크립트를 src/diag5.js 최신본으로 바꿔 심습니다.

    python3 build_diag5.py

· analyzer.html 은 build_standalone 결과에 여러 패치가 얹힌 파일이라 통째로 다시 만들지 않고,
  diag5 블록만 새로 갈아 끼웁니다.
· <script>/* LLANO — 주소·사건번호 1초 원스톱 진단 … */</script> 구간을 찾아 교체합니다.
"""
from __future__ import annotations

import io
import os

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src", "diag5.js")

START = "<script>\n/* LLANO — 주소·사건번호 1초 원스톱 진단"
END = "\n</script>"


def main() -> None:
    diag = io.open(SRC, encoding="utf-8").read().rstrip("\n")
    for name in ("analyzer.html", "index.html"):
        path = os.path.join(BASE, name)
        if not os.path.exists(path):
            continue
        html = io.open(path, encoding="utf-8").read()
        i = html.index(START)
        j = html.index(END, i)
        new = "<script>\n" + diag + END
        html = html[:i] + new + html[j + len(END):]
        io.open(path, "w", encoding="utf-8").write(html)
        print(f"{name} · diag5 {len(diag) / 1024:.0f}KB 반영 · 전체 {len(html) / 1024:,.0f} KB")


if __name__ == "__main__":
    main()
