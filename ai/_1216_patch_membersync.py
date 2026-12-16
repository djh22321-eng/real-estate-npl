# -*- coding: utf-8 -*-
"""2026-12-16 라노원(ai/app.js) — 회원 목록도 서버 기준으로 맞추기(shareSyncMembers).
   · 서버 공개 회원 목록에서 사라진 회원(u-…)은 기기 목록에서도 지웁니다(테스트 회원 정리 뒤
     이미 앱을 열었던 기기에 옛 회원이 남지 않게).
   · 80명(서버 상한)에서 잘려 온 목록이면 아무것도 지우지 않습니다.
   · 기기에만 있는 항목(me-… 내 이름표, loc-… 연락처)은 그대로 둡니다.
   · sw.js VERSION 한 단계 올림 · index.html app.js 캐시버스터 올림.
"""
import io, re, sys

BASE = '/workspace/work/llano-repo/ai/'
P_APP = BASE + 'app.js'
s = io.open(P_APP, encoding='utf-8').read()

anchor = """      try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { }
    }
    function shareMsgShape(m) {"""

if s.count(anchor) != 1:
    raise SystemExit('app anchor count=%d' % s.count(anchor))

new = """      /* 2026-12-16 — 회원 목록의 기준도 서버입니다(방 목록 shareSyncRooms 와 같은 원칙).
         · 서버에서 사라진 회원(u-…)은 이 기기 목록에서도 지웁니다 — 테스트 회원 일괄 정리 뒤
           이미 앱을 열었던 기기에 옛 회원이 그대로 남지 않게 합니다.
         · 서버 목록이 80명에서 잘려 왔을 수 있으면 아무것도 지우지 않습니다.
         · 이 기기에만 있는 항목(내 이름표 me-… · 연락처 loc-…)은 그대로 둡니다. */
      shareSyncMembers(list);
      try { localStorage.setItem(MEMBERS_LS, JSON.stringify(snsMembers)); } catch (e) { }
    }
    function shareSyncMembers(list) {
      if (!Array.isArray(list) || !list.length) return;
      if (list.length >= 80) return;   /* 80명 상한에서 잘린 목록은 기준으로 삼지 않음 */
      var ids = {};
      list.forEach(function (m) { if (m && m.id) ids[String(m.id)] = true; });
      var before = snsMembers.length;
      snsMembers = snsMembers.filter(function (m) {
        if (!m) return false;
        var id = String(m.id || '');
        if (id.indexOf('u-') !== 0) return true;
        return !!ids[id];
      });
      if (snsMembers.length !== before) snsMembersSave();
    }
    function shareMsgShape(m) {"""

s = s.replace(anchor, new, 1)
io.open(P_APP, 'w', encoding='utf-8').write(s)
print('app.js shareSyncMembers OK')

P_SW = BASE + 'sw.js'
sw = io.open(P_SW, encoding='utf-8').read()
before_ver = "llano-ai-v149-sel2"
after_ver = "llano-ai-v150-msync"
if sw.count("const VERSION = '" + before_ver + "';") != 1:
    raise SystemExit('sw VERSION anchor fail')
sw = sw.replace("const VERSION = '" + before_ver + "';", "const VERSION = '" + after_ver + "';", 1)
if sw.count("'/ai/app.js?v=20261216multi2'") != 1:
    raise SystemExit('sw CORE app anchor fail')
sw = sw.replace("'/ai/app.js?v=20261216multi2'", "'/ai/app.js?v=20261216msync1'", 1)
sw = sw.replace("2026-12-16 (v149-sel2)", "2026-12-16 (v150-msync)", 1)
io.open(P_SW, 'w', encoding='utf-8').write(sw)
print('sw.js VERSION ->', after_ver)

P_HTML = BASE + 'index.html'
h = io.open(P_HTML, encoding='utf-8').read()
if h.count('/ai/app.js?v=20261216multi2') != 1:
    raise SystemExit('index app anchor fail')
h = h.replace('/ai/app.js?v=20261216multi2', '/ai/app.js?v=20261216msync1', 1)
io.open(P_HTML, 'w', encoding='utf-8').write(h)
print('index.html app.js -> 20261216msync1')
