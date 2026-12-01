#!/usr/bin/env python3
"""LLANO — 메인 허브 진입 카드 · 전국 법원경매 실시간 조회 · NPL 5대 회사 패널을 심습니다.

    python3 build_plus_ui.py

· src/llano_plus.css  → index.html · analyzer.html  (가독성·카드 스타일)
· src/court_search.js → index.html · analyzer.html  (경매마당 조회 · NPL 5사 링크)
· index.html : 첫 화면 진입 카드 9개 · 오늘의 NEW 목록 → 숫자 요약 · 섹터 s8(법원경매) · s9(NPL 5사)
· analyzer.html : NPL 화면 상단에 NPL 5대 회사 물건 조회 카드
여러 번 돌려도 같은 결과가 되도록 표시(marker) 사이만 갈아 끼웁니다.
"""
from __future__ import annotations

import io
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
VER = "20261201b"

START = "<!-- LLANO_PLUS_START -->"
END = "<!-- LLANO_PLUS_END -->"


def read(p: str) -> str:
    with io.open(os.path.join(BASE, p), encoding="utf-8") as f:
        return f.read()


def write(p: str, s: str) -> None:
    with io.open(os.path.join(BASE, p), "w", encoding="utf-8") as f:
        f.write(s)


HUB_CARDS = """    <div class="hub-tools" id="hubGrid">
      <a class="hub-tcard t1" href="#board-s8" data-sec="s8">
        <span class="hub-tcard-ic">⚖️</span>
        <b>전국 법원경매 실시간 조회</b>
        <span class="hub-tcard-tag">법원 · 지역 · 사건번호로 전국 진행 물건</span>
        <em>바로 조회 →</em>
      </a>
      <a class="hub-tcard t2" href="#board-s6" data-sec="s6">
        <span class="hub-tcard-ic">🏛️</span>
        <b>온비드 공매 실시간 조회</b>
        <span class="hub-tcard-tag">전국 17개 시·도 공매 물건</span>
        <em>바로 조회 →</em>
      </a>
      <a class="hub-tcard t3" href="#board-s9" data-sec="s9">
        <span class="hub-tcard-ic">🏦</span>
        <b>NPL 5대 회사 물건 조회</b>
        <span class="hub-tcard-tag">유암코 · 우리금융F&amp;I · 하나F&amp;I · 대신F&amp;I · 키움F&amp;I</span>
        <em>바로 조회 →</em>
      </a>
      <a class="hub-tcard t4" href="#board-s2" data-sec="s2">
        <span class="hub-tcard-ic">🔍</span>
        <b>주소·사건번호 팩트 조회</b>
        <span class="hub-tcard-tag">건축물대장 · 실거래 실측 → 5종 분석</span>
        <em>5종 분석 →</em>
      </a>
      <a class="hub-tcard t5" href="#board-s1" data-sec="s1">
        <span class="hub-tcard-ic">🎯</span>
        <b>추천 물건 16건</b>
        <span class="hub-tcard-tag">시세 대비 저평가 경매·공매·급매</span>
        <em>목록 열기 →</em>
      </a>
      <a class="hub-tcard t6" href="#board-s3" data-sec="s3">
        <span class="hub-tcard-ic">🔥</span>
        <b>급매 매칭</b>
        <span class="hub-tcard-tag">투자자 직거래 연결</span>
        <em>급매 보드 →</em>
      </a>
      <a class="hub-tcard t7" href="#board-s4" data-sec="s4">
        <span class="hub-tcard-ic">💰</span>
        <b>담보·자금 한도</b>
        <span class="hub-tcard-tag">1금융 · 2금융 · 브릿지 한도 진단</span>
        <em>한도 조회 →</em>
      </a>
      <a class="hub-tcard t8" href="#board-s5" data-sec="s5">
        <span class="hub-tcard-ic">🤝</span>
        <b>공동투자</b>
        <span class="hub-tcard-tag">관심만 먼저 접수</span>
        <em>관심 접수 →</em>
      </a>
      <a class="hub-tcard t9" href="./analyzer.html" target="_blank" rel="noopener">
        <span class="hub-tcard-ic">🧮</span>
        <b>RE:NPL Pro 계산기</b>
        <span class="hub-tcard-tag">9개 분석 화면 · A4 1장 리포트</span>
        <em>계산기 열기 →</em>
      </a>
    </div>"""

HUB_NEWLINE = """    <div class="hub-newline" id="hubNewline">
      <b>🆕 오늘의 NEW <span id="hubNewCount">3</span>건</b>
      <span>새로 올라온 물건은 <b>추천 물건</b> 화면 맨 앞에 붙어 있습니다.</span>
      <a href="#board-s1" data-sec="s1">추천 물건에서 보기 →</a>
    </div>"""

SECTION_S8 = """
<!-- ==================== 섹터 8 : 전국 법원경매 실시간 조회 ==================== -->
<section class="sec bpanel" id="board-s8" data-bp="s8" role="tabpanel" aria-label="전국 법원경매 실시간 조회">
  <div class="wrap">
    <div class="ph-head">
      <div class="ph-lead">
        <span class="ph-eyebrow"><i></i>대법원 법원경매정보 · 실시간</span>
        <h1>⚖️ 전국 법원경매 <em>실시간 조회</em> <span class="hl">17개 시·도</span></h1>
      </div>
      <div class="ph-stats" aria-label="안내">
        <div><b>전국</b><span>60개 법원</span></div>
        <div><b>실시간</b><span>법원경매정보</span></div>
        <div><b>30분</b><span>캐시 갱신</span></div>
        <div><b>무료</b><span>목록 조회</span></div>
      </div>
    </div>
    <div class="cf-wrap" id="cfHost"></div>
    <p class="npl5-foot" style="margin-top:14px">※ 감정가·최저가·유찰 횟수·매각기일은 대법원 법원경매정보를 정리한 <b>경매마당</b> 자료입니다.
      기일 전 변경·취하가 있으니 입찰 전 법원 공고로 다시 확인하세요. 권리분석·경매배당 계산은 <b>RE:NPL Pro</b>에서 이어집니다.</p>
  </div>
</section>

<!-- ==================== 섹터 9 : NPL 5대 회사 물건 조회 ==================== -->
<section class="sec bpanel" id="board-s9" data-bp="s9" role="tabpanel" aria-label="NPL 5대 회사 물건 조회">
  <div class="wrap">
    <div class="ph-head">
      <div class="ph-lead">
        <span class="ph-eyebrow"><i></i>NPL 담보물건 직통</span>
        <h1>🏦 NPL 5대 회사 <em>물건 조회</em></h1>
      </div>
      <div class="ph-stats" aria-label="안내">
        <div><b>5개사</b><span>자산관리회사</span></div>
        <div><b>직통</b><span>물건 조회 페이지</span></div>
        <div><b>감정가</b><span>목록 공개</span></div>
        <div><b>24/7</b><span>언제든 조회</span></div>
      </div>
    </div>
    <div id="npl5Host"></div>
  </div>
</section>
"""


def style_block() -> str:
    css = read("src/llano_plus.css")
    return (START + "\n<style id=\"llano-plus-style\">\n/* LLANO — 가독성·카드 테마 (src/llano_plus.css) */\n"
            + css.rstrip("\n") + "\n</style>\n<script>\n/* LLANO — 법원경매 실시간 조회 · NPL 5대 회사 (src/court_search.js) */\n"
            + read("src/court_search.js").rstrip("\n") + "\n</script>\n"
            + """<script>
(function () {
  function boot() {
    document.body.classList.add('ll-plus');
    var c = document.getElementById('cfHost');
    if (c && window.CourtSearch) window.CourtSearch.mount(c);
    var n = document.getElementById('npl5Host');
    if (n && window.CourtSearch) window.CourtSearch.mountNpl5(n);
    var badge = document.getElementById('hubNewCount');
    if (badge) {
      var box = document.getElementById('hubNewList');
      if (box && box.children.length) badge.textContent = String(box.children.length);
    }
    // 모바일·단독 HTML 뷰어에서도 [data-sec] 카드 클릭이 빠짐없이 섹터를 열도록 안전 보강
    if (!document.body.dataset.llSecFallback) {
      document.body.dataset.llSecFallback = '1';
      document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[data-sec],button[data-bp]') : null;
        if (!a) return;
        var bp = a.getAttribute('data-sec') || a.getAttribute('data-bp');
        if (!bp) return;
        setTimeout(function () {
          if (document.body.getAttribute('data-sec') !== bp) {
            document.body.setAttribute('data-sec', bp);
            Array.prototype.forEach.call(document.querySelectorAll('.bpanel'), function (p) {
              p.classList.toggle('on', p.getAttribute('data-bp') === bp);
            });
            Array.prototype.forEach.call(document.querySelectorAll('.bdnav-t'), function (b) {
              var on = b.getAttribute('data-bp') === bp;
              b.classList.toggle('on', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            var onP = document.querySelector('.bpanel.on');
            if (onP && onP.scrollIntoView) onP.scrollIntoView({ behavior: 'auto', block: 'start' });
          }
        }, 40);
      }, false);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', function () { setTimeout(boot, 60); });
})();
</script>
""" + END)


def replace_between(html: str, start: str, end: str, block: str) -> str:
    i = html.find(start)
    if i < 0:
        raise SystemExit("마커 없음: " + start)
    j = html.find(end, i)
    if j < 0:
        raise SystemExit("마커 없음: " + end)
    return html[:i] + block + html[j + len(end):]


def patch_index(html: str) -> str:
    # (1) 허브 진입 카드 9개
    if "hub-tcard t7" not in html:
        i = html.index('<div class="hub-tools" id="hubGrid">')
        j = html.index('<div class="hub-more">')
        # hub-tools 닫는 </div> 는 hub-more 바로 앞
        html = html[:i] + HUB_CARDS + "\n\n    " + html[j:]

    # (2) 오늘의 NEW 목록 → 숫자 요약 한 줄
    if 'id="hubNewline"' not in html:
        i = html.index('<div class="hub-new" id="hubNew">')
        j = html.index('<p class="hub-foot-note">')
        html = html[:i] + HUB_NEWLINE + "\n\n    " + html[j:]

    # (3) 섹터 s8 · s9
    if 'id="board-s8"' not in html:
        mark = "<!-- SECTORS:HUB:END -->"
        k = html.index(mark) + len(mark)
        html = html[:k] + "\n" + SECTION_S8 + html[k:]

    # (4) 상단 섹터 탭에 s8 · s9 추가
    if 'class="bdnav-t" data-bp="s8"' not in html:
        anchor = """    <button type="button" class="bdnav-t" data-bp="s7" role="tab" aria-selected="false" aria-controls="promo">"""
        add = """    <button type="button" class="bdnav-t" data-bp="s8" role="tab" aria-selected="false" aria-controls="board-s8">
      <span class="bdnav-ic" aria-hidden="true">⚖️</span>
      <span class="bdnav-tx"><b>법원경매 실시간</b><small>전국 60개 법원</small></span>
    </button>
    <button type="button" class="bdnav-t" data-bp="s9" role="tab" aria-selected="false" aria-controls="board-s9">
      <span class="bdnav-ic" aria-hidden="true">🏦</span>
      <span class="bdnav-tx"><b>NPL 5대 회사</b><small>물건 조회 직통</small></span>
    </button>
"""
        html = html.replace(anchor, add + anchor, 1)

    # (5) 섹터 목록·해시 등록
    html = html.replace(
        "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7'];",
        "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];", 1)
    html = html.replace(
        "s4: '담보 한도·자금 연결', s5: '공동투자 관심', s6: '제휴 중개사·온비드', s7: '소개영상·정회원·서류·의뢰'",
        "s4: '담보 한도·자금 연결', s5: '공동투자 관심', s6: '제휴 중개사·온비드', s7: '소개영상·정회원·서류·의뢰',\n"
        "    s8: '전국 법원경매 실시간', s9: 'NPL 5대 회사 물건 조회'", 1)
    html = html.replace(
        "s4: '#board-s4', s5: '#board-s5', s6: '#board-s6', s7: '#board-s7'",
        "s4: '#board-s4', s5: '#board-s5', s6: '#board-s6', s7: '#board-s7',\n"
        "    s8: '#board-s8', s9: '#board-s9'", 1)
    html = html.replace(
        "'apply': 's7', 'faq': 's7', 'segments': 's7', 'docs': 's7', 'earlybird': 's7'",
        "'apply': 's7', 'faq': 's7', 'segments': 's7', 'docs': 's7', 'earlybird': 's7',\n"
        "    'board-s8': 's8', 'court': 's8', 'auction': 's8', 'madangs': 's8',\n"
        "    'board-s9': 's9', 'npl5': 's9', 'npl-companies': 's9'", 1)

    # (6) 첫 화면 빠른 메뉴에 법원경매·NPL 링크
    html = html.replace(
        '<a href="#board-s6" data-sec="s6">',
        '<a href="#board-s8" data-sec="s8">⚖️ 법원경매 실시간</a>\n      <a href="#board-s9" data-sec="s9">🏦 NPL 5대 회사</a>\n      <a href="#board-s6" data-sec="s6">', 1)
    return html


def patch_analyzer(html: str) -> str:
    if 'id="npl5Host"' not in html:
        anchor = '<section class="view hidden" id="view-npl">'
        add = (anchor + "\n        <div class=\"card\" style=\"margin-bottom:14px\">\n"
               "          <div class=\"card-head\"><h3>🏦 NPL 5대 회사 물건 조회</h3>"
               "<span class=\"chip\">물건 조회 직통</span></div>\n"
               "          <div class=\"panel-body\"><div id=\"npl5Host\"></div></div>\n"
               "        </div>")
        html = html.replace(anchor, add, 1)

    # '경매·배당' 링크로 들어온 경우 권리분석으로 끌고 가지 않습니다.
    html = html.replace(
        "const wantRights = sp.get('view') === 'rights' || hash === 'rights' || !!sp.get('addr');",
        "const wantRights = (sp.get('view') === 'rights' || hash === 'rights' || !!sp.get('addr'))\n"
        "        && sp.get('view') !== 'auction' && sp.get('view') !== 'npl';", 1)
    return html


def main() -> None:
    block = style_block()

    # ---- index.html
    p = os.path.join(BASE, "index.html")
    html = read("index.html")
    html = patch_index(html)
    if START in html and END in html:
        html = replace_between(html, START, END, block)
    else:
        k = html.rfind("</body>")
        html = html[:k] + block + "\n" + html[k:]
    write("index.html", html)
    print(f"index.html · 진입카드·법원경매·NPL5 · 전체 {len(html) / 1024:,.0f}KB")

    # ---- analyzer.html
    html = read("analyzer.html")
    html = patch_analyzer(html)
    if START in html and END in html:
        html = replace_between(html, START, END, block)
    else:
        k = html.rfind("</body>")
        html = html[:k] + block + "\n" + html[k:]
    write("analyzer.html", html)
    print(f"analyzer.html · NPL5 패널 · 전체 {len(html) / 1024:,.0f}KB")


if __name__ == "__main__":
    main()
