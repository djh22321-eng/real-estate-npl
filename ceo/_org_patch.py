#!/usr/bin/env python3
"""🏢 라노 그룹 조직도 — ceo/index.html 연동 패치 (여러 번 실행해도 안전).

다른 작업(PIN·지문 로그인 등)이 같은 index.html 을 고치고 있어도
이 스크립트는 "내가 넣은 줄"만 정확히 끼워 넣습니다. 이미 있으면 건너뜁니다.
사용: python3 ceo/_org_patch.py [--check]
"""
import sys, io, os

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "index.html")

TAB = '<button class="ogtab" data-act="tab" data-tab="org" role="tab">🏢 조직도</button>'
SECTION = (
    '  <!-- ══════════ 🏢 라노 그룹 24시간 AI 조직도 · 3D 입체 로고 · 나눔 원장 (2026-12-13) ══════════\n'
    '     · 실제 모듈: ceo/org_3d.js · ceo/org_3d.css (독립 파일 — 이 파일은 불러오기만 합니다)\n'
    '     · 임동호 대표님 → 자연(총괄 비서실장) → 7개 전담 사업부 + 공익 기부 적립판 -->\n'
    '  <section data-panel="org" id="orgPanel" hidden>\n'
    '    <div id="orgRoot"></div>\n'
    '  </section>\n\n'
)

CSS_LINK = '<link rel="stylesheet" href="org_3d.css?v=1">'
JS_TAG = '<script src="org_3d.js?v=1"></script>'


def patch(text):
    """(new_text, 여덟 개 결과 dict) 를 돌려줍니다."""
    res = []

    def rep(name, old, new, mode="after"):
        nonlocal text
        if new.strip() in text and name != "css" and name != "js":
            res.append((name, "이미 있음"))
            return
        if old not in text:
            res.append((name, "앵커 없음 ✗"))
            return
        if mode == "after":
            text = text.replace(old, old + new, 1)
        elif mode == "before":
            text = text.replace(old, new + old, 1)
        elif name == "hash":
            text = text.replace(old, new, 1)
        res.append((name, "넣음 ✓"))

    # 1) CSS
    old = '<link rel="manifest" href="./manifest.webmanifest">'
    if CSS_LINK in text:
        res.append(("css", "이미 있음"))
    elif old in text:
        text = text.replace(old, old + "\n" + CSS_LINK, 1)
        res.append(("css", "넣음 ✓"))
    else:
        res.append(("css", "앵커 없음 ✗"))

    # 2) JS
    old = '<script src="coupon_card.js?v=1"></script>'
    if JS_TAG in text:
        res.append(("js", "이미 있음"))
    elif old in text:
        text = text.replace(old, old + "\n" + JS_TAG, 1)
        res.append(("js", "넣음 ✓"))
    else:
        res.append(("js", "앵커 없음 ✗"))

    # 3) 탭 버튼
    old = '<button class="on" data-act="tab" data-tab="home" role="tab">관제</button>'
    if 'data-tab="org"' in text:
        res.append(("tab", "이미 있음"))
    elif old in text:
        text = text.replace(old, old + "\n    " + TAB, 1)
        res.append(("tab", "넣음 ✓"))
    else:
        res.append(("tab", "앵커 없음 ✗"))

    # 4) 화면(섹션)
    old = '  <section data-panel="money" id="moneyPanel" hidden>'
    if 'data-panel="org"' in text:
        res.append(("section", "이미 있음"))
    elif old in text:
        text = text.replace(old, SECTION + old, 1)
        res.append(("section", "넣음 ✓"))
    else:
        res.append(("section", "앵커 없음 ✗"))

    # 5) showTab 훅
    old = "if (name === 'money'){ try { MN.onShow(); } catch (e){ /* 무시 */ } }"
    new = "\n    if (name === 'org'){ try { if (window.ORG) window.ORG.onShow(); } catch (e) { /* 무시 */ } }"
    if "name === 'org'" in text:
        res.append(("showtab", "이미 있음"))
    elif old in text:
        text = text.replace(old, old + new, 1)
        res.append(("showtab", "넣음 ✓"))
    else:
        res.append(("showtab", "앵커 없음 ✗"))

    # 6) 새로고침 후 해시로 바로 열 때 org 허용
    old = "['home','money','orders','bookings','shop','vault','blueprint','links','vip','bills']"
    if "'home','org','money'" in text:
        res.append(("hash", "이미 있음"))
    elif old in text:
        text = text.replace(old, "['home','org','money','orders','bookings','shop','vault','blueprint','links','vip','bills']", 1)
        res.append(("hash", "넣음 ✓"))
    else:
        res.append(("hash", "앵커 없음 ✗"))

    # 7) 실제 매출 → 나눔 원장 (drawSites 끝)
    old = ("    $('#todaySub').textContent = S.today ? (S.today.replace(/-/g, '.') + ' (' + weekday(S.today) + ') 기준') : '';\n"
           "  }")
    new = ("    $('#todaySub').textContent = S.today ? (S.today.replace(/-/g, '.') + ' (' + weekday(S.today) + ') 기준') : '';\n"
           "    /* 🏢 조직도·나눔 원장 — 이번 달 3사 실제 승인 매출을 그대로 넘깁니다 */\n"
           "    try { if (window.ORG) window.ORG.setRevenue(S); } catch (e) { /* 무시 */ }\n"
           "  }")
    if "ORG.setRevenue(S)" in text:
        res.append(("revenue", "이미 있음"))
    elif old in text:
        text = text.replace(old, new, 1)
        res.append(("revenue", "넣음 ✓"))
    else:
        res.append(("revenue", "앵커 없음 ✗"))

    # 8) 말로 "조직도 보여줘"
    old = "    if (v === 'money' || v === '수익제작' || v === '수익제작실' || v === '제작실' || v === '쇼츠'){"
    new = ("    if (v === 'org' || v === '조직도' || v === '부서' || v === '기부' || v === '나눔'){ go('org', '#orgRoot'); return '라노 그룹 24시간 조직도'; }\n")
    if "v === 'org'" in text:
        res.append(("switchview", "이미 있음"))
    elif old in text:
        text = text.replace(old, new + old, 1)
        res.append(("switchview", "넣음 ✓"))
    else:
        res.append(("switchview", "앵커 없음 ✗"))

    # 9) 음성 명령 → 화면 전환 목록
    old = "        [/(매출|수익|실적)/, 'revenue', '3사 통합 매출 화면 열었어요.'],"
    new = "        [/(조직도|부서|기부|나눔|직원)/, 'org', '라노 그룹 24시간 조직도 열었어요.'],\n"
    if "(조직도|부서|기부|나눔|직원)" in text:
        res.append(("voice", "이미 있음"))
    elif old in text:
        text = text.replace(old, new + old, 1)
        res.append(("voice", "넣음 ✓"))
    else:
        res.append(("voice", "앵커 없음 ✗"))

    return text, res


def main():
    src = io.open(PATH, encoding="utf-8").read()
    out, res = patch(src)
    for k, v in res:
        print(f"  {k:12s} {v}")
    bad = [k for k, v in res if "✗" in v]
    if "--check" in sys.argv:
        print("검사만 — 파일은 그대로입니다.")
        return 1 if bad else 0
    if out != src:
        io.open(PATH, "w", encoding="utf-8").write(out)
        print("index.html 저장 완료")
    else:
        print("index.html 변경 없음")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
