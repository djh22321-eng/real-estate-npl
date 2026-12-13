#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ceo/sw.js 버전 올림 — 👆 지문·얼굴 간편 로그인 배포분이 브라우저 캐시를 갱신하게.

  python3 _ceo_sw_bump_passkey.py <sw.js> [<출력 sw.js>]

· `const CACHE = 'llano-ceo-vNN'` 의 번호를 1 올리고, 머리 주석에 이번 변경 한 줄을 넣습니다.
· 이미 올려 두었으면(주석에 '지문·얼굴'이 있으면) 그대로 둡니다.
"""
from __future__ import annotations

import re
import sys


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit('사용: python3 _ceo_sw_bump_passkey.py <sw.js> [<출력>]')
    src = open(sys.argv[1], encoding='utf-8').read()
    out = sys.argv[2] if len(sys.argv) > 2 else sys.argv[1]
    m = re.search(r"const CACHE = 'llano-ceo-v(\d+)';", src)
    if not m:
        sys.exit('CACHE 버전 줄을 찾지 못했습니다 — 손대지 않고 중단합니다.')
    if '지문·얼굴' in src.split('\n')[0] + (src.split('\n')[1] if len(src.split('\n')) > 1 else ''):
        print(' 이미 반영됨 — 그대로 둡니다:', sys.argv[1])
        if out != sys.argv[1]:
            open(out, 'w', encoding='utf-8').write(src)
        return
    n = int(m.group(1))
    new = n + 1
    src = src.replace(m.group(0), "const CACHE = 'llano-ceo-v%d';" % new, 1)
    head = '서비스 워커 ('
    i = src.find(head)
    if i < 0:
        sys.exit('머리 주석 형식이 달라 중단합니다.')
    note = 'v%d · 2026-12-13 👆 관제실 지문·얼굴 1초 간편 로그인(등록 기기 WebAuthn 패스키 · PIN 그대로) · ' % new
    src = src[:i + len(head)] + note + src[i + len(head):]
    open(out, 'w', encoding='utf-8').write(src)
    print(' sw.js v%d → v%d' % (n, new))


if __name__ == '__main__':
    main()
