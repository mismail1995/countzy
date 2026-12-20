import test from 'node:test'
import assert from 'node:assert/strict'
import { countGraphemesFallback, countTitleCharacters, countTitleWords } from '../src/metaTitleUtils.js'

test('counts an empty title as zero characters and words', () => {
  assert.equal(countTitleCharacters(''), 0)
  assert.equal(countTitleWords(''), 0)
  assert.equal(countTitleWords('   \n\t  '), 0)
})

test('counts ordinary Latin titles by grapheme and word', () => {
  const title = 'Free Meta Title Counter | Countzy'
  assert.equal(countTitleCharacters(title), [...title].length)
  assert.equal(countTitleWords(title), 6)
})

test('counts Urdu letters and words', () => {
  const title = 'مفت میٹا ٹائٹل کاؤنٹر'
  assert.equal(countTitleCharacters(title), [...title].length)
  assert.equal(countTitleWords(title), 4)
})

test('counts emoji as one visible character', () => {
  assert.equal(countTitleCharacters('Title 😀'), 7)
  assert.equal(countGraphemesFallback('Title 😀'), 7)
})

test('counts a joined family emoji as one grapheme', () => {
  assert.equal(countGraphemesFallback('👨‍👩‍👧‍👦'), 1)
  assert.equal(countTitleCharacters('👨‍👩‍👧‍👦'), 1)
})

test('counts flag emoji pairs as one grapheme each', () => {
  assert.equal(countGraphemesFallback('🇵🇰🇺🇸'), 2)
  assert.equal(countTitleCharacters('🇵🇰🇺🇸'), 2)
})

test('keeps combining accents and skin-tone modifiers with their base', () => {
  assert.equal(countGraphemesFallback('e\u0301'), 1)
  assert.equal(countGraphemesFallback('👍🏽'), 1)
  assert.equal(countTitleCharacters('e\u0301👍🏽'), 2)
})

test('counts apostrophe words and excludes punctuation', () => {
  assert.equal(countTitleWords("Writer's guide: SEO, titles & tools!"), 5)
})

test('treats hyphenated terms as separate words', () => {
  assert.equal(countTitleWords('Meta-title checker for SEO'), 5)
})

test('counts numeric and mixed-script words', () => {
  assert.equal(countTitleWords('SEO 2027 کاؤنٹر 123abc'), 4)
})
