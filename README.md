# VE:LASH official site

Static site published with GitHub Pages from the `docs/` folder.

## Structure

```
docs/                 published site (only this folder is public)
  *.html              pages: index / collection / shop / news / contact (+ cart / checkout: generated)
  products/*.html     one page per product (generated from src/data/products.json - do not edit)
  assets/css/site.css built CSS  (generated - do not edit)
  assets/js/site.js   built JS   (generated - do not edit)
  assets/js/hero.js   built 3D hero incl. Three.js (generated - do not edit)
  assets/img/         product / lookbook images (WebP, 640px variants for phones)
  assets/fonts/       self-hosted fonts (Unbounded, JetBrains Mono)
src/                  source (edit here)
  data/products.json  product catalogue (prices, colours, sizes, images, size charts, Shopify ids)
  css/*.css           loaded in number order; later files override earlier ones (16 phones, 17 desktop, 18-20 pages)
  js/*.js            concatenated in number order: frame scheduler, commerce, core UI, New Drop shelf, reveals,
                      film strip, rail dots, clock, intro, image fade-in, heading fit, lookbook reel, product page,
                      cart (on-site checkout only), stories, page transitions, collection jump bar
  hero/hero3d.js      Three.js scene for the top page (3D logo)
build.mjs             build script (esbuild + postcss)
```

## Build

```
npm install      # first time only
npm run build    # src/ -> docs/assets/
```

Commit `src/` and the regenerated `docs/assets/` together.

Photos: `node scripts/images.mjs` re-encodes every photo from the full-resolution originals
(kept outside the repo) into WebP at 640/1000/1600 px (products) and 800/1200/2000 px (lookbook shoot).
The build drops CSS rules whose classes/ids appear in no page or script, so dead styles never ship.

## Security notes

- Every page sets a strict Content-Security-Policy (meta tag): scripts and styles only from this site,
  no inline scripts, no inline style attributes (dynamic styling goes through the CSSOM / classes),
  no third-party fonts/CDNs, no frames, forms may only post to this site.
- Fonts and the only library (Three.js) are bundled locally - the site makes no third-party requests.
- External links use `rel="noopener noreferrer"`.
- The newsletter and contact forms are prototypes: they do not send data anywhere yet.
  When connecting a form service, add its domain to `form-action` / `connect-src` in the CSP.
- GitHub Pages cannot set HTTP headers, so `frame-ancestors` (clickjacking protection) and HSTS
  are not available here; they can be added when moving to a host that supports headers (e.g. Cloudflare Pages, Netlify).

## Shop

Product pages, cart and checkout are generated from `src/data/products.json`.
All purchase actions go through `src/js/00-commerce.js` (`Commerce`), so Shopify can be plugged in later
without touching the pages. See `SHOPIFY.md`.
