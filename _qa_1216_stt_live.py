#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2026-12-16 라이브 검수 — 3도메인 AI 비서: 음성인식→즉시 검색·텍스트 답변·자동 발화 0건

· llano.co.kr/ai/ (GitHub Pages) · llanoone.com/ai/ · llanoone.kr/ai/ (Cloudflare Pages)
· 실제 /ai/chat 을 호출하고, 음성인식만 가짜(SpeechRecognition 스텁)로 주입해
  '마이크 → 받아쓰기 → 검색 → 텍스트 답변' 파이프라인을 실측합니다.
"""
import os, sys, json
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"

INIT = r"""
window.__speakCalls = 0;
try { if (window.speechSynthesis) window.speechSynthesis.speak = function () { window.__speakCalls++; }; } catch (e) {}
window.__audioEls = 0;
(function () {
  var ce = document.createElement.bind(document);
  document.createElement = function (tag) {
    if (String(tag).toLowerCase() === 'audio') window.__audioEls++;
    return ce(tag);
  };
})();
window.__srStarts = 0;
window.SpeechRecognition = function () {
  var self = this;
  this.lang = ''; this.interimResults = false; this.continuous = true; this.maxAlternatives = 1;
  this.start = function () {
    window.__srStarts++;
    setTimeout(function () {
      var fin = [{ transcript: '오늘 서울 날씨 알려줘' }]; fin.isFinal = true;
      self.onresult && self.onresult({ resultIndex: 0, results: [fin] });
      setTimeout(function () { self.onend && self.onend({}); }, 30);
    }, 50);
  };
  this.stop = function () { setTimeout(function () { self.onend && self.onend({}); }, 0); };
  this.abort = function () {};
};
window.webkitSpeechRecognition = window.SpeechRecognition;
"""

TARGETS = [
    ("https://llano.co.kr/ai/", "PC", {"width": 1440, "height": 900}),
    ("https://llano.co.kr/ai/", "모바일", {"width": 390, "height": 844}),
    ("https://llanoone.com/ai/", "모바일", {"width": 390, "height": 844}),
    ("https://llanoone.kr/ai/", "PC", {"width": 1440, "height": 900}),
]

FAIL = []
def check(cond, label, extra=""):
    print(("  ✅ " if cond else "  ❌ ") + label + ((" — " + str(extra)) if extra else ""))
    if not cond:
        FAIL.append(label)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, "LD_LIBRARY_PATH": LIB},
                            args=["--no-sandbox", "--disable-dev-shm-usage"])
    for url, label, vp in TARGETS:
        print(f"[{url} · {label}]")
        ctx = br.new_context(viewport=vp, service_workers="block", locale="ko-KR")
        pg = ctx.new_page()
        errs, voice_calls, chat_reqs = [], [], []
        pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)[:200]))
        pg.on("console", lambda m: errs.append("console:" + m.text[:200]) if m.type == "error" else None)
        pg.on("request", lambda r: (voice_calls.append(r.url) if "/ai/voice" in r.url else None,
                                    chat_reqs.append(r.url) if "/ai/chat" in r.url else None))
        pg.add_init_script(INIT)
        pg.goto(url, wait_until="load", timeout=60000)
        pg.wait_for_timeout(2000)
        # 서비스워커·첫방문 시트 정리
        try:
            pg.evaluate("document.querySelectorAll('.sheet').forEach(function(s){ s.hidden = true; })")
        except Exception:
            pass
        ver = pg.evaluate("(function(){var s=[].slice.call(document.scripts).filter(function(x){return /app\\.js/.test(x.src)})[0];return s?s.src:'';})()")
        check("20261216stt1" in ver, "배포본 app.js 버전", ver.split("/ai/")[-1])
        code_ok = pg.evaluate("(function(){try{return typeof window.__qaProbe==='undefined';}catch(e){return true;}})()")
        n0 = len(chat_reqs)
        pg.evaluate("window.__audioEls = 0")
        pg.click("#btnMic")
        # 실제 답변 대기 (최대 45초)
        answered = False
        for _ in range(45):
            pg.wait_for_timeout(1000)
            if len(chat_reqs) > n0:
                t = pg.inner_text("#thread") if pg.locator("#thread").count() else ""
                if t and len(t) > 150:
                    answered = True
                    break
        txt = pg.inner_text("#thread") if pg.locator("#thread").count() else ""
        check(len(chat_reqs) - n0 == 1, "음성 1회 → /ai/chat 1회", len(chat_reqs) - n0)
        check(answered, "답변이 화면에 뜸(텍스트)", ("⚠ 오류문구" if "⚠" in txt else txt.replace("\n", " ")[:90]))
        check(pg.evaluate("window.__speakCalls") == 0, "speechSynthesis.speak 0건", pg.evaluate("window.__speakCalls"))
        check(pg.evaluate("window.__audioEls") == 0, "음성 대화용 <audio> 0건", pg.evaluate("window.__audioEls"))
        check(len(voice_calls) == 0, "/ai/voice-session 요청 0건", voice_calls[:2])
        check(pg.evaluate("(function(){var p=document.getElementById('voicePanel');return !p||p.hidden;})()"), "음성 대화 패널 열림 0건")
        check(pg.input_value("#input") == "", "입력창 비움")
        check(len(errs) == 0, "콘솔 오류 0건", errs[:3])
        name = url.replace("https://", "").replace("/ai/", "") + "_" + ("pc" if vp["width"] > 900 else "mob")
        pg.screenshot(path=f"/workspace/work/_1216_live_{name}.png")
        ctx.close()
    br.close()

print()
if FAIL:
    print("실패:", FAIL)
    sys.exit(1)
print("ALL PASS")
