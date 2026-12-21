#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 친구 이름 길 때·전화번호 있을 때 잘림 0 + [📞 전화] 방법 고르기 시트 검수."""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
PORT = 8135
BASE = 'http://127.0.0.1:%d' % PORT
OUT = '_shots_1216_sns'
os.makedirs(OUT, exist_ok=True)

MEMBERS = [
    {"id": "u-1", "name": "김민수 라노 글로벌 홍보 파트너", "flag": "✨", "role": "AI 홍보 파트너 · 영상 제작", "phone": "01012345678", "online": True},
    {"id": "u-2", "name": "Myeongun Master AI Official", "flag": "🔮", "role": "24h Saju", "phone": "01012345678", "online": True},
    {"id": "u-3", "name": "Kevin", "flag": "🇺🇸", "role": "Global Partner", "phone": "", "online": True},
]

results = []


def chk(n, ok, d=''):
    results.append((n, bool(ok), str(d)))
    print(('  ✅ ' if ok else '  ❌ ') + n + ('  · ' + str(d) if d else ''))


SRV = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'],
                       cwd='.', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.1)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB}, args=['--no-sandbox'])
    ctx = br.new_context(viewport={'width': 320, 'height': 568}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.add_init_script("""
      try {
        localStorage.setItem('dh.lang.v1', 'ko'); localStorage.setItem('llano.one.lang.v1', 'ko');
        localStorage.setItem('ai.profile.v2', JSON.stringify({nick:'임동호'}));
        localStorage.setItem('llano.sns.members.v1', JSON.stringify(%s));
        localStorage.setItem('llano.sns.tab.v1','friends');
      } catch (e) {}
    """ % __import__('json').dumps(MEMBERS, ensure_ascii=False))
    ctx.route('https://llano-api.djh22321.workers.dev/**',
              lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":false}'))
    errs = []
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
    pg.goto(BASE + '/ai/index.html', wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(2300)
    pg.evaluate("()=>{['#sheetProfile','#sheetInstall'].forEach(s=>{const n=document.querySelector(s); if(n) n.hidden=true;});}")
    pg.evaluate("()=>document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
    pg.wait_for_timeout(900)

    rows = pg.evaluate("""()=>[...document.querySelectorAll('#snsFriendList .fl-row')].map(row=>{
      const b=row.querySelector('.fl-txt b'), em=row.querySelector('.fl-txt em');
      const btns=[...row.querySelectorAll('.fl-acts button')];
      const br=btn=>btn.getBoundingClientRect();
      return {name:b.textContent, nameTrunc:b.scrollWidth>b.clientWidth+1,
              status:em?em.textContent:'', statusTrunc:em?em.scrollWidth>em.clientWidth+1:false,
              rowTrunc:row.scrollWidth>row.clientWidth+1,
              nbtn:btns.length, labels:btns.map(x=>x.innerText.trim()),
              lastRight:Math.round(br(btns[btns.length-1]).right), vw:window.innerWidth};
    })""")
    print('rows:', __import__('json').dumps(rows, ensure_ascii=False)[:600])

    chk('긴 이름 3명 모두 표시', len(rows) >= 3, len(rows))
    chk('이름 잘림 0', not any(r['nameTrunc'] for r in rows), [r['name'] for r in rows if r['nameTrunc']])
    chk('번호/상태 잘림 0', not any(r['statusTrunc'] for r in rows), [r['status'] for r in rows if r['statusTrunc']])
    chk('줄 전체 넘침 0', not any(r['rowTrunc'] for r in rows))
    chk('번호 표시(010-1234-5678)', any('010-1234-5678' in r['status'] for r in rows), rows[0]['status'])
    chk('버튼 2개 · 화면 안', all(r['nbtn'] == 2 and r['lastRight'] <= r['vw'] + 1 for r in rows),
        [(r['nbtn'], r['lastRight'], r['vw']) for r in rows])
    ovf = pg.evaluate("()=>({doc:document.documentElement.scrollWidth, vw:window.innerWidth})")
    chk('문서 가로 넘침 0', ovf['doc'] <= ovf['vw'] + 1, ovf)
    pg.screenshot(path=OUT + '/friends_longname_320.png')

    # 📞 전화 → 방법 고르기 시트
    pg.click('#snsFriendList .fl-row:nth-child(1) .fl-b.call')
    pg.wait_for_timeout(600)
    chk('[📞 전화] 시트 열림', pg.evaluate("()=>{const s=document.querySelector('#sheetCallPick'); return !!s && !s.hidden;}"))
    opts = pg.eval_on_selector_all('#callPickBtns .call-pick-b', 'els=>els.map(e=>e.innerText.trim())')
    chk('음성·화상·휴대폰 전화 3가지', len(opts) == 3 and '음성' in opts[0] and '화상' in opts[1] and '휴대폰' in opts[2], opts)
    pg.screenshot(path=OUT + '/call_sheet_320.png')
    pg.click('#callPickClose')
    pg.wait_for_timeout(300)
    chk('시트 닫기', pg.evaluate("()=>document.querySelector('#sheetCallPick').hidden"))

    # 이름 영역 한 번 클릭 → 1:1 톡
    want = pg.eval_on_selector('#snsFriendList .fl-row:nth-child(2) .fl-txt b', 'e=>e.textContent')
    pg.click('#snsFriendList .fl-row:nth-child(2) .fl-who')
    pg.wait_for_timeout(600)
    t = pg.eval_on_selector('#snsRoomTitle', 'e=>e.textContent')
    chk('친구 클릭 → 1:1 톡 (%s)' % want, want in t, t)
    chk('입력창 포커스', pg.evaluate("()=>document.activeElement && document.activeElement.id==='snsInput'"))
    pg.screenshot(path=OUT + '/chat_longname_320.png')

    chk('콘솔·페이지 오류 0', len(errs) == 0, errs[:3])
    br.close()
SRV.terminate()

bad = [r for r in results if not r[1]]
print('\n결과: %d/%d 통과' % (len(results) - len(bad), len(results)))
for r in bad:
    print('  FAIL:', r[0], r[2])
sys.exit(0 if not bad else 1)
