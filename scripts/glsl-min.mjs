// Build helper: strips comments / spare whitespace from the GLSL shader text inside Three.js (about 150 KB of the 3D bundle).
// The shader code itself is unchanged; preprocessor lines (#define, #include …) keep their spacing so they mean the same.
import { readFileSync } from 'node:fs';

const PUNCT = /\s*([(){}\[\],;=*/<>!&|?:.])\s*/g;   // + and - keep their spaces ("a - -b" must not become "a--b")
export function minifyGlsl(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.replace(/\/\/.*$/, '').trim().replace(/[ \t]+/g, ' '))
    .filter(Boolean)
    .map((l) => (l.startsWith('#') ? l : l.replace(PUNCT, '$1')))
    .join('\n');
}
const looksGlsl = (s) => /#ifdef|#include|#endif|#define|uniform |varying |gl_|vec[234]/.test(s);

// esbuild plugin: rewrite the shader text in three.module.js
export const glslMin = {
  name: 'glsl-min',
  setup(b) {
    b.onLoad({ filter: /three[\\/]build[\\/]three\.module\.js$/ }, (args) => {
      let code = readFileSync(args.path, 'utf8');
      // shader chunks are top-level lines:  var name = "…";  and the material shaders  const vertex$6 = "…";  (whole lines keep the scan in sync)
      code = code.replace(/^((?:var|const) [\w$]+ = )("(?:[^"\\\n]|\\.)*");$/gm, (m, head, lit) => {
        if (!lit.includes('\\n') || !looksGlsl(lit)) return m;
        return head + JSON.stringify(minifyGlsl(JSON.parse(lit))) + ';';
      });
      code = code.replace(/\/\* glsl \*\/`([^`$]*)`/g, (m, inner) => (looksGlsl(inner) ? '`' + minifyGlsl(inner) + '`' : m));
      return { contents: code, loader: 'js' };
    });
  },
};
