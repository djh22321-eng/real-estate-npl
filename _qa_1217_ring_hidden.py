#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""착신 벨 — 수신자 화면이 가려져(다른 앱·화면 꺼짐) 있어도 벨이 오는지 실측.

수정 전: ringPeek 이 document.hidden 이면 아예 확인하지 않아 벨이 사라졌습니다.
수정 후: 가려진 동안 12초에 한 번 확인하고, 화면으로 돌아오면 즉시 확인합니다.
"""
import json
import os
import time

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '_shots_1217_call'
BASE = os.environ.get('QABASE', 'https://llano.co.kr/ai/')
V = os.environ.get('QAV', 'hidden1')

ACC_A = {"id": "u-9831feb88dbe", "name": "검수테스트", "phone": "", "code": "", "friends": [], "avatar": ""}
ACC_B = {"id": "u-104c970f7f54", "name": "검수테스트B1217", "phone": "", "code": "", "friends": [], "avatar": ""}
os.makedirs(OUT, exist_ok=True)

HIDE_JS = """
window.__QA_HIDDEN = false;
try {
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return !!window.__QA_HIDDEN; } });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return window.__QA_HIDDEN ? 'hidden' : 'visible'; } });
} catch (e) {}
"""


def post(path, body):
    import subprocess
    out = subprocess.run(['curl', '-s', '-m', '20', '-X', 'POST', 'https://llano-api.djh22321.workers.dev' + path,
                          '-H', 'Content-Type: application/json', '-H', 'Origin: https://llano.co.kr',
                          '-d', json.dumps(body, ensure_ascii=False)], capture_output=True, text=True)
    try:
        return json.loads(out.stdout)
    except Exception:
        return {}


def ensure_accounts():
    for acc in (ACC_A, ACC_B):
        if not acc.get('code'):
            r = post('/ai/sns/members', {'action': 'join', 'name': acc['name'], 'role': 'LLANO 회원', 'flag': '✨'})
            if r and r.get('me'):
                acc['id'] = r['me']['id']
                acc['code'] = r['me'].get('code') or ''
    return ACC_A, ACC_B


def boot_js(acc, hide=False):
    js = ("try{localStorage.setItem('llano.sns.acct.v1', %s);"
          "localStorage.setItem('ai.profile.v2', %s);}catch(e){}") % (
        json.dumps(json.dumps(acc, ensure_ascii=False)),
        json.dumps(json.dumps({"nick": acc["name"], "birth": None}, ensure_ascii=False)))
    return (HIDE_JS + js) if hide else js


def prep(page):
    for sel in ('#profSkip', '#profSave'):
        try:
            if page.is_visible(sel, timeout=2000):
                page.click(sel, timeout=2500); page.wait_for_timeout(300); break
        except Exception:
            pass


def cleanup_accounts():
    if os.environ.get('QAKEEP') == '1':
        return
    for acc in (ACC_A, ACC_B):
        if acc.get('id') and acc.get('code'):
            post('/ai/sns/members', {'action': 'leave', 'id': acc['id'], 'code': acc['code']})


errs = []
ensure_accounts()
T0 = time.time()
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
        args=['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-device-for-media-stream',
              '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    ca = br.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone'],
                        service_workers='block' if os.environ.get('QABACK') == '1' else 'allow')
    cb = br.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone'],
                        service_workers='block' if os.environ.get('QABACK') == '1' else 'allow')
    ca.add_init_script(boot_js(ACC_A))
    cb.add_init_script(boot_js(ACC_B, hide=True))
    pa = ca.new_page(); pb = cb.new_page()
    for p, tg in ((pa, 'A'), (pb, 'B')):
        p.on('pageerror', lambda e, t=tg: errs.append([t, 'pageerror', str(e)[:200]]))
        p.on('console', lambda m, t=tg: errs.append([t, m.type, m.text[:200]]) if m.type == 'error' else None)

    pb.goto(BASE + '?v=' + V + 'b', wait_until='domcontentloaded', timeout=60000)
    pb.wait_for_timeout(8000); prep(pb)
    pa.goto(BASE + '?v=' + V + 'a', wait_until='domcontentloaded', timeout=60000)
    pa.wait_for_timeout(8000); prep(pa)

    if os.environ.get('QABACK') == '1':
        old = open('ai/_bak_app_1217_pre_calldir.js', encoding='utf-8').read()

        def _serve(body):
            def _h(route, request=None):
                try:
                    route.fulfill(status=200, content_type='application/javascript', body=body)
                except Exception:
                    pass
            return _h

        for p in (pa, pb):
            p.route('**/ai/app.js*', _serve(old))
            p.reload(wait_until='domcontentloaded', timeout=60000)
        pa.wait_for_timeout(8000); prep(pa)
        pb.wait_for_timeout(8000); prep(pb)
        print('수정 전 app.js(백업)로 되돌려 시험합니다 ·', pa.evaluate("() => !!document.querySelector('#callDirFx') && (typeof window.__LLANO_CALL)"))

    # B를 '가려진 상태'로 만듭니다(다른 앱을 보고 있는 폰과 같은 상태)
    pb.evaluate("() => { window.__QA_HIDDEN = true; document.dispatchEvent(new Event('visibilitychange')); }")
    print('B hidden =', pb.evaluate("() => document.hidden"))
    pb.screenshot(path=f'{OUT}/hidden_0_B_before.png')

    pa.click('#btnTopVoice2', timeout=8000)
    pa.wait_for_timeout(1200)
    pa.click('#cp2Body [data-open="%s"]' % ACC_B['id'], timeout=8000)
    pa.wait_for_timeout(500)
    pa.click('#cp2Choose [data-choose="voice"]', timeout=8000)
    print('통화 걸었습니다 (B는 가려진 상태)')

    ring_at = None
    for i in range(14):
        pb.wait_for_timeout(1000)
        has = pb.evaluate("() => !!document.querySelector('#ringBar')")
        if has and ring_at is None:
            ring_at = round(time.time() - T0, 1)
        print('  +%2ds  hidden=%s  ringBar=%s' % (i + 1, pb.evaluate("() => document.hidden"), has))
        if has:
            break
    pb.screenshot(path=f'{OUT}/hidden_1_B_ring_hidden.png')

    # 화면으로 돌아옴 → 즉시 확인
    t_vis = round(time.time() - T0, 1)
    pb.evaluate("() => { window.__QA_HIDDEN = false; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }")
    pb.wait_for_timeout(1500)
    print('화면 복귀 후 ringBar =', pb.evaluate("() => !!document.querySelector('#ringBar')"))
    pb.screenshot(path=f'{OUT}/hidden_2_B_after_visible.png')

    # 받기
    ok = False
    try:
        pb.click('#ringYes', timeout=5000); ok = True
    except Exception as e:
        print('받기 실패:', str(e)[:160])
    for i in range(8):
        pa.wait_for_timeout(1500)
        b = pa.evaluate("""() => { const b=document.querySelector('#cdfBadge');
            const p=(window.__LLANO_CALL||{}).pcs||{};
            return [b?b.textContent.trim():null, Object.keys(p).map(k=>p[k].connectionState)]; }""")
        print('  A:', b)
        if b[0] and '연결됨' in b[0]:
            break
    pa.screenshot(path=f'{OUT}/hidden_3_A_connected.png')

    print('\n결과: 벨 도착(hidden 상태) =', ring_at, '| 받기 =', ok, '| 오류 =', len(errs))
    for e in errs[:6]:
        print('  -', e)
    ca.close(); cb.close(); br.close()

cleanup_accounts()
