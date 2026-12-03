/* VE:LASH hover (desktop): photo preview that follows the cursor over news rows */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const fine = matchMedia('(min-width: 901px) and (pointer: fine)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  if (!fine) return;

  /* ---------- news: floating photo preview that follows the cursor ---------- */
  const PREVIEW = {
    RELEASE: 'hoodie-flat-front-640.webp', LOOKBOOK: 'hoodie-look-night-640.webp',
    'POP UP': 'classic-tee-look-duo-640.webp', INFO: 'heart-tee-look2-640.webp',
  };
  const rows = [...document.querySelectorAll('.news-item')];
  if (rows.length) {
    const pv = document.createElement('div');
    pv.className = 'news-preview'; pv.setAttribute('aria-hidden', 'true');
    pv.innerHTML = '<img alt="">';
    document.body.append(pv);
    const img = pv.querySelector('img');
    let tx = 0, ty = 0, x = 0, y = 0, on = false, running = false;
    const run = () => {
      const px = x;
      x = lerp(x, tx, 0.14); y = lerp(y, ty, 0.14);
      const rot = Math.max(-14, Math.min(14, (x - px) * 0.9));
      pv.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot.toFixed(2)}deg)`;
      if (on || Math.abs(tx - x) > 0.5) requestAnimationFrame(run); else running = false;
    };
    rows.forEach((r) => {
      r.addEventListener('mouseenter', (e) => {
        const cat = (r.querySelector('.news-cat') || {}).textContent || 'INFO';
        img.src = 'assets/img/' + (PREVIEW[cat.trim()] || PREVIEW.INFO);
        if (!on) { x = tx = e.clientX; y = ty = e.clientY; }
        on = true; pv.classList.add('show');
        if (!running) { running = true; requestAnimationFrame(run); }
      });
      r.addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; });
      r.addEventListener('mouseleave', () => { on = false; pv.classList.remove('show'); });
    });
  }

})();
