/* 라노 CEO 관제실 — 서비스 워커 (v191 · 2026-12-30 📊 「OpenAI 비용 · 통변 규칙 · 세이지 실행 현황」 신규 — ceo/sage-control.html(관제실 PIN · sage-brain-stats.json 실시간 상태 바 · OpenAI 단가·시간당 비용표 · 통변 정본 규칙 1장 · v740→v741 실측 결과 · 완료/미실행/미달 체크보드 · 상용 합격 기준 표) + 통합 아이콘 바 「📊 비용·통변」 1곳 / v187 · 2026-12-28 🧪 「지금 이 순간」 테스트·점검 분리 — 실제 손님 집계·매출에서 제외(기록은 지우지 않고 🧪 테스트 N건 토글로만 보기) · 달결 주문 🌙 달결 표기 · 통화별 금액(NT$250 · ¥980 · $ · 원) 표기·통화 혼합 합산 금지 / v186 · 2026-12-28 🧾 P0 고정값 정리 — 명운사주 현행 가격(19,900·29,900·49,900 · 전화 20,000·40,000·70,000 · 쿠폰 9,950·14,950) · 지출 원장 실시간 계산(피클 누적·OpenAI 충전·이번 달 구독) · saju-live 단가 guard 연동 / v185 · 2026-12-28 🧠 세이지 두뇌 — 📖 통변 규칙 4줄 요약 탭·분야별 칩·변동·기각 이력 · 실서버 엔진 v711 반영·라이브 워커 v732 표기 / v184 · 2026-12-28 🔮 세이지 상황실 버전·회차 자동 연동 — sage-brain-stats.json 실시간 칩·패널 · 칩 v2.4 고정 제거 / v183 · 2026-12-21 🌿 라노 공식 마스코트 전면 적용 — 함교 비서·요술 램프 orb·가상 스튜디오·조직도 총괄 비서실장·비서실 아바타·성우 미리보기 / v182 · 2026-12-21 🎨 브랜드·로고 원본 보관함 9종 — 세이지 AI 공식 직인(智腦之印) 추가 등록 / v181 · 2026-12-21 🎨 브랜드·로고 원본 보관함 — 관제실 탭 「🎨 브랜드 원본」: 전사 공식 로고·인장 고화질 원본을 /ceo-brand-vault/*.bin(AES-256-GCM)으로 보관, 관리자 PIN·세션 토큰 전용 GET /ceo/brand-vault 의 열쇠로 이 화면에서만 복호화 · 미리보기·개별 내려받기·전체 ZIP 일괄 다운로드 / v180 · 2026-12-21 🆘 긴급 원클릭 복구 — 헤더 「🆘 긴급 복구」 버튼·모달(전사 6개 사이트 실시간 생존 점검 · 매일 04:00 자동 백업·외장 SSD 백업패키지 519.5MB·체크섬 50503036 상태 · PIN 재확인 → 안전 확인창 → POST /ceo/emergency-restore · GET /ceo/backup-status) / v179 · 2026-12-21 🔐 관리자 PIN 안전 변경 — 헤더 「🔐 PIN 변경」 버튼·모달(현재 PIN·새 PIN 8자 이상·보기/숨기기·재확인·해시 저장 안내) · 성공 시 세션 PIN 자동 갱신 · 서버 KV 솔트+SHA-256 해시 오버라이드 / v178 · 2026-12-20(밤) 🧾 관제실 지출 원장·손익판에 피클(Pickle) 사용료 누적 260,000원 반영 — 티켓 20건 92,000원 + 누적 정산 차액 168,000원(사업 지출) · 영수증 탭 피클 합계 표시 · 고정비 표 피클 앱 사용료 갱신 / v177 · 2026-12-20 🧠 세이지(SAGE) 공식 로고 적용 — 두뇌 이름 옆 원형 엠블럼: 헤더 [로고] SAGE 칩 · AI 통제 두뇌 HUD · SAGE 브레인 코어 · 세이지 상황실 · 수익·제작실 세이지 카드 · 학습 볼륨 카드 · 함교 코어 태그 / v172 · 2026-12-19 🏛️ 상황실 전 페이지 로고 — 검정 사각 바탕 제거 · 맨바탕 공식 트레이드 로고(투명 민트/흰 배경 딥 에메랄드) 교체 / v168 · 2026-12-18 📱 상황실·손익판 화면 자동 맞춤 — 폰(360·390)·태블릿(768)·PC(1440) 어느 폭에서도 가로 잘림 0px(상단 버튼 줄 접힘·탭 이름 두 줄·하단 독 6칸 두 줄·부르기 바와 비서 ON·세이지 칩 겹침 해소, 125% 확대 포함) / v167 · 2026-12-17 🎶 다른 화면이 떠져도 음악은 계속 — 위성·TV·자료함·3D·모달·다른 앱·통화 뒤에도 자동 이어재생(1.2초 지킴이)·유튜브 무음 시 다음 곡→라디오 자동/ v166 · 2026-12-16 🟢 세이지 두뇌 — 24시간 학습 가동 맥박 배지·실시간 학습 피드 티커·시냅스 모션 보강 / v165 · 2026-12-16 (위젯 구체 크기 확대) · 🧠 세이지 사주 영역에 「세이지 순수 과학 두뇌 · 실시간 학습 볼륨」 모션 위젯(assets/sage_brain_volume.js — 명운사주와 같은 sage-brain-stats.json) / v163 · 2026-12-15 🌿 LLANO One 아이콘 전수 통일(나뭇잎 원형 L — 탭·홈카드·상황실 마크·앱 아이콘·파비콘) / v162 · 2026-12-15 🌐 LLANO One 전용 상황실 분리(도메인 2·상표 40-2026-0276328·27개국·공공데이터·KV 방어·🎬 홍보 자료실·✅ 오픈 전 점검 P0~P2) + 🎟️ 이용권(크레딧) 지급·코드 발급 패널 + 자료함 「LLANO One 홍보 자료실」 / v161 · 2026-12-15 🌐 LLANO One 통제실 — 가입 회원·고유 계정·대화방/메시지·🔒 영구보존(월 990원)·🏢 B2B 분양·💼 일자리 실시간 현황(llano-api /ceo/llano-one, PIN 인증) / v160 · 2026-12-15 🧾 지출 원장·문서함에 12-15 지출 3건(코워크시티 135,000·llanoone 도메인 39,600·OpenAI $6.60)+계약·접수증 문서 5건 반영(합계 원화 413,115원 + $28.60) / v159 · 2026-12-15 🪙 추천주·코인 메뉴 원클릭 팝업 + 코인 카드 추천 시각·상승까지 예상 소요 시간 탑재 / v158 · 2026-12-15 📇 전화번호부 업그레이드(📱 폰 연락처 가져오기 + 📂 .vcf 일괄 등록 + 📞 전화번호만 모아보기) 및 12-15 완료 업무 타임라인 반영 / v157 · 2026-12-15 🔧 세이지 상황실(#sageCore) ↔ 투자 전망실 점수 배지(.sc) CSS 클래스 충돌로 화면이 덮이던 버그 수정 / v156 · 2026-12-14 🎵 어디 갔다 와도 음악이 바로 이어서 — 화면 복귀·첫 터치 자동 재생(유튜브·라디오·내장 음원) + 재생 중 빨간 ‘⏹ 끄기’ 원터치 + “꺼 줘” 한마디에 즉시 끄기 / v155 · 2026-12-14 🏛️ 제5섹터 — 라노 제국 시스템·재무·IP·승계 마스터: 자료함 다섯 번째 섹터 + 10년 사옥 적립 트래커 + 재무 5대 게이트 + 🚨 킬스위치(사규 제4조) + 👑 아드님 승계 권한 코드(발급·검증·폐기 실제 동작, SHA-256 해시·AES-256-GCM 봉인) + 준법·윤리 헌장·사내 사규·양자내성 보안 백서 포함 8대 마스터 문서 / v150 · 2026-12-14 🎵 세이지 상황실 '살아 숨쉬는 호흡' — 전용 시네마틱 BGM(sage_living_breath.mp3 · 2분 9초) 탑재 · 상단 사운드 토글 + 볼륨·페이드인 · 코어·3중 방어 링 4초(15 BPM) 호흡 모션 / v147 · 2026-12-14 🧠 세이지 실시간 작동·보안 상황실 — 미래 라노타워 데이터센터 영상 3탭(데이터센터·본사 3D·코스믹) 위에 세이지 코어·3중 방어 링(AES·SHA·Zero-Trust)·7개 부서 데이터 입자·L1→L2→L3 백업 파이프라인, 오른쪽에 실시간 딥러닝·보안 모니터(가동 상태·부서 게이지·레이더·활동 스트림) / v142 · 2026-12-14 🧠 (봉인 시각 KST·진화 XP 가중치 상향)  SAGE 브레인 코어 — 7개 부서 자율 딥러닝 지식 저장소(brain_knowledge_vault.js): 중앙 3D 뇌 클릭 홀로그램 HUD · SHA-256 무결성 체인 · AES-256-GCM 봉인 · 일별 불변 스냅샷 · SAGE CORE v2.4→v2.5→v3.0 진화 모션 · 조직도 행동강령 배너 · 자료함 4번째 섹터「브레인 딥러닝 지식 센터」 / v140 · 2026-12-14 🌐 우리 사이트에 「애터미 글로벌(atomy-control.pages.dev)」 바로가기 카드 추가 · v139 · 2026-12-14 🎬 자료함 상단 「미디어 · 비주얼 아카이브」 — 이미지 24장·영상 7편 썸네일 격자·▶ 바로 재생·라이트박스·⬇ 내려받기 + 헤더 「🏛️ 그룹 본사」 바로가기(/group/) · v138 · 2026-12-14 📣 자료함 맨 앞에 「라노 그룹 전사 통합 마케팅 전략 마스터플랜」 카드(4단계 퍼널 · 채널 SOP 7종 · 예산 3단계 0원→월 30~50만→월 300~500만 · 5대 프랜차이즈 · KPI 엑기스) · v137 · 2026-12-14 🎬 자료함 맨 앞에 「라노 애널리스트 금융투자 시스템 가이드 영상(1분 56초)」 카드(▶ 바로 재생) + 조직도 투자·자산운용부 카드의 🎬 영상 버튼 · v136 · 2026-12-14 🎬 투자 전망실 — 추천 1~5 카드 클릭 → 🔬 4줄 진단 + 📈 모션 그래픽 매매 타이밍 시뮬레이터(매수·매도 날짜/시간·진입가·목표가·수익률·손절 카운트업) · v135 · 2026-12-14 🏛️ 라노 그룹 공식 포털(/group/) 홈 카드·하단 독·우리 사이트 + 💚 피클(자연) 대화 원터치(안내 시트 없이 바로 자연 대화 · 🎙 말로 버튼) · v134 · 2026-12-14 🎬 자료함 맨 앞에 「명운사주 시스템 — 구축·습득자료·구동방식 가이드 영상(2분 48초)」 카드(▶ 바로 재생 · ↗ 명운사주) · v133 · 2026-12-14 🎬 조직도 부동산·NPL 사업부 카드에 「🎬 부동산 시스템 영상 보기」 버튼(카드에서 바로 재생) · v132 · 2026-12-14 🎬 자료함 맨 앞에 「라노마켓 구축·운영·향후방안 가이드 영상(1분 55초)」 카드 + 조직도 라노마켓 커머스 사업부 카드의 영상 버튼 · v131 · 2026-12-14 🎬 조직도 부서 도킹 사이드에 「🔗 부서 자료 · 바로가기」 — 부동산·NPL 사업부 카드에 「부동산 시스템 가이드 영상 보기」 버튼 + 전체화면 재생 · v130 · 2026-12-14 🎬 자료함 「라노 부동산 시스템 — 구축·데이터·구동방식 가이드 영상(2분 9초)」 카드 + 조직도 부동산·경매부 카드에 「부동산 시스템 가이드 영상 보기」 버튼 · v129 · 2026-12-13 🎬 자료함 맨 앞에 「라노 AI 총정리·사용법 가이드 영상(2분 15초)」 카드 + 카드에서 ▶ 바로 재생 · v127 · 2026-12-13 📊 자료함 백데이터·문서 섹터 상단에 「피클 vs 라노 AI 어플 기능·장단점·강약점 완전 비교」 자료 등록 · v126 · 2026-12-13 📱 자료함 프로그램·셋업 섹터 맨 앞에 「라노 AI 단독 비서 앱(https://llano.co.kr/ai/)」 자료 등록 · v110 · 2026-12-13 🪙📊 투자 전망실에 「코인 급등 레이더(업비트·빗썸 전수 스캔·상승 확률)」·「장전 상승 유망주(미·일·중)」 탭 추가 · v93 · 2026-12-13 ✨ 조직도 부서·총괄비서 호버 영상 미리보기(함교 테마 가독성 보정) + 총괄 브리핑 패널(4버튼·피클 이동) · v92 · 2026-12-13 ✨ 조직도 부서·총괄비서 호버 영상 미리보기 + 총괄 브리핑 패널(4버튼·피클 이동) · v91 · 2026-12-13 ⚡ 비서 실시간 직결 — gpt-realtime WebRTC(0.5초 즉답)·도구 40개 음성 실행·화면 색 전환 — 헤더에서 💙 사파이어 ↔ 눈편한 그린(딥 포레스트·세이지·민트) 2색 즉시 전환, localStorage 유지, 레이아웃·함교 창밖 시야·두뇌·비서 그대로 · v87 · 좌·우 서랍 동시 열기(PC 와이드) + ‘좌측 표 닫아’ 서랍 명령 ·  2026-12-13 🧠 AI 문맥 음성 명령 — 받아쓴 말을 /ceo/intent(gpt-4o-mini)가 뜻으로 판단해 화면·부서·음악·위성·브리핑 실행, 엉뚱한 라디오 0건 · 성우가 말하는 동안 마이크 녹음·전송 완전 차단(에코) · v77 · 🏢 7개 부서 가상 사무실 실사 영상·이름표 · 2026-12-13 🌌 함교 창밖 1인칭 우주 항해(지구·달·태양·행성) + 좌·우 콘솔 3D 서랍 + 부르면 즉시 서는 전신 비서 🎙 관제실 비서는 늘 성우 '미리'(/ai/tts-el) — 4사 공통 freeTest 스위치와 분리, 다른 3사 테스트만 0원 · v72 · 2026-12-13 🎙 고정밀 음성 — OpenAI 한국어 받아쓰기(/ceo/transcribe)·무음 0.7초 자동 전송·문장 단위 성우 즉답 · v62 · 2026-12-13 🚀 우주 비행선 함교 스킨(첫 화면·13개 탭·모든 창) + 세이지 유리 통 두뇌(움직이는 데이터센터 영상 + 3D 시냅스) + 부서 도킹 + 음성 퍼지 매칭 · v60 · 좁은 폰에서 상단 지문 버튼 숨김(잠금 버튼 자리 확보) · 2026-12-13 👆 관제실 지문·얼굴 1초 간편 로그인(등록 기기 WebAuthn 패스키 · PIN 그대로) · v57 · 2026-12-13 보안부 기록 — 비공개 백업 완료 반영 · v56 · 2026-12-13 🏢 라노 그룹 조직도 카드 4+3 정렬·나눔 원장 상태색 · v55 · 2026-12-13 🏢 라노 그룹 24시간 AI 조직도 + 3D 입체 명함 로고(금속·홀로그램 회전) + 공익 기부 나눔 원장 · v54 · 2026-12-13 🛡️ B2B 헤드리스 두뇌 원천 분리(/b2b/core/*) — 설치 스니펫이 본사 두뇌만 호출 · v53 · 2026-12-13 📁 자료함 3대 섹터(프로그램·셋업 / 쇼츠·마케팅 툴 / 백데이터·문서) 상단 필터 + 🧠 두뇌 HUD 배경 원본 화질·유리 통 정중앙 정렬 · 2026-12-13 🔐 수익·제작실 ⑧ B2B 1인 전용 암호키·도메인 잠금·자폭 폐기·원격 통제 사령실 / v51 · 2026-12-13 🧠 AI 통제 두뇌 HUD — 헤더 미니 두뇌 + 우주 데이터센터 통제 HUD(원클릭 6·음성/텍스트 명령) / v50 · 2026-12-13 💰 수익·제작실(원클릭 수익 시스템·만화 쇼츠 공장·B2B 제안서) 방 추가 / v49 · 2026-12-13 📜 통합 사주 AI 시스템 「세이지(SAGE)」 명칭 확정 — 자료함 사주 문서 9건 제목·설명·표식 + 사주 섹터·설계도 반영 / v48 · 2026-12-12 📚 사주명리 백데이터 3건(3대 고전·대가 / 감별 툴 12체계 / AI 도사 5단계) 자료함 반영 / v47 · 💬 카카오톡 채널(명운사주)·LINE 공식 계정(月縁 DALKYEOL) 2건 자료함·마스터 현황판 반영 / v46 · 2026-12-12 🏛 상표 3건 출원 접수완료·출원료 138,000원 납부 → 마스터 현황판·지출 원장·🧾 영수증(특허·관공서 4장) 반영 / v45 · 2026-12-12 🧾 영수증 보관함(사업 지출 영수증 원본·미리보기·저장) + 📊 통합 등록·비용·인허가 마스터 현황판(자료함 맨 앞) + 지출 원장(날짜·금액·내용·결제 상태) / v43 · 2026-12-12 🆕 신규 자산 3건 자료함 등록(스마트스토어·사업자통장·달결) / v42 · 🧭 내비 차량·경로선 일직선 + 🧊 3D 입체 경로선 / v35 · 🎯 락온·하단 계기판 / v34 · 📇 전화번호부(명함 자동 크롭·관계 메모·음성 전화)·🚗 계기판·⛶ 전체화면 토글 / v33 · 2026-12-12 🚙 검정 투리스모 위성 추적·📸 지금 위치 로드뷰·줌 조절 / v32 · 📷 명함 스캐너·🛰️ 내 차 추적·음악 끊김 방어 / v31 · 2026-12-12 비서 단일 진입점·자동 수납·호출어·곡 검색 재생 / v30 · 2026-12-12 📁 자료함 3사 섹터 재구성 · v29 · 2026-12-12 무료 테스트 음성 재생 안전화(제스처 unlock·55ms·190자 분할·watchdog) · v19 2026-12-11 한 달 관리비·보안 모니터 + 어드민 토큰 열기 · v18 VIP 기간권 서버 처리 라이브 반영 · 2026-12-11 👑 VIP 권한(무제한·기간권·카톡 전송) + 💳 고정비·만기 표 / v16 · 2026-12-11 노래·라디오 미니 플레이어(hls.js 내장) + v15 차량용 이동사무실·비서 자연·메모·브리핑 + v14 화면 확대·핀치 줌)
   · 화면 껍데기(HTML·아이콘·명함 로고·매니페스트)만 캐시해 오프라인에서도 열립니다.
   · 세 사업의 실시간 데이터(llano-api)는 캐시하지 않고 항상 네트워크에서 새로 받습니다.
     잠금 전·후 개인정보가 캐시에 남지 않게 하기 위해서입니다.
   · 드라이브 뮤직(/ceo/audio/*.mp3)은 서비스 워커가 가로막지 않고 브라우저가 직접 받습니다.
     (음원은 Range 요청으로 조금씩 받아야 차량 블루투스에서도 끊김 없이 재생됩니다) */
const CACHE = 'llano-ceo-v194-master-drive';
const SHELL = [
  '/ceo/',
  '/ceo/index.html',
  '/ceo/videos.html',
  '/ceo/cities.html',
  '/ceo/sage-control.html',
  '/ceo/manifest.webmanifest',
  '/ceo/icons/icon-192.png',
  '/ceo/icons/icon-512.png',
  '/ceo/icons/icon-192-maskable.png',
  '/ceo/icons/icon-512-maskable.png',
  '/ceo/icons/apple-touch-icon.png',
  '/ceo/icons/card-logo.png?v=20261219clean',
  /* 2026-12-19 CEO 3D 로고 뒤층용 — 후광 번짐 제거 실루엣(검정 사각 바탕 0) */
  '/ceo/assets/llano_trade_logo_solid.png?v=20261219solid',
  /* 2026-12-12 검정 코란도 투리스모 탑뷰 — 위성 내 차·내 위치 추적 마커 */
  '/ceo/assets/turismo_top.png?v=1',
  /* 2026-12-11 실시간 라디오(HLS) 재생기 — 국내 라디오 스트림을 브라우저에서 재생 */
  '/ceo/vendor/hls.light.min.js?v=1',
  /* 2026-12-10 관제실 전용 아이콘 — 매니페스트가 ?v=6 으로 받아갑니다 */
  '/ceo/icons/icon-192.png?v=6',
  '/ceo/icons/icon-512.png?v=6',
  '/ceo/icons/icon-192-maskable.png?v=6',
  '/ceo/icons/icon-512-maskable.png?v=6',
  '/ceo/icons/apple-touch-icon.png?v=6',
  /* 2026-12-10 3안 — 위성 관제센터 무대 이미지 (첫 화면 배경·무대·잠금화면) */
  '/ceo/d3assets/controlroom_hero.jpg?v=10',
  '/ceo/d3assets/controlroom_bg.jpg?v=10',
  '/ceo/d3assets/controlroom_stage.jpg?v=10',
  /* 2026-12-11 비서 '자연' 3D 스튜디오 — 4초 AI 영상 루프(음성 없음) + 첫 프레임 */
  '/ceo/d3assets/assistant_jayeon_studio.mp4',
  '/ceo/d3assets/assistant_jayeon_poster.jpg',
  /* 2026-12-13 🧠 AI 통제 두뇌 HUD — 우주 데이터센터 배경 (원본 1536×1024 → 고화질 WebP q90) */
  '/ceo/assets/sage_cosmic_datacenter_hd.webp',
  /* 2026-12-13 🏢 라노 그룹 24시간 AI 조직도 · 3D 입체 명함 로고 · 공익 기부 나눔 원장 */
  '/ceo/org_3d.js?v=16',
  '/ceo/org_3d.css?v=13',
  /* 2026-12-14 🧠 세이지 브레인 코어 — 7개 부서 딥러닝 지식 저장소 */
  '/ceo/brain_knowledge_vault.js?v=8',
  /* 2026-12-20 🧠 세이지(SAGE) 공식 로고 — 두뇌 이름 옆 원형 엠블럼(투명 크롭) + 풀 로고 */
  '/ceo/assets/sage_logo_emblem_96.png?v=20261220sage',
  '/ceo/assets/sage_logo_emblem_256.png?v=20261220sage',
  '/ceo/assets/sage_logo_emblem.webp?v=20261220sage',
  '/ceo/assets/sage_logo_full.webp?v=20261220sage',
  '/ceo/assets/sage_brain_volume.js?v=5',
  /* 2026-12-14 🏛️ 제5섹터 — 10년 사옥 적립 트래커 · 재무 게이트 · 아드님 승계 권한 코드 */
  '/ceo/empire_sector.js?v=5',
  /* 2026-12-14 🧠 세이지 실시간 작동·보안 상황실 — 미래 본사 데이터센터 영상·3중 방어·딥러닝 HUD */
  '/ceo/sage_ops_room.js?v=7',
  '/ceo/assets/datacenter-bg.webp',
  '/ceo/assets/video/llano_hq_3d_tour_20261214_poster.jpg',
  '/ceo/assets/media/hq_datacenter-full.webp',
  '/ceo/assets/media/hq_ai_floor-full.webp',
  /* 2026-12-14 🎵 세이지 상황실 전용 BGM — 웅장·역동 시네마틱 (인스트루멘탈 2:09 · 112kbps 1.8MB) */
  '/ceo/assets/audio/sage_living_breath.mp3?v=1',
  /* 2026-12-13 🚀 우주 비행선 함교 스킨 — 첫 화면·모든 창 공통 테마 + 세이지 두뇌 엔진 */
  '/ceo/cockpit.css?v30',
  '/ceo/cockpit.js?v=26',
  /* 2026-12-13 🤖 라노 자체 AI 비서실 — 피클형 대화·영구 교육·부서 지휘 */
  '/ceo/llano_pickle.js?v=23',
  '/ceo/llano_pickle.css?v=23',
  /* 2026-12-13 🛰️ 위성 ↔ 📺 유튜브·TV 전환 (독립 모듈) */
  '/ceo/sat_tv.js?v=9',
  '/ceo/sat_tv.css?v=5',
  /* 2026-12-13 🎙️ 비서 ON/OFF 스위치 (독립 모듈) */
  '/ceo/assist_power.js?v=3',
  '/ceo/assist_power.css?v=5',
  /* 2026-12-13 🌿 화면 색 전환 — 사파이어(기본) ↔ 눈편한 그린 스킨 두 장 */
  '/ceo/skin-green-base.css?v2',
  '/ceo/cockpit-green.css?v6',
  /* 2026-12-13 🏢 7개 부서 가상 사무실 실사 + 숏 루프 영상 + 이름표 */
  '/ceo/assets/dept/re.webp','/ceo/assets/dept/sage.webp','/ceo/assets/dept/market.webp',
  '/ceo/assets/dept/promo.webp','/ceo/assets/dept/sec.webp','/ceo/assets/dept/fin.webp',
  '/ceo/assets/dept/invest.webp',
  '/ceo/cockpit-space.js?v3',
  /* 2026-12-13 ✨ 함교 창밖 — 실사 행성 구(球) 10개 (태양계 순서·원근감) */
  '/ceo/assets/space/earth.webp?v=1',
  '/ceo/assets/space/moon.webp?v=1',
  '/ceo/assets/space/mars.webp?v=1',
  '/ceo/assets/space/jupiter.webp?v=1',
  '/ceo/assets/space/saturn.webp?v=1',
  '/ceo/assets/space/venus.webp?v=1',
  '/ceo/assets/space/mercury.webp?v=1',
  '/ceo/assets/space/uranus.webp?v=1',
  '/ceo/assets/space/neptune.webp?v=1',
  '/ceo/assets/space/pluto.webp?v=1',
  /* 2026-12-13 🤖 함교 비서 — 배경 없는 실사 누끼(투명 VP9 알파 WebM) idle·talk 이중 영상 + 누끼 PNG */
  '/ceo/assets/assistant/ceo_av_idle.webm',
  '/ceo/assets/assistant/ceo_av_talk.webm',
  '/ceo/assets/assistant/ceo_av_idle.png',
  '/ceo/assets/assistant/ceo_av_talk.png',
  '/ceo/assets/sage_brain_engine.js?v=1',
  /* 2026-12-13 🎙 부서 클릭 인사 — 부서별 전용 MP3 7개(남/여 팀장 톤) */
  '/ceo/assets/dept/greet_re.mp3',
  '/ceo/assets/dept/greet_sage.mp3',
  '/ceo/assets/dept/greet_market.mp3',
  '/ceo/assets/dept/greet_promo.mp3',
  '/ceo/assets/dept/greet_sec.mp3',
  '/ceo/assets/dept/greet_fin.mp3',
  '/ceo/assets/dept/greet_invest.mp3',
  /* 2026-12-13 ✨ 조직도 호버 미리보기 + 총괄비서 '자연' 3안 얼굴 */
  '/ceo/assets/jayeon_chief.webp',
  '/ceo/assets/jayeon_chief_face.webp',
  /* 2026-12-21 🌿 라노 공식 마스코트 — 눈 깜빡임 투명 WebP + 정지 PNG (함교 비서·요술 램프·조직도·비서실) */
  '/ceo/assets/mascot/llano_mascot.webp',
  '/ceo/assets/mascot/llano_mascot.png',
  '/ceo/assets/datacenter-bg.webp',
  '/ceo/assets/datacenter-bg.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* 다른 출처(llano-api 등)는 손대지 않습니다 — 항상 실시간 네트워크 */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/ceo/') !== 0) return;

  /* 음원은 캐시하지 않고 브라우저 기본 스트리밍(Range)에 맡깁니다 */
  if (url.pathname.indexOf('/ceo/audio/') === 0) return;

  /* 2026-12-14 🎵 세이지 상황실 BGM — 첫 요청(Range)은 네트워크에서 바로 흘려보내
     끊김 없이 시작하고, Range 없는 요청은 프리캐시본으로 즉답합니다 */
  if (url.pathname.indexOf('/ceo/assets/audio/') === 0) {
    if (req.headers.get('range')) return;
  }

  /* 2026-12-14 🎬 미디어 아카이브 — 영상(mp4)·이미지(webp)는 캐시에 쌓지 않고 브라우저가
     직접 Range 로 받아 바로 재생·표시합니다(큰 파일·구간 이동이 끊기지 않게) */
  if (url.pathname.indexOf('/ceo/assets/video/') === 0) return;
  if (url.pathname.indexOf('/ceo/assets/media/') === 0) return;

  const isDoc = req.mode === 'navigate' || url.pathname === '/ceo/' || /\.html$/.test(url.pathname);

  if (isDoc) {
    /* 화면은 네트워크 우선, 끊기면 마지막 껍데기로 */
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const cp = res.clone();
            caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('/ceo/index.html')).then((m) => m || caches.match('/ceo/')))
    );
    return;
  }

  /* 정적 자산은 캐시 우선 */
  e.respondWith(
    caches.match(req).then((m) => m || fetch(req).then((res) => {
      if (res && res.ok) {
        const cp = res.clone();
        caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
      }
      return res;
    }).catch(() => m))
  );
});
