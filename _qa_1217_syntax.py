#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""패치한 JS 두 개를 브라우저 파서로 문법 검사(실행 없이 new Function 으로 파싱만)."""
import os
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
FILES = ['/workspace/work/llano-repo/ai/app.js', '/workspace/work/llano-api/worker.js']

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--disable-dev-shm-usage'])
    p = br.new_page()
    p.goto('about:blank')
    for f in FILES:
        src = open(f, encoding='utf-8').read()
        try:
            r = p.evaluate("""(src) => { try { new Function(src); return ['ok', src.length]; }
                                       catch (e) { return ['err', String(e && e.message || e).slice(0, 300)]; } }""", src)
        except Exception as e:
            r = ['toolerr', str(e)[:200]]
        print(f.split('/')[-1], '→', r)
    br.close()
