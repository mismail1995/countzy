(function () {
  "use strict";

  var CONSENT_KEY = "countzy-consent-v1";
  var GA_ID = "G-R5SPTQKP4B";
  var current = null;

  function readConsent() {
    try {
      var saved = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null");
      return saved && saved.version === 1 && typeof saved.analytics === "boolean" ? saved : null;
    } catch (error) {
      return null;
    }
  }

  function saveConsent(analytics) {
    current = { version: 1, analytics: analytics, updatedAt: new Date().toISOString() };
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify(current)); } catch (error) {}
    if (analytics) enableAnalytics();
    else updateAnalyticsConsent(false);
    closeBanner();
    showSettingsButton();
  }

  function updateAnalyticsConsent(allowed) {
    if (typeof window.gtag !== "function") return;
    window.gtag("consent", "update", {
      analytics_storage: allowed ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
  }

  function enableAnalytics() {
    if (window.__countzyAnalyticsLoaded) {
      updateAnalyticsConsent(true);
      return;
    }
    window.__countzyAnalyticsLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    window.gtag("js", new Date());
    window.gtag("config", GA_ID);
    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    tag.onerror = function () { window.__countzyAnalyticsLoaded = false; };
    document.head.appendChild(tag);
  }

  var style = document.createElement("style");
  style.textContent = [
    "#cz-cookie-banner,#cz-cookie-settings{position:fixed;z-index:2147483000;left:16px;bottom:16px;width:min(430px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#183052;border:1px solid #d9e4f2;border-radius:16px;box-shadow:0 16px 48px rgba(15,40,75,.22);font:14px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;padding:18px}",
    "#cz-cookie-banner[hidden],#cz-cookie-settings[hidden],#cz-cookie-settings .cz-settings-body[hidden]{display:none}",
    "#cz-cookie-banner h2,#cz-cookie-settings h2{font-size:17px;line-height:1.3;margin:0 0 7px;color:#123765}",
    "#cz-cookie-banner p,#cz-cookie-settings p{margin:0 0 13px;color:#526984}",
    "#cz-cookie-banner a,#cz-cookie-settings a{color:#145fc8;text-decoration:underline}",
    ".cz-cookie-actions{display:flex;flex-wrap:wrap;gap:8px}",
    ".cz-cookie-actions button{border:1px solid #145fc8;border-radius:9px;padding:9px 12px;font:700 13px system-ui;cursor:pointer;background:#fff;color:#145fc8}",
    ".cz-cookie-actions .cz-primary{background:#145fc8;color:#fff}",
    "#cz-cookie-settings label{display:flex;align-items:center;gap:9px;margin:12px 0;color:#183052}",
    "#cz-cookie-settings input{width:18px;height:18px;accent-color:#145fc8}",
    "#cz-cookie-settings .cz-essential{opacity:.7}",
    "#cz-cookie-settings .cz-settings-body{border-top:1px solid #e5edf6;margin-top:12px;padding-top:8px}",
    "#cz-cookie-manage{position:fixed;z-index:2147482999;left:12px;bottom:12px;border:1px solid #c8d9ef;border-radius:999px;background:#fff;color:#145fc8;padding:8px 12px;font:700 12px system-ui;box-shadow:0 4px 16px rgba(15,40,75,.14);cursor:pointer}",
    "#cz-cookie-banner:not([hidden])~#cz-cookie-manage{display:none}",
    "@media(max-width:480px){#cz-cookie-banner,#cz-cookie-settings{left:10px;bottom:10px;width:calc(100vw - 20px);padding:15px}.cz-cookie-actions button{flex:1 1 auto}}"
  ].join("");
  document.head.appendChild(style);

  function makeButton(label, className, action) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (className) button.className = className;
    button.addEventListener("click", action);
    return button;
  }

  var banner = document.createElement("section");
  banner.id = "cz-cookie-banner";
  banner.setAttribute("aria-label", "Cookie preferences");
  banner.hidden = true;
  var title = document.createElement("h2");
  title.textContent = "Your privacy choices";
  var message = document.createElement("p");
  message.append("Countzy uses essential browser storage for site preferences. With your permission, Google Analytics helps us understand website visits. Analytics is off unless you allow it. Read our ");
  var policy = document.createElement("a");
  policy.href = "/privacy-policy/";
  policy.textContent = "Privacy Policy";
  message.appendChild(policy);
  message.append(".");
  var actions = document.createElement("div");
  actions.className = "cz-cookie-actions";
  actions.append(
    makeButton("Accept analytics", "cz-primary", function () { saveConsent(true); }),
    makeButton("Reject analytics", "", function () { saveConsent(false); }),
    makeButton("Settings", "", function () { openSettings(); })
  );
  banner.append(title, message, actions);

  var settings = document.createElement("section");
  settings.id = "cz-cookie-settings";
  settings.hidden = true;
  settings.setAttribute("role", "dialog");
  settings.setAttribute("aria-modal", "true");
  settings.setAttribute("aria-labelledby", "cz-cookie-settings-title");
  var settingsTitle = document.createElement("h2");
  settingsTitle.id = "cz-cookie-settings-title";
  settingsTitle.textContent = "Cookie and privacy settings";
  var settingsIntro = document.createElement("p");
  settingsIntro.textContent = "Choose whether Countzy may use Google Analytics. Essential browser storage for site preferences is always active.";
  var body = document.createElement("div");
  body.className = "cz-settings-body";
  var essential = document.createElement("label");
  essential.className = "cz-essential";
  var essentialInput = document.createElement("input");
  essentialInput.type = "checkbox";
  essentialInput.checked = true;
  essentialInput.disabled = true;
  essential.append(essentialInput, document.createTextNode(" Essential site preferences (always active)"));
  var analyticsLabel = document.createElement("label");
  var analyticsInput = document.createElement("input");
  analyticsInput.type = "checkbox";
  analyticsLabel.append(analyticsInput, document.createTextNode(" Allow Google Analytics"));
  var settingsActions = document.createElement("div");
  settingsActions.className = "cz-cookie-actions";
  settingsActions.append(
    makeButton("Save choices", "cz-primary", function () { saveConsent(analyticsInput.checked); }),
    makeButton("Cancel", "", function () { settings.hidden = true; if (!current) banner.hidden = false; })
  );
  body.append(essential, analyticsLabel, settingsActions);
  settings.append(settingsTitle, settingsIntro, body);

  var manage = makeButton("Cookie settings", "", function () { openSettings(); });
  manage.id = "cz-cookie-manage";
  manage.hidden = true;

  function closeBanner() { banner.hidden = true; settings.hidden = true; }
  function showSettingsButton() { manage.hidden = false; }
  function openSettings() {
    analyticsInput.checked = !!(current && current.analytics);
    banner.hidden = true;
    settings.hidden = false;
    analyticsInput.focus();
  }

  var initialized = false;
  function initialize() {
    if (initialized || !document.body) return;
    initialized = true;
    document.body.append(banner, settings, manage);
    current = readConsent();
    if (current && current.analytics) enableAnalytics();
    if (current) showSettingsButton();
    else banner.hidden = false;
  }

  document.addEventListener("DOMContentLoaded", initialize);
  if (document.readyState !== "loading") initialize();
})();\n