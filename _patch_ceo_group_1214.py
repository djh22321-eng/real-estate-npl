#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""🏛️ 2026-12-14 — CEO 관제실(ceo/index.html)에
   ① 라노 그룹 공식 포털(/group/) 바로가기(홈 카드·하단 독·우리 사이트)
   ② 사옥 소개 카드(사옥 사진 배경)
   ③ 「💚 피클(자연) 대화」 원터치 — 안내 시트 없이 바로 자연 대화(라노 비서실)가 열리게
   를 넣습니다. 여러 번 실행해도 안전하도록 표식(ponytail marker)을 확인합니다."""
import sys

P = 'index.html'
s = open(P, encoding='utf-8').read()
MARK = 'data-hq1214="1"'
changed = []

# ─────────────────────────────────────────────────────────────
# ①  홈 카드 (자료함 카드 바로 위) — 사옥 사진을 배경으로 깔아 한눈에 보이게
# ─────────────────────────────────────────────────────────────
HOME_ANCHOR = """    <button class="vhome" type="button" data-act="tab" data-tab="vault">
      <span class="ic">📁</span>"""
HOME_CARD = """    <!-- 2026-12-14 🏛️ 라노 그룹 공식 포털(/group/) — 사옥 소개 카드 -->
    <a class="vhome hqportal" href="https://llano.co.kr/group/" target="_blank" rel="noopener" data-hq1214="1"
       style="position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;padding:14px 18px;border-radius:18px;
              background:linear-gradient(100deg,rgba(6,28,20,.97) 0%,rgba(6,28,20,.86) 46%,rgba(6,28,20,.42) 100%) , url('/group/assets/hq-golden-720.webp') right center/58% auto no-repeat;
              border:1.5px solid rgba(214,183,91,.55);box-shadow:0 14px 30px -18px rgba(0,0,0,.85);margin-bottom:12px;
              text-decoration:none" aria-label="라노 그룹 본사 공식 포털 열기 — 사옥 3D 투어·층별 안내·27개국 네트워크">
      <span class="ic" style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:23px">🏛️</span>
      <span class="tx" style="flex:1;display:flex;flex-direction:column;gap:3px">
        <b style="font-size:15px;color:#FFF;letter-spacing:-.02em;display:flex;align-items:center;gap:6px">라노 그룹 본사 공식 포털
          <span style="font-size:10.5px;font-weight:900;padding:2px 7px;border-radius:99px;background:#D8B75B;color:#1a1405">/group/</span></b>
        <i style="font-style:normal;font-size:12px;color:#E9DDB8">사옥 3D 입체 투어 · 층별 안내 · 세이지 데이터센터 · 27개국 네트워크</i></span>
      <span class="go" style="background:linear-gradient(135deg,#EBD189,#C9A24E);color:#1a1405;font-weight:900;padding:8px 15px;border-radius:99px;font-size:12.5px;white-space:nowrap">공식 홍보 페이지 ↗</span>
    </a>
"""
if MARK not in s or 'class="vhome hqportal"' not in s:
    if HOME_ANCHOR not in s:
        sys.exit('중단: 홈 자료함 카드 앵커를 찾지 못했습니다')
    s = s.replace(HOME_ANCHOR, HOME_CARD + HOME_ANCHOR, 1)
    changed.append('홈 카드')

# ─────────────────────────────────────────────────────────────
# ②  하단 독 — 🏛️ 그룹 본사
# ─────────────────────────────────────────────────────────────
DOCK_ANCHOR = """    <a class="dock-it" href="https://dalkyeol.pages.dev/" target="_blank" rel="noopener" title="달결사주 — 24시간 AI 사주 상담">"""
DOCK_ITEM = """    <a class="dock-it" href="https://llano.co.kr/group/" target="_blank" rel="noopener" data-hq1214="1" title="라노 그룹 본사 공식 포털 — 사옥 3D 투어·층별 안내·27개국 네트워크"><span class="ic">🏛️</span><b>그룹 본사</b></a>
"""
if '🏛️</span><b>그룹 본사</b>' not in s:
    if DOCK_ANCHOR not in s:
        sys.exit('중단: 독 앵커를 찾지 못했습니다')
    s = s.replace(DOCK_ANCHOR, DOCK_ITEM + DOCK_ANCHOR, 1)
    changed.append('하단 독')

# ─────────────────────────────────────────────────────────────
# ③  '우리 사이트' 맨 앞 카드
# ─────────────────────────────────────────────────────────────
LINK_ANCHOR = """    <div class="links" style="margin-top:0">
      <a class="card lk" href="https://llano.co.kr" target="_blank" rel="noopener">"""
LINK_CARD = """    <div class="links" style="margin-top:0">
      <a class="card lk" href="https://llano.co.kr/group/" target="_blank" rel="noopener" data-hq1214="1">
        <span class="ic">🏛️</span><span class="tx"><b>라노 그룹 본사</b><span>llano.co.kr/group · 사옥 3D 투어·층별 안내·27개국</span></span><span class="ar">↗</span>
      </a>
      <a class="card lk" href="https://llano.co.kr" target="_blank" rel="noopener">"""
if 'llano.co.kr/group · 사옥 3D 투어' not in s:
    if LINK_ANCHOR not in s:
        sys.exit('중단: 우리 사이트 앵커를 찾지 못했습니다')
    s = s.replace(LINK_ANCHOR, LINK_CARD, 1)
    changed.append('우리 사이트')

# ─────────────────────────────────────────────────────────────
# ④  💚 피클(자연) 대화 — 원터치 (안내 시트 없이 바로 자연 대화)
# ─────────────────────────────────────────────────────────────
OLD = """  ['btnPickleTalk','btnPickleTalkBanner'].forEach(function(id){
    var b = document.getElementById(id);
    if (b) b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); open(); }, true);
  });"""
NEW = """  /* 2026-12-14 대표님 지시 — "복잡하면 힘드니까 알아서 누르면 연결되도록" :
     안내 시트를 거치지 않고, 누르는 즉시 관제실 '자연' 대화(라노 비서실)가 열립니다.
     자연 대화가 없으면 실시간 음성 비서, 그것도 없으면 예전 안내 시트로 내려갑니다. */
  function oneTouch(){
    try {
      if (window.LLANO_PICKLE && window.LLANO_PICKLE.open) { window.LLANO_PICKLE.open(); return true; }
    } catch (e) {}
    try {
      if (window.__ceoOpenVoice) { window.__ceoOpenVoice(); return true; }
    } catch (e) {}
    return false;
  }
  ['btnPickleTalk','btnPickleTalkBanner'].forEach(function(id){
    var b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      if (!oneTouch()) open();      /* 둘 다 없을 때만 안내 시트 */
    }, true);
  });"""
if OLD in s:
    s = s.replace(OLD, NEW, 1)
    changed.append('피클 원터치')
elif 'function oneTouch()' not in s:
    sys.exit('중단: 피클 버튼 배선 앵커를 찾지 못했습니다')

# ④-b  버튼 설명문도 "바로 열림"으로 (안내 문구가 어긋나지 않게)
s = s.replace('title="💚 피클(자연) — 폰의 Pickle 앱 채팅 탭에서 바로 대화"',
              'title="💚 피클(자연) — 누르면 바로 자연과 대화가 열립니다"')
s = s.replace('aria-label="피클 자연과 대화"',
              'aria-label="피클 자연과 대화 — 누르면 바로 열립니다"')

# ─────────────────────────────────────────────────────────────
# ⑤  자연 대화 창(라노 비서실) 헤더에 🎙 말로 하기 버튼 — 음성 비서로 즉시 전환
# ─────────────────────────────────────────────────────────────
MIC_SCRIPT = """
<script>
/* 2026-12-14 — 「💚 피클(자연) 대화」가 여는 창(라노 비서실)에서 한 번 더 누르면
   실시간 음성 비서로 바로 이어지도록 헤더에 🎙 버튼을 답니다. (원터치 → 대화 → 말로) */
(function(){
  var done = false;
  function attach(){
    if (done) return;
    var hd = document.querySelector('#lpkRoot .lpk-hd');
    if (!hd || !document.getElementById('lpkMic')) return;
    done = true;
  }
  function inject(){
    var root = document.getElementById('lpkRoot');
    var hd = root && root.querySelector('.lpk-hd');
    if (!hd || document.getElementById('lpkMic')) return;
    var b = document.createElement('button');
    b.className = 'lpk-hb';
    b.id = 'lpkMic';
    b.type = 'button';
    b.title = '🎙 말로 하기 — 실시간 음성 비서로 이어집니다';
    b.setAttribute('aria-label', '말로 하기 — 실시간 음성 비서');
    b.textContent = '🎙';
    b.addEventListener('click', function(){
      try { if (window.LLANO_PICKLE && window.LLANO_PICKLE.close) window.LLANO_PICKLE.close(); } catch (e) {}
      setTimeout(function(){
        try { if (window.__ceoOpenVoice) window.__ceoOpenVoice(); } catch (e) {}
      }, 120);
    });
    var close = document.getElementById('lpkClose');
    if (close && close.parentNode === hd) hd.insertBefore(b, close);
    else hd.appendChild(b);
  }
  setInterval(inject, 700);
  setTimeout(inject, 1200);
})();
</script>
"""
if "getElementById('lpkMic')" not in s:
    tail = '</body>\n</html>'
    if tail not in s:
        sys.exit('중단: 문서 꼬리를 찾지 못했습니다')
    s = s.replace(tail, MIC_SCRIPT + tail, 1)
    changed.append('🎙 말로 버튼')

open(P, 'w', encoding='utf-8').write(s)
print('ceo/index.html 반영:', ', '.join(changed) if changed else '변경 없음(이미 반영)')
print('  크기', len(s), '· hq1214 표식', s.count(MARK))
