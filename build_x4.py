#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""LLANO X4 주입 스크립트 — 2026-12-04
   index.html · analyzer.html 에
     ① 30% 맛보기 블러 잠금(LLANO_AUTH.gate 연동)
     ② 현장 임장 모드 + 음성 질문 / TTS  (src/llano_x4.js · css)
     ③ 고객 접수 서버 저장 훅(급매·담보·공동투자·24시 의뢰·정회원)
     ④ 관리자 실시간 접수함 탭  을 넣습니다.
   여러 번 실행해도 중복 삽입되지 않습니다.
   ※ build_plus_ui.py 는 절대 실행하지 않습니다(v2 디자인 보존).
"""
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
FILES = ["index.html", "analyzer.html"]
VER = "20261204e"

LINK = '<link rel="stylesheet" href="./src/llano_x4.css?v=%s">' % VER
SCRIPT = '<script src="./src/llano_x4.js?v=%s" defer></script>' % VER

GATE_OLD = """  function gate(feature) {
    if (isAuthorized()) return true;
"""
GATE_NEW = """  function gate(feature) {
    if (isAuthorized()) return true;
    /* LLANO X4 — 비회원에게 30% 맛보기(블러 잠금)를 보여 주려면 계산 실행은 허용하고 결과만 잠급니다. */
    if (global.LLANO_X4_GATE && global.LLANO_X4_GATE(feature)) return true;
"""

CLICK_OLD = """      var el = e.target && e.target.closest ? e.target.closest(GATE_SELECTOR) : null;
      if (!el) return;
      e.preventDefault();"""
CLICK_NEW = """      var el = e.target && e.target.closest ? e.target.closest(GATE_SELECTOR) : null;
      if (!el) return;
      /* LLANO X4 — 5종 계산·담보 한도·주소 조회는 비회원도 실행하고 결과를 블러 잠금합니다. */
      if (global.LLANO_X4_CLICK && global.LLANO_X4_CLICK(el)) return;
      e.preventDefault();"""

KEY_OLD = """      if (t.matches('#dSheetAddr,#c5Addr,#rights-addr,#hubAddr,#blAddr,input[type="text"][id$="Addr"],input[type="text"][id$="addr"]')) {
        e.preventDefault();"""
KEY_NEW = """      if (t.matches('#dSheetAddr,#c5Addr,#rights-addr,#hubAddr,#blAddr,input[type="text"][id$="Addr"],input[type="text"][id$="addr"]')) {
        if (global.LLANO_X4_CLICK && global.LLANO_X4_CLICK(t)) return;
        e.preventDefault();"""

INDEX_PATCHES = [
    # 24시 의뢰 · 정회원 신청 (applyForm)
    ("""    var list = getSubs(); list.unshift(s); setSubs(list);
    lastSub = s; showReceipt(s, false);""",
     """    var list = getSubs(); list.unshift(s); setSubs(list);
    /* x4-hook-apply · LLANO X4 — 외부 고객 접수도 서버 DB(llano-api /lead)에 저장 → 관리자 실시간 접수함 */
    try {
      if (window.LLANO_X4) window.LLANO_X4.pushLead(s.product === 'subscribe' ? 'member' : 'apply', {
        name: s.name, contact: s.contact, contactType: s.contactType, caseNo: s.caseNo,
        addr: s.caseNo, budget: s.budget, memo: s.memo, product: s.productName, amount: String(s.amount || '')
      }, { sheet: true });
    } catch (e) { /* 무시 */ }
    lastSub = s; showReceipt(s, false);""", "x4-hook-apply"),
    # 급매 등록
    ("""      QK.last = txt;
      showRcpt('bq', e.id, txt);""",
     """      QK.last = txt;
      try {
        if (window.LLANO_X4) window.LLANO_X4.pushLead('quick', { /* x4-hook-quick */
          name: '급매 ' + e.kind + ' · ' + (e.ctype || '매도인'), contact: e.contact, contactType: e.ctype,
          addr: e.region + ' ' + e.addr, amount: wonShort(e.price), memo: (e.memo ? e.memo + ' / ' : '') + '희망 급매가 ' + wonShort(e.price) + (e.market ? ' (시세 ' + wonShort(e.market) + ')' : '')
        }, { receipt: '#bqRcptId', body: '#bqRcptBody' });
      } catch (err) { /* 무시 */ }
      showRcpt('bq', e.id, txt);""", "x4-hook-quick"),
    # 담보 진단 상담
    ("""      showRcpt('bl', e.id, txt);
      form.reset();""",
     """      try {
        if (window.LLANO_X4) window.LLANO_X4.pushLead('loan', { /* x4-hook-loan */
          name: e.name, contact: e.phone, contactType: '휴대폰',
          amount: e.amount ? wonShort(e.amount) : '', memo: '부동산 ' + e.type + ' · 시세 ' + wonShort(e.price) + ' · 선순위 ' + wonShort(e.senior) + ' · 임차보증금 ' + wonShort(e.dep) + ' · 시기 ' + e.when + (e.memo ? ' / ' + e.memo : '')
        }, { receipt: '#blRcptId', body: '#blRcptBody' });
      } catch (err) { /* 무시 */ }
      showRcpt('bl', e.id, txt);
      form.reset();""", "x4-hook-loan"),
    # 공동투자 관심
    ("""      showRcpt('bc', e.id, txt);
      form.reset();""",
     """      try {
        if (window.LLANO_X4) window.LLANO_X4.pushLead('coinvest', { /* x4-hook-coinvest */
          name: e.name, contact: e.phone, contactType: '휴대폰', addr: e.region,
          amount: e.amount, memo: '관심 유형 ' + e.types.join(' · ') + (e.memo ? ' / ' + e.memo : '')
        }, { receipt: '#bcRcptId', body: '#bcRcptBody' });
      } catch (err) { /* 무시 */ }
      showRcpt('bc', e.id, txt);
      form.reset();""", "x4-hook-coinvest"),
]


def patch(path, is_index):
    orig = open(path, encoding="utf-8").read()
    s = orig
    changed = []

    if "llano_x4.css" not in s:
        s = s.replace("</head>", LINK + "\n</head>", 1)
        changed.append("css")
    if SCRIPT not in s:
        i = s.rfind("</body>")
        if i < 0:
            raise SystemExit("</body> 앵커를 찾지 못했습니다: " + path)
        s = s[:i] + SCRIPT + "\n" + s[i:]
        changed.append("js")

    if "LLANO_X4_GATE" not in s:
        if GATE_OLD not in s:
            raise SystemExit("gate 앵커를 찾지 못했습니다: " + path)
        s = s.replace(GATE_OLD, GATE_NEW, 1)
        changed.append("gate")

    if "LLANO_X4_CLICK && global.LLANO_X4_CLICK(el)" not in s:
        if CLICK_OLD not in s:
            raise SystemExit("bindGate 앵커를 찾지 못했습니다: " + path)
        s = s.replace(CLICK_OLD, CLICK_NEW, 1)
        changed.append("bindGate")

    if "LLANO_X4_CLICK && global.LLANO_X4_CLICK(t)" not in s:
        if KEY_OLD not in s:
            raise SystemExit("keydown 앵커를 찾지 못했습니다: " + path)
        s = s.replace(KEY_OLD, KEY_NEW, 1)
        changed.append("keydown")

    if is_index:
        for old, new, mk in INDEX_PATCHES:
            if mk in s:
                continue
            if old not in s:
                raise SystemExit("폼 훅 앵커를 찾지 못했습니다:\n" + old[:140])
            s = s.replace(old, new, 1)
            changed.append("hook:" + mk)

    if s != orig:
        shutil.copyfile(path, path + ".bak-x4")
        open(path, "w", encoding="utf-8").write(s)
    return changed


for f in FILES:
    p = os.path.join(ROOT, f)
    try:
        ch = patch(p, f == "index.html")
        print(f, "→", ", ".join(ch) if ch else "변경 없음")
    except SystemExit as e:
        print("!!", f, e)
        sys.exit(1)
print("완료 · 버전", VER)
