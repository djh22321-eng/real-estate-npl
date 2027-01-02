'use strict';
(function(){
function parseFile(filename,raw){
 const people=[],rooms=[];
 const put=(name,tel)=>{
 let n=String(tel||'').trim().replace(/^tel:/i,'').replace(/[ ().-]/g,'').replace(/^\+?8210/,'010')
 if(/^010\d{8}$/.test(n)||/^\+[1-9]\d{7,14}$/.test(n))people.push({name:String(name||n).trim().slice(0,100),phone:n})
 }
 const room=(name,lines)=>{if(lines.length)rooms.push({name:String(name||filename).slice(0,150),lines})}
 raw=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 if(/\.phones$/i.test(filename)){
 for(const line of raw.split('\n')){
 const m=line.match(/(?:\+82[ .-]?10|010)[ .-]?\d{4}[ .-]?\d{4}|\+[1-9][0-9 -]{6,19}\d/)
 if(m)put(line.replace(m[0],'').replace(/^[ ,:·\t-]+|[ ,:·\t-]+$/g,''),m[0])
 }
 }else if(/\.vcf$/i.test(filename)){
 for(const part of raw.replace(/\n[ \t]/g,'').split(/BEGIN:VCARD/i)){
 const name=part.match(/^FN(?:;[^:\n]*)?:(.*)$/im)?.[1]
 for(const m of part.matchAll(/^(?:item\d+\.)?TEL(?:;[^:\n]*)?:(.*)$/gim))put(name,m[1])
 }
 }else if(/\.csv$/i.test(filename)){
 const csv=line=>Array.from((','+line).matchAll(/,(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]??m[2]).replace(/""/g,'"').trim())
 const [head,...rows]=raw.split('\n'),cols=csv(head),ni=cols.findIndex(x=>/^(name|이름|성명|first name|표시 이름)$/i.test(x))
 const indexes=cols.flatMap((x,i)=>/전화|휴대|phone|mobile|^tel$/i.test(x)&&!/type|label|유형/i.test(x)?[i]:[])
 for(const row of rows){const v=csv(row);for(const i of indexes)put(v[ni],v[i])}
 }else if(/\.json$/i.test(filename)){
 const d=JSON.parse(raw)
 for(const p of d.contacts?.list||[])put([p.first_name,p.last_name].filter(Boolean).join(' '),p.phone_number)
 for(const chat of d.chats?.list||[d]){
 const lines=[]
 for(const m of chat.messages||[]){
 const t=Array.isArray(m.text)?m.text.map(x=>typeof x==='string'?x:x?.text||'').join(''):m.text
 if(typeof t==='string'&&t.trim())lines.push([m.date,m.from,t].filter(Boolean).join(' · '))
 }
 room(chat.name,lines)
 }
 }else if(/\.txt$/i.test(filename)){
 const lines=raw.split('\n').filter(x=>x.trim())
 const title=lines[0]?.match(/^(.{1,100}?)\s*(?:님과의 카카오톡 대화|카카오톡 대화|님과 카카오톡 대화)/)?.[1]
 room(title||filename.replace(/\.txt$/i,''),lines)
 }
 return {people,rooms}
}
function combine(old,fresh){
 const people=new Map(),rooms=new Map()
 for(const group of [old,...fresh]){
 for(const p of group.people)people.set(p.phone,p)
 for(const r of group.rooms)rooms.set(JSON.stringify([r.name,r.lines]),r)
 }
 return {people:[...people.values()],rooms:[...rooms.values()]}
}
const enc=new TextEncoder()
async function keyFor(pass,salt){
 const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(key,salt,data){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 return {salt,iv,body:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(data)))}
}
async function unseal(key,record){
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},key,record.body)))
}
if(typeof module!=='undefined'&&module.exports){module.exports={parseFile,combine,keyFor,seal,unseal};return}
const $=id=>document.getElementById(id)
function item(p,tag,text){const a=document.createElement(tag);a.textContent=text;p.append(a);return a}
function button(p,text,fn){const b=item(p,'button',text);b.type='button';b.onclick=fn;return b}
function store(owner,value){
 return new Promise((resolve,reject)=>{
 const op=indexedDB.open('llano-transfer-196',1)
 op.onupgradeneeded=()=>op.result.createObjectStore('vault')
 op.onerror=()=>reject(op.error)
 op.onsuccess=()=>{
 const db=op.result,tx=db.transaction('vault',value===undefined?'readonly':'readwrite'),s=tx.objectStore('vault')
 const req=value===undefined?s.get(owner):value===null?s.delete(owner):s.put(value,owner)
 tx.oncomplete=()=>{db.close();resolve(req.result)}
 tx.onabort=()=>{db.close();reject(tx.error)}
 }
 })
}
let account,paint,match,connect,dm,key,salt,data,owner,timer,gen=0
const dialog=item(document.body,'dialog','');dialog.className='llmove'
const css=item(document.head,'style',`
.lmrail{display:flex;align-items:stretch;gap:7px;width:100%;max-width:860px;flex:none;margin:6px auto}
.lmrail .lmrow{width:auto;flex:1 1 0;white-space:normal;font-size:13px;text-align:center;font-weight:750;padding:10px 4px;word-break:keep-all}
.lmrail .lmrow:first-child{color:#fff;background:#046653;border-color:#046653}
.lmtitle{width:100%;max-width:860px;color:#668588;font-size:13px;padding:6px 8px}
.lmrow.lmcard{display:grid;align-items:center;grid-template-columns:46px minmax(0,1fr);gap:2px 10px;background:#fff;border:0;border-bottom:1px solid #e6edeb;border-radius:0;max-width:860px;margin:0 auto;width:100%;padding:10px 8px}
.lmcard b{font-size:15px;color:#132c34;overflow:hidden;text-overflow:ellipsis}
.lmava{display:grid;place-items:center;grid-row:span 2;height:46px;border-radius:17px;background:#def3ee;color:#0a6559;font-size:18px;font-weight:bold}
.lmava.lmchat{background:#fff0bb;color:#744e1c}
body[data-sns-theme="dark"] .lmcard{background:#132e35;border-color:#214049}
body[data-sns-theme="dark"] .lmcard :is(b,small){color:#eef6f4}

.llmove{width:min(94vw,510px);max-height:86dvh;overflow:auto;background:white;color:#152f39;border:0;border-radius:22px;padding:19px;margin:auto;font:15px/1.6 system-ui;overflow-wrap:anywhere}
.llmove::backdrop{background:#071f30ab}.llmove button,.llmove input,.llmove select,.lmrow{font:inherit;padding:12px;margin:4px 0;box-sizing:border-box;border-radius:12px;border:1px solid #bad7d3;background:#eef8f6;color:#0a504d;width:100%;text-align:left;display:block;cursor:pointer}
.llmove button:first-child{float:right;width:auto;padding:4px 10px}.llmove h3{margin:5px 0 15px}.llmove p{white-space:pre-wrap;margin:10px 0}.llmove .accent{background:#05685f;color:white}.lmrow{margin:5px auto;width:96%;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:none}.lmrow small{display:block;overflow:hidden;text-overflow:ellipsis;color:#466368}.llmove .log{max-height:42dvh;overflow:auto}.llmove .log p{background:#f0f5f7;padding:10px;border-radius:12px}`)
function show(title){
 dialog.replaceChildren();button(dialog,'닫기',()=>dialog.close());item(dialog,'h3',title)
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren()}
function lock(){gen++;key=null;data=null;salt=null;owner=null;clearTimeout(timer);dialog.close();dialog.replaceChildren();paint?.()}
function ready(){return data&&owner===account()}
function touch(){clearTimeout(timer);timer=setTimeout(lock,5*60*1000)}
dialog.addEventListener('click',touch)
window.addEventListener('pagehide',lock);window.addEventListener('storage',e=>{if(e.key==='llano.sns.acct.v1'&&data)lock()})
function run(label,fn){
 const b=button(dialog,label,async()=>{
 if(b.disabled)return
 const epoch=gen;b.disabled=true
 try{await fn(epoch)}catch(e){if(epoch===gen&&b.isConnected)item(dialog,'p',e.message||'파일 처리 실패')}
 finally{b.disabled=false}
 });return b
}
async function save(next,epoch){
 const id=owner,record=await seal(key,salt,next)
 if(epoch!==gen||id!==account())return
 await store(id,record)
 if(epoch!==gen||id!==account())return
 data=next;paint();manage()
}
function goAccount(){
 dialog.close()
 const o=window.LLANO_OPEN_ACCOUNT
 if(typeof o==='function')o('me');else{const b=document.getElementById('snsPhoneBtn');if(b)b.click()}
 const m=document.getElementById('snsMyName');if(m)setTimeout(()=>{try{m.focus()}catch(e){}},120)
}
function manage(){
 touch()
 if(!account()){show('내 번호·계정을 먼저 등록해 주세요');item(dialog,'p','먼저 내 번호·계정을 등록하면 바로 가져올 수 있어요.');button(dialog,'내 번호·계정 등록하러 가기',goAccount).className='accent';return}
 if(!ready()){
 show('한 번에 가져오기')
 item(dialog,'p','이 기기에서만 열리는 보관함입니다. 처음에는 새 비밀번호를 정하세요. 잊어버리면 복구할 수 없습니다.')
 const pass=item(dialog,'input','');pass.type='password';pass.placeholder='보관함 비밀번호 8자 이상';pass.autocomplete='off'
 run('보관함 열기',async epoch=>{
 const id=account(),pw=pass.value;pass.value=''
 if(pw.length<8)throw Error('8자 이상 입력하세요.')
 const r=await store(id),s=r?.salt||crypto.getRandomValues(new Uint8Array(16)),k=await keyFor(pw,s)
 let d
 try{d=r?await unseal(k,r):{people:[],rooms:[]}}catch{throw Error('비밀번호 또는 보관함을 확인하세요.')}
 if(epoch!==gen||id!==account()||!pass.isConnected)return
 owner=id;salt=s;key=k;data=d;paint();manage()
 }).className='accent';return
 }
 show('한 번에 가져오기')
 item(dialog,'p','연락처 '+data.people.length+'명 · 대화 '+data.rooms.length+'개')
 item(dialog,'p','연락처는 VCF·CSV, 카카오톡 등 대화는 방별 TXT, 텔레그램은 JSON을 선택하세요. 대화 속 번호는 자동 수집하지 않습니다.')
 button(dialog,'휴대폰 주소록 자동 연결 설정',()=>{dialog.close();connect()})
 const files=item(dialog,'input','');files.type='file';files.multiple=true;files.accept='.txt,.vcf,.csv,.json'
 const encoding=item(dialog,'select','');for(const name of ['UTF-8','EUC-KR'])item(encoding,'option',name)
 run('선택한 파일 미리보기',async epoch=>{
 const all=[...files.files];if(!all.length||all.reduce((n,f)=>n+f.size,0)>12*1024*1024)throw Error('합계 12MB 이하로 선택하세요.')
 const fresh=[],skipped=[]
 for(const f of all){
 try{const x=parseFile(f.name,new TextDecoder(encoding.value,{fatal:true}).decode(await f.arrayBuffer()))
 if(x.rooms.length||x.people.length)fresh.push(x);else skipped.push(f.name)}catch{skipped.push(f.name)}
 }
 if(epoch!==gen||!files.isConnected||!ready())return
 const next=combine(data,fresh)
 show('가져오기 확인')
 const batch=combine({people:[],rooms:[]},fresh)
 item(dialog,'p','인식된 연락처 '+batch.people.length+'명 · 대화 '+batch.rooms.length+'개\n같은 번호는 마지막 이름으로 갱신합니다. 동일한 대화는 한 번만 저장합니다.')
 if(skipped.length)item(dialog,'p','읽지 못한 파일 · '+skipped.join(', ')+' (형식과 인코딩 확인)')
 for(const x of [...batch.people.slice(0,4),...batch.rooms.slice(0,4)])item(dialog,'p',x.name+' · '+(x.phone||x.lines.length+'줄'))
 if(fresh.length)run('내 기기에 저장하고 목록에 표시',e=>save(next,e)).className='accent'
 button(dialog,'취소',manage)
 }).className='accent'
 if(data.people.length)run('선택한 번호로 가입자 찾기',()=>choose())
 const paste=item(dialog,'details','');item(paste,'summary','복사한 연락처 또는 대화 붙여넣기')
 const mode=item(paste,'select','');item(mode,'option','대화 기록');item(mode,'option','연락처 · 한 줄에 한 명')
 const title=item(paste,'input','');title.placeholder='대화방 이름'
 const area=item(paste,'textarea','');area.rows=6;area.style.width='100%';area.placeholder='여기를 길게 눌러 붙여넣으세요.'
 mode.onchange=()=>{title.style.display=mode.selectedIndex?'none':'block';area.placeholder=mode.selectedIndex?'예) 김민지 010-0000-0000':'대화 내용을 붙여넣으세요.'}
 const preview=button(paste,'붙여넣은 자료 확인',()=>{
 if(!area.value.trim()||area.value.length>2000000){alert('1~200만 자를 붙여넣으세요.');return}
 const x=parseFile(mode.selectedIndex?'list.phones':'대화.txt',area.value)
 if(x.rooms.length&&title.value.trim())x.rooms[0].name=title.value.trim().slice(0,150)
 if(!x.rooms.length&&!x.people.length){alert('가져올 항목이 없습니다.');return}
 show('붙여넣기 확인')
 item(dialog,'p','연락처 '+x.people.length+'명 · 대화 '+x.rooms.length+'개')
 for(const row of [...x.people.slice(0,5),...x.rooms])item(dialog,'p',row.name+' · '+(row.phone||row.lines.length+'줄'))
 run('목록에 저장',e=>save(combine(data,[x]),e)).className='accent'
 button(dialog,'취소',manage)
 })
 button(dialog,'지금 잠그기',lock)
 run('보관함 전체 삭제',async()=>{if(confirm('이 기기의 가져온 자료를 모두 삭제할까요? 기존 라노원 친구는 남습니다.')){const id=owner;lock();await store(id,null)}})
}
function choose(){
 show('가입자 찾기')
 item(dialog,'p','본인 인증과 검색 활성화가 필요합니다. 선택한 국내 010 번호의 회원 식별값만 서버에 보내고 일치한 회원을 친구로 추가합니다.')
 const options=data.people.filter(x=>/^010\d{8}$/.test(x.phone)),chosen=new Set()
 const list=item(dialog,'div','');list.className='log'
 function draw(){list.replaceChildren();for(const p of options){const b=button(list,(chosen.has(p.phone)?'☑ ':'☐ ')+p.name+' '+p.phone,()=>{if(chosen.has(p.phone))chosen.delete(p.phone);else chosen.add(p.phone);b.textContent=(chosen.has(p.phone)?'☑ ':'☐ ')+p.name+' '+p.phone})}}
 draw();button(dialog,'전체 선택',()=>{options.forEach(p=>chosen.add(p.phone));draw()})
 run('선택한 번호 대조 및 친구 추가',async e=>{if(!chosen.size)throw Error('번호를 선택하세요.');const message=await match([...chosen]);if(e===gen&&ready())item(dialog,'p',message.summary)})
}
function call(){
 show('통역 전화 · 화상 대화')
 item(dialog,'p','① 이름과 말할 언어, 들을 언어를 정하세요.\n② 회의를 만든 뒤 초대 공유를 눌러 원래 SNS 친구나 단체방을 선택하세요.\n③ 상대가 입장하면 마이크를 켜세요. 화상 통화는 카메라도 켜세요.')
 item(dialog,'p','주소록과 기존 대화는 공유하지 않습니다. 링크를 가진 사람이 참여할 수 있으니 받을 사람을 확인하세요.')
 button(dialog,'통역방 만들러 가기',()=>{location.assign('/meet/?from=transfer')}).className='accent'
}
function detail(kind,x){
 if(!ready())return
 show(x.name);button(dialog,'통역 전화 · 화상 초대',call).className='accent'
 if(kind==='people'){
 item(dialog,'p',x.phone)
 button(dialog,'일반 전화 · 통역 없음',()=>location.assign('tel:'+x.phone))
 if(/^010\d{8}$/.test(x.phone))run('이 번호로 라노원 친구 찾기',async e=>{if(confirm('이 번호의 식별값을 서버로 보내고 일치한 회원을 친구로 추가할까요?')){const msg=await match([x.phone]);if(e===gen&&ready()){
 item(dialog,'p',msg.summary)
 if(msg.friend)button(dialog,msg.friend.name+' 님과 라노원 1대1 대화 열기',()=>{dialog.close();dm(msg.friend)}).className='accent'
 }}})
 }else{
 item(dialog,'p','이전 대화 · 읽기 전용')
 const search=item(dialog,'input','');search.placeholder='대화 내용 검색'
 const log=item(dialog,'div','');log.className='log'
 let page=0
 function draw(){log.replaceChildren();const q=search.value.toLowerCase(),lines=q?x.lines.filter(l=>l.toLowerCase().includes(q)):x.lines
 const end=Math.max(0,lines.length-page*100)
 if(end>100)button(log,'이전 100줄',()=>{page++;draw()})
 for(const line of lines.slice(Math.max(0,end-100),end))item(log,'p',line)
 if(!lines.length)item(log,'p','검색 결과가 없습니다.')
 if(page)button(log,'다음 100줄',()=>{page--;draw()})
 log.scrollTop=q?0:log.scrollHeight}
 search.oninput=()=>{page=0;draw()};draw()
 }
 run('이 항목 삭제',async e=>{if(confirm('이 기기에서 삭제할까요?'))await save({...data,[kind]:data[kind].filter(v=>v!==x)},e)})
}
function rows(box,kind,q){
 const rail=item(box,'div','');rail.className='lmrail'
 const top=button(rail,ready()?'가져온 자료 관리 · 잠금':'한 번에 가져오기 · 연락처와 대화',manage);top.className='lmrow'
 const meet=button(rail,'통역 전화 · 화상 초대',call);meet.className='lmrow'
 if(!ready())return false
 const norm=s=>s.toLowerCase().replace(/\s/g,'')
 const list=data[kind].filter(x=>!q||norm(x.name+' '+(x.phone||x.lines.at(-1))).includes(norm(q)))
 if(list.length){const label=item(box,'strong',(kind==='people'?'내 연락처':'이전 대화')+'  '+list.length);label.className='lmtitle'}
 let n=0
 function more(){const end=Math.min(n+40,list.length)
 for(;n<end;n++){const x=list[n],b=button(box,'',()=>detail(kind,x));b.className='lmrow lmcard'
 item(b,'span',Array.from(x.name)[0]||'·').className=kind==='people'?'lmava':'lmava lmchat'
 item(b,'b',x.name)
 item(b,'small',x.phone?'가져온 연락처 · '+x.phone:'이전 대화 · '+x.lines.at(-1).slice(0,100))}
 if(n<list.length){const b=button(box,'더 보기 · '+(list.length-n),()=>{b.remove();more()});b.className='lmrow'}}
 more();return list.length>0
}
window.LlanoTransfer={init(a,p,m,c,d){account=a;paint=p;match=m;connect=c;dm=d},rows,lock,open:manage}
})();
