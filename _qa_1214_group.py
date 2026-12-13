#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🏛️ /group/ 라노 그룹 본사 포털 — PC(1440×900)·폰(390×844) 실화면 검수 (2026-12-14)"""
import os
from playwright.sync_api import sync_playwright

BASE = '/workspace/work/llano-repo'
URL = 'file://' + BASE + '/group/index.html'
SHOTS = '/workspace/work/_qa1214_group'
EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
ARGS = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote',
        '--autoplay-policy=no-user-gesture-required', '--font-render-hinting=none']
ENV = dict(os.environ)
for p0 in ('/workspace/_chromedeps/root/usr/lib/x86_64-linux-gnu',
           '/workspace/.local/chromedeps/root/usr/lib/x86_64-linux-gnu'):
    if os.path.isdir(p0):
        ENV['LD_LIBRARY_PATH'] = p0 + ((':' + ENV['LD_LIBRARY_PATH']) if ENV.get('LD_LIBRARY_PATH') else '')
        break
os.makedirs(SHOTS, exist_ok=True)

errs, fails = [], []


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)[:300]))
    if not cond:
        fails.append(name)


def hook(pg, tag=''):
    pg.on('console', lambda m: errs.append(tag + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(tag + 'PAGEERROR ' + str(e)))


with sync_playwright() as p:
    # ── PC ──────────────────────────────────────────────
    br = p.chromium.launch(executable_path=EXE, args=ARGS, env=ENV)
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
    pg = ctx.new_page(); hook(pg)
    pg.set_default_timeout(20000)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(1500)

    check('title', 'LLANO GROUP' in pg.title(), pg.title())
    check('히어로 배경', pg.evaluate("()=>{var i=document.querySelector('.hero-bg img');return i&&i.complete&&i.naturalWidth>0}"))
    check('로고', pg.evaluate("()=>{var i=document.querySelector('.brand img');return i&&i.complete&&i.naturalWidth>0}"))
    check('회장 포트레이트', pg.evaluate("()=>{var i=document.querySelector('.portrait img');return i&&i.complete&&i.naturalWidth>0}"))
    check('지도 거점 27개', pg.locator('#dots circle.dot').count() == 27, pg.locator('#dots circle.dot').count())
    check('지도 육지 path', pg.evaluate("()=>{var p=document.querySelector('#world .land');return p&&p.getAttribute('d').length>10000}"))
    check('연결선 26개', pg.locator('#arcs path.arc').count() == 26, pg.locator('#arcs path.arc').count())
    check('지사 카드 6', pg.locator('.bfigure').count() == 6, pg.locator('.bfigure').count())
    check('갤러리 12', pg.locator('#gallery .gal figure').count() == 12, pg.locator('#gallery .gal figure').count())
    check('부서 8', pg.locator('.dept').count() == 8, pg.locator('.dept').count())
    check('층 카드 8', pg.locator('.floor').count() == 8, pg.locator('.floor').count())
    check('영상 source', pg.evaluate("()=>document.querySelector('#tour source').getAttribute('src')"))
    pg.screenshot(path=f'{SHOTS}/pc-hero.png')

    # 섹션별 스크린샷
    for sec in ['greeting', 'vision', 'vision-video', 'hq', 'floors', 'data', 'depts', 'global', 'gallery', 'biz']:
        pg.evaluate(f"()=>document.getElementById('{sec}').scrollIntoView()")
        pg.wait_for_timeout(850)
        pg.screenshot(path=f'{SHOTS}/pc-{sec}.png')

    # 라이트박스 — 층별 사진
    pg.evaluate("()=>document.getElementById('floors').scrollIntoView()"); pg.wait_for_timeout(400)
    pg.locator('.floor .ph').nth(0).click(); pg.wait_for_timeout(700)
    check('라이트박스(층별)', pg.locator('#lb.on').count() == 1)
    check('라이트박스 이미지', pg.evaluate("()=>{var i=document.getElementById('lbImg');return i.complete&&i.naturalWidth>0}"))
    pg.screenshot(path=f'{SHOTS}/pc-lightbox-floor.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(350)

    # 라이트박스 — 지사 사진
    pg.evaluate("()=>document.querySelector('.branches').scrollIntoView()"); pg.wait_for_timeout(500)
    pg.locator('.bfigure').nth(1).click(); pg.wait_for_timeout(700)
    check('라이트박스(지사)', pg.locator('#lb.on').count() == 1)
    pg.screenshot(path=f'{SHOTS}/pc-lightbox-branch.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

    # 지도 거점 클릭 → 지사 사진 확대
    pg.evaluate("()=>document.getElementById('global').scrollIntoView()"); pg.wait_for_timeout(500)
    pg.evaluate("()=>{document.querySelector('#dots g[data-c=\"US\"] circle.dot').dispatchEvent(new MouseEvent('click',{bubbles:true}))}")
    pg.wait_for_timeout(700)
    check('지도 클릭→지사 사진', pg.locator('#lb.on').count() == 1)
    info = pg.evaluate("()=>document.getElementById('mapInfo').textContent")
    check('지도 정보 표시', '미국' in info, info)
    pg.screenshot(path=f'{SHOTS}/pc-map-click.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

    # 화질 토글
    q0 = pg.evaluate("()=>document.getElementById('qTxt').textContent")
    pg.locator('#qChip').click(); pg.wait_for_timeout(600)
    q1 = pg.evaluate("()=>document.getElementById('qTxt').textContent")
    check('화질 토글', q0 != q1, (q0, q1))

    # 유튜브
    pg.evaluate("()=>document.getElementById('vision-video').scrollIntoView()"); pg.wait_for_timeout(300)
    pg.locator('#yt').click(); pg.wait_for_timeout(1200)
    check('유튜브 iframe', pg.locator('#yt iframe').count() == 1)
    pg.screenshot(path=f'{SHOTS}/pc-youtube.png')

    pg.evaluate("()=>window.scrollTo(0,0)"); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{SHOTS}/pc-full.png', full_page=True, timeout=60000)
    br.close()

    # ── 모바일 ──────────────────────────────────────────
    br = p.chromium.launch(executable_path=EXE, args=ARGS, env=ENV)
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                         user_agent='Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Mobile Safari/537.36')
    pg = ctx.new_page(); hook(pg, 'M ')
    pg.set_default_timeout(20000)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(1400)
    pg.screenshot(path=f'{SHOTS}/mob-hero.png')
    over = pg.evaluate("()=>[document.documentElement.scrollWidth, window.innerWidth]")
    check('모바일 가로 넘침 없음', over[0] <= over[1] + 2, over)
    pg.locator('#burger').click(); pg.wait_for_timeout(400)
    check('모바일 메뉴', pg.locator('#nav.open').count() == 1)
    pg.screenshot(path=f'{SHOTS}/mob-menu.png')
    pg.locator('#burger').click(); pg.wait_for_timeout(300)
    for sec in ['greeting', 'vision', 'hq', 'floors', 'data', 'depts', 'global', 'gallery', 'biz']:
        pg.evaluate(f"()=>document.getElementById('{sec}').scrollIntoView()")
        pg.wait_for_timeout(750)
        pg.screenshot(path=f'{SHOTS}/mob-{sec}.png')
    pg.evaluate("()=>window.scrollTo(0,0)"); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{SHOTS}/mob-full.png', full_page=True, timeout=60000)
    br.close()

print('\n콘솔 오류', len(errs))
for e in errs[:10]:
    print('   ', e[:220])
print('실패', len(fails), fails)
print('샷', SHOTS)
