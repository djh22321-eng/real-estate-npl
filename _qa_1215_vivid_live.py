#!/usr/bin/env python3
"""2026-12-15 — 라이브(llanoone.com/ai/)에서 🌿 선명한 대초원(vivid) 테마 실제 적용 검수.
테마 시트에서 새 테마를 직접 눌러 적용 → PC/모바일 스크린샷 + 계산된 스타일(글씨·배경) 확인.
"""
import os, sys, json
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
LIB = "/workspace/work/_libs/root/usr/lib/x86_64-linux-gnu"
OUT = "/workspace/work/_1215_vivid/live"
URL = sys.argv[1] if len(sys.argv) > 1 else "https://llanoone.com/ai/"
TAG = sys.argv[2] if len(sys.argv) > 2 else "live"
os.makedirs(OUT, exist_ok=True)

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
})();
"""


def shot(pg, path, clip=None):
    try:
        pg.screenshot(path=path, animations="disabled", caret="hide", timeout=15000)
        return True
    except Exception:
        try:
            cdp = pg.context.new_cdp_session(pg)
            data = cdp.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
            import base64
            open(path, "wb").write(base64.b64decode(data["data"]))
            return True
        except Exception:
            return False


def probe(pg):
    return pg.evaluate("""() => {
      const th = document.getElementById('thread');
      const bg = getComputedStyle(th).backgroundImage;
      const bub = document.querySelector('.bubble');
      const nm = document.querySelector('.msg .name');
      const cs = bub ? getComputedStyle(bub) : null;
      const ns = nm ? getComputedStyle(nm) : null;
      return {
        theme: document.body.getAttribute('data-theme'),
        bgHasVivid: bg.indexOf('bg-prairie-vivid') >= 0,
        bubbleBg: cs && cs.backgroundColor,
        bubbleColor: cs && cs.color,
        nameBg: ns && ns.backgroundColor,
        nameColor: ns && ns.color,
        vividBtn: !!document.querySelector('#themeGrid button[data-theme=vivid]'),
        vividLabel: (document.querySelector('#themeGrid button[data-theme=vivid]') || {}).innerText,
      };
    }""")


def run():
    res = {}
    errs = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, env={**os.environ, "LD_LIBRARY_PATH": LIB},
                                args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader"])

        # ── PC
        ctx = br.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR", timezone_id="Asia/Seoul")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append("PC: %s" % str(e)[:160]))
        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_timeout(2500)
        res["default_theme"] = pg.evaluate("document.body.getAttribute('data-theme')")
        try:
            if pg.is_visible("#profSkip"):
                pg.click("#profSkip")
                pg.wait_for_timeout(400)
        except Exception as e:
            errs.append("profSkip %s" % e)
        shot(pg, os.path.join(OUT, "01_%s_pc_default.png" % TAG))

        # 테마 시트에서 새 테마 직접 클릭
        pg.click("#btnMore")
        pg.wait_for_timeout(300)
        pg.click("#moreMenu button[data-act='theme']")
        pg.wait_for_timeout(600)
        pg.evaluate("var c=document.querySelector('#sheetTheme .sheet-card'); c.scrollTop=0;")
        pg.wait_for_timeout(200)
        shot(pg, os.path.join(OUT, "02_%s_pc_theme_sheet.png" % TAG))
        pg.click("#themeGrid button[data-theme='vivid']")
        pg.wait_for_timeout(700)
        shot(pg, os.path.join(OUT, "03_%s_pc_theme_selected.png" % TAG))
        pg.click("#themeDone")
        pg.wait_for_timeout(500)
        shot(pg, os.path.join(OUT, "04_%s_pc_welcome.png" % TAG))
        # 배경 이미지 실제 로드 확인
        res["bg_img_loaded"] = pg.evaluate("""() => new Promise(r => {
            const im = new Image();
            im.onload = () => r({ok:true, w:im.naturalWidth, h:im.naturalHeight});
            im.onerror = () => r({ok:false});
            im.src = '/ai/bg-prairie-vivid.jpg?v=20261215vivid&qa=' + Date.now();
          })""")
        pg.evaluate(FAKE_MSGS)
        pg.wait_for_timeout(600)
        shot(pg, os.path.join(OUT, "05_%s_pc_chat.png" % TAG))
        res["pc"] = probe(pg)
        # SNS
        pg.click("#modeTabs button[data-mode='sns']")
        pg.wait_for_timeout(800)
        shot(pg, os.path.join(OUT, "06_%s_pc_sns.png" % TAG))
        ctx.close()

        # ── 모바일
        m = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True,
                           has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
                           user_agent="Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36")
        mp = m.new_page()
        mp.on("pageerror", lambda e: errs.append("MO: %s" % str(e)[:160]))
        mp.goto(URL, wait_until="domcontentloaded", timeout=60000)
        mp.wait_for_timeout(2500)
        try:
            if mp.is_visible("#profSkip"):
                mp.click("#profSkip")
                mp.wait_for_timeout(400)
        except Exception as e:
            errs.append("mo profSkip %s" % e)
        mp.evaluate("document.getElementById('sheetTheme').hidden=false")
        mp.wait_for_timeout(400)
        mp.evaluate("document.querySelector('#themeGrid button[data-theme=vivid]').click()")
        mp.wait_for_timeout(700)
        mp.evaluate("document.getElementById('sheetTheme').hidden=true")
        mp.wait_for_timeout(400)
        shot(mp, os.path.join(OUT, "07_%s_mob_welcome.png" % TAG))
        mp.evaluate(FAKE_MSGS)
        mp.wait_for_timeout(500)
        shot(mp, os.path.join(OUT, "08_%s_mob_chat.png" % TAG))
        res["mob"] = probe(mp)
        m.close()
        br.close()

    res["errors"] = errs
    print(json.dumps(res, ensure_ascii=False, indent=2))


run()
