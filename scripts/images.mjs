// Re-encode site photos from the full-resolution originals (not stored in the repo).
//   node scripts/images.mjs              everything
//   ONLY=shoot2 node scripts/images.mjs  just one folder (shoot / shoot2 / ...)
// sharp: Lanczos downscale + mild sharpening; every size is written as WebP and as a smaller AVIF twin.
import sharp from 'sharp';
import { existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';

const DL = 'C:/Users/taka1/Downloads';
const SHOOT = `${DL}/gigafile-1207-a0405546b8927f08a37ce75bded317af`;    // Collection 01
const SHOOT2 = `${DL}/gigafile-1215-4d02a7421cb897d1d5c59631cb8b5ef0`;   // Collection 02 (river shoot)
const BASE = 'C:/Users/taka1/AppData/Local/Temp/claude/996f94365e1c94fb/018e2ea2-8231-4dc3-9c31-3018966db883/scratchpad/base/img';
const OUT = 'docs/assets/img';

const jobs = [];
// lookbook shoot (5387x8080 originals): 2000 / 1600 / 1200 / 800px (phones get 1200; 1600 serves full-width photos on ~1440px screens)
for (const f of readdirSync(`${OUT}/shoot`).filter((f) => /^dsc\d+\.webp$/.test(f))) {
  const n = f.replace('.webp', '');
  jobs.push({ src: `${SHOOT}/${n.toUpperCase()}.jpg`, out: [[`${OUT}/shoot/${n}.webp`, 2000, 78], [`${OUT}/shoot/${n}-1600.webp`, 1600, 78], [`${OUT}/shoot/${n}-1200.webp`, 1200, 78], [`${OUT}/shoot/${n}-800.webp`, 800, 78]] });
}
// Collection 02 shoot: same sizes, into shoot2/
if (existsSync(SHOOT2)) {
  mkdirSync(`${OUT}/shoot2`, { recursive: true });
  for (const f of readdirSync(SHOOT2).filter((x) => /^DSC\d+\.jpg$/i.test(x))) {
    const n = f.replace(/\.jpg$/i, '').toLowerCase();
    jobs.push({ src: `${SHOOT2}/${f}`, out: [[`${OUT}/shoot2/${n}.webp`, 2000, 78], [`${OUT}/shoot2/${n}-1200.webp`, 1200, 78], [`${OUT}/shoot2/${n}-800.webp`, 800, 78]] });
  }
}
// product / early look photos: up to 1600px (or native) + 640px
const legacy = {
  '142651814_1': 'hoodie-flat-front', '142651814_3': 'hoodie-detail', '142651814_5': 'hoodie-look-night', '142651814_6': 'hoodie-look-street',
  '156145271_1': 'heart-tee', '156145271_2': 'heart-tee-look1', '156145271_3': 'heart-tee-look2',
  '156146666_1': 'classic-tee', '156146666_2': 'classic-tee-look-duo', '156146666_3': 'classic-tee-look', '156146666_4': 'classic-tee-look-night',
};
for (const [k, n] of Object.entries(legacy)) jobs.push({ src: `${BASE}/${k}.jpg`, out: [[`${OUT}/${n}.webp`, 1600, 80], [`${OUT}/${n}-1000.webp`, 1000, 79], [`${OUT}/${n}-640.webp`, 640, 78]] });
const line = { S__56754180_0: 'sweat-black', S__56754181_0: 'look-tee', S__56754182_0: 'look-street', S__56754183_0: 'sweat-navy', S__56754184_0: 'sweat-pink' };
for (const [k, n] of Object.entries(line)) jobs.push({ src: `${DL}/${k}.jpg`, out: [[`${OUT}/${n}.webp`, 1600, 80], [`${OUT}/${n}-1000.webp`, 1000, 79], [`${OUT}/${n}-640.webp`, 640, 78]] });

// grainy backgrounds (asphalt) explode in size when sharpened: encode them softer
const NOISY = new Set(['hoodie-flat-front', 'hoodie-detail', 'hoodie-look-street']);
let before = 0, after = 0, avifBytes = 0;
if (process.env.ONLY) jobs.splice(0, jobs.length, ...jobs.filter((j) => j.out[0][0].includes(`/${process.env.ONLY}/`)));
// WIDTH=1600 → write only that size (adding a new step without re-encoding the others)
if (process.env.WIDTH) for (const j of jobs) j.out = j.out.filter((o) => o[1] === Number(process.env.WIDTH));
// AVIF_ONLY=1 → rewrite just the AVIF files (keeps the WebP fallbacks as they are)
const avifOnly = !!process.env.AVIF_ONLY;
const tasks = [];
for (const j of jobs) {
  if (!existsSync(j.src)) { console.log('missing original:', j.src); continue; }
  for (const o of j.out) tasks.push([j, ...o]);
}
async function encode([j, file, width, quality]) {
  if (existsSync(file)) before += statSync(file).size;
  const noisy = [...NOISY].some((n) => file.includes('/' + n));
  let img = sharp(j.src).rotate().resize({ width: noisy ? Math.min(width, 1400) : width, withoutEnlargement: true, kernel: 'lanczos3' });
  img = noisy ? img.median(3) : img.sharpen({ sigma: 0.6, m1: 0.5, m2: 1.5 });
  if (!avifOnly) {
    // very detailed scenes (gravel, leaves) can overshoot the size budget: step the quality down until they fit
    const limit = /shoot\d*\/dsc\d+\.webp$/.test(file) ? 500e3 : 390e3;
    for (let q = noisy ? quality - 8 : quality; ; q -= 4) {
      await img.clone().webp({ quality: q, smartSubsample: true, effort: 6 }).toFile(file);
      if (statSync(file).size <= limit || q <= 60) break;
    }
  }
  // AVIF twin (about 30% smaller at the same look); full colour resolution (4:4:4) keeps prints and logos crisp
  const avif = file.replace(/\.webp$/, '.avif');
  await img.avif({ quality: (noisy ? quality - 8 : quality) - 22, effort: 6, chromaSubsampling: '4:4:4' }).toFile(avif);
  after += statSync(file).size; avifBytes += statSync(avif).size;
}
// a few encodes at once (each one is single-threaded for most of its time)
let next = 0, done = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS) || 3 }, async () => {
  while (next < tasks.length) { const t = tasks[next++]; await encode(t); if (++done % 20 === 0) console.log(`  ${done}/${tasks.length}`); }
}));
console.log(`images: ${jobs.length} photos, WebP ${(after / 1048576).toFixed(1)} MB, AVIF ${(avifBytes / 1048576).toFixed(1)} MB`);
