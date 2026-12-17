#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""기존 기능 회귀 스모크 — 전화기(키패드)·음악·SNS·통합 관리자 진입점이 그대로 동작하는지."""
import os
from playwright.sync_api import sync_playwright
CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    c = br.new_context(viewport={'width': 1180, 'height': 820}); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(['pageerror', str(e)[:160]]))
    p.on('console', lambda m: errs.append(['console', m.text[:160]]) if m.type == 'error' else None)
    p.goto('https://llano.co.kr/ai/?v=smoke1', wait_until='domcontentloaded', timeout=60000)
    p.wait_for_timeout(9000)
    def try_click(sel, name):
        try:
            p.click(sel, timeout=4000); p.wait_for_timeout(1200)
            return name + ': OK'
        except Exception as e:
            return name + ': FAIL ' + str(e)[:60]
    print(try_click('#btnDialPad', '키패드'))
    print('  dialpad 보임:', p.evaluate("() => !!document.querySelector('#telDialOverlay, #dialPad, .dp-wrap')"))
    p.keyboard.press('Escape'); p.wait_for_timeout(400)
    print(try_click('#btnMusicRail', '음악'))
    print('  음악 패널:', p.evaluate("() => !!document.querySelector('#musicPanel, .music-sheet, [id*=music]')"))
    p.keyboard.press('Escape'); p.wait_for_timeout(500)
    print(try_click('[data-mode=\"sns\"]', 'SNS 톡'))
    print('  SNS 보임:', p.evaluate("() => { const v=document.querySelector('#snsView'); return !!(v && !v.hidden); }"))
    print('  관리자 모드 버튼:', p.evaluate("() => !!document.querySelector('#railAdminBtn')"))
    print('  프로필 사진 버튼:', p.evaluate("() => !!document.querySelector('#btnProfile')"))
    print('  카메라 통화 진입점:', p.evaluate("() => [!!document.querySelector('#btnTopVoice2'), !!document.querySelector('#btnTopCall2')]"))
    p.screenshot(path='_shots_1217_call/smoke_features.png')
    c.close(); br.close()
print('errors:', len(errs))
for e in errs[:8]: print(' -', e)
