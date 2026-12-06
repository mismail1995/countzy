import { existsSync, readdirSync, statSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const required = [
  'dist/index.html',
  'dist/essay-word-counter.html',
  'dist/sentence-counter.html',
  'dist/character-counter.html',
  'dist/read-time-calculator.html',
  'dist/urdu-pdf-ocr.html',
  'dist/privacy-policy.html',
  'dist/terms-of-use.html',
  'dist/contact.html',
  'dist/about.html',
  'dist/sitemap.xml',
  'dist/robots.txt',
  'dist/favicon.svg',
  'dist/og-image.svg',
  'worker.js',
  'wrangler.jsonc',
]
const worker = existsSync(resolve('worker.js')) ? readFileSync(resolve('worker.js'), 'utf8') : ''
const failures = []
const requiredHeaders = [
  ['X-Content-Type-Options', /headers\\.set\\(["']X-Content-Type-Options["'],\\s*["']nosniff["']\\)/],
  ['X-Frame-Options', /headers\\.set\\(["']X-Frame-Options["'],\\s*["']DENY["']\\)/],
  ['Referrer-Policy', /headers\\.set\\(["']Referrer-Policy["']/],
  ['Permissions-Policy', /headers\\.set\\(["']Permissions-Policy["']/],
  ['Strict-Transport-Security', /headers\\.set\\(["']Strict-Transport-Security["']/],
]
const missingHeaders = requiredHeaders.filter(([, pattern]) => !pattern.test(worker)).map(([name]) => name)
if (missingHeaders.length) {
  console.error('Deployment audit failed. Missing Worker security headers:')
  missingHeaders.forEach((name) => console.error('- ' + name))
  failures.push('Required static security headers are incomplete.')
}

const cacheChecks = [
  ['immutable one-year cache for fingerprinted assets', /headers\\.set\\(["']Cache-Control["'],\\s*["']public,\\s*max-age=31536000,\\s*immutable["']\\)/],
  ['HTML revalidation cache policy', /headers\\.set\\(["']Cache-Control["'],\\s*["']no-cache,\\s*max-age=0,\\s*must-revalidate["']\\)/],
]
for (const [label, pattern] of cacheChecks) {
  if (!pattern.test(worker)) failures.push('Worker is missing cache policy: ' + label)
}
const noStoreCount = [...worker.matchAll(/["']Cache-Control["']\\s*:\\s*["']no-store["']/g)].length
if (noStoreCount < 2) failures.push('Both API endpoints must explicitly use Cache-Control: no-store.')

const missing = required.filter((file) => !existsSync(resolve(file)))
if (missing.length) {
  console.error('Deployment audit failed. Missing required files:')
  missing.forEach((file) => console.error(`- ${file}`))
  failures.push('Required deployment files are missing.')
}
const assets = resolve('dist/assets')
if (!existsSync(assets) || !statSync(assets).isDirectory()) {
  failures.push('dist/assets directory is missing.')
} else {
  const assetFiles = readdirSync(assets)
  const fingerprintedAssets = assetFiles.filter((file) => /-[A-Za-z0-9_-]{8,}\\.(?:js|css)$/.test(file))
  if (!fingerprintedAssets.length) failures.push('No fingerprinted JS/CSS assets found to validate immutable caching.')
  for (const file of fingerprintedAssets) {
    if (!/-[A-Za-z0-9_-]{8,}\\./.test('/assets/' + file)) {
      failures.push('Fingerprint cache matcher does not recognize built asset: ' + file)
    }
  }
}

if (failures.length) {
  console.error('Deployment audit failed:')
  failures.forEach((failure) => console.error('- ' + failure))
  process.exit(1)
}
console.log('Cloudflare deployment package, security headers, API no-store rules, and cache policies passed.')
console.log('Live routes, HTTP headers and DNS still require post-deployment verification.')
