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

/* ---------- CSS: concatenate in order, drop rules for classes/ids that no page or script uses, minify ---------- */
// every word that appears in the pages and scripts counts as "in use" (conservative: also catches classes added from JS)
const used = new Set();
for (const f of [...files('docs', '.html'), ...files('src/js', '.js'), ...files('src/hero', '.js')]) {
  for (const w of read(f).match(/[A-Za-z_][\w-]*/g) || []) used.add(w);
}
const unusedIn = (sel) => {
  const s = sel.replace(/:not\([^)]*\)/g, '');            // a missing class inside :not() never stops a match
  return (s.match(/[.#][A-Za-z_][\w-]*/g) || []).some((t) => !used.has(t.slice(1)));
};
let dropped = 0;
const prune = () => ({
  postcssPlugin: 'prune-unused',
  Rule(rule) {
    if (rule.parent && rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return;
    const keep = rule.selectors.filter((sel) => !unusedIn(sel));
    dropped += rule.selectors.length - keep.length;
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
console.log(`css: dropped ${dropped} unused selectors`);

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
