  /* ══════════════════════════════════════════════════════════════════════
     🎧 AI CS 고객센터 (2026-12-15) — 전담 AI 가 27개국 언어로 3~5줄 즉시 답변,
        사람 확인이 필요하면 접수번호를 발급해 관제실 인박스로 넘깁니다.
     ══════════════════════════════════════════════════════════════════════ */
  var CS_API = 'https://llano-api.djh22321.workers.dev';
  var csBusy = false;
  function csLangOf() { try { return (window.LLANO18 && window.LLANO18.lang) || 'ko'; } catch (e) { return 'ko'; } }
  function csTr(s) { try { return (window.LLANO18 && window.LLANO18.tr) ? (window.LLANO18.tr(s) || s) : s; } catch (e) { return s; } }
  function csOpenSheet() {
    closeSheets();
    var s = $('#sheetCs');
    if (!s) return;
    s.hidden = false;
    try { if (window.LLANO18) window.LLANO18.apply(s); } catch (e) { }
    if ($('#csAns')) { /* 지난 답변은 그대로 두고 다시 열 때 입력칸만 초기화 */ }
    setTimeout(function () { try { $('#csInput').focus(); } catch (e) { } }, 120);
  }
  function csShow(box, html) { if (!box) return; box.innerHTML = html; box.hidden = false; }
  function csEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function csAsk(msg, cat) {
    msg = String(msg || '').trim();
    if (!msg || csBusy) return;
    csBusy = true;
    var box = $('#csAns');
    csShow(box, '<div class="cs-think"><span class="cs-dot"></span><span class="cs-dot"></span><span class="cs-dot"></span> ' + csEsc(csTr('답변을 준비하고 있어요…')) + '</div>');
    var dev = '';
    try { dev = (navigator.userAgent || '').slice(0, 100) + ' · ' + (window.innerWidth || 0) + 'x' + (window.innerHeight || 0); } catch (e) { }
    fetch(CS_API + '/ai/cs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: msg, lang: csLangOf(), category: cat || '', deviceInfo: dev,
        nick: (S.profile && S.profile.nick) || '', roomId: (typeof activeRoomId === 'string' ? activeRoomId : '')
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (j) {
      csBusy = false;
      if (!j || j.ok !== true) {
        var m = (j && (j.message || j.error)) || '';
        csShow(box, '<div class="cs-a cs-bad">' + csEsc(m || csTr('지금은 답변을 드리지 못했어요. 잠시 뒤 다시 보내 주세요.')) + '</div>');
        return;
      }
      var lines = String(j.reply || '').split('\n').filter(function (x) { return String(x).trim() !== ''; });
      var html = '<div class="cs-a">' + lines.map(function (x) { return '<p>' + csEsc(x) + '</p>'; }).join('') + '</div>';
      html += '<div class="cs-meta">' + csEsc(csTr('접수번호')) + ' <b>' + csEsc(j.receipt || '') + '</b>' +
        (j.escalated ? ' · ' + csEsc(csTr('담당자가 확인해 답변드리겠습니다.')) : ' · ' + csEsc(csTr('AI가 바로 해결했어요'))) + '</div>';
      csShow(box, html);
      try { if (j.escalated && window.LLANO_CREDIT && LLANO_CREDIT.toast) LLANO_CREDIT.toast('🎧 접수 완료 ' + j.receipt); } catch (e) { }
    }).catch(function () {
      csBusy = false;
      csShow(box, '<div class="cs-a cs-bad">' + csEsc(csTr('연결이 잠시 끊겼습니다. 다시 보내 주세요.')) + '</div>');
    });
  }
  if ($('#btnCs')) $('#btnCs').addEventListener('click', function () { closeRail(); csOpenSheet(); });
  if ($('#csClose')) $('#csClose').addEventListener('click', function () { $('#sheetCs').hidden = true; });
  if ($('#csForm')) $('#csForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = ($('#csInput') && $('#csInput').value) || '';
    if (!v.trim()) { try { $('#csInput').focus(); } catch (err) { } return; }
    $('#csInput').value = '';
    csAsk(v, '');
  });
  $$('#csQuick button').forEach(function (b) {
    b.addEventListener('click', function () {
      var cat = b.getAttribute('data-cs') || '';
      var q = b.getAttribute('data-q') || b.textContent.replace(/^[^\w가-힣]+/, '').trim();
      if ($('#csInput')) $('#csInput').value = q;
      csAsk(q, cat);
    });
  });
  if ($('#sheetCs')) {
    $('#sheetCs').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
  }

  /* ══════════ 🛰️ 위성 장소 보기 — 왼쪽 메뉴 + 말로 부르기 (2026-12-15) ══════════ */
  function geoOpen() {
    closeRail(); closeSheets();
    try { if (window.LLANO_GEO && LLANO_GEO.open) { LLANO_GEO.open(); return; } } catch (e) { }
    toast('위성 화면을 여는 중입니다…');
  }
  $$('#toolList [data-tool="geo"]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.stopImmediatePropagation(); geoOpen(); }, true);
  });
  $$('[data-act="geo"]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); geoOpen(); }); });
  $$('[data-act="cs"]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); csOpenSheet(); }); });

  /* “도쿄타워 위성 보여줘 / 에펠탑 위성 / 강남역 위치 위성” — 서버를 기다리지 않고 바로 위성 뷰어 */
  var GEO_W = /(위성|satellite|衛星|卫星|sat[ée]lite|спутник|ดาวเทียม|ریڈار|उपग्रह)/i;
  var GEO_STRIP = /(위성|satellite|衛星|卫星|sat[ée]lite|спутник|ดาวเทียม|उपग्रह|보여\s*줘|보여|띄워\s*줘|띄워|열어\s*줘|열어|보내\s*줘|지도|위치|좌표|show me|show|open|view|見せて|見せ|表示|显示|mostrar|muestra|montre|zeig|покажи|عرض|दिखाओ|แสดง|hiện|map|location|地図|地图|mapa|carte|karte|карта|خريطة|नक्शा|แผนที่|bản đồ)/gi;
  function geoSay(text) {
    var m = String(text || '');
    if (!GEO_W.test(m) || m.length > 90) return false;
    if (/위성\s*(뷰\s*)?카드/.test(m)) return true;   /* 위성 뷰 카드(보내기)는 기존 시트로 */
    var q = m.replace(GEO_STRIP, ' ').replace(/[?!.,~]+$/g, '').replace(/\s+/g, ' ').trim();
    var G = window.LLANO_GEO;
    if (!G || !G.search || !G.viewer) return false;
    if (!q) { geoOpen(); return true; }
    toast('🛰️ ' + q + ' 위성을 찾는 중…');
    G.search(q).then(function (rows) {
      if (rows && rows.length) { try { G.viewer(rows[0]); } catch (e) { geoOpen(); } return; }
      toast('🛰️ ' + q + ' 위치를 찾지 못했어요 — 왼쪽 메뉴 [🛰️ 위성 장소 보기]에서 직접 검색해 주세요');
    }).catch(function () { geoOpen(); });
    return true;
  }

  /* ══════════ 📞 음성 통화 (카메라 없이 목소리만) ══════════ */
  function startVoiceCall(rid, nm) {
    window.__LLANO_AUDIO_ONLY = true;
    if (typeof startCallWithRoom === 'function') startCallWithRoom(rid || activeRoomId || 'global', nm || '');
    else if (typeof switchMode === 'function') switchMode('call');
    toast('📞 음성 통화를 시작합니다 — 카메라를 켜지 않습니다');
  }
  function startVideoCall(rid, nm) {
    window.__LLANO_AUDIO_ONLY = false;
    if (typeof startCallWithRoom === 'function') startCallWithRoom(rid || activeRoomId || 'global', nm || '');
    else if (typeof switchMode === 'function') switchMode('call');
  }
  if ($('#btnTopVoice')) $('#btnTopVoice').addEventListener('click', function () { startVoiceCall(activeRoomId, ''); });
  if ($('#btnTopCall') && !$('#btnTopCall').__csVoice) {
    /* 화상 통화 버튼은 그대로 — 다만 음성 전용 플래그를 확실히 끕니다 */
    $('#btnTopCall').addEventListener('click', function () { window.__LLANO_AUDIO_ONLY = false; });
  }
  if ($('#snsVoiceBtn')) $('#snsVoiceBtn').addEventListener('click', function () { startVoiceCall(activeRoomId, ''); });
  if ($('#btnVoiceCallInCall')) $('#btnVoiceCallInCall').addEventListener('click', function () { startVoiceCall(activeRoomId, ''); });
  if ($('#btnVideoCallInCall')) $('#btnVideoCallInCall').addEventListener('click', function () { startVideoCall(activeRoomId, ''); });
