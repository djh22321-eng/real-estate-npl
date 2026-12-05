#!/usr/bin/env python3
"""한글 '라노' 앱 아이콘 빌드 (2026-12-05) — 재현용
원본 마스터: downloads/llano_icon_라노_한글_master.png (1254×1254 풀블리드 에메랄드 + 한글 '라노')

만드는 것
  work/llano-repo/icons/icon-512-master.png(1254), icon-512.png(512), icon-192.png(192),
  apple-touch-icon.png(180), favicon64.png(64), favicon.png(64),
  icon-512-maskable.png, icon-192-maskable.png  ← 74% 축소 + 같은 에메랄드 배경 여백
  work/llano-repo/favicon.png(64)
  downloads/llano_playstore_assets/ic_launcher_512.png, feature_graphic_1024x500.png(좌측 아이콘)

실행: 작업공간 루트에서 `python3 work/llano-repo/_make_icons_korean.py`
주의: build_plus_ui.py 는 실행하지 마세요(index.html 덮어씀).
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = "downloads/llano_icon_라노_한글_master.png"
ICONS = "work/llano-repo/icons"
PLAY = "downloads/llano_playstore_assets"

master = Image.open(SRC).convert("RGB")
M = 1254
if master.size != (M, M):
    master = master.resize((M, M), Image.LANCZOS)

# ---------- 기본 아이콘 ----------
master.save(f"{ICONS}/icon-512-master.png")
for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (64, "favicon64.png")):
    master.resize((size, size), Image.LANCZOS).save(f"{ICONS}/{name}")
master.resize((64, 64), Image.LANCZOS).save("work/llano-repo/favicon.png")


def diffusion_bg(base, size, scale=0.74):
    """base 를 size*scale 로 줄여 중앙에 두고, 바깥은 가장자리 색을 번지게 채워 이음새 없이 확장"""
    inner = int(round(size * scale))
    off = (size - inner) // 2
    small = np.array(base.resize((inner, inner), Image.LANCZOS)).astype(np.float64)
    canvas = np.zeros((size, size, 3))
    known = np.zeros((size, size), bool)
    canvas[off:off + inner, off:off + inner] = small
    known[off:off + inner, off:off + inner] = True
    while not known.all():
        acc = np.zeros_like(canvas)
        cnt = np.zeros((size, size))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            ys = slice(max(0, dy), size + min(0, dy))
            xs = slice(max(0, dx), size + min(0, dx))
            yd = slice(max(0, -dy), size + min(0, -dy))
            xd = slice(max(0, -dx), size + min(0, -dx))
            k = known[yd, xd]
            acc[ys, xs] += canvas[yd, xd] * k[..., None]
            cnt[ys, xs] += k
        fill = (~known) & (cnt > 0)
        canvas[fill] = acc[fill] / cnt[fill][:, None]
        known |= fill
    img = Image.fromarray(canvas.clip(0, 255).astype(np.uint8))
    blurred = img.filter(ImageFilter.GaussianBlur(2))
    m = Image.new("L", (size, size), 0)
    band = int(size * 0.02)
    ImageDraw.Draw(m).rectangle([off - band, off - band, off + inner + band, off + inner + band], fill=255)
    return Image.composite(img, blurred, m)


for size, name in ((512, "icon-512-maskable.png"), (192, "icon-192-maskable.png")):
    diffusion_bg(master, size, 0.74).save(f"{ICONS}/{name}")

# ---------- 플레이 스토어: 런처 아이콘 + 대표 배너 ----------
master.resize((512, 512), Image.LANCZOS).convert("RGB").save(f"{PLAY}/ic_launcher_512.png", quality=95)

W, H = 1024, 500
ICON = Image.open(f"{ICONS}/icon-512.png").convert("RGB")
c1 = np.array([4, 74, 56], float)
c2 = np.array([6, 95, 70], float)
c3 = np.array([16, 138, 96], float)
yy, xx = np.mgrid[0:H, 0:W]
t = np.clip((xx / (W - 1)) * 0.62 + (yy / (H - 1)) * 0.38, 0, 1) ** 0.9
bg = np.zeros((H, W, 3), float)
for i in range(3):
    lo = c1[i] + (c2[i] - c1[i]) * np.clip(t / 0.55, 0, 1)
    hi = c2[i] + (c3[i] - c2[i]) * np.clip((t - 0.55) / 0.45, 0, 1)
    bg[:, :, i] = np.where(t < 0.55, lo, hi)
glow = np.clip(1 - np.sqrt((xx - W * 0.30) ** 2 + (yy - H * 0.42) ** 2) / 330, 0, 1) ** 2 * 0.55
bg = bg + glow[:, :, None] * np.array([40, 120, 90], float)
sh = np.clip(1 - np.sqrt((xx - W * 0.92) ** 2 + (yy - H * 1.02) ** 2) / 420, 0, 1) ** 2 * 0.30
bg = bg - sh[:, :, None] * np.array([12, 40, 30], float)
canvas = Image.fromarray(bg.clip(0, 255).astype(np.uint8)).convert("RGBA")

pat = Image.new("RGBA", (W, H), (0, 0, 0, 0))
pd = ImageDraw.Draw(pat)
for x in range(-H, W, 26):
    pd.line([(x, H), (x + H, 0)], fill=(255, 255, 255, 6), width=1)
canvas = Image.alpha_composite(canvas, pat)

isize = 246
icon = ICON.resize((isize, isize), Image.LANCZOS)
mask = Image.new("L", (isize, isize), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, isize - 1, isize - 1], radius=54, fill=255)
sh_layer = Image.new("RGBA", (isize + 60, isize + 60), (0, 0, 0, 0))
sh_layer.paste(Image.new("RGBA", (isize, isize), (0, 0, 0, 130)), (30, 34), mask)
sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(18))
ix, iy = 78, (H - isize) // 2
shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
shadow.paste(sh_layer, (ix - 30, iy - 30), sh_layer)
canvas = Image.alpha_composite(canvas, shadow)
canvas.paste(icon, (ix, iy), mask)
hl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(hl).rounded_rectangle([ix, iy, ix + isize - 1, iy + isize - 1], radius=54,
                                    outline=(255, 255, 255, 80), width=2)
canvas = Image.alpha_composite(canvas, hl)

from PIL import ImageFont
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
draw.text((tx + 2, 108 + 3), "LLANO", font=f_logo, fill=(0, 0, 0, 95))
draw.text((tx, 108), "LLANO", font=f_logo, fill=(255, 255, 255, 255))
f_disc = ImageFont.truetype(F_MED, 40)
lw = draw.textlength("LLANO", font=f_logo)
draw.text((tx + lw + 16, 148), "Discovery", font=f_disc, fill=(196, 240, 210, 255))
draw.line([(tx, 226), (tx + 470, 226)], fill=(255, 255, 255, 70), width=2)
draw.text((tx, 250), "경매·공매·NPL·실거래가 24시 AI 분석", font=f_tag, fill=(255, 255, 255, 255))
draw.text((tx, 306), "전국 17개 시·도 저평가 물건 · 감정가→최저가 · 실투자금→수익률", font=f_sub, fill=(206, 240, 219, 235))
bx, by = tx, 366
for b in ["대법원 경매 60개 법원", "온비드 공매", "실거래가·건축물대장"]:
    w_ = draw.textlength(b, font=f_badge) + 28
    if bx + w_ > W - 40:
        break
    draw.rounded_rectangle([bx, by, bx + w_, by + 40], radius=20, fill=(3, 44, 33, 120),
                           outline=(120, 210, 165, 150), width=1)
    draw.text((bx + 14, by + 9), b, font=f_badge, fill=(210, 244, 224, 255))
    bx += w_ + 10
canvas.convert("RGB").save(f"{PLAY}/feature_graphic_1024x500.png", quality=95)
print("한글 '라노' 아이콘·플레이스토어 에셋 생성 완료")
