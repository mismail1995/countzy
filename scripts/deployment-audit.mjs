import { existsSync, readdirSync, statSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const required = [
  'dist/index.html',
  'dist/404.html',
  'dist/essay-word-counter.html',
  'dist/sentence-counter.html',
  'dist/character-counter.html',
  'dist/read-time-calculator.html',
  'dist/meta-description-checker.html',
  'dist/meta-description-checker/index.html',
  'dist/meta-title-counter.html',
  'dist/meta-title-counter/index.html',
  'dist/privacy-policy.html',
  'dist/terms-of-use.html',
  'dist/disclaimer.html',
  'dist/disclaimer/index.html',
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
const wranglerConfig = existsSync(resolve('wrangler.jsonc')) ? readFileSync(resolve('wrangler.jsonc'), 'utf8') : ''
if (!/not_found_handling\\s*:\\s*["']404-page["']/.test(wranglerConfig)) {
  failures.push('Cloudflare static assets must use not_found_handling: 404-page.')
}
const failures = []
// Validate security headers whether they are applied individually or via shared constants.
const securityHeaderStart = worker.indexOf('const SECURITY_HEADERS =')
const securityHeaderEnd = worker.indexOf('const JSON_HEADERS =')
const securityHeaderDefinitions = securityHeaderStart >= 0 && securityHeaderEnd > securityHeaderStart
  ? worker.slice(securityHeaderStart, securityHeaderEnd)
  : ''
const requiredHeaders = [
  ['X-Content-Type-Options', '"X-Content-Type-Options": "nosniff"'],
  ['X-Frame-Options', '"X-Frame-Options": "DENY"'],
  ['Referrer-Policy', '"Referrer-Policy": "strict-origin-when-cross-origin"'],
  ['Permissions-Policy', '"Permissions-Policy": "camera=(), microphone=(), geolocation=()"'],
  ['Strict-Transport-Security', '"Strict-Transport-Security": "max-age=31536000"'],
]
const missingHeaders = requiredHeaders.filter(([, definition]) =>
  !securityHeaderDefinitions.includes(definition) &&
  !worker.includes('headers.set(' + definition.split(':')[0] + ',')
).map(([name]) => name)
if (missingHeaders.length) {
  console.error('Deployment audit failed. Missing Worker security headers:')
  missingHeaders.forEach((name) => console.error('- ' + name))
  failures.push('Required static security headers are incomplete.')
}

const visitorApiBlock = worker.match(
  /if\s*\(url\.pathname\s*===\s*["']\/api\/visitor["'][^)]*\)\s*\{([\s\S]*?)\n\s{4}\}/
)?.[1] || ''
const requiredApiHeaders = [
  ['Cache-Control: no-store', '"Cache-Control": "no-store"'],
  ['X-Content-Type-Options: nosniff', '"X-Content-Type-Options": "nosniff"'],
  ['X-Frame-Options: DENY', '"X-Frame-Options": "DENY"'],
  ['Referrer-Policy', '"Referrer-Policy": "strict-origin-when-cross-origin"'],
  ['Permissions-Policy', '"Permissions-Policy": "camera=(), microphone=(), geolocation=()"'],
  ['Strict-Transport-Security', '"Strict-Transport-Security": "max-age=31536000"'],
]
const visitorUsesSharedSecurityHeaders =
  /headers:\s*SECURITY_HEADERS/.test(visitorApiBlock) ||
  /\.\.\.SECURITY_HEADERS/.test(visitorApiBlock)
for (const [label, definition] of requiredApiHeaders) {
  if (!visitorUsesSharedSecurityHeaders && !visitorApiBlock.includes(definition)) {
    failures.push('Visitor API is missing security header: ' + label)
  }
}

const cacheChecks = [
  ['immutable one-year cache for fingerprinted assets', /headers\.set\(["']Cache-Control["'],\s*["']public,\s*max-age=31536000,\s*immutable["']\)/],
  ['HTML revalidation cache policy', /headers\.set\(["']Cache-Control["'],\s*["']no-cache,\s*max-age=0,\s*must-revalidate["']\)/],
]
for (const [label, pattern] of cacheChecks) {
  if (!pattern.test(worker)) failures.push('Worker is missing cache policy: ' + label)
}
const noStoreCount = [...worker.matchAll(/["']Cache-Control["']\s*:\s*["']no-store["']/g)].length
if (noStoreCount < 1) failures.push('The visitor API must explicitly use Cache-Control: no-store.')

const missing = required.filter((file) => !existsSync(resolve(file)))
if (missing.length) {
  console.error('Deployment audit failed. Missing required files:')
  missing.forEach((file) => console.error(`- ${file}`))
  failures.push('Required deployment files are missing.')
}
// Verify the generated homepage JSON-LD after Vite has expanded its FAQ placeholder.
const { FAQ } = await import('../src/content.js')
const homepagePath = resolve('dist/index.html')
if (existsSync(homepagePath)) {
  const homepageHtml = readFileSync(homepagePath, 'utf8')
  const schemaBlocks = [...homepageHtml.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  if (!schemaBlocks.length) {
    failures.push('Built homepage is missing JSON-LD structured data.')
  } else {
    let homepageGraph = null
    for (const [, rawSchema] of schemaBlocks) {
      if (rawSchema.includes('__FAQ_ENTITIES__')) failures.push('Built homepage still contains an unexpanded FAQ schema placeholder.')
      try {
        const parsed = JSON.parse(rawSchema)
        if (parsed && Array.isArray(parsed['@graph'])) homepageGraph = [...(homepageGraph || []), ...parsed['@graph']]
        else if (parsed && parsed['@type']) homepageGraph = [...(homepageGraph || []), parsed]
      } catch {
        failures.push('Built homepage contains invalid JSON-LD structured data.')
      }
    }
    const appSchema = homepageGraph?.find((entity) => ['SoftwareApplication', 'WebApplication'].includes(entity?.['@type']))
    const faqSchema = homepageGraph?.find((entity) => entity?.['@type'] === 'FAQPage')
    if (!appSchema) failures.push('Built homepage JSON-LD is missing SoftwareApplication schema.')
    if (!faqSchema) failures.push('Built homepage JSON-LD is missing FAQPage schema.')
    else {
      const questions = faqSchema.mainEntity
      if (!Array.isArray(questions) || questions.length !== FAQ.length) {
        failures.push('Built homepage FAQ schema question count does not match src/content.js.')
      } else {
        for (const [index, [question, answer]] of FAQ.entries()) {
          const item = questions[index]
          if (item?.['@type'] !== 'Question' || item.name !== question || item.acceptedAnswer?.['@type'] !== 'Answer' || item.acceptedAnswer.text !== answer) {
            failures.push('Built homepage FAQ schema item ' + (index + 1) + ' does not match its visible FAQ source.')
          }
        }
      }
    }
  }
}

const assets = resolve('dist/assets')
if (!existsSync(assets) || !statSync(assets).isDirectory()) {
  failures.push('dist/assets directory is missing.')
} else {
  const assetFiles = readdirSync(assets)
  const fingerprintedAssets = assetFiles.filter((file) => /-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(file))
  if (!fingerprintedAssets.length) failures.push('No fingerprinted JS/CSS assets found to validate immutable caching.')
  for (const file of fingerprintedAssets) {
    if (!/-[A-Za-z0-9_-]{8,}\./.test('/assets/' + file)) {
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
