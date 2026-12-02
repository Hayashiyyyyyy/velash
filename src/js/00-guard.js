/* VE:LASH clickjacking guard.
   GitHub Pages cannot send X-Frame-Options / CSP frame-ancestors headers, so the page refuses to run
   inside another site's frame: it breaks out, or hides itself if breaking out is blocked. */
if (window.top !== window.self) {
  try { window.top.location.replace(window.self.location.href); }
  catch (e) { document.documentElement.classList.add('is-framed'); }
}
