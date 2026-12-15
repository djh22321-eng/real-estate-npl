#!/usr/bin/env python3
# 2026-12-15 — i18n27.js 생성 (한국어 원문 → 27개국 번역 사전 + 런타임)
#   · DICT[한국어 원문][언어코드] = 번역  (한국어는 원문 그대로)
#   · 슬로건·상단 부제는 손으로 확정한 문구를 우선 사용합니다.
import io, json, re

OUT = json.load(io.open('_i18n_out.json', encoding='utf-8'))
KO = json.load(io.open('_i18n_ko.json', encoding='utf-8'))
LANGS = ['ko','en','ja','zh','zh-TW','ms','th','id','vi','tl','km','mn','kk','ru','es','pt','de','fr','it','nl','pl','tr','ar','hi','bn','ur','uz']

MANUAL = {
  '하나로 다 통하는 세상, 라노원 AI': {
    'ko':'하나로 다 통하는 세상, 라노원 AI',
    'en':'One World, Everything Connected — LLANO One AI',
    'ja':'ひとつで全部つながる世界、LLANO One AI',
    'zh':'一线相连的世界，LLANO One AI',
    'zh-TW':'一線相連的世界，LLANO One AI',
    'ms':'Satu dunia, semuanya terhubung — LLANO One AI',
    'th':'โลกเดียวที่เชื่อมทุกสิ่ง — LLANO One AI',
    'id':'Satu dunia, semua terhubung — LLANO One AI',
    'vi':'Một thế giới, kết nối tất cả — LLANO One AI',
    'tl':'Isang mundo, konektado ang lahat — LLANO One AI',
    'km':'ពិភពលោកតែមួយ ភ្ជាប់គ្រប់យ៉ាង — LLANO One AI',
    'mn':'Нэг ертөнц, бүгд холбогдсон — LLANO One AI',
    'kk':'Бір әлем, бәрі байланысқан — LLANO One AI',
    'ru':'Один мир — всё связано · LLANO One AI',
    'es':'Un solo mundo, todo conectado — LLANO One AI',
    'pt':'Um só mundo, tudo conectado — LLANO One AI',
    'de':'Eine Welt, alles verbunden — LLANO One AI',
    'fr':'Un seul monde, tout est lié — LLANO One AI',
    'it':'Un solo mondo, tutto connesso — LLANO One AI',
    'nl':'Eén wereld, alles verbonden — LLANO One AI',
    'pl':'Jeden świat, wszystko połączone — LLANO One AI',
    'tr':'Tek dünya, her şey bağlı — LLANO One AI',
    'ar':'عالم واحد، كل شيء متصل — LLANO One AI',
    'hi':'एक दुनिया, सब जुड़ा हुआ — LLANO One AI',
    'bn':'এক পৃথিবী, সবই যুক্ত — LLANO One AI',
    'ur':'ایک دنیا، سب جڑا ہوا — LLANO One AI',
    'uz':'Bir dunyo, hammasi bog‘langan — LLANO One AI',
  },
  '24시간 토탈 AI SNS': {
    'ko':'24시간 토탈 AI SNS',
    'en':'24/7 Total AI SNS', 'ja':'24時間トータルAI SNS', 'zh':'24小时全能AI SNS', 'zh-TW':'24小時全能AI SNS',
    'ms':'SNS AI Menyeluruh 24/7', 'th':'SNS AI ครบวงจร 24 ชม.', 'id':'SNS AI Total 24/7', 'vi':'SNS AI Toàn diện 24/7',
    'tl':'24/7 Total AI SNS', 'km':'SNS AI គ្រប់ជ្រុង 24/7', 'mn':'24/7 Бүрэн AI SNS', 'kk':'24/7 Толық AI SNS',
    'ru':'Полный AI SNS 24/7', 'es':'SNS de IA total 24/7', 'pt':'SNS de IA completo 24/7', 'de':'24/7 Total-KI-SNS',
    'fr':'SNS IA total 24/7', 'it':'SNS IA totale 24/7', 'nl':'24/7 Totaal AI-SNS', 'pl':'Kompletny AI SNS 24/7',
    'tr':'7/24 Tam AI SNS', 'ar':'SNS ذكاء شامل 24/7', 'hi':'24/7 संपूर्ण AI SNS', 'bn':'২৪/৭ সম্পূর্ণ AI SNS',
    'ur':'24/7 مکمل AI SNS', 'uz':'24/7 To‘liq AI SNS',
  },
  '순백 나뭇잎 L': {
    'ko':'순백 나뭇잎 L', 'en':'White Leaf L', 'ja':'純白リーフL', 'zh':'纯白叶片 L', 'zh-TW':'純白葉片 L',
    'ms':'Daun L Putih', 'th':'ใบไม้ L ขาว', 'id':'Daun L Putih', 'vi':'Lá L Trắng', 'tl':'Puting Dahon L',
    'km':'ស្លឹក L ស', 'mn':'Цагаан навч L', 'kk':'Ақ жапырақ L', 'ru':'Белый лист L', 'es':'Hoja L blanca',
    'pt':'Folha L branca', 'de':'Weißes Blatt L', 'fr':'Feuille L blanche', 'it':'Foglia L bianca',
    'nl':'Wit blad L', 'pl':'Biały liść L', 'tr':'Beyaz yaprak L', 'ar':'ورقة L بيضاء', 'hi':'श्वेत पत्ती L',
    'bn':'সাদা পাতা L', 'ur':'سفید پتا L', 'uz':'Oq barg L',
  },
  '딥다크 나뭇잎 L': {
    'ko':'딥다크 나뭇잎 L', 'en':'Deep Dark Leaf L', 'ja':'ディープダークリーフL', 'zh':'深黑叶片 L', 'zh-TW':'深黑葉片 L',
    'ms':'Daun L Gelap', 'th':'ใบไม้ L ดำ', 'id':'Daun L Gelap', 'vi':'Lá L Tối', 'tl':'Madilim na Dahon L',
    'km':'ស្លឹក L ងងឹត', 'mn':'Гүн бараан навч L', 'kk':'Қою қара жапырақ L', 'ru':'Тёмный лист L', 'es':'Hoja L oscura',
    'pt':'Folha L escura', 'de':'Dunkles Blatt L', 'fr':'Feuille L sombre', 'it':'Foglia L scura',
    'nl':'Donker blad L', 'pl':'Ciemny liść L', 'tr':'Koyu yaprak L', 'ar':'ورقة L داكنة', 'hi':'गहरी पत्ती L',
    'bn':'গাঢ় পাতা L', 'ur':'گہرا پتا L', 'uz':'To‘q barg L',
  },
}

data = {}
for ko in KO:
    row = {'ko': ko}
    tr = OUT.get(ko, {})
    for l in LANGS:
        if l == 'ko':
            continue
        v = tr.get(l) or ''
        if not v:
            v = tr.get('en') or ''
        row[l] = v
    data[ko] = row
for ko, row in MANUAL.items():
    data[ko] = row


# 2026-12-15 — 메뉴·버튼 등 짧은 라벨은 사람이 다듬은 문구를 씁니다(기계 번역 어색함 제거)
FIX = {
 '내 정보': {'en':'Profile','ja':'マイ情報','zh':'个人资料','zh-TW':'個人資料','es':'Perfil','pt':'Perfil','fr':'Profil','de':'Profil','it':'Profilo','nl':'Profiel','pl':'Profil','ru':'Профиль','tr':'Profil','ar':'ملفي','hi':'प्रोफ़ाइल','bn':'প্রোফাইল','ur':'پروفائل','th':'โปรไฟล์','vi':'Hồ sơ','id':'Profil','ms':'Profil','tl':'Profile','km':'ប្រវត្តិរូប','mn':'Профайл','kk':'Профиль','uz':'Profil'},
 '기억한 것': {'en':'Memory','ja':'記憶','zh':'记忆','zh-TW':'記憶','es':'Memoria','pt':'Memória','fr':'Mémoire','de':'Gedächtnis','it':'Memoria','nl':'Geheugen','pl':'Pamięć','ru':'Память','tr':'Hafıza','ar':'الذاكرة','hi':'स्मृति','bn':'স্মৃতি','ur':'یادداشت','th':'ความจำ','vi':'Bộ nhớ','id':'Memori','ms':'Memori','tl':'Memory','km':'អនុស្សាវរីយ៍','mn':'Санах ой','kk':'Жады','uz':'Xotira'},
 '앱 설치': {'en':'Install App','ja':'アプリ導入','zh':'安装应用','zh-TW':'安裝應用','es':'Instalar app','pt':'Instalar app','fr':'Installer l’app','de':'App installieren','it':'Installa app','nl':'App installeren','pl':'Zainstaluj','ru':'Установить','tr':'Uygulamayı kur','ar':'تثبيت التطبيق','hi':'ऐप इंस्टॉल','bn':'অ্যাপ ইনস্টল','ur':'ایپ انسٹال','th':'ติดตั้งแอป','vi':'Cài ứng dụng','id':'Pasang aplikasi','ms':'Pasang aplikasi','tl':'I-install ang app','km':'ដំឡើងកម្មវិធី','mn':'Апп суулгах','kk':'Қолданбаны орнату','uz':'Ilovani o‘rnatish'},
 '바탕색': {'en':'Theme','ja':'テーマ','zh':'主题','zh-TW':'主題','es':'Tema','pt':'Tema','fr':'Thème','de':'Design','it':'Tema','nl':'Thema','pl':'Motyw','ru':'Тема','tr':'Tema','ar':'المظهر','hi':'थीम','bn':'থিম','ur':'تھیم','th':'ธีม','vi':'Giao diện','id':'Tema','ms':'Tema','tl':'Tema','km':'ផ្ទៃខាងក្រោយ','mn':'Загвар','kk':'Тақырып','uz':'Mavzu'},
 '27개국 언어': {'en':'27 Languages','ja':'27言語','zh':'27种语言','zh-TW':'27種語言','es':'27 idiomas','pt':'27 idiomas','fr':'27 langues','de':'27 Sprachen','it':'27 lingue','nl':'27 talen','pl':'27 języków','ru':'27 языков','tr':'27 dil','ar':'27 لغة','hi':'27 भाषाएँ','bn':'২৭ ভাষা','ur':'27 زبانیں','th':'27 ภาษา','vi':'27 ngôn ngữ','id':'27 bahasa','ms':'27 bahasa','tl':'27 wika','km':'27 ភាសា','mn':'27 хэл','kk':'27 тіл','uz':'27 til'},
 '원문': {'en':'Original','ja':'原文','zh':'原文','zh-TW':'原文','es':'Original','pt':'Original','fr':'Original','de':'Original','it':'Originale','nl':'Origineel','pl':'Oryginał','ru':'Оригинал','tr':'Orijinal','ar':'النص الأصلي','hi':'मूल','bn':'মূল','ur':'اصل','th':'ต้นฉบับ','vi':'Bản gốc','id':'Asli','ms':'Asal','tl':'Orihinal','km':'ដើម','mn':'Эх','kk':'Түпнұсқа','uz':'Asl'},
 '1안 원형 배지': {'en':'Classic Round Badge','ja':'1案 円形バッジ','zh':'1款圆形徽章','zh-TW':'1款圓形徽章','es':'Insignia circular 1','pt':'Selo circular 1','fr':'Badge rond 1','de':'Rundes Badge 1','it':'Badge circolare 1','nl':'Rond badge 1','pl':'Okrągła odznaka 1','ru':'Круглый значок 1','tr':'1. yuvarlak rozet','ar':'شعار دائري 1','hi':'गोल बैज 1','bn':'গোল ব্যাজ ১','ur':'گول بیج 1','th':'ตรากลม 1','vi':'Huy hiệu tròn 1','id':'Lencana bulat 1','ms':'Lencana bulat 1','tl':'Bilog na badge 1','km':'សញ្ញារង្វង់ 1','mn':'Дугуй тэмдэг 1','kk':'Дөңгелек белгі 1','uz':'Dumaloq nishon 1'},
 '번역': {'en':'Translation','ja':'翻訳','zh':'翻译','zh-TW':'翻譯','es':'Traducción','pt':'Tradução','fr':'Traduction','de':'Übersetzung','it':'Traduzione','nl':'Vertaling','pl':'Tłumaczenie','ru':'Перевод','tr':'Çeviri','ar':'الترجمة','hi':'अनुवाद','bn':'অনুবাদ','ur':'ترجمہ','th':'คำแปล','vi':'Bản dịch','id':'Terjemahan','ms':'Terjemahan','tl':'Salin','km':'ការបកប្រែ','mn':'Орчуулга','kk':'Аударма','uz':'Tarjima'},
}
FIX['TOTAL AI SNS · 라노 원'] = {l: 'TOTAL AI SNS · LLANO One' for l in LANGS if l != 'ko'}
FIX['라노마켓 쇼핑'] = {'en':'Shop at LLANO Market','ja':'LLANOマーケットで買い物','zh':'LLANO 商城购物','zh-TW':'LLANO 商城購物','es':'Comprar en LLANO Market','pt':'Comprar na LLANO Market','fr':'Acheter sur LLANO Market','de':'Bei LLANO Market einkaufen','it':'Acquista su LLANO Market','nl':'Shoppen bij LLANO Market','pl':'Zakupy w LLANO Market','ru':'Покупки в LLANO Market','tr':'LLANO Market’te alışveriş','ar':'التسوق في LLANO Market','hi':'LLANO Market पर खरीदें','bn':'LLANO Market-এ কেনাকাটা','ur':'LLANO Market پر خریداری','th':'ช้อปที่ LLANO Market','vi':'Mua sắm tại LLANO Market','id':'Belanja di LLANO Market','ms':'Beli-belah di LLANO Market','tl':'Mamili sa LLANO Market','km':'ទិញទំនិញនៅ LLANO Market','mn':'LLANO Market-аас худалдан авах','kk':'LLANO Market-тен сатып алу','uz':'LLANO Market’da xarid'}
FIX['라노'] = {'en':'LLANO Real Estate','ja':'LLANO 不動産','zh':'LLANO 房产','zh-TW':'LLANO 房產','es':'LLANO Inmobiliaria','pt':'LLANO Imóveis','fr':'LLANO Immobilier','de':'LLANO Immobilien','it':'LLANO Immobiliare','nl':'LLANO Vastgoed','pl':'LLANO Nieruchomości','ru':'LLANO Недвижимость','tr':'LLANO Gayrimenkul','ar':'LLANO العقارية','hi':'LLANO रियल एस्टेट','bn':'LLANO রিয়েল এস্টেট','ur':'LLANO رئیل اسٹیٹ','th':'LLANO อสังหาฯ','vi':'LLANO Bất động sản','id':'LLANO Properti','ms':'LLANO Hartanah','tl':'LLANO Real Estate','km':'LLANO អចលនទ្រព្យ','mn':'LLANO Үл хөдлөх','kk':'LLANO Жылжымайтын мүлік','uz':'LLANO Ko‘chmas mulk'}
FIX['라노마켓'] = {l: 'LLANO Market' for l in LANGS if l != 'ko'}
FIX['🏛️ 본사'] = {'en':'🏛️ LLANO HQ','ja':'🏛️ LLANO 本社','zh':'🏛️ LLANO 总部','zh-TW':'🏛️ LLANO 總部','es':'🏛️ LLANO HQ','pt':'🏛️ LLANO HQ','fr':'🏛️ LLANO HQ','de':'🏛️ LLANO HQ','it':'🏛️ LLANO HQ','nl':'🏛️ LLANO HQ','pl':'🏛️ LLANO HQ','ru':'🏛️ LLANO HQ','tr':'🏛️ LLANO HQ','ar':'🏛️ LLANO HQ','hi':'🏛️ LLANO HQ','bn':'🏛️ LLANO HQ','ur':'🏛️ LLANO HQ','th':'🏛️ LLANO HQ','vi':'🏛️ LLANO HQ','id':'🏛️ LLANO HQ','ms':'🏛️ LLANO HQ','tl':'🏛️ LLANO HQ','km':'🏛️ LLANO HQ','mn':'🏛️ LLANO HQ','kk':'🏛️ LLANO HQ','uz':'🏛️ LLANO HQ'}
FIX['월 {n}원'] = {'en':'₩{n} / mo','ja':'月 {n}ウォン','zh':'每月 {n} 韩元','zh-TW':'每月 {n} 韓元','es':'₩{n} / mes','pt':'₩{n} / mês','fr':'₩{n} / mois','de':'₩{n} / Monat','it':'₩{n} / mese','nl':'₩{n} / mnd','pl':'₩{n} / mies.','ru':'₩{n} / мес','tr':'ayda ₩{n}','ar':'{n} وون شهريًا','hi':'₩{n} / माह','bn':'₩{n} / মাস','ur':'₩{n} / ماہ','th':'₩{n} / เดือน','vi':'₩{n} / tháng','id':'₩{n} / bln','ms':'₩{n} / bln','tl':'₩{n} / buwan','km':'₩{n} / ខែ','mn':'₩{n} / сар','kk':'₩{n} / ай','uz':'₩{n} / oy'}
FIX['명운사주'] = {l: 'Myeongun Saju' for l in LANGS if l != 'ko'}
for _k, _v in FIX.items():
    if _k not in data:
        data[_k] = {'ko': _k}
    data[_k].update(_v)


# 2026-12-15 — 기계 번역이 브랜드 한글을 남긴 경우 라틴 표기로 정리(화면에 한글이 남지 않도록)
_HANGUL = re.compile(r'[\uac00-\ud7a3]')
_BRAND = [('라노마켓', 'LLANO Market'), ('라노 원', 'LLANO One'), ('라노그룹', 'LLANO Group'), ('라노', 'LLANO'),
          ('명운사주', 'Myeongun Saju'), ('애터미', 'Atomy'), ('카톡', 'KakaoTalk'), ('톡', 'Talk'), ('사주', 'Saju'),
          ('달결', 'Dalkyeol'), ('원국', 'natal chart'), ('대운', 'major luck cycle')]
for _ko, _row in data.items():
    for _lg, _v in list(_row.items()):
        if _lg == 'ko' or not _v:
            continue
        if _HANGUL.search(_v):
            for _a, _b in _BRAND:
                _v = _v.replace(_a, _b)
            _v = re.sub(r'(\d[\d,]*)\s*원', r'\1 KRW', _v)
            _v = _v.replace('시주(時柱)', 'hour pillar').replace('(時柱)', '').replace('시주', 'hour pillar')
            _v = _v.replace('그대로', '')
            # 그래도 남는 한글은 화면에 보이지 않게 제거(브랜드·숫자는 위에서 이미 라틴 표기로 바꿈)
            _v = re.sub(r'[\uac00-\ud7a3]+', '', _v)
            _v = re.sub(r'\s{2,}', ' ', _v).strip()
            _row[_lg] = _v

js = io.StringIO()
js.write('/* LLANO One · 27개국 언어 사전 + 런타임 (2026-12-15 자동 생성 · _build_i18n27.py) */\n')
js.write('/* 화면에 보이는 한국어 원문을 그대로 키로 씁니다. 사전에 없으면 영어로, 그것도 없으면 원문. */\n')
js.write('(function () {\n')
js.write("'use strict';\n")
js.write('var LANGS = ' + json.dumps([
    {'c':'ko','label':'🇰🇷 한국어','name':'한국어','speech':'ko-KR','dir':'ltr'},
    {'c':'en','label':'🇺🇸 English','name':'English','speech':'en-US','dir':'ltr'},
    {'c':'ja','label':'🇯🇵 日本語','name':'日本語','speech':'ja-JP','dir':'ltr'},
    {'c':'zh','label':'🇨🇳 简体中文','name':'简体中文','speech':'zh-CN','dir':'ltr'},
    {'c':'zh-TW','label':'🇹🇼 繁體中文','name':'繁體中文','speech':'zh-TW','dir':'ltr'},
    {'c':'ms','label':'🇲🇾 Melayu','name':'Bahasa Melayu','speech':'ms-MY','dir':'ltr'},
    {'c':'th','label':'🇹🇭 ไทย','name':'ภาษาไทย','speech':'th-TH','dir':'ltr'},
    {'c':'id','label':'🇮🇩 Indonesia','name':'Bahasa Indonesia','speech':'id-ID','dir':'ltr'},
    {'c':'vi','label':'🇻🇳 Tiếng Việt','name':'Tiếng Việt','speech':'vi-VN','dir':'ltr'},
    {'c':'tl','label':'🇵🇭 Filipino','name':'Filipino','speech':'fil-PH','dir':'ltr'},
    {'c':'km','label':'🇰🇭 ខ្មែរ','name':'ខ្មែរ','speech':'km-KH','dir':'ltr'},
    {'c':'mn','label':'🇲🇳 Монгол','name':'Монгол','speech':'mn-MN','dir':'ltr'},
    {'c':'kk','label':'🇰🇿 Қазақша','name':'Қазақша','speech':'kk-KZ','dir':'ltr'},
    {'c':'ru','label':'🇷🇺 Русский','name':'Русский','speech':'ru-RU','dir':'ltr'},
    {'c':'es','label':'🇪🇸 Español','name':'Español','speech':'es-ES','dir':'ltr'},
    {'c':'pt','label':'🇧🇷 Português','name':'Português','speech':'pt-BR','dir':'ltr'},
    {'c':'de','label':'🇩🇪 Deutsch','name':'Deutsch','speech':'de-DE','dir':'ltr'},
    {'c':'fr','label':'🇫🇷 Français','name':'Français','speech':'fr-FR','dir':'ltr'},
    {'c':'it','label':'🇮🇹 Italiano','name':'Italiano','speech':'it-IT','dir':'ltr'},
    {'c':'nl','label':'🇳🇱 Nederlands','name':'Nederlands','speech':'nl-NL','dir':'ltr'},
    {'c':'pl','label':'🇵🇱 Polski','name':'Polski','speech':'pl-PL','dir':'ltr'},
    {'c':'tr','label':'🇹🇷 Türkçe','name':'Türkçe','speech':'tr-TR','dir':'ltr'},
    {'c':'ar','label':'🇸🇦 العربية','name':'العربية','speech':'ar-SA','dir':'rtl'},
    {'c':'hi','label':'🇮🇳 हिन्दी','name':'हिन्दी','speech':'hi-IN','dir':'ltr'},
    {'c':'bn','label':'🇧🇩 বাংলা','name':'বাংলা','speech':'bn-BD','dir':'ltr'},
    {'c':'ur','label':'🇵🇰 اردو','name':'اردو','speech':'ur-PK','dir':'rtl'},
    {'c':'uz','label':'🇺🇿 Oʻzbek','name':'Oʻzbekcha','speech':'uz-UZ','dir':'ltr'},
], ensure_ascii=False) + ';\n')
js.write('var DICT = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
js.write(r'''
var LS = 'llano.one.lang.v1';
function SPACED(){ return ['ja','zh','zh-TW','th','km'].indexOf(cur) < 0; }
var cur = 'ko';
function langInfo(c) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].c === c) return LANGS[i]; return LANGS[0]; }
function isLang(c) { return !!langInfo(c) && (c === 'ko' || LANGS.some(function (x) { return x.c === c; })); }
/* 한국어 원문 → 지금 언어. var 이 있으면 {n} 같은 자리표시자를 채웁니다. */
function t(ko, vars) {
  var s = ko;
  if (cur !== 'ko') {
    var row = DICT[ko];
    var v = row && (row[cur] || row.en);
    if (v) s = v;
  }
  if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k])); });
  return s;
}
function tr(text) { /* 임의 문장(사전에 없는 것) — 사전에 있으면 번역, 없으면 그대로 */ return t(text); }
function speak(lang) { return langInfo(lang || cur).speech; }
function dirOf(lang) { return langInfo(lang || cur).dir; }

/* DOM 전체를 지금 언어로 — 텍스트 노드 + placeholder/title/aria-label/alt */
var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
function apply(root) {
  root = root || document.body;
  if (!root) return;
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: function (n) {
      var p = n.parentNode;
      if (!p || SKIP[p.nodeName]) return NodeFilter.FILTER_REJECT;
      if (p.closest && p.closest('[data-no-i18n]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  var nodes = [], n;
  while ((n = walker.nextNode())) nodes.push(n);
  nodes.forEach(function (node) {
    var raw = node.nodeValue;
    var key = raw.replace(/^\s+|\s+$/g, '');
    if (!key) return;
    if (node.__ko == null) node.__ko = raw;
    var out = t(node.__ko.replace(/^\s+|\s+$/g, ''));
    var lead = (node.__ko.match(/^\s*/) || [''])[0];
    var tail = (node.__ko.match(/\s*$/) || [''])[0];
    /* 한국어는 붙여 쓰지만 영어·유럽어는 <b> 경계에서 띄어 써야 합니다 (예: text + An → text An) */
    if (SPACED()) {
      var W = /[0-9A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u0900-\u09FF]/;
      var pv = node.previousSibling, nx = node.nextSibling;
      var pvTxt = pv ? (pv.nodeType === 3 ? pv.nodeValue : (pv.textContent || '')) : '';
      var nxTxt = nx ? (nx.nodeType === 3 ? nx.nodeValue : (nx.textContent || '')) : '';
      if (pvTxt && !/\s$/.test(pvTxt)) {
        var pch = pvTxt.replace(/\s+$/, '').slice(-1);
        if (W.test(pch) && W.test(out.charAt(0))) lead = ' ';
      }
      if (nxTxt && !/^\s/.test(nxTxt)) {
        var nch = nxTxt.replace(/^\s+/, '').charAt(0);
        if (W.test(nch) && W.test(out.slice(-1))) tail = ' ';
      }
    }
    node.nodeValue = lead + out + tail;
  });
  var attrs = ['placeholder', 'title', 'aria-label', 'alt'];
  var els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label],[alt]') : [];
  Array.prototype.forEach.call(els, function (el) {
    if (el.closest && el.closest('[data-no-i18n]')) return;
    if (!el.__koAttr) el.__koAttr = {};
    attrs.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      if (el.__koAttr[a] == null) el.__koAttr[a] = el.getAttribute(a);
      el.setAttribute(a, t(el.__koAttr[a]));
    });
  });
  /* select 안의 option */
  Array.prototype.forEach.call(root.querySelectorAll ? root.querySelectorAll('option') : [], function (op) {
    if (!op.__ko) op.__ko = op.textContent;
    op.textContent = t(op.__ko);
  });
}

var listeners = [];
function setLang(code, opts) {
  if (!isLang(code)) code = 'ko';
  cur = code;
  try { localStorage.setItem(LS, code); } catch (e) {}
  document.documentElement.lang = code;
  document.documentElement.dir = dirOf(code);
  try { document.body.setAttribute('data-lang', code); } catch (e) {}
  listeners.forEach(function (fn) { try { fn(code); } catch (e) {} });
  if (!opts || opts.apply !== false) apply(document.body);
  return code;
}
function onChange(fn) { listeners.push(fn); }
function saved() {
  var c = 'ko';
  try { c = localStorage.getItem(LS) || 'ko'; } catch (e) { c = 'ko'; }
  return isLang(c) ? c : 'ko';
}
window.LLANO18 = {
  LANGS: LANGS, DICT: DICT, t: t, tr: tr, apply: apply, setLang: setLang,
  onChange: onChange, saved: saved, langInfo: langInfo, speak: speak, dirOf: dirOf,
  get lang() { return cur; }
};
})();
''')
io.open('i18n27.js', 'w', encoding='utf-8').write(js.getvalue())
print('i18n27.js', len(js.getvalue()), 'bytes ·', len(data), 'keys')
