/* VE:LASH Collection 02 teaser film (top page)
   - the file is fetched only when the section comes near (preload="none" until then)
   - muted loop that plays while on screen and pauses when scrolled away or when the tab is hidden
   - the button pauses / resumes (and stays paused once the viewer chose to pause)
   - no autoplay with reduced motion or data saver: the poster shows and the button starts it */
(() => {
  const root = document.getElementById('teaser');
  if (!root) return;
  const video = root.querySelector('video');
  const btn = root.querySelector('.teaser-toggle');
  // cover image: fetched about a screen before the film arrives (it used to load with the page, far below the fold)
  // PC (wide screens): a landscape cut of the film fills the whole screen; phones keep the vertical film
  const wide = matchMedia('(min-width: 901px) and (min-height: 561px)').matches && video.dataset.wide;
  if (wide) video.src = video.dataset.wide;   // a src on <video> takes the place of its <source> children
  if (video.dataset.poster) new IntersectionObserver(([e], o) => {
    if (e.isIntersecting) { video.poster = wide ? video.dataset.widePoster : video.dataset.poster; o.disconnect(); }
  }, { rootMargin: '100% 0px' }).observe(video);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);
  let userPaused = !!calm, onScreen = false;

  const label = () => {
    const playing = !video.paused;
    btn.classList.toggle('is-playing', playing);
    btn.setAttribute('aria-label', playing ? '一時停止' : '再生');
  };
  // the film is fetched only once it is actually on screen (visitors who never scroll don't download it; the poster shows until then)
  const fetchFilm = () => { if (video.preload === 'none') { video.preload = 'auto'; video.load(); } };
  const play = () => { fetchFilm(); video.play().then(label, label); };   // load first, then play (load() after play() would cancel it)
  const sync = () => { if (onScreen && !userPaused && !document.hidden) play(); else { video.pause(); label(); } };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(video);
  document.addEventListener('visibilitychange', sync);

  btn.addEventListener('click', () => {
    userPaused = !video.paused;
    if (userPaused) { video.pause(); label(); } else play();
  });
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  label();

  // thin playback line along the bottom of the film (runs only while playing)
  const bar = root.querySelector('.teaser-bar i');
  const phone = matchMedia('(max-width: 900px) and (orientation: portrait)');
  const placeBar = () => { const el = bar && bar.parentElement; if (el) (phone.matches ? root.querySelector('.teaser-copy') : root.querySelector('.teaser-media')).append(el); };
  placeBar(); phone.addEventListener('change', placeBar);
  const tick = () => {
    if (video.paused || !bar) return;
    if (video.duration) bar.style.transform = `scaleX(${(video.currentTime / video.duration).toFixed(4)})`;
    requestAnimationFrame(tick);
  };
  video.addEventListener('play', () => requestAnimationFrame(tick));

  // hero scroll cue: glide down to the film without adding #teaser to the address (a reload then starts at the top as usual)
  const cue = document.querySelector('.scroll-cue');
  if (cue) cue.addEventListener('click', (e) => { e.preventDefault(); root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); });

  // the copy rises in as the stage locks in place (phones: once the film has almost filled the screen)
  Frame.onScroll(() => {
    const r = root.getBoundingClientRect();
    setClass(root, 'is-in', r.top <= innerHeight * (phone.matches ? 0.12 : 0.3) && r.bottom > innerHeight * 0.5);
  });
})();
