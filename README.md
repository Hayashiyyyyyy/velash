# VE:LASH official site

Static site published with GitHub Pages from the `docs/` folder.

## Structure

```
docs/                 published site (only this folder is public)
  *.html              pages: index / collection / shop / news / contact
  assets/css/site.css built CSS  (generated - do not edit)
  assets/js/site.js   built JS   (generated - do not edit)
  assets/js/hero.js   built 3D hero incl. Three.js (generated - do not edit)
  assets/img/         product / lookbook images (WebP, 640px variants for phones)
  assets/fonts/       self-hosted fonts (Unbounded, JetBrains Mono)
src/                  source (edit here)
  css/00-08-*.css     loaded in number order; later files override earlier ones
  js/01-11-*.js       concatenated in number order
  hero/hero3d.js      Three.js scene for the top page (3D logo)
build.mjs             build script (esbuild + postcss)
```

## Build

```
npm install      # first time only
npm run build    # src/ -> docs/assets/
```

Commit `src/` and the regenerated `docs/assets/` together.

## Security notes

- Every page sets a Content-Security-Policy (meta tag): scripts only from this site, no inline scripts,
  no third-party fonts/CDNs, no frames, forms may only post to this site.
- Fonts and all libraries (Three.js, Lenis) are bundled locally - the site makes no third-party requests.
- External links use `rel="noopener noreferrer"`.
- The newsletter and contact forms are prototypes: they do not send data anywhere yet.
  When connecting a form service, add its domain to `form-action` / `connect-src` in the CSP.
- GitHub Pages cannot set HTTP headers, so `frame-ancestors` (clickjacking protection) and HSTS
  are not available here; they can be added when moving to a host that supports headers (e.g. Cloudflare Pages, Netlify).
