/* VE:LASH product page: colour / size / quantity selection, gallery, add to cart.
   The page HTML is generated at build time (works without JS); this script adds the interaction. */
(() => {
  const root = document.querySelector('[data-handle]');
  if (!root) return;
  const p = CATALOG.products.find((x) => x.handle === root.dataset.handle);
  if (!p) return;
  const $ = (id) => document.getElementById(id);
  const gallery = $('pdp-gallery'), count = $('pdp-count'), msg = $('pdp-msg'), addBtn = $('pdp-add');
  let color = p.colors[0].name, size = null, qty = 1;

  // ?color=navy preselects a colour (links from the shop grid)
  const want = new URLSearchParams(location.search).get('color');
  if (want) { const c = p.colors.find((x) => x.name.toLowerCase() === want.toLowerCase()); if (c) color = c.name; }

  root.querySelectorAll('[data-swatch]').forEach((el) => { el.style.background = el.dataset.swatch; });

  function renderGallery() {
    const c = p.colors.find((x) => x.name === color);
    gallery.innerHTML = withAvif(c.images.map((id, i) => {
      const s = imgSet(id);
      return `<figure class="pdp-shot${CATALOG.cutoutImages.includes(id) ? '' : ' is-photo'}"><img ${i ? 'loading="lazy" ' : ''}decoding="async" src="${s.src}" srcset="${s.srcset}" sizes="(max-width: 900px) 85vw, 56vw" alt="${esc(p.title)} ${esc(color)} ${i + 1}"></figure>`;
    }).join(''));
    gallery.scrollLeft = 0;
    if (count) count.textContent = `1 / ${c.images.length}`;
  }
  // phones: swipeable gallery with a "2 / 4" counter
  gallery.addEventListener('scroll', () => {
    const n = gallery.children.length;
    if (!count || !n) return;
    const i = Math.round(gallery.scrollLeft / Math.max(1, gallery.clientWidth));
    count.textContent = `${Math.min(n, i + 1)} / ${n}`;
  }, { passive: true });

  function setColor(name) {
    color = name;
    root.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === name)));
    const label = $('pdp-color'); if (label) label.textContent = name;
    renderGallery();
    if (p.colors.length > 1) history.replaceState(null, '', `${location.pathname}?color=${encodeURIComponent(name.toLowerCase())}`);   // absolute path: the page uses <base href="../">
  }
  root.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => setColor(b.dataset.color)));
  root.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => {
    size = b.dataset.size;
    root.querySelectorAll('[data-size]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (msg) { msg.textContent = ''; msg.className = 'pdp-msg'; }
  }));
  root.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    qty = Math.max(1, Math.min(MAX_QTY, qty + Number(b.dataset.step)));
    $('pdp-qty').textContent = qty;
  }));

  if (addBtn && isBuyable(p) && CATALOG.checkout !== 'base') {   // BASE mode: the button is a plain link to the store
    addBtn.addEventListener('click', async () => {
      if (!size) { msg.textContent = 'サイズを選択してください'; msg.className = 'pdp-msg is-error'; return; }
      addBtn.disabled = true;
      try {
        await Commerce.add(variantId(p, color, size), qty);
        msg.innerHTML = `カートに追加しました（${esc(color)} / ${esc(size)} × ${qty}）　<a href="cart.html">カートを見る →</a>`;
        msg.className = 'pdp-msg is-ok';
      } catch (e) {
        msg.textContent = '追加できませんでした。時間をおいて再度お試しください。';
        msg.className = 'pdp-msg is-error';
      } finally { addBtn.disabled = false; }
    });
  }
  setColor(color);
})();

/* phones: a buy bar pinned to the bottom while the main buy button is off screen */
(() => {
  const root = document.querySelector('[data-handle]');
  const main = document.querySelector('.pdp-add');   // BASE mode: link without id; site mode: #pdp-add button
  if (!root || !main || main.tagName !== 'A' && main.tagName !== 'BUTTON' || main.classList.contains('is-disabled')) return;
  const p = CATALOG.products.find((x) => x.handle === root.dataset.handle);
  if (!p) return;
  const bar = document.createElement('div');
  bar.className = 'buybar'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = `<div class="bb-info"><span class="bb-name">${esc(p.title)}</span><span class="bb-price">${money(p.price)}</span></div>`;
  const cta = main.cloneNode(true);
  cta.removeAttribute('id'); cta.classList.remove('pdp-add'); cta.classList.add('bb-cta'); cta.tabIndex = -1;
  if (cta.tagName === 'BUTTON') cta.addEventListener('click', () => main.click());   // site-checkout mode: same action as the main button
  bar.append(cta);
  document.body.append(bar);
  document.body.classList.add("has-buybar");   // phones: room under the footer so the bar never covers it
  // shown whenever the main buy button is off screen (also on first load, when it sits below the photo)
  new IntersectionObserver(([e]) => bar.classList.toggle('show', !e.isIntersecting)).observe(main);
})();
