// VE:LASH automated checks — run with `npm run check` (CI runs it on every pull request).
// Fails (exit 1) on anything that would weaken security, break the catalogue or blow the size budget.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { loadCatalog, loadNews, validateCatalog, validateNews } from './content.mjs';

const errors = [];
const fail = (msg) => errors.push(msg);
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

/* ---------- 1. published pages: security rules ---------- */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; require-trusted-types-for 'script'; trusted-types default; upgrade-insecure-requests";
const pages = [
  ...readdirSync('docs').filter((f) => f.endsWith('.html')).map((f) => join('docs', f)),
  ...(existsSync('docs/products') ? readdirSync('docs/products').filter((f) => f.endsWith('.html')).map((f) => join('docs/products', f)) : []),
  ...(existsSync('docs/news') ? readdirSync('docs/news').filter((f) => f.endsWith('.html')).map((f) => join('docs/news', f)) : []),
];
for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  if (!csp) fail(`${file}: Content-Security-Policy meta tag missing`);
  else if (csp[1] !== CSP) fail(`${file}: CSP differs from the agreed policy (see design/DESIGN.md)`);
  const noJsonLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  if (/<script(?![^>]*\bsrc=)[^>]*>[^<]*\S/i.test(noJsonLd)) fail(`${file}: inline <script> (only external files are allowed)`);
  if (/\sstyle="/i.test(html)) fail(`${file}: inline style="" attribute (blocked by CSP; use a class)`);
  if (/\son[a-z]+="/i.test(html)) fail(`${file}: inline event handler (on...="")`);
  if (/(src|href)="http:\/\//i.test(html)) fail(`${file}: insecure http:// URL`);
  // photos: every WebP srcset must be offered as AVIF first, and every referenced file must exist
  for (const m of html.matchAll(/<img [^>]*srcset="[^"]*\.webp[^"]*"[^>]*>/g)) {
    if (!/<source type="image\/avif"[^>]*>$/.test(html.slice(Math.max(0, m.index - 600), m.index))) fail(`${file}: photo without an AVIF <picture> source: ${m[0].slice(0, 90)}`);
  }
  for (const [, p] of html.matchAll(/(assets\/img\/[\w/.-]+\.(?:avif|webp))/g)) if (!existsSync('docs/' + p)) fail(`${file}: missing image file ${p}`);
  // phones: zoom must stay allowed (accessibility), digits must not turn into phone links, browser bar matches the site
  const vp = html.match(/<meta name="viewport" content="([^"]*)">/);
  if (!vp) fail(`${file}: viewport meta tag missing`);
  else if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(vp[1])) fail(`${file}: viewport blocks zooming (remove user-scalable / maximum-scale)`);
  if (!/<meta name="format-detection" content="telephone=no/.test(html)) fail(`${file}: <meta name="format-detection" content="telephone=no, …"> missing (iOS would turn numbers into phone links)`);
  if (!/<meta name="theme-color" content="#[0-9a-f]{6}">/i.test(html)) fail(`${file}: <meta name="theme-color"> missing`);
  // search / share: every public page carries canonical + OGP + X card in the HTML itself (crawlers do not run JavaScript)
  if (!/404.html$/.test(file)) {
    for (const tag of ['rel="canonical"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"', 'name="twitter:card"'])
      if (!html.includes(tag)) fail(`${file}: ${tag} missing (run npm run build)`);
    const og = html.match(/property="og:image" content="https?:\/\/[^"]+?\/(assets\/og\/[^"]+)"/);
    if (og && !existsSync('docs/' + og[1])) fail(`${file}: og:image file ${og[1]} not found`);
  }
  for (const [, handle, text] of html.matchAll(/data-store-link-of="([\w-]+)"[^>]*>([^<]*)</g)) {
    const p = loadCatalog().products.find((x) => x.handle === handle);
    if (!text || (/購入/.test(text) && (!p || p.status !== 'active'))) fail(`${file}: store link for "${handle}" does not match its status (run npm run build)`);
  }
  // drafts: text the operator still has to confirm is marked 【要確認…】 and must never reach the live site
  if (html.includes('【要確認')) fail(`${file}: contains 【要確認】 (unconfirmed draft text) — fill it in before publishing`);
  for (const a of html.match(/<a [^>]*target="_blank"[^>]*>/g) || []) {
    if (!/rel="noopener noreferrer"/.test(a)) fail(`${file}: target="_blank" link without rel="noopener noreferrer": ${a.slice(0, 80)}`);
  }
}

/* ---------- 2. source: no secrets, no unsafe patterns ---------- */
const sources = [...walk('src'), 'build.mjs', ...walk('scripts')].filter((f) => ['.js', '.mjs', '.css', '.json'].includes(extname(f)));
for (const file of sources) {
  if (file.endsWith('check.mjs')) continue;
  const s = readFileSync(file, 'utf8');
  if (/shpat_[0-9a-f]{16,}|shpss_[0-9a-f]{16,}|sk_live_[0-9a-zA-Z]{10,}/.test(s)) fail(`${file}: looks like a secret / admin token — never commit these`);
  if (/\beval\s*\(|new Function\s*\(/.test(s)) fail(`${file}: eval / new Function is not allowed`);
  if (/document\.write\s*\(/.test(s)) fail(`${file}: document.write is not allowed`);
  if (file.startsWith(join('src', 'js')) && /\$\{p\.(name|color|badge|url|title|img|hover)\}/.test(s)) fail(`${file}: catalogue text inserted into HTML without esc()`);
  // storage access can throw (in-app browsers, private modes) and would stop every later script: use SESSION / LOCAL (00-guard.js)
  if (file.startsWith(join('src', 'js')) && !file.endsWith('00-guard.js') && /\b(session|local)Storage\s*\./.test(s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))) fail(`${file}: use SESSION / LOCAL from 00-guard.js instead of sessionStorage / localStorage`);
}

/* ---------- 2b. published folder: nothing private, security.txt still valid ---------- */
for (const f of walk('docs')) {
  const rel = f.replace(/\\/g, '/');
  if (/\.(map|env|key|pem|p12|log|bak|ts|mjs)$|(^|\/)(package(-lock)?\.json|\.git|\.DS_Store|Thumbs\.db)$/i.test(rel)) fail(`${rel}: this kind of file must not be published (docs/ is public)`);
}
const sec = existsSync('docs/.well-known/security.txt') ? readFileSync('docs/.well-known/security.txt', 'utf8') : '';
const exp = sec.match(/^Expires:\s*(.+)$/m);
if (!exp) fail('docs/.well-known/security.txt: missing (or no Expires line)');
else if (new Date(exp[1]) < new Date(Date.now() + 30 * 864e5)) fail('docs/.well-known/security.txt: Expires is less than 30 days away — update the date');

/* ---------- 3. content: products (content/products/*.json) and news (content/news/*.md) ---------- */
const cat = loadCatalog();
for (const e of [...validateCatalog(cat), ...validateNews(loadNews({ includeDrafts: true }))]) fail(e);
for (const f of existsSync('content') ? walk('content') : []) {
  const s = readFileSync(f, 'utf8');
  if (/shpat_[0-9a-f]{16,}|shpss_[0-9a-f]{16,}|sk_live_[0-9a-zA-Z]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(s)) fail(`${f}: looks like a secret — never put keys or tokens in content files`);
}

/* ---------- 4. size budget (raw bytes of the built files and photos) ---------- */
const BUDGET = { 'docs/assets/js/site.js': 60e3, 'docs/assets/css/site.css': 130e3, 'docs/assets/js/hero.js': 600e3 };
for (const [f, max] of Object.entries(BUDGET)) {
  if (!existsSync(f)) { fail(`${f}: missing — run npm run build`); continue; }
  const size = statSync(f).size;
  if (size > max) fail(`${f}: ${(size / 1024).toFixed(1)} KB is over the ${(max / 1024).toFixed(0)} KB budget`);
}
// photos: the 2000px lookbook files (sent only to large screens) may be bigger than everything else
for (const f of walk('docs/assets/img')) {
  const size = statSync(f).size;
  const max = /shoot\d*[\\/]dsc\d+\.(webp|avif)$/.test(f) ? 520e3 : 400e3;
  if (size > max) fail(`${f}: ${(size / 1024).toFixed(0)} KB is over ${(max / 1024).toFixed(0)} KB (re-encode with scripts/images.mjs)`);
}

// animations: every name used in animation / animation-name must have its @keyframes (a clean-up once dropped 34 of them)
if (existsSync('docs/assets/css/site.css')) {
  const css = readFileSync('docs/assets/css/site.css', 'utf8');
  const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  const KW = /^(none|normal|infinite|linear|ease(-in|-out|-in-out)?|step-(start|end)|alternate(-reverse)?|reverse|forwards|backwards|both|paused|running|inherit|initial|unset|revert)$/;
  const used = new Set();
  for (const [, v] of css.matchAll(/animation(?:-name)?:([^;}]+)/g)) {
    for (const part of v.replace(/[\w-]+\([^)]*\)/g, '').split(',')) for (const t of part.trim().split(/\s+/)) if (/^-?[a-z_][\w-]*$/i.test(t) && !KW.test(t)) used.add(t);
  }
  for (const n of used) if (!defined.has(n)) fail(`site.css: animation "${n}" is used but its @keyframes is missing (it would silently not move)`);
}

// GitHub Actions: third-party steps must be pinned to a full commit SHA (a tag can be moved to different code)
if (existsSync('.github/workflows')) for (const f of readdirSync('.github/workflows')) {
  for (const [, ref] of readFileSync(join('.github/workflows', f), 'utf8').matchAll(/uses:\s*([^\s#]+)/g)) {
    if (!ref.startsWith('./') && !/@[0-9a-f]{40}$/.test(ref)) fail(`.github/workflows/${f}: "${ref}" is not pinned to a commit SHA`);
  }
}

// Trusted Types: the CSP refuses plain-string HTML, so site.js must install the 'default' policy (or every page breaks)
if (CSP.includes('trusted-types default') && existsSync('docs/assets/js/site.js') && !/createPolicy\(\s*["']default["']/.test(readFileSync('docs/assets/js/site.js', 'utf8'))) {
  fail("docs/assets/js/site.js: CSP requires Trusted Types but the 'default' policy is missing — run npm run build (src/js/00-guard.js)");
}

// privacy: published photos and videos carry no camera / location metadata (iPhone originals embed GPS)
{
  const { default: sharp } = await import('sharp').catch(() => ({ default: null }));
  if (sharp) {
    for (const f of walk('docs/assets').filter((x) => /\.(webp|avif|png|jpe?g)$/i.test(x))) {
      const m = await sharp(f).metadata().catch(() => ({}));
      if (m.exif || m.xmp || m.iptc) fail(`${f}: contains EXIF / XMP / IPTC metadata (camera, location) — re-export it with npm run images:add`);
    }
  }
  if (existsSync('docs/assets/video')) for (const f of walk('docs/assets/video').filter((x) => /\.(mp4|mov|webm)$/i.test(x))) {
    const bin = readFileSync(f).toString('latin1');
    if (/©xyz|ISO6709|com\.apple\.quicktime\.location/.test(bin)) fail(`${f}: contains location metadata — re-encode with ffmpeg … -map_metadata -1`);
  }
}

// videos: short, muted web cuts only (re-encode long / raw footage before adding)
if (existsSync('docs/assets/video')) for (const f of walk('docs/assets/video')) {
  const size = statSync(f).size;
  if (size > 3e6) fail(`${f}: ${(size / 1048576).toFixed(1)} MB is over the 3 MB video budget`);
}

/* ---------- report ---------- */
if (errors.length) {
  for (const e of errors) console.error(`FAIL  ${e}`);
  console.error(`\n${errors.length} problem(s). See design/DESIGN.md for the rules.`);
  process.exit(1);
}
console.log(`ok    ${pages.length} pages, ${sources.length} source files, ${cat.products.length} products checked`);
