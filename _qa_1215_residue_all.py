#!/usr/bin/env python3
# 2026-12-15 — 27개국 전체 한국어 잔여물 감사 (라이브) — 화면에 보이는 텍스트만
import json, sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://llanoone.com'
LANGS = ['en','ja','zh','zh-TW','ms','th','id','vi','tl','km','mn','kk','ru','es','pt','de','fr','it','nl','pl','tr','ar','hi','bn','ur','uz']
RESIDUE_JS = """
() => {
  const skip = '.sns-msgs, .io-lines, [data-no-i18n], script, style, noscript, [hidden]';
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (!t || !/[\\uac00-\\ud7a3]/.test(t)) continue;
    const p = n.parentNode;
    if (!p || (p.closest && p.closest(skip))) continue;
    if (p.offsetParent === null && p.tagName !== 'OPTION') continue;
    out.push(t.slice(0, 50));
  }
  return Array.from(new Set(out));
}
"""
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    page.goto(BASE + '/ai/?lang=ko', wait_until='networkidle')
    page.wait_for_timeout(1000)
    try:
        if page.is_visible('#profSkip'):
            page.click('#profSkip'); page.wait_for_timeout(300)
    except Exception:
        pass
    for l in LANGS:
        page.evaluate("(x) => document.querySelector('#langBar button[data-lang=\"' + x + '\"]').click()", l)
        page.wait_for_timeout(500)
        r = page.evaluate(RESIDUE_JS)
        res[l] = r
    b.close()
tot = 0
for k, v in res.items():
    print(('%-6s' % k), len(v), v[:3])
    tot += len(v)
print('합계 잔여', tot)
json.dump(res, open('/workspace/work/_1215_i18n/residue_all.json', 'w'), ensure_ascii=False, indent=1)
