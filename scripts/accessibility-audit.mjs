import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const css = readFileSync('src/styles.css', 'utf8')
const checks = [
  ['Skip link targets the main counter', /className="skip"\s+href="#counter"/.test(app)],
  ['Main navigation has an accessible name', /<nav[^>]*aria-label="Main navigation"/.test(app)],
  ['Text editor has an associated label', /<label[^>]*htmlFor="text"/.test(app) && /<textarea[^>]*id="text"/.test(app)],
  ['Mobile menu exposes expanded state and controls', /aria-expanded=\{menuOpen\}/.test(app) && /aria-controls="site-nav"/.test(app)],
  ['Two-mode light/dark theme control exposes an accessible name and selected state', /className="theme-toggle theme-icon-button"/.test(app) && /aria-label=\{isDark \? 'Switch to light mode' : 'Switch to dark mode'\}/.test(app) && /aria-pressed=\{isDark\}/.test(app) && /setIsDark\(\(current\) => !current\)/.test(app)],
  ['Upload input has a visible label association', /htmlFor="countzy-upload"/.test(app) && /id="countzy-upload"/.test(app)],
  ['Processing status is announced', /className="upload-progress"[^>]*role="status"[^>]*aria-live="polite"/.test(app)],
  ['Keyboard focus indicators are defined', /:where\(a,button,input,select,textarea,summary,\[tabindex\]\):focus-visible/.test(css)],
  ['Skip link becomes visible on keyboard focus', /\.skip:focus,\.skip:focus-visible\s*\{[^}]*transform:translateY\(0\)/s.test(css)],
  ['Primary controls meet 44px minimum target height', /\.btn\s*\{[^}]*min-height:44px/s.test(css) && /\.quick-tools-grid button\s*\{[^}]*min-height:44px/s.test(css)],
  ['High-contrast mode has focus styling', /@media\s*\(forced-colors:active\)/.test(css)],
  ['Reduced-motion preferences are respected', /prefers-reduced-motion:reduce/.test(css)],
]
const failed = checks.filter(([, passed]) => !passed)
for (const [label, passed] of checks) console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`)
if (failed.length) process.exit(1)
console.log(`Accessibility foundation audit passed (${checks.length} checks). This static audit is not a substitute for manual WCAG testing or an independent screen-reader audit.`)

const feedback = readFileSync('src/components/FeedbackSection.jsx', 'utf8')
const feedbackCss = readFileSync('src/components/FeedbackSection.css', 'utf8')
const feedbackChecks = [
  ['Visitor feedback section has an accessible heading association', /aria-labelledby="countzy-feedback-title"/.test(feedback) && /id="countzy-feedback-title"/.test(feedback)],
  ['Review rating buttons expose accessible names and pressed state', /aria-label=\{\`\$\{value\} out of 5 stars\`\}/.test(feedback) && /aria-pressed=\{rating === value\}/.test(feedback)],
  ['Review message and name fields have associated labels', /htmlFor="countzy-review-message"/.test(feedback) && /id="countzy-review-message"/.test(feedback) && /htmlFor="countzy-review-name"/.test(feedback) && /id="countzy-review-name"/.test(feedback)],
  ['Review submission errors are announced to assistive technology', /role="alert"/.test(feedback)],
  ['Review submission confirmation is announced as a status', /role="status"[^>]*aria-live="polite"/.test(feedback)],
  ['Review controls have visible keyboard focus styles', /\.countzy-feedback-stars button:focus-visible/.test(feedbackCss) && /\.countzy-feedback-submit:focus-visible/.test(feedbackCss)],
]
for (const [label, passed] of feedbackChecks) console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`)
const feedbackFailed = feedbackChecks.filter(([, passed]) => !passed)
if (feedbackFailed.length) process.exit(1)

const admin = readFileSync('src/admin.jsx', 'utf8')
const adminCss = readFileSync('src/admin.css', 'utf8')
const adminChecks = [
  ['Admin theme toggle exposes an accessible name and pressed state', /className="admin-theme-toggle"/.test(admin) && /aria-label=\{isDark \? "Switch to light mode" : "Switch to dark mode"\}/.test(admin) && /aria-pressed=\{isDark\}/.test(admin)],
  ['Admin theme toggle has a visible keyboard focus indicator', /\.admin-theme-toggle:focus-visible/.test(adminCss)],
  ['Admin dark theme has explicit page and control styling', /html\[data-theme="dark"\] body/.test(adminCss) && /html\[data-theme="dark"\] \.admin-theme-toggle/.test(adminCss)],
]
for (const [label, passed] of adminChecks) console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`)
if (adminChecks.some(([, passed]) => !passed)) process.exit(1)

const pageTheme = readFileSync('public/clay-theme.js', 'utf8')
const staticPages = [
  'about.html',
  'contact.html',
  'privacy-policy.html',
  'terms-of-use.html',
  'disclaimer.html',
  'blog/index.html',
  'blog/how-to-count-words-in-an-essay.html',
  'blog/word-count-vs-character-count.html',
  'blog/how-to-write-clear-sentences.html',
  '404.html',
]
const pageChecks = [
  ['Shared static-page controller reads and persists the two-mode theme', /localStorage\.getItem\('countzy-theme'\)/.test(pageTheme) && /localStorage\.setItem\('countzy-theme'/.test(pageTheme)],
  ['Shared static-page controller updates accessible toggle state', /setAttribute\('aria-label'/.test(pageTheme) && /setAttribute\('aria-pressed'/.test(pageTheme)],
  ['Shared static-page controller synchronizes theme changes across tabs', /addEventListener\('storage'/.test(pageTheme) && /event\.key === 'countzy-theme'/.test(pageTheme)],
]
for (const page of staticPages) {
  const html = readFileSync(page, 'utf8')
  pageChecks.push([`${page} includes exactly one accessible theme toggle`, (html.match(/class="page-theme-toggle"/g) || []).length === 1 && /aria-label=/.test(html)])
  pageChecks.push([`${page} loads the shared theme controller`, /src="\/clay-theme\.js(?:\?[^"]*)?"/.test(html)])
}
for (const [label, passed] of pageChecks) console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`)
if (pageChecks.some(([, passed]) => !passed)) process.exit(1)
console.log(`Theme accessibility/source audit passed (${adminChecks.length + pageChecks.length} additional checks). These checks inspect source markup and do not replace browser or assistive-technology testing.`)
