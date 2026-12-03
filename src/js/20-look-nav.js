/* VE:LASH collection: jump bar to each look (phones + desktop); highlights the look being viewed */
(() => {
  const nav = document.querySelector('.look-nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a')];
  const targets = links.map((a) => document.querySelector(a.getAttribute('href')));
  // jump: scroll to the look, then correct once after landing (photos loading on the way can shift the page)
  const OFFSET = 130;
  const yOf = (t) => t.getBoundingClientRect().top + scrollY - OFFSET;
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    const t = targets[i]; if (!t) return;
    e.preventDefault();
    scrollTo({ top: yOf(t), behavior: 'smooth' });
    const fix = () => { if (Math.abs(t.getBoundingClientRect().top - OFFSET) > 4) scrollTo({ top: yOf(t), behavior: 'smooth' }); };
    if ('onscrollend' in window) addEventListener('scrollend', fix, { once: true }); else setTimeout(fix, 900);
  }));
  let cur = -1;
  Frame.onScroll(() => {
    let k = -1;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * 0.6) k = i; });
    if (k === cur) return;
    cur = k;
    links.forEach((a, i) => setClass(a, 'on', i === k));
    if (k >= 0 && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: links[k].offsetLeft - 12, behavior: 'smooth' });
  });
})();
