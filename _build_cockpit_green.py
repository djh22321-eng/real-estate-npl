#!/usr/bin/env python3
"""🌿 CEO 관제실 '눈편한 그린' 스킨 빌더

사파이어·시안 계열 색만 골라 딥 포레스트·세이지·민트 계열로 옮긴 스킨 CSS 두 장을 만듭니다.

  ceo/skin-green-base.css   ← 기본 화면(org_3d.css · index.html 기본 스타일)의 파란 색만 옮긴 것
                              (cockpit.css 바로 앞에 실려서, 함교 스킨 규칙이 여전히 이깁니다)
  ceo/cockpit-green.css     ← 함교 스킨(cockpit.css) 전체 + index.html 뒤쪽 스타일 + 손다듬기

  · 골드 계기색 · 경고 빨강 · 순백 글씨는 그대로 둡니다.
  · 색상(hue)만 초록 쪽으로 옮기고 밝기(L)는 유지 → 명암·고대비 그대로.
  · 아주 어두운 바탕은 채도를 조금 낮춰 차분하게(atomy 눈편한 그린과 같은 결).
  · 손으로 다듬는 부분은 ceo/_skin_green_extra.css 에 두고 맨 뒤에 붙입니다.

사용:  python3 _build_cockpit_green.py
"""
import colorsys
import os
import re
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.abspath(__file__))
CEO = os.path.join(ROOT, 'ceo')
SRC_COCKPIT = os.path.join(CEO, 'cockpit.css')
SRC_ORG = os.path.join(CEO, 'org_3d.css')
SRC_HTML = os.path.join(CEO, 'index.html')
EXTRA = os.path.join(CEO, '_skin_green_extra.css')
OUT_PRE = os.path.join(CEO, 'skin-green-base.css')
OUT_COCKPIT = os.path.join(CEO, 'cockpit-green.css')

BLUE_LO, BLUE_HI = 180.0, 300.0


# ───────────────────────── 색 변환 ─────────────────────────
def map_hsl(h, s, l):
    if s < 0.08 or l < 0.045 or l > 0.95:      # 회색·검정·흰색
        return h, s, l
    if 25 <= h <= 80 or h < 15 or h > 335:      # 골드·호박·빨강 경고색
        return h, s, l
    if 95 <= h < BLUE_LO:                       # 이미 초록(민트)
        return h, s, l
    if not (BLUE_LO <= h <= BLUE_HI):
        return h, s, l
    t = (h - BLUE_LO) / (BLUE_HI - BLUE_LO)     # 0(시안) → 1(보라)
    nh = 150.0 + 12.0 * t
    if l < 0.25:
        ns = s * 0.62
    elif l < 0.55:
        ns = s * 0.78
    else:
        ns = s * 0.86
    return nh, ns, l


def fix(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)
    nh, ns, nl = map_hsl(h * 360.0, s, l)
    if (nh, ns, nl) == (h * 360.0, s, l):
        return None
    nr, ng, nb = colorsys.hls_to_rgb((nh % 360.0) / 360.0, nl, ns)
    return nr * 255.0, ng * 255.0, nb * 255.0


def ch(v):
    return int(round(max(0.0, min(255.0, v))))


HEX_RE = re.compile(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGB_RE = re.compile(r'\brgba?\(\s*([0-9.]+%?)\s*[, ]\s*([0-9.]+%?)\s*[, ]\s*([0-9.]+%?)\s*(?:[,/]\s*([0-9.%]+)\s*)?\)')


def _pct(tok):
    return float(tok[:-1]) * 2.55 if tok.endswith('%') else float(tok)


def hex_sub(m):
    h = m.group(1)
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    a = ''
    if len(h) == 8:
        a = h[6:]
        h = h[:6]
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    got = fix(r, g, b)
    if not got:
        return m.group(0)
    return '#%02x%02x%02x%s' % (ch(got[0]), ch(got[1]), ch(got[2]), a)


def rgb_sub(m):
    got = fix(_pct(m.group(1)), _pct(m.group(2)), _pct(m.group(3)))
    if not got:
        return m.group(0)
    a = m.group(4)
    body = '%d,%d,%d' % (ch(got[0]), ch(got[1]), ch(got[2]))
    return ('rgba(%s,%s)' % (body, a)) if a is not None else ('rgb(%s)' % body)


def transform(text):
    out = HEX_RE.sub(hex_sub, text)
    return RGB_RE.sub(rgb_sub, out)


def has_blue(text):
    for m in HEX_RE.finditer(text):
        h = m.group(1)
        if len(h) == 3:
            h = ''.join(c * 2 for c in h)
        if len(h) == 8:
            h = h[:6]
        if len(h) != 6:
            continue
        if fix(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)):
            return True
    for m in RGB_RE.finditer(text):
        if fix(_pct(m.group(1)), _pct(m.group(2)), _pct(m.group(3))):
            return True
    return False


# ───────────────────── CSS 규칙 훑기 ─────────────────────
GROUP_AT = ('@media', '@supports', '@container', '@layer')


def split_rules(css):
    """CSS 를 (앞머리, 규칙목록) 으로 나눕니다. 규칙은 (selector, body) 또는 ('@...', text)"""
    i, n = 0, len(css)
    chunks = []          # ('rule', sel, body) | ('at', prelude, inner_css) | ('raw', text)

    def skip_ws_comments(j):
        while j < n:
            if css[j] in ' \t\r\n':
                j += 1
            elif css.startswith('/*', j):
                k = css.find('*/', j + 2)
                j = n if k < 0 else k + 2
            else:
                break
        return j

    while i < n:
        i = skip_ws_comments(i)
        if i >= n:
            break
        start = i
        # find prelude end
        depth = 0
        while i < n:
            c = css[i]
            if c == '\\':
                i += 2
                continue
            if c in '"\'':
                q = c
                i += 1
                while i < n and css[i] != q:
                    i += 2 if css[i] == '\\' else 1
                i += 1
                continue
            if c == '{':
                break
            if c in '}':
                # stray
                break
            i += 1
        if i >= n:
            break
        prelude = css[start:i].strip()
        if prelude.endswith('{'):
            prelude = prelude[:-1].strip()
        if not prelude:
            i += 1
            continue
        # body
        j = i + 1
        depth = 1
        while j < n and depth:
            c = css[j]
            if c == '\\':
                j += 2
                continue
            if c in '"\'':
                q = c
                j += 1
                while j < n and css[j] != q:
                    j += 2 if css[j] == '\\' else 1
                j += 1
                continue
            if css.startswith('/*', j):
                k = css.find('*/', j + 2)
                j = n if k < 0 else k + 2
                continue
            if c == '{':
                depth += 1
            elif c == '}':
                depth -= 1
            j += 1
        body = css[i + 1:j - 1]
        if prelude.startswith('@') and prelude.split()[0].lower() in GROUP_AT:
            chunks.append(('group', prelude, body))
        elif prelude.startswith('@'):
            chunks.append(('at', prelude, body))
        else:
            chunks.append(('rule', prelude, body))
        i = j

    return chunks


def transform_css(css, indent=''):
    """규칙은 그대로 두고 선언부(색)만 초록으로 옮깁니다.
       [style*="#E3EEF7"] 같은 선택자 속 색 글자는 건드리지 않습니다."""
    out = []
    for ch_ in split_rules(css):
        kind = ch_[0]
        if kind == 'group':
            inner = transform_css(ch_[2], indent)
            out.append('%s%s{\n%s\n%s}' % (indent, ch_[1], inner, indent))
        elif kind == 'rule':
            out.append('%s%s{%s}' % (indent, ch_[1], transform(ch_[2])))
        else:
            out.append('%s%s{%s}' % (indent, ch_[1], transform(ch_[2])))
    return '\n'.join(out)


def filter_css(css, keep_only_blue=True, indent=''):
    """파란 색이 든 규칙만 남기고 색만 초록으로 바꿔 다시 씁니다."""
    out = []
    for ch_ in split_rules(css):
        kind = ch_[0]
        if kind == 'rule':
            sel, body = ch_[1], ch_[2]
            if keep_only_blue and not has_blue(body):
                continue
            out.append('%s%s{%s}' % (indent, sel, transform(body)))
        elif kind == 'group':
            prelude, body = ch_[1], ch_[2]
            inner = filter_css(body, keep_only_blue, indent)
            if inner.strip():
                out.append('%s%s{\n%s\n%s}' % (indent, prelude, inner, indent))
        else:  # @keyframes / @font-face
            prelude, body = ch_[1], ch_[2]
            if keep_only_blue and not has_blue(body):
                continue
            out.append('%s%s{%s}' % (indent, prelude, transform(body)))
    return '\n'.join(out)


# ───────────────── index.html 의 <style> 모으기 ─────────────────
class StyleCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.in_style = False
        self.buf = []
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        if tag == 'style':
            self.in_style = True
            self.buf = []

    def handle_endtag(self, tag):
        if tag == 'style' and self.in_style:
            self.in_style = False
            self.blocks.append(''.join(self.buf))

    def handle_data(self, data):
        if self.in_style:
            self.buf.append(data)


def html_styles():
    p = StyleCollector()
    p.feed(open(SRC_HTML, encoding='utf-8').read())
    return p.blocks


def main():
    # 1) 함교 스킨 전체 → cockpit-green.css
    cockpit = transform_css(open(SRC_COCKPIT, encoding='utf-8').read())
    blocks = html_styles()
    base_block = blocks[0] if blocks else ''
    later = blocks[1:]

    head_c = (
        '/* ══════════════════════════════════════════════════════════════════════════\n'
        '   라노 CEO 관제실 · 눈편한 그린 (EYE-CARE GREEN) — 2026-12-13\n'
        '   cockpit.css 의 사파이어·시안 계기색을 딥 포레스트·세이지·민트로 옮긴 스킨입니다.\n'
        '   · 골드 계기색 · 경고 빨강 · 순백 고대비 글씨는 그대로 (함교 질감 유지)\n'
        '   · 창밖 우주 시야 · 세이지 유리 두뇌 · 전신 비서 사진/영상은 색을 바꾸지 않습니다.\n'
        '   · 자동 생성 파일입니다. 색을 손보려면 ceo/_skin_green_extra.css 를 고치고\n'
        '     python3 _build_cockpit_green.py 로 다시 만드세요.\n'
        '   ══════════════════════════════════════════════════════════════════════════ */\n'
    )
    parts = [head_c, cockpit]
    for idx, blk in enumerate(later):
        f = filter_css(blk)
        if f.strip():
            parts.append('\n/* ── index.html 뒤쪽 스타일 #%d (파란 색만 초록으로) ── */\n%s' % (idx + 1, f))
    if os.path.exists(EXTRA):
        parts.append('\n\n' + open(EXTRA, encoding='utf-8').read())
    open(OUT_COCKPIT, 'w', encoding='utf-8').write('\n'.join(parts))

    # 2) 기본 화면(org_3d.css + index.html 기본 스타일)의 파란 색만 → skin-green-base.css
    head_b = (
        '/* ══════════════════════════════════════════════════════════════════════════\n'
        '   라노 CEO 관제실 · 눈편한 그린 — 기본 화면 색 보정 (2026-12-13, 자동 생성)\n'
        '   org_3d.css 와 index.html 기본 스타일에서 사파이어·시안 색만 초록으로 옮겼습니다.\n'
        '   cockpit.css 바로 앞에 실려, 함교 스킨 색 규칙이 언제나 이깁니다.\n'
        '   ══════════════════════════════════════════════════════════════════════════ */\n'
    )
    pre_parts = [head_b]
    if os.path.exists(SRC_ORG):
        f = filter_css(open(SRC_ORG, encoding='utf-8').read())
        if f.strip():
            pre_parts.append('/* ── org_3d.css ── */\n' + f)
    if base_block:
        f = filter_css(base_block)
        if f.strip():
            pre_parts.append('/* ── index.html 기본 스타일 ── */\n' + f)
    open(OUT_PRE, 'w', encoding='utf-8').write('\n'.join(pre_parts))

    for p in (OUT_PRE, OUT_COCKPIT):
        print('wrote', os.path.basename(p), os.path.getsize(p), 'bytes')


if __name__ == '__main__':
    main()
