#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""관제실 「🔐 암호키 사령실」이 만들어 주는 설치 스니펫 — 실제 동작 검증 (quickjs)

    python3 _qa_license_snippet.py

· 관제실 화면 코드(ceo/index.html)의 LIC.buildSnippet() 을 그대로 불러 스니펫을 만들고,
  그 스니펫을 가짜 브라우저(문서·localStorage·fetch)에서 실제로 돌려 봅니다.

확인
  1) 정상 도메인 · 서버 ok → 잠금 화면 없음 · 배지 표시 · 인증 호출 1회
  2) 비인가 도메인 · 서버 self_destruct → 잠금 화면(영구) · llano/lic 로컬 저장소만 소거 · 폐기 표식
  3) 코드 변조(서명 불일치) → tamperDetected:true 로 호출 + 영구 폐기 화면
  4) 원격 잠금(서버 lock) → 잠금 화면(일시) · 저장소는 그대로
  5) localhost/file 미리보기 → 인증 호출 없음(자폭 방지)
"""
import json
import os
import re
import sys

import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
HTML = os.path.join(HERE, 'index.html')
FAILS = []
PASS = [0]


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)))
    if cond:
        PASS[0] += 1
    else:
        FAILS.append(name)


# ── 1) 관제실 코드에서 LIC 모듈만 떼어 스니펫 생성기로 쓴다 ──
src = open(HTML, encoding='utf-8').read()
start = src.index('  var LIC = (function(){')
end = src.index('  })();', start) + len('  })();')
lic_src = src[start:end]

ctx = quickjs.Context()
ctx.eval(lic_src.replace('  var LIC', 'var LIC', 1).rstrip())
SNIP = ctx.eval("LIC.snippet({key:'LLANO-ABCD-EFGH-JKLM',client:'행복공인중개사',domains:['happy-realty.co.kr'],theme:'llano',expiresAt:'2027-12-31',concept:'부동산 중개·경매'})")
print('스니펫 길이:', len(SNIP), '자')
check('스니펫에 발급번호·도메인·만기 표기', all(x in SNIP for x in ('LLANO-ABCD-EFGH-JKLM', 'happy-realty.co.kr', '2027-12-31')))
check('스니펫에 본사 검증 주소', 'llano-api.djh22321.workers.dev/license/verify' in SNIP)
check('스니펫이 단일 <script> 블록', SNIP.count('<script>') == 1 and SNIP.count('</script>') == 1)
check('스니펫에 자폭·소거 코드 포함', 'wipe()' in SNIP and 'tamperDetected' in SNIP and 'llano.lic.burned' in SNIP)

inner = SNIP.split('<script>', 1)[1].rsplit('</script>', 1)[0]

STUB = r"""
/* ── 가짜 브라우저 ── */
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
globalThis.__MODE = 'ok';   /* ok | domain | lock | tamper */
globalThis.fetch = function(url, opt){
  var body = {};
  try { body = JSON.parse(opt.body); } catch (e) {}
  __CALLS.push({ url: url, body: body });
  var mode = __MODE;
  var res;
  if (body.tamperDetected || mode === 'tamper') res = { ok: false, action: 'self_destruct', reason: 'tamper', message: '프로그램 변조가 감지되어 암호키를 영구 폐기했습니다.' };
  else if (mode === 'ok') res = { ok: true, action: 'run', message: '정상 인증되었습니다.' };
  else if (mode === 'lock') res = { ok: false, action: 'lock', reason: 'remote_lock', message: '본사 사령실에서 원격 잠금된 상태입니다.' };
  else res = { ok: false, action: 'self_destruct', reason: 'domain', message: '허용되지 않은 도메인에서 열렸습니다.' };
  return Promise.resolve({ json: function(){ return Promise.resolve(res); } });
};
"""


def run(code, host='happy-realty.co.kr', mode='ok', storage=None):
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
                 " ls: (function(){ var o={}; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); o[k]=localStorage.getItem(k); } return o; })(),"
                 " badges: document.body.children.filter(function(x){return x.className==='llano-lock-badge';}).length})")
    return json.loads(out)


print('1) 정상 도메인 · 인증 성공')
r = run(inner)
check('검증 호출 1회', len(r['calls']) == 1, r['calls'])
check('호출 본문에 키·도메인', r['calls'] and r['calls'][0]['body'].get('key') == 'LLANO-ABCD-EFGH-JKLM' and r['calls'][0]['body'].get('domain') == 'happy-realty.co.kr', r['calls'])
check('잠금 화면 없음', r['overlay'] is False)
check('보호 배지 표시', r['badges'] == 1, r['badges'])
check('인증 시각 저장(llano.lic.ok)', 'llano.lic.ok' in r['ls'], list(r['ls'].keys()))

print('2) 비인가 도메인 → 자폭')
r = run(inner, host='copycat-site.com', mode='domain', storage={'llano.cart': 'x', 'lic:token': 'y', 'theme': 'dark'})
check('잠금 화면(영구) 표시', r['overlay'] is True)
check('영구 폐기 문구', '영구 폐기' in r['html'], r['html'][:120])
check('llano·lic 로컬 저장소 소거', 'llano.cart' not in r['ls'] and 'lic:token' not in r['ls'], list(r['ls'].keys()))
check('고객사 자체 데이터(theme)는 보존', r['ls'].get('theme') == 'dark', r['ls'])
check('폐기 표식 저장(llano.lic.burned)', r['ls'].get('llano.lic.burned') == 'LLANO-ABCD-EFGH-JKLM', r['ls'])
check('폐기된 키로 서버 통보', r['calls'] and r['calls'][0]['body'].get('domain') == 'copycat-site.com', r['calls'])

print('3) 코드 변조 → tamper 통보 + 폐기')
tampered = inner.replace('"LLANO-ABCD-EFGH-JKLM"', '"LLANO-ABCD-EFGH-JKXX"', 1)
r = run(tampered)
check('tamperDetected:true 로 통보', bool(r['calls']) and r['calls'][0]['body'].get('tamperDetected') is True, r['calls'])
check('폐기 화면 표시', r['overlay'] is True and '영구 폐기' in r['html'], r['html'][:100])

print('4) 원격 잠금 → 잠금 화면(일시)')
r = run(inner, mode='lock', storage={'llano.memo': 'keep'})
check('잠금 화면 표시', r['overlay'] is True)
check('일시 잠금 문구(영구 아님)', '사용이 중지' in r['html'] or '중지' in r['html'], r['html'][:120])
check('저장소 그대로', r['ls'].get('llano.memo') == 'keep', r['ls'])

print('5) localhost 미리보기 → 인증하지 않음')
r = run(inner, host='localhost')
check('검증 호출 0회(자폭 방지)', len(r['calls']) == 0, r['calls'])
check('배지는 표시', r['badges'] == 1, r['badges'])
check('잠금 화면 없음', r['overlay'] is False)

print('\n결과: %d개 통과 · %d개 실패' % (PASS[0], len(FAILS)))
print('실패:', FAILS if FAILS else '없음')
sys.exit(0 if not FAILS else 1)
