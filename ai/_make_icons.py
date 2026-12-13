#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""📱 라노 AI 앱 아이콘 — 명함 로고(LLANO 마크 + 워드마크) 3D 주얼 렌더 (2026-12-13)

· 원본 형태 보존: ceo/icons/card-logo.png = assets/llano_logo_v4_mark.svg(마크) + llano_logo_v4.svg(워드)
· 입체 연출: 다층 그림자(offset dark) + 상단 림라이트(white bevel) + 진주/골드/민트 그라데이션 메탈
              + 유리 돔 스포트라이트 + 골드 헤어라인 림 + 미세 그레인
· 출력: 512(any) · 512(maskable) · 192 · 192(maskable) · apple-touch 180 · favicon 64
· 1024px(DSF 2)로 렌더 후 LANCZOS 다운샘플 → 작은 크기에서도 계단 없이 선명
"""
import os
from playwright.sync_api import sync_playwright
from PIL import Image

EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
OUT = '/workspace/work/llano-repo/ai'
ARGS = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--single-process', '--no-zygote']
ENV = dict(os.environ)
for p0 in ('/workspace/_chromedeps/root/usr/lib/x86_64-linux-gnu',
           '/workspace/.local/chromedeps/root/usr/lib/x86_64-linux-gnu'):
    if os.path.isdir(p0):
        ENV['LD_LIBRARY_PATH'] = p0 + ((':' + ENV['LD_LIBRARY_PATH']) if ENV.get('LD_LIBRARY_PATH') else '')
        break

SVG_FULL = open('/workspace/work/llano-repo/assets/llano_logo_v4.svg', encoding='utf-8').read()
SVG_FULL = SVG_FULL.replace(' role="img" aria-label="LLANO"', '')

DEFS = """<defs>
<linearGradient id="gPearl" gradientUnits="userSpaceOnUse" x1="220" y1="-40" x2="760" y2="800">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".30" stop-color="#FDFFFE"/>
  <stop offset=".58" stop-color="#EFF7F3"/><stop offset=".82" stop-color="#D8E7DF"/>
  <stop offset="1" stop-color="#C2D7CC"/>
</linearGradient>
<linearGradient id="gGold" gradientUnits="userSpaceOnUse" x1="378" y1="176" x2="556" y2="498">
  <stop offset="0" stop-color="#FFF8DA"/><stop offset=".28" stop-color="#F4D485"/>
  <stop offset=".55" stop-color="#D3A441"/><stop offset=".8" stop-color="#A97A22"/>
  <stop offset="1" stop-color="#7E5810"/>
</linearGradient>
<linearGradient id="gMint" gradientUnits="userSpaceOnUse" x1="10" y1="590" x2="935" y2="520">
  <stop offset="0" stop-color="#9CFBD5"/><stop offset=".42" stop-color="#57E6B2"/>
  <stop offset="1" stop-color="#23AE80"/>
</linearGradient>
<linearGradient id="gFace" gradientUnits="userSpaceOnUse" x1="471" y1="-40" x2="471" y2="760">
  <stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/>
  <stop offset=".42" stop-color="#FFFFFF" stop-opacity=".06"/>
  <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
</linearGradient>
</defs>"""


def swap(fill_white, f_gold, f_mint, defs=True):
    svg = SVG_FULL
    svg = svg.replace('<g id="mark">', (DEFS if defs else '') + '<g id="mark">', 1)
    return (svg.replace('#004020', fill_white)
               .replace('#C19423', f_gold)
               .replace('#007C44', f_mint))


FACE = swap('url(#gPearl)', 'url(#gGold)', 'url(#gMint)')
DARK = swap('#001C14', '#5A3D0C', '#0B3125', defs=False)
LITE = swap('#FFFFFF', '#FFEDB4', '#C8FFE6', defs=False)

HTML = """<!doctype html><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:transparent;width:512px;height:512px;overflow:hidden}
#sq{position:relative;width:512px;height:512px;border-radius:__R__px;overflow:hidden;
  background:
    radial-gradient(120% 92% at 50% -18%, rgba(255,255,255,.34) 0%, rgba(255,255,255,0) 48%),
    radial-gradient(78% 58% at 16% 6%, #34C08D 0%, rgba(52,192,141,0) 62%),
    radial-gradient(96% 90% at 88% 112%, #0B6A50 0%, rgba(11,106,80,0) 62%),
    linear-gradient(158deg, #1C8A66 0%, #0E6049 32%, #07412F 66%, #062B20 100%)}
/* 유리 돔 — 위에서 떨어지는 빛 */
.dome{position:absolute;inset:0;background:
    radial-gradient(64% 44% at 50% 0%, rgba(255,255,255,.42) 0%, rgba(255,255,255,.10) 34%, rgba(255,255,255,0) 62%)}
/* 대각 유리 반사 광택 */
.gloss{position:absolute;inset:0;background:linear-gradient(112deg,
    rgba(255,255,255,.30) 0%, rgba(255,255,255,.12) 16%, rgba(255,255,255,0) 38%,
    rgba(255,255,255,0) 76%, rgba(255,255,255,.06) 100%)}
/* 아래 실금 같은 반사 */
.refl{position:absolute;left:-10%;right:-10%;bottom:-30%;height:56%;
  background:radial-gradient(60% 100% at 50% 100%, rgba(120,255,214,.16) 0%, rgba(120,255,214,0) 70%)}
/* 금속 테두리(림) */
.rim{position:absolute;inset:0;border-radius:__R__px;box-shadow:
    inset 0 0 0 2.5px rgba(255,255,255,.30),
    inset 0 2px 3px rgba(255,255,255,.55),
    inset 0 -18px 40px rgba(0,0,0,.30),
    inset 0 0 26px rgba(3,32,23,.42)}
.rim-gold{position:absolute;inset:0;border-radius:__R__px;padding:7px;
  background:linear-gradient(148deg,#FFF6D2 0%,#E8C46A 18%,#8E6520 42%,#C9A24B 62%,#FFF3C6 82%,#A87E2C 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite:xor; mask-composite:exclude; opacity:.55}
.stage{position:absolute;inset:0;display:grid;place-items:center}
.logo{grid-area:1/1;width:__LW__px;height:auto;display:block}
.logo.dk{transform:translateY(6px);filter:blur(1.1px);opacity:.62}
.logo.lt{transform:translateY(-2.6px);filter:blur(.3px);opacity:.52}
.logo.fc{filter:drop-shadow(0 10px 16px rgba(0,0,0,.38)) drop-shadow(0 2px 1px rgba(0,0,0,.22))}
/* AI 스파클 */
.spk{position:absolute;top:__SPY__px;right:__SPX__px;width:__SPW__px;height:__SPW__px;
  filter:drop-shadow(0 0 8px rgba(255,226,150,.62))}
/* 미세 질감 */
.grain{position:absolute;inset:0;opacity:.09;mix-blend-mode:overlay}
</style>
<div id="sq">
  <div class="gloss"></div>
  <div class="dome"></div>
  <div class="refl"></div>
  <div class="stage">
    <div class="logo dk">__DARK__</div>
    <div class="logo lt">__LITE__</div>
    <div class="logo fc">__FACE__</div>
  </div>
  <svg class="spk" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="gs" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFDF2"/><stop offset=".55" stop-color="#FFE7A6"/>
      <stop offset="1" stop-color="#E0B44E"/></linearGradient></defs>
    <path d="M50 1 C54.5 31 69 45.5 99 50 C69 54.5 54.5 69 50 99 C45.5 69 31 54.5 1 50 C31 45.5 45.5 31 50 1 Z" fill="url(#gs)"/>
    <circle cx="50" cy="50" r="7" fill="#FFFDF4" opacity=".92"/>
  </svg>
  <div class="rim__GOLDRIM__"></div>
  <div class="rim"></div>
  <svg class="grain" width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/></filter>
    <rect width="512" height="512" filter="url(#n)"/>
  </svg>
</div>"""


def shoot(name, radius, logo_w, gold=True, spark=True, spark_box=(30, 30, 86)):
    html = (HTML.replace('__R__', str(radius))
                .replace('__LW__', str(logo_w))
                .replace('__DARK__', DARK)
                .replace('__LITE__', LITE)
                .replace('__FACE__', FACE)
                .replace('__GOLDRIM__', 'gold' if gold else 'off')
                .replace('__SPY__', str(spark_box[0]))
                .replace('__SPX__', str(spark_box[1]))
                .replace('__SPW__', str(spark_box[2])))
    if not spark:
        html = html.replace('class="spk"', 'class="spk" style="display:none"')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=EXE, env=ENV, args=ARGS)
        pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=2)
        pg.set_content(html)
        pg.wait_for_timeout(300)
        pg.locator('#sq').screenshot(path=os.path.join(OUT, name + '@2x.png'), omit_background=True)
        b.close()
    im = Image.open(os.path.join(OUT, name + '@2x.png')).convert('RGBA')
    im = im.resize((512, 512), Image.LANCZOS)
    im.save(os.path.join(OUT, name), optimize=True)
    os.remove(os.path.join(OUT, name + '@2x.png'))


# any: 스쿼클 + 금속 림 / maskable: 풀블리드 + 안전 영역(80%) 안쪽 로고
shoot('icon-512.png', 118, 372, gold=True, spark=True, spark_box=(40, 38, 66))
shoot('icon-512-maskable.png', 0, 292, gold=False, spark=True, spark_box=(66, 66, 52))

im = Image.open(os.path.join(OUT, 'icon-512.png')).convert('RGBA')
im.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'), optimize=True)
im.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
im.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, 'favicon.png'), optimize=True)
mk = Image.open(os.path.join(OUT, 'icon-512-maskable.png')).convert('RGBA')
mk.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192-maskable.png'), optimize=True)
print('icons:', sorted(f for f in os.listdir(OUT) if f.endswith('.png')))
