import { readFileSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = resolve('dist')
const htmlPath = join(dist, 'index.html')
const budgets = { js: 100 * 1024, css: 50 * 1024, total: 150 * 1024 }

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

for (const asset of entryScripts) {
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
console.log(`Initial page assets (gzip) — JS: ${(initial.js / 1024).toFixed(1)} KB; CSS: ${(initial.css / 1024).toFixed(1)} KB; combined: ${(total / 1024).toFixed(1)} KB`)
console.log('Deferred file-processing assets are loaded only when the user selects a supported file; they are excluded from the initial-page budget.')

if (initial.js > budgets.js) failures.push('Initial JavaScript exceeds 100 KB')
if (initial.css > budgets.css) failures.push('Initial CSS exceeds 50 KB')
if (total > budgets.total) failures.push('Combined initial assets exceed 150 KB')

if (failures.length) {
  failures.forEach((message) => console.error(`FAIL: ${message}`))
  process.exitCode = 1
} else {
  console.log('Initial-page performance asset budgets passed. This is a bundle-size check, not a Lighthouse or Core Web Vitals score.')
}
