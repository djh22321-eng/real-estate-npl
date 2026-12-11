#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ceo/index.html — 3단계(비용·보안 모니터 + 어드민 토큰 열기) 적용 (2026-12-11)
   · 관제실 '가입 서비스 · 비용 · 만기' 맨 위에 한 달 예상 관리비·생동감 모니터 카드를 넣습니다.
   · "?admin=1" 링크를 서버 토큰(#admin_tok=)으로 여는 버튼으로 바꿉니다.
   · 여러 번 돌려도 안전합니다(이미 있으면 건너뜀).

   사용:  python3 _lmx_insert.py [ceo/index.html 경로]
"""
import io, os, sys

BASE = os.path.dirname(os.path.abspath(__file__))
TARGET = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, 'index.html')
BLOCK = io.open(os.path.join(BASE, '_lmx_cost_radar.html'), encoding='utf-8').read().rstrip() + '\n'

s = io.open(TARGET, encoding='utf-8').read()
if 'lmxCostWrap' in s:
    print('이미 들어가 있습니다. 바뀐 것이 없습니다.')
    sys.exit(0)

marker = '<div class="card bl-hero">'
if s.count(marker) != 1:
    sys.exit('앵커 %d회(기대 1): %r — 파일이 바뀌었는지 확인하세요' % (s.count(marker), marker))
s = s.replace(marker, BLOCK + '\n    ' + marker, 1)

# "?admin=1" 링크 → 토큰으로 여는 버튼
old_a = '<a class="vp-more" href="https://llano.co.kr/?admin=1" target="_blank" rel="noopener">열기 ↗</a>'
new_a = '<a class="vp-more" href="https://llano.co.kr/#admin" target="_blank" rel="noopener" data-lmx-admin="llano">관리자로 열기 ↗</a>'
if s.count(old_a) == 1:
    s = s.replace(old_a, new_a, 1)
else:
    print('  · 라노 관리자 링크를 찾지 못했습니다(모양이 바뀐 듯) — 그대로 둡니다')

s = s.replace('<span class="vp-sub">llano.co.kr · ?admin=1 또는 관리자 PIN</span>',
              '<span class="vp-sub">llano.co.kr · 관리자로 열기(창 닫을 때까지 유지)</span>')
s = s.replace('<p class="vp-tip">라노는 <b>?admin=1</b>(또는 관리자 PIN 로그인)이면 1분 체험·조회 횟수 제한이 풀리고, 명운사주는 같은 관리자 PIN으로 관리자 메뉴가 열립니다. 대표님 계정은 여기서 한 번에 확인합니다.</p>',
              '<p class="vp-tip">관제실에서 <b>PIN을 한 번</b> 넣으면, <b>관리자로 열기</b>가 그 PIN으로 서버 토큰을 받아 라노·명운사주·라노마켓을 관리자로 열어 줍니다(창을 닫을 때까지 유지). 주소창에는 <b>?admin=1</b> 같은 우회 값이 남지 않습니다.</p>')

io.open(TARGET, 'w', encoding='utf-8').write(s)
print('적용 완료:', TARGET, len(s), 'chars')
