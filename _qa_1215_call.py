#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""화상회의 실연결 검수 — 가상 카메라(가짜 장치)로 두 창을 붙여 실제 영상이 오가는지 확인."""
import os

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '_shots_1215_build'
URL = 'https://llano.co.kr/ai/?mode=call&room=llano-estate&v=47'
os.makedirs(OUT, exist_ok=True)

errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(
        executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
        args=['--no-sandbox', '--disable-dev-shm-usage',
              '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
              '--autoplay-policy=no-user-gesture-required'])
    ca = br.new_context(viewport={'width': 1000, 'height': 760}, permissions=['camera', 'microphone'])
    cb = br.new_context(viewport={'width': 1000, 'height': 760}, permissions=['camera', 'microphone'])
    pa = ca.new_page(); pb = cb.new_page()
    for p, tag in ((pa, 'A'), (pb, 'B')):
        p.on('pageerror', lambda e, t=tag: errs.append([t, 'pageerror', str(e)[:200]]))
        p.on('console', lambda m, t=tag: errs.append([t, m.type, m.text[:200]]) if m.type == 'error' else None)
    pa.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pa.wait_for_timeout(3000)
    pb.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pb.wait_for_timeout(12000)

    def snap(p):
        st = {}
        try:
            st['net'] = p.inner_text('#callNetState')
        except Exception:
            st['net'] = ''
        try:
            st['peers'] = [b.inner_text().replace('\n', ' ') for b in p.query_selector_all('#videoGrid .video-box.peer')]
        except Exception:
            st['peers'] = []
        try:
            st['remote_video'] = p.evaluate("""() => {
              const v = document.querySelector('#videoGrid .video-box.peer video');
              if (!v) return null;
              return {w: v.videoWidth, h: v.videoHeight, playing: !v.paused, rs: Math.round(v.readyState)};
            }""")
        except Exception as e:
            st['remote_video'] = str(e)[:120]
        return st

    print('A:', snap(pa))
    print('B:', snap(pb))
    pa.screenshot(path=f'{OUT}/call_A.png')
    pb.screenshot(path=f'{OUT}/call_B.png')
    ca.close(); cb.close(); br.close()

print('errors:', len(errs))
for e in errs[:10]:
    print(' -', e)
