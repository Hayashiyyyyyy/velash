/* VE:LASH: fade product images in once decoded (avoids blank white boxes while loading) */
(() => {
  const mark = (img) => {
    if (img.classList.contains('is-loaded')) return;
    const done = () => { img.classList.add('is-loaded'); const f = img.closest('.product-media, .t-media'); if (f && !img.classList.contains('photo')) f.classList.add('has-img'); };
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  };
  const scan = () => document.querySelectorAll('.product-media .tilt img, .t-media img:not(.t-hover)').forEach(mark);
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
