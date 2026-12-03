/* VE:LASH collection film strip: vertical scroll -> horizontal motion (desktop), swipe (phones) */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(min-width: 901px) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- collection film strip: vertical scroll -> horizontal motion (desktop), swipe (phones) ---------- */
  const film = document.getElementById('film');
  const rail = document.getElementById('film-rail');
  if (film && rail) {
    const items = [...rail.children];
    const now = document.getElementById('film-now');
    const bar = document.getElementById('film-bar');
    let over = 0;
    const pinned = () => fine && !reduce;
    const measure = () => {
      if (!pinned()) { film.style.height = ''; over = 0; rail.style.transform = ''; return; }
      over = Math.max(0, rail.scrollWidth - innerWidth + 64);
      film.style.height = `${innerHeight + over}px`;
    };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    const update = () => {
      let p;
      if (over) {
        const r = film.getBoundingClientRect();
        p = clamp(-r.top / Math.max(1, film.offsetHeight - innerHeight));
        setStyle(rail, 'transform', `translate3d(${(-p * over).toFixed(1)}px,0,0)`);
      } else {
        const fr = film.getBoundingClientRect();
        if (fr.bottom < 0 || fr.top > innerHeight) return;   // phones: strip off screen, nothing to update
        p = clamp(rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth));
      }
      if (bar) setStyle(bar, 'transform', `scaleX(${p.toFixed(3)})`);
      // which scene is nearest the centre (for the counter)
      let best = 0, bestD = 9;
      items.forEach((it, i) => {
        const r = it.getBoundingClientRect();
        if (r.bottom < -50 || r.top > innerHeight + 50) return;   // off screen vertically: nothing to update
        const d = (r.left + r.width / 2 - innerWidth / 2) / innerWidth;
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
      });
      const label = String(best + 1).padStart(2, '0');
      if (now && now.textContent !== label) now.textContent = label;
    };
    rail.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    Frame.onScroll(update);
  }

})();
