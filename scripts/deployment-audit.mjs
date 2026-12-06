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
  'worker.js',
  'wrangler.jsonc',
]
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
