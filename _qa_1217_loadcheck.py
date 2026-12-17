#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""배포 후 기본 화면 로드 점검(콘솔 오류·가로 넘침·핵심 요소)."""
import os, sys
from playwright.sync_api import sync_playwright
CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
url = sys.argv[1] if len(sys.argv) > 1 else 'https://llanoone.com/ai/'
errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--disable-dev-shm-usage'])
    for w, h in ((1180, 820), (390, 844)):
        c = br.new_context(viewport={'width': w, 'height': h}); p = c.new_page()
        p.on('pageerror', lambda e: errs.append(['pageerror', str(e)[:160]]))
        p.on('console', lambda m: errs.append(['console', m.text[:160]]) if m.type == 'error' else None)
        p.goto(url + ('?v=loadcheck%d' % w), wait_until='domcontentloaded', timeout=60000)
        p.wait_for_timeout(9000)
        info = p.evaluate("""() => ({ title: document.title,
            ovf: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
            app: !!document.querySelector('#modeTabs'), callBtn: !!document.querySelector('#btnTopVoice2'),
            music: !!document.querySelector('#btnMusicRail'), sns: !!document.querySelector('#snsView'),
            ver: (document.querySelector('script[src*="app.js"]')||{}).src||'' })""")
        print(w, info)
        c.close()
    br.close()
print('errors:', len(errs))
for e in errs[:8]: print(' -', e)
