#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 배포 검수 — llano.co.kr / llanoone.com / llanoone.kr 세 도메인 실제 화면 확인.
   (운영 DB에 아무 것도 쓰지 않도록 프로필 이름 없이 열고, 화면·번역·넘침만 확인합니다)"""
import os, sys, json
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
DOMAINS = ['llano.co.kr', 'llanoone.com', 'llanoone.kr']
OUT = '/workspace/downloads'
LOCAL = '_shots_1216_live'
os.makedirs(LOCAL, exist_ok=True)
res = []


def chk(n, ok, d=''):
    res.append((n, bool(ok), str(d)))
    print(('  ✅ ' if ok else '  ❌ ') + n + ('  · ' + str(d) if d else ''))


SEED = """try {
  localStorage.setItem('dh.lang.v1','ko'); localStorage.setItem('llano.one.lang.v1','ko');
  localStorage.setItem('ai.profile.v2', JSON.stringify({nick:''}));
  localStorage.setItem('llano.theme.sns.v1','prairie');
  localStorage.setItem('llano.sns.tab.v1','friends');
} catch(e){}"""


def open_page(br, host, w, h, mobile):
    ctx = br.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile,
                         device_scale_factor=2 if mobile else 1)
    ctx.add_init_script(SEED)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    pg.goto('https://%s/ai/' % host, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(3000)
    pg.evaluate("()=>{['#sheetProfile','#sheetInstall','#sheetBirth'].forEach(s=>{const n=document.querySelector(s);if(n)n.hidden=true;});}")
    return ctx, pg, errs


with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                            args=['--no-sandbox', '--disable-dev-shm-usage'])

    # ── 세 도메인 모두 새 버전인지
    for host in DOMAINS:
        ctx, pg, errs = open_page(br, host, 390, 844, True)
        ver = pg.evaluate("()=>fetch('/ai/sw.js').then(r=>r.text()).then(t=>(t.match(/llano-ai-[a-z0-9-]+/)||[''])[0])")
        has = pg.evaluate("()=>!!document.querySelector('#snsSubtabs')")
        pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
        pg.wait_for_timeout(800)
        tabs = pg.eval_on_selector_all('#snsSubtabs button', 'els=>els.map(e=>e.innerText.trim())')
        chk('%s · 서비스워커 %s' % (host, ver), ver == 'llano-ai-v127-friendstab2' and has, ver)
        chk('%s · [👥 친구][💬 대화방] 탭' % host, len(tabs) == 3 and '친구' in tabs[0] and '대화방' in tabs[1], tabs)
        chk('%s · 콘솔오류 0' % host, len(errs) == 0, errs[:2])
        ctx.close()

    # ── PC 1440×900 (llano.co.kr)
    ctx, pg, errs = open_page(br, 'llano.co.kr', 1440, 900, False)
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
    pg.wait_for_timeout(1000)
    rows = pg.evaluate("""()=>[...document.querySelectorAll('#snsFriendList .fl-row')].map(row=>{
      const b=row.querySelector('.fl-txt b'), em=row.querySelector('.fl-txt em');
      const btns=[...row.querySelectorAll('.fl-acts button')];
      return {name:b.textContent, trunc:b.scrollWidth>b.clientWidth+1,
              btns:btns.map(x=>x.innerText.trim()),
              right:Math.round(btns[btns.length-1].getBoundingClientRect().right), vw:window.innerWidth};
    })""")
    chk('PC · 친구 %d명 · 이름 잘림 0' % len(rows), len(rows) >= 6 and not any(r['trunc'] for r in rows), rows[:2])
    chk('PC · [💬 톡][📞 전화] 2버튼 · 화면 안',
        all(len(r['btns']) == 2 and '💬' in r['btns'][0] and '📞' in r['btns'][1] and r['right'] <= r['vw'] + 1 for r in rows))
    ovf = pg.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1")
    chk('PC · 가로 넘침 0', ovf)
    pg.screenshot(path=OUT + '/sns_friends_pc_1440.png')
    pg.screenshot(path=LOCAL + '/friends_pc.png')

    name0 = pg.eval_on_selector('.fl-row .fl-txt b', 'e=>e.textContent')
    pg.click('.fl-row .fl-who')
    pg.wait_for_timeout(800)
    chk('PC · 친구 클릭 → 1:1 톡', ('#snsPaneChat' and pg.evaluate("()=>!document.querySelector('#snsPaneChat').hidden")
                                and name0 in pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent')))
    chk('PC · 입력창 포커스', pg.evaluate("()=>document.activeElement && document.activeElement.id==='snsInput'"))
    pg.fill('#snsInput', '안녕하세요! 반갑습니다 😊')
    pg.wait_for_timeout(2600)
    pg.screenshot(path=OUT + '/sns_chat_pc_1440.png')
    chk('PC · 콘솔오류 0', len(errs) == 0, errs[:2])
    ctx.close()

    # ── 모바일 390×844
    ctx, pg, errs = open_page(br, 'llano.co.kr', 390, 844, True)
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
    pg.wait_for_timeout(900)
    pg.screenshot(path=OUT + '/sns_friends_mobile_390.png')
    pg.click('.sns-room-row') if False else None
    pg.click('.fl-row .fl-who')
    pg.wait_for_timeout(900)
    chk('모바일 · 친구 클릭 → 1:1 톡 + 입력창', pg.evaluate("()=>!document.querySelector('#snsPaneChat').hidden && document.activeElement.id==='snsInput'"))
    pg.fill('#snsInput', '안녕하세요! 반갑습니다 😊')
    pg.wait_for_timeout(2600)
    pg.screenshot(path=OUT + '/sns_chat_mobile_390.png')
    # 대화방 목록도 확인
    pg.click('#snsBackToList')
    pg.wait_for_timeout(400)
    pg.click('#snsSubtabs button[data-snstab="rooms"]')
    pg.wait_for_timeout(600)
    chk('모바일 · 대화방 목록', pg.evaluate("()=>!document.querySelector('#snsPaneRooms').hidden")
        and pg.eval_on_selector_all('.sns-room-row', 'e=>e.length') >= 4)
    pg.screenshot(path=LOCAL + '/rooms_mobile.png')
    chk('모바일 · 콘솔오류 0', len(errs) == 0, errs[:2])
    ctx.close()

    # ── 320×568
    ctx, pg, errs = open_page(br, 'llanoone.com', 320, 568, True)
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
    pg.wait_for_timeout(900)
    ok320 = pg.evaluate("""()=>{
      const rows=[...document.querySelectorAll('#snsFriendList .fl-row')];
      const bad=rows.filter(r=>{const b=r.querySelector('.fl-txt b');
        return b.scrollWidth>b.clientWidth+1 || r.scrollWidth>r.clientWidth+1;}).length;
      return {rows:rows.length, bad, doc:document.documentElement.scrollWidth, vw:window.innerWidth};
    }""")
    chk('320 · 이름 잘림 0 · 넘침 0', ok320['bad'] == 0 and ok320['doc'] <= ok320['vw'] + 1, ok320)
    pg.screenshot(path=LOCAL + '/friends_320.png')
    chk('320 · 콘솔오류 0', len(errs) == 0, errs[:2])
    ctx.close()
    br.close()

bad = [r for r in res if not r[1]]
print('\n결과: %d/%d 통과' % (len(res) - len(bad), len(res)))
for r in bad:
    print('  FAIL:', r[0], r[2])
sys.exit(0 if not bad else 1)
