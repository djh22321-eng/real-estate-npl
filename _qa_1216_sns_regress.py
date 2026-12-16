#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 SNS 톡 개편 후 기존 기능 회귀 검수 (친구추가·영구보존·번역·새 친구방·화상·AI·딥링크)."""
import os, subprocess, sys, time, json
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
PORT = 8143
BASE = 'http://127.0.0.1:%d' % PORT
OUT = '_shots_1216_sns'
os.makedirs(OUT, exist_ok=True)
res = []


def chk(n, ok, d=''):
    res.append((n, bool(ok), str(d)))
    print(('  ✅ ' if ok else '  ❌ ') + n + ('  · ' + str(d) if d else ''))


def api(route):
    """운영 서버로는 아무 것도 보내지 않는 가짜 응답 (친구추가만 성공으로)"""
    try:
        body = json.loads(route.request.post_data or '{}')
    except Exception:
        body = {}
    if route.request.url.endswith('/ai/sns/members') and body.get('action') == 'friend':
        f = body.get('friend') or {}
        return route.fulfill(status=200, content_type='application/json',
                             body=json.dumps({"ok": True, "created": True,
                                              "friend": {"id": "u-mock-1", "name": f.get("name") or "친구",
                                                         "phone": f.get("phone") or "", "role": "번호로 추가한 친구"},
                                              "members": []}, ensure_ascii=False))
    return route.fulfill(status=200, content_type='application/json', body='{"ok":false}')


SEED = """try {
  localStorage.setItem('dh.lang.v1','ko'); localStorage.setItem('llano.one.lang.v1','ko');
  localStorage.setItem('ai.profile.v2', JSON.stringify({nick:'임동호'}));
  localStorage.setItem('llano.sns.tab.v1','friends');
} catch(e){}"""

SRV = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'],
                       cwd='.', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.1)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])

    def new_page(view=(390, 844), url=BASE + '/ai/index.html'):
        ctx = br.new_context(viewport={'width': view[0], 'height': view[1]}, is_mobile=True, has_touch=True,
                             permissions=['camera', 'microphone'])
        ctx.add_init_script(SEED)
        ctx.route('https://llano-api.djh22321.workers.dev/**', api)
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
        pg.goto(url, wait_until='domcontentloaded', timeout=60000)
        pg.wait_for_timeout(2400)
        pg.evaluate("()=>{['#sheetProfile','#sheetInstall'].forEach(s=>{const n=document.querySelector(s);if(n)n.hidden=true;});}")
        return ctx, pg, errs

    ctx, pg, errs = new_page()

    # ① AI 비서
    chk('① AI 비서 화면 정상', pg.is_visible('#thread') and not pg.is_visible('#snsView'))

    # ② SNS 톡 → [＋ 친구 추가] → 번호 시트
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
    pg.wait_for_timeout(600)
    pg.click('#snsAddFriendBtn')
    pg.wait_for_timeout(500)
    chk('② [＋ 친구 추가] → 번호 시트', pg.evaluate("()=>{const s=document.querySelector('#sheetSnsPhone');return !!s && !s.hidden;}"))
    chk('② 친구 번호 추가 탭이 먼저 열림', pg.evaluate("()=>!document.querySelector('#phPaneFriend').hidden"))

    # ③ 번호로 친구 추가 → 1:1 방
    pg.fill('#snsFriendName', '박지훈')
    pg.fill('#snsFriendPhone', '01099998888')
    pg.click('#snsFriendBtn')
    pg.wait_for_timeout(1000)
    chk('③ 친구 추가 → 1:1 톡방 열림', pg.evaluate("()=>!document.querySelector('#snsPaneChat').hidden") and '박지훈' in pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent'))
    pg.evaluate("()=>{const s=document.querySelector('#sheetSnsPhone'); if(s) s.hidden=true;}")
    pg.click('#snsSubtabs button[data-snstab="friends"]')
    pg.wait_for_timeout(400)
    names = pg.eval_on_selector_all('#snsFriendList .fl-txt b', 'els=>els.map(e=>e.textContent)')
    phones = pg.eval_on_selector_all('#snsFriendList .fl-txt em', 'els=>els.map(e=>e.textContent)')
    chk('③ 친구 목록에 박지훈', any('박지훈' in n for n in names), names)
    chk('③ 번호 표시 010-9999-8888', any('010-9999-8888' in p for p in phones), phones)

    # ④ ⋯ 메뉴 → 영구 보존
    pg.evaluate("()=>document.querySelector('#btnMore').click()")
    pg.wait_for_timeout(300)
    chk('④ ⋯ 메뉴 열림', pg.is_visible('#moreMenu'))
    pg.evaluate("()=>document.querySelector('#moreMenu button[data-act=\"archive\"]').click()")
    pg.wait_for_timeout(500)
    chk('④ 🔒 영구 보존 시트', pg.evaluate("()=>{const s=document.querySelector('#sheetArchive');return !!s && !s.hidden;}"))
    pg.click('#arcClose')
    pg.wait_for_timeout(250)

    # ⑤ 대화방 → 글로벌 오픈톡 → 번역 ON/OFF
    pg.click('#snsSubtabs button[data-snstab="rooms"]')
    pg.wait_for_timeout(400)
    rows = pg.eval_on_selector_all('.sns-room-row .rr-txt b', 'els=>els.map(e=>e.textContent)')
    chk('⑤ 대화방 목록 %d개' % len(rows), len(rows) >= 4, rows)
    idx = next(i for i, r in enumerate(rows) if '글로벌' in r) + 1
    pg.click('.sns-room-row:nth-child(%d)' % idx)
    pg.wait_for_timeout(500)
    chk('⑤ 글로벌 오픈톡 입장', '글로벌' in pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent'),
        pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent'))
    t0 = pg.eval_on_selector('#snsTransBtn', 'e=>e.textContent')
    pg.click('#snsTransBtn')
    pg.wait_for_timeout(300)
    t1 = pg.eval_on_selector('#snsTransBtn', 'e=>e.textContent')
    chk('⑤ 번역 ON/OFF 토글', t0 != t1, (t0, t1))
    pg.click('#snsTransBtn')
    pg.wait_for_timeout(200)

    # ⑥ 새 친구방 (prompt)
    pg.click('#snsBackToList')
    pg.wait_for_timeout(300)
    pg.once('dialog', lambda d: d.accept('가족방'))
    pg.click('#snsNewRoom')
    pg.wait_for_timeout(700)
    rooms2 = pg.eval_on_selector_all('.sns-room-row .rr-txt b', 'els=>els.map(e=>e.textContent)')
    chk('⑥ 새 친구방 생성 + 바로 입장',
        any('가족방' in r for r in rooms2) and '가족방' in pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent'), rooms2)
    pg.screenshot(path=OUT + '/regress_rooms.png')

    # ⑦ 화상·전화 화면 (레이아웃 크기까지)
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"call\"]').click()")
    pg.wait_for_timeout(1200)
    box = pg.evaluate("""()=>{const c=document.querySelector('#callView');const r=c.getBoundingClientRect();
        return {hidden:c.hidden,w:Math.round(r.width),h:Math.round(r.height),parent:c.parentElement.id||c.parentElement.tagName};}""")
    chk('⑦ 화상·전화 화면 정상 크기', box['hidden'] is False and box['w'] > 300 and box['h'] > 300 and box['parent'] != 'snsView', box)
    chk('⑦ 이전 SNS 화면 숨김', not pg.is_visible('#snsView'))
    pg.screenshot(path=OUT + '/regress_call.png')

    # ⑧ AI 비서 복귀
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"ai\"]').click()")
    pg.wait_for_timeout(500)
    chk('⑧ AI 비서 복귀', pg.is_visible('#thread') and not pg.is_visible('#snsView'))

    chk('⑨ 콘솔·페이지 오류 0', len(errs) == 0, errs[:3])
    ctx.close()

    # ⑩ 딥링크 ?room=global → 대화창 바로
    ctx2, p2, errs2 = new_page(url=BASE + '/ai/index.html?invite=%ED%85%8C%EC%8A%A4%ED%8A%B8&room=global')
    chk('⑩ ?room= 딥링크 → 그 대화방 바로', p2.evaluate("()=>!document.querySelector('#snsPaneChat').hidden"),
        p2.eval_on_selector('#snsRoomTitle', 'e=>e.textContent'))
    p2.screenshot(path=OUT + '/regress_deeplink.png')
    ctx2.close()
    br.close()

SRV.terminate()
bad = [r for r in res if not r[1]]
print('\n결과: %d/%d 통과' % (len(res) - len(bad), len(res)))
for r in bad:
    print('  FAIL:', r[0], r[2])
sys.exit(0 if not bad else 1)
