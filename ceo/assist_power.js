/* ══════════════════════════════════════════════════════════════════════════
   라노 CEO 관제실 · 🎙️ 비서 ON / 🔇 비서 OFF  (assist_power.js · 2026-12-13)
   대표님 지시 — "비서 온오프 좀 해줘. 필요 없을 때 자꾸 불러들이니까."

   · 부르는 버튼(폰: 하단 「자연아 부르기」 / PC: 오른쪽 아래 알약) 바로 위에
     캡슐 스위치 「🎙️ 비서 ON」 / 「🔇 비서 OFF (꺼짐)」 하나를 둡니다.
   · 끄면 그 자리에서 ① 실시간 음성(WebRTC) 연결 ② 상시 호출어 감지(SpeechRecognition)
     ③ 마이크 입력이 모두 꺼지고, 함교의 비서 아바타·호출어 대기가 사라집니다.
   · 상태는 localStorage('ceo.assist.v1')에 저장되어 새로고침해도 그대로입니다.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var KEY = 'ceo.assist.v1';
  var btn = null, applied = null;

  function core() { return window.__ceoAssistCore || null; }
  function isOn() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function store(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} }

  function setAttr(on) {
    try { document.documentElement.setAttribute('data-assist', on ? 'on' : 'off'); } catch (e) {}
  }

  /* ── 글자 바꾸기 ───────────────────────────────────────────── */
  function label(el, txt, aria) {
    if (!el) return;
    if (el.textContent !== txt) el.textContent = txt;
    if (aria) el.setAttribute('aria-label', aria);
  }
  function paintLabels(on) {
    var vb = document.getElementById('btnVoiceBottom');
    if (vb) {
      label(vb.querySelector('.vb-tx b'), on ? '자연아 부르기' : '비서 OFF (꺼짐)');
      label(vb.querySelector('.vb-tx i'), on ? '비서 자연이 나옵니다 · 말로 시키세요' : '눌러서 비서 켜기 · 누르면 바로 켜집니다');
      var ic = vb.querySelector('.vb-ic'); if (ic) ic.textContent = on ? '🌿' : '🔇';
      var go = vb.querySelector('.vb-go'); if (go) go.textContent = on ? '말하기' : '켜기';
      vb.setAttribute('aria-label', on ? '자연아 부르기 · 비서 자연이 나옵니다' : '비서가 꺼져 있습니다 · 누르면 비서를 켭니다');
    }
    var fab = document.getElementById('assistFab');
    if (fab) {
      label(fab.querySelector('.af-tx b'), on ? '자연아' : '🔇 비서');
      label(fab.querySelector('.af-tx i'), on ? '부르기' : '꺼짐 · 눌러 켜기');
      fab.setAttribute('aria-label', on ? '자연아 부르기 · 비서 자연이 나옵니다' : '비서가 꺼져 있습니다 · 누르면 비서를 켭니다');
      fab.setAttribute('title', on ? '자연 부르기 · “자연아”라고 말해도 나옵니다' : '비서가 꺼져 있습니다 · 누르면 켜집니다');
    }
    var said = document.getElementById('cpkSaid');
    if (said) said.textContent = on ? '자연아 부르기 · 말로 시키세요' : '🔇 비서 꺼짐 · 오른쪽 비서 스위치로 켜기';
  }

  /* ── 캡슐 스위치 ───────────────────────────────────────────── */
  function paintBtn(on) {
    if (!btn) return;
    btn.classList.toggle('on', on);
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '비서 켜짐 · 눌러서 끄기' : '비서 꺼짐 · 눌러서 켜기');
    btn.setAttribute('title', on ? '🎙️ 비서 ON · 누르면 비서를 완전히 끕니다' : '🔇 비서 OFF · 누르면 다시 켜집니다');
    btn.innerHTML = '';
    var k = document.createElement('i'); k.className = 'k'; k.setAttribute('aria-hidden', 'true');
    btn.appendChild(k);
    btn.appendChild(document.createTextNode(on ? '🎙️ 비서 ON' : '🔇 비서 OFF (꺼짐)'));
  }

  function build() {
    if (btn) return true;
    var host = document.getElementById('assistFab') || document.getElementById('btnVoiceBottom');
    var anchor = host ? host.parentNode : document.body;
    if (!anchor) return false;
    btn = document.createElement('button');
    btn.id = 'assistPow';
    btn.className = 'apow';
    btn.type = 'button';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      set(!isOn(), true);
    });
    anchor.appendChild(btn);
    return true;
  }

  /* ── 켜기 / 끄기 ───────────────────────────────────────────── */
  function set(on, toastIt) {
    on = !!on;
    store(on);
    setAttr(on);
    paintBtn(on);
    paintLabels(on);
    var c = core();
    if (c) {
      try {
        if (!on && c.stop) c.stop();          /* WebRTC·호출어·마이크 즉시 정지 */
        if (on && c.startWake) c.startWake(); /* 켜면 호출어 대기 복귀 */
      } catch (e) {}
    }
    applied = on;
    if (toastIt) {
      try {
        if (window.__ceoToast) window.__ceoToast(on ? '🎙️ 비서를 켰습니다 · “자연아”라고 부르면 나옵니다'
                                                     : '🔇 비서를 껐습니다 · 부를 때까지 조용히 있습니다', !on);
      } catch (e) {}
    }
    try { window.dispatchEvent(new CustomEvent('ceo-assist-power', { detail: { on: on } })); } catch (e) {}
    return on;
  }

  function boot() {
    /* 아바타·버튼이 나중에 그려져도 상태가 유지되게 두 번 확인합니다 */
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (build() || tries > 40) clearInterval(t);
      paintLabels(isOn());
      paintBtn(isOn());
    }, 300);
    build();
    setAttr(isOn());
    paintBtn(isOn());
    paintLabels(isOn());
    if (!isOn()) {
      var c = core();
      if (c && c.stop) { try { c.stop(); } catch (e) {} }
    }
  }

  /* 부르는 버튼을 눌렀는데 꺼져 있으면 — 오류 없이 '켜고 열기'로 이어 줍니다 */
  window.addEventListener('ceo-assist-on-request', function () {
    if (isOn()) return;
    set(true, true);
    setTimeout(function () {
      try { if (window.__ceoOpenVoice) window.__ceoOpenVoice(); } catch (e) {}
    }, 260);
  });

  /* 📺 TV 를 보는 동안(폰)에는 스위치가 TV 채널줄 맨 끝으로 들어가 영상 위에 걸치지 않습니다 */
  window.addEventListener('ceo-sattv', function (e) {
    var on = !!(e.detail && e.detail.open);
    if (!btn) build();
    if (!btn) return;
    var hd = document.querySelector('#satTv .sattv-hd');
    var phone = false;
    try { phone = window.matchMedia('(max-width:900px)').matches; } catch (x) {}
    if (on && phone && hd) {
      hd.insertBefore(btn, hd.firstChild);
      btn.classList.add('inchip');
    } else if (btn.classList.contains('inchip') && (!on || !phone)) {
      document.body.appendChild(btn);
      btn.classList.remove('inchip');
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__ceoAssistPower = {
    isOn: isOn,
    set: function (on) { return set(!!on, true); },
    state: function () {
      var c = core();
      return {
        on: isOn(), stored: (function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } })(),
        core: (c && c.state) ? (function () { try { return c.state(); } catch (e) { return null; } })() : null
      };
    }
  };
})();
