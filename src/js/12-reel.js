/* VE:LASH lookbook reel (top page): pinned section, shoot photos change with scroll like a film.
   Each frame crossfades in while slowly zooming out (Ken Burns); caption + counter follow. */
(() => {
  const reel = document.getElementById('reel');
  if (!reel) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frames = [...reel.querySelectorAll('.reel-frame')];
  const imgs = frames.map((f) => f.querySelector('img'));
  const num = document.getElementById('reel-num');
  const text = document.getElementById('reel-text');
  const bar = document.getElementById('reel-bar');
  const n = frames.length;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let shown = -1;

  // warm the next images once the reel is close, so frames never pop in blank
  new IntersectionObserver(([e], o) => {
    if (e.isIntersecting) { imgs.forEach((i) => { i.loading = 'eager'; }); o.disconnect(); }
  }, { rootMargin: '30% 0px' }).observe(reel);   // start fetching just before the reel arrives, not on page load

  const last = [];
  const put = (el, prop, v, k) => { if (last[k] !== v) { last[k] = v; el.style[prop] = v; } };
  function update() {
    const r = reel.getBoundingClientRect();
    if (shown >= 0 && (r.bottom < -innerHeight || r.top > innerHeight * 1.5)) return;   // far away: nothing visible changes
    const p = clamp(-r.top / Math.max(1, reel.offsetHeight - innerHeight));
    const pos = p * (n - 1);                       // 0 .. n-1, fractional
    frames.forEach((f, k) => {
      const d = pos - k;                           // <0 upcoming, 0 current, >0 past
      // hold each photo, then a short crossfade into the next
      const o = reduce ? (Math.round(pos) === k ? 1 : 0) : clamp(1 - Math.max(0, Math.abs(d) - 0.25) / 0.5);
      put(f, 'opacity', o.toFixed(3), 'o' + k);
      put(f, 'zIndex', String(10 - Math.abs(Math.round(d))), 'z' + k);
      if (!reduce) put(imgs[k], 'transform', `scale(${(1.14 - clamp(d + 0.75, 0, 1.5) * 0.08).toFixed(4)})`, 't' + k);
    });
    const cur = Math.round(pos);
    if (cur !== shown) {
      shown = cur;
      if (num) num.textContent = String(cur + 1).padStart(2, '0');
      if (text) {
        text.classList.remove('in'); void text.offsetWidth;
        text.textContent = frames[cur].dataset.cap || '';
        text.classList.add('in');
      }
    }
    if (bar) put(bar, 'transform', `scaleX(${p.toFixed(4)})`, 'bar');
  }
  Frame.onScroll(update);
})();
