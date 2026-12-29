/* =============================================================================
   LLANO — 다국어(한국어 · English · 日本語 · 中文) + 현지 조건(시간대·날짜·통화·면적) 런타임
   2026-12-14 · index.html · analyzer.html 공용

   · 처음 방문: 브라우저 언어 감지 → ?lang= → localStorage 순서로 언어를 정합니다.
   · 상단 고정 바(KO | EN | JA | 中文)에서 언제든 바꿀 수 있고, 고른 언어는 기억합니다.
   · 화면 문장은 사전(src/llano_i18n_dict.js)이 그대로 바꿔 넣고, JS가 나중에 그리는
     문장은 사전에 있는 것만, 나머지는 용어·숫자 규칙으로 처리합니다.
   · 현지 조건: 통화 참고 환산 · 면적(㎡ ↔ 평 ↔ sq ft) · 날짜/시간(방문자 시간대 + KST).
     결제 금액은 언제나 원화(KRW) 기준이며, 환산값은 '참고'임을 화면에 함께 적습니다.
   ============================================================================= */
(function () {
  'use strict';
  if (window.LLANO_I18N) return;

  var LANGS = ['ko', 'en', 'ja', 'zh'];
  var HKEY = 'llano.lang';
  var D = window.LLANO_I18N_DICT || {};        // {한국어: {en, ja, zh}}
  var ATTRS = window.LLANO_I18N_ATTR || {};    // title·placeholder 등 속성값 사전
  for (var _ak in ATTRS) { if (ATTRS.hasOwnProperty(_ak) && !D[_ak]) D[_ak] = ATTRS[_ak]; }
  var META = window.LLANO_I18N_META || {};     // 언어별 title / description
  var TERMS = window.LLANO_I18N_TERMS || {};   // 언어별 [정규식, 바꿀말] 목록
  var FX = window.LLANO_I18N_FX || { asOf: '', source: '', krwPer: { USD: 1380, JPY: 8.9, CNY: 190 } };

  var HANG = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;
  var INLINE = { B: 1, EM: 1, I: 1, SMALL: 1, STRONG: 1, BR: 1, CODE: 1, U: 1, MARK: 1, SUP: 1, SUB: 1, CITE: 1, TIME: 1, ABBR: 1, Q: 1, SPAN: 1, S: 1, DEL: 1, INS: 1, WBR: 1 };
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, SVG: 1, PATH: 1, G: 1, CIRCLE: 1, TEXT: 1, LINE: 1, TITLE: 1, HEAD: 1, META: 1, LINK: 1, IFRAME: 1, CANVAS: 1, VIDEO: 1, AUDIO: 1 };
  var SKIPID = { adminView: 1, adminGate: 1, adminRoot: 1, langsw: 1, locPanel: 1, instToast: 1, lockToast: 1, qChip: 1, reportBody: 1, receiptBody: 1, docPaper: 1 };
  var AK = ['title', 'placeholder', 'aria-label', 'alt', 'data-t', 'data-c'];

  var lang = 'ko';
  var blocks = [], attrs = [], navs = [];
  var missCount = 0;
  var translated = new WeakSet();

  /* ── 언어별 기본 현지 조건 ─────────────────────────────────────────── */
  var LOCALE = {
    ko: { html: 'ko', intl: 'ko-KR', cur: 'KRW', area: 'pyeong', date: 'ko' },
    en: { html: 'en', intl: 'en-US', cur: 'USD', area: 'sqft',   date: 'en' },
    ja: { html: 'ja', intl: 'ja-JP', cur: 'JPY', area: 'tsubo',  date: 'ja' },
    zh: { html: 'zh-Hans', intl: 'zh-CN', cur: 'CNY', area: 'sqft', date: 'zh' }
  };
  function visitorTZ() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul'; } catch (e) { return 'Asia/Seoul'; }
  }

  /* ── 숫자·금액·면적·날짜 ──────────────────────────────────────────── */
  function stripTags(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ''); }

  /* '1억 1,270만' · '4억' · '6,426만' · '19,000원' → 원(KRW) 숫자 */
  function parseKRW(text) {
    var s = String(text || '').replace(/\s+/g, '');
    var m = s.match(/(\d+(?:\.\d+)?)\s*억(?:\s*(\d{1,5}(?:,\d{3})*)\s*만)?/);
    if (m) {
      var eok = Number(m[1].replace(/,/g, '')) * 1e8;
      var man = m[2] ? Number(m[2].replace(/,/g, '')) * 1e4 : 0;
      return eok + man;
    }
    m = s.match(/(\d{1,5}(?:,\d{3})*)\s*만(?:원)?/);
    if (m) return Number(m[1].replace(/,/g, '')) * 1e4;
    m = s.match(/(\d[\d,]{2,})\s*원/);
    if (m) return Number(m[1].replace(/,/g, ''));
    return null;
  }

  function nf(n, digits) {
    try { return Number(n).toLocaleString(LOCALE[lang].intl, { maximumFractionDigits: digits == null ? 0 : digits, minimumFractionDigits: 0 }); }
    catch (e) { return String(Math.round(n)); }
  }

  /* 원화 금액 → 언어에 맞춘 표기. 기준은 언제나 원화, 환산은 '참고'. */
  function money(krw, opt) {
    opt = opt || {};
    if (krw == null || !isFinite(krw)) return '';
    var L = LOCALE[lang];
    var eok = krw / 1e8, man = krw / 1e4;
    var base;
    if (L.cur === 'KRW') {
      if (krw >= 1e8) base = (Math.round(eok * 10) / 10) + '억 원';
      else if (krw >= 1e4) base = nf(Math.round(man)) + '만 원';
      else base = nf(krw) + '원';
      if (krw >= 1e8 && Math.abs(eok - Math.round(eok)) > 0.05) base = nf(Math.round(eok * 100) / 100, 2) + '억 원';
      return base;
    }
    var rate = FX.krwPer[L.cur] || 1;
    var conv = krw / rate;
    var unit = L.cur === 'USD' ? '$' : L.cur === 'JPY' ? '¥' : 'CN¥';
    var shown;
    if (L.cur === 'JPY') {
      shown = conv >= 1e8 ? (Math.round(conv / 1e6) / 100) + '億' : conv >= 1e4 ? nf(Math.round(conv / 1e4)) + '万' : nf(Math.round(conv));
    } else {
      shown = conv >= 1e6 ? (Math.round(conv / 1e5) / 10) + 'M' : conv >= 1e3 ? nf(Math.round(conv / 1e3)) + 'K' : nf(Math.round(conv));
    }
    var krwTxt;
    if (lang === 'en') krwTxt = krw >= 1e6 ? '₩' + (Math.round(krw / 1e5) / 10) + 'M' : '₩' + nf(Math.round(krw / 1e3)) + 'K';
    else krwTxt = krw >= 1e8 ? '₩' + (Math.round(krw / 1e6) / 100) + (lang === 'zh' ? '亿' : '億') : '₩' + nf(Math.round(man)) + '万';
    if (opt.krwOnly) return krwTxt;
    var mark = opt.noBase ? '' : krwTxt + ' · ';
    return mark + '≈ ' + unit + shown;
  }

  /* ㎡ → 평 / 제곱피트 */
  function area(m2) {
    if (m2 == null || !isFinite(m2) || m2 <= 0) return '';
    var L = LOCALE[lang];
    var m = Math.round(m2 * 100) / 100;
    if (lang === 'ko') return nf(m, 2) + '㎡ (' + (Math.round(m2 / 3.305785 * 10) / 10) + '평)';
    if (lang === 'ja') return nf(m, 2) + '㎡（' + (Math.round(m2 / 3.305785 * 10) / 10) + '坪）';
    return nf(m, 2) + '㎡ (' + nf(Math.round(m2 * 10.7639)) + ' sq ft)';
  }

  function date(d) {
    var dt = (d instanceof Date) ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    try {
      return dt.toLocaleDateString(LOCALE[lang].intl, { year: 'numeric', month: lang === 'ko' ? 'numeric' : 'short', day: 'numeric', weekday: 'short' });
    } catch (e) { return dt.toISOString().slice(0, 10); }
  }

  /* 라노는 한국 서비스 — 한국 시간(KST)과 방문자 현지 시간을 함께 보여 줍니다. */
  function timeBoth(d) {
    var dt = (d instanceof Date) ? d : new Date(d || Date.now());
    var out = { kst: '', local: '', tz: visitorTZ() };
    try { out.kst = dt.toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) {}
    try { out.local = dt.toLocaleTimeString(LOCALE[lang].intl, { timeZone: out.tz, hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) {}
    return out;
  }

  /* ── 사전 찾기 ───────────────────────────────────────────────────── */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function t(key, vars) {
    var k = norm(key);
    if (lang === 'ko') return k;
    var rec = D[k];
    var out = (rec && rec[lang]) || null;
    if (out == null) { missCount++; return k; }
    if (vars) for (var v in vars) if (Object.prototype.hasOwnProperty.call(vars, v)) out = out.split('{' + v + '}').join(vars[v]);
    return out;
  }

  /* JS가 나중에 넣은 한국어 문장 — 사전에 있으면 바꾼다 */
  function tText(txt) {
    var k = norm(txt);
    if (!k || lang === 'ko' || !HANG.test(k)) return null;
    var rec = D[k];
    return (rec && rec[lang]) || null;
  }

  /* ── 블록 수집 (group/index.html 과 같은 규칙) ─────────────────────── */
  function hasHangul(s) { return HANG.test(s || ''); }
  function boundaryDesc(el) {
    var kids = el.querySelectorAll('*');
    for (var i = 0; i < kids.length; i++) {
      var d = kids[i];
      if (SKIP[d.tagName] || INLINE[d.tagName]) continue;
      if (hasHangul(d.textContent)) return true;
    }
    return false;
  }
  function collect(el, out) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (SKIP[c.tagName]) continue;
      if (SKIPID[c.id]) { if (boundaryDesc(c)) collect(c, out); continue; }
      if (c.hasAttribute && c.hasAttribute('data-i18n-skip')) continue;
      var t2 = norm(c.textContent);
      if (!t2 || !hasHangul(t2)) continue;
      if (!boundaryDesc(c)) out.push({ el: c, key: t2, html: c.innerHTML });
      else collect(c, out);
    }
  }
  function collectAttrs() {
    var all = document.querySelectorAll('[title],[placeholder],[aria-label],[alt],[data-t],[data-c]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], o = {}, any = false;
      if (el.closest && el.closest('#adminView,#langsw,#locPanel')) continue;
      for (var j = 0; j < AK.length; j++) {
        var v = el.getAttribute(AK[j]);
        if (v && hasHangul(v)) { o[AK[j]] = v; any = true; }
      }
      if (any) attrs.push({ el: el, ko: o });
    }
  }

  /* ── 사전으로 화면 바꾸기 ───────────────────────────────────────────
     주의: innerHTML 을 통째로 바꾸면 그 안의 버튼·링크 이벤트가 사라집니다.
     그래서 안쪽에 조작 요소가 있으면 '문자 노드만' 갈아 끼웁니다. */
  var LIVE_RE = 'button,a,input,select,textarea,label,[onclick],[data-pwa-install],[data-q],[data-bp],[role="tab"]';
  function setBlockHTML(el, html) {
    if (!el.querySelector || !el.querySelector(LIVE_RE)) { if (el.innerHTML !== html) el.innerHTML = html; return; }
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    var src = tpl.content, ko = [], en = [];
    (function pick(root, out) {
      for (var i = 0; i < root.childNodes.length; i++) {
        var nd = root.childNodes[i];
        if (nd.nodeType === 3) out.push(nd);
        else if (nd.nodeType === 1) pick(nd, out);
      }
    })(src, en);
    (function pick2(root, out) {
      for (var i = 0; i < root.childNodes.length; i++) {
        var nd = root.childNodes[i];
        if (nd.nodeType === 3) out.push(nd);
        else if (nd.nodeType === 1) pick2(nd, out);
      }
    })(el, ko);
    if (!en.length || en.length !== ko.length) return;   /* 구조가 다르면 건드리지 않는다 */
    for (var k = 0; k < ko.length; k++) if (ko[k].nodeValue !== en[k].nodeValue) ko[k].nodeValue = en[k].nodeValue;
  }

  function applyDict() {
    missCount = 0;
    if (lang === 'ko') {
      for (var i = 0; i < blocks.length; i++) { var b = blocks[i]; setBlockHTML(b.el, b.html); }
      for (var j = 0; j < attrs.length; j++) { var a = attrs[j]; for (var k in a.ko) if (a.ko.hasOwnProperty(k)) a.el.setAttribute(k, a.ko[k]); }
      return;
    }
    for (var i2 = 0; i2 < blocks.length; i2++) {
      var bl = blocks[i2], rec = D[bl.key];
      /* 사전에 없는 구역은 한국어 원문으로 되돌리지 않습니다 —
         그 안은 translateTree 가 문장 단위로 번역해 두었고, 되돌리면 번역이 풀립니다. */
      if (!rec) { missCount++; continue; }
      setBlockHTML(bl.el, rec[lang] || bl.html);
    }
    for (var j2 = 0; j2 < attrs.length; j2++) {
      var at = attrs[j2];
      for (var kk in at.ko) {
        if (!at.ko.hasOwnProperty(kk)) continue;
        var rec2 = D[norm(at.ko[kk])];
        var val = (rec2 && rec2[lang]) || at.ko[kk];
        if (at.el.getAttribute(kk) !== val) at.el.setAttribute(kk, val);
      }
    }
  }

  /* ── 숫자·면적·상태어 현지화 (지정한 구역 안에서만) ─────────────────
     결제·금액의 기준은 원화이고, 아래 변환은 읽기 편하게 붙이는 참고 표기입니다. */
  var LOC_SEL = '#board-s1 tbody, #board-s1 .rp-row, #hubGrid, #board-s1 .ao-list, .ao-prow, #newBox, #npl5Host, #obList, #prodGrid, #apply .price, .loc-more';

  function locTerms(txt) {
    var list = TERMS[lang];
    if (!list) return txt;
    for (var i = 0; i < list.length; i++) {
      try { txt = txt.replace(new RegExp(list[i][0], 'g'), list[i][1]); } catch (e) {}
    }
    return txt;
  }

  function locTextNode(node) {
    var t0 = node.nodeValue;
    if (!t0 || !t0.trim()) return;
    var txt = t0;
    /* 원화 금액 → 기준 원화 + 참고 환산 (ko 는 그대로) */
    if (lang !== 'ko' && node.__locDone !== 1) {
      /* 1.9억 · 4억 9,630만 · 6,426만 원 — 소수·콤마 그대로 읽는다 */
      txt = txt.replace(/(?<![\d.])(\d+(?:\.\d+)?)\s*억(?:\s*(\d{1,5}(?:,\d{3})*)\s*만)?\s*원?/g, function (m0) {
        var krw = parseKRW(m0);
        return krw ? money(krw) : m0;
      });
      txt = txt.replace(/(?<![\d.])(\d{1,5}(?:,\d{3})*)\s*만\s*원/g, function (m0) {
        var krw = parseKRW(m0); return krw ? money(krw) : m0;
      });
      txt = txt.replace(/(?<![\d.])(\d{1,3}(?:,\d{3}){1,})\s*원/g, function (m0) {
        var krw = parseKRW(m0); return krw ? money(krw) : m0;
      });
      /* 면적 ㎡ → 평 / sq ft (이미 바꾼 노드는 다시 건드리지 않는다) */
      txt = txt.replace(/(\d+(?:\.\d+)?)\s*(?:㎡|m²)/g, function (m0, n) {
        var m2 = Number(n); return m2 > 0 ? area(m2) : m0;
      });
      node.__locDone = 1;
    }
    if (txt !== t0) node.nodeValue = txt;
  }

  function localizeScope(root) {
    if (lang === 'ko') return;
    var nodes = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), n;
    var guard = 0;
    while ((n = walker.nextNode()) && guard++ < 4000) {
      var p = n.parentElement;
      if (!p) continue;
      if (p.closest && p.closest('#adminView,#reportBody,#receiptBody,#docPaper,#locPanel,script,style,textarea,input')) continue;
      if (!HANG.test(n.nodeValue) && !/㎡|원/.test(n.nodeValue)) continue;
      nodes.push(n);
    }
    for (var i = 0; i < nodes.length; i++) locTextNode(nodes[i]);
  }

  /* 화면의 모든 문자 노드를 사전으로 번역/복원한다 (JS가 나중에 그린 문장 포함)
     ※ 2026-12-29 수정 — 예전에는 번역해 넣은 노드(현재 값에 한글이 없음)를 다시 훑을 때
        tText 가 null 을 돌려주면 __ko(한국어 원문)로 되돌려서, 3.6초 뒤 재번역 타이머마다
        EN/JA/ZH 화면이 한국어로 돌아갔다. 이제는 내가 번역해 넣은 값(__out)이 그대로면
        유지하고, 언어를 바꾼 경우에만 __ko 원문에서 현재 언어를 다시 찾는다. */
  function translateNode(nd) {
    if (!nd) return;
    if (lang === 'ko') {
      if (nd.__ko != null) { nd.nodeValue = nd.__ko; nd.__ko = null; nd.__out = null; }
      return;
    }
    var cur = nd.nodeValue;
    var hit = tText(cur);
    if (hit != null) {
      /* 지금 값이 한국어 원문 → 현재 언어로 번역 */
      nd.__ko = cur;
      nd.__out = hit;
      if (cur !== hit) nd.nodeValue = hit;
      return;
    }
    if (nd.__ko != null && (cur === nd.__out || cur === nd.__ko)) {
      /* 이미 번역해 둔 노드(또는 언어 전환) → 원문에서 현재 언어를 다시 찾는다. 없으면 원문 유지. */
      var again = tText(nd.__ko);
      if (again != null) { if (cur !== again) nd.nodeValue = again; nd.__out = again; }
      else if (cur === nd.__out && cur !== nd.__ko) { nd.nodeValue = nd.__ko; nd.__out = null; }
      return;
    }
    /* JS가 다른 문장으로 바꾼 노드 — 추적만 초기화하고 되돌리지 않는다 */
    if (nd.__ko != null) { nd.__ko = null; nd.__out = null; }
  }
  /* 속성(title·placeholder·aria-label·alt)도 사전으로 — JS가 나중에 만든 요소까지 */
  function translateAttrs(root) {
    if (!root || root.nodeType !== 1) return;
    var els = [root];
    if (root.querySelectorAll) els = els.concat(Array.prototype.slice.call(root.querySelectorAll('[title],[placeholder],[aria-label],[alt]')));
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest('#adminView,#langsw,#locPanel,#llanoLocPanel,script,style')) continue;
      for (var a = 0; a < AK.length; a++) {
        var name = AK[a];
        if (!el.hasAttribute || !el.hasAttribute(name)) continue;
        var cur = el.getAttribute(name);
        if (cur == null || !cur) continue;
        if (lang === 'ko') {
          var back = el.getAttribute('data-ko-' + name);
          if (back != null) { el.setAttribute(name, back); el.removeAttribute('data-ko-' + name); el.removeAttribute('data-out-' + name); }
          continue;
        }
        /* 2026-12-29 — translateNode 와 같은 수정: 이미 번역해 넣은 속성값(data-out)이면 3.6초 재번역에서
           한국어(data-ko)로 되돌리지 않고, 언어를 바꾼 경우에만 data-ko 원문에서 다시 찾는다. */
        var rec = D[norm(cur)];
        var val = rec && rec[lang];
        if (val != null) {
          if (!el.getAttribute('data-ko-' + name)) el.setAttribute('data-ko-' + name, cur);
          el.setAttribute('data-out-' + name, val);
          if (cur !== val) el.setAttribute(name, val);
        } else {
          var back2 = el.getAttribute('data-ko-' + name);
          var out2 = el.getAttribute('data-out-' + name);
          if (back2 != null && (cur === out2 || cur === back2)) {
            var rec2 = D[norm(back2)], val2 = rec2 && rec2[lang];
            if (val2 != null) { if (cur !== val2) el.setAttribute(name, val2); el.setAttribute('data-out-' + name, val2); }
            else if (cur === out2 && cur !== back2) { el.setAttribute(name, back2); el.removeAttribute('data-out-' + name); }
          } else if (back2 != null) {
            el.removeAttribute('data-ko-' + name); el.removeAttribute('data-out-' + name);
          }
        }
      }
    }
  }

  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateNode(root); return; }
    if (root.closest && root.closest('#adminView,#langsw,#locPanel,#llanoLocPanel,#llanoPosStrip,script,style,textarea')) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), n, g = 0;
    while ((n = w.nextNode()) && g++ < 6000) {
      var p = n.parentElement;
      if (p && p.closest && p.closest('#adminView,#langsw,#locPanel,#llanoLocPanel,#llanoPosStrip,script,style,textarea')) continue;
      translateNode(n);
    }
    translateAttrs(root);
  }

  /* 동적으로 그려지는 문장: 사전에 있으면 바꾸고, 지정 구역은 숫자·용어를 현지화 */
  var obs = null;
  function onMutate(list) {
    if (lang === 'ko') return;
    for (var i = 0; i < list.length; i++) {
      var added = list[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var nd = added[j];
        if (nd.nodeType === 3) { translateNode(nd); }
        else if (nd.nodeType === 1) {
          if (nd.closest && nd.closest('#adminView,#langsw,#locPanel')) continue;
          translateTree(nd);
          var sc = nd.matches && nd.matches(LOC_SEL) ? nd : (nd.querySelector && nd.querySelector(LOC_SEL));
          if (sc) { try { localizeScope(sc); } catch (e) {} }
        }
      }
    }
  }
  function startObserver() {
    if (obs || !window.MutationObserver) return;
    obs = new MutationObserver(function (l) { try { onMutate(l); } catch (e) {} });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  /* ── 메타(제목·설명) ─────────────────────────────────────────────── */
  function applyMeta() {
    var m = META[lang];
    if (!m) return;
    if (m.t) document.title = m.t;
    var d = document.querySelector('meta[name="description"]');
    if (d && m.d) d.setAttribute('content', m.d);
  }

  /* ── 적용 ─────────────────────────────────────────────────────────── */
  function apply(l) {
    lang = l;
    window.LLANO_LANG_NOW = l;
    document.documentElement.lang = LOCALE[l].html;
    document.documentElement.setAttribute('data-lang', l);
    applyMeta();
    applyDict();
    try { translateTree(document.body); } catch (e) {}
    if (l !== 'ko') {
      try { localizeScope(document.body); } catch (e) {}
      startObserver();
    }
    try { document.documentElement.classList.remove('i18n-boot'); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('llano:lang', { detail: { lang: l } })); } catch (e) {}
    paintBar(l);
    paintPanel(l);
  }

  /* ── 언어 전환 바 / 현지 기준 패널 ───────────────────────────────── */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var BAR_CSS_ID = 'llanoI18nBarCss';
  function injectCss() {
    if (document.getElementById('llanoI18nBar')) return;
    var st = document.createElement('style');
    st.id = 'llanoI18nBarCss';
    st.textContent = [
      '.lang-slot{display:flex;align-items:center;margin:0 2px;flex:0 0 auto}',
      '@media(min-width:1101px){.topbar .wrap{flex-wrap:nowrap}.topnav{flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none}.topnav::-webkit-scrollbar{display:none}.topnav a{flex:0 0 auto}}',
      '#llanoI18nBar{position:static;z-index:2147483000;display:flex;align-items:center;gap:2px;',
      'background:rgba(255,255,255,.97);border:1px solid #CFE2D5;border-radius:999px;padding:4px 5px;',
      'box-shadow:0 8px 24px rgba(8,19,32,.16);font:800 11px/1 "Pretendard Variable",Pretendard,system-ui,sans-serif;white-space:nowrap}',
      '#llanoI18nBar button{all:unset;cursor:pointer;padding:6px 9px 6px 7px;border-radius:999px;color:#166534;letter-spacing:.02em;display:flex;align-items:center;gap:3px;font-weight:900}',
      '#llanoI18nBar button:hover{background:#EFF7F1}',
      '#llanoI18nBar button[aria-pressed="true"]{background:#166534;color:#fff}',
      '#llanoI18nBar .i18n-globe{display:block;width:13px;height:13px;flex:0 0 auto;padding:0 2px 0 4px;color:#166534;box-sizing:content-box}',
      '#llanoI18nBar .i18n-loc{border-left:1px solid #DDE7DF;margin-left:1px;padding-left:5px;color:#0f172a;font-weight:800}',
      '#llanoI18nBar .i18n-loc b{color:#166534}',
      '#llanoLocPanel{position:fixed;right:14px;bottom:126px;z-index:2147483001;width:294px;background:#fff;border:1px solid #CFE2D5;',
      'border-radius:14px;box-shadow:0 18px 44px rgba(8,19,32,.22);padding:14px 15px;font:500 12.5px/1.6 "Pretendard Variable",Pretendard,system-ui,sans-serif;color:#243b2e;display:none}',
      '#llanoLocPanel.on{display:block}',
      '#llanoLocPanel h4{margin:0 0 8px;font-size:13px;font-weight:900;color:#0f172a;letter-spacing:-.02em}',
      '#llanoLocPanel .lp-row{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dashed #e6efe8}',
      '#llanoLocPanel .lp-row:last-of-type{border-bottom:0}',
      '#llanoLocPanel .lp-k{color:#5b7264;font-weight:700;white-space:nowrap}',
      '#llanoLocPanel .lp-v{text-align:right;color:#0f172a;font-weight:800}',
      '#llanoLocPanel .lp-note{margin:9px 0 0;font-size:11px;line-height:1.55;color:#5b7264}',
      '#llanoLocPanel .lp-langs{display:flex;gap:5px;margin:0 0 10px}',
      '#llanoLocPanel .lp-lang{all:unset;cursor:pointer;flex:1;text-align:center;padding:7px 0;border:1px solid #CFE2D5;border-radius:8px;font-weight:800;font-size:12px;color:#166534;background:#fff}',
      '#llanoLocPanel .lp-lang.on{background:#166534;color:#fff;border-color:#166534}',
      '#llanoLocPanel .lp-x{position:absolute;right:8px;top:6px;all:unset;cursor:pointer;color:#5b7264;font-weight:900;padding:4px 6px}',
      '#llanoPosStrip{position:fixed;left:0;right:0;bottom:0;z-index:2147482990;background:#0f2f1f;color:#e9f6ec;font:600 11.5px/1.5 "Pretendard Variable",Pretendard,system-ui,sans-serif;',
      'padding:6px 14px;display:none;align-items:center;justify-content:center;gap:8px;text-align:center}',
      '#llanoPosStrip.on{display:flex}',
      '#llanoPosStrip b{color:#8fe0a8;font-weight:900}',
      '#llanoPosStrip button{all:unset;cursor:pointer;margin-left:8px;color:#b9d9c4;font-weight:900;padding:2px 6px}',
      '@media(max-width:1100px){.lang-slot{display:none}#llanoI18nBar{position:fixed;left:10px;bottom:14px;right:auto;padding:4px 5px;box-shadow:0 8px 22px rgba(8,19,32,.2)}}',
      '@media(max-width:720px){#llanoI18nBar{left:8px;bottom:12px;padding:3px 4px}#llanoI18nBar button{padding:6px 7px;font-size:11.5px}#llanoLocPanel{width:min(92vw,294px);left:8px;right:auto;bottom:64px}}'
    ].join('');
    document.head.appendChild(st);
  }

  var bar = null, panel = null, strip = null;

  function paintBar(l) {
    if (!bar) return;
    var b = bar.querySelector('b');
    if (b) b.textContent = ({ ko: 'KO', en: 'EN', ja: 'JA', zh: '中文' })[l] || 'KO';
    var btn = bar.querySelector('#llanoLangBtn');
    if (btn) btn.setAttribute('aria-label', ({ ko: '언어·현지 기준', en: 'Language · local basis', ja: '言語・現地基準', zh: '语言·当地标准' })[l] || 'Language');
  }

  function buildBar() {
    injectCss();
    bar = el('div');
    bar.id = 'llanoI18nBar';
    bar.innerHTML = '<button type="button" id="llanoLangBtn" aria-haspopup="true" aria-label="Language · 현지 기준"><svg class="i18n-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c4.2 4.7 4.2 12.3 0 17M12 3.5c-4.2 4.7-4.2 12.3 0 17"/></svg><b>KO</b></button>';
    var slot = document.getElementById('langSlot');
    if (slot) { slot.appendChild(bar); } else { document.body.appendChild(bar); bar.style.position = 'fixed'; bar.style.left = '10px'; bar.style.bottom = '14px'; }
    bar.querySelector('#llanoLangBtn').addEventListener('click', function (e) { e.preventDefault(); togglePanel(); });
  }

  function langChooser() {
    var L = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文' };
    var h = '<div class="lp-langs">';
    ['ko', 'en', 'ja', 'zh'].forEach(function (code) {
      h += '<button type="button" class="lp-lang' + (code === lang ? ' on' : '') + '" data-lang="' + code + '">' + L[code] + '</button>';
    });
    h += '</div>';
    return h;
  }

  function locRows() {
    var t = timeBoth(new Date());
    var L = LOCALE[lang];
    var curName = { KRW: '대한민국 원 (KRW)', USD: 'US Dollar (USD)', JPY: '日本円 (JPY)', CNY: '人民币 (CNY)' }[L.cur];
    var rateRow = '';
    if (L.cur !== 'KRW') {
      var rate = FX.krwPer[L.cur];
      rateRow = '<div class="lp-row"><span class="lp-k">' + (lang === 'ja' ? '参考レート' : lang === 'zh' ? '参考汇率' : 'Reference rate') + '</span><span class="lp-v">1 ' + L.cur + ' ≈ ' + nf(rate, 2) + ' KRW</span></div>';
    }
    var rows = [
      ['🇰🇷 KST', t.kst + ' (UTC+9)'],
      ['📍 ' + (t.tz === 'Asia/Seoul' ? (lang === 'ja' ? '現地時間' : lang === 'zh' ? '当地时间' : 'Your time') : t.tz), t.local],
      [lang === 'ja' ? '日付' : lang === 'zh' ? '日期' : lang === 'en' ? 'Date' : '날짜', date(new Date())],
      [lang === 'ja' ? '通貨' : lang === 'zh' ? '货币' : lang === 'en' ? 'Currency' : '통화', curName],
      [lang === 'ja' ? '面積' : lang === 'zh' ? '面积' : lang === 'en' ? 'Area unit' : '면적 단위', L.area === 'pyeong' ? '㎡ · 평' : L.area === 'tsubo' ? '㎡ · 坪' : '㎡ · sq ft']
    ];
    var h = langChooser();
    h += '<h4>' + (lang === 'ja' ? '現地基準' : lang === 'zh' ? '当地标准' : lang === 'en' ? 'Your local basis' : '현지 기준') + '</h4>';
    for (var i = 0; i < rows.length; i++) h += '<div class="lp-row"><span class="lp-k">' + rows[i][0] + '</span><span class="lp-v">' + rows[i][1] + '</span></div>';
    h += rateRow;
    h += '<p class="lp-note">' + (lang === 'ja'
      ? 'LLANOは<strong>韓国の不動産（競売・公売・実取引・登記）</strong>を分析するサービスです。金額は韓国ウォン（KRW）が基準で、外貨はご参考の換算値です。面積は㎡を基準に坪・平方フィートを併記します。'
      : lang === 'zh'
        ? 'LLANO 是分析<strong>韩国不动产（拍卖、公卖、实际交易、登记）</strong>的服务。金额以韩元（KRW）为准，外币仅为参考换算值。面积以㎡为准，同时标注坪与平方英尺。'
        : lang === 'en'
          ? 'LLANO analyses <strong>Korean real estate</strong> — court auctions, public sales, actual transactions and registry. Amounts are based on Korean won (KRW); foreign-currency figures are reference conversions only. Areas are shown in ㎡ with pyeong and square feet.'
          : '라노는 <strong>대한민국 부동산</strong>(경매·공매·실거래·등기)을 분석하는 서비스입니다. 금액은 원화(KRW) 기준이며 외화는 참고 환산값입니다. 면적은 ㎡ 기준으로 평·제곱피트를 함께 표시합니다.') + '</p>';
    h += '<p class="lp-note" style="margin-top:5px">' + (lang === 'ja'
      ? '四柱相談（明運四柱）は出生地の真太陽時で補正します（韓国標準時135°Eとの差、ソウル -32分）。'
      : lang === 'zh'
        ? '命理咨询（命云四柱）按出生地的真太阳时校正（与韩国标准时 135°E 之差，首尔 -32 分钟）。'
        : lang === 'en'
          ? 'Saju consultations (Myeongun Saju) are corrected to the true solar time of the birth city (offset from Korea standard time at 135°E — Seoul −32 minutes).'
          : '사주 상담(명운사주)은 출생 지역의 진태양시로 보정합니다(동경 135° 기준, 서울 −32분).') + '</p>';
    h += '<p class="lp-note" style="margin-top:5px">' + (lang === 'ja' ? '換算日：' + (FX.asOf || '-') + '（' + (FX.source || '') + '）' : lang === 'zh' ? '换算日期：' + (FX.asOf || '-') + '（' + (FX.source || '') + '）' : lang === 'en' ? 'Converted as of ' + (FX.asOf || '-') + ' (' + (FX.source || '') + ')' : '환산 기준일 ' + (FX.asOf || '-') + ' (' + (FX.source || '') + ')') + '</p>';
    return h;
  }

  function paintPanel(l) { if (panel && panel.classList.contains('on')) panel.innerHTML = '<button class="lp-x" type="button" aria-label="close">✕</button>' + locRows(); }
  function togglePanel() {
    if (!panel) {
      injectCss();
      panel = el('div'); panel.id = 'llanoLocPanel';
      document.body.appendChild(panel);
      panel.addEventListener('click', function (e) {
        if (e.target.classList.contains('lp-x')) { panel.classList.remove('on'); return; }
        var lb = e.target.closest && e.target.closest('.lp-lang');
        if (lb) { LLANO_LANG(lb.getAttribute('data-lang')); }
      });
    }
    var on = panel.classList.toggle('on');
    if (on) { panel.innerHTML = '<button class="lp-x" type="button" aria-label="close">✕</button>' + locRows(); }
  }

  /* ── 포지션 안내 띠 (번역이 아닌 언어에서 한 번만) ─────────────────── */
  var POS = {
    en: 'LLANO is <b>a K-real estate AI rights-analysis system</b> — it analyses <b>Korean</b> court auctions, public sales, actual transactions and registry for foreign investors, overseas Koreans and global institutions, in your own language.',
    ja: 'LLANOは<b>韓国不動産のAI権利分析システム</b>です。外国投資家・在外韓国人・グローバル企業のために、韓国の競売・公売・実取引・登記を<b>母国語で</b>分析します。',
    zh: 'LLANO 是<b>韩国不动产 AI 权利分析系统</b>，为外国投资者、海外侨胞与全球机构，用<b>母语</b>分析韩国的拍卖、公卖、实际交易与登记。'
  };
  function paintStrip(l) {
    if (l === 'ko') { if (strip) strip.classList.remove('on'); return; }
    if (!strip) {
      injectCss();
      strip = el('div'); strip.id = 'llanoPosStrip';
      document.body.appendChild(strip);
    }
    strip.innerHTML = '<span>' + (POS[l] || '') + '</span><button type="button" aria-label="close">✕</button>';
    strip.classList.add('on');
    strip.querySelector('button').addEventListener('click', function () { strip.classList.remove('on'); });
  }

  /* ── API ──────────────────────────────────────────────────────────── */
  window.LLANO_T = t;
  window.LLANO_LOC = {
    get lang() { return lang; },
    locale: function () { return LOCALE[lang]; },
    tz: visitorTZ, money: money, area: area, date: date, timeBoth: timeBoth,
    krw: parseKRW, fx: FX, nf: nf
  };
  window.LLANO_LANG = function (l) {
    if (LANGS.indexOf(l) < 0) return;
    try { localStorage.setItem(HKEY, l); } catch (e) {}
    apply(l);
    paintStrip(l);
    try {
      var u = new URL(location.href);
      if (l === 'ko') u.searchParams.delete('lang'); else u.searchParams.set('lang', l);
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  };
  window.LLANO_I18N = {
    get lang() { return lang; },
    apply: apply, t: t, stats: function () { return { blocks: blocks.length, attrs: attrs.length, missing: missCount, lang: lang, dict: Object.keys(D).length }; },
    refresh: function () { applyDict(); if (lang !== 'ko') localizeScope(document.body); }
  };

  function detect() {
    var q = null; try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (q && LANGS.indexOf(q) >= 0) return q;
    var s = null; try { s = localStorage.getItem(HKEY); } catch (e) {}
    if (s && LANGS.indexOf(s) >= 0) return s;
    var n = String(navigator.language || navigator.userLanguage || 'ko').toLowerCase();
    if (n.indexOf('ko') === 0) return 'ko';
    if (n.indexOf('ja') === 0) return 'ja';
    if (n.indexOf('zh') === 0) return 'zh';
    if (n.indexOf('en') === 0) return 'en';
    return 'en';   /* 그 밖의 언어 방문자는 영어로 안내합니다 (전 세계 손님) */
  }

  function boot() {
    collect(document.body, blocks);
    collectAttrs();
    buildBar();
    var l = detect();
    try { apply(l); } catch (e) { try { document.documentElement.classList.remove('i18n-boot'); } catch (_) {} }
    paintStrip(l);
    paintBar(l);
    /* 화면이 늦게 그리는 목록(추천 물건 등)은 조금 뒤 한 번 더 훑습니다 */
    setTimeout(function () { try { applyMeta(); applyDict(); translateTree(document.body); if (l !== 'ko') localizeScope(document.body); } catch (e) {} }, 1200);
    setTimeout(function () { try { applyMeta(); translateTree(document.body); if (l !== 'ko') localizeScope(document.body); } catch (e) {} }, 3600);
    /* 다른 스크립트가 제목을 한국어로 되돌리는 경우가 있어 한 번 더 */
    try { window.addEventListener('load', function () { setTimeout(function () { try { applyMeta(); translateTree(document.body); } catch (e) {} }, 600); }); } catch (e) {}
  }

  /* 본문 끝에서 바로 시작합니다 — defer 스크립트(비서·스튜디오)보다 먼저 언어를 정해 두어야
     그 스크립트가 만드는 창의 문구·속성이 처음부터 고른 언어로 만들어집니다. */
  if (document.readyState === 'loading' && !document.body) document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
