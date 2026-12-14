import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Vehicle/Service Book article, archive, assets and canonical pages stay linked',()=>{
 const d=JSON.parse(read('data/publications.json')).find(p=>p.id==='2026-12-14-qr-vehicle-book');
 assert.equal(d.article_slug,'vehicle-service-book');assert.equal(d.status,'published');
 for(const lang of ['en','pl']){
  const prefix=lang==='pl'?'pl/':'',base=prefix+'qr-finder/articles/',path=base+d.article_slug+'/';
  const page=read(path+'index.html');
  assert.ok(read(base+'index.html').includes('href="/'+path+'"'));
  assert.ok(read('sitemap.xml').includes('<loc>https://mariuszgorlowski.com/'+path+'</loc>'));
  assert.equal((page.match(/<section class="qra-section"/g)||[]).length,8);
  assert.equal((page.match(/<figure class="qra-figure/g)||[]).length,3);
  assert.ok(page.includes('vehicle-social.jpg'));
  assert.ok(page.includes('href="/qr-article.css?v=1"'));
  for(const name of ['vehicle-workshop.png','vehicle-book-overview.jpg','vehicle-book-management.jpg','vehicle-social.jpg']){
    assert.ok(existsSync(new URL('../assets/qr-finder/articles/'+name,import.meta.url)));
  }
  assert.ok(!page.includes('SQR-99810'));
 }
});
