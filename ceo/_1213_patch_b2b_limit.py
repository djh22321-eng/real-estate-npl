#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""⑧ 암호키 사령실 — 두뇌 API 하루 호출 한도 입력칸 추가 (2026-12-13)

    python3 _1213_patch_b2b_limit.py [--check]
"""
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(BASE, 'index.html')
s = open(TARGET, encoding='utf-8').read()
check_only = '--check' in sys.argv
if 'licLimit' in s:
    print('이미 반영됨')
    sys.exit(0)

old_label = """            <label>미리보기 도메인 (선택 · 스테이징이면 자폭 방지)
              <input id="licDev" maxlength="80" placeholder="예: staging.happy-realty.co.kr" inputmode="url" autocomplete="off">
            </label>"""
new_label = old_label + """
            <label>두뇌 API 하루 호출 한도 (비우면 2,000회)
              <input id="licLimit" type="number" min="0" max="200000" step="100" placeholder="2000" inputmode="numeric">
            </label>"""
assert s.count(old_label) == 1, 'form anchor'
s = s.replace(old_label, new_label, 1)

old_issue = """      var dev = String((q('#licDev') || {}).value || '').trim();
      var badgeOn = !!(q('#licBadge') || {}).checked;"""
new_issue = """      var dev = String((q('#licDev') || {}).value || '').trim();
      var limit = Math.max(0, Math.min(200000, Number((q('#licLimit') || {}).value || 0) || 0));
      var badgeOn = !!(q('#licBadge') || {}).checked;"""
assert s.count(old_issue) == 1, 'issue anchor'
s = s.replace(old_issue, new_issue, 1)

old_post = "apiPost('/license/issue', { client: client, domain: domRaw, devHosts: dev, theme: theme, concept: concept, expiresAt: expire })"
new_post = "apiPost('/license/issue', { client: client, domain: domRaw, devHosts: dev, theme: theme, concept: concept, expiresAt: expire, dailyLimit: limit })"
assert s.count(old_post) == 1, 'post anchor'
s = s.replace(old_post, new_post, 1)

old_meta = "(Number(r.coreCalls || 0) ? ' · 두뇌 ' + esc(String(r.coreCalls)) + '회' : '') + '</div>' +"
new_meta = "(Number(r.coreCalls || 0) ? ' · 두뇌 ' + esc(String(r.coreCalls)) + '회' : '') + ' · 한도 ' + esc(String(r.dailyLimit || 2000)) + '회/일</div>' +"
assert s.count(old_meta) == 1, 'meta anchor'
s = s.replace(old_meta, new_meta, 1)

if check_only:
    print('검사 통과')
    sys.exit(0)
open(TARGET, 'w', encoding='utf-8').write(s)
print('반영 완료')
