(function () {
  if (document.getElementById('llTopUtils')) return;

  function ensureBar() {
    var topbar = document.getElementById('publicTopbar');
    if (!topbar) return null;
    var bar = document.createElement('div');
    bar.id = 'llTopUtils';
    bar.className = 'll-top-utils';
    bar.innerHTML =
      '<div class="wrap">' +
        '<div class="ll-ut-l">' +
          '<span class="ll-ut-pill" id="llUtClock">🕐 --:--</span>' +
          '<span class="ll-ut-pill" id="llUtWx">☀️ 서울 날씨 불러오는 중…</span>' +
        '</div>' +
        '<div class="ll-ut-r">' +
          '<button type="button" class="ll-ut-btn" id="llUtMusic" aria-pressed="false">🎵 음악 듣기</button>' +
          '<button type="button" class="ll-ut-btn" id="llUtRadio" aria-pressed="false">📻 라디오</button>' +
          '<button type="button" class="ll-ut-btn" id="llUtVoice">🎙️ 음성 검색</button>' +
        '</div>' +
      '</div>' +
      '<div id="llRadioPop" style="display:none;background:#fff;border-top:1px solid #CBD5E1;padding:8px 0">' +
        '<div class="wrap" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<b style="font-size:12.5px;color:#0F172A">📻 바로 듣기:</b>' +
            '<button type="button" class="ll-ut-btn" data-llst="piano">🎹 잔잔한 피아노</button>' +
            '<button type="button" class="ll-ut-btn" data-llst="cbs">🎵 CBS 음악FM 93.9</button>' +
            '<button type="button" class="ll-ut-btn" data-llst="kbs">🎻 KBS 클래식FM</button>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            '<span id="llRadioStatus" style="font-size:12px;color:#475569">채널을 선택하면 바로 재생됩니다</span>' +
            '<button type="button" class="ll-ut-btn" id="llRadioStop">⏹ 정지</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    topbar.parentNode.insertBefore(bar, topbar);
    return bar;
  }

  function startClock() {
    var el = document.getElementById('llUtClock');
    if (!el) return;
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    function tick() {
      var d = new Date();
      var m = String(d.getMonth() + 1).padStart(2, '0');
      var day = String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      el.textContent = '🕐 ' + m + '.' + day + '(' + days[d.getDay()] + ') ' + hh + ':' + mm;
    }
    tick();
    setInterval(tick, 15000);
  }

  function loadWeather() {
    var el = document.getElementById('llUtWx');
    if (!el) return;
    fetch('https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,weather_code&timezone=Asia%2FSeoul')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var c = j && j.current;
        if (!c) return;
        var code = Number(c.weather_code || 0);
        var ico = code === 0 ? '☀️' : code < 4 ? '⛅' : code < 60 ? '☁️' : code < 80 ? '🌧️' : '❄️';
        var label = code === 0 ? '맑음' : code < 4 ? '구름조금' : code < 60 ? '흐림' : code < 80 ? '비' : '눈';
        el.textContent = ico + ' 서울 ' + Math.round(c.temperature_2m) + '°C · ' + label;
      })
      .catch(function () {
        el.textContent = '☀️ 서울 실시간 날씨';
      });
  }

  function initAudio() {
    var musicBtn = document.getElementById('llUtMusic');
    var radioBtn = document.getElementById('llUtRadio');
    var pop = document.getElementById('llRadioPop');
    var statusEl = document.getElementById('llRadioStatus');
    var stopBtn = document.getElementById('llRadioStop');
    if (!musicBtn) return;

    var ctx = null, timer = null, playingPiano = false;
    var audioEl = new Audio();
    audioEl.preload = 'none';
    var chords = [
      [261.63, 329.63, 392.00, 493.88],
      [220.00, 261.63, 329.63, 392.00],
      [174.61, 220.00, 261.63, 349.23],
      [196.00, 246.94, 293.66, 392.00]
    ];
    var step = 0;

    function playChord() {
      if (!ctx || !playingPiano) return;
      var notes = chords[step % chords.length];
      step++;
      notes.forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        var t0 = ctx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.028, t0 + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 2.2);
      });
    }

    function stopAll() {
      playingPiano = false;
      if (timer) { clearInterval(timer); timer = null; }
      try { audioEl.pause(); audioEl.src = ''; } catch (e) {}
      musicBtn.textContent = '🎵 음악 듣기';
      musicBtn.classList.remove('is-on');
      musicBtn.setAttribute('aria-pressed', 'false');
      if (statusEl) statusEl.textContent = '정지됨 · 채널을 선택하면 바로 재생됩니다';
    }

    function startPiano() {
      stopAll();
      playingPiano = true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!ctx && AC) ctx = new AC();
        if (ctx && ctx.state === 'suspended') ctx.resume();
        playChord();
        timer = setInterval(playChord, 2200);
      } catch (e) {}
      musicBtn.textContent = '🎵 음악 재생중 (끄기)';
      musicBtn.classList.add('is-on');
      musicBtn.setAttribute('aria-pressed', 'true');
      if (statusEl) statusEl.textContent = '🎹 잔잔한 피아노 연주 재생 중';
    }

    function startStream(name, url) {
      stopAll();
      if (statusEl) statusEl.textContent = name + ' 연결 중…';
      audioEl.src = url;
      audioEl.play().then(function () {
        if (statusEl) statusEl.textContent = '📻 ' + name + ' 생방송 재생 중';
        musicBtn.textContent = '🎵 ' + name + ' (끄기)';
        musicBtn.classList.add('is-on');
      }).catch(function () {
        if (statusEl) statusEl.textContent = '⚠️ 브라우저 정책으로 피아노 연주로 전환합니다';
        setTimeout(startPiano, 600);
      });
    }

    musicBtn.addEventListener('click', function () {
      if (playingPiano || !audioEl.paused) stopAll();
      else startPiano();
    });

    if (radioBtn && pop) {
      radioBtn.addEventListener('click', function () {
        var open = pop.style.display === 'none';
        pop.style.display = open ? 'block' : 'none';
        radioBtn.classList.toggle('is-on', open);
      });
      Array.prototype.forEach.call(pop.querySelectorAll('[data-llst]'), function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-llst');
          if (k === 'piano') startPiano();
          else if (k === 'cbs') startStream('CBS 음악FM 93.9', 'https://aac.cbs.co.kr/cbs939/_definst_/cbs939.stream/playlist.m3u8');
          else if (k === 'kbs') startStream('KBS 클래식FM', 'https://cfpwwwapi.kbs.co.kr/api/v1/landing/live/channel_code/24');
        });
      });
      if (stopBtn) stopBtn.addEventListener('click', stopAll);
    }
  }

  function initVoice() {
    var btn = document.getElementById('llUtVoice');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        var q = prompt('음성 인식이 지원되지 않는 브라우저입니다. 검색할 주소나 사건번호를 입력해 주세요.');
        if (q && q.trim()) applyQuery(q.trim());
        return;
      }
      var rec = new SR();
      rec.lang = 'ko-KR';
      rec.interimResults = false;
      btn.textContent = '🎙️ 듣는 중…';
      btn.classList.add('is-on');
      rec.onresult = function (ev) {
        var text = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
        if (text.trim()) applyQuery(text.trim());
      };
      rec.onerror = function () {
        btn.textContent = '🎙️ 음성 검색';
        btn.classList.remove('is-on');
      };
      rec.onend = function () {
        btn.textContent = '🎙️ 음성 검색';
        btn.classList.remove('is-on');
      };
      rec.start();
    });

    function applyQuery(q) {
      var isCase = /타경|경매/.test(q);
      if (isCase) {
        var ct = document.querySelector('[data-aotab="case"]');
        if (ct) ct.click();
        var ci = document.getElementById('aoCaseQ');
        if (ci) { ci.value = q.replace(/\s+/g, ''); }
        var cg = document.getElementById('aoCaseGo');
        if (cg) cg.click();
      } else {
        var at = document.querySelector('[data-aotab="addr"]');
        if (at) at.click();
        var hi = document.getElementById('hubQ');
        if (hi) hi.value = q;
        var hg = document.getElementById('hubGo');
        if (hg) hg.click();
      }
    }
  }

  if (ensureBar()) {
    startClock();
    loadWeather();
    initAudio();
    initVoice();
  }
})();
