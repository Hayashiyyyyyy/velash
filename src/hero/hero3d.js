/* VE:LASH hero - Three.js scene
   logo (stacked shader slices) / nebula background / neon grid floor /
   light streaks (hold to warp) / chrome stars / bloom + RGB shift + grain + glitch
*/
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const canvas = document.getElementById('hero-canvas');
const hero = canvas.parentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lite = matchMedia('(max-width: 900px), (pointer: coarse)').matches; // phones: lighter rendering

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
  hero.insertAdjacentHTML('afterbegin', '<div style="position:absolute;inset:0;display:grid;place-items:center"><img src="assets/img/logo-white.webp" alt="" style="width:70%"></div>');
  throw e;
}
// sharp by default (up to 2x); lowered automatically if the device can't keep up (see tick)
const MAX_PR = Math.min(devicePixelRatio, 2);
let pr = MAX_PR;
renderer.setPixelRatio(pr);
renderer.toneMapping = THREE.NeutralToneMapping;   // keeps whites white and silver neutral (ACES greyed them)
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030306);
scene.fog = new THREE.FogExp2(0x04060f, 0.032);   // lighter haze -> crisper, darker scene

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(0, 0, 9);

const shared = { uTime: { value: 0 }, uWarp: { value: 0 } };

/* ---------- nebula background ----------
   The noise shader is expensive, so it is rendered ONCE into a texture at full quality,
   then shown on a plain plane that drifts slowly (almost free per frame). */
const nebulaMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 12.0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * noise(p); p *= 2.02; a *= 0.5; } return v; }
    void main(){
      vec2 p = (vUv - 0.5) * vec2(5.0, 2.8);
      float t = uTime * 0.05;
      vec2 q = vec2(fbm(p + t), fbm(p - t + 3.1));
      float n = fbm(p + 2.2 * q + vec2(t * 2.0, -t));
      // winter night: navy + icy cyan clouds with a touch of brand pink
      vec3 pink = vec3(1.0, 0.12, 0.5);
      vec3 navy = vec3(0.10, 0.16, 0.62);
      vec3 ice  = vec3(0.35, 0.78, 1.0);
      vec3 col = mix(navy, ice, smoothstep(0.35, 0.75, q.x));
      col = mix(col, pink, smoothstep(0.62, 0.9, q.y) * 0.45);
      col *= smoothstep(0.45, 0.95, n) * 0.55;
      // aurora curtains (green -> cyan) hanging in the upper sky
      float y0 = 0.6 + 0.045 * sin(vUv.x * 6.0 + 1.0) + 0.02 * sin(vUv.x * 17.0 + 2.0);
      float d = vUv.y - y0;
      float curtain = d > 0.0 ? exp(-d * 9.0) : exp(d * 45.0);
      float rays = 0.45 + 0.55 * noise(vec2(vUv.x * 70.0, 0.5)) * noise(vec2(vUv.x * 13.0, 3.0));
      vec3 aurora = mix(vec3(0.15, 1.0, 0.55), vec3(0.3, 0.85, 1.0), smoothstep(0.3, 0.8, vUv.x));
      col += aurora * curtain * rays * 0.4 * smoothstep(0.05, 0.35, fbm(vec2(vUv.x * 3.0, 1.0)));
      col += mix(ice, pink, 0.3) * 0.32 * exp(-abs(vUv.y - 0.42) * 14.0); // horizon glow
      vec2 g = vUv * vec2(480.0, 270.0);
      col += vec3(step(0.9975, hash(floor(g))) * 0.8);      // stars
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const nebulaRT = new THREE.WebGLRenderTarget(1920, 1080, { type: THREE.HalfFloatType });
{
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nebulaMat);
  const s = new THREE.Scene(); s.add(quad);
  renderer.setRenderTarget(nebulaRT);
  renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  quad.geometry.dispose(); nebulaMat.dispose();
}
const nebula = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 90),
  new THREE.MeshBasicMaterial({ map: nebulaRT.texture, fog: false, depthWrite: false })
);
nebula.position.set(0, 4, -60);
scene.add(nebula);

/* ---------- neon grid floor ---------- */
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(220, 140),
  new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uWarp;
      varying vec3 vW;
      float line(float x, float w){ float d = abs(fract(x) - 0.5); float fw = fwidth(x); return 1.0 - smoothstep(w * fw, (w + 1.5) * fw, 0.5 - d); }
      void main(){
        float speed = 1.2 + uWarp * 14.0;
        vec2 g = vec2(vW.x * 0.5, (vW.z + uTime * speed) * 0.5);
        float l = max(line(g.x, 0.6), line(g.y, 0.6));
        float dist = length(vW.xz - vec2(0.0, 6.0));
        float fade = 1.0 - smoothstep(6.0, 70.0, dist);
        vec3 col = mix(vec3(0.55, 0.88, 1.0), vec3(0.62, 0.42, 1.0), smoothstep(10.0, 60.0, dist)); // icy floor
        gl_FragColor = vec4(col * 1.3, l * fade * 0.55);
      }`,
  })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -3.6;
scene.add(floor);

/* ---------- logo (stacked slices) ---------- */
const logoGroup = new THREE.Group();
scene.add(logoGroup);

// logo textures, built at 2x the source resolution:
//   map  = sharp silhouette (alpha) for the cut-out
//   hmap = softened silhouette used as a height field -> bevelled normals on the metal face
const tex = new THREE.Texture();
const htex = new THREE.Texture();
logoGroup.visible = false;

/* ---------- studio floor: soft pool of light under the logo (product-shot look) ---------- */
const pool = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);   // square canvas: gradient fades out on every side
  gr.addColorStop(0, "rgba(255,255,255,0.16)"); gr.addColorStop(0.4, "rgba(255,255,255,0.05)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.rotation.x = -Math.PI / 2; scene.add(m); return m;
})();

/* ---------- star glints (iced-out sparkle) placed on solid parts of the logo ---------- */
const glintTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  const ray = (w, l) => { const gr = g.createLinearGradient(64 - l, 0, 64 + l, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(64 - l, 64 - w / 2, l * 2, w); };
  g.translate(0, 0); ray(3, 62); g.save(); g.translate(64, 64); g.rotate(Math.PI / 2); g.translate(-64, -64); ray(3, 62); g.restore();
  g.save(); g.translate(64, 64); g.rotate(Math.PI / 4); g.translate(-64, -64); ray(1.5, 26); g.rotate(0); g.restore();
  g.save(); g.translate(64, 64); g.rotate(-Math.PI / 4); g.translate(-64, -64); ray(1.5, 26); g.restore();
  const core = g.createRadialGradient(64, 64, 0, 64, 64, 14); core.addColorStop(0, "rgba(255,255,255,1)"); core.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = core; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const glints = [];
function placeGlints(soft) {
  const d = soft.getContext("2d").getImageData(0, 0, soft.width, soft.height).data;
  const N = lite ? 9 : 16; let tries = 0;
  while (glints.length < N && tries++ < 4000) {
    const x = Math.random(), y = Math.random();
    const a = d[((Math.floor(y * (soft.height - 1)) * soft.width) + Math.floor(x * (soft.width - 1))) * 4 + 3] / 255;
    if (a < 0.9) continue;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false }));
    s.position.set((x - 0.5) * LOGO_W, (0.5 - y) * LOGO_H, DEPTH / 2 + 0.03);
    s.userData = { ph: Math.random() * 10, sp: 0.6 + Math.random() * 0.9, big: 0.45 + Math.random() * 0.45 };
    s.scale.setScalar(0.001); logoGroup.add(s); glints.push(s);
  }
}
const buildLogo = (img) => {
  const W2 = 2048, H2 = Math.round(W2 * img.height / img.width);
  const sharp = document.createElement('canvas'); sharp.width = W2; sharp.height = H2;
  const sg = sharp.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(img, 0, 0, W2, H2);
  const soft = document.createElement('canvas'); soft.width = W2 / 2; soft.height = Math.round(H2 / 2);
  const hg = soft.getContext('2d'); hg.filter = 'blur(5px)'; hg.drawImage(sharp, 0, 0, soft.width, soft.height);
  tex.image = sharp; htex.image = soft;
  tex.needsUpdate = htex.needsUpdate = true;
  logoGroup.visible = true;
  placeGlints(soft);
};
const loadLogo = (src) => { const i = new Image(); i.onload = () => buildLogo(i); i.src = src; };
loadLogo('assets/img/logo-white.webp');
[tex, htex].forEach((t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; });

const LOGO_W = 6.4;
const LOGO_H = LOGO_W * (410 / 966);
const SLICES = lite ? 26 : 44;   // dense layers -> smooth, solid-looking sides
const DEPTH = 0.42;

const sliceGeo = new THREE.PlaneGeometry(LOGO_W, LOGO_H);
const logoUniforms = { uTime: shared.uTime, map: { value: tex }, hmap: { value: htex }, uLift: { value: 0 }, uReveal: { value: 0 }, uSweep: { value: -1 } };

for (let i = 0; i < SLICES; i++) {
  const layer = i / (SLICES - 1); // 0 = back, 1 = front
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...logoUniforms, uLayer: { value: layer } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vT, vB, vN, vView;
      void main() {
        vUv = uv;
        vT = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vB = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
        vN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map;
      uniform sampler2D hmap;
      uniform float uTime;
      uniform float uLayer;
      uniform float uLift;
      uniform float uReveal;   // 0..1 light-scan reveal (bottom -> top)
      uniform float uSweep;    // x position of the finishing highlight sweep
      varying vec2 vUv;
      varying vec3 vT, vB, vN, vView;
      // studio environment seen in the metal (view space): soft-box strips, dark floor, faint brand-pink bounce
      vec3 env(vec3 r) {
        float up = r.y;
        vec3 c = mix(vec3(0.015, 0.015, 0.02), vec3(0.10, 0.10, 0.12), smoothstep(-0.7, 0.1, up));
        c += vec3(1.0) * 1.6 * smoothstep(0.30, 0.40, up) * smoothstep(0.80, 0.62, up);            // overhead soft-box
        c += vec3(1.0) * 1.1 * exp(-pow((r.x - 0.62) * 5.5, 2.0)) * smoothstep(-0.25, 0.35, up);  // right strip light
        c += vec3(0.82, 0.88, 1.0) * 0.55 * exp(-pow((r.x + 0.66) * 4.5, 2.0));                  // cool left fill
        c += vec3(0.9, 0.92, 1.0) * 0.22 * smoothstep(-0.05, -0.6, up) * exp(-pow(r.x * 1.6, 2.0)); // soft floor bounce
        return c;
      }
      void main() {
        vec2 uv = vUv;
        float alpha = texture2D(map, uv).a;
        if (alpha < 0.5) discard;
        // cinematic reveal: deeper layers trail slightly behind the scan line, so the extrusion builds back-to-front
        float edge = uReveal * 1.25 - 0.12 - (1.0 - uLayer) * 0.1;
        float yy = vUv.y + (vUv.x - 0.5) * 0.18;
        if (yy > edge) discard;
        vec3 col;
        if (uLayer > 0.99) {
          vec3 v = normalize(-vView);
          // ---- polished silver bevel rim (normal from the softened silhouette) ----
          vec2 px = vec2(1.0 / 1024.0, 1.0 / 434.0);
          float hc = texture2D(hmap, uv).a;
          float hx = texture2D(hmap, uv + vec2(px.x, 0.0)).a - texture2D(hmap, uv - vec2(px.x, 0.0)).a;
          float hy = texture2D(hmap, uv + vec2(0.0, px.y)).a - texture2D(hmap, uv - vec2(0.0, px.y)).a;
          vec3 nR = normalize(vec3(-hx * 7.0, -hy * 7.0, 1.0));
          vec3 nRim = normalize(vT * nR.x + vB * nR.y + vN * nR.z);
          vec3 rimCol = env(reflect(-v, nRim)) * vec3(0.95, 0.96, 0.99) + pow(1.0 - max(dot(nRim, v), 0.0), 4.0) * 0.4;
          float pave = smoothstep(0.86, 0.93, hc);              // 0 on the rim, 1 inside the letter
          // ---- pave diamonds on a hex grid ----
          vec2 p = vec2(vUv.x * 966.0, vUv.y * 410.0) / 10.5;   // larger stones: crisp at screen resolution
          float row = floor(p.y / 0.866);
          vec2 cell = vec2(p.x - mod(row, 2.0) * 0.5, p.y / 0.866);
          vec2 id = vec2(floor(cell.x), row);
          vec2 q = vec2(fract(cell.x) - 0.5, (fract(cell.y) - 0.5) * 0.866);
          float rr = length(q) / 0.44;                          // 0 centre .. 1 stone edge
          float hsh = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
          float ang = atan(q.y, q.x);
          float sec = floor((ang + 3.14159) / 0.7854);          // 8 facets
          float fa = (sec + 0.5) * 0.7854 - 3.14159;
          float tilt = rr < 0.42 ? 0.0 : (rr - 0.42) * 1.6;      // flat table, angled crown facets
          vec3 nD = normalize(vec3(cos(fa) * tilt, sin(fa) * tilt, 1.0) + vec3(0.0, 0.0, hsh * 0.05));
          vec3 nDia = normalize(vT * nD.x + vB * nD.y + vN * nD.z);
          vec3 rD = reflect(-v, nDia);
          float fh = fract(sin(sec * 12.9898 + hsh * 78.233) * 43758.5453);
          float envL = dot(env(rD + vec3(hsh - 0.5, fract(hsh * 7.3) - 0.5, 0.0) * 0.5), vec3(0.333));
          float lum = mix(0.1, 1.75, pow(fh, 1.6)) * (0.55 + envL * 0.8);       // hard light / dark facets like real brilliants
          lum *= 0.78 + 0.32 * sin(uTime * 0.7 + hsh * 19.0 + sec * 1.3);         // light rolls smoothly across facets (no popping)
          float aa = fwidth(rr) * 1.5;
          float detail = smoothstep(0.32, 0.12, fwidth(rr));                      // when stones get tiny on screen, calm facets instead of shimmering
          lum = mix(0.85, lum, detail);
          vec3 dia = vec3(lum) * vec3(0.96, 0.98, 1.04);
          dia += vec3(fract(fh * 3.1), fract(fh * 5.7), fract(fh * 7.9)) * 0.12 * lum; // fire
          float fl = abs(fract((ang + 3.14159) / 0.7854) - 0.5);
          float edgeLine = smoothstep(0.5 - 0.06 - fwidth(fl), 0.5 - 0.06 + fwidth(fl), fl) * smoothstep(0.42 - aa, 0.42 + aa, rr) * detail;
          dia *= 1.0 - edgeLine * 0.7;                                            // dark facet lines
          dia *= 1.0 - smoothstep(0.40, 0.44, rr) * smoothstep(0.48, 0.44, rr) * 0.6; // table outline
          float tw = pow(max(0.0, sin(uTime * (1.4 + hsh * 2.0) + hsh * 60.0)), 14.0);
          dia += vec3(1.0) * tw * 2.6 * smoothstep(0.8, 0.0, rr);                // stone flashes
          vec3 setting = env(reflect(-v, nRim)) * 0.22;           // metal between the stones
          vec3 paveCol = mix(dia, setting, smoothstep(0.93 - aa, 0.93 + aa, rr));
          col = mix(rimCol, paveCol, pave);
          col = mix(col, vec3(1.0), uLift * 0.12) * (1.0 + uLift * 0.2);
        } else {
          // polished silver sides: bright near the face, darker toward the back
          float d = smoothstep(0.0, 1.0, uLayer);
          vec3 nS = normalize(vec3(sin(vUv.x * 40.0) * 0.4, 0.2, 1.0));
          col = env(reflect(-normalize(-vView), normalize(vT * nS.x + vB * nS.y + vN * nS.z))) * mix(0.55, 1.0, d) * vec3(0.93, 0.94, 0.97);   // polished metal sides
          col += vec3(0.85) * smoothstep(0.9, 0.99, uLayer) * 0.5;
        }
        // bright scan line at the reveal edge + one finishing highlight sweep across the face
        float scan = smoothstep(0.045, 0.0, edge - yy) * step(uReveal, 0.999);
        col += vec3(1.0, 0.96, 0.98) * scan * (0.6 + 1.4 * uLayer);
        col += vec3(1.0) * 0.9 * exp(-pow((vUv.x - uSweep - (vUv.y - 0.5) * 0.4) * 7.0, 2.0)) * step(0.99, uLayer);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(sliceGeo, mat);
  m.position.z = -DEPTH / 2 + layer * DEPTH;
  logoGroup.add(m);
}

/* ---------- CHRISTMAS: fir wreath dropped over the right upright of the "H" ----------
   The ring lies almost flat around the bar (tipped toward the camera): the front arc passes in
   front of the bar and the back arc is hidden behind the letter, like a ring tossed onto a post. */
const wreathPivot = new THREE.Group();
const wreath = new THREE.Group();
{
  const R = 0.27;       // ring radius (just wider than the spike, so it looks slipped on)
  const TUBE = 0.07;    // body thickness
  const rnd = (a, b) => a + Math.random() * (b - a);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), nrm = new THREE.Vector3(), tan = new THREE.Vector3();
  const col = new THREE.Color();

  // inner body (mostly hidden under needles)
  wreath.add(new THREE.Mesh(new THREE.TorusGeometry(R, TUBE * 0.75, 12, 64), new THREE.MeshStandardMaterial({ color: 0x0c331c, roughness: 0.9 })));

  // fir needles: thin 4-sided cones growing out of the body, swept along the ring
  const N = lite ? 420 : 700;
  const needleGeo = new THREE.ConeGeometry(0.009, 0.11, 4); needleGeo.translate(0, 0.055, 0);
  const needles = new THREE.InstancedMesh(needleGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 }), N);
  const greens = [0x1b5e34, 0x23733f, 0x2d8a4c, 0x174d2b, 0x2a6e3c, 0x356f2f];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = rnd(-Math.PI * 0.95, Math.PI * 0.95);          // around the tube cross-section (skip the very back)
    tan.set(-Math.sin(a), Math.cos(a), 0);                     // along the ring
    nrm.set(Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)); // out of the tube
    p.set(Math.cos(a) * R, Math.sin(a) * R, 0).addScaledVector(nrm, TUBE * rnd(0.55, 0.9));
    dir.copy(nrm).multiplyScalar(0.75).addScaledVector(tan, rnd(0.35, 0.85)).add(new THREE.Vector3(rnd(-.2, .2), rnd(-.2, .2), rnd(-.2, .2))).normalize();
    q.setFromUnitVectors(UP, dir);
    sc.set(1, rnd(0.7, 1.25), 1);
    needles.setMatrixAt(i, m4.compose(p, q, sc));
    const frosted = Math.random() < 0.13;
    needles.setColorAt(i, frosted ? col.set(0xd9efe6) : col.set(greens[(Math.random() * greens.length) | 0]).offsetHSL(0, 0, rnd(-0.04, 0.04)));
  }
  wreath.add(needles);

  // holly leaves (spiky outline) + berry clusters + pine cones, placed as decoration groups
  const holly = (() => {
    const s = new THREE.Shape(); const L = 0.17, Wd = 0.06;
    s.moveTo(0, 0);
    const pts = [[0.35, 1], [0.5, 0.55], [0.7, 0.95], [0.85, 0.5], [1.0, 0.0]];
    pts.forEach(([u, w]) => s.lineTo(u * L, w * Wd));
    [...pts].reverse().slice(1).forEach(([u, w]) => s.lineTo(u * L, -w * Wd));
    s.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }); g.translate(0, 0, -0.003);
    return g;
  })();
  const hollyMat = new THREE.MeshStandardMaterial({ color: 0x0f5a2e, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd0102c, roughness: 0.18, metalness: 0.05, emissive: 0x4a0010 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85, flatShading: true });
  const berryGeo = new THREE.SphereGeometry(0.028, 14, 10);
  const pineGeo = new THREE.SphereGeometry(1, 7, 9); pineGeo.scale(0.045, 0.075, 0.045);
  const spots = [0.7, 1.9, 3.1, 4.3, 5.5];
  spots.forEach((a, k) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * R, Math.sin(a) * R, TUBE * 0.75);
    g.rotation.z = a + Math.PI / 2;
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(holly, hollyMat);
      leaf.rotation.set(rnd(-0.3, 0.3), rnd(-0.4, 0.4), s > 0 ? 0.5 : Math.PI - 0.5);
      g.add(leaf);
    }
    if (k % 3 === 2) {
      const pc = new THREE.Mesh(pineGeo, coneMat); pc.position.set(0, -0.02, 0.05); pc.rotation.z = rnd(-1, 1); g.add(pc);
    } else {
      [[0, 0.025], [0.03, -0.012], [-0.03, -0.012]].forEach(([x, y]) => {
        const b = new THREE.Mesh(berryGeo, berryMat); b.position.set(x, y, 0.04); g.add(b);
      });
    }
    wreath.add(g);
  });

  // satin ribbon bow on the front of the ring
  const ribbon = new THREE.MeshStandardMaterial({ color: 0xc41230, roughness: 0.3, metalness: 0.15, emissive: 0x2a0006 });
  const tube = (pts, r = 0.016, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 48, r, 8, closed), ribbon);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bow = new THREE.Group();
  // ring-local: front of the ring is local -y, top face is local +z
  bow.position.set(0, -R - 0.02, TUBE * 0.9);
  bow.rotation.x = Math.PI / 2 - 0.78; // stand the bow up so it faces the camera
  bow.scale.setScalar(0.72);
  const loop = (s) => tube([V(0, 0, 0), V(s * 0.08, 0.06, 0.01), V(s * 0.16, 0.02, 0), V(s * 0.12, -0.05, -0.01), V(s * 0.03, -0.02, 0)], 0.02, true);
  bow.add(loop(-1), loop(1));
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), ribbon); knot.scale.set(1, 0.9, 0.7); bow.add(knot);
  bow.add(tube([V(-0.02, -0.02, 0), V(-0.06, -0.12, 0.02), V(-0.05, -0.22, 0.01)], 0.018));
  bow.add(tube([V(0.02, -0.02, 0), V(0.07, -0.11, 0.02), V(0.09, -0.2, 0)], 0.018));
  // (ribbon bow removed)

  // lie the ring almost flat around the post, tipped toward the viewer so it reads as "dropped over" the bar
  wreath.rotation.x = -Math.PI / 2 + 0.78;
  wreathPivot.add(wreath);
}
// slipped over the upper part of the H's right upright, where it narrows into the spike (logo image x≈0.768, y≈0.12)
wreathPivot.position.set((0.768 - 0.5) * LOGO_W, (0.5 - 0.12) * LOGO_H, 0);
wreathPivot.rotation.z = 0.45; // follow the spike, which leans left as it rises
wreathPivot.scale.setScalar(1.0);
logoGroup.add(wreathPivot);

/* ---------- WINTER: snowfall in three depth layers (far fine / mid / near big soft flakes) ---------- */
const flake = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const snowLayers = [];
function addSnow(count, size, zMin, zMax, speed, opacity) {
  const pos = new Float32Array(count * 3), vel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 34;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 22;
    pos[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
    vel[i] = speed * (0.6 + Math.random() * 0.8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ map: flake, size, transparent: true, depthWrite: false, opacity, color: 0xf2f8ff })));
  snowLayers.push({ count, pos, vel, geo, zMin, zMax });
}
addSnow(lite ? 120 : 260, 0.1, -24, -4, 0.7, 0.45);   // far, fine
addSnow(lite ? 30 : 60, 0.16, -6, 3, 1.0, 0.5);      // mid
addSnow(lite ? 6 : 14, 0.36, 2, 7, 1.4, 0.35);        // near, big soft flakes

/* ---------- WINTER: floating ice-crystal snowflakes (six arms with branches) ---------- */
const starGeo = (() => {
  const parts = [];
  const hub = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6); hub.rotateX(Math.PI / 2); parts.push(hub);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const arm = new THREE.BoxGeometry(0.1, 1.0, 0.07); arm.translate(0, 0.5, 0); arm.rotateZ(a); parts.push(arm);
    for (const [at, len] of [[0.42, 0.34], [0.7, 0.24]]) {
      for (const side of [-1, 1]) {
        const br = new THREE.BoxGeometry(0.07, len, 0.06);
        br.translate(0, len / 2, 0); br.rotateZ(side * Math.PI / 4); br.translate(0, at, 0); br.rotateZ(a);
        parts.push(br);
      }
    }
    const tip = new THREE.OctahedronGeometry(0.09); tip.translate(0, 1.0, 0); tip.rotateZ(a);
    parts.push(tip);
  }
  // mixed indexed/non-indexed geometries can't merge: make all non-indexed
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
})();
const chrome = new THREE.MeshPhysicalMaterial({ color: 0xeef6ff, metalness: 0.1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 });   // glossy ice
const pinkChrome = new THREE.MeshPhysicalMaterial({ color: 0xffd6e8, metalness: 0.1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });

const stars = [];
const starDefs = [
  [-4.6, 2.0, -1.5, 0.55, chrome], [4.8, -1.9, -0.8, 0.7, chrome], [3.4, -2.7, -3.5, 0.45, pinkChrome],
  [-3.8, -2.3, -2.6, 0.5, pinkChrome], [-6.2, -0.2, -5, 0.8, chrome], [6.4, 0.8, -5.5, 0.6, chrome],
  [0.4, -3.0, -4, 0.35, chrome], [-1.2, 3.1, -6, 0.5, pinkChrome],
];
starDefs.forEach(([x, y, z, s, mat], i) => {
  const m = new THREE.Mesh(starGeo, mat);
  m.position.set(x, y, z);
  m.scale.setScalar(s * 0.72);
  m.userData = { base: new THREE.Vector3(x, y, z), speed: 0.3 + (i % 4) * 0.12, phase: i * 1.7 };
  scene.add(m);
  stars.push(m);
});

// colored lights orbiting so the chrome picks up pink / blue
const pinkLight = new THREE.PointLight(0x7fd8ff, 60, 30); // icy cyan
const blueLight = new THREE.PointLight(0xff2f8e, 45, 30); // brand pink accent
scene.add(pinkLight, blueLight);

/* ---------- wireframe core + ring ---------- */
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(3.2, 1),
  new THREE.MeshBasicMaterial({ color: 0x7d8cff, wireframe: true, transparent: true, opacity: 0.14 })
);
core.position.z = -3;
// (wireframe core no longer added: read as cheap)

const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.012, 8, 200), new THREE.MeshBasicMaterial({ color: 0xff2f8e }));
ring.rotation.x = Math.PI / 2.3;
ring.position.z = -1.5;
scene.add(ring);
const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.008, 8, 200), new THREE.MeshBasicMaterial({ color: 0x1fbf5f }));
ring2.rotation.set(Math.PI / 1.8, 0.4, 0);
ring2.position.z = -2;
// (secondary green ring no longer added)

/* ---------- light streaks ---------- */
const SCOUNT = lite ? 110 : 320;
const sPos = new Float32Array(SCOUNT * 6);
const sCol = new Float32Array(SCOUNT * 6);
const streaks = [];
const Z_FAR = -60, Z_NEAR = 10;
for (let i = 0; i < SCOUNT; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 3.5 + Math.random() * 14;
  const pink = Math.random() < 0.3;
  const c = pink ? [1, 0.2, 0.6] : (Math.random() < 0.3 ? [0.5, 0.5, 1] : [1, 1, 1]);
  const b = 0.3 + Math.random() * 0.7;
  streaks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.6, z: Z_FAR + Math.random() * (Z_NEAR - Z_FAR), len: 0.4 + Math.random() * 1.2, v: 0.6 + Math.random() * 0.8 });
  sCol.set([c[0] * b, c[1] * b, c[2] * b, 0, 0, 0], i * 6); // tail fades to black (additive)
}
const sGeo = new THREE.BufferGeometry();
sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
const streakLines = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
scene.add(streakLines);

/* ---------- post ---------- */
// MSAA on the main render target when the screen isn't already high-density (removes jaggies)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));   // always MSAA: clean silver edges
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.3, 0.92);   // restrained glow
// glow is soft anyway: compute it at half resolution (big saving, no visible loss)
const bloomSetSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSetSize(Math.round(w * 0.5), Math.round(h * 0.5));
composer.addPass(bloom);
const fx = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uShift: { value: 0.002 }, uGlitch: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uClean: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uShift; uniform float uGlitch; uniform vec2 uRes; uniform float uClean;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      // glitch: horizontal slice displacement
      if (uGlitch > 0.0) {
        float row = floor(uv.y * 28.0);
        float h = hash(vec2(row, floor(uTime * 24.0)));
        if (h > 0.7) uv.x += (h - 0.85) * 0.12 * uGlitch;
      }
      vec2 dir = uv - 0.5;
      float s = uShift + uGlitch * 0.012;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir * s).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir * s).b;
      // scanlines + grain + vignette
      col *= mix(0.96 + 0.04 * sin(uv.y * uRes.y * 1.6), 1.0, uClean);
      col += (hash(uv * uRes + uTime) - 0.5) * 0.035 * (1.0 - uClean * 0.7);
      // frost creeping in from the screen edges
      float edge = smoothstep(0.42, 0.78, length(dir * vec2(1.25, 1.0)));
      float crystals = 0.6 + 0.4 * hash(floor(uv * uRes / 14.0));
      col = mix(col, vec3(0.78, 0.9, 1.0), edge * crystals * 0.09 * (1.0 - uClean));
      col *= smoothstep(1.15, 0.35, length(dir * vec2(1.2, 1.0)));
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(fx);
composer.addPass(new OutputPass());

/* ---------- interaction ---------- */
const mouse = new THREE.Vector2(), target = new THREE.Vector2();
let mouseVel = 0;
addEventListener('pointermove', (e) => {
  const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
  mouseVel = Math.min(1, mouseVel + Math.hypot(nx - target.x, ny - target.y) * 2);
  target.set(nx, ny);
});
let scrollP = 0;
// scroll progress through the pinned hero (0 = top, 1 = hero about to leave)
const heroPin = document.getElementById('hero-pin');
const heroUI = hero.querySelector('.hero-ui');
function readScroll() {
  const r = heroPin.getBoundingClientRect();
  scrollP = Math.min(1, Math.max(0, -r.top / innerHeight));   // 0 at top, 1 once the hero has scrolled away
  hero.style.setProperty('--hp', scrollP.toFixed(4));
}
addEventListener('scroll', readScroll, { passive: true });
readScroll();

// hold to warp
let warpTarget = 0;
hero.addEventListener('pointerdown', (e) => { if (!e.target.closest('a,button')) warpTarget = 1; });
addEventListener('pointerup', () => { warpTarget = 0; });
addEventListener('pointercancel', () => { warpTarget = 0; });

let baseZ = 9;
// opening: logo flies in from the distance after the intro screen
let introStart = null;
const startIntro = () => { if (introStart === null) introStart = performance.now(); };
if (document.body.classList.contains('intro-done')) startIntro();
else addEventListener('velash:intro-done', startIntro);

function resize() {
  const w = hero.clientWidth, h = hero.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  fx.uniforms.uRes.value.set(w, h);
  camera.aspect = w / h;
  baseZ = w / h < 1 ? 9 / (w / h) * 0.75 : 9;
  camera.updateProjectionMatrix();
  layoutLogo(w, h);
}

// Portrait screens: place the 3D logo exactly in the free band between the header and the headline,
// sized to fit it, so it never overlaps any text whatever the phone size.
let logoY = 0.7, logoScale = 1, portrait = false, skyLevel = 1;
function layoutLogo(w, h) {
  portrait = w / h < 0.9;
  stars.forEach((s) => { s.visible = false; });                // no floating snowflakes: the logo is the only object
  wreathPivot.scale.setScalar(portrait ? 2.1 : 1.0);       // wreath must stay readable on a small screen
  core.visible = ring2.visible = ring.visible = false;      // no rings / wireframe: the logo stands alone
  floor.visible = false;                                     // black studio: no neon grid
  logoUniforms.uLift.value = portrait ? 1 : 0;
  // phones: cleaner, higher-contrast image (darker sky, less glow / grain / frost / colour fringing)
  fx.uniforms.uClean.value = 1;                                // no scanlines / frost; minimal grain
  bloom.strength = portrait ? 0.2 : 0.22;
  bloom.radius = portrait ? 0.12 : 0.45;   // tight glow on phones so thin strokes stay crisp
  skyLevel = 0.06;                           // near-black so the diamonds carry the scene
  if (!portrait) { logoY = 0.7; logoScale = 1; return; }
  const headline = document.querySelector('.hero-bottom');
  const header = document.querySelector('.site-header');
  const top = (header ? header.offsetHeight : 64) + 16;
  const bottom = (headline ? headline.offsetTop : h * 0.6) - 24;
  const pxPerWorld = h / (2 * baseZ * Math.tan(THREE.MathUtils.degToRad(20)));
  const availH = Math.max(60, bottom - top);
  logoScale = Math.min(1.9, (w * 1.34) / (LOGO_W * pxPerWorld), (availH * 1.1) / (LOGO_H * pxPerWorld)); // letters bigger; spike tips may run off the edges
  const centerPx = top + (bottom - top) * 0.62; // sit a little low in the band, closer to the headline
  logoY = 0.3 + (h / 2 - centerPx) / pxPerWorld;
}
addEventListener('resize', resize);
resize();
document.fonts && document.fonts.ready.then(resize); // headline height changes once the web font arrives

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);
let warp = 0, nextGlitch = 3, glitch = 0, last = 0;
let frames = 0, fpsT0 = -1;

// adaptive resolution: if the device can't hold ~45fps, step the pixel ratio down
function adapt(now, ready) {
  if (!ready) { fpsT0 = -1; return; }
  if (fpsT0 < 0) { fpsT0 = now; frames = 0; return; }
  frames++;
  if (now - fpsT0 < 1.5) return;
  const fps = frames / (now - fpsT0);
  fpsT0 = now; frames = 0;
  if (fps < 45 && pr > 1) {
    pr = Math.max(lite ? 1.5 : 1, pr - 0.25);   // phones never drop below 1.5x (stays sharp)
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    resize();
  }
}

function tick() {
  requestAnimationFrame(tick);
  if (!visible || document.hidden) { fpsT0 = -1; return; }
  const now = clock.getElapsedTime();
  const dt = Math.min(0.05, now - last); last = now;
  const t = reduce ? 0 : now;

  const k = introStart === null ? 0 : (reduce ? 1 : Math.min(1, (performance.now() - introStart) / 3200));
  const ease = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);           // expo-out: fast start, long graceful settle
  logoUniforms.uReveal.value = Math.min(1, k / 0.55);            // light scan finishes in the first ~1.8s
  logoUniforms.uSweep.value = -0.4 + Math.max(0, (k - 0.5) / 0.5) * 1.9;

  // warp: user hold + automatic burst while the logo flies in
  const introWarp = introStart === null ? 0.25 : (1 - ease) * 0.35;
  warp += (Math.max(warpTarget, introWarp) - warp) * 0.06;
  shared.uTime.value = t;
  shared.uWarp.value = warp;

  // random glitch bursts
  // (random glitch bursts removed: too "effect-y")
  glitch = Math.max(0, glitch - dt * 6);
  mouseVel *= 0.9;
  fx.uniforms.uTime.value = now;
  fx.uniforms.uGlitch.value = glitch;
  fx.uniforms.uShift.value = 0.0004 + warp * 0.006;   // colour fringing only while warping

  mouse.lerp(target, 0.06);
  logoGroup.scale.setScalar((0.9 + ease * 0.1) * logoScale);
  wreathPivot.visible = logoUniforms.uReveal.value > 0.92;       // wreath appears once the logo has been revealed
  pool.position.set(0, logoGroup.position.y - LOGO_H * 0.62 * logoGroup.scale.y - 0.15, 0);
  pool.scale.setScalar(logoGroup.scale.x);
  pool.material.opacity = logoUniforms.uReveal.value;
  streakLines.material.opacity = Math.min(1, warp * 1.6);        // light streaks only while warping
  // glints: each flares up briefly now and then (only after the reveal)
  const rv = logoUniforms.uReveal.value;
  for (const g of glints) {
    const u = g.userData;
    const w = Math.pow(Math.max(0, Math.sin(t * u.sp + u.ph)), 6);
    g.scale.setScalar(0.001 + (rv > 0.98 ? w * u.big * (portrait ? 1.5 : 1) : 0));
    g.material.rotation = t * 0.4 + u.ph;
  }
  logoGroup.rotation.y = mouse.x * 0.5 + Math.sin(t * 0.5) * 0.12 * ease - (1 - ease) * 0.85;   // turns in from an angle
  const hs = scrollP * scrollP * (3 - 2 * scrollP);            // eased scroll progress
  logoGroup.rotation.x = mouse.y * 0.3 - hs * 0.35;
  logoGroup.position.y = logoY * (1 - hs) + Math.sin(t * 0.8) * 0.08 + (Math.random() - 0.5) * 0.04 * warp;

  nebula.material.color.setScalar(skyLevel * (1 + warp * 0.9));
  nebula.rotation.z = Math.sin(t * 0.03) * 0.04;
  nebula.scale.setScalar(1.06 + Math.sin(t * 0.05) * 0.05);

  stars.forEach((s) => {
    const { base, speed, phase } = s.userData;
    s.rotation.y = t * speed * (1 + warp * 3) + phase;
    s.rotation.x = Math.sin(t * 0.4 + phase) * 0.6;
    s.position.y = base.y + Math.sin(t * speed + phase) * 0.25;
    s.position.x = base.x - mouse.x * 0.3 * (1 - base.z / 6);
  });

  pinkLight.position.set(Math.cos(t * 0.7) * 7, 2, Math.sin(t * 0.7) * 7);
  blueLight.position.set(Math.cos(t * 0.7 + Math.PI) * 7, -2, Math.sin(t * 0.7 + Math.PI) * 7);

  core.rotation.x = t * 0.08;
  core.rotation.y = t * 0.12;
  ring.rotation.z = t * 0.2;
  ring2.rotation.z = -t * 0.15;

  // snow drifts down (and gets pulled toward the camera while warping)
  if (!reduce) {
    for (const L of snowLayers) {
      const { pos, vel, count, zMin, zMax } = L;
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] -= vel[i] * dt * 0.9;
        pos[i * 3] += Math.sin(t * 0.8 + i) * 0.004 * vel[i];
        pos[i * 3 + 2] += warp * 30 * dt;
        if (pos[i * 3 + 1] < -11) pos[i * 3 + 1] = 11;
        if (pos[i * 3 + 2] > zMax + 2) pos[i * 3 + 2] = zMin;
      }
      L.geo.attributes.position.needsUpdate = true;
    }
  }
  wreathPivot.rotation.z = 0.45 + Math.sin(t * 1.1) * 0.035;   // slight wobble on the spike
  wreath.rotation.z = Math.sin(t * 0.6) * 0.15;               // ring slowly turns around the post

  // streaks fly toward the camera
  const sp = (reduce ? 0 : 1) * (6 + warp * 90);
  for (let i = 0; i < SCOUNT; i++) {
    const s = streaks[i];
    s.z += sp * s.v * dt;
    if (s.z > Z_NEAR) s.z = Z_FAR;
    const len = s.len * (1 + warp * 14);
    sPos[i * 6] = s.x; sPos[i * 6 + 1] = s.y; sPos[i * 6 + 2] = s.z;
    sPos[i * 6 + 3] = s.x; sPos[i * 6 + 4] = s.y; sPos[i * 6 + 5] = s.z - len;
  }
  sGeo.attributes.position.needsUpdate = true;

  camera.fov = 40 + warp * 18;
  camera.updateProjectionMatrix();
  // scroll: the camera dives toward the logo and through it
  camera.position.z = baseZ + (1 - ease) * 2.6;   // slow dolly-in on entrance (no scroll zoom)
  camera.position.x = mouse.x * 0.4;
  camera.position.y = -mouse.y * 0.25;
  camera.lookAt(0, 0.3 * (1 - hs), 0);

  composer.render();
  adapt(now, k >= 1);
}
tick();
