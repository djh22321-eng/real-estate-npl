/* ══════════════════════════════════════════════════════════════
   🎵 LLANO One 스튜디오 음악 — 5채널 BGM 플레이어 (2026-12-15)
   · 저작권 걱정 없는 자체 제작 5곡 (AAC 256kbps 48kHz 스테레오 · -14 LUFS · 스튜디오 마스터)
   · <audio preload="none"> — 평소에는 데이터·로딩 0, 누를 때만 스트리밍
   · 말로 조작: “음악 틀어줘 / K-POP 틀어줘 / 피아노 틀어줘 / 음악 꺼줘” (27개국 키워드)
   · 통화·음성대화·읽어주기(TTS)·음성카드가 시작되면 자동으로 멈추고, 끝나면 이어서 재생
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var BASE = '/ai/audio/';
  var VER = '1';
  var LS_CH = 'lm.ch', LS_VOL = 'lm.vol';

  var CH = [
    { k: 'steppe', em: '🌿', ko: '몽골 대초원', sub: '광활한 초원 · 모린후르', f: 'steppe.m4a',
      al: ['몽골대초원', '대초원', '초원', '몽골', '몽고', '스텝', 'steppe', 'prairie', 'grassland', 'mongol', 'mongolia',
        '草原', '大草原', 'モンゴル', 'ステップ', 'степь', 'степи', 'монгол', 'estepa', 'pradera', 'steppa', 'prärie',
        'savane', 'prateria', 'savanna', 'çöl', 'dasht', 'स्तेप', 'তৃণভূমি', 'میدان', 'ស្ទេប', 'ทุ่งหญ้า',
        'padang rumput', 'đồng cỏ', 'damuhan', 'daladala', 'дала'] },
    { k: 'piano', em: '🎹', ko: '시네마틱 피아노', sub: '맑은 그랜드피아노 · 스트링', f: 'piano.m4a',
      al: ['피아노', 'piano', 'pianoforte', 'grand piano', 'ピアノ', '钢琴', '鋼琴', 'пианино', 'фортепиано',
        'klavier', 'pianino', 'بيانو', 'पियानो', 'পিয়ানো', 'پیانو', 'เปียโน', 'đàn piano', 'piyano'] },
    { k: 'focus', em: '🎧', ko: '딥 포커스 로파이', sub: '집중 · 칠아웃 비트', f: 'focus.m4a',
      al: ['포커스', '집중', '딥포커스', '로파이', '칠아웃', 'focus', 'deep focus', 'lofi', 'lo-fi', 'chill', 'chillout',
        'study', 'concentration', '集中', 'フォーカス', 'ローファイ', '专注', '專注', 'фокус', 'концентрация',
        'concentración', 'concentração', 'konzentration', 'concentration', 'concentrazione', 'odaklanma',
        'تركيز', 'एकाग्रता', 'মনোযোগ', 'انہماک', 'សមាធិ', 'สมาธิ', 'fokus', 'tập trung', 'konsentrasyon', 'анхаарал'] }
  ];


  /* ── 📻 실시간 무료 라디오 (2026-12-15 실측 HTTP 200/206 · audio 재생 확인된 스트림만) ──
     · 접속 국가(기본 국가 설정)에 맞는 채널이 목록 맨 위에 옵니다. */
  var RADIO = [
    { k: 'r-kpop', em: '🇰🇷', cc: 'KR', ko: 'K-POP 라디오', sub: '24시간 K-POP · 한국', url: 'https://antares.dribbcast.com/proxy/kpop?mp=/s' },
    { k: 'r-kr', em: '🎐', cc: 'KR', ko: '한국 음악 라디오', sub: '국악·재즈·로파이 · 한국', url: 'https://stream.yojosuknam.com/live.mp3' },
    { k: 'r-jpop', em: '🇯🇵', cc: 'JP', ko: 'J-POP 라디오', sub: '도쿄 · 시티팝·J-POP', url: 'https://radio.retroko.com/listen/retroko/radio.mp3' },
    { k: 'r-us', em: '🇺🇸', cc: 'US', ko: 'US Chill 라디오', sub: '팝·재즈·칠아웃 · 미국', url: 'https://stream.radioparadise.com/mellow-320' },
    { k: 'r-indie', em: '🎸', cc: 'US', ko: 'Indie Pop 라디오', sub: '인디팝 · SomaFM', url: 'https://ice6.somafm.com/indiepop-128-aac' },
    { k: 'r-uk', em: '🇬🇧', cc: 'GB', ko: 'UK Hits 라디오', sub: '캐피털 FM · 영국 팝', url: 'https://media-ssl.musicradio.com/CapitalUK' },
    { k: 'r-uk80s', em: '💿', cc: 'GB', ko: 'UK 80s 라디오', sub: '하트 80s · 영국', url: 'https://media-ssl.musicradio.com/Heart80sMP3' },
    { k: 'r-fr', em: '🇫🇷', cc: 'FR', ko: '프랑스 라디오', sub: '유럽1 · 프랑스 방송', url: 'https://europe1.lmn.fm/europe1.mp3' },
    { k: 'r-chanson', em: '🥐', cc: 'FR', ko: '샹송 라디오', sub: '셰리FM · 프랑스 팝', url: 'https://cdnradio.streamakaci.com/cheriefm1.mp3' },
    { k: 'r-de', em: '🇩🇪', cc: 'DE', ko: '독일 라디오', sub: 'MANGORADIO · 독일 팝', url: 'https://mangoradio.stream.laut.fm/mangoradio' },
    { k: 'r-th', em: '🇹🇭', cc: 'TH', ko: '태국 라디오', sub: 'Cool Fahrenheit · 태국 팝', url: 'https://coolism-web3rd.cdn.byteark.com/stream/1/' },
    { k: 'r-global', em: '🌍', cc: '', ko: '글로벌 라디오', sub: 'Radio Paradise · 세계 팝', url: 'https://stream.radioparadise.com/aac-320' }
  ];

  /* ── 말로 알아듣기 (27개국) ── */
  var PLAYW = ['틀어', '틀어줘', '틀어 줘', '켜줘', '켜 줘', '켜', '재생', '들려', '들려줘', '플레이', 'play', 'start',
    'put on', 'turn on', 'spin', '再生', '流して', 'かけて', 'つけて', '播放', '放一首', '来一首', '开',
    'reproducir', 'pon', 'ponme', 'toca', 'tocar', 'jouer', 'mets', 'écouter', 'ecouter', 'spielen', 'abspielen',
    'anmachen', 'riproduci', 'metti', 'включи', 'поставь', 'играй', 'شغل', 'اعزف', 'चला', 'बजाओ', 'চালাও', 'بجاؤ',
    'เล่น', 'เปิด', 'phát', 'bật', 'putar', 'mainkan', 'çal', 'başlat', 'тоглуул', 'ойнат', 'қос', 'ijro'];
  var STOPW = ['꺼', '꺼줘', '꺼 줘', '끄', '끄고', '멈춰', '멈춰줘', '멈춰 줘', '정지', '스톱', '스탑', '그만', '조용',
    'stop', 'pause', 'turn off', 'shut off', 'off', '止め', '止めて', '停止', '消して', 'ストップ', '停', '关', '關',
    'para', 'detener', 'apaga', 'arrête', 'arreter', 'coupe', 'stopp', 'aus', 'halt', 'ferma', 'stop maar',
    'выключи', 'стоп', 'останови', 'أوقف', 'اطفي', 'बंद', 'रोको', 'বন্ধ', 'تھام', 'หยุด', 'ปิด', 'tắt', 'dừng',
    'berhenti', 'matikan', 'durdur', 'kapat', 'зогсоо'];
  var NEXTW = ['다음 곡', '다음곡', '다음 노래', 'next', 'next song', '次の曲', '다음', 'siguiente', 'suivant',
    'nächste', 'следующий', 'التالي', 'ถัดไป', 'bài tiếp', 'selanjutnya', 'sıradaki'];
  var PREVW = ['이전 곡', '이전곡', '이전 노래', 'prev', 'previous', '前の曲', '이전', 'anterior', 'précédent',
    'vorherige', 'предыдущий', 'السابق', 'ก่อนหน้า', 'trước', 'sebelumnya', 'önceki'];
  var MUSNOUN = ['음악', '노래', '뮤직', '곡', 'music', 'song', '音楽', '曲', '音乐', '音樂', 'música', 'musica',
    'musique', 'musik', 'musik', 'muzik', 'музыка', 'песня', 'موسيقى', 'أغنية', 'संगीत', 'गाना', 'সংগীত', 'گانا',
    'เพลง', 'ดนตรี', 'nhạc', 'bài hát', 'lagu', 'müzik', 'şarkı', 'хөгжим', 'дуу', 'музыка', 'қу'];
  var MAKEW = ['만들', '작곡', '작사', '가사', '써줘', '지어', 'create', 'make', 'compose', 'write', 'generate',
    '作って', '作成', '作曲', '制作', 'создай', 'сочини', 'बनाओ', 'তৈরি', 'สร้าง', 'tạo', 'buat'];
  /* 채널 이름이 들어 있어도 ‘질문·추천’이면 음악을 켜지 않습니다 (“재즈 음악 추천해줘”) */
  var QUEST = /추천|알려|뭐|무슨|어때|어떤|좋아|싫어|비교|정보|역사|유래|차이|곡명|제목|recommend|suggest|what|which|tell|about|best|mean|どんな|おすすめ|どんな|什么|推荐|介绍|что|какой|расскажи|qué|cuál|recomiend|empfehl|welche|quel|conseil|recomend|suger|öner|tavsiye|giới thiệu|rekomendasi|แนะนำ|추천해/;
  /* 대상 없이 “멈춰/꺼” 만 온 경우 — 이 말 그대로일 때만 음악을 끕니다("사진 꺼내줘" 보호) */
  var BARESTOP = ['멈춰', '멈춰줘', '멈춰 줘', '멈춤', '그만', '그만해', '정지', '정지해', '스톱', '스탑', '꺼', '꺼줘',
    '꺼 줘', '끄고', '조용히', '조용', '소리 꺼', '소리꺼', '음소거', 'stop', 'pause', 'music stop', 'stop music',
    'mute', 'silence', 'shut up', '停止', '止めて', '止め', '消して', 'ストップ', '停', '关', '關', 'para', 'detener',
    'arrête', 'arrete', 'coupe', 'stopp', 'halt', 'выключи', 'стоп', 'останови', 'أوقف', 'اطفي', 'बंद करो',
    'रोको', 'বন্ধ করো', 'بند کرو', 'หยุด', 'tắt', 'dừng lại', 'berhenti', 'durdur', 'зогсоо'];  

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[「」『』“”‘’"'`~!?.,;:…·•\-_/\\|()[\]{}<>@#$%^&*+=]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function has(t, arr) {
    for (var i = 0; i < arr.length; i++) { if (t.indexOf(arr[i]) >= 0) return true; }
    return false;
  }
  function t(s) { try { var v = window.LLANO18 && window.LLANO18.t(s); return v || s; } catch (e) { return s; } }

  /* ── 상태 ── */
  var st = { ch: '', vol: 70, want: false, blocks: {}, autoPauseNote: '' };
  try { st.ch = localStorage.getItem(LS_CH) || ''; } catch (e) { }
  try { var v0 = parseInt(localStorage.getItem(LS_VOL), 10); if (v0 >= 0 && v0 <= 100) st.vol = v0; } catch (e) { }
  if (st.ch && !chOf(st.ch)) st.ch = '';

  function ALLCH() { return CH.concat(RADIO); }
  function chOf(k) { var A = ALLCH(); for (var i = 0; i < A.length; i++) { if (A[i].k === k) return A[i]; } return null; }
  /* 접속 국가(기본 국가 설정) — 그 나라 라디오가 목록 맨 위로 */
  function myCC() {
    try { var c = localStorage.getItem('llano.one.country.v1'); if (c) return String(c).toUpperCase(); } catch (e) { }
    var n = ''; try { n = String(navigator.language || 'ko').toLowerCase(); } catch (e) { n = 'ko'; }
    var M = { ko: 'KR', en: 'US', ja: 'JP', zh: 'CN', 'zh-tw': 'TW', th: 'TH', vi: 'VN', id: 'ID', ms: 'MY', tl: 'PH', km: 'KH', mn: 'MN', kk: 'KZ', ru: 'RU', es: 'ES', pt: 'BR', de: 'DE', fr: 'FR', it: 'IT', nl: 'NL', pl: 'PL', tr: 'TR', ar: 'SA', hi: 'IN', bn: 'BD', ur: 'PK', uz: 'UZ' };
    return M[n] || M[n.slice(0, 2)] || 'KR';
  }
  function radioSorted() {
    var cc = myCC();
    var a = RADIO.slice().sort(function (x, y) {
      var sx = (x.cc === cc ? 0 : (x.cc ? 1 : 2)), sy = (y.cc === cc ? 0 : (y.cc ? 1 : 2));
      return sx - sy;
    });
    return a;
  }
  function save(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { } }
  var LS_EQ = 'llano.music.eq.v1';
  try { var _eq0 = localStorage.getItem(LS_EQ); if (_eq0 && EQ_PRESET[_eq0]) EQ.preset = _eq0; } catch (e) { }
  function blocked() { for (var k in st.blocks) { if (st.blocks[k]) return k; } return ''; }
  function playing() { return !!(AU && !AU.paused && !AU.ended); }

  /* ══════════ <audio> — 5채널 공용 1개, preload=none ══════════ */
  var AU = null, retry = 0;
  function audio() {
    if (AU) return AU;
    AU = document.createElement('audio');
    AU.id = 'lmAudio';
    AU.preload = 'none';
    AU.loop = true;
    AU.setAttribute('playsinline', '');
    AU.setAttribute('aria-hidden', 'true');
    AU.style.display = 'none';
    AU.volume = st.vol / 100;
    AU.addEventListener('play', paint);
    AU.addEventListener('pause', paint);
    AU.addEventListener('playing', paint);
    AU.addEventListener('timeupdate', tickTime);
    AU.addEventListener('error', function () {
      if (!AU.currentSrc) return;
      /* 네트워크가 잠깐 끊기거나 첫 조각을 못 받으면 0.5초 뒤 한 번만 다시 받아 봅니다 */
      if (retry < 1 && st.want) {
        retry++;
        var k = st.ch;
        setTimeout(function () {
          if (!st.want || st.ch !== k) return;
          try {
            AU.setAttribute('data-key', '');
            AU.src = BASE + (chOf(k) || chOf('kpop')).f + '?v=' + VER + '&r=' + retry;
            AU.load();
            if (!blocked()) { var p = AU.play(); if (p && p.catch) p.catch(function () { }); }
          } catch (e) { }
        }, 500);
        return;
      }
      toast(t('음악을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'));
    });
    document.body.appendChild(AU);
    return AU;
  }

  function stopYt() {
    var b = document.getElementById('ytBox');
    if (!b) return;
    b.hidden = true;
    b.innerHTML = '';
    try { window.__lmYt = null; } catch (e) { }
  }
  function startChannel(k, silent) {
    var c = chOf(k) || chOf('steppe');
    if (!c) return false;
    st.ch = c.k; save(LS_CH, c.k);
    st.want = true;
    /* 음성 비서(🎙️)가 켜져 있으면 음성이 서로 섞이므로 음성 대화를 먼저 닫습니다 */
    var vp = document.getElementById('voicePanel');
    if (vp && !vp.hidden) {
      var endBtn = document.getElementById('vcEnd');
      if (endBtn) { try { endBtn.click(); } catch (e) { } }
    }
    stopYt();
    var a = audio();
    retry = 0;
    var key = 'b' + VER + ':' + (c.url || c.f);
    if (a.getAttribute('data-key') !== key) {
      a.setAttribute('data-key', key);
      a.src = c.url ? c.url : (BASE + c.f + '?v=' + VER);
      a.loop = !c.url;
      a.load();
    }
    a.volume = st.vol / 100;
    if (eqIsExternal()) eqDetach(); else if (eqPreset() !== 'flat') eqApply();
    if (blocked()) {
      paint();
      if (!silent) note('🎵 ' + c.em + ' ' + t(c.ko) + ' · ' + t('다른 소리가 켜져 있어 잠시 멈춰 두었어요. 끝나면 이어서 재생합니다.'));
      return true;
    }
    var p = a.play();
    if (p && p.catch) p.catch(function () { st.want = true; paint(); });
    paint();
    if (!silent) note('🎵 ' + c.em + ' ' + t(c.ko) + ' · ' + t('재생을 시작했어요'));
    return true;
  }

  function stopUser(silent) {
    st.want = false;
    if (AU) { try { AU.pause(); } catch (e) { } }
    paint();
    if (!silent) note('🎵 ' + t('음악을 멈췄어요'));
  }

  function toggle() {
    if (playing() || (st.want && !blocked())) stopUser();
    else startChannel(st.ch || 'steppe');
  }

  function step(dir) {
    var A = ALLCH();
    var i = 0;
    for (var j = 0; j < A.length; j++) { if (A[j].k === st.ch) i = j; }
    var n = A[(i + dir + A.length) % A.length];
    startChannel(n.k);
  }

  function setVol(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    st.vol = v; save(LS_VOL, v);
    if (AU) AU.volume = v / 100;
    var s = document.getElementById('mpVol'); if (s && +s.value !== v) s.value = v;
    var s2 = document.getElementById('msVol'); if (s2 && +s2.value !== v) s2.value = v;
    var lb = document.getElementById('msVolTx'); if (lb) lb.textContent = v + '%';
  }

  /* ══════════ 🔊 3단 이퀄라이저 (원음 / 저음 풍성 / 보컬 선명) — 2026-12-15 지시 #70729
     · 우리 BGM(같은 오리진 mp3)만 Web Audio 로 거릅니다.
     · 외부 라디오(c.url)는 CORS 제한이 있어 그대로 두고(원음) 안내만 합니다 — 소리가 막히지 않게. */
  var EQ = { ctx: null, src: null, lo: null, mid: null, hi: null, preset: 'flat' };
  var EQ_PRESET = {
    flat: { lo: 0, mid: 0, hi: 0 },
    bass: { lo: 7, mid: -1.5, hi: 0.5 },
    vocal: { lo: -2.5, mid: 5.5, hi: 1.5 }
  };
  function eqPreset() { try { return EQ_PRESET[EQ.preset] ? EQ.preset : 'flat'; } catch (e) { return 'flat'; } }
  function eqIsExternal() {
    var a = AU;
    if (!a) return false;
    var c = chOf(st.ch);
    if (c && c.url) return true;
    var src = String(a.src || '');
    return /^https?:\/\//i.test(src) && src.indexOf(location.origin) !== 0;
  }
  function eqAttach() {
    if (EQ.ctx) return true;
    if (!AU || eqIsExternal()) return false;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      EQ.ctx = new AC();
      EQ.src = EQ.ctx.createMediaElementSource(AU);
      EQ.lo = EQ.ctx.createBiquadFilter(); EQ.lo.type = 'lowshelf'; EQ.lo.frequency.value = 220;
      EQ.mid = EQ.ctx.createBiquadFilter(); EQ.mid.type = 'peaking'; EQ.mid.frequency.value = 1200; EQ.mid.Q.value = 0.9;
      EQ.hi = EQ.ctx.createBiquadFilter(); EQ.hi.type = 'highshelf'; EQ.hi.frequency.value = 4200;
      EQ.src.connect(EQ.lo); EQ.lo.connect(EQ.mid); EQ.mid.connect(EQ.hi); EQ.hi.connect(EQ.ctx.destination);
      return true;
    } catch (e) {
      try { if (EQ.ctx) EQ.ctx.close(); } catch (e2) { }
      EQ.ctx = null; EQ.src = null;
      return false;
    }
  }
  function eqApply() {
    if (eqPreset() === 'flat' && !EQ.ctx) return;
    if (!eqAttach()) return;
    var p = EQ_PRESET[eqPreset()];
    try { if (EQ.ctx.state === 'suspended') EQ.ctx.resume(); } catch (e) { }
    try {
      EQ.lo.gain.value = p.lo; EQ.mid.gain.value = p.mid; EQ.hi.gain.value = p.hi;
    } catch (e) { }
  }
  function eqPaint() {
    var box = document.getElementById('eqRow');
    if (!box) return;
    var cur = eqPreset();
    Array.prototype.forEach.call(box.querySelectorAll('[data-eq]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-eq') === cur);
    });
    var note = document.getElementById('eqNote');
    if (note) note.textContent = eqIsExternal() ? t('외부 라디오는 원음으로 들립니다 (음량은 조절됩니다)') : '';
  }
  function eqSet(k) {
    EQ.preset = EQ_PRESET[k] ? k : 'flat';
    save(LS_EQ, EQ.preset);
    if (EQ.preset === 'flat' && !EQ.ctx) { eqPaint(); note('🎚️ ' + t('원음으로 되돌렸어요')); return; }
    if (eqIsExternal()) { eqPaint(); note('🎚️ ' + t('외부 라디오는 원음으로 들립니다 — 음량은 조절됩니다')); return; }
    eqApply(); eqPaint();
    note('🎚️ ' + t(k === 'bass' ? '저음 풍성' : (k === 'vocal' ? '보컬 선명' : '원음')));
  }
  /* 외부 스트림으로 바뀌면 EQ 그래프를 떼어 냅니다(소리가 막히지 않도록) */
  function eqDetach() {
    if (!EQ.ctx) return;
    try { EQ.src && EQ.src.disconnect(); } catch (e) { }
    try { EQ.ctx.close(); } catch (e2) { }
    EQ.ctx = null; EQ.src = null; EQ.lo = EQ.mid = EQ.hi = null;
  }

  /* ══════════ 다른 소리와 겹치지 않게 — 자동 감춤/이어재생 ══════════ */
  function blockStart(reason) {
    if (!reason) return;
    var had = !!(st.blocks[reason]);
    st.blocks[reason] = (st.blocks[reason] || 0) + 1;
    if (!had && AU && !AU.paused) { try { AU.pause(); } catch (e) { } }
    if (!had) stopYt();      /* 유튜브 미니 플레이어도 함께 멈춥니다 */
    paint();
  }
  function blockEnd(reason) {
    if (!reason || !st.blocks[reason]) return;
    st.blocks[reason]--;
    if (st.blocks[reason] <= 0) delete st.blocks[reason];
    if (!blocked() && st.want && AU && AU.paused && AU.src) {
      var p = AU.play();
      if (p && p.catch) p.catch(function () { });
    }
    paint();
  }

  /* ① 읽어주기(TTS) — speechSynthesis.speak / cancel 감싸기 */
  function hookTTS() {
    var ss = window.speechSynthesis;
    if (!ss || ss.__lmHooked) return;
    ss.__lmHooked = 1;
    var rawSpeak = ss.speak.bind(ss), rawCancel = ss.cancel.bind(ss);
    ss.speak = function (u) {
      try {
        blockStart('tts');
        if (u) {
          var pe = u.onend, pr = u.onerror;
          u.onend = function (e) { try { blockEnd('tts'); } catch (x) { } if (pe) { try { pe.call(u, e); } catch (x) { } } };
          u.onerror = function (e) { try { blockEnd('tts'); } catch (x) { } if (pr) { try { pr.call(u, e); } catch (x) { } } };
        }
      } catch (e) { }
      return rawSpeak(u);
    };
    ss.cancel = function () {
      try { while (st.blocks['tts']) { st.blocks['tts']--; } delete st.blocks['tts']; } catch (e) { }
      var r = rawCancel();
      setTimeout(function () { if (!blocked() && st.want && AU && AU.paused) { var p = AU.play(); if (p && p.catch) p.catch(function () { }); } paint(); }, 60);
      return r;
    };
  }

  /* ② 음성 카드·통화 소리 등 다른 <audio>/<video> 재생 */
  function hookMedia() {
    var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
    if (!proto || proto.__lmHooked) return;
    proto.__lmHooked = 1;
    var rawPlay = proto.play;
    proto.play = function () {
      try {
        if (this !== AU && this.id !== 'lmAudio') {
          if (!this.__lmWatched) {
            this.__lmWatched = 1;
            var off = function (el) {
              return function () { if (el.__lmBlocked) { el.__lmBlocked = 0; blockEnd('media'); } };
            }(this);
            ['ended', 'pause', 'emptied', 'error'].forEach(function (ev) { try { this.addEventListener(ev, off); } catch (e) { } }, this);
          }
          if (!this.__lmBlocked) { this.__lmBlocked = 1; blockStart('media'); }
        }
      } catch (e) { }
      return rawPlay.apply(this, arguments);
    };
  }

  /* ③ 화상·전화 화면 / 🎙️ 음성 비서 패널 — hidden 속성 감시 */
  function watchPanel(id, reason) {
    var el = document.getElementById(id);
    if (!el) return;
    function upd() {
      if (el.hidden) blockEnd(reason);
      else { if (!st.blocks[reason]) blockStart(reason); }
    }
    try { new MutationObserver(upd).observe(el, { attributes: true, attributeFilter: ['hidden'] }); } catch (e) { }
    upd();
  }

  /* ══════════ 말로 조작 ══════════ */
  function intent(raw) {
    var t0 = norm(raw);
    if (!t0 || t0.length > 54) return false;
    if (has(t0, MAKEW)) return false;             /* “노래 만들어 줘” 는 노래 ‘제작’ 기능 */
    if (has(t0, NEXTW)) { step(1); return true; }
    if (has(t0, PREVW)) { step(-1); return true; }

    var chKey = '', hitLen = 0;
    for (var i = 0; i < CH.length; i++) {
      for (var j = 0; j < CH[i].al.length; j++) {
        var al = norm(CH[i].al[j]);
        if (al && t0.indexOf(al) >= 0 && al.length >= hitLen) { chKey = CH[i].k; hitLen = al.length; }
      }
    }
    var wantStop = has(t0, STOPW);
    var wantPlay = has(t0, PLAYW);
    var hasNoun = has(t0, MUSNOUN);

    if (chKey) {
      if (wantStop && !wantPlay) { if (playing() || st.want) { stopUser(); return true; } return false; }
      if (wantPlay) { startChannel(chKey); return true; }
      if (t0.length <= 14 && !QUEST.test(t0)) { startChannel(chKey); return true; }
      return false;
    }
    if (hasNoun) {
      if (wantStop && !wantPlay) { if (playing() || st.want) { stopUser(); return true; } return false; }
      /* “임영웅 노래 틀어줘 / 아이유 밤편지 틀어줘” — 채널에 없는 곡은 유튜브에서 바로 찾아 재생 */
      var q2 = t0.replace(/(노래|곡|음악|뮤직|song|music|音楽|曲|音乐|música|musique|musik|музыка|أغنية|गाना|เพลง|nhạc|lagu|müzik)/g, ' ')
        .replace(/(틀어\s*줘|틀어|켜\s*줘|켜|재생|들려\s*줘|들려|play|put on|stream|再生|流して|播放|reproducir|pon|jouer|spielen|включи|شغل|चला|เล่น|phát|putar|çal)/g, ' ')
        .replace(/\s+/g, ' ').trim();
      if (q2.length >= 2) { ytSearchPlay(q2); return true; }
      if (wantPlay) { startChannel(st.ch || 'steppe'); return true; }
      if (/^[^ ]+$/.test(t0) && t0.length <= 12) { open(); return true; }   /* “음악” 한 마디 → 채널판 */
      return false;
    }
    /* 대상 없는 “멈춰/꺼줘” — 음악이 나고 있을 때만, 그리고 그 말 그대로일 때만 */
    if (wantStop && (playing() || st.want)) {
      for (var k = 0; k < BARESTOP.length; k++) {
        if (t0 === norm(BARESTOP[k])) { stopUser(); return true; }
      }
    }
    return false;
  }

  /* ══════════ 화면 ══════════ */
  var UI = {};
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function mmss(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function buildChip() {
    var host = document.querySelector('.top-actions');
    if (!host) return;
    var b = el('button', 'music-chip', '<span aria-hidden="true">🎵</span><b>' + t('음악') + '</b>');
    b.id = 'btnMusicTop'; b.type = 'button';
    b.title = t('스튜디오 음악 5채널 — 말로도 “음악 틀어줘”');
    b.setAttribute('aria-label', t('음악'));
    b.addEventListener('click', open);
    var ref = document.getElementById('btnCreditTop');
    if (ref && ref.parentNode === host) host.insertBefore(b, ref); else host.insertBefore(b, host.firstChild);
    UI.chip = b;
  }

  function buildBar() {
    var host = document.querySelector('.composer-wrap');
    if (!host) return;
    var bar = el('div', 'mplay-bar');
    bar.id = 'musicBar'; bar.hidden = true;
    bar.innerHTML =
      '<button class="mplay-cover" id="mpCover" type="button" aria-label="' + esc(t('음악 채널')) + '">' +
      '<span class="mplay-emo" id="mpEmo">🎵</span>' +
      '<span class="mplay-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>' +
      '<div class="mplay-txt"><b id="mpTitle">' + esc(t('음악을 골라 주세요')) + '</b>' +
      '<i id="mpSub">' + esc(t('연주 3곡 · 라디오 · 검색')) + '</i></div>' +
      '<button class="mplay-btn" id="mpPrev" type="button" aria-label="' + esc(t('이전 곡')) + '">⏮</button>' +
      '<button class="mplay-btn mplay-play" id="mpPlay" type="button" aria-label="' + esc(t('재생')) + '">▶</button>' +
      '<button class="mplay-btn" id="mpNext" type="button" aria-label="' + esc(t('다음 곡')) + '">⏭</button>' +
      '<input class="mplay-vol" id="mpVol" type="range" min="0" max="100" step="1" value="' + st.vol + '" aria-label="' + esc(t('음량')) + '">' +
      '<button class="mplay-btn mplay-list" id="mpList" type="button" aria-label="' + esc(t('채널')) + '">☰</button>';
    var ref = document.getElementById('quickbar');
    if (ref && ref.parentNode === host) host.insertBefore(bar, ref); else host.insertBefore(bar, host.firstChild);
    UI.bar = bar;
    UI.emo = bar.querySelector('#mpEmo');
    UI.title = bar.querySelector('#mpTitle');
    UI.sub = bar.querySelector('#mpSub');
    UI.play = bar.querySelector('#mpPlay');
    UI.vol = bar.querySelector('#mpVol');

    bar.querySelector('#mpCover').addEventListener('click', open);
    bar.querySelector('#mpList').addEventListener('click', open);
    UI.play.addEventListener('click', toggle);
    bar.querySelector('#mpPrev').addEventListener('click', function () { step(-1); });
    bar.querySelector('#mpNext').addEventListener('click', function () { step(1); });
    UI.vol.addEventListener('input', function () { setVol(+this.value); });
  }


  /* ══════════ 🔎 원하는 노래 검색 → 앱 안 미니 유튜브 플레이어 ══════════ */
  var YT_API = 'https://llano-api.djh22321.workers.dev';
  function ytBoxEl() {
    var b = document.getElementById('ytBox');
    if (b) return b;
    b = el('div', 'yt-mini');
    b.id = 'ytBox'; b.hidden = true;
    document.body.appendChild(b);
    return b;
  }
  function ytPlay(v, q) {
    if (!v || !v.id) return false;
    st.want = true;
    try { if (AU) { AU.pause(); } } catch (e) { }
    var b = ytBoxEl();
    b.hidden = false;
    b.innerHTML =
      '<div class="yt-bar"><b>▶ ' + esc(v.title || q || '') + '</b>' +
      '<a href="https://www.youtube.com/watch?v=' + esc(v.id) + '" target="_blank" rel="noopener">유튜브 ↗</a>' +
      '<button type="button" id="ytClose" aria-label="닫기">✕</button></div>' +
      '<div class="yt-frame"><iframe src="https://www.youtube.com/embed/' + esc(v.id) + '?autoplay=1&playsinline=1&rel=0" ' +
      'title="' + esc(v.title || 'YouTube') + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
    var cl = b.querySelector('#ytClose');
    if (cl) cl.addEventListener('click', function () { stopYt(); st.want = false; paint(); });
    st.ch = 'yt';
    paintYt(v.title || q || '');
    note('🎵 ' + (v.title || q || '') + ' · ' + t('유튜브에서 재생합니다'));
    return true;
  }
  function paintYt(title) {
    if (UI.bar) UI.bar.hidden = false;
    if (UI.emo) UI.emo.textContent = '▶️';
    if (UI.title) UI.title.textContent = title;
    if (UI.sub) UI.sub.textContent = t('YouTube 미니 플레이어');
    if (UI.play) UI.play.textContent = '❚❚';
  }
  function ytSearch(q, auto) {
    q = String(q || '').trim();
    if (!q) return Promise.resolve([]);
    return fetch(YT_API + '/ai/yt-search?q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.videos) || []; })
      .catch(function () { return []; });
  }
  function ytSearchPlay(q) {
    note('🔎 ' + q + ' · ' + t('노래를 찾는 중…'));
    ytSearch(q).then(function (v) {
      if (v && v.length) { ytPlay(v[0], q); return; }
      note('😔 ' + q + ' · ' + t('노래를 찾지 못했어요 — 유튜브에서 직접 찾아 주세요'));
      try { window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank'); } catch (e) { }
    });
  }
  function renderYtResults(list, q) {
    var box = document.getElementById('msYtRes');
    if (!box) return;
    if (!list || !list.length) { box.innerHTML = '<div class="yt-none">' + esc(t('찾지 못했어요 — 다른 말로 검색해 보세요')) + '</div>'; return; }
    box.innerHTML = list.slice(0, 8).map(function (v, i) {
      return '<button type="button" class="yt-row" data-yti="' + i + '"><span class="yt-th"><img src="' + esc(v.thumb || '') + '" alt="" loading="lazy"></span>' +
        '<span class="yt-tx"><b>' + esc(v.title || '') + '</b><i>' + esc((v.channel || '') + (v.dur ? ' · ' + v.dur : '')) + '</i></span></button>';
    }).join('');
    box.__list = list;
    Array.prototype.forEach.call(box.querySelectorAll('[data-yti]'), function (b) {
      b.addEventListener('click', function () {
        var v = list[+b.getAttribute('data-yti')];
        if (v) { ytPlay(v, q); if (UI.sheet) close(); }
      });
    });
  }

  function buildSheet() {
    var sh = el('div', 'sheet mplay-sheet');
    sh.id = 'sheetMusic'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    var cards = CH.map(function (c) {
      return '<button class="mplay-ch" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');
    var rad = radioSorted().map(function (c) {
      return '<button class="mplay-ch radio" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');
    sh.innerHTML =
      '<div class="sheet-card">' +
      '<div class="mplay-hd"><h3>🎵 ' + esc(t('LLANO One 스튜디오 음악')) + '</h3>' +
      '<button class="mplay-close" id="msClose" type="button" aria-label="' + esc(t('닫기')) + '">✕</button></div>' +
      '<form class="yt-form" id="msYtForm" autocomplete="off"><input id="msYtQ" maxlength="80" placeholder="' + esc(t('노래·가수 검색 (임영웅, 아이유 밤편지, YOASOBI)')) + '"><button type="submit">🔎</button></form>' +
      '<div class="yt-res" id="msYtRes" hidden></div>' +
      '<p class="sheet-sub">' + esc(t('조용한 연주 3곡 · 나라별 실시간 라디오 · 원하는 노래는 유튜브에서 바로')) + '</p>' +
      '<div class="mplay-now" id="msNow"><b id="msNowTx">' + esc(t('지금 재생 중')) + '</b><span id="msNowSub"></span></div>' +
      '<div class="mplay-sec">🎹 ' + esc(t('조용한 연주')) + '</div><div class="mplay-chs">' + cards + '</div>' +
      '<div class="mplay-sec">📻 ' + esc(t('실시간 라디오 (내 나라 우선)')) + '</div><div class="mplay-chs">' + rad + '</div>' +
      '<div class="mplay-volrow"><input id="msVol" type="range" min="0" max="100" step="1" value="' + st.vol + '" aria-label="' + esc(t('음량')) + '">' +
      '<b id="msVolTx">' + st.vol + '%</b></div>' +
      '<div class="mplay-eqrow" id="eqRow"><span>' + esc(t('소리결')) + '</span>' +
      '<button type="button" data-eq="flat">' + esc(t('원음')) + '</button>' +
      '<button type="button" data-eq="bass">' + esc(t('저음 풍성')) + '</button>' +
      '<button type="button" data-eq="vocal">' + esc(t('보컬 선명')) + '</button>' +
      '<i id="eqNote"></i></div>' +
      '<p class="mplay-tip">' + esc(t('말로도 됩니다 — “음악 틀어줘”, “K-POP 틀어줘”, “피아노 틀어줘”, “음악 꺼줘”')) + '</p>' +
      '<div class="sheet-btns"><button class="ghost" id="msOff" type="button">⏻ ' + esc(t('음악 끄기')) + '</button>' +
      '<button class="primary" id="msOk" type="button">' + esc(t('닫기')) + '</button></div>' +
      '</div>';
    document.body.appendChild(sh);
    UI.sheet = sh;
    sh.querySelector('#msClose').addEventListener('click', close);
    sh.querySelector('#msOk').addEventListener('click', close);
    sh.querySelector('#msOff').addEventListener('click', function () { stopUser(); });
    sh.querySelector('#msVol').addEventListener('input', function () { setVol(+this.value); });
    var eqr = sh.querySelector('#eqRow');
    if (eqr) {
      eqr.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-eq');
        if (b) eqSet(b);
      });
      eqPaint();
    }
    var yf = sh.querySelector('#msYtForm');
    if (yf) yf.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (sh.querySelector('#msYtQ').value || '').trim();
      if (!q) { try { sh.querySelector('#msYtQ').focus(); } catch (err) { } return; }
      var box = sh.querySelector('#msYtRes'); if (box) { box.hidden = false; box.innerHTML = '<div class="yt-none">' + t('찾는 중…') + '</div>'; }
      ytSearch(q).then(function (list) { renderYtResults(list, q); });
    });
    Array.prototype.forEach.call(sh.querySelectorAll('[data-mch]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-mch');
        if (st.ch === k && playing()) stopUser(); else startChannel(k);
      });
    });
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });
  }

  function open() {
    if (!UI.sheet) buildSheet();
    UI.sheet.hidden = false;
    paint();
  }
  function close() { if (UI.sheet) UI.sheet.hidden = true; }

  function tickTime() {
    if (!UI.sub || !AU) return;
    var c = chOf(st.ch);
    if (!c) return;
    var s = t(c.sub);
    if (!AU.paused && AU.duration) s += ' · ' + mmss(AU.currentTime) + '/' + mmss(AU.duration);
    UI.sub.textContent = s;
  }

  function paint() {
    var c = chOf(st.ch);
    var on = playing() || (st.want && !blocked());
    if (UI.chip) UI.chip.classList.toggle('on', on);
    if (!UI.bar) return;
    UI.bar.hidden = !st.ch;
    UI.bar.classList.toggle('on', playing());
    if (UI.emo) UI.emo.textContent = c ? c.em : '🎵';
    if (UI.title) UI.title.textContent = c ? t(c.ko) : t('음악을 골라 주세요');
    if (UI.sub) UI.sub.textContent = c ? t(c.sub) : t('연주 3곡 · 라디오 · 검색');
    if (UI.play) {
      UI.play.textContent = playing() ? '❚❚' : '▶';
      UI.play.setAttribute('aria-label', playing() ? t('일시정지') : t('재생'));
    }
    if (UI.vol && +UI.vol.value !== st.vol) UI.vol.value = st.vol;
    if (UI.sheet && !UI.sheet.hidden) {
      var nowTx = document.getElementById('msNowTx'), nowSub = document.getElementById('msNowSub');
      if (nowTx) nowTx.textContent = on ? t('지금 재생 중') : t('일시정지');
      if (nowSub) nowSub.textContent = c ? (t(c.ko) + (blocked() ? ' · ' + t('다른 소리가 켜져 있어 잠시 멈춤') : '')) : '';
      Array.prototype.forEach.call(UI.sheet.querySelectorAll('[data-mch]'), function (b) {
        b.classList.toggle('on', !!c && b.getAttribute('data-mch') === c.k && on);
      });
      var sv = document.getElementById('msVol'); if (sv && +sv.value !== st.vol) sv.value = st.vol;
      var stx = document.getElementById('msVolTx'); if (stx) stx.textContent = st.vol + '%';
    }
  }

  /* 대화 속 확인 말풍선 (라노 AI 말풍선과 같은 모양) */
  function note(text) {
    var th = document.getElementById('thread');
    if (!th) return;
    if (th.querySelector('.welcome')) { th.innerHTML = ''; th.classList.remove('centered'); }
    var w = el('div', 'msg mplay-note');
    var av = el('div', 'avatar');
    av.innerHTML = '<img src="/ai/jayeon_avatar.png" alt="라노 AI" loading="lazy" decoding="async">';
    var col = el('div', 'col');
    var name = el('div', 'name', '라노 AI · 자연');
    var body = el('div', 'body');
    var bub = el('div', 'bubble');
    bub.innerHTML = esc(text);
    var tm = el('span', 'time', nowHM());
    body.appendChild(bub); body.appendChild(tm);
    col.appendChild(name); col.appendChild(body);
    w.appendChild(av); w.appendChild(col);
    th.appendChild(w);
    try { th.scrollTop = th.scrollHeight; } catch (e) { }
  }
  function nowHM() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function toast(msg) {
    var n = document.getElementById('lmToast');
    if (!n) {
      n = el('div', 'toast');
      n.id = 'lmToast';
      n.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:99;' +
        'background:rgba(20,32,48,.92);color:#fff;font-size:12.5px;font-weight:800;padding:9px 14px;' +
        'border-radius:99px;max-width:86vw;text-align:center;pointer-events:none;box-shadow:0 10px 30px -12px rgba(0,0,0,.6)';
      document.body.appendChild(n);
    }
    n.textContent = msg;
    n.hidden = false;
    clearTimeout(n.__t);
    n.__t = setTimeout(function () { n.hidden = true; }, 2600);
  }

  /* ══════════ 시작 ══════════ */
  function init() {
    buildChip();
    buildBar();
    audio();
    hookTTS();
    hookMedia();
    watchPanel('callView', 'call');
    watchPanel('voicePanel', 'voice');
    paint();
    try {
      if (window.LLANO18 && window.LLANO18.onChange) window.LLANO18.onChange(function () { paint(); });
    } catch (e) { }
    /* 바탕색·모드가 바뀌어도 미니 바가 사라지지 않게 다시 붙입니다 */
    try {
      new MutationObserver(function () {
        if (!document.getElementById('musicBar')) { UI.bar = null; buildBar(); paint(); }
        if (!document.getElementById('btnMusicTop')) { UI.chip = null; buildChip(); paint(); }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) { }
  }

  var API = {
    intent: intent, play: startChannel, stop: stopUser, toggle: toggle, step: step,
    open: open, close: close, setVol: setVol,
    blockStart: blockStart, blockEnd: blockEnd,
    channel: function () { return st.ch; }, playing: playing, state: function () { return st; }
  };
  window.LLANO_MUSIC = API;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
