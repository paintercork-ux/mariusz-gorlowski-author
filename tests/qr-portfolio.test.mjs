import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Bilingual QR FINDER portfolio preserves copper, product types, Books, privacy and article links',()=>{
 const css=read('qr-portfolio.css');
 assert.match(css,/grid-auto-rows:1fr/);
 assert.match(css,/aspect-ratio:4\/3/);
 assert.match(css,/aspect-ratio:1290\/1219/);
 assert.match(css,/qfp-book-types>span\{display:grid;place-items:center/);
 assert.match(css,/tags\.webp"\][\s\S]*?object-fit:contain/);
 assert.ok(existsSync(new URL('../assets/qr-finder/editorial/tag-silicone.webp',import.meta.url)));
 const items=JSON.parse(read('data/publications.json')).filter(p=>p.type==='qr_finder');
 assert.equal(items.length,5);
 for(const prefix of ['', 'pl/']){
  const page=read(prefix+'qr-finder/index.html');
  assert.equal((page.match(/class="qfp-card"/g)||[]).length,4);
  assert.match(page,/miedź|copper/i);
  assert.match(page,/QR FINDER Books/);
  assert.match(page,/class="qfp-hero-tags"/);
  assert.match(page,/class="qfp-silicone-tag"/);
  assert.match(page,/Vehicle\/&#8203;Service Book/);
  assert.match(page,/Vehicle\/Service Book/);
  assert.match(page,/GPS/);
  assert.match(page,/data-preview-pending="film"/);
  const archive=read(prefix+'qr-finder/articles/index.html');
  assert.equal((archive.match(/class="qfp-article-feature"/g)||[]).length,1);
  assert.equal((archive.match(/class="qfp-article-entry"/g)||[]).length,4);
  assert.match(archive,/stickers-plant\.webp/);
  assert.doesNotMatch(archive,/stickers-tools\.webp/);
  assert.doesNotMatch(archive,/href="https:\/\/(www\.)?(facebook|linkedin)\.com/);
  for(const item of items){
   const path=prefix+'qr-finder/articles/'+item.article_slug+'/index.html';
   assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
   assert.ok(archive.includes('href="/'+prefix+'qr-finder/articles/'+item.article_slug+'/">'));
   assert.ok(existsSync(new URL('..'+item.article_image,import.meta.url)),item.article_image);
   const html=read(path);
   assert.ok(html.includes('https://mariuszgorlowski.com/'+prefix+'qr-finder/articles/'+item.article_slug+'/'));
  }
  for(const url of [...page.matchAll(/src="(\/assets\/qr-finder\/editorial\/[^"]+)"/g)].map(m=>m[1]))
    assert.ok(existsSync(new URL('..'+url,import.meta.url)),url);
 }
});
