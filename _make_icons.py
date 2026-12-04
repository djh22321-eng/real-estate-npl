#!/usr/bin/env python3
"""라노 아이콘 풀블리드 변환 v3
- 둥근 사각형 바깥 검은 모서리를, 안쪽 배경의 매끄러운 에메랄드 그라데이션(3차 다항식 피팅)으로 채움
- 경계에서 안쪽 12px 은 거리 기반 가중치로 부드럽게 페이드 (원본의 밝은 테두리 하이라이트도 제거)
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = "downloads/llano_icon_4c_명함로고.png"
OUT = "work/llano-repo/icons"

a = np.array(Image.open(SRC).convert("RGB")).astype(np.float64)
h, w, _ = a.shape

# --- 1. 바깥(검은) 영역: 테두리에서 시작하는 flood fill ---
dark = a.sum(axis=2) < 60
outside = np.zeros((h, w), bool)
stack = [(y, x) for y in range(h) for x in (0, w - 1) if dark[y, x]]
stack += [(y, x) for x in range(w) for y in (0, h - 1) if dark[y, x]]
for y, x in stack:
    outside[y, x] = True
while stack:
    y, x = stack.pop()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < h and 0 <= nx < w and dark[ny, nx] and not outside[ny, nx]:
            outside[ny, nx] = True
            stack.append((ny, nx))
inside = ~outside
print("바깥 영역 비율:", round(outside.mean() * 100, 2), "%")

# --- 2. 안쪽 배경으로 3차 다항식 그라데이션 피팅 ---
bg = inside & (a[:, :, 0] < 90) & (a[:, :, 1] > 50)
ys, xs = np.nonzero(bg)
step = max(1, len(ys) // 60000)
ys, xs = ys[::step], xs[::step]
u = (xs / (w - 1)) * 2 - 1
v = (ys / (h - 1)) * 2 - 1
A = np.stack([u ** i * v ** j for i in range(4) for j in range(4 - i)], axis=1)
U = (np.arange(w) / (w - 1)) * 2 - 1
V = (np.arange(h) / (h - 1)) * 2 - 1
Vg, Ug = np.meshgrid(V, U, indexing="ij")
F = np.stack([Ug ** i * Vg ** j for i in range(4) for j in range(4 - i)], axis=-1).reshape(h * w, -1)
grad = np.zeros((h, w, 3))
for c in range(3):
    coef, *_ = np.linalg.lstsq(A, a[ys, xs, c], rcond=None)
    grad[:, :, c] = (F @ coef).reshape(h, w)
    res = np.median(np.abs(A @ coef - a[ys, xs, c]))
    print(f"  채널{c} 피팅 오차 중앙값 {res:.1f}")
grad = grad.clip(0, 255)

# --- 3. 경계로부터의 안쪽 거리 ---
d = np.where(inside, 1e9, 0.0)
for _ in range(16):
    cand = np.full((h, w), 1e9)
    cand[1:, :] = np.minimum(cand[1:, :], d[:-1, :] + 1)
    cand[:-1, :] = np.minimum(cand[:-1, :], d[1:, :] + 1)
    cand[:, 1:] = np.minimum(cand[:, 1:], d[:, :-1] + 1)
    cand[:, :-1] = np.minimum(cand[:, :-1], d[:, 1:] + 1)
    d = np.where(inside, np.minimum(d, cand), 0.0)

# --- 4. 가중치: 경계 0 → 14px 안쪽 1 (smoothstep) ---
t = np.clip((d - 3.0) / 13.0, 0, 1)
t = t * t * (3 - 2 * t)
wgt = t[:, :, None]
out = a * wgt + grad * (1 - wgt)
res_img = Image.fromarray(out.clip(0, 255).astype(np.uint8))

# --- 5. 저장 ---
res_img.save(f"{OUT}/icon-512-master.png")
for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
    res_img.resize((size, size), Image.LANCZOS).save(f"{OUT}/{name}")
res_img.resize((64, 64), Image.LANCZOS).save("work/llano-repo/favicon.png")
res_img.resize((64, 64), Image.LANCZOS).save(f"{OUT}/favicon64.png")

chk = np.array(res_img).astype(int)
print("남은 검은 픽셀:", int((chk.sum(axis=2) < 45).sum()), "(로고 그림자 내부는 정상)")
print("모서리:", chk[0, 0], chk[0, -1], chk[-1, 0], chk[-1, -1])

# --- 6. 마스커블(maskable) 아이콘: 안드로이드가 원형으로 잘라도 로고가 살아남도록 76% 축소 후 여백 ---
base = res_img.resize((512, 512), Image.LANCZOS)
gc = Image.fromarray(grad.clip(0, 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
inner = int(512 * 0.76)
small = base.resize((inner, inner), Image.LANCZOS)
mask = Image.new("L", (inner, inner), 0)
d = ImageDraw.Draw(mask)
pad = 0
d.rounded_rectangle([pad, pad, inner - pad, inner - pad], radius=90, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(26))
maskable = gc.copy()
maskable.paste(small, ((512 - inner) // 2, (512 - inner) // 2), mask)
maskable.save(f"{OUT}/icon-512-maskable.png")
maskable.resize((192, 192), Image.LANCZOS).save(f"{OUT}/icon-192-maskable.png")
print("마스커블 생성 완료")
