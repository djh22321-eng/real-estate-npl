'use strict';
(()=>{
const $=id=>document.getElementById(id), host='https://llano-api.djh22321.workers.dev/ceo/';
const live=location.origin==='https://llano.co.kr' && window.top===window;
$('login').hidden=!live;if(!live)$('login').style.display='none';
let token='',demo=false,active=false,epoch=0,busy=false,rec,timer,rows=[],pending,sim;
const tasks=[
['서버 점검','backup-status','서버상태|백업상태|사이트점검',d=>'사이트 '+d.sitesTotal+'곳 중 '+d.sitesOk+'곳 정상'],
['방문 현황','traffic','방문자|접속현황|오늘방문자|트래픽',d=>'오늘 조회 '+d.total+'회 · 명운사주 '+d.sites.saju.pv+'회 · 달결 '+d.sites.dalkyeol.pv+'회'],
['보안 경보','security-alerts','보안상태|보안점검|보안알림',d=>'기록된 경보 '+d.count+'건'],
['고객 문의','ai-cs','문의목록|미처리문의|고객센터',d=>'미처리 '+d.open+'건 · 오늘 접수 '+d.today+'건'],
['AI 사용량','usage-status','에이아이사용량|음성사용량',d=>'OpenAI '+d.openai.status+' · 음성 잔여량 '+d.elevenlabs.left],
['실시간 상담','saju-live','사주현황|상담현황|사주상담',()=> '사주·달결 현황 조회 완료']
];
function sample(){return [{'sitesTotal':6,sitesOk:5}, {total:85,sites:{saju:{pv:55},dalkyeol:{pv:30}}},{count:1},{open:1,today:1,tickets:[{id:'TEST-01',message:'상담 결과는 어디에서 확인하나요?'}]},{openai:{status:'ok'},elevenlabs:{left:3000}},{example:'예시 상담 3건'}]}
async function api(path,body,method=body?'POST':'GET',key=token){
 const r=await fetch(host+path,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{...(key?{'X-Admin-Token':key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 if(r.status===401&&active&&key===token)lock();
 if(!r.ok)throw Error('HTTP '+r.status);
 const d=await r.json();if(d.ok!==true)throw Error('응답 오류');return d
}
function reset(){clearTimeout(timer);if(active)timer=setTimeout(lock,300000)}
function stop(){const r=rec;rec=null;r?.abort();$('mic').textContent='● 눌러서 말하기';window.speechSynthesis?.cancel()}
function lock(){
 const key=token;epoch++;active=false;token='';stop();reset();rows=[];pending=null;busy=false;
 $('confirm').close();$('target').textContent=$('out').textContent=$('words').value=$('err').textContent='';
 $('desk').hidden=true;$('gate').hidden=false;$('mode').textContent='잠김';
 if(key)api('session',null,'DELETE',key).catch(()=>{if(!active)$('err').textContent='화면 잠김 · 서버 세션 종료 확인 실패'})
}
function enter(key){epoch++;token=key;demo=!key;sim=sample();active=true;$('gate').hidden=true;$('desk').hidden=false;$('mode').textContent=demo?'체험 · 예시 데이터':'운영 · 관리자';$('state').textContent='지시를 기다립니다';reset()}
$('demo').onclick=()=>enter('');
$('login').onsubmit=async e=>{e.preventDefault();if(!live||busy)return;busy=true;$('demo').disabled=true;
 const pin=$('pin').value;$('pin').value='';
 try{const d=await api('session',{pin,days:1,site:'voice'});if(!d.token)throw Error();enter(d.token)}catch{$('err').textContent='로그인 실패 · PIN과 서버 연결을 확인하세요.'}finally{busy=false;$('demo').disabled=false}}
$('lock').onclick=lock;window.addEventListener('pagehide',lock);
function say(s){$('state').textContent=s;if($('read').checked&&window.speechSynthesis){const u=new SpeechSynthesisUtterance((demo?'체험입니다. ':'')+s);u.lang='ko-KR';speechSynthesis.speak(u)}}
function add(parent,tag,s){const el=document.createElement(tag);el.textContent=s;parent.append(el);return el}
function ask(i){
 if(!active||busy||!rows[i]?.id){$('state').textContent='고객 문의 목록과 번호를 확인하세요';return}
 stop();reset();pending=rows[i];$('target').textContent=(demo?'체험 · ':'')+pending.id+'\n'+pending.message;$('confirm').showModal();$('cancel').focus()
}
$('cancel').onclick=()=> $('confirm').close();
$('approve').onclick=async()=>{
 if(!active||busy||!pending||!$('confirm').open)return;
 const t=pending,e=epoch;pending=null;$('confirm').close();busy=true;reset();$('state').textContent='처리 중';
 try{if(demo){sim[3].tickets=[];sim[3].open=0}else{
 const fresh=await api('ai-cs');if(epoch!==e)return;
 if(!fresh.tickets.some(x=>x.id===t.id&&x.message===t.message&&x.status!=='done'))throw Error();
 const d=await api('ai-cs/resolve',{id:t.id,by:'ceo',note:'음성 상황실 확인'});if(d.ticket.id!==t.id||d.ticket.status!=='done')throw Error()}
 if(e===epoch)say('문의 완료 처리됨')
 }catch{if(e===epoch)say('처리 여부를 확인할 수 없습니다. 문의 목록을 다시 조회하세요')}
 finally{if(e===epoch){busy=false;rows=[];$('out').replaceChildren()}}
};
async function run(raw){
 if(!active||$('confirm').open)return;
 stop();reset();$('words').value=raw;
 const s=raw.toLowerCase().replace(/[\s.,?!]/g,'').replace(/^(라노원|상황실)/,'').replace(/(보여줘|알려줘|보고해줘|해줘|해주세요|보여주세요|알려주세요)$/,'');
 if(/^(잠금|잠가줘|로그아웃)$/.test(s))return lock();
 if(busy)return;
 const m=s.match(/^(?:고객)?문의(\d+|일|이|삼)번완료(?:처리)?$/);if(m)return ask((Number(m[1])||' 일이삼'.indexOf(m[1]))-1);
 const list=/^(전체보고|전체|종합보고|전체점검|상황보고)$/.test(s)?tasks:tasks.filter(([name,,alias])=>[name.replaceAll(' ','').toLowerCase(),...alias.split('|')].includes(s));
 if(!list.length)return say('등록되지 않은 지시입니다. 화면의 업무 이름을 말씀하세요');
 const e=epoch;busy=true;rows=[];$('out').replaceChildren();$('state').textContent='조회 중';
 const results=await Promise.all(list.map(async t=>{try{return demo?sim[tasks.indexOf(t)]:await api(t[1])}catch{return null}}));
 if(e!==epoch)return;
 const report=list.map(([name,path,,summary],i)=>{
 const a=add($('out'),'article','');add(a,'h3',name);const d=results[i];
 try{if(!d)throw Error();const line=summary(d);add(a,'strong',line);
 if(path==='ai-cs'){rows=d.tickets;rows.forEach((t,j)=>{add(a,'p',(j+1)+'번 · '+t.message);add(a,'button',(j+1)+'번 완료 처리').onclick=()=>ask(j)})}
 else{const detail=add(a,'details','');add(detail,'summary','상세 보기');add(detail,'pre',JSON.stringify(d,null,2))}
 return line}catch{add(a,'p','조회 실패');return name+' 실패'}
 });busy=false;say(report.join('. '))
}
for(const name of ['전체 보고',...tasks.map(t=>t[0])])add($('menu'),'button',name).onclick=()=>run(name);
$('command').onsubmit=e=>{e.preventDefault();run($('words').value)};
$('mic').onclick=()=>{
 if(rec){stop();$('state').textContent='취소됨';return}if(busy||!active)return;
 stop();reset();try{const R=window.SpeechRecognition||window.webkitSpeechRecognition,r=rec=new R();r.lang='ko-KR';r.continuous=false;
 r.onresult=e=>{if(rec===r)run(e.results[0][0].transcript)};
 r.onerror=()=>{if(rec===r)$('state').textContent='인식 실패 · 마이크 권한을 확인하거나 입력하세요'};
 r.onend=()=>{if(rec===r)stop()};r.start();$('mic').textContent='듣는 중 · 눌러서 취소'
 }catch{rec=null;$('state').textContent='이 브라우저에서는 버튼이나 글자로 지시하세요'}
};
})();
