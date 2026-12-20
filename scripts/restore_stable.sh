#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════════════════
# 🆘 라노 전사 긴급 복구 — 안정 태그(예: stable-2026-12-21)로 코드 되돌리기
#   2026-12-21 · 관제실 「🆘 긴급 복구」 와 짝을 이루는 1줄 코드 롤백 스크립트
#
#   사용법 (llano-repo 폴더에서):
#     bash scripts/restore_stable.sh                # 최신 stable-* 태그로 main 되돌리기 (확인 후)
#     bash scripts/restore_stable.sh --yes          # 확인 없이 실행
#     bash scripts/restore_stable.sh --dry-run      # 미리보기만
#     bash scripts/restore_stable.sh stable-2026-12-21
#
#   · main 브랜치를 안정 태그 커밋으로 force-push 합니다 → GitHub Pages(llano.co.kr) 자동 재배포.
#   · 되돌리기 직전 main 은 before-restore-YYYYMMDDHHMMSS 태그로 보존합니다.
#   · Cloudflare Pages 4곳(명운사주·라노마켓·라노 앱·달결) + Cloudflare Worker + GitHub Pages
#     전체 복구는 외장 SSD 백업패키지의 restore_all.sh 로 한 번에 실행합니다.
#       downloads/라노_전사_완전복구_백업패키지_20261221.zip
#       SHA-256 50503036b71b829863aa48f921ef135ba32d599ec783e09d629c7b895f096b8b (519.5MB)
# ════════════════════════════════════════════════════════════════════════════
set -euo pipefail
cd "$(dirname "$0")/.."

YES=0
DRY=0
TAG=""
for a in "$@"; do
  case "$a" in
    --yes|-y) YES=1 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n '2,22p' "$0"; exit 0 ;;
    stable-*) TAG="$a" ;;
    *) echo "알 수 없는 인자: $a (--yes | --dry-run | stable-YYYY-MM-DD)"; exit 2 ;;
  esac
done

if [ -z "$TAG" ]; then
  TAG="$(git tag -l 'stable-*' | sort | tail -1)"
fi
if [ -z "$TAG" ]; then
  echo "❌ stable-* 태그가 없습니다. 먼저 안정 태그를 만들어 주세요."; exit 1
fi
TARGET_SHA="$(git rev-parse "${TAG}^{commit}" 2>/dev/null || true)"
if [ -z "$TARGET_SHA" ]; then
  echo "❌ 태그를 찾을 수 없습니다: ${TAG}"; git tag -l | tail -20; exit 1
fi

echo "🆘 되돌릴 안정 태그 : ${TAG} (${TARGET_SHA:0:7})"
echo "   현재 main        : $(git rev-parse --short HEAD)"
if [ "$DRY" = "1" ]; then
  echo "🔎 미리보기(--dry-run) — 되돌릴 커밋:"
  git log --oneline -5 "${TARGET_SHA}"
  exit 0
fi
if [ "$YES" != "1" ]; then
  echo ""
  echo "⚠️  main 브랜치를 ${TAG} 로 force-push 합니다. GitHub Pages(llano.co.kr)가 자동 재배포됩니다."
  read -r -p "계속하려면 RESTORE 라고 입력하세요: " ans
  if [ "$ans" != "RESTORE" ]; then echo "취소했습니다. 아무 것도 바뀌지 않았습니다."; exit 1; fi
fi

BACKUP_TAG="before-restore-$(date -u +%Y%m%d%H%M%S)"
git tag -f "${BACKUP_TAG}" HEAD >/dev/null
git push origin "refs/tags/${BACKUP_TAG}" >/dev/null 2>&1 || true
git push origin "refs/tags/${TAG}:refs/heads/main" --force
echo "✅ main 을 ${TAG} 로 되돌렸습니다. GitHub Pages 자동 재배포를 기다려 주세요."
echo "↩️  되돌리기 직전 상태는 태그 ${BACKUP_TAG} 로 보존했습니다."
echo "🧰 전체 복구(Cloudflare Pages 4곳·Worker·GitHub Pages): 외장 SSD 백업패키지 restore_all.sh 실행"
