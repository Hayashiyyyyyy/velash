/* VE:LASH product cards: swipe (phones) or arrows (desktop) through a product's photos without opening it,
   like a fashion-house catalogue. Native scroll-snap does the sliding; this only drives the arrows and the dots. */
(() => {
  const step = (track, dir) => track.scrollBy({ left: dir * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.pm-arrow');
    if (!btn) return;
    e.preventDefault();
    const track = btn.parentElement.querySelector('.pm-track');
    const n = track.children.length, i = Math.round(track.scrollLeft / track.clientWidth);
    // wrap around at either end
    if (btn.classList.contains('pm-next') && i >= n - 1) track.scrollTo({ left: 0, behavior: 'smooth' });
    else if (btn.classList.contains('pm-prev') && i <= 0) track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' });
    else step(track, btn.classList.contains('pm-next') ? 1 : -1);
  });
  // dots follow the photo on show (scroll events from every card track, one update per frame)
  const pending = new Set(); let raf = 0;
  document.addEventListener('scroll', (e) => {
    const t = e.target;
    if (!(t instanceof Element) || !t.classList.contains('pm-track')) return;
    pending.add(t);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      pending.forEach((track) => {
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        const dots = track.parentElement.querySelectorAll('.pm-dots i');
        dots.forEach((d, k) => d.classList.toggle('on', k === i));
      });
      pending.clear();
    });
  }, { capture: true, passive: true });
})();

// swatch dots on cards built into the page (product pages): colour from the catalogue via CSSOM
document.querySelectorAll('.pc-sw[data-swatch]').forEach((b) => { b.style.background = b.dataset.swatch; });
// once someone browses with the arrows / swipes, the hover photo steps aside so the chosen photo stays visible
document.addEventListener('scroll', (e) => {
  const t = e.target;
  if (t instanceof Element && t.classList.contains('pm-track') && t.scrollLeft > 4) t.parentElement.classList.add('pm-moved');
}, { capture: true, passive: true });
