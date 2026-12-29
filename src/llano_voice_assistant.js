/* =====================================================================
   LLANO AI 음성 비서 — 실시간 연속 대화
   · 질문 → 음성 답변 → 다시 듣기 를 끊김 없이 반복합니다.
   · 말하는 도중 '말 끊고 질문'을 누르면 즉시 멈추고 바로 듣습니다.
   · 음성 인식이 없는 브라우저(인앱·iOS 등)는 글 입력으로 그대로 대화합니다.
   · 2026-12-09: OpenAI Realtime(gpt-realtime-mini) WebRTC 실시간 대화로 연결.
     Worker(llano-api)가 ek_ 임시 토큰만 발급하고 키는 절대 브라우저로 나가지 않습니다.
     WebRTC/마이크/토큰 실패 시 Web Speech API(SpeechRecognition·SpeechSynthesis)로 자동 폴백.
   · index.html · analyzer.html 공용
   ===================================================================== */
(function (global) {
  'use strict';
  if (global.LLANO_VOICE) return;

  const PAGE = /analyzer/i.test(global.location.pathname) ? 'pro' : 'home';

  /* ═══════════════ 🌐 다국어 (2026-12-14) ═══════════════
     라노 메인 상단 언어 바(KO·EN·JA·ZH)를 고르면 비서도 그 언어로 인사하고,
     듣고(STT), 답하고(Realtime·글 대화), 말합니다(일레븐랩스 TTS).
     · 대한민국 부동산(경매·공매·실거래·등기) 분석 서비스라는 경계는 언어가 바뀌어도 같습니다. */
  function LANG() {
    var l = (global.LLANO_LANG_NOW || (global.LLANO_I18N && global.LLANO_I18N.lang) || 'ko');
    return (l === 'en' || l === 'ja' || l === 'zh') ? l : 'ko';
  }
  function SR_LANG() { var l = LANG(); return l === 'en' ? 'en-US' : l === 'ja' ? 'ja-JP' : l === 'zh' ? 'zh-CN' : 'ko-KR'; }
  const AT = {
    ko: {
      fabLabel: '라노 AI에게 묻기 — 경매·NPL·시세·주소를 글로 안내합니다',
      fabTitle: 'AI에게 묻기 (경매 · NPL · 시세)',
      fab: 'AI에게 묻기', panel: '라노 AI 안내', close: '닫기',
      title: '라노 AI 안내', sub: '경매 · NPL · 시세를 글로 브리핑합니다',
      micStart: '🎙️ 상담 시작', micConn: '⏳ 연결 중…', micOn: '🎙️ 상담 중', micNo: '🎙️ 음성 미지원',
      stop: '⏹️ 상담 중지', repeat: '🔊 다시 듣기',
      ph: '글로 물어보셔도 됩니다 (예: 대치동 시세)', phLabel: '질문 입력', send: '질문 보내기',
      intro1: '안녕하세요, <b>라노 AI</b>입니다. 옆에서 브리핑하듯 안내해 드릴게요.',
      intro2: '“오늘 추천 물건”, “강남구 대치동 분석해줘”, “말소기준권리가 뭐야”, “임장 체크포인트”처럼 적어 주시면 됩니다.',
      chip1: '오늘 추천 물건', chip2: '말소기준권리', chip3: '임장 체크포인트', chip4: '이용 요금',
      q1: '오늘 추천 물건', q2: '말소기준권리가 뭐야?', q3: '임장 체크포인트 알려줘', q4: '정회원은 얼마야?',
      hello: '안녕하세요, 라노 AI입니다. 궁금하신 주소나 매물을 아래에 적어 주세요. 오늘 추천 물건부터 브리핑해 드릴까요?',
      connNote: '🎧 실시간 음성으로 연결하고 있어요. 연결되면 제가 먼저 인사드립니다.',
      idle: '대기 중(꺼짐)', conn: '연결 중…', lis: '듣는 중… 말씀하세요', spk: 'AI가 답하는 중…', ended: '상담이 종료되었습니다'
    },
    en: {
      fabLabel: 'Ask LLANO AI — text guide for auctions, NPL and prices',
      fabTitle: 'Ask AI (auctions · NPL · prices)',
      fab: 'Ask AI', panel: 'LLANO AI guide', close: 'Close',
      title: 'LLANO AI guide', sub: 'Briefs you on auctions, NPL and prices',
      micStart: '🎙️ Start', micConn: '⏳ Connecting…', micOn: '🎙️ In session', micNo: '🎙️ Voice unavailable',
      stop: '⏹️ Stop', repeat: '🔊 Play again',
      ph: 'You can type (e.g. Daechi-dong prices)', phLabel: 'Type your question', send: 'Send question',
      intro1: 'Hello, this is the <b>LLANO AI voice assistant</b>. I will brief you as if I were beside you.',
      intro2: 'Try “today’s picks”, “analyse Daechi-dong, Gangnam-gu”, “what is the baseline registered right”, or “site-visit checkpoints”.',
      chip1: 'Today’s picks', chip2: 'Baseline right', chip3: 'Site-visit checks', chip4: 'Pricing',
      q1: 'Today’s recommended properties', q2: 'What is the baseline registered right?', q3: 'Tell me the site-visit checkpoints', q4: 'How much is membership?',
      hello: 'Hello, this is the LLANO AI voice assistant. Ask me about any address or property. Shall I start with today’s picks?',
      connNote: '🎧 Connecting the live voice session. Once connected I will greet you first.',
      idle: 'Standby (off)', conn: 'Connecting…', lis: 'Listening… please speak', spk: 'The AI is answering…', ended: 'Session ended'
    },
    ja: {
      fabLabel: 'LLANO AIに質問 — 競売・NPL・相場を文章で案内します',
      fabTitle: 'AIに質問（競売 · NPL · 相場）',
      fab: 'AIに質問', panel: 'LLANO AI案内', close: '閉じる',
      title: 'LLANO AI案内', sub: '競売・NPL・相場をそばで説明します',
      micStart: '🎙️ 相談を開始', micConn: '⏳ 接続中…', micOn: '🎙️ 相談中', micNo: '🎙️ 音声非対応',
      stop: '⏹️ 相談を停止', repeat: '🔊 もう一度聞く',
      ph: '文字でも聞けます（例：大峙洞の相場）', phLabel: '質問を入力', send: '質問を送信',
      intro1: 'こんにちは、<b>LLANO AI音声アシスタント</b>です。そばで報告するようにお伝えします。',
      intro2: '「本日のおすすめ物件」「江南区大峙洞を分析して」「抹消基準権利とは」「現地調査のチェックポイント」のように話しかけてください。',
      chip1: '本日のおすすめ', chip2: '抹消基準権利', chip3: '現地チェック', chip4: '利用料金',
      q1: '本日のおすすめ物件', q2: '抹消基準権利とは何ですか？', q3: '現地調査のチェックポイントを教えて', q4: '正会員はいくらですか？',
      hello: 'こんにちは、LLANO AI音声アシスタントです。気になる住所や物件を気軽にお話しください。本日のおすすめ物件からご案内しましょうか？',
      connNote: '🎧 リアルタイム音声に接続しています。つながると私からご挨拶します。',
      idle: '待機中（オフ）', conn: '接続中…', lis: '聞き取り中…お話しください', spk: 'AIが答えています…', ended: '相談が終了しました'
    },
    zh: {
      fabLabel: '向 LLANO AI 提问 — 用文字说明拍卖·NPL·行情',
      fabTitle: '向 AI 提问（拍卖 · NPL · 行情）',
      fab: '向 AI 提问', panel: 'LLANO AI 指南', close: '关闭',
      title: 'LLANO AI 指南', sub: '在旁为您解说拍卖·NPL·行情',
      micStart: '🎙️ 开始咨询', micConn: '⏳ 连接中…', micOn: '🎙️ 咨询中', micNo: '🎙️ 不支持语音',
      stop: '⏹️ 停止咨询', repeat: '🔊 再听一次',
      ph: '也可打字提问（例：大峙洞行情）', phLabel: '输入问题', send: '发送问题',
      intro1: '您好，我是 <b>LLANO AI 语音助手</b>。我会像在您身边汇报一样说明。',
      intro2: '可以说「今日推荐房源」「分析江南区大峙洞」「什么是注销基准权利」「看房检查要点」。',
      chip1: '今日推荐', chip2: '注销基准权利', chip3: '看房要点', chip4: '使用费用',
      q1: '今日推荐房源', q2: '什么是注销基准权利？', q3: '请告诉我看房检查要点', q4: '正式会员多少钱？',
      hello: '您好，我是 LLANO AI 语音助手。想了解哪个地址或房源，尽管告诉我。要我先从今日推荐讲起吗？',
      connNote: '🎧 正在连接实时语音，连接后我会先向您问好。',
      idle: '待机（关闭）', conn: '连接中…', lis: '正在聆听…请讲', spk: 'AI 正在回答…', ended: '咨询已结束'
    }
  };
  function A(k, vars) {
    var t = (AT[LANG()] && AT[LANG()][k]) || AT.ko[k] || '';
    if (vars) for (var v in vars) if (Object.prototype.hasOwnProperty.call(vars, v)) t = t.split('{' + v + '}').join(vars[v]);
    return t;
  }
  /* 2026-12-17 경량 텍스트 모드 ─────────────────────────────────────────
     · 일레븐랩스 성우(/ai/tts-el) 호출 0건 · OpenAI 실시간 음성 세션 없음
     · 접속/열기 자동 인사 음성·자동 재생 없음 · 호출어("자연아") 마이크 대기 없음
     · 남는 것: 오른쪽 아래 [AI에게 묻기] → 글 Q&A·주소 조회·물건 안내 */
  const TXT_ONLY = true;
  const synth = TXT_ONLY ? null : global.speechSynthesis;
  const SR = TXT_ONLY ? null : (global.SpeechRecognition || global.webkitSpeechRecognition);

  const st = {
    open: false,
    convo: false,        // 연속 대화 모드
    listening: false,
    speaking: false,
    pending: false,      // 주소 조회 등 비동기 대기
    spkTurn: 0,
    rec: null,
    lastHTML: '',
    lastList: [],
    focus: null,         // 지금 이야기 중인 물건
    lookupId: 0,
    voice: null,
    voiceName: '',
    listenTimer: null,
    started: false
  };

  /* ═══════════════ 일레븐랩스 성우 목소리 (2026-12-11) ═══════════════
     · AI가 말할 때 브라우저 기본 TTS·OpenAI 기계음 대신 llano-api `/ai/tts-el` 로
       문장을 보내 **미리(여성) · 올드트리(남성)** 성우 목소리로 재생합니다.
     · 음성 인식·조회 도구·컨텍스트는 그대로입니다.
     · 월 글자 예산(Starter 4만자) 보호: 같은 문장 서버 캐시, 실패 2번이면 이 세션은
       기존 음성(OpenAI 실시간 / 브라우저 TTS)으로 안전 폴백합니다.
     · 다른 화면(관제실·쇼핑몰)도 global.LLANO_TTS.say() 로 같은 목소리를 쓸 수 있습니다.
     ══════════════════════════════════════════════════════════════════ */
  const EL = (function () {
    const s = { on: true, gen: false, fails: 0, until: 0, buf: '', queue: [], pumping: false,
                actx: null, an: null, cur: null, buf8: null, onFail: null, gender: 'female' };
    function usable() { return !TXT_ONLY && !!s.on && Date.now() >= s.until; }
    function ctx() {
      if (s.actx) return s.actx;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try { s.actx = new AC(); } catch (e) { s.actx = null; }
      return s.actx;
    }
    try {
      document.addEventListener('pointerdown', () => {
        try { if (s.actx && s.actx.state === 'suspended') s.actx.resume(); } catch (e) {}
      }, { passive: true });
    } catch (e) {}
    function clean(t) {
      return String(t == null ? '' : t).replace(/<[^>]*>/g, ' ').replace(/[*#_`>|~^]/g, '')
        .replace(/\[[^\]]*\]/g, ' ').replace(/\(([^)]*)\)/g, ' ').replace(/[·•∙]/g, ', ')
        .replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
    }
    function split(text, final) {
      const out = []; let last = 0; const str = String(text || '');
      for (let i = 0; i < str.length; i++) {
        const c = str.charAt(i);
        if ('.!?。！？\n…'.indexOf(c) < 0) continue;
        if (c === '.' && /\d/.test(str.charAt(i + 1) || '')) continue;
        out.push(str.slice(last, i + 1)); last = i + 1;
      }
      s.buf = str.slice(last);
      if (final && s.buf.trim()) { out.push(s.buf); s.buf = ''; }
      return out;
    }
    function fetchSay(text, gender) {
      return fetch(apiBase() + '/ai/tts-el', {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 600), gender: gender || s.gender, speed: 1.05, lang: LANG() })
      }).then((res) => {
        if (!res.ok) {
          return res.json().catch(() => ({})).then((j) => {
            if (j && j.error === 'BUDGET_EXCEEDED') s.until = Date.now() + 30 * 60 * 1000;
            if (j && j.error === 'TTS_KEY_MISSING') s.on = false;
            return null;
          });
        }
        return res.arrayBuffer().then((ab) => {
          const c = ctx();
          if (!c || !c.decodeAudioData) return null;
          return c.decodeAudioData(ab).catch(() => null);
        });
      }).catch(() => null);
    }
    function play(buf) {
      return new Promise((resolve) => {
        const c = ctx();
        if (!c) { resolve(false); return; }
        try { if (c.state === 'suspended') c.resume(); } catch (e) {}
        try {
          if (!s.an) {
            s.an = c.createAnalyser(); s.an.fftSize = 512; s.an.smoothingTimeConstant = 0.6;
            s.an.connect(c.destination);
          }
          const src = c.createBufferSource();
          src.buffer = buf; src.connect(s.an);
          src.onended = () => { if (s.cur === src) s.cur = null; resolve(true); };
          s.cur = src; src.start(0);
        } catch (e) { resolve(false); }
      });
    }
    function sayOnce(text, gender) {
      const t = clean(text);
      if (!t || !usable()) return Promise.resolve(false);
      return fetchSay(t, gender).then((buf) => {
        if (buf) return play(buf);
        return fetchSay(t, gender).then((b2) => (b2 ? play(b2) : false));
      }).then((ok) => {
        if (ok) { s.fails = 0; return true; }
        s.fails += 1;
        if (s.fails >= 2) s.until = Date.now() + 10 * 60 * 1000;
        return false;
      });
    }
    function pump() {
      if (s.pumping || !s.queue.length) return;
      s.pumping = true;
      (function loop() {
        if (!s.queue.length) { s.pumping = false; return; }
        const item = s.queue.shift();
        sayOnce(item[0], item[1]).then((ok) => {
          if (!ok) {
            s.queue.length = 0; s.pumping = false;
            try { if (s.onFail) s.onFail(); } catch (e) {}
            return;
          }
          loop();
        });
      })();
    }
    function enqueue(list, gender) {
      list.map(clean).filter(Boolean).forEach((t) => s.queue.push([t, gender]));
      pump();
    }
    return {
      usable: usable,
      begin(gender) { s.gen = usable(); s.gender = gender || s.gender; s.buf = ''; s.queue.length = 0; },
      push(delta) {
        if (!s.gen) return;
        const d = String(delta || '');
        if (!d) return;
        s.buf += d;
        const cut = split(s.buf, false);
        if (cut.length) enqueue(cut, s.gender);
      },
      end() { if (!s.gen) return; enqueue(split(s.buf, true), s.gender); },
      finish() { s.buf = ''; },
      stop() {
        s.gen = false; s.buf = ''; s.queue.length = 0;
        try { if (s.cur) { const c = s.cur; s.cur = null; c.onended = null; c.stop(); } } catch (e) {}
      },
      owns() { return usable() && (!!s.gen || !!s.cur || s.queue.length > 0); },
      sayOnce,
      level() {
        if (!s.cur || !s.an) return 0;
        if (!s.buf8 || s.buf8.length !== s.an.fftSize) s.buf8 = new Uint8Array(s.an.fftSize);
        try { s.an.getByteTimeDomainData(s.buf8); } catch (e) { return 0; }
        let sum = 0; const n = s.buf8.length;
        for (let i = 0; i < n; i += 2) { const v = (s.buf8[i] - 128) / 128; sum += v * v; }
        const rms = Math.sqrt(sum / Math.max(1, n >> 1));
        return Math.pow(Math.max(0, Math.min(1, (rms - 0.006) / 0.075)), 0.85);
      },
      onFail(fn) { s.onFail = fn; },
      setGender(g) { if (g === 'male' || g === 'female') s.gender = g; }
    };
  })();
  global.LLANO_TTS = {
    usable: EL.usable, say: EL.sayOnce, stop: EL.stop, gender: EL.setGender, level: EL.level
  };

  /* ═══════════════ OpenAI Realtime 실시간 음성 (2026-12-09) ═══════════════
     · Worker(llano-api)에서 ek_ 임시 토큰만 받아 브라우저가 OpenAI 와 직접 붙습니다.
     · 1순위 WebRTC(가장 자연스럽고 지연이 짧음) → 망이 UDP 를 막으면 WebSocket(PCM) 로 자동 전환.
     · 말하면 서버 VAD 가 끊어 주고, 답이 끝나기 전에 말을 시작하면 바로 멈춥니다(전화처럼).
     · 마이크·연결이 모두 안 되는 브라우저에서는 기존 Web Speech 방식으로 내려갑니다.
     · OpenAI 키는 이 파일에도, 화면에도 없습니다. */
  const RT = {
    on: false, connecting: false, ready: false, mode: '', pc: null, dc: null, mic: null, audio: null,
    ws: null, wsMic: null, wsCtx: null, wsProc: null, outCtx: null, playAt: 0, playing: [],
    token: '', model: 'gpt-realtime-mini', voice: '', sessionId: '',
    asstEl: null, asstText: '', turns: 0, startedAt: 0, timer: null,
    limits: { maxSeconds: 180, maxTurns: 4, trial: true }, trialEnded: false, lastError: '',
    micOk: true, test: null, pendingEl: null
  };

  /* ---------- PCM 도구 ---------- */
  function rtB64(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  function rtBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  function rtDown(f32, inRate, outRate) {
    if (!inRate || inRate === outRate) return f32;
    const ratio = inRate / outRate;
    const len = Math.floor(f32.length / ratio);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i += 1) {
      const a = Math.floor(i * ratio);
      const b = Math.min(f32.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      for (let j = a; j < b; j += 1) sum += f32[j];
      out[i] = sum / Math.max(1, b - a);
    }
    return out;
  }
  function rtPcm(f32) {
    const out = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i += 1) {
      const s = Math.max(-1, Math.min(1, f32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return new Uint8Array(out.buffer);
  }

  /* ---------- WebSocket(PCM) 재생 ---------- */
  function rtPlay(b64) {
    try { if (EL.owns()) return; } catch (e) {}   /* 성우가 말하는 중에는 OpenAI PCM 을 재생하지 않음 */
    if (!RT.outCtx) return;
    try {
      const bytes = rtBytes(b64);
      const i16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
      const f = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i += 1) f[i] = i16[i] / 32768;
      const buf = RT.outCtx.createBuffer(1, f.length, 24000);
      buf.copyToChannel(f, 0);
      const node = RT.outCtx.createBufferSource();
      node.buffer = buf;
      node.connect(RT.outCtx.destination);
      const at = Math.max(RT.outCtx.currentTime + 0.02, RT.playAt || 0);
      node.start(at);
      RT.playAt = at + buf.duration;
      RT.playing.push(node);
      node.onended = () => {
        const i = RT.playing.indexOf(node);
        if (i >= 0) RT.playing.splice(i, 1);
      };
    } catch (e) {}
  }
  function rtStopPlay() {
    RT.playing.forEach((n) => { try { n.stop(); } catch (e) {} });
    RT.playing = [];
    RT.playAt = 0;
  }

  function rtSupported() {
    return !!(global.RTCPeerConnection || global.WebSocket);
  }
  function rtWebrtcOk() {
    return !!(global.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /* ICE 후보 수집이 끝난 뒤 SDP 를 넘겨야 연결이 됩니다(비-trickle). */
  function rtWaitIce(pc, ms) {
    return new Promise((resolve) => {
      let done = false;
      const fin = () => {
        if (done) return;
        done = true;
        try { pc.removeEventListener('icegatheringstatechange', chk); } catch (e) {}
        resolve();
      };
      const chk = () => { if (pc.iceGatheringState === 'complete') fin(); };
      try { pc.addEventListener('icegatheringstatechange', chk); } catch (e) {}
      setTimeout(fin, ms || 2200);
    });
  }

  function rtContext() {
    const out = [];
    out.push('페이지: ' + (PAGE === 'pro' ? 'RE:NPL Pro 분석기' : '라노 홈'));
    const all = allProps();
    const list = all.slice(0, 6);
    if (list.length) {
      out.push('화면 추천 물건 ' + all.length + '건 중 앞의 것:');
      list.forEach((p, i) => {
        const bits = [(i + 1) + ') ' + p.name];
        if (p.address) bits.push(p.address);
        if (p.caseNo) bits.push(p.caseNo);
        if (p.appraisal) bits.push('감정가 ' + won(p.appraisal));
        if (p.minBid) bits.push('최저가 ' + won(p.minBid) + (p.fails ? ' (' + p.fails + '회 유찰)' : ''));
        if (p.market) bits.push('시세 약 ' + won(p.market) + ' (시세 대비 ' + pct(p.discount) + ' 낮음)');
        if (p.cash) bits.push('실투자금 ' + won(p.cash));
        if (p.roi) bits.push('예상 수익률 ' + pct(p.roi));
        if (p.bidDate) bits.push('기일 ' + p.bidDate);
        if (p.rightsShort) bits.push('권리 ' + p.rightsShort);
        out.push(bits.join(' · '));
      });
    }
    if (!all.length) out.push('화면 추천 물건: 없음 (목록이 비어 있음 — 없는 물건을 지어내지 말 것)');
    if (st.focus) out.push('지금 이야기 중인 물건: ' + st.focus.name + ' / ' + (st.focus.address || ''));
    out.push('이용자: ' + (isAuthorized() ? '정회원 또는 관리자' : '일반 방문자'));
    return out.join('\n');
  }

  /* 일반 방문자 맛보기 한도 — 새로고침해도 하루 2회까지만 */
  function rtTrialLeft() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const o = JSON.parse(global.localStorage.getItem('llano_rt_trial') || '{}');
      const used = o.day === today ? (Number(o.used) || 0) : 0;
      return Math.max(0, 2 - used);
    } catch (e) { return 2; }
  }
  function rtTrialUse() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const o = JSON.parse(global.localStorage.getItem('llano_rt_trial') || '{}');
      const used = (o.day === today ? (Number(o.used) || 0) : 0) + 1;
      global.localStorage.setItem('llano_rt_trial', JSON.stringify({ day: today, used: used }));
    } catch (e) {}
  }

  function rtSend(obj) {
    try {
      if (RT.mode === 'ws' && RT.ws && RT.ws.readyState === 1) { RT.ws.send(JSON.stringify(obj)); return true; }
      if (RT.dc && RT.dc.readyState === 'open') { RT.dc.send(JSON.stringify(obj)); return true; }
    } catch (e) {}
    return false;
  }

  async function rtSession() {
    /* 🔒 2026-12-20 — 서버 유료 잠금: 라노 정회원 회원코드(LN-MEM-…)·관리자 토큰/PIN 을 함께 보냅니다.
       비결제·게스트 요청은 서버가 OpenAI 토큰을 만들기 전에 402 PAYWALL 로 막습니다. */
    var _hd = { 'Content-Type': 'application/json' };
    var _mc = '';
    try { _mc = String(global.localStorage ? (localStorage.getItem('llano_member_code') || '') : '').toUpperCase(); } catch (e) { _mc = ''; }
    try { if (global.LLANO_AUTH && global.LLANO_AUTH.adminHeaders) { var _ah = global.LLANO_AUTH.adminHeaders({}); Object.keys(_ah).forEach(function (k) { if (_ah[k]) _hd[k] = _ah[k]; }); } } catch (e) { }
    const res = await fetch(apiBase() + '/ai/realtime-session', {
      method: 'POST',
      headers: _hd,
      cache: 'no-store',
      body: JSON.stringify({
        site: 'llano',
        plan: isAuthorized() ? 'member' : 'guest',
        memberCode: _mc,
        contextText: rtContext(),
        lang: LANG(),
        greeting: A('hello')
      })
    });
    const j = await res.json().catch(() => ({}));
    if (!j.ok || !j.clientSecret || !j.clientSecret.value) throw new Error(j.error || 'session');
    RT.token = j.clientSecret.value;
    RT.model = j.model || RT.model;
    RT.voice = j.voice || '';
    RT.sessionId = j.sessionId || '';
    if (j.limits) RT.limits = j.limits;
    return j;
  }

  /* ---------- 1) WebRTC ---------- */
  async function rtWebrtc() {
    if (!rtWebrtcOk()) throw new Error('no-webrtc');
    RT.pc = new global.RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ]
    });
    RT.audio = document.createElement('audio');
    RT.audio.id = 'llvaRtAudio';
    RT.audio.autoplay = true;
    RT.audio.setAttribute('playsinline', '');
    RT.audio.style.display = 'none';
    document.body.appendChild(RT.audio);
    RT.pc.ontrack = (ev) => {
      try {
        RT.audio.srcObject = ev.streams[0];
        const p = RT.audio.play();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    };
    RT.pc.onconnectionstatechange = () => {
      const s = RT.pc && RT.pc.connectionState;
      if (s === 'failed' && RT.mode === 'webrtc' && RT.on) rtFail('음성 연결이 끊어졌어요. 마이크를 다시 눌러 주세요.');
    };
    try {
      RT.mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      RT.mic.getAudioTracks().forEach((t) => {
        try { t.contentHint = 'speech'; } catch (e) {}
        RT.pc.addTrack(t, RT.mic);
      });
    } catch (e) {
      RT.micOk = false;
      RT.lastError = 'mic:' + String((e && e.name) || e);
    }
    try {
      if (!RT.pc.getTransceivers().length) RT.pc.addTransceiver('audio', { direction: 'sendrecv' });
    } catch (e) {}
    RT.dc = RT.pc.createDataChannel('oai-events');
    RT.dc.addEventListener('message', (e) => {
      let ev = JSON.parse(e.data);
      rtEvent(ev);
    });
    RT.dc.addEventListener('open', () => { RT.mode = 'webrtc'; rtOpened(); });
    RT.dc.addEventListener('close', () => { if (RT.on && RT.mode === 'webrtc') rtFail('음성 세션이 닫혔어요. 마이크를 다시 눌러 주세요.'); });
    const offer = await RT.pc.createOffer();
    await RT.pc.setLocalDescription(offer);
    await rtWaitIce(RT.pc, 2200);
    const sdp = (RT.pc.localDescription && RT.pc.localDescription.sdp) || offer.sdp;
    if (!/a=candidate:/.test(sdp)) throw new Error('no-ice');
    let res = null;
    try {
      res = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST', body: sdp,
        headers: { Authorization: 'Bearer ' + RT.token, 'Content-Type': 'application/sdp' }
      });
    } catch (e) { res = null; }
    if (!res || !res.ok) {
      res = await fetch(apiBase() + '/ai/realtime-sdp', {
        method: 'POST', body: sdp,
        headers: { 'Content-Type': 'application/sdp', 'X-RT-Token': RT.token }
      });
    }
    if (!res || !res.ok) throw new Error('sdp-' + (res ? res.status : 'net'));
    await RT.pc.setRemoteDescription({ type: 'answer', sdp: await res.text() });
    await new Promise((resolve, reject) => {
      const t0 = Date.now();
      const tick = () => {
        if (RT.dc && RT.dc.readyState === 'open') return resolve();
        if (Date.now() - t0 > 3500) return reject(new Error('dc-timeout'));
        setTimeout(tick, 120);
      };
      tick();
    });
  }

  /* ---------- 2) WebSocket(PCM) ---------- */
  async function rtWs() {
    if (!global.WebSocket) throw new Error('no-ws');
    const url = 'wss://api.openai.com/v1/realtime?model=' + encodeURIComponent(RT.model);
    const ws = new global.WebSocket(url, ['realtime', 'openai-insecure-api-key.' + RT.token]);
    RT.ws = ws;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('ws-timeout')), 8000);
      ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('ws-error')); }, { once: true });
      ws.addEventListener('close', () => { clearTimeout(timer); reject(new Error('ws-close')); }, { once: true });
    });
    ws.addEventListener('message', (e) => {
      let ev = null;
      try { ev = JSON.parse(e.data); } catch (err) { return; }
      if (ev.type === 'response.output_audio.delta' || ev.type === 'response.audio.delta') rtPlay(ev.delta);
      rtEvent(ev);
    });
    ws.addEventListener('close', () => {
      if (RT.on && RT.mode === 'ws') rtFail('음성 연결이 끊어졌어요. 마이크를 다시 눌러 주세요.');
    });
    RT.mode = 'ws';
    try {
      RT.outCtx = new (global.AudioContext || global.webkitAudioContext)();
    } catch (e) { RT.outCtx = null; }
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      RT.wsMic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      RT.wsCtx = new AC();
      const src = RT.wsCtx.createMediaStreamSource(RT.wsMic);
      const proc = RT.wsCtx.createScriptProcessor(2048, 1, 1);
      const mute = RT.wsCtx.createGain();
      mute.gain.value = 0;
      src.connect(proc);
      proc.connect(mute);
      mute.connect(RT.wsCtx.destination);
      proc.onaudioprocess = (ev) => {
        if (!RT.on || RT.mode !== 'ws') return;
        try {
          const f = ev.inputBuffer.getChannelData(0);
          const down = rtDown(f, RT.wsCtx.sampleRate, 24000);
          ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: rtB64(rtPcm(down)) }));
        } catch (e) {}
      };
      RT.wsProc = proc;
      RT.micOk = true;
    } catch (e) {
      RT.micOk = false;
      RT.lastError = 'mic:' + String((e && e.name) || e);
    }
    rtOpened();
  }

  async function rtStart() {
    if (RT.on) return true;
    if (RT.connecting) return false;
    if (!rtSupported()) { RT.lastError = 'no-webrtc'; return false; }
    if (!isAuthorized() && rtTrialLeft() <= 0) {
      addAI('오늘 음성 맛보기를 모두 쓰셨어요. 이어서 상담하시려면 <b>정회원</b>(첫 달 19,000원)으로 열어 드릴게요. 화면의 정회원 메뉴에서 신청하실 수 있습니다.');
      setStatus('ended', '오늘 맛보기를 모두 쓰셨어요. 정회원으로 이어서 상담하실 수 있습니다.');
      return false;
    }
    RT.connecting = true;
    RT.trialEnded = false;
    RT.lastError = '';
    st.convo = true;
    setStatus('conn', '실시간 음성 연결을 준비하고 있어요…', '잠시만요');
    try {
      await rtSession();
      try { await rtWebrtc(); } catch (e) {
        RT.lastError = RT.lastError || String((e && e.message) || e);
        rtTeardown();
      }
      if (!RT.on) {
        try { await rtWs(); } catch (e1) {
          /* 한 번 더: 토큰을 새로 받아 재시도 (망이 잠깐 끊긴 경우) */
          RT.lastError = String((e1 && e1.message) || e1);
          rtTeardown();
          await new Promise((r) => setTimeout(r, 650));
          await rtSession();
          await rtWs();
        }
      }
      RT.on = true;
      return true;
    } catch (e) {
      RT.lastError = String((e && e.message) || e);
      rtTeardown();
      return false;
    } finally {
      RT.connecting = false;
    }
  }

  function rtOpened() {
    RT.on = true;
    RT.ready = true;
    if (!isAuthorized()) rtTrialUse();
    if (!RT.micOk) note('마이크가 막혀 있어요. <b>아래 입력창에 글로 물어보시면 같은 목소리로 답해 드립니다.</b>');
    else note('');
    setStatus('lis', '듣는 중… 말씀하세요', RT.voice ? '음성 ' + RT.voice : '');
    renderMicBtn();
    try { voiceMark(); } catch (e) {}
    rtGreet();
    clearTimeout(RT.timer);
    RT.startedAt = Date.now();
    if (RT.limits && RT.limits.maxSeconds) RT.timer = setTimeout(rtTrialEnd, RT.limits.maxSeconds * 1000);
  }

  function rtGreet() {
    rtSend({
      type: 'response.create',
      response: {
        output_modalities: ['audio'],
        instructions: LANG() === 'en'
          ? 'The call is connected. Say one short line only — “Hello, this is LLANO.” — and then ask in one line which address or property they are interested in. Do not give a long greeting or explanation, and do not repeat yourself. Speak English only.'
          : LANG() === 'ja'
            ? '通話がつながりました。「はい、LLANOです。」と短く一言だけ言ってから、気になる住所や物件があるかを一言で尋ねてください。長い挨拶や説明はしないでください。同じことを繰り返さないでください。日本語だけで話します。'
            : LANG() === 'zh'
              ? '通话已接通。只说一句短话「您好，这里是 LLANO。」，然后用一句话问对方想了解哪个地址或房源。不要长篇问候或说明，不要重复。只用中文。'
              : '통화가 연결되었습니다. “네, 라노입니다.” 하고 짧게 한 마디만 한 뒤, 궁금한 주소나 물건이 있는지 한 마디로 물어보세요. 인사·설명을 길게 하지 마세요. 같은 말을 반복하지 마세요.'
      }
    });
  }

  function rtNewBubble() {
    const body = $('#llvaBody');
    if (!body) return null;
    const row = document.createElement('div');
    row.className = 'llva-row ai';
    row.innerHTML = mascotAva() + '<div class="llva-b"></div>';
    body.appendChild(row);
    body.scrollTop = body.scrollHeight;
    return row.querySelector('.llva-b');
  }

  function rtPaint(done) {
    if (!RT.asstEl) return;
    RT.asstEl.innerHTML = esc(RT.asstText || '') + (done ? '' : '<span class="llva-caret">▍</span>');
    const body = $('#llvaBody');
    if (body) body.scrollTop = body.scrollHeight;
  }

  function rtEvent(ev) {
    const t = ev && ev.type;
    if (!t) return;
    if (RT.test && RT.test.logEvent) RT.test.logEvent(ev);
    if (t === 'error') {
      const err = ev.error || {};
      RT.lastError = String(err.message || err.code || '');
      return;
    }
    if (t === 'input_audio_buffer.speech_started') {
      if (RT.mode === 'webrtc' && st.speaking && RT.audio) { try { RT.audio.muted = true; } catch (e) {} }
      try { EL.stop(); } catch (e) {}   /* 끼어들면 성우 목소리도 바로 멈춤 */
      setStatus('lis');
      return;
    }
    if (t === 'input_audio_buffer.speech_stopped') {
      setStatus('spk', '생각하고 있어요…');
      return;
    }
    if (t === 'conversation.item.input_audio_transcription.completed') {
      const txt = String(ev.transcript || '').trim();
      /* 2026-12-12 — 실시간 음성에서도 “들어가·숨어”는 대답 없이 바로 들어갑니다 */
      if (txt && isHidePhrase(txt)) {
        try { rtSend({ type: 'response.cancel' }); } catch (e) {}
        hideByVoice();
        return;
      }
      if (txt && isWakePhrase(txt) && !stripWake(txt)) return;
      if (txt) addUser(txt);
      return;
    }
    if (t === 'response.created') {
      if (RT.pendingEl) {
        try { if (RT.pendingEl.parentNode) RT.pendingEl.parentNode.removeChild(RT.pendingEl); } catch (e) {}
        RT.pendingEl = null;
      }
      if (RT.mode === 'webrtc' && RT.audio) {
        /* 일레븐랩스 성우가 말할 때는 OpenAI 음성을 음소거 — 소리는 /ai/tts-el 에서만 */
        const elOn = EL.usable();
        try { RT.audio.muted = elOn; const p = RT.audio.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
        if (elOn && !rtEvent._elHooked) {
          rtEvent._elHooked = true;
          EL.onFail(() => { try { if (RT.audio) RT.audio.muted = false; } catch (e) {} });
        }
      }
      try { EL.begin('female'); } catch (e) {}
      RT.asstText = '';
      RT.asstEl = rtNewBubble();
      st.speaking = true;
      duck(true);
      setStatus('spk');
      return;
    }
    if (t === 'response.output_audio_transcript.delta' || t === 'response.audio_transcript.delta') {
      RT.asstText += String(ev.delta || '');
      try { EL.push(String(ev.delta || '')); } catch (e) {}
      rtPaint(false);
      return;
    }
    if (t === 'response.output_audio_transcript.done' || t === 'response.audio_transcript.done') {
      if (ev.transcript) RT.asstText = String(ev.transcript);
      try { EL.end(); } catch (e) {}
      rtPaint(true);
      if (RT.asstText) st.lastHTML = esc(RT.asstText);
      return;
    }
    if (t === 'response.done') {
      rtDone(ev);
    }
  }

  function rtDone(ev) {
    const r = (ev && ev.response) || {};
    try { EL.end(); EL.finish(); } catch (e) {}
    st.speaking = false;
    duck(false);
    if (RT.asstEl && !RT.asstText) {
      try {
        const row = RT.asstEl.closest ? RT.asstEl.closest('.llva-row') : null;
        if (row && row.parentNode) row.parentNode.removeChild(row);
      } catch (e) {}
    }
    if (RT.asstText) rtPaint(true);
    RT.asstEl = null;
    if ((r.status || '') === 'completed') RT.turns += 1;
    if (RT.limits && RT.limits.trial && RT.limits.maxTurns && RT.turns >= RT.limits.maxTurns) { rtTrialEnd(); return; }
    if (RT.on) setStatus('lis');
  }

  function rtTrialEnd() {
    if (RT.trialEnded) return;
    RT.trialEnded = true;
    addAI('맛보기는 여기까지예요. 이어서 물어보시려면 <b>정회원</b>으로 열어 드릴게요. '
      + '첫 달 19,000원이고, 매일 아침저녁 추천 물건과 회원 전용 권리분석이 함께 갑니다. '
      + '화면의 <b>정회원</b> 메뉴에서 바로 신청하실 수 있어요.');
    rtStop();
    st.convo = false;
    setStatus('ended', '맛보기가 끝났어요. 정회원으로 이어서 상담하실 수 있습니다.');
    sysLine('실시간 음성 맛보기 종료');
  }

  function rtAskText(q) {
    const t = String(q || '').trim();
    if (!t) return false;
    const okItem = rtSend({
      type: 'conversation.item.create',
      item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: t }] }
    });
    return okItem && rtSend({ type: 'response.create', response: { output_modalities: ['audio'] } });
  }

  function rtBarge() {
    rtSend({ type: 'response.cancel' });
    if (RT.mode === 'webrtc' && RT.audio) { try { RT.audio.muted = true; } catch (e) {} }
    if (RT.mode === 'ws') rtStopPlay();
    st.speaking = false;
    duck(false);
    setStatus('lis');
  }

  function rtStop() {
    clearTimeout(RT.timer);
    RT.timer = null;
    try { EL.stop(); } catch (e) {}
    try { if (RT.on) rtSend({ type: 'response.cancel' }); } catch (e) {}
    rtTeardown();
    RT.on = false;
    RT.ready = false;
    st.speaking = false;
    duck(false);
  }

  function rtTeardown() {
    try { if (RT.dc) RT.dc.close(); } catch (e) {}
    try { if (RT.pc) RT.pc.close(); } catch (e) {}
    try { if (RT.mic) RT.mic.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { if (RT.audio) { RT.audio.pause(); RT.audio.srcObject = null; if (RT.audio.parentNode) RT.audio.parentNode.removeChild(RT.audio); } } catch (e) {}
    try { if (RT.ws) RT.ws.close(); } catch (e) {}
    try { if (RT.wsProc) { RT.wsProc.onaudioprocess = null; RT.wsProc.disconnect(); } } catch (e) {}
    try { if (RT.wsMic) RT.wsMic.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { if (RT.wsCtx) RT.wsCtx.close(); } catch (e) {}
    try { if (RT.outCtx) RT.outCtx.close(); } catch (e) {}
    rtStopPlay();
    RT.dc = null; RT.pc = null; RT.mic = null; RT.audio = null;
    RT.ws = null; RT.wsMic = null; RT.wsCtx = null; RT.wsProc = null; RT.outCtx = null;
    RT.mode = '';
    RT.ready = false;
  }

  function rtFail(msg) {
    const why = RT.lastError || '';
    rtStop();
    st.convo = false;
    setStatus('ended', msg || '음성 연결에 실패했어요. 글로 물어보셔도 됩니다.');
    if (why) sysLine('음성 연결 오류: ' + why);
    renderMicBtn();
  }

  function rtFallbackNote() {
    if (RT.lastError === 'no-webrtc' || RT.lastError === 'no-ws') {
      note('이 브라우저는 실시간 음성을 지원하지 않아 <b>기존 음성 인식</b>으로 대화합니다.');
    } else if (String(RT.lastError).indexOf('mic:') === 0) {
      note('마이크 권한이 막혀 있어요. 주소창 옆 자물쇠에서 마이크를 허용하시면 전화처럼 대화할 수 있습니다.');
    } else {
      note('실시간 음성 연결이 지연돼 <b>기존 방식</b>으로 대화합니다. (오류: ' + esc(rtCut(RT.lastError, 60)) + ')');
    }
  }

  function rtCut(s, n) { const x = String(s || ''); return x.length > n ? x.slice(0, n) + '…' : x; }

  /* 연결 자체를 검증하는 자가진단 — WebRTC 후보·WebSocket 왕복을 모두 기록합니다. */
  function rtSelftest(question) {
    const t = { started: Date.now(), events: {}, audioBytes: 0, transcript: '', errors: [], done: false, logEvent: function (ev) {
      t.events[ev.type] = (t.events[ev.type] || 0) + 1;
      if (ev.type === 'response.output_audio.delta' || ev.type === 'response.audio.delta') t.audioBytes += (ev.delta || '').length;
      if (ev.type === 'response.output_audio_transcript.delta' || ev.type === 'response.audio_transcript.delta') t.transcript += (ev.delta || '');
      if (ev.type === 'response.done') { t.done = true; t.status = (ev.response || {}).status; }
      if (ev.type === 'error') t.errors.push(JSON.stringify(ev.error || {}).slice(0, 200));
      if (ev.type === 'session.created' || ev.type === 'session.updated') t.sessionInstr = (ev.session && ev.session.instructions || '').length;
    } };
    global.__LLANO_RT_TEST = t;
    (async () => {
      try {
        const res = await fetch(apiBase() + '/ai/realtime-session', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
          body: JSON.stringify({ site: 'llano', plan: 'guest', contextText: '자가진단' })
        });
        const j = await res.json();
        t.session = { ok: !!j.ok, model: j.model, voice: j.voice, err: j.error, valueLen: j.clientSecret ? j.clientSecret.value.length : 0 };
        if (!j.ok) { t.done = true; return; }
        const ws = new global.WebSocket('wss://api.openai.com/v1/realtime?model=' + encodeURIComponent(j.model),
          ['realtime', 'openai-insecure-api-key.' + j.clientSecret.value]);
        t.ws = 'connecting';
        ws.addEventListener('open', () => {
          t.ws = 'open';
          try {
            ws.send(JSON.stringify({
              type: 'conversation.item.create',
              item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: question || '한 문장으로 자기소개 해 주세요.' }] }
            }));
            ws.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }));
          } catch (e) { t.errors.push('send:' + e.message); }
        });
        ws.addEventListener('message', (e) => {
          let ev; try { ev = JSON.parse(e.data); } catch (err) { return; }
          t.logEvent(ev);
        });
        ws.addEventListener('error', () => { t.ws = 'error'; });
        setTimeout(() => { t.done = true; try { ws.close(); } catch (e) {} }, 25000);
      } catch (e) {
        t.errors.push(String((e && e.message) || e));
        t.done = true;
      }
    })();
    return 'started';
  }

  /* ---------------------------------------------------------------- 유틸 */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ═══ 2026-12-21 — 라노 공식 마스코트 (AI 안내 아바타) ═══════════════
     · 눈 깜빡임 = 투명 애니메이션 WebP (6초 루프) · 숨쉬기 = CSS · 클릭/터치 = 통통 바운스 */
  const MASCOT_WEBP = './assets/mascot/llano_mascot.webp';
  const MASCOT_PNG = './assets/mascot/llano_mascot.png';
  function mascotAva() {
    return '<span class="llva-av llm" role="img" aria-label="라노 공식 마스코트" title="라노 공식 마스코트">' +
      '<span class="llm-breathe"><img class="llm-img" src="' + MASCOT_WEBP + '" alt="" draggable="false" decoding="async" ' +
      'onerror="this.onerror=null;this.src=&quot;' + MASCOT_PNG + '&quot;"></span></span>';
  }
  try {
    document.addEventListener('click', function (ev) {
      var t = ev.target, m = t && t.closest ? t.closest('.llm') : null;
      if (!m) return;
      m.classList.remove('llm-hop'); void m.offsetWidth; m.classList.add('llm-hop');
    }, { passive: true });
    document.addEventListener('animationend', function (ev) {
      if (ev && ev.animationName === 'llmHop' && ev.target && ev.target.classList) ev.target.classList.remove('llm-hop');
    });
  } catch (e) {}

  function won(v) {
    const n = Math.round(Number(v) || 0);
    if (!n) return '0원';
    const eok = Math.floor(n / 100000000);
    const man = Math.round((n % 100000000) / 10000);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만 원';
    if (eok) return eok + '억 원';
    return man.toLocaleString('ko-KR') + '만 원';
  }
  function pct(v) {
    const n = Number(v) || 0;
    return (Math.round(n * 10) / 10).toLocaleString('ko-KR') + '퍼센트';
  }
  function wonB(v) { return '<b>' + won(v) + '</b>'; }

  /* ---------------------------------------------------------- 음성 정리 */
  function toSpeech(s) {
    return String(s || '')
      .replace(/<br\s*\/?>/gi, '. ')
      .replace(/<\/(li|p|div|h\d)>/gi, '. ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/[→➡⟶]/g, '에서 ')
      .replace(/[·•∙]/g, ', ')
      .replace(/%/g, ' 퍼센트')
      .replace(/㎡/g, '제곱미터')
      .replace(/㎥/g, '세제곱미터')
      .replace(/[~～]/g, '에서 ')
      .replace(/[“”"'`‘’]/g, '')
      .replace(/[#*_>|^]/g, ' ')
      .replace(/[\[\]{}<>]/g, ' ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{27BF}\u{2B00}-\u{2BFF}]/gu, ' ')
      .replace(/\((?:[^)]{0,24})\)/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.!?])/g, '$1')
      .replace(/^[\s.,]+|[\s,]+$/g, '')
      .trim();
  }

  function chunkText(text) {
    const parts = String(text).replace(/([.?!])\s+/g, '$1|').split('|').map((x) => x.trim()).filter(Boolean);
    const out = [];
    let cur = '';
    parts.forEach((p) => {
      if (cur && (cur.length + p.length) > 150) { out.push(cur); cur = ''; }
      cur += (cur ? ' ' : '') + p;
    });
    if (cur) out.push(cur);
    return out.length ? out : [String(text)];
  }

  /* ------------------------------------------------------- 한국어 음성 선택 */
  const PREF = [
    { re: /google\s*한국어|google\s*korean/i, s: 40 },
    { re: /(sunhi|선희|heami|희미|yuna|유나|sora|소라)/i, s: 34 },
    { re: /(natural|premium|enhanced|neural)/i, s: 22 },
    { re: /(female|woman|여성)/i, s: 12 },
    { re: /(hyeryun|jimin|seoyeon|kyuri|nara|jihye|sujin|eunji)/i, s: 10 }
  ];
  function pickVoice() {
    if (!synth) return null;
    let list = [];
    try { list = synth.getVoices() || []; } catch (e) { return null; }
    const ko = list.filter((v) => /^ko([-_]|$)/i.test(String(v.lang || '')));
    if (!ko.length) return null;
    let best = null, bestScore = -1;
    ko.forEach((v) => {
      let s = 0;
      const nm = String(v.name || '');
      PREF.forEach((p) => { if (p.re.test(nm)) s += p.s; });
      if (v.localService) s += 12;
      if (/male|남성|인준|injoon/i.test(nm)) s -= 16;
      if (/^ko-KR$/i.test(String(v.lang || ''))) s += 6;
      if (s > bestScore) { bestScore = s; best = v; }
    });
    return best || ko[0];
  }
  function refreshVoice() {
    const v = pickVoice();
    if (v) { st.voice = v; st.voiceName = v.name || ''; }
    return v;
  }
  if (synth) {
    refreshVoice();
    try { synth.addEventListener('voiceschanged', refreshVoice); } catch (e) { try { synth.onvoiceschanged = refreshVoice; } catch (x) {} }
  }

  /* --------------------------------------------------------------- 재생 */
  function duck(on) {
    try { if (global.REP && global.REP.MusicUI && global.REP.MusicUI.duck) global.REP.MusicUI.duck(on); } catch (e) {}
  }

  function stopSpeaking() {
    st.spkTurn += 1;
    st.speaking = false;
    try { EL.stop(); } catch (e) {}
    if (synth) { try { synth.cancel(); } catch (e) {} }
    duck(false);
    if (!st.convo) setStatus('idle'); else setStatus('idle', '잠시 멈춤 — 아래 [🎙️ 상담 시작]을 누르면 이어집니다');
    renderMicBtn();
  }

  function speak(html, opts) {
    const o = opts || {};
    const myTurn = ++st.spkTurn;
    const text = toSpeech(html);
    if (!text) { if (o.onDone) o.onDone(); return; }
    if (!synth && !EL.usable()) { if (o.onDone) o.onDone(); return; }

    refreshVoice();
    if (synth) { try { synth.cancel(); } catch (e) {} }
    const list = chunkText(text);
    let i = 0;
    st.speaking = true;
    duck(true);
    setStatus('spk');
    renderMicBtn();

    function finish() {
      if (st.spkTurn !== myTurn) return;
      st.speaking = false;
      duck(false);
      renderMicBtn();
      if (o.onDone) { o.onDone(); return; }
      turnDone();
    }
    function next() {
      if (st.spkTurn !== myTurn) return;
      if (i >= list.length) { finish(); return; }
      const piece = list[i++];
      const after = () => setTimeout(next, 110);
      /* ① 일레븐랩스 성우(미리) 목소리로 먼저 읽어 봅니다 */
      if (EL.usable()) {
        EL.sayOnce(piece).then((ok) => { if (st.spkTurn !== myTurn) return; if (ok) after(); else synthOne(piece, after); });
        return;
      }
      /* ② 성우가 막혔을 때만 브라우저 TTS */
      synthOne(piece, after);
    }
    function synthOne(piece, after) {
      if (!synth) { after(); return; }
      let u;
      try { u = new global.SpeechSynthesisUtterance(piece); } catch (e) { finish(); return; }
      u.lang = SR_LANG();
      if (st.voice) u.voice = st.voice;
      u.rate = 0.95;
      u.pitch = 1.03;
      u.volume = 1;
      let done = false;
      let wd = null;
      function fin() {
        if (done) return;
        done = true;
        if (wd) clearTimeout(wd);
        after();
      }
      wd = setTimeout(fin, Math.max(2600, piece.length * 92));
      u.onend = fin;
      u.onerror = fin;
      try { synth.speak(u); } catch (e) { fin(); }
    }
    next();
  }

  function repeat() {
    if (!st.lastHTML) { say('아직 말씀드린 내용이 없어요. 주소나 물건을 말씀해 주세요.', { listen: true }); return; }
    speak(st.lastHTML, { onDone: turnDone });
  }

  /* ------------------------------------------------------------- 상태 표시 */
  /* 상태 배지 — 아이콘 + 큰 글씨로 '켜짐/꺼짐'을 분명히 */
  function stLabel() {
    return {
      idle: ['⏹️', A('idle')],
      conn: ['⏳', A('conn')],
      lis: ['🎧', A('lis')],
      spk: ['🗣️', A('spk')],
      ended: ['⏹️', A('ended')]
    };
  }
  /* 상태 한 줄도 고른 언어로 (setStatus 로 넘어오는 한국어 문장을 그때그때 바꿉니다) */
  const ST = {
    en: {
      '실시간 음성 연결을 준비하고 있어요…': 'Getting the live voice session ready…',
      '잠시만요': 'One moment',
      '생각하고 있어요…': 'Thinking…',
      '주소를 조회하고 있어요…': 'Looking up the address…',
      '건축물대장과 실거래를 확인하고 있어요…': 'Checking the building register and actual sales…',
      '듣는 중… 말씀하세요': 'Listening… please speak',
      '네, 말씀하세요': 'Yes, go ahead',
      '말씀하시면 바로 듣겠습니다.': 'I will listen as soon as you speak.',
      '마이크를 열지 못했어요. 글로 입력해 주세요.': 'I could not open the microphone. Please type instead.',
      '이 브라우저는 음성 인식을 지원하지 않아요. 아래에 글로 입력해 주세요.': 'This browser does not support speech recognition. Please type below.',
      '음성 연결에 실패했어요. 글로 물어보셔도 됩니다.': 'The voice connection failed. You can ask by typing.',
      '대화가 잠시 멈춰 있어요. 마이크를 누르면 다시 이어집니다.': 'The conversation is paused. Press the microphone to continue.',
      '잠시 멈춤 — 아래 [🎙️ 상담 시작]을 누르면 이어집니다': 'Paused — press [🎙️ Start] below to continue',
      '오늘 맛보기를 모두 쓰셨어요. 정회원으로 이어서 상담하실 수 있습니다.': 'You have used today’s preview. Membership continues the session.',
      '맛보기가 끝났어요. 정회원으로 이어서 상담하실 수 있습니다.': 'The preview has ended. Membership continues the session.',
      '마이크가 막혀 있어요. 아래 입력창에 글로 물어보시면 같은 목소리로 답해 드립니다.': 'The microphone is blocked here. Type in the box below and I will answer in the same voice.'
    },
    ja: {
      '실시간 음성 연결을 준비하고 있어요…': 'リアルタイム音声を準備しています…',
      '잠시만요': '少々お待ちください',
      '생각하고 있어요…': '考えています…',
      '주소를 조회하고 있어요…': '住所を照会しています…',
      '건축물대장과 실거래를 확인하고 있어요…': '建築物台帳と実取引を確認しています…',
      '듣는 중… 말씀하세요': '聞き取り中…お話しください',
      '네, 말씀하세요': 'はい、どうぞ',
      '말씀하시면 바로 듣겠습니다.': 'お話しください、すぐに伺います。',
      '마이크를 열지 못했어요. 글로 입력해 주세요.': 'マイクを開けませんでした。文字で入力してください。',
      '이 브라우저는 음성 인식을 지원하지 않아요. 아래에 글로 입력해 주세요.': 'このブラウザは音声認識に対応していません。下に文字で入力してください。',
      '음성 연결에 실패했어요. 글로 물어보셔도 됩니다.': '音声接続に失敗しました。文字でも聞けます。',
      '대화가 잠시 멈춰 있어요. 마이크를 누르면 다시 이어집니다.': '会話が一時停止しています。マイクを押すと再開します。',
      '잠시 멈춤 — 아래 [🎙️ 상담 시작]을 누르면 이어집니다': '一時停止 — 下の［🎙️ 相談を開始］で再開します',
      '오늘 맛보기를 모두 쓰셨어요. 정회원으로 이어서 상담하실 수 있습니다.': '本日のお試しをご利用済みです。正会員で続けられます。',
      '맛보기가 끝났어요. 정회원으로 이어서 상담하실 수 있습니다.': 'お試しが終了しました。正会員で続けられます。',
      '마이크가 막혀 있어요. 아래 입력창에 글로 물어보시면 같은 목소리로 답해 드립니다.': 'マイクが使えません。下の入力欄に文字で書いていただければ、同じ声でお答えします。'
    },
    zh: {
      '실시간 음성 연결을 준비하고 있어요…': '正在准备实时语音…',
      '잠시만요': '请稍候',
      '생각하고 있어요…': '正在思考…',
      '주소를 조회하고 있어요…': '正在查询地址…',
      '건축물대장과 실거래를 확인하고 있어요…': '正在核对建筑台账与实际成交…',
      '듣는 중… 말씀하세요': '正在聆听…请讲',
      '네, 말씀하세요': '请讲',
      '말씀하시면 바로 듣겠습니다.': '您一开口我就听。',
      '마이크를 열지 못했어요. 글로 입력해 주세요.': '无法打开麦克风，请改用文字输入。',
      '이 브라우저는 음성 인식을 지원하지 않아요. 아래에 글로 입력해 주세요.': '此浏览器不支持语音识别，请在下方用文字输入。',
      '음성 연결에 실패했어요. 글로 물어보셔도 됩니다.': '语音连接失败，也可以打字提问。',
      '대화가 잠시 멈춰 있어요. 마이크를 누르면 다시 이어집니다.': '对话已暂停，按麦克风即可继续。',
      '잠시 멈춤 — 아래 [🎙️ 상담 시작]을 누르면 이어집니다': '已暂停 — 按下方［🎙️ 开始咨询］继续',
      '오늘 맛보기를 모두 쓰셨어요. 정회원으로 이어서 상담하실 수 있습니다.': '今日试看已用完，可用正式会员继续。',
      '맛보기가 끝났어요. 정회원으로 이어서 상담하실 수 있습니다.': '试看已结束，可用正式会员继续。',
      '마이크가 막혀 있어요. 아래 입력창에 글로 물어보시면 같은 목소리로 답해 드립니다.': '麦克风被阻止。您在下方输入框打字，我会用同样的声音回答。'
    }
  };
  function trS(msg) {
    var l = LANG();
    if (l === 'ko' || !msg) return msg;
    var m = ST[l] && ST[l][msg];
    return m || msg;
  }

  function setStatus(kind, msg, tail) {
    msg = trS(msg);
    const el = $('#llvaStatus');
    if (!el) return;
    const labs = stLabel();
    const k = labs[kind] ? kind : 'idle';
    const lab = labs[k];
    el.className = 'llva-st ' + k;
    el.innerHTML = '<span class="llva-ic">' + lab[0] + '</span>'
      + '<span class="llva-mid">' + esc(msg || lab[1]) + '</span>'
      + (tail ? '<em>' + esc(trS(tail)) + '</em>' : '');
    renderMicBtn();
  }

  function renderMicBtn() {
    const start = $('#llvaMic');
    const stop = $('#llvaEnd');
    const active = RT.on || RT.connecting || st.listening || st.speaking;
    if (start) {
      start.disabled = !!active;
      start.className = 'llva-cbtn pri';
      start.textContent = RT.connecting ? A('micConn')
        : RT.on ? A('micOn')
        : (rtSupported() || SR) ? A('micStart')
        : A('micNo');
    }
    if (stop) {
      stop.disabled = !active;
      stop.className = 'llva-cbtn stop';
      stop.textContent = A('stop');
    }
  }

  /* --------------------------------------------------------------- 말풍선 */
  function bubble(html, mine) {
    const body = $('#llvaBody');
    if (!body) return;
    const row = document.createElement('div');
    row.className = 'llva-row ' + (mine ? 'me' : 'ai');
    row.innerHTML = (mine ? '' : mascotAva())
      + '<div class="llva-b">' + html + '</div>';
    body.appendChild(row);
    body.scrollTop = body.scrollHeight;
  }
  function sysLine(text) {
    const body = $('#llvaBody');
    if (!body) return;
    const d = document.createElement('div');
    d.className = 'llva-sys';
    d.textContent = text;
    body.appendChild(d);
    body.scrollTop = body.scrollHeight;
  }
  function addUser(text) { bubble(esc(text), true); }
  function addAI(html) {
    st.lastHTML = html;
    bubble(html, false);
  }
  function say(html, opts) {
    const o = opts || {};
    addAI(html);
    speak(html, { onDone: o.listen === false ? null : turnDone });
  }

  /* ------------------------------------------------------------ 데이터 접근 */
  function homeProps() {
    const R = global.RE24;
    if (!R || !R.PROPERTIES) return [];
    const keys = Object.keys(R.PROPERTIES).filter((k) => !R.PROPERTIES[k].hidden);
    return keys.map((k) => {
      const p = R.PROPERTIES[k];
      let c = { discount: 0, roi: 0, cash: 0 };
      try { c = R.calcFor(p) || c; } catch (e) {}
      return {
        key: k,
        name: p.name || p.shortName || '이름 없는 물건',
        short: p.shortName || p.name || '',
        region: regionOf(p.addrJibun || ''),
        address: p.addrJibun || p.addrRoad || '',
        road: p.addrRoad || '',
        caseNo: p.caseNo || '',
        court: p.court || '',
        bidDate: p.bidDate || '',
        kind: p.kind || (p.agency === 'onbid' ? '공매' : '경매'),
        size: [p.kind, p.area, p.built, p.floor].filter(Boolean).join(' · '),
        appraisal: p.appraisal || 0,
        minBid: p.minBid || 0 /* 최저가 */,
        market: p.market || 0,
        marketNote: p.marketRange || '',
        fails: p.fails || 0,
        discount: c.discount || 0,
        roi: c.roi || 0,
        cash: c.cash || 0,
        profit: c.profit || 0,
        rights: p.rights || '',
        rightsShort: p.rightsShort || '',
        tenant: p.tenantNote || '',
        special: p.special || [],
        point: p.point || '',
        why: p.why || '',
        order: (p.detail && p.detail.pick) || p.pick || 99,
        fresh: !!p.fresh
      };
    }).sort((a, b) => (b.fresh - a.fresh) || (a.order - b.order));
  }

  function proProps() {
    const S = global.__RE_STATE__;
    if (!S || !S.properties || !S.properties.length) return [];
    const RE = global.RE_APP && global.RE_APP.RE;
    const asm = (S.settings && S.settings.customize && S.settings.customize.assumptions) || {};
    return S.properties.filter((p) => !p.hidden).map((p) => {
      let plan = { invest: p.askPrice || 0, roi: p.discount || 0 };
      try { if (RE && RE.investmentPlan) plan = RE.investmentPlan(p, asm) || plan; } catch (e) {}
      const ap = p.auctionParams || {};
      const price = Number(p.askPrice) || 0;
      const market = Number(p.marketPrice) || 0;
      let disc = Number(p.discount);
      if (!isFinite(disc) || disc === 0) disc = market ? (1 - price / market) * 100 : 0;
      else if (Math.abs(disc) <= 1) disc = disc * 100;
      let roi = Number(plan.roi) || 0;
      if (Math.abs(roi) <= 2) roi = roi * 100;
      return {
        key: p.id,
        name: p.name || '이름 없는 물건',
        short: p.name || '',
        region: p.region || regionOf(p.address || ''),
        address: p.address || '',
        road: '',
        caseNo: p.caseNo || '',
        court: p.court || '',
        bidDate: p.bidDate || '',
        kind: p.type === 'npl' ? 'NPL' : p.type === 'urgent' ? '급매' : '경매',
        size: p.size || '',
        appraisal: ap.appraisal || 0,
        minBid: p.askPrice || 0,
        market: p.marketPrice || 0,
        marketNote: '',
        fails: ap.failCount || 0,
        discount: disc,
        roi: roi,
        cash: Number(plan.invest) || 0,
        profit: Number(plan.profit) || ((Number(p.marketPrice) || 0) - (Number(plan.invest) || 0)),
        rights: p.note || '',
        rightsShort: (p.tags || []).join(' · '),
        tenant: p.tenant || '',
        special: (p.detail && p.detail.special) || p.special || [],
        point: p.summary || '',
        why: p.note || '',
        signal: p.signal || '',
        order: (p.detail && p.detail.pick) || 99,
        fresh: false
      };
    }).sort((a, b) => a.order - b.order);
  }

  function allProps() { return PAGE === 'pro' ? proProps() : homeProps(); }

  function regionOf(addr) {
    const map = { '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종', '경기도': '경기', '강원특별자치도': '강원', '충청북도': '충북', '충청남도': '충남', '전북특별자치도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주' };
    const t = String(addr || '').split(/\s+/);
    const sido = map[t[0]] || t[0] || '';
    const gu = (t[1] || '');
    return (sido + ' ' + gu).trim();
  }

  /* ------------------------------------------------------- 물건 문장 만들기 */
  function headline(p) {
    const bits = [];
    if (p.address) bits.push(p.address);
    if (p.caseNo) bits.push(p.caseNo);
    if (p.bidDate) bits.push(p.bidDate + ' 기일');
    return bits.join(', ');
  }

  function propSummary(p, lead) {
    const out = [];
    out.push((lead || '네') + ', ' + esc(p.name) + ' 물건이네요.');
    if (p.address) out.push('주소는 ' + esc(p.address) + '입니다.');
    if (p.appraisal && p.minBid) {
      out.push('감정가 ' + wonB(p.appraisal) + '에서 ' + (p.fails ? p.fails + '회 유찰돼 ' : '') + '최저가가 ' + wonB(p.minBid) + '까지 내려왔어요.');
    } else if (p.minBid) {
      out.push('제안가가 ' + wonB(p.minBid) + '입니다.');
    }
    if (p.market) out.push('시세를 약 ' + wonB(p.market) + ' 수준으로 보고 있어서 시세 대비 ' + esc(pct(p.discount)) + ' 낮습니다.');
    out.push('실투자금은 약 ' + wonB(p.cash) + ', 예상 수익률은 ' + esc(pct(p.roi)) + '입니다.');
    if (p.rightsShort) out.push('권리는 ' + esc(p.rightsShort) + ' 쪽이고요.');
    out.push('권리, 시세, 수익률, 입찰가 중에서 더 들으실 부분을 말씀해 주세요.');
    return out.join(' ');
  }

  function firstSentences(text, n) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    const parts = t.replace(/([.?!])\s+/g, '$1|').split('|').map((x) => x.trim()).filter(Boolean);
    return endDot(parts.slice(0, n || 2).join(' '));
  }

  function endDot(s) {
    const t = String(s || '').trim();
    if (!t) return '';
    return /[.?!。]$/.test(t) ? t : t + '.';
  }

  /* ------------------------------------------------------------- 의도 판별 */
  const GENERIC = /^(분석|분석해|분석해줘|분석해주세요|시세|시세는|얼마|얼마야|얼마예요|알려|알려줘|알려주세요|물건|경매|추천|해줘|해주세요|어때|어떄|궁금|그거|이거|저거|그|이|저|좀|뭐야|뭐지|뭐예요|대해|관해|정보|주소|동네|지역|좋아|좋은|어떤|있어|있나요|보여줘|보여주세요|말해|말해줘|설명|설명해|정리|정리해|대해서)$/;

  function findProps(text) {
    const clean = ' ' + String(text).replace(/[^가-힣a-zA-Z0-9\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const tokens = clean.split(' ').filter((w) => w.length >= 2 && !GENERIC.test(w));
    if (!tokens.length) return [];
    /* 다른 동네를 말했는데 걸리는 일(오매칭)을 막습니다.
       질문에 동·읍·면·리 이름이 있으면 그 이름이 주소에 있는 물건만 후보로 봅니다. */
    const qDong = tokens.filter((w) => /[동읍면리]$/.test(w) && w.length >= 3);
    const hits = [];
    allProps().forEach((p) => {
      const hay = (p.name + ' ' + p.short + ' ' + p.address + ' ' + p.region + ' ' + p.caseNo).replace(/\s+/g, ' ');
      if (qDong.length && !qDong.some((w) => hay.indexOf(w) >= 0)) return;
      let sc = 0, cnt = 0, specific = false;
      tokens.forEach((w) => {
        if (hay.indexOf(w) < 0) return;
        sc += Math.min(w.length, 7);
        cnt += 1;
        /* 시·군·구 이름만 걸린 경우는 '그 지역'을 물은 것으로 보고 단일 물건으로 단정하지 않습니다. */
        if (!(/(시|군|구)$/.test(w) && w.length <= 4)) specific = true;
      });
      if (sc >= 4 && cnt >= 1 && specific) hits.push({ p, sc });
    });
    return hits.sort((a, b) => b.sc - a.sc).map((h) => h.p);
  }

  function regionTokens(t) {
    const out = [];
    const re = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)|[가-힣]{2,}(?:시|군|구)/g;
    let m;
    while ((m = re.exec(String(t))) !== null) {
      if (out.indexOf(m[0]) < 0) out.push(m[0]);
    }
    return out.filter((v) => v.length >= 2);
  }

  const STOP_RE = /^(그만|그만해|그만해요|종료|종료해|종료해줘|멈춰|멈춰요|멈춰줘|정지|꺼|꺼줘|끝|끝내|끝내줘|대화종료|종료할게|그만할게)$/;
  const HELLO_RE = /(안녕|반가|처음 뵙|누구|정체|뭐 하는|무엇을 하|어떻게 사용|사용법|도와줘|도와주|도움)/;
  const THANKS_RE = /(고마워|고맙|감사|수고|잘했)/;

  const TERMS = [
    { re: /말소\s*기준/, t: '말소기준권리',
      s: '말소기준권리란 경매로 매각될 때 기준이 되는 가장 앞선 권리예요. 이보다 늦은 등기 권리는 모두 사라지고, 이보다 앞선 임차인 보증금이나 권리만 새 주인이 떠안습니다. 그래서 인수 금액이 0원인지 볼 때 제일 먼저 확인하는 게 말소기준권리예요.' },
    { re: /대항력/, t: '대항력',
      s: '대항력은 집주인이 바뀌어도 세입자가 계속 살 수 있는 힘이에요. 전입신고와 실제 점유를 마치면 그다음 날 0시부터 생기고, 확정일자를 함께 받아야 배당에서도 순서를 인정받습니다.' },
    { re: /(유찰)/, t: '유찰',
      s: '유찰은 입찰자가 없어서 매각이 안 된 거예요. 한 번 유찰될 때마다 보통 최저가가 20에서 30퍼센트씩 내려갑니다. 회차가 넘어갈수록 가격은 싸지지만 경쟁이 붙는 경우도 많으니 기일과 최저가를 꼭 다시 확인하세요.' },
    { re: /(배당)/, t: '배당',
      s: '배당은 매각대금을 채권자와 임차인에게 순서대로 나눠 주는 절차예요. 경매개시결정 등기보다 앞선 권리, 임금채권, 세금, 선순위 임차인 보증금 순서로 들어갑니다.' },
    { re: /(낙찰가율)/, t: '낙찰가율',
      s: '낙찰가율은 감정가 대비 실제 낙찰된 가격의 비율이에요. 수도권 아파트는 90퍼센트 안팎, 지방이나 오피스텔은 60에서 70퍼센트도 나옵니다. 그 지역 중앙값을 보면 입찰가를 잡기 좋아요.' },
    { re: /(ltv|엘티브이|담보인정비율)/i, t: 'LTV',
      s: '엘티브이는 집값 대비 대출 비율이에요. 60퍼센트면 5억짜리 집에 3억까지 빌릴 수 있다는 뜻입니다. 다만 15억 넘는 고가주택이나 규제 지역이면 실제 한도가 훨씬 줄 수 있어요.' },
    { re: /(전세가율)/, t: '전세가율',
      s: '전세가율은 매매가 대비 전세가의 비율이에요. 80퍼센트를 넘으면 갭은 작지만, 집값이 떨어질 때 보증금 반환 위험이 커집니다. 매도 계획이 있으면 꼭 같이 보셔야 해요.' },
    { re: /(hug|허그|확약서|말소동의|주택도시보증)/i, t: 'HUG 확약서',
      s: 'HUG 확약서는 주택도시보증공사가 대항력은 포기하고 잔존 보증금 청구권도 포기하겠다고 써 준 문서예요. 조건이 그대로 이행되면 인수 부담이 0원이 되지만, 조건이 어긋나면 보증금을 떠안을 수 있어서 공고문 원문을 꼭 확인해야 합니다.' },
    { re: /(매각물건명세서|명세서)/, t: '매각물건명세서',
      s: '매각물건명세서는 법원이 물건의 권리와 점유 상태를 정리해 공개하는 문서예요. 인수할 권리, 임차인, 배당요구 내역이 여기에 다 나옵니다. 경매에서 제일 먼저 읽는 서류입니다.' },
    { re: /(등기부)/, t: '등기부',
      s: '등기부는 갑구에서 소유권 변동을, 을구에서 근저당이나 임차권등기 같은 권리를 봅니다. 경매에서는 말소기준권리보다 앞선 등기가 있는지가 핵심이에요.' },
    { re: /(유치권)/, t: '유치권',
      s: '유치권은 공사비를 못 받은 사람이 건물을 붙잡고 있는 권리예요. 경매로 사도 소멸하지 않는 경우가 있어서, 공사 관계와 실제 점유를 현장에서 확인해야 합니다.' },
    { re: /(명도)/, t: '명도',
      s: '명도는 집을 비우게 하는 절차예요. 대항력 없는 임차인은 대부분 협의로 나가시고, 안 되면 명도소송으로 두세 달 정도 잡으시면 됩니다.' },
    { re: /(npl|엔피엘|부실채권)/i, t: 'NPL',
      s: '엔피엘은 은행이나 저축은행이 가진 부실채권을 사서 회수하는 투자예요. 채권 원금에서 할인된 금액으로 사고, 담보 부동산을 경매로 넘겨서 회수합니다. 권리관계가 복잡해서 채권 원금과 담보 순위를 같이 봐야 해요.' },
    { re: /(공매)/, t: '공매',
      s: '공매는 캠코 온비드에서 국가나 공공기관 재산을 처분하는 절차예요. 경매와 달리 회차마다 최저가가 10퍼센트씩 떨어지는 방식이 많고, 입찰보증금과 입찰 기간이 따로 있습니다.' },
    { re: /(재매각)/, t: '재매각',
      s: '재매각은 낙찰자가 대금을 내지 않아서 다시 매각하는 거예요. 이때는 입찰보증금이 10퍼센트가 아니라 20퍼센트입니다. 그래서 보증금 준비를 넉넉히 하셔야 해요.' },
    { re: /(입찰\s*보증금|보증금)/, t: '입찰보증금',
      s: '입찰보증금은 최저가의 10퍼센트를 미리 내는 돈이에요. 낙찰되면 대금에 포함되고, 떨어지면 바로 돌려받습니다. 재매각 사건은 20퍼센트예요.' },
    { re: /(감정가|감정평가)/, t: '감정가',
      s: '감정가는 법원이 평가한 기준 가격이에요. 첫 입찰은 감정가에서 시작하고, 유찰될 때마다 20에서 30퍼센트씩 내려갑니다. 실제 시세와 차이가 크면 감정가만 믿지 마시고 실거래를 같이 보세요.' },
    { re: /(권리분석|인수\s*권리)/, t: '권리분석',
      s: '권리분석은 내가 떠안을 빚과 보증금이 있는지 보는 일이에요. 말소기준권리를 기준으로 그보다 앞선 권리만 인수 대상이 됩니다. 등기부와 매각물건명세서, 현황조사까지 세 개를 맞춰 봐야 정확해요.' },
    { re: /(경매\s*절차|경매는\s*어떻|입찰\s*방법)/, t: '경매 절차',
      s: '경매는 크게 네 단계예요. 물건을 고르고 권리를 분석한 뒤, 기일 전날까지 입찰보증금을 준비해 법원에 가서 입찰표를 냅니다. 낙찰되면 일주일 안에 대금을 내고, 그다음 명도와 등기 순서로 진행됩니다.' }
  ];

  function termAnswer(t) {
    for (let i = 0; i < TERMS.length; i += 1) {
      if (TERMS[i].re.test(t)) return { title: TERMS[i].t, say: TERMS[i].s };
    }
    return null;
  }

  const CAMP_RE = /(임장|현장|체크\s*포인트|가서\s*뭐|둘러)/;
  const CAMP = '임장 가시면 다섯 가지만 보시면 됩니다. 첫째, 지금 누가 살고 있고 명도가 될지. 둘째, 누수와 결로, 채광. 셋째, 주차와 진입로. 넷째, 체납 관리비와 수선 이력. 다섯째, 같은 단지 최근 호가와 전세 시세입니다. 이 다섯 개만 적어 오셔도 입찰가를 다시 잡을 수 있어요.';

  /* ------------------------------------------------------------ 주소 판별 */
  const ADMIN_RE = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/;
  const ADDR_RE = /([가-힣]{2,}(동|읍|면|리|구|시|군)\s*\d)|(\d+\s*-\s*\d+)|((로|길)\s*\d)/;
  function looksAddress(t) {
    if (ADDR_RE.test(t)) return true;
    if (ADMIN_RE.test(t) && /(동|읍|면|리|구|시|군|로|길)/.test(t)) return true;
    return false;
  }

  /* -------------------------------------------------------------- 답변 엔진 */
  function engine(text) {
    const t = String(text).replace(/\s+/g, ' ').trim();
    const flat = t.replace(/\s+/g, '');

    if (STOP_RE.test(flat)) return { type: 'stop' };
    if (THANKS_RE.test(t)) return { type: 'say', html: '천만에요. 더 궁금한 물건이나 주소가 있으면 언제든 말씀만 하세요.' };
    if (HELLO_RE.test(t) && !looksAddress(t)) {
      return { type: 'say', html: '네, 라노 AI 음성 비서입니다. 지금 보고 계신 화면의 추천 물건을 바로 브리핑해 드리고, 주소를 말씀하시면 시세와 권리까지 정리해 드려요. “오늘 추천 물건”이라고 하시거나, 궁금한 동네 이름을 말씀해 주세요.' };
    }

    /* --- 인원/개수 */
    if (/(몇\s*(개|건)|몇\s*군데|총\s*몇)/.test(t)) {
      const n = allProps().length;
      return { type: 'say', html: '지금 공개된 추천 물건은 모두 <b>' + n + '건</b>입니다. 오늘 새로 올라온 물건부터 순서대로 브리핑해 드릴까요?' };
    }

    /* --- 특정 물건 찾기 */
    const found = findProps(t);
    const ordinal = ordinalOf(t);

    /* --- 물건 지정 질문 */
    if (found.length || ordinal >= 0 || /(그|이|저)\s*물건|방금\s*그|아까\s*그/.test(t)) {
      let p = found[0];
      if (!p && ordinal >= 0) {
        if (!st.lastList.length) st.lastList = allProps().slice(0, 3);
        p = st.lastList[ordinal] || null;
      }
      if (!p && /(그|이|저)\s*물건|방금\s*그|아까\s*그/.test(t)) p = st.focus || modalPropAsProp() || st.lastList[0] || null;
      if (p) {
        st.focus = p;
        return { type: 'say', html: propAnswer(p, t) };
      }
      if (found.length === 0) {
        /* 목록에 없는 주소 → 실제 조회 */
        if (looksAddress(t)) return lookupIntent(t);
      }
    }

    /* --- 주소 조회 (목록에 없음) */
    if (looksAddress(t) && /(분석|시세|얼마|알려|조회|어때|어떻|궁금|확인|봐줘|보여|해줘|해주세요|정보)/.test(t)) {
      const nf = findProps(t);
      if (nf.length) { st.focus = nf[0]; return { type: 'say', html: propAnswer(nf[0], t) }; }
      return lookupIntent(t);
    }
    if (looksAddress(t) && ADMIN_RE.test(t)) {
      const nf = findProps(t);
      if (nf.length) { st.focus = nf[0]; return { type: 'say', html: propAnswer(nf[0], t) }; }
      return lookupIntent(t);
    }

    /* --- 용어 */
    const term = termAnswer(t);
    if (term) return { type: 'say', html: '네, <b>' + esc(term.title) + '</b>부터 짚어 드릴게요. ' + term.say };

    /* --- 임장 */
    if (CAMP_RE.test(t)) return { type: 'say', html: CAMP };

    /* --- 서비스 안내 */
    if (/(5종|다섯\s*가지|계산기|자동\s*계산)/.test(t)) {
      return { type: 'say', html: '라노에는 다섯 가지 계산기가 있어요. 경매, 엔피엘, 부동산 개발, 매수, 매도. 주소나 금액을 넣으면 실투자금과 수익률, 취득세까지 한 장으로 계산해서 그대로 인쇄할 수 있습니다. 홈에서는 주소별 5종 분석, 알엔피엘 프로에서는 왼쪽 메뉴에서 바로 쓰실 수 있어요.' };
    }
    if (/(서류|입찰표|위임장|신고서|출력)/.test(t)) {
      return { type: 'say', html: '경매 혼자 진행하실 때 필요한 서류 다섯 종을 바로 출력하실 수 있어요. 입찰표, 위임장, 공유자 우선매수 신고서 같은 것들이고, 홈의 서류·의뢰 메뉴에서 내려받으시면 됩니다.' };
    }
    if (/(회원|가입|요금|가격|얼마예요|얼마인가|결제|정회원|구독)/.test(t)) {
      return { type: 'say', html: '정회원은 첫 달 <b>19,000원</b>이고, 추천 물건을 매일 아침저녁으로 받으실 수 있어요. 5종 계산기와 A4 리포트, 권리분석은 세 번까지 맛보실 수 있습니다. 선착순 30명 이후에는 월 49,000원으로 올라가요.' };
    }
    if (/(의뢰|접수|상담|문의|연락)/.test(t)) {
      return { type: 'say', html: '24시간 무인 접수도 됩니다. 주소나 사건번호만 넣으시면 접수증이 바로 발급되고, 그대로 분석이 들어갑니다. 화면 아래 24시 분석 의뢰에서 접수하시거나, 제게 주소를 말씀해 주시면 제가 바로 조회해 드릴게요.' };
    }
    if (/(추천|오늘|물건|매물|저평가|리스트|뭐\s*있|좋은\s*거|골라)/.test(t)) {
      const rt = regionTokens(t);
      if (rt.length && !/[동읍면리]\s*\d/.test(t)) return regionAnswer(rt);
      return recommendAnswer();
    }

    /* --- 마지막 초점에 대한 후속 질문 */
    if (st.focus && /(권리|임차|시세|수익|입찰|최저|위험|주의|주소|어디|평수|면적|기일|언제)/.test(t)) {
      return { type: 'say', html: propAnswer(st.focus, t) };
    }

    return { type: 'say', html: '죄송해요, 그 말씀은 제가 아직 잘 못 알아들었어요. 이렇게 물어보시면 바로 답해 드릴 수 있어요. “오늘 추천 물건”, “강남구 대치동 분석해줘”, “말소기준권리가 뭐야”, “임장 체크포인트”.' };
  }

  function modalPropAsProp() {
    try {
      const mp = global.__RE_STATE__ && global.__RE_STATE__.modalProp;
      if (!mp) return null;
      return allProps().filter((p) => p.key === mp.id)[0] || null;
    } catch (e) { return null; }
  }

  function ordinalOf(t) {
    const flat = t.replace(/\s+/g, '');
    if (/(첫번째|첫째|1번|일번|하나|처음)/.test(flat)) return 0;
    if (/(두번째|둘째|2번|이번|둘)/.test(flat)) return 1;
    if (/(세번째|셋째|3번|삼번|셋)/.test(flat)) return 2;
    return -1;
  }

  function regionAnswer(tokens) {
    const list = allProps().filter((p) => tokens.some((w) => (p.region || '').indexOf(w) >= 0 || (p.address || '').indexOf(w) >= 0));
    if (!list.length) {
      return { type: 'say', html: '말씀하신 지역은 오늘 추천 목록에 없어요. 서울·인천·경기 물건이 매일 아침저녁으로 올라오니, 다른 동네로 다시 말씀해 주세요.' };
    }
    st.lastList = list.slice(0, 3);
    const lines = list.slice(0, 3).map((p, i) => '<li><b>' + (i + 1) + '번, ' + esc(p.name) + '</b>, ' + esc(p.region || '') + ', 최저 ' + won(p.minBid) + ', 시세 대비 ' + esc(pct(p.discount)) + ', 예상 수익률 ' + esc(pct(p.roi)) + '</li>');
    return { type: 'say', html: '네, ' + esc(tokens[0]) + ' 쪽 물건은 ' + list.length + '건 있습니다. 그중 세 건만 먼저 말씀드릴게요.<ul>' + lines.join('') + '</ul>더 보실 물건은 “첫 번째”처럼 번호로 말씀해 주세요.' };
  }

  function recommendAnswer() {
    const list = allProps().slice(0, 3);
    st.lastList = list;
    if (!list.length) {
      return { type: 'say', html: '지금은 추천 목록을 불러오는 중이에요. 잠시 뒤에 다시 “오늘 추천 물건”이라고 말씀해 주세요.' };
    }
    const lines = list.map((p, i) => {
      const bits = [];
      bits.push('<b>' + (i + 1) + '번, ' + esc(p.name) + '</b>');
      if (p.region) bits.push(esc(p.region));
      if (p.appraisal && p.minBid) bits.push('감정 ' + won(p.appraisal) + '에서 최저 ' + won(p.minBid));
      else if (p.minBid) bits.push('최저 ' + won(p.minBid));
      bits.push('시세 대비 ' + pct(p.discount) + ' 낮음');
      bits.push('실투자금 약 ' + won(p.cash));
      bits.push('예상 수익률 ' + pct(p.roi));
      return bits.join(', ');
    });
    const html = '네, 오늘 추천 물건부터 브리핑해 드릴게요.'
      + '<ul>' + lines.map((x) => '<li>' + x + '</li>').join('') + '</ul>'
      + '더 자세히 보실 물건은 “첫 번째”처럼 번호로 말씀해 주세요.';
    return { type: 'say', html };
  }

  function propAnswer(p, t) {
    const q = String(t || '');
    if (/(권리|인수|임차|말소|보증금|떠안)/.test(q)) {
      const out = [];
      out.push('네, <b>' + esc(p.name) + '</b>의 권리부터 보면요.');
      if (p.rightsShort) out.push(esc(p.rightsShort) + ' 쪽으로 정리돼 있습니다.');
      if (isAuthorized()) {
        if (p.rights) out.push(firstSentences(p.rights, 2));
        if (p.tenant) {
          out.push(/없음|없다|없습니다/.test(p.tenant)
            ? '임차인은 조사된 바 없어서 인수할 보증금이 없습니다.'
            : '임차인은 ' + firstSentences(p.tenant, 1));
        }
        out.push('입찰 전에 매각물건명세서와 등기부 원문에서 한 번 더 확인하세요.');
      } else {
        out.push('인수 권리와 임차인까지 세부로 보는 권리분석은 정회원 전용이라, 지금은 요약만 말씀드렸어요. 정회원은 첫 달 19,000원이고, 가입하시면 건축물대장·실거래·공시지가·권리분석표와 체크리스트를 바로 열어 드립니다.');
      }
      return out.join(' ');
    }
    if (/(시세|실거래|집값|매매가)/.test(q)) {
      const out = [];
      out.push('네, 시세부터 말씀드릴게요.');
        if (p.market) out.push('지금 시세는 약 ' + wonB(p.market) + ' 수준으로 보고 있습니다.');
        if (p.marketNote) out.push(firstSentences(p.marketNote, 1));
        if (p.minBid) out.push('최저가가 ' + wonB(p.minBid) + '이니까 시세 대비 ' + esc(pct(p.discount)) + ' 낮은 셈이에요.');
      return out.join(' ');
    }
    if (/(수익|남아|이익|수익률|돈)/.test(q)) {
      const out = [];
      out.push('네, 수익 계산부터 말씀드릴게요.');
      out.push('실투자금은 약 ' + wonB(p.cash) + ', 예상 수익률은 ' + esc(pct(p.roi)) + '입니다.');
      if (p.profit) out.push('매도까지 마치면 ' + wonB(p.profit) + ' 정도 남는 계산이에요.');
      out.push('보수적으로 매도가를 잡은 숫자라서, 대출 한도와 매도 기간에 따라 달라질 수 있습니다.');
      return out.join(' ');
    }
    if (/(입찰|최저|감정|기일|언제)/.test(q)) {
      const out = [];
      out.push('네, 입찰 조건부터 보면요.');
      if (p.appraisal) out.push('감정가는 ' + wonB(p.appraisal) + '입니다.');
      if (p.minBid) out.push((p.fails ? p.fails + '회 유찰돼서 ' : '') + '최저가는 ' + wonB(p.minBid) + '까지 내려왔어요.');
      if (p.bidDate) out.push('기일은 ' + esc(p.bidDate) + '입니다.');
      out.push('입찰 전에 법원 공고에서 기일과 최저가 변동을 꼭 다시 확인하세요.');
      return out.join(' ');
    }
    if (/(위험|주의|조심|문제)/.test(q)) {
      const out = [];
      out.push('네, 조심하실 부분부터 말씀드릴게요.');
      const sp = (p.special || []).slice(0, 2);
      if (p.signal) out.push('라노 기준으로는 ' + esc(p.signal) + ' 신호입니다.');
      if (sp.length) out.push(sp.map((x) => firstSentences(x, 1)).join(' '));
      else if (p.rights) out.push(firstSentences(p.rights, 2));
      out.push('현장에서 점유자와 체납 관리비는 꼭 확인하세요.');
      return out.join(' ');
    }
    if (/(주소|어디|위치)/.test(q)) {
      return '네, <b>' + esc(p.name) + '</b>은 ' + esc(p.address || '주소 미등록') + '에 있습니다. '
        + (p.size ? esc(p.size) + '이고요. ' : '') + (p.bidDate ? '기일은 ' + esc(p.bidDate) + '입니다.' : '');
    }
    return propSummary(p);
  }

  /* --------------------------------------------------------- 주소 실시간 조회 */
  function lookupIntent(t) {
    const q = cleanAddress(t);
    if (!isAuthorized()) {
      return { type: 'say', html: '네, <b>' + esc(q) + '</b> 주소죠. 주소 상세 조회는 정회원과 관리자 전용 기능이라 제가 바로 열어 드리긴 어려워요. 대신 오늘 추천 물건에 있는 주소라면 지금 바로 브리핑해 드릴 수 있어요. 정회원이시면 그 주소 그대로 건축물대장과 실거래까지 조회해 드립니다.' };
    }
    const html = '네, <b>' + esc(q) + '</b> 주소로 조회해 볼게요. 잠시만 기다려 주세요.';
    return { type: 'lookup', q: q, html: html };
  }

  function cleanAddress(t) {
    let q = String(t)
      .replace(/(분석해주세요|분석해줬|분석해줘|분석해|알려주세요|알려줘|조회해줘|조회해|궁금해요|궁금해|확인해줘|확인해|보여주세요|보여줘|정리해줘|정리해|말해줘|대해서|대해|좀|해줘|[?,.!]|줘)/g, ' ')
      .replace(/(시세|얼마인지|얼마예요|얼마야|얼마|정보|조회|어때|어떄|봐줘|분석)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return q || String(t).trim();
  }

  /* 정회원·관리자 여부 — 주소 정밀 조회·세부 권리분석은 라노의 유료 기능이라
     비회원에게는 공개 범위(목록·요약)까지로 답합니다. */
  function isAuthorized() {
    try {
      const A = global.LLANO_AUTH;
      if (A && A.isAuthorized) return !!A.isAuthorized();
      return true;
    } catch (e) { return true; }
  }

  function triggerUiSearch(q) {
    try {
      if (PAGE === 'pro') {
        const app = global.RE_APP;
        if (app && app.showView) app.showView('rights');
        const inp = $('#rights-addr');
        if (inp) {
          inp.value = q;
          try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        }
        if (app && app.lookupAddress) setTimeout(() => { try { app.lookupAddress(); } catch (e) {} }, 120);
      } else {
        const hq = $('#hubQ');
        const hg = $('#hubGo');
        if (hq && hg) {
          hq.value = q;
          try { hq.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
          hg.click();
        }
      }
    } catch (e) {}
  }

  function apiBase() {
    try {
      const v = (global.LLANO_API_BASE || (global.localStorage && localStorage.getItem('llanoApiBase')) || '').toString().trim();
      return (v || 'https://llano-api.djh22321.workers.dev').replace(/\/+$/, '');
    } catch (e) { return 'https://llano-api.djh22321.workers.dev'; }
  }

  function lookupSummry(j, q) {
    if (!j || j.ok !== true) {
      return '음, ' + esc(q) + ' 주소는 건축물대장에서 바로 확인되지 않았어요. 도로명 대신 지번 주소, 예를 들어 ○○동 123번지처럼 말씀해 주시면 다시 조회해 드릴게요.';
    }
    const b = (j.bldg && j.bldg.ok) ? j.bldg : null;
    const u = (j.unit && j.unit.ok) ? j.unit : null;
    const ap = j.aiAppraisal || {};
    const addr = (j.resolved && j.resolved.jibunAddr)
      || [j.geo && j.geo.sido && j.geo.sido.name, j.geo && j.geo.sigungu && j.geo.sigungu.name, j.geo && j.geo.dong, j.geo && j.geo.jibun].filter(Boolean).join(' ');
    const name = (u && u.unitBldNm) || (b && b.name) || '';
    const out = [];
    out.push('네, 조회 결과 말씀드릴게요.');
    out.push((name ? '<b>' + esc(name) + '</b>' : '말씀하신 주소') + (addr ? ', ' + esc(addr) : '') + '입니다.');
    if (b) {
      const bits = [];
      if (b.mainPurps) bits.push('주용도는 ' + esc(b.mainPurps));
      if (b.useAprDay) bits.push('사용승인은 ' + esc(String(b.useAprDay)) + '');
      if (bits.length) out.push(bits.join(', ') + '입니다.');
    }
    if (u && u.unitArea) out.push('해당 호 전용면적은 ' + esc(String(Math.round(u.unitArea))) + '제곱미터입니다.');
    let med = 0, medLabel = '';
    const trades = j.trades || {};
    Object.keys(trades).forEach((k) => {
      const g = trades[k];
      if (!med && g && g.ok && g.stat && Number(g.stat.median)) { med = Number(g.stat.median); medLabel = g.label || ''; }
    });
    if (med) out.push('최근 실거래 중위값은 ' + wonB(med) + (medLabel ? ' (' + esc(medLabel) + ')' : '') + '입니다.');
    if (ap.total) out.push('라노 AI 추정 감정가는 약 ' + wonB(ap.total) + '입니다.');
    if (j.auction && j.auction.detail && j.auction.detail.caseNo) {
      const d = j.auction.detail;
      out.push('진행 중인 경매도 있어요. 사건번호 ' + esc(d.caseNo) + ', 감정가 ' + (d.appraisal ? won(d.appraisal) : '미확인') + ', 최저가 ' + (d.low ? won(d.low) : '미확인') + (d.bidDate ? ', 기일은 ' + esc(d.bidDate) : '') + '입니다.');
    }
    if (!med && !ap.total) {
      out.push('실거래는 최근 구간에 잡히지 않았어요. 인근 중개소에서 한 번 더 시세를 확인하시는 게 안전합니다.');
    }
    out.push('권리관계는 등기부와 매각물건명세서로 확인해야 정확해요.');
    return out.join(' ');
  }

  function doLookup(q) {
    const id = ++st.lookupId;
    triggerUiSearch(q);
    let done = false;
    const timer = setTimeout(() => {
      if (done || st.lookupId !== id) return;
      done = true;
      deliver('조회에 시간이 조금 걸리네요. 화면에 결과가 뜨면 다시 물어봐 주세요.');
    }, 15000);
    fetch(apiBase() + '/lookup?addr=' + encodeURIComponent(q) + '&months=6', { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (done || st.lookupId !== id) return;
        done = true; clearTimeout(timer);
        deliver(lookupSummry(j, q));
      })
      .catch(() => {
        if (done || st.lookupId !== id) return;
        done = true; clearTimeout(timer);
        deliver('조회 서버에 연결하지 못했어요. 화면에서는 그대로 조회가 진행되니, 결과를 보시고 다시 물어봐 주세요.');
      });
  }

  function deliver(html) {
    addAI(html);
    st.pending = false;
    speak(html, { onDone: turnDone });
  }

  /* ------------------------------------------------------------ 대화 흐름 */
  function handle(text, source) {
    const t = String(text || '').trim();
    if (!t) return;
    /* “들어가·숨어”는 모델을 거치지 않고 바로 수납 / “자연아”는 부르는 말로만 */
    if (isHidePhrase(t)) { hideByVoice(); return; }
    if (isWakePhrase(t) && !stripWake(t)) { st.convo = true; setStatus('lis', '네, 말씀하세요'); scheduleListen(120); return; }
    /* 조회 중에 다른 질문을 하면 그 질문을 우선합니다(늦게 온 답은 버립니다). */
    if (st.pending) { st.lookupId += 1; st.pending = false; }
    addUser(t);
    if (RT.on) {
      /* 실시간 음성 세션이 열려 있으면 글도 같은 목소리로 답합니다. */
      if (!rtAskText(t)) sysLine('음성 연결이 잠시 끊겼어요. 마이크를 다시 눌러 주세요.');
      return;
    }
    let r;
    try { r = engine(t); } catch (e) { r = { type: 'say', html: '잠시 문제가 생겼어요. 다시 한 번 말씀해 주시겠어요?' }; }
    if (r.type === 'stop') { endConvo(); return; }
    if (r.type === 'lookup') {
      st.pending = true;
      addAI(r.html);
      setStatus('spk', '주소를 조회하고 있어요…', '잠시만요');
      speak(r.html, { onDone: () => { setStatus('spk', '건축물대장과 실거래를 확인하고 있어요…'); doLookup(r.q); } });
      return;
    }
    addAI(r.html);
    speak(r.html, { onDone: turnDone });
  }

  function turnDone() {
    renderMicBtn();
    if (st.convo && !st.pending && !st.speaking) {
      setStatus('idle', '말씀하시면 바로 듣겠습니다.');
      scheduleListen(320);
    } else if (!st.convo) {
      setStatus('idle', '대화가 잠시 멈춰 있어요. 마이크를 누르면 다시 이어집니다.');
    }
  }

  function scheduleListen(ms) {
    if (TXT_ONLY) return;
    clearTimeout(st.listenTimer);
    st.listenTimer = setTimeout(() => {
      if (st.convo && !st.speaking && !st.pending && !st.listening) listen();
    }, ms || 300);
  }

  function listen() {
    if (TXT_ONLY) { return; }
    if (!SR) {
      setStatus('idle', '이 브라우저는 음성 인식을 지원하지 않아요. 아래에 글로 입력해 주세요.');
      note('이 브라우저(인앱 브라우저·아이폰 사파리 등)는 음성 인식을 지원하지 않습니다. <b>아래 입력창에 글로 물어보셔도 똑같이 답해 드립니다.</b>');
      const inp = $('#llvaInput');
      if (inp) setTimeout(() => inp.focus(), 60);
      return;
    }
    if (st.speaking || st.pending || st.listening) return;
    let rec;
    try { rec = new SR(); } catch (e) {
      setStatus('idle', '마이크를 열지 못했어요. 글로 입력해 주세요.');
      return;
    }
    rec.lang = SR_LANG();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    st.rec = rec;
    rec.onstart = () => {
      st.listening = true;
      setStatus('lis');
      renderMicBtn();
      try { voiceMark(); } catch (e) {}
    };
    rec.onresult = (ev) => {
      let interim = '', fin = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const r = ev.results[i];
        const txt = (r[0] && r[0].transcript) || '';
        if (r.isFinal) fin += txt; else interim += txt;
      }
      if (interim) setStatus('lis', '“' + interim.trim() + '”', '듣는 중');
      if (fin.trim()) {
        try { rec.stop(); } catch (e) {}
        st.listening = false;
        handle(fin.trim(), 'voice');
      }
    };
    rec.onerror = (ev) => {
      st.listening = false;
      const err = ev && ev.error;
      if (err === 'aborted') return;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        softStop('마이크 권한이 막혀 있어요. 주소창 옆 자물쇠에서 마이크를 허용하시면 음성 대화를 이어 갈 수 있어요.');
        return;
      }
      if (err === 'no-speech') { scheduleListen(900); return; }
      if (err === 'network') { softStop('음성 인식 서버에 연결하지 못했어요. 아래에 글로 입력하시면 똑같이 답해 드립니다.'); return; }
      scheduleListen(900);
    };
    rec.onend = () => {
      st.listening = false;
      renderMicBtn();
      if (st.convo && !st.speaking && !st.pending) scheduleListen(600);
    };
    try { rec.start(); } catch (e) { scheduleListen(900); }
  }

  function stopListening() {
    if (st.rec) { try { st.rec.abort(); } catch (e) {} }
    st.listening = false;
  }

  function softStop(msg) {
    st.convo = false;
    stopListening();
    setStatus('ended', msg);
    sysLine(msg);
    note('음성 대화를 잠시 멈췄습니다. <b>글로 물어보셔도 똑같이 답해 드립니다.</b>');
    const inp = $('#llvaInput');
    if (inp) setTimeout(() => inp.focus(), 80);
  }

  function startConvo() {
    st.convo = true;
    note('');
    if (RT.on) { setStatus('lis'); return; }
    if (rtSupported()) {
      setStatus('conn');
      rtStart().then((ok) => {
        if (ok) return;
        rtFallbackNote();
        setStatus('lis');
        listen();
      });
      return;
    }
    setStatus('lis');
    listen();
  }

  function endConvo() {
    st.convo = false;
    st.pending = false;
    if (RT.on || RT.connecting) rtStop();
    stopListening();
    stopSpeaking();
    duck(false);
    setStatus('ended');
    sysLine('상담이 종료되었습니다.');
    note('');
  }

  function bargeIn() {
    stopSpeaking();
    st.convo = true;
    setStatus('lis', '네, 말씀하세요');
    scheduleListen(60);
  }

  /* ---------------------------------------------------------------- 껍데기 */
  function note(html) {
    const el = $('#llvaNote');
    if (!el) return;
    html = trS(String(html || '').replace(/<[^>]*>/g, '')) || '';
    el.innerHTML = html;
    el.style.display = html ? 'block' : 'none';
  }

  function build() {
    if ($('#llvaRoot')) return;
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'llvaFab';
    fab.className = 'llva-fab';
    fab.setAttribute('aria-label', A('fabLabel'));
    fab.setAttribute('title', A('fabTitle'));
    var FAB_IC_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.2-.6L3 21l1.7-4.6A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke-width="2.4"/></svg>';
    var FAB_IC_MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    fab.innerHTML = '<span class="llva-fab-ic" aria-hidden="true">' + (TXT_ONLY ? FAB_IC_CHAT : FAB_IC_MIC) + '</span><span>' + esc(A('fab')) + '</span>';

    const panel = document.createElement('div');
    panel.id = 'llvaRoot';
    panel.className = 'llva';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', A('panel'));
    panel.setAttribute('aria-modal', 'false');
    panel.innerHTML =
      '<div class="llva-hd">' +
        '<div class="llva-mark llm" role="img" aria-label="라노 공식 마스코트" title="라노 공식 마스코트"><span class="llm-breathe"><img class="llm-img" src="' + MASCOT_WEBP + '" alt="" draggable="false" decoding="async" onerror="this.onerror=null;this.src=&quot;' + MASCOT_PNG + '&quot;"></span></div>' +
        '<div class="llva-tt"><b>' + esc(A('title')) + '</b><span>' + esc(A('sub')) + '</span></div>' +
        '<button type="button" class="llva-x" id="llvaClose" aria-label="' + esc(A('close')) + '">✕</button>' +
      '</div>' +
      '<div class="llva-st idle" id="llvaStatus"><span class="llva-ic">⏹️</span><span class="llva-mid">' + esc(A('idle')) + '</span></div>' +
      '<div class="llva-body" id="llvaBody" aria-live="polite"></div>' +
      '<div class="llva-ctrl">' +
        '<button type="button" class="llva-cbtn pri" id="llvaMic">' + esc(A('micStart')) + '</button>' +
        '<button type="button" class="llva-cbtn stop" id="llvaEnd" disabled>' + esc(A('stop')) + '</button>' +
        '<button type="button" class="llva-cbtn" id="llvaRepeat">' + esc(A('repeat')) + '</button>' +
      '</div>' +
      '<form class="llva-in" id="llvaForm" autocomplete="off">' +
        '<input id="llvaInput" type="text" placeholder="' + esc(A('ph')) + '" aria-label="' + esc(A('phLabel')) + '" />' +
        '<button type="submit" aria-label="' + esc(A('send')) + '">➤</button>' +
      '</form>' +
      '<div class="llva-note" id="llvaNote" style="display:none"></div>';

    mountFab(fab);
    document.body.appendChild(panel);
    if (TXT_ONLY) {
      /* 글 Q&A만 남깁니다 — 마이크 시작·상담 중지·다시 듣기·상태 배지 감춤 */
      ['#llvaMic', '#llvaEnd', '#llvaRepeat', '#llvaStatus'].forEach(function (sel) {
        var el = $(sel); if (el) el.style.display = 'none';
      });
    }
    if (PAGE === 'pro') document.body.classList.add('llva-pro');

    const intro = document.createElement('div');
    intro.className = 'llva-intro';
    intro.innerHTML = '<p>' + A('intro1') + '</p><p>' + esc(A('intro2')) + '</p>'
      + '<div class="llva-chips">'
      + '<button type="button" class="llva-chip" data-q="' + esc(A('q1')) + '">' + esc(A('chip1')) + '</button>'
      + '<button type="button" class="llva-chip" data-q="' + esc(A('q2')) + '">' + esc(A('chip2')) + '</button>'
      + '<button type="button" class="llva-chip" data-q="' + esc(A('q3')) + '">' + esc(A('chip3')) + '</button>'
      + '<button type="button" class="llva-chip" data-q="' + esc(A('q4')) + '">' + esc(A('chip4')) + '</button>'
      + '</div>';
    intro.id = 'llvaIntro';
    $('#llvaBody').appendChild(intro);

    /* 언어를 바꾸면 이미 열려 있는 비서 창의 문구도 그 언어로 바뀝니다 */
    try {
      document.addEventListener('llano:lang', function () {
        try {
          var f = $('#llvaFab');
          if (f) {
            f.setAttribute('aria-label', A('fabLabel'));
            f.setAttribute('title', A('fabTitle'));
            var sp = f.querySelector('span:last-child');
            if (sp) sp.textContent = A('fab');
          }
          var t2 = $('#llvaRoot');
          if (t2) {
            t2.setAttribute('aria-label', A('panel'));
            var b = t2.querySelector('.llva-tt b'); if (b) b.textContent = A('title');
            var sm = t2.querySelector('.llva-tt span'); if (sm) sm.textContent = A('sub');
            var cl = $('#llvaClose'); if (cl) cl.setAttribute('aria-label', A('close'));
            var inp = $('#llvaInput');
            if (inp) { inp.setAttribute('placeholder', A('ph')); inp.setAttribute('aria-label', A('phLabel')); }
            var it = $('#llvaIntro');
            if (it && !st.convo) {
              it.innerHTML = '<p>' + A('intro1') + '</p><p>' + esc(A('intro2')) + '</p>'
                + '<div class="llva-chips">'
                + '<button type="button" class="llva-chip" data-q="' + esc(A('q1')) + '">' + esc(A('chip1')) + '</button>'
                + '<button type="button" class="llva-chip" data-q="' + esc(A('q2')) + '">' + esc(A('chip2')) + '</button>'
                + '<button type="button" class="llva-chip" data-q="' + esc(A('q3')) + '">' + esc(A('chip3')) + '</button>'
                + '<button type="button" class="llva-chip" data-q="' + esc(A('q4')) + '">' + esc(A('chip4')) + '</button>'
                + '</div>';
            }
            if (!RT.on && !RT.connecting) setStatus('idle');
            renderMicBtn();
          }
        } catch (e) {}
      });
    } catch (e) {}

    fab.addEventListener('click', open);
    $('#llvaClose').addEventListener('click', close);
    $('#llvaEnd').addEventListener('click', endConvo);
    $('#llvaRepeat').addEventListener('click', repeat);
    $('#llvaMic').addEventListener('click', () => {
      if (RT.connecting || RT.on) return;
      st.convo = true;
      if (rtSupported()) {
        rtStart().then((ok) => { if (!ok) { rtFallbackNote(); listen(); } });
      } else {
        listen();
      }
    });
    $('#llvaForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('#llvaInput');
      const v = inp ? String(inp.value || '').trim() : '';
      if (!v) return;
      inp.value = '';
      st.convo = st.convo || false;
      stopListening();
      handle(v, 'text');
    });
    document.addEventListener('click', (e) => {
      const c = e.target.closest && e.target.closest('.llva-chip');
      if (!c) return;
      const q = c.getAttribute('data-q');
      if (q) { stopListening(); handle(q, 'chip'); }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     2026-12-12 동호님 지시 — 비서는 “자연아·자연화”라고 부르면 나오고,
     “들어가·숨어”라고 하거나 ✕ 를 눌러야만 들어갑니다. 스스로 접히지 않습니다.
     · 호출어는 마이크를 한 번이라도 허용한 손님에게만 듣습니다(권한·배터리 보호).
     · 패널이 닫혀 있을 때만 호출어를 듣고, 열리면 기존 음성 대화가 그대로 이어집니다.
     ══════════════════════════════════════════════════════════════════ */
  function flatText(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function isWakePhrase(v) {
    const f = flatText(v).replace(/[\s,.!?~·\-\u201c\u201d\u2018\u2019"']/g, '');
    return !!f && /(자연아|자연화|자연야|자연이|자여나|자현아|비서야|비서아|비서나와|비서불러|비서소환)/.test(f);
  }
  function isHidePhrase(v) {
    const t = flatText(v);
    if (!t) return false;
    /* “음악 꺼·주소 들어가·기록 저장”처럼 다른 대상에 쓰인 말은 걸러냅니다. */
    if (/(음악|노래|곡|라디오|소리|볼륨|음량|주소|매물|물건|리포트|기록|자료|저장|인쇄|결제|가입|조회|로그인)/.test(t)) return false;
    const f = t.replace(/[\s,.!?~·\-\u201c\u201d\u2018\u2019"']/g, '');
    if (!f || f.length > 24) return false;
    return /(들어가|들어가라|들어가줘|들어가주세요|들어가세요|숨어|숨어라|숨어줘|닫아|닫아라|닫아줘|꺼져|사라져|접어|접어라|내려가|비서닫|비서숨|비서꺼|잘있어)/.test(f);
  }
  function stripWake(v) {
    return flatText(v).replace(/^[\s,.!?~]*(자연아|자연화|자연야|자연이|자여나|자현아|비서야|비서아)[\s,.!?~]*/, '').trim();
  }
  const WK = { rec: null, timer: null, denied: false };
  function voiceEnabled() { try { return localStorage.getItem('llano.voice.on') === '1'; } catch (e) { return false; } }
  function voiceMark() { try { localStorage.setItem('llano.voice.on', '1'); } catch (e) {} }
  function wakeStop() {
    clearTimeout(WK.timer); WK.timer = null;
    if (WK.rec) { const r = WK.rec; WK.rec = null; try { r.abort(); } catch (e) {} }
  }
  function wakeStart() {
    if (TXT_ONLY || !SR || WK.rec || st.open || WK.denied || !voiceEnabled()) return;
    let rec;
    try { rec = new SR(); } catch (e) { return; }
    rec.lang = SR_LANG(); rec.continuous = true; rec.interimResults = false; rec.maxAlternatives = 1;
    WK.rec = rec;
    rec.onresult = (ev) => {
      let fin = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const r = ev.results[i];
        if (r.isFinal) fin += (r[0] && r[0].transcript) || '';
      }
      const t = flatText(fin);
      if (!t || !isWakePhrase(t)) return;
      wakeStop();
      onHeard(t);
    };
    rec.onerror = (ev) => {
      const er = ev && ev.error;
      if (WK.rec === rec) WK.rec = null;
      if (er === 'aborted') return;
      if (er === 'not-allowed' || er === 'service-not-allowed') { WK.denied = true; return; }
      WK.timer = setTimeout(() => { if (!st.open) wakeStart(); }, 2600);
    };
    rec.onend = () => {
      if (WK.rec === rec) WK.rec = null;
      WK.timer = setTimeout(() => { if (!st.open) wakeStart(); }, 1200);
    };
    try { rec.start(); } catch (e) { WK.rec = null; }
  }
  function bootWake() {
    if (TXT_ONLY || !SR) return;
    if (voiceEnabled()) { wakeStart(); return; }
    try {
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'microphone' }).then((p) => {
          if (p && p.state === 'granted') { voiceMark(); wakeStart(); }
        }).catch(() => {});
      }
    } catch (e) {}
  }
  /* 손님이 한 말 한 마디 — 호출어·수납·질문을 한 곳에서 가릅니다 */
  function studioOpen() {
    try { return !!(global.LLANO_STUDIO && global.LLANO_STUDIO.state && global.LLANO_STUDIO.state().opened); } catch (e) { return false; }
  }
  function openPrimary(silent) {
    /* 라노 첫 화면의 주 비서는 누끼 실장님(스튜디오)입니다 — “자연아”로 부르면 그분이 나옵니다. */
    try { if (global.LLANO_STUDIO && global.LLANO_STUDIO.open) { global.LLANO_STUDIO.open({ silentGreet: !!silent }); return; } } catch (e) {}
    open();
  }
  function onHeard(raw) {
    const t = flatText(raw);
    if (!t) return;
    if (isHidePhrase(t)) { hideByVoice(); return; }
    if (isWakePhrase(t)) {
      const rest = stripWake(t);
      if (!st.open && !studioOpen()) openPrimary(false);
      if (st.open && rest && rest.length > 1 && !isWakePhrase(rest)) setTimeout(() => { try { handle(rest, 'voice'); } catch (e) {} }, 450);
      return;
    }
    if (st.open) { try { handle(t, 'voice'); } catch (e) {} }
  }
  function hideByVoice() {
    if (st.open) { try { stopSpeaking(); } catch (e) {} close(); return; }
    if (studioOpen()) { try { global.LLANO_STUDIO.close(); } catch (e) {} setTimeout(() => { try { wakeStart(); } catch (e) {} }, 500); return; }
    wakeStart();
  }

  function open() {
    const panel = $('#llvaRoot');
    const fab = $('#llvaFab');
    if (!panel) return;
    if (st.open) { close(); return; }
    wakeStop();
    st.open = true;
    panel.classList.add('open', 'llva-enter');
    panel.style.display = 'flex';
    if (fab) {
      if (fab.classList.contains('llva-inbar')) fab.classList.add('on');
      else fab.style.display = 'none';
    }
    try { layout(); } catch (e) {}
    setTimeout(() => panel.classList.remove('llva-enter'), 260);
    if (TXT_ONLY) {
      /* 경량 텍스트 모드 — 음성 세션도 자동 재생도 없이 글 인사 한 줄만 */
      st.convo = false;
      if (!st.started) { st.started = true; }
      try { const inp = $('#llvaInput'); if (inp) setTimeout(() => inp.focus(), 200); } catch (e) {}
      return;
    }
    if (!st.started) {
      st.started = true;
      st.convo = true;
      const hello = A('hello');
      if (rtSupported()) {
        setStatus('conn', A('conn'), '');
        addAI(esc(A('connNote')));
        try {
          const rows = $('#llvaBody').querySelectorAll('.llva-row.ai');
          RT.pendingEl = rows[rows.length - 1] || null;
        } catch (e) {}
        rtStart().then((ok) => {
          if (ok) return;
          rtFallbackNote();
          addAI(hello);
          speak(hello, { onDone: () => { st.convo = true; scheduleListen(200); } });
        });
      } else {
        addAI(hello);
        speak(hello, { onDone: () => { st.convo = true; scheduleListen(200); } });
      }
    } else if (RT.on) {
      st.convo = true;
      setStatus('lis');
    } else {
      st.convo = true;
      scheduleListen(120);
    }
  }

  function close() {
    st.open = false;
    const panel = $('#llvaRoot');
    const fab = $('#llvaFab');
    if (panel) { panel.classList.remove('open'); panel.style.display = 'none'; }
    if (fab) { fab.classList.remove('on'); fab.style.display = ''; }
    st.convo = false;
    if (RT.on || RT.connecting) rtStop();
    stopListening();
    stopSpeaking();
    /* 2026-12-12 — 들어간 뒤에도 “자연아”로 다시 부를 수 있게 호출어 대기를 다시 켭니다 */
    setTimeout(() => { try { wakeStart(); } catch (e) {} }, 400);
  }

  /* --------------------------------------------------------------- 시작 */
  /* 라노 홈·분석기는 viewport width=1200 으로 데스크톱 화면을 통째로 보여 줍니다.
     휴대폰에서는 1200px 레이아웃이 화면 폭에 맞춰 축소되므로,
     비서 패널은 그 배율만큼 확대해 실제 화면에서 읽을 수 있는 크기로 맞춥니다. */
  function viewScale() {
    try {
      const iw = window.innerWidth || 1200;
      const sw = (window.screen && (window.screen.width || window.screen.availWidth)) || iw;
      const touch = (navigator.maxTouchPoints || 0) > 0;
      if (touch && sw > 0 && iw > sw * 1.25) return Math.min(3.4, iw / sw);
    } catch (e) {}
    return 1;
  }

  function layout() {
    const vh = window.innerHeight || 800;
    const z = viewScale();
    const narrow = (window.innerWidth || 1200) / z <= 620;
    const s = document.documentElement.style;
    s.setProperty('--llva-z', String(z));
    s.setProperty('--llva-r', (narrow ? 14 : 20) * z + 'px');
    /* 2026-12-09 : 세 버튼이 페이지 상단 띠로 올라갔으므로 패널도 그 아래(오른쪽 위)에서 열립니다.
       띠는 헤더와 함께 sticky 라 스크롤해도 위치가 같습니다. */
    const bar = document.querySelector('#x4Toolbar');
    let topPx = narrow ? 84 : 104;
    if (bar) {
      const r = bar.getBoundingClientRect();
      if (r && r.bottom) topPx = r.bottom + 10;
    }
    s.setProperty('--llva-panel-t', Math.round(topPx) + 'px');
    s.setProperty('--llva-solo-t', Math.round(topPx) + 'px');
    const availW = (window.innerWidth - 2 * (narrow ? 14 : 20) * z) / z;
    const availH = (vh - topPx - 14) / z;
    const w = Math.min(420, Math.max(300, Math.min(390, availW)));
    const h = Math.max(260, Math.min(620, availH));
    s.setProperty('--llva-panel-h', h + 'px');
    const panel = $('#llvaRoot');
    if (panel) { panel.style.width = w + 'px'; panel.style.maxWidth = 'none'; }
  }

  /* 상단 띠(현장 임장 모드 · 말로 찾기와 한 줄)의 AI 음성 비서 자리로 버튼을 옮깁니다. */
  function mountFab(fab) {
    const slot = document.getElementById('x4VoiceSlot') || document.getElementById('x4Toolbar');
    if (slot) { fab.classList.add('llva-inbar'); slot.appendChild(fab); return; }
    fab.classList.add('llva-solo');
    document.body.appendChild(fab);
  }

  function boot() {
    build();
    try { renderMicBtn(); } catch (e) {}
    try { refreshVoice(); } catch (e) {}
    try { bootWake(); } catch (e) {}
    layout();
    setTimeout(layout, 700);
    setTimeout(layout, 1800);
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', () => setTimeout(layout, 250));
    if (!SR && !rtSupported()) note('이 브라우저는 음성 인식을 지원하지 않습니다. <b>아래 입력창에 글로 물어보셔도 똑같이 답해 드립니다.</b>');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.LLANO_VOICE = {
    open: open, close: close, start: () => { if (!st.open) open(); else startConvo(); },
    ask: (q) => { if (!st.open) open(); setTimeout(() => handle(q, 'api'), 120); },
    heard: onHeard, wake: wakeStart, hide: hideByVoice,
    isOpen: () => !!st.open, isWake: isWakePhrase, isHide: isHidePhrase,
    end: endConvo, bargeIn: bargeIn, state: st,
    get voiceName() { return st.voiceName; },
    supported: !!(SR || rtSupported()),
    rt: { start: rtStart, stop: rtStop, ask: rtAskText, state: RT, supported: rtSupported, selftest: rtSelftest, fallbackNote: rtFallbackNote }
  };
})(typeof window !== 'undefined' ? window : globalThis);
