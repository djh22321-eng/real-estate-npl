#!/usr/bin/env bash
# 🛡️ LLANO 핵심 코어 동결 pre-commit 훅 설치/복원 — 2026-12-19
#   .git/hooks 는 git 이 버전 관리하지 않으므로, 원본(scripts/hooks/pre-commit)을
#   저장소에 두고 이 스크립트로 언제든 복원합니다.
#   사용법: bash scripts/install_hooks.sh
set -euo pipefail
cd "$(dirname "$0")/.."

SRC="scripts/hooks/pre-commit"
GIT_DIR="$(git rev-parse --git-dir)"
DST="${GIT_DIR}/hooks/pre-commit"

if [ ! -f "$SRC" ]; then
  echo "❌ 원본 훅이 없습니다: $SRC" >&2
  exit 1
fi

mkdir -p "$(dirname "$DST")"
cp "$SRC" "$DST"
chmod +x "$DST"
echo "✅ pre-commit 훅 설치 완료: $DST"
echo "   · 검증: python3 scripts/verify_core.py --hook"
