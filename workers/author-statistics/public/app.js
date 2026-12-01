(() => {
'use strict';
const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('pl-PL'),n=v=>fmt.format(Number(v)||0);
const names={direct:'Bezpośrednie / nieznane',facebook:'Facebook',linkedin:'LinkedIn',google:'Google',bing:'Bing',duckduckgo:'DuckDuckGo',newsletter:'Newsletter',internal:'Przejścia wewnętrzne',other:'Pozostałe źródła'};
const deskNames={qr:'Kod QR — ukryta wiadomość',quotes:'Księga cytatów',pen:'Pióro — AI w pigułce',map:'Mapa — 7 twarzy AI świata',lamp:'Lampka — energia AI',cup:'Kubek — opowiadanie',calendar:'Kalendarz — otwarcie','calendar-yesterday':'Wczoraj','calendar-today':'Dziś','calendar-tomorrow':'Jutro','writing-books':'Twórczość i książki — kafelek','qr-finder':'QR FINDER — kafelek'};
const titles={overview:'Ogólne',texts:'Teksty',desk:'Gabinet',sources:'Źródła',settings:'Ustawienia'};
const paths={'/':'Strona główna','/pl/':'Strona główna','/writing/':'Twórczość i książki','/pl/writing/':'Twórczość i książki','/writing/essays/':'Eseje','/pl/writing/essays/':'Eseje','/qr-finder/':'QR FINDER','/pl/qr-finder/':'QR FINDER','/qr-finder/articles/':'QR FINDER — artykuły','/pl/qr-finder/articles/':'QR FINDER — artykuły','/curiosity/':'Ukryta wiadomość','/pl/curiosity/':'Ukryta wiadomość','/notebook/':'Cytaty','/pl/notebook/':'Cytaty','/ai-guide/':'AI w pigułce','/pl/ai-guide/':'AI w pigułce','/writing/ai-energy/':'Ile prądu kosztuje odpowiedź AI?','/pl/writing/energia-ai/':'Ile prądu kosztuje odpowiedź AI?','/writing/two-cups/':'Two Cups','/pl/writing/dwie-filizanki/':'Dwie filiżanki','/writing/ai-in-practice/tapo-c320ws/':'Tapo C320WS','/pl/writing/ai-in-practice/tapo-c320ws/':'Tapo C320WS'};
const demo=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('demo')==='1';
let seq=0,tab='overview',installPrompt=null;
const el=(tag,cls,value)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(value!==undefined)x.textContent=value;return x;};
function list(id,rows,label){
 const box=$(id);box.replaceChildren();if(!rows.length){box.append(el('div','empty','Brak danych w wybranym okresie.'));return;}
 const max=Math.max(1,...rows.map(r=>Number(r.n)||0));
 for(const r of rows){const row=el('div','data-row'),line=el('div','data-line'),name=el('span','data-name',label(r)),value=el('strong','data-value',n(r.n)),progress=el('progress');
  progress.max=max;progress.value=Number(r.n)||0;progress.setAttribute('aria-label',label(r)+': '+n(r.n));line.append(name,value);row.append(line,progress);box.append(row);}
}
function chart(rows){
 const box=$('chart');box.replaceChildren();const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 320 144');svg.setAttribute('class','chart');svg.setAttribute('role','img');svg.setAttribute('aria-label','Odsłony przez ostatnie 14 dni: '+rows.map(r=>r.day+' '+n(r.n)).join(', '));
 const part=(tag,attrs,text)=>{const x=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))x.setAttribute(k,v);if(text!==undefined)x.textContent=text;svg.append(x);};
 const max=Math.max(1,...rows.map(r=>Number(r.n)||0));
 [0,1,2,3].forEach(i=>{const y=12+i*32;part('line',{x1:0,x2:320,y1:y,y2:y,class:'gridline'});});
 rows.forEach((r,i)=>{const h=96*(Number(r.n)||0)/max,x=3+i*22.6;part('rect',{x,y:108-h,width:16,height:h,rx:3,class:'bar'});if(i%3===0||i===13)part('text',{x:x+8,y:126,'text-anchor':'middle'},r.day.slice(8));});
 box.append(svg,el('p','muted','Najwyższa dzienna liczba odsłon: '+n(rows.some(r=>r.n)?max:0)));
}
function pageLabel(r){const p=r.path,last=p.split('/').filter(Boolean).pop()||'Strona główna';return (paths[p]||last.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase()))+' · '+String(r.lang||'').toUpperCase();}
function isText(r){return /^\/(?:pl\/)?writing\/(?:essays\/[^/]+|ai-in-practice\/[^/]+|ai-energy|energia-ai|two-cups|dwie-filizanki)\/$/.test(r.path);}
function country(r){if(r.country==='ZZ')return 'Nieustalony';try{return new Intl.DisplayNames(['pl'],{type:'region'}).of(r.country)||r.country;}catch{return r.country;}}
function fill(d){
 for(const k of ['today','week','month','total'])$(k).textContent=n(d.summary?.[k]);chart(d.trend||[]);
 list('language-list',d.languages||[],r=>r.lang==='pl'?'Polski':'Angielski');
 const pages=d.pages||[];list('text-list',pages.filter(isText),pageLabel);list('page-list',pages.filter(r=>!isText(r)),pageLabel);
 const counts=new Map((d.desk||[]).map(r=>[r.action,r.n]));const all=Object.keys(deskNames).map(action=>({action,n:counts.get(action)||0}));
 list('desk-list',all.filter(r=>!r.action.startsWith('calendar-')).sort((a,b)=>b.n-a.n),r=>deskNames[r.action]);
 list('calendar-list',all.filter(r=>r.action.startsWith('calendar-')),r=>deskNames[r.action]);list('qr-views',pages.filter(r=>/^(\/pl)?\/curiosity\/$/.test(r.path)),pageLabel);
 list('source-list',d.sources||[],r=>names[r.source]||r.source);list('country-list',d.countries||[],country);
 $('since').textContent=d.started?'Zbieranie danych od '+d.started+'. Czas Irlandii.':'Data rozpoczęcia nie została jeszcze ustawiona.';
 $('state').textContent=demo?'Podgląd demonstracyjny':d.active?'Pomiar aktywny':'Pomiar wyłączony';
}
function showAuth(){ $('dashboard').hidden=true;$('nav').hidden=true;$('refresh').hidden=true;$('login').hidden=false;for(const k of ['today','week','month','total'])$(k).textContent='—';for(const k of ['chart','language-list','text-list','page-list','desk-list','calendar-list','qr-views','source-list','country-list'])$(k).replaceChildren();}
function showDash(){$('dashboard').hidden=false;$('nav').hidden=false;$('refresh').hidden=false;$('login').hidden=true;}
function sample(){
 const dates=[12,18,14,34,26,19,42,37,48,29,30,51,43,24];
 const trend=dates.map((n,i)=>({day:'2026-11-'+String(i+17).padStart(2,'0'),n}));
 return {summary:{today:24,week:156,month:482,total:1284},trend,pages:[{path:'/writing/essays/can-you-fall-in-love-with-a-machine/',lang:'en',n:56},{path:'/pl/writing/essays/czy-mozna-pokochac-maszyne/',lang:'pl',n:30},{path:'/writing/ai-in-practice/tapo-c320ws/',lang:'en',n:22},{path:'/pl/',lang:'pl',n:44},{path:'/curiosity/',lang:'en',n:26},{path:'/writing/',lang:'en',n:34}],desk:Object.keys(deskNames).map((action,i)=>({action,n:[48,36,29,24,16,12,8,2,4,1,19,14][i]})),sources:[{source:'facebook',n:65},{source:'linkedin',n:48},{source:'google',n:28},{source:'direct',n:15}],countries:[{country:'PL',n:61},{country:'IE',n:48},{country:'GB',n:26},{country:'US',n:21}],languages:[{lang:'en',n:96},{lang:'pl',n:60}],started:'2026-11-01',active:false};
}
async function load(){
 if(demo){$('demo-label').hidden=false;$('exclude-link').removeAttribute('href');$('logout').hidden=true;$('period').disabled=true;showDash();fill(sample());return;}
 const mine=++seq;$('refresh').disabled=true;$('message').textContent='';
 try{const r=await fetch('/api/stats?period='+encodeURIComponent($('period').value),{cache:'no-store',credentials:'same-origin'});if(mine!==seq)return;
  if(r.status===401){showAuth();return;}
  if(!r.ok){const j=await r.json().catch(()=>({}));if(j.error==='setup_required'){showAuth();$('login-error').textContent='Panel nie został jeszcze skonfigurowany.';return;}throw Error('network');}
  const d=await r.json();if(mine!==seq)return;showDash();fill(d);$('message').textContent='';
 }catch{if(mine!==seq)return;showAuth();$('login-error').textContent='Nie można połączyć się z serwerem. Sprawdź internet i spróbuj ponownie.';}
 finally{if(mine===seq)$('refresh').disabled=false;}
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const p=$('password'),b=e.currentTarget.querySelector('button');b.disabled=true;$('login-error').textContent='';
 try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:p.value}),cache:'no-store',credentials:'same-origin'});p.value='';
  if(!r.ok){$('login-error').textContent=r.status===429?'Za dużo prób. Spróbuj ponownie później.':r.status===503?'Panel nie został jeszcze skonfigurowany.':'Nieprawidłowe hasło.';return;}await load();
 }catch{$('login-error').textContent='Brak połączenia z serwerem.';}finally{b.disabled=false;}
});
$('logout').addEventListener('click',async()=>{try{const r=await fetch('/api/logout',{method:'POST',credentials:'same-origin'});if(!r.ok)throw Error();++seq;showAuth();$('login-error').textContent='Wylogowano.';}catch{$('message').textContent='Nie udało się wylogować. Spróbuj ponownie online.';}});
$('refresh').addEventListener('click',load);$('period').addEventListener('change',load);
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;for(const k of Object.keys(titles))$('view-'+k).hidden=k!==tab;document.querySelectorAll('[data-tab]').forEach(x=>{if(x===b)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});$('heading').textContent=titles[tab];$('period').hidden=tab==='settings';window.scrollTo(0,0);}));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(!demo){installPrompt=e;$('install').hidden=false;}});
$('install').addEventListener('click',async()=>{if(!installPrompt)return;await installPrompt.prompt();installPrompt=null;$('install').hidden=true;});
window.addEventListener('appinstalled',()=>{$('install').hidden=true;});
if(!demo&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted){showAuth();load();}});
load();
})();
