// Build: src/ -> docs/assets/ (one CSS file, one JS file, one 3D hero bundle), minified.
// docs/ is the published site (GitHub Pages source). Do not edit docs/assets/css or docs/assets/js by hand.
//   npm install   (first time)
//   npm run build
import { build, transform } from 'esbuild';
import postcss from 'postcss';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';

const OUT = 'docs/assets';
const read = (p) => readFileSync(p, 'utf8');
const files = (dir, ext) => readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => `${dir}/${f}`);
mkdirSync(`${OUT}/css`, { recursive: true });
mkdirSync(`${OUT}/js`, { recursive: true });

/* ---------- CSS: concatenate in order, drop styles of removed features, minify ---------- */
const DEAD = [
  /\.cart-(drawer|head|items|line|empty|foot|total|note)\b/, /\.scrim\b/, /\.ring(-stage|-item|-hint)?\b/, /#cart\b/,
  /\.dock\b/, /\.dock-pill\b/, /\.has-dock\b/, /\.fab-(store|dot|arrow)\b/, /\.to-top\b/, /\.tt-(bg|fg)\b/,
  /\.garment3d\b/, /\.is-3d\b/, /\.viewer-tabs\b/, /#viewer-buy\b/, /\.viewer-hint\b/, /\.statement\b/,
  /\.tapes?\b/, /\.tape-[ab]\b/, /\.marquee(?![-\w])/, /\.nav-pill\b/,
  /\.ripple\b/, /\.warp-ring\b/, /\.backdrop \.snow\b/, /\.zine\b/, /\.z-(photo|logo|head|note|in|scroll|a|b|c)\b/,
];
const prune = () => ({
  postcssPlugin: 'prune-dead',
  Rule(rule) {
    if (rule.parent && rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
    const keep = rule.selectors.filter((s) => !DEAD.some((re) => re.test(s)));
    if (!keep.length) rule.remove();
    else if (keep.length !== rule.selectors.length) rule.selectors = keep;
  },
  AtRuleExit(at) { if (at.nodes && at.nodes.length === 0) at.remove(); },
});
prune.postcss = true;
const cssSrc = files('src/css', '.css').map(read).join('\n');
const pruned = (await postcss([prune()]).process(cssSrc, { from: undefined })).css;
const css = await transform(pruned, { loader: 'css', minify: true, target: ['chrome100', 'safari15', 'firefox100'] });
writeFileSync(`${OUT}/css/site.css`, css.code);

/* ---------- JS: vendor (Lenis) + site scripts, minified, one classic script ---------- */
const vendor = await build({
  stdin: { contents: "import Lenis from 'lenis'; window.Lenis = Lenis;", resolveDir: '.' },
  bundle: true, minify: true, format: 'iife', write: false, target: ['es2020'],
});
const siteSrc = files('src/js', '.js').map(read).join('\n;\n');
const site = await transform(siteSrc, { loader: 'js', minify: true, target: ['es2020'] });
writeFileSync(`${OUT}/js/site.js`, vendor.outputFiles[0].text + '\n' + site.code);

/* ---------- 3D hero: Three.js bundled with only what is used (tree-shaken), ES module ---------- */
await build({
  entryPoints: ['src/hero/hero3d.js'], outfile: `${OUT}/js/hero.js`,
  bundle: true, minify: true, format: 'esm', target: ['es2020'], legalComments: 'none',
});

for (const f of [`${OUT}/css/site.css`, `${OUT}/js/site.js`, `${OUT}/js/hero.js`]) {
  console.log(`${f}  ${(statSync(f).size / 1024).toFixed(1)} KB`);
}
