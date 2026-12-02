/* VE:LASH frame scheduler
   - Frame.onScroll(fn): one passive scroll/resize listener for the whole site; every subscriber runs
     once per animation frame (no duplicated listeners, no repeated layout reads in the same frame).
   - Frame.loop(step): an animation loop that only runs while it has work. `step` returns true to keep
     going; when it returns false the loop sleeps until the returned wake() is called again. */
const Frame = (() => {
  const subs = new Set();
  let queued = false;
  const run = () => { queued = false; subs.forEach((fn) => fn()); };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  return {
    onScroll(fn) { subs.add(fn); fn(); },
    loop(step) {
      let on = false;
      const tick = () => { if (step()) requestAnimationFrame(tick); else on = false; };
      return () => { if (!on) { on = true; requestAnimationFrame(tick); } };
    },
  };
})();
