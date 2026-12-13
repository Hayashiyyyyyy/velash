/* VE:LASH shop: category filter and sort, fashion-house style. Cards are only shown / hidden and re-ordered
   (no re-render), so photos already loaded stay put. The chosen category is kept in the URL (#cat=Hoodies). */
(() => {
  const grid = document.querySelector('.shop-grid');
  const bar = document.querySelector('.shop-bar');
  if (!grid || !bar) return;
  const cards = () => [...grid.querySelectorAll('.product-card')];
  const count = document.getElementById('item-count');
  const order = new Map(cards().map((c, i) => [c, i]));   // catalogue order = newest first
  const show = (cat) => {
    let n = 0;
    cards().forEach((c) => { const on = !cat || c.dataset.cat === cat; c.hidden = !on; if (on) n++; });
    bar.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    if (count) count.textContent = `${n} items`;
  };
  const sort = (how) => {
    const price = (c) => (c.dataset.price === '' ? Infinity : Number(c.dataset.price));   // coming soon (no price) last
    const list = cards().sort((a, b) => (how === 'price-asc' ? price(a) - price(b) : how === 'price-desc' ? (price(b) === Infinity ? -1 : price(a) === Infinity ? 1 : price(b) - price(a)) : 0) || order.get(a) - order.get(b));
    grid.append(...list);
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    show(b.dataset.cat);
    history.replaceState(null, '', b.dataset.cat ? '#cat=' + encodeURIComponent(b.dataset.cat) : location.pathname);
  });
  const sel = document.getElementById('shop-sort');
  if (sel) sel.addEventListener('change', () => sort(sel.value));
  // the URL can be edited or mangled by apps: only a category that really exists is applied (else: everything)
  const known = new Set([...bar.querySelectorAll('[data-cat]')].map((b) => b.dataset.cat));
  const fromHash = () => {
    const m = location.hash.match(/^#cat=(.+)$/);
    let cat = '';
    try { cat = m ? decodeURIComponent(m[1]) : ''; } catch (e) { /* malformed %-escape */ }
    return known.has(cat) ? cat : '';
  };
  show(fromHash());
  addEventListener('hashchange', () => show(fromHash()));
})();
