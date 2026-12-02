/* VE:LASH featured slides (Apple / Anker style gallery)
   - scroll-snap track: swipe on phones, trackpad / mouse drag / arrows / keys on desktop
   - slides change with a custom eased glide (not the browser's default smooth scroll)
   - every frame, each slide's distance from the centre drives its scale, dimming and an inner photo parallax
   - auto-advance: the active pill fills like a progress bar, then the next slide glides in
   - pauses off screen, on hover (desktop), while the tab is hidden and via play/pause; respects reduced motion */
(() => {
  const root = document.getElementById('feature');
  if (!root || matchMedia('(max-width: 900px)').matches) return;   // hidden on phones
  const track = document.getElementById('fx-track');
  const slides = [...track.children];
  const dots = [...root.querySelectorAll('.fx-dots button')];
  const play = root.querySelector('.fx-play');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let index = 0, playing = !reduce, onScreen = false, hovering = false;

  slides.forEach((s) => { const im = s.querySelector('img'); if (im && im.dataset.pos) im.style.objectPosition = im.dataset.pos; });

  /* ---- per-frame depth: scale / dim / parallax from the distance to the centre ---- */
  const paint = () => {
    const c = track.scrollLeft + track.clientWidth / 2;
    slides.forEach((s) => {
      const d = Math.max(-1, Math.min(1, (s.offsetLeft + s.clientWidth / 2 - c) / s.clientWidth));
      s.style.setProperty('--d', d.toFixed(4));
      s.style.setProperty('--a', Math.abs(d).toFixed(4));
    });
  };
  let painting = false;
  const schedule = () => { if (!painting) { painting = true; requestAnimationFrame(() => { painting = false; paint(); }); } };

  /* ---- custom glide: ease-in-out over ~1.1s, snap off while it runs ---- */
  const ease = (t) => (t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);   // quint in-out: slow start, fast middle, soft landing
  let anim = 0;
  const glide = (to, ms = 1100) => {
    cancelAnimationFrame(anim);
    const from = track.scrollLeft, dist = to - from;
    if (reduce || Math.abs(dist) < 1) { track.scrollLeft = to; paint(); return; }
    root.classList.add('is-gliding');
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      track.scrollLeft = from + dist * ease(t);
      paint();
      if (t < 1) anim = requestAnimationFrame(step);
      else root.classList.remove('is-gliding');
    };
    anim = requestAnimationFrame(step);
  };

  const left = (i) => slides[i].offsetLeft - (track.clientWidth - slides[i].clientWidth) / 2;
  const goTo = (i, smooth = true) => {
    index = (i + slides.length) % slides.length;
    if (smooth) glide(left(index)); else { track.scrollLeft = left(index); paint(); }
    mark();
  };
  function mark() {
    slides.forEach((s, k) => { s.classList.toggle('is-active', k === index); s.setAttribute('aria-hidden', String(k !== index)); });
    dots.forEach((d, k) => {
      d.classList.toggle('is-active', k === index);
      d.setAttribute('aria-current', k === index ? 'true' : 'false');
      const bar = d.querySelector('i');   // restart the fill animation on the active pill
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    });
    syncPause();
  }
  const syncPause = () => root.classList.toggle('is-paused', !(playing && onScreen && !hovering && !document.hidden));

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
  track.tabIndex = 0;
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
  });

  /* ---- desktop: hover pauses the timer, mouse drag throws the slides ---- */
  if (fine) {
    track.addEventListener('mouseenter', () => { hovering = true; syncPause(); });
    track.addEventListener('mouseleave', () => { hovering = false; syncPause(); });
    let down = false, moved = false, x0 = 0, s0 = 0, lastX = 0, lastT = 0, v = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(anim);
      down = true; moved = false; x0 = lastX = e.clientX; s0 = track.scrollLeft; lastT = performance.now(); v = 0;
      root.classList.add('is-gliding', 'is-dragging');
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) moved = true;
      track.scrollLeft = s0 - dx;
      const now = performance.now();
      v = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
      paint();
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false; root.classList.remove('is-dragging');
      // flick: a fast throw moves one slide even if the drag was short
      const dx = lastX - x0;
      let target = index;
      if (Math.abs(v) > .4 || Math.abs(dx) > track.clientWidth * .12) target = index + (dx < 0 ? 1 : -1);
      goTo(target);
    });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());
  }

  // user swipes / trackpad: follow the slide that settles in the centre
  let settle = 0;
  track.addEventListener('scroll', () => {
    schedule();
    if (root.classList.contains('is-gliding')) return;
    clearTimeout(settle);
    settle = setTimeout(() => {
      const c = track.scrollLeft + track.clientWidth / 2;
      let best = 0, bd = Infinity;
      slides.forEach((s, k) => { const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - c); if (d < bd) { bd = d; best = k; } });
      if (best !== index) { index = best; mark(); }
    }, 90);
  }, { passive: true });

  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; root.classList.toggle('is-in', e.isIntersecting); syncPause(); }, { threshold: 0.35 }).observe(root);
  document.addEventListener('visibilitychange', syncPause);
  addEventListener('resize', () => goTo(index, false));
  if (reduce) play.hidden = true;
  goTo(0, false);
})();
