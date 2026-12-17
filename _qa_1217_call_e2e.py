#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라노 1:1 통화 실측 E2E — 연결표시(↗ 발신 중 → ↗ 연결됨)와 착신 벨.

시나리오
 1. A(발신) → B(수신). B가 받기 전 A 화면은 '↗ 발신 중' 유지 + B 화면에 수신 벨(#ringBar).
    (방에 유령 접속을 심어 두어도 '연결됨'으로 바뀌면 안 됨)
 2. B가 '받기'를 누르면 양쪽 연결 + A 화면 '↗ 연결됨'
 3. B가 끊으면 A 화면이 '연결됨'에 머물지 않음
 4. 화상 통화도 같은 흐름

사용: QAV=<버전태그> python3 _qa_1217_call_e2e.py [--ghost] [--video]
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '_shots_1217_call'
BASE = os.environ.get('QABASE', 'https://llano.co.kr/ai/')
API = 'https://llano-api.djh22321.workers.dev'
V = os.environ.get('QAV', 'dirfix1')

ACC_A = {"id": "u-9831feb88dbe", "name": "검수테스트", "phone": "", "code": "", "friends": [], "avatar": ""}
ACC_B = {"id": "u-104c970f7f54", "name": "검수테스트B1217", "phone": "", "code": "", "friends": [], "avatar": ""}

GHOST = '--ghost' in sys.argv
VIDEO = '--video' in sys.argv
TAG = ('video' if VIDEO else 'voice') + ('_ghost' if GHOST else '')
os.makedirs(OUT, exist_ok=True)


def post(path, body):
    import subprocess
    out = subprocess.run(['curl', '-s', '-m', '20', '-X', 'POST', API + path,
                          '-H', 'Content-Type: application/json',
                          '-H', 'Origin: https://llano.co.kr',
                          '-d', json.dumps(body, ensure_ascii=False)],
                         capture_output=True, text=True)
    try:
        return json.loads(out.stdout)
    except Exception:
        return {'raw': out.stdout[:300], 'err': out.stderr[:200]}


def ensure_accounts():
    """검수 계정이 없으면 만듭니다(이름으로 계정 id 가 정해지므로 같은 id 로 되살아납니다)."""
    for acc in (ACC_A, ACC_B):
        if not acc.get('code'):
            r = post('/ai/sns/members', {'action': 'join', 'name': acc['name'], 'role': 'LLANO 회원', 'flag': '✨'})
            if r and r.get('me'):
                acc['id'] = r['me']['id']
                acc['code'] = r['me'].get('code') or ''
    return ACC_A, ACC_B


def boot_js(acc):
    return ("try{localStorage.setItem('llano.sns.acct.v1', %s);"
            "localStorage.setItem('ai.profile.v2', %s);}catch(e){}") % (
        json.dumps(json.dumps(acc, ensure_ascii=False)),
        json.dumps(json.dumps({"nick": acc["name"], "birth": None}, ensure_ascii=False)))


def st(page):
    return page.evaluate("""() => {
      const b = document.querySelector('#cdfBadge');
      const box = document.querySelector('#callDirFx');
      const call = window.__LLANO_CALL || {};
      const pcs = call.pcs || {};
      const ring = document.querySelector('#ringBar');
      const de = document.documentElement;
      return {
        badge: b ? b.textContent.trim() : null,
        shown: !!(box && !box.hidden && box.offsetParent !== null),
        who: (document.querySelector('#cdfWho') || {}).textContent || '',
        time: (document.querySelector('#cdfTime') || {}).textContent || '',
        room: call.room || '',
        peers: Object.keys(pcs),
        states: Object.keys(pcs).map(k => pcs[k].connectionState + '/' + pcs[k].iceConnectionState),
        net: (document.querySelector('#callNetState') || {}).textContent || '',
        ring: ring ? ring.innerText.replace(/\\n+/g, ' ').slice(0, 90) : null,
        overflow: Math.max(0, de.scrollWidth - de.clientWidth)
      };
    }""")


def prep(page):
    for sel in ('#profSkip', '#profSave'):
        try:
            if page.is_visible(sel, timeout=2000):
                page.click(sel, timeout=2500)
                page.wait_for_timeout(300)
                break
        except Exception:
            pass


def cleanup_accounts():
    """검수 계정을 서버에서 지웁니다(다른 QA 스크립트와 같은 이름을 씁니다)."""
    if os.environ.get('QAKEEP') == '1':
        return
    for acc in (ACC_A, ACC_B):
        if acc.get('id') and acc.get('code'):
            post('/ai/sns/members', {'action': 'leave', 'id': acc['id'], 'code': acc['code']})


errs = []
rows = []
ensure_accounts()


def log(tag, a, b=None):
    line = {'at': round(time.time() - T0, 1), 'step': tag, 'A': a, 'B': b}
    rows.append(line)
    print('[%5.1fs] %-22s A.badge=%-8r peers=%s states=%s net=%s ovf=%s | B.ring=%s' % (
        line['at'], tag, a.get('badge'), a.get('peers'), a.get('states'),
        (a.get('net') or '')[:28], a.get('overflow'), (b or {}).get('ring')))


T0 = time.time()
with sync_playwright() as pw:
    br = pw.chromium.launch(
        executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
        args=['--no-sandbox', '--disable-dev-shm-usage',
              '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
              '--autoplay-policy=no-user-gesture-required'])
    W, H = ((390, 844) if os.environ.get('QAMOBILE') == '1' else (1180, 820))
    ca = br.new_context(viewport={'width': W, 'height': H}, permissions=['camera', 'microphone'])
    cb = br.new_context(viewport={'width': W, 'height': H}, permissions=['camera', 'microphone'])
    ca.add_init_script(boot_js(ACC_A))
    cb.add_init_script(boot_js(ACC_B))
    pa = ca.new_page(); pb = cb.new_page()
    for p, tg in ((pa, 'A'), (pb, 'B')):
        p.on('pageerror', lambda e, t=tg: errs.append([t, 'pageerror', str(e)[:200]]))
        p.on('console', lambda m, t=tg: errs.append([t, m.type, m.text[:200]]) if m.type == 'error' else None)

    pb.goto(BASE + '?v=' + V + TAG + 'b', wait_until='domcontentloaded', timeout=60000)
    pb.wait_for_timeout(8000); prep(pb)
    pa.goto(BASE + '?v=' + V + TAG + 'a', wait_until='domcontentloaded', timeout=60000)
    pa.wait_for_timeout(8000); prep(pa)
    print('A id:', pa.evaluate("() => { try { return JSON.parse(localStorage.getItem('llano.sns.acct.v1')).id } catch(e){ return '' } }"),
          '| B id:', pb.evaluate("() => { try { return JSON.parse(localStorage.getItem('llano.sns.acct.v1')).id } catch(e){ return '' } }"))

    # 유령 접속(다른 세션·남은 presence)을 B의 통화방에 심어 둡니다 — 이 상태에서도 '연결됨'이면 안 됩니다.
    if GHOST:
        r = post('/ai/call/signal', {'action': 'join', 'room': 'dm-' + ACC_B['id'], 'me': 'ghostqa01', 'name': '유령세션', 'g': '', 'l': 'ko'})
        print('ghost presence:', r)

    # ── 통화 걸기 (📞 전화 / 📹 화상) ──
    pid = ACC_B['id']
    if os.environ.get('QAMOBILE') == '1':
        try:
            pa.click('#btnMenu', timeout=5000)
            pa.wait_for_timeout(700)
        except Exception as e:
            print('메뉴 열기 실패:', str(e)[:120])
    pa.click('#btnTopCall2' if VIDEO else '#btnTopVoice2', timeout=8000)
    pa.wait_for_timeout(1200)
    pa.click('#cp2Body [data-open="%s"]' % pid, timeout=8000)
    pa.wait_for_timeout(500)
    pa.click('#cp2Choose [data-choose="%s"]' % ('video' if VIDEO else 'voice'), timeout=8000)
    log('call-pressed', st(pa), st(pb))

    # ── 시나리오 1: B가 받기 전 ──
    ringing = False
    flipped = []
    for i in range(9):
        pa.wait_for_timeout(1500)
        a = st(pa); b = st(pb)
        log('ringing+%ds' % (i + 1) * 1, a, b) if False else None
        log('ringing+%d' % (i + 1), a, b)
        if b.get('ring'):
            ringing = True
        if a.get('badge') and '연결됨' in a['badge'] or (a.get('badge') and 'Connected' in a['badge']):
            flipped.append(round(time.time() - T0, 1))
    (pa.screenshot(path=f'{OUT}/{"mo_" if os.environ.get("QAMOBILE")=="1" else ""}{TAG}_1_A_ringing.png'))
    pb.screenshot(path=f'{OUT}/{TAG}_1_B_ringing.png')

    # ── 시나리오 2: B 받기 ──
    accepted = False
    try:
        pb.click('#ringYes', timeout=6000)
        accepted = True
    except Exception as e:
        print('B 받기 실패:', str(e)[:200])
    conn = []
    for i in range(10):
        pa.wait_for_timeout(1500)
        a = st(pa); b = st(pb)
        log('after-accept+%d' % (i + 1), a, b)
        if a.get('badge') and ('연결됨' in a['badge'] or 'Connected' in a['badge']):
            conn.append(round(time.time() - T0, 1))
    pa.screenshot(path=f'{OUT}/{TAG}_2_A_connected.png')
    pb.screenshot(path=f'{OUT}/{TAG}_2_B_connected.png')

    # ── 시나리오 3: B가 끊기 ──
    hung = False
    for sel in ('#btnCallEnd', '#btnHangup', '#callEnd', '#btnEndCall'):
        try:
            if pb.is_visible(sel, timeout=1200):
                pb.click(sel, timeout=2500); hung = True; break
        except Exception:
            pass
    if not hung:
        print('끊기 버튼 못 찾음 — B 화면 버튼:', pb.evaluate("() => Array.from(document.querySelectorAll('#callView button')).filter(b=>b.offsetParent).map(b=>b.id+':'+(b.textContent||'').trim().slice(0,10))"))
    for i in range(5):
        pa.wait_for_timeout(1500)
        a = st(pa); b = st(pb)
        log('after-hangup+%d' % (i + 1), a, b)
    pa.screenshot(path=f'{OUT}/{TAG}_3_A_hangup.png')

    print('\n결과:')
    print('  벨 표시(#ringBar)     :', ringing)
    print('  받기 전 연결됨으로 바뀐 시각:', flipped or '없음 (정상)')
    print('  받은 뒤 연결됨 시각     :', conn or '없음')
    print('  콘솔·페이지 오류       :', len(errs))
    for e in errs[:8]:
        print('   -', e)
    json.dump(rows, open(f'{OUT}/{TAG}_result.json', 'w'), ensure_ascii=False, indent=1)
    ca.close(); cb.close(); br.close()

cleanup_accounts()
