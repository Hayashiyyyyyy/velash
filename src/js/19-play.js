/* VE:LASH smoothness + small playful touches
   - pages: next page is prefetched when a link is hovered / touched, so navigation feels instant
   - New Drop shelf (desktop): grab and throw it with the mouse; it glides to a stop and settles on a card
   - product stories: tap a colour dot to glide to that colour
   - headings: tap a big title on phones and its letters hop (desktop already ripples on hover)
   - header logo: a quick flip on hover (desktop)
   - leaving the tab changes its title for a moment */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(min-width: 901px) and (pointer: fine)').matches;

  /* ---------- prefetch internal pages on intent ---------- */
  const done = new Set();
  const prefetch = (a) => {
    const href = a && a.getAttribute('href');
    if (!href || a.target === '_blank' || /^(https?:|mailto:|tel:|#)/.test(href)) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin || done.has(url.pathname)) return;
    done.add(url.pathname);
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.href = url.pathname;
    document.head.append(l);
  };
  document.addEventListener('pointerover', (e) => prefetch(e.target.closest('a')), { passive: true });
  document.addEventListener('touchstart', (e) => prefetch(e.target.closest('a')), { passive: true });

  /* ---------- tab title ---------- */
  const title = document.title;
  document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'まだここにいるよ — VE:LASH' : title; });

  if (reduce) return;

  /* ---------- story colour dots: tap to glide to that colour ---------- */
  document.querySelectorAll('.story').forEach((story) => {
    const steps = [...story.querySelectorAll('.story-step')];
    story.querySelectorAll('.story-swatches i').forEach((dot, k) => {
      dot.setAttribute('role', 'button'); dot.tabIndex = 0;
      dot.setAttribute('aria-label', (steps[k + 1] && steps[k + 1].querySelector('.story-k').textContent) || '');
      const go = () => {
        const st = steps[k + 1]; if (!st) return;
        const y = scrollY + st.getBoundingClientRect().top - innerHeight * 0.6 + Math.min(st.offsetHeight / 2, innerHeight * 0.3) + 4;
        if (window.lenis) window.lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y, behavior: 'smooth' });
      };
      dot.addEventListener('click', go);
      dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  });

  /* ---------- phones: tap a big heading and its letters hop ---------- */
  if (!fine) {
    document.addEventListener('click', (e) => {
      const t = e.target.closest('.section-title.split.in');
      if (!t || t.closest('a')) return;
      t.classList.remove('hop'); void t.offsetWidth; t.classList.add('hop');
    });
    document.addEventListener('animationend', (e) => {
      if (e.animationName === 'ch-hop') { const t = e.target.closest('.hop'); if (t && e.target === t._chars?.[t._chars.length - 1]) t.classList.remove('hop'); }
    });
  }

  if (!fine) return;

  /* ---------- New Drop shelf: mouse drag with momentum ---------- */
  const rail = document.getElementById('track-rail');
  if (rail) {
    let down = false, moved = false, x0 = 0, s0 = 0, lastX = 0, lastT = 0, v = 0, raf = 0;
    const settle = () => {
      // momentum: glide with friction, then let scroll-snap pick the nearest card
      v *= 0.94;
      rail.scrollLeft -= v * 16;
      if (Math.abs(v) > 0.05) raf = requestAnimationFrame(settle);
      else rail.classList.remove('is-dragging');
    };
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(raf);
      down = true; moved = false; x0 = lastX = e.clientX; s0 = rail.scrollLeft; lastT = performance.now(); v = 0;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 5) { moved = true; rail.classList.add('is-dragging'); }
      if (!moved) return;
      rail.scrollLeft = s0 - dx;
      const now = performance.now();
      v = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (moved) raf = requestAnimationFrame(settle);
    });
    rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    rail.addEventListener('dragstart', (e) => e.preventDefault());
  }
})();
