import test from 'node:test';
import assert from 'node:assert/strict';
import {normalisePath,sourceLabel,eventShape,dateWindow,localDay} from '../workers/author-statistics/core.mjs';
import worker from '../workers/author-statistics/index.mjs';
const allowed=new Set(['/','/pl/','/pl/writing/essays/demo/']);
test('canonical paths and private routes',()=>{
 assert.equal(normalisePath('/pl/index.html'),'/pl/');
 for(const p of ['/pl/powiadomienia/potwierdzono/','/author-statistics/preferences/','/x?secret=1','/../','//x','/thank-you.html'])assert.equal(normalisePath(p),null);
});
test('source attribution and domain boundaries',()=>{
 assert.equal(sourceLabel('facebook',''),'facebook');assert.equal(sourceLabel('', 'l.facebook.com'),'facebook');
 assert.equal(sourceLabel('newsletter',''),'newsletter');assert.equal(sourceLabel('', 'lnkd.in'),'linkedin');
 assert.equal(sourceLabel('', 'www.google.ie'),'google');assert.equal(sourceLabel('', 'facebook.com.evil.example'),'other');
 assert.equal(sourceLabel('', 'mariuszgorlowski.com'),'internal');assert.equal(sourceLabel('', ''),'direct');
});
test('only allowlisted aggregate fields survive',()=>{
 assert.deepEqual(eventShape({kind:'page',path:'/pl/',source:'linkedin',email:'private'},allowed,'IE'),{kind:'page',path:'/pl/',action:'',source:'linkedin',lang:'pl',country:'IE'});
 assert.equal(eventShape({kind:'desk',path:'/pl/writing/essays/demo/',source:'direct',action:'map'},allowed,'IE'),null);
 assert.equal(eventShape({kind:'desk',path:'/',source:'direct',action:'secret'},allowed,'IE'),null);
 assert.equal(eventShape({kind:'page',path:'/missing/',source:'direct'},allowed,'IE'),null);
});
test('Ireland dates and calendar week boundaries',()=>{
 assert.equal(localDay(new Date('2026-07-01T23:30:00Z')),'2026-07-02');
 assert.equal(dateWindow('week','2026-12-01').from,'2026-11-30');
 assert.equal(dateWindow('month','2026-12-01').from,'2026-12-01');
 assert.equal(dateWindow('7d','2026-12-01').from,'2026-11-25');
});
const env={AUTH_KEY:'a'.repeat(32),SESSION_KEY:'b'.repeat(48),DB:{prepare(){throw Error('DB should not be touched');}},COLLECT_ENABLED:'0'};
const req=(p,options)=>new Request('https://stats.example'+p,options);
test('stats fail closed without credentials and server secrets',async()=>{
 assert.equal((await worker.fetch(req('/api/stats'),env)).status,401);
 assert.equal((await worker.fetch(req('/api/stats'),{})).status,503);
 assert.equal((await worker.fetch(req('/api/stats',{headers:{Cookie:'__Host-authorstats=bad'}}),env)).status,401);
});
test('collector disabled and foreign origins rejected',async()=>{
 assert.equal((await worker.fetch(req('/api/collect',{method:'POST',headers:{Origin:'https://mariuszgorlowski.com'}}),env)).status,503);
 assert.equal((await worker.fetch(req('/api/collect',{method:'POST',headers:{Origin:'https://evil.example'}}),env)).status,403);
 assert.equal((await worker.fetch(req('/api/logout',{method:'POST',headers:{Origin:'https://evil.example'}}),env)).status,403);
});

import {readFileSync,readdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
test('every public page contains exactly one collector; opt-out/confirmation pages excluded',()=>{
 const root=resolve(import.meta.dirname,'..');
 const selected=p=>['index.html','pl/index.html','privacy.html','pl/privacy.html'].includes(p)||/^(?:pl\/)?(?:writing|qr-finder|contact|curiosity|notebook|ai-guide|seven-faces-of-ai|siedem-twarzy-ai)(?:\/[^/]+)*\/index\.html$/.test(p);
 const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()&&!['.git','node_modules','dist'].includes(x.name)?walk(resolve(dir,x.name)):x.isFile()&&x.name.endsWith('.html')?[resolve(dir,x.name)]:[]);
 const html=walk(root);
 for(const p of html){const rel=relative(root,p).replace(/\\/g,'/'),s=readFileSync(p,'utf8'),n=(s.match(/\/author-statistics\/collect\.js\?v=1/g)||[]).length;
  if(selected(rel))assert.equal(n,1,rel);
  if(/^author-statistics\/preferences\/|^(?:pl\/)?(?:notifications|powiadomienia|thank-you)/.test(rel))assert.equal(n,0,rel);
 }
});
test('collector requires consent, ignores owner-marked browsers, privacy controls, and local preview',async()=>{
 const code=readFileSync(resolve(import.meta.dirname,'../author-statistics/collect.js'),'utf8');
 function simulate({marked=false,blocked=false,host='mariuszgorlowski.com',dnt='0',click=false,consent='yes',expired=false}={}){
  const events=[],handlers={};class FakeElement{closest(sel){return sel==='.atlas-entry'?this:null;}}
  const location={hostname:host,pathname:'/',search:''},document={referrer:'https://www.linkedin.com/',visibilityState:'visible',prerendering:false,addEventListener:(name,fn)=>handlers[name]=fn};
  new Function('location','localStorage','navigator','window','document','fetch','URL','URLSearchParams','Element',code)(location,{getItem(key){if(blocked)throw Error('blocked');if(key.endsWith('excluded-v1'))return marked?'1':null;return consent?JSON.stringify({value:consent,expires:Date.now()+(expired?-1:60000)}):null;}},{doNotTrack:dnt},{},document,(_,o)=>{events.push(JSON.parse(o.body));return Promise.resolve({ok:true});},URL,URLSearchParams,FakeElement);
  if(click&&handlers.click)handlers.click({isTrusted:true,target:new FakeElement()});
  return events;
 }
 for(const opts of [{marked:true},{blocked:true},{dnt:'1'},{host:'localhost'},{consent:null},{consent:'no'},{expired:true}])assert.deepEqual(simulate({...opts,click:true}),[]);
 assert.deepEqual(simulate({click:true}),[{kind:'page',path:'/',source:'linkedin',consent:'granted'},{kind:'desk',path:'/',source:'linkedin',consent:'granted',action:'map'}]);
});


function exerciseConsent(code,{path='/pl/',initial=null,owner=false,choose=null,clickDesk=true}={}){
 const events=[],handlers={},store=new Map();
 if(initial)store.set('author-statistics-consent-v1',JSON.stringify({value:initial,expires:Date.now()+60000}));
 if(owner)store.set('author-statistics-excluded-v1','1');
 class Elem{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.handlers={};this.textContent='';this.className='';}
  append(...items){for(const x of items){x.parent=this;this.children.push(x);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  setAttribute(key,val){this[key]=val;}
  addEventListener(key,fn){this.handlers[key]=fn;}
  closest(sel){return sel==='.atlas-entry'&&this.tagName==='desk'?this:null;}
 }
 const body=new Elem('body'),head=new Elem('head'),footer=new Elem('footer');body.append(footer);
 const doc={body,head,referrer:'https://www.facebook.com/',visibilityState:'visible',prerendering:false,createElement:t=>new Elem(t),querySelector:s=>s==='footer'?footer:null,addEventListener:(key,fn)=>handlers[key]=fn};
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 new Function('location','localStorage','navigator','window','document','fetch','URL','URLSearchParams','Element',code)({hostname:'mariuszgorlowski.com',pathname:path,search:''},storage,{}, {},doc,(_,o)=>{events.push(JSON.parse(o.body));return Promise.resolve({ok:true});},class {constructor(u){this.hostname=u.split('/')[2];}},class{get(){return null}},Elem);
 const all=node=>[node,...node.children.flatMap(all)],initialNodes=all(body),banner=initialNodes.find(e=>e.className==='author-stats-consent');
 const before=events.length,buttons=initialNodes.filter(e=>e.tagName==='button').map(e=>({label:e.textContent,choice:e.dataset.choice})),details=initialNodes.some(e=>e.tagName==='details'),heading=initialNodes.find(e=>e.tagName==='strong')?.textContent;
 if(choose){const b=initialNodes.find(e=>e.dataset.choice===choose);if(!b)throw Error('Missing button');b.handlers.click();}
 if(clickDesk&&handlers.click)handlers.click({isTrusted:true,target:new Elem('desk')});
 return {before,events,banner:!!banner,remainingBanner:all(body).some(e=>e.className==='author-stats-consent'),buttons,details,heading,footerLink:footer.children.length===1,stored:JSON.parse(store.get('author-statistics-consent-v1')||'null')};
}

test('bilingual consent banner and actual button interactions',()=>{
 const code=readFileSync(resolve(import.meta.dirname,'../author-statistics/collect.js'),'utf8');
 const pl=exerciseConsent(code,{choose:'yes'}),en=exerciseConsent(code,{path:'/',choose:'no'});
 assert.equal(pl.heading,'Cookies i prywatność');
 assert.deepEqual(pl.buttons.map(b=>b.label),['Akceptuję','Odrzucam']);
 assert.equal(en.heading,'Cookies and privacy');
 assert.deepEqual(en.buttons.map(b=>b.label),['Accept','Decline']);
 assert.equal(pl.before,0);assert.deepEqual(pl.events.map(e=>e.kind),['page','desk']);
 assert.equal(en.before,0);assert.deepEqual(en.events,[]);assert.equal(en.stored.value,'no');
 assert.equal(pl.remainingBanner,false);assert.equal(en.remainingBanner,false);
 assert.equal(pl.details,true);assert.equal(en.details,true);assert.equal(pl.footerLink,true);
 const owner=exerciseConsent(code,{owner:true,initial:'yes'});
 assert.equal(owner.banner,false);assert.deepEqual(owner.events,[]);
 const declined=exerciseConsent(code,{initial:'no'});
 assert.equal(declined.banner,false);assert.deepEqual(declined.events,[]);
 const undecided=exerciseConsent(code,{});
 assert.equal(undecided.banner,true);assert.deepEqual(undecided.events,[]);
});
