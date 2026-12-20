import test from 'node:test'
import assert from 'node:assert/strict'
import {
  countDescriptionCharacters,
  countDescriptionGraphemesFallback,
  countDescriptionWords,
  measureDescriptionPixels,
} from '../src/metaDescriptionUtils.js'

test('counts characters including spaces and line breaks', () => {
  assert.equal(countDescriptionCharacters('Meta description checker'), 24)
  assert.equal(countDescriptionCharacters('two words\nnext line'), 19)
  assert.equal(countDescriptionCharacters(''), 0)
})

test('counts grapheme clusters rather than code points', () => {
  assert.equal(countDescriptionGraphemesFallback('e\u0301👍🏽'), 2)
  assert.equal(countDescriptionGraphemesFallback('👨‍👩‍👧‍👦'), 1)
  assert.equal(countDescriptionGraphemesFallback('🇵🇰🇺🇸'), 2)
  assert.equal(countDescriptionCharacters('👨‍👩‍👧‍👦'), 1)
})

test('counts English and Urdu words', () => {
  assert.equal(countDescriptionWords('Write a useful meta description'), 5)
  assert.equal(countDescriptionWords('مفید میٹا ڈسکرپشن لکھیں'), 4)
  assert.equal(countDescriptionWords(''), 0)
})

test('counts punctuation, apostrophes and mixed numerals consistently', () => {
  assert.equal(countDescriptionWords("A page's title: SEO 2027 and tools!"), 6)
  assert.equal(countDescriptionWords('SEO 2027 کاؤنٹر 123abc'), 4)
})

test('measures pixel width only when a canvas context is available', () => {
  const fakeContext = { font: '', measureText: (text) => ({ width: text.length * 7 }) }
  assert.equal(measureDescriptionPixels('hello', fakeContext), 35)
  assert.equal(fakeContext.font, '14px Arial, sans-serif')
  assert.equal(measureDescriptionPixels('hello', null), 0)
})
