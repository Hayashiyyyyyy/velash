// Make a new product file from the template.
//   npm run new:product -- --handle winter-beanie --title "Winter Beanie" --category Accessories --price 5500
// The product starts as a draft (status: "draft") and is not published until you change the status.
// Add its photos with  npm run images:add -- <photo files> --name winter-beanie
import { writeFileSync, existsSync } from 'node:fs';
import { PRODUCT_CATEGORIES, loadCatalog } from './content.mjs';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean).map((a) => {
  const i = a.indexOf(' '); return i < 0 ? [a, 'true'] : [a.slice(0, i), a.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
}));
const handle = (args.handle || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
if (!handle) { console.error('give the product an id:  npm run new:product -- --handle winter-beanie --title "Winter Beanie"'); process.exit(1); }
const file = `content/products/${handle}.json`;
if (existsSync(file)) { console.error(`${file} already exists`); process.exit(1); }
const order = Math.min(0, ...loadCatalog().products.map((p) => p.order ?? 0)) - 10;   // newest first in the shop
const price = args.price && /^\d+$/.test(args.price) ? Number(args.price) : null;
const product = {
  order,
  handle,
  title: args.title || 'Product name',
  category: PRODUCT_CATEGORIES.includes(args.category) ? args.category : 'T-Shirts',
  status: 'draft',
  isNew: true,
  price,
  description: '商品説明をここに書きます。',
  colors: [{ name: 'Black', swatch: '#111111', images: [`${handle}-1`, `${handle}-2`] }],
  sizes: ['S', 'M', 'L'],
  sizeChart: null,
  card: { image: `${handle}-1`, hover: `${handle}-2`, photo: true },
  shopify: { productId: null, variants: {} },
  base: { url: '' },
};
writeFileSync(file, JSON.stringify(product, null, 2) + '\n');
console.log(`created ${file} (status "draft" = not published)
next:
  1. photos:   npm run images:add -- path/to/photo1.jpg path/to/photo2.jpg --name ${handle}
  2. edit ${file} (title, price, description, colours, sizes, base.url)
  3. set "status" to "coming_soon" or "active", then npm run build && npm run check`);
