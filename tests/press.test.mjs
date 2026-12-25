import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const origin = 'https://mariuszgorlowski.com';
const routes = { en: '/writing/media-press/', pl: '/pl/writing/dla-mediow/' };
const file = path => new URL('..' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const schema = page => JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const map = read('/sitemap.xml');

for (const [lang, path] of Object.entries(routes)) {
  const root = lang === 'pl' ? '/pl/' : '/';
  const page = read(path + 'index.html');
  const press = schema(page);
  const homepage = read(root + 'index.html');
  const profile = schema(homepage);
  const role = lang === 'pl' ? 'Przedsiębiorca' : 'Entrepreneur';

  test(lang + ' press and profile link the same author, verified accounts and QR FINDER', () => {
    assert.equal(press.url, origin + path);
    assert.equal(press.inLanguage, lang);
    assert.equal(profile.mainEntity.subjectOf.url, press.url);
    assert.equal(press.mainEntity['@id'], origin + '/#author');
    assert.equal(profile.mainEntity['@id'], press.mainEntity['@id']);
    assert.deepEqual(press.mainEntity.sameAs, profile.mainEntity.sameAs);
    assert.deepEqual(press.mainEntity.jobTitle, profile.mainEntity.jobTitle);
    assert.ok(press.mainEntity.jobTitle.includes(role));
    assert.equal(press.mentions.url, 'https://getqrfinder.com/');
    assert.equal(press.mentions.founder['@id'], press.mainEntity['@id']);
    for (const html of [homepage, page]) {
      assert.ok(html.includes('<span>' + role + '</span>'));
      assert.ok(html.includes('href="' + path + '"'));
      for (const account of press.mainEntity.sameAs) assert.ok(html.includes('href="' + account + '"'));
    }
    for (const [code, route] of Object.entries(routes)) {
      assert.ok(page.includes('hreflang="' + code + '" href="' + origin + route + '"'));
    }
    assert.ok(page.includes('href="' + root + 'contact/"'));
    assert.equal((page.match(/data-biography="/g) || []).length, 2);
    assert.doesNotMatch(page, /noindex|data:image\/|localhost|file:\/\//i);
  });

  test(lang + ' press photography is crawlable and consistent across markup, files and sitemap', () => {
    const images = [press.primaryImageOfPage, ...press.hasPart.image];
    const entry = map.split('<loc>' + press.url + '</loc>')[1].split('</url>')[0];
    const links = [...page.matchAll(/<img [^>]*src="([^"]+)"[^>]*alt="([^"]+)"[^>]*>/g)];
    assert.equal(links.length, 7);
    assert.equal(new Set(images.map(image => image.contentUrl)).size, 7);
    assert.equal((page.match(/<figure class="asset"/g) || []).length, 6);
    for (const [index, image] of images.entries()) {
      const [, src, caption] = links[index];
      assert.equal(image['@type'], 'ImageObject');
      assert.equal(image.contentUrl, origin + src);
      assert.equal(image.caption, caption);
      assert.ok(entry.includes('<image:loc>' + image.contentUrl + '</image:loc>'));
      assert.match(src, /^\/assets\/press\/mariusz-gorlowski-[a-z-]+\.(webp|jpg)$/);
      assert.ok(existsSync(file(src)));
      if (index) assert.ok(page.includes('href="' + src + '" download="' + src.split('/').pop() + '"'));
    }
    assert.equal(profile.mainEntity.image['@id'], images[1]['@id']);
  });
}

test('standard menus retain the correct press link across the public site', () => {
  for (const [, url] of map.matchAll(/<loc>(.*?)<\/loc>/g)) {
    const path = new URL(url).pathname;
    const html = read(path.endsWith('/') ? path + 'index.html' : path);
    const menu = html.match(/<nav [^>]*class="desktop-nav"[^>]*>([\s\S]*?)<\/nav>/);
    if (!menu) continue;
    const route = path.startsWith('/pl/') ? routes.pl : routes.en;
    assert.equal(menu[1].split('href="' + route + '"').length, 2, path);
    assert.match(html, /href="\/author-nav\.css/);
  }
});
