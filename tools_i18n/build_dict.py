#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""번역 조각(parts/*.json) + 원본 HTML(blocks_v2.json) → src/llano_i18n_dict.js"""
import json, re, glob, os
TAG = re.compile(r'<[^>]+>')
HANG = re.compile(r'[\uAC00-\uD7A3]')
ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ROOT)

blocks = json.load(open(os.path.join(ROOT, 'blocks_v2.json'), encoding='utf-8'))
parts = {}
for p in sorted(glob.glob(os.path.join(ROOT, 'parts', 'p*.json'))):
    parts.update(json.load(open(p, encoding='utf-8')))
attrs_tr = json.load(open(os.path.join(ROOT, 'parts', 'attrs.json'), encoding='utf-8'))
dyn = {}
for p in sorted(glob.glob(os.path.join(ROOT, 'parts', 'dyn*.json'))):
    dyn.update(json.load(open(p, encoding='utf-8')))
attrs_keys = json.load(open(os.path.join(ROOT, 'keys.json'), encoding='utf-8'))['attrs']

LANGS = ('en', 'ja', 'zh')

def subst(html, runs_map):
    """runs_map: {index: text} — 조각 순서대로 갈아 끼운다."""
    out, pos, idx = [], 0, 0
    for m in TAG.finditer(html):
        if m.start() > pos:
            seg = html[pos:m.start()]
            if seg.strip():
                rep = runs_map.get(str(idx)) if isinstance(runs_map, dict) else None
                if rep is not None:
                    lead = seg[:len(seg) - len(seg.lstrip())]
                    trail = seg[len(seg.rstrip()):]
                    seg = lead + rep + trail
                idx += 1
            out.append(seg)
        out.append(m.group(0))
        pos = m.end()
    if pos < len(html):
        seg = html[pos:]
        if seg.strip():
            rep = runs_map.get(str(idx)) if isinstance(runs_map, dict) else None
            if rep is not None:
                lead = seg[:len(seg) - len(seg.lstrip())]
                trail = seg[len(seg.rstrip()):]
                seg = lead + rep + trail
            idx += 1
        out.append(seg)
    return ''.join(out)

D = {}
problems = []
for i, b in blocks.items():
    tr = parts.get(i)
    if not tr:
        continue
    key = b['key']
    rec = {}
    for L in LANGS:
        v = (tr or {}).get(L)
        if v is None:
            continue
        if isinstance(v, str):
            rec[L] = v
        else:
            html = subst(b['html'], v)
            rec[L] = html
            left = [r for r in b['runs'] if HANG.search(r)]
            untouched = [r for j, r in enumerate(b['runs']) if HANG.search(r) and str(j) not in v]
            # 문장 조각이 통째로 남았는지 = 번역 누락 후보 (숫자·주소 조각은 제외)
            bad = [u for u in untouched if len(u) > 1 and not re.fullmatch(r'[\d,.%\-–~/()]+', u)]
            if bad:
                problems.append((i, L, bad[:4]))
    if rec:
        D[key] = rec

A = {}
for i, k in enumerate(attrs_keys):
    tr = attrs_tr.get(str(i))
    if not tr:
        continue
    A[k] = {L: tr[L] for L in LANGS if tr.get(L)}

for k, v in dyn.items():
    D.setdefault(k, v)

meta = {
    "ko": {
        "t": "LLANO Discovery — 전국 17개 시·도 저평가 경매·공매·급매·권리분석 24시 포털",
        "d": "전국 17개 시·도 저평가 경매·공매·급매를 감정가→최저가, 실투자금→수익률로 한눈에. 온비드 공매 실시간 조회, 권리분석 리포트와 필수서류 5종, 24시간 무인 접수."
    },
    "en": {
        "t": "LLANO Discovery — Korean auction, public-sale and rights analysis, 24h",
        "d": "Korean court auctions, Onbid public sales and below-market listings across all 17 provinces, with appraised-to-minimum-bid, net investment and return in one view. Rights-analysis reports, five essential forms and 24-hour automated intake — for foreign investors, overseas Koreans and global institutions, in English."
    },
    "ja": {
        "t": "LLANO Discovery — 韓国不動産の競売・公売・権利分析 24時間ポータル",
        "d": "韓国17市・道の割安な競売・公売・急売を、鑑定額→最低価格、実投資額→収益率でひと目で。オンビッド公売のリアルタイム照会、権利分析レポート、必須書類5種、24時間無人受付。外国投資家・在外韓国人・グローバル企業のための韓国不動産AI権利分析システムです。"
    },
    "zh": {
        "t": "LLANO Discovery — 韩国不动产拍卖·公卖·权利分析 24 小时门户",
        "d": "一览韩国 17 个市·道的低估拍卖、公卖与急售房源，鉴定价→最低价、实投资金→收益率同屏呈现。Onbid 公卖实时查询、权利分析报告、五项必备文件、24 小时无人受理。面向外国投资者、海外侨胞与全球机构的韩国不动产 AI 权利分析系统。"
    }
}

fx = json.load(open(os.path.join(ROOT, 'fx.json'), encoding='utf-8')) if os.path.exists(os.path.join(ROOT, 'fx.json')) else {"asOf": "", "source": "", "krwPer": {"USD": 1380, "JPY": 8.9, "CNY": 190}}

terms = json.load(open(os.path.join(ROOT, 'terms.json'), encoding='utf-8'))

js = []
js.append('/* LLANO 다국어 사전 — tools_i18n/build_dict.py 가 생성합니다. 직접 고치지 말고 parts/*.json 을 고치세요. */')
js.append('window.LLANO_I18N_DICT = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';')
js.append('window.LLANO_I18N_ATTR = ' + json.dumps(A, ensure_ascii=False, separators=(',', ':')) + ';')
js.append('window.LLANO_I18N_META = ' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';')
js.append('window.LLANO_I18N_FX = ' + json.dumps(fx, ensure_ascii=False, separators=(',', ':')) + ';')
js.append('window.LLANO_I18N_TERMS = ' + json.dumps(terms, ensure_ascii=False, separators=(',', ':')) + ';')
open(os.path.join(REPO, 'src', 'llano_i18n_dict.js'), 'w', encoding='utf-8').write('\n'.join(js) + '\n')

print('blocks translated', len(D), '/', len(blocks))
print('attrs translated', len(A), '/', len(attrs_keys))
print('chars', os.path.getsize(os.path.join(REPO, 'src', 'llano_i18n_dict.js')))
if problems:
    print('--- 남은 한국어 조각 후보', len(problems))
    for p in problems[:40]:
        print(p)
