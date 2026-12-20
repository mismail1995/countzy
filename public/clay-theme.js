/* Shared light/dark theme toggle for Countzy static pages. */
(function () {
  var root = document.documentElement;
  var buttons = document.querySelectorAll('.page-theme-toggle');
  function readTheme() {
    try { var saved = localStorage.getItem('countzy-theme'); if (saved === 'dark' || saved === 'light') return saved; } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applyTheme(theme) {
    var isDark = theme === 'dark';
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    root.style.colorScheme = isDark ? 'dark' : 'light';
    try { localStorage.setItem('countzy-theme', isDark ? 'dark' : 'light'); localStorage.removeItem('countzy-mood'); } catch (e) {}
    buttons.forEach(function (button) {
      button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      button.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      button.setAttribute('aria-pressed', String(isDark));
      button.innerHTML = isDark
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z"/></svg>';
    });
  }
  applyTheme(readTheme());
  buttons.forEach(function (button) {
    button.addEventListener('click', function () { applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'countzy-theme' && (event.newValue === 'dark' || event.newValue === 'light')) applyTheme(event.newValue);
  });
})();
