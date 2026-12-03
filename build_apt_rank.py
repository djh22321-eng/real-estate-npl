#!/usr/bin/env python3
"""LLANO — 전국 아파트 지역·단지규모별 실거래가 순위 검색 화면을 심습니다.

    python3 build_apt_rank.py          # index.html · analyzer.html 둘 다 반영

· src/apt_rank.css · src/apt_rank.js → 두 파일의 <!-- APT_RANK_START/END --> 사이에 삽입
· index.html
    - 첫 화면 `.ao-icons(#hubGrid)` 에 8번째 아이콘 「🏢 아파트 실거래」(4×2 배열)
    - 섹터 `#board-s10`(data-bp=s10) + `#aptRankHost`
    - 섹터 전환 배열(SEC·SEC_NAME·SEC_HASH·SEC_ALIAS)에 s10 등록
· analyzer.html
    - 좌측 메뉴 「찾기」 그룹에 `🏢 전국 아파트 실거래` 버튼(data-view=aptrank)
    - `#view-aptrank` + `#aptRankHost2`, VIEW_META·HEAD 항목

※ build_plus_ui.py 는 analyzer.html 딥그린 테마를 되돌릴 수 있어 이 스크립트에서는 돌리지 않습니다.
   (build_plus_ui.py 를 다시 돌린 뒤에는 이 스크립트를 한 번 더 실행하세요 — 여러 번 돌려도 같은 결과)
"""
from __future__ import annotations

import io
import os

BASE = os.path.dirname(os.path.abspath(__file__))
START = "<!-- APT_RANK_START -->"
END = "<!-- APT_RANK_END -->"

ICON = (
    '      <a class="ao-icon" style="--ac:#1B6B2E;--bg:#F0FDF4" href="#board-s10" data-sec="s10">'
    '<i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">'
    '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-5h6v5"/><path d="M9 11h.01M15 11h.01M12 7v2"/></svg></i>'
    '<b>아파트 실거래</b><span>전국·규모별 순위</span></a>\n'
)

SECTION = """
<!-- ==================== 섹터 10 : 전국 아파트 실거래 순위 ==================== -->
<section class="sec bpanel" id="board-s10" data-bp="s10" role="tabpanel" aria-label="전국 아파트 실거래가 순위 검색">
  <div class="wrap">
    <div class="apt-rank-host" id="aptRankHost"></div>
  </div>
</section>
"""

ANALYZER_VIEW = """      <section class="view hidden" id="view-aptrank">
        <div class="apt-rank-host" id="aptRankHost2"></div>
      </section>
"""

ANALYZER_NAV = (
    '        <button data-view="aptrank">'
    '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'
    '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-5h6v5"/></svg>'
    '🏢 전국 아파트 실거래</button>\n'
)

BOOT = """<script>
(function () {
  function boot() {
    if (!window.AptRank) return;
    var hosts = document.querySelectorAll('.apt-rank-host');
    for (var i = 0; i < hosts.length; i++) {
      var h = hosts[i];
      if (!h.__apr) window.AptRank.mount(h);
      if (String(location.hash || '').indexOf('#board-s10') === 0) window.AptRank.open(h);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', function () { setTimeout(boot, 80); });
})();
</script>
"""


def read(p: str) -> str:
    with io.open(os.path.join(BASE, p), encoding="utf-8") as f:
        return f.read()


def write(p: str, s: str) -> None:
    with io.open(os.path.join(BASE, p), "w", encoding="utf-8") as f:
        f.write(s)


def block() -> str:
    css = read("src/apt_rank.css")
    js = read("src/apt_rank.js")
    return (START + "\n<style id=\"apt-rank-style\">\n/* LLANO — 전국 아파트 실거래 순위 (src/apt_rank.css) */\n"
            + css.rstrip("\n") + "\n</style>\n<script>\n/* LLANO — 전국 아파트 실거래 순위 (src/apt_rank.js) */\n"
            + js.rstrip("\n") + "\n</script>\n" + BOOT + END)


def inject_block(html: str) -> str:
    b = block()
    i = html.find(START)
    if i >= 0:
        j = html.find(END, i)
        if j < 0:
            raise SystemExit("APT_RANK_END 마커가 없습니다.")
        return html[:i] + b + html[j + len(END):]
    k = html.rfind("</body>")
    if k < 0:
        raise SystemExit("</body> 를 찾지 못했습니다.")
    return html[:k] + b + "\n" + html[k:]


def patch_index(html: str) -> str:
    # (1) 첫 화면 8번째 아이콘 — .ao-icons(#hubGrid) 안 마지막 </div> 앞에 넣습니다.
    if 'href="#board-s10"' not in html:
        hs = html.find('<div class="ao-icons" id="hubGrid"')
        if hs < 0:
            raise SystemExit("hubGrid(.ao-icons) 를 찾지 못했습니다.")
        close = html.find("    </div>", hs)
        if close < 0:
            raise SystemExit("hubGrid 닫는 태그를 찾지 못했습니다.")
        html = html[:close] + ICON + html[close:]

    # (2) 섹터 s10 — board-s9 섹션이 끝난 바로 뒤
    if 'id="board-s10"' not in html:
        a = html.find('id="board-s9"')
        if a < 0:
            raise SystemExit("board-s9 섹션을 찾지 못했습니다.")
        b = html.find("</section>", a)
        if b < 0:
            raise SystemExit("board-s9 닫는 태그를 찾지 못했습니다.")
        b += len("</section>")
        html = html[:b] + SECTION + html[b:]

    # (3) 섹터 전환 배열에 s10 등록
    old = "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];"
    if "'s10'" not in old and old in html:
        html = html.replace(old, "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10'];", 1)
    if "s10: '전국 아파트 실거래 순위'" not in html:
        html = html.replace(
            "    s8: '전국 법원경매 실시간', s9: 'NPL 5대 회사 물건 조회'",
            "    s8: '전국 법원경매 실시간', s9: 'NPL 5대 회사 물건 조회',\n    s10: '전국 아파트 실거래 순위'", 1)
    if "s10: '#board-s10'" not in html:
        html = html.replace(
            "    s8: '#board-s8', s9: '#board-s9'",
            "    s8: '#board-s8', s9: '#board-s9',\n    s10: '#board-s10'", 1)
    if "'board-s10': 's10'" not in html:
        html = html.replace(
            "    'board-s9': 's9', 'npl5': 's9', 'npl-companies': 's9'",
            "    'board-s9': 's9', 'npl5': 's9', 'npl-companies': 's9',\n"
            "    'board-s10': 's10', 'aptrank': 's10', 'apt-rank': 's10', 'apt': 's10'", 1)
    return html


def patch_analyzer(html: str) -> str:
    # (1) 좌측 메뉴 — 「찾기」 그룹의 '통합 검색' 버튼 뒤
    if 'data-view="aptrank"' not in html:
        anchor = ('        <button data-view="search"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
                  'stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>통합 검색</button>\n')
        if anchor not in html:
            raise SystemExit("analyzer.html 좌측 메뉴 '통합 검색' 버튼을 찾지 못했습니다.")
        html = html.replace(anchor, anchor + ANALYZER_NAV, 1)

    # (2) 화면(view)
    if 'id="view-aptrank"' not in html:
        anchor = '      <section class="view hidden" id="view-settings">'
        if anchor not in html:
            raise SystemExit("analyzer.html view-settings 를 찾지 못했습니다.")
        html = html.replace(anchor, ANALYZER_VIEW + anchor, 1)

    # (3) 화면 제목·툴헤더
    if 'aptrank: [' not in html:
        html = html.replace(
            "    dashboard: ['대시보드', '등록한 물건의 권리·수익·위험을 한눈에'],",
            "    dashboard: ['대시보드', '등록한 물건의 권리·수익·위험을 한눈에'],\n"
            "    aptrank: ['🏢 전국 아파트 실거래 순위', '지역·단지규모별 실거래가 순위 → 클릭 한 번으로 5종 분석'],", 1)
    if 'aptrank: [\'전국 아파트 실거래 순위\'' not in html:
        html = html.replace(
            "    dashboard: ['대시보드', '등록한 물건의 권리·수익·위험을 한눈에', '📋'],",
            "    dashboard: ['대시보드', '등록한 물건의 권리·수익·위험을 한눈에', '📋'],\n"
            "    aptrank: ['전국 아파트 실거래 순위', '지역·단지규모별 실거래가 순위 → 5종 분석 연결', '🏢'],", 1)
    return html


def main() -> None:
    html = read("index.html")
    n0 = html.count('id="board-s10"')
    html = patch_index(html)
    html = inject_block(html)
    write("index.html", html)
    print(f"index.html · s10 아이콘·섹터 · 전체 {len(html) / 1024:,.0f}KB (s10 {n0}→{html.count(chr(34) + 'board-s10' + chr(34))})")

    html = read("analyzer.html")
    html = patch_analyzer(html)
    html = inject_block(html)
    write("analyzer.html", html)
    print(f"analyzer.html · 좌측 메뉴·화면 · 전체 {len(html) / 1024:,.0f}KB")


if __name__ == "__main__":
    main()
