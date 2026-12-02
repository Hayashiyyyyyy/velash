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
      Frame.flush();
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
          <img ${i > 1 ? 'loading="lazy" ' : ''}decoding="async" src="${IMG}${p.img}" srcset="${imgSet(p.img.replace('.webp', '')).srcset}" sizes="(max-width: 900px) 72vw, 26vw" alt="${p.name} ${p.color}">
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

    // shelf: native horizontal scroll with snap (swipe / trackpad) + arrow buttons, like a store "latest" shelf
    const head = track.querySelector('.track-head');
    if (head) {
      const nav = document.createElement('div');
      nav.className = 'shelf-nav';
      nav.innerHTML = '<button type="button" data-dir="-1" aria-label="前へ"></button><button type="button" data-dir="1" aria-label="次へ"></button>';
      head.append(nav);
      const [prev, next] = nav.children;
      const step = () => (rail.children[0] ? rail.children[0].getBoundingClientRect().width + 24 : 300) * (desktop.matches ? 2 : 1);
      nav.addEventListener('click', (e) => { const btn = e.target.closest('button'); if (btn) rail.scrollBy({ left: step() * Number(btn.dataset.dir), behavior: reduce ? 'auto' : 'smooth' }); });
      const ends = () => { prev.disabled = rail.scrollLeft < 8; next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
      rail.addEventListener('scroll', () => requestAnimationFrame(ends), { passive: true });
      addEventListener('resize', ends); ends();
    }
    scenes.push(() => {
      if (bar) bar.style.transform = `scaleX(${clamp(rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth))})`;
    });
    rail.addEventListener('scroll', () => requestAnimationFrame(run), { passive: true });
  }

  /* ---------- run all scenes on scroll / resize ---------- */
  function run() { scenes.forEach((s) => s()); }
  Frame.onScroll(run);
})();
