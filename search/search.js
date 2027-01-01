const $=id=>document.getElementById(id)
let cfg={}
fetch('/meet/config').then(r=>r.json()).then(j=>{cfg=j;$('pin').hidden=!j.pin;$('status').textContent=j.web?'AI 웹 검색 · 출처와 검색 시각 표시':'AI 검색 키가 없습니다. 검색어를 입력하면 외부 검색 링크가 표시됩니다.'}).catch(()=>$('status').textContent='회의·검색 서버 연결 필요')
function link(url,title){
 const a=document.createElement('a');a.href=url;a.rel='noopener noreferrer';a.target='_blank';a.textContent=title;return a
}
$('form').onsubmit=async e=>{
 e.preventDefault();const q=$('q').value.trim();if(!q)return
 const urls=$('links'),box=$('result')
 urls.replaceChildren();box.replaceChildren()
 for(const [t,u] of [['네이버','https://search.naver.com/search.naver?query='],['Google','https://www.google.com/search?q='],['뉴스','https://news.google.com/search?q=']])urls.append(link(u+encodeURIComponent(q),t+' ↗'),'　')
 if(!cfg.web)return
 $('status').textContent='웹 자료를 확인하고 있습니다…';$('go').disabled=true
 try{
  const j=await (await fetch('/meet/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,pin:$('pin').value,style:$('style').value}),signal:AbortSignal.timeout(60000)})).json()
  if(!j.ok)throw Error(j.message)
  $('status').textContent='검색 시각 · '+new Date(j.time).toLocaleString()
  for(const part of j.parts){
   const p=document.createElement('p');let i=0
   for(const a of part.refs.sort((a,b)=>a.start_index-b.start_index)){
    if(a.start_index>=i)p.append(part.text.slice(i,a.start_index))
    p.append(link(a.url,' ['+(a.title||new URL(a.url).hostname)+'] '));i=Math.max(i,a.end_index)
   }
   p.append(part.text.slice(i));box.append(p)
  }
 }catch(e){$('status').textContent=e.message||'검색 실패'}finally{$('go').disabled=false}
}
