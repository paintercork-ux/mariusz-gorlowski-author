import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const id = '2026-12-23-on-the-other-side-of-silence';
const images = ['', '-homecoming', '-letter'].map(suffix => '/assets/essay-other-side-of-silence' + suffix + '.jpg');
const urls = { en: '/writing/essays/on-the-other-side-of-silence/', pl: '/pl/writing/essays/po-drugiej-stronie-ciszy/' };
const decode = s => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

for (const [lang, url] of Object.entries(urls)) {
  test('Christmas essay, images and closing passages (' + lang + ')', () => {
    const source = read('data/essays/' + (lang === 'pl' ? 'pl/' : '') + id + '.txt').trim().split(/\n\s*\n/);
    const title = source.shift();
    const page = read(url.slice(1) + 'index.html');
    assert.ok(page.includes('id="reader-title">' + title + '</h1>'));
    const body = page.split('data-reader-body>')[1].split('</div></article>')[0];
    const blocks = [...body.matchAll(/<p(?:\s[^>]+)?>(.*?)<\/p>|<hr[^>]*\/>/g)].map(m => m[1] === undefined ? '---' : decode(m[1]));
    assert.deepEqual(blocks, source);
    const figures = [...page.matchAll(/<figure class="reader-illustration">.*?<img src="([^"]+)".*?<\/figure>/g)];
    assert.deepEqual(figures.map(m => m[1]), images);
    for (const [, path] of figures) assert.ok(existsSync(path.slice(1)));
    assert.ok(figures[0].index < page.indexOf('data-reader-body>'));
    const parent = source.find(p => p.startsWith(lang === 'pl' ? 'Dopiero kiedy sami' : 'It’s often only when'));
    assert.ok(page.slice(0, figures[1].index).trimEnd().endsWith(parent + '</p>'));
    const closing = source.slice(source.indexOf('---') - 2, source.indexOf('---'));
    assert.ok(page.slice(0, figures[2].index).trimEnd().endsWith(closing[1] + '</p>'));
    assert.ok(body.indexOf(images[2]) < body.indexOf('<hr'));
    assert.deepEqual(JSON.parse(decode(page.match(/data-quote="([^"]+)"/)[1])).paragraphs, closing);
    for (const href of Object.values(urls)) assert.ok(page.includes('href="' + href + '"'));
    assert.ok(page.includes('property="og:image" content="https://mariuszgorlowski.com' + images[0] + '"'));
    assert.ok(read('sitemap.xml').includes('<loc>https://mariuszgorlowski.com' + url + '</loc>'));
    const feed = read((lang === 'pl' ? 'pl/' : '') + 'writing/essays/feed.xml');
    assert.equal(feed.split('<link>https://mariuszgorlowski.com' + url + '</link>').length, 2);
  });
}
