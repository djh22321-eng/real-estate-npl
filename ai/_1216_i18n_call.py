# -*- coding: utf-8 -*-
"""2026-12-16 — 통화(동시통역) 화면에 남아 있던 한국어를 27개국 사전(i18n27.js)에 추가합니다.
 · 키는 화면에 보이는 한국어 원문 그대로(사전 규칙). {n} 자리표시자는 그대로 보존됩니다.
 · 번역은 라이브 /ai/tr(OpenAI 1차 엔진)로 만들고, 결과에 한국어가 남으면 그 항목만 다시 시도합니다.
 · 언어 하나가 끝날 때마다 _i18n_call_cache.json 에 저장합니다(중간에 끊겨도 이어서 진행).
사용법: python3 _1216_i18n_call.py [언어코드 ...]
"""
import io
import json
import os
import re
import sys
import time
import urllib.request

API = 'https://llano-api.djh22321.workers.dev'
P = '/workspace/work/llano-repo/ai/i18n27.js'
CACHE = '/workspace/work/llano-repo/ai/_i18n_call_cache.json'

KEYS = [
    '📞 음성 통화',
    '📞 음성 통화 — 카메라를 켜지 않습니다',
    '📞 통화 대기 중',
    '📞 음성 통화를 시작합니다 — 카메라를 켜지 않습니다',
    '📹 화상',
    '📹 화상 통화',
    '📹 화상 통화 (영상·음성 SNS)',
    '👥 다자간 분할 ({n}명)',
    '🔗 방 초대 링크 복사',
    '🔗 화상방 초대 링크를 복사했어요!',
    '📞 {who}님과 음성 통화',
    '📹 {who}님과 화상 통화',
    ' · {n}명 연결',
    ' · 대기 중',
    '남자 목소리',
    '여자 목소리',
    '👨 남',
    '👩 여',
    '번역된 문장을 부드러운 남/녀 목소리로 읽어 줍니다',
    '통역 음성 성별 — 내 정보의 성별을 따르고, 상대가 말하면 상대 성별로 읽어 줍니다 (같은 버튼을 두 번 누르면 목소리 톤 변경)',
    '통역 음성 성별 고정 — 같은 버튼을 다시 누르면 자동으로 돌아갑니다',
    '통역 음성 성별 자동 — 내 정보의 성별을 따르고, 상대가 말하면 상대 성별로 읽어 줍니다',
    '상대방이 연결되면 통역이 시작됩니다',
    '● 상대 연결 대기',
    '⚠️ 번역 실패 · 다시 시도',
    '번역 서버가 응답하지 않았습니다 — 눌러서 다시 시도하세요',
    '카메라 다시 켜기',
    '지금 카메라·마이크 바로 켜기',
    '음성 연결 중...',
    '통화를 거절했어요',
    '🎙️ 마이크를 허용해 주세요 — 카메라 없이 음성으로 연결합니다',
    '카메라만 연결됐어요 (마이크 권한 확인)',
    '마이크 권한 필요',
    '카메라를 바꾸는 중…',
    '실제 카메라를 누르면 바로 그 카메라로 켜집니다',
    '가상 카메라가 잡히면 위 목록에서 실제 카메라를 눌러 주세요',
    '📸 카메라·마이크를 켜는 중… 허용 창이 뜨면 [허용]만 눌러 주세요',
    '노트북 설정',
    '🔒 주소창 자물쇠 → 카메라 →',
    '● 라이브 ON',
    '📹 영상만 ON',
    '🎙️ 음성만 ON',
    ' 회의실',
    ' 님과 통화',
    '📞 음성 통화 — 카메라를 켜지 않고 목소리만',
    '위성 장소 보기',
    'AI CS 고객센터',
]


UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'


def post(body, timeout=60):
    req = urllib.request.Request(API + '/ai/tr', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'Origin': 'https://llanoone.com',
                                          'User-Agent': UA, 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def has_hangul(s):
    return bool(re.search(r'[\uac00-\ud7a3\u1100-\u11ff]', s or ''))


def translate(lang, keys):
    out = {}
    todo = list(keys)
    for attempt in range(4):
        if not todo:
            break
        chunk = todo[:12]
        try:
            j = post({'q': chunk, 'to': lang})
        except Exception as e:
            print('   ! %s 오류 %s' % (lang, e), flush=True)
            time.sleep(2)
            continue
        if not j.get('ok'):
            print('   ! %s 실패 %s' % (lang, j.get('error')), flush=True)
            time.sleep(2)
            continue
        vals = j.get('out')
        if isinstance(vals, str):
            vals = [vals]
        if not isinstance(vals, list) or len(vals) != len(chunk):
            print('   ! %s 길이 불일치' % lang, flush=True)
            time.sleep(2)
            continue
        bad = []
        for k, v in zip(chunk, vals):
            # 외국어 화면에 '님'(존칭) 같은 한글이 남으면 지웁니다 (예: "с {who}님" → "с {who}")
            if v and lang != 'ko':
                v = re.sub(r'[\uac00-\ud7a3]+', '', v)
                v = re.sub(r'\s{2,}', ' ', v).strip() if False else re.sub(r'[ \t]{2,}', ' ', v)
                v = v.replace('{who} ', '{who} ').strip()
            if not v or has_hangul(v):
                bad.append(k)
            else:
                out[k] = v
        todo = [k for k in todo if k not in out]
        if bad:
            print('   %s 한국어 잔존 %d — 재시도' % (lang, len(bad)), flush=True)
            time.sleep(1)
    return out, todo


def main():
    only = [a for a in sys.argv[1:] if re.match(r'^[a-zA-Z-]{2,6}$', a)]
    src = io.open(P, encoding='utf-8').read()
    m = re.search(r'var DICT = (\{.*?\});\n', src, re.S)
    if not m:
        raise SystemExit('DICT 를 찾지 못했습니다')
    DICT = json.loads(m.group(1))
    langs = re.findall(r'"c": "([^"]+)"', src.split('var LANGS = ')[1].split(';\n')[0])
    print('언어 %d개' % len(langs), flush=True)

    cache = {}
    if os.path.exists(CACHE):
        try:
            cache = json.load(io.open(CACHE, encoding='utf-8'))
        except Exception:
            cache = {}

    for k in KEYS:
        if k not in DICT:
            DICT[k] = {'ko': k}
        # 이미 사전에 있던 값이 있으면 살립니다
        for lang, v in (cache.get(k) or {}).items():
            if v and not has_hangul(v):
                DICT[k][lang] = v

    for lang in langs:
        if lang == 'ko':
            continue
        if only and lang not in only:
            continue
        need = [k for k in KEYS if not DICT[k].get(lang)]
        if not need:
            continue
        got, left = translate(lang, need)
        for k, v in got.items():
            DICT[k][lang] = v
            cache.setdefault(k, {})[lang] = v
        io.open(CACHE, 'w', encoding='utf-8').write(json.dumps(cache, ensure_ascii=False))
        print('%s → %d/%d%s' % (lang, len(need) - len(left), len(need), (' 남음 ' + str(len(left))) if left else ''), flush=True)

    # 번역이 하나도 안 붙은 키는 사전에 넣지 않습니다(빈 값으로 덮어쓰지 않게)
    for k in list(DICT.keys()):
        if k in KEYS and not DICT[k].get('en') and not DICT[k].get('ja'):
            del DICT[k]
    DICT.pop('님과 ', None)

    body = json.dumps(DICT, ensure_ascii=False, separators=(',', ':'))
    out = src[:m.start(1)] + body + src[m.end(1):]
    io.open(P, 'w', encoding='utf-8').write(out)
    print('저장:', P, len(out), 'bytes', flush=True)

    bad = []
    for k in KEYS:
        row = DICT.get(k) or {}
        for lang in langs:
            v = row.get(lang) or ''
            if lang != 'ko' and (not v or has_hangul(v)):
                bad.append((lang, k, v))
    print('검증 — 빈값/한국어 잔존:', len(bad), flush=True)
    for b in bad[:30]:
        print('   ', b, flush=True)


if __name__ == '__main__':
    main()
