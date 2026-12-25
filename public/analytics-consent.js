(function () {
  'use strict';
  var key = 'countzy-analytics-consent-v1';
  var id = 'G-R5SPTQKP4B';
  var choice = null;
  var started = false;
  var fallbackKey = 'countzy_analytics_consent';
  function readFallback() {
    try {
      var match = document.cookie.match(/(?:^|;\\s*)countzy_analytics_consent=(accepted|rejected)(?:;|$)/);
      return match ? match[1] : null;
    } catch (e) { return null; }
  }
  function writeFallback(value) {
    try { document.cookie = fallbackKey + '=' + (value || '') + '; Max-Age=' + (value ? '31536000' : '0') + '; Path=/; SameSite=Lax' + (window.location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
  }
  try { choice = localStorage.getItem(key); } catch (e) {}
  choice = readFallback() || choice;
  if (choice !== 'accepted' && choice !== 'rejected') choice = null;

  function loadAnalytics() {
    if (started) return;
    started = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
    var script = document.createElement('script');
    script.id = 'cz-analytics-script';
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }
  function clearAnalyticsCookies() {
    var host = window.location.hostname;
    var domains = [null, host];
    if (host === 'getcountzy.com' || host.endsWith('.getcountzy.com')) domains.push('getcountzy.com');
    document.cookie.split(';').forEach(function (part) {
      var name = part.trim().split('=')[0];
      if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) return;
      domains.forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax' + (domain ? '; Domain=' + domain : '');
      });
    });
  }
  window['ga-disable-' + id] = choice !== 'accepted';
  if (choice === 'accepted') loadAnalytics();

  function init() {
    var panel = document.createElement('section');
    panel.className = 'cz-consent';
    panel.setAttribute('aria-label', 'Analytics privacy choices');
    panel.hidden = true;
    panel.innerHTML = '<p>Allow optional Google Analytics cookies to help improve Countzy? The counter works without analytics.</p><a href="/privacy-policy/">Privacy policy</a><div class="cz-consent-actions"><button type="button" data-choice="rejected">Reject analytics</button><button type="button" data-choice="accepted">Accept analytics</button></div>';
    var settings = document.createElement('button');
    settings.type = 'button';
    settings.className = 'cz-consent-settings';
    settings.textContent = 'Privacy settings';
    settings.hidden = true;
    document.body.appendChild(panel);
    document.body.appendChild(settings);
    function show(moveFocus) { panel.hidden = false; settings.hidden = true; if (moveFocus) panel.querySelector('[data-choice="rejected"]').focus(); }
    function hide() { panel.hidden = true; settings.hidden = false; }
    if (choice === null) show(); else hide();
    settings.addEventListener('click', function () { show(true); });
    panel.addEventListener('click', function (event) {
      var value = event.target.getAttribute('data-choice');
      if (!value) return;
      var previous = choice;
      choice = value;
      var stored = false;
      try { localStorage.setItem(key, value); stored = localStorage.getItem(key) === value; } catch (e) {}
      writeFallback(stored ? null : value);
      window['ga-disable-' + id] = value !== 'accepted';
      hide();
      if (value === 'accepted') loadAnalytics();
      settings.focus();
      if (value === 'rejected') clearAnalyticsCookies();
      if (value === 'rejected' && previous === 'accepted') {
        var script = document.getElementById && document.getElementById('cz-analytics-script');
        if (script) script.remove();
        if (stored || readFallback() === 'rejected') window.location.reload();
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}());
