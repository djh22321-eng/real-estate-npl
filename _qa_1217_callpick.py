#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라노 [📹 화상·전화] 대상자 선택 · 친구 0명 빈 목록 UX 실측 검증 (#77520)

검증
 1. 친구 0명 새 브라우저에서 [📹 화상·전화] 탭을 누르면 빈 회의실이 아니라
    '누구에게 걸까요?' 대상자 선택 창이 바로 뜨는지
 2. 그 창(친구 0명)에 [＋ 친구 추가]·[📱 내 폰 연락처에서 가져오기]·[☎ 번호 직접] 버튼이
    뚜렷하게 보이고, [＋ 친구 추가] → 실제 친구 추가 → 그 사람의 3색 통화 버튼 창까지 이어지는지
 3. 번호(010…)를 직접 입력했을 때 [일반전화] + [이 번호로 친구 추가]·[초대 링크]가 함께 뜨는지
 4. 통화 화면 속 [📞 누구에게 걸까요?] 버튼이 대상자 창을 여는지
 5. 콘솔 오류 0건 · 390px 가로 넘침 0px

사용: QABASE=https://llano.co.kr/ai/ QATAG=live python3 _qa_1217_callpick.py
      (인자 없이 실행하면 로컬 저장소를 임시 서버로 띄워 먼저 검사합니다)
"""
import json
import os
import sys
import threading
import http.server
import socketserver

from playwright.sync_api import sync_playwright

CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
OUT = '/workspace/downloads/1217_call_picker_fix'
ROOT = '/workspace/work/llano-repo'
TAG = os.environ.get('QATAG', 'local')
BASE = os.environ.get('QABASE', '')

os.makedirs(OUT, exist_ok=True)
RESULT = []
ERRORS = []


def note(ok, label, detail=''):
    RESULT.append((bool(ok), label, detail))
    print(('  OK  ' if ok else ' FAIL ') + label + ((' — ' + str(detail)) if detail else ''))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def start_local():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, 'http://127.0.0.1:%d/ai/' % httpd.server_address[1]


def box(p, sel):
    return p.evaluate("""(s) => {
      const e = document.querySelector(s);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return {x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height),
              vis: cs.display!=='none' && cs.visibility!=='hidden' && r.width>0 && r.height>0};
    }""", sel)


def main():
    httpd = None
    base = BASE
    if not base:
        httpd, base = start_local()
    print('BASE =', base, '| TAG =', TAG)

    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                                args=['--no-sandbox', '--disable-dev-shm-usage',
                                      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
                                      '--autoplay-policy=no-user-gesture-required'])
        for name, vp in (('mo', {'width': 390, 'height': 844}), ('pc', {'width': 1180, 'height': 820})):
            # 🔑 새 브라우저 상태 = localStorage 비어 있음(친구 0명)
            c = br.new_context(viewport=vp, permissions=['camera', 'microphone'], locale='ko-KR')
            p = c.new_page()
            errs = []
            p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            p.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            p.goto(base + '?v=' + TAG, wait_until='domcontentloaded', timeout=70000)
            p.wait_for_timeout(8000)
            if box(p, '#profSkip') and p.evaluate("()=>{const e=document.querySelector('#sheetProfile');return e&&!e.hidden}"):
                try:
                    p.click('#profSkip', timeout=4000)
                    p.wait_for_timeout(600)
                except Exception:
                    pass
            n_friends = p.evaluate("()=>{try{return (JSON.parse(localStorage.getItem('llano.sns.members.v1')||'[]')).length}catch(e){return -1}}")
            note(n_friends == 0, f'[{name}] 새 브라우저 · 친구 0명 상태', 'friends=%s' % n_friends)
            p.screenshot(path=f'{OUT}/{TAG}_{name}_00_base.png')

            # ── 1. [📹 화상·전화] 탭 → 대상자 선택 창
            p.click('#modeTabs button[data-mode="call"]')
            p.wait_for_timeout(1200)
            pick = box(p, '#callPick')
            callview = p.evaluate("()=>{const e=document.querySelector('#callView');return !!(e&&!e.hidden)}")
            neton = p.evaluate("()=>{try{return !!(window.NETCALL_DEBUG&&0)}catch(e){return false}}")
            note(pick and pick['vis'], f'[{name}] ① 화상·전화 탭 → 대상자 선택 창이 바로 뜸', pick)
            note(not callview, f'[{name}] ① 빈 회의실로 바로 들어가지 않음(#callView 숨김 유지)')
            head = p.evaluate("()=>{const e=document.querySelector('#callPick .cp2-head b');return e?e.textContent.trim():''}")
            note('누구에게' in head, f'[{name}] ① 창 제목이 "누구에게 걸까요?"', head)
            p.screenshot(path=f'{OUT}/{TAG}_{name}_01_tab_picker.png')

            # ── 2. 친구 0명 빈 목록 버튼 3개
            for act, label in (('add', '＋ 친구 추가'), ('contacts', '📱 내 폰 연락처에서 가져오기'), ('pad', '☎ 번호 직접 눌러 걸기')):
                b = box(p, '#callPick [data-cpact="%s"]' % act)
                note(b and b['vis'] and b['h'] >= 44, f'[{name}] ② 빈 목록에 [{label}] 버튼 보임(높이 %s)' % (b and b['h']), b)
            txt = p.evaluate("()=>document.querySelector('#callPick .cp2-body').innerText")
            note('＋' in txt and '연락처' in txt, f'[{name}] ② 안내 문구만 남은 옛 화면 아님', txt.replace('\n', ' | ')[:150])
            p.screenshot(path=f'{OUT}/{TAG}_{name}_02_empty_actions.png')

            # ── 3. [＋ 친구 추가] → 시트 → 실제 추가 → 3색 통화 버튼 창
            p.click('#callPick [data-cpact="add"]')
            p.wait_for_timeout(900)
            sheet = p.evaluate("()=>{const e=document.querySelector('#sheetSnsPhone');return !!(e&&!e.hidden)}")
            friend_pane = p.evaluate("()=>{const e=document.querySelector('#phPaneFriend');return !!(e&&!e.hidden)}")
            note(sheet and friend_pane, f'[{name}] ② [＋ 친구 추가] → 친구 번호 추가 시트가 바로 열림')
            p.screenshot(path=f'{OUT}/{TAG}_{name}_03_add_sheet.png')
            p.fill('#snsFriendName', '검수친구')
            p.fill('#snsFriendPhone', '010-9999-8888')
            p.click('#snsFriendBtn')
            p.wait_for_timeout(4500)
            reopened = box(p, '#callPick #cp2Choose')
            chosen = p.evaluate("()=>{const e=document.querySelector('#cp2cName');return e?e.textContent.trim():''}")
            note(reopened and reopened['vis'], f'[{name}] ② 친구 추가 후 그 사람의 3색 통화 버튼 창으로 이어짐', chosen)
            for what, label in (('voice', '🎙️ 음성통화'), ('video', '📹 화상통화')):
                b = box(p, '#cp2Choose [data-choose="%s"]' % what)
                note(b and b['vis'] and b['h'] >= 44, f'[{name}] ② [{label}] 버튼 보임', b)
            p.screenshot(path=f'{OUT}/{TAG}_{name}_04_added_choose.png')

            # ── 4. 음성통화 눌러 실제 통화 화면 진입 + 화면 속 [누구에게 걸까요?]
            if name == 'mo':
                p.click('#cp2Choose [data-choose="voice"]')
                p.wait_for_timeout(6000)
                incall = p.evaluate("()=>{const e=document.querySelector('#callView');return !!(e&&!e.hidden)}")
                dirfx = p.evaluate("()=>{const e=document.querySelector('#callDirFx');return e?(e.hidden?'':e.innerText.replace(/\\n/g,' ')):''}")
                note(incall, f'[{name}] ② 음성통화 → 통화 화면 진입', dirfx)
                who = box(p, '#btnCallWhom')
                note(who and who['vis'], f'[{name}] ④ 혼자 들어온 통화 화면에 [📞 누구에게 걸까요?] 보임', who)
                p.screenshot(path=f'{OUT}/{TAG}_{name}_05_incall_whom.png')
                if who and who['vis']:
                    p.click('#btnCallWhom')
                    p.wait_for_timeout(1000)
                    pk = box(p, '#callPick')
                    note(pk and pk['vis'], f'[{name}] ④ [누구에게 걸까요?] → 대상자 선택 창 열림', pk)
                    p.screenshot(path=f'{OUT}/{TAG}_{name}_06_incall_whom_picker.png')
                    p.click('#cp2X')
                    p.wait_for_timeout(400)
                # 통화 종료
                try:
                    p.click('#btnCallEnd', timeout=4000)
                    p.wait_for_timeout(1500)
                except Exception:
                    pass
                # 4-1. 화상·전화 탭 재클릭 → 통화 중이 아니면 다시 대상자 창
                p.click('#modeTabs button[data-mode="call"]')
                p.wait_for_timeout(1000)
                pk2 = box(p, '#callPick')
                note(pk2 and pk2['vis'], f'[{name}] ① 통화 종료 후 탭 재클릭 → 다시 대상자 선택 창', pk2)

            # ── 5. 번호 직접 입력 → 일반전화 + 친구 추가/초대
            if p.evaluate("()=>{const e=document.querySelector('#callPick');return !!(e&&e.querySelector('#cp2Q')&&e.querySelector('#cp2Q').offsetParent)}") is False:
                try:
                    p.click('#cp2X', timeout=3000)
                except Exception:
                    pass
                p.wait_for_timeout(300)
                p.click('#modeTabs button[data-mode="call"]')
                p.wait_for_timeout(900)
            p.fill('#cp2Q', '010-7777-6666')
            p.wait_for_timeout(700)
            dial = box(p, '#callPick .cp2-dial')
            addnum = box(p, '#callPick [data-cpact="addnum"]')
            invnum = box(p, '#callPick [data-cpact="invnum"]')
            note(dial and dial['vis'], f'[{name}] ③ 번호 입력 → 일반전화 바로 걸기 보임', dial)
            note(addnum and addnum['vis'], f'[{name}] ③ 번호 입력 → [이 번호로 친구 추가] 보임', addnum)
            note(invnum and invnum['vis'], f'[{name}] ③ 번호 입력 → [이 번호로 초대 링크] 보임', invnum)
            p.screenshot(path=f'{OUT}/{TAG}_{name}_07_number_actions.png')
            p.click('#cp2X')
            p.wait_for_timeout(400)

            # ── 6. 390px 가로 넘침 · 콘솔 오류
            ovf = p.evaluate("()=>({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth})")
            note(ovf['sw'] <= ovf['cw'] + 1, f'[{name}] 가로 넘침 {max(0, ovf["sw"] - ovf["cw"])}px (390 기준)', ovf)
            real = [e for e in errs if 'favicon' not in e.lower()]
            note(len(real) == 0, f'[{name}] 콘솔 오류 {len(real)}건', real[:4])
            ERRORS.extend(real)
            c.close()
        br.close()
    if httpd:
        httpd.shutdown()

    print('\n===== 결과 =====')
    bad = [r for r in RESULT if not r[0]]
    print('총 %d건 · 성공 %d · 실패 %d' % (len(RESULT), len(RESULT) - len(bad), len(bad)))
    for r in bad:
        print('  FAIL:', r[1], r[2])
    print('스크린샷:', OUT)
    return 0 if not bad else 1


if __name__ == '__main__':
    sys.exit(main())
