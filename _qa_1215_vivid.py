#!/usr/bin/env python3
"""2026-12-15 — LLANO One 🌿 선명한 대초원(vivid) 테마 검수.
로컬 http.server + Playwright 로 PC/모바일 스크린샷을 찍어 글씨 선명도를 육안 확인합니다.
사용: python3 _qa_1215_vivid.py [PORT] [OUTDIR]
"""
import os, sys, threading, http.server, socketserver, functools, json, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/llano-repo"
CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8823
OUT = sys.argv[2] if len(sys.argv) > 2 else "/workspace/work/_1215_vivid"
os.makedirs(OUT, exist_ok=True)


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Q, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


SET_LOCAL = """
localStorage.setItem('llano.one.lang.v1','ko');
localStorage.setItem('llano.theme.v1','vivid');
localStorage.setItem('llano.theme.rail.v1','vivid');
localStorage.setItem('llano.theme.sns.v1','vivid');
"""

FAKE_MSGS = """
(function(){
  var t = document.getElementById('thread');
  var d = document.createElement('div'); d.className = 'daypill'; d.textContent = '📅 2026년 12월 15일 화요일';
  t.appendChild(d);
  var m1 = document.createElement('div'); m1.className = 'msg';
  m1.innerHTML = '<div class="avatar"><img src="/ai/jayeon_avatar.png" alt=""></div><div class="col"><div class="name">라노 AI · 자연</div>'
    + '<div class="body"><div class="bubble">네, <b>선명한 대초원</b> 테마입니다. 새파란 하늘과 푸른 초원이 그대로 보이고, 글씨는 흰 카드 위 진검정이라 또렷합니다.</div><span class="time">오후 3:21</span></div></div>';
  t.appendChild(m1);
  var m2 = document.createElement('div'); m2.className = 'msg me';
  m2.innerHTML = '<div class="col"><div class="body"><span class="time">오후 3:22</span><div class="bubble">좋아, 이 바탕색으로 계속 쓸게</div></div></div>';
  t.appendChild(m2);
  var m3 = document.createElement('div'); m3.className = 'msg';
  m3.innerHTML = '<div class="avatar"><img src="/ai/jayeon_avatar.png" alt=""></div><div class="col"><div class="name">라노 AI · 자연</div>'
    + '<div class="body"><div class="bubble">초원 위에서도 이름·시간·안내 글씨까지 모두 읽히도록 흰 칩을 얹었습니다.</div><span class="time">오후 3:23</span></div></div>';
  t.appendChild(m3);
  t.scrollTop = 0;
})();
"""


def run():
    httpd = serve()
    base = "http://127.0.0.1:%d/ai/" % PORT
    errs = []
    shots = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, "LD_LIBRARY_PATH": LIB},
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader"])

        # ── ① PC 1440 — 테마 선택 시트에 새 테마 카드 확인
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
        ctx.add_init_script(SET_LOCAL)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("PC pageerror: %s" % e))
        pg.goto(base, wait_until="domcontentloaded")
        pg.wait_for_timeout(1800)
        pg.evaluate("try{window.LLANO18.setLang('ko')}catch(e){}")
        pg.wait_for_timeout(300)
        try:
            if pg.is_visible("#profSkip"):
                pg.click("#profSkip")
                pg.wait_for_timeout(400)
        except Exception as e:
            errs.append("profSkip: %s" % e)
        pg.screenshot(path=os.path.join(OUT, "01_pc_vivid_welcome.png"), full_page=False)
        shots["pc_welcome"] = os.path.join(OUT, "01_pc_vivid_welcome.png")

        # 테마 시트
        pg.click("#btnMore")
        pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(OUT, "02_pc_moremenu.png"))
        pg.click("#moreMenu button[data-act='theme']")
        pg.wait_for_timeout(500)
        pg.screenshot(path=os.path.join(OUT, "03_pc_theme_sheet.png"))
        # 시트를 아래로 스크롤해 새 테마 카드까지
        pg.evaluate("var c=document.querySelector('#sheetTheme .sheet-card'); c.scrollTop=c.scrollHeight;")
        pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(OUT, "04_pc_theme_sheet_scrolled.png"))
        grid_txt = pg.inner_text("#themeGrid")
        vivid_btn = pg.eval_on_selector_all(
            "#themeGrid button",
            "els => els.map(e => ({theme:e.getAttribute('data-theme'), on:e.classList.contains('on'), txt:e.innerText.trim()}))",
        )
        body_theme = pg.evaluate("document.body.getAttribute('data-theme')")
        pg.click("#themeDone")
        pg.wait_for_timeout(200)

        # 말풍선 강제 렌더 → 글씨 선명도
        pg.evaluate(FAKE_MSGS)
        pg.wait_for_timeout(500)
        pg.screenshot(path=os.path.join(OUT, "05_pc_vivid_chat.png"))
        shots["pc_chat"] = os.path.join(OUT, "05_pc_vivid_chat.png")

        # SNS 톡
        pg.click("#modeTabs button[data-mode='sns']")
        pg.wait_for_timeout(700)
        pg.screenshot(path=os.path.join(OUT, "06_pc_vivid_sns.png"))
        shots["pc_sns"] = os.path.join(OUT, "06_pc_vivid_sns.png")
        ctx.close()

        # ── ② 모바일 390x844
        m = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        m.add_init_script(SET_LOCAL)
        mp = m.new_page()
        mp.on("pageerror", lambda e: errs.append("MO pageerror: %s" % e))
        mp.goto(base, wait_until="domcontentloaded")
        mp.wait_for_timeout(1800)
        mp.evaluate("try{window.LLANO18.setLang('ko')}catch(e){}")
        mp.wait_for_timeout(300)
        try:
            if mp.is_visible("#profSkip"):
                mp.click("#profSkip")
                mp.wait_for_timeout(400)
        except Exception as e:
            errs.append("mob profSkip: %s" % e)
        mp.screenshot(path=os.path.join(OUT, "07_mob_vivid_welcome.png"))
        shots["mob_welcome"] = os.path.join(OUT, "07_mob_vivid_welcome.png")
        mp.evaluate(FAKE_MSGS)
        mp.wait_for_timeout(400)
        mp.screenshot(path=os.path.join(OUT, "08_mob_vivid_chat.png"))
        shots["mob_chat"] = os.path.join(OUT, "08_mob_vivid_chat.png")

        # 모바일 테마 시트
        mp.evaluate("document.getElementById('sheetTheme').hidden=false")
        mp.wait_for_timeout(300)
        mp.evaluate("var c=document.querySelector('#sheetTheme .sheet-card'); c.scrollTop=c.scrollHeight*0.42;")
        mp.wait_for_timeout(200)
        mp.screenshot(path=os.path.join(OUT, "09_mob_theme_sheet.png"))
        shots["mob_sheet"] = os.path.join(OUT, "09_mob_theme_sheet.png")
        # 실제로 버튼을 눌러 적용되는지
        mp.evaluate("document.getElementById('sheetTheme').hidden=true")
        mp.evaluate("""
          localStorage.removeItem('llano.theme.v1');
          var b=document.querySelector('#themeGrid button[data-theme=vivid]');
          document.getElementById('sheetTheme').hidden=false; b.click();
        """)
        mp.wait_for_timeout(500)
        applied = mp.evaluate("document.body.getAttribute('data-theme')")
        bg = mp.evaluate("getComputedStyle(document.getElementById('thread')).backgroundImage")
        mp.screenshot(path=os.path.join(OUT, "10_mob_vivid_after_click.png"))
        shots["mob_after_click"] = os.path.join(OUT, "10_mob_vivid_after_click.png")
        m.close()
        br.close()

    httpd.shutdown()
    print(json.dumps({
        "shots": shots,
        "theme_grid_buttons": vivid_btn,
        "grid_text_has_vivid": "선명한 대초원" in grid_txt,
        "body_theme_initial": body_theme,
        "body_theme_after_click": applied,
        "thread_bg": bg[:220],
        "errors": errs,
    }, ensure_ascii=False, indent=2))


run()
