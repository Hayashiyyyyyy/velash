/* VE:LASH phones: scroll-speed "elastic" motion
   - the scroll speed drives a spring; blocks lean back in 3D and skew while you fling, then wobble back into place
   - big titles bend letter by letter (the letters on the right trail behind)
   - the loop sleeps as soon as everything has settled */
(() => {
  const touch = matchMedia('(max-width: 900px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!touch || reduce) return;

  const blocks = [...document.querySelectorAll('.fx-track, .track-rail, .look-grid, .product-grid, .news-list, .look-split, .viewer-stage, .pdp-gallery')];
  const titles = [...document.querySelectorAll('.section-title, .fx-title, .page-hero h1, .pdp-title')];
  const charsOf = (t) => t._chars || [...t.querySelectorAll('.char, span')].filter((s) => !s.children.length);

  let lastY = scrollY, w = 0, vel = 0, idle = 0;
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.bottom > -60 && r.top < innerHeight + 60; };

  const step = () => {
    const y = scrollY, dy = y - lastY; lastY = y;
    const target = Math.max(-16, Math.min(16, dy * 0.32));
    // under-damped spring: follows the fling, then overshoots a little and wobbles back
    vel += (target - w) * 0.14;
    vel *= 0.8;
    w += vel;
    const still = Math.abs(w) < 0.02 && Math.abs(vel) < 0.02 && dy === 0;
    if (still) { w = 0; vel = 0; }

    for (const b of blocks) {
      if (!visible(b)) { if (b.style.transform) b.style.transform = ''; continue; }
      b.style.transform = still ? '' : `perspective(1000px) rotateX(${(w * 0.75).toFixed(2)}deg) skewY(${(w * 0.16).toFixed(2)}deg)`;
    }
    for (const t of titles) {
      if (!visible(t)) continue;
      const cs = charsOf(t), n = Math.max(1, cs.length - 1);
      cs.forEach((c, i) => {
        c.style.translate = still ? '' : `0 ${(-w * (0.3 + (i / n) * 2.2)).toFixed(2)}px`;
      });
    }
    if (still) { idle++; return idle < 2; }
    idle = 0;
    return true;
  };
  const wake = Frame.loop(step);
  Frame.onScroll(wake);
})();
