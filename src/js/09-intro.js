/* VE:LASH opening (index only, once per browser session)
   black screen → a hairline draws across → the logo opens out of the line → a quiet caption → the black curtain lifts onto the 3D logo.
   Tap / click anywhere (or Skip) to go straight in. */
(function () {
  const intro = document.getElementById('intro');
  if (!intro) return;
  const body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const finish = () => {
    if (body.classList.contains('intro-done')) return;
    body.classList.add('intro-done');
    dispatchEvent(new Event('velash:intro-done'));
  };

  if (sessionStorage.getItem('velash-intro') || reduce) {
    intro.remove();
    finish();
    return;
  }

  body.classList.add('intro-lock');
  const HOLD = 2600;                       // time the logo is on screen before the curtain lifts
  let loaded = document.readyState === 'complete';
  addEventListener('load', () => { loaded = true; });
  const t0 = performance.now();
  let leaving = false;

  requestAnimationFrame(() => requestAnimationFrame(() => intro.classList.add('go')));

  const wait = () => {
    if (leaving) return;
    const t = performance.now() - t0;
    if (t >= HOLD && (loaded || t > HOLD + 2500)) leave(); else setTimeout(wait, 100);
  };
  setTimeout(wait, HOLD);

  function leave() {
    if (leaving) return;
    leaving = true;
    intro.classList.add('go', 'leave');
    setTimeout(finish, 450);
    setTimeout(() => { intro.remove(); body.classList.remove('intro-lock'); }, 1600);
    try { sessionStorage.setItem('velash-intro', '1'); } catch (e) {}
  }

  intro.addEventListener('click', leave);
  document.getElementById('intro-skip').addEventListener('click', leave);
})();
