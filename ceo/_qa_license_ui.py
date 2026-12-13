#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""관제실 「🔐 암호키 사령실」 라이브 UI 검수 (PC 1440×900 · 모바일 390×844)

    LLANO_ADMIN_PIN=... python3 _qa_license_ui.py

· 실제 https://llano.co.kr/ceo/ 에서 잠금 해제 → 💰 수익·제작실 → ⑧ 암호키 사령실
· 발급 버튼으로 진짜 암호키를 만들고 스니펫·전달문구가 나오는지, 통제판에 뜨는지 확인
· 원격 잠금 → 해제, 자폭 폐기 → 기록 삭제까지 UI 로 눌러 확인하고 테스트 키를 지웁니다
· 가로 넘침(px)·콘솔 오류 수를 재고, PC/모바일 스크린샷을 저장합니다
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

PIN = os.environ.get('LLANO_ADMIN_PIN', '').strip()
OUT_PC = '/workspace/downloads/20261213_암호키_사령실_PC.png'
OUT_MO = '/workspace/downloads/20261213_암호키_사령실_모바일.png'
FAILS = []
PASS = [0]


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)))
    if cond:
        PASS[0] += 1
    else:
        FAILS.append(name)


def main():
    if not PIN:
        print('LLANO_ADMIN_PIN 필요')
        return 2
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 1440, 'height': 900},
                            permissions=['clipboard-read', 'clipboard-write'],
                            locale='ko-KR', timezone_id='Asia/Seoul')
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))

        print('1) 관제실 접속 · 잠금 해제')
        pg.goto('https://llano.co.kr/ceo/?qa=lic', wait_until='domcontentloaded')
        pg.wait_for_selector('#pinTextInput', timeout=25000)
        pg.fill('#pinTextInput', PIN)
        pg.press('#pinTextInput', 'Enter')
        pg.wait_for_selector('#shell:not([hidden])', timeout=30000)
        check('잠금 해제 · 관제실 열림', True)

        print('2) 💰 수익·제작실 → ⑧ 암호키 사령실')
        pg.click('button.mntab[data-tab="money"]')
        pg.wait_for_selector('#moneyPanel:not([hidden])', timeout=20000)
        pg.wait_for_selector('#mn-license', timeout=20000)
        pg.wait_for_timeout(1500)
        vis = pg.is_visible('#mn-license')
        check('암호키 사령실 표시', vis)
        title = pg.inner_text('#mn-license .mnb-hd b')
        check('패널 제목', '암호키 사령실' in title, title)

        # 목록/경보 로딩 대기
        for _ in range(40):
            t = pg.inner_text('#licList')
            if '아직 발급한 암호키' in t or 'licrow' in pg.inner_html('#licList'):
                break
            pg.wait_for_timeout(500)

        print('3) 발급 (원클릭 셋업)')
        pg.fill('#licClient', '행복공인중개사 (예시)')
        pg.fill('#licDomain', 'sample-client.co.kr')
        pg.select_option('#licTheme', 'llano')
        pg.fill('#licConcept', '부동산 중개·경매')
        pg.fill('#licExpire', '2027-06-30')
        pg.click('[data-licrun="issue"]')
        pg.wait_for_selector('#licIssueOut:not([hidden])', timeout=30000)
        pg.wait_for_timeout(800)
        snippet = pg.inner_text('#licIssueOut')
        key = ''
        try:
            key = pg.inner_text('#licIssueOut .mnblk:nth-of-type(3) pre')
        except Exception:
            pass
        check('암호키 발급 · 스니펫 생성', ('LLANO-' in snippet) and ('LLANO LOCK' in snippet), snippet[:80])
        check('전달 문구 포함', 'B2B 납품 안내' in snippet)
        check('일련번호·순번 표기', ('SN-' in snippet) and ('No.' in snippet), snippet[:120])
        check('스니펫에 실제 검증 코드', 'license/verify' in snippet and 'tamperDetected' in snippet)
        pg.click('#licIssueOut [data-liccopy="snip"]')
        pg.wait_for_timeout(600)
        try:
            clip = pg.evaluate("navigator.clipboard.readText()")
        except Exception:
            clip = ''
        check('복사 버튼 → 클립보드에 스니펫', 'LLANO LOCK' in (clip or '') and 'llano-api' in (clip or ''), (clip or '')[:60])

        # 두 번째 발급 — 목록이 순번대로 2줄인지 보기 위해 한 건 더
        pg.fill('#licClient', '라노 제휴사 (예시)')
        pg.fill('#licDomain', 'partner-sample.kr')
        pg.select_option('#licTheme', 'market')
        pg.fill('#licConcept', '쇼핑몰·커머스')
        pg.click('[data-licrun="issue"]')
        pg.wait_for_timeout(3000)

        print('4) 사령실 통제판')
        pg.wait_for_timeout(1200)
        html = pg.inner_html('#licList')
        check('통제판에 발급 키 표시', 'licrow' in html and 'sample-client.co.kr' in html)
        check('통제판에 No.·일련번호', ('licno' in html) and ('No.' in html) and ('SN-' in html), html[:180])
        nos = pg.evaluate("() => Array.from(document.querySelectorAll('#licList .licno')).map(e => e.textContent.trim())")
        check('순번이 1부터 순서대로(2줄)', nos == ['No.1', 'No.2'], nos)
        sns = pg.evaluate("() => Array.from(document.querySelectorAll('#licList .licrow .m')).map(e => e.textContent)")
        check('일련번호가 -001 · -002 로 순서대로', any('SN-' in x and '-001' in x for x in sns) and any('-002' in x for x in sns), sns[:2])
        check('상태 배지 사용 중', '사용 중' in html or 'active' in html, html[:120])
        stat = pg.inner_text('#licStat')
        check('요약 숫자(사령실 2건)', '2' in stat, stat.replace('\n', ' ')[:120])

        # 스니펫 화면(보조 자료) → 그 뒤 결과 블록을 접고 사령실 통제판 사진을 찍습니다
        try:
            pg.query_selector('#licIssueOut').screenshot(path='/workspace/downloads/20261213_암호키_사령실_스니펫.png')
        except Exception:
            pass
        pg.evaluate("document.querySelector('#licIssueOut').hidden = true")
        pg.wait_for_timeout(400)
        pg.query_selector('#mn-license').screenshot(path=OUT_PC)
        print('   PC 스크린샷:', OUT_PC)

        ow = pg.evaluate("""() => {
          const de = document.documentElement;
          const box = document.querySelector('#mn-license');
          const bad = [];
          document.querySelectorAll('#mn-license *').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width && (r.right > de.clientWidth + 1 || r.left < -1)) bad.push(el.className || el.tagName);
          });
          return { docOverflow: de.scrollWidth - de.clientWidth,
                   panelOverflow: box ? box.scrollWidth - box.clientWidth : 0,
                   outside: bad.slice(0, 5) };
        }""")
        check('PC 가로 넘침 0px', ow['docOverflow'] == 0, ow)
        check('PC 패널 내부 넘침 0px', ow['panelOverflow'] == 0, ow)
        check('PC 화면 밖으로 나간 요소 0', len(ow['outside']) == 0, ow['outside'])

        print('5) 원격 잠금 → 해제')
        pg.click('[data-licact="lock"]')
        pg.wait_for_timeout(2000)
        html = pg.inner_html('#licList')
        check('원격 잠금 배지', '원격 잠금' in html, html[:200])
        pg.click('[data-licact="unlock"]')
        pg.wait_for_timeout(2200)
        html = pg.inner_html('#licList')
        check('잠금 해제 배지', 'badge lk' not in html and '●' in html, html[:200])

        print('6) 모바일 390×844')
        pg.set_viewport_size({'width': 390, 'height': 844})
        pg.wait_for_timeout(900)
        pg.eval_on_selector('#mn-license', "el => el.scrollIntoView({block:'start'})")
        pg.wait_for_timeout(600)
        ow2 = pg.evaluate("""() => {
          const de = document.documentElement;
          const box = document.querySelector('#mn-license');
          const bad = [];
          document.querySelectorAll('#mn-license *').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width && (r.right > de.clientWidth + 1 || r.left < -1)) bad.push(el.className || el.tagName);
          });
          return { docOverflow: de.scrollWidth - de.clientWidth,
                   panelOverflow: box ? box.scrollWidth - box.clientWidth : 0,
                   outside: bad.slice(0, 5) };
        }""")
        check('모바일 가로 넘침 0px', ow2['docOverflow'] == 0, ow2)
        check('모바일 패널 내부 넘침 0px', ow2['panelOverflow'] == 0, ow2)
        check('모바일 화면 밖 요소 0', len(ow2['outside']) == 0, ow2['outside'])
        # 화면 고정 하단 독·비서 바는 패널 사진을 가리므로 잠깐 떼어 내고 찍습니다
        # (화면 크기를 바꾸면 다시 만들어지는 코드가 있어, 붙는 즉시 지우는 감시를 걸어 둡니다)
        pg.evaluate("""() => {""" + """
          window.__qaKill = function(){ ['#btnVoiceBottom', '#dock', '.assist-fab', '.assist-dock'].forEach(function(sel){
            document.querySelectorAll(sel).forEach(function(e){ e.remove(); }); }); };
          window.__qaKill();
          if (!window.__qaObs) {
            window.__qaObs = new MutationObserver(function(){ window.__qaKill(); });
            window.__qaObs.observe(document.body, { childList: true, subtree: true });
          }
        }""")
        pg.wait_for_timeout(700)
        still = pg.evaluate("() => !!document.querySelector('#btnVoiceBottom')")
        check('촬영 전 하단 비서 바 숨김', still is False, still)
        pg.query_selector('#mn-license').screenshot(path=OUT_MO)
        print('   모바일 스크린샷:', OUT_MO)

        print('7) 자폭 폐기 → 기록 삭제 (테스트 키 정리)')
        for _ in range(2):
            pg.click('[data-licact="burn"]')
            pg.wait_for_timeout(300)
            pg.click('[data-licact="burn"]')
            pg.wait_for_timeout(2500)
        html = pg.inner_html('#licList')
        check('자폭 폐기 배지', '자폭 폐기' in html, html[:200])
        for _ in range(2):
            pg.click('[data-licact="delete"]')
            pg.wait_for_timeout(300)
            pg.click('[data-licact="delete"]')
            pg.wait_for_timeout(2500)
        html = pg.inner_html('#licList')
        check('테스트 키 정리(0건)', 'licrow' not in html, html[:160])

        print('8) 콘솔 오류')
        real = [e for e in errors if 'favicon' not in e.lower()]
        check('콘솔 오류 0', len(real) == 0, real[:4])

        # 발급 번호 초기화 — 남은 기록이 0건일 때만 됩니다(다음 실제 고객이 No.1)
        rs = pg.evaluate("""async (pin) => {
          try {
            const r = await fetch('https://llano-api.djh22321.workers.dev/license/seq',
              { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Pin': pin }, body: '{}', cache: 'no-store' });
            return await r.json();
          } catch (e) { return { ok: false, error: String(e) }; }
        }""", PIN)
        check('발급 번호 초기화(다음은 No.1)', rs.get('ok') is True and rs.get('seq') == 0, rs)
        ctx.close()
        b.close()

    print('\n결과: %d개 통과 · %d개 실패' % (PASS[0], len(FAILS)))
    print('실패:', FAILS if FAILS else '없음')
    return 0 if not FAILS else 1


if __name__ == '__main__':
    sys.exit(main())
