// Share images (OGP) for SNS / LINE previews: 1200×630 JPEG made from the site's own photos + the white logo.
// Built by build.mjs into docs/assets/og/. Everything important sits in the centre, so square crops (LINE, X) keep it.
import sharp from 'sharp';
import { existsSync, mkdirSync, statSync } from 'node:fs';

const W = 1200, H = 630;
const IMG = 'docs/assets/img/';
const largest = (id) => [`${IMG}${id}.webp`, `${IMG}${id}-1600.webp`, `${IMG}${id}-1200.webp`, `${IMG}${id}-1000.webp`].find(existsSync);

// photo: image id (as used in content/products), y: vertical focus 0..1, logo: 'lower' | 'corner' | false
// fit: 'cover' fills the frame (lookbook photos) / 'contain' shows the whole item over a blurred copy (product pages)
export async function makeOg(out, { photo, y = 0.4, logo = 'corner', dim = 0.35, fit = 'cover' }) {
  const src = largest(photo);
  if (!src) throw new Error(`og: image "${photo}" not found`);
  mkdirSync('docs/assets/og', { recursive: true });
  const meta = await sharp(src).metadata();
  const scale = Math.max(W / meta.width, H / meta.height);
  const rw = Math.round(meta.width * scale), rh = Math.round(meta.height * scale);
  const top = Math.max(0, Math.min(rh - H, Math.round(rh * y - H / 2)));
  const left = Math.max(0, Math.round((rw - W) / 2));
  let base = await sharp(src).resize(rw, rh).extract({ left, top, width: W, height: H }).toBuffer();
  if (fit === 'contain') {
    const fh = H - 60, fw = Math.round(meta.width * fh / meta.height);
    const fg = await sharp(src).resize(fw, fh).toBuffer();
    base = await sharp(base).blur(28).modulate({ brightness: 0.45 }).composite([{ input: fg, left: Math.round((W - fw) / 2), top: 30 }]).toBuffer();
  }
  // darkening (plus a stronger band at the bottom when the logo sits in the corner) keeps the white logo readable
  const shade = Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#05080f" stop-opacity="${dim * 0.6}"/><stop offset="0.5" stop-color="#05080f" stop-opacity="${dim}"/>
    <stop offset="1" stop-color="#05080f" stop-opacity="${logo ? 0.88 : dim}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  const layers = [{ input: shade }];
  if (logo) {
    const lw = logo === 'lower' ? 460 : 260;
    const lg = await sharp(`${IMG}logo-white.webp`).resize(lw).toBuffer();
    const lh = (await sharp(lg).metadata()).height;
    layers.push(logo === 'lower'
      ? { input: lg, left: Math.round((W - lw) / 2), top: H - lh - 54 }
      : { input: lg, left: 56, top: H - lh - 44 });
  }
  await sharp(base).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  return statSync(out).size;
}
