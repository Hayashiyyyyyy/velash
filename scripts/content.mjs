// VE:LASH content loader — products and news are plain files the team edits by hand:
//   content/shop.json             store-wide settings (checkout mode, BASE store URL, …)
//   content/products/<handle>.json one file per product
//   content/news/<date>-<slug>.md  one file per news post (a few "key: value" lines, then the text)
// Everything read here is treated as untrusted text: it is validated (validate*) and HTML-escaped when rendered.
// Used by build.mjs (to make the pages) and scripts/check.mjs (to stop a bad file before it is published).
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const NEWS_CATEGORIES = ['RELEASE', 'LOOKBOOK', 'POP UP', 'INFO'];
export const PRODUCT_CATEGORIES = ['Outerwear', 'Hoodies', 'Sweatshirts', 'T-Shirts', 'Accessories'];
// Sales status — set ONLY in content/products/<handle>.json ("status"); every page, card, label and buy button follows it.
//   label: badge text · price: show the price · buy: buy button to the BASE item page · restock: link to BASE's
//   "再入荷のお知らせを希望する" (BASE item page) · rank: order in lists (what can be bought comes first)
export const STATUS = {
  active:      { label: 'AVAILABLE NOW', price: true,  buy: true,  restock: false, rank: 0 },
  coming_soon: { label: 'COMING SOON',   price: false, buy: false, restock: false, rank: 1 },
  sold_out:    { label: 'SOLD OUT',      price: true,  buy: false, restock: true,  rank: 2 },
  archived:    { label: 'ARCHIVE',       price: false, buy: false, restock: false, rank: 3 },
};

/* ---------- products ---------- */
export function loadCatalog() {
  const shop = JSON.parse(read('content/shop.json'));
  const products = readdirSync('content/products').filter((f) => f.endsWith('.json')).sort().map((f) => {
    const p = JSON.parse(read(`content/products/${f}`));
    p._file = `content/products/${f}`;
    return p;
  });
  products.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return { ...shop, products };
}
// the published catalogue (what site.js gets): drafts and bookkeeping fields left out
// order: products that can be bought first, then coming soon, sold out, archive (within each: "order")
export const publicCatalog = (cat) => ({
  ...cat, _note: undefined,
  products: cat.products.filter((p) => p.status !== 'draft')
    .map((p, i) => ({ p, i })).sort((a, b) => STATUS[a.p.status].rank - STATUS[b.p.status].rank || a.i - b.i)
    .map(({ p: { _file, order, memo, ...p } }) => ({ ...p, state: STATUS[p.status] })),
});

/* ---------- news ---------- */
// "key: value" lines between two "---" lines, then the post text
function parseFront(src, file) {
  const m = src.replace(/^﻿/, '').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: the file must start with a "---" block (see content/README.md)`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) throw new Error(`${file}: "${line}" — each line needs "key: value"`);
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1');
  }
  return { meta, body: m[2].trim() };
}
export function loadNews({ includeDrafts = false } = {}) {
  if (!existsSync('content/news')) return [];
  return readdirSync('content/news').filter((f) => f.endsWith('.md')).map((f) => {
    const file = `content/news/${f}`;
    const { meta, body } = parseFront(read(file), file);
    return { file, slug: f.replace(/\.md$/, ''), ...meta, draft: meta.draft === 'true', body };
  }).filter((n) => includeDrafts || !n.draft).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug < b.slug ? 1 : -1));
}

/* ---------- safe text → HTML for news posts ----------
   A small, fixed subset: paragraphs, "## " / "### " headings, "- " lists, **bold**, [text](link).
   Everything else is shown as plain text (raw HTML is escaped, never run). Links may only go to this site or https:// pages. */
export const safeHref = (url) => {
  const u = String(url).trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(u)) return u;
  if (/^(?![a-z][a-z0-9+.-]*:)(?!\/\/)[\w\-./#?=&%]+$/i.test(u)) return u;   // same-site path, no scheme, not protocol-relative
  return null;
};
function inline(text) {
  let s = esc(text);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const href = safeHref(url.replace(/&amp;/g, '&'));
    if (!href) return label;
    const ext = /^https:/i.test(href);
    return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  return s;
}
export function renderPost(md) {
  const out = []; let list = null; let para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } if (list) { out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>`); list = null; } };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m;
    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if ((m = line.match(/^[-*]\s+(.+)$/))) { if (para.length) { const l = list; list = null; flush(); list = l; } (list || (list = [])).push(m[1]); continue; }
    if (list) flush();
    para.push(line);
  }
  flush();
  return out.join('\n');
}

/* ---------- validation (used by npm run check; also stops the build) ---------- */
const imgExists = (id, shoot) => (shoot ? ['', '-800', '-1200'] : ['', '-640', '-1000']).every((s) => existsSync(`docs/assets/img/${id}${s}.webp`) && existsSync(`docs/assets/img/${id}${s}.avif`));
export const imageOk = (id) => /^[a-z0-9][a-z0-9/_-]*$/.test(id || '') && imgExists(id, /^shoot\d*\//.test(id));

export function validateNews(list) {
  const errors = []; const seen = new Set();
  for (const n of list) {
    const e = (msg) => errors.push(`${n.file}: ${msg}`);
    if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(n.slug)) e('file name must look like 2026-12-24-holiday-popup.md (date, then lowercase words joined by "-")');
    if (seen.has(n.slug)) e('duplicate file name'); seen.add(n.slug);
    if (!n.title || n.title.length > 80) e('"title:" is required (80 characters max)');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date || '') || Number.isNaN(Date.parse(n.date))) e('"date:" must be YYYY-MM-DD');
    else if (n.slug.slice(0, 10) !== n.date) e(`the file name should start with the post date (${n.date})`);
    if (!NEWS_CATEGORIES.includes(n.category)) e(`"category:" must be one of ${NEWS_CATEGORIES.join(' / ')}`);
    if (!imageOk(n.image)) e(`"image:" "${n.image}" not found in docs/assets/img (all sizes) — add photos with npm run images:add`);
    if (n.focus && !/^\d{1,3}% \d{1,3}%$/.test(n.focus)) e('"focus:" must look like "50% 30%"');
    if (n.summary && n.summary.length > 160) e('"summary:" 160 characters max');
    if (/<\s*\/?\s*[a-z]/i.test(n.body)) e('HTML tags are not allowed in the text (use the simple formatting in content/README.md)');
    for (const [, url] of n.body.matchAll(/\]\(([^)\s]+)\)/g)) if (!safeHref(url)) e(`link "${url}" is not allowed (use https:// or a page on this site)`);
  }
  return errors;
}

export function validateCatalog(cat) {
  const errors = [];
  if (!['base', 'site'].includes(cat.checkout)) errors.push('content/shop.json: "checkout" must be "base" or "site"');
  // the public address of this site (canonical / OGP / sitemap): moving to a custom domain = change only this
  if (!/^https:\/\/[a-z0-9.-]+\/([\w-]+\/)*$/.test(cat.siteUrl || '')) errors.push('content/shop.json: "siteUrl" must be an https URL ending with / (e.g. https://hayashiyyyyyy.github.io/velash/)');
  if (!/^https:\/\/[a-z0-9.-]+\/?$/.test(cat.baseStore || '')) errors.push('content/shop.json: "baseStore" must be an https URL like https://velash.base.shop/');
  const store = (cat.baseStore || '').replace(/\/?$/, '/');
  const handles = new Set();
  for (const p of cat.products) {
    const e = (msg) => errors.push(`${p._file || p.handle}: ${msg}`);
    if (!/^[a-z0-9-]+$/.test(p.handle || '')) e('"handle" must be lowercase letters, digits and hyphens');
    if (p._file && p._file !== `content/products/${p.handle}.json`) e(`file name must match the handle (content/products/${p.handle}.json)`);
    if (handles.has(p.handle)) e('duplicate handle'); handles.add(p.handle);
    if (!p.title || p.title.length > 80) e('"title" is required (80 characters max)');
    if (!PRODUCT_CATEGORIES.includes(p.category)) e(`"category" must be one of ${PRODUCT_CATEGORIES.join(' / ')}`);
    if (!Object.keys(STATUS).concat('draft').includes(p.status)) e('"status" must be active / coming_soon / sold_out / archived / draft');
    if (p.price !== null && !(Number.isInteger(p.price) && p.price > 0)) e('"price" must be a whole number of yen, or null (not decided)');
    if (p.status === 'active' && p.price === null) e('an active product needs a price');
    if (!p.description || p.description.length > 300) e('"description" is required (300 characters max)');
    const draft = p.status === 'draft';   // drafts are not published: photos may still be missing
    if (!Array.isArray(p.colors) || !p.colors.length) e('at least one colour is required');
    for (const c of p.colors || []) {
      if (!c.name) e('every colour needs a "name"');
      if (!/^#[0-9a-f]{6}$/i.test(c.swatch || '')) e(`colour "${c.name}": "swatch" must look like #1a1a1a`);
      if (!draft && (!Array.isArray(c.images) || !c.images.length)) e(`colour "${c.name}": at least one image`);
      for (const id of c.images || []) if (!draft && !imageOk(id)) e(`image "${id}" (all sizes) not found in docs/assets/img — add it with npm run images:add`);
    }
    if (!Array.isArray(p.sizes)) e('"sizes" must be a list (use [] while not decided)');
    if (!draft && p.card && p.card.image && !imageOk(p.card.image)) e(`card image "${p.card.image}" not found`);
    if (!draft && p.card && p.card.hover && !imageOk(p.card.hover)) e(`card hover image "${p.card.hover}" not found`);
    // buy links may only point at our own BASE store (a typo or a pasted look-alike URL cannot send buyers elsewhere)
    if (p.base && p.base.url && !(p.base.url.startsWith(store) && /^https:\/\/[^\s"'<>]+$/.test(p.base.url))) e(`"base.url" must be a page of ${store}`);
    if (cat.checkout === 'base' && p.status === 'active' && !(p.base && p.base.url)) e('an active product needs "base.url" (its BASE store page)');
  }
  return errors;
}
