/* VE:LASH: fade product images in once decoded (avoids blank white boxes while loading) */
(() => {
  const mark = (img) => {
    if (img.classList.contains('is-loaded')) return;
    const done = () => { img.classList.add('is-loaded'); const f = img.closest('.product-media, .t-media'); if (f && !img.classList.contains('photo')) f.classList.add('has-img'); };
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  };
  // decode photos about a screen before they come into view (off the main thread), so the first frame that shows
  // them does not have to turn a large AVIF into pixels mid-scroll — that was the hitch on phones
  const noop = () => {};
  const warm = (img) => {
    if (img.complete && img.naturalWidth) img.decode().catch(noop);
    else img.addEventListener('load', () => img.decode().catch(noop), { once: true });
  };
  const near = 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { near.unobserve(e.target); warm(e.target); }
  }), { rootMargin: '100% 0px 100% 0px' });
  const seen = new WeakSet();
  const scan = () => {
    document.querySelectorAll('.product-media .tilt img, .t-media img:not(.t-hover)').forEach(mark);
    if (near) document.querySelectorAll('main img').forEach((img) => { if (!seen.has(img)) { seen.add(img); near.observe(img); } });
  };
  scan();
  // product grids / rails are rendered from JS: watch for new images
  // rescan only when elements are added (text updates such as the HUD clock used to trigger a full-page search every frame)
  let queued = false;
  new MutationObserver((ms) => {
    if (queued || !ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1))) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }).observe(document.body, { childList: true, subtree: true });
})();

/* run the card cross-fade only while the card is visible (CSS pauses it otherwise) */
(() => {
  if (!('IntersectionObserver' in window)) { document.documentElement.classList.add('xf-on'); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('xf-on', e.isIntersecting)), { rootMargin: '10% 0px' });
  const seen = new WeakSet();
  const scan = () => document.querySelectorAll('.product-card, .t-card').forEach((c) => { if (!seen.has(c)) { seen.add(c); io.observe(c); } });
  scan();
  new MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true });
})();
