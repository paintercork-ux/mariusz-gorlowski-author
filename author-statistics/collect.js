(() => {
 'use strict';
 if(!['mariuszgorlowski.com','www.mariuszgorlowski.com'].includes(location.hostname))return;
 const endpoint='https://mariusz-author-statistics.getqrfinder.workers.dev/api/collect';
 const marker='author-statistics-excluded-v1';
 const path=location.pathname.replace(/\/index\.html$/,'/');
 function excluded(){
  try{return localStorage.getItem(marker)==='1'||navigator.globalPrivacyControl===true||['1','yes'].includes(navigator.doNotTrack)||window.doNotTrack==='1';}
  catch{return true;}
 }
 if(excluded())return;
 let host='';try{host=document.referrer?new URL(document.referrer).hostname:'';}catch{}
 const utm=new URLSearchParams(location.search).get('utm_source');
function sourceLabel(utm,host){
 const src=String(utm||'').trim().toLowerCase(),h=String(host||'').toLowerCase().replace(/\.$/,'');
 const is=name=>h===name||h.endsWith('.'+name);
 if(['facebook','fb','meta'].includes(src))return 'facebook';
 if(['linkedin','li','lnkd'].includes(src))return 'linkedin';
 if(['newsletter','email','brevo'].includes(src))return 'newsletter';
 if(['google','bing','duckduckgo'].includes(src))return src;
 if(!h)return 'direct';if(is('mariuszgorlowski.com'))return 'internal';
 if(is('facebook.com')||is('fb.com')||is('fb.me'))return 'facebook';
 if(is('linkedin.com')||is('lnkd.in'))return 'linkedin';
 if(/^(?:[a-z0-9-]+\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(h))return 'google';
 if(is('bing.com'))return 'bing';if(is('duckduckgo.com'))return 'duckduckgo';return 'other';
}

 const source=sourceLabel(utm,host);
 function send(kind,action){
  if(excluded()||document.prerendering)return;
  const payload={kind,path,source};if(action)payload.action=action;
  try{void fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});}catch{}
 }
 let counted=false;
 function view(){if(counted||document.visibilityState!=='visible'||document.prerendering)return;counted=true;send('page');}
 view();document.addEventListener('visibilitychange',view,{passive:true});document.addEventListener('prerenderingchange',view,{passive:true});
 if(path!=='/'&&path!=='/pl/'&&path!=='/pl')return;
 const selectors=[
  ['.curiosity-qr','qr'],['[data-notebook-open]','quotes'],['.ai-guide-hotspot','pen'],['.atlas-entry','map'],
  ['.lamp-entry','lamp'],['.cup-entry','cup'],['[data-calendar-open]','calendar'],
  ['[data-calendar-select="yesterday"]','calendar-yesterday'],['[data-calendar-select="today"]','calendar-today'],['[data-calendar-select="tomorrow"]','calendar-tomorrow'],
  ['.v4-choice-writing:not([data-calendar-select])','writing-books'],['.v4-choice-qr','qr-finder']
 ];
 document.addEventListener('click',event=>{
  if(!event.isTrusted||!(event.target instanceof Element))return;
  for(const [selector,action]of selectors){if(event.target.closest(selector)){send('desk',action);break;}}
 },true);
})();
