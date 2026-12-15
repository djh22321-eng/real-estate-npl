#!/usr/bin/env python3
# 2026-12-15 — 최종 검수 스크린샷 세트 (PC 1440 · 모바일 390 × en/ja/ar/th)
import os, sys, json, re
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
OUT = '/workspace/work/_1215_i18n'
os.makedirs(OUT, exist_ok=True)
H = re.compile(r'[\uac00-\ud7a3]')
RESIDUE_JS = """
() => {
  const skip = '.sns-msgs, .io-lines, [data-no-i18n], script, style, noscript';
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (!t || !/[\\uac00-\\ud7a3]/.test(t)) continue;
    const p = n.parentNode;
    if (!p || (p.closest && p.closest(skip))) continue;
    out.push(t.slice(0, 60));
  }
  return Array.from(new Set(out));
}
"""
rep = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tag, vp in [('pc', {'width': 1440, 'height': 900}), ('mob', {'width': 390, 'height': 844})]:
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if tag == 'mob' else 1,
                            locale='en-US')
        page = ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)[:160]))
        page.on('console', lambda m: errs.append('console: ' + m.text[:160]) if m.type == 'error' else None)
        page.goto(BASE + '/ai/?lang=en', wait_until='networkidle')
        page.wait_for_timeout(1500)
        try:
            if page.is_visible('#profSkip'):
                page.click('#profSkip'); page.wait_for_timeout(400)
        except Exception:
            pass
        page.screenshot(path=f'{OUT}/{tag}_01_home_en.png')
        rep[f'{tag}_home_en_residue'] = page.evaluate(RESIDUE_JS)

        # 설치 창 (앱 아이콘 + QR)
        page.evaluate("() => document.querySelector('#btnInstall2').click()")
        page.wait_for_timeout(1500)
        page.screenshot(path=f'{OUT}/{tag}_02_install_en.png')
        rep[f'{tag}_install'] = page.evaluate("""() => {
            const i=document.querySelector('#instAppIcon'), q=document.querySelector('#instQrImg');
            return {icon: i&&i.getAttribute('src'), iconShown: i&&i.naturalWidth, qr: q&&q.naturalWidth,
                    title: (document.querySelector('#sheetInstall h2')||{}).innerText};
        }""")
        page.evaluate("() => { document.querySelectorAll('.sheet').forEach(s=>s.hidden=true); }")
        page.wait_for_timeout(300)

        # SNS 톡 — 과거 메시지 번역
        page.click('#modeTabs button[data-mode="sns"]')
        page.wait_for_timeout(4500)
        page.screenshot(path=f'{OUT}/{tag}_03_sns_en.png')
        rep[f'{tag}_sns_trs'] = page.evaluate("() => document.querySelectorAll('.sns-tr').length")

        # 화상·전화 — 자동 동시통역
        page.click('#modeTabs button[data-mode="call"]')
        page.wait_for_timeout(2200)
        page.fill('#interpInput', '안녕하세요, 오늘 회의는 몇 시에 시작하나요?')
        page.press('#interpInput', 'Enter')
        page.wait_for_timeout(3000)
        page.fill('#interpInput', '네, 3시에 시작합니다. 준비해 주세요.')
        page.press('#interpInput', 'Enter')
        page.wait_for_timeout(2500)
        page.screenshot(path=f'{OUT}/{tag}_04_call_interp.png')
        rep[f'{tag}_interp'] = page.evaluate("() => Array.from(document.querySelectorAll('.io-line')).map(x=>x.innerText.replace(/\\n/g,' | '))")
        page.click('#modeTabs button[data-mode="ai"]')
        page.wait_for_timeout(500)

        # 다른 언어 — ja / ar(RTL) / th
        for l in ['ja', 'ar', 'th']:
            page.evaluate("(x) => document.querySelector('#langBar button[data-lang=\"' + x + '\"]').click()", l)
            page.wait_for_timeout(900)
            page.screenshot(path=f'{OUT}/{tag}_05_home_{l}.png')
            rep[f'{tag}_home_{l}_residue'] = page.evaluate(RESIDUE_JS)
            rep[f'{tag}_dir_{l}'] = page.evaluate("() => document.documentElement.dir")
        # 시트 검수 (아랍어) — 사주 시트
        page.evaluate("() => { document.querySelector('#sheetBirth').hidden = false; }")
        page.wait_for_timeout(600)
        page.screenshot(path=f'{OUT}/{tag}_06_birth_ar.png')
        rep[f'{tag}_birth_residue'] = page.evaluate(RESIDUE_JS)
        page.evaluate("() => { document.querySelectorAll('.sheet').forEach(s=>s.hidden=true); }")
        page.evaluate("() => document.querySelector('#btnB2b').click()")
        page.wait_for_timeout(800)
        page.screenshot(path=f'{OUT}/{tag}_07_b2b_ar.png')
        rep[f'{tag}_b2b_residue'] = page.evaluate(RESIDUE_JS)
        rep[f'{tag}_errors'] = errs[:8]
        ctx.close()
    b.close()
print(json.dumps(rep, ensure_ascii=False, indent=1))
