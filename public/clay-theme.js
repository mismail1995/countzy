/* Shared four-mood persistence and cycle control for non-React Countzy pages. */
(function () {
  var moods = [
    { id: 'cloud-frost', label: 'Cloud Frost' },
    { id: 'warm-peach-cream', label: 'Warm Peach Cream' },
    { id: 'matcha-mist', label: 'Matcha Mist' },
    { id: 'velvet-night-clay', label: 'Velvet Night Clay' }
  ];
  var root = document.documentElement;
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
    });
  }
  applyMood(readMood());
  document.querySelectorAll('.page-theme-toggle').forEach(function (button) {
    button.addEventListener('click', function () {
      var current = root.getAttribute('data-mood') || 'cloud-frost';
      var index = moods.findIndex(function (m) { return m.id === current; });
      applyMood(moods[(index + 1) % moods.length].id);
    });
  });
  window.addEventListener('storage', function (event) {
    if (event.key === 'countzy-mood' && event.newValue) applyMood(event.newValue);
  });
})();