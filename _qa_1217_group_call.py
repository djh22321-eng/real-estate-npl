#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모임방(다자간) 회귀 검수 — 두 브라우저가 같은 모임방에 들어가 실제 영상이 오가는지."""
import json
import os
import time

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '_shots_1217_call'
BASE = os.environ.get('QABASE', 'https://llano.co.kr/ai/')
V = os.environ.get('QAV', 'grp1')
ROOM = 'qa1217' + str(int(time.time()))[5:]

A = {"id": "u-9831feb88dbe", "name": "검수테스트", "phone": "", "code": "LN-P8K8-YFB9", "friends": [], "avatar": ""}
B = {"id": "u-104c970f7f54", "name": "검수테스트B1217", "phone": "", "code": "LN-SY3D-PTPZ", "friends": [], "avatar": ""}
os.makedirs(OUT, exist_ok=True)


def boot(acc):
    return ("try{localStorage.setItem('llano.sns.acct.v1', %s);"
            "localStorage.setItem('ai.profile.v2', %s);}catch(e){}") % (
        json.dumps(json.dumps(acc, ensure_ascii=False)),
        json.dumps(json.dumps({"nick": acc["name"], "birth": None}, ensure_ascii=False)))


def st(p):
    return p.evaluate("""() => {
      const c = window.__LLANO_CALL || {}, pcs = c.pcs || {};
      const v = document.querySelector('#videoGrid .video-box.peer video');
      return { room: c.room || '', peers: Object.keys(pcs),
               states: Object.keys(pcs).map(k => pcs[k].connectionState),
               videos: document.querySelectorAll('#videoGrid .video-box.peer').length,
               rv: v ? [v.videoWidth, v.videoHeight, !v.paused] : null,
               badge: (document.querySelector('#cdfBadge') || {}).textContent || '',
               net: (document.querySelector('#callNetState') || {}).textContent || '',
               ovf: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
    }""")


errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
        args=['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-device-for-media-stream',
              '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    W, H = ((390, 844) if os.environ.get('QAMOBILE') == '1' else (1180, 820))
    ca = br.new_context(viewport={'width': W, 'height': H}, permissions=['camera', 'microphone'])
    cb = br.new_context(viewport={'width': W, 'height': H}, permissions=['camera', 'microphone'])
    ca.add_init_script(boot(A)); cb.add_init_script(boot(B))
    pa = ca.new_page(); pb = cb.new_page()
    for p, tg in ((pa, 'A'), (pb, 'B')):
        p.on('pageerror', lambda e, t=tg: errs.append([t, 'pageerror', str(e)[:160]]))
        p.on('console', lambda m, t=tg: errs.append([t, m.type, m.text[:160]]) if m.type == 'error' else None)
    url = BASE + '?mode=call&room=' + ROOM + '&v=' + V
    pa.goto(url, wait_until='domcontentloaded', timeout=60000)
    pa.wait_for_timeout(9000)
    pb.goto(url, wait_until='domcontentloaded', timeout=60000)
    pb.wait_for_timeout(6000)
    for i in range(8):
        pb.wait_for_timeout(2000)
        print('[+%2ds] A=%s' % ((i + 1) * 2, st(pa)))
        print('        B=%s' % st(pb))
    tagm = 'mo' if os.environ.get('QAMOBILE') == '1' else 'pc'
    pa.screenshot(path=f'{OUT}/group_{tagm}_A.png')
    pb.screenshot(path=f'{OUT}/group_{tagm}_B.png')
    ok_a = st(pa); ok_b = st(pb)
    print('\n결과: 방=%s | A연결=%s B연결=%s | 원격영상 A=%s B=%s | 오류=%d' % (
        ROOM, 'connected' in ok_a['states'], 'connected' in ok_b['states'],
        ok_a['rv'], ok_b['rv'], len(errs)))
    for e in errs[:6]:
        print('  -', e)
    ca.close(); cb.close(); br.close()
