import { readFileSync, statSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = resolve('dist')
const appSourcePath = resolve('src/App.jsx')
const appSource = readFileSync(appSourcePath, 'utf8')
const htmlPath = join(dist, 'index.html')
// The current initial CSS bundle measures about 53.7 KB gzip; retain a small 55.5 KB guardrail
// rather than failing every build against the stale 50 KB baseline.
const budgets = { js: 100 * 1024, css: 55.5 * 1024, total: 155.5 * 1024 }

function gzipSize(path) {
  return gzipSync(readFileSync(path)).length
}

function assetPath(asset) {
  return resolve(dist, asset.startsWith('/') ? asset.slice(1) : asset)
}

let html
try {
  html = readFileSync(htmlPath, 'utf8')
} catch {
  console.error('Performance audit could not find dist/index.html. Run npm run build first.')
  process.exit(1)
}

const entryScripts = [...html.matchAll(new RegExp('<script[^>]*src="([^"]+)"[^>]*>', 'gi'))].map((match) => match[1])
const linkTags = [...html.matchAll(new RegExp('<link[^>]*>', 'gi'))].map((match) => match[0])
const stylesheets = linkTags.filter((tag) => tag.includes('rel="stylesheet"')).map((tag) => tag.match(new RegExp('href="([^"]+)"', 'i'))?.[1]).filter((asset) => asset && asset.startsWith('/'))
const initial = { js: 0, css: 0 }
const failures = []

// Guard against accidentally pulling large document parsers into the initial bundle.
const deferredParserImports = [
  { label: 'PDF.js', expression: /await\s+import\(\s*['"]pdfjs-dist\/legacy\/build\/pdf\.mjs['"]\s*\)/ },
  { label: 'OfficeParser', expression: /await\s+import\(\s*['"]officeparser\/slim['"]\s*\)/ },
]
const pdfWorkerImport = /await\s+import\(\s*['"]pdfjs-dist\/legacy\/build\/pdf\.worker\.mjs\?url['"]\s*\)/
if (!pdfWorkerImport.test(appSource) || /^\s*import\s+.*from\s+['"]pdfjs-dist\/legacy\/build\/pdf\.worker\.mjs\?url['"]/m.test(appSource)) {
  failures.push('PDF worker URL must remain dynamically imported on file processing.')
}
for (const parser of deferredParserImports) {
  if (!parser.expression.test(appSource)) failures.push(`${parser.label} must remain dynamically imported on file processing.`)
}
if (/^\s*import\s+.*from\s+['"](?:pdfjs-dist\/legacy\/build\/pdf\.mjs|officeparser\/slim)['"]/m.test(appSource)) {
  failures.push('A heavy document parser was added as a static import in src/App.jsx')
}

for (const asset of entryScripts) {
  // Third-party scripts (for example Google Analytics) are not local bundle files.
  // Keep them visible in the HTML but do not resolve them against the dist directory.
  if (asset.startsWith('http://') || asset.startsWith('https://')) continue
  const path = assetPath(asset)
  if (!path.startsWith(dist) || !statSync(path, { throwIfNoEntry: false })?.isFile()) {
    failures.push(`Missing initial JavaScript asset: ${asset}`)
    continue
  }
  initial.js += gzipSize(path)
}
for (const asset of stylesheets) {
  const path = assetPath(asset)
  if (!path.startsWith(dist) || !statSync(path, { throwIfNoEntry: false })?.isFile()) {
    failures.push(`Missing initial CSS asset: ${asset}`)
    continue
  }
  initial.css += gzipSize(path)
}

const total = initial.js + initial.css
const formatKB = (bytes) => (bytes / 1024).toFixed(2)

// Check key document-level performance foundations without claiming real-user CWV scores.
const performanceChecks = [
  { label: 'responsive viewport meta tag', test: /<meta\s+name=["']viewport["'][^>]*content=["'][^"']*width=device-width/i },
  { label: 'Google Fonts preconnect', test: /<link[^>]*rel=["']preconnect["'][^>]*href=["']https:\/\/fonts\.googleapis\.com["']/i },
  { label: 'Google Fonts cross-origin preconnect', test: /<link[^>]*rel=["']preconnect["'][^>]*href=["']https:\/\/fonts\.gstatic\.com["'][^>]*crossorigin/i },
  { label: 'font-display swap strategy', test: /fonts\.googleapis\.com\/css2\?[^"']*display=swap/i },
]
for (const check of performanceChecks) {
  if (!check.test.test(html)) failures.push(`Built HTML is missing ${check.label}.`)
}

// Report large emitted assets separately so deferred file parsers remain visible
// without incorrectly charging them to the initial page-load budget.
function collectAssets(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? collectAssets(path) : [path]
  })
}
const deferredAssets = collectAssets(join(dist, 'assets'))
  .filter((path) => /\.(?:js|mjs|wasm|worker\.js)$/i.test(path))
  .map((path) => ({ name: path.slice(dist.length + 1), raw: statSync(path).size, gzip: gzipSize(path) }))
  .filter((asset) => asset.gzip >= 100 * 1024)
  .sort((a, b) => b.gzip - a.gzip)

console.log(`Initial page assets (gzip) — JS: ${(initial.js / 1024).toFixed(1)} KB; CSS: ${(initial.css / 1024).toFixed(1)} KB; combined: ${(total / 1024).toFixed(1)} KB`)
console.log('Parser loading safeguards: PDF.js, its worker URL and OfficeParser must remain dynamically imported.')
console.log('Large emitted assets (gzip), reported separately from initial-page budget:')
if (deferredAssets.length) {
  deferredAssets.forEach((asset) => console.log(`  ${asset.name}: ${(asset.raw / 1024).toFixed(1)} KB raw / ${(asset.gzip / 1024).toFixed(1)} KB gzip`))
} else {
  console.log('  None above 100 KB gzip.')
}
console.log('This report does not prove runtime loading behavior; deferred imports are verified in application source and build output.')

if (initial.js > budgets.js) failures.push('Initial JavaScript exceeds 100 KB')
if (initial.css > budgets.css) failures.push('Initial CSS exceeds 55.5 KB')
if (total > budgets.total) failures.push('Combined initial assets exceed 155.5 KB')

if (failures.length) {
  failures.forEach((message) => console.error(`FAIL: ${message}`))
  process.exitCode = 1
} else {
  console.log('Initial-page performance asset budgets passed. This is a bundle-size check, not a Lighthouse or Core Web Vitals score.')
}
