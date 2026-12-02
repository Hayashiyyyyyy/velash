/* VE:LASH FX 4 (desktop polish): auto-hiding header, ambient cursor light,
   page-hero mouse depth, collection film strip (horizontal scroll scene) */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(min-width: 901px) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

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
      // each frame: depth by distance from screen centre + inner image drift
      let best = 0, bestD = 9;
      items.forEach((it, i) => {
        const r = it.getBoundingClientRect();
        if (r.bottom < -50 || r.top > innerHeight + 50) return;   // off screen vertically: nothing to update
        const d = (r.left + r.width / 2 - innerWidth / 2) / innerWidth;
        if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
        if (reduce) return;
        setStyle(it, '--fd', clamp(1 - Math.abs(d) * 1.4).toFixed(2));
        const img = it.querySelector('img');
        if (img) setStyle(img, 'translate', `${(d * -12).toFixed(1)}% 0`);
        const k = Math.max(-1, Math.min(1, d * (fine ? 1.6 : 1.3)));
        setStyle(it, 'transform', `perspective(1100px) rotateY(${(-k * (fine ? 26 : 44)).toFixed(2)}deg) translateZ(${(-Math.abs(k) * (fine ? 80 : 120)).toFixed(1)}px)`);
      });
      const label = String(best + 1).padStart(2, '0');
      if (now && now.textContent !== label) now.textContent = label;
    };
    rail.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    Frame.onScroll(update);
  }

  if (!fine || reduce) return;

  /* ---------- header tucks away on scroll down, returns on scroll up ---------- */
  const header = document.querySelector('.site-header');
  let lastY = scrollY, acc = 0;
  Frame.onScroll(() => {
    const y = scrollY, dy = y - lastY; lastY = y;
    acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
    if (y < 120 || acc < -30) setClass(header, 'is-hidden', false);
    else if (acc > 60) setClass(header, 'is-hidden', true);
  });

  /* ---------- ambient light that follows the cursor across the background ---------- */
  const glow = document.createElement('div');
  glow.className = 'ambient'; glow.setAttribute('aria-hidden', 'true');
  document.body.prepend(glow);
  let tx = innerWidth / 2, ty = innerHeight / 3, x = tx, y = ty;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; wake(); });

  /* ---------- page hero: title and floor shift with the mouse ---------- */
  const ph = document.querySelector('.page-hero');
  let hx = 0, hy = 0, mx = 0, my = 0;
  if (ph) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  // follows the pointer, then sleeps once it has caught up (no idle 60fps work)
  const wake = Frame.loop(() => {
    x = lerp(x, tx, 0.08); y = lerp(y, ty, 0.08);
    glow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (ph && scrollY < ph.offsetHeight) {
      hx = lerp(hx, mx, 0.07); hy = lerp(hy, my, 0.07);
      ph.style.setProperty('--hx', `${(hx * -36).toFixed(2)}px`);
      ph.style.setProperty('--hy', `${(hy * -18).toFixed(2)}px`);
      ph.style.setProperty('--fx', `${(hx * 60).toFixed(2)}px`);
    }
    return Math.abs(tx - x) + Math.abs(ty - y) > 0.5 || Math.abs(mx - hx) + Math.abs(my - hy) > 0.002;
  });
  wake();
})();
