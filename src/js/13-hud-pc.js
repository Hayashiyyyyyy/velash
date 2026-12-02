/* VE:LASH desktop near-future details: hero crosshair with live coordinates,
   lock-on corner brackets when hovering imagery, scan sweep on reel frame change */
(() => {
  const fine = matchMedia('(min-width: 901px) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) return;

  /* ---------- hero crosshair ---------- */
  const hero = document.querySelector('.hero');
  if (hero) {
    const ch = document.createElement('div');
    ch.className = 'xhair'; ch.setAttribute('aria-hidden', 'true');
    ch.innerHTML = '<i class="xh-h"></i><i class="xh-v"></i><span class="xh-box"></span><span class="xh-read"></span>';
    hero.append(ch);
    const h = ch.querySelector('.xh-h'), v = ch.querySelector('.xh-v'), box = ch.querySelector('.xh-box'), read = ch.querySelector('.xh-read');
    let tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.22; y += (ty - y) * 0.22;
      h.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      v.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      box.style.transform = read.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      // hero size comes from the last pointer event (no layout read inside the loop)
      read.textContent = `X ${(x / hw * 2 - 1).toFixed(3)}  Y ${(-(y / hh * 2 - 1)).toFixed(3)}`;
      // stop as soon as the crosshair has caught up with the pointer (it restarts on the next move)
      if (Math.abs(tx - x) > .3 || Math.abs(ty - y) > .3) raf = requestAnimationFrame(loop); else running = false;
    };
    let hw = 1, hh = 1, running = false;
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      hw = r.width || 1; hh = r.height || 1;
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (on && !running) { running = true; raf = requestAnimationFrame(loop); }
      if (!on) { on = true; x = tx; y = ty; ch.classList.add('on'); cancelAnimationFrame(raf); running = true; raf = requestAnimationFrame(loop); }
    });
    hero.addEventListener('pointerleave', () => { on = false; ch.classList.remove('on'); });
    hero.addEventListener('pointerdown', () => ch.classList.add('lock'));
    addEventListener('pointerup', () => ch.classList.remove('lock'));
  }

  /* ---------- lock-on brackets around imagery ---------- */
  document.querySelectorAll('.look-card, .product-media, .t-media, .film-img').forEach((el) => {
    const b = document.createElement('span');
    b.className = 'lockon'; b.setAttribute('aria-hidden', 'true');
    b.innerHTML = '<i></i><i></i><i></i><i></i>';
    el.append(b);
  });

  /* ---------- reel: a scan sweeps across on every frame change ---------- */
  const text = document.getElementById('reel-text');
  const sticky = document.querySelector('.reel-sticky');
  if (text && sticky) {
    const sweep = document.createElement('i');
    sweep.className = 'reel-sweep'; sweep.setAttribute('aria-hidden', 'true');
    sticky.append(sweep);
    let last = text.textContent;
    new MutationObserver(() => {
      if (text.textContent === last) return;
      last = text.textContent;
      sweep.classList.remove('go'); void sweep.offsetWidth; sweep.classList.add('go');
    }).observe(text, { childList: true, characterData: true, subtree: true });
  }
})();
