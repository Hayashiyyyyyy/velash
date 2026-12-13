/* VE:LASH (all pages): page-change veil (fallback when View Transitions are unsupported), heading letter split, photo reveals,
   scroll progress */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- page transition veil ---------- */
  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.setAttribute('aria-hidden', 'true');
  veil.innerHTML = '<i class="veil-a"></i><i class="veil-b"></i><img class="veil-logo" src="assets/img/logo-white-400.webp" srcset="assets/img/logo-white-400.webp 400w, assets/img/logo-white.webp 966w" sizes="min(240px, 50vw)" alt=""><span class="veil-bar"></span>';
  document.body.append(veil);
  let arrived = false;
  if (!reduce && SESSION.get('velash-nav')) {
    SESSION.del('velash-nav');
    arrived = true;
    veil.className = 'veil is-cover';
    document.documentElement.classList.add('page-in');
    requestAnimationFrame(() => requestAnimationFrame(() => { veil.className = 'veil is-out'; }));
  }
  addEventListener('pageshow', (e) => { if (e.persisted) veil.className = 'veil'; });
  // browsers with cross-page View Transitions get a native, seamless page change (see 06-interaction.css); the veil is the fallback
  const nativeVT = 'PageRevealEvent' in window && CSS.supports('view-transition-name: none');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || reduce || nativeVT) return;
    const href = a.getAttribute('href');
    if (!href || a.target === '_blank' || href.startsWith('#') || /^(https?:|mailto:|tel:)/.test(href) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    SESSION.set('velash-nav', '1');
    veil.className = 'veil is-in';
    setTimeout(() => { location.href = href; }, 480);
  });

  /* ---------- split titles into masked chars ---------- */
  function split(el) {
    const chars = []; let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span'); w.className = 'wd';
            [...part].forEach((ch) => {
              const s = document.createElement('span');
              s.className = 'ch'; s.textContent = ch; s.dataset.c = ch; s.style.setProperty('--i', i++);
              w.append(s); chars.push(s);
            });
            frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    el.classList.add('split');
    el._chars = chars;
  }
  const titles = [...document.querySelectorAll('.section-title, .look-text h3, .viewer-info h2')]
    ;
  titles.forEach(split);
  const labels = [...document.querySelectorAll('.section-label')].filter((el) => !el.children.length);

  const play = (el) => {
    el.classList.add('in');
    // (random-glyph decode removed: calm masked rise only)

  };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { play(e.target); io.unobserve(e.target); }
  }), { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
  titles.concat(labels).forEach((el) => {
    if (el.closest('.page-hero')) setTimeout(() => play(el), arrived ? 480 : 150);
    else io.observe(el);
  });

  /* ---------- shutter reveal for imagery ---------- */
  document.querySelectorAll('.product-card').forEach((c, i) => {
    const d = (i % 3) * 0.12 + 's';
    c.style.transitionDelay = d;
    const m = c.querySelector('.product-media'); if (m) m.style.transitionDelay = d;
  });
  const wipes = [...document.querySelectorAll('.look-card, .look-split .big, .look-side > img, .product-media, .t-media, .viewer-stage')];
  // (a fully clipped element never "intersects", so position is checked on scroll instead of IntersectionObserver)
  let pending = [];
  wipes.forEach((el) => {
    el.classList.add('wipe');
    // each kind of image gets its own reveal: blinds (lookbook), aperture (banners), focus pull (products)
    el.dataset.rv = el.closest('.shoot') ? 'blinds' : el.matches('.product-media, .t-media, .viewer-stage') ? 'focus' : 'aperture';
    if (reduce) el.classList.add('in'); else pending.push(el);
  });
  const checkWipes = () => {
    if (!pending.length) return;
    pending = pending.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.9 && r.bottom > 0) { el.classList.add('in'); return false; }
      return true;
    });
  };

  /* ---------- scroll progress line ---------- */
  const prog = document.createElement('div');
  prog.className = 'scroll-prog'; prog.setAttribute('aria-hidden', 'true');
  document.body.append(prog);

  /* ---------- scroll-driven: progress, sub-page hero exit, parallax depth ---------- */
  const pageHero = document.querySelector('.page-hero');
  let max = 1;
  new ResizeObserver(() => { max = Math.max(1, document.documentElement.scrollHeight - innerHeight); }).observe(document.body);
  function onScroll() {
    setStyle(prog, 'transform', `scaleX(${clamp(Frame.y / Math.max(1, max)).toFixed(4)})`);
    checkWipes();
    if (pageHero) setStyle(pageHero, '--ph', clamp(Frame.y / (pageHero.offsetHeight * 0.9)).toFixed(3));
  }
  Frame.onScroll(onScroll);

})();
