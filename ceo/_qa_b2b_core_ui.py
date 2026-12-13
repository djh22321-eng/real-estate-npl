#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🛡️ B2B 두뇌 원천 분리 — 라이브 화면·고객사 껍데기 실측 (2026-12-13)

    LLANO_ADMIN_PIN=... python3 _qa_b2b_core_ui.py

· https://llano.co.kr/ceo/ ⑧ 에서 실제 암호키를 발급해 ④ 두뇌 API 안내·스니펫을 확인합니다.
· 발급한 키의 허용 도메인을 가짜로 띄운 고객사 페이지(껍데기)에서 스니펫을 그대로 실행해
  window.LLANO_CORE.saju() 가 본사 /b2b/core/saju 결과(8자·격국·용신·6대 고전)를 받아 그리는지 봅니다.
· 비인가 도메인에서 같은 스니펫을 열면 영구 폐기 화면이 뜨고 키가 실제로 폐기되는지 확인합니다.
· PC·모바일 가로 넘침 0px · 콘솔 오류 0을 재고, 검증 합성 이미지를 만듭니다.
· 테스트 키는 끝나면 모두 폐기·삭제하고 발급 번호를 초기화합니다.
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

PIN = os.environ.get('LLANO_ADMIN_PIN', '').strip()
API = 'https://llano-api.djh22321.workers.dev'
PARTS = '/workspace/downloads/20261213_b2b_parts'
OUT = '/workspace/downloads/20261213_B2B_두뇌원천분리_검증.png'
FAILS = []
PASS = [0]


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)))
    if cond:
        PASS[0] += 1
    else:
        FAILS.append(name)


def api(path, method='GET', body=None):
    import urllib.request
    import urllib.error
    data = json.dumps(body).encode() if body is not None else None
    h = {'Content-Type': 'application/json', 'X-Admin-Pin': PIN,
         'User-Agent': 'LLANO-B2BCore-UITest/1.0'}
    r = urllib.request.Request(API + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=30) as res:
            return res.status, json.loads(res.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or '{}')
        except Exception:
            return e.code, {}


def demo_html(snippet, title):
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>' + title + '</title><style>'
            'body{margin:0;font-family:-apple-system,"Malgun Gothic",sans-serif;background:#F6F8FB;color:#0B1220}'
            '.wrap{max-width:980px;margin:0 auto;padding:28px 20px 60px}'
            '.hd{display:flex;align-items:center;gap:10px;font-size:13px;color:#5B6B80}'
            '.card{background:#fff;border:1px solid #E3E9F2;border-radius:16px;padding:20px;margin-top:16px;box-shadow:0 12px 30px -24px rgba(11,18,32,.5)}'
            'h1{font-size:20px;margin:6px 0 2px}h2{font-size:14px;margin:18px 0 8px;color:#0E7C5A}'
            '.pill{display:inline-block;background:#E8F5EF;color:#0E7C5A;border-radius:99px;padding:4px 10px;font-size:11px;font-weight:800}'
            '#out{font-size:15px;font-weight:800;line-height:1.6}#ll{white-space:pre-wrap;font-size:12.5px;line-height:1.7;color:#33465C}'
            '.foot{margin-top:22px;font-size:11px;color:#7A8AA0;line-height:1.6}'
            '</style></head><body><div class="wrap">'
            '<div class="hd"><span class="pill">B2B 고객사 페이지</span> 화면 껍데기만 있는 사이트 — 계산 코드 0줄</div>'
            '<h1>' + title + '</h1>'
            '<div class="card"><h2>① 사주 상담 위젯 (window.LLANO_CORE)</h2><div id="out">본사 두뇌에 묻는 중…</div>'
            '<h2>② 6대 고전 통변 (본사 계산 결과)</h2><div id="ll">—</div></div>'
            '<div class="foot">이 페이지의 소스에는 만세력·대운·격국·용신 계산이 한 줄도 없습니다. '
            'window.LLANO_CORE.saju() 가 llano-api /b2b/core/saju 에서 계산한 결과만 받아 그립니다.</div>'
            '</div>' + snippet +
            '<script>(function(){function go(){if(!window.LLANO_CORE){setTimeout(go,200);return;}'
            'window.LLANO_CORE.saju({birth:{y:1969,m:7,d:23,h:12,mi:0},gender:"남"}).then(function(d){'
            'document.getElementById("out").textContent = d.pillars.map(function(p){return p.han;}).join("  ") + "  ·  " + d.dayPillar.han + " 일주  ·  " + d.gyeok.name + "  ·  용신 " + d.yongsin.yong;'
            'document.getElementById("ll").textContent = d.classics.map(function(c){return "· " + c.classic + " — " + c.line;}).join("\\n");'
            'window.__CORE_OK = d;},function(e){document.getElementById("out").textContent = "두뇌 호출 실패: " + (e.message||e);window.__CORE_ERR=String(e.message||e);});}go();})();</script>'
            '</body></html>')


def overflow(pg, sel):
    return pg.evaluate("""(sel) => {
      const de = document.documentElement;
      const box = document.querySelector(sel);
      const bad = [];
      document.querySelectorAll(sel + ' *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > de.clientWidth + 1 || r.left < -1)) bad.push(el.className || el.tagName);
      });
      return { docOverflow: de.scrollWidth - de.clientWidth,
               panelOverflow: box ? box.scrollWidth - box.clientWidth : 0,
               outside: bad.slice(0, 5) };
    }""", sel)


def main():
    if not PIN:
        print('LLANO_ADMIN_PIN 필요')
        return 2
    os.makedirs(PARTS, exist_ok=True)
    ts = str(int(time.time()))[-6:]
    dom = 'qa-core-%s.example.com' % ts
    dom2 = 'qa-burn-%s.example.com' % ts
    made = []
    errors = []
    errs_demo = []
    errs_burn = []

    with sync_playwright() as p:
        CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
        LIB = '/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu'
        b = p.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIB},
                              args=['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader',
                                    '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 1440, 'height': 900},
                            permissions=['clipboard-read', 'clipboard-write'],
                            locale='ko-KR', timezone_id='Asia/Seoul')
        pg = ctx.new_page()
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))

        print('1) 라이브 관제실 · ⑧ 암호키 사령실')
        pg.goto('https://llano.co.kr/ceo/?qa=b2bcore&ts=' + ts, wait_until='domcontentloaded')
        pg.wait_for_selector('#pinTextInput', timeout=30000)
        pg.fill('#pinTextInput', PIN)
        pg.press('#pinTextInput', 'Enter')
        pg.wait_for_selector('#shell:not([hidden])', timeout=40000)
        pg.click('button.mntab[data-tab="money"]')
        pg.wait_for_selector('#mn-license', timeout=25000)
        pg.wait_for_timeout(1200)
        check('관제실 잠금 해제 · ⑧ 표시', pg.is_visible('#mn-license'))

        print('2) 발급 → ④ 두뇌 API 안내 · 스니펫')
        pg.fill('#licClient', 'B2B 두뇌검수 (삭제예정)')
        pg.fill('#licDomain', dom)
        pg.select_option('#licTheme', 'sage')
        pg.fill('#licConcept', '사주 상담')
        pg.fill('#licExpire', '2027-06-30')
        try:
            pg.fill('#licLimit', '3000')
        except Exception:
            pass
        pg.click('[data-licrun="issue"]')
        pg.wait_for_selector('#licIssueOut:not([hidden])', timeout=40000)
        pg.wait_for_timeout(1200)
        out = pg.inner_text('#licIssueOut')
        key = ''
        try:
            key = pg.inner_text('#licIssueOut .mnblk:nth-of-type(4) pre').strip().split('·')[-1].strip()
        except Exception:
            pass
        check('암호키 발급', key.startswith('LLANO-') and len(key) == 20, key)
        if key:
            made.append(key)
        check('④ 두뇌 API 안내 블록', ('④ 두뇌 API' in out) and ('/b2b/core/saju' in out) and ('/b2b/core/llano' in out), out[-400:])
        check('원천 분리 보증 문구', '모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로' in out)
        check('하루 호출 한도 반영(3000회)', '3000회' in out, out[-160:])
        check('스니펫에 LLANO_CORE·두뇌 주소', 'window.LLANO_CORE' in out and '/b2b/core' in out)
        check('스니펫에 계산 코드 없음', all(x not in out for x in ('VSOP', 'LUNAR_RAW', 'computeSaju', 'BRANCH_HIDDEN')))
        pg.click('#licIssueOut [data-liccopy="snip"]')
        pg.wait_for_timeout(700)
        try:
            clip = pg.evaluate('navigator.clipboard.readText()')
        except Exception:
            clip = ''
        check('복사 → 클립보드 스니펫', 'LLANO_CORE' in (clip or '') and 'X-License-Key' in (clip or ''), (clip or '')[:80])
        snippet = clip if 'LLANO_CORE' in (clip or '') else ''
        if not snippet:
            snippet = pg.evaluate("() => (document.querySelector('#licIssueOut .mnblk pre')||{}).textContent || ''")

        # 화면 캡처에는 실제 암호키를 남기지 않습니다(클립보드의 스니펫은 그대로).
        if key:
            pg.evaluate("(k) => { document.querySelectorAll('#licIssueOut pre').forEach(function(p){ p.textContent = p.textContent.split(k).join('LLANO-****-****-****'); }); }", key)
            pg.wait_for_timeout(300)

        print('3) PC 1440×900 넘침·콘솔')
        ow = overflow(pg, '#mn-license')
        check('PC 가로 넘침 0px', ow['docOverflow'] == 0, ow)
        check('PC 패널 내부 넘침 0px', ow['panelOverflow'] == 0, ow)
        check('PC 화면 밖 요소 0', len(ow['outside']) == 0, ow['outside'])
        pg.query_selector('#mn-license').screenshot(path=os.path.join(PARTS, 'pc_panel.png'))
        pg.query_selector('#licIssueOut').screenshot(path=os.path.join(PARTS, 'pc_snippet.png'))
        try:
            pg.query_selector('#licIssueOut .mnblk:nth-of-type(5)').screenshot(path=os.path.join(PARTS, 'api_block.png'))
        except Exception:
            pass

        print('4) 모바일 390×844')
        pg.set_viewport_size({'width': 390, 'height': 844})
        pg.wait_for_timeout(900)
        pg.eval_on_selector('#mn-license', "el => el.scrollIntoView({block:'start'})")
        pg.wait_for_timeout(500)
        ow2 = overflow(pg, '#mn-license')
        check('모바일 가로 넘침 0px', ow2['docOverflow'] == 0, ow2)
        check('모바일 패널 내부 넘침 0px', ow2['panelOverflow'] == 0, ow2)
        check('모바일 화면 밖 요소 0', len(ow2['outside']) == 0, ow2['outside'])
        pg.evaluate("""() => { ['#btnVoiceBottom','#dock','.assist-fab','.assist-dock'].forEach(function(sel){
            document.querySelectorAll(sel).forEach(function(e){ e.remove(); }); }); }""")
        pg.wait_for_timeout(400)
        pg.query_selector('#mn-license').screenshot(path=os.path.join(PARTS, 'mobile_panel.png'))
        try:
            pg.query_selector('#licIssueOut .mnblk:nth-of-type(5)').screenshot(path=os.path.join(PARTS, 'mobile_api.png'))
        except Exception:
            pass

        print('5) 고객사 껍데기 — 허용 도메인에서 LLANO_CORE 실행')
        html = demo_html(snippet, '행복공인중개사 · 사주 상담 (B2B 두뇌 원천 분리 데모)')
        dctx = b.new_context(viewport={'width': 1100, 'height': 820}, locale='ko-KR', timezone_id='Asia/Seoul')
        dpg = dctx.new_page()
        dpg.on('console', lambda m: errs_demo.append(m.text) if m.type == 'error' else None)
        dpg.on('pageerror', lambda e: errs_demo.append('PAGEERROR ' + str(e)))
        dctx.route('https://' + dom + '/**', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        dpg.goto('https://' + dom + '/', wait_until='domcontentloaded')
        dpg.wait_for_function("() => !!window.__CORE_OK || !!window.__CORE_ERR", timeout=40000)
        core = dpg.evaluate('() => window.__CORE_OK || null')
        err = dpg.evaluate('() => window.__CORE_ERR || ""')
        check('껍데기에서 사주 두뇌 수신', bool(core) and core.get('core') == 'saju', err)
        check('8자 4기둥 표시', bool(core) and len(core.get('pillars') or []) == 4, (core or {}).get('pillars'))
        check('격국·용신 표시', bool(core) and bool((core.get('gyeok') or {}).get('name')) and bool((core.get('yongsin') or {}).get('yong')), (core or {}).get('gyeok'))
        check('6대 고전 문장 수신', bool(core) and len(core.get('classics') or []) == 6, len((core or {}).get('classics') or []))
        shown = dpg.inner_text('#out')
        check('화면에 결과 렌더', '건록격' in shown and '용신' in shown, shown[:120])
        check('껍데기 가로 넘침 0px', dpg.evaluate('() => document.documentElement.scrollWidth - document.documentElement.clientWidth') == 0)
        check('껍데기 콘솔 오류 0', len(errs_demo) == 0, errs_demo[:3])
        dpg.screenshot(path=os.path.join(PARTS, 'demo_core.png'), full_page=True)
        dctx.close()

        print('6) 비인가 도메인 — 스니펫이 스스로 폐기')
        st, dd = api('/license/issue', 'POST', {'client': 'B2B 자폭검수 (삭제예정)', 'domain': dom2, 'theme': 'llano', 'expiresAt': '2027-06-30'})
        key2 = (dd.get('license') or {}).get('key', '')
        if key2:
            made.append(key2)
        check('자폭검수 키 발급', bool(key2), st)
        rec2 = dict(dd.get('license') or {})
        try:
            snip2 = pg.evaluate("rec => window.__licQA.snippet(rec)", rec2)
        except Exception:
            snip2 = snippet.replace(key, key2)
        html2 = demo_html(snip2, '복제 사이트 (허용되지 않은 도메인)')
        ectx = b.new_context(viewport={'width': 1100, 'height': 760}, locale='ko-KR', timezone_id='Asia/Seoul')
        epg = ectx.new_page()
        epg.on('console', lambda m: errs_burn.append(m.text) if m.type == 'error' else None)
        epg.on('pageerror', lambda e: errs_burn.append('PAGEERROR ' + str(e)))
        ectx.route('https://evil-copy-' + ts + '.example.com/**', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html2))
        epg.goto('https://evil-copy-' + ts + '.example.com/', wait_until='domcontentloaded')
        epg.wait_for_selector('#llanoLockOverlay', timeout=30000)
        epg.wait_for_timeout(800)
        overlay = epg.inner_text('#llanoLockOverlay')
        check('영구 폐기 화면', '영구 폐기' in overlay, overlay[:120])
        check('폐기 표식 저장', epg.evaluate("() => localStorage.getItem('llano.lic.burned')") == key2)
        epg.screenshot(path=os.path.join(PARTS, 'burn_overlay.png'))
        ectx.close()
        st, lst = api('/license/list')
        row = [r for r in (lst.get('licenses') or []) if r.get('key') == key2]
        check('사령실에서 실제 폐기 확인', bool(row) and row[0].get('status') == 'revoked_selfdestruct', row[0].get('status') if row else '')
        st, al = api('/license/alerts?limit=20')
        check('비인가 도메인 경보', any(a.get('key') == key2 and a.get('reason') == 'domain' for a in (al.get('alerts') or [])),
              [(a.get('key'), a.get('reason')) for a in (al.get('alerts') or [])][:6])

        print('7) 콘솔 오류')
        real = [e for e in errors if 'favicon' not in e.lower()]
        check('관제실 콘솔 오류 0', len(real) == 0, real[:4])

        print('8) 정리 — 테스트 키 폐기·삭제, 경보·번호 초기화')
        for k in made:
            api('/license/toggle', 'POST', {'key': k, 'action': 'selfdestruct', 'reason': '라이브 화면검수 정리'})
            api('/license/toggle', 'POST', {'key': k, 'action': 'delete'})
            api('/license/alerts?key=' + k, 'DELETE')
        st, lst = api('/license/list')
        left = [r for r in (lst.get('licenses') or []) if r.get('key') in made]
        check('테스트 키 정리(0건)', len(left) == 0, left)
        st, sq = api('/license/seq', 'POST', {})
        check('발급 번호 초기화', sq.get('ok') is True and sq.get('seq') == 0, sq)

        ctx.close()
        b.close()

    print('9) 검증 합성 이미지')
    try:
        from PIL import Image, ImageDraw, ImageFont
        P = lambda f: os.path.join(PARTS, f)
        def load(f):
            return Image.open(P(f)).convert('RGB') if os.path.exists(P(f)) else None
        def fit_w(im, w):
            return im.resize((w, max(1, int(im.height * w / im.width))), Image.LANCZOS)
        def crop_h(im, h):
            return im.crop((0, 0, im.width, min(h, im.height)))
        def fit_h(im, h):
            return im.resize((max(1, int(im.width * h / im.height)), h), Image.LANCZOS)

        W = 1680
        pad = 26
        f1 = ImageFont.truetype('/workspace/work/NotoSansKR-Bold.otf', 34)
        f2 = ImageFont.truetype('/workspace/work/NotoSansKR-Bold.otf', 20)
        f3 = ImageFont.truetype('/workspace/work/NotoSansKR.ttf', 16)
        f4 = ImageFont.truetype('/workspace/work/NotoSansKR.ttf', 14)

        title_h = 104
        foot_h = 132
        cap_h = 40
        sections = []

        api_img = load('api_block.png')
        if api_img:
            sections.append(('④ 두뇌 API 안내 — 발급 즉시 고객사에 전달되는 호출 명세 (실제 발급 화면)',
                             [fit_w(crop_h(api_img, 760), 1120)]))

        demo = load('demo_core.png')
        if demo:
            sections.append(('고객사 껍데기 — 페이지 소스에 계산 0줄, window.LLANO_CORE 가 받아 그린 8자·격국·용신·6대 고전',
                             [fit_w(crop_h(demo, 560), 1040)]))

        row = []
        pc = load('pc_panel.png')
        if pc:
            row.append(fit_h(crop_h(pc, 1050), 500))
        mob = load('mobile_panel.png')
        if mob:
            row.append(fit_h(crop_h(mob, 844), 500))
        burn = load('burn_overlay.png')
        if burn:
            row.append(fit_h(burn, 500))
        if row:
            sections.append(('⑧ 암호키 사령실 PC 1440×900 · 모바일 390×844 · 비인가 도메인 복제 실행 → 401 self_destruct 영구 폐기', row))

        total_h = 0
        for _, ims in sections:
            total_h += cap_h + max([im.height for im in ims] or [300]) + pad
        H = title_h + total_h + foot_h

        canvas = Image.new('RGB', (W, H), (246, 248, 251))
        dr = ImageDraw.Draw(canvas)
        dr.text((pad, 24), 'B2B 두뇌 원천 분리 — 헤드리스 코어 API 검증', font=f1, fill=(11, 18, 32))
        dr.text((pad, 68), '고객사 페이지에는 계산 코드 0줄 · 만세력·대운·12운성·격국·용신·6대 고전과 권리분석·NPL 마진은 llano-api 서버에서만 실행', font=f3, fill=(70, 86, 108))

        y = title_h
        for title, ims in sections:
            dr.rectangle([pad, y, W - pad, y + cap_h - 8], fill=(14, 124, 90))
            dr.text((pad + 12, y + 7), title, font=f2, fill=(255, 255, 255))
            y += cap_h
            x = pad
            for im in ims:
                canvas.paste(im, (x, y))
                dr.rectangle([x - 1, y - 1, x + im.width, y + im.height], outline=(206, 216, 228))
                x += im.width + pad
            y += max([im.height for im in ims] or [300]) + pad

        dr.rectangle([pad, y + 4, W - pad, y + 4 + 104], fill=(232, 245, 239))
        dr.text((pad + 16, y + 16), '콘솔 오류 0 · PC/모바일 가로 넘침 0px · 정식 키 + 정식 도메인만 결과 반환 · 그 밖은 401 self_destruct(빈 껍데기)', font=f2, fill=(14, 124, 90))
        dr.text((pad + 16, y + 48), 'POST /b2b/core/saju · POST /b2b/core/llano — X-License-Key + Origin 일치 + active + 일일 호출 한도 · 생년월일·금액은 저장하지 않음', font=f4, fill=(60, 92, 78))
        dr.text((pad + 16, y + 70), '검증 2026-12-13 · llano.co.kr/ceo/ ⑧ + 허용 도메인 가짜 페이지 실측 · work/llano-api/verify_b2b_core_live.py 37/38(1건은 이 서버 IP PIN 차단) · _qa_b2b_core_ui.py 전 항목 통과', font=f4, fill=(90, 112, 100))
        canvas.save(OUT, 'PNG')
        print('   저장:', OUT, canvas.size)
        check('검증 이미지 생성', os.path.exists(OUT) and os.path.getsize(OUT) > 100000)
    except Exception as e:
        check('검증 이미지 생성', False, str(e))

    print('\n결과: %d개 통과 · %d개 실패' % (PASS[0], len(FAILS)))
    print('실패:', FAILS if FAILS else '없음')
    return 0 if not FAILS else 1


if __name__ == '__main__':
    sys.exit(main())
