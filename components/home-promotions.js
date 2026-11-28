(() => {
  const track = document.getElementById('featured-services');
  const controls = document.querySelector('.home-promo-controls');
  if (!track || !controls || track.children.length < 2) return;
  const slides = Array.from(track.children);
  const buttons = Array.from(controls.querySelectorAll('[data-promo-step]'));
  const indicator = controls.querySelector('[data-promo-indicator]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  let frame;
  function offset(slide) {
    return slide.getBoundingClientRect().left - slides[0].getBoundingClientRect().left;
  }
  function update() {
    const nearest = slides.reduce((best, slide, index) =>
      Math.abs(offset(slide) - track.scrollLeft) < Math.abs(offset(slides[best]) - track.scrollLeft) ? index : best, 0);
    selected = nearest;
    const position = String(nearest + 1).padStart(2, '0');
    if (indicator.textContent !== position) indicator.textContent = position;
    buttons[0].setAttribute('aria-disabled', String(nearest === 0));
    buttons[1].setAttribute('aria-disabled', String(nearest === slides.length - 1));
  }
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }, { passive: true });
  function move(step) {
    const target = selected + step;
    if (!slides[target]) return;
    track.scrollTo({ left: offset(slides[target]), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  buttons.forEach(button => button.addEventListener('click', () => move(Number(button.dataset.promoStep))));
  track.addEventListener('keydown', event => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  track.dataset.enhanced = '';
  controls.hidden = false;
  update();
})();
