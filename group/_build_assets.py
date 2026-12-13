#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🏛️ /group/ 포털 자산 최적화 — downloads 원본 → group/assets 웹용(webp/jpg)
   2026-12-14 2차: 회장 포트레이트 · 헬기장 영접 · 한국어 설계도 2종 · 층별 실사 4종 추가"""
import os
from PIL import Image, ImageEnhance

DL = '/workspace/downloads'
OUT = '/workspace/work/llano-repo/group/assets'
os.makedirs(OUT, exist_ok=True)

PHOTOS = [
    ('llano_group_hq_golden.png',         'hq-golden',      1800),
    ('llano_group_hq_twilight.png',       'hq-twilight',    1600),
    ('llano_hq_aerial_top.png',           'hq-aerial',      1600),
    ('llano_hq_roof_helipad_ceo.png',     'hq-helipad',     1600),
    ('llano_hq_lobby.png',                'hq-lobby',       1600),
    ('llano_hq_datacenter_b1.png',        'hq-datacenter',  1600),
    ('llano_hq_market_10f.png',           'hq-market',      1600),
    ('llano_hq_medical_15f.png',          'hq-medical',     1600),
    ('llano_hq_saju_20f.png',             'hq-saju',        1600),
    ('llano_hq_realestate_30f.png',       'hq-realestate',  1600),
    ('llano_hq_invest_40f.png',           'hq-invest',      1600),
    ('llano_hq_ai_floor.png',             'hq-ai-floor',    1600),
    ('llano_hq_blueprint_kr.png',         'hq-blueprint-kr', 1150),
    ('llano_hq_floorplan_kr.png',         'hq-floorplan-kr', 1254),
    ('llano_hq_blueprint_section_v2.png', 'hq-blueprint-section', 1024),
    ('llano_hq_floorplan.png',            'hq-floorplan',   1254),
]

for src, name, maxw in PHOTOS:
    p = os.path.join(DL, src)
    if not os.path.exists(p):
        print('!! 없음', src)
        continue
    im = Image.open(p).convert('RGB')
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    im = ImageEnhance.Sharpness(im).enhance(1.06)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=84, method=6)
    im.save(os.path.join(OUT, name + '.jpg'), 'JPEG', quality=84, optimize=True, progressive=True)
    tw = 760
    th = im.resize((tw, round(im.height * tw / im.width)), Image.LANCZOS)
    th.save(os.path.join(OUT, name + '-720.webp'), 'WEBP', quality=80, method=6)
    print('%-22s %-12s %5d KB' % (name, '%dx%d' % im.size, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024))

# ── 회장 공식 포트레이트: 세로 4:5 크롭 + 소프트 처리 ──
p = os.path.join(DL, 'llano_chairman_portrait.png')
if os.path.exists(p):
    im = Image.open(p).convert('RGB')
    w, h = im.size
    tw, th = 4, 5
    if w / h > tw / th:
        nw = int(h * tw / th)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * th / tw)
        im = im.crop((0, 0, w, nh))
    im = im.resize((900, 1125), Image.LANCZOS)
    im.save(os.path.join(OUT, 'chairman.webp'), 'WEBP', quality=88, method=6)
    im.save(os.path.join(OUT, 'chairman.jpg'), 'JPEG', quality=88, optimize=True, progressive=True)
    im.resize((450, 563), Image.LANCZOS).save(os.path.join(OUT, 'chairman-450.webp'), 'WEBP', quality=82, method=6)
    print('chairman', '900x1125', os.path.getsize(os.path.join(OUT, 'chairman.webp')) // 1024, 'KB')

print('done')
