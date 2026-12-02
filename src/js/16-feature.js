/* VE:LASH featured slides (Apple / Anker style gallery)
   - native scroll-snap track: swipe on phones, drag-free trackpad scroll and arrows on desktop
   - auto-advance: the active pill fills like a progress bar, then the next slide glides in
   - pauses off screen, while the tab is hidden, and via the play/pause button; respects reduced motion */
(() => {
  const root = document.getElementById('feature');
  if (!root) return;
  const track = document.getElementById('fx-track');
  const slides = [...track.children];
  const dots = [...root.querySelectorAll('.fx-dots button')];
  const play = root.querySelector('.fx-play');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0, playing = !reduce, onScreen = false;

  slides.forEach((s) => { const im = s.querySelector('img'); if (im && im.dataset.pos) im.style.objectPosition = im.dataset.pos; });

  const left = (i) => slides[i].offsetLeft - (track.clientWidth - slides[i].clientWidth) / 2;
  const goTo = (i, smooth = true) => {
    index = (i + slides.length) % slides.length;
    track.scrollTo({ left: left(index), behavior: smooth && !reduce ? 'smooth' : 'auto' });
    mark();
  };
  function mark() {
    slides.forEach((s, k) => { s.classList.toggle('is-active', k === index); s.setAttribute('aria-hidden', String(k !== index)); });
    dots.forEach((d, k) => {
      d.classList.toggle('is-active', k === index);
      d.setAttribute('aria-current', k === index ? 'true' : 'false');
      // restart the fill animation on the active pill
      const bar = d.querySelector('i');
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    });
    root.classList.toggle('is-paused', !(playing && onScreen && !document.hidden));
  }

  // the active pill's fill animation drives the timing (CSS keeps it smooth and in sync)
  dots.forEach((d, k) => {
    d.addEventListener('click', () => goTo(k));
    d.querySelector('i').addEventListener('animationend', () => { if (k === index && playing) goTo(index + 1); });
  });
  root.querySelector('.fx-prev').addEventListener('click', () => goTo(index - 1));
  root.querySelector('.fx-next').addEventListener('click', () => goTo(index + 1));
  play.addEventListener('click', () => {
    playing = !playing;
    play.classList.toggle('is-off', !playing);
    play.setAttribute('aria-label', playing ? '一時停止' : '再生');
    mark();
  });

  // user swipes / scrolls: follow the slide that settles in the centre
  let settle = 0;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const c = track.scrollLeft + track.clientWidth / 2;
      let best = 0, bd = Infinity;
      slides.forEach((s, k) => { const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - c); if (d < bd) { bd = d; best = k; } });
      if (best !== index) { index = best; mark(); }
    }, 90);
  }, { passive: true });

  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; mark(); }, { threshold: 0.35 }).observe(root);
  document.addEventListener('visibilitychange', mark);
  addEventListener('resize', () => goTo(index, false));
  if (reduce) { play.hidden = true; }
  goTo(0, false);
})();
