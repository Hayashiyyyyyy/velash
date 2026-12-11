/* VE:LASH faster page changes: fetch the next page the moment a finger touches a link (or the mouse rests on it ~80ms),
   so the HTML is already in the cache when the tap / click lands. Same-site pages only, each fetched once,
   skipped on data-saver / slow connections. */
(() => {
  const c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
  const done = new Set([location.pathname]);
  const want = (a) => {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return null;
    let u; try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !/\.html$|\/$/.test(u.pathname) || done.has(u.pathname)) return null;
    return u;
  };
  const prefetch = (a) => {
    const u = want(a); if (!u) return;
    done.add(u.pathname);
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.href = u.pathname + u.search; l.as = 'document';
    document.head.append(l);
  };
  let hover = 0;
  addEventListener('touchstart', (e) => prefetch(e.target.closest && e.target.closest('a')), { passive: true, capture: true });
  addEventListener('mousedown', (e) => prefetch(e.target.closest && e.target.closest('a')), { capture: true });
  addEventListener('mouseover', (e) => {
    const a = e.target.closest && e.target.closest('a'); clearTimeout(hover);
    if (a) hover = setTimeout(() => prefetch(a), 80);
  }, { passive: true });
})();
