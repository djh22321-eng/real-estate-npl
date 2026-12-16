#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 💬 라노원 SNS 톡 [👥 친구] / [💬 대화방] 검수 (로컬 · PC/모바일).
   · 친구 이름·번호 잘림 0 · [💬 톡][📞 전화] 2버튼만 · 한 번 클릭에 1:1 톡 + 입력창
   · 대화방 목록(글로벌·사주·투자·1:1) · [← 목록] 복귀 · 가로넘침 0 · 콘솔오류 0
"""
import os, json, subprocess, sys, time
from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
PORT = 8131
BASE = 'http://127.0.0.1:%d' % PORT
OUT = '/workspace/downloads'
LOCAL_SHOTS = '_shots_1216_sns'
os.makedirs(OUT, exist_ok=True)
os.makedirs(LOCAL_SHOTS, exist_ok=True)

results = []


def chk(name, ok, detail=''):
    results.append((name, bool(ok), str(detail)))
    print(('  ✅ ' if ok else '  ❌ ') + name + ('  · ' + str(detail) if detail else ''))


SRV = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'],
                       cwd=os.path.dirname(os.path.abspath(__file__)),
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)

SEED = """
  try {
    localStorage.setItem('dh.lang.v1', 'ko');
    localStorage.setItem('llano.one.lang.v1', 'ko');
    localStorage.setItem('ai.profile.v2', JSON.stringify({nick:'임동호', birth:null}));
    localStorage.setItem('llano.theme.sns.v1','prairie');
    localStorage.setItem('llano.sns.tab.v1','friends');
  } catch (e) {}
"""


def run(w, h, label, mobile, shots):
    errs = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
        ctx = br.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile,
                             device_scale_factor=2 if mobile else 1)
        ctx.add_init_script(SEED)
        # 실제 서버(운영 DB)로는 아무것도 보내지 않습니다 — 로컬 검수용 가짜 응답
        ctx.route('https://llano-api.djh22321.workers.dev/**',
                  lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":false}'))
        pg0 = None
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(['pageerror', str(e)[:300], (e.stack or '')[:400]]))
        pg.on('console', lambda m: errs.append(['console', m.text[:180]]) if m.type == 'error' else None)
        pg.goto(BASE + '/ai/index.html', wait_until='domcontentloaded', timeout=60000)
        pg.wait_for_timeout(2400)
        pg.evaluate("() => { ['#sheetProfile','#sheetInstall','#sheetBirth'].forEach(s=>{const n=document.querySelector(s); if(n) n.hidden=true;}); }")

        # ── SNS 톡 탭으로
        pg.evaluate("() => document.querySelector('#modeTabs button[data-mode=\"sns\"]').click()")
        pg.wait_for_timeout(900)

        tabs = pg.eval_on_selector_all('#snsSubtabs button', 'els => els.map(e=>e.innerText.trim())')
        chk('[%s] 하위 탭 [👥 친구][💬 대화방][＋ 친구 추가]' % label,
            len(tabs) == 3 and '친구' in tabs[0] and '대화방' in tabs[1] and '친구 추가' in tabs[2], tabs)
        chk('[%s] 처음엔 [👥 친구] 화면' % label,
            pg.evaluate("() => !document.querySelector('#snsPaneFriends').hidden && document.querySelector('#snsPaneRooms').hidden"))
        chk('[%s] 검색창 보임' % label, pg.is_visible('#snsFriendSearch'))

        rows = pg.eval_on_selector_all('.fl-row', 'els => els.length')
        chk('[%s] 친구 목록 %d명 표시' % (label, rows), rows >= 6, rows)

        # 이름·번호 잘림 0
        trunc = pg.evaluate("""() => {
          const bad = [];
          document.querySelectorAll('#snsFriendList .fl-row').forEach((row, i) => {
            const b = row.querySelector('.fl-txt b'), em = row.querySelector('.fl-txt em');
            if (!b) { bad.push([i,'no-name']); return; }
            if (b.scrollWidth > b.clientWidth + 1) bad.push([i,'name', b.textContent, b.scrollWidth, b.clientWidth]);
            if (em && em.scrollWidth > em.clientWidth + 1) bad.push([i,'no', em.textContent]);
            if (row.scrollWidth > row.clientWidth + 1) bad.push([i,'row', row.scrollWidth, row.clientWidth]);
            const t = b.getBoundingClientRect().width;
            if (t < 20) bad.push([i,'too-narrow', Math.round(t)]);
          });
          return bad;
        }""")
        chk('[%s] 친구 이름·번호 잘림 0' % label, len(trunc) == 0, trunc[:3])

        btns = pg.evaluate("""() => {
          const out = [];
          document.querySelectorAll('#snsFriendList .fl-row').forEach(row => {
            const b = [...row.querySelectorAll('.fl-acts button')].map(e => e.innerText.trim());
            const r = row.querySelector('.fl-acts').getBoundingClientRect();
            out.push({b, w: Math.round(r.width), inView: r.right <= window.innerWidth + 1});
          });
          return out;
        }""")
        ok2 = all(len(x['b']) == 2 and '💬' in x['b'][0] and '📞' in x['b'][1] for x in btns)
        chk('[%s] 오른쪽은 [💬 톡][📞 전화] 2버튼만' % label, ok2, btns[0] if btns else None)
        chk('[%s] 2버튼이 화면 안에' % label, all(x['inView'] for x in btns))

        # 가로 넘침
        ovf = pg.evaluate("""() => {
          const vw = window.innerWidth, bad = [];
          if (document.documentElement.scrollWidth > vw + 1) bad.push(['doc', document.documentElement.scrollWidth, vw]);
          document.querySelectorAll('#snsView *').forEach(e => {
            const r = e.getBoundingClientRect();
            if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) bad.push([e.className || e.tagName, Math.round(r.left), Math.round(r.right)]);
          });
          return bad;
        }""")
        chk('[%s] 가로 넘침 0건 (친구 화면)' % label, len(ovf) == 0, ovf[:3])

        if shots:
            pg.screenshot(path=shots[0], full_page=False)

        # ── 친구 한 번 클릭 → 1:1 톡 + 입력창
        first_name = pg.eval_on_selector('.fl-row .fl-txt b', 'e => e.textContent')
        pg.click('.fl-row .fl-who')
        pg.wait_for_timeout(700)
        chk('[%s] 친구 클릭 → 대화창 열림' % label,
            pg.evaluate("() => !document.querySelector('#snsPaneChat').hidden && document.querySelector('#snsPaneFriends').hidden"))
        title = pg.eval_on_selector('#snsRoomTitle', 'e => e.textContent')
        chk('[%s] 대화방 이름 = 그 친구 (%s)' % (label, first_name), first_name in title, title)
        chk('[%s] 입력창 바로 뜸(포커스)' % label,
            pg.evaluate("() => document.activeElement && document.activeElement.id === 'snsInput'"))
        n0 = pg.eval_on_selector_all('#snsMsgs .sns-msg', 'e => e.length')
        pg.fill('#snsInput', '안녕하세요! 1:1 톡 잘 열립니다 ✓')
        pg.press('#snsInput', 'Enter')
        pg.wait_for_timeout(700)
        n1 = pg.eval_on_selector_all('#snsMsgs .sns-msg', 'e => e.length')
        last = pg.eval_on_selector_all('#snsMsgs .sns-msg .sb', 'e => e[e.length-1].textContent')
        chk('[%s] 메시지 전송 동작 (%d→%d)' % (label, n0, n1), n1 == n0 + 1 and '1:1 톡 잘' in last, last)

        ovf2 = pg.evaluate("""() => {
          const vw = window.innerWidth, bad = [];
          if (document.documentElement.scrollWidth > vw + 1) bad.push(['doc', document.documentElement.scrollWidth, vw]);
          document.querySelectorAll('#snsPaneChat *').forEach(e => {
            const r = e.getBoundingClientRect();
            if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) bad.push([e.className || e.tagName, Math.round(r.left), Math.round(r.right)]);
          });
          return bad;
        }""")
        chk('[%s] 가로 넘침 0건 (대화창)' % label, len(ovf2) == 0, ovf2[:3])

        if len(shots) > 1:
            pg.wait_for_timeout(2400)  # 토스트 사라진 뒤
            pg.screenshot(path=shots[1], full_page=False)

        # ── [← 목록] → 친구 목록 복귀
        pg.click('#snsBackToList')
        pg.wait_for_timeout(400)
        chk('[%s] [← 목록] → 친구 목록 복귀' % label,
            pg.evaluate("() => !document.querySelector('#snsPaneFriends').hidden"))

        # ── [💬 대화방] 탭 = 방 목록
        pg.click('#snsSubtabs button[data-snstab="rooms"]')
        pg.wait_for_timeout(500)
        chk('[%s] [💬 대화방] 화면 전환' % label,
            pg.evaluate("() => !document.querySelector('#snsPaneRooms').hidden && document.querySelector('#snsPaneFriends').hidden"))
        rooms = pg.eval_on_selector_all('.sns-room-row .rr-txt b', 'els => els.map(e=>e.textContent)')
        chk('[%s] 방 목록(글로벌·사주·투자·1:1) %d개' % (label, len(rooms)),
            len(rooms) >= 4 and any('글로벌' in r for r in rooms) and any('사주' in r for r in rooms) and any('투자' in r for r in rooms), rooms)
        chk('[%s] ＋ 새 친구방 버튼' % label, pg.is_visible('#snsNewRoom'))
        ovf3 = pg.evaluate("""() => {
          const vw = window.innerWidth, bad = [];
          if (document.documentElement.scrollWidth > vw + 1) bad.push(['doc', document.documentElement.scrollWidth, vw]);
          document.querySelectorAll('#snsPaneRooms *').forEach(e => {
            const r = e.getBoundingClientRect();
            if (r.width > 0 && (r.right > vw + 1.5 || r.left < -1.5)) bad.push([e.className || e.tagName, Math.round(r.left), Math.round(r.right)]);
          });
          return bad;
        }""")
        chk('[%s] 가로 넘침 0건 (대화방)' % label, len(ovf3) == 0, ovf3[:3])

        if len(shots) > 2:
            pg.screenshot(path=shots[2], full_page=False)

        # 방 클릭 → 진입 → 목록 복귀
        pg.click('.sns-room-row')
        pg.wait_for_timeout(600)
        t2 = pg.eval_on_selector('#snsRoomTitle', 'e => e.textContent')
        chk('[%s] 방 클릭 → 그 대화방 진입 (%s)' % (label, t2),
            pg.evaluate("() => !document.querySelector('#snsPaneChat').hidden"))
        pg.click('#snsBackToList')
        pg.wait_for_timeout(300)
        chk('[%s] [← 목록] → 대화방 목록 복귀' % label,
            pg.evaluate("() => !document.querySelector('#snsPaneRooms').hidden"))
        if len(shots) > 3:
            pg.screenshot(path=shots[3], full_page=False)

        # ── 27개국 번역 확인 (영어·일본어·아랍어 RTL)
        for lang, exp in [('en', 'Friends'), ('ja', '友だち'), ('ar', 'الأصدقاء')]:
            pg.evaluate("(l) => window.LLANO18.setLang(l)", lang)
            pg.wait_for_timeout(320)
            t = pg.eval_on_selector_all('#snsSubtabs button', 'els => els.map(e=>e.innerText)')
            chk('[%s] %s 번역 탭 라벨' % (label, lang), exp in (t[0] or ''), t)
        pg.evaluate("() => window.LLANO18.setLang('ko')")
        pg.wait_for_timeout(220)

        chk('[%s] 콘솔·페이지 오류 0건' % label, len(errs) == 0, errs[:4])
        br.close()


try:
    run(1440, 900, 'PC 1440×900', False,
        [OUT + '/sns_friends_pc_1440.png', OUT + '/sns_chat_pc_1440.png'])
    run(390, 844, '모바일 390×844', True,
        [OUT + '/sns_friends_mobile_390.png', OUT + '/sns_chat_mobile_390.png',
         LOCAL_SHOTS + '/rooms_390.png', LOCAL_SHOTS + '/rooms_back_390.png'])
    run(320, 568, '모바일 320×568', True,
        [LOCAL_SHOTS + '/friends_320.png', LOCAL_SHOTS + '/chat_320.png',
         LOCAL_SHOTS + '/rooms_320.png', LOCAL_SHOTS + '/rooms_back_320.png'])
finally:
    SRV.terminate()

bad = [r for r in results if not r[1]]
print('\n결과: %d/%d 통과' % (len(results) - len(bad), len(results)))
for r in bad:
    print('  FAIL:', r[0], r[2])
sys.exit(0 if not bad else 1)
