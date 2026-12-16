# -*- coding: utf-8 -*-
"""2026-12-16 — ① openCallSheet 중복선언(호이스팅) 버그 수정
② 테마(영역별) 색 규칙 교차 누수 차단 + 다크 SNS 친구목록 글씨 안 보임 수정
③ 소수 대비 미달 글씨(빈 대화 안내·통역 전송/성별 버튼·초대 버튼·방금·다크 콜 타이틀·레일 닫기 ✕) 보강
기존 레이아웃·디자인은 유지하고 색·범위만 정확히 고침."""
import io, shutil

BASE = "/workspace/work/llano-repo/ai/"
js_p = BASE + "app.js"
css_p = BASE + "app.css"

js = io.open(js_p, encoding="utf-8").read()
css = io.open(css_p, encoding="utf-8").read()
shutil.copyfile(js_p, BASE + "_bak_app_1216_pre_qafix.js")
shutil.copyfile(css_p, BASE + "_bak_app_1216_pre_qafix.css")


def rep(s, old, new, n=1, name=""):
    c = s.count(old)
    if c != n:
        raise SystemExit(f"[FAIL] {name}: expected {n} got {c} :: {old[:90]!r}")
    return s.replace(old, new)


# ══════════ app.js — openCallSheet 중복 선언 ══════════
js = rep(js,
    "call.addEventListener('click', function (ev) { ev.stopPropagation(); openCallSheet(m); });",
    "call.addEventListener('click', function (ev) { ev.stopPropagation(); openCallPickSheet(m); });",
    1, "js call listener")
js = rep(js,
    "    function openCallSheet(m) {\n      ensureDmRoom(m);",
    "    function openCallPickSheet(m) {\n      ensureDmRoom(m);",
    1, "js rename")
js = rep(js,
    "    if ($('#btnTopCall')) $('#btnTopCall').addEventListener('click', openCallSheet);\n",
    "",
    1, "js legacy btnTopCall listener")

# ══════════ app.css ══════════
# ---- 1) 기본 테마 배경: .sns-msgs 는 SNS 테마로 분리 ----
css = rep(css,
    'body[data-theme="meadow"] .thread,body[data-theme="meadow"] .sns-msgs{background:radial-gradient(120% 60% at 75% -10%, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg,#CFE9FC 0%,#E5F4FC 48%,#D4EFE2 100%)!important}',
    'body[data-theme="meadow"] .thread{background:radial-gradient(120% 60% at 75% -10%, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg,#CFE9FC 0%,#E5F4FC 48%,#D4EFE2 100%)!important}\nbody[data-sns-theme="meadow"] .sns-msgs{background:radial-gradient(120% 60% at 75% -10%, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg,#CFE9FC 0%,#E5F4FC 48%,#D4EFE2 100%)!important}',
    1, "meadow bg")
css = rep(css,
    'body[data-theme="sky"] .thread,body[data-theme="sky"] .sns-msgs{background:linear-gradient(180deg,#C5E2FA 0%,#DCEEFB 55%,#C9E4F8 100%)!important}',
    'body[data-theme="sky"] .thread{background:linear-gradient(180deg,#C5E2FA 0%,#DCEEFB 55%,#C9E4F8 100%)!important}\nbody[data-sns-theme="sky"] .sns-msgs{background:linear-gradient(180deg,#C5E2FA 0%,#DCEEFB 55%,#C9E4F8 100%)!important}',
    1, "sky bg")
css = rep(css,
    'body[data-theme="white"] .thread,body[data-theme="white"] .sns-msgs{background:#f8fafc!important}',
    'body[data-theme="white"] .thread{background:#f8fafc!important}\nbody[data-sns-theme="white"] .sns-msgs{background:#f8fafc!important}',
    1, "white bg")
css = rep(css,
    'body[data-theme="bloom"] .thread,body[data-theme="bloom"] .sns-msgs{background:linear-gradient(180deg,#FCE8F3 0%,#F3EEFF 55%,#E8F3FF 100%)!important}',
    'body[data-theme="bloom"] .thread{background:linear-gradient(180deg,#FCE8F3 0%,#F3EEFF 55%,#E8F3FF 100%)!important}\nbody[data-sns-theme="bloom"] .sns-msgs{background:linear-gradient(180deg,#FCE8F3 0%,#F3EEFF 55%,#E8F3FF 100%)!important}',
    1, "bloom bg")
css = rep(css,
    'body[data-theme="dark"] .thread,body[data-theme="dark"] .sns-msgs{background:linear-gradient(180deg,#0A1915 0%,#102721 60%,#081411 100%)!important}',
    'body[data-theme="dark"] .thread{background:linear-gradient(180deg,#0A1915 0%,#102721 60%,#081411 100%)!important}\nbody[data-sns-theme="dark"] .sns-msgs{background:linear-gradient(180deg,#0A1915 0%,#102721 60%,#081411 100%)!important}',
    1, "dark bg")

# ---- 2) 다크 SNS 규칙: data-theme → data-sns-theme (.call-* 는 data-theme 유지) ----
css = rep(css,
    'body[data-theme="dark"] .sns-rooms,body[data-theme="dark"] .sns-head,body[data-theme="dark"] .sns-form,body[data-theme="dark"] .call-bar{background:#0f241f!important;border-color:rgba(255,255,255,.14)!important;color:#ffffff!important}\n'
    'body[data-theme="dark"] .sns-head b,body[data-theme="dark"] .sns-head span{color:#ffffff!important}\n'
    'body[data-theme="dark"] .sns-rooms button,body[data-theme="dark"] .call-presets button{background:#193830!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-theme="dark"] .sns-rooms button.on,body[data-theme="dark"] .call-presets button.on{background:#10b981!important;color:#052e16!important}',
    'body[data-sns-theme="dark"] .sns-rooms,body[data-sns-theme="dark"] .sns-head,body[data-sns-theme="dark"] .sns-form{background:#0f241f!important;border-color:rgba(255,255,255,.14)!important;color:#ffffff!important}\n'
    'body[data-theme="dark"] .call-bar{background:#0f241f!important;border-color:rgba(255,255,255,.14)!important;color:#ffffff!important}\n'
    'body[data-sns-theme="dark"] .sns-head b,body[data-sns-theme="dark"] .sns-head span{color:#ffffff!important}\n'
    'body[data-sns-theme="dark"] .sns-rooms button{background:#193830!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-theme="dark"] .call-presets button{background:#193830!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-sns-theme="dark"] .sns-rooms button.on{background:#10b981!important;color:#052e16!important}\n'
    'body[data-theme="dark"] .call-presets button.on{background:#10b981!important;color:#052e16!important}',
    1, "dark sns split")

# ---- 3) 레일 다크 규칙: data-theme → data-rail-theme ----
for a in ['body[data-theme="dark"] .rail .tool,', 'body[data-theme="dark"] .rail .tool b,',
          'body[data-theme="dark"] .rail .tool i,', 'body[data-theme="dark"] .rail .tool span,']:
    css = rep(css, a, a.replace('data-theme=', 'data-rail-theme='), 1, "rail dark " + a[-20:])

# ---- 4) prairie / vivid: AI 요소의 data-sns-theme 쌍 제거, .sns-msgs 는 data-sns-theme 로 ----
css = rep(css,
    'body[data-theme="prairie"] .thread,\nbody[data-theme="prairie"] .sns-msgs,\nbody[data-sns-theme="prairie"] .thread,\nbody[data-sns-theme="prairie"] .sns-msgs{',
    'body[data-theme="prairie"] .thread,\nbody[data-sns-theme="prairie"] .sns-msgs{', 1, "prairie bg selectors")
css = rep(css,
    'body[data-theme="vivid"] .thread,\nbody[data-theme="vivid"] .sns-msgs,\nbody[data-sns-theme="vivid"] .thread,\nbody[data-sns-theme="vivid"] .sns-msgs{',
    'body[data-theme="vivid"] .thread,\nbody[data-sns-theme="vivid"] .sns-msgs{', 1, "vivid bg selectors")

for th in ("prairie", "vivid"):
    css = rep(css, f'body[data-theme="{th}"] .topbar,\nbody[data-sns-theme="{th}"] .topbar{{', f'body[data-theme="{th}"] .topbar{{', 1, th + " topbar")
    css = rep(css, f'body[data-theme="{th}"] .mode-tabs,\nbody[data-sns-theme="{th}"] .mode-tabs{{', f'body[data-theme="{th}"] .mode-tabs{{', 1, th + " modetabs")
    css = rep(css, f'body[data-theme="{th}"] .mode-tabs button,\nbody[data-sns-theme="{th}"] .mode-tabs button{{', f'body[data-theme="{th}"] .mode-tabs button{{', 1, th + " modetabs btn")
    css = rep(css, f'body[data-theme="{th}"] .mode-tabs button.on,\nbody[data-sns-theme="{th}"] .mode-tabs button.on{{', f'body[data-theme="{th}"] .mode-tabs button.on{{', 1, th + " modetabs on")
    css = rep(css, f'body[data-theme="{th}"] .composer-wrap,\nbody[data-sns-theme="{th}"] .composer-wrap{{', f'body[data-theme="{th}"] .composer-wrap{{', 1, th + " composerwrap")
    css = rep(css, f'body[data-theme="{th}"] .composer,\nbody[data-sns-theme="{th}"] .composer{{', f'body[data-theme="{th}"] .composer{{', 1, th + " composer")
    css = rep(css, f'body[data-theme="{th}"] .composer textarea,\nbody[data-sns-theme="{th}"] .composer textarea{{', f'body[data-theme="{th}"] .composer textarea{{', 1, th + " composer ta")

css = rep(css,
    'body[data-theme="prairie"] .top-brand b,\nbody[data-theme="prairie"] .top-brand i,\nbody[data-theme="prairie"] .mode-tabs button,\nbody[data-sns-theme="prairie"] .top-brand b,\nbody[data-sns-theme="prairie"] .top-brand i{color:#111111!important}',
    'body[data-theme="prairie"] .top-brand b,\nbody[data-theme="prairie"] .top-brand i,\nbody[data-theme="prairie"] .mode-tabs button{color:#111111!important}', 1, "prairie topbrand")
css = rep(css,
    'body[data-theme="vivid"] .top-brand i,\nbody[data-sns-theme="vivid"] .top-brand i{color:#111111!important}',
    'body[data-theme="vivid"] .top-brand i{color:#111111!important}', 1, "vivid topbrand")

# ---- 5) @supports 블록 ----
css = rep(css,
    '  .welcome .hero-slogan,\n  body[data-theme="prairie"] .welcome .hero-slogan,\n  body[data-sns-theme="prairie"] .welcome .hero-slogan,\n  body[data-theme="dark"] .welcome .hero-slogan,\n  body[data-sns-theme="dark"] .welcome .hero-slogan{',
    '  .welcome .hero-slogan,\n  body[data-theme="prairie"] .welcome .hero-slogan,\n  body[data-theme="dark"] .welcome .hero-slogan{', 1, "supports hero-slogan")
css = rep(css,
    '  body[data-theme="prairie"] .welcome .hero-slogan,\n  body[data-sns-theme="prairie"] .welcome .hero-slogan{\n    -webkit-text-stroke:.25px',
    '  body[data-theme="prairie"] .welcome .hero-slogan{\n    -webkit-text-stroke:.25px', 1, "supports hero stroke")
css = rep(css,
    '  body[data-theme="dark"] .top-brand b,\n  body[data-sns-theme="dark"] .top-brand b{',
    '  body[data-theme="dark"] .top-brand b{', 1, "supports topbrand dark")

# ---- 6) top-badge / sns-msg small / welcome / fine / banner / tb-* ----
css = rep(css,
    'body[data-theme] .top-badge,\nbody[data-sns-theme] .top-badge,\nbody[data-rail-theme] .top-badge,\nbody[data-theme="dark"] .top-badge,\nbody[data-sns-theme="dark"] .top-badge{',
    'body[data-theme] .top-badge,\nbody[data-rail-theme] .top-badge,\nbody[data-theme="dark"] .top-badge{', 1, "top-badge list")
css = rep(css,
    'body .sns-msg small,\nbody[data-theme] .sns-msg small,\nbody[data-sns-theme] .sns-msg small,',
    'body .sns-msg small,\nbody[data-sns-theme] .sns-msg small,', 1, "sns-msg small list")
css = rep(css,
    'body .welcome .hero-slogan,\nbody[data-theme] .welcome .hero-slogan,\nbody[data-sns-theme] .welcome .hero-slogan{',
    'body .welcome .hero-slogan,\nbody[data-theme] .welcome .hero-slogan{', 1, "welcome slogan list")
css = rep(css,
    'body .welcome .hero-brand,\nbody[data-theme] .welcome .hero-brand,\nbody[data-sns-theme] .welcome .hero-brand{',
    'body .welcome .hero-brand,\nbody[data-theme] .welcome .hero-brand{', 1, "welcome brand list")
css = rep(css,
    'body[data-theme="dark"] .welcome .hero-slogan,\nbody[data-sns-theme="dark"] .welcome .hero-slogan{',
    'body[data-theme="dark"] .welcome .hero-slogan{', 2, "welcome dark slogan")
css = rep(css,
    'body[data-theme="dark"] .welcome .hero-brand,\nbody[data-sns-theme="dark"] .welcome .hero-brand{',
    'body[data-theme="dark"] .welcome .hero-brand{', 2, "welcome dark brand")
css = rep(css,
    'body[data-theme="dark"] .hero-note,\nbody[data-sns-theme="dark"] .hero-note{',
    'body[data-theme="dark"] .hero-note{', 1, "welcome dark hero-note")
css = rep(css,
    'body[data-theme="dark"] .composer-wrap .fine,\nbody[data-sns-theme="dark"] .composer-wrap .fine,\nbody[data-theme="dark"] .sns-form .fine{color:#d7e7e0!important}',
    'body[data-theme="dark"] .composer-wrap .fine,\nbody[data-sns-theme="dark"] .sns-form .fine{color:#d7e7e0!important}', 1, "fine dark")
css = rep(css,
    'body[data-theme="dark"] .topbar .top-brand .top-banner.tb-light,\nbody[data-sns-theme="dark"] .topbar .top-brand .top-banner.tb-light{display:none!important}\nbody[data-theme="dark"] .topbar .top-brand .top-banner.tb-dark,\nbody[data-sns-theme="dark"] .topbar .top-brand .top-banner.tb-dark{display:block!important}',
    'body[data-theme="dark"] .topbar .top-brand .top-banner.tb-light{display:none!important}\nbody[data-theme="dark"] .topbar .top-brand .top-banner.tb-dark{display:block!important}', 1, "banner toggle")
css = rep(css,
    'body[data-theme="prairie"] .topbar .top-brand .top-banner,\nbody[data-theme="vivid"] .topbar .top-brand .top-banner,\nbody[data-sns-theme="prairie"] .topbar .top-brand .top-banner,\nbody[data-sns-theme="vivid"] .topbar .top-brand .top-banner,\nbody[data-theme="dark"] .topbar .top-brand .top-banner,\nbody[data-sns-theme="dark"] .topbar .top-brand .top-banner{',
    'body[data-theme="prairie"] .topbar .top-brand .top-banner,\nbody[data-theme="vivid"] .topbar .top-brand .top-banner,\nbody[data-theme="dark"] .topbar .top-brand .top-banner{', 1, "banner transparent")
css = rep(css,
    'body[data-theme="dark"] .topbar .top-brand .top-banner,\nbody[data-sns-theme="dark"] .topbar .top-brand .top-banner{',
    'body[data-theme="dark"] .topbar .top-brand .top-banner{', 1, "banner dark")
css = rep(css,
    'body[data-theme="dark"] .topbar .top-brand .tb-talk,\nbody[data-sns-theme="dark"] .topbar .top-brand .tb-talk{',
    'body[data-theme="dark"] .topbar .top-brand .tb-talk{', 1, "tb-talk dark")
css = rep(css,
    'body[data-theme="dark"] .topbar .top-brand .tb-word,\nbody[data-sns-theme="dark"] .topbar .top-brand .tb-word{',
    'body[data-theme="dark"] .topbar .top-brand .tb-word{', 1, "tb-word dark")
css = rep(css,
    'body[data-theme="dark"] .topbar .top-brand .tb-mark,\nbody[data-sns-theme="dark"] .topbar .top-brand .tb-mark{',
    'body[data-theme="dark"] .topbar .top-brand .tb-mark{', 1, "tb-mark dark")
css = rep(css,
    'body[data-theme="prairie"] .topbar .top-brand .tb-talk,\nbody[data-theme="vivid"] .topbar .top-brand .tb-talk,\nbody[data-sns-theme="prairie"] .topbar .top-brand .tb-talk,\nbody[data-sns-theme="vivid"] .topbar .top-brand .tb-talk{',
    'body[data-theme="prairie"] .topbar .top-brand .tb-talk,\nbody[data-theme="vivid"] .topbar .top-brand .tb-talk{', 1, "tb-talk prairie")
css = rep(css,
    'body[data-theme="prairie"] .topbar .top-brand .tb-word,\nbody[data-theme="vivid"] .topbar .top-brand .tb-word,\nbody[data-sns-theme="prairie"] .topbar .top-brand .tb-word,\nbody[data-sns-theme="vivid"] .topbar .top-brand .tb-word{',
    'body[data-theme="prairie"] .topbar .top-brand .tb-word,\nbody[data-theme="vivid"] .topbar .top-brand .tb-word{', 1, "tb-word prairie")

# ---- 7) 다크 SNS 세부 규칙 재타깃 ----
css = rep(css,
    'body[data-theme="dark"] .sns-subtabs{background:#0f241f!important;border-bottom-color:rgba(255,255,255,.14)!important}\n'
    'body[data-theme="dark"] .sns-subtabs button[data-snstab]{background:#16332b!important;color:#f1f5f9!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-theme="dark"] .sns-subtabs button[data-snstab].on{background:#10b981!important;color:#052e16!important;border-color:#10b981!important}\n'
    'body[data-theme="dark"] .sns-room-row{background:#122c25!important;border-color:rgba(255,255,255,.14)!important}\n'
    'body[data-theme="dark"] .rr-txt b{color:#f8fafc!important}\n'
    'body[data-theme="dark"] .rr-txt i{color:#cbd5e1!important}\n'
    'body[data-theme="dark"] .sns-fsearch input{background:#122c25!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-theme="dark"] .fl-txt b{color:#f8fafc!important}',
    'body[data-sns-theme="dark"] .sns-subtabs{background:#0f241f!important;border-bottom-color:rgba(255,255,255,.14)!important}\n'
    'body[data-sns-theme="dark"] .sns-subtabs button[data-snstab]{background:#16332b!important;color:#f1f5f9!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-sns-theme="dark"] .sns-subtabs button[data-snstab].on{background:#10b981!important;color:#052e16!important;border-color:#10b981!important}\n'
    'body[data-sns-theme="dark"] .sns-room-row{background:#122c25!important;border-color:rgba(255,255,255,.14)!important}\n'
    'body[data-sns-theme="dark"] .rr-txt b{color:#f8fafc!important}\n'
    'body[data-sns-theme="dark"] .rr-txt i{color:#cbd5e1!important}\n'
    'body[data-sns-theme="dark"] .sns-fsearch input{background:#122c25!important;color:#f8fafc!important;border-color:rgba(255,255,255,.18)!important}\n'
    'body[data-sns-theme="dark"] .fl-txt b{color:#f8fafc!important}', 1, "dark sns details")
css = rep(css,
    'body[data-theme="dark"] .sns-empty b{color:#f8fafc}\nbody[data-theme="dark"] .sns-empty span{color:#cbd5e1}',
    'body[data-sns-theme="dark"] .sns-empty b{color:#f8fafc}\nbody[data-sns-theme="dark"] .sns-empty span{color:#cbd5e1}', 1, "dark sns empty")

# ---- 8) 새 규칙(파일 끝에 추가) ----
ADD = r"""

/* ══════════════════════════════════════════════════════════════════════════
   2026-12-16 — 종합검수 보정 (레이아웃·디자인 유지, 색·범위만 정확히)
   ① 테마는 영역별로만 적용: data-theme=AI · data-rail-theme=메뉴판 · data-sns-theme=SNS 톡
   ② 다크 SNS 친구 카드(PC ≥900px 흰 카드 위 흰 글씨) 가독성
   ③ 사진 바탕 빈 대화 안내·통역 버튼·초대 버튼·다크 콜 타이틀·다크 레일 닫기 ✕ 대비 보강
   ══════════════════════════════════════════════════════════════════════════ */

/* ① 다크 SNS 톡 — 친구 목록 카드·이름·부제·검색 안내 */
body[data-sns-theme="dark"] #snsPaneFriends .fl-row{background:#122c25!important;border-color:rgba(255,255,255,.14)!important}
body[data-sns-theme="dark"] #snsPaneFriends .fl-row:hover{background:#173a30!important;border-color:#10b981!important}
body[data-sns-theme="dark"] #snsPaneFriends .fl-row.on{background:#173a30!important;border-color:#10b981!important}
body[data-sns-theme="dark"] .fl-txt em{color:#a7d8c6!important}
body[data-sns-theme="dark"] .sns-fsearch input::placeholder{color:#9fb5ad!important;opacity:1!important}
body[data-sns-theme="dark"] .sns-fsearch{background:#0f241f!important}

/* ② 사진 바탕(prairie·vivid) SNS 빈 대화 안내 — 흰 알약 칩으로 또렷하게 */
body[data-sns-theme="prairie"] .sns-empty b,
body[data-sns-theme="vivid"] .sns-empty b{background:rgba(255,255,255,.92)!important;color:#111111!important;padding:4px 14px;border-radius:99px}
body[data-sns-theme="prairie"] .sns-empty span,
body[data-sns-theme="vivid"] .sns-empty span{background:rgba(255,255,255,.88)!important;color:#334155!important;padding:3px 12px;border-radius:99px}
body[data-sns-theme="prairie"] .rr-meta,body[data-sns-theme="vivid"] .rr-meta{color:#4a5b56}
body[data-sns-theme="dark"] .rr-meta{color:#a7c4ba!important}

/* ③ 다크 테마 콜 타이틀 · 레일 닫기 ✕ */
body[data-theme="dark"] .call-bar .call-title,
body[data-theme="dark"] #callTitle{color:#eafff6!important}
body[data-rail-theme="dark"] .rail-close,
body[data-rail-theme="night"] .rail-close{color:#e2e8f0!important}

/* ④ 흰 글씨 버튼 그라디언트 끝색을 살짝 진하게 — 대비 4.5:1 이상 확보 */
.interp-g .ig.on,#interpSend{background:linear-gradient(135deg,#0a5c42,#0f7a58)!important}
#btnShareCallLink.primary{background:linear-gradient(135deg,#0c5f45,#0f7a58)!important}
"""
css = css + ADD

# ---- brace balance sanity ----
bal = css.count('{') - css.count('}')
if bal != 0:
    raise SystemExit(f"[FAIL] CSS brace imbalance: {bal}")

io.open(js_p, "w", encoding="utf-8").write(js)
io.open(css_p, "w", encoding="utf-8").write(css)
print("patched OK — app.js", len(js), "app.css", len(css))
