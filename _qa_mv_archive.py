#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🎬 미디어 아카이브 — 로컬 실화면 검수 (PC 1440×900 · 폰 390×844)
   repo 루트를 http 로 띄워 /ceo/assets/* 가 실제로 200 으로 오는지까지 확인합니다."""
import os, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright

BASE = '/workspace/work/llano-repo'
SHOTS = '/workspace/work/_qa1214_mv'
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

PORT = 8841
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE)
class Q(socketserver.TCPServer):
    allow_reuse_address = True
httpd = Q(('127.0.0.1', PORT), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errs, bad = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EXE, args=ARGS, env=ENV)
    for name, w, h, dsf in [('pc', 1440, 900, 1), ('mob', 390, 844, 2)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf,
                            is_mobile=(name == 'mob'), has_touch=(name == 'mob'))
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        pg.goto('http://127.0.0.1:%d/ceo/index.html' % PORT, wait_until='domcontentloaded')
        pg.wait_for_timeout(2500)
        pg.screenshot(path='%s/%s_01_lock.png' % (SHOTS, name))
        # 로컬에는 서버 세션이 없으므로 잠금 화면만 걷어 내고 화면을 봅니다(라이브 검수는 실제 PIN 세션)
        pg.evaluate("var l=document.getElementById('lock'); if(l) l.style.display='none'; var sh=document.getElementById('shell'); if(sh) sh.hidden=false;")
        pg.wait_for_timeout(600)
        pg.screenshot(path='%s/%s_01_home.png' % (SHOTS, name))
        hdr = pg.evaluate("""() => {
          const g=document.getElementById('btnGroupTop');
          if(!g) return {ok:false};
          const r=g.getBoundingClientRect();
          const out={ok:true, w:Math.round(r.width), h:Math.round(r.height), top:Math.round(r.top), right:Math.round(r.right),
            inView: r.top>=0 && r.right<=innerWidth+1 && r.left>=-1,
            label:(g.innerText||'').replace(/\\s+/g,' ').trim()};
          const others=[...document.querySelectorAll('.hbtns > *')].filter(e=>e!==g && e.offsetParent!==null);
          const hits=others.filter(e=>{const b=e.getBoundingClientRect();
            return !(b.right<=r.left+0.5 || b.left>=r.right-0.5 || b.bottom<=r.top+0.5 || b.top>=r.bottom-0.5);}).map(e=>e.id||e.className);
          out.hits=hits; out.navW=innerWidth;
          return out; }""")
        print(name, 'groupbtn', json.dumps(hdr, ensure_ascii=False))
        pg.screenshot(path='%s/%s_01b_header.png' % (SHOTS, name), clip={'x':0,'y':0,'width':w,'height':min(240,h)})
        # 자료함 탭으로
        try:
            pg.locator('[data-tab="vault"]:visible').first.click(timeout=6000)
        except Exception as ex:
            print(name, 'tab click fail', str(ex)[:120])
            pg.screenshot(path='%s/%s_02a_tabfail.png' % (SHOTS, name))
            try:
                pg.locator('[data-act="tab"][data-tab="vault"]').first.click(force=True, timeout=3000)
            except Exception as ex2:
                print(name, 'force fail', str(ex2)[:120])
        pg.wait_for_timeout(1800)
        pg.screenshot(path='%s/%s_02_vault.png' % (SHOTS, name))
        pg.click('#mvOpen')
        pg.wait_for_timeout(1600)
        pg.screenshot(path='%s/%s_03_archive.png' % (SHOTS, name))
        info = pg.evaluate("""() => {
          const imgs=[...document.querySelectorAll('#mvBody .mvimg img')];
          const vids=[...document.querySelectorAll('#mvBody .mvvid')];
          const broken=imgs.filter(i=>i.complete && i.naturalWidth===0).map(i=>i.getAttribute('src'));
          return {imgs:imgs.length, vids:vids.length, broken:broken,
                  loaded:imgs.filter(i=>i.naturalWidth>0).length,
                  groups:[...document.querySelectorAll('#mvGroups .mvgrp')].map(b=>b.textContent.trim()),
                  n:(document.getElementById('mvArcN')||{}).textContent};
        }""")
        print(name, json.dumps(info, ensure_ascii=False))
        if info['broken']:
            bad.append((name, info['broken']))
        # 영상 탭 → 첫 영상 재생
        pg.click('[data-mvtab="video"]')
        pg.wait_for_timeout(700)
        pg.screenshot(path='%s/%s_04_videos.png' % (SHOTS, name))
        pg.click('[data-mvplay]')
        pg.wait_for_timeout(2500)
        vin = pg.evaluate("""() => { const v=document.querySelector('#mvBody video');
            return v? {src:v.currentSrc, rs:v.readyState, w:v.videoWidth, err:v.error?v.error.code:0, t:v.currentTime} : null; }""")
        print(name, 'video', json.dumps(vin, ensure_ascii=False))
        pg.screenshot(path='%s/%s_05_playing.png' % (SHOTS, name))
        # 이미지 탭 → 첫 이미지 라이트박스
        pg.click('[data-mvtab="image"]')
        pg.wait_for_timeout(600)
        pg.click('[data-mvimg]')
        pg.wait_for_timeout(1200)
        lb = pg.evaluate("""() => { const im=document.getElementById('mvLbImg');
            return {open:!document.getElementById('mvLb').hidden, src:im.getAttribute('src'), nw:im.naturalWidth,
                    cap:(document.getElementById('mvLbCap')||{}).textContent.slice(0,120),
                    dl:(document.getElementById('mvLbDown')||{}).getAttribute('href')}; }""")
        print(name, 'lightbox', json.dumps(lb, ensure_ascii=False))
        pg.screenshot(path='%s/%s_06_lightbox.png' % (SHOTS, name))
        ctx.close()
    b.close()
httpd.shutdown()

print('\nCONSOLE ERRORS', len(errs))
for e in errs[:12]:
    print('  -', e[:200])
print('BROKEN', bad)
