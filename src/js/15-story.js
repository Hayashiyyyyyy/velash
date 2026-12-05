/* VE:LASH product stories (Apple-style feature scroll), any number of .story sections
   - the photo stays pinned; the block of copy that reaches the reading line becomes active
   - photos simply cross-fade (no zoom, no sliding): calm and steady
   - one shared scroll handler; sections far off screen are skipped */
(() => {
  const roots = [...document.querySelectorAll('.story')];
  if (!roots.length) return;

  const stories = roots.map((root) => {
    const imgs = [...root.querySelectorAll('.story-frame img')];
    imgs.forEach((im) => { if (im.dataset.pos) im.style.objectPosition = im.dataset.pos; });
    const steps = [...root.querySelectorAll('.story-step')];
    // phones: captions live inside the pinned area (under the photo) and cross-fade; the step blocks only set the pace
    const caps = document.createElement('div');
    caps.className = 'story-caps';
    steps.forEach((st) => { const c = document.createElement('div'); c.className = 'story-cap'; c.innerHTML = st.innerHTML; caps.append(c); });
    const media = root.querySelector('.story-media');
    media.append(caps);
    return {
      root, imgs,
      steps, caps: [...caps.children],
      dots: [...root.querySelectorAll('.story-swatches i')],
      media,
      active: -1,
    };
  });

  const set = (s, i, pinned) => {
    if (s.imgs[i] && s.imgs[i].loading === 'lazy') s.imgs[i].loading = 'eager';   // the photo on show must load now
    if (pinned) { const nx = s.imgs[i + 1]; if (nx && nx.loading === 'lazy') nx.loading = 'eager'; }
    if (i === s.active) return;
    s.active = i;
    s.imgs.forEach((im, k) => im.classList.toggle('on', k === i));
    s.steps.forEach((el, k) => el.classList.toggle('on', k === i));
    s.caps.forEach((el, k) => el.classList.toggle('on', k === i));
    s.dots.forEach((d, k) => d.classList.toggle('on', k === i - 1));
  };

  const run = () => {
    const H = innerHeight;
    for (const s of stories) {
      const r = s.root.getBoundingClientRect();
      if (r.bottom < -H || r.top > H * 1.8) continue;
      if (s.imgs[0].loading === 'lazy') s.imgs[0].loading = 'eager';   // first photo: just before the section arrives
      const line = H * 0.6;
      let best = 0;
      // the copy sits in the middle of each block, so judge by the block's centre (photo and text switch together)
      s.steps.forEach((el, k) => { const b = el.getBoundingClientRect(); if (b.top + Math.min(b.height / 2, H * 0.3) < line) best = k; });
      set(s, best, r.top < H * 0.2);   // pinned: prefetch the next photo so the cross-fade never shows an empty frame
    }
  };
  Frame.onScroll(run);
})();
