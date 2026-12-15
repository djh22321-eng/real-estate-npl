#!/usr/bin/env python3
# 2026-12-15 — 🌿 나뭇잎 원형 L 로고 에셋 일괄 생성 (순백·딥다크·아이콘 192/512/maskable·파비콘·애플터치)
#   원본: downloads/llano_one_circle_L_leaf.png (흰 바탕) · downloads/llano_one_leaf_banner_wide.png (딥다크)
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, os

WHITE = '/workspace/downloads/llano_one_circle_L_leaf.png'
BANNER = '/workspace/downloads/llano_one_leaf_banner_wide.png'
OUT = '/workspace/work/llano-repo/ai'

def bbox_of(img, test):
    a = np.array(img.convert('RGB')).astype(int)
    m = test(a)
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max(), ys.max()

# ① 흰 바탕 로고에서 심볼(세로 위쪽) 영역
im = Image.open(WHITE).convert('RGB')
x0, y0, x1, y1 = bbox_of(im, lambda a: (a.min(axis=2) < 238) & (np.arange(a.shape[0])[:, None] < 879))
pad = 22
box = (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))
sym_white = im.crop(box)
# 정사각형으로 맞추기
side = max(sym_white.size)
canvas = Image.new('RGB', (side, side), (255, 255, 255))
canvas.paste(sym_white, ((side - sym_white.width) // 2, (side - sym_white.height) // 2))
sym_white = canvas

# ② 딥다크 배너에서 심볼(왼쪽)만
b = Image.open(BANNER).convert('RGB')
xa, ya, xb, yb = bbox_of(b, lambda a: (a.max(axis=2) > 60) & (np.arange(a.shape[1])[None, :] < 820))
pad = 58
sym_dark = b.crop((max(0, xa - pad), max(0, ya - pad), min(b.width, xb + pad), min(b.height, yb + pad)))
side = max(sym_dark.size)
c2 = Image.new('RGB', (side, side), (2, 12, 8))
c2.paste(sym_dark, ((side - sym_dark.width) // 2, (side - sym_dark.height) // 2))
sym_dark = c2

def save(img, name, size=None):
    if size:
        img = img.resize((size, size), Image.LANCZOS)
    img.save(os.path.join(OUT, name), optimize=True)
    print(' ', name, img.size)

# 로고 마크 (메뉴판·상단용 1024)
save(sym_white, 'logo-mark-white.png', 1024)
save(sym_dark, 'logo-mark-dark.png', 1024)

# 앱 아이콘 — 순백(밝은 테마 기본)
save(sym_white, 'icon-mobius-white.png', 512)
save(sym_white, 'icon-mobius-white-192.png', 192)
save(sym_dark, 'icon-mobius-dark.png', 512)
save(sym_dark, 'icon-mobius-dark-192.png', 192)

def maskable(img, size=512, bg=(255, 255, 255)):
    """maskable — 아이콘의 80% 안전영역 안에 심볼을 넣고 바탕을 꽉 채웁니다."""
    c = Image.new('RGB', (size, size), bg)
    inner = int(size * 0.72)
    c.paste(img.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2, (size - inner) // 2))
    return c

save(maskable(sym_white), 'icon-mobius-white-maskable.png', 512)
save(maskable(sym_dark, bg=(2, 12, 8)), 'icon-mobius-dark-maskable.png', 512)
save(sym_white, 'apple-touch-icon-mobius.png', 180)
save(sym_white, 'favicon-mobius.png', 64)

# ③ 가로 배너 → banner-global-talk.png (1400×583 크롭) · og (1200×630)
bw = Image.open(BANNER).convert('RGB')
# 1400x583 비율(2.401) — 배너 원본 1896x830(2.285) 이므로 좌우를 조금 잘라 맞춥니다
target_ratio = 1400 / 583
h = bw.height
w = int(h * target_ratio)
if w <= bw.width:
    left = (bw.width - w) // 2
    ban = bw.crop((left, 0, left + w, h))
else:
    w2 = bw.width
    h2 = int(w2 / target_ratio)
    top = (bw.height - h2) // 2
    ban = bw.crop((0, top, w2, top + h2))
save(ban, 'banner-global-talk.png', None)  # 원본 비율 유지 후 아래에서 리사이즈
ban = ban.resize((1400, 583), Image.LANCZOS)
ban.save(os.path.join(OUT, 'banner-global-talk.png'), optimize=True)
print('  banner-global-talk.png', ban.size)

# og 1200x630 — 배너를 흰 여백 없이 꽉 채우고 아래에 아무것도 더하지 않습니다(로고·문구가 이미 안에 있음)
ratio = 1200 / 630
h = bw.height
w = int(h * ratio)
if w <= bw.width:
    left = (bw.width - w) // 2
    og = bw.crop((left, 0, left + w, h))
else:
    w2 = bw.width; h2 = int(w2 / ratio); top = (bw.height - h2) // 2
    og = bw.crop((0, top, w2, top + h2))
og = og.resize((1200, 630), Image.LANCZOS)
og.save(os.path.join(OUT, 'og-llano-one.png'), optimize=True)
print('  og-llano-one.png', og.size)
