#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""빈 목록 보조 버튼 2개 실측 — [📱 내 폰 연락처에서 가져오기] · [☎ 번호 직접 눌러 걸기]"""
import os
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '/workspace/downloads/1217_call_picker_fix'
BASE = os.environ.get('QABASE', 'https://llano.co.kr/ai/')

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--disable-dev-shm-usage'])
    c = br.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR')
    p = c.new_page()
    errs = []
    p.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:160]))
    p.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    p.goto(BASE + '?v=cpact1', wait_until='domcontentloaded', timeout=70000)
    p.wait_for_timeout(8000)
    try:
        p.click('#profSkip', timeout=3000); p.wait_for_timeout(500)
    except Exception:
        pass
    p.click('#modeTabs button[data-mode="call"]'); p.wait_for_timeout(1000)
    has_contacts = p.evaluate("() => !!(navigator.contacts && navigator.contacts.select)")
    print('navigator.contacts 지원:', has_contacts)

    # [📱 내 폰 연락처에서 가져오기] — 미지원 브라우저면 안내 후 친구 추가 시트
    p.click('#callPick [data-cpact="contacts"]'); p.wait_for_timeout(1200)
    sheet = p.evaluate("()=>{const e=document.querySelector('#sheetSnsPhone');return !!(e&&!e.hidden)}")
    pane = p.evaluate("()=>{const e=document.querySelector('#phPaneFriend');return !!(e&&!e.hidden)}")
    toast = p.evaluate("()=>{const t=document.querySelector('.toast,.tp-toast,#toast');return t?t.innerText.trim().slice(0,80):''}")
    print('연락처(미지원) → 친구 추가 시트:', sheet, '/ 친구 탭:', pane, '/ 안내:', toast)
    p.screenshot(path=f'{OUT}/mo_08_contacts_fallback.png')
    p.click('#snsPhoneClose'); p.wait_for_timeout(600)

    # [☎ 번호 직접 눌러 걸기] → 키패드
    p.click('#modeTabs button[data-mode="call"]'); p.wait_for_timeout(900)
    p.click('#callPick [data-cpact="pad"]'); p.wait_for_timeout(1500)
    pad = p.evaluate("()=>{const e=document.querySelector('#dialPad');return !!(e&&!e.hidden)}")
    print('☎ 번호 직접 → 키패드 열림:', pad)
    p.screenshot(path=f'{OUT}/mo_09_pad.png')
    ovf = p.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})")
    print('가로 넘침:', max(0, ovf['sw'] - ovf['cw']), 'px')
    print('콘솔 오류:', [e for e in errs if 'favicon' not in e.lower()][:3])
    c.close(); br.close()
