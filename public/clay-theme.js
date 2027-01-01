/* Shared two-mode theme toggle for static Countzy pages. */
(function () {
  'use strict';

  var LIGHT = 'cloud-frost';
  var DARK = 'velvet-night-clay';
  var root = document.documentElement;

  function savedTheme() {
    try {
      var savedMood = localStorage.getItem('countzy-mood');
      if (savedMood === DARK) return DARK;
      var savedTheme = localStorage.getItem('countzy-theme');
      if (savedTheme === 'dark') return DARK;
      if (savedTheme === 'light') return LIGHT;
    } catch (error) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? DARK : LIGHT;
  }

  function updateButton(button, dark) {
    button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    button.setAttribute('title', dark ? 'Switch to light theme' : 'Switch to dark theme');
    button.setAttribute('aria-pressed', String(dark));
    button.innerHTML = dark
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
  }

  function applyTheme(theme, persist) {
    var dark = theme === DARK;
    var safeTheme = dark ? DARK : LIGHT;
    root.setAttribute('data-mood', safeTheme);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.querySelectorAll('.page-theme-toggle').forEach(function (button) {
      updateButton(button, dark);
    });
    if (persist) {
      try {
        localStorage.setItem('countzy-mood', safeTheme);
        localStorage.setItem('countzy-theme', dark ? 'dark' : 'light');
      } catch (error) {}
    }
  }

  function mount() {
    var existing = document.querySelectorAll('.page-theme-toggle');
    for (var i = 1; i < existing.length; i += 1) existing[i].remove();

    var button = document.querySelector('.page-theme-toggle');
    var target = document.querySelector('.page-nav-right') ||
      document.querySelector('.site-header .nav') ||
      document.querySelector('.site-header nav') ||
      document.querySelector('header nav') ||
      document.querySelector('header');
    if (!target) return;

    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-theme-toggle';
      button.addEventListener('click', function () {
        applyTheme(root.getAttribute('data-theme') === 'dark' ? LIGHT : DARK, true);
      });
      target.insertBefore(button, target.querySelector('.menu-btn'));
    }
    applyTheme(savedTheme(), false);
  }

  applyTheme(savedTheme(), false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();

  window.addEventListener('storage', function (event) {
    if (event.key === 'countzy-mood') applyTheme(event.newValue === DARK ? DARK : LIGHT, false);
    else if (event.key === 'countzy-theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
      applyTheme(event.newValue === 'dark' ? DARK : LIGHT, false);
    }
  });
})();