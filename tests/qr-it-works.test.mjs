import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL('..' + path, import.meta.url), 'utf8');
const site = 'https://mariuszgorlowski.com';
const paths = { en: '/qr-finder/articles/it-works/', pl: '/pl/qr-finder/articles/it-works/' };
const assets = '/assets/qr-finder/articles/it-works-';

for (const [lang, path] of Object.entries(paths)) {
  test('It Works! (' + lang + ') has the two photographs, both scan counts and the correct shop link', () => {
    const page = read(path + 'index.html');
    const archive = read(path.replace('it-works/', 'index.html'));
    const system = read(path.replace('articles/it-works/', 'index.html'));
    const url = site + path;
    assert.ok(archive.includes('href="' + path + '"'));
    assert.ok(system.includes('href="' + path + '"'));
    assert.ok(read('/sitemap.xml').includes('<loc>' + url + '</loc>'));
    assert.ok(page.includes('property="og:url" content="' + url + '"'));
    assert.ok(page.includes('property="og:image" content="' + site + assets + 'card.jpg"'));
    assert.ok(page.includes('data-share-article'));
    for (const [code, route] of Object.entries(paths)) {
      assert.ok(page.includes('hreflang="' + code + '" href="' + site + route + '"'));
      assert.ok(page.includes('href="' + site + route + '" lang="' + code + '"'));
    }
    const images = [...page.matchAll(/<img [^>]*src="([^"]+)"[^>]*alt="([^"]+)"/g)];
    assert.deepEqual(images.map(m => m[1]), ['kadjar','sticker','total','today'].map(id => assets + id + '.webp'));
    for (const [, src] of images) assert.ok(existsSync(new URL('..' + src, import.meta.url)), src);
    assert.ok(existsSync(new URL('..' + assets + 'icon.png', import.meta.url)));
    assert.match(images[2][2], /52/);
    assert.match(images[3][2], /50/);
    assert.ok(page.includes(lang === 'pl' ? '49 nowych skanów' : '49 new scans'));
    assert.ok(page.includes('href="https://getqrfinder.com/shop/stickers#car-sticker"'));
  });
}
