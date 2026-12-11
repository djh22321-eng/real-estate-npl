#!/usr/bin/env python3
"""라노 3D 스튜디오 — 실시간 음성(WebRTC) 로컬 검수.

  python3 _qa_studio_rt_local.py [--addr "경기도 용인시 처인구 이동읍 천리 975-1"]

· 로컬에서 index.html 을 띄우고(오리진 http://localhost:8899 — Worker 허용 목록) 오브를 눌러
  실시간 음성 세션이 실제로 열리는지, 주소를 넣으면 lookup_address 도구로 **실제 조회**가 돌아
  카드·A4 리포트가 만들어지는지, 콘솔 오류가 0건인지 확인합니다.
· 마이크는 무음 wav 로 대신합니다(VAD 가 말을 감지해 끊지 않도록).
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
PORT = 8899
CHROME = os.environ.get('CHROME_BIN', "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell")
LIBPATH = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
OUT = "/workspace/downloads/_studio_rt"
SILENCE = "/workspace/work/tmp/rt/silence.wav"
ADDR = sys.argv[sys.argv.index('--addr') + 1] if '--addr' in sys.argv else '경기도 용인시 처인구 이동읍 천리 975-1'
WHO = sys.argv[sys.argv.index('--who') + 1] if '--who' in sys.argv else 'male'
NO_MIC = '--no-mic' in sys.argv
FORCE_WS = '--ws' in sys.argv
os.makedirs(OUT, exist_ok=True)

Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
Handler.log_message = lambda *a, **k: None


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), Handler)
    httpd.serve_forever()


def main():
    threading.Thread(target=serve, daemon=True).start()
    base = f"http://localhost:{PORT}/"
    errors, logs = [], []
    expected = []
    fails = []

    def check(name, cond, detail=''):
        print(('  OK  ' if cond else '  FAIL') + ' ' + name + ((' — ' + str(detail)) if detail and not cond else ''))
        if not cond:
            fails.append(name)

    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, 'LD_LIBRARY_PATH': LIBPATH}, args=[
            "--no-sandbox", "--disable-dev-shm-usage",
            "--autoplay-policy=no-user-gesture-required",
        ] + ([] if NO_MIC else [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            f"--use-file-for-fake-audio-capture={SILENCE}",
        ]))
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, permissions=([] if NO_MIC else ["microphone"]))
        pg = ctx.new_page()
        pg.on("console", lambda m: (errors.append(f"[console:{m.type}] {m.text}") if m.type == "error" else logs.append(m.text)))
        pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        pg.goto(base + "_qa_studio_host.html" + ("?rtws=1" if FORCE_WS else ""), wait_until="load", timeout=120000)
        pg.wait_for_timeout(2500)

        host = pg.locator("#llanoStudioHost")
        check("스튜디오 위젯 로드", host.count() == 1)
        orb = pg.locator("#orb")
        orb.click()
        pg.wait_for_timeout(1200)
        check("스튜디오 열림", pg.locator("#vr").get_attribute("class").find("on") >= 0, pg.locator("#vr").get_attribute("class"))

        # 실시간 음성 연결 — hfToggle 이 '켜짐' 으로 바뀌고 상태 문구가 듣는 중이 된다
        connected = False
        for _ in range(40):
            txt = pg.locator("#hfToggle").inner_text()
            if "켜짐" in txt:
                connected = True
                break
            pg.wait_for_timeout(500)
        check("실시간 음성 연결(WebRTC)", connected, pg.locator("#hfToggle").inner_text())
        pg.screenshot(path=f"{OUT}/studio_connected.png")

        sysmsg = pg.locator("#thread .sysline").all_inner_texts()
        print("   연결 방식:", pg.evaluate("window.__LLANO_STUDIO_RT ? JSON.stringify(window.__LLANO_STUDIO_RT()) : 'no-hook'"))
        print("   시스템 안내:", " | ".join(sysmsg[-3:]))
        check("연결 안내에 실시간 음성 표시", any("실시간 음성 연결" in s for s in sysmsg), sysmsg[-2:])

        # 실장 이름·음성 확인 (서버가 정한 보이스가 시스템 안내에 찍힘)
        joined = " ".join(sysmsg)
        check("김도현 echo 표시", ("김도현" in joined and "echo" in joined), joined[-160:])

        # 여성 실장으로 전환 — 목소리는 세션 중에 못 바꾸므로 다시 연결돼야 합니다
        if WHO == 'female':
            pg.locator('#whoSwitch button[data-who="female"]').click()
            pg.wait_for_timeout(1200)
            okf = False
            for _ in range(40):
                joined = " ".join(pg.locator("#thread .sysline").all_inner_texts())
                if "서지윤" in joined and "marin" in joined:
                    okf = True
                    break
                pg.wait_for_timeout(500)
            check("서지윤 marin 표시(전환 후 재연결)", okf, joined[-200:])

        # 주소를 넣으면 도구 호출 → 실제 조회 → 카드/리포트
        pg.locator("#askInput").fill(ADDR)
        pg.locator("#send").click()
        got_card = False
        for _ in range(60):
            names = pg.evaluate("Array.from(document.querySelectorAll('#llanoStudioHost')).length")
            sysmsg2 = pg.locator("#thread .sysline").all_inner_texts()
            if any("실제 조회 완료" in s for s in sysmsg2):
                got_card = True
                break
            pg.wait_for_timeout(500)
        check("실제 /lookup 조회 완료", got_card, sysmsg2[-3:])
        if not got_card:
            print("   대화:", " || ".join(pg.locator("#thread .bub").all_inner_texts())[:900])
            print("   자막:", pg.locator("#liveSub").inner_text()[:300])
            sysmsg2 = pg.locator("#thread .sysline").all_inner_texts()
            got_card = any("실제 조회 완료" in s for s in sysmsg2)
        pg.wait_for_timeout(1500)

        # 카드·미리보기·무대 지표에 실제 주소 반영
        prev = pg.locator("#prevInner").inner_text()
        check("A4 리포트에 주소 반영", ("천리" in prev or "대치" in prev or "서운" in prev or "승언" in prev), prev[:120])
        check("리포트에 실제 조회 표기", "실제 조회" in prev or "조회 시각" in prev, prev[:160])
        holo = pg.locator("#holoAddr").inner_text()
        print("   무대 주소:", holo)
        listing = pg.locator("#thread .lcard").count()
        check("카드 생성", listing >= 1, listing)

        # PDF 생성(파일 저장) — 실제 조회 결과로
        try:
            with pg.expect_download(timeout=60000) as dl:
                pg.locator("#dlPanel").click()
            d = dl.value
            path = f"{OUT}/{d.suggested_filename}"
            d.save_as(path)
            check("PDF 다운로드", os.path.exists(path) and os.path.getsize(path) > 20000, path)
        except Exception as e:
            check("PDF 다운로드", False, str(e)[:160])

        ps = pg.locator("#talkState").inner_text()
        check("말하는 중/듣는 중 상태 표시", ps in ("말하는 중", "듣는 중", "대기", "분석 중"), ps)
        empty_bubs = pg.evaluate("Array.from(document.querySelectorAll('#llanoStudioHost .bub')).filter(b=>!b.textContent.trim()).length")
        check("빈 말풍선 없음", empty_bubs == 0, empty_bubs)
        pg.screenshot(path=f"{OUT}/studio_report.png")

        # 관리자 패널(잘못된 PIN → 메시지)
        pg.locator("#adminBtn").click()
        pg.wait_for_timeout(400)
        panel_open = pg.locator("#adminPanel").is_visible()
        check("관리자 패널 열림", panel_open, panel_open)
        if panel_open:
            pg.locator("#adminPin").fill("0000")
            pg.locator("#adminOk").click()
            pg.wait_for_timeout(4000)
            msg = pg.locator("#adminMsg").inner_text()
            check("틀린 PIN 거절", "맞지 않" in msg or "❌" in msg, msg)
            # 틀린 PIN 을 일부러 넣었으므로 그 401 은 예상된 응답입니다(자바스크립트 오류 아님).
            expected.append("status of 401")
            pg.screenshot(path=f"{OUT}/studio_admin_pin.png")
            pg.locator("#adminCancel").click()

        # 모바일 폭에서도 관리자 버튼·음성 버튼이 보이는지
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.wait_for_timeout(700)
        check("모바일 관리자 버튼 노출", pg.locator("#adminBtn").is_visible())
        pg.screenshot(path=f"{OUT}/studio_mobile.png")

        ctx.close(); br.close()

    real_errors = [e for e in errors if "favicon" not in e and not any(x in e for x in expected)]
    check("콘솔 오류 0건", len(real_errors) == 0, "\n     ".join(real_errors[:6]))
    print("\n결과: %s" % ("전부 통과" if not fails else ("실패 %d건: %s" % (len(fails), ", ".join(fails)))))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
