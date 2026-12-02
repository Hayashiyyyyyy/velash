/* VE:LASH scroll scenes: smooth scroll (desktop) + pinned horizontal product track */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = matchMedia('(min-width: 901px) and (pointer: fine)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (x) => 1 - Math.pow(1 - x, 3);

  /* ---------- smooth inertial scroll (desktop only; touch keeps native scrolling) ---------- */
  if (!reduce && desktop.matches && window.Lenis) {
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1 });
    // drive Lenis only while the page is moving; it sleeps when scrolling settles (no idle 60fps loop)
    let settle = 0;
    const wake = Frame.loop(() => {
      lenis.raf(performance.now());
      settle = lenis.isScrolling ? 0 : settle + 1;
      return settle < 10;
    });
    ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown', 'scroll'].forEach((ev) => addEventListener(ev, wake, { passive: true }));
    const scrollTo = lenis.scrollTo.bind(lenis);
    lenis.scrollTo = (...args) => { wake(); return scrollTo(...args); };
    wake();
    window.lenis = lenis;
  }

  // progress of a tall section while its sticky child is pinned: 0 at pin start, 1 at pin end
  const pinProgress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, el.offsetHeight - innerHeight));
  };

  const scenes = [];

  /* ---------- SCENE: horizontal product track ---------- */
  const track = document.getElementById('track');
  const rail = document.getElementById('track-rail');
  const bar = document.getElementById('track-bar');
  if (track && rail && typeof PRODUCTS !== 'undefined') {
    rail.innerHTML = PRODUCTS.map((p, i) => `
      <article class="t-card">
        <a class="t-media${p.photo ? ' is-photo' : ''}" href="${p.url}">
          <img ${i > 1 && !desktop.matches ? 'loading="lazy" ' : ''}decoding="async" src="${IMG}${p.img}" srcset="${imgSet(p.img.replace('.webp', '')).srcset}" sizes="(max-width: 900px) 78vw, 34vw" alt="${p.name} ${p.color}">
          ${p.hover ? `<img class="t-hover" decoding="async" loading="lazy" src="${IMG}${p.hover}" srcset="${imgSet(p.hover.replace('.webp', '')).srcset}" sizes="(max-width: 900px) 78vw, 34vw" alt="">` : ''}
          ${p.badge ? `<span class="badge">${p.badge}</span>` : ''}
        </a>
        <div class="t-info">
          <span class="t-num">${String(i + 1).padStart(2, '0')}</span>
          <h3 class="t-name">${p.name}</h3>
          <p class="t-meta"><span>${p.color}</span><span>${fmtPrice(p.price)}</span></p>
          <a class="t-buy" href="${p.url}">${p.price == null ? 'View item →' : 'Shop now →'}</a>
        </div>
      </article>`).join('');

    let overflow = 0;
    const measure = () => {
      if (!desktop.matches || reduce) { track.style.height = ''; overflow = 0; rail.style.transform = ''; return; }
      overflow = Math.max(0, rail.scrollWidth - innerWidth + 64);
      track.style.height = `${innerHeight + overflow}px`;
    };
    addEventListener('resize', measure);
    addEventListener('load', measure);
    measure();
    const cards = [...rail.children];
    scenes.push(() => {
      if (!overflow) {
        if (bar) bar.style.transform = `scaleX(${clamp(rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth))})`;
        return;
      }
      const p = pinProgress(track);
      rail.style.transform = `translate3d(${-p * overflow}px,0,0)`;
      if (bar) bar.style.transform = `scaleX(${p})`;
      // cards lean in slightly as they pass the centre of the screen
      cards.forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = clamp(Math.abs(r.left + r.width / 2 - innerWidth / 2) / innerWidth, 0, 1);
        c.style.setProperty('--k', (1 - d).toFixed(3));
      });
    });
    rail.addEventListener('scroll', () => requestAnimationFrame(run), { passive: true });
  }

  /* ---------- run all scenes on scroll / resize ---------- */
  function run() { scenes.forEach((s) => s()); }
  Frame.onScroll(run);
})();
