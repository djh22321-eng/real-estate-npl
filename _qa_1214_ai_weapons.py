#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라노 AI 3대 무기 — 로컬 실측 검수 (2026-12-14)

    python3 _qa_1214_ai_weapons.py

· 디스크의 work/llano-repo/ai/ 를 그대로 브라우저에 올려(외부 요청은 가짜 응답)
  ① 3사 CTA ② 0.5초 음성 패널 ③ 휴대폰 1초 로그인 · 설치(크롬으로 열기) 를 실제로 눌러 봅니다.
· PC(1440×900) · 폰(390×844) 두 화면으로 찍고 콘솔 오류 0건을 확인합니다.
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

BASE = '/workspace/work/llano-repo'
AI = os.path.join(BASE, 'ai')
SHOTS = '/workspace/work/_qa1214'
EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
ARGS = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--single-process', '--no-zygote']

ENV = dict(os.environ)
for p0 in ('/workspace/_chromedeps/root/usr/lib/x86_64-linux-gnu',
           '/workspace/.local/chromedeps/root/usr/lib/x86_64-linux-gnu'):
    if os.path.isdir(p0):
        ENV['LD_LIBRARY_PATH'] = p0 + ((':' + ENV['LD_LIBRARY_PATH']) if ENV.get('LD_LIBRARY_PATH') else '')
        break

os.makedirs(SHOTS, exist_ok=True)
FAILS = []
OK = [0]


def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if cond else '  ' + str(extra)[:300]))
    if cond:
        OK[0] += 1
    else:
        FAILS.append(name)


SAJU_CARD = {
    'type': 'saju', 'birthText': '1969-07-23 09:30 남', 'dayPillar': '경자', 'zodiac': '닭',
    'level': '신강', 'strengthPct': 62, 'gyeok': '정재격', 'yong': '수', 'gi': '화',
    'pillars': [{'k': '년', 'han': '기유', 'ko': '토금', 'god': '정관'},
                {'k': '월', 'han': '신미', 'ko': '금토', 'god': '비견'},
                {'k': '일', 'han': '경자', 'ko': '금수', 'god': '일간'},
                {'k': '시', 'han': '신사', 'ko': '금화', 'god': '편관'}],
    'today': {'gan': '병', 'god': '편관', 'rel': '충', 'note': '오늘은 결론을 미루고 확인만 하는 날입니다.'},
    'elements': {'목': 1, '화': 2, '토': 2, '금': 3, '수': 4}, 'pct': {'목': 8, '화': 17, '토': 17, '금': 25, '수': 33},
    'seun': {'y': 2026, 'gan': '병오', 'god': '편관'}, 'daeun': {'gan': '임신', 'from': 2024, 'to': 2033}
}
ESTATE_CARD = {
    'type': 'estate', 'road': '서울 강남구 역삼동 736', 'jibun': '역삼동 736', 'total': 1180000000,
    'confidence': '중', 'perPyeong': 3600000, 'basis': '국토부 실거래 2026-11 기준',
    'lines': ['2026-10 실거래 11.8억', '경매 진행 1건'], 'trades': {'apt': 3, 'land': 1}
}
CTA_SAJU = {'site': '명운사주', 'emoji': '📞', 'label': '원장님 1:1 비밀 예약 · 심층 9쪽 PDF',
            'sub': '010-8693-8472 · 비밀 보장 · 24시간 접수', 'href': 'https://myeongunsaju.com'}
CTA_ESTATE = {'site': '라노', 'emoji': '📄', 'label': '13,100원 정밀 권리분석 PDF 발급',
              'sub': '권리분석 리포트 · 필수서류 5종', 'href': 'https://llano.co.kr'}
CTA_MARKET = {'site': '라노마켓', 'emoji': '🛍️', 'label': '라노마켓 실제 상품 보기',
              'sub': '실상품 · 주문번호 즉시 발급 · 통장 입금', 'href': 'https://llanomarket.com'}


def serve(page):
    def route(r):
        url = r.request.url
        if url.startswith('https://llano-api.djh22321.workers.dev') or url.startswith('https://api.openai.com'):
            body = json.dumps(r.request.post_data and {} or {})
            try:
                path = url.split('djh22321.workers.dev')[-1].split('?')[0]
            except Exception:
                path = ''
            if url.startswith('https://api.openai.com'):
                r.fulfill(status=200, content_type='application/sdp',
                          body='v=0\no=- 0 0 IN IP4 127.0.0.1\ns=-\nt=0 0\nm=audio 9 UDP/TLS/RTP/SAVPF 111\n')
                return
            if 'voice-session' in path:
                r.fulfill(status=200, content_type='application/json', body=json.dumps({
                    'ok': True, 'model': 'gpt-realtime', 'voice': 'marin', 'vad': 'semantic_vad',
                    'clientSecret': {'value': 'ek_test0123456789abcdef', 'expiresAt': 1999999999},
                    'limits': {'maxSeconds': 180}, 'dayLeft': 149, 'greeting': '동호님, 말씀하세요.'
                }))
                return
            if 'voice-sdp' in path:
                r.fulfill(status=200, content_type='application/sdp',
                          body='v=0\no=- 0 0 IN IP4 127.0.0.1\ns=-\nt=0 0\nm=audio 9 UDP/TLS/RTP/SAVPF 111\n')
                return
            if path.endswith('/ai/user'):
                body = json.loads(r.request.post_data or '{}')
                if body.get('action') == 'load':
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({
                        'ok': True, 'found': True, 'name': body.get('name'), 'phoneMask': '010-****-9778',
                        'birth': {'y': 1969, 'm': 7, 'd': 23, 'hourUnknown': False, 'h': 9, 'mi': 30,
                                  'gender': '남', 'calendar': 'solar'},
                        'memo': ['우리 회사는 라노그룹', '관심 아파트 역삼동'],
                        'message': body.get('name') + '님, 서버에 저장된 기억을 불러왔습니다.'
                    }, ensure_ascii=False))
                else:
                    r.fulfill(status=200, content_type='application/json', body=json.dumps({
                        'ok': True, 'saved': True, 'name': body.get('name'), 'phoneMask': '010-****-9778',
                        'savedAt': 1, 'message': '저장했습니다.'
                    }, ensure_ascii=False))
                return
            if path.endswith('/ai/chat'):
                body = json.loads(r.request.post_data or '{}')
                t = body.get('text', '')
                if '운세' in t or '사주' in t:
                    payload = {'ok': True, 'kind': 'saju', 'reply': '오늘은 결론을 미루고 확인만 하는 날입니다.\n· 오늘: 정리\n· 올해: 확장',
                               'card': SAJU_CARD, 'cta': CTA_SAJU, 'chips': ['올해 내 운세']}
                elif '역삼' in t or '시세' in t:
                    payload = {'ok': True, 'kind': 'estate', 'reply': '추정 11.8억 수준입니다(신뢰도 중).',
                               'card': ESTATE_CARD, 'cta': CTA_ESTATE, 'chips': ['경매 분석']}
                else:
                    payload = {'ok': True, 'kind': 'general', 'reply': '라노마켓에서 원두를 보고 계시면 바로 주문까지 이어집니다.',
                               'cta': CTA_MARKET, 'chips': []}
                r.fulfill(status=200, content_type='application/json', body=json.dumps(payload, ensure_ascii=False))
                return
            r.fulfill(status=200, content_type='application/json', body='{"ok":true}')
            return
        if url.startswith('https://cdn.jsdelivr.net'):
            r.fulfill(status=200, content_type='text/css', body='')
            return
        if url.startswith('http://llano.test/'):
            rel = url.split('llano.test/')[-1].split('?')[0]
            path = os.path.join(BASE, rel)
            if rel.endswith('/'):
                path = os.path.join(path, 'index.html')
            if os.path.isfile(path):
                if path.endswith('.html'):
                    ct = 'text/html; charset=utf-8'
                elif path.endswith('.js'):
                    ct = 'application/javascript; charset=utf-8'
                elif path.endswith('.css'):
                    ct = 'text/css; charset=utf-8'
                elif path.endswith('.png'):
                    ct = 'image/png'
                elif path.endswith('.webmanifest'):
                    ct = 'application/manifest+json'
                else:
                    ct = 'application/octet-stream'
                if path.endswith('.png'):
                    r.fulfill(status=200, content_type=ct, body=open(path, 'rb').read())
                else:
                    r.fulfill(status=200, content_type=ct, body=open(path, encoding='utf-8').read())
            else:
                r.fulfill(status=404, body='')
            return
        r.fulfill(status=200, body='')
    page.route('**/*', route)


STUB_JS = r"""
window.RTCPeerConnection = function () {
  var self = this;
  this.iceGatheringState = 'complete';
  this.localDescription = null;
  this.createDataChannel = function () {
    var dc = { send: function (m) { (window.__dcSent = window.__dcSent || []).push(m); }, close: function () {},
               readyState: 'open', onmessage: null, onopen: null };
    setTimeout(function () { if (dc.onopen) dc.onopen(); }, 15);
    return dc;
  };
  this.addTrack = function () {}; this.addTransceiver = function () {};
  this.createOffer = function () { return Promise.resolve({ type: 'offer', sdp: 'v=0\no=- 0 0 IN IP4 127.0.0.1\ns=-\nt=0 0\nm=audio 9 UDP/TLS/RTP/SAVPF 111\n' }); };
  this.setLocalDescription = function (o) { self.localDescription = o; return Promise.resolve(); };
  this.setRemoteDescription = function () { return Promise.resolve(); };
  this.close = function () { this.onsignalingstatechange = null; };
  this.addEventListener = function () {}; this.removeEventListener = function () {};
};
(function () {
  var md = navigator.mediaDevices;
  if (!md) {
    md = {};
    try { Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true }); } catch (e) { navigator.mediaDevices = md; }
  }
  md.getUserMedia = function () {
    return Promise.resolve({ getTracks: function () { return [{ stop: function () {}, enabled: true, contentHint: '' }]; } });
  };
})();
"""


def run():
    with sync_playwright() as p:
        for label, vp, ua in (
            ('pc', {'width': 1440, 'height': 900},
             'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36'),
            ('mobile', {'width': 390, 'height': 844},
             'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131 Mobile Safari/537.36'),
        ):
            print('\n══ 화면:', label, '══')
            browser = p.chromium.launch(executable_path=EXE, env=ENV, args=ARGS)
            ctx = browser.new_context(viewport=vp, user_agent=ua, locale='ko-KR', is_mobile=(label == 'mobile'), has_touch=(label == 'mobile'))
            page = ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            page.add_init_script(STUB_JS)
            serve(page)
            page.goto('http://llano.test/ai/', wait_until='load')
            page.wait_for_timeout(900)
            if page.query_selector('#sheetProfile') and page.query_selector('#sheetProfile').is_visible():
                page.click('#profSkip')
                page.wait_for_timeout(200)

            # ① 사주 카드 + CTA
            page.fill('#input', '오늘 내 운세 어때?')
            page.click('#btnSend')
            page.wait_for_timeout(700)
            saju = page.query_selector('.card .btn.primary')
            check('사주 카드 예약 버튼', bool(saju), page.inner_html('#thread')[-300:] if not saju else '')
            if saju:
                check('사주 카드 → 명운사주', saju.get_attribute('href') == 'https://myeongunsaju.com', saju.get_attribute('href'))
                check('사주 카드 문구(1:1·9쪽)', '1:1' in saju.inner_text() and '9쪽' in saju.inner_text(), saju.inner_text())
            check('사주 카드에 같은 CTA 중복 없음', page.query_selector_all('.cta').__len__() == 0, 'CTA 중복')

            # ② 부동산 카드 + CTA
            page.fill('#input', '서울 강남구 역삼동 736 시세 알려줘')
            page.click('#btnSend')
            page.wait_for_timeout(700)
            est = page.query_selector_all('.card .btn.primary')
            last = est[-1] if est else None
            check('부동산 카드 → 라노 13,100원', bool(last) and last.get_attribute('href') == 'https://llano.co.kr' and '13,100' in last.inner_text(),
                  last.inner_text() if last else '버튼 없음')

            # ③ 쇼핑 질문 → 라노마켓 CTA
            page.fill('#input', '원두 상품 추천해 줘')
            page.click('#btnSend')
            page.wait_for_timeout(700)
            ctas = page.query_selector_all('.cta')
            last = ctas[-1] if ctas else None
            check('쇼핑 CTA → 라노마켓', bool(last) and last.get_attribute('href') == 'https://llanomarket.com',
                  last.inner_text() if last else 'CTA 없음')
            page.screenshot(path=os.path.join(SHOTS, '01_%s_cta.png' % label), full_page=False)

            # ④ 1초 로그인 (내 정보)
            page.click('#btnInstall' if False else '#btnMore')
            page.wait_for_timeout(150)
            page.click('#moreMenu button[data-act="profile"]')
            page.wait_for_timeout(300)
            check('내 정보에 1초 로그인 칸', page.query_selector('#qlPhone') is not None, '')
            page.fill('#profNick', '동호')
            page.fill('#qlPhone', '01012345678')
            page.click('#qlGo')
            page.wait_for_timeout(600)
            st = page.inner_text('#qlState')
            check('번호로 불러오기 성공 문구', '불러왔' in st, st)
            check('생년월일 채워짐', page.input_value('#profDate') == '1969-07-23', page.input_value('#profDate'))
            check('기억 2건 불러옴', page.inner_text('#memoCount') == '2', page.inner_text('#memoCount'))
            page.screenshot(path=os.path.join(SHOTS, '02_%s_login.png' % label))
            page.click('#profSave')
            page.wait_for_timeout(200)

            # ⑤ 음성 패널
            page.click('#btnMic')
            page.wait_for_timeout(1200)
            panel = page.query_selector('#voicePanel')
            check('음성 패널 열림', bool(panel) and panel.is_visible(), '')
            badge = page.inner_text('#vcBadge') if page.query_selector('#vcBadge') else ''
            check('음성 상태 "듣는 중"', '듣는 중' in badge or '듣고' in badge, badge)
            sent = page.evaluate('window.__dcSent || []')
            check('첫 인사 response.create 전송', any('response.create' in s for s in sent), sent[:1])
            page.screenshot(path=os.path.join(SHOTS, '03_%s_voice.png' % label))
            page.click('#vcEnd')
            page.wait_for_timeout(300)
            check('음성 패널 닫힘', not page.query_selector('#voicePanel').is_visible(), '')

            # ⑥ 설치 안내 — 앱 안 브라우저면 크롬으로 열기 버튼
            page.click('#btnInstall')
            page.wait_for_timeout(400)
            box = page.query_selector('#instChrome')
            if label == 'mobile':
                check('앱 안 브라우저 감지 → 크롬 버튼', bool(box) and box.is_visible(), '')
                href = page.get_attribute('#instChromeBtn', 'href') or ''
                check('intent:// com.android.chrome', href.startswith('intent://') and 'com.android.chrome' in href, href[:80])
            else:
                check('PC 에서는 크롬 버튼 숨김', (box is None) or (not box.is_visible()), '')
            page.screenshot(path=os.path.join(SHOTS, '04_%s_install.png' % label))
            page.click('#instOk')

            # ⑦ 가로 넘침 · 콘솔 오류
            ow = page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            check('가로 넘침 없음(%s)' % label, ow <= 1, ow)
            check('콘솔 오류 0건(%s)' % label, not errs, errs[:3])
            ctx.close()
            browser.close()


if __name__ == '__main__':
    run()
    print('\n통과 %d · 실패 %d' % (OK[0], len(FAILS)))
    if FAILS:
        print('실패:', FAILS)
        sys.exit(1)
