/* VE:LASH shared UI: header / footer / menu, product grid, shop viewer */

const IG_URL = 'https://www.instagram.com/ve_lash_official/';
const VIA_BASE = CATALOG.checkout === 'base';
const STORE_LINK = VIA_BASE
  ? { href: CATALOG.baseStore, ext: ' target="_blank" rel="noopener noreferrer"', label: 'Online Store ↗' }
  : { href: 'cart.html', ext: '', label: 'Cart' };

// card list for grids / rails, derived from the catalogue (one card per colour for multi-colour items)
const PRODUCTS = CATALOG.products.flatMap((p) => (p.card.perColor ? p.colors : [p.colors[0]]).map((c) => {
  const image = p.card.perColor ? c.images[0] : p.card.image;
  return {
    id: p.card.perColor ? 'sweat-' + c.name.toLowerCase() : p.handle,
    handle: p.handle, name: p.title, color: c.name, swatch: c.swatch, cat: p.category || '',
    img: image + '.webp', hover: p.card.hover ? p.card.hover + '.webp' : null, photo: !!p.card.photo,
    w: imgSet(image).w, price: p.price, sizes: p.sizes.join(' / '),
    slides: [...new Set([image, p.card.perColor ? null : p.card.hover, ...c.images].filter(Boolean))].slice(0, 5),
    badge: p.status === 'coming_soon' ? 'COMING SOON' : null,
    url: productUrl(p, c.name),
  };
}));

/* ---------- header / footer / cart ---------- */
function renderChrome() {
  const page = document.body.dataset.page;
  const nav = [
    ['index.html', 'Home', 'home'],
    ['collection.html', 'Collection', 'collection'],
    ['shop.html', 'Shop', 'shop'],
    ['news.html', 'News', 'news'],
    ['contact.html', 'Contact', 'contact'],
  ];
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <a class="brand" href="index.html" aria-label="VE:LASH home"><img class="brand-logo" src="${IMG}logo-white.webp" alt="VE:LASH"></a>
    <nav class="site-nav" id="site-nav">
      <i class="nav-sweep" aria-hidden="true"></i>
      <i class="nav-grid" aria-hidden="true"></i>
      <p class="nav-head" aria-hidden="true"><span>// NAVIGATION</span><span>VE:LASH</span></p>
      ${nav.map(([href, label, key], i) => `<a href="${href}" data-i="${i}"${key === page ? ' aria-current="page"' : ''}><span class="nl" data-text="${label}">${label}</span></a>`).join('')}
      <div class="nav-foot">
        <div class="nav-social"><a href="${IG_URL}" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="${STORE_LINK.href}"${STORE_LINK.ext}>${STORE_LINK.label}</a></div>
        <div class="nav-tape" aria-hidden="true"><div class="marquee-track"><span>MERRY CHRISTMAS ✶ VE:LASH ✶ COLLECTION 01 ✶&nbsp;</span><span>MERRY CHRISTMAS ✶ VE:LASH ✶ COLLECTION 01 ✶&nbsp;</span></div></div>
      </div>
    </nav>
    <div class="hdr-actions">
      ${VIA_BASE ? `<a class="cart-btn" href="${CATALOG.baseStore}" target="_blank" rel="noopener noreferrer">STORE ↗</a>` : '<a class="cart-btn" href="cart.html" aria-label="カート">CART (<span data-cart-count>0</span>)</a>'}
      <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="site-nav">MENU</button>
    </div>`;
  document.body.prepend(header);
  header.querySelectorAll("[data-i]").forEach((a) => a.style.setProperty("--i", a.dataset.i));
  // header: tucks away while scrolling down, returns on scroll up
  let lastY = Frame.y, acc = 0;
  const onScroll = () => {
    const y = Frame.y, dy = y - lastY; lastY = y;
    setClass(header, 'scrolled', y > 40);
    if (document.body.classList.contains('menu-open')) return;
    acc = (Math.sign(dy) === Math.sign(acc) ? acc : 0) + dy;
    if (y < 100 || acc < -24) setClass(header, 'is-hidden', false);
    else if (acc > 40) setClass(header, 'is-hidden', true);
  };
  Frame.onScroll(onScroll);

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="footer-top">
      <div>
        <p class="section-label">Newsletter</p>
        <p class="nl-head">ニュースレター</p>
        <p class="nl-sub">新作・再入荷のお知らせをメールでお届けします。</p>
        <form class="newsletter" novalidate>
          <input type="email" required maxlength="254" autocomplete="email" placeholder="your@email.com" aria-label="メールアドレス">
          <button type="submit">JOIN</button>
        </form>
      </div>
      <div class="footer-nav">
        <ul><li>SITE</li><li><a href="index.html">Home</a></li><li><a href="collection.html">Collection</a></li><li><a href="shop.html">Shop</a></li><li><a href="news.html">News</a></li><li><a href="contact.html">Contact</a></li></ul>
        <ul><li>SOCIAL</li><li><a href="${IG_URL}" target="_blank" rel="noopener noreferrer">Instagram ↗</a></li><li><a href="${STORE_LINK.href}"${STORE_LINK.ext}>${STORE_LINK.label}</a></li></ul>
      </div>
    </div>    <div class="footer-bottom"><span>&copy; VE:LASH</span><span></span></div>`;
  document.body.append(footer);
  // newsletter (prototype: not sent anywhere yet) - handled here, not via inline handler, so CSP can forbid inline script
  const nl = footer.querySelector(".newsletter");
  nl.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = nl.querySelector("input");
    if (!input.checkValidity()) { input.reportValidity(); return; }
    input.value = "";
    nl.querySelector("button").textContent = "THANKS";
  });


  const menuBtn = document.getElementById('menu-btn');
  const siteNav = document.getElementById('site-nav');
  const setMenu = (isOpen) => {
    siteNav.classList.toggle('open', isOpen);
    document.body.classList.toggle('menu-open', isOpen);
    menuBtn.setAttribute('aria-expanded', isOpen);
    menuBtn.textContent = isOpen ? 'CLOSE' : 'MENU';
  };
  menuBtn.onclick = () => setMenu(!siteNav.classList.contains('open'));
  siteNav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}

/* ---------- product grid ---------- */
// every .product-grid on the page: data-filter="available" (on sale) or "soon" (coming soon, except data-exclude handles)
function renderProductGrid() {
  document.querySelectorAll('.product-grid[data-filter]').forEach(renderGrid);
}
// photo slides for one card (shop + product pages). A first photo that is a white-background product shot is shown whole.
function cardSlides(p, color, ids, photoFirst) {
  const url = productUrl(p, color);
  return ids.map((id, i) => {
    const pack = i === 0 && !photoFirst;
    return `<a class="pm-slide${pack ? ' is-pack' : ''}" href="${esc(url)}" aria-label="${esc(p.title)} ${esc(color)}"${i ? ' tabindex="-1"' : ''}><img loading="lazy" decoding="async" src="${IMG}${esc(id)}.webp" srcset="${imgSet(id).srcset}" sizes="(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 25vw" alt="${i ? '' : esc(p.title + ' ' + color)}" ${pack ? '' : 'class="photo"'}></a>`;
  }).join('');
}
const cardDots = (n) => (n > 1
  ? `<button type="button" class="pm-arrow pm-prev" aria-label="前の写真"></button><button type="button" class="pm-arrow pm-next" aria-label="次の写真"></button><div class="pm-dots" aria-hidden="true">${Array.from({ length: n }, (_, i) => (i ? '<i></i>' : '<i class="on"></i>')).join('')}</div>`
  : '');
// photos for a colour: the card image (and the model shot) first, then the rest of that colour's photos — at most 5
const colorSlides = (p, c, first) => [...new Set([first, p.card.perColor ? null : p.card.hover, ...c.images].filter(Boolean))].slice(0, 5);

function renderGrid(grid) {
  const skip = (grid.dataset.exclude || '').split(' ');
  const f = grid.dataset.filter;
  // one card per product: colours become swatches under the name
  const list = CATALOG.products.filter((p) => (f === 'all' || (f === 'available' ? p.price != null : p.price == null)) && !skip.includes(p.handle));
  const count = document.getElementById(grid.id === 'product-grid' ? 'item-count' : 'soon-count');
  if (count) count.textContent = `${list.length} items`;
  grid.innerHTML = withAvif(list.map((p) => {
    const c = p.colors[0], first = p.card.perColor ? c.images[0] : p.card.image, ids = colorSlides(p, c, first);
    const hoverId = ids[1];   // desktop: the second photo (usually worn) fades in on hover
    const url = productUrl(p, c.name);
    const swatches = p.colors.length > 1
      ? `<div class="pc-swatches" role="group" aria-label="カラー">${p.colors.map((x, i) => `<button type="button" class="pc-sw" data-color="${esc(x.name)}" data-swatch="${esc(x.swatch)}" aria-label="${esc(x.name)}" aria-pressed="${i === 0}"></button>`).join('')}</div>`
      : '';
    return `
    <article class="product-card reveal" data-product="${esc(p.handle)}" data-cat="${esc(p.category || '')}" data-price="${p.price == null ? '' : p.price}">
      <div class="product-media pm">
        ${p.status === 'coming_soon' ? '<span class="badge">COMING SOON</span>' : ''}
        <div class="pm-track">${cardSlides(p, c.name, ids, !!p.card.photo)}</div>
        ${hoverId ? `<img class="pm-hover" loading="lazy" decoding="async" src="${IMG}${esc(hoverId)}.webp" srcset="${imgSet(hoverId).srcset}" sizes="(max-width: 1100px) 33vw, 25vw" alt="">` : ''}
        ${cardDots(ids.length)}
      </div>
      <div class="product-info">
        ${p.isNew ? '<p class="product-flag">New</p>' : ''}
        <h3 class="product-name"><a href="${esc(url)}">${esc(p.title)}</a></h3>
        <div class="product-row"><span class="pc-color">${p.colors.length > 1 ? `${p.colors.length} colors` : esc(c.name)}</span><span>${fmtPrice(p.price)}</span></div>
        ${swatches}
        <a class="add-btn" href="${esc(url)}">${p.price == null ? 'View item' : 'Shop now'}</a>
      </div>
    </article>`;
  }).join(''));
  // swatch colours come from the catalogue (set through CSSOM — inline style attributes are blocked by the CSP)
  grid.querySelectorAll('.pc-sw').forEach((b) => { b.style.background = b.dataset.swatch; });
}

// a swatch shows that colour's photos in the card and points the card's links at that colour
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.pc-sw');
  if (!b) return;
  const card = b.closest('.product-card');
  const p = CATALOG.products.find((x) => x.handle === card.dataset.product);
  const c = p && p.colors.find((x) => x.name === b.dataset.color);
  if (!c) return;
  const ids = colorSlides(p, c, c.images[0]);
  const media = card.querySelector('.pm');
  const track = media.querySelector('.pm-track');
  track.innerHTML = withAvif(cardSlides(p, c.name, ids, !!p.card.photo && !p.card.perColor));
  track.scrollLeft = 0;
  media.querySelectorAll('.pm-dots i').forEach((d, i) => d.classList.toggle('on', i === 0));
  const hov = media.querySelector('.pm-hover'); if (hov) hov.remove();   // the chosen colour wins over the hover photo
  const url = productUrl(p, c.name);
  card.querySelectorAll('.product-info a').forEach((a) => { a.href = url; });
  card.querySelectorAll('.pc-sw').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  const col = card.querySelector('.pc-color'); if (col) col.textContent = c.name;
});

/* run an animation loop only while the element is on screen */
function visibleLoop(el, step) {
  let on = false, raf = 0;
  const run = () => { step(); raf = requestAnimationFrame(run); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !on) { on = true; run(); }
    else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
  }).observe(el);
}

/* ---------- 3D garment viewer (shop) ---------- */
function initViewer() {
  const stage = document.getElementById('viewer-stage');
  if (!stage) return;
  const garment = stage.querySelector('.garment');
  const imgs = garment.querySelectorAll('img');
  let ry = -20, rx = 0, vy = 0.25, dragging = false, lx = 0, ly = 0;
  stage.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    vy = (e.clientX - lx) * 0.5; ry += vy;
    rx = Math.max(-20, Math.min(20, rx - (e.clientY - ly) * 0.2));
    lx = e.clientX; ly = e.clientY;
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  visibleLoop(stage, () => {
    if (!dragging) { vy += (0.25 - vy) * 0.03; ry += vy; rx *= 0.96; }
    garment.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });

  let current = 'sweat-black';
  document.querySelectorAll('.color-pick button').forEach((b) => b.onclick = () => {
    document.querySelectorAll('.color-pick button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', 'true');
    current = b.dataset.id;
    const p = PRODUCTS.find((x) => x.id === current);
    imgs.forEach((im) => im.src = IMG + p.img);
    const vc = document.getElementById('viewer-color'); if (vc) vc.textContent = p.color.toUpperCase();
    const vl = document.getElementById('viewer-link'); if (vl) vl.href = p.url;
  });
}

/* ---------- reveal on scroll ---------- */
function initReveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
}

/* ---------- contact form (prototype) ---------- */
function initForm() {
  const f = document.getElementById('contact-form');
  if (!f) return;
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    document.getElementById('form-msg').textContent = '送信ありがとうございました（試作版のため実際には送信されません）。';
    f.reset();
  });
}

/* ---------- ambient background layer ---------- */
function initBackdrop() {
  const bd = document.createElement('div');
  bd.className = 'backdrop';
  bd.setAttribute('aria-hidden', 'true');
  bd.innerHTML = '<i class="blob b1"></i><i class="blob b2"></i><i class="grid"></i><i class="snow s1"></i>';
  document.body.prepend(bd);
}

/* ---------- huge background words: scroll parallax ---------- */
function initParallax() {
  const words = [...document.querySelectorAll('.bg-word')];
  if (!words.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const update = () => {
    words.forEach((w) => {
      const r = w.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const p = (r.top + r.height / 2 - innerHeight / 2);
      w.style.transform = `translate3d(${p * +w.dataset.speed}px,0,0)`;
    });
  };
  Frame.onScroll(update);
}

/* ---------- news category filter ---------- */
function initNewsFilter() {
  document.querySelectorAll('#news-list img[data-pos]').forEach((im) => { im.style.objectPosition = im.dataset.pos; });
  const btns = document.querySelectorAll('.news-filter button');
  if (!btns.length) return;
  btns.forEach((b) => b.onclick = () => {
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('#news-list .news-item').forEach((it) => {
      it.hidden = b.dataset.cat !== 'ALL' && it.dataset.cat !== b.dataset.cat;
    });
  });
}

renderChrome();
initBackdrop();
initParallax();
initNewsFilter();
renderProductGrid();
initViewer();
initReveal();
initForm();

// home: upcoming items as one quiet line under AVAILABLE NOW ("Coming soon — Bomber Jacket, 07 Zip Hoodie … →")
(() => {
  const el = document.getElementById('soon-line');
  if (!el) return;
  const soon = CATALOG.products.filter((p) => p.price == null && p.status !== 'archived');
  if (!soon.length) { el.parentElement.remove(); return; }
  el.textContent = `Coming soon — ${soon.map((p) => p.title).join(', ')} `;
  const arrow = document.createElement('span'); arrow.className = 'u-arrow'; arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→';
  el.append(arrow);
})();
