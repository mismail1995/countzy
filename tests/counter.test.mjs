import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, formatReading } from '../src/counter.js'

test('counts words, characters and whitespace', () => {
  const result = analyze('Hello world')
  assert.equal(result.words, 2)
  assert.equal(result.chars, 11)
  assert.equal(result.charsNoSpace, 10)
  assert.equal(result.spaces, 1)
})

test('does not count standalone punctuation as words', () => {
  const result = analyze('Hello & — world!')
  assert.equal(result.words, 2)
})

test('documents browser-aware segmentation of hyphenated compounds', () => {
  const expected = typeof Intl !== 'undefined' && Intl.Segmenter ? 2 : 1
  assert.equal(analyze('well-known').words, expected)
})

test('counts uppercase and lowercase Unicode letters', () => {
  const result = analyze('ABC abc Ää')
  assert.equal(result.capitalLetters, 4)
  assert.equal(result.smallLetters, 4)
})

test('counts emoji grapheme clusters as single characters', () => {
  const result = analyze('Hi 😀 👨‍👩‍👧‍👦 👍🏽')
  assert.equal(result.chars, 8)
  assert.equal(result.charsNoSpace, 5)
})

test('counts standalone emoji tokens as words', () => {
  const result = analyze('Hi 😀 😍 👍🏽 👨‍👩‍👧‍👦 ❤️ 🇵🇰')
  assert.equal(result.words, 7)
})

test('counts combining marks as part of one visible character', () => {
  const result = analyze('Café')
  assert.equal(result.chars, 4)
  assert.equal(result.charsNoSpace, 4)
})

test('recognizes Urdu sentence punctuation', () => {
  const result = analyze('یہ پہلا جملہ ہے۔ یہ دوسرا جملہ ہے؟')
  assert.equal(result.sentences, 2)
})

test('does not split common abbreviations or decimal numbers', () => {
  const result = analyze('Dr. Ali has 3.5 books. He reads them.')
  assert.equal(result.sentences, 2)
})

test('does not count title and currency decimal as extra sentences', () => {
  const result = analyze('Dr. Smith has $12.50.\n\nThis is a second paragraph! Is it working correctly?\n\nSEO, USA, and AI are useful.')
  assert.equal(result.sentences, 4)
  assert.equal(result.paragraphs, 3)
})

test('protects dotted initialisms and common Latin abbreviations', () => {
  const result = analyze('The U.S.A. uses examples, e.g. short forms. This is another sentence.')
  assert.equal(result.sentences, 2)
})

test('counts sentence punctuation before closing quotation marks', () => {
  const result = analyze('He said, "I am ready." Then he left. She smiled, "Wonderful!"')
  assert.equal(result.words, 11)
  assert.equal(result.sentences, 3)
  assert.equal(result.paragraphs, 1)
})

test('counts paragraph blocks and preserves blank lines in line count', () => {
  const result = analyze('First line\ncontinues here\n\nSecond paragraph\nwith another line')
  assert.equal(result.paragraphs, 2)
  assert.equal(result.lines, 5)
})

test('returns zero sentences when text has no sentence-ending punctuation', () => {
  assert.equal(analyze('A short heading without punctuation').sentences, 0)
})

test('returns zero reading time for empty text and formats durations', () => {
  assert.equal(analyze('').readingSeconds, 0)
  assert.equal(formatReading(0), '0 sec')
  assert.equal(formatReading(45), '45 sec')
  assert.equal(formatReading(60), '1 min')
  assert.equal(formatReading(125), '2 min 5 sec')
})

test('segments Chinese words and sentences with locale-aware segmentation', () => {
  const result = analyze('我喜欢学习中文。今天天气很好！', 'zh')
  assert.ok(result.words >= 4)
  assert.equal(result.sentences, 2)
  assert.equal(result.detectedLanguage, 'zh')
})

test('detects Japanese text and counts it without requiring spaces', () => {
  const result = analyze('今日は良い天気です。明日も晴れます。')
  assert.equal(result.detectedLanguage, 'ja')
  assert.equal(result.sentences, 2)
  assert.ok(result.words > 1)
})

test('counts Arabic and Urdu text using Unicode-aware segmentation', () => {
  const ar = analyze('مرحبا كيف حالك؟ أنا بخير.', 'ar')
  const ur = analyze('آپ کیسے ہیں؟ میں ٹھیک ہوں۔', 'ur')
  assert.ok(ar.words >= 4)
  assert.ok(ur.words >= 5)
  assert.equal(ar.sentences, 2)
  assert.equal(ur.sentences, 2)
})

test('website language does not alter explicit text-language analysis', () => {
  const source = 'This is a simple English sentence.'
  assert.equal(analyze(source, 'en').words, analyze(source, 'zh').words)
})

test('keeps common grapheme clusters intact without Intl.Segmenter', () => {
  const originalSegmenter = Intl.Segmenter
  try {
    Intl.Segmenter = undefined
    const result = analyze('Café 😀 👍🏽 👨‍👩‍👧‍👦 🇵🇰')
    assert.equal(result.chars, 12)
    assert.equal(result.charsNoSpace, 8)
  } finally {
    Intl.Segmenter = originalSegmenter
  }
})

test('counts CRLF line endings as one grapheme without Intl.Segmenter', () => {
  const originalSegmenter = Intl.Segmenter
  try {
    Intl.Segmenter = undefined
    assert.equal(analyze('A\\r\\nB').chars, 3)
    assert.equal(analyze('A\\r\\nB').charsNoSpace, 2)
  } finally {
    Intl.Segmenter = originalSegmenter
  }
})

test('splits zero-width spaces and BOMs as word separators without Intl.Segmenter', () => {
  const originalSegmenter = Intl.Segmenter
  try {
    Intl.Segmenter = undefined
    assert.equal(analyze('hello\\u200Bworld\\uFEFFagain').words, 3)
  } finally {
    Intl.Segmenter = originalSegmenter
  }
})
