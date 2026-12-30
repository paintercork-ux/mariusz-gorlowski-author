import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const site = 'https://mariuszgorlowski.com/';
const qr = 'https://getqrfinder.com/';
const authorId = site + '#author';
const facebook = 'https://www.facebook.com/MariuszGorlowskiAuthor/';
const links = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);

function structured(html, page) {
  const items = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(items.length, 1, page);
  const schema = JSON.parse(items[0][1]);
  assert.equal(schema['@context'], 'https://schema.org', page);
  assert.equal(schema.inLanguage, page.startsWith(site + 'pl/') ? 'pl' : 'en', page);
  return schema;
}

function checkAuthor(person, page) {
  assert.equal(person['@type'], 'Person', page);
  assert.equal(person['@id'], authorId, page);
  assert.equal(person.name, 'Mariusz Gorlowski', page);
  assert.equal(person.url, site, page);
}

for (const prefix of ['', 'pl/']) {
  test(prefix + 'profile and project agree on the founder, public launch and working links', () => {
    const home = read(prefix + 'index.html');
    const page = read(prefix + 'qr-finder/index.html');
    const profile = structured(home, site + prefix);
    const project = structured(page, site + prefix + 'qr-finder/');
    checkAuthor(profile.mainEntity, prefix);
    assert.deepEqual(profile.mainEntity.sameAs.toSorted(), [
      facebook,
      'https://www.linkedin.com/in/mariusz-gorlowski-9a982844a/',
      'https://www.youtube.com/@MariuszGorlowski'
    ]);
    assert.equal(profile.mentions['@id'], project.mainEntity['@id']);
    assert.equal(project.mainEntity.url, qr);
    checkAuthor(project.mainEntity.founder, prefix);
    for (const html of [home, page, read(prefix + 'qr-finder/articles/index.html')]) {
      assert.match(html, /<time datetime="2026-12-24">/);
      assert.ok(html.includes('href="' + qr + '"'));
    }
    assert.match(page, /class="[^"]*qfp-visit" href="https:\/\/getqrfinder\.com\/"/);
    assert.doesNotMatch(page, /preparing for the official launch|public launch when confirmed|przygotowania do oficjalnej premiery|terminie publicznego uruchomienia/i);
  });

  test(prefix + 'profile, press and essay pages link to the public Facebook page', () => {
    const press = prefix ? 'pl/writing/dla-mediow/' : 'writing/media-press/';
    for (const route of [prefix, press, prefix + 'writing/essays/']) {
      const html = read(route + 'index.html');
      const targets = [...html.matchAll(/<a\b[^>]*\bhref="(https:\/\/www\.facebook\.com\/[^"]*)"/g)];
      assert.deepEqual(targets.map(match => match[1]), [facebook], route);
    }
  });
}

test('published writing and QR FINDER articles identify the author and retain canonical URLs', () => {
  const articles = links.filter(url => /\/(?:qr-finder\/articles|writing\/essays|writing\/ai-in-practice|seven-faces-of-ai|siedem-twarzy-ai)\/[^/]+\/$|\/writing\/(?:ai-energy|energia-ai|two-cups|dwie-filizanki)\/$/.test(url));
  assert.ok(articles.some(url => url.endsWith('/articles/free-tools/')));
  for (const url of articles) {
    const html = read(url.slice(site.length) + 'index.html');
    const obj = structured(html, url);
    checkAuthor(obj.author, url);
    assert.equal(obj.mainEntityOfPage, url, url);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
    if (url.includes('/qr-finder/articles/')) {
      assert.equal(obj['@type'], 'Article', url);
      assert.equal(obj.about.url, qr, url);
      assert.ok(obj.headline && obj.description, url);
      assert.ok(obj.image.startsWith(site) && existsSync(new URL('../' + obj.image.slice(site.length), import.meta.url)), url);
      assert.equal(obj.datePublished, html.match(/<time datetime="([^"]+)"/)[1], url);
      assert.ok(html.includes('rel="author"'), url);
      assert.ok(html.includes('href="' + qr + '"'), url);
    }
  }
});
