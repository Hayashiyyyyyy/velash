// Build: src/ -> docs/assets/ (one CSS file, one JS file, one 3D hero bundle), minified.
// docs/ is the published site (GitHub Pages source). Do not edit docs/assets/css or docs/assets/js by hand.
//   npm install   (first time)
//   npm run build
import { build, transform } from 'esbuild';
import postcss from 'postcss';
import { glslMin } from './scripts/glsl-min.mjs';
import { makeOg } from './scripts/og.mjs';
import { loadCatalog, publicCatalog, loadNews, renderPost, validateCatalog, validateNews } from './scripts/content.mjs';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync, rmSync } from 'node:fs';

const OUT = 'docs/assets';
const read = (p) => readFileSync(p, 'utf8');
const files = (dir, ext) => readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => `${dir}/${f}`);
mkdirSync(`${OUT}/css`, { recursive: true });
mkdirSync(`${OUT}/js`, { recursive: true });

/* ---------- catalogue -> product pages, cart + checkout pages (static, work without JS) ---------- */
// products and news come from content/ (hand-edited files); a bad file stops the build with a readable message
const ALL = loadCatalog();
const problems = [...validateCatalog(ALL), ...validateNews(loadNews({ includeDrafts: true }))];
if (problems.length) { console.error(problems.map((p) => 'content error: ' + p).join(String.fromCharCode(10))); process.exit(1); }
const CATALOG = publicCatalog(ALL);
const SITE_URL = ALL.siteUrl;   // content/shop.json "siteUrl" — the only place the site address is written
const IG_URL = 'https://www.instagram.com/ve_lash_official/';
const CSP = read('docs/shop.html').match(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/)[0];
// every photo is offered as AVIF first (about 30% smaller); browsers without AVIF use the WebP <img>
const withAvif = (html) => html.replace(/<img ([^>]*?)srcset="([^"]+\.webp[^"]*)"([^>]*)>/g, (m, pre, set, post) => {
  const sizes = (pre + post).match(/sizes="([^"]*)"/);
  return `<picture><source type="image/avif" srcset="${set.replace(/\.webp/g, '.avif')}"${sizes ? ` sizes="${sizes[1]}"` : ''}>${m}</picture>`;
});
const h = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yen = (n) => (n == null ? 'COMING SOON' : '¥' + n.toLocaleString('ja-JP'));
const img = (id) => {
  const s = /^shoot\d*\//.test(id), src = `assets/img/${id}.webp`, small = `assets/img/${id}${s ? '-800' : '-640'}.webp`;
  return { src, small, srcset: s ? `${small} 800w, assets/img/${id}-1200.webp 1200w, ${src} 2000w` : `${small} 640w, assets/img/${id}-1000.webp 1000w, ${src} 1600w` };
};
/* ---------- SEO / share: canonical, OGP, X card, JSON-LD — written into every page's <head> (no JavaScript needed) ---------- */
const ldTag = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const breadcrumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + path })) });
const seoHead = ({ path, title, desc, image, alt, type = 'website', ld = [], noindex = false }) => [
  `<link rel="canonical" href="${h(SITE_URL + path)}">`,
  noindex ? '<meta name="robots" content="noindex, follow">' : '',
  `<meta property="og:type" content="${type}">`,
  '<meta property="og:site_name" content="VE:LASH">',
  '<meta property="og:locale" content="ja_JP">',
  `<meta property="og:url" content="${h(SITE_URL + path)}">`,
  `<meta property="og:title" content="${h(title)}">`,
  `<meta property="og:description" content="${h(desc)}">`,
  `<meta property="og:image" content="${h(SITE_URL + image)}">`,
  '<meta property="og:image:type" content="image/jpeg">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  `<meta property="og:image:alt" content="${h(alt)}">`,
  '<meta name="twitter:card" content="summary_large_image">',
  `<meta name="twitter:title" content="${h(title)}">`,
  `<meta name="twitter:description" content="${h(desc)}">`,
  `<meta name="twitter:image" content="${h(SITE_URL + image)}">`,
  `<meta name="twitter:image:alt" content="${h(alt)}">`,
  ...ld.map(ldTag),
].filter(Boolean).join('\n') + '\n';
// share images (1200×630 JPEG) from the site's own photos — see scripts/og.mjs
rmSync(`${OUT}/og`, { recursive: true, force: true });
mkdirSync(`${OUT}/og/products`, { recursive: true });
await makeOg(`${OUT}/og/home.jpg`, { photo: 'shoot/dsc08758', y: 0.32, logo: 'lower', dim: 0.3 });
await makeOg(`${OUT}/og/collection.jpg`, { photo: 'shoot2/dsc08903', y: 0.36, logo: 'lower', dim: 0.3 });
await makeOg(`${OUT}/og/shop.jpg`, { photo: 'shoot/dsc08837', y: 0.3, logo: 'lower', dim: 0.3 });
const ogProduct = (p) => p.colors[0].images.find((id) => !CATALOG.cutoutImages.includes(id)) || p.colors[0].images[0];
for (const p of CATALOG.products) await makeOg(`${OUT}/og/products/${p.handle}.jpg`, { photo: ogProduct(p), fit: 'contain' });

const page = ({ title, desc, body, base = '', canonical, head = '', pageKey = 'shop' }) => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
${CSP}
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="color-scheme" content="dark">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#05080f">
<meta name="format-detection" content="telephone=no, date=no, email=no, address=no">
${base ? `<base href="${base}">\n` : ''}<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
${canonical ? `<link rel="canonical" href="${canonical}">\n` : ''}<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="preload" href="assets/fonts/unbounded-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/site.css">
${head}</head>
<body data-page="${pageKey}">

<main>
${body}
</main>

<script src="assets/js/site.js"></script>
</body>
</html>
`;
// related-item cards on product pages: same card as the shop (photo slider, hover photo, swatches, "New")
const card = (p) => {
  const c = p.colors[0];
  const slides = [...new Set([p.card.perColor ? c.images[0] : p.card.image, p.card.perColor ? null : p.card.hover, ...c.images].filter(Boolean))].slice(0, 5);
  const url = `products/${p.handle}.html${p.colors.length > 1 ? '?color=' + encodeURIComponent(c.name.toLowerCase()) : ''}`;
  const hv = slides[1] && img(slides[1]);
  return `
      <article class="product-card" data-product="${h(p.handle)}">
        <div class="product-media pm">${p.state.buy ? '' : `<span class="badge badge-${p.status}">${p.state.label}</span>`}
          <div class="pm-track">${slides.map((id, k) => { const i = img(id), pack = k === 0 && !p.card.photo; return `<a class="pm-slide${pack ? ' is-pack' : ''}" href="${url}" aria-label="${h(p.title)}"${k ? ' tabindex="-1"' : ''}><img loading="lazy" decoding="async" src="${i.src}" srcset="${i.srcset}" sizes="(max-width: 900px) 50vw, 25vw" alt="${k ? '' : h(p.title)}"${pack ? '' : ' class="photo"'}></a>`; }).join('')}</div>
          ${hv ? `<img class="pm-hover" loading="lazy" decoding="async" src="${hv.src}" srcset="${hv.srcset}" sizes="25vw" alt="">` : ''}
          ${slides.length > 1 ? `<button type="button" class="pm-arrow pm-prev" aria-label="前の写真"></button><button type="button" class="pm-arrow pm-next" aria-label="次の写真"></button><div class="pm-dots" aria-hidden="true">${slides.map((_, k) => `<i${k ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}
        </div>
        <div class="product-info">
          ${p.isNew ? '<p class="product-flag">New</p>' : ''}
          <h3 class="product-name"><a href="${url}">${h(p.title)}</a></h3>
          <div class="product-row"><span class="pc-color">${p.colors.length > 1 ? `${p.colors.length} colors` : h(c.name)}</span><span>${p.state.price && p.price != null ? yen(p.price) : p.state.label}</span></div>
          ${p.colors.length > 1 ? `<div class="pc-swatches" role="group" aria-label="カラー">${p.colors.map((x, k) => `<button type="button" class="pc-sw" data-color="${h(x.name)}" data-swatch="${h(x.swatch)}" aria-label="${h(x.name)}" aria-pressed="${k === 0}"></button>`).join('')}</div>` : ''}
        </div>
      </article>`;
};

rmSync('docs/products', { recursive: true, force: true });
mkdirSync('docs/products', { recursive: true });
for (const p of CATALOG.products) {
  const c = p.colors[0], first = img(c.images[0]);
  const buyable = p.state.buy && p.price != null;
  const viaBase = CATALOG.checkout === 'base';   // current: purchases happen on the BASE store
  const chart = p.sizeChart ? `
          <details class="pdp-acc" open><summary>Size guide（${h(p.sizeChart.unit)}）</summary>
            <table class="size-table"><thead><tr><th>Size</th>${p.sizeChart.cols.map((x) => `<th>${h(x)}</th>`).join('')}</tr></thead>
            <tbody>${Object.entries(p.sizeChart.rows).map(([s, v]) => `<tr><th>${h(s)}</th>${v.map((n) => `<td>${n}</td>`).join('')}</tr>`).join('')}</tbody></table>
          </details>` : `
          <details class="pdp-acc" open><summary>Size guide</summary><p>サイズ詳細は発売時に掲載します。</p></details>`;
  const body = `  <section class="pdp" data-handle="${h(p.handle)}">
    <div class="pdp-media">
      <div class="pdp-gallery" id="pdp-gallery">
        <figure class="pdp-shot${CATALOG.cutoutImages.includes(c.images[0]) ? '' : ' is-photo'}"><img decoding="async" src="${first.src}" srcset="${first.srcset}" sizes="(max-width: 900px) 85vw, 56vw" alt="${h(p.title)} ${h(c.name)}"></figure>
      </div>
      <p class="pdp-count" id="pdp-count" aria-hidden="true">1 / ${c.images.length}</p>
    </div>
    <div class="pdp-info">
      <nav class="crumbs" aria-label="パンくず"><a href="shop.html">Shop</a><span>/</span><span>${h(p.title)}</span></nav>
      <h1 class="pdp-title">${h(p.title)}</h1>
      <p class="pdp-status pdp-status-${p.status}">${p.state.label}</p>
      ${p.state.price && p.price != null ? `<p class="pdp-price">${yen(p.price)}</p>` : ''}
      <p class="pdp-desc">${h(p.description)}</p>
      <div class="pdp-opt">
        <p class="opt-label">Color — <span id="pdp-color">${h(c.name)}</span></p>
        <div class="pdp-colors">${p.colors.map((x, i) => `<button type="button" data-color="${h(x.name)}" data-swatch="${h(x.swatch)}" aria-pressed="${i === 0}" aria-label="${h(x.name)}"></button>`).join('')}</div>
      </div>
      ${p.sizes.length ? `<div class="pdp-opt">
        <p class="opt-label">Size</p>
        <div class="pdp-sizes">${p.sizes.map((s) => `<button type="button" data-size="${h(s)}" aria-pressed="false">${h(s)}</button>`).join('')}</div>
      </div>` : ''}
      ${buyable && viaBase && p.base ? `<div class="pdp-buy">
        <a class="add-btn pdp-add" href="${h(p.base.url)}" target="_blank" rel="noopener noreferrer">BUY NOW ↗</a>
      </div>
      <p class="pdp-note">ご購入はオンラインストア（BASE）で承っています。</p>` : buyable ? `<div class="pdp-buy">
        <div class="qty" role="group" aria-label="数量"><button type="button" data-step="-1" aria-label="1つ減らす">−</button><span id="pdp-qty">1</span><button type="button" data-step="1" aria-label="1つ増やす">+</button></div>
        <button type="button" class="add-btn pdp-add" id="pdp-add">Add to cart</button>
      </div>` : p.state.restock && viaBase && p.base && p.base.url ? `<p class="pdp-note">現在売り切れです。再入荷のお知らせはオンラインストア（BASE）の商品ページで受け付けています。</p>
      <p class="pdp-alt"><a class="section-link" href="${h(p.base.url)}" target="_blank" rel="noopener noreferrer">再入荷のお知らせを受け取る（BASE）↗</a></p>`
      : p.status === 'archived' ? '<p class="pdp-note">この商品の販売は終了しました。</p>'
      : p.status === 'sold_out' ? '<p class="pdp-note">現在売り切れです。</p>'
      : `<p class="pdp-note">発売前の商品です。発売日が決まりしだい、公式Instagramでお知らせします。</p>
      <div class="pdp-buy"><a class="add-btn pdp-add" href="${IG_URL}" target="_blank" rel="noopener noreferrer">Instagramで発売情報を見る ↗</a></div>`}
      <p class="pdp-msg" id="pdp-msg" role="status" aria-live="polite"></p>${chart}
      <details class="pdp-acc"><summary>Shipping &amp; Returns</summary><p>送料・お届け・返品・お支払い方法は、オンラインストア（BASE）の<a href="https://velash.base.shop/law" target="_blank" rel="noopener noreferrer">特定商取引法に基づく表記 ↗</a>をご確認ください。</p></details>
    </div>
  </section>

  <section class="section pdp-more">
    <h2 class="section-title">More items</h2>
    <div class="product-grid pdp-related">${CATALOG.products.filter((x) => x.handle !== p.handle).map(card).join('')}
    </div>
  </section>`;
  // structured data says exactly what the page shows: name, photos, and a price / stock only where the page shows them
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.description, image: c.images.slice(0, 4).map((id) => SITE_URL + img(id).src), brand: { '@type': 'Brand', name: 'VE:LASH' },
    ...(p.state.price && p.price != null && (p.status === 'active' || p.status === 'sold_out') ? { offers: { '@type': 'Offer', priceCurrency: CATALOG.currency, price: p.price, availability: p.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: `${SITE_URL}products/${p.handle}.html` } } : {}) };
  writeFileSync(`docs/products/${p.handle}.html`, withAvif(page({
    title: `${p.title} | VE:LASH`, desc: p.description, body, base: '../',
    head: seoHead({ path: `products/${p.handle}.html`, title: `${p.title} | VE:LASH`, desc: `${p.state.label} — ${p.description}`, image: `assets/og/products/${p.handle}.jpg`, alt: `VE:LASH ${p.title}`, type: 'product',
      ld: [ld, breadcrumbs([['Home', ''], ['Shop', 'shop.html'], [p.title, `products/${p.handle}.html`]])] }),
  })));
}
const siteCheckout = CATALOG.checkout !== 'base';
if (!siteCheckout) { rmSync('docs/cart.html', { force: true }); rmSync('docs/checkout.html', { force: true }); }
if (siteCheckout) writeFileSync('docs/cart.html', page({ title: 'Cart | VE:LASH', desc: 'VE:LASH カート', pageKey: 'cart', body: `  <section class="page-hero"><h1 class="section-title">Cart</h1></section>
  <section class="section cart" id="cart-root"><p class="cart-empty">読み込み中…</p></section>` }));
if (siteCheckout) writeFileSync('docs/checkout.html', page({ title: 'Checkout | VE:LASH', desc: 'VE:LASH ご注文内容の確認', pageKey: 'cart', body: `  <section class="page-hero"><h1 class="section-title">Checkout</h1>
    <ol class="co-steps" aria-label="購入の流れ"><li>Cart</li><li aria-current="step">Review</li><li>Payment</li></ol></section>
  <section class="section cart" id="checkout-root"><p class="cart-empty">読み込み中…</p></section>` }));
console.log(`pages: ${CATALOG.products.length} products${siteCheckout ? ' + cart + checkout' : ' (checkout via BASE)'}`);

/* ---------- hand-written pages: status words follow content/products ("status"), never typed by hand ---------- */
for (const f of files('docs', '.html')) {
  const src = read(f);
  const out = src.replace(/(<(\w+) [^>]*data-status-of="([\w-]+)"[^>]*>)[^<]*(<\/\2>)/g, (m, open, tag, handle, close) => {
    const p = CATALOG.products.find((x) => x.handle === handle);
    if (!p) throw new Error(`${f}: data-status-of="${handle}" — no published product with that handle`);
    const w = p.state.label.toLowerCase();
    return open + w[0].toUpperCase() + w.slice(1) + close;   // sentence case: "Coming soon", "Sold out", …
  });
  // links to a product's BASE page: the wording follows the status too (no "buy" on a sold-out item)
  const linked = out.replace(/(<a [^>]*data-store-link-of="([\w-]+)"[^>]*>)[^<]*(<\/a>)/g, (m, open, handle, close) => {
    const p = CATALOG.products.find((x) => x.handle === handle);
    if (!p) throw new Error(`${f}: data-store-link-of="${handle}" — no published product with that handle`);
    return open + (p.state.buy ? 'オンラインストアで購入 ↗' : p.state.restock ? '再入荷のお知らせを受け取る（BASE）↗' : 'オンラインストアを見る ↗') + close;
  });
  if (linked !== src) writeFileSync(f, linked);
}

/* ---------- news: content/news/*.md -> news list, latest three on the home page, one page per post ---------- */
const NEWS = loadNews();
const dot = (d) => d.replace(/-/g, '.');
const shootImg = (id) => /^shoot\d*\//.test(id);
const thumb = (n, lead) => {
  const s = shootImg(n.image), sm = s ? '800' : '640', lg = s ? '1200' : '1000';
  const sizes = lead ? '(max-width: 900px) 100vw, 60vw' : '(max-width: 900px) 30vw, 30vw';
  return `<img${lead ? '' : ' loading="lazy"'} decoding="async" src="assets/img/${h(n.image)}-${sm}.webp" srcset="assets/img/${h(n.image)}-${sm}.webp ${sm}w, assets/img/${h(n.image)}-${lg}.webp ${lg}w" sizes="${sizes}" alt=""${n.focus ? ` data-pos="${h(n.focus)}"` : ''}>`;
};
const newsCards = NEWS.map((n, i) => `      <a class="news-item news-card${i === 0 ? ' is-lead' : ''}" href="news/${h(n.slug)}.html" data-cat="${h(n.category)}">
        <span class="news-thumb">${thumb(n, i === 0)}</span>
        <span class="news-body"><span class="news-meta"><span class="news-cat">${h(n.category)}</span><span class="news-date">${dot(n.date)}</span></span><span class="news-title">${h(n.title)}</span></span>
      </a>`).join('\n');
const newsLatest = NEWS.slice(0, 3).map((n) => `      <a class="news-item" href="news/${h(n.slug)}.html"><span class="news-date">${dot(n.date)}</span><span class="news-cat">${h(n.category)}</span><span class="news-title">${h(n.title)}</span><span class="news-arrow">→</span></a>`).join('\n');
// fill the marked regions of the hand-made pages (everything outside the markers stays as written)
const fill = (file, key, html) => {
  const src = read(file);
  const re = new RegExp(`(<!-- ${key} [^>]*-->\\n)[\\s\\S]*?(<!-- /${key} -->)`);
  if (!re.test(src)) throw new Error(`${file}: marker <!-- ${key} … --> missing`);
  writeFileSync(file, src.replace(re, (m, a, b) => `${a}${withAvif(html)}\n${b}`));
};
fill('docs/news.html', 'news:list', newsCards);
fill('docs/index.html', 'news:latest', newsLatest);
// no published posts: the home News section is hidden (hidden attribute) and the list page shows a short note
{
  const ix = read('docs/index.html');
  writeFileSync('docs/index.html', ix.replace(/<section class="section"( hidden)? data-news-section>/, `<section class="section"${NEWS.length ? '' : ' hidden'} data-news-section>`));
}
if (!NEWS.length) fill('docs/news.html', 'news:list', '      <p class="news-empty">現在、お知らせはありません。</p>');
rmSync('docs/news', { recursive: true, force: true });
mkdirSync('docs/news', { recursive: true });
for (const [i, n] of NEWS.entries()) {
  const s = shootImg(n.image), sm = s ? '800' : '640', lg = s ? '1200' : '1000', xl = s ? '2000' : '1600';
  const next = NEWS[i + 1], prev = NEWS[i - 1];
  const body = `  <article class="post">
    <nav class="crumbs" aria-label="パンくず"><a href="news.html">News</a><span>/</span><span>${h(n.category)}</span></nav>
    <p class="post-meta"><span class="news-cat">${h(n.category)}</span><time datetime="${h(n.date)}">${dot(n.date)}</time></p>
    <h1 class="post-title">${h(n.title)}</h1>
    ${n.summary ? `<p class="post-lead">${h(n.summary)}</p>` : ''}
    <figure class="post-hero"><img decoding="async" src="assets/img/${h(n.image)}-${lg}.webp" srcset="assets/img/${h(n.image)}-${sm}.webp ${sm}w, assets/img/${h(n.image)}-${lg}.webp ${lg}w, assets/img/${h(n.image)}.webp ${xl}w" sizes="(max-width: 900px) 100vw, 760px" alt=""${n.focus ? ` data-pos="${h(n.focus)}"` : ''}></figure>
    <div class="post-body">
${renderPost(n.body)}
    </div>
    <nav class="post-nav" aria-label="ほかの記事">${prev ? `<a class="post-prev" href="news/${h(prev.slug)}.html"><span>新しい記事</span>${h(prev.title)}</a>` : '<span></span>'}${next ? `<a class="post-next" href="news/${h(next.slug)}.html"><span>前の記事</span>${h(next.title)}</a>` : '<span></span>'}</nav>
    <p class="post-back"><a href="news.html">ニュース一覧へ</a></p>
  </article>`;
  const ld = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: n.title, datePublished: n.date, image: `${SITE_URL}assets/og/news-${n.slug}.jpg`, publisher: { '@type': 'Organization', name: 'VE:LASH', url: SITE_URL } };
  await makeOg(`${OUT}/og/news-${n.slug}.jpg`, { photo: n.image, fit: 'contain' });
  writeFileSync(`docs/news/${n.slug}.html`, withAvif(page({
    title: `${n.title} | News | VE:LASH`, desc: n.summary || n.title, body, base: '../', pageKey: 'news',
    head: seoHead({ path: `news/${n.slug}.html`, title: `${n.title} | VE:LASH`, desc: n.summary || n.title, image: `assets/og/news-${n.slug}.jpg`, alt: n.title, type: 'article',
      ld: [ld, breadcrumbs([['Home', ''], ['News', 'news.html'], [n.title, `news/${n.slug}.html`]])] }),
  })));
}
console.log(`news: ${NEWS.length} posts`);

/* ---------- hand-written pages: share / search tags (between <!-- seo --> markers, rewritten on every build) ---------- */
const ORG = { '@context': 'https://schema.org', '@type': 'Organization', name: 'VE:LASH', alternateName: 'VELASH', url: SITE_URL, sameAs: [IG_URL, CATALOG.baseStore] };
const WEBSITE = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VE:LASH', alternateName: 'VELASH', url: SITE_URL, inLanguage: 'ja' };
// the privacy policy is published only once its draft (content/drafts/privacy.html) is completed and moved to docs/
const HAS_PRIVACY = statSync('docs/privacy.html', { throwIfNoEntry: false }) != null;
const STATIC = {
  'index.html': { path: '', og: 'home', alt: 'VE:LASH', ld: [ORG, WEBSITE] },
  'collection.html': { path: 'collection.html', og: 'collection', alt: 'VE:LASH Collection', crumb: 'Collection' },
  'shop.html': { path: 'shop.html', og: 'shop', alt: 'VE:LASH Shop', crumb: 'Shop' },
  'contact.html': { path: 'contact.html', og: 'home', alt: 'VE:LASH', crumb: 'Contact' },
  ...(HAS_PRIVACY ? { 'privacy.html': { path: 'privacy.html', og: 'home', alt: 'VE:LASH', crumb: 'Privacy Policy' } } : {}),
  'news.html': { path: 'news.html', og: 'home', alt: 'VE:LASH', crumb: 'News', noindex: !NEWS.length },   // nothing to index while there are no posts
};
for (const [file, s] of Object.entries(STATIC)) {
  const src = read(`docs/${file}`);
  const title = src.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&');
  const desc = src.match(/<meta name="description" content="([^"]*)">/)[1].replace(/&amp;/g, '&');
  const tags = seoHead({ path: s.path, title, desc, image: `assets/og/${s.og}.jpg`, alt: s.alt, noindex: s.noindex,
    ld: s.ld || [breadcrumbs([['Home', ''], [s.crumb, s.path]])] });
  const block = `<!-- seo (generated by npm run build from build.mjs STATIC) -->\n${tags}<!-- /seo -->\n`;
  const out = /<!-- seo [\s\S]*?<!-- \/seo -->\n/.test(src)
    ? src.replace(/<!-- seo [\s\S]*?<!-- \/seo -->\n/, block)
    : src.replace(/(<meta name="description" content="[^"]*">\n)/, `$1${block}`);
  writeFileSync(`docs/${file}`, out);
}

/* ---------- sitemap.xml (for Google Search Console; GitHub Pages under /velash/ cannot serve a root robots.txt) ---------- */
const urls = ['', 'collection.html', 'shop.html', ...CATALOG.products.map((p) => `products/${p.handle}.html`),
  ...(NEWS.length ? ['news.html', ...NEWS.map((n) => `news/${n.slug}.html`)] : []), 'contact.html', ...(HAS_PRIVACY ? ['privacy.html'] : [])];
writeFileSync('docs/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${h(SITE_URL + u)}</loc></url>`).join('\n')}\n</urlset>\n`);


/* ---------- CSS: concatenate in order, drop rules for classes/ids that no page or script uses, minify ---------- */
// every word that appears in the pages and scripts counts as "in use" (conservative: also catches classes added from JS)
const used = new Set();
for (const f of [...files('docs', '.html'), ...files('docs/products', '.html'), ...files('docs/news', '.html'), ...files('src/js', '.js'), ...files('src/hero', '.js')]) {
  for (const w of read(f).match(/[A-Za-z_][\w-]*/g) || []) used.add(w);
}
const unusedIn = (sel) => {
  const s = sel.replace(/:not\([^)]*\)/g, '');            // a missing class inside :not() never stops a match
  return (s.match(/[.#][A-Za-z_][\w-]*/g) || []).some((t) => !used.has(t.slice(1)));
};
let dropped = 0;
const prune = () => ({
  postcssPlugin: 'prune-unused',
  Rule(rule) {
    if (rule.parent && rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
    const keep = rule.selectors.filter((sel) => !unusedIn(sel));
    dropped += rule.selectors.length - keep.length;
    if (!keep.length) rule.remove();
    else if (keep.length !== rule.selectors.length) rule.selectors = keep;
  },
  AtRuleExit(at) { if (at.nodes && at.nodes.length === 0) at.remove(); },
});
prune.postcss = true;
const cssSrc = files('src/css', '.css').map(read).join('\n');
const pruned = (await postcss([prune()]).process(cssSrc, { from: undefined })).css;
const css = await transform(pruned, { loader: 'css', minify: true, target: ['chrome100', 'safari15', 'firefox100'] });
// @keyframes that no animation refers to any more (left behind when their rules were pruned or rewritten)
const animUses = [...css.code.matchAll(/animation(?:-name)?:([^;}]+)/g)].map((m) => m[1]).join(' ');
const cssOut = css.code.replace(/@keyframes\s+([\w-]+)\{(?:[^{}]|\{[^{}]*\})*\}/g, (m, name) => (new RegExp(`(^|[\\s,])${name}([\\s,]|$)`).test(animUses) ? m : ''));
writeFileSync(`${OUT}/css/site.css`, cssOut);
console.log(`css: dropped ${dropped} unused selectors`);

/* ---------- JS: site scripts, minified, one classic script ---------- */
// the cart / checkout pages only exist in on-site checkout mode; in BASE mode their script is not shipped
const siteSrc = files('src/js', '.js').filter((f) => siteCheckout || !/-cart\.js$/.test(f)).map(read).join('\n;\n');
const site = await transform(siteSrc, { loader: 'js', minify: !process.env.NOMIN, target: ['es2020'] });
writeFileSync(`${OUT}/js/site.js`, 'const CATALOG=' + JSON.stringify({ ...CATALOG, news: NEWS.length, privacy: statSync('docs/privacy.html', { throwIfNoEntry: false }) != null }) + ';\n' + site.code);

/* ---------- 3D hero: Three.js bundled with only what is used (tree-shaken), ES module ---------- */
await build({
  entryPoints: ['src/hero/hero3d.js'], outfile: `${OUT}/js/hero.js`,
  bundle: true, minify: !process.env.NOMIN, format: 'esm', target: ['es2020'], legalComments: 'none', drop: ['console', 'debugger'], plugins: [glslMin],   // library warnings are for developers only; shader text minified
});

for (const f of [`${OUT}/css/site.css`, `${OUT}/js/site.js`, `${OUT}/js/hero.js`]) {
  console.log(`${f}  ${(statSync(f).size / 1024).toFixed(1)} KB`);
}
