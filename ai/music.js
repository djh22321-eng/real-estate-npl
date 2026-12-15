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
    { k: 'jazz', em: '☕', ko: '카페 재즈 (보컬)', sub: '보사노바 · 나직한 보컬', f: 'jazz.m4a',
      al: ['재즈', 'jazz', 'jass', 'ジャズ', '爵士', '爵士乐', 'джаз', 'جاز', 'jazz muzik', 'แจ๊ส', 'nhạc jazz',
        '보사노바', 'bossa', 'bossa nova', '라운지', 'lounge', '카페 음악', 'cafe music', 'café', 'ジャズボーカル'] },
    { k: 'focus', em: '🎧', ko: '딥 포커스 로파이', sub: '집중 · 칠아웃 비트', f: 'focus.m4a',
      al: ['포커스', '집중', '딥포커스', '로파이', '칠아웃', 'focus', 'deep focus', 'lofi', 'lo-fi', 'chill', 'chillout',
        'study', 'concentration', '集中', 'フォーカス', 'ローファイ', '专注', '專注', 'фокус', 'концентрация',
        'concentración', 'concentração', 'konzentration', 'concentration', 'concentrazione', 'odaklanma',
        'تركيز', 'एकाग्रता', 'মনোযোগ', 'انہماک', 'សមាធិ', 'สมาธิ', 'fokus', 'tập trung', 'konsentrasyon', 'анхаарал'] },
    { k: 'kpop', em: '🎤', ko: 'K-POP 스타일', sub: '시티팝 · 보컬 댄스', f: 'kpop.m4a',
      al: ['kpop', 'k-pop', 'k pop', '케이팝', '케이 팝', '아이돌', 'idol', 'ケーポップ', 'kポップ', '韩流', '韓流',
        'кей-поп', 'кей поп', 'كي بوب', 'كي-بوب', 'เคป็อป', 'k-pop 스타일', '케이팝 스타일'] }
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

  function chOf(k) { for (var i = 0; i < CH.length; i++) { if (CH[i].k === k) return CH[i]; } return null; }
  function save(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { } }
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

  function startChannel(k, silent) {
    var c = chOf(k) || chOf('kpop');
    if (!c) return false;
    st.ch = c.k; save(LS_CH, c.k);
    st.want = true;
    /* 음성 비서(🎙️)가 켜져 있으면 음성이 서로 섞이므로 음성 대화를 먼저 닫습니다 */
    var vp = document.getElementById('voicePanel');
    if (vp && !vp.hidden) {
      var endBtn = document.getElementById('vcEnd');
      if (endBtn) { try { endBtn.click(); } catch (e) { } }
    }
    var a = audio();
    retry = 0;
    var key = 'b' + VER + ':' + c.f;
    if (a.getAttribute('data-key') !== key) {
      a.setAttribute('data-key', key);
      a.src = BASE + c.f + '?v=' + VER;
      a.load();
    }
    a.volume = st.vol / 100;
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
    else startChannel(st.ch || 'kpop');
  }

  function step(dir) {
    var i = 0;
    for (var j = 0; j < CH.length; j++) { if (CH[j].k === st.ch) i = j; }
    var n = CH[(i + dir + CH.length) % CH.length];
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

  /* ══════════ 다른 소리와 겹치지 않게 — 자동 감춤/이어재생 ══════════ */
  function blockStart(reason) {
    if (!reason) return;
    var had = !!(st.blocks[reason]);
    st.blocks[reason] = (st.blocks[reason] || 0) + 1;
    if (!had && AU && !AU.paused) { try { AU.pause(); } catch (e) { } }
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
      if (wantPlay) { startChannel(st.ch || 'kpop'); return true; }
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
      '<i id="mpSub">' + esc(t('5채널 · 스튜디오 음질')) + '</i></div>' +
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

  function buildSheet() {
    var sh = el('div', 'sheet mplay-sheet');
    sh.id = 'sheetMusic'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    var cards = CH.map(function (c) {
      return '<button class="mplay-ch" type="button" data-mch="' + c.k + '"><em>' + c.em + '</em>' +
        '<span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
    }).join('');
    sh.innerHTML =
      '<div class="sheet-card">' +
      '<div class="mplay-hd"><h3>🎵 ' + esc(t('LLANO One 스튜디오 음악')) + '</h3>' +
      '<button class="mplay-close" id="msClose" type="button" aria-label="' + esc(t('닫기')) + '">✕</button></div>' +
      '<p class="sheet-sub">' + esc(t('저작권 걱정 없는 자체 제작 5채널 · AAC 256kbps 48kHz 스테레오 · -14 LUFS 스튜디오 마스터')) + '</p>' +
      '<div class="mplay-now" id="msNow"><b id="msNowTx">' + esc(t('지금 재생 중')) + '</b><span id="msNowSub"></span></div>' +
      '<div class="mplay-chs">' + cards + '</div>' +
      '<div class="mplay-volrow"><input id="msVol" type="range" min="0" max="100" step="1" value="' + st.vol + '" aria-label="' + esc(t('음량')) + '">' +
      '<b id="msVolTx">' + st.vol + '%</b></div>' +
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
    if (UI.sub) UI.sub.textContent = c ? t(c.sub) : t('5채널 · 스튜디오 음질');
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
