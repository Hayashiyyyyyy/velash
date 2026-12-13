/* VE:LASH lookbook (top page): full-screen photos that cross-fade.
   Swipe (phones), arrows, ← → keys; advances on its own every 6s only while on screen and untouched
   (never with reduced motion). The line under the photo names what is worn and links to it. */
(() => {
  const root = document.getElementById('reel');
  if (!root || !root.classList.contains('lb')) return;
  const stage = root.querySelector('.lb-stage');
  const slides = [...root.querySelectorAll('.lb-slide')];
  const num = document.getElementById('lb-num');
  const item = document.getElementById('lb-item');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = slides.length;
  let i = 0, timer = 0, onScreen = false, held = false;

  const show = (k) => {
    i = (k + n) % n;
    slides.forEach((s, j) => {
      const on = j === i;
      s.classList.toggle('is-on', on);
      if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
      // warm the next photo so the fade never shows an empty frame
      if (j === (i + 1) % n) s.querySelector('img').loading = 'eager';
    });
    if (num) num.textContent = String(i + 1).padStart(2, '0');
    if (item) {
      item.href = slides[i].dataset.href;
      item.firstChild.textContent = slides[i].dataset.cap + ' ';
    }
  };
  const go = (d) => { show(i + d); restart(); };
  const restart = () => {
    clearTimeout(timer);
    if (!reduce && onScreen && !held && !document.hidden) timer = setTimeout(() => { show(i + 1); restart(); }, 6000);
  };

  root.querySelector('.lb-prev').addEventListener('click', () => go(-1));
  root.querySelector('.lb-next').addEventListener('click', () => go(1));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // swipe: a mostly horizontal drag of 40px or more turns the page; vertical drags scroll the page as usual
  let x0 = null, y0 = 0;
  stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; held = true; clearTimeout(timer); }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    held = false;
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1); else restart();
  }, { passive: true });
  stage.addEventListener('mouseenter', () => { held = true; clearTimeout(timer); });
  stage.addEventListener('mouseleave', () => { held = false; restart(); });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; restart(); }, { threshold: 0.4 }).observe(stage);
  document.addEventListener('visibilitychange', restart);
  show(0);
})();
