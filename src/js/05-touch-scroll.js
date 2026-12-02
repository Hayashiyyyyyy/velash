/* VE:LASH FX 3 (phones / touch): auto-hiding header, scroll-driven 3D rise for cards,
   photo depth, coverflow product rail, device-tilt for the 3D logo */
(() => {
  const touch = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!touch || reduce) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- header hides on scroll down, returns on scroll up ---------- */
  const header = document.querySelector('.site-header');
  let lastY = scrollY, acc = 0;

  /* ---------- scroll-driven 3D rise + photo depth ---------- */
  // browsers with native scroll-driven animations run the rise / depth in CSS (15-play.css), off the JS main thread
  const native = CSS.supports('animation-timeline: view()');
  const rise = native ? [] : [...document.querySelectorAll('.look-card, .product-card, .news-item, .look-split .big, .look-side > img, .contact-info dl, .viewer-stage')];
  const depth = native ? [] : [...document.querySelectorAll('.look-card:not(.contain) img, .look-split .big img')];

  function frame() {
    const y = Frame.y, dy = y - lastY; lastY = y;
    if (header && !document.body.classList.contains('menu-open')) {
      acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
      if (y < 80 || acc < -24) setClass(header, 'is-hidden', false);
      else if (acc > 30) setClass(header, 'is-hidden', true);
    }
    const H = innerHeight;
    // read every position first, then write: interleaving reads and writes forced a style recalc per element
    const rr = rise.map((el) => el.getBoundingClientRect());
    const dr = depth.map((img) => img.parentElement.getBoundingClientRect());
    rise.forEach((el, i) => {
      const r = rr[i];
      if (r.bottom < -40 || r.top > H + 40) return;
      // 0 when the element's top is at the bottom edge, 1 once it reaches 62% of the screen height
      const p = clamp((H - r.top) / (H * 0.38));
      const e = 1 - Math.pow(1 - p, 3);
      setStyle(el, 'rotate', e > 0.999 ? '' : `x ${((1 - e) * 22).toFixed(1)}deg`);
      setStyle(el, 'scale', e > 0.999 ? '' : (0.9 + e * 0.1).toFixed(3));
      setStyle(el, 'transformOrigin', '50% 100%');
    });
    depth.forEach((img, i) => {
      const r = dr[i];
      if (r.bottom < 0 || r.top > H) return;
      const d = (r.top + r.height / 2 - H / 2) / H;
      setStyle(img, 'translate', `0 ${(d * -9).toFixed(1)}%`);
      setStyle(img, 'scale', (1 + Math.min(0.16, Math.max(0, d) * 0.22)).toFixed(3));   // eases out of a slight zoom as it rises into view
    });
  }
  Frame.onScroll(frame);

  /* ---------- coverflow on the swipeable product rail ---------- */
  const rail = document.getElementById('track-rail');
  if (rail) {
    const cards = [...rail.children];
    const flow = () => {
      const c = innerWidth / 2;
      cards.forEach((card) => {
        const r = card.getBoundingClientRect();
        const d = clamp((r.left + r.width / 2 - c) / innerWidth, -1, 1);
        card.style.transform = `perspective(900px) rotateY(${(-d * 48).toFixed(2)}deg) translateZ(${(-Math.abs(d) * 120).toFixed(1)}px) scale(${(1 - Math.abs(d) * 0.1).toFixed(3)})`;
        card.style.opacity = (1 - Math.abs(d) * 0.45).toFixed(3);
      });
    };
    rail.addEventListener('scroll', () => requestAnimationFrame(flow), { passive: true });
    addEventListener('resize', flow);
    flow();
  }

  /* ---------- device tilt steers the 3D logo (Android; no permission prompt) ---------- */
  if (document.getElementById('hero-canvas') && typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) {
    let base = null, pending = null;
    addEventListener('deviceorientation', (ev) => {
      if (ev.gamma == null || ev.beta == null) return;
      if (!base) base = { g: ev.gamma, b: ev.beta };
      pending = ev;
      wake();
    });
    const wake = Frame.loop(() => {
      if (pending && scrollY < innerHeight) {
        const nx = clamp((pending.gamma - base.g) / 25, -1, 1);
        const ny = clamp((pending.beta - base.b) / 25, -1, 1);
        dispatchEvent(new PointerEvent('pointermove', { clientX: (nx + 1) / 2 * innerWidth, clientY: (ny + 1) / 2 * innerHeight }));
        pending = null;
      }
      return false;   // one dispatch per orientation event
    });
  }
})();
