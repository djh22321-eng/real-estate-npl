#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""📱 라노 AI 앱 아이콘 생성 (2026-12-13)
   · llano_logo_v4_mark.svg 를 흰색·금색·민트로 다시 칠해 진초록 바탕 위에 올립니다.
   · 512(any) · 512(maskable) · 192 · 192(maskable) · apple-touch 180 · favicon 64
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

mark = open('/workspace/work/llano-repo/assets/llano_logo_v4_mark.svg', encoding='utf-8').read()
mark = mark.replace('#004020', '#FFFFFF').replace('#C19423', '#F0CB77').replace('#007C44', '#57E0AC')

HTML = """<!doctype html><meta charset="utf-8"><style>
*{margin:0;padding:0}body{background:transparent}
#sq{width:512px;height:512px;display:grid;place-items:center;
  background:radial-gradient(130% 130% at 18% 6%, #1E9A70 0%, #0C553F 52%, #072E23 100%);
  border-radius:__RADIUS__px}
.wrap{height:__H__px}
.wrap svg{height:100%;width:auto;display:block;filter:drop-shadow(0 8px 22px rgba(0,0,0,.22))}
</style><div id="sq"><div class="wrap">__MARK__</div></div>"""


def shoot(name, radius, height):
    html = HTML.replace('__RADIUS__', str(radius)).replace('__H__', str(height)).replace('__MARK__', mark)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=EXE, env=ENV, args=ARGS)
        pg = b.new_page(viewport={'width': 512, 'height': 512})
        pg.set_content(html)
        pg.wait_for_timeout(220)
        pg.locator('#sq').screenshot(path=os.path.join(OUT, name), omit_background=True)
        b.close()


shoot('icon-512.png', 118, 300)
shoot('icon-512-maskable.png', 0, 250)

im = Image.open(os.path.join(OUT, 'icon-512.png')).convert('RGBA')
im.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'))
im.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
im.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, 'favicon.png'))
mk = Image.open(os.path.join(OUT, 'icon-512-maskable.png')).convert('RGBA')
mk.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192-maskable.png'))
print('icons:', sorted(f for f in os.listdir(OUT) if f.endswith('.png')))
