#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""index.html 에서 다국어 사전이 덮어야 할 '한국어 문장 블록'을 뽑는다.
   group/index.html 의 I18N 런타임과 같은 규칙:
     - SCRIPT/STYLE/NOSCRIPT/TEMPLATE/SVG 등은 건너뛴다.
     - 인라인 태그(B, EM, BR …)만 자식으로 가진 요소는 그 innerHTML 전체를 한 키로 쓴다.
     - 블록 자식이 한국어를 품고 있으면 그 자식으로 내려간다.
   결과: {키: {sec, html, len}} — 키는 공백 정규화된 textContent.
"""
import re, json, sys, html as H
from html.parser import HTMLParser

SKIP = {'script','style','noscript','template','svg','path','g','circle','text','line','title','head','meta','link'}
INLINE = {'b','em','i','small','strong','br','code','u','mark','sup','sub','cite','time','abbr','q','span'}
HANG = re.compile(r'[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]')

class N:
    __slots__=('tag','attrs','kids','text','parent')
    def __init__(self,tag,attrs=None,parent=None):
        self.tag=tag; self.attrs=attrs or {}; self.kids=[]; self.text=''; self.parent=parent

class B(HTMLParser):
    VOID={'br','img','input','meta','link','hr','source','area','base','col','embed','param','track','wbr'}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root=N('root'); self.stack=[self.root]
    def handle_starttag(self,tag,attrs):
        n=N(tag,dict(attrs),self.stack[-1]); self.stack[-1].kids.append(n)
        if tag not in self.VOID: self.stack.append(n)
    def handle_startendtag(self,tag,attrs):
        n=N(tag,dict(attrs),self.stack[-1]); self.stack[-1].kids.append(n)
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,0,-1):
            if self.stack[i].tag==tag:
                del self.stack[i:]
                break
    def handle_data(self,d):
        if self.stack: self.stack.append  # noqa
        cur=self.stack[-1]
        cur.text += d
        # keep raw order
        cur.kids.append(('t', d))

def norm(s): return re.sub(r'\s+',' ',s or '').strip()

def text_of(n):
    out=[]
    for k in n.kids:
        if isinstance(k,tuple): out.append(k[1])
        else: out.append(text_of(k))
    return ''.join(out)

def inner_html(n, src):
    # regenerate simplified html for the node's children (used as ko fallback)
    def ser(k):
        if isinstance(k,tuple): return H.escape(k[1], quote=False)
        a=''.join(' %s="%s"'%(kk,H.escape(vv or '',quote=True)) for kk,vv in k.attrs.items())
        if k.tag in B.VOID: return '<%s%s>'%(k.tag,a)
        return '<%s%s>%s</%s>'%(k.tag,a,''.join(ser(x) for x in k.kids),k.tag)
    return ''.join(ser(k) for k in n.kids)

def has_hangul(s): return bool(HANG.search(s or ''))

INTERACTIVE={'button','a','input','select','textarea','label','details','summary'}

def has_block_kid_hangul(n):
    for k in n.kids:
        if isinstance(k,tuple): continue
        if k.tag in SKIP or k.tag in INLINE: continue
        if k.tag in INTERACTIVE:
            return True          # 안쪽 버튼·링크의 이벤트를 지우지 않도록 자식으로 내려간다
        if has_hangul(text_of(k)): return True
    return False

out={}
def walk(n, sec):
    for k in n.kids:
        if isinstance(k,tuple): continue
        if k.tag in SKIP: continue
        if k.tag in ('input','img','textarea'):
            continue
        s=k.attrs.get('id') or ''
        if s in ('adminView',):   # 관리자 화면은 번역 대상이 아니다
            continue
        if s in ('langsw',):      # 언어 전환 바 자신
            continue
        if s in ('instToast','lockToast','qChip'):
            continue
        t=norm(text_of(k))
        if not t or not has_hangul(t): continue
        if k.attrs.get('data-i18n-block')=='off': continue
        if not has_block_kid_hangul(k):
            key=t
            if key not in out:
                out[key]={'sec':sec,'html':norm(inner_html(k,None)),'len':len(key)}
        else:
            walk(k, sec)

def main():
    path=sys.argv[1] if len(sys.argv)>1 else 'index.html'
    s=open(path,encoding='utf-8').read()
    body=s[s.find('<body'):s.find('</body>')]
    p=B(); p.feed(body)
    walk(p.root,'body')
    # 속성값
    attrs=set()
    clean=re.sub(r'<script[\s\S]*?</script>','',body)
    clean=re.sub(r'<style[\s\S]*?</style>','',clean)
    for m in re.finditer(r'(?:placeholder|title|aria-label|alt|data-t|data-c)="([^"]*)"', clean):
        v=norm(H.unescape(m.group(1)))
        if not v or not has_hangul(v): continue
        if re.search(r"\$\{|\+|`|toFixed|R\.esc|R\.fmt|\.length|=>", v): continue   # JS 템플릿 조각은 UI 문구가 아니다
        attrs.add(v)
    print(json.dumps({'blocks':out,'attrs':sorted(attrs)}, ensure_ascii=False, indent=0)[:0], file=sys.stderr)
    json.dump({'blocks':out,'attrs':sorted(attrs)}, open('tools_i18n/keys.json','w',encoding='utf-8'), ensure_ascii=False, indent=0)
    print('blocks',len(out),'attrs',len(attrs),'chars',sum(len(k) for k in out))

main()
