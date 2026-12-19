/* Shared four-mood persistence and cycle control for non-React Countzy pages. */
(function () {
  var moods = [
    { id: 'cloud-frost', label: 'Cloud Frost' },
    { id: 'warm-peach-cream', label: 'Warm Peach Cream' },
    { id: 'matcha-mist', label: 'Matcha Mist' },
    { id: 'velvet-night-clay', label: 'Velvet Night Clay' },
    { id: 'flower-pastel', label: 'Flower Pastel' },
    { id: 'clean-white', label: 'Clean White' }
  ];
  var root = document.documentElement;
  // Keep exactly one visible theme control if a page/template injects duplicates.
  function removeDuplicateThemeControls() {
    var buttons = document.querySelectorAll('.page-theme-toggle');
    for (var i = 1; i < buttons.length; i += 1) {
      buttons[i].remove();
    }
  }
  removeDuplicateThemeControls();

  function readMood() {
    try {
      var saved = localStorage.getItem('countzy-mood');
      if (moods.some(function (m) { return m.id === saved; })) return saved;
    } catch (e) {}
    return 'cloud-frost';
  }
  function applyMood(id) {
    var mood = moods.find(function (m) { return m.id === id; }) || moods[0];
    root.setAttribute('data-mood', mood.id);
    root.setAttribute('data-theme', mood.id === 'velvet-night-clay' ? 'dark' : 'light');
    try { localStorage.setItem('countzy-mood', mood.id); } catch (e) {}
    document.querySelectorAll('.page-theme-toggle').forEach(function (button) {
      var label = button.nextElementSibling;
      if (!label || !label.classList.contains('mood-label')) {
        label = document.createElement('span');
        label.className = 'mood-label';
        label.setAttribute('aria-live', 'polite');
        button.insertAdjacentElement('afterend', label);
      }
      label.textContent = mood.label;
      var index = moods.findIndex(function (m) { return m.id === mood.id; });
      var next = moods[(index + 1) % moods.length];
      button.setAttribute('aria-label', 'Current mood: ' + mood.label + '. Switch to ' + next.label);
      button.setAttribute('title', 'Current mood: ' + mood.label + ' · Next: ' + next.label);
      button.setAttribute('aria-pressed', String(mood.id === 'velvet-night-clay'));
      button.innerHTML = mood.id === 'velvet-night-clay' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.2A8.7 8.7 0 0 1 8.8 3.5 8.9 8.9 0 1 0 20.5 15.2Z"/></svg>';
    });
  }
  applyMood(readMood());
  document.querySelectorAll('.page-theme-toggle').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.stopImmediatePropagation();
      var current = root.getAttribute('data-mood') || 'cloud-frost';
      var index = moods.findIndex(function (m) { return m.id === current; });
      applyMood(moods[(index + 1) % moods.length].id);
    }, true);
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'countzy-mood' && event.newValue) applyMood(event.newValue);
  });
})();