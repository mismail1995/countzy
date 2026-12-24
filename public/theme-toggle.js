(function () {
  'use strict';

  var validMoods = ['cloud-frost', 'velvet-night-clay'];
  var root = document.documentElement;

  function savedMood() {
    try {
      var mood = localStorage.getItem('countzy-mood');
      if (validMoods.indexOf(mood) !== -1) return mood;
      var theme = localStorage.getItem('countzy-theme');
      if (theme === 'dark') return 'velvet-night-clay';
      if (theme === 'light') return 'cloud-frost';
    } catch (error) {}
    return 'cloud-frost';
  }

  function applyMood(mood, persist) {
    var safeMood = validMoods.indexOf(mood) !== -1 ? mood : 'cloud-frost';
    var dark = safeMood === 'velvet-night-clay';
    root.setAttribute('data-mood', safeMood);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (persist) {
      try {
        localStorage.setItem('countzy-mood', safeMood);
        localStorage.setItem('countzy-theme', dark ? 'dark' : 'light');
      } catch (error) {}
    }
    document.querySelectorAll('.theme-toggle.theme-name-button').forEach(function (button) {
      button.setAttribute('data-mode', dark ? 'dark' : 'light');
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      var thumb = button.querySelector('.theme-slider-thumb');
      if (thumb) {
        thumb.setAttribute('data-mode', dark ? 'dark' : 'light');
        thumb.innerHTML = dark
          ? '<svg class="theme-active-icon theme-active-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z"/></svg>'
          : '<svg class="theme-active-icon theme-active-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
      }
    });
  }

  function createButton() {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle theme-name-button';
    button.innerHTML = '<span class="theme-slider-track" aria-hidden="true"><span class="theme-slider-thumb" data-mode="light"><svg class="theme-active-icon theme-active-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3 1.42-1.42"/></svg></span></span>';
    button.addEventListener('click', function () {
      applyMood(root.getAttribute('data-mood') === 'velvet-night-clay' ? 'cloud-frost' : 'velvet-night-clay', true);
    });
    return button;
  }

  function mount() {
    var existing = document.querySelector('.page-theme-toggle, .theme-toggle.theme-name-button');
    var target = document.querySelector('.page-nav-right') ||
      document.querySelector('.site-header .nav') ||
      document.querySelector('.site-header nav') ||
      document.querySelector('header nav') ||
      document.querySelector('header');
    if (!target) return;
    var button = createButton();
    if (existing) existing.replaceWith(button);
    else target.insertBefore(button, target.querySelector('.menu-btn'));
    applyMood(savedMood(), false);
  }

  applyMood(savedMood(), false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();

  window.addEventListener('storage', function (event) {
    if (event.key === 'countzy-mood' && validMoods.indexOf(event.newValue) !== -1) applyMood(event.newValue, false);
    else if (event.key === 'countzy-theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
      applyMood(event.newValue === 'dark' ? 'velvet-night-clay' : 'cloud-frost', false);
    }
  });
})();
