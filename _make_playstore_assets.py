#!/usr/bin/env python3
"""플레이 스토어 등록 에셋 생성
 · downloads/llano_playstore_assets/feature_graphic_1024x500.png (대표 배너)
 · downloads/llano_playstore_assets/ic_launcher_512.png (앱 아이콘 512)
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = "downloads/llano_playstore_assets"
os.makedirs(OUT, exist_ok=True)

W, H = 1024, 500
ICON = Image.open("work/llano-repo/icons/icon-512.png").convert("RGB")

# ---------- 배경: 에메랄드 대각 그라데이션 ----------
c1 = np.array([4, 74, 56], float)     # 짙은 에메랄드
c2 = np.array([6, 95, 70], float)
c3 = np.array([16, 138, 96], float)   # 밝은 에메랄드
yy, xx = np.mgrid[0:H, 0:W]
t = np.clip((xx / (W - 1)) * 0.62 + (yy / (H - 1)) * 0.38, 0, 1)
t = t ** 0.9
bg = np.zeros((H, W, 3), float)
for i in range(3):
    lo = c1[i] + (c2[i] - c1[i]) * np.clip(t / 0.55, 0, 1)
    hi = c2[i] + (c3[i] - c2[i]) * np.clip((t - 0.55) / 0.45, 0, 1)
    bg[:, :, i] = np.where(t < 0.55, lo, hi)

# 오른쪽 위 글로우 (아이콘 뒤 빛)
gx, gy, gr = W * 0.30, H * 0.42, 330
d = np.sqrt((xx - gx) ** 2 + (yy - gy) ** 2)
glow = np.clip(1 - d / gr, 0, 1) ** 2 * 0.55
bg = bg + glow[:, :, None] * np.array([40, 120, 90], float)

# 왼쪽 아래 살짝 어둡게 (무게감)
sh = np.clip(1 - (np.sqrt((xx - W * 0.92) ** 2 + (yy - H * 1.02) ** 2)) / 420, 0, 1) ** 2 * 0.30
bg = bg - sh[:, :, None] * np.array([12, 40, 30], float)

canvas = Image.fromarray(bg.clip(0, 255).astype(np.uint8)).convert("RGBA")

# 미세한 대각선 패턴 (고급감)
pat = Image.new("RGBA", (W, H), (0, 0, 0, 0))
pd = ImageDraw.Draw(pat)
for x in range(-H, W, 26):
    pd.line([(x, H), (x + H, 0)], fill=(255, 255, 255, 6), width=1)
canvas = Image.alpha_composite(canvas, pat)

# ---------- 아이콘 (둥근 모서리 + 그림자) ----------
isize = 246
icon = ICON.resize((isize, isize), Image.LANCZOS)
mask = Image.new("L", (isize, isize), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, isize - 1, isize - 1], radius=54, fill=255)

shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
sh_layer = Image.new("RGBA", (isize + 60, isize + 60), (0, 0, 0, 0))
sh_layer.paste(Image.new("RGBA", (isize, isize), (0, 0, 0, 130)), (30, 34), mask)
sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(18))
ix, iy = 78, (H - isize) // 2
shadow.paste(sh_layer, (ix - 30, iy - 30), sh_layer)
canvas = Image.alpha_composite(canvas, shadow)

canvas.paste(icon, (ix, iy), mask)

# 아이콘 테두리 하이라이트
hl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(hl).rounded_rectangle([ix, iy, ix + isize - 1, iy + isize - 1], radius=54, outline=(255, 255, 255, 80), width=2)
canvas = Image.alpha_composite(canvas, hl)

# ---------- 텍스트 ----------
F_BOLD = "work/NotoSansKR-Bold.otf"
F_MED = "work/NotoSansKR-Medium.otf"
draw = ImageDraw.Draw(canvas)
tx = ix + isize + 52
MAXW = W - tx - 46

def fit(path, text, size, maxw, min_size=14):
    while size > min_size:
        f = ImageFont.truetype(path, size)
        if draw.textlength(text, font=f) <= maxw:
            return f
        size -= 1
    return ImageFont.truetype(path, min_size)

f_logo = ImageFont.truetype(F_BOLD, 84)
f_tag = fit(F_BOLD, "경매·공매·NPL·실거래가 24시 AI 분석", 33, MAXW)
f_sub = fit(F_MED, "전국 17개 시·도 저평가 물건 · 감정가→최저가 · 실투자금→수익률", 24, MAXW)
f_badge = ImageFont.truetype(F_BOLD, 19)

# 로고 워드마크
draw.text((tx + 2, 108 + 3), "LLANO", font=f_logo, fill=(0, 0, 0, 95))
draw.text((tx, 108), "LLANO", font=f_logo, fill=(255, 255, 255, 255))

# 'Discovery'
f_disc = ImageFont.truetype(F_MED, 40)
lw = draw.textlength("LLANO", font=f_logo)
draw.text((tx + lw + 16, 148), "Discovery", font=f_disc, fill=(196, 240, 210, 255))

# 구분선
draw.line([(tx, 226), (tx + 470, 226)], fill=(255, 255, 255, 70), width=2)

# 태그라인
draw.text((tx, 250), "경매·공매·NPL·실거래가 24시 AI 분석", font=f_tag, fill=(255, 255, 255, 255))

# 서브 문구
draw.text((tx, 306), "전국 17개 시·도 저평가 물건 · 감정가→최저가 · 실투자금→수익률", font=f_sub, fill=(206, 240, 219, 235))

# 배지 3개
badges = ["대법원 경매 60개 법원", "온비드 공매", "실거래가·건축물대장"]
bx = tx
by = 366
for b in badges:
    tw = draw.textlength(b, font=f_badge)
    w_ = tw + 28
    if bx + w_ > W - 40:
        break
    draw.rounded_rectangle([bx, by, bx + w_, by + 40], radius=20, fill=(3, 44, 33, 120), outline=(120, 210, 165, 150), width=1)
    draw.text((bx + 14, by + 9), b, font=f_badge, fill=(210, 244, 224, 255))
    bx += w_ + 10

canvas.convert("RGB").save(f"{OUT}/feature_graphic_1024x500.png", quality=95)
print("feature graphic saved")

# ---------- 앱 아이콘 512 ----------
ICON.save(f"{OUT}/ic_launcher_512.png")
print("ic_launcher saved")
