const slides = [...document.querySelectorAll('.slide')];
const controls = document.querySelector('.deck-nav');
const previous = document.getElementById('previous-slide');
const next = document.getElementById('next-slide');
const position = document.getElementById('slide-position');
const separator = document.documentElement.lang === 'en' ? 'of' : 'sur';
let active = 0;

function showSlide(index, updateURL = false) {
  if (index < 0 || index >= slides.length) return;
  active = index;
  slides.forEach((slide, slideIndex) => { slide.hidden = slideIndex !== active; });
  previous.setAttribute('aria-disabled', String(active === 0));
  next.setAttribute('aria-disabled', String(active === slides.length - 1));
  position.textContent = `${active + 1} ${separator} ${slides.length}`;
  if (updateURL) {history.replaceState(null, '', '#' + slides[active].id);controls.scrollIntoView({block:'nearest'});}
}

function readHash() {
  const index = slides.findIndex(slide => '#' + slide.id === location.hash);
  showSlide(index < 0 ? 0 : index);
}

previous.addEventListener('click', () => showSlide(active - 1, true));
next.addEventListener('click', () => showSlide(active + 1, true));
window.addEventListener('hashchange', readHash);
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft') showSlide(active - 1, true);
  if (event.key === 'ArrowRight') showSlide(active + 1, true);
});

readHash();
controls.hidden = false;
const printButton=document.querySelector('#kw-print');
if(printButton){printButton.hidden=false;printButton.addEventListener('click',()=>window.print());}
