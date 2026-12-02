/* VE:LASH scroll-speed "elastic" motion (phones + desktop)
   - the scroll speed drives a spring; blocks lean back in 3D and skew while you scroll fast, then wobble back into place
   - lookbook grids: columns lag behind each other (the right column trails), so the grid ripples as you scroll
   - big titles bend letter by letter (the letters on the right trail behind)
   - the loop sleeps as soon as everything has settled */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const phone = matchMedia('(max-width: 900px)').matches;
  const amp = phone ? 0.6 : 0.55;   // desktop scrolls in smaller, smoother steps (Lenis): calmer amplitude

  const blocks = [...document.querySelectorAll(
    phone
      ? '.product-grid, .news-list'   // phones: only plain blocks (moving swipe rails / photo grids broke layout and touch)
      : '.look-grid, .product-grid, .news-list, .look-split',
  )];
  const cards = phone ? [] : [...document.querySelectorAll('.look-grid > .look-card, .look-grid > .look-text')];
  const titles = [...document.querySelectorAll('.section-title, .look-text h3, .pdp-title')];
  const charsOf = (t) => t._chars || [];

  // column factor: 0 for the left edge of its grid, 1 for the right edge
  let col = new Map();
  const measure = () => {
    col = new Map(cards.map((c) => {
      const g = c.parentElement.getBoundingClientRect(), r = c.getBoundingClientRect();
      return [c, g.width ? (r.left + r.width / 2 - g.left) / g.width : 0.5];
    }));
  };
  measure(); addEventListener('resize', measure); addEventListener('load', measure);

  let lastY = scrollY, w = 0, vel = 0, idle = 0;
  // on-screen flags come from an IntersectionObserver: no layout reads inside the animation loop
  // (reading positions between style writes forced a full style recalc every element, every frame)
  const vis = new IntersectionObserver((es) => es.forEach((e) => { e.target._vis = e.isIntersecting; }), { rootMargin: '80px 0px' });
  [...blocks, ...cards, ...titles].forEach((el) => vis.observe(el));
  const visible = (el) => el._vis === true;

  const step = () => {
    const y = Frame.y, dy = y - lastY; lastY = y;
    const target = Math.max(-16, Math.min(16, dy * 0.32)) * amp;
    // under-damped spring: follows the scroll, then overshoots a little and wobbles back
    vel += (target - w) * 0.14;
    vel *= 0.8;
    w += vel;
    const still = Math.abs(w) < 0.02 && Math.abs(vel) < 0.02 && dy === 0;
    if (still) { w = 0; vel = 0; }

    for (const b of blocks) {
      setStyle(b, 'transform', still || !visible(b) ? '' : `perspective(1000px) rotateX(${(w * 0.75).toFixed(1)}deg) skewY(${(w * 0.16).toFixed(2)}deg)`);
    }
    for (const c of cards) {
      if (still || !visible(c)) { setStyle(c, 'translate', ''); continue; }
      const f = 0.4 + (col.get(c) ?? 0.5) * 1.6;
      setStyle(c, 'translate', `0 ${(-w * f * 2.2).toFixed(1)}px`);
    }
    for (const t of titles) {
      if (!t._n) { t._n = Math.max(1, charsOf(t).length - 1); t.style.setProperty('--n', t._n); }
      // letters read --bend from their heading (see 15-play.css): one write per heading, not per letter
      const v = still || !visible(t) ? '0' : (-w).toFixed(1);
      if (t._bend !== v) { t._bend = v; t.style.setProperty('--bend', v); }
    }
    if (still) { idle++; return idle < 2; }
    idle = 0;
    return true;
  };
  const wake = Frame.loop(step);
  Frame.onScroll(wake);
})();
