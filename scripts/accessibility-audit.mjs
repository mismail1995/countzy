import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const css = readFileSync('src/styles.css', 'utf8')
const checks = [
  ['Skip link targets the main counter', /className="skip"\s+href="#counter"/.test(app)],
  ['Main navigation has an accessible name', /<nav[^>]*aria-label="Main navigation"/.test(app)],
  ['Text editor has an associated label', /<label[^>]*htmlFor="text"/.test(app) && /<textarea[^>]*id="text"/.test(app)],
  ['Mobile menu exposes expanded state and controls', /aria-expanded=\{menuOpen\}/.test(app) && /aria-controls="site-nav"/.test(app)],
  ['Two-mode light/dark theme control exposes an accessible name and selected state', /import ThemeToggle from '\.\/components\/ThemeToggle\.jsx'/.test(app) && /<ThemeToggle dark=\{mood === 'velvet-night-clay'\} onToggle=/.test(app) && /aria-label=\{dark \? 'Switch to light theme' : 'Switch to dark theme'\}/.test(readFileSync('src/components/ThemeToggle.jsx', 'utf8')) && /aria-pressed=\{dark\}/.test(readFileSync('src/components/ThemeToggle.jsx', 'utf8'))],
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


const metaDescription = readFileSync('src/MetaDescriptionChecker.jsx', 'utf8')
const metaDescriptionCss = readFileSync('src/meta-description-checker.css', 'utf8')
const metaDescriptionChecks = [
  ['Meta description editor has an associated visible label', /htmlFor="meta-description-input"/.test(metaDescription) && /id="meta-description-input"/.test(metaDescription)],
  ['Meta description textarea supports automatic text direction', /dir="auto"/.test(metaDescription)],
  ['Copy and Clear controls declare button type', [...metaDescription.matchAll(/<button\b[^>]*>/g)].length >= 2 && [...metaDescription.matchAll(/<button\b[^>]*>/g)].every(([tag]) => /type="button"/.test(tag))],
  ['Live count and copy feedback are announced', /aria-live="polite"/.test(metaDescription) && /role="status"/.test(metaDescription)],
  ['Theme control has an accessible name and pressed state', /import ThemeToggle from '\.\/components\/ThemeToggle\.jsx'/.test(metaDescription) && /<ThemeToggle dark=\{dark\} onToggle=\{toggleTheme\}/.test(metaDescription) && /aria-label=\{dark \? 'Switch to light theme' : 'Switch to dark theme'\}/.test(readFileSync('src/components/ThemeToggle.jsx', 'utf8')) && /aria-pressed=\{dark\}/.test(readFileSync('src/components/ThemeToggle.jsx', 'utf8'))],
  ['Navigation has an accessible name', /<nav aria-label="Main navigation">/.test(metaDescription)],
  ['Editor focus treatment is defined', metaDescriptionCss.includes('.mdc-card textarea:focus')],
]
for (const [label, passed] of metaDescriptionChecks) console.log((passed ? 'PASS: ' : 'FAIL: ') + label)
if (metaDescriptionChecks.some(([, passed]) => !passed)) process.exit(1)
