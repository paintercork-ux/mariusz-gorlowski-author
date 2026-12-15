import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('archive thumbnails have one responsive frame based on Death of Curiosity', () => {
  const css = read('essay-magazine.css');
  const frames = [...css.matchAll(/\.essay-magazine \.magazine-entry \.magazine-image\s*\{([^}]+)\}/g)];
  const images = [...css.matchAll(/\.essay-magazine \.magazine-entry \.magazine-image img\s*\{([^}]+)\}/g)];
  assert.equal(frames.length, 1, 'one shared frame at every breakpoint');
  assert.match(frames[0][1], /aspect-ratio:\s*1290\s*\/\s*1219/);
  assert.match(frames[0][1], /width:\s*100%/);
  assert.equal(images.length, 1, 'no breakpoint may override the image dimensions');
  assert.match(images[0][1], /(?:^|;)width:\s*100%/);
  assert.match(images[0][1], /(?:^|;)height:\s*100%/);
  assert.match(images[0][1], /max-height:\s*none/);
  assert.match(images[0][1], /object-fit:\s*cover/);
  assert.match(css, /\.essay-magazine \.magazine-image img\{[^}]*height:auto;object-fit:contain/);
});

test('both language archives use the same illustrations and refreshed stylesheet', () => {
  const pages = ['writing/essays/index.html', 'pl/writing/essays/index.html'].map(read);
  const archives = pages.map(page => {
    assert.ok(page.includes('/essay-magazine.css?v=20261215-thumbnails-1'));
    const archive = page.split('<div class="magazine-grid">')[1];
    assert.ok(archive, 'archive grid exists');
    assert.match(archive, /essay-death-of-curiosity\.png" width="1290" height="1219"/);
    const images = [...archive.matchAll(/<article class="magazine-entry"><a class="magazine-image"[^>]*><img src="([^"]+)"/g)].map(m => m[1]);
    assert.ok(images.length >= 6, 'existing archive illustrations retained');
    return images;
  });
  assert.deepEqual(archives[0], archives[1]);
});

test('essay archive no longer displays original Facebook post links in either language', () => {
  for (const path of ['writing/essays/index.html', 'pl/writing/essays/index.html']) {
    const archive = read(path).split('<div class="magazine-grid">')[1].split('</section>')[0];
    assert.doesNotMatch(archive, /facebook\.com|Original post on Facebook|Oryginalny wpis na Facebook/i);
    assert.ok((archive.match(/class="magazine-read"/g) || []).length >= 6);
  }
  const essays = JSON.parse(read('data/publications.json')).filter(item => item.type === 'essay');
  assert.ok(essays.some(item => item.links.some(link => link.label === 'Facebook')), 'original source metadata is retained');
  assert.ok(read('scripts/essay_cards.py').includes('l["label"].strip().casefold() != "facebook"'));
});
