/* VE:LASH product story (Apple-style feature scroll)
   - the photo stays pinned; each block of copy that reaches the middle of the screen becomes active
   - the active photo cross-fades in with a slight settle (scale 1.06 -> 1); the others fade out
   - the head (title / sub / links) eases up in proportion to scroll, not on a timer */
(() => {
  const root = document.getElementById('story');
  if (!root) return;
  const imgs = [...root.querySelectorAll('.story-frame img')];
  const steps = [...root.querySelectorAll('.story-step')];
  const dots = [...root.querySelectorAll('.story-swatches i')];
  const head = root.querySelector('.story-head');
  const media = root.querySelector('.story-media');
  const phone = matchMedia('(max-width: 900px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  imgs.forEach((im) => { if (im.dataset.pos) im.style.objectPosition = im.dataset.pos; });

  let active = -1;
  const set = (i) => {
    if (i === active) return;
    active = i;
    imgs.forEach((im, k) => im.classList.toggle('on', k === i));
    steps.forEach((s, k) => s.classList.toggle('on', k === i));
    dots.forEach((d, k) => d.classList.toggle('on', k === i - 1));
    // warm up the next photo so the cross-fade never shows an empty frame
    const nx = imgs[i + 1]; if (nx && nx.loading === 'lazy') nx.loading = 'eager';
  };

  const run = () => {
    const H = innerHeight;
    // phones: the pinned photo covers the top of the screen, so a block counts once it shows up just below the photo
    const line = phone.matches && media ? Math.min(H * 0.92, media.getBoundingClientRect().bottom + 60) : H * 0.6;
    const r = root.getBoundingClientRect();
    if (r.bottom < -H || r.top > H * 2) return;
    let best = 0;
    steps.forEach((s, k) => { if (s.getBoundingClientRect().top < line) best = k; });
    set(best);
    if (!reduce && head) {
      const hr = head.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (H - hr.top) / (H * 0.55)));
      const e = 1 - Math.pow(1 - p, 3);
      head.style.setProperty('--hp', e.toFixed(3));
    }
  };
  Frame.onScroll(run);
})();
