#!/usr/bin/env python3
# 2026-12-15 (3) — 통역 자막 표기·카메라 안내·연결 상태·로고 라벨 번역 / 자막 위치
import io
P = 'app.js'
s = io.open(P, encoding='utf-8').read()
def rep(old, new, tag=''):
    global s
    if s.count(old) < 1:
        print('MISS[' + tag + ']', old[:70].replace('\n', ' ')); return False
    s = s.replace(old, new, 1); return True

# ① 자막: '나 · 나' 중복 제거 + '번역' 라벨과 문장 사이 띄우기
rep("""      var whoTxt = kind === 'peer' ? (t1('상대') + (who ? ' · ' + who : '')) : (t1('나') + (who ? ' · ' + who : ''));""",
    """      var whoTxt = (kind === 'peer' ? t1('상대') : t1('나')) + (who ? ' · ' + who : '');""", tag='whoDup')
rep("""        (tr ? '<span class="io-tr"><b>' + esc(t1('번역')) + '</b>' + esc(tr) + '</span>' : '');""",
    """        (tr ? '<span class="io-tr"><b>' + esc(t1('번역')) + '</b> ' + esc(tr) + '</span>' : '');""", tag='ioTr1')
rep("""      if (o) { o.innerHTML = '<b>' + esc(t1('번역')) + '</b>' + esc(tr); return; }""",
    """      if (o) { o.innerHTML = '<b>' + esc(t1('번역')) + '</b> ' + esc(tr); return; }""", tag='ioTr2')
rep("""      sp.innerHTML = '<b>' + esc(t1('번역')) + '</b>' + esc(tr);""",
    """      sp.innerHTML = '<b>' + esc(t1('번역')) + '</b> ' + esc(tr);""", tag='ioTr3')
rep("""      var line = interpAdd('me', (S.profile && S.profile.nick) || t1('나'), text, '', g || lang);""",
    """      var line = interpAdd('me', (S.profile && S.profile.nick) || '', text, '', g || lang);""", tag='whoMine')

# ② 화상 연결 상태 — 번역
rep("""        cnStatus('🌍 서버 연결 · 참가자 ' + (others.length + 1) + '명');""",
    """        cnStatus(t1('🌍 서버 연결 · 참가자 {n}명', { n: others.length + 1 }));""", tag='cnStatus1')
rep("""        cnStatus('🌍 서버 연결 · 참가자 ' + (others.length + 1) + '명');""",
    """        cnStatus(t1('🌍 서버 연결 · 참가자 {n}명', { n: others.length + 1 }));""", tag='cnStatus2')

# ③ 카메라 안내 — 번역
rep("""      var title = voiceOnly ? '카메라만 꺼져 있어요 (음성 통화는 연결됨)' : '카메라가 꺼져 있거나 권한이 차단됐어요';
      var guide =
        '<div>1️⃣ <b>인터넷 창</b>: 주소창 왼쪽 🔒 → 카메라 <b>허용</b></div>' +
        '<div>2️⃣ <b>노트북</b>: 설정 → 개인정보 → 카메라 <b>켬</b></div>' +
        '<div>3️⃣ <b>기타</b>: 렌즈 덮개 · 다른 화상앱(줌/카톡) 종료</div>';""",
    """      var title = voiceOnly ? t1('카메라만 꺼져 있어요 (음성 통화는 연결됨)') : t1('카메라가 꺼져 있거나 권한이 차단됐어요');
      var T = function (x) { return t1(x); };
      var guide =
        '<div>1️⃣ <b>' + T('인터넷 창') + '</b>: ' + T('주소창 왼쪽 🔒 → 카메라') + ' <b>' + T('허용') + '</b></div>' +
        '<div>2️⃣ <b>' + T('노트북') + '</b>: ' + T('설정 → 개인정보 → 카메라') + ' <b>' + T('켬') + '</b></div>' +
        '<div>3️⃣ <b>' + T('기타') + '</b>: ' + T(': 렌즈 덮개 · 다른 화상앱(줌/카톡) 종료') + '</div>';""", tag='camGuide0')
rep("""        title = '⚙️ 카메라·마이크 설정';
        guide =
          '<div style="font-size:12.5px;color:#e2e8f0;line-height:1.55">아래 버튼 한 번이면 바로 켜집니다.<br><span style="font-size:11.5px;color:#94a3b8">안 되면 주소창 🔒 → 카메라·마이크 <b>허용</b>만 눌러 주세요.</span></div>';""",
    """        title = t1('⚙️ 카메라·마이크 설정');
        guide =
          '<div style="font-size:12.5px;color:#e2e8f0;line-height:1.55">' + t1('아래 버튼 한 번이면 바로 켜집니다.') + '<br><span style="font-size:11.5px;color:#94a3b8">' + t1('안 되면 주소창 🔒 → 카메라·마이크') + ' <b>' + t1('허용') + '</b>' + t1('만 눌러 주세요.') + '</span></div>';""", tag='camGuide1')
rep("""        title = voiceOnly ? '카메라 권한이 차단돼 있어요 (음성만 연결됨)' : '브라우저 카메라 권한이 차단돼 있어요';
        guide =
          '<div>1️⃣ <b>주소창 왼쪽 🔒(설정)</b> 클릭 → 카메라 <b>허용</b></div>' +
          '<div>2️⃣ <b>노트북 설정</b> → 개인정보 및 보안 → 카메라 <b>켬</b></div>' +
          '<div>3️⃣ 설정 후 아래 <b>카메라 다시 켜기</b>를 눌러 주세요.</div>';""",
    """        title = voiceOnly ? t1('카메라 권한이 차단돼 있어요 (음성만 연결됨)') : t1('브라우저 카메라 권한이 차단돼 있어요');
        guide =
          '<div>1️⃣ <b>' + t1('주소창 왼쪽 🔒(설정)') + '</b> ' + t1('클릭') + ' → ' + t1('카메라') + ' <b>' + t1('허용') + '</b></div>' +
          '<div>2️⃣ <b>' + t1('노트북 설정') + '</b> → ' + t1('개인정보 및 보안 → 카메라') + ' <b>' + t1('켬') + '</b></div>' +
          '<div>3️⃣ ' + t1('설정 후 아래') + ' <b>' + t1('카메라 다시 켜기') + '</b>' + t1('를 눌러 주세요.') + '</div>';""", tag='camGuide2')
rep("""        title = '노트북 카메라를 찾지 못했어요';
        guide =
          '<div>1️⃣ 노트북 <b>웹캠 덮개</b>나 키보드 <b>Fn+카메라 키</b> 확인</div>' +
          '<div>2️⃣ <b>윈도우 설정</b> → 개인정보 → 카메라 액세스 <b>켬</b></div>' +
          '<div>3️⃣ 외장 카메라는 USB 연결을 확인한 뒤 다시 눌러 주세요.</div>';""",
    """        title = t1('노트북 카메라를 찾지 못했어요');
        guide =
          '<div>1️⃣ ' + t1('노트북') + ' <b>' + t1('웹캠 덮개') + '</b> ' + t1('키보드') + ' <b>Fn+&#128247;</b> ' + t1('확인') + '</div>' +
          '<div>2️⃣ <b>' + t1('설정') + '</b> → ' + t1('개인정보 및 보안 → 카메라') + ' <b>' + t1('켬') + '</b></div>' +
          '<div>3️⃣ ' + t1('외장 카메라는 USB 연결을 확인한 뒤 다시 눌러 주세요.') + '</div>';""", tag='camGuide3')
rep("""        title = '다른 프로그램이 카메라를 사용 중이에요';
        guide =
          '<div>1️⃣ <b>줌(Zoom)·카톡·다른 탭</b>에서 켜진 카메라를 꺼 주세요.</div>' +
          '<div>2️⃣ 아래 <b>카메라 다시 켜기</b>를 누르면 바로 연결돼요.</div>';""",
    """        title = t1('다른 프로그램이 카메라를 사용 중이에요');
        guide =
          '<div>1️⃣ <b>Zoom</b> · ' + t1('다른 탭') + ' — ' + t1('켜진 카메라를 꺼 주세요.') + '</div>' +
          '<div>2️⃣ ' + t1('아래') + ' <b>' + t1('카메라 다시 켜기') + '</b> ' + t1('를 누르면 바로 연결돼요.') + '</div>';""", tag='camGuide4')
rep("""      if ($('#btnCamRetry')) $('#btnCamRetry').textContent = manual ? '📸 지금 카메라·마이크 바로 켜기' : '📹 카메라 다시 켜기';""",
    """      if ($('#btnCamRetry')) $('#btnCamRetry').textContent = manual ? t1('📸 지금 카메라·마이크 바로 켜기') : t1('📹 카메라 다시 켜기');""", tag='camRetry')
rep("""        dv.innerHTML = '장치 확인 중…';""", """        dv.innerHTML = t1('장치 확인 중…');""", tag='camDev0')
rep("""              '<div>📹 카메라 ' + cams.length + '개' + (cams.length ? ' · ' + cams.map(function (d, i) { return d.label || ('카메라 ' + (i + 1)); }).join(', ') : ' (권한 허용 후 이름이 보입니다)') + '</div>' +
              '<div>🎙️ 마이크 ' + mics.length + '개' + (mics.length ? ' · ' + mics.map(function (d, i) { return d.label || ('마이크 ' + (i + 1)); }).join(', ') : ' (권한 허용 후 이름이 보입니다)') + '</div>';""",
    """              '<div>' + t1('📹 카메라 {n}개', { n: cams.length }) + (cams.length ? ' · ' + cams.map(function (d, i) { return d.label || (t1('카메라') + ' ' + (i + 1)); }).join(', ') : ' ' + t1('(권한 허용 후 이름이 보입니다)')) + '</div>' +
              '<div>' + t1('🎙️ 마이크 {n}개', { n: mics.length }) + (mics.length ? ' · ' + mics.map(function (d, i) { return d.label || (t1('마이크') + ' ' + (i + 1)); }).join(', ') : ' ' + t1('(권한 허용 후 이름이 보입니다)')) + '</div>';""", tag='camDev1')
rep("""      if ($('#camStatus')) $('#camStatus').textContent = '카메라 연결 중...';""",
    """      if ($('#camStatus')) $('#camStatus').textContent = t1('카메라 연결 중...');""", tag='camStatus1')
rep("""        if ($('#camStatus')) $('#camStatus').textContent = '브라우저 미지원';""",
    """        if ($('#camStatus')) $('#camStatus').textContent = t1('브라우저 미지원');""", tag='camStatus2')
rep("""                      if ($('#camStatus')) $('#camStatus').textContent = '권한 확인 필요';""",
    """                      if ($('#camStatus')) $('#camStatus').textContent = t1('권한 확인 필요');""", tag='camStatus3')
rep("""      if (typeof camOn !== 'undefined') {}""", """      if (typeof camOn !== 'undefined') {}""", tag='noop')
rep("""      this.querySelector('span').textContent = camOn ? '카메라 ON' : '카메라 OFF';""",
    """      this.querySelector('span').textContent = camOn ? t1('카메라 ON') : t1('카메라 OFF');""", tag='camToggleTxt')
rep("""      this.querySelector('span').textContent = micOn ? '마이크 ON' : '마이크 음소거';""",
    """      this.querySelector('span').textContent = micOn ? t1('마이크 ON') : t1('마이크 음소거');""", tag='micToggleTxt')
rep("""      var rk = NETCALL.room || 'atomy-global';""", """      var rk = NETCALL.room || 'atomy-global';""", tag='noop2')

# ④ 로고 표시 라벨
rep("""          ? '자동 · ' + (eff === 'dark' ? '딥다크' : '순백')""",
    """          ? t1('자동') + ' · ' + t1(eff === 'dark' ? '딥다크 나뭇잎 L' : '순백 나뭇잎 L')""", tag='logoNow')
rep("""        toast('로고를 ' + (curLogo === 'auto' ? '자동(바탕색 연동)으로' : LOGO_NAMES[curLogo] + '로') + ' 바꿨어요');""",
    """        toast(t1('로고를 바꿨어요'));""", tag='logoToast')

# ⑤ 언어 토글 라벨 — 국기 대신 언어 이름(윈도우에서 국기가 'us'로 깨지는 문제)
rep("""      if ($('#langToggle')) $('#langToggle').textContent = '🌐 ' + t1('27개국 언어') + ' · ' + info.label + ' ▾';""",
    """      if ($('#langToggle')) $('#langToggle').textContent = '🌐 ' + t1('27개국 언어') + ' · ' + info.name + ' ▾';""", tag='langToggle')

io.open(P, 'w', encoding='utf-8').write(s)
print('3차 패치 완료')
