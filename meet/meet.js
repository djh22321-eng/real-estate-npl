'use strict';
const $=id=>document.getElementById(id), langs=LLANO18.LANGS
const SR=window.SpeechRecognition||window.webkitSpeechRecognition
const peers=new Map(), pcs=new Map(), tracks=new Map(), nodes=new Map(), captions=new Map()
let cfg,ws,myId,lk,page=0,locked=false,readAloud=true,reading=false,queue=[],audioEpoch=0
let local={},rec,recTimer,epoch=0,failures=0,processor,context,noticeTimer,live=false,duck=false,echo=[]
let room=location.hash.slice(1)
function say(msg){$('alert').textContent=msg;$('alert').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('alert').hidden=true,6000)}
const post=(type,data={})=>{if(ws?.readyState===1)ws.send(JSON.stringify({type,...data}))}
const el=(tag,text)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;return x}
const speech=code=>langs.find(l=>l.c===code)?.speech||code
const language=langs.find(l=>navigator.language.toLowerCase()===l.speech.toLowerCase())||langs.find(l=>l.c===navigator.language.split('-')[0])||langs[0]
for(const id of ['src','to']){
 for(const l of langs)$(id).add(new Option(l.label,l.c))
 $(id).value=language.c
}
$('setup').append($('settings'));$('settings').hidden=false
if(room){$('heading').textContent='통역 회의에 초대받았습니다';$('join').textContent='회의 입장 · Join'}
async function init(){
 try{
  cfg=await (await fetch('/meet/config')).json()
  $('status').textContent='입장 대기'
  $('pinRow').hidden=!!room||!cfg.pin
  $('engineRow').hidden=!cfg.stt
  if(cfg.stt)$('engine').value='server'
  $('engine').options[0].disabled=!SR
  $('mode').textContent=(cfg.sfu?'영상 중계 서버':'소규모 직접 연결')+' · 설정 정원 '+cfg.limit+'명'
  $('notice').textContent=(!cfg.translate?'번역 서버 미설정 · 원문만 표시됩니다. ': '자막·채팅은 '+cfg.provider+'에서 번역됩니다. ')+(!SR&&!cfg.stt?'음성 인식 미지원 · 채팅을 이용하세요.':'')
  if(cfg.sfu)await new Promise((ok,bad)=>{const s=el('script');s.onload=ok;s.onerror=bad;s.src='livekit.js';document.head.append(s)})
  $('join').disabled=false
 }catch{$('status').textContent='회의 서버 연결 필요';$('notice').textContent='회의 서버가 실행 중인지 확인해 주세요.'}
}
init()
function unlock(){
 lk?.startAudio().catch(()=>{$('audio').hidden=false})
 $('audio').hidden=true
 for(const a of document.querySelectorAll('audio'))a.play().catch(()=>{$('audio').hidden=false})
}
$('audio').onclick=unlock
$('lobby').onsubmit=e=>{
 e.preventDefault()
 if(!$('name').value.trim())return
 $('join').disabled=true;$('status').textContent='연결 중'
 ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/meet/ws')
 ws.onopen=()=>post('join',{room,name:$('name').value,pin:$('pin').value,src:$('src').value,to:$('to').value})
 ws.onmessage=e=>receive(JSON.parse(e.data)).catch(()=>say('연결 문제 · 영상과 권한을 확인해 주세요.'))
 ws.onclose=e=>{if(live)cleanup();$('status').textContent=({4001:'퇴장되었습니다',4002:'회의 종료',1000:'회의를 나왔습니다'})[e.code]||'연결 종료 · 다시 입장하세요';$('join').disabled=false}
}
async function receive(d){
 switch(d.type){
 case 'welcome':
  myId=d.me.id;live=true;locked=d.lock
  $('human').value=readAloud?'':'original';$('raw').value=85;room=d.room;history.replaceState(null,'','#'+d.room)
  $('lobby').hidden=true;$('meeting').hidden=false;$('invite').hidden=false;$('prefs').append($('settings'))
  $('status').textContent='연결됨 · '+(cfg.sfu?'중계':'직접 연결')
  peers.set(myId,d.me);for(const p of d.peers)peers.set(p.id,p)
  draw();unlock();post('state',{voice:readAloud})
  if(!cfg.sfu)for(const p of d.peers)makePC(p.id,true)
  break
 case 'media':await startSFU(d);break
 case 'peer':peers.set(d.peer.id,d.peer);draw();break
 case 'left':drop(d.id);draw();break
 case 'rtc':await signal(d.from,d.signal);break
 case 'caption':showCaption(d);break
 case "translation":translated(d);break
 case "voice":voiceReady(d);break
 case 'lock':locked=d.lock;draw();say(locked?'추가 입장이 잠겼습니다.':'입장 가능합니다.');break
 case 'error':case 'notice':say(d.text)
 }
}
function draw(){
 const me=peers.get(myId);if(!me)return
 const preferred=$('human').value
 $('human').options.length=2
 let index=0
 for(const p of peers.values())if(p.id!==myId)$('human').add(new Option('실제 통역사 · '+p.name+' ('+p.src+' · '+(++index)+')',p.id))
 if(preferred&&preferred!=='original'&&!peers.has(preferred)){
  $('human').value='original';$('raw').value=85;say('통역사가 나갔습니다. 원음으로 전환했습니다.');vol(false)
 }else $('human').value=preferred
 $('count').textContent=peers.size+'명'
 $('lock').hidden=$('end').hidden=!me.host
 $('lock').textContent=locked?'잠금 해제':'입장 잠금'
 const n=+$('size').value||peers.size
 page=Math.max(0,Math.min(page,Math.ceil(peers.size/n)-1))
 const visible=[...peers.keys()].slice(page*n,page*n+n)
 $('page').textContent=(page+1)+' / '+Math.ceil(peers.size/n)
 $('prev').disabled=!page;$('next').disabled=(page+1)*n>=peers.size
 $('pages').hidden=n>=peers.size
 $('grid').style.setProperty('--cols',Math.ceil(Math.sqrt(visible.length)))
 const close=el('button','닫기');close.onclick=()=>$('people').hidden=true
 $('people').replaceChildren(close,el('b','참가자 '+peers.size+'명'))
 for(const [id,p] of peers){
  if(!nodes.has(id)){
   const tile=el('div');tile.className='tile'
   tile.append(el('strong',Array.from(p.name)[0]),el('span'));nodes.set(id,tile);$('grid').append(tile)
  }
  const tile=nodes.get(id);tile.hidden=!visible.includes(id)
  const label=(p.hand?'✋ ':'')+(p.host?'★ ':'')+p.name+(id===myId?' (나)':'')+(p.mic?'':' · 음소거')
  tile.querySelector('span').textContent=label
  const v=tile.querySelector('video');if(v)v.hidden=!p.cam
  const row=el('div',label+' · '+p.src+' → '+p.to)
  if(me.host&&id!==myId){let b=el('button','내보내기');b.onclick=()=>{if(confirm(p.name+' 님을 내보낼까요?'))post('kick',{toId:id})};row.prepend(b)}
  $('people').append(row)
 }
}
$('size').onchange=()=>{page=0;draw()}
$('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()}
$('roster').onclick=()=>$('people').hidden=!$('people').hidden
$('lock').onclick=()=>post('lock')
$('end').onclick=()=>{if(confirm('모든 참가자의 회의를 종료할까요?'))post('end')}
$('invite').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);say('초대 링크를 복사했습니다.')}catch{prompt('초대 링크',location.href)}}
$('hand').onclick=()=>{const hand=!peers.get(myId).hand;post('state',{hand});$('hand').textContent=hand?'손 내리기':'손들기';$('hand').setAttribute('aria-pressed',hand)}
function detach(id,kind){
 const key=id+kind,x=tracks.get(key);if(!x)return
 x.lk?.detach(x.node);x.node.srcObject=null;x.node.remove();tracks.delete(key)
}
function attach(id,track,lt){
 if(!live||!peers.has(id))return
 const kind=track.kind;detach(id,kind)
 if(kind==='audio'&&id===myId)return
 const node=el(kind);node.autoplay=true;node.playsInline=true;node.muted=kind==='video'
 if(lt)lt.attach(node);else node.srcObject=new MediaStream([track])
 if(kind==='video'){nodes.get(id).append(node);node.hidden=!peers.get(id).cam}
 else{node.volume=(duck?.08:1)*$('raw').value/100;document.body.append(node)}
 tracks.set(id+kind,{node,lk:lt});vol(duck);node.play().catch(()=>{if(kind==='audio')$('audio').hidden=false})
}
function drop(id){
 const pc=pcs.get(id);pcs.delete(id);pc?.close()
 for(const k of ['audio','video'])detach(id,k)
 nodes.get(id)?.remove();nodes.delete(id);peers.delete(id)
}
function makePC(id,offer){
 if(pcs.has(id))return pcs.get(id)
 const pc=new RTCPeerConnection({iceServers:cfg.ice||[]})
 pcs.set(id,pc);pc.pending=[];pc.senders={}
 const send=signal=>post('rtc',{toId:id,signal})
 pc.onicecandidate=e=>{if(e.candidate)send({ice:e.candidate})}
 pc.ontrack=e=>{const t=e.track;t.onunmute=()=>attach(id,t);if(!t.muted)attach(id,t)}
 const check=setTimeout(()=>{if(live&&pcs.get(id)===pc&&pc.connectionState!=='connected')say('영상·음성 연결 대기 중 · 중계 설정을 확인하세요.')},12000)
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='connected')clearTimeout(check);if(pc.connectionState==='failed')say('참가자 연결 실패 · 네트워크 또는 중계 설정을 확인하세요.')}
 pc.init=async()=>{
  for(const kind of ['audio','video']){
   const tr=pc.getTransceivers().find(t=>t.receiver.track.kind===kind)||pc.addTransceiver(kind,{direction:'sendrecv'})
   tr.direction='sendrecv';pc.senders[kind]=tr.sender
   if(local[kind])await tr.sender.replaceTrack(local[kind])
  }
 }
 if(offer)(async()=>{await pc.init();await pc.setLocalDescription(await pc.createOffer());send({sdp:pc.localDescription})})().catch(()=>say('미디어 연결에 실패했습니다.'))
 return pc
}
async function signal(id,s){
 if(!peers.has(id)||!s)return
 const pc=makePC(id,false)
 if(s.ice){if(!pc.remoteDescription)pc.pending.push(s.ice);else await pc.addIceCandidate(s.ice);return}
 if(!s.sdp)return
 await pc.setRemoteDescription(s.sdp)
 for(const ice of pc.pending.splice(0))await pc.addIceCandidate(ice)
 if(s.sdp.type==='offer'){await pc.init();await pc.setLocalDescription(await pc.createAnswer());post('rtc',{toId:id,signal:{sdp:pc.localDescription}})}
}
async function startSFU(d){
 const {Room,RoomEvent:E}=LivekitClient
 const r=lk=new Room({adaptiveStream:true,dynacast:true,publishDefaults:{simulcast:true},videoCaptureDefaults:{resolution:{width:640,height:360,frameRate:20}}})
 r.on(E.TrackSubscribed,(t,_,p)=>attach(p.identity,t.mediaStreamTrack,t))
 r.on(E.TrackUnsubscribed,(t,_,p)=>{if(tracks.get(p.identity+t.kind)?.lk===t)detach(p.identity,t.kind)})
 r.on(E.ActiveSpeakersChanged,list=>{for(const [id,n] of nodes)n.classList.toggle('active',list.some(p=>p.identity===id))})
 r.on(E.Reconnecting,()=>$('status').textContent='영상 재연결 중')
 r.on(E.Reconnected,()=>$('status').textContent='연결됨 · 중계')
 r.on(E.Disconnected,()=>{if(live){say('영상 중계 연결이 종료되었습니다. 다시 입장하세요.');ws.close()}})
 try{await r.connect(d.url,d.token);if(!live)return r.disconnect();unlock()}
 catch{say('영상 중계 연결 실패 · 다시 입장하세요.');ws.close()}
}
async function toggle(kind){
 const audio=kind==='audio',id=audio?'mic':'cam',on=!local[kind],btn=$(id)
 btn.disabled=true
 try{
  if(on){
   if(!navigator.mediaDevices)throw Error()
   const stream=await navigator.mediaDevices.getUserMedia(audio?{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}:{video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:20}}})
   const t=stream.getTracks()[0]
   if(!live){t.stop();return}
   try{if(cfg.sfu){if(lk?.state!=='connected')throw Error();await lk.localParticipant.publishTrack(t)}
    else await Promise.all([...pcs.values()].map(pc=>pc.senders[kind]?.replaceTrack(t)))}
   catch(e){t.stop();throw e}
   if(!live){t.stop();return}
   local[kind]=t;t.onended=()=>{if(local[kind]===t)toggle(kind)}
   if(!audio)attach(myId,t)
  }else{
   const t=local[kind];delete local[kind]
   if(audio){stopRec();$('status').textContent='음소거'}
   t.stop();detach(myId,kind)
   if(lk)lk.localParticipant.unpublishTrack(t)
   for(const pc of pcs.values())pc.senders[kind]?.replaceTrack(null).catch(()=>{})
  }
  post('state',{[id]:on});btn.setAttribute('aria-pressed',on);btn.textContent=(audio?'마이크 ':'영상 ')+(on?'끄기':'켜기')
  if(audio&&on){failures=0;startRec()}
  unlock()
 }catch{say('카메라·마이크 권한, HTTPS 또는 중계 연결을 확인하세요.')}
 finally{btn.disabled=false}
}
$('mic').onclick=()=>toggle('audio');$('cam').onclick=()=>toggle('video')
function vol(low){
 duck=low
 for(const [key,x] of tracks)if(key.endsWith('audio')){
  const selected=$('human').value
  const level=key===selected+'audio'?$('dub').value/100:(low?.08:1)*$('raw').value/100
  x.node.volume=level;x.node.muted=level===0
 }
}
let playing,watchdog
function stopVoice(){
 for(const x of queue){x.url='';x.done=true}
 audioEpoch++;queue=[];reading=false;clearTimeout(watchdog)
 if(playing){playing.pause();playing=null}
 window.speechSynthesis?.cancel();vol(false)
}
function pump(){
 if(!live||!readAloud||reading)return
 while(queue.length&&queue[0].done&&!queue[0].out)queue.shift()
 const x=queue[0];if(!x||!x.done)return
 queue.shift();reading=true
 const rev=audioEpoch
 let finished=false
 const finish=()=>{
  if(finished||rev!==audioEpoch)return
  finished=true;clearTimeout(watchdog);playing=null;reading=false;vol(false);pump()
 }
 echo=echo.filter(a=>a.until>Date.now());echo.push({text:norm(x.out),until:Date.now()+Math.max(9000,x.out.length*160)})
 vol(true)
 watchdog=setTimeout(()=>{if(playing)playing.pause();window.speechSynthesis?.cancel();finish()},Math.max(30000,x.out.length*250))
 function browser(){
  if(finished||rev!==audioEpoch)return
  if(!window.speechSynthesis){say('음성 합성 미지원 · 자막을 확인하세요.');return finish()}
  const u=new SpeechSynthesisUtterance(x.out)
  u.lang=speech(x.to);const voices=speechSynthesis.getVoices()
  const v=voices.find(v=>v.lang===u.lang)||voices.find(v=>v.lang.split('-')[0]===u.lang.split('-')[0])
  if(v)u.voice=v
  else if(voices.length){say('선택 언어의 음성이 없습니다. 서버 음성 또는 기기 언어 팩이 필요합니다.');return finish()}
  u.volume=$('dub').value/100;u.rate=queue.length>2?1.1:1;u.onend=finish;u.onerror=()=>{if(rev===audioEpoch)say('통역 음성을 재생하지 못했습니다. 자막을 확인하세요.');finish()}
  speechSynthesis.speak(u)
 }
 if(!x.url)return browser()
 const a=playing=new Audio(x.url);x.url=null;a.volume=$('dub').value/100;a.playbackRate=queue.length>2?1.1:1
 a.onended=finish;let tried=false
 const fallback=()=>{if(!tried){tried=true;a.pause();browser()}}
 a.onerror=fallback;a.play().catch(fallback)
}
function showCaption(d){
 const row=el('article'),info=el('small',d.name+' · '+d.src+(d.typed?' · 채팅':'')),orig=el('p',d.text),out=el('b',d.pending?'번역 중…':'')
 orig.dir=out.dir='auto';row.append(info,orig,out)
 const box=$('lines'),bottom=box.scrollHeight-box.scrollTop-box.clientHeight<80
 box.append(row);const x={...d,row,label:out,done:false}
 captions.set(d.id,x)
 if(captions.size>500){const id=captions.keys().next().value;captions.get(id).row.remove();captions.delete(id)}
 filterLines();if(bottom)box.scrollTop=box.scrollHeight
 if(d.pending&&readAloud){
  queue.push(x)
  setTimeout(()=>{if(!x.done){x.done=true;pump()}},30000)
 }
}
function translated(d){
 const x=captions.get(d.id)
 if(!x||d.to!==$('to').value)return
 x.label.textContent=d.out||'번역 실패 · 원문 확인'
 x.out=d.out;x.done=!d.wait;filterLines()
 $('lines').scrollTop=$('lines').scrollHeight
 pump()
}
function voiceReady(d){
 const x=captions.get(d.id)
 if(x&&queue.includes(x)&&d.to===$('to').value){x.url=d.url;x.done=true;pump()}
}
$('clear').onclick=()=>{stopVoice();$('lines').replaceChildren();captions.clear()}
$('speak').onclick=()=>{
 $('human').value=readAloud?'original':'';$('raw').value=85;readAloud=!readAloud;post('state',{voice:readAloud})
 if(!readAloud)stopVoice()
 $('speak').textContent=readAloud?'통역 음성 끄기':'통역 음성 켜기'
 $('speak').setAttribute('aria-pressed',readAloud);unlock()
}
$('chat').onsubmit=e=>{e.preventDefault();const text=$('message').value.trim();if(text){post('say',{text,typed:true});$('message').value=''}}
const norm=t=>t.toLowerCase().replace(/[\p{P}\s]/gu,'')
function stopRec(){
 epoch++;clearTimeout(recTimer)
 if(rec){rec.onend=null;rec.onresult=null;rec.onerror=null;try{rec.abort()}catch{}rec=null}
 if(processor){processor.disconnect();processor.port.onmessage=null;processor=null}
 if(context){context.close().catch(()=>{});context=null}
}
async function startRec(){
 if(!live||!local.audio)return
 const token=++epoch
 const valid=()=>live&&local.audio&&token===epoch
 if($('engine').value==='server'){
  try{
   const ctx=context=new AudioContext({sampleRate:16000})
   await ctx.resume();await ctx.audioWorklet.addModule('vad.js')
   if(!valid())return
   processor=new AudioWorkletNode(ctx,'llano-vad')
   processor.port.onmessage=e=>{if(valid()&&ws.readyState===1)ws.send(e.data)}
   ctx.createMediaStreamSource(new MediaStream([local.audio])).connect(processor).connect(ctx.destination)
   $('status').textContent='서버 인식 중 · '+$('src').value
   return
  }catch{if(!valid())return;say('서버 음성 입력 실패 · 브라우저 인식으로 전환합니다.')}
 }
 if(!SR){say('음성 인식 미지원 · 채팅을 이용하세요.');return}
 let blocked=false
 const r=rec=new SR();r.lang=speech($('src').value);r.continuous=true;r.interimResults=true
 r.onresult=e=>{
  if(!valid())return
  for(let i=e.resultIndex;i<e.results.length;i++){
   const text=e.results[i][0].transcript.trim()
   if(!e.results[i].isFinal||!text)continue
   failures=0
   if(!echo.some(a=>a.until>Date.now()&&a.text===norm(text)))post('say',{text})
  }
 }
 r.onerror=e=>{if(!valid())return
  blocked=['not-allowed','service-not-allowed','language-not-supported','audio-capture'].includes(e.error)
  if(e.error!=='no-speech')failures++
  if(blocked||failures>=4){$('status').textContent='음성 인식 중지';say('음성 인식 불가 · 권한과 언어 설정을 확인하거나 채팅을 사용하세요.')}
 }
 r.onend=()=>{if(valid()&&!blocked&&failures<4)recTimer=setTimeout(()=>{if(valid())startRec()},400*2**failures)}
 try{r.start();$('status').textContent='브라우저 인식 · '+r.lang}catch{say('음성 인식 시작 실패 · 마이크를 다시 켜세요.')}
}
for(const id of ['src','to','engine'])$(id).onchange=()=>{
 if(!live)return
 post('state',{src:$('src').value,to:$('to').value})
 if(id==='to'){stopVoice();for(const x of captions.values())if(!x.done&&x.pending)x.label.textContent=x.out||'이전 언어'}
 else{stopRec();failures=0;startRec()}
}
function cleanup(){
 live=false;stopRec();stopVoice()
 for(const t of Object.values(local))t.stop()
 local={};lk?.disconnect();lk=null
 for(const id of [...peers.keys()])drop(id)
 $('clear').click();$('meeting').hidden=true;$('lobby').hidden=false;$('invite').hidden=true;$('setup').append($('settings'))
 $('mic').textContent='마이크 켜기';$('cam').textContent='영상 켜기';$('hand').textContent='손들기'
 for(const id of ['mic','cam','hand'])$(id).setAttribute('aria-pressed',false)
 $('join').textContent='다시 입장';$('heading').textContent='회의에 다시 입장하기'
}
$('leave').onclick=()=>{ws.close(1000);cleanup()}
addEventListener('pagehide',()=>{if(live){ws.close(1000);cleanup()}})

function filterLines(){
 const q=$('filter').value.trim().toLocaleLowerCase()
 for(const x of captions.values())x.row.hidden=!!q&&!x.row.textContent.toLocaleLowerCase().includes(q)
}
$('filter').oninput=filterLines
$('filterBtn').onclick=()=>{const f=$('filter');f.hidden=!f.hidden;if(f.hidden){f.value='';filterLines()}else f.focus()}
$('mixBtn').onclick=()=>$('mix').hidden=!$('mix').hidden
$('raw').oninput=()=>vol(duck)
$('dub').oninput=()=>{vol(duck);if(playing)playing.volume=$('dub').value/100}

$('human').onchange=()=>{
 const chosen=$('human').value
 readAloud=!chosen
 stopVoice()
 $('raw').value=chosen&&chosen!=='original'?0:85
 post('state',{voice:readAloud})
 $('speak').textContent=readAloud?'통역 음성 끄기':'자동 음성 켜기'
 $('speak').setAttribute('aria-pressed',readAloud)
 vol(false);unlock()
 if(chosen&&chosen!=='original')say('선택한 참가자의 실제 음성만 듣습니다. 다른 원음은 음량으로 조절하세요.')
}
