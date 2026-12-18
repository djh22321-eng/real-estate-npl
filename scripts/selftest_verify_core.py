#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""verify_core.py + pre-commit 훅 자가 테스트 — 2026-12-19

게이트 변경 후 실행: python3 scripts/selftest_verify_core.py
코어 파일을 잠시 변조해 차단/허용을 확인하고, 원본·CORE_FREEZE.json 을 반드시 되돌린다.
(실패 경로 테스트는 git commit --allow-empty 가 훅에 의해 거부되는지 확인하므로 훅이 설치되어 있어야 한다.)
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)

CORE = ["src/llano_addr_guard.js", "src/llano_report.js", "index.html", "analyzer.html"]
BACKUP = Path(tempfile.mkdtemp(prefix="llano_coretest_"))
truth = {p: (ROOT / p).read_bytes() for p in CORE}
freeze_orig = (ROOT / "CORE_FREEZE.json").read_bytes()
results = []

def restore():
    for p, b in truth.items():
        (ROOT / p).write_bytes(b)
    (ROOT / "CORE_FREEZE.json").write_bytes(freeze_orig)

def run(cmd, env=None):
    e = dict(os.environ)
    e.pop("ALLOW_CORE_CHANGE", None)
    if env:
        e.update(env)
    r = subprocess.run(cmd, cwd=ROOT, env=e, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()

def check(name, cond, extra=""):
    results.append((name, bool(cond), extra))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  <<< " + extra[:600]))

def git_last():
    return subprocess.run(["git", "log", "-1", "--format=%H"], cwd=ROOT, capture_output=True, text=True).stdout.strip()

if not (ROOT / ".git" / "hooks" / "pre-commit").exists():
    print("❌ .git/hooks/pre-commit 이 없습니다 — 먼저 `bash scripts/install_hooks.sh` 로 훅을 설치하세요.")
    sys.exit(2)

last_before = git_last()
try:
    # 0) 기준선 PASS
    rc, out = run(["python3", "scripts/verify_core.py"])
    check("baseline verify_core PASS", rc == 0 and "✅ PASS" in out, out)

    # 1) 금지 문자열 + 해시 변조 → 훅이 실제 커밋 거부
    f = ROOT / "src/llano_addr_guard.js"
    f.write_bytes(truth["src/llano_addr_guard.js"] + "\n/* 권리분석 중단 */\n".encode())
    rc, out = run(["git", "commit", "--allow-empty", "-m", "hook test — must be rejected"])
    check("hook rejects forbidden string commit", rc != 0 and "커밋 거부" in out and "forbidden-present" in out, out)
    check("no commit was created on reject", git_last() == last_before, git_last())

    # 2) ALLOW_CORE_CHANGE=1 로도 금지 문자열은 통과 못 함
    rc, out = run(["python3", "scripts/verify_core.py"], env={"ALLOW_CORE_CHANGE": "1"})
    check("ALLOW=1 still fails on forbidden string", rc == 1 and "forbidden-present" in out, out)

    # 3) 구문 오류 → 훅 거부 (ALLOW=1 이어도 실패)
    f.write_bytes(truth["src/llano_addr_guard.js"] + "\nfunction broken( {\n".encode())
    rc, out = run(["git", "commit", "--allow-empty", "-m", "hook test syntax — must be rejected"])
    check("hook rejects syntax error commit", rc != 0 and "[syntax]" in out, out)
    rc, out = run(["python3", "scripts/verify_core.py"], env={"ALLOW_CORE_CHANGE": "1"})
    check("ALLOW=1 still fails on syntax error", rc == 1 and "[syntax]" in out, out)

    # 4) 필수 앵커 누락(주소 가드) → ALLOW=1 이어도 실패
    f.write_bytes(truth["src/llano_addr_guard.js"].replace("주소·사건번호 확인 안내".encode(), "주소 확인".encode()))
    rc, out = run(["python3", "scripts/verify_core.py"], env={"ALLOW_CORE_CHANGE": "1"})
    check("ALLOW=1 still fails on missing anchor (addr_guard)", rc == 1 and "anchor-missing" in out and "lookup-guide-title" in out, out)

    # 5) 필수 앵커 누락(index.html 다중 주소 가드) → ALLOW=1 이어도 실패
    idx = truth["index.html"].replace("여러 주소가 한꺼번에 들어왔습니다".encode(), "여러 주소가 들어왔습니다".encode())
    (ROOT / "index.html").write_bytes(idx)
    rc, out = run(["python3", "scripts/verify_core.py"], env={"ALLOW_CORE_CHANGE": "1"})
    check("ALLOW=1 still fails on missing anchor (index.html)", rc == 1 and "anchor-missing" in out and "multi-paste-guard" in out, out)
    (ROOT / "index.html").write_bytes(truth["index.html"])  # 원복

    # 6) 무해한 변경(주석) → ALLOW 없이는 해시 불일치로 FAIL, ALLOW=1 이면 PASS
    f.write_bytes(truth["src/llano_addr_guard.js"] + b"\n/* harmless change test */\n")
    rc, out = run(["python3", "scripts/verify_core.py"])
    check("hash mismatch blocks without ALLOW", rc == 1 and "[hash-mismatch]" in out, out)
    rc, out = run(["python3", "scripts/verify_core.py"], env={"ALLOW_CORE_CHANGE": "1"})
    check("ALLOW=1 allows hash mismatch when syntax+anchors OK", rc == 0 and "✅ PASS" in out and "ALLOW_CORE_CHANGE" in out, out)

    # 7) --update 는 ALLOW 없이 거부
    rc, out = run(["python3", "scripts/verify_core.py", "--update"])
    check("--update refused without ALLOW=1", rc == 2 and "ALLOW_CORE_CHANGE=1" in out, out)

    # 8) ALLOW=1 --update → 잠금 해시 갱신 → ALLOW 없이 PASS
    rc, out = run(["python3", "scripts/verify_core.py", "--update"], env={"ALLOW_CORE_CHANGE": "1"})
    cfg = json.loads((ROOT / "CORE_FREEZE.json").read_text(encoding="utf-8"))
    ent = [e for e in cfg["files"] if e["path"] == "src/llano_addr_guard.js"][0]
    new_sha = hashlib.sha256(f.read_bytes()).hexdigest()
    check("--update writes new sha256", rc == 0 and ent["sha256"] == new_sha, out)
    rc, out = run(["python3", "scripts/verify_core.py"])
    check("after --update, verify PASS without ALLOW", rc == 0 and "✅ PASS" in out, out)

    # 9) --update 는 앵커 오류가 있으면 잠금을 갱신하지 않음
    freeze_now = (ROOT / "CORE_FREEZE.json").read_bytes()
    f.write_bytes(truth["src/llano_addr_guard.js"].replace("주소·사건번호 확인 안내".encode(), "주소 확인".encode()))
    rc, out = run(["python3", "scripts/verify_core.py", "--update"], env={"ALLOW_CORE_CHANGE": "1"})
    check("--update blocked when anchor error exists", rc == 1 and (ROOT / "CORE_FREEZE.json").read_bytes() == freeze_now, out)
finally:
    restore()
    shutil.rmtree(BACKUP, ignore_errors=True)

# 10) 원복 확인
rc, out = run(["python3", "scripts/verify_core.py"])
check("restored tree verifies PASS", rc == 0 and "✅ PASS" in out, out)
st = subprocess.run(["git", "status", "--porcelain", "--", *CORE], cwd=ROOT, capture_output=True, text=True).stdout.strip()
check("core files clean in git after restore", st == "", st)

fails = [r for r in results if not r[1]]
print("\n%d/%d checks passed" % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
