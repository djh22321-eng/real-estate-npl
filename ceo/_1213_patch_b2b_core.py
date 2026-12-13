#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CEO 관제실 ⑧ 설치 스니펫을 「헤드리스 두뇌 호출 껍데기」로 갱신 (2026-12-13)

    python3 _1213_patch_b2b_core.py [--check] [파일경로]

· 설치 스니펫에 window.LLANO_CORE.saju()/.llano() 를 넣어, 고객사 페이지에는 계산 코드가
  한 줄도 없이 본사 /b2b/core/* 에서 계산한 결과만 받아 쓰게 합니다.
· 발급 결과에 「④ 두뇌 API 안내」 블록과 고객사 전달 문구를 함께 넣습니다.
· 서비스 워커 버전을 한 단계 올립니다(파일을 고쳤으므로).
"""
import os
import re
import shutil
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(BASE, 'index.html')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
if args:
    TARGET = args[0]
check_only = '--check' in sys.argv

s = open(TARGET, encoding='utf-8').read()
if 'LLANO_CORE' in s:
    print('이미 반영되어 있습니다 (LLANO_CORE).')
    sys.exit(0)

CHANGES = []


def rep(old, new, label, count=1):
    global s
    assert s.count(old) == count, '앵커 실패(%s): %d건' % (label, s.count(old))
    s = s.replace(old, new, count)
    CHANGES.append(label)


# ── 1) buildSnippet 안에 두뇌 API 주소 변수 ──
rep("      var th = THEME[rec.theme] || THEME.llano;\n      var hosts = rec.domains || [];\n      var sig = fnv1a(coreOf(rec));",
    "      var th = THEME[rec.theme] || THEME.llano;\n      var hosts = rec.domains || [];\n      var sig = fnv1a(coreOf(rec));\n      var coreBase = API + '/b2b/core';",
    'coreBase')

# ── 2) 스니펫 머리말 — 원천 분리 명시 ──
rep("        '       디자인 틀   : ' + th.name,\n        '     붙이는 곳 : 사이트의 </body> 바로 앞에 한 번만',",
    "        '       디자인 틀   : ' + th.name,\n"
    "        '       두뇌 API   : ' + coreBase + '/saju · /llano (계산은 본사 서버에서만)',\n"
    "        '     붙이는 곳 : 사이트의 </body> 바로 앞에 한 번만',\n"
    "        '     ※ 이 파일에는 사주·권리분석 계산 코드가 한 줄도 없습니다. window.LLANO_CORE 로',\n"
    "        '       본사 서버에서 계산한 결과만 받아 그립니다.',",
    'snippet-header')

rep("        '       본사 사령실에서 영구 폐기됩니다(정식 도메인에서도 다시 열리지 않습니다).',",
    "        '       본사 사령실에서 영구 폐기됩니다(정식 도메인에서도 다시 열리지 않습니다).',\n"
    "        '     ※ 모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에',\n"
    "        '       유출되어도 무단 복제 및 단독 구동이 원천 불가합니다.',",
    'snippet-guarantee')

# ── 3) 스크립트 주석 ──
rep("        '/* LLANO LOCK v1 — 인증 · 도메인 잠금 · 변조 감지 · 자폭 보호 코드입니다. 고치면 폐기됩니다. */',",
    "        '/* LLANO LOCK v1 — 인증 · 도메인 잠금 · 변조 감지 · 자폭 + 두뇌 껍데기. 고치면 폐기됩니다.',\n"
    "        '   사주·권리분석 계산은 이 파일에 없습니다. LLANO_CORE 가 본사 /b2b/core/* 에서 받아옵니다. */',",
    'script-comment')

# ── 4) L 객체에 두뇌 주소 ──
rep("        '    theme:\"' + (rec.theme || 'llano') + '\",expires:\"' + (rec.expiresAt || '') + '\",badge:' + (useBadge !== false ? 'true' : 'false') + ',sig:\"' + sig + '\",ver:\"1.0\"};',",
    "        '    theme:\"' + (rec.theme || 'llano') + '\",expires:\"' + (rec.expiresAt || '') + '\",badge:' + (useBadge !== false ? 'true' : 'false') + ',sig:\"' + sig + '\",core:\"' + coreBase + '\",ver:\"1.0\"};',",
    'L.core')

# ── 5) 두뇌 호출 껍데기 (LLANO_CORE) ──
rep("        '  if(h(core())!==L.sig){check(true);burn(\"프로그램 코드가 수정되었습니다. 변조로 판단되어 영구 폐기했습니다.\");return;}',",
    "        '  function isDev(){var t=String(location.hostname||\"\").toLowerCase();return !t||t===\"localhost\"||/^127\\\\./.test(t)||location.protocol===\"file:\";}',\n"
    "        '  function coreCall(p,input){',\n"
    "        '    if(isDev())return Promise.reject(new Error(\"미리보기(localhost)에서는 두뇌를 호출하지 않습니다. 허용 도메인에서 시험하세요.\"));',\n"
    "        '    return fetch(L.core+p,{method:\"POST\",headers:{\"Content-Type\":\"application/json\",\"X-License-Key\":L.key},',\n"
    "        '      body:JSON.stringify(input||{}),cache:\"no-store\",mode:\"cors\",credentials:\"omit\"})',\n"
    "        '      .then(function(r){return r.json().catch(function(){return{};}).then(function(d){',\n"
    "        '        if(r.status===401&&d&&d.action===\"self_destruct\"){burn(d.message||\"두뇌 호출이 거부되었습니다.\");}',\n"
    "        '        if(!r.ok||!d||d.ok!==true){var e=new Error((d&&(d.message||d.error))||(\"두뇌 호출 실패(\"+r.status+\")\"));e.status=r.status;e.data=d;throw e;}',\n"
    "        '        return d;});});',\n"
    "        '  }',\n"
    "        '  window.LLANO_CORE={',\n"
    "        '    saju:function(input){return coreCall(\"/saju\",input);},',\n"
    "        '    llano:function(input){return coreCall(\"/llano\",input);},',\n"
    "        '    key:function(){return mask(L.key);},',\n"
    "        '    endpoints:{saju:L.core+\"/saju\",llano:L.core+\"/llano\"},',\n"
    "        '    note:\"모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에 유출되어도 무단 복제 및 단독 구동이 원천 불가합니다.\"',\n"
    "        '  };',\n"
    "        '  if(h(core())!==L.sig){check(true);burn(\"프로그램 코드가 수정되었습니다. 변조로 판단되어 영구 폐기했습니다.\");return;}',",
    'LLANO_CORE')

# ── 6) LLANO_LOCK 에 core 노출 ──
rep("        '  window.LLANO_LOCK={key:L.key,client:L.client,verify:function(){return check(false);},status:function(){return document.getElementById(\"llanoLockOverlay\")?\"locked\":\"run\";}};',",
    "        '  window.LLANO_LOCK={key:L.key,client:L.client,core:window.LLANO_CORE,verify:function(){return check(false);},status:function(){return document.getElementById(\"llanoLockOverlay\")?\"locked\":\"run\";}};',",
    'LLANO_LOCK.core')

# ── 7) 고객사 전달 문구에 두뇌 API 안내 ──
# 위 앵커는 줄바꿈 표기가 달라 따로 처리합니다.
old_msg = "        '주의\\n' +\n        '· 허용 도메인이 아닌 곳에서 열거나 코드를 수정하면 그 즉시 잠기고 암호키가 영구 폐기됩니다."
if old_msg in s:
    new_msg = ("        '두뇌 API — 핵심 계산은 본사 서버에서만\\n' +\n"
               "        '· 사주   POST ' + API + '/b2b/core/saju   (헤더 X-License-Key: 발급 키)\\n' +\n"
               "        '· 라노   POST ' + API + '/b2b/core/llano\\n' +\n"
               "        '· 페이지에는 계산 코드가 한 줄도 들어가지 않습니다. window.LLANO_CORE.saju({...}) · .llano({...}) 로 결과만 받아 그립니다.\\n' +\n"
               "        '모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에 유출되어도 무단 복제 및 단독 구동이 원천 불가합니다.\\n\\n' +\n"
               + old_msg)
    s = s.replace(old_msg, new_msg, 1)
    CHANGES.append('message-api-guide')
else:
    raise AssertionError('앵커 실패(message): buildMessage 주의 줄을 찾지 못했습니다')

# ── 8) ④ 두뇌 API 안내 블록 함수 ──
rep("    function buildMessage(rec){",
    "    function buildApiGuide(rec){\n"
    "      return '모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에 유출되어도 무단 복제 및 단독 구동이 원천 불가합니다.\\n\\n' +\n"
    "        '① 사주 — 만세력 · 대운 · 12운성 · 격국 · 용신 · 6대 고전 통변\\n' +\n"
    "        'POST " + "https://llano-api.djh22321.workers.dev" + "/b2b/core/saju\\n' +\n"
    "        '   headers: { \"Content-Type\": \"application/json\", \"X-License-Key\": \"' + rec.key + '\" }\\n' +\n"
    "        '   body: { \"birth\": { \"y\": 1990, \"m\": 3, \"d\": 15, \"h\": 9, \"mi\": 30 }, \"gender\": \"남\" }\\n\\n' +\n"
    "        '② 라노 권리분석 · NPL 마진\\n' +\n"
    "        'POST " + "https://llano-api.djh22321.workers.dev" + "/b2b/core/llano\\n' +\n"
    "        '   headers: 위와 같음\\n' +\n"
    "        '   body: { \"mode\": \"auction\", \"appraisal\": 300000000, \"expectedBid\": 180000000, \"marketValue\": 320000000, \"seniorClaims\": 120000000, \"depositAssumed\": 10000000, \"costs\": { \"tax\": 8000000, \"fee\": 3000000 } }\\n\\n' +\n"
    "        '· 고객사 페이지에는 UI 껍데기만 둡니다. window.LLANO_CORE.saju({...}) · window.LLANO_CORE.llano({...}) 로 호출하면 본사가 계산한 결과만 돌아옵니다.\\n' +\n"
    "        '· 허용 도메인 밖에서 호출하거나 키가 폐기·잠금·만기면 401 + { ok:false, action:\"self_destruct\" } — 사주 풀이도 분석 결과도 나오지 않습니다.\\n' +\n"
    "        '· 하루 호출 한도: ' + (rec.dailyLimit ? rec.dailyLimit + '회' : '기본 2,000회') + ' (사령실에서 조정) · 입력한 생년월일·금액은 서버에 저장하지 않습니다.';\n"
    "    }\n\n"
    "    function buildMessage(rec){",
    'buildApiGuide')

# ── 9) 발급 결과 · 스니펫 결과에 ④ 블록 ──
rep("            { id:'msg', label:'② 고객사에 그대로 보낼 안내 문구', text: buildMessage(rec) },\n            { id:'key', label:'③ 일련번호 · 암호키', text: (rec.sn || '-') + '  ·  ' + rec.key }",
    "            { id:'msg', label:'② 고객사에 그대로 보낼 안내 문구', text: buildMessage(rec) },\n"
    "            { id:'key', label:'③ 일련번호 · 암호키', text: (rec.sn || '-') + '  ·  ' + rec.key },\n"
    "            { id:'api', label:'④ 두뇌 API — 핵심 계산은 본사 서버에서만', text: buildApiGuide(rec) }",
    'issue-4th-block')

rep("          { id:'msg2', label:'② 고객사에 그대로 보낼 안내 문구', text: buildMessage(rec) }\n        ]);",
    "          { id:'msg2', label:'② 고객사에 그대로 보낼 안내 문구', text: buildMessage(rec) },\n"
    "          { id:'api2', label:'④ 두뇌 API — 핵심 계산은 본사 서버에서만', text: buildApiGuide(rec) }\n        ]);",
    'snippet-4th-block')

# ── 10) 목록에 두뇌 호출 횟수 ──
rep("'</b> · 인증 ' + esc(String(r.visits || 0)) + '회</div>' +",
    "'</b> · 인증 ' + esc(String(r.visits || 0)) + '회' + (Number(r.coreCalls || 0) ? ' · 두뇌 ' + esc(String(r.coreCalls)) + '회' : '') + '</div>' +",
    'row-coreCalls')

# ── 11) ⑧ 안내 문구 ──
rep("핵심 엔진·AI 두뇌·데이터는 고객사에 주지 않고 우리 서버에서만 돌리는 것이 원칙입니다.<br>",
    "핵심 엔진·AI 두뇌·데이터는 고객사에 주지 않고 우리 서버에서만 돌리는 것이 원칙입니다. <b>설치 스니펫에는 사주·권리분석 계산이 한 줄도 없고, window.LLANO_CORE.saju()/.llano() 가 본사 /b2b/core/* 에서 계산한 결과만 받아옵니다.</b><br>"
    "· <b>모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에 유출되어도 무단 복제 및 단독 구동이 원천 불가합니다.</b><br>",
    'panel-note')

# ── 12) 서비스 워커 버전 +1 ──
sw_path = os.path.join(os.path.dirname(TARGET), 'sw.js')
if os.path.exists(sw_path):
    sw = open(sw_path, encoding='utf-8').read()
    m = re.search(r"const CACHE = 'llano-ceo-v(\d+)'", sw)
    if m:
        nv = int(m.group(1)) + 1
        sw = sw.replace(m.group(0), "const CACHE = 'llano-ceo-v%d'" % nv, 1)
        sw = sw.replace('/* 라노 CEO 관제실 — 서비스 워커 (v%d ' % int(m.group(1)),
                        '/* 라노 CEO 관제실 — 서비스 워커 (v%d · 2026-12-13 🛡️ B2B 헤드리스 두뇌 원천 분리(/b2b/core/*) — 설치 스니펫이 본사 두뇌만 호출 · v%d ' % (nv, int(m.group(1))), 1)
        if not check_only:
            open(sw_path, 'w', encoding='utf-8').write(sw)
        print('서비스 워커 v%d → v%d' % (int(m.group(1)), nv))

if check_only:
    print('검사 통과 — 변경 %d곳 (반영하지 않음)' % len(CHANGES))
    sys.exit(0)

bak = TARGET + '.bak-20261213-pre-b2bcore'
if not os.path.exists(bak):
    shutil.copy2(TARGET, bak)
open(TARGET, 'w', encoding='utf-8').write(s)
print('반영 완료 — %s · %d bytes · 변경 %d곳' % (os.path.basename(TARGET), len(s.encode('utf-8')), len(CHANGES)))
