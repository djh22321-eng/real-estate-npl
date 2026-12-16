#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 검수 — AI 비서 탭: 음성인식(STT) 즉시 검색 + 비서 자동 발화(TTS) 0건

① 마이크 → (가짜 SpeechRecognition) 받아쓰기 → 곧바로 /ai/chat 검색 → 텍스트 답변만 표시
② speechSynthesis.speak 호출 0건 · <audio> 생성 0건 · /ai/voice-session 요청 0건
③ 텍스트 질문도 동일하게 답변 · 중복 전송 1건 · 콘솔(pageerror) 0건
"""
import os, sys, threading, functools, http.server, socketserver, json, time
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
ROOT = "/workspace/work/llano-repo"
PORT = 0

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

handler = functools.partial(Q, directory=ROOT)
socketserver.ThreadingTCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
PORT = srv.server_address[1]
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()

INIT = r"""
window.__speakCalls = 0;
try {
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = function () { window.__speakCalls++; };
  }
} catch (e) {}
window.__audioEls = 0;
(function () {
  var ce = document.createElement.bind(document);
  document.createElement = function (tag) {
    if (String(tag).toLowerCase() === 'audio') window.__audioEls++;
    return ce(tag);
  };
})();
/* 가짜 음성인식 — 실제 마이크 없이 '말한 것처럼' 결과를 흘려보냅니다 */
window.__srStarts = 0;
window.__fakeText = '강남 아파트 시세 알려줘';
window.__fakeDouble = false;
window.SpeechRecognition = function () {
  var self = this;
  this.lang = ''; this.interimResults = false; this.continuous = true; this.maxAlternatives = 1;
  this.start = function () {
    window.__srStarts++;
    setTimeout(function () {
      var interim = [{ transcript: '강남 아파트' }];
      self.onresult && self.onresult({ resultIndex: 0, results: [interim] });
      setTimeout(function () {
        var fin = [{ transcript: window.__fakeText }]; fin.isFinal = true;
        self.onresult && self.onresult({ resultIndex: 0, results: [fin] });
        if (window.__fakeDouble) { self.onresult && self.onresult({ resultIndex: 0, results: [fin] }); }
        setTimeout(function () { self.onend && self.onend({}); }, 30);
      }, 60);
    }, 60);
  };
  this.stop = function () { setTimeout(function () { self.onend && self.onend({}); }, 0); };
  this.abort = function () {};
};
window.webkitSpeechRecognition = window.SpeechRecognition;
"""

chat_calls = []
voice_session_calls = []
FAIL = []

def check(cond, label, extra=""):
    print(("  ✅ " if cond else "  ❌ ") + label + ((" — " + str(extra)) if extra else ""))
    if not cond:
        FAIL.append(label)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, "LD_LIBRARY_PATH": LIB},
                            args=["--no-sandbox", "--disable-dev-shm-usage"])

    def new_page(viewport):
        ctx = br.new_context(viewport=viewport, service_workers="block")
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.on("console", lambda m: errs.append("console:" + m.text[:160]) if m.type == "error" else None)

        def on_chat(route):
            body = route.request.post_data or ""
            chat_calls.append(body[:400])
            reply = "강남구 아파트 2026년 12월 실거래 기준입니다.\n· 평균 매매가: 3.3㎡당 4,120만원\n· 전세가율: 51%\n· 최근 3개월 거래: 214건\n출처: 국토교통부 실거래가 공개시스템"
            route.fulfill(status=200, content_type="application/json",
                          body=json.dumps({"ok": True, "reply": reply, "chips": ["서초구도 비교"], "wallet": None}, ensure_ascii=False))

        def on_voice_session(route):
            voice_session_calls.append(route.request.url)
            route.fulfill(status=200, content_type="application/json", body='{"ok":false,"message":"stub"}')

        pg.route("**/ai/chat", on_chat)
        pg.route("**/ai/voice-session*", on_voice_session)
        pg.route("**/ai/voice-sdp*", on_voice_session)
        pg.add_init_script(INIT)
        return ctx, pg, errs

    # ── ① PC: 마이크(음성) → 즉시 검색
    print("[1] PC · 마이크 음성인식 → 즉시 검색")
    ctx, pg, errs = new_page({"width": 1440, "height": 900})
    pg.goto(f"http://127.0.0.1:{PORT}/ai/index.html", wait_until="load")
    pg.wait_for_timeout(1500)
    # 첫 방문 시트 닫기
    for sel in ["#profSkip", "#instOk"]:
        try:
            if pg.locator(sel).count() and pg.locator(sel).is_visible():
                pg.click(sel)
        except Exception:
            pass
    try:
        pg.evaluate("document.querySelectorAll('.sheet').forEach(function(s){ s.hidden = true; })")
    except Exception:
        pass
    n0 = len(chat_calls)
    pg.evaluate("window.__audioEls = 0")   # 음악 플레이어(music.js)가 미리 만드는 <audio>는 제외 — 마익 누른 뒤만 셉니다
    pg.click("#btnMic")
    pg.wait_for_timeout(2500)
    bodies = "\n".join(chat_calls[n0:])
    txt = pg.inner_text("#thread") if pg.locator("#thread").count() else pg.inner_text("body")
    check(len(chat_calls) - n0 == 1, "음성 1회 → /ai/chat 1회 호출", len(chat_calls) - n0)
    check("강남 아파트 시세 알려줘" in bodies, "받아쓴 문장이 그대로 검색어로 전송", bodies.splitlines()[0][:120] if bodies else "(없음)")
    check("실거래" in txt and "3.3㎡" in txt, "답변이 텍스트로 화면에 표시")
    check(pg.evaluate("window.__speakCalls") == 0, "speechSynthesis.speak 0건", pg.evaluate("window.__speakCalls"))
    check(pg.evaluate("window.__audioEls") == 0, "음성 대화용 <audio> 생성 0건", pg.evaluate("window.__audioEls"))
    check(len(voice_session_calls) == 0, "/ai/voice-session 요청 0건", voice_session_calls)
    check(pg.evaluate("(function(){var p=document.getElementById('voicePanel');return !p || p.hidden;})()"), "음성 대화 패널 열림 0건")
    check(pg.input_value("#input") == "", "검색 후 입력창 비움", repr(pg.inner_text("#input") if False else pg.input_value("#input")))
    check(len(errs) == 0, "PC 콘솔 오류 0건", errs[:3])
    pg.screenshot(path="/workspace/work/_1216_stt_pc.png")
    ctx.close()

    # ── ② PC: 텍스트 질문 + 중복 전송
    print("[2] PC · 텍스트 질문 · 중복 전송")
    ctx, pg, errs = new_page({"width": 1440, "height": 900})
    pg.goto(f"http://127.0.0.1:{PORT}/ai/index.html", wait_until="load")
    pg.wait_for_timeout(1200)
    pg.evaluate("document.querySelectorAll('.sheet').forEach(function(s){ s.hidden = true; })")
    n0 = len(chat_calls)
    pg.fill("#input", "오늘 서울 날씨 알려줘")
    pg.press("#input", "Enter")
    pg.wait_for_timeout(2000)
    check(len(chat_calls) - n0 == 1, "텍스트 1회 → /ai/chat 1회", len(chat_calls) - n0)
    check(pg.evaluate("window.__speakCalls") == 0, "텍스트 답변도 자동 읽어주기 0건")
    check(len(errs) == 0, "콘솔 오류 0건", errs[:3])

    # ── ③ 모바일: 음성인식 더블 파이널(중복) → 1회만 전송
    print("[3] 모바일 · 음성인식 중복 결과 → 1회만 전송")
    ctx.close()
    ctx, pg, errs = new_page({"width": 390, "height": 844})
    pg.goto(f"http://127.0.0.1:{PORT}/ai/index.html", wait_until="load")
    pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelectorAll('.sheet').forEach(function(s){ s.hidden = true; })")
    pg.evaluate("window.__fakeDouble = true")
    n0 = len(chat_calls)
    pg.evaluate("window.__audioEls = 0")
    pg.click("#btnMic")
    pg.wait_for_timeout(2500)
    check(len(chat_calls) - n0 == 1, "중복 final 결과에도 /ai/chat 1회", len(chat_calls) - n0)
    check(pg.evaluate("window.__speakCalls") == 0, "모바일 자동 발화 0건")
    check(pg.evaluate("window.__audioEls") == 0, "모바일 음성 대화용 <audio> 0건")
    check(pg.input_value("#input") == "", "중복 결과 뒤에도 입력창 깨끗", repr(pg.input_value("#input")))
    check(len(errs) == 0, "모바일 콘솔 오류 0건", errs[:3])
    pg.screenshot(path="/workspace/work/_1216_stt_mob.png")
    ctx.close()
    br.close()

print()
if FAIL:
    print("실패:", FAIL)
    sys.exit(1)
print("ALL PASS")
