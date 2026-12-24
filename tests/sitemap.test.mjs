import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const audit = readFileSync(new URL('../scripts/seo-audit.mjs', import.meta.url), 'utf8')
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
const pages = [...audit.matchAll(/^  '([^']+\.html)',?$/gm)].map(match => match[1])
const expected = pages.map(page => 'https://getcountzy.com' + (page === 'index.html' ? '/' : page === 'blog/index.html' ? '/blog/' : '/' + page.replace(/\.html$/, '') + '/'))
const actual = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])

test('sitemap has exactly one entry for every public page', () => {
  assert.equal(pages.length, 18)
  assert.equal(new Set(actual).size, actual.length)
  assert.deepEqual([...actual].sort(), [...expected].sort())
})

test('SEO audit rejects sitemap entries without an audited page', () => {
  assert.match(audit, /for \(const url of sitemapUrls\)/)
  assert.match(audit, /!expectedSitemapUrls\.has\(url\)/)
})
