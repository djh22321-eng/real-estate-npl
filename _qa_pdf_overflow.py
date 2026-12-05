#!/usr/bin/env python3
"""PDF 넘침 자동 점검 — 용지 오른쪽/아래 여백을 넘어간 텍스트 줄을 찾습니다.

    python3 _qa_pdf_overflow.py <pdf> [<pdf> ...]
"""
from __future__ import annotations

import sys

import pymupdf

MM = 72 / 25.4


def main() -> None:
    bad = 0
    for path in sys.argv[1:]:
        doc = pymupdf.open(path)
        print(f"== {path} ({doc.page_count}p)")
        for pno, page in enumerate(doc, 1):
            w, h = page.rect.width, page.rect.height
            limit_r = w - 3 * MM      # 용지 오른쪽 3mm 안쪽까지 들어와야 안전(프린터 여백)
            limit_b = h - 4 * MM
            over = []
            for blk in page.get_text("dict")["blocks"]:
                for line in blk.get("lines", []):
                    x0, y0, x1, y1 = line["bbox"]
                    txt = "".join(sp["text"] for sp in line["spans"]).strip()
                    if not txt:
                        continue
                    if x1 > limit_r or x0 < 3 * MM or y1 > limit_b:
                        over.append((round(x1, 1), txt[:60]))
            if over:
                bad += len(over)
                print(f"   p{pno}: {len(over)}줄 넘침")
                for x, t in over[:5]:
                    print(f"      x1={x} > {limit_r:.0f}  {t}")
        doc.close()
    print("넘침 줄 합계:", bad)


if __name__ == "__main__":
    main()
