import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const pages = [
  'index.html',
  'essay-word-counter.html',
  'sentence-counter.html',
  'character-counter.html',
  'read-time-calculator.html',
  'urdu-pdf-ocr.html',
]
const errors = []
const canonicals = new Set()

for (const page of pages) {
  const path = resolve(page)
  if (!existsSync(path)) {
    errors.push(`Missing page: ${page}`)
    continue
  }
  const html = readFileSync(path, 'utf8')
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim()
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1]
  if (!title) errors.push(`${page}: missing title`)
  if (!description || description.length < 50 || description.length > 170) errors.push(`${page}: missing or unsuitable meta description length`)
  if (!canonical) errors.push(`${page}: missing canonical URL`)
  else if (canonicals.has(canonical)) errors.push(`${page}: duplicate canonical URL ${canonical}`)
  else canonicals.add(canonical)
  if (!/<meta\s+name="robots"/i.test(html)) errors.push(`${page}: missing robots directive`)
  if (!/<meta\s+property="og:title"/i.test(html)) errors.push(`${page}: missing Open Graph title`)
  if (!/<meta\s+name="twitter:card"/i.test(html)) errors.push(`${page}: missing Twitter card`)
  if (!/<h1\b/i.test(html)) errors.push(`${page}: missing fallback H1`)
}

if (errors.length) {
  console.error('SEO audit failed:')
  for (const error of errors) console.error(`- ${error}`)
  process.exitCode = 1
} else {
  console.log(`SEO audit passed: ${pages.length} pages checked, unique canonicals and required metadata present.`)
}
