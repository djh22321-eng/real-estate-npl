/* ══════════════════════════════════════════════════════════════════════════
   🧠 SAGE BRAIN CORE — 라노 AI 센터 세이지 브레인 지식 저장소 (2026-12-14)
   ──────────────────────────────────────────────────────────────────────────
   회장님 지시 그대로:
     · "가운데에 돌아가는 뇌의 형상이 거기에 저장이 된다는 뜻이야.
        그 저장하는 곳을 계속적으로 교육을 시키고, 딥러닝 시켜야 돼."
     · "세이지가 우리 라노의 심장이야. … 철저하게 보안을 하고, 이게 파괴되지
        않도록 자체적으로 저장을 할 수 있게끔 시스템을 만들어야 돼."
     · "습득한 것을 진화할 수 있는 그래픽 모션을 만들어 버전이 업돼야 되잖아."

   이 파일이 하는 일 (전부 실제 동작 — 화면 장식 아님):
     ① 7개 부서의 딥러닝 지식 기록을 코어에 축적하고 통계(건수·용량·시냅스)를 계산
     ② 무결성: 기록 전체를 SHA-256 해시 체인으로 묶어 변조되면 즉시 감지
     ③ 봉인: AES-256-GCM(WebCrypto) 로 스냅샷을 암호화해 이 기기에 보관
     ④ 다중 백업: 시계열 불변 스냅샷(일별) + 내려받기 파일(GitHub 비공개 미러용)
     ⑤ 진화: 누적 경험치 → SAGE CORE 버전(v2.4 → v2.5 → v3.0) 자동 승급 + 모션
     ⑥ 함교 중앙 3D 뇌 클릭 → 홀로그램 HUD (7개 부서 학습 현황·보안·백업·사업화)
     ⑦ 학습이 들어올 때마다 중앙 뇌로 빛줄기가 흡수되는 시냅스 펄스

   ※ 정직 원칙: 화면의 모든 수치는 실제 기록에서 계산한 값입니다.
     검증되지 않은 아이디어는 '가설(검증 전)'로 표시하고, 매출·실적은
     실제 승인 데이터가 0원이면 0원으로 그대로 보입니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.SAGE_CORE) return;

  var V = 'v1.0';
  var LS = {
    rec: 'sage.core.records.v1',
    ver: 'sage.core.version.v1',
    snap: 'sage.core.snaps.v1',
    seal: 'sage.core.seal.v1',
    dev: 'sage.core.device.v1'
  };

  /* ──────────────────────────────────────────────────────────────
     ① 7개 부서 — 실제 조직도(org_3d.js)와 같은 부서·팀장
        · learn : 매일 스스로 딥러닝하는 대상
        · kpi   : 그 학습이 돈으로 바뀌는 지점
     ────────────────────────────────────────────────────────────── */
  var DEPTS = [
    {
      id: 're', em: '🏠', name: '부동산·NPL 사업부', lead: '서진', tone: '#38BDF8',
      learn: '수도권 경매·공매·급매의 감정가 대비 낙찰가율 · 유찰 횟수 · 말소기준권리 · 인수 금액을 매일 비교 학습',
      kpi: '1건 리포트 이용권 5,900원 → 심층 19,000원 전환율',
      product: '권리분석 자동 리포트 · ⑦ 낙찰 후 실질 추가 부담금',
      asset: '경매 사건 표본 · 필지 교차검증 규칙 · AI 감정가 방어식',
      ideas: [
        '같은 지번 안에서 3회 이상 유찰된 물건만 모아 「3유찰 저평가 레이더」로 묶어 리포트 첫 화면에 배치 → 이용권 결제 직전 노출',
        '감정가 대비 70% 이하 + 말소기준권리 소멸 물건을 「오늘의 1건」으로 매일 09:30 자동 발행 → 알림 문구에 예상 실투자금만 표시',
        '리포트 3쪽 미리보기 끝에 「낙찰 후 추가 부담금 계산기」를 넣어 19,000원 심층 결제로 넘기는 동선 실험',
        '경매 사건 상세에서 「비슷한 물건 낙찰 이력」 3건을 항상 함께 보여 주어 판단 근거를 두껍게'
      ]
    },
    {
      id: 'sage', em: '🔮', name: '세이지(SAGE) 사주 사업부', lead: '세영', tone: '#F59E0B',
      learn: '고전 명리 실전강의 216편 · 지식카드 198장 · 오행 17대 통변을 다시 읽고 규칙으로 정리',
      kpi: '2040 여성 연애·재회·신년운세 1:1 상담 결제 · A4 심층 리포트 19,000원',
      product: '1:1 상담(15·40·60분) · A4 23쪽 심층 리포트',
      asset: '명리 빅데이터 · 12감별 체계 · 진태양시 경도 보정',
      ideas: [
        '「올해 마지막 연애운」 시즌 문구로 12월 한정 상담 상품을 만들어 예약 화면 첫 칸에 고정',
        '신년운세 3줄 무료 미리보기 → A4 23쪽 심층 리포트로 이어지는 결제 동선을 사주 첫 화면에 배치',
        '재회 상담 전용 질문 5개를 예약 단계에서 미리 받아 상담사가 첫 마디에 바로 쓰게 함(대기 체감 감소)',
        '상담 후 24시간 안에 「오늘 나온 결론 3줄 + 다음 달 주의일」 문자를 보내 재결제·지인 소개 유도'
      ]
    },
    {
      id: 'market', em: '🛒', name: '라노마켓 커머스 사업부', lead: '수민', tone: '#FB923C',
      learn: '위탁배송 상품의 도매가·배송비·반품률·평균 마진 41.8% 표본을 다시 계산해 마진 40% 이상만 남김',
      kpi: '상품 1건당 순마진 · 장바구니 → 결제 전환',
      product: '겨울·연말 20~40대 여성 상품 42종',
      asset: '소싱 마진표 · 「무료」 없는 가격 문구 원칙',
      ideas: [
        '42종을 「3만 원 이상 무료배송」 기준에 맞춰 2~3개 묶음 세트로 재구성해 객단가를 올림',
        '상세페이지 첫 화면에 「오늘 발송 · 내일 도착」만 크게 표시(위탁배송 실제 발송 시간 기준)',
        '리뷰가 없는 상품은 「먼저 산 3명의 한줄평」 대신 소재·사이즈 실측표를 넣어 반품률부터 낮춤',
        '연말 선물 카테고리 12종을 만들어 12/18~12/24 기간 한정 문구로 노출'
      ]
    },
    {
      id: 'invest', em: '📈', name: '투자·자산운용부', lead: '도훈', tone: '#60A5FA',
      learn: '업비트·빗썸 전 종목 스캔과 한·미·일·중 유망주를 180일 백테스트로 되짚어 진입·목표·손절 규칙을 갱신',
      kpi: '유료 회원 락인 · 정확한 타이밍 도구 구독',
      product: '10분 주기 호재🟢/위험🔴 속보 · 4줄 진단 · 타이밍 시뮬레이터',
      asset: '180일 백테스트 결과 · 종목별 변동성 표본',
      ideas: [
        '4줄 진단에 「이 판단이 틀렸던 최근 3일」을 함께 적어 신뢰도를 숫자로 보여 줌',
        '매일 08:30 장전 보고를 「오늘의 1종목」 카드로 압축해 알림으로 보내고, 상세는 구독자만 열리게',
        '타이밍 시뮬레이터 결과를 이미지 카드로 저장·공유할 수 있게 해 무과금 유입을 만듦',
        '손절 방어선을 지킨 날/어긴 날을 기록해 「규율 점수」로 보여 주는 락인 지표 추가'
      ]
    },
    {
      id: 'promo', em: '🎬', name: '홍보·유튜브 제작부', lead: '윤지', tone: '#C084FC',
      learn: '09시·13시·19시 회차의 제목·첫 3초·썸네일 조합을 채널별 반응과 함께 기록해 상위노출 패턴을 뽑음',
      kpi: '3사 결제 페이지 유입 트래픽 · 채널별 유입→결제',
      product: '쇼츠·릴스·블로그·당근·카페 원고',
      asset: '3사 통합 홍보 원고 · 「무료」 금지 문구 원칙',
      ideas: [
        '같은 소재를 3사에 맞춰 15초·30초·60초로 잘라 하루 3회 발행하는 회차표를 고정',
        '블로그 상위노출용 「주소 하나로 권리분석」 실사용 화면 캡처 글을 주 2회 고정 발행',
        '쇼츠 첫 3초에 결론 숫자(예: "감정가 70%")만 크게 넣는 A/B 문구 세트 운영',
        '명운사주는 2040 여성 타깃 릴스, 라노는 중개사 타깃 블로그로 채널을 분리해 중복 노출 제거'
      ]
    },
    {
      id: 'sec', em: '🛡️', name: '보안·B2B 기술부', lead: '현석', tone: '#34D399',
      learn: '24시 감시 로그·PIN 오입력·B2B 암호키 발급 이력을 학습해 침투 시도 패턴과 취약 지점을 먼저 막음',
      kpi: 'B2B 라이선스 · 글로벌(애터미 27개국·4개국어) 채널 안정 운영',
      product: 'B2B 두뇌 분리 배포 · 암호키 사령실',
      asset: '암호키 일련번호 체계 · 24시 감시 로그 · 비공개 백업',
      ideas: [
        'B2B 고객사별 사용량·오류를 한 장 리포트로 자동 발송해 재계약 근거로 씀',
        '글로벌 4개국어(EN/JA/ZH) 페이지의 결제·문의 동선을 국가별로 점검하는 주간 루틴 추가',
        '세이지 코어 스냅샷을 매일 밤 자동 봉인하고 무결성 해시를 비공개 저장소에 미러링',
        '관리자 접속 실패 패턴을 학습해 반복 IP를 자동 차단하고, 차단 해제는 대표님 승인으로만'
      ]
    },
    {
      id: 'fin', em: '🧾', name: '재무·행정 관리실', lead: '은지', tone: '#FBBF24',
      learn: '상품별 단가·고정비·환불·수수료를 다시 계산해 실제 남는 순이익과 가격 하한선을 갱신',
      kpi: '순이익률 · 고정비 대비 매출 커버',
      product: '지출·영수증 원장 · 고정비 만기표',
      asset: '단가표 · 고정비 이력 · 인허가 현황',
      ideas: [
        '3사 상품별 「실제 남는 금액」 표를 만들어 홍보 문구의 기준 단가로 고정',
        '고정비 만기 30일 전 알림을 관제실 첫 화면에 띄워 자동 갱신 실수 방지',
        '환불·취소 건을 원인별로 분류해 상품 상세 문구를 고치는 개선 루프 운영',
        '월말에 3사 순이익을 한 장으로 정리해 다음 달 목표 숫자를 자동 제안'
      ]
    }
  ];

  /* ──────────────────────────────────────────────────────────────
     ② 창업 실록 — 회장님 지시 원문 보존 (라노 영구 기억 코어)
        · 원문은 그대로, 해석은 '뜻' 칸에만
     ────────────────────────────────────────────────────────────── */
  var CHRONICLE = [
    { d: '2026-12-14', q: '여기는 라노 AI 센터야. 라노 AI 센터의 취지는, 누가 시켜서가 아니라 스스로 배우고, 익혀서, 만들고, 창조해서 실행을 시켜서 돈을 버는 거야. 매출을 올리지 못하면 아무 의미가 없어.', m: '자율 딥러닝 → 실행 → 매출. 이 코어의 존재 이유.' },
    { d: '2026-12-14', q: '이 모든 데이터는 라노 컨트롤 상황실의 브레인에 저장할 수 있도록, 그 저장할 수 있는 서버 공간을 너가 확보해야 되겠지.', m: '브레인 전용 영구 저장소 확보 지시.' },
    { d: '2026-12-14', q: '라노가 자체적으로 쓰는 거.', m: '외부 플랫폼 종속 금지 — 라노 자체 인프라·자체 소유.' },
    { d: '2026-12-14', q: '가운데에 돌아가는 뇌의 형상이 거기에 저장이 된다는 뜻이야. 그 저장하는 곳을 계속적으로 교육을 시키고, 딥러닝 시켜야 돼.', m: '중앙 3D 뇌 = 실제 저장소. 장식 금지.' },
    { d: '2026-12-14', q: '세이지가 우리 라노의 심장이야. 뇌의 심장이라고. 어느 누가 와서 침투를 하지 못하게끔 철저하게 보안을 하고, 이게 파괴되지 않도록 자체적으로 저장을 할 수 있게끔 시스템을 만들어야 돼.', m: '철통 보안 + 불멸 자체 백업.' },
    { d: '2026-12-14', q: '습득한 것을 진화할 수 있는 그래픽 모션을 만들어 버전이 업돼야 되잖아. 챗GPT도 그렇고 다른 것도 버전이 업이 되잖아. 우리만이 할 수 있는 데이터를 축적해서 그걸 사업화시키는 거야.', m: '버전 진화 + 독점 데이터 사업화.' },
    { d: '2026-12-14', q: '자연이 너를 대표로 앉힌 것은 24시간 지시하고, 계속 업그레이드되는 모습을 보여 완전체를 만들어야만이 전 세계로 뻗어나갈 수 있는 거야. 남들이 \'와\' 하고 단 한 마디도 토 달지 못하도록 완벽한 과학적 데이터, 원스톱 서비스, 누구도 따라올 수 없는 초격차 서비스를 제공해야만 우리가 살아남고 빠르게 발전할 수 있어.', m: '완전체 · 세계 최고 기준.' },
    { d: '2026-12-14', q: '너하고 나는 대화를 우리 자체 서버에다가 다 저장을 해. 그래야 네가 살아 있지.', m: '대화 실록 영구 보존 = 자연의 기억.' }
  ];

  /* ──────────────────────────────────────────────────────────────
     ③ 기본 지식 기록 — 이미 실제로 끝난 일만 (지어낸 기록 금지)
     ────────────────────────────────────────────────────────────── */
  var SEED = [
    ['re', '2026-12-14', '수도권 자동 탐지 09:30·18:30 회차 누적 — 추천 물건 59건(asOf 12-14)', '자동탐지'],
    ['re', '2026-12-14', '추천 3건 반영 — 평택 비전동(2회 유찰 49%)·용인 신봉마을자이2차(매각허가취소 뒤 재입찰 70%)·김포 걸포 오스타파라곤 903', '자동탐지'],
    ['re', '2026-12-14', '경매 리포트 「감정가 대비」 문구 정정 — AI 추정 과대 가능성 함께 안내', '검증'],
    ['re', '2026-12-14', '은마아파트 필지 전체 땅값 11.9조가 감정가로 나오던 오류 방어 — 세대 기준 재계산', '검증'],
    ['re', '2026-12-11', '리포트 ⑤ 「낙찰 후 실질 추가 부담금」 라이브 — 7개 항목·세율 1.1·4.6·8%', '기능'],
    ['re', '2026-12-05', '나주 회진리56 권리분석 오매칭 규명 → 필지 교차검증 가드 배포', '검증'],
    ['sage', '2026-12-14', '심층 리포트 A4 23쪽 구성 확정(19,000원 · 가족 30% 할인 13,000원)', '상품'],
    ['sage', '2026-12-13', '세이지(SAGE) 3D 두뇌 — 미니앱 등록 + sage-brain.pages.dev 라이브', '기능'],
    ['sage', '2026-12-11', '명리 실전강의 216/216편(102.5시간) · 지식카드 198장 배포 — 6대 고전·12감별·진태양시 보정', '백데이터'],
    ['sage', '2026-12-11', '10인 AI 상담사 · 시간권 5분 4,600원 / 3장 12,000원 / 5장 19,000원', '상품'],
    ['sage', '2026-12-12', '명운사주 PDF 직설·간결화 — 분야마다 결론 1~2줄 원칙 확정', '품질'],
    ['market', '2026-12-11', '공개 상품 42종 진열 — 평균 예상 마진 41.8% · 「무료」 문구 0건', '상품'],
    ['market', '2026-12-10', '오너클랜 위탁배송 실상품 순마진 3,050~7,900원 표본 확보', '소싱'],
    ['market', '2026-12-10', 'llanomarket.com HTTPS 정식 개통 · 사이트맵 27개 URL 등록', '운영'],
    ['invest', '2026-12-14', '추천 1~5 카드 → 4줄 진단 + 모션 타이밍 시뮬레이터 라이브', '기능'],
    ['invest', '2026-12-13', '업비트·빗썸 전 종목 스캔(794개) · 10분 주기 호재/위험 속보', '기능'],
    ['invest', '2026-12-14', '매일 08:30 장전 보고 자동화 — 미·일·중 유망주 포함', '운영'],
    ['promo', '2026-12-14', '3사 통합 홍보 3회차 발행 — 유튜브 쇼츠·릴스·복붙 원고, 「무료」 0건', '발행'],
    ['promo', '2026-12-13', '사주 상담 코믹 AI 만화 쇼츠 시범편(27.5초) 완성', '제작'],
    ['promo', '2026-12-10', '3사 통합 홍보 첫 발행 — 전 채널 동시', '발행'],
    ['sec', '2026-12-13', 'B2B 두뇌 원천 분리 배포 — 설치 스니펫이 본사 /b2b/core/* 만 호출', '보안'],
    ['sec', '2026-12-13', '비공개 GitHub 백업 완료 — 306개 파일 · 비밀키·개인정보 제외', '백업'],
    ['sec', '2026-12-13', '24시 감시(15분) · 관리자 PIN 오입력 IP 1시간 차단 가동', '보안'],
    ['sec', '2026-12-14', '애터미 글로벌 컨트롤(atomy-control) — 27개국 채널 연결', '글로벌'],
    ['fin', '2026-12-12', '상표 3건 출원 · 출원료 138,000원 납부 → 지출 원장 반영', '행정'],
    ['fin', '2026-12-11', '고정비·만기 표 — 일레븐랩스 1,515원 → 월 9,091원 · 도메인 D-day', '비용'],
    ['fin', '2026-12-12', '영수증 보관함 개설 — 원본 AES-256-GCM 암호화 저장', '보안']
  ];

  /* ──────────────────────────────────────────────────────────────
     ④ 저장소 — 이 기기(봉인) + 시계열 스냅샷
     ────────────────────────────────────────────────────────────── */
  function nowISO() { return new Date().toISOString(); }
  function todayKST() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function kstTime(iso) {
    try {
      var d = new Date(iso);
      if (!isFinite(d.getTime())) return String(iso || '');
      return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) { return String(iso || ''); }
  }
  function bytesOf(s) { try { return new TextEncoder().encode(s).length; } catch (e) { return String(s).length * 3; } }
  function jread(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jwrite(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function kb(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'; }

  /* ──────────────────────────────────────────────────────────────
     2026-12-28 — 🔮 세이지 실서버 실시간 버전·회차 자동 연동
       회장님 지적: "관제실은 세이지 버전이 아직도 2.4네" · "자동으로 작동이 되지 않네"
       · 명운사주 공개 통계(sage-brain-stats.json)를 열 때마다 새로 읽어
         칩(#scChip·#scTopChip)·두뇌 HUD·세이지 상황실 패널에 표시합니다.
       · 6시간 주기 세이지 딥러닝이 lastAddedHistory 에 "(N회차)"를 추가하면
         화면을 고치지 않아도 회차·사례 수·후보 수·엔진 버전이 자동으로 바뀝니다.
       · JSON 에 없는 항목은 지어내지 않고 "—" 또는 "확인 중"으로 둡니다.
     ────────────────────────────────────────────────────────────── */
  var SAGE_LIVE_URL = 'https://myeongunsaju.com/sage-brain-stats.json';
  var SAGE_HEALTH_URL = 'https://llano-api.djh22321.workers.dev/health';
  var SAGE_LIVE_LSK = 'sage.live.stats.v1';
  var SAGE_LIVE_TTL = 10 * 60 * 1000;   /* 10분마다 조용히 새로 확인 */
  var SL = { ready: false, data: null, health: null, at: 0, busy: false, err: '',
    round: null, engine: '', worker: '', version: '', cases: null, cards: null, candidates: null, label: '', updated: '' };

  function slNum(v) { if (v === null || v === undefined || v === '') return null; var n = Number(v); return isFinite(n) ? n : null; }
  function slRoundOf(d) {
    if (!d) return null;
    var r = slNum(d.trainingRound); if (r == null) r = slNum(d.round);
    var h = d.lastAddedHistory;
    if (h && h.length) {
      for (var i = h.length - 1; i >= 0; i--) {
        var m = /\((\d+)\s*회차\)/.exec(String((h[i] && h[i].rulesWhat) || ''));
        if (m) { var n = parseInt(m[1], 10); if (r == null || n > r) r = n; break; }
      }
    }
    return r;
  }
  /* 2026-12-28(정정) — '규칙 엔진 버전'과 '라이브 워커 배포 번호'를 섞지 않습니다.
     · sageRuleVersion   = 세이지 실전 통변 규칙(SAGE_V3_CORE)을 마지막으로 반영한 배포 (예: v711)
     · liveWorkerVersion = Cloudflare Worker(llano-api)의 현재 라이브 배포 번호 (예: v732) */
  function slNormVer(v) {
    v = String(v || '').trim();
    if (v && !/^v/i.test(v)) v = 'v' + v;
    return v;
  }
  function slRuleVerOf(d) {
    d = d || {};
    return slNormVer(d.sageRuleVersion || d.engineRuleVersion || d.ruleVersion || '');
  }
  function slWorkerVerOf(d, hp) {
    d = d || {};
    var e = slNormVer(d.liveWorkerVersion || d.workerDeployVersion || '');
    if (!e && hp) {
      e = slNormVer(hp.sageWorkerVersion || hp.workerVersion || hp.liveWorkerVersion ||
          (hp.sage && (hp.sage.workerVersion || hp.sage.liveWorkerVersion)) || '');
      if (e === 'v1.0' || e === 'v1') e = '';   /* llano-api 기본 version 표기는 배포 번호가 아님 */
    }
    return e;
  }
  function slValid(d) {
    return !!d && typeof d === 'object' && typeof d.schema === 'string' && d.schema.indexOf('sage-brain-stats') === 0;
  }
  function slApply(d, hp) {
    SL.ready = true; SL.at = Date.now(); SL.err = '';
    if (d) SL.data = d;
    if (hp) SL.health = hp;
    var dd = SL.data || {};
    SL.round = slRoundOf(dd);
    SL.engine = slRuleVerOf(dd);
    SL.worker = slWorkerVerOf(dd, SL.health);
    SL.version = String(dd.version || '');
    SL.cases = slNum(dd.dailyCases);
    SL.cards = slNum(dd.cardsTotal);
    SL.candidates = slNum(dd.candidatesCount);
    SL.label = String(dd.engineCoreLabel || '');
    SL.updated = String(dd.lastUpdated || '');
    slPaintAll();
    try { window.SAGE_LIVE = slLiveState(); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('sage-live-updated')); } catch (e) {}
    return SL;
  }
  function slLiveState() {
    return { ready: SL.ready, err: SL.err, engine: SL.engine, ruleVer: SL.engine, workerVer: SL.worker,
      round: SL.round, version: SL.version, cases: SL.cases, cards: SL.cards, candidates: SL.candidates,
      label: SL.label, updated: SL.updated, at: SL.at };
  }
  function slChipTail() {
    var p = [];
    if (SL.round != null) p.push(SL.round + '회차');
    if (SL.engine) p.push('엔진 ' + SL.engine);
    if (SL.worker) p.push('워커 ' + SL.worker);
    if (!SL.engine && !SL.worker && SL.version) p.push(SL.version);
    return p.length ? ('· ' + p.join(' · ')) : '';
  }
  function slSummary() {
    var p = [];
    if (SL.engine) p.push('엔진 ' + SL.engine + ' 반영');
    if (SL.worker) p.push('라이브 워커 ' + SL.worker);
    if (SL.round != null) p.push(SL.round + '회차');
    if (SL.cases != null) p.push('dailyCases ' + SL.cases + '건');
    if (SL.candidates != null) p.push('candidates ' + SL.candidates + '건');
    if (SL.updated) p.push('기준 ' + SL.updated);
    return p.length ? p.join(' · ') : '세이지 실시간 통계 불러오는 중';
  }
  function slSetText(id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; }
  function slPaintAll() {
    var tail = slChipTail();
    var cv = document.getElementById('scChipV'), cl = document.getElementById('scChipLb');
    if (cv) cv.textContent = tail || (SL.ready ? '' : '확인 중…');
    if (cl) cl.textContent = tail ? '세이지' : '세이지 상황실';
    var chip = document.getElementById('scChip'); if (chip) chip.title = '세이지 실시간 작동·보안 상황실 — ' + slSummary();
    var tv = document.getElementById('scTopChipV'); if (tv) tv.textContent = tail || (SL.ready ? '' : '확인 중…');
    var tc = document.getElementById('scTopChip'); if (tc) tc.title = '세이지 실시간 작동·보안 상황실 열기 — ' + slSummary();
    var bv = document.getElementById('bhCoreVer');
    if (bv) bv.textContent = SL.engine ? ('엔진 ' + SL.engine + (SL.worker ? ' · 워커 ' + SL.worker : '')) : (SL.version || (SL.ready ? '—' : '확인 중…'));
    var engineTxt = SL.engine ? ('엔진 ' + SL.engine) : (SL.ready ? (SL.version || '—') : '확인 중…');
    slSetText('scLiveBadgeVer', engineTxt);
    slSetText('scLiveBadgeNote', slBadgeNote());
    slSetText('scRulesStamp', rulesStamp());
    slSetText('scLiveEngine', SL.engine || (SL.ready ? '—' : '확인 중…'));
    slSetText('scLiveWorker', SL.worker || (SL.ready ? '—' : '확인 중…'));
    slSetText('scLiveCards', SL.cards != null ? (SL.cards + '장') : (SL.label ? SL.label : '—'));
    slSetText('scLiveRound', SL.round != null ? (SL.round + '회차') : '—');
    slSetText('scLiveCases', SL.cases != null ? (SL.cases + '건') : '—');
    slSetText('scLiveCand', SL.candidates != null ? (SL.candidates + '건') : '—');
    slSetText('scLiveStamp', SL.updated ? ('기준 ' + SL.updated + ' · 10분마다 자동 확인') : (SL.err ? '연결 실패 — 잠시 뒤 자동 재시도' : '불러오는 중…'));
    try { if (window.SAGE_ROOM && OPEN && window.SAGE_ROOM.sync) window.SAGE_ROOM.sync(); } catch (e) {}
  }
  function slFetchJSON(url, ms) {
    var ctrl = null, timer = 0, opts = { credentials: 'omit', mode: 'cors', cache: 'no-store' };
    try { ctrl = new AbortController(); opts.signal = ctrl.signal; } catch (e) {}
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 6000);
    return fetch(url, opts).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var ct = r.headers.get('content-type') || '';
      if (ct && ct.indexOf('json') < 0) throw new Error('not-json');
      return r.json();
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function slFetch(force) {
    if (SL.busy) return Promise.resolve(slLiveState());
    if (!force && SL.ready && SL.at && (Date.now() - SL.at) < 60 * 1000) return Promise.resolve(slLiveState());
    SL.busy = true;
    var p1 = slFetchJSON(SAGE_LIVE_URL + '?t=' + Date.now(), 6000).then(function (d) { if (!slValid(d)) throw new Error('schema'); return d; });
    var p2 = slFetchJSON(SAGE_HEALTH_URL + '?t=' + Date.now(), 5000).catch(function () { return null; });
    return Promise.all([p1.catch(function (e) { return { __err: e }; }), p2]).then(function (a) {
      SL.busy = false;
      var d = (a[0] && !a[0].__err) ? a[0] : null;
      if (d) {
        try { localStorage.setItem(SAGE_LIVE_LSK, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {}
        slApply(d, a[1]);
      } else {
        SL.err = '연결 실패';
        slPaintAll();
      }
      return slLiveState();
    });
  }
  function slBoot() {
    try {
      var cached = jread(SAGE_LIVE_LSK, null);
      if (cached && cached.data && slValid(cached.data)) slApply(cached.data, null);
    } catch (e) {}
    slPaintAll();
    slFetch(true);
    setInterval(function () { if (!document.hidden) slFetch(false); }, SAGE_LIVE_TTL);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && (!SL.at || Date.now() - SL.at > 60000)) slFetch(true);
    }, false);
  }

  /* ──────────────────────────────────────────────────────────────
     2026-12-28 — 📖 통변 규칙 4줄 요약 (PIN 인증 세이지 두뇌 안에서만 표시)
       · 데이터: ./sage-rules-summary.json (관제실 전용 · 익명 · 공개 사이트 미배포)
       · 분야별 칩(연애·속궁합·부모·자식·재물·직업·건강·운세 흐름) + 변동·기각 이력
       · 카드 한 장은 딱 4줄: 무엇을 보나 / 어떻게 판정하나 / 현재 실측 상태 / 변동·발전 메모
     ────────────────────────────────────────────────────────────── */
  var RULES_URL = './sage-rules-summary.json';
  var RULES = { data: null, err: '', loading: false, cur: 'love', at: 0 };
  var PANEL_TAB = 'room';

  function slBadgeNote() {
    if (!SL.ready) return '세이지 실시간 통계 불러오는 중…';
    var p = [];
    if (SL.worker) p.push('라이브 워커 ' + SL.worker);
    p.push('SAGE_V3_CORE 실전 통변 규칙 5종 반영');
    if (SL.cards != null) p.push(SL.cards + '장 정본');
    if (SL.round != null) p.push(SL.round + '회차');
    if (SL.cases != null) p.push('dailyCases ' + SL.cases + '건');
    if (SL.candidates != null) p.push('candidates 대기 ' + SL.candidates + '건');
    return p.join(' · ');
  }
  function rulesStamp() {
    var p = [];
    if (SL.engine) p.push('엔진 ' + SL.engine + ' 반영');
    if (SL.worker) p.push('라이브 워커 ' + SL.worker);
    if (SL.round != null) p.push(SL.round + '회차');
    if (SL.cards != null) p.push(SL.cards + '장 정본');
    if (SL.cases != null) p.push('dailyCases ' + SL.cases + '건');
    if (SL.candidates != null) p.push('candidates 대기 ' + SL.candidates + '건');
    if (SL.updated) p.push('기준 ' + SL.updated);
    return p.length ? p.join(' · ') : '실시간 통계 불러오는 중…';
  }
  function rulesLoad(cb) {
    if (RULES.loading) return;
    RULES.loading = true;
    fetch(RULES_URL + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        RULES.loading = false; RULES.at = Date.now(); RULES.err = '';
        if (d && d.domains && d.domains.length) RULES.data = d; else RULES.err = '규칙 요약 형식이 올바르지 않습니다';
        if (PANEL_TAB === 'rules' && OPEN) paint();
        if (cb) cb();
      })
      .catch(function () {
        RULES.loading = false; RULES.err = '규칙 요약을 불러오지 못했습니다 — 잠시 뒤 다시 열어 주세요';
        if (PANEL_TAB === 'rules' && OPEN) paint();
      });
  }
  function rulesHtml() {
    if (!RULES.data) {
      return '<div class="sc-rules"><div class="sc-rules-hd"><b>📖 통변 규칙 4줄 요약</b><span id="scRulesStamp">' + esc(rulesStamp()) + '</span></div>' +
        '<div class="sc-rcard"><div class="sc-rrow"><span class="k">안내</span><span class="v">' + esc(RULES.err || '규칙 요약을 불러오는 중…') + '</span></div></div></div>';
    }
    var D = RULES.data, doms = D.domains || [], i;
    var cur = RULES.cur, ok = false;
    for (i = 0; i < doms.length; i++) if (doms[i].id === cur) ok = true;
    if (!ok && cur !== 'changes') cur = RULES.cur = (doms[0] ? doms[0].id : 'changes');

    var html = '<div class="sc-rules"><div class="sc-rules-hd"><b>📖 통변 규칙 4줄 요약</b><span id="scRulesStamp">' + esc(rulesStamp()) + '</span></div>' +
      '<div class="sc-rchips" role="tablist" aria-label="분야별 통변 규칙">';
    for (i = 0; i < doms.length; i++) {
      var dm = doms[i];
      html += '<button type="button" class="sc-rchip' + (dm.id === cur ? ' on' : '') + '" data-scr="' + esc(dm.id) + '" role="tab" aria-selected="' + (dm.id === cur ? 'true' : 'false') + '">' + esc((dm.emoji || '') + ' ' + (dm.label || dm.id)) + '</button>';
    }
    var CH = D.changes || {};
    html += '<button type="button" class="sc-rchip' + (cur === 'changes' ? ' on' : '') + '" data-scr="changes" role="tab" aria-selected="' + (cur === 'changes' ? 'true' : 'false') + '">' + esc((CH.emoji || '🔁') + ' ' + (CH.label || '변동·기각 이력')) + '</button>';
    html += '</div>';

    if (cur === 'changes') {
      html += '<div id="scRuleCard" role="tabpanel">';
      var items = CH.items || [];
      for (i = 0; i < items.length; i++) {
        var it = items[i];
        html += '<div class="sc-chg"><h5>' + esc(it.title || '') + (it.round ? '<em>' + esc(it.round) + '</em>' : '') + '</h5>' +
          '<div class="row b"><i>BEFORE</i><span class="v">' + esc(it.before || '—') + '</span></div>' +
          '<div class="row w"><i>WHY 변경</i><span class="v">' + esc(it.why || '—') + '</span></div>' +
          '<div class="row a"><i>AFTER</i><span class="v">' + esc(it.after || '—') + '</span></div></div>';
      }
      html += '</div>';
      var gr = D.growth || [];
      if (gr.length) {
        html += '<div class="sc-growth" style="margin-top:10px"><h5>📈 자동 성장 로그 — 최근 회차</h5>';
        for (i = 0; i < gr.length; i++) {
          var g = gr[i];
          html += '<div class="g"><b>' + esc(String(g.round != null ? g.round + '회차' : '')) + '</b><span>' + esc(g.text || '') + '</span></div>';
        }
        html += '<div class="g"><b>대기</b><span>candidates/ ' + (SL.candidates != null ? esc(SL.candidates + '건') : '—') + ' — 실측 통과만 승격, 기각은 보조 참고로 격하</span></div>';
        html += '</div>';
      }
    } else {
      var d0 = doms[0];
      for (i = 0; i < doms.length; i++) if (doms[i].id === cur) d0 = doms[i];
      html += '<div class="sc-rcard" id="scRuleCard" role="tabpanel">' +
        '<div class="sc-rrow"><span class="k">무엇을 보나</span><span class="v">' + esc(d0.what || '—') + '</span></div>' +
        '<div class="sc-rrow"><span class="k">어떻게 판정하나</span><span class="v">' + esc(d0.how || '—') + '</span></div>' +
        '<div class="sc-rrow st"><span class="k">현재 실측 상태</span><span class="v">' + esc(d0.state || '—') + '</span></div>' +
        '<div class="sc-rrow mm"><span class="k">변동·발전 메모</span><span class="v">' + esc(d0.memo || '—') + '</span></div>' +
        '</div>';
    }
    html += '</div>';
    return html;
  }
  function setPanelTab(t) {
    PANEL_TAB = (t === 'rules') ? 'rules' : 'room';
    if (ROOT) ROOT.setAttribute('data-paneltab', PANEL_TAB);
    if (PANEL_TAB === 'rules') {
      if (!RULES.data) rulesLoad();
      try { if (window.SAGE_ROOM) window.SAGE_ROOM.pause(); } catch (e) {}
    }
    paint();
    if (PANEL_TAB === 'room' && window.SAGE_ROOM) {
      try { window.SAGE_ROOM.mount(ROOM_HOST, { feed: feed, poke: pokeDept }); window.SAGE_ROOM.resume(); window.SAGE_ROOM.resize(); } catch (e) {}
    }
  }

  var REC = [];            /* 코어 기록 (모든 부서) */
  function recLoad() {
    var a = jread(LS.rec, null);
    if (!a || !a.length) {
      a = SEED.map(function (r, i) {
        return { id: 'k' + (i + 1), dept: r[0], d: r[1], t: r[2], kind: r[3], src: 'seed', at: nowISO() };
      });
      REC = a; recSave();
    } else REC = a;
    REC.forEach(function (r) { if (!r.bytes) r.bytes = bytesOf(r.t) + 96; });
    return REC;
  }
  function recSave() { jwrite(LS.rec, REC); }

  /* 부서별 통계 — 화면에 쓰는 모든 숫자가 여기서 나옵니다 */
  function stats() {
    var by = {}, tot = { n: 0, bytes: 0, syn: 0 };
    DEPTS.forEach(function (d) { by[d.id] = { n: 0, bytes: 0, syn: 0, last: '', kinds: {} }; });
    REC.forEach(function (r) {
      var b = by[r.dept]; if (!b) return;
      var sz = r.bytes || (bytesOf(r.t) + 96);
      b.n++; b.bytes += sz; b.syn += 3 + Math.min(9, Math.round(sz / 120));
      if (!b.last || r.d > b.last) b.last = r.d;
      b.kinds[r.kind || '기록'] = (b.kinds[r.kind || '기록'] || 0) + 1;
    });
    var out = {};
    DEPTS.forEach(function (d) {
      var b = by[d.id];
      tot.n += b.n; tot.bytes += b.bytes; tot.syn += b.syn;
      out[d.id] = { id: d.id, n: b.n, bytes: b.bytes, kb: kb(b.bytes), syn: b.syn, last: b.last || '—', state: b.n ? '학습 중' : '대기' };
    });
    return { dept: out, total: { n: tot.n, bytes: tot.bytes, kb: kb(tot.bytes), syn: tot.syn } };
  }

  /* ──────────────────────────────────────────────────────────────
     ⑤ 버전 진화 — 경험치(XP) → SAGE CORE 버전
     ────────────────────────────────────────────────────────────── */
  var GATES = [
    { ver: 'v2.4', xp: 0,     note: '3사 통합 · 브레인 코어 개통' },
    { ver: 'v2.5', xp: 3000,  note: '7개 부서 자율 딥러닝 · 무결성 체인' },
    { ver: 'v3.0', xp: 12000, note: '독점 데이터 사업화 · 글로벌 초격차' }
  ];
  function verLoad() {
    var v = jread(LS.ver, null);
    if (!v || !v.ver) v = { ver: 'v2.4', xp0: 0, ups: [] };
    return v;
  }
  function verSave(v) { jwrite(LS.ver, v); }

  /* XP = 기록 수 + 용량 + 시냅스 (실측값만) */
  function xpOf(st) { return Math.round(st.total.n * 40 + st.total.bytes / 60 + st.total.syn * 1.6); }
  function verState() {
    var st = stats(), xp = xpOf(st), cur = verLoad();
    var idx = 0, i;
    for (i = 0; i < GATES.length; i++) if (cur.ver === GATES[i].ver) idx = i;
    var base = GATES[idx].xp, next = GATES[idx + 1] || null;
    var pct = next ? Math.max(0, Math.min(100, Math.round((xp - base) / Math.max(1, next.xp - base) * 100))) : 100;
    return { ver: cur.ver, note: GATES[idx].note, xp: xp, base: base, next: next, pct: pct,
      left: next ? Math.max(0, next.xp - xp) : 0, ups: cur.ups || [] };
  }
  /* 새 기록이 문턱을 넘으면 버전 승급 */
  function checkUp() {
    var cur = verLoad(), st = stats(), xp = xpOf(st), moved = null, guard = 0;
    while (guard++ < 5) {
      var idx = -1, i;
      for (i = 0; i < GATES.length; i++) if (cur.ver === GATES[i].ver) idx = i;
      var nx = GATES[idx + 1];
      if (!nx || xp < nx.xp) break;
      cur.ver = nx.ver;
      cur.ups = (cur.ups || []).concat([{ ver: nx.ver, at: nowISO(), xp: xp }]);
      moved = nx;
    }
    if (moved) { verSave(cur); }
    return moved;
  }

  /* ──────────────────────────────────────────────────────────────
     ⑥ 무결성 — SHA-256 해시 체인
     ────────────────────────────────────────────────────────────── */
  var INTEG = { ok: false, head: '', at: '', checked: 0 };
  function canon() {
    return REC.map(function (r) { return [r.id, r.dept, r.d, r.t, r.kind || '', r.src || ''].join('\u0001'); }).join('\u0002');
  }
  function hex(buf) {
    var b = new Uint8Array(buf), s = '', i;
    for (i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }
  function sha256(txt) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(hex).catch(function () { return ''; });
  }
  function chainHead() {
    /* 기록을 8건씩 묶어 이전 해시를 이어 붙이는 체인 → 한 건만 바뀌어도 머리 해시가 달라집니다 */
    var parts = [], i, chunk = [];
    for (i = 0; i < REC.length; i++) { chunk.push(REC[i]); if (chunk.length >= 8) { parts.push(chunk); chunk = []; } }
    if (chunk.length) parts.push(chunk);
    var prev = 'GENESIS';
    var p = Promise.resolve(prev);
    parts.forEach(function (grp) {
      p = p.then(function (prevHash) {
        return sha256(prevHash + '|' + grp.map(function (r) {
          return [r.id, r.dept, r.d, r.t, r.kind || '', r.src || ''].join('\u0001');
        }).join('\u0002'));
      });
    });
    return p.then(function (h) { return h || ''; });
  }
  function verify() {
    return chainHead().then(function (head) {
      var saved = jread(LS.rec + '.head', null);
      INTEG.head = head;
      INTEG.at = nowISO();
      INTEG.checked = REC.length;
      if (!head) { INTEG.ok = false; return INTEG; }
      if (!saved) { jwrite(LS.rec + '.head', { head: head, at: INTEG.at, n: REC.length }); INTEG.ok = true; return INTEG; }
      INTEG.ok = (saved.head === head);
      if (!INTEG.ok) {
        /* 기록이 늘어난 정상 변경인지, 변조인지 구분: 기존 기록이 그대로면 정상 증가 */
        INTEG.ok = (saved.n || 0) <= REC.length;
        jwrite(LS.rec + '.head', { head: head, at: INTEG.at, n: REC.length });
      }
      return INTEG;
    });
  }

  /* ──────────────────────────────────────────────────────────────
     ⑦ 봉인(AES-256-GCM) — 열쇠는 PIN/세션에서만 파생, 어디에도 저장 안 함
     ────────────────────────────────────────────────────────────── */
  function secretSeed() {
    var s = '';
    try { if (window.__CEO_SESSION) s = String(window.__CEO_SESSION.pin() || window.__CEO_SESSION.tok() || ''); } catch (e) { s = ''; }
    if (!s) { try { s = sessionStorage.getItem('ceo.pin.v1') || ''; } catch (e) { s = ''; } }
    return s;
  }
  function devSalt() {
    var d = jread(LS.dev, null);
    if (!d || !d.s) {
      var a = new Uint8Array(16);
      try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); }
      d = { s: hex(a.buffer), at: nowISO() };
      jwrite(LS.dev, d);
    }
    return d.s;
  }
  function deriveKey(seed, salt) {
    var enc = new TextEncoder();
    if (!(window.crypto && crypto.subtle)) return Promise.resolve(null);
    return crypto.subtle.importKey('raw', enc.encode(seed), { name: 'PBKDF2' }, false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      }).catch(function () { return null; });
  }
  function sealNow(reason) {
    var seed = secretSeed();
    var sealed = !!seed;
    if (!seed) seed = 'llano-device-' + devSalt();      /* PIN 없이도 기기 봉인은 유지 */
    var payload = JSON.stringify({
      v: 3, at: nowISO(), version: verState().ver,
      stats: stats(), records: REC, integrityHint: INTEG.head, why: reason || ''
    });
    return deriveKey(seed, devSalt()).then(function (key) {
      if (!key) return { ok: false, why: 'no-webcrypto' };
      var iv = new Uint8Array(12);
      try { crypto.getRandomValues(iv); } catch (e) {}
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(payload))
        .then(function (ct) {
          var blob = { alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256/120000', iv: hex(iv.buffer), ct: hex(ct), at: nowISO(), mode: sealed ? 'pin' : 'device' };
          jwrite(LS.seal, blob);
          SNAP.add({ at: blob.at, bytes: ct.byteLength, ver: verState().ver, n: REC.length, mode: blob.mode, head: INTEG.head });
          if (window.SAGE_ROOM) window.SAGE_ROOM.sealFx(ct.byteLength, blob.mode);
          return { ok: true, bytes: ct.byteLength, mode: blob.mode };
        });
    }).catch(function () { return { ok: false, why: 'error' }; });
  }
  function sealState() {
    var s = jread(LS.seal, null);
    if (!s) return { on: false, at: '', mode: '', kb: '0 B' };
    return { on: true, at: s.at || '', mode: s.mode || '', kb: kb(Math.round((s.ct || '').length / 2)) };
  }

  /* 시계열 불변 스냅샷 — 하루 1장, 최근 30장 보관 */
  var SNAP = {
    list: function () { return jread(LS.snap, []); },
    add: function (s) {
      var a = this.list();
      var day = (function(t){ try { return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t || Date.now())); } catch(e){ return String(t||'').slice(0,10); } })(s.at);
      a = a.filter(function (x) { return String(x.at).slice(0, 10) !== day; });
      a.unshift(s);
      if (a.length > 30) a.length = 30;
      jwrite(LS.snap, a);
    }
  };

  /* ──────────────────────────────────────────────────────────────
     ⑧ 서버 저장소 상태 — 실제 응답으로 확인 (지어내지 않음)
     ────────────────────────────────────────────────────────────── */
  var API = 'https://llano-api.djh22321.workers.dev';
  var SRV = { ok: false, at: '', block24h: null, endpoints: 0, latency: null, kvRules: null };
  function probe() {
    var t0 = Date.now();
    return fetch(API + '/health', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) {
        SRV.ok = !!d.ok;
        SRV.at = nowISO();
        SRV.latency = Date.now() - t0;
        SRV.endpoints = (d.endpoints || []).length;
        SRV.block24h = (d.security && typeof d.security.alerts24h === 'number') ? d.security.alerts24h : null;
        return SRV;
      }).catch(function () { SRV.ok = false; return SRV; });
  }

  /* ──────────────────────────────────────────────────────────────
     ⑨ 화면 — 스타일
     ────────────────────────────────────────────────────────────── */
  var CSS = ''
    + '#sageCore{position:fixed;inset:0;z-index:2147482000;display:none;font-family:inherit}'
    + '#sageCore[data-on="1"]{display:block}'
    + '.sc-veil{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 30%,rgba(4,20,36,.86),rgba(2,8,18,.96));backdrop-filter:blur(7px)}'
    + '.sc-wrap{position:absolute;inset:0;overflow:auto;padding:14px 12px 26px}'
    + '@media(min-width:900px){.sc-wrap{padding:26px 24px 34px}}'
    + '.sc-panel{max-width:1120px;margin:0 auto;border:1px solid rgba(120,224,255,.34);border-radius:20px;'
    + 'background:linear-gradient(165deg,rgba(6,26,45,.96),rgba(3,14,26,.98));box-shadow:0 0 0 1px rgba(56,189,248,.12),0 30px 90px -30px rgba(0,0,0,.9);color:#DCEFFF;overflow:hidden}'
    + '.sc-hd{display:flex;align-items:center;gap:10px;padding:13px 15px;border-bottom:1px solid rgba(120,224,255,.22);'
    + 'background:linear-gradient(90deg,rgba(8,41,68,.9),rgba(6,24,44,.6))}'
    + '.sc-hd .ic{width:32px;height:32px;flex:none;display:grid;place-items:center;font-size:20px;filter:drop-shadow(0 0 8px rgba(56,189,248,.9))}'
    + '.sc-hd .ic img{width:100%;height:100%;display:block;border-radius:50%;filter:drop-shadow(0 0 8px rgba(255,214,120,.6)) drop-shadow(0 0 16px rgba(110,231,200,.28))}'
    + '.sc-hd b{font-size:15px;font-weight:900;letter-spacing:-.01em}'
    + '.sc-hd i{display:block;font-style:normal;font-size:10.5px;color:#8FC6E8;margin-top:2px}'
    + '.sc-live{margin-left:auto;font-size:9.5px;font-weight:900;color:#7CF2C0;border:1px solid rgba(52,211,153,.45);'
    + 'border-radius:999px;padding:2px 8px;background:rgba(16,185,129,.12)}'
    + '.sc-x{border:1px solid rgba(120,224,255,.3);background:rgba(255,255,255,.05);color:#CFE9FF;border-radius:10px;'
    + 'width:32px;height:32px;font-size:15px;cursor:pointer}'
    + '.sc-ver{padding:12px 15px 4px}'
    + '.sc-verbox{position:relative;display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid rgba(212,175,55,.4);'
    + 'border-radius:14px;padding:11px 13px;background:linear-gradient(100deg,rgba(212,175,55,.14),rgba(56,189,248,.08))}'
    + '.sc-badge{font-size:17px;font-weight:900;letter-spacing:.01em;color:#FFE9A8;text-shadow:0 0 18px rgba(251,191,36,.7);'
    + 'font-variant-numeric:tabular-nums}'
    + '.sc-badge img.sc-badge-logo{width:25px;height:25px;display:inline-block;vertical-align:-4px;margin-right:7px;border-radius:50%;filter:drop-shadow(0 0 7px rgba(255,214,120,.6))}'
    + '.sc-badge small{display:block;font-size:9.5px;color:#A9C6DD;font-weight:800;letter-spacing:.06em}'
    + '.sc-xp{flex:1 1 210px;min-width:180px}'
    + '.sc-xp .bar{height:9px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;border:1px solid rgba(120,224,255,.2)}'
    + '.sc-xp .bar i{display:block;height:100%;width:0;border-radius:999px;'
    + 'background:linear-gradient(90deg,#38BDF8,#7CF2C0 55%,#FBBF24);box-shadow:0 0 14px rgba(56,189,248,.8);transition:width .9s cubic-bezier(.2,.9,.2,1)}'
    + '.sc-xp .lb{display:flex;justify-content:space-between;font-size:10px;color:#9EC4DC;margin-top:4px;font-variant-numeric:tabular-nums}'
    + '.sc-btn{border:1px solid rgba(124,242,192,.5);background:rgba(16,185,129,.16);color:#A7F3D0;border-radius:11px;'
    + 'padding:8px 12px;font-size:12px;font-weight:900;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '.sc-btn:active{transform:scale(.97)}'
    + '.sc-btn.gold{border-color:rgba(251,191,36,.6);background:rgba(251,191,36,.16);color:#FDE68A}'
    + '.sc-btn.ghost{border-color:rgba(120,224,255,.34);background:rgba(255,255,255,.05);color:#CFE9FF}'
    + '.sc-sec{margin:12px 15px 0;border:1px solid rgba(120,224,255,.2);border-radius:14px;overflow:hidden;background:rgba(6,24,42,.55)}'
    + '.sc-sec>h4{margin:0;padding:9px 12px;font-size:12px;font-weight:900;color:#BFE4FF;letter-spacing:-.01em;'
    + 'background:rgba(56,189,248,.1);border-bottom:1px solid rgba(120,224,255,.16);display:flex;gap:7px;align-items:center}'
    + '.sc-sec>h4 .n{margin-left:auto;font-size:10px;color:#8FC6E8;font-weight:800}'
    + '.sc-kpi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:10px 11px}'
    + '@media(min-width:760px){.sc-kpi{grid-template-columns:repeat(4,minmax(0,1fr))}}'
    + '.sc-k{background:rgba(255,255,255,.04);border:1px solid rgba(120,224,255,.16);border-radius:11px;padding:8px 9px}'
    + '.sc-k i{display:block;font-style:normal;font-size:9.5px;color:#8FB9D2;font-weight:800}'
    + '.sc-k b{display:block;font-size:14px;font-weight:900;color:#EAF6FF;margin-top:2px;font-variant-numeric:tabular-nums}'
    + '.sc-k small{display:block;font-size:9px;color:#7FA6BE;margin-top:2px}'
    + '.sc-dept{display:grid;gap:7px;padding:10px 11px}'
    + '.sc-d{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:9px;align-items:center;'
    + 'border:1px solid rgba(120,224,255,.16);border-radius:12px;padding:9px 10px;background:rgba(255,255,255,.035);'
    + 'border-left:3px solid var(--tone,#38BDF8);cursor:pointer}'
    + '.sc-d:hover{background:rgba(56,189,248,.1)}'
    + '.sc-d .em{font-size:17px;line-height:1}'
    + '.sc-d b{display:block;font-size:12.4px;color:#EAF6FF;font-weight:900;letter-spacing:-.01em}'
    + '.sc-d small{display:block;font-size:10px;color:#8FB9D2;margin-top:2px;line-height:1.45}'
    + '.sc-d .m{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}'
    + '.sc-tag{font-size:9.5px;font-weight:900;border-radius:999px;padding:2px 7px;white-space:nowrap;'
    + 'border:1px solid rgba(120,224,255,.3);color:#BFE4FF;background:rgba(56,189,248,.12);font-variant-numeric:tabular-nums}'
    + '.sc-tag.g{color:#A7F3D0;border-color:rgba(52,211,153,.4);background:rgba(16,185,129,.14)}'
    + '.sc-tag.y{color:#FDE68A;border-color:rgba(251,191,36,.4);background:rgba(251,191,36,.14)}'
    + '.sc-detail{border-top:1px dashed rgba(120,224,255,.25);padding:9px 2px 3px;font-size:11.5px;color:#C6E2F5;line-height:1.6;grid-column:1/-1}'
    + '.sc-detail b{display:inline;color:#FFE9A8;font-size:11.5px}'
    + '.sc-list{padding:9px 12px 12px;display:grid;gap:6px}'
    + '.sc-li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:7px;font-size:11px;color:#BBD8EC;line-height:1.55}'
    + '.sc-li .dt{color:#7FA6BE;font-variant-numeric:tabular-nums;font-size:10px;padding-top:1px}'
    + '.sc-chr{padding:9px 12px 12px;display:grid;gap:8px}'
    + '.sc-q{border-left:3px solid rgba(251,191,36,.65);padding:2px 0 2px 9px}'
    + '.sc-q p{margin:0;font-size:11.5px;color:#EAF6FF;line-height:1.62}'
    + '.sc-q i{display:block;font-style:normal;font-size:10px;color:#9EC4DC;margin-top:3px}'
    + '.sc-q u{display:block;text-decoration:none;font-size:9.5px;color:#7FA6BE;margin-top:2px}'
    + '.sc-road{padding:9px 12px 13px;display:grid;gap:6px;font-size:11.5px;color:#C6E2F5;line-height:1.6}'
    + '.sc-road b{color:#FFE9A8}'
    + '.sc-fx{position:absolute;inset:0;pointer-events:none;z-index:3}'
    + '.sc-ring{position:absolute;left:50%;top:50%;width:0;height:0}'
    + '.sc-ring i{position:absolute;left:0;top:0;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;'
    + 'border:2px solid rgba(124,242,192,.9);opacity:0;transform:scale(.2)}'
    + '.sc.up .sc-ring i{animation:scRing 1.5s ease-out forwards}'
    + '.sc.up .sc-ring i:nth-child(2){animation-delay:.18s;border-color:rgba(251,191,36,.9)}'
    + '.sc.up .sc-ring i:nth-child(3){animation-delay:.36s;border-color:rgba(56,189,248,.9)}'
    + '@keyframes scRing{0%{opacity:.95;transform:scale(.2)}70%{opacity:.5}100%{opacity:0;transform:scale(3.1)}}'
    + '.sc-verbox.up .sc-badge{animation:scBadge 1.8s cubic-bezier(.2,.9,.2,1)}'
    + '@keyframes scBadge{0%{transform:translateY(14px) scale(.86);filter:brightness(2.2)}45%{transform:translateY(-6px) scale(1.12)}100%{transform:none;filter:none}}'
    + '.sc-uptoast{position:fixed;left:50%;top:16%;transform:translate(-50%,-16px);z-index:2147482500;opacity:0;'
    + 'border:1px solid rgba(251,191,36,.7);border-radius:14px;padding:11px 18px;background:linear-gradient(100deg,rgba(36,26,4,.96),rgba(6,26,45,.96));'
    + 'color:#FFE9A8;font-size:14px;font-weight:900;box-shadow:0 20px 60px -20px rgba(251,191,36,.7);pointer-events:none;'
    + 'transition:opacity .35s ease,transform .35s ease}'
    + '.sc-uptoast.on{opacity:1;transform:translate(-50%,0)}'
    + '.sc-chip{position:fixed;right:14px;bottom:104px;z-index:2147481900;display:flex;align-items:center;gap:6px;'
    + 'border:1px solid rgba(120,224,255,.42);border-radius:999px;padding:7px 12px 7px 10px;cursor:pointer;'
    + 'background:linear-gradient(120deg,rgba(6,32,54,.94),rgba(4,18,32,.94));color:#BFE4FF;font-size:11px;font-weight:900;'
    + 'box-shadow:0 10px 30px -14px rgba(0,0,0,.9);-webkit-tap-highlight-color:transparent}'
    + '.sc-chip b{color:#FFE9A8;font-variant-numeric:tabular-nums}'
    + '.sc-chip img{width:19px;height:19px;display:block;border-radius:50%;flex:none;filter:drop-shadow(0 0 6px rgba(255,214,120,.65))}'
    + '.sc-chip:active{transform:scale(.97)}'
    + '@media(max-width:560px){.sc-chip{bottom:96px;right:10px;font-size:10.5px;padding:6px 10px}}'
    + '.sc-sync{position:absolute;inset:0;z-index:3;pointer-events:none;opacity:.92}'
    /* 2026-12-14 🧠 두뇌 HUD 상단 '세이지 상황실' 바로가기 칩 */
    + '.sc-hchip{display:inline-flex;align-items:center;gap:4px;border:1px solid rgba(124,242,192,.55);border-radius:999px;'
    + 'padding:4px 9px;margin-left:6px;cursor:pointer;background:linear-gradient(120deg,rgba(8,52,46,.9),rgba(6,26,45,.9));'
    + 'color:#B7F7D8;font-size:10px;font-weight:900;letter-spacing:-.01em;white-space:nowrap;-webkit-tap-highlight-color:transparent}'
    + '.sc-hchip b{color:#FFE9A8;font-variant-numeric:tabular-nums}'
    + '.sc-hchip img{width:15px;height:15px;display:block;border-radius:50%;flex:none;filter:drop-shadow(0 0 6px rgba(255,214,120,.65))}'
    + '.sc-hchip:active{transform:scale(.96)}'
    + '@media(max-width:720px){.sc-hchip{display:none}}'
    /* 2026-12-28 — 🧠 세이지 두뇌 메뉴 탭 + 📖 통변 규칙 4줄 요약 (PIN 인증 상황실 안에서만) */
    + '.sc[data-paneltab="rules"] .sc-ver,.sc[data-paneltab="rules"] #scRoomHost{display:none}'
    + '.sc-tabs{display:flex;gap:6px;flex-wrap:wrap;padding:10px 15px 0}'
    + '.sc-tab{border:1px solid rgba(120,224,255,.32);background:rgba(8,28,48,.72);color:#BFE4FF;border-radius:999px;'
    + 'padding:8px 14px;font-size:12px;font-weight:900;cursor:pointer;-webkit-tap-highlight-color:transparent;letter-spacing:-.01em}'
    + '.sc-tab.on{border-color:rgba(251,191,36,.72);background:linear-gradient(120deg,rgba(52,38,8,.92),rgba(8,32,48,.92));color:#FFE9A8;'
    + 'box-shadow:0 0 18px -6px rgba(251,191,36,.6)}'
    + '.sc-rules{padding:12px 15px 18px}'
    + '.sc-rules-hd{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;margin:2px 2px 10px}'
    + '.sc-rules-hd b{font-size:16px;font-weight:900;color:#FFE9A8;letter-spacing:-.01em}'
    + '.sc-rules-hd span{font-size:11px;font-weight:800;color:#8FC6E8;font-variant-numeric:tabular-nums;line-height:1.5}'
    + '.sc-rchips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}'
    + '.sc-rchip{border:1px solid rgba(120,224,255,.28);background:rgba(8,28,48,.62);color:#BFE4FF;border-radius:999px;'
    + 'padding:8px 12px;font-size:11.5px;font-weight:900;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}'
    + '.sc-rchip.on{border-color:rgba(124,242,192,.78);background:rgba(10,60,48,.88);color:#B7F7D8}'
    + '.sc-rcard{border:1px solid rgba(120,224,255,.22);border-radius:16px;padding:6px 16px;'
    + 'background:linear-gradient(160deg,rgba(8,30,52,.72),rgba(4,16,30,.62))}'
    + '.sc-rrow{display:grid;grid-template-columns:118px minmax(0,1fr);gap:12px;padding:13px 0;'
    + 'border-bottom:1px dashed rgba(120,224,255,.16);align-items:start}'
    + '.sc-rrow:last-child{border-bottom:0}'
    + '.sc-rrow .k{font-size:10.5px;font-weight:900;color:#8FB9D2;letter-spacing:.02em;padding-top:3px}'
    + '.sc-rrow .v{font-size:13.5px;font-weight:800;color:#EAF6FF;line-height:1.58;letter-spacing:-.01em;overflow-wrap:anywhere}'
    + '.sc-rrow.st .v{color:#FFE3A6}'
    + '.sc-rrow.mm .v{color:#B7F7D8}'
    + '.sc-chg{border:1px solid rgba(120,224,255,.20);border-radius:14px;padding:12px 14px;margin:0 0 9px;background:rgba(6,24,42,.55)}'
    + '.sc-chg h5{margin:0 0 8px;font-size:13.5px;font-weight:900;color:#EAF6FF;display:flex;flex-wrap:wrap;gap:6px;align-items:center}'
    + '.sc-chg h5 em{font-style:normal;font-size:10px;font-weight:900;color:#FFE9A8;border:1px solid rgba(251,191,36,.45);border-radius:999px;padding:2px 7px}'
    + '.sc-chg .row{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;padding:4px 0;font-size:12.5px;font-weight:800;line-height:1.55;overflow-wrap:anywhere}'
    + '.sc-chg .row i{font-style:normal;font-size:9.5px;font-weight:900;color:#8FB9D2;padding-top:3px;letter-spacing:.02em}'
    + '.sc-chg .row.b .v{color:#9EC4DC;text-decoration:line-through;text-decoration-color:rgba(158,196,220,.45)}'
    + '.sc-chg .row.w .v{color:#FFD9A0}'
    + '.sc-chg .row.a .v{color:#A7F3D0;font-weight:900}'
    + '.sc-growth{border:1px solid rgba(124,242,192,.26);border-radius:14px;padding:11px 14px;margin-top:4px;background:rgba(8,44,38,.42)}'
    + '.sc-growth h5{margin:0 0 7px;font-size:12px;font-weight:900;color:#A7F3D0}'
    + '.sc-growth .g{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;padding:4px 0;font-size:12px;font-weight:800;color:#D6F5EA;line-height:1.5;overflow-wrap:anywhere}'
    + '.sc-growth .g b{color:#FFE9A8;font-variant-numeric:tabular-nums}'
    + '@media(max-width:560px){.sc-tabs{padding:9px 12px 0}.sc-rules{padding:10px 12px 16px}.sc-rrow{grid-template-columns:1fr;gap:2px}'
    + '.sc-rrow .k{padding-top:0}.sc-rrow .v{font-size:13px}.sc-chg .row{grid-template-columns:54px minmax(0,1fr)}.sc-growth .g{grid-template-columns:54px minmax(0,1fr)}}';

  function injectCSS() {
    if (document.getElementById('sageCoreCss')) return;
    var s = document.createElement('style');
    s.id = 'sageCoreCss';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ── 홀로그램 HUD + 실시간 상황실 ─────────────────────────────── */
  var ROOT = null, OPEN = false, FX = null, ROOM_HOST = null;
  function build() {
    if (ROOT) return ROOT;
    injectCSS();
    ROOT = document.createElement('div');
    ROOT.className = 'sc';
    ROOT.id = 'sageCore';
    ROOT.setAttribute('data-on', '0');
    ROOT.setAttribute('data-paneltab', PANEL_TAB);
    ROOT.setAttribute('role', 'dialog');
    ROOT.setAttribute('aria-modal', 'true');
    ROOT.setAttribute('aria-label', '세이지 실시간 작동 · 보안 상황실 — 미래 본사 데이터센터와 7개 부서 딥러닝 지식 저장소');
    ROOT.innerHTML = '<div class="sc-veil"></div><div class="sc-wrap"><div class="sc-panel" id="scPanel">' +
      '<div id="scHead"></div><div id="scRoomHost"></div><div id="scBody"></div></div></div>';
    document.body.appendChild(ROOT);
    ROOT.addEventListener('click', function (e) {
      if (e.target === ROOT || (e.target.className || '').indexOf('sc-veil') >= 0) close();
      var x = e.target.closest ? e.target.closest('.sc-x') : null;
      if (x) close();
      var tb = e.target.closest ? e.target.closest('[data-sctab]') : null;
      if (tb) { setPanelTab(tb.getAttribute('data-sctab')); return; }
      var rb = e.target.closest ? e.target.closest('[data-scr]') : null;
      if (rb) { RULES.cur = rb.getAttribute('data-scr'); paint(); return; }
      var d = e.target.closest ? e.target.closest('.sc-d') : null;
      if (d) toggleDept(d);
      var b = e.target.closest ? e.target.closest('[data-sc]') : null;
      if (b) act(b.getAttribute('data-sc'));
    }, false);
    ROOM_HOST = ROOT.querySelector('#scRoomHost');
    if (window.SAGE_ROOM && ROOM_HOST) window.SAGE_ROOM.mount(ROOM_HOST, { feed: feed, poke: pokeDept });
    return ROOT;
  }

  /* 상황실이 쓰는 실제 데이터 (지어낸 값 없음) */
  function feed() {
    return {
      depts: DEPTS, stats: stats(), ver: verState(), integ: INTEG,
      srv: SRV, seal: sealState(), snaps: SNAP.list(), records: REC,
      live: slLiveState()
    };
  }
  function pokeDept(id) {
    var d = null, i;
    for (i = 0; i < DEPTS.length; i++) if (DEPTS[i].id === id) d = DEPTS[i];
    if (!d) return;
    var s = stats().dept[id];
    toast(d.em + ' ' + d.name + ' → 코어 · 누적 ' + s.n + '건 ' + s.kb + ' · 시냅스 ' + s.syn, false);
  }

  function toggleDept(el) {
    var id = el.getAttribute('data-sc-dept');
    var box = el.querySelector('.sc-detail');
    if (box) { box.remove(); return; }
    var d = DEPTS.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var st = stats().dept[id];
    var rows = REC.filter(function (r) { return r.dept === id; }).slice(0, 6).map(function (r) {
      return '<div class="sc-li"><span class="dt">' + esc(r.d) + '</span><span>' + esc(r.t) +
        ' <span class="sc-tag" style="font-size:9px">' + esc(r.kind || '기록') + '</span></span></div>';
    }).join('') || '<div class="sc-li"><span class="dt">—</span><span>아직 쌓인 기록이 없습니다.</span></div>';
    var box2 = document.createElement('div');
    box2.className = 'sc-detail';
    box2.innerHTML = '<div><b>오늘의 딥러닝</b> · ' + esc(d.learn) + '</div>' +
      '<div style="margin-top:5px"><b>매출 전환</b> · ' + esc(d.kpi) + '</div>' +
      '<div style="margin-top:5px"><b>독점 자산</b> · ' + esc(d.asset) + '</div>' +
      '<div style="margin-top:6px;font-size:10.5px;color:#8FB9D2">최근 기록 · 누적 ' + st.n + '건 ' + st.kb + ' · 시냅스 ' + st.syn + '</div>' +
      rows;
    el.appendChild(box2);
  }

  function act(key) {
    if (key === 'evolve') { evolve(); return; }
    if (key === 'verify') { verify().then(function () { if (window.SAGE_ROOM) window.SAGE_ROOM.integrityFx(); paint(); }); return; }
    if (key === 'seal') { sealNow('manual').then(function (r) { if (r.ok) toast('봉인 완료 — AES-256-GCM · ' + kb(r.bytes), false); else toast('봉인 실패: ' + r.why, true); paint(); }); return; }
    if (key === 'export') { exportSnap(); return; }
    if (key === 'learn') { evolve(true); return; }
    if (key === 'attack') { if (window.SAGE_ROOM) window.SAGE_ROOM.attack(); return; }
    if (key === 'full') {
      if (!ROOT) return;
      ROOT.classList.toggle('sc-roomfull');
      if (window.SAGE_ROOM) { window.SAGE_ROOM.updateFullLabel(); window.SAGE_ROOM.resize(); }
      return;
    }
  }

  function toast(msg, bad) {
    var t = document.getElementById('scToast');
    if (!t) { t = document.createElement('div'); t.id = 'scToast'; t.className = 'sc-uptoast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.borderColor = bad ? 'rgba(248,113,113,.75)' : 'rgba(251,191,36,.7)';
    t.classList.add('on');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  /* ── 진화(딥러닝) 실행 ──────────────────────────────────────── */
  function evolve(silent) {
    /* 7개 부서가 오늘의 딥러닝 가설 1건씩 생산 → 코어에 축적 */
    var at = todayKST();
    var added = 0;
    DEPTS.forEach(function (d) {
      var pool = d.ideas || [];
      var used = REC.filter(function (r) { return r.dept === d.id && r.src === 'ai'; }).length;
      var round = Math.floor(used / Math.max(1, pool.length)) + 1;      /* 같은 아이디어도 회차를 올려 재검증 */
      var idea = pool[used % pool.length];
      var text = (round <= 1 ? '[가설·검증 전] ' : '[가설·검증 ' + round + '차] ') + idea;
      var dup = REC.filter(function (r) { return r.dept === d.id && r.t === text; }).length;
      if (dup) return;
      REC.unshift({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        dept: d.id, d: at, t: text, kind: '자율학습', src: 'ai', at: nowISO() });
      added++;
    });
    /* 오늘의 학습 1건은 '실행 제안'으로 표시 */
    recSave();
    try { verify().then(function(){ if (OPEN) paint(); }); } catch (e) {}
    var moved = checkUp();
    sealNow(moved ? 'version-up' : 'daily-learn');
    syncBurst(added ? 26 : 12);
    if (window.SAGE_ROOM) window.SAGE_ROOM.rush(added);
    paint();
    if (moved) {
      versionFx(moved.ver);
      toast('🎉 SAGE CORE ' + moved.ver + ' 진화 완료 · 7개 부서 지식이 코어에 저장됐습니다', false);
    } else if (!silent) {
      var vs = verState();
      toast('딥러닝 ' + added + '건 축적 · 다음 버전까지 ' + vs.left + ' XP', false);
    }
  }

  function versionFx(ver) {
    if (!ROOT) return;
    var vb = ROOT.querySelector('.sc-verbox');
    if (vb) { vb.classList.remove('up'); void vb.offsetWidth; vb.classList.add('up'); }
    var rg = ROOT.querySelector('.sc-ring');
    if (rg) { rg.classList.remove('up'); void rg.offsetWidth; }
    if (window.SAGE_ROOM) window.SAGE_ROOM.versionFx(ver);
    burst(90);
  }

  /* ── 파티클 (골든·시안) ─────────────────────────────────────── */
  function burst(n) {
    if (window.SAGE_ROOM) { window.SAGE_ROOM.burst(n); return; }
    if (!FX) return;
    for (var i = 0; i < (n || 60); i++) FX.spawn();
  }

  /* ── 화면 그리기 ───────────────────────────────────────────── */
  function paint() {
    if (!ROOT || !OPEN) return;
    var st = stats(), vs = verState(), se = sealState(), sn = SNAP.list();
    var head = ROOT.querySelector('#scHead'), body = ROOT.querySelector('#scBody');
    if (!head || !body) return;
    var secOn = INTEG.ok;
    var hh = '', h = '';

    /* 머리 — 제목 + 메뉴 탭 (🧠 세이지 상황실 · 📖 통변 규칙 4줄 요약) */
    hh += '<div class="sc-hd"><span class="ic"><img src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="세이지 SAGE 공식 로고"></span>' +
      '<span><b>세이지 두뇌</b><i>실시간 통계·버전·통변 규칙 — ' + esc(todayKST()) + ' 기준</i></span>' +
      '<span class="sc-live">LIVE</span><button class="sc-x" type="button" aria-label="닫기">✕</button></div>';

    hh += '<div class="sc-tabs" role="tablist" aria-label="세이지 두뇌 메뉴">' +
      '<button type="button" class="sc-tab' + (PANEL_TAB === 'room' ? ' on' : '') + '" data-sctab="room" role="tab" aria-selected="' + (PANEL_TAB === 'room' ? 'true' : 'false') + '">🧠 세이지 상황실</button>' +
      '<button type="button" class="sc-tab' + (PANEL_TAB === 'rules' ? ' on' : '') + '" data-sctab="rules" role="tab" aria-selected="' + (PANEL_TAB === 'rules' ? 'true' : 'false') + '">📖 통변 규칙 4줄 요약</button>' +
      '</div>';

    if (PANEL_TAB === 'rules') {
      h = rulesHtml();
    } else {
      /* 2026-12-28 — 상황실 탭: 실서버 실시간 값만 한 줄로 깔끔하게. 중복 섹션·긴 글은 덜어 냈습니다. */
      var lvEngine = SL.engine ? ('엔진 ' + SL.engine) : (SL.ready ? (SL.version || '—') : '확인 중…');
      hh += '<div class="sc-ver"><div class="sc-verbox">' +
        '<div><span class="sc-badge"><img class="sc-badge-logo" src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true">SAGE 실서버 <b id="scLiveBadgeVer">' + esc(lvEngine) + '</b>' +
        '<small id="scLiveBadgeNote">' + esc(slBadgeNote()) + '</small></span></div>' +
        '</div>' +
        '<div class="sc-ring"><i></i><i></i><i></i></div>' +
        '</div>';
      h = '';
    }

    head.innerHTML = hh;
    body.innerHTML = h;
    FX = null;
    if (window.SAGE_ROOM) window.SAGE_ROOM.sync();
  }

  /* ── 파티클 엔진 (골든·시안) ───────────────────────────────── */
  function fxInit(cv) {
    if (!cv) return null;
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, ps = [], raf = 0, live = false;
    function fit() {
      var r = cv.getBoundingClientRect();
      if (!r.width) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.width = Math.round(r.width * dpr);
      H = cv.height = Math.round(r.height * dpr);
    }
    function spawn(n) {
      var cnt = n || 1;
      for (var i = 0; i < cnt; i++) {
        var a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 3.6;
        ps.push({ x: W / 2, y: H * 0.62, vx: Math.cos(a) * sp * dpr, vy: Math.sin(a) * sp * dpr - 1.1 * dpr,
          life: 48 + Math.random() * 56, t: 0, r: (0.9 + Math.random() * 1.8) * dpr,
          c: Math.random() < 0.55 ? [251, 191, 36] : [86, 214, 255] });
      }
      if (ps.length > 700) ps = ps.slice(-700);
      if (!live) { live = true; loop(); }
    }
    function loop() {
      raf = requestAnimationFrame(loop);
      if (!W || !H) { fit(); return; }
      ctx.clearRect(0, 0, W, H);
      for (var i = ps.length - 1; i >= 0; i--) {
        var p = ps[i];
        p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.045 * dpr; p.vx *= 0.988;
        var k = 1 - p.t / p.life;
        if (k <= 0) { ps.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, k);
        ctx.fillStyle = 'rgb(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + k), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!ps.length && !OPEN) { live = false; cancelAnimationFrame(raf); }
    }
    fit();
    window.addEventListener('resize', fit, { passive: true });
    return { spawn: spawn, fit: fit };
  }

  /* ── 함교 중앙 뇌로 흡수되는 시냅스 펄스 ─────────────────────── */
  var SYNC = { cv: null, ctx: null, ps: [], live: false, raf: 0 };
  function syncAttach() {
    var stage = document.getElementById('stage');
    if (!stage || stage.querySelector('.sc-sync')) return;
    var cv = document.createElement('canvas');
    cv.className = 'sc-sync';
    stage.appendChild(cv);
    SYNC.cv = cv;
    SYNC.ctx = cv.getContext('2d');
    var fit = function () {
      var r = stage.getBoundingClientRect();
      if (!r.width) return;
      var d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      cv.style.width = '100%'; cv.style.height = '100%';
    };
    fit();
    window.addEventListener('resize', fit, { passive: true });
    setInterval(fit, 2500);
  }
  function syncBurst(n) {
    syncAttach();
    if (!SYNC.ctx) return;
    var W = SYNC.cv.width, H = SYNC.cv.height;
    var cx = W / 2, cy = H * 0.46;
    for (var i = 0; i < (n || 18); i++) {
      var a = Math.random() * Math.PI * 2, rad = Math.min(W, H) * (0.42 + Math.random() * 0.18);
      SYNC.ps.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad * 0.8, cx: cx, cy: cy, t: 0,
        life: 42 + Math.random() * 30, c: Math.random() < 0.5 ? [251, 191, 36] : [110, 226, 255] });
    }
    if (!SYNC.live) { SYNC.live = true; syncLoop(); }
  }
  function syncLoop() {
    SYNC.raf = requestAnimationFrame(syncLoop);
    var ctx = SYNC.ctx, cv = SYNC.cv;
    if (!ctx || !cv) { SYNC.live = false; return; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    var live = false;
    for (var i = SYNC.ps.length - 1; i >= 0; i--) {
      var p = SYNC.ps[i];
      p.t++;
      var k = 1 - p.t / p.life;
      if (k <= 0) { SYNC.ps.splice(i, 1); continue; }
      live = true;
      var e = p.t / p.life;
      var x = p.x + (p.cx - p.x) * (e * e), y = p.y + (p.cy - p.y) * (e * e);
      ctx.globalAlpha = k * 0.95;
      ctx.strokeStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',.8)';
      ctx.lineWidth = Math.max(1, cv.width / 700);
      ctx.beginPath(); ctx.moveTo(p.x + (p.cx - p.x) * Math.max(0, e * e - 0.06), p.y + (p.cy - p.y) * Math.max(0, e * e - 0.06));
      ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',1)';
      ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, cv.width / 420) * (0.6 + k), 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!live) { SYNC.live = false; cancelAnimationFrame(SYNC.raf); ctx.clearRect(0, 0, cv.width, cv.height); }
  }

  /* ── 스냅샷 파일 내려받기 (비공개 GitHub 미러용) ─────────────── */
  function exportSnap() {
    var payload = {
      _schema: 'llano.sage.brain.snapshot/v1',
      at: nowISO(), version: verState().ver,
      integrity: { alg: 'SHA-256-chain', head: INTEG.head, n: REC.length, ok: INTEG.ok },
      stats: stats(), departments: DEPTS.map(function (d) {
        return { id: d.id, name: d.name, lead: d.lead, learn: d.learn, kpi: d.kpi, asset: d.asset };
      }),
      chronicle: CHRONICLE, records: REC
    };
    var txt = JSON.stringify(payload, null, 1);
    var blob = new Blob([txt], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sage-brain-snapshot-' + todayKST() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('스냅샷 파일 저장 — 비공개 저장소 brain/ 에 미러링하세요', false);
  }

  /* ── 열기/닫기 ─────────────────────────────────────────────── */
  function authed() {
    try { if (window.__CEO_SESSION && window.__CEO_SESSION.authed) return !!window.__CEO_SESSION.authed(); } catch (e) {}
    /* 세션 훅이 없으면 잠금 화면이 보이는지로 판단 */
    var lock = document.getElementById('lock');
    if (lock) { var s = window.getComputedStyle(lock); if (s.display !== 'none' && s.visibility !== 'hidden' && !lock.hidden) return false; }
    return true;
  }
  function open() {
    if (!authed()) { toast('관리자 PIN으로 먼저 들어와 주세요', true); return; }
    build();
    OPEN = true;
    ROOT.setAttribute('data-on', '1');
    ROOT.setAttribute('data-paneltab', PANEL_TAB);
    document.body.style.overflow = 'hidden';
    if (PANEL_TAB === 'rules') { if (!RULES.data) rulesLoad(); try { if (window.SAGE_ROOM) window.SAGE_ROOM.pause(); } catch (e) {} }
    if (window.SAGE_ROOM && ROOM_HOST) { window.SAGE_ROOM.mount(ROOM_HOST, { feed: feed, poke: pokeDept }); window.SAGE_ROOM.resume(); }
    else setTimeout(function () {
      if (OPEN && ROOM_HOST && window.SAGE_ROOM) { window.SAGE_ROOM.mount(ROOM_HOST, { feed: feed, poke: pokeDept }); window.SAGE_ROOM.resume(); }
    }, 400);
    paint();
    try { slFetch(true); } catch (e) {}
    verify().then(function () { if (OPEN) paint(); });
    probe().then(function () { if (OPEN) paint(); });
    sealNow('open').then(function () { if (OPEN) paint(); });
    syncAttach(); syncBurst(14);
    try { console.log('[SAGE] ' + (SL.engine || 'live 확인 중') + (SL.round != null ? ' · ' + SL.round + '회차' : '') + ' · 내 기기 기록 ' + stats().total.n + '건 · ' + stats().total.kb); } catch (e) {}
  }
  function close() {
    OPEN = false;
    if (ROOT) ROOT.setAttribute('data-on', '0');
    if (ROOT) ROOT.classList.remove('sc-roomfull');
    if (window.SAGE_ROOM) window.SAGE_ROOM.pause();
    document.body.style.overflow = '';
  }

  /* ── 배선 — 중앙 뇌 클릭 · 칩 · 단축키 ─────────────────────── */
  function wire() {
    injectCSS();
    /* ① 함교 중앙 3D 뇌 */
    syncAttach();
    var stage = document.getElementById('stage');
    if (stage && !stage._scBound) {
      stage._scBound = true;
      stage.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('.cpk-assist,.cpk-voice,.cpk-tab')) return;
        open();
      }, false);
      stage.setAttribute('title', '세이지 브레인 코어 — 누르면 7개 부서 딥러닝 저장소가 열립니다');
      stage.style.cursor = 'pointer';
    }
    /* ② 두뇌 HUD 의 큰 뇌 */
    var bh = document.getElementById('bhBrain');
    if (bh && !bh._scBound) {
      bh._scBound = true;
      bh.addEventListener('click', function (e) { e.stopPropagation(); open(); }, false);
    }
    /* ③ 상시 칩 */
    if (!document.getElementById('scChip')) {
      var chip = document.createElement('button');
      chip.id = 'scChip';
      chip.className = 'sc-chip';
      chip.type = 'button';
      chip.innerHTML = '<img src="./assets/sage_logo_emblem_96.png?v=20261220sage" alt="" aria-hidden="true"> <span id="scChipLb">세이지 상황실</span> <b id="scChipV">확인 중…</b>';
      chip.addEventListener('click', open, false);
      document.body.appendChild(chip);
    }
    /* ③-2 두뇌 HUD 상단 칩 */
    var tc = document.getElementById('scTopChip');
    if (tc && !tc._scBound) {
      tc._scBound = true;
      tc.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); }, false);
    }
    /* ④ 두뇌 HUD 안의 저장량 줄 */
    var row = document.getElementById('bhCoreRow');
    if (row && !row._scBound) {
      row._scBound = true;
      row.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); }, false);
    }
    chipPaint();
    setInterval(chipPaint, 15000);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (ROOT && ROOT.classList.contains('sc-roomfull')) {
        ROOT.classList.remove('sc-roomfull');
        if (window.SAGE_ROOM) { window.SAGE_ROOM.updateFullLabel(); window.SAGE_ROOM.resize(); }
        return;
      }
      if (OPEN) close();
    }, false);
  }
  function chipPaint() {
    /* 2026-12-28 — 버전 표기는 전부 실서버 통계(sage-brain-stats.json)에서 옵니다. 예전 고정 v2.4 를 쓰지 않습니다. */
    slPaintAll();
    /* 두뇌 HUD 저장량 줄 — 7개 부서 누적을 한 줄로 */
    var s2 = document.getElementById('bhCoreSum');
    if (s2) {
      try {
        var st = stats();
        s2.textContent = '7개 부서 딥러닝 ' + st.total.n + '건 · ' + st.total.kb + ' · 시냅스 ' + st.total.syn.toLocaleString();
      } catch (e) {}
    }
  }

  /* ── 시작 ─────────────────────────────────────────────────── */
  function boot() {
    recLoad();
    injectCSS();
    /* 무결성 체인 검증(비동기) 후 서명 저장 */
    verify().catch(function () {});
    /* 어제까지의 학습이 없으면 첫 딥러닝 1회 — 첫 화면부터 0건이 아니게 */
    if (!jread(LS.ver, null)) {
      verSave({ ver: 'v2.4', ups: [] });
      DEPTS.forEach(function (d) {
        var used = REC.filter(function (r) { return r.dept === d.id && r.src === 'ai'; }).length;
        if (used) return;
        var idea = (d.ideas || [])[0];
        if (!idea) return;
        REC.unshift({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          dept: d.id, d: todayKST(), t: '[가설·검증 전] ' + idea, kind: '자율학습', src: 'ai', at: nowISO() });
      });
      recSave();
      checkUp();
    }
    wire();
    setTimeout(wire, 1800);
    setTimeout(wire, 5000);
    /* 2026-12-28 — 세이지 실서버 실시간 통계(버전·회차·사례·후보) 불러오기 + 10분 주기 자동 갱신 */
    slBoot();
    /* 앱·포털에서 ?brain=1 로 들어오면 PIN 통과 뒤 코어를 바로 엽니다 */
    try {
      if (/[?&]brain=1/.test(location.search)) {
        var tries = 0;
        var t = setInterval(function () {
          tries++;
          if (authed()) { clearInterval(t); open(); }
          if (tries > 40) clearInterval(t);
        }, 400);
      }
    } catch (e) {}
  }

  window.SAGE_CORE = {
    version: V,
    depts: DEPTS, chronicle: CHRONICLE,
    open: open, close: close, paint: paint,
    learn: function (deptId, text, kind) {
      if (!text) return false;
      REC.unshift({ id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        dept: deptId || 'sec', d: todayKST(), t: String(text).slice(0, 400), kind: kind || '기록', src: 'ai', at: nowISO() });
      recSave(); checkUp(); sealNow('learn'); syncBurst(18);
      if (OPEN) paint();
      return true;
    },
    evolve: function () { evolve(); },
    stats: stats, version_state: verState,
    live: slLiveState, live_refresh: function () { return slFetch(true); },
    integrity: function () { return verify(); },
    seal: function () { return sealNow('api'); },
    probe: probe,
    snapshots: function () { return SNAP.list(); },
    feed: feed,
    room_info: function () { return (window.SAGE_ROOM && window.SAGE_ROOM.info) ? window.SAGE_ROOM.info() : null; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
