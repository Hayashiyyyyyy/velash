/* VE:LASH commerce layer.
   Every page talks to `Commerce` only - never to localStorage or Shopify directly.
   - provider 'local'  (now): catalogue = content/products/*.json (published entries injected as CATALOG by the build),
                              cart in localStorage, checkout = preview page (no payment, no personal data).
   - provider 'shopify' (planned): same API backed by the Shopify Storefront API (Cart API);
                              checkout redirects to Shopify's hosted checkout (payment never touches this site).
   To switch: set SHOP_CONFIG.provider = 'shopify', fill domain + public storefront token, fill
   products.json -> shopify.variants, and add https://<domain> to connect-src in each page's CSP. */
const SHOP_CONFIG = {
  provider: 'local',
  shopify: { domain: '', storefrontToken: '', apiVersion: '2025-01' },
};

const IMG = 'assets/img/';
const MAX_QTY = 10;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n == null ? 'COMING SOON' : '¥' + Number(n).toLocaleString('ja-JP'));
const fmtPrice = money;
// what a card shows where the price goes: the price when the status shows one, else the status (COMING SOON / ARCHIVE)
const priceOrState = (p) => (p.state && !p.state.price ? p.state.label : money(p.price));
// every photo is offered as AVIF first (about 30% smaller); browsers without AVIF use the WebP <img>
const withAvif = (html) => html.replace(/<img ([^>]*?)srcset="([^"]+\.webp[^"]*)"([^>]*)>/g, (m, pre, set, post) => {
  const sizes = (pre + post).match(/sizes="([^"]*)"/);
  return `<picture><source type="image/avif" srcset="${set.replace(/\.webp/g, '.avif')}"${sizes ? ` sizes="${sizes[1]}"` : ''}>${m}</picture>`;
});
const imgSet = (id) => {
  const shoot = /^shoot\d*\//.test(id);   // shoot/, shoot2/ ... : lookbook sizes
  const src = `${IMG}${id}.webp`, small = `${IMG}${id}${shoot ? '-800' : '-640'}.webp`;
  const srcset = shoot ? `${small} 800w, ${IMG}${id}-1200.webp 1200w, ${src} 2000w` : `${small} 640w, ${IMG}${id}-1000.webp 1000w, ${src} 1600w`;
  return { src, small, srcset, w: shoot ? 2000 : 1600, sw: shoot ? 800 : 640 };
};
const productUrl = (p, color) => `products/${p.handle}.html${color && p.colors.length > 1 ? '?color=' + encodeURIComponent(color.toLowerCase()) : ''}`;
const variantId = (p, color, size) => `${p.handle}:${color}:${size}`;
const isBuyable = (p) => p.status === 'active' && p.price != null;
function findVariant(id) {
  if (typeof id !== 'string') return null;
  const [h, c, s] = id.split(':');
  const p = CATALOG.products.find((x) => x.handle === h);
  if (!p) return null;
  const color = p.colors.find((x) => x.name === c);
  if (!color || !p.sizes.includes(s)) return null;
  return { id, product: p, color, size: s, price: p.price, available: isBuyable(p) };
}
const clampQty = (q) => Math.max(0, Math.min(MAX_QTY, Number.isInteger(q) ? q : parseInt(q, 10) || 0));
const summarize = (lines) => ({
  lines,
  count: lines.reduce((s, l) => s + l.qty, 0),
  subtotal: lines.reduce((s, l) => s + l.total, 0),
});

/* ---------- local adapter (current) ---------- */
const LocalAdapter = {
  KEY: 'velash-cart-v1',
  read() {
    // storage can be edited by the user: accept only known, buyable variants with sane quantities
    try {
      const raw = JSON.parse(LOCAL.get(this.KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .map((l) => ({ id: l && l.id, qty: clampQty(l && l.qty) }))
        .filter((l) => l.qty > 0 && findVariant(l.id) && findVariant(l.id).available);
    } catch (e) { return []; }
  },
  write(lines) { LOCAL.set(this.KEY, JSON.stringify(lines)); },
  async getCart() {
    return summarize(this.read().map((l) => { const v = findVariant(l.id); return { ...l, variant: v, total: v.price * l.qty }; }));
  },
  async add(id, qty = 1) {
    const v = findVariant(id);
    if (!v || !v.available) throw new Error('unavailable');
    const lines = this.read();
    const line = lines.find((l) => l.id === id);
    if (line) line.qty = clampQty(line.qty + qty); else lines.push({ id, qty: clampQty(qty) });
    this.write(lines);
    return this.getCart();
  },
  async update(id, qty) {
    const q = clampQty(qty);
    const lines = this.read().map((l) => (l.id === id ? { ...l, qty: q } : l)).filter((l) => l.qty > 0);
    this.write(lines);
    return this.getCart();
  },
  async checkoutUrl() { return 'checkout.html'; },
};

/* ---------- Shopify adapter (planned; inactive until SHOP_CONFIG.provider = 'shopify') ---------- */
const ShopifyAdapter = {
  KEY: 'velash-shopify-cart-id',
  async gql(query, variables) {
    const { domain, storefrontToken, apiVersion } = SHOP_CONFIG.shopify;
    const res = await fetch(`https://${domain}/api/${apiVersion}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': storefrontToken },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors) throw new Error(json.errors[0].message);
    return json.data;
  },
  gid(id) { const v = findVariant(id); return v && v.product.shopify.variants[`${v.color.name} / ${v.size}`]; },
  localId(gid) {
    for (const p of CATALOG.products) for (const [k, g] of Object.entries(p.shopify.variants)) {
      if (g === gid) { const [c, s] = k.split(' / '); return variantId(p, c, s); }
    }
    return null;
  },
  CART_FIELDS: 'id checkoutUrl lines(first: 50) { nodes { id quantity merchandise { ... on ProductVariant { id } } } }',
  async cart() {
    const id = LOCAL.get(this.KEY);
    if (id) {
      const d = await this.gql(`query($id: ID!) { cart(id: $id) { ${this.CART_FIELDS} } }`, { id });
      if (d.cart) return d.cart;
    }
    const d = await this.gql(`mutation { cartCreate { cart { ${this.CART_FIELDS} } } }`);
    LOCAL.set(this.KEY, d.cartCreate.cart.id);
    return d.cartCreate.cart;
  },
  toLocal(cart) {
    return summarize(cart.lines.nodes.map((n) => {
      const v = findVariant(this.localId(n.merchandise.id));
      return v ? { id: v.id, lineId: n.id, qty: n.quantity, variant: v, total: v.price * n.quantity } : null;
    }).filter(Boolean));
  },
  async getCart() { return this.toLocal(await this.cart()); },
  async add(id, qty = 1) {
    const cart = await this.cart();
    const d = await this.gql(`mutation($c: ID!, $l: [CartLineInput!]!) { cartLinesAdd(cartId: $c, lines: $l) { cart { ${this.CART_FIELDS} } } }`,
      { c: cart.id, l: [{ merchandiseId: this.gid(id), quantity: clampQty(qty) }] });
    return this.toLocal(d.cartLinesAdd.cart);
  },
  async update(id, qty) {
    const cart = await this.cart();
    const line = cart.lines.nodes.find((n) => this.localId(n.merchandise.id) === id);
    if (!line) return this.toLocal(cart);
    const d = await this.gql(`mutation($c: ID!, $l: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $c, lines: $l) { cart { ${this.CART_FIELDS} } } }`,
      { c: cart.id, l: [{ id: line.id, quantity: clampQty(qty) }] });
    return this.toLocal(d.cartLinesUpdate.cart);
  },
  async checkoutUrl() { return (await this.cart()).checkoutUrl; },
};

const Commerce = (() => {
  const a = SHOP_CONFIG.provider === 'shopify' ? ShopifyAdapter : LocalAdapter;
  const emit = (cart) => { dispatchEvent(new CustomEvent('cart:change', { detail: cart })); return cart; };
  return {
    getCart: () => a.getCart(),
    add: (id, qty) => a.add(id, qty).then(emit),
    update: (id, qty) => a.update(id, qty).then(emit),
    checkoutUrl: () => a.checkoutUrl(),
  };
})();

/* header cart count, kept in sync on every page */
const syncCartCount = (cart) => document.querySelectorAll('[data-cart-count]').forEach((el) => { el.textContent = cart.count; });
addEventListener('cart:change', (e) => syncCartCount(e.detail));
addEventListener('DOMContentLoaded', () => Commerce.getCart().then(syncCartCount).catch(() => {}));
