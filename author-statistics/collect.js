(() => {
 'use strict';
 if(!['mariuszgorlowski.com','www.mariuszgorlowski.com'].includes(location.hostname))return;
 const endpoint='https://mariusz-author-statistics.getqrfinder.workers.dev/api/collect';
 const marker='author-statistics-excluded-v1',choiceKey='author-statistics-consent-v1';
 const path=location.pathname.replace(/\/index\.html$/,'/'),pl=path==='/pl'||path.startsWith('/pl/');
 function status(){
  try{
   if(localStorage.getItem(marker)==='1'||navigator.globalPrivacyControl===true||['1','yes'].includes(navigator.doNotTrack)||window.doNotTrack==='1')return 'blocked';
   const raw=localStorage.getItem(choiceKey);if(!raw)return 'unset';
   const c=JSON.parse(raw);return c&&['yes','no'].includes(c.value)&&Number(c.expires)>Date.now()?c.value:'unset';
  }catch{return 'blocked';}
 }
 function choose(value){
  try{localStorage.setItem(choiceKey,JSON.stringify({value,expires:Date.now()+180*86400000}));return status()===value;}catch{return false;}
 }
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

 let counted=false;
 function send(kind,action){
  if(status()!=='yes'||document.prerendering)return false;
  let host='';try{host=document.referrer?new URL(document.referrer).hostname:'';}catch{}
  const utm=new URLSearchParams(location.search).get('utm_source');
  const payload={kind,path,source:sourceLabel(utm,host),consent:'granted'};if(action)payload.action=action;
  try{void fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});return true;}catch{return false;}
 }
 function view(){if(counted||status()!=='yes'||document.visibilityState!=='visible'||document.prerendering)return;counted=send('page');}
 const labels=pl?{title:'Pomóż nam poznawać zainteresowania czytelników',desc:'Czy zgadzasz się na zbiorczy pomiar odsłon i kliknięć? Bez reklamowych trackerów, bez identyfikowania Ciebie. Odmowa nie ogranicza dostępu.',yes:'Zezwól',no:'Nie zezwalaj',settings:'Ustawienia pomiaru',privacy:'Prywatność'}:{title:'Help us understand what readers find interesting',desc:'Allow aggregate measurement of page views and clicks? No advertising trackers or individual visitor identifiers. Declining does not limit access.',yes:'Allow',no:'Decline',settings:'Analytics preferences',privacy:'Privacy'};
 function make(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content)e.textContent=content;return e;}
 function preferenceUI(){
  if(!document.body||!document.head||!document.createElement)return;
  const css=make('link');css.rel='stylesheet';css.href='/author-statistics/consent.css?v=1';document.head.append(css);
  const a=make('a','author-stats-preferences',labels.settings);a.href='/author-statistics/preferences/';
  const wrap=make('div','author-stats-preference-row');wrap.append(a);
  (document.querySelector('footer')||document.body).append(wrap);
  if(status()!=='unset')return;
  const aside=make('aside','author-stats-consent');aside.setAttribute('role','region');aside.setAttribute('aria-label',labels.title);
  const box=make('div','author-stats-consent-inner');
  const copy=make('div','author-stats-consent-copy'),title=make('strong','',labels.title),desc=make('p','',labels.desc),link=make('a','',labels.privacy);link.href=pl?'/pl/privacy.html':'/privacy.html';
  copy.append(title,desc,link);
  const buttons=make('div','author-stats-consent-actions'),no=make('button','',labels.no),yes=make('button','',labels.yes);
  no.type=yes.type='button';
  no.addEventListener('click',()=>{choose('no');aside.remove();});
  yes.addEventListener('click',()=>{const allowed=choose('yes');aside.remove();if(allowed)view();});
  buttons.append(no,yes);box.append(copy,buttons);aside.append(box);document.body.append(aside);
 }
 preferenceUI();view();document.addEventListener('visibilitychange',view,{passive:true});document.addEventListener('prerenderingchange',view,{passive:true});
 window.addEventListener?.('storage',e=>{if(e.key===choiceKey||e.key===marker)view();});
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
