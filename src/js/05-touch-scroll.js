/* VE:LASH phones / touch: coverflow product rail, device-tilt for the 3D logo
   (card rise and photo depth are CSS scroll-driven animations in 15-play.css) */
(() => {
  const touch = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!touch || reduce) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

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
