// Text, image links and both versions of the biography are available without JS.
const byId = id => document.getElementById(id);
const bios = [...document.querySelectorAll('[data-biography]')];
const cards = [...document.querySelectorAll('#bank .asset')];
const copy = byId('clip');
const status = byId('reply');
let activeBio = bios[0];
let resetStatus;

function addSelector(attribute, apply) {
  const buttons = document.querySelectorAll('button[data-' + attribute + ']');
  function select(button) {
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    apply(button.dataset[attribute]);
  }
  for (const button of buttons) button.addEventListener('click', () => select(button));
  select(buttons[0]);
}

addSelector('length', choice => {
  activeBio = bios.find(bio => bio.dataset.biography === choice);
  for (const bio of bios) bio.hidden = bio !== activeBio;
  status.textContent = '';
});

function plainText() {
  return [...activeBio.querySelectorAll('p')]
    .map(p => p.textContent.replaceAll('\u00a0', ' ')).join('\n\n');
}

copy.addEventListener('click', async () => {
  const selected = activeBio;
  try {
    await navigator.clipboard.writeText(plainText());
    if (selected !== activeBio) return;
    status.textContent = copy.dataset.done;
  } catch {
    if (selected !== activeBio) return;
    const paragraphs = selected.querySelectorAll('p');
    const range = document.createRange();
    range.setStartBefore(paragraphs[0]);
    range.setEndAfter(paragraphs[paragraphs.length - 1]);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = copy.dataset.fallback;
  }
  clearTimeout(resetStatus);
  resetStatus = setTimeout(() => { status.textContent = ''; }, 3500);
});

byId('download-txt').addEventListener('click', () => {
  const pl = document.documentElement.lang === 'pl';
  const full = activeBio === bios[1];
  const suffix = pl ? (full ? 'PL-biogram-rozszerzony' : 'PL-biogram-krotki')
                    : (full ? 'EN-full-bio' : 'EN-short-bio');
  const file = new Blob(['\uFEFF', plainText().replaceAll('\n', '\r\n'), '\r\n'],
    {type: 'text/plain;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'Mariusz-Gorlowski-' + suffix + '.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
});

addSelector('filter', category => {
  for (const card of cards) {
    card.hidden = category !== 'all' && card.dataset.category !== category;
  }
});

const dialog = byId('lightbox');
const image = dialog.querySelector('img');
const detail = dialog.querySelector('.detail');
const download = dialog.querySelector('[download]');
let current;

function show(card) {
  current = card;
  const source = card.querySelector('img');
  const file = card.querySelector('[download]');
  image.src = source.src;
  image.alt = source.alt;
  byId('modalName').textContent = card.querySelector('h3').textContent;
  dialog.querySelector('p').textContent = card.dataset.note || card.querySelector('p').textContent;
  dialog.querySelector('.spec').textContent = card.dataset.spec;
  detail.hidden = !card.dataset.source;
  if (detail.hidden) detail.removeAttribute('href');
  else detail.href = card.dataset.source;
  download.href = file.href;
  download.download = file.download;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function move(step) {
  const visible = cards.filter(card => !card.hidden);
  show(visible[(visible.indexOf(current) + step + visible.length) % visible.length]);
}

if (typeof dialog.showModal === 'function') {
  for (const card of cards) {
    const link = card.querySelector('.asset-view');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(card);
    });
  }
  dialog.querySelector('.prev').addEventListener('click', () => move(-1));
  dialog.querySelector('.next').addEventListener('click', () => move(1));
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  });
}
document.body.classList.add('press-ready');
