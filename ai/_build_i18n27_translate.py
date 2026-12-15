#!/usr/bin/env python3
# 2026-12-15 — 수집한 한국어 UI 문구를 27개국 언어로 번역 (/ai/tr · gpt-4o-mini · 서버 캐시)
#   결과: _i18n_out.json  { "ko문장": { "en": "...", "ja": "..." } }
#   · 이미 번역한 것은 건너뜁니다(이어서 실행 가능)
#   · 한글·일본어가 섞여 나온 항목은 한 번 더 요청해 바로잡습니다.
import io, json, re, sys, time, urllib.request, concurrent.futures

API = 'https://llano-api.djh22321.workers.dev/ai/tr'
LANGS = ['en','ja','zh','zh-TW','ms','th','id','vi','tl','km','mn','kk','ru','es','pt','de','fr','it','nl','pl','tr','ar','hi','bn','ur','uz']
BATCH = 20
SRC = json.load(io.open('_i18n_ko.json', encoding='utf-8'))
try:
    OUT = json.load(io.open('_i18n_out.json', encoding='utf-8'))
except Exception:
    OUT = {}

HANGUL = re.compile(r'[\uac00-\ud7a3\u1100-\u11ff]')
KANA = re.compile(r'[\u3040-\u30ff]')

def call(q, to, tries=3):
    body = json.dumps({'q': q, 'to': to}).encode('utf-8')
    for t in range(tries):
        try:
            req = urllib.request.Request(API, data=body, headers={
                'Content-Type': 'application/json', 'Origin': 'https://llano.co.kr',
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'})
            with urllib.request.urlopen(req, timeout=90) as r:
                j = json.loads(r.read().decode('utf-8'))
            if j.get('ok'):
                return j['out'] if isinstance(q, list) else [j['out']]
        except Exception as e:
            time.sleep(1.5 * (t + 1))
    return None

def bad(src, out, to):
    if to in ('ja',):
        return bool(HANGUL.search(out))
    return bool(HANGUL.search(out))

def work(lang):
    todo = [s for s in SRC if lang not in OUT.get(s, {})]
    if not todo:
        return lang, 0
    n = 0
    for i in range(0, len(todo), BATCH):
        chunk = todo[i:i + BATCH]
        out = call(chunk, lang)
        if out is None:
            print('  [%s] 실패 구간 %d' % (lang, i), flush=True)
            continue
        for s, o in zip(chunk, out):
            OUT.setdefault(s, {})[lang] = o
        n += len(chunk)
        # 섞여 나온 항목은 단독 재요청
        fix = [s for s, o in zip(chunk, out) if bad(s, o, lang)]
        for s in fix:
            r = call([s], lang, tries=2)
            if r:
                OUT.setdefault(s, {})[lang] = r[0]
        time.sleep(0.12)
    io.open('_i18n_out.json', 'w', encoding='utf-8').write(json.dumps(OUT, ensure_ascii=False))
    print('  [%s] %d개 완료' % (lang, n), flush=True)
    return lang, n

if __name__ == '__main__':
    only = sys.argv[1:] or LANGS
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for lang, n in ex.map(work, only):
            pass
    total = sum(len(v) for v in OUT.values())
    print('번역 칸', total, '/', len(SRC) * len(LANGS))
    miss = [(s, l) for s in SRC for l in LANGS if l not in OUT.get(s, {})]
    print('빈 칸', len(miss), miss[:5])
