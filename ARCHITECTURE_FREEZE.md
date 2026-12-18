# 🛡️ LLANO 전사 불변 아키텍처 — 핵심 기능 동결·자동 검증 체계

> 회장 지시(2026-12-19): **"체계적인 구성으로 흔들리지 않게 설계를 짜서 항상 그 기능을 유지하게 짜줘."**
> 이 문서는 그 설계의 헌법이고, `CORE_FREEZE.json` 은 잠금 목록이며, `scripts/verify_core.py` ·
> `work/llano-api/scripts/verify_worker.py` · `.git/hooks/pre-commit` 은 그것을 강제하는 집행 기관입니다.
> 문서로만 적은 규칙은 흔들린다 — **검증을 통과하지 못하면 커밋도 배포도 되지 않게** 만들었습니다.

---

## 1. 레이어 분리 원칙 (흔들리지 않는 뼈대)

| 레이어 | 정체 | 바뀌는 빈도 | 규칙 |
|---|---|---|---|
| **L0 — 코어(동결)** | 권리분석 판정·주소 정규화·경매 매칭·리포트 계산, `/lookup` 응답 계약, 결제·입금·DB/Worker 라우트 | 거의 안 바뀜 | **잠금(SHA-256 + 앵커 계약). 통과 게이트 없이는 커밋·배포 불가.** |
| **L1 — 배선(반동결)** | index.html·analyzer.html 안의 조회 폼·조회 fetch·가드 호출 | 가끔 바뀜 | 코어 앵커(입력창 id·조회 URL·스크립트 로드)는 L0 계약으로 보호. 파일이 바뀌면 `ALLOW_CORE_CHANGE=1` 로 **검토 후** 통과. |
| **L2 — UI/디자인(자유)** | 배색, 폰트, 레이아웃, 문구, 애니메이션, 이미지 | 매일 | 코어 앵커와 API 계약을 건드리지 않는 선에서 **자유롭게** 변경. 단 커밋 훅의 구문·앵커·해시 검사는 항상 돈다. |

**핵심 원칙 3줄**
1. **UI 작업은 코어를 바꾸지 않는다.** UI 변경 커밋에는 코어 JS(`src/llano_addr_guard.js`, `src/llano_report.js`)가 끼지 않는다.
2. **코어 변경은 "검토된 예외"로만.** `ALLOW_CORE_CHANGE=1` 로 통과시키고, 모든 검사를 통과한 뒤 `--update` 로 잠금을 갱신한다. (해시 불일치만 우회 — 구문·앵커·금지어는 우회 불가)
3. **웹(프런트)과 API(Worker)는 각자의 게이트로 배포한다.** 앞 게이트 통과는 뒤 게이트 통과를 의미하지 않는다 — 둘 다 통과해야 배포 완료.

---

## 2. 자동 방어 3중 게이트

| 게이트 | 언제 | 무엇이 실행되나 | 실패하면 |
|---|---|---|---|
| **G1 커밋 훅** | `git commit` 직전 (매번) | `.git/hooks/pre-commit` → `python3 scripts/verify_core.py --hook` | **커밋 자체가 거부** (exit 1) |
| **G2 배포 게이트** | Worker 업로드 전·후 | `python3 scripts/verify_worker.py --static-only` (업로드 전) / `--live-only` (업로드 후) | 업로드 전: **업로드 중단** · 업로드 후: exit 2로 회귀 실패 경고 |
| **G3 수동/정기** | 언제든 | `python3 scripts/verify_core.py` · `python3 scripts/verify_worker.py` | exit 1 — 보고 |

### G1 — `scripts/verify_core.py` + `CORE_FREEZE.json` (프런트 코어)
잠금 대상 4개 파일 (`CORE_FREEZE.json` 이 단일 진실 원본):

| 파일 | 역할 | 검사 |
|---|---|---|
| `src/llano_addr_guard.js` | 주소 정규화(붙여쓰기·여러 주소) · 경매 매칭 가드 · `/lookup` 타이머 문구 구분 | 구문(quickjs 컴파일) · 앵커 7 · 금지어 1 · SHA-256 |
| `src/llano_report.js` | 권리분석 리포트 · 브이월드 지적/공시지가 미확인 안내 | 구문 · 앵커 5 · 금지어 1 · SHA-256 |
| `index.html` | 메인 허브 — `#heroAddr` 조회 폼 · 「여러 지번 한 번에」 · `/lookup` 배선 | 구문(인라인 `<script>` 30개 컴파일) · 앵커 11 · 금지어 1 · SHA-256 |
| `analyzer.html` | RE:NPL Pro — `#rights-addr` 조회 폼 · `#c5Addr` · `/lookup` 배선 | 구문(인라인 `<script>` 27개 컴파일) · 앵커 8 · 금지어 1 · SHA-256 |

검증 항목 4가지
1. **구문 오류 0건** — JS는 실행하지 않고 `new Function(code)` 로 컴파일만 검사(quickjs, 없으면 `node --check`→esprima 순서). HTML은 `src` 없는 인라인 `<script>` 전부를 같은 방식으로 컴파일.
2. **필수 기능 앵커 보존** — `CORE_FREEZE.json` 의 `mustAnchors` 가 파일에 그대로 존재해야 한다. 예:
   - `주소·사건번호 확인 안내` · `조회 연결 실패` · `조회 서버 응답 오류` · `function tmDone(ms, ok, kind)` · `.catch(function (eNet)`
   - `브이월드(VWorld) 응답 없음(점검·지연)` · `브이월드(VWorld) 서비스 점검·지연으로 공시지가를` · `data-llano-parcel-note`
   - `id="heroAddr"` · `id="heroMultiTog"` · `id="heroMultiBox"` · `id="heroMultiAddr"` · `id="heroMultiGo"` · `여러 주소가 한꺼번에 들어왔습니다` · `LLANO_MULTI.isMulti(raw)` · `heroMultiFillOpen`
   - `id="rights-addr"` · `id="btn-rights-addr"` · `id="rights-addr-result"` · `id="c5Addr"` · `var url = API_BASE + '/lookup?addr=' + encodeURIComponent(addr)` · `window.LLANO_ADDR_GUARD.scopeNote`
   - 스크립트 로드: `src="./src/llano_addr_guard.js` · `src="./src/llano_report.js`
3. **금지 문자열 부재** — 2026-12-19 시정된 옛 버그 문구 **`권리분석 중단`** 이 4개 파일 어디에도 되살아나면 실패.
4. **SHA-256 체크섬 잠금** — 파일 해시가 `CORE_FREEZE.json` 과 다르면 `ALLOW_CORE_CHANGE=1` 없이는 **무단 변조로 차단**.

### G1 설치·복원
`.git/hooks` 는 git 이 버전 관리하지 않으므로 원본을 저장소에 둔다.
- 원본: `scripts/hooks/pre-commit`
- 설치·복원: `bash scripts/install_hooks.sh` → `.git/hooks/pre-commit` 복사 + 실행권한
- 훅은 `scripts/verify_core.py --hook` 만 호출한다(로직 중복 없음).

### G2 — `work/llano-api/scripts/verify_worker.py` (백엔드 Worker)
**정적 (업로드 전 — 실패 시 업로드 중단)**
- `worker.js` 존재 / ES 모듈 구문 컴파일(import 3줄 제거 후 1.36M자 본문 컴파일, 남은 모듈 구문 0)
- import 계약: `./bjd_table.js` · `./vault_data.js` · `./receipts_data.js` (3파일 존재 + import 구문 3/3)
- 핵심 라우트 4종 핸들러 앵커:
  - `/health` → `if (path === '/health' || path === '/')`
  - `/lookup` → `if (path === '/lookup')`
  - `/shop/products` → `if (path === '/shop/products' && method === 'GET')`
  - `/ai/assistant-config` → `if (path === '/ai/assistant-config')`
- Worker 엔트리: `export default {` · `async fetch(request, env)`

**라이브 회귀 (업로드 후 — 실제 API 응답 계약)**
| # | 요청 | 통과 조건 |
|---|---|---|
| 1 | `GET /health` | HTTP 200 · `ok=true` · `service="llano-api"` |
| 2 | `GET /lookup?addr=서울 강남구 대치동 316&months=6` | 200 · `ok=true` · `geo.ok=true` · `geo.dong=대치동` · `geo.bun=0316` · `geo.ji=0000` · `bldg.ok=true` · `summary.lines` 비어있지 않음 |
| 3 | `GET /lookup?addr=서울 강남구 삼성로 212&months=6` | 200 · `ok=true` · 도로명이 **대치동 316**(은마아파트)으로 해석 · `bldg.ok=true` |
| 4 | `GET /lookup?addr=충남 태안군 안면읍 승언리 1&months=6` | 200 · `ok=true` · `geo.dong=안면읍 승언리` · `geo.bun=0001` · `landMode=true` |
| 5 | `GET /shop/products` (보조) | 200 · `ok=true` · `products` 배열 1개 이상 |
| 6 | `GET /ai/assistant-config` (보조) | 200 · `ok=true` · `personas` 배열 1개 이상 |

**배포 스크립트 연결**
- `deploy_1219_parcel_ttl.sh` — ⓪ 업로드 전 `verify_worker.py --static-only` → 실패 시 업로드 중단 / ③ 업로드 후 `--live-only` → 실패 시 exit 2
- `deploy.sh` — ⓪ 업로드 전 정적 게이트 / ⑤ 배포 후 `--live-only`
- 새 `deploy_*.sh` 에는 업로드 전에 한 줄: `source "$(dirname "$0")/scripts/pre_deploy_gate.sh"`
- 직접 실행: `python3 scripts/verify_worker.py` (전체) · `--static-only` (배포 전) · `--live-only` (배포 후) · `--base URL` · `--timeout 90`

---

## 3. 수정 전후 필수 통과 게이트 (체크리스트)

### A. UI·디자인·문구만 바꿀 때 (`index.html` / `analyzer.html` 이 바뀜)
1. 수정 — **코어 앵커(`CORE_FREEZE.json` 의 mustAnchors)와 옛 버그 문구(`권리분석 중단`)를 건드리지 않는다.**
2. `python3 scripts/verify_core.py` → 해시 불일치로 막힌다(정상 — 파일이 바뀌었으므로).
3. 변경 diff를 검토하고 `ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py` → 구문·앵커·금지어 통과 확인.
4. `ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py --update` → `CORE_FREEZE.json` 해시 갱신.
5. `python3 scripts/verify_core.py` → **ALLOW 없이 PASS** 확인.
6. 커밋(훅이 다시 검증) → 푸시.

### B. 코어 기능을 고칠 때 (버그 시정 — `src/llano_addr_guard.js` / `src/llano_report.js` 등)
1. 왜 코어를 바꾸는지(사고 재현·기대 계약)를 먼저 적는다.
2. 수정 — 새 기능의 회귀를 막을 앵커/금지어가 필요하면 `CORE_FREEZE.json` 에 **같이** 추가한다.
3. `ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py` → 구문·앵커·금지어 통과 확인.
4. `ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py --update` → 잠금 해시 갱신.
5. `python3 scripts/verify_core.py` → ALLOW 없이 PASS.
6. 실제 라이브에서 회귀 확인(주소 3종 조회 등) 후 커밋 → 푸시 → 사이트 배포.

### C. API(Worker)를 바꿀 때 (`work/llano-api/worker.js` 등)
1. `python3 scripts/verify_worker.py --static-only` → PASS (실패 시 업로드 금지).
2. `bash deploy_1219_parcel_ttl.sh` (또는 `deploy.sh`) — 스크립트가 ⓪ 정적 게이트 → 업로드 → ③ 라이브 회귀를 자동 실행.
3. 라이브 회귀 실패(exit 2)면 즉시 `_bak_worker_*` 로 되돌리거나 원인 수정 후 재배포.

### D. 게이트 자체를 바꿀 때
- `CORE_FREEZE.json` · `scripts/verify_core.py` · `scripts/hooks/pre-commit` 변경도 같은 저장소 커밋이다. 변경 후 반드시 `python3 scripts/selftest_verify_core.py` (차단 테스트: 금지 문자열·구문 오류·앵커 누락·해시 변조 커밋 거부, ALLOW=1 로도 구문·앵커·금지어 차단, `--update` 규칙)로 훅이 살아 있는지 확인한다.

---

## 4. 실패 시 대응 (메시지 → 원인 → 조치)

| 메시지 | 원인 | 조치 |
|---|---|---|
| `[syntax] …` | 코어 JS·인라인 스크립트 구문 오류 | `ALLOW_CORE_CHANGE=1` 이어도 차단. 해당 오류 줄을 고친다. |
| `[anchor-missing] 파일 — name (text)` | 필수 기능 앵커가 사라짐 | 기능을 되살리거나, 의도된 계약 변경이면 `CORE_FREEZE.json` 의 앵커를 새 계약으로 갱신(검토 필수). |
| `[forbidden-present] … '권리분석 중단'` | 시정된 옛 버그 문구가 되살아남 | 문구 제거. 절대 우회하지 않는다. |
| `[hash-mismatch] …` | 코어 파일이 잠금 해시와 다름 | ① diff 검토 ② `ALLOW_CORE_CHANGE=1 … verify_core.py` ③ `--update` ④ ALLOW 없이 PASS 확인 → 커밋. |
| Worker 실패 `[정적]` | worker.js 구문·import·라우트 누락 | 업로드하지 말고 수정. |
| Worker 실패 `[라이브]` | 배포된 Worker 응답 계약 회귀 · 바인딩/시크릿/공공 API 상태 | `/health` → 바인딩(KV LEADS·Secret) → 해당 라우트 로그 순으로 확인. 직전 `_bak_worker_*` 로 롤백 검토. |

---

## 5. 설계 근거 — 2026-12-19 실제 사고 3건

| 사고 | 원인 | 이 체계가 막는 방법 |
|---|---|---|
| 도로명 후보 여러 개·입력 확인 같은 **정상 안내 응답에 `⚠ 권리분석 중단` 오표시** | 타이머 종료 함수가 성공/실패 2가지만 구분 | `function tmDone(ms, ok, kind)` · `주소·사건번호 확인 안내` · `조회 연결 실패` · `조회 서버 응답 오류` 앵커 + 금지어 `권리분석 중단` |
| 한 줄 주소칸에 **여러 주소가 붙여넣어져 공백으로 합쳐진 오매칭**(대치동 316 + 잠실동 40-1 → 대치동 40-1) | 입력칸이 `<input type=text>` 라 줄바꿈이 공백으로 소실 | `여러 주소가 한꺼번에 들어왔습니다` · `LLANO_MULTI.isMulti(raw)` · `heroMultiFillOpen` 앵커 |
| **브이월드 응답 없음(점검·지연) 시 '미확인'만 표시** | 원인·재조회 안내 부재 | `브이월드(VWorld) 응답 없음(점검·지연)` · `브이월드(VWorld) 서비스 점검·지연으로 공시지가를` · `data-llano-parcel-note` 앵커 |

---

## 6. 파일 지도

```
work/llano-repo/
  ARCHITECTURE_FREEZE.md          ← 이 문서 (헌법)
  CORE_FREEZE.json                ← 잠금 목록: 파일 · SHA-256 · mustAnchors · forbidden (단일 진실 원본)
  scripts/verify_core.py          ← G1/G3 프런트 코어 검증기 (구문·앵커·금지어·해시)
  scripts/hooks/pre-commit        ← G1 훅 원본 (→ .git/hooks/pre-commit)
  scripts/install_hooks.sh        ← 훅 설치·복원
  scripts/selftest_verify_core.py ← 게이트 자가 차단 테스트(16항목) — 게이트 변경 후 `python3 scripts/selftest_verify_core.py`
work/llano-api/
  scripts/verify_worker.py        ← G2 Worker 정적 + 라이브 회귀 검증기
  scripts/pre_deploy_gate.sh      ← 다른 deploy_*.sh 가 source 해 쓰는 업로드 전 정적 게이트
  deploy_1219_parcel_ttl.sh       ← ⓪ 정적 게이트 + ③ 라이브 회귀 자동 호출
  deploy.sh                       ← ⓪ 정적 게이트 + ⑤ 라이브 회귀 자동 호출
```

### 최초 설치 검증 결과 (2026-12-19)
- `python3 scripts/verify_core.py` → **PASS** (4/4 파일: 구문 OK · 앵커 31/31 · 금지어 위반 0 · SHA-256 일치)
- 차단 자가 테스트 16/16 PASS — 금지 문자열·구문 오류·앵커 누락·해시 변조 커밋 거부, `ALLOW_CORE_CHANGE=1` 로도 구문·앵커·금지어는 차단, `--update` 는 ALLOW 없이 거부·오류 있으면 미갱신
- `python3 scripts/verify_worker.py` → **PASS** (12/12: 정적 6 · 라이브 6)
- Worker 정적 차단 테스트 5/5 PASS — 구문 오류·라우트 앵커 누락·import 계약 위반 시 실패, 원복 후 PASS
