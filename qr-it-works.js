const photo = document.getElementById('photo');
const stage = photo.querySelector('.stage');
const img = stage.querySelector('img');
const caption = photo.querySelector('#caption');
const zoom = photo.querySelector('#zoom');
const replay = document.querySelector('.qrf-interactive');
const pl = document.documentElement.lang === 'pl';
const zoomLabel = zoom.textContent;
const photoLabel = photo.getAttribute('aria-label');

function resize(large) {
  img.classList.toggle('big', large);
  zoom.setAttribute('aria-pressed', String(large));
  zoom.textContent = large ? (pl ? 'Dopasuj do ekranu' : 'Fit to screen') : zoomLabel;
  const fit = Math.min(stage.clientWidth, stage.clientHeight * img.naturalWidth / img.naturalHeight);
  img.style.width = large ? Math.max(img.naturalWidth, fit * 1.6) + 'px' : '';
  stage.scrollTop = 0;
  stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
}

function showNotification() {
  stage.replaceChildren(replay.querySelector('.device-window').cloneNode(true));
}

for (const button of document.querySelectorAll('.qra-article .enlarge')) {
  button.addEventListener('click', () => {
    const source = button.querySelector('img');
    img.src = source.currentSrc || source.src;
    img.alt = source.alt;
    const label = button.closest('figure').querySelector('figcaption')?.innerText || '';
    caption.textContent = label.replace(/\n+/g, ' · ');
    caption.hidden = !label;
    photo.setAttribute('aria-label', photoLabel);
    photo.showModal();
    resize(false);
  });
}
img.addEventListener('click', () => resize(!img.classList.contains('big')));
zoom.addEventListener('click', () => {
  if (stage.contains(img)) resize(!img.classList.contains('big'));
  else showNotification();
});
replay.addEventListener('click', () => {
  caption.hidden = true;
  caption.textContent = '';
  photo.setAttribute('aria-label', pl ? 'Powiadomienie QR FINDER' : 'QR FINDER notification');
  zoom.textContent = pl ? 'Odtwórz ponownie' : 'Replay';
  zoom.removeAttribute('aria-pressed');
  showNotification();
  photo.showModal();
});
photo.addEventListener('close', () => {
  if (!stage.contains(img)) stage.replaceChildren(img);
});
photo.querySelector('#dismiss').addEventListener('click', () => photo.close());
stage.addEventListener('click', e => {
  if (e.target === stage) photo.close();
});
