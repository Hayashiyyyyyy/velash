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
})();
