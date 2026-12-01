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
