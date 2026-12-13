/* VE:LASH Trusted Types gate (CSP: require-trusted-types-for 'script'; trusted-types default).
   Every string written as HTML (innerHTML etc.) or used as a script URL passes through here. The site's own templates
   never contain scripts, inline event handlers or javascript: links, so anything like that is refused outright —
   a second line of defence behind esc() against injected markup. Browsers without Trusted Types simply skip this. */
if (window.trustedTypes && trustedTypes.createPolicy) {
  const BAD_HTML = /<\s*\/?\s*(script|iframe|frame|object|embed|base|meta|link)\b|\son[a-z]+\s*=|javascript:|vbscript:|data:text\/html/i;
  trustedTypes.createPolicy('default', {
    createHTML: (html) => { if (BAD_HTML.test(html)) throw new TypeError('VE:LASH: blocked unsafe HTML'); return html; },
    createScriptURL: (url) => { const u = new URL(url, location.href); if (u.origin !== location.origin) throw new TypeError('VE:LASH: blocked script URL'); return u.href; },
    createScript: () => { throw new TypeError('VE:LASH: blocked inline script'); },
  });
}

/* VE:LASH clickjacking guard.
   GitHub Pages cannot send X-Frame-Options / CSP frame-ancestors headers, so the page refuses to run
   inside another site's frame: it breaks out, or hides itself if breaking out is blocked. */
if (window.top !== window.self) {
  try { window.top.location.replace(window.self.location.href); }
  catch (e) { document.documentElement.classList.add('is-framed'); }
}

/* Browser storage that never throws. Some in-app browsers (Instagram / LINE …) and private / locked-down modes throw
   on any sessionStorage / localStorage access — one uncaught throw would stop every script after it. Use these instead. */
const safeStore = (area) => ({
  get(k) { try { return window[area].getItem(k); } catch (e) { return null; } },
  set(k, v) { try { window[area].setItem(k, v); } catch (e) { /* storage unavailable: carry on without it */ } },
  del(k) { try { window[area].removeItem(k); } catch (e) { /* storage unavailable */ } },
});
const SESSION = safeStore('sessionStorage');
const LOCAL = safeStore('localStorage');
