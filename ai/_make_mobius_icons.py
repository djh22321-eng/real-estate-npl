#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""LLANO One 뫼비우스 아이콘 2종 최적화 (2026-12-15)
· 원본: downloads/llano_one_mobius_icon_white.png (1254²) / ..._dark.png (1254²)
· 기존 1안 원형 배지(icon-192/512, apple-touch-icon, favicon)는 절대 건드리지 않습니다.
· 출력: icon-mobius-white(.192/maskable).png · icon-mobius-dark(.192).png
        logo-mark-white/dark.png (헤더 28~38px 용 마크 타일)
        apple-touch-icon-mobius.png(180) · favicon-mobius.png(64)
"""
import os
from PIL import Image

A = '/workspace/downloads'
OUT = '/workspace/work/llano-repo/ai'
W = Image.open(f'{A}/llano_one_mobius_icon_white.png').convert('RGB')
D = Image.open(f'{A}/llano_one_mobius_icon_dark.png').convert('RGB')

# 마크(뫼비우스 심볼) 영역 — 워드마크 위쪽 밴드 실측
W_MARK = (372, 188, 938, 829)      # 흰 배경: 566 x 641
D_MARK = (383, 180, 903, 700)      # 검은 배경: 마크+글로우 520² (워드마크 제외)
D_BG = (0, 6, 11)


def save(im, name, **kw):
    p = os.path.join(OUT, name)
    im.save(p, 'PNG', optimize=True, **kw)
    print(name, im.size, os.path.getsize(p) // 1024, 'KB')


def resize(im, s):
    return im.resize((s, s), Image.LANCZOS)


# ── 1. 앱 아이콘 (any) ─────────────────────────────────────────────
save(resize(W, 512), 'icon-mobius-white.png')
save(resize(W, 192), 'icon-mobius-white-192.png')
save(resize(D, 512), 'icon-mobius-dark.png')
save(resize(D, 192), 'icon-mobius-dark-192.png')

# ── 2. maskable (안전영역 80% 원 안에 내용이 들어오게 0.86 축소 + 배경 채움)
def maskable(base, bg, s=512, scale=0.86):
    inner = int(s * scale)
    canvas = Image.new('RGB', (s, s), bg)
    canvas.paste(base.resize((inner, inner), Image.LANCZOS), ((s - inner) // 2, (s - inner) // 2))
    return canvas

save(maskable(W, (255, 255, 255)), 'icon-mobius-white-maskable.png')
save(maskable(D, D_BG), 'icon-mobius-dark-maskable.png')

# ── 3. 헤더용 마크 타일 (28~38px 에서도 또렷) ──────────────────────
def mark_tile(src, box, bg, s=192, fill=0.74):
    m = src.crop(box)
    h = int(s * fill)
    w = max(1, round(m.width * h / m.height))
    m = m.resize((w, h), Image.LANCZOS)
    canvas = Image.new('RGB', (s, s), bg)
    canvas.paste(m, ((s - w) // 2, (s - h) // 2))
    return canvas

save(mark_tile(W, W_MARK, (255, 255, 255)), 'logo-mark-white.png')
save(mark_tile(D, D_MARK, D_BG, fill=0.80), 'logo-mark-dark.png')

# ── 4. iOS 홈화면 아이콘 · 파비콘 ──────────────────────────────────
save(resize(W, 180), 'apple-touch-icon-mobius.png')
save(mark_tile(W, W_MARK, (255, 255, 255), s=64, fill=0.94), 'favicon-mobius.png')
