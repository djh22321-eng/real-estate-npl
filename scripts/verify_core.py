#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
🛡️ LLANO 전사 핵심 코어 동결 검증 (CORE FREEZE GATE) — 2026-12-19
===============================================================================
무엇을 지키나
  ① JS 구문 오류 0건  — 코어 JS·HTML 인라인 <script> 를 실행 없이 컴파일 검사
  ② 필수 기능 앵커    — CORE_FREEZE.json 의 mustAnchors 가 실제 파일에 그대로 존재
  ③ 금지 문자열 부재  — 시정된 옛 버그 문구(forbidden)가 되살아나지 않음
  ④ SHA-256 잠금      — CORE_FREEZE.json 의 해시와 다르면 무단 변조로 보고 차단

사용법
  python3 scripts/verify_core.py                 # 검증 (커밋 훅·배포 전 게이트)
  python3 scripts/verify_core.py --hook          # pre-commit 훅용 간단 출력
  ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py
        → 의도된 코어 변경일 때 SHA-256 불일치만 '허용'(구문·앵커·금지어 검사는 그대로 필수)
  ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py --update
        → 모든 검사를 통과한 뒤 CORE_FREEZE.json 의 해시·바이트를 새 값으로 갱신

  ※ ALLOW_CORE_CHANGE 는 해시 불일치만 우회합니다. 구문 오류·앵커 누락·금지 문자열은
     ALLOW_CORE_CHANGE=1 로도 절대 통과하지 못합니다.
  ※ 이 파일은 커밋 훅(.git/hooks/pre-commit ← scripts/hooks/pre-commit)과
     work/llano-api 배포 스크립트가 자동으로 호출합니다. — ARCHITECTURE_FREEZE.md 참고
===============================================================================
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FREEZE = ROOT / "CORE_FREEZE.json"
ALLOW = os.environ.get("ALLOW_CORE_CHANGE", "").strip().lower() in ("1", "true", "yes", "on")

SCRIPT_RE = re.compile(r"<script\b([^>]*)>(.*?)</script\s*>", re.S | re.I)
JS_TYPES = ("", "text/javascript", "application/javascript", "module")


# ─────────────────────────────── 유틸 ───────────────────────────────
def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def extract_inline_scripts(html: str) -> list[str]:
    """src 가 없는 인라인 <script> 본문만 추출(JSON-LD 등 비-JS type 제외)."""
    out: list[str] = []
    for m in SCRIPT_RE.finditer(html):
        attrs, body = m.group(1), m.group(2)
        if re.search(r"\bsrc\s*=", attrs, re.I):
            continue
        tm = re.search(r"""\btype\s*=\s*["']?([^"'\s>]+)""", attrs, re.I)
        if tm and tm.group(1).lower() not in JS_TYPES:
            continue
        out.append(body)
    return out


_QUICKJS = None


def _quickjs_ctx():
    """quickjs Context 를 한 번만 만든다(없으면 None)."""
    global _QUICKJS
    if _QUICKJS is None:
        try:
            import quickjs  # pip install quickjs

            _QUICKJS = quickjs.Context()
        except Exception:
            _QUICKJS = False
    return _QUICKJS or None


def compile_js(code: str, label: str) -> list[str]:
    """JS 구문만 검사(실행 안 함). 오류 메시지 목록 반환 — 빈 목록이면 통과.

    1순위 quickjs: new Function(code) 로 컴파일만 하고 호출하지 않는다.
       → DOM·window 없이도 구문 오류만 정확히 잡고, 빠르다.
    2순위 node --check / esprima (quickjs 가 없는 환경).
    """
    ctx = _quickjs_ctx()
    if ctx is not None:
        try:
            ctx.eval("new Function(%s)" % json.dumps(code))
            return []
        except Exception as e:  # quickjs.JSException 포함
            msg = str(e).strip().splitlines()[0] if str(e).strip() else repr(e)
            return ["%s — %s" % (label, msg[:300])]

    node = shutil.which("node")
    if node:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tf:
            tf.write(code)
            tmp = tf.name
        try:
            r = subprocess.run([node, "--check", tmp], capture_output=True, text=True)
            if r.returncode == 0:
                return []
            err = (r.stderr or r.stdout).strip().splitlines()
            return ["%s — %s" % (label, (err[0] if err else "node --check 실패")[:300])]
        finally:
            try:
                os.unlink(tmp)
            except OSError:
                pass

    try:
        import esprima  # pip install esprima

        esprima.parseScript(code)
        return []
    except ImportError:
        return ["%s — JS 구문 검사 런타임이 없습니다(quickjs · node · esprima 모두 없음)" % label]
    except Exception as e:
        msg = str(e).strip().splitlines()[0] if str(e).strip() else repr(e)
        return ["%s — %s" % (label, msg[:300])]


def short_hash(h: str) -> str:
    return (h or "")[:12] + "…"


# ─────────────────────────────── 검증 ───────────────────────────────
def verify(update: bool = False, hook: bool = False) -> int:
    tag = "🛡️ LLANO CORE FREEZE"
    if not FREEZE.exists():
        print("%s ❌ FAIL — CORE_FREEZE.json 이 없습니다: %s" % (tag, FREEZE))
        return 1
    try:
        cfg = json.loads(FREEZE.read_text(encoding="utf-8"))
    except Exception as e:
        print("%s ❌ FAIL — CORE_FREEZE.json 을 읽을 수 없습니다: %s" % (tag, e))
        return 1

    entries = cfg.get("files") or []
    if not entries:
        print("%s ❌ FAIL — CORE_FREEZE.json 에 files 가 비어 있습니다" % tag)
        return 1

    if update and not ALLOW:
        print("%s ❌ --update 는 ALLOW_CORE_CHANGE=1 과 함께만 실행할 수 있습니다" % tag)
        print("   · 의도된 코어 변경 확인 후: ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py --update")
        return 2

    errors: list[str] = []
    warnings: list[str] = []
    report: list[str] = []
    updated: list[str] = []

    for ent in entries:
        path = ent.get("path", "?")
        kind = (ent.get("kind") or "js").lower()
        f = ROOT / path
        if not f.exists():
            errors.append("[missing] %s — 잠금 대상 파일이 없습니다" % path)
            report.append("  ❌ %-28s 파일 없음" % path)
            continue

        data = f.read_bytes()
        actual_sha = sha256_bytes(data)
        actual_bytes = len(data)
        expected_sha = ent.get("sha256") or ""
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError as e:
            errors.append("[encoding] %s — UTF-8 이 아닙니다: %s" % (path, e))
            report.append("  ❌ %-28s UTF-8 아님" % path)
            continue

        # ② 필수 앵커
        must = ent.get("mustAnchors") or []
        miss = [a for a in must if not a.get("text") or a["text"] not in text]
        for a in miss:
            errors.append(
                "[anchor-missing] %s — %s ('%s') · %s"
                % (path, a.get("name", "?"), a.get("text", ""), a.get("desc", ""))
            )

        # ③ 금지 문자열
        forb = ent.get("forbidden") or []
        bad = [a for a in forb if a.get("text") and a["text"] in text]
        for a in bad:
            errors.append(
                "[forbidden-present] %s — %s ('%s') · %s"
                % (path, a.get("name", "?"), a.get("text", ""), a.get("desc", ""))
            )

        # ① 구문 검사
        syn_errs: list[str] = []
        n_inline = 0
        if kind == "js":
            syn_errs = compile_js(text, path)
        elif kind == "html":
            blocks = extract_inline_scripts(text)
            n_inline = len(blocks)
            if n_inline == 0:
                errors.append("[syntax] %s — 인라인 <script> 를 하나도 찾지 못했습니다" % path)
            for i, body in enumerate(blocks):
                syn_errs.extend(compile_js(body, "%s 인라인 <script> #%d" % (path, i + 1)))
        else:
            errors.append("[config] %s — 알 수 없는 kind=%r (js|html 만 지원)" % (path, kind))

        for s in syn_errs:
            errors.append("[syntax] %s" % s)

        # ④ SHA-256 잠금
        hash_ok = actual_sha == expected_sha
        if not hash_ok:
            msg = "[hash-mismatch] %s — 기대 %s / 실제 %s (%s → %s bytes)" % (
                path,
                short_hash(expected_sha),
                short_hash(actual_sha),
                ent.get("bytes", "?"),
                actual_bytes,
            )
            if update or ALLOW:
                warnings.append(msg + " → ALLOW_CORE_CHANGE=1 허용")
            else:
                errors.append(msg)

        if update and hash_ok is False:
            updated.append(path)

        ok_row = (not miss) and (not bad) and (not syn_errs) and (hash_ok or update or ALLOW)
        syn_txt = "구문 OK" + ("(인라인 %d)" % n_inline if kind == "html" else "")
        hash_txt = "SHA-256 일치" if hash_ok else ("SHA-256 변경 허용" if (update or ALLOW) else "SHA-256 불일치")
        report.append(
            "  %s %-28s %s · 앵커 %d/%d · 금지어 위반 %d · %s"
            % ("✓" if ok_row else "✗", path, syn_txt, len(must) - len(miss), len(must), len(bad), hash_txt)
        )

    # --update: 해시 불일치 외 오류가 없을 때만 CORE_FREEZE.json 갱신
    if update:
        if errors:
            if not hook:
                print("%s ❌ --update 중단 — 해시 외 검증 오류가 있어 잠금을 갱신하지 않았습니다" % tag)
                for e in errors:
                    print("   · " + e)
            return 1
        for ent in entries:
            f = ROOT / ent["path"]
            data = f.read_bytes()
            ent["sha256"] = sha256_bytes(data)
            ent["bytes"] = len(data)
        cfg["lockedAt"] = __import__("datetime").date.today().isoformat()
        FREEZE.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("%s 🔓 CORE_FREEZE.json 잠금 갱신 완료 — %s" % (tag, ", ".join(updated) or "(변경 없음)"))
        print("   · 이제 ALLOW_CORE_CHANGE 없이 `python3 scripts/verify_core.py` 가 PASS 하는지 확인하고 커밋하세요.")
        return 0

    if hook:
        if errors:
            print("%s ❌ FAIL — 핵심 코어 검증 실패 (%d건)" % (tag, len(errors)))
            for e in errors:
                print("   · " + e)
            for w in warnings:
                print("   ⚠ " + w)
            return 1
        print("%s ✅ PASS — 핵심 코어 %d개 파일 잠금 상태 정상" % (tag, len(entries)))
        return 0

    print("%s 검증 — %s" % (tag, FREEZE.name))
    for row in report:
        print(row)
    for w in warnings:
        print("  ⚠ " + w)
    if errors:
        print("")
        print("❌ FAIL — %d개 오류" % len(errors))
        for e in errors:
            print("   · " + e)
        if any(e.startswith("[hash-mismatch]") for e in errors):
            print("")
            print("   → 의도된 코어 변경이라면: 수정 내용을 검토한 뒤")
            print("     ① ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py   (구문·앵커 검사 통과 확인)")
            print("     ② ALLOW_CORE_CHANGE=1 python3 scripts/verify_core.py --update  (잠금 해시 갱신)")
            print("     ③ python3 scripts/verify_core.py                      (ALLOW 없이 PASS 확인) → 커밋")
        return 1
    print("")
    print("✅ PASS — 핵심 코어 %d개 파일 모두 잠금 상태 그대로" % len(entries))
    return 0


def main(argv: list[str]) -> int:
    update = "--update" in argv
    hook = "--hook" in argv
    unknown = [a for a in argv if a not in ("--update", "--hook")]
    if unknown:
        print("알 수 없는 인자: %s" % " ".join(unknown))
        print("사용법: python3 scripts/verify_core.py [--hook] [--update]")
        return 2
    return verify(update=update, hook=hook)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
