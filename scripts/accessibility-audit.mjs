import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const css = readFileSync('src/styles.css', 'utf8')
const checks = [
  ['Skip link targets the main counter', /className="skip"\s+href="#counter"/.test(app)],
  ['Main navigation has an accessible name', /<nav[^>]*aria-label="Main navigation"/.test(app)],
  ['Text editor has an associated label', /<label[^>]*htmlFor="text"/.test(app) && /<textarea[^>]*id="text"/.test(app)],
  ['Mobile menu exposes expanded state and controls', /aria-expanded=\{menuOpen\}/.test(app) && /aria-controls="site-nav"/.test(app)],
  ['Four-mood theme control exposes an accessible name and selected state', /className="theme-toggle"/.test(app) && /aria-label=\{`Current mood:/.test(app) && /aria-pressed=\{mood === 'velvet-night-clay'\}/.test(app) && /const MOODS =/.test(app)],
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
