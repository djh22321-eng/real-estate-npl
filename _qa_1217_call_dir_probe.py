#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-17 — 라노 1:1 통화 '연결표시/착신' 실측 프로브 (수정 전 증상 재현).

A(발신) 가 B(수신)에게 음성 통화를 걸고, B가 '받기'를 누르지 않은 동안
A 화면의 #cdfBadge 가 ↗ 발신 중 을 유지하는지 확인한다.
"""
import json
import os

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '_shots_1217_call'
BASE = 'https://llano.co.kr/ai/'
V = os.environ.get('QAV', 'dirfix1')

ACC_A = {"id": "u-9831feb88dbe", "name": "검수테스트", "phone": "", "code": "LN-P8K8-YFB9", "friends": [], "avatar": ""}
ACC_B = {"id": "u-104c970f7f54", "name": "검수테스트B1217", "phone": "", "code": "LN-SY3D-PTPZ", "friends": [], "avatar": ""}

os.makedirs(OUT, exist_ok=True)


def acct_script(acc):
    js = ("try{localStorage.setItem('llano.sns.acct.v1', %s);"
          "localStorage.setItem('ai.profile.v2', %s);}catch(e){}") % (
        json.dumps(json.dumps(acc, ensure_ascii=False)),
        json.dumps(json.dumps({"nick": acc["name"], "birth": None}, ensure_ascii=False)))
    return js


def badge(page):
    try:
        return page.evaluate("""() => {
          const b = document.querySelector('#cdfBadge');
          const box = document.querySelector('#callDirFx');
          return {badge: b ? b.textContent.trim() : null,
                  shown: !!(box && !box.hidden),
                  who: (document.querySelector('#cdfWho')||{}).textContent || '',
                  peers: (window.__LLANO_CALL && window.__LLANO_CALL.pcs) ? Object.keys(window.__LLANO_CALL.pcs) : [],
                  peerStates: (window.__LLANO_CALL && window.__LLANO_CALL.pcs)
                     ? Object.keys(window.__LLANO_CALL.pcs).map(k => [k, window.__LLANO_CALL.pcs[k].connectionState]) : [],
                  room: (window.__LLANO_CALL||{}).room || '',
                  netstate: (document.querySelector('#callNetState')||{}).textContent || ''
                 };
        }""")
    except Exception as e:
        return {'err': str(e)[:200]}


errs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(
        executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
        args=['--no-sandbox', '--disable-dev-shm-usage',
              '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
              '--autoplay-policy=no-user-gesture-required'])
    ca = br.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone'])
    cb = br.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone'])
    ca.add_init_script(acct_script(ACC_A))
    cb.add_init_script(acct_script(ACC_B))
    pa = ca.new_page(); pb = cb.new_page()
    for p, tag in ((pa, 'A'), (pb, 'B')):
        p.on('pageerror', lambda e, t=tag: errs.append([t, 'pageerror', str(e)[:200]]))
        p.on('console', lambda m, t=tag: errs.append([t, m.type, m.text[:200]]) if m.type == 'error' else None)

    # B 먼저 켜 둔다(벨을 받을 준비)
    def prep(page):
        """프로필 첫 화면(Get Started)을 닫아 둡니다."""
        for sel in ('#profSkip', '#profSave'):
            try:
                if page.is_visible(sel, timeout=2500):
                    page.click(sel, timeout=3000)
                    page.wait_for_timeout(400)
                    break
            except Exception:
                pass

    pb.goto(BASE + '?v=' + V + 'b', wait_until='domcontentloaded', timeout=60000)
    pb.wait_for_timeout(9000); prep(pb)
    print('B acct:', pb.evaluate("() => { try { return localStorage.getItem('llano.sns.acct.v1'); } catch(e){ return ''; } }")[:80])

    pa.goto(BASE + '?v=' + V + 'a', wait_until='domcontentloaded', timeout=60000)
    pa.wait_for_timeout(9000); prep(pa)
    print('A acct:', pa.evaluate("() => { try { return localStorage.getItem('llano.sns.acct.v1'); } catch(e){ return ''; } }")[:80])

    # A: 📞 바로 전화 → 목록에서 B 선택 → 음성통화
    try:
        pa.click('#btnTopVoice2', timeout=8000)
        pa.wait_for_timeout(1500)
        print('members:', pa.evaluate("() => Array.from(document.querySelectorAll('#cp2Body [data-open]')).map(x=>x.getAttribute('data-open'))"))
        pa.click('#cp2Body [data-open="%s"]' % ACC_B['id'], timeout=8000)
        pa.wait_for_timeout(600)
        pa.screenshot(path=f'{OUT}/A_choose.png')
        pa.click('#cp2Choose [data-choose="voice"]', timeout=8000)
    except Exception as e:
        print('A UI 실패:', str(e)[:400])

    for i in range(8):
        pa.wait_for_timeout(1500)
        st = badge(pa)
        rb = pb.evaluate("() => { const b=document.querySelector('#ringBar'); if(!b) return null; return {txt:b.innerText.replace(/\\n/g,' | '), yes:!!document.querySelector('#ringYes')}; }")
        print('[+%4.1fs] A badge=%r shown=%s peers=%s states=%s | B ring=%s' % (
            (i + 1) * 1.5, st.get('badge'), st.get('shown'), st.get('peers'), st.get('peerStates'), (rb or {}).get('txt') if rb else None))
    pa.screenshot(path=f'{OUT}/A_ringing.png')
    pb.screenshot(path=f'{OUT}/B_ringing.png')

    # B: 받기
    try:
        pb.click('#ringYes', timeout=6000)
        print('B 받기 누름')
    except Exception as e:
        print('B 받기 실패:', str(e)[:300])
    for i in range(10):
        pa.wait_for_timeout(1500)
        st = badge(pa)
        print('[after %4.1fs] A badge=%r states=%s net=%s' % ((i + 1) * 1.5, st.get('badge'), st.get('peerStates'), st.get('netstate')[:40]))
    pa.screenshot(path=f'{OUT}/A_connected.png')
    pb.screenshot(path=f'{OUT}/B_connected.png')

    print('errors:', len(errs))
    for e in errs[:10]:
        print(' -', e)
    ca.close(); cb.close(); br.close()
