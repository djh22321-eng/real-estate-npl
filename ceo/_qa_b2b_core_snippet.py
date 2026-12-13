#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""관제실 설치 스니펫 — 🛡️ B2B 헤드리스 두뇌(LLANO_CORE) 실동작 검증 (quickjs) · 2026-12-13

    python3 _qa_b2b_core_snippet.py [index.html 경로]

· LIC.buildSnippet() 이 만든 스니펫을 가짜 브라우저에서 그대로 실행합니다.
· 확인: 껍데기 안에 계산 코드가 없음 · LLANO_CORE.saju()/llano() 가 본사 /b2b/core/* 만 호출 ·
  X-License-Key 전송 · 401 self_destruct → 영구 폐기 화면 · localhost 는 호출 자체를 막음 · 안내 문구 존재.
"""
import json
import os
import sys

import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
HTML = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'index.html')
FAILS = []
PASS = [0]


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)))
    if cond:
        PASS[0] += 1
    else:
        FAILS.append(name)


src = open(HTML, encoding='utf-8').read()
start = src.index('  var LIC = (function(){')
end = src.index('  })();', start) + len('  })();')
lic_src = src[start:end]

ctx = quickjs.Context()
ctx.eval(lic_src.replace('  var LIC', 'var LIC', 1).rstrip())
SNIP = ctx.eval("LIC.snippet({no:7,sn:'SN-20261213-007',key:'LLANO-ABCD-EFGH-JKLM',client:'행복공인중개사',domains:['happy-realty.co.kr'],theme:'llano',expiresAt:'2027-12-31',concept:'부동산 중개·경매',dailyLimit:0})")
print('스니펫 길이:', len(SNIP), '자')

check('LLANO_CORE 껍데기 포함', 'window.LLANO_CORE' in SNIP and 'coreCall' in SNIP)
check('두뇌 주소 /b2b/core/saju·llano', '/b2b/core\"/saju' in SNIP.replace('L.core+p', '') or ('L.core+\"/saju' in SNIP and 'L.core+\"/llano' in SNIP), SNIP[:0])
check('X-License-Key 헤더', 'X-License-Key' in SNIP)
check('원천 분리 보증 문구', '모든 핵심 AI 두뇌는 사령실 서버에서 암호키로만 호출되므로, 소스 코드가 외부에 유출되어도 무단 복제 및 단독 구동이 원천 불가합니다' in SNIP)
check('계산 코드 없음(엔진 흔적 0)', all(x not in SNIP for x in ('VSOP', 'LUNAR_RAW', 'computeSaju', 'BRANCH_HIDDEN', 'tenGod(')))
check('단일 <script>', SNIP.count('<script>') == 1 and SNIP.count('</script>') == 1)

inner = SNIP.split('<script>', 1)[1].rsplit('</script>', 1)[0]

STUB = r"""
globalThis.window = {};
var __els = {};
function El(tag){ this.tag = tag; this.children = []; this.style = {}; this.attrs = {};
  this.className = ''; this.id = ''; this.textContent = ''; this.parentNode = null; this._html = ''; }
Object.defineProperty(El.prototype, 'innerHTML', {
  get: function(){ return this._html; },
  set: function(v){ this._html = String(v); var id = /id="([^"]+)"/.exec(this._html); if (id) { var e = new El('div'); e.id = id[1]; e.parentNode = this; __els[id[1]] = e; } }
});
El.prototype.appendChild = function(c){ c.parentNode = this; this.children.push(c); if (c.id) __els[c.id] = c; return c; };
El.prototype.removeChild = function(c){ this.children = this.children.filter(function(x){ return x !== c; }); if (c.id) delete __els[c.id]; if (c.parentNode === this) c.parentNode = null; return c; };
globalThis.document = {
  body: new El('body'), documentElement: new El('html'),
  createElement: function(t){ return new El(t); },
  getElementById: function(id){ return __els[id] || null; },
  querySelector: function(){ return null; }
};
function __Store(){ this.m = {}; this.length = 0; }
__Store.prototype.setItem = function(k, v){ if (!(k in this.m)) this.length++; this.m[k] = String(v); };
__Store.prototype.getItem = function(k){ return (k in this.m) ? this.m[k] : null; };
__Store.prototype.key = function(i){ return Object.keys(this.m)[i]; };
__Store.prototype.removeItem = function(k){ if (k in this.m) { delete this.m[k]; this.length--; } };
globalThis.localStorage = new __Store();
globalThis.sessionStorage = new __Store();
globalThis.location = { hostname: 'happy-realty.co.kr', pathname: '/', protocol: 'https:' };
globalThis.setInterval = function(){ return 0; };
globalThis.__CALLS = [];
globalThis.__MODE = 'ok';   /* verify: ok | domain | lock | tamper · core: 200 | selfdestruct */
globalThis.fetch = function(url, opt){
  var body = {};
  try { body = JSON.parse(opt.body); } catch (e) {}
  __CALLS.push({ url: url, body: body, headers: (opt && opt.headers) || {} });
  var res;
  if (String(url).indexOf('/b2b/core/') >= 0) {
    if (__MODE === 'core401') res = { ok: false, action: 'self_destruct', reason: 'domain', message: '허용되지 않은 도메인입니다.' };
    else if (String(url).indexOf('/saju') >= 0) res = { ok: true, core: 'saju', pillars: [{ key: '년주', han: '己酉' }], classics: [{ classic: '적천수' }], license: { sn: 'SN-20261213-007' } };
    else res = { ok: true, core: 'llano', result: { margin: 115000000, marginPct: 56.1 } };
  } else {
    if (body.tamperDetected || __MODE === 'tamper') res = { ok: false, action: 'self_destruct', reason: 'tamper', message: '프로그램 변조가 감지되어 암호키를 영구 폐기했습니다.' };
    else if (__MODE === 'ok') res = { ok: true, action: 'run', message: '정상 인증되었습니다.' };
    else if (__MODE === 'lock') res = { ok: false, action: 'lock', reason: 'remote_lock', message: '본사 사령실에서 원격 잠금된 상태입니다.' };
    else res = { ok: false, action: 'self_destruct', reason: 'domain', message: '허용되지 않은 도메인에서 열렸습니다.' };
  }
  return Promise.resolve({ ok: !!(res && res.ok), status: res.ok ? 200 : 401, json: function(){ return Promise.resolve(res); } });
};
"""


def run(code, host='happy-realty.co.kr', mode='ok', storage=None, then=''):
    c = quickjs.Context()
    c.eval(STUB)
    for k, v in (storage or {}).items():
        c.eval('localStorage.setItem(%s, %s);' % (json.dumps(k), json.dumps(v)))
    c.eval("location.hostname = %s;" % json.dumps(host))
    c.eval("__MODE = %s;" % json.dumps(mode))
    c.eval(code)
    for _ in range(20000):
        if not c.execute_pending_job():
            break
    out = c.eval("JSON.stringify({calls: __CALLS, overlay: !!document.getElementById('llanoLockOverlay'),"
                 " html: (document.getElementById('llanoLockOverlay')||{}).innerHTML || '',"
                 " note: (window.LLANO_CORE||{}).note || '',"
                 " endpoints: (window.LLANO_CORE||{}).endpoints || {},"
                 " hasCore: !!window.LLANO_CORE,"
                 " ls: (function(){ var o={}; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); o[k]=localStorage.getItem(k); } return o; })()})")
    r = json.loads(out)
    if then:
        c.eval(then)
        for _ in range(20000):
            if not c.execute_pending_job():
                break
        r['calls'] = json.loads(c.eval('JSON.stringify(__CALLS)'))
        r['then'] = json.loads(c.eval("JSON.stringify(globalThis.window.__coreRes)"))
    return r


CORE_CALL = ("window.__coreRes = 'pending';"
             "window.LLANO_CORE.saju({birth:{y:1969,m:7,d:23},gender:'남'}).then(function(d){window.__coreRes=d;},function(e){window.__coreRes={error:String(e.message||e),status:e.status};});")

print('1) 정상 — LLANO_CORE 가 본사 두뇌만 호출')
r = run(inner, then=CORE_CALL)
check('LLANO_CORE 존재', r['hasCore'] is True)
check('endpoints = /b2b/core/saju · /llano', r['endpoints'].get('saju', '').endswith('/b2b/core/saju') and r['endpoints'].get('llano', '').endswith('/b2b/core/llano'), r['endpoints'])
check('보증 문구가 껍데기에 있음', '무단 복제 및 단독 구동이 원천 불가' in (r['note'] or ''), r['note'])
check('사주 호출 결과 수신', isinstance(r['then'], dict) and r['then'].get('core') == 'saju', r['then'])
core_calls = [x for x in r['calls'] if '/b2b/core/' in x['url']]
check('두뇌 호출 1회', len(core_calls) == 1, r['calls'])
check('X-License-Key 전송', bool(core_calls) and core_calls[0]['headers'].get('X-License-Key') == 'LLANO-ABCD-EFGH-JKLM', core_calls)
check('인증(verify)과 별개 경로', any('/license/verify' in x['url'] for x in r['calls']))
check('원격 계산만 — 페이지에 계산 없음', all(x not in SNIP for x in ('STEM_EL', 'BRANCH_MAIN', 'gyeokOf')))

print('2) 두뇌 401 self_destruct → 영구 폐기 화면')
r = run(inner, mode='core401', then=CORE_CALL)
check('폐기 화면 표시', r['overlay'] is True)
check('영구 폐기 문구', '영구 폐기' in r['html'], r['html'][:120])
check('폐기 표식 저장', r['ls'].get('llano.lic.burned') == 'LLANO-ABCD-EFGH-JKLM', r['ls'])
check('호출 실패 전달', isinstance(r['then'], dict) and r['then'].get('error'), r['then'])

print('3) localhost → 두뇌 호출 자체를 막음')
r = run(inner, host='localhost', then=CORE_CALL)
check('두뇌 호출 0회', len([x for x in r['calls'] if '/b2b/core/' in x['url']]) == 0, r['calls'])
check('안내 오류 반환', isinstance(r['then'], dict) and 'localhost' in (r['then'].get('error') or ''), r['then'])
check('폐기되지 않음', r['overlay'] is False)

print('4) 라노 두뇌 결과')
r = run(inner, then=CORE_CALL)
c = quickjs.Context()
c.eval(STUB)
c.eval(inner)
c.eval("window.__r='pending';window.LLANO_CORE.llano({mode:'auction',expectedBid:180000000,marketValue:320000000}).then(function(d){window.__r=d;});")
for _ in range(20000):
    if not c.execute_pending_job():
        break
r2 = json.loads(c.eval("JSON.stringify(window.__r)"))
check('라노 호출 결과 수신', isinstance(r2, dict) and r2.get('core') == 'llano', r2)

print('\n결과: %d개 통과 · %d개 실패' % (PASS[0], len(FAILS)))
print('실패:', FAILS if FAILS else '없음')
sys.exit(0 if not FAILS else 1)
