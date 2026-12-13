#!/usr/bin/env python3
"""📁 자료함 — 「🔒 전 사업 소스 코드 GitHub 비공개 백업」 항목 추가 (여러 번 실행해도 안전).
서버 번들(vault_data.js)을 건드리지 않고, 화면(index.html)에서 목록 맨 앞에 합칩니다.
사용: python3 ceo/_vault_backup_patch.py [--check]
"""
import sys, io, os

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "index.html")
MARK = "VLOCAL_BACKUP_20261213"

DOC = r"""
  /* VLOCAL_BACKUP_20261213 ══════════ 🔒 비공개 백업 자료 (2026-12-13 대표님 지시) ══════════
     · 서버가 내려주는 자료 목록 맨 앞에 화면에서만 합칩니다(서버 번들 수정 없음).
     · 저장소·파일 수·보안 검사 결과는 실제 백업 결과(2026-12-13 12:30 KST) 그대로입니다. */
  var VLOCAL = [{
    id: 'backup-private',
    title: '🔒 전 사업 소스 코드 GitHub 비공개 백업 (306개 파일 · 51.6MB)',
    summary: '명운사주 · 달결(한/일) · 세이지 · 라노마켓 · llano-api 5개 폴더의 소스 원본을 비공개 저장소에 보관했습니다. 비밀키와 개인정보는 빼고 올렸습니다.',
    badge: '비공개 백업',
    tone: 'gold',
    flag: '대표님 GitHub 로그인 시 열람',
    date: '2026-12-13',
    tags: ['GitHub Private', '306개 파일', 'bundle', '복원', '보안 검사 0건'],
    links: [{ label: '비공개 저장소 열기', href: 'https://github.com/djh22321-eng/llano-group-private-backup' }],
    copy: [
      { label: '복원 명령 복사',
        text: 'git clone https://github.com/djh22321-eng/llano-group-private-backup.git' + '\n' +
              '# 이 컴퓨터에 있는 bundle 파일로 복원할 때' + '\n' +
              'git clone work/llano-group-private-backup-20261213.bundle llano-backup' },
      { label: 'ZIP 내려받기 안내 복사',
        text: 'GitHub 웹에서 저장소를 연 뒤 <> Code → Download ZIP 을 누르면 전체 소스를 ZIP 한 개로 받을 수 있습니다. (대표님 계정 로그인 필요)' }
    ],
    html: '' +
      '<h4>① 저장소</h4>' +
      '<table class="vt"><thead><tr><th>항목</th><th>내용</th></tr></thead><tbody>' +
      '<tr><td>주소</td><td>github.com/djh22321-eng/llano-group-private-backup</td></tr>' +
      '<tr><td>공개 범위</td><td><b>비공개(Private)</b> — 대표님 GitHub 계정으로 로그인해야 열립니다</td></tr>' +
      '<tr><td>파일 수</td><td><b>306개</b> (README · .gitignore 포함)</td></tr>' +
      '<tr><td>백업 기준</td><td>2026-12-13 12:30 (KST)</td></tr>' +
      '<tr><td>이 컴퓨터 원본</td><td>work/llano-group-private-backup-20261213.bundle (51.6MB)</td></tr>' +
      '</tbody></table>' +
      '<h4>② 담긴 5개 폴더</h4>' +
      '<table class="vt"><thead><tr><th>폴더</th><th>사업</th><th>내용</th></tr></thead><tbody>' +
      '<tr><td>saju/</td><td>명운사주</td><td>사이트 본체 index.html · assets(사진·영상) · PWA · 쿠폰 모듈</td></tr>' +
      '<tr><td>dalkyeol/</td><td>달결 (한국·일본)</td><td>한국판 + ja/ 일본판(약관·특상법 표기) · css · js(사주 엔진·룸·관리자)</td></tr>' +
      '<tr><td>sage-brain/</td><td>세이지 3D 두뇌</td><td>index.html · app/brain/engine.js · 데이터센터 배경</td></tr>' +
      '<tr><td>llanomarket/</td><td>라노마켓</td><td>index.html · 로고 · shop(상품·카탈로그·AI 비서) · 아이콘·PWA·sitemap</td></tr>' +
      '<tr><td>llano-api/</td><td>통합 API Worker</td><td>worker.js(약 790KB) · wrangler.toml · 운영 문서 · 패치 이력 28건 · 배포 스크립트</td></tr>' +
      '</tbody></table>' +
      '<h4>③ 보안상 일부러 뺀 것</h4>' +
      '<p>아래는 <b>비밀 값·개인정보</b>라서 저장소에 넣지 않았습니다. 운영 환경(Cloudflare Secret·KV)에는 그대로 있습니다.</p>' +
      '<ul>' +
      '<li>개인정보 암호화 키 · KV ID · 입금 웹훅 시크릿 (.pii_key, .kv_id, .deposit_webhook_secret.txt)</li>' +
      '<li>관제실 자료함·영수증 데이터 (vault_data.js, receipts_data.js — 고객·거래 정보 포함)</li>' +
      '<li>worker.js 백업본 약 50개 · QA 산출물 · 테스트 스크립트</li>' +
      '<li>saju/index.html 대표 계정의 <b>비밀번호 해시만</b> 가림(__REDACTED_ON_BACKUP__) · llano-api 문서의 KV 네임스페이스 ID 가림</li>' +
      '</ul>' +
      '<p>시크릿 검사 결과 — API 키 패턴 0건 · 키·인증서 파일 0건 · 주민등록번호 패턴 0건 · 실제 휴대폰번호 0건.</p>' +
      '<h4>④ 복원 방법</h4>' +
      '<ul>' +
      '<li><b>saju · dalkyeol · llanomarket</b> — 정적 사이트이므로 Cloudflare Pages나 GitHub Pages에 그대로 올리면 됩니다.</li>' +
      '<li><b>llano-api</b> — wrangler.toml 의 kv_namespaces.id 를 실제 KV ID 로 바꾸고, 비밀 값(OPENAI_API_KEY, ADMIN_PIN, SHOP_PIN, PII_ENCRYPTION_KEY, DATA_GO_KR_KEY, ADDR_KEY, VWORLD_KEY, ELEVENLABS_API_KEY, DEPOSIT_WEBHOOK_SECRET, MADANGS_KEY)을 등록한 뒤 npx wrangler deploy.</li>' +
      '<li><b>대표 계정</b> — saju/index.html 의 pwHash 를 새 비밀번호 해시로 바꿔야 로그인됩니다(사이트 안의 mysHash() 사용).</li>' +
      '</ul>' +
      '<p class="vnote">복원 명령과 ZIP 내려받기 안내는 위 <b>복사</b> 버튼으로 그대로 가져갈 수 있습니다.</p>'
  }];
"""


def main():
    s = io.open(PATH, encoding="utf-8").read()
    out = s
    res = []

    # 1) VMAP 한 줄
    if "'backup-private'" in out:
        res.append(("vmap", "이미 있음"))
    elif "  var VMAP = {" in out:
        out = out.replace("  var VMAP = {", "  var VMAP = {\n    /* 🔒 비공개 백업 — 프로그램·셋업 파일 섹터 */\n    'backup-private':      ['common', 'ops',   'prog'],", 1)
        res.append(("vmap", "넣음 ✓"))
    else:
        res.append(("vmap", "앵커 없음 ✗"))

    # 2) VLOCAL 정의 — VMAP 닫힘 뒤
    if "var VLOCAL = [" in out:
        res.append(("vlocal", "이미 있음"))
    else:
        # VMAP 객체의 끝: 다음 '  };' (VMAP 선언 후 첫 번째)
        i = out.find("  var VMAP = {")
        j = out.find("\n  };", i)
        if i > 0 and j > i:
            out = out[:j + 4] + DOC.replace("VLOCAL_BACKUP_20261213", MARK) + out[j + 4:]
            res.append(("vlocal", "넣음 ✓"))
        else:
            res.append(("vlocal", "앵커 없음 ✗"))

    # 3) vaultLoad 에서 목록 맨 앞에 합치기
    old = "      VDATA = v; VKEY = vB64(v.key);"
    if "VLOCAL[li]" in out:
        res.append(("merge", "이미 있음"))
    elif old in out:
        new = old + ("\n      /* 🔒 2026-12-13 비공개 백업 — 서버 자료 앞에 화면에서만 합칩니다 */\n"
                     "      try {\n"
                     "        var have = {};\n"
                     "        (VDATA.docs || []).forEach(function(x){ have[x.id] = 1; });\n"
                     "        for (var li = VLOCAL.length - 1; li >= 0; li--){\n"
                     "          if (!have[VLOCAL[li].id]) VDATA.docs.unshift(VLOCAL[li]);\n"
                     "        }\n"
                     "      } catch (e) { /* 합치기 실패해도 나머지 자료는 그대로 */ }")
        out = out.replace(old, new, 1)
        res.append(("merge", "넣음 ✓"))
    else:
        res.append(("merge", "앵커 없음 ✗"))

    for k, v in res:
        print(f"  {k:8s} {v}")
    bad = [k for k, v in res if "✗" in v]
    if "--check" in sys.argv:
        print("검사만 — 파일은 그대로입니다.")
        return 1 if bad else 0
    if out != s:
        io.open(PATH, "w", encoding="utf-8").write(out)
        print("index.html 저장 완료")
    else:
        print("index.html 변경 없음")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
