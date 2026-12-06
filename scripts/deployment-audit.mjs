import { existsSync, statSync } from 'node:fs'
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
const worker = existsSync(resolve('worker.js')) ? (await import('node:fs')).readFileSync(resolve('worker.js'), 'utf8') : ''
const requiredHeaders = [
  ['X-Content-Type-Options', /headers\.set\(["']X-Content-Type-Options["'],\s*["']nosniff["']\)/],
  ['X-Frame-Options', /headers\.set\(["']X-Frame-Options["'],\s*["']DENY["']\)/],
  ['Referrer-Policy', /headers\.set\(["']Referrer-Policy["']/],
  ['Permissions-Policy', /headers\.set\(["']Permissions-Policy["']/],
  ['Strict-Transport-Security', /headers\.set\(["']Strict-Transport-Security["']/],
]
const missingHeaders = requiredHeaders.filter(([, pattern]) => !pattern.test(worker)).map(([name]) => name)
if (missingHeaders.length) {
  console.error('Deployment audit failed. Missing Worker security headers:')
  missingHeaders.forEach((name) => console.error('- ' + name))
  process.exit(1)
}
const missing = required.filter((file) => !existsSync(resolve(file)))
if (missing.length) {
  console.error('Deployment audit failed. Missing required files:')
  missing.forEach((file) => console.error(`- ${file}`))
  process.exit(1)
}
const assets = resolve('dist/assets')
if (!existsSync(assets) || !statSync(assets).isDirectory()) {
  console.error('Deployment audit failed: dist/assets directory is missing.')
  process.exit(1)
}
console.log('Cloudflare deployment file check passed. Live routes, HTTP headers and DNS still require post-deployment verification.')
