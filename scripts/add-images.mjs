// Turn photos into the sizes the site uses (WebP + AVIF at 640 / 1000 / 1600px wide).
//   npm run images:add -- photo1.jpg photo2.jpg --name winter-beanie      → winter-beanie-1, winter-beanie-2
//   npm run images:add -- path/to/folder --name popup-2026                 → every .jpg/.jpeg/.png/.webp in the folder
//   npm run images:add -- photo.jpg --name winter-beanie-front             → one photo, exact name
// Output goes to docs/assets/img/<name>[-640|-1000].(webp|avif); use <name> in content files.
// Photos are re-encoded from scratch (location data and other metadata in the original are not copied).
import sharp from 'sharp';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const argv = process.argv.slice(2);
const ni = argv.indexOf('--name');
const name = ni >= 0 ? (argv[ni + 1] || '') : '';
const force = argv.includes('--force');
const inputs = argv.filter((a, i) => !a.startsWith('--') && i !== ni + 1);
if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || !inputs.length) {
  console.error('usage: npm run images:add -- <photo files or a folder> --name <lowercase-name>   (letters, digits, "-")');
  process.exit(1);
}
const files = inputs.flatMap((p) => (statSync(p).isDirectory() ? readdirSync(p).sort().map((f) => join(p, f)) : [p]))
  .filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(extname(f)));
if (!files.length) { console.error('no .jpg / .png / .webp photos found'); process.exit(1); }

const OUT = 'docs/assets/img';
const SIZES = [['', 1600, 80], ['-1000', 1000, 79], ['-640', 640, 78]];
for (const [k, src] of files.entries()) {
  const id = files.length === 1 ? name : `${name}-${k + 1}`;
  if (!force && existsSync(`${OUT}/${id}.webp`)) { console.error(`${id} already exists (add --force to replace it)`); process.exit(1); }
  for (const [sfx, width, q] of SIZES) {
    const img = sharp(src).rotate().resize({ width, withoutEnlargement: true, kernel: 'lanczos3' }).sharpen({ sigma: 0.6, m1: 0.5, m2: 1.5 });
    // keep each file within the size budget: step the quality down for very detailed photos
    let quality = q;
    for (;; quality -= 4) {
      const buf = await img.clone().webp({ quality, smartSubsample: true, effort: 6 }).toBuffer();
      if (buf.length <= 390e3 || quality <= 60) { await sharp(buf).toFile(`${OUT}/${id}${sfx}.webp`); break; }
    }
    await img.avif({ quality: quality - 22, effort: 6, chromaSubsampling: '4:4:4' }).toFile(`${OUT}/${id}${sfx}.avif`);
  }
  console.log(`${src} → ${id}`);
}
console.log('done — use these names in content/products/*.json ("images") or content/news/*.md ("image")');
