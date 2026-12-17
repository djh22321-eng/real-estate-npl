/* ══════════════════════════════════════════════════════════════
   🎵 LLANO One 음악 — 미니 플레이어 + 장르·분위기별 채널 (2026-12-17 · v3)
   · 저작권 걱정 없는 자체 제작 3곡(스튜디오) + 장르별 실시간 라디오 40채널 + 유튜브 검색
   · <audio preload="none"> — 평소에는 데이터·로딩 0, 누를 때만 스트리밍
   · 말로 조작: “음악 틀어줘 / 재즈 틀어줘 / 클래식 틀어줘 / 음악 꺼줘” (27개국 키워드)
   · 🔧 2026-12-17 (#77401) — ‘다른 소리가 켜져 있어’ 오탐으로 음악이 영영 안 나오던 문제 수정
       · 차단은 **실제 통화 화면·음성 비서가 화면에 떠 있을 때만** (hidden·display:none·크기0·aria-hidden 은 ‘없음’)
       · 무음 <video muted>·음량0·이미 끝난 소리·play() 가 거부된 소리는 애초에 ‘소리’로 보지 않음
       · 이벤트가 안 오는 경우(안드로이드 TTS·자동재생 차단)에도 0.7초마다 실제 상태를 다시 확인 → 남는 차단 없음
       · 그 밖의 소리(TTS·음성카드·영상)는 음악을 **끄지 않고 음량만 낮춥니다(더킹)** → 이어서 들림
       · 사용자가 ▶·채널을 직접 누르면 남아 있던 오탐을 지우고 곧바로 재생
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var BASE = '/ai/audio/';
  var VER = '3';
  var LS_CH = 'lm.ch', LS_VOL = 'lm.vol', LS_TAB = 'lm.tab';

  /* ── 🎹 스튜디오 연주 (자체 제작 3곡) ── */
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

  /* ── 🗂️ 장르·분위기 탭 ── */
  var CATS = [
    { k: 'all', em: '✨', ko: '전체' },
    { k: 'studio', em: '🎹', ko: '스튜디오 연주' },
    { k: 'kpop', em: '🎤', ko: 'K-POP·한국' },
    { k: 'jazz', em: '🎷', ko: '재즈·국악' },
    { k: 'classic', em: '🎻', ko: '클래식' },
    { k: 'chill', em: '🌊', ko: '팝·칠아웃' },
    { k: 'global', em: '🌍', ko: '글로벌 라디오' },
    { k: 'yt', em: '🔎', ko: '유튜브 검색' }
  ];

  /* ── 📻 실시간 무료 라디오 (2026-12-17 실측 HTTP 200 + 실제 오디오 디코드 확인한 스트림만) ──
     · 이름은 방송국 이름 그대로(세계 공통), 설명(sub)은 짧은 형식 표기
     · cats — 여러 탭에 함께 나올 수 있습니다. cc — 접속 국가의 방송이 목록 앞으로. */
  var RADIO = [
    /* 한국 */
    { k: 'r-kpop', em: '🇰🇷', cc: 'KR', ko: 'K-POP 라디오', sub: '24H K-POP · Korea', cats: ['kpop', 'global'],
      url: 'https://antares.dribbcast.com/proxy/kpop?mp=/s' },
    { k: 'r-kr', em: '🎐', cc: 'KR', ko: '한국 음악 라디오', sub: '국악 · 재즈 · 로파이', cats: ['kpop', 'jazz'],
      url: 'https://stream.yojosuknam.com/live.mp3' },
    { k: 'r-jpop', em: '🇯🇵', cc: 'JP', ko: 'J-POP 라디오', sub: '시티팝 · J-POP · Tokyo', cats: ['global'],
      url: 'https://radio.retroko.com/listen/retroko/radio.mp3' },

    /* 재즈 */
    { k: 'r-jazzgroove', em: '🎷', cc: '', ko: 'The Jazz Groove', sub: 'Smooth Jazz · 24H', cats: ['jazz'],
      url: 'https://west-mp3-128.streamthejazzgroove.com/stream',
      al: ['재즈', 'jazz', 'ジャズ', '爵士', 'джаз', 'جاز', 'แจ๊ส', 'nhạc jazz', 'caz'] },
    { k: 'r-swissjazz', em: '🎺', cc: 'CH', ko: 'Radio Swiss Jazz', sub: 'Standards · Bebop · Switzerland', cats: ['jazz', 'global'],
      url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128' },
    { k: 'r-sonic', em: '🛸', cc: '', ko: 'SomaFM Sonic Universe', sub: 'Avant Jazz · SomaFM', cats: ['jazz'],
      url: 'https://ice1.somafm.com/sonicuniverse-128-mp3' },
    { k: 'r-fipjazz', em: '☕', cc: 'FR', ko: 'FIP Jazz', sub: 'Radio France · Jazz', cats: ['jazz', 'global'],
      url: 'https://icecast.radiofrance.fr/fipjazz-midfi.mp3' },
    { k: 'r-bossa', em: '🌴', cc: 'BR', ko: 'Bossa Nova', sub: '1.FM · Bossa Nova', cats: ['jazz', 'chill'],
      url: 'https://strm112.1.fm/bossanova_mobile_mp3' },
    { k: 'r-agent', em: '🕵️', cc: '', ko: 'SomaFM Secret Agent', sub: 'Lounge · Spy Jazz', cats: ['jazz', 'chill'],
      url: 'https://ice1.somafm.com/secretagent-128-mp3' },

    /* 클래식 */
    { k: 'r-swissclassic', em: '🎻', cc: 'CH', ko: 'Radio Swiss Classic', sub: 'Classical · Switzerland', cats: ['classic', 'global'],
      url: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
      al: ['클래식', 'classical', 'classic music', 'クラシック', '古典', 'классика', 'كلاسيك', 'คลาสสิก', 'cổ điển', 'klasik'] },
    { k: 'r-fmusique', em: '🎼', cc: 'FR', ko: 'France Musique', sub: 'Radio France · Classical', cats: ['classic', 'global'],
      url: 'https://icecast.radiofrance.fr/francemusique-midfi.mp3' },
    { k: 'r-npo4', em: '🏛️', cc: 'NL', ko: 'NPO Radio 4', sub: 'Classical · Netherlands', cats: ['classic', 'global'],
      url: 'https://icecast.omroep.nl/radio4-bb-mp3' },
    { k: 'r-mpr', em: '🎹', cc: 'US', ko: 'MPR Classical', sub: 'Classical · Minnesota', cats: ['classic', 'global'],
      url: 'https://cms.stream.publicradio.org/cms.mp3' },
    { k: 'r-kusc', em: '🎶', cc: 'US', ko: 'KUSC Classical', sub: 'Classical · Los Angeles', cats: ['classic', 'global'],
      url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/KUSCMP128.mp3' },
    { k: 'r-1fmclassic', em: '🎵', cc: '', ko: '1.FM Classical', sub: '1.FM · Classical', cats: ['classic'],
      url: 'https://strm112.1.fm/classical_mobile_mp3' },
    { k: 'r-rai3', em: '🇮🇹', cc: 'IT', ko: 'RAI Radio 3', sub: 'Classica · Cultura · Italy', cats: ['classic', 'global'],
      url: 'https://icestreaming.rai.it/3.mp3' },

    /* 팝 · 칠아웃 */
    { k: 'r-us', em: '🇺🇸', cc: 'US', ko: 'Radio Paradise Mellow', sub: 'Chill · Pop · US', cats: ['chill', 'global'],
      url: 'https://stream.radioparadise.com/mellow-320' },
    { k: 'r-global', em: '🌍', cc: '', ko: 'Radio Paradise', sub: 'Eclectic · AAC 320', cats: ['chill', 'global'],
      url: 'https://stream.radioparadise.com/aac-320' },
    { k: 'r-rprock', em: '🎸', cc: '', ko: 'Radio Paradise Rock', sub: 'Rock · Mix', cats: ['chill'],
      url: 'https://stream.radioparadise.com/rock-320' },
    { k: 'r-rpworld', em: '🌏', cc: '', ko: 'Radio Paradise World', sub: 'Global Mix · World', cats: ['global'],
      url: 'https://stream.radioparadise.com/global-320' },
    { k: 'r-rpbeyond', em: '🌌', cc: '', ko: 'Radio Paradise Beyond', sub: 'Ambient · Space', cats: ['chill'],
      url: 'https://stream.radioparadise.com/beyond-320' },
    { k: 'r-gs', em: '🧊', cc: '', ko: 'SomaFM Groove Salad', sub: 'Chillout · Downtempo', cats: ['chill'],
      url: 'https://ice1.somafm.com/groovesalad-128-mp3' },
    { k: 'r-lush', em: '💤', cc: '', ko: 'SomaFM Lush', sub: 'Vocal Chill · Lush', cats: ['chill'],
      url: 'https://ice1.somafm.com/lush-128-mp3' },
    { k: 'r-indie', em: '🎤', cc: 'US', ko: 'SomaFM Indie Pop', sub: 'Indie Pop Rocks', cats: ['chill', 'global'],
      url: 'https://ice1.somafm.com/indiepop-128-mp3' },
    { k: 'r-space', em: '🛰️', cc: '', ko: 'SomaFM Deep Space One', sub: 'Ambient · Deep Space', cats: ['chill'],
      url: 'https://ice1.somafm.com/deepspaceone-128-mp3' },
    { k: 'r-drone', em: '🌫️', cc: '', ko: 'SomaFM Drone Zone', sub: 'Atmospheric · Ambient', cats: ['chill'],
      url: 'https://ice1.somafm.com/dronezone-128-mp3' },
    { k: 'r-u80s', em: '💿', cc: '', ko: 'SomaFM Underground 80s', sub: 'Synthpop · New Wave', cats: ['chill'],
      url: 'https://ice1.somafm.com/u80s-128-mp3' },
    { k: 'r-beat', em: '🎚️', cc: '', ko: 'SomaFM Beat Blender', sub: 'Deep House · Late Night', cats: ['chill'],
      url: 'https://ice1.somafm.com/beatblender-128-mp3' },
    { k: 'r-lofi', em: '🎧', cc: '', ko: 'Lofi Radio', sub: 'I Love Radio · Lofi Beats', cats: ['chill'],
      url: 'https://streams.ilovemusic.de/iloveradio17.mp3' },
    { k: 'r-chillhop', em: '🎵', cc: '', ko: 'Chillhop Radio', sub: 'I Love Radio · Chillhop', cats: ['chill'],
      url: 'https://streams.ilovemusic.de/iloveradio10.mp3' },
    { k: 'r-cafe', em: '🏖️', cc: '', ko: 'Café del Mar', sub: 'Sunset Chill · Ibiza', cats: ['chill'],
      url: 'https://streams.radio.co/se1a320b47/listen' },
    { k: 'r-covers', em: '🎙️', cc: '', ko: 'SomaFM Covers', sub: 'Cover Songs · All Eras', cats: ['chill'],
      url: 'https://ice1.somafm.com/covers-128-mp3' },

    /* 글로벌 (나라별) */
    { k: 'r-uk', em: '🇬🇧', cc: 'GB', ko: 'Capital FM UK', sub: 'UK Hits · London', cats: ['global', 'chill'],
      url: 'https://media-ssl.musicradio.com/CapitalUK' },
    { k: 'r-uk80s', em: '💽', cc: 'GB', ko: 'Heart 80s UK', sub: '80s Hits · UK', cats: ['global'],
      url: 'https://media-ssl.musicradio.com/Heart80sMP3' },
    { k: 'r-fr', em: '🇫🇷', cc: 'FR', ko: 'Europe 1', sub: 'France · News & Talk', cats: ['global'],
      url: 'https://europe1.lmn.fm/europe1.mp3' },
    { k: 'r-chanson', em: '🥐', cc: 'FR', ko: 'Chérie FM', sub: 'Chanson · France', cats: ['global'],
      url: 'https://cdnradio.streamakaci.com/cheriefm1.mp3' },
    { k: 'r-fip', em: '🎼', cc: 'FR', ko: 'FIP', sub: 'Radio France · Eclectic', cats: ['global'],
      url: 'https://icecast.radiofrance.fr/fip-midfi.mp3' },
    { k: 'r-fipelectro', em: '⚡', cc: 'FR', ko: 'FIP Electro', sub: 'Radio France · Electro', cats: ['global'],
      url: 'https://icecast.radiofrance.fr/fipelectro-midfi.mp3' },
    { k: 'r-fipworld', em: '🌐', cc: 'FR', ko: 'FIP Monde', sub: 'Radio France · World', cats: ['global'],
      url: 'https://icecast.radiofrance.fr/fipworld-midfi.mp3' },
    { k: 'r-de', em: '🇩🇪', cc: 'DE', ko: 'MANGORADIO', sub: 'Germany · Pop', cats: ['global'],
      url: 'https://mangoradio.stream.laut.fm/mangoradio' },
    { k: 'r-1live', em: '📻', cc: 'DE', ko: '1LIVE', sub: 'WDR · Germany Pop', cats: ['global'],
      url: 'https://wdr-1live-live.icecast.wdr.de/wdr/1live/live/mp3/128/stream.mp3' },
    { k: 'r-npo2', em: '🇳🇱', cc: 'NL', ko: 'NPO Radio 2', sub: 'Netherlands · Pop', cats: ['global', 'chill'],
      url: 'https://icecast.omroep.nl/radio2-bb-mp3' },
    { k: 'r-swisspop', em: '🇨🇭', cc: 'CH', ko: 'Radio Swiss Pop', sub: 'Switzerland · Pop', cats: ['global'],
      url: 'https://stream.srg-ssr.ch/m/rsp/mp3_128' },
    { k: 'r-los40', em: '🇪🇸', cc: 'ES', ko: 'LOS40', sub: 'Spain · Pop', cats: ['global', 'chill'],
      url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_SC' },
    { k: 'r-th', em: '🇹🇭', cc: 'TH', ko: 'Cool Fahrenheit', sub: 'Thailand · Pop', cats: ['global'],
      url: 'https://coolism-web3rd.cdn.byteark.com/stream/1/' },
    { k: 'r-kexp', em: '🎸', cc: 'US', ko: 'KEXP', sub: 'Seattle · Indie', cats: ['global'],
      url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' }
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
  var st = { ch: '', vol: 70, want: false, blocks: {}, soft: '', noteAt: {}, manual: {} };
  try { st.ch = localStorage.getItem(LS_CH) || ''; } catch (e) { }
  try { var v0 = parseInt(localStorage.getItem(LS_VOL), 10); if (v0 >= 0 && v0 <= 100) st.vol = v0; } catch (e) { }
  if (st.ch && !chOf(st.ch)) st.ch = '';

  function ALLCH() { return CH.concat(RADIO); }
  function chOf(k) { var A = ALLCH(); for (var i = 0; i < A.length; i++) { if (A[i].k === k) return A[i]; } return null; }
  function catsOf(c) { if (!c) return []; if (c.cats) return c.cats; return ['studio']; }
  /* 접속 국가(기본 국가 설정) — 그 나라 방송이 목록 맨 위로 */
  function myCC() {
    try { var c = localStorage.getItem('llano.one.country.v1'); if (c) return String(c).toUpperCase(); } catch (e) { }
    var n = ''; try { n = String(navigator.language || 'ko').toLowerCase(); } catch (e) { n = 'ko'; }
    var M = { ko: 'KR', en: 'US', ja: 'JP', zh: 'CN', 'zh-tw': 'TW', th: 'TH', vi: 'VN', id: 'ID', ms: 'MY', tl: 'PH', km: 'KH', mn: 'MN', kk: 'KZ', ru: 'RU', es: 'ES', pt: 'BR', de: 'DE', fr: 'FR', it: 'IT', nl: 'NL', pl: 'PL', tr: 'TR', ar: 'SA', hi: 'IN', bn: 'BD', ur: 'PK', uz: 'UZ' };
    return M[n] || M[n.slice(0, 2)] || 'KR';
  }
  function ccRank(a, b) {
    var cc = myCC();
    var sx = (a.cc === cc ? 0 : (a.cc ? 1 : 2)), sy = (b.cc === cc ? 0 : (b.cc ? 1 : 2));
    return sx - sy;
  }
  function listFor(cat) {
    if (cat === 'studio') return CH.slice();
    if (cat === 'all') return CH.concat(RADIO.slice().sort(ccRank));
    if (cat === 'global') return RADIO.filter(function (c) { return catsOf(c).indexOf('global') >= 0; }).sort(ccRank);
    return RADIO.filter(function (c) { return catsOf(c).indexOf(cat) >= 0; }).sort(ccRank);
  }
  function save(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { } }

  /* ══════════════════════════════════════════════════════════════
     🔇 다른 소리 감지 — ‘진짜 소리’만 본다 (2026-12-17 수정)
     ══════════════════════════════════════════════════════════════ */
  var AU = null, retry = 0;
  var GUARD = { ttsTail: 0, timer: 0, vcClosed: 0 };

  function visible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    try { if (el.getAttribute('aria-hidden') === 'true') return false; } catch (e) { }
    var cs = null;
    try { cs = window.getComputedStyle(el); } catch (e) { }
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    try {
      var r = el.getBoundingClientRect();
      if (r && r.width < 1 && r.height < 1) return false;
    } catch (e) { }
    return true;
  }
  /* 실제 통화(전화·화상) 화면이 떠 있을 때만 */
  function callBusy() { return visible(document.getElementById('callView')); }
  /* 🎙️ 음성 비서 패널이 실제로 열려 있을 때만 (음악을 틀면서 닫은 직후는 제외) */
  function voiceBusy() {
    var p = document.getElementById('voicePanel');
    if (!visible(p)) return false;
    if (GUARD.vcClosed && Date.now() - GUARD.vcClosed < 2000) return false;
    return true;
  }
  /* 음악이 아닌, 실제로 ‘들리는’ <audio>/<video> — 무음·정지·종료·빈 요소는 제외 */
  function mediaBusy() {
    var els;
    try { els = document.querySelectorAll('audio,video'); } catch (e) { return false; }
    for (var i = 0; i < els.length; i++) {
      var m = els[i];
      if (!m || m === AU || m.id === 'lmAudio') continue;
      if (m.__lmQuiet) continue;
      if (m.muted) continue;                 /* 무음(배경·카메라) */
      if (!(m.volume > 0)) continue;         /* 음량 0 */
      if (m.paused || m.ended) continue;     /* 멈춤·끝남 */
      if (!m.currentSrc && !m.srcObject) continue;   /* 소스 없음 */
      return true;
    }
    return false;
  }
  function ttsBusy() {
    var ss = window.speechSynthesis;
    if (ss && (ss.speaking || ss.pending)) return true;
    return !!(GUARD.ttsTail && Date.now() < GUARD.ttsTail);
  }
  /* 남아 있는 수동 차단(다른 모듈이 알려 준 것) — 시간이 지나면 스스로 사라집니다 */
  function manualBusy() {
    var now = Date.now(), hit = '';
    for (var k in st.manual) {
      if (!st.manual[k] || st.manual[k] < now) { delete st.manual[k]; continue; }
      if (!hit) hit = k;
    }
    return hit;
  }
  function blocked() { for (var k in st.blocks) { if (st.blocks[k]) return k; } return ''; }
  function playing() { return !!(AU && !AU.paused && !AU.ended && AU.currentSrc); }

  /* 상태를 실제 화면·소리에서 다시 계산해 반영합니다 (이벤트가 안 와도 0.7초마다) */
  function guard() {
    var hard = callBusy() ? 'call' : (voiceBusy() ? 'voice' : '');
    var mb = manualBusy();
    if (!hard && (mb === 'call' || mb === 'voice')) hard = mb;
    var soft = hard ? '' : (ttsBusy() ? 'tts' : (mediaBusy() ? 'media' : (mb || '')));
    var was = blocked();
    st.blocks = hard ? (hard === 'call' ? { call: 1 } : { voice: 1 }) : {};
    st.soft = soft;
    if (hard && AU && !AU.paused) { try { AU.pause(); } catch (e) { } stopYt(); }
    if (!hard && was) resume();
    applyVol();
    paint();
  }
  function resume() {
    if (!st.want || !AU || !AU.currentSrc || !AU.paused) return;
    if (blocked()) return;
    var p = AU.play();
    if (p && p.catch) p.catch(function () { });
  }
  /* 그 밖의 소리는 음악을 끄지 않고 음량만 낮춥니다 — 끝나면 원래 음량으로 */
  function applyVol() {
    if (!AU) return;
    var v = (st.vol / 100) * (st.soft ? 0.22 : 1);
    v = Math.max(0, Math.min(1, v));
    if (Math.abs(AU.volume - v) > 0.008) { try { AU.volume = v; } catch (e) { } }
  }

  /* ══════════ <audio> — 모든 채널 공용 1개, preload=none ══════════ */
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
    AU.addEventListener('playing', function () { applyVol(); paint(); });
    AU.addEventListener('timeupdate', tickTime);
    AU.addEventListener('loadedmetadata', applyVol);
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
            var c0 = chOf(k) || chOf('steppe');
            AU.src = c0.url ? c0.url : (BASE + c0.f + '?v=' + VER + '&r=' + retry);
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
  /* 사용자가 직접 누른 재생 — 남아 있던 오탐(media/tts)을 정리하고 바로 재생합니다 */
  function clearStale() {
    delete st.manual.media; delete st.manual.tts;
    GUARD.ttsTail = 0;
    /* 정말 재생 중인 다른 미디어는 잠시 멈춰 음악과 섞이지 않게 (TTS는 그대로 둡니다) */
    try {
      var els = document.querySelectorAll('audio,video');
      for (var i = 0; i < els.length; i++) {
        var m = els[i];
        if (!m || m === AU || m.id === 'lmAudio') continue;
        if (m.muted || m.paused || m.ended) continue;
        if (m.__lmQuiet) continue;
        try { m.pause(); } catch (e) { }
      }
    } catch (e) { }
  }

  function startChannel(k, silent) {
    var c = chOf(k) || chOf('steppe');
    if (!c) return false;
    st.ch = c.k; save(LS_CH, c.k);
    st.want = true;
    /* 음성 비서(🎙️)가 켜져 있으면 음성이 서로 섞이므로 음성 대화를 먼저 닫습니다 */
    var vp = document.getElementById('voicePanel');
    if (vp && !vp.hidden) {
      GUARD.vcClosed = Date.now();   /* 방금 닫았으니 이 패널 때문에 막지 않습니다 */
      var endBtn = document.getElementById('vcEnd');
      if (endBtn) { try { endBtn.click(); } catch (e) { } }
    }
    stopYt();
    var a = audio();
    retry = 0;
    /* 통화·음성 대화 중에는 다른 소리(통화 오디오·벨)를 절대 건드리지 않습니다 */
    var hard = callBusy() || voiceBusy();
    if (!hard) clearStale();
    var key = 'b' + VER + ':' + (c.url || c.f);
    if (a.getAttribute('data-key') !== key) {
      a.setAttribute('data-key', key);
      a.src = c.url ? c.url : (BASE + c.f + '?v=' + VER);
      a.loop = !c.url;
      try { a.load(); } catch (e) { }
    }
    applyVol();
    if (eqIsExternal()) eqDetach(); else if (eqPreset() !== 'flat') eqApply();
    /* 실제 통화·음성 대화 중에만 멈춥니다 */
    if (hard) {
      guard();
      if (!silent) noteOnce('blocked:play', '🎵 ' + c.em + ' ' + t(c.ko) + ' · ' + t('통화·음성 대화 중이라 잠시 뒤에 들려드릴게요'), 15000);
      return true;
    }
    var p = a.play();
    if (p && p.catch) p.catch(function () { st.want = true; paint(); });
    paint();
    if (!silent) noteOnce('play:' + c.k, '🎵 ' + c.em + ' ' + t(c.ko) + ' · ' + t('재생을 시작했어요'), 4000);
    return true;
  }

  function stopUser(silent) {
    st.want = false;
    if (AU) { try { AU.pause(); } catch (e) { } }
    paint();
    if (!silent) noteOnce('stop', '🎵 ' + t('음악을 멈췄어요'), 4000);
  }

  function toggle() {
    if (playing()) { stopUser(); return; }
    startChannel(st.ch || 'steppe');
  }

  function step(dir) {
    var A = listFor(curTab() === 'all' ? 'all' : (curTab() === 'studio' ? 'studio' : 'all'));
    var i = 0;
    for (var j = 0; j < A.length; j++) { if (A[j].k === st.ch) i = j; }
    var n = A[(i + dir + A.length) % A.length] || chOf('steppe');
    startChannel(n.k);
  }

  function setVol(v) {
    v = Math.max(0, Math.min(100, Math.round(v))); if (!isFinite(v)) v = st.vol;
    st.vol = v; save(LS_VOL, v);
    applyVol();
    var s = document.getElementById('mpVol'); if (s && +s.value !== v) s.value = v;
    var s2 = document.getElementById('msVol'); if (s2 && +s2.value !== v) s2.value = v;
    var lb = document.getElementById('msVolTx'); if (lb) lb.textContent = v + '%';
  }

  /* ══════════ 🔊 3단 이퀄라이저 (원음 / 저음 풍성 / 보컬 선명) ══════════
     · 우리 BGM(같은 오리진)만 Web Audio 로 거릅니다.
     · 외부 라디오(c.url)는 CORS 제한이 있어 그대로 두고(원음) 안내만 합니다 — 소리가 막히지 않게. */
  var EQ = { ctx: null, src: null, lo: null, mid: null, hi: null, preset: 'flat' };
  var EQ_PRESET = {
    flat: { lo: 0, mid: 0, hi: 0 },
    bass: { lo: 7, mid: -1.5, hi: 0.5 },
    vocal: { lo: -2.5, mid: 5.5, hi: 1.5 }
  };
  var LS_EQ = 'llano.music.eq.v1';
  try { var _eq0 = localStorage.getItem(LS_EQ); if (_eq0 && EQ_PRESET[_eq0]) EQ.preset = _eq0; } catch (e) { }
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
    if (EQ.preset === 'flat' && !EQ.ctx) { eqPaint(); note('🎚️ ' + t('원음으로 되돌렸어요'), 4000); return; }
    if (eqIsExternal()) { eqPaint(); note('🎚️ ' + t('외부 라디오는 원음으로 들립니다 — 음량은 조절됩니다'), 5000); return; }
    eqApply(); eqPaint();
    note('🎚️ ' + t(k === 'bass' ? '저음 풍성' : (k === 'vocal' ? '보컬 선명' : '원음')), 4000);
  }
  /* 외부 스트림으로 바뀌면 EQ 그래프를 떼어 냅니다(소리가 막히지 않도록) */
  function eqDetach() {
    if (!EQ.ctx) return;
    try { EQ.src && EQ.src.disconnect(); } catch (e) { }
    try { EQ.ctx.close(); } catch (e2) { }
    EQ.ctx = null; EQ.src = null; EQ.lo = EQ.mid = EQ.hi = null;
  }

  /* ══════════ 다른 소리와의 관계 — 이벤트 + 0.7초 점검 ══════════ */
  function hookTTS() {
    var ss = window.speechSynthesis;
    if (!ss || ss.__lmHooked) return;
    ss.__lmHooked = 1;
    var rawSpeak = ss.speak.bind(ss), rawCancel = ss.cancel.bind(ss);
    ss.speak = function (u) {
      try {
        if (u) {
          var pe = u.onend, pr = u.onerror;
          var done = function () {
            try { GUARD.ttsTail = Date.now() + 500; } catch (x) { }
            setTimeout(guard, 60);
            setTimeout(guard, 700);
          };
          u.onend = function (e) { try { done(); } catch (x) { } if (pe) { try { pe.call(u, e); } catch (x) { } } };
          u.onerror = function (e) { try { done(); } catch (x) { } if (pr) { try { pr.call(u, e); } catch (x) { } } };
        }
      } catch (e) { }
      /* 일부 안드로이드 브라우저는 onend 를 보내지 않습니다 → 점검 타이머가 상태를 다시 읽습니다 */
      setTimeout(guard, 80);
      return rawSpeak(u);
    };
    ss.cancel = function () {
      try { GUARD.ttsTail = Date.now() + 300; } catch (e) { }
      var r = rawCancel();
      setTimeout(guard, 60);
      return r;
    };
  }
  /* 미디어 요소를 감싸지 않고 ‘듣기만’ 합니다 — 통화 벨·통화 오디오를 방해하지 않습니다 */
  function hookMedia() {
    if (document.__lmMediaHooked) return;
    document.__lmMediaHooked = 1;
    var soon = function () { clearTimeout(GUARD.timer); GUARD.timer = setTimeout(guard, 140); };
    ['play', 'playing', 'pause', 'ended', 'emptied', 'error', 'volumechange', 'loadedmetadata'].forEach(function (ev) {
      try { document.addEventListener(ev, function (e) {
        var m = e && e.target;
        if (m && m.tagName === 'VIDEO' && m.autoplay && m.loop && m.muted) m.__lmQuiet = 1;   /* 장식용 배경 영상 */
        soon();
      }, true); } catch (x) { }
    });
  }
  function watchPanels() {
    ['callView', 'voicePanel'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try {
        new MutationObserver(guard).observe(el, {
          attributes: true, attributeFilter: ['hidden', 'class', 'style', 'aria-hidden']
        });
      } catch (e) { }
    });
    /* 패널이 나중에 그려지는 화면도 있어 잠시 더 지켜봅니다 */
    setTimeout(function () {
      ['callView', 'voicePanel'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || el.__lmWatched) return;
        el.__lmWatched = 1;
        try {
          new MutationObserver(guard).observe(el, {
            attributes: true, attributeFilter: ['hidden', 'class', 'style', 'aria-hidden']
          });
        } catch (e) { }
      });
      guard();
    }, 1500);
  }

  /* ══════════ 말로 조작 ══════════ */
  function intent(raw) {
    var t0 = norm(raw);
    if (!t0 || t0.length > 54) return false;
    if (has(t0, MAKEW)) return false;             /* “노래 만들어 줘” 는 노래 ‘제작’ 기능 */
    if (has(t0, NEXTW)) { step(1); return true; }
    if (has(t0, PREVW)) { step(-1); return true; }

    var chKey = '', hitLen = 0;
    var ALL = ALLCH();
    for (var i = 0; i < ALL.length; i++) {
      var al = ALL[i].al || [];
      for (var j = 0; j < al.length; j++) {
        var w = norm(al[j]);
        if (w && t0.indexOf(w) >= 0 && w.length >= hitLen) { chKey = ALL[i].k; hitLen = w.length; }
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
  var UI = { tab: 'all' };
  try { var _tb = localStorage.getItem(LS_TAB); if (_tb && catOf(_tb)) UI.tab = _tb; } catch (e) { }
  function catOf(k) { for (var i = 0; i < CATS.length; i++) { if (CATS[i].k === k) return CATS[i]; } return null; }
  function curTab() { return UI.tab || 'all'; }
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
    var b = el('button', 'music-chip', '<span aria-hidden="true">🎵</span><b>' + esc(t('음악')) + '</b>');
    b.id = 'btnMusicTop'; b.type = 'button';
    b.title = t('스튜디오 연주 3곡 · 장르별 라디오 40채널 — 말로도 “음악 틀어줘”');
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
      '<div class="mplay-txt" id="mpTxt" role="button" tabindex="0" aria-label="' + esc(t('채널 고르기')) + '">' +
      '<b id="mpTitle">' + esc(t('음악을 골라 주세요')) + '</b>' +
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
    var tx = bar.querySelector('#mpTxt');
    tx.addEventListener('click', open);
    tx.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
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
    noteOnce('yt:' + (v.id || ''), '🎵 ' + (v.title || q || '') + ' · ' + t('유튜브에서 재생합니다'), 5000);
    return true;
  }
  function paintYt(title) {
    if (UI.bar) UI.bar.hidden = false;
    if (UI.emo) UI.emo.textContent = '▶️';
    if (UI.title) UI.title.textContent = title;
    if (UI.sub) UI.sub.textContent = t('YouTube 미니 플레이어');
    if (UI.play) UI.play.textContent = '❚❚';
  }
  function ytSearch(q) {
    q = String(q || '').trim();
    if (!q) return Promise.resolve([]);
    return fetch(YT_API + '/ai/yt-search?q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.videos) || []; })
      .catch(function () { return []; });
  }
  function ytSearchPlay(q) {
    note('🔎 ' + q + ' · ' + t('노래를 찾는 중…'), 3000);
    ytSearch(q).then(function (v) {
      if (v && v.length) { ytPlay(v[0], q); return; }
      note('😔 ' + q + ' · ' + t('노래를 찾지 못했어요 — 유튜브에서 직접 찾아 주세요'), 6000);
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

  /* ══════════ 채널 시트 (장르 탭 + 목록) ══════════ */
  function chHtml(c) {
    var on = (c.k === st.ch) && (playing() || st.want) && !blocked();
    return '<button class="mplay-ch' + (c.url ? ' radio' : '') + (on ? ' on' : '') + '" type="button" data-mch="' + esc(c.k) + '">' +
      '<em>' + c.em + '</em><span><b>' + esc(t(c.ko)) + '</b><i>' + esc(t(c.sub)) + '</i></span></button>';
  }
  function renderList() {
    var list = document.getElementById('msList');
    if (!list) return;
    var kind = curTab();
    Array.prototype.forEach.call(document.querySelectorAll('#msTabs [data-tab]'), function (b) {
      var on = b.getAttribute('data-tab') === kind;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (kind === 'yt') {
      list.innerHTML = '<p class="mp-hint">' + esc(t('위 검색창에 노래·가수를 적으면 앱 안에서 바로 재생합니다')) + '</p>';
      var q = document.getElementById('msYtQ'); if (q) { try { q.focus(); } catch (e) { } }
      return;
    }
    var items = listFor(kind);
    if (!items.length) { list.innerHTML = '<p class="mp-hint">' + esc(t('준비 중입니다')) + '</p>'; return; }
    list.innerHTML = '<div class="mplay-chs">' + items.map(chHtml).join('') + '</div>';
    Array.prototype.forEach.call(list.querySelectorAll('[data-mch]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-mch');
        if (st.ch === k && playing()) { stopUser(); return; }
        startChannel(k);
        renderList();
      });
    });
  }
  function setTab(k, save_) {
    if (!catOf(k)) k = 'all';
    UI.tab = k;
    if (save_ !== false) save(LS_TAB, k);
    renderList();
    var box = document.getElementById('msList');
    if (box) { try { box.scrollTop = 0; } catch (e) { } }
  }

  function buildSheet() {
    var sh = el('div', 'sheet mplay-sheet');
    sh.id = 'sheetMusic'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    var tabs = CATS.map(function (c) {
      return '<button class="mp-tab' + (c.k === curTab() ? ' on' : '') + '" type="button" role="tab" data-tab="' + c.k + '">' +
        c.em + ' ' + esc(t(c.ko)) + '</button>';
    }).join('');
    sh.innerHTML =
      '<div class="sheet-card">' +
      '<div class="mplay-hd"><h3>🎵 ' + esc(t('LLANO One 스튜디오 음악')) + '</h3>' +
      '<button class="mplay-close" id="msClose" type="button" aria-label="' + esc(t('닫기')) + '">✕</button></div>' +
      '<form class="yt-form" id="msYtForm" autocomplete="off"><input id="msYtQ" maxlength="80" placeholder="' +
      esc(t('노래·가수 검색 (임영웅, 아이유 밤편지, YOASOBI)')) + '"><button type="submit">🔎</button></form>' +
      '<div class="yt-res" id="msYtRes" hidden></div>' +
      '<div class="mplay-now" id="msNow"><b id="msNowTx">' + esc(t('지금 재생 중')) + '</b><span id="msNowSub"></span></div>' +
      '<div class="mp-tabs" id="msTabs" role="tablist" aria-label="' + esc(t('장르')) + '">' + tabs + '</div>' +
      '<div class="mp-list" id="msList"></div>' +
      '<div class="mplay-volrow"><input id="msVol" type="range" min="0" max="100" step="1" value="' + st.vol + '" aria-label="' + esc(t('음량')) + '">' +
      '<b id="msVolTx">' + st.vol + '%</b></div>' +
      '<div class="mplay-eqrow" id="eqRow"><span>' + esc(t('소리결')) + '</span>' +
      '<button type="button" data-eq="flat">' + esc(t('원음')) + '</button>' +
      '<button type="button" data-eq="bass">' + esc(t('저음 풍성')) + '</button>' +
      '<button type="button" data-eq="vocal">' + esc(t('보컬 선명')) + '</button>' +
      '<i id="eqNote"></i></div>' +
      '<p class="mplay-tip">' + esc(t('말로도 됩니다 — “음악 틀어줘”, “재즈 틀어줘”, “클래식 틀어줘”, “음악 꺼줘”')) +
      ' · ' + esc(t('통화·음성 대화 중에는 음악이 잠시 멈춥니다')) + '</p>' +
      '<div class="sheet-btns"><button class="ghost" id="msOff" type="button">⏻ ' + esc(t('음악 끄기')) + '</button>' +
      '<button class="primary" id="msOk" type="button">' + esc(t('닫기')) + '</button></div>' +
      '</div>';
    document.body.appendChild(sh);
    UI.sheet = sh;
    sh.querySelector('#msClose').addEventListener('click', close);
    sh.querySelector('#msOk').addEventListener('click', close);
    sh.querySelector('#msOff').addEventListener('click', function () { stopUser(); renderList(); });
    sh.querySelector('#msVol').addEventListener('input', function () { setVol(+this.value); });
    var eqr = sh.querySelector('#eqRow');
    if (eqr) {
      eqr.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-eq');
        if (b) eqSet(b);
      });
      eqPaint();
    }
    var tabsEl = sh.querySelector('#msTabs');
    tabsEl.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest && ev.target.closest('[data-tab]');
      if (b) setTab(b.getAttribute('data-tab'));
    });
    var yf = sh.querySelector('#msYtForm');
    if (yf) yf.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (sh.querySelector('#msYtQ').value || '').trim();
      if (!q) { try { sh.querySelector('#msYtQ').focus(); } catch (err) { } return; }
      var box = sh.querySelector('#msYtRes'); if (box) { box.hidden = false; box.innerHTML = '<div class="yt-none">' + esc(t('찾는 중…')) + '</div>'; }
      ytSearch(q).then(function (list) { renderYtResults(list, q); });
    });
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });
    renderList();
  }

  function open() { if (!UI.sheet) buildSheet(); UI.sheet.hidden = false; renderList(); paint(); }
  function close() { if (UI.sheet) UI.sheet.hidden = true; }

  function tickTime() {
    if (!UI.sub || !AU) return;
    var c = chOf(st.ch);
    if (!c) return;
    var s = t(c.sub);
    if (st.soft === 'tts') s += ' · ' + t('다른 소리와 함께 (음량 낮춤)');
    if (!AU.paused && isFinite(AU.duration) && AU.duration > 0) s += ' · ' + mmss(AU.currentTime) + '/' + mmss(AU.duration);
    UI.sub.textContent = s;
  }

  function txt(node, v) { if (node && node.textContent !== v) node.textContent = v; }
  function paint() {
    var c = chOf(st.ch);
    var hard = blocked();
    var on = playing();
    if (UI.chip) UI.chip.classList.toggle('on', on || (st.want && !hard));
    if (!UI.bar) return;
    if (st.ch === 'yt' && !hard) return;   /* 유튜브 미니 플레이어가 그린 화면을 덮지 않습니다 */
    UI.bar.hidden = !st.ch;
    UI.bar.classList.toggle('on', on);
    UI.bar.classList.toggle('duck', !!st.soft);
    if (UI.emo) txt(UI.emo, c ? c.em : '🎵');
    txt(UI.title, c ? t(c.ko) : t('음악을 골라 주세요'));
    var s = c ? t(c.sub) : t('연주 3곡 · 라디오 · 검색');
    if (hard) s += ' · ' + t('통화 중 잠시 멈춤');
    else if (st.soft) s += ' · ' + t('다른 소리와 함께 (음량 낮춤)');
    txt(UI.sub, s);
    if (UI.play) {
      txt(UI.play, on ? '❚❚' : '▶');
      var al = on ? t('일시정지') : t('재생');
      if (UI.play.getAttribute('aria-label') !== al) UI.play.setAttribute('aria-label', al);
    }
    if (UI.vol && +UI.vol.value !== st.vol) UI.vol.value = st.vol;
    if (UI.sheet && !UI.sheet.hidden) {
      var nowTx = document.getElementById('msNowTx'), nowSub = document.getElementById('msNowSub');
      txt(nowTx, on ? t('지금 재생 중') : (hard ? t('통화 중 잠시 멈춤') : (c ? t('일시정지') : t('음악을 골라 주세요'))));
      txt(nowSub, c ? (t(c.ko) + (hard ? ' · ' + t('통화 중 잠시 멈춤') : (st.soft ? ' · ' + t('다른 소리와 함께 (음량 낮춤)') : ''))) : '');
      Array.prototype.forEach.call(UI.sheet.querySelectorAll('[data-mch]'), function (b) {
        b.classList.toggle('on', !!c && b.getAttribute('data-mch') === c.k && on);
      });
      var sv = document.getElementById('msVol'); if (sv && +sv.value !== st.vol) sv.value = st.vol;
      txt(document.getElementById('msVolTx'), st.vol + '%');
    }
  }

  /* 대화 속 확인 말풍선 (라노 AI 말풍선과 같은 모양) — 같은 말이 반복해서 쌓이지 않게 */
  function noteOnce(key, text, ms) {
    key = key || text;
    var now = Date.now();
    if (st.noteAt[key] && now - st.noteAt[key] < (ms || 8000)) return;
    st.noteAt[key] = now;
    note(text);
  }
  function note(text, ms) {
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
    /* 같은 안내가 채팅에 계속 쌓이지 않도록 최근 3개만 남깁니다 */
    try {
      var n = th.querySelectorAll('.mplay-note');
      for (var i = 0; i < n.length - 3; i++) { if (n[i].parentNode) n[i].parentNode.removeChild(n[i]); }
    } catch (e) { }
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
    watchPanels();
    guard();
    /* 이벤트가 오지 않는 경우에도 실제 상태를 0.7초마다 다시 확인합니다 */
    setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      guard();
    }, 700);
    try {
      document.addEventListener('visibilitychange', function () { guard(); });
    } catch (e) { }
    try {
      if (window.LLANO18 && window.LLANO18.onChange) window.LLANO18.onChange(function () {
        paint();
        if (UI.sheet && !UI.sheet.hidden) renderList();
      });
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
    open: open, close: close, setVol: setVol, setTab: setTab,
    blockStart: function (r) { if (r) { st.manual[r] = Date.now() + (r === 'call' || r === 'voice' ? 120000 : 20000); guard(); } },
    blockEnd: function (r) { if (r) { delete st.manual[r]; guard(); } },
    channel: function () { return st.ch; }, playing: playing, state: function () { return st; }
  };
  window.LLANO_MUSIC = API;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
