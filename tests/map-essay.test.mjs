import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

const id = '2026-12-15-map-without-a-traveller';
const en = 'writing/essays/a-map-without-a-traveller/index.html';
const pl = 'pl/writing/essays/mapa-bez-wedrowca/index.html';
const image = 'assets/essay-map-without-a-traveller.jpg';
const read = p => readFileSync(p, 'utf8');
const decode = s => s.replace(/&(?:amp|lt|gt|quot|#x27);/g, a => ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#x27;':"'"})[a]);

test('Both new essay pages contain every approved paragraph and all three links', () => {
  for (const [lang, file] of [['en',en],['pl',pl]]) {
    const source = read('data/essays/' + (lang === 'pl' ? 'pl/' : '') + id + '.txt').trim().split(/\n\s*\n/);
    const title = source.shift();
    const html = read(file);
    const body = html.match(/<div class="essay-reader-body" data-reader-body>([\s\S]*?)<\/div><\/article>/)[1];
    const blocks = [...body.matchAll(/<p(?:\s[^>]+)?>([\s\S]*?)<\/p>|<hr[^>]*\/>/g)].map(m => m[1] === undefined ? '---' : decode(m[1].replace(/<[^>]*>/g,'')));
    assert.deepEqual(blocks,source);
    assert.ok(html.includes('<h1 class="reader-title" id="reader-title">'+title+'</h1>'));
    assert.equal((body.match(/class="v4-source-link"/g)||[]).length,3);
    assert.ok(html.includes('reader-editorial') && html.includes('essay-editorial.css'));
    assert.ok(html.includes('src="/'+image+'" width="1534" height="1025"'));
    for (const feature of ['data-reader-bookmark','data-reader-smaller','data-reader-larger','data-save-quote','newsletter-form']) assert.ok(html.includes(feature),feature);
  }
  const bytes=readFileSync(image);
  assert.deepEqual([...bytes.subarray(0,2)],[255,216]);
  assert.ok(bytes.length>100000);
});

test('The standard publications build reproduces both new essay pages, indexes and feeds', () => {
  const temp=mkdtempSync(join(tmpdir(),'map-essay-build-'));
  try {
    for(const file of ['data','scripts','writing','pl/writing','index.html','pl/index.html','qr-finder/articles/index.html','pl/qr-finder/articles/index.html','sitemap.xml']){
      const dest=join(temp,file);mkdirSync(dirname(dest),{recursive:true});cpSync(file,dest,{recursive:true});
    }
    execFileSync('python3',['scripts/build_publications.py'],{cwd:temp,stdio:'pipe'});
    for(const file of [en,pl,'index.html','pl/index.html','writing/essays/index.html','pl/writing/essays/index.html','writing/essays/feed.xml','pl/writing/essays/feed.xml','sitemap.xml','writing/essays/the-day-we-stop-saying-no/index.html','pl/writing/essays/dzien-w-ktorym-przestaniemy-mowic-nie/index.html']){
      assert.equal(readFileSync(join(temp,file),'utf8'),read(file),file);
    }
  } finally {rmSync(temp,{recursive:true,force:true});}
});
