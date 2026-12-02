/* VE:LASH frame scheduler
   - Frame.onScroll(fn): one passive scroll/resize listener for the whole site; every subscriber runs
     once per animation frame (no duplicated listeners, no repeated layout reads in the same frame).
   - Frame.loop(step): an animation loop that only runs while it has work. `step` returns true to keep
     going; when it returns false the loop sleeps until the returned wake() is called again. */
// set an inline style property / class only when the value changes
const setStyle = (el, prop, val) => {
  const c = el._sv || (el._sv = {});
  if (c[prop] !== val) { c[prop] = val; if (prop[0] === '-') el.style.setProperty(prop, val); else el.style[prop] = val; }
};
const setClass = (el, name, on) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
const Frame = (() => {
  const subs = new Set();
  let queued = false;
  let ranAt = NaN;
  const run = () => { if (!queued) return; queued = false; ranAt = api.y; subs.forEach((fn) => fn()); };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  const api = {
    // scroll position captured in the scroll event (styles are clean there), so frame callbacks
    // can read it without forcing a style recalc
    y: scrollY,
    onScroll(fn) { subs.add(fn); fn(); },
    // smooth scroll moved the page in this frame: update every scroll effect now (not one frame later)
    flush() { api.y = scrollY; queued = true; run(); },
    loop(step) {
      let on = false;
      const tick = () => { if (step()) requestAnimationFrame(tick); else on = false; };
      return () => { if (!on) { on = true; requestAnimationFrame(tick); } };
    },
  };
  addEventListener('scroll', () => { api.y = scrollY; if (api.y !== ranAt) request(); }, { passive: true });
  addEventListener('resize', request);
  return api;
})();
