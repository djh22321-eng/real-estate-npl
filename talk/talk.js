const $=id=>document.getElementById(id),el=(tag,t)=>{let a=document.createElement(tag);a.textContent=t||'';return a}
let state,room='',reply=0,source,timer,seq=0,rev=0,lastType=0,before=0,refreshTimer
const tr=new Map(),drafts=new Map()
function toast(t){$('toast').hidden=false;$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3500)}
window.onunhandledrejection=e=>toast(e.reason.message||'연결 실패')
async function api(a,d={},file){
 const url='/talk-api/'+a+(file?'?'+new URLSearchParams(d):'')
 const res=await fetch(url,{method:'POST',headers:file?{'X-Filename':encodeURIComponent(file.name),'Content-Type':file.type||'application/octet-stream'}:{'Content-Type':'application/json'},body:file||JSON.stringify(d),signal:AbortSignal.timeout(file?90000:20000)})
 const j=await res.json();if(!j.ok)throw Error(j.message);return j
}
function button(t,fn){const b=el('button',t);b.onclick=fn;return b}
async function init(){
 try{await refresh()}catch(e){$('auth').hidden=false;return}
 $('auth').hidden=true;$('app').hidden=false
 source?.close();source=new EventSource('/talk-api/events')
 source.onmessage=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,110)}
 source.onopen=()=>refresh()
}
async function refresh(){
 const id=++rev,s=await api('list');if(id!==rev)return
 state=s;$('me').textContent=s.me.name+' · '+s.me.id
 const checked=selected();$('friends').replaceChildren()
 for(const f of s.friends){let l=el('label',f.name+' · '+f.id),c=el('input');c.type='checkbox';c.value=f.id;c.checked=checked.includes(f.id);l.prepend(c);$('friends').append(l)}
 rooms();if(room)await load()
}
function rooms(){
 $('rooms').replaceChildren()
 for(const r of state.rooms.filter(x=>x.title.toLowerCase().includes($('find').value.toLowerCase()))){
  const b=button(r.title,()=>openRoom(r));if(r.unread)b.prepend(el('strong',r.unread))
  b.append(el('small',r.preview?.gone?'삭제된 메시지':r.preview?.txt||r.preview?.filename||'대화 시작'))
  $('rooms').append(b)
 }
}
$('find').oninput=rooms
$('sign').onsubmit=async e=>{e.preventDefault();const r=await api('register',{name:$('name').value,pin:$('pin').value});prompt('비공개 복구 코드입니다. 안전하게 보관하세요. 다른 사람에게 보내지 마세요.',r.secret);$('pin').value='';await init()}
$('login').onsubmit=async e=>{e.preventDefault();await api('login',{secret:$('secret').value});$('secret').value='';await init()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(state.me.id);toast('친구 코드를 복사했습니다.')}catch{prompt('친구 코드',state.me.id)}}
$('out').onclick=async()=>{if(confirm('다시 로그인하려면 복구 코드가 필요합니다. 로그아웃할까요?')){await api('logout');location.reload()}}
$('friend').onsubmit=async e=>{e.preventDefault();await api('friend',{friend:$('fid').value});$('fid').value='';$('choose').open=true;await refresh()}
const selected=()=>[...document.querySelectorAll('#friends :checked')].map(c=>c.value)
$('create').onclick=async()=>{const friends=selected(),title=friends.length>1?prompt('단체방 이름','그룹 대화'):'';if(title===null)return;const d=await api('create',{friends,title});await refresh();openRoom(state.rooms.find(r=>r.id===d.id))}
function openRoom(r){
 if(!r)return
 if(room)drafts.set(room,$('text').value)
 room=r.id;$('text').value=drafts.get(room)||'';$('q').value='';before=0;$('searchRow').hidden=true;$('cancel').click()
 $('app').classList.add('open');$('chat').hidden=false;$('empty').hidden=true;$('title').textContent=r.title;$('log').replaceChildren();load(true)
}
$('back').onclick=()=>{drafts.set(room,$('text').value);$('app').classList.remove('open');room='';seq++}
$('cancel').onclick=()=>{reply=0;$('reply').textContent='';$('cancel').hidden=true}
$('searchBtn').onclick=()=>{$('searchRow').hidden=!$('searchRow').hidden;$('q').value='';before=0;load(true);if(!$('searchRow').hidden)$('q').focus()}
$('q').oninput=()=>{before=0;load(true)}
$('more').onclick=()=>{before=Number($('log').firstChild?.dataset.mid)||0;load(true)}
for(const l of LLANO18.LANGS)$('lang').add(new Option(l.label,l.c))
$('lang').value=LLANO18.saved();$('lang').onchange=()=>load()
async function load(force=false){
 const current=++seq,q=$('q').value,r=room
 const {rows,writers,typing}=await api('read',{room:r,q,before})
 if(current!==seq||room!==r)return
 const log=$('log'),bottom=log.scrollHeight-log.scrollTop-log.clientHeight<75
 $('status').textContent=typing.length?typing.join(', ')+' 입력 중…':writers.length+'명 · '+writers.map(w=>w.name).join(', ')
 $('more').disabled=rows.length<80
 const frag=document.createDocumentFragment()
 for(const m of rows){
  const mine=m.u===state.me.id,a=el('article'),p=el('p')
  a.dataset.mid=m.id;if(mine)a.className='mine'
  a.append(el('small',m.name+' · '+new Date(m.tm).toLocaleString()+(mine&&m.unread?' · 안 읽음 '+m.unread:'')))
  if(m.gone){a.append(el('p','삭제된 메시지'));frag.append(a);continue}
  if(m.reply)a.append(el('small','↳ '+(m.quote||'첨부 또는 삭제된 메시지')))
  p.textContent=m.txt
  if(m.txt.startsWith(location.origin+'/meet/#')&&/#[a-f0-9]{40}$/.test(m.txt)){const link=el('a','통역 회의 입장 ↗');link.href=m.txt;link.target='_blank';link.rel='noopener';p.replaceChildren(link)}
  if(m.filename){
   const link=el('a','📎 '+m.filename);link.href='/talk-api/file?id='+m.id;link.download=m.filename
   if(m.kind.startsWith('image/')){const img=el('img');img.src=link.href;img.alt=m.filename;link.prepend(img)}
   p.append(link)
  }
  a.append(p)
  a.append(button('답장',()=>{reply=m.id;$('reply').textContent='↳ '+(m.txt||m.filename);$('cancel').hidden=false;$('text').focus()}),button('♥ '+m.hearts,()=>api('heart',{room:r,id:m.id})))
  const to=$('lang').value,k=m.id+to
  if(m.txt)a.append(button('번역',async()=>{const t=await api('translate',{room:r,id:m.id,to});tr.set(k,t.out);if(room===r)load()}))
  if(mine)a.append(button('삭제',()=>{if(confirm('모든 참여자에게서 삭제할까요?'))return api('recall',{room:r,id:m.id})}))
  if(tr.has(k))a.append(el('p',tr.get(k)))
  frag.append(a)
 }
 log.replaceChildren(frag);if(force||bottom)log.scrollTop=log.scrollHeight
 if(!document.hidden&&!q&&!before&&rows.length&&(force||bottom))markSeen()
}
function markSeen(){
 const id=Number($('log').lastChild?.dataset.mid)
 if(room&&id&&!before&&!$('q').value&&!document.hidden&&id>(state.rooms.find(r=>r.id===room)?.seen||0))api('seen',{room,id})
}
$('log').onscroll=()=>{const l=$('log');if(l.scrollHeight-l.scrollTop-l.clientHeight<10)markSeen()}
document.onvisibilitychange=()=>{if(!document.hidden&&room)load()}
$('text').oninput=()=>{if(Date.now()-lastType>1800){lastType=Date.now();api('typing',{room})}}
$('attach').onclick=()=>$('file').click()
$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;if(f.size>10485760)return toast('최대 10MB입니다.');if(confirm(f.name+' 파일을 현재 방에 보낼까요?'))await send('',f)}
$('send').onsubmit=e=>{e.preventDefault();const t=$('text').value.trim();if(t)return send(t)}
async function send(text,file){
 if($('submit').disabled)return
 const r=room,old=$('text').value;$('submit').disabled=true
 try{
  await api(file?'upload':'send',{room:r,nonce:crypto.randomUUID(),reply,text},file)
  if(r===room){if(!file&&old===$('text').value)$('text').value='';$('cancel').click();$('q').value='';before=0;await load(true)}
 }finally{$('submit').disabled=false}
}
$('invite').onclick=()=>{const url=prompt('회의 화면에서 복사한 초대 링크를 넣으세요. 전송 버튼을 누르면 공유됩니다.');if(url?.startsWith(location.origin+'/meet/#'))$('text').value=url}
init()
