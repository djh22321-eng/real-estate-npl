#!/usr/bin/env python3
"""관제실(ceo/) — 🌐 LLANO One 탭 안에 🎧 AI CS 접수함 카드 추가 (2026-12-15)
   · GET  /ceo/ai-cs (X-Admin-Pin · X-Admin-Token) → 미처리 접수·완료 처리
   두 번 돌려도 안전(이미 있으면 skip).
"""
import io, os, sys

D = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(D, 'index.html')
s = io.open(P, encoding='utf-8').read()
done = []

# 1) 카드 — 가입·대화방 현황 다음, 공공데이터 섹션 앞
anchor = '''    <div class="sechd"><h2>공공데이터 · 실시간 연동</h2><span class="sub">말로 물으면 서버가 직접 조회</span></div>'''
card = '''    <div class="sechd"><h2>🎧 AI CS 접수함</h2><span class="sub">LLANO One 전담 AI가 넘긴 문의 · llano-api /ceo/ai-cs</span></div>
    <div class="one-card">
      <div class="one-hd"><b>🎧 AI CS 접수함 <i>사람 확인 필요</i></b><span id="oneCsSub">—</span></div>
      <div class="one-tbl" id="oneCsList"><div class="one-empty">불러오는 중…</div></div>
      <div class="one-foot" style="margin:8px 12px 12px">
        <span>AI가 바로 해결한 문의는 접수되지 않습니다 · 접수번호·언어·증상이 그대로 보입니다</span>
        <span id="oneCsDay">—</span>
      </div>
    </div>

'''
if 'id="oneCsList"' in s:
    print('· 카드: 이미 있음')
else:
    if anchor not in s:
        sys.exit('! 공공데이터 섹션 앵커 없음')
    s = s.replace(anchor, card + anchor, 1)
    done.append('AI CS 카드')

# 2) 스크립트 — LLANO One 통제실 스크립트 뒤에
anc2 = '''  /* PIN 으로 들어온 뒤 #one 으로 바로 열었을 때 */
  setTimeout(function(){
    if ((location.hash || '') === '#one' && who()) onShow();
  }, 2500);
})();
</script>'''
js = anc2 + '''

<script>
/* ══════════════════════════════════════════════════════════════════════════
   🎧 AI CS 접수함 (2026-12-15) — LLANO One 전담 AI 고객센터가 넘긴 문의
   · GET  /ceo/ai-cs          (X-Admin-Pin 또는 세션 토큰)
   · POST /ceo/ai-cs/resolve  { id, note }  → 완료 처리
   · PIN 은 관제실 세션(window.__CEO_SESSION)에서만 읽습니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var API = 'https://llano-api.djh22321.workers.dev';
  var timer = null, busy = false, rows = [];
  function $(s){ return document.querySelector(s); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
  function who(){
    try {
      var s = window.__CEO_SESSION;
      if (!s || !s.authed || !s.authed()) return null;
      return { pin: s.pin ? s.pin() : '', tok: s.tok ? s.tok() : '' };
    } catch (e) { return null; }
  }
  function hm(ts){
    if (!ts) return '—';
    try { var d = new Date(Number(ts)); var p = function(x){ return (x<10?'0':'')+x; };
      return (d.getMonth()+1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    } catch (e) { return '—'; }
  }
  var CAT = { camera:'📹 카메라', interp:'🌐 통역', lang:'🔤 언어', pass:'🎟️ 결제', account:'🔑 계정', archive:'🔒 보존', call:'📞 통화', music:'🎵 음악', install:'📲 설치', bug:'🐞 오류', other:'❓ 기타' };
  function paint(d){
    rows = (d && d.tickets) || [];
    var box = $('#oneCsList');
    if ($('#oneCsSub')) $('#oneCsSub').textContent = '미처리 ' + ((d && d.open) || 0) + '건 · 오늘 ' + ((d && d.today) || 0) + '건';
    if ($('#oneCsDay')) $('#oneCsDay').textContent = '접수 상한 하루 ' + ((d && d.dayCap) || 300) + '건';
    if ($('#b-one')) { /* 다른 배지와 섞지 않습니다 */ }
    if (!box) return;
    if (!rows.length) { box.innerHTML = '<div class="one-empty">지금은 사람 확인이 필요한 접수가 없습니다. 🎉</div>'; return; }
    box.innerHTML = '<div class="one-row h"><b>접수번호 · 시각</b><b>증상</b><b>언어</b><b>처리</b></div>' +
      rows.map(function(t){
        return '<div class="one-row"><b>' + esc(t.id || '') + '<br><span style="font-weight:600;color:#64748B">' + esc(hm(t.at)) + '</span></b>' +
          '<i>' + esc((CAT[t.category] || '❓ 기타') + ' · ' + String(t.message || '').slice(0, 70)) + '</i>' +
          '<em>' + esc(String(t.lang || '').toUpperCase()) + '</em>' +
          '<em><button type="button" class="one-btn" data-csdone="' + esc(t.id) + '">✅ 완료</button></em></div>';
      }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-csdone]'), function(b){
      b.addEventListener('click', function(){ resolve(b.getAttribute('data-csdone')); });
    });
  }
  function fail(msg){
    var box = $('#oneCsList');
    if (box) box.innerHTML = '<div class="one-empty">' + esc(msg) + '</div>';
    if ($('#oneCsSub')) $('#oneCsSub').textContent = 'PIN 인증 후 표시';
  }
  function load(){
    if (busy) return Promise.resolve();
    var w = who();
    if (!w || (!w.pin && !w.tok)) { fail('🔐 PIN으로 들어오면 접수함이 열립니다.'); return Promise.resolve(); }
    busy = true;
    var h = { 'X-Admin-Pin': w.pin || '' };
    if (w.tok) h['X-Admin-Token'] = w.tok;
    return fetch(API + '/ceo/ai-cs?_=' + Date.now(), { headers: h, cache: 'no-store', credentials: 'omit' })
      .then(function(r){ return r.json().catch(function(){ return {}; }); })
      .then(function(d){
        if (!d || d.ok !== true) throw new Error((d && (d.message || d.error)) || '불러오지 못했습니다');
        paint(d);
      })
      .catch(function(e){ fail('접수함을 열지 못했습니다 — ' + (e && e.message ? e.message : '연결 실패')); })
      .then(function(){ busy = false; });
  }
  function resolve(id){
    var w = who();
    if (!w || !id) return;
    var h = { 'Content-Type': 'application/json', 'X-Admin-Pin': w.pin || '' };
    if (w.tok) h['X-Admin-Token'] = w.tok;
    fetch(API + '/ceo/ai-cs/resolve', { method: 'POST', headers: h, credentials: 'omit', body: JSON.stringify({ id: id, by: 'ceo' }) })
      .then(function(r){ return r.json().catch(function(){ return {}; }); })
      .then(function(d){ if (d && d.ok) load(); })
      .catch(function(){ });
  }
  function onShow(){
    load();
    if (timer) clearInterval(timer);
    timer = setInterval(function(){
      var p = document.querySelector('[data-panel="one"]');
      if (p && !p.hidden) load();
    }, 30000);
  }
  window.LLANO_ONE_CS = { load: load, onShow: onShow };
  document.addEventListener('click', function(e){
    var t = e.target && e.target.closest ? e.target.closest('[data-tab="one"]') : null;
    if (t) setTimeout(onShow, 120);
  }, true);
  setTimeout(function(){ if ((location.hash || '') === '#one' && who()) onShow(); }, 2600);
})();
</script>'''
if 'LLANO_ONE_CS' in s:
    print('· 스크립트: 이미 있음')
else:
    if anc2 not in s:
        sys.exit('! LLANO One 스크립트 앵커 없음')
    s = s.replace(anc2, js, 1)
    done.append('AI CS 스크립트')

io.open(P, 'w', encoding='utf-8').write(s)
print('완료:', ', '.join(done) if done else '변경 없음')
