// Applies the reader's stored light/dark choice before the page paints (src/lib/theme.ts).
(function () {
  try {
    var t = localStorage.getItem('bb.v1.theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    /* storage blocked: follow the system setting */
  }
})();
