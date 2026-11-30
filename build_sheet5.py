#!/usr/bin/env python3
"""index.html 에 5종 자동계산 양식(nplsheet.js · diag5.js · diag5.css)을 인라인으로 심습니다.

    python3 build_sheet5.py

· 원본: real-estate-npl-pro/web/nplsheet.js · diag5.js (없으면 ./src/ 사본)
· index.html 의 <!-- SHEET5:START --> … <!-- SHEET5:END --> 사이를 새로 씁니다.
"""
from __future__ import annotations

import os

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
PRO = os.path.join(os.path.dirname(os.path.dirname(BASE)), "real-estate-npl-pro", "web")

MARK_START = "<!-- SHEET5:START -->"
MARK_END = "<!-- SHEET5:END -->"

INIT = r"""
(function () {
  var out = document.getElementById('dSheetOut');
  var input = document.getElementById('dSheetAddr');
  var types = document.getElementById('dTypes');
  if (!out || !types || !window.DIAG5) return;
  var cur = 'auction';
  function parse(v) {
    v = (v || '').trim();
    var isCase = /(타경|타채|타합)/.test(v) || /^\d{4}\s*[.\-]\s*\d{4,}$/.test(v);
    return { addr: isCase ? '' : v, caseNo: isCase ? v : '' };
  }
  function run(type, toggle) {
    cur = type || cur;
    var p = parse(input ? input.value : '');
    window.DIAG5.mount(out, { type: cur, addr: p.addr, caseNo: p.caseNo });
    if (toggle) {
      Array.prototype.forEach.call(types.querySelectorAll('button[data-type]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-type') === cur);
      });
    }
  }
  types.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-type]') : null;
    if (!b) return;
    run(b.getAttribute('data-type'), true);
  });
  if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(cur, true); } });
  window.DIAG5_RUN = run;
})();
"""


def read(path: str) -> str:
    with open(path, encoding="utf-8") as f:
        return f.read()


def pick(name: str) -> str:
    for p in (os.path.join(SRC, name), os.path.join(PRO, name)):
        if os.path.exists(p):
            return read(p)
    raise SystemExit(f"원본을 찾지 못했습니다: {name}")


def build() -> None:
    html_path = os.path.join(BASE, "index.html")
    html = read(html_path)
    css = pick("diag5.css")
    sheet = pick("nplsheet.js")
    diag = pick("diag5.js")

    block = "\n".join([
        MARK_START,
        '<style id="ds-style">\n' + css + "\n</style>",
        "<script>\n" + sheet + "\n</script>",
        "<script>\n" + diag + "\n</script>",
        "<script>\n" + INIT + "\n</script>",
        MARK_END,
    ])

    if MARK_START in html and MARK_END in html:
        head, rest = html.split(MARK_START, 1)
        _, tail = rest.split(MARK_END, 1)
        html = head + tail
    # </body> 가 스크립트 문자열 안에도 있어서, 문서의 마지막 것 앞에 넣습니다.
    cut = html.rfind("</body>")
    if cut < 0:
        raise SystemExit("index.html 에서 </body> 를 찾지 못했습니다")
    html = html[:cut] + block + "\n" + html[cut:]

    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"index.html · {len(html) / 1024:,.0f} KB (nplsheet {len(sheet)/1024:.0f}KB + diag5 {len(diag)/1024:.0f}KB)")


if __name__ == "__main__":
    build()
