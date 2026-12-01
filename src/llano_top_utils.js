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
          '<button type="button" class="ll-ut-btn" id="llUtVoice">🎙️ 음성 검색</button>' +
          '<a class="ll-ut-btn" href="./analyzer.html#music" target="_blank" rel="noopener">📻 라디오·전체</a>' +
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

  function initMusic() {
    var btn = document.getElementById('llUtMusic');
    if (!btn) return;
    var ctx = null, timer = null, playing = false;
    var notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63];
    var idx = 0;

    function playStep() {
      if (!ctx || !playing) return;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[idx % notes.length];
      idx++;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.15);
    }

    btn.addEventListener('click', function () {
      playing = !playing;
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      if (playing) {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!ctx && AC) ctx = new AC();
          if (ctx && ctx.state === 'suspended') ctx.resume();
          playStep();
          timer = setInterval(playStep, 1200);
        } catch (e) {}
        btn.textContent = '🎵 음악 재생중 (끄기)';
        btn.classList.add('is-on');
      } else {
        if (timer) { clearInterval(timer); timer = null; }
        btn.textContent = '🎵 음악 듣기';
        btn.classList.remove('is-on');
      }
    });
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
    initMusic();
    initVoice();
  }
})();
