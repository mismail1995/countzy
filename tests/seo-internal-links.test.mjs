import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const cases = [
  ['MetaDescriptionChecker', 'character count', '/seo-character-counter/'],
  ['MetaTitleCounter', 'character and word counts', '/seo-character-counter/'],
  ['SeoCharacterCounter', 'SEO title', '/meta-title-counter/'],
  ['SeoCharacterCounter', 'meta description', '/meta-description-checker/'],
]

for (const [component, label, route] of cases) {
  test(`${component} links to ${route} using descriptive text`, () => {
    const source = readFileSync(new URL(`../src/${component}.jsx`, import.meta.url), 'utf8')
    assert.ok(source.includes(`<a href="${route}">${label}</a>`))
    assert.ok(existsSync(new URL(`../${route.slice(1,-1)}.html`, import.meta.url)))
  })
}
