import {SITE,ORIGINS,PERIODS,normalisePath,localDay,addDays,dateWindow,eventShape} from './core.mjs';
import {KNOWN_PAGES} from './known-pages.mjs';
const HEADER={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex,nofollow'};
const CSP="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const enc=new TextEncoder(),COOKIE='__Host-authorstats',TTL=14*86400;
const ready=e=>typeof e.AUTH_KEY==='string'&&e.AUTH_KEY.length>=24&&typeof e.SESSION_KEY==='string'&&e.SESSION_KEY.length>=32&&!!e.DB;
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...HEADER,'Content-Type':'application/json; charset=utf-8',...extra}});
const empty=(status,extra={})=>new Response(null,{status,headers:{...HEADER,...extra}});
const cors=o=>({'Access-Control-Allow-Origin':o,'Vary':'Origin'});
const originOK=(r,u)=>r.headers.get('Origin')===u.origin;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
function same(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));}
async function mac(s,key){const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(s)));}
async function issue(e){const value=(Math.floor(Date.now()/1000)+TTL)+'.'+hex(crypto.getRandomValues(new Uint8Array(16)));return value+'.'+await mac(value,e.SESSION_KEY);}
function cookie(s,age){return COOKIE+'='+s+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;}
async function authorised(req,e){
 if(!ready(e))return false;
 const s=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
 if(!/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(s))return false;
 const [exp,nonce,sig]=s.split('.'),now=Math.floor(Date.now()/1000);
 return +exp>now&&+exp<=now+TTL&&same(sig,await mac(exp+'.'+nonce,e.SESSION_KEY));
}
async function body(req,limit){
 if(Number(req.headers.get('Content-Length')||0)>limit||!req.body)throw Error('body');
 const reader=req.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('limit');}chunks.push(value);}}finally{reader.releaseLock();}
 const b=new Uint8Array(total);let off=0;for(const c of chunks){b.set(c,off);off+=c.byteLength;}return JSON.parse(new TextDecoder().decode(b));
}
const paths=new Set(KNOWN_PAGES);let lastSitemap=0,refreshInFlight=null;
async function permitPath(p){
 if(paths.has(p))return true;
 if(!p||!/^\/(?:pl\/)?(?:writing|qr-finder|seven-faces-of-ai|siedem-twarzy-ai|ai-guide|notebook|curiosity)(?:\/|$)/.test(p))return false;
 if(!refreshInFlight&&Date.now()-lastSitemap>300000){
  lastSitemap=Date.now();refreshInFlight=(async()=>{try{
   const r=await fetch(SITE+'/sitemap.xml',{redirect:'error',cf:{cacheTtl:300,cacheEverything:true}});
   if(!r.ok)return;const s=await r.text();if(s.length>250000)return;
   for(const m of s.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)){const u=new URL(m[1].trim());if(u.origin!==SITE)continue;const q=normalisePath(u.pathname);if(q)paths.add(q);}
  }catch{}finally{refreshInFlight=null;}})();
 }
 if(refreshInFlight)await refreshInFlight;return paths.has(p);
}
async function collect(req,e){
 const o=req.headers.get('Origin');if(!ORIGINS.includes(o))return empty(403);
 const c=cors(o);if(req.method==='OPTIONS')return empty(204,{...c,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'});
 if(req.method!=='POST')return empty(405,c);
 if(e.COLLECT_ENABLED!=='1'||!e.DB)return empty(503,c);
 if(req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'||req.cf?.botManagement?.verifiedBot||/bot\b|spider|crawler|facebookexternalhit|linkedinbot|preview|headlesschrome/i.test(req.headers.get('User-Agent')||''))return empty(204,c);
 let input;try{input=await body(req,1024);}catch{return empty(400,c);}
 if(input?.consent!=='granted')return empty(400,c);
 if(!await permitPath(normalisePath(input?.path)))return empty(400,c);
 const x=eventShape(input,paths,req.cf?.country);if(!x)return empty(400,c);
 try{await e.DB.prepare('INSERT INTO daily_counts(day,kind,path,action,source,lang,country,n) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(day,kind,path,action,source,lang,country) DO UPDATE SET n=n+1').bind(localDay(),x.kind,x.path,x.action,x.source,x.lang,x.country).run();return empty(204,c);}catch{return empty(503,c);}
}
async function login(req,e,url){
 if(req.method!=='POST'||!originOK(req,url))return json({error:'forbidden'},403);
 if(!ready(e))return json({error:'setup_required'},503);
 let a;try{a=await body(req,512);}catch{return json({error:'invalid'},400);}
 if(typeof a?.password!=='string'||a.password.length>200)return json({error:'invalid'},400);
 const bucket=Math.floor(Date.now()/600000);
 const q=await e.DB.prepare('INSERT INTO auth_throttle(id,bucket,attempts) VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN bucket=excluded.bucket THEN attempts+1 ELSE 1 END,bucket=excluded.bucket RETURNING attempts').bind(bucket).first();
 if(!q||q.attempts>12)return json({error:'rate_limited'},429);
 if(!same(await digest(a.password),await digest(e.AUTH_KEY)))return json({error:'unauthorised'},401);
 await e.DB.prepare('DELETE FROM auth_throttle WHERE id=1').run();
 return json({ok:true},200,{'Set-Cookie':cookie(await issue(e),TTL)});
}
async function stats(req,e,url){
 if(req.method!=='GET')return json({error:'method'},405);
 if(!ready(e))return json({error:'setup_required'},503);
 if(!await authorised(req,e))return json({error:'unauthorised'},401);
 const period=url.searchParams.get('period')||'7d';if(!PERIODS.includes(period))return json({error:'period'},400);
 const today=localDay(),started=/^\d{4}-\d{2}-\d{2}$/.test(e.STARTED_ON||'')?e.STARTED_ON:null,w=dateWindow(period,today,started),db=e.DB,range='day>=? AND day<=?';
 const rows=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results||[];
 const [summary,trend,pages,desk,sources,countries,languages]=await Promise.all([
  db.prepare("SELECT COALESCE(SUM(CASE WHEN day=? THEN n ELSE 0 END),0) AS today,COALESCE(SUM(CASE WHEN day>=? THEN n ELSE 0 END),0) AS week,COALESCE(SUM(CASE WHEN day>=? THEN n ELSE 0 END),0) AS month,COALESCE(SUM(n),0) AS total FROM daily_counts WHERE kind='page' AND day<=?").bind(today,w.week,w.month,today).first(),
  rows("SELECT day,SUM(n) n FROM daily_counts WHERE kind='page' AND "+range+" GROUP BY day ORDER BY day",w.trend,today),
  rows("SELECT path,lang,SUM(n) n FROM daily_counts WHERE kind='page' AND "+range+" GROUP BY path,lang ORDER BY n DESC,path LIMIT 250",w.from,today),
  rows("SELECT action,SUM(n) n FROM daily_counts WHERE kind='desk' AND "+range+" GROUP BY action ORDER BY n DESC",w.from,today),
  rows("SELECT source,SUM(n) n FROM daily_counts WHERE kind='page' AND "+range+" GROUP BY source ORDER BY n DESC",w.from,today),
  rows("SELECT country,SUM(n) n FROM daily_counts WHERE kind='page' AND "+range+" GROUP BY country ORDER BY n DESC",w.from,today),
  rows("SELECT lang,SUM(n) n FROM daily_counts WHERE kind='page' AND "+range+" GROUP BY lang ORDER BY n DESC",w.from,today)
 ]);
 const days=new Map(trend.map(r=>[r.day,Number(r.n)]));
 return json({summary,trend:Array.from({length:14},(_,i)=>{const day=addDays(w.trend,i);return {day,n:days.get(day)||0};}),pages,desk,sources,countries,languages,period,from:w.from,today,started,active:e.COLLECT_ENABLED==='1'});
}
export default {async fetch(req,e){
 const url=new URL(req.url);
 try{
  if(url.pathname==='/api/collect')return await collect(req,e);
  if(url.pathname==='/api/login')return await login(req,e,url);
  if(url.pathname==='/api/logout'){if(req.method!=='POST'||!originOK(req,url))return json({error:'forbidden'},403);return json({ok:true},200,{'Set-Cookie':cookie('',0)});}
  if(url.pathname==='/api/stats')return await stats(req,e,url);
  if(url.pathname.startsWith('/api/'))return json({error:'not_found'},404);
  if(!['GET','HEAD'].includes(req.method))return empty(405);
  if(!e.ASSETS)return empty(503);
  const a=await e.ASSETS.fetch(req),headers=new Headers(a.headers);for(const [k,v]of Object.entries(HEADER))headers.set(k,v);
  headers.set('Content-Security-Policy',CSP);return new Response(a.body,{status:a.status,headers});
 }catch{return json({error:'service_unavailable'},503);}
}};
