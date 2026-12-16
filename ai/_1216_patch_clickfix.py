#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 — 줄 안의 글자(이름·번호)를 눌러도 그 줄의 버튼으로 인식되게 수정.
   (span 에 getAttribute 가 있어 클릭 대상을 잘못 잡던 문제 — 위로 올라가며 찾습니다)
"""
import io

j = io.open('app.js', encoding='utf-8').read()
assert 'pickUp(' not in j

# ── 공통 헬퍼 (callPicker 앞) ────────────────────────────────────
anchor = "    function callPicker(media, tab) {"
helper = """    /* 눌린 요소에서 위로 올라가며 지정한 data-속성을 찾습니다(이름·번호 글자를 눌러도 줄 전체 클릭) */
    function pickUp(el, root, name) {
      var t = el;
      while (t && t !== root && t.nodeType === 1) {
        if (t.getAttribute && t.getAttribute(name) !== null) return t;
        t = t.parentNode;
      }
      return null;
    }
"""
assert anchor in j
j = j.replace(anchor, helper + anchor, 1)

# ──① 전화 시트 목록 클릭 ───────────────────────────────────────
old = """      body.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== body && !t.getAttribute) t = t.parentNode;
        if (!t || t === body || !t.getAttribute) return;

        var favKey = t.getAttribute('data-fav');
        if (favKey) {"""
new = """      body.addEventListener('click', function (ev) {
        var hitFav = pickUp(ev.target, body, 'data-fav');
        var hitOpen = pickUp(ev.target, body, 'data-open');
        var hitRoom = pickUp(ev.target, body, 'data-roompick');
        var hitRedial = pickUp(ev.target, body, 'data-redial');
        var hitDial = pickUp(ev.target, body, 'data-dial');
        var t = hitFav || hitOpen || hitRoom || hitRedial || hitDial;
        if (!t) return;

        var favKey = hitFav ? hitFav.getAttribute('data-fav') : '';
        if (favKey) {"""
assert old in j
j = j.replace(old, new, 1)

# 각 분기의 getAttribute 도 hit 변수로
old2 = """        var openId = t.getAttribute('data-open');"""
new2 = """        var openId = hitOpen ? hitOpen.getAttribute('data-open') : '';"""
assert old2 in j
j = j.replace(old2, new2, 1)

old3 = """        var rp = t.getAttribute('data-roompick');"""
new3 = """        var rp = hitRoom ? hitRoom.getAttribute('data-roompick') : '';"""
assert old3 in j
j = j.replace(old3, new3, 1)

old4 = """        var rd = t.getAttribute('data-redial');"""
new4 = """        var rd = hitRedial ? hitRedial.getAttribute('data-redial') : '';"""
assert old4 in j
j = j.replace(old4, new4, 1)

old5 = """        var num = t.getAttribute('data-dial');"""
new5 = """        var num = hitDial ? hitDial.getAttribute('data-dial') : '';"""
assert old5 in j
j = j.replace(old5, new5, 1)

# ──② 3버튼 선택 클릭 ───────────────────────────────────────────
old6 = """      choose.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== choose && !t.getAttribute) t = t.parentNode;
        var what = t && t.getAttribute ? t.getAttribute('data-choose') : '';
        if (!what || !cur) return;"""
new6 = """      choose.addEventListener('click', function (ev) {
        var tB = pickUp(ev.target, choose, 'data-choose');
        var what = tB ? tB.getAttribute('data-choose') : '';
        if (!what || !cur) return;"""
assert old6 in j
j = j.replace(old6, new6, 1)

# ──③ 알림 모드 3버튼 클릭 ──────────────────────────────────────
old7 = """    if ($('#callOptSnd')) $('#callOptSnd').addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== this && !t.getAttribute) t = t.parentNode;
      var m = t && t.getAttribute ? t.getAttribute('data-call-snd') : '';
      if (!m) return;"""
new7 = """    if ($('#callOptSnd')) $('#callOptSnd').addEventListener('click', function (ev) {
      var ts = (function (el, root) {
        var t = el;
        while (t && t !== root && t.nodeType === 1) {
          if (t.getAttribute && t.getAttribute('data-call-snd') !== null) return t;
          t = t.parentNode;
        }
        return null;
      })(ev.target, this);
      var m = ts ? ts.getAttribute('data-call-snd') : '';
      if (!m) return;"""
assert old7 in j
j = j.replace(old7, new7, 1)

io.open('app.js', 'w', encoding='utf-8').write(j)
print('OK — 클릭 인식 수정')
