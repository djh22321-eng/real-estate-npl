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
# 2026-12-02 09:26 컴팩트 허브 레이아웃에서 상단 유틸바(src/llano_top_utils.js)를 뺐습니다. 다시 넣으려면 True 로 바꾸세요.
INCLUDE_TOP_UTILS = False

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
        <b>추천 물건 25건</b>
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

AO_HUB = """<section class="hub bpanel on" id="hub" data-bp="hub" role="tabpanel" aria-label="전체 섹터 허브">
  <div class="ao-banner">
    <div class="wrap ao-banner-in">
      <div class="ao-banner-l">
        <h1>경매 · 공매 · NPL · <em>담보한도</em>까지 한 화면에</h1>
        <p>추측 없이 공공데이터 사실만 · 도로명 주소 자동 변환 · 실시간 43,000건</p>
      </div>
      <div class="ao-banner-r">
        <a class="ao-b-btn" href="#board-s7" data-hubplay="1">🎬 36초 소개영상</a>
        <a class="ao-b-btn sub" href="#board-s7">💎 정회원 첫 달 1.9만</a>
      </div>
    </div>
  </div>

  <div class="wrap ao-main">
    <div class="ao-row1">
      <div class="ao-sbox" id="aoSearchBox">
        <div class="ao-stabs" role="tablist">
          <button type="button" class="ao-stab on" data-aotab="court">법원별검색</button>
          <button type="button" class="ao-stab" data-aotab="addr">주소별검색</button>
          <button type="button" class="ao-stab" data-aotab="case">사건번호검색</button>
        </div>
        <div class="ao-sbody">
          <div class="ao-spane on" data-aopane="court">
            <div class="ao-sline two">
              <select id="aoSido" aria-label="시도 선택">
                <option value="">전국 17개 시·도</option>
                <option value="11">서울특별시</option><option value="41">경기도</option><option value="28">인천광역시</option>
                <option value="26">부산광역시</option><option value="27">대구광역시</option><option value="30">대전광역시</option>
                <option value="31">울산광역시</option><option value="36">세종시</option><option value="51">강원도</option>
                <option value="43">충청북도</option><option value="44">충청남도</option><option value="52">전라북도</option>
                <option value="12">광주·전남</option><option value="47">경상북도</option><option value="48">경상남도</option><option value="50">제주도</option>
              </select>
              <input id="aoCourtQ" type="text" placeholder="단지명·동 이름 (선택)" aria-label="단지명 또는 동 이름">
              <button type="button" class="ao-sbtn" id="aoCourtGo">⚖️ 검색</button>
            </div>
            <div class="ao-chips">
              <button type="button" data-aocsido="11" data-aocq="아파트">서울 아파트</button>
              <button type="button" data-aocsido="" data-aocq="유찰">2회↑ 유찰</button>
              <button type="button" data-aocsido="28" data-aocq="부평구">인천 부평구</button>
              <button type="button" data-aocsido="41" data-aocq="아파트">경기 아파트</button>
            </div>
            <div class="ao-near-row">
              <button type="button" class="ao-near-btn n1" id="aoNearBtn">📍 내 주변 물건 바로 찾기</button>
              <button type="button" class="ao-near-btn n2" id="aoBrokerBtn">🏢 주변 부동산 중개소 찾기</button>
            </div>
          </div>

          <div class="ao-spane" data-aopane="addr">
            <div class="ao-sline">
              <input id="hubQ" type="text" placeholder="지번·도로명 주소 (예: 서울 강남구 테헤란로 152)" autocomplete="off" aria-label="주소 또는 사건번호">
              <button type="button" class="ao-sbtn" id="hubGo">🔎 검색</button>
            </div>
            <div class="ao-chips">
              <button type="button" data-hubq="서울 강남구 테헤란로 152">서울 테헤란로 152</button>
              <button type="button" data-hubq="인천 연수구 선학동 340 8동 502호">선학동 340 8동 502호</button>
              <button type="button" data-hubq="부산 해운대구 우동 1408">부산 우동 1408</button>
            </div>
          </div>

          <div class="ao-spane" data-aopane="case">
            <div class="ao-sline">
              <input id="aoCaseQ" type="text" placeholder="사건번호 입력 (예: 2025타경838, 2026타경344)" autocomplete="off" aria-label="사건번호">
              <button type="button" class="ao-sbtn" id="aoCaseGo">⚖️ 조회</button>
            </div>
            <div class="ao-chips">
              <button type="button" data-aocase="2025타경838">2025타경838</button>
              <button type="button" data-aocase="2026타경344">2026타경344</button>
              <button type="button" data-aocase="2026타경5279">2026타경5279</button>
            </div>
          </div>
        </div>
      </div>

      <div class="ao-q3" aria-label="핵심 조회">
        <a class="ao-qitem c1" href="#board-s8" data-sec="s8">
          <span class="ao-qic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M5 8h14M4 15l3-7 3 7H4zm10 0l3-7 3 7h-6zM8 21h8"/></svg></span>
          <b>경매검색</b>
          <span>전국 60개 법원</span>
          <em>열기 →</em>
        </a>
        <a class="ao-qitem c2" href="#board-s6" data-sec="s6">
          <span class="ao-qic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/></svg></span>
          <b>공매검색</b>
          <span>온비드 17시도</span>
          <em>열기 →</em>
        </a>
        <a class="ao-qitem c3" href="#board-s9" data-sec="s9">
          <span class="ao-qic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 7l9-4 9 4M8 12h8M8 16h5"/></svg></span>
          <b>NPL 5사</b>
          <span>물건조회 직통</span>
          <em>열기 →</em>
        </a>
      </div>
    </div>

    <div class="ao-icons" id="hubGrid" aria-label="전체 메뉴">
      <a class="ao-icon" style="--ac:#B91C1C;--bg:#FEF2F2" href="#board-s1" data-sec="s1"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 20V14M10 20V9M16 20V5M20 20H2"/></svg></i><b>추천물건 <span id="hubCount">44</span></b><span>저평가 리스트</span></a>
      <a class="ao-icon" style="--ac:#1E3A8A;--bg:#EFF6FF" href="#board-s2" data-sec="s2"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 10l7-6 7 6v8H3z"/><circle cx="17" cy="15" r="3.5"/><path d="M20 18l2 2"/></svg></i><b>주소·5종분석</b><span>팩트→자동계산</span></a>
      <a class="ao-icon" style="--ac:#C2410C;--bg:#FFF7ED" href="#board-s3" data-sec="s3"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg></i><b>급매 매칭</b><span>직거래 연결</span></a>
      <a class="ao-icon" style="--ac:#92400E;--bg:#FEFCE8" href="#board-s4" data-sec="s4"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z"/><path d="M9 12h6M10 9l2 6 2-6"/></svg></i><b>담보·자금</b><span>4단계 한도</span></a>
      <a class="ao-icon" style="--ac:#5B21B6;--bg:#F5F3FF" href="#board-s5" data-sec="s5"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="9" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 19c0-3 2.5-5 6-5s6 2 6 5M14 19c0-2 1.5-4 4-4s3 2 3 4"/></svg></i><b>공동투자</b><span>관심 접수</span></a>
      <a class="ao-icon" style="--ac:#0F766E;--bg:#F0FDFA" href="./analyzer.html" target="_blank" rel="noopener"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0"/></svg></i><b>RE:NPL Pro</b><span>A4 1장 리포트</span></a>
      <a class="ao-icon" style="--ac:#15803D;--bg:#F0FDF4" href="#board-s7" data-sec="s7"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg></i><b>서류·의뢰</b><span>혼자진행 5종</span></a>
      <a class="ao-icon" style="--ac:#1B6B2E;--bg:#F0FDF4" href="#board-s10" data-sec="s10"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-5h6v5"/><path d="M9 11h.01M15 11h.01M12 7v2"/></svg></i><b>아파트 실거래</b><span>전국·규모별 순위</span></a>
    </div>

    <div class="ao-bot2">
      <div class="ao-panel">
        <div class="ao-ph">
          <h3>🆕 오늘의 NEW 추천 물건 (<span id="hubNewCount">3</span>건)</h3>
          <a href="#board-s1" data-sec="s1">전체 <span id="hubDisc">-47.9%</span> · <span id="hubBest">+293.7%</span> 보기 →</a>
        </div>
        <div class="ao-plist">
          <a class="ao-prow" href="#board-s1" data-sec="s1"><div><b>경기 파주시 목동동 114-37 산내마을8단지 월드메르디앙 808동 7층 701호</b><small>2026타경61665 · 12/29 3차 · 최저 2억 825만 (-41%)</small></div><em>예상 +85.0%</em></a>
          <a class="ao-prow" href="#board-s1" data-sec="s1"><div><b>경기 고양시 일산서구 가좌동 1086 가좌마을6단지벽산 602동 3층 304호</b><small>2025타경63732 · 1/19 3차 · 최저 2억 1,560만 (-43%)</small></div><em>예상 +98.0%</em></a>
          <a class="ao-prow" href="#board-s1" data-sec="s1"><div><b>인천광역시 미추홀구 주안동 94-3 올레오아파트 304호</b><small>2023-0300-012423 · 1/21 12회 · 최저 8,100만 (-40%)</small></div><em>예상 +61.9%</em></a>
        </div>
      </div>

      <div class="ao-panel">
        <div class="ao-ph">
          <h3>📌 24시 분석 의뢰 · 서류 · 정회원</h3>
          <a href="#board-s7" data-sec="s7">전체 안내 →</a>
        </div>
        <div class="ao-plist">
          <a class="ao-prow" href="#apply" data-sec="s7"><div><b>24시 무인 분석 의뢰</b><small>사건번호·주소만 접수하면 즉시 접수증 발급</small></div><em style="color:#1E3A8A">접수하기 →</em></a>
          <a class="ao-prow" href="#selfserve" data-sec="s7"><div><b>(경매) 혼자진행 서류 5종</b><small>입찰표·위임장·공유자우선매수 등 바로 출력</small></div><em>서류 열기 →</em></a>
          <a class="ao-prow" href="#board-s7" data-sec="s7"><div><b>얼리버드 정회원 (월 19,000원)</b><small>전국 실시간 조회 · A4 1장 리포트 무제한</small></div><em style="color:#B45309">가입 안내 →</em></a>
        </div>
      </div>
    </div>

    <div class="ao-trust" aria-label="공식 데이터 연계 출처">
      <span><b>✓</b> 대법원·경매마당 전국 60개 법원</span>
      <span><b>✓</b> 한국자산관리공사 온비드 공매</span>
      <span><b>✓</b> 국토교통부 실거래가·건축물대장</span>
      <span><b>✓</b> 행정안전부 도로명주소 공식 API</span>
    </div>

    <p class="hub-foot-note" style="margin-top:8px">※ 모든 수치는 법원 매각공고·국토부 실거래가·건축물대장을 바탕으로 한 <b>추정치</b>이며, 법률 대리·중개·투자자문이 아닙니다.</p>
  </div>
</section>"""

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
        <div><b>공개</b><span>목록 조회</span></div>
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
            + read("src/court_search.js").rstrip("\n") + "\n"
            + (read("src/llano_top_utils.js").rstrip("\n") if (INCLUDE_TOP_UTILS and os.path.exists("src/llano_top_utils.js")) else "") + "\n</script>\n"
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
    // 옥션원 스타일 3탭 검색창 동작 연결
    var sbox = document.getElementById('aoSearchBox');
    if (sbox && !sbox.dataset.wired) {
      sbox.dataset.wired = '1';
      Array.prototype.forEach.call(sbox.querySelectorAll('.ao-stab'), function (tb) {
        tb.addEventListener('click', function () {
          var k = tb.getAttribute('data-aotab');
          Array.prototype.forEach.call(sbox.querySelectorAll('.ao-stab'), function (x) { x.classList.toggle('on', x === tb); });
          Array.prototype.forEach.call(sbox.querySelectorAll('.ao-spane'), function (p) { p.classList.toggle('on', p.getAttribute('data-aopane') === k); });
        });
      });
      var runCourt = function (sido, q) {
        location.hash = '#board-s8';
        setTimeout(function () {
          var sEl = document.getElementById('cfSido');
          var qEl = document.getElementById('cfQ');
          if (sEl && sido !== undefined) sEl.value = sido;
          if (qEl && q !== undefined) qEl.value = q;
          if (window.CourtSearch && window.CourtSearch.search) window.CourtSearch.search();
        }, 120);
      };
      var cg = document.getElementById('aoCourtGo');
      if (cg) cg.addEventListener('click', function () {
        var s = document.getElementById('aoSido');
        var q = document.getElementById('aoCourtQ');
        runCourt(s ? s.value : '', q ? q.value.trim() : '');
      });
      var cq = document.getElementById('aoCourtQ');
      if (cq) cq.addEventListener('keydown', function (e) { if (e.key === 'Enter' && cg) cg.click(); });
      Array.prototype.forEach.call(sbox.querySelectorAll('[data-aocsido]'), function (b) {
        b.addEventListener('click', function () { runCourt(b.getAttribute('data-aocsido') || '', b.getAttribute('data-aocq') || ''); });
      });
      var kg = document.getElementById('aoCaseGo');
      if (kg) kg.addEventListener('click', function () {
        var kq = document.getElementById('aoCaseQ');
        runCourt('', kq ? kq.value.trim() : '');
      });
      var kqEl = document.getElementById('aoCaseQ');
      if (kqEl) kqEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' && kg) kg.click(); });
      Array.prototype.forEach.call(sbox.querySelectorAll('[data-aocase]'), function (b) {
        b.addEventListener('click', function () { runCourt('', b.getAttribute('data-aocase') || ''); });
      });
      var nb = document.getElementById('aoNearBtn');
      if (nb) nb.addEventListener('click', function () {
        location.hash = '#board-s1';
        setTimeout(function () {
          var b = document.getElementById('nearBtn') || document.querySelector('[data-near], .near-btn');
          if (b && b.click) b.click();
        }, 180);
      });
      var bb = document.getElementById('aoBrokerBtn');
      if (bb) bb.addEventListener('click', function () {
        location.hash = '#board-s1';
        setTimeout(function () {
          var b = document.getElementById('nearBrokerBtn') || document.querySelector('[data-broker]');
          if (b && b.click) b.click();
          else window.open('https://map.naver.com/p/search/' + encodeURIComponent('내 주변 공인중개사'), '_blank', 'noopener');
        }, 180);
      });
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
    # (1) #hub 섹션을 옥션원 스타일 1화면 푸른 초원 허브로 교체
    hub_s = html.find('<section class="hub bpanel on" id="hub"')
    hub_e = html.find('<!-- SECTORS:HUB:END -->')
    if hub_s >= 0 and hub_e > hub_s:
        html = html[:hub_s] + AO_HUB + "\n" + html[hub_e:]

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

    # (4-1) 상단 섹터 탭에 s10(아파트 실거래) 추가 — 2026-12-04 라이브 #bdNav 와 어긋나지 않게 맞춰 둡니다.
    if 'class="bdnav-t" data-bp="s10"' not in html:
        anchor10 = """    <button type="button" class="bdnav-t" data-bp="s7" role="tab" aria-selected="false" aria-controls="promo">"""
        add10 = """    <button type="button" class="bdnav-t" data-bp="s10" role="tab" aria-selected="false" aria-controls="board-s10">
      <span class="bdnav-ic" aria-hidden="true">🏙️</span>
      <span class="bdnav-tx"><b>아파트 실거래</b><small>규모별 순위</small></span>
    </button>
"""
        html = html.replace(anchor10, add10 + anchor10, 1)

    # (5) 섹터 목록·해시 등록
    html = html.replace(
        "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7'];",
        "var SEC = ['hub', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];", 1)
    # 아래 세 치환은 한 번만 들어가야 합니다. 이미 있으면 건너뛰어 중복 줄이 쌓이지 않게 합니다.
    if "s8: '전국 법원경매 실시간', s9: 'NPL 5대 회사 물건 조회'" not in html:
        html = html.replace(
            "s4: '담보 한도·자금 연결', s5: '공동투자 관심', s6: '제휴 중개사·온비드', s7: '소개영상·정회원·서류·의뢰'",
            "s4: '담보 한도·자금 연결', s5: '공동투자 관심', s6: '제휴 중개사·온비드', s7: '소개영상·정회원·서류·의뢰',\n"
            "    s8: '전국 법원경매 실시간', s9: 'NPL 5대 회사 물건 조회'", 1)
    if "s8: '#board-s8', s9: '#board-s9'" not in html:
        html = html.replace(
            "s4: '#board-s4', s5: '#board-s5', s6: '#board-s6', s7: '#board-s7'",
            "s4: '#board-s4', s5: '#board-s5', s6: '#board-s6', s7: '#board-s7',\n"
            "    s8: '#board-s8', s9: '#board-s9'", 1)
    if "'board-s8': 's8', 'court': 's8', 'auction': 's8', 'madangs': 's8'" not in html:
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
