import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import worker from '../worker.js'

test('served sitemap matches the canonical static sitemap', async () => {
  const response = await worker.fetch(new Request('https://getcountzy.com/sitemap.xml'), {})
  assert.equal(response.status, 200)
  const served = await response.text()
  const staticMap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
  const urls = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]).sort()
  assert.deepEqual(urls(served), urls(staticMap))
  assert.equal(new Set(urls(served)).size, urls(served).length)
})
