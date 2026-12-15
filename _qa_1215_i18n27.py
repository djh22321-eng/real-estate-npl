#!/usr/bin/env python3
# 2026-12-15 — LLANO One 27개국 번역·SNS 번역·화상 동시통역 라이브 검수
#   · 언어별 한국어 잔여물(사전 누락) 자동 집계
#   · PC 1440 / 모바일 390 스크린샷
import json, re, sys, os, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://llanoone.com'
OUT = '/workspace/work/_1215_i18n'
os.makedirs(OUT, exist_ok=True)
HANGUL = re.compile(r'[\uac00-\ud7a3]')

RESIDUE_JS = """
() => {
  const skipSel = '.sns-msgs, .io-lines, [data-no-i18n], script, style, noscript';
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (!t || !/[\\uac00-\\ud7a3]/.test(t)) continue;
    const p = n.parentNode;
    if (!p || (p.closest && p.closest(skipSel))) continue;
    out.push(t.slice(0, 60));
  }
  return out;
}
"""

def run():
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for label, vp in [('pc', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844})]:
            ctx = browser.new_context(viewport=vp, locale='en-US', device_scale_factor=2 if label == 'mobile' else 1)
            page = ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
            page.goto(BASE + '/ai/?lang=ko', wait_until='networkidle')
            page.wait_for_timeout(1200)
            # 프로필 시트 닫기
            for sel in ['#profSkip']:
                try:
                    if page.is_visible(sel):
                        page.click(sel)
                        page.wait_for_timeout(400)
                except Exception:
                    pass
            for lang in ['en', 'ja', 'ar', 'th']:
                # 실제 사용자 경로: 언어 버튼 클릭 → applyLang
                page.evaluate("(l) => document.querySelector('#langBar button[data-lang=\"' + l + '\"]').click()", lang)
                page.wait_for_timeout(900)
                page.screenshot(path=f'{OUT}/{label}_home_{lang}.png', full_page=False)
                res = page.evaluate(RESIDUE_JS)
                report[f'{label}_{lang}_home'] = res
                if lang == 'en':
                    # SNS 톡 — 과거 메시지까지 번역되는지
                    page.click('#modeTabs button[data-mode="sns"]')
                    page.wait_for_timeout(3500)
                    page.screenshot(path=f'{OUT}/{label}_sns_en.png')
                    report['sns_en_count'] = page.evaluate("() => document.querySelectorAll('.sns-tr').length")
                    report['sns_en_msgs'] = page.evaluate("() => Array.from(document.querySelectorAll('.sns-msgs .sns-msg')).slice(0,4).map(m => ({o:(m.querySelector('.sb')||{}).innerText||'', t:(m.querySelector('.sns-tr')||{}).innerText||''}))")
                    # 화상·전화 — 자동 동시통역 자막
                    page.click('#modeTabs button[data-mode="call"]')
                    page.wait_for_timeout(2500)
                    page.fill('#interpInput', '안녕하세요, 오늘 회의는 몇 시에 시작하나요?')
                    page.press('#interpInput', 'Enter')
                    page.wait_for_timeout(3500)
                    page.screenshot(path=f'{OUT}/{label}_call_interp_en.png')
                    report['interp_lines'] = page.evaluate("() => Array.from(document.querySelectorAll('.io-line')).map(x => x.innerText)")
                    page.click('#modeTabs button[data-mode="ai"]')
                    page.wait_for_timeout(600)
                    # 설치 창 — 앱 아이콘 + QR
                    try:
                        page.evaluate("() => document.querySelector('#btnInstall2').click()")
                        page.wait_for_timeout(1400)
                    except Exception as e:
                        report['install_click_err'] = str(e)[:120]
                    page.screenshot(path=f'{OUT}/{label}_install_en.png')
                    report['install_icon'] = page.evaluate("() => { const i=document.querySelector('#instAppIcon'); const q=document.querySelector('#instQrImg'); return {icon: i && i.getAttribute('src'), qr: q && q.complete && q.naturalWidth}; }")
                    page.keyboard.press('Escape')
                    page.evaluate("() => { document.querySelectorAll('.sheet').forEach(s => s.hidden = true); }")
                    page.wait_for_timeout(300)
            report[f'{label}_errors'] = errors[:12]
            ctx.close()
        browser.close()
    print(json.dumps(report, ensure_ascii=False, indent=1)[:6000])

run()
