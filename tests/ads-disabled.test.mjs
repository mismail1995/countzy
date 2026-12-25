import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const audit = readFileSync(new URL('scripts/seo-audit.mjs', root), 'utf8')
const pages = [...audit.matchAll(/^  '([^']+\.html)',?$/gm)].map(match => match[1])
const app = readFileSync(new URL('src/App.jsx', root), 'utf8')
const adLoader = /(?:pagead2\.googlesyndication\.com|adsbygoogle|google_ad_client|doubleclick\.net)/i

test('public pages do not load an advertising network', () => {
  assert.ok(pages.length > 0)
  for (const page of pages) {
    const html = readFileSync(new URL(page, root), 'utf8')
    assert.doesNotMatch(html, adLoader, page)
  }
})

test('counter keeps its two existing ad placeholders without activating ads', () => {
  assert.equal((app.match(/className="ad-placeholder ad-sidebar"/g) || []).length, 1)
  assert.equal((app.match(/className="ad-placeholder ad-banner"/g) || []).length, 1)
  assert.doesNotMatch(app, adLoader)
})
