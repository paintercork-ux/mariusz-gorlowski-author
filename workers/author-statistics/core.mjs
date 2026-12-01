export const SITE='https://mariuszgorlowski.com';
export const ORIGINS=[SITE,'https://www.mariuszgorlowski.com'];
export const SOURCES=['direct','facebook','linkedin','google','bing','duckduckgo','newsletter','internal','other'];
export const ACTIONS=['qr','quotes','pen','map','lamp','cup','calendar','calendar-yesterday','calendar-today','calendar-tomorrow','writing-books','qr-finder'];
export const PERIODS=['today','week','month','7d','30d','all'];
export function normalisePath(value){
 if(typeof value!=='string'||value.length>150||!/^\/[a-z0-9\/.-]*$/.test(value)||value.includes('//')||value.includes('..'))return null;
 let path=value.replace(/\/index\.html$/,'/');if(!path.endsWith('/')&&!path.endsWith('.html'))path+='/';
 if(/^\/(?:pl\/)?(?:notifications|powiadomienia|author-statistics|thank-you|preview-powiadomien)(?:[/.]|$)/.test(path))return null;
 return path;
}
export function localDay(date=new Date()){
 const x=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
 return x.year+'-'+x.month+'-'+x.day;
}
export function addDays(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function dateWindow(period,today,started){
 const week=addDays(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7)),month=today.slice(0,7)+'-01';
 const ranges={today,week,month,'7d':addDays(today,-6),'30d':addDays(today,-29),all:started||'1970-01-01'};
 return {today,week,month,from:ranges[period]||ranges['7d'],trend:addDays(today,-13)};
}
export function sourceLabel(utm,host){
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
export function eventShape(input,allowed,country){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const path=normalisePath(input.path);if(!path||!allowed.has(path)||!SOURCES.includes(input.source))return null;
 const lang=path.startsWith('/pl/')?'pl':'en';
 country=typeof country==='string'&&/^[A-Z]{2}$/.test(country)&&country!=='XX'?country:'ZZ';
 if(input.kind==='page')return {kind:'page',path,action:'',source:input.source,lang,country};
 if(input.kind==='desk'&&(path==='/'||path==='/pl/')&&ACTIONS.includes(input.action))return {kind:'desk',path,action:input.action,source:input.source,lang,country};
 return null;
}
