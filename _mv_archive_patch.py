# -*- coding: utf-8 -*-
"""🎬 관제실 자료함 — 미디어 · 비주얼 아카이브 주입 (2026-12-14)
   ceo/index.html 한 파일만 고칩니다. (CSS + 자료함 상단 버튼 + 전용 오버레이 + JS)"""
import io, os, re, sys, json

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, 'ceo', 'index.html')
V = os.path.join(ROOT, 'ceo', 'assets', 'video')
M = os.path.join(ROOT, 'ceo', 'assets', 'media')

html = io.open(P, encoding='utf-8').read()

def kb(path):
    n = os.path.getsize(path)
    return (str(round(n / 1048576.0, 1)) + 'MB') if n >= 1048576 else (str(max(1, int(round(n / 1024.0)))) + 'KB')

# ── 영상 7편 ────────────────────────────────────────────────────────────────
videos = [
    dict(id='mv-vision', g='vision',
         t='라노 그룹 글로벌 비전 연설 — 임동호 대표',
         d='전 세계 젊은이들에게 보내는 비전 선언. 유튜브 공개본과 같은 내용의 720p 웹본입니다.',
         f='llano_vision_speech_20261213', dur='1분 14초', res='1920×1080 → 720p',
         links=[('▶ 유튜브에서 보기', 'https://youtu.be/Fxdzzarw3AQ')]),
    dict(id='mv-hq3d', g='hq',
         t='라노타워 3D 사옥 입체 투어',
         d='지상 40층 본사 외관과 층별 공간을 3D로 한 바퀴. 헬기장·로비·데이터센터·부서 플로어가 이어집니다.',
         f='llano_hq_3d_tour_20261214', dur='29초', res='1280×720',
         links=[('🏛️ 그룹 본사 포털', 'https://llano.co.kr/group/')]),
    dict(id='mv-sys-ai', g='sys',
         t='라노 AI — 전체 기능·보안·사용법 총정리 (2분 15초)',
         d='왜 만들었고, 무엇을 붙였고, 어떻게 잠갔고, 이렇게 누르면 됩니다.',
         f='llano_ai_guide_20261213', dur='2분 15초', res='1920×1080',
         links=[('💬 라노 AI 앱 열기', 'https://llano.co.kr/ai/')]),
    dict(id='mv-sys-saju', g='sys',
         t='명운사주 시스템 — 구축·습득자료·구동방식 (2분 48초)',
         d='강의 216편·지식카드 198장·고전 5서를 어떻게 넣었고, 10인 AI 상담사가 어떻게 돌아가는지.',
         f='myeongunsaju_guide_20261214', dur='2분 48초', res='1920×1080',
         links=[('🔮 명운사주 열기', 'https://myeongunsaju.com')]),
    dict(id='mv-sys-re', g='sys',
         t='라노 부동산 시스템 — 구축·데이터·구동방식 (2분 9초)',
         d='주소 한 줄 권리분석 리포트, 공공데이터 10종, 09:30·18:30 자동 물건 탐색까지.',
         f='llano_re_guide_20261214', dur='2분 9초', res='1920×1080',
         links=[('🏠 라노 부동산 열기', 'https://llano.co.kr')]),
    dict(id='mv-sys-market', g='sys',
         t='라노마켓 — 구축·운영·향후방안 (1분 55초)',
         d='하루 만에 문을 연 과정, 위탁배송 60종·24시간 AI CS, 결제와 상품 확장 순서.',
         f='llanomarket_guide_20261214', dur='1분 55초', res='1920×1080',
         links=[('🛒 라노마켓 열기', 'https://llanomarket.com')]),
    dict(id='mv-sys-invest', g='sys',
         t='라노 애널리스트 — 금융투자 시스템 (1분 56초)',
         d='755개 원화 마켓 전수 스캔, 10분 주기 속보, 180일 백테스트 4줄 진단, 매매 타이밍 시뮬레이터.',
         f='invest_analyst_guide_20261214', dur='1분 56초', res='1920×1080',
         links=[('📈 투자 전망실 열기', 'https://llano.co.kr/ceo/#invest')]),
]

# ── 이미지 24장 ─────────────────────────────────────────────────────────────
imgs = [
    ('vision', '대표(회장) 공식 포트레이트', '라노 그룹 임동호 대표 공식 포트레이트. 사옥 포털·발표 자료에 쓰는 기본 컷입니다.', '', 'chairman_portrait', 900, 1125),
    ('hq', '골든아워 외관', '에메랄드 커튼월과 샴페인 골드 수직 핀, 왕관 형태의 곡선 루프. 정면 크라운에 LLANO GROUP 사인.', '외관', 'hq_golden', 1536, 1024),
    ('hq', '블루아워 외관', '해 질 무렵의 본사. 트윈 타워와 계단식 스카이 가든이 함께 보입니다.', '외관', 'hq_twilight', 1559, 1009),
    ('hq', '상공 항공 조감', '상공에서 본 본사. 옥상 헬리패드와 스카이 가든, 강과 도시가 한눈에 들어옵니다.', '조감', 'hq_aerial', 1536, 1024),
    ('hq', '옥상 헬기장 · 피지컬 AI 영접', '전용 헬기가 착륙하면 피지컬 AI 로봇이 계단 앞에서 맞이합니다. 뒤로 CEO 관제실 스카이 라운지가 이어집니다.', 'ROOF', 'hq_helipad', 1536, 1024),
    ('hq', '1F 그랜드 로비', '대형 아트리움, 에메랄드 대리석과 샴페인 골드, 홀로그램 안내 데스크, LLANO GROUP 월 사인.', '1F', 'hq_lobby', 1536, 1024),
    ('hq', 'AI 근무 플로어 (야간)', '밤에도 꺼지지 않는 AI 부서. 데이터월과 서울 야경이 마주 보는 공간.', 'AI', 'hq_ai_floor', 1536, 1024),
    ('floor', 'B1 AI 데이터센터', '서버홀과 LLANO 랙, 네트워크 운영센터. 이중 보안 게이트 안쪽에서 두뇌가 돌아갑니다.', 'B1', 'hq_datacenter', 1536, 1024),
    ('floor', '10F 라노마켓 글로벌 커머스', '쇼룸과 데이터월. 상품은 실제로 진열되고, 물류망은 화면에서 움직입니다.', '10F', 'hq_market', 1536, 1024),
    ('floor', '15F AI 메디컬 · 복지', 'AI 정밀 검진 스캐너와 로봇 수술실, 시니어·청년 돌봄 라운지.', '15F', 'hq_medical', 1535, 1025),
    ('floor', '20F 명운사주 · 달결 AI 센터', '한옥 처마와 별자리 천장, 유리 원통의 천문 데이터. 상담 포드가 원형으로 배치됩니다.', '20F', 'hq_saju', 1536, 1024),
    ('floor', '30F 부동산 · 경매 빅데이터부', '도시 모형 테이블과 실시간 경매 현황판, 피지컬 AI 로봇.', '30F', 'hq_realestate', 1536, 1024),
    ('floor', '40F 글로벌 투자 · 애널리스트부', '전 세계 시장 데이터월과 오더북, 로봇 애널리스트의 트레이딩 플로어.', '40F', 'hq_invest', 1536, 1024),
    ('plan', '한국어 수직 단면 설계도 (B3 ~ 최상층)', '층별 용도와 높이를 한국어로 표기한 단면 설계도. ROOF +210m, 40F +186m, 30F +141m, 20F +96m, 15F +71m, 10F +46m, 1F ±0m, B1 −6.5m, B2 −13.5m, B3 주차장.', '단면', 'hq_blueprint_kr', 1024, 1536),
    ('plan', '한국어 대표층 평면도', '중앙 코어(엘리베이터 3기·계단 A·B), AI 데이터 서버실, 아트리움 보이드 2개, 7개 부서 존, 대표이사 임원실과 프라이빗 라운지.', '평면', 'hq_floorplan_kr', 1254, 1254),
    ('branch', '🇺🇸 미국 뉴욕 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO NEW YORK. 맨해튼 스카이라인과 엠파이어 스테이트 빌딩을 뒤로, 전용 헬기에서 내린 회장을 피지컬 AI가 맞이합니다.', '북미', 'branch_ny', 900, 1125),
    ('branch', '🇯🇵 일본 도쿄 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO TOKYO. 도쿄타워가 보이는 옥상 헬기장에 착륙한 회장을 피지컬 AI가 정중히 맞이합니다.', '아시아', 'branch_tokyo', 900, 1350),
    ('branch', '🇬🇧 영국 런던 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO LONDON. 템스 강과 도심 스카이라인을 배경으로 한 옥상 헬기장에서의 영접 장면.', '유럽', 'branch_london', 900, 1350),
    ('branch', '🇸🇬 싱가포르 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO SINGAPORE. 마리나베이의 야경을 배경으로 한 동남아 거점 영접 장면.', '동남아', 'branch_singapore', 900, 1125),
    ('branch', '🇦🇪 아랍에미리트 두바이 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO DUBAI. 사막의 스카이라인과 초고층 타워를 배경으로 한 중동 거점 영접 장면.', '중동', 'branch_dubai', 900, 1125),
    ('branch', '🇦🇺 호주 시드니 지사 — 헬기 도착 · 피지컬 AI 영접', 'LLANO SYDNEY. 하버브리지와 오페라하우스가 보이는 오세아니아 거점 영접 장면.', '오세아니아', 'branch_sydney', 900, 600),
    ('assist', '총괄비서 자연 — 1안 (네이비 정장)', '관제실 총괄비서 「자연」 3안 가운데 1안. 네이비 테일러드 재킷과 골드 라인, 데이터월이 보이는 집무실.', '1안', 'jayeon_assistant_1', 1280, 853),
    ('assist', '총괄비서 자연 — 2안 (아이보리 정장)', '3안 가운데 2안. 아이보리 재킷과 따뜻한 조명, 가장 부드러운 표정의 클로즈업.', '2안', 'jayeon_assistant_2', 1024, 1280),
    ('assist', '총괄비서 자연 — 3안 (함교 라운지)', '3안 가운데 3안. 사옥 스카이 라운지와 콘솔을 배경으로 한 전신 컷. 관제실 비서 3D에 쓰인 얼굴입니다.', '3안', 'jayeon_assistant_3', 1280, 853),
]

def q(s):
    return "'" + str(s).replace('\\', '\\\\').replace("'", "\\'") + "'"

vlines = []
for v in videos:
    src = '/ceo/assets/video/%s.mp4' % v['f']
    pos = '/ceo/assets/video/%s_poster.jpg' % v['f']
    size = kb(os.path.join(V, v['f'] + '.mp4'))
    links = ','.join('{l:%s,h:%s}' % (q(a), q(b)) for a, b in v['links'])
    vlines.append(
        "      {id:%s,g:%s,t:%s,d:%s,src:%s,poster:%s,dur:%s,res:%s,size:%s,links:[%s]}" % (
            q(v['id']), q(v['g']), q(v['t']), q(v['d']), q(src), q(pos), q(v['dur']), q(v['res']), q(size), links))

ilines = []
for g, t, c, fl, base, w, h in imgs:
    thumb = '/ceo/assets/media/%s-720.webp' % base
    if g == 'branch':
        thumb = '/ceo/assets/media/%s-560.webp' % base
    full = '/ceo/assets/media/%s-full.webp' % base
    size = kb(os.path.join(M, base + '-full.webp'))
    ilines.append(
        "      {g:%s,t:%s,c:%s,fl:%s,thumb:%s,full:%s,w:%d,h:%d,size:%s,name:%s}" % (
            q(g), q(t), q(c), q(fl), q(thumb), q(full), w, h, q(size), q(base + '.webp')))

VIDEO_JS = ',\n'.join(vlines)
IMG_JS = ',\n'.join(ilines)

CSS = u"""/* ══════════ 🎬 미디어 · 비주얼 아카이브 (2026-12-14 대표님 지시) ══════════
   · 자료함 맨 위 버튼 한 번 → 모든 영상(▶ 바로 재생·⬇ 내려받기) · 모든 이미지(썸네일 격자·라이트박스·⬇) */
.mvstrip{margin:0 0 9px}
button.mvopen{width:100%;display:flex;align-items:center;gap:10px;padding:11px 13px;border-radius:14px;cursor:pointer;
  border:1.5px solid rgba(212,175,55,.5);background:linear-gradient(120deg,rgba(212,175,55,.2),rgba(8,26,46,.78) 62%);
  color:#FFF3C4;text-align:left;font-family:inherit;-webkit-tap-highlight-color:transparent;
  box-shadow:0 12px 26px -22px rgba(212,175,55,.8)}
button.mvopen:active{transform:scale(.995)}
button.mvopen .ic{font-size:21px;line-height:1}
button.mvopen .tx{min-width:0}
button.mvopen b{display:block;font-size:13.5px;font-weight:900;color:#FFEFAF;letter-spacing:-.01em}
button.mvopen i{display:block;font-style:normal;font-size:10.8px;color:#C9D8E4;margin-top:2px;line-height:1.4}
button.mvopen .n{margin-left:auto;flex:none;font-size:10.5px;font-weight:900;color:#3A2A06;background:#F5D76E;
  border-radius:999px;padding:3px 9px;white-space:nowrap}
.mvarc{position:fixed;inset:0;z-index:145;display:flex;flex-direction:column;
  background:linear-gradient(180deg,#04101C,#071F35 42%,#04101C);color:#E8F1F8}
.mvarc[hidden]{display:none}
.mvhd{display:flex;align-items:center;gap:8px;padding:calc(9px + env(safe-area-inset-top)) 12px 8px;
  border-bottom:1px solid rgba(255,255,255,.1);background:rgba(4,16,28,.9);backdrop-filter:blur(8px)}
.mvhd b{font-size:14px;font-weight:900;color:#FFEFAF;letter-spacing:-.01em}
.mvhd .n{font-size:10.5px;color:#9FB4C6;margin-left:2px}
.mvhd .btns{margin-left:auto;display:flex;gap:6px;flex:none}
.mvtabs{display:flex;gap:6px;padding:9px 12px 2px;overflow-x:auto;scrollbar-width:none}
.mvtabs::-webkit-scrollbar{display:none}
.mvtab{flex:none;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#CFE0EC;
  border-radius:999px;padding:7px 13px;font-size:12px;font-weight:900;cursor:pointer;font-family:inherit;-webkit-tap-highlight-color:transparent}
.mvtab.on{background:#F5D76E;border-color:#F5D76E;color:#3A2A06}
.mvtab .c{font-size:10px;opacity:.8;margin-left:3px}
.mvgroups{display:flex;gap:6px;padding:7px 12px 9px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid rgba(255,255,255,.08)}
.mvgroups::-webkit-scrollbar{display:none}
.mvgrp{flex:none;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#C3D6E6;
  border-radius:10px;padding:6px 10px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.mvgrp.on{background:rgba(52,211,153,.16);border-color:rgba(52,211,153,.5);color:#9CF3CE}
.mvbody{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  padding:12px 12px calc(26px + env(safe-area-inset-bottom))}
.mvsec{margin:0 0 20px}
.mvsech{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0 0 9px}
.mvsech .ic{font-size:15px;line-height:1}
.mvsech b{font-size:13px;font-weight:900;color:#F2F7FB;letter-spacing:-.01em}
.mvsech .n{font-size:10.5px;font-weight:900;color:#9CF3CE;background:rgba(52,211,153,.14);
  border:1px solid rgba(52,211,153,.3);border-radius:999px;padding:1px 8px}
.mvvids{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
@media(min-width:740px){ .mvvids{grid-template-columns:repeat(2,minmax(0,1fr))} }
.mvvid{border:1px solid rgba(255,255,255,.12);border-radius:14px;background:rgba(255,255,255,.035);padding:9px}
.mvvid .ph{position:relative;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#020A12;cursor:pointer}
.mvvid .ph img{width:100%;height:100%;object-fit:cover;display:block}
.mvvid .ph .pl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(180deg,rgba(0,0,0,.02),rgba(0,0,0,.42))}
.mvvid .ph .pl span{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:rgba(245,215,110,.94);color:#231803;font-size:19px;font-weight:900;padding-left:3px;
  box-shadow:0 8px 22px -8px rgba(0,0,0,.7)}
.mvvid .ph video{width:100%;height:100%;display:block;background:#000}
.mvvid h4{margin:9px 2px 3px;font-size:13px;font-weight:900;color:#F2F7FB;line-height:1.35;letter-spacing:-.01em}
.mvvid p{margin:0 2px;font-size:11px;color:#9FB4C6;line-height:1.55}
.mvvid .meta{display:flex;gap:5px;flex-wrap:wrap;margin:7px 2px 0}
.mvvid .meta span{font-size:10px;color:#CBDCEA;background:rgba(255,255,255,.07);
  border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:2px 7px}
.mvvid .acts{display:flex;gap:6px;flex-wrap:wrap;margin:9px 2px 1px}
.mvimgs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(min-width:560px){ .mvimgs{grid-template-columns:repeat(3,minmax(0,1fr))} }
@media(min-width:1000px){ .mvimgs{grid-template-columns:repeat(4,minmax(0,1fr))} }
button.mvimg{position:relative;display:block;padding:0;border:1px solid rgba(255,255,255,.1);border-radius:11px;
  overflow:hidden;background:#020A12;cursor:pointer;text-align:left;font-family:inherit;-webkit-tap-highlight-color:transparent}
button.mvimg img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;transition:transform .25s ease}
button.mvimg:active img{transform:scale(1.03)}
button.mvimg .fl{position:absolute;top:6px;left:6px;font-size:9.5px;font-weight:900;color:#2A1D02;
  background:rgba(245,215,110,.94);border-radius:6px;padding:1px 6px}
button.mvimg .cap{position:absolute;left:0;right:0;bottom:0;padding:16px 8px 7px;font-size:10.5px;font-weight:800;
  color:#FFFFFF;line-height:1.35;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.82));
  overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.mvempty{padding:34px 16px;text-align:center;color:#9FB4C6;font-size:12.5px;border:1px dashed rgba(255,255,255,.16);border-radius:14px;line-height:1.7}
.mvlb{position:fixed;inset:0;z-index:150;background:rgba(2,8,14,.97);display:flex;flex-direction:column}
.mvlb[hidden]{display:none}
.mvlbh{display:flex;align-items:center;gap:8px;padding:calc(9px + env(safe-area-inset-top)) 12px 8px;border-bottom:1px solid rgba(255,255,255,.1)}
.mvlbh b{font-size:12.5px;font-weight:900;color:#EAF3FA;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mvlbh .btns{margin-left:auto;display:flex;gap:6px;flex:none}
.mvlbimg{flex:1;display:flex;align-items:center;justify-content:center;padding:10px;min-height:0}
.mvlbimg img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px}
.mvlbc{padding:6px 16px calc(12px + env(safe-area-inset-bottom));text-align:center;color:#CFE0EC;font-size:11.5px;line-height:1.55}
.mvlbc .nm{display:block;color:#FFEFAF;font-weight:900;font-size:12.5px;margin-bottom:3px}
.mvlbnav{display:flex;justify-content:center;gap:8px;padding:0 12px 8px}
@media(max-width:480px){ .mvhd b{font-size:12.5px} .mvhd .n{display:none} .mvtab{padding:6px 11px;font-size:11.5px} }
"""

STRIP = u"""    <div class="mvstrip">
      <button class="mvopen" id="mvOpen" type="button" data-mvopen aria-label="미디어 · 비주얼 아카이브 열기">
        <span class="ic">🎬</span>
        <span class="tx"><b>미디어 · 비주얼 아카이브</b><i>지금까지 만든 이미지·영상 총모음 — 영상은 바로 재생, 이미지는 눌러서 크게 보기·내려받기</i></span>
        <span class="n" id="mvStripN">이미지 24 · 영상 7</span>
      </button>
    </div>
"""

OVERLAY = u"""  <!-- 🎬 미디어 · 비주얼 아카이브 (이미지·영상 총모음 · 2026-12-14) -->
  <div class="mvarc" id="mvArc" hidden>
    <div class="mvhd">
      <b>🎬 미디어 · 비주얼 아카이브</b><span class="n" id="mvArcN"></span>
      <div class="btns">
        <button class="vb" type="button" id="mvArcClose">✕ 닫기</button>
      </div>
    </div>
    <div class="mvtabs" id="mvTabs" role="tablist" aria-label="영상·이미지 보기">
      <button class="mvtab on" type="button" data-mvtab="all" role="tab" aria-selected="true">🗂️ 전체</button>
      <button class="mvtab" type="button" data-mvtab="video" role="tab" aria-selected="false">🎬 영상 <span class="c" id="mvTabV"></span></button>
      <button class="mvtab" type="button" data-mvtab="image" role="tab" aria-selected="false">🖼 이미지 <span class="c" id="mvTabI"></span></button>
    </div>
    <div class="mvgroups" id="mvGroups" role="tablist" aria-label="주제별 보기"></div>
    <div class="mvbody" id="mvBody"></div>
  </div>
  <div class="mvlb" id="mvLb" hidden>
    <div class="mvlbh">
      <b id="mvLbName">이미지</b>
      <div class="btns">
        <a class="vb gold" id="mvLbDown" href="#" download>⬇ 내려받기</a>
        <button class="vb" type="button" id="mvLbClose">✕ 닫기</button>
      </div>
    </div>
    <div class="mvlbimg"><img id="mvLbImg" alt=""></div>
    <div class="mvlbnav">
      <button class="vb" type="button" id="mvLbPrev">◀ 이전</button>
      <button class="vb" type="button" id="mvLbNext">다음 ▶</button>
    </div>
    <div class="mvlbc" id="mvLbCap"></div>
  </div>
"""

JS = u"""  /* ══════════ 🎬 미디어 · 비주얼 아카이브 (2026-12-14 대표님 지시) ══════════
     · 지금까지 만든 모든 핵심 이미지·영상을 자료함에서 한 번에 봅니다.
     · 영상 — /ceo/assets/video/ 정적 파일 · 누르면 <video> 가 그 자리에서 바로 재생 · ⬇ 내려받기.
     · 이미지 — /ceo/assets/media/ (720 WebP 썸네일 + 원본 WebP) · 누르면 라이트박스로 크게 · ⬇ 내려받기.
     · 자료함 맨 위 「🎬 미디어 · 비주얼 아카이브」 버튼과 자료 카드에서 열립니다. */
  var MVG = 'all', MVTAB = 'all', MVSHOWN = [], MVLBI = 0;
  var MVGROUPS = [
    { id:'vision', ic:'🎤', label:'대표 · 비전' },
    { id:'hq',     ic:'🏛️', label:'사옥 외관 · 3D 투어' },
    { id:'floor',  ic:'🏢', label:'층별 실사' },
    { id:'plan',   ic:'📐', label:'한국어 설계도' },
    { id:'branch', ic:'🌍', label:'5대양 6대주 지사' },
    { id:'assist', ic:'🤖', label:'총괄비서 · 자연' },
    { id:'sys',    ic:'🎬', label:'5대 시스템 가이드' }
  ];
  var MV = {
    videos: [
__VIDEOS__
    ],
    images: [
__IMAGES__
    ]
  };
  function mvEsc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]; }); }
  function mvGroup(id){
    var r = null;
    MVGROUPS.forEach(function(g){ if (g.id === id) r = g; });
    return r || { id:id, ic:'🗂️', label:id };
  }
  function mvVidOK(v){ return MVTAB !== 'image' && (MVG === 'all' || v.g === MVG); }
  function mvImgOK(m){ return MVTAB !== 'video' && (MVG === 'all' || m.g === MVG); }
  function mvVideoCard(v){
    var meta = '<span>' + mvEsc(v.dur) + '</span><span>' + mvEsc(v.res) + '</span><span>' + mvEsc(v.size) + '</span>';
    var acts = '<a class="vb gold" href="' + mvEsc(v.src) + '" download="' + mvEsc(v.src.split('/').pop()) + '">⬇ 내려받기</a>';
    (v.links || []).forEach(function(l){
      acts += '<a class="vb" href="' + mvEsc(l.h) + '" target="_blank" rel="noopener">' + mvEsc(l.l) + '</a>';
    });
    return '<article class="mvvid" data-mvvid="' + mvEsc(v.id) + '">' +
      '<div class="ph" data-mvplay="' + mvEsc(v.id) + '" role="button" tabindex="0" aria-label="' + mvEsc(v.t) + ' 바로 재생">' +
        '<img src="' + mvEsc(v.poster) + '" alt="' + mvEsc(v.t) + ' 포스터" loading="lazy">' +
        '<span class="pl"><span>▶</span></span>' +
      '</div>' +
      '<h4>' + mvEsc(v.t) + '</h4><p>' + mvEsc(v.d) + '</p>' +
      '<div class="meta">' + meta + '</div><div class="acts">' + acts + '</div></article>';
  }
  function mvImgCard(m, i){
    return '<button class="mvimg" type="button" data-mvimg="' + i + '" aria-label="' + mvEsc(m.t) + ' 크게 보기">' +
      '<img src="' + mvEsc(m.thumb) + '" alt="' + mvEsc(m.t) + '" loading="lazy">' +
      (m.fl ? '<span class="fl">' + mvEsc(m.fl) + '</span>' : '') +
      '<span class="cap">' + mvEsc(m.t) + '</span></button>';
  }
  function mvPaint(){
    var box = $('#mvBody'), arc = $('#mvArc');
    if (!box || !arc) return;
    var nv = 0, ni = 0;
    MV.videos.forEach(function(v){ if (mvVidOK(v)) nv++; });
    MV.images.forEach(function(m){ if (mvImgOK(m)) ni++; });
    if ($('#mvArcN')) $('#mvArcN').textContent = '영상 ' + nv + '편 · 이미지 ' + ni + '장';
    if ($('#mvTabV')) $('#mvTabV').textContent = nv;
    if ($('#mvTabI')) $('#mvTabI').textContent = ni;
    $$('#mvTabs .mvtab').forEach(function(b){
      var on = b.getAttribute('data-mvtab') === MVTAB;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    /* 주제 칩 — 지금 탭에 실제로 보이는 주제만 */
    var gb = $('#mvGroups');
    if (gb){
      var seen = {}, order = ['all'];
      MV.videos.forEach(function(v){ if (mvVidOK(v) && !seen[v.g]){ seen[v.g] = 1; order.push(v.g); } });
      MV.images.forEach(function(m){ if (mvImgOK(m) && !seen[m.g]){ seen[m.g] = 1; order.push(m.g); } });
      if (order.indexOf(MVG) < 0) MVG = 'all';
      gb.innerHTML = order.map(function(id){
        if (id === 'all') return '<button class="mvgrp' + (MVG === 'all' ? ' on' : '') + '" type="button" data-mvgrp="all">🗂️ 전체</button>';
        var g = mvGroup(id);
        return '<button class="mvgrp' + (MVG === id ? ' on' : '') + '" type="button" data-mvgrp="' + id + '">' + g.ic + ' ' + mvEsc(g.label) + '</button>';
      }).join('');
    }
    /* 본문 — 주제별 묶음 안에서 영상 먼저, 이미지 다음 */
    MVSHOWN = [];
    var idx = {}, h = [];
    MV.images.forEach(function(m, i){ idx[i] = MVSHOWN.length; if (mvImgOK(m)) MVSHOWN.push(i); });
    MVGROUPS.forEach(function(g){
      if (MVG !== 'all' && MVG !== g.id) return;
      var vs = MV.videos.filter(function(v){ return v.g === g.id && mvVidOK(v); });
      var ms = MV.images.filter(function(m){ return m.g === g.id && mvImgOK(m); });
      if (!vs.length && !ms.length) return;
      var cnt = (vs.length ? '영상 ' + vs.length : '') + (vs.length && ms.length ? ' · ' : '') + (ms.length ? '이미지 ' + ms.length : '');
      h.push('<section class="mvsec"><div class="mvsech"><span class="ic">' + g.ic + '</span><b>' + mvEsc(g.label) + '</b>' +
        '<span class="n">' + cnt + '</span></div>');
      if (vs.length) h.push('<div class="mvvids">' + vs.map(mvVideoCard).join('') + '</div>');
      if (ms.length){
        h.push('<div class="mvimgs" style="margin-top:' + (vs.length ? '10px' : '0') + '">' +
          ms.map(function(m){ return mvImgCard(m, idx[MV.images.indexOf(m)]); }).join('') + '</div>');
      }
      h.push('</section>');
    });
    box.innerHTML = h.length ? h.join('') : '<div class="mvempty">이 주제에 담긴 자료가 없습니다.<br>[🗂️ 전체]를 눌러 주세요.</div>';
    box.scrollTop = 0;
  }
  function mvOpen(){
    var arc = $('#mvArc');
    if (!arc) return;
    arc.hidden = false;
    document.body.style.overflow = 'hidden';
    mvPaint();
    if (navigator.onLine === false) toast('오프라인입니다 · 연결되면 영상·이미지가 바로 뜹니다', true);
  }
  function mvClose(){
    var arc = $('#mvArc'); if (!arc) return;
    arc.hidden = true;
    mvlBClose();
    if ($('#vModal').hidden && $('#vView').hidden) document.body.style.overflow = '';
  }
  function mvPlay(id){
    var card = document.querySelector('[data-mvvid="' + id + '"]');
    if (!card) return;
    var ph = card.querySelector('.ph');
    if (!ph || ph.querySelector('video')) return;
    var v = null;
    MV.videos.forEach(function(x){ if (x.id === id) v = x; });
    if (!v) return;
    var el = document.createElement('video');
    el.src = v.src; el.poster = v.poster; el.controls = true; el.playsInline = true;
    el.preload = 'metadata'; el.setAttribute('controlslist', 'nodownload');
    el.style.cssText = 'width:100%;height:100%;display:block;background:#000';
    ph.innerHTML = ''; ph.appendChild(el); ph.style.cursor = 'default';
    try { var pr = el.play(); if (pr && pr.catch) pr.catch(function(){}); } catch (e){}
  }
  function mvLbOpen(i){
    var m = MV.images[i]; if (!m) return;
    MVLBI = i;
    var lb = $('#mvLb'); if (!lb) return;
    if ($('#mvLbName')) $('#mvLbName').textContent = m.t;
    var im = $('#mvLbImg');
    if (im){ im.src = m.full; im.alt = m.t; }
    if ($('#mvLbDown')){ $('#mvLbDown').href = m.full; $('#mvLbDown').setAttribute('download', m.name); }
    if ($('#mvLbCap')){
      $('#mvLbCap').innerHTML = '<span class="nm">' + mvEsc(m.t) + '</span>' + mvEsc(m.c) +
        '<br><span style="font-size:10.5px;color:#8FA6B8">' + m.w + '×' + m.h + ' · ' + mvEsc(m.size) + ' · ' + (MVSHOWN.indexOf(i) + 1) + ' / ' + MVSHOWN.length + '</span>';
    }
    lb.hidden = false;
  }
  function mvLbStep(d){
    if (!MVSHOWN.length) return;
    var at = MVSHOWN.indexOf(MVLBI);
    if (at < 0) at = 0;
    var nx = (at + d + MVSHOWN.length) % MVSHOWN.length;
    mvLbOpen(MVSHOWN[nx]);
  }
  function mvlBClose(){
    var lb = $('#mvLb'); if (!lb) return;
    lb.hidden = true;
    if ($('#mvLbImg')) $('#mvLbImg').src = '';
  }
  (function mvWire(){
    var strip = $('#mvStripN');
    if (strip) strip.textContent = '이미지 ' + MV.images.length + ' · 영상 ' + MV.videos.length;
    var op = $('#mvOpen'); if (op) op.addEventListener('click', function(e){ if (e) e.preventDefault(); mvOpen(); });
    var cl = $('#mvArcClose'); if (cl) cl.addEventListener('click', mvClose);
    var tabs = $('#mvTabs');
    if (tabs) tabs.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-mvtab]') : null;
      if (!b) return;
      MVTAB = b.getAttribute('data-mvtab') || 'all';
      mvPaint();
    });
    var gb = $('#mvGroups');
    if (gb) gb.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-mvgrp]') : null;
      if (!b) return;
      MVG = b.getAttribute('data-mvgrp') || 'all';
      mvPaint();
    });
    var body = $('#mvBody');
    if (body) body.addEventListener('click', function(e){
      var t = e.target;
      if (!t || !t.closest) return;
      var pl = t.closest('[data-mvplay]');
      if (pl){ mvPlay(pl.getAttribute('data-mvplay')); return; }
      var im = t.closest('[data-mvimg]');
      if (im){ mvLbOpen(Number(im.getAttribute('data-mvimg'))); return; }
    });
    var lc = $('#mvLbClose'); if (lc) lc.addEventListener('click', mvlBClose);
    var lp = $('#mvLbPrev'); if (lp) lp.addEventListener('click', function(){ mvLbStep(-1); });
    var ln = $('#mvLbNext'); if (ln) ln.addEventListener('click', function(){ mvLbStep(1); });
    var lbi = $('#mvLbImg');
    if (lbi) lbi.addEventListener('click', function(){ mvLbStep(1); });
    document.addEventListener('keydown', function(e){
      var arc = $('#mvArc'); if (!arc || arc.hidden) return;
      if (e.key === 'Escape'){ var lb = $('#mvLb'); if (lb && !lb.hidden) mvlBClose(); else mvClose(); }
      else if (e.key === 'ArrowRight'){ mvLbStep(1); }
      else if (e.key === 'ArrowLeft'){ mvLbStep(-1); }
    });
  })();
"""

# ── 1) CSS ─────────────────────────────────────────────────────────────────
anchor_css = "/* ══════════ 📁 자료함 (CEO VAULT) ══════════ */"
assert html.count(anchor_css) == 1, 'CSS anchor'
if '.mvarc{' not in html:
    html = html.replace(anchor_css, CSS + anchor_css, 1)

# ── 2) 자료함 상단 버튼 ────────────────────────────────────────────────────
anchor_strip = u"""    <div class="vsearch">"""
assert html.count(anchor_strip) == 1, 'strip anchor'
if 'class="mvstrip"' not in html:
    html = html.replace(anchor_strip, STRIP + anchor_strip, 1)

# ── 3) 오버레이 ────────────────────────────────────────────────────────────
anchor_ov = u"  <!-- 자료 상세 시트 · 자료 뷰어 (📁 자료함) -->"
assert html.count(anchor_ov) == 1, 'overlay anchor'
if 'id="mvArc"' not in html:
    html = html.replace(anchor_ov, OVERLAY + anchor_ov, 1)

# ── 4) JS ─────────────────────────────────────────────────────────────────
anchor_js = u"  function vaultLoad(force){"
assert html.count(anchor_js) == 1, 'js anchor'
if 'var MVGROUPS = [' not in html:
    js = JS.replace('__VIDEOS__', VIDEO_JS).replace('__IMAGES__', IMG_JS)
    html = html.replace(anchor_js, js + anchor_js, 1)

# ── 5) 클릭 위임 — 자료 카드의 「아카이브 열기」 ────────────────────────────
anchor_del = u"    var playBtn = t.closest('[data-vplay]');"
assert html.count(anchor_del) == 1, 'delegation anchor'
if "t.closest('[data-mvopen]')" not in html:
    html = html.replace(anchor_del,
        u"    var mvBtn = t.closest('[data-mvopen]');\n"
        u"    if (mvBtn){ mvOpen(); return; }\n" + anchor_del, 1)

# ── 6) 자료 카드 acts — media-archive 카드에 「아카이브 열기」 버튼 ─────────
anchor_card = u"""    acts.push('<button type="button" class="vb pri" data-vdoc="' + vEsc(d.id) + '">자세히 보기</button>');"""
assert html.count(anchor_card) == 1, 'card anchor'
if "data-vdoc=\\' + vEsc(d.id) + '\\\">자세히 보기</button>');\n    if (d.id === 'media-archive')" not in html:
    html = html.replace(anchor_card, anchor_card +
        u"\n    if (d.id === 'media-archive'){\n"
        u"      acts.push('<button type=\"button\" class=\"vb gold\" data-mvopen>🎬 아카이브 열기</button>');\n"
        u"    }", 1)

# ── 7) VMAP — 새 자료 2건 ──────────────────────────────────────────────────
anchor_vmap = u"    /* 🎬 2026-12-14 라노 애널리스트 금융투자 시스템 가이드 영상 — 자료함 맨 앞 */\n    'invest-guide-video':  ['ops', 'prog']"
assert html.count(anchor_vmap) == 1, 'vmap anchor'
if "'media-archive':" not in html:
    html = html.replace(anchor_vmap, anchor_vmap.rstrip('\n') +
        u",\n    /* 🎬 2026-12-14 미디어 · 비주얼 아카이브 — 이미지·영상 총모음(통합·CEO · 프로그램·셋업) */\n"
        u"    'media-archive':       ['common', 'ops', 'prog'],\n"
        u"    /* 🔮 2026-12-14 명운사주 글로벌 프랜차이즈 5대 전략 — 전략·기획(명운사주 · 백데이터·문서) */\n"
        u"    'mys-franchise-5':     ['saju', 'ops', 'data']", 1)

# ── 8) VLOCAL — 자료함 맨 앞 카드 2건 ──────────────────────────────────────
anchor_local = u"  var VLOCAL = [{\n    /* 🎬 2026-12-14 라노 애널리스트 금융투자 시스템 가이드 영상 (대표님 지시 — 자료함 맨 앞에 바로 재생) */"
assert html.count(anchor_local) == 1, 'local anchor'

CARD_MV = u"""  var VLOCAL = [{
    /* 🎬 2026-12-14 미디어 · 비주얼 아카이브 (대표님 지시 — 자료함 상단/맨 앞) */
    id: 'media-archive',
    title: '🎬 미디어 · 비주얼 아카이브 — 이미지 24장 · 영상 7편 총모음 (바로 재생 · 크게 보기 · 내려받기)',
    summary: '지금까지 만들어 온 핵심 이미지와 동영상을 한 화면에 모았습니다. 영상 7편(대표 비전 연설 · 라노타워 3D 투어 · 라노 AI / 명운사주 / 라노 부동산 / 라노마켓 / 애널리스트 시스템 가이드)은 카드를 누르면 그 자리에서 바로 재생되고 ⬇ 내려받기도 됩니다. 이미지 24장(회장 공식 포트레이트 · 옥상 헬기장 영접 · 사옥 외관 3컷 · 1F 로비 · B1 데이터센터 · 10F 마켓 · 15F 메디컬 · 20F 사주 · 30F 부동산 · 40F 투자 · AI 플로어 · 한국어 단면·평면 설계도 · 6대륙 지사 6컷 · 총괄비서 자연 3안)은 썸네일로 한눈에 보고, 누르면 크게 보기(라이트박스)로 넘겨 보며 원본을 내려받습니다. 모든 파일은 /ceo/assets/media · /ceo/assets/video 에 정적 배포되어 인터넷이 느려도 끊기지 않고, 영상은 720p 웹본으로 가볍게 만들었습니다.',
    badge: '미디어 아카이브',
    tone: 'gold',
    flag: '이미지 24 · 영상 7 · 정적 배포',
    date: '2026-12-14',
    tags: ['미디어 아카이브', '이미지', '영상', '포트레이트', '사옥', '헬기장', '설계도', '6대륙 지사', '자연', '가이드 영상', '라이트박스', '내려받기'],
    links: [
      { label: '🏛️ 라노 그룹 본사 포털', href: 'https://llano.co.kr/group/' },
      { label: '▶ 유튜브 (대표 비전 연설)', href: 'https://youtu.be/Fxdzzarw3AQ' }
    ],
    html: '' +
      '<div style="margin:4px 0 12px"><button class="vb gold" type="button" data-mvopen style="font-size:13px;padding:10px 16px">🎬 미디어 · 비주얼 아카이브 열기 (이미지 24 · 영상 7)</button></div>' +
      '<h4>① 담긴 영상 7편 — 카드를 누르면 그 자리에서 재생</h4>' +
      '<ul>' +
        '<li>🎤 <b>대표 비전 연설</b> — 임동호 대표 글로벌 비전 (1분 14초 · 유튜브 공개본과 동일)</li>' +
        '<li>🏛️ <b>라노타워 3D 사옥 입체 투어</b> (29초)</li>' +
        '<li>🎬 <b>5대 시스템 가이드</b> — 라노 AI 2분 15초 / 명운사주 2분 48초 / 라노 부동산 2분 9초 / 라노마켓 1분 55초 / 라노 애널리스트 1분 56초</li>' +
      '</ul>' +
      '<h4>② 담긴 이미지 24장 — 눌러서 크게, 좌우로 넘기기</h4>' +
      '<ul>' +
        '<li>회장 공식 포트레이트 · 옥상 헬기장 영접 · 골든아워/블루아워 외관 · 상공 조감</li>' +
        '<li>1F 로비 · B1 데이터센터 · 10F 라노마켓 · 15F 메디컬 · 20F 명운사주 · 30F 부동산 · 40F 투자 · AI 근무 플로어</li>' +
        '<li>한국어 수직 단면 설계도(B3~최상층) · 한국어 대표층 평면도</li>' +
        '<li>6대륙 지사 — 뉴욕 · 도쿄 · 런던 · 싱가포르 · 두바이 · 시드니 (헬기 도착 · 피지컬 AI 영접)</li>' +
        '<li>총괄비서 「자연」 3안 — 네이비 정장 · 아이보리 정장 · 함교 라운지</li>' +
      '</ul>' +
      '<h4>③ 쓰는 법</h4>' +
      '<ol>' +
        '<li>자료함 맨 위 <b>🎬 미디어 · 비주얼 아카이브</b> 버튼을 누릅니다.</li>' +
        '<li>위 탭에서 <b>전체 / 🎬 영상 / 🖼 이미지</b>, 아래 칩에서 <b>주제</b>(대표·사옥·층별·설계도·지사·비서·시스템)를 고릅니다.</li>' +
        '<li>영상 카드의 <b>▶</b>를 누르면 바로 재생, <b>⬇ 내려받기</b>로 파일을 저장합니다.</li>' +
        '<li>이미지는 누르면 라이트박스가 열리고 <b>◀ 이전 · 다음 ▶</b>(PC는 ←/→ 키)으로 넘기며 <b>⬇ 내려받기</b>로 원본(WebP)을 저장합니다.</li>' +
      '</ol>' +
      '<p style="font-size:12px;color:#9fc6b3">※ 지사 이미지는 확장 계획의 상상도이고, 사옥은 설계안입니다. 지금 실제로 운영 중인 사업장은 서울 본사입니다.</p>'
  }, {
    /* 🔮 2026-12-14 명운사주 글로벌 프랜차이즈 5대 전략 (대표님 지시 — 버튼으로 저장 요청) */
    id: 'mys-franchise-5',
    title: '🔮 명운사주 글로벌 프랜차이즈 5대 전략 — 맥도날드형 AI 복제 모델',
    summary: '명운사주를 「한국에서 잘 되는 사주 사이트」가 아니라 세계에 같은 규격으로 복제되는 프랜차이즈로 키우는 5가지 축입니다. ① 무인 AI 사주 부스 체인(공항·쇼핑몰·대학가, 1평 키오스크 + 현지어 3분 상담 + 오행 럭키카드·QR 리포트 즉석 출력) ② 「오늘의 K-빅데이터」 매일 1분 구독 앱(월 $4.99~$9.99 글로벌 자동 결제) ③ 「1인 글로벌 AI 지사장」 무점포 가맹(현지어 사이트·AI 10인 상담사·홍보 쇼츠 키트 통째 분양) ④ 오행 맞춤 실물 굿즈 연동(라노마켓 직결) ⑤ B2B API 공급(데이트앱·HR·5성급 호텔). 점술이 아니라 동양 통계학·라이프 코칭으로 브랜딩하는 것이 공통 원칙입니다.',
    badge: '글로벌 전략',
    tone: 'gold',
    flag: '5대 축 · 복제 가능 모델',
    date: '2026-12-14',
    tags: ['명운사주', '글로벌', '프랜차이즈', '무인 키오스크', '구독 앱', '가맹', '라노마켓', '굿즈', 'B2B API', 'K-빅데이터', '수익모델'],
    links: [
      { label: '🔮 명운사주 열기', href: 'https://myeongunsaju.com' },
      { label: '🌙 달결(일본) 열기', href: 'https://dalkyeol.pages.dev/ja/' }
    ],
    copy: [
      { label: '5대 전략 요약 복사',
        text: '명운사주 글로벌 프랜차이즈 5대 전략 (맥도날드형 AI 복제 모델)\\n' +
              '1. 무인 AI 사주 부스 체인 — 공항·쇼핑몰·대학가 1평 키오스크, AI 아바타 현지어 3분 상담, 오행 럭키카드·QR 리포트 즉석 출력 (인건비 0원 글로벌 규격)\\n' +
              '2. 「오늘의 K-빅데이터」 매일 1분 구독 앱 — 점술 대신 동양 통계학 라이프 코칭, 매일 아침 미팅·연애·재물 타이밍 푸시, 월 $4.99~$9.99 글로벌 자동 결제\\n' +
              '3. 「1인 글로벌 AI 지사장」 무점포 가맹 — 현지인에게 현지어 명운사주/달결 사이트 + AI 10인 상담사 + 홍보 쇼츠 키트 통째 분양 (가맹비 + 매출 셰어)\\n' +
              '4. 오행 맞춤 실물 굿즈 연동(라노마켓 직결) — 부족한 기운(水/木/火) 맞춤 원석 팔찌·향수·차·데스크 소품 원클릭 구매\\n' +
              '5. B2B API 공급(데이트앱·HR·5성급 호텔) — 커플 궁합 API, 기업 팀/리더십 성향 리포트, 오행 웰컴 티·향 납품' }
    ],
    html: '' +
      '<h4>공통 원칙 — 「점술」이 아니라 「동양 통계학 · 라이프 코칭」</h4>' +
      '<p>브랜드 문구는 어디서나 <b>오늘을 읽고 강점을 깨우는 나침반</b>으로 통일합니다. 신점·미신이 아니라 해와 달, 지구의 주기에서 나온 데이터라는 대표님 기준(2026-12-12)을 글로벌 판에도 그대로 씁니다. 나라별 표기만 현지어로 바꾸고, 풀이 엔진(세이지)은 하나를 공유합니다.</p>' +
      '<h4>① 무인 AI 사주 부스 체인 — 공항 · 쇼핑몰 · 대학가</h4>' +
      '<ul>' +
        '<li><b>1평 무인 키오스크</b> + AI 아바타가 <b>현지어 3분 상담</b> → 오행 럭키카드·QR 리포트 <b>즉석 출력</b></li>' +
        '<li>인건비 0원 · 24시간 · 어디서나 같은 화면 = <b>글로벌 표준 규격</b>(맥도날드형 복제의 몸통)</li>' +
        '<li>수익 구조: 3분 상담(현지 화폐 소액 결제) + 리포트 출력 + 럭키카드 굿즈. 결제는 QR·카드·애플페이</li>' +
      '</ul>' +
      '<h4>② 「오늘의 K-빅데이터」 매일 1분 구독 앱</h4>' +
      '<ul>' +
        '<li>점술이 아니라 <b>동양 통계학 라이프 코칭</b>으로 브랜딩 — 매일 아침 <b>미팅·연애·재물 타이밍</b> 푸시</li>' +
        '<li><b>월 $4.99~$9.99</b> 글로벌 자동 결제(앱스토어·구글플레이 인앱) — 한 번 붙으면 매달 반복되는 수입</li>' +
        '<li>이미 있는 명운사주 AI 상담·일진 데이터를 그대로 재료로 씁니다(새 엔진 개발 없음)</li>' +
      '</ul>' +
      '<h4>③ 「1인 글로벌 AI 지사장」 무점포 가맹</h4>' +
      '<ul>' +
        '<li>현지인 1명에게 <b>현지어 명운사주/달결 사이트 + AI 10인 상담사 + 홍보 쇼츠 키트</b>를 통째로 분양</li>' +
        '<li>수익 구조: <b>가맹비 + 매출 셰어</b>. 본사는 시스템·브랜드·엔진·CS 교육만 관리</li>' +
        '<li>사무실·직원 없이 시작 — 관제실에서 지사별 매출·상담·콘텐츠를 한 화면에서 봅니다</li>' +
      '</ul>' +
      '<h4>④ 오행 맞춤 실물 굿즈 연동 — 라노마켓 직결</h4>' +
      '<ul>' +
        '<li>풀이 결과 <b>부족한 기운(水·木·火)</b>에 맞춘 원석 팔찌 · 향수 · 차 · 데스크 소품을 <b>원클릭 구매</b></li>' +
        '<li>상담 → 리포트 → 굿즈까지 한 동선. 위탁배송(오너클랜)이라 재고·초기비용 없이 붙일 수 있습니다</li>' +
        '<li>나라별 인기 품목만 골라 현지 지사가 자기 마켓에 진열 — 본사는 소싱·검수 기준만 제공</li>' +
      '</ul>' +
      '<h4>⑤ B2B API 공급 — 데이트앱 · HR · 5성급 호텔</h4>' +
      '<ul>' +
        '<li><b>커플 궁합 API</b> — 데이트·결혼 앱에 붙여 상대 궁합을 서비스 기능으로</li>' +
        '<li><b>기업 팀/리더십 성향 리포트</b> — HR·교육기업에 인사이트 상품으로</li>' +
        '<li><b>오행 웰컴 티·향 납품</b> — 5성급 호텔·리조트 객실 어메니티</li>' +
        '<li>API는 호출량 과금(건당·월 정액) — 한 번 계약하면 매달 고정 수입입니다</li>' +
      '</ul>' +
      '<h4>실행 순서 (제안)</h4>' +
      '<ol>' +
        '<li><b>1단계</b> — ② 구독 앱을 먼저: 이미 있는 엔진·상담사로 가장 빨리 매출이 도는 축</li>' +
        '<li><b>2단계</b> — ① 키오스크 1호기를 국내(공항·대학가)에서 검증 → 규격 확정</li>' +
        '<li><b>3단계</b> — ③ 지사장 1호(일본 달결)로 가맹 계약서·교육 키트 완성</li>' +
        '<li><b>4단계</b> — ④ 굿즈 연동과 ⑤ API는 계약처가 생기는 순서대로</li>' +
      '</ol>' +
      '<p style="font-size:12px;color:#9fc6b3">※ 금액($4.99~$9.99)은 전략안의 가격 가정이고, 확정 매출 실적이 아닙니다. 실제 가격·수수료는 앱스토어 정책과 현지 세무를 확인한 뒤 확정합니다.</p>'
  }, {
    /* 🎬 2026-12-14 라노 애널리스트 금융투자 시스템 가이드 영상 (대표님 지시 — 자료함 맨 앞에 바로 재생) */"""

if "id: 'media-archive'" not in html:
    html = html.replace(anchor_local, CARD_MV, 1)

io.open(P, 'w', encoding='utf-8').write(html)
print('OK · index.html', len(html), 'chars')
print('videos', len(videos), 'images', len(imgs))
